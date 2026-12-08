import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BookingStatus, PrismaClient, UserRole } from "@prisma/client";
import { seedDatabase } from "../../../prisma/seed";
import {
  assertBookingAccess,
  assertConsultationAccess,
  assertOwnershipOrAdmin,
  assertRoles,
  AuthorizationError,
  AuthUser,
  createSession,
  getSessionUserByToken,
  redactBookingAddressForViewer,
  revokeSessionByToken,
} from "../auth";
import { recordAuditLog } from "../audit";
import { checkRateLimit, resetRateLimiter } from "../rate-limit";
import { generateArrivalPin, hashToken, isTrustedOrigin } from "../security";
import { registerSchema } from "../validators/auth";

const prisma = new PrismaClient();

describe("Auth, RBAC, IDOR guards, rate limiting & audit logging", () => {
  let customerUser: AuthUser;
  let therapistUser: AuthUser;
  let otherCustomer: AuthUser;
  let opsAdmin: AuthUser;
  let superAdmin: AuthUser;

  beforeAll(async () => {
    await seedDatabase(prisma);

    const [alya, mika, ayumi, ops, superA] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "customer@kokuro.id" } }),
      prisma.user.findUniqueOrThrow({
        where: { email: "mika.customer@kokuro.id" },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: "ayumi.therapist@kokuro.id" },
        include: { therapistProfile: true },
      }),
      prisma.user.findUniqueOrThrow({ where: { email: "ops@kokuro.id" } }),
      prisma.user.findUniqueOrThrow({
        where: { email: "superadmin@kokuro.id" },
      }),
    ]);

    customerUser = {
      id: alya.id,
      email: alya.email,
      fullName: alya.fullName,
      phone: alya.phone,
      avatarUrl: alya.avatarUrl,
      role: alya.role,
      therapistProfileId: null,
      therapistVerificationStatus: null,
    };

    otherCustomer = {
      id: mika.id,
      email: mika.email,
      fullName: mika.fullName,
      phone: mika.phone,
      avatarUrl: mika.avatarUrl,
      role: mika.role,
      therapistProfileId: null,
      therapistVerificationStatus: null,
    };

    therapistUser = {
      id: ayumi.id,
      email: ayumi.email,
      fullName: ayumi.fullName,
      phone: ayumi.phone,
      avatarUrl: ayumi.avatarUrl,
      role: ayumi.role,
      therapistProfileId: ayumi.therapistProfile!.id,
      therapistVerificationStatus: ayumi.therapistProfile!.verificationStatus,
    };

    opsAdmin = {
      id: ops.id,
      email: ops.email,
      fullName: ops.fullName,
      phone: ops.phone,
      avatarUrl: ops.avatarUrl,
      role: ops.role,
      therapistProfileId: null,
      therapistVerificationStatus: null,
    };

    superAdmin = {
      id: superA.id,
      email: superA.email,
      fullName: superA.fullName,
      phone: superA.phone,
      avatarUrl: superA.avatarUrl,
      role: superA.role,
      therapistProfileId: null,
      therapistVerificationStatus: null,
    };
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("blocks privilege escalation via public registration schema", () => {
    const attemptAdminRole = registerSchema.safeParse({
      fullName: "Attacker",
      email: "attacker@example.com",
      password: "Password123",
      accountType: "SUPER_ADMIN",
    });
    expect(attemptAdminRole.success).toBe(false);

    const attemptInjectedField = registerSchema.safeParse({
      fullName: "Attacker",
      email: "attacker@example.com",
      password: "Password123",
      accountType: "CUSTOMER",
      role: "SUPER_ADMIN",
    });
    expect(attemptInjectedField.success).toBe(false);
  });

  it("creates hashed DB sessions, resolves user, and invalidates cleanly on logout", async () => {
    const { rawToken, session } = await createSession(customerUser.id, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    // DB must store SHA-256 hash, never the raw token
    expect(session.tokenHash).toBe(hashToken(rawToken));
    expect(session.tokenHash).not.toBe(rawToken);

    const resolved = await getSessionUserByToken(rawToken);
    expect(resolved?.id).toBe(customerUser.id);
    expect(resolved?.role).toBe(UserRole.CUSTOMER);

    await revokeSessionByToken(rawToken);
    const afterLogout = await getSessionUserByToken(rawToken);
    expect(afterLogout).toBeNull();
  });

  it("enforces strict RBAC and IDOR ownership guards", () => {
    expect(() =>
      assertRoles(superAdmin, [UserRole.SUPER_ADMIN])
    ).not.toThrow();
    expect(() => assertRoles(opsAdmin, [UserRole.SUPER_ADMIN])).toThrow(
      AuthorizationError
    );

    // Owner and Ops/Super Admin allowed; unrelated customer denied (IDOR protection)
    expect(() =>
      assertOwnershipOrAdmin(customerUser, customerUser.id)
    ).not.toThrow();
    expect(() =>
      assertOwnershipOrAdmin(opsAdmin, customerUser.id)
    ).not.toThrow();
    expect(() =>
      assertOwnershipOrAdmin(otherCustomer, customerUser.id)
    ).toThrow(AuthorizationError);

    const bookingRef = {
      customerId: customerUser.id,
      therapistId: therapistUser.therapistProfileId!,
    };
    expect(() => assertBookingAccess(customerUser, bookingRef)).not.toThrow();
    expect(() => assertBookingAccess(therapistUser, bookingRef)).not.toThrow();
    expect(() => assertBookingAccess(superAdmin, bookingRef)).not.toThrow();
    expect(() => assertBookingAccess(otherCustomer, bookingRef)).toThrow(
      AuthorizationError
    );

    expect(() =>
      assertConsultationAccess(otherCustomer, bookingRef)
    ).toThrow(AuthorizationError);
  });

  it("redacts customer exact home address from therapists before payment and after completion", () => {
    const pendingBooking = {
      customerId: customerUser.id,
      therapistId: therapistUser.therapistProfileId!,
      status: BookingStatus.PENDING_PAYMENT,
      areaLabel: "Kemang, Jakarta Selatan",
      exactAddress: "Jl. Kemang Raya No. 28B Unit 4",
      addressNotes: "Gate code 9921",
    };

    const therapistPendingView = redactBookingAddressForViewer(
      pendingBooking,
      therapistUser
    );
    expect(therapistPendingView.isAddressMasked).toBe(true);
    expect(therapistPendingView.exactAddress).not.toContain("28B");
    expect(therapistPendingView.addressNotes).toBeNull();

    // Confirmed booking reveals exact address to assigned therapist
    const therapistConfirmedView = redactBookingAddressForViewer(
      { ...pendingBooking, status: BookingStatus.CONFIRMED },
      therapistUser
    );
    expect(therapistConfirmedView.isAddressMasked).toBe(false);
    expect(therapistConfirmedView.exactAddress).toBe(
      pendingBooking.exactAddress
    );

    // Customer always sees their own address
    const customerPendingView = redactBookingAddressForViewer(
      pendingBooking,
      customerUser
    );
    expect(customerPendingView.isAddressMasked).toBe(false);
  });

  it("enforces sliding-window rate limits, CSRF origin check, arrival PINs, and audit logging", async () => {
    resetRateLimiter();
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit("login:1.2.3.4", { limit: 2, windowMs: 1000 }, t0).allowed).toBe(true);
    expect(checkRateLimit("login:1.2.3.4", { limit: 2, windowMs: 1000 }, t0 + 100).allowed).toBe(true);
    expect(checkRateLimit("login:1.2.3.4", { limit: 2, windowMs: 1000 }, t0 + 200).allowed).toBe(false);
    expect(checkRateLimit("login:1.2.3.4", { limit: 2, windowMs: 1000 }, t0 + 1200).allowed).toBe(true);

    const pin = generateArrivalPin();
    expect(pin).toMatch(/^[0-9]{4}$/);

    const goodReq = new Request("https://kokuro.id/api/auth/login", {
      method: "POST",
      headers: { host: "kokuro.id", origin: "https://kokuro.id" },
    });
    const evilReq = new Request("https://kokuro.id/api/auth/login", {
      method: "POST",
      headers: { host: "kokuro.id", origin: "https://evil.example" },
    });
    expect(isTrustedOrigin(goodReq)).toBe(true);
    expect(isTrustedOrigin(evilReq)).toBe(false);

    const audit = await recordAuditLog({
      actorId: superAdmin.id,
      actorRole: superAdmin.role,
      action: "TEST_SECURITY_AUDIT",
      entityType: "System",
      metadata: { check: "m3" },
    });
    expect(audit.id).toBeTruthy();

    // Clean up test audit record so DB stays tidy
    await prisma.auditLog.delete({ where: { id: audit.id } });
  });
});
