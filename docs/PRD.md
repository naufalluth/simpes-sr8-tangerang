# Product Requirements Document (PRD)
## Sistem Informasi Manajemen Peserta Didik & Sekolah — SR 8 Kabupaten Tangerang

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk (Sementara)** | SIMPES SR 8 (Sistem Informasi Manajemen Peserta Didik & Sekolah) |
| **Instansi Target** | Sekolah Rakyat 8 Kabupaten Tangerang |
| **Versi Dokumen** | v1.2 (Core Hub & API-First untuk Ekosistem Aplikasi SR 8) |
| **Tanggal** | 29 Desember 2026 |
| **Status** | Terverifikasi Stakeholder (Siap Desain Skema & Scaffolding) |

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

## 2. Tujuan Produk & Metrik Keberhasilan (KPI)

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
| **Wali Asuh** | Pendamping pengasuhan/keseharian/asrama peserta didik pada kelompok asuh tertentu dengan pola kerja **3 shift bergantian** (1 Wali Asuh : 8 siswa per shift). | Hanya siswa dalam **kelompok asuh** & **jadwal shift** yang ditugaskan oleh Admin. |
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
- **FR-1.1 Generasi ID Unik Otomatis**: Setiap peserta didik yang didaftarkan mendapatkan `student_unique_id` permanen dan unik secara global di dalam platform (contoh format: `SR8-2026-0001`), terpisah dari NIS/NISN agar tetap konsisten apabila NIS/NISN belum terbit atau berubah.
- **FR-1.2 Pembuatan QR Code (Utama) & Barcode**: Karena pemindaian dilakukan melalui **kamera HP masing-masing petugas**, format utama yang digunakan adalah **QR Code** (lebih cepat terbaca kamera HP di berbagai sudut/pencahayaan dan memiliki *error correction* bila kartu lecet). Teks ID Unik tetap dicetak di bawah QR Code sebagai fallback input manual.
- **FR-1.3 Cetak Kartu Absensi / Pelajar**: Admin dapat mencetak kartu QR/barcode secara satuan maupun massal (per kelas/kelompok asuh) dalam format siap cetak (PDF) yang menampilkan foto siswa, nama, ID Unik, dan QR Code.
- **FR-1.4 Penggantian & Invalidasi Kartu**: Apabila kartu siswa hilang atau rusak, Admin dapat menerbitkan ulang kartu. Token QR lama dapat dinonaktifkan (*revoke*) untuk mencegah penyalahgunaan.

### 4.2 Modul 2 — Sistem Absensi Berbasis QR/Barcode (*Offline-First Session Batch Sync* & Geofencing)
- **FR-2.1 Pemindaian Kamera HP Secara Lokal (Zero API Hit per Scan)**:
  - Saat petugas membuka sesi absensi, perangkat (PWA) memanfaatkan *cache* lokal daftar siswa dalam lingkup otoritasnya (**IndexedDB**).
  - Setiap kali QR Code siswa dipindai melalui kamera HP, validasi identitas, tampilan nama/foto siswa, dan pencatatan waktu scan dilakukan **100% lokal di perangkat** (< 100 ms, tanpa menembak API satu per satu).
- **FR-2.2 Pengemasan Sesi & Sinkronisasi Massal (*Session Batch Sync*)**:
  - Seluruh hasil scan dalam satu sesi disimpan sementara sebagai draf sesi di IndexedDB perangkat (aman meski browser tertutup/refresh).
  - Ketika sesi selesai, petugas menekan **"Selesaikan & Sinkronkan Sesi"** untuk mengirim seluruh paket data sesi dalam **1 permintaan API batch** ke server.
  - Setiap entri scan membawa `client_scan_id` (UUID *idempotency key*) dan `scanned_at` agar sinkronisasi ulang (*retry*) tidak pernah menimbulkan duplikasi data.
- **FR-2.3 Validasi Lokasi (*Geofencing* Area Sekolah)**:
  - Saat petugas memulai sesi dan/atau mengirim sinkronisasi, aplikasi mengambil koordinat GPS perangkat (`Geolocation API`) dan memvalidasinya di server terhadap titik koordinat pusat SR 8 Kabupaten Tangerang dalam radius yang dapat diatur Admin (**default 100–300 meter**).
  - Menyediakan toleransi akurasi GPS (*GPS accuracy radius*) untuk kondisi dalam ruangan/asrama serta penandaan status (`VALID` / `OUT_OF_RANGE_FLAGGED`) agar operasional tidak terblokir total saat sinyal GPS meleset, namun tetap teraudit oleh Admin/Wakasek.
- **FR-2.4 Jenis Sesi Absensi & Shift Wali Asuh**: Mendukung konteks absensi:
  - **Absensi Harian Sekolah** (Masuk & Pulang).
  - **Absensi Mata Pelajaran / Kelas** (oleh Guru Mapel).
  - **Absensi Pengasuhan / Asrama per Shift** (Shift 1, Shift 2, Shift 3 oleh Wali Asuh pada kelompok 8 siswa asuhannya).
- **FR-2.5 Aturan Status, Anti-Duplikasi & Koreksi Manual**:
  - Sistem otomatis menandai **Hadir** atau **Terlambat** berdasarkan jam batas sesi dan mencegah *double scan* pada sesi yang sama di sisi lokal maupun server.
  - Petugas berwenang dapat menandai status **Sakit (S)**, **Izin (I)**, **Dispensasi (D)**, atau **Alpha (A)** beserta alasan dan lampiran bukti sebelum atau sesudah sinkronisasi sesi.
- **FR-2.6 Rekapitulasi & Ekspor**: Rekap absensi harian, mingguan, bulanan, per shift, dan per semester yang dapat difilter sesuai otoritas dan diekspor ke **CSV/Excel** dan **PDF**.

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
- **FR-4.3 Manajemen Penugasan Otoritas Data (*Scope Mapping*)**:
  - Memetakan **Wali Asuh ↔ Kelompok Asuh (8 siswa) + Shift (Shift 1 / 2 / 3)**.
  - Memetakan **Wali Kelas ↔ Kelas** per tahun ajaran.
  - Memetakan **Guru Mapel ↔ Kelas & Mata Pelajaran**.
  - Memetakan **Guru BK ↔ Kelas/Tingkat/Siswa Binaan**.
  - Memetakan **Wakasek Kurikulum & Wakasek Kesiswaan ↔ Lingkup Sekolah**.
  - Mengatur **Koordinat & Radius Geofencing Sekolah** (100–300 meter) serta kebijakan validasi lokasi (*strict* vs *flagged*).
- **FR-4.4 Manajemen Tahun Ajaran & Kenaikan Kelas**: Mendukung pergantian semester/tahun ajaran tanpa menghapus riwayat absensi, rapor, dan catatan tahun sebelumnya.
- **FR-4.5 Audit Log**: Mencatat secara otomatis aktivitas kritis (login gagal, perubahan hak akses, perubahan data profil/nilai/absensi, ekspor data, akses catatan sensitif, serta pemanggilan API integrasi dari aplikasi eksternal).
- **FR-4.6 Manajemen Aplikasi Terhubung & API Key (*Integration Hub*)**:
  - Admin dapat mendaftarkan aplikasi eksternal resmi sekolah (misalnya: `Aplikasi Kurikulum / E-Rapor`, `Aplikasi Kesiswaan`, `Aplikasi Homevisit`).
  - Menerbitkan **API Key ber-scope terbatas** (misal `app-kurikulum` hanya memiliki izin `students:read`, `attendance:read`, `report_cards:write`; tidak pernah bisa mengakses catatan konseling rahasia BK).
  - Fitur *rotate* dan *revoke* API Key kapan saja serta pemantauan log permintaan API per aplikasi.

### 4.6 Modul 6 — API Integrasi Antar-Aplikasi (Eksternal)
- **FR-6.1 Sinkronisasi Master & Absensi (*Pull API*)**: Aplikasi eksternal berizin dapat menarik daftar siswa, kelas, kelompok asuh, dan rekap absensi menggunakan filter perubahan terbaru (`updated_since`) agar hemat bandwidth dan *invocations*.
- **FR-6.2 Pengiriman Data Massal dari Aplikasi Pendamping (*Batch Push API*)**:
  - Aplikasi Wakasek Kurikulum dapat mengirim ringkasan **Nilai Rapor** per kelas/semester secara *batch* (idempotent menggunakan `source_app` + `external_ref_id`).
  - Aplikasi Wakasek Kesiswaan dapat mengirim data **Prestasi** atau **Catatan Pembinaan Kesiswaan** secara *batch* agar otomatis tampil di Profil 360° siswa.
- **FR-6.3 Webhook Berbasis Event (Opsional Fase 2)**: Mengirim notifikasi otomatis bertanda tangan HMAC ke aplikasi eksternal saat terjadi event inti (`student.created`, `student.status_changed`, `attendance.session.synced`) sehingga aplikasi eksternal tidak perlu melakukan *polling* terus-menerus.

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
| **Keamanan & Privasi** | - Seluruh komunikasi wajib menggunakan HTTPS/TLS.<br>- Kata sandi di-hash menggunakan algoritma kuat (`bcrypt` atau `Argon2`).<br>- Validasi otorisasi (*RBAC + Data Scope*) wajib ditegakkan di sisi server (*backend*) pada setiap permintaan API, bukan hanya menyembunyikan tombol di UI.<br>- Perlindungan data anak: URL berkas lampiran (foto siswa, sertifikat, surat izin) tidak boleh dapat diakses publik tanpa autentikasi (*signed URL* / proteksi server). |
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

### Fase 1 — MVP (Fondasi, Otoritas, PWA QR Scanner & Batch Sync)
- Autentikasi pengguna, manajemen peran dasar, dan pengaturan penugasan otoritas data (*Data Scoping* termasuk pola 3 shift Wali Asuh) oleh Admin.
- Master data peserta didik (~200 siswa), tahun ajaran, 8 kelas, dan kelompok asuh (8 siswa/kelompok).
- Pembuatan ID Unik, generasi QR Code, dan cetak kartu absensi (PDF).
- Aplikasi Web + **PWA** dengan pemindaian kamera HP lokal (**IndexedDB**), **Geofencing (100–300m)**, dan **Session Batch Sync** (1 hit API per sesi) + koreksi status S/I/A + rekap & ekspor dasar.
- Profil Umum Siswa & tab Riwayat Absensi (terbatas sesuai otoritas).

### Fase 2 — Profil Lengkap 360° & Analitik Pimpinan
- Modul Prestasi Siswa (termasuk unggah sertifikat).
- Modul Nilai Rapor (input per mapel, impor massal, rekap semester).
- Modul Catatan Perkembangan Siswa dengan level kerahasiaan (termasuk proteksi khusus catatan BK).
- Konfigurasi matriks izin dinamis oleh Admin dan Audit Log lengkap.
- Dashboard analitik untuk Wakasek Kurikulum, Wakasek Kesiswaan, dan peringatan dini BK.

### Fase 3 — Portal Orang Tua & Pengayaan Operasional
- **Portal Orang Tua / Wali Murid (*Read-Only*)**: Akses terbatas khusus untuk melihat rekap profil anaknya sendiri (Profil Umum, Rekap Absensi, Prestasi, Nilai Rapor, dan catatan perkembangan yang bersifat publik/non-rahasia). Catatan konseling rahasia BK tetap tertutup.
- Notifikasi otomatis (WhatsApp/Email/Push PWA) ke Wali Asuh, Wali Kelas, atau Orang Tua saat siswa Alpha atau Terlambat beruntun.
- Integrasi dengan alur dokumen lain di SR 8 (seperti Laporan Homevisit) dan format ekspor standar Kemensos / Dapodik.

---

## 8. Asumsi, Risiko, dan Keputusan Teknis

### 8.1 Risiko Utama & Mitigasi
1. **Kebocoran Data Sensitif Siswa (Catatan BK / Data Keluarga)**: Dimigasi dengan penegakan *scope* di level backend, pemisahan level kerahasiaan catatan, *signed URL* untuk berkas, dan audit log.
2. **Data Absensi Lokal Belum Tersinkronisasi (HP Mati / Lupa Klik Sync)**: Dimigasi dengan penyimpanan persisten di **IndexedDB**, banner peringatan persisten untuk sesi yang belum di-sync, serta *idempotency key* agar retry aman tanpa duplikasi.
3. **Ketidakakuratan GPS di Dalam Ruangan/Asrama (Geofencing)**: Dimigasi dengan mempertimbangkan nilai `accuracy` GPS dan opsi mode *soft-flag* (tetap tersimpan dengan tanda `Di Luar Radius` untuk verifikasi Admin) dibanding memblokir total saat sinyal satelit lemah.
4. **Kartu QR Hilang / Rusak / Titip Absen**: Dimigasi dengan tampilan foto siswa dari cache lokal saat scan, fitur cetak ulang & invalidasi kartu lama, serta fallback input manual ID Unik oleh petugas.

### 8.2 Keputusan Arsitektur & Referensi Lanjutan
Rincian pemilihan *tech stack* serverless gratisan, alur teknis *Batch Sync*, perhitungan kapasitas free tier untuk 200 siswa & 78+ staf, serta skema entitas dijabarkan pada [ARCHITECTURE.md](./ARCHITECTURE.md).
