import assert from "node:assert/strict"
import test from "node:test"
import type { PrismaClient } from "../../generated/prisma"
import { completeChecklistFollowUp, FORM_014, getReportItems, hasChecklistFollowUpForms } from "./checklist-follow-up"
import { saveChecklistFollowUp } from "./checklist-submission"
import { describeRevisionChanges } from "./checklist-revision-history"
import { readRevisionWorkLog } from "./revision-permit"

const photo = { fileId: "photo-1", url: "/api/photos/photo-1" }
const item014 = {
  id: "roof", label: "Atap", condition: "RUSAK", photos: [photo], notes: "Bocor", handler: "BES", repairForm: FORM_014,
}
const oldMaterials = [{ id: "m1", namaBarang: "Seng", satuan: "lbr", jumlah: 2, hargaUnit: 50_000, total: 100_000 }]
const completedPayload = {
  formCode: "FRM_TS_016",
  items: [{ ...item014, followUp014: { materials: oldMaterials, catatan: "Survei toko A" }, followUpData: { materials: oldMaterials } }],
  followUpCompleted: true,
  followUp014Summary: { totalCost: 100_000 },
}
const newMaterials = [{ id: "m1", namaBarang: "Seng", satuan: "lbr", jumlah: 3, hargaUnit: 60_000, total: 0 }]

function env(status: string, reviewStage: string, approvalHistory: unknown[], requiresFieldWork = false) {
  const report = {
    id: "r1", reportCode: "ENG-1", authorId: "ES-1", status, workPermitId: "permit-original" as string | null,
    updatedAt: new Date("2026-11-20T00:00:00Z"), drivePhotoFileIds: ["photo-1"],
    checklistPayload: completedPayload as Record<string, unknown>,
    approvalHistory: requiresFieldWork
      ? [...approvalHistory.slice(0, -1), { ...(approvalHistory.at(-1) as object), requiresFieldWork: true }]
      : approvalHistory,
  }
  const revisions = [{ id: "rev-1", reportId: "r1", reviewStage, resubmittedAt: null as Date | null, resubmittedPayload: null as unknown }]
  const tx = {
    checklistReport: {
      findUnique: async () => ({ ...report }),
      updateMany: async ({ where, data }: { where: { status: string; updatedAt: Date }; data: Record<string, unknown> }) => {
        if (where.status !== report.status || where.updatedAt.getTime() !== report.updatedAt.getTime()) return { count: 0 }
        Object.assign(report, data)
        return { count: 1 }
      },
    },
    checklistReportRevision: {
      findMany: async () => revisions.filter((row) => !row.resubmittedAt),
      updateMany: async ({ data }: { data: { resubmittedAt: Date; resubmittedPayload: unknown } }) => {
        Object.assign(revisions[0], data)
        return { count: 1 }
      },
    },
  }
  const prisma = { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  const save = (permitId: string | null, items: unknown) => saveChecklistFollowUp(prisma, {
    reportCode: "ENG-1", authorId: "ES-1", permitId, permitCode: permitId ? "WP-1" : null,
    version: report.updatedAt.toISOString(), items,
  })
  return { report, revisions, save }
}

const coordApprove = { role: "COORD", stage: "PENDING_COORD", decision: "approve" }
const requesterRevision = { role: "REQUESTER", stage: "PENDING_REQUESTER", decision: "reject_revision", notes: "Harga seng terlalu tinggi" }

test("a completed follow-up is editable only through a revision", () => {
  const submitted = [{ ...item014, followUp014: { materials: newMaterials } }]
  assert.equal(hasChecklistFollowUpForms(completedPayload), true)
  assert.equal(completeChecklistFollowUp(completedPayload, submitted, new Date()), null)
  assert.ok(completeChecklistFollowUp(completedPayload, submitted, new Date(), { allowCompleted: true }))
  assert.equal(completeChecklistFollowUp({ formCode: "FRM_TS_016", items: [{ ...item014, repairForm: undefined }] }, submitted, new Date(), { allowCompleted: true }), null)
})

test("Requester revision of Form 014 only: fixed directly, returns to Requester, checklist and photos untouched", async () => {
  const e = env("NEEDS_REVISION", "PENDING_REQUESTER", [coordApprove, requesterRevision])
  // A tampered client cannot change checklist answers through the follow-up path.
  const submitted = [{ ...item014, notes: "Diubah diam-diam", photos: [], followUp014: { materials: newMaterials, catatan: "Survei toko B" } }]
  assert.equal(await e.save(null, submitted), "SAVED")

  assert.equal(e.report.status, "PENDING_REQUESTER")
  assert.equal(e.report.reportCode, "ENG-1")
  assert.equal(e.report.workPermitId, "permit-original")
  assert.deepEqual(e.report.drivePhotoFileIds, ["photo-1"])
  const [stored] = getReportItems(e.report.checklistPayload)
  assert.equal(stored.notes, "Bocor")
  assert.deepEqual(stored.photos, [photo])
  assert.equal(stored.followUp014?.materials[0].total, 180_000)
  assert.deepEqual(e.report.checklistPayload.followUp014Summary, { totalCost: 180_000 })
  assert.equal(readRevisionWorkLog(e.report.checklistPayload)[0].scope, "ADMINISTRATIVE")

  // Revision history keeps the before/after of the follow-up correction.
  assert.ok(e.revisions[0].resubmittedAt instanceof Date)
  const changes = describeRevisionChanges(completedPayload, e.revisions[0].resubmittedPayload)
  assert.ok(changes.some((change) => change.field.includes("Form 014") && change.before === "2" && change.after === "3"))
})

test("direct follow-up revision follows V14.6F permit rules and never edits a report under review", async () => {
  const fieldWork = env("NEEDS_REVISION", "PENDING_REQUESTER", [coordApprove, requesterRevision], true)
  const submitted = [{ ...item014, followUp014: { materials: newMaterials } }]
  assert.equal(await fieldWork.save(null, submitted), "PERMIT_REQUIRED")
  assert.equal(fieldWork.report.status, "NEEDS_REVISION")
  assert.equal(await fieldWork.save("permit-new", submitted), "SAVED")
  assert.equal(readRevisionWorkLog(fieldWork.report.checklistPayload)[0].permitCode, "WP-1")

  const underReview = env("PENDING_COORD", "PENDING_COORD", [])
  assert.equal(await underReview.save("permit-new", submitted), "INVALID")
  assert.deepEqual(underReview.report.checklistPayload, completedPayload)
})
