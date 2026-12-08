# Kokuro Beauty Space

**Kokuro Beauty Space** is an on-demand, **home-service beauty marketplace** (no physical beauty studio — KYC-verified independent beauty therapists travel directly to the customer's home or chosen location).

Expanding beyond nail art and eyelashes into a multi-category beauty platform, Kokuro lets customers compare and select their preferred therapist, consult in-app, book with an interactive home map pin, pay securely with automated platform commission accounting, and stay protected with home-visit safety controls.

---

## Key Capabilities

- **Multi-Category Beauty Marketplace:** Nails, Lash & Brow, Makeup & Bridal, Hair Styling, Facial & Skincare, Home Spa & Massage — plus dynamic expansion via therapist service proposals.
- **Multi-Therapist Selection:** Multiple therapists can offer the same treatment with distinct pricing, portfolios, ratings, and coverage zones; customers pick exactly who visits them (`/explore`, `/services/[slug]`, `/therapists/[slug]`).
- **In-App Consultation & Home Booking:** Pre-booking consultation chat (`/consultations`), transactional double-booking prevention, interactive Leaflet home map picker (`/book`), and appointment tracking (`/bookings/[id]`).
- **Platform Commission & Double-Entry Ledger:** Configurable global & per-category commission rates (basis points), idempotent payment settlement + HMAC-SHA256 signed webhook (`/api/payments/webhook`), immutable `LedgerEntry` records, and therapist payout withdrawals.
- **Therapist Studio Portal (`/therapist`):** KYC onboarding, profile/coverage/weekly availability management, price-guardrailed catalog adoption, **proposing brand-new services for Super Admin review**, PIN-verified visit lifecycle controls, and earnings payouts.
- **Super Admin, Ops & Finance Control Center (`/admin`):**
  - `SUPER_ADMIN`: Approve or decline therapist service proposals (auto-publishing new categories & services), configure commission rules, manage categories & user RBAC levels.
  - `OPS_ADMIN`: Verify/reject/suspend therapist KYC applications and resolve Safety SOS incidents.
  - `FINANCE_ADMIN`: Approve and disburse therapist payouts (posting `PAYOUT_DEBIT` ledger entries).
- **Home-Visit Safety & Application Security:** KYC verification, customer home address masked until payment confirmed (and re-masked after completion), 4-digit arrival verification PIN, active-visit Safety SOS desk, SHA-256 hashed HTTP-only DB sessions, strict RBAC/IDOR guards, Zod validation, CSRF origin checks, rate limiting, CSP (`src/proxy.ts`), and immutable `AuditLog`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, strict TypeScript)
- **Styling:** Tailwind CSS v4 with Kokuro Beauty Space serenity design tokens (`Cormorant Garamond`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Database & ORM:** Prisma 6 (SQLite for zero-config local dev/testing; PostgreSQL-ready for production)
- **Maps & UI:** Leaflet (OpenStreetMap), Lucide React
- **Validation, Security & Testing:** Zod, bcryptjs, Vitest

---

## Quick Start (Local Development)

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to explore the marketplace, or sign in at `/auth/login` using any seeded role account below.

### Seeded Demo Accounts (Password: `KokuroDemo!2026`)

| Role | Email | Portal | Capabilities |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | `superadmin@kokuro.id` | `/admin` | Service proposal approvals, commissions, categories, users, audit logs |
| `OPS_ADMIN` | `ops@kokuro.id` | `/admin` | Therapist KYC verification & Safety SOS desk |
| `FINANCE_ADMIN` | `finance@kokuro.id` | `/admin` | Commission analytics & therapist payout disbursement |
| `THERAPIST` (Verified) | `ayumi.therapist@kokuro.id` | `/therapist` | Visits, PIN arrival check-in, services, new proposals, payouts (also `clara`, `hana`, `devi`) |
| `THERAPIST` (Pending KYC) | `rina.therapist@kokuro.id` | `/therapist` | KYC onboarding applicant awaiting Ops review |
| `CUSTOMER` | `customer@kokuro.id` | `/dashboard` | Explore, select therapist, consult, book + map pin, pay, SOS, review |

---

## Verification & Quality Checks

```bash
npm run lint        # ESLint (0 errors, 0 warnings)
npm run typecheck   # Strict TypeScript compiler check
npm test            # Full Vitest unit, security, DB, marketplace, therapist, admin & E2E suites
npm run build       # Next.js 16 production build
```

---

## Documentation

- [Architecture, RBAC Security Matrix & Deployment Guide](docs/ARCHITECTURE_AND_SECURITY.md)
- [Rebuild Roadmap (M1–M8)](docs/REBUILD_ROADMAP.md)
- [Client Requirements Questionnaire](docs/CLIENT_REQUIREMENTS_QUESTIONNAIRE.md)
