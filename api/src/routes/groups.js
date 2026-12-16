const express = require("express");
const router = express.Router();
const groupController = require("../controllers/groups");
const { authenticate, adminOnly } = require("../middleware/auth");

router.get("/", authenticate, groupController.listGroups);
router.post("/", authenticate, adminOnly, groupController.createGroup);
router.put("/:id", authenticate, adminOnly, groupController.updateGroup);
router.delete("/:id", authenticate, adminOnly, groupController.deleteGroup);

module.exports = router;
