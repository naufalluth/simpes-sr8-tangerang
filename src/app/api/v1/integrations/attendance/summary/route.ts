import { and, eq, gte, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { attendanceRecords, students } from "@/db/schema";
import { authenticateIntegrationRequest } from "@/modules/integration-gateway/application/authenticate-integration-request";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (request: Request) => {
  const auth = await authenticateIntegrationRequest(request, "attendance:read");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const fromDate = searchParams.get("from") ?? new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const toDate = searchParams.get("to") ?? new Date().toISOString().slice(0, 10);

  if (auth.client.mode === "demo") {
    return NextResponse.json({
      clientCode: auth.client.clientCode,
      fromDate,
      toDate,
      summary: DEMO_STUDENTS.map((s) => ({
        studentUniqueId: s.studentUniqueId,
        fullName: s.fullName,
        presentCount: 22,
        lateCount: s.studentUniqueId.endsWith("0003") ? 3 : 0,
        sickCount: 1,
        excusedCount: 0,
        absentCount: s.studentUniqueId.endsWith("0007") ? 3 : 0,
      })),
    });
  }

  const db = getDb();
  const rows = await db
    .select({
      studentUniqueId: students.studentUniqueId,
      fullName: students.fullName,
      presentCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'PRESENT' then 1 else 0 end), 0)`,
      lateCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'LATE' then 1 else 0 end), 0)`,
      sickCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'SICK' then 1 else 0 end), 0)`,
      excusedCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} IN ('EXCUSED', 'DISPENSATION') then 1 else 0 end), 0)`,
      absentCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'ABSENT' then 1 else 0 end), 0)`,
    })
    .from(attendanceRecords)
    .innerJoin(students, eq(students.id, attendanceRecords.studentId))
    .where(
      and(
        eq(attendanceRecords.recordState, "ACTIVE"),
        gte(attendanceRecords.attendanceDate, fromDate),
        lte(attendanceRecords.attendanceDate, toDate),
      ),
    )
    .groupBy(students.studentUniqueId, students.fullName);

  return NextResponse.json({
    clientCode: auth.client.clientCode,
    fromDate,
    toDate,
    summary: rows,
  });
};
