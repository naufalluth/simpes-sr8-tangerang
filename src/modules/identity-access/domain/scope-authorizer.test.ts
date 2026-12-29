import { describe, expect, it } from "vitest";
import {
  canReadStudent,
  canSubmitShiftSession,
  type StudentScopeTarget,
  type UserAuthorizationContext,
} from "./scope-authorizer";

const baseActor: UserAuthorizationContext = {
  userId: "user-1",
  isActive: true,
  roles: [],
  homeroomClassroomIds: [],
  teachingClassroomIds: [],
  careGroupShifts: [],
  activeSubstitutions: [],
  counselorScope: { isAllStudents: false, classroomIds: [], gradeLevels: [] },
  linkedStudentIds: [],
};

const studentA: StudentScopeTarget = {
  studentId: "stu-a",
  classroomId: "cls-7a",
  gradeLevel: 7,
  careGroupId: "cg-a01",
};

const studentB: StudentScopeTarget = {
  studentId: "stu-b",
  classroomId: "cls-7b",
  gradeLevel: 7,
  careGroupId: "cg-a02",
};

describe("ScopeAuthorizer — IDOR & 3-Shift Wali Asuh Policies", () => {
  it("denies Wali Kelas VII-A from reading student in VII-B (IDOR protection)", () => {
    const waliKelas: UserAuthorizationContext = {
      ...baseActor,
      roles: ["WALI_KELAS"],
      homeroomClassroomIds: ["cls-7a"],
    };

    expect(canReadStudent(waliKelas, studentA)).toBe(true);
    expect(canReadStudent(waliKelas, studentB)).toBe(false);
  });

  it("allows Wali Asuh Shift 2 to read same care group for handover, but only submit Shift 2 sessions", () => {
    const waliAsuhShift2: UserAuthorizationContext = {
      ...baseActor,
      roles: ["WALI_ASUH"],
      careGroupShifts: [{ careGroupId: "cg-a01", shiftCode: "SHIFT_2" }],
    };

    expect(canReadStudent(waliAsuhShift2, studentA)).toBe(true);
    expect(canReadStudent(waliAsuhShift2, studentB)).toBe(false);
    expect(canSubmitShiftSession(waliAsuhShift2, "cg-a01", "SHIFT_2", "2026-12-29")).toBe(true);
    expect(canSubmitShiftSession(waliAsuhShift2, "cg-a01", "SHIFT_1", "2026-12-29")).toBe(false);
  });

  it("allows temporary Substitute Shift Wali Asuh only on the approved date and shift", () => {
    const substitute: UserAuthorizationContext = {
      ...baseActor,
      roles: ["WALI_ASUH"],
      activeSubstitutions: [
        { careGroupId: "cg-a01", shiftCode: "SHIFT_1", substitutionDate: "2026-12-29" },
      ],
    };

    expect(canReadStudent(substitute, studentA, "2026-12-29")).toBe(true);
    expect(canReadStudent(substitute, studentA, "2026-12-30")).toBe(false);
    expect(canSubmitShiftSession(substitute, "cg-a01", "SHIFT_1", "2026-12-29")).toBe(true);
    expect(canSubmitShiftSession(substitute, "cg-a01", "SHIFT_1", "2026-12-30")).toBe(false);
  });

  it("blocks deactivated accounts even if they hold ADMIN role", () => {
    const inactiveAdmin: UserAuthorizationContext = {
      ...baseActor,
      isActive: false,
      roles: ["ADMIN"],
    };

    expect(canReadStudent(inactiveAdmin, studentA)).toBe(false);
    expect(canSubmitShiftSession(inactiveAdmin, "cg-a01", "SHIFT_1", "2026-12-29")).toBe(false);
  });
});
