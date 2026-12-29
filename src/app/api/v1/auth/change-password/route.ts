import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/modules/identity-access/domain/password-hash";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8, "Kata sandi baru minimal 8 karakter.")
    .max(128),
});

export const POST = async (request: Request) => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = ChangePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Kata sandi baru minimal 8 karakter.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return NextResponse.json(
      { error: "Kata sandi baru harus berbeda dari kata sandi saat ini." },
      { status: 400 },
    );
  }

  const db = getDb();
  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!userRow || !userRow.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  if (!verifyPassword(parsed.data.currentPassword, userRow.passwordHash)) {
    return NextResponse.json(
      { error: "Kata sandi saat ini tidak cocok." },
      { status: 400 },
    );
  }

  await db
    .update(users)
    .set({
      passwordHash: hashPassword(parsed.data.newPassword),
      mustChangePassword: false,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "STAFF_PASSWORD_CHANGED",
    entityType: "users",
    entityId: user.id,
    metadata: { selfService: true },
  });

  return NextResponse.json({ ok: true });
};
