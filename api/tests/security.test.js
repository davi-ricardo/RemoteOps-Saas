const test = require("node:test");
const assert = require("node:assert/strict");

// Define variáveis obrigatórias antes de importar a aplicação Express
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_minimum_32_characters_long_1234";
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@test.local";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "test_admin_password_123";
process.env.RUSTDESK_INGEST_SECRET =
  process.env.RUSTDESK_INGEST_SECRET || "test_ingest_secret_24_chars_long";

const request = require("supertest");
const { app } = require("../src/index");

test("GET /api/devices deve bloquear acesso sem token JWT (401)", async () => {
  const res = await request(app).get("/api/devices");
  assert.equal(res.status, 401);
});

test("GET /api/users deve bloquear acesso sem token JWT (401)", async () => {
  const res = await request(app).get("/api/users");
  assert.equal(res.status, 401);
});

test("POST /api/ingest/hbbr deve bloquear acesso sem x-ingest-secret (401)", async () => {
  const resMissing = await request(app)
    .post("/api/ingest/hbbr")
    .send({ request_id: "req-1", event: "start" });
  assert.equal(resMissing.status, 401);

  const resWrong = await request(app)
    .post("/api/ingest/hbbr")
    .set("x-ingest-secret", "wrong-secret")
    .send({ request_id: "req-1", event: "start" });
  assert.equal(resWrong.status, 401);
});

test("POST /api/audit/conn deve bloquear acesso sem x-ingest-secret (401)", async () => {
  const resMissing = await request(app)
    .post("/api/audit/conn")
    .send({ from_device_id: "1001", to_device_id: "1002", action: "start" });
  assert.equal(resMissing.status, 401);

  const resWrong = await request(app)
    .post("/api/audit/conn")
    .set("x-ingest-secret", "wrong-secret")
    .send({ from_device_id: "1001", to_device_id: "1002", action: "start" });
  assert.equal(resWrong.status, 401);
});

test("Validação Zod retorna 400 para payloads inválidos", async () => {
  const heartbeatRes = await request(app)
    .post("/api/heartbeat")
    .send({});
  assert.equal(heartbeatRes.status, 400);
  assert.ok(heartbeatRes.body.details);

  const auditRes = await request(app)
    .post("/api/audit/conn")
    .set("x-ingest-secret", process.env.RUSTDESK_INGEST_SECRET)
    .send({ foo: "bar" });
  assert.equal(auditRes.status, 400);
  assert.ok(auditRes.body.details);

  const hbbrRes = await request(app)
    .post("/api/ingest/hbbr")
    .set("x-ingest-secret", process.env.RUSTDESK_INGEST_SECRET)
    .send({ request_id: "", event: "invalid_event" });
  assert.equal(hbbrRes.status, 400);
  assert.ok(hbbrRes.body.details);
});
