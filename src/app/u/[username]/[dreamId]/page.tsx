import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  Flag,
  MapPin,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CheerButton } from "@/components/dreams/CheerButton";
import { ShareButton } from "@/components/dreams/ShareButton";
import { AgentFuelCard } from "@/components/dreams/AgentFuelCard";
import { getPublicDreamDetail } from "@/lib/public-data";
import {
  formatMetricValue,
  formatRelativeTime,
  formatShortDate,
  getAvatarUrl,
  getCategoryStyle,
  getDreamProgressSummary,
  getStageLabel,
} from "@/lib/dreams";
import { createClient } from "@/utils/supabase/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; dreamId: string }>;
}): Promise<Metadata> {
  const { username, dreamId } = await params;
  const detail = await getPublicDreamDetail(username, dreamId);
  if (!detail) {
    return { title: "Dream not found" };
  }

  const { dream, profile } = detail;
  return {
    title: `${dream.title} (${dream.progress_percent}%) — @${profile.username}`,
    description:
      dream.current_note ||
      dream.description ||
      `${profile.display_name || profile.username} is at ${dream.progress_percent}% toward "${dream.title}".`,
  };
}

export default async function PublicDreamDetailPage({
  params,
}: {
  params: Promise<{ username: string; dreamId: string }>;
}) {
  const { username, dreamId } = await params;
  const supabase = await createClient();

  const [detail, authRes] = await Promise.all([
    getPublicDreamDetail(username, dreamId),
    supabase.auth.getUser(),
  ]);

  if (!detail) {
    notFound();
  }

  let viewer: { username: string; display_name?: string | null } | null = null;
  if (authRes.data.user) {
    const { data: vProfile } = await supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", authRes.data.user.id)
      .maybeSingle();
    if (vProfile?.username) {
      viewer = {
        username: vProfile.username,
        display_name: vProfile.display_name,
      };
    }
  }

  const { profile, dream, updates, isOwner } = detail;
  const category = getCategoryStyle(dream.category);
  const stage = getStageLabel(dream.progress_percent, dream.status);
  const progressSummary = getDreamProgressSummary(dream);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917]">
      <Navbar viewer={viewer} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Back & Share Bar */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <Link
            href={`/u/${profile.username}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All dreams by @{profile.username}
          </Link>

          <div className="flex items-center gap-2.5">
            {isOwner && (
              <Link
                href={`/dashboard?update=${dream.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white px-4 py-2 text-xs font-semibold transition-colors"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Post progress update
              </Link>
            )}
            <ShareButton
              path={`/u/${profile.username}/${dream.id}`}
              title={`${dream.title} — ${dream.progress_percent}% there`}
              label="Share dream"
            />
          </div>
        </div>

        {/* HERO JOURNEY CARD */}
        <section className="bg-white rounded-3xl border border-[#E8E3D9] shadow-warm p-6 sm:p-9 space-y-7">
          {/* Author + Tags */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <Link
              href={`/u/${profile.username}`}
              className="inline-flex items-center gap-3 group"
            >
              <img
                src={getAvatarUrl(profile.username, profile.avatar_url)}
                alt={profile.display_name || profile.username}
                className="w-11 h-11 rounded-full border border-[#E8E3D9] bg-[#F3EFE6] object-cover"
              />
              <div>
                <div className="text-sm font-semibold text-[#1C1917] group-hover:text-[#0F766E] transition-colors">
                  {profile.display_name || profile.username}
                </div>
                <div className="text-xs font-mono text-[#78716C]">
                  @{profile.username}
                </div>
              </div>
            </Link>

            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  "text-xs font-semibold px-3 py-1 rounded-full border",
                  category.bg,
                  category.color
                )}
              >
                {category.label}
              </span>
              <span
                className={cn(
                  "text-xs font-semibold px-3 py-1 rounded-full border",
                  stage.tone
                )}
              >
                {stage.label}
              </span>
              <CheerButton
                goalId={dream.id}
                initialCount={dream.likes_count || 0}
                initialLiked={dream.user_has_liked}
                size="md"
              />
            </div>
          </div>

          {/* Dream Title & Why */}
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-[#1C1917]">
              {dream.title}
            </h1>
            {dream.description && (
              <p className="text-base text-[#57534E] leading-relaxed max-w-2xl">
                {dream.description}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#78716C] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5" />
                Started {formatShortDate(dream.created_at)}
              </span>
              {dream.deadline && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Target: {formatShortDate(dream.deadline)}
                </span>
              )}
              {dream.achieved_at && (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Achieved {formatShortDate(dream.achieved_at)}
                </span>
              )}
            </div>
          </div>

          {/* BIG PROGRESS PANEL */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Current progress
                </div>
                <div className="text-lg sm:text-xl font-bold text-[#1C1917] mt-0.5">
                  {progressSummary}
                </div>
              </div>
              <div className="font-mono text-3xl sm:text-4xl font-bold text-[#0F766E] tabular-nums">
                {dream.progress_percent}%
              </div>
            </div>

            <div className="h-3.5 w-full rounded-full bg-[#E8E3D9] overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700",
                  dream.progress_percent >= 100
                    ? "bg-emerald-600"
                    : "bg-[#0F766E]"
                )}
                style={{ width: `${Math.max(dream.progress_percent, 3)}%` }}
              />
            </div>

            {/* Milestones list if milestone-based */}
            {dream.tracking_type === "milestones" &&
              dream.milestones.length > 0 && (
                <div className="pt-3 border-t border-[#E8E3D9] space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                    Milestones
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {dream.milestones.map((m) => (
                      <li
                        key={m.id}
                        className={cn(
                          "flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 border text-sm",
                          m.done
                            ? "bg-emerald-50/70 border-emerald-200/80 text-emerald-950"
                            : "bg-white border-[#E8E3D9] text-[#44403C]"
                        )}
                      >
                        {m.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#C7BFA9] shrink-0 mt-0.5" />
                        )}
                        <span className={cn(m.done && "line-through opacity-80")}>
                          {m.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>

          {/* THEN vs NOW SNAPSHOTS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E8E3D9] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-[#78716C] inline-flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5" />
                  Where it started
                </span>
                <span className="text-[#A8A29E]">
                  {formatShortDate(dream.created_at)}
                </span>
              </div>
              <p className="text-sm text-[#44403C] leading-relaxed">
                {dream.starting_note ||
                  "Day one — wrote down the dream and committed to showing progress publicly."}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-emerald-800 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  Where they are now
                </span>
                <span className="text-emerald-700/80">
                  {formatRelativeTime(dream.updated_at || dream.created_at)}
                </span>
              </div>
              <p className="text-sm text-[#1C1917] font-medium leading-relaxed">
                {dream.current_note ||
                  updates[0]?.note ||
                  `Currently at ${progressSummary}.`}
              </p>
            </div>
          </div>
        </section>

        {/* AI FUEL BEHIND THIS DREAM */}
        {detail.agentUsage.summary.total_tokens > 0 && (
          <AgentFuelCard
            title="AI Fuel behind this dream"
            subtitle="Tokens burned across AI agents while building toward this goal"
            summary={detail.agentUsage.summary}
            logs={detail.agentUsage.logs}
          />
        )}

        {/* JOURNEY TIMELINE */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              Journey Timeline
            </h2>
            <span className="text-xs font-medium text-[#78716C]">
              {updates.length} {updates.length === 1 ? "update" : "updates"}
            </span>
          </div>

          <div className="relative pl-6 sm:pl-8 space-y-5 before:content-[''] before:absolute before:left-[9px] sm:before:left-[11px] before:top-2 before:bottom-4 before:w-0.5 before:bg-[#E8E3D9]">
            {updates.map((u) => (
              <div key={u.id} className="relative">
                <span className="absolute -left-6 sm:-left-8 top-4 w-5 h-5 rounded-full bg-white border-2 border-[#0F766E] flex items-center justify-center">
                  <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
                </span>

                <div className="bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-medium text-[#78716C]">
                      {formatShortDate(u.created_at)} ·{" "}
                      {formatRelativeTime(u.created_at)}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      {u.value_snapshot !== null &&
                        u.value_snapshot !== undefined &&
                        dream.tracking_type === "metric" && (
                          <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#F3EFE6] text-[#1C1917]">
                            {formatMetricValue(u.value_snapshot, dream.unit)}
                          </span>
                        )}
                      {u.progress_after !== u.progress_before && (
                        <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                          {u.progress_before}% → {u.progress_after}%
                        </span>
                      )}
                    </div>
                  </div>

                  {u.milestone_completed && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/70 px-3 py-1 rounded-lg">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Milestone unlocked: {u.milestone_completed}
                    </div>
                  )}

                  <p className="text-sm sm:text-base text-[#1C1917] leading-relaxed whitespace-pre-line">
                    {u.note}
                  </p>

                  {u.proof_url && (
                    <a
                      href={u.proof_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                    >
                      View attached proof
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}

            {/* Day 0 Origin Marker */}
            <div className="relative">
              <span className="absolute -left-6 sm:-left-8 top-3 w-5 h-5 rounded-full bg-[#F3EFE6] border-2 border-[#C7BFA9]" />
              <div className="rounded-2xl bg-[#F3EFE6]/60 border border-[#E8E3D9] px-5 py-4 text-sm text-[#57534E]">
                <strong className="text-[#1C1917]">Day 0</strong> —{" "}
                {profile.display_name || `@${profile.username}`} added this
                dream on {formatShortDate(dream.created_at)}.
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
