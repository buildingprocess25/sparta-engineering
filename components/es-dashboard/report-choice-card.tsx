import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { ArrowRight, Check } from "lucide-react"

import { cn } from "@/lib/utils"

type ReportChoiceCardProps = {
  href: string
  title: string
  description: string
  icon: LucideIcon
  active?: boolean
  disabled?: boolean
}

export function ReportChoiceCard({
  href,
  title,
  description,
  icon: Icon,
  active,
  disabled,
}: ReportChoiceCardProps) {
  const content = (
    <>
      {/* Mobile-only icon */}
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground md:hidden">
        <Icon className="size-5" aria-hidden="true" />
      </span>

      {/* Tablet-only top row: Icon + Arrow */}
      <div className="hidden md:flex w-full items-center justify-between">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        {active ? (
          <Check className="size-5 shrink-0 text-brand-strong" aria-hidden="true" />
        ) : (
          <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand-strong motion-reduce:transition-none" aria-hidden="true" />
        )}
      </div>

      {/* Title & Description */}
      <div className="min-w-0 flex-1 md:mt-3 md:w-full">
        <span className="block font-semibold text-foreground text-sm md:text-base transition-colors group-hover:text-brand-strong">
          {title}
        </span>
        <span className="mt-1 block text-xs md:text-sm leading-5 text-muted-foreground">
          {description}
        </span>
      </div>

      {/* Mobile-only arrow */}
      <span className="shrink-0 self-center md:hidden">
        {active ? (
          <Check className="size-4.5 text-brand-strong" aria-hidden="true" />
        ) : (
          <ArrowRight className="size-4.5 text-muted-foreground" aria-hidden="true" />
        )}
      </span>
    </>
  )

  const className = cn(
    "group flex min-h-16 items-center gap-3 rounded-lg border p-3 text-left transition-colors md:min-h-40 md:flex-col md:items-start md:justify-between md:gap-0 md:p-4",
    active
      ? "border-brand bg-brand-soft"
      : "border-border bg-card hover:border-brand/40 hover:bg-brand-soft",
    disabled && "pointer-events-none opacity-45",
  )

  if (disabled) {
    return <div className={className}>{content}</div>
  }

  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  )
}
