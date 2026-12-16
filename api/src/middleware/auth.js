// Arquivo de middlewares de autenticação
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const db = require("../db");

// Middleware para autenticar o usuário via token JWT
const authenticate = async (req, res, next) => {
  try {
    // Verifica se o header Authorization existe e segue o formato "Bearer <token>"
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    // Extrai o token do header (formato: "Bearer <token>")
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: "No token provided" });
    }
    // Verifica a validade do token usando a chave secreta JWT_SECRET
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Busca o usuário no banco de dados usando o ID do token decodificado (sem expor password)
    const result = await db.query(
      "SELECT id, username, email, role, is_active, avatar_url, cargo, last_login, created_at FROM users WHERE id = $1",
      [decoded.userId]
    );
    const user = result.rows[0];

    // Verifica se o usuário existe
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    // Verifica se o usuário está ativo
    if (!user.is_active) {
      return res.status(403).json({ error: "User is disabled" });
    }

    // Atribui o usuário à requisição para ser usado nas rotas
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
};

// Middleware para permitir apenas usuários com role 'admin'
const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
};

// Middleware para autenticar requisições de ingestão/coleta do servidor RustDesk
const ingestAuth = (req, res, next) => {
  const expectedSecret = process.env.RUSTDESK_INGEST_SECRET;
  if (!expectedSecret) {
    return res.status(401).json({ error: "Ingest authentication is not configured" });
  }

  let providedSecret = req.headers["x-ingest-secret"];
  if (!providedSecret) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      providedSecret = authHeader.slice(7).trim();
    }
  }

  if (typeof providedSecret !== "string" || !providedSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  const providedBuf = Buffer.from(providedSecret, "utf8");

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
};

module.exports = { authenticate, adminOnly, ingestAuth };
