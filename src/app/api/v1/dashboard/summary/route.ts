import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  attendanceRecords,
  attendanceSessions,
  classrooms,
  schoolSettings,
  studentEnrollments,
  students,
  users,
} from "@/db/schema";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

export const GET = async () => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const db = getDb();
  const todayIso = new Date().toISOString().slice(0, 10);
  const fourteenDaysAgoIso = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);

  const [[userRow], [activeYear], [settingsRow], enrollmentRows, recentSessions] =
    await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          mustChangePassword: users.mustChangePassword,
        })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1),
      db.select().from(academicYears).where(eq(academicYears.isActive, true)).limit(1),
      db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1),
      db
        .select({
          studentId: students.id,
          classroomId: classrooms.id,
          gradeLevel: classrooms.gradeLevel,
          careGroupId: studentEnrollments.careGroupId,
        })
        .from(students)
        .innerJoin(
          studentEnrollments,
          and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
        )
        .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
        .where(eq(students.status, "ACTIVE")),
      db
        .select({
          id: attendanceSessions.id,
          sessionDate: attendanceSessions.sessionDate,
          sessionType: attendanceSessions.sessionType,
          syncStatus: attendanceSessions.syncStatus,
          locationStatus: attendanceSessions.locationStatus,
          conductedByName: users.fullName,
        })
        .from(attendanceSessions)
        .innerJoin(users, eq(users.id, attendanceSessions.conductedBy))
        .orderBy(desc(attendanceSessions.serverSyncedAt))
        .limit(5),
    ]);

  const scopedStudentIds = enrollmentRows
    .filter((row) =>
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
    )
    .map((r) => r.studentId);

  let todayPresent = 0;
  let todayTotal = 0;
  let earlyWarningCount = 0;

  if (scopedStudentIds.length > 0) {
    const [todayStats] = await db
      .select({
        present: sql<number>`coalesce(sum(case when ${attendanceRecords.status} IN ('PRESENT', 'LATE') then 1 else 0 end), 0)`,
        total: sql<number>`count(*)`,
      })
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.attendanceDate, todayIso),
          eq(attendanceRecords.recordState, "ACTIVE"),
          inArray(attendanceRecords.studentId, scopedStudentIds),
        ),
      );

    todayPresent = Number(todayStats?.present ?? 0);
    todayTotal = Number(todayStats?.total ?? 0);

    const riskRows = await db
      .select({
        studentId: attendanceRecords.studentId,
        absentCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'ABSENT' then 1 else 0 end), 0)`,
        lateCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'LATE' then 1 else 0 end), 0)`,
      })
      .from(attendanceRecords)
      .where(
        and(
          gte(attendanceRecords.attendanceDate, fourteenDaysAgoIso),
          eq(attendanceRecords.recordState, "ACTIVE"),
          inArray(attendanceRecords.studentId, scopedStudentIds),
        ),
      )
      .groupBy(attendanceRecords.studentId);

    earlyWarningCount = riskRows.filter(
      (r) => Number(r.absentCount) >= 2 || Number(r.lateCount) >= 3,
    ).length;
  }

  const [pendingRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(attendanceSessions)
    .where(eq(attendanceSessions.syncStatus, "PENDING_ADMIN_APPROVAL"));

  const todayAttendanceRatePct =
    todayTotal > 0 ? Math.round((todayPresent / todayTotal) * 100) : null;

  return NextResponse.json({
    user: {
      id: userRow?.id ?? user.id,
      email: userRow?.email ?? user.email,
      fullName: userRow?.fullName ?? user.email,
      roles: authContext.roles,
      mustChangePassword: Boolean(userRow?.mustChangePassword),
    },
    school: {
      name: settingsRow?.schoolName ?? "Sekolah Rakyat 8 Kabupaten Tangerang",
      academicYear: activeYear ? `${activeYear.name} (${activeYear.semester})` : "Belum diatur",
      geofenceRadiusMeters: settingsRow?.geofenceRadiusMeters ?? 200,
      geofencePolicy: settingsRow?.geofencePolicy ?? "SOFT_FLAG",
    },
    metrics: {
      scopedStudentsCount: scopedStudentIds.length,
      todayAttendanceRatePct,
      todayRecordedCount: todayTotal,
      pendingApprovalsCount: Number(pendingRow?.count ?? 0),
      earlyWarningCount,
    },
    recentSessions,
  });
};
