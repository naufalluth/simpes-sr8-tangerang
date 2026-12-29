import { NextResponse } from "next/server";
import { loadUserAuthorizationContext } from "../infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "../infrastructure/staff-session";

export type AdminAuthGuardResult =
  | { ok: true; mode: "demo"; userId: string }
  | { ok: true; mode: "live"; userId: string }
  | { ok: false; response: NextResponse };

export const requireAdminActor = async (): Promise<AdminAuthGuardResult> => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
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
