import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "kokuro_session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/therapist",
  "/admin",
  "/book",
  "/bookings",
  "/consultations",
];

/**
 * Next.js 16 Proxy layer:
 * - Enforces early redirect for unauthenticated visits to protected portals
 *   (Server Components and API routes still perform full DB session + RBAC verification).
 * - Adds defense-in-depth CSP header for HTML document responses.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtectedPortal = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtectedPortal) {
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = NextResponse.next();
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://unpkg.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "connect-src 'self' https://nominatim.openstreetmap.org",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
