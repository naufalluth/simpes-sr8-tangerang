import { and, asc, eq, gte, lte, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  attendanceSessions,
  classrooms,
  subjects,
  teacherSubjectAssignments,
  teachingSchedules,
  users,
} from "@/db/schema";
import { getJakartaNowParts } from "@/modules/identity-access/domain/schedule-conflict";
import { computeTeachingRealization } from "@/modules/identity-access/domain/teaching-realization";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

export const GET = async (request: Request) => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const jakartaNow = getJakartaNowParts(new Date());
  const currentMonth = jakartaNow.isoDate.slice(0, 7);
  const rawMonth = new URL(request.url).searchParams.get("month")?.trim() ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : currentMonth;
  const [yearNum, monthNum] = month.split("-").map(Number);

  const startIso = `${month}-01`;
  const endIso = `${month}-31`;
  const upToIsoDate =
    month === currentMonth
      ? jakartaNow.isoDate
      : month < currentMonth
        ? undefined
        : "0000-00-00";

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({
      academicYearLabel: "Belum diatur",
      month,
      upToIsoDate: upToIsoDate ?? null,
      canViewAllRealization: false,
      classrooms: [],
      teachers: [],
      schedules: [],
      realization: [],
    });
  }

  const [classroomRows, scheduleRows, sessionRows] = await Promise.all([
    db
      .select({
        id: classrooms.id,
        name: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
      })
      .from(classrooms)
      .where(eq(classrooms.academicYearId, activeYear.id))
      .orderBy(asc(classrooms.gradeLevel), asc(classrooms.name)),
    db
      .select({
        scheduleId: teachingSchedules.id,
        assignmentId: teachingSchedules.assignmentId,
        dayOfWeek: teachingSchedules.dayOfWeek,
        slotNumber: teachingSchedules.slotNumber,
        slotEnd: teachingSchedules.slotEnd,
        startTime: teachingSchedules.startTime,
        endTime: teachingSchedules.endTime,
        roomName: teachingSchedules.roomName,
        teacherId: users.id,
        teacherName: users.fullName,
        classroomId: classrooms.id,
        className: classrooms.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
      })
      .from(teachingSchedules)
      .innerJoin(
        teacherSubjectAssignments,
        eq(teacherSubjectAssignments.id, teachingSchedules.assignmentId),
      )
      .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
      .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
      .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
      .where(eq(teachingSchedules.academicYearId, activeYear.id))
      .orderBy(
        asc(teachingSchedules.dayOfWeek),
        asc(teachingSchedules.startTime),
        asc(classrooms.name),
      ),
    db
      .select({
        sessionId: attendanceSessions.id,
        sessionDate: attendanceSessions.sessionDate,
        conductorId: attendanceSessions.conductedBy,
        conductorName: users.fullName,
        classroomId: classrooms.id,
        subjectId: subjects.id,
        sessionSlot: attendanceSessions.sessionSlot,
      })
      .from(attendanceSessions)
      .innerJoin(users, eq(users.id, attendanceSessions.conductedBy))
      .innerJoin(classrooms, eq(classrooms.id, attendanceSessions.classroomId))
      .innerJoin(subjects, eq(subjects.id, attendanceSessions.subjectId))
      .where(
        and(
          eq(attendanceSessions.academicYearId, activeYear.id),
          eq(attendanceSessions.sessionType, "SUBJECT"),
          ne(attendanceSessions.syncStatus, "VOIDED"),
          gte(attendanceSessions.sessionDate, startIso),
          lte(attendanceSessions.sessionDate, endIso),
        ),
      ),
  ]);

  const teacherMap = new Map<string, string>();
  for (const s of scheduleRows) teacherMap.set(s.teacherId, s.teacherName);
  const teachers = Array.from(teacherMap.entries())
    .map(([id, fullName]) => ({ id, fullName }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const allRealization = computeTeachingRealization({
    year: yearNum,
    month1To12: monthNum,
    upToIsoDate,
    schedules: scheduleRows,
    subjectSessions: sessionRows,
  });

  const canViewAllRealization = authContext.roles.some((r) =>
    ["ADMIN", "WAKASEK_KURIKULUM", "WAKASEK_KESISWAAN", "GURU_BK"].includes(r),
  );

  const realization = canViewAllRealization
    ? allRealization
    : allRealization.filter((r) => r.teacherId === user.id);

  return NextResponse.json({
    academicYearLabel: `${activeYear.name} (${activeYear.semester})`,
    month,
    upToIsoDate: upToIsoDate ?? null,
    canViewAllRealization,
    classrooms: classroomRows,
    teachers,
    schedules: scheduleRows,
    realization,
  });
};
