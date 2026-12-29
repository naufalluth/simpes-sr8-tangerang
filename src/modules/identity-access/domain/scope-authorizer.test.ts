import { describe, expect, it } from "vitest";
import {
  canReadStudent,
  type StudentScopeTarget,
  type UserAuthorizationContext,
} from "./scope-authorizer";

const baseActor: UserAuthorizationContext = {
  userId: "user-1",
  isActive: true,
  roles: [],
  homeroomClassroomIds: [],
  teachingClassroomIds: [],
  counselorScope: { isAllStudents: false, classroomIds: [], gradeLevels: [] },
  linkedStudentIds: [],
};

const studentA: StudentScopeTarget = {
  studentId: "stu-a",
  classroomId: "cls-7a",
  gradeLevel: 7,
};

const studentB: StudentScopeTarget = {
  studentId: "stu-b",
  classroomId: "cls-7b",
  gradeLevel: 7,
};

const studentC: StudentScopeTarget = {
  studentId: "stu-c",
  classroomId: "cls-8a",
  gradeLevel: 8,
};

describe("ScopeAuthorizer — Teacher-Only IDOR Policies", () => {
  it("denies Wali Kelas VII-A from reading student in VII-B (IDOR protection)", () => {
    const waliKelas: UserAuthorizationContext = {
      ...baseActor,
      roles: ["WALI_KELAS"],
      homeroomClassroomIds: ["cls-7a"],
    };

    expect(canReadStudent(waliKelas, studentA)).toBe(true);
    expect(canReadStudent(waliKelas, studentB)).toBe(false);
  });

  it("allows Guru Mapel to read only students in assigned teaching classrooms", () => {
    const guruMapel: UserAuthorizationContext = {
      ...baseActor,
      roles: ["GURU_MAPEL"],
      teachingClassroomIds: ["cls-7a", "cls-8a"],
    };

    expect(canReadStudent(guruMapel, studentA)).toBe(true);
    expect(canReadStudent(guruMapel, studentB)).toBe(false);
    expect(canReadStudent(guruMapel, studentC)).toBe(true);
  });

  it("allows Guru BK to read students within assigned grade level scope", () => {
    const guruBk: UserAuthorizationContext = {
      ...baseActor,
      roles: ["GURU_BK"],
      counselorScope: {
        isAllStudents: false,
        classroomIds: [],
        gradeLevels: [7],
      },
    };

    expect(canReadStudent(guruBk, studentA)).toBe(true);
    expect(canReadStudent(guruBk, studentB)).toBe(true);
    expect(canReadStudent(guruBk, studentC)).toBe(false);
  });

  it("blocks deactivated accounts even if they hold ADMIN role", () => {
    const inactiveAdmin: UserAuthorizationContext = {
      ...baseActor,
      isActive: false,
      roles: ["ADMIN"],
    };

    expect(canReadStudent(inactiveAdmin, studentA)).toBe(false);
  });
});
