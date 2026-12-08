"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Briefcase,
  Calendar,
  FileCheck2,
  KeyRound,
  Lock,
  MessageSquareHeart,
  PlusCircle,
  Send,
  Sparkles,
  Wallet,
} from "lucide-react";
import { formatIdr } from "@/lib/domain";

const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

type StudioTab = "visits" | "services" | "profile" | "kyc" | "earnings";

export interface TherapistStudioProps {
  profile: {
    id: string;
    slug: string;
    displayName: string;
    headline: string;
    bio: string;
    yearsExperience: number;
    city: string;
    serviceAreas: string;
    coverageRadiusKm: number;
    verificationStatus: string;
    rejectionReason: string | null;
    isAcceptingBookings: boolean;
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
  };
  bookings: {
    id: string;
    bookingCode: string;
    status: string;
    scheduledStart: string;
    serviceName: string;
    customerName: string;
    areaLabel: string;
    exactAddress: string;
    addressNotes: string | null;
    isAddressMasked: boolean;
    grossAmountIdr: number;
    platformFeeIdr: number;
    therapistNetIdr: number;
    commissionBps: number;
  }[];
  categories: { id: string; name: string; slug: string }[];
  catalogServices: {
    id: string;
    name: string;
    categoryName: string;
    durationMinutes: number;
    minPriceIdr: number;
    maxPriceIdr: number;
    suggestedPriceIdr: number;
    adopted: {
      id: string;
      priceIdr: number;
      durationMinutes: number;
      notes: string;
      isActive: boolean;
    } | null;
  }[];
  proposals: {
    id: string;
    name: string;
    categoryLabel: string;
    durationMinutes: number;
    proposedPriceIdr: number;
    status: string;
    reviewNote: string | null;
    createdAt: string;
  }[];
  documents: {
    id: string;
    type: string;
    title: string;
    status: string;
    reviewNote: string | null;
    createdAt: string;
  }[];
  availabilities: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }[];
  wallet: {
    totalEarnedIdr: number;
    totalPaidOutIdr: number;
    pendingPayoutIdr: number;
    availableBalanceIdr: number;
  };
  payouts: {
    id: string;
    amountIdr: number;
    bankName: string;
    status: string;
    reviewNote: string | null;
    createdAt: string;
  }[];
  recentLedger: {
    id: string;
    entryType: string;
    direction: string;
    amountIdr: number;
    description: string;
    createdAt: string;
  }[];
  consultationCount: number;
}

export function TherapistStudioClient({
  profile,
  bookings,
  categories,
  catalogServices,
  proposals,
  documents,
  availabilities,
  wallet,
  payouts,
  recentLedger,
  consultationCount,
}: TherapistStudioProps) {
  const router = useRouter();
  const [tab, setTab] = useState<StudioTab>("visits");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Arrival PIN inputs keyed by bookingId
  const [pinByBooking, setPinByBooking] = useState<Record<string, string>>({});

  // Adopt service state
  const [selectedServiceId, setSelectedServiceId] = useState(
    catalogServices[0]?.id ?? ""
  );
  const selectedCatalogService = catalogServices.find(
    (s) => s.id === selectedServiceId
  );
  const [adoptPrice, setAdoptPrice] = useState(
    String(
      selectedCatalogService?.adopted?.priceIdr ??
        selectedCatalogService?.suggestedPriceIdr ??
        250000
    )
  );
  const [adoptDuration, setAdoptDuration] = useState(
    String(
      selectedCatalogService?.adopted?.durationMinutes ??
        selectedCatalogService?.durationMinutes ??
        90
    )
  );
  const [adoptNotes, setAdoptNotes] = useState(
    selectedCatalogService?.adopted?.notes ?? ""
  );

  // New Service Proposal state
  const [proposalCategoryId, setProposalCategoryId] = useState(
    categories[0]?.id ?? "__NEW__"
  );
  const [proposedCategoryName, setProposedCategoryName] = useState("");
  const [proposalName, setProposalName] = useState("");
  const [proposalDescription, setProposalDescription] = useState("");
  const [proposalDuration, setProposalDuration] = useState("75");
  const [proposalPrice, setProposalPrice] = useState("350000");
  const [proposalRationale, setProposalRationale] = useState("");

  // Profile & Availability state
  const [profileForm, setProfileForm] = useState(profile);
  const [schedule, setSchedule] = useState(availabilities);

  // KYC form state
  const [kycType, setKycType] = useState<
    "NATIONAL_ID" | "CERTIFICATION" | "PORTFOLIO_SAMPLE" | "SELFIE_WITH_ID"
  >("CERTIFICATION");
  const [kycTitle, setKycTitle] = useState("");
  const [kycUrl, setKycUrl] = useState("/images/nail-hero.png");

  // Payout form state
  const [payoutAmount, setPayoutAmount] = useState(
    String(Math.max(50000, wallet.availableBalanceIdr))
  );
  const [payoutBank, setPayoutBank] = useState(profile.bankName || "BCA");
  const [payoutAccount, setPayoutAccount] = useState(profile.bankAccountNumber);
  const [payoutHolder, setPayoutHolder] = useState(
    profile.bankAccountHolder || profile.displayName
  );

  function notify(msg: string | null, err: string | null = null) {
    setMessage(msg);
    setError(err);
  }

  async function handleAdvanceBooking(
    bookingId: string,
    nextStatus: string,
    arrivalPin?: string
  ) {
    setBusy(true);
    notify(null, null);
    try {
      const res = await fetch(`/api/therapist/bookings/${bookingId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nextStatus,
          ...(arrivalPin ? { arrivalPin } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(null, data.error ?? "Unable to update booking status");
        return;
      }
      notify(`Appointment updated to ${nextStatus}.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAdoptService(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    notify(null, null);
    try {
      const res = await fetch("/api/therapist/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedServiceId,
          priceIdr: Number.parseInt(adoptPrice, 10),
          durationMinutes: Number.parseInt(adoptDuration, 10),
          notes: adoptNotes,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(null, data.error ?? "Unable to save service offering");
        return;
      }
      notify("Service menu updated successfully.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleProposalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    notify(null, null);
    try {
      const isNewCategory = proposalCategoryId === "__NEW__";
      const res = await fetch("/api/therapist/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: isNewCategory ? null : proposalCategoryId,
          proposedCategoryName: isNewCategory ? proposedCategoryName : null,
          name: proposalName,
          description: proposalDescription,
          durationMinutes: Number.parseInt(proposalDuration, 10),
          proposedPriceIdr: Number.parseInt(proposalPrice, 10),
          rationale: proposalRationale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = data.details
          ? Object.values(data.details as Record<string, string[]>)
              .flat()
              .find(Boolean)
          : null;
        notify(null, detail ?? data.error ?? "Unable to submit proposal");
        return;
      }
      setProposalName("");
      setProposalDescription("");
      setProposalRationale("");
      setProposedCategoryName("");
      notify(
        "New service proposal submitted! Super Admin will review and approve or decline it."
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    notify(null, null);
    try {
      const res = await fetch("/api/therapist/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profileForm.displayName,
          headline: profileForm.headline,
          bio: profileForm.bio,
          yearsExperience: Number(profileForm.yearsExperience),
          city: profileForm.city,
          serviceAreas: profileForm.serviceAreas,
          coverageRadiusKm: Number(profileForm.coverageRadiusKm),
          isAcceptingBookings: profileForm.isAcceptingBookings,
          bankName: profileForm.bankName,
          bankAccountNumber: profileForm.bankAccountNumber,
          bankAccountHolder: profileForm.bankAccountHolder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(null, data.error ?? "Unable to update profile");
        return;
      }
      notify("Profile & home-visit coverage updated.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleScheduleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    notify(null, null);
    try {
      const res = await fetch("/api/therapist/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slots: schedule }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(null, data.error ?? "Unable to update weekly schedule");
        return;
      }
      notify("Weekly availability saved.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleKycSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    notify(null, null);
    try {
      const res = await fetch("/api/therapist/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: kycType,
          title: kycTitle,
          fileUrl: kycUrl,
          submitForReview: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(null, data.error ?? "Unable to submit KYC document");
        return;
      }
      setKycTitle("");
      notify("KYC document submitted for Operations verification.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePayoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    notify(null, null);
    try {
      const res = await fetch("/api/therapist/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountIdr: Number.parseInt(payoutAmount, 10),
          bankName: payoutBank,
          bankAccountNumber: payoutAccount,
          bankAccountHolder: payoutHolder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(null, data.error ?? "Unable to request payout");
        return;
      }
      notify("Payout request submitted to Kokuro Finance!");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Studio Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["visits", "Home Visits", Calendar],
              ["services", "Services & Proposals", Sparkles],
              ["profile", "Profile & Hours", Briefcase],
              ["kyc", "KYC Verification", FileCheck2],
              ["earnings", "Earnings & Payouts", Wallet],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              id={`therapist-tab-${id}`}
              type="button"
              onClick={() => {
                setTab(id);
                notify(null, null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                tab === id
                  ? "bg-ink text-white"
                  : "border border-border-soft bg-surface text-ink-secondary hover:border-azure"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <Link
          href="/consultations"
          className="kokuro-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
        >
          <MessageSquareHeart className="h-3.5 w-3.5 text-teal" />
          Consultations ({consultationCount})
        </Link>
      </div>

      {message && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* TAB 1: HOME VISITS */}
      {tab === "visits" && (
        <section className="space-y-4">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Assigned Home Appointments
          </h2>
          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-border-soft bg-surface p-8 text-sm text-ink-muted">
              No appointments yet. Ensure your KYC is verified and catalog
              services are enabled.
            </div>
          ) : (
            bookings.map((b) => (
              <article
                key={b.id}
                className="rounded-2xl border border-border-soft bg-surface p-6"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-azure-deep">
                        {b.bookingCode}
                      </span>
                      <span className="rounded-full bg-surface-soft px-3 py-0.5 font-mono text-xs font-semibold text-ink">
                        {b.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-2xl font-semibold text-ink">
                      {b.serviceName} — {b.customerName}
                    </h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      Scheduled: {b.scheduledStart.slice(0, 16).replace("T", " ")}{" "}
                      UTC · {b.areaLabel}
                    </p>
                    <p className="mt-2 text-xs text-ink-secondary">
                      {b.isAddressMasked ? (
                        <span className="inline-flex items-center gap-1 text-ink-muted">
                          <Lock className="h-3.5 w-3.5 text-teal" />
                          {b.exactAddress}
                        </span>
                      ) : (
                        <>
                          <strong>Address:</strong> {b.exactAddress}
                          {b.addressNotes ? ` (${b.addressNotes})` : ""}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2 lg:items-end">
                    <div className="text-xs lg:text-right">
                      <p className="text-ink-muted">
                        Gross {formatIdr(b.grossAmountIdr)} · Fee{" "}
                        {(b.commissionBps / 100).toFixed(0)}% (
                        {formatIdr(b.platformFeeIdr)})
                      </p>
                      <p className="font-mono text-base font-semibold text-teal">
                        Your Net: {formatIdr(b.therapistNetIdr)}
                      </p>
                    </div>

                    {/* Lifecycle Action Controls */}
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {b.status === "CONFIRMED" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdvanceBooking(b.id, "THERAPIST_EN_ROUTE")
                          }
                          className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          Mark En Route
                        </button>
                      )}

                      {b.status === "THERAPIST_EN_ROUTE" && (
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                            <input
                              type="text"
                              maxLength={4}
                              placeholder="4-digit PIN"
                              value={pinByBooking[b.id] ?? ""}
                              onChange={(e) =>
                                setPinByBooking((prev) => ({
                                  ...prev,
                                  [b.id]: e.target.value,
                                }))
                              }
                              className="w-32 rounded-full border border-border-strong bg-canvas py-1.5 pl-8 pr-3 font-mono text-xs text-ink"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAdvanceBooking(
                                b.id,
                                "ARRIVED",
                                pinByBooking[b.id]
                              )
                            }
                            className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
                          >
                            Verify Arrival PIN
                          </button>
                        </div>
                      )}

                      {b.status === "ARRIVED" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdvanceBooking(b.id, "IN_PROGRESS")
                          }
                          className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          Start Treatment
                        </button>
                      )}

                      {b.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdvanceBooking(b.id, "COMPLETED")
                          }
                          className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          Mark Completed
                        </button>
                      )}

                      <Link
                        href={`/bookings/${b.id}`}
                        className="kokuro-btn-secondary rounded-full px-4 py-2 text-xs font-semibold"
                      >
                        Details / SOS
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 2: SERVICES & NEW SERVICE PROPOSALS */}
      {tab === "services" && (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Adopt Catalog Service */}
          <section className="rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Adopt Approved Catalog Services
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Set your own rate within Kokuro&apos;s approved pricing range so
              customers can pick you for these services.
            </p>

            <form onSubmit={handleAdoptService} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Catalog Service
                </label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedServiceId(nextId);
                    const found = catalogServices.find((s) => s.id === nextId);
                    if (found) {
                      setAdoptPrice(
                        String(
                          found.adopted?.priceIdr ?? found.suggestedPriceIdr
                        )
                      );
                      setAdoptDuration(
                        String(
                          found.adopted?.durationMinutes ??
                            found.durationMinutes
                        )
                      );
                      setAdoptNotes(found.adopted?.notes ?? "");
                    }
                  }}
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
                >
                  {catalogServices.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      [{svc.categoryName}] {svc.name}
                      {svc.adopted ? " (Active)" : ""}
                    </option>
                  ))}
                </select>
                {selectedCatalogService && (
                  <p className="mt-1 text-xs text-ink-muted">
                    Guide range: {formatIdr(selectedCatalogService.minPriceIdr)}{" "}
                    – {formatIdr(selectedCatalogService.maxPriceIdr)}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Your Price (IDR)
                  </label>
                  <input
                    type="number"
                    required
                    value={adoptPrice}
                    onChange={(e) => setAdoptPrice(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    required
                    value={adoptDuration}
                    onChange={(e) => setAdoptDuration(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Your Artist Note (shown to customers)
                </label>
                <textarea
                  rows={2}
                  value={adoptNotes}
                  onChange={(e) => setAdoptNotes(e.target.value)}
                  placeholder="Highlight tools, brands, or unique style details..."
                  className="mt-1 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="kokuro-btn-primary rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save to My Service Menu"}
              </button>
            </form>
          </section>

          {/* Propose Brand-New Service to Super Admin */}
          <section className="rounded-3xl border border-border-strong bg-surface p-6 lg:col-span-6">
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink">
              <PlusCircle className="h-5 w-5 text-teal" />
              Propose a New Beauty Service
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Offer a beauty treatment not yet listed on Kokuro? Submit it for
              Super Admin approval — approved services go live automatically!
            </p>

            <form onSubmit={handleProposalSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Category
                </label>
                <select
                  value={proposalCategoryId}
                  onChange={(e) => setProposalCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__NEW__">
                    + Propose a Brand-New Beauty Category
                  </option>
                </select>
              </div>

              {proposalCategoryId === "__NEW__" && (
                <input
                  type="text"
                  required
                  value={proposedCategoryName}
                  onChange={(e) => setProposedCategoryName(e.target.value)}
                  placeholder="New category name (e.g. Bridal Henna & Body Art)"
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
                />
              )}

              <input
                id="proposal-name-input"
                type="text"
                required
                value={proposalName}
                onChange={(e) => setProposalName(e.target.value)}
                placeholder="New service name (e.g. Korean Glass-Skin Gua Sha)"
                className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />

              <textarea
                required
                rows={2}
                value={proposalDescription}
                onChange={(e) => setProposalDescription(e.target.value)}
                placeholder="Describe the treatment steps, hygiene kit, and expected results..."
                className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="number"
                  required
                  value={proposalPrice}
                  onChange={(e) => setProposalPrice(e.target.value)}
                  placeholder="Proposed price (IDR)"
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink"
                />
                <input
                  type="number"
                  required
                  value={proposalDuration}
                  onChange={(e) => setProposalDuration(e.target.value)}
                  placeholder="Duration (min)"
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink"
                />
              </div>

              <textarea
                required
                rows={2}
                value={proposalRationale}
                onChange={(e) => setProposalRationale(e.target.value)}
                placeholder="Why should Kokuro add this service? (customer demand, unique skill)"
                className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />

              <button
                id="proposal-submit-btn"
                type="submit"
                disabled={busy}
                className="kokuro-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {busy ? "Submitting..." : "Submit Proposal to Super Admin"}
              </button>
            </form>
          </section>

          {/* Submitted Proposals Tracker */}
          <section className="rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-12">
            <h3 className="font-display text-2xl font-semibold text-ink">
              Your Service Proposals ({proposals.length})
            </h3>
            {proposals.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">
                You have not proposed any new services yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {proposals.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-2 rounded-2xl border border-border-soft bg-canvas p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-semibold text-azure-deep">
                        {p.categoryLabel} · {p.durationMinutes} min ·{" "}
                        {formatIdr(p.proposedPriceIdr)}
                      </p>
                      <p className="font-semibold text-ink">{p.name}</p>
                      {p.reviewNote && (
                        <p className="mt-1 text-xs text-ink-muted">
                          Super Admin Note: {p.reviewNote}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-surface-soft px-3 py-1 font-mono text-xs font-semibold text-ink">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PROFILE & WEEKLY AVAILABILITY */}
      {tab === "profile" && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleProfileSave}
            className="space-y-4 rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-7"
          >
            <h2 className="font-display text-2xl font-semibold text-ink">
              Public Artist Profile &amp; Coverage Area
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                value={profileForm.displayName}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, displayName: e.target.value })
                }
                placeholder="Display Name"
                className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />
              <input
                type="number"
                required
                value={profileForm.yearsExperience}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    yearsExperience: Number(e.target.value),
                  })
                }
                placeholder="Years Experience"
                className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
            <input
              type="text"
              required
              value={profileForm.headline}
              onChange={(e) =>
                setProfileForm({ ...profileForm, headline: e.target.value })
              }
              placeholder="Headline"
              className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
            />
            <textarea
              rows={3}
              required
              value={profileForm.bio}
              onChange={(e) =>
                setProfileForm({ ...profileForm, bio: e.target.value })
              }
              className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                value={profileForm.city}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, city: e.target.value })
                }
                placeholder="Primary City"
                className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />
              <input
                type="number"
                required
                value={profileForm.coverageRadiusKm}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    coverageRadiusKm: Number(e.target.value),
                  })
                }
                placeholder="Radius (km)"
                className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
            <input
              type="text"
              required
              value={profileForm.serviceAreas}
              onChange={(e) =>
                setProfileForm({ ...profileForm, serviceAreas: e.target.value })
              }
              placeholder="Districts covered (comma-separated)"
              className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
              <input
                type="checkbox"
                checked={profileForm.isAcceptingBookings}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    isAcceptingBookings: e.target.checked,
                  })
                }
              />
              Accepting new home-service bookings
            </label>
            <button
              type="submit"
              disabled={busy}
              className="kokuro-btn-primary rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              Save Profile Changes
            </button>
          </form>

          <form
            onSubmit={handleScheduleSave}
            className="space-y-3 rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-5"
          >
            <h2 className="font-display text-2xl font-semibold text-ink">
              Weekly Home-Visit Hours
            </h2>
            {schedule.map((slot, index) => (
              <div
                key={slot.dayOfWeek}
                className="flex items-center justify-between gap-2 rounded-xl border border-border-soft bg-canvas px-3 py-2 text-xs"
              >
                <label className="flex items-center gap-2 font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={slot.isActive}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[index] = { ...slot, isActive: e.target.checked };
                      setSchedule(next);
                    }}
                  />
                  {DAY_LABELS[slot.dayOfWeek].slice(0, 3)}
                </label>
                <div className="flex items-center gap-1.5 font-mono">
                  <input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[index] = { ...slot, startTime: e.target.value };
                      setSchedule(next);
                    }}
                    className="rounded border border-border-strong bg-surface px-1.5 py-1"
                  />
                  <span>–</span>
                  <input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[index] = { ...slot, endTime: e.target.value };
                      setSchedule(next);
                    }}
                    className="rounded border border-border-strong bg-surface px-1.5 py-1"
                  />
                </div>
              </div>
            ))}
            <button
              type="submit"
              disabled={busy}
              className="kokuro-btn-primary rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              Save Weekly Schedule
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: KYC VERIFICATION */}
      {tab === "kyc" && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleKycSubmit}
            className="space-y-4 rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Submit KYC &amp; Certifications
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-ink">
                <BadgeCheck className="h-3.5 w-3.5 text-teal" />
                {profile.verificationStatus}
              </span>
            </div>
            {profile.rejectionReason && (
              <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                Previous review note: {profile.rejectionReason}
              </p>
            )}
            <select
              value={kycType}
              onChange={(e) =>
                setKycType(
                  e.target.value as
                    | "NATIONAL_ID"
                    | "CERTIFICATION"
                    | "PORTFOLIO_SAMPLE"
                    | "SELFIE_WITH_ID"
                )
              }
              className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="NATIONAL_ID">National ID (KTP)</option>
              <option value="CERTIFICATION">Beauty Certification</option>
              <option value="SELFIE_WITH_ID">Selfie with ID</option>
              <option value="PORTFOLIO_SAMPLE">Portfolio Evidence</option>
            </select>
            <input
              type="text"
              required
              value={kycTitle}
              onChange={(e) => setKycTitle(e.target.value)}
              placeholder="Document title (e.g. Nail Tech Diploma 2025)"
              className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
            />
            <input
              type="text"
              required
              value={kycUrl}
              onChange={(e) => setKycUrl(e.target.value)}
              placeholder="Document asset path or https:// URL"
              className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
            />
            <button
              type="submit"
              disabled={busy}
              className="kokuro-btn-primary rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              Upload &amp; Request Verification
            </button>
          </form>

          <section className="rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6">
            <h3 className="font-display text-2xl font-semibold text-ink">
              Submitted Documents ({documents.length})
            </h3>
            <div className="mt-4 space-y-2.5">
              {documents.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-border-soft bg-canvas p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">{d.title}</p>
                    <p className="text-ink-muted">{d.type}</p>
                  </div>
                  <span className="rounded-full bg-surface-soft px-2.5 py-1 font-mono font-semibold text-ink">
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: EARNINGS & PAYOUTS */}
      {tab === "earnings" && (
        <div className="grid gap-8 lg:grid-cols-12">
          <section className="space-y-4 rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Request Payout Withdrawal
            </h2>
            <p className="text-xs text-ink-muted">
              Available balance:{" "}
              <strong className="font-mono text-ink">
                {formatIdr(wallet.availableBalanceIdr)}
              </strong>{" "}
              (Total earned: {formatIdr(wallet.totalEarnedIdr)} · Pending:{" "}
              {formatIdr(wallet.pendingPayoutIdr)})
            </p>
            <form onSubmit={handlePayoutSubmit} className="space-y-3">
              <input
                type="number"
                required
                min={50000}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="Withdrawal amount (IDR)"
                className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={payoutBank}
                  onChange={(e) => setPayoutBank(e.target.value)}
                  placeholder="Bank Name (e.g. BCA)"
                  className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
                />
                <input
                  type="text"
                  required
                  value={payoutAccount}
                  onChange={(e) => setPayoutAccount(e.target.value)}
                  placeholder="Account Number"
                  className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink"
                />
              </div>
              <input
                type="text"
                required
                value={payoutHolder}
                onChange={(e) => setPayoutHolder(e.target.value)}
                placeholder="Account Holder Name"
                className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />
              <button
                type="submit"
                disabled={busy || wallet.availableBalanceIdr < 50000}
                className="kokuro-btn-primary rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                Submit Payout Request
              </button>
            </form>

            <div className="pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Payout History ({payouts.length})
              </h3>
              <div className="mt-2 space-y-2">
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-border-soft bg-canvas px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-mono font-semibold text-ink">
                        {formatIdr(p.amountIdr)} · {p.bankName}
                      </p>
                      {p.reviewNote && (
                        <p className="text-ink-muted">{p.reviewNote}</p>
                      )}
                    </div>
                    <span className="rounded-full bg-surface-soft px-2.5 py-0.5 font-mono font-semibold text-ink">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Immutable Earnings Ledger
            </h2>
            <div className="mt-4 space-y-2.5">
              {recentLedger.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No ledger entries recorded yet.
                </p>
              ) : (
                recentLedger.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-xl border border-border-soft bg-canvas p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-mono font-semibold text-ink">
                        {entry.entryType}
                      </p>
                      <p className="text-ink-muted">{entry.description}</p>
                    </div>
                    <span
                      className={`font-mono font-semibold ${
                        entry.direction === "DEBIT"
                          ? "text-red-600"
                          : "text-teal"
                      }`}
                    >
                      {entry.direction === "DEBIT" ? "-" : "+"}
                      {formatIdr(entry.amountIdr)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
