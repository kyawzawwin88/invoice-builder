export interface MetricCardProps {
  href: string;
  label: string;
  /** The metric; zero shows as "0". */
  value: number;
}

/** A dashboard box that is one link: its accessible name is the label followed by the count (DESIGN.md). */
export function MetricCard({ href, label, value }: Readonly<MetricCardProps>) {
  return (
    <a href={href} className="ib-metric-card">
      <span className="ib-metric-card__label">{label}</span>{" "}
      <span className="ib-metric-card__value">{value}</span>
    </a>
  );
}
