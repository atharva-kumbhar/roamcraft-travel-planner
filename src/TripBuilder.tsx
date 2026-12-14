import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, RefreshCw } from "lucide-react";
import type { Preferences, Recommendation } from "./types";
import { request } from "./services";

type Props = {
  preferences: Preferences;
  onChange: (p: Preferences) => void;
  onSubmit: (e: FormEvent) => void;
  busy: boolean;
  error: string;
  signedIn: boolean;
};
const currency = (n: number, c: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: c,
    maximumFractionDigits: 0,
  }).format(n);

export default function TripBuilder({
  preferences: p,
  onChange,
  onSubmit,
  busy,
  error,
  signedIn,
}: Props) {
  const [step, setStep] = useState(0);
  const [ideas, setIdeas] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const change = (next: Preferences) => {
    setIdeas([]);
    setLocalError("");
    onChange({ ...next, must_sees: [] });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError("");
    const count =
      (Date.parse(p.end_date) - Date.parse(p.start_date)) / 86400000 + 1;
    if (
      !p.destination.trim() ||
      !Number.isFinite(count) ||
      count < 1 ||
      count > 14
    ) {
      setLocalError("Choose a destination and a trip between 1 and 14 days.");
      setStep(0);
      return;
    }
    if (step < 2) setStep(step + 1);
    else onSubmit(e);
  };
  const recommend = async () => {
    setLoading(true);
    setLocalError("");
    try {
      const data = await request<{ ideas: Recommendation[] }>(
        "/recommendations",
        p,
      );
      setIdeas(data.ideas);
    } catch (e) {
      setLocalError(
        e instanceof Error
          ? e.message
          : "Could not find trip ideas. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={submit}>
      <ol className="builder-steps" aria-label="Trip planning steps">
        {["The essentials", "Your kind of trip", "Review & ideas"].map(
          (title, i) => (
            <li
              key={title}
              aria-current={step === i ? "step" : undefined}
              className={i === step ? "current" : i < step ? "complete" : ""}
            >
              <span>{i < step ? <Check size={13} /> : i + 1}</span>
              {title}
            </li>
          ),
        )}
      </ol>
      {step === 0 && (
        <>
          <label>
            Where are you headed?
            <input
              autoFocus
              required
              minLength={2}
              maxLength={150}
              placeholder="City, country"
              value={p.destination}
              onChange={(e) => change({ ...p, destination: e.target.value })}
            />
          </label>
          <div className="form-row">
            <label>
              Arrival
              <input
                required
                type="date"
                value={p.start_date}
                onChange={(e) => change({ ...p, start_date: e.target.value })}
              />
            </label>
            <label>
              Departure
              <input
                required
                type="date"
                min={p.start_date}
                value={p.end_date}
                onChange={(e) => change({ ...p, end_date: e.target.value })}
              />
            </label>
          </div>
          <div className="form-row three">
            <label>
              Total group budget
              <input
                required
                type="number"
                min={1}
                max={10000000}
                value={p.budget}
                onChange={(e) =>
                  change({ ...p, budget: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Currency
              <select
                value={p.currency}
                onChange={(e) => change({ ...p, currency: e.target.value })}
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
                min={1}
                max={20}
                value={p.group_size}
                onChange={(e) =>
                  change({ ...p, group_size: Number(e.target.value) })
                }
              />
            </label>
          </div>
        </>
      )}
      {step === 1 && (
        <>
          <div className="form-row">
            <label>
              Travel style
              <select
                value={p.style}
                onChange={(e) => change({ ...p, style: e.target.value })}
              >
                {["Solo", "Couple", "Friends", "Family"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Your pace
              <select
                value={p.pace}
                onChange={(e) => change({ ...p, pace: e.target.value })}
              >
                {["Relaxed", "Balanced", "Packed"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            The feeling you’re after
            <select
              value={p.vibe || "Balanced"}
              onChange={(e) =>
                change({ ...p, vibe: e.target.value as Preferences["vibe"] })
              }
            >
              {[
                "Balanced",
                "Relaxed",
                "Adventure",
                "Luxury",
                "Budget",
                "Romantic",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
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
                  type="button"
                  key={i}
                  aria-pressed={p.interests.includes(i)}
                  className={p.interests.includes(i) ? "selected" : ""}
                  onClick={() =>
                    change({
                      ...p,
                      interests: p.interests.includes(i)
                        ? p.interests.filter((x) => x !== i)
                        : [...p.interests, i],
                    })
                  }
                >
                  {p.interests.includes(i) && <Check size={12} />} {i}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            Dietary needs
            <input
              value={p.dietary_needs || ""}
              onChange={(e) => change({ ...p, dietary_needs: e.target.value })}
              maxLength={500}
              placeholder="Vegetarian, allergies, halal, or other needs"
            />
          </label>
          <label>
            Mobility & accessibility needs
            <input
              value={p.mobility_needs || ""}
              onChange={(e) => change({ ...p, mobility_needs: e.target.value })}
              maxLength={500}
              placeholder="Step-free access, shorter walks, rest breaks…"
            />
          </label>
          <label>
            Anything else we should know?
            <textarea
              value={p.notes}
              onChange={(e) => change({ ...p, notes: e.target.value })}
              maxLength={2000}
              placeholder="Must-sees, accommodation preferences, or shared group interests…"
            />
          </label>
        </>
      )}
      {step === 2 && (
        <>
          <section className="trip-review" aria-label="Trip summary">
            <h3>{p.destination}</h3>
            <p>
              {p.start_date} to {p.end_date} · {p.group_size}{" "}
              {p.group_size === 1 ? "traveler" : "travelers"}
            </p>
            <dl>
              <div>
                <dt>Group budget</dt>
                <dd>{currency(p.budget, p.currency)}</dd>
              </div>
              <div>
                <dt>Style & pace</dt>
                <dd>
                  {p.style} · {p.pace}
                </dd>
              </div>
              <div>
                <dt>Vibe</dt>
                <dd>{p.vibe || "Balanced"}</dd>
              </div>
              <div>
                <dt>Interests</dt>
                <dd>{p.interests.join(", ") || "Open to discovery"}</dd>
              </div>
              {p.dietary_needs && (
                <div>
                  <dt>Dietary needs</dt>
                  <dd>{p.dietary_needs}</dd>
                </div>
              )}
              {p.mobility_needs && (
                <div>
                  <dt>Accessibility</dt>
                  <dd>{p.mobility_needs}</dd>
                </div>
              )}
              {p.notes && (
                <div>
                  <dt>Your notes</dt>
                  <dd>{p.notes}</dd>
                </div>
              )}
            </dl>
          </section>
          <section className="recommendation-section">
            <div className="section-heading">
              <div>
                <h3>A few ideas to start with</h3>
                <p>
                  Optional: find experiences and choose a few favorites before
                  building your days.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="button secondary"
              disabled={!signedIn || loading || busy}
              onClick={recommend}
            >
              <RefreshCw size={15} className={loading ? "spinning" : ""} />
              {loading
                ? "Finding ideas…"
                : ideas.length
                  ? "Refresh ideas"
                  : "Find personalized ideas"}
            </button>
            {!signedIn && (
              <p className="form-help">
                Sign in to get personalized ideas, or continue to sign in and
                build your itinerary.
              </p>
            )}
            {ideas.length > 0 && (
              <>
                <p className="form-help">
                  AI suggestions and estimated costs, not verified availability.
                  Select up to six favorites.
                </p>
                <div className="recommendation-list">
                  {ideas.map((idea, i) => {
                    const selected = (p.must_sees || []).includes(idea.title);
                    return (
                      <button
                        type="button"
                        className={selected ? "selected" : ""}
                        aria-pressed={selected}
                        key={`${idea.title}-${i}`}
                        onClick={() =>
                          onChange({
                            ...p,
                            must_sees: selected
                              ? (p.must_sees || []).filter(
                                  (t) => t !== idea.title,
                                )
                              : [...(p.must_sees || []), idea.title].slice(
                                  0,
                                  6,
                                ),
                          })
                        }
                      >
                        <span className="idea-category">
                          {idea.category} ·{" "}
                          {currency(idea.estimated_cost, p.currency)} / person
                        </span>
                        <strong>
                          {idea.title}
                          {selected && <Check size={16} />}
                        </strong>
                        <span>{idea.description}</span>
                        <small>{idea.location}</small>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {(p.must_sees || []).length > 0 && (
              <p className="form-help">Prioritize: {p.must_sees!.join(", ")}</p>
            )}
          </section>
        </>
      )}
      {(localError || error) && (
        <p className="inline-error" role="alert">
          {localError || error}
        </p>
      )}
      <div className="form-footer">
        {step > 0 ? (
          <button
            type="button"
            className="text-button"
            disabled={busy || loading}
            onClick={() => {
              setStep(step - 1);
              setLocalError("");
            }}
          >
            <ArrowLeft size={15} />
            Back
          </button>
        ) : (
          <small>1–14 days · Budget covers the whole group</small>
        )}
        <button
          type="submit"
          className="button primary"
          disabled={busy || loading}
        >
          {busy
            ? "Putting it together…"
            : step < 2
              ? "Continue"
              : "Craft my itinerary"}
          {busy ? (
            <RefreshCw className="spinning" size={16} />
          ) : (
            <ArrowRight size={16} />
          )}
        </button>
      </div>
    </form>
  );
}
