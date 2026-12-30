import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  classrooms,
  subjects,
  teacherSubjectAssignments,
  users,
} from "@/db/schema";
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
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  const subjectRows = await db
    .select({ id: subjects.id, code: subjects.code, name: subjects.name })
    .from(subjects)
    .where(eq(subjects.isActive, true))
    .orderBy(asc(subjects.code));

  if (!activeYear) {
    return NextResponse.json({
      assignments: [],
      classrooms: [],
      subjects: subjectRows,
    });
  }

  const isLeader =
    authContext.roles.includes("ADMIN") ||
    authContext.roles.includes("WAKASEK_KURIKULUM");

  const [classroomRows, assignmentRows] = await Promise.all([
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
        id: teacherSubjectAssignments.id,
        userId: teacherSubjectAssignments.userId,
        teacherName: users.fullName,
        classroomId: classrooms.id,
        className: classrooms.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
      })
      .from(teacherSubjectAssignments)
      .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
      .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
      .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
      .where(
        isLeader
          ? eq(teacherSubjectAssignments.academicYearId, activeYear.id)
          : and(
              eq(teacherSubjectAssignments.academicYearId, activeYear.id),
              eq(teacherSubjectAssignments.userId, user.id),
            ),
      )
      .orderBy(asc(classrooms.name), asc(subjects.code)),
  ]);

  return NextResponse.json({
    assignments: assignmentRows,
    classrooms: classroomRows,
    subjects: subjectRows,
  });
};
