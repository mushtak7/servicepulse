import { useEffect, useRef } from "react";

/**
 * Memory-safe polling hook that cancels pending requests on unmount,
 * avoids overlapping ticks, and pauses polling while the tab is hidden.
 */
export function usePolling(callback, intervalMs = 20000, enabled = true) {
  const savedCallback = useRef(callback);
  const inFlightRef = useRef(false);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || !intervalMs || intervalMs <= 0) {
      return undefined;
    }

    let isDisposed = false;
    let timerId = null;
    let activeController = null;

    const execute = async () => {
      if (isDisposed || inFlightRef.current) return;
      if (document.visibilityState === "hidden") return;

      inFlightRef.current = true;
      activeController = new AbortController();

      try {
        await savedCallback.current({ signal: activeController.signal });
      } catch (err) {
        if (err?.name !== "AbortError" && !isDisposed) {
          // Individual hooks handle their own error states
        }
      } finally {
        inFlightRef.current = false;
        activeController = null;
      }
    };

    timerId = setInterval(execute, intervalMs);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        execute();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isDisposed = true;
      if (timerId !== null) clearInterval(timerId);
      if (activeController) activeController.abort();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [intervalMs, enabled]);
}
