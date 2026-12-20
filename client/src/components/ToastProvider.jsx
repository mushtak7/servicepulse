import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

const ToastContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const ICON_COLORS = {
  success: "var(--status-up)",
  error: "var(--status-down)",
  warning: "var(--status-degraded)",
  info: "var(--accent)",
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ type = "info", title, message = "", durationMs = 4500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => dismiss(id), durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      toast: pushToast,
      success: (title, message) => pushToast({ type: "success", title, message }),
      error: (title, message) =>
        pushToast({ type: "error", title, message, durationMs: 6000 }),
      warning: (title, message) => pushToast({ type: "warning", title, message }),
      info: (title, message) => pushToast({ type: "info", title, message }),
      dismiss,
    }),
    [pushToast, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-container" role="region" aria-label="Notifications">
        {toasts.map((item) => {
          const Icon = ICONS[item.type] || Info;
          return (
            <div key={item.id} className={`toast ${item.type}`} role="status">
              <Icon
                size={18}
                style={{ color: ICON_COLORS[item.type], flexShrink: 0, marginTop: 1 }}
              />
              <div className="toast-content">
                <div className="toast-title">{item.title}</div>
                {item.message && <div className="toast-message">{item.message}</div>}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
