# Panduan Pilot Test Lapangan — SIMPES SR 8 Kabupaten Tangerang

Panduan ini digunakan untuk uji coba lapangan selama **5 hari kerja** bersama 2–3 guru dan 1–2 rombel percontohan sebelum peluncuran penuh ke seluruh sekolah.

---

## 1. Pra-Pilot (H-1)

### A. Aktifkan Backup Harian Otomatis Turso (GitHub Actions)
1. Buka repository GitHub `simpes-sr8-tangerang` → **Settings → Secrets and variables → Actions**.
2. Tambahkan 2 Repository Secrets:
   - `DATABASE_URL` (`libsql://...turso.io`)
   - `DATABASE_AUTH_TOKEN` (token read/write Turso)
3. Workflow `.github/workflows/turso-backup.yml` akan otomatis membuat dan memverifikasi snapshot `.json.gz` setiap hari pukul **03:00 WIB** (tersimpan 30 hari di GitHub Artifacts).
4. Backup manual sewaktu-waktu:
   ```bash
   npm run db:backup
   node scripts/backup-turso.mjs --verify backups/<nama-file>.json.gz
   ```

### B. Kunci Titik Koordinat Geofencing SR 8
1. Berdirilah di area tengah sekolah SR 8 Kabupaten Tangerang.
2. Login **Admin** → `/admin` → tab **Geofencing & Policy**.
3. Klik **"Gunakan Lokasi GPS Saya Sekarang"** → pastikan nilai Latitude & Longitude terisi.
4. Atur **Radius Geofence** (`100–300m`, rekomendasi awal **`200m`**) dan kebijakan **`SOFT_FLAG`** selama masa pilot.
5. Klik **Simpan Pengaturan Sekolah**.

### C. Siapkan Data & Kartu QR Kelas Percontohan
1. `/admin` → **Rombel & Guru**: Pastikan kelas uji, Wali Kelas, Penugasan Guru Mapel, dan **Jadwal Mengajar Guru** sudah diisi.
2. `/students/print-cards`: Cetak lembar kartu QR untuk 1–2 kelas uji coba.

### D. Install PWA di HP Guru Pilot
- **Android (Chrome)**: Buka URL Vercel SIMPES → menu `⋮` → **Add to Home Screen / Install App**.
- **iOS (Safari)**: Buka URL Vercel SIMPES → ikon **Share** → **Add to Home Screen**.
- Login sekali saat online agar Service Worker (`sw.js` v2) dan roster lokal (`IndexedDB`) ter-cache.

---

## 2. Skenario Uji Harian (Hari 1–4)

### Hari 1 — Absensi QR Online & Modal Status
- Guru membuka `/` → klik **"Mulai Absen"** pada jadwal hari ini (auto-pilih `SUBJECT`, kelas, mapel, dan jam pelajaran).
- Scan QR minimal 10 siswa → coba tandai 1–2 siswa via tombol **`S/I/A/P`** (Sakit/Izin/Alpha/Hadir Manual/Dispensasi/Terlambat).
- Klik **"Selesaikan & Sinkronkan Sesi"** → verifikasi `syncedCount` sesuai dan tidak ada error.

### Hari 2 — Uji True Offline PWA
- Guru membuka `/scan` lalu mengaktifkan **Mode Pesawat / matikan Wi-Fi**.
- Pastikan badge header berubah menjadi **`Offline (Lokal)`**.
- Lakukan scan 5 siswa (semua tersimpan aman di IndexedDB perangkat).
- Tutup dan buka kembali tab `/scan` saat masih offline → pastikan halaman tetap terbuka dari cache Service Worker.
- Matikan Mode Pesawat → pastikan toast muncul dengan tombol **"Sinkronkan"**, lalu tekan dan verifikasi semua data masuk ke `/attendance`.

### Hari 3 — Live Teaching Beacon & Rekap Realisasi (`/schedules`)
- Saat jam pelajaran berlangsung dan guru sudah melakukan sinkronisasi absen mapel, buka `/` dari akun Admin/Wakasek.
- Verifikasi kartu guru tersebut menyala hijau (**`Sedang Mengajar`**) pada panel **Guru Sedang Mengajar Saat Ini** beserta jam WIB dan jumlah siswa hadir.
- Buka `/schedules` → uji filter **Matriks Jadwal Mingguan**, **Tab Rekap Realisasi Bulanan**, tombol **Cetak / PDF**, dan **Ekspor Excel (`.xlsx`)**.

### Hari 4 — Integrasi MSGC BK Lokal & Portal Orang Tua
- Di **MSGC BK Lokal** (`/settings` → tab **SIMPES SR 8**): klik **Tes Koneksi Live**, **Tarik Update Siswa**, dan kirim 1 rekomendasi BK non-rahasia.
- Di **SIMPES**: buka `/students/[id]` siswa tersebut → verifikasi catatan BK tampil dengan badge **MSGC BK Lokal (Read-Only)**.
- Uji login **Portal Orang Tua** (`/parent`) memakai `NISN + Tanggal Lahir` → pastikan catatan `BK_RECOMMENDATION` tidak pernah tampil ke orang tua.

---

## 3. Evaluasi Hari 5 (Kriteria Go-Live Sekolah Penuh)
- [ ] Tingkat keberhasilan sinkronisasi sesi QR ≥ **99%**.
- [ ] Guru berhasil membuka `/scan` dalam kondisi offline dan menyinkronkan tanpa kehilangan data.
- [ ] *Live Teaching Beacon* dan `/schedules` mencerminkan KBM aktual secara akurat.
- [ ] Geofencing `200m` tidak menghasilkan *false positive* di ruang kelas terjauh (jika ada, naikkan ke `250–300m`).
- [ ] Minimal 1 backup otomatis Turso terverifikasi sukses (`VERIFIED OK`) di GitHub Actions.
