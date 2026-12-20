import { env } from "../config/env.js";
import { Service } from "../models/Service.js";
import { runCheck } from "../services/monitorService.js";

let timerId = null;
let isTickRunning = false;
let lastTickAt = null;
let lastTickChecked = 0;

async function runWithConcurrency(items, concurrency, worker) {
  const queue = [...items];
  const workers = Array.from(
    { length: Math.min(concurrency, queue.length) },
    async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) break;
        await worker(item);
      }
    }
  );
  await Promise.allSettled(workers);
}

export async function tick() {
  if (isTickRunning) {
    return { skipped: true, checked: 0 };
  }

  isTickRunning = true;
  const now = new Date();
  let checkedCount = 0;

  try {
    const dueServices = await Service.find({
      isActive: true,
      nextCheckAt: { $lte: now },
    })
      .sort({ nextCheckAt: 1 })
      .limit(50)
      .lean();

    if (dueServices.length > 0) {
      // Reserve nextCheckAt ahead of checks to prevent duplicate runs on slow targets
      await Service.bulkWrite(
        dueServices.map((service) => ({
          updateOne: {
            filter: { _id: service._id },
            update: {
              $set: {
                nextCheckAt: new Date(now.getTime() + service.intervalSec * 1000),
              },
            },
          },
        }))
      );

      await runWithConcurrency(
        dueServices,
        env.POLLER_CONCURRENCY,
        async (service) => {
          try {
            await runCheck(service, { now });
            checkedCount += 1;
          } catch (err) {
            if (env.NODE_ENV !== "test") {
              console.error(
                `[poller] Check failed for service "${service.name}" (${service._id}):`,
                err.message
              );
            }
          }
        }
      );
    }

    lastTickAt = now;
    lastTickChecked = checkedCount;
    return { skipped: false, checked: checkedCount };
  } catch (err) {
    if (env.NODE_ENV !== "test") {
      console.error("[poller] Tick error:", err.message);
    }
    return { skipped: false, checked: checkedCount, error: err.message };
  } finally {
    isTickRunning = false;
  }
}

export function startPoller() {
  if (!env.POLLER_ENABLED || timerId !== null) {
    return false;
  }

  // Kick off an immediate non-blocking tick after startup
  setTimeout(() => {
    tick();
  }, 1500).unref();

  timerId = setInterval(() => {
    tick();
  }, env.POLLER_INTERVAL_MS);

  timerId.unref();

  if (env.NODE_ENV !== "test") {
    console.info(
      `[poller] Started background poller (interval=${env.POLLER_INTERVAL_MS}ms, concurrency=${env.POLLER_CONCURRENCY})`
    );
  }
  return true;
}

export function stopPoller() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
    if (env.NODE_ENV !== "test") {
      console.info("[poller] Stopped background poller");
    }
  }
}

export function getPollerStatus() {
  return {
    enabled: env.POLLER_ENABLED,
    running: timerId !== null,
    intervalMs: env.POLLER_INTERVAL_MS,
    isTickInProgress: isTickRunning,
    lastTickAt: lastTickAt ? lastTickAt.toISOString() : null,
    lastTickChecked,
  };
}
