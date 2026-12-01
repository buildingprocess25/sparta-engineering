/**
 * V14.6B — one wording for review decisions, shared by the review modal, the report
 * detail panel, and server messages, so "Minta Revisi" and "Tolak Permanen" never blur.
 */
export const REVIEW_DECISION_COPY = {
  reject_revision: {
    label: "Minta Revisi",
    consequence:
      "Laporan dikembalikan ke BES dengan nomor laporan yang sama. Setelah diperbaiki, laporan kembali ke tahap Anda tanpa mengulang approval sebelumnya.",
    notesLabel: "Alasan revisi (wajib)",
    notesRequired: "Alasan revisi wajib diisi agar BES tahu bagian yang harus diperbaiki.",
    success: "Laporan dikembalikan ke BES untuk revisi.",
  },
  reject: {
    label: "Tolak Permanen",
    consequence:
      "Laporan ditutup permanen: BES tidak dapat mengedit atau mengirim ulang laporan ini. Riwayat dan alasan tetap tersimpan. Bila laporan berasal dari tugas PIC, tugas itu dibuka kembali agar BES mengirim laporan pengganti. Gunakan Minta Revisi bila laporan masih dapat diperbaiki.",
    notesLabel: "Alasan penolakan permanen (wajib)",
    notesRequired: "Alasan penolakan permanen wajib diisi.",
    success: "Laporan ditolak permanen.",
  },
} as const
