"use client";

import { useActionState, type ReactNode } from "react";
import type { FormAction } from "./next-auth";
import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";

interface AuthFormProps {
  title: string;
  submitLabel: string;
  passwordAutoComplete: "current-password" | "new-password";
  action: FormAction;
  footer: ReactNode;
}

function AuthForm({ title, submitLabel, passwordAutoComplete, action, footer }: Readonly<AuthFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} aria-labelledby="auth-title">
      <h1 id="auth-title">{title}</h1>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      <div>
        <label htmlFor="email">Email</label>
        <GlassInput id="email" name="email" type="email" autoComplete="email"
          defaultValue={state?.email}
          required
        />
      </div>
      <div>
        <label htmlFor="password">Password</label>
        <GlassInput
          id="password"
          name="password"
          type="password"
          autoComplete={passwordAutoComplete}
          minLength={8}
          required
        />
      </div>
      <GlassButton type="submit" variant="neutral" disabled={pending}>
        {submitLabel}
      </GlassButton>
      <p>{footer}</p>
    </form>
  );
}

export function LoginForm({ action }: Readonly<{ action: FormAction }>) {
  return (
    <AuthForm
      title="Sign in"
      submitLabel="Sign in"
      passwordAutoComplete="current-password"
      action={action}
      footer={<a href="/register">Create an account</a>}
    />
  );
}

export function RegisterForm({ action }: Readonly<{ action: FormAction }>) {
  return (
    <AuthForm
      title="Create an account"
      submitLabel="Register"
      passwordAutoComplete="new-password"
      action={action}
      footer={<a href="/login">Already have an account? Sign in</a>}
    />
  );
}
