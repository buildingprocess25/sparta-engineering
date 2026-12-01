"use client"

import {
  Check,
  CircleAlert,
  Minus,
} from "lucide-react"

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"

import { cn } from "@/lib/utils"

type ChoiceTone =
  | "primary"
  | "success"
  | "danger"
  | "neutral"

type SpartaChoiceOption = {
  value: string
  label: string
  tone?: ChoiceTone
  onSelect: () => void
  disabled?: boolean
}

type SpartaChoiceGroupProps = {
  value?: string
  options: readonly SpartaChoiceOption[]
  ariaLabel: string
  className?: string
  disabled?: boolean
}

const selectedStyles: Record<ChoiceTone, string> = {
  primary:
    "border-primary text-accent-foreground aria-pressed:bg-accent data-[state=on]:bg-accent hover:bg-accent",
  success:
    "border-emerald-400 text-emerald-800 aria-pressed:bg-emerald-50 data-[state=on]:bg-emerald-50 hover:bg-emerald-50",
  danger:
    "border-red-400 text-red-800 aria-pressed:bg-red-50 data-[state=on]:bg-red-50 hover:bg-red-50",
  neutral:
    "border-stone-400 text-stone-800 aria-pressed:bg-stone-100 data-[state=on]:bg-stone-100 hover:bg-stone-100",
}

export function SpartaChoiceGroup({
  value,
  options,
  ariaLabel,
  className,
  disabled,
}: SpartaChoiceGroupProps) {
  const selected = options.some(
    option => option.value === value
  )

  return (
    <ToggleGroup
      value={selected && value ? [value] : []}
      variant="outline"
      spacing={2}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn(
        "w-full min-w-0 flex-wrap",
        className,
      )}
    >
      {options.map(option => {
        const tone = option.tone ?? "primary"

        const Icon =
          tone === "success"
            ? Check
            : tone === "danger"
              ? CircleAlert
              : tone === "neutral"
                ? Minus
                : null

        return (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            type="button"
            disabled={option.disabled}
            onClick={option.onSelect}
            className={cn(
              "h-auto min-h-10 min-w-0 flex-1 gap-1.5 whitespace-normal px-3 py-2 text-xs font-medium",
              "bg-card text-muted-foreground",
              value === option.value &&
                selectedStyles[tone],
            )}
          >
            {Icon && (
              <Icon
                data-icon="inline-start"
                aria-hidden="true"
              />
            )}
            <span>{option.label}</span>
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
