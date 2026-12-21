import { GlassButton } from "./glass-button";

export interface MetricCardAction {
  href: string;
  label: string;
}

export interface MetricCardProps {
  href: string;
  label: string;
  /** The metric; zero shows as "0". */
  value: number;
  /** Optional liquid glass action shown inside the card, a sibling of the metric link. */
  action?: MetricCardAction;
}

/**
 * A dashboard box. The label and count are one link (accessible name: label then count, DESIGN.md).
 * An optional action is a glass Button beside that link, never inside it, so no interactive
 * element nests in another.
 */
export function MetricCard({ href, label, value, action }: Readonly<MetricCardProps>) {
  return (
    <div className="ib-card ib-metric-card">
      <a href={href} className="ib-metric-card__link">
        <span className="ib-metric-card__label">{label}</span>{" "}
        <span className="ib-metric-card__value">{value}</span>
      </a>
      {action ? (
        <GlassButton href={action.href}>{action.label}</GlassButton>
      ) : null}
    </div>
  );
}
