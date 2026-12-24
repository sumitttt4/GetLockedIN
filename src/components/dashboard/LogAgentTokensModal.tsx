"use client";

import React, { useState } from "react";
import { Cpu, Loader2, X } from "lucide-react";
import { logAgentUsage } from "@/app/dashboard/agent-actions";
import {
  AI_AGENTS,
  formatTokens,
  getAgentMeta,
  parseTokenInput,
  TOKEN_QUICK_PRESETS,
} from "@/lib/agents";
import type { AgentKey, Dream } from "@/lib/types";
import { cn } from "@/lib/utils";

interface LogAgentTokensModalProps {
  open: boolean;
  onClose: () => void;
  onLogged: () => void;
  dreams: Dream[];
  defaultDreamId?: string | null;
}

export function LogAgentTokensModal({
  open,
  onClose,
  onLogged,
  dreams,
  defaultDreamId = null,
}: LogAgentTokensModalProps) {
  const [agentKey, setAgentKey] = useState<AgentKey>("claude");
  const [customName, setCustomName] = useState("");
  const [tokensInput, setTokensInput] = useState("1M");
  const [costUsd, setCostUsd] = useState("");
  const [model, setModel] = useState("");
  const [goalId, setGoalId] = useState<string>(defaultDreamId || "");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedMeta = getAgentMeta(agentKey);
  const parsedTokens = parseTokenInput(tokensInput);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (parsedTokens <= 0) {
      setError("Enter a valid token amount like 500K, 1.5M, or 250000.");
      return;
    }

    if (agentKey === "custom" && !customName.trim()) {
      setError("Enter the name of your AI agent.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await logAgentUsage({
        agent_key: agentKey,
        custom_agent_name: customName,
        tokens: tokensInput,
        estimated_cost_usd: costUsd,
        model,
        goal_id: goalId || null,
        note,
      });

      if (res?.error) {
        setError(res.error);
      } else {
        onLogged();
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#E8E3D9] shadow-warm-lg my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#EFEAE0] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F3EFE6] border border-[#E8E3D9] flex items-center justify-center">
              <Cpu className="w-4 h-4 text-[#0F766E]" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                Log AI Tokens Burned
              </h2>
              <p className="text-xs text-[#78716C]">
                Show the AI fuel behind your dreams.
              </p>
            </div>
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
          {/* Agent Picker Chips */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#44403C]">
              Which agent did you use?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AI_AGENTS.map((agent) => {
                const active = agentKey === agent.key;
                return (
                  <button
                    key={agent.key}
                    type="button"
                    onClick={() => setAgentKey(agent.key)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all text-left",
                      active
                        ? "bg-[#1C1917] text-white border-[#1C1917]"
                        : "bg-[#FAF8F4] text-[#44403C] border-[#E8E3D9] hover:border-[#C7BFA9]"
                    )}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: agent.dotColor }}
                    />
                    <span className="truncate">{agent.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Agent Name */}
          {agentKey === "custom" && (
            <div className="space-y-1.5">
              <label
                htmlFor="custom-agent-name"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Agent name
              </label>
              <input
                id="custom-agent-name"
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Aider, Cline, Local Ollama"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none"
              />
            </div>
          )}

          {/* Tokens Input + Shorthand Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="agent-tokens-input"
                className="font-semibold text-[#44403C]"
              >
                Tokens burned
              </label>
              {parsedTokens > 0 && (
                <span className="font-mono text-[#0F766E] font-semibold">
                  = {new Intl.NumberFormat("en-US").format(parsedTokens)} (
                  {formatTokens(parsedTokens)})
                </span>
              )}
            </div>

            <input
              id="agent-tokens-input"
              type="text"
              required
              value={tokensInput}
              onChange={(e) => setTokensInput(e.target.value)}
              placeholder="e.g. 1.5M, 450K, or 1500000"
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 font-mono text-base font-bold text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {TOKEN_QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setTokensInput(preset.value)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors",
                    tokensInput.toUpperCase() === preset.value
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-[#FAF8F4] text-[#57534E] border-[#E8E3D9] hover:border-[#C7BFA9]"
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Link to Dream */}
          <div className="space-y-1.5">
            <label
              htmlFor="agent-dream-select"
              className="block text-xs font-semibold text-[#44403C]"
            >
              Link to a dream{" "}
              <span className="font-normal text-[#A8A29E]">(optional)</span>
            </label>
            <select
              id="agent-dream-select"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="">Profile-wide (counts on my public page)</option>
              {dreams.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>

          {/* Optional Model + Cost */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="agent-model-input"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Model <span className="font-normal text-[#A8A29E]">(optional)</span>
              </label>
              <input
                id="agent-model-input"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={selectedMeta.placeholderModel}
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2 font-mono text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="agent-cost-input"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Est. spend USD{" "}
                <span className="font-normal text-[#A8A29E]">(optional)</span>
              </label>
              <input
                id="agent-cost-input"
                type="number"
                step="0.01"
                min="0"
                value={costUsd}
                onChange={(e) => setCostUsd(e.target.value)}
                placeholder="e.g. 4.50"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2 font-mono text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="agent-note-input"
              className="block text-xs font-semibold text-[#44403C]"
            >
              What did you build with it?{" "}
              <span className="font-normal text-[#A8A29E]">(optional)</span>
            </label>
            <input
              id="agent-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Built auth, landing page & fixed 12 bugs"
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E8E3D9] text-sm font-semibold text-[#57534E] hover:bg-[#FAF8F4]"
            >
              Cancel
            </button>
            <button
              id="submit-agent-tokens-btn"
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Log tokens
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
