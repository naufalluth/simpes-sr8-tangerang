import { and, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import {
  createStaffSessionToken,
  STAFF_SESSION_COOKIE_NAME,
  STAFF_SESSION_TTL_SECONDS,
} from "@/modules/identity-access/domain/staff-session-token";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

const updateAccountSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(150),
  email: z.string().trim().email("Format email tidak valid."),
  nipOrCode: z.string().trim().max(50).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
});

export const GET = async () => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const db = getDb();
  const [[userRow], authContext] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        nipOrCode: users.nipOrCode,
        phone: users.phone,
        isActive: users.isActive,
        mustChangePassword: users.mustChangePassword,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1),
    loadUserAuthorizationContext(user.id),
  ]);

  if (!userRow || !userRow.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  return NextResponse.json({
    account: {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.fullName,
      nipOrCode: userRow.nipOrCode ?? "",
      phone: userRow.phone ?? "",
      roles: authContext?.roles ?? [],
      mustChangePassword: userRow.mustChangePassword,
    },
  });
};

export const PATCH = async (request: Request) => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data akun tidak valid.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const db = getDb();

  const [conflict] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, normalizedEmail), ne(users.id, user.id)))
    .limit(1);

  if (conflict) {
    return NextResponse.json(
      { error: "Email tersebut sudah digunakan oleh akun lain." },
      { status: 409 },
    );
  }

  const [updated] = await db
    .update(users)
    .set({
      fullName: parsed.data.fullName,
      email: normalizedEmail,
      nipOrCode: parsed.data.nipOrCode || null,
      phone: parsed.data.phone || null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      nipOrCode: users.nipOrCode,
      phone: users.phone,
      mustChangePassword: users.mustChangePassword,
    });

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "STAFF_ACCOUNT_UPDATED",
    entityType: "users",
    entityId: user.id,
    metadata: { email: normalizedEmail, fullName: parsed.data.fullName },
  });

  const authContext = await loadUserAuthorizationContext(user.id);
  const newToken = createStaffSessionToken({
    userId: user.id,
    email: normalizedEmail,
  });

  const response = NextResponse.json({
    ok: true,
    account: {
      id: updated.id,
      email: updated.email,
      fullName: updated.fullName,
      nipOrCode: updated.nipOrCode ?? "",
      phone: updated.phone ?? "",
      roles: authContext?.roles ?? [],
      mustChangePassword: updated.mustChangePassword,
    },
  });

  response.cookies.set(STAFF_SESSION_COOKIE_NAME, newToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
  });

  return response;
};
