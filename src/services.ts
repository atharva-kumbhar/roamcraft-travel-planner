import { createClient } from "@supabase/supabase-js";
import type { Trip, Preferences } from "./types";
import { isTrip } from "./validation";
const env = (import.meta as unknown as { env: Record<string, string> }).env;
export const supabase =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    : null;
export const apiBase = env.VITE_API_URL || "";
export async function request<T>(path: string, body: unknown): Promise<T> {
  const session = supabase
    ? (await supabase.auth.getSession()).data.session
    : null;
  const response = await fetch(`${apiBase}/api${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) {
    let detail =
      "The planner could not complete this request. Please try again.";
    try {
      const data = await response.json();
      if (typeof data.detail === "string") detail = data.detail;
    } catch {}
    throw new Error(detail);
  }
  return response.json();
}
export const generateTrip = (preferences: Preferences) =>
  request<Trip>("/generate", preferences);
const versions = new Map<string, number>();
export async function saveCloud(trip: Trip) {
  if (!supabase) throw Error("Cloud storage is not configured.");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw Error("Sign in to save to your cloud library.");
  const { data: existing, error: lookupError } = await supabase
    .from("trips")
    .select("version")
    .eq("id", trip.id)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) {
    const known = versions.get(trip.id);
    if (known === undefined || existing.version !== known)
      throw Error(
        "This shared trip has newer edits. Refresh the cloud copy before saving. Export your current copy first to keep your changes.",
      );
    const { data, error } = await supabase
      .from("trips")
      .update({
        title: trip.title,
        data: trip,
        updated_at: new Date().toISOString(),
        version: existing.version + 1,
      })
      .eq("id", trip.id)
      .eq("version", existing.version)
      .select("version");
    if (error) throw error;
    if (!data?.length)
      throw Error(
        "Another traveler just saved changes. Refresh the cloud copy before saving.",
      );
    versions.set(trip.id, data[0].version);
  } else {
    const { error } = await supabase.from("trips").insert({
      id: trip.id,
      owner_id: user.id,
      title: trip.title,
      data: trip,
    });
    if (error) throw error;
    versions.set(trip.id, 0);
  }
}
export async function loadCloud(): Promise<Trip[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("trips")
    .select("id,data,version")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data || []).map((r) => {
    if (!isTrip(r.data))
      throw Error("A cloud itinerary has an invalid format.");
    versions.set(r.id, r.version);
    return r.data as Trip;
  });
}
export async function refreshCloud(id: string): Promise<Trip> {
  if (!supabase) throw Error("Cloud storage is not configured.");
  const { data, error } = await supabase
    .from("trips")
    .select("data,version")
    .eq("id", id)
    .single();
  if (error) throw error;
  if (!isTrip(data.data))
    throw Error("This cloud itinerary has an invalid format.");
  versions.set(id, data.version);
  return data.data as Trip;
}
export async function inviteTraveler(id: string, email: string) {
  if (!supabase) throw Error("Cloud storage is not configured.");
  const { error } = await supabase.rpc("invite_trip_member", {
    p_trip: id,
    p_email: email.trim(),
  });
  if (error) throw error;
}
