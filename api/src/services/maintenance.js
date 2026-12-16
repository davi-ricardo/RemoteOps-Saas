const db = require("../db");

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const INITIAL_DELAY_MS = 60 * 1000;

const parseRetentionDays = (envValue, defaultDays) => {
  const parsed = Number.parseInt(envValue, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : defaultDays;
};

const runCleanup = async () => {
  const eventRetentionDays = parseRetentionDays(process.env.EVENT_RETENTION_DAYS, 90);
  const hbbrRetentionDays = parseRetentionDays(process.env.HBBR_RETENTION_DAYS, 30);

  try {
    const eventsResult = await db.query(
      `
      DELETE FROM connection_events
      WHERE created_at < NOW() - ($1 * INTERVAL '1 day')
      `,
      [eventRetentionDays]
    );

    const hbbrResult = await db.query(
      `
      DELETE FROM hbbr_sessions
      WHERE ended_at IS NOT NULL
        AND ended_at < NOW() - ($1 * INTERVAL '1 day')
      `,
      [hbbrRetentionDays]
    );

    console.log(
      `[MAINTENANCE] Cleanup completed: removed ${eventsResult.rowCount} connection_events (>${eventRetentionDays}d) and ${hbbrResult.rowCount} hbbr_sessions (>${hbbrRetentionDays}d)`
    );
  } catch (err) {
    console.error("[MAINTENANCE] Error running cleanup:", err.message);
  }
};

const startMaintenance = () => {
  let intervalTimer = null;

  const initialTimer = setTimeout(() => {
    runCleanup();
    intervalTimer = setInterval(runCleanup, SIX_HOURS_MS);
    if (typeof intervalTimer.unref === "function") {
      intervalTimer.unref();
    }
  }, INITIAL_DELAY_MS);

  if (typeof initialTimer.unref === "function") {
    initialTimer.unref();
  }

  return () => {
    clearTimeout(initialTimer);
    if (intervalTimer) {
      clearInterval(intervalTimer);
    }
  };
};

module.exports = {
  runCleanup,
  startMaintenance
};
