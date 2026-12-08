# Kokuro Beauty Space — Architecture, Security & Operations Guide

## 1. System Architecture

Kokuro Beauty Space is a full-stack TypeScript **Next.js 16 (App Router)** web application backed by **Prisma ORM** and **Tailwind CSS v4**.

- **Marketplace Layer (`src/lib/marketplace.ts`, `/api/marketplace/*`, `/`, `/explore`, `/services/[slug]`, `/therapists`, `/therapists/[slug]`)**: Strictly exposes active beauty categories/services and `VERIFIED` therapists only. Never returns private KYC documents, bank account numbers, or user credentials.
- **Booking, Consultation & Payment Engine (`src/lib/bookings.ts`, `src/lib/ledger.ts`, `/book`, `/bookings/[id]`, `/consultations`)**:
  - Transactional double-booking & blocked-slot locking (`409 Conflict` on overlapping therapist slots).
  - Dynamic commission rule resolution (`Category CommissionRule` > `ServiceCategory.defaultCommissionBps` > `Global CommissionRule` > `PlatformSetting` > 15% fallback).
  - Integer-IDR and integer-basis-point (`bps`) math (`gross === platformFee + therapistNet` guaranteed without floating-point drift).
  - Idempotent double-entry `LedgerEntry` settlement (`BOOKING_GROSS`, `PLATFORM_COMMISSION`, `THERAPIST_EARNING`, `PAYOUT_DEBIT`).
  - Constant-time HMAC-SHA256 webhook verification (`POST /api/payments/webhook`) ready for Midtrans or Xendit integration.
- **Therapist Studio (`src/lib/therapist.ts`, `/api/therapist/*`, `/therapist`)**:
  - KYC document submission & review status tracking.
  - Price-guardrailed catalog service adoption (`minPriceIdr <= priceIdr <= maxPriceIdr`).
  - New beauty service proposal workflow (`ServiceProposal`) enabling therapists to expand Kokuro's offerings.
  - Home-visit lifecycle state machine (`CONFIRMED -> THERAPIST_EN_ROUTE -> ARRIVED -> IN_PROGRESS -> COMPLETED`) with mandatory 4-digit arrival PIN verification.
  - Ledger-verified payout withdrawal requests.
- **Governance Control Center (`src/lib/admin.ts`, `/api/admin/*`, `/admin`)**:
  - Super Admin service proposal approvals auto-create proposed categories, publish new `Service` listings, and auto-link the originating therapist.
  - Ops Admin KYC verification & active-visit Safety SOS resolution desk.
  - Finance Admin payout disbursement with idempotent `PAYOUT_DEBIT` ledger entries.
  - Super Admin user/role governance with self-lockout protection and instant session revocation on account suspension.

---

## 2. Five-Level RBAC Permission Matrix

| Capability | `CUSTOMER` | `THERAPIST` | `OPS_ADMIN` | `FINANCE_ADMIN` | `SUPER_ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Browse marketplace, compare & choose therapists | Yes | Yes | Yes | Yes | Yes |
| Consult therapists, book home visits, pay, review | Yes | — | — | — | — |
| Trigger active-visit Safety SOS | Participant | Participant | — | — | — |
| Manage artist profile, coverage, schedule, adopt services | — | Owner | — | — | — |
| Propose new beauty services | — | Yes | — | — | — |
| Advance visit lifecycle & verify 4-digit arrival PIN | — | Assigned | — | — | — |
| Request payout withdrawals (ledger-verified) | — | Owner | — | — | — |
| Review & verify/reject/suspend therapist KYC | — | — | Yes | — | Yes |
| Triage & resolve Safety SOS incidents | — | — | Yes | — | Yes |
| Approve / disburse (`PAID`) / reject therapist payouts | — | — | — | Yes | Yes |
| **Approve / decline therapist service proposals** | — | — | — | — | **Yes** |
| Manage categories, commission rules & user RBAC roles | — | — | — | — | **Yes** |
| Inspect immutable `AuditLog` trail | — | — | Read | Read | Read |

---

## 3. Security & Home-Visit Safety Controls

1. **Authentication & Sessions**: Salted `bcryptjs` password hashing; 32-byte cryptographically random tokens stored as SHA-256 hashes in `Session`; HTTP-only, `SameSite=Lax`, `Secure` (production) cookies; instant session purge when an account is suspended.
2. **Anti-Privilege-Escalation**: Strict `.strict()` Zod schema on `/api/auth/register` accepts only `CUSTOMER` or `THERAPIST` — admin roles can only be assigned by a `SUPER_ADMIN` or database seed.
3. **CSRF & Origin Protection**: Every mutating API route verifies `Origin`/`Host` (`isTrustedOrigin`) alongside `SameSite=Lax` cookies; payment webhooks verify HMAC-SHA256 signatures via `crypto.timingSafeEqual`.
4. **IDOR Prevention**: Every booking, consultation, review, payout, and therapist action enforces ownership (`assertBookingAccess`, `assertConsultationAccess`, `assertOwnershipOrAdmin`) server-side.
5. **Security Headers & CSP**: Configured across `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`) and Next.js 16 `src/proxy.ts` (`Content-Security-Policy` + portal session gating).
6. **Rate Limiting**: Sliding-window rate limiter on login, registration, booking creation, consultation messaging, and Safety SOS alerts.
7. **Home-Visit Safety Protocol**:
   - **KYC Verification**: Unverified therapists are excluded from public discovery and booking.
   - **Address Privacy by Design**: Customer's `exactAddress` and `addressNotes` remain masked from therapists before payment confirmation (`PENDING_PAYMENT`) and are automatically re-masked after `COMPLETED` or `CANCELLED`.
   - **4-Digit Arrival PIN**: Generated cryptographically per booking; shown to the customer, hidden from the therapist until exchanged in person at the door to unlock `ARRIVED`.
   - **Active-Visit SOS**: One-tap emergency reporting creates a `SafetyIncident` with coordinates and notifies Ops/Super Admins immediately.

---

## 4. Production Deployment Guide (PostgreSQL)

1. Provision a managed PostgreSQL database (Neon, Supabase, RDS, or Railway) and set `DATABASE_URL="postgresql://..."`.
2. Switch `datasource db { provider = "postgresql" }` in `prisma/schema.prisma`.
3. Set strong random secrets (>= 32 bytes) for `SESSION_SECRET` and `PAYMENT_WEBHOOK_SECRET`, and set `NEXT_PUBLIC_APP_URL` to your HTTPS production domain.
4. Run migrations & build:
   ```bash
   npx prisma migrate deploy
   npm run build
   npm start
   ```
5. Connect a live payment gateway (Midtrans / Xendit) to `POST /api/payments/webhook` signing payloads with `PAYMENT_WEBHOOK_SECRET` in `x-kokuro-signature`.
6. Monitor `/api/health` for HTTP `200` with `"database": "connected"`.
