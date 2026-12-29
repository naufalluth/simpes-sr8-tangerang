"use client";

import { ArrowLeft, Award, BookOpen, CalendarCheck2, FileText, HeartPulse, Lock, Plus, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AddAchievementDrawer,
  AddDevelopmentNoteDrawer,
} from "@/components/student-profile/profile-entry-drawers";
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

type ProfileTab = "umum" | "absensi" | "prestasi" | "rapor" | "catatan" | "kesehatan";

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

const TABS: Array<{ id: ProfileTab; label: string; icon: typeof User }> = [
  { id: "umum", label: "Profil Umum", icon: User },
  { id: "absensi", label: "Absensi", icon: CalendarCheck2 },
  { id: "prestasi", label: "Prestasi", icon: Award },
  { id: "rapor", label: "Nilai Rapor", icon: BookOpen },
  { id: "catatan", label: "Perkembangan", icon: FileText },
  { id: "kesehatan", label: "Kesehatan (UKS)", icon: HeartPulse },
];

export default function StudentProfile360Page() {
  const params = useParams<{ id: string }>();
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("umum");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [achievementDrawerOpen, setAchievementDrawerOpen] = useState(false);
  const [noteDrawerOpen, setNoteDrawerOpen] = useState(false);
  const [healthDrawerOpen, setHealthDrawerOpen] = useState(false);
  const [schoolProfileDrawerOpen, setSchoolProfileDrawerOpen] = useState(false);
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

  useEffect(() => {
    const loadProfile = async () => {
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
    };
    loadProfile();
  }, [params.id]);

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
      <header className="sticky top-0 z-10 flex items-center gap-2.5 px-4 lg:px-6 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <Link
          href="/students"
          aria-label="Kembali ke Direktori"
          className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center active:scale-95"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="font-bold text-sm lg:text-base leading-tight">Profil Peserta Didik 360°</h1>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            {profile.studentUniqueId}
          </p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 lg:p-6 space-y-4">
        {/* Growly-style Gradient Hero Profile Card */}
        <section
          className="rounded-2xl p-5 text-white"
          style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
        >
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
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
              <div className="absolute inset-2 rounded-full bg-white/20 flex items-center justify-center font-bold text-lg">
                {initials}
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-lg leading-tight">{profile.fullName}</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-semibold">
                  {profile.status}
                </span>
              </div>
              <p className="text-xs opacity-90 font-mono-tabular mt-1">
                {profile.studentUniqueId} • Kelas {profile.className}
                {profile.careGroupCode ? ` • Kelompok ${profile.careGroupCode}` : ""}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/20 text-center">
            <div>
              <div className="text-[11px] opacity-80">Kehadiran</div>
              <div className="font-bold font-mono-tabular text-base">
                {profile.attendanceRatePct}%
              </div>
            </div>
            <div>
              <div className="text-[11px] opacity-80">Prestasi</div>
              <div className="font-bold font-mono-tabular text-base">
                {profile.achievements.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] opacity-80">Rata Rapor</div>
              <div className="font-bold font-mono-tabular text-base">{profile.averageScore}</div>
            </div>
          </div>
        </section>

        {/* 5 Horizontal Pill Tabs */}
        <nav className="flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer active:scale-95 transition-transform ${
                  active
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                    : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Tab Body */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
          {activeTab === "umum" ? (
            <div className="grid gap-3 text-sm">
              <div>
                <div className="text-xs text-[var(--text-muted)]">ID Unik / NISN</div>
                <div className="font-semibold font-mono-tabular">
                  {profile.studentUniqueId} / {profile.nisn ?? "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Wali Kelas</div>
                <div className="font-semibold">{profile.homeroomTeacher ?? "Terpetakan di Tahun Ajaran Aktif"}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Wali Asuh (3 Shift)</div>
                <div className="font-medium">{profile.careShiftTeam ?? `Kelompok ${profile.careGroupCode ?? "-"}`}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Kontak Darurat Orang Tua</div>
                <div className="font-medium">{profile.emergencyContact}</div>
              </div>
            </div>
          ) : null}

          {activeTab === "absensi" ? (
            <div className="divide-y divide-[var(--border-default)]">
              {profile.attendanceLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">
                      {log.date} • {log.sessionType}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-tabular">
                      {log.scannedAt} • {log.method}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      log.status === "LATE"
                        ? "bg-[var(--status-late-bg)] text-[var(--status-late)]"
                        : "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "prestasi" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm">Daftar Prestasi</strong>
                <button
                  type="button"
                  onClick={() => setAchievementDrawerOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Prestasi
                </button>
              </div>
              {profile.achievements.some((a) => isReadOnlyExternalRecord(a.sourceApp)) ? (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] text-xs font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Sebagian data prestasi disinkronkan dari aplikasi eksternal (Read-Only).</span>
                </div>
              ) : null}
              <div className="divide-y divide-[var(--border-default)]">
                {profile.achievements.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-1.5">
                        {item.title}
                        {isReadOnlyExternalRecord(item.sourceApp) ? (
                          <Lock className="w-3 h-3 text-[var(--status-info)]" />
                        ) : null}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {item.category} • {item.achievedDate} • Sumber:{" "}
                        {getSourceAppDisplayLabel(item.sourceApp)}
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-info-bg)] text-[var(--status-info)] text-[11px] font-semibold">
                      {item.level}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {activeTab === "rapor" ? (
            <div className="space-y-3">
              {isReadOnlyExternalRecord(profile.reportCard.sourceApp) ? (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] text-xs font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Nilai dikelola oleh{" "}
                    <strong>{getSourceAppDisplayLabel(profile.reportCard.sourceApp)}</strong> (Single
                    Writer — ubah di aplikasi asal).
                  </span>
                </div>
              ) : null}
              <div className="divide-y divide-[var(--border-default)]">
                {profile.reportCard.scores.map((row) => (
                  <div key={row.subject} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">{row.subject}</div>
                      <div className="text-xs text-[var(--text-muted)]">{row.description}</div>
                    </div>
                    <strong className="font-mono-tabular text-base">{row.score}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {activeTab === "catatan" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm">Catatan Perkembangan</strong>
                <button
                  type="button"
                  onClick={() => setNoteDrawerOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Catatan
                </button>
              </div>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] text-xs font-medium">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Rekomendasi BK berasal dari <strong>MSGC Lokal</strong> (Read-Only). Data
                  konseling rahasia tetap aman 100% di server lokal BK.
                </span>
              </div>
              <div className="divide-y divide-[var(--border-default)]">
                {profile.developmentNotes.map((note) => {
                  const mutable = canMutateRecordInSimpesCore(note.sourceApp);
                  return (
                    <div key={note.id} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                            {!mutable ? <Lock className="w-3 h-3" /> : null}
                            {getSourceAppDisplayLabel(note.sourceApp)}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                            {note.followUpStatus}
                          </span>
                        </div>
                        {mutable ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleCycleFollowUp(note.id, note.followUpStatus, note.sourceApp)
                            }
                            className="px-2.5 py-1 rounded-full border border-[var(--border-default)] text-[11px] font-semibold hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-95"
                          >
                            Ubah Status
                          </button>
                        ) : null}
                      </div>
                      <div className="font-semibold text-sm">{note.title}</div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {note.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {activeTab === "kesehatan" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm">Catatan Kesehatan Sekolah (UKS)</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Riwayat pemeriksaan UKS &amp; metadata BPJS/minat bakat yang juga tampil di Portal Orang Tua.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSchoolProfileDrawerOpen(true)}
                    className="px-3 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Edit BPJS &amp; Minat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHealthDrawerOpen(true)}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Catat UKS</span>
                  </button>
                </div>
              </div>

              {healthRecords.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                  Belum ada riwayat pemeriksaan UKS untuk peserta didik ini.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-default)]">
                  {healthRecords.map((rec) => (
                    <div key={rec.id} className="py-3 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{rec.complaint}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                          {rec.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                        {rec.recordedAt.slice(0, 10)}
                        {rec.temperatureC ? ` • Suhu ${rec.temperatureC}°C` : ""}
                        {rec.bloodPressure ? ` • Tensi ${rec.bloodPressure}` : ""}
                      </div>
                      {rec.treatment ? (
                        <p className="text-[var(--text-muted)]">Penanganan: {rec.treatment}</p>
                      ) : null}
                      {rec.medication ? (
                        <p className="text-[var(--text-muted)]">Obat: {rec.medication}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </section>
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
    </div>
  );
}
