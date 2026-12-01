import type { ReactNode } from "react"

import { ReportBackButton } from "@/components/es-dashboard/report-back-button"
import { cn } from "@/lib/utils"

type ReportFlowShellProps = {
  eyebrow: ReactNode
  title: string
  description: string
  children: ReactNode
  maxWidth?: string
  backHref?: string
  backLabel?: string
}

/**
 * U5a: light form frame (DESIGN.md). Sticky back bar instead of the old ink hero card; forms never get a hero
 * (One-Hero Rule). The eyebrow (form code / flow step) is a brand-soft chip, the title a plain page heading.
 */
export function ReportFlowShell({
  eyebrow,
  title,
  description,
  children,
  maxWidth = "max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl",
  backHref,
  backLabel,
}: ReportFlowShellProps) {
  const width = cn("mx-auto w-full px-4 sm:px-6 md:px-8", maxWidth)

  return (
    <main id="main-content" className="min-h-svh overflow-x-hidden bg-canvas pb-24 text-foreground">
      <div className="sticky top-0 z-20 border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className={cn(width, "flex min-h-14 items-center")}>
          <ReportBackButton href={backHref} label={backLabel} className="mb-0 -ml-3" />
        </div>
      </div>

      <div className={cn(width, "flex flex-col pt-5 pb-8 sm:pt-6")}>
        <header className="flex flex-col gap-2">
          <p className="w-fit rounded-full border border-brand-tint bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-strong">
            {eyebrow}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
        </header>

        <div className="mt-6">{children}</div>
      </div>
    </main>
  )
}
