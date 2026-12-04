# Manager Dashboard & Laporan Maintenance (SPARTA Engineering)

> **Status**: `Active`  
> **Terakhir diperbarui**: 2026-11-24

## User Story

- Sebagai **Coordinator (Level BMC) / Manager (Level BNM) / Head of Engineering**, saya ingin memantau dashboard operasional yang terhubung langsung ke **database riil PostgreSQL** (2.254 unit equipment, 468 ruangan, 162 teknisi ES, dan laporan aktif).
- Sebagai **Coordinator & Manager**, saya ingin halaman **Laporan Maintenance** (`/dashboard/reports`) mengadopsi standar tampilan role BMC di `sparta-maintenance`, mencakup filter scope cepat (_Semua, Laporan Aktif, Review Coord, Review Manager, Selesai, Draft_), pencarian teknisi/aset, serta workbench review laporan berjenjang (_Setujui, Minta Revisi, Tolak_).

## Notifikasi dalam aplikasi

- Dashboard, Aktivitas BES, Laporan Maintenance, detail laporan reviewer, dan Izin Kerja K3 memakai panel shadcn yang sama. Badge menghitung notifikasi belum dibaca. Panel memakai header hitam arang, tab aktif oranye, dan daftar netral. Tab Belum dibaca memuat jumlah item. Penanda oranye menandai item baru, dan tindak lanjut PJU yang belum dibaca mendapat penekanan dengan latar oranye muda.
- BES menerima keputusan izin kerja, revisi checklist, serta penolakan atau penyelesaian checklist dari 30 hari terakhir. BES juga menerima status tindak lanjut PJU/PB/part untuk laporannya sendiri. Penolakan izin tampil selama 30 hari. Bukti ACC akhir MED/003 dan riwayat baca lama tetap tersedia bersama PDF izin.
- BEC, BNM Manager, dan WHM/DWHM menerima checklist yang siap direview pada tahap masing-masing di cabang yang sama. Checklist yang masih menunggu pengisian Form 014/065 tidak masuk notifikasi BEC.
- BNM Manager menerima izin pada tahap Manager di cabangnya. P2K3/Delegate dan Sekretaris P2K3 menerima tautan persetujuan melalui email sebagai pihak eksternal. Tautan membuka detail laporan atau izin yang bersangkutan. Admin melihat panel sesuai kewenangan yang sudah ada.
- Dashboard merender lonceng terlebih dahulu dan meminta jumlah belum dibaca setelah tampil. Daftar serta riwayat baru diminta ketika panel dibuka. Panel menampilkan skeleton pada pemuatan pertama dan mempertahankan daftar saat menyegarkan data. Selama halaman terlihat, penyegaran tiap 30 detik meminta jumlah saja jika panel tertutup dan meminta daftar jika panel terbuka. Menandai dibaca tidak memberi keputusan atau mengubah status dokumen. Notifikasi antrean yang belum dibaca hilang ketika tugas berpindah tahap. Notifikasi yang ditandai dibaca tersimpan di riwayat pengguna untuk peran dan cabangnya.
- Kotak Keluar Email Demo tetap menjadi simulasi pengiriman tautan P2K3/Delegate dan Sekretaris. Pengiriman email produksi belum tersedia. Pesan hasil aksi di halaman form tetap berfungsi sebagai umpan balik aksi tersebut.

## Scope

**Dalam scope:**

1. **Koneksi Database Riil (Opsi A)**:
   - Mengambil metrik langsung dari database Prisma:
     - Total unit Equipment (`2.254 unit`)
     - Total Ruangan (`468 ruangan`)
     - Total Teknisi ES Aktif (`162 teknisi`)
     - Total & Distribusi Status Laporan (`PENDING_COORD`, `PENDING_MANAGER`, `PENDING_REQUESTER`, `COMPLETED`, `DRAFT`, `REJECTED`).
2. **Navigasi Sidebar Terintegrasi**:
   - Kategori Utama: `Dashboard`
   - Kategori `OPERASIONAL & REKAPAN`:
     - `Laporan Maintenance` (`/dashboard/reports`) - Approval checklist & laporan temuan
     - `Izin Kerja K3` (`/dashboard/work-permits`) - Approval form izin kerja (FRM_MED_003)
3. **Halaman Izin Kerja K3 (`/dashboard/work-permits`)**:
   - Menampilkan antrean pengajuan teknisi BES di cabang Manager sesuai [spesifikasi Izin Kerja](../WorkPermit/00_Spec.md).
   - Memberikan badge status, indikator risiko tinggi (Hot Work, Ketinggian, Listrik), serta aksi Setujui / Tolak.
4. **Halaman Laporan Maintenance (`/dashboard/reports`)**:
   - Dikhususkan untuk role reviewer/management (`COORD`, `MANAGER`, `ADMIN_HO`, `SUPER_ADMIN`).
   - Untuk teknisi (`ES`), rute ini menampilkan `PlaceholderScreen` ("Laporan - Under Construction") konsisten dengan menu mobile ES lainnya (Aktivitas & Preventif).
   - Palette identitas SPARTA Engineering (kepatuhan `/frontend-design`): Bebas dari aksen biru ritel generic, menggunakan oranye signature SPARTA (`#ff8a2a`), deep navy (`#0b1728`), serta slate pekat.
   - Header bar atas: Tombol toggle sidebar, breadcrumb `Laporan Maintenance`, tombol aksi `Ekspor XLSX` (dark deep navy `#0b1728` profesional), lonceng notifikasi (badge oranye berdasarkan jumlah belum dibaca), serta avatar profil user.
   - Counter summary dinamis: `Total {n} laporan sesuai filter` dengan angka tebal.
   - Quick Filters button (kotak rounded-lg/md):
     - Active state: Oranye SPARTA (`bg-[#ff8a2a] text-slate-950 font-bold shadow-2xs`).
     - Inactive state: Putih bersih `bg-white text-slate-700 border border-slate-200/90 hover:bg-slate-50`.
     - Pilihan filter: `Semua`, `Laporan aktif`, `Lewat SLA`, `Review Coord`, `Review Manager`, `Revisi`, `Selesai`, `Draft`. V14.6H: `Revisi` = `NEEDS_REVISION`; `Laporan aktif`/`Lewat SLA` mencakup `PENDING_REQUESTER`; kartu antrean review hanya memuat tahap milik role tanpa fallback (`docs/02_Features/ReportReviewFlow/00_Spec.md`).
   - Baris pencarian dan kontrol: Input pencarian dengan fokus border oranye SPARTA (`#ff8a2a`), serta tombol `Filter` (dengan ikon filter).
   - Panel filter lipat (`Area`: `Semua Area`, `Area Office`, `Area Warehouse`; `Kategori`: `Semua Kategori`, `Preventif`, `Insidental`) di `components/reviewer/reviewer-reports-table.tsx` (sejak U2, filter tersimpan di URL dan dihitung di server) menggunakan komponen bersama `SpartaFilterSelect` (`components/ui/sparta-filter-select.tsx`) berbasis shadcn `Select` dengan fokus aksen oranye SPARTA, menggantikan elemen `<select>` bawaan browser.
   - Tabel Daftar Laporan Presisi:
     - `Laporan`: Nomor laporan berkarakter monospace tebal dengan hover aksen oranye SPARTA dan panah keluar (`↗`).
     - `Update`: Format tanggal dan jam Indonesia (e.g. `14 Okt 2026, 10.49`).
     - `Target & Lokasi`: Nama unit aset equipment / ruangan serta subtext area (e.g. `Office - Lt 2 Server`).
     - `Cabang`: Nama cabang kerja engineering (e.g. `HEAD OFFICE`).
     - `Teknisi ES`: Nama teknisi lapangan serta NIK.
     - `Biaya`: Format stacked label `Estimasi` dan `Realisasi`.
     - `Status`: Pill badge status berjenjang (`Draft`, `Selesai`, `Review Coord`, `Review Manager`, `Revisi`, `Ditolak`).
     - `Aksi`: Tombol aksi detail laporan.
- **Halaman Detail Laporan (`/dashboard/reports/[reportCode]`) Berstandar Sparta Maintenance**:
   - Header & Navigasi: Breadcrumb `Laporan Maintenance > [reportCode]`, lonceng notifikasi, serta identitas user.
   - Hero Header: Kode laporan tebal, status badge, jumlah item bermasalah, serta tombol aksi:
     - `Laporan Final PDF` / `Lihat Draft PDF` (membuka `/api/reports/[reportCode]/pdf` yang terproteksi autentikasi & otorisasi).
     - `Siapkan Laporan Lengkap PDF` (generate/sinkronisasi ulang PDF ke Google Drive secara instan).
   - Metadata Info Card (2 baris informatif):
     - Baris 1: Target/Objek, Kode Unit/Ruangan, NIK & Nama Teknisi ES, Cabang.
     - Baris 2: Komposisi & Kelengkapan Form (Status, Item bermasalah, Indikator kelengkapan checklist/tindak lanjut/bukti penyelesaian, Label periode checklist sesuai `Bulanan`/`Mingguan`/`3 Bulanan`/`6 Bulanan`), Riwayat Waktu (Dibuat, Update, Selesai), Estimasi, Realisasi, & Selisih Biaya (Form 014), serta status Persetujuan aktual (`BEC`, `Manager`, `Requester` beserta timestamp WIB).
   - Tab Navigasi Terpadu:
     - Tab `Checklist`: Kategori item form checklist resmi SAT dengan ID, Item, Kondisi sesuai nilai tersimpan, estimasi, dan foto bukti. Dilengkapi sub-filter (`Semua`, `Bermasalah`, `Ada foto`).
     - Tab `Pekerjaan & Biaya`: Rincian Form 014 (Estimasi Biaya Sipil & ME), Form 065 (Form Perbaikan / Penggantian Spare Part Equipment), atau status eksplisit `Repair Tanpa Biaya`, serta rincian bukti penyelesaian pekerjaan (foto pekerjaan, bon pembelian, transfer pengembalian dana, actual Rp untuk 014; serah terima unit, foto dengan unit saat perbaikan, foto selfie dengan user untuk 065). Untuk laporan historis yang berstatus `COMPLETED` sebelum aturan bukti penyelesaian diterapkan, indikator kelengkapan menampilkan `Selesai (Laporan Historis)` tanpa mewajibkan unggahan retroaktif.
     - Tab `Dokumentasi`: Galeri foto bukti visual checklist lapangan & bukti penyelesaian pekerjaan. Thumbnail bukti pada editor dan detail laporan dapat dibuka dalam Dialog preview bersama, dengan label kategori foto dan tanpa Image Optimizer.
     - Tab `Riwayat Aktivitas`: Kronologi status laporan mencakup histori revisi, histori approval berjenjang (`BEC`, `Manager`, `Requester`) beserta catatan persetujuan opsional, serta histori pelaksanaan pekerjaan (`PJU Online`, `Proses PB`, `Pengambilan Stock`, `Mulai Pekerjaan`, `Selesai`) dengan timestamp server WIB dan identitas pelaksana. Waktu pertama siap direview disimpan dalam `checklistPayload.reviewSubmittedAt`; waktu selesai mengikuti histori FINISH_WORK atau ACC final Manager. Laporan lama tanpa waktu yang dapat dibuktikan ditandai tidak tercatat, bukan memakai `updatedAt` terakhir. Approval dan execution ditampilkan secara kronologis.
     - Tab `Aksi`: Panel keputusan Coordinator, Manager, & Requester (Setujui dengan kolom catatan opsional, Minta Revisi dan Tolak Permanen dengan alasan wajib; dialog menampilkan konsekuensi masing-masing, V14.6B). Modal review cepat di `/dashboard/reports` juga menyediakan kolom catatan persetujuan opsional untuk ACC. Requester dapat membuka laporan selesai yang telah disetujui Requester dalam cabangnya, secara read-only tanpa aksi review atau sinkronisasi ulang PDF.

6. **Otomatisasi Generate PDF & Sinkronisasi Google Drive**:
   - Pemicu Submit: Saat teknisi ES melakukan submit laporan di `submitChecklistAction`, sistem langsung memproses pembuatan dokumen PDF resmi.
   - Format PDF Resmi SAT: Memuat identitas PT Sumber Alfaria Trijaya Tbk, Division Property & Development, Department Building & Maintenance, nomor formulir NRA, data unit/lokasi, tabel checklist terperinci, catatan teknisi, serta blok tanda tangan tiga tingkat (Teknisi ES, Coordinator, Manager).
   - Struktur Google Drive: Mengunggah PDF ke folder path terstruktur:
     `{branchName}/Engineering/Checklist/{areaName}/{periodKey}/{reportCode}/01 - Dokumen/{reportCode} - Laporan Final.pdf`.
   - Persistensi Database: Menyimpan `finalPdfDriveUrl` dan `finalPdfFolderUrl` di tabel `ChecklistReport` pada database PostgreSQL.

7. **Widget Laporan Menunggu Review (Dashboard Utama)**:
   - Menggantikan progress bar Distribusi Status & SLA lama dengan widget ringkasan "Laporan Menunggu Review" (100% terminologi SPARTA Engineering: Review Coord, Review Manager, tanpa label BMC toko).
   - Header widget: Judul "Laporan Menunggu Review", Subtitle "Estimasi dan penyelesaian pekerjaan yang perlu segera ditinjau", serta tombol aksi "Buka tabel ↗" menuju `/dashboard/reports`.
   - Kolom tabel ringkas: Laporan (nomor & tanggal), Lokasi & Target (area, ruangan/equipment, teknisi ES), Status badge (`Review Coord`, `Review Manager`), serta Umur laporan (dihitung sejak tanggal submit). Kolom biaya ditiadakan agar proporsional dan fokus pada validasi teknis.
   - Layout grid: Berdampingan dengan panel "Batas SLA per status" dengan ketinggian serasi (h-full).
   - Dashboard utama bersih dan fokus: alur persetujuan terpusat pada Laporan Maintenance (`/dashboard/reports`) dan Izin Kerja K3 (`/dashboard/work-permits`).

**Luar scope:**

- Modifikasi skema tabel Prisma yang telah ada.

## Aturan Bisnis & Tampilan

1. Seluruh metrik KPI dihitung dinamis dari database PostgreSQL riil via Prisma.
2. Alur approval laporan mengikuti rantai komando SPARTA Engineering:
   - Teknisi ES submit -> `PENDING_COORD` (Review Coord / BMC) -> `PENDING_MANAGER` (Review Manager / BNM) -> `COMPLETED`.
3. Mengikuti kaidah `frontend-design` dan `antislop`:
   - Bebas dari em dash. Gunakan tanda baca standar seperti titik dua, koma, atau titik.
   - Warna aksen oranye SPARTA (`#ff8a2a`) dengan teks hitam pekat `text-slate-950 font-bold`.
   - Tanpa efek dekoratif generik atau filler yang tidak relevan.

## U2 — Kerangka Reviewer dan Paginasi Laporan (2026-12-01)

Arah UI flat mengikuti SPARTA Maintenance (lihat DESIGN.md). Logika approval tidak berubah.

Masalah:
- Hanya Dashboard yang punya header dengan tombol menu HP. Laporan Maintenance, Izin Kerja K3,
  dan detail laporan memasang sidebar tanpa pembuka di HP, sehingga reviewer di HP tidak dapat
  berpindah halaman. Tiap halaman membuat header sendiri (judul, ekspor, lonceng, avatar).
- Laporan Maintenance memuat seluruh laporan cabang sekaligus beserta isi checklist dan item,
  lalu memfilter di browser. Dengan data produksi (125 BES) halaman makin lambat.

Keputusan:
1. **Satu kerangka reviewer** (`components/reviewer/reviewer-shell.tsx`) untuk Dashboard,
   Laporan Maintenance, detail laporan, dan Izin Kerja K3: komponen shadcn **Sidebar** (Base UI)
   berwarna ink, dapat diciutkan ke ikon di desktop dan menjadi laci (sheet) di HP; header lengket
   berisi tombol sidebar, breadcrumb, aksi halaman, lonceng notifikasi, dan menu profil. Menu yang
   tampil tetap mengikuti peran (Izin Kerja K3 hanya Manager).
2. **Paginasi server** untuk Laporan Maintenance: 25 laporan per halaman, urut terbaru. Filter
   cepat, area, kategori, dan pencarian disimpan di URL (`?filter=&area=&category=&q=&page=`)
   dan dihitung di server di dalam cakupan cabang reviewer yang sama. "Lewat SLA" = status
   menunggu review dan dibuat lebih dari 2 hari lalu. Tampil "Menampilkan a–b dari N" dengan
   tombol Sebelumnya/Berikutnya.
3. **Ekspor XLSX** mengambil seluruh hasil filter dari server (maksimal 5.000 baris), bukan hanya
   halaman yang tampil.
4. Daftar tidak lagi memuat relasi item checklist; jumlah item memakai hitungan.
5. Kartu "Laporan Menunggu Review" di Dashboard hanya mengambil laporan yang sedang menunggu review.

Di luar U2: isi Dashboard, tabel Izin Kerja (tanpa paginasi, jumlahnya kecil), dan isi detail laporan (U4).

## Aksen Warna — Dashboard Reviewer (2026-12-01)

Product owner menilai hasil U1–U4 terlalu polos. Arah diperbarui di DESIGN.md (Accent pass): oranye
lebih dalam `#f2561d` dengan teks ink, satu hero gradasi ember per dashboard, sudut kartu 16px.
Data, query, dan alur approval tidak berubah.

Keputusan:
1. Menu aktif di sidebar reviewer berupa pill oranye dengan teks ink; area konten memakai latar
   `canvas`, header tetap putih.
2. Ringkasan dashboard: kartu **Laporan Selesai** menjadi hero (persentase selesai, progres,
   checklist/perbaikan/menunggu kerja). **Antrean Approval** dan **Laporan & Checklist** menjadi
   kartu putih dengan ikon oranye lembut dan bar komposisi (Coord/Manager/Requester; Equipment/Ruangan).
3. Pemilih periode menjadi segmen (pilihan aktif ink). Sejak 2026-12-04 pemilih ini benar-benar
   memfilter angka; lihat "Filter Area & Periode Ringkasan".
4. Tombol **Semua Laporan** sekarang tautan ke Laporan Maintenance. Tombol **Aktivitas** yang tidak
   punya aksi dihapus.
5. Titik warna tahap SLA memakai brand / brand-tint / ink, tanpa biru atau ungu.
6. Kartu Menunggu Review dan Batas SLA mengikuti token (tanpa stone/orange literal, tanpa teks 11px).
7. `manager-status-sla-distribution.tsx` dihapus karena tidak dipakai.
8. Tahap 2 (2026-12-01): brand `#ff7a2e`; hero Laporan Selesai berteks ink di atas gradasi oranye
   terang. Izin Kerja K3 dan modal review: warna literal orange/stone diganti token, teks 9–11px
   menjadi 12px (header gelap modal tetap, dibahas di U5).

## Filter Area & Periode Ringkasan (2026-12-04)

Sebelumnya pemilih periode (Bulan/Kuartal/Tahun) dan filter area (Semua/Office/Warehouse) di header
dashboard hanya mengganti tampilan: server selalu menghitung semua area sepanjang waktu. Keputusan
product owner: keduanya dibuat berfungsi.

1. Pilihan disimpan di URL dan dihitung di server, seperti filter Laporan Maintenance (U2):
   `/dashboard?area=OFFICE|WAREHOUSE&period=MONTHLY|QUARTERLY`. Default `area` = semua,
   `period` = `YTD` (tidak ditulis di URL). Nilai tidak dikenal kembali ke default.
   Parameter `view=manager` tetap dipertahankan. Parser dan rentang tanggal ada di
   `lib/manager-dashboard-query.ts`.
2. Rentang periode memakai kalender WIB (`lib/wib-time.ts`), dari 00:00 WIB hari pertama sampai
   sekarang: **Bulan** = bulan berjalan, **Kuartal** = kuartal berjalan (Jan–Mar, Apr–Jun, Jul–Sep,
   Okt–Des), **Tahun** = 1 Januari tahun berjalan. Laporan masuk periode berdasarkan `createdAt`.
3. **Area** berlaku untuk semua angka laporan dan kartu Menunggu Review (`area.type` laporan).
4. **Periode** hanya berlaku untuk angka hasil kerja: kartu hero **Laporan Selesai** (persentase,
   checklist, perbaikan, menunggu kerja) dan kartu **Laporan & Checklist** (total, equipment/ruangan,
   ditolak). Deskripsinya menyebut periode aktif, mis. "Laporan dibuat bulan ini (Desember 2026)".
5. Antrean tidak ikut periode supaya tidak ada laporan tertunda yang tersembunyi: kartu **Antrean
   Approval**, panel **Batas SLA**, dan kartu **Menunggu Review** selalu memuat semua laporan yang
   sedang menunggu (sesuai area).
6. Perbaikan data: bar **Equipment/Ruangan** di kartu Laporan & Checklist sebelumnya memakai jumlah
   master equipment dan ruangan, bukan jumlah laporan. Sekarang dihitung dari laporan dalam periode:
   Equipment = laporan dengan `equipmentId`, Ruangan = sisanya.
7. Query `recentReports` (10 laporan beserta item) dihapus dari statistik dashboard karena tidak dipakai
   tampilan mana pun.
8. Saat filter berganti, halaman dimuat ulang lewat navigasi router (`useTransition`); angka lama tetap
   tampil sampai data baru siap.
