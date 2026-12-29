"use client";

import {
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  CloudUpload,
  Home,
  MapPin,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  Users,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { LogoutButton } from "@/components/auth/logout-button";
import { EarlyWarningWidget } from "@/components/dashboard/early-warning-widget";
import { type AccentPreset, useAppTheme } from "@/components/providers/app-providers";

const ACCENT_OPTIONS: Array<{ id: AccentPreset; label: string; hex: string }> = [
  { id: "navy", label: "Navy SR 8", hex: "#1E3A8A" },
  { id: "maroon", label: "Maroon Kemensos", hex: "#881337" },
  { id: "emerald", label: "Emerald Care", hex: "#047857" },
  { id: "indigo", label: "Indigo Modern", hex: "#4338CA" },
];

export default function HomePage() {
  const { theme, accent, setAccent, toggleTheme } = useAppTheme();

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 flex-col border-r border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-[var(--border-default)]">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-[var(--accent-fg)]"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            SR8
          </div>
          <div>
            <div className="font-bold text-sm leading-tight">SIMPES SR 8</div>
            <div className="text-xs text-[var(--text-muted)]">Kab. Tangerang</div>
          </div>
        </div>

        <nav className="flex flex-col gap-1 text-sm font-medium">
          <button
            type="button"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-semibold cursor-pointer active:scale-[0.97] transition-transform"
          >
            <Home className="w-4 h-4" /> Dashboard
          </button>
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
            href="/students"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <Users className="w-4 h-4" /> Peserta Didik
          </Link>
          <Link
            href="/analytics"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <BarChart3 className="w-4 h-4" /> Analitik Wakasek
          </Link>
          <Link
            href="/admin"
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform"
          >
            <ShieldCheck className="w-4 h-4" /> Panel Admin
          </Link>
        </nav>

        <div className="mt-auto pt-4 border-t border-[var(--border-default)] text-xs text-[var(--text-muted)]">
          <div className="font-semibold text-[var(--text-primary)]">Fase 1A — Core Pilot</div>
          <div>200 Siswa • 8 Kelas • 60 Wali Asuh</div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
          <div>
            <h1 className="font-bold text-base leading-tight">SIMPES SR 8 Kabupaten Tangerang</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Fondasi Fase 1A • Offline-First Batch Sync &amp; Core Data Hub
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 mr-1">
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
              onClick={toggleTheme}
              aria-label="Ganti tema Light atau Dark"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[38px]"
            >
              {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{theme === "light" ? "Dark (Shift 3)" : "Light"}</span>
            </button>
            <LogoutButton />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 pb-28 lg:pb-8 max-w-6xl w-full mx-auto space-y-4">
          {/* KPI Grid */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Skema Database</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">27 Tabel</div>
              <div className="text-[11px] text-[var(--status-present)] font-semibold mt-1 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> 5 Bounded Contexts
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Pola Wali Asuh</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">3 Shift</div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1">60 Wali Asuh • 1:8 Siswa</div>
            </div>
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Geofencing</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">100–300m</div>
              <div className="text-[11px] text-[var(--status-info)] font-semibold mt-1 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Soft Flag Default
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">API Integrasi</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">/api/v1</div>
              <div className="text-[11px] text-[var(--status-present)] font-semibold mt-1 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> MSGC • Kurikulum • Kesiswaan
              </div>
            </div>
          </section>

          {/* Early Warning Widget (BK / Wakasek Kesiswaan / Wali) */}
          <EarlyWarningWidget />

          {/* Status Scaffolding Card */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-bold text-sm mb-2">Fondasi Scaffolding Fase 1A Siap Dikembangkan</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-4">
              Seluruh fondasi arsitektur telah terpasang: 27 tabel Drizzle ORM teraudit, domain
              policies murni (<code className="font-mono-tabular">ScopeAuthorizer</code>,{" "}
              <code className="font-mono-tabular">GeofenceValidator</code>,{" "}
              <code className="font-mono-tabular">ClockSkewAdjuster</code>), IndexedDB{" "}
              <em>Data Minimization</em> (Dexie), serta endpoint batch sync{" "}
              <code className="font-mono-tabular">POST /api/v1/attendance/sessions/sync</code>.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/scan"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
              >
                <QrCode className="w-4 h-4" /> Buka Scanner QR (Offline PWA)
              </Link>
              <Link
                href="/attendance"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
              >
                <CalendarCheck2 className="w-4 h-4" /> Rekap &amp; Ekspor Absensi
              </Link>
              <Link
                href="/students"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
              >
                <Users className="w-4 h-4" /> Direktori &amp; Profil 360°
              </Link>
              <Link
                href="/analytics"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
              >
                <BarChart3 className="w-4 h-4" /> Analitik Wakasek
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
              >
                <ShieldCheck className="w-4 h-4" /> Panel Admin
              </Link>
              <button
                type="button"
                onClick={() => toast.success("Sonner toast aktif — Emil Kowalski motion ready!")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
              >
                <CloudUpload className="w-4 h-4" /> Uji Notifikasi Sonner
              </button>
            </div>
          </section>
        </main>
      </div>

      {/* Mobile Floating Capsule Dock */}
      <div className="lg:hidden fixed left-4 right-4 bottom-4 z-20 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full bg-[var(--dock-bg)] text-[var(--dock-fg)] shadow-xl border border-white/10 w-full max-w-[344px]">
          <button
            type="button"
            aria-label="Beranda"
            className="w-11 h-11 rounded-full bg-white text-[#111214] flex items-center justify-center cursor-pointer active:scale-95"
          >
            <Home className="w-4 h-4" />
          </button>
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
          <button
            type="button"
            aria-label="Ganti Tema"
            onClick={toggleTheme}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-95"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </nav>
      </div>
    </div>
  );
}
