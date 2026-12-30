"use client";

import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { RoleCrudCapabilities } from "@/modules/identity-access/domain/crud-policy";

interface AdminStudentRow {
  id: string;
  studentUniqueId: string;
  nis: string | null;
  nisn: string | null;
  fullName: string;
  shortName: string;
  gender: "L" | "P";
  birthPlace: string | null;
  birthDate: string | null;
  emergencyContact: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  status: "ACTIVE" | "GRADUATED" | "TRANSFERRED" | "INACTIVE";
  classroomId: string | null;
  className: string | null;
}

interface ClassroomOption {
  id: string;
  name: string;
  gradeLevel: number;
}

const STATUS_BADGE: Record<AdminStudentRow["status"], { label: string; className: string }> = {
  ACTIVE: {
    label: "Aktif",
    className: "bg-[var(--status-present-bg)] text-[var(--status-present)]",
  },
  GRADUATED: {
    label: "Lulus",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  TRANSFERRED: {
    label: "Pindah",
    className: "bg-[var(--status-late-bg)] text-[var(--status-late)]",
  },
  INACTIVE: {
    label: "Nonaktif",
    className: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
};

export const StudentCrudTable = ({
  refreshKey = 0,
  capabilities,
  onStudentsChanged,
}: {
  refreshKey?: number;
  capabilities?: RoleCrudCapabilities;
  onStudentsChanged?: () => void;
}) => {
  const canDelete = capabilities ? capabilities.canDeleteStudent : true;
  const canEditFull = capabilities ? capabilities.canEditStudentFull : true;
  const [rows, setRows] = useState<AdminStudentRow[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Edit modal state
  const [editing, setEditing] = useState<AdminStudentRow | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    gender: "L" as "L" | "P",
    status: "ACTIVE" as AdminStudentRow["status"],
    classroomId: "",
    nis: "",
    nisn: "",
    birthPlace: "",
    birthDate: "",
    guardianName: "",
    guardianPhone: "",
    emergencyContact: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm modal state
  const [deleteTarget, setDeleteTarget] = useState<
    | { mode: "single"; student: AdminStudentRow }
    | { mode: "bulk"; ids: string[] }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, clsRes] = await Promise.all([
        fetch("/api/v1/admin/students"),
        fetch("/api/v1/admin/classrooms"),
      ]);
      if (stuRes.ok) {
        const d = (await stuRes.json()) as { students: AdminStudentRow[] };
        setRows(d.students ?? []);
      }
      if (clsRes.ok) {
        const c = (await clsRes.json()) as { classrooms: ClassroomOption[] };
        setClassrooms(c.classrooms ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditing(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (classFilter !== "all" && r.classroomId !== classFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.fullName} ${r.studentUniqueId} ${r.nisn ?? ""} ${r.nis ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, classFilter, statusFilter]);

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((r) => selectedIds.has(r.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const r of filtered) next.delete(r.id);
      } else {
        for (const r of filtered) next.add(r.id);
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openEdit = (student: AdminStudentRow) => {
    setEditing(student);
    setEditForm({
      fullName: student.fullName,
      gender: student.gender,
      status: student.status,
      classroomId: student.classroomId ?? "",
      nis: student.nis ?? "",
      nisn: student.nisn ?? "",
      birthPlace: student.birthPlace ?? "",
      birthDate: student.birthDate ?? "",
      guardianName: student.guardianName ?? "",
      guardianPhone: student.guardianPhone ?? "",
      emergencyContact: student.emergencyContact ?? "",
    });
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/v1/admin/students/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editForm.fullName,
          gender: editForm.gender,
          status: editForm.status,
          classroomId: editForm.classroomId || null,
          nis: editForm.nis || null,
          nisn: editForm.nisn || null,
          birthPlace: editForm.birthPlace || null,
          birthDate: editForm.birthDate || null,
          guardianName: editForm.guardianName || null,
          guardianPhone: editForm.guardianPhone || null,
          emergencyContact: editForm.emergencyContact || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memperbarui data siswa.");
        return;
      }
      toast.success(`Data ${editForm.fullName} berhasil diperbarui.`);
      setEditing(null);
      await loadData();
      onStudentsChanged?.();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.mode === "single") {
        const res = await fetch(`/api/v1/admin/students/${deleteTarget.student.id}`, {
          method: "DELETE",
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          toast.error(data.error ?? "Gagal menghapus siswa.");
          return;
        }
        toast.success(`Siswa ${deleteTarget.student.fullName} dihapus permanen.`);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(deleteTarget.student.id);
          return next;
        });
      } else {
        const res = await fetch("/api/v1/admin/students", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentIds: deleteTarget.ids }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          deletedCount?: number;
          error?: string;
        };
        if (!res.ok) {
          toast.error(data.error ?? "Gagal menghapus siswa terpilih.");
          return;
        }
        toast.success(`${data.deletedCount ?? 0} siswa berhasil dihapus permanen.`);
        setSelectedIds(new Set());
      }
      setDeleteTarget(null);
      await loadData();
      onStudentsChanged?.();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--accent)]" />
            <span>Daftar &amp; Manajemen Data Siswa (CRUD)</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Cari, ubah profil/kelas/JK/NISN, atau hapus satu/beberapa siswa sekaligus.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          aria-label="Muat ulang daftar siswa"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs font-semibold cursor-pointer active:scale-95"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{rows.length} siswa</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="relative sm:col-span-2">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari nama, ID Unik, NIS, atau NISN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
        </div>
        <select
          aria-label="Filter Kelas"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        >
          <option value="all">Semua Kelas</option>
          {classrooms.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        >
          <option value="all">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="GRADUATED">Lulus</option>
          <option value="TRANSFERRED">Pindah</option>
          <option value="INACTIVE">Nonaktif</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {canDelete && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs">
          <span className="font-semibold text-rose-700 dark:text-rose-300">
            {selectedIds.size} siswa dipilih
          </span>
          <button
            type="button"
            onClick={() => setDeleteTarget({ mode: "bulk", ids: Array.from(selectedIds) })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold cursor-pointer active:scale-95"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Terpilih
          </button>
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-default)] max-h-[460px] overflow-y-auto">
        <table className="w-full text-xs text-left">
          <thead className="sticky top-0 bg-[var(--bg-canvas)] border-b border-[var(--border-default)] text-[var(--text-muted)]">
            <tr>
              <th className="px-3 py-2.5 w-9">
                {canDelete ? (
                  <input
                    type="checkbox"
                    aria-label="Pilih semua siswa"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                  />
                ) : null}
              </th>
              <th className="px-3 py-2.5 font-semibold">ID Unik</th>
              <th className="px-3 py-2.5 font-semibold">Nama Lengkap</th>
              <th className="px-3 py-2.5 font-semibold text-center">JK</th>
              <th className="px-3 py-2.5 font-semibold">Kelas</th>
              <th className="px-3 py-2.5 font-semibold">NISN</th>
              <th className="px-3 py-2.5 font-semibold">Status</th>
              <th className="px-3 py-2.5 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--text-muted)]">
                  Memuat data siswa...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--text-muted)]">
                  Tidak ada siswa yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              filtered.map((stu) => {
                const badge = STATUS_BADGE[stu.status];
                return (
                  <tr key={stu.id} className="hover:bg-[var(--bg-canvas)]/60">
                    <td className="px-3 py-2">
                      {canDelete ? (
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${stu.fullName}`}
                          checked={selectedIds.has(stu.id)}
                          onChange={() => toggleSelectOne(stu.id)}
                        />
                      ) : null}
                    </td>
                    <td className="px-3 py-2 font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                      {stu.studentUniqueId}
                    </td>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap">{stu.fullName}</td>
                    <td className="px-3 py-2 text-center font-mono-tabular">{stu.gender}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{stu.className ?? "-"}</td>
                    <td className="px-3 py-2 font-mono-tabular text-[11px]">{stu.nisn ?? "-"}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/students/${stu.id}`}
                          aria-label={`Lihat profil ${stu.fullName}`}
                          className="w-7 h-7 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center hover:bg-[var(--bg-subtle)]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(stu)}
                          aria-label={`Edit ${stu.fullName}`}
                          className="w-7 h-7 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer active:scale-95"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ mode: "single", student: stu })}
                            aria-label={`Hapus ${stu.fullName}`}
                            className="w-7 h-7 rounded-full border border-[var(--border-default)] text-rose-600 dark:text-rose-400 inline-flex items-center justify-center hover:bg-rose-500/10 cursor-pointer active:scale-95"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Animated Edit Modal */}
      <AnimatePresence>
        {editing ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-student-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setEditing(null)}
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleSaveEdit}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
              className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-default)]">
                <div>
                  <h3 id="edit-student-title" className="font-bold text-sm">
                    Edit Data Peserta Didik
                  </h3>
                  <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    {editing.studentUniqueId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-[var(--text-muted)]">Nama Lengkap *</label>
                  <input
                    required
                    minLength={2}
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Jenis Kelamin *</label>
                  <select
                    value={editForm.gender}
                    onChange={(e) =>
                      setEditForm({ ...editForm, gender: e.target.value as "L" | "P" })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Status *</label>
                  <select
                    disabled={!canEditFull}
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        status: e.target.value as AdminStudentRow["status"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] disabled:opacity-60"
                  >
                    <option value="ACTIVE">Aktif</option>
                    <option value="GRADUATED">Lulus</option>
                    <option value="TRANSFERRED">Pindah</option>
                    <option value="INACTIVE">Nonaktif</option>
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-[var(--text-muted)]">Kelas / Rombel</label>
                  <select
                    disabled={!canEditFull}
                    value={editForm.classroomId}
                    onChange={(e) => setEditForm({ ...editForm, classroomId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] disabled:opacity-60"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        Kelas {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">NIS</label>
                  <input
                    value={editForm.nis}
                    onChange={(e) => setEditForm({ ...editForm, nis: e.target.value })}
                    className="w-full px-3 py-2 font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">NISN</label>
                  <input
                    value={editForm.nisn}
                    onChange={(e) => setEditForm({ ...editForm, nisn: e.target.value })}
                    className="w-full px-3 py-2 font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Tempat Lahir</label>
                  <input
                    value={editForm.birthPlace}
                    onChange={(e) => setEditForm({ ...editForm, birthPlace: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={editForm.birthDate}
                    onChange={(e) => setEditForm({ ...editForm, birthDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">Nama Wali</label>
                  <input
                    value={editForm.guardianName}
                    onChange={(e) => setEditForm({ ...editForm, guardianName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[var(--text-muted)]">No. HP Wali</label>
                  <input
                    value={editForm.guardianPhone}
                    onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-[var(--text-muted)]">Kontak Darurat</label>
                  <input
                    value={editForm.emergencyContact}
                    onChange={(e) =>
                      setEditForm({ ...editForm, emergencyContact: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="flex-1 py-2.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[42px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] min-h-[42px] disabled:opacity-60"
                >
                  {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>{savingEdit ? "Menyimpan..." : "Simpan Perubahan"}</span>
                </button>
              </div>
            </motion.form>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Animated Delete Confirm Modal */}
      <AnimatePresence>
        {deleteTarget ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDeleteTarget(null)}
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
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-sm">Konfirmasi Hapus Permanen</h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {deleteTarget.mode === "single" ? (
                      <>
                        Anda akan menghapus <strong>{deleteTarget.student.fullName}</strong> (
                        {deleteTarget.student.studentUniqueId}) beserta kartu QR, absensi, rapor,
                        dan catatannya.
                      </>
                    ) : (
                      <>
                        Anda akan menghapus <strong>{deleteTarget.ids.length} siswa terpilih</strong>{" "}
                        beserta seluruh kartu QR, absensi, rapor, dan catatannya.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-2.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[42px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-full bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] min-h-[42px] disabled:opacity-60"
                >
                  {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>{deleting ? "Menghapus..." : "Hapus Permanen"}</span>
                </button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </section>
  );
};
