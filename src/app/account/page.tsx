"use client";

import { ArrowLeft, KeyRound, Loader2, Save, UserCog } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

interface AccountData {
  id: string;
  email: string;
  fullName: string;
  nipOrCode: string;
  phone: string;
  roles: string[];
  mustChangePassword: boolean;
}

export default function AccountSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<string[]>([]);

  // Profile fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [nipOrCode, setNipOrCode] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const loadAccount = async () => {
      try {
        const res = await fetch("/api/v1/auth/account");
        if (!res.ok) {
          toast.error("Gagal memuat pengaturan akun.");
          return;
        }
        const data = (await res.json()) as { account: AccountData };
        setFullName(data.account.fullName);
        setEmail(data.account.email);
        setNipOrCode(data.account.nipOrCode);
        setPhone(data.account.phone);
        setRoles(data.account.roles);
      } finally {
        setLoading(false);
      }
    };
    loadAccount();
  }, []);

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/v1/auth/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, nipOrCode, phone }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        account?: AccountData;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal memperbarui profil akun.");
        return;
      }
      if (data.account) {
        setFullName(data.account.fullName);
        setEmail(data.account.email);
        setNipOrCode(data.account.nipOrCode);
        setPhone(data.account.phone);
      }
      toast.success("Pengaturan profil akun berhasil disimpan.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/v1/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal mengganti kata sandi.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Kata sandi berhasil diperbarui.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-12">
      <header className="sticky top-0 z-10 flex items-center gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-default)]">
        <Link
          href="/"
          aria-label="Kembali ke Dashboard"
          className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-bold text-sm lg:text-base leading-tight">Pengaturan Akun</h1>
          <p className="text-[11px] text-[var(--text-muted)]">
            Kelola profil petugas/guru dan keamanan kata sandi Anda
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 lg:p-6 space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)] inline-flex items-center justify-center gap-2 w-full">
            <Loader2 className="w-4 h-4 animate-spin" /> Memuat data akun...
          </div>
        ) : (
          <>
            {/* Card 1: Profile Settings */}
            <form
              onSubmit={handleSaveProfile}
              className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                    <UserCog className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="font-bold text-sm leading-tight">Profil Akun Petugas / Guru</h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Perbarui nama, email login, NIP/kode, dan nomor kontak.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {roles.map((r) => (
                    <span
                      key={r}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-semibold"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Nama Lengkap &amp; Gelar
                  </label>
                  <input
                    required
                    minLength={3}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Email Login
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    NIP / Kode Guru
                  </label>
                  <input
                    placeholder="Contoh: GRU-SR8-001"
                    value={nipOrCode}
                    onChange={(e) => setNipOrCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    No. HP / WhatsApp
                  </label>
                  <input
                    placeholder="Contoh: 0812-xxxx-xxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.98] disabled:opacity-60"
                >
                  {savingProfile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{savingProfile ? "Menyimpan..." : "Simpan Perubahan Profil"}</span>
                </button>
              </div>
            </form>

            {/* Card 2: Change Password */}
            <form
              onSubmit={handleChangePassword}
              className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-bold text-sm leading-tight">Keamanan &amp; Kata Sandi</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Gunakan minimal 8 karakter yang sulit ditebak.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Kata Sandi Saat Ini
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-muted)]">
                      Kata Sandi Baru
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-muted)]">
                      Ulangi Kata Sandi Baru
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.98] disabled:opacity-60"
                >
                  {savingPassword ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5" />
                  )}
                  <span>{savingPassword ? "Menyimpan..." : "Perbarui Kata Sandi"}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
