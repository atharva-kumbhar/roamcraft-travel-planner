export type Preferences = {
  destination: string;
  start_date: string;
  end_date: string;
  budget: number;
  currency: string;
  group_size: number;
  style: string;
  pace: string;
  interests: string[];
  notes: string;
  vibe?:
    "Balanced" | "Relaxed" | "Adventure" | "Luxury" | "Budget" | "Romantic";
  dietary_needs?: string;
  mobility_needs?: string;
  must_sees?: string[];
};
export type Recommendation = {
  title: string;
  category: string;
  description: string;
  location: string;
  estimated_cost: number;
};
export type Activity = {
  time: string;
  title: string;
  description: string;
  category: string;
  cost: number;
  location: string;
  transport: string;
};
export type Day = {
  day: number;
  title: string;
  area: string;
  activities: Activity[];
};
export type Trip = {
  id: string;
  title: string;
  summary: string;
  preferences: Preferences;
  days: Day[];
  accommodation: { name: string; description: string; nightly_cost: number };
  tips: string[];
  source: "ai";
  updated_at: string;
};
