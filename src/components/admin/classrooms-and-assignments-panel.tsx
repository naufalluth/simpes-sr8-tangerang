"use client";

import { ArrowRightLeft, BookOpen, CalendarClock, Plus, School, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  DAY_OF_WEEK_LABELS,
  formatJpRangeLabel,
} from "@/modules/identity-access/domain/schedule-conflict";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

interface ClassroomRow {
  id: string;
  name: string;
  gradeLevel: number;
  homeroomTeacherId: string | null;
  homeroomTeacherName: string | null;
  studentCount: number;
}

interface TeacherRow {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
}

interface SubjectRow {
  id: string;
  code: string;
  name: string;
}

interface AssignmentRow {
  id: string;
  userId: string;
  teacherName: string;
  teacherEmail: string;
  classroomId: string;
  className: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
}

interface TeachingScheduleRow {
  id: string;
  assignmentId: string;
  dayOfWeek: number;
  slotNumber: number;
  slotEnd: number | null;
  startTime: string;
  endTime: string;
  roomName: string | null;
  teacherName: string;
  className: string;
  subjectCode: string;
  subjectName: string;
}

export const ClassroomsAndAssignmentsPanel = ({
  students,
  onChanged,
}: {
  students: StudentDirectoryItem[];
  onChanged?: () => void;
}) => {
  const [classrooms, setClassrooms] = useState<ClassroomRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [schedules, setSchedules] = useState<TeachingScheduleRow[]>([]);
  const [scheduleDayFilter, setScheduleDayFilter] = useState<number>(0); // 0 = Semua
  const [homeroomDrafts, setHomeroomDrafts] = useState<Record<string, string>>({});

  // Create Classroom form
  const [newClassName, setNewClassName] = useState("");
  const [newGradeLevel, setNewGradeLevel] = useState(7);
  const [newHomeroomId, setNewHomeroomId] = useState("");

  // Subject Teacher Assignment form
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignClassroomId, setAssignClassroomId] = useState("");
  const [assignSubjectId, setAssignSubjectId] = useState("");

  // Teaching Schedule form
  const [schedAssignmentId, setSchedAssignmentId] = useState("");
  const [schedDayOfWeek, setSchedDayOfWeek] = useState(1);
  const [schedSlotNumber, setSchedSlotNumber] = useState(1);
  const [schedSlotEnd, setSchedSlotEnd] = useState(1);
  const [schedStartTime, setSchedStartTime] = useState("07:30");
  const [schedEndTime, setSchedEndTime] = useState("09:00");
  const [schedRoomName, setSchedRoomName] = useState("");

  // Move Student Classroom form
  const [moveStudentId, setMoveStudentId] = useState(students[0]?.id ?? "");
  const [moveClassroomId, setMoveClassroomId] = useState("");

  const loadAll = useCallback(async () => {
    const [clsRes, usrRes, asgRes, schRes] = await Promise.all([
      fetch("/api/v1/admin/classrooms"),
      fetch("/api/v1/admin/users"),
      fetch("/api/v1/admin/teacher-assignments"),
      fetch("/api/v1/admin/teaching-schedules"),
    ]);

    if (clsRes.ok) {
      const data = (await clsRes.json()) as { classrooms: ClassroomRow[] };
      setClassrooms(data.classrooms);
      const drafts: Record<string, string> = {};
      for (const c of data.classrooms) drafts[c.id] = c.homeroomTeacherId ?? "";
      setHomeroomDrafts(drafts);
      if (data.classrooms[0]) {
        setAssignClassroomId((prev) => prev || data.classrooms[0].id);
        setMoveClassroomId((prev) => prev || data.classrooms[0].id);
      }
    }

    if (usrRes.ok) {
      const data = (await usrRes.json()) as { users: TeacherRow[] };
      const active = data.users.filter((u) => u.isActive);
      setTeachers(active);
      if (active[0]) setAssignTeacherId((prev) => prev || active[0].id);
    }

    if (asgRes.ok) {
      const data = (await asgRes.json()) as {
        assignments: AssignmentRow[];
        subjects: SubjectRow[];
      };
      setAssignments(data.assignments);
      setSubjects(data.subjects);
      if (data.subjects[0]) setAssignSubjectId((prev) => prev || data.subjects[0].id);
      if (data.assignments[0]) {
        setSchedAssignmentId((prev) => prev || data.assignments[0].id);
      }
    }

    if (schRes.ok) {
      const data = (await schRes.json()) as { schedules: TeachingScheduleRow[] };
      setSchedules(data.schedules);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!moveStudentId && students[0]) setMoveStudentId(students[0].id);
  }, [students, moveStudentId]);

  const handleCreateClassroom = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/classrooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newClassName,
        gradeLevel: Number(newGradeLevel),
        homeroomTeacherId: newHomeroomId || null,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menambah kelas baru.");
      return;
    }
    setNewClassName("");
    setNewHomeroomId("");
    toast.success(`Kelas ${newClassName} berhasil ditambahkan.`);
    await loadAll();
  };

  const handleSaveHomeroom = async (classroomId: string) => {
    const res = await fetch("/api/v1/admin/classrooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classroomId,
        homeroomTeacherId: homeroomDrafts[classroomId] || null,
      }),
    });
    if (!res.ok) {
      toast.error("Gagal menetapkan Wali Kelas.");
      return;
    }
    toast.success("Wali Kelas berhasil diperbarui.");
    await loadAll();
  };

  const handleAssignTeacher = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/teacher-assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: assignTeacherId,
        classroomId: assignClassroomId,
        subjectId: assignSubjectId,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menambahkan penugasan guru mapel.");
      return;
    }
    toast.success("Penugasan Guru Mapel berhasil disimpan.");
    await loadAll();
  };

  const handleDeleteAssignment = async (id: string) => {
    const res = await fetch(`/api/v1/admin/teacher-assignments?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Gagal menghapus penugasan.");
      return;
    }
    setAssignments((prev) => prev.filter((a) => a.id !== id));
    setSchedules((prev) => prev.filter((s) => s.assignmentId !== id));
    toast.success("Penugasan Guru Mapel dihapus.");
  };

  const handleCreateSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!schedAssignmentId) {
      toast.warning("Pilih penugasan Guru Mapel terlebih dahulu.");
      return;
    }
    const res = await fetch("/api/v1/admin/teaching-schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId: schedAssignmentId,
        dayOfWeek: Number(schedDayOfWeek),
        slotNumber: Number(schedSlotNumber),
        slotEnd: Number(schedSlotEnd),
        startTime: schedStartTime,
        endTime: schedEndTime,
        roomName: schedRoomName.trim() || null,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menambahkan jadwal mengajar.");
      return;
    }
    setSchedRoomName("");
    toast.success("Jadwal mengajar berhasil disimpan.");
    await loadAll();
  };

  const handleDeleteSchedule = async (id: string) => {
    const res = await fetch(`/api/v1/admin/teaching-schedules?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Gagal menghapus jadwal mengajar.");
      return;
    }
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    toast.success("Slot jadwal mengajar dihapus.");
  };

  const filteredSchedules =
    scheduleDayFilter === 0
      ? schedules
      : schedules.filter((s) => s.dayOfWeek === scheduleDayFilter);

  const handleMoveStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!moveStudentId || !moveClassroomId) return;
    const res = await fetch(`/api/v1/admin/students/${moveStudentId}/classroom`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classroomId: moveClassroomId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      className?: string;
      error?: string;
    };
    if (!res.ok) {
      toast.error(data.error ?? "Gagal memindahkan kelas siswa.");
      return;
    }
    toast.success(`Peserta didik berhasil dipindahkan ke Kelas ${data.className}.`);
    await loadAll();
    onChanged?.();
  };

  return (
    <div className="space-y-4">
      {/* 1. Kelas & Wali Kelas */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <School className="w-4 h-4 text-[var(--accent)]" />
            <span>Rombel &amp; Penunjukan Wali Kelas</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Tambah kelas baru atau pilih Wali Kelas untuk setiap rombel aktif.
          </p>
        </div>

        <form
          onSubmit={handleCreateClassroom}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3"
        >
          <input
            required
            minLength={2}
            placeholder="Nama Kelas (mis: VII-D)"
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          />
          <select
            value={newGradeLevel}
            onChange={(e) => setNewGradeLevel(Number(e.target.value))}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          >
            <option value={7}>Tingkat 7 (VII)</option>
            <option value={8}>Tingkat 8 (VIII)</option>
            <option value={9}>Tingkat 9 (IX)</option>
            <option value={10}>Tingkat 10 (X)</option>
            <option value={11}>Tingkat 11 (XI)</option>
            <option value={12}>Tingkat 12 (XII)</option>
          </select>
          <select
            value={newHomeroomId}
            onChange={(e) => setNewHomeroomId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          >
            <option value="">-- Wali Kelas (opsional) --</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Kelas
          </button>
        </form>

        <div className="divide-y divide-[var(--border-default)]">
          {classrooms.map((cls) => (
            <div
              key={cls.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-bold text-sm">Kelas {cls.name}</span>
                <span className="ml-2 text-[var(--text-muted)] font-mono-tabular">
                  Tingkat {cls.gradeLevel} • {cls.studentCount} siswa aktif
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={homeroomDrafts[cls.id] ?? ""}
                  onChange={(e) =>
                    setHomeroomDrafts((prev) => ({ ...prev, [cls.id]: e.target.value }))
                  }
                  className="px-2.5 py-1.5 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] max-w-[220px]"
                >
                  <option value="">Belum ada Wali Kelas</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleSaveHomeroom(cls.id)}
                  className="px-3 py-1.5 rounded-full border border-[var(--border-default)] font-semibold cursor-pointer active:scale-95"
                >
                  Simpan Wali
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Penugasan Guru Mapel */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--accent)]" />
            <span>Penugasan Guru Mapel (Kelas × Mata Pelajaran)</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Menentukan kelas mana saja yang dapat diakses dan diabsen oleh masing-masing Guru Mapel.
          </p>
        </div>

        <form
          onSubmit={handleAssignTeacher}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          <select
            required
            value={assignTeacherId}
            onChange={(e) => setAssignTeacherId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
          <select
            required
            value={assignClassroomId}
            onChange={(e) => setAssignClassroomId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.name}
              </option>
            ))}
          </select>
          <select
            required
            value={assignSubjectId}
            onChange={(e) => setAssignSubjectId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95"
          >
            Tugaskan
          </button>
        </form>

        <div className="divide-y divide-[var(--border-default)] max-h-64 overflow-y-auto pr-1">
          {assignments.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">
              Belum ada penugasan Guru Mapel tercatat.
            </p>
          ) : (
            assignments.map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{a.teacherName}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Kelas <strong>{a.className}</strong> • {a.subjectCode} ({a.subjectName})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAssignment(a.id)}
                  aria-label="Hapus penugasan"
                  className="w-8 h-8 rounded-full border border-[var(--border-default)] text-rose-600 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 3. Pindah Kelas Siswa */}
      <form
        onSubmit={handleMoveStudent}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-[var(--accent)]" />
            <span>Pindah Kelas Peserta Didik</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Pindahkan siswa antar rombel tanpa mengubah ID Unik maupun kartu QR-nya.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            required
            value={moveStudentId}
            onChange={(e) => setMoveStudentId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] sm:col-span-1"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentUniqueId} — {s.fullName} ({s.className})
              </option>
            ))}
          </select>
          <select
            required
            value={moveClassroomId}
            onChange={(e) => setMoveClassroomId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                Pindah ke Kelas {c.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95"
          >
            Pindahkan Siswa
          </button>
        </div>
      </form>

      {/* 4. Jadwal Mengajar Guru (Hari & Jam) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[var(--accent)]" />
            <span>Jadwal Mengajar Guru (Hari &amp; Jam)</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Atur jam pelajaran guru dari penugasan di atas. Sistem otomatis mencegah bentrok guru maupun bentrok ruang kelas di jam yang sama.
          </p>
        </div>

        <form
          onSubmit={handleCreateSchedule}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3"
        >
          <select
            required
            value={schedAssignmentId}
            onChange={(e) => setSchedAssignmentId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] lg:col-span-2"
          >
            {assignments.length === 0 ? (
              <option value="">Belum ada penugasan Guru Mapel</option>
            ) : (
              assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.teacherName} — {a.className} • {a.subjectCode}
                </option>
              ))
            )}
          </select>

          <select
            value={schedDayOfWeek}
            onChange={(e) => setSchedDayOfWeek(Number(e.target.value))}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          >
            {[1, 2, 3, 4, 5, 6].map((day) => (
              <option key={day} value={day}>
                {DAY_OF_WEEK_LABELS[day]}
              </option>
            ))}
          </select>

          <select
            aria-label="Mulai JP ke-"
            value={schedSlotNumber}
            onChange={(e) => {
              const nextStart = Number(e.target.value);
              setSchedSlotNumber(nextStart);
              setSchedSlotEnd((prev) => (prev < nextStart ? nextStart : prev));
            }}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => (
              <option key={slot} value={slot}>
                Mulai JP {slot}
              </option>
            ))}
          </select>

          <select
            aria-label="Sampai JP ke-"
            value={schedSlotEnd}
            onChange={(e) => setSchedSlotEnd(Number(e.target.value))}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
              .filter((slot) => slot >= schedSlotNumber)
              .map((slot) => (
                <option key={slot} value={slot}>
                  Sampai JP {slot}
                </option>
              ))}
          </select>

          <input
            type="time"
            required
            aria-label="Jam Mulai"
            value={schedStartTime}
            onChange={(e) => setSchedStartTime(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          />

          <input
            type="time"
            required
            aria-label="Jam Selesai"
            value={schedEndTime}
            onChange={(e) => setSchedEndTime(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
          />

          <input
            placeholder="Ruang (opsional, mis: Lab IPA)"
            value={schedRoomName}
            onChange={(e) => setSchedRoomName(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] lg:col-span-4"
          />

          <button
            type="submit"
            disabled={assignments.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95 disabled:opacity-50 lg:col-span-2"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Jadwal
          </button>
        </form>

        {/* Day Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setScheduleDayFilter(0)}
            className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 ${
              scheduleDayFilter === 0
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
            }`}
          >
            Semua ({schedules.length})
          </button>
          {[1, 2, 3, 4, 5, 6].map((day) => {
            const count = schedules.filter((s) => s.dayOfWeek === day).length;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setScheduleDayFilter(day)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 ${
                  scheduleDayFilter === day
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                    : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
                }`}
              >
                {DAY_OF_WEEK_LABELS[day]} ({count})
              </button>
            );
          })}
        </div>

        {/* Schedule List */}
        <div className="divide-y divide-[var(--border-default)] max-h-72 overflow-y-auto pr-1">
          {filteredSchedules.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">
              Belum ada jadwal mengajar tercatat pada filter hari ini.
            </p>
          ) : (
            filteredSchedules.map((sch) => (
              <div key={sch.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-bold">
                      {DAY_OF_WEEK_LABELS[sch.dayOfWeek]}
                    </span>
                    <span className="font-mono-tabular">
                      {sch.startTime}–{sch.endTime}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      • {formatJpRangeLabel(sch.slotNumber, sch.slotEnd)}
                    </span>
                    <span>• {sch.teacherName}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Kelas <strong>{sch.className}</strong> • {sch.subjectCode} ({sch.subjectName})
                    {sch.roomName ? ` • ${sch.roomName}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSchedule(sch.id)}
                  aria-label="Hapus jadwal"
                  className="w-8 h-8 rounded-full border border-[var(--border-default)] text-rose-600 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
