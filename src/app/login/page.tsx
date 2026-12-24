"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Github,
  KeyRound,
  Loader2,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import {
  loginWithMagicLink,
  loginWithOAuth,
  signInWithPassword,
  signUpWithPassword,
} from "./actions";
import { sanitizeUsername } from "@/lib/dreams";
import { cn } from "@/lib/utils";

type AuthTab = "signup" | "signin" | "magic";

function LoginFormContent() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const claimedHandle = sanitizeUsername(searchParams.get("username") || "");
  const nextPath = searchParams.get("next") || "/dashboard";
  const urlError = searchParams.get("error");

  const [tab, setTab] = useState<AuthTab>(
    claimedHandle ? "signup" : initialMode
  );
  const [username, setUsername] = useState(claimedHandle);
  const [isLoading, setIsLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(
    null
  );
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(
    urlError
      ? {
          type: "error",
          text: "Your sign-in link expired or could not be verified. Please try again.",
        }
      : null
  );

  async function handleSubmit(formData: FormData) {
    setIsLoading(true);
    setMessage(null);

    try {
      let result: { error?: string; success?: string } | undefined;
      if (tab === "signup") {
        result = await signUpWithPassword(formData);
      } else if (tab === "signin") {
        result = await signInWithPassword(formData);
      } else {
        result = await loginWithMagicLink(formData);
      }

      if (result?.error) {
        setMessage({ type: "error", text: result.error });
      } else if (result?.success) {
        setMessage({ type: "success", text: result.success });
      }
    } catch (err: any) {
      // Next.js redirect throws a NEXT_REDIRECT error — ignore it
      if (err?.digest?.startsWith?.("NEXT_REDIRECT")) {
        throw err;
      }
      setMessage({
        type: "error",
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github") {
    setOauthLoading(provider);
    setMessage(null);
    try {
      const result = await loginWithOAuth(provider, username, nextPath);
      if (result?.error) {
        setMessage({ type: "error", text: result.error });
      }
    } catch (err: any) {
      if (err?.digest?.startsWith?.("NEXT_REDIRECT")) {
        throw err;
      }
      setMessage({
        type: "error",
        text: "Could not start sign-in. Try email & password instead.",
      });
    } finally {
      setOauthLoading(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] flex flex-col justify-between px-4 py-8">
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 group"
        >
          <span className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shadow-sm group-hover:bg-[#0D9488] transition-colors">
            <Compass className="w-5 h-5" />
          </span>
          <span className="font-display font-bold text-xl tracking-tight text-[#1C1917]">
            GetLockedIN
          </span>
        </Link>

        <Link
          href="/explore"
          className="text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
        >
          Explore public dreams →
        </Link>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md mx-auto my-8">
        <div className="text-center mb-7 space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1917]">
            {tab === "signup"
              ? "Start your public dreamboard"
              : tab === "magic"
              ? "Sign in with a magic link"
              : "Welcome back"}
          </h1>
          <p className="text-sm text-[#57534E]">
            Free and open — share your dream and show where you are today.
          </p>
        </div>

        {/* Claimed handle callout */}
        {username && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between gap-2 text-xs text-emerald-900">
            <span className="flex items-center gap-1.5 font-medium truncate">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              Your public link:{" "}
              <span className="font-mono font-semibold">
                /u/{sanitizeUsername(username)}
              </span>
            </span>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-[#E8E3D9] shadow-warm p-6 sm:p-8 space-y-6">
          {/* Tabs */}
          <div className="grid grid-cols-3 p-1 bg-[#F3EFE6] rounded-xl text-xs font-semibold">
            {(
              [
                { id: "signup", label: "Create Account" },
                { id: "signin", label: "Sign In" },
                { id: "magic", label: "Magic Link" },
              ] as { id: AuthTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMessage(null);
                }}
                className={cn(
                  "py-2 px-2 rounded-lg transition-all",
                  tab === item.id
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "text-[#78716C] hover:text-[#1C1917]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* OAuth Row */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={oauthLoading !== null}
              onClick={() => handleOAuth("google")}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] text-sm font-medium text-[#1C1917] transition-colors disabled:opacity-50"
            >
              {oauthLoading === "google" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
              )}
              Google
            </button>

            <button
              type="button"
              disabled={oauthLoading !== null}
              onClick={() => handleOAuth("github")}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] text-sm font-medium text-[#1C1917] transition-colors disabled:opacity-50"
            >
              {oauthLoading === "github" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Github className="w-4 h-4" />
              )}
              GitHub
            </button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[#E8E3D9]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-[#78716C]">
                or continue with email
              </span>
            </div>
          </div>

          {/* Auth Form */}
          <form action={handleSubmit} className="space-y-4">
            <input type="hidden" name="next" value={nextPath} />

            {tab === "signup" && (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold text-[#44403C]"
                  >
                    Public handle
                  </label>
                  <div className="flex items-center rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus-within:bg-white focus-within:border-[#0F766E] focus-within:ring-2 focus-within:ring-[#0F766E]/15 transition-all overflow-hidden">
                    <span className="pl-3.5 pr-1 text-xs font-mono text-[#78716C] select-none">
                      /u/
                    </span>
                    <input
                      id="login-username"
                      name="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                      placeholder="yourname"
                      className="w-full bg-transparent py-2.5 pr-3.5 text-sm font-mono text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-display-name"
                    className="block text-xs font-semibold text-[#44403C]"
                  >
                    Your name <span className="font-normal text-[#A8A29E]">(optional)</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-display-name"
                      name="display_name"
                      type="text"
                      placeholder="e.g. Sumit Sharma"
                      className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 py-2.5 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none transition-all"
                    />
                  </div>
                </div>
              </>
            )}

            {tab === "magic" && (
              <input type="hidden" name="username" value={username} />
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#44403C]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 py-2.5 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none transition-all"
                />
              </div>
            </div>

            {tab !== "magic" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#44403C]"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    placeholder={
                      tab === "signup" ? "At least 6 characters" : "Your password"
                    }
                    className="w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F4] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 py-2.5 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {message && (
              <div
                className={cn(
                  "p-3.5 rounded-xl text-xs font-medium leading-relaxed border",
                  message.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                )}
              >
                {message.text}
              </div>
            )}

            <button
              id="login-submit-btn"
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white py-3 px-4 text-sm font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Please wait...
                </>
              ) : tab === "signup" ? (
                <>
                  Create free dreamboard
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : tab === "signin" ? (
                <>
                  Sign in
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  Send magic link
                </>
              )}
            </button>
          </form>

          <p className="text-[11px] text-center text-[#78716C] leading-relaxed">
            100% free. Public dreams are visible at your shareable link; you can
            mark any dream private anytime.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-5xl w-full mx-auto text-center text-xs text-[#78716C]">
        <Link href="/privacy" className="hover:text-[#1C1917] mr-4">
          Privacy
        </Link>
        <Link href="/terms" className="hover:text-[#1C1917]">
          Terms
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
