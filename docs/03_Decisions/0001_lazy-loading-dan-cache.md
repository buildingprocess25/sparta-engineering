# ADR-0001: Lazy Loading Klien dan Batas Cache Data

> **Tanggal**: 2026-12-04  
> **Status**: `Accepted`

## Konteks

Audit 2026-12-04 menemukan aplikasi belum memakai lazy loading maupun cache data:

- Library `xlsx` diimpor statis di `components/reviewer/reviewer-reports-table.tsx` dan
  `components/manager-dashboard/work-permits-view.tsx`, padahal hanya dipakai saat tombol Export diklik.
- Halaman isi form `app/dashboard/reports/new/[reportType]/[formId]/page.tsx` (Server Component)
  mengimpor 17 form klien sekaligus walaupun hanya satu yang dirender. Docs Next 16
  (`node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`): dynamic import Client Component
  dari Server Component **tidak** dipecah otomatis, jadi pemecahan harus dari Client Component.
- `loading.tsx` baru ada di Aktivitas, Preventif, dan Buat Laporan. Dashboard, daftar Laporan, dan
  detail laporan tampak diam saat pindah halaman.

Ukuran awal JS entry (build produksi, belum gzip): halaman isi form ±1,01 MB, Laporan ±847 KB,
Izin Kerja ±796 KB.

## Opsi yang Dipertimbangkan

| Opsi | Pro | Kontra |
|---|---|---|
| A. Lazy `xlsx`, `next/dynamic` form lewat pembungkus klien, `loading.tsx` | Tanpa migration, tanpa ubah alur bisnis, risiko kecil | Form muncul setelah chunk-nya terunduh (ditutup skeleton) |
| B. Cache data laporan (`unstable_cache` / `"use cache"`) | Query DB berkurang | Status approval/SLA/KPI bisa basi; `unstable_cache` sudah model lama di Next 16 dan `"use cache"` butuh Cache Components di semua route |
| C. Cache data master (ruangan, area, form per ruangan) | Data jarang berubah | Data master akan berubah besar saat Location Master; lebih aman sekalian di tahap itu |

## Keputusan

Opsi A dikerjakan sekarang:

1. `xlsx` dimuat dengan `await import("xlsx")` di dalam handler Export.
2. Halaman isi form merender `ChecklistFormLoader` (Client Component) yang memakai `next/dynamic`
   per form; hanya form sesuai `formId` yang diunduh. Props dan server action tetap dikirim dari
   halaman server seperti sebelumnya. Saat chunk dimuat tampil skeleton form.
3. `loading.tsx` (skeleton statis `components/shared/dashboard-route-loading.tsx`) ditambah untuk
   `/dashboard`, `/dashboard/reports`, `/dashboard/reports/[reportCode]`, serta
   `/dashboard/work-permits` dan `/dashboard/checklists` (agar tidak memakai skeleton ringkasan dari
   `/dashboard`). Skeleton meniru shell reviewer (sidebar 16rem mulai `md`, header 56px) supaya
   sidebar Coord/Manager tidak berkedip hilang. Skeleton tidak membaca sesi supaya tetap statis.

Opsi B ditolak untuk data laporan: status harus selalu terbaru. Opsi C ditunda ke tahap Location Master.

## Konsekuensi

**Positif:**
- JS awal halaman isi form, Laporan, dan Izin Kerja lebih kecil; terasa di HP teknisi bersinyal lemah.
- Navigasi langsung menampilkan kerangka halaman.

**Negatif / Trade-off:**
- Klik Export pertama sedikit tertunda karena `xlsx` diunduh saat itu.
- Form baru harus didaftarkan di `ChecklistFormLoader`, bukan di halaman.
