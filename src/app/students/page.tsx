"use client";

import { ArrowLeft, ChevronRight, Printer, Search, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

export default function StudentsDirectoryPage() {
  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const res = await fetch("/api/v1/students");
        if (res.ok) {
          const data = (await res.json()) as { students: StudentDirectoryItem[] };
          setStudents(data.students);
        }
      } finally {
        setLoading(false);
      }
    };
    loadStudents();
  }, []);

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students],
  );

  const filtered = useMemo(
    () =>
      students.filter((s) => {
        const q = query.trim().toLowerCase();
        const matchQ =
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentUniqueId.toLowerCase().includes(q);
        const matchCls = !classFilter || s.className === classFilter;
        return matchQ && matchCls;
      }),
    [students, query, classFilter],
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-bold text-sm lg:text-base leading-tight">
              Direktori Peserta Didik
            </h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              Terbatas sesuai otoritas peran Anda
            </p>
          </div>
        </div>

        <Link
          href="/students/print-cards"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold active:scale-[0.97] transition-transform min-h-[38px]"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Cetak Kartu QR</span>
        </Link>
      </header>

      <main className="max-w-5xl mx-auto p-4 lg:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Cari nama siswa atau ID Unik (SR8-2026-...)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <select
            aria-label="Filter Kelas"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-4 py-2.5 text-sm rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          >
            <option value="">Semua Kelas</option>
            {classOptions.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Users className="w-4 h-4 text-[var(--accent)]" />
              {loading ? "Memuat..." : `${filtered.length} Peserta Didik`}
            </span>
            <span>Klik siswa untuk buka Profil 360°</span>
          </div>

          <div className="divide-y divide-[var(--border-default)]">
            {filtered.map((student) => {
              const initials = student.fullName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              return (
                <Link
                  key={student.id}
                  href={`/students/${student.id}`}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center font-bold text-xs shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{student.fullName}</div>
                      <div className="text-xs text-[var(--text-muted)] font-mono-tabular">
                        {student.studentUniqueId} • {student.className}
                        {student.careGroupCode ? ` • ${student.careGroupCode}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)] text-[11px] font-semibold font-mono-tabular">
                      {student.attendanceRatePct}%
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
