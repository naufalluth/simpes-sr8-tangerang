"use client";

import { Download, Monitor, Smartphone, X } from "lucide-react";

interface PwaGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function PwaGuideModal({ open, onClose }: PwaGuideModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Pemasangan Aplikasi PWA"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-bold text-sm">Panduan Pasang Aplikasi (PWA)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Pasang Portal Orang Tua SIMPES SR 8 ke layar utama HP Anda agar bisa dibuka seperti
          aplikasi native tanpa perlu mengetik alamat web berulang kali.
        </p>

        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Android (Google Chrome)</span>
            </div>
            <ol className="list-decimal list-inside text-[var(--text-muted)] space-y-0.5">
              <li>Ketuk ikon titik tiga (⋮) di pojok kanan atas Chrome.</li>
              <li>Pilih <strong>Tambahkan ke layar utama / Install App</strong>.</li>
              <li>Ketuk <strong>Instal</strong> untuk menampilkan ikon SIMPES SR 8.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>iPhone / iPad (Safari)</span>
            </div>
            <ol className="list-decimal list-inside text-[var(--text-muted)] space-y-0.5">
              <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bagian bawah Safari.</li>
              <li>Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama</strong>.</li>
              <li>Ketuk <strong>Tambah</strong> di pojok kanan atas.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Laptop / Desktop (Chrome / Edge)</span>
            </div>
            <p className="text-[var(--text-muted)]">
              Klik ikon <strong>Install</strong> di sisi kanan bilah alamat browser, lalu klik{" "}
              <strong>Instal</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
}
