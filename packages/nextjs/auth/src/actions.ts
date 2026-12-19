"use server";

import type { FormState } from "./next-auth";
import { createAuth } from "./next-auth";

const auth = createAuth();

export async function register(state: FormState, formData: FormData): Promise<FormState> {
  return auth.register(state, formData);
}

export async function selectApp(formData: FormData): Promise<void> {
  return auth.selectApp(formData);
}

export async function signIn(state: FormState, formData: FormData): Promise<FormState> {
  return auth.signIn(state, formData);
}
