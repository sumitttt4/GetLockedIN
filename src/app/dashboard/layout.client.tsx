"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  ExternalLink,
  Globe,
  LayoutGrid,
  LogOut,
  Menu,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/utils/supabase/client";
import { getAvatarUrl } from "@/lib/dreams";

interface DashboardUser {
  id: string;
  email: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export function DashboardLayoutClient({
  children,
  user,
}: {
  children: React.ReactNode;
  user: DashboardUser;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const navItems = [
    { name: "My Dreams", href: "/dashboard", icon: LayoutGrid },
    { name: "Explore Public", href: "/explore", icon: Globe },
    {
      name: "My Public Page",
      href: `/u/${user.username}`,
      icon: ExternalLink,
    },
    { name: "Profile & Settings", href: "/dashboard/settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] flex">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#1C1917]/30 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-screen w-64 bg-white border-r border-[#E8E3D9] transition-transform duration-200 lg:translate-x-0 lg:sticky flex flex-col justify-between shrink-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div>
          {/* Brand */}
          <div className="h-16 flex items-center justify-between px-5 border-b border-[#EFEAE0]">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shadow-sm group-hover:bg-[#0D9488] transition-colors">
                <Compass className="w-4 h-4" />
              </span>
              <span className="font-display font-bold text-lg tracking-tight text-[#1C1917]">
                GetLockedIN
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#78716C] hover:bg-[#F3EFE6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[#F3EFE6] text-[#0F766E] font-semibold"
                      : "text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF8F4]"
                  )}
                >
                  <item.icon
                    className={cn(
                      "w-4 h-4 shrink-0",
                      isActive ? "text-[#0F766E]" : "text-[#78716C]"
                    )}
                  />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-[#EFEAE0] space-y-2">
          <Link
            href="/dashboard/settings"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#FAF8F4] transition-colors"
          >
            <img
              src={getAvatarUrl(user.username, user.avatar_url)}
              alt={user.display_name}
              className="w-9 h-9 rounded-full border border-[#E8E3D9] bg-[#F3EFE6] object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#1C1917] truncate">
                {user.display_name}
              </div>
              <div className="text-xs font-mono text-[#78716C] truncate">
                @{user.username}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2.5 px-3.5 py-2 w-full rounded-xl text-xs font-medium text-[#78716C] hover:text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Mobile + Quick Public Link) */}
        <header className="h-16 bg-[#FAF8F4]/90 backdrop-blur-md border-b border-[#E8E3D9] flex items-center justify-between px-4 sm:px-8 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open sidebar"
              className="lg:hidden p-2 rounded-xl text-[#57534E] hover:bg-[#F3EFE6]"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#57534E]">
              {pathname === "/dashboard/settings"
                ? "Profile & Settings"
                : "Your Dreamboard"}
            </span>
          </div>

          <Link
            href={`/u/${user.username}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#115E59] bg-white border border-[#E8E3D9] hover:border-[#0F766E]/40 px-3 py-1.5 rounded-xl transition-colors"
          >
            <span className="font-mono">/u/{user.username}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
