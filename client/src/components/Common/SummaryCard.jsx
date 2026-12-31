import './SummaryCard.css';

export default function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'neutral',
}) {
  return (
    <div className={`summary-card summary-card-${tone}`}>
      <div className="summary-card-top">
        <span className="summary-card-title">{title}</span>
        {Icon && (
          <span className={`summary-card-icon tone-${tone}`}>
            <Icon size={18} />
          </span>
        )}
      </div>
      <div className="summary-card-value">{value}</div>
      {subtitle && <div className="summary-card-subtitle">{subtitle}</div>}
    </div>
  );
}
