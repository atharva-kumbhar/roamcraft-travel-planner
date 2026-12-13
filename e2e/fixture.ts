import type { Trip } from "../src/types";
import { defaultPreferences } from "../src/data";
// Deterministic test response. Never imported by application code.
export function fixtureTrip(): Trip {
  return {
    id: "6a594d7e-c7ea-423a-b107-919f7f8a81d5",
    title: "Kyoto test journey",
    summary: "A structured response for automated checks.",
    preferences: { ...defaultPreferences },
    source: "ai",
    updated_at: "2026-12-13T00:00:00Z",
    accommodation: {
      name: "Test stay",
      description: "Near transit",
      nightly_cost: 65,
    },
    tips: ["Confirm opening hours"],
    days: Array.from({ length: 4 }, (_, i) => ({
      day: i + 1,
      title: `Explore Kyoto ${i + 1}`,
      area: "Higashiyama",
      activities: [
        {
          time: "09:00",
          title: "Morning temple visit",
          description: "Explore the temple grounds.",
          category: "Culture",
          cost: 10,
          location: "Kyoto",
          transport: "Walk 10 minutes",
        },
        {
          time: "12:00",
          title: "Lunch stop",
          description: "A local lunch.",
          category: "Food",
          cost: 20,
          location: "Kyoto",
          transport: "Walk 15 minutes",
        },
      ],
    })),
  };
}
