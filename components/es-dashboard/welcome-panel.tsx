import type { EsDashboardUserContext } from "@/lib/es-dashboard-types"

type WelcomePanelProps = {
  user: EsDashboardUserContext | null
}

/** U3: flat greeting — no container; the page header already carries the frame. */
export function WelcomePanel({ user }: WelcomePanelProps) {
  const displayName = user?.name || "Engineering Support"
  const areaLabel = user?.location || user?.branchName || "area operasional Anda"

  return (
    <section className="flex flex-col gap-2">
      <span className="inline-flex w-fit rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-strong">
        Engineering Support
      </span>
      <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground">
        Selamat datang, {displayName}
      </h2>
      <p className="max-w-prose text-sm leading-6 text-muted-foreground">
        Pilih alur kerja untuk {areaLabel}.
      </p>
    </section>
  )
}
