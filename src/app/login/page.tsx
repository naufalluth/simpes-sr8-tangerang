"use client";

import { Loader2, Lock, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAppTheme } from "@/components/providers/app-providers";
import { createSupabaseBrowserClient } from "@/modules/identity-access/infrastructure/supabase-browser-client";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useAppTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        // Generic error message to avoid leaking account existence (US-001)
        toast.error("Email atau kata sandi tidak valid, atau akun belum aktif.");
        return;
      }

      toast.success("Login berhasil. Memuat ruang kerja Anda...");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Konfigurasi Supabase belum diisi pada file .env.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-[var(--accent-fg)]"
              style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
            >
              SR8
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">SIMPES SR 8</h1>
              <p className="text-xs text-[var(--text-muted)]">Sekolah Rakyat 8 Kab. Tangerang</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti tema Light atau Dark"
            className="w-10 h-10 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-center cursor-pointer active:scale-95"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <div>
            <h2 className="font-bold text-lg">Masuk ke Platform</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Khusus staf resmi (Admin, Wali Asuh, Wali Kelas, Guru, BK &amp; Wakasek).
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-semibold text-[var(--text-muted)]">
              Email Sekolah
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nama@sr8tangerang.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-[var(--text-muted)]"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.97] transition-transform min-h-[44px] disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{submitting ? "Memverifikasi..." : "Masuk"}</span>
          </button>

          <div className="pt-2 border-t border-[var(--border-default)] flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--status-present)] shrink-0" />
            <span>Akses data dibatasi otomatis sesuai otoritas peran &amp; jadwal shift Anda.</span>
          </div>
        </form>
      </div>
    </div>
  );
}
