import assert from "node:assert/strict"
import { test } from "node:test"
import { validateChecklistCompleteness } from "./completeness"
import { FRM_TSM_005_CONFIG, isTsm005ItemOptional } from "./frm-tsm-005"
import { getPltsCategoriesForType } from "./frm-tsm-007"
import type { ChecklistPayload } from "./payload"
import {
  atsTransferExceedsSop,
  normalizeAtsTransferInput,
  parseAtsTransferMinutes,
  validateFrmTsm001Payload,
} from "./payload-001"

function pltsPayload(jenisPerawatan: string, ids: string[]): ChecklistPayload {
  return {
    formCode: "FRM_TSM_007", formName: "PLTS", areaCode: "wh", period: "MONTHLY", periodKey: "2026-11",
    jenisPerawatan, items: ids.map((id) => ({ id, label: id, condition: "BAIK", photos: [] })),
  }
}

test("V14.6J PLTS monthly includes the 5 template items and accepts the form's own values", () => {
  const monthlyIds = getPltsCategoriesForType("BULANAN").flatMap((c) => c.items.map((i) => i.id))
  for (const id of ["5.C", "5.D", "8.A", "8.B", "8.C"]) assert.ok(monthlyIds.includes(id), id)
  assert.deepEqual(getPltsCategoriesForType("TIGA_BULANAN").map((c) => c.id), ["cat-6", "cat-7"])
  assert.deepEqual(getPltsCategoriesForType("1_BULANAN").map((c) => c.id), getPltsCategoriesForType("BULANAN").map((c) => c.id))
  assert.equal(getPltsCategoriesForType("").length, 0)

  assert.equal(validateChecklistCompleteness(pltsPayload("BULANAN", monthlyIds)).valid, true)
  assert.equal(validateChecklistCompleteness(pltsPayload("BULANAN", monthlyIds.filter((id) => id !== "8.C"))).valid, false)
  const quarterlyIds = getPltsCategoriesForType("TIGA_BULANAN").flatMap((c) => c.items.map((i) => i.id))
  assert.equal(validateChecklistCompleteness(pltsPayload("TIGA_BULANAN", quarterlyIds)).valid, true)
  assert.equal(validateChecklistCompleteness(pltsPayload("SALAH", monthlyIds)).valid, false)
})

test("V14.6J ATS duration is read as minutes, including legacy text", () => {
  assert.equal(parseAtsTransferMinutes("0,5"), 0.5)
  assert.equal(parseAtsTransferMinutes("7"), 7)
  assert.equal(parseAtsTransferMinutes("15 Detik"), 0.25)
  assert.equal(parseAtsTransferMinutes("1 Menit"), 1)
  assert.equal(parseAtsTransferMinutes("1 menit 30 detik"), 1.5)
  assert.equal(parseAtsTransferMinutes(""), null)
  assert.equal(parseAtsTransferMinutes("lama"), null)

  assert.equal(atsTransferExceedsSop("5"), false)
  assert.equal(atsTransferExceedsSop("5,5"), true)
  assert.equal(atsTransferExceedsSop("7 menit"), true)
  assert.equal(atsTransferExceedsSop(""), false)

  assert.equal(normalizeAtsTransferInput("15 Detik"), "0,25")
  assert.equal(normalizeAtsTransferInput("2"), "2")
  assert.equal(normalizeAtsTransferInput("lama"), "")
})

test("V14.6J server accepts empty or numeric ATS duration and rejects free text", () => {
  const base = {
    formCode: "FRM_TSM_001", formName: "Genset", areaCode: "wh", period: "MONTHLY", periodKey: "2026-11",
    branch: "HO", merk: "X", kva: "100", bulan: "11", runningLog: {}, catatanKeterangan: "",
  }
  const withDuration = (transferDurationMinutes: string) => ({
    ...base,
    atsTest: { testDate: "2026-11-30", systemAtsStatus: "OK", voltageBatteryCharge: "", voltageBatteryLoadStart: "", transferDurationMinutes },
  })
  assert.equal(validateFrmTsm001Payload(withDuration("")).valid, true)
  assert.equal(validateFrmTsm001Payload(withDuration("7")).valid, true)
  assert.equal(validateFrmTsm001Payload(withDuration("0,5")).valid, true)
  assert.equal(validateFrmTsm001Payload(withDuration("15 Detik")).valid, false)
})

test("V14.6J Bangunan quarterly items are optional outside Mar/Jun/Sep/Dec", () => {
  assert.equal(isTsm005ItemOptional("panel_listrik", "2026-01"), true)
  assert.equal(isTsm005ItemOptional("water_recycle", "2026-03"), false)
  assert.equal(isTsm005ItemOptional("water_torn", "2026-12"), false)
  assert.equal(isTsm005ItemOptional("atap_zincalume", "2026-01"), false)
  assert.equal(isTsm005ItemOptional("panel_listrik", "tidak-terbaca"), false)

  const payload = (periodKey: string, ids: string[]): ChecklistPayload => ({
    formCode: "FRM_TSM_005", formName: "Bangunan", areaCode: "wh", period: "MONTHLY", periodKey,
    items: ids.map((id) => ({ id, label: id, condition: "BAIK", photos: [] })),
  })
  const allIds = FRM_TSM_005_CONFIG.items.map((i) => i.id)
  const monthlyIds = allIds.filter((id) => !["panel_listrik", "water_torn", "water_recycle"].includes(id))
  assert.equal(validateChecklistCompleteness(payload("2026-01", monthlyIds)).valid, true)
  assert.equal(validateChecklistCompleteness(payload("2026-01", allIds)).valid, true)
  assert.equal(validateChecklistCompleteness(payload("2026-03", monthlyIds)).valid, false)
  assert.equal(validateChecklistCompleteness(payload("2026-03", allIds)).valid, true)
})
