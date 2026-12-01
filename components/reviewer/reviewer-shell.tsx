"use client"

import { Fragment, type ReactNode } from "react"
import Link from "next/link"

import { ProfileMenu } from "@/components/auth/profile-menu"
import { DashboardNotifications } from "@/components/dashboard-notifications"
import { ReviewerSidebar } from "@/components/reviewer/reviewer-sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type ReviewerCrumb = { label: string; href?: string }

/**
 * U2: one frame for every reviewer page (Coord, Manager, Requester, Admin HO):
 * collapsible ink sidebar + sticky header with breadcrumb, page actions, notifications and profile.
 */
export function ReviewerShell({
  userEmail,
  userRole,
  breadcrumbs,
  actions,
  workPermitSnapshotAt,
  contentClassName,
  children,
}: {
  userEmail?: string
  userRole: string
  breadcrumbs: ReviewerCrumb[]
  actions?: ReactNode
  workPermitSnapshotAt?: string
  contentClassName?: string
  children: ReactNode
}) {
  const initials = userRole.split(/[\s_-]+/).map((part) => part.at(0)).join("").slice(0, 2).toUpperCase() || "SE"

  return (
    <TooltipProvider>
      <SidebarProvider>
        <ReviewerSidebar userEmail={userEmail} userRole={userRole} />
        <SidebarInset className="min-w-0 bg-background">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-4">
            <SidebarTrigger className="-ml-1 size-9" aria-label="Buka atau tutup navigasi" />
            <Separator orientation="vertical" className="mr-1 data-vertical:h-5" />
            <Breadcrumb className="min-w-0 flex-1">
              <BreadcrumbList className="flex-nowrap">
                {breadcrumbs.map((crumb, index) => {
                  const last = index === breadcrumbs.length - 1
                  return (
                    <Fragment key={`${crumb.label}-${index}`}>
                      {index > 0 && <BreadcrumbSeparator className="hidden sm:block" />}
                      <BreadcrumbItem className={cn("min-w-0", !last && "hidden sm:inline-flex")}>
                        {last || !crumb.href ? (
                          <BreadcrumbPage className="truncate font-medium">{crumb.label}</BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink render={<Link href={crumb.href} />}>{crumb.label}</BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                    </Fragment>
                  )
                })}
              </BreadcrumbList>
            </Breadcrumb>
            <div className="flex shrink-0 items-center gap-2">
              {actions}
              <DashboardNotifications workPermitSnapshotAt={workPermitSnapshotAt} />
              <ProfileMenu initials={initials} email={userEmail} />
            </div>
          </header>
          <div className={cn("mx-auto flex w-full max-w-[1400px] min-w-0 flex-col gap-6 p-4 lg:p-6", contentClassName)}>
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
