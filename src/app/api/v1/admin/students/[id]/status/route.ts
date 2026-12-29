import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, students } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const statusSchema = z.object({
  status: z.enum(["ACTIVE", "GRADUATED", "TRANSFERRED", "INACTIVE"]),
});

export const PATCH = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_STUDENT_STATUS" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", studentId, status: parsed.data.status });
  }

  const db = getDb();
  const now = new Date();

  await db
    .update(students)
    .set({ status: parsed.data.status, updatedAt: now })
    .where(eq(students.id, studentId));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENT_STATUS_UPDATED",
    entityType: "students",
    entityId: studentId,
    metadata: { status: parsed.data.status },
  });

  return NextResponse.json({ mode: "live", studentId, status: parsed.data.status });
};
