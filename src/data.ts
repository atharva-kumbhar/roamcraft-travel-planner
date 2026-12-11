import type { Trip, Preferences } from "./types";
export const destinations = [
  {
    name: "Kyoto",
    country: "Japan",
    tag: "For the quietly curious",
    image:
      "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=85",
    position: "center",
  },
  {
    name: "Porto",
    country: "Portugal",
    tag: "Follow the afternoon light",
    image:
      "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&w=1000&q=85",
    position: "center",
  },
  {
    name: "Bali",
    country: "Indonesia",
    tag: "A little slower, a little greener",
    image:
      "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=85",
    position: "center",
  },
  {
    name: "Jaipur",
    country: "India",
    tag: "Stories in every shade",
    image:
      "https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1000&q=85",
    position: "center",
  },
];
export const defaultPreferences: Preferences = {
  destination: "Kyoto, Japan",
  start_date: "2027-04-09",
  end_date: "2027-04-12",
  budget: 800,
  currency: "USD",
  group_size: 1,
  style: "Solo",
  pace: "Balanced",
  interests: ["Culture", "Food", "Nature"],
  notes: "",
};
const kyoto = [
  {
    title: "Old streets & new discoveries",
    area: "Higashiyama",
    stops: [
      [
        "09:00",
        "A quiet start at Kiyomizu-dera",
        "Walk the hillside temple grounds early, before the busiest hours.",
        "Culture",
        6,
        "Kiyomizu-dera",
        "Bus to Gojo-zaka, then a 15-minute uphill walk",
      ],
      [
        "12:00",
        "Lunch along Ninenzaka",
        "Try a small soba shop, then wander the preserved lanes at your own pace.",
        "Food",
        16,
        "Ninenzaka",
        "Walk 10 minutes downhill",
      ],
      [
        "15:00",
        "Tea, with time to linger",
        "Pause for matcha near Yasaka Pagoda and browse the independent craft shops.",
        "Food",
        12,
        "Yasaka Pagoda",
        "Walk 8 minutes",
      ],
      [
        "18:00",
        "An evening in Gion",
        "Explore the public lanes respectfully, then settle into a casual izakaya.",
        "Dining",
        28,
        "Gion",
        "Walk 15 minutes toward Yasaka Shrine",
      ],
    ],
  },
  {
    title: "Bamboo paths & river light",
    area: "Arashiyama",
    stops: [
      [
        "08:00",
        "The bamboo grove, before the crowds",
        "Take the main bamboo path and continue into the quieter side streets.",
        "Nature",
        0,
        "Arashiyama Bamboo Grove",
        "JR train to Saga-Arashiyama, then walk",
      ],
      [
        "11:00",
        "A garden worth slowing down for",
        "Explore Tenryu-ji’s landscape garden with the mountains as its backdrop.",
        "Culture",
        6,
        "Tenryu-ji",
        "Walk 8 minutes",
      ],
      [
        "13:00",
        "A riverside lunch",
        "Look for a seasonal set lunch near the Katsura River.",
        "Food",
        18,
        "Togetsukyo Bridge",
        "Walk 10 minutes",
      ],
      [
        "16:00",
        "Riverbank wandering",
        "Leave an unhurried afternoon for riverside walks and local shops.",
        "Nature",
        8,
        "Katsura River",
        "Walk along the east riverbank",
      ],
    ],
  },
  {
    title: "Torii gates & market plates",
    area: "Fushimi & central Kyoto",
    stops: [
      [
        "08:00",
        "Through the vermilion gates",
        "Follow the lower Fushimi Inari trail; turn around whenever it feels right.",
        "Culture",
        0,
        "Fushimi Inari Taisha",
        "JR Nara line to Inari Station",
      ],
      [
        "12:00",
        "A taste of Nishiki",
        "Explore the market with a small tasting budget; eat only where permitted.",
        "Food",
        22,
        "Nishiki Market",
        "Keihan train to Gion-Shijo, then walk",
      ],
      [
        "15:00",
        "An afternoon of small discoveries",
        "Browse ceramics and stationery around Teramachi.",
        "Shopping",
        15,
        "Teramachi Street",
        "Walk 8 minutes",
      ],
      [
        "18:00",
        "Dinner by the Kamo River",
        "Choose a relaxed restaurant near Pontocho for your last full evening.",
        "Dining",
        30,
        "Pontocho",
        "Walk 12 minutes",
      ],
    ],
  },
  {
    title: "One last morning, your way",
    area: "Northern Higashiyama",
    stops: [
      [
        "09:00",
        "The Philosopher’s Path",
        "Follow the canal for a gentle final morning and stop at a neighborhood café.",
        "Nature",
        8,
        "Philosopher’s Path",
        "City bus to Ginkakuji-michi",
      ],
      [
        "12:00",
        "A seasonal farewell lunch",
        "Keep lunch near your accommodation and leave plenty of time for departure.",
        "Food",
        20,
        "Kyoto Station",
        "Bus or subway; allow 45 minutes",
      ],
    ],
  },
];
export function sampleTrip(p: Preferences = defaultPreferences): Trip {
  const count = Math.min(
    14,
    Math.max(
      1,
      Math.round(
        (Date.parse(p.end_date) - Date.parse(p.start_date)) / 86400000,
      ) + 1,
    ),
  );
  const isKyoto = p.destination.toLowerCase().includes("kyoto");
  return {
    id: crypto.randomUUID(),
    title: isKyoto
      ? "A little lost in Kyoto"
      : `Your ${p.destination.split(",")[0]} chapter`,
    summary: isKyoto
      ? "Temple mornings, tiny tea shops, and the kind of streets you’ll want to get lost in. A thoughtful escape, with room for the unexpected."
      : "A sample planning framework. Connect the AI service for destination-specific recommendations.",
    preferences: { ...p },
    source: "sample",
    updated_at: new Date().toISOString(),
    days: Array.from({ length: count }, (_, i) => {
      const d = kyoto[i % 4];
      const stops = p.pace === "Relaxed" ? d.stops.slice(0, 3) : d.stops;
      return {
        day: i + 1,
        title: isKyoto
          ? d.title
          : `Explore ${p.destination.split(",")[0]} · day ${i + 1}`,
        area: isKyoto ? d.area : "Choose a walkable neighborhood",
        activities: stops.map((s) => ({
          time: String(s[0]),
          title: isKyoto ? String(s[1]) : `${s[3]} discovery`,
          description: isKyoto
            ? String(s[2])
            : "Sample activity — replace with a researched local recommendation.",
          category: String(s[3]),
          cost: Number(s[4]),
          location: isKyoto ? String(s[5]) : p.destination,
          transport: isKyoto
            ? String(s[6])
            : "Check local transport and distances",
        })),
      };
    }),
    accommodation: {
      name: isKyoto
        ? "A small stay in Higashiyama"
        : "A centrally located stay",
      description:
        "Accommodation category suggestion, not a booking or verified availability. Choose a stay near transit.",
      nightly_cost: p.style === "Couple" ? 110 : 65,
    },
    tips: [
      "Prices are estimates per person in your selected currency; confirm opening hours and availability.",
      "Keep a little breathing room between stops. Routes are suggestions, not live navigation.",
      "Travel responsibly: follow local photography rules and respect residential streets.",
    ],
  };
}
export function imageFor(destination: string) {
  return destinations.find((d) =>
    destination.toLowerCase().includes(d.name.toLowerCase()),
  )?.image;
}
export function tripCost(t: Trip) {
  return (
    t.days.reduce(
      (sum, d) => sum + d.activities.reduce((s, a) => s + a.cost, 0),
      0,
    ) *
      t.preferences.group_size +
    t.accommodation.nightly_cost *
      Math.max(0, t.days.length - 1) *
      Math.ceil(t.preferences.group_size / 2)
  );
}
