require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function runMigrations() {
  console.log("[MIGRATION] Iniciando migrações...");
  let failed = false;

  try {
    await pool.query(`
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

    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user'");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(50) UNIQUE");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS cargo TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_preferences (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        key VARCHAR(100) NOT NULL,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, key)
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await pool.query(`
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

    await pool.query(`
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

    await pool.query(`
      CREATE TABLE IF NOT EXISTS groups (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS address_book (
        id SERIAL PRIMARY KEY,
        device_id VARCHAR(50) UNIQUE NOT NULL,
        alias VARCHAR(100),
        tags VARCHAR(255),
        group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
      );
    `);

    await pool.query(
      "ALTER TABLE address_book ADD COLUMN IF NOT EXISTS group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL"
    );

    await pool.query(`
      CREATE TABLE IF NOT EXISTS service_categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS connection_logs (
        id SERIAL PRIMARY KEY,
        from_device_id VARCHAR(50),
        to_device_id VARCHAR(50),
        action VARCHAR(20),
        timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        duration INTEGER,
        category_id INTEGER REFERENCES service_categories(id) ON DELETE SET NULL,
        conn_id TEXT,
        session_id TEXT
      );
    `);

    await pool.query(
      "ALTER TABLE connection_logs ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES service_categories(id) ON DELETE SET NULL"
    );
    await pool.query("ALTER TABLE connection_logs ADD COLUMN IF NOT EXISTS conn_id TEXT");
    await pool.query("ALTER TABLE connection_logs ADD COLUMN IF NOT EXISTS session_id TEXT");

    await pool.query(
      "CREATE INDEX IF NOT EXISTS idx_connection_logs_conn_id ON connection_logs (conn_id)"
    );
    await pool.query(
      "CREATE INDEX IF NOT EXISTS idx_connection_logs_session_id ON connection_logs (session_id)"
    );

    await pool.query(`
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
    await pool.query(
      "CREATE INDEX IF NOT EXISTS idx_connection_events_conn_id ON connection_events (conn_id)"
    );
    await pool.query(
      "CREATE INDEX IF NOT EXISTS idx_connection_events_session_id ON connection_events (session_id)"
    );
    await pool.query(
      "CREATE INDEX IF NOT EXISTS idx_connection_events_created_at ON connection_events (created_at)"
    );

    console.log("[MIGRATION] Migrações concluídas com sucesso!");
  } catch (err) {
    failed = true;
    console.error("[MIGRATION] Erro ao executar migrações:", err.message);
  } finally {
    await pool.end();
    if (failed) {
      process.exit(1);
    }
  }
}

runMigrations();
