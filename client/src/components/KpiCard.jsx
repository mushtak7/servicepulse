export default function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = "default",
}) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <span className={`kpi-icon tone-${tone}`}>
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      {subtext && <div className="kpi-sub">{subtext}</div>}
    </div>
  );
}
