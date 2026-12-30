"use client";

import { QrCode, RefreshCw, WifiOff } from "lucide-react";
import Link from "next/link";

export default function OfflineFallbackPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--status-late-bg)] text-[var(--status-late)] flex items-center justify-center">
          <WifiOff className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-bold text-lg leading-tight">Anda sedang dalam Mode Offline</h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Koneksi internet tidak terdeteksi. Anda tetap dapat melakukan scan absensi QR menggunakan cache roster lokal di perangkat ini — data akan disimpan aman di IndexedDB dan dapat disinkronkan saat koneksi kembali aktif.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <Link
            href="/scan"
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold cursor-pointer active:scale-[0.97] transition-transform min-h-[44px]"
          >
            <QrCode className="w-4 h-4" />
            <span>Buka Scanner QR (Mode Offline)</span>
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[42px]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      </div>
    </div>
  );
}
