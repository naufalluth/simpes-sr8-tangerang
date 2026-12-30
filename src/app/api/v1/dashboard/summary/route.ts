import { and, asc, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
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
  subjects,
  teacherSubjectAssignments,
  teachingSchedules,
  users,
} from "@/db/schema";
import {
  resolveLiveTeachingBeacons,
  type TodayScheduleInput,
  type TodaySubjectSessionInput,
} from "@/modules/identity-access/domain/live-teaching-beacon";
import { getJakartaNowParts } from "@/modules/identity-access/domain/schedule-conflict";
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
  const now = new Date();
  const jakartaNow = getJakartaNowParts(now);
  const todayIso = jakartaNow.isoDate;
  const todayWeekday = jakartaNow.dayOfWeek;
  const currentTimeHHMM = jakartaNow.timeHHMM;
  const fourteenDaysAgoIso = new Date(now.getTime() - 14 * 86_400_000).toISOString().slice(0, 10);

  const [[userRow], [activeYear], [settingsRow], enrollmentRows, recentSessions, subjectSessionsRaw] =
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
      db
        .select({
          sessionId: attendanceSessions.id,
          conductorId: attendanceSessions.conductedBy,
          conductorName: users.fullName,
          classroomId: classrooms.id,
          className: classrooms.name,
          subjectId: subjects.id,
          subjectCode: subjects.code,
          subjectName: subjects.name,
          sessionSlot: attendanceSessions.sessionSlot,
          startedAt: attendanceSessions.startedAt,
          serverSyncedAt: attendanceSessions.serverSyncedAt,
          recordedCount: sql<number>`count(${attendanceRecords.id})`,
          presentCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} IN ('PRESENT', 'LATE') then 1 else 0 end), 0)`,
        })
        .from(attendanceSessions)
        .innerJoin(users, eq(users.id, attendanceSessions.conductedBy))
        .innerJoin(classrooms, eq(classrooms.id, attendanceSessions.classroomId))
        .innerJoin(subjects, eq(subjects.id, attendanceSessions.subjectId))
        .leftJoin(
          attendanceRecords,
          and(
            eq(attendanceRecords.sessionId, attendanceSessions.id),
            eq(attendanceRecords.recordState, "ACTIVE"),
          ),
        )
        .where(
          and(
            eq(attendanceSessions.sessionDate, todayIso),
            eq(attendanceSessions.sessionType, "SUBJECT"),
            ne(attendanceSessions.syncStatus, "VOIDED"),
          ),
        )
        .groupBy(
          attendanceSessions.id,
          attendanceSessions.conductedBy,
          users.fullName,
          classrooms.id,
          classrooms.name,
          subjects.id,
          subjects.code,
          subjects.name,
          attendanceSessions.sessionSlot,
          attendanceSessions.startedAt,
          attendanceSessions.serverSyncedAt,
        ),
    ]);

  let schedulesToday: TodayScheduleInput[] = [];
  if (activeYear && todayWeekday >= 1 && todayWeekday <= 6) {
    schedulesToday = await db
      .select({
        scheduleId: teachingSchedules.id,
        assignmentId: teachingSchedules.assignmentId,
        teacherId: users.id,
        teacherName: users.fullName,
        classroomId: classrooms.id,
        className: classrooms.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        dayOfWeek: teachingSchedules.dayOfWeek,
        slotNumber: teachingSchedules.slotNumber,
        slotEnd: teachingSchedules.slotEnd,
        startTime: teachingSchedules.startTime,
        endTime: teachingSchedules.endTime,
        roomName: teachingSchedules.roomName,
      })
      .from(teachingSchedules)
      .innerJoin(
        teacherSubjectAssignments,
        eq(teacherSubjectAssignments.id, teachingSchedules.assignmentId),
      )
      .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
      .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
      .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
      .where(
        and(
          eq(teachingSchedules.academicYearId, activeYear.id),
          eq(teachingSchedules.dayOfWeek, todayWeekday),
        ),
      )
      .orderBy(asc(teachingSchedules.startTime), asc(classrooms.name));
  }

  const subjectSessionsToday: TodaySubjectSessionInput[] = subjectSessionsRaw.map((row) => ({
    ...row,
    recordedCount: Number(row.recordedCount ?? 0),
    presentCount: Number(row.presentCount ?? 0),
  }));

  const beaconResult = resolveLiveTeachingBeacons({
    now,
    currentTimeHHMM,
    schedulesToday,
    subjectSessionsToday,
  });

  const attendedKeySet = new Set(
    subjectSessionsToday.map(
      (s) => `${s.classroomId}:${s.subjectId}:${s.sessionSlot}`,
    ),
  );

  const isLeaderView =
    authContext.roles.includes("ADMIN") ||
    authContext.roles.includes("WAKASEK_KURIKULUM");
  const ownSchedules = schedulesToday.filter((s) => s.teacherId === user.id);
  const visibleSchedules =
    ownSchedules.length > 0
      ? ownSchedules
      : isLeaderView
        ? schedulesToday.slice(0, 12)
        : [];

  const todaySchedules = visibleSchedules.map((s) => ({
    scheduleId: s.scheduleId,
    teacherId: s.teacherId,
    teacherName: s.teacherName,
    classroomId: s.classroomId,
    className: s.className,
    subjectId: s.subjectId,
    subjectCode: s.subjectCode,
    subjectName: s.subjectName,
    slotNumber: s.slotNumber,
    slotEnd: s.slotEnd ?? null,
    startTime: s.startTime,
    endTime: s.endTime,
    roomName: s.roomName,
    isAttended: attendedKeySet.has(`${s.classroomId}:${s.subjectId}:${s.slotNumber}`),
    isNow: s.startTime <= currentTimeHHMM && currentTimeHHMM < s.endTime,
  }));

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
    liveTeaching: {
      serverTimeWibLabel: jakartaNow.displayLabel,
      isoDate: todayIso,
      activeClasses: beaconResult.activeClasses,
      nextUpcomingSlot: beaconResult.nextUpcomingSlot,
    },
    todaySchedules,
    recentSessions,
  });
};
