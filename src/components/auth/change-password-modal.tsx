"use client";

import { KeyRound, Loader2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

interface ChangePasswordModalProps {
  open: boolean;
  forced?: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ChangePasswordModal({
  open,
  forced = false,
  onClose,
  onSuccess,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setSaving(true);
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

      toast.success("Kata sandi berhasil diperbarui.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onSuccess?.();
      onClose();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ganti Kata Sandi"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-5 space-y-4 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-bold text-sm">
              {forced ? "Wajib Ganti Kata Sandi Awal" : "Ganti Kata Sandi"}
            </h2>
          </div>
          {!forced ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          {forced
            ? "Akun Anda menggunakan kata sandi sementara. Silakan buat kata sandi pribadi minimal 8 karakter untuk melanjutkan."
            : "Masukkan kata sandi saat ini dan kata sandi baru minimal 8 karakter."}
        </p>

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
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">
              Kata Sandi Baru (min. 8 karakter)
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

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>{saving ? "Menyimpan..." : "Simpan Kata Sandi Baru"}</span>
        </button>
      </form>
    </div>
  );
}
