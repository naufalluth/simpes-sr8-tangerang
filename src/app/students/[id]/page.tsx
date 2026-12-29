"use client";

import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarCheck2,
  FileText,
  HeartPulse,
  Lock,
  Plus,
  Sparkles,
  User,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AddAchievementDrawer,
  AddDevelopmentNoteDrawer,
} from "@/components/student-profile/profile-entry-drawers";
import { ReportCardEditorDrawer } from "@/components/student-profile/report-card-editor-drawer";
import {
  AddHealthRecordDrawer,
  EditSchoolProfileDrawer,
  type HealthRecordItem,
} from "@/components/student-profile/uks-health-drawer";
import {
  canMutateRecordInSimpesCore,
  getSourceAppDisplayLabel,
  isReadOnlyExternalRecord,
} from "@/modules/student-profile/domain/single-writer-policy";

interface StudentProfileData {
  id: string;
  studentUniqueId: string;
  nisn: string | null;
  fullName: string;
  className: string;
  careGroupCode: string | null;
  status: string;
  homeroomTeacher?: string;
  careShiftTeam?: string;
  emergencyContact: string;
  attendanceRatePct: number;
  averageScore: string;
  attendanceLogs: Array<{
    id: string;
    date: string;
    sessionType: string;
    status: string;
    method: string;
    scannedAt: string;
  }>;
  achievements: Array<{
    id: string;
    title: string;
    category: string;
    level: string;
    achievedDate: string;
    sourceApp: string;
  }>;
  reportCard: {
    sourceApp: string;
    averageScore: string;
    scores: Array<{ subject: string; score: string; description: string | null }>;
  };
  developmentNotes: Array<{
    id: string;
    category: string;
    title: string;
    content: string;
    sourceApp: string;
    followUpStatus: string;
  }>;
}

export default function StudentProfile360Page() {
  const params = useParams<{ id: string }>();
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [achievementDrawerOpen, setAchievementDrawerOpen] = useState(false);
  const [noteDrawerOpen, setNoteDrawerOpen] = useState(false);
  const [healthDrawerOpen, setHealthDrawerOpen] = useState(false);
  const [schoolProfileDrawerOpen, setSchoolProfileDrawerOpen] = useState(false);
  const [reportCardDrawerOpen, setReportCardDrawerOpen] = useState(false);
  const [healthRecords, setHealthRecords] = useState<HealthRecordItem[]>([]);

  const handleCycleFollowUp = async (
    noteId: string,
    currentStatus: string,
    sourceApp: string,
  ) => {
    if (!canMutateRecordInSimpesCore(sourceApp)) {
      toast.error("Data dari aplikasi eksternal bersifat Read-Only (Single Writer).");
      return;
    }
    const nextStatus =
      currentStatus === "OPEN"
        ? "MONITORING"
        : currentStatus === "MONITORING"
          ? "RESOLVED"
          : "OPEN";

    const res = await fetch(
      `/api/v1/students/${params.id}/development-notes/${noteId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followUpStatus: nextStatus }),
      },
    );
    if (!res.ok) {
      toast.error("Gagal memperbarui status tindak lanjut.");
      return;
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            developmentNotes: prev.developmentNotes.map((n) =>
              n.id === noteId ? { ...n, followUpStatus: nextStatus } : n,
            ),
          }
        : prev,
    );
    toast.success(`Status tindak lanjut diubah menjadi ${nextStatus}.`);
  };

  const loadProfile = useCallback(async () => {
    const res = await fetch(`/api/v1/students/${params.id}`);
    if (res.status === 403) {
      setErrorMsg("Anda tidak memiliki otoritas untuk mengakses profil peserta didik ini.");
      return;
    }
    if (!res.ok) {
      setErrorMsg("Profil peserta didik tidak ditemukan.");
      return;
    }
    const data = (await res.json()) as { profile: StudentProfileData };
    setProfile(data.profile);
    const uksRes = await fetch(`/api/v1/students/${params.id}/health-records`);
    if (uksRes.ok) {
      const uksData = (await uksRes.json()) as { records: HealthRecordItem[] };
      setHealthRecords(uksData.records);
    }
  }, [params.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (errorMsg) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[var(--bg-canvas)] text-center">
        <p className="text-sm font-semibold text-[var(--status-absent)] mb-4">{errorMsg}</p>
        <Link
          href="/students"
          className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
        >
          Kembali ke Direktori Siswa
        </Link>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
        Memuat Profil 360°...
      </div>
    );
  }

  const initials = profile.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const circumference = 2 * Math.PI * 28;
  const dashOffset = circumference * (1 - profile.attendanceRatePct / 100);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-12">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2.5 px-4 lg:px-6 py-3 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/students"
            aria-label="Kembali ke Direktori"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-bold text-sm lg:text-base leading-tight truncate">
              Profil Peserta Didik 360°
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular truncate">
              {profile.studentUniqueId} • Kelas {profile.className}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSchoolProfileDrawerOpen(true)}
            className="px-3 py-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="hidden sm:inline">BPJS &amp; Minat</span>
          </button>
          <button
            type="button"
            onClick={() => setHealthDrawerOpen(true)}
            className="px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Catat UKS</span>
          </button>
        </div>
      </header>

      {/* Bento Box 12-Column Responsive Layout */}
      <main className="max-w-6xl mx-auto p-4 lg:p-6">
        <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4">
          {/* BENTO 1: Hero Identity & Key Metrics (7 cols) */}
          <section
            className="md:col-span-6 lg:col-span-7 rounded-3xl p-5 lg:p-6 text-white flex flex-col justify-between gap-5 shadow-sm"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 lg:w-20 lg:h-20 shrink-0">
                <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="4"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-2 rounded-full bg-white/20 flex items-center justify-center font-bold text-lg lg:text-xl">
                  {initials}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-bold text-lg lg:text-2xl leading-tight truncate">
                    {profile.fullName}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-semibold">
                    {profile.status}
                  </span>
                </div>
                <p className="text-xs lg:text-sm opacity-90 font-mono-tabular mt-1">
                  {profile.studentUniqueId} • Kelas {profile.className}
                  {profile.careGroupCode ? ` • Kelompok ${profile.careGroupCode}` : ""}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-4 border-t border-white/20">
              <div className="rounded-2xl bg-white/12 px-3 py-2.5 text-center">
                <div className="text-[11px] opacity-80">Kehadiran</div>
                <div className="font-bold font-mono-tabular text-base lg:text-lg">
                  {profile.attendanceRatePct}%
                </div>
              </div>
              <div className="rounded-2xl bg-white/12 px-3 py-2.5 text-center">
                <div className="text-[11px] opacity-80">Rata Rapor</div>
                <div className="font-bold font-mono-tabular text-base lg:text-lg">
                  {profile.averageScore}
                </div>
              </div>
              <div className="rounded-2xl bg-white/12 px-3 py-2.5 text-center">
                <div className="text-[11px] opacity-80">Prestasi</div>
                <div className="font-bold font-mono-tabular text-base lg:text-lg">
                  {profile.achievements.length}
                </div>
              </div>
              <div className="rounded-2xl bg-white/12 px-3 py-2.5 text-center">
                <div className="text-[11px] opacity-80">UKS</div>
                <div className="font-bold font-mono-tabular text-base lg:text-lg">
                  {healthRecords.length}
                </div>
              </div>
            </div>
          </section>

          {/* BENTO 2: Profil Umum & Pendamping (5 cols) */}
          <section className="md:col-span-6 lg:col-span-5 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                  <User className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-sm">Identitas &amp; Pendamping</h3>
              </div>
              <button
                type="button"
                onClick={() => setSchoolProfileDrawerOpen(true)}
                className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Edit BPJS &amp; Minat
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">ID Unik / NISN</div>
                <div className="font-semibold font-mono-tabular mt-0.5 truncate">
                  {profile.nisn ?? profile.studentUniqueId}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Wali Kelas</div>
                <div className="font-semibold mt-0.5 truncate">
                  {profile.homeroomTeacher ?? "Terpetakan di TA Aktif"}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Kelompok Asuh</div>
                <div className="font-semibold mt-0.5 truncate">
                  {profile.careShiftTeam ?? `Kelompok ${profile.careGroupCode ?? "-"}`}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Kontak Darurat</div>
                <div className="font-semibold mt-0.5 truncate">{profile.emergencyContact}</div>
              </div>
            </div>
          </section>

          {/* BENTO 3: Nilai Rapor Akademik (7 cols) */}
          <section className="md:col-span-6 lg:col-span-7 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-bold text-sm leading-tight">Nilai Rapor Akademik</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Sumber: {getSourceAppDisplayLabel(profile.reportCard.sourceApp)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="px-3 py-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] text-xs font-semibold font-mono-tabular">
                  Rata-rata: {profile.reportCard.averageScore}
                </div>
                {canMutateRecordInSimpesCore(profile.reportCard.sourceApp) ? (
                  <button
                    type="button"
                    onClick={() => setReportCardDrawerOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
                  >
                    <Plus className="w-3.5 h-3.5" /> Kelola Rapor
                  </button>
                ) : null}
              </div>
            </div>

            {isReadOnlyExternalRecord(profile.reportCard.sourceApp) ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] text-[11px] font-medium">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Dikelola oleh{" "}
                  <strong>{getSourceAppDisplayLabel(profile.reportCard.sourceApp)}</strong> (Single
                  Writer — ubah di aplikasi asal).
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {profile.reportCard.scores.map((row) => (
                <div
                  key={row.subject}
                  className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-xs truncate">{row.subject}</div>
                    {row.description ? (
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {row.description}
                      </div>
                    ) : null}
                  </div>
                  <strong className="font-mono-tabular text-base shrink-0">{row.score}</strong>
                </div>
              ))}
            </div>
          </section>

          {/* BENTO 4: Log Absensi Terbaru (5 cols) */}
          <section className="md:col-span-6 lg:col-span-5 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CalendarCheck2 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-bold text-sm leading-tight">Riwayat Absensi</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {profile.attendanceLogs.length} catatan terbaru
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)] text-[11px] font-bold font-mono-tabular">
                {profile.attendanceRatePct}%
              </span>
            </div>

            <div className="divide-y divide-[var(--border-default)] max-h-72 overflow-y-auto pr-1">
              {profile.attendanceLogs.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  Belum ada log absensi.
                </p>
              ) : (
                profile.attendanceLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-xs truncate">
                        {log.date} • {log.sessionType}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                        {log.scannedAt} • {log.method}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        log.status === "LATE"
                          ? "bg-[var(--status-late-bg)] text-[var(--status-late)]"
                          : "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* BENTO 5: Catatan Perkembangan & Rekomendasi BK (7 cols) */}
          <section className="md:col-span-6 lg:col-span-7 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-bold text-sm leading-tight">Catatan Perkembangan</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {profile.developmentNotes.length} catatan tercatat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNoteDrawerOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah
              </button>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] text-[11px] font-medium">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                Rekomendasi BK berasal dari <strong>MSGC Lokal</strong> (Read-Only). Data konseling
                rahasia tetap 100% di server lokal BK.
              </span>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {profile.developmentNotes.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  Belum ada catatan perkembangan.
                </p>
              ) : (
                profile.developmentNotes.map((note) => {
                  const mutable = canMutateRecordInSimpesCore(note.sourceApp);
                  return (
                    <div
                      key={note.id}
                      className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-semibold">
                            {!mutable ? <Lock className="w-3 h-3" /> : null}
                            {getSourceAppDisplayLabel(note.sourceApp)}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] font-mono-tabular">
                            {note.followUpStatus}
                          </span>
                        </div>
                        {mutable ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleCycleFollowUp(note.id, note.followUpStatus, note.sourceApp)
                            }
                            className="px-2.5 py-0.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[10px] font-semibold cursor-pointer active:scale-95"
                          >
                            Ubah Status
                          </button>
                        ) : null}
                      </div>
                      <div className="font-semibold text-xs">{note.title}</div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {note.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* BENTO 6: Stacked Prestasi & Kesehatan UKS (5 cols) */}
          <div className="md:col-span-6 lg:col-span-5 flex flex-col gap-4">
            {/* BENTO 6A: Prestasi */}
            <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-purple-500/12 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <Award className="w-4 h-4" />
                  </span>
                  <h3 className="font-bold text-sm">Prestasi</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAchievementDrawerOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer active:scale-95 transition-transform"
                >
                  <Plus className="w-3 h-3" /> Tambah
                </button>
              </div>

              {profile.achievements.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3 text-center">
                  Belum ada prestasi tercatat.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {profile.achievements.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-xs flex items-center gap-1 truncate">
                          <span className="truncate">{item.title}</span>
                          {isReadOnlyExternalRecord(item.sourceApp) ? (
                            <Lock className="w-3 h-3 text-[var(--status-info)] shrink-0" />
                          ) : null}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {item.category} • {item.achievedDate}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--status-info-bg)] text-[var(--status-info)] text-[10px] font-semibold shrink-0">
                        {item.level}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* BENTO 6B: Kesehatan Sekolah (UKS) */}
            <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <HeartPulse className="w-4 h-4" />
                  </span>
                  <h3 className="font-bold text-sm">Kesehatan (UKS)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setHealthDrawerOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer active:scale-95 transition-transform"
                >
                  <Plus className="w-3 h-3" /> Catat
                </button>
              </div>

              {healthRecords.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3 text-center">
                  Belum ada riwayat pemeriksaan UKS.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {healthRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold truncate">{rec.complaint}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-semibold shrink-0">
                          {rec.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                        {rec.recordedAt.slice(0, 10)}
                        {rec.temperatureC ? ` • ${rec.temperatureC}°C` : ""}
                        {rec.bloodPressure ? ` • ${rec.bloodPressure}` : ""}
                      </div>
                      {rec.treatment ? (
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                          {rec.treatment}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <AddAchievementDrawer
        studentId={profile.id}
        open={achievementDrawerOpen}
        onOpenChange={setAchievementDrawerOpen}
        onCreated={(item) =>
          setProfile((prev) =>
            prev ? { ...prev, achievements: [item, ...prev.achievements] } : prev,
          )
        }
      />

      <AddDevelopmentNoteDrawer
        studentId={profile.id}
        open={noteDrawerOpen}
        onOpenChange={setNoteDrawerOpen}
        onCreated={(item) =>
          setProfile((prev) =>
            prev ? { ...prev, developmentNotes: [item, ...prev.developmentNotes] } : prev,
          )
        }
      />

      <AddHealthRecordDrawer
        studentId={profile.id}
        open={healthDrawerOpen}
        onClose={() => setHealthDrawerOpen(false)}
        onCreated={(rec) => setHealthRecords((prev) => [rec, ...prev])}
      />

      <EditSchoolProfileDrawer
        studentId={profile.id}
        open={schoolProfileDrawerOpen}
        onClose={() => setSchoolProfileDrawerOpen(false)}
      />

      <ReportCardEditorDrawer
        studentId={profile.id}
        open={reportCardDrawerOpen}
        onClose={() => setReportCardDrawerOpen(false)}
        onSaved={loadProfile}
      />
    </div>
  );
}
