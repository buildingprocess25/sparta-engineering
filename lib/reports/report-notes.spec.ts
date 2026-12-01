import assert from "node:assert/strict"
import { test } from "node:test"
import { extractReportNotes, extractReviewerNotes } from "./report-notes"

test("extracts general, item and Form 014 notes from a standard checklist", () => {
  const notes = extractReportNotes({
    formCode: "FRM_TS_016",
    generalNotes: "  Area licin setelah hujan  ",
    items: [
      { id: "a", label: "Lampu", condition: "BAIK", notes: "", photos: [] },
      { id: "b", label: "Pompa", unitNo: "2", condition: "RUSAK", notes: "Bocor seal", photos: [],
        repairForm: "SAT/FRM/TSM/014_REV:000_060423", followUp014: { materials: [], catatan: "Harga survei toko A" } },
    ],
  })
  assert.deepEqual(notes.map((n) => [n.section, n.label, n.text]), [
    ["ADMIN", "Catatan umum", "Area licin setelah hujan"],
    ["ITEM", "Pompa (Unit 2)", "Bocor seal"],
    ["FOLLOW_UP", "Estimasi Form 014 · Pompa (Unit 2)", "Harga survei toko A"],
  ])
})

test("extracts genset catatanKeterangan and ATS notes for FRM_TSM_001", () => {
  const notes = extractReportNotes({
    formCode: "FRM_TSM_001", formName: "Genset", areaCode: "WH", period: "MONTHLY", periodKey: "2026-11",
    branch: "HO", merk: "X", kva: "100", bulan: "11", runningLog: {},
    atsTest: { systemAtsStatus: "OK", voltageBatteryCharge: "", voltageBatteryLoadStart: "", transferDurationMinutes: "", notes: "ATS lambat 2 detik" },
    catatanKeterangan: "Solar tersisa 40%",
  })
  assert.deepEqual(notes.map((n) => n.text), ["Solar tersisa 40%", "ATS lambat 2 detik"])
})

test("V14.6J ATS transfer duration becomes a note, flagged when over the 5-minute SOP", () => {
  const genset = (transferDurationMinutes: string) => ({
    formCode: "FRM_TSM_001", formName: "Genset", areaCode: "WH", period: "MONTHLY", periodKey: "2026-11",
    branch: "HO", merk: "X", kva: "100", bulan: "11", runningLog: {}, catatanKeterangan: "",
    atsTest: { systemAtsStatus: "OK", voltageBatteryCharge: "", voltageBatteryLoadStart: "", transferDurationMinutes },
  })
  const slow = extractReportNotes(genset("7")).find((n) => n.key === "atsTransferDuration")
  assert.equal(slow?.tone, "warning")
  assert.match(slow?.text ?? "", /7 menit — MELEBIHI batas SOP 5 menit/)
  const fast = extractReportNotes(genset("15 Detik")).find((n) => n.key === "atsTransferDuration")
  assert.equal(fast?.tone, undefined)
  assert.match(fast?.text ?? "", /0,25 menit — sesuai/)
})

test("extracts keterangan only for FRM_TSM_004", () => {
  assert.equal(extractReportNotes({ formCode: "FRM_TSM_004", panels: [], keterangan: "Panel 2 panas" })[0]?.text, "Panel 2 panas")
  assert.equal(extractReportNotes({ formCode: "FRM_TS_016", keterangan: "abaikan" }).length, 0)
})

test("tolerates empty and legacy payloads", () => {
  assert.deepEqual(extractReportNotes(null), [])
  assert.deepEqual(extractReportNotes({ items: "invalid" }), [])
})

test("reviewer notes keep every decision with notes, including legacy shapes", () => {
  const notes = extractReviewerNotes([
    { approverName: "Rina", role: "COORD", decision: "approve", stage: "PENDING_COORD", notes: "Foto sudah jelas", decidedAt: "2026-11-01T00:00:00.000Z" },
    { approverName: "Budi", role: "MANAGER", decision: "approve", stage: "PENDING_MANAGER", notes: "" },
    { reviewerName: "Budi", reviewerRole: "MANAGER", decision: "reject_revision", notes: "Lengkapi nomor unit" },
    { approverName: "Sari", role: "REQUESTER", decision: "reject", notes: "Bukan aset cabang" },
  ])
  assert.deepEqual(notes.map((n) => [n.roleLabel, n.actorName, n.decisionLabel, n.text]), [
    ["BEC", "Rina", "Disetujui", "Foto sudah jelas"],
    ["BNM Manager", "Budi", "Minta Revisi", "Lengkapi nomor unit"],
    ["Requester", "Sari", "Tolak Permanen", "Bukan aset cabang"],
  ])
  assert.deepEqual(extractReviewerNotes(undefined), [])
})

test("V14.6H extracts Form 065 analysis and action, including legacy followUpData", () => {
  const notes = extractReportNotes({
    formCode: "FRM_TS_063",
    items: [
      { id: "fan", label: "Bearing", condition: "RUSAK", photos: [], repairForm: "SAT/FRM/TS/065_REV:00_161020",
        followUp065: { jenis: "PERBAIKAN", analisa: "Bearing aus", tindakan: "Ganti bearing", parts: [] } },
      { id: "motor", label: "Motor", condition: "RUSAK", photos: [], repairForm: "SAT/FRM/TS/065_REV:00_161020",
        followUpData: { analisa: "Kumparan panas", tindakan: "Rewinding" } },
    ],
  })
  assert.deepEqual(notes.map((n) => [n.label, n.text]), [
    ["Analisa Form 065 · Bearing", "Bearing aus"],
    ["Tindakan Form 065 · Bearing", "Ganti bearing"],
    ["Analisa Form 065 · Motor", "Kumparan panas"],
    ["Tindakan Form 065 · Motor", "Rewinding"],
  ])
})
