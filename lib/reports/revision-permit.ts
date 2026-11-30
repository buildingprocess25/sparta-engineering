import { asPayloadRecord } from "./checklist-follow-up"
import { normalizeApprovalHistory } from "./report-display"

/**
 * V14.6F — work permit rules for revisions.
 *
 * A revision is administrative by default: correcting notes, wording, estimates,
 * input mistakes, or adding evidence photos of work already done does not need an
 * active work permit. It becomes FIELD_WORK (re-inspection, new measurement, physical
 * repair) when either
 *  - the reviewer marked the revision request as requiring field work (server-side
 *    `approvalHistory`, written only by `saveChecklistReview`), or
 *  - the BES declares new field work when resubmitting.
 * A BES declaration can only make the rule stricter; it can never waive a reviewer
 * requirement. New checklists and repair execution keep requiring an active permit.
 */

export const REVISION_WORK_LOG_KEY = "revisionWorkLog"
export const FIELD_WORK_PERMIT_REQUIRED =
  "Revisi ini mencakup pemeriksaan ulang atau pekerjaan fisik di lapangan, sehingga Izin Kerja K3 (MED/003) bulan ini harus disetujui lengkap. Buka menu Izin Kerja untuk melihat status atau mengajukan izin."

export type RevisionWorkScope = "ADMINISTRATIVE" | "FIELD_WORK"

export type RevisionWorkLogEntry = {
  revisionId: string
  reportVersion: number
  scope: RevisionWorkScope
  /** Who made the revision field work: the reviewer request or the BES declaration. */
  requiredBy: "REVIEWER" | "BES" | null
  /** Additional work permit used for this revision's field work. The original report permit is never replaced. */
  permitId: string | null
  permitCode: string | null
  recordedAt: string
}

/** True when the latest decision is a revision request that requires field work. */
export function reviewerRequiresFieldWork(approvalHistory: unknown): boolean {
  const last = normalizeApprovalHistory(approvalHistory).at(-1)
  return last?.decision === "reject_revision" && last.requiresFieldWork
}

export function readRevisionWorkLog(payload: unknown): RevisionWorkLogEntry[] {
  const log = asPayloadRecord(payload)[REVISION_WORK_LOG_KEY]
  if (!Array.isArray(log)) return []
  return log.filter((entry): entry is RevisionWorkLogEntry => {
    const row = asPayloadRecord(entry)
    return typeof row.revisionId === "string" && (row.scope === "ADMINISTRATIVE" || row.scope === "FIELD_WORK")
  })
}

export function findRevisionWorkLog(payload: unknown, revisionId: string): RevisionWorkLogEntry | undefined {
  return readRevisionWorkLog(payload).find((entry) => entry.revisionId === revisionId)
}

/** Remove the server-owned revision log from client-submitted answers so it cannot be forged. */
export function withoutRevisionWorkLog<T extends object>(payload: T): T {
  const copy = { ...payload } as Record<string, unknown>
  delete copy[REVISION_WORK_LOG_KEY]
  return copy as T
}

/** Replace (or add) the log entry for one revision round, keeping earlier rounds. */
export function withRevisionWorkLog<T extends object>(payload: T, previous: unknown, entry: RevisionWorkLogEntry): T {
  const log = readRevisionWorkLog(previous).filter((row) => row.revisionId !== entry.revisionId)
  return { ...payload, [REVISION_WORK_LOG_KEY]: [...log, entry] } as T
}

export function resolveRevisionWorkScope(input: {
  approvalHistory: unknown
  declaredFieldWork?: boolean
  existingEntry?: RevisionWorkLogEntry
}): { scope: RevisionWorkScope; requiredBy: RevisionWorkLogEntry["requiredBy"] } {
  if (reviewerRequiresFieldWork(input.approvalHistory)) return { scope: "FIELD_WORK", requiredBy: "REVIEWER" }
  if (input.declaredFieldWork === true || input.existingEntry?.scope === "FIELD_WORK") {
    return { scope: "FIELD_WORK", requiredBy: "BES" }
  }
  return { scope: "ADMINISTRATIVE", requiredBy: null }
}

/** Whether opening/editing an open revision (form page, follow-up page, photo upload) needs an active permit. */
export function revisionEditNeedsActivePermit(input: { approvalHistory: unknown; payload: unknown; openRevisionId?: string | null }) {
  if (reviewerRequiresFieldWork(input.approvalHistory)) return true
  const entry = input.openRevisionId ? findRevisionWorkLog(input.payload, input.openRevisionId) : undefined
  return entry?.scope === "FIELD_WORK"
}
