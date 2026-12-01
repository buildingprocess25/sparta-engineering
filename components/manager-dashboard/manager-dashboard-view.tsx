"use client"

import * as React from "react"

import {
  type AreaFilter,
  type PeriodFilter,
  MANAGER_DASHBOARD_DATA,
} from "./mock-data"
import { ManagerKpiSummary } from "./manager-kpi-summary"
import { ManagerPendingReviewCard } from "./manager-pending-review-card"
import { ManagerSlaThresholdPanel } from "./manager-sla-threshold-panel"
import { ReviewerShell } from "@/components/reviewer/reviewer-shell"
import { SpartaFilterSelect } from "@/components/ui/sparta-filter-select"
import {
  type RealReportItem,
  mapRealStatsToDashboardData,
} from "@/lib/manager-dashboard-types"

interface ManagerDashboardViewProps {
  userEmail?: string
  userRole?: string
  initialRealStats?: Omit<Parameters<typeof mapRealStatsToDashboardData>[0], "areaFilter">
  initialReports?: RealReportItem[]
}

export function ManagerDashboardView({
  userEmail = "admin@admin.com",
  userRole = "ADMIN HO",
  initialRealStats,
  initialReports = [],
}: ManagerDashboardViewProps) {
  const [selectedArea, setSelectedArea] = React.useState<AreaFilter>("ALL")
  const [selectedPeriod, setSelectedPeriod] = React.useState<PeriodFilter>("YTD")

  const activeData = React.useMemo(() => {
    if (initialRealStats) {
      return mapRealStatsToDashboardData({
        ...initialRealStats,
        areaFilter: selectedArea,
      })
    }
    return MANAGER_DASHBOARD_DATA[selectedArea]
  }, [initialRealStats, selectedArea])

  return (
    <ReviewerShell
      userEmail={userEmail}
      userRole={userRole}
      breadcrumbs={[{ label: "Dashboard" }]}
      actions={
        <SpartaFilterSelect
          ariaLabel="Filter area dashboard"
          className="hidden min-w-36 sm:inline-flex"
          value={selectedArea}
          onValueChange={(next) => {
            if (next === "ALL" || next === "OFFICE" || next === "WAREHOUSE") setSelectedArea(next)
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
        selectedPeriod={selectedPeriod}
        onPeriodChange={setSelectedPeriod}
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
