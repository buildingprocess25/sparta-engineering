"use client"

import dynamic from "next/dynamic"

import { Skeleton } from "@/components/ui/skeleton"

/**
 * ADR-0001: the form page is a Server Component, and Next 16 does not code-split Client Components
 * imported dynamically from Server Components. These client-side `next/dynamic` wrappers make the
 * browser download only the form that is opened. Register new checklist forms here.
 */
function ChecklistFormSkeleton() {
  return (
    <div role="status" aria-label="Memuat form checklist" className="space-y-4">
      <Skeleton className="h-24 w-full rounded-lg" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  )
}

const loading = () => <ChecklistFormSkeleton />

export const SharedChecklistForm = dynamic(() => import("./shared-checklist-form").then((m) => m.SharedChecklistForm), { loading })
export const FrmTsm001Form = dynamic(() => import("./frm-tsm-001-form").then((m) => m.FrmTsm001Form), { loading })
export const FrmTsm004Form = dynamic(() => import("./frm-tsm-004-form").then((m) => m.FrmTsm004Form), { loading })
export const FrmTsm006Form = dynamic(() => import("./frm-tsm-006-form").then((m) => m.FrmTsm006Form), { loading })
export const FrmTsm007Form = dynamic(() => import("./frm-tsm-007-form").then((m) => m.FrmTsm007Form), { loading })
export const FrmTsm008Form = dynamic(() => import("./frm-tsm-008-form").then((m) => m.FrmTsm008Form), { loading })
export const FrmTsm013Form = dynamic(() => import("./frm-tsm-013-form").then((m) => m.FrmTsm013Form), { loading })
export const FrmTs016Form = dynamic(() => import("./frm-ts-016-form").then((m) => m.FrmTs016Form), { loading })
export const FrmTs022Form = dynamic(() => import("./frm-ts-022-form").then((m) => m.FrmTs022Form), { loading })
export const FrmTs028Form = dynamic(() => import("./frm-ts-028-form").then((m) => m.FrmTs028Form), { loading })
export const FrmTs029Form = dynamic(() => import("./frm-ts-029-form").then((m) => m.FrmTs029Form), { loading })
export const FrmTs041Form = dynamic(() => import("./frm-ts-041-form").then((m) => m.FrmTs041Form), { loading })
export const FrmTs043Form = dynamic(() => import("./frm-ts-043-form").then((m) => m.FrmTs043Form), { loading })
export const FrmTs045Form = dynamic(() => import("./frm-ts-045-form").then((m) => m.FrmTs045Form), { loading })
export const FrmTs062Form = dynamic(() => import("./frm-ts-062-form").then((m) => m.FrmTs062Form), { loading })
export const FrmTs063Form = dynamic(() => import("./frm-ts-063-form").then((m) => m.FrmTs063Form), { loading })
export const FrmTs064Form = dynamic(() => import("./frm-ts-064-form").then((m) => m.FrmTs064Form), { loading })
