import assert from "node:assert/strict"
import { test } from "node:test"
import type { PrismaClient, ReportStatus } from "@/generated/prisma"
import { allowedFollowUpForm, FOLLOW_UP_FORM_014, FOLLOW_UP_FORM_065, validateChecklistPayload } from "@/lib/checklists/payload"
import { getWorkPermitCalendarPeriod } from "@/lib/work-permits/calendar"
import { isForm065WithoutParts, needsStockPickup } from "./checklist-follow-up"
import { executeReportSparePartWork } from "./checklist-review"
import { getChecklistStatusLabel } from "./checklist-status-labels"

const item = (form065: Record<string, unknown>) => ({
  id: "fan", label: "Fan", condition: "RUSAK", photos: [], repairForm: FOLLOW_UP_FORM_065, followUp065: form065,
})
const repairOnly = { formCode: "FRM_TS_063", items: [item({ jenis: "PERBAIKAN", analisa: "Kendor", tindakan: "Kencangkan", parts: [] })] }
const stockPart = { formCode: "FRM_TS_063", items: [item({ jenis: "PENGGANTIAN_SPARE_PART", parts: [{ id: "p1", namaPart: "Bearing", nomorPart: "6204", asalPart: "STOCK", jumlahPart: 1 }] })] }
const pbPart = { formCode: "FRM_TS_063", items: [item({ jenis: "PENGGANTIAN_SPARE_PART", parts: [{ id: "p1", namaPart: "Motor", nomorPart: "M1", asalPart: "PB", jumlahPart: 1 }] })] }

test("V14.6N Form 065 without spare parts reads 'Siap Dikerjakan'; stock parts need a pickup", () => {
  assert.equal(isForm065WithoutParts(repairOnly), true)
  assert.equal(isForm065WithoutParts(stockPart), false)
  assert.equal(getChecklistStatusLabel("WAITING_PARTS", repairOnly), "Siap Dikerjakan")
  assert.equal(getChecklistStatusLabel("WAITING_PARTS", stockPart), "Menunggu Part")
  assert.equal(getChecklistStatusLabel("WAITING_PARTS"), "Menunggu Part")
  assert.equal(needsStockPickup(stockPart), true)
  assert.equal(needsStockPickup(pbPart), false)
  assert.equal(needsStockPickup(repairOnly), false)
})

test("V14.6N follow-up form follows the checklist category (014 building, 065 equipment)", () => {
  assert.equal(allowedFollowUpForm("FRM_TSM_002"), FOLLOW_UP_FORM_014)
  assert.equal(allowedFollowUpForm("FRM_TSM_005_REPAIR"), FOLLOW_UP_FORM_014)
  assert.equal(allowedFollowUpForm("FRM_TS_063"), FOLLOW_UP_FORM_065)
  const base = { formName: "Checklist", areaCode: "wh", period: "MONTHLY", periodKey: "2026-12" }
  const finding = (formCode: string, repairForm: string) => ({
    ...base, formCode, items: [{ id: "1", label: "Saklar", condition: "RUSAK", photos: [{ fileId: "f", url: "u" }], handler: "BES", notes: "Rusak", repairForm }],
  })
  assert.equal(validateChecklistPayload(finding("FRM_TSM_002", FOLLOW_UP_FORM_014)).valid, true)
  assert.equal(validateChecklistPayload(finding("FRM_TSM_002", "REPAIR_TANPA_BIAYA")).valid, true)
  assert.equal(validateChecklistPayload(finding("FRM_TSM_002", FOLLOW_UP_FORM_065)).valid, false)
  assert.equal(validateChecklistPayload(finding("FRM_TS_063", FOLLOW_UP_FORM_065)).valid, true)
  assert.equal(validateChecklistPayload(finding("FRM_TS_063", FOLLOW_UP_FORM_014)).valid, false)
})

function executionEnv(payload: unknown, history: unknown[] = []) {
  const period = getWorkPermitCalendarPeriod()
  const report = {
    id: "rep-065", reportCode: "ENG-WH-065", authorId: "ES001", status: "WAITING_PARTS" as ReportStatus,
    updatedAt: new Date("2026-12-01T03:00:00Z"), checklistPayload: payload, drivePhotoFileIds: [],
    executionHistory: history, author: { NIK: "ES001", branchName: "HO" },
  }
  const approved = { approvalRole: "MANAGER", decision: "APPROVED" }
  const tx = {
    user: { findUnique: async () => ({ NIK: "ES001", name: "Budi", role: "ES", branchName: "HO" }) },
    checklistReport: {
      findUnique: async () => ({ ...report }),
      updateMany: async ({ data }: { data: Partial<typeof report> }) => { Object.assign(report, data); return { count: 1 } },
    },
    workPermit: {
      findMany: async () => [{
        id: "permit", status: "APPROVED", safetyPayload: { targetPeriod: period }, workDate: new Date(`${period}-01T00:00:00Z`),
        managerNik: "M1", managerSignedAt: new Date(),
        approvalHistory: [approved, { approvalRole: "P2K3", decision: "APPROVED" }, { approvalRole: "SECRETARY", decision: "APPROVED" }],
      }],
    },
  }
  const prisma = { $transaction: (work: (c: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  const start = () => executeReportSparePartWork(prisma, {
    reportId: report.id, version: report.updatedAt.toISOString(), actorId: "ES001", action: "START_WORK",
  })
  return { report, start }
}

test("V14.6N START_WORK waits for 'Pengambilan Stock' when Form 065 uses stock parts", async () => {
  const blocked = executionEnv(stockPart)
  const result = await blocked.start()
  assert.match(String((result as { error?: string }).error), /Pengambilan Stock/)
  assert.equal(blocked.report.status, "WAITING_PARTS")

  const picked = executionEnv(stockPart, [{ action: "PICKUP_STOCK", performedAt: "2026-12-01T02:00:00Z" }])
  assert.equal((await picked.start() as { nextStatus?: string }).nextStatus, "IN_PROGRESS")
})

test("V14.6N a Form 065 repair without parts starts right away", async () => {
  const env = executionEnv(repairOnly)
  assert.equal((await env.start() as { nextStatus?: string }).nextStatus, "IN_PROGRESS")
})
