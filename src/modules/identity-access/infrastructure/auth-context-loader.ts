import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  academicYears,
  classrooms,
  counselorScopeAssignments,
  parentStudentLinks,
  roles,
  teacherSubjectAssignments,
  userRoles,
  users,
} from "@/db/schema";
import type {
  RoleCode,
  UserAuthorizationContext,
} from "../domain/scope-authorizer";

export const loadUserAuthorizationContext = async (
  userId: string,
): Promise<UserAuthorizationContext | null> => {
  const db = getDb();

  const [userRow] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!userRow) return null;

  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  const [
    roleRows,
    homeroomRows,
    teachingRows,
    counselorRows,
    parentLinks,
  ] = await Promise.all([
    db
      .select({ code: roles.code })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId)),
    activeYear
      ? db
          .select({ id: classrooms.id })
          .from(classrooms)
          .where(
            and(
              eq(classrooms.academicYearId, activeYear.id),
              eq(classrooms.homeroomTeacherId, userId),
            ),
          )
      : Promise.resolve([]),
    activeYear
      ? db
          .select({ classroomId: teacherSubjectAssignments.classroomId })
          .from(teacherSubjectAssignments)
          .where(
            and(
              eq(teacherSubjectAssignments.academicYearId, activeYear.id),
              eq(teacherSubjectAssignments.userId, userId),
            ),
          )
      : Promise.resolve([]),
    activeYear
      ? db
          .select()
          .from(counselorScopeAssignments)
          .where(
            and(
              eq(counselorScopeAssignments.academicYearId, activeYear.id),
              eq(counselorScopeAssignments.userId, userId),
            ),
          )
      : Promise.resolve([]),
    db
      .select({ studentId: parentStudentLinks.studentId })
      .from(parentStudentLinks)
      .where(eq(parentStudentLinks.parentUserId, userId)),
  ]);

  return {
    userId: userRow.id,
    isActive: userRow.isActive,
    roles: roleRows
      .map((r) => r.code as RoleCode)
      .filter((code) => (code as string) !== "WALI_ASUH"),
    homeroomClassroomIds: homeroomRows.map((c) => c.id),
    teachingClassroomIds: Array.from(new Set(teachingRows.map((t) => t.classroomId))),
    counselorScope: {
      isAllStudents: counselorRows.some((c) => c.isAllStudents),
      classroomIds: counselorRows
        .map((c) => c.classroomId)
        .filter((id): id is string => Boolean(id)),
      gradeLevels: counselorRows
        .map((c) => c.gradeLevel)
        .filter((lvl): lvl is number => lvl !== null),
    },
    linkedStudentIds: parentLinks.map((p) => p.studentId),
  };
};
