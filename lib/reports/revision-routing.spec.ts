import assert from "node:assert/strict"
import test from "node:test"
import type { Prisma, PrismaClient } from "../../generated/prisma"
import { REVISION_ROUTE_ERRORS, resolveRevisionReturn, saveChecklistSubmission } from "./checklist-submission"
import { getEffectiveStageDecisions, normalizeApprovalHistory } from "./report-display"
import { isReportFinal } from "./pdf-generator"

const coordApprove = { role: "COORD", stage: "PENDING_COORD", decision: "approve", approverName: "Rina" }
const managerRevision = { role: "MANAGER", stage: "PENDING_MANAGER", decision: "reject_revision", approverName: "Budi", notes: "Lengkapi" }
const managerApprove = { role: "MANAGER", stage: "PENDING_MANAGER", decision: "approve", approverName: "Budi" }

function revisionTx(rows: Array<{ id: string; reviewStage: string | null }>) {
  return {
    checklistReportRevision: { findMany: async () => rows },
  } as unknown as Prisma.TransactionClient
}

test("effective decisions keep other stages' approvals after a Manager revision", () => {
  const history = normalizeApprovalHistory([coordApprove, managerRevision])
  const open = getEffectiveStageDecisions(history, "NEEDS_REVISION")
  assert.equal(open.PENDING_COORD?.decision, "approve")
  assert.equal(open.PENDING_MANAGER?.decision, "reject_revision")

  const resubmitted = getEffectiveStageDecisions(history, "PENDING_MANAGER")
  assert.equal(resubmitted.PENDING_COORD?.decision, "approve")
  assert.equal(resubmitted.PENDING_MANAGER, undefined)
})

test("a report approved after a Manager-only revision is final without repeating BEC approval", () => {
  const completed = { status: "COMPLETED", checklistPayload: {}, approvalHistory: [coordApprove, managerRevision, managerApprove] }
  assert.equal(isReportFinal(completed), true)
  assert.equal(isReportFinal({ ...completed, approvalHistory: [coordApprove, managerRevision] }), false)
})

test("return stage comes from the open revision and matches approvalHistory", async () => {
  const report = { id: "r1", approvalHistory: [coordApprove, managerRevision] }
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: "PENDING_MANAGER" }]), report),
    { ok: true, revisionId: "rev", stage: "PENDING_MANAGER" })
  // Legacy revision rows without reviewStage fall back to the recorded reject_revision stage only.
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: null }]), report),
    { ok: true, revisionId: "rev", stage: "PENDING_MANAGER" })
  // Seeded legacy data without approval history uses the revision row.
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: "PENDING_COORD" }]), { id: "r1", approvalHistory: [] }),
    { ok: true, revisionId: "rev", stage: "PENDING_COORD" })
})

test("invalid revision history is rejected instead of guessing a route", async () => {
  const invalid = { ok: false, error: "INVALID_REVISION_HISTORY" }
  const report = { id: "r1", approvalHistory: [coordApprove, managerRevision] }
  assert.deepEqual(await resolveRevisionReturn(revisionTx([]), report), invalid)
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "a", reviewStage: "PENDING_MANAGER" }, { id: "b", reviewStage: "PENDING_MANAGER" }]), report), invalid)
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: "PENDING_COORD" }]), report), invalid)
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: "PENDING_MANAGER" }]), { id: "r1", approvalHistory: [coordApprove] }), invalid)
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: null }]), { id: "r1", approvalHistory: [] }), invalid)
  assert.deepEqual(await resolveRevisionReturn(revisionTx([{ id: "rev", reviewStage: "COMPLETED" }]), { id: "r1", approvalHistory: [] }), invalid)
})

function submissionEnv(reviewStage: string | null, approvalHistory: unknown[]) {
  const report = {
    id: "r1", reportCode: "ENG-1", taskId: null, authorId: "ES-1", status: "NEEDS_REVISION", formCode: "FRM_TS_016",
    period: "MONTHLY", periodKey: "2026-11", workPermitId: "permit-original",
    updatedAt: new Date("2026-11-20T00:00:00Z"), approvalHistory, drivePhotoFileIds: [],
    checklistPayload: { formCode: "FRM_TS_016", items: [] }, area: { code: "wh" },
  }
  const revisions = [{ id: "rev", reportId: "r1", reviewStage, resubmittedAt: null as Date | null }]
  const tx = {
    checklistReport: {
      findUnique: async () => ({ ...report }),
      updateMany: async ({ data }: { data: Record<string, unknown> }) => { Object.assign(report, data); return { count: 1 } },
    },
    checklistReportRevision: {
      findMany: async () => revisions.filter((row) => !row.resubmittedAt),
      updateMany: async ({ data }: { data: { resubmittedAt: Date } }) => { Object.assign(revisions[0], data); return { count: 1 } },
    },
  }
  const prisma = { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  const submit = () => saveChecklistSubmission(prisma, {
    reportCode: "ENG-1", authorId: "ES-1", permitId: "permit-new", isSafe: true, photoFileIds: [],
    revisionVersion: report.updatedAt.toISOString(),
    payload: { formCode: "FRM_TS_016", areaCode: "wh", period: "MONTHLY", periodKey: "2026-11", items: [] } as never,
  })
  return { report, revisions, submit }
}

test("Requester revision without Form 014/065 is blocked and the report is left unchanged", async () => {
  const env = submissionEnv("PENDING_REQUESTER", [{ role: "REQUESTER", stage: "PENDING_REQUESTER", decision: "reject_revision" }])
  assert.deepEqual(await env.submit(), { error: REVISION_ROUTE_ERRORS.REQUESTER_NOT_REQUIRED })
  assert.equal(env.report.status, "NEEDS_REVISION")
  assert.equal(env.revisions[0].resubmittedAt, null)
})

test("invalid history blocks resubmission; valid Manager revision keeps the original permit", async () => {
  const broken = submissionEnv("PENDING_MANAGER", [coordApprove])
  assert.deepEqual(await broken.submit(), { error: REVISION_ROUTE_ERRORS.INVALID_REVISION_HISTORY })
  assert.equal(broken.report.status, "NEEDS_REVISION")

  const valid = submissionEnv("PENDING_MANAGER", [coordApprove, managerRevision])
  assert.deepEqual(await valid.submit(), { pendingFollowUp: false })
  assert.equal(valid.report.status, "PENDING_MANAGER")
  assert.equal(valid.report.workPermitId, "permit-original")
  assert.ok(valid.revisions[0].resubmittedAt instanceof Date)
})
