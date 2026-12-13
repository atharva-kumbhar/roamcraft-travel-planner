import { describe, it, expect } from "vitest";
import { isTrip } from "./validation";
import { fixtureTrip } from "../e2e/fixture";
describe("shared itinerary validation", () => {
  it("accepts a complete AI itinerary", () =>
    expect(isTrip(fixtureTrip())).toBe(true));
  it("rejects malformed shared content before rendering", () => {
    const t = fixtureTrip();
    expect(isTrip({ ...t, days: [{ title: { unexpected: "object" } }] })).toBe(
      false,
    );
    expect(
      isTrip({ ...t, preferences: { ...t.preferences, currency: "INVALID" } }),
    ).toBe(false);
  });
});
