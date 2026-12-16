const { z } = require("zod");

const DEVICE_ID_REGEX = /^[a-zA-Z0-9._-]{1,50}$/;

/**
 * Remove caracteres de controle, aplica trim e limita o tamanho máximo da string.
 */
const sanitizeText = (value, maxLength) => {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLength);
};

const optionalSanitizedField = (maxLength) =>
  z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .optional()
    .transform((val) => {
      if (val === undefined || val === null) return null;
      return sanitizeText(String(val), maxLength);
    });

const deviceIdString = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => DEVICE_ID_REGEX.test(val), {
    message: "Device ID must be 1-50 characters matching [a-zA-Z0-9._-]"
  });

/**
 * Schema para validação de heartbeat do cliente RustDesk.
 * Aceita `id` ou `device_id`, além de metadados opcionais (`uuid`, `username`, `hostname`, `os`, `ver`).
 */
const heartbeatSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    device_id: z.union([z.string(), z.number()]).optional(),
    uuid: optionalSanitizedField(100),
    username: optionalSanitizedField(100),
    hostname: optionalSanitizedField(100),
    os: optionalSanitizedField(50),
    ver: optionalSanitizedField(50)
  })
  .superRefine((data, ctx) => {
    const rawId = data.id ?? data.device_id;
    if (rawId === undefined || rawId === null || String(rawId).trim() === "") {
      ctx.addIssue({
        code: "custom",
        path: ["device_id"],
        message: "id or device_id is required"
      });
      return;
    }
    if (!DEVICE_ID_REGEX.test(String(rawId).trim())) {
      ctx.addIssue({
        code: "custom",
        path: ["device_id"],
        message: "device_id must be 1-50 characters matching [a-zA-Z0-9._-]"
      });
    }
  })
  .transform((data) => ({
    device_id: String(data.id ?? data.device_id).trim(),
    uuid: data.uuid ?? null,
    username: data.username ?? null,
    hostname: data.hostname ?? null,
    os: data.os ?? null,
    ver: data.ver ?? null
  }));

/**
 * Schema para validação de sysinfo do cliente RustDesk (`id`/`device_id` opcional).
 */
const sysinfoSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    device_id: z.union([z.string(), z.number()]).optional(),
    uuid: optionalSanitizedField(100),
    username: optionalSanitizedField(100),
    hostname: optionalSanitizedField(100),
    os: optionalSanitizedField(50),
    ver: optionalSanitizedField(50)
  })
  .superRefine((data, ctx) => {
    const rawId = data.id ?? data.device_id;
    if (rawId !== undefined && rawId !== null && String(rawId).trim() !== "") {
      if (!DEVICE_ID_REGEX.test(String(rawId).trim())) {
        ctx.addIssue({
          code: "custom",
          path: ["device_id"],
          message: "device_id must be 1-50 characters matching [a-zA-Z0-9._-]"
        });
      }
    }
  })
  .transform((data) => {
    const rawId = data.id ?? data.device_id;
    const deviceId =
      rawId !== undefined && rawId !== null && String(rawId).trim() !== ""
        ? String(rawId).trim()
        : null;
    return {
      device_id: deviceId,
      uuid: data.uuid ?? null,
      username: data.username ?? null,
      hostname: data.hostname ?? null,
      os: data.os ?? null,
      ver: data.ver ?? null
    };
  });

/**
 * Schema para normalização explícita e tipada de eventos de conexão do RustDesk.
 * Suporta:
 * - Formato explícito: `from_device_id`, `to_device_id`, `action` ('start' | 'end')
 * - Formato cliente/servidor: `id` + `peer_id` ou `peer` array + `action`/`type`
 */
const connectionEventSchema = z
  .object({
    from_device_id: deviceIdString.optional().nullable(),
    to_device_id: deviceIdString.optional().nullable(),
    id: deviceIdString.optional().nullable(),
    peer_id: deviceIdString.optional().nullable(),
    peer: z.array(deviceIdString).min(1).max(10).optional(),
    action: z.enum(["start", "end", "new", "close"]).optional(),
    type: z.union([z.literal(0), z.enum(["start", "end"])]).optional(),
    conn_id: z
      .union([z.string(), z.number()])
      .optional()
      .nullable()
      .transform((val) =>
        val === undefined || val === null ? null : sanitizeText(String(val), 128)
      ),
    session_id: z
      .union([z.string(), z.number()])
      .optional()
      .nullable()
      .transform((val) =>
        val === undefined || val === null ? null : sanitizeText(String(val), 128)
      ),
    duration: z.coerce
      .number()
      .finite()
      .min(0)
      .max(31536000)
      .transform((val) => Math.floor(val))
      .optional()
      .nullable(),
    source: optionalSanitizedField(50)
  })
  .superRefine((data, ctx) => {
    let resolvedAction = null;
    if (data.action === "start" || data.action === "new") {
      resolvedAction = "start";
    } else if (data.action === "end" || data.action === "close") {
      resolvedAction = "end";
    } else if (data.type === "start" || data.type === 0 || (Array.isArray(data.peer) && data.peer.length > 0)) {
      resolvedAction = "start";
    } else if (data.type === "end") {
      resolvedAction = "end";
    }

    if (!resolvedAction) {
      ctx.addIssue({
        code: "custom",
        path: ["action"],
        message: "action ('start' or 'end') is required"
      });
    }

    const hasPeer = Array.isArray(data.peer) && data.peer.length > 0;
    const fromId = hasPeer
      ? data.peer[0]
      : data.from_device_id ?? data.id ?? null;
    const toId = hasPeer
      ? data.id ?? null
      : data.to_device_id ?? data.peer_id ?? null;

    if (!fromId && !toId && !data.conn_id && !data.session_id) {
      ctx.addIssue({
        code: "custom",
        path: ["from_device_id"],
        message: "At least one device or session identifier (from_device_id, to_device_id, conn_id, session_id) is required"
      });
    }
  })
  .transform((data) => {
    let action = "start";
    if (data.action === "end" || data.action === "close" || data.type === "end") {
      action = "end";
    }

    const hasPeer = Array.isArray(data.peer) && data.peer.length > 0;
    const fromDeviceId = hasPeer
      ? data.peer[0]
      : data.from_device_id ?? data.id ?? null;
    const toDeviceId = hasPeer
      ? data.id ?? null
      : data.to_device_id ?? data.peer_id ?? null;

    return {
      from_device_id: fromDeviceId,
      to_device_id: toDeviceId,
      action,
      is_preliminary_new: data.action === "new" && !hasPeer,
      conn_id: data.conn_id ?? null,
      session_id: data.session_id ?? null,
      duration: data.duration ?? null,
      source: data.source ?? null
    };
  });

/**
 * Schema para ingestão de eventos do coletor do HBBR (`POST /api/ingest/hbbr`).
 */
const hbbrIngestSchema = z
  .object({
    request_id: z.string().trim().min(1, "request_id is required").max(64),
    event: z.enum(["start", "pair", "paired", "end", "close", "a_closed", "b_closed"]),
    ip: z.preprocess(
      (val) => (typeof val === "string" ? val.trim() : val),
      z.union([z.ipv4(), z.ipv6()], { error: "Invalid IP address" }).optional().nullable()
    ),
    port: z.coerce.number().int().min(1).max(65535).optional().nullable(),
    side: z.enum(["a", "b"]).optional().nullable(),
    last_line: optionalSanitizedField(500),
    timestamp: z
      .union([z.string().trim().min(1).max(64), z.number().finite()])
      .optional()
      .nullable()
      .superRefine((val, ctx) => {
        if (val === undefined || val === null) return;
        const parsedDate = new Date(val);
        if (Number.isNaN(parsedDate.getTime())) {
          ctx.addIssue({
            code: "custom",
            message: "Invalid timestamp"
          });
        }
      })
      .transform((val) => (val === undefined || val === null ? null : new Date(val)))
  });

module.exports = {
  heartbeatSchema,
  sysinfoSchema,
  connectionEventSchema,
  hbbrIngestSchema
};
