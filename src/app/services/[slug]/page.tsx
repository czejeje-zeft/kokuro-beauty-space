import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  Lock,
  MapPin,
  MessageSquareHeart,
  ShieldCheck,
  Star,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { formatIdr } from "@/lib/domain";
import { getServiceDetailWithTherapists } from "@/lib/marketplace";

interface ServiceDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ServiceDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceDetailWithTherapists(slug);
  if (!service) {
    return { title: "Service Not Found" };
  }
  return {
    title: `${service.name} — Choose Your Home Therapist`,
    description: service.shortDescription,
  };
}

export default async function ServiceDetailPage({
  params,
}: ServiceDetailPageProps) {
  const { slug } = await params;
  const service = await getServiceDetailWithTherapists(slug);

  if (!service) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href={`/explore?category=${service.category.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {service.category.name}
        </Link>

        {/* Service Hero */}
        <section className="mt-6 grid gap-8 rounded-3xl border border-border-soft bg-surface p-6 sm:p-8 lg:grid-cols-12">
          <div className="relative h-64 overflow-hidden rounded-2xl bg-surface-soft lg:col-span-5 lg:h-full lg:min-h-[280px]">
            <Image
              src={service.imageUrl ?? "/images/nail-hero.png"}
              alt={service.name}
              fill
              priority
              className="object-cover"
            />
          </div>

          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                {service.category.name} · Home Service
              </span>
              <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink">
                {service.name}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-ink-secondary sm:text-base">
                {service.description}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-3.5 py-1.5 text-xs font-semibold text-ink">
                  <Clock className="h-3.5 w-3.5 text-azure-deep" />
                  Typical duration: {service.durationMinutes} min
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-3.5 py-1.5 text-xs font-semibold text-ink">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal" />
                  {service.offerings.length} verified{" "}
                  {service.offerings.length === 1 ? "therapist" : "therapists"}{" "}
                  offering this service
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border-soft pt-5 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-teal" />
                Exact home address stays masked until payment is confirmed
              </span>
              <span className="font-mono text-sm font-semibold text-ink">
                Guide range: {formatIdr(service.minPriceIdr)} –{" "}
                {formatIdr(service.maxPriceIdr)}
              </span>
            </div>
          </div>
        </section>

        {/* Multi-Therapist Comparison & Selection */}
        <section className="mt-12">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Select Your Preferred Artist
              </p>
              <h2 className="mt-1 font-display text-3xl font-semibold text-ink">
                Verified therapists offering {service.name}
              </h2>
            </div>
            <p className="text-xs text-ink-muted">
              Compare experience, service area, pricing, and consult before
              booking.
            </p>
          </div>

          {service.offerings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-border-soft bg-surface p-8 text-sm text-ink-muted">
              No verified therapists are currently accepting bookings for this
              treatment. Check back soon or explore related services.
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {service.offerings.map((offer) => (
                <article
                  key={offer.therapistServiceId}
                  className="kokuro-card flex flex-col justify-between gap-6 rounded-2xl p-6 lg:flex-row lg:items-center"
                >
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/therapists/${offer.therapist.slug}`}
                        className="font-display text-2xl font-semibold text-ink hover:text-azure-deep"
                      >
                        {offer.therapist.displayName}
                      </Link>
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-ink">
                        <BadgeCheck className="h-3.5 w-3.5 text-teal" />
                        KYC Verified
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {offer.therapist.ratingAvg.toFixed(2)} (
                        {offer.therapist.reviewCount} reviews)
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-ink-secondary">
                      {offer.therapist.headline} ·{" "}
                      {offer.therapist.yearsExperience} yrs experience ·{" "}
                      {offer.therapist.completedBookingsCount} home visits
                    </p>

                    {offer.notes && (
                      <p className="mt-3 rounded-xl bg-surface-soft px-4 py-2.5 text-xs leading-relaxed text-ink-secondary">
                        <strong className="text-ink">Artist Note:</strong>{" "}
                        {offer.notes}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <MapPin className="h-3.5 w-3.5 text-azure" />
                      <span className="font-medium text-ink-secondary">
                        {offer.therapist.city}:
                      </span>
                      {offer.therapist.serviceAreas.map((area) => (
                        <span
                          key={area}
                          className="rounded-full border border-border-soft bg-canvas px-2.5 py-0.5 text-[11px]"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-3 border-t border-border-soft pt-4 lg:w-64 lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    <div className="lg:text-right">
                      <p className="text-xs text-ink-muted">
                        {offer.durationMinutes} min session
                      </p>
                      <p className="font-mono text-2xl font-semibold text-ink">
                        {formatIdr(offer.priceIdr)}
                      </p>
                    </div>

                    <div className="flex w-full flex-col gap-2 sm:flex-row lg:flex-col">
                      <Link
                        href={`/book?therapistServiceId=${offer.therapistServiceId}`}
                        className="kokuro-btn-primary inline-flex flex-1 items-center justify-center rounded-full px-5 py-2.5 text-xs font-semibold"
                      >
                        Book {offer.therapist.displayName.split(" ")[0]}
                      </Link>
                      <Link
                        href={`/consultations?therapistId=${offer.therapist.id}&serviceId=${service.id}`}
                        className="kokuro-btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold"
                      >
                        <MessageSquareHeart className="h-3.5 w-3.5 text-teal" />
                        Consult First
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
