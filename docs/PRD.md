# Product Requirements Document (PRD)
## Sistem Informasi Manajemen Peserta Didik & Sekolah — SR 8 Kabupaten Tangerang

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk (Sementara)** | SIMPES SR 8 (Sistem Informasi Manajemen Peserta Didik & Sekolah) |
| **Instansi Target** | Sekolah Rakyat 8 Kabupaten Tangerang |
| **Versi Dokumen** | v1.0 (Draft Awal) |
| **Tanggal** | 28 Desember 2026 |
| **Status** | Draft untuk Review Stakeholder |

---

## 1. Ringkasan Eksekutif & Latar Belakang

### 1.1 Latar Belakang
Sekolah Rakyat 8 Kabupaten Tangerang membutuhkan sebuah platform digital terpadu untuk mengelola data peserta didik dan operasional pendidikan secara terstruktur, aman, dan akuntabel. Saat ini, pencatatan kehadiran, data akademik, prestasi, serta catatan pengasuhan dan perkembangan siswa berpotensi tersebar di berbagai berkas terpisah, sehingga menyulitkan koordinasi lintas pihak (Wali Asuh, Wali Kelas, Guru Mata Pelajaran, Guru BK, Wakasek Kurikulum, dan Wakasek Kesiswaan) sekaligus menimbulkan risiko kebocoran data sensitif peserta didik.

### 1.2 Visi Produk
Menyediakan **satu sumber kebenaran (*single source of truth*)** bagi profil dan perkembangan setiap peserta didik di SR 8 Kabupaten Tangerang, dimulai dari sistem **absensi berbasis Barcode dengan ID Unik** yang cepat dan akurat, dilindungi oleh **kontrol akses berbasis peran dan lingkup otoritas data (*Role-Based & Scope-Based Access Control*)** yang dikelola secara penuh oleh Admin.

### 1.3 Ruang Lingkup Utama (Core Pillars)
1. **Absensi Berbasis Barcode & ID Unik Siswa**: Identifikasi peserta didik yang cepat, minim kesalahan ketik, dan tercatat otomatis secara real-time di platform.
2. **Manajemen Otoritas & Pembatasan Akses Data (RBAC + Data Scoping)**: Setiap pengguna hanya dapat melihat dan mengelola data peserta didik yang menjadi tanggung jawabnya sesuai pengaturan Admin.
3. **Profil Lengkap Peserta Didik (*Student 360° Profile*)**: Menghimpun profil umum, riwayat absensi, prestasi, nilai rapor, dan catatan perkembangan siswa dalam satu halaman terintegrasi dengan perlindungan tingkat kerahasiaan.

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
| **Wali Asuh** | Pendamping pengasuhan/keseharian/asrama peserta didik pada kelompok asuh tertentu. | Hanya siswa dalam **kelompok asuh** yang ditugaskan oleh Admin. |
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

### 4.1 Modul 1 — Identitas Unik & Barcode Peserta Didik
- **FR-1.1 Generasi ID Unik Otomatis**: Setiap peserta didik yang didaftarkan mendapatkan `student_unique_id` permanen dan unik secara global di dalam platform (contoh format: `SR8-2026-0001` atau kode alfanumerik dengan *check digit*), terpisah dari NIS/NISN agar tetap konsisten apabila NIS/NISN belum terbit atau berubah.
- **FR-1.2 Pembuatan Barcode**: Sistem secara otomatis menghasilkan representasi visual Barcode dari ID Unik (mendukung standar **Code 128** untuk scanner laser/USB 1D dan/atau **QR Code** untuk pemindaian cepat via kamera smartphone/webcam).
- **FR-1.3 Cetak Kartu Absensi / Pelajar**: Admin dapat mencetak kartu barcode secara satuan maupun massal (per kelas/kelompok asuh) dalam format siap cetak (PDF) yang menampilkan foto siswa, nama, ID Unik, dan barcode.
- **FR-1.4 Penggantian & Invalidasi Kartu**: Apabila kartu siswa hilang atau rusak, Admin dapat menerbitkan ulang kartu. Jika menggunakan token barcode terpisah dari ID Unik, token lama dapat dinonaktifkan (*revoke*) untuk mencegah penyalahgunaan.

### 4.2 Modul 2 — Sistem Absensi Berbasis Barcode
- **FR-2.1 Pemindaian Barcode Real-Time**: Petugas berwenang (Admin, Wali Asuh, Wali Kelas, Guru Mapel, atau akun khusus mode *kiosk* gerbang) dapat memindai barcode menggunakan:
  - *Handheld Barcode Scanner* (USB/Bluetooth yang bertindak sebagai input keyboard).
  - Kamera perangkat (HP/tablet/laptop) langsung melalui browser.
- **FR-2.2 Jenis Sesi Absensi**: Mendukung beberapa konteks absensi yang dapat dikonfigurasi:
  - **Absensi Harian Sekolah** (Masuk & Pulang).
  - **Absensi Mata Pelajaran / Kelas** (oleh Guru Mapel).
  - **Absensi Pengasuhan / Asrama / Kegiatan** (oleh Wali Asuh / Kesiswaan).
- **FR-2.3 Aturan Status & Anti-Duplikasi**:
  - Sistem otomatis menandai status **Hadir** atau **Terlambat** berdasarkan batas jam sesi yang dikonfigurasi.
  - Mencegah *double scan* yang tidak disengaja dalam rentang waktu tertentu (misal 5 menit) pada sesi yang sama dengan memberikan umpan balik visual & audio (suara *beep* sukses/peringatan).
- **FR-2.4 Pencatatan Status Non-Hadir & Koreksi Manual**: Pihak berwenang dapat menandai status **Sakit (S)**, **Izin (I)**, **Dispensasi (D)**, atau **Alpha (A)** beserta alasan dan unggahan bukti (misalnya surat izin/dokter). Setiap koreksi manual mencatat identitas pengubah dan waktu perubahan.
- **FR-2.5 Rekapitulasi & Ekspor**: Menyediakan rekap absensi harian, mingguan, bulanan, dan per semester yang dapat difilter berdasarkan kelas, kelompok asuh, siswa, atau status, serta diekspor ke format **CSV/Excel** dan **PDF**.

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
  - Memetakan **Wali Asuh ↔ Daftar Siswa Asuh / Kelompok Asuh**.
  - Memetakan **Wali Kelas ↔ Kelas** per tahun ajaran.
  - Memetakan **Guru Mapel ↔ Kelas & Mata Pelajaran**.
  - Memetakan **Guru BK ↔ Kelas/Tingkat/Siswa Binaan**.
  - Memetakan **Wakasek Kurikulum & Wakasek Kesiswaan ↔ Lingkup Sekolah**.
- **FR-4.4 Manajemen Tahun Ajaran & Kenaikan Kelas**: Mendukung pergantian semester/tahun ajaran tanpa menghapus riwayat absensi, rapor, dan catatan tahun sebelumnya.
- **FR-4.5 Audit Log**: Mencatat secara otomatis aktivitas kritis (login gagal, perubahan hak akses, perubahan data profil/nilai/absensi, ekspor data, serta akses ke catatan sensitif).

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

### Fase 1 — MVP (Fondasi, Otoritas & Absensi Barcode)
- Autentikasi pengguna, manajemen peran dasar, dan pengaturan penugasan otoritas data (*Data Scoping*) oleh Admin.
- Master data peserta didik, tahun ajaran, kelas, dan kelompok asuh.
- Pembuatan ID Unik, generasi Barcode, dan cetak kartu barcode (PDF).
- Sistem Absensi Barcode (Harian & Sesi Kelas/Asrama) + koreksi status S/I/A + rekap & ekspor dasar.
- Profil Umum Siswa & tab Riwayat Absensi (terbatas sesuai otoritas).

### Fase 2 — Profil Lengkap 360° & Analitik Pimpinan
- Modul Prestasi Siswa (termasuk unggah sertifikat).
- Modul Nilai Rapor (input per mapel, impor massal, rekap semester).
- Modul Catatan Perkembangan Siswa dengan level kerahasiaan (termasuk proteksi khusus catatan BK).
- Konfigurasi matriks izin dinamis oleh Admin dan Audit Log lengkap.
- Dashboard analitik untuk Wakasek Kurikulum, Wakasek Kesiswaan, dan peringatan dini BK.

### Fase 3 — Peningkatan Operasional & Integrasi (Opsional / Masa Depan)
- Mode *offline-queue* untuk pemindaian barcode saat koneksi internet tidak stabil.
- Notifikasi otomatis (WhatsApp/Email/Aplikasi) ke Wali Asuh, Wali Kelas, atau Orang Tua saat siswa Alpha atau Terlambat beruntun.
- Integrasi dengan alur dokumen lain di SR 8 (seperti Laporan Homevisit) dan format ekspor standar Kemensos / Dapodik.

---

## 8. Asumsi, Risiko, dan Pertanyaan Terbuka (*Open Questions*)

### 8.1 Risiko Utama & Mitigasi
1. **Kebocoran Data Sensitif Siswa (Catatan BK / Data Keluarga)**: Dimigasi dengan penegakan *scope* di level backend, pemisahan level kerahasiaan catatan, dan audit log.
2. **Kartu Barcode Hilang / Rusak / Dipinjamkan (Titip Absen)**: Dimigasi dengan tampilan foto siswa saat scan muncul di layar petugas, fitur cetak ulang & invalidasi kartu lama, serta opsi input manual darurat berbasis ID Unik oleh petugas.
3. **Koneksi Internet Sekolah/Asrama Tidak Stabil saat Jam Sibuk**: Dimigasi dengan desain payload ringan di Fase 1 dan antrean offline (*local sync*) di Fase 3.

### 8.2 Pertanyaan Terbuka untuk Konfirmasi Stakeholder SR 8
1. **Format Barcode**: Apakah sekolah berencana memakai *scanner* laser 1D (Code 128), kamera HP/webcam (QR Code), atau keduanya?
2. **Alur Absensi Harian**: Berapa titik absensi yang dibutuhkan setiap hari (misalnya: gerbang sekolah masuk-pulang, per jam pelajaran, dan absensi asrama pagi/malam oleh Wali Asuh)?
3. **Skala Pengguna**: Perkiraan jumlah peserta didik, kelas, kelompok asuh, dan staf di SR 8 Kabupaten Tangerang saat ini?
4. **Akses Orang Tua / Siswa**: Apakah pada fase awal platform murni untuk internal staf sekolah, atau direncanakan ada portal orang tua/siswa di fase lanjutan?
5. **Preferensi Infrastruktur & Tech Stack**: Apakah aplikasi akan di-hosting di server lokal sekolah (*on-premise*), cloud (VPS/managed cloud), dan apakah ada preferensi bahasa/framework tertentu (misal Next.js/TypeScript, Laravel, dll.)?
