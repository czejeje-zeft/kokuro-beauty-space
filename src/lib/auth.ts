import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  BookingStatus,
  TherapistVerificationStatus,
  UserRole,
} from "@prisma/client";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { generateSecureToken, hashToken } from "@/lib/security";
import { isAdminRole, shouldRevealExactAddress } from "@/lib/domain";

export const SESSION_COOKIE_NAME = "kokuro_session";
export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: UserRole;
  therapistProfileId: string | null;
  therapistVerificationStatus: TherapistVerificationStatus | null;
}

export class AuthorizationError extends Error {
  public readonly statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
) {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      expiresAt,
    },
  });

  return { rawToken, session };
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await prisma.session.deleteMany({
    where: { tokenHash },
  });
}

export async function setSessionCookie(
  rawToken: string,
  expiresAt: Date
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUserByToken(
  rawToken: string
): Promise<AuthUser | null> {
  if (!rawToken || rawToken.length < 16) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          therapistProfile: {
            select: {
              id: true,
              verificationStatus: true,
            },
          },
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt <= new Date() || !session.user.isActive) {
    // Clean up expired sessions proactively
    if (session.expiresAt <= new Date()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    fullName: session.user.fullName,
    phone: session.user.phone,
    avatarUrl: session.user.avatarUrl,
    role: session.user.role,
    therapistProfileId: session.user.therapistProfile?.id ?? null,
    therapistVerificationStatus:
      session.user.therapistProfile?.verificationStatus ?? null,
  };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return getSessionUserByToken(token);
}

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthorizationError("Authentication required", 401);
  }
  return user;
}

export function assertRoles(
  user: AuthUser,
  allowedRoles: readonly UserRole[]
): void {
  if (!allowedRoles.includes(user.role)) {
    throw new AuthorizationError(
      "You do not have permission to perform this action",
      403
    );
  }
}

export async function requireRoles(
  allowedRoles: readonly UserRole[]
): Promise<AuthUser> {
  const user = await requireAuth();
  assertRoles(user, allowedRoles);
  return user;
}

/**
 * Prevents IDOR by ensuring the actor owns the target resource or holds an allowed admin role.
 */
export function assertOwnershipOrAdmin(
  user: AuthUser,
  ownerUserId: string,
  allowedAdminRoles: readonly UserRole[] = ["SUPER_ADMIN", "OPS_ADMIN"]
): void {
  if (user.id === ownerUserId) {
    return;
  }
  if (allowedAdminRoles.includes(user.role)) {
    return;
  }
  throw new AuthorizationError("Access denied to this resource", 403);
}

/**
 * Ensures only the booking customer, assigned therapist, or platform admins can view/act on a booking.
 */
export function assertBookingAccess(
  user: AuthUser,
  booking: { customerId: string; therapistId: string }
): void {
  if (user.id === booking.customerId) {
    return;
  }
  if (user.therapistProfileId && user.therapistProfileId === booking.therapistId) {
    return;
  }
  if (isAdminRole(user.role)) {
    return;
  }
  throw new AuthorizationError("Access denied to this booking", 403);
}

/**
 * Ensures only the customer, therapist, or Ops/Super Admins can access a consultation thread.
 */
export function assertConsultationAccess(
  user: AuthUser,
  thread: { customerId: string; therapistId: string }
): void {
  if (user.id === thread.customerId) {
    return;
  }
  if (user.therapistProfileId && user.therapistProfileId === thread.therapistId) {
    return;
  }
  if (user.role === "OPS_ADMIN" || user.role === "SUPER_ADMIN") {
    return;
  }
  throw new AuthorizationError("Access denied to this consultation", 403);
}

/**
 * Privacy-by-design home-service guard: redacts exact customer home address & gate notes
 * from therapists until the booking is confirmed & paid, and hides them again after completion.
 */
export function redactBookingAddressForViewer<
  T extends {
    customerId: string;
    therapistId: string;
    status: BookingStatus;
    areaLabel: string;
    exactAddress: string;
    addressNotes: string | null;
  },
>(booking: T, viewer: AuthUser): T & { isAddressMasked: boolean } {
  const isOwnerCustomer = viewer.id === booking.customerId;
  const isPlatformAdmin = isAdminRole(viewer.role);

  if (isOwnerCustomer || isPlatformAdmin) {
    return { ...booking, isAddressMasked: false };
  }

  if (shouldRevealExactAddress(booking.status)) {
    return { ...booking, isAddressMasked: false };
  }

  return {
    ...booking,
    exactAddress: `Masked (${booking.areaLabel}) — revealed after payment confirmation`,
    addressNotes: null,
    isAddressMasked: true,
  };
}

export function getDefaultPortalPath(role: UserRole): string {
  switch (role) {
    case "SUPER_ADMIN":
    case "OPS_ADMIN":
    case "FINANCE_ADMIN":
      return "/admin";
    case "THERAPIST":
      return "/therapist";
    case "CUSTOMER":
    default:
      return "/dashboard";
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }
  console.error("[API Error]", error);
  return NextResponse.json(
    { error: "An unexpected server error occurred" },
    { status: 500 }
  );
}
