const db = require("../db");

const PREF_KEY_REGEX = /^[a-zA-Z0-9_.-]{1,100}$/;
const MAX_PREFERENCES_PER_REQUEST = 30;
const MAX_VALUE_LENGTH = 2000;

const isPlainObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

// Get user preferences
const getPreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await db.query(
      "SELECT key, value FROM user_preferences WHERE user_id = $1",
      [userId]
    );
    const preferences = {};
    result.rows.forEach((row) => {
      preferences[row.key] = row.value;
    });
    res.json(preferences);
  } catch (err) {
    console.error("Error getting preferences:", err.message);
    res.status(500).json({ error: "Failed to get preferences" });
  }
};

// Update user preferences (bulk update)
const updatePreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    const preferences = req.body;

    if (!isPlainObject(preferences)) {
      return res.status(400).json({ error: "Preferences payload must be a JSON object" });
    }

    const entries = Object.entries(preferences);
    if (entries.length > MAX_PREFERENCES_PER_REQUEST) {
      return res.status(400).json({
        error: `Too many preference keys (maximum ${MAX_PREFERENCES_PER_REQUEST})`
      });
    }

    const validatedEntries = [];
    for (const [key, value] of entries) {
      if (!PREF_KEY_REGEX.test(key)) {
        return res.status(400).json({ error: `Invalid preference key: ${key}` });
      }

      const isPrimitive =
        typeof value === "string" ||
        typeof value === "boolean" ||
        (typeof value === "number" && Number.isFinite(value));

      if (!isPrimitive) {
        return res.status(400).json({
          error: `Invalid preference value for '${key}': must be string, number, or boolean`
        });
      }

      const serialized = String(value);
      if (serialized.length > MAX_VALUE_LENGTH) {
        return res.status(400).json({
          error: `Preference value for '${key}' exceeds maximum length of ${MAX_VALUE_LENGTH}`
        });
      }

      validatedEntries.push([key, serialized]);
    }

    for (const [key, value] of validatedEntries) {
      await db.query(
        `INSERT INTO user_preferences (user_id, key, value)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, key)
         DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
        [userId, key, value]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Error updating preferences:", err.message);
    res.status(500).json({ error: "Failed to update preferences" });
  }
};

module.exports = {
  getPreferences,
  updatePreferences
};
