"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LogOut } from "lucide-react"

import { logoutAction } from "@/app/login/actions"
import { useDemoMode } from "@/components/auth/demo-mode-context"
import { dashboardNavigationItems } from "@/components/es-dashboard/dashboard-constants"
import { cn } from "@/lib/utils"

export function isBesNavActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

/** U3: desktop (≥1024px) navigation rail for BES; phones and tablets use the bottom navigation. */
export function BesSideNav() {
  const pathname = usePathname()
  const demoMode = useDemoMode()

  return (
    <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-border bg-card lg:flex">
      <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
        <Image
          src="/assets/sparta-engineering-logo.png"
          alt="SPARTA Engineering"
          width={60}
          height={70}
          priority
          className="size-9 shrink-0 object-contain"
        />
        <div className="leading-tight">
          <span className="block text-sm font-semibold tracking-wide">SPARTA</span>
          <span className="block text-xs text-muted-foreground">Engineering</span>
        </div>
      </div>
      <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1 p-3">
        {dashboardNavigationItems.map(({ label, href, icon: Icon }) => {
          const active = isBesNavActive(pathname, href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                active ? "bg-brand-soft text-brand-strong" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </Link>
          )
        })}
      </nav>
      <form
        action={logoutAction}
        onSubmit={() => {
          if (!demoMode) return
          try {
            window.sessionStorage.clear()
          } catch {
            // The server still clears the session when browser storage is unavailable.
          }
        }}
        className="border-t border-border p-3"
      >
        <button
          type="submit"
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <LogOut aria-hidden="true" className="size-5" />
          {demoMode ? "Ganti Pengguna" : "Keluar"}
        </button>
      </form>
    </aside>
  )
}
