import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  studentEnrollments,
  studentQrCards,
  students,
} from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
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

const buildShortName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() ?? ""}.`;
};

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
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

  const countRes = await db.select({ total: sql<number>`count(*)` }).from(students);
  const nextSeq = Number(countRes[0]?.total ?? 0) + 1;
  const studentUniqueId = formatStudentUniqueId(new Date().getFullYear(), nextSeq);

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
        className: classroom.name,
      },
    },
    { status: 201 },
  );
};
