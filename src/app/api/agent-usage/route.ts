import crypto from "crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import {
  getAgentMeta,
  normalizeAgentKey,
  parseTokenInput,
} from "@/lib/agents";

function getAnonSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL! || "https://zqeixlklsefoaqgaowbn.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! || "sb_publishable_x5PD6Ve56ErzOFqZywmOGQ_ngVaKY64"
  );
}

export async function GET() {
  return NextResponse.json({
    endpoint: "POST /api/agent-usage",
    auth: "Authorization: Bearer <your_glk_sync_token>",
    payload_example: {
      agent: "claude",
      tokens: "1.5M",
      input_tokens: 1200000,
      output_tokens: 300000,
      cost_usd: 4.2,
      model: "claude-sonnet-4",
      goal_id: null,
      note: "Built public dream timeline",
    },
    supported_agents: [
      "claude",
      "gemini",
      "chatgpt",
      "opencode",
      "cursor",
      "antigravity",
      "windsurf",
      "copilot",
      "deepseek",
      "custom",
    ],
  });
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization") || "";
    const apiKeyHeader = request.headers.get("x-api-key") || "";
    const rawToken = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : apiKeyHeader.trim();

    if (!rawToken || !rawToken.startsWith("glk_")) {
      return NextResponse.json(
        { error: "Missing or invalid Bearer token (expected glk_...)." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }

    const inputTokens = Math.max(0, Math.round(Number(body.input_tokens || 0)));
    const outputTokens = Math.max(0, Math.round(Number(body.output_tokens || 0)));
    const parsedExplicit = parseTokenInput(body.tokens ?? body.tokens_burned);
    const totalTokens =
      parsedExplicit > 0 ? parsedExplicit : inputTokens + outputTokens;

    if (totalTokens <= 0) {
      return NextResponse.json(
        {
          error:
            "Provide a positive `tokens` count (e.g. 1500000 or \"1.5M\") or `input_tokens` + `output_tokens`.",
        },
        { status: 400 }
      );
    }

    const rawAgent = String(body.agent || body.agent_key || "custom");
    const agentKey = normalizeAgentKey(rawAgent);
    const meta = getAgentMeta(agentKey);
    const agentName =
      agentKey === "custom"
        ? String(body.agent_name || body.agent || "Custom Agent").trim().slice(0, 48)
        : meta.shortName;

    const costRaw = body.cost_usd ?? body.estimated_cost_usd;
    const costUsd =
      costRaw !== null && costRaw !== undefined && String(costRaw).trim() !== ""
        ? Number(costRaw)
        : null;

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const supabase = getAnonSupabase();

    const { data, error } = await supabase.rpc("record_agent_usage_by_token", {
      p_token_hash: tokenHash,
      p_agent_key: agentKey,
      p_agent_name: agentName,
      p_tokens_burned: totalTokens,
      p_input_tokens: inputTokens,
      p_output_tokens: outputTokens,
      p_estimated_cost_usd:
        costUsd !== null && Number.isFinite(costUsd) && costUsd >= 0
          ? Math.round(costUsd * 100) / 100
          : null,
      p_model: body.model ? String(body.model).slice(0, 64) : null,
      p_goal_id: body.goal_id ? String(body.goal_id) : null,
      p_note: body.note ? String(body.note).slice(0, 240) : null,
    });

    if (error) {
      if (error.message.includes("invalid_sync_token")) {
        return NextResponse.json(
          { error: "Invalid or revoked sync token." },
          { status: 401 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const username = (data as any)?.username;
    const goalId = (data as any)?.goal_id;

    revalidatePath("/");
    revalidatePath("/explore");
    if (username) {
      revalidatePath(`/u/${username}`);
      if (goalId) revalidatePath(`/u/${username}/${goalId}`);
    }

    return NextResponse.json(
      {
        ok: true,
        id: (data as any)?.id,
        agent: agentName,
        tokens_burned: totalTokens,
        profile_url: username ? `/u/${username}` : null,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Agent usage API error:", err);
    return NextResponse.json(
      { error: "Failed to record agent token usage." },
      { status: 500 }
    );
  }
}
