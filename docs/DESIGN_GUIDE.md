# Development Design Guide & Motion System
## SIMPES SR 8 Kabupaten Tangerang

| Atribut | Detail |
| :--- | :--- |
| **Versi** | v1.0 (Production-Ready Handoff Guide) |
| **Target Stack** | Next.js (App Router) + Tailwind CSS v4 + `shadcn/ui` (Radix) + Lucide Icons + `motion` (`framer-motion`) + `sonner` + `vaul` |
| **Gaya Visual** | Modern Institutional Clean + Matte Dark Mode (Shift 3) + 4 Dynamic Accent Presets |
| **Gaya Animasi** | **Emil Kowalski Style** (tactile, cepat, *ease-out* tegas, tanpa overshoot berlebihan, *purposeful motion*) |
| **Referensi Utama** | Conceptzilla, Skymetrics (Zajno), Lisso (HALO LAB), Growly (Phenomenon), Student Portal (Ronas IT) |

---

## 1. Kesimpulan Preferensi Desain Pengguna

Berdasarkan sesi `/grill-me` dan analisis visual 5 referensi Dribbble, arah desain SIMPES SR 8 dikunci pada 6 pilar berikut:

1. **Estetika *Modern Institutional Clean* + Tema Adaptif**:
   - **Light Mode** (`#F6F7F9` canvas, `#FFFFFF` surface, `1px` hairline border `#E5E7EB`) untuk keterbacaan maksimal di gerbang pagi/outdoor.
   - **Matte Dark Mode** (`#0A0B0C` canvas, `#141619` surface, `#27272A` border — gaya Skymetrics) untuk kenyamanan mata 60 Wali Asuh pada **Shift 3 malam**.
   - **4 Dynamic Accent Presets** yang dapat diganti langsung oleh pengguna: `Navy SR 8` *(default)*, `Maroon Kemensos`, `Emerald Care`, dan `Indigo Modern`.
2. **Navigasi *Adaptive Dual-Layout***:
   - **Mobile PWA (`< 768px`)**: **Floating Dark Capsule Bottom Dock** (`#111214`, *pill* `999px`) ala Ronas IT dengan tombol **Scan QR** menonjol untuk operasi satu tangan.
   - **Desktop (`≥ 1024px`)**: **Collapsible Left Sidebar** (`240px` / `68px`) ala Skymetrics & Growly dengan tabel rekap padat (*compact density*) untuk Admin & Wakasek.
3. **Layar Inti QR Scanner (*Split View + Bottom Sheet*)**:
   - 55% atas kamera QR (reticle kontras tinggi + feedback < 100ms), 45% bawah *progress bar* (`6/8 Siswa`), filter pill (`Belum Absen` / `Tercatat`), tombol *Manual Fallback* (`Lupa Kartu`), dan CTA penuh `Selesaikan & Sinkronkan Sesi`.
4. **Profil Lengkap Siswa 360° (*Growly Hero + 5 Pill Tabs*)**:
   - **Gradient Hero Card** dengan *circular attendance progress ring* di sekeliling avatar/inisial + 3 KPI footer (`% Hadir`, `Prestasi`, `Rata Rapor`), diikuti **5 Tab Pill Horizontal** sesuai otoritas peran + banner **Read-Only** untuk data dari **MSGC BK Lokal**, **Aplikasi Kurikulum**, dan **Aplikasi Kesiswaan**.
5. **Visualisasi Data Ringkas**:
   - **Proportional Horizontal Stacked Bar** (ala Conceptzilla/Skymetrics) untuk proporsi `Hadir / Terlambat / Izin-Sakit / Belum Absen`, *5-day horizontal date strip* (ala Ronas IT), *pastel delta pills* (`+2`, `-1%`), dan *overlapping avatar stack* (ala Lisso) untuk 3 Wali Asuh per kelompok.
6. **Standar Kualitas `ui-ux-pro-max`**:
   - **Dilarang memakai Emoji sebagai ikon UI** — seluruh ikon wajib **Lucide SVG** (`strokeWidth={1.75}`, ukuran konsisten `16px` / `20px` / `24px`).
   - Wajib **WCAG 2.2 AA** (kontras ≥ 4.5:1, target sentuh mobile ≥ `44×44px`, warna tidak pernah jadi satu-satunya indikator).

---

## 2. Design Tokens Siap Pakai (Tailwind CSS v4 + `shadcn/ui`)

Simpan token berikut pada `src/app/globals.css`. Seluruh komponen wajib menggunakan token semantik (bukan hex *hardcoded*).

```css
@import "tailwindcss";

:root {
  /* Surfaces & Borders — Light (Outdoor / Siang) */
  --bg-canvas: #F6F7F9;
  --bg-surface: #FFFFFF;
  --bg-subtle: #ECEEF2;
  --border-default: #E5E7EB;

  /* Text */
  --text-primary: #111827;
  --text-muted: #475569; /* min 4.5:1 contrast on white */

  /* Floating Dock */
  --dock-bg: #111214;
  --dock-fg: #9CA3AF;

  /* Default Accent: Navy SR 8 */
  --accent: #1E3A8A;
  --accent-2: #2563EB;
  --accent-soft: #DBEAFE;
  --accent-fg: #FFFFFF;

  /* Semantic Status */
  --status-present: #15803D;
  --status-present-bg: #DCFCE7;
  --status-late: #B45309;
  --status-late-bg: #FEF3C7;
  --status-absent: #B91C1C;
  --status-absent-bg: #FEE2E2;
  --status-info: #0369A1;
  --status-info-bg: #E0F2FE;

  /* Emil Kowalski Motion Tokens */
  --ease-out-strong: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --duration-fast: 150ms;
  --duration-base: 220ms;
  --duration-sheet: 320ms;
}

[data-theme="dark"] {
  /* Surfaces & Borders — Matte Dark (Shift 3 Malam) */
  --bg-canvas: #0A0B0C;
  --bg-surface: #141619;
  --bg-subtle: #1E2126;
  --border-default: #27272A;

  --text-primary: #F8FAFC;
  --text-muted: #94A3B8;

  --dock-bg: #1E2126;
  --dock-fg: #94A3B8;

  --status-present: #22C55E;
  --status-present-bg: rgba(34, 197, 94, 0.16);
  --status-late: #FBBF24;
  --status-late-bg: rgba(251, 191, 36, 0.16);
  --status-absent: #F87171;
  --status-absent-bg: rgba(248, 113, 113, 0.16);
  --status-info: #38BDF8;
  --status-info-bg: rgba(56, 189, 248, 0.16);
}

/* Dynamic Accent Presets */
[data-accent="maroon"] { --accent: #881337; --accent-2: #BE123C; --accent-soft: #FFE4E6; --accent-fg: #FFFFFF; }
[data-theme="dark"][data-accent="maroon"] { --accent: #F43F5E; --accent-2: #BE123C; --accent-soft: rgba(244, 63, 94, 0.18); --accent-fg: #FFFFFF; }

[data-accent="emerald"] { --accent: #047857; --accent-2: #10B981; --accent-soft: #D1FAE5; --accent-fg: #FFFFFF; }
[data-theme="dark"][data-accent="emerald"] { --accent: #10B981; --accent-2: #059669; --accent-soft: rgba(16, 185, 129, 0.18); --accent-fg: #052E16; }

[data-accent="indigo"] { --accent: #4338CA; --accent-2: #6366F1; --accent-soft: #E0E7FF; --accent-fg: #FFFFFF; }
[data-theme="dark"][data-accent="indigo"] { --accent: #6366F1; --accent-2: #4F46E5; --accent-soft: rgba(99, 102, 241, 0.2); --accent-fg: #FFFFFF; }
```

### Tipografi & Z-Index Scale
- **UI Font**: `Inter` (`400` body, `500` label/nav, `600` button/tab, `700` heading/KPI). Ukuran body mobile minimum `14px–16px`, *line-height* `1.5`.
- **Mono Font**: `JetBrains Mono` dengan `font-variant-numeric: tabular-nums` untuk `student_unique_id`, jam scan, jarak GPS, dan kolom angka tabel.
- **Z-Index Scale**: `z-10` (sticky header/banner) · `z-20` (floating bottom dock & sidebar) · `z-30` (Vaul bottom sheet / modal) · `z-50` (Sonner toast stack).

---

## 3. Sistem Animasi & Micro-Interactions (*Emil Kowalski Style*)

Prinsip inti gaya animasi **Emil Kowalski** (pencipta *Sonner* & *Vaul*) yang diterapkan di seluruh SIMPES SR 8:
> **"Animasi harus terasa cepat, taktil, responsif, dan tak pernah menghalangi pekerjaan pengguna."**

### 3.1 Aturan Emas Motion
1. **Cepat & Tegas (150ms – 300ms)**: Hindari animasi lambat (> 400ms) atau *bouncy overshoot* yang terasa kekanak-kanakan.
2. **Hanya Properti GPU (`transform`, `opacity`)**: Dilarang menganimasikan `width`, `height`, `top`, `left`, atau `margin` (kecuali *progress bar* via `scaleX`).
3. **Kurva Easing Standar**:
   - **Drawer / Bottom Sheet / Modal (Vaul curve)**: `cubic-bezier(0.32, 0.72, 0, 1)` (`320ms`) — cepat di awal, mendarat sangat halus tanpa memantul.
   - **Micro-interaction / Pill / Toast (Strong Ease-Out)**: `cubic-bezier(0.22, 1, 0.36, 1)` (`180ms–220ms`).
   - **Spring Physics (`motion`) untuk *shared layout* tab pill**: `{ type: "spring", stiffness: 500, damping: 38, mass: 0.8 }` (*critically damped*, tanpa getar berlebih).
4. **Tactile Press Feedback**: Semua tombol utama, kartu yang bisa diklik, dan tombol *dock* memakai `active:scale-[0.97]` dengan `transition-transform duration-100` — memberi rasa fisik seperti aplikasi native iOS.
5. **Origin-Aware Popover/Modal**: Modal muncul dari `scale(0.96) + translateY(6px) + opacity(0)` → `scale(1) + translateY(0) + opacity(1)` dalam `200ms`.

### 3.2 Pemetaan Library & Interaksi Spesifik SIMPES SR 8

| Interaksi | Library / Teknik | Spesifikasi Motion |
| :--- | :--- | :--- |
| **Notifikasi Hasil Scan QR & Sync** | **`sonner`** *(dibuat langsung oleh Emil Kowalski)* | Stacked toast dari atas/bawah dengan *swipe-to-dismiss*, durasi `2000ms` untuk sukses scan (`✓ Hadir — Ahmad Fauzi`), `4000ms` untuk peringatan *double-scan* / *rejected*. |
| **Bottom Sheet Lupa Kartu & Detail Siswa (Mobile)** | **`vaul`** *(dibuat langsung oleh Emil Kowalski)* | Drawer dapat ditarik ke bawah (*swipe-down*), *background scale-down* lembut (`shouldScaleBackground`), kurva `cubic-bezier(0.32, 0.72, 0, 1)`. |
| **Perpindahan Tab (5 Tab Profil 360° & Filter Pill)** | **`motion` (`layoutId`)** | Indikator pil aktif meluncur mulus antar tab dengan spring `{ stiffness: 500, damping: 38 }`. |
| **Flash Konfirmasi Kamera QR** | **CSS Keyframe (`opacity` + `border-color`)** | Ring hijau/kuning menyala `180ms` lalu meredup mulus tanpa menggeser layout kamera. |
| **Transisi Daftar Siswa (Scan → Pindah ke Tercatat)** | **`motion` (`AnimatePresence` + `layout`)** | Baris siswa yang baru ter-scan meluncur keluar (`opacity: 0, y: -6`, `160ms`) dan angka progress bar naik halus. |
| **Reduced Motion (`prefers-reduced-motion`)** | **CSS `@media` + `<MotionConfig reducedMotion="user">`** | Otomatis menonaktifkan seluruh translasi/scale dan menggantinya dengan *fade* instan (`0.01ms` / `opacity` saja). |

---

## 4. Panduan Komponen (`shadcn/ui` + Lucide Icons)

| Komponen | Spesifikasi Implementasi |
| :--- | :--- |
| **Icons** | **100% Lucide React** (`Home`, `QrCode`, `Users`, `CloudUpload`, `Sun`, `Moon`, `CheckCircle2`, `Clock`, `AlertTriangle`, `Lock`, `MapPin`, `ShieldAlert`). **0 emoji** di kode produksi. |
| **Buttons** | Radius `999px` (pill untuk CTA & filter) atau `10px` (aksi form/tabel), tinggi minimal `40px` (`44px` di mobile), wajib `cursor-pointer`, `active:scale-[0.97]`, dan *disabled spinner* saat async. |
| **Cards** | `rounded-2xl` (`16px`), `border border-[var(--border-default)]`, `bg-[var(--bg-surface)]`, padding `16px` mobile / `20px` desktop. |
| **Badges** | `rounded-full px-2.5 py-0.5 text-[11px] font-semibold` + selalu berpasangan dengan **ikon Lucide 12px** (aksesibilitas buta warna). |
| **Read-Only External Banner** | Banner info biru lembut dengan ikon `Lock` untuk setiap record dengan `source_app != 'simpes-core'` (`MSGC BK Lokal`, `Aplikasi Kurikulum`, `Aplikasi Kesiswaan`). |

---

## 5. Blueprint Figma (Siap Eksekusi via Figma MCP)

Saat Figma MCP sudah terhubung di Plugins Manager, blueprint berikut siap langsung dibuat ke file Figma baru (`SIMPES SR 8 — Design System & Prototype`):
1. **Variable Collections**:
   - `Color / Surface & Text` (Modes: `Light`, `Dark (Shift 3)`)
   - `Color / Accent` (Modes: `Navy SR 8`, `Maroon Kemensos`, `Emerald Care`, `Indigo Modern`)
   - `Spacing & Radius` (`space/2` s.d. `space/6`, `radius/card = 16`, `radius/pill = 999`)
2. **Component Sets**: `Button` (Primary, Dark, Outline, Ghost × Sm, Md), `StatusBadge` (Present, Late, Absent, Info, ReadOnly), `KpiCard`, `StudentListRow`, `FloatingCapsuleDock`, `DesktopSidebar`, `HeroProfileCard`.
3. **Artboards (Screens)**:
   - `01 — Mobile PWA Dashboard (390×844)` (Light & Dark)
   - `02 — Mobile PWA QR Scanner Split View (390×844)` + `Vaul Bottom Sheet` + `Partial Success Modal`
   - `03 — Mobile Student 360° Profile (390×844)` (Growly Hero + 5 Pill Tabs)
   - `04 — Desktop Wakasek & Admin Dashboard (1440×900)` (Light & Dark)
4. **Figma Motion Keyframes** (Emil Kowalski Curve): `EASE_OUT` dengan custom cubic bezier `(0.32, 0.72, 0, 1)` pada transisi *Bottom Sheet*, *Toast Stack*, dan *Scan Reticle Flash*.

---

## 6. Pre-Delivery UI/UX QA Checklist (`ui-ux-pro-max`)
- [ ] Nol emoji dipakai sebagai ikon UI (seluruhnya Lucide SVG `viewBox="0 0 24 24"`).
- [ ] Seluruh elemen klik memiliki `cursor-pointer`, *visible focus ring*, dan *tactile press* `active:scale-[0.97]`.
- [ ] Kontras teks ≥ 4.5:1 terverifikasi di **Light Mode** maupun **Matte Dark Mode** (untuk ke-4 Accent Presets).
- [ ] Tidak ada *horizontal overflow* pada viewport `375px`, `390px`, `768px`, `1024px`, dan `1440px`.
- [ ] Konten bawah pada Mobile PWA memiliki `padding-bottom ≥ 96px` agar tidak tertutup *Floating Capsule Dock*.
- [ ] `<MotionConfig reducedMotion="user">` aktif secara global di `src/app/layout.tsx`.
