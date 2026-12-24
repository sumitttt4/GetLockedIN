import type { AgentKey, AgentUsageLog, AgentUsageSummary } from "./types";

export interface AgentMeta {
  key: AgentKey;
  name: string;
  shortName: string;
  barColor: string;
  badgeClass: string;
  dotColor: string;
  placeholderModel: string;
}

export const AI_AGENTS: AgentMeta[] = [
  {
    key: "claude",
    name: "Claude / Claude Code",
    shortName: "Claude",
    barColor: "#D97745",
    badgeClass: "bg-orange-50 text-orange-900 border-orange-200/90",
    dotColor: "#D97745",
    placeholderModel: "claude-sonnet-4",
  },
  {
    key: "gemini",
    name: "Gemini / CLI",
    shortName: "Gemini",
    barColor: "#2563EB",
    badgeClass: "bg-sky-50 text-sky-900 border-sky-200/90",
    dotColor: "#2563EB",
    placeholderModel: "gemini-2.5-pro",
  },
  {
    key: "chatgpt",
    name: "ChatGPT / Codex",
    shortName: "ChatGPT",
    barColor: "#0F766E",
    badgeClass: "bg-emerald-50 text-emerald-900 border-emerald-200/90",
    dotColor: "#0F766E",
    placeholderModel: "gpt-5 / o3",
  },
  {
    key: "opencode",
    name: "OpenCode",
    shortName: "OpenCode",
    barColor: "#44403C",
    badgeClass: "bg-stone-100 text-stone-900 border-stone-300",
    dotColor: "#44403C",
    placeholderModel: "opencode",
  },
  {
    key: "cursor",
    name: "Cursor",
    shortName: "Cursor",
    barColor: "#4F46E5",
    badgeClass: "bg-indigo-50 text-indigo-900 border-indigo-200/90",
    dotColor: "#4F46E5",
    placeholderModel: "composer",
  },
  {
    key: "antigravity",
    name: "Antigravity",
    shortName: "Antigravity",
    barColor: "#0D9488",
    badgeClass: "bg-teal-50 text-teal-900 border-teal-200/90",
    dotColor: "#0D9488",
    placeholderModel: "antigravity",
  },
  {
    key: "windsurf",
    name: "Windsurf",
    shortName: "Windsurf",
    barColor: "#0891B2",
    badgeClass: "bg-cyan-50 text-cyan-900 border-cyan-200/90",
    dotColor: "#0891B2",
    placeholderModel: "cascade",
  },
  {
    key: "copilot",
    name: "GitHub Copilot",
    shortName: "Copilot",
    barColor: "#475569",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    dotColor: "#475569",
    placeholderModel: "copilot",
  },
  {
    key: "deepseek",
    name: "DeepSeek",
    shortName: "DeepSeek",
    barColor: "#1D4ED8",
    badgeClass: "bg-blue-50 text-blue-900 border-blue-200/90",
    dotColor: "#1D4ED8",
    placeholderModel: "deepseek-r1",
  },
  {
    key: "custom",
    name: "Custom Agent",
    shortName: "Other",
    barColor: "#B45309",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-200/90",
    dotColor: "#B45309",
    placeholderModel: "local / custom",
  },
];

export const TOKEN_QUICK_PRESETS = [
  { label: "+100K", value: "100K" },
  { label: "+500K", value: "500K" },
  { label: "+1M", value: "1M" },
  { label: "+5M", value: "5M" },
  { label: "+10M", value: "10M" },
];

export function normalizeAgentKey(raw: string | null | undefined): AgentKey {
  const clean = (raw || "").trim().toLowerCase();
  if (clean.includes("claude") || clean.includes("anthropic")) return "claude";
  if (clean.includes("gemini") || clean.includes("google")) return "gemini";
  if (clean.includes("chatgpt") || clean.includes("openai") || clean.includes("codex") || clean.includes("gpt")) return "chatgpt";
  if (clean.includes("opencode")) return "opencode";
  if (clean.includes("cursor")) return "cursor";
  if (clean.includes("antigravity") || clean.includes("agy")) return "antigravity";
  if (clean.includes("windsurf") || clean.includes("codeium")) return "windsurf";
  if (clean.includes("copilot")) return "copilot";
  if (clean.includes("deepseek")) return "deepseek";

  const exact = AI_AGENTS.find((a) => a.key === clean);
  return exact ? exact.key : "custom";
}

export function getAgentMeta(key: string | null | undefined): AgentMeta {
  const normalized = normalizeAgentKey(key);
  return AI_AGENTS.find((a) => a.key === normalized) || AI_AGENTS[AI_AGENTS.length - 1];
}

/**
 * Parses human-friendly token shorthand such as:
 * "1.5M" -> 1_500_000, "450k" -> 450_000, "2.1B" -> 2_100_000_000, "1,250,000" -> 1_250_000
 */
export function parseTokenInput(raw: string | number | null | undefined): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  const str = (raw || "").trim().toUpperCase().replace(/,/g, "").replace(/\s+/g, "");
  if (!str) return 0;

  const match = str.match(/^(\d+(?:\.\d+)?)([KMB])?$/);
  if (!match) return 0;

  const num = parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return 0;

  const suffix = match[2];
  if (suffix === "B") return Math.round(num * 1_000_000_000);
  if (suffix === "M") return Math.round(num * 1_000_000);
  if (suffix === "K") return Math.round(num * 1_000);
  return Math.round(num);
}

/**
 * Formats a raw token count into crisp readable shorthand:
 * 18_450_000 -> "18.5M", 450_000 -> "450K", 1_250_000_000 -> "1.25B"
 */
export function formatTokens(tokens: number | null | undefined): string {
  const n = Number(tokens || 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000_000) {
    const val = n / 1_000_000_000;
    return `${val >= 10 ? val.toFixed(1) : val.toFixed(2).replace(/\.?0+$/, "")}B`;
  }
  if (n >= 1_000_000) {
    const val = n / 1_000_000;
    return `${val >= 100 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (n >= 1_000) {
    const val = n / 1_000;
    return `${val >= 100 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, "")}K`;
  }
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

export function formatUsd(amount: number | null | undefined): string {
  const n = Number(amount || 0);
  if (!Number.isFinite(n) || n <= 0) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n >= 100 ? 0 : 2,
  }).format(n);
}

export function aggregateAgentUsage(logs: AgentUsageLog[]): AgentUsageSummary {
  let totalTokens = 0;
  let totalCostUsd = 0;

  const byKey = new Map<
    string,
    {
      agent_key: AgentKey;
      agent_name: string;
      tokens: number;
      cost_usd: number;
      sessions: number;
    }
  >();

  for (const log of logs) {
    const tokens = Number(log.tokens_burned || 0);
    const cost = Number(log.estimated_cost_usd || 0);
    if (tokens <= 0) continue;

    totalTokens += tokens;
    totalCostUsd += cost;

    const key = normalizeAgentKey(log.agent_key || log.agent_name);
    const bucketKey = key === "custom" ? `custom:${(log.agent_name || "Custom").toLowerCase()}` : key;
    const meta = getAgentMeta(key);

    const existing = byKey.get(bucketKey) || {
      agent_key: key,
      agent_name: key === "custom" ? log.agent_name || "Custom Agent" : meta.shortName,
      tokens: 0,
      cost_usd: 0,
      sessions: 0,
    };

    existing.tokens += tokens;
    existing.cost_usd += cost;
    existing.sessions += 1;
    byKey.set(bucketKey, existing);
  }

  const breakdown = Array.from(byKey.values())
    .sort((a, b) => b.tokens - a.tokens)
    .map((item) => ({
      ...item,
      share_percent:
        totalTokens > 0 ? Math.max(1, Math.round((item.tokens / totalTokens) * 100)) : 0,
    }));

  return {
    total_tokens: totalTokens,
    total_cost_usd: Math.round(totalCostUsd * 100) / 100,
    total_sessions: logs.length,
    breakdown,
  };
}
