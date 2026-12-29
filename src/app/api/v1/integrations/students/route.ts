import { and, asc, eq, gt, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { academicYears, careGroups, classrooms, studentEnrollments, students } from "@/db/schema";
import { authenticateIntegrationRequest } from "@/modules/integration-gateway/application/authenticate-integration-request";
import { MAX_INTEGRATION_BATCH_SIZE } from "@/modules/integration-gateway/domain/api-key-policy";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (request: Request) => {
  const auth = await authenticateIntegrationRequest(request, "students:read");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const updatedSinceRaw = searchParams.get("updated_since");
  const cursorRaw = searchParams.get("cursor"); // format: ISO_TIMESTAMP|UUID
  const limit = Math.min(
    Math.max(Number(searchParams.get("limit") ?? 100), 1),
    MAX_INTEGRATION_BATCH_SIZE,
  );

  if (auth.client.mode === "demo") {
    return NextResponse.json({
      clientCode: auth.client.clientCode,
      count: DEMO_STUDENTS.length,
      nextCursor: null,
      students: DEMO_STUDENTS.map((s) => ({
        studentUniqueId: s.studentUniqueId,
        nisn: s.nisn,
        fullName: s.fullName,
        gender: s.gender,
        status: s.status,
        className: s.className,
        careGroupCode: s.careGroupCode,
        updatedAtIso: new Date().toISOString(),
      })),
    });
  }

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  let cursorDate: Date | null = null;
  let cursorId: string | null = null;
  if (cursorRaw && cursorRaw.includes("|")) {
    const [ts, id] = cursorRaw.split("|");
    const parsedTs = new Date(ts);
    if (!Number.isNaN(parsedTs.getTime()) && id) {
      cursorDate = parsedTs;
      cursorId = id;
    }
  } else if (updatedSinceRaw) {
    const parsedSince = new Date(updatedSinceRaw);
    if (!Number.isNaN(parsedSince.getTime())) {
      cursorDate = parsedSince;
    }
  }

  const whereCondition = cursorDate
    ? cursorId
      ? or(
          gt(students.updatedAt, cursorDate),
          and(eq(students.updatedAt, cursorDate), gt(students.id, cursorId)),
        )
      : gt(students.updatedAt, cursorDate)
    : undefined;

  const rows = await db
    .select({
      id: students.id,
      studentUniqueId: students.studentUniqueId,
      nisn: students.nisn,
      fullName: students.fullName,
      gender: students.gender,
      status: students.status,
      className: classrooms.name,
      careGroupCode: careGroups.code,
      updatedAt: students.updatedAt,
    })
    .from(students)
    .leftJoin(
      studentEnrollments,
      and(
        eq(studentEnrollments.studentId, students.id),
        activeYear
          ? eq(studentEnrollments.academicYearId, activeYear.id)
          : eq(studentEnrollments.isCurrent, true),
      ),
    )
    .leftJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
    .where(whereCondition)
    .orderBy(asc(students.updatedAt), asc(students.id))
    .limit(limit);

  const last = rows[rows.length - 1];
  const nextCursor =
    rows.length === limit && last ? `${last.updatedAt.toISOString()}|${last.id}` : null;

  return NextResponse.json({
    clientCode: auth.client.clientCode,
    count: rows.length,
    nextCursor,
    students: rows.map((r) => ({
      studentUniqueId: r.studentUniqueId,
      nisn: r.nisn,
      fullName: r.fullName,
      gender: r.gender,
      status: r.status,
      className: r.className,
      careGroupCode: r.careGroupCode,
      updatedAtIso: r.updatedAt.toISOString(),
    })),
  });
};
