# Arsitektur Teknis & Rekomendasi Tech Stack (Serverless Free-Tier)
## SIMPES SR 8 Kabupaten Tangerang

Dokumen ini merancang arsitektur aplikasi yang **hemat kuota serverless gratisan**, cepat saat pemindaian menggunakan kamera HP, dan siap berkembang dari skala awal (~200 siswa, 8 kelas, 18 guru, 60 wali asuh 3 shift) hingga ratusan siswa dan portal orang tua di fase berikutnya.

---

## 1. Analisis Pola *Offline-First Session Batch Sync*

Keputusan untuk **tidak menembak API setiap kali scan**, melainkan menyimpan hasil scan sementara di perangkat lalu melakukan **Batch Sync per sesi**, adalah keputusan arsitektur yang sangat tepat untuk lingkungan serverless gratis.

### Mengapa Pola Ini Sangat Efisien?
- **Penghematan Invokasi Serverless (~95%)**: 200 siswa yang diabsen pada 8 kelas dan 3 shift asrama tidak memicu ribuan request terpisah; cukup **1 request HTTP per sesi** (sekitar 30–60 request batch/hari).
- **Kecepatan Scan Instan (< 100 ms)**: Validasi QR Code dan tampilan identitas siswa dilakukan langsung dari *cache* lokal (**IndexedDB**), sehingga tidak ada jeda *loading* saat antrean siswa pagi hari.
- **Tahan Sinyal Lemah**: Pemindaian tetap berjalan mulus di area asrama/kelas dengan sinyal Wi-Fi atau seluler yang naik-turun.

### Mekanisme Pengaman yang Wajib Diterapkan
1. **Sinkronisasi Roster Ringan (*Pre-fetch*)**: Saat petugas login atau membuka halaman absensi, aplikasi mengunduh daftar ringkas siswa sesuai *scope*-nya (`id`, `unique_id`, `qr_token`, `name`, `class_name`, `care_group`, `photo_thumb`) ke **IndexedDB**. Untuk 200 siswa, ukuran payload JSON hanya sekitar **30–50 KB**.
2. **Persistensi Draf di IndexedDB**: Setiap scan langsung ditulis ke IndexedDB (bukan sekadar state RAM), sehingga data tidak hilang bila browser tertutup atau HP terkunci.
3. **Idempotency Key (`client_scan_id`)**: Setiap scan menghasilkan UUID di sisi client. Bila koneksi putus di tengah *batch sync* dan petugas menekan ulang tombol *Sync*, server melakukan `INSERT ... ON CONFLICT (session_id, student_id) DO NOTHING / UPDATE` sehingga tidak ada data ganda.
4. **Penanganan Jam Perangkat (*Clock Skew*)**: Kirim `scanned_at` (waktu lokal HP) sekaligus `client_submitted_at` saat *batch sync*. Server membandingkan `client_submitted_at` dengan waktu server (`NOW()`) untuk mengoreksi selisih jam HP petugas secara otomatis.

```mermaid
sequenceDiagram
    participant Petugas as HP Petugas (PWA)
    participant IDB as IndexedDB (Lokal)
    participant API as Serverless API (Vercel)
    participant DB as PostgreSQL (Neon/Supabase)

    Note over Petugas,IDB: 1. Persiapan Sesi (1x API hit ringan / cache)
    Petugas->>API: GET /api/roster (sesuai scope user)
    API-->>Petugas: Daftar siswa scope (JSON ~10-50KB)
    Petugas->>IDB: Simpan roster + buat draf sesi + catat GPS awal

    Note over Petugas,IDB: 2. Proses Scan QR (0 API hit!)
    loop Untuk setiap siswa di sesi
        Petugas->>Petugas: Scan QR via Kamera HP
        Petugas->>IDB: Cek siswa lokal & simpan scan (UUID + timestamp)
        Petugas-->>Petugas: Tampilkan Nama + Foto + Beep (< 100ms)
    end

    Note over Petugas,DB: 3. Selesai & Batch Sync (1x API hit!)
    Petugas->>IDB: Ambil seluruh bundle sesi
    Petugas->>API: POST /api/attendance/sessions/sync (1 Batch JSON + GPS)
    API->>API: Validasi Auth, Scope, Geofence (100-300m)
    API->>DB: Single Batch Transaction (Upsert idempotent)
    DB-->>API: Sukses (jumlah tersimpan)
    API-->>Petugas: 200 OK + Ringkasan Sync
    Petugas->>IDB: Tandai sesi lokal = SYNCED
```

---

## 2. Desain Geofencing (Radius 100–300 Meter)

- **Pengambilan GPS**: Menggunakan Web `Geolocation API` (`enableHighAccuracy: true`) **hanya 2 kali** per sesi (saat *Mulai Sesi* dan saat *Kirim Sinkronisasi*), bukan *tracking* terus-menerus agar baterai HP petugas awet.
- **Validasi Server-Side**: Server menghitung jarak menggunakan rumus **Haversine** terhadap titik pusat koordinat SR 8 Kabupaten Tangerang yang dikonfigurasi Admin.
- **Toleransi Indoor (*Accuracy Buffer*)**: GPS HP di dalam ruangan kelas/asrama kadang meleset 20–50 meter. Admin dapat memilih 2 mode kebijakan:
  - **Soft Flag (Disarankan untuk awal)**: Jika jarak > radius (misal 200m), data tetap masuk namun ditandai `location_status = OUT_OF_RANGE_FLAGGED` untuk peninjauan Admin/Wakasek.
  - **Strict Block**: Menolak sinkronisasi bila di luar radius + toleransi akurasi.

---

## 3. Rekomendasi Tech Stack Paling Efisien (Serverless Free-Tier)

### Pilihan Utama (Rekomendasi): **Next.js (App Router) + Drizzle ORM + Supabase (Postgres + Auth + Storage) di Vercel**

| Lapisan | Teknologi | Alasan Efisiensi untuk Serverless Gratisan |
| :--- | :--- | :--- |
| **Frontend & PWA** | **Next.js (App Router) + TypeScript + Tailwind CSS + Serwist (PWA)** | Satu codebase untuk Web Desktop (Admin/Wakasek) dan Mobile PWA (Guru/Wali Asuh). Bisa di-install ke *Home Screen* Android/iOS tanpa biaya developer account Play Store/App Store. |
| **Hosting / Compute** | **Vercel (Hobby / Free Tier)** | Integrasi native terbaik dengan Next.js, HTTPS otomatis (wajib untuk akses kamera & GPS di PWA), CDN global untuk aset statis. |
| **QR Scanner** | **`BarcodeDetector` API (Native) + fallback `@zxing/browser` / `html5-qrcode`** | Native `BarcodeDetector` di Chrome Android sangat ringan & instan; fallback memastikan kompatibilitas di iOS Safari. |
| **Offline Storage** | **IndexedDB (via `Dexie.js`)** | Jauh lebih aman & terstruktur dibanding `localStorage` untuk menyimpan draf sesi absensi, antrean sync, dan cache roster. |
| **Database** | **PostgreSQL (Supabase Free Tier atau Neon Free Tier)** | Kuat untuk relasi kompleks (RBAC + Data Scoping + 3 Shift Wali Asuh + Rapor). Mendukung *connection pooling* bawaan yang krusial untuk serverless. |
| **ORM** | **Drizzle ORM** | Jauh lebih ringan dibanding Prisma (ukuran bundle kecil, *cold start* serverless sangat cepat, query SQL *batch insert* sangat efisien). |
| **Auth & Storage** | **Supabase Auth + Supabase Storage** *(atau Better Auth + Cloudflare R2)* | Jika memakai Supabase, Auth + DB + Private Storage (*signed URL* untuk foto siswa, surat izin, sertifikat) langsung tersedia dalam satu paket gratis tanpa perlu kelola banyak akun. |

> **Catatan Alternatif Ultra-Hemat (Edge-First)**: Jika suatu saat ingin meminimalkan *cold start* ke nol dan mendapatkan penyimpanan berkas 10 GB gratis (*zero egress*), kombinasi **Cloudflare Pages + Workers + D1 (SQLite) + R2** juga sangat efisien. Namun **Next.js + Vercel + Supabase/Neon + Drizzle** lebih cepat dikembangkan, memiliki ekosistem dokumentasi terbesar, dan jauh lebih dari cukup untuk skala SR 8 Kabupaten Tangerang.

---

## 4. Estimasi Beban vs Batas *Free Tier* (Skala SR 8)

Dengan asumsi **200–400 siswa**, **18 guru**, **60 wali asuh (3 shift)**, dan pola **Session Batch Sync**:

| Sumber Daya | Estimasi Pemakaian Bulanan | Margin Free Tier |
| :--- | :--- | :--- |
| **API / Function Invocations** | ~1.500–4.000 request/bulan (absensi batch + buka profil + rekap) | Sangat lega (Vercel Free: 100.000–1.000.000 invocations/bulan) |
| **Ukuran Database** | < 30–50 MB pada tahun pertama (metadata + log absensi + rapor + catatan) | Sangat lega (Supabase/Neon Free: 500 MB) |
| **Penyimpanan Berkas (Foto & Sertifikat)** | ~150–300 MB (foto 200 siswa terkompresi WebP @100KB ≈ 20 MB + surat izin & sertifikat) | Sangat lega (Supabase Free: 1 GB; Cloudflare R2: 10 GB) |
| **Pengguna Aktif (MAU)** | ~80 staf (Fase 1–2) → ~300–500 akun saat Portal Orang Tua aktif (Fase 3) | Sangat lega (Supabase Auth Free: 50.000 MAU) |

> **Tips Penting Agar Free Tier Supabase Tidak *Pause*:** Proyek gratis Supabase akan *pause* bila tidak ada aktivitas selama 7 hari berturut-turut. Karena sekolah beroperasi harian (Senin–Minggu di asrama), proyek akan selalu aktif. Saat libur panjang sekolah, cukup jalankan 1 *cron job* ringan mingguan (`SELECT 1`) via GitHub Actions atau Vercel Cron agar database tetap terjaga.

---

## 5. Model Data Kunci untuk 3 Shift Wali Asuh

Untuk mendukung rasio **1 Wali Asuh : 8 siswa per shift (3 shift)** tanpa bentrok otoritas:
- `care_groups` (`id`, `academic_year_id`, `name`, misal `Kelompok Asuh 01` s.d. `25`) — masing-masing menampung ~8 siswa lewat `student_enrollments.care_group_id`.
- `care_group_shift_assignments` (`id`, `care_group_id`, `user_id`, `shift_code` [`SHIFT_1` | `SHIFT_2` | `SHIFT_3`], `effective_from`, `effective_to`).
- Dengan struktur ini, satu kelompok berisi 8 siswa dapat memiliki 3 Wali Asuh berbeda (1 per shift), dan apabila terjadi pergantian petugas shift di tengah semester, Admin cukup memperbarui penugasan shift tanpa memindahkan data siswa.

---

## 6. Arsitektur Ekosistem & API Integrasi (*Hub-and-Spoke*)

Agar web utama SIMPES SR 8 tidak *overload* dengan semua proses bisnis unit sekolah, SIMPES dirancang sebagai **Core Data Hub** yang melayani aplikasi pendamping (satelit) melalui **Versioned REST API (`/api/v1`)** yang terdokumentasi (OpenAPI/Swagger).

```mermaid
flowchart LR
    subgraph Satelit["Aplikasi Pendamping (Unit Kerja)"]
        KUR["App Wakasek Kurikulum\n(E-Rapor, Mapel, Jadwal)"]
        KES["App Wakasek Kesiswaan\n(Lomba, Ekskul, Pembinaan)"]
        HV["App Pendukung Lain\n(Homevisit / Asrama)"]
    end

    subgraph Core["SIMPES SR 8 Core Hub (Vercel + Next.js + Drizzle)"]
        GW["API Gateway /api/v1\n(Scoped API Key + Rate Limit)"]
        CORE_MOD["Master Siswa, ID Unik,\nAbsensi Batch, Profil 360°, RBAC"]
        WH["Outgoing Webhooks\n(HMAC Signed Events)"]
    end

    DB[("PostgreSQL\n(Supabase / Neon)")]

    KUR <-->|"Pull: Siswa & Absensi\nPush: Batch Nilai Rapor"| GW
    KES <-->|"Pull: Siswa & Absensi\nPush: Batch Prestasi & Pembinaan"| GW
    HV <-->|"Pull: Profil Umum\nPush: Ringkasan Homevisit"| GW
    GW <--> CORE_MOD
    CORE_MOD <--> DB
    CORE_MOD --> WH
    WH -.->|"Event: student.updated\nattendance.synced"| Satelit
```

### 6.1 Keamanan & Isolasi API Integrasi
- **Scoped Machine-to-Machine API Key**: Setiap aplikasi eksternal memiliki `integration_clients` & `api_keys` (disimpan sebagai hash **SHA-256**) dengan izin granular:
  - `app-kurikulum` → `students:read`, `classes:read`, `attendance:read`, `report_cards:write`
  - `app-kesiswaan` → `students:read`, `attendance:read`, `achievements:write`, `development_notes:write`
  - **Perlindungan Mutlak**: Catatan konseling `Rahasia BK` **tidak diekspos** melalui API integrasi eksternal secara default.
- **Provenance & Idempotency**: Tabel `report_cards`, `achievements`, dan `development_notes` menyimpan kolom `source_app` (misal `simpes-core`, `app-kurikulum`, `app-kesiswaan`) dan `external_ref_id`. Sinkronisasi ulang dari aplikasi satelit akan melakukan *upsert* aman tanpa duplikasi dan menjaga kejelasan asal data.

### 6.2 Kontrak Endpoint Inti `/api/v1` (Hemat Serverless)
- **Incremental Pull** (hindari tarik seluruh data berulang kali):
  - `GET /api/v1/students?updated_since=2026-12-01T00:00:00Z&cursor=...`
  - `GET /api/v1/attendance/summary?from=2026-12-01&to=2026-12-31&class_id=...`
- **Batch Push** (1 request untuk banyak record agar hemat *invocations*):
  - `POST /api/v1/integrations/report-cards/batch`
  - `POST /api/v1/integrations/achievements/batch`
  - `POST /api/v1/integrations/development-notes/batch`
- **Outgoing Webhooks** (menggantikan *polling*):
  - Mengirim payload bertanda tangan `X-SIMPES-Signature` (HMAC-SHA256) saat `student.created`, `student.status_changed`, atau `attendance.session.synced`.

### 6.3 Dampak pada Pilihan Tech Stack
Arsitektur **Next.js (App Router Route Handlers) + Drizzle ORM + Supabase/Neon** tetap menjadi pilihan optimal karena:
- Route Handlers (`/app/api/v1/.../route.ts`) dapat langsung bertindak sebagai REST API murni yang dikonsumsi aplikasi eksternal (tidak terikat UI).
- Validasi payload *batch* menggunakan **Zod** sekaligus dapat menghasilkan dokumentasi **OpenAPI/Swagger** otomatis agar tim pengembang aplikasi Kurikulum/Kesiswaan memiliki kontrak API yang jelas.
