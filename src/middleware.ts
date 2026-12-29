import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Keep Edge-compatible: avoid importing node:crypto modules inside middleware.
const PARENT_SESSION_COOKIE_NAME = "simpes_parent_session";

const PUBLIC_PATHS = [
  "/login",
  "/manifest.webmanifest",
  "/api/v1/health",
  "/api/v1/auth/parent-login",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Allow Parent Portal routes when a signed parent session cookie is present.
  // Full HMAC verification runs inside the /api/v1/parent/* route handlers.
  const hasParentCookie = Boolean(request.cookies.get(PARENT_SESSION_COOKIE_NAME)?.value);
  if (
    hasParentCookie &&
    (pathname === "/parent" ||
      pathname.startsWith("/parent/") ||
      pathname.startsWith("/api/v1/parent/"))
  ) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Allow local preview before Supabase env vars are configured
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (
        cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>,
      ) => {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !pathname.startsWith("/api/v1/integrations")) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
