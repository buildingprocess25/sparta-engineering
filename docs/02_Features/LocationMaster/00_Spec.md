# Feature Spec: Master per Lokasi (L1 & L2)

Status: DRAFT untuk disetujui (2026-12-01). Belum ada kode atau migration.

## Latar Belakang

Saat ini lokasi hanya berupa teks bebas: `User.branchName`, `User.location`, dan
`Equipment.branchName`. Laporan tidak menyimpan lokasi; cakupan reviewer dan approver
izin kerja ditentukan oleh **teks cabang yang sama persis** dengan pembuat laporan.
`Area` adalah jenis bangunan (Branch, WH, WHC, Depo, Bulky, Store Hub, Gudang Anak),
bukan lokasi.

Temuan dari database produksi (rekap read-only, 2026-12-01):

| Temuan | Dampak |
|---|---|
| 125 BES dan 32 Koordinator pada 28 cabang; Manager/Requester hanya akun Head Office | Manager/Requester per lokasi menyusul dari login-sparta |
| `User.location` BES berisi daftar bangunan dipisah koma, mis. `CIKOKOL, BULKY IMAM BONJOL`, `SIDOARJO, BULKY BERBEK` | Satu BES memegang beberapa bangunan |
| Koordinator tercatat di `WH PARUNG`, `SERANG`, `WH KARAWANG`, `WH BENGKULU`, `WH BANDUNG`, sedangkan BES lokasi tersebut tercatat di cabang `CIKOKOL`, `CILEUNGSI`, `PALEMBANG`, `BANDUNG` | Dengan aturan teks cabang sama, antrean Koordinator tersebut kosong di produksi |
| Penulisan tidak seragam: `WH PALANGKARAYA` vs `PALEMBANG`, `BANDUNG` vs `WH BANDUNG` (dua gudang berbeda) | Perlu alias resmi |

Data Master Drive (Engineering/Data Master) adalah sumber lokasi dan pemetaan
Koordinator; database produksi menjadi sumber penulisan lama yang harus dicocokkan.

## Tujuan

- **L1 — Daftar lokasi resmi.** Satu master cabang dan bangunan dengan nama tampil
  berawalan jenis (WH Bekasi, Bulky Jambi, Depo Balaraja) dan alias penulisan lama.
  Pengguna terhubung ke satu atau beberapa lokasi.
- **L2 — Cakupan per lokasi.** Laporan menyimpan lokasinya. Antrean dan hak keputusan
  Koordinator, Manager, Requester, serta approver izin kerja mengikuti lokasi, bukan
  teks cabang.

Di luar cakupan: ruangan per lokasi (L3), equipment per lokasi (L4), integrasi
login-sparta, struktur folder Google Drive (tetap memakai nama cabang lama).

## L1 — Daftar Lokasi Resmi

### Data

| Model | Field | Keterangan |
|---|---|---|
| `Branch` (cabang) | `id`, `code` unique (mis. `CIKOKOL`), `name` (mis. `Cikokol`), `aliases String[]`, `isActive` | 28 cabang + `HEAD_OFFICE` |
| `Location` (bangunan) | `id`, `code` unique (mis. `WH_PARUNG`), `name` (nama tampil, mis. `WH Parung`), `type` (`WH`, `BULKY`, `DEPO`), `branchId`, `aliases String[]`, `isActive` | 54 bangunan |
| `UserLocation` | `userNik`, `locationId` (PK gabungan) | BES, Koordinator, Requester: banyak lokasi |
| `User.branchId` | `String?` | Cabang resmi user; Manager memakai cabang ini |

Kolom teks lama (`branchName`, `location`) tetap ada dan tidak diubah, sebagai jejak
dan fallback. Migration hanya menambah tabel/kolom.

### Aturan nama dan alias

- Nama tampil selalu berawalan jenis: `WH`, `Bulky`, `Depo`. "WH X" sama dengan "X".
- Pencocokan alias: huruf besar, spasi dirapikan, tanpa awalan `WH ` opsional, garis
  miring diperlakukan sebagai alternatif (`DEPO ACEH/ LHOKSEUMAWE`).
- Alias yang diketahui: `MAKASAR` → WH Makassar; `BANDUNG` → WH Bandung 1;
  `WH BANDUNG`, `BANDUNG 2` → WH Bandung 2; `DEPO TEBING TINGGI/ SIANTAR` → Depo Tebing
  Tinggi; `DEPO ACEH/ LHOKSEUMAWE` → Depo Lhokseumawe.
- Bukan alias (bangunan berbeda): `JAMBI` ≠ `BULKY JAMBI`, `PLUMBON` ≠ `BULKY PLUMBON`,
  `BALARAJA` ≠ `DEPO BALARAJA`.
- Cilacap adalah cabang sendiri.

### Daftar lokasi (draft, diverifikasi dengan Data Master Drive)

| Cabang | Bangunan |
|---|---|
| Bali | WH Bali |
| Bandung | WH Bandung 1, WH Bandung 2 |
| Banjarmasin | WH Banjarmasin, WH Palangkaraya |
| Batam | WH Batam |
| Cianjur | WH Cianjur |
| Cikokol | WH Cikokol, Bulky Imam Bonjol, WH Parung, WH Serang, WH Balaraja, Depo Balaraja |
| Cilacap | WH Cilacap |
| Cileungsi | WH Cileungsi, Bulky Cipinang, WH Bekasi, WH Bogor, WH Karawang |
| Gorontalo | WH Gorontalo |
| Jambi | WH Jambi, Bulky Jambi |
| Jember | WH Jember |
| Klaten | WH Klaten, Bulky Solo |
| Lampung | WH Lampung, WH Kotabumi |
| Lombok | WH Lombok, Depo Sumbawa |
| Luwu | WH Luwu |
| Madiun | WH Madiun |
| Makassar | WH Makassar |
| Malang | WH Malang |
| Manado | WH Manado |
| Medan | WH Medan, Depo Banda Aceh, Depo Lhokseumawe, Depo Tebing Tinggi |
| Palembang | WH Palembang, WH Bengkulu |
| Pekanbaru | WH Pekanbaru |
| Plumbon | WH Plumbon, Bulky Plumbon |
| Pontianak | WH Pontianak, Depo Ketapang |
| Rembang | WH Rembang |
| Semarang | WH Semarang |
| Sidoarjo | WH Sidoarjo, Bulky Berbek, Depo Balikpapan, Depo Kupang, Depo Samarinda |
| Tegal | WH Tegal |

53 bangunan teridentifikasi; bangunan ke-54 diambil dari Data Master Drive saat impor.
Head Office bukan lokasi checklist; akun HO tetap melihat semua cabang.

### Impor dan pencocokan

- Master cabang/lokasi disimpan di repo (`lib/locations/master-data.ts`) dan dimuat
  dengan skrip idempotent (upsert by `code`).
- Skrip pencocokan user (`scripts/link-user-locations.ts`) memecah `User.location`
  berdasarkan koma, mencocokkan setiap bagian dan `branchName` melalui alias, lalu
  mengisi `UserLocation` dan `User.branchId`. Mode bawaan **pratinjau** (daftar cocok,
  tidak cocok, ambigu); `--apply` menulis. Tidak ada data user yang dihapus atau diubah
  selain kolom baru.
- Koordinator: lokasi diambil dari file pemetaan Koordinator–lokasi hasil Data Master
  (DATA ES), diperiksa pengguna sebelum `--apply`. Koordinator tanpa pemetaan tetap
  memakai fallback teks cabang (lihat L2).
- Lokasi tanpa Koordinator sendiri (semua Bulky/Depo dan WH Palangkaraya) mengikuti
  Koordinator WH yang BES-nya memegang lokasi itu.
- Demo/UAT: akun demo WH Parung dipetakan ke `WH_PARUNG` (cabang Cikokol).

## L2 — Cakupan per Lokasi

### Lokasi laporan

`ChecklistReport.locationId String?` diisi server saat draft dibuat dan tidak berubah:

1. Draft dari tugas PIC: lokasi penugasan (`PicAssignment.locationId String?`, diisi saat
   impor/penugasan; BES dengan satu lokasi diisi otomatis).
2. Laporan non-tugas (Perbaikan/Temuan, General Checklist): BES memilih lokasi dari
   lokasi miliknya di langkah pemilihan area; otomatis bila hanya satu.
3. Server menolak lokasi yang bukan milik BES.
4. Laporan lama tanpa lokasi (`null`) tetap memakai aturan teks cabang (fallback).

Laporan pengganti (V14.6G.4) dan revisi memakai lokasi laporan asal.

### Aturan cakupan

| Peran | Melihat dan memutuskan laporan |
|---|---|
| BES | Laporan miliknya (tidak berubah) |
| Koordinator | `locationId` ∈ lokasi Koordinator |
| Manager | `location.branchId` = `User.branchId` Manager |
| Requester | `locationId` ∈ lokasi Requester; bila Requester belum punya lokasi, cabangnya |
| Admin HO / Super Admin | Semua (tidak berubah) |

Fallback: user tanpa lokasi/cabang resmi, atau laporan tanpa `locationId`, memakai aturan
teks cabang lama. Fallback ini dihapus setelah seluruh data produksi terhubung.

Aturan diterapkan di server pada satu tempat (`lib/locations/scope.ts`) dan dipakai oleh:
keputusan review dan pelaksanaan (`checklist-review.ts`), akses detail/PDF
(`report-access.ts`), antrean dan KPI dashboard Manager/Koordinator
(`manager-dashboard.ts`), notifikasi (`dashboard-notifications.ts`).

### Izin kerja MED/003

- Manager tahap 1: Manager dengan `branchId` = cabang lokasi BES pemohon (BES lintas
  cabang tidak ada pada data produksi; bila terjadi, ditolak dengan pesan jelas).
- P2K3/Delegate dan Sekretaris: `WorkPermitApprover` tetap per cabang, dicocokkan melalui
  `Branch` (alias) alih-alih teks persis.
- Izin tetap per BES per bulan dan berlaku untuk semua lokasi BES.

### Tampilan

- Nama lokasi tampil (berawalan) di detail laporan, daftar laporan, antrean reviewer,
  dan PDF. Laporan lama tanpa lokasi menampilkan teks cabang lama.
- BES dengan beberapa lokasi memilih lokasi pada langkah pemilihan area laporan non-tugas.
- Tidak ada perubahan desain lain.

## Keputusan yang Dibutuhkan

1. Nama tampil Bandung: `WH Bandung 1` dan `WH Bandung 2`.
2. Bangunan ke-54 dan pemetaan Koordinator–lokasi dari Data Master Drive (DATA ES).
3. Asumsi Manager per cabang dan Requester per bangunan, sampai data login-sparta tersedia.

## Rencana Tahap

| Tahap | Isi | Migration |
|---|---|---|
| L1a | `Branch`, `Location`, `UserLocation`, `User.branchId`; master data + skrip pencocokan (pratinjau) | Additive |
| L1b | Terapkan pencocokan di UAT (demo) setelah pratinjau disetujui | Data saja |
| L2a | `ChecklistReport.locationId`, `PicAssignment.locationId`; isi saat draft dibuat | Additive |
| L2b | `lib/locations/scope.ts` + penerapan di review, akses, dashboard, notifikasi, izin kerja | Tidak ada |
| L2c | Pemilihan lokasi BES multi-lokasi; nama lokasi di tampilan dan PDF | Tidak ada |

Setiap tahap: tes server untuk aturan cakupan (termasuk fallback), quality gate lengkap,
tanpa migration ke UAT/produksi sebelum disetujui.
