import { getStatusMeta } from "../utils/formatters.js";

export default function StatusBadge({ status, isActive = true, compact = false }) {
  const effectiveStatus = isActive ? status : "paused";
  const meta = getStatusMeta(effectiveStatus);

  return (
    <span className={`badge ${meta.badgeClass}`}>
      <span className={`dot ${meta.dotClass}`} />
      {compact && effectiveStatus === "up" ? "Up" : meta.label}
    </span>
  );
}
