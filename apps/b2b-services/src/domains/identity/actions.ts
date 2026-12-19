"use server";

import type { FormState } from "@invoice-builder/nextjs-auth";
import { auth } from "./auth";

export async function register(state: FormState, formData: FormData): Promise<FormState> {
  return auth.register(state, formData);
}

export async function signIn(state: FormState, formData: FormData): Promise<FormState> {
  return auth.signIn(state, formData);
}

export async function signOut(): Promise<void> {
  return auth.signOut();
}
