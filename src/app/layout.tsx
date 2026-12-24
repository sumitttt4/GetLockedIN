import type { Metadata } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { CookieConsent } from "@/components/CookieConsent";

export const metadata: Metadata = {
  title: {
    default: "GetLockedIN — Write down your dream & show where you are now",
    template: "%s — GetLockedIN",
  },
  description:
    "A free, public home for the dreams that matter to you. Share your starting point, post quick progress updates, and let people cheer you on.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://getlockedin.live"
  ),
  openGraph: {
    title: "GetLockedIN — Write down your dream & show where you are now",
    description:
      "A free, public home for the dreams that matter to you. Share where you started and where you are today.",
    siteName: "GetLockedIN",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GetLockedIN — Share your dream & where you are now",
    description:
      "Write down your dream, log real progress, and share one public link.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased overflow-x-hidden bg-[#FAF8F4] text-[#1C1917]">
        {children}
        <CookieConsent />
        <Analytics />
      </body>
    </html>
  );
}
