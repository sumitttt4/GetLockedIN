"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Cpu,
  Flag,
  ListChecks,
  Share2,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import { Navbar, type NavbarViewer } from "@/components/layout/Navbar";
import { DreamCard } from "@/components/dreams/DreamCard";
import { formatTokens } from "@/lib/agents";
import { sanitizeUsername, SAMPLE_DREAMS } from "@/lib/dreams";
import type { PublicDreamWithAuthor } from "@/lib/types";

interface LandingPageProps {
  featuredDreams: PublicDreamWithAuthor[];
  stats: {
    totalDreams: number;
    achievedDreams: number;
    totalDreamers: number;
    totalUpdates: number;
    totalTokensBurned?: number;
  };
  viewer: NavbarViewer | null;
}

export default function LandingPage({
  featuredDreams,
  stats,
  viewer,
}: LandingPageProps) {
  const router = useRouter();
  const [handle, setHandle] = useState("");

  const hasRealDreams = featuredDreams.length > 0;
  const dreamsToShow = hasRealDreams
    ? featuredDreams.slice(0, 6)
    : SAMPLE_DREAMS;

  function handleClaimSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = sanitizeUsername(handle);
    if (viewer) {
      router.push("/dashboard");
      return;
    }
    if (clean) {
      router.push(`/login?mode=signup&username=${encodeURIComponent(clean)}`);
    } else {
      router.push("/login?mode=signup");
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917]">
      <Navbar viewer={viewer} />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="paper-texture border-b border-[#E8E3D9] pt-16 pb-20 sm:pt-24 sm:pb-28 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="space-y-5">
              <h1 className="font-display text-4xl sm:text-6xl md:text-[64px] font-semibold tracking-tight leading-[1.08] text-[#1C1917]">
                Write down your dream.
                <br />
                Show where you are now.
              </h1>
              <p className="text-lg sm:text-xl text-[#57534E] max-w-2xl mx-auto leading-relaxed">
                A simple, free public page for the goals that actually matter to
                you — from day zero to the moment you get there.
              </p>
            </div>

            {/* Claim Handle / Get Started Bar */}
            <div className="max-w-xl mx-auto space-y-4">
              {viewer ? (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link
                    href="/dashboard"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-7 py-3.5 text-sm font-semibold transition-colors shadow-warm"
                  >
                    Open my dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href={`/u/${viewer.username}`}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6CFC2] bg-white hover:bg-[#F3EFE6] text-[#1C1917] px-6 py-3.5 text-sm font-semibold transition-colors"
                  >
                    View /u/{viewer.username}
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={handleClaimSubmit}
                  className="flex flex-col sm:flex-row items-stretch gap-2.5 bg-white p-2 rounded-2xl border border-[#DFD8CB] shadow-warm-lg"
                >
                  <div className="flex items-center flex-1 px-3 py-2 rounded-xl bg-[#FAF8F4] sm:bg-transparent">
                    <span className="text-sm font-mono text-[#78716C] select-none shrink-0">
                      getlockedin.live/u/
                    </span>
                    <input
                      id="hero-handle-input"
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(sanitizeUsername(e.target.value))}
                      placeholder="yourname"
                      aria-label="Claim your public handle"
                      className="w-full bg-transparent text-sm font-mono font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
                    />
                  </div>
                  <button
                    id="hero-start-btn"
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-6 py-3 text-sm font-semibold transition-colors shrink-0"
                  >
                    Start for free
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#78716C]">
                <span>100% free &amp; public</span>
                <span aria-hidden="true">·</span>
                <span>Takes 60 seconds</span>
                <span aria-hidden="true">·</span>
                <Link
                  href="/explore"
                  className="font-semibold text-[#0F766E] hover:underline underline-offset-4"
                >
                  Browse public dreams →
                </Link>
              </div>
            </div>

            {/* Honest Live Stats Strip (only show real numbers when DB has entries) */}
            {stats.totalDreams > 0 && (
              <div className="pt-4 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-sm text-[#57534E]">
                <div>
                  <span className="font-mono font-semibold text-[#1C1917] mr-1.5">
                    {stats.totalDreams}
                  </span>
                  public {stats.totalDreams === 1 ? "dream" : "dreams"}
                </div>
                <div>
                  <span className="font-mono font-semibold text-[#1C1917] mr-1.5">
                    {stats.totalUpdates}
                  </span>
                  progress {stats.totalUpdates === 1 ? "update" : "updates"}
                </div>
                {stats.achievedDreams > 0 && (
                  <div>
                    <span className="font-mono font-semibold text-emerald-700 mr-1.5">
                      {stats.achievedDreams}
                    </span>
                    achieved
                  </div>
                )}
                {(stats.totalTokensBurned || 0) > 0 && (
                  <div>
                    <span className="font-mono font-semibold text-orange-800 mr-1.5">
                      {formatTokens(stats.totalTokensBurned)}
                    </span>
                    AI tokens burned
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* PUBLIC DREAMS WALL PREVIEW */}
        <section className="py-16 sm:py-24 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1917]">
                  {hasRealDreams
                    ? "Dreams in motion right now"
                    : "See what a public dream looks like"}
                </h2>
                <p className="text-base text-[#57534E] max-w-xl">
                  {hasRealDreams
                    ? "Real people sharing what they're working toward and exactly where they stand today."
                    : "Example journeys below — add your own dream in 60 seconds to be featured on the live public wall."}
                </p>
              </div>

              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:text-[#115E59] transition-colors shrink-0"
              >
                Explore all public dreams
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {dreamsToShow.map((dream) => (
                <DreamCard key={dream.id} dream={dream} showAuthor />
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section
          id="how-it-works"
          className="py-16 sm:py-24 px-4 sm:px-6 bg-white border-y border-[#E8E3D9] scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto space-y-14">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1917]">
                Three simple steps, end to end
              </h2>
              <p className="text-base text-[#57534E]">
                No noisy dashboards or complicated templates. Just your dream,
                where you started, and where you are today.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#F3EFE6] border border-[#E8E3D9] flex items-center justify-center text-[#0F766E]">
                  <Flag className="w-5 h-5" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                    1. Add your dream
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Write down what you want to achieve and where you&apos;re
                    starting from — whether it&apos;s saving for a home, running
                    a marathon, landing a role, or growing a side project.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#F3EFE6] border border-[#E8E3D9] flex items-center justify-center text-[#0F766E]">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                    2. Post quick progress updates
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Take 10 seconds to update your number, check off a
                    milestone, or log the AI tokens burned on Claude, Gemini,
                    ChatGPT, or OpenCode along the way.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#F3EFE6] border border-[#E8E3D9] flex items-center justify-center text-[#0F766E]">
                  <Share2 className="w-5 h-5" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                    3. Share one public link
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Drop your clean <span className="font-mono text-xs">/u/handle</span>{" "}
                    link in your bio or send it to friends so anyone can see
                    your progress at a glance and cheer you on.
                  </p>
                </div>
              </div>
            </div>

            {/* Flexible tracking strip */}
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#E8E3D9] p-6 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-4 space-y-2">
                  <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                    Track any kind of dream, your way
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Pick the progress style that fits your goal — plus optional
                    AI token tracking and Stripe revenue sync for builders.
                  </p>
                </div>

                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-white rounded-xl border border-[#E8E3D9] p-4 space-y-2">
                    <TrendingUp className="w-4 h-4 text-[#0F766E]" />
                    <div className="text-sm font-semibold text-[#1C1917]">
                      By Number
                    </div>
                    <p className="text-xs text-[#78716C]">
                      ₹, $, km, books, users — track exact numbers toward your
                      target.
                    </p>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E8E3D9] p-4 space-y-2">
                    <ListChecks className="w-4 h-4 text-[#0F766E]" />
                    <div className="text-sm font-semibold text-[#1C1917]">
                      By Milestones
                    </div>
                    <p className="text-xs text-[#78716C]">
                      Break big dreams into concrete steps and check each one
                      off.
                    </p>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E8E3D9] p-4 space-y-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#0F766E]" />
                    <div className="text-sm font-semibold text-[#1C1917]">
                      By Progress %
                    </div>
                    <p className="text-xs text-[#78716C]">
                      Slide from 0% to 100% with short notes whenever something
                      shifts.
                    </p>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E8E3D9] p-4 space-y-2">
                    <Cpu className="w-4 h-4 text-[#D97745]" />
                    <div className="text-sm font-semibold text-[#1C1917]">
                      AI Fuel &amp; Tokens
                    </div>
                    <p className="text-xs text-[#78716C]">
                      Show tokens burned on Claude, Gemini, ChatGPT, OpenCode
                      &amp; CLI sync.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="py-20 sm:py-28 px-4 sm:px-6">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#0F766E]">
              <CheckCircle2 className="w-4 h-4" />
              Free forever for public dreamboards
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#1C1917]">
              Put your dream out into the world today.
            </h2>
            <p className="text-base sm:text-lg text-[#57534E] max-w-xl mx-auto">
              Future you will be glad you documented day one — and where you
              were every step of the way.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href={viewer ? "/dashboard" : "/login?mode=signup"}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-7 py-3.5 text-sm font-semibold transition-colors shadow-warm"
              >
                {viewer ? "Go to my dashboard" : "Add your first dream"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/explore"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6CFC2] bg-white hover:bg-[#F3EFE6] text-[#1C1917] px-6 py-3.5 text-sm font-semibold transition-colors"
              >
                Explore public dreams
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#E8E3D9] bg-white py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#78716C]">
          <Link href="/" className="inline-flex items-center gap-2 text-[#1C1917] font-display font-semibold">
            <Compass className="w-4 h-4 text-[#0F766E]" />
            GetLockedIN
          </Link>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <Link href="/explore" className="hover:text-[#1C1917]">
              Explore
            </Link>
            <Link href="/privacy" className="hover:text-[#1C1917]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#1C1917]">
              Terms
            </Link>
            <span>© {new Date().getFullYear()} GetLockedIN</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
