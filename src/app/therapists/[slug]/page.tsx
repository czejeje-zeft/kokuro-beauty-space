import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Clock,
  MapPin,
  MessageSquareHeart,
  Star,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { formatIdr } from "@/lib/domain";
import { getTherapistPublicProfile } from "@/lib/marketplace";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface TherapistProfilePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: TherapistProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const therapist = await getTherapistPublicProfile(slug);
  if (!therapist) {
    return { title: "Therapist Not Found" };
  }
  return {
    title: `${therapist.displayName} — Verified Kokuro Therapist`,
    description: therapist.headline,
  };
}

export default async function TherapistProfilePage({
  params,
}: TherapistProfilePageProps) {
  const { slug } = await params;
  const therapist = await getTherapistPublicProfile(slug);

  if (!therapist) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/therapists"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Verified Therapists
        </Link>

        {/* Therapist Header Card */}
        <section className="mt-6 rounded-3xl border border-border-soft bg-surface p-6 sm:p-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-ink">
                  <BadgeCheck className="h-4 w-4 text-teal" />
                  KYC Verified Partner
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-ink">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {therapist.ratingAvg.toFixed(2)} ({therapist.reviewCount}{" "}
                  reviews)
                </span>
                <span className="text-xs text-ink-muted">
                  {therapist.completedBookingsCount} completed home visits
                </span>
              </div>

              <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
                {therapist.displayName}
              </h1>
              <p className="mt-1.5 text-base font-medium text-azure-deep">
                {therapist.headline}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                {therapist.bio}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <MapPin className="h-4 w-4 text-azure" />
                <span className="font-semibold text-ink">
                  Home-Visit Coverage ({therapist.city} ·{" "}
                  {therapist.coverageRadiusKm} km radius):
                </span>
                {therapist.serviceAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded-full border border-border-soft bg-canvas px-2.5 py-0.5 text-ink-secondary"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href={`/consultations?therapistId=${therapist.id}`}
                className="kokuro-btn-primary inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                <MessageSquareHeart className="h-4 w-4" />
                Consult with {therapist.displayName.split(" ")[0]}
              </Link>
              <a
                href="#service-menu"
                className="kokuro-btn-secondary inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold"
              >
                Jump to Service Menu
              </a>
            </div>
          </div>

          {/* Weekly Availability Strip */}
          {therapist.availabilities.length > 0 && (
            <div className="mt-8 border-t border-border-soft pt-6">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <Calendar className="h-3.5 w-3.5 text-teal" />
                Weekly Home-Visit Schedule
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {therapist.availabilities.map((slot) => (
                  <div
                    key={slot.dayOfWeek}
                    className="rounded-xl border border-border-soft bg-canvas px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-ink">
                      {DAY_LABELS[slot.dayOfWeek]}
                    </span>{" "}
                    <span className="font-mono text-ink-muted">
                      {slot.startTime}–{slot.endTime}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Service Menu */}
        <section id="service-menu" className="mt-12">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Services offered by {therapist.displayName}
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {therapist.services.map((svc) => (
              <article
                key={svc.therapistServiceId}
                className="kokuro-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-azure-deep">
                      {svc.category.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink-muted">
                      <Clock className="h-3.5 w-3.5" />
                      {svc.durationMinutes} min
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-2xl font-semibold text-ink">
                    <Link
                      href={`/services/${svc.serviceSlug}`}
                      className="hover:text-azure-deep"
                    >
                      {svc.serviceName}
                    </Link>
                  </h3>
                  <p className="mt-2 text-sm text-ink-muted">
                    {svc.notes ?? svc.shortDescription}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border-soft pt-4">
                  <span className="font-mono text-lg font-semibold text-ink">
                    {formatIdr(svc.priceIdr)}
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/consultations?therapistId=${therapist.id}&serviceId=${svc.serviceId}`}
                      className="kokuro-btn-secondary rounded-full px-3.5 py-2 text-xs font-semibold"
                    >
                      Consult
                    </Link>
                    <Link
                      href={`/book?therapistServiceId=${svc.therapistServiceId}`}
                      className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      Book Now
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Portfolio Gallery */}
        {therapist.portfolioItems.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-3xl font-semibold text-ink">
              Portfolio Showcase
            </h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {therapist.portfolioItems.map((item) => (
                <figure
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-border-soft bg-surface"
                >
                  <div className="relative h-56 w-full bg-surface-soft">
                    <Image
                      src={item.imageUrl}
                      alt={item.title}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <figcaption className="p-4">
                    <p className="font-semibold text-ink">{item.title}</p>
                    {item.caption && (
                      <p className="mt-1 text-xs text-ink-muted">
                        {item.caption}
                      </p>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Verified Reviews */}
        <section className="mt-14">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Verified Customer Reviews
          </h2>
          {therapist.reviews.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border-soft bg-surface p-6 text-sm text-ink-muted">
              Verified reviews appear here after customers complete a home
              appointment with {therapist.displayName}.
            </div>
          ) : (
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {therapist.reviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-2xl border border-border-soft bg-surface p-6"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink">
                      {review.customerName}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {review.rating}.0
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                    &ldquo;{review.comment}&rdquo;
                  </p>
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
