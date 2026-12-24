import { createClient } from "@/utils/supabase/server";
import { DashboardLayoutClient } from "./layout.client";
import { redirect } from "next/navigation";
import { ensureUserProfile } from "@/lib/profile-server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const DEV_BYPASS =
    process.env.NODE_ENV === "development" &&
    process.env.BYPASS_AUTH === "true";

  if (!user && !DEV_BYPASS) {
    redirect("/login");
  }

  let profile = null;
  if (user) {
    profile = await ensureUserProfile(supabase, user);
  }

  const userData = DEV_BYPASS
    ? {
        id: "dev-user-id",
        email: "dev@example.com",
        username: "demo",
        display_name: "Demo Dreamer",
        avatar_url: null,
      }
    : {
        id: user?.id || "",
        email: user?.email || "",
        username: profile?.username || user?.email?.split("@")[0] || "dreamer",
        display_name:
          profile?.display_name ||
          profile?.username ||
          user?.email?.split("@")[0] ||
          "Dreamer",
        avatar_url: profile?.avatar_url || null,
      };

  return (
    <DashboardLayoutClient user={userData}>{children}</DashboardLayoutClient>
  );
}
