"use client"

import { useActionState } from "react"
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react"

import { loginAction, type LoginFormState } from "@/app/login/actions"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Alert, AlertDescription } from "@/components/ui/alert"

const initialLoginFormState: LoginFormState = {
  message: "",
  email: "",
}

export function LocalLoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialLoginFormState,
  )

  return (
    <form
      action={formAction}
      onSubmit={() => {
        try {
          if (typeof window !== "undefined") {
            window.sessionStorage.clear()
          }
        } catch {
          // ignore
        }
      }}
      className="flex flex-col gap-5"
    >
      <Field className="gap-2">
        <FieldLabel
          htmlFor="email"
          className="leading-normal text-foreground"
        >
          Email
        </FieldLabel>
        <InputGroup className="h-12 bg-card">
          <InputGroupAddon>
            <Mail aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.email}
            className="h-full"
            placeholder="nama@alfamart.co.id"
          />
        </InputGroup>
      </Field>

      <Field className="gap-2">
        <FieldLabel
          htmlFor="password"
          className="leading-normal text-foreground"
        >
          Password
        </FieldLabel>
        <InputGroup className="h-12 bg-card">
          <InputGroupAddon>
            <LockKeyhole aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="h-full"
            placeholder="Masukkan password"
          />
        </InputGroup>
      </Field>

      {state.message ? (
        <Alert className="border-primary/30 bg-accent">
          <AlertDescription className="text-accent-foreground">
            {state.message}
          </AlertDescription>
        </Alert>
      ) : null}

      <Button
        type="submit"
        disabled={isPending}
        variant="default"
        size="lg"
        className="h-12 w-full"
      >
        <ShieldCheck data-icon="inline-start" aria-hidden="true" />
        {isPending ? "Memeriksa akses..." : "Masuk ke Dashboard"}
      </Button>
    </form>
  )
}
