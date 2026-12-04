"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { MANAGER_DASHBOARD_DATA } from "./mock-data"
import { ManagerKpiSummary } from "./manager-kpi-summary"
import { ManagerPendingReviewCard } from "./manager-pending-review-card"
import { ManagerSlaThresholdPanel } from "./manager-sla-threshold-panel"
import { ReviewerShell } from "@/components/reviewer/reviewer-shell"
import { SpartaFilterSelect } from "@/components/ui/sparta-filter-select"
import { managerDashboardSearch, type ManagerDashboardQuery } from "@/lib/manager-dashboard-query"
import {
  type RealReportItem,
  mapRealStatsToDashboardData,
} from "@/lib/manager-dashboard-types"

interface ManagerDashboardViewProps {
  userEmail?: string
  userRole?: string
  initialRealStats?: Parameters<typeof mapRealStatsToDashboardData>[0]
  initialReports?: RealReportItem[]
  /** Area and period from the URL; the server already applied them (ManagerDashboard spec). */
  query: ManagerDashboardQuery
  view?: string
}

export function ManagerDashboardView({
  userEmail = "admin@admin.com",
  userRole = "ADMIN HO",
  initialRealStats,
  initialReports = [],
  query,
  view,
}: ManagerDashboardViewProps) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const updateQuery = (next: Partial<ManagerDashboardQuery>) => {
    const merged = { ...query, ...next }
    startTransition(() => router.push(`/dashboard${managerDashboardSearch(merged, view)}`, { scroll: false }))
  }

  const activeData = React.useMemo(
    () => (initialRealStats ? mapRealStatsToDashboardData(initialRealStats) : MANAGER_DASHBOARD_DATA[query.area]),
    [initialRealStats, query.area],
  )

  return (
    <ReviewerShell
      userEmail={userEmail}
      userRole={userRole}
      breadcrumbs={[{ label: "Dashboard" }]}
      actions={
        <SpartaFilterSelect
          ariaLabel="Filter area dashboard"
          className="hidden min-w-36 sm:inline-flex"
          value={query.area}
          onValueChange={(next) => {
            if (next === "ALL" || next === "OFFICE" || next === "WAREHOUSE") updateQuery({ area: next })
          }}
          options={[
            { value: "ALL", label: "Semua Area" },
            { value: "OFFICE", label: "Area Office" },
            { value: "WAREHOUSE", label: "Area Warehouse" },
          ]}
        />
      }
    >
      {/* Top Hero: Ringkasan Operasional & 3 KPI Cards (Real DB Data) */}
      <ManagerKpiSummary
        data={activeData}
        selectedPeriod={query.period}
        onPeriodChange={(period) => updateQuery({ period })}
        pending={pending}
      />

      {/* Laporan Menunggu Review (2/3) + Batas SLA per status (1/3) */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="h-full lg:col-span-8">
          <ManagerPendingReviewCard reports={initialReports} viewerRole={userRole} />
        </div>
        <div className="h-full lg:col-span-4">
          <ManagerSlaThresholdPanel data={activeData} />
        </div>
      </section>
    </ReviewerShell>
  )
}
