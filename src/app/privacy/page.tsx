import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="text-xs font-mono text-[#78716C]">
            Last updated: December 24, 2026
          </p>
        </div>

        <div className="space-y-6 text-sm sm:text-base text-[#44403C] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              1. Information We Collect
            </h2>
            <p>
              GetLockedIN collects only the information you choose to share to
              power your dreamboard:
            </p>
            <ul className="list-disc ml-5 space-y-1.5">
              <li>
                <strong>Account Information:</strong> Email address, chosen
                public handle, and display name.
              </li>
              <li>
                <strong>Dreamboard Content:</strong> Your dreams, milestones,
                progress updates, optional proof links, bio, and cheers.
              </li>
              <li>
                <strong>Optional Integrations:</strong> If you connect a
                read-only Stripe API key, it is stored with owner-only row-level
                security to fetch your balance when you request a sync.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              2. Public vs. Private Visibility
            </h2>
            <p>
              Public profiles and public dreams are intentionally viewable by
              anyone at your shareable link and on the Explore wall. You can
              mark individual dreams as private or make your entire profile
              private anytime from Settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              3. Infrastructure &amp; Security
            </h2>
            <p>
              We do not sell your personal information. Data is hosted via
              Supabase (authentication and Postgres database) and Vercel
              (hosting and privacy-friendly analytics).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              4. Your Rights &amp; Contact
            </h2>
            <p>
              You can edit or delete your dreams and profile information
              directly in your dashboard. For account deletion or privacy
              questions, email{" "}
              <a
                href="mailto:privacy@getlockedin.live"
                className="text-[#0F766E] underline font-medium"
              >
                privacy@getlockedin.live
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
