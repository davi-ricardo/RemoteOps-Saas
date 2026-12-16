const db = require("../db");

const parsePositiveId = (rawId) => {
  const parsed = Number.parseInt(rawId, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

exports.listGroups = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT g.*, COUNT(ab.id) as device_count 
      FROM groups g 
      LEFT JOIN address_book ab ON g.id = ab.group_id 
      GROUP BY g.id 
      ORDER BY g.name ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("listGroups error:", err.message);
    res.status(500).json({ error: "Failed to list groups" });
  }
};

exports.createGroup = async (req, res) => {
  const { name, description } = req.body || {};

  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: "Group name must be between 1 and 100 characters" });
  }

  if (description !== undefined && description !== null && typeof description !== "string") {
    return res.status(400).json({ error: "Description must be a string" });
  }

  const cleanDescription =
    typeof description === "string" && description.trim() ? description.trim() : null;

  try {
    const result = await db.query(
      "INSERT INTO groups (name, description) VALUES ($1, $2) RETURNING *",
      [name.trim(), cleanDescription]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Group name already exists" });
    }
    console.error("createGroup error:", err.message);
    res.status(500).json({ error: "Failed to create group" });
  }
};

exports.updateGroup = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid group ID" });
  }

  const { name, description } = req.body || {};

  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: "Group name must be between 1 and 100 characters" });
  }

  if (description !== undefined && description !== null && typeof description !== "string") {
    return res.status(400).json({ error: "Description must be a string" });
  }

  const cleanDescription =
    typeof description === "string" && description.trim() ? description.trim() : null;

  try {
    const result = await db.query(
      "UPDATE groups SET name = $1, description = $2 WHERE id = $3 RETURNING *",
      [name.trim(), cleanDescription, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Group not found" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Group name already exists" });
    }
    console.error("updateGroup error:", err.message);
    res.status(500).json({ error: "Failed to update group" });
  }
};

exports.deleteGroup = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid group ID" });
  }

  try {
    const result = await db.query("DELETE FROM groups WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Group not found" });
    }
    res.json({ status: "ok" });
  } catch (err) {
    console.error("deleteGroup error:", err.message);
    res.status(500).json({ error: "Failed to delete group" });
  }
};
