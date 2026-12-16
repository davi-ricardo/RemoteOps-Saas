const db = require("../db");

const parsePositiveId = (rawId) => {
  const parsed = Number.parseInt(rawId, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

exports.listCategories = async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM service_categories ORDER BY name ASC");
    res.json(result.rows);
  } catch (err) {
    console.error("listCategories error:", err.message);
    res.status(500).json({ error: "Failed to list categories" });
  }
};

exports.createCategory = async (req, res) => {
  const { name, description } = req.body || {};

  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: "Category name must be between 1 and 100 characters" });
  }

  if (description !== undefined && description !== null && typeof description !== "string") {
    return res.status(400).json({ error: "Description must be a string" });
  }

  const cleanDescription =
    typeof description === "string" && description.trim() ? description.trim() : null;

  try {
    await db.query(
      "INSERT INTO service_categories (name, description) VALUES ($1, $2)",
      [name.trim(), cleanDescription]
    );
    res.status(201).json({ status: "ok" });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Category name already exists" });
    }
    console.error("createCategory error:", err.message);
    res.status(500).json({ error: "Failed to create category" });
  }
};

exports.updateCategory = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid category ID" });
  }

  const { name, description } = req.body || {};

  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: "Category name must be between 1 and 100 characters" });
  }

  if (description !== undefined && description !== null && typeof description !== "string") {
    return res.status(400).json({ error: "Description must be a string" });
  }

  const cleanDescription =
    typeof description === "string" && description.trim() ? description.trim() : null;

  try {
    const result = await db.query(
      "UPDATE service_categories SET name = $1, description = $2 WHERE id = $3",
      [name.trim(), cleanDescription, id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Category not found" });
    }
    res.json({ status: "ok" });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Category name already exists" });
    }
    console.error("updateCategory error:", err.message);
    res.status(500).json({ error: "Failed to update category" });
  }
};

exports.deleteCategory = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid category ID" });
  }

  try {
    const result = await db.query("DELETE FROM service_categories WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Category not found" });
    }
    res.json({ status: "ok" });
  } catch (err) {
    console.error("deleteCategory error:", err.message);
    res.status(500).json({ error: "Failed to delete category" });
  }
};
