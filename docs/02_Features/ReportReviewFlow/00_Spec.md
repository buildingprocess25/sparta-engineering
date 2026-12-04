# V14.6 Report Review & Revision Flow

> **Status**: `In Progress` (V14.6A–C, V14.6E, V14.6F, V14.6G.2, V14.6H implemented)
> **Terakhir diperbarui**: 2026-11-30

## User Story

> Sebagai **BES, BEC, BNM Manager, dan Requester**, saya ingin proses
> pengajuan, approval, revisi, pengajuan ulang, dan penolakan laporan berjalan
> konsisten, sehingga tidak ada catatan yang hilang, approval tidak diulang
> tanpa alasan, dan setiap keputusan memiliki konsekuensi yang jelas.

## Keputusan Bisnis Final

- **Minta Revisi (`NEEDS_REVISION`)**: BES memperbaiki dan mengirim ulang
  laporan dengan nomor laporan yang sama.
- **Tolak Permanen (`REJECTED`)**: laporan tidak dapat diedit atau dikirim
  ulang. Alasan wajib, histori tetap tersimpan.
- **Return to Reviewer**: pengajuan ulang kembali ke pihak yang meminta revisi
  (BEC, BNM Manager, atau Requester) tanpa mengulang approval sebelumnya.
  Sumber tujuan wajib server-side (`ChecklistReportRevision.reviewStage`).
- Approval sebelumnya tetap tersimpan beserta informasi versi laporan yang
  disetujui.
- Revisi administratif tidak membutuhkan izin kerja aktif; pemeriksaan dan
  pekerjaan fisik tetap wajib izin aktif. Klasifikasi dilakukan server-side,
  tidak hanya berdasarkan deklarasi client. Referensi izin kerja asli tidak
  ditimpa pada revisi administratif.
- Laporan yang ditolak permanen boleh memiliki laporan pengganti untuk objek
  dan periode yang sama, dengan referensi laporan lama, pencegahan duplikasi
  aktif, dan KPI yang tidak ganda.
- **Alur Form 014/065 existing dipertahankan**: checklist → Form 014/065 (jika
  perlu) → ACC BEC → ACC BNM Manager → ACC Requester (jika perlu) →
  pengadaan/pelaksanaan. Tidak ada status baru `WAITING_FOLLOW_UP`. Revisi
  Form 014/065 dapat diedit langsung tanpa mengisi ulang checklist.
- **MED/003**: Minta Revisi (izin yang sama, nomor tetap, data dimuat ulang)
  dibedakan dari Tolak Permanen (menutup pengajuan). Alasan dari Manager,
  P2K3/Delegate, dan Sekretaris P2K3 terlihat oleh BES. Urutan approval tetap.
  Routing pengajuan ulang MED/003 dan approval ulang saat persyaratan keselamatan
  berubah wajib dianalisis dan disetujui sebelum diimplementasikan.

## V14.6A — Catatan Pengajuan dan Approval

Helper bersama `lib/reports/report-notes.ts` mengekstrak seluruh catatan
dari `checklistPayload` dan `approvalHistory`:

| Sumber | Label |
|---|---|
| `generalNotes` | Catatan umum |
| `catatanKeterangan` (FRM_TSM_001) | Catatan / keterangan genset |
| `keterangan` (FRM_TSM_004) | Keterangan pengukuran panel |
| `items[].notes` (termasuk `atsTest.notes` FRM_TSM_001) | Catatan per item |
| `items[].followUp014.catatan` | Catatan estimasi Form 014 |
| `approvalHistory[].notes` | Catatan / alasan reviewer (Setujui, Revisi, Tolak) |

Alasan revisi tersimpan identik di `approvalHistory[].notes` dan
`ChecklistReportRevision.reason`; helper memakai `approvalHistory` agar tidak
duplikat. Catatan bukti penyelesaian dan histori pelaksanaan tetap ditampilkan
di bagian masing-masing.

Tampilan:
- Detail laporan reviewer (`ReportDetailView`) dan detail BES
  (`EsFormDetailView`) menampilkan panel **Catatan Laporan** (catatan
  administratif + catatan reviewer) melalui komponen reusable
  `components/reports/report-notes-panel.tsx`.
- Modal approval (`ReportReviewModal`) menampilkan panel yang sama di tab
  Riwayat, sehingga BNM Manager membaca catatan BES dan BEC sebelum memutuskan.
  `RealReportItem` membawa `approvalHistory` (hanya baca, tanpa query baru).
- PDF menambahkan band **CATATAN LAPORAN & APPROVAL** berisi teks lengkap
  (dibungkus per baris, tidak dipotong) untuk catatan administratif, catatan
  item, catatan Form 014, dan catatan reviewer. Karakter di luar WinAnsi
  diganti agar PDF tetap dapat dibuat.

Tidak ada perubahan database, API, routing, atau authorization.

Validasi lanjutan V14.6A:
- Sanitasi karakter PDF (`toPdfSafeText`) hanya berlaku saat render PDF;
  data di database tidak diubah.
- Form 065 tidak memiliki field "catatan". Isian teks `analisa` dan `tindakan`
  sudah tampil di detail laporan, tetapi belum masuk panel catatan dan band PDF
  catatan. Dicatat sebagai pekerjaan lanjutan (V14.6H).
- Catatan MED/003 (`catatanPasca`, `managerNotes`, `approvalHistory[].notes`
  izin kerja) berada di luar helper laporan dan ditangani pada V14.6G.3.

## V14.6E — Return to Reviewer

- Saat `reject_revision`, server menyimpan `ChecklistReportRevision.reviewStage`
  = tahap reviewer (`PENDING_COORD`, `PENDING_MANAGER`, `PENDING_REQUESTER`).
- Pengajuan ulang checklist (`saveChecklistSubmission`) dan Form 014/065
  (`saveChecklistFollowUp`) memakai `resolveRevisionReturn`:
  - wajib tepat satu revisi terbuka (`resubmittedAt = null`);
  - tujuan = `reviewStage`; untuk baris lama tanpa `reviewStage`, tahap
    `reject_revision` terakhir di `approvalHistory`;
  - bila keputusan terakhir bukan `reject_revision`, revisi terbuka tidak ada
    atau lebih dari satu, atau kedua sumber berbeda, pengajuan ditolak dengan
    pesan jelas (`INVALID_REVISION_HISTORY`) tanpa fallback ke tahap mana pun.
- Revisi Requester hanya dapat kembali ke Requester bila laporan masih
  memerlukan Requester (Form 014/065). Jika tidak, pengajuan ditolak
  (`REQUESTER_NOT_REQUIRED`) agar tidak ada tahap yang dilompati atau diulang
  secara diam-diam. Keputusan bisnis lanjutan untuk kasus ini masih terbuka.
- Tindak lanjut tetap dijalankan: jika perubahan membutuhkan Form 014/065,
  laporan tetap `NEEDS_REVISION` sampai form lengkap, lalu diarahkan ke tahap
  tujuan. ACC berikutnya (Manager → Requester → PJU/PB/Part) dihitung dari isi
  laporan terbaru.
- Approval tahap lain tidak diulang, termasuk bila kondisi item, estimasi, atau
  rincian berubah. Status final dan kotak tanda tangan PDF memakai keputusan
  efektif per tahap (`getEffectiveStageDecisions`): keputusan terakhir setiap
  tahap; `reject_revision` hanya berlaku selama laporan masih `NEEDS_REVISION`.
- Setiap keputusan baru menyimpan `reportVersion` dan `reviewedVersion` di
  `approvalHistory`, ditampilkan sebagai "Versi laporan N" di riwayat, panel
  catatan, dan PDF.
- `workPermitId` revisi tidak ditimpa; hanya laporan lama tanpa referensi izin
  yang diisi izin saat ini. Aturan izin aktif saat revisi: lihat V14.6F.
- Konflik versi dan pengajuan ganda: update status memakai pemeriksaan
  `updatedAt` + status; penutupan revisi memakai `updateMany` dengan
  `resubmittedAt = null` dan membatalkan transaksi bila sudah ditutup proses lain.
- Tidak ada migration. Indeks unik parsial revisi aktif yang sudah ada tetap
  dipakai.

## V14.6F — Izin Kerja pada Revisi

Prinsip: izin kerja melindungi **pekerjaan di lapangan**, bukan perubahan data.
Perubahan kondisi, angka pengukuran, atau foto tidak otomatis dianggap
pekerjaan fisik, karena bisa berupa koreksi salah input atau kelengkapan
dokumentasi pekerjaan sebelumnya.

Klasifikasi per putaran revisi (`resolveRevisionWorkScope`):

| Sumber | Hasil |
|---|---|
| Reviewer mencentang "Perbaikan memerlukan pemeriksaan ulang atau pekerjaan fisik di lapangan" saat Minta Revisi (`approvalHistory[].requiresFieldWork`, ditulis server) | FIELD_WORK, wajib izin aktif; BES tidak dapat membatalkannya |
| BES memilih "Ada pemeriksaan ulang / pekerjaan fisik baru" sebelum mengedit (`?fieldWork=1`) | FIELD_WORK, wajib izin aktif |
| Selain itu | ADMINISTRATIVE, tanpa izin aktif |

Deklarasi BES hanya dapat memperketat aturan. Setelah tercatat FIELD_WORK pada
putaran revisi tersebut, status tidak dapat diturunkan kembali.

Titik validasi:

| Titik | Administratif | Pekerjaan fisik |
|---|---|---|
| Tombol Perbaiki Laporan (detail BES) | tanpa izin | izin aktif |
| Halaman form revisi | tanpa izin | izin aktif (redirect ke detail) |
| Server action kirim ulang checklist | tanpa izin | izin aktif, dicek dalam transaksi |
| Halaman & API Form 014/065 saat revisi | tanpa izin | izin aktif |
| Upload foto saat revisi | tanpa izin (foto bukti pekerjaan sebelumnya) | izin aktif |
| Checklist baru, Form 014/065 awal, Mulai/Selesai Pekerjaan, bukti penyelesaian | tidak berubah: selalu izin aktif | |

Pencatatan: `checklistPayload.revisionWorkLog` (server-owned, nilai dari client
dibuang) menyimpan per revisi: cakupan, sumber (REVIEWER/BES), dan izin
tambahan (`permitId`, `permitCode`) untuk pekerjaan fisik. `workPermitId`
laporan (izin asli) tidak pernah ditimpa. Riwayat Revisi menampilkan
"Revisi administratif · tanpa izin kerja baru" atau "Pemeriksaan ulang /
pekerjaan fisik · izin tambahan …".

Batasan yang disadari: sistem tidak dapat membuktikan secara fisik bahwa BES
tidak turun ke lapangan. Kontrolnya: (1) reviewer dapat mewajibkan izin,
(2) BES menyatakan pekerjaan fisik, (3) jejak audit (cakupan revisi + foto yang
ditambahkan) terlihat oleh reviewer saat review berikutnya, (4) jalur kerja
fisik utama (checklist baru, Mulai/Selesai Pekerjaan) tetap wajib izin.

Tidak ada migration; data baru disimpan dalam kolom JSON yang sudah ada.

## V14.6G.2 — Revisi Langsung Form 014/065

Masalah sebelumnya: setelah Form 014/065 lengkap, halaman tindak lanjut menolak
revisi dan service hanya menerima tindak lanjut yang belum lengkap. BES harus
membuka ulang seluruh checklist, lalu mengisi ulang Form 014/065.

Alur sekarang (alur pengajuan dan approval tidak berubah):
- Detail laporan BES berstatus `NEEDS_REVISION` yang memuat Form 014/065
  menampilkan dua pilihan: **Perbaiki Form 014/065 Saja** dan
  **Perbaiki Checklist & Form** (jalur lama, tetap tersedia).
- Halaman `/dashboard/reports/[reportCode]/follow-up` menerima revisi langsung,
  menampilkan alasan revisi, dan memuat rincian 014/065 sebelumnya
  (prefill existing editor).
- `saveChecklistFollowUp` memanggil `completeChecklistFollowUp(...,
  { allowCompleted: true })` hanya untuk `NEEDS_REVISION`. Jawaban checklist
  (kondisi, foto, catatan) selalu diambil dari payload server; client hanya
  dapat mengubah rincian Form 014/065. Ringkasan biaya/spare part dihitung ulang.
- Setelah dikirim: kembali ke tahap peminta revisi (V14.6E), revisi ditutup
  dengan `resubmittedPayload` sehingga Riwayat Revisi menampilkan perubahan
  014/065, nomor laporan, foto, dan izin asli tetap.
- Izin kerja mengikuti V14.6F: administratif tanpa izin; bila reviewer menandai
  pekerjaan fisik, izin aktif wajib dan dicatat sebagai izin tambahan.
- Laporan yang sedang direview (`PENDING_*`) tetap tidak dapat diedit.
- Jika revisi juga menyangkut checklist, BES memakai jalur checklist; Form
  014/065 tetap terisi ulang otomatis dan wajib dikonfirmasi sebelum dikirim.

## V14.6B — Minta Revisi vs Tolak Permanen

| | Minta Revisi (`reject_revision`) | Tolak Permanen (`reject`) |
|---|---|---|
| Status | `NEEDS_REVISION` | `REJECTED` |
| Alasan | Wajib (UI, server action, dan `saveChecklistReview`) | Wajib (UI, server action, dan `saveChecklistReview`) |
| Konsekuensi | BES memperbaiki dengan nomor laporan sama; kembali ke tahap peminta (V14.6E) | Laporan ditutup; tidak dapat diedit, dikirim ulang, atau diubah Form 014/065-nya |
| Data | `ChecklistReportRevision` dibuka | Tidak ada revisi; alasan di `approvalHistory` |

- Teks keputusan dari satu sumber `lib/reports/review-decision-copy.ts`, dipakai
  modal review, panel aksi detail, dan pesan server.
- Tombol "Tolak" / "Tolak Laporan" menjadi **Tolak Permanen**; dialog
  menampilkan konsekuensi masing-masing sebelum dikonfirmasi.
- Label status `REJECTED` menjadi "Ditolak Permanen" (badge dan PDF).
- Penguncian `REJECTED` memakai validasi existing: submission hanya menerima
  `DRAFT`/`NEEDS_REVISION`, tindak lanjut hanya `PENDING_COORD`/`NEEDS_REVISION`,
  upload foto hanya `DRAFT`/`NEEDS_REVISION`. Laporan pengganti: V14.6G.4.

## V14.6C — Akses Revisi BES

Revisi dapat ditemukan tanpa bergantung pada notifikasi:

| Titik akses | Isi |
|---|---|
| Dashboard BES | Panel **Perlu Revisi (N)**: objek, nomor, periode, alasan, reviewer/tahap, waktu, tombol Perbaiki Laporan; tautan ke daftar terfilter bila lebih dari 3 |
| Daftar Laporan | Kartu cepat **Perlu Revisi**; filter `?status=NEEDS_REVISION`; setiap baris revisi/ditolak menampilkan alasan, reviewer, dan waktu |
| Detail laporan | Alasan, tahap & nama reviewer, waktu, konsekuensi kirim ulang, tombol Perbaiki (V14.6F/G.2); laporan ditolak menampilkan alasan dan status terkunci |
| Notifikasi | Shortcut ke detail; label "Perbaiki laporan"; judul "Laporan ditolak permanen" |
| Aktivitas | Tab Perlu Revisi (existing) |

Sumber data: `getEsReportRows` / `getEsRevisionRows` (`revisionInfo` dari
revisi terbuka, fallback `approvalHistory` untuk data lama; `rejectionInfo` dari
keputusan `reject` terakhir). Komponen reusable: `ReportDecisionReason`,
`RevisionInboxPanel`. Kegagalan query panel revisi tidak menjatuhkan dashboard.

## V14.6H — Sinkronisasi Antar Modul

Definisi status bersama di `lib/reports/report-status-groups.ts`:

| Konsep | Definisi |
|---|---|
| Antrean review | Status = tahap milik role (`COORD`→`PENDING_COORD`, `MANAGER`→`PENDING_MANAGER`, `REQUESTER`→`PENDING_REQUESTER`; HO/admin semua tahap) **dan** Form 014/065 sudah lengkap. Tanpa fallback ke laporan non-pending |
| Revisi | `NEEDS_REVISION` (bukan `DRAFT`/`REJECTED`) |
| Laporan aktif / SLA | Ketiga status `PENDING_*`, termasuk Requester |
| Menunggu pekerjaan | `WAITING_PJU`, `WAITING_PB`, `WAITING_PARTS`, `IN_PROGRESS` |
| Selesai | `COMPLETED`; **Perbaikan selesai** bila `executionHistory` memuat `FINISH_WORK` **atau** ada item "Repair Tanpa Biaya" (disetujui final Coord → Manager sesuai flowchart), selain itu **Checklist selesai** (disetujui final tanpa perbaikan) |

Penerapan:
- Kartu "Laporan Menunggu Review" dan jumlah antreannya memakai `isInReviewQueue`.
- Filter cepat "Revisi" di tabel reviewer = `NEEDS_REVISION`; "Laporan aktif" dan
  "Lewat SLA" mencakup `PENDING_REQUESTER`.
- KPI penyelesaian menampilkan Selesai, Checklist Selesai, Perbaikan Selesai,
  Menunggu Pekerjaan (menggantikan nilai duplikat/placeholder). Deskripsi KPI
  approval mencakup Requester dan jumlah laporan yang sedang direvisi BES.
  Label "Ditolak" menjadi "Ditolak Permanen".
- Notifikasi reviewer: "Revisi siap direview ulang" bila laporan kembali dari
  revisi. Notifikasi BES: "Pekerjaan perbaikan selesai" atau "Laporan disetujui
  final" sesuai jenis selesai.
- Histori (aktivitas BES, detail BES/reviewer, kotak tanda tangan PDF): keputusan
  `reject` ditampilkan "Ditolak permanen".
- Catatan: isian `analisa` dan `tindakan` Form 065 (termasuk `followUpData` lama)
  masuk panel catatan dan band PDF; catatan Form 014 lama dari `followUpData`
  juga terbaca.
- Panel revisi dashboard BES: kegagalan query = kartu peringatan dengan tautan ke
  daftar terfilter, bukan disembunyikan seperti "tidak ada revisi".

Belum diubah (dicatat untuk tahap terkait): laporan rutin yang ditolak permanen
tetap menandai tugas preventif selesai — ditangani bersama laporan pengganti
(V14.6G.4).

## V14.6D — Edit Revisi dengan Data Sebelumnya

Audit seluruh form checklist (20 form + MED/003 di luar cakupan revisi laporan):

| Aspek | Jaminan |
|---|---|
| Identitas | Halaman revisi memakai `reportCode`, area, ruangan/aset, `formCode` (termasuk `_REPAIR`), `period` dan `periodKey` dari laporan tersimpan — tidak dari master data atau tanggal hari ini. Server menolak payload dengan form, periode, atau area berbeda. Revisi tetap bisa dibuka walau master ruangan/form berubah. |
| Isian header | Setiap form mengisi ulang seluruh field header yang ia simpan (unit, merk, hour meter, kapasitas, tanggal inspeksi, lokasi, catatan umum, field khusus 001/004/006/007/028). |
| Isian item | `toEditableChecklistItem` memulihkan kondisi, foto, catatan, handler, form tindak lanjut, kode tindak lanjut, nomor unit, nilai ukur; `restoreChecklistAction` memulihkan tindakan 064/013 (termasuk format lama). |
| Jenis perawatan | Hydrant (006) dan PLTS (007): revisi mengunci jenis perawatan ke nilai tersimpan (`lockedMaintenanceType`), fallback ke jenis terencana untuk `period` laporan. Sebelumnya pilihan bisa diganti saat revisi sehingga item checklist berubah. |
| Foto | Server hanya menerima foto yang sudah tercatat di laporan atau hasil upload untuk laporan ini; `drivePhotoFileIds` lama tidak pernah dihapus. |
| Form 014/065 | Isian tindak lanjut dipertahankan untuk item dengan form yang sama (`retainChecklistFollowUp`); bila form tindak lanjut item diganti, BES wajib mengisi form baru. |
| Histori | `approvalHistory`, `executionHistory`, dan referensi izin kerja asli tidak diubah oleh pengiriman ulang; payload sebelum/sesudah tersimpan di `ChecklistReportRevision`. |

Catatan perbandingan dengan flowchart bisnis SPARTA (izin MED/003 → checklist/
perbaikan → ada kerusakan? → Coord → Manager → Requester → PJU/PB/stock → bukti
→ selesai): routing status, persetujuan izin (Manager → P2K3 → Sekretaris),
pemetaan area Office hanya bulanan, dan bukti penyelesaian 014/065 sudah sesuai.
"Repair Tanpa Biaya" tetap melalui approval Coord → Manager lalu selesai tanpa
`FINISH_WORK`; keputusan 2026-11-30: dihitung sebagai *Perbaikan Selesai* di KPI dan
notifikasi BES (`getCompletionKind`, hitungan `repairCompletedCount`).

Keputusan 2026-11-30 — approval Form 065 mengikuti flowchart (Coord → Manager →
Requester WHM/DWHM/GSM), bukan urutan tanda tangan di form kertas (WHM menyetujui,
Manager mengetahui).

### Audit template checklist (Drive "Engineering/Form") vs sistem

| Form | Hasil |
|---|---|
| TS/016, 022, 028/068, 029, 043, 045, 062, 063, 064; TSM/002, 003, 006, 008, 013 | Item, urutan, dan kategori sama dengan template. |
| TSM/001 | Log pemantauan + test ATS sesuai. Durasi transfer kini angka menit dengan tanda otomatis bila > 5 menit (V14.6J). |
| TSM/004 | Template merotasi 2 pasang fasa per bulan; sistem mengukur keenam pasang setiap kali (lebih lengkap). Batas selisih +5%/−10% tampil sebagai catatan. |
| TSM/007 PLTS | 5 item yang kurang sudah ditambahkan (V14.6J). |
| TSM/005 | Panel Listrik, Water Torn/Ground Tank, Water Recycle mengikuti template (3 bulan sekali) sejak V14.6J. |
| TS/041 | Dicek langsung dari tabel .docx asli: semua bagian dan sub-item sama dengan sistem. |
| TS/043, 045 | Kalendar CEKLIST: tanggal 1–28 = Weekly 1–4 + Monthly, tanggal 29–31 = Monthly saja. Bulanan dikerjakan sekalian dengan mingguan (form tetap terpisah); sistem sudah mendukung. |
| Tanda tangan | Semua template: Dibuat BES → Diperiksa Coord → Disetujui/Diketahui B&M Manager = alur sistem. |

## V14.6J — Kesesuaian Template (PLTS, ATS, Bangunan)

Keputusan 2026-11-30: aplikasi mengikuti template form kertas dan flowchart.
Tidak ada migration; laporan lama tetap terbaca.

**PLTS (TSM/007)**

- Bagian 5 ditambah `5.C` "Cek dan pastikan semua system terintegrasi by
  system" dan `5.D` "Cek system PLTS lewat aplikasi berfungsi normal".
- Bagian baru `8. INSTALASI GROUNDING` (bulanan): `8.A` terminal box
  grounding, `8.B` grounding semua panel surya, `8.C` grounding semua panel PLTS.
- Kategori aktif dipilih dari `frequencyBadge`, sama di client dan server.
- Perbaikan bug: server kini menerima nilai jenis perawatan yang dikirim form
  (`BULANAN` / `TIGA_BULANAN`) selain format lama (`1_BULANAN`, "1 (SATU)").
- Revisi laporan lama: item baru muncul dengan nilai awal Baik.

**Test ATS (TSM/001)**

- `atsTest.transferDurationMinutes` tetap string, tetapi isian baru wajib angka
  menit (desimal boleh, koma atau titik; contoh `0,5` = 30 detik). Kosong tetap
  diperbolehkan seperti sebelumnya.
- Batas SOP `ATS_TRANSFER_MAX_MINUTES = 5`. Durasi > 5 menit: peringatan merah
  di form, laporan tetap bisa dikirim, alur Coord → Manager tidak berubah.
- Catatan "Durasi Test ATS" (nada peringatan bila melebihi SOP) tampil di panel
  catatan detail/review dan di PDF.
- Nilai lama berbentuk teks ("15 Detik", "1 Menit") dibaca dan dikonversi ke
  menit; saat revisi form mengisi ulang dengan angka hasil konversi.

**Bangunan (TSM/005)**

- `panel_listrik`, `water_torn`, `water_recycle` wajib hanya di bulan
  Maret, Juni, September, Desember (`periodKey` `YYYY-MM`).
- Bulan lain: item tampil dengan label "Opsional bulan ini", tanpa nilai awal,
  tidak dihitung dalam progres wajib; BES tetap boleh mengisinya bila ada temuan.
  Item opsional yang tidak diisi tidak masuk payload.
- Server (`validateChecklistCompleteness`) memakai aturan yang sama.
  `periodKey` yang tidak terbaca → semua item wajib (aman).

## V14.6K — Notifikasi Proses Tindakan

Keputusan 2026-12-01: semua tindakan penting memakai pola notifikasi yang sama
dengan antrean izin kerja Manager (Sonner global di `app/layout.tsx`), melalui
`startActionToast` (`lib/ui/action-toast.ts`). Satu notifikasi berpindah dari
**proses** → **berhasil** atau **gagal**, sehingga hasil terlihat di posisi layar
mana pun. Tombol tetap nonaktif dengan teks "Menyimpan…" (cegah kirim ganda);
kotak error di form tetap ada.

| Tindakan | Pesan proses |
|---|---|
| BES simpan / kirim ulang izin kerja | Menyimpan izin kerja… / Mengirim ulang izin kerja… |
| BES kirim checklist (20 form) | Mengirim laporan checklist… Mohon tunggu, PDF sedang dibuat. |
| BES simpan Form 014/065 | Menyimpan form tindak lanjut… |
| BES PJU / PB / ambil stok / mulai / selesai | Mencatat proses PJU Online… dst. |
| BES bukti penyelesaian | Menyimpan bukti penyelesaian pekerjaan… |
| Reviewer approve / revisi / tolak laporan (detail & modal) | Memproses persetujuan… / Mengirim permintaan revisi… / Memproses penolakan permanen… |
| P2K3/Sekretaris keputusan lewat tautan | sama seperti reviewer izin |
| Sinkron ulang PDF | Membuat ulang PDF dan menyinkronkan ke Google Drive… |

Notifikasi proses baru dibuat setelah validasi di perangkat lolos (tidak
tertinggal bila validasi gagal). Modal review Manager menutup notifikasi proses
dan memakai pesan hasil miliknya sendiri. Tidak ada perubahan server atau data.

## V14.6M — Keandalan Upload Foto

Temuan 2026-12-01 (UAT Vercel): form hanya menampilkan "Upload foto gagal." sehingga
penyebab tidak terlihat. Perubahan, tanpa mengubah aturan izin/status upload:

- Pesan error server (`app/api/photos/upload/handler.ts`) berbahasa Indonesia dan
  menyebut tindakan: sesi berakhir, format (HEIC → pakai Ambil foto), ukuran > 4 MB,
  laporan sudah terkirim, periode/form tidak sesuai. Masalah penyimpanan dibedakan:
  variabel `GOOGLE_*` kosong di server, akses Drive kedaluwarsa/ditolak
  (`invalid_grant`), folder tidak dapat diakses, atau gangguan umum. Rahasia tidak
  pernah dikirim ke klien.
- Semua form membaca respons upload lewat `readPhotoUploadResponse` (termasuk
  respons non-JSON seperti HTTP 413/504 dari platform) dan notifikasi menampilkan
  alasan sebenarnya.
- Foto dari Galeri (bukti penyelesaian) dikecilkan di perangkat ke sisi terpanjang
  1600 px JPEG sebelum dikirim (`lib/photos/compress-image.ts`); foto yang tidak dapat
  dibaca browser dikirim apa adanya agar server memberi pesan format.
- `maxDuration = 60` pada route upload foto, halaman form checklist (kirim + PDF),
  detail laporan, API tindak lanjut, dan API PDF, karena cold start + pembuatan folder
  Drive dapat melewati batas waktu bawaan platform.

## V14.6N — Kesesuaian Alur Pelaksanaan dengan Flowchart & Template 014/065

Keputusan 2026-12-01, dicocokkan dengan flowchart SPARTA Engineering dan template
`FRM_TSM_014.xls` (Estimasi Biaya Perbaikan **Sipil & ME**) serta `FRM_TS_065.xls`
(Perbaikan / Penggantian Spare Part **Equipment**, kolom "Asal Part (Stock/PB)").

1. **Jenis tindak lanjut per checklist (server-side).** Checklist ruangan/bangunan
   (`FRM_TSM_002`, `FRM_TSM_003`, `FRM_TSM_005`, termasuk varian `_REPAIR`) hanya
   menerima Form 014 atau Repair Tanpa Biaya; checklist peralatan hanya Form 065 atau
   Repair Tanpa Biaya. Kombinasi lain ditolak `validateChecklistPayload`. Satu laporan
   karena itu tidak pernah memuat 014 dan 065 sekaligus.
2. **Form 065 jenis Perbaikan tanpa spare part.** Tidak ada pengadaan: setelah ACC
   Requester status `WAITING_PARTS` ditampilkan **"Siap Dikerjakan"** dan BES langsung
   Mulai Pekerjaan.
3. **Part dari stok.** Bila Form 065 memuat part `asalPart = STOCK`, Mulai Pekerjaan
   ditolak sampai tahap **Pengambilan Stock Barang** (`PICKUP_STOCK`) tercatat
   (flowchart: Proses PB / Pengambilan Stock → Proses perbaikan unit).
4. **Revisi Requester tanpa 014/065.** Requester hanya ada di cabang 014/065. Bila
   pengajuan ulang atas revisi Requester tidak lagi memuat 014/065, laporan mengikuti
   cabang barunya dari awal: `PENDING_COORD` → Manager → Selesai (tidak lagi ditolak).
5. Bukti penyelesaian Form 014 tetap empat (foto pekerjaan, bon, bukti transfer
   pengembalian, nilai aktual) sesuai flowchart, tanpa pengecualian.

## V14.6G.4 — Laporan Pengganti setelah Tolak Permanen

Masalah: laporan rutin yang ditolak permanen tetap menandai tugas PIC selesai,
memegang `taskId`, dan tidak dapat dikerjakan ulang. KPI menghitung tugas itu
selesai padahal pemeriksaannya ditolak.

Keputusan (disetujui 2026-12-01):

1. **Tolak Permanen membuka kembali tugas PIC.** Bila laporan yang ditolak terhubung
   ke tugas (`taskId`), dalam transaksi yang sama tugas kembali `PENDING`
   (`completedAt = null`; tampil "Terlambat" bila lewat batas). Laporan tetap
   `REJECTED` sebagai arsip dan tidak dapat diedit.
2. **Laporan pengganti.** BES PIC membuka tugas yang sama dari Checklist Rutin. Server
   membuat draft baru dengan nomor baru, `replacesReportId` = laporan yang ditolak,
   periode (`period`, `periodKey`) dan objek tugas asli, walaupun periodenya sudah
   lewat. Dalam transaksi yang sama `taskId` dipindahkan dari laporan yang ditolak
   ke laporan pengganti. Pengiriman tetap wajib izin kerja aktif bulan berjalan dan
   mengikuti alur review biasa.
3. **Tugas yang dibuka kembali tetap terlihat.** Daftar tugas BES memuat tugas
   periode lampau yang masih `PENDING` dan laporannya `REJECTED` atau laporan
   pengganti yang belum dikirim, sampai pengganti dikirim.
4. **KPI satu kali.** KPI preventif berbasis tugas: satu tugas = satu hitungan;
   `completedAt` dari pengiriman laporan pengganti (terlambat bila lewat batas).
   Laporan `REJECTED` tidak menandai tugas selesai.
5. **Laporan non-tugas** (Perbaikan/Temuan, General Checklist) yang ditolak tidak
   membuka tugas apa pun. Laporan `REJECTED` tidak lagi menempati slot
   ruangan + form + periode, sehingga BES dapat membuat laporan baru.
6. General Checklist tetap ada (di luar penugasan PIC, tidak dihitung KPI, tidak
   menjadi laporan pengganti).
7. Tampilan: detail laporan menampilkan "Pengganti untuk {kode}" atau
   "Diganti oleh {kode}". Konsekuensi Tolak Permanen menyebut bahwa tugas PIC dibuka
   kembali.

Data (migration `20261202000100_report_replacement`, additive):
- `ChecklistReport.replacesReportId String? @unique` (relasi ke laporan yang diganti).
- Unique `[areaId, roomId, period, periodKey, formCode]` diganti index biasa.
  Pencegah duplikat laporan rutin: `taskId` unique (satu laporan aktif per tugas)
  dan pencarian slot di reservasi draft (mengabaikan `REJECTED`).

## U4 — Tampilan Detail Laporan (2026-12-01)

Arah UI flat (DESIGN.md). Isi, tab, keputusan review, pelaksanaan, dan validasi tidak berubah.

- **Detail BES** memakai kerangka BES adaptif (U3): header lengket dengan tombol kembali
  (ke Perlu Revisi bila laporan sedang direvisi, selain itu ke Dashboard), kode laporan,
  status, lonceng, dan profil; rail kiri di desktop dan menu bawah di HP/tablet. Bar bawah
  "Kembali ke To-Do List Dashboard" diganti menu bawah standar. Lebar konten maksimal 896px.
- **Detail reviewer** tetap di kerangka reviewer (U2).
- Keduanya: ukuran huruf mengikuti skala DESIGN.md (tidak ada 9/10/11px), sudut kontainer
  `rounded-lg`, bayangan hanya untuk overlay (pratinjau foto, dialog), warna lewat token
  (`text-foreground`, `text-muted-foreground`, `border-border`, `bg-muted`, `bg-brand-soft`,
  `text-brand-strong`) alih-alih kelas `stone`/`orange` langsung.
- Pemecahan file detail reviewer (±2.000 baris) ditunda sampai ada tes tampilan; perubahan U4
  hanya kelas tampilan agar perilaku tidak bergeser.

## Roadmap

| Tahap | Pekerjaan | Status |
|---|---|---|
| V14.6A | Catatan pengajuan & approval (detail, modal, PDF) | DONE |
| V14.6B | Kejelasan Minta Revisi vs Tolak Permanen | DONE |
| V14.6C | Akses revisi BES (dashboard, daftar, filter, detail, notifikasi) | DONE |
| V14.6D | Edit dengan data sebelumnya, foto, identitas, histori | DONE |
| V14.6E | Return to reviewer via `reviewStage` + versi approval | DONE |
| V14.6F | Izin kerja administratif vs fisik, referensi izin asli | DONE |
| V14.6G.1 | Pertahankan alur 014/065 existing | DONE (tanpa perubahan) |
| V14.6G.2 | Revisi langsung Form 014/065 | DONE |
| V14.6G.3 | Revisi MED/003: Minta Revisi nomor sama, approval ulang dari Manager, satu izin per periode (lihat WorkPermit spec) | DONE (migration menunggu persetujuan) |
| V14.6G.4 | Laporan pengganti setelah Tolak Permanen: tugas PIC dibuka kembali, `replacesReportId`, KPI satu kali | DONE (migration menunggu persetujuan) |
| V14.6H | Sinkronisasi status, filter, antrean, notifikasi, KPI, PDF | DONE |
| V14.6I | End-to-end seluruh role | TODO |
| V14.6J | Kesesuaian template PLTS, ATS, Bangunan | DONE |
| V14.6K | Notifikasi proses seragam untuk semua tindakan penting | DONE |
| V14.6L | Palet warna: token brand/ink/stone, badge status tanpa warna peran, teks gelap di tombol oranye; dashboard Manager, 20 form, detail laporan memakai satu abu hangat (stone), satu merah, teks oranye `brand-strong` (lihat DESIGN.md) | DONE |
| V14.6N | Alur pelaksanaan sesuai flowchart & template 014/065 (jenis tindak lanjut per checklist, 065 tanpa part, wajib ambil stok, revisi Requester tanpa 014/065 ke Coord) | DONE |
| V14.6M | Keandalan upload foto: pesan error jelas, kompresi galeri, batas waktu 60 detik | DONE |

## Verifikasi V14.6A

- [x] Unit test helper ekstraksi catatan (semua sumber, payload kosong/legacy).
- [x] PDF test: catatan umum, catatan 001/004, catatan item panjang, dan
  catatan reviewer tampil utuh.
- [ ] Browser: BNM Manager melihat catatan BES dan BEC di modal & detail.

## Verifikasi V14.6E

- [x] Revisi BEC → BEC, Manager → Manager, Requester → Requester tanpa ACC ulang
  tahap lain; versi approval 1–4 tercatat (`checklist-revision.spec.ts`).
- [x] Histori invalid, legacy tanpa `reviewStage`, Requester tanpa 014/065,
  referensi izin asli, dan status final PDF (`revision-routing.spec.ts`).
- [ ] Browser: alur revisi berulang semua role (V14.6I).

## Verifikasi V14.6F

- [x] Revisi administratif tanpa izin; izin asli tetap (`revision-permit.spec.ts`).
- [x] Reviewer mewajibkan izin: tanpa izin ditolak, BES tidak dapat membatalkan.
- [x] BES menyatakan pekerjaan fisik: wajib izin, izin tambahan tercatat.
- [x] Log palsu dari client dibuang; checklist baru dan Form 014/065 awal tetap wajib izin.
- [x] Upload foto revisi administratif tanpa izin; revisi fisik wajib izin (`route.spec.ts`).
- [ ] Browser: opsi reviewer, pilihan BES, dan gerbang halaman (V14.6I).

## Verifikasi V14.6G.2

- [x] Form 014/065 yang sudah lengkap hanya dapat diedit saat revisi (`follow-up-revision.spec.ts`).
- [x] Revisi Requester atas Form 014: kembali ke Requester, checklist/foto/izin asli tetap, ringkasan dihitung ulang, histori before/after tersimpan.
- [x] Client tidak dapat mengubah jawaban checklist lewat jalur tindak lanjut.
- [x] Aturan izin V14.6F berlaku; laporan `PENDING_*` tidak dapat diedit.
- [ ] Browser: tombol dua jalur di detail BES dan halaman tindak lanjut revisi (V14.6I).

## Verifikasi V14.6B & V14.6C

- [x] Alasan wajib di service untuk Minta Revisi dan Tolak Permanen (`review-decision.spec.ts`).
- [x] Minta Revisi membuka revisi; Tolak Permanen tidak.
- [x] Laporan `REJECTED` tidak dapat dikirim ulang atau diubah Form 014/065-nya.
- [x] Alasan, reviewer, tahap, dan waktu revisi/penolakan untuk BES, termasuk data lama.
- [ ] Browser: panel dashboard, kartu filter, dialog Tolak Permanen (V14.6I).

## Verifikasi V14.6H

- [x] Antrean per role tanpa fallback; tindak lanjut belum lengkap tidak masuk antrean (`report-status-groups.spec.ts`).
- [x] Perbedaan checklist selesai vs perbaikan selesai.
- [x] Analisa/tindakan Form 065 di catatan (`report-notes.spec.ts`) dan PDF (`pdf-generator.spec.ts`).
- [ ] Browser: KPI, filter Revisi reviewer, kartu error panel revisi (V14.6I).

## Verifikasi V14.6D

- [x] Pemulihan item, tindakan lama, dan Repair Tanpa Biaya lama (`edit-state.spec.ts`).
- [x] Jenis perawatan 006/007 terkunci saat revisi (`edit-state.spec.ts`).
- [x] Data Form 014/065 bertahan saat checklist dikirim ulang (`edit-state.spec.ts`, `checklist-revision.spec.ts`).
- [x] Repair Tanpa Biaya dihitung Perbaikan Selesai (`report-status-groups.spec.ts`).
- [ ] Browser: buka revisi tiap form dan pastikan isian & foto tampil (V14.6I).

## Verifikasi V14.6J

- [x] PLTS bulanan mewajibkan 5 item baru; jenis perawatan dari form diterima server (`template-alignment.spec.ts`).
- [x] Parser durasi ATS (angka, koma, teks lama detik/menit) dan batas 5 menit (`template-alignment.spec.ts`).
- [x] Catatan durasi ATS bernada peringatan bila > 5 menit (`report-notes.spec.ts`).
- [x] TSM/005: 3 item opsional di luar Mar/Jun/Sep/Des, wajib di bulan kuartal (`template-alignment.spec.ts`).
- [ ] Browser: form PLTS, Genset, Bangunan (V14.6I).

## Audit Alur Review (2026-12-02)

Temuan audit alur kirim → review BEC → BnM → (Requester) → selesai/revisi/tolak:

- Modal review cepat di Dashboard hanya menampilkan jumlah foto per item, tanpa foto. Keputusan
  ACC/Revisi bisa diambil tanpa melihat bukti. **Perbaikan:** modal menampilkan tautan
  "Buka detail lengkap & foto" ke halaman detail laporan (foto, perbesaran, dan panel keputusan).
- Foto ditampilkan lewat `/api/photos/[fileId]`, yang memakai kredensial `DRIVE_CDN_*` yang sama
  dengan upload. Tanpa variabel itu, reviewer juga tidak dapat melihat foto.
- Reviewer (BEC/BnM/Requester) hanya melihat dan memutuskan laporan bila `branchName` akunnya sama
  dengan `branchName` BES pembuat (tanpa beda huruf besar/kecil dan spasi). Data cabang Coord di
  produksi belum seragam (lihat LocationMaster L2).
- Laporan dengan Form 014/065 belum lengkap tidak masuk antrean review sampai BES melengkapinya.

