# Kokuro Beauty Space

On-demand, **home-service beauty marketplace** connecting customers directly with verified independent therapists across every beauty category — delivered safely to the customer's home or chosen location.

> **Rebuild Status:** Active phased rebuild on branch `rebuild/kokuro-platform`. See [docs/REBUILD_ROADMAP.md](docs/REBUILD_ROADMAP.md) for current milestone progress.

## Platform Overview

- **100% Home-Service Model:** No physical studio; verified therapists travel to the customer's location.
- **Multi-Category & Multi-Therapist Marketplace:** Expands beyond nail art & lashes into Makeup, Hair, Facial & Skincare, Massage & Spa, and more. Multiple therapists can offer the same service, allowing customers to compare and select their preferred artist.
- **Structured RBAC Roles:** `CUSTOMER`, `THERAPIST`, `OPS_ADMIN`, `FINANCE_ADMIN`, and `SUPER_ADMIN`.
- **Platform Commission & Governance:** Automated platform commission deduction with double-entry ledger, plus Super Admin review of new service proposals submitted by therapists.
- **Safety & Security by Design:** Therapist KYC verification, customer home-address masking until booking confirmation, 4-digit arrival PIN, active-visit Safety SOS, strict RBAC, Zod validation, security headers, and immutable audit logs.

## Tech Stack

- **Framework:** Next.js 16 (App Router, strict TypeScript)
- **Styling:** Tailwind CSS v4 with Kokuro Beauty Space serenity design tokens
- **Database & ORM:** Prisma ORM (SQLite local dev / PostgreSQL production ready)
- **Validation & Security:** Zod, bcryptjs, HTTP security headers
- **Testing:** Vitest

## Getting Started

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

### Seeded Local Demo Accounts (`KokuroDemo!2026`)

| Role | Email | Notes |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | `superadmin@kokuro.id` | Service proposal approvals, commissions, governance |
| `OPS_ADMIN` | `ops@kokuro.id` | Therapist KYC verification & safety incident desk |
| `FINANCE_ADMIN` | `finance@kokuro.id` | Commission ledger & therapist payout approvals |
| `THERAPIST` (Verified) | `ayumi.therapist@kokuro.id` | Nails & Lash specialist (also `clara`, `hana`, `devi`) |
| `THERAPIST` (Pending KYC) | `rina.therapist@kokuro.id` | Pending verification applicant |
| `CUSTOMER` | `customer@kokuro.id` | Alya Putri (also `mika.customer@kokuro.id`) |

## Verification Commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
