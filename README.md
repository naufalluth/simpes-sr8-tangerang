# SIMPES SR 8 Kabupaten Tangerang

**Sistem Informasi Manajemen Peserta Didik & Sekolah** untuk **Sekolah Rakyat 8 Kabupaten Tangerang**.

Platform ini dirancang sebagai **Core Data Hub** pengelolaan peserta didik secara aman dan terpadu, dimulai dari sistem **absensi berbasis QR Code via kamera HP (PWA *Offline-First Session Batch Sync* & Geofencing)**, **kontrol akses berbasis peran dan lingkup otoritas data (*RBAC + Data Scoping* termasuk 3 shift Wali Asuh)** yang dikelola Admin, **profil lengkap peserta didik (*Student 360° Profile*)**, serta **API Integrasi (`/api/v1`)** untuk aplikasi satelit unit kerja (Kurikulum, Kesiswaan, dll.).

## Fitur Utama yang Direncanakan
- **Identitas Unik & Kartu QR Anti-Pemalsuan**: Pemisahan `student_unique_id` (teks) dan `qr_token` acak 128-bit, invalidasi kartu hilang, serta cetak kartu massal sisi klien (*zero serverless timeout*).
- **Absensi PWA Offline-First & Geofencing**: Pemindaian lokal via kamera HP (*zero API hit per scan*), *Fallback Manual Check-in*, *Batch Sync* dengan *Partial Success Report*, dan validasi lokasi 100–300m (*Soft Flag*).
- **Otoritas Akses Terbatas & 3 Shift Wali Asuh**: Pengaturan *Read vs Write Scope*, dukungan *Substitute Shift* sementara, dan perlindungan mutlak catatan `Rahasia BK`.
- **Profil Lengkap Peserta Didik & API Hub**: Profil Umum, Riwayat Absensi, Prestasi, Nilai Rapor, Catatan Perkembangan, serta *Scoped API Key* (aturan *Single Writer* + *Rate Limit*) untuk menghubungkan aplikasi Kurikulum & Kesiswaan.

## Struktur Dokumentasi

| Dokumen | Deskripsi |
| :--- | :--- |
| [docs/PRD.md](docs/PRD.md) | Product Requirements Document **v2.0 (Hardened)** — visi Core Hub, North Star Metric, skala SR 8, 3 shift Wali Asuh, matriks otoritas, offline batch sync, geofencing, API integrasi, dan roadmap bertahap (Fase 1A/1B/2/3). |
| [docs/USER_STORIES.md](docs/USER_STORIES.md) | Daftar lengkap **8 Epic, 43 User Stories**, prioritas MoSCoW, Acceptance Criteria (`Given/When/Then`), dan pemetaan backlog Fase 1A → Fase 3. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arsitektur **v2.0 (Hardened)** — *Offline-First Batch Sync*, *Partial Success*, Geofencing, tech stack serverless (Next.js + PWA + Drizzle + Supabase + Upstash), *Hub-and-Spoke API* (termasuk MSGC lokal), *Clean Architecture & Bounded Contexts*, serta *Security Hardening Checklist*. |
| [docs/ERD.md](docs/ERD.md) | Entity Relationship Diagram (ERD) & rancangan lengkap 27 tabel PostgreSQL / Drizzle ORM terbagi dalam 5 *Bounded Contexts*, termasuk *Partial Unique Index* anti-duplikasi multi-petugas dan *Single Writer*. |
| [docs/UI_UX_DESIGN.md](docs/UI_UX_DESIGN.md) | Riset UI/UX, sintesis 5 referensi Dribbble, persona lapangan SR 8, dan *Adaptive Dual-Layout*. |
| [docs/DESIGN_GUIDE.md](docs/DESIGN_GUIDE.md) | **Development Design Guide** — Design Tokens siap pakai (Tailwind v4 + `shadcn/ui`), **Emil Kowalski Motion System** (`sonner`, `vaul`, `motion`), standar Lucide SVG (`ui-ux-pro-max`), serta Blueprint Figma. |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Panduan Deployment Produksi (**Vercel Free + Supabase Free + GitHub Actions CI & Keep-Alive Cron** + panduan koneksi MSGC BK Lokal). |
| [docs/prototype/index.html](docs/prototype/index.html) | Prototype HTML interaktif v1.2 (Mobile PWA & Desktop, Light/Matte Dark + 4 Accent, Lucide SVG, Vaul bottom sheet, Sonner toast stack, dan Emil Kowalski micro-interactions). |

## Status Proyek
Fondasi **Fase 1A, Fase 1B, API Integration Hub, dan DevOps Deployment** telah terimplementasi dan lulus seluruh pemeriksaan (`tsc --noEmit`, 17 unit test Vitest, dan `next build` 31 route). Siap dihubungkan ke Supabase & di-deploy ke Vercel.
