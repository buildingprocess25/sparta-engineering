import assert from "node:assert/strict"
import test from "node:test"
import type { PrismaClient } from "../../generated/prisma"
import { FORM_065 } from "./checklist-follow-up"
import { saveChecklistFollowUp, saveChecklistSubmission } from "./checklist-submission"
import { saveChecklistReview } from "./checklist-review"
import {
  FIELD_WORK_PERMIT_REQUIRED,
  readRevisionWorkLog,
  revisionEditNeedsActivePermit,
  reviewerRequiresFieldWork,
} from "./revision-permit"

const coordApprove = { role: "COORD", stage: "PENDING_COORD", decision: "approve", approverName: "Rina" }
const managerRevision = (requiresFieldWork?: boolean) => ({
  role: "MANAGER", stage: "PENDING_MANAGER", decision: "reject_revision", approverName: "Budi", notes: "Perbaiki",
  ...(requiresFieldWork !== undefined && { requiresFieldWork }),
})
const permit = { permitId: "permit-new", permitCode: "WP-HO-2611-0001" }
const noPermit = { permitId: null, permitCode: null }

function env(options: { requiresFieldWork?: boolean; checklistPayload?: Record<string, unknown> } = {}) {
  const report = {
    id: "r1", reportCode: "ENG-1", taskId: null, authorId: "ES-1", status: "NEEDS_REVISION", formCode: "FRM_TS_016",
    period: "MONTHLY", periodKey: "2026-11", workPermitId: "permit-original" as string | null,
    updatedAt: new Date("2026-11-20T00:00:00Z"),
    approvalHistory: [coordApprove, managerRevision(options.requiresFieldWork)] as unknown[],
    drivePhotoFileIds: ["old-photo", "evidence-photo"],
    checklistPayload: (options.checklistPayload ?? { formCode: "FRM_TS_016", items: [] }) as Record<string, unknown>,
    area: { code: "wh" }, author: { branchName: "HO" },
  }
  const revisions = [{ id: "rev-1", reportId: "r1", reviewStage: "PENDING_MANAGER", resubmittedAt: null as Date | null }]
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
      updateMany: async ({ data }: { data: { resubmittedAt: Date } }) => { Object.assign(revisions[0], data); return { count: 1 } },
    },
  }
  const prisma = { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  const submit = (extra: { permitId: string | null; permitCode: string | null; declaredFieldWork?: boolean; payload?: Record<string, unknown>; photoFileIds?: string[] }) =>
    saveChecklistSubmission(prisma, {
      reportCode: "ENG-1", authorId: "ES-1", isSafe: true, photoFileIds: extra.photoFileIds ?? [],
      revisionVersion: report.updatedAt.toISOString(), permitId: extra.permitId, permitCode: extra.permitCode,
      declaredFieldWork: extra.declaredFieldWork,
      payload: { formCode: "FRM_TS_016", areaCode: "wh", period: "MONTHLY", periodKey: "2026-11", items: [], ...extra.payload } as never,
    })
  return { report, revisions, submit, prisma }
}

test("administrative revision is resubmitted without an active permit and keeps the original permit", async () => {
  const e = env()
  assert.deepEqual(await e.submit({ ...noPermit, photoFileIds: ["evidence-photo"] }), { pendingFollowUp: false })
  assert.equal(e.report.status, "PENDING_MANAGER")
  assert.equal(e.report.workPermitId, "permit-original")
  const [entry] = readRevisionWorkLog(e.report.checklistPayload)
  assert.equal(entry.scope, "ADMINISTRATIVE")
  assert.equal(entry.permitId, null)
  assert.equal(entry.reportVersion, 2)
})

test("reviewer-required field work cannot be resubmitted without a permit, and the BES cannot waive it", async () => {
  const blocked = env({ requiresFieldWork: true })
  assert.deepEqual(await blocked.submit({ ...noPermit, declaredFieldWork: false }), { error: FIELD_WORK_PERMIT_REQUIRED })
  assert.equal(blocked.report.status, "NEEDS_REVISION")
  assert.equal(blocked.revisions[0].resubmittedAt, null)

  const allowed = env({ requiresFieldWork: true })
  assert.deepEqual(await allowed.submit({ ...permit, declaredFieldWork: false }), { pendingFollowUp: false })
  assert.equal(allowed.report.workPermitId, "permit-original")
  const [entry] = readRevisionWorkLog(allowed.report.checklistPayload)
  assert.deepEqual([entry.scope, entry.requiredBy, entry.permitId, entry.permitCode], ["FIELD_WORK", "REVIEWER", "permit-new", "WP-HO-2611-0001"])
})

test("BES-declared field work needs a permit and records the additional permit", async () => {
  const blocked = env()
  assert.deepEqual(await blocked.submit({ ...noPermit, declaredFieldWork: true }), { error: FIELD_WORK_PERMIT_REQUIRED })
  const allowed = env()
  assert.deepEqual(await allowed.submit({ ...permit, declaredFieldWork: true }), { pendingFollowUp: false })
  const [entry] = readRevisionWorkLog(allowed.report.checklistPayload)
  assert.deepEqual([entry.scope, entry.requiredBy, entry.permitCode], ["FIELD_WORK", "BES", "WP-HO-2611-0001"])
  assert.equal(allowed.report.workPermitId, "permit-original")
})

test("a forged revisionWorkLog in the client payload is ignored", async () => {
  const e = env({ requiresFieldWork: true })
  const forged = { revisionWorkLog: [{ revisionId: "rev-1", reportVersion: 2, scope: "ADMINISTRATIVE", requiredBy: null, permitId: null, permitCode: null, recordedAt: "x" }] }
  assert.deepEqual(await e.submit({ ...noPermit, payload: forged }), { error: FIELD_WORK_PERMIT_REQUIRED })
  const admin = env()
  await admin.submit({ ...noPermit, payload: { revisionWorkLog: [{ revisionId: "rev-9", scope: "FIELD_WORK" }] } })
  assert.deepEqual(readRevisionWorkLog(admin.report.checklistPayload).map((row) => row.revisionId), ["rev-1"])
})

test("new checklists still require a permit; photo/edit gates follow the revision scope", async () => {
  const e = env()
  e.report.status = "DRAFT"
  assert.equal(await saveChecklistSubmission(e.prisma, {
    reportCode: "ENG-1", authorId: "ES-1", isSafe: true, photoFileIds: [], permitId: null,
    payload: { formCode: "FRM_TS_016", areaCode: "wh", period: "MONTHLY", periodKey: "2026-11" },
  }), null)
  assert.equal(revisionEditNeedsActivePermit({ approvalHistory: [managerRevision()], payload: {} }), false)
  assert.equal(revisionEditNeedsActivePermit({ approvalHistory: [managerRevision(true)], payload: {} }), true)
  assert.equal(revisionEditNeedsActivePermit({
    approvalHistory: [managerRevision()], openRevisionId: "rev-1",
    payload: { revisionWorkLog: [{ revisionId: "rev-1", scope: "FIELD_WORK" }] },
  }), true)
  // A later approval ends the reviewer requirement of an older revision request.
  assert.equal(reviewerRequiresFieldWork([managerRevision(true), { ...coordApprove }]), false)
})

const item065 = { id: "fan", label: "Bearing", condition: "RUSAK", photos: [], notes: "Bunyi", handler: "BES", repairForm: FORM_065 }
const details065 = { jenis: "PERBAIKAN", namaUnit: "Fan", merk: "A", nomorUnit: "1", nomorTiketProblem: "T", analisa: "Aus", tindakan: "Servis", parts: [] }

test("Form 014/065 revision follows the same permit scope; the initial follow-up still needs a permit", async () => {
  const pending = { formCode: "FRM_TS_016", items: [item065] }
  const admin = env({ checklistPayload: pending })
  assert.equal(await saveChecklistFollowUp(admin.prisma, {
    reportCode: "ENG-1", authorId: "ES-1", ...noPermit, version: admin.report.updatedAt.toISOString(),
    items: [{ ...item065, followUp065: details065 }],
  }), "SAVED")
  assert.equal(admin.report.status, "PENDING_MANAGER")
  assert.equal(readRevisionWorkLog(admin.report.checklistPayload)[0].scope, "ADMINISTRATIVE")

  const field = env({ requiresFieldWork: true, checklistPayload: pending })
  assert.equal(await saveChecklistFollowUp(field.prisma, {
    reportCode: "ENG-1", authorId: "ES-1", ...noPermit, version: field.report.updatedAt.toISOString(),
    items: [{ ...item065, followUp065: details065 }],
  }), "PERMIT_REQUIRED")
  assert.equal(field.report.status, "NEEDS_REVISION")

  const initial = env({ checklistPayload: pending })
  initial.report.status = "PENDING_COORD"
  assert.equal(await saveChecklistFollowUp(initial.prisma, {
    reportCode: "ENG-1", authorId: "ES-1", ...noPermit, version: initial.report.updatedAt.toISOString(),
    items: [{ ...item065, followUp065: details065 }],
  }), "PERMIT_REQUIRED")
})

test("the reviewer field-work flag is stored only on revision requests", async () => {
  const report = {
    id: "r1", status: "PENDING_COORD", reportCode: "ENG-1", updatedAt: new Date("2026-11-20T00:00:00Z"),
    checklistPayload: { formCode: "FRM_TS_016", items: [] }, approvalHistory: [] as Array<Record<string, unknown>>,
    author: { branchName: "HO" },
  }
  const tx = {
    user: { findUnique: async () => ({ NIK: "coord", role: "COORD", branchName: "HO", name: "Rina" }) },
    checklistReport: {
      findUnique: async () => ({ ...report }),
      updateMany: async ({ data }: { data: Record<string, unknown> }) => { Object.assign(report, data); return { count: 1 } },
    },
    checklistReportRevision: { create: async () => ({}) },
  }
  const prisma = { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  await saveChecklistReview(prisma, { reportId: "r1", version: report.updatedAt.toISOString(), reviewerId: "coord", decision: "reject_revision", notes: "Ukur ulang", requiresFieldWork: true })
  assert.equal(report.approvalHistory.at(-1)?.requiresFieldWork, true)
  assert.equal(reviewerRequiresFieldWork(report.approvalHistory), true)

  report.status = "PENDING_COORD"
  await saveChecklistReview(prisma, { reportId: "r1", version: report.updatedAt.toISOString(), reviewerId: "coord", decision: "approve", notes: "", requiresFieldWork: true })
  assert.equal("requiresFieldWork" in (report.approvalHistory.at(-1) ?? {}), false)
})
