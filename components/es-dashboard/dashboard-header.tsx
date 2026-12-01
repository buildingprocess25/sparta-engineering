import { ProfileMenu } from "@/components/auth/profile-menu"
import { DashboardNotifications } from "@/components/dashboard-notifications"

type DashboardHeaderProps = {
  email?: string
  role?: string
  title?: string
  subtitle?: string
  countBadge?: string | number
  workPermitSnapshotAt?: string
}

export function DashboardHeader({
  email,
  role = "ES",
  title = "Dashboard",
  subtitle = "SPARTA",
  countBadge,
  workPermitSnapshotAt,
}: DashboardHeaderProps) {
  return (
    // U3: sticky page header; negative margins let the border span the shell gutter at every breakpoint.
    <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="min-w-0">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {subtitle}
        </p>
        <div className="flex items-center gap-2">
          <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {title}
          </h1>
          {countBadge !== undefined && (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
              {countBadge}
            </span>
          )}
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
