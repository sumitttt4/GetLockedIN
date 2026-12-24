import { createClient } from "@/utils/supabase/server";
import { normalizeDreamRow } from "@/lib/dreams";
import { aggregateAgentUsage } from "@/lib/agents";
import { computeUserActivity, mapProfileRow } from "@/lib/profile-server";
import type {
  ActivityDay,
  AgentUsageLog,
  AgentUsageSummary,
  DreamUpdate,
  Profile,
  PublicDreamWithAuthor,
} from "@/lib/types";

function mapAgentLogRow(row: any, titleMap?: Map<string, string>): AgentUsageLog {
  return {
    id: row.id,
    user_id: row.user_id,
    goal_id: row.goal_id ?? null,
    goal_title:
      row.goal_id && titleMap ? titleMap.get(row.goal_id) || null : null,
    agent_key: row.agent_key,
    agent_name: row.agent_name,
    model: row.model ?? null,
    tokens_burned: Number(row.tokens_burned || 0),
    input_tokens: row.input_tokens ? Number(row.input_tokens) : null,
    output_tokens: row.output_tokens ? Number(row.output_tokens) : null,
    estimated_cost_usd:
      row.estimated_cost_usd !== null && row.estimated_cost_usd !== undefined
        ? Number(row.estimated_cost_usd)
        : null,
    note: row.note ?? null,
    source: row.source || "manual",
    created_at: row.created_at,
  };
}

export async function getPublicDreams(options?: {
  limit?: number;
  category?: string;
}): Promise<PublicDreamWithAuthor[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let query = supabase
    .from("goals")
    .select(
      `
      *,
      profiles!goals_user_id_fkey (
        id,
        username,
        display_name,
        avatar_url,
        bio,
        is_public
      )
    `
    )
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(options?.limit ?? 60);

  if (options?.category && options.category !== "all") {
    query = query.eq("category", options.category);
  }

  const { data: rows, error } = await query;

  if (error || !rows) {
    console.error("Error fetching public dreams:", error);
    return [];
  }

  const visibleRows = rows.filter((row: any) => {
    const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return p && p.username && p.is_public !== false;
  });

  const goalIds = visibleRows.map((r: any) => r.id);

  const [likesRes, updatesRes, agentLogsRes] = await Promise.all([
    goalIds.length > 0
      ? supabase
          .from("goal_likes")
          .select("goal_id, user_id")
          .in("goal_id", goalIds)
      : Promise.resolve({ data: [] as any[] }),
    goalIds.length > 0
      ? supabase
          .from("dream_updates")
          .select("*")
          .in("goal_id", goalIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
    goalIds.length > 0
      ? supabase.from("agent_usage_logs").select("*").in("goal_id", goalIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const likesMap = new Map<string, { count: number; liked: boolean }>();
  for (const l of likesRes.data || []) {
    const entry = likesMap.get(l.goal_id) || { count: 0, liked: false };
    entry.count += 1;
    if (user && l.user_id === user.id) entry.liked = true;
    likesMap.set(l.goal_id, entry);
  }

  const latestUpdateMap = new Map<string, DreamUpdate>();
  const updatesCountMap = new Map<string, number>();
  for (const u of updatesRes.data || []) {
    updatesCountMap.set(u.goal_id, (updatesCountMap.get(u.goal_id) || 0) + 1);
    if (!latestUpdateMap.has(u.goal_id)) {
      latestUpdateMap.set(u.goal_id, u as DreamUpdate);
    }
  }

  const agentLogsByGoal = new Map<string, AgentUsageLog[]>();
  for (const row of agentLogsRes.data || []) {
    if (!row.goal_id) continue;
    const list = agentLogsByGoal.get(row.goal_id) || [];
    list.push(mapAgentLogRow(row));
    agentLogsByGoal.set(row.goal_id, list);
  }

  const mapped: PublicDreamWithAuthor[] = visibleRows.map((row: any) => {
    const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const likeInfo = likesMap.get(row.id);
    const latestUpdate = latestUpdateMap.get(row.id) || null;
    const dreamAgentLogs = agentLogsByGoal.get(row.id) || [];
    const agentSummary =
      dreamAgentLogs.length > 0 ? aggregateAgentUsage(dreamAgentLogs) : null;

    const dream = normalizeDreamRow({
      ...row,
      likes_count: likeInfo?.count || 0,
      user_has_liked: likeInfo?.liked || false,
      updates_count: updatesCountMap.get(row.id) || 0,
    });

    return {
      ...dream,
      latest_update: latestUpdate,
      agent_summary: agentSummary,
      author: {
        id: p.id,
        username: p.username,
        display_name: p.display_name || p.username,
        avatar_url: p.avatar_url || null,
        bio: p.bio || null,
      },
    };
  });

  mapped.sort(
    (a, b) =>
      new Date(b.updated_at || b.created_at).getTime() -
      new Date(a.updated_at || a.created_at).getTime()
  );

  return mapped;
}

export async function getPublicProfileByUsername(username: string): Promise<{
  profile: Profile;
  dreams: PublicDreamWithAuthor[];
  recentUpdates: (DreamUpdate & { dream_title: string })[];
  activity: { logs: ActivityDay[]; streak: number };
  agentUsage: { logs: AgentUsageLog[]; summary: AgentUsageSummary };
  isOwner: boolean;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profileRow, error } = await supabase
    .from("profiles")
    .select("*")
    .ilike("username", username)
    .maybeSingle();

  if (error || !profileRow) return null;

  const isOwner = Boolean(user && user.id === profileRow.id);
  if (!profileRow.is_public && !isOwner) {
    return null;
  }

  const profile = mapProfileRow(profileRow);

  let goalsQuery = supabase
    .from("goals")
    .select("*")
    .eq("user_id", profile.id)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  if (!isOwner) {
    goalsQuery = goalsQuery.eq("visibility", "public");
  }

  const { data: goalRows } = await goalsQuery;
  const goals = goalRows || [];
  const goalIds = goals.map((g) => g.id);

  const [likesRes, updatesRes, activity, agentLogsRes] = await Promise.all([
    goalIds.length > 0
      ? supabase
          .from("goal_likes")
          .select("goal_id, user_id")
          .in("goal_id", goalIds)
      : Promise.resolve({ data: [] as any[] }),
    goalIds.length > 0
      ? supabase
          .from("dream_updates")
          .select("*")
          .in("goal_id", goalIds)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] as any[] }),
    computeUserActivity(supabase, profile.id),
    supabase
      .from("agent_usage_logs")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const likesMap = new Map<string, { count: number; liked: boolean }>();
  for (const l of likesRes.data || []) {
    const entry = likesMap.get(l.goal_id) || { count: 0, liked: false };
    entry.count += 1;
    if (user && l.user_id === user.id) entry.liked = true;
    likesMap.set(l.goal_id, entry);
  }

  const updatesCountMap = new Map<string, number>();
  const latestUpdateMap = new Map<string, DreamUpdate>();
  for (const u of updatesRes.data || []) {
    updatesCountMap.set(u.goal_id, (updatesCountMap.get(u.goal_id) || 0) + 1);
    if (!latestUpdateMap.has(u.goal_id)) {
      latestUpdateMap.set(u.goal_id, u as DreamUpdate);
    }
  }

  const titleByGoalId = new Map<string, string>();
  for (const row of goals) {
    titleByGoalId.set(row.id, row.title);
  }

  const allProfileAgentLogs: AgentUsageLog[] = (agentLogsRes.data || []).map(
    (r: any) => mapAgentLogRow(r, titleByGoalId)
  );
  const agentLogsByGoal = new Map<string, AgentUsageLog[]>();
  for (const log of allProfileAgentLogs) {
    if (!log.goal_id) continue;
    const list = agentLogsByGoal.get(log.goal_id) || [];
    list.push(log);
    agentLogsByGoal.set(log.goal_id, list);
  }

  const dreams: PublicDreamWithAuthor[] = goals.map((row) => {
    const likeInfo = likesMap.get(row.id);
    const dreamAgentLogs = agentLogsByGoal.get(row.id) || [];
    const normalized = normalizeDreamRow({
      ...row,
      likes_count: likeInfo?.count || 0,
      user_has_liked: likeInfo?.liked || false,
      updates_count: updatesCountMap.get(row.id) || 0,
    });
    return {
      ...normalized,
      latest_update: latestUpdateMap.get(row.id) || null,
      agent_summary:
        dreamAgentLogs.length > 0 ? aggregateAgentUsage(dreamAgentLogs) : null,
      author: {
        id: profile.id,
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
        bio: profile.bio,
      },
    };
  });

  const recentUpdates = ((updatesRes.data || []) as DreamUpdate[])
    .slice(0, 12)
    .map((u) => ({
      ...u,
      dream_title: titleByGoalId.get(u.goal_id) || "Dream",
    }));

  return {
    profile,
    dreams,
    recentUpdates,
    activity,
    agentUsage: {
      logs: allProfileAgentLogs,
      summary: aggregateAgentUsage(allProfileAgentLogs),
    },
    isOwner,
  };
}

export async function getPublicDreamDetail(
  username: string,
  dreamId: string
): Promise<{
  profile: Profile;
  dream: PublicDreamWithAuthor;
  updates: DreamUpdate[];
  agentUsage: { logs: AgentUsageLog[]; summary: AgentUsageSummary };
  isOwner: boolean;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .ilike("username", username)
    .maybeSingle();

  if (!profileRow) return null;

  const isOwner = Boolean(user && user.id === profileRow.id);
  if (!profileRow.is_public && !isOwner) return null;

  const { data: goalRow } = await supabase
    .from("goals")
    .select("*")
    .eq("id", dreamId)
    .eq("user_id", profileRow.id)
    .maybeSingle();

  if (!goalRow) return null;
  if (goalRow.visibility !== "public" && !isOwner) return null;

  const [likesRes, updatesRes, agentLogsRes] = await Promise.all([
    supabase
      .from("goal_likes")
      .select("goal_id, user_id")
      .eq("goal_id", dreamId),
    supabase
      .from("dream_updates")
      .select("*")
      .eq("goal_id", dreamId)
      .order("created_at", { ascending: false }),
    supabase
      .from("agent_usage_logs")
      .select("*")
      .eq("goal_id", dreamId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const likesList = likesRes.data || [];
  const updates = (updatesRes.data || []) as DreamUpdate[];
  const agentLogs = (agentLogsRes.data || []).map((r: any) =>
    mapAgentLogRow(r)
  );
  const agentSummary = aggregateAgentUsage(agentLogs);
  const profile = mapProfileRow(profileRow);

  const normalized = normalizeDreamRow({
    ...goalRow,
    likes_count: likesList.length,
    user_has_liked: Boolean(user && likesList.some((l) => l.user_id === user.id)),
    updates_count: updates.length,
  });

  return {
    profile,
    dream: {
      ...normalized,
      latest_update: updates[0] || null,
      agent_summary: agentLogs.length > 0 ? agentSummary : null,
      author: {
        id: profile.id,
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
        bio: profile.bio,
      },
    },
    updates,
    agentUsage: {
      logs: agentLogs,
      summary: agentSummary,
    },
    isOwner,
  };
}

export async function getPlatformStats(): Promise<{
  totalDreams: number;
  achievedDreams: number;
  totalDreamers: number;
  totalUpdates: number;
  totalTokensBurned: number;
}> {
  const supabase = await createClient();
  const [dreamsRes, achievedRes, profilesRes, updatesRes, tokensRes] =
    await Promise.all([
      supabase
        .from("goals")
        .select("id", { count: "exact", head: true })
        .eq("visibility", "public"),
      supabase
        .from("goals")
        .select("id", { count: "exact", head: true })
        .eq("visibility", "public")
        .eq("status", "completed"),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("is_public", true),
      supabase
        .from("dream_updates")
        .select("id", { count: "exact", head: true }),
      supabase.from("agent_usage_logs").select("tokens_burned").limit(1000),
    ]);

  const totalTokensBurned = (tokensRes.data || []).reduce(
    (sum: number, row: any) => sum + Number(row.tokens_burned || 0),
    0
  );

  return {
    totalDreams: dreamsRes.count || 0,
    achievedDreams: achievedRes.count || 0,
    totalDreamers: profilesRes.count || 0,
    totalUpdates: updatesRes.count || 0,
    totalTokensBurned,
  };
}
