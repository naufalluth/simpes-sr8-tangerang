import { and, eq, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { careGroups, classrooms, studentEnrollments, students } from "@/db/schema";
import {
  PARENT_SESSION_COOKIE_NAME,
  verifyParentSessionToken,
} from "@/modules/identity-access/domain/parent-session-token";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async () => {
  const cookieStore = await cookies();
  const parentToken = cookieStore.get(PARENT_SESSION_COOKIE_NAME)?.value;
  const parentSession = verifyParentSessionToken(parentToken);

  if (process.env.SIMPES_DEMO_MODE === "true") {
    const demoChild = parentSession
      ? DEMO_STUDENTS.find((s) => s.id === parentSession.studentId) ?? DEMO_STUDENTS[0]
      : DEMO_STUDENTS[0];
    return NextResponse.json({
      mode: "demo",
      authMethod: parentSession ? "nisn_birthdate" : "demo",
      children: [demoChild],
    });
  }

  const db = getDb();

  // Path 1: Frictionless NISN + Birth Date signed parent cookie
  if (parentSession) {
    const rows = await db
      .select({
        id: students.id,
        studentUniqueId: students.studentUniqueId,
        nisn: students.nisn,
        fullName: students.fullName,
        className: classrooms.name,
        careGroupCode: careGroups.code,
        status: students.status,
      })
      .from(students)
      .innerJoin(
        studentEnrollments,
        and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
      )
      .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
      .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
      .where(and(eq(students.id, parentSession.studentId), eq(students.status, "ACTIVE")));

    return NextResponse.json({
      mode: "live",
      authMethod: "nisn_birthdate",
      children: rows,
    });
  }

  // Path 2: Supabase Auth ORANG_TUA / ADMIN account
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  if (!authContext.roles.includes("ORANG_TUA") && !authContext.roles.includes("ADMIN")) {
    return NextResponse.json({ error: "FORBIDDEN_PARENT_PORTAL" }, { status: 403 });
  }

  if (authContext.linkedStudentIds.length === 0) {
    return NextResponse.json({ mode: "live", authMethod: "staff_session", children: [] });
  }

  const rows = await db
    .select({
      id: students.id,
      studentUniqueId: students.studentUniqueId,
      nisn: students.nisn,
      fullName: students.fullName,
      className: classrooms.name,
      careGroupCode: careGroups.code,
      status: students.status,
    })
    .from(students)
    .innerJoin(
      studentEnrollments,
      and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
    )
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
    .where(inArray(students.id, authContext.linkedStudentIds));

  return NextResponse.json({ mode: "live", authMethod: "staff_session", children: rows });
};
