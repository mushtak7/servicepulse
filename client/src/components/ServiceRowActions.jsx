import { Link } from "react-router-dom";
import {
  ExternalLink,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";

export default function ServiceRowActions({
  service,
  checking = false,
  toggling = false,
  onCheck,
  onToggleActive,
  onEdit,
  onDelete,
}) {
  return (
    <div className="row-actions">
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={() => onCheck(service)}
        disabled={checking}
        title="Run manual health check"
        aria-label={`Check ${service.name} now`}
      >
        <RefreshCw size={14} className={checking ? "spin" : ""} />
      </button>

      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={() => onToggleActive(service)}
        disabled={toggling}
        title={service.isActive ? "Pause monitoring" : "Resume monitoring"}
        aria-label={`${service.isActive ? "Pause" : "Resume"} ${service.name}`}
      >
        {service.isActive ? <Pause size={14} /> : <Play size={14} />}
      </button>

      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={() => onEdit(service)}
        title="Edit service"
        aria-label={`Edit ${service.name}`}
      >
        <Pencil size={14} />
      </button>

      <Link
        to={`/services/${service._id}`}
        className="btn btn-ghost btn-icon"
        title="View telemetry details"
        aria-label={`View ${service.name} details`}
      >
        <ExternalLink size={14} />
      </Link>

      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={() => onDelete(service)}
        title="Delete service"
        aria-label={`Delete ${service.name}`}
        style={{ color: "#fda4af" }}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}
