import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

/** U1: full-page status (error, not found) in the flat SPARTA style. */
export function StatusScreen({
  icon: Icon,
  code,
  title,
  description,
  children,
}: {
  icon: LucideIcon
  code?: string
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="flex w-full max-w-md flex-col items-start gap-5">
        <span className="flex size-11 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="flex flex-col gap-2">
          {code && <p className="font-mono text-xs font-medium text-muted-foreground">{code}</p>}
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
          <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        {children && <div className="flex w-full flex-col gap-2 sm:flex-row">{children}</div>}
      </div>
    </main>
  )
}
