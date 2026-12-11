import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  Compass,
  Map,
  Bookmark,
  Settings,
  X,
  Check,
  MapPin,
  CalendarDays,
  Users,
  Wallet,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Pencil,
  Trash2,
  Download,
  Share2,
  LogOut,
  Menu,
  Leaf,
  Coffee,
  Footprints,
  CircleHelp,
} from "lucide-react";
import {
  defaultPreferences,
  destinations,
  imageFor,
  sampleTrip,
  tripCost,
} from "./data";
import {
  generateTrip,
  loadCloud,
  request,
  saveCloud,
  supabase,
  refreshCloud,
  inviteTraveler,
} from "./services";
import { isTrip } from "./validation";
import type { Activity, Day, Preferences, Trip } from "./types";
type View = "dashboard" | "discover" | "saved" | "settings" | "trip";
const money = (n: number, c = "USD") =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: c,
    maximumFractionDigits: 0,
  }).format(n);
const dateLabel = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("en", {
    month: "short",
    day: "numeric",
  });
function readTrips(): Trip[] {
  try {
    const data = JSON.parse(localStorage.getItem("roamcraft.trips") || "[]");
    return Array.isArray(data) ? data.filter(isTrip) : [];
  } catch {
    return [];
  }
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export default function App() {
  const [view, setView] = useState<View>("dashboard");
  const [trips, setTrips] = useState<Trip[]>(readTrips);
  const [active, setActive] = useState<Trip>(() => sampleTrip());
  const [day, setDay] = useState(0);
  const [builder, setBuilder] = useState(false);
  const [prefs, setPrefs] = useState<Preferences>({ ...defaultPreferences });
  const [mode, setMode] = useState<"sample" | "ai">("sample");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{
    index: number;
    value: Activity;
  } | null>(null);
  const [auth, setAuth] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState("");
  const [refinement, setRefinement] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareToken, setShareToken] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem("roamcraft.trips", JSON.stringify(trips));
    } catch {
      setError(
        "Browser storage is full or unavailable. Export your journey to keep a copy.",
      );
    }
  }, [trips]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setUser(data.session?.user.email || null));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user.email || null);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    const hash = location.hash;
    if (hash.startsWith("#trip=")) {
      try {
        const decoded = JSON.parse(
          decodeURIComponent(escape(atob(hash.slice(6)))),
        );
        if (isTrip(decoded)) {
          setActive({
            ...decoded,
            id: crypto.randomUUID(),
            updated_at: new Date().toISOString(),
          });
          setView("trip");
          setNotice("Imported shared itinerary. Save a copy to keep it.");
        } else {
          setError("This shared itinerary is invalid.");
        }
      } catch {
        setError("This shared itinerary link is invalid.");
      }
    }
  }, []);
  const navigate = (v: View) => {
    setView(v);
    setMobile(false);
    setError("");
  };
  const openBuilder = (destination?: string) => {
    setPrefs(
      destination
        ? { ...defaultPreferences, destination }
        : { ...defaultPreferences },
    );
    setError("");
    setBuilder(true);
  };
  const openTrip = (trip: Trip) => {
    setActive(trip);
    setDay(0);
    navigate("trip");
  };
  const updateTrip = (updated: Trip) => {
    setActive({ ...updated, updated_at: new Date().toISOString() });
  };
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      if (user) await saveCloud(active);
      setTrips((previous) => [
        active,
        ...previous.filter((t) => t.id !== active.id),
      ]);
      setNotice(
        user
          ? "Journey saved to your cloud library."
          : "Journey saved on this browser.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save trip.");
    } finally {
      setBusy(false);
    }
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const count =
      (Date.parse(prefs.end_date) - Date.parse(prefs.start_date)) / 86400000 +
      1;
    if (count < 1 || count > 14) {
      setError("Choose a trip between 1 and 14 days.");
      return;
    }
    setBusy(true);
    try {
      const trip =
        mode === "sample" ? sampleTrip(prefs) : await generateTrip(prefs);
      setActive(trip);
      setDay(0);
      setBuilder(false);
      navigate("trip");
      setNotice(
        mode === "sample"
          ? "Sample itinerary opened. Switch to AI in the builder for personalized recommendations."
          : "Your itinerary is ready.",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not generate itinerary.",
      );
    } finally {
      setBusy(false);
    }
  };
  const regenerate = async () => {
    setBusy(true);
    setError("");
    try {
      if (active.source === "sample") {
        const next = sampleTrip({
          ...active.preferences,
          pace: active.preferences.pace === "Relaxed" ? "Balanced" : "Relaxed",
        }).days[day];
        updateTrip({
          ...active,
          days: active.days.map((d, i) => (i === day ? next : d)),
        });
        setNotice("Sample day refreshed with a different pace.");
      } else {
        const next = await request<Day>("/regenerate-day", {
          trip: active,
          day: day + 1,
          instructions: refinement,
        });
        updateTrip({
          ...active,
          days: active.days.map((d, i) => (i === day ? next : d)),
        });
        setNotice("Day updated. Save your changes to keep them.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not regenerate day.");
    } finally {
      setBusy(false);
    }
  };
  const download = () => {
    const blob = new Blob([JSON.stringify(active, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roamcraft-${active.preferences.destination.split(",")[0].toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const share = async () => {
    const link =
      location.origin +
      location.pathname +
      "#trip=" +
      btoa(unescape(encodeURIComponent(JSON.stringify(active))));
    if (link.length > 30000) {
      setError(
        "This trip is too large for a portable link. Export the JSON instead.",
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setNotice(
        "Snapshot link copied. Anyone with this link can view its contents.",
      );
    } catch {
      setShareToken(link);
      setShareOpen(true);
    }
  };
  const current = active.days[day];
  const savedFiltered = trips.filter((t) =>
    (t.title + " " + t.preferences.destination)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("dashboard");
          }}
        >
          <span className="brand-symbol">
            <Compass size={25} strokeWidth={1.5} />
          </span>
          roamcraft<span className="brand-dot">.</span>
        </a>
        <p className="sidebar-caption">
          A little planning. A lot of possibility.
        </p>
        <nav aria-label="Main navigation">
          {(
            [
              { id: "dashboard", label: "My journeys", icon: Map },
              { id: "discover", label: "Discover", icon: Compass },
              { id: "saved", label: "Saved trips", icon: Bookmark },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              className={`nav-item ${view === item.id ? "active" : ""}`}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={19} />
              {item.label}
              {item.id === "saved" && trips.length > 0 && (
                <span className="nav-count">{trips.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="line-drawing">
            <Footprints size={32} strokeWidth={1} />
          </span>
          <h3>Take the scenic route.</h3>
          <p>The best part of a trip rarely makes it onto a checklist.</p>
          <button onClick={() => openBuilder()}>
            Find your next chapter <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="sidebar-bottom">
          <button
            className={`nav-item ${view === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <Settings size={18} />
            Settings & connections
          </button>
          <button
            className="profile"
            onClick={() => (user ? supabase?.auth.signOut() : setAuth(true))}
          >
            <span className="avatar">{user ? user[0].toUpperCase() : "R"}</span>
            <span>
              <strong>{user ? user.split("@")[0] : "Your travel space"}</strong>
              <small>{user ? "Sign out" : "Local explorer · Sign in"}</small>
            </span>
            {user ? <LogOut size={16} /> : <ArrowUpRight size={16} />}
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-toggle icon-button"
              onClick={() => setMobile(!mobile)}
              aria-label="Toggle navigation"
            >
              <Menu size={20} />
            </button>
            <span>Your travel space</span>
            <span>/</span>
            <strong>
              {view === "trip"
                ? "The itinerary"
                : view === "discover"
                  ? "Discover"
                  : view === "saved"
                    ? "Saved trips"
                    : view === "settings"
                      ? "Settings"
                      : "My journeys"}
            </strong>
          </div>
          <span className="topbar-note">
            <span className="status-dot" />
            {user ? "Cloud connected" : "Made for your kind of travel"}
          </span>
        </header>
        <main>
          {error && (
            <div className="alert error" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                <X size={16} />
              </button>
            </div>
          )}
          {view === "dashboard" && (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">Less searching, more going</p>
                  <h1>Where to next?</h1>
                  <p>
                    A new place. A different pace. A journey that feels like
                    you.
                  </p>
                </div>
                <button
                  className="button primary"
                  onClick={() => openBuilder()}
                >
                  <Plus size={18} />
                  Plan a journey
                </button>
              </section>
              <section className="hero">
                <img
                  src={destinations[0].image}
                  alt="Traditional Kyoto street with Yasaka Pagoda in the distance"
                />
                <div className="hero-shade" />
                <div className="hero-copy">
                  <span className="hero-kicker">
                    <MapPin size={14} />
                    Kyoto, Japan
                  </span>
                  <h2>
                    Some places invite
                    <br />
                    you to slow down.
                  </h2>
                  <p>
                    Temple mornings. Matcha afternoons.
                    <br />A few days that feel a world away.
                  </p>
                  <button
                    className="button light"
                    onClick={() => openTrip(sampleTrip())}
                  >
                    Explore the Kyoto itinerary <ArrowUpRight size={17} />
                  </button>
                </div>
                <span className="hero-index">01 — The slow escape</span>
                <div className="hero-stamp">
                  <Leaf size={20} strokeWidth={1.2} />
                  <span>
                    A little more
                    <br />
                    wonder
                  </span>
                </div>
              </section>
              <section className="journeys-section">
                <div className="section-heading">
                  <div>
                    <h2>Your next chapter</h2>
                    <p>
                      {trips.length
                        ? "Good things to look forward to."
                        : "Every great trip starts with a little curiosity."}
                    </p>
                  </div>
                  {trips.length > 0 && (
                    <button
                      className="text-button"
                      onClick={() => navigate("saved")}
                    >
                      View all journeys <ArrowRight size={16} />
                    </button>
                  )}
                </div>
                {trips.length ? (
                  <div className="saved-preview">
                    {trips.slice(0, 2).map((t) => (
                      <TripCard
                        key={t.id}
                        trip={t}
                        onOpen={() => openTrip(t)}
                      />
                    ))}
                    <button
                      className="new-trip-tile"
                      onClick={() => openBuilder()}
                    >
                      <span>
                        <Plus size={24} />
                      </span>
                      <h3>Leave room for somewhere new.</h3>
                      <p>Start planning your next escape</p>
                    </button>
                  </div>
                ) : (
                  <div className="start-strip">
                    <span className="start-icon">
                      <Map size={28} strokeWidth={1.3} />
                    </span>
                    <div>
                      <h3>Your next adventure belongs here.</h3>
                      <p>
                        Tell us what you love. We’ll help you piece together the
                        rest.
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => openBuilder()}
                    >
                      Build your first trip <ArrowRight size={18} />
                    </button>
                  </div>
                )}
              </section>
              <section>
                <div className="section-heading">
                  <div>
                    <h2>A place for every mood</h2>
                    <p>
                      Follow your curiosity. We’ll take care of the first draft.
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => navigate("discover")}
                  >
                    Explore destinations <ArrowUpRight size={16} />
                  </button>
                </div>
                <div className="destination-grid">
                  {destinations.slice(1).map((d, i) => (
                    <button
                      className="destination-card"
                      key={d.name}
                      onClick={() => openBuilder(`${d.name}, ${d.country}`)}
                    >
                      <div className="destination-photo">
                        <img
                          src={d.image}
                          alt={`${d.name}, ${d.country}`}
                          loading="lazy"
                        />
                        <span className="destination-number">0{i + 1}</span>
                        <span className="round-arrow">
                          <ArrowUpRight size={19} />
                        </span>
                      </div>
                      <div className="destination-meta">
                        <div>
                          <h3>{d.name}</h3>
                          <p>{d.tag}</p>
                        </div>
                        <small>{d.country}</small>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
              <footer className="page-footer">
                <span>Thoughtfully planned. Freely explored.</span>
                <span>Roamcraft · Make room for the journey</span>
              </footer>
            </>
          )}
          {view === "discover" && (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">A change of scenery</p>
                  <h1>Follow your curiosity.</h1>
                  <p>
                    Four starting points. Endless ways to make them your own.
                  </p>
                </div>
              </section>
              <div className="discover-grid">
                {destinations.map((d) => (
                  <button
                    className="destination-card"
                    key={d.name}
                    onClick={() => openBuilder(`${d.name}, ${d.country}`)}
                  >
                    <div className="destination-photo">
                      <img src={d.image} alt={d.name} />
                      <span className="round-arrow">
                        <ArrowUpRight size={20} />
                      </span>
                    </div>
                    <div className="destination-meta">
                      <div>
                        <h2>{d.name}</h2>
                        <p>{d.tag}</p>
                      </div>
                      <small>{d.country}</small>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
          {view === "saved" && (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">Your collection of possibilities</p>
                  <h1>Journeys worth keeping.</h1>
                  <p>
                    {user
                      ? "Your cloud and browser library."
                      : "Saved on this browser. Sign in to keep trips across devices."}
                  </p>
                </div>
                <button
                  className="button primary"
                  onClick={() => openBuilder()}
                >
                  <Plus size={18} />
                  New journey
                </button>
              </section>
              <div className="library-toolbar">
                <label>
                  Find a journey
                  <input
                    placeholder="Search title or destination"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                {user && (
                  <button
                    className="button secondary"
                    onClick={async () => {
                      try {
                        const cloud = await loadCloud();
                        setTrips((prev) => [
                          ...cloud,
                          ...prev.filter(
                            (t) => !cloud.some((c) => c.id === t.id),
                          ),
                        ]);
                        setNotice("Cloud library refreshed.");
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                  >
                    <RefreshCw size={16} />
                    Sync cloud
                  </button>
                )}
              </div>
              <div className="saved-grid">
                {savedFiltered.map((t) => (
                  <div key={t.id}>
                    <TripCard trip={t} onOpen={() => openTrip(t)} />
                    <button
                      className="text-button delete-trip"
                      onClick={async () => {
                        if (!confirm("Delete this saved journey?")) return;
                        try {
                          if (user && supabase) {
                            const { error } = await supabase
                              .from("trips")
                              .delete()
                              .eq("id", t.id);
                            if (error) throw error;
                          }
                          setTrips((p) => p.filter((x) => x.id !== t.id));
                          setNotice("Journey deleted.");
                        } catch (e) {
                          setError(String(e));
                        }
                      }}
                    >
                      <Trash2 size={14} />
                      Delete journey
                    </button>
                  </div>
                ))}
              </div>
              {!savedFiltered.length && (
                <div className="empty-state">
                  <Bookmark size={36} strokeWidth={1} />
                  <h2>
                    {search
                      ? "No matching journeys."
                      : "A blank page, for now."}
                  </h2>
                  <p>
                    {search
                      ? "Try another destination or title."
                      : "Build a trip and save it to start your collection."}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => openBuilder()}
                  >
                    Plan a journey <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </>
          )}
          {view === "settings" && (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">Behind the journey</p>
                  <h1>Your travel space.</h1>
                  <p>
                    A few useful details about your account and connections.
                  </p>
                </div>
              </section>
              <div className="settings-list">
                <section>
                  <Users size={24} />
                  <div>
                    <h2>Account & cloud library</h2>
                    <p>
                      {user
                        ? `Signed in as ${user}`
                        : "Sign in to save and retrieve journeys securely with Supabase."}
                    </p>
                  </div>
                  <button
                    className="button secondary"
                    onClick={() =>
                      user ? supabase?.auth.signOut() : setAuth(true)
                    }
                  >
                    {user ? "Sign out" : "Sign in"}
                  </button>
                </section>
                <section>
                  <Compass size={24} />
                  <div>
                    <h2>Itinerary generation</h2>
                    <p>
                      Choose sample mode to explore the experience, or AI mode
                      in the trip builder for personalized plans. AI credentials
                      are configured securely on the backend.
                    </p>
                  </div>
                </section>
                <section>
                  <Share2 size={24} />
                  <div>
                    <h2>Sharing a journey</h2>
                    <p>
                      Invite existing accounts to a saved cloud trip for shared
                      editing. Use Refresh cloud copy before editing, then save
                      changes. Version checks help prevent overwriting another
                      traveler’s work. Snapshot links create independent copies;
                      never include private information in public snapshots.
                    </p>
                  </div>
                </section>
                <section>
                  <CircleHelp size={24} />
                  <div>
                    <h2>Travel with a little common sense</h2>
                    <p>
                      Suggestions and prices are estimates. Confirm visa
                      requirements, accessibility, opening hours, transport
                      schedules and reservations independently. Routes are
                      neighborhood-based suggestions, not live optimized
                      navigation.
                    </p>
                  </div>
                </section>
              </div>
            </>
          )}
          {view === "trip" && current && (
            <>
              <button
                className="text-button back-link"
                onClick={() => navigate("dashboard")}
              >
                <ChevronLeft size={16} />
                Back to journeys
              </button>
              <div
                className="trip-cover"
                style={
                  imageFor(active.preferences.destination)
                    ? {
                        backgroundImage: `linear-gradient(90deg,rgba(16,35,28,.85),rgba(16,35,28,.2)),url("${imageFor(active.preferences.destination)}")`,
                      }
                    : undefined
                }
              >
                <span className="hero-kicker">
                  <MapPin size={14} />
                  {active.preferences.destination}
                </span>
                <h1>{active.title}</h1>
                <p>{active.summary}</p>
                <div className="trip-facts">
                  <span>
                    <CalendarDays size={16} />
                    {dateLabel(active.preferences.start_date)} –{" "}
                    {dateLabel(active.preferences.end_date)}
                  </span>
                  <span>
                    <Users size={16} />
                    {active.preferences.group_size}{" "}
                    {active.preferences.group_size === 1
                      ? "traveler"
                      : "travelers"}
                  </span>
                  <span>{active.preferences.pace} pace</span>
                </div>
              </div>
              <div className="trip-actionbar">
                <span
                  className={`source-badge ${active.source === "sample" ? "sample" : ""}`}
                >
                  {active.source === "sample"
                    ? "Sample itinerary · illustrative estimates"
                    : "AI draft · verify before traveling"}
                </span>
                <div className="actions">
                  <button
                    className="button secondary compact"
                    onClick={() => {
                      setShareToken("");
                      setShareOpen(true);
                    }}
                  >
                    <Share2 size={16} />
                    Share
                  </button>
                  <button
                    className="icon-button"
                    onClick={download}
                    aria-label="Export itinerary JSON"
                  >
                    <Download size={18} />
                  </button>
                  <button
                    className="button primary compact"
                    disabled={busy}
                    onClick={save}
                  >
                    <Bookmark size={16} />
                    {busy ? "Working…" : "Save journey"}
                  </button>
                </div>
              </div>
              <div className="itinerary-layout">
                <section className="itinerary-main">
                  <div
                    className="day-tabs"
                    role="tablist"
                    aria-label="Itinerary days"
                  >
                    {active.days.map((d, i) => (
                      <button
                        role="tab"
                        aria-selected={day === i}
                        key={d.day}
                        onClick={() => setDay(i)}
                        className={day === i ? "selected" : ""}
                      >
                        Day {d.day}
                        <small>
                          {dateLabel(
                            new Date(
                              Date.parse(active.preferences.start_date) +
                                i * 86400000,
                            )
                              .toISOString()
                              .slice(0, 10),
                          )}
                        </small>
                      </button>
                    ))}
                  </div>
                  <div className="day-heading">
                    <div>
                      <p className="eyebrow">{current.area}</p>
                      <h2>{current.title}</h2>
                    </div>
                    <span>
                      {money(
                        current.activities.reduce((s, a) => s + a.cost, 0),
                        active.preferences.currency,
                      )}
                      <small> / person</small>
                    </span>
                  </div>
                  <div className="timeline">
                    {current.activities.map((a, i) => (
                      <article className="activity" key={`${day}-${i}`}>
                        <div className="time">
                          <span>{a.time}</span>
                          <span className="timeline-dot" />
                        </div>
                        <div className="activity-content">
                          <div className="activity-title">
                            <span className="activity-category">
                              {a.category}
                            </span>
                            <button
                              className="icon-button"
                              aria-label={`Edit ${a.title}`}
                              onClick={() =>
                                setEditing({ index: i, value: { ...a } })
                              }
                            >
                              <Pencil size={15} />
                            </button>
                          </div>
                          <h3>{a.title}</h3>
                          <p>{a.description}</p>
                          <div className="activity-details">
                            <a
                              target="_blank"
                              rel="noreferrer"
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.location + " " + active.preferences.destination)}`}
                            >
                              <MapPin size={14} />
                              {a.location}
                              <ArrowUpRight size={12} />
                            </a>
                            <span>
                              {money(a.cost, active.preferences.currency)}
                            </span>
                          </div>
                          <p className="transport">
                            <Footprints size={14} />
                            {a.transport}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                  <div className="day-refine">
                    <label htmlFor="refinement">Make this day more you</label>
                    <div>
                      <input
                        id="refinement"
                        value={refinement}
                        onChange={(e) => setRefinement(e.target.value)}
                        placeholder="e.g. Less walking, more local food"
                        maxLength={1000}
                      />
                      <button
                        className="button secondary"
                        disabled={busy}
                        onClick={regenerate}
                      >
                        <RefreshCw
                          size={16}
                          className={busy ? "spinning" : ""}
                        />
                        {busy ? "Planning…" : "Regenerate day"}
                      </button>
                    </div>
                    {active.source === "sample" && (
                      <small>
                        Sample mode switches the day’s pace. Use AI mode for
                        custom instructions.
                      </small>
                    )}
                  </div>
                  <div className="day-pagination">
                    <button
                      className="text-button"
                      disabled={day === 0}
                      onClick={() => setDay(day - 1)}
                    >
                      <ChevronLeft size={16} />
                      Previous day
                    </button>
                    <button
                      className="text-button"
                      disabled={day === active.days.length - 1}
                      onClick={() => setDay(day + 1)}
                    >
                      Next day
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </section>
                <aside className="trip-sidebar">
                  <section className="budget-panel">
                    <span className="panel-label">
                      <Wallet size={17} />
                      The big picture
                    </span>
                    <h2>
                      {money(tripCost(active), active.preferences.currency)}
                    </h2>
                    <p>Estimated group total</p>
                    <div className="budget-track">
                      <span
                        style={{
                          width: `${Math.min(100, (tripCost(active) / active.preferences.budget) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="budget-comparison">
                      <span>Trip budget</span>
                      <strong>
                        {money(
                          active.preferences.budget,
                          active.preferences.currency,
                        )}
                      </strong>
                    </div>
                    <p
                      className={
                        tripCost(active) > active.preferences.budget
                          ? "over-budget"
                          : "budget-note"
                      }
                    >
                      {tripCost(active) > active.preferences.budget
                        ? "Over your budget — refine activities or accommodation."
                        : "A little room for the unexpected."}
                    </p>
                    <small>
                      Includes activities and estimated shared rooms (2 per
                      room). Excludes flights, visas and unlisted transport.
                    </small>
                  </section>
                  <section className="stay-panel">
                    <span className="panel-label">
                      <MapPin size={17} />A place to unwind
                    </span>
                    <h3>{active.accommodation.name}</h3>
                    <p>{active.accommodation.description}</p>
                    <strong>
                      {money(
                        active.accommodation.nightly_cost,
                        active.preferences.currency,
                      )}{" "}
                      <small>/ room, per night</small>
                    </strong>
                  </section>
                  <section className="tips-panel">
                    <span className="panel-label">
                      <Coffee size={17} />A few things to know
                    </span>
                    {active.tips.map((tip, i) => (
                      <p key={i}>{tip}</p>
                    ))}
                  </section>
                  <button
                    className="text-button"
                    onClick={() => {
                      setPrefs({ ...active.preferences });
                      setBuilder(true);
                    }}
                  >
                    Adjust preferences & build again
                    <ArrowUpRight size={15} />
                  </button>
                </aside>
              </div>
            </>
          )}
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
          <button
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {builder && (
        <Modal
          title="A journey, made yours."
          onClose={() => !busy && setBuilder(false)}
        >
          <p className="modal-intro">
            Start with the essentials. Leave a little room for discovery.
          </p>
          <form onSubmit={create}>
            <div
              className="mode-switch"
              role="group"
              aria-label="Generation mode"
            >
              <button
                type="button"
                className={mode === "sample" ? "selected" : ""}
                onClick={() => setMode("sample")}
              >
                Explore sample
              </button>
              <button
                type="button"
                className={mode === "ai" ? "selected" : ""}
                onClick={() => setMode("ai")}
              >
                Generate with AI
              </button>
            </div>
            {mode === "sample" && (
              <p className="form-help">
                Kyoto includes a curated example. Other destinations show a
                generic framework until AI is connected.
              </p>
            )}
            <label>
              Where are you headed?
              <input
                required
                autoFocus
                placeholder="City, country"
                value={prefs.destination}
                onChange={(e) =>
                  setPrefs({ ...prefs, destination: e.target.value })
                }
                maxLength={150}
              />
            </label>
            <div className="form-row">
              <label>
                Arrival
                <input
                  required
                  type="date"
                  value={prefs.start_date}
                  onChange={(e) =>
                    setPrefs({ ...prefs, start_date: e.target.value })
                  }
                />
              </label>
              <label>
                Departure
                <input
                  required
                  type="date"
                  min={prefs.start_date}
                  value={prefs.end_date}
                  onChange={(e) =>
                    setPrefs({ ...prefs, end_date: e.target.value })
                  }
                />
              </label>
            </div>
            <div className="form-row three">
              <label>
                Total group budget
                <input
                  required
                  type="number"
                  min="1"
                  max="10000000"
                  value={prefs.budget}
                  onChange={(e) =>
                    setPrefs({ ...prefs, budget: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Currency
                <select
                  value={prefs.currency}
                  onChange={(e) =>
                    setPrefs({ ...prefs, currency: e.target.value })
                  }
                >
                  {["USD", "INR", "EUR", "GBP", "JPY"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Travelers
                <input
                  required
                  type="number"
                  min="1"
                  max="20"
                  value={prefs.group_size}
                  onChange={(e) =>
                    setPrefs({ ...prefs, group_size: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Travel style
                <select
                  value={prefs.style}
                  onChange={(e) =>
                    setPrefs({ ...prefs, style: e.target.value })
                  }
                >
                  {["Solo", "Couple", "Friends", "Family"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Your pace
                <select
                  value={prefs.pace}
                  onChange={(e) => setPrefs({ ...prefs, pace: e.target.value })}
                >
                  {["Relaxed", "Balanced", "Packed"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset>
              <legend>What brings you joy?</legend>
              <div className="interest-chips">
                {[
                  "Culture",
                  "Food",
                  "Nature",
                  "Adventure",
                  "Romance",
                  "Shopping",
                  "Art",
                  "Wellness",
                ].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={prefs.interests.includes(i)}
                    className={prefs.interests.includes(i) ? "selected" : ""}
                    onClick={() =>
                      setPrefs({
                        ...prefs,
                        interests: prefs.interests.includes(i)
                          ? prefs.interests.filter((x) => x !== i)
                          : [...prefs.interests, i],
                      })
                    }
                  >
                    {prefs.interests.includes(i) && <Check size={12} />} {i}
                  </button>
                ))}
              </div>
            </fieldset>
            <label>
              Anything else we should know?
              <textarea
                value={prefs.notes}
                onChange={(e) => setPrefs({ ...prefs, notes: e.target.value })}
                placeholder="Dietary needs, accessibility, must-sees, or everyone’s shared interests…"
                maxLength={2000}
              />
            </label>
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-footer">
              <small>1–14 days · Your budget covers the whole group</small>
              <button className="button primary" disabled={busy} type="submit">
                {busy
                  ? "Putting it together…"
                  : mode === "sample"
                    ? "Open sample itinerary"
                    : "Craft my itinerary"}
                {busy ? (
                  <RefreshCw className="spinning" size={16} />
                ) : (
                  <ArrowRight size={16} />
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {editing && (
        <Modal title="Make it your own." onClose={() => setEditing(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateTrip({
                ...active,
                days: active.days.map((d, i) =>
                  i === day
                    ? {
                        ...d,
                        activities: d.activities.map((a, j) =>
                          j === editing.index ? editing.value : a,
                        ),
                      }
                    : d,
                ),
              });
              setEditing(null);
              setNotice(
                "Activity updated. Save the journey to keep your changes.",
              );
            }}
          >
            <label>
              Activity
              <input
                required
                value={editing.value.title}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    value: { ...editing.value, title: e.target.value },
                  })
                }
              />
            </label>
            <div className="form-row">
              <label>
                Time
                <input
                  required
                  type="time"
                  value={editing.value.time}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      value: { ...editing.value, time: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Cost per person
                <input
                  required
                  type="number"
                  min="0"
                  value={editing.value.cost}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      value: { ...editing.value, cost: Number(e.target.value) },
                    })
                  }
                />
              </label>
            </div>
            <label>
              Description
              <textarea
                value={editing.value.description}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    value: { ...editing.value, description: e.target.value },
                  })
                }
              />
            </label>
            <label>
              Location
              <input
                required
                value={editing.value.location}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    value: { ...editing.value, location: e.target.value },
                  })
                }
              />
            </label>
            <label>
              Getting there
              <input
                value={editing.value.transport}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    value: { ...editing.value, transport: e.target.value },
                  })
                }
              />
            </label>
            <div className="form-footer">
              <button
                className="text-button danger"
                type="button"
                disabled={current.activities.length <= 1}
                onClick={() => {
                  updateTrip({
                    ...active,
                    days: active.days.map((d, i) =>
                      i === day
                        ? {
                            ...d,
                            activities: d.activities.filter(
                              (_, j) => j !== editing.index,
                            ),
                          }
                        : d,
                    ),
                  });
                  setEditing(null);
                }}
              >
                <Trash2 size={16} />
                Remove activity
              </button>
              <button className="button primary" type="submit">
                Keep changes
                <Check size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}
      {auth && (
        <Modal title="Keep your journeys close." onClose={() => setAuth(false)}>
          {supabase ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                try {
                  const { error } = await supabase!.auth.signInWithPassword({
                    email,
                    password,
                  });
                  if (error) throw error;
                  setAuth(false);
                  setNotice("Welcome back. Your cloud library is ready.");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Sign-in failed.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <p className="modal-intro">
                Sign in to your Roamcraft cloud library.
              </p>
              <label>
                Email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {error && (
                <p className="inline-error" role="alert">
                  {error}
                </p>
              )}
              <div className="form-footer">
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={async () => {
                    if (!email || password.length < 8) {
                      setError(
                        "Enter an email and a password with at least 8 characters.",
                      );
                      return;
                    }
                    setBusy(true);
                    const { error } = await supabase!.auth.signUp({
                      email,
                      password,
                    });
                    setBusy(false);
                    if (error) setError(error.message);
                    else {
                      setNotice(
                        "Account created. Check your email if confirmation is enabled.",
                      );
                      setAuth(false);
                    }
                  }}
                >
                  Create account
                </button>
                <button
                  type="submit"
                  className="button primary"
                  disabled={busy}
                >
                  {busy ? "Connecting…" : "Sign in"}
                  <ArrowRight size={16} />
                </button>
              </div>
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={async () => {
                  if (!email) {
                    setError("Enter your email first.");
                    return;
                  }
                  const { error } = await supabase!.auth.resetPasswordForEmail(
                    email,
                    { redirectTo: location.origin },
                  );
                  if (error) setError(error.message);
                  else setNotice("Password reset email requested.");
                }}
              >
                Forgot password?
              </button>
            </form>
          ) : (
            <div className="connection-note">
              <p>
                Cloud accounts will be available once Supabase is connected. You
                can already build, edit, export and save journeys on this
                browser.
              </p>
              <button className="button primary" onClick={() => setAuth(false)}>
                Continue exploring
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </Modal>
      )}
      {shareOpen && (
        <Modal title="Better, together." onClose={() => setShareOpen(false)}>
          <p className="modal-intro">
            Share a snapshot, or plan together in your cloud library.
          </p>
          <section className="share-section">
            <h3>A copy of this journey</h3>
            <p>
              Anyone with the snapshot link can read all details and notes, then
              save an independent copy.
            </p>
            <button className="button secondary" onClick={share}>
              <Share2 size={16} />
              Copy snapshot link
            </button>
            {shareToken && (
              <label>
                Snapshot link
                <textarea
                  readOnly
                  value={shareToken}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            )}
          </section>
          <section className="share-section">
            <h3>Plan with your people</h3>
            <p>
              Save this trip to the cloud first. The owner can add or remove
              existing Roamcraft accounts. Invited travelers find it by syncing
              their Saved trips.
            </p>
            <label>
              Traveler’s account email
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="traveler@example.com"
              />
            </label>
            <div className="actions">
              <button
                className="button primary"
                disabled={!user || !inviteEmail || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await inviteTraveler(active.id, inviteEmail);
                    setNotice(
                      "Traveler added. Ask them to sync their cloud library.",
                    );
                    setInviteEmail("");
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Could not invite traveler.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Invite to edit
                <Users size={16} />
              </button>
              <button
                className="text-button danger"
                disabled={!user || !inviteEmail || busy}
                onClick={async () => {
                  if (!supabase) return;
                  const { error } = await supabase.rpc("remove_trip_member", {
                    p_trip: active.id,
                    p_email: inviteEmail,
                  });
                  if (error) setError(error.message);
                  else setNotice("Shared access removed.");
                }}
              >
                Remove access
              </button>
            </div>
            <button
              className="text-button"
              disabled={!user || busy}
              onClick={async () => {
                if (
                  !confirm(
                    "Replace your current edits with the latest cloud copy?",
                  )
                )
                  return;
                try {
                  setActive(await refreshCloud(active.id));
                  setDay(0);
                  setShareOpen(false);
                  setNotice("Latest cloud copy loaded.");
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Could not refresh trip.",
                  );
                }
              }}
            >
              <RefreshCw size={15} />
              Refresh cloud copy
            </button>
            {!user && (
              <p className="form-help">
                Sign in to enable shared cloud editing.
              </p>
            )}
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
          </section>
        </Modal>
      )}
      {recovery && (
        <Modal title="A fresh start." onClose={() => setRecovery(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supabase) return;
              setBusy(true);
              const { error } = await supabase.auth.updateUser({ password });
              setBusy(false);
              if (error) setError(error.message);
              else {
                setRecovery(false);
                setPassword("");
                setNotice("Password updated.");
              }
            }}
          >
            <label>
              New password
              <input
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <p className="inline-error">{error}</p>}
            <button className="button primary" disabled={busy} type="submit">
              Update password
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function TripCard({ trip, onOpen }: { trip: Trip; onOpen: () => void }) {
  return (
    <button className="trip-card" onClick={onOpen}>
      <div className="trip-card-image">
        {imageFor(trip.preferences.destination) ? (
          <img
            src={imageFor(trip.preferences.destination)}
            alt={trip.preferences.destination}
          />
        ) : (
          <Map size={48} strokeWidth={1} />
        )}
        <span>{trip.days.length} days away</span>
      </div>
      <div className="trip-card-body">
        <small>{trip.preferences.destination}</small>
        <h3>{trip.title}</h3>
        <div>
          <span>
            {dateLabel(trip.preferences.start_date)} –{" "}
            {dateLabel(trip.preferences.end_date)}
          </span>
          <ArrowUpRight size={18} />
        </div>
      </div>
    </button>
  );
}
