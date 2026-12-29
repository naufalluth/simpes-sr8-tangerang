export interface StudentDirectoryItem {
  id: string;
  studentUniqueId: string;
  nisn: string | null;
  fullName: string;
  shortName: string;
  gender: "L" | "P";
  status: string;
  className: string;
  careGroupCode: string | null;
  qrToken: string;
  attendanceRatePct: number;
}

export const DEMO_STUDENTS: StudentDirectoryItem[] = [
  { id: "11111111-1111-4111-a111-000000000001", studentUniqueId: "SR8-2026-0001", nisn: "0111000001", fullName: "Ahmad Fauzi", shortName: "Ahmad F.", gender: "L", status: "ACTIVE", className: "VII-A", careGroupCode: "A-01", qrToken: "demo_qr_0001", attendanceRatePct: 96 },
  { id: "11111111-1111-4111-a111-000000000002", studentUniqueId: "SR8-2026-0002", nisn: "0111000002", fullName: "Siti Nurhaliza", shortName: "Siti N.", gender: "P", status: "ACTIVE", className: "VII-A", careGroupCode: "A-01", qrToken: "demo_qr_0002", attendanceRatePct: 98 },
  { id: "11111111-1111-4111-a111-000000000003", studentUniqueId: "SR8-2026-0003", nisn: "0111000003", fullName: "Rizky Pratama", shortName: "Rizky P.", gender: "L", status: "ACTIVE", className: "VII-B", careGroupCode: "A-01", qrToken: "demo_qr_0003", attendanceRatePct: 91 },
  { id: "11111111-1111-4111-a111-000000000004", studentUniqueId: "SR8-2026-0004", nisn: "0111000004", fullName: "Dewi Anggraini", shortName: "Dewi A.", gender: "P", status: "ACTIVE", className: "VII-B", careGroupCode: "A-01", qrToken: "demo_qr_0004", attendanceRatePct: 94 },
  { id: "11111111-1111-4111-a111-000000000005", studentUniqueId: "SR8-2026-0005", nisn: "0111000005", fullName: "M. Fajar Shidiq", shortName: "M. Fajar S.", gender: "L", status: "ACTIVE", className: "VIII-A", careGroupCode: "A-01", qrToken: "demo_qr_0005", attendanceRatePct: 97 },
  { id: "11111111-1111-4111-a111-000000000006", studentUniqueId: "SR8-2026-0006", nisn: "0111000006", fullName: "Nadia Lestari", shortName: "Nadia L.", gender: "P", status: "ACTIVE", className: "VIII-A", careGroupCode: "A-01", qrToken: "demo_qr_0006", attendanceRatePct: 95 },
  { id: "11111111-1111-4111-a111-000000000007", studentUniqueId: "SR8-2026-0007", nisn: "0111000007", fullName: "Budi Hartono", shortName: "Budi H.", gender: "L", status: "ACTIVE", className: "VIII-B", careGroupCode: "A-01", qrToken: "demo_qr_0007", attendanceRatePct: 89 },
  { id: "11111111-1111-4111-a111-000000000008", studentUniqueId: "SR8-2026-0008", nisn: "0111000008", fullName: "Rina Amelia", shortName: "Rina A.", gender: "P", status: "ACTIVE", className: "VIII-B", careGroupCode: "A-01", qrToken: "demo_qr_0008", attendanceRatePct: 99 },
];
