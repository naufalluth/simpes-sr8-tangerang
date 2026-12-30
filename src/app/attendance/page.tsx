"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { QuickRecapPanel } from "@/components/attendance/quick-recap-panel";

interface AttendanceSessionItem {
  id: string;
  sessionDate: string;
  sessionType: string;
  shiftCode: string | null;
  conductorName: string;
  locationStatus: "VALID" | "OUT_OF_RANGE_FLAGGED" | "NO_GPS";
  distanceMeters: number | null;
  syncStatus: "SYNCED" | "PENDING_ADMIN_APPROVAL" | "VOIDED";
  presentCount: number;
  lateCount: number;
  absentCount: number;
}

type SessionFilter = "ALL" | "PENDING" | "OUT_OF_RANGE" | "VOIDED";

export default function AttendanceRecapPage() {
  const [pageTab, setPageTab] = useState<"recap" | "sessions">("recap");
  const [sessions, setSessions] = useState<AttendanceSessionItem[]>([]);
  const [filter, setFilter] = useState<SessionFilter>("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSessions = async () => {
      try {
        const res = await fetch("/api/v1/attendance/sessions");
        if (res.ok) {
          const data = (await res.json()) as { sessions: AttendanceSessionItem[] };
          setSessions(data.sessions);
        }
      } finally {
        setLoading(false);
      }
    };
    loadSessions();
  }, []);

  const totals = useMemo(() => {
    const active = sessions.filter((s) => s.syncStatus === "SYNCED");
    const present = active.reduce((acc, s) => acc + s.presentCount, 0);
    const late = active.reduce((acc, s) => acc + s.lateCount, 0);
    const absent = active.reduce((acc, s) => acc + s.absentCount, 0);
    const sum = Math.max(present + late + absent, 1);
    return {
      present,
      late,
      absent,
      presentPct: (present / sum) * 100,
      latePct: (late / sum) * 100,
      absentPct: (absent / sum) * 100,
    };
  }, [sessions]);

  const filtered = useMemo(
    () =>
      sessions.filter((s) => {
        if (filter === "PENDING") return s.syncStatus === "PENDING_ADMIN_APPROVAL";
        if (filter === "OUT_OF_RANGE") return s.locationStatus === "OUT_OF_RANGE_FLAGGED";
        if (filter === "VOIDED") return s.syncStatus === "VOIDED";
        return true;
      }),
    [sessions, filter],
  );

  const handleApprove = async (id: string) => {
    const res = await fetch(`/api/v1/attendance/sessions/${id}/approve`, { method: "POST" });
    if (!res.ok) {
      toast.error("Gagal menyetujui sesi (khusus Admin).");
      return;
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, syncStatus: "SYNCED" } : s)),
    );
    toast.success("Sesi disetujui dan masuk rekap resmi.");
  };

  const handleVoid = async (id: string) => {
    const reason = window.prompt("Masukkan alasan pembatalan (Void) sesi (minimal 5 karakter):");
    if (!reason || reason.trim().length < 5) {
      toast.warning("Pembatalan dibatalkan — alasan minimal 5 karakter.");
      return;
    }
    const res = await fetch(`/api/v1/attendance/sessions/${id}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    if (!res.ok) {
      toast.error("Gagal melakukan Void sesi (khusus Admin).");
      return;
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, syncStatus: "VOIDED" } : s)),
    );
    toast.success("Sesi ditandai VOIDED. Petugas dapat menyinkronkan sesi pengganti.");
  };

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
              Rekap &amp; Manajemen Sesi Absensi
            </h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              Audit Geofence, Antrean Persetujuan (&gt;24j), Void Sesi &amp; Ekspor CSV
            </p>
          </div>
        </div>

        <a
          href="/api/v1/attendance/export"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold active:scale-[0.97] min-h-[38px]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor CSV</span>
        </a>
      </header>

      <main className="max-w-5xl mx-auto p-4 lg:p-6 space-y-4">
        {/* Top-level 2-Tab Switcher */}
        <div className="print:hidden flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPageTab("recap")}
            className={`px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 transition-transform ${
              pageTab === "recap"
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
            }`}
          >
            Rekap Cepat Siswa (Harian–Tahunan)
          </button>
          <button
            type="button"
            onClick={() => setPageTab("sessions")}
            className={`px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 transition-transform ${
              pageTab === "sessions"
                ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
            }`}
          >
            Manajemen Sesi &amp; Geofence ({sessions.length})
          </button>
        </div>

        {pageTab === "recap" ? (
          <QuickRecapPanel />
        ) : (
          <>
            {/* Proportional Horizontal Stacked Bar (Conceptzilla / Skymetrics Style) */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <strong className="text-sm">Proporsi Kehadiran Sesi Aktif</strong>
            <span className="font-mono-tabular text-[var(--text-muted)]">
              {totals.present + totals.late + totals.absent} total catatan
            </span>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden bg-[var(--bg-subtle)] gap-0.5 mb-2.5">
            <div
              className="bg-[var(--status-present)] transition-all duration-300"
              style={{ width: `${totals.presentPct}%` }}
            />
            <div
              className="bg-[var(--status-late)] transition-all duration-300"
              style={{ width: `${totals.latePct}%` }}
            />
            <div
              className="bg-[var(--status-absent)] transition-all duration-300"
              style={{ width: `${totals.absentPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
            <span>
              Hadir: <strong className="text-[var(--status-present)] font-mono-tabular">{totals.present}</strong>
            </span>
            <span>
              Terlambat: <strong className="text-[var(--status-late)] font-mono-tabular">{totals.late}</strong>
            </span>
            <span>
              Alpha: <strong className="text-[var(--status-absent)] font-mono-tabular">{totals.absent}</strong>
            </span>
          </div>
        </section>

        {/* Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ["ALL", "Semua Sesi"],
              ["PENDING", "Menunggu Persetujuan (>24j)"],
              ["OUT_OF_RANGE", "Di Luar Geofence"],
              ["VOIDED", "Voided"],
            ] as Array<[SessionFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer active:scale-95 ${
                filter === key
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                  : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Sessions List */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)]">
          {loading ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">Memuat sesi...</div>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              Tidak ada sesi pada filter ini.
            </div>
          ) : (
            filtered.map((s) => (
              <div
                key={s.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-sm font-mono-tabular">{s.sessionDate}</strong>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                      {s.sessionType}
                      {s.shiftCode ? ` • ${s.shiftCode}` : ""}
                    </span>
                    {s.syncStatus === "PENDING_ADMIN_APPROVAL" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-late-bg)] text-[var(--status-late)] text-[11px] font-semibold">
                        <Clock className="w-3 h-3" /> Pending Approval
                      </span>
                    ) : s.syncStatus === "VOIDED" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-absent-bg)] text-[var(--status-absent)] text-[11px] font-semibold">
                        <Ban className="w-3 h-3" /> VOIDED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)] text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" /> SYNCED
                      </span>
                    )}
                    {s.locationStatus === "OUT_OF_RANGE_FLAGGED" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-late-bg)] text-[var(--status-late)] text-[11px] font-semibold">
                        <AlertTriangle className="w-3 h-3" /> {s.distanceMeters}m (Flagged)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] font-mono-tabular">
                        <MapPin className="w-3 h-3" /> {s.distanceMeters ?? "-"}m
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Petugas: <strong className="text-[var(--text-primary)]">{s.conductorName}</strong>{" "}
                    • Hadir <span className="font-mono-tabular">{s.presentCount}</span> • Terlambat{" "}
                    <span className="font-mono-tabular">{s.lateCount}</span> • Alpha{" "}
                    <span className="font-mono-tabular">{s.absentCount}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {s.syncStatus === "PENDING_ADMIN_APPROVAL" ? (
                    <button
                      type="button"
                      onClick={() => handleApprove(s.id)}
                      className="px-3 py-1.5 rounded-full bg-[var(--status-present)] text-white text-xs font-semibold cursor-pointer active:scale-95"
                    >
                      Setujui
                    </button>
                  ) : null}
                  {s.syncStatus !== "VOIDED" ? (
                    <button
                      type="button"
                      onClick={() => handleVoid(s.id)}
                      className="px-3 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold text-[var(--status-absent)] hover:bg-[var(--status-absent-bg)] cursor-pointer active:scale-95"
                    >
                      Void Sesi
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </section>
          </>
        )}
      </main>
    </div>
  );
}
