import { asc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  achievements,
  attendanceRecords,
  auditLogs,
  classrooms,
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
import {
  formatStudentUniqueId,
  generateOpaqueQrToken,
} from "@/modules/student-registry/domain/qr-token-policy";

const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  gender: z.enum(["L", "P"]),
  classroomId: z.string().uuid(),
  nisn: z.string().trim().max(20).optional().or(z.literal("")),
  birthPlace: z.string().trim().max(100).optional().or(z.literal("")),
  birthDate: z.string().trim().max(20).optional().or(z.literal("")),
  emergencyContact: z.string().trim().max(150).optional().or(z.literal("")),
});

const bulkDeleteSchema = z.object({
  studentIds: z.array(z.string().uuid()).min(1).max(250),
});

const buildShortName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() ?? ""}.`;
};

const extractTrailingSeq = (studentUniqueId: string): number => {
  const match = /-(\d+)$/.exec(studentUniqueId);
  return match ? Number(match[1]) : 0;
};

export const GET = async () => {
  const guard = await requireRoleActor([
    "ADMIN",
    "WAKASEK_KESISWAAN",
    "WAKASEK_KURIKULUM",
    "WALI_KELAS",
  ]);
  if (!guard.ok) return guard.response;

  const db = getDb();
  const rows = await db
    .select({
      id: students.id,
      studentUniqueId: students.studentUniqueId,
      nis: students.nis,
      nisn: students.nisn,
      fullName: students.fullName,
      shortName: students.shortName,
      gender: students.gender,
      birthPlace: students.birthPlace,
      birthDate: students.birthDate,
      emergencyContact: students.emergencyContact,
      guardianName: students.guardianName,
      guardianPhone: students.guardianPhone,
      status: students.status,
      classroomId: classrooms.id,
      className: classrooms.name,
    })
    .from(students)
    .leftJoin(
      studentEnrollments,
      eq(studentEnrollments.studentId, students.id),
    )
    .leftJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .orderBy(asc(classrooms.name), asc(students.fullName));

  // Deduplicate if a student has multiple historical enrollments
  const seen = new Set<string>();
  let uniqueRows = rows.filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });

  // Restrict WALI_KELAS-only users to their homeroom classrooms
  const hasSchoolWideRead = guard.authContext.roles.some((r) =>
    ["ADMIN", "WAKASEK_KESISWAAN", "WAKASEK_KURIKULUM"].includes(r),
  );
  if (!hasSchoolWideRead) {
    const allowedClassrooms = new Set(guard.authContext.homeroomClassroomIds);
    uniqueRows = uniqueRows.filter(
      (r) => r.classroomId !== null && allowedClassrooms.has(r.classroomId),
    );
  }

  return NextResponse.json({ students: uniqueRows });
};

export const POST = async (request: Request) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KESISWAAN"]);
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data siswa tidak valid.", details: parsed.error.flatten() },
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

  const [classroom] = await db
    .select({ id: classrooms.id, name: classrooms.name })
    .from(classrooms)
    .where(eq(classrooms.id, parsed.data.classroomId))
    .limit(1);

  if (!classroom) {
    return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
  }

  const existingIds = await db
    .select({ studentUniqueId: students.studentUniqueId })
    .from(students);
  const maxSeq = existingIds.reduce(
    (max, r) => Math.max(max, extractTrailingSeq(r.studentUniqueId)),
    0,
  );
  const studentUniqueId = formatStudentUniqueId(new Date().getFullYear(), maxSeq + 1);

  const [inserted] = await db
    .insert(students)
    .values({
      studentUniqueId,
      nisn: parsed.data.nisn || null,
      fullName: parsed.data.fullName,
      shortName: buildShortName(parsed.data.fullName),
      gender: parsed.data.gender,
      birthPlace: parsed.data.birthPlace || null,
      birthDate: parsed.data.birthDate || null,
      emergencyContact: parsed.data.emergencyContact || null,
      status: "ACTIVE",
    })
    .onConflictDoNothing()
    .returning();

  if (!inserted) {
    return NextResponse.json(
      { error: `NISN '${parsed.data.nisn ?? "-"}' sudah terdaftar di database.` },
      { status: 409 },
    );
  }

  await db.insert(studentEnrollments).values({
    studentId: inserted.id,
    academicYearId: activeYear.id,
    classroomId: classroom.id,
    careGroupId: null,
    isCurrent: true,
  });

  await db.insert(studentQrCards).values({
    studentId: inserted.id,
    qrToken: generateOpaqueQrToken(),
    cardVersion: 1,
    status: "ACTIVE",
    issuedBy: guard.userId,
  });

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENT_CREATED",
    entityType: "students",
    entityId: inserted.id,
    metadata: { studentUniqueId, className: classroom.name },
  });

  return NextResponse.json(
    {
      mode: "live",
      student: {
        ...inserted,
        classroomId: classroom.id,
        className: classroom.name,
      },
    },
    { status: 201 },
  );
};

export const DELETE = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = bulkDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Pilih minimal 1 siswa untuk dihapus." },
      { status: 400 },
    );
  }

  const ids = parsed.data.studentIds;
  const db = getDb();

  // Delete dependent records in safe FK order
  await db.delete(notificationLogs).where(inArray(notificationLogs.studentId, ids));
  await db.delete(studentHealthRecords).where(inArray(studentHealthRecords.studentId, ids));
  await db.delete(developmentNotes).where(inArray(developmentNotes.studentId, ids));
  await db.delete(achievements).where(inArray(achievements.studentId, ids));
  await db.delete(reportCards).where(inArray(reportCards.studentId, ids));
  await db.delete(attendanceRecords).where(inArray(attendanceRecords.studentId, ids));
  await db.delete(parentStudentLinks).where(inArray(parentStudentLinks.studentId, ids));
  await db.delete(studentQrCards).where(inArray(studentQrCards.studentId, ids));
  await db.delete(studentEnrollments).where(inArray(studentEnrollments.studentId, ids));

  const deletedRows = await db
    .delete(students)
    .where(inArray(students.id, ids))
    .returning({ id: students.id });

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENTS_BULK_DELETED",
    entityType: "students",
    metadata: { deletedCount: deletedRows.length },
  });

  return NextResponse.json({
    ok: true,
    deletedCount: deletedRows.length,
  });
};
