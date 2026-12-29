"use client";

import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarCheck2,
  FileText,
  HeartPulse,
  HelpCircle,
  Home,
  LogOut,
  Moon,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PwaGuideModal } from "@/components/parent/pwa-guide-modal";
import { ReportCardA4Modal } from "@/components/parent/report-card-a4-modal";
import { useAppTheme } from "@/components/providers/app-providers";
import { createSupabaseBrowserClient } from "@/modules/identity-access/infrastructure/supabase-browser-client";
import type { ParentSafeStudentProfile } from "@/modules/student-profile/domain/parent-profile-projection";

interface LinkedChild {
  id: string;
  studentUniqueId: string;
  nisn?: string | null;
  fullName: string;
  className: string;
}

type ParentView =
  | "beranda"
  | "kehadiran"
  | "rapor"
  | "kesehatan"
  | "ekskul"
  | "pembinaan"
  | "profil";

const HEALTH_STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  SEHAT: { label: "Sehat", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  RECOVERED: { label: "Sembuh / Sehat", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  MONITORING: { label: "Dalam Pantauan UKS", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  REFERRED: { label: "Dirujuk ke Faskes", tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
};

const ATTENDANCE_BADGE: Record<string, { label: string; tone: string }> = {
  PRESENT: { label: "Hadir", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  LATE: { label: "Terlambat", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  PERMITTED: { label: "Izin", tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  EXCUSED: { label: "Izin", tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  SICK: { label: "Sakit", tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
  ABSENT: { label: "Alpa", tone: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
};

export default function ParentPortalPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useAppTheme();
  const [childrenList, setChildrenList] = useState<LinkedChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [profile, setProfile] = useState<ParentSafeStudentProfile | null>(null);
  const [activeView, setActiveView] = useState<ParentView>("beranda");
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  // Sub-view filters & modals
  const [attendanceDateFilter, setAttendanceDateFilter] = useState("");
  const [selectedReportCardId, setSelectedReportCardId] = useState("");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [pwaGuideOpen, setPwaGuideOpen] = useState(false);

  const loadChildren = useCallback(async () => {
    const res = await fetch("/api/v1/parent/children");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { children: LinkedChild[] };
      setChildrenList(data.children);
      if (data.children[0]) {
        setSelectedChildId((prev) => prev || data.children[0].id);
      }
    }
  }, [router]);

  const loadChildProfile = useCallback(async (childId: string) => {
    if (!childId) return;
    setRefreshing(true);
    try {
      const res = await fetch(`/api/v1/parent/children/${childId}`);
      if (res.ok) {
        const data = (await res.json()) as { profile: ParentSafeStudentProfile };
        setProfile(data.profile);
        setSelectedReportCardId(data.profile.reportCards[0]?.id ?? "");
        setLastUpdated(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadChildren();
  }, [loadChildren]);

  useEffect(() => {
    if (selectedChildId) {
      loadChildProfile(selectedChildId);
    }
  }, [selectedChildId, loadChildProfile]);

  const handleLogout = async () => {
    await fetch("/api/v1/auth/parent-login", { method: "DELETE" }).catch(() => null);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if running in cookie-only or demo mode
    }
    toast.success("Anda telah keluar dari Portal Orang Tua.");
    router.push("/login");
    router.refresh();
  };

  const filteredAttendanceLogs = useMemo(() => {
    if (!profile) return [];
    if (!attendanceDateFilter) return profile.attendanceLogs;
    return profile.attendanceLogs.filter((log) => log.date === attendanceDateFilter);
  }, [profile, attendanceDateFilter]);

  const activeReportCard = useMemo(() => {
    if (!profile || profile.reportCards.length === 0) return null;
    return (
      profile.reportCards.find((rc) => rc.id === selectedReportCardId) ??
      profile.reportCards[0]
    );
  }, [profile, selectedReportCardId]);

  const initials = profile
    ? profile.fullName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "SR";

  const circumference = 2 * Math.PI * 26;
  const dashOffset = profile ? circumference * (1 - profile.attendanceRatePct / 100) : 0;

  const MENU_ITEMS: Array<{
    id: ParentView | "panduan";
    label: string;
    icon: typeof CalendarCheck2;
    colorClass: string;
    badge?: boolean;
  }> = [
    {
      id: "kehadiran",
      label: "Kehadiran",
      icon: CalendarCheck2,
      colorClass: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      id: "rapor",
      label: "Rapor A4",
      icon: BookOpen,
      colorClass: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
      badge: Boolean(profile?.reportCard),
    },
    {
      id: "kesehatan",
      label: "Kesehatan UKS",
      icon: HeartPulse,
      colorClass: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      id: "ekskul",
      label: "Ekskul & Prestasi",
      icon: Award,
      colorClass: "bg-purple-500/12 text-purple-600 dark:text-purple-400",
    },
    {
      id: "pembinaan",
      label: "Catatan Sekolah",
      icon: FileText,
      colorClass: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    },
    {
      id: "profil",
      label: "Profil Siswa",
      icon: User,
      colorClass: "bg-teal-500/12 text-teal-600 dark:text-teal-400",
    },
    {
      id: "panduan",
      label: "Panduan PWA",
      icon: HelpCircle,
      colorClass: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    },
  ];

  const healthMeta =
    HEALTH_STATUS_LABEL[profile?.healthSummary.latestStatus ?? "SEHAT"] ??
    HEALTH_STATUS_LABEL.SEHAT;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-24">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 px-4 py-3 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-[var(--accent-fg)] shrink-0"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-sm leading-tight truncate">
              {profile ? profile.fullName : "Portal Orang Tua SR 8"}
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular truncate">
              {profile
                ? `NISN ${profile.nisn ?? "-"} • Kelas ${profile.className}`
                : "Akses Read-Only Profil Sekolah Anak"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => selectedChildId && loadChildProfile(selectedChildId)}
            aria-label="Segarkan Data"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti tema"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 h-9 rounded-full bg-rose-600/12 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {childrenList.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {childrenList.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => {
                  setSelectedChildId(child.id);
                  setActiveView("beranda");
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                  selectedChildId === child.id
                    ? "bg-[var(--accent)] text-[var(--accent-fg)] border-transparent"
                    : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
                }`}
              >
                {child.fullName} ({child.className})
              </button>
            ))}
          </div>
        ) : null}

        {!profile ? (
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
            {childrenList.length === 0
              ? "Belum ada peserta didik yang tertaut ke akun Anda. Hubungi Admin SR 8."
              : "Memuat profil sekolah anak..."}
          </div>
        ) : activeView === "beranda" ? (
          <>
            {/* Student Hero Card */}
            <section
              className="rounded-2xl p-5 text-white shadow-sm"
              style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
            >
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 shrink-0">
                  <svg viewBox="0 0 60 60" className="w-16 h-16 -rotate-90">
                    <circle
                      cx="30"
                      cy="30"
                      r="26"
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="4"
                    />
                    <circle
                      cx="30"
                      cy="30"
                      r="26"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="4"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-2 rounded-full bg-white/20 flex items-center justify-center font-bold text-base">
                    {initials}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/20">
                      Siswa Aktif
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/25">
                      Kelas {profile.className}
                    </span>
                  </div>
                  <h2 className="font-bold text-lg leading-tight truncate">{profile.fullName}</h2>
                  <p className="text-[11px] opacity-90 font-mono-tabular mt-0.5">
                    NISN: {profile.nisn ?? "-"} • {profile.birthPlace ?? "Tangerang"}
                    {profile.birthDate ? `, ${profile.birthDate}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] opacity-85 mt-4 pt-3 border-t border-white/20">
                <span>Pembaruan: {lastUpdated || "Baru saja"}</span>
                <span className="truncate ml-2 font-medium">SR 8 Kab. Tangerang</span>
              </div>
            </section>

            {/* Quick-Launch Menu Layanan Sekolah */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Menu Layanan Sekolah
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">Akses cepat pantau anak</span>
              </div>

              <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                {MENU_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === "panduan") {
                          setPwaGuideOpen(true);
                        } else {
                          setActiveView(item.id);
                        }
                      }}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-[var(--bg-canvas)] cursor-pointer active:scale-[0.96] transition-transform"
                    >
                      <div
                        className={`relative w-12 h-12 rounded-2xl flex items-center justify-center ${item.colorClass}`}
                      >
                        <Icon className="w-5 h-5" />
                        {item.badge ? (
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[var(--bg-surface)] absolute -top-0.5 -right-0.5" />
                        ) : null}
                      </div>
                      <span className="text-[11px] font-medium text-center leading-tight">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4 Clickable KPI Summary Cards (2x2) */}
            <section className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveView("kehadiran")}
                className="text-left rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-1 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Kehadiran Sekolah
                </div>
                <div className="text-xl font-bold font-mono-tabular">
                  {profile.attendanceRatePct}%
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {profile.attendanceSummary.present} hadir dari {profile.attendanceSummary.total} sesi
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveView("kesehatan")}
                className="text-left rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-1 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Kondisi Kesehatan
                </div>
                <div className="text-base font-bold">{healthMeta.label}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {profile.healthSummary.totalRecords} riwayat UKS
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveView("ekskul")}
                className="text-left rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-1 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Ekskul &amp; Prestasi
                </div>
                <div className="text-base font-bold truncate">
                  {profile.achievements.length} Prestasi
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  {profile.interests.extracurriculars ?? "Belum ada ekskul tercatat"}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveView("rapor")}
                className="text-left rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-1 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Rapor Akademik
                </div>
                <div className="text-xl font-bold font-mono-tabular">
                  {profile.reportCard ? profile.reportCard.averageScore : "-"}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {profile.reportCard
                    ? `${profile.reportCard.semester} ${profile.reportCard.academicYearLabel}`
                    : "Belum difinalisasi"}
                </div>
              </button>
            </section>

            {/* Recent Attendance Feed */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Catatan Kehadiran Terbaru
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveView("kehadiran")}
                  className="text-[11px] font-semibold text-[var(--accent)] cursor-pointer"
                >
                  Lihat semua
                </button>
              </div>
              {profile.attendanceLogs.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada catatan kehadiran.</p>
              ) : (
                profile.attendanceLogs.slice(0, 3).map((log) => {
                  const badge = ATTENDANCE_BADGE[log.status] ?? ATTENDANCE_BADGE.PRESENT;
                  return (
                    <div
                      key={log.id}
                      className="flex items-center justify-between py-2 border-b last:border-b-0 border-[var(--border-default)] text-xs"
                    >
                      <div>
                        <div className="font-semibold">{log.sessionType}</div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                          {log.date} • {log.scannedAt}
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.tone}`}>
                        {badge.label}
                      </span>
                    </div>
                  );
                })
              )}
            </section>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] px-1">
              <ShieldCheck className="w-4 h-4 text-[var(--status-present)] shrink-0" />
              <span>
                Portal Orang Tua bersifat Read-Only. Catatan konseling &amp; internal sekolah tidak
                ditampilkan di halaman ini.
              </span>
            </div>
          </>
        ) : (
          /* Sub-view Container */
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveView("beranda")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </button>

            {activeView === "kehadiran" ? (
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-base">Kehadiran Sekolah</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Menampilkan {filteredAttendanceLogs.length} dari {profile.attendanceLogs.length} sesi
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={attendanceDateFilter}
                      onChange={(e) => setAttendanceDateFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                    />
                    {attendanceDateFilter ? (
                      <button
                        type="button"
                        onClick={() => setAttendanceDateFilter("")}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                      >
                        Tampilkan Semua
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* 4 Color-Coded Counters */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl p-2.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    <div className="text-lg font-bold font-mono-tabular">
                      {profile.attendanceSummary.present}
                    </div>
                    <div className="text-[11px] font-medium">Hadir</div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-sky-500/10 text-sky-700 dark:text-sky-300">
                    <div className="text-lg font-bold font-mono-tabular">
                      {profile.attendanceSummary.permitted}
                    </div>
                    <div className="text-[11px] font-medium">Izin</div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-rose-500/10 text-rose-700 dark:text-rose-300">
                    <div className="text-lg font-bold font-mono-tabular">
                      {profile.attendanceSummary.sick}
                    </div>
                    <div className="text-[11px] font-medium">Sakit</div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-slate-500/10 text-slate-700 dark:text-slate-300">
                    <div className="text-lg font-bold font-mono-tabular">
                      {profile.attendanceSummary.absent}
                    </div>
                    <div className="text-[11px] font-medium">Alpa</div>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-default)]">
                  {filteredAttendanceLogs.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      Tidak ada catatan kehadiran untuk filter ini.
                    </p>
                  ) : (
                    filteredAttendanceLogs.map((log) => {
                      const badge = ATTENDANCE_BADGE[log.status] ?? ATTENDANCE_BADGE.PRESENT;
                      return (
                        <div key={log.id} className="flex items-center justify-between py-2.5 text-xs">
                          <div>
                            <div className="font-semibold">{log.sessionType}</div>
                            <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                              {log.date} • {log.scannedAt}
                            </div>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.tone}`}>
                            {badge.label}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            ) : null}

            {activeView === "rapor" ? (
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-base">Rapor Akademik Final</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Hanya rapor yang telah difinalisasi Wali Kelas yang ditampilkan.
                    </p>
                  </div>
                  {activeReportCard ? (
                    <button
                      type="button"
                      onClick={() => setReportModalOpen(true)}
                      className="px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Pratinjau / PDF A4</span>
                    </button>
                  ) : null}
                </div>

                {profile.reportCards.length > 1 ? (
                  <select
                    value={selectedReportCardId}
                    onChange={(e) => setSelectedReportCardId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  >
                    {profile.reportCards.map((rc) => (
                      <option key={rc.id} value={rc.id}>
                        Tahun Ajaran {rc.academicYearLabel} — Semester {rc.semester}
                      </option>
                    ))}
                  </select>
                ) : null}

                {!activeReportCard ? (
                  <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                    Rapor akademik semester berjalan belum difinalisasi oleh sekolah.
                  </p>
                ) : (
                  <>
                    <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {activeReportCard.academicYearLabel} • Semester {activeReportCard.semester}
                        </div>
                        <div className="font-semibold text-xs mt-0.5">
                          {activeReportCard.promotionStatus ?? "Rapor Final Tersedia"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-[var(--text-muted)]">Rata-Rata</div>
                        <div className="text-xl font-bold font-mono-tabular text-[var(--accent)]">
                          {activeReportCard.averageScore}
                        </div>
                      </div>
                    </div>

                    {activeReportCard.homeroomNotes ? (
                      <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3 text-xs space-y-1">
                        <div className="font-semibold text-[var(--text-muted)]">
                          Catatan Wali Kelas ({profile.homeroomTeacherName ?? "Wali Kelas"})
                        </div>
                        <p className="leading-relaxed">{activeReportCard.homeroomNotes}</p>
                      </div>
                    ) : null}

                    <div className="divide-y divide-[var(--border-default)]">
                      {activeReportCard.scores.map((s) => (
                        <div key={s.subject} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                          <div>
                            <div className="font-semibold">{s.subject}</div>
                            {s.description ? (
                              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{s.description}</p>
                            ) : null}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-bold font-mono-tabular text-sm">{s.score}</span>
                            {s.gradeLetter ? (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[10px] font-semibold">
                                {s.gradeLetter}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            ) : null}

            {activeView === "kesehatan" ? (
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-base">Kesehatan Siswa (UKS)</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Riwayat pemeriksaan dan layanan UKS sekolah.
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${healthMeta.tone}`}>
                    {healthMeta.label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">No. BPJS Kesehatan</div>
                    <div className="font-semibold font-mono-tabular mt-0.5">
                      {profile.healthSummary.bpjsNumber ?? "Belum tercatat"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Faskes Terdaftar</div>
                    <div className="font-semibold mt-0.5">
                      {profile.healthSummary.faskesName ?? "Belum tercatat"}
                    </div>
                  </div>
                </div>

                {profile.healthSummary.records.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                    Tidak ada riwayat keluhan kesehatan di UKS.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {profile.healthSummary.records.map((rec) => {
                      const recMeta = HEALTH_STATUS_LABEL[rec.status] ?? HEALTH_STATUS_LABEL.MONITORING;
                      return (
                        <div
                          key={rec.id}
                          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold">{rec.complaint}</div>
                              <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                                {rec.recordedAt.slice(0, 10)}
                                {rec.durationNote ? ` • Lama: ${rec.durationNote}` : ""}
                              </div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${recMeta.tone}`}>
                              {recMeta.label}
                            </span>
                          </div>

                          {(rec.temperatureC || rec.bloodPressure || rec.heightCm || rec.weightKg) ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-mono-tabular pt-1">
                              {rec.temperatureC ? <span>Suhu: {rec.temperatureC}°C</span> : null}
                              {rec.bloodPressure ? <span>Tensi: {rec.bloodPressure}</span> : null}
                              {rec.heightCm ? <span>TB: {rec.heightCm} cm</span> : null}
                              {rec.weightKg ? <span>BB: {rec.weightKg} kg</span> : null}
                            </div>
                          ) : null}

                          {rec.treatment ? (
                            <div>
                              <span className="font-semibold text-[var(--text-muted)]">Penanganan: </span>
                              <span>{rec.treatment}</span>
                            </div>
                          ) : null}
                          {rec.medication ? (
                            <div>
                              <span className="font-semibold text-[var(--text-muted)]">Obat: </span>
                              <span>{rec.medication}</span>
                            </div>
                          ) : null}
                          {rec.followUp ? (
                            <div>
                              <span className="font-semibold text-[var(--text-muted)]">Tindak Lanjut: </span>
                              <span>{rec.followUp}</span>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : null}

            {activeView === "ekskul" ? (
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                  <h2 className="font-bold text-base">Ekskul, Minat Bakat &amp; Prestasi</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl p-3 bg-indigo-500/10 border border-indigo-500/20">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      Ekstrakurikuler
                    </div>
                    <div className="font-semibold mt-1">
                      {profile.interests.extracurriculars ?? "Belum tercatat"}
                    </div>
                  </div>
                  <div className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/20">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Hobi &amp; Minat
                    </div>
                    <div className="font-semibold mt-1">
                      {profile.interests.hobbies ?? "Belum tercatat"}
                    </div>
                  </div>
                  <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/20">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Cita-Cita
                    </div>
                    <div className="font-semibold mt-1">
                      {profile.interests.aspirations ?? "Belum tercatat"}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Prestasi Diraih ({profile.achievements.length})
                  </h3>
                  {profile.achievements.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">Belum ada prestasi tercatat.</p>
                  ) : (
                    profile.achievements.map((ac) => (
                      <div
                        key={ac.id}
                        className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold">{ac.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {ac.category} • Tingkat {ac.level} • {ac.achievedDate}
                          </div>
                        </div>
                        {ac.rankOrAward ? (
                          <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-semibold shrink-0">
                            {ac.rankOrAward}
                          </span>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </section>
            ) : null}

            {activeView === "pembinaan" ? (
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
                <div>
                  <h2 className="font-bold text-base">Catatan Perkembangan Sekolah</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Catatan pembinaan yang dibagikan pihak sekolah untuk orang tua.
                  </p>
                </div>

                {profile.publicNotes.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                    Belum ada catatan sekolah yang dibagikan untuk orang tua.
                  </p>
                ) : (
                  profile.publicNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{note.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[10px] font-semibold">
                          {note.category}
                        </span>
                      </div>
                      <p className="text-[var(--text-muted)] leading-relaxed">{note.content}</p>
                    </div>
                  ))
                )}
              </section>
            ) : null}

            {activeView === "profil" ? (
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4 text-xs">
                <h2 className="font-bold text-base">Profil Lengkap Siswa</h2>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Identitas Pribadi &amp; Sekolah
                  </div>
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-default)]">
                    <div className="flex justify-between p-2.5">
                      <span className="text-[var(--text-muted)]">Nama Lengkap</span>
                      <span className="font-semibold text-right">{profile.fullName}</span>
                    </div>
                    <div className="flex justify-between p-2.5">
                      <span className="text-[var(--text-muted)]">NISN / ID Unik</span>
                      <span className="font-mono-tabular font-semibold text-right">
                        {profile.nisn ?? "-"} / {profile.studentUniqueId}
                      </span>
                    </div>
                    <div className="flex justify-between p-2.5">
                      <span className="text-[var(--text-muted)]">Kelas &amp; Wali Kelas</span>
                      <span className="font-semibold text-right">
                        {profile.className}
                        {profile.homeroomTeacherName ? ` • ${profile.homeroomTeacherName}` : ""}
                      </span>
                    </div>
                    <div className="flex justify-between p-2.5">
                      <span className="text-[var(--text-muted)]">Tempat, Tanggal Lahir</span>
                      <span className="font-semibold text-right">
                        {profile.birthPlace ?? "-"}, {profile.birthDate ?? "-"}
                      </span>
                    </div>
                    <div className="flex justify-between p-2.5 gap-4">
                      <span className="text-[var(--text-muted)] shrink-0">Alamat</span>
                      <span className="font-semibold text-right">{profile.address ?? "-"}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Data Orang Tua / Wali
                  </div>
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-default)]">
                    <div className="flex justify-between p-2.5">
                      <span className="text-[var(--text-muted)]">Nama Wali</span>
                      <span className="font-semibold text-right">
                        {profile.guardianName ?? "-"}
                        {profile.guardianRelation ? ` (${profile.guardianRelation})` : ""}
                      </span>
                    </div>
                    <div className="flex justify-between p-2.5">
                      <span className="text-[var(--text-muted)]">Nomor Telepon Wali</span>
                      <span className="font-mono-tabular font-semibold text-right">
                        {profile.guardianPhone ?? "-"}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        )}
      </main>

      {/* Sticky Bottom Home Bar */}
      <nav
        aria-label="Navigasi Portal Orang Tua"
        className="fixed bottom-0 inset-x-0 z-20 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-default)] px-4 py-2 flex justify-center print:hidden"
      >
        <button
          type="button"
          onClick={() => setActiveView("beranda")}
          className={`flex flex-col items-center gap-0.5 px-6 py-1 rounded-xl text-xs font-semibold cursor-pointer ${
            activeView === "beranda" ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px]">Beranda</span>
        </button>
      </nav>

      {/* Printable A4/F4 Report Card Modal */}
      {profile && activeReportCard ? (
        <ReportCardA4Modal
          open={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          profile={profile}
          reportCard={activeReportCard}
        />
      ) : null}

      {/* PWA Install Guide Modal */}
      <PwaGuideModal open={pwaGuideOpen} onClose={() => setPwaGuideOpen(false)} />
    </div>
  );
}
