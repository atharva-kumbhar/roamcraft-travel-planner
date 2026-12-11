import { describe, it, expect } from "vitest";
import { defaultPreferences, sampleTrip, tripCost } from "./data";
describe("trip planning calculations", () => {
  it("includes arrival and departure and respects relaxed pacing", () => {
    const t = sampleTrip({ ...defaultPreferences, pace: "Relaxed" });
    expect(t.days).toHaveLength(4);
    expect(t.days.every((d) => d.activities.length <= 3)).toBe(true);
  });
  it("counts group activity costs and shared rooms separately", () => {
    const t = sampleTrip({ ...defaultPreferences, group_size: 3 });
    const activities = t.days.reduce(
      (s, d) => s + d.activities.reduce((x, a) => x + a.cost, 0),
      0,
    );
    expect(tripCost(t)).toBe(activities * 3 + 65 * 3 * 2);
  });
  it("does not present Kyoto venues as recommendations for another city", () => {
    const t = sampleTrip({
      ...defaultPreferences,
      destination: "Paris, France",
    });
    expect(t.source).toBe("sample");
    expect(t.days[0].activities[0].location).toBe("Paris, France");
    expect(t.summary).toContain("framework");
  });
  it("allows a one-day itinerary without an overnight cost", () => {
    const t = sampleTrip({
      ...defaultPreferences,
      end_date: defaultPreferences.start_date,
    });
    expect(t.days).toHaveLength(1);
    expect(tripCost(t)).toBe(
      t.days[0].activities.reduce((s, a) => s + a.cost, 0),
    );
  });
});
