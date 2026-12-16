const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const db = require("../db");

// Hash dummy válido (custo 12) para mitigar timing attacks e enumeração de usuários
const DUMMY_HASH = "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

exports.login = async (req, res) => {
  const { email, password } = req.body || {}; // 'email' aqui é o que vem do campo de texto (pode ser username)

  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const identifier = email.trim();

  try {
    // Busca o usuário pelo email OU pelo username
    const result = await db.query(
      "SELECT id, username, email, password, role, is_active, avatar_url, cargo, last_login FROM users WHERE email = $1 OR username = $1",
      [identifier]
    );
    const user = result.rows[0];
    const hashToCompare = user ? user.password : DUMMY_HASH;
    const isPasswordValid = await bcrypt.compare(password, hashToCompare);

    if (user && isPasswordValid) {
      // Verifica se o usuário está ativo
      if (!user.is_active) {
        return res.status(403).json({ error: "User is disabled" });
      }

      // Atualiza last_login
      await db.query("UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1", [user.id]);

      const token = jwt.sign(
        { userId: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
      );

      return res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          username: user.username,
          avatar_url: user.avatar_url,
          cargo: user.cargo,
          last_login: user.last_login
        }
      });
    }

    return res.status(401).json({ error: "Invalid credentials" });
  } catch (err) {
    console.error("Login error:", err.message);
    return res.status(500).json({ error: "Internal server error" });
  }
};
