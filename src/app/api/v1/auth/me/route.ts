import { NextResponse } from "next/server";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

export const GET = async () => {
  try {
    const user = await getAuthenticatedStaffUser();
    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const authContext = await loadUserAuthorizationContext(user.id);
    if (!authContext || !authContext.isActive) {
      // Triggers client-side IndexedDB auto-wipe on 401
      return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
      },
      authorization: authContext,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "AUTH_UNAVAILABLE", message: err instanceof Error ? err.message : "Unknown error" },
      { status: 503 },
    );
  }
};
