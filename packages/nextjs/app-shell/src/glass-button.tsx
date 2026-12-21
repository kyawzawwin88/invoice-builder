"use client";

import { LiquiGlass } from "@liqui-design/glass";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import {
  BUTTON_GLASS,
  Button,
  buttonVariants,
  glassButtonContentVariants,
  glassButtonVariants,
} from "./liqui/button";
import { cn } from "./liqui/utils";

type GlassLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
type GlassActionProps = ButtonHTMLAttributes<HTMLButtonElement> & { href?: never };

export type GlassButtonProps = (
  Omit<GlassLinkProps, "className" | "style"> | Omit<GlassActionProps, "className" | "style">
) & {
  /** Marks the current item: the accent fill, plus `aria-current="page"` on links. */
  current?: boolean;
  /**
   * The liqui material; links take `glass` or `accent`. Submit buttons default to `accent`, everything else to `glass`. `neutral` is
   * the accent button in Graphite grey, for the primary action of sign-in, registration and invoices.
   */
  variant?: "glass" | "accent" | "danger" | "neutral";
  /** Fills the width of its container. */
  block?: boolean;
};

/** The height and corner liqui's own Button gives its solid variant. */
const SOLID_CORNER = { "--lq-r": `${BUTTON_GLASS.radius}px`, "--lq-h": "36px" } as CSSProperties;

/** Hover darkens the fill, because lightening it would take white text below 4.5:1. */
const NEUTRAL = cn(
  "bg-[var(--ib-neutral)] hover:not-data-disabled:bg-[color-mix(in_srgb,black_14%,var(--ib-neutral))]",
  "focus-visible:outline-[var(--ib-field-focus)]",
);

/** The hover wash is painted on this element, so it takes the corners of the glass around it. */
const CONTROL = cn(glassButtonContentVariants(), "rounded-[inherit] [corner-shape:inherit] outline-none");

/**
 * liqui's glass Button surface around a native link or submit button. The stock glass Button is a
 * `role="button"` element, so it can neither navigate nor submit a form.
 */
function NativeGlass({ block, children }: Readonly<{ block?: boolean; children: ReactNode }>) {
  return (
    <LiquiGlass
      {...BUTTON_GLASS}
      className={cn(
        glassButtonVariants(),
        "has-[:focus-visible]:shadow-[0_0_0_3.5px_color-mix(in_srgb,var(--lq-accent)_50%,transparent)] has-[:disabled]:opacity-50",
        block && "w-full",
      )}
      contentClassName="inline-flex grow"
    >
      {children}
    </LiquiGlass>
  );
}

/** The default liqui Button, as a real `<a>` when `href` is given and a working submit button in forms. */
export function GlassButton({ current, variant, block, children, ...props }: Readonly<GlassButtonProps>) {
  const width = block ? "w-full" : undefined;
  if (props.href !== undefined) {
    return current || variant === "accent" ? (
      <a {...props} aria-current={current ? "page" : undefined} style={SOLID_CORNER} className={cn(buttonVariants(), width)}>
        {children}
      </a>
    ) : (
      <NativeGlass block={block}>
        <a {...props} className={CONTROL}>
          {children}
        </a>
      </NativeGlass>
    );
  }
  const submits = props.type === "submit";
  const material = variant ?? (submits ? "accent" : "glass");
  if (submits && material === "glass") {
    return (
      <NativeGlass block={block}>
        <button {...props} className={CONTROL}>
          {children}
        </button>
      </NativeGlass>
    );
  }
  return (
    <Button
      {...props}
      variant={material === "neutral" ? "accent" : material}
      className={cn(material === "neutral" && NEUTRAL, width)}
    >
      {children}
    </Button>
  );
}
