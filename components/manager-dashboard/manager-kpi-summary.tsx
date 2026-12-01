"use client"

import * as React from "react"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileText,
} from "lucide-react"

import type { ManagerDashboardData, PeriodFilter } from "./mock-data"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface ManagerKpiSummaryProps {
  data: ManagerDashboardData
  selectedPeriod: PeriodFilter
  onPeriodChange: (period: PeriodFilter) => void
}

export function ManagerKpiSummary({
  data,
  selectedPeriod,
  onPeriodChange,
}: ManagerKpiSummaryProps) {
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = React.useState(false)
  const periodDropdownRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        periodDropdownRef.current &&
        !periodDropdownRef.current.contains(event.target as Node)
      ) {
        setIsPeriodDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const periodLabelMap: Record<PeriodFilter, string> = {
    YTD: "YTD (Tahun Ini)",
    MONTHLY: "Bulan Ini",
    QUARTERLY: "Kuartal Ini",
  }

  const { overview } = data

  return (
    <section className="space-y-4">
      {/* Header Row: Title & Action Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-stone-900">
            Ringkasan Operasional Engineering
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-stone-500">
            Monitor status checklist rutin, inspeksi equipment & ruangan, temuan perbaikan, serta antrean approval.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {/* Period Selector Dropdown */}
          <div className="relative" ref={periodDropdownRef}>
            <Button variant="ghost"
              type="button"
              onClick={() => setIsPeriodDropdownOpen((prev) => !prev)}
              className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 shadow-2xs hover:bg-stone-50 transition-colors"
            >
              <span>{periodLabelMap[selectedPeriod]}</span>
              <ChevronDown className="size-3.5 text-stone-400" />
            </Button>

            {isPeriodDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-stone-200 bg-white p-1 shadow-lg ring-1 ring-black/5 z-50">
                {(["YTD", "MONTHLY", "QUARTERLY"] as PeriodFilter[]).map((period) => (
                  <Button variant="ghost"
                    key={period}
                    type="button"
                    onClick={() => {
                      onPeriodChange(period)
                      setIsPeriodDropdownOpen(false)
                    }}
                    className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", (cn(
                      "flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                      selectedPeriod === period
                        ? "bg-stone-100 text-stone-900 font-bold"
                        : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                    ))].filter(Boolean).join(" ")}
                  >
                    <span>{periodLabelMap[period]}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Aktivitas Button */}
          <Button variant="ghost"
            type="button"
            className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 shadow-2xs hover:bg-stone-50 transition-colors"
          >
            <Activity className="size-3.5 text-stone-500" />
            <span>Aktivitas</span>
          </Button>

          {/* Semua Laporan Button */}
          <Button variant="ghost"
            type="button"
            className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-stone-950 shadow-xs hover:bg-brand-hover transition-colors"
          >
            <FileText className="size-3.5" />
            <span>Semua Laporan</span>
          </Button>
        </div>
      </div>

      {/* 3 Big Metric Cards Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Card 1: Laporan & Checklist */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs transition-all hover:shadow-xs">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 text-stone-500">
              <FileText className="size-4 text-stone-400" />
              <span className="text-xs font-semibold tracking-wide">Laporan & Checklist</span>
            </div>

            {/* Big Stat */}
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold tracking-tight text-stone-900">
                {overview.totalReports.toLocaleString("id-ID")}
              </span>
              <ArrowUpRight className="size-4 text-stone-400" />
            </div>

            {/* Category Chips: Equipment vs Ruangan */}
            <div className="mt-1 flex items-center gap-2 text-xs font-semibold">
              <span className="text-stone-700">
                Equipment: {overview.equipmentReports.toLocaleString("id-ID")}
              </span>
              <span className="text-stone-300">•</span>
              <span className="text-stone-700">
                Ruangan: {overview.roomReports.toLocaleString("id-ID")}
              </span>
            </div>

            {/* Sub description */}
            <p className="mt-1 text-[11px] text-stone-400">
              {overview.reportSubDescription}
            </p>
          </div>

          {/* Bottom Split Sub-Metrics */}
          <div className="mt-5 border-t border-stone-100 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-medium text-stone-400">Selesai</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-emerald-600">
                    {overview.reportsSubMetrics.completed.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-emerald-600" />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Laporan Aktif</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-brand-strong">
                    {overview.reportsSubMetrics.active.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-brand-strong" />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Ditolak Permanen</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-stone-800">
                    {overview.reportsSubMetrics.rejected.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-stone-400" />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Teknisi Aktif</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-stone-800">
                    {overview.reportsSubMetrics.activeUsers.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-stone-400" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Penyelesaian Checklist */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs transition-all hover:shadow-xs">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 text-stone-500">
              <CheckCircle2 className="size-4 text-stone-400" />
              <span className="text-xs font-semibold tracking-wide">Penyelesaian Checklist</span>
            </div>

            {/* Big Stat */}
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold tracking-tight text-stone-900">
                {overview.completionPercentage}%
              </span>
              <ArrowUpRight className="size-4 text-stone-400" />
            </div>

            {/* Category Completion Chips */}
            <div className="mt-1 flex items-center gap-2 text-xs font-semibold">
              <span className="text-stone-700">
                Equipment: {overview.equipmentCompletion}%
              </span>
              <span className="text-stone-300">•</span>
              <span className="text-stone-700">
                Ruangan: {overview.roomCompletion}%
              </span>
            </div>

            {/* Sub description */}
            <p className="mt-1 text-[11px] text-stone-400">
              {overview.completionSubDescription}
            </p>
          </div>

          {/* Bottom Split Sub-Metrics */}
          <div className="mt-5 border-t border-stone-100 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-medium text-stone-400">Selesai</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-emerald-600">
                    {overview.completionSubMetrics.completed.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Checklist Selesai</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-brand-strong">
                    {overview.completionSubMetrics.checklistCompleted.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-brand-strong" />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Perbaikan Selesai</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-amber-600">
                    {overview.completionSubMetrics.repairCompleted.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-amber-600" />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Menunggu Pekerjaan</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-stone-700">
                    {overview.completionSubMetrics.awaitingWork.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Antrean Approval */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs transition-all hover:shadow-xs">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 text-stone-500">
              <ClipboardCheck className="size-4 text-stone-400" />
              <span className="text-xs font-semibold tracking-wide">Antrean Approval</span>
            </div>

            {/* Big Stat */}
            <div className="mt-3 flex items-baseline gap-1.5 min-w-0">
              <span className="truncate text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
                {overview.approvalFormatted}
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-stone-400" />
            </div>

            {/* Approval Category Chips: Preventif vs Temuan Kerusakan */}
            <div className="mt-1 flex items-center gap-2 text-xs font-semibold flex-wrap">
              <span className="text-emerald-700">
                Preventif: {overview.preventiveApprovalCount.toLocaleString("id-ID")}
              </span>
              <span className="text-stone-300">•</span>
              <span className="text-red-700">
                Temuan Kerusakan: {overview.incidentalApprovalCount.toLocaleString("id-ID")}
              </span>
            </div>

            {/* Sub description */}
            <p className="mt-1 text-[11px] text-stone-400">
              {overview.approvalSubDescription}
            </p>
          </div>

          {/* Bottom Split Sub-Metrics */}
          <div className="mt-5 border-t border-stone-100 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-medium text-stone-400">Tunggu Review Coord</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-brand-strong">
                    {overview.approvalSubMetrics.pendingCoord.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-brand-strong" />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-stone-400">Tunggu Review Manager</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-emerald-600">
                    {overview.approvalSubMetrics.pendingManager.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-emerald-600" />
                </div>
              </div>

              <div className="col-span-2">
                <p className="text-[11px] font-medium text-stone-400">Review Requester (Kerusakan)</p>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-stone-700">
                    {overview.approvalSubMetrics.pendingRequester.toLocaleString("id-ID")}
                  </span>
                  <ArrowUpRight className="size-3 text-stone-400" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
