import { NextResponse, type NextRequest } from "next/server";

const STAFF_SESSION_COOKIE_NAME = "simpes_staff_session";
const PARENT_SESSION_COOKIE_NAME = "simpes_parent_session";

const PUBLIC_PATHS = [
  "/login",
  "/manifest.webmanifest",
  "/api/v1/health",
  "/api/v1/auth/login",
  "/api/v1/auth/logout",
  "/api/v1/auth/parent-login",
  "/api/v1/internal/dispatch",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/v1/integrations")) {
    return NextResponse.next();
  }

  // Allow Parent Portal routes when a signed parent session cookie is present.
  // Full HMAC verification runs inside /api/v1/parent/* route handlers.
  const hasParentCookie = Boolean(request.cookies.get(PARENT_SESSION_COOKIE_NAME)?.value);
  if (
    hasParentCookie &&
    (pathname === "/parent" ||
      pathname.startsWith("/parent/") ||
      pathname.startsWith("/api/v1/parent/"))
  ) {
    return NextResponse.next();
  }

  // Allow staff routes when a signed staff session cookie is present.
  // Full HMAC verification runs inside getAuthenticatedStaffUser() on API handlers.
  const hasStaffCookie = Boolean(request.cookies.get(STAFF_SESSION_COOKIE_NAME)?.value);
  if (hasStaffCookie) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
