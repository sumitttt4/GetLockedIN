"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Circle,
  Globe,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { createDream, updateDream } from "@/app/dashboard/actions";
import {
  computeProgressPercent,
  DREAM_CATEGORIES,
  UNIT_PRESETS,
} from "@/lib/dreams";
import type { Dream, DreamMilestone, TrackingType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DreamFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingDream?: Dream | null;
  starterTemplate?: {
    title: string;
    category: string;
    tracking_type: TrackingType;
    unit?: string;
    target_value?: number;
    starting_note?: string;
    milestones?: string[];
  } | null;
}

export function DreamFormModal({
  open,
  onClose,
  onSaved,
  editingDream = null,
  starterTemplate = null,
}: DreamFormModalProps) {
  const isEditing = Boolean(editingDream);

  const [title, setTitle] = useState(
    editingDream?.title || starterTemplate?.title || ""
  );
  const [description, setDescription] = useState(
    editingDream?.description || ""
  );
  const [category, setCategory] = useState(
    editingDream?.category || starterTemplate?.category || "life"
  );
  const [trackingType, setTrackingType] = useState<TrackingType>(
    editingDream?.tracking_type || starterTemplate?.tracking_type || "metric"
  );
  const [currentValue, setCurrentValue] = useState<string>(
    editingDream ? String(editingDream.current_value ?? 0) : "0"
  );
  const [targetValue, setTargetValue] = useState<string>(
    editingDream?.target_value != null
      ? String(editingDream.target_value)
      : starterTemplate?.target_value
      ? String(starterTemplate.target_value)
      : ""
  );
  const [unit, setUnit] = useState(
    editingDream?.unit || starterTemplate?.unit || "₹"
  );
  const [progressPercent, setProgressPercent] = useState<number>(
    editingDream?.progress_percent ?? 0
  );
  const [milestones, setMilestones] = useState<DreamMilestone[]>(() => {
    if (editingDream && editingDream.milestones.length > 0) {
      return editingDream.milestones;
    }
    if (starterTemplate?.milestones && starterTemplate.milestones.length > 0) {
      return starterTemplate.milestones.map((t, i) => ({
        id: `m-${Date.now()}-${i}`,
        title: t,
        done: false,
      }));
    }
    return [
      { id: "m-1", title: "", done: false },
      { id: "m-2", title: "", done: false },
    ];
  });
  const [startingNote, setStartingNote] = useState(
    editingDream?.starting_note || starterTemplate?.starting_note || ""
  );
  const [currentNote, setCurrentNote] = useState(
    editingDream?.current_note || ""
  );
  const [deadline, setDeadline] = useState(editingDream?.deadline || "");
  const [visibility, setVisibility] = useState<"public" | "private">(
    editingDream?.visibility || "public"
  );

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const previewPercent = computeProgressPercent({
    tracking_type: trackingType,
    current_value: Number(currentValue || 0),
    target_value: targetValue ? Number(targetValue) : null,
    milestones: milestones.filter((m) => m.title.trim().length > 0),
    progress_percent: progressPercent,
  });

  function addMilestoneRow() {
    setMilestones((prev) => [
      ...prev,
      { id: `m-${Date.now()}-${prev.length}`, title: "", done: false },
    ]);
  }

  function updateMilestoneTitle(id: string, val: string) {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, title: val } : m))
    );
  }

  function toggleMilestoneDone(id: string) {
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

  function removeMilestone(id: string) {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please give your dream a title.");
      return;
    }

    if (trackingType === "metric" && (!targetValue || Number(targetValue) <= 0)) {
      setError("Please enter a target number greater than 0 (or switch to Milestones / % tracking).");
      return;
    }

    const cleanMilestones = milestones
      .map((m) => ({ ...m, title: m.title.trim() }))
      .filter((m) => m.title.length > 0);

    if (trackingType === "milestones" && cleanMilestones.length === 0) {
      setError("Add at least one milestone step.");
      return;
    }

    setIsSaving(true);
    try {
      const result = isEditing && editingDream
        ? await updateDream(editingDream.id, {
            title,
            description,
            category,
            tracking_type: trackingType,
            starting_note: startingNote,
            target_value:
              trackingType === "metric" && targetValue
                ? Number(targetValue)
                : null,
            current_value:
              trackingType === "metric" ? Number(currentValue || 0) : 0,
            unit: trackingType === "metric" ? unit : "",
            milestones: trackingType === "milestones" ? cleanMilestones : [],
            progress_percent:
              trackingType === "percentage" ? progressPercent : previewPercent,
            deadline: deadline || null,
            visibility,
          })
        : await createDream({
            title,
            description,
            category,
            tracking_type: trackingType,
            starting_note: startingNote,
            current_note: currentNote || startingNote,
            target_value:
              trackingType === "metric" && targetValue
                ? Number(targetValue)
                : null,
            current_value:
              trackingType === "metric" ? Number(currentValue || 0) : 0,
            unit: trackingType === "metric" ? unit : "",
            milestones: trackingType === "milestones" ? cleanMilestones : [],
            progress_percent:
              trackingType === "percentage" ? progressPercent : previewPercent,
            deadline: deadline || null,
            visibility,
          });

      if (result?.error) {
        setError(result.error);
      } else {
        onSaved();
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-[#E8E3D9] shadow-warm-lg my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#EFEAE0] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              {isEditing ? "Edit your dream" : "Add a dream"}
            </h2>
            <p className="text-xs text-[#78716C] mt-0.5">
              State what you&apos;re working toward and how you want to show
              progress.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#78716C] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Dream Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="dream-title"
              className="block text-xs font-semibold text-[#44403C]"
            >
              What&apos;s the dream?
            </label>
            <input
              id="dream-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Save ₹50L for my parents' home, Run a half marathon, Reach $3k MRR"
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 px-3.5 py-2.5 text-sm font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
            />
          </div>

          {/* Category + Target Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="dream-category"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Category
              </label>
              <select
                id="dream-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
              >
                {DREAM_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="dream-deadline"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Target date{" "}
                <span className="font-normal text-[#A8A29E]">(optional)</span>
              </label>
              <input
                id="dream-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          {/* Tracking Mode Switcher */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#44403C]">
              How do you want to measure &ldquo;where I am now&rdquo;?
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "metric", label: "By Number", icon: TrendingUp },
                  { id: "milestones", label: "Milestones", icon: ListChecks },
                  { id: "percentage", label: "Progress %", icon: SlidersHorizontal },
                ] as { id: TrackingType; label: string; icon: any }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTrackingType(mode.id)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition-all",
                    trackingType === mode.id
                      ? "bg-emerald-50 border-[#0F766E] text-[#0F766E]"
                      : "bg-[#FAF8F4] border-[#E8E3D9] text-[#57534E] hover:border-[#C7BFA9]"
                  )}
                >
                  <mode.icon className="w-4 h-4" />
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Tracking Inputs */}
          {trackingType === "metric" && (
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#57534E]">
                    Where I am now
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={currentValue}
                    onChange={(e) => setCurrentValue(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 text-sm font-mono font-semibold text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#57534E]">
                    Dream target
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="10000"
                    className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 text-sm font-mono font-semibold text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#57534E]">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="₹, $, km, books..."
                    className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {UNIT_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setUnit(preset.value)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors",
                      unit === preset.value
                        ? "bg-[#1C1917] text-white border-[#1C1917]"
                        : "bg-white text-[#57534E] border-[#E8E3D9] hover:border-[#C7BFA9]"
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {trackingType === "milestones" && (
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#44403C]">
                  Steps toward your dream
                </span>
                <span className="text-[11px] font-mono text-[#0F766E]">
                  {previewPercent}% complete
                </span>
              </div>

              <div className="space-y-2">
                {milestones.map((m, idx) => (
                  <div key={m.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleMilestoneDone(m.id)}
                      className="text-[#78716C] hover:text-emerald-600 shrink-0"
                      title={m.done ? "Mark incomplete" : "Mark done"}
                    >
                      {m.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <input
                      type="text"
                      value={m.title}
                      onChange={(e) => updateMilestoneTitle(m.id, e.target.value)}
                      placeholder={`Step ${idx + 1} (e.g. Build first prototype)`}
                      className={cn(
                        "flex-1 rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#0F766E]",
                        m.done && "line-through text-[#78716C]"
                      )}
                    />
                    {milestones.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMilestone(m.id)}
                        className="p-1.5 text-[#A8A29E] hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addMilestoneRow}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#115E59]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add another step
              </button>
            </div>
          )}

          {trackingType === "percentage" && (
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#44403C]">
                  Where are you right now?
                </span>
                <span className="font-mono font-bold text-[#0F766E] text-base">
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
              <div className="flex justify-between text-[11px] text-[#78716C]">
                <span>Day 0</span>
                <span>Halfway</span>
                <span>Achieved</span>
              </div>
            </div>
          )}

          {/* Starting Point + Current Snapshot */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="dream-starting-note"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Where are you starting from?{" "}
                <span className="font-normal text-[#A8A29E]">(Day 0 snapshot)</span>
              </label>
              <input
                id="dream-starting-note"
                type="text"
                value={startingNote}
                onChange={(e) => setStartingNote(e.target.value)}
                placeholder="e.g. Starting from ₹0 after college, working nights after my 9–5"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
              />
            </div>

            {!isEditing && (
              <div className="space-y-1.5">
                <label
                  htmlFor="dream-current-note"
                  className="block text-xs font-semibold text-[#44403C]"
                >
                  Where are you at right now?{" "}
                  <span className="font-normal text-[#A8A29E]">(optional first update)</span>
                </label>
                <input
                  id="dream-current-note"
                  type="text"
                  value={currentNote}
                  onChange={(e) => setCurrentNote(e.target.value)}
                  placeholder="e.g. Just opened a dedicated savings account and saved my first ₹25,000!"
                  className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="dream-description"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Why this dream matters{" "}
                <span className="font-normal text-[#A8A29E]">(optional)</span>
              </label>
              <textarea
                id="dream-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share a line or two on why you're doing this..."
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Visibility Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-3">
            <div className="flex items-center gap-2.5">
              {visibility === "public" ? (
                <Globe className="w-4 h-4 text-[#0F766E]" />
              ) : (
                <Lock className="w-4 h-4 text-[#78716C]" />
              )}
              <div>
                <div className="text-xs font-semibold text-[#1C1917]">
                  {visibility === "public" ? "Public dream" : "Private dream"}
                </div>
                <div className="text-[11px] text-[#78716C]">
                  {visibility === "public"
                    ? "Visible on your public profile & Explore wall"
                    : "Only visible to you in your dashboard"}
                </div>
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-[#EFEAE0] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setVisibility("public")}
                className={cn(
                  "px-2.5 py-1 rounded-md transition-colors",
                  visibility === "public"
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "text-[#78716C]"
                )}
              >
                Public
              </button>
              <button
                type="button"
                onClick={() => setVisibility("private")}
                className={cn(
                  "px-2.5 py-1 rounded-md transition-colors",
                  visibility === "private"
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "text-[#78716C]"
                )}
              >
                Private
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E8E3D9] text-sm font-semibold text-[#57534E] hover:bg-[#FAF8F4]"
            >
              Cancel
            </button>
            <button
              id="dream-form-submit"
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEditing ? "Save changes" : "Publish dream"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
