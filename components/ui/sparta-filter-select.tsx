"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

type Option = { value: string; label: string }

type SpartaFilterSelectProps = {
  value: string
  onValueChange: (value: string) => void
  options: readonly Option[]
  ariaLabel: string
  id?: string
  className?: string
  disabled?: boolean
}

/** Shared, accessible shadcn Select for dashboard filter controls. */
export function SpartaFilterSelect({
  value,
  onValueChange,
  options,
  ariaLabel,
  id,
  className,
  disabled,
}: SpartaFilterSelectProps) {
  const selectedLabel = options.find(
    (option) => option.value === value
  )?.label

  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next)
      }}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "data-[size=default]:h-10 w-full min-w-0 bg-card px-3 text-sm text-foreground",
          "hover:border-ring/60",
          className,
        )}
      >
        <SelectValue className="min-w-0 truncate">
          {selectedLabel ?? "Pilihan tidak tersedia"}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        sideOffset={5}
        className="p-1"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="min-h-9 cursor-pointer py-2 pl-3 text-sm"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
