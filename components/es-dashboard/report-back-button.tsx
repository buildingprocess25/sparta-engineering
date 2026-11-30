"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"

type ReportBackButtonProps = {
  fallbackHref?: string
  label?: string
  href?: string
}

export function ReportBackButton({
  fallbackHref = "/dashboard",
  label = "Kembali",
  href,
}: ReportBackButtonProps) {
  const router = useRouter()

  function goBack() {
    if (window.history.length > 1) {
      router.back()
      return
    }

    router.push(fallbackHref)
  }

  const controlClass = "min-h-11 w-fit justify-start text-muted-foreground hover:text-foreground"

  return (
    <div className="mb-5 flex items-center">
      {href ? (
        <Link
          href={href}
          className={buttonVariants({
            variant: "ghost",
            size: "lg",
            className: controlClass,
          })}
        >
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />
          {label}
        </Link>
      ) : (
        <>
          <Button
            variant="ghost"
            size="lg"
            type="button"
            onClick={goBack}
            className={controlClass}
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            {label}
          </Button>
          <Link href={fallbackHref} className="sr-only">
            {label}
          </Link>
        </>
      )}
    </div>
  )
}
