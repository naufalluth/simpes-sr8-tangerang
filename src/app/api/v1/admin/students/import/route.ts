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
import { requireRoleActor } from "@/modules/identity-access/application/require-role-actor";
import { normalizeBirthDate } from "@/modules/identity-access/domain/parent-session-token";
import { inferGradeLevelFromClassName } from "@/modules/student-registry/domain/excel-workbook-parser";
import {
  formatStudentUniqueId,
  generateOpaqueQrToken,
} from "@/modules/student-registry/domain/qr-token-policy";
import { parseStudentCsv } from "@/modules/student-registry/domain/student-csv-parser";

const structuredStudentRowSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  gender: z.enum(["L", "P"]),
  className: z.string().trim().min(1).max(50),
  nisn: z.string().trim().max(20).optional().nullable(),
  birthPlace: z.string().trim().max(100).optional().nullable(),
  birthDate: z.string().trim().max(20).optional().nullable(),
  emergencyContact: z.string().trim().max(150).optional().nullable(),
});

const importPayloadSchema = z.union([
  z.object({
    students: z.array(structuredStudentRowSchema).min(1).max(500),
    autoCreateClassrooms: z.boolean().default(true),
  }),
  z.object({
    csvText: z.string().min(5).max(500_000),
  }),
]);

const buildShortName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() ?? ""}.`;
};

export const POST = async (request: Request) => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KESISWAAN"]);
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsedBody = importPayloadSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "INVALID_IMPORT_PAYLOAD" }, { status: 400 });
  }

  type NormalizedImportRow = {
    rowNumber: number;
    fullName: string;
    shortName: string;
    gender: "L" | "P";
    className: string;
    nisn: string | null;
    birthPlace: string | null;
    birthDate: string | null;
    emergencyContact: string | null;
  };

  let rowsToImport: NormalizedImportRow[] = [];
  const errors: Array<{ rowNumber: number; reason: string }> = [];
  const autoCreateClassrooms =
    "students" in parsedBody.data ? parsedBody.data.autoCreateClassrooms : false;

  if ("students" in parsedBody.data) {
    rowsToImport = parsedBody.data.students.map((s, idx) => ({
      rowNumber: idx + 2,
      fullName: s.fullName,
      shortName: buildShortName(s.fullName),
      gender: s.gender,
      className: s.className,
      nisn: s.nisn?.trim() || null,
      birthPlace: s.birthPlace?.trim() || null,
      birthDate: s.birthDate ? normalizeBirthDate(s.birthDate) : null,
      emergencyContact: s.emergencyContact?.trim() || null,
    }));
  } else {
    const csvParsed = parseStudentCsv(parsedBody.data.csvText);
    rowsToImport = csvParsed.validRows.map((r) => ({
      rowNumber: r.rowNumber,
      fullName: r.fullName,
      shortName: r.shortName,
      gender: r.gender,
      className: r.className,
      nisn: r.nisn,
      birthPlace: null,
      birthDate: null,
      emergencyContact: r.emergencyContact,
    }));
    errors.push(...csvParsed.errors);
  }

  if (rowsToImport.length === 0) {
    return NextResponse.json(
      { importedCount: 0, errors, mode: guard.mode },
      { status: 422 },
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

  const [classRows, countRes] = await Promise.all([
    db.select().from(classrooms).where(eq(classrooms.academicYearId, activeYear.id)),
    db.select({ total: sql<number>`count(*)` }).from(students),
  ]);

  const classByName = new Map(classRows.map((c) => [c.name.toUpperCase(), c.id]));
  let nextSeq = Number(countRes[0]?.total ?? 0) + 1;
  const yearNum = new Date().getFullYear();

  let importedCount = 0;
  let createdClassroomsCount = 0;

  for (const row of rowsToImport) {
    let classroomId = classByName.get(row.className.toUpperCase());
    if (!classroomId) {
      if (autoCreateClassrooms) {
        const cleanClassName = row.className.trim();
        const [newClassroom] = await db
          .insert(classrooms)
          .values({
            academicYearId: activeYear.id,
            name: cleanClassName,
            gradeLevel: inferGradeLevelFromClassName(cleanClassName),
            homeroomTeacherId: null,
          })
          .onConflictDoNothing()
          .returning({ id: classrooms.id });

        if (newClassroom) {
          classroomId = newClassroom.id;
          classByName.set(cleanClassName.toUpperCase(), classroomId);
          createdClassroomsCount++;
        } else {
          const [refetched] = await db
            .select({ id: classrooms.id })
            .from(classrooms)
            .where(eq(classrooms.name, cleanClassName))
            .limit(1);
          classroomId = refetched?.id;
          if (classroomId) classByName.set(cleanClassName.toUpperCase(), classroomId);
        }
      }
      if (!classroomId) {
        errors.push({
          rowNumber: row.rowNumber,
          reason: `Kelas '${row.className}' tidak ditemukan pada Tahun Ajaran aktif.`,
        });
        continue;
      }
    }

    const studentUniqueId = formatStudentUniqueId(yearNum, nextSeq++);
    const [inserted] = await db
      .insert(students)
      .values({
        studentUniqueId,
        nisn: row.nisn,
        fullName: row.fullName,
        shortName: row.shortName,
        gender: row.gender,
        birthPlace: row.birthPlace,
        birthDate: row.birthDate,
        emergencyContact: row.emergencyContact,
        status: "ACTIVE",
      })
      .onConflictDoNothing()
      .returning({ id: students.id });

    if (!inserted) {
      errors.push({
        rowNumber: row.rowNumber,
        reason: `NISN '${row.nisn ?? "-"}' sudah terdaftar di database.`,
      });
      continue;
    }

    await db.insert(studentEnrollments).values({
      studentId: inserted.id,
      academicYearId: activeYear.id,
      classroomId,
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

    importedCount++;
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "STUDENTS_BULK_IMPORTED",
    entityType: "students",
    metadata: { importedCount, errorCount: errors.length },
  });

  return NextResponse.json({
    mode: "live",
    importedCount,
    createdClassroomsCount,
    errors,
  });
};
