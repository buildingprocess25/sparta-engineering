import Link from "next/link"
import { ClipboardCheck, ClipboardList, Wrench } from "lucide-react"

import { ReportChoiceCard } from "@/components/es-dashboard/report-choice-card"

/** U3: a titled section (no card wrapper); the three choices are the only boxes. */
export function ReportFlow({ hasActivePermit = false }: { hasActivePermit?: boolean } = {}) {
  return (
    <section aria-labelledby="report-flow-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="report-flow-heading" className="text-lg font-semibold tracking-tight">Pilih Aktivitas</h2>
        <p className="text-sm text-muted-foreground">
          {hasActivePermit
            ? "Mulai pemeriksaan atau laporkan temuan di lapangan."
            : "Jadwal rutin dapat dilihat. Aktifkan izin kerja sebelum mulai pekerjaan."}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3 md:gap-3">
        <ReportChoiceCard href="/dashboard/checklists" title="Checklist Rutin" description="Lihat dan kerjakan tugas preventif sesuai penugasan PIC." icon={ClipboardCheck} />
        <ReportChoiceCard href="/dashboard/reports/new/repair/area" title="Perbaikan / Temuan" description={hasActivePermit ? "Laporkan kerusakan atau temuan non-rutin." : "Memerlukan izin kerja aktif."} icon={Wrench} disabled={!hasActivePermit} />
        <ReportChoiceCard href="/dashboard/reports/new/checklist/area?catalog=general" title="General Checklist" description={hasActivePermit ? "Pilih form checklist berdasarkan area dan ruangan." : "Memerlukan izin kerja aktif."} icon={ClipboardList} disabled={!hasActivePermit} />
      </div>
      <Link href="/dashboard/reports/new" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-brand-strong underline-offset-4 hover:underline">
        Buka alur laporan &amp; izin kerja
      </Link>
    </section>
  )
}
