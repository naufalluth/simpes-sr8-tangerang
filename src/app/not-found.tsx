import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)] text-center">
      <div className="font-mono-tabular text-4xl font-bold text-[var(--accent)] mb-2">404</div>
      <h1 className="font-bold text-lg mb-1">Halaman Tidak Ditemukan</h1>
      <p className="text-sm text-[var(--text-muted)] mb-5">
        Halaman yang Anda cari tidak tersedia atau Anda tidak memiliki akses.
      </p>
      <Link
        href="/"
        className="px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}
