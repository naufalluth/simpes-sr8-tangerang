"use client";

import { ArrowLeft, Award, BarChart3, BookOpen, Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface ClassroomMetric {
  className: string;
  studentCount: number;
  presentPct: number;
  latePct: number;
  absentPct: number;
  finalizedReports: number;
}

interface AchievementMetric {
  level: string;
  count: number;
}

export default function LeadershipAnalyticsPage() {
  const [classMetrics, setClassMetrics] = useState<ClassroomMetric[]>([]);
  const [achievementMetrics, setAchievementMetrics] = useState<AchievementMetric[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/v1/analytics/leadership");
        if (res.ok) {
          const data = (await res.json()) as {
            classroomAttendance: ClassroomMetric[];
            achievementsByLevel: AchievementMetric[];
          };
          setClassMetrics(data.classroomAttendance);
          setAchievementMetrics(data.achievementsByLevel);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const totalStudents = classMetrics.reduce((a, c) => a + c.studentCount, 0);
  const totalFinalReports = classMetrics.reduce((a, c) => a + c.finalizedReports, 0);
  const avgPresence =
    classMetrics.length > 0
      ? Math.round(classMetrics.reduce((a, c) => a + c.presentPct, 0) / classMetrics.length)
      : 0;
  const totalAchievements = achievementMetrics.reduce((a, c) => a + c.count, 0);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-12">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-bold text-sm lg:text-base leading-tight">
              Analitik Wakasek Kurikulum &amp; Kesiswaan
            </h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              Perbandingan Kehadiran 8 Kelas, Progres Rapor &amp; Rekap Prestasi Sekolah
            </p>
          </div>
        </div>

        <a
          href="/api/v1/attendance/export"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold active:scale-[0.97] min-h-[38px]"
        >
          <Download className="w-3.5 h-3.5" /> Ekspor CSV
        </a>
      </header>

      <main className="max-w-6xl mx-auto p-4 lg:p-6 space-y-5">
        {/* Top KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Total Peserta Didik</div>
            <div className="text-2xl font-bold font-mono-tabular mt-1">{totalStudents}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Rata-Rata Kehadiran</div>
            <div className="text-2xl font-bold font-mono-tabular mt-1 text-[var(--status-present)]">
              {avgPresence}%
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Progres Rapor Final</div>
            <div className="text-2xl font-bold font-mono-tabular mt-1 text-[var(--accent)]">
              {totalFinalReports}/{totalStudents}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Total Prestasi Tercatat</div>
            <div className="text-2xl font-bold font-mono-tabular mt-1">{totalAchievements}</div>
          </div>
        </section>

        {/* Per-Classroom Attendance & Report Card Progress */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="font-bold text-sm">Perbandingan Kehadiran &amp; Progres Rapor Lintas Kelas</h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">Hadir / Terlambat / Alpha</span>
          </div>

          {loading ? (
            <div className="text-xs text-[var(--text-muted)]">Memuat analitik kelas...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classMetrics.map((cls) => (
                <div
                  key={cls.className}
                  className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <strong className="text-sm">Kelas {cls.className}</strong>
                    <span className="font-mono-tabular text-[var(--text-muted)]">
                      Rapor Final: <strong>{cls.finalizedReports}/{cls.studentCount}</strong>
                    </span>
                  </div>
                  <div className="flex h-2.5 rounded-full overflow-hidden bg-[var(--bg-subtle)] gap-0.5">
                    <div className="bg-[var(--status-present)]" style={{ width: `${cls.presentPct}%` }} />
                    <div className="bg-[var(--status-late)]" style={{ width: `${cls.latePct}%` }} />
                    <div className="bg-[var(--status-absent)]" style={{ width: `${cls.absentPct}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    <span className="text-[var(--status-present)]">Hadir {cls.presentPct}%</span>
                    <span className="text-[var(--status-late)]">Terlambat {cls.latePct}%</span>
                    <span className="text-[var(--status-absent)]">Alpha {cls.absentPct}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Achievements Distribution (Wakasek Kesiswaan) */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-bold text-sm">Distribusi Prestasi per Tingkat (Wakasek Kesiswaan)</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {achievementMetrics.map((item) => (
              <div
                key={item.level}
                className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] text-center"
              >
                <div className="text-[11px] text-[var(--text-muted)] font-semibold">{item.level}</div>
                <div className="text-xl font-bold font-mono-tabular mt-1">{item.count}</div>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] pt-1">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Data mencakup input langsung SIMPES Core serta sinkronisasi API Aplikasi Kurikulum &amp; Kesiswaan.</span>
          </div>
        </section>
      </main>
    </div>
  );
}
