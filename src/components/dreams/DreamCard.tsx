"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  MessageSquareText,
  Pin,
} from "lucide-react";
import {
  formatRelativeTime,
  formatShortDate,
  getAvatarUrl,
  getCategoryStyle,
  getDreamProgressSummary,
  getStageLabel,
} from "@/lib/dreams";
import type { PublicDreamWithAuthor } from "@/lib/types";
import { CheerButton } from "./CheerButton";
import { AgentFuelBadge } from "./AgentFuelCard";
import { cn } from "@/lib/utils";

interface DreamCardProps {
  dream: PublicDreamWithAuthor;
  showAuthor?: boolean;
}

export function DreamCard({ dream, showAuthor = true }: DreamCardProps) {
  const category = getCategoryStyle(dream.category);
  const stage = getStageLabel(dream.progress_percent, dream.status);
  const progressSummary = getDreamProgressSummary(dream);
  const dreamHref = dream.is_sample
    ? "/login?mode=signup"
    : `/u/${dream.author.username}/${dream.id}`;

  const latestNote =
    dream.current_note ||
    dream.latest_update?.note ||
    dream.starting_note ||
    dream.description;

  return (
    <article className="group bg-white rounded-2xl border border-[#E8E3D9] shadow-warm hover:shadow-warm-lg hover:border-[#D6CFC2] transition-all flex flex-col justify-between p-5 sm:p-6">
      <div className="space-y-4">
        {/* Top Row: Badges + Author */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={cn(
                  "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border",
                  category.bg,
                  category.color
                )}
              >
                {category.label}
              </span>
              {dream.is_pinned && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[#57534E]">
                  <Pin className="w-3 h-3" /> Pinned
                </span>
              )}
            </div>
            <span
              className={cn(
                "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0",
                stage.tone
              )}
            >
              {stage.label}
            </span>
          </div>

          {showAuthor && (
            <Link
              href={dream.is_sample ? "/explore" : `/u/${dream.author.username}`}
              className="flex items-center gap-2.5 min-w-0 group/author"
            >
              <img
                src={getAvatarUrl(dream.author.username, dream.author.avatar_url)}
                alt={dream.author.display_name || dream.author.username}
                className="w-8 h-8 rounded-full border border-[#E8E3D9] bg-[#F3EFE6] object-cover shrink-0"
              />
              <div className="min-w-0 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-sm font-semibold text-[#1C1917] group-hover/author:text-[#0F766E] transition-colors truncate">
                  {dream.author.display_name || dream.author.username}
                </span>
                <span className="text-xs font-mono text-[#78716C] truncate">
                  @{dream.author.username}
                </span>
              </div>
            </Link>
          )}
        </div>

        {/* Dream Title */}
        <div>
          <Link href={dreamHref} className="block group/title">
            <h3 className="font-display text-xl font-semibold leading-snug tracking-tight text-[#1C1917] group-hover/title:text-[#0F766E] transition-colors">
              {dream.title}
            </h3>
          </Link>
          {dream.deadline && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#78716C]">
              <Calendar className="w-3.5 h-3.5" />
              Target: {formatShortDate(dream.deadline)}
            </p>
          )}
        </div>

        {/* Where they are now — Progress Bar */}
        <div className="space-y-2 pt-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-[#44403C]">
              {progressSummary}
            </span>
            <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
              {dream.progress_percent}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#F3EFE6] overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                dream.progress_percent >= 100
                  ? "bg-emerald-600"
                  : "bg-[#0F766E]"
              )}
              style={{ width: `${Math.max(dream.progress_percent, 3)}%` }}
            />
          </div>

          {/* Milestones peek if milestone-tracked */}
          {dream.tracking_type === "milestones" &&
            dream.milestones.length > 0 && (
              <div className="pt-1 space-y-1">
                {dream.milestones.slice(0, 3).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2 text-xs text-[#57534E]"
                  >
                    <CheckCircle2
                      className={cn(
                        "w-3.5 h-3.5 shrink-0",
                        m.done ? "text-emerald-600" : "text-[#D6CFC2]"
                      )}
                    />
                    <span
                      className={cn(
                        "truncate",
                        m.done && "line-through text-[#A8A29E]"
                      )}
                    >
                      {m.title}
                    </span>
                  </div>
                ))}
                {dream.milestones.length > 3 && (
                  <p className="text-[11px] text-[#78716C] pl-5">
                    +{dream.milestones.length - 3} more steps
                  </p>
                )}
              </div>
            )}
        </div>

        {/* AI Agent Fuel Badge (when tokens are logged for this dream) */}
        {dream.agent_summary && dream.agent_summary.total_tokens > 0 && (
          <AgentFuelBadge summary={dream.agent_summary} />
        )}

        {/* Latest "Where I am now" Snapshot */}
        {latestNote && (
          <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                Where they are now
              </span>
              <span className="text-[11px] text-[#A8A29E]">
                {formatRelativeTime(dream.updated_at || dream.created_at)}
              </span>
            </div>
            <p className="text-sm text-[#44403C] leading-relaxed line-clamp-2">
              &ldquo;{latestNote}&rdquo;
            </p>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 pt-4 border-t border-[#F3EFE6] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <CheerButton
            goalId={dream.id}
            initialCount={dream.likes_count || 0}
            initialLiked={dream.user_has_liked}
            isSample={dream.is_sample}
          />
          <span className="inline-flex items-center gap-1 text-xs text-[#78716C]">
            <MessageSquareText className="w-3.5 h-3.5" />
            {dream.updates_count || 0}{" "}
            {(dream.updates_count || 0) === 1 ? "update" : "updates"}
          </span>
        </div>

        <Link
          href={dreamHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1C1917] hover:text-[#0F766E] transition-colors"
        >
          {dream.is_sample ? "Start yours" : "View journey"}
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
