"use server";

import { createClient } from "@repo/database/server";
import { keys } from "@repo/next-config/keys";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ALREADY_REGISTERED, authErrorMessage } from "./errors";
import { safeRedirectPath } from "./redirect";

export interface AuthFormState {
  email?: string;
  error?: string;
  message?: string;
}

const email = z.email("Introduce un correo válido.");
// Same rule as Supabase Auth (Authentication → Passwords): 8 or more, with
// at least one letter and one number.
const password = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres.")
  .max(72, "La contraseña puede tener como máximo 72 caracteres.")
  .regex(/[a-z]/i, "La contraseña debe tener al menos una letra.")
  .regex(/\d/, "La contraseña debe tener al menos un número.");

const signInSchema = z.object({
  email,
  password: z.string().min(1, "Introduce tu contraseña."),
});

const signUpSchema = z.object({
  fullName: z.string().trim().min(1, "Introduce tu nombre.").max(120),
  email,
  password,
});

const updatePasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden.",
  });

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

// The Turnstile widget's token (components/captcha.tsx). Supabase Auth
// verifies it when CAPTCHA protection is on; without one it is ignored.
const captchaToken = (formData: FormData) =>
  field(formData, "cf-turnstile-response") || undefined;

// The Supabase email templates link to /auth/confirm?token_hash=… (works in
// any browser), so this PKCE callback only matters if they are reset.
const callbackUrl = (next: string) => {
  const url = new URL("/auth/callback", keys().NEXT_PUBLIC_APP_URL);
  url.searchParams.set("next", next);
  return url.toString();
};

export const signIn = async (
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> => {
  const parsed = signInSchema.safeParse({
    email: field(formData, "email"),
    password: field(formData, "password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message,
      email: field(formData, "email"),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    ...parsed.data,
    options: { captchaToken: captchaToken(formData) },
  });

  if (error) {
    return { error: authErrorMessage(error), email: parsed.data.email };
  }

  redirect(safeRedirectPath(field(formData, "next")));
};

export const signUp = async (
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> => {
  const parsed = signUpSchema.safeParse({
    fullName: field(formData, "fullName"),
    email: field(formData, "email"),
    password: field(formData, "password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message,
      email: field(formData, "email"),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      captchaToken: captchaToken(formData),
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: callbackUrl("/"),
    },
  });

  if (error) {
    return { error: authErrorMessage(error), email: parsed.data.email };
  }

  // An address that already has a confirmed account comes back as a user
  // with no identities and no email is sent (Supabase hides that it exists).
  // Say so, or the form promises an email that never arrives.
  if (data.user && data.user.identities?.length === 0) {
    return { error: ALREADY_REGISTERED, email: parsed.data.email };
  }

  // No session means email confirmation is enabled in Supabase Auth.
  if (!data.session) {
    return {
      message: "Revisa tu correo para confirmar la cuenta.",
      email: parsed.data.email,
    };
  }

  redirect("/");
};

export const requestPasswordReset = async (
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> => {
  const parsed = email.safeParse(field(formData, "email"));

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message,
      email: field(formData, "email"),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    captchaToken: captchaToken(formData),
    redirectTo: callbackUrl("/update-password"),
  });

  if (error) {
    return { error: authErrorMessage(error), email: parsed.data };
  }

  // Same message whether or not the account exists, to avoid leaking emails.
  return {
    message:
      "Si existe una cuenta con ese correo, te llegará un enlace para restablecerla.",
    email: parsed.data,
  };
};

export const updatePassword = async (
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> => {
  const parsed = updatePasswordSchema.safeParse({
    password: field(formData, "password"),
    confirmPassword: field(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: authErrorMessage(error) };
  }

  redirect("/");
};

export const signOut = async () => {
  const supabase = await createClient();
  await supabase.auth.signOut();

  redirect("/sign-in");
};
