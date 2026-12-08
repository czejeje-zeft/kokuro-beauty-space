"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardCheck,
  Percent,
  ScrollText,
  ShieldAlert,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { formatIdr } from "@/lib/domain";

type AdminTab =
  | "proposals"
  | "kyc"
  | "catalog"
  | "payouts"
  | "safety"
  | "users"
  | "audit";

export interface AdminControlCenterProps {
  currentAdmin: {
    id: string;
    role: string;
    canReviewProposals: boolean;
    canVerifyKyc: boolean;
    canManagePayouts: boolean;
    canManageGovernance: boolean;
  };
  proposals: {
    id: string;
    name: string;
    description: string;
    rationale: string;
    durationMinutes: number;
    proposedPriceIdr: number;
    categoryLabel: string;
    therapistName: string;
    status: string;
    reviewNote: string | null;
    createdAt: string;
  }[];
  therapists: {
    id: string;
    displayName: string;
    headline: string;
    city: string;
    serviceAreas: string;
    verificationStatus: string;
    documentCount: number;
    pendingDocCount: number;
    completedBookingsCount: number;
  }[];
  categories: {
    id: string;
    name: string;
    slug: string;
    serviceCount: number;
    defaultCommissionBps: number | null;
  }[];
  commissionRules: {
    id: string;
    name: string;
    categoryName: string;
    commissionBps: number;
    isActive: boolean;
  }[];
  payouts: {
    id: string;
    therapistName: string;
    amountIdr: number;
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
    status: string;
    transferReference: string | null;
    createdAt: string;
  }[];
  safetyIncidents: {
    id: string;
    bookingCode: string;
    reporterName: string;
    severity: string;
    category: string;
    description: string;
    status: string;
    resolutionNote: string | null;
    createdAt: string;
  }[];
  users: {
    id: string;
    fullName: string;
    email: string;
    role: string;
    isActive: boolean;
    createdAt: string;
  }[];
  auditLogs: {
    id: string;
    actorName: string;
    actorRole: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata: string | null;
    createdAt: string;
  }[];
}

export function AdminControlCenterClient({
  currentAdmin,
  proposals,
  therapists,
  categories,
  commissionRules,
  payouts,
  safetyIncidents,
  users,
  auditLogs,
}: AdminControlCenterProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("proposals");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [proposalNotes, setProposalNotes] = useState<Record<string, string>>(
    {}
  );
  const [kycNotes, setKycNotes] = useState<Record<string, string>>({});
  const [safetyNotes, setSafetyNotes] = useState<Record<string, string>>({});
  const [auditSearch, setAuditSearch] = useState("");

  // New Category & Commission Rule form state
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catCommBps, setCatCommBps] = useState("1500");

  const [ruleName, setRuleName] = useState("");
  const [ruleCategoryId, setRuleCategoryId] = useState("__GLOBAL__");
  const [ruleBps, setRuleBps] = useState("1500");

  function setStatus(ok: string | null, err: string | null = null) {
    setNotice(ok);
    setError(err);
  }

  async function handleProposalDecision(
    id: string,
    decision: "APPROVED" | "DECLINED"
  ) {
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch(`/api/admin/proposals/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: proposalNotes[id] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to review proposal");
        return;
      }
      setStatus(
        decision === "APPROVED"
          ? "Proposal approved and published directly to the live catalog!"
          : "Proposal declined with feedback."
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleKycDecision(
    therapistId: string,
    decision: "VERIFIED" | "REJECTED" | "SUSPENDED"
  ) {
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch(`/api/admin/therapists/${therapistId}/kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: kycNotes[therapistId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to update therapist KYC");
        return;
      }
      setStatus(`Therapist status updated to ${decision}.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName,
          description: catDesc,
          defaultCommissionBps: Number.parseInt(catCommBps, 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to create category");
        return;
      }
      setCatName("");
      setCatDesc("");
      setStatus("New beauty category published.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCommissionRule(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch("/api/admin/commissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ruleName,
          categoryId: ruleCategoryId === "__GLOBAL__" ? null : ruleCategoryId,
          commissionBps: Number.parseInt(ruleBps, 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to save commission rule");
        return;
      }
      setRuleName("");
      setStatus("Commission rule updated and activated.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePayoutDecision(
    payoutId: string,
    decision: "APPROVED" | "PAID" | "REJECTED"
  ) {
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch(`/api/admin/payouts/${payoutId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to update payout");
        return;
      }
      setStatus(
        decision === "PAID"
          ? "Payout marked PAID and PAYOUT_DEBIT posted to ledger."
          : `Payout marked ${decision}.`
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSafetyUpdate(
    incidentId: string,
    status: "ACKNOWLEDGED" | "INVESTIGATING" | "RESOLVED"
  ) {
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch(`/api/admin/safety/${incidentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          resolutionNote: safetyNotes[incidentId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to update safety alert");
        return;
      }
      setStatus(`Safety incident marked ${status}.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUserUpdate(
    userId: string,
    payload: { role?: string; isActive?: boolean }
  ) {
    setBusy(true);
    setStatus(null, null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(null, data.error ?? "Unable to update user");
        return;
      }
      setStatus("User account governance updated.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const filteredAuditLogs = auditLogs.filter((log) => {
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return `${log.action} ${log.entityType} ${log.actorName} ${log.metadata ?? ""}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Control Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-soft pb-4">
        {(
          [
            ["proposals", "Service Proposals", ClipboardCheck],
            ["kyc", "Therapist KYC", UserCheck],
            ["catalog", "Catalog & Commission", Percent],
            ["payouts", "Payouts", Wallet],
            ["safety", "Safety SOS Desk", ShieldAlert],
            ["users", "Users & Roles", Users],
            ["audit", "Audit Logs", ScrollText],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            id={`admin-tab-${id}`}
            type="button"
            onClick={() => {
              setTab(id);
              setStatus(null, null);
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

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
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

      {/* TAB 1: SERVICE PROPOSALS */}
      {tab === "proposals" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-3xl font-semibold text-ink">
              Therapist New Service Proposals
            </h2>
            {!currentAdmin.canReviewProposals && (
              <span className="rounded-full bg-surface-soft px-3 py-1 text-xs font-medium text-ink-muted">
                Read-only · Super Admin required to approve/decline
              </span>
            )}
          </div>

          {proposals.length === 0 ? (
            <div className="rounded-2xl border border-border-soft bg-surface p-8 text-sm text-ink-muted">
              No service proposals submitted yet.
            </div>
          ) : (
            proposals.map((p) => (
              <article
                key={p.id}
                className="rounded-2xl border border-border-soft bg-surface p-6"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-azure-deep">
                        {p.categoryLabel}
                      </span>
                      <span className="text-ink-muted">
                        Proposed by <strong>{p.therapistName}</strong>
                      </span>
                      <span className="rounded-full bg-surface-soft px-2.5 py-0.5 font-mono font-semibold text-ink">
                        {p.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-2xl font-semibold text-ink">
                      {p.name}
                    </h3>
                    <p className="mt-2 text-sm text-ink-secondary">
                      {p.description}
                    </p>
                    <p className="mt-2 text-xs text-ink-muted">
                      <strong>Rationale:</strong> {p.rationale}
                    </p>
                    <p className="mt-2 font-mono text-xs font-semibold text-ink">
                      Proposed Price: {formatIdr(p.proposedPriceIdr)} ·{" "}
                      {p.durationMinutes} min
                    </p>
                    {p.reviewNote && (
                      <p className="mt-2 text-xs text-ink-muted">
                        Review Note: {p.reviewNote}
                      </p>
                    )}
                  </div>

                  {p.status === "PENDING" && currentAdmin.canReviewProposals && (
                    <div className="flex w-full flex-col gap-2 lg:w-72">
                      <input
                        type="text"
                        placeholder="Optional review feedback..."
                        value={proposalNotes[p.id] ?? ""}
                        onChange={(e) =>
                          setProposalNotes((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-border-strong bg-canvas px-3 py-2 text-xs text-ink"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleProposalDecision(p.id, "APPROVED")
                          }
                          className="kokuro-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleProposalDecision(p.id, "DECLINED")
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Decline
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 2: THERAPIST KYC QUEUE */}
      {tab === "kyc" && (
        <section className="space-y-4">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Therapist Verification &amp; KYC Queue
          </h2>
          {therapists.map((t) => (
            <article
              key={t.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border-soft bg-surface p-6 lg:flex-row lg:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl font-semibold text-ink">
                    {t.displayName}
                  </h3>
                  <span className="rounded-full bg-surface-soft px-3 py-0.5 font-mono text-xs font-semibold text-ink">
                    {t.verificationStatus}
                  </span>
                </div>
                <p className="mt-1 text-sm text-ink-secondary">{t.headline}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  {t.city} ({t.serviceAreas}) · {t.documentCount} KYC docs (
                  {t.pendingDocCount} pending) · {t.completedBookingsCount}{" "}
                  visits
                </p>
              </div>

              {currentAdmin.canVerifyKyc && (
                <div className="flex w-full flex-col gap-2 lg:w-72">
                  <input
                    type="text"
                    placeholder="KYC review note..."
                    value={kycNotes[t.id] ?? ""}
                    onChange={(e) =>
                      setKycNotes((prev) => ({
                        ...prev,
                        [t.id]: e.target.value,
                      }))
                    }
                    className="rounded-xl border border-border-strong bg-canvas px-3 py-1.5 text-xs text-ink"
                  />
                  <div className="flex flex-wrap gap-2">
                    {t.verificationStatus !== "VERIFIED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleKycDecision(t.id, "VERIFIED")}
                        className="kokuro-btn-primary rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-60"
                      >
                        Verify Partner
                      </button>
                    )}
                    {t.verificationStatus === "PENDING_REVIEW" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleKycDecision(t.id, "REJECTED")}
                        className="rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-xs font-semibold text-red-700"
                      >
                        Reject
                      </button>
                    )}
                    {t.verificationStatus === "VERIFIED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleKycDecision(t.id, "SUSPENDED")}
                        className="rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-800"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {/* TAB 3: CATALOG & COMMISSION RULES */}
      {tab === "catalog" && (
        <div className="grid gap-8 lg:grid-cols-12">
          <section className="space-y-4 rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Beauty Categories ({categories.length})
            </h2>
            <div className="space-y-2">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-border-soft bg-canvas px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">{c.name}</p>
                    <p className="text-ink-muted">{c.serviceCount} services</p>
                  </div>
                  <span className="font-mono text-ink-secondary">
                    {c.defaultCommissionBps != null
                      ? `${(c.defaultCommissionBps / 100).toFixed(1)}%`
                      : "Global"}
                  </span>
                </div>
              ))}
            </div>

            {currentAdmin.canManageGovernance && (
              <form
                onSubmit={handleCreateCategory}
                className="space-y-3 border-t border-border-soft pt-4"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-azure-deep">
                  Add Beauty Category
                </p>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category name (e.g. Men's Grooming)"
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2 text-sm text-ink"
                />
                <input
                  type="text"
                  required
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2 text-sm text-ink"
                />
                <input
                  type="number"
                  required
                  value={catCommBps}
                  onChange={(e) => setCatCommBps(e.target.value)}
                  placeholder="Commission BPS (1500 = 15%)"
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2 font-mono text-sm text-ink"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="kokuro-btn-primary rounded-full px-5 py-2 text-xs font-semibold"
                >
                  Create Category
                </button>
              </form>
            )}
          </section>

          <section className="space-y-4 rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Platform Commission Rules
            </h2>
            <div className="space-y-2">
              {commissionRules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-border-soft bg-canvas px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">{r.name}</p>
                    <p className="text-ink-muted">
                      Scope: {r.categoryName} · {r.isActive ? "ACTIVE" : "ARCHIVED"}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-azure-deep">
                    {(r.commissionBps / 100).toFixed(2)}%
                  </span>
                </div>
              ))}
            </div>

            {currentAdmin.canManageGovernance && (
              <form
                onSubmit={handleCreateCommissionRule}
                className="space-y-3 border-t border-border-soft pt-4"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-azure-deep">
                  Update Global / Category Commission
                </p>
                <input
                  type="text"
                  required
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="Rule label (e.g. Q1 Standard 16%)"
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2 text-sm text-ink"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={ruleCategoryId}
                    onChange={(e) => setRuleCategoryId(e.target.value)}
                    className="rounded-xl border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
                  >
                    <option value="__GLOBAL__">Global Default</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    required
                    min={0}
                    max={5000}
                    value={ruleBps}
                    onChange={(e) => setRuleBps(e.target.value)}
                    placeholder="BPS (1500 = 15%)"
                    className="rounded-xl border border-border-strong bg-canvas px-3.5 py-2 font-mono text-sm text-ink"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="kokuro-btn-primary rounded-full px-5 py-2 text-xs font-semibold"
                >
                  Save Active Commission Rule
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: FINANCE PAYOUTS */}
      {tab === "payouts" && (
        <section className="space-y-4">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Therapist Payout Approvals
          </h2>
          {payouts.map((p) => (
            <article
              key={p.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border-soft bg-surface p-5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-mono text-lg font-semibold text-ink">
                  {formatIdr(p.amountIdr)} — {p.therapistName}
                </p>
                <p className="text-xs text-ink-muted">
                  {p.bankName} · {p.bankAccountNumber} ({p.bankAccountHolder})
                </p>
                {p.transferReference && (
                  <p className="mt-1 font-mono text-xs text-teal">
                    Ref: {p.transferReference}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-surface-soft px-3 py-1 font-mono text-xs font-semibold text-ink">
                  {p.status}
                </span>
                {currentAdmin.canManagePayouts &&
                  (p.status === "REQUESTED" || p.status === "APPROVED") && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePayoutDecision(p.id, "PAID")}
                        className="kokuro-btn-primary rounded-full px-4 py-1.5 text-xs font-semibold"
                      >
                        Mark Disbursed (Paid)
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handlePayoutDecision(p.id, "REJECTED")}
                        className="rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700"
                      >
                        Reject
                      </button>
                    </>
                  )}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* TAB 5: SAFETY SOS DESK */}
      {tab === "safety" && (
        <section className="space-y-4">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Home-Visit Safety SOS &amp; Dispute Desk
          </h2>
          {safetyIncidents.map((inc) => (
            <article
              key={inc.id}
              className="rounded-2xl border border-border-soft bg-surface p-6"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-red-700">
                      [{inc.severity}] {inc.category}
                    </span>
                    <span className="font-mono text-azure-deep">
                      Booking {inc.bookingCode}
                    </span>
                    <span className="rounded-full bg-surface-soft px-2.5 py-0.5 font-mono font-semibold text-ink">
                      {inc.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-ink">{inc.description}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Reported by {inc.reporterName}
                    {inc.resolutionNote ? ` · Resolution: ${inc.resolutionNote}` : ""}
                  </p>
                </div>

                {currentAdmin.canVerifyKyc && inc.status !== "RESOLVED" && (
                  <div className="flex w-full flex-col gap-2 lg:w-72">
                    <input
                      type="text"
                      placeholder="Resolution notes..."
                      value={safetyNotes[inc.id] ?? ""}
                      onChange={(e) =>
                        setSafetyNotes((prev) => ({
                          ...prev,
                          [inc.id]: e.target.value,
                        }))
                      }
                      className="rounded-xl border border-border-strong bg-canvas px-3 py-1.5 text-xs text-ink"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleSafetyUpdate(inc.id, "INVESTIGATING")
                        }
                        className="kokuro-btn-secondary flex-1 rounded-full py-1.5 text-xs font-semibold"
                      >
                        Investigate
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSafetyUpdate(inc.id, "RESOLVED")}
                        className="kokuro-btn-primary flex-1 rounded-full py-1.5 text-xs font-semibold"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* TAB 6: USERS & RBAC ROLES */}
      {tab === "users" && (
        <section className="space-y-3">
          <h2 className="font-display text-3xl font-semibold text-ink">
            Platform Users &amp; RBAC Levels
          </h2>
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-border-soft bg-surface p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-ink">
                  {u.fullName}{" "}
                  {!u.isActive && (
                    <span className="ml-1 rounded bg-red-100 px-2 py-0.5 text-[11px] text-red-700">
                      SUSPENDED
                    </span>
                  )}
                </p>
                <p className="text-xs text-ink-muted">{u.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {currentAdmin.canManageGovernance &&
                u.id !== currentAdmin.id ? (
                  <>
                    <select
                      value={u.role}
                      disabled={busy}
                      onChange={(e) =>
                        handleUserUpdate(u.id, { role: e.target.value })
                      }
                      className="rounded-full border border-border-strong bg-canvas px-3 py-1.5 text-xs font-semibold text-ink"
                    >
                      <option value="CUSTOMER">CUSTOMER</option>
                      <option value="THERAPIST">THERAPIST</option>
                      <option value="OPS_ADMIN">OPS_ADMIN</option>
                      <option value="FINANCE_ADMIN">FINANCE_ADMIN</option>
                      <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleUserUpdate(u.id, { isActive: !u.isActive })
                      }
                      className="rounded-full border border-border-strong bg-surface-soft px-3.5 py-1.5 text-xs font-semibold text-ink"
                    >
                      {u.isActive ? "Suspend" : "Reactivate"}
                    </button>
                  </>
                ) : (
                  <span className="rounded-full bg-surface-soft px-3 py-1 font-mono text-xs font-semibold text-ink">
                    {u.role}
                  </span>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* TAB 7: IMMUTABLE AUDIT LOGS */}
      {tab === "audit" && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="font-display text-3xl font-semibold text-ink">
              Immutable Audit Trail
            </h2>
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter action, entity, or actor..."
              className="rounded-full border border-border-strong bg-surface px-4 py-2 text-xs text-ink sm:w-72"
            />
          </div>
          <div className="space-y-2">
            {filteredAuditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-border-soft bg-surface p-4 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-mono font-semibold text-azure-deep">
                    {log.action}
                  </span>{" "}
                  <span className="text-ink-muted">
                    on {log.entityType}
                    {log.entityId ? ` (${log.entityId.slice(0, 10)}...)` : ""}
                  </span>
                  <p className="mt-0.5 text-ink-secondary">
                    Actor: {log.actorName} ({log.actorRole ?? "SYSTEM"})
                  </p>
                </div>
                <span className="font-mono text-[11px] text-ink-muted">
                  {log.createdAt.slice(0, 19).replace("T", " ")} UTC
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
