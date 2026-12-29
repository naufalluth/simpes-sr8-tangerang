import { NextResponse } from "next/server";
import { loadUserAuthorizationContext } from "../infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "../infrastructure/supabase-server-client";

export type AdminAuthGuardResult =
  | { ok: true; mode: "demo"; userId: string }
  | { ok: true; mode: "live"; userId: string }
  | { ok: false; response: NextResponse };

export const requireAdminActor = async (): Promise<AdminAuthGuardResult> => {
  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return {
      ok: true,
      mode: "demo",
      userId: "00000000-0000-4000-a000-000000000001",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }),
    };
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return {
      ok: false,
      response: NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 }),
    };
  }

  if (!authContext.roles.includes("ADMIN")) {
    return {
      ok: false,
      response: NextResponse.json({ error: "FORBIDDEN_ADMIN_ONLY" }, { status: 403 }),
    };
  }

  return { ok: true, mode: "live", userId: user.id };
};
