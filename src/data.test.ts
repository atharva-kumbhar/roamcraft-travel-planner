import { describe, it, expect } from "vitest";
import { tripCost } from "./data";
import { fixtureTrip } from "../e2e/fixture";
describe("group budget calculations", () => {
  it("counts group activity costs and shared rooms separately", () => {
    const t = fixtureTrip();
    t.preferences.group_size = 3;
    expect(tripCost(t)).toBe(30 * 4 * 3 + 65 * 3 * 2);
  });
  it("excludes accommodation for a day trip", () => {
    const t = fixtureTrip();
    t.days = t.days.slice(0, 1);
    expect(tripCost(t)).toBe(30);
  });
});
