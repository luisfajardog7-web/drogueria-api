const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { jwtSecret, jwtExpires } = require('../config/env');

function firmar(usuario) {
  return jwt.sign(
    { sub: usuario.id, email: usuario.email },
    jwtSecret,
    { expiresIn: jwtExpires }
  );
}

async function requiereAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ ok: false, message: 'Debes iniciar sesión.' });
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    const [rows] = await pool.query(
      'SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ? AND activo = 1',
      [payload.sub]
    );

    if (!rows.length) {
      return res.status(401).json({ ok: false, message: 'Usuario no activo.' });
    }

    req.usuario = rows[0];
    next();
  } catch (e) {
    return res.status(401).json({ ok: false, message: 'Token inválido o vencido.' });
  }
}

module.exports = { firmar, requiereAuth };