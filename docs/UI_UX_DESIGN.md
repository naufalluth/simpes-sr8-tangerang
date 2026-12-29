# Riset UI/UX, Arsitektur Informasi & Design System
## SIMPES SR 8 Kabupaten Tangerang

| Atribut | Detail |
| :--- | :--- |
| **Versi** | v1.0 (Tervalidasi via Design Interview) |
| **Gaya Visual** | Modern Institutional Clean + Light/Dark Mode + Dynamic Accent Switcher |
| **Basis Komponen** | `shadcn/ui` (Radix Primitives) + Tailwind CSS + Lucide Icons |
| **Standar Aksesibilitas** | WCAG 2.2 Level AA (kontras ≥ 4.5:1 teks normal, target sentuh ≥ 44×44 px) |

---

## 1. Riset Pengguna & Konteks Lingkungan Fisik (SR 8 Kabupaten Tangerang)

Berbeda dari aplikasi SaaS perkantoran biasa, SIMPES SR 8 beroperasi di **dua lingkungan fisik yang kontras** setiap hari:

| Persona Utama | Jumlah | Perangkat Dominan | Konteks Lingkungan & Tantangan UX | Kebutuhan UX Utama |
| :--- | :---: | :--- | :--- | :--- |
| **Wali Asuh (3 Shift)** | 60 orang | HP Pribadi (Android/iOS PWA) | Keliling asrama pagi, sore, dan **Shift 3 malam (redup)**; memegang HP satu tangan; sinyal Wi-Fi asrama naik-turun; potensi lupa klik Sync di akhir shift. | **Dark Mode** untuk Shift 3, tombol **Scan QR** di tengah *Bottom Nav*, *Split View* 1 tangan, banner pengingat *End-of-Shift Sync* yang tak terlewatkan. |
| **Wali Kelas & Guru Mapel** | 18 orang | HP (saat kelas) & Laptop (rekap) | Transisi cepat antar jam pelajaran; 25 siswa per kelas; ada 2–3 siswa lupa kartu setiap hari. | Scan QR < 100ms (offline IndexedDB), *Manual Fallback* 2 tap untuk siswa lupa kartu, ringkasan `Belum Absen` langsung di Dashboard. |
| **Guru BK (via MSGC + SIMPES)** | Bagian dari 18 guru | Laptop & HP | Data konseling rahasia berada di **MSGC lokal**; membuka SIMPES untuk cek tren absensi & melihat tampilan rekomendasi non-rahasia. | Indikator *Early Warning* ketidakhadiran beruntun, badge jelas `Sumber: MSGC BK (Read-Only)` pada catatan yang disinkronkan. |
| **Admin / Operator** | 1–3 orang | Desktop / Laptop | Mengelola 200 siswa, 60 Wali Asuh (3 shift + *Substitute Shift*), cetak 200 kartu QR, serta API Key aplikasi satelit. | Tabel data padat (*compact density*), filter cepat, aksi massal (*impor CSV*, *cetak kartu client-side*), dan *Audit Log* yang mudah dibaca. |
| **Wakasek Kurikulum & Kesiswaan** | 2 orang | Desktop & Tablet/HP | Memantau tren lintas 8 kelas & 25 kelompok asuh; menyinkronkan data dari aplikasi Kurikulum/Kesiswaan masing-masing. | KPI ringkas di atas lipatan (*above the fold*), grafik perbandingan kelas, tombol ekspor 1-klik, dan indikator status sinkronisasi aplikasi satelit. |

---

## 2. Arsitektur Informasi & Pola Navigasi (*Adaptive Dual-Layout*)

### 2.1 Mobile PWA (Wali Asuh & Guru — Operasi Satu Tangan)
Menggunakan **Bottom Navigation Bar** tetap (tinggi `64px` + *safe-area-inset-bottom*) dengan **4 tab + 1 tombol tengah menonjol (FAB)**:
1. **Beranda** — KPI harian *scope* sendiri, banner sesi belum sync, daftar `Belum Absen`.
2. **Siswa** — Pencarian cepat (nama / `student_unique_id`) terbatas *scope* → buka Profil 360°.
3. **[TOMBOL TENGAH BESAR] Scan QR** — Langsung membuka/melanjutkan sesi absensi aktif.
4. **Riwayat** — Daftar sesi absensi (status `Draf Lokal`, `Tersinkron`, `Menunggu Persetujuan`, `Void`).
5. **Profil / Tema** — Info akun, jadwal shift aktif, *Theme Switcher* (Light/Dark + Accent), dan tombol Logout (*auto-wipe* IndexedDB).

### 2.2 Desktop Web (Admin & Wakasek — Produktivitas Tinggi)
Menggunakan **Collapsible Left Sidebar** (`240px` expanded / `68px` collapsed) + **Top Utility Bar** (pencarian global `Ctrl+K`, indikator Tahun Ajaran aktif `2026/2027 Ganjil`, serta *Theme & Accent Switcher*):
- **Dashboard** (adaptif sesuai peran)
- **Absensi & Sesi** (rekap lintas kelas/shift, antrean `PENDING_ADMIN_APPROVAL`, log `OUT_OF_RANGE_FLAGGED`)
- **Peserta Didik** (direktori, impor CSV, cetak kartu QR massal, Profil 360°)
- **Penugasan & Shift** *(khusus Admin)* (8 kelas, 25 kelompok asuh 3 shift, *Substitute Shift* sementara)
- **Integrasi API & Audit** *(khusus Admin)* (`app-msgc-bk`, `app-kurikulum`, `app-kesiswaan`, API Keys, Audit Log)
- **Pengaturan Sekolah** *(khusus Admin)* (koordinat & radius Geofence 100–300m, *Sync Window*)

---

## 3. Desain Layar Inti & User Flow

### 3.1 Layar Scan Absensi QR (*Split View + Bottom Sheet*)
- **Top Status Strip** (tinggi `48px`): Nama sesi (`Shift 2 • Kelompok A-01`), badge koneksi (`Mode Offline Siap`), dan badge GPS (`142m • Dalam Radius`).
- **Area Atas (55% layar) — Kamera QR**:
  - Bingkai bidik (*reticle*) kontras tinggi dengan sudut membulat.
  - **Feedback Instan (< 100 ms)**:
    - **Hijau + Beep 1x**: `Hadir — Ahmad Fauzi (VII-A)` (tampil inisial avatar + nama, tanpa foto dari IndexedDB).
    - **Kuning + Beep 2x**: `Sudah Ter-scan pada 07:12` atau `Terlambat +7 menit`.
    - **Merah + Getar**: `QR Tidak Dikenali / Di Luar Scope`.
- **Area Bawah (45% layar) — Bottom Sheet Operasional**:
  - **Progress Bar**: `6 / 8 Siswa Tercatat` dengan chip filter cepat: `Belum Absen (2)` | `Sudah Scan (6)`.
  - **Alur Lupa Kartu (*Manual Fallback*)**: Ketuk tab `Belum Absen (2)` → ketuk nama siswa → `Tandai Hadir (Tanpa Kartu)` (otomatis `method = MANUAL_FALLBACK`) atau `Sakit / Izin`.
  - **Primary CTA Bawah (Sticky)**: Tombol penuh `Selesaikan & Sinkronkan Sesi (6)` — saat ditekan mengirim **1 Batch API** dan menampilkan ringkasan *Partial Success* (jika ada kartu yang baru di-revoke).

### 3.2 Halaman Profil Lengkap Peserta Didik (*Student 360°*)
- **Sticky Compact Header**: Avatar/Foto (*signed URL* saat online), Nama Lengkap, `student_unique_id` (`SR8-2026-0001`), badge status `Aktif`, Kelas `VII-A`, Kelompok Asuh `A-01`, dan **3 Mini KPI** (`96% Hadir`, `3 Prestasi`, `Rapor Final`).
- **5 Tab Horizontal** (*scrollable* di mobile, hanya merender tab yang diizinkan oleh `ScopeAuthorizer`):
  1. **Profil Umum** (identitas, penempatan kelas & 3 Wali Asuh per shift, kontak darurat).
  2. **Absensi** (ringkasan H/T/S/I/A + tabel kronologis + filter bulan).
  3. **Prestasi** (kartu prestasi akademik/non-akademik + badge asal aplikasi bila dari `app-kesiswaan` + unduh sertifikat *signed URL*).
  4. **Nilai Rapor** (filter semester, rata-rata nilai, daftar mapel; bila `source_app = "app-kurikulum"` tampil banner **Read-Only: Sumber Aplikasi Kurikulum**).
  5. **Catatan Perkembangan** (timeline berkategori `Akademik`, `Pengasuhan/Asrama`, `Kedisiplinan`, `Rekomendasi BK`; catatan dari `app-msgc-bk` tampil **Read-Only** dengan badge **Sumber: MSGC BK Lokal**).

---

## 4. Design System & Tokenisasi (Light/Dark + Dynamic Accent)

Menggunakan CSS Variables (kompatibel penuh dengan **Tailwind CSS v4** & **shadcn/ui**) sehingga perubahan **Theme (Light/Dark)** dan **Accent Color** berlangsung instan tanpa *reload* dan tersimpan per perangkat.

### 4.1 Surface & Text Tokens
| Token | Light Mode (Siang / Outdoor) | Dark Mode (Shift 3 / Malam) | Fungsi |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` (Slate 50) | `#0B1120` (Deep Navy Slate) | Latar belakang utama halaman |
| `--bg-surface` | `#FFFFFF` | `#111827` (Gray 900) | Kartu, Bottom Sheet, Sidebar |
| `--bg-subtle` | `#F1F5F9` (Slate 100) | `#1E293B` (Slate 800) | Baris tabel hover, badge netral |
| `--border-default` | `#E2E8F0` (Slate 200) | `#1F2937` (Gray 800) | Garis batas kartu & tabel |
| `--text-primary` | `#0F172A` (Slate 900) | `#F8FAFC` (Slate 50) | Judul, nama siswa, angka utama (kontras > 12:1) |
| `--text-muted` | `#475569` (Slate 600) | `#94A3B8` (Slate 400) | Label sekunder, metadata waktu (kontras > 4.5:1) |

### 4.2 Dynamic Accent Presets (Dapat Dipilih Pengguna)
| Preset | Primary (Light) | Primary (Dark) | Karakter |
| :--- | :--- | :--- | :--- |
| **Navy SR 8 *(Default)*** | `#1E3A8A` | `#60A5FA` | Formal, terpercaya, identitas institusi pendidikan |
| **Maroon Kemensos** | `#881337` | `#FB7185` | Selaras nuansa resmi Kementerian Sosial RI |
| **Emerald Care** | `#047857` | `#34D399` | Tenang, segar, ramah pengasuhan asrama |
| **Indigo Modern** | `#4338CA` | `#818CF8` | Modern SaaS, kontras tajam di Dark Mode |

### 4.3 Semantic Status Tokens (Tetap Konsisten di Semua Accent)
- **Hadir / Valid / Synced**: `#15803D` (Light) / `#4ADE80` (Dark)
- **Terlambat / Belum Sync / Soft-Flag Geofence**: `#B45309` (Light) / `#FBBF24` (Dark)
- **Alpha / Error / Revoked / Out-of-Scope**: `#B91C1C` (Light) / `#F87171` (Dark)
- **Izin / Info / Sumber Aplikasi Eksternal**: `#0369A1` (Light) / `#38BDF8` (Dark)

### 4.4 Tipografi & Spasial
- **Font UI**: `Plus Jakarta Sans` atau `Inter` (sangat terbaca pada layar HP ukuran kecil).
- **Font Monospace**: `JetBrains Mono` / `tabular-nums` — wajib untuk `student_unique_id` (`SR8-2026-0001`), jam scan (`07:14:22`), jarak GPS (`142m`), dan angka persentase agar kolom tabel sejajar sempurna.
- **Border Radius**: `12px` (kartu & bottom sheet), `8px` (tombol & input), `9999px` (pill badge).

---

## 5. Penanganan State Kritis (*Edge States*) & Aksesibilitas (WCAG 2.2 AA)

1. **Offline & Unsynced Banner**: Bila ada draf sesi di IndexedDB yang belum di-sync, tampilkan *sticky amber bar* di atas seluruh halaman (`"1 Sesi Shift 2 (8 siswa) belum disinkronkan — Ketuk untuk kirim"`).
2. **Partial Success Dialog**: Setelah *Batch Sync*, bila `rejected_items.length > 0`, tampilkan modal ringkas: hijau untuk jumlah tersimpan (`24 tersimpan`), daftar merah untuk yang ditolak beserta alasan spesifik (`Kartu telah di-revoke` / `Siswa mutasi`).
3. **Aksesibilitas Lapangan**:
   - Jangan hanya mengandalkan warna (merah/hijau/kuning) — selalu pasangkan **ikon + label teks** (`✓ Hadir`, `⏱ Terlambat`, `✕ Ditolak`) untuk pengguna buta warna.
   - Seluruh tombol aksi mobile minimal `44×44 px` dengan jarak antar tombol ≥ `8px`.
   - Dukungan *reduced motion* (`prefers-reduced-motion`) dan navigasi keyboard penuh (`Tab`, `Esc`, `Ctrl+K`) di Desktop.

---

## 6. Prototype Interaktif
Buka [docs/prototype/index.html](./prototype/index.html) langsung di browser Anda untuk mencoba:
- Pengalih **Light / Dark Mode** & **4 Accent Color Presets** secara live.
- Pengalih tampilan **Mobile PWA (390px)** vs **Desktop (1280px)**.
- Simulasi interaktif **Layar Scan QR (Split View + Manual Fallback + Batch Sync Partial Success)**, **Dashboard Harian**, dan **Profil Lengkap Siswa 360° (5 Tab + Read-Only Badge MSGC & Kurikulum)**.
