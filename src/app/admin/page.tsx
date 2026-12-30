"use client";

import {
  ArrowLeft,
  Ban,
  Copy,
  Crosshair,
  FileSpreadsheet,
  KeyRound,
  MapPin,
  RefreshCcw,
  School,
  ScrollText,
  ShieldAlert,
  SlidersHorizontal,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuditLogPanel } from "@/components/admin/audit-log-panel";
import { ClassroomsAndAssignmentsPanel } from "@/components/admin/classrooms-and-assignments-panel";
import { PermissionMatrixPanel } from "@/components/admin/permission-matrix-panel";
import { StaffAndAcademicPanel } from "@/components/admin/staff-and-academic-panel";
import { StudentOnboardingPanel } from "@/components/admin/student-onboarding-panel";
import type { RoleCrudCapabilities } from "@/modules/identity-access/domain/crud-policy";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

type AdminTab = "csv" | "classrooms" | "qr" | "staff" | "matrix" | "settings" | "integrations" | "audit";

export default function AdminPanelPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>("csv");
  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [capabilities, setCapabilities] = useState<RoleCrudCapabilities | undefined>(undefined);
  const [roles, setRoles] = useState<string[]>([]);

  // Tab 2: QR Revoke
  const [revokeStudentId, setRevokeStudentId] = useState("");
  const [revokeReason, setRevokeReason] = useState("Kartu hilang di lingkungan sekolah");

  // Tab 4: School Settings (Geofence + Sync Window)
  const [settings, setSettings] = useState({
    schoolName: "Sekolah Rakyat 8 Kabupaten Tangerang",
    geofenceLat: -6.1783,
    geofenceLng: 106.5303,
    geofenceRadiusMeters: 200,
    geofencePolicy: "SOFT_FLAG" as "SOFT_FLAG" | "STRICT_BLOCK",
    syncWindowHours: 24,
  });

  useEffect(() => {
    const hydrate = async () => {
      const meRes = await fetch("/api/v1/auth/me");
      let caps: RoleCrudCapabilities | undefined;
      if (meRes.ok) {
        const me = (await meRes.json()) as {
          authorization?: { roles?: string[] };
          capabilities?: RoleCrudCapabilities;
        };
        caps = me.capabilities;
        setCapabilities(caps);
        setRoles(me.authorization?.roles ?? []);
      }

      const stuRes = await fetch("/api/v1/students");
      if (stuRes.ok) {
        const d = (await stuRes.json()) as { students: StudentDirectoryItem[] };
        setStudents(d.students);
        if (d.students[0]) setRevokeStudentId(d.students[0].id);
      }

      if (!caps || caps.canManageStaff) {
        const setRes = await fetch("/api/v1/admin/settings");
        if (setRes.ok) {
          const s = (await setRes.json()) as { settings: typeof settings };
          if (s.settings) setSettings(s.settings);
        }
      }
    };
    hydrate();
  }, []);

  const handleRevokeQr = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/qr-cards/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: revokeStudentId, reason: revokeReason }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menerbitkan ulang kartu QR.");
      return;
    }
    toast.success(`Kartu lama dinonaktifkan. Kartu versi #${data.newCardVersion} aktif.`);
  };

  const handleCaptureCurrentGps = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Perangkat/browser ini tidak mendukung GPS Geolocation.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setSettings((prev) => ({
          ...prev,
          geofenceLat: lat,
          geofenceLng: lng,
        }));
        toast.success(
          `Titik GPS terekam: ${lat}, ${lng} (±${Math.round(pos.coords.accuracy)}m). Klik Simpan untuk menerapkan.`,
        );
      },
      () => {
        toast.error("Gagal mendapatkan izin atau sinyal GPS. Pastikan lokasi aktif.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menyimpan pengaturan sekolah.");
      return;
    }
    toast.success("Pengaturan Geofencing & Sync Window tersimpan.");
  };

  // Tab 5: Integration API Keys (MSGC, Kurikulum, Kesiswaan)
  const [intClient, setIntClient] = useState<"app-msgc-bk" | "app-kurikulum" | "app-kesiswaan">(
    "app-msgc-bk",
  );
  const [issuedKey, setIssuedKey] = useState<string | null>(null);
  const [apiKeysList, setApiKeysList] = useState<
    Array<{
      id: string;
      clientCode: string;
      clientName: string;
      keyPrefix: string;
      scopes: string[];
      expiresAtIso: string;
      revokedAtIso: string | null;
      lastUsedAtIso: string | null;
      createdAtIso: string;
    }>
  >([]);

  const loadApiKeys = async () => {
    const res = await fetch("/api/v1/admin/integrations/keys");
    if (res.ok) {
      const data = (await res.json()) as { keys: typeof apiKeysList };
      setApiKeysList(data.keys ?? []);
    }
  };

  useEffect(() => {
    if (activeTab === "integrations") {
      void loadApiKeys();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const DEFAULT_CLIENT_SCOPES: Record<typeof intClient, string[]> = {
    "app-msgc-bk": ["students:read", "attendance:read", "development_notes:write"],
    "app-kurikulum": ["students:read", "attendance:read", "report_cards:write"],
    "app-kesiswaan": ["students:read", "attendance:read", "achievements:write", "development_notes:write"],
  };

  const handleIssueApiKey = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/integrations/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientCode: intClient,
        scopes: DEFAULT_CLIENT_SCOPES[intClient],
        expiresInDays: 90,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menerbitkan API Key.");
      return;
    }
    setIssuedKey(data.rawKey);
    toast.success(`API Key untuk ${intClient} diterbitkan (berlaku 90 hari).`);
    await loadApiKeys();
  };

  const handleRevokeApiKey = async (id: string) => {
    const res = await fetch(`/api/v1/admin/integrations/keys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Gagal mencabut API Key.");
      return;
    }
    toast.success("API Key berhasil dicabut.");
    await loadApiKeys();
  };

  const handleCopyIssuedKey = async () => {
    if (!issuedKey) return;
    try {
      await navigator.clipboard.writeText(issuedKey);
      toast.success("API Key disalin ke clipboard.");
    } catch {
      toast.error("Gagal menyalin otomatis. Silakan blok & salin manual.");
    }
  };

  const ALL_TABS: Array<{ id: AdminTab; label: string; icon: typeof Upload; visible: boolean }> = [
    {
      id: "csv",
      label: capabilities?.canCreateStudent ? "Tambah & Impor Siswa" : "Data Siswa",
      icon: FileSpreadsheet,
      visible:
        !capabilities ||
        capabilities.canCreateStudent ||
        capabilities.canEditStudentFull ||
        capabilities.canEditHomeroomStudentBio,
    },
    {
      id: "classrooms",
      label: "Rombel & Guru",
      icon: School,
      visible: !capabilities || capabilities.canManageClassroomsAndSchedules,
    },
    { id: "qr", label: "Revoke Kartu QR", icon: RefreshCcw, visible: !capabilities || capabilities.canManageStaff },
    { id: "staff", label: "Staf & TA", icon: Users, visible: !capabilities || capabilities.canManageStaff },
    { id: "matrix", label: "Matriks Izin", icon: SlidersHorizontal, visible: !capabilities || capabilities.canManageStaff },
    { id: "settings", label: "Geofencing & Policy", icon: MapPin, visible: !capabilities || capabilities.canManageStaff },
    { id: "integrations", label: "API Key Satelit", icon: KeyRound, visible: !capabilities || capabilities.canManageStaff },
    { id: "audit", label: "Audit Log", icon: ScrollText, visible: !capabilities || capabilities.canManageStaff },
  ];

  const TABS = ALL_TABS.filter((t) => t.visible);

  useEffect(() => {
    if (TABS.length > 0 && !TABS.some((t) => t.id === activeTab)) {
      setActiveTab(TABS[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capabilities]);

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
              {capabilities?.canManageStaff ? "Panel Admin SR 8" : "Panel Manajemen SR 8"}
            </h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              {roles.length > 0 ? `Akses: ${roles.join(" • ")}` : "Manajemen Data & Operasional Sesuai Role"}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
          <ShieldAlert className="w-3.5 h-3.5" /> {capabilities?.canManageStaff ? "Admin Guard" : "Role Guard"}
        </span>
      </header>

      <main className="max-w-4xl mx-auto p-4 lg:p-6 space-y-4">
        <nav className="flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer active:scale-95 ${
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

        {/* TAB 1: CSV IMPORT & CRUD SISWA */}
        {activeTab === "csv" ? (
          <StudentOnboardingPanel
            capabilities={capabilities}
            onStudentsChanged={async () => {
              const stuRes = await fetch("/api/v1/students");
              if (stuRes.ok) {
                const d = (await stuRes.json()) as { students: StudentDirectoryItem[] };
                setStudents(d.students);
              }
            }}
          />
        ) : null}

        {/* TAB 2: REVOKE QR CARD */}
        {activeTab === "qr" ? (
          <form
            onSubmit={handleRevokeQr}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div>
              <h2 className="font-bold text-sm">Invalidasi &amp; Terbit Ulang Kartu QR Hilang</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Menonaktifkan <code className="font-mono-tabular">qr_token</code> lama secara instan dan menerbitkan token baru tanpa mengubah <code className="font-mono-tabular">student_unique_id</code>.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="revoke-stu" className="text-xs font-semibold text-[var(--text-muted)]">
                Pilih Peserta Didik
              </label>
              <select
                id="revoke-stu"
                value={revokeStudentId}
                onChange={(e) => setRevokeStudentId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.studentUniqueId} — {s.fullName} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="revoke-reason" className="text-xs font-semibold text-[var(--text-muted)]">
                Alasan Invalidasi
              </label>
              <input
                id="revoke-reason"
                type="text"
                required
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
            >
              <RefreshCcw className="w-4 h-4" /> Revoke &amp; Terbitkan Kartu Baru
            </button>
          </form>
        ) : null}

        {/* TAB 4: GEOFENCING & SYNC POLICY */}
        {activeTab === "settings" ? (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div>
              <h2 className="font-bold text-sm">Pengaturan Geofencing &amp; Sync Window (Singleton)</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Radius validasi area sekolah (100–300m) dan batas jam keterlambatan sinkronisasi sesi offline.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Latitude SR 8</label>
                <input
                  type="number"
                  step="any"
                  value={settings.geofenceLat}
                  onChange={(e) => setSettings({ ...settings, geofenceLat: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Longitude SR 8</label>
                <input
                  type="number"
                  step="any"
                  value={settings.geofenceLng}
                  onChange={(e) => setSettings({ ...settings, geofenceLng: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Radius Geofence (100–300m)</label>
                <input
                  type="number"
                  min={100}
                  max={300}
                  value={settings.geofenceRadiusMeters}
                  onChange={(e) =>
                    setSettings({ ...settings, geofenceRadiusMeters: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Kebijakan Geofence</label>
                <select
                  value={settings.geofencePolicy}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      geofencePolicy: e.target.value as "SOFT_FLAG" | "STRICT_BLOCK",
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                >
                  <option value="SOFT_FLAG">SOFT_FLAG (Tandai untuk review)</option>
                  <option value="STRICT_BLOCK">STRICT_BLOCK (Tolak di luar radius)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Sync Window (Jam)</label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={settings.syncWindowHours}
                  onChange={(e) =>
                    setSettings({ ...settings, syncWindowHours: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCaptureCurrentGps}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
              >
                <Crosshair className="w-4 h-4 text-[var(--accent)]" /> Gunakan Lokasi GPS Saya Sekarang
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
              >
                <MapPin className="w-4 h-4" /> Simpan Pengaturan Sekolah
              </button>
            </div>
          </form>
        ) : null}

        {/* TAB 5: INTEGRATION API KEYS */}
        {activeTab === "integrations" ? (
          <form
            onSubmit={handleIssueApiKey}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div>
              <h2 className="font-bold text-sm">Terbitkan Scoped API Key (MSGC, Kurikulum, Kesiswaan)</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Kunci disimpan dalam bentuk hash SHA-256, berlaku 90 hari, dibatasi 60 req/menit, dan tunduk pada aturan <em>Single Writer</em>.
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Pilih Aplikasi Satelit</label>
              <select
                value={intClient}
                onChange={(e) => {
                  setIntClient(e.target.value as typeof intClient);
                  setIssuedKey(null);
                }}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              >
                <option value="app-msgc-bk">MSGC — Aplikasi BK Lokal (Outbound HTTPS)</option>
                <option value="app-kurikulum">Aplikasi Wakasek Kurikulum (Nilai Rapor)</option>
                <option value="app-kesiswaan">Aplikasi Wakasek Kesiswaan (Prestasi &amp; Pembinaan)</option>
              </select>
            </div>
            <div className="text-xs text-[var(--text-muted)] bg-[var(--bg-subtle)] rounded-xl p-3">
              <strong>Scopes Otomatis:</strong>{" "}
              <code className="font-mono-tabular">{DEFAULT_CLIENT_SCOPES[intClient].join(", ")}</code>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
            >
              <KeyRound className="w-4 h-4" /> Terbitkan API Key Baru
            </button>
            {issuedKey ? (
              <div className="p-3.5 rounded-xl bg-[var(--status-late-bg)] text-[var(--status-late)] text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold">Salin API Key sekarang (hanya tampil satu kali):</div>
                  <button
                    type="button"
                    onClick={handleCopyIssuedKey}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] text-[11px] font-semibold cursor-pointer active:scale-95"
                  >
                    <Copy className="w-3 h-3" /> Salin Kunci
                  </button>
                </div>
                <div className="font-mono-tabular break-all bg-black/10 p-2 rounded-lg text-[var(--text-primary)]">
                  {issuedKey}
                </div>
              </div>
            ) : null}

            {/* Daftar Kunci API Integrasi */}
            <div className="pt-4 border-t border-[var(--border-default)] space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  Daftar Kunci API Integrasi ({apiKeysList.length})
                </h3>
                <button
                  type="button"
                  onClick={loadApiKeys}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Muat ulang
                </button>
              </div>
              {apiKeysList.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-2">
                  Belum ada API Key yang diterbitkan.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-default)]">
                  {apiKeysList.map((k) => {
                    const isRevoked = Boolean(k.revokedAtIso);
                    const isExpired = !isRevoked && new Date(k.expiresAtIso).getTime() < Date.now();
                    return (
                      <div key={k.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold">{k.clientCode}</span>
                            <code className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-default)]">
                              {k.keyPrefix}…
                            </code>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                isRevoked || isExpired
                                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                  : "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                              }`}
                            >
                              {isRevoked ? "Dicabut" : isExpired ? "Kadaluarsa" : "Aktif"}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Exp: {new Date(k.expiresAtIso).toLocaleDateString("id-ID")}
                            {k.lastUsedAtIso
                              ? ` • Terakhir dipakai: ${new Date(k.lastUsedAtIso).toLocaleString("id-ID")}`
                              : " • Belum pernah dipakai"}
                          </div>
                        </div>
                        {!isRevoked ? (
                          <button
                            type="button"
                            onClick={() => handleRevokeApiKey(k.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer active:scale-95"
                          >
                            <Ban className="w-3 h-3" /> Cabut
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </form>
        ) : null}

        {/* TAB 6: AUDIT LOG */}
        {activeTab === "audit" ? <AuditLogPanel /> : null}

        {/* TAB 7: STAFF, STUDENT STATUS & ACADEMIC YEARS */}
        {activeTab === "staff" ? <StaffAndAcademicPanel students={students} /> : null}

        {/* TAB 8: DYNAMIC PERMISSION MATRIX */}
        {activeTab === "matrix" ? <PermissionMatrixPanel /> : null}

        {/* TAB 9: CLASSROOMS, HOMEROOM & SUBJECT TEACHER ASSIGNMENTS */}
        {activeTab === "classrooms" ? (
          <ClassroomsAndAssignmentsPanel
            students={students}
            onChanged={async () => {
              const stuRes = await fetch("/api/v1/students");
              if (stuRes.ok) {
                const d = (await stuRes.json()) as { students: StudentDirectoryItem[] };
                setStudents(d.students);
              }
            }}
          />
        ) : null}
      </main>
    </div>
  );
}
