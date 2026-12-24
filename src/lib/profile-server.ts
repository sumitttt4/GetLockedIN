import type { SupabaseClient, User } from "@supabase/supabase-js";
import { sanitizeUsername } from "./dreams";
import type { Profile } from "./types";

/**
 * Ensures the signed-in user has a valid row in `public.profiles` with a clean
 * lowercase username. Handles both fresh signups and legacy accounts where the
 * DB trigger didn't populate `username`.
 */
export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User,
  preferredUsername?: string | null,
  preferredDisplayName?: string | null
): Promise<Profile | null> {
  const { data: existing } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const metaUsername =
    preferredUsername ||
    (user.user_metadata?.username as string | undefined) ||
    (user.user_metadata?.preferred_username as string | undefined) ||
    "";

  const metaDisplayName =
    preferredDisplayName ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    "";

  // Build a safe fallback handle
  const emailPrefix = (user.email || "dreamer").split("@")[0];
  let desiredHandle = sanitizeUsername(metaUsername || emailPrefix);
  if (desiredHandle.length < 3) {
    desiredHandle = `dreamer_${user.id.replace(/-/g, "").slice(0, 6)}`;
  }

  // If profile already exists and has a valid username, optionally claim preferred handle if user still has default/auto handle
  if (existing && existing.username && existing.username.length >= 3) {
    if (preferredUsername) {
      const cleanPref = sanitizeUsername(preferredUsername);
      if (
        cleanPref.length >= 3 &&
        cleanPref !== existing.username &&
        existing.username.startsWith("dreamer_")
      ) {
        const { data: taken } = await supabase
          .from("profiles")
          .select("id")
          .ilike("username", cleanPref)
          .neq("id", user.id)
          .maybeSingle();

        if (!taken) {
          const { data: updated } = await supabase
            .from("profiles")
            .update({ username: cleanPref })
            .eq("id", user.id)
            .select("*")
            .maybeSingle();
          if (updated) {
            return mapProfileRow(updated, user.email);
          }
        }
      }
    }
    return mapProfileRow(existing, user.email);
  }

  // Pick a unique handle
  let candidate = desiredHandle;
  const { data: collision } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", candidate)
    .neq("id", user.id)
    .maybeSingle();

  if (collision) {
    const suffix = user.id.replace(/-/g, "").slice(0, 4);
    candidate = `${desiredHandle.slice(0, 19)}_${suffix}`;
  }

  const displayName =
    metaDisplayName.trim() ||
    existing?.display_name ||
    candidate;

  if (existing) {
    const { data: updated } = await supabase
      .from("profiles")
      .update({
        username: candidate,
        display_name: displayName,
        is_public: existing.is_public ?? true,
      })
      .eq("id", user.id)
      .select("*")
      .maybeSingle();

    if (updated) return mapProfileRow(updated, user.email);
  } else {
    const { data: inserted } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        username: candidate,
        display_name: displayName,
        avatar_url: (user.user_metadata?.avatar_url as string | undefined) || null,
        is_public: true,
        has_paid: true,
      })
      .select("*")
      .maybeSingle();

    if (inserted) return mapProfileRow(inserted, user.email);
  }

  // Final read fallback
  const { data: fallback } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return fallback ? mapProfileRow(fallback, user.email) : {
    id: user.id,
    username: candidate,
    display_name: displayName,
    bio: null,
    location: null,
    website: null,
    avatar_url: null,
    is_public: true,
    email: user.email,
  };
}

export function mapProfileRow(row: any, email?: string): Profile {
  return {
    id: row.id,
    username: row.username || "dreamer",
    display_name: row.display_name || row.username || "Dreamer",
    bio: row.bio ?? null,
    location: row.location ?? null,
    website: row.website ?? null,
    avatar_url: row.avatar_url ?? null,
    is_public: row.is_public ?? true,
    streak_count: Number(row.streak_count ?? 0),
    created_at: row.created_at ?? row.updated_at ?? null,
    email,
  };
}

export async function computeUserActivity(
  supabase: SupabaseClient,
  userId: string
): Promise<{ logs: { date: string; count: number }[]; streak: number }> {
  const [ledgerRes, updatesRes] = await Promise.all([
    supabase
      .from("ledger")
      .select("log_date")
      .eq("user_id", userId)
      .order("log_date", { ascending: false })
      .limit(120),
    supabase
      .from("dream_updates")
      .select("created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const countByDate = new Map<string, number>();

  for (const row of ledgerRes.data || []) {
    if (row.log_date) {
      countByDate.set(row.log_date, (countByDate.get(row.log_date) || 0) + 1);
    }
  }

  for (const row of updatesRes.data || []) {
    if (row.created_at) {
      const dateStr = new Date(row.created_at).toISOString().split("T")[0];
      countByDate.set(dateStr, (countByDate.get(dateStr) || 0) + 1);
    }
  }

  const logs = Array.from(countByDate.entries()).map(([date, count]) => ({
    date,
    count,
  }));

  let streak = 0;
  const todayStr = new Date().toISOString().split("T")[0];
  const yesterdayStr = new Date(Date.now() - 86400000)
    .toISOString()
    .split("T")[0];

  if (countByDate.has(todayStr) || countByDate.has(yesterdayStr)) {
    const cursor = new Date();
    if (!countByDate.has(todayStr) && countByDate.has(yesterdayStr)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (countByDate.has(cursor.toISOString().split("T")[0])) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  return { logs, streak };
}

