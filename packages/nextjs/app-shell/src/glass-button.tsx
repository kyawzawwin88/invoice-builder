import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { GlassSurface } from "./glass-surface";

type GlassLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
};
type GlassActionProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  href?: never;
};

export type GlassButtonProps = (
  Omit<GlassLinkProps, "className"> | Omit<GlassActionProps, "className">
) & {
  /** Marks the current item: selected `--lq-highlight` state, plus `aria-current="page"` on links. */
  current?: boolean;
};

/**
 * Liquid glass Button. `@liqui-design/glass` ships only the `LiquiGlass` primitive (its Button is a
 * copy-in registry component), so the button is that surface, with the Button optics
 * (refraction 45, bezel 11), around a real `<a>` (when `href` is given) or `<button>`.
 */
export function GlassButton({ current, children, ...props }: Readonly<GlassButtonProps>) {
  return (
    <GlassSurface
      tone="clear"
      className="ib-glass-button"
      contentClassName="ib-glass-button__content"
      radius={22}
      refraction={45}
      bezel={11}
      data-current={current ? "true" : undefined}
    >
      {props.href === undefined ? (
        <button type="button" {...props} className="ib-glass-button__control">
          {children}
        </button>
      ) : (
        <a
          {...props}
          className="ib-glass-button__control"
          aria-current={current ? "page" : undefined}
        >
          {children}
        </a>
      )}
    </GlassSurface>
  );
}
