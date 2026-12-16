const bcrypt = require("bcryptjs");
const db = require("../db");

const SALT_ROUNDS = 12;
const VALID_ROLES = new Set(["admin", "user"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_USER_FIELDS =
  "id, username, email, role, is_active, avatar_url, cargo, last_login, created_at";

const isValidEmail = (value) =>
  typeof value === "string" && EMAIL_REGEX.test(value.trim());

const isValidPassword = (value) =>
  typeof value === "string" && value.length >= 8;

const hasOtherActiveAdmin = async (excludeUserId) => {
  const result = await db.query(
    "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active = true AND id != $1",
    [excludeUserId]
  );
  return result.rows[0].count > 0;
};

exports.listUsers = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ${SAFE_USER_FIELDS} FROM users ORDER BY id ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("listUsers error:", err.message);
    res.status(500).json({ error: "Failed to list users" });
  }
};

exports.createUser = async (req, res) => {
  const { username, email, password, role } = req.body || {};

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Invalid email format" });
  }

  if (!isValidPassword(password)) {
    return res
      .status(400)
      .json({ error: "Password must be at least 8 characters long" });
  }

  const targetRole = role ?? "user";
  if (typeof targetRole !== "string" || !VALID_ROLES.has(targetRole)) {
    return res
      .status(400)
      .json({ error: "Role must be 'admin' or 'user'" });
  }

  const cleanUsername =
    typeof username === "string" && username.trim() ? username.trim() : null;

  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await db.query(
      `INSERT INTO users (username, email, password, role, is_active) VALUES ($1, $2, $3, $4, true) RETURNING ${SAFE_USER_FIELDS}`,
      [cleanUsername, email.trim(), passwordHash, targetRole]
    );
    res.status(201).json({ status: "ok", user: result.rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "Username or email already exists" });
    }
    console.error("createUser error:", err.message);
    res.status(500).json({ error: "Failed to create user" });
  }
};

exports.updateUser = async (req, res) => {
  const targetId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: "Invalid user ID" });
  }

  const { username, email, password, role } = req.body || {};

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Invalid email format" });
  }

  if (typeof role !== "string" || !VALID_ROLES.has(role)) {
    return res
      .status(400)
      .json({ error: "Role must be 'admin' or 'user'" });
  }

  const hasPasswordUpdate =
    password !== undefined && password !== null && password !== "";
  if (hasPasswordUpdate && !isValidPassword(password)) {
    return res
      .status(400)
      .json({ error: "Password must be at least 8 characters long" });
  }

  const cleanUsername =
    typeof username === "string" && username.trim() ? username.trim() : null;

  try {
    const existingResult = await db.query(
      "SELECT id, role, is_active FROM users WHERE id = $1",
      [targetId]
    );
    const existingUser = existingResult.rows[0];
    if (!existingUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (targetId === req.user.id && role !== "admin") {
      return res.status(400).json({ error: "Cannot demote yourself" });
    }

    if (
      existingUser.role === "admin" &&
      existingUser.is_active &&
      role !== "admin"
    ) {
      const otherAdminExists = await hasOtherActiveAdmin(targetId);
      if (!otherAdminExists) {
        return res
          .status(400)
          .json({ error: "Cannot demote the last active admin" });
      }
    }

    let result;
    if (hasPasswordUpdate) {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      result = await db.query(
        `UPDATE users SET username = $1, email = $2, password = $3, role = $4 WHERE id = $5 RETURNING ${SAFE_USER_FIELDS}`,
        [cleanUsername, email.trim(), passwordHash, role, targetId]
      );
    } else {
      result = await db.query(
        `UPDATE users SET username = $1, email = $2, role = $3 WHERE id = $4 RETURNING ${SAFE_USER_FIELDS}`,
        [cleanUsername, email.trim(), role, targetId]
      );
    }
    res.json({ status: "ok", user: result.rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "Username or email already exists" });
    }
    console.error("updateUser error:", err.message);
    res.status(500).json({ error: "Failed to update user" });
  }
};

exports.toggleUserStatus = async (req, res) => {
  const targetId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: "Invalid user ID" });
  }

  if (targetId === req.user.id) {
    return res
      .status(400)
      .json({ error: "Cannot change your own active status" });
  }

  try {
    const existingResult = await db.query(
      "SELECT id, role, is_active FROM users WHERE id = $1",
      [targetId]
    );
    const existingUser = existingResult.rows[0];
    if (!existingUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (existingUser.is_active && existingUser.role === "admin") {
      const otherAdminExists = await hasOtherActiveAdmin(targetId);
      if (!otherAdminExists) {
        return res
          .status(400)
          .json({ error: "Cannot disable the last active admin" });
      }
    }

    const result = await db.query(
      "UPDATE users SET is_active = NOT is_active WHERE id = $1 RETURNING is_active",
      [targetId]
    );
    res.json({ status: "ok", is_active: result.rows[0].is_active });
  } catch (err) {
    console.error("toggleUserStatus error:", err.message);
    res.status(500).json({ error: "Failed to toggle user status" });
  }
};

// Get current user profile
exports.getMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await db.query(
      `SELECT ${SAFE_USER_FIELDS} FROM users WHERE id = $1`,
      [userId]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error("getMe error:", err.message);
    res.status(500).json({ error: "Failed to get user profile" });
  }
};

// Update current user profile
exports.updateMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const { avatar_url, cargo, username, email } = req.body || {};

    if (email !== undefined && !isValidEmail(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    const cleanEmail = email !== undefined ? email.trim() : null;
    const cleanUsername =
      username !== undefined
        ? typeof username === "string" && username.trim()
          ? username.trim()
          : null
        : undefined;

    await db.query(
      "UPDATE users SET avatar_url = COALESCE($1, avatar_url), cargo = COALESCE($2, cargo), username = COALESCE($3, username), email = COALESCE($4, email) WHERE id = $5",
      [
        avatar_url ?? null,
        cargo ?? null,
        cleanUsername === undefined ? null : cleanUsername,
        cleanEmail,
        userId
      ]
    );

    const result = await db.query(
      `SELECT ${SAFE_USER_FIELDS} FROM users WHERE id = $1`,
      [userId]
    );

    res.json({ status: "ok", user: result.rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "Username or email already exists" });
    }
    console.error("updateMe error:", err.message);
    res.status(500).json({ error: "Failed to update user profile" });
  }
};

// Update current user password
exports.updateMyPassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== "string" || !currentPassword) {
      return res.status(400).json({ error: "Current password is required" });
    }

    if (!isValidPassword(newPassword)) {
      return res
        .status(400)
        .json({ error: "New password must be at least 8 characters long" });
    }

    // Verify current password
    const userResult = await db.query(
      "SELECT password FROM users WHERE id = $1",
      [userId]
    );
    const user = userResult.rows[0];

    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    // Update password
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await db.query("UPDATE users SET password = $1 WHERE id = $2", [
      passwordHash,
      userId
    ]);

    res.json({ status: "ok" });
  } catch (err) {
    console.error("updateMyPassword error:", err.message);
    res.status(500).json({ error: "Failed to update password" });
  }
};
