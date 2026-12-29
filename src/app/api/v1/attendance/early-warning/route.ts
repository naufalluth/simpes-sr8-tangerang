import { and, eq, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { attendanceRecords, classrooms, studentEnrollments, students } from "@/db/schema";
import { evaluateAttendanceRisk } from "@/modules/attendance/domain/early-warning-policy";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async () => {
  if (process.env.SIMPES_DEMO_MODE === "true") {
    return NextResponse.json({
      mode: "demo",
      windowDays: 14,
      alerts: [
        {
          studentId: DEMO_STUDENTS[6].id,
          studentUniqueId: DEMO_STUDENTS[6].studentUniqueId,
          fullName: DEMO_STUDENTS[6].fullName,
          className: DEMO_STUDENTS[6].className,
          absentCount: 3,
          lateCount: 1,
          ...evaluateAttendanceRisk(3, 1),
        },
        {
          studentId: DEMO_STUDENTS[2].id,
          studentUniqueId: DEMO_STUDENTS[2].studentUniqueId,
          fullName: DEMO_STUDENTS[2].fullName,
          className: DEMO_STUDENTS[2].className,
          absentCount: 0,
          lateCount: 3,
          ...evaluateAttendanceRisk(0, 3),
        },
      ],
    });
  }

  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const fromDate = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const db = getDb();

  const rows = await db
    .select({
      studentId: students.id,
      studentUniqueId: students.studentUniqueId,
      fullName: students.fullName,
      classroomId: classrooms.id,
      className: classrooms.name,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
      absentCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'ABSENT' then 1 else 0 end), 0)`,
      lateCount: sql<number>`coalesce(sum(case when ${attendanceRecords.status} = 'LATE' then 1 else 0 end), 0)`,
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
      ),
    )
    .groupBy(
      students.id,
      students.studentUniqueId,
      students.fullName,
      classrooms.id,
      classrooms.name,
      classrooms.gradeLevel,
      studentEnrollments.careGroupId,
    );

  const alerts = rows
    .filter((r) =>
      canReadStudent(authContext, {
        studentId: r.studentId,
        classroomId: r.classroomId,
        gradeLevel: r.gradeLevel,
        careGroupId: r.careGroupId,
      }),
    )
    .map((r) => {
      const risk = evaluateAttendanceRisk(r.absentCount, r.lateCount);
      return {
        studentId: r.studentId,
        studentUniqueId: r.studentUniqueId,
        fullName: r.fullName,
        className: r.className,
        absentCount: r.absentCount,
        lateCount: r.lateCount,
        ...risk,
      };
    })
    .filter((item) => item.level !== "NORMAL")
    .sort((a, b) => (a.level === "HIGH" ? -1 : b.level === "HIGH" ? 1 : 0));

  return NextResponse.json({ mode: "live", windowDays: 14, alerts });
};
