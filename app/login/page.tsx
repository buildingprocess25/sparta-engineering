import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, ArrowRight, BadgeCheck, Mail } from "lucide-react"

import { demoLoginAction } from "@/app/login/actions"
import { LocalLoginForm } from "@/components/auth/local-login-form"
import { Button, buttonVariants } from "@/components/ui/button"
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts"
import { getSpartaAppMode } from "@/lib/sparta-app-mode"

export const dynamic = "force-dynamic"

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const mode = getSpartaAppMode()
  const { error } = await searchParams
  const portalUrl = process.env.SPARTA_LOGIN_URL

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          <ArrowLeft className="size-4" />
          Kembali
        </Link>

        <div className="flex items-center gap-2">
          <div className="rounded-md border border-border bg-card p-1.5">
            <Image
              src="/assets/logoalfamart.png"
              alt="Alfamart"
              width={2823}
              height={1114}
              priority
              className="h-7 w-auto object-contain"
            />
          </div>
          <div className="h-8 w-px bg-border" />
          <div className="flex items-center gap-2.5">
            <Image
              src="/assets/sparta-engineering-logo.png"
              alt="SPARTA Engineering"
              width={400}
              height={480}
              className="h-10 w-auto object-contain"
            />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-wide text-foreground">SPARTA</span>
              <span className="text-xs font-medium text-muted-foreground">Engineering</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-8rem)] w-full max-w-5xl items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_25rem]">
        <section className="max-w-2xl">
          <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl">
            Masuk ke SPARTA Engineering
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            Akses checklist, laporan temuan, dan proses approval dari satu
            dashboard kerja Engineering.
          </p>
          <div className="mt-8 grid gap-3 text-sm text-foreground sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <BadgeCheck className="size-4 text-brand-strong" />
              Akses sesuai peran
            </div>
            <div className="flex items-center gap-2">
              <BadgeCheck className="size-4 text-brand-strong" />
              Status pekerjaan terlacak
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 text-card-foreground sm:p-6">
          <div className="mb-6">
            <p className="text-xs font-medium tracking-wide text-brand-strong uppercase">
              Akses modul
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
              {mode === "demo" ? "Pilih akun demo" : "Login SPARTA Engineering"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {mode === "demo" && "Pilih peran untuk melanjutkan simulasi WH Parung."}
              {mode === "production" && "Masuk dengan akun SPARTA Anda."}
              {mode === "local" && "Gunakan email dan password akun Engineering Anda."}
            </p>
          </div>

          {mode === "demo" && (
            <div className="grid gap-3">
              {error === "demo-account" && (
                <p role="alert" className="text-sm text-destructive">
                  Akun demo belum bisa digunakan. Pastikan data demo WH Parung
                  sudah disiapkan.
                </p>
              )}
              <form action={demoLoginAction} className="grid gap-2">
                {DEMO_ACCOUNTS.map(({ key, label }) => (
                  <Button
                    key={key}
                    type="submit"
                    name="account"
                    value={key}
                    variant="outline"
                    size="lg"
                    className="min-h-11 justify-between border-border bg-card text-foreground hover:bg-brand-soft hover:text-foreground"
                  >
                    {label}
                    <ArrowRight aria-hidden="true" data-icon="inline-end" className="text-brand-strong" />
                  </Button>
                ))}
              </form>
              <Link
                href="/demo/outbox"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "min-h-11 justify-start border-border bg-muted text-foreground hover:bg-secondary hover:text-foreground",
                })}
              >
                <Mail aria-hidden="true" data-icon="inline-start" />
                Buka Kotak Keluar Email Demo
              </Link>
            </div>
          )}
          {mode === "production" &&
            (portalUrl ? (
              <div className="grid gap-3">
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    Sesi masuk belum bisa dibuat. Buka kembali Engineering dari portal SPARTA.
                  </p>
                )}
                <a href={portalUrl} className={buttonVariants({ size: "lg" })}>
                  Buka Portal SPARTA
                </a>
              </div>
            ) : (
              <p role="alert" className="text-sm text-muted-foreground">
                Portal SPARTA belum dikonfigurasi. Hubungi administrator.
              </p>
            ))}
          {mode === "local" && <LocalLoginForm />}
        </section>
      </main>

      <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">
        © 2026 SPARTA Engineering. Operational access only.
      </footer>
    </div>
  )
}
