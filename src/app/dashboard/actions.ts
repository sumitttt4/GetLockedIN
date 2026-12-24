"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import {
  computeProgressPercent,
  normalizeDreamRow,
  sanitizeUsername,
} from "@/lib/dreams";
import { computeUserActivity, ensureUserProfile } from "@/lib/profile-server";
import type {
  ActivityDay,
  Dream,
  DreamMilestone,
  DreamStatus,
  DreamVisibility,
  Profile,
  StripeSummary,
  TrackingType,
} from "@/lib/types";

// -----------------------------------------------------------------------------
// PROFILE ACTIONS
// -----------------------------------------------------------------------------

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return ensureUserProfile(supabase, user);
}

export async function updateProfile(input: {
  username: string;
  display_name: string;
  bio: string;
  location: string;
  website: string;
  is_public: boolean;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const currentProfile = await ensureUserProfile(supabase, user);
  const cleanUsername = sanitizeUsername(input.username);

  if (cleanUsername.length < 3) {
    return {
      error: "Handle must be at least 3 characters (letters, numbers, underscores).",
    };
  }

  // Check uniqueness if changed
  if (cleanUsername !== currentProfile?.username?.toLowerCase()) {
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", cleanUsername)
      .neq("id", user.id)
      .maybeSingle();

    if (existing) {
      return { error: `@${cleanUsername} is already taken. Try another handle.` };
    }
  }

  let website = input.website.trim();
  if (website && !/^https?:\/\//i.test(website)) {
    website = `https://${website}`;
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username: cleanUsername,
      display_name: input.display_name.trim() || cleanUsername,
      bio: input.bio.trim() || null,
      location: input.location.trim() || null,
      website: website || null,
      is_public: input.is_public,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/explore");
  revalidatePath("/");
  if (currentProfile?.username) {
    revalidatePath(`/u/${currentProfile.username}`);
  }
  revalidatePath(`/u/${cleanUsername}`);

  return { success: "Profile saved!", username: cleanUsername };
}

// -----------------------------------------------------------------------------
// DREAM (GOAL) ACTIONS
// -----------------------------------------------------------------------------

export async function getDreams(): Promise<Dream[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: goals, error } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", user.id)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !goals) {
    console.error("Error fetching dreams:", error);
    return [];
  }

  const goalIds = goals.map((g) => g.id);

  // Fetch likes count & updates count in parallel
  const [likesRes, updatesRes] = await Promise.all([
    goalIds.length > 0
      ? supabase.from("goal_likes").select("goal_id, user_id").in("goal_id", goalIds)
      : Promise.resolve({ data: [] as any[] }),
    goalIds.length > 0
      ? supabase.from("dream_updates").select("goal_id").in("goal_id", goalIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const likesMap = new Map<string, { count: number; liked: boolean }>();
  for (const row of likesRes.data || []) {
    const entry = likesMap.get(row.goal_id) || { count: 0, liked: false };
    entry.count += 1;
    if (row.user_id === user.id) entry.liked = true;
    likesMap.set(row.goal_id, entry);
  }

  const updatesMap = new Map<string, number>();
  for (const row of updatesRes.data || []) {
    updatesMap.set(row.goal_id, (updatesMap.get(row.goal_id) || 0) + 1);
  }

  return goals.map((row) => {
    const likeInfo = likesMap.get(row.id);
    return normalizeDreamRow({
      ...row,
      likes_count: likeInfo?.count || 0,
      user_has_liked: likeInfo?.liked || false,
      updates_count: updatesMap.get(row.id) || 0,
    });
  });
}

// Backwards-compatible alias
export async function getGoals(): Promise<Dream[]> {
  return getDreams();
}

export interface CreateDreamInput {
  title: string;
  description?: string;
  category?: string;
  tracking_type: TrackingType;
  starting_note?: string;
  current_note?: string;
  target_value?: number | null;
  current_value?: number;
  unit?: string;
  progress_percent?: number;
  milestones?: DreamMilestone[];
  deadline?: string | null;
  visibility?: DreamVisibility;
}

export async function createDream(input: CreateDreamInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in to add a dream." };

  const profile = await ensureUserProfile(supabase, user);

  const title = input.title.trim();
  if (!title) {
    return { error: "Give your dream a clear title." };
  }

  const milestones = Array.isArray(input.milestones)
    ? input.milestones.filter((m) => m.title.trim().length > 0)
    : [];

  const progress = computeProgressPercent({
    tracking_type: input.tracking_type,
    current_value: input.current_value ?? 0,
    target_value: input.target_value ?? null,
    milestones,
    progress_percent: input.progress_percent ?? 0,
    status: "active",
  });

  const status: DreamStatus = progress >= 100 ? "completed" : "active";
  const nowIso = new Date().toISOString();

  const fullPayload = {
    user_id: user.id,
    title,
    description: input.description?.trim() || null,
    category: input.category || "life",
    tracking_type: input.tracking_type,
    starting_note: input.starting_note?.trim() || null,
    current_note: input.current_note?.trim() || input.starting_note?.trim() || null,
    progress_percent: progress,
    milestones,
    target_value:
      input.tracking_type === "metric" && input.target_value
        ? Number(input.target_value)
        : null,
    current_value:
      input.tracking_type === "metric" ? Number(input.current_value ?? 0) : 0,
    unit: input.tracking_type === "metric" ? (input.unit?.trim() || "") : "",
    deadline: input.deadline?.trim() || null,
    visibility: input.visibility || "public",
    status,
    updated_at: nowIso,
    achieved_at: status === "completed" ? nowIso : null,
  };

  let insertedId: string | null = null;
  const { data: created, error } = await supabase
    .from("goals")
    .insert(fullPayload)
    .select("id")
    .single();

  if (error) {
    // Graceful hint if user hasn't run src/lib/migration.sql on an older Supabase DB yet
    if (error.message.includes("column") || error.message.includes("schema cache")) {
      return {
        error:
          "Your Supabase database needs the latest migration (src/lib/migration.sql) to store dream milestones and progress notes.",
      };
    }
    return { error: error.message };
  }

  insertedId = created?.id || null;

  // Record Day-0 initial snapshot in timeline if user provided a note
  const initialNote = input.current_note?.trim() || input.starting_note?.trim();
  if (insertedId && initialNote) {
    await supabase.from("dream_updates").insert({
      goal_id: insertedId,
      user_id: user.id,
      note: initialNote,
      progress_before: 0,
      progress_after: progress,
      value_snapshot:
        input.tracking_type === "metric" ? Number(input.current_value ?? 0) : null,
    });
  }

  // Light up today's activity in ledger
  await upsertTodayActivity(supabase, user.id, `Added dream: ${title}`, insertedId);

  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
  }

  return { success: "Dream added to your board!", id: insertedId };
}

export interface UpdateDreamInput {
  title?: string;
  description?: string | null;
  category?: string;
  starting_note?: string | null;
  tracking_type?: TrackingType;
  target_value?: number | null;
  current_value?: number;
  unit?: string;
  milestones?: DreamMilestone[];
  progress_percent?: number;
  deadline?: string | null;
  visibility?: DreamVisibility;
  status?: DreamStatus;
  is_pinned?: boolean;
}

export async function updateDream(dreamId: string, input: UpdateDreamInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const { data: existing, error: fetchError } = await supabase
    .from("goals")
    .select("*")
    .eq("id", dreamId)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !existing) {
    return { error: "Dream not found." };
  }

  const nextTracking = input.tracking_type ?? existing.tracking_type ?? "metric";
  const nextMilestones = input.milestones ?? existing.milestones ?? [];
  const nextTarget =
    input.target_value !== undefined ? input.target_value : existing.target_value;
  const nextCurrent =
    input.current_value !== undefined
      ? input.current_value
      : existing.current_value;
  const nextStatus = input.status ?? existing.status ?? "active";

  const nextProgress = computeProgressPercent({
    tracking_type: nextTracking,
    current_value: nextCurrent,
    target_value: nextTarget,
    milestones: nextMilestones,
    progress_percent: input.progress_percent ?? existing.progress_percent,
    status: nextStatus,
  });

  const resolvedStatus: DreamStatus =
    nextStatus === "paused"
      ? "paused"
      : nextProgress >= 100
      ? "completed"
      : nextStatus === "completed"
      ? "completed"
      : "active";

  const nowIso = new Date().toISOString();

  const { error } = await supabase
    .from("goals")
    .update({
      title: input.title !== undefined ? input.title.trim() : existing.title,
      description:
        input.description !== undefined
          ? input.description?.trim() || null
          : existing.description,
      category: input.category ?? existing.category,
      starting_note:
        input.starting_note !== undefined
          ? input.starting_note?.trim() || null
          : existing.starting_note,
      tracking_type: nextTracking,
      target_value: nextTarget,
      current_value: nextCurrent,
      unit: input.unit !== undefined ? input.unit.trim() : existing.unit,
      milestones: nextMilestones,
      progress_percent: nextProgress,
      deadline:
        input.deadline !== undefined
          ? input.deadline?.trim() || null
          : existing.deadline,
      visibility: input.visibility ?? existing.visibility,
      status: resolvedStatus,
      is_pinned:
        input.is_pinned !== undefined ? input.is_pinned : existing.is_pinned,
      updated_at: nowIso,
      achieved_at:
        resolvedStatus === "completed"
          ? existing.achieved_at || nowIso
          : null,
    })
    .eq("id", dreamId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const profile = await ensureUserProfile(supabase, user);
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
    revalidatePath(`/u/${profile.username}/${dreamId}`);
  }

  return { success: "Dream updated!" };
}

export interface PostDreamUpdateInput {
  goal_id: string;
  note: string;
  current_value?: number;
  milestones?: DreamMilestone[];
  progress_percent?: number;
  proof_url?: string;
  mark_achieved?: boolean;
}

export async function postDreamUpdate(input: PostDreamUpdateInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const note = input.note.trim();
  if (!note) {
    return { error: "Write a short note on where you are at now." };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("goals")
    .select("*")
    .eq("id", input.goal_id)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !existing) {
    return { error: "Dream not found." };
  }

  const normalizedOld = normalizeDreamRow(existing);
  const progressBefore = normalizedOld.progress_percent;

  const nextMilestones =
    input.milestones !== undefined ? input.milestones : normalizedOld.milestones;
  const nextCurrentValue =
    input.current_value !== undefined
      ? Number(input.current_value)
      : normalizedOld.current_value;

  // Detect newly completed milestone title (if any)
  let newlyCompletedMilestone: string | null = null;
  if (normalizedOld.tracking_type === "milestones" && Array.isArray(nextMilestones)) {
    const oldDoneIds = new Set(
      normalizedOld.milestones.filter((m) => m.done).map((m) => m.id)
    );
    const newlyDone = nextMilestones.find((m) => m.done && !oldDoneIds.has(m.id));
    if (newlyDone) {
      newlyCompletedMilestone = newlyDone.title;
    }
  }

  const nextStatus: DreamStatus = input.mark_achieved ? "completed" : "active";
  let progressAfter = computeProgressPercent({
    tracking_type: normalizedOld.tracking_type,
    current_value: nextCurrentValue,
    target_value: normalizedOld.target_value,
    milestones: nextMilestones,
    progress_percent:
      input.progress_percent !== undefined
        ? input.progress_percent
        : normalizedOld.progress_percent,
    status: nextStatus,
  });

  if (input.mark_achieved) {
    progressAfter = 100;
  }

  const resolvedStatus: DreamStatus =
    progressAfter >= 100 || input.mark_achieved ? "completed" : "active";

  let proofUrl = input.proof_url?.trim() || null;
  if (proofUrl && !/^https?:\/\//i.test(proofUrl)) {
    proofUrl = `https://${proofUrl}`;
  }

  const nowIso = new Date().toISOString();

  // 1. Update the dream's live state
  const { error: updateError } = await supabase
    .from("goals")
    .update({
      current_value: nextCurrentValue,
      milestones: nextMilestones,
      progress_percent: progressAfter,
      current_note: note,
      status: resolvedStatus,
      updated_at: nowIso,
      achieved_at:
        resolvedStatus === "completed"
          ? existing.achieved_at || nowIso
          : null,
    })
    .eq("id", input.goal_id)
    .eq("user_id", user.id);

  if (updateError) {
    return { error: updateError.message };
  }

  // 2. Append to journey timeline
  const { error: timelineError } = await supabase.from("dream_updates").insert({
    goal_id: input.goal_id,
    user_id: user.id,
    note,
    progress_before: progressBefore,
    progress_after: progressAfter,
    value_snapshot:
      normalizedOld.tracking_type === "metric" ? nextCurrentValue : null,
    proof_url: proofUrl,
    milestone_completed: newlyCompletedMilestone,
  });

  if (timelineError) {
    console.error("Failed to insert dream_updates row:", timelineError);
  }

  // 3. Light up today's consistency square
  await upsertTodayActivity(supabase, user.id, note, input.goal_id);

  const profile = await ensureUserProfile(supabase, user);
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
    revalidatePath(`/u/${profile.username}/${input.goal_id}`);
  }

  return {
    success:
      resolvedStatus === "completed"
        ? "Dream achieved! Congratulations!"
        : "Progress updated!",
    achieved: resolvedStatus === "completed",
    progress_after: progressAfter,
  };
}

export async function deleteDream(dreamId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("goals")
    .delete()
    .eq("id", dreamId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const profile = await ensureUserProfile(supabase, user);
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
  }

  return { success: "Dream deleted." };
}

export async function deleteDreamUpdate(updateId: string, goalId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("dream_updates")
    .delete()
    .eq("id", updateId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const profile = await ensureUserProfile(supabase, user);
  revalidatePath("/dashboard");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
    revalidatePath(`/u/${profile.username}/${goalId}`);
  }

  return { success: "Update removed." };
}

export async function toggleCheerDream(goalId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sign in to cheer on this dream.", requiresAuth: true };
  }

  // Ensure profile exists so foreign key on goal_likes succeeds
  await ensureUserProfile(supabase, user);

  const { data: existing } = await supabase
    .from("goal_likes")
    .select("id")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  let liked = false;
  if (existing) {
    await supabase.from("goal_likes").delete().eq("id", existing.id);
    liked = false;
  } else {
    const { error } = await supabase.from("goal_likes").insert({
      goal_id: goalId,
      user_id: user.id,
    });
    if (error) return { error: error.message };
    liked = true;
  }

  const { count } = await supabase
    .from("goal_likes")
    .select("*", { count: "exact", head: true })
    .eq("goal_id", goalId);

  revalidatePath("/explore");
  revalidatePath("/");

  return { liked, count: count || 0 };
}

// -----------------------------------------------------------------------------
// CONSISTENCY / ACTIVITY HEATMAP
// -----------------------------------------------------------------------------

async function upsertTodayActivity(
  supabase: any,
  userId: string,
  content: string,
  goalId?: string | null
) {
  const today = new Date().toISOString().split("T")[0];
  try {
    const { data: existing } = await supabase
      .from("ledger")
      .select("id")
      .eq("user_id", userId)
      .eq("log_date", today)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("ledger")
        .update({ content, status: "shipped" })
        .eq("id", existing.id);
    } else {
      await supabase.from("ledger").insert({
        user_id: userId,
        content,
        log_date: today,
        status: "shipped",
        ...(goalId ? { goal_id: goalId } : {}),
      });
    }
  } catch (err) {
    // Non-blocking: ledger might be legacy or skipped
    console.error("Ledger activity sync skipped:", err);
  }
}

export async function getConsistencyLogs(): Promise<{
  logs: ActivityDay[];
  streak: number;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { logs: [], streak: 0 };

  return computeUserActivity(supabase, user.id);
}

// -----------------------------------------------------------------------------
// OPTIONAL STRIPE REVENUE CONNECT (for startup/revenue dreams)
// -----------------------------------------------------------------------------

export async function connectStripe(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const apiKey = ((formData.get("api_key") as string) || "").trim();
  if (!apiKey || (!apiKey.startsWith("rk_") && !apiKey.startsWith("sk_"))) {
    return {
      error:
        "Enter a valid Stripe Restricted Key (rk_live_... / rk_test_...) or Secret Key (sk_...).",
    };
  }

  try {
    const stripe = new Stripe(apiKey, {
      httpClient: Stripe.createFetchHttpClient(),
    });
    await stripe.balance.retrieve();
  } catch {
    return {
      error:
        "Could not connect to Stripe with that key. Make sure Balance Read permission is enabled.",
    };
  }

  await supabase
    .from("integrations")
    .delete()
    .match({ user_id: user.id, type: "stripe" });

  const { error } = await supabase.from("integrations").insert({
    user_id: user.id,
    type: "stripe",
    config: { api_key: apiKey },
    connected_at: new Date().toISOString(),
  });

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  return { success: "Stripe connected! You can now sync revenue to a dream." };
}

export async function disconnectStripe() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  await supabase
    .from("integrations")
    .delete()
    .match({ user_id: user.id, type: "stripe" });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  return { success: "Stripe disconnected." };
}

export async function getStripeData(): Promise<StripeSummary | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("integrations")
    .select("config")
    .eq("user_id", user.id)
    .eq("type", "stripe")
    .maybeSingle();

  const apiKey = (data?.config as any)?.api_key;
  if (!apiKey) return null;

  try {
    const stripe = new Stripe(apiKey, {
      httpClient: Stripe.createFetchHttpClient(),
    });
    const balance = await stripe.balance.retrieve();
    const available = balance.available.reduce((acc, b) => acc + b.amount, 0);
    const pending = balance.pending.reduce((acc, b) => acc + b.amount, 0);

    let recentCharges: { amount: number; status: string; created: number }[] = [];
    try {
      const charges = await stripe.charges.list({ limit: 3 });
      recentCharges = charges.data.map((c) => ({
        amount: c.amount / 100,
        status: c.status,
        created: c.created,
      }));
    } catch {
      // Restricted keys with Balance-only read permission won't list charges — that's fine!
    }

    return {
      isConnected: true,
      balance: (available + pending) / 100,
      currency: balance.available[0]?.currency?.toUpperCase() || "USD",
      recentCharges,
    };
  } catch (e) {
    console.error("Stripe Fetch Error:", e);
    return {
      isConnected: true,
      balance: 0,
      currency: "USD",
      recentCharges: [],
      error: "Could not refresh live Stripe balance.",
    };
  }
}

export async function syncStripeToDream(goalId: string) {
  const stripeData = await getStripeData();
  if (!stripeData || !stripeData.isConnected || stripeData.error) {
    return { error: "Connect a valid Stripe key first." };
  }

  const formattedAmount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: stripeData.currency || "USD",
  }).format(stripeData.balance);

  return postDreamUpdate({
    goal_id: goalId,
    current_value: stripeData.balance,
    note: `Synced verified Stripe balance: ${formattedAmount}`,
  });
}

// -----------------------------------------------------------------------------
// LEGACY COMPATIBILITY WRAPPERS (for unused legacy components)
// -----------------------------------------------------------------------------

export async function createGoal(formData: FormData) {
  const title = (formData.get("title") as string) || "";
  const deadline = (formData.get("deadline") as string) || null;
  const description = (formData.get("description") as string) || "";
  const category = (formData.get("category") as string) || "life";
  const visibility =
    ((formData.get("visibility") as string) || "public") === "private"
      ? "private"
      : "public";
  const targetVal = formData.get("target_value");
  const unit = (formData.get("unit") as string) || "$";

  return createDream({
    title,
    description,
    category,
    deadline,
    visibility,
    tracking_type: targetVal ? "metric" : "percentage",
    target_value: targetVal ? Number(targetVal) : null,
    current_value: 0,
    unit,
  });
}

export async function commitLog(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in first." };

  const content = ((formData.get("content") as string) || "").trim();
  if (!content) return { error: "Write a short update first." };

  await upsertTodayActivity(supabase, user.id, content, null);
  revalidatePath("/dashboard");
  return { success: "Log committed!" };
}

