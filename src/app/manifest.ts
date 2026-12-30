import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SIMPES SR 8 Kabupaten Tangerang",
    short_name: "SIMPES SR 8",
    description:
      "Sistem Informasi Manajemen Peserta Didik & Absensi QR Offline-First untuk Sekolah Rakyat 8 Kabupaten Tangerang",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F6F7F9",
    theme_color: "#1E3A8A",
    orientation: "portrait",
    lang: "id",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
      },
    ],
    shortcuts: [
      {
        name: "Scan Absensi QR",
        short_name: "Scan QR",
        description: "Buka pemindai QR absensi siswa (mode offline-first)",
        url: "/scan",
      },
      {
        name: "Jadwal & Realisasi",
        short_name: "Jadwal",
        description: "Lihat matriks jadwal mengajar mingguan dan realisasi KBM",
        url: "/schedules",
      },
    ],
  };
}
