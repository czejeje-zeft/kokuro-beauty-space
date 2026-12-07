import Link from "next/link";
import type { Metadata } from "next";
import { BadgeCheck, MapPin, Search, SlidersHorizontal, Star } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { formatIdr } from "@/lib/domain";
import { listActiveCategories, listVerifiedTherapists } from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Verified Home Beauty Therapists",
  description:
    "Browse KYC-verified independent beauty therapists who travel to your home across nails, lash & brow, makeup, hair, facials, and spa.",
};

interface TherapistsDirectoryPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    area?: string;
    minRating?: string;
  }>;
}

export default async function TherapistsDirectoryPage({
  searchParams,
}: TherapistsDirectoryPageProps) {
  const sp = await searchParams;
  const minRating = sp.minRating ? Number.parseFloat(sp.minRating) : undefined;

  const [categories, therapists] = await Promise.all([
    listActiveCategories(),
    listVerifiedTherapists({
      q: sp.q,
      category: sp.category,
      area: sp.area,
      minRating,
    }),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="border-b border-border-soft pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            KYC-Verified Independent Artists
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Verified Beauty Therapists
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Every listed therapist has passed Kokuro identity verification and
            certification checks. Browse portfolios, check home-visit coverage
            zones, and choose the artist that matches your style.
          </p>
        </div>

        {/* Filter Bar */}
        <form
          method="GET"
          action="/therapists"
          className="mt-6 grid gap-3 rounded-2xl border border-border-soft bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="therapists-search-input"
              type="text"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Search therapist name or skill..."
              className="w-full rounded-xl border border-border-strong bg-canvas py-2.5 pl-10 pr-3 text-sm text-ink"
            />
          </div>

          <select
            name="category"
            defaultValue={sp.category ?? ""}
            className="rounded-xl border border-border-strong bg-canvas px-3 py-2.5 text-sm text-ink"
          >
            <option value="">All Specialties</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            name="area"
            defaultValue={sp.area ?? ""}
            placeholder="Area (e.g. Senopati)"
            className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
          />

          <button
            type="submit"
            className="kokuro-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filter
          </button>
        </form>

        {/* Therapist Cards */}
        {therapists.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-border-soft bg-surface p-12 text-center">
            <h2 className="font-display text-2xl font-semibold text-ink">
              No verified therapists match those filters
            </h2>
            <Link
              href="/therapists"
              className="kokuro-btn-primary mt-5 inline-flex rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              View All Verified Therapists
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {therapists.map((therapist) => (
              <article
                key={therapist.id}
                className="kokuro-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal">
                        <BadgeCheck className="h-4 w-4" />
                        KYC Verified · {therapist.yearsExperience} yrs exp
                      </span>
                      <h2 className="mt-1 font-display text-3xl font-semibold text-ink">
                        <Link
                          href={`/therapists/${therapist.slug}`}
                          className="hover:text-azure-deep"
                        >
                          {therapist.displayName}
                        </Link>
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-ink">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {therapist.ratingAvg.toFixed(2)} ({therapist.reviewCount})
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-ink-secondary">
                    {therapist.headline}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {therapist.categories.map((catName) => (
                      <span
                        key={catName}
                        className="rounded-full bg-surface-soft px-3 py-1 text-xs font-medium text-azure-deep"
                      >
                        {catName}
                      </span>
                    ))}
                  </div>

                  <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-muted">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-azure" />
                    <span>
                      <strong className="text-ink-secondary">
                        {therapist.city}
                      </strong>{" "}
                      ({therapist.coverageRadiusKm} km radius) ·{" "}
                      {therapist.serviceAreas.slice(0, 4).join(", ")}
                    </span>
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border-soft pt-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                      {therapist.serviceCount} services ·{" "}
                      {therapist.completedBookingsCount} visits
                    </p>
                    {therapist.startingPriceIdr !== null && (
                      <p className="font-mono text-sm font-semibold text-ink">
                        From {formatIdr(therapist.startingPriceIdr)}
                      </p>
                    )}
                  </div>
                  <Link
                    href={`/therapists/${therapist.slug}`}
                    className="kokuro-btn-primary rounded-full px-5 py-2 text-xs font-semibold"
                  >
                    View Portfolio &amp; Menu
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
