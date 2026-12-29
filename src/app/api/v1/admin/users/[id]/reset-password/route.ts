import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { hashPassword } from "@/modules/identity-access/domain/password-hash";

const ResetPasswordSchema = z.object({
  temporaryPassword: z.string().min(8, "Password sementara minimal 8 karakter.").max(128),
});

export const POST = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id: targetUserId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = ResetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Password sementara minimal 8 karakter." },
      { status: 400 },
    );
  }

  const db = getDb();
  const [target] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  }

  await db
    .update(users)
    .set({
      passwordHash: hashPassword(parsed.data.temporaryPassword),
      mustChangePassword: true,
      updatedAt: new Date(),
    })
    .where(eq(users.id, targetUserId));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "USER_PASSWORD_RESET",
    entityType: "users",
    entityId: targetUserId,
    metadata: { targetEmail: target.email },
  });

  return NextResponse.json({ ok: true, userId: targetUserId });
};
