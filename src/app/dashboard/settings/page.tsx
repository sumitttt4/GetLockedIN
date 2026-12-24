"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  CreditCard,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Terminal,
  Trash2,
  Unlink,
  User,
} from "lucide-react";
import {
  connectStripe,
  disconnectStripe,
  getDreams,
  getProfile,
  getStripeData,
  syncStripeToDream,
  updateProfile,
} from "@/app/dashboard/actions";
import {
  createAgentSyncToken,
  getAgentSyncTokens,
  revokeAgentSyncToken,
} from "@/app/dashboard/agent-actions";
import { formatRelativeTime, sanitizeUsername } from "@/lib/dreams";
import type {
  AgentSyncTokenMeta,
  Dream,
  Profile,
  StripeSummary,
} from "@/lib/types";
import { cn } from "@/lib/utils";

function SettingsContent() {
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get("tab") === "integrations" ? "integrations" : "profile";

  const [tab, setTab] = useState<"profile" | "integrations">(initialTab);
  const [isLoading, setIsLoading] = useState(true);

  // Profile State
  const [profile, setProfile] = useState<Profile | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // CLI Agent Sync State
  const [syncTokens, setSyncTokens] = useState<AgentSyncTokenMeta[]>([]);
  const [tokenLabel, setTokenLabel] = useState("My Laptop / CLI");
  const [creatingToken, setCreatingToken] = useState(false);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [allDreams, setAllDreams] = useState<Dream[]>([]);
  const [snippetDreamId, setSnippetDreamId] = useState<string>("");

  // Stripe State
  const [stripeData, setStripeData] = useState<StripeSummary | null>(null);
  const [stripeConnecting, setStripeConnecting] = useState(false);
  const [stripeMsg, setStripeMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [metricDreams, setMetricDreams] = useState<Dream[]>([]);
  const [selectedDreamId, setSelectedDreamId] = useState<string>("");
  const [syncingDream, setSyncingDream] = useState(false);

  useEffect(() => {
    Promise.all([
      getProfile(),
      getStripeData(),
      getDreams(),
      getAgentSyncTokens(),
    ]).then(([p, s, d, tokens]) => {
      if (p) {
        setProfile(p);
        setUsername(p.username || "");
        setDisplayName(p.display_name || "");
        setBio(p.bio || "");
        setLocation(p.location || "");
        setWebsite(p.website || "");
        setIsPublic(p.is_public !== false);
      }
      setStripeData(s);
      setAllDreams(d);
      const numeric = d.filter((item) => item.tracking_type === "metric");
      setMetricDreams(numeric);
      if (numeric[0]) setSelectedDreamId(numeric[0].id);
      setSyncTokens(tokens);
      setIsLoading(false);
    });
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);

    const res = await updateProfile({
      username,
      display_name: displayName,
      bio,
      location,
      website,
      is_public: isPublic,
    });

    if (res?.error) {
      setProfileMsg({ type: "error", text: res.error });
    } else if (res?.success) {
      setProfileMsg({ type: "success", text: res.success });
      if (res.username) {
        setUsername(res.username);
        setProfile((prev) =>
          prev ? { ...prev, username: res.username! } : prev
        );
      }
    }
    setProfileSaving(false);
  }

  async function handleCreateSyncToken(e: React.FormEvent) {
    e.preventDefault();
    setCreatingToken(true);
    setSyncMsg(null);
    const res = await createAgentSyncToken(tokenLabel);
    if (res?.error) {
      setSyncMsg({ type: "error", text: res.error });
    } else if (res?.rawToken && res?.tokenMeta) {
      setNewlyCreatedToken(res.rawToken);
      setSyncTokens((prev) => [res.tokenMeta!, ...prev]);
      setSyncMsg({ type: "success", text: res.success || "Sync key created!" });
    }
    setCreatingToken(false);
  }

  async function handleRevokeToken(id: string) {
    setSyncMsg(null);
    const res = await revokeAgentSyncToken(id);
    if (res?.error) {
      setSyncMsg({ type: "error", text: res.error });
    } else {
      setSyncTokens((prev) => prev.filter((t) => t.id !== id));
      setSyncMsg({ type: "success", text: "Sync key revoked." });
    }
  }

  async function copyText(text: string, which: "key" | "curl") {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "key") {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2000);
      } else {
        setCopiedCurl(true);
        setTimeout(() => setCopiedCurl(false), 2000);
      }
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleConnectStripe(formData: FormData) {
    setStripeConnecting(true);
    setStripeMsg(null);
    const res = await connectStripe(formData);
    if (res?.error) {
      setStripeMsg({ type: "error", text: res.error });
    } else if (res?.success) {
      setStripeMsg({ type: "success", text: res.success });
      const refreshed = await getStripeData();
      setStripeData(refreshed);
    }
    setStripeConnecting(false);
  }

  async function handleDisconnectStripe() {
    setStripeConnecting(true);
    setStripeMsg(null);
    const res = await disconnectStripe();
    if (res?.success) {
      setStripeData(null);
      setStripeMsg({ type: "success", text: res.success });
    }
    setStripeConnecting(false);
  }

  async function handleSyncToDream() {
    if (!selectedDreamId) return;
    setSyncingDream(true);
    setStripeMsg(null);
    const res = await syncStripeToDream(selectedDreamId);
    if (res?.error) {
      setStripeMsg({ type: "error", text: res.error });
    } else {
      setStripeMsg({
        type: "success",
        text: "Synced live Stripe balance and posted a progress update to your dream!",
      });
    }
    setSyncingDream(false);
  }

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://getlockedin.live";

  const displayToken = newlyCreatedToken || "glk_YOUR_SYNC_KEY";
  const curlPayloadObj: Record<string, any> = {
    agent: "claude",
    tokens: "1.5M",
    cost_usd: 4.2,
    model: "claude-sonnet-4",
    note: "Shipped feature from Claude Code / OpenCode",
  };
  if (snippetDreamId) {
    curlPayloadObj.goal_id = snippetDreamId;
  }

  const curlSnippet = `curl -X POST ${origin}/api/agent-usage \\
  -H "Authorization: Bearer ${displayToken}" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(curlPayloadObj)}'`;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1917]">
            Profile &amp; Settings
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Control your public dreamboard, AI agent CLI sync keys, and optional
            Stripe connect.
          </p>
        </div>
        {profile?.username && (
          <Link
            href={`/u/${profile.username}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E3D9] bg-white hover:bg-[#F3EFE6] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors shrink-0"
          >
            View /u/{profile.username}
            <ExternalLink className="w-3.5 h-3.5 text-[#57534E]" />
          </Link>
        )}
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#F3EFE6] text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("profile")}
          className={cn(
            "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg transition-all",
            tab === "profile"
              ? "bg-white text-[#1C1917] shadow-sm"
              : "text-[#78716C] hover:text-[#1C1917]"
          )}
        >
          <User className="w-3.5 h-3.5" />
          Public Profile
        </button>
        <button
          type="button"
          onClick={() => setTab("integrations")}
          className={cn(
            "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg transition-all",
            tab === "integrations"
              ? "bg-white text-[#1C1917] shadow-sm"
              : "text-[#78716C] hover:text-[#1C1917]"
          )}
        >
          <Cpu className="w-3.5 h-3.5" />
          AI Sync &amp; Stripe
        </button>
      </div>

      {/* TAB 1: PUBLIC PROFILE */}
      {tab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-[#E8E3D9] shadow-warm p-6 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Display name
              </label>
              <input
                id="settings-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-username"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Public handle
              </label>
              <div className="flex items-center rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus-within:bg-white focus-within:border-[#0F766E] overflow-hidden">
                <span className="pl-3.5 pr-1 text-xs font-mono text-[#78716C]">
                  /u/
                </span>
                <input
                  id="settings-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                  placeholder="yourhandle"
                  className="w-full bg-transparent py-2.5 pr-3.5 text-sm font-mono text-[#1C1917] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-bio"
              className="block text-xs font-semibold text-[#44403C]"
            >
              Short bio
            </label>
            <textarea
              id="settings-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A sentence about who you are and what you're chasing this year..."
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-location"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Location{" "}
                <span className="font-normal text-[#A8A29E]">(optional)</span>
              </label>
              <input
                id="settings-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Bengaluru, India"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-website"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Website / Social link{" "}
                <span className="font-normal text-[#A8A29E]">(optional)</span>
              </label>
              <input
                id="settings-website"
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://x.com/yourhandle"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none"
              />
            </div>
          </div>

          {/* Public Visibility Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-4">
            <div className="flex items-start gap-3">
              {isPublic ? (
                <Globe className="w-4 h-4 text-[#0F766E] mt-0.5" />
              ) : (
                <Lock className="w-4 h-4 text-[#78716C] mt-0.5" />
              )}
              <div>
                <div className="text-sm font-semibold text-[#1C1917]">
                  Public dreamboard
                </div>
                <p className="text-xs text-[#78716C]">
                  {isPublic
                    ? `Anyone with /u/${username || "you"} can view your public dreams, updates, and AI fuel.`
                    : "Your profile and dreams are hidden from Explore and visitors."}
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Make profile public"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="w-5 h-5 accent-[#0F766E] cursor-pointer shrink-0"
            />
          </div>

          {profileMsg && (
            <div
              className={cn(
                "p-3.5 rounded-xl text-xs font-medium border",
                profileMsg.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              )}
            >
              {profileMsg.text}
            </div>
          )}

          <div className="flex justify-end">
            <button
              id="settings-save-profile-btn"
              type="submit"
              disabled={profileSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-6 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {profileSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save profile
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: AI AGENT CLI SYNC & OPTIONAL STRIPE */}
      {tab === "integrations" && (
        <div className="space-y-6">
          {/* CARD 1: AI AGENT CLI / WEBHOOK SYNC */}
          <div className="bg-white rounded-3xl border border-[#E8E3D9] shadow-warm p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full">
                <Terminal className="w-3.5 h-3.5" />
                Claude Code · OpenCode · Gemini CLI · Codex · Scripts
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#1C1917] pt-1">
                AI Agent CLI Sync Key
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed">
                Push token usage straight from your terminal, hooks, or local
                agent scripts into your public GetLockedIN dreamboard via{" "}
                <code className="font-mono text-xs bg-[#F3EFE6] px-1.5 py-0.5 rounded">
                  POST /api/agent-usage
                </code>
                .
              </p>
            </div>

            {/* Generate Key Form */}
            <form
              onSubmit={handleCreateSyncToken}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={tokenLabel}
                onChange={(e) => setTokenLabel(e.target.value)}
                placeholder="Key label (e.g. MacBook Claude Code)"
                className="flex-1 rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none"
              />
              <button
                type="submit"
                disabled={creatingToken}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-4 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 shrink-0"
              >
                {creatingToken ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Generate sync key
              </button>
            </form>

            {/* One-Time Newly Generated Key Display */}
            {newlyCreatedToken && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Copy your new sync key now — it won&apos;t be shown in full
                  again:
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white border border-emerald-200 rounded-xl px-3 py-2 font-mono text-xs text-[#1C1917] overflow-x-auto">
                    {newlyCreatedToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(newlyCreatedToken, "key")}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0F766E] text-white px-3 py-2 text-xs font-semibold shrink-0"
                  >
                    {copiedKey ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Existing Active Keys */}
            {syncTokens.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#57534E]">
                  Active sync keys
                </div>
                {syncTokens.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1C1917] truncate">
                        {t.label}
                      </div>
                      <div className="font-mono text-[11px] text-[#78716C]">
                        {t.token_prefix} ·{" "}
                        {t.last_used_at
                          ? `Last used ${formatRelativeTime(t.last_used_at)}`
                          : "Never used yet"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeToken(t.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-rose-700 hover:bg-rose-50 font-semibold shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}

            {syncMsg && (
              <div
                className={cn(
                  "p-3.5 rounded-xl text-xs font-medium border",
                  syncMsg.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                )}
              >
                {syncMsg.text}
              </div>
            )}

            {/* Copyable CLI Snippet */}
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1C1917]">
                  Quick push snippet (works in any shell, Claude Code hook, or
                  OpenCode script)
                </span>
                <button
                  type="button"
                  onClick={() => copyText(curlSnippet, "curl")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline shrink-0"
                >
                  {copiedCurl ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied command
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy curl
                    </>
                  )}
                </button>
              </div>

              {allDreams.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#78716C] shrink-0">Target dream:</span>
                  <select
                    value={snippetDreamId}
                    onChange={(e) => setSnippetDreamId(e.target.value)}
                    className="flex-1 rounded-lg border border-[#E8E3D9] bg-white px-2.5 py-1.5 text-xs text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="">Profile-wide (no goal_id)</option>
                    {allDreams.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <pre className="bg-[#1C1917] text-[#FAF8F4] rounded-xl p-3.5 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {curlSnippet}
              </pre>
              <p className="text-[11px] text-[#78716C]">
                Supports <code className="font-mono">agent</code> values:{" "}
                <code className="font-mono">
                  claude, gemini, chatgpt, opencode, cursor, antigravity,
                  windsurf, copilot, deepseek
                </code>{" "}
                or any custom name, plus <code className="font-mono">tokens</code>{" "}
                shorthand (<code className="font-mono">&quot;1.5M&quot;</code>) or{" "}
                <code className="font-mono">input_tokens</code> +{" "}
                <code className="font-mono">output_tokens</code>.
              </p>
            </div>
          </div>

          {/* CARD 2: OPTIONAL STRIPE REVENUE CONNECT */}
          <div className="bg-white rounded-3xl border border-[#E8E3D9] shadow-warm p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-3 py-1 rounded-full">
                <CreditCard className="w-3.5 h-3.5" />
                Optional · For startup &amp; revenue dreams
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#1C1917] pt-1">
                Connect Stripe Revenue
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed">
                Link a <strong>read-only Stripe Restricted Key</strong> so you
                can pull your real Stripe balance into a startup revenue dream
                in one click.
              </p>
            </div>

            {stripeData?.isConnected ? (
              <div className="space-y-5">
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Stripe connected
                    </div>
                    <div className="font-mono text-3xl font-bold text-[#1C1917]">
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: stripeData.currency || "USD",
                      }).format(stripeData.balance)}
                    </div>
                    <p className="text-xs text-emerald-800/80">
                      Current available + pending Stripe balance
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={stripeConnecting}
                    onClick={handleDisconnectStripe}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 px-3.5 py-2 text-xs font-semibold transition-colors shrink-0"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Disconnect
                  </button>
                </div>

                <div className="rounded-2xl bg-[#FAF8F4] border border-[#EFEAE0] p-5 space-y-3">
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Sync balance to a dream
                  </div>
                  {metricDreams.length === 0 ? (
                    <p className="text-xs text-[#78716C]">
                      Add a number-tracked dream first in your dashboard, then
                      come back here to sync your Stripe revenue directly into
                      it.
                    </p>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <select
                        value={selectedDreamId}
                        onChange={(e) => setSelectedDreamId(e.target.value)}
                        className="flex-1 rounded-xl border border-[#E8E3D9] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#0F766E]"
                      >
                        {metricDreams.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={syncingDream}
                        onClick={handleSyncToDream}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white px-4 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 shrink-0"
                      >
                        <RefreshCw
                          className={cn(
                            "w-3.5 h-3.5",
                            syncingDream && "animate-spin"
                          )}
                        />
                        Sync now
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <form action={handleConnectStripe} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="stripe-key-input"
                    className="block text-xs font-semibold text-[#44403C]"
                  >
                    Stripe Restricted Key (recommended:{" "}
                    <code className="font-mono text-[#0F766E]">
                      rk_live_...
                    </code>
                    )
                  </label>
                  <input
                    id="stripe-key-input"
                    name="api_key"
                    type="password"
                    required
                    placeholder="rk_live_..."
                    className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] px-3.5 py-2.5 font-mono text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
                  />
                </div>

                <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] p-3.5 flex items-start gap-2.5 text-xs text-[#57534E] leading-relaxed">
                  <Shield className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span>
                    Create a <strong>Restricted API Key</strong> in your Stripe
                    Dashboard with only <strong>Balance: Read</strong>{" "}
                    permission. Stored under row-level security restricted
                    strictly to your account.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={stripeConnecting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {stripeConnecting && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  Connect Stripe
                </button>
              </form>
            )}

            {stripeMsg && (
              <div
                className={cn(
                  "p-3.5 rounded-xl text-xs font-medium border",
                  stripeMsg.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                )}
              >
                {stripeMsg.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
