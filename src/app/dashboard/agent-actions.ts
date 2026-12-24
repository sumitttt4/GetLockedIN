"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { ensureUserProfile } from "@/lib/profile-server";
import {
  aggregateAgentUsage,
  getAgentMeta,
  normalizeAgentKey,
  parseTokenInput,
} from "@/lib/agents";
import type {
  AgentSyncTokenMeta,
  AgentUsageLog,
  AgentUsageSummary,
} from "@/lib/types";

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export async function getMyAgentUsage(): Promise<{
  logs: AgentUsageLog[];
  summary: AgentUsageSummary;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      logs: [],
      summary: { total_tokens: 0, total_cost_usd: 0, total_sessions: 0, breakdown: [] },
    };
  }

  const [logsRes, goalsRes] = await Promise.all([
    supabase
      .from("agent_usage_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("goals").select("id, title").eq("user_id", user.id),
  ]);

  if (logsRes.error || !logsRes.data) {
    return {
      logs: [],
      summary: { total_tokens: 0, total_cost_usd: 0, total_sessions: 0, breakdown: [] },
    };
  }

  const titleMap = new Map<string, string>();
  for (const g of goalsRes.data || []) {
    titleMap.set(g.id, g.title);
  }

  const logs: AgentUsageLog[] = logsRes.data.map((row: any) => ({
    id: row.id,
    user_id: row.user_id,
    goal_id: row.goal_id ?? null,
    goal_title: row.goal_id ? titleMap.get(row.goal_id) || null : null,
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
  }));

  return {
    logs,
    summary: aggregateAgentUsage(logs),
  };
}

export interface LogAgentUsageInput {
  agent_key: string;
  custom_agent_name?: string;
  tokens: string | number;
  estimated_cost_usd?: string | number | null;
  model?: string;
  goal_id?: string | null;
  note?: string;
}

export async function logAgentUsage(input: LogAgentUsageInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const tokensBurned = parseTokenInput(input.tokens);
  if (tokensBurned <= 0) {
    return {
      error: "Enter a valid token amount (e.g. 500K, 1.5M, or 250000).",
    };
  }

  const key = normalizeAgentKey(input.agent_key);
  const meta = getAgentMeta(key);
  const agentName =
    key === "custom"
      ? (input.custom_agent_name || "").trim() || "Custom Agent"
      : meta.shortName;

  const rawCost =
    input.estimated_cost_usd !== null &&
    input.estimated_cost_usd !== undefined &&
    String(input.estimated_cost_usd).trim() !== ""
      ? Number(input.estimated_cost_usd)
      : null;

  const costUsd =
    rawCost !== null && Number.isFinite(rawCost) && rawCost >= 0
      ? Math.round(rawCost * 100) / 100
      : null;

  const profile = await ensureUserProfile(supabase, user);

  const { error } = await supabase.from("agent_usage_logs").insert({
    user_id: user.id,
    goal_id: input.goal_id?.trim() || null,
    agent_key: key,
    agent_name: agentName,
    model: input.model?.trim() || null,
    tokens_burned: tokensBurned,
    estimated_cost_usd: costUsd,
    note: input.note?.trim() || null,
    source: "manual",
  });

  if (error) {
    if (error.message.includes("relation") || error.message.includes("schema cache")) {
      return {
        error:
          "Run the latest src/lib/migration.sql in your Supabase SQL Editor to enable AI Agent token tracking.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
    if (input.goal_id) {
      revalidatePath(`/u/${profile.username}/${input.goal_id}`);
    }
  }

  return { success: "AI tokens logged!" };
}

export async function deleteAgentUsageLog(logId: string, goalId?: string | null) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("agent_usage_logs")
    .delete()
    .eq("id", logId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  const profile = await ensureUserProfile(supabase, user);
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  revalidatePath("/");
  if (profile?.username) {
    revalidatePath(`/u/${profile.username}`);
    if (goalId) {
      revalidatePath(`/u/${profile.username}/${goalId}`);
    }
  }

  return { success: "Entry removed." };
}

// -----------------------------------------------------------------------------
// PERSONAL CLI / WEBHOOK SYNC TOKENS
// -----------------------------------------------------------------------------

export async function getAgentSyncTokens(): Promise<AgentSyncTokenMeta[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("agent_sync_tokens")
    .select("id, label, token_prefix, last_used_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data as AgentSyncTokenMeta[];
}

export async function createAgentSyncToken(label?: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };
  await ensureUserProfile(supabase, user);

  const rawToken = `glk_${crypto.randomBytes(24).toString("hex")}`;
  const tokenHash = hashToken(rawToken);
  const tokenPrefix = `${rawToken.slice(0, 10)}…${rawToken.slice(-4)}`;

  const { data, error } = await supabase
    .from("agent_sync_tokens")
    .insert({
      user_id: user.id,
      label: (label || "").trim() || "CLI Sync Key",
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
    })
    .select("id, label, token_prefix, last_used_at, created_at")
    .single();

  if (error) {
    if (error.message.includes("relation") || error.message.includes("schema cache")) {
      return {
        error:
          "Run the latest src/lib/migration.sql in your Supabase SQL Editor first to enable CLI Sync Keys.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard/settings");
  return {
    success: "Sync key created! Copy it now — it won't be shown again.",
    rawToken,
    tokenMeta: data as AgentSyncTokenMeta,
  };
}

export async function revokeAgentSyncToken(tokenId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("agent_sync_tokens")
    .delete()
    .eq("id", tokenId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return { success: "Sync key revoked." };
}
