"use client";

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Home,
  KeyRound,
  MapPin,
  Moon,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChangePasswordModal } from "@/components/auth/change-password-modal";
import { LogoutButton } from "@/components/auth/logout-button";
import { EarlyWarningWidget } from "@/components/dashboard/early-warning-widget";
import { LiveTeachingBoard } from "@/components/dashboard/live-teaching-board";
import { type AccentPreset, useAppTheme } from "@/components/providers/app-providers";
import type {
  LiveTeachingItem,
  NextUpcomingSlot,
} from "@/modules/identity-access/domain/live-teaching-beacon";
import { formatJpRangeLabel } from "@/modules/identity-access/domain/schedule-conflict";

const ACCENT_OPTIONS: Array<{ id: AccentPreset; label: string; hex: string }> = [
  { id: "navy", label: "Navy SR 8", hex: "#1E3A8A" },
  { id: "maroon", label: "Maroon Kemensos", hex: "#881337" },
  { id: "emerald", label: "Emerald Care", hex: "#047857" },
  { id: "indigo", label: "Indigo Modern", hex: "#4338CA" },
];

interface DashboardSummary {
  user: {
    id: string;
    email: string;
    fullName: string;
    roles: string[];
    mustChangePassword: boolean;
  };
  school: {
    name: string;
    academicYear: string;
    geofenceRadiusMeters: number;
    geofencePolicy: string;
  };
  metrics: {
    scopedStudentsCount: number;
    todayAttendanceRatePct: number | null;
    todayRecordedCount: number;
    pendingApprovalsCount: number;
    earlyWarningCount: number;
  };
  liveTeaching: {
    serverTimeWibLabel: string;
    isoDate: string;
    activeClasses: LiveTeachingItem[];
    nextUpcomingSlot: NextUpcomingSlot | null;
  };
  todaySchedules: Array<{
    scheduleId: string;
    teacherId: string;
    teacherName: string;
    classroomId: string;
    className: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    slotNumber: number;
    slotEnd?: number | null;
    startTime: string;
    endTime: string;
    roomName: string | null;
    isAttended: boolean;
    isNow: boolean;
  }>;
  recentSessions: Array<{
    id: string;
    sessionDate: string;
    sessionType: string;
    syncStatus: string;
    locationStatus: string;
    conductedByName: string;
  }>;
}

export default function HomePage() {
  const { theme, accent, setAccent, toggleTheme } = useAppTheme();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/dashboard/summary");
      if (res.ok) {
        const data = (await res.json()) as DashboardSummary;
        setSummary(data);
        if (data.user.mustChangePassword) {
          setPasswordModalOpen(true);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const roles = summary?.user.roles ?? [];
  const isAdmin = roles.includes("ADMIN");
  const canAccessPanel =
    isAdmin ||
    roles.includes("WAKASEK_KURIKULUM") ||
    roles.includes("WAKASEK_KESISWAAN") ||
    roles.includes("WALI_KELAS");
  const canViewAnalytics =
    isAdmin ||
    roles.includes("WAKASEK_KURIKULUM") ||
    roles.includes("WAKASEK_KESISWAAN") ||
    roles.includes("GURU_BK");

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Role-Aware Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-[var(--border-default)]">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-[var(--accent-fg)] shrink-0"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            SR8
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm leading-tight truncate">SIMPES SR 8</div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">
              {summary?.school.academicYear ?? "Kab. Tangerang"}
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1 text-sm font-medium">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-semibold cursor-pointer active:scale-[0.97] transition-transform"
          >
            <Home className="w-4 h-4" /> Dashboard
          </Link>
          <Link
            href="/scan"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <QrCode className="w-4 h-4" /> Scan Absensi QR
          </Link>
          <Link
            href="/attendance"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <CalendarCheck2 className="w-4 h-4" /> Rekap &amp; Sesi Absensi
          </Link>
          <Link
            href="/schedules"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <CalendarRange className="w-4 h-4" /> Jadwal &amp; Realisasi
          </Link>
          <Link
            href="/students"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <Users className="w-4 h-4" /> Peserta Didik
          </Link>
          {canViewAnalytics ? (
            <Link
              href="/analytics"
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
            >
              <BarChart3 className="w-4 h-4" /> Analitik Wakasek
            </Link>
          ) : null}
          {canAccessPanel ? (
            <Link
              href="/admin"
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
            >
              <ShieldCheck className="w-4 h-4" /> {isAdmin ? "Panel Admin" : "Panel Manajemen"}
            </Link>
          ) : null}
        </nav>

        {/* Active User Identity Footer */}
        <div className="mt-auto pt-4 border-t border-[var(--border-default)] space-y-2.5">
          {summary ? (
            <div className="space-y-0.5">
              <div className="font-semibold text-xs truncate">{summary.user.fullName}</div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {summary.user.roles.join(" • ")}
              </div>
            </div>
          ) : (
            <div className="h-8 rounded-lg bg-[var(--bg-canvas)] animate-pulse" />
          )}
          <Link
            href="/account"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-default)] text-xs font-semibold hover:border-[var(--accent)]/40 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>Pengaturan Akun</span>
          </Link>
          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-default)] text-xs font-semibold hover:bg-[var(--bg-canvas)] cursor-pointer active:scale-[0.98] transition-transform"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Ganti Kata Sandi</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-default)]">
          <div className="min-w-0">
            <h1 className="font-bold text-base leading-tight truncate">
              {summary?.school.name ?? "SIMPES SR 8 Kabupaten Tangerang"}
            </h1>
            <p className="text-xs text-[var(--text-muted)] truncate">
              {summary
                ? `TA ${summary.school.academicYear} • ${summary.user.fullName}`
                : "Memuat ruang kerja operasional..."}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 mr-1">
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-label={`Accent ${opt.label}`}
                  onClick={() => setAccent(opt.id)}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform active:scale-90 ${
                    accent === opt.id ? "ring-2 ring-offset-2 ring-[var(--accent)]" : ""
                  }`}
                  style={{ backgroundColor: opt.hex }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={loadSummary}
              aria-label="Segarkan Dashboard"
              className="w-9 h-9 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ganti tema Light atau Dark"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[38px]"
            >
              {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {theme === "light" ? "Dark Mode" : "Light"}
              </span>
            </button>
            <LogoutButton />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 pb-28 lg:pb-8 max-w-6xl w-full mx-auto space-y-4">
          {/* Live KPI Grid */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Link
              href="/students"
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)]/40 transition-colors"
            >
              <div className="text-xs text-[var(--text-muted)]">Peserta Didik (Scope)</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {loading && !summary ? "—" : summary?.metrics.scopedStudentsCount ?? 0}
              </div>
              <div className="text-[11px] text-[var(--status-present)] font-semibold mt-1 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Siswa Aktif
              </div>
            </Link>

            <Link
              href="/attendance"
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)]/40 transition-colors"
            >
              <div className="text-xs text-[var(--text-muted)]">Kehadiran Hari Ini</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {loading && !summary
                  ? "—"
                  : summary?.metrics.todayAttendanceRatePct !== null &&
                      summary?.metrics.todayAttendanceRatePct !== undefined
                    ? `${summary.metrics.todayAttendanceRatePct}%`
                    : "Belum ada"}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1 font-mono-tabular">
                {summary?.metrics.todayRecordedCount ?? 0} rekaman aktif hari ini
              </div>
            </Link>

            <Link
              href="/attendance"
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)]/40 transition-colors"
            >
              <div className="text-xs text-[var(--text-muted)]">Deteksi Dini (14 Hari)</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {loading && !summary ? "—" : summary?.metrics.earlyWarningCount ?? 0}
              </div>
              <div className="text-[11px] text-[var(--status-late)] font-semibold mt-1 inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Alpa ≥ 2 / Telat ≥ 3
              </div>
            </Link>

            <Link
              href={isAdmin ? "/admin" : "/scan"}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)]/40 transition-colors"
            >
              <div className="text-xs text-[var(--text-muted)]">
                {isAdmin ? "Menunggu Persetujuan" : "Geofencing Sekolah"}
              </div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {isAdmin
                  ? (summary?.metrics.pendingApprovalsCount ?? 0)
                  : `${summary?.school.geofenceRadiusMeters ?? 200}m`}
              </div>
              <div className="text-[11px] text-[var(--status-info)] font-semibold mt-1 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {isAdmin
                  ? "Sesi Out-of-Range / Lewat Window"
                  : summary?.school.geofencePolicy ?? "SOFT_FLAG"}
              </div>
            </Link>
          </section>

          {/* Live Teaching Beacon Board (e-SIWALI style) */}
          {summary?.liveTeaching ? (
            <LiveTeachingBoard
              serverTimeWibLabel={summary.liveTeaching.serverTimeWibLabel}
              isoDate={summary.liveTeaching.isoDate}
              activeClasses={summary.liveTeaching.activeClasses}
              nextUpcomingSlot={summary.liveTeaching.nextUpcomingSlot}
              currentUserId={summary.user.id}
            />
          ) : null}

          {/* Today's Teaching Schedule Card */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                <span>Jadwal Mengajar Hari Ini</span>
              </h2>
              {isAdmin || roles.includes("WAKASEK_KURIKULUM") ? (
                <Link
                  href="/admin"
                  className="text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  Kelola Jadwal
                </Link>
              ) : null}
            </div>

            {!summary || summary.todaySchedules.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-3 text-center">
                Belum ada jadwal mengajar yang terdaftar untuk hari ini.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-default)]">
                {summary.todaySchedules.map((sch) => {
                  const scanHref = `/scan?type=SUBJECT&classroomId=${encodeURIComponent(
                    sch.classroomId,
                  )}&subjectId=${encodeURIComponent(sch.subjectId)}&slot=${
                    sch.slotNumber
                  }&label=${encodeURIComponent(`${sch.subjectName} • Kelas ${sch.className}`)}`;

                  return (
                    <div
                      key={sch.scheduleId}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-tabular text-[var(--accent)]">
                            {sch.startTime}–{sch.endTime}
                          </span>
                          <span>•</span>
                          <span>
                            {sch.subjectCode} ({sch.subjectName})
                          </span>
                          <span>•</span>
                          <span>Kelas {sch.className}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {formatJpRangeLabel(sch.slotNumber, sch.slotEnd)} • {sch.teacherName}
                          {sch.roomName ? ` • ${sch.roomName}` : ""}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {sch.isAttended ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)] text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Sudah Absen
                          </span>
                        ) : sch.isNow ? (
                          <span className="px-2.5 py-1 rounded-full bg-[var(--status-late-bg)] text-[var(--status-late)] text-[10px] font-semibold">
                            Berlangsung
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] text-[10px] font-semibold">
                            Belum Absen
                          </span>
                        )}
                        <Link
                          href={scanHref}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer active:scale-[0.97] transition-transform"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>{sch.isAttended ? "Buka Scan" : "Mulai Absen"}</span>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Early Warning Widget */}
          <EarlyWarningWidget />

          {/* Quick Operational Actions & Recent Sessions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="font-bold text-sm">Aksi Cepat Operasional</h2>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/scan"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                >
                  <QrCode className="w-4 h-4" /> Buka Scanner QR
                </Link>
                <Link
                  href="/attendance"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                >
                  <CalendarCheck2 className="w-4 h-4" /> Rekap &amp; Ekspor
                </Link>
                <Link
                  href="/schedules"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                >
                  <CalendarRange className="w-4 h-4" /> Jadwal &amp; Realisasi
                </Link>
                <Link
                  href="/students"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                >
                  <Users className="w-4 h-4" /> Profil 360° Siswa
                </Link>
                {canViewAnalytics ? (
                  <Link
                    href="/analytics"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                  >
                    <BarChart3 className="w-4 h-4" /> Analitik Wakasek
                  </Link>
                ) : null}
                {canAccessPanel ? (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                  >
                    <ShieldCheck className="w-4 h-4" /> {isAdmin ? "Panel Admin" : "Panel Manajemen"}
                  </Link>
                ) : null}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--accent)]" />
                  <span>Sesi Absensi Tersinkron Terbaru</span>
                </h2>
                <Link
                  href="/attendance"
                  className="text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  Lihat semua
                </Link>
              </div>

              {!summary || summary.recentSessions.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                  Belum ada sesi absensi tersinkronisasi. Mulai scan QR melalui menu Scanner QR.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-default)]">
                  {summary.recentSessions.map((ses) => (
                    <div
                      key={ses.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">
                          {ses.sessionDate} • {ses.sessionType}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          Petugas: {ses.conductedByName} • Lokasi: {ses.locationStatus}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          ses.syncStatus === "SYNCED"
                            ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                            : "bg-[var(--status-late-bg)] text-[var(--status-late)]"
                        }`}
                      >
                        {ses.syncStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

      {/* Mobile Floating Capsule Dock */}
      <div className="lg:hidden fixed left-4 right-4 bottom-4 z-20 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full bg-[var(--dock-bg)] text-[var(--dock-fg)] shadow-xl border border-white/10 w-full max-w-[344px]">
          <Link
            href="/"
            aria-label="Beranda"
            className="w-11 h-11 rounded-full bg-white text-[#111214] flex items-center justify-center cursor-pointer active:scale-95"
          >
            <Home className="w-4 h-4" />
          </Link>
          <Link
            href="/students"
            aria-label="Peserta Didik"
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-95"
          >
            <Users className="w-4 h-4" />
          </Link>
          <Link
            href="/scan"
            className="h-11 px-4 rounded-full text-xs font-bold text-[var(--accent-fg)] inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            <QrCode className="w-4 h-4" /> Scan QR
          </Link>
          <Link
            href="/account"
            aria-label="Pengaturan Akun"
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-95"
          >
            <UserCog className="w-4 h-4" />
          </Link>
        </nav>
      </div>

      <ChangePasswordModal
        open={passwordModalOpen}
        forced={Boolean(summary?.user.mustChangePassword)}
        onClose={() => setPasswordModalOpen(false)}
        onSuccess={() =>
          setSummary((prev) =>
            prev ? { ...prev, user: { ...prev.user, mustChangePassword: false } } : prev,
          )
        }
      />
    </div>
  );
}
