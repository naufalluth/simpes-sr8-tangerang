import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  careGroups,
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
import { parseStudentCsv } from "@/modules/student-registry/domain/student-csv-parser";

const importCsvSchema = z.object({
  csvText: z.string().min(5).max(500_000),
});

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsedBody = importCsvSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "INVALID_CSV_PAYLOAD" }, { status: 400 });
  }

  const { validRows, errors } = parseStudentCsv(parsedBody.data.csvText);
  if (validRows.length === 0) {
    return NextResponse.json(
      { importedCount: 0, errors, mode: guard.mode },
      { status: 422 },
    );
  }

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      importedCount: validRows.length,
      errors,
      sampleGenerated: validRows.slice(0, 3).map((r, i) => ({
        fullName: r.fullName,
        studentUniqueId: formatStudentUniqueId(2026, 201 + i),
        qrTokenPreview: `${generateOpaqueQrToken().slice(0, 10)}...`,
      })),
    });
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

  const [classRows, groupRows, countRes] = await Promise.all([
    db.select().from(classrooms).where(eq(classrooms.academicYearId, activeYear.id)),
    db.select().from(careGroups).where(eq(careGroups.academicYearId, activeYear.id)),
    db.select({ total: sql<number>`count(*)::int` }).from(students),
  ]);

  const classByName = new Map(classRows.map((c) => [c.name.toUpperCase(), c.id]));
  const groupByCode = new Map(groupRows.map((g) => [g.code.toUpperCase(), g.id]));
  let nextSeq = (countRes[0]?.total ?? 0) + 1;
  const yearNum = new Date().getFullYear();

  let importedCount = 0;
  const dbErrors = [...errors];

  for (const row of validRows) {
    const classroomId = classByName.get(row.className.toUpperCase());
    if (!classroomId) {
      dbErrors.push({
        rowNumber: row.rowNumber,
        reason: `Kelas '${row.className}' tidak ditemukan pada Tahun Ajaran aktif.`,
      });
      continue;
    }

    const careGroupId = row.careGroupCode
      ? groupByCode.get(row.careGroupCode.toUpperCase()) ?? null
      : null;

    const studentUniqueId = formatStudentUniqueId(yearNum, nextSeq++);
    const [inserted] = await db
      .insert(students)
      .values({
        studentUniqueId,
        nisn: row.nisn,
        fullName: row.fullName,
        shortName: row.shortName,
        gender: row.gender,
        emergencyContact: row.emergencyContact,
        status: "ACTIVE",
      })
      .onConflictDoNothing()
      .returning({ id: students.id });

    if (!inserted) {
      dbErrors.push({
        rowNumber: row.rowNumber,
        reason: `NISN '${row.nisn ?? "-"}' sudah terdaftar di database.`,
      });
      continue;
    }

    await db.insert(studentEnrollments).values({
      studentId: inserted.id,
      academicYearId: activeYear.id,
      classroomId,
      careGroupId,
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
    action: "STUDENTS_CSV_IMPORT",
    entityType: "students",
    metadata: { importedCount, errorCount: dbErrors.length },
  });

  return NextResponse.json({
    mode: "live",
    importedCount,
    errors: dbErrors,
  });
};
