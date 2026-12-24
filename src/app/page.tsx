import LandingPage from "@/components/LandingPage";
import { getPlatformStats, getPublicDreams } from "@/lib/public-data";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();
  const [featuredDreams, stats, authRes] = await Promise.all([
    getPublicDreams({ limit: 6 }),
    getPlatformStats(),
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
    <LandingPage
      featuredDreams={featuredDreams}
      stats={stats}
      viewer={viewer}
    />
  );
}
