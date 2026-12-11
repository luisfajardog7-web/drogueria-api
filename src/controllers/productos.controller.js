const { pool } = require('../config/db');

const CAMPOS = [
  'nombre', 'codigo_barras', 'descripcion', 'categoria', 'ubicacion',
  'proveedor_id', 'fecha_vencimiento', 'precio', 'precio_caja',
  'unidades_por_caja', 'stock'
];

const nulo = (v) => (v === undefined || v === null || v === '' ? null : v);
const numeroONulo = (v) => (v === '' || v === undefined || v === null ? null : Number(v));

async function listar(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;
  const buscar = `%${String(req.query.search || '').trim()}%`;
  const where = "nombre LIKE ? OR COALESCE(codigo_barras, '') LIKE ?";

  const [productos] = await pool.query(
    `SELECT * FROM productos WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [buscar, buscar, limit, offset]
  );

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM productos WHERE ${where}`,
    [buscar, buscar]
  );

  res.json({
    ok: true,
    data: productos,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

async function ver(req, res) {
  const [rows] = await pool.query('SELECT * FROM productos WHERE id = ?', [req.params.id]);
  if (!rows.length) {
    return res.status(404).json({ ok: false, message: 'Producto no encontrado.' });
  }
  res.json({ ok: true, data: rows[0] });
}

function validar(body, parcial = false) {
  const datos = {};
  for (const campo of CAMPOS) {
    if (body[campo] !== undefined) datos[campo] = body[campo];
  }

  if (!parcial || datos.nombre !== undefined) {
    datos.nombre = String(datos.nombre || '').trim();
    if (!datos.nombre) return { error: 'El nombre es obligatorio.' };
  }

  if (!parcial || datos.precio !== undefined) {
    datos.precio = Number(datos.precio ?? 0);
    if (!Number.isFinite(datos.precio) || datos.precio < 0) {
      return { error: 'Precio no válido.' };
    }
  }

  if (!parcial || datos.stock !== undefined) {
    datos.stock = Number(datos.stock ?? 0);
    if (!Number.isInteger(datos.stock) || datos.stock < 0) {
      return { error: 'Stock no válido.' };
    }
  }

  ['codigo_barras', 'descripcion', 'categoria', 'ubicacion'].forEach((c) => {
    if (datos[c] !== undefined) datos[c] = nulo(String(datos[c]).trim() || null);
  });

  ['proveedor_id', 'precio_caja', 'unidades_por_caja'].forEach((c) => {
    if (datos[c] !== undefined) datos[c] = numeroONulo(datos[c]);
  });

  if (datos.fecha_vencimiento !== undefined) {
    datos.fecha_vencimiento = nulo(datos.fecha_vencimiento);
  }

  return { datos };
}

async function crear(req, res) {
  const { error, datos } = validar(req.body, false);
  if (error) return res.status(400).json({ ok: false, message: error });

  const columnas = Object.keys(datos);
  const marcadores = columnas.map(() => '?').join(', ');
  const valores = columnas.map((c) => datos[c]);

  try {
    const [result] = await pool.query(
      `INSERT INTO productos (${columnas.join(', ')}) VALUES (${marcadores})`,
      valores
    );
    const [rows] = await pool.query('SELECT * FROM productos WHERE id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Ese código de barras ya existe.' });
    }
    throw e;
  }
}

async function actualizar(req, res) {
  const [existe] = await pool.query('SELECT id FROM productos WHERE id = ?', [req.params.id]);
  if (!existe.length) {
    return res.status(404).json({ ok: false, message: 'Producto no encontrado.' });
  }

  const { error, datos } = validar(req.body, true);
  if (error) return res.status(400).json({ ok: false, message: error });

  const columnas = Object.keys(datos).filter((c) => CAMPOS.includes(c));
  if (!columnas.length) {
    return res.status(400).json({ ok: false, message: 'No enviaste campos para actualizar.' });
  }

  const sets = columnas.map((c) => `${c} = ?`).join(', ');
  const valores = columnas.map((c) => datos[c]).concat(req.params.id);

  try {
    await pool.query(`UPDATE productos SET ${sets} WHERE id = ?`, valores);
    const [rows] = await pool.query('SELECT * FROM productos WHERE id = ?', [req.params.id]);
    res.json({ ok: true, data: rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Ese código de barras ya existe.' });
    }
    throw e;
  }
}

async function eliminar(req, res) {
  const [result] = await pool.query('DELETE FROM productos WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) {
    return res.status(404).json({ ok: false, message: 'Producto no encontrado.' });
  }
  res.json({ ok: true, message: 'Producto eliminado.' });
}

module.exports = { listar, ver, crear, actualizar, eliminar };