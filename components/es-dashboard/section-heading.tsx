type SectionHeadingProps = {
  kicker: string
  title: string
}

export function SectionHeading({ kicker, title }: SectionHeadingProps) {
  return (
    <div>
      <p className="text-sm font-medium text-muted-foreground">{kicker}</p>
      <h2 className="mt-1 text-2xl font-semibold text-foreground text-pretty">
        {title}
      </h2>
    </div>
  )
}
