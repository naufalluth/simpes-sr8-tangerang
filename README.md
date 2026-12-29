# SIMPES SR 8 Kabupaten Tangerang

**Sistem Informasi Manajemen Peserta Didik & Sekolah** untuk **Sekolah Rakyat 8 Kabupaten Tangerang**.

Platform ini dirancang sebagai pusat pengelolaan data peserta didik secara aman dan terpadu, dimulai dari sistem **absensi berbasis Barcode dengan ID Unik**, **kontrol akses berbasis peran dan lingkup otoritas data (*RBAC + Data Scoping*)** yang dikelola Admin, hingga **profil lengkap peserta didik (*Student 360° Profile*)**.

## Fitur Utama yang Direncanakan
- **Identitas Unik & Kartu Barcode**: Generasi ID Unik permanen per siswa, pembuatan barcode, dan cetak kartu absensi.
- **Absensi Berbasis Barcode**: Pemindaian cepat via scanner USB/Bluetooth maupun kamera HP untuk absensi harian, mata pelajaran, dan pengasuhan/asrama.
- **Otoritas Akses Terbatas & Dinamis**: Pengaturan hak akses dan lingkup siswa oleh Admin untuk peran **Wali Asuh**, **Wali Kelas**, **Guru Mapel**, **Guru BK**, **Wakasek Kurikulum**, dan **Wakasek Kesiswaan**.
- **Profil Lengkap Peserta Didik**:
  - Profil Umum Siswa
  - Riwayat Absensi
  - Prestasi
  - Nilai Rapor
  - Catatan Perkembangan Siswa (dengan tingkat kerahasiaan khusus untuk BK)

## Struktur Dokumentasi

| Dokumen | Deskripsi |
| :--- | :--- |
| [docs/PRD.md](docs/PRD.md) | Product Requirements Document v1.1 (visi, skala SR 8, aktor & 3 shift Wali Asuh, matriks otoritas, offline batch sync, geofencing, roadmap termasuk Portal Orang Tua). |
| [docs/USER_STORIES.md](docs/USER_STORIES.md) | Daftar lengkap 7 Epic, 36 User Stories, prioritas MoSCoW, Acceptance Criteria (Given/When/Then), dan pemetaan fase rilis. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Desain teknis *Offline-First Session Batch Sync*, Geofencing, rekomendasi tech stack serverless gratisan, dan estimasi beban free tier. |

## Status Proyek
Saat ini proyek berada pada tahap **Perencanaan & Spesifikasi Produk (v1.0 Draft)**. Langkah berikutnya setelah review PRD dan User Stories adalah menentukan arsitektur teknis (*tech stack*), skema basis data, dan mulai implementasi **Fase 1 (MVP)**.
