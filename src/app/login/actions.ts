"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { sanitizeUsername } from "@/lib/dreams";
import { ensureUserProfile } from "@/lib/profile-server";

async function getAppOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.includes("localhost") ? "http" : "https");
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_APP_URL || "https://getlockedin.live";
}

function getSafeNextPath(nextRaw: FormDataEntryValue | string | null | undefined): string {
  const str = typeof nextRaw === "string" ? nextRaw.trim() : "";
  if (str.startsWith("/") && !str.startsWith("//")) return str;
  return "/dashboard";
}

export async function signInWithPassword(formData: FormData) {
  const supabase = await createClient();
  const email = (formData.get("email") as string | null)?.trim() || "";
  const password = (formData.get("password") as string | null) || "";
  const next = getSafeNextPath(formData.get("next"));

  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email address." };
  }
  if (!password || password.length < 6) {
    return { error: "Please enter your password (at least 6 characters)." };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  if (data.user) {
    await ensureUserProfile(supabase, data.user);
  }

  redirect(next);
}

export async function signUpWithPassword(formData: FormData) {
  const supabase = await createClient();
  const origin = await getAppOrigin();

  const email = (formData.get("email") as string | null)?.trim() || "";
  const password = (formData.get("password") as string | null) || "";
  const displayName = (formData.get("display_name") as string | null)?.trim() || "";
  const rawUsername = (formData.get("username") as string | null) || "";
  const cleanUsername = sanitizeUsername(rawUsername);
  const next = getSafeNextPath(formData.get("next"));

  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email address." };
  }
  if (!password || password.length < 6) {
    return { error: "Choose a password with at least 6 characters." };
  }
  if (rawUsername.trim().length > 0 && cleanUsername.length < 3) {
    return { error: "Your handle needs at least 3 letters, numbers, or underscores." };
  }

  // Check handle availability up front if supplied
  if (cleanUsername.length >= 3) {
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", cleanUsername)
      .maybeSingle();

    if (existing) {
      return { error: `@${cleanUsername} is already taken. Try another handle!` };
    }
  }

  const callbackUrl = new URL("/auth/callback", origin);
  callbackUrl.searchParams.set("next", next);
  if (cleanUsername.length >= 3) {
    callbackUrl.searchParams.set("username", cleanUsername);
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl.toString(),
      data: {
        username: cleanUsername || undefined,
        full_name: displayName || cleanUsername || undefined,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  // If Supabase auto-signed them in (email confirmation disabled), head straight to dashboard
  if (data.session && data.user) {
    await ensureUserProfile(supabase, data.user, cleanUsername || null, displayName || null);
    redirect(next);
  }

  return {
    success:
      "Almost there! Check your inbox (and Spam/Promotions) to confirm your email and open your dreamboard.",
  };
}

export async function loginWithMagicLink(formData: FormData) {
  const supabase = await createClient();
  const origin = await getAppOrigin();

  const email = (formData.get("email") as string | null)?.trim() || "";
  const rawUsername = (formData.get("username") as string | null) || "";
  const cleanUsername = sanitizeUsername(rawUsername);
  const next = getSafeNextPath(formData.get("next"));

  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email address." };
  }

  const callbackUrl = new URL("/auth/callback", origin);
  callbackUrl.searchParams.set("next", next);
  if (cleanUsername.length >= 3) {
    callbackUrl.searchParams.set("username", cleanUsername);
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: callbackUrl.toString(),
      data: {
        username: cleanUsername || undefined,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  return {
    success:
      "Magic link sent! Check your email (and Spam/Promotions folder) to jump right in.",
  };
}

export async function loginWithOAuth(
  provider: "google" | "github",
  preferredUsername?: string,
  nextPath?: string
) {
  const supabase = await createClient();
  const origin = await getAppOrigin();
  const cleanUsername = sanitizeUsername(preferredUsername || "");
  const next = getSafeNextPath(nextPath);

  const callbackUrl = new URL("/auth/callback", origin);
  callbackUrl.searchParams.set("next", next);
  if (cleanUsername.length >= 3) {
    callbackUrl.searchParams.set("username", cleanUsername);
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: callbackUrl.toString(),
    },
  });

  if (error) {
    return {
      error: `${provider === "google" ? "Google" : "GitHub"} sign-in is not enabled on this Supabase project yet. Use Email & Password or Magic Link below.`,
    };
  }

  if (data.url) {
    redirect(data.url);
  }

  return { error: "Could not start sign-in. Please try again." };
}
