/**
 * V14.6G.3 work-permit revision rules (pure, shared by server actions, UI and tests).
 *
 * - NEEDS_REVISION ("Minta Revisi") returns the permit to the applicant with the same number.
 * - REJECTED ("Tolak Permanen") closes it.
 * - A resubmission appends a RESUBMITTED entry and restarts approval from the Manager;
 *   only approvals after the last RESUBMITTED entry count (one "round").
 */

export const WORK_PERMIT_RESUBMITTED = "RESUBMITTED"

export type WorkPermitDecision = "APPROVED" | "NEEDS_REVISION" | "REJECTED"

export const WORK_PERMIT_DECISIONS: readonly WorkPermitDecision[] = ["APPROVED", "NEEDS_REVISION", "REJECTED"]

/** Statuses that occupy the applicant's period: a new permit for the same month is refused. */
export const PERIOD_BLOCKING_PERMIT_STATUSES = [
  "PENDING_MANAGER",
  "PENDING_P2K3",
  "PENDING_SECRETARY",
  "NEEDS_REVISION",
  "APPROVED",
] as const

export const WORK_PERMIT_DECISION_LABELS: Record<string, string> = {
  APPROVED: "Disetujui",
  NEEDS_REVISION: "Minta Revisi",
  REJECTED: "Tolak Permanen",
  RESUBMITTED: "Dikirim ulang",
}

type HistoryEntry = Record<string, unknown>

function entries(history: unknown): HistoryEntry[] {
  return Array.isArray(history)
    ? history.filter((item): item is HistoryEntry => item !== null && typeof item === "object" && !Array.isArray(item))
    : []
}

export function isWorkPermitDecision(value: unknown): value is WorkPermitDecision {
  return typeof value === "string" && (WORK_PERMIT_DECISIONS as readonly string[]).includes(value)
}

/** Decision → next permit status. Approval advances the stage; the other two end the round. */
export function nextWorkPermitStatus(stage: string, decision: WorkPermitDecision) {
  if (decision === "NEEDS_REVISION") return "NEEDS_REVISION" as const
  if (decision === "REJECTED") return "REJECTED" as const
  if (stage === "PENDING_MANAGER") return "PENDING_P2K3" as const
  if (stage === "PENDING_P2K3") return "PENDING_SECRETARY" as const
  return "APPROVED" as const
}

/** Entries of the current approval round (after the last resubmission). */
export function currentApprovalRound(history: unknown): HistoryEntry[] {
  const list = entries(history)
  const lastResubmit = list.findLastIndex((item) => item.decision === WORK_PERMIT_RESUBMITTED)
  return lastResubmit === -1 ? list : list.slice(lastResubmit + 1)
}

/** True once the permit has been resubmitted at least once (legacy Manager columns no longer apply). */
export function hasResubmission(history: unknown) {
  return entries(history).some((item) => item.decision === WORK_PERMIT_RESUBMITTED)
}

/** The latest "Minta Revisi" or "Tolak Permanen" decision, for the applicant's banner/card. */
export function latestWorkPermitReturn(history: unknown) {
  const entry = entries(history).findLast((item) => item.decision === "NEEDS_REVISION" || item.decision === "REJECTED")
  if (!entry) return null
  return {
    decision: String(entry.decision),
    notes: typeof entry.notes === "string" ? entry.notes : "",
    actorName: typeof entry.actorName === "string" ? entry.actorName : "",
    approvalRole: typeof entry.approvalRole === "string" ? entry.approvalRole : "",
    decidedAt: typeof entry.decidedAt === "string" ? entry.decidedAt : "",
  }
}

export const WORK_PERMIT_APPROVER_LABELS: Record<string, string> = {
  MANAGER: "BNM Manager",
  P2K3: "P2K3",
  DELEGATE: "Delegate P2K3",
  SECRETARY: "Sekretaris P2K3",
}

/** Required-notes rule shared by every stage. */
export function workPermitDecisionNotesError(decision: WorkPermitDecision, notes: string) {
  if (decision === "NEEDS_REVISION" && !notes) return "Alasan revisi izin kerja wajib diisi."
  if (decision === "REJECTED" && !notes) return "Alasan penolakan izin kerja wajib diisi."
  return null
}
