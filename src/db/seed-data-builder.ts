import crypto from "node:crypto";
import type { RoleCode, ShiftCode } from "@/modules/identity-access/domain/scope-authorizer";
import {
  formatStudentUniqueId,
  generateOpaqueQrToken,
} from "@/modules/student-registry/domain/qr-token-policy";

// Deterministic UUIDv5-like helper so re-running seed is 100% idempotent
const deterministicUuid = (namespaceKey: string): string => {
  const hash = crypto.createHash("sha256").update(`simpes-sr8:${namespaceKey}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

const FIRST_NAMES_L = [
  "Ahmad", "Muhammad", "Rizky", "Fajar", "Dimas", "Budi", "Hendra", "Arif",
  "Bagas", "Reza", "Ilham", "Naufal", "Galih", "Yusuf", "Iqbal", "Teguh",
];
const FIRST_NAMES_P = [
  "Siti", "Dewi", "Nadia", "Rina", "Aisyah", "Putri", "Sari", "Indah",
  "Lestari", "Fitri", "Aulia", "Zahra", "Mutiara", "Kartika", "Nabila", "Intan",
];
const LAST_NAMES = [
  "Fauzi", "Pratama", "Saputra", "Nurhaliza", "Anggraini", "Wijaya", "Hidayat",
  "Ramadhan", "Kusuma", "Permata", "Santoso", "Maulana", "Kurniawan", "Rahmawati",
  "Setiawan", "Handayani", "Nugroho", "Puspita", "Wibowo", "Utami",
];

export const SEED_ROLES: Array<{ code: RoleCode; name: string; description: string }> = [
  { code: "ADMIN", name: "Admin Sekolah", description: "Pengelola sistem, akun, otoritas, dan API integrasi." },
  { code: "WALI_ASUH", name: "Wali Asuh", description: "Pendamping pengasuhan asrama 3 shift (rasio 1:8 siswa)." },
  { code: "WALI_KELAS", name: "Wali Kelas", description: "Penanggung jawab kelas, absensi, dan rapor rombel." },
  { code: "GURU_MAPEL", name: "Guru Mata Pelajaran", description: "Pengajar mata pelajaran pada kelas tertentu." },
  { code: "GURU_BK", name: "Guru BK", description: "Pembimbing konseling & deteksi dini (terhubung MSGC lokal)." },
  { code: "WAKASEK_KURIKULUM", name: "Wakasek Kurikulum", description: "Pemantau akademik, KBM, dan rapor lintas kelas." },
  { code: "WAKASEK_KESISWAAN", name: "Wakasek Kesiswaan", description: "Pemantau kehadiran, kedisiplinan, dan prestasi lintas kelas." },
  { code: "ORANG_TUA", name: "Orang Tua / Wali Murid", description: "Akses read-only profil anaknya sendiri (Fase 3)." },
];

export const SEED_PERMISSIONS: Array<{ code: string; description: string }> = [
  { code: "students:read", description: "Melihat profil siswa dalam scope" },
  { code: "students:write", description: "Mengelola master data siswa & kartu QR" },
  { code: "attendance:sync", description: "Menyinkronkan sesi absensi QR" },
  { code: "attendance:read", description: "Melihat & mengekspor rekap absensi" },
  { code: "attendance:void", description: "Membatalkan atau mengoreksi sesi absensi" },
  { code: "achievements:read", description: "Melihat prestasi siswa" },
  { code: "achievements:write", description: "Mencatat prestasi siswa" },
  { code: "report_cards:read", description: "Melihat nilai rapor siswa" },
  { code: "report_cards:write", description: "Mengisi & memfinalisasi nilai rapor" },
  { code: "development_notes:read", description: "Melihat catatan perkembangan siswa" },
  { code: "development_notes:write", description: "Menulis catatan perkembangan siswa" },
  { code: "integrations:manage", description: "Mengelola aplikasi satelit & API key" },
  { code: "users:manage", description: "Mengelola akun, peran, dan penugasan shift" },
];

const CLASSROOM_SPECS = [
  { name: "VII-A", gradeLevel: 7 },
  { name: "VII-B", gradeLevel: 7 },
  { name: "VII-C", gradeLevel: 7 },
  { name: "VIII-A", gradeLevel: 8 },
  { name: "VIII-B", gradeLevel: 8 },
  { name: "VIII-C", gradeLevel: 8 },
  { name: "IX-A", gradeLevel: 9 },
  { name: "IX-B", gradeLevel: 9 },
] as const;

const SHIFTS: ShiftCode[] = ["SHIFT_1", "SHIFT_2", "SHIFT_3"];

export const buildSr8SeedDataset = () => {
  const academicYearId = deterministicUuid("academic-year:2026-2027-GANJIL");
  const adminId = deterministicUuid("user:admin");

  const staffUsers: Array<{
    id: string;
    email: string;
    fullName: string;
    nipOrCode: string;
    roles: RoleCode[];
  }> = [
    {
      id: adminId,
      email: "admin@sr8tangerang.sch.id",
      fullName: "Operator Admin SR 8",
      nipOrCode: "ADM-SR8-001",
      roles: ["ADMIN"],
    },
  ];

  // 18 Teachers (8 homeroom + 1 wakasek kurikulum + 1 wakasek kesiswaan + 2 BK + 6 mapel)
  const teacherIds: string[] = [];
  for (let i = 1; i <= 18; i++) {
    const id = deterministicUuid(`user:guru:${i}`);
    teacherIds.push(id);
    const isFemale = i % 2 === 0;
    const first = isFemale
      ? FIRST_NAMES_P[(i - 1) % FIRST_NAMES_P.length]
      : FIRST_NAMES_L[(i - 1) % FIRST_NAMES_L.length];
    const last = LAST_NAMES[(i * 3) % LAST_NAMES.length];

    const roles: RoleCode[] = [];
    if (i <= 8) roles.push("WALI_KELAS", "GURU_MAPEL");
    else if (i === 9) roles.push("WAKASEK_KURIKULUM", "GURU_MAPEL");
    else if (i === 10) roles.push("WAKASEK_KESISWAAN", "GURU_MAPEL");
    else if (i === 11 || i === 12) roles.push("GURU_BK");
    else roles.push("GURU_MAPEL");

    staffUsers.push({
      id,
      email: `guru${String(i).padStart(2, "0")}@sr8tangerang.sch.id`,
      fullName: `${isFemale ? "Ibu" : "Bpk."} ${first} ${last}, S.Pd.`,
      nipOrCode: `GRU-SR8-${String(i).padStart(3, "0")}`,
      roles,
    });
  }

  // 60 Wali Asuh (3 shifts across 25 care groups)
  const waliAsuhIds: string[] = [];
  for (let i = 1; i <= 60; i++) {
    const id = deterministicUuid(`user:waliasuh:${i}`);
    waliAsuhIds.push(id);
    const isFemale = i % 2 === 0;
    const first = isFemale
      ? FIRST_NAMES_P[(i + 2) % FIRST_NAMES_P.length]
      : FIRST_NAMES_L[(i + 2) % FIRST_NAMES_L.length];
    const last = LAST_NAMES[(i * 5) % LAST_NAMES.length];

    staffUsers.push({
      id,
      email: `waliasuh${String(i).padStart(2, "0")}@sr8tangerang.sch.id`,
      fullName: `${first} ${last}`,
      nipOrCode: `WAS-SR8-${String(i).padStart(3, "0")}`,
      roles: ["WALI_ASUH"],
    });
  }

  // 8 Classrooms (assigned to first 8 teachers as homeroom teachers)
  const classrooms = CLASSROOM_SPECS.map((spec, idx) => ({
    id: deterministicUuid(`classroom:${spec.name}`),
    academicYearId,
    name: spec.name,
    gradeLevel: spec.gradeLevel,
    homeroomTeacherId: teacherIds[idx],
  }));

  // 25 Care Groups (8 students each = 200 students)
  const careGroups = Array.from({ length: 25 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    return {
      id: deterministicUuid(`care-group:A-${num}`),
      academicYearId,
      code: `A-${num}`,
      name: `Kelompok Asuh ${num}`,
    };
  });

  // 75 Shift Assignments (25 care groups x 3 shifts, evenly covering all 60 Wali Asuh)
  const shiftAssignments: Array<{
    id: string;
    careGroupId: string;
    userId: string;
    shiftCode: ShiftCode;
    effectiveFrom: string;
  }> = [];

  let slotCounter = 0;
  for (const group of careGroups) {
    for (const shiftCode of SHIFTS) {
      const waliAsuhId = waliAsuhIds[slotCounter % waliAsuhIds.length];
      shiftAssignments.push({
        id: deterministicUuid(`shift-assign:${group.code}:${shiftCode}`),
        careGroupId: group.id,
        userId: waliAsuhId,
        shiftCode,
        effectiveFrom: "2026-07-13",
      });
      slotCounter++;
    }
  }

  // 200 Students (25 per classroom, 8 per care group) + 200 opaque QR cards
  const EKSKUL_OPTIONS = ["Pramuka, Sains Club", "Paskibra, Futsal", "PMR, Karya Ilmiah", "Paduan Suara, Pramuka"];
  const HOBBY_OPTIONS = ["Membaca & Eksperimen", "Olahraga & Desain", "Menulis & Musik", "Robotika & Matematika"];
  const ASPIRATION_OPTIONS = ["Dokter", "Insinyur", "Guru", "Peneliti", "Arsitek"];

  const students = Array.from({ length: 200 }, (_, idx) => {
    const seq = idx + 1;
    const isFemale = seq % 2 === 0;
    const first = isFemale
      ? FIRST_NAMES_P[idx % FIRST_NAMES_P.length]
      : FIRST_NAMES_L[idx % FIRST_NAMES_L.length];
    const last = LAST_NAMES[(idx * 7) % LAST_NAMES.length];
    const classroom = classrooms[Math.floor(idx / 25)];
    const careGroup = careGroups[Math.floor(idx / 8)];
    const studentId = deterministicUuid(`student:${seq}`);
    const birthYear = 2011 + (idx % 3);
    const birthMonth = String((idx % 12) + 1).padStart(2, "0");
    const birthDay = String((idx % 28) + 1).padStart(2, "0");

    return {
      id: studentId,
      studentUniqueId: formatStudentUniqueId(2026, seq),
      nis: `26${String(seq).padStart(4, "0")}`,
      nisn: `011${String(1000000 + seq)}`,
      fullName: `${first} ${last}`,
      shortName: `${first} ${last.slice(0, 1)}.`,
      gender: (isFemale ? "P" : "L") as "L" | "P",
      birthPlace: "Tangerang",
      birthDate: `${birthYear}-${birthMonth}-${birthDay}`,
      bpjsNumber: `000208${String(1000000 + seq)}`,
      faskesName: "Puskesmas Cikupa Kab. Tangerang",
      extracurriculars: EKSKUL_OPTIONS[idx % EKSKUL_OPTIONS.length],
      hobbies: HOBBY_OPTIONS[idx % HOBBY_OPTIONS.length],
      aspirations: ASPIRATION_OPTIONS[idx % ASPIRATION_OPTIONS.length],
      classroomId: classroom.id,
      careGroupId: careGroup.id,
      enrollmentId: deterministicUuid(`enrollment:2026:${seq}`),
      qrCardId: deterministicUuid(`qr-card:2026:${seq}`),
      qrToken: generateOpaqueQrToken(),
    };
  });

  return {
    academicYear: {
      id: academicYearId,
      name: "2026/2027",
      semester: "GANJIL" as const,
      startDate: "2026-07-13",
      endDate: "2026-12-19",
      isActive: true,
    },
    adminId,
    staffUsers,
    teacherIds,
    waliAsuhIds,
    classrooms,
    careGroups,
    shiftAssignments,
    students,
  };
};
