import { useSyncExternalStore } from "react";
import { vi } from "vitest";

/**
 * Test stand-in for `next/navigation` that follows `history.pushState` and Back, as Next.js does.
 * Use it with `vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"))`.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const push = window.history.pushState.bind(window.history);
window.history.pushState = (...args) => {
  push(...args);
  notify();
};
window.addEventListener("popstate", notify);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useSearchParams() {
  return new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search));
}

export const refresh = vi.fn();
const router = { refresh };
export const useRouter = () => router;
