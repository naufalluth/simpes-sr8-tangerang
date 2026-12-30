import { describe, expect, it } from "vitest";
import { getRoleCrudCapabilities } from "./crud-policy";

describe("getRoleCrudCapabilities", () => {
  it("grants full CRUD to ADMIN", () => {
    const cap = getRoleCrudCapabilities(["ADMIN"]);
    expect(cap.canCreateStudent).toBe(true);
    expect(cap.canEditStudentFull).toBe(true);
    expect(cap.canDeleteStudent).toBe(true);
    expect(cap.canManageClassroomsAndSchedules).toBe(true);
    expect(cap.canManageStaff).toBe(true);
    expect(cap.canApproveAttendance).toBe(true);
    expect(cap.canVoidAttendance).toBe(true);
  });

  it("limits WAKASEK_KURIKULUM to classrooms/schedules and student edit (no delete/staff)", () => {
    const cap = getRoleCrudCapabilities(["WAKASEK_KURIKULUM"]);
    expect(cap.canManageClassroomsAndSchedules).toBe(true);
    expect(cap.canEditStudentFull).toBe(true);
    expect(cap.canCreateStudent).toBe(false);
    expect(cap.canDeleteStudent).toBe(false);
    expect(cap.canManageStaff).toBe(false);
  });

  it("allows WAKASEK_KESISWAAN to create/import/edit students and approve attendance without hard delete", () => {
    const cap = getRoleCrudCapabilities(["WAKASEK_KESISWAAN"]);
    expect(cap.canCreateStudent).toBe(true);
    expect(cap.canImportStudents).toBe(true);
    expect(cap.canEditStudentFull).toBe(true);
    expect(cap.canApproveAttendance).toBe(true);
    expect(cap.canDeleteStudent).toBe(false);
    expect(cap.canManageStaff).toBe(false);
  });

  it("restricts WALI_KELAS to homeroom student bio edits and PDF export", () => {
    const cap = getRoleCrudCapabilities(["WALI_KELAS"]);
    expect(cap.canEditHomeroomStudentBio).toBe(true);
    expect(cap.canEditStudentFull).toBe(false);
    expect(cap.canCreateStudent).toBe(false);
    expect(cap.canDeleteStudent).toBe(false);
    expect(cap.canAccessManagementPanel).toBe(true);
    expect(cap.canExportMonthlyPdf).toBe(true);
  });

  it("keeps GURU_MAPEL and GURU_BK out of management panel", () => {
    expect(getRoleCrudCapabilities(["GURU_MAPEL"]).canAccessManagementPanel).toBe(false);
    expect(getRoleCrudCapabilities(["GURU_BK"]).canAccessManagementPanel).toBe(false);
    expect(getRoleCrudCapabilities(["ORANG_TUA"]).canExportMonthlyPdf).toBe(false);
  });
});
