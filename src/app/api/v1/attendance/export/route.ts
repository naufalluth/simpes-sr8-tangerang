import { and, desc, eq, gte, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { attendanceRecords, classrooms, studentEnrollments, students } from "@/db/schema";
import { buildAttendanceExportCsv } from "@/modules/attendance/domain/attendance-csv-exporter";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const fromDate = searchParams.get("from") ?? new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const toDate = searchParams.get("to") ?? new Date().toISOString().slice(0, 10);

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const csv = buildAttendanceExportCsv(
      DEMO_STUDENTS.map((s) => ({
        attendanceDate: toDate,
        studentUniqueId: s.studentUniqueId,
        studentName: s.fullName,
        className: s.className,
        sessionType: "CARE_SHIFT",
        status: "PRESENT",
        method: "QR_SCAN",
        scannedAt: "15:04",
        notes: null,
      })),
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rekap-absensi-sr8-${fromDate}-${toDate}.csv"`,
      },
    });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select({
      attendanceDate: attendanceRecords.attendanceDate,
      studentId: students.id,
      studentUniqueId: students.studentUniqueId,
      studentName: students.fullName,
      classroomId: classrooms.id,
      className: classrooms.name,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
      sessionType: attendanceRecords.sessionType,
      status: attendanceRecords.status,
      method: attendanceRecords.method,
      scannedAt: attendanceRecords.scannedAt,
      notes: attendanceRecords.notes,
    })
    .from(attendanceRecords)
    .innerJoin(students, eq(students.id, attendanceRecords.studentId))
    .innerJoin(
      studentEnrollments,
      and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
    )
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .where(
      and(
        eq(attendanceRecords.recordState, "ACTIVE"),
        gte(attendanceRecords.attendanceDate, fromDate),
        lte(attendanceRecords.attendanceDate, toDate),
      ),
    )
    .orderBy(desc(attendanceRecords.attendanceDate));

  const scopedRows = rows
    .filter((r) =>
      canReadStudent(authContext, {
        studentId: r.studentId,
        classroomId: r.classroomId,
        gradeLevel: r.gradeLevel,
        careGroupId: r.careGroupId,
      }),
    )
    .map((r) => ({
      attendanceDate: r.attendanceDate,
      studentUniqueId: r.studentUniqueId,
      studentName: r.studentName,
      className: r.className,
      sessionType: r.sessionType,
      status: r.status,
      method: r.method,
      scannedAt: r.scannedAt.toISOString().slice(11, 16),
      notes: r.notes,
    }));

  const csv = buildAttendanceExportCsv(scopedRows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rekap-absensi-sr8-${fromDate}-${toDate}.csv"`,
    },
  });
};
