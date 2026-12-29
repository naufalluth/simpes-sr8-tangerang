export type RoleCode =
  | "ADMIN"
  | "WALI_KELAS"
  | "GURU_MAPEL"
  | "GURU_BK"
  | "WAKASEK_KURIKULUM"
  | "WAKASEK_KESISWAAN"
  | "ORANG_TUA";

export interface UserAuthorizationContext {
  userId: string;
  isActive: boolean;
  roles: RoleCode[];
  homeroomClassroomIds: string[];
  teachingClassroomIds: string[];
  counselorScope: {
    isAllStudents: boolean;
    classroomIds: string[];
    gradeLevels: number[];
  };
  linkedStudentIds: string[];
}

export interface StudentScopeTarget {
  studentId: string;
  classroomId: string;
  gradeLevel: number;
  careGroupId?: string | null;
}

const SCHOOL_WIDE_READ_ROLES: RoleCode[] = [
  "ADMIN",
  "WAKASEK_KURIKULUM",
  "WAKASEK_KESISWAAN",
];

export const canReadStudent = (
  actor: UserAuthorizationContext,
  student: StudentScopeTarget,
  _currentDate?: string,
): boolean => {
  if (!actor.isActive) return false;
  if (actor.roles.some((r) => SCHOOL_WIDE_READ_ROLES.includes(r))) return true;

  if (
    actor.roles.includes("WALI_KELAS") &&
    actor.homeroomClassroomIds.includes(student.classroomId)
  ) {
    return true;
  }

  if (
    actor.roles.includes("GURU_MAPEL") &&
    actor.teachingClassroomIds.includes(student.classroomId)
  ) {
    return true;
  }

  if (actor.roles.includes("GURU_BK")) {
    if (actor.counselorScope.isAllStudents) return true;
    if (actor.counselorScope.classroomIds.includes(student.classroomId)) return true;
    if (actor.counselorScope.gradeLevels.includes(student.gradeLevel)) return true;
  }

  if (
    actor.roles.includes("ORANG_TUA") &&
    actor.linkedStudentIds.includes(student.studentId)
  ) {
    return true;
  }

  return false;
};
