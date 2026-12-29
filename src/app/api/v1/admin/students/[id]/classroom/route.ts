import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  studentEnrollments,
} from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const moveClassroomSchema = z.object({
  classroomId: z.string().uuid(),
});

export const PATCH = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = moveClassroomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_CLASSROOM_ID" }, { status: 400 });
  }

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ error: "NO_ACTIVE_ACADEMIC_YEAR" }, { status: 409 });
  }

  const [targetClassroom] = await db
    .select({ id: classrooms.id, name: classrooms.name })
    .from(classrooms)
    .where(eq(classrooms.id, parsed.data.classroomId))
    .limit(1);

  if (!targetClassroom) {
    return NextResponse.json({ error: "CLASSROOM_NOT_FOUND" }, { status: 404 });
  }

  const [updated] = await db
    .update(studentEnrollments)
    .set({
      classroomId: targetClassroom.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(studentEnrollments.studentId, studentId),
        eq(studentEnrollments.isCurrent, true),
      ),
    )
    .returning({ id: studentEnrollments.id });

  if (!updated) {
    return NextResponse.json({ error: "ENROLLMENT_NOT_FOUND" }, { status: 404 });
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENT_CLASSROOM_MOVED",
    entityType: "students",
    entityId: studentId,
    metadata: {
      classroomId: targetClassroom.id,
      className: targetClassroom.name,
    },
  });

  return NextResponse.json({
    ok: true,
    studentId,
    classroomId: targetClassroom.id,
    className: targetClassroom.name,
  });
};
