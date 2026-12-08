import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TherapistVerificationStatus } from "@prisma/client";
import { BookingCheckoutClient } from "@/components/booking/BookingCheckoutClient";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser } from "@/lib/auth";
import { STANDARD_TRAVEL_FEE_IDR } from "@/lib/bookings";
import { resolveCommissionRate } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Book a Home Beauty Visit",
};

interface BookPageProps {
  searchParams: Promise<{ therapistServiceId?: string }>;
}

export default async function BookPage({ searchParams }: BookPageProps) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const nextQuery = sp.therapistServiceId
    ? `/book?therapistServiceId=${encodeURIComponent(sp.therapistServiceId)}`
    : "/book";

  if (!user) {
    redirect(`/auth/login?next=${encodeURIComponent(nextQuery)}`);
  }

  if (user.role !== "CUSTOMER") {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="mx-auto max-w-2xl flex-1 px-4 py-16 text-center">
          <h1 className="font-display text-4xl font-semibold text-ink">
            Customer Account Required
          </h1>
          <p className="mt-3 text-sm text-ink-muted">
            You are signed in as <strong>{user.role}</strong>. Please sign in
            with a Customer account to book a home-service beauty visit.
          </p>
          <Link
            href="/explore"
            className="kokuro-btn-primary mt-6 inline-flex rounded-full px-6 py-3 text-sm font-semibold"
          >
            Back to Explore
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const offering = sp.therapistServiceId
    ? await prisma.therapistService.findFirst({
        where: {
          id: sp.therapistServiceId,
          isActive: true,
          service: { isActive: true },
          therapist: {
            verificationStatus: TherapistVerificationStatus.VERIFIED,
            isAcceptingBookings: true,
          },
        },
        include: {
          service: {
            include: { category: { select: { id: true, name: true } } },
          },
          therapist: true,
        },
      })
    : null;

  if (!offering) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="mx-auto max-w-2xl flex-1 px-4 py-16 text-center">
          <h1 className="font-display text-4xl font-semibold text-ink">
            Select a Service &amp; Therapist First
          </h1>
          <p className="mt-3 text-sm text-ink-muted">
            Choose any beauty service from the catalog and pick your preferred
            verified therapist to schedule a home appointment.
          </p>
          <Link
            href="/explore"
            className="kokuro-btn-primary mt-6 inline-flex rounded-full px-6 py-3 text-sm font-semibold"
          >
            Explore Services
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const { commissionBps } = await prisma.$transaction((tx) =>
    resolveCommissionRate(tx, offering.service.categoryId)
  );

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-border-soft pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Home-Service Appointment Checkout
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
            Schedule Your Home Beauty Visit
          </h1>
        </div>

        <BookingCheckoutClient
          offering={{
            id: offering.id,
            priceIdr: offering.priceIdr,
            durationMinutes: offering.durationMinutes,
            notes: offering.notes,
            service: {
              id: offering.service.id,
              slug: offering.service.slug,
              name: offering.service.name,
              categoryName: offering.service.category.name,
            },
            therapist: {
              id: offering.therapist.id,
              slug: offering.therapist.slug,
              displayName: offering.therapist.displayName,
              headline: offering.therapist.headline,
              city: offering.therapist.city,
              serviceAreas: offering.therapist.serviceAreas,
              baseLatitude: offering.therapist.baseLatitude ?? -6.2607,
              baseLongitude: offering.therapist.baseLongitude ?? 106.8132,
            },
          }}
          travelFeeIdr={STANDARD_TRAVEL_FEE_IDR}
          commissionBps={commissionBps}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
