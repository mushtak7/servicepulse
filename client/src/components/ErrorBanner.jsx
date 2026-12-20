import { AlertCircle, RefreshCw } from "lucide-react";

export default function ErrorBanner({ message, onRetry }) {
  if (!message) return null;

  return (
    <div className="error-banner" role="alert">
      <div className="error-banner-left">
        <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong style={{ display: "block", fontSize: 13 }}>
            Unable to load data
          </strong>
          <span style={{ fontSize: 12.5, opacity: 0.9 }}>{message}</span>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onRetry}
        >
          <RefreshCw size={13} />
          Retry
        </button>
      )}
    </div>
  );
}
