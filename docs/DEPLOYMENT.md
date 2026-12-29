# Panduan Deployment Produksi (SQLite Hybrid `@libsql/client` + Auth Mandiri)
## SIMPES SR 8 Kabupaten Tangerang

SIMPES SR 8 kini **100% bebas Supabase** dan mendukung **2 jalur deployment produksi** menggunakan codebase yang sama berkat `@libsql/client`:
- **Jalur A — Vercel Hobby (`sin1`) + Turso SQLite Cloud** (gratis, tanpa *auto-pause* 7 hari).
- **Jalur B — Self-Hosted Docker Compose** di Server Sekolah / VPS (100% file SQLite lokal + volume persisten + backup harian).

---

## 1. Jalur A — Vercel + Turso SQLite Cloud

1. Buat database baru di [turso.tech](https://turso.tech) (pilih region terdekat `sin` / Singapore):
   ```bash
   turso db create simpes-sr8 --location sin
   turso db show simpes-sr8 --url
   turso db tokens create simpes-sr8
   ```
2. Dorong skema **31 tabel** & **seed data awal** (termasuk 10 mata pelajaran dasar SMP):
   ```bash
   export DATABASE_URL="libsql://simpes-sr8-<org>.turso.io"
   export DATABASE_AUTH_TOKEN="<token-turso>"
   npm run db:push
   npm run db:seed
   ```
3. Impor repositori GitHub `simpes-sr8-tangerang` di [vercel.com](https://vercel.com) → set **Environment Variables**:
   - `DATABASE_URL` (`libsql://...`)
   - `DATABASE_AUTH_TOKEN`
   - `APP_SECRET` (generate dengan `openssl rand -hex 32`)
   - `PARENT_SESSION_SECRET` (generate dengan `openssl rand -hex 32`)
   - `CRON_SECRET` (generate dengan `openssl rand -hex 24`)
   - `NEXT_PUBLIC_APP_URL` (`https://<domain-vercel-anda>`)
4. Deploy dan verifikasi `GET https://<domain-vercel-anda>/api/v1/health?db=ping` mengembalikan `"status": "ok", "db": "ok"`.

---

## 2. Jalur B — Self-Hosted Docker Compose (100% SQLite Lokal)

Cocok untuk berjalan berdampingan dengan **MSGC BK Lokal** di komputer/server sekolah atau VPS Ubuntu:

1. Siapkan `.env` dari template:
   ```bash
   cp .env.example .env
   ```
   Pastikan `DATABASE_URL="file:/app/data/simpes.db"` serta isi `APP_SECRET`, `PARENT_SESSION_SECRET`, dan `CRON_SECRET` dengan nilai acak kuat.
2. Siapkan database awal & seed (cukup sekali di host):
   ```bash
   mkdir -p data
   DATABASE_URL="file:./data/simpes.db" npm run db:push
   DATABASE_URL="file:./data/simpes.db" npm run db:seed
   ```
3. Jalankan container produksi:
   ```bash
   docker compose up -d --build
   ```
   Aplikasi berjalan di `http://localhost:3000` dengan volume persisten `./data:/app/data` dan healthcheck otomatis ke `/api/v1/health?db=ping`.

### Backup Otomatis SQLite (Retensi 14 Hari)
Jalankan manual atau jadwalkan lewat `crontab -e` setiap malam pukul `02:00 WIB`:
```cron
0 2 * * * cd /path/ke/simpes-sr8-tangerang && bash scripts/backup-sqlite.sh >> data/backups/backup.log 2>&1
```

---

## 3. Akun Awal & Keamanan Produksi

- Login default Admin hasil seed: **`admin@sr8tangerang.sch.id`** / **`SimpesSR8!2026`** *(atau sesuai `SEED_DEFAULT_PASSWORD`)*.
- **Wajib segera ganti kata sandi Admin** setelah login pertama melalui tombol **Ganti Kata Sandi** di sidebar Dashboard.
- Staf baru atau akun yang direset password-nya di `/admin` otomatis wajib mengganti kata sandi saat login berikutnya.

---

## 4. Menghubungkan MSGC BK Lokal

1. Login sebagai Admin di SIMPES → buka **`/admin` → Tab `API Key Satelit`**.
2. Pilih **`MSGC — Aplikasi BK Lokal`** (`app-msgc-bk`) → terbitkan API Key baru (`simpes_live_...`).
3. Di **MSGC Lokal**, buka **`/settings` → Tab `SIMPES SR 8`**, masukkan URL SIMPES + API Key tersebut, lalu klik **Simpan Koneksi** (tersimpan terenkripsi AES-256-GCM di SQLite MSGC).
4. Klik **Tarik Update Siswa**, **Cek Absensi Berisiko**, atau kirim rekomendasi BK non-rahasia langsung dari MSGC secara *outbound HTTPS* tanpa membuka port jaringan sekolah.
