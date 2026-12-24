"use client";

import React, { useState } from "react";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Cpu,
  CreditCard,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { postDreamUpdate } from "@/app/dashboard/actions";
import { logAgentUsage } from "@/app/dashboard/agent-actions";
import { AI_AGENTS, parseTokenInput } from "@/lib/agents";
import { computeProgressPercent, formatMetricValue } from "@/lib/dreams";
import type {
  AgentKey,
  Dream,
  DreamMilestone,
  StripeSummary,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface UpdateProgressModalProps {
  dream: Dream | null;
  stripeData?: StripeSummary | null;
  onClose: () => void;
  onUpdated: () => void;
}

export function UpdateProgressModal({
  dream,
  stripeData = null,
  onClose,
  onUpdated,
}: UpdateProgressModalProps) {
  const [currentValue, setCurrentValue] = useState<string>(
    dream ? String(dream.current_value ?? 0) : "0"
  );
  const [milestones, setMilestones] = useState<DreamMilestone[]>(
    dream?.milestones || []
  );
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [progressPercent, setProgressPercent] = useState<number>(
    dream?.progress_percent ?? 0
  );
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [markAchieved, setMarkAchieved] = useState(
    dream?.status === "completed"
  );

  // Optional inline AI tokens burned for this check-in
  const [showAgentSection, setShowAgentSection] = useState(false);
  const [agentKey, setAgentKey] = useState<AgentKey>("claude");
  const [customAgentName, setCustomAgentName] = useState("");
  const [tokensBurned, setTokensBurned] = useState("");
  const [costUsd, setCostUsd] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!dream) return null;

  const previewPercent = markAchieved
    ? 100
    : computeProgressPercent({
        tracking_type: dream.tracking_type,
        current_value: Number(currentValue || 0),
        target_value: dream.target_value,
        milestones,
        progress_percent: progressPercent,
      });

  const isCurrencyDream =
    dream.tracking_type === "metric" &&
    ["$", "USD", "₹", "INR", "€", "EUR", "£", "GBP"].includes(
      (dream.unit || "").trim()
    );

  function toggleMilestone(id: string) {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              done: !m.done,
              completed_at: !m.done ? new Date().toISOString() : null,
            }
          : m
      )
    );
  }

  function addInlineMilestone() {
    if (!newMilestoneTitle.trim()) return;
    setMilestones((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        title: newMilestoneTitle.trim(),
        done: false,
      },
    ]);
    setNewMilestoneTitle("");
  }

  function applyStripeBalance() {
    if (!stripeData || !stripeData.isConnected) return;
    setCurrentValue(String(stripeData.balance));
    if (!note.trim()) {
      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: stripeData.currency || "USD",
      }).format(stripeData.balance);
      setNote(`Synced latest Stripe revenue: ${formatted}`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dream) return;
    setError(null);

    if (!note.trim()) {
      setError("Write a quick sentence about where you are at now.");
      return;
    }

    const parsedTokens = showAgentSection ? parseTokenInput(tokensBurned) : 0;
    if (showAgentSection && tokensBurned.trim() && parsedTokens <= 0) {
      setError("Enter a valid token amount (e.g. 500K or 1.5M), or clear it.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await postDreamUpdate({
        goal_id: dream.id,
        note,
        current_value:
          dream.tracking_type === "metric"
            ? Number(currentValue || 0)
            : undefined,
        milestones:
          dream.tracking_type === "milestones" ? milestones : undefined,
        progress_percent:
          dream.tracking_type === "percentage" ? progressPercent : undefined,
        proof_url: proofUrl,
        mark_achieved: markAchieved,
      });

      if (res?.error) {
        setError(res.error);
        return;
      }

      if (showAgentSection && parsedTokens > 0) {
        await logAgentUsage({
          agent_key: agentKey,
          custom_agent_name: customAgentName,
          tokens: parsedTokens,
          estimated_cost_usd: costUsd,
          goal_id: dream.id,
          note: note.trim().slice(0, 140),
        });
      }

      if (res?.achieved) {
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        } catch {
          // ignore confetti errors in headless envs
        }
      }

      onUpdated();
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#E8E3D9] shadow-warm-lg my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#EFEAE0] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
              Post progress update
            </div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917] truncate mt-0.5">
              {dream.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#78716C] hover:text-[#1C1917] hover:bg-[#F3EFE6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
        >
          {/* Live Progress Preview Bar */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#57534E] font-medium">
                Progress transition
              </span>
              <span className="font-mono font-bold text-[#0F766E]">
                {dream.progress_percent}% → {previewPercent}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#E8E3D9] overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  previewPercent >= 100 ? "bg-emerald-600" : "bg-[#0F766E]"
                )}
                style={{ width: `${Math.max(previewPercent, 3)}%` }}
              />
            </div>
          </div>

          {/* Mode-Specific Progress Editor */}
          {dream.tracking_type === "metric" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="update-current-value"
                  className="text-xs font-semibold text-[#44403C]"
                >
                  New current value{" "}
                  {dream.target_value
                    ? `(Goal: ${formatMetricValue(dream.target_value, dream.unit)})`
                    : ""}
                </label>

                {stripeData?.isConnected && !stripeData.error && isCurrencyDream && (
                  <button
                    type="button"
                    onClick={applyStripeBalance}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg hover:bg-indigo-100 transition-colors"
                  >
                    <CreditCard className="w-3 h-3" />
                    Use Stripe balance
                  </button>
                )}
              </div>

              <div className="flex items-center rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus-within:bg-white focus-within:border-[#0F766E] overflow-hidden">
                <input
                  id="update-current-value"
                  type="number"
                  step="any"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  className="flex-1 bg-transparent px-3.5 py-2.5 text-base font-mono font-bold text-[#1C1917] focus:outline-none"
                />
                {dream.unit && (
                  <span className="px-3.5 text-sm font-medium text-[#78716C] border-l border-[#E8E3D9]">
                    {dream.unit}
                  </span>
                )}
              </div>
            </div>
          )}

          {dream.tracking_type === "milestones" && (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[#44403C]">
                Check off completed milestones
              </label>
              <div className="space-y-2">
                {milestones.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMilestone(m.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left text-sm transition-all",
                      m.done
                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
                        : "bg-[#FAF8F4] border-[#E8E3D9] text-[#1C1917] hover:border-[#C7BFA9]"
                    )}
                  >
                    {m.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#A8A29E] shrink-0" />
                    )}
                    <span className={cn(m.done && "line-through opacity-80")}>
                      {m.title}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addInlineMilestone();
                    }
                  }}
                  placeholder="Add a new step..."
                  className="flex-1 rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  onClick={addInlineMilestone}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E8E3D9] bg-white hover:bg-[#F3EFE6] px-3 py-2 text-xs font-semibold text-[#1C1917]"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          )}

          {dream.tracking_type === "percentage" && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-[#44403C]">
                  Slide to your current progress
                </label>
                <span className="font-mono font-bold text-[#0F766E]">
                  {progressPercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={progressPercent}
                onChange={(e) => setProgressPercent(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
              <div className="flex gap-2">
                {[25, 50, 75, 100].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setProgressPercent(v)}
                    className="flex-1 py-1.5 rounded-lg border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F3EFE6] font-mono text-xs font-semibold text-[#44403C]"
                  >
                    {v}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Where are you at now note */}
          <div className="space-y-1.5">
            <label
              htmlFor="update-note"
              className="block text-xs font-semibold text-[#44403C]"
            >
              Where are you at now? What moved forward?
            </label>
            <textarea
              id="update-note"
              rows={3}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Shipped the landing page and got 3 paying users today! Feeling real momentum."
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 p-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none resize-none"
            />
          </div>

          {/* Optional Proof Link */}
          <div className="space-y-1.5">
            <label
              htmlFor="update-proof"
              className="block text-xs font-semibold text-[#44403C]"
            >
              Proof link{" "}
              <span className="font-normal text-[#A8A29E]">
                (optional — tweet, GitHub, photo, Strava, blog)
              </span>
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="update-proof"
                type="text"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] py-2.5 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Collapsible AI Tokens Burned */}
          <div className="rounded-2xl border border-[#E8E3D9] bg-[#FAF8F4] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAgentSection((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#44403C] hover:text-[#1C1917]"
            >
              <span className="inline-flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#0F766E]" />
                Add AI tokens burned for this update (optional)
              </span>
              {showAgentSection ? (
                <ChevronUp className="w-4 h-4 text-[#78716C]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#78716C]" />
              )}
            </button>

            {showAgentSection && (
              <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[#EFEAE0]">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#57534E]">
                      Agent
                    </label>
                    <select
                      value={agentKey}
                      onChange={(e) => setAgentKey(e.target.value as AgentKey)}
                      className="w-full rounded-xl border border-[#E8E3D9] bg-white px-2.5 py-2 text-xs font-semibold text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
                    >
                      {AI_AGENTS.map((a) => (
                        <option key={a.key} value={a.key}>
                          {a.shortName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#57534E]">
                      Tokens burned
                    </label>
                    <input
                      type="text"
                      value={tokensBurned}
                      onChange={(e) => setTokensBurned(e.target.value)}
                      placeholder="e.g. 1.2M or 450K"
                      className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 font-mono text-xs font-semibold text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#57534E]">
                      Est. $ (opt.)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={costUsd}
                      onChange={(e) => setCostUsd(e.target.value)}
                      placeholder="2.50"
                      className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 font-mono text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                {agentKey === "custom" && (
                  <input
                    type="text"
                    value={customAgentName}
                    onChange={(e) => setCustomAgentName(e.target.value)}
                    placeholder="Custom agent name (e.g. Aider, Ollama)"
                    className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#0F766E]"
                  />
                )}
              </div>
            )}
          </div>

          {/* Mark Achieved toggle */}
          <label className="flex items-center gap-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80 px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={markAchieved}
              onChange={(e) => setMarkAchieved(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600"
            />
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Mark this dream as Achieved (100%)
            </div>
          </label>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E8E3D9] text-sm font-semibold text-[#57534E] hover:bg-[#FAF8F4]"
            >
              Cancel
            </button>
            <button
              id="update-progress-submit"
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Post update
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
