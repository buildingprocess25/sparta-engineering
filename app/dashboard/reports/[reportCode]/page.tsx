import { notFound, redirect } from "next/navigation"

import { getPrisma } from "@/lib/prisma"
import { getSession } from "@/lib/session"
import { ReportDetailView } from "@/components/reports/report-detail-view"
import { EsFormDetailView } from "@/components/es-dashboard/es-form-detail-view"
import { ManagerSidebar } from "@/components/manager-dashboard/manager-sidebar"
import { asPayloadRecord, hasChecklistFollowUpForms, hasCostEstimateFollowUp, needsChecklistFollowUp } from "@/lib/reports/checklist-follow-up"
import { describeRevisionChanges, getChecklistRevisionUrl } from "@/lib/reports/checklist-revision-history"
import { getActiveWorkPermit } from "@/lib/work-permits/active-permit"
import { findRevisionWorkLog, revisionEditNeedsActivePermit } from "@/lib/reports/revision-permit"

// V14.6M: Google Drive uploads and PDF generation can exceed the platform default on a cold start.
export const maxDuration = 60

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ reportCode: string }>
}) {
  const { reportCode } = await params
  const session = await getSession()

  if (typeof session?.userId !== "string") {
    redirect("/login")
  }

  const report = await getPrisma().checklistReport.findUnique({
    where: {
      reportCode,
    },
    include: {
      area: true,
      room: true,
      equipment: true,
      author: { select: { NIK: true, name: true, role: true, branchName: true } },
      workPermit: { select: { id: true, permitCode: true, status: true } },
      task: { select: { assignment: { select: { userNik: true, room: true } } } },
      revisions: { orderBy: [{ requestedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }] },
    },
  })

  if (!report) {
    notFound()
  }

  const user = await getPrisma().user.findUnique({
    where: { NIK: session.userId },
    select: { name: true, NIK: true, role: true, email: true, branchName: true },
  })

  if (!user) notFound()
  const isBranchReviewer = user.role === "COORD" || user.role === "MANAGER" || user.role === "REQUESTER"
  const isReviewer = isBranchReviewer || user.role === "ADMIN_HO" || user.role === "SUPER_ADMIN"
  const branch = user.branchName.trim().toUpperCase()
  if (isBranchReviewer && (!branch || branch !== report.author.branchName.trim().toUpperCase())) notFound()
  if (!isReviewer && report.authorId !== user.NIK) notFound()

  const userEmail = user.email || (session.email as string) || "admin@admin.com"
  const userRole = user.role

  const currentUserData = {
    name: user.name,
    NIK: user.NIK,
    role: userRole,
    email: userEmail,
  }

  const serializedReport = {
    ...report,
    room: report.room ?? report.task?.assignment?.room ?? null,
    reportCode,
    createdAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
    revisions: report.revisions.map(({ previousPayload, resubmittedPayload, requestedAt, resubmittedAt, ...entry }) => {
      const work = findRevisionWorkLog(resubmittedAt ? resubmittedPayload : report.checklistPayload, entry.id)
      return {
        ...entry,
        requestedAt: requestedAt?.toISOString() ?? null,
        resubmittedAt: resubmittedAt?.toISOString() ?? null,
        changes: isReviewer && resubmittedAt ? describeRevisionChanges(previousPayload, resubmittedPayload) : [],
        workScope: work ? { scope: work.scope, requiredBy: work.requiredBy, permitCode: work.permitCode } : null,
      }
    }),
  }

  if (!isReviewer) {
    const savedFormCode = asPayloadRecord(report.checklistPayload).formCode
    const editUrl = userRole === "ES" && report.status === "NEEDS_REVISION"
      ? getChecklistRevisionUrl(reportCode, report.formCode ?? (typeof savedFormCode === "string" ? savedFormCode : null))
      : null
    // V14.6F: administrative revisions open without a permit; field-work revisions still need one.
    const openRevisionId = report.revisions.find((entry) => !entry.resubmittedAt)?.id ?? null
    const editNeedsPermit = revisionEditNeedsActivePermit({
      approvalHistory: report.approvalHistory, payload: report.checklistPayload, openRevisionId,
    })
    const canEdit = Boolean(editUrl && (!editNeedsPermit || await getActiveWorkPermit(user)))
    const canResumeFollowUp = userRole === "ES" &&
      (!report.taskId || report.task?.assignment.userNik === user.NIK) &&
      report.status === "PENDING_COORD" && needsChecklistFollowUp(report.checklistPayload)
    const followUp = canResumeFollowUp
      ? {
          href: `/dashboard/reports/${encodeURIComponent(reportCode)}/follow-up`,
          label: hasCostEstimateFollowUp(report.checklistPayload) ? "Lanjutkan Form 014" : "Lanjutkan Form 065",
        }
      : undefined
    return (
      <EsFormDetailView
        report={serializedReport}
        userRole={userRole}
        currentUser={currentUserData}
        revisionUrl={editUrl}
        followUpRevisionUrl={editUrl && hasChecklistFollowUpForms(report.checklistPayload)
          ? `/dashboard/reports/${encodeURIComponent(reportCode)}/follow-up`
          : null}
        canEditRevision={canEdit}
        followUp={followUp}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] text-stone-900 font-sans antialiased selection:bg-[#ff8a2a]/20 selection:text-black">
      <ManagerSidebar userEmail={userEmail} userRole={userRole} />

      <div className="flex min-h-screen flex-col lg:pl-60 transition-all duration-200">
        <main className="flex-1 pb-10">
          <ReportDetailView
            report={serializedReport}
            userRole={userRole}
            currentUser={currentUserData}
          />
        </main>
      </div>
    </div>
  )
}
