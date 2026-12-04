"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Download, FileCheck2, Search, X } from "lucide-react"
import { toast } from "sonner"

import { exportReviewerReportsAction } from "@/app/dashboard/reports/actions"
import { ChecklistStatusBadge } from "@/components/es-dashboard/checklist-status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SpartaFilterSelect } from "@/components/ui/sparta-filter-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { getChecklistStatusLabel } from "@/lib/reports/checklist-status-labels"
import {
  REVIEWER_QUICK_FILTERS,
  reviewerReportSearch,
  type ReviewerReportPage,
  type ReviewerReportQuery,
  type ReviewerReportRow,
} from "@/lib/reports/reviewer-report-list"
import { cn } from "@/lib/utils"

const dateTime = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
})
const formatDate = (iso: string) => dateTime.format(new Date(iso)).replace(":", ".")
const reportLabel = (row: ReviewerReportRow) => row.reportCode || `ENG-${row.id.slice(0, 8).toUpperCase()}`
const objectName = (row: ReviewerReportRow) => row.equipment?.name || row.room?.name || row.area.name
const branchOf = (row: ReviewerReportRow) => row.equipment?.branchName || row.author.branchName || "HEAD OFFICE"

/** Export button for the page header; exports every row matching the current filters. */
export function ReviewerReportsExportButton({ query }: { query: ReviewerReportQuery }) {
  const [pending, startTransition] = React.useTransition()
  const onExport = () =>
    startTransition(async () => {
      const result = await exportReviewerReportsAction({
        filter: query.filter, area: query.area, category: query.category, q: query.q,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      // ADR-0001: xlsx is loaded only when exporting.
      const XLSX = await import("xlsx")
      const sheet = XLSX.utils.json_to_sheet(result.rows.map((row) => ({
        "No. Laporan": reportLabel(row),
        "Dibuat": formatDate(row.createdAt),
        "Update": formatDate(row.updatedAt),
        "Target / Objek": objectName(row),
        "Area": row.area.name,
        "Cabang": branchOf(row),
        "Teknisi ES": `${row.author.name} (${row.author.NIK})`,
        "Kategori": row.category === "PREVENTIVE" ? "Preventif" : "Insidental",
        "Status": getChecklistStatusLabel(row.status),
      })))
      const book = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book, sheet, "Laporan Maintenance")
      XLSX.writeFile(book, `laporan-maintenance-${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success(result.limited ? `Diekspor ${result.rows.length} laporan (batas maksimal).` : `Diekspor ${result.rows.length} laporan.`)
    })
  return (
    <Button variant="outline" size="sm" onClick={onExport} disabled={pending} className="hidden sm:inline-flex">
      <Download data-icon="inline-start" />
      {pending ? "Menyiapkan…" : "Ekspor XLSX"}
    </Button>
  )
}

/** U2: server-paginated reviewer report list; filters live in the URL. */
export function ReviewerReportsTable({ data, query }: { data: ReviewerReportPage; query: ReviewerReportQuery }) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [search, setSearch] = React.useState(query.q)
  const [showFilters, setShowFilters] = React.useState(query.area !== "ALL" || query.category !== "ALL")

  const go = (next: Partial<ReviewerReportQuery>) => {
    const merged = { ...query, page: 1, ...next }
    startTransition(() => router.push(`/dashboard/reports${reviewerReportSearch(merged)}`, { scroll: false }))
  }
  const hasExtraFilters = query.area !== "ALL" || query.category !== "ALL" || Boolean(query.q)
  const first = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1
  const last = Math.min(data.page * data.pageSize, data.total)

  return (
    <section className="flex flex-col gap-4" aria-busy={pending}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Laporan Maintenance</h1>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{data.total}</span> laporan sesuai filter
        </p>
      </div>

      <nav aria-label="Filter status" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {REVIEWER_QUICK_FILTERS.map((item) => {
          const active = query.filter === item.key
          return (
            <Button
              key={item.key}
              size="sm"
              variant={active ? "default" : "outline"}
              aria-pressed={active}
              onClick={() => go({ filter: item.key })}
              className={cn("shrink-0", active && "font-semibold")}
            >
              {item.label}
            </Button>
          )
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="relative min-w-0 flex-1 sm:max-w-md"
          onSubmit={(event) => {
            event.preventDefault()
            go({ q: search.trim() })
          }}
        >
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nomor laporan, objek, area, teknisi…"
            aria-label="Cari laporan"
            className="pl-8"
          />
        </form>
        <Button variant={showFilters ? "secondary" : "outline"} onClick={() => setShowFilters((open) => !open)} aria-expanded={showFilters}>
          Filter
        </Button>
        {hasExtraFilters && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("")
              go({ area: "ALL", category: "ALL", q: "" })
            }}
          >
            <X data-icon="inline-start" />
            Reset
          </Button>
        )}
      </div>

      {showFilters && (
        <div className="flex flex-wrap items-center gap-4 border-y border-border py-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">Area</span>
            <SpartaFilterSelect
              ariaLabel="Filter area laporan"
              className="min-w-40"
              value={query.area}
              onValueChange={(value) => {
                if (value === "ALL" || value === "OFFICE" || value === "WAREHOUSE") go({ area: value })
              }}
              options={[
                { value: "ALL", label: "Semua Area" },
                { value: "OFFICE", label: "Area Office" },
                { value: "WAREHOUSE", label: "Area Warehouse" },
              ]}
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">Kategori</span>
            <SpartaFilterSelect
              ariaLabel="Filter kategori laporan"
              className="min-w-40"
              value={query.category}
              onValueChange={(value) => {
                if (value === "ALL" || value === "PREVENTIVE" || value === "INCIDENTAL") go({ category: value })
              }}
              options={[
                { value: "ALL", label: "Semua Kategori" },
                { value: "PREVENTIVE", label: "Preventif" },
                { value: "INCIDENTAL", label: "Insidental" },
              ]}
            />
          </label>
        </div>
      )}

      <div className={cn("overflow-hidden rounded-lg border border-border bg-card transition-opacity", pending && "opacity-60")}>
        <div className="overflow-x-auto">
          <Table className="text-sm">
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead>Laporan</TableHead>
                <TableHead>Update</TableHead>
                <TableHead>Target &amp; Objek</TableHead>
                <TableHead>Cabang</TableHead>
                <TableHead>Teknisi ES</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center whitespace-normal">
                    <FileCheck2 aria-hidden="true" className="mx-auto size-7 text-muted-foreground" />
                    <p className="mt-2 font-medium">Tidak ada laporan sesuai filter</p>
                    <p className="text-xs text-muted-foreground">Ubah kata kunci atau pilih filter status lain.</p>
                  </TableCell>
                </TableRow>
              ) : (
                data.rows.map((row) => {
                  const href = `/dashboard/reports/${encodeURIComponent(row.reportCode || row.id)}`
                  return (
                    <TableRow key={row.id} className="cursor-pointer" onClick={() => router.push(href)}>
                      <TableCell className="align-top">
                        <Link
                          href={href}
                          onClick={(event) => event.stopPropagation()}
                          className="font-mono text-[13px] font-medium text-foreground underline-offset-2 hover:text-brand-strong hover:underline"
                        >
                          {reportLabel(row)}
                        </Link>
                      </TableCell>
                      <TableCell className="align-top text-muted-foreground tabular-nums">{formatDate(row.updatedAt)}</TableCell>
                      <TableCell className="align-top whitespace-normal">
                        <p className="line-clamp-1 font-medium">{objectName(row)}</p>
                        <p className="text-xs text-muted-foreground">{row.area.name}</p>
                      </TableCell>
                      <TableCell className="align-top">{branchOf(row)}</TableCell>
                      <TableCell className="align-top whitespace-normal">
                        <p className="font-medium">{row.author.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{row.author.NIK}</p>
                      </TableCell>
                      <TableCell className="align-top">
                        <ChecklistStatusBadge status={row.status} />
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground tabular-nums">
          Menampilkan {first}–{last} dari {data.total}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={pending || data.page <= 1} onClick={() => go({ page: data.page - 1 })}>
            <ChevronLeft data-icon="inline-start" />
            Sebelumnya
          </Button>
          <span className="text-muted-foreground tabular-nums">
            {data.page} / {data.pageCount}
          </span>
          <Button variant="outline" size="sm" disabled={pending || data.page >= data.pageCount} onClick={() => go({ page: data.page + 1 })}>
            Berikutnya
            <ChevronRight data-icon="inline-end" />
          </Button>
        </div>
      </div>
    </section>
  )
}
