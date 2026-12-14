import type { Trip } from "./types";
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max = 4000): value is string =>
  typeof value === "string" && value.length <= max;
const amount = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 10000000;
export function isTrip(value: unknown): value is Trip {
  if (
    !object(value) ||
    !text(value.id, 100) ||
    !text(value.title, 200) ||
    !text(value.summary) ||
    !text(value.updated_at, 100) ||
    !["ai"].includes(String(value.source))
  )
    return false;
  const p = value.preferences;
  if (
    object(p) &&
    ((p.vibe !== undefined &&
      ![
        "Balanced",
        "Relaxed",
        "Adventure",
        "Luxury",
        "Budget",
        "Romantic",
      ].includes(String(p.vibe))) ||
      (p.dietary_needs !== undefined && !text(p.dietary_needs, 500)) ||
      (p.mobility_needs !== undefined && !text(p.mobility_needs, 500)) ||
      (p.must_sees !== undefined &&
        (!Array.isArray(p.must_sees) ||
          p.must_sees.length > 6 ||
          !p.must_sees.every((t) => text(t, 200)))))
  )
    return false;
  if (
    !object(p) ||
    !text(p.destination, 150) ||
    !text(p.start_date, 10) ||
    !text(p.end_date, 10) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(p.start_date) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(p.end_date)
  )
    return false;
  const count =
    (Date.parse(p.end_date) - Date.parse(p.start_date)) / 86400000 + 1;
  if (
    !Number.isFinite(count) ||
    count < 1 ||
    count > 14 ||
    !amount(p.budget) ||
    p.budget <= 0 ||
    !Number.isInteger(p.group_size) ||
    Number(p.group_size) < 1 ||
    Number(p.group_size) > 20 ||
    !["USD", "INR", "EUR", "GBP", "JPY"].includes(String(p.currency)) ||
    !text(p.style, 50) ||
    !text(p.pace, 50) ||
    !text(p.notes, 2000) ||
    !Array.isArray(p.interests) ||
    !p.interests.every((i) => text(i, 60))
  )
    return false;
  if (
    !Array.isArray(value.days) ||
    value.days.length !== count ||
    !value.days.every(
      (d, i) =>
        object(d) &&
        d.day === i + 1 &&
        text(d.title, 200) &&
        text(d.area, 200) &&
        Array.isArray(d.activities) &&
        d.activities.length <= 10 &&
        d.activities.every(
          (a) =>
            object(a) &&
            text(a.time, 5) &&
            /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) &&
            text(a.title, 200) &&
            text(a.description) &&
            text(a.location, 300) &&
            text(a.category, 60) &&
            text(a.transport, 1000) &&
            amount(a.cost),
        ),
    )
  )
    return false;
  const stay = value.accommodation;
  return (
    object(stay) &&
    text(stay.name, 200) &&
    text(stay.description) &&
    amount(stay.nightly_cost) &&
    Array.isArray(value.tips) &&
    value.tips.length <= 10 &&
    value.tips.every((t) => text(t))
  );
}
