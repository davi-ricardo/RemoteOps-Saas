require("dotenv").config();

const REQUIRED_ENV = [
  { name: "JWT_SECRET", minLength: 32 },
  { name: "ADMIN_EMAIL", minLength: 1 },
  { name: "ADMIN_PASSWORD", minLength: 10 },
  { name: "RUSTDESK_INGEST_SECRET", minLength: 24 }
];

for (const { name, minLength } of REQUIRED_ENV) {
  const value = process.env[name];
  if (typeof value !== "string" || value.trim().length < minLength) {
    console.error(
      `[FATAL] ${name} must be defined and at least ${minLength} character(s) long.`
    );
    process.exit(1);
  }
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const db = require("./db");
const { startMaintenance } = require("./services/maintenance");
const authRoutes = require("./routes/auth");
const rustdeskRoutes = require("./routes/rustdesk");
const userRoutes = require("./routes/users");
const groupRoutes = require("./routes/groups");
const serviceCategoriesRoutes = require("./routes/serviceCategories");
const userPreferencesRoutes = require("./routes/userPreferences");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);
app.use(helmet());

const parsedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
  : [];
const corsOrigin = parsedOrigins.length > 0 ? parsedOrigins : false;

// Configuração detalhada do CORS
app.use(cors({
  origin: corsOrigin,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.text({ type: ["text/*", "application/octet-stream"] }));

const SENSITIVE_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "token",
  "secret",
  "key",
  "jwt"
]);

function redactSensitive(value) {
  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }
  if (value && typeof value === "object") {
    const redacted = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        redacted[k] = "[REDACTED]";
      } else {
        redacted[k] = redactSensitive(v);
      }
    }
    return redacted;
  }
  return value;
}

// Middleware de logging DEPOIS de processar o body!
if (process.env.LOG_REQUESTS === "1") {
  app.use((req, res, next) => {
    const ct = req.headers["content-type"] || "";
    const cl = req.headers["content-length"] || "";
    console.log(`[REQ] ${req.method} ${req.path} ct=${ct} len=${cl}`);

    // Para requisições POST, loga o corpo da requisição DEPOIS que foi processado (com campos sensíveis redatados)
    if (req.method === "POST") {
      if (req.body && typeof req.body === "object" && Object.keys(req.body).length > 0) {
        console.log(`[REQ-BODY] ${req.method} ${req.path} body=${JSON.stringify(redactSensitive(req.body))}`);
      } else if (typeof req.body === "string" && req.body.length > 0) {
        try {
          const parsed = JSON.parse(req.body);
          console.log(`[REQ-BODY] ${req.method} ${req.path} body=${JSON.stringify(redactSensitive(parsed))}`);
        } catch {
          console.log(`[REQ-BODY] ${req.method} ${req.path} body=${req.body}`);
        }
      }
    }

    next();
  });
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts, please try again later." }
});

// Healthcheck endpoint
app.get("/api/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    return res.status(200).json({ status: "ok", db: "connected" });
  } catch (err) {
    return res.status(503).json({ status: "error", db: "disconnected" });
  }
});

// Routes (ordem importante: rotas específicas antes da rota coringa do RustDesk!)
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/user-preferences", userPreferencesRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/service-categories", serviceCategoriesRoutes);
app.use("/api", rustdeskRoutes);

// App info endpoint
app.get("/api/app-info", (req, res) => {
  res.json({
    name: "RemoteOps SaaS",
    version: "1.0.0",
    frontend: "React + Vite",
    backend: "Node.js + Express",
    database: "PostgreSQL",
    lastUpdated: "2026-12-16"
  });
});

// Database initialization

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const initDb = async () => {
  let retries = 10;
  while (retries > 0) {
    try {
      console.log(`Trying to connect to database... (${10 - retries + 1}/10)`);
      
      // Tenta uma consulta simples para verificar se o banco está pronto
      await db.query("SELECT NOW()");
      
      console.log("Database connected! Initializing tables...");

      // Cria ou atualiza a tabela de usuários com a coluna role e username
      await db.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(50) UNIQUE,
          email VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          role VARCHAR(20) DEFAULT 'user',
          is_active BOOLEAN DEFAULT true,
          avatar_url TEXT,
          cargo TEXT,
          last_login TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Migração: Adiciona colunas se não existirem
      try {
        await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user'");
        await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(50) UNIQUE");
        await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true");
        await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT");
        await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS cargo TEXT");
        await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ");
      } catch (e) {}

      // Cria tabela de preferências do usuário
      await db.query(`
        CREATE TABLE IF NOT EXISTS user_preferences (
          id SERIAL PRIMARY KEY,
          user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          key VARCHAR(100) NOT NULL,
          value TEXT NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, key)
        );
      `);
      
      await db.query(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await db.query(`
        CREATE TABLE IF NOT EXISTS hbbr_sessions (
          request_id VARCHAR(64) PRIMARY KEY,
          started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          paired_at TIMESTAMPTZ,
          ended_at TIMESTAMPTZ,
          a_ip VARCHAR(45),
          a_port INTEGER,
          b_ip VARCHAR(45),
          b_port INTEGER,
          a_closed_at TIMESTAMPTZ,
          b_closed_at TIMESTAMPTZ,
          last_line TEXT
        );
      `);

      // Cria o administrador inicial baseado nas variáveis de ambiente (sem sobrescrever se já existir)
      const adminEmail = ADMIN_EMAIL.trim();
      const adminPasswordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

      await db.query(`
        INSERT INTO users (username, email, password, role) 
        VALUES ('administrador', $1, $2, 'admin')
        ON CONFLICT (username) DO NOTHING
      `, [adminEmail, adminPasswordHash]);
      
      console.log(`Admin user 'administrador' ensured (${adminEmail})`);

      // Cria tabela de dispositivos (devices)
      await db.query(`
        CREATE TABLE IF NOT EXISTS devices (
          id SERIAL PRIMARY KEY,
          device_id VARCHAR(50) UNIQUE NOT NULL,
          uuid VARCHAR(100),
          username VARCHAR(100),
          hostname VARCHAR(100),
          ip_address VARCHAR(45),
          os VARCHAR(50),
          last_seen TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Cria tabela de Livro de Endereços (address_book)
      await db.query(`
        CREATE TABLE IF NOT EXISTS address_book (
          id SERIAL PRIMARY KEY,
          device_id VARCHAR(50) UNIQUE NOT NULL,
          alias VARCHAR(100),
          tags VARCHAR(255),
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
        );
      `);

      // Cria tabela de Grupos (groups)
      await db.query(`
        CREATE TABLE IF NOT EXISTS groups (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) UNIQUE NOT NULL,
          description TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Adiciona group_id no address_book se não existir
      try {
        await db.query("ALTER TABLE address_book ADD COLUMN IF NOT EXISTS group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL");
      } catch (e) {}

      // Cria tabela de Categorias de Serviços
      await db.query(`
        CREATE TABLE IF NOT EXISTS service_categories (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) UNIQUE NOT NULL,
          description TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Cria tabela de Relatórios de Conexão (connection_logs)
      await db.query(`
        CREATE TABLE IF NOT EXISTS connection_logs (
          id SERIAL PRIMARY KEY,
          from_device_id VARCHAR(50),
          to_device_id VARCHAR(50),
          action VARCHAR(20), -- 'start', 'end'
          timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          duration INTEGER, -- em segundos, opcional para o evento 'end'
          category_id INTEGER REFERENCES service_categories(id) ON DELETE SET NULL
        );
      `);

      // Migração: Adiciona category_id no connection_logs se não existir
      try {
        await db.query("ALTER TABLE connection_logs ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES service_categories(id) ON DELETE SET NULL");
      } catch (e) {}

      // Migração: Adiciona conn_id e session_id no connection_logs se não existirem
      try {
        await db.query("ALTER TABLE connection_logs ADD COLUMN IF NOT EXISTS conn_id TEXT");
        await db.query("ALTER TABLE connection_logs ADD COLUMN IF NOT EXISTS session_id TEXT");
        // Cria índices para melhorar a performance
        await db.query("CREATE INDEX IF NOT EXISTS idx_connection_logs_conn_id ON connection_logs (conn_id)");
        await db.query("CREATE INDEX IF NOT EXISTS idx_connection_logs_session_id ON connection_logs (session_id)");
      } catch (e) {
        console.log("Migração conn_id/session_id já aplicada ou erro:", e.message);
      }

      // Cria tabela de eventos brutos de conexão (connection_events)
      await db.query(`
        CREATE TABLE IF NOT EXISTS connection_events (
          id SERIAL PRIMARY KEY,
          conn_id TEXT,
          session_id TEXT,
          from_device_id VARCHAR(50),
          to_device_id VARCHAR(50),
          action VARCHAR(20) NOT NULL,
          raw_source VARCHAR(50),
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await db.query("CREATE INDEX IF NOT EXISTS idx_connection_events_conn_id ON connection_events (conn_id)");
      await db.query("CREATE INDEX IF NOT EXISTS idx_connection_events_session_id ON connection_events (session_id)");
      await db.query("CREATE INDEX IF NOT EXISTS idx_connection_events_created_at ON connection_events (created_at)");

      console.log("Database tables ensured");
      return;
    } catch (err) {
      retries--;
      console.error("Error initializing database:", err.message);
      if (retries > 0) {
        console.log(`Retrying in 3 seconds... (${retries} attempts left)`);
        await sleep(3000);
      } else {
        console.error("Max retries reached. Could not initialize database.");
        process.exit(1);
      }
    }
  }
};

app.get("/", (req, res) => {
  res.json({ message: "RustDesk SaaS API is running" });
});

const startServer = async () => {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      startMaintenance();
    });
  } catch (err) {
    console.error("[FATAL] Could not start server:", err.message);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, initDb, startServer };
