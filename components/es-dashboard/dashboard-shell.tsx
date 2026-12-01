import type { ReactNode } from "react"

import { BesSideNav } from "@/components/es-dashboard/bes-side-nav"
import { cn } from "@/lib/utils"

type DashboardShellProps = {
  children: ReactNode
  className?: string
  contentClassName?: string
}

/**
 * U3: adaptive BES frame. Phone: full width, bottom navigation. Tablet: centered 768px column,
 * bottom navigation. Desktop (≥1024px): left navigation rail, content up to 1120px.
 */
export function DashboardShell({ children, className, contentClassName }: DashboardShellProps) {
  return (
    <div className={cn("flex min-h-svh bg-background text-foreground", className)}>
      <BesSideNav />
      <main id="main-content" className="min-w-0 flex-1 overflow-x-hidden pb-28 lg:pb-12">
        <div
          className={cn(
            "relative mx-auto flex w-full max-w-3xl flex-col px-4 sm:px-6 lg:max-w-[70rem] lg:px-8",
            contentClassName,
          )}
        >
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:mt-3 focus:rounded-md focus:bg-brand focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-ink"
          >
            Lewati ke konten
          </a>
          {children}
        </div>
      </main>
    </div>
  )
}
