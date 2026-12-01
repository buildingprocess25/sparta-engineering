import { EsNavigationUnavailable } from "@/components/es-dashboard/es-navigation-unavailable"
import { redirect } from "next/navigation"

import { getSession } from "@/lib/session"
import { getDashboardReportScope } from "@/lib/manager-dashboard"
import { getPrisma } from "@/lib/prisma"
import { getReviewerReportPage, parseReviewerReportQuery } from "@/lib/reports/reviewer-report-list"
import { ReviewerShell } from "@/components/reviewer/reviewer-shell"
import { ReviewerReportsExportButton, ReviewerReportsTable } from "@/components/reviewer/reviewer-reports-table"
import { EsReportsView } from "@/components/es-dashboard/es-reports-view"
import { getEsReportRows } from "@/lib/reports/es-navigation-data"

export const dynamic = "force-dynamic"

export default async function ReportsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession()

  if (!session) {
    redirect("/login")
  }

  if (session.role === "ES") {
    if (typeof session.userId !== "string") redirect("/login")
    let reports: Awaited<ReturnType<typeof getEsReportRows>>
    let status: string | undefined
    try {
      reports = await getEsReportRows(session.userId)
      const raw = (await searchParams)?.status
      status = typeof raw === "string" ? raw : undefined
    } catch (error) {
      console.error("ES reports unavailable", error)
      return <EsNavigationUnavailable email={session.email as string} title="Laporan" href="/dashboard/reports" />
    }
    return <EsReportsView key={status ?? "ALL"} reports={reports} email={session.email as string} initialStatus={status} />
  }

  // U2: server-side pagination and filters within the reviewer's branch scope.
  const query = parseReviewerReportQuery(await searchParams)
  const data = await getReviewerReportPage(getPrisma(), await getDashboardReportScope(session.userId), query)
  const userRole = typeof session.role === "string" ? session.role : "MANAGER"

  return (
    <ReviewerShell
      userEmail={typeof session.email === "string" ? session.email : undefined}
      userRole={userRole}
      breadcrumbs={[{ label: "Laporan Maintenance" }]}
      actions={<ReviewerReportsExportButton query={query} />}
    >
      <ReviewerReportsTable data={data} query={query} />
    </ReviewerShell>
  )
}
