"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { isBesNavActive } from "@/components/es-dashboard/bes-side-nav"
import { dashboardNavigationItems } from "@/components/es-dashboard/dashboard-constants"
import { cn } from "@/lib/utils"

/** U3: phone and tablet navigation; hidden on desktop where the side rail takes over. */
export function BottomNavigation() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1 px-4 sm:px-6">
        {dashboardNavigationItems.map(({ label, href, icon: Icon }) => {
          const active = isBesNavActive(pathname, href)
          return (
            <Link
              key={label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors",
                active ? "bg-brand-soft text-brand-strong" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
