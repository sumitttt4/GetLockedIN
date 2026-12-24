import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  MapPin,
  Settings,
  Target,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { DreamCard } from "@/components/dreams/DreamCard";
import { ShareButton } from "@/components/dreams/ShareButton";
import { AgentFuelCard } from "@/components/dreams/AgentFuelCard";
import { ConsistencyGrid } from "@/components/dashboard/ConsistencyGrid";
import { getPublicProfileByUsername } from "@/lib/public-data";
import { formatTokens } from "@/lib/agents";
import {
  formatRelativeTime,
  formatShortDate,
  getAvatarUrl,
} from "@/lib/dreams";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const data = await getPublicProfileByUsername(username);
  if (!data) {
    return {
      title: `@${username} — Public Dreamboard`,
      description: `Check out @${username}'s dreams and where they are right now on GetLockedIN.`,
    };
  }

  const name = data.profile.display_name || `@${data.profile.username}`;
  const count = data.dreams.length;
  return {
    title: `${name} (@${data.profile.username})`,
    description:
      data.profile.bio ||
      `Follow ${name}'s ${count} public ${count === 1 ? "dream" : "dreams"} and live progress updates on GetLockedIN.`,
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const supabase = await createClient();

  const [profileData, authRes] = await Promise.all([
    getPublicProfileByUsername(username),
    supabase.auth.getUser(),
  ]);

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

  // Friendly fallback when handle doesn't exist or is set to private
  if (!profileData) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8F4]">
        <Navbar viewer={viewer} />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#F3EFE6] text-[#0F766E] flex items-center justify-center mx-auto">
              <Compass className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
                @{username} isn&apos;t public yet
              </h1>
              <p className="text-sm text-[#57534E] leading-relaxed">
                This dreamboard might be private, or the handle hasn&apos;t been
                claimed yet.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-2">
              <Link
                href={`/login?mode=signup&username=${encodeURIComponent(username)}`}
                className="w-full rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white py-2.5 px-4 text-sm font-semibold transition-colors truncate"
              >
                Claim @{username}
              </Link>
              <Link
                href="/explore"
                className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] py-2.5 px-4 text-sm font-semibold transition-colors"
              >
                Explore public dreams
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { profile, dreams, recentUpdates, activity, agentUsage, isOwner } =
    profileData;
  const totalDreams = dreams.length;
  const achievedCount = dreams.filter(
    (d) => d.status === "completed" || d.progress_percent >= 100
  ).length;
  const avgProgress =
    totalDreams > 0
      ? Math.round(
          dreams.reduce((acc, d) => acc + d.progress_percent, 0) / totalDreams
        )
      : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917]">
      <Navbar viewer={viewer} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Top Breadcrumb + Owner Bar */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Explore dreams
          </Link>

          <div className="flex items-center gap-2.5">
            {isOwner && (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                Manage my dreams
              </Link>
            )}
            <ShareButton
              path={`/u/${profile.username}`}
              title={`${profile.display_name || profile.username}'s dreams on GetLockedIN`}
              label="Copy profile link"
            />
          </div>
        </div>

        {/* Profile Header Card */}
        <section className="bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <img
                src={getAvatarUrl(profile.username, profile.avatar_url)}
                alt={profile.display_name || profile.username}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border border-[#E8E3D9] bg-[#F3EFE6] object-cover shrink-0"
              />
              <div className="space-y-2">
                <div>
                  <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#1C1917]">
                    {profile.display_name || profile.username}
                  </h1>
                  <p className="font-mono text-sm text-[#78716C]">
                    @{profile.username}
                  </p>
                </div>

                {profile.bio && (
                  <p className="text-sm sm:text-base text-[#44403C] max-w-xl leading-relaxed">
                    {profile.bio}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#78716C] pt-1">
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {profile.location}
                    </span>
                  )}
                  {profile.website && (
                    <a
                      href={profile.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {profile.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {profile.created_at && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Joined {formatShortDate(profile.created_at)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Key Stats */}
            <div
              className={
                agentUsage.summary.total_tokens > 0
                  ? "grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0"
                  : "grid grid-cols-3 gap-3 shrink-0"
              }
            >
              <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-3 text-center">
                <div className="font-mono text-xl sm:text-2xl font-bold text-[#1C1917]">
                  {totalDreams}
                </div>
                <div className="text-[11px] font-medium text-[#78716C]">
                  {totalDreams === 1 ? "Dream" : "Dreams"}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] px-4 py-3 text-center">
                <div className="font-mono text-xl sm:text-2xl font-bold text-[#0F766E]">
                  {avgProgress}%
                </div>
                <div className="text-[11px] font-medium text-[#78716C]">
                  Avg progress
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-4 py-3 text-center">
                <div className="font-mono text-xl sm:text-2xl font-bold text-emerald-700">
                  {achievedCount}
                </div>
                <div className="text-[11px] font-medium text-emerald-800">
                  Achieved
                </div>
              </div>
              {agentUsage.summary.total_tokens > 0 && (
                <div className="rounded-xl bg-orange-50/70 border border-orange-200/70 px-4 py-3 text-center">
                  <div className="font-mono text-xl sm:text-2xl font-bold text-orange-950">
                    {formatTokens(agentUsage.summary.total_tokens)}
                  </div>
                  <div className="text-[11px] font-medium text-orange-900">
                    AI tokens
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Dreams Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917] flex items-center gap-2">
              <Target className="w-5 h-5 text-[#0F766E]" />
              {profile.display_name || profile.username}&apos;s Dreams
            </h2>
            {isOwner && (
              <Link
                href="/dashboard?new=1"
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                + Add another dream
              </Link>
            )}
          </div>

          {dreams.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-[#D6CFC2] p-12 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#1C1917]">
                No public dreams added yet
              </p>
              <p className="text-sm text-[#78716C]">
                {isOwner
                  ? "Add your first dream in your dashboard so anyone visiting this link can see what you're working toward."
                  : `@${profile.username} hasn't shared a public dream yet — check back soon!`}
              </p>
              {isOwner && (
                <Link
                  href="/dashboard?new=1"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] text-white px-5 py-2.5 text-sm font-semibold mt-2"
                >
                  Add your first dream
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {dreams.map((dream) => (
                <DreamCard key={dream.id} dream={dream} showAuthor={false} />
              ))}
            </div>
          )}
        </section>

        {/* AI Fuel, Activity & Recent Updates */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-6">
            {agentUsage.summary.total_tokens > 0 && (
              <AgentFuelCard
                title="AI Fuel & Tokens Burned"
                subtitle={`Agents used by @${profile.username}`}
                summary={agentUsage.summary}
                logs={agentUsage.logs}
                compact
              />
            )}
            <ConsistencyGrid
              logs={activity.logs}
              streak={activity.streak}
              compact
            />
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                Recent journey updates
              </h2>
              <p className="text-xs text-[#78716C] mt-0.5">
                Timestamped check-ins showing real progress over time.
              </p>
            </div>

            {recentUpdates.length === 0 ? (
              <p className="text-sm text-[#78716C] py-6 text-center bg-[#FAF8F4] rounded-xl border border-dashed border-[#E8E3D9]">
                No progress updates logged yet.
              </p>
            ) : (
              <div className="space-y-4">
                {recentUpdates.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Link
                        href={`/u/${profile.username}/${u.goal_id}`}
                        className="text-xs font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-1"
                      >
                        {u.dream_title}
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                      <div className="flex items-center gap-2">
                        {u.progress_after !== u.progress_before && (
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                            {u.progress_before}% → {u.progress_after}%
                          </span>
                        )}
                        <span className="text-[11px] text-[#78716C]">
                          {formatRelativeTime(u.created_at)}
                        </span>
                      </div>
                    </div>

                    {u.milestone_completed && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Completed: {u.milestone_completed}
                      </div>
                    )}

                    <p className="text-sm text-[#44403C] leading-relaxed">
                      {u.note}
                    </p>

                    {u.proof_url && (
                      <a
                        href={u.proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                      >
                        View proof
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
