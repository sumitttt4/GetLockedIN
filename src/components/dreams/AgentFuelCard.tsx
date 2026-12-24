"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Cpu, Plus, Terminal, Trash2 } from "lucide-react";
import { formatTokens, formatUsd, getAgentMeta } from "@/lib/agents";
import { formatRelativeTime } from "@/lib/dreams";
import type { AgentUsageLog, AgentUsageSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Compact 1-line pill strip shown inside DreamCards on /, /explore, and /u/[username]
 */
export function AgentFuelBadge({
  summary,
  className,
}: {
  summary: AgentUsageSummary | null | undefined;
  className?: string;
}) {
  if (!summary || summary.total_tokens <= 0) return null;

  const topAgents = summary.breakdown.slice(0, 3);
  const extraCount = Math.max(0, summary.breakdown.length - 3);

  return (
    <div
      className={cn(
        "rounded-xl bg-[#F7F4EE] border border-[#E8E3D9] px-3 py-2.5 space-y-1.5 text-xs",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Cpu className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
          <span className="font-mono font-semibold text-[#1C1917]">
            {formatTokens(summary.total_tokens)} tokens burned
          </span>
        </div>
        {summary.total_cost_usd > 0 && (
          <span className="font-mono text-[11px] text-[#78716C] shrink-0">
            ~{formatUsd(summary.total_cost_usd)}
          </span>
        )}
      </div>

      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
        {topAgents.map((item) => {
          const meta = getAgentMeta(item.agent_key);
          return (
            <span
              key={`${item.agent_key}-${item.agent_name}`}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#57534E] whitespace-nowrap"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: meta.dotColor }}
              />
              <span>{item.agent_name}</span>
            </span>
          );
        })}
        {extraCount > 0 && (
          <span className="text-[11px] text-[#78716C] whitespace-nowrap">
            +{extraCount} more
          </span>
        )}
      </div>
    </div>
  );
}

interface AgentFuelCardProps {
  title?: string;
  subtitle?: string;
  summary: AgentUsageSummary;
  logs?: AgentUsageLog[];
  onLogClick?: () => void;
  onDeleteLog?: (logId: string, goalId?: string | null) => Promise<void> | void;
  compact?: boolean;
  className?: string;
}

export function AgentFuelCard({
  title = "AI Fuel & Tokens Burned",
  subtitle = "Agents powering this journey",
  summary,
  logs = [],
  onLogClick,
  onDeleteLog,
  compact = false,
  className,
}: AgentFuelCardProps) {
  const [showLogs, setShowLogs] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const hasUsage = summary.total_tokens > 0;

  async function handleDelete(log: AgentUsageLog) {
    if (!onDeleteLog) return;
    setDeletingId(log.id);
    try {
      await onDeleteLog(log.id, log.goal_id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      className={cn(
        "bg-white rounded-2xl border border-[#E8E3D9] shadow-warm space-y-5",
        compact ? "p-5" : "p-6",
        className
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#F3EFE6] border border-[#E8E3D9] flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5 text-[#0F766E]" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-[#1C1917] leading-tight">
              {title}
            </h3>
            <p className="text-xs text-[#78716C] truncate">{subtitle}</p>
          </div>
        </div>

        {onLogClick && (
          <button
            id="log-agent-tokens-btn"
            type="button"
            onClick={onLogClick}
            className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-3 py-2 text-xs font-semibold transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Log tokens
          </button>
        )}
      </div>

      {!hasUsage ? (
        <div className="rounded-xl bg-[#FAF8F4] border border-dashed border-[#D6CFC2] p-5 text-center space-y-2">
          <p className="text-sm font-medium text-[#44403C]">
            No AI tokens logged yet
          </p>
          <p className="text-xs text-[#78716C] max-w-xs mx-auto leading-relaxed">
            Track tokens burned with Claude, Gemini, ChatGPT, OpenCode, Cursor,
            and more — manually or via CLI sync.
          </p>
          {onLogClick && (
            <button
              type="button"
              onClick={onLogClick}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
            >
              + Log your first burn
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Big Total Readout */}
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <div>
              <div className="font-mono text-3xl font-bold text-[#1C1917] tracking-tight">
                {formatTokens(summary.total_tokens)}
                <span className="text-sm font-sans font-medium text-[#78716C] ml-1.5">
                  tokens burned
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#78716C]">
              {summary.total_cost_usd > 0 && (
                <span className="font-mono font-semibold text-[#44403C] bg-[#F3EFE6] px-2.5 py-1 rounded-lg">
                  ~{formatUsd(summary.total_cost_usd)} est.
                </span>
              )}
              <span>
                {summary.total_sessions}{" "}
                {summary.total_sessions === 1 ? "log" : "logs"}
              </span>
            </div>
          </div>

          {/* Multi-Segment Stacked Bar */}
          <div className="h-3 w-full rounded-full bg-[#F3EFE6] overflow-hidden flex gap-0.5">
            {summary.breakdown.map((item) => {
              const meta = getAgentMeta(item.agent_key);
              const pct =
                summary.total_tokens > 0
                  ? (item.tokens / summary.total_tokens) * 100
                  : 0;
              return (
                <div
                  key={`${item.agent_key}-${item.agent_name}`}
                  style={{
                    width: `${Math.max(pct, 3)}%`,
                    backgroundColor: meta.barColor,
                  }}
                  title={`${item.agent_name}: ${formatTokens(item.tokens)} tokens (${item.share_percent}%)`}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-500"
                />
              );
            })}
          </div>

          {/* Agent Breakdown List */}
          <div className="space-y-2">
            {summary.breakdown.map((item) => {
              const meta = getAgentMeta(item.agent_key);
              return (
                <div
                  key={`${item.agent_key}-${item.agent_name}`}
                  className="flex items-center justify-between gap-3 py-1.5 px-3 rounded-xl bg-[#FAF8F4] border border-[#EFEAE0]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                    />
                    <span className="text-xs font-semibold text-[#1C1917] truncate">
                      {item.agent_name}
                    </span>
                    <span className="text-[11px] text-[#A8A29E] shrink-0">
                      {item.share_percent}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {item.cost_usd > 0 && (
                      <span className="text-[11px] font-mono text-[#78716C]">
                        {formatUsd(item.cost_usd)}
                      </span>
                    )}
                    <span className="font-mono text-xs font-bold text-[#1C1917]">
                      {formatTokens(item.tokens)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Expandable Recent Logs */}
          {logs.length > 0 && (
            <div className="pt-2 border-t border-[#EFEAE0]">
              <button
                type="button"
                onClick={() => setShowLogs((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-[#57534E] hover:text-[#1C1917] transition-colors"
              >
                <span>
                  Recent token logs ({Math.min(logs.length, 8)})
                </span>
                {showLogs ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showLogs && (
                <div className="mt-3 space-y-2">
                  {logs.slice(0, 8).map((log) => {
                    const meta = getAgentMeta(log.agent_key);
                    return (
                      <div
                        key={log.id}
                        className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-3 py-2.5 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full border text-[10px] font-semibold",
                                meta.badgeClass
                              )}
                            >
                              {log.agent_name}
                            </span>
                            <span className="font-mono font-bold text-[#1C1917]">
                              +{formatTokens(log.tokens_burned)}
                            </span>
                            {log.model && (
                              <span className="font-mono text-[10px] text-[#78716C]">
                                {log.model}
                              </span>
                            )}
                            {log.source === "cli" && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold text-[#0F766E] bg-emerald-50 px-1.5 py-0.5 rounded">
                                <Terminal className="w-2.5 h-2.5" /> CLI
                              </span>
                            )}
                          </div>
                          {log.note && (
                            <p className="text-[#44403C] leading-snug">
                              {log.note}
                            </p>
                          )}
                          <div className="text-[11px] text-[#A8A29E] flex items-center gap-1.5 flex-wrap">
                            <span>{formatRelativeTime(log.created_at)}</span>
                            {log.goal_title && (
                              <>
                                <span>·</span>
                                <span className="truncate text-[#78716C]">
                                  {log.goal_title}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {onDeleteLog && (
                          <button
                            type="button"
                            disabled={deletingId === log.id}
                            onClick={() => handleDelete(log)}
                            title="Remove entry"
                            className="p-1 rounded-lg text-[#A8A29E] hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
