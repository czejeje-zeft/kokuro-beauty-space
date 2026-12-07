import Image from "next/image";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border-soft bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <Image
                src="/images/logo.png"
                alt="Kokuro Beauty Space"
                width={40}
                height={40}
                className="h-10 w-10 rounded-full border border-border-soft object-cover"
              />
              <div>
                <p className="font-display text-2xl font-semibold text-ink">
                  Kokuro Beauty Space
                </p>
                <p className="text-xs uppercase tracking-[0.18em] text-ink-muted">
                  Home-Service Beauty Marketplace
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm text-ink-muted">
              No studio commute required. Kokuro connects you with verified
              independent beauty therapists across nails, lash &amp; brow,
              makeup, hair, facial, and spa — arriving directly at your home or
              chosen location.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">
              Platform
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link href="/#specialties" className="hover:text-ink">
                  All Beauty Categories
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-ink">
                  Consult &amp; Book Flow
                </Link>
              </li>
              <li>
                <Link href="/#safety" className="hover:text-ink">
                  Home-Visit Safety
                </Link>
              </li>
              <li>
                <Link href="/#roles" className="hover:text-ink">
                  Partner as a Therapist
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">
              Trust &amp; Governance
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
              <li>KYC-Verified Therapists</li>
              <li>Masked Address Until Confirmed</li>
              <li>Transparent Commission Ledger</li>
              <li>Super Admin Service Curation</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border-soft pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} Kokuro Beauty Space. All rights
            reserved.
          </p>
          <p>
            Instagram{" "}
            <a
              href="https://instagram.com/kokurobeautyy"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink-secondary hover:text-ink"
            >
              @kokurobeautyy
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
