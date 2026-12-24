"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Cpu,
  CreditCard,
  Edit3,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Lock,
  Pause,
  Pin,
  Play,
  Plus,
  Sparkles,
  Target,
  Terminal,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  deleteDream,
  getConsistencyLogs,
  getDreams,
  getProfile,
  getStripeData,
  updateDream,
} from "@/app/dashboard/actions";
import {
  deleteAgentUsageLog,
  getMyAgentUsage,
} from "@/app/dashboard/agent-actions";
import { ConsistencyGrid } from "@/components/dashboard/ConsistencyGrid";
import { DreamFormModal } from "@/components/dashboard/DreamFormModal";
import { LogAgentTokensModal } from "@/components/dashboard/LogAgentTokensModal";
import { UpdateProgressModal } from "@/components/dashboard/UpdateProgressModal";
import { AgentFuelBadge, AgentFuelCard } from "@/components/dreams/AgentFuelCard";
import { ShareButton } from "@/components/dreams/ShareButton";
import { aggregateAgentUsage, formatTokens } from "@/lib/agents";
import {
  formatRelativeTime,
  formatShortDate,
  getCategoryStyle,
  getDreamProgressSummary,
  getStageLabel,
} from "@/lib/dreams";
import type {
  ActivityDay,
  AgentUsageLog,
  AgentUsageSummary,
  Dream,
  Profile,
  StripeSummary,
  TrackingType,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "active" | "completed" | "paused";

const EMPTY_AGENT_SUMMARY: AgentUsageSummary = {
  total_tokens: 0,
  total_cost_usd: 0,
  total_sessions: 0,
  breakdown: [],
};

const STARTER_TEMPLATES: {
  label: string;
  subtitle: string;
  title: string;
  category: string;
  tracking_type: TrackingType;
  unit?: string;
  target_value?: number;
  starting_note: string;
  milestones?: string[];
}[] = [
  {
    label: "Save for a big life milestone",
    subtitle: "Number target · ₹ or $",
    title: "Save ₹10,00,000 for my dream fund",
    category: "finance",
    tracking_type: "metric",
    unit: "₹",
    target_value: 1000000,
    starting_note: "Starting from ₹0 — setting aside monthly savings consistently.",
  },
  {
    label: "Grow a startup or side project",
    subtitle: "Revenue target · Stripe + AI fuel",
    title: "Reach $2,000/month with my product",
    category: "startup",
    tracking_type: "metric",
    unit: "$",
    target_value: 2000,
    starting_note: "Building in evenings with 0 paying users so far.",
  },
  {
    label: "Finish a milestone journey",
    subtitle: "Step-by-step checklist",
    title: "Run my first half marathon",
    category: "fitness",
    tracking_type: "milestones",
    starting_note: "Starting fresh with a 5 km baseline.",
    milestones: [
      "Run 5 km non-stop",
      "Complete a 10 km run",
      "Hit 15 km long run",
      "Cross the 21.1 km finish line",
    ],
  },
];

function DashboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [logs, setLogs] = useState<ActivityDay[]>([]);
  const [streak, setStreak] = useState(0);
  const [stripeData, setStripeData] = useState<StripeSummary | null>(null);
  const [agentLogs, setAgentLogs] = useState<AgentUsageLog[]>([]);
  const [agentSummary, setAgentSummary] =
    useState<AgentUsageSummary>(EMPTY_AGENT_SUMMARY);
  const [isLoading, setIsLoading] = useState(true);

  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [showDreamModal, setShowDreamModal] = useState(false);
  const [editingDream, setEditingDream] = useState<Dream | null>(null);
  const [starterTemplate, setStarterTemplate] =
    useState<(typeof STARTER_TEMPLATES)[number] | null>(null);
  const [updatingDream, setUpdatingDream] = useState<Dream | null>(null);
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [agentDefaultDreamId, setAgentDefaultDreamId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyDreamId, setBusyDreamId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [p, d, c, s, a] = await Promise.all([
      getProfile(),
      getDreams(),
      getConsistencyLogs(),
      getStripeData(),
      getMyAgentUsage(),
    ]);
    if (p) setProfile(p);
    setDreams(d);
    setLogs(c.logs);
    setStreak(c.streak);
    setStripeData(s);
    setAgentLogs(a.logs);
    setAgentSummary(a.summary);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Per-dream agent summaries
  const agentSummaryByDream = useMemo(() => {
    const byGoal = new Map<string, AgentUsageLog[]>();
    for (const log of agentLogs) {
      if (!log.goal_id) continue;
      const list = byGoal.get(log.goal_id) || [];
      list.push(log);
      byGoal.set(log.goal_id, list);
    }
    const result = new Map<string, AgentUsageSummary>();
    for (const [goalId, list] of byGoal.entries()) {
      result.set(goalId, aggregateAgentUsage(list));
    }
    return result;
  }, [agentLogs]);

  // Handle deep links: /dashboard?new=1 or /dashboard?update=<dreamId> or ?log-tokens=1
  useEffect(() => {
    if (isLoading) return;
    if (searchParams.get("new") === "1") {
      setEditingDream(null);
      setStarterTemplate(null);
      setShowDreamModal(true);
      router.replace("/dashboard", { scroll: false });
      return;
    }
    if (searchParams.get("log-tokens") === "1") {
      setAgentDefaultDreamId(searchParams.get("dream") || null);
      setShowAgentModal(true);
      router.replace("/dashboard", { scroll: false });
      return;
    }
    const updateId = searchParams.get("update");
    if (updateId) {
      const target = dreams.find((d) => d.id === updateId);
      if (target) {
        setUpdatingDream(target);
        router.replace("/dashboard", { scroll: false });
      }
    }
  }, [isLoading, searchParams, dreams, router]);

  async function handleTogglePin(dream: Dream) {
    setBusyDreamId(dream.id);
    await updateDream(dream.id, { is_pinned: !dream.is_pinned });
    await loadAll();
    setBusyDreamId(null);
  }

  async function handleTogglePause(dream: Dream) {
    setBusyDreamId(dream.id);
    const nextStatus = dream.status === "paused" ? "active" : "paused";
    await updateDream(dream.id, { status: nextStatus });
    await loadAll();
    setBusyDreamId(null);
  }

  async function handleDelete(dreamId: string) {
    setBusyDreamId(dreamId);
    await deleteDream(dreamId);
    setConfirmDeleteId(null);
    await loadAll();
    setBusyDreamId(null);
  }

  async function handleDeleteAgentLog(logId: string, goalId?: string | null) {
    await deleteAgentUsageLog(logId, goalId);
    await loadAll();
  }

  const totalDreams = dreams.length;
  const achievedDreams = dreams.filter(
    (d) => d.status === "completed" || d.progress_percent >= 100
  ).length;
  const activeDreams = dreams.filter(
    (d) => d.status === "active" && d.progress_percent < 100
  ).length;
  const avgProgress =
    totalDreams > 0
      ? Math.round(
          dreams.reduce((acc, d) => acc + d.progress_percent, 0) / totalDreams
        )
      : 0;

  const filteredDreams = dreams.filter((d) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "completed") {
      return d.status === "completed" || d.progress_percent >= 100;
    }
    if (activeFilter === "paused") return d.status === "paused";
    return d.status === "active" && d.progress_percent < 100;
  });

  const needsProfilePolish =
    profile && (profile.username.startsWith("dreamer_") || !profile.bio);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Gentle Handle / Bio Setup Banner */}
      {needsProfilePolish && (
        <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950">
          <p>
            Personalize your public handle &amp; short bio so people immediately
            know who they&apos;re rooting for at{" "}
            <span className="font-mono font-semibold">
              /u/{profile.username}
            </span>
            .
          </p>
          <Link
            href="/dashboard/settings"
            className="text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-[#0F766E] shrink-0"
          >
            Customize profile →
          </Link>
        </div>
      )}

      {/* TOP PUBLIC DREAMBOARD CARD */}
      <section className="bg-white rounded-3xl border border-[#E8E3D9] shadow-warm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#78716C]">
              {profile?.is_public !== false ? (
                <>
                  <Globe className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Public dreamboard is live</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#78716C]" />
                  <span>Profile is currently private</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#1C1917]">
              Hi, {profile?.display_name || profile?.username || "there"}
            </h1>
            <p className="text-sm text-[#57534E]">
              Share your link anywhere so anyone can see your dreams, progress,
              and AI tokens burned.
            </p>
          </div>

          {/* Share & Add Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {profile?.username && (
              <>
                <ShareButton
                  path={`/u/${profile.username}`}
                  title={`${profile.display_name || profile.username}'s dreams on GetLockedIN`}
                  label={`Copy /u/${profile.username}`}
                />
                <Link
                  href={`/u/${profile.username}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F3EFE6] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors"
                >
                  Open public page
                  <ExternalLink className="w-3.5 h-3.5 text-[#57534E]" />
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setAgentDefaultDreamId(null);
                setShowAgentModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E3D9] bg-white hover:bg-[#F3EFE6] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-[#0F766E]" />
              Log AI tokens
            </button>
            <button
              id="dashboard-add-dream-btn"
              type="button"
              onClick={() => {
                setEditingDream(null);
                setStarterTemplate(null);
                setShowDreamModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-4 py-2 text-xs font-semibold transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add a dream
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EFEAE0]">
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-3.5">
            <div className="text-xs font-medium text-[#78716C]">
              Active dreams
            </div>
            <div className="font-mono text-2xl font-bold text-[#1C1917] mt-1">
              {activeDreams}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-3.5">
            <div className="text-xs font-medium text-[#78716C]">
              Avg progress
            </div>
            <div className="font-mono text-2xl font-bold text-[#0F766E] mt-1">
              {avgProgress}%
            </div>
          </div>

          <div className="rounded-2xl bg-orange-50/70 border border-orange-200/70 px-4 py-3.5">
            <div className="text-xs font-medium text-orange-900 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5" />
              Tokens burned
            </div>
            <div className="font-mono text-2xl font-bold text-orange-950 mt-1">
              {formatTokens(agentSummary.total_tokens)}
            </div>
          </div>

          {stripeData?.isConnected && !stripeData.error ? (
            <Link
              href="/dashboard/settings?tab=integrations"
              className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 px-4 py-3.5 hover:border-indigo-300 transition-colors"
            >
              <div className="text-xs font-medium text-indigo-800 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" />
                Stripe balance
              </div>
              <div className="font-mono text-2xl font-bold text-indigo-900 mt-1 truncate">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: stripeData.currency || "USD",
                  maximumFractionDigits: 0,
                }).format(stripeData.balance)}
              </div>
            </Link>
          ) : (
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 px-4 py-3.5">
              <div className="text-xs font-medium text-emerald-800">
                Achieved
              </div>
              <div className="font-mono text-2xl font-bold text-emerald-700 mt-1">
                {achievedDreams}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* MAIN GRID: DREAMS + AI FUEL & CONSISTENCY SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT (8 Cols): DREAMS MANAGER */}
        <section className="lg:col-span-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917] flex items-center gap-2">
              <Target className="w-5 h-5 text-[#0F766E]" />
              Your Dreams
            </h2>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: "all", label: "All", count: totalDreams },
                  { id: "active", label: "In Progress", count: activeDreams },
                  { id: "completed", label: "Achieved", count: achievedDreams },
                  {
                    id: "paused",
                    label: "Paused",
                    count: dreams.filter((d) => d.status === "paused").length,
                  },
                ] as { id: FilterTab; label: string; count: number }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap border",
                    activeFilter === tab.id
                      ? "bg-[#1C1917] text-white border-[#1C1917]"
                      : "bg-white text-[#57534E] border-[#E8E3D9] hover:border-[#C7BFA9]"
                  )}
                >
                  {tab.label}
                  <span className="ml-1.5 opacity-70 font-mono">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="bg-white rounded-2xl border border-[#E8E3D9] p-16 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
            </div>
          ) : filteredDreams.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-[#D6CFC2] p-8 sm:p-10 space-y-6">
              <div className="text-center space-y-2 max-w-md mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-[#F3EFE6] text-[#0F766E] flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                  {totalDreams === 0
                    ? "Add your first dream"
                    : "No dreams in this tab"}
                </h3>
                <p className="text-sm text-[#57534E]">
                  {totalDreams === 0
                    ? "Start from scratch or pick one of these quick templates to publish your first journey."
                    : "Switch tabs or add a new dream whenever you're ready."}
                </p>
              </div>

              {totalDreams === 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setEditingDream(null);
                        setStarterTemplate(tpl);
                        setShowDreamModal(true);
                      }}
                      className="text-left rounded-2xl border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-white hover:border-[#0F766E] p-4 transition-all space-y-1.5"
                    >
                      <div className="text-sm font-semibold text-[#1C1917]">
                        {tpl.label}
                      </div>
                      <div className="text-xs text-[#78716C]">
                        {tpl.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDream(null);
                    setStarterTemplate(null);
                    setShowDreamModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-5 py-2.5 text-sm font-semibold transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Create custom dream
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredDreams.map((dream) => {
                const category = getCategoryStyle(dream.category);
                const stage = getStageLabel(
                  dream.progress_percent,
                  dream.status
                );
                const summary = getDreamProgressSummary(dream);
                const dreamAgentSummary = agentSummaryByDream.get(dream.id);
                const isBusy = busyDreamId === dream.id;

                return (
                  <article
                    key={dream.id}
                    className="bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-5 sm:p-6 space-y-4"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border",
                              category.bg,
                              category.color
                            )}
                          >
                            {category.label}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border",
                              stage.tone
                            )}
                          >
                            {stage.label}
                          </span>
                          {dream.visibility === "private" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[#57534E]">
                              <Lock className="w-3 h-3" /> Private
                            </span>
                          )}
                          {dream.is_pinned && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              <Pin className="w-3 h-3" /> Pinned
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917] leading-snug">
                          {dream.title}
                        </h3>

                        {dream.deadline && (
                          <p className="text-xs text-[#78716C]">
                            Target date: {formatShortDate(dream.deadline)}
                          </p>
                        )}
                      </div>

                      {/* Primary Action: Post Progress Update */}
                      <button
                        type="button"
                        onClick={() => setUpdatingDream(dream)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white px-4 py-2.5 text-xs font-semibold transition-colors shadow-sm shrink-0"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        Post update
                      </button>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#44403C]">
                          {summary}
                        </span>
                        <span className="font-mono font-bold text-[#0F766E]">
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
                          style={{
                            width: `${Math.max(dream.progress_percent, 3)}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Per-Dream AI Fuel Strip (if tokens logged for this dream) */}
                    {dreamAgentSummary && dreamAgentSummary.total_tokens > 0 && (
                      <AgentFuelBadge summary={dreamAgentSummary} />
                    )}

                    {/* Current Status Quote */}
                    {dream.current_note && (
                      <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-3 text-sm text-[#44403C] flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                            Where I am now
                          </div>
                          <p className="leading-relaxed">{dream.current_note}</p>
                        </div>
                        <span className="text-[11px] text-[#A8A29E] shrink-0">
                          {formatRelativeTime(dream.updated_at)}
                        </span>
                      </div>
                    )}

                    {/* Action Footer */}
                    <div className="pt-3 border-t border-[#F3EFE6] flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3 text-xs text-[#78716C]">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-amber-500" />
                          {dream.likes_count || 0} cheers
                        </span>
                        <span>·</span>
                        <span>
                          {dream.updates_count || 0}{" "}
                          {(dream.updates_count || 0) === 1
                            ? "update"
                            : "updates"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setAgentDefaultDreamId(dream.id);
                            setShowAgentModal(true);
                          }}
                          title="Log AI tokens for this dream"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
                        >
                          <Cpu className="w-3.5 h-3.5 text-[#0F766E]" />
                          + Tokens
                        </button>

                        {profile?.username && dream.visibility === "public" && (
                          <Link
                            href={`/u/${profile.username}/${dream.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0F766E] hover:bg-emerald-50 transition-colors"
                          >
                            View journey
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTogglePin(dream)}
                          title={dream.is_pinned ? "Unpin dream" : "Pin to top"}
                          className="p-1.5 rounded-lg text-[#78716C] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
                        >
                          <Pin
                            className={cn(
                              "w-4 h-4",
                              dream.is_pinned && "text-amber-600 fill-amber-200"
                            )}
                          />
                        </button>

                        {dream.status !== "completed" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePause(dream)}
                            title={
                              dream.status === "paused"
                                ? "Resume dream"
                                : "Pause dream"
                            }
                            className="p-1.5 rounded-lg text-[#78716C] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
                          >
                            {dream.status === "paused" ? (
                              <Play className="w-4 h-4" />
                            ) : (
                              <Pause className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setStarterTemplate(null);
                            setEditingDream(dream);
                            setShowDreamModal(true);
                          }}
                          title="Edit dream"
                          className="p-1.5 rounded-lg text-[#78716C] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {confirmDeleteId === dream.id ? (
                          <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1 text-xs">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(dream.id)}
                              className="font-semibold text-rose-700 hover:underline"
                            >
                              Delete
                            </button>
                            <span className="text-rose-300">/</span>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[#57534E]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(dream.id)}
                            title="Delete dream"
                            className="p-1.5 rounded-lg text-[#78716C] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT (4 Cols): AI FUEL + CONSISTENCY + INTEGRATIONS */}
        <aside className="lg:col-span-4 space-y-5">
          {/* AI Fuel & Tokens Burned Card */}
          <AgentFuelCard
            title="AI Tokens Burned"
            subtitle="Claude, Gemini, ChatGPT, OpenCode & more"
            summary={agentSummary}
            logs={agentLogs}
            compact
            onLogClick={() => {
              setAgentDefaultDreamId(null);
              setShowAgentModal(true);
            }}
            onDeleteLog={handleDeleteAgentLog}
          />

          {/* Consistency Heatmap */}
          <ConsistencyGrid logs={logs} streak={streak} compact />

          {/* CLI Sync & Stripe Callout */}
          <div className="bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                <Terminal className="w-4 h-4 text-[#0F766E]" />
                Auto-push from CLI / Agents
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Generate a personal sync key to push Claude Code, OpenCode, or
                Gemini CLI token usage straight from your terminal.
              </p>
              <Link
                href="/dashboard/settings?tab=integrations"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
              >
                Get CLI sync key →
              </Link>
            </div>

            <div className="pt-3 border-t border-[#EFEAE0] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  Stripe Revenue Sync
                </div>
                {stripeData?.isConnected && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" /> Connected
                  </span>
                )}
              </div>
              <Link
                href="/dashboard/settings?tab=integrations"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#0F766E] hover:underline"
              >
                {stripeData?.isConnected
                  ? "Manage Stripe sync →"
                  : "Connect Stripe (optional) →"}
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* MODALS */}
      {showDreamModal && (
        <DreamFormModal
          key={editingDream?.id || starterTemplate?.title || "new"}
          open={showDreamModal}
          editingDream={editingDream}
          starterTemplate={starterTemplate}
          onClose={() => {
            setShowDreamModal(false);
            setEditingDream(null);
            setStarterTemplate(null);
          }}
          onSaved={loadAll}
        />
      )}

      {updatingDream && (
        <UpdateProgressModal
          key={updatingDream.id}
          dream={updatingDream}
          stripeData={stripeData}
          onClose={() => setUpdatingDream(null)}
          onUpdated={loadAll}
        />
      )}

      {showAgentModal && (
        <LogAgentTokensModal
          key={agentDefaultDreamId || "profile-wide"}
          open={showAgentModal}
          dreams={dreams}
          defaultDreamId={agentDefaultDreamId}
          onClose={() => {
            setShowAgentModal(false);
            setAgentDefaultDreamId(null);
          }}
          onLogged={loadAll}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
