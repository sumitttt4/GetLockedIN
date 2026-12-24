"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";

export function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    const hasConsented = localStorage.getItem("cookie_consent");
    if (!hasConsented) {
      setShowBanner(true);
    }
  }, []);

  const acceptCookies = () => {
    localStorage.setItem("cookie_consent", "true");
    setShowBanner(false);
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 pointer-events-none">
      <div className="max-w-xl mx-auto pointer-events-auto bg-white/95 backdrop-blur-md border border-[#E8E3D9] rounded-2xl shadow-warm-lg px-4 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#57534E] leading-relaxed">
          <Cookie className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
          <span>
            We use essential cookies to keep you signed in and improve
            GetLockedIN.{" "}
            <Link
              href="/privacy"
              className="underline font-medium text-[#1C1917] hover:text-[#0F766E]"
            >
              Privacy Policy
            </Link>
          </span>
        </div>
        <button
          type="button"
          onClick={acceptCookies}
          className="w-full sm:w-auto rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-4 py-2 text-xs font-semibold transition-colors shrink-0"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
