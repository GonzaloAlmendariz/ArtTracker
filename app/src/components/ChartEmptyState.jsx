import './chart-empty-state.css';

export default function ChartEmptyState({
  Icon,
  eyebrow = 'Sin datos',
  title,
  description,
  live = false,
}) {
  return (
    <div
      className="chart-empty-state"
      role={live ? 'status' : undefined}
      aria-live={live ? 'polite' : undefined}
    >
      {Icon && <span className="chart-empty-state-icon" aria-hidden="true"><Icon /></span>}
      <div>
        <span className="micro-label">{eyebrow}</span>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
    </div>
  );
}
