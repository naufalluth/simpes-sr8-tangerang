"use client";

import {
  ArrowLeft,
  CalendarClock,
  FileSpreadsheet,
  KeyRound,
  MapPin,
  RefreshCcw,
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
import { PermissionMatrixPanel } from "@/components/admin/permission-matrix-panel";
import { StaffAndAcademicPanel } from "@/components/admin/staff-and-academic-panel";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

type AdminTab = "csv" | "qr" | "shift" | "staff" | "matrix" | "settings" | "integrations" | "audit";

const SAMPLE_CSV = `full_name,gender,class_name,care_group_code,nisn,emergency_contact
Arif Budiman,L,VII-A,A-01,0119000201,0812-1111-2222
Putri Maharani,P,VII-B,A-02,0119000202,0813-3333-4444`;

export default function AdminPanelPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>("csv");
  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);

  // Tab 1: CSV Import
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvResult, setCsvResult] = useState<{
    importedCount: number;
    errors: Array<{ rowNumber: number; reason: string }>;
  } | null>(null);

  // Tab 2: QR Revoke
  const [revokeStudentId, setRevokeStudentId] = useState("");
  const [revokeReason, setRevokeReason] = useState("Kartu hilang di area asrama");

  // Tab 3: Substitute Shift
  const [subGroup, setSubGroup] = useState("11111111-1111-4111-a111-100000000001");
  const [subShift, setSubShift] = useState<"SHIFT_1" | "SHIFT_2" | "SHIFT_3">("SHIFT_2");
  const [subOriginal, setSubOriginal] = useState("22222222-2222-4222-a222-000000000001");
  const [subReplacement, setSubReplacement] = useState("22222222-2222-4222-a222-000000000002");
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));
  const [subReason, setSubReason] = useState("Wali Asuh utama izin sakit");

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
      const [stuRes, setRes] = await Promise.all([
        fetch("/api/v1/students"),
        fetch("/api/v1/admin/settings"),
      ]);
      if (stuRes.ok) {
        const d = (await stuRes.json()) as { students: StudentDirectoryItem[] };
        setStudents(d.students);
        if (d.students[0]) setRevokeStudentId(d.students[0].id);
      }
      if (setRes.ok) {
        const s = (await setRes.json()) as { settings: typeof settings };
        if (s.settings) setSettings(s.settings);
      }
    };
    hydrate();
  }, []);

  const handleImportCsv = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/students/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal memproses CSV.");
      setCsvResult({ importedCount: 0, errors: data.errors ?? [] });
      return;
    }
    setCsvResult({ importedCount: data.importedCount, errors: data.errors ?? [] });
    toast.success(`${data.importedCount} siswa berhasil diimpor beserta QR token 128-bit.`);
  };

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

  const handleCreateSubstitution = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/shifts/substitutions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        careGroupId: subGroup,
        shiftCode: subShift,
        originalUserId: subOriginal,
        substituteUserId: subReplacement,
        substitutionDate: subDate,
        reason: subReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Gagal menetapkan Wali Asuh pengganti.");
      return;
    }
    toast.success(`Wali Asuh pengganti ${subShift} pada ${subDate} berhasil ditetapkan.`);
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
  };

  const TABS: Array<{ id: AdminTab; label: string; icon: typeof Upload }> = [
    { id: "csv", label: "Impor CSV Siswa", icon: FileSpreadsheet },
    { id: "qr", label: "Revoke Kartu QR", icon: RefreshCcw },
    { id: "shift", label: "Substitute Shift", icon: CalendarClock },
    { id: "staff", label: "Staf & TA", icon: Users },
    { id: "matrix", label: "Matriks Izin", icon: SlidersHorizontal },
    { id: "settings", label: "Geofencing & Policy", icon: MapPin },
    { id: "integrations", label: "API Key Satelit", icon: KeyRound },
    { id: "audit", label: "Audit Log", icon: ScrollText },
  ];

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
            <h1 className="font-bold text-sm lg:text-base leading-tight">Panel Admin SR 8</h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              Impor CSV, Invalidasi Kartu QR, Shift Pengganti &amp; Geofencing
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
          <ShieldAlert className="w-3.5 h-3.5" /> Admin Guard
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

        {/* TAB 1: CSV IMPORT */}
        {activeTab === "csv" ? (
          <form
            onSubmit={handleImportCsv}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div>
              <h2 className="font-bold text-sm">Impor Massal Peserta Didik (CSV)</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Format header: <code className="font-mono-tabular">full_name,gender,class_name,care_group_code,nisn,emergency_contact</code>. Setiap baris valid otomatis menerima <code className="font-mono-tabular">student_unique_id</code> &amp; <code className="font-mono-tabular">qr_token</code> 128-bit.
              </p>
            </div>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
            >
              <Upload className="w-4 h-4" /> Validasi &amp; Impor CSV
            </button>
            {csvResult ? (
              <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-xs space-y-1">
                <div className="font-semibold text-[var(--status-present)]">
                  Berhasil diimpor: {csvResult.importedCount} siswa
                </div>
                {csvResult.errors.length > 0 ? (
                  <ul className="list-disc list-inside text-[var(--status-absent)]">
                    {csvResult.errors.map((err) => (
                      <li key={`${err.rowNumber}-${err.reason}`}>
                        Baris {err.rowNumber}: {err.reason}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </form>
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

        {/* TAB 3: SUBSTITUTE SHIFT */}
        {activeTab === "shift" ? (
          <form
            onSubmit={handleCreateSubstitution}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div>
              <h2 className="font-bold text-sm">Penugasan Wali Asuh Pengganti Sementara</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Memberikan akses <em>Read</em> &amp; <em>Write Session</em> sementara untuk 1 kelompok asuh dan 1 shift pada tanggal tertentu tanpa mengubah jadwal permanen.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Tanggal Penggantian</label>
                <input
                  type="date"
                  required
                  value={subDate}
                  onChange={(e) => setSubDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Shift</label>
                <select
                  value={subShift}
                  onChange={(e) => setSubShift(e.target.value as "SHIFT_1" | "SHIFT_2" | "SHIFT_3")}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                >
                  <option value="SHIFT_1">SHIFT_1 (Pagi)</option>
                  <option value="SHIFT_2">SHIFT_2 (Sore)</option>
                  <option value="SHIFT_3">SHIFT_3 (Malam)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">UUID Kelompok Asuh</label>
                <input
                  type="text"
                  required
                  value={subGroup}
                  onChange={(e) => setSubGroup(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Alasan</label>
                <input
                  type="text"
                  required
                  value={subReason}
                  onChange={(e) => setSubReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">UUID Wali Asuh Utama</label>
                <input
                  type="text"
                  required
                  value={subOriginal}
                  onChange={(e) => setSubOriginal(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">UUID Wali Asuh Pengganti</label>
                <input
                  type="text"
                  required
                  value={subReplacement}
                  onChange={(e) => setSubReplacement(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
            >
              <CalendarClock className="w-4 h-4" /> Tetapkan Substitute Shift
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
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px]"
            >
              <MapPin className="w-4 h-4" /> Simpan Pengaturan Sekolah
            </button>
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
              <div className="p-3.5 rounded-xl bg-[var(--status-late-bg)] text-[var(--status-late)] text-xs space-y-1">
                <div className="font-bold">Salin API Key sekarang (hanya tampil satu kali):</div>
                <div className="font-mono-tabular break-all bg-black/10 p-2 rounded-lg text-[var(--text-primary)]">
                  {issuedKey}
                </div>
              </div>
            ) : null}
          </form>
        ) : null}

        {/* TAB 6: AUDIT LOG */}
        {activeTab === "audit" ? <AuditLogPanel /> : null}

        {/* TAB 7: STAFF, STUDENT STATUS & ACADEMIC YEARS */}
        {activeTab === "staff" ? <StaffAndAcademicPanel students={students} /> : null}

        {/* TAB 8: DYNAMIC PERMISSION MATRIX */}
        {activeTab === "matrix" ? <PermissionMatrixPanel /> : null}
      </main>
    </div>
  );
}
