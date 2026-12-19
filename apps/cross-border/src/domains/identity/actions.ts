"use server";

import { auth } from "./auth";

export async function signOut(): Promise<void> {
  return auth.signOut();
}
