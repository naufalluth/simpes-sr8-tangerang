import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, studentQrCards } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { generateOpaqueQrToken } from "@/modules/student-registry/domain/qr-token-policy";

const revokeSchema = z.object({
  studentId: z.string().uuid(),
  reason: z.string().min(3).max(300),
});

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_REVOKE_PAYLOAD" }, { status: 400 });
  }

  const newQrToken = generateOpaqueQrToken();

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      studentId: parsed.data.studentId,
      newCardVersion: 2,
      newQrToken,
      revokedReason: parsed.data.reason,
    });
  }

  const db = getDb();
  const [currentCard] = await db
    .select()
    .from(studentQrCards)
    .where(
      and(
        eq(studentQrCards.studentId, parsed.data.studentId),
        eq(studentQrCards.status, "ACTIVE"),
      ),
    )
    .limit(1);

  const nextVersion = (currentCard?.cardVersion ?? 0) + 1;

  if (currentCard) {
    await db
      .update(studentQrCards)
      .set({
        status: "REVOKED",
        revokedBy: guard.userId,
        revokedAt: new Date(),
        revokeReason: parsed.data.reason,
      })
      .where(eq(studentQrCards.id, currentCard.id));
  }

  await db.insert(studentQrCards).values({
    studentId: parsed.data.studentId,
    qrToken: newQrToken,
    cardVersion: nextVersion,
    status: "ACTIVE",
    issuedBy: guard.userId,
  });

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "QR_CARD_REVOKED_REISSUED",
    entityType: "student_qr_cards",
    entityId: parsed.data.studentId,
    metadata: { previousVersion: currentCard?.cardVersion ?? 0, nextVersion, reason: parsed.data.reason },
  });

  return NextResponse.json({
    mode: "live",
    studentId: parsed.data.studentId,
    newCardVersion: nextVersion,
    newQrToken,
    revokedReason: parsed.data.reason,
  });
};
