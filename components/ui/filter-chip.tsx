import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

type FilterChipProps = Omit<ComponentProps<"button">, "type"> & { selected: boolean }

/**
 * Accent pass 2: toggle pill for kind/preset/filter choices (DESIGN.md "Filter chip").
 * Selected = ink fill; never used for actions (those stay Button).
 */
export function FilterChip({ selected, className, ...props }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-selected={selected || undefined}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        selected
          ? "border-ink bg-ink text-white"
          : "border-border bg-card text-foreground hover:border-brand-tint hover:bg-brand-soft",
        className,
      )}
      {...props}
    />
  )
}
