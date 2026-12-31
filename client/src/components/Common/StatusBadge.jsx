import './StatusBadge.css';

export default function StatusBadge({ status }) {
  const normalized = String(status || 'completed').toLowerCase();
  return <span className={`status-badge status-${normalized}`}>{normalized}</span>;
}
