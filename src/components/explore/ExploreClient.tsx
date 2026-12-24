"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Cpu, Plus, Search, SlidersHorizontal } from "lucide-react";
import { DreamCard } from "@/components/dreams/DreamCard";
import { DREAM_CATEGORIES, SAMPLE_DREAMS } from "@/lib/dreams";
import type { PublicDreamWithAuthor } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ExploreClientProps {
  initialDreams: PublicDreamWithAuthor[];
  isSignedIn: boolean;
}

type StageFilter = "all" | "active" | "almost" | "achieved";
type SortOption = "recent" | "cheered" | "progress" | "tokens" | "newest";

export function ExploreClient({
  initialDreams,
  isSignedIn,
}: ExploreClientProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [stage, setStage] = useState<StageFilter>("all");
  const [onlyAiFueled, setOnlyAiFueled] = useState(false);
  const [sort, setSort] = useState<SortOption>("recent");

  const usingSamples = initialDreams.length === 0;
  const sourceDreams = usingSamples ? SAMPLE_DREAMS : initialDreams;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = sourceDreams.filter((d) => {
      if (category !== "all") {
        const normalizedCat = (d.category || "life").toLowerCase();
        const mappedCat = normalizedCat === "personal" ? "life" : normalizedCat;
        if (mappedCat !== category) return false;
      }

      if (onlyAiFueled && !(d.agent_summary && d.agent_summary.total_tokens > 0)) {
        return false;
      }

      if (stage === "achieved" && d.status !== "completed" && d.progress_percent < 100) {
        return false;
      }
      if (stage === "almost" && (d.progress_percent < 70 || d.progress_percent >= 100)) {
        return false;
      }
      if (stage === "active" && (d.status === "completed" || d.progress_percent >= 100)) {
        return false;
      }

      if (q) {
        const agentNames = (d.agent_summary?.breakdown || [])
          .map((a) => `${a.agent_key} ${a.agent_name}`)
          .join(" ");
        const hay = [
          d.title,
          d.description || "",
          d.current_note || "",
          d.starting_note || "",
          d.author.username,
          d.author.display_name || "",
          agentNames,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sort === "cheered") {
      sorted.sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
    } else if (sort === "progress") {
      sorted.sort((a, b) => b.progress_percent - a.progress_percent);
    } else if (sort === "tokens") {
      sorted.sort(
        (a, b) =>
          (b.agent_summary?.total_tokens || 0) -
          (a.agent_summary?.total_tokens || 0)
      );
    } else if (sort === "newest") {
      sorted.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.updated_at || b.created_at).getTime() -
          new Date(a.updated_at || a.created_at).getTime()
      );
    }

    return sorted;
  }, [sourceDreams, search, category, stage, onlyAiFueled, sort]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#1C1917]">
            Public Wall of Dreams
          </h1>
          <p className="text-base text-[#57534E] max-w-2xl">
            Discover what people are working toward, where they stand right now,
            and the AI agents fueling their progress.
          </p>
        </div>

        <Link
          href={isSignedIn ? "/dashboard?new=1" : "/login?mode=signup"}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-5 py-3 text-sm font-semibold transition-colors shadow-warm shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add your dream
        </Link>
      </div>

      {/* Notice if showing sample journeys */}
      {usingSamples && (
        <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950">
          <p>
            <strong>Be among the first!</strong> Showing example journeys below
            until the first public dreams are added.
          </p>
          <Link
            href={isSignedIn ? "/dashboard?new=1" : "/login?mode=signup"}
            className="text-xs font-semibold underline underline-offset-4 hover:text-[#0F766E] shrink-0"
          >
            Publish yours now →
          </Link>
        </div>
      )}

      {/* Search + Controls */}
      <div className="bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="explore-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dreams, updates, @handles, or agents (Claude, Gemini, OpenCode)..."
              className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 py-2.5 pl-10 pr-4 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none transition-all"
            />
          </div>

          {/* Stage + Sort */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            <select
              aria-label="Filter by stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as StageFilter)}
              className="rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-semibold text-[#44403C] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="all">All stages</option>
              <option value="active">In progress</option>
              <option value="almost">Almost there (70%+)</option>
              <option value="achieved">Achieved</option>
            </select>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] px-3 py-2.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#78716C]" />
              <select
                aria-label="Sort dreams"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="bg-transparent text-xs font-semibold text-[#44403C] focus:outline-none"
              >
                <option value="recent">Recently updated</option>
                <option value="cheered">Most cheered</option>
                <option value="tokens">Most tokens burned</option>
                <option value="progress">Closest to dream</option>
                <option value="newest">Newest added</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills + AI-Fueled Toggle */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap border",
              category === "all"
                ? "bg-[#1C1917] text-white border-[#1C1917]"
                : "bg-[#FAF8F4] text-[#57534E] border-[#E8E3D9] hover:border-[#C7BFA9]"
            )}
          >
            All categories
          </button>
          <button
            type="button"
            onClick={() => setOnlyAiFueled((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap border",
              onlyAiFueled
                ? "bg-orange-100 text-orange-950 border-orange-300"
                : "bg-[#FAF8F4] text-[#57534E] border-[#E8E3D9] hover:border-orange-300"
            )}
          >
            <Cpu className="w-3.5 h-3.5 text-orange-600" />
            AI-fueled
          </button>
          {DREAM_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap border",
                category === cat.id
                  ? "bg-[#0F766E] text-white border-[#0F766E]"
                  : "bg-[#FAF8F4] text-[#57534E] border-[#E8E3D9] hover:border-[#C7BFA9]"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-[#D6CFC2] py-16 px-6 text-center space-y-3">
          <p className="font-display text-xl font-semibold text-[#1C1917]">
            No dreams match those filters yet
          </p>
          <p className="text-sm text-[#78716C] max-w-md mx-auto">
            Try clearing your search or category filter — or add a dream in this
            category yourself!
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("all");
              setStage("all");
              setOnlyAiFueled(false);
            }}
            className="mt-2 inline-flex items-center rounded-xl border border-[#D6CFC2] bg-[#FAF8F4] hover:bg-[#F3EFE6] px-4 py-2 text-xs font-semibold text-[#1C1917]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dream) => (
            <DreamCard key={dream.id} dream={dream} showAuthor />
          ))}
        </div>
      )}
    </div>
  );
}
