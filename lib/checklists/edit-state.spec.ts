import assert from "node:assert/strict"
import { test } from "node:test"
import { lockedMaintenanceType, restoreChecklistAction, restoreChecklistItems, toEditableChecklistItem } from "./edit-state"
import type { ChecklistPayload, ChecklistPayloadItem } from "./payload"
import { FORM_014, FORM_065, retainChecklistFollowUp } from "@/lib/reports/checklist-follow-up"

const photo = { fileId: "drive-1", url: "https://example.test/1.jpg", name: "1.jpg" } as unknown as ChecklistPayloadItem["photos"][number]

test("V14.6D revision restores every stored item answer, including photos", () => {
  const item: ChecklistPayloadItem = {
    id: "pompa", label: "Pompa", condition: "RUSAK", photos: [photo], notes: "Bocor seal",
    handler: "BES", repairForm: FORM_014, followUpCode: "F-1", unitNo: "2", value: "12",
  }
  const restored = toEditableChecklistItem(item)
  assert.deepEqual(
    { condition: restored.condition, photos: restored.photos, notes: restored.notes, handler: restored.handler,
      repairForm: restored.repairForm, followUpCode: restored.followUpCode, unitNo: restored.unitNo, value: restored.value },
    { condition: "RUSAK", photos: [photo], notes: "Bocor seal", handler: "BES",
      repairForm: FORM_014, followUpCode: "F-1", unitNo: "2", value: "12" },
  )
})

test("V14.6D saved items override defaults; untouched defaults stay", () => {
  const payload = { items: [{ id: "a", label: "A", condition: "RUSAK", photos: [photo], notes: "x" }] } as unknown as ChecklistPayload
  const state = restoreChecklistItems(payload, { a: { condition: "BAIK" }, b: { condition: "BAIK" } } as Record<string, unknown>)
  assert.equal((state.a as { condition: string }).condition, "RUSAK")
  assert.deepEqual(state.b, { condition: "BAIK" })
})

test("V14.6D legacy 'Repair Tanpa Biaya' and action notes are restored", () => {
  assert.equal(toEditableChecklistItem({ id: "a", label: "A", condition: "RUSAK", photos: [], repairFormName: "Repair Tanpa Biaya" }).repairForm, "REPAIR_TANPA_BIAYA")
  const action = restoreChecklistAction({ id: "a", label: "A", condition: "BAIK", photos: [], notes: "Tindakan: Kuras" })
  assert.equal(action.actionTaken, "Kuras")
  assert.equal(action.notes, "")
})

test("V14.6D revision keeps the original maintenance type instead of letting it change", () => {
  const planned = { WEEKLY: "GENERAL_MINGGUAN", MONTHLY: "BULANAN", SEMESTER: "ENAM_BULANAN" } as const
  assert.equal(lockedMaintenanceType("ENAM_BULANAN", planned, "MONTHLY"), "ENAM_BULANAN")
  assert.equal(lockedMaintenanceType(undefined, planned, "WEEKLY"), "GENERAL_MINGGUAN")
  assert.equal(lockedMaintenanceType("TIDAK_VALID", planned, "MONTHLY"), "BULANAN")
  assert.equal(lockedMaintenanceType(undefined, planned), undefined)
})

test("V14.6D resubmitting a checklist keeps filled Form 014/065 data for unchanged follow-up items", () => {
  const previous = {
    formCode: "FRM_TS_016",
    items: [
      { id: "a", label: "A", condition: "RUSAK", photos: [], repairForm: FORM_014, followUp014: { materials: [], catatan: "Estimasi lama" } },
      { id: "b", label: "B", condition: "RUSAK", photos: [], repairForm: FORM_065, followUp065: { jenis: "PERBAIKAN", analisa: "Aus", tindakan: "Ganti", parts: [] } },
    ],
  }
  const resubmitted = {
    formCode: "FRM_TS_016",
    items: [
      { id: "a", label: "A", condition: "RUSAK", photos: [], notes: "Foto diperjelas", repairForm: FORM_014 },
      { id: "b", label: "B", condition: "RUSAK", photos: [], repairForm: FORM_014 },
    ],
  }
  const items = (retainChecklistFollowUp(previous, resubmitted) as { items: Array<Record<string, unknown>> }).items
  assert.deepEqual(items[0].followUp014, { materials: [], catatan: "Estimasi lama" })
  assert.equal(items[0].notes, "Foto diperjelas")
  // Switching the follow-up form drops the old form so the BES must fill the new one.
  assert.equal(items[1].followUp065, undefined)
  assert.equal(items[1].followUp014, undefined)
})
