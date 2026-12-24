"use client";

import React, { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShareButtonProps {
  path: string;
  title?: string;
  label?: string;
  className?: string;
}

export function ShareButton({
  path,
  title = "Check out my dream on GetLockedIN",
  label = "Share link",
  className,
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`
        : path;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Fall back to Web Share if clipboard blocked
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // User cancelled share sheet
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border border-[#E8E3D9] bg-white hover:bg-[#F3EFE6] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-all active:scale-[0.98]",
        copied && "border-emerald-300 bg-emerald-50 text-emerald-800",
        className
      )}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          Link copied!
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5 text-[#57534E]" />
          {label}
        </>
      )}
    </button>
  );
}
