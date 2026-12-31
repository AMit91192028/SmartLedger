import './LoadingSpinner.css';

export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="loading-wrapper">
      <div className="spinner" />
      {label && <span className="loading-label">{label}</span>}
    </div>
  );
}
