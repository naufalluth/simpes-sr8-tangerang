# Entity Relationship Diagram (ERD) & Desain Skema Basis Data
## SIMPES SR 8 Kabupaten Tangerang (PostgreSQL / Drizzle ORM)

Dokumen ini merupakan translasi langsung dari [PRD.md](./PRD.md) (v2.0) dan [ARCHITECTURE.md](./ARCHITECTURE.md) ke dalam skema relasional **PostgreSQL** yang dikelompokkan berdasarkan **5 Bounded Contexts** (Clean Architecture / DDD). Seluruh tabel dirancang siap diimplementasikan 1-to-1 ke **Drizzle ORM** pada Supabase/Neon.

---

## 1. Standar Kualitas Data, Integritas & Referensial (Global Rules)

Sebelum rincian tabel, seluruh skema menerapkan aturan *Data Engineering* berikut:
1. **Referential Integrity (`ON DELETE`)**: Seluruh relasi data historis (`students`, `student_enrollments`, `attendance_sessions`, `attendance_records`, `report_cards`, `achievements`, `development_notes`, `audit_logs`) wajib menggunakan **`ON DELETE RESTRICT`** agar riwayat siswa tidak pernah terhapus secara tidak sengaja (gunakan perubahan status `INACTIVE`/`VOIDED`). `ON DELETE CASCADE` hanya diizinkan pada tabel *join* atau *child* murni (`role_permissions`, `user_roles`, `report_card_scores`).
2. **Stable Cursor Pagination (`(updated_at, id)`)**: Seluruh tabel yang diekspos ke *Incremental Pull API* (`/api/v1/...?updated_since=...&cursor=...`) wajib memiliki kolom `updated_at` dan composite index `(updated_at, id)` agar *bulk import* (yang memiliki `updated_at` identik) tidak menyebabkan data terlewat atau duplikat saat paginasi.
3. **SCD Type-2 & Singleton Enforcement**: Relasi berbasis periode (`academic_years`, `student_enrollments`, `care_group_shift_assignments`, `student_qr_cards`) wajib dijaga dengan *Partial Unique Index* dan `CHECK` constraint rentang tanggal di level database.

---

## 2. Diagram ERD Global (Lintas Bounded Context)

```mermaid
erDiagram
    %% ===== CONTEXT 1: IDENTITY & ACCESS =====
    USERS ||--o{ USER_ROLES : "has"
    ROLES ||--o{ USER_ROLES : "assigned"
    ROLES ||--o{ ROLE_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "included"

    ACADEMIC_YEARS ||--o{ CLASSROOMS : "contains"
    ACADEMIC_YEARS ||--o{ CARE_GROUPS : "contains"
    ACADEMIC_YEARS ||--o{ TEACHER_SUBJECT_ASSIGNMENTS : "scoped_by"
    ACADEMIC_YEARS ||--o{ COUNSELOR_SCOPE_ASSIGNMENTS : "scoped_by"

    USERS ||--o{ CLASSROOMS : "homeroom_of"
    USERS ||--o{ TEACHER_SUBJECT_ASSIGNMENTS : "teaches"
    CLASSROOMS ||--o{ TEACHER_SUBJECT_ASSIGNMENTS : "in_class"
    SUBJECTS ||--o{ TEACHER_SUBJECT_ASSIGNMENTS : "for_subject"
    USERS ||--o{ COUNSELOR_SCOPE_ASSIGNMENTS : "counsels"

    CARE_GROUPS ||--o{ CARE_GROUP_SHIFT_ASSIGNMENTS : "staffed_by"
    USERS ||--o{ CARE_GROUP_SHIFT_ASSIGNMENTS : "assigned_shift"
    CARE_GROUPS ||--o{ SHIFT_SUBSTITUTIONS : "substituted_in"
    USERS ||--o{ SHIFT_SUBSTITUTIONS : "substitutes_for"

    %% ===== CONTEXT 2: STUDENT REGISTRY =====
    STUDENTS ||--o{ STUDENT_ENROLLMENTS : "enrolled"
    ACADEMIC_YEARS ||--o{ STUDENT_ENROLLMENTS : "in_year"
    CLASSROOMS ||--o{ STUDENT_ENROLLMENTS : "in_class"
    CARE_GROUPS ||--o{ STUDENT_ENROLLMENTS : "in_care_group"
    STUDENTS ||--o{ STUDENT_QR_CARDS : "issued"
    USERS ||--o{ PARENT_STUDENT_LINKS : "parent_of"
    STUDENTS ||--o{ PARENT_STUDENT_LINKS : "linked_to"

    %% ===== CONTEXT 3: ATTENDANCE =====
    ACADEMIC_YEARS ||--o{ ATTENDANCE_SESSIONS : "period"
    USERS ||--o{ ATTENDANCE_SESSIONS : "conducted_by"
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : "contains"
    STUDENTS ||--o{ ATTENDANCE_RECORDS : "recorded_for"

    %% ===== CONTEXT 4: STUDENT 360 PROFILE =====
    STUDENTS ||--o{ ACHIEVEMENTS : "earns"
    STUDENTS ||--o{ REPORT_CARDS : "receives"
    REPORT_CARDS ||--o{ REPORT_CARD_SCORES : "has_scores"
    SUBJECTS ||--o{ REPORT_CARD_SCORES : "for_subject"
    STUDENTS ||--o{ DEVELOPMENT_NOTES : "has_notes"

    %% ===== CONTEXT 5: INTEGRATION & AUDIT =====
    INTEGRATION_CLIENTS ||--o{ INTEGRATION_API_KEYS : "owns"
    USERS ||--o{ AUDIT_LOGS : "triggers"
```

---

## 3. Rincian Skema Tabel per Bounded Context

### Context 1 — Identity, Access & Organizational Scope (`identity-access`)

#### 1.1 `users`
Menyimpan profil akun staf (dan akun Orang Tua pada Fase 3). `id` merujuk 1-to-1 ke `auth.users.id` milik Supabase Auth.
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** (sinkron dengan Supabase Auth `auth.users.id`) |
| `email` | `VARCHAR(255)` | `UNIQUE NOT NULL` |
| `full_name` | `VARCHAR(150)` | `NOT NULL` |
| `nip_or_code` | `VARCHAR(50)` | `NULL` (NIP / kode internal staf) |
| `phone` | `VARCHAR(30)` | `NULL` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` (nonaktif → blokir login & trigger auto-wipe PWA) |
| `must_change_password` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### 1.2 `roles`, `permissions`, `role_permissions`, `user_roles`
Mendukung **Multi-Role per akun** dan konfigurasi **Matriks Izin Dinamis** oleh Admin.
- `roles`: `id (UUID PK)`, `code (VARCHAR(50) UNIQUE NOT NULL)` [`ADMIN`, `WALI_ASUH`, `WALI_KELAS`, `GURU_MAPEL`, `GURU_BK`, `WAKASEK_KURIKULUM`, `WAKASEK_KESISWAAN`, `ORANG_TUA`], `name (VARCHAR(100))`, `description (TEXT)`.
- `permissions`: `id (UUID PK)`, `code (VARCHAR(80) UNIQUE NOT NULL)` (contoh: `students:read`, `students:write`, `attendance:sync`, `attendance:void`, `achievements:write`, `report_cards:read`, `report_cards:write`, `development_notes:read`, `development_notes:write`, `integrations:manage`).
- `role_permissions`: `role_id (UUID FK -> roles.id)`, `permission_id (UUID FK -> permissions.id)` — **PK `(role_id, permission_id)`**.
- `user_roles`: `user_id (UUID FK -> users.id)`, `role_id (UUID FK -> roles.id)`, `assigned_by (UUID FK -> users.id NULL)`, `assigned_at (TIMESTAMPTZ)` — **PK `(user_id, role_id)`**.

#### 1.3 `academic_years`
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** |
| `name` | `VARCHAR(20)` | `NOT NULL` (contoh: `2026/2027`) |
| `semester` | `VARCHAR(10)` | `NOT NULL CHECK (semester IN ('GANJIL', 'GENAP'))` |
| `start_date` | `DATE` | `NOT NULL` |
| `end_date` | `DATE` | `NOT NULL` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| **Constraints** | — | `UNIQUE (name, semester)` dan Partial Unique Index `WHERE is_active = true` (hanya 1 semester aktif pada satu waktu). |

#### 1.4 `classrooms`, `subjects`, `teacher_subject_assignments`, `counselor_scope_assignments`
- `classrooms`: `id (UUID PK)`, `academic_year_id (UUID FK)`, `name (VARCHAR(50))` (misal `VII-A`), `grade_level (SMALLINT)`, `homeroom_teacher_id (UUID FK -> users.id NULL)` — `UNIQUE (academic_year_id, name)`.
- `subjects`: `id (UUID PK)`, `code (VARCHAR(30) UNIQUE)`, `name (VARCHAR(100))`, `is_active (BOOLEAN)`.
- `teacher_subject_assignments`: `id (UUID PK)`, `academic_year_id (UUID FK)`, `user_id (UUID FK -> users.id)`, `classroom_id (UUID FK)`, `subject_id (UUID FK)` — `UNIQUE (academic_year_id, user_id, classroom_id, subject_id)`.
- `counselor_scope_assignments`: `id (UUID PK)`, `academic_year_id (UUID FK ON DELETE RESTRICT)`, `user_id (UUID FK -> users.id ON DELETE RESTRICT)`, `classroom_id (UUID FK NULL ON DELETE RESTRICT)`, `grade_level (SMALLINT NULL)`, `is_all_students (BOOLEAN NOT NULL DEFAULT false)`.
  - **CHECK Constraint**: `CHECK (is_all_students = true OR classroom_id IS NOT NULL OR grade_level IS NOT NULL)` (mencegah baris penugasan kosong/yatim).

#### 1.5 `care_groups`, `care_group_shift_assignments`, `shift_substitutions`
Dirancang khusus untuk pola operasional **60 Wali Asuh, 3 Shift, rasio 1 Wali Asuh : 8 Siswa** dengan integritas **SCD Type-2**:
- `care_groups`: `id (UUID PK)`, `academic_year_id (UUID FK ON DELETE RESTRICT)`, `code (VARCHAR(20))` (misal `A-01` s.d. `A-25`), `name (VARCHAR(100))` — `UNIQUE (academic_year_id, code)`.
- `care_group_shift_assignments`:
  - `id (UUID PK)`, `care_group_id (UUID FK ON DELETE RESTRICT)`, `user_id (UUID FK -> users.id ON DELETE RESTRICT)`
  - `shift_code (VARCHAR(10) NOT NULL CHECK (shift_code IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3')))`
  - `effective_from (DATE NOT NULL)`, `effective_to (DATE NULL)`
  - **Constraints**:
    - `CHECK (effective_to IS NULL OR effective_to >= effective_from)`
    - Partial Unique Index `uq_care_group_active_shift ON (care_group_id, shift_code) WHERE effective_to IS NULL` (menjamin hanya ada 1 Wali Asuh utama aktif per shift per kelompok asuh pada satu waktu).
  - **Index**: `(user_id, shift_code)` dan `(care_group_id, shift_code)`.
- `shift_substitutions` (*Wali Asuh Pengganti Sementara* — `US-003B`):
  - `id (UUID PK)`, `care_group_id (UUID FK ON DELETE RESTRICT)`, `shift_code (VARCHAR(10) NOT NULL CHECK (shift_code IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3')))`
  - `original_user_id (UUID FK -> users.id ON DELETE RESTRICT)`, `substitute_user_id (UUID FK -> users.id ON DELETE RESTRICT)`
  - `substitution_date (DATE NOT NULL)`, `reason (TEXT NOT NULL)`, `approved_by (UUID FK -> users.id ON DELETE RESTRICT)`, `created_at (TIMESTAMPTZ)`.
  - **Constraints**: `CHECK (original_user_id <> substitute_user_id)` dan `UNIQUE (care_group_id, shift_code, substitution_date)`.
  - **Index**: `(substitute_user_id, substitution_date)` untuk pengecekan cepat `canSubmitShiftSession()`.

#### 1.6 `school_settings` (Enforced Singleton)
Konfigurasi global sekolah (dijamin maksimal 1 baris di level DB):
- `id (SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1))`, `school_name (VARCHAR(150) NOT NULL)`, `geofence_lat (DOUBLE PRECISION NOT NULL)`, `geofence_lng (DOUBLE PRECISION NOT NULL)`, `geofence_radius_meters (INT NOT NULL DEFAULT 200 CHECK (geofence_radius_meters BETWEEN 100 AND 300))`, `geofence_policy (VARCHAR(20) NOT NULL DEFAULT 'SOFT_FLAG' CHECK (geofence_policy IN ('SOFT_FLAG', 'STRICT_BLOCK')))`, `sync_window_hours (INT NOT NULL DEFAULT 24 CHECK (sync_window_hours BETWEEN 1 AND 168))`, `updated_by (UUID FK ON DELETE RESTRICT)`, `updated_at (TIMESTAMPTZ)`.

---

### Context 2 — Student Registry & QR Identity (`student-registry`)

#### 2.1 `students`
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** |
| `student_unique_id` | `VARCHAR(30)` | `UNIQUE NOT NULL` (contoh: `SR8-2026-0001` — kunci cetak & integrasi eksternal) |
| `nis` | `VARCHAR(30)` | `NULL` |
| `nisn` | `VARCHAR(20)` | `UNIQUE NULL` |
| `full_name` | `VARCHAR(150)` | `NOT NULL` |
| `short_name` | `VARCHAR(80)` | `NOT NULL` (dipakai untuk roster minimal IndexedDB) |
| `gender` | `CHAR(1)` | `NOT NULL CHECK (gender IN ('L', 'P'))` |
| `birth_place` | `VARCHAR(100)` | `NULL` |
| `birth_date` | `DATE` | `NULL` |
| `religion` | `VARCHAR(30)` | `NULL` |
| `address` | `TEXT` | `NULL` *(tidak pernah masuk IndexedDB)* |
| `photo_storage_path` | `TEXT` | `NULL` *(private bucket, diakses via signed URL)* |
| `guardian_name` | `VARCHAR(150)` | `NULL` *(tidak pernah masuk IndexedDB)* |
| `guardian_relation` | `VARCHAR(50)` | `NULL` |
| `guardian_phone` | `VARCHAR(30)` | `NULL` |
| `emergency_contact` | `VARCHAR(150)` | `NULL` |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'GRADUATED', 'TRANSFERRED', 'INACTIVE'))` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| **Indexes** | — | Composite Index `(updated_at, id)` untuk *stable cursor pagination* Incremental Pull, dan `(status)` untuk filter siswa aktif. |

#### 2.2 `student_enrollments`
Menyimpan riwayat penempatan kelas & kelompok asuh per tahun ajaran tanpa menimpa histori lama.
- `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE RESTRICT)`, `academic_year_id (UUID FK ON DELETE RESTRICT)`, `classroom_id (UUID FK -> classrooms.id ON DELETE RESTRICT)`, `care_group_id (UUID FK -> care_groups.id NULL ON DELETE RESTRICT)`, `is_current (BOOLEAN NOT NULL DEFAULT true)`, `enrolled_at (TIMESTAMPTZ NOT NULL DEFAULT now())`, `updated_at (TIMESTAMPTZ NOT NULL DEFAULT now())`.
- **Constraints**:
  - `UNIQUE (student_id, academic_year_id)`
  - Partial Unique Index `uq_student_single_current_enrollment ON (student_id) WHERE is_current = true` (mencegah siswa tercatat aktif di 2 tahun ajaran sekaligus).
- **Indexes**: `(classroom_id)`, `(care_group_id)`, `(updated_at, id)`. *(Catatan: mutasi kelas/kelompok asuh juga menaikkan `students.updated_at` dalam transaksi yang sama agar Incremental Pull MSGC/Kurikulum langsung mendeteksi perpindahan kelas).*

#### 2.3 `student_qr_cards`
Memisahkan `qr_token` (acak 128-bit) dari `student_unique_id` untuk mencegah pemalsuan QR (`US-007`, `US-010`).
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** |
| `student_id` | `UUID` | `FK -> students.id NOT NULL` |
| `qr_token` | `VARCHAR(64)` | `UNIQUE NOT NULL` (128-bit random opaque token / UUIDv4) |
| `card_version` | `INT` | `NOT NULL DEFAULT 1` |
| `status` | `VARCHAR(15)` | `NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED'))` |
| `issued_by` | `UUID` | `FK -> users.id NOT NULL` |
| `issued_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `revoked_by` | `UUID` | `FK -> users.id NULL` |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` |
| `revoke_reason` | `TEXT` | `NULL` |
| **Constraint** | — | Partial Unique Index `(student_id) WHERE status = 'ACTIVE'` (setiap siswa hanya punya 1 kartu aktif). |

#### 2.4 `parent_student_links` *(Fase 3 — Portal Orang Tua)*
- `parent_user_id (UUID FK -> users.id)`, `student_id (UUID FK -> students.id)`, `relationship (VARCHAR(30))`, `verified_by (UUID FK -> users.id)`, `verified_at (TIMESTAMPTZ)` — **PK `(parent_user_id, student_id)`**.

---

### Context 3 — Attendance & Offline Batch Sync (`attendance`)

#### 3.1 `attendance_sessions`
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** |
| `client_session_id` | `UUID` | `UNIQUE NOT NULL` (*idempotency key* sesi dari PWA) |
| `academic_year_id` | `UUID` | `FK -> academic_years.id NOT NULL` |
| `session_type` | `VARCHAR(20)` | `NOT NULL CHECK (session_type IN ('DAILY_IN', 'DAILY_OUT', 'SUBJECT', 'CARE_SHIFT'))` |
| `session_date` | `DATE` | `NOT NULL` |
| `session_slot` | `SMALLINT` | `NOT NULL DEFAULT 1 CHECK (session_slot >= 1)` *(membedakan sesi mapel yang sama di jam berbeda dalam 1 hari, misal jam ke-1 vs jam ke-6)* |
| `shift_code` | `VARCHAR(10)` | `NULL CHECK (shift_code IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3'))` |
| `classroom_id` | `UUID` | `FK -> classrooms.id NULL ON DELETE RESTRICT` |
| `care_group_id` | `UUID` | `FK -> care_groups.id NULL ON DELETE RESTRICT` |
| `subject_id` | `UUID` | `FK -> subjects.id NULL ON DELETE RESTRICT` |
| `cutoff_time` | `TIME` | `NULL` (batas jam terlambat sesi) |
| `conducted_by` | `UUID` | `FK -> users.id NOT NULL ON DELETE RESTRICT` |
| `started_at` | `TIMESTAMPTZ` | `NOT NULL` |
| `client_submitted_at` | `TIMESTAMPTZ` | `NOT NULL` |
| `server_synced_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `clock_skew_seconds` | `INT` | `NOT NULL DEFAULT 0` (`server_synced_at - client_submitted_at`) |
| `start_lat` / `start_lng` / `start_accuracy_m` | `DOUBLE / DOUBLE / REAL` | `NULL` (GPS saat buka sesi) |
| `sync_lat` / `sync_lng` / `sync_accuracy_m` | `DOUBLE / DOUBLE / REAL` | `NULL` (GPS saat klik Sync) |
| `distance_meters` | `REAL` | `NULL` (hasil kalkulasi `geolib` di server) |
| `location_status` | `VARCHAR(25)` | `NOT NULL CHECK (location_status IN ('VALID', 'OUT_OF_RANGE_FLAGGED', 'NO_GPS'))` |
| `sync_status` | `VARCHAR(25)` | `NOT NULL DEFAULT 'SYNCED' CHECK (sync_status IN ('SYNCED', 'PENDING_ADMIN_APPROVAL', 'VOIDED'))` |
| `voided_by` / `voided_at` / `void_reason` | `UUID / TIMESTAMPTZ / TEXT` | `NULL` (diisi saat `US-012E` Void Sesi) |
| **CHECK Constraints** | — | 1. `(session_type <> 'CARE_SHIFT') OR (care_group_id IS NOT NULL AND shift_code IS NOT NULL)`<br>2. `(session_type <> 'SUBJECT') OR (classroom_id IS NOT NULL AND subject_id IS NOT NULL)`<br>3. `(sync_status <> 'VOIDED') OR (voided_by IS NOT NULL AND voided_at IS NOT NULL AND void_reason IS NOT NULL)` |
| **Indexes** | — | `(session_date DESC, session_type)`, `(conducted_by, session_date DESC)`, `(sync_status) WHERE sync_status = 'PENDING_ADMIN_APPROVAL'`. |

#### 3.2 `attendance_records`
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** |
| `session_id` | `UUID` | `FK -> attendance_sessions.id NOT NULL ON DELETE RESTRICT` |
| `client_scan_id` | `UUID` | `UNIQUE NOT NULL` (*idempotency key* per scan dari IndexedDB) |
| `student_id` | `UUID` | `FK -> students.id NOT NULL ON DELETE RESTRICT` |
| `attendance_date` | `DATE` | `NOT NULL` (denormalisasi terkontrol untuk query analitik & deduplikasi) |
| `session_type` | `VARCHAR(20)` | `NOT NULL CHECK (session_type IN ('DAILY_IN', 'DAILY_OUT', 'SUBJECT', 'CARE_SHIFT'))` |
| `dedup_scope_key` | `VARCHAR(120)` | `NOT NULL` *(kunci deterministik non-null untuk Drizzle `ON CONFLICT` tanpa expression index: `DAILY_IN`, `DAILY_OUT`, `CARE_SHIFT:<shift_code>`, atau `SUBJECT:<subject_id>:<session_slot>`)* |
| `status` | `VARCHAR(20)` | `NOT NULL CHECK (status IN ('PRESENT', 'LATE', 'SICK', 'EXCUSED', 'DISPENSATION', 'ABSENT'))` |
| `method` | `VARCHAR(25)` | `NOT NULL CHECK (method IN ('QR_SCAN', 'MANUAL_FALLBACK', 'MANUAL_CORRECTION'))` |
| `scanned_at` | `TIMESTAMPTZ` | `NOT NULL` *(sudah dikoreksi clock skew oleh server)* |
| `late_minutes` | `INT` | `NOT NULL DEFAULT 0 CHECK (late_minutes >= 0)` |
| `notes` | `TEXT` | `NULL` |
| `evidence_storage_path` | `TEXT` | `NULL` *(surat izin/dokter di private storage)* |
| `record_state` | `VARCHAR(25)` | `NOT NULL DEFAULT 'ACTIVE' CHECK (record_state IN ('ACTIVE', 'PENDING_APPROVAL', 'VOIDED'))` *(selalu disinkronkan secara atomik dengan `attendance_sessions.sync_status` via transaksi / DB trigger)* |
| `recorded_by` | `UUID` | `FK -> users.id NOT NULL ON DELETE RESTRICT` |
| `updated_by` | `UUID` | `FK -> users.id NULL ON DELETE RESTRICT` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

> **Aturan Deduplikasi Multi-Petugas & Kompatibilitas Drizzle ORM**:
> Menggunakan kolom non-null `dedup_scope_key` (bukan expression index `COALESCE(...)`) agar 100% kompatibel dengan Drizzle `.onConflictDoNothing()` serta tidak terblokir oleh sesi yang masih `PENDING_APPROVAL` atau sudah `VOIDED`:
> ```sql
> CREATE UNIQUE INDEX uq_attendance_active_record
> ON attendance_records (student_id, attendance_date, dedup_scope_key)
> WHERE record_state = 'ACTIVE';
> ```
> **Hot-Query Indexes** (mengantisipasi ~200.000 baris/tahun pada 200 siswa × 4 sesi/hari):
> - `(attendance_date DESC, status) WHERE record_state = 'ACTIVE'` — untuk Dashboard Harian & Wakasek.
> - `(student_id, attendance_date DESC) WHERE record_state = 'ACTIVE'` — untuk Profil 360° & *Early Warning* BK/MSGC.
> - `(updated_at, id)` — untuk *Incremental Pull* rekap absensi oleh MSGC/Kurikulum/Kesiswaan.

---

### Context 4 — Student 360° Profile (`student-profile`)

Seluruh tabel di konteks ini menerapkan **Aturan *Single Writer*** melalui kolom `source_app` (default `'simpes-core'`, atau kode aplikasi satelit seperti `'app-msgc-bk'`, `'app-kurikulum'`, `'app-kesiswaan'`) dan `external_ref_id`.

#### 4.1 `achievements`
- `id (UUID PK)`, `student_id (UUID FK)`, `academic_year_id (UUID FK)`, `title (VARCHAR(200))`, `category (VARCHAR(20))` [`ACADEMIC` | `NON_ACADEMIC`], `level (VARCHAR(20))` [`SCHOOL` | `DISTRICT` | `REGENCY` | `PROVINCE` | `NATIONAL` | `INTERNATIONAL`], `rank_or_award (VARCHAR(100))`, `organizer (VARCHAR(150))`, `achieved_date (DATE)`, `certificate_storage_path (TEXT NULL)`, `source_app (VARCHAR(50) DEFAULT 'simpes-core')`, `external_ref_id (VARCHAR(100) NULL)`, `created_by (UUID FK NULL)`, `created_at`, `updated_at`.
- **Constraint**: Partial Unique Index `(source_app, external_ref_id) WHERE external_ref_id IS NOT NULL`.

#### 4.2 `report_cards` & `report_card_scores`
- `report_cards`: `id (UUID PK)`, `student_id (UUID FK)`, `academic_year_id (UUID FK)`, `classroom_id (UUID FK)`, `status (VARCHAR(15))` [`DRAFT` | `FINAL`], `homeroom_notes (TEXT NULL)`, `promotion_status (VARCHAR(50) NULL)`, `average_score (NUMERIC(5,2) NULL)`, `source_app (VARCHAR(50) DEFAULT 'simpes-core')`, `external_ref_id (VARCHAR(100) NULL)`, `finalized_by (UUID FK NULL)`, `finalized_at (TIMESTAMPTZ NULL)`, `created_at`, `updated_at` — `UNIQUE (student_id, academic_year_id)`.
- `report_card_scores`: `id (UUID PK)`, `report_card_id (UUID FK -> report_cards.id ON DELETE CASCADE)`, `subject_id (UUID FK -> subjects.id)`, `numeric_score (NUMERIC(5,2))`, `grade_letter (VARCHAR(4) NULL)`, `competency_description (TEXT NULL)`, `source_app (VARCHAR(50) DEFAULT 'simpes-core')`, `external_ref_id (VARCHAR(100) NULL)`, `updated_by (UUID FK NULL)`, `updated_at` — `UNIQUE (report_card_id, subject_id)`.

#### 4.3 `development_notes`
| Kolom | Tipe | Constraint / Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID` | **PK** |
| `student_id` | `UUID` | `FK -> students.id NOT NULL` |
| `academic_year_id` | `UUID` | `FK -> academic_years.id NOT NULL` |
| `category` | `VARCHAR(25)` | `NOT NULL CHECK (category IN ('ACADEMIC', 'CARE_DORM', 'DISCIPLINE', 'BK_RECOMMENDATION', 'HOMEVISIT'))` |
| `visibility` | `VARCHAR(25)` | `NOT NULL CHECK (visibility IN ('INTERNAL_AUTHORITY', 'LEADERSHIP_ONLY', 'PARENT_VISIBLE'))` |
| `title` | `VARCHAR(200)` | `NOT NULL` |
| `content` | `TEXT` | `NOT NULL` *(catatan Rahasia BK tidak disimpan di sini — tetap 100% di MSGC lokal)* |
| `follow_up_status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'OPEN' CHECK (follow_up_status IN ('OPEN', 'MONITORING', 'RESOLVED'))` |
| `source_app` | `VARCHAR(50)` | `NOT NULL DEFAULT 'simpes-core'` (`'app-msgc-bk'` untuk rekomendasi dari MSGC) |
| `external_ref_id` | `VARCHAR(100)` | `NULL` |
| `author_id` | `UUID` | `FK -> users.id NULL` (`NULL` bila dikirim via API integrasi) |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| **Constraint** | — | Partial Unique Index `(source_app, external_ref_id) WHERE external_ref_id IS NOT NULL`. |

---

### Context 5 — Integration Gateway & Audit (`integration-gateway`)

#### 5.1 `integration_clients` & `integration_api_keys`
- `integration_clients`: `id (UUID PK)`, `code (VARCHAR(50) UNIQUE)` (contoh: `app-msgc-bk`, `app-kurikulum`, `app-kesiswaan`), `name (VARCHAR(120))`, `connection_mode (VARCHAR(20))` [`LOCAL_OUTBOUND` | `CLOUD`], `rate_limit_per_min (INT DEFAULT 60)`, `is_active (BOOLEAN DEFAULT true)`, `created_by (UUID FK)`, `created_at`.
- `integration_api_keys`: `id (UUID PK)`, `client_id (UUID FK -> integration_clients.id)`, `key_prefix (VARCHAR(20))` (contoh: `simpes_live_9f3a`), `key_hash (VARCHAR(64) UNIQUE NOT NULL)` (SHA-256), `scopes (TEXT[] NOT NULL)`, `expires_at (TIMESTAMPTZ NOT NULL)`, `revoked_at (TIMESTAMPTZ NULL)`, `last_used_at (TIMESTAMPTZ NULL)`, `created_by (UUID FK)`, `created_at`.

#### 5.2 `audit_logs` (*Append-Only*)
- `id (UUID PK)`, `actor_type (VARCHAR(25))` [`USER` | `INTEGRATION_CLIENT` | `SYSTEM`], `actor_id (UUID NULL)`, `action (VARCHAR(80) NOT NULL)` (misal `ATTENDANCE_BATCH_SYNC`, `SCOPE_DENIED`, `SESSION_VOIDED`, `API_KEY_ISSUED`, `API_KEY_REVOKED`, `EXTERNAL_BATCH_PUSH`), `entity_type (VARCHAR(50))`, `entity_id (UUID NULL)`, `metadata (JSONB)`, `ip_address (INET NULL)`, `user_agent (TEXT NULL)`, `created_at (TIMESTAMPTZ NOT NULL DEFAULT now())`.
- **Index**: `(created_at DESC)`, `(entity_type, entity_id)`, `(actor_type, actor_id)`.

---

## 4. Ringkasan Urutan Migrasi Fase 1A (Core Pilot)
Untuk mempercepat rilis **Fase 1A**, migrasi Drizzle pertama cukup memprioritaskan 17 tabel inti:
1. **Identity & Scope**: `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `academic_years`, `classrooms`, `care_groups`, `care_group_shift_assignments`, `shift_substitutions`, `school_settings`.
2. **Student & QR**: `students`, `student_enrollments`, `student_qr_cards`.
3. **Attendance & Audit**: `attendance_sessions`, `attendance_records`, `audit_logs`.

Tabel lainnya (`subjects`, `teacher_subject_assignments`, `counselor_scope_assignments`, `achievements`, `report_cards`, `report_card_scores`, `development_notes`, `integration_clients`, `integration_api_keys`, `parent_student_links`) dapat langsung ikut didefinisikan di skema atau diaktifkan bertahap pada **Fase 1B / Fase 2 / Fase 3**.
