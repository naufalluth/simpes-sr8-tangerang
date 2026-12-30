"use client";

import {
  AlertTriangle,
  Archive,
  CalendarPlus,
  KeyRound,
  Loader2,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

interface StaffRow {
  id: string;
  email: string;
  fullName: string;
  nipOrCode: string | null;
  phone?: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
  roles?: string[];
}

const ROLE_OPTIONS = [
  { code: "WALI_KELAS", label: "Wali Kelas" },
  { code: "GURU_MAPEL", label: "Guru Mapel" },
  { code: "GURU_BK", label: "Guru BK" },
  { code: "WAKASEK_KURIKULUM", label: "Wakasek Kurikulum" },
  { code: "WAKASEK_KESISWAAN", label: "Wakasek Kesiswaan" },
  { code: "ADMIN", label: "Admin" },
] as const;

type StaffRoleCode = (typeof ROLE_OPTIONS)[number]["code"];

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

  // New Teacher / Staff Form State (Multi-Role)
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newNip, setNewNip] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newTempPassword, setNewTempPassword] = useState("SimpesSR8!2026");
  const [selectedNewRoles, setSelectedNewRoles] = useState<StaffRoleCode[]>([
    "GURU_MAPEL",
  ]);

  // Inline Edit Roles state
  const [editingRolesUserId, setEditingRolesUserId] = useState<string | null>(null);
  const [editingRolesDraft, setEditingRolesDraft] = useState<StaffRoleCode[]>([]);

  // Full Edit Staff Modal state
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [editStaffForm, setEditStaffForm] = useState({
    fullName: "",
    email: "",
    nipOrCode: "",
    phone: "",
    isActive: true,
    roleCodes: [] as StaffRoleCode[],
  });
  const [savingStaffEdit, setSavingStaffEdit] = useState(false);

  // Delete / Archive Staff Modal state
  const [deleteStaffTarget, setDeleteStaffTarget] = useState<StaffRow | null>(null);
  const [deleteConflictMsg, setDeleteConflictMsg] = useState<string | null>(null);
  const [deletingStaff, setDeletingStaff] = useState(false);

  const openEditStaff = (row: StaffRow) => {
    setEditingStaff(row);
    setEditStaffForm({
      fullName: row.fullName,
      email: row.email,
      nipOrCode: row.nipOrCode ?? "",
      phone: row.phone ?? "",
      isActive: row.isActive,
      roleCodes:
        ((row.roles ?? []) as StaffRoleCode[]).length > 0
          ? ((row.roles ?? []) as StaffRoleCode[])
          : ["GURU_MAPEL"],
    });
  };

  const toggleModalRole = (code: StaffRoleCode) => {
    setEditStaffForm((prev) => ({
      ...prev,
      roleCodes: prev.roleCodes.includes(code)
        ? prev.roleCodes.length > 1
          ? prev.roleCodes.filter((r) => r !== code)
          : prev.roleCodes
        : [...prev.roleCodes, code],
    }));
  };

  const handleSaveStaffEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSavingStaffEdit(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${editingStaff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editStaffForm.fullName,
          email: editStaffForm.email,
          nipOrCode: editStaffForm.nipOrCode || null,
          phone: editStaffForm.phone || null,
          isActive: editStaffForm.isActive,
          roleCodes: editStaffForm.roleCodes,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: StaffRow;
        error?: string;
      };
      if (!res.ok || !data.user) {
        toast.error(data.error ?? "Gagal memperbarui akun staf.");
        return;
      }
      setStaff((prev) =>
        prev.map((u) => (u.id === editingStaff.id ? (data.user as StaffRow) : u)),
      );
      setEditingStaff(null);
      toast.success(`Akun ${data.user.fullName} berhasil diperbarui.`);
    } finally {
      setSavingStaffEdit(false);
    }
  };

  const handleDeleteStaff = async (archiveMode = false) => {
    if (!deleteStaffTarget) return;
    setDeletingStaff(true);
    try {
      const url = archiveMode
        ? `/api/v1/admin/users/${deleteStaffTarget.id}?mode=archive`
        : `/api/v1/admin/users/${deleteStaffTarget.id}`;
      const res = await fetch(url, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as {
        mode?: "deleted" | "archived";
        error?: string;
        message?: string;
      };
      if (res.status === 409 && data.error === "HAS_HISTORICAL_RECORDS") {
        setDeleteConflictMsg(
          data.message ??
            "Staf ini memiliki rekam jejak historis. Gunakan Arsipkan agar data sekolah tetap aman.",
        );
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Gagal menghapus akun staf.");
        return;
      }
      if (data.mode === "archived") {
        setStaff((prev) =>
          prev.map((u) =>
            u.id === deleteStaffTarget.id ? { ...u, isActive: false } : u,
          ),
        );
        toast.success(`Akun ${deleteStaffTarget.fullName} diarsipkan & penugasan dilepas.`);
      } else {
        setStaff((prev) => prev.filter((u) => u.id !== deleteStaffTarget.id));
        toast.success(`Akun ${deleteStaffTarget.fullName} dihapus permanen.`);
      }
      setDeleteStaffTarget(null);
      setDeleteConflictMsg(null);
    } finally {
      setDeletingStaff(false);
    }
  };

  const toggleNewRole = (code: StaffRoleCode) => {
    setSelectedNewRoles((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((r) => r !== code)
          : prev
        : [...prev, code],
    );
  };

  const toggleEditingRole = (code: StaffRoleCode) => {
    setEditingRolesDraft((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((r) => r !== code)
          : prev
        : [...prev, code],
    );
  };

  const handleSaveUserRoles = async (userId: string) => {
    const res = await fetch("/api/v1/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, roleCodes: editingRolesDraft }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      roles?: string[];
      error?: string;
    };
    if (!res.ok) {
      toast.error(data.error ?? "Gagal memperbarui peran guru.");
      return;
    }
    setStaff((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, roles: data.roles ?? editingRolesDraft } : u,
      ),
    );
    setEditingRolesUserId(null);
    toast.success("Peran (role) guru berhasil diperbarui.");
  };

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newEmail,
        fullName: newFullName,
        nipOrCode: newNip,
        phone: newPhone,
        temporaryPassword: newTempPassword,
        roleCodes: selectedNewRoles,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { user?: StaffRow; error?: string };
    if (!res.ok || !data.user) {
      toast.error(data.error ?? "Gagal membuat akun guru baru.");
      return;
    }
    setStaff((prev) => [data.user as StaffRow, ...prev]);
    setNewEmail("");
    setNewFullName("");
    setNewNip("");
    setNewPhone("");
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
      {/* 0. Tambah Guru & Peran (Multi-Role) */}
      <form
        onSubmit={handleCreateStaff}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[var(--accent)]" />
            <span>Tambah Guru &amp; Peran (Multi-Role)</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Satu guru dapat memegang lebih dari satu peran sekaligus (misal: Wali Kelas + Guru Mapel).
          </p>
        </div>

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
            placeholder="NIP / Kode Guru (opsional)"
            value={newNip}
            onChange={(e) => setNewNip(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <input
            placeholder="No. HP / WhatsApp (opsional)"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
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
            Buat Akun Guru
          </button>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            Pilih Peran Guru (bisa lebih dari satu):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ROLE_OPTIONS.map((role) => {
              const selected = selectedNewRoles.includes(role.code);
              return (
                <button
                  key={role.code}
                  type="button"
                  onClick={() => toggleNewRole(role.code)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                    selected
                      ? "bg-[var(--accent)] text-[var(--accent-fg)] border-transparent"
                      : "bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-default)]"
                  }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>
      </form>

      {/* 1. Manajemen Aktivasi & Edit Role Guru */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="font-bold text-sm">Daftar Akun Guru &amp; Staf (Edit Role / Reset Sandi)</h2>
        <div className="divide-y divide-[var(--border-default)] max-h-[28rem] overflow-y-auto pr-1">
          {staff.map((row) => {
            const isEditing = editingRolesUserId === row.id;
            return (
              <div key={row.id} className="py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{row.fullName}</div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-tabular">
                      {row.email} • {row.nipOrCode ?? "-"}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(row.roles ?? []).length === 0 ? (
                        <span className="text-[10px] text-[var(--text-muted)]">Belum ada role</span>
                      ) : (
                        (row.roles ?? []).map((rc) => (
                          <span
                            key={rc}
                            className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-semibold"
                          >
                            {rc}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditStaff(row)}
                      aria-label={`Edit ${row.fullName}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-95"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingRolesUserId(null);
                        } else {
                          setEditingRolesUserId(row.id);
                          setEditingRolesDraft(
                            ((row.roles ?? []) as StaffRoleCode[]).length > 0
                              ? ((row.roles ?? []) as StaffRoleCode[])
                              : ["GURU_MAPEL"],
                          );
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-95"
                    >
                      {isEditing ? "Batal" : "Role"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetStaffPassword(row)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-95"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span className="hidden sm:inline">Reset</span>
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
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConflictMsg(null);
                        setDeleteStaffTarget(row);
                      }}
                      aria-label={`Hapus ${row.fullName}`}
                      className="w-8 h-8 rounded-full border border-[var(--border-default)] text-rose-600 dark:text-rose-400 inline-flex items-center justify-center hover:bg-rose-500/10 cursor-pointer active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {ROLE_OPTIONS.map((role) => {
                        const selected = editingRolesDraft.includes(role.code);
                        return (
                          <button
                            key={role.code}
                            type="button"
                            onClick={() => toggleEditingRole(role.code)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              selected
                                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-transparent"
                                : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
                            }`}
                          >
                            {role.label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveUserRoles(row.id)}
                      className="px-3.5 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95"
                    >
                      Simpan Role
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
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

      {/* Animated Edit Staff Modal */}
      <AnimatePresence>
        {editingStaff ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setEditingStaff(null)}
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleSaveStaffEdit}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
              className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-default)]">
                <h3 className="font-bold text-sm">Edit Akun Guru &amp; Staf</h3>
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Nama Lengkap &amp; Gelar *</label>
                  <input
                    required
                    minLength={3}
                    value={editStaffForm.fullName}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Email *</label>
                  <input
                    type="email"
                    required
                    value={editStaffForm.email}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, email: e.target.value })}
                    className="w-full px-3 py-2 font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-semibold text-[var(--text-muted)]">NIP / Kode</label>
                    <input
                      value={editStaffForm.nipOrCode}
                      onChange={(e) => setEditStaffForm({ ...editStaffForm, nipOrCode: e.target.value })}
                      className="w-full px-3 py-2 font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-[var(--text-muted)]">No. HP</label>
                    <input
                      value={editStaffForm.phone}
                      onChange={(e) => setEditStaffForm({ ...editStaffForm, phone: e.target.value })}
                      className="w-full px-3 py-2 font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editStaffForm.isActive}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, isActive: e.target.checked })}
                  />
                  <span className="font-semibold">Akun Aktif (diizinkan login)</span>
                </label>
                <div className="space-y-1.5">
                  <div className="font-semibold text-[var(--text-muted)]">Peran (Multi-Role):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ROLE_OPTIONS.map((role) => {
                      const selected = editStaffForm.roleCodes.includes(role.code);
                      return (
                        <button
                          key={role.code}
                          type="button"
                          onClick={() => toggleModalRole(role.code)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                            selected
                              ? "bg-[var(--accent)] text-[var(--accent-fg)] border-transparent"
                              : "bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-default)]"
                          }`}
                        >
                          {role.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="flex-1 py-2.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingStaffEdit}
                  className="flex-1 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] disabled:opacity-60"
                >
                  {savingStaffEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>{savingStaffEdit ? "Menyimpan..." : "Simpan Perubahan"}</span>
                </button>
              </div>
            </motion.form>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Animated Smart Delete / Archive Staff Modal */}
      <AnimatePresence>
        {deleteStaffTarget ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDeleteStaffTarget(null)}
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
              className="relative z-10 w-full max-w-sm rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  {deleteConflictMsg ? <Archive className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-sm">
                    {deleteConflictMsg ? "Gunakan Opsi Arsipkan" : "Konfirmasi Hapus Staf"}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {deleteConflictMsg ? (
                      deleteConflictMsg
                    ) : (
                      <>
                        Anda akan menghapus akun <strong>{deleteStaffTarget.fullName}</strong> (
                        {deleteStaffTarget.email}). Jika akun sudah memiliki riwayat absensi/catatan,
                        sistem akan menyarankan mode <strong>Arsipkan</strong> agar data sekolah tetap utuh.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteStaffTarget(null);
                    setDeleteConflictMsg(null);
                  }}
                  className="flex-1 py-2.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
                >
                  Batal
                </button>
                {deleteConflictMsg ? (
                  <button
                    type="button"
                    disabled={deletingStaff}
                    onClick={() => handleDeleteStaff(true)}
                    className="flex-1 py-2.5 rounded-full bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] disabled:opacity-60"
                  >
                    {deletingStaff ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5" />}
                    <span>Arsipkan Akun</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={deletingStaff}
                    onClick={() => handleDeleteStaff(false)}
                    className="flex-1 py-2.5 rounded-full bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] disabled:opacity-60"
                  >
                    {deletingStaff ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    <span>Hapus Akun</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
