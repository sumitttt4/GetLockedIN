import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] py-12 sm:py-16 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-[#E8E3D9] shadow-warm p-8 sm:p-12 space-y-6">
        <div className="border-b border-[#EFEAE0] pb-6 space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to GetLockedIN
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1917]">
            Terms of Service
          </h1>
          <p className="text-xs font-mono text-[#78716C]">
            Last updated: December 24, 2026
          </p>
        </div>

        <div className="space-y-6 text-sm sm:text-base text-[#44403C] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              1. About GetLockedIN
            </h2>
            <p>
              GetLockedIN is a free, public dream-tracking platform where people
              share their goals and post updates showing where they are on their
              journey.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              2. Your Account &amp; Content
            </h2>
            <ul className="list-disc ml-5 space-y-1.5">
              <li>You must be at least 13 years old to create an account.</li>
              <li>
                You own the dreams and progress updates you write. By setting a
                dream to Public, you grant GetLockedIN permission to display it
                on your public profile and the Explore feed.
              </li>
              <li>
                You are responsible for keeping your login credentials and any
                optional third-party API keys secure.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              3. Community Guidelines
            </h2>
            <p>
              Keep GetLockedIN encouraging, genuine, and respectful. Do not post
              illegal, hateful, harassing, spam, or misleading content, and do
              not attempt to disrupt the service or access others&apos; private
              data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              4. Contact
            </h2>
            <p>
              Questions about these terms? Reach out at{" "}
              <a
                href="mailto:support@getlockedin.live"
                className="text-[#0F766E] underline font-medium"
              >
                support@getlockedin.live
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
