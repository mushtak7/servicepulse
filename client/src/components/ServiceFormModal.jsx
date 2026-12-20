import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { parseTagsInput } from "../utils/formatters.js";

const DEFAULT_FORM = {
  name: "",
  url: "",
  method: "GET",
  expectedStatus: 200,
  intervalSec: 60,
  timeoutMs: 5000,
  failureThreshold: 2,
  tagsInput: "",
  isActive: true,
};

export default function ServiceFormModal({
  open,
  initialService = null,
  submitting = false,
  onSubmit,
  onClose,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");

  const isEditing = Boolean(initialService);

  useEffect(() => {
    if (!open) return;

    if (initialService) {
      setForm({
        name: initialService.name || "",
        url: initialService.url || "",
        method: initialService.method || "GET",
        expectedStatus: initialService.expectedStatus ?? 200,
        intervalSec: initialService.intervalSec ?? 60,
        timeoutMs: initialService.timeoutMs ?? 5000,
        failureThreshold: initialService.failureThreshold ?? 2,
        tagsInput: (initialService.tags || []).join(", "),
        isActive: initialService.isActive ?? true,
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setFieldErrors({});
    setFormError("");
  }, [open, initialService]);

  if (!open) return null;

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (formError) setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError("");

    const payload = {
      name: form.name.trim(),
      url: form.url.trim(),
      method: form.method,
      expectedStatus: Number(form.expectedStatus),
      intervalSec: Number(form.intervalSec),
      timeoutMs: Number(form.timeoutMs),
      failureThreshold: Number(form.failureThreshold),
      tags: parseTagsInput(form.tagsInput),
      isActive: Boolean(form.isActive),
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      const nextErrors = {};
      if (Array.isArray(err?.details)) {
        err.details.forEach((detail) => {
          if (detail.field) nextErrors[detail.field] = detail.message;
        });
      }
      setFieldErrors(nextErrors);
      setFormError(err?.message || "Could not save service");
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal">
        <div className="modal-header">
          <h2 id="service-form-title">
            {isEditing ? "Edit Service" : "Register Monitored Service"}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {formError && Object.keys(fieldErrors).length === 0 && (
              <div className="error-banner" role="alert">
                <span style={{ fontSize: 13 }}>{formError}</span>
              </div>
            )}

            <div className="field">
              <label htmlFor="svc-name">Service Name *</label>
              <input
                id="svc-name"
                type="text"
                className={`input ${fieldErrors.name ? "has-error" : ""}`}
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g., Auth Gateway API"
                required
                minLength={2}
                maxLength={80}
              />
              {fieldErrors.name && (
                <span className="field-error">{fieldErrors.name}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="svc-url">Endpoint URL *</label>
              <input
                id="svc-url"
                type="url"
                className={`input mono ${fieldErrors.url ? "has-error" : ""}`}
                value={form.url}
                onChange={(e) => setField("url", e.target.value)}
                placeholder="https://api.example.com/health"
                required
              />
              <span
                className="field-hint"
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <ShieldCheck size={12} style={{ color: "var(--status-up)" }} />
                SSRF-protected: public http:// and https:// endpoints only
              </span>
              {fieldErrors.url && (
                <span className="field-error">{fieldErrors.url}</span>
              )}
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="svc-method">HTTP Method</label>
                <select
                  id="svc-method"
                  className="select"
                  value={form.method}
                  onChange={(e) => setField("method", e.target.value)}
                >
                  <option value="GET">GET</option>
                  <option value="HEAD">HEAD</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="svc-status">Expected Status Code</label>
                <input
                  id="svc-status"
                  type="number"
                  className={`input mono ${fieldErrors.expectedStatus ? "has-error" : ""}`}
                  value={form.expectedStatus}
                  onChange={(e) => setField("expectedStatus", e.target.value)}
                  min={100}
                  max={599}
                />
                {fieldErrors.expectedStatus && (
                  <span className="field-error">{fieldErrors.expectedStatus}</span>
                )}
              </div>
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label htmlFor="svc-interval">Interval (sec)</label>
                <input
                  id="svc-interval"
                  type="number"
                  className={`input mono ${fieldErrors.intervalSec ? "has-error" : ""}`}
                  value={form.intervalSec}
                  onChange={(e) => setField("intervalSec", e.target.value)}
                  min={30}
                  max={3600}
                />
                {fieldErrors.intervalSec && (
                  <span className="field-error">{fieldErrors.intervalSec}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="svc-timeout">Timeout (ms)</label>
                <input
                  id="svc-timeout"
                  type="number"
                  className={`input mono ${fieldErrors.timeoutMs ? "has-error" : ""}`}
                  value={form.timeoutMs}
                  onChange={(e) => setField("timeoutMs", e.target.value)}
                  min={1000}
                  max={15000}
                  step={500}
                />
                {fieldErrors.timeoutMs && (
                  <span className="field-error">{fieldErrors.timeoutMs}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="svc-threshold">Failure Threshold</label>
                <input
                  id="svc-threshold"
                  type="number"
                  className={`input mono ${fieldErrors.failureThreshold ? "has-error" : ""}`}
                  value={form.failureThreshold}
                  onChange={(e) => setField("failureThreshold", e.target.value)}
                  min={1}
                  max={5}
                />
                {fieldErrors.failureThreshold && (
                  <span className="field-error">{fieldErrors.failureThreshold}</span>
                )}
              </div>
            </div>

            <div className="field">
              <label htmlFor="svc-tags">Tags (comma-separated)</label>
              <input
                id="svc-tags"
                type="text"
                className={`input ${fieldErrors.tags ? "has-error" : ""}`}
                value={form.tagsInput}
                onChange={(e) => setField("tagsInput", e.target.value)}
                placeholder="prod, payments, eu-west"
              />
              {fieldErrors.tags && (
                <span className="field-error">{fieldErrors.tags}</span>
              )}
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setField("isActive", e.target.checked)}
              />
              <span>Enable active background health polling</span>
            </label>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Service"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
