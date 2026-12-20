class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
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
