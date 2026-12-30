import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  attendanceRecords,
  attendanceSessions,
  classrooms,
  studentEnrollments,
  studentQrCards,
  students,
} from "@/db/schema";
import { getJakartaNowParts } from "@/modules/identity-access/domain/schedule-conflict";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

const DEMO_ROSTER = [
  { studentId: "11111111-1111-4111-a111-000000000001", qrToken: "demo_qr_0001", shortName: "Ahmad F.", classroomId: "demo-cls-7a", className: "VII-A", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000002", qrToken: "demo_qr_0002", shortName: "Siti N.", classroomId: "demo-cls-7a", className: "VII-A", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000003", qrToken: "demo_qr_0003", shortName: "Rizky P.", classroomId: "demo-cls-7b", className: "VII-B", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000004", qrToken: "demo_qr_0004", shortName: "Dewi A.", classroomId: "demo-cls-7b", className: "VII-B", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000005", qrToken: "demo_qr_0005", shortName: "M. Fajar S.", classroomId: "demo-cls-8a", className: "VIII-A", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000006", qrToken: "demo_qr_0006", shortName: "Nadia L.", classroomId: "demo-cls-8a", className: "VIII-A", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000007", qrToken: "demo_qr_0007", shortName: "Budi H.", classroomId: "demo-cls-8b", className: "VIII-B", careGroupId: "A-01" },
  { studentId: "11111111-1111-4111-a111-000000000008", qrToken: "demo_qr_0008", shortName: "Rina A.", classroomId: "demo-cls-8b", className: "VIII-B", careGroupId: "A-01" },
];

export const GET = async () => {
  // Local preview mode when Supabase/DB env vars are not yet configured
  if (process.env.SIMPES_DEMO_MODE === "true") {
    return NextResponse.json({
      mode: "demo",
      roster: DEMO_ROSTER,
      fetchedAtIso: new Date().toISOString(),
    });
  }

  try {
    const user = await getAuthenticatedStaffUser();
  if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const authContext = await loadUserAuthorizationContext(user.id);
    if (!authContext || !authContext.isActive) {
      return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
    }

    const db = getDb();
    const [activeYear] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.isActive, true))
      .limit(1);

    if (!activeYear) {
      return NextResponse.json({ mode: "live", roster: [], fetchedAtIso: new Date().toISOString() });
    }

    const rows = await db
      .select({
        studentId: students.id,
        shortName: students.shortName,
        qrToken: studentQrCards.qrToken,
        classroomId: classrooms.id,
        className: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
        careGroupId: studentEnrollments.careGroupId,
      })
      .from(students)
      .innerJoin(
        studentEnrollments,
        and(
          eq(studentEnrollments.studentId, students.id),
          eq(studentEnrollments.academicYearId, activeYear.id),
        ),
      )
      .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
      .innerJoin(
        studentQrCards,
        and(
          eq(studentQrCards.studentId, students.id),
          eq(studentQrCards.status, "ACTIVE"),
        ),
      )
      .where(eq(students.status, "ACTIVE"));

    const todayIso = getJakartaNowParts(new Date()).isoDate;

    // Strict Data Minimization & Scope Enforcement: only minimal columns returned
    const scopedRows = rows.filter((row) =>
      canReadStudent(
        authContext,
        {
          studentId: row.studentId,
          classroomId: row.classroomId,
          gradeLevel: row.gradeLevel,
          careGroupId: row.careGroupId,
        },
        todayIso,
      ),
    );

    const dailyStatusMap = new Map<string, string>();
    const scopedIds = scopedRows.map((r) => r.studentId);
    if (scopedIds.length > 0) {
      const dailyRows = await db
        .select({
          studentId: attendanceRecords.studentId,
          status: attendanceRecords.status,
        })
        .from(attendanceRecords)
        .innerJoin(attendanceSessions, eq(attendanceSessions.id, attendanceRecords.sessionId))
        .where(
          and(
            eq(attendanceRecords.attendanceDate, todayIso),
            eq(attendanceRecords.sessionType, "DAILY_IN"),
            eq(attendanceRecords.recordState, "ACTIVE"),
            ne(attendanceSessions.syncStatus, "VOIDED"),
            inArray(attendanceRecords.studentId, scopedIds),
          ),
        )
        .orderBy(desc(attendanceRecords.scannedAt));

      for (const d of dailyRows) {
        if (!dailyStatusMap.has(d.studentId)) {
          dailyStatusMap.set(d.studentId, d.status);
        }
      }
    }

    const scopedRoster = scopedRows.map((row) => ({
      studentId: row.studentId,
      qrToken: row.qrToken,
      shortName: row.shortName,
      classroomId: row.classroomId,
      className: row.className,
      careGroupId: row.careGroupId,
      todayDailyStatus: dailyStatusMap.get(row.studentId) ?? null,
    }));

    return NextResponse.json({
      mode: "live",
      roster: scopedRoster,
      fetchedAtIso: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "ROSTER_FETCH_FAILED", message: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
};
