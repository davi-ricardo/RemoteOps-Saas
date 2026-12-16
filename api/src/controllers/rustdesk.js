const fs = require("fs");
const ExcelJS = require("exceljs");
const db = require("../db");
const {
  heartbeatSchema,
  sysinfoSchema,
  connectionEventSchema,
  hbbrIngestSchema
} = require("../validators/rustdeskSchemas");

const DEVICE_ID_REGEX = /^[a-zA-Z0-9._-]{1,50}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const sanitizeString = (value, maxLength) => {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLength);
};

const isValidDeviceId = (value) =>
  typeof value === "string" && DEVICE_ID_REGEX.test(value.trim());

const sanitizeExcelCell = (value) => {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
};

exports.getServerInfo = async (req, res) => {
  try {
    const publicKeyPath = "/root/id_ed25519.pub";
    let filePublicKey = "";

    if (fs.existsSync(publicKeyPath)) {
      filePublicKey = fs.readFileSync(publicKeyPath, "utf8").trim();
    }

    const dbSettings = await db.query(`
      SELECT key, value FROM app_settings
      WHERE key IN ('id_server', 'relay_server', 'rustdesk_key')
    `);

    const settings = {};
    dbSettings.rows.forEach((row) => {
      settings[row.key] = row.value;
    });

    const serverHost = process.env.RUSTDESK_SERVER_HOST || "";
    const envPublicKey = process.env.RUSTDESK_PUBLIC_KEY || "";

    res.json({
      idServer: settings.id_server || serverHost,
      relayServer: settings.relay_server || serverHost,
      key: settings.rustdesk_key || filePublicKey || envPublicKey
    });
  } catch (err) {
    console.error("Error reading server info:", err.message);
    res.status(500).json({ error: "Failed to get server info" });
  }
};

exports.getTodayConnections = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT COUNT(*)::int AS count
      FROM connection_logs
      WHERE (timestamp AT TIME ZONE 'America/Cuiaba')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Cuiaba')::date
        AND action IN ('start', 'open')
    `);
    res.json({ count: result.rows[0].count });
  } catch (err) {
    console.error("Error fetching today connections:", err.message);
    res.status(500).json({ error: "Failed to fetch today connections" });
  }
};

exports.heartbeat = async (req, res) => {
  const parsed = heartbeatSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid heartbeat payload",
      details: parsed.error.flatten().fieldErrors
    });
  }

  const { device_id: deviceId, uuid, username, hostname, os } = parsed.data;
  const ip = sanitizeString(req.ip || req.socket?.remoteAddress || "", 45);

  try {
    await db.query(
      `
      INSERT INTO devices (device_id, uuid, username, hostname, ip_address, os, last_seen)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (device_id) DO UPDATE SET
        uuid = COALESCE(EXCLUDED.uuid, devices.uuid),
        username = COALESCE(EXCLUDED.username, devices.username),
        hostname = COALESCE(EXCLUDED.hostname, devices.hostname),
        ip_address = COALESCE(EXCLUDED.ip_address, devices.ip_address),
        os = COALESCE(EXCLUDED.os, devices.os),
        last_seen = CURRENT_TIMESTAMP
      `,
      [deviceId, uuid, username, hostname, ip, os]
    );

    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error processing heartbeat:", err.message);
    res.status(500).json({ error: "Failed to process heartbeat" });
  }
};

exports.sysinfo = async (req, res) => {
  const parsed = sysinfoSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid sysinfo payload",
      details: parsed.error.flatten().fieldErrors
    });
  }

  const { device_id: deviceId, uuid, username, hostname, os } = parsed.data;
  if (!deviceId) {
    return res.json({ status: "ok" });
  }

  const ip = sanitizeString(req.ip || req.socket?.remoteAddress || "", 45);

  try {
    await db.query(
      `
      INSERT INTO devices (device_id, uuid, username, hostname, ip_address, os, last_seen)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (device_id) DO UPDATE SET
        uuid = COALESCE(EXCLUDED.uuid, devices.uuid),
        username = COALESCE(EXCLUDED.username, devices.username),
        hostname = COALESCE(EXCLUDED.hostname, devices.hostname),
        ip_address = COALESCE(EXCLUDED.ip_address, devices.ip_address),
        os = COALESCE(EXCLUDED.os, devices.os),
        last_seen = CURRENT_TIMESTAMP
      `,
      [deviceId, uuid, username, hostname, ip, os]
    );

    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error processing sysinfo:", err.message);
    res.status(500).json({ error: "Failed to process sysinfo" });
  }
};

exports.getDevices = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT d.*, ab.alias, ab.tags, ab.group_id, g.name as group_name,
      CASE WHEN d.last_seen > NOW() - INTERVAL '5 minutes' THEN true ELSE false END as is_online
      FROM devices d
      LEFT JOIN address_book ab ON d.device_id = ab.device_id
      LEFT JOIN groups g ON ab.group_id = g.id
      ORDER BY d.last_seen DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching devices:", err.message);
    res.status(500).json({ error: "Failed to fetch devices" });
  }
};

// Address Book - Salvar ou atualizar apelido e grupo
exports.saveAlias = async (req, res) => {
  const { device_id, alias, tags, group_id } = req.body || {};
  if (!isValidDeviceId(device_id)) {
    return res.status(400).json({ error: "Invalid or missing device_id" });
  }

  let parsedGroupId = null;
  if (group_id !== undefined && group_id !== null && group_id !== "") {
    parsedGroupId = Number.parseInt(group_id, 10);
    if (!Number.isInteger(parsedGroupId) || parsedGroupId <= 0) {
      return res.status(400).json({ error: "Invalid group_id" });
    }
  }

  const cleanAlias = sanitizeString(alias, 100);
  const cleanTags = sanitizeString(tags, 255);

  try {
    await db.query(
      `
      INSERT INTO address_book (device_id, alias, tags, group_id)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (device_id) DO UPDATE SET
        alias = EXCLUDED.alias,
        tags = EXCLUDED.tags,
        group_id = EXCLUDED.group_id
      `,
      [device_id.trim(), cleanAlias, cleanTags, parsedGroupId]
    );
    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error saving alias:", err.message);
    res.status(500).json({ error: "Failed to save alias" });
  }
};

// Connection Logs - Registra evento bruto em connection_events e consolida sessão em connection_logs
exports.logConnection = async (req, res) => {
  const parsed = connectionEventSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid connection event payload",
      details: parsed.error.flatten().fieldErrors
    });
  }

  const {
    from_device_id: finalFrom,
    to_device_id: finalTo,
    action: finalAction,
    is_preliminary_new: isPreliminaryNew,
    conn_id: connId,
    session_id: sessionId,
    duration: finalDuration,
    source
  } = parsed.data;

  const rawSource = source || sanitizeString(req.path, 50) || "unknown";

  try {
    // 1. Preserva o histórico completo de eventos brutos
    await db.query(
      `
      INSERT INTO connection_events (conn_id, session_id, from_device_id, to_device_id, action, raw_source)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [connId, sessionId, finalFrom, finalTo, finalAction, rawSource]
    );

    // Eventos preliminares 'new' sem peer ficam apenas em connection_events
    if (isPreliminaryNew) {
      return res.json({ status: "ok" });
    }

    // 2. Localiza sessão ABERTA (action = 'start') correspondente em connection_logs
    let openSession = null;
    if (connId) {
      const resultConn = await db.query(
        `
        SELECT id, timestamp FROM connection_logs
        WHERE conn_id = $1 AND action = 'start'
        ORDER BY id DESC
        LIMIT 1
        `,
        [connId]
      );
      if (resultConn.rows.length > 0) {
        openSession = resultConn.rows[0];
      }
    }
    if (!openSession && sessionId) {
      const resultSession = await db.query(
        `
        SELECT id, timestamp FROM connection_logs
        WHERE session_id = $1 AND action = 'start'
        ORDER BY id DESC
        LIMIT 1
        `,
        [sessionId]
      );
      if (resultSession.rows.length > 0) {
        openSession = resultSession.rows[0];
      }
    }

    if (finalAction === "start") {
      // Insere nova sessão apenas se não houver sessão aberta com o mesmo conn_id/session_id
      if (!openSession) {
        await db.query(
          `
          INSERT INTO connection_logs (from_device_id, to_device_id, action, conn_id, session_id)
          VALUES ($1, $2, 'start', $3, $4)
          `,
          [finalFrom, finalTo, connId, sessionId]
        );
      }
    } else if (finalAction === "end") {
      if (openSession) {
        if (finalDuration !== null && finalDuration !== undefined) {
          await db.query(
            `
            UPDATE connection_logs
            SET action = 'end', duration = $1
            WHERE id = $2
            `,
            [finalDuration, openSession.id]
          );
        } else {
          await db.query(
            `
            UPDATE connection_logs
            SET action = 'end',
                duration = GREATEST(0, EXTRACT(EPOCH FROM (NOW() - timestamp))::int)
            WHERE id = $1
            `,
            [openSession.id]
          );
        }
      } else {
        await db.query(
          `
          INSERT INTO connection_logs (from_device_id, to_device_id, action, duration, conn_id, session_id)
          VALUES ($1, $2, 'end', $3, $4, $5)
          `,
          [finalFrom, finalTo, finalDuration ?? 0, connId, sessionId]
        );
      }
    }

    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error saving connection log:", err.message);
    res.status(500).json({ error: "Failed to log connection" });
  }
};

// Relatórios de Conexões - Listar com paginação e filtros opcionais
exports.getReports = async (req, res) => {
  try {
    const {
      page = "1",
      limit = "50",
      startDate,
      endDate,
      categoryId,
      search
    } = req.query;

    const parsedPage = Number.parseInt(page, 10);
    const parsedLimit = Number.parseInt(limit, 10);

    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      return res.status(400).json({ error: "Invalid page parameter" });
    }
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      return res.status(400).json({ error: "Invalid limit parameter" });
    }

    const safeLimit = Math.min(parsedLimit, 200);
    const offset = (parsedPage - 1) * safeLimit;

    const whereClauses = [];
    const params = [];

    if (startDate !== undefined && startDate !== "") {
      if (typeof startDate !== "string" || (!ISO_DATE_REGEX.test(startDate) && Number.isNaN(Date.parse(startDate)))) {
        return res.status(400).json({ error: "Invalid startDate parameter" });
      }
      params.push(startDate);
      if (ISO_DATE_REGEX.test(startDate)) {
        whereClauses.push(`(cl.timestamp AT TIME ZONE 'America/Cuiaba')::date >= $${params.length}::date`);
      } else {
        whereClauses.push(`cl.timestamp >= $${params.length}::timestamptz`);
      }
    }

    if (endDate !== undefined && endDate !== "") {
      if (typeof endDate !== "string" || (!ISO_DATE_REGEX.test(endDate) && Number.isNaN(Date.parse(endDate)))) {
        return res.status(400).json({ error: "Invalid endDate parameter" });
      }
      params.push(endDate);
      if (ISO_DATE_REGEX.test(endDate)) {
        whereClauses.push(`(cl.timestamp AT TIME ZONE 'America/Cuiaba')::date <= $${params.length}::date`);
      } else {
        whereClauses.push(`cl.timestamp <= $${params.length}::timestamptz`);
      }
    }

    if (categoryId !== undefined && categoryId !== "") {
      const parsedCatId = Number.parseInt(categoryId, 10);
      if (!Number.isInteger(parsedCatId) || parsedCatId <= 0) {
        return res.status(400).json({ error: "Invalid categoryId parameter" });
      }
      params.push(parsedCatId);
      whereClauses.push(`cl.category_id = $${params.length}`);
    }

    const cleanSearch = sanitizeString(search, 100);
    if (cleanSearch) {
      params.push(`%${cleanSearch}%`);
      const idx = params.length;
      whereClauses.push(`(
        cl.from_device_id ILIKE $${idx}
        OR cl.to_device_id ILIKE $${idx}
        OR f.alias ILIKE $${idx}
        OR t.alias ILIKE $${idx}
        OR fd.username ILIKE $${idx}
        OR fd.hostname ILIKE $${idx}
        OR td.username ILIKE $${idx}
        OR td.hostname ILIKE $${idx}
      )`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const baseFromSql = `
      FROM connection_logs cl
      LEFT JOIN address_book f ON cl.from_device_id = f.device_id
      LEFT JOIN address_book t ON cl.to_device_id = t.device_id
      LEFT JOIN devices fd ON cl.from_device_id = fd.device_id
      LEFT JOIN devices td ON cl.to_device_id = td.device_id
      LEFT JOIN service_categories sc ON cl.category_id = sc.id
      ${whereSql}
    `;

    const countResult = await db.query(
      `SELECT COUNT(*)::int AS total ${baseFromSql}`,
      params
    );
    const totalCount = countResult.rows[0].total;

    const dataParams = [...params, safeLimit, offset];
    const result = await db.query(
      `
      SELECT cl.*,
        f.alias as from_alias,
        t.alias as to_alias,
        sc.name as category_name,
        fd.username as from_username,
        fd.hostname as from_hostname,
        td.username as to_username,
        td.hostname as to_hostname
      ${baseFromSql}
      ORDER BY cl.id DESC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
      `,
      dataParams
    );

    const formatted = result.rows.map((row) => ({
      ...row,
      from_alias:
        row.from_alias ||
        (row.from_username && row.from_hostname
          ? `${row.from_username}@${row.from_hostname}`
          : row.from_device_id || "Desconhecido"),
      to_alias:
        row.to_alias ||
        (row.to_username && row.to_hostname
          ? `${row.to_username}@${row.to_hostname}`
          : row.to_device_id || "Desconhecido")
    }));

    res.setHeader("X-Total-Count", String(totalCount));
    res.setHeader("X-Page", String(parsedPage));
    res.setHeader("X-Limit", String(safeLimit));
    res.json(formatted);
  } catch (err) {
    console.error("Error fetching reports:", err.message);
    res.status(500).json({ error: "Failed to fetch reports" });
  }
};

// --- ENDPOINTS PARA O RUSTDESK CLIENT (Sincronização do Livro de Endereços) ---

exports.getAb = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT d.device_id as id, ab.alias as name, d.os, d.username, ab.tags
      FROM devices d
      LEFT JOIN address_book ab ON d.device_id = ab.device_id
      WHERE ab.alias IS NOT NULL
    `);

    res.json(
      result.rows.map((item) => ({
        id: item.id,
        name: item.name,
        os: item.os,
        user: item.username,
        tags: item.tags ? item.tags.split(",") : []
      }))
    );
  } catch (err) {
    console.error("Error fetching AB:", err.message);
    res.status(500).json([]);
  }
};

exports.updateServerInfo = async (req, res) => {
  try {
    const { idServer, relayServer, key } = req.body || {};
    if (
      typeof idServer !== "string" ||
      typeof relayServer !== "string" ||
      typeof key !== "string"
    ) {
      return res.status(400).json({ error: "idServer, relayServer and key must be strings" });
    }

    await db.query(
      `
      INSERT INTO app_settings (key, value) VALUES
      ('id_server', $1),
      ('relay_server', $2),
      ('rustdesk_key', $3)
      ON CONFLICT (key) DO UPDATE SET
      value = EXCLUDED.value,
      updated_at = CURRENT_TIMESTAMP
      `,
      [idServer.trim().slice(0, 255), relayServer.trim().slice(0, 255), key.trim().slice(0, 1024)]
    );
    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error updating server info:", err.message);
    res.status(500).json({ error: "Failed to update server info" });
  }
};

exports.updateLogCategory = async (req, res) => {
  const logId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(logId) || logId <= 0) {
    return res.status(400).json({ error: "Invalid log ID" });
  }

  const { category_id } = req.body || {};
  let parsedCategoryId = null;
  if (category_id !== undefined && category_id !== null && category_id !== "") {
    parsedCategoryId = Number.parseInt(category_id, 10);
    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
      return res.status(400).json({ error: "Invalid category_id" });
    }
  }

  try {
    const result = await db.query(
      "UPDATE connection_logs SET category_id = $1 WHERE id = $2",
      [parsedCategoryId, logId]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Connection log not found" });
    }
    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error updating log category:", err.message);
    res.status(500).json({ error: "Failed to update log category" });
  }
};

exports.exportXLS = async (req, res) => {
  try {
    const { month, year } = req.query;
    const whereClauses = [];
    const params = [];

    if (month !== undefined && month !== "") {
      const parsedMonth = Number.parseInt(month, 10);
      if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
        return res.status(400).json({ error: "Invalid month (must be 1-12)" });
      }
      params.push(parsedMonth);
      whereClauses.push(
        `EXTRACT(MONTH FROM (cl.timestamp AT TIME ZONE 'America/Cuiaba')) = $${params.length}`
      );
    }

    if (year !== undefined && year !== "") {
      const parsedYear = Number.parseInt(year, 10);
      if (!Number.isInteger(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
        return res.status(400).json({ error: "Invalid year (must be 2020-2100)" });
      }
      params.push(parsedYear);
      whereClauses.push(
        `EXTRACT(YEAR FROM (cl.timestamp AT TIME ZONE 'America/Cuiaba')) = $${params.length}`
      );
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const result = await db.query(
      `
      SELECT cl.*,
        f.alias as from_alias,
        t.alias as to_alias,
        sc.name as category_name
      FROM connection_logs cl
      LEFT JOIN address_book f ON cl.from_device_id = f.device_id
      LEFT JOIN address_book t ON cl.to_device_id = t.device_id
      LEFT JOIN service_categories sc ON cl.category_id = sc.id
      ${whereSql}
      ORDER BY cl.timestamp DESC
      `,
      params
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Relatório");

    worksheet.columns = [
      { header: "Data/Hora", key: "timestamp", width: 22 },
      { header: "Origem (Técnico)", key: "from", width: 28 },
      { header: "Destino (Cliente)", key: "to", width: 28 },
      { header: "Tipo de Serviço", key: "category", width: 24 },
      { header: "Ação", key: "action", width: 14 },
      { header: "Duração (s)", key: "duration", width: 14 }
    ];

    for (const row of result.rows) {
      worksheet.addRow({
        timestamp: sanitizeExcelCell(
          new Date(row.timestamp).toLocaleString("pt-BR", {
            timeZone: "America/Cuiaba"
          })
        ),
        from: sanitizeExcelCell(row.from_alias || row.from_device_id || "Desconhecido"),
        to: sanitizeExcelCell(row.to_alias || row.to_device_id || "Desconhecido"),
        category: sanitizeExcelCell(row.category_name || "Não classificado"),
        action: sanitizeExcelCell(row.action === "start" ? "Iniciada" : "Finalizada"),
        duration: row.duration ?? "-"
      });
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="relatorio-conexoes.xlsx"'
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Error exporting XLS:", err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to export XLS" });
    }
  }
};

exports.ingestHbbrLogs = async (req, res) => {
  const parsed = hbbrIngestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid HBBR ingest payload",
      details: parsed.error.flatten().fieldErrors
    });
  }

  const {
    request_id: requestId,
    event,
    ip = null,
    port = null,
    side = null,
    last_line: lastLine = null,
    timestamp
  } = parsed.data;
  const eventTimestamp = timestamp || new Date();

  try {
    if (event === "start") {
      await db.query(
        `
        INSERT INTO hbbr_sessions (request_id, started_at, a_ip, a_port, last_line)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (request_id) DO UPDATE SET
          a_ip = COALESCE(EXCLUDED.a_ip, hbbr_sessions.a_ip),
          a_port = COALESCE(EXCLUDED.a_port, hbbr_sessions.a_port),
          last_line = COALESCE(EXCLUDED.last_line, hbbr_sessions.last_line)
        `,
        [requestId, eventTimestamp, ip, port, lastLine]
      );
    } else if (event === "pair" || event === "paired") {
      await db.query(
        `
        INSERT INTO hbbr_sessions (request_id, started_at, paired_at, b_ip, b_port, last_line)
        VALUES ($1, $2, $2, $3, $4, $5)
        ON CONFLICT (request_id) DO UPDATE SET
          paired_at = COALESCE(hbbr_sessions.paired_at, EXCLUDED.paired_at),
          b_ip = COALESCE(EXCLUDED.b_ip, hbbr_sessions.b_ip),
          b_port = COALESCE(EXCLUDED.b_port, hbbr_sessions.b_port),
          last_line = COALESCE(EXCLUDED.last_line, hbbr_sessions.last_line)
        `,
        [requestId, eventTimestamp, ip, port, lastLine]
      );
    } else if (event === "a_closed" || side === "a") {
      await db.query(
        `
        INSERT INTO hbbr_sessions (request_id, a_closed_at, last_line)
        VALUES ($1, $2, $3)
        ON CONFLICT (request_id) DO UPDATE SET
          a_closed_at = EXCLUDED.a_closed_at,
          last_line = COALESCE(EXCLUDED.last_line, hbbr_sessions.last_line)
        `,
        [requestId, eventTimestamp, lastLine]
      );
    } else if (event === "b_closed" || side === "b") {
      await db.query(
        `
        INSERT INTO hbbr_sessions (request_id, b_closed_at, last_line)
        VALUES ($1, $2, $3)
        ON CONFLICT (request_id) DO UPDATE SET
          b_closed_at = EXCLUDED.b_closed_at,
          last_line = COALESCE(EXCLUDED.last_line, hbbr_sessions.last_line)
        `,
        [requestId, eventTimestamp, lastLine]
      );
    } else if (event === "end" || event === "close") {
      await db.query(
        `
        INSERT INTO hbbr_sessions (request_id, ended_at, last_line)
        VALUES ($1, $2, $3)
        ON CONFLICT (request_id) DO UPDATE SET
          ended_at = EXCLUDED.ended_at,
          last_line = COALESCE(EXCLUDED.last_line, hbbr_sessions.last_line)
        `,
        [requestId, eventTimestamp, lastLine]
      );
    }

    res.json({ status: "ok" });
  } catch (err) {
    console.error("Error ingesting HBBR logs:", err.message);
    res.status(500).json({ error: "Failed to ingest logs" });
  }
};
