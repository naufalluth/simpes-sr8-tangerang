"use client";

import {
  ArrowLeft,
  CalendarRange,
  Download,
  Printer,
  QrCode,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  DAY_OF_WEEK_LABELS,
  formatJpRangeLabel,
} from "@/modules/identity-access/domain/schedule-conflict";
import type { TeacherRealizationRow } from "@/modules/identity-access/domain/teaching-realization";

interface ScheduleItem {
  scheduleId: string;
  assignmentId: string;
  dayOfWeek: number;
  slotNumber: number;
  slotEnd?: number | null;
  startTime: string;
  endTime: string;
  roomName: string | null;
  teacherId: string;
  teacherName: string;
  classroomId: string;
  className: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
}

interface OverviewResponse {
  academicYearLabel: string;
  month: string;
  upToIsoDate: string | null;
  canViewAllRealization: boolean;
  classrooms: Array<{ id: string; name: string; gradeLevel: number }>;
  teachers: Array<{ id: string; fullName: string }>;
  schedules: ScheduleItem[];
  realization: TeacherRealizationRow[];
}

const getDefaultMonth = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
};

export default function SchedulesPage() {
  const [month, setMonth] = useState<string>(getDefaultMonth);
  const [tab, setTab] = useState<"matrix" | "realization">("matrix");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [teacherFilter, setTeacherFilter] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<OverviewResponse | null>(null);

  const loadOverview = useCallback(async (targetMonth: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/schedules/overview?month=${encodeURIComponent(targetMonth)}`);
      if (!res.ok) {
        toast.error("Gagal memuat jadwal dan rekap realisasi.");
        return;
      }
      const json = (await res.json()) as OverviewResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(month);
  }, [month, loadOverview]);

  const filteredSchedules = useMemo(() => {
    const list = data?.schedules ?? [];
    return list.filter((s) => {
      if (classFilter !== "all" && s.classroomId !== classFilter) return false;
      if (teacherFilter !== "all" && s.teacherId !== teacherFilter) return false;
      return true;
    });
  }, [data?.schedules, classFilter, teacherFilter]);

  const realizationSummary = useMemo(() => {
    const rows = data?.realization ?? [];
    const totalTeachers = rows.length;
    const totalScheduled = rows.reduce((acc, r) => acc + r.scheduledSessionsCount, 0);
    const totalConfirmed = rows.reduce((acc, r) => acc + r.totalConfirmedCount, 0);
    const avgPct =
      totalTeachers > 0
        ? Math.round(rows.reduce((acc, r) => acc + r.realizationPct, 0) / totalTeachers)
        : 0;
    return { totalTeachers, totalScheduled, totalConfirmed, avgPct };
  }, [data?.realization]);

  const handleExportExcel = () => {
    if (!data) return;

    const matrixSheetRows = filteredSchedules.map((s) => ({
      Hari: DAY_OF_WEEK_LABELS[s.dayOfWeek] ?? s.dayOfWeek,
      "Blok JP": formatJpRangeLabel(s.slotNumber, s.slotEnd),
      "Jam Mulai": s.startTime,
      "Jam Selesai": s.endTime,
      Kelas: s.className,
      "Kode Mapel": s.subjectCode,
      "Mata Pelajaran": s.subjectName,
      "Nama Guru": s.teacherName,
      Ruang: s.roomName ?? `Ruang ${s.className}`,
    }));

    const realizationSheetRows = data.realization.map((r) => ({
      "Nama Guru": r.teacherName,
      "Blok/Minggu": r.weeklySlotsCount,
      "Total JP/Minggu": r.weeklyJpCount,
      "Sesi Terjadwal (s.d. Tanggal)": r.scheduledSessionsCount,
      "Terkonfirmasi (Sesuai Jadwal)": r.confirmedScheduledCount,
      "JP Terkonfirmasi": r.confirmedJpCount,
      "Pengganti / Tambahan": r.unscheduledBeaconCount,
      "Total Sesi Terkonfirmasi": r.totalConfirmedCount,
      "Realisasi (%)": `${r.realizationPct}%`,
    }));

    const wb = XLSX.utils.book_new();
    const wsMatrix = XLSX.utils.json_to_sheet(
      matrixSheetRows.length > 0 ? matrixSheetRows : [{ Info: "Belum ada data jadwal" }],
    );
    const wsReal = XLSX.utils.json_to_sheet(
      realizationSheetRows.length > 0 ? realizationSheetRows : [{ Info: "Belum ada data realisasi" }],
    );
    XLSX.utils.book_append_sheet(wb, wsMatrix, "Matriks Jadwal");
    XLSX.utils.book_append_sheet(wb, wsReal, "Realisasi Mengajar");
    XLSX.writeFile(wb, `SIMPES-Jadwal-Realisasi-${month}.xlsx`);
    toast.success("Berkas Excel berhasil diunduh.");
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Header (Hidden on Print) */}
      <header className="sticky top-0 z-10 print:hidden flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            aria-label="Kembali ke Dashboard"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center active:scale-95 transition-transform shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-bold text-sm lg:text-base leading-tight truncate flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>Jadwal Mengajar &amp; Realisasi KBM</span>
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {data?.academicYearLabel ?? "Memuat tahun ajaran..."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Pilih Bulan Laporan"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono-tabular rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] min-h-[36px]"
          />
          <button
            type="button"
            onClick={() => loadOverview(month)}
            aria-label="Muat ulang data"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] inline-flex items-center justify-center cursor-pointer active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[36px]"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak / PDF
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[36px] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
        </div>
      </header>

      {/* Print-Only Header */}
      <div className="hidden print:block px-6 pt-4 pb-2 border-b border-black/20">
        <h1 className="text-lg font-bold">
          SIMPES SR 8 Kabupaten Tangerang — Jadwal &amp; Realisasi Mengajar
        </h1>
        <p className="text-xs">
          Tahun Ajaran: {data?.academicYearLabel ?? "-"} • Periode Bulan: {month}
        </p>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 space-y-4">
        {/* Tabs */}
        <div className="print:hidden flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("matrix")}
            className={`px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 transition-transform ${
              tab === "matrix"
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
            }`}
          >
            Matriks Jadwal Mingguan ({filteredSchedules.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("realization")}
            className={`px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 transition-transform ${
              tab === "realization"
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
            }`}
          >
            Rekap Realisasi Bulanan ({data?.realization.length ?? 0})
          </button>
        </div>

        {/* Tab 1: Weekly Matrix */}
        {tab === "matrix" ? (
          <section className="space-y-4">
            <div className="print:hidden flex flex-wrap gap-2.5">
              <select
                aria-label="Filter Kelas"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
              >
                <option value="all">Semua Kelas</option>
                {(data?.classrooms ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter Guru"
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
              >
                <option value="all">Semua Guru</option>
                {(data?.teachers ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((day) => {
                const daySlots = filteredSchedules.filter((s) => s.dayOfWeek === day);
                return (
                  <div
                    key={day}
                    className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-default)]">
                      <h2 className="font-bold text-sm">{DAY_OF_WEEK_LABELS[day]}</h2>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[10px] font-mono-tabular text-[var(--text-muted)]">
                        {daySlots.length} slot
                      </span>
                    </div>

                    {daySlots.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-3 text-center">
                        Tidak ada jadwal.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {daySlots.map((sch) => {
                          const scanHref = `/scan?type=SUBJECT&classroomId=${encodeURIComponent(
                            sch.classroomId,
                          )}&subjectId=${encodeURIComponent(sch.subjectId)}&slot=${
                            sch.slotNumber
                          }&label=${encodeURIComponent(`${sch.subjectName} • Kelas ${sch.className}`)}`;

                          return (
                            <div
                              key={sch.scheduleId}
                              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5 flex items-start justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="font-semibold flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono-tabular text-[var(--accent)]">
                                    {sch.startTime}–{sch.endTime}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-bold">
                                    {sch.subjectCode}
                                  </span>
                                  <span>Kelas {sch.className}</span>
                                </div>
                                <div className="text-[11px] font-medium truncate">
                                  {sch.subjectName} • {formatJpRangeLabel(sch.slotNumber, sch.slotEnd)}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] truncate">
                                  {sch.teacherName}
                                  {sch.roomName ? ` • ${sch.roomName}` : ""}
                                </div>
                              </div>

                              <Link
                                href={scanHref}
                                className="print:hidden shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-semibold cursor-pointer active:scale-95"
                              >
                                <QrCode className="w-3 h-3" /> Absen
                              </Link>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          /* Tab 2: Monthly Realization Report */
          <section className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Total Guru</div>
                <div className="text-2xl font-bold font-mono-tabular mt-1">
                  {realizationSummary.totalTeachers}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Sesi Terjadwal</div>
                <div className="text-2xl font-bold font-mono-tabular mt-1">
                  {realizationSummary.totalScheduled}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  {data?.upToIsoDate ? `s.d. ${data.upToIsoDate}` : `Full bulan ${month}`}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Terkonfirmasi (Beacon)</div>
                <div className="text-2xl font-bold font-mono-tabular mt-1 text-[var(--status-present)]">
                  {realizationSummary.totalConfirmed}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Rata-rata Realisasi</div>
                <div className="text-2xl font-bold font-mono-tabular mt-1">
                  {realizationSummary.avgPct}%
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-canvas)] border-b border-[var(--border-default)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Guru</th>
                    <th className="px-4 py-3 font-semibold text-center">Slot/Minggu</th>
                    <th className="px-4 py-3 font-semibold text-center">Terjadwal</th>
                    <th className="px-4 py-3 font-semibold text-center">Beacon Jadwal</th>
                    <th className="px-4 py-3 font-semibold text-center">Pengganti/Ekstra</th>
                    <th className="px-4 py-3 font-semibold min-w-[160px]">Realisasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {!data || data.realization.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">
                        Belum ada data jadwal atau realisasi mengajar untuk bulan {month}.
                      </td>
                    </tr>
                  ) : (
                    data.realization.map((r) => {
                      const barColor =
                        r.realizationPct >= 80
                          ? "bg-[var(--status-present)]"
                          : r.realizationPct >= 50
                            ? "bg-[var(--status-late)]"
                            : "bg-rose-500";
                      return (
                        <tr key={r.teacherId} className="hover:bg-[var(--bg-canvas)]/60">
                          <td className="px-4 py-3 font-semibold">{r.teacherName}</td>
                          <td className="px-4 py-3 text-center font-mono-tabular">
                            <div>{r.weeklySlotsCount} blok</div>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              {r.weeklyJpCount} JP
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular">
                            {r.scheduledSessionsCount}
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular text-[var(--status-present)] font-semibold">
                            <div>{r.confirmedScheduledCount}</div>
                            <div className="text-[10px] text-[var(--text-muted)] font-normal">
                              {r.confirmedJpCount} JP
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center font-mono-tabular text-[var(--accent)]">
                            {r.unscheduledBeaconCount}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                                <div
                                  className={`h-full ${barColor}`}
                                  style={{ width: `${r.realizationPct}%` }}
                                />
                              </div>
                              <span className="font-mono-tabular font-bold w-9 text-right">
                                {r.realizationPct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
