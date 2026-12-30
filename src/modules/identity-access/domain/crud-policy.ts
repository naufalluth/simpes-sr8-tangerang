export interface RoleCrudCapabilities {
  canCreateStudent: boolean;
  canImportStudents: boolean;
  canEditStudentFull: boolean;
  canEditHomeroomStudentBio: boolean;
  canDeleteStudent: boolean;
  canManageClassroomsAndSchedules: boolean;
  canManageStaff: boolean;
  canApproveAttendance: boolean;
  canVoidAttendance: boolean;
  canAccessManagementPanel: boolean;
  canExportMonthlyPdf: boolean;
}

export const getRoleCrudCapabilities = (roles: string[]): RoleCrudCapabilities => {
  const isAdmin = roles.includes("ADMIN");
  const isKurikulum = roles.includes("WAKASEK_KURIKULUM");
  const isKesiswaan = roles.includes("WAKASEK_KESISWAAN");
  const isWaliKelas = roles.includes("WALI_KELAS");

  return {
    canCreateStudent: isAdmin || isKesiswaan,
    canImportStudents: isAdmin || isKesiswaan,
    canEditStudentFull: isAdmin || isKesiswaan || isKurikulum,
    canEditHomeroomStudentBio: isWaliKelas,
    canDeleteStudent: isAdmin,
    canManageClassroomsAndSchedules: isAdmin || isKurikulum,
    canManageStaff: isAdmin,
    canApproveAttendance: isAdmin || isKesiswaan,
    canVoidAttendance: isAdmin,
    canAccessManagementPanel: isAdmin || isKurikulum || isKesiswaan || isWaliKelas,
    canExportMonthlyPdf: roles.length > 0 && !roles.every((r) => r === "ORANG_TUA"),
  };
};
