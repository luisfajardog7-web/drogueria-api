const { pool } = require('../config/db');
const { cifrar } = require('../utils/password');
const { textoReq, correo, enumo } = require('./generico.controller');

const SELECT = 'id, nombre, email, rol, activo, fecha_registro';
const esError = (v) => v && typeof v === 'object' && v.error;

async function listar(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;
  const q = `%${String(req.query.search || '').trim()}%`;

  const [rows] = await pool.query(
    `SELECT ${SELECT} FROM usuarios WHERE nombre LIKE ? OR email LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?`,
    [q, q, limit, offset]
  );
  const [[{ total }]] = await pool.query(
    'SELECT COUNT(*) AS total FROM usuarios WHERE nombre LIKE ? OR email LIKE ?',
    [q, q]
  );
  res.json({ ok: true, data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

async function ver(req, res) {
  const [rows] = await pool.query(
    `SELECT ${SELECT} FROM usuarios WHERE id = ?`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ ok: false, message: 'Usuario no encontrado.' });
  res.json({ ok: true, data: rows[0] });
}

async function crear(req, res) {
  const nombre = textoReq('nombre')(req.body.nombre);
  const email = correo(req.body.email);
  const password = String(req.body.password || '');
const rol = enumo('rol', ['administrador', 'farmaceutico', 'proveedor', 'cliente'])(req.body.rol || 'cliente');
  if (esError(nombre) || esError(email) || esError(rol)) {
    return res.status(400).json({
      ok: false,
      message: (esError(nombre) && nombre.error) || (esError(email) && email.error) || rol.error
    });
  }
  if (!email) return res.status(400).json({ ok: false, message: 'El correo es obligatorio.' });
  if (password.length < 6) {
    return res.status(400).json({ ok: false, message: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const activo = req.body.activo === undefined ? 1 : (Number(req.body.activo) ? 1 : 0);

  try {
    const [r] = await pool.query(
      'INSERT INTO usuarios (nombre, email, rol, password, activo) VALUES (?, ?, ?, ?, ?)',
      [nombre, email, rol, cifrar(password), activo]
    );
    const [rows] = await pool.query(`SELECT ${SELECT} FROM usuarios WHERE id = ?`, [r.insertId]);
    res.status(201).json({ ok: true, data: rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Ya existe un usuario con ese correo.' });
    }
    throw e;
  }
}

async function actualizar(req, res) {
  const [existe] = await pool.query('SELECT id FROM usuarios WHERE id = ?', [req.params.id]);
  if (!existe.length) return res.status(404).json({ ok: false, message: 'Usuario no encontrado.' });

  const sets = [];
  const vals = [];

  if (req.body.nombre !== undefined) {
    const nombre = textoReq('nombre')(req.body.nombre);
    if (esError(nombre)) return res.status(400).json({ ok: false, message: nombre.error });
    sets.push('nombre = ?'); vals.push(nombre);
  }
  if (req.body.email !== undefined) {
    const email = correo(req.body.email);
    if (esError(email) || !email) return res.status(400).json({ ok: false, message: 'Correo no válido.' });
    sets.push('email = ?'); vals.push(email);
  }
  if (req.body.password) {
    const password = String(req.body.password);
    if (password.length < 6) {
      return res.status(400).json({ ok: false, message: 'La contraseña debe tener al menos 6 caracteres.' });
    }
    sets.push('password = ?'); vals.push(cifrar(password));
  }
  if (req.body.rol !== undefined) {
    const rol = enumo('rol', ['administrador', 'farmaceutico', 'proveedor', 'cliente'])(req.body.rol);
    if (esError(rol)) return res.status(400).json({ ok: false, message: rol.error });
    sets.push('rol = ?'); vals.push(rol);
  }
  if (req.body.activo !== undefined) {
    sets.push('activo = ?'); vals.push(Number(req.body.activo) ? 1 : 0);
  }

  if (!sets.length) {
    return res.status(400).json({ ok: false, message: 'No enviaste campos para actualizar.' });
  }

  try {
    await pool.query(`UPDATE usuarios SET ${sets.join(', ')} WHERE id = ?`, [...vals, req.params.id]);
    return ver(req, res);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Ya existe un usuario con ese correo.' });
    }
    throw e;
  }
}

async function eliminar(req, res) {
  if (Number(req.params.id) === 1) {
    return res.status(400).json({ ok: false, message: 'No puedes borrar el administrador principal.' });
  }
  const [r] = await pool.query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ ok: false, message: 'Usuario no encontrado.' });
  res.json({ ok: true, message: 'Usuario eliminado.' });
}

module.exports = { listar, ver, crear, actualizar, eliminar };