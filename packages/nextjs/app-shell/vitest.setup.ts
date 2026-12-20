class ResizeObserverStub {
  // jsdom never lays out, so the stub observes nothing: these no-ops are intentional.
  observe() {
    /* intentional no-op */
  }
  unobserve() {
    /* intentional no-op */
  }
  disconnect() {
    /* intentional no-op */
  }
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
// jsdom has no CSS.supports; report no refraction support so glass renders its frosted tier.
(globalThis as { CSS?: unknown }).CSS ??= { supports: () => false };
// jsdom has no matchMedia; report no match (light system theme) so the theme control can mount.
globalThis.matchMedia ??= (() => ({
  matches: false,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof matchMedia;
