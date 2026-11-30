import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

type FlowOptionButtonProps = {
  title: string
  description: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}

export function FlowOptionButton({
  title,
  description,
  active,
  disabled,
  onClick,
}: FlowOptionButtonProps) {
  return (
    <Button
      variant="outline"
      size="lg"
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-auto min-h-20 w-full min-w-0 flex-col items-start justify-center gap-1 whitespace-normal bg-card p-4 text-left",
        active && "border-primary bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <span className="w-full break-words font-semibold">
        {title}
      </span>

      <span className="w-full break-words text-xs font-normal leading-relaxed text-muted-foreground">
        {description}
      </span>
    </Button>
  )
}
