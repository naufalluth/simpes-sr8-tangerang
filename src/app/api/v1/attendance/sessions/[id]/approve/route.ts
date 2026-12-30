import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { attendanceRecords, attendanceSessions, auditLogs } from "@/db/schema";
import { requireRoleActor } from "@/modules/identity-access/application/require-role-actor";

export const POST = async (
  _request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KESISWAAN"]);
  if (!guard.ok) return guard.response;

  const { id: sessionId } = await context.params;

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", sessionId, syncStatus: "SYNCED" });
  }

  const db = getDb();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(attendanceSessions)
      .set({ syncStatus: "SYNCED" })
      .where(eq(attendanceSessions.id, sessionId));

    await tx
      .update(attendanceRecords)
      .set({
        recordState: "ACTIVE",
        updatedBy: guard.userId,
        updatedAt: now,
      })
      .where(eq(attendanceRecords.sessionId, sessionId));

    await tx.insert(auditLogs).values({
      actorType: "USER",
      actorId: guard.userId,
      action: "ATTENDANCE_SESSION_APPROVED",
      entityType: "attendance_sessions",
      entityId: sessionId,
      metadata: { approvedAtIso: now.toISOString() },
    });
  });

  return NextResponse.json({ mode: "live", sessionId, syncStatus: "SYNCED" });
};
