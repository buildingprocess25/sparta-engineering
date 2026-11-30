import type { Prisma, PrismaClient } from "@/generated/prisma"
import {
  completeChecklistFollowUp,
  getReportItems,
  needsChecklistFollowUp,
  requiresRequesterReview,
  retainChecklistFollowUp,
} from "./checklist-follow-up"
import { getApprovalEntryStage, getCurrentReportVersion, isReviewStage, normalizeApprovalHistory, type ReviewStage } from "./report-display"
import {
  FIELD_WORK_PERMIT_REQUIRED,
  findRevisionWorkLog,
  resolveRevisionWorkScope,
  withoutRevisionWorkLog,
  withRevisionWorkLog,
  type RevisionWorkLogEntry,
} from "./revision-permit"
import { withReviewSubmittedAt } from "./report-timestamps"

export const editableChecklistOwner = (authorId: string) => ({
  authorId,
  OR: [{ taskId: null }, { task: { assignment: { userNik: authorId } } }],
}) satisfies Prisma.ChecklistReportWhereInput

export function asChecklistJson(value: object): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(value))
}

export function nextChecklistVersion(previous: Date) {
  return new Date(Math.max(Date.now(), previous.getTime() + 1))
}

export const REVISION_ROUTE_ERRORS = {
  INVALID_REVISION_HISTORY:
    "Tujuan pengajuan ulang tidak dapat ditentukan karena histori revisi laporan ini tidak valid. Laporan tidak dikirim; hubungi admin untuk pemeriksaan data.",
  REQUESTER_NOT_REQUIRED:
    "Revisi ini diminta oleh Requester, tetapi laporan tidak lagi memuat Form 014/065 yang memerlukan persetujuan Requester. Pertahankan form tindak lanjut atau hubungi reviewer.",
} as const
export type RevisionRouteError = keyof typeof REVISION_ROUTE_ERRORS

export type RevisionRoute =
  | { ok: true; revisionId: string; stage: ReviewStage }
  | { ok: false; error: RevisionRouteError }

/**
 * V14.6E Return to Reviewer: a resubmitted revision returns to the stage that requested it.
 * The stage comes only from server-side history — the single open `ChecklistReportRevision`
 * (`reviewStage`), cross-checked with the latest `reject_revision` in `approvalHistory`.
 * Missing, duplicated or contradictory history is rejected instead of guessing a route.
 */
export async function resolveRevisionReturn(
  tx: Prisma.TransactionClient,
  report: { id: string; approvalHistory: unknown },
): Promise<RevisionRoute> {
  const invalid = { ok: false, error: "INVALID_REVISION_HISTORY" } as const
  const open = await tx.checklistReportRevision.findMany({
    where: { reportId: report.id, resubmittedAt: null },
    select: { id: true, reviewStage: true },
    take: 2,
  })
  if (open.length !== 1) return invalid

  const lastDecision = normalizeApprovalHistory(report.approvalHistory).at(-1)
  if (lastDecision && lastDecision.decision !== "reject_revision") return invalid
  const historyStage = lastDecision ? getApprovalEntryStage(lastDecision) : null
  const revisionStage = isReviewStage(open[0].reviewStage) ? open[0].reviewStage : null
  if (revisionStage && historyStage && revisionStage !== historyStage) return invalid

  const stage = revisionStage ?? historyStage
  return stage ? { ok: true, revisionId: open[0].id, stage } : invalid
}

function checkRequesterReturn(route: RevisionRoute & { ok: true }, payload: unknown): RevisionRouteError | null {
  return route.stage === "PENDING_REQUESTER" && !requiresRequesterReview(payload) ? "REQUESTER_NOT_REQUIRED" : null
}

/** Build this revision round's audit entry; the permit is recorded only for field work. */
function revisionWorkEntry(input: {
  revisionId: string
  approvalHistory: unknown
  scope: ReturnType<typeof resolveRevisionWorkScope>
  permitId: string | null
  permitCode?: string | null
  existing?: RevisionWorkLogEntry
  now: Date
}): RevisionWorkLogEntry {
  const fieldWork = input.scope.scope === "FIELD_WORK"
  return {
    revisionId: input.revisionId,
    reportVersion: getCurrentReportVersion(normalizeApprovalHistory(input.approvalHistory)),
    scope: input.scope.scope,
    requiredBy: input.scope.requiredBy,
    permitId: fieldWork ? input.existing?.permitId ?? input.permitId : null,
    permitCode: fieldWork ? input.existing?.permitCode ?? input.permitCode ?? null : null,
    recordedAt: input.existing?.recordedAt ?? input.now.toISOString(),
  }
}

async function closeRevision(tx: Prisma.TransactionClient, revisionId: string, payload: Prisma.InputJsonObject, now: Date) {
  const closed = await tx.checklistReportRevision.updateMany({
    where: { id: revisionId, resubmittedAt: null },
    data: { resubmittedAt: now, resubmittedPayload: payload },
  })
  // Rolls the whole transaction back if a concurrent resubmission already closed this revision.
  if (closed.count !== 1) throw new Error("Revisi laporan sudah dikirim ulang oleh proses lain.")
}

export async function saveChecklistSubmission(prisma: PrismaClient, input: {
  reportCode: string
  authorId: string
  /** Active work permit, if any. Required for new checklists; for revisions only when the revision is field work. */
  permitId: string | null
  permitCode?: string | null
  payload: { formCode: string; areaCode: string; period: string; periodKey: string }
  isSafe: boolean
  photoFileIds: string[]
  revisionVersion?: string
  /** V14.6F: BES declares new re-inspection / field work for this revision (can only tighten the rule). */
  declaredFieldWork?: boolean
}): Promise<{ pendingFollowUp: boolean } | { error: string } | null> {
  const isRevision = input.revisionVersion !== undefined
  const status = isRevision ? "NEEDS_REVISION" : "DRAFT"
  const owner = editableChecklistOwner(input.authorId)

  return prisma.$transaction(async (tx) => {
    const report = await tx.checklistReport.findUnique({
      where: { reportCode: input.reportCode, status, ...owner },
      select: {
        id: true, taskId: true, formCode: true, period: true, periodKey: true, workPermitId: true,
        updatedAt: true, checklistPayload: true, approvalHistory: true, drivePhotoFileIds: true, area: { select: { code: true } },
      },
    })
    if (!report || (isRevision && report.updatedAt.toISOString() !== input.revisionVersion)) return null
    if ((report.formCode && report.formCode !== input.payload.formCode) ||
      (report.periodKey && report.periodKey !== input.payload.periodKey) ||
      report.area.code !== input.payload.areaCode) return null

    if (!isRevision && !input.permitId) return null
    const route = isRevision ? await resolveRevisionReturn(tx, report) : null
    if (route && !route.ok) return { error: REVISION_ROUTE_ERRORS[route.error] }
    const existingWork = route?.ok ? findRevisionWorkLog(report.checklistPayload, route.revisionId) : undefined
    const workScope = route?.ok
      ? resolveRevisionWorkScope({ approvalHistory: report.approvalHistory, declaredFieldWork: input.declaredFieldWork, existingEntry: existingWork })
      : null
    if (workScope?.scope === "FIELD_WORK" && !input.permitId) return { error: FIELD_WORK_PERMIT_REQUIRED }

    const storedDriveIds = Array.isArray(report.drivePhotoFileIds)
      ? report.drivePhotoFileIds.filter((id): id is string => typeof id === "string")
      : []
    const existingItemPhotoIds = getReportItems(report.checklistPayload).flatMap((item) =>
      Array.isArray(item.photos) ? item.photos.map((photo) => photo.fileId) : [],
    )
    const allowedPhotoIds = new Set([...storedDriveIds, ...existingItemPhotoIds])
    if (input.photoFileIds.some((fileId) => !allowedPhotoIds.has(fileId))) return null

    const answers = withoutRevisionWorkLog({ ...input.payload, period: report.period ?? input.payload.period })
    const answersRetained = retainChecklistFollowUp(isRevision ? report.checklistPayload : null, answers)
    const requesterError = route?.ok ? checkRequesterReturn(route, answersRetained) : null
    if (requesterError) return { error: REVISION_ROUTE_ERRORS[requesterError] }

    const pendingFollowUp = needsChecklistFollowUp(answersRetained)
    const mergedPhotoIds = [...new Set([...storedDriveIds, ...input.photoFileIds])]
    const now = nextChecklistVersion(report.updatedAt)
    const retained = route?.ok && workScope
      ? withRevisionWorkLog(answersRetained, report.checklistPayload, revisionWorkEntry({
          revisionId: route.revisionId, approvalHistory: report.approvalHistory, scope: workScope,
          permitId: input.permitId, permitCode: input.permitCode, existing: existingWork, now,
        }))
      : answersRetained
    const payload = asChecklistJson(withReviewSubmittedAt(retained, report.checklistPayload, !isRevision && !pendingFollowUp ? now : null))
    const nextStatus = !route?.ok ? "PENDING_COORD" : pendingFollowUp ? "NEEDS_REVISION" : route.stage
    const updated = await tx.checklistReport.updateMany({
      where: { id: report.id, status, updatedAt: report.updatedAt, ...owner },
      data: {
        checklistPayload: payload,
        drivePhotoFileIds: mergedPhotoIds,
        isSafe: input.isSafe,
        // A revision keeps the original work permit reference; legacy reports without one get the current permit.
        workPermitId: isRevision ? report.workPermitId ?? input.permitId : input.permitId,
        updatedAt: now,
        status: nextStatus,
      },
    })
    if (!updated.count) return null

    if (route?.ok && !pendingFollowUp) await closeRevision(tx, route.revisionId, payload, now)
    if (!isRevision && report.taskId) {
      await tx.checklistTask.update({
        where: { id: report.taskId, assignment: { userNik: input.authorId } },
        data: { status: "COMPLETED", completedAt: now },
      })
    }
    return { pendingFollowUp }
  })
}

export type ChecklistFollowUpResult = "SAVED" | "NOT_FOUND" | "CONFLICT" | "INVALID" | "PERMIT_REQUIRED" | RevisionRouteError

export async function saveChecklistFollowUp(prisma: PrismaClient, input: {
  reportCode: string; authorId: string; permitId: string | null; permitCode?: string | null; version: string; items: unknown
}): Promise<ChecklistFollowUpResult> {
  const owner = editableChecklistOwner(input.authorId)
  return prisma.$transaction(async (tx) => {
    const report = await tx.checklistReport.findUnique({
      where: { reportCode: input.reportCode, ...owner },
      select: { id: true, status: true, updatedAt: true, checklistPayload: true, approvalHistory: true, workPermitId: true },
    })
    if (!report) return "NOT_FOUND"
    if ((report.status !== "PENDING_COORD" && report.status !== "NEEDS_REVISION") ||
      report.updatedAt.toISOString() !== input.version) return "CONFLICT"

    const now = nextChecklistVersion(report.updatedAt)
    const isRevision = report.status === "NEEDS_REVISION"
    // V14.6G.2: during a revision, a completed Form 014/065 can be corrected directly.
    const followUp = completeChecklistFollowUp(report.checklistPayload, input.items, now, { allowCompleted: isRevision })
    if (!followUp) return "INVALID"

    if (!isRevision && !input.permitId) return "PERMIT_REQUIRED"
    const route = isRevision ? await resolveRevisionReturn(tx, report) : null
    if (route && !route.ok) return route.error
    const requesterError = route?.ok ? checkRequesterReturn(route, followUp) : null
    if (requesterError) return requesterError

    // V14.6F: completing Form 014/065 for an administrative revision needs no permit;
    // field work (reviewer-required or declared by BES on the checklist step) does.
    const existingWork = route?.ok ? findRevisionWorkLog(report.checklistPayload, route.revisionId) : undefined
    const workScope = route?.ok ? resolveRevisionWorkScope({ approvalHistory: report.approvalHistory, existingEntry: existingWork }) : null
    if (workScope?.scope === "FIELD_WORK" && !input.permitId) return "PERMIT_REQUIRED"
    const withLog = route?.ok && workScope
      ? withRevisionWorkLog(followUp, report.checklistPayload, revisionWorkEntry({
          revisionId: route.revisionId, approvalHistory: report.approvalHistory, scope: workScope,
          permitId: input.permitId, permitCode: input.permitCode, existing: existingWork, now,
        }))
      : followUp

    const payload = asChecklistJson(withReviewSubmittedAt(withLog, report.checklistPayload, !isRevision ? now : null))
    const updated = await tx.checklistReport.updateMany({
      where: { id: report.id, status: report.status, updatedAt: report.updatedAt, ...owner },
      data: {
        checklistPayload: payload,
        updatedAt: now,
        ...(route?.ok && { status: route.stage, workPermitId: report.workPermitId ?? input.permitId }),
      },
    })
    if (!updated.count) return "CONFLICT"
    if (route?.ok) await closeRevision(tx, route.revisionId, payload, now)
    return "SAVED"
  })
}
