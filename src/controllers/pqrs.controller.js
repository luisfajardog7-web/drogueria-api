const { pool } = require('../config/db');

const TIPOS = ['peticion', 'queja', 'reclamo', 'sugerencia'];
const ESTADOS = ['pendiente', 'en_proceso', 'resuelto'];

function texto(valor) {
  return String(valor ?? '').trim();
}

function correoOpcional(valor) {
  const s = texto(valor);
  if (!s) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}

function esCliente(req) {
  return req.usuario.rol === 'cliente';
}

async function listar(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;
  const buscar = `%${texto(req.query.search)}%`;

  const condiciones = [
    "(nombre LIKE ? OR asunto LIKE ? OR COALESCE(descripcion, '') LIKE ?)"
  ];
  const params = [buscar, buscar, buscar];

  if (req.query.estado) {
    condiciones.push('estado = ?');
    params.push(texto(req.query.estado));
  }

  if (esCliente(req)) {
    condiciones.push('usuario_id = ?');
    params.push(req.usuario.id);
  }

  const where = 'WHERE ' + condiciones.join(' AND ');

  const [rows] = await pool.query(
    `SELECT * FROM pqrs ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM pqrs ${where}`,
    params
  );

  res.json({
    ok: true,
    data: rows,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

async function ver(req, res) {
  const [rows] = await pool.query('SELECT * FROM pqrs WHERE id = ?', [req.params.id]);

  if (!rows.length) {
    return res.status(404).json({ ok: false, message: 'PQRS no encontrada.' });
  }

  const pqrs = rows[0];
  if (esCliente(req) && Number(pqrs.usuario_id) !== Number(req.usuario.id)) {
    return res.status(403).json({
      ok: false,
      message: 'No tienes permiso para ver esta PQRS.'
    });
  }

  res.json({ ok: true, data: pqrs });
}

async function crear(req, res) {
  const tipo = texto(req.body.tipo || 'peticion');
  const nombre = texto(req.body.nombre) || req.usuario.nombre;
  const email = correoOpcional(req.body.email) || req.usuario.email;
  const telefono = texto(req.body.telefono) || null;
  const asunto = texto(req.body.asunto);
  const descripcion = texto(req.body.descripcion);
  const estado = esCliente(req) ? 'pendiente' : texto(req.body.estado || 'pendiente');
  const respuesta = esCliente(req) ? null : (texto(req.body.respuesta) || null);
  const usuarioId = esCliente(req) ? req.usuario.id : (req.body.usuario_id || null);

  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ ok: false, message: 'Tipo de PQRS no válido.' });
  }
  if (!nombre) {
    return res.status(400).json({ ok: false, message: 'El nombre es obligatorio.' });
  }
  if (!asunto) {
    return res.status(400).json({ ok: false, message: 'El asunto es obligatorio.' });
  }
  if (!descripcion) {
    return res.status(400).json({ ok: false, message: 'La descripción es obligatoria.' });
  }
  if (!ESTADOS.includes(estado)) {
    return res.status(400).json({ ok: false, message: 'Estado de PQRS no válido.' });
  }

  const [r] = await pool.query(
    `INSERT INTO pqrs
      (usuario_id, tipo, nombre, email, telefono, asunto, descripcion, estado, respuesta)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [usuarioId, tipo, nombre, email, telefono, asunto, descripcion, estado, respuesta]
  );

  const [rows] = await pool.query('SELECT * FROM pqrs WHERE id = ?', [r.insertId]);
  res.status(201).json({ ok: true, data: rows[0] });
}

async function actualizar(req, res) {
  const [existe] = await pool.query('SELECT * FROM pqrs WHERE id = ?', [req.params.id]);

  if (!existe.length) {
    return res.status(404).json({ ok: false, message: 'PQRS no encontrada.' });
  }

  const actual = existe[0];
  if (esCliente(req)) {
    return res.status(403).json({
      ok: false,
      message: 'Un cliente no puede modificar PQRS.'
    });
  }

  const tipo = req.body.tipo !== undefined ? texto(req.body.tipo) : actual.tipo;
  const nombre = req.body.nombre !== undefined ? texto(req.body.nombre) : actual.nombre;
  const email = req.body.email !== undefined ? (correoOpcional(req.body.email) || null) : actual.email;
  const telefono = req.body.telefono !== undefined ? (texto(req.body.telefono) || null) : actual.telefono;
  const asunto = req.body.asunto !== undefined ? texto(req.body.asunto) : actual.asunto;
  const descripcion = req.body.descripcion !== undefined ? texto(req.body.descripcion) : actual.descripcion;
  const estado = req.body.estado !== undefined ? texto(req.body.estado) : actual.estado;
  const respuesta = req.body.respuesta !== undefined ? (texto(req.body.respuesta) || null) : actual.respuesta;

  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ ok: false, message: 'Tipo de PQRS no válido.' });
  }
  if (!ESTADOS.includes(estado)) {
    return res.status(400).json({ ok: false, message: 'Estado de PQRS no válido.' });
  }
  if (!nombre || !asunto || !descripcion) {
    return res.status(400).json({
      ok: false,
      message: 'Nombre, asunto y descripción son obligatorios.'
    });
  }

  const fechaRespuesta = respuesta && !actual.fecha_respuesta
    ? new Date()
    : actual.fecha_respuesta;

  await pool.query(
    `UPDATE pqrs
        SET tipo = ?, nombre = ?, email = ?, telefono = ?, asunto = ?,
            descripcion = ?, estado = ?, respuesta = ?, fecha_respuesta = ?
      WHERE id = ?`,
    [tipo, nombre, email, telefono, asunto, descripcion, estado, respuesta, fechaRespuesta, req.params.id]
  );

  const [rows] = await pool.query('SELECT * FROM pqrs WHERE id = ?', [req.params.id]);
  res.json({ ok: true, data: rows[0] });
}

async function eliminar(req, res) {
  const [r] = await pool.query('DELETE FROM pqrs WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) {
    return res.status(404).json({ ok: false, message: 'PQRS no encontrada.' });
  }
  res.json({ ok: true, message: 'PQRS eliminada.' });
}

module.exports = { listar, ver, crear, actualizar, eliminar };