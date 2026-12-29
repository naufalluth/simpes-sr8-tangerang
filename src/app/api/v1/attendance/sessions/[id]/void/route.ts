import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { attendanceRecords, attendanceSessions, auditLogs } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const voidSchema = z.object({
  reason: z.string().min(5).max(300),
});

export const POST = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id: sessionId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = voidSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "VOID_REASON_REQUIRED" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      sessionId,
      syncStatus: "VOIDED",
      reason: parsed.data.reason,
    });
  }

  const db = getDb();
  const now = new Date();

  // Atomic transaction: void parent session + all child records simultaneously
  await db.transaction(async (tx) => {
    await tx
      .update(attendanceSessions)
      .set({
        syncStatus: "VOIDED",
        voidedBy: guard.userId,
        voidedAt: now,
        voidReason: parsed.data.reason,
      })
      .where(eq(attendanceSessions.id, sessionId));

    await tx
      .update(attendanceRecords)
      .set({
        recordState: "VOIDED",
        updatedBy: guard.userId,
        updatedAt: now,
      })
      .where(eq(attendanceRecords.sessionId, sessionId));

    await tx.insert(auditLogs).values({
      actorType: "USER",
      actorId: guard.userId,
      action: "ATTENDANCE_SESSION_VOIDED",
      entityType: "attendance_sessions",
      entityId: sessionId,
      metadata: { reason: parsed.data.reason },
    });
  });

  return NextResponse.json({
    mode: "live",
    sessionId,
    syncStatus: "VOIDED",
    reason: parsed.data.reason,
  });
};
