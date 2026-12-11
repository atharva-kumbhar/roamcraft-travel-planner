import { describe, it, expect } from "vitest";
import { isTrip } from "./validation";
import { sampleTrip } from "./data";
describe("shared itinerary validation", () => {
  it("accepts a complete sample", () =>
    expect(isTrip(sampleTrip())).toBe(true));
  it("rejects malformed shared content before rendering", () => {
    const t = sampleTrip();
    expect(isTrip({ ...t, days: [{ title: { unexpected: "object" } }] })).toBe(
      false,
    );
    expect(
      isTrip({ ...t, preferences: { ...t.preferences, currency: "INVALID" } }),
    ).toBe(false);
  });
});
