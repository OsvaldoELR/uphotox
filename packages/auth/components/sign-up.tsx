"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "../actions";
import { useCaptcha } from "./captcha";
import { FormStatus } from "./form-status";

interface SignUpProperties {
  /** Cloudflare Turnstile site key; without one there is no captcha. */
  readonly captchaSiteKey?: string;
}

export const SignUp = ({ captchaSiteKey }: SignUpProperties) => {
  const [state, formAction, pending] = useActionState(signUp, {});
  const captcha = useCaptcha(captchaSiteKey, state);

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="fullName">Nombre</Label>
        <Input
          autoComplete="name"
          id="fullName"
          name="fullName"
          placeholder="Ana García"
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">Correo</Label>
        <Input
          autoComplete="email"
          defaultValue={state.email}
          id="email"
          name="email"
          placeholder="tu@estudio.com"
          required
          type="email"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          aria-describedby="password-hint"
          autoComplete="new-password"
          id="password"
          minLength={8}
          name="password"
          required
          type="password"
        />
        <p className="text-muted-foreground text-xs" id="password-hint">
          Mínimo 8 caracteres, con letras y números.
        </p>
      </div>
      {captcha.widget}
      <FormStatus state={state} />
      <Button disabled={pending || !captcha.ready} type="submit">
        {pending ? "Creando cuenta..." : "Crear cuenta"}
      </Button>
      <p className="text-center text-muted-foreground text-sm">
        ¿Ya tienes cuenta?{" "}
        <Link className="underline underline-offset-4" href="/sign-in">
          Entrar
        </Link>
      </p>
    </form>
  );
};
