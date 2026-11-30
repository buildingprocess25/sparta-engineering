import assert from "node:assert/strict"
import test from "node:test"
import type { PrismaClient } from "../../generated/prisma"
import { saveChecklistReview } from "./checklist-review"
import { saveChecklistFollowUp, saveChecklistSubmission } from "./checklist-submission"
import { rejectionInfo, revisionInfo } from "./es-navigation-data"
import { REVIEW_DECISION_COPY } from "./review-decision-copy"

function reviewEnv() {
  const report = {
    id: "r1", status: "PENDING_MANAGER", reportCode: "ENG-1", updatedAt: new Date("2026-11-20T00:00:00Z"),
    checklistPayload: { formCode: "FRM_TS_016", items: [] }, approvalHistory: [] as Array<Record<string, unknown>>,
    author: { branchName: "HO" },
  }
  let revisionCreated = false
  const tx = {
    user: { findUnique: async () => ({ NIK: "mgr", role: "MANAGER", branchName: "HO", name: "Budi" }) },
    checklistReport: {
      findUnique: async () => ({ ...report }),
      updateMany: async ({ data }: { data: Record<string, unknown> }) => { Object.assign(report, data); return { count: 1 } },
    },
    checklistReportRevision: { create: async () => { revisionCreated = true } },
  }
  const prisma = { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  const decide = (decision: "reject_revision" | "reject", notes: string) =>
    saveChecklistReview(prisma, { reportId: "r1", version: report.updatedAt.toISOString(), reviewerId: "mgr", decision, notes })
  return { report, decide, revisionCreated: () => revisionCreated }
}

test("Minta Revisi and Tolak Permanen both require a reason in the service, not only the UI", async () => {
  const e = reviewEnv()
  assert.deepEqual(await e.decide("reject_revision", "   "), { error: REVIEW_DECISION_COPY.reject_revision.notesRequired })
  assert.deepEqual(await e.decide("reject", ""), { error: REVIEW_DECISION_COPY.reject.notesRequired })
  assert.equal(e.report.status, "PENDING_MANAGER")
})

test("Minta Revisi opens a revision; Tolak Permanen closes the report without one", async () => {
  const revise = reviewEnv()
  assert.equal((await revise.decide("reject_revision", "Lengkapi foto")).nextStatus, "NEEDS_REVISION")
  assert.equal(revise.revisionCreated(), true)

  const reject = reviewEnv()
  assert.equal((await reject.decide("reject", "Bukan aset cabang")).nextStatus, "REJECTED")
  assert.equal(reject.revisionCreated(), false)
  assert.equal(reject.report.approvalHistory.at(-1)?.notes, "Bukan aset cabang")
})

test("a permanently rejected report cannot be edited, resubmitted, or have its Form 014/065 changed", async () => {
  const report = {
    id: "r1", reportCode: "ENG-1", authorId: "ES-1", status: "REJECTED", formCode: "FRM_TS_016", period: "MONTHLY",
    periodKey: "2026-11", updatedAt: new Date("2026-11-20T00:00:00Z"), workPermitId: "p1", approvalHistory: [],
    checklistPayload: { formCode: "FRM_TS_016", items: [] }, drivePhotoFileIds: [], area: { code: "wh" },
  }
  let writes = 0
  const tx = {
    checklistReport: {
      // Mirrors Prisma: a status filter that does not match returns null.
      findUnique: async ({ where }: { where: { status?: string } }) => (where.status && where.status !== report.status ? null : { ...report }),
      updateMany: async () => { writes++; return { count: 1 } },
    },
    checklistReportRevision: { findMany: async () => [] },
  }
  const prisma = { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  assert.equal(await saveChecklistSubmission(prisma, {
    reportCode: "ENG-1", authorId: "ES-1", permitId: "p2", isSafe: true, photoFileIds: [],
    revisionVersion: report.updatedAt.toISOString(),
    payload: { formCode: "FRM_TS_016", areaCode: "wh", period: "MONTHLY", periodKey: "2026-11" },
  }), null)
  assert.equal(await saveChecklistFollowUp(prisma, {
    reportCode: "ENG-1", authorId: "ES-1", permitId: "p2", version: report.updatedAt.toISOString(), items: [],
  }), "CONFLICT")
  assert.equal(writes, 0)
  assert.equal(report.status, "REJECTED")
})

test("BES sees who asked for a revision or rejected the report, and why", () => {
  const history = [
    { role: "COORD", stage: "PENDING_COORD", decision: "approve", approverName: "Rina" },
    { role: "MANAGER", stage: "PENDING_MANAGER", decision: "reject_revision", approverName: "Budi", notes: "Nomor unit salah", decidedAt: "2026-11-21T02:00:00.000Z" },
  ]
  const revisions = [{ id: "rev", requestedAt: new Date("2026-11-21T02:00:00Z"), resubmittedAt: null, reviewerName: "Budi", reason: "Nomor unit salah", reviewStage: "PENDING_MANAGER" as const }]
  assert.deepEqual(revisionInfo({ status: "NEEDS_REVISION", approvalHistory: history, revisions }), {
    reason: "Nomor unit salah", reviewerName: "Budi", reviewerRole: "BNM Manager", decidedAt: "2026-11-21T02:00:00.000Z",
  })
  // Legacy report without a revision row still shows the reason from the approval history.
  assert.equal(revisionInfo({ status: "NEEDS_REVISION", approvalHistory: history, revisions: [] })?.reviewerRole, "BNM Manager")
  assert.equal(revisionInfo({ status: "PENDING_MANAGER", approvalHistory: history, revisions }), null)

  const rejected = [...history, { role: "REQUESTER", stage: "PENDING_REQUESTER", decision: "reject", approverName: "Sari", notes: "Duplikat laporan" }]
  assert.deepEqual(rejectionInfo({ status: "REJECTED", approvalHistory: rejected }), {
    reason: "Duplikat laporan", reviewerName: "Sari", reviewerRole: "Requester", decidedAt: null,
  })
})
