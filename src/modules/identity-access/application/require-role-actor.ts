import { NextResponse } from "next/server";
import type { UserAuthorizationContext } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

export type RoleActorGuard =
  | {
      ok: true;
      mode: "live" | "demo";
      userId: string;
      authContext: UserAuthorizationContext;
    }
  | { ok: false; response: NextResponse };

export const requireRoleActor = async (
  allowedRoles: readonly string[],
): Promise<RoleActorGuard> => {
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

  const hasRole = authContext.roles.some((r) => allowedRoles.includes(r));
  if (!hasRole) {
    return {
      ok: false,
      response: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }),
    };
  }

  return {
    ok: true,
    mode: "live",
    userId: user.id,
    authContext,
  };
};
