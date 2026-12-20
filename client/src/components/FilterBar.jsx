import { RefreshCw, Search, X } from "lucide-react";

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "up", label: "Up" },
  { value: "degraded", label: "Degraded" },
  { value: "down", label: "Down" },
  { value: "pending", label: "Pending" },
];

export default function FilterBar({
  search,
  status,
  tag,
  availableTags = [],
  refreshing = false,
  onSearchChange,
  onStatusChange,
  onTagChange,
  onRefresh,
}) {
  return (
    <div className="filter-bar">
      <div className="filter-group">
        <div className="search-box">
          <Search size={15} />
          <input
            type="text"
            className="input"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, URL, or tag..."
            aria-label="Search services"
          />
          {search && (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              style={{
                position: "absolute",
                right: 4,
                top: "50%",
                transform: "translateY(-50%)",
                width: 26,
                height: 26,
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="segmented" role="group" aria-label="Filter by status">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value || "all"}
              type="button"
              className={`segmented-btn ${status === option.value ? "active" : ""}`}
              onClick={() => onStatusChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {availableTags.length > 0 && (
          <select
            className="select select-compact"
            value={tag}
            onChange={(e) => onTagChange(e.target.value)}
            aria-label="Filter by tag"
          >
            <option value="">All tags</option>
            {availableTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
        )}
      </div>

      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={onRefresh}
        disabled={refreshing}
      >
        <RefreshCw size={14} className={refreshing ? "spin" : ""} />
        Refresh
      </button>
    </div>
  );
}
