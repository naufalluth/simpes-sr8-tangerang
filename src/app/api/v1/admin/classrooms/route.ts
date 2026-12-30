import { and, asc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  studentEnrollments,
  students,
  users,
} from "@/db/schema";
import { requireRoleActor } from "@/modules/identity-access/application/require-role-actor";

const createClassroomSchema = z.object({
  name: z.string().trim().min(2, "Nama kelas minimal 2 karakter.").max(50),
  gradeLevel: z.number().int().min(1).max(12),
  homeroomTeacherId: z.string().uuid().nullable().optional().or(z.literal("")),
});

const patchClassroomSchema = z.object({
  classroomId: z.string().uuid(),
  homeroomTeacherId: z.string().uuid().nullable().optional().or(z.literal("")),
});

export const GET = async () => {
  const guard = await requireRoleActor([
    "ADMIN",
    "WAKASEK_KURIKULUM",
    "WAKASEK_KESISWAAN",
    "WALI_KELAS",
  ]);
  if (!guard.ok) return guard.response;

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ classrooms: [] });
  }

  const [classRows, countRows] = await Promise.all([
    db
      .select({
        id: classrooms.id,
        name: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
        homeroomTeacherId: classrooms.homeroomTeacherId,
        homeroomTeacherName: users.fullName,
      })
      .from(classrooms)
      .leftJoin(users, eq(users.id, classrooms.homeroomTeacherId))
      .where(eq(classrooms.academicYearId, activeYear.id))
      .orderBy(asc(classrooms.gradeLevel), asc(classrooms.name)),
    db
      .select({
        classroomId: studentEnrollments.classroomId,
        studentCount: sql<number>`count(*)`,
      })
      .from(studentEnrollments)
      .innerJoin(students, eq(students.id, studentEnrollments.studentId))
      .where(
        and(
          eq(studentEnrollments.academicYearId, activeYear.id),
          eq(studentEnrollments.isCurrent, true),
          eq(students.status, "ACTIVE"),
        ),
      )
      .groupBy(studentEnrollments.classroomId),
  ]);

  const countMap = new Map(
    countRows.map((r) => [r.classroomId, Number(r.studentCount ?? 0)]),
  );

  return NextResponse.json({
    classrooms: classRows.map((c) => ({
      ...c,
      studentCount: countMap.get(c.id) ?? 0,
    })),
  });
};

export const POST = async (request: Request) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KURIKULUM"]);
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = createClassroomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data kelas tidak valid.", details: parsed.error.flatten() },
      { status: 400 },
    );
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

  const cleanName = parsed.data.name.trim();
  const [existing] = await db
    .select({ id: classrooms.id })
    .from(classrooms)
    .where(
      and(
        eq(classrooms.academicYearId, activeYear.id),
        eq(classrooms.name, cleanName),
      ),
    )
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: `Kelas '${cleanName}' sudah ada pada tahun ajaran aktif.` },
      { status: 409 },
    );
  }

  const homeroomId = parsed.data.homeroomTeacherId || null;
  const [created] = await db
    .insert(classrooms)
    .values({
      academicYearId: activeYear.id,
      name: cleanName,
      gradeLevel: parsed.data.gradeLevel,
      homeroomTeacherId: homeroomId,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "CLASSROOM_CREATED",
    entityType: "classrooms",
    entityId: created.id,
    metadata: { name: cleanName, gradeLevel: parsed.data.gradeLevel, homeroomTeacherId: homeroomId },
  });

  return NextResponse.json({ ok: true, classroom: created }, { status: 201 });
};

export const PATCH = async (request: Request) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KURIKULUM"]);
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = patchClassroomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_CLASSROOM_PATCH" }, { status: 400 });
  }

  const homeroomId = parsed.data.homeroomTeacherId || null;
  const db = getDb();

  const [updated] = await db
    .update(classrooms)
    .set({ homeroomTeacherId: homeroomId })
    .where(eq(classrooms.id, parsed.data.classroomId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "CLASSROOM_NOT_FOUND" }, { status: 404 });
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "HOMEROOM_TEACHER_ASSIGNED",
    entityType: "classrooms",
    entityId: updated.id,
    metadata: { className: updated.name, homeroomTeacherId: homeroomId },
  });

  return NextResponse.json({ ok: true, classroom: updated });
};
