import { BottomNavigation } from "@/components/es-dashboard/bottom-navigation"
import { DashboardHeader } from "@/components/es-dashboard/dashboard-header"
import { DashboardShell } from "@/components/es-dashboard/dashboard-shell"
import { HardHat } from "lucide-react"

type PlaceholderScreenProps = {
  title: string
  email: string
  role: string
}

export function PlaceholderScreen({
  title,
  email,
  role,
}: PlaceholderScreenProps) {
  return (
    <>
      <DashboardShell>
        <DashboardHeader email={email} role={role} />

        <div className="flex flex-1 flex-col items-start gap-4 py-16">
          <span className="grid size-11 place-items-center rounded-lg bg-brand-soft text-brand-strong">
            <HardHat aria-hidden="true" className="size-5" />
          </span>
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          <p className="max-w-prose text-sm leading-6 text-muted-foreground">
            Halaman ini belum tersedia untuk peran Anda. Gunakan menu navigasi untuk kembali ke Dashboard.
          </p>
        </div>
      </DashboardShell>
      <BottomNavigation />
    </>
  )
}
