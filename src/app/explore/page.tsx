import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Clock, MapPin, Search, SlidersHorizontal, Star, Users } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { formatIdr } from "@/lib/domain";
import {
  listActiveCategories,
  searchMarketplaceServices,
  type ServiceSearchFilters,
} from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Explore Home Beauty Services",
  description:
    "Browse home-service beauty treatments across nails, lash & brow, makeup, hair, skincare, and spa — then compare and choose your preferred verified therapist.",
};

interface ExplorePageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    area?: string;
    maxPrice?: string;
    minRating?: string;
    sort?: string;
  }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const sp = await searchParams;
  const allowedSorts = ["featured", "price_asc", "price_desc", "rating"];
  const sort =
    sp.sort && allowedSorts.includes(sp.sort)
      ? (sp.sort as ServiceSearchFilters["sort"])
      : "featured";

  const maxPriceIdr = sp.maxPrice ? Number.parseInt(sp.maxPrice, 10) : undefined;
  const minRating = sp.minRating ? Number.parseFloat(sp.minRating) : undefined;

  const [categories, services] = await Promise.all([
    listActiveCategories(),
    searchMarketplaceServices({
      q: sp.q,
      category: sp.category,
      area: sp.area,
      maxPriceIdr,
      minRating,
      sort,
    }),
  ]);

  const activeCategory = categories.find((c) => c.slug === sp.category);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="border-b border-border-soft pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Home-Service Beauty Catalog
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            {activeCategory ? activeCategory.name : "Explore Beauty Services"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            {activeCategory
              ? activeCategory.description
              : "Every service is delivered to your home or location. Select any treatment to compare verified therapists, pricing, and availability."}
          </p>
        </div>

        {/* Category Pills */}
        <div
          aria-label="Beauty categories"
          className="mt-6 flex flex-wrap items-center gap-2"
        >
          <Link
            href="/explore"
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              !sp.category
                ? "bg-ink text-white"
                : "border border-border-soft bg-surface text-ink-secondary hover:border-azure"
            }`}
          >
            All Categories
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/explore?category=${cat.slug}${sp.area ? `&area=${encodeURIComponent(sp.area)}` : ""}`}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                sp.category === cat.slug
                  ? "bg-ink text-white"
                  : "border border-border-soft bg-surface text-ink-secondary hover:border-azure"
              }`}
            >
              {cat.name} ({cat.serviceCount})
            </Link>
          ))}
        </div>

        {/* Filter Form */}
        <form
          method="GET"
          action="/explore"
          className="mt-6 grid gap-3 rounded-2xl border border-border-soft bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          {sp.category && (
            <input type="hidden" name="category" value={sp.category} />
          )}

          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="explore-search-input"
              type="text"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Search nail art, lash, bridal, facial..."
              className="w-full rounded-xl border border-border-strong bg-canvas py-2.5 pl-10 pr-3 text-sm text-ink"
            />
          </div>

          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="explore-area-input"
              type="text"
              name="area"
              defaultValue={sp.area ?? ""}
              placeholder="Area (e.g. Kemang)"
              className="w-full rounded-xl border border-border-strong bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink"
            />
          </div>

          <select
            id="explore-budget-select"
            name="maxPrice"
            defaultValue={sp.maxPrice ?? ""}
            className="rounded-xl border border-border-strong bg-canvas px-3 py-2.5 text-sm text-ink"
          >
            <option value="">Any Budget</option>
            <option value="250000">Up to Rp 250.000</option>
            <option value="350000">Up to Rp 350.000</option>
            <option value="650000">Up to Rp 650.000</option>
            <option value="1500000">Up to Rp 1.500.000</option>
          </select>

          <select
            id="explore-sort-select"
            name="sort"
            defaultValue={sort}
            className="rounded-xl border border-border-strong bg-canvas px-3 py-2.5 text-sm text-ink"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated Therapists</option>
          </select>

          <button
            id="explore-apply-btn"
            type="submit"
            className="kokuro-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Apply
          </button>
        </form>

        {/* Results Summary */}
        <div className="mt-6 flex items-center justify-between text-xs text-ink-muted">
          <p>
            Showing <strong className="text-ink">{services.length}</strong>{" "}
            {services.length === 1 ? "service" : "services"}
            {sp.area ? ` available around "${sp.area}"` : ""}
          </p>
          {(sp.q || sp.category || sp.area || sp.maxPrice || sp.minRating) && (
            <Link
              href="/explore"
              className="font-semibold text-azure-deep hover:underline"
            >
              Reset all filters
            </Link>
          )}
        </div>

        {/* Service Cards */}
        {services.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-border-soft bg-surface p-12 text-center">
            <h2 className="font-display text-2xl font-semibold text-ink">
              No matching home-service treatments
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Try broadening your area or budget filters, or explore all
              verified therapists directly.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/explore"
                className="kokuro-btn-primary rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Show All Services
              </Link>
              <Link
                href="/therapists"
                className="kokuro-btn-secondary rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Browse Therapists
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <article
                key={service.id}
                className="kokuro-card flex flex-col justify-between overflow-hidden rounded-2xl"
              >
                <div>
                  <div className="relative h-48 w-full overflow-hidden bg-surface-soft">
                    <Image
                      src={service.imageUrl ?? "/images/nail-hero.png"}
                      alt={service.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-azure-deep">
                        {service.category.name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <Clock className="h-3.5 w-3.5" />
                        {service.durationMinutes} min
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-2xl font-semibold text-ink">
                      <Link
                        href={`/services/${service.slug}`}
                        className="hover:text-azure-deep"
                      >
                        {service.name}
                      </Link>
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {service.shortDescription}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-1 text-xs font-medium text-ink-secondary">
                        <Users className="h-3.5 w-3.5 text-teal" />
                        {service.availableTherapistsCount}{" "}
                        {service.availableTherapistsCount === 1
                          ? "therapist"
                          : "therapists"}
                      </span>
                      {service.topRating > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-1 text-xs font-medium text-ink">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {service.topRating.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border-soft bg-canvas/60 px-5 py-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                      Starting from
                    </p>
                    <p className="font-mono text-base font-semibold text-ink">
                      {formatIdr(service.startingPriceIdr)}
                    </p>
                  </div>
                  <Link
                    href={`/services/${service.slug}`}
                    className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold"
                  >
                    Compare &amp; Book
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
