export type RoleCode =
  | "ADMIN"
  | "WALI_ASUH"
  | "WALI_KELAS"
  | "GURU_MAPEL"
  | "GURU_BK"
  | "WAKASEK_KURIKULUM"
  | "WAKASEK_KESISWAAN"
  | "ORANG_TUA";

export type ShiftCode = "SHIFT_1" | "SHIFT_2" | "SHIFT_3";

export interface UserAuthorizationContext {
  userId: string;
  isActive: boolean;
  roles: RoleCode[];
  homeroomClassroomIds: string[];
  teachingClassroomIds: string[];
  careGroupShifts: Array<{ careGroupId: string; shiftCode: ShiftCode }>;
  activeSubstitutions: Array<{
    careGroupId: string;
    shiftCode: ShiftCode;
    substitutionDate: string; // YYYY-MM-DD
  }>;
  counselorScope: {
    isAllStudents: boolean;
    classroomIds: string[];
    gradeLevels: number[];
  };
  linkedStudentIds: string[]; // Fase 3: Orang Tua
}

export interface StudentScopeTarget {
  studentId: string;
  classroomId: string;
  gradeLevel: number;
  careGroupId: string | null;
}

const SCHOOL_WIDE_READ_ROLES: RoleCode[] = [
  "ADMIN",
  "WAKASEK_KURIKULUM",
  "WAKASEK_KESISWAAN",
];

export const canReadStudent = (
  actor: UserAuthorizationContext,
  student: StudentScopeTarget,
  currentDate?: string,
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

  if (actor.roles.includes("WALI_ASUH") && student.careGroupId) {
    // Cross-shift read allowed within same care group for shift handover continuity
    const assignedToGroup = actor.careGroupShifts.some(
      (s) => s.careGroupId === student.careGroupId,
    );
    if (assignedToGroup) return true;

    const substitutingGroup = actor.activeSubstitutions.some(
      (sub) =>
        sub.careGroupId === student.careGroupId &&
        (!currentDate || sub.substitutionDate === currentDate),
    );
    if (substitutingGroup) return true;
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

export const canSubmitShiftSession = (
  actor: UserAuthorizationContext,
  careGroupId: string,
  shiftCode: ShiftCode,
  sessionDate: string,
): boolean => {
  if (!actor.isActive) return false;
  if (actor.roles.includes("ADMIN")) return true;
  if (!actor.roles.includes("WALI_ASUH")) return false;

  const hasPermanentShift = actor.careGroupShifts.some(
    (s) => s.careGroupId === careGroupId && s.shiftCode === shiftCode,
  );
  if (hasPermanentShift) return true;

  return actor.activeSubstitutions.some(
    (sub) =>
      sub.careGroupId === careGroupId &&
      sub.shiftCode === shiftCode &&
      sub.substitutionDate === sessionDate,
  );
};
