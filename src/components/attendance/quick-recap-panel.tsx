"use client";

import {
  AlertTriangle,
  ArrowUpDown,
  Clock,
  ExternalLink,
  FileDown,
  LayoutGrid,
  List,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { AttendanceAnomalyItem } from "@/modules/attendance/domain/attendance-anomaly";
import type {
  AcademicYearRange,
  RecapPeriod,
} from "@/modules/attendance/domain/recap-period";
import {
  exportMonthlyAttendancePdf,
  type MonthlySheetPayload,
} from "@/modules/attendance/infrastructure/attendance-pdf-exporter";

interface RecapDetail {
  date: string;
  sessionType: string;
  subjectCode: string | null;
  status: string;
  notes: string | null;
  recordedByName: string;
}

interface RecapStudentRow {
  studentId: string;
  studentUniqueId: string;
  fullName: string;
  gender: string;
  classroomId: string;
  className: string;
  present: number;
  late: number;
  sick: number;
  excused: number;
  dispensation: number;
  absent: number;
  totalRecorded: number;
  attendancePct: number | null;
  needsAttention: boolean;
  truancyCount?: number;
  lateEntryCount?: number;
  anomalies?: AttendanceAnomalyItem[];
  details: RecapDetail[];
}

interface RecapResponse {
  periodMeta: {
    period: RecapPeriod;
    label: string;
    fromDate: string;
    toDate: string;
  };
  filters: {
    classrooms: Array<{ id: string; name: string; gradeLevel: number }>;
    subjects: Array<{ id: string; code: string; name: string }>;
    academicYears: AcademicYearRange[];
  };
  summary: {
    totalStudents: number;
    present: number;
    late: number;
    sick: number;
    excused: number;
    dispensation: number;
    absent: number;
    totalRecorded: number;
    attendanceRatePct: number | null;
    attentionCount: number;
    truancyAnomaliesCount?: number;
    lateEntryAnomaliesCount?: number;
  };
  rows: RecapStudentRow[];
}

type SortKey = "fullName" | "absent" | "late" | "attendancePct";

const PERIOD_OPTIONS: Array<{ id: RecapPeriod; label: string }> = [
  { id: "DAILY", label: "Harian" },
  { id: "WEEKLY", label: "Mingguan" },
  { id: "MONTHLY", label: "Bulanan" },
  { id: "SEMESTER", label: "Semester" },
  { id: "YEARLY", label: "Tahunan" },
];

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  PRESENT: {
    label: "Hadir",
    className: "bg-[var(--status-present-bg)] text-[var(--status-present)]",
  },
  LATE: {
    label: "Terlambat",
    className: "bg-[var(--status-late-bg)] text-[var(--status-late)]",
  },
  SICK: {
    label: "Sakit",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  EXCUSED: {
    label: "Izin",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  DISPENSATION: {
    label: "Dispensasi",
    className: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  },
  ABSENT: {
    label: "Alpha",
    className: "bg-[var(--status-absent-bg)] text-[var(--status-absent)]",
  },
};

const getTodayJakarta = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
};

export const QuickRecapPanel = () => {
  const today = useMemo(() => getTodayJakarta(), []);
  const [period, setPeriod] = useState<RecapPeriod>("MONTHLY");
  const [anchorDate, setAnchorDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, setYear] = useState(today.slice(0, 4));
  const [academicYearId, setAcademicYearId] = useState("");
  const [sessionType, setSessionType] = useState("ALL");
  const [classroomId, setClassroomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [search, setSearch] = useState("");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [sortKey, setSortKey] = useState<SortKey>("fullName");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [data, setData] = useState<RecapResponse | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<RecapStudentRow | null>(null);

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const qs = new URLSearchParams();
      qs.set("month", period === "MONTHLY" ? month : anchorDate.slice(0, 7));
      qs.set("sessionType", sessionType);
      if (classroomId) qs.set("classroomId", classroomId);
      if (sessionType === "SUBJECT" && subjectId) qs.set("subjectId", subjectId);

      const res = await fetch(`/api/v1/attendance/monthly-sheet?${qs.toString()}`);
      if (!res.ok) {
        toast.error("Gagal menyiapkan data PDF daftar hadir.");
        return;
      }
      const payload = (await res.json()) as MonthlySheetPayload;
      if (payload.sheets.length === 0) {
        toast.warning("Tidak ada data siswa untuk diekspor ke PDF.");
        return;
      }
      exportMonthlyAttendancePdf(payload);
      toast.success(`PDF Format SR 8 berhasil diunduh (${payload.sheets.length} kelas).`);
    } catch {
      toast.error("Terjadi kesalahan saat membuat PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  const loadRecap = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("period", period);
      qs.set("date", anchorDate);
      if (period === "MONTHLY") qs.set("month", month);
      if (period === "YEARLY") qs.set("year", year);
      if (period === "SEMESTER" && academicYearId) qs.set("academicYearId", academicYearId);
      qs.set("sessionType", sessionType);
      if (classroomId) qs.set("classroomId", classroomId);
      if (sessionType === "SUBJECT" && subjectId) qs.set("subjectId", subjectId);

      const res = await fetch(`/api/v1/attendance/recap?${qs.toString()}`);
      if (!res.ok) {
        toast.error("Gagal memuat rekap cepat kehadiran.");
        return;
      }
      const json = (await res.json()) as RecapResponse;
      setData(json);
      if (!academicYearId && json.filters.academicYears[0]) {
        const active =
          json.filters.academicYears.find((y) => y.isActive) ??
          json.filters.academicYears[0];
        setAcademicYearId(active.id);
      }
    } finally {
      setLoading(false);
    }
  }, [period, anchorDate, month, year, academicYearId, sessionType, classroomId, subjectId]);

  useEffect(() => {
    void loadRecap();
  }, [loadRecap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedStudent(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === "fullName" ? "asc" : "desc");
    }
  };

  const displayedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data?.rows ?? []).filter((r) => {
      if (onlyAttention && !r.needsAttention) return false;
      if (q) {
        const hay = `${r.fullName} ${r.studentUniqueId} ${r.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "fullName") cmp = a.fullName.localeCompare(b.fullName);
      else if (sortKey === "absent") cmp = a.absent - b.absent;
      else if (sortKey === "late") cmp = a.late - b.late;
      else cmp = (a.attendancePct ?? -1) - (b.attendancePct ?? -1);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [data?.rows, search, onlyAttention, sortKey, sortDir]);

  const summary = data?.summary;
  const totalDenom = Math.max(summary?.totalRecorded ?? 0, 1);
  const presentBarPct = ((summary?.present ?? 0) / totalDenom) * 100;
  const lateBarPct = ((summary?.late ?? 0) / totalDenom) * 100;
  const excuseBarPct =
    (((summary?.sick ?? 0) + (summary?.excused ?? 0) + (summary?.dispensation ?? 0)) /
      totalDenom) *
    100;
  const absentBarPct = ((summary?.absent ?? 0) / totalDenom) * 100;

  return (
    <div className="space-y-4">
      {/* Print-Only Header */}
      <div className="hidden print:block pb-3 border-b border-black/20">
        <h2 className="text-base font-bold">
          SIMPES SR 8 Kabupaten Tangerang — Rekap Kehadiran Peserta Didik
        </h2>
        <p className="text-xs">
          Periode: {data?.periodMeta.label ?? "-"} ({data?.periodMeta.fromDate} s.d.{" "}
          {data?.periodMeta.toDate})
        </p>
      </div>

      {/* Period Selector & Contextual Filter Controls */}
      <section className="print:hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 transition-transform ${
                  period === opt.id
                    ? "bg-[var(--accent)] text-[var(--accent-fg)] border-transparent"
                    : "bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-default)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadRecap}
              aria-label="Muat ulang rekap"
              className="w-8 h-8 rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] inline-flex items-center justify-center cursor-pointer active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95 disabled:opacity-60"
            >
              {exportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
              <span>{exportingPdf ? "Membuat PDF..." : "Unduh PDF (Format SR 8)"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs font-semibold cursor-pointer active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Cepat
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          {/* Dynamic Period Input */}
          {period === "DAILY" || period === "WEEKLY" ? (
            <input
              type="date"
              aria-label="Pilih Tanggal"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
            />
          ) : period === "MONTHLY" ? (
            <input
              type="month"
              aria-label="Pilih Bulan"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
            />
          ) : period === "SEMESTER" ? (
            <select
              aria-label="Pilih Semester"
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            >
              {(data?.filters.academicYears ?? []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} ({y.semester}){y.isActive ? " • Aktif" : ""}
                </option>
              ))}
            </select>
          ) : (
            <select
              aria-label="Pilih Tahun"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
            >
              {[2025, 2026, 2027, 2028].map((y) => (
                <option key={y} value={String(y)}>
                  Tahun {y}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter Jenis Sesi"
            value={sessionType}
            onChange={(e) => setSessionType(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            <option value="ALL">Semua Sesi</option>
            <option value="DAILY_IN">Harian — Masuk</option>
            <option value="DAILY_OUT">Harian — Pulang</option>
            <option value="SUBJECT">Sesi Mata Pelajaran</option>
          </select>

          <select
            aria-label="Filter Kelas"
            value={classroomId}
            onChange={(e) => setClassroomId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          >
            <option value="">Semua Kelas</option>
            {(data?.filters.classrooms ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.name}
              </option>
            ))}
          </select>

          {sessionType === "SUBJECT" ? (
            <select
              aria-label="Filter Mata Pelajaran"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            >
              <option value="">Semua Mapel</option>
              {(data?.filters.subjects ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                placeholder="Cari siswa..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              />
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyAttention((prev) => !prev)}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer active:scale-95 ${
                onlyAttention
                  ? "bg-rose-600 text-white border-transparent"
                  : "bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-default)]"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Perhatian ({summary?.attentionCount ?? 0})</span>
            </button>
            <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-0.5 shrink-0">
              <button
                type="button"
                aria-label="Tampilan Tabel"
                onClick={() => setViewMode("table")}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === "table"
                    ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Tampilan Kartu"
                onClick={() => setViewMode("cards")}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === "cards"
                    ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Summary KPI & Stacked Bar */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <strong className="text-sm">{data?.periodMeta.label ?? "Memuat periode..."}</strong>
            <span className="ml-2 text-[var(--text-muted)] font-mono-tabular">
              ({displayedRows.length} siswa)
            </span>
          </div>
          <div className="font-bold font-mono-tabular text-sm text-[var(--accent)]">
            {summary?.attendanceRatePct !== null && summary?.attendanceRatePct !== undefined
              ? `${summary.attendanceRatePct}% Kehadiran`
              : "Belum ada catatan"}
          </div>
        </div>

        <div className="flex h-2.5 rounded-full overflow-hidden bg-[var(--bg-subtle)] gap-0.5">
          <div className="bg-[var(--status-present)]" style={{ width: `${presentBarPct}%` }} />
          <div className="bg-[var(--status-late)]" style={{ width: `${lateBarPct}%` }} />
          <div className="bg-sky-500" style={{ width: `${excuseBarPct}%` }} />
          <div className="bg-[var(--status-absent)]" style={{ width: `${absentBarPct}%` }} />
        </div>

        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)] font-mono-tabular">
          <span>
            H: <strong className="text-[var(--status-present)]">{summary?.present ?? 0}</strong>
          </span>
          <span>
            T: <strong className="text-[var(--status-late)]">{summary?.late ?? 0}</strong>
          </span>
          <span>
            S: <strong className="text-amber-600 dark:text-amber-400">{summary?.sick ?? 0}</strong>
          </span>
          <span>
            I: <strong className="text-sky-600 dark:text-sky-400">{summary?.excused ?? 0}</strong>
          </span>
          <span>
            D: <strong className="text-indigo-600 dark:text-indigo-400">{summary?.dispensation ?? 0}</strong>
          </span>
          <span>
            A: <strong className="text-[var(--status-absent)]">{summary?.absent ?? 0}</strong>
          </span>
          {(summary?.truancyAnomaliesCount ?? 0) > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 font-sans font-semibold">
              <AlertTriangle className="w-3 h-3" />
              {summary?.truancyAnomaliesCount} Indikasi Bolos
            </span>
          ) : null}
          {(summary?.lateEntryAnomaliesCount ?? 0) > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 font-sans font-semibold">
              <Clock className="w-3 h-3" />
              {summary?.lateEntryAnomaliesCount} Masuk Menyusul
            </span>
          ) : null}
        </div>
      </section>

      {/* Data View: Table or Cards */}
      {viewMode === "table" ? (
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--bg-canvas)] border-b border-[var(--border-default)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort("fullName")}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    Nama Siswa <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 font-semibold">Kelas</th>
                <th className="px-2.5 py-2.5 font-semibold text-center text-[var(--status-present)]">H</th>
                <th className="px-2.5 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort("late")}
                    className="inline-flex items-center gap-0.5 font-semibold text-[var(--status-late)] cursor-pointer"
                  >
                    T <ArrowUpDown className="w-2.5 h-2.5" />
                  </button>
                </th>
                <th className="px-2.5 py-2.5 font-semibold text-center text-amber-600 dark:text-amber-400">S</th>
                <th className="px-2.5 py-2.5 font-semibold text-center text-sky-600 dark:text-sky-400">I</th>
                <th className="px-2.5 py-2.5 font-semibold text-center text-indigo-600 dark:text-indigo-400">D</th>
                <th className="px-2.5 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort("absent")}
                    className="inline-flex items-center gap-0.5 font-semibold text-[var(--status-absent)] cursor-pointer"
                  >
                    A <ArrowUpDown className="w-2.5 h-2.5" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5 min-w-[130px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("attendancePct")}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    % Hadir <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {loading && displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    Memuat rekap kehadiran...
                  </td>
                </tr>
              ) : displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    Tidak ada siswa yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => {
                  const pct = row.attendancePct;
                  const barColor =
                    pct === null
                      ? "bg-[var(--bg-subtle)]"
                      : pct >= 90
                        ? "bg-[var(--status-present)]"
                        : pct >= 75
                          ? "bg-[var(--status-late)]"
                          : "bg-rose-500";
                  return (
                    <tr
                      key={row.studentId}
                      onClick={() => setSelectedStudent(row)}
                      className="hover:bg-[var(--bg-canvas)]/70 cursor-pointer"
                    >
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold flex flex-wrap items-center gap-1.5">
                          <span>{row.fullName}</span>
                          {row.needsAttention ? (
                            <AlertTriangle className="w-3 h-3 text-rose-500 shrink-0" />
                          ) : null}
                          {(row.truancyCount ?? 0) > 0 ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                              Indikasi Bolos
                            </span>
                          ) : null}
                          {(row.lateEntryCount ?? 0) > 0 ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                              Masuk Menyusul
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[10px] font-mono-tabular text-[var(--text-muted)]">
                          {row.studentUniqueId}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{row.className}</td>
                      <td className="px-2.5 py-2.5 text-center font-mono-tabular font-semibold text-[var(--status-present)]">
                        {row.present}
                      </td>
                      <td className="px-2.5 py-2.5 text-center font-mono-tabular">{row.late}</td>
                      <td className="px-2.5 py-2.5 text-center font-mono-tabular">{row.sick}</td>
                      <td className="px-2.5 py-2.5 text-center font-mono-tabular">{row.excused}</td>
                      <td className="px-2.5 py-2.5 text-center font-mono-tabular">{row.dispensation}</td>
                      <td className="px-2.5 py-2.5 text-center font-mono-tabular font-semibold text-[var(--status-absent)]">
                        {row.absent}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                            <div
                              className={`h-full ${barColor}`}
                              style={{ width: `${pct ?? 0}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular font-bold w-9 text-right">
                            {pct !== null ? `${pct}%` : "—"}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {displayedRows.map((row) => (
            <button
              key={row.studentId}
              type="button"
              onClick={() => setSelectedStudent(row)}
              className="text-left rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--accent)]/40 cursor-pointer active:scale-[0.99] transition-all space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate flex flex-wrap items-center gap-1.5">
                    <span>{row.fullName}</span>
                    {row.needsAttention ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    ) : null}
                    {(row.truancyCount ?? 0) > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                        Indikasi Bolos
                      </span>
                    ) : null}
                    {(row.lateEntryCount ?? 0) > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                        Masuk Menyusul
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                    Kelas {row.className} • {row.studentUniqueId}
                  </div>
                </div>
                <span className="font-mono-tabular font-bold text-sm text-[var(--accent)] shrink-0">
                  {row.attendancePct !== null ? `${row.attendancePct}%` : "—"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold font-mono-tabular">
                <span className="px-2 py-0.5 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)]">
                  H {row.present}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--status-late-bg)] text-[var(--status-late)]">
                  T {row.late}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  S {row.sick}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
                  I {row.excused}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                  D {row.dispensation}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--status-absent-bg)] text-[var(--status-absent)]">
                  A {row.absent}
                </span>
              </div>
            </button>
          ))}
        </section>
      )}

      {/* Print-Only Signature Block */}
      <div className="hidden print:flex justify-between pt-8 text-xs px-4">
        <div>
          <p>Mengetahui,</p>
          <p>Kepala Sekolah</p>
          <div className="h-14" />
          <p className="font-bold underline">_______________________</p>
        </div>
        <div>
          <p>Tangerang, {today}</p>
          <p>Wali Kelas / Guru</p>
          <div className="h-14" />
          <p className="font-bold underline">_______________________</p>
        </div>
      </div>

      {/* Animated Drill-Down Modal */}
      <AnimatePresence>
        {selectedStudent ? (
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
              onClick={() => setSelectedStudent(null)}
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
              className="relative z-10 w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-default)]">
                <div>
                  <h3 className="font-bold text-sm">{selectedStudent.fullName}</h3>
                  <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                    Kelas {selectedStudent.className} • {data?.periodMeta.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedStudent.anomalies && selectedStudent.anomalies.length > 0 ? (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2 text-xs">
                  <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Deteksi Anomali Harian vs Mapel</span>
                  </div>
                  <div className="space-y-1.5">
                    {selectedStudent.anomalies.map((anomaly, idx) => (
                      <div
                        key={`${anomaly.date}-${anomaly.kind}-${idx}`}
                        className="rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-default)] p-2"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="font-mono-tabular">{anomaly.date}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              anomaly.kind === "TRUANCY_SUSPECTED"
                                ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                            }`}
                          >
                            {anomaly.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1">
                          {anomaly.hint}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {selectedStudent.details.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  Belum ada catatan kehadiran pada periode ini.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-default)] text-xs">
                  {selectedStudent.details.map((d, idx) => {
                    const badge = STATUS_LABELS[d.status] ?? {
                      label: d.status,
                      className: "bg-[var(--bg-subtle)] text-[var(--text-muted)]",
                    };
                    return (
                      <div key={`${d.date}-${idx}`} className="py-2 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold font-mono-tabular">
                            {d.date} • {d.sessionType}
                            {d.subjectCode ? ` (${d.subjectCode})` : ""}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Oleh: {d.recordedByName}
                            {d.notes ? ` • "${d.notes}"` : ""}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="flex-1 py-2.5 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer active:scale-[0.97]"
                >
                  Tutup
                </button>
                <Link
                  href={`/students/${selectedStudent.studentId}`}
                  className="flex-1 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Profil 360°
                </Link>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
