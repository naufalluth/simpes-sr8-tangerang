import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SIMPES SR 8 Kabupaten Tangerang",
    short_name: "SIMPES SR 8",
    description:
      "Sistem Informasi Manajemen Peserta Didik & Absensi QR Offline-First untuk Sekolah Rakyat 8 Kabupaten Tangerang",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F7F9",
    theme_color: "#1E3A8A",
    orientation: "portrait",
    lang: "id",
  };
}
