import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { ProfileMenu } from "@/components/auth/profile-menu"
import { DashboardNotifications } from "@/components/dashboard-notifications"
import { cn } from "@/lib/utils"

type DashboardHeaderProps = {
  email?: string
  role?: string
  title?: string
  subtitle?: string
  countBadge?: string | number
  workPermitSnapshotAt?: string
  /** U4: back link for detail pages. */
  back?: { href: string; label: string }
  /** U4: element shown after the title (e.g. a status badge). */
  titleAside?: ReactNode
  /** U4: render the subtitle as a code (Geist Mono, no uppercase). */
  subtitleIsCode?: boolean
}

export function DashboardHeader({
  email,
  role = "ES",
  title = "Dashboard",
  subtitle = "SPARTA",
  countBadge,
  workPermitSnapshotAt,
  back,
  titleAside,
  subtitleIsCode = false,
}: DashboardHeaderProps) {
  return (
    // U3: sticky page header; negative margins let the border span the shell gutter at every breakpoint.
    <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex min-w-0 items-center gap-2">
        {back && (
          <Link
            href={back.href}
            aria-label={back.label}
            className="-ml-2 grid size-11 shrink-0 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
        )}
        <div className="min-w-0">
          <p
            className={cn(
              "truncate text-xs font-medium text-muted-foreground",
              subtitleIsCode ? "font-mono" : "tracking-wide uppercase",
            )}
          >
            {subtitle}
          </p>
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {title}
            </h1>
            {countBadge !== undefined && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
                {countBadge}
              </span>
            )}
            {titleAside}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <DashboardNotifications workPermitSnapshotAt={workPermitSnapshotAt} />
        <ProfileMenu initials={getInitials(role)} email={email} />
      </div>
    </header>
  )
}

function getInitials(value: string) {
  return value
    .split(/[\s_-]+/)
    .map((part) => part.at(0))
    .join("")
    .slice(0, 2)
    .toUpperCase()
}
