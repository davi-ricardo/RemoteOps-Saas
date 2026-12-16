const express = require("express");
const router = express.Router();
const rustdeskController = require("../controllers/rustdesk");
const { authenticate, adminOnly, ingestAuth } = require("../middleware/auth");

// Rotas do painel web (autenticadas)
router.get("/server-info", authenticate, rustdeskController.getServerInfo);
router.put("/server-info", authenticate, adminOnly, rustdeskController.updateServerInfo);
router.get("/today-connections", authenticate, rustdeskController.getTodayConnections);
router.get("/devices", authenticate, rustdeskController.getDevices);
router.post("/alias", authenticate, rustdeskController.saveAlias);
router.get("/ab", authenticate, rustdeskController.getAb);
router.get("/reports", authenticate, rustdeskController.getReports);
router.put("/reports/:id/category", authenticate, rustdeskController.updateLogCategory);
router.get("/reports/export/xls", authenticate, rustdeskController.exportXLS);

// Rotas de ingestão/auditoria do servidor/coletor RustDesk (autenticadas via segredo compartilhado)
router.post("/ingest/hbbr", ingestAuth, rustdeskController.ingestHbbrLogs);
router.post("/audit/conn", ingestAuth, rustdeskController.logConnection);
router.post("/audit/log", ingestAuth, rustdeskController.logConnection);
router.post("/audit", ingestAuth, rustdeskController.logConnection);
router.post("/log", ingestAuth, rustdeskController.logConnection);
router.post("/connection", ingestAuth, rustdeskController.logConnection);
router.post("/connection/log", ingestAuth, rustdeskController.logConnection);
router.post("/connect", ingestAuth, rustdeskController.logConnection);
router.post("/conn", ingestAuth, rustdeskController.logConnection);
router.post("/conn/log", ingestAuth, rustdeskController.logConnection);
router.post("/session", ingestAuth, rustdeskController.logConnection);
router.post("/session/log", ingestAuth, rustdeskController.logConnection);
router.post("/session/start", ingestAuth, rustdeskController.logConnection);
router.post("/session/end", ingestAuth, rustdeskController.logConnection);
router.post("/conn/start", ingestAuth, rustdeskController.logConnection);
router.post("/conn/end", ingestAuth, rustdeskController.logConnection);

// Endpoints de telemetria do RustDesk OSS Client (validados/sanitizados no controller)
router.post("/heartbeat", rustdeskController.heartbeat);
router.post("/sysinfo", rustdeskController.sysinfo);
router.post("/info", rustdeskController.sysinfo);

module.exports = router;
