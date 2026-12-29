# Product Requirements Document (PRD)
## Sistem Informasi Manajemen Peserta Didik & Sekolah — SR 8 Kabupaten Tangerang

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk (Sementara)** | SIMPES SR 8 (Sistem Informasi Manajemen Peserta Didik & Sekolah) |
| **Instansi Target** | Sekolah Rakyat 8 Kabupaten Tangerang |
| **Versi Dokumen** | v2.0 (Hardened — Siap Desain Skema & Implementasi) |
| **Tanggal** | 29 Desember 2026 |
| **Status** | Hardened & Siap Implementasi (Fase 1A Pilot) |

---

## 1. Ringkasan Eksekutif & Latar Belakang

### 1.1 Latar Belakang
Sekolah Rakyat 8 Kabupaten Tangerang membutuhkan sebuah platform digital terpadu untuk mengelola data peserta didik dan operasional pendidikan secara terstruktur, aman, dan akuntabel. Saat ini, pencatatan kehadiran, data akademik, prestasi, serta catatan pengasuhan dan perkembangan siswa berpotensi tersebar di berbagai berkas terpisah, sehingga menyulitkan koordinasi lintas pihak (Wali Asuh, Wali Kelas, Guru Mata Pelajaran, Guru BK, Wakasek Kurikulum, dan Wakasek Kesiswaan) sekaligus menimbulkan risiko kebocoran data sensitif peserta didik.

### 1.2 Visi Produk
Menyediakan **platform inti (*Core Hub* / *Single Source of Truth*)** bagi profil dan identitas setiap peserta didik di SR 8 Kabupaten Tangerang. Platform ini menangani fondasi utama — **Master Data Siswa & ID Unik, Absensi berbasis QR Code (*Offline Batch Sync*), Kontrol Akses (RBAC + Data Scoping), serta tampilan Profil 360°** — sekaligus menyediakan **API Integrasi Terstandar (`/api/v1`)** agar aplikasi pendamping khusus (seperti aplikasi Wakasek Kurikulum untuk manajemen nilai rinci, atau aplikasi Wakasek Kesiswaan untuk manajemen kesiswaan/lomba/homevisit) dapat terhubung tanpa membebani satu aplikasi web tunggal (*anti-overload*).

### 1.3 Ruang Lingkup Utama (Core Pillars)
1. **Absensi Berbasis QR/Barcode & ID Unik Siswa**: Identifikasi peserta didik yang cepat via kamera HP (*Offline-First Session Batch Sync* + Geofencing).
2. **Manajemen Otoritas & Pembatasan Akses Data (RBAC + Data Scoping)**: Setiap pengguna hanya dapat melihat dan mengelola data peserta didik yang menjadi tanggung jawabnya sesuai pengaturan Admin.
3. **Profil Lengkap Peserta Didik (*Student 360° Profile*)**: Menghimpun profil umum, riwayat absensi, prestasi, nilai rapor, dan catatan perkembangan siswa dalam satu halaman terintegrasi — baik yang diinput langsung maupun yang disinkronkan dari aplikasi pendamping.
4. **Gerbang Integrasi API (*External App Integration Hub*)**: Menyediakan API terautentikasi (*scoped API Key*) dan *webhook* agar aplikasi unit kerja lain (Kurikulum, Kesiswaan, dll.) dapat membaca master siswa/absensi dan mengirimkan data ringkasan (nilai, prestasi, pembinaan) secara aman.

### 1.4 Skala Operasional Awal & Proyeksi (SR 8 Kabupaten Tangerang)
- **Peserta Didik**: ~200 siswa aktif (proyeksi bertambah setiap tahun ajaran baru).
- **Rombongan Belajar**: 8 kelas (~25 siswa/kelas, bertambah seiring pertumbuhan siswa).
- **Staf Guru**: 18 orang (mencakup Guru Mapel, Wali Kelas, Guru BK, Wakasek Kurikulum, dan Wakasek Kesiswaan — dengan kemungkinan rangkap peran).
- **Wali Asuh**: 60 orang dengan pola kerja **3 shift bergantian** (rasio **1 Wali Asuh : 8 siswa per shift**).
- **Perangkat & Jangkauan**: Menggunakan **kamera HP masing-masing petugas** melalui **Web + PWA (Progressive Web App)** yang dibatasi pada lingkup area sekolah melalui **Geofencing (radius 100–300 meter, dapat dikonfigurasi Admin)**.

---

## 2. Tujuan Produk, North Star Metric & KPI

### 2.1 North Star Metric
> **Persentase sesi kehadiran harian & shift asrama yang tersinkronisasi lengkap dalam ≤ 30 menit setelah jam sesi berakhir** (Target Pilot Fase 1A: **≥ 90%**, Target Stabil: **≥ 95%**).

### 2.2 Metrik Keberhasilan Pendukung (KPI)

| Tujuan | Metrik Keberhasilan (KPI) | Target Awal (MVP) |
| :--- | :--- | :--- |
| **Efisiensi Pencatatan Kehadiran** | Waktu rata-rata pemindaian (*scan*) per siswa | < 2 detik per siswa |
| **Akurasi Data Kehadiran** | Penurunan kesalahan input / duplikasi absensi manual | ≥ 95% absensi tercatat via barcode |
| **Keamanan & Privasi Data** | Insiden akses data lintas otoritas yang tidak sah | 0 insiden (*zero unauthorized access*) |
| **Keterpaduan Profil Siswa** | Kelengkapan 5 komponen profil siswa aktif di sistem | 100% siswa memiliki ID Unik & Profil Umum di Fase 1; 100% 5 komponen terisi di Fase 2 |
| **Adopsi Pengguna Internal** | Persentase staf (Wali Asuh, Wali Kelas, Guru, BK, Wakasek) aktif memakai sistem setiap pekan | ≥ 85% staf aktif dalam 1 bulan pasca peluncuran |

---

## 3. Aktor, Peran, dan Matriks Otoritas Akses

Sistem menerapkan **dua lapis kontrol akses** yang seluruhnya dapat dikonfigurasi oleh **Admin**:
1. **Lapis 1 — Hak Akses Fitur (*Role-Based Access Control / RBAC*)**: Menentukan modul dan aksi apa yang boleh dilakukan (Lihat, Tambah, Ubah, Hapus, Ekspor).
2. **Lapis 2 — Lingkup Otoritas Data (*Scope-Based Access Control / Data Scoping*)**: Menentukan *siswa mana saja* yang datanya dapat diakses oleh akun tersebut (misalnya: hanya siswa dalam kelompok asuh tertentu, kelas tertentu, atau seluruh sekolah).

> **Catatan Fleksibilitas:** Satu individu di sekolah dapat memiliki lebih dari satu peran (misalnya: seorang Guru Mapel sekaligus menjadi Wali Kelas atau Wali Asuh). Sistem harus mendukung **multi-role per akun** dengan penggabungan (*union*) hak akses sesuai lingkup masing-masing peran.

### 3.1 Definisi Peran (Roles)

| Peran | Deskripsi Tanggung Jawab | Lingkup Data Default (*Data Scope*) |
| :--- | :--- | :--- |
| **Admin** | Pengelola sistem, akun pengguna, konfigurasi peran/izin, penugasan otoritas data, master data siswa, pencetakan kartu barcode, dan pemantauan audit log. | Seluruh sistem (namun akses ke isi catatan konseling rahasia BK disarankan dibatasi/diaudit ketat sesuai kebijakan sekolah). |
| **Wali Asuh** | Pendamping pengasuhan/keseharian/asrama peserta didik pada kelompok asuh tertentu dengan pola kerja **3 shift bergantian** (1 Wali Asuh : 8 siswa per shift). | **Read Scope**: seluruh siswa dalam kelompok asuhnya (termasuk catatan lintas shift untuk serah terima/*handover*). **Write/Session Scope**: hanya pada jadwal shift tugasnya (atau shift pengganti sementara yang disetujui Admin). |
| **Wali Kelas** | Penanggung jawab administrasi, kehadiran, nilai rapor, dan pembinaan siswa dalam satu rombongan belajar (kelas). | Hanya siswa di **kelas** yang diampunya pada tahun ajaran aktif. |
| **Guru Mapel** | Pengajar mata pelajaran tertentu pada satu atau lebih kelas. | Hanya siswa di **kelas & mata pelajaran** yang ditugaskan oleh Admin. |
| **Guru BK** | Pembimbing konseling, pemantau kesejahteraan psikososial, perilaku, dan deteksi dini masalah kehadiran siswa. | Siswa pada **tingkat/kelas binaan** (atau seluruh siswa jika ditugaskan oleh Admin). |
| **Wakasek Kurikulum** | Pemantau dan pengelola aspek akademik, pembelajaran, absensi KBM, serta capaian nilai rapor lintas kelas. | Seluruh siswa (**lintas kelas**), fokus pada modul akademik, rapor, dan rekap kehadiran. |
| **Wakasek Kesiswaan** | Pemantau dan pengelola aspek kedisiplinan, kehadiran harian, prestasi, dan pembinaan kesiswaan lintas kelas. | Seluruh siswa (**lintas kelas**), fokus pada modul absensi, prestasi, profil umum, dan pembinaan. |

### 3.2 Matriks Hak Akses Default (Dapat Disesuaikan Admin)

Keterangan: `C` = Create, `R` = Read, `U` = Update, `D` = Delete, `E` = Export, `-` = Tidak Ada Akses.

| Modul / Data Siswa | Admin | Wali Asuh | Wali Kelas | Guru Mapel | Guru BK | Wakasek Kurikulum | Wakasek Kesiswaan |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Profil Umum Siswa** | C, R, U, D | R *(asuhan)* | R, U* *(kelas)* | R terbatas *(kelas ajar)* | R *(binaan)* | R *(semua)* | R *(semua)* |
| **ID Unik & Barcode** | C, R, U, D | R *(asuhan)* | R *(kelas)* | - | R *(binaan)* | R *(semua)* | R *(semua)* |
| **Absensi (Scan & Log)** | C, R, U, D, E | C, R, U* *(asuhan)* | C, R, U*, E *(kelas)* | C, R *(sesi mapel)* | R, E *(binaan)* | R, E *(semua)* | R, U*, E *(semua)* |
| **Prestasi Siswa** | C, R, U, D | C, R, U *(asuhan)* | C, R, U *(kelas)* | C, R *(mapel/lomba)* | R *(binaan)* | R, E *(semua)* | C, R, U, D, E *(semua)* |
| **Nilai Rapor** | C, R, U, D, E | R *(asuhan, opsional)* | C, R, U, E *(kelas)* | C, R, U *(mapel ajar)* | R *(binaan)* | R, U*, E *(semua)* | R *(semua, opsional)* |
| **Catatan Perkembangan (Umum/Akademik/Pengasuhan)** | R *(audit)* | C, R, U *(asuhan)* | C, R, U *(kelas)* | C, R *(mapel ajar)* | C, R, U *(binaan)* | R *(akademik)* | R, C *(kesiswaan)* |
| **Catatan Konseling Rahasia (BK)** | - *(atau audit metadata)* | - | - *(ringkasan saja jika diizinkan)* | - | C, R, U, D *(binaan)* | - | - *(ringkasan jika eskalasi)* |
| **Manajemen User & Otoritas** | C, R, U, D | - | - | - | - | - | - |

*\*Catatan: Tanda `*` berarti aksi `Update` terbatas pada kolom/kondisi tertentu (misalnya koreksi status izin/sakit atau pembaruan kontak darurat) dan tercatat pada Audit Log.*

---

## 4. Kebutuhan Fungsional (Functional Requirements)

### 4.1 Modul 1 — Identitas Unik & QR/Barcode Peserta Didik
- **FR-1.1 Generasi ID Unik & QR Token Terpisah**: Setiap peserta didik mendapatkan dua pengenal permanen:
  1. `student_unique_id` (format terbaca manusia, misal `SR8-2026-0001`) untuk pencarian & tampilan cetak.
  2. `qr_token` (string acak 128-bit / UUIDv4 *opaque*, tidak berurutan dan tidak dapat ditebak) yang disematkan pada gambar QR Code untuk mencegah pemalsuan kartu (*titip absen*).
- **FR-1.2 Pembuatan QR Code (Utama)**: Karena pemindaian dilakukan melalui **kamera HP masing-masing petugas**, format utama adalah **QR Code** dari `qr_token` dengan *error correction* level M/Q. Teks `student_unique_id` dicetak di bawah QR sebagai referensi visual.
- **FR-1.3 Cetak Kartu Absensi / Pelajar (Client-Side Print)**: Admin dapat mencetak kartu QR satuan maupun massal (200 siswa / per kelas / per kelompok asuh) menggunakan **tata letak cetak sisi klien (*client-side vector print* `@page` + QR SVG / `pdf-lib` client)** sehingga bebas dari batas timeout serverless dan menghasilkan QR tajam siap cetak.
- **FR-1.4 Penggantian & Invalidasi Kartu**: Apabila kartu siswa hilang atau rusak, Admin dapat menerbitkan ulang `qr_token` baru dan menonaktifkan (*revoke*) `qr_token` lama secara instan tanpa mengubah `student_unique_id`.

### 4.2 Modul 2 — Sistem Absensi Berbasis QR/Barcode (*Offline-First Session Batch Sync* & Geofencing)
- **FR-2.1 Pemindaian Kamera HP Secara Lokal (Zero API Hit per Scan & Data Minimization)**:
  - Saat petugas membuka sesi absensi, perangkat (PWA) memanfaatkan *cache* lokal daftar siswa dalam lingkup otoritasnya (**IndexedDB**) dengan prinsip **minimisasi data**: hanya menyimpan `student_id`, `qr_token`, `short_name`, `class_name`, dan `care_group_id` (**tanpa** data keluarga, alamat, catatan BK, ataupun foto siswa di storage lokal; antarmuka scan offline menampilkan inisial/avatar warna).
  - Seluruh cache IndexedDB wajib **terhapus otomatis (*auto-wipe*)** saat pengguna logout atau saat server mengembalikan `401 Unauthorized` (akun dinonaktifkan).
  - Setiap scan QR divalidasi lokal (< 100 ms) tanpa hit API satu per satu.
- **FR-2.2 Pengemasan Sesi, *Partial Success Sync* & Pengingat Akhir Shift**:
  - Hasil scan disimpan sebagai draf persisten di IndexedDB. Banner pengingat mencolok tampil bila ada sesi yang belum disinkronkan (*End-of-Shift Sync Reminder*).
  - Saat petugas menekan **"Selesaikan & Sinkronkan Sesi"**, seluruh paket dikirim dalam **1 permintaan API batch** berisi `client_scan_id` (UUID *idempotency key*), `scanned_at`, dan `client_submitted_at` (untuk koreksi *clock skew*).
  - **Partial Success Handling**: Jika di dalam 1 batch terdapat entri bermasalah (misal kartu siswa sudah di-revoke atau siswa berstatus `Mutasi`), server tetap menyimpan seluruh entri valid dan mengembalikan daftar entri yang ditolak beserta alasannya (`rejected_items`) agar tidak menggagalkan satu sesi penuh.
- **FR-2.3 Fallback Manual Check-in (Siswa Lupa/Tidak Membawa Kartu)**:
  - Dalam mode offline sesi yang sama, petugas dapat memilih siswa dari daftar lokal lalu menandainya `Hadir (Tanpa Kartu)` (`method = MANUAL_FALLBACK`) lengkap dengan keterangan singkat, agar antrean absensi tetap berjalan lancar.
- **FR-2.4 Validasi Lokasi (*Geofencing* Area Sekolah)**:
  - Mengambil koordinat GPS hanya 2x per sesi (saat buka sesi & saat kirim sync) dan divalidasi server-side (Haversine) terhadap koordinat SR 8 Kabupaten Tangerang (**radius 100–300 meter**, dikonfigurasi Admin).
  - Mendukung mode **Soft Flag** (*default* untuk toleransi sinyal GPS indoor/asrama: data tersimpan dengan tanda `OUT_OF_RANGE_FLAGGED`) dan mode **Strict Block**.
- **FR-2.5 Jenis Sesi Absensi, Shift Wali Asuh & Pembatalan Sesi**:
  - Mendukung: **Absensi Harian Sekolah**, **Absensi Mata Pelajaran**, dan **Absensi Pengasuhan/Asrama per Shift** (Shift 1/2/3).
  - Mendukung fitur **Void / Koreksi Metadata Sesi** (tercatat di Audit Log) apabila petugas salah memilih shift/kelas dan terlanjur melakukan sync.
- **FR-2.6 Aturan Status, Anti-Duplikasi, Koreksi Manual & Rekap Ekspor**:
  - Deteksi otomatis `Hadir` / `Terlambat` dan pencegahan *double scan* di sisi lokal maupun server.
  - Pencatatan `Sakit (S)`, `Izin (I)`, `Dispensasi (D)`, `Alpha (A)` dengan keterangan (serta unggahan bukti pada Fase 1B), rekap terfilter sesuai otoritas, dan ekspor CSV/Excel (Fase 1A) serta PDF (Fase 1B).

### 4.3 Modul 3 — Profil Lengkap Peserta Didik (*Student 360° Profile*)
Halaman profil siswa menampilkan tab/bagian terstruktur sesuai hak akses pengguna yang login:
1. **Profil Umum Siswa**:
   - Data identitas: ID Unik, NIS, NISN, nama lengkap, foto profil, jenis kelamin, tempat/tanggal lahir, agama, alamat domisili.
   - Data penempatan: Tahun ajaran aktif, kelas saat ini, Wali Kelas, kelompok asuh, Wali Asuh, status keaktifan (Aktif / Lulus / Mutasi / Nonaktif).
   - Data keluarga & darurat: Nama orang tua/wali, hubungan, nomor telepon kontak darurat, informasi kebutuhan khusus/kesehatan dasar (opsional, akses terbatas).
2. **Riwayat Absensi**:
   - Ringkasan metrik kehadiran semester berjalan (% Hadir, jumlah Terlambat, Sakit, Izin, Alpha).
   - Daftar riwayat log absensi harian/mapel/asrama dengan filter rentang tanggal.
3. **Prestasi Siswa**:
   - Pencatatan prestasi akademik maupun non-akademik: nama kegiatan/lomba, kategori, tingkat (Sekolah, Kecamatan, Kabupaten, Provinsi, Nasional, Internasional), peringkat/capaian, tanggal, penyelenggara, dan lampiran sertifikat/foto (PDF/JPG/PNG).
4. **Nilai Rapor**:
   - Pengelompokan berdasarkan Tahun Ajaran dan Semester (Ganjil/Genap).
   - Daftar mata pelajaran, nilai angka/predikat, deskripsi capaian kompetensi, catatan wali kelas, dan status kenaikan kelas/kelulusan.
   - Dukungan impor massal nilai (template Excel/CSV) dan tampilan ringkas untuk pemantauan tren nilai lintas semester.
5. **Catatan Perkembangan Siswa**:
   - Pencatatan log perkembangan kronologis dengan **kategori**: `Akademik`, `Pengasuhan/Asrama`, `Perilaku & Kedisiplinan`, `Bimbingan & Konseling (BK)`, serta `Homevisit/Komunikasi Wali`.
   - **Tingkat Kerahasiaan (*Visibility Level*)**:
     - `Internal Otoritas Siswa`: Dapat dibaca oleh pihak yang memiliki otoritas atas siswa tersebut (Wali Asuh, Wali Kelas, BK, Wakasek terkait).
     - `Terbatas BK & Pimpinan`: Hanya dapat dibaca oleh Guru BK (dan pimpinan tertentu bila dieskalasi).
     - `Rahasia BK`: Hanya dapat dibaca oleh Guru BK yang berwenang.
   - Mendukung tindak lanjut (*follow-up status*: Terbuka / Dalam Pemantauan / Selesai).

### 4.4 Modul 4 — Panel Admin & Pengaturan Otoritas Dinamis
- **FR-4.1 Manajemen Pengguna**: Membuat, mengedit, menonaktifkan akun staf, menetapkan satu atau lebih peran, serta fitur reset kata sandi.
- **FR-4.2 Konfigurasi Matriks Izin (*Permission Matrix*)**: Admin dapat mengaktifkan atau menonaktifkan izin spesifik per peran (misal: mengatur apakah Wali Asuh boleh melihat Nilai Rapor atau tidak, atau apakah Wakasek Kesiswaan boleh mengedit data prestasi).
- **FR-4.3 Manajemen Penugasan Otoritas Data (*Scope Mapping* & Pengganti Shift)**:
  - Memetakan **Wali Asuh ↔ Kelompok Asuh (8 siswa) + Shift (Shift 1 / 2 / 3)** dengan pemisahan *Read Scope* (kontinuitas lintas shift) vs *Write Scope* (sesuai jadwal shift).
  - Mendukung **Penugasan Wali Asuh Pengganti Sementara (*Substitute Shift*)** berbatas tanggal/shift apabila Wali Asuh utama berhalangan mendadak.
  - Memetakan **Wali Kelas ↔ Kelas** per tahun ajaran.
  - Memetakan **Guru Mapel ↔ Kelas & Mata Pelajaran**.
  - Memetakan **Guru BK ↔ Kelas/Tingkat/Siswa Binaan**.
  - Memetakan **Wakasek Kurikulum & Wakasek Kesiswaan ↔ Lingkup Sekolah**.
  - Mengatur **Koordinat & Radius Geofencing Sekolah** (100–300 meter) serta kebijakan validasi lokasi (*Soft Flag* vs *Strict Block*).
- **FR-4.4 Manajemen Tahun Ajaran & Kenaikan Kelas**: Mendukung pergantian semester/tahun ajaran tanpa menghapus riwayat absensi, rapor, dan catatan tahun sebelumnya.
- **FR-4.5 Audit Log**: Mencatat secara otomatis aktivitas kritis (login gagal, perubahan hak akses, perubahan data profil/nilai/absensi, ekspor data, akses catatan sensitif, serta pemanggilan API integrasi dari aplikasi eksternal).
- **FR-4.6 Manajemen Aplikasi Terhubung & API Key (*Integration Hub*)**:
  - Admin dapat mendaftarkan aplikasi eksternal/lokal resmi sekolah (misalnya: `MSGC — Aplikasi BK Lokal`, `Aplikasi Kurikulum / E-Rapor`, `Aplikasi Kesiswaan`).
  - Menerbitkan **API Key ber-scope terbatas** (misal `app-msgc-bk` → `students:read`, `attendance:read`, `development_notes:write`; `app-kurikulum` → `students:read`, `attendance:read`, `report_cards:write`).
  - Fitur *rotate* dan *revoke* API Key kapan saja serta pemantauan log permintaan API per aplikasi.

### 4.6 Modul 6 — API Integrasi Antar-Aplikasi (Eksternal & Lokal)
- **FR-6.1 Sinkronisasi Master & Absensi (*Pull API*)**: Aplikasi satelit berizin (termasuk **MSGC lokal**) dapat menarik daftar siswa, kelas, kelompok asuh, dan rekap absensi menggunakan filter perubahan terbaru (`updated_since`) dengan *cursor pagination*. Khusus untuk aplikasi lokal seperti MSGC (di dalam LAN sekolah), seluruh koneksi dilakukan **outbound dari lokal ke cloud SIMPES** sehingga tidak perlu membuka port publik di jaringan sekolah.
- **FR-6.2 Pengiriman Data Massal & Aturan *Single Writer* (*Batch Push API*)**:
  - **MSGC (Aplikasi BK Lokal)** dapat mendorong **ringkasan rekomendasi pembinaan non-rahasia** (yang dipilih eksplisit oleh Guru BK untuk dibagikan) ke Profil 360° siswa dengan `source_app = "app-msgc-bk"`. Seluruh detail konseling rahasia, asesmen AKPD/DCM, dan kotak curhat tetap berada 100% di server lokal MSGC (*Privacy by Architecture*).
  - Aplikasi Wakasek Kurikulum dapat mengirim ringkasan **Nilai Rapor** secara *batch* (maks. 500 record/request, idempotent menggunakan `source_app` + `external_ref_id`).
  - Aplikasi Wakasek Kesiswaan dapat mengirim data **Prestasi** atau **Catatan Pembinaan Kesiswaan** secara *batch* agar otomatis tampil di Profil 360° siswa.
  - **Aturan *Single Writer* (Anti *Split-Brain*)**: Record yang memiliki `source_app != 'simpes-core'` bersifat **Read-Only di UI SIMPES Core** dengan label asal aplikasi (*"Sumber: MSGC BK / Aplikasi Kurikulum — ubah di aplikasi asal"*).
- **FR-6.3 Rate Limiting & Webhook Asinkron**:
  - Setiap API Key dibatasi kuota (*rate limit*, misal 60 request/menit) untuk melindungi kuota serverless gratis dari bug *looping* di aplikasi satelit.
  - Webhook event (`student.created`, `student.status_changed`, `attendance.session.synced`) bersifat **opsional lanjutan** dan wajib menggunakan pola **Transactional Outbox + antrean asinkron** (tidak pernah dijalankan secara *blocking* di dalam request absensi).

### 4.5 Modul 5 — Dashboard & Pemantauan
- **Dashboard Adaptif per Peran**:
  - **Wali Kelas / Wali Asuh**: Daftar siswa asuh/kelas yang belum absen hari ini, ringkasan kehadiran harian, catatan perkembangan yang perlu ditindaklanjuti.
  - **Guru BK**: Daftar peringatan dini (*early warning*) siswa dengan ketidakhadiran/keterlambatan beruntun (misal ≥ 3 hari berturut-turut), daftar kasus konseling aktif.
  - **Wakasek Kurikulum**: Rekap kehadiran KBM lintas kelas, progres pengisian nilai rapor oleh guru mapel, rata-rata capaian akademik per kelas.
  - **Wakasek Kesiswaan**: Statistik kehadiran sekolah harian/bulanan, daftar siswa dengan tingkat alpha/terlambat tertinggi, rekap prestasi terbaru.
  - **Admin**: Status kesehatan data (siswa belum punya barcode/kelas/wali asuh), jumlah akun aktif, ringkasan log aktivitas terbaru.

---

## 5. Kebutuhan Non-Fungsional (Non-Functional Requirements)

| Aspek | Kebutuhan |
| :--- | :--- |
| **Keamanan & Privasi** | - Seluruh komunikasi wajib menggunakan HTTPS/TLS.<br>- Kata sandi di-hash kuat (`Argon2`/`bcrypt` via Supabase Auth).<br>- **Centralized Authorization Guard**: Semua API route wajib memanggil lapisan otorisasi terpusat (`requireScope()`) karena Drizzle mengakses PostgreSQL langsung; wajib dilengkapi **automated IDOR test suite** di CI.<br>- **IndexedDB Data Minimization & Auto-Wipe**: Tidak menyimpan data keluarga, catatan BK, atau foto siswa di storage lokal HP pribadi; otomatis hapus saat logout / `401`.<br>- **Proteksi Catatan BK**: UI Admin tidak dapat membaca konten `Rahasia BK` (hanya metadata audit); enkripsi kolom konten BK di level aplikasi direkomendasikan di Fase 2.<br>- **Protected Media**: URL berkas lampiran wajib memakai *signed URL* berbatas waktu. |
| **Performa** | - Respons pemindaian barcode ke pencatatan database < 1 detik pada koneksi normal.<br>- Mendukung beban puncak pagi hari (misalnya 100–500 siswa melakukan scan dalam rentang 30 menit). |
| **Usabilitas & Perangkat** | - Desain antarmuka responsif (*mobile-friendly* untuk pemindaian kamera HP oleh Wali Asuh/Guru Mapel, serta optimal di layar desktop untuk Admin/Wakasek).<br>- Mode *scan* menyediakan umpan balik visual besar (Hijau = Berhasil, Kuning = Terlambat/Sudah Scan, Merah = Barcode Tidak Dikenali) dan bunyi notifikasi agar petugas tidak perlu terus menatap detail layar. |
| **Reliabilitas & Backup** | - Pencadangan (*backup*) basis data otomatis harian.<br>- Ekspor data dalam format standar terbuka (CSV/XLSX/PDF) agar sekolah tidak terkunci pada vendor (*no lock-in*). |
| **Keterpeliharaan** | - Struktur arsitektur modular agar penambahan modul baru di masa depan (misalnya modul Homevisit, Manajemen Asrama, atau Portal Orang Tua) tidak merusak modul inti. |

---

## 6. Gambaran Model Data Konseptual

Berikut entitas inti yang dibutuhkan sistem untuk mendukung seluruh kebutuhan di atas:

```mermaid
erDiagram
    ACADEMIC_YEAR ||--o{ CLASSROOM : contains
    ACADEMIC_YEAR ||--o{ USER_SCOPE_ASSIGNMENT : scoped_by
    USER ||--o{ USER_ROLE : has
    ROLE ||--o{ USER_ROLE : assigned_to
    ROLE ||--o{ ROLE_PERMISSION : grants
    PERMISSION ||--o{ ROLE_PERMISSION : included_in
    USER ||--o{ USER_SCOPE_ASSIGNMENT : assigned_scope

    CLASSROOM ||--o{ STUDENT_ENROLLMENT : has
    CARE_GROUP ||--o{ STUDENT_ENROLLMENT : groups
    STUDENT ||--o{ STUDENT_ENROLLMENT : enrolled_in
    STUDENT ||--o{ STUDENT_BARCODE_CARD : owns
    STUDENT ||--o{ ATTENDANCE_RECORD : has
    ATTENDANCE_SESSION ||--o{ ATTENDANCE_RECORD : records

    STUDENT ||--o{ ACHIEVEMENT : earns
    STUDENT ||--o{ REPORT_CARD : receives
    REPORT_CARD ||--o{ REPORT_CARD_SCORE : contains
    STUDENT ||--o{ DEVELOPMENT_NOTE : has
    USER ||--o{ DEVELOPMENT_NOTE : authors
    USER ||--o{ AUDIT_LOG : triggers
```

---

## 7. Pentahapan Pengembangan (Roadmap Rilis)

### Fase 1A — Core Pilot (Target 2–3 Minggu — Siap Uji Lapangan SR 8)
- Autentikasi pengguna, peran dasar, *Centralized Authorization Guard* (`requireScope()`), dan penugasan otoritas data (8 kelas + 25 kelompok asuh 3 shift + *Substitute Shift* sementara).
- Master data peserta didik (~200 siswa, impor CSV), `student_unique_id` + `qr_token` (128-bit opaque), dan cetak kartu QR sisi klien (*client-side vector print*).
- PWA QR Scanner lokal (IndexedDB *data minimization* + *auto-wipe*) untuk **Absensi Harian & Shift Asrama**, *Fallback Manual Check-in* (lupa kartu), **Session Batch Sync** (*partial success*), **Geofencing Soft-Flag** (100–300m), dan pengingat *End-of-Shift Sync*.
- Rekap absensi + ekspor CSV, Profil Umum Siswa + Riwayat Absensi, dan Dashboard Harian.

### Fase 1B — Penyempurnaan MVP
- Sesi khusus Guru Mata Pelajaran (`US-014`).
- Unggah lampiran bukti Izin/Sakit dengan *signed URL* (`US-016`, `US-033`).
- Pembatalan (*Void*) / koreksi metadata sesi salah pilih (`US-012E`).
- Manajemen Tahun Ajaran, pergantian semester & kenaikan kelas (`US-006`), serta ekspor rekap PDF.

### Fase 2 — Profil 360°, API Hub & Analitik Pimpinan
- Modul Prestasi Siswa (termasuk unggah sertifikat).
- Modul Nilai Rapor (input per mapel, impor massal, rekap semester).
- Modul Catatan Perkembangan Siswa dengan level kerahasiaan (`Rahasia BK` + enkripsi kolom konten opsional).
- **API Integration Hub (`/api/v1`)**: Manajemen *Scoped API Key* (SHA-256), *Rate Limiting*, Incremental Pull, Batch Push (maks. 500 record) dengan aturan *Single Writer* untuk Aplikasi Kurikulum & Kesiswaan.
- Konfigurasi matriks izin dinamis oleh Admin, Audit Log lengkap, Dashboard Wakasek, dan *Early Warning* BK.

### Fase 3 — Portal Orang Tua & Pengayaan Operasional
- **Portal Orang Tua / Wali Murid (*Read-Only*)**: Akses terbatas khusus untuk melihat rekap profil anaknya sendiri (Profil Umum, Rekap Absensi, Prestasi, Nilai Rapor, dan catatan perkembangan non-rahasia). Catatan internal/rahasia BK tetap tertutup.
- Outgoing Webhooks asinkron (pola *Transactional Outbox* + queue) bila dibutuhkan aplikasi satelit.
- Notifikasi otomatis (WhatsApp/Email/Push PWA) saat siswa Alpha atau Terlambat beruntun, serta integrasi format dokumen SR 8 (Homevisit / Kemensos / Dapodik).

---

## 8. Asumsi, Risiko, dan Keputusan Teknis

### 8.1 Risiko Utama & Mitigasi
1. **Kebocoran Data Sensitif Siswa (Catatan BK / Data Keluarga)**: Dimigasi dengan penegakan *scope* di level backend, pemisahan level kerahasiaan catatan, *signed URL* untuk berkas, dan audit log.
2. **Data Absensi Lokal Belum Tersinkronisasi (HP Mati / Lupa Klik Sync)**: Dimigasi dengan penyimpanan persisten di **IndexedDB**, banner peringatan persisten untuk sesi yang belum di-sync, serta *idempotency key* agar retry aman tanpa duplikasi.
3. **Ketidakakuratan GPS di Dalam Ruangan/Asrama (Geofencing)**: Dimigasi dengan mempertimbangkan nilai `accuracy` GPS dan opsi mode *soft-flag* (tetap tersimpan dengan tanda `Di Luar Radius` untuk verifikasi Admin) dibanding memblokir total saat sinyal satelit lemah.
4. **Kartu QR Hilang / Rusak / Titip Absen**: Dimigasi dengan `qr_token` acak 128-bit (tidak bisa ditebak), verifikasi langsung oleh petugas di lokasi, fitur cetak ulang & invalidasi kartu lama (`US-010`), serta *Fallback Manual Check-in* (`US-012D`) di dalam sesi offline.

### 8.2 Keputusan Arsitektur & Referensi Lanjutan
Rincian pemilihan *tech stack* serverless gratisan, alur teknis *Batch Sync*, perhitungan kapasitas free tier untuk 200 siswa & 78+ staf, serta skema entitas dijabarkan pada [ARCHITECTURE.md](./ARCHITECTURE.md).
