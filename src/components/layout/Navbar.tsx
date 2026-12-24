"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Menu, Plus, User, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavbarViewer {
  username: string;
  display_name?: string | null;
}

export function Navbar({ viewer = null }: { viewer?: NavbarViewer | null }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { name: "Explore Dreams", href: "/explore" },
    { name: "How it works", href: "/#how-it-works" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-[#FAF8F4]/90 backdrop-blur-md border-b border-[#E8E3D9]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex h-16 items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="inline-flex items-center gap-2.5 group shrink-0">
          <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shadow-sm group-hover:bg-[#0D9488] transition-colors">
            <Compass className="w-4 h-4" />
          </span>
          <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-[#1C1917]">
            GetLockedIN
          </span>
        </Link>

        {/* Center Nav - Desktop */}
        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.name}
                href={link.href}
                className={cn(
                  "text-sm font-medium transition-colors",
                  active
                    ? "text-[#0F766E] font-semibold"
                    : "text-[#57534E] hover:text-[#1C1917]"
                )}
              >
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions - Desktop */}
        <div className="hidden md:flex items-center gap-3">
          {viewer ? (
            <>
              <Link
                href={`/u/${viewer.username}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] px-3 py-2 rounded-xl hover:bg-[#F3EFE6] transition-colors"
              >
                <User className="w-4 h-4" />
                My public page
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-4 py-2 text-sm font-semibold transition-colors shadow-sm"
              >
                My dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-[#57534E] hover:text-[#1C1917] px-3 py-2 rounded-xl hover:bg-[#F3EFE6] transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=signup"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] hover:bg-[#0F766E] text-white px-4 py-2 text-sm font-semibold transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add your dream
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          aria-label="Toggle menu"
          className="md:hidden p-2 rounded-xl text-[#57534E] hover:bg-[#F3EFE6]"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E8E3D9] bg-[#FAF8F4] px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="block text-sm font-medium text-[#44403C] py-2.5 px-3 rounded-xl hover:bg-[#F3EFE6]"
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.name}
            </Link>
          ))}
          <div className="pt-2 border-t border-[#E8E3D9] flex flex-col gap-2">
            {viewer ? (
              <>
                <Link
                  href={`/u/${viewer.username}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl border border-[#E8E3D9] bg-white text-sm font-semibold text-[#1C1917]"
                >
                  My public page (/u/{viewer.username})
                </Link>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl bg-[#1C1917] text-white text-sm font-semibold"
                >
                  My dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl border border-[#E8E3D9] bg-white text-sm font-semibold text-[#1C1917]"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl bg-[#1C1917] text-white text-sm font-semibold"
                >
                  Add your dream — Free
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
