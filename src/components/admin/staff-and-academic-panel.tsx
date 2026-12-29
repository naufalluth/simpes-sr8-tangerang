"use client";

import { CalendarPlus, KeyRound, UserCheck, UserPlus, UserX } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

interface StaffRow {
  id: string;
  email: string;
  fullName: string;
  nipOrCode: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
}

const ROLE_OPTIONS = [
  "ADMIN",
  "WALI_KELAS",
  "GURU_MAPEL",
  "GURU_BK",
  "WAKASEK_KURIKULUM",
  "WAKASEK_KESISWAAN",
  "WALI_ASUH",
  "ORANG_TUA",
] as const;

interface AcademicYearRow {
  id: string;
  name: string;
  semester: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export const StaffAndAcademicPanel = ({
  students,
}: {
  students: StudentDirectoryItem[];
}) => {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [years, setYears] = useState<AcademicYearRow[]>([]);
  const [statusStudentId, setStatusStudentId] = useState(students[0]?.id ?? "");
  const [newStudentStatus, setNewStudentStatus] = useState<
    "ACTIVE" | "GRADUATED" | "TRANSFERRED" | "INACTIVE"
  >("TRANSFERRED");

  const [yearName, setYearName] = useState("2026/2027");
  const [semester, setSemester] = useState<"GANJIL" | "GENAP">("GENAP");
  const [startDate, setStartDate] = useState("2027-01-04");
  const [endDate, setEndDate] = useState("2027-06-19");

  const [parentUserId, setParentUserId] = useState("00000000-0000-4000-a000-000000000099");
  const [parentStudentId, setParentStudentId] = useState(students[0]?.id ?? "");
  const [relationship, setRelationship] = useState("Ayah / Wali");

  // New Staff Form State
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newNip, setNewNip] = useState("");
  const [newTempPassword, setNewTempPassword] = useState("SimpesSR8!2026");
  const [newRoleCode, setNewRoleCode] = useState<(typeof ROLE_OPTIONS)[number]>("WALI_KELAS");

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newEmail,
        fullName: newFullName,
        nipOrCode: newNip,
        temporaryPassword: newTempPassword,
        roleCodes: [newRoleCode],
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { user?: StaffRow; error?: string };
    if (!res.ok || !data.user) {
      toast.error(data.error ?? "Gagal membuat akun staf baru.");
      return;
    }
    setStaff((prev) => [data.user as StaffRow, ...prev]);
    setNewEmail("");
    setNewFullName("");
    setNewNip("");
    toast.success(`Akun ${data.user.fullName} berhasil dibuat (wajib ganti sandi saat login).`);
  };

  const handleResetStaffPassword = async (row: StaffRow) => {
    const temp = window.prompt(
      `Masukkan kata sandi sementara baru (min. 8 karakter) untuk ${row.fullName}:`,
      "SimpesSR8!2026",
    );
    if (!temp || temp.length < 8) return;
    const res = await fetch(`/api/v1/admin/users/${row.id}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ temporaryPassword: temp }),
    });
    if (!res.ok) {
      toast.error("Gagal mereset kata sandi staf.");
      return;
    }
    toast.success(`Kata sandi ${row.fullName} berhasil direset (wajib ganti saat login).`);
  };

  useEffect(() => {
    if (!parentStudentId && students[0]) setParentStudentId(students[0].id);
  }, [students, parentStudentId]);

  const handleLinkParent = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/parent-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentUserId, studentId: parentStudentId, relationship }),
    });
    if (!res.ok) {
      toast.error("Gagal menautkan akun Orang Tua ke siswa.");
      return;
    }
    toast.success("Akun Orang Tua berhasil ditautkan ke peserta didik (Portal /parent aktif).");
  };

  useEffect(() => {
    if (!statusStudentId && students[0]) setStatusStudentId(students[0].id);
  }, [students, statusStudentId]);

  useEffect(() => {
    const load = async () => {
      const [uRes, yRes] = await Promise.all([
        fetch("/api/v1/admin/users"),
        fetch("/api/v1/admin/academic-years"),
      ]);
      if (uRes.ok) {
        const u = (await uRes.json()) as { users: StaffRow[] };
        setStaff(u.users);
      }
      if (yRes.ok) {
        const y = (await yRes.json()) as { academicYears: AcademicYearRow[] };
        setYears(y.academicYears);
      }
    };
    load();
  }, []);

  const toggleStaffActive = async (row: StaffRow) => {
    const nextActive = !row.isActive;
    const res = await fetch("/api/v1/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: row.id, isActive: nextActive }),
    });
    if (!res.ok) {
      toast.error("Gagal memperbarui status akun staf.");
      return;
    }
    setStaff((prev) =>
      prev.map((u) => (u.id === row.id ? { ...u, isActive: nextActive } : u)),
    );
    toast.success(
      nextActive
        ? `Akun ${row.fullName} diaktifkan kembali.`
        : `Akun ${row.fullName} dinonaktifkan (cache HP akan terhapus otomatis).`,
    );
  };

  const handleUpdateStudentStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!statusStudentId) return;
    const res = await fetch(`/api/v1/admin/students/${statusStudentId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStudentStatus }),
    });
    if (!res.ok) {
      toast.error("Gagal memperbarui status peserta didik.");
      return;
    }
    toast.success(`Status peserta didik diubah menjadi ${newStudentStatus}.`);
  };

  const handleCreateAcademicYear = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/academic-years", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: yearName,
        semester,
        startDate,
        endDate,
        activateNow: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal membuka Tahun Ajaran baru.");
      return;
    }
    setYears((prev) => [
      data.academicYear as AcademicYearRow,
      ...prev.map((y) => ({ ...y, isActive: false })),
    ]);
    toast.success(`Tahun Ajaran ${yearName} (${semester}) aktif.`);
  };

  return (
    <div className="space-y-4">
      {/* 0. Tambah Akun Staf Baru */}
      <form
        onSubmit={handleCreateStaff}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="font-bold text-sm flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[var(--accent)]" />
          <span>Tambah Akun Staf Baru</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <input
            type="email"
            required
            placeholder="email@sr8tangerang.sch.id"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
          <input
            required
            minLength={3}
            placeholder="Nama Lengkap & Gelar"
            value={newFullName}
            onChange={(e) => setNewFullName(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
          <input
            placeholder="NIP / Kode Staf (opsional)"
            value={newNip}
            onChange={(e) => setNewNip(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <select
            value={newRoleCode}
            onChange={(e) => setNewRoleCode(e.target.value as (typeof ROLE_OPTIONS)[number])}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            required
            minLength={8}
            placeholder="Password Sementara (min 8 karakter)"
            value={newTempPassword}
            onChange={(e) => setNewTempPassword(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
          >
            Buat Akun Staf
          </button>
        </div>
      </form>

      {/* 1. Manajemen Aktivasi Staf */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="font-bold text-sm">Manajemen Akun Staf (Aktivasi / Reset Sandi)</h2>
        <div className="divide-y divide-[var(--border-default)] max-h-96 overflow-y-auto pr-1">
          {staff.map((row) => (
            <div key={row.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">{row.fullName}</div>
                <div className="text-xs text-[var(--text-muted)] font-mono-tabular">
                  {row.email} • {row.nipOrCode ?? "-"}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleResetStaffPassword(row)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-95"
                >
                  <KeyRound className="w-3 h-3" />
                  <span className="hidden sm:inline">Reset Sandi</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleStaffActive(row)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer active:scale-95 ${
                    row.isActive
                      ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                      : "bg-[var(--status-absent-bg)] text-[var(--status-absent)]"
                  }`}
                >
                  {row.isActive ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                  {row.isActive ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Ubah Status Keaktifan Siswa */}
      <form
        onSubmit={handleUpdateStudentStatus}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="font-bold text-sm">Status Keaktifan Peserta Didik (Mutasi / Lulus)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={statusStudentId}
            onChange={(e) => setStatusStudentId(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentUniqueId} — {s.fullName}
              </option>
            ))}
          </select>
          <select
            value={newStudentStatus}
            onChange={(e) => setNewStudentStatus(e.target.value as typeof newStudentStatus)}
            className="px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            <option value="ACTIVE">ACTIVE (Aktif)</option>
            <option value="TRANSFERRED">TRANSFERRED (Mutasi Keluar)</option>
            <option value="GRADUATED">GRADUATED (Lulus)</option>
            <option value="INACTIVE">INACTIVE (Nonaktif)</option>
          </select>
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
        >
          Simpan Status Siswa
        </button>
      </form>

      {/* 3. Tahun Ajaran & Semester Aktif */}
      <form
        onSubmit={handleCreateAcademicYear}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="font-bold text-sm">Tahun Ajaran &amp; Semester Aktif</h2>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <span
              key={y.id}
              className={`px-3 py-1 rounded-full text-xs font-semibold font-mono-tabular ${
                y.isActive
                  ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
              }`}
            >
              {y.name} {y.semester} {y.isActive ? "• AKTIF" : ""}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input
            type="text"
            required
            placeholder="2026/2027"
            value={yearName}
            onChange={(e) => setYearName(e.target.value)}
            className="px-3 py-2 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value as "GANJIL" | "GENAP")}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            <option value="GANJIL">GANJIL</option>
            <option value="GENAP">GENAP</option>
          </select>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
          <input
            type="date"
            required
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
        >
          <CalendarPlus className="w-3.5 h-3.5" /> Buka &amp; Aktifkan Semester
        </button>
      </form>

      {/* 4. Penautan Akun Orang Tua <-> Siswa (Fase 3) */}
      <form
        onSubmit={handleLinkParent}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="font-bold text-sm">Tautkan Akun Orang Tua ↔ Siswa (Portal /parent)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            required
            placeholder="UUID Akun Orang Tua"
            value={parentUserId}
            onChange={(e) => setParentUserId(e.target.value)}
            className="px-3 py-2 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
          <select
            value={parentStudentId}
            onChange={(e) => setParentStudentId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentUniqueId} — {s.fullName}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Hubungan (Ayah/Ibu/Wali)"
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
        >
          Tautkan Orang Tua
        </button>
      </form>
    </div>
  );
};
