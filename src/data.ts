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
  vibe: "Balanced",
  dietary_needs: "",
  mobility_needs: "",
  must_sees: [],
};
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
