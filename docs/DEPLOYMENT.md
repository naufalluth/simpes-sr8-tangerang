# Panduan Deployment Produksi (Vercel Free + Supabase Free + GitHub Actions)
## SIMPES SR 8 Kabupaten Tangerang

Panduan ini menyiapkan **SIMPES SR 8** pada infrastruktur *serverless* gratis dengan region terdekat Indonesia (**Singapore / `ap-southeast-1` / `sin1`**), lengkap dengan **Keep-Alive Cron** agar database Supabase tidak *pause* saat libur panjang sekolah.

---

## 1. Setup Database & Auth di Supabase (Free Tier)

1. Buat proyek baru di [supabase.com](https://supabase.com):
   - **Region**: `Southeast Asia (Singapore)` (`ap-southeast-1`) agar latensi dari Kabupaten Tangerang sangat rendah (~20–40 ms).
   - Simpan password database dengan aman.
2. Ambil 4 nilai berikut dari **Project Settings → Database & API**:
   - `DATABASE_URL`: Pilih **Transaction Pooler (port `6543`)** dan tambahkan `?pgbouncer=true` di akhir URL.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(hanya dipakai saat seeding atau server admin — jangan pernah diekspos ke client)*.
3. Salin `.env.example` menjadi `.env` di komputer lokal Anda, isi ke-4 nilai di atas, lalu dorong seluruh **27 tabel** & **seed data SR 8**:
   ```bash
   cd /home/naufalluth/project/simpes-sr8-tangerang
   cp .env.example .env
   npm run db:push
   npm run db:seed
   ```
   > **Catatan**: Secara default `npm run db:seed` membuat akun login Supabase untuk Admin (`admin@sr8tangerang.sch.id`) dan 11 staf sampel dengan kata sandi default `SimpesSR8!2026`. Set `SEED_ALL_AUTH=true` bila ingin membuat seluruh 79 akun staf sekaligus, dan **wajib ubah password Admin** setelah login pertama.

---

## 2. Deploy ke Vercel (Hobby / Free Tier)

1. Push repositori ini ke GitHub (private repository disarankan).
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → impor repositori `simpes-sr8-tangerang`.
3. Konfigurasi **Environment Variables** di Vercel Project Settings:
   - `DATABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (contoh: `https://simpes-sr8.vercel.app`)
   - *(Opsional Fase 2)* `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`
4. Klik **Deploy**. Berkas [vercel.json](../vercel.json) secara otomatis:
   - Mengarahkan fungsi serverless ke region **`sin1` (Singapore)**.
   - Memasang *Security Headers* (`HSTS`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(self), geolocation=(self)`).
   - Memasang `Cache-Control: no-store` pada seluruh `/api/*` agar tidak ada respons sensitif yang ter-cache.
5. Verifikasi deployment dengan membuka `https://<domain-vercel-anda>/api/v1/health?db=ping` — pastikan respons menunjukkan `"status": "ok", "db": "ok"`.

---

## 3. Aktifkan GitHub Actions (CI & Keep-Alive Cron)

Repositori sudah menyertakan 2 workflow otomatis di `.github/workflows/`:
1. **[ci.yml](../.github/workflows/ci.yml)**: Otomatis menjalankan `npm run type-check`, seluruh **17 unit test Vitest** (IDOR, Single Writer, Geofence, CSV Formula Injection, Seed), dan `npm run build` di setiap *push* / PR ke `main`.
2. **[supabase-keepalive.yml](../.github/workflows/supabase-keepalive.yml)**: Otomatis memanggil `GET ${SIMPES_APP_URL}/api/v1/health?db=ping` setiap **Senin & Kamis pukul 08:00 WIB** agar Supabase Free Tier tidak pernah *auto-pause* saat libur sekolah > 7 hari.

**Cara mengaktifkan Keep-Alive:**
- Di GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**:
  - Name: `SIMPES_APP_URL`
  - Value: `https://<domain-vercel-anda>` (tanpa garis miring di akhir).

---

## 4. Menghubungkan MSGC BK Lokal ke SIMPES Produksi

1. Login sebagai Admin di SIMPES produksi → buka **`/admin` → Tab `API Key Satelit`**.
2. Pilih **`MSGC — Aplikasi BK Lokal`** → klik **Terbitkan API Key Baru** → salin kunci `simpes_live_...`.
3. Di server lokal MSGC (`.env`), simpan:
   ```env
   SIMPES_API_BASE_URL="https://<domain-vercel-anda>/api/v1/integrations"
   SIMPES_API_KEY="simpes_live_..."
   ```
4. MSGC lokal kini dapat menarik master siswa (`GET /students?updated_since=...`) & rekap absensi (`GET /attendance/summary`), serta mendorong rekomendasi non-rahasia (`POST /development-notes/batch`) secara *outbound HTTPS* tanpa membuka port jaringan sekolah.
