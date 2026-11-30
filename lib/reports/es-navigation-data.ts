import { getPrisma } from "@/lib/prisma"
import { needsChecklistFollowUp } from "./checklist-follow-up"
import { formatChecklistPeriodLabel, normalizeApprovalHistory, normalizeExecutionHistory } from "./report-display"
import { getReviewSubmittedAt } from "./report-timestamps"

/** V14.6C: why the report needs revision (open request) or was permanently rejected. */
export type EsReportDecisionInfo = { reason: string; reviewerName: string; reviewerRole: string; decidedAt: string | null }
export type EsReportRow = { code: string; target: string; area: string; form: string; period: string; periodKey: string | null; kind: "ROUTINE" | "GENERAL" | "INCIDENTAL"; status: string; pendingFollowUp: boolean; createdAt: string; updatedAt: string; revision?: EsReportDecisionInfo | null; rejection?: EsReportDecisionInfo | null }
export type EsActivityEvent = { id: string; code: string; target: string; kind: "SUBMISSION" | "APPROVAL" | "REVISION" | "EXECUTION"; title: string; at: string; actor: string; notes: string }
const roles: Record<string, string> = { COORD: "BEC", MANAGER: "Manager", REQUESTER: "Requester", ES: "BES" }

async function ownedReports(userNik: string, filter: { status?: "NEEDS_REVISION" } = {}) {
  return getPrisma().checklistReport.findMany({
    where: { authorId: userNik, reportCode: { not: null }, ...filter },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    select: { id: true, reportCode: true, formCode: true, status: true, category: true, period: true, periodKey: true, taskId: true, createdAt: true, updatedAt: true, checklistPayload: true, approvalHistory: true, executionHistory: true, author: { select: { name: true } }, area: { select: { name: true } }, room: { select: { name: true } }, equipment: { select: { name: true, unitNo: true } }, task: { select: { assignment: { select: { room: { select: { name: true } } } } } }, revisions: { select: { id: true, requestedAt: true, resubmittedAt: true, reviewerName: true, reason: true, reviewStage: true } } },
  })
}
type OwnedReport = Awaited<ReturnType<typeof ownedReports>>[number]
function target(report: OwnedReport) {
  return report.equipment ? `${report.equipment.name}${report.equipment.unitNo ? ` Unit ${report.equipment.unitNo}` : ""}` : report.room?.name ?? report.task?.assignment.room?.name ?? report.area.name
}
const stageRoles: Record<string, string> = { PENDING_COORD: "BEC", PENDING_MANAGER: "BNM Manager", PENDING_REQUESTER: "Requester" }

/** Open revision request (reason, reviewer, stage, time) for a NEEDS_REVISION report. */
export function revisionInfo(r: Pick<OwnedReport, "status" | "revisions" | "approvalHistory">): EsReportDecisionInfo | null {
  if (r.status !== "NEEDS_REVISION") return null
  const open = r.revisions.find((rev) => !rev.resubmittedAt)
  const last = normalizeApprovalHistory(r.approvalHistory).at(-1)
  const fromHistory = last?.decision === "reject_revision" ? last : undefined
  return {
    reason: open?.reason ?? fromHistory?.notes ?? "Alasan revisi tidak tersimpan.",
    reviewerName: open?.reviewerName ?? fromHistory?.actorName ?? "Reviewer",
    reviewerRole: stageRoles[open?.reviewStage ?? fromHistory?.stage ?? ""] ?? roles[fromHistory?.role ?? ""] ?? "Reviewer",
    decidedAt: open?.requestedAt?.toISOString() ?? fromHistory?.decidedAt ?? null,
  }
}

/** Permanent rejection reason for a REJECTED report. */
export function rejectionInfo(r: Pick<OwnedReport, "status" | "approvalHistory">): EsReportDecisionInfo | null {
  if (r.status !== "REJECTED") return null
  const rejection = normalizeApprovalHistory(r.approvalHistory).filter((entry) => entry.decision === "reject").at(-1)
  return {
    reason: rejection?.notes || "Alasan penolakan tidak tersimpan.",
    reviewerName: rejection?.actorName ?? "Reviewer",
    reviewerRole: stageRoles[rejection?.stage ?? ""] ?? roles[rejection?.role ?? ""] ?? "Reviewer",
    decidedAt: rejection?.decidedAt || null,
  }
}

function toRow(r: OwnedReport): EsReportRow[] {
  return r.reportCode ? [{ code: r.reportCode, target: target(r), area: r.area.name, form: r.formCode ?? "—", period: formatChecklistPeriodLabel(r.period, r.periodKey), periodKey: r.periodKey, kind: r.taskId ? "ROUTINE" : r.category === "INCIDENTAL" ? "INCIDENTAL" : "GENERAL", status: r.status, pendingFollowUp: r.status === "PENDING_COORD" && needsChecklistFollowUp(r.checklistPayload), createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(), revision: revisionInfo(r), rejection: rejectionInfo(r) }] : []
}

export async function getEsReportRows(userNik: string): Promise<EsReportRow[]> {
  return (await ownedReports(userNik)).flatMap(toRow)
}

/** V14.6C: BES reports waiting for revision, newest request first (dashboard inbox). */
export async function getEsRevisionRows(userNik: string): Promise<EsReportRow[]> {
  const rows = (await ownedReports(userNik, { status: "NEEDS_REVISION" })).flatMap(toRow)
  return rows.sort((a, b) => (b.revision?.decidedAt ?? b.updatedAt).localeCompare(a.revision?.decidedAt ?? a.updatedAt))
}
export async function getEsActivityEvents(userNik: string): Promise<EsActivityEvent[]> {
  const events: EsActivityEvent[] = []
  for (const r of await ownedReports(userNik)) {
    if (!r.reportCode || r.status === "DRAFT") continue
    const base = { code: r.reportCode, target: target(r) }
    const add = (id: string, kind: EsActivityEvent["kind"], title: string, at: string | null | undefined, actor: string, notes = "") => {
      if (at && Number.isFinite(Date.parse(at))) events.push({ ...base, id: `${r.id}-${id}`, kind, title, at, actor, notes })
    }
    add("submit", "SUBMISSION", "Laporan siap ditinjau BEC", getReviewSubmittedAt({ ...r, createdAt: r.createdAt.toISOString() }), r.author.name)
    normalizeApprovalHistory(r.approvalHistory).forEach((a, i) => {
      const role = roles[a.role] ?? (a.role || "Reviewer")
      const decision = a.decision.toLowerCase()
      const revise = ["reject_revision", "revise", "revision", "request_revision", "needs_revision"].includes(decision)
      add(`approval-${i}`, revise ? "REVISION" : "APPROVAL", decision === "approve" ? `Disetujui ${role}` : decision === "reject" ? `Ditolak permanen ${role}` : revise ? `Revisi diminta ${role}` : `Keputusan ${role}: ${a.decision || "—"}`, a.decidedAt, a.actorName, a.notes)
    })
    for (const rev of r.revisions) {
      const already = events.some(e => e.code === r.reportCode && e.kind === "REVISION" && rev.requestedAt && Date.parse(e.at) === rev.requestedAt.getTime())
      if (!already) add(`revision-${rev.id}`, "REVISION", "Revisi diminta", rev.requestedAt?.toISOString(), rev.reviewerName ?? "—", rev.reason ?? "")
      add(`resubmit-${rev.id}`, "REVISION", "Revisi dikirim kembali", rev.resubmittedAt?.toISOString(), r.author.name)
    }
    normalizeExecutionHistory(r.executionHistory).forEach((e, i) => add(`execution-${i}`, "EXECUTION", e.actionLabel || "Pelaksanaan pekerjaan", e.performedAt, e.actorName, [e.referenceNo, e.notes].filter(Boolean).join(" · ")))
  }
  return events.sort((a,b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id))
}
