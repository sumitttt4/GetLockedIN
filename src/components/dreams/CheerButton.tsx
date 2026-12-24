"use client";

import React, { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Flame } from "lucide-react";
import { toggleCheerDream } from "@/app/dashboard/actions";
import { cn } from "@/lib/utils";

interface CheerButtonProps {
  goalId: string;
  initialCount: number;
  initialLiked?: boolean;
  isSample?: boolean;
  size?: "sm" | "md";
}

export function CheerButton({
  goalId,
  initialCount,
  initialLiked = false,
  isSample = false,
  size = "sm",
}: CheerButtonProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (isSample) {
      // Sample dream card — let visitor experience the feel locally
      setLiked((prev) => {
        setCount((c) => (prev ? Math.max(0, c - 1) : c + 1));
        return !prev;
      });
      return;
    }

    const nextLiked = !liked;
    setLiked(nextLiked);
    setCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));

    startTransition(async () => {
      const res = await toggleCheerDream(goalId);
      if (res?.requiresAuth) {
        // Revert optimistic update and nudge to sign in
        setLiked(!nextLiked);
        setCount((c) => (nextLiked ? Math.max(0, c - 1) : c + 1));
        router.push(`/login?next=${encodeURIComponent(pathname || "/explore")}`);
        return;
      }
      if (res?.error) {
        setLiked(!nextLiked);
        setCount((c) => (nextLiked ? Math.max(0, c - 1) : c + 1));
        return;
      }
      if (typeof res?.count === "number") {
        setCount(res.count);
        setLiked(Boolean(res.liked));
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      title={liked ? "Remove cheer" : "Cheer this dream on"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium transition-all active:scale-95",
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
        liked
          ? "bg-amber-50 border-amber-300 text-amber-800"
          : "bg-[#FAF8F4] border-[#E8E3D9] text-[#57534E] hover:border-amber-300 hover:bg-amber-50/50 hover:text-amber-800"
      )}
    >
      <Flame
        className={cn(
          size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4",
          liked ? "fill-amber-500 text-amber-600" : "text-[#78716C]"
        )}
      />
      <span className="tabular-nums font-mono">{count}</span>
    </button>
  );
}
