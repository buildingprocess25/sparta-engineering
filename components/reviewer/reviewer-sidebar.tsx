"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, ListChecks, LogOut, ShieldCheck, type LucideIcon } from "lucide-react"

import { logoutAction } from "@/app/login/actions"
import { useDemoMode } from "@/components/auth/demo-mode-context"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"

type NavItem = { label: string; href: string; icon: LucideIcon; roles?: string[] }

const OPERATIONS: NavItem[] = [
  { label: "Laporan Maintenance", href: "/dashboard/reports", icon: ListChecks },
  { label: "Izin Kerja K3", href: "/dashboard/work-permits", icon: ShieldCheck, roles: ["MANAGER"] },
]

const ROLE_LABELS: Record<string, string> = {
  COORD: "BEC / Koordinator",
  MANAGER: "BNM Manager",
  REQUESTER: "WHM / DWHM",
  ADMIN_HO: "Admin HO",
  SUPER_ADMIN: "Super Admin",
}

function initialsOf(value: string) {
  return value.split(/[\s_/-]+/).map((part) => part.at(0)).join("").slice(0, 2).toUpperCase() || "SE"
}

/** U2: reviewer navigation on the shadcn Sidebar (ink, collapsible to icons, sheet on mobile). */
export function ReviewerSidebar({ userEmail, userRole }: { userEmail?: string; userRole: string }) {
  const pathname = usePathname()
  const demoMode = useDemoMode()
  const { isMobile, setOpenMobile } = useSidebar()
  const roleLabel = ROLE_LABELS[userRole] ?? userRole
  const logoutLabel = demoMode ? "Ganti Pengguna" : "Keluar"
  const close = () => {
    if (isMobile) setOpenMobile(false)
  }
  const isActive = (href: string) => (href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href))
  const navButton = (item: NavItem) => (
    <SidebarMenuItem key={item.href}>
      <SidebarMenuButton
        isActive={isActive(item.href)}
        tooltip={item.label}
        render={<Link href={item.href} onClick={close} />}
        className="rounded-lg data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground"
      >
        <item.icon />
        <span>{item.label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-1 py-1.5">
          <Image
            src="/assets/sparta-engineering-logo.png"
            alt="SPARTA Engineering"
            width={60}
            height={70}
            priority
            className="size-8 shrink-0 object-contain"
          />
          <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
            <span className="block text-sm font-semibold tracking-wide">SPARTA</span>
            <span className="block text-xs text-sidebar-foreground/70">Engineering</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>{navButton({ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard })}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Operasional</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {OPERATIONS.filter((item) => !item.roles || item.roles.includes(userRole)).map(navButton)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2 rounded-md p-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold">
            {initialsOf(roleLabel)}
          </span>
          <div className="min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
            <span className="block truncate text-sm font-medium">{roleLabel}</span>
            <span className="block truncate text-xs text-sidebar-foreground/70">{userEmail}</span>
          </div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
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
            >
              <SidebarMenuButton type="submit" tooltip={logoutLabel} className="text-sidebar-foreground/80">
                <LogOut />
                <span>{logoutLabel}</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
