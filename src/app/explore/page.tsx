import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { ExploreClient } from "@/components/explore/ExploreClient";
import { getPublicDreams } from "@/lib/public-data";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore Public Dreams",
  description:
    "Browse public dreams in motion and see honestly where people are on their journey right now.",
};

export default async function ExplorePage() {
  const supabase = await createClient();
  const [dreams, authRes] = await Promise.all([
    getPublicDreams({ limit: 80 }),
    supabase.auth.getUser(),
  ]);

  let viewer: { username: string; display_name?: string | null } | null = null;
  if (authRes.data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", authRes.data.user.id)
      .maybeSingle();

    if (profile?.username) {
      viewer = {
        username: profile.username,
        display_name: profile.display_name,
      };
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4]">
      <Navbar viewer={viewer} />
      <main className="flex-1">
        <ExploreClient
          initialDreams={dreams}
          isSignedIn={Boolean(authRes.data.user)}
        />
      </main>
    </div>
  );
}
