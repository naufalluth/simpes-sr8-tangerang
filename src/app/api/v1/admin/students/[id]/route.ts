import { and, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  achievements,
  attendanceRecords,
  auditLogs,
  developmentNotes,
  notificationLogs,
  parentStudentLinks,
  reportCards,
  studentEnrollments,
  studentHealthRecords,
  studentQrCards,
  students,
} from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { requireRoleActor } from "@/modules/identity-access/application/require-role-actor";
import { normalizeBirthDate } from "@/modules/identity-access/domain/parent-session-token";

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  gender: z.enum(["L", "P"]),
  status: z.enum(["ACTIVE", "GRADUATED", "TRANSFERRED", "INACTIVE"]),
  classroomId: z.string().uuid().optional().nullable(),
  nis: z.string().trim().max(30).optional().nullable(),
  nisn: z.string().trim().max(20).optional().nullable(),
  birthPlace: z.string().trim().max(100).optional().nullable(),
  birthDate: z.string().trim().max(20).optional().nullable(),
  guardianName: z.string().trim().max(120).optional().nullable(),
  guardianPhone: z.string().trim().max(40).optional().nullable(),
  emergencyContact: z.string().trim().max(150).optional().nullable(),
});

const buildShortName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() ?? ""}.`;
};

export const PATCH = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireRoleActor([
    "ADMIN",
    "WAKASEK_KESISWAAN",
    "WAKASEK_KURIKULUM",
    "WALI_KELAS",
  ]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data perubahan siswa tidak valid.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const db = getDb();
  const [existing] = await db
    .select({ id: students.id, status: students.status })
    .from(students)
    .where(eq(students.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
  }

  const canEditFull = guard.authContext.roles.some((r) =>
    ["ADMIN", "WAKASEK_KESISWAAN", "WAKASEK_KURIKULUM"].includes(r),
  );

  // Enforce homeroom scope for WALI_KELAS-only users
  if (!canEditFull) {
    const [currentEnrollment] = await db
      .select({ classroomId: studentEnrollments.classroomId })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.studentId, id),
          eq(studentEnrollments.isCurrent, true),
        ),
      )
      .limit(1);

    if (
      !currentEnrollment ||
      !guard.authContext.homeroomClassroomIds.includes(currentEnrollment.classroomId)
    ) {
      return NextResponse.json(
        { error: "Anda hanya dapat mengedit biodata siswa pada kelas binaan Anda." },
        { status: 403 },
      );
    }
  }

  const cleanNisn = parsed.data.nisn?.trim() || null;
  if (cleanNisn) {
    const [dup] = await db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.nisn, cleanNisn), ne(students.id, id)))
      .limit(1);
    if (dup) {
      return NextResponse.json(
        { error: `NISN '${cleanNisn}' sudah dipakai oleh siswa lain.` },
        { status: 409 },
      );
    }
  }

  const [updated] = await db
    .update(students)
    .set({
      fullName: parsed.data.fullName,
      shortName: buildShortName(parsed.data.fullName),
      gender: parsed.data.gender,
      status: canEditFull ? parsed.data.status : existing.status,
      nis: parsed.data.nis?.trim() || null,
      nisn: cleanNisn,
      birthPlace: parsed.data.birthPlace?.trim() || null,
      birthDate: parsed.data.birthDate?.trim()
        ? normalizeBirthDate(parsed.data.birthDate.trim())
        : null,
      guardianName: parsed.data.guardianName?.trim() || null,
      guardianPhone: parsed.data.guardianPhone?.trim() || null,
      emergencyContact: parsed.data.emergencyContact?.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(students.id, id))
    .returning();

  if (canEditFull && parsed.data.classroomId) {
    const [currentEnrollment] = await db
      .select({ id: studentEnrollments.id })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.studentId, id),
          eq(studentEnrollments.isCurrent, true),
        ),
      )
      .limit(1);

    if (currentEnrollment) {
      await db
        .update(studentEnrollments)
        .set({
          classroomId: parsed.data.classroomId,
          updatedAt: new Date(),
        })
        .where(eq(studentEnrollments.id, currentEnrollment.id));
    } else {
      const [activeYear] = await db
        .select()
        .from(academicYears)
        .where(eq(academicYears.isActive, true))
        .limit(1);
      if (activeYear) {
        await db.insert(studentEnrollments).values({
          studentId: id,
          academicYearId: activeYear.id,
          classroomId: parsed.data.classroomId,
          careGroupId: null,
          isCurrent: true,
        });
      }
    }
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENT_UPDATED",
    entityType: "students",
    entityId: id,
    metadata: {
      fullName: parsed.data.fullName,
      gender: parsed.data.gender,
      status: parsed.data.status,
      classroomId: parsed.data.classroomId ?? null,
    },
  });

  return NextResponse.json({ ok: true, student: updated });
};

export const DELETE = async (
  _request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const db = getDb();

  const [existing] = await db
    .select({ id: students.id, fullName: students.fullName, studentUniqueId: students.studentUniqueId })
    .from(students)
    .where(eq(students.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
  }

  // Safe FK cleanup order
  await db.delete(notificationLogs).where(eq(notificationLogs.studentId, id));
  await db.delete(studentHealthRecords).where(eq(studentHealthRecords.studentId, id));
  await db.delete(developmentNotes).where(eq(developmentNotes.studentId, id));
  await db.delete(achievements).where(eq(achievements.studentId, id));
  await db.delete(reportCards).where(eq(reportCards.studentId, id));
  await db.delete(attendanceRecords).where(eq(attendanceRecords.studentId, id));
  await db.delete(parentStudentLinks).where(eq(parentStudentLinks.studentId, id));
  await db.delete(studentQrCards).where(eq(studentQrCards.studentId, id));
  await db.delete(studentEnrollments).where(eq(studentEnrollments.studentId, id));
  await db.delete(students).where(eq(students.id, id));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENT_DELETED",
    entityType: "students",
    entityId: id,
    metadata: { fullName: existing.fullName, studentUniqueId: existing.studentUniqueId },
  });

  return NextResponse.json({ ok: true, id });
};
