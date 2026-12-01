import Link from "next/link"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { EsReportRow } from "@/lib/reports/es-navigation-data"
import { ReportDecisionReason } from "./report-decision-reason"

/**
 * V14.6C: BES dashboard entry point for reports that need revision. Notifications are only a
 * shortcut; this panel always lists every open revision with its reason and a fix button.
 */
export function RevisionInboxPanel({ reports, limit = 3 }: { reports: EsReportRow[] | null; limit?: number }) {
  // V14.6H: `null` means the revision list could not be loaded — never present that as "no revisions".
  if (reports === null) {
    return (
      <Card size="sm" role="alert">
        <CardHeader>
          <CardTitle>Daftar revisi belum dapat dimuat</CardTitle>
          <CardDescription>
            Status laporan perlu revisi tidak dapat diperiksa saat ini. Buka Daftar Laporan dengan filter Perlu Revisi atau muat ulang halaman.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/dashboard/reports?status=NEEDS_REVISION" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Buka laporan perlu revisi
          </Link>
        </CardContent>
      </Card>
    )
  }
  if (reports.length === 0) return null
  const shown = reports.slice(0, limit)
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Perlu Revisi ({reports.length})</CardTitle>
        <CardDescription>Laporan yang dikembalikan reviewer. Perbaiki lalu kirim ulang dengan nomor laporan yang sama.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3">
          {/* U3: divided rows inside the one attention card (no box inside a box). */}
          <ul className="flex flex-col divide-y divide-border">
            {shown.map((report) => (
              <li key={report.code} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{report.target}</p>
                  <p className="break-all font-mono text-xs text-muted-foreground">{report.code} · {report.period}</p>
                </div>
                {report.revision && <ReportDecisionReason kind="revision" info={report.revision} />}
                <Button
                  nativeButton={false}
                  size="sm"
                  className="self-start"
                  render={<Link href={`/dashboard/reports/${encodeURIComponent(report.code)}`} />}
                >
                  Perbaiki Laporan
                </Button>
              </li>
            ))}
          </ul>
          {reports.length > shown.length && (
            <Link href="/dashboard/reports?status=NEEDS_REVISION" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Lihat semua laporan perlu revisi
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
