import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  subjects,
  teacherSubjectAssignments,
  users,
} from "@/db/schema";
import { requireRoleActor } from "@/modules/identity-access/application/require-role-actor";

const assignSchema = z.object({
  userId: z.string().uuid(),
  classroomId: z.string().uuid(),
  subjectId: z.string().uuid(),
});

export const GET = async () => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KURIKULUM"]);
  if (!guard.ok) return guard.response;

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  const subjectRows = await db
    .select({ id: subjects.id, code: subjects.code, name: subjects.name })
    .from(subjects)
    .where(eq(subjects.isActive, true))
    .orderBy(asc(subjects.code));

  if (!activeYear) {
    return NextResponse.json({ assignments: [], subjects: subjectRows });
  }

  const assignmentRows = await db
    .select({
      id: teacherSubjectAssignments.id,
      userId: teacherSubjectAssignments.userId,
      teacherName: users.fullName,
      teacherEmail: users.email,
      classroomId: teacherSubjectAssignments.classroomId,
      className: classrooms.name,
      subjectId: teacherSubjectAssignments.subjectId,
      subjectCode: subjects.code,
      subjectName: subjects.name,
    })
    .from(teacherSubjectAssignments)
    .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
    .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
    .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
    .where(eq(teacherSubjectAssignments.academicYearId, activeYear.id))
    .orderBy(asc(classrooms.name), asc(subjects.code));

  return NextResponse.json({
    assignments: assignmentRows,
    subjects: subjectRows,
  });
};

export const POST = async (request: Request) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KURIKULUM"]);
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = assignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_ASSIGNMENT_PAYLOAD" }, { status: 400 });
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

  const [inserted] = await db
    .insert(teacherSubjectAssignments)
    .values({
      academicYearId: activeYear.id,
      userId: parsed.data.userId,
      classroomId: parsed.data.classroomId,
      subjectId: parsed.data.subjectId,
    })
    .onConflictDoNothing()
    .returning();

  if (!inserted) {
    return NextResponse.json(
      { error: "Penugasan guru untuk kelas & mapel tersebut sudah ada." },
      { status: 409 },
    );
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "TEACHER_SUBJECT_ASSIGNED",
    entityType: "teacher_subject_assignments",
    entityId: inserted.id,
    metadata: parsed.data,
  });

  return NextResponse.json({ ok: true, assignment: inserted }, { status: 201 });
};

export const DELETE = async (request: Request) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KURIKULUM"]);
  if (!guard.ok) return guard.response;

  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "MISSING_ASSIGNMENT_ID" }, { status: 400 });
  }

  const db = getDb();
  await db
    .delete(teacherSubjectAssignments)
    .where(eq(teacherSubjectAssignments.id, id));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "TEACHER_SUBJECT_REMOVED",
    entityType: "teacher_subject_assignments",
    entityId: id,
  });

  return NextResponse.json({ ok: true, id });
};
