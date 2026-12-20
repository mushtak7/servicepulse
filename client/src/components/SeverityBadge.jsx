import { getIncidentStatusMeta, getSeverityMeta } from "../utils/formatters.js";

export default function SeverityBadge({ severity, status }) {
  return (
    <>
      {status && (() => {
        const meta = getIncidentStatusMeta(status);
        return (
          <span className={`badge ${meta.badgeClass}`}>
            <span className={`dot ${meta.dotClass}`} />
            {meta.label}
          </span>
        );
      })()}
      {severity && (() => {
        const meta = getSeverityMeta(severity);
        return <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>;
      })()}
    </>
  );
}
