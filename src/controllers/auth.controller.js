const { pool } = require('../config/db');
const { firmar } = require('../middlewares/auth');
const { cifrar, verificar } = require('../utils/password');

const ROLES = ['administrador', 'farmaceutico', 'proveedor', 'cliente'];

function responder(usuario, status, res) {
  const token = firmar(usuario);
  const { password, ...seguro } = usuario;
  res.status(status).json({ ok: true, token, usuario: seguro });
}

/* Registro público: SIEMPRE cliente. Ignora cualquier rol enviado. */
async function registrar(req, res) {
  const nombre = String(req.body.nombre || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const rol = 'cliente';

  if (!nombre) {
    return res.status(400).json({ ok: false, message: 'El nombre es obligatorio.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, message: 'Correo no válido.' });
  }
  if (password.length < 6) {
    return res.status(400).json({
      ok: false,
      message: 'La contraseña debe tener al menos 6 caracteres.'
    });
  }

  try {
    const [existe] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (existe.length) {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un usuario con ese correo.'
      });
    }

    const [result] = await pool.query(
      'INSERT INTO usuarios (nombre, email, rol, password, activo) VALUES (?, ?, ?, ?, 1)',
      [nombre, email, rol, cifrar(password)]
    );

    const [rows] = await pool.query(
      'SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?',
      [result.insertId]
    );

    responder(rows[0], 201, res);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un usuario con ese correo.'
      });
    }
    throw e;
  }
}

/* Registro por administrador: permite elegir rol. */
async function registrarPorAdmin(req, res) {
  const nombre = String(req.body.nombre || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const rol = String(req.body.rol || 'cliente');

  if (!nombre) {
    return res.status(400).json({ ok: false, message: 'El nombre es obligatorio.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, message: 'Correo no válido.' });
  }
  if (password.length < 6) {
    return res.status(400).json({
      ok: false,
      message: 'La contraseña debe tener al menos 6 caracteres.'
    });
  }
  if (!ROLES.includes(rol)) {
    return res.status(400).json({
      ok: false,
      message: 'Rol no válido.'
    });
  }

  try {
    const [existe] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (existe.length) {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un usuario con ese correo.'
      });
    }

    const [result] = await pool.query(
      'INSERT INTO usuarios (nombre, email, rol, password, activo) VALUES (?, ?, ?, ?, 1)',
      [nombre, email, rol, cifrar(password)]
    );

    const [rows] = await pool.query(
      'SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?',
      [result.insertId]
    );

    responder(rows[0], 201, res);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un usuario con ese correo.'
      });
    }
    throw e;
  }
}

async function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const [rows] = await pool.query('SELECT * FROM usuarios WHERE email = ?', [email]);
  const usuario = rows[0];

  if (!usuario || !verificar(password, usuario.password)) {
    return res.status(401).json({
      ok: false,
      message: 'Correo o contraseña incorrectos.'
    });
  }
  if (Number(usuario.activo) !== 1) {
    return res.status(403).json({
      ok: false,
      message: 'Esta cuenta está desactivada.'
    });
  }

  responder(usuario, 200, res);
}

function yo(req, res) {
  res.json({ ok: true, usuario: req.usuario });
}

module.exports = {
  registrar,
  registrarPorAdmin,
  login,
  yo
};