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
1. **Sinkronisasi Roster Minimal (*Data Minimization* & *Auto-Wipe*)**: Saat petugas login/buka sesi, aplikasi mengunduh hanya kolom minimal sesuai *scope*-nya (`student_id`, `qr_token`, `short_name`, `class_name`, `care_group_id`) ke **IndexedDB** (~20–30 KB untuk 200 siswa). **Dilarang** menyimpan foto siswa, NIK, alamat, kontak keluarga, atau catatan BK di IndexedDB HP pribadi. Saat logout atau respons `401 Unauthorized`, seluruh IndexedDB dihapus otomatis (*auto-wipe*).
2. **Service Worker `NetworkOnly` untuk `/api/*`**: Serwist (PWA Service Worker) **hanya** boleh men-cache aset statis UI (JS, CSS, font, ikon) dan wajib diset `NetworkOnly` untuk seluruh rute `/api/*` agar *Browser Cache Storage* tidak pernah menyimpan salinan data siswa secara diam-diam.
3. **QR Token Acak (*Opaque Token*)**: QR Code menyimpan `qr_token` (128-bit random / UUIDv4), terpisah dari `student_unique_id` (`SR8-2026-0001`), sehingga tidak bisa ditebak atau dipalsukan.
4. **Persistensi Draf & *Manual Fallback***: Setiap scan maupun input manual lupa kartu (`method = MANUAL_FALLBACK`) ditulis langsung ke IndexedDB disertai banner pengingat *End-of-Shift Sync*.
5. **Idempotency Key & *Partial Success Handling***: Setiap entri membawa `client_scan_id` (UUID). Saat *batch sync*, server melakukan *upsert idempotent* per item dan mengembalikan laporan **Partial Success** (`synced_count`, `skipped_duplicates`, `rejected_items`) sehingga 1 kartu yang sudah di-revoke atau siswa mutasi tidak menggagalkan 24 entri valid lainnya.
6. **Koreksi Jam Perangkat (*Clock Skew*) & *Sync Window Policy***: Kirim `scanned_at` dan `client_submitted_at`; server mengoreksi selisih jam HP terhadap `NOW()`. Untuk mencegah *backdating*, sesi offline hanya berstatus `SYNCED` otomatis bila dikirim dalam **≤ 24 jam** dari `session_date`; lewat dari 24 jam otomatis berstatus `PENDING_ADMIN_APPROVAL`.

```mermaid
sequenceDiagram
    participant Petugas as HP Petugas (PWA)
    participant IDB as IndexedDB (Lokal)
    participant API as Serverless API (Vercel)
    participant DB as PostgreSQL (Neon/Supabase)

    Note over Petugas,IDB: 1. Persiapan Sesi (1x API hit ringan / cache minimal)
    Petugas->>API: GET /api/v1/roster (sesuai scope user)
    API-->>Petugas: Roster minimal (JSON ~20-30KB, tanpa PII/foto)
    Petugas->>IDB: Simpan roster + buat draf sesi + catat GPS awal

    Note over Petugas,IDB: 2. Proses Scan QR (0 API hit!)
    loop Untuk setiap siswa di sesi
        Petugas->>Petugas: Scan QR (qr_token) via Kamera HP / Manual Fallback
        Petugas->>IDB: Cek siswa lokal & simpan scan (UUID + timestamp)
        Petugas-->>Petugas: Tampilkan Nama + Kelas + Inisial + Beep (< 100ms)
    end

    Note over Petugas,DB: 3. Selesai & Batch Sync (1x API hit!)
    Petugas->>IDB: Ambil seluruh bundle sesi + GPS akhir
    Petugas->>API: POST /api/v1/attendance/sessions/sync (1 Batch JSON)
    API->>API: Validasi Auth, Scope, Geofence (100-300m), Clock Skew
    API->>DB: Per-Item Idempotent Upsert (Partial Success)
    DB-->>API: Ringkasan (synced_count, skipped, rejected_items)
    API-->>Petugas: 200 OK + Partial Success Report
    Petugas->>IDB: Tandai sesi lokal = SYNCED (tampilkan rejected bila ada)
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
| **Auth, Storage & Rate Limit** | **Supabase Auth + Supabase Storage + Upstash Redis (Free Tier)** | Auth + DB + Private Storage (*signed URL*) dalam satu platform; Upstash Redis (sliding window) melindungi endpoint `/api/v1` dari lonjakan/bug loop aplikasi satelit. |
| **Cetak Kartu Massal** | **Client-Side Vector Print (`@page` CSS + QR SVG)** | Render 200 kartu QR dilakukan langsung di browser Admin (beban server = 0, bebas timeout 10 detik Vercel Free Tier). |
| **Library Pendukung (*Library-First*)** | **`geolib`, `@asteasolutions/zod-to-openapi`, `p-retry`** | Menghindari kode *custom* rawan bug untuk kalkulasi radius geofence, generasi spesifikasi OpenAPI `/api/v1` otomatis dari Zod, dan *retry backoff* sinkronisasi PWA. |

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

## 5. Model Data Kunci untuk 3 Shift Wali Asuh & *Substitute Shift*

Untuk mendukung rasio **1 Wali Asuh : 8 siswa per shift (3 shift)** sekaligus pergantian mendadak tanpa bentrok otoritas:
- `care_groups` (`id`, `academic_year_id`, `name`, misal `Kelompok Asuh 01` s.d. `25`) — menampung ~8 siswa via `student_enrollments.care_group_id`.
- `care_group_shift_assignments` (`id`, `care_group_id`, `user_id`, `shift_code` [`SHIFT_1` | `SHIFT_2` | `SHIFT_3`], `effective_from`, `effective_to`).
- `shift_substitutions` (`id`, `care_group_id`, `shift_code`, `original_user_id`, `substitute_user_id`, `substitution_date`, `reason`, `approved_by`) — memberikan akses *Read* & *Write Session* sementara bagi Wali Asuh pengganti hanya pada tanggal dan shift tersebut.
- **Pemisahan Otorisasi Backend**:
  - `canReadStudent(user, studentId)`: **Izinkan** semua Wali Asuh yang terikat pada `care_group_id` siswa (lintas shift) agar serah terima (*handover*) informasi pengasuhan berjalan mulus.
  - `canSubmitShiftSession(user, careGroupId, shiftCode, date)`: **Hanya izinkan** Wali Asuh yang ditugaskan pada `(careGroupId, shiftCode)` tersebut atau yang tercatat pada `shift_substitutions` aktif di tanggal tersebut.

---

## 6. Arsitektur Ekosistem & API Integrasi (*Hub-and-Spoke*)

Agar web utama SIMPES SR 8 tidak *overload* dengan semua proses bisnis unit sekolah, SIMPES dirancang sebagai **Core Data Hub** yang melayani aplikasi pendamping (satelit) melalui **Versioned REST API (`/api/v1`)** yang terdokumentasi (OpenAPI/Swagger).

```mermaid
flowchart LR
    subgraph Satelit["Aplikasi Pendamping (Cloud / Lokal LAN Sekolah)"]
        MSGC["MSGC — App BK Lokal\n(Self-Hosted SQLite + AI\nData Rahasia BK tetap Lokal)"]
        KUR["App Wakasek Kurikulum\n(E-Rapor, Mapel, Jadwal)"]
        KES["App Wakasek Kesiswaan\n(Lomba, Ekskul, Pembinaan)"]
    end

    subgraph Core["SIMPES SR 8 Core Hub (Vercel + Next.js + Drizzle)"]
        GW["API Gateway /api/v1\n(Scoped API Key + Rate Limit)"]
        CORE_MOD["Master Siswa, ID Unik,\nAbsensi Batch, Profil 360°, RBAC"]
        WH["Outgoing Webhooks\n(Opsional Fase 3 / Outbox)"]
    end

    DB[("PostgreSQL\n(Supabase / Neon)")]

    MSGC <-->|"Outbound HTTPS saja!\nPull: Siswa & Absensi\nPush: Ringkasan Rekomendasi Non-Rahasia"| GW
    KUR <-->|"Pull: Siswa & Absensi\nPush: Batch Nilai Rapor"| GW
    KES <-->|"Pull: Siswa & Absensi\nPush: Batch Prestasi & Pembinaan"| GW
    GW <--> CORE_MOD
    CORE_MOD <--> DB
    CORE_MOD --> WH
    WH -.->|"Event (hanya untuk app cloud)"| KUR
```

### 6.1 Keamanan, *Single Writer*, *Local-Initiated Sync* (MSGC) & Isolasi API
- **Scoped Machine-to-Machine API Key**: Disimpan sebagai hash **SHA-256** dengan izin granular:
  - `app-msgc-bk` → `students:read`, `classes:read`, `attendance:read`, `development_notes:write`
  - `app-kurikulum` → `students:read`, `classes:read`, `attendance:read`, `report_cards:write`
  - `app-kesiswaan` → `students:read`, `attendance:read`, `achievements:write`, `development_notes:write`
- **Arsitektur Integrasi MSGC (Self-Hosted Lokal → Cloud)**:
  - **Zero Inbound Port Exposure**: Karena MSGC berjalan di jaringan lokal sekolah (Docker/SQLite), SIMPES Cloud **tidak pernah** menghubungi MSGC. Semua sinkronisasi diinisiasi secara *outbound HTTPS* dari MSGC ke `/api/v1/...` (terjadwal atau tombol 1-klik *"Sinkronkan dengan SIMPES"*).
  - **Privacy by Architecture**: Data sensitif BK (sesi konseling, asesmen AKPD/DCM, kotak curhat/perundungan) tetap 100% di SQLite lokal MSGC. Hanya ringkasan rekomendasi pembinaan non-rahasia yang disetujui Guru BK yang dikirim ke SIMPES Core.
  - **Pemetaan Identitas Siswa**: Pencocokan data siswa antara MSGC dan SIMPES Core menggunakan `student_unique_id` (dan/atau `nisn`) sebagai kunci eksternal bersama.
- **Rate Limiting & Batch Cap**: Maksimal **60 request/menit per API Key** (sliding window) dan maksimal **500 record per batch request** (`413 Payload Too Large` jika melebihi).
- **Aturan *Single Writer* (Anti *Split-Brain*)**: Tabel `report_cards`, `achievements`, dan `development_notes` menyimpan `source_app` dan `external_ref_id`. Record dengan `source_app != 'simpes-core'` otomatis bersifat **Read-Only di UI SIMPES Core** (perubahan wajib dilakukan di aplikasi asal lalu di-sync ulang).

### 6.2 Kontrak Endpoint Inti `/api/v1` (Hemat Serverless)
- **Incremental Pull** (`cursor pagination` + `updated_since`):
  - `GET /api/v1/students?updated_since=2026-12-01T00:00:00Z&cursor=...`
  - `GET /api/v1/attendance/summary?from=2026-12-01&to=2026-12-31&class_id=...`
- **Batch Push** (maks. 500 record/request, idempotent):
  - `POST /api/v1/integrations/report-cards/batch`
  - `POST /api/v1/integrations/achievements/batch`
  - `POST /api/v1/integrations/development-notes/batch`
- **Outgoing Webhooks Asinkron (Fase 3 / Opsional)**:
  - **Dilarang** mengirim webhook secara *synchronous/blocking* di dalam request absensi (risiko timeout 10 detik Vercel Hobby). Wajib menggunakan tabel **Transactional Outbox** (`webhook_outbox`) yang diproses secara asinkron (misal via Upstash QStash atau cron worker) dengan tanda tangan `X-SIMPES-Signature` (HMAC-SHA256).

### 6.3 Dampak pada Pilihan Tech Stack
Arsitektur **Next.js (App Router Route Handlers) + Drizzle ORM + Supabase** tetap optimal karena Route Handlers (`/app/api/v1/.../route.ts`) dapat langsung berfungsi sebagai REST API tervalidasi **Zod** dengan dokumentasi **OpenAPI/Swagger** otomatis.

---

## 7. Clean Architecture, *Bounded Contexts* & Struktur Folder Codebase

Untuk menjaga *Separation of Concerns*, mencegah kebocoran query database ke controller/UI, dan menghindari folder generik (`utils`/`helpers`/`common`), codebase Next.js dikelompokkan berdasarkan **5 Bounded Contexts** dengan 3 lapisan tegas (`domain` → `application` → `infrastructure`):

```text
src/
├── app/
│   ├── (dashboard)/                 # UI Web Desktop & Mobile PWA (thin client/server components)
│   └── api/v1/                      # Thin Route Handlers (validasi Zod → panggil Use Case → HTTP response)
├── modules/
│   ├── identity-access/             # Bounded Context 1: RBAC, Data Scoping, 3 Shift & API Key Auth
│   │   ├── domain/                  # ScopeAuthorizer, ShiftSubstitutionPolicy, RolePermissionMatrix
│   │   ├── application/             # AssignScopeUseCase, CreateShiftSubstitutionUseCase
│   │   └── infrastructure/          # DrizzleIdentityRepository, SupabaseAuthAdapter
│   ├── student-registry/            # Bounded Context 2: Master Siswa, Enrollment & QR Cards
│   │   ├── domain/                  # StudentUniqueIdGenerator, QrTokenPolicy
│   │   ├── application/             # EnrollStudentUseCase, RevokeQrCardUseCase, ProjectRosterUseCase
│   │   └── infrastructure/          # DrizzleStudentRepository
│   ├── attendance/                  # Bounded Context 3: Offline Batch Sync, Geofencing & Rekap
│   │   ├── domain/                  # GeofenceValidator (geolib), ClockSkewAdjuster, SyncWindowPolicy
│   │   ├── application/             # SyncAttendanceSessionUseCase, VoidAttendanceSessionUseCase
│   │   └── infrastructure/          # DrizzleAttendanceRepository, DexieOfflineStore (client)
│   ├── student-profile/             # Bounded Context 4: Profil 360° (Prestasi, Rapor, Catatan)
│   │   ├── domain/                  # SingleWriterPolicy, DevelopmentNoteVisibilityPolicy
│   │   ├── application/             # RecordAchievementUseCase, GetStudentProfile360UseCase
│   │   └── infrastructure/          # DrizzleProfileRepository, SupabaseSignedMediaAdapter
│   └── integration-gateway/         # Bounded Context 5: API Satelit (MSGC, Kurikulum, Kesiswaan)
│       ├── domain/                  # ApiKeyScopePolicy, BatchPayloadLimitPolicy
│       ├── application/             # ImportExternalBatchUseCase, IssueApiKeyUseCase
│       └── infrastructure/          # UpstashRateLimitAdapter, DrizzleAuditLogRepository
└── db/
    ├── schema/                      # Skema Drizzle ORM (1 file per bounded context, merujuk docs/ERD.md)
    └── migrations/                  # Migrasi SQL PostgreSQL
```

**Aturan Ketat Kode**:
- `domain/` tidak boleh mengimpor `next/*`, `drizzle-orm`, atau `@supabase/*` (100% murni TypeScript agar mudah diuji unit test).
- `app/api/v1/` tidak boleh menulis query Drizzle secara langsung; wajib memanggil Use Case + `ScopeAuthorizer`.
- Gunakan *early return*, fungsi terfokus (< 50 baris), dan file modular (< 200 baris).

---

## 8. Security Hardening Checklist (Wajib Sebelum Produksi)

1. **Centralized Authorization Guard (`ScopeAuthorizer`)**: Karena Drizzle mengakses PostgreSQL langsung (bypassing Supabase RLS), seluruh Use Case & Route Handler wajib melewati `ScopeAuthorizer`.
2. **Automated IDOR Test Suite di CI**: Uji otomatis yang memverifikasi bahwa Wali Kelas `VII-A`, Wali Asuh `A-01`, Guru Mapel, dan API Key `app-kurikulum` selalu menerima `403 Forbidden` saat mencoba mengakses siswa di luar *scope*.
3. **IndexedDB Data Minimization + Auto-Wipe + Service Worker `NetworkOnly`**: Nol PII keluarga/foto/BK di IndexedDB, otomatis terhapus saat logout/`401`, dan Service Worker dilarang men-cache `/api/*`.
4. **Opaque QR Token**: QR menggunakan `qr_token` acak 128-bit terpisah dari `student_unique_id`.
5. **Privacy by Architecture (Data Rahasia BK di MSGC Lokal)**: SIMPES Core **tidak menyimpan catatan konseling `Rahasia BK`** di cloud; hanya menerima `BK_RECOMMENDATION` non-rahasia dari MSGC lokal secara *outbound HTTPS*.
6. **Sync Window Policy (Anti *Backdating*)**: Sesi offline > 24 jam otomatis masuk antrean `PENDING_ADMIN_APPROVAL`.
7. **API Key Hygiene (MSGC & Satelit)**: Hash SHA-256, prefix teridentifikasi (`simpes_live_...`), masa berlaku/rotasi berkala (90–180 hari), rate limit 60 req/menit, dan Audit Log IP + User-Agent.
