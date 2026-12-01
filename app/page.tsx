import Link from "next/link"
import Image from "next/image"
import { ArrowRight, BookOpen } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-4">
          <div className="rounded-md border border-border bg-card p-1.5">
            <Image
              src="/assets/logoalfamart.png"
              alt="Alfamart"
              width={2823}
              height={1114}
              priority
              className="h-8 w-auto object-contain"
            />
          </div>
          <div className="h-9 w-px bg-border" />
          <div className="flex items-center gap-2.5">
            <Image
              src="/assets/sparta-engineering-logo.png"
              alt="SPARTA Engineering"
              width={400}
              height={480}
              priority
              className="h-10 w-auto object-contain"
            />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-wide text-foreground">SPARTA</span>
              <span className="text-xs font-medium text-muted-foreground">Engineering</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-12 sm:px-6 lg:min-h-[calc(100vh-9rem)] lg:grid-cols-[1fr_22rem]">
        <section className="max-w-2xl">
          <p className="mb-4 text-xs font-medium tracking-wide text-brand-strong uppercase">
            SPARTA Engineering
          </p>

          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl">
            Pusat Pelaporan Engineering
          </h1>

          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            Kelola checklist, temuan perbaikan, dan approval pekerjaan
            engineering dalam satu alur kerja yang rapi dan mudah ditelusuri.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/login" className={buttonVariants({ size: "lg", className: "min-h-11 px-6" })}>
              Login
              <ArrowRight data-icon="inline-end" />
            </Link>
            <Button variant="outline" size="lg" className="min-h-11 px-6">
              <BookOpen data-icon="inline-start" />
              User Manual
            </Button>
          </div>
        </section>

        <section className="hidden justify-center lg:flex lg:justify-end">
          <Image
            src="/assets/sparta-engineering-logo.png"
            alt=""
            width={400}
            height={480}
            priority
            className="h-64 w-auto object-contain"
          />
        </section>
      </main>

      <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">
        © 2026 Building Maintenance & Energy System
      </footer>
    </div>
  )
}
