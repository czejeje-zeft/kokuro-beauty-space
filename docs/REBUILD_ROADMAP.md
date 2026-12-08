# Kokuro Beauty Space — Rebuild Roadmap

> Branch: `rebuild/kokuro-platform`  
> Target Stack: Next.js 16 (App Router, TypeScript strict), Tailwind CSS v4, Prisma ORM, Zod, Vitest  
> Business Model: On-demand, home-service beauty marketplace connecting customers with verified independent therapists across all beauty categories (no physical studio), with platform commission & Super Admin governance.

## Milestone Tracker

- [x] **M1 — Branch, Architecture Blueprint & Next.js Foundation**
  - Create `rebuild/kokuro-platform` branch and replace legacy Laravel/Vite scaffold while preserving `images/` and `docs/`
  - Scaffold Next.js 16 App Router + strict TypeScript + Tailwind CSS v4 + ESLint + Vitest + Prisma setup
  - Establish Kokuro Beauty Space editorial design system (`Cormorant Garamond` + `Plus Jakarta Sans`, Kokuro Azure & Teal palette)
  - Add core domain definitions (RBAC roles, commission engine helpers, booking/proposal states), security headers, `/api/health`, and foundational homepage
  - Open Draft Pull Request against `main`

- [x] **M2 — Database Schema, Prisma ORM, Seed Data & Ledger Models**
  - Complete relational schema (Users, RBAC, Therapists, KYC documents, Categories, Services, TherapistServices, ServiceProposals, Availability, Bookings, BookingStatusEvents, Consultations, Payments, CommissionRules, LedgerEntries, PayoutRequests, Reviews, SafetyIncidents, AuditLogs, Articles)
  - Run migrations / `db push` and build deterministic multi-role seed dataset
  - Add schema & data integrity verification tests

- [x] **M3 — Auth, RBAC, Security Hardening & Audit Logging**
  - Customer & Therapist registration, login, logout, HTTP-only secure sessions
  - Server-side RBAC & resource-ownership guards (IDOR prevention)
  - Zod validation schemas, rate limiting, Next.js `proxy.ts` security headers/protection, AuditLog service
  - Auth & RBAC integration tests

- [x] **M4 — Public Marketplace & Multi-Therapist Discovery UI/UX**
  - Editorial landing page backed by live database catalog
  - Multi-category beauty explorer with filters (category, service area, price, rating)
  - Service detail pages listing all qualified therapists offering that service for customer selection
  - Public therapist profiles with verified badges, portfolios, coverage areas, and reviews

- [x] **M5 — Consultation Chat, Home Booking, Map Picker & Payment/Commission Engine**
  - Pre-booking and active-booking customer–therapist consultation chat
  - Home-service booking flow with slot conflict locking and interactive Leaflet map picker
  - Privacy-by-design customer address masking until confirmed & paid
  - Payment checkout, idempotent webhook handler, commission calculation & immutable ledger entries
  - 4-digit arrival verification PIN & in-visit Safety SOS reporting

- [x] **M6 — Therapist Studio Portal & Service Proposal Workflow**
  - Therapist KYC & certification onboarding
  - Profile, portfolio, coverage area, and availability schedule management
  - Adopt approved catalog services & submit new service proposals for Super Admin review
  - Consultation inbox, home-visit booking lifecycle controls, earnings dashboard & payout requests

- [x] **M7 — Super Admin, Ops & Finance Control Center**
  - Executive KPI dashboard (GMV, platform commission revenue, active therapists, bookings, open safety alerts)
  - Super Admin service proposal approval/rejection queue (auto-publishing approved services)
  - Therapist KYC review queue, global category/service & commission rate management
  - Finance payout approval queue, Ops safety/dispute desk, user/role management & audit log viewer

- [x] **M8 — Full QA, Security Audit, Documentation & PR Finalization**
  - End-to-end verification across all 5 user levels (`CUSTOMER`, `THERAPIST`, `OPS_ADMIN`, `FINANCE_ADMIN`, `SUPER_ADMIN`)
  - Security & safety checklist audit (RBAC, IDOR, XSS/CSRF, address masking, commission math, double-booking prevention)
  - Complete `README.md`, architecture & deployment documentation
  - Mark PR ready for review and pause scheduled automation
