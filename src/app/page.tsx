import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Clock,
  KeyRound,
  Lock,
  MapPin,
  MessageSquareHeart,
  ShieldAlert,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { formatIdr } from "@/lib/domain";
import {
  getMarketplaceStats,
  listActiveCategories,
  listPublishedArticles,
  listVerifiedTherapists,
  searchMarketplaceServices,
} from "@/lib/marketplace";

const workflowSteps = [
  {
    step: "01",
    title: "Choose Service & Your Therapist",
    description:
      "Multiple therapists can offer the same treatment. Compare portfolios, ratings, service coverage, and pricing before picking who visits you.",
    icon: Users,
  },
  {
    step: "02",
    title: "Consult Before You Commit",
    description:
      "Message your selected therapist directly inside Kokuro to align on references, skin sensitivities, or event timelines.",
    icon: MessageSquareHeart,
  },
  {
    step: "03",
    title: "Pin Your Location & Book",
    description:
      "Select an available time slot, drop your home pin on the map, and pay securely through Kokuro with transparent pricing.",
    icon: MapPin,
  },
  {
    step: "04",
    title: "Verified Home Arrival",
    description:
      "Track en-route status, verify your therapist at the door using a 4-digit arrival PIN, and enjoy salon-grade care in your own space.",
    icon: CalendarCheck,
  },
];

const safetyPillars = [
  {
    title: "KYC & Skill Verification",
    description:
      "Every therapist passes identity verification, certificate checks, and portfolio review before accepting home bookings.",
    icon: UserCheck,
  },
  {
    title: "Address Privacy by Design",
    description:
      "Your exact home address and contact details remain masked until your booking is confirmed and paid.",
    icon: Lock,
  },
  {
    title: "4-Digit Arrival PIN",
    description:
      "Each visit generates a unique arrival confirmation PIN so customers and therapists verify handoff safely.",
    icon: KeyRound,
  },
  {
    title: "Active-Visit Safety SOS",
    description:
      "One-tap emergency incident alerts notify Kokuro Operations & Super Admins immediately during an active home appointment.",
    icon: ShieldAlert,
  },
];

export default async function HomePage() {
  const [stats, categories, featuredServices, verifiedTherapists, articles] =
    await Promise.all([
      getMarketplaceStats(),
      listActiveCategories(),
      searchMarketplaceServices({ sort: "featured" }),
      listVerifiedTherapists(),
      listPublishedArticles(2),
    ]);

  const topServices = featuredServices.slice(0, 6);
  const spotlightTherapists = verifiedTherapists.slice(0, 4);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border-soft bg-surface">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-azure-deep">
                On-Demand Home Beauty Marketplace
              </p>
              <h1 className="mt-4 font-display text-5xl font-medium leading-[1.06] tracking-tight text-ink sm:text-6xl">
                Every beauty ritual, brought gracefully to your door.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                Kokuro Beauty Space is not a physical studio — we connect you
                directly with KYC-verified independent beauty therapists who
                travel to your home or chosen location. Pick your therapist,
                consult in-app, book, and pay safely.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  id="hero-cta-browse"
                  href="/explore"
                  className="kokuro-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  Explore All Services
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  id="hero-cta-therapists"
                  href="/therapists"
                  className="kokuro-btn-secondary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  Meet Verified Therapists
                </Link>
              </div>

              <dl className="mt-12 grid grid-cols-3 gap-6 border-t border-border-soft pt-8">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Beauty Categories
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-semibold text-ink">
                    {stats.activeCategories}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Curated Services
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-semibold text-ink">
                    {stats.activeServices}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Verified Artists
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-semibold text-ink">
                    {stats.verifiedTherapists}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-12 gap-4">
                <div className="relative col-span-7 h-80 overflow-hidden rounded-3xl border border-border-soft bg-surface-soft shadow-sm sm:h-96">
                  <Image
                    src="/images/nail-hero.png"
                    alt="Home-service manicure and bespoke nail art by a Kokuro therapist"
                    fill
                    priority
                    className="object-cover"
                  />
                </div>
                <div className="col-span-5 flex flex-col gap-4">
                  <div className="relative h-44 overflow-hidden rounded-3xl border border-border-soft bg-surface-soft shadow-sm sm:h-48">
                    <Image
                      src="/images/lash-service.png"
                      alt="Lash and brow styling performed at the customer's home"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between rounded-3xl border border-border-soft bg-surface-soft p-5">
                    <Sparkles className="h-5 w-5 text-teal" />
                    <div>
                      <p className="font-display text-xl font-semibold text-ink">
                        Your Therapist, Your Space
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        Compare multiple vetted professionals offering the same
                        treatment before booking.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Beauty Categories */}
        <section
          id="specialties"
          className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Beyond Nails &amp; Lashes
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                One marketplace for every beauty specialty
              </h2>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-azure-deep hover:underline"
            >
              View full catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/explore?category=${category.slug}`}
                className="kokuro-card group flex flex-col overflow-hidden rounded-2xl"
              >
                <div className="relative h-44 w-full overflow-hidden bg-surface-soft">
                  <Image
                    src={category.imageUrl ?? "/images/nail-hero.png"}
                    alt={category.name}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-teal">
                    <span>{category.serviceCount} services</span>
                    <span>
                      {category.therapistCount}{" "}
                      {category.therapistCount === 1
                        ? "therapist"
                        : "therapists"}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-2xl font-semibold text-ink">
                    {category.name}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                    {category.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Services with Multi-Therapist Comparison */}
        <section className="border-y border-border-soft bg-surface py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                  Multi-Therapist Selection
                </p>
                <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                  Popular home-service treatments
                </h2>
              </div>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-azure-deep hover:underline"
              >
                Filter by area &amp; budget
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {topServices.map((service) => (
                <article
                  key={service.id}
                  className="kokuro-card flex flex-col justify-between overflow-hidden rounded-2xl"
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-surface-soft">
                      <Image
                        src={service.imageUrl ?? "/images/nail-hero.png"}
                        alt={service.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="font-semibold text-azure-deep">
                          {service.category.name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {service.durationMinutes} min
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-semibold text-ink">
                        <Link
                          href={`/services/${service.slug}`}
                          className="hover:text-azure-deep"
                        >
                          {service.name}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        {service.shortDescription}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border-soft bg-canvas/60 px-5 py-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                        From · {service.availableTherapistsCount}{" "}
                        {service.availableTherapistsCount === 1
                          ? "therapist"
                          : "therapists"}
                      </p>
                      <p className="font-mono text-base font-semibold text-ink">
                        {formatIdr(service.startingPriceIdr)}
                      </p>
                    </div>
                    <Link
                      href={`/services/${service.slug}`}
                      className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      Choose Therapist
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Verified Therapists Spotlight */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                KYC-Verified Beauty Partners
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                Meet our verified home-service therapists
              </h2>
            </div>
            <Link
              href="/therapists"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-azure-deep hover:underline"
            >
              Browse all therapists
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {spotlightTherapists.map((therapist) => (
              <Link
                key={therapist.id}
                href={`/therapists/${therapist.slug}`}
                className="kokuro-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal">
                        <BadgeCheck className="h-4 w-4" />
                        Verified Partner
                      </span>
                      <h3 className="mt-1 font-display text-2xl font-semibold text-ink">
                        {therapist.displayName}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-1 text-xs font-semibold text-ink">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {therapist.ratingAvg.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {therapist.headline}
                  </p>
                  <p className="mt-3 inline-flex items-center gap-1 text-xs text-ink-secondary">
                    <MapPin className="h-3.5 w-3.5 text-azure" />
                    {therapist.city} · {therapist.coverageRadiusKm} km radius
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border-soft pt-4 text-xs text-ink-muted">
                  <span>{therapist.serviceCount} services</span>
                  <span className="font-semibold text-azure-deep">
                    View Profile →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-border-soft bg-surface py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Frictionless Customer Journey
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                Consult, choose your therapist, and book in minutes
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {workflowSteps.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-border-soft bg-canvas p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-azure-deep">
                        STEP {item.step}
                      </span>
                      <Icon className="h-5 w-5 text-teal" />
                    </div>
                    <h3 className="mt-5 font-display text-2xl font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Home-Visit Safety */}
        <section
          id="safety"
          className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <div className="grid items-start gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Trust &amp; Home-Visit Safety
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                Designed for peace of mind at every appointment
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                Inviting a therapist into your home — and traveling to a
                customer&apos;s location — requires mutual safety. Kokuro embeds
                verification, privacy controls, and live support directly into
                the booking workflow.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-border-soft bg-surface px-4 py-3 text-xs font-medium text-ink-secondary">
                <Wallet className="h-4 w-4 text-azure" />
                Protected payments &amp; automated commission ledger on every
                completed booking
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {safetyPillars.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="kokuro-card rounded-2xl p-6"
                  >
                    <Icon className="h-5 w-5 text-azure-deep" />
                    <h3 className="mt-4 font-display text-2xl font-semibold text-ink">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {pillar.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Beauty Journal & Therapist CTA */}
        <section className="border-t border-border-soft bg-surface-soft py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            {articles.length > 0 && (
              <div className="mb-16">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                  Kokuro Beauty Journal
                </p>
                <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                  Guides for effortless home sessions
                </h2>
                <div className="mt-8 grid gap-6 md:grid-cols-2">
                  {articles.map((article) => (
                    <article
                      key={article.id}
                      className="rounded-2xl border border-border-soft bg-surface p-6"
                    >
                      <span className="text-xs font-semibold uppercase tracking-wider text-teal">
                        {article.categoryTag}
                      </span>
                      <h3 className="mt-2 font-display text-2xl font-semibold text-ink">
                        {article.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        {article.excerpt}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}

            <div
              id="roles"
              className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-border-strong bg-surface p-8 sm:p-10 lg:flex-row lg:items-center"
            >
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                  For Independent Beauty Professionals
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-ink sm:text-4xl">
                  Bring your craft to Kokuro Beauty Space
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Set your own service areas, adopt approved catalog treatments,
                  or propose brand-new beauty specialties for Super Admin
                  approval. Transparent commission ledger &amp; fast payouts.
                </p>
              </div>
              <Link
                href="/auth/register"
                className="kokuro-btn-primary inline-flex shrink-0 items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
              >
                Apply as a Therapist
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
