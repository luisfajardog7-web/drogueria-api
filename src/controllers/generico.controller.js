const { pool } = require('../config/db');

const textoReq = (campo) => (v) => {
  const s = String(v ?? '').trim();
  return s ? s : { error: `El campo ${campo} es obligatorio.` };
};

const textoOpc = (v) =>
  (v === undefined || v === null || v === '' ? null : String(v).trim());

const correo = (v) => {
  const s = textoOpc(v);
  if (!s) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : { error: 'Correo no válido.' };
};

const numero = (campo, { min = 0, entero = false } = {}) => (v) => {
  if (v === '' || v === null || v === undefined) {
    return { error: `El campo ${campo} es obligatorio.` };
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || (entero && !Number.isInteger(n))) {
    return { error: `El campo ${campo} no es válido.` };
  }
  return n;
};

const numeroOpc = (campo, opciones = {}) => (v) => {
  if (v === '' || v === null || v === undefined) return null;
  return numero(campo, opciones)(v);
};

const fechaOpc = (campo) => (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : { error: `Fecha no válida en ${campo}.` };
};

const enumo = (campo, valores) => (v) => {
  const s = String(v ?? '');
  return valores.includes(s) ? s : { error: `${campo} debe ser: ${valores.join(', ')}.` };
};

function crud(config) {
  const {
    tabla,
    campos,
    obligatorios = [],
    busqueda = [],
    defectos = {},
    select = '*',
    orden = 'id DESC'
  } = config;
  const conEstado = campos.includes('estado');

  function depurar(body, parcial) {
    const datos = {};
    for (const c of campos) if (body[c] !== undefined) datos[c] = body[c];

    if (!parcial) {
      for (const [c, v] of Object.entries(defectos)) {
        if (datos[c] !== undefined) continue;
        datos[c] = typeof v === 'function' ? v() : v;
      }
      for (const c of obligatorios) {
        if (datos[c] === undefined || datos[c] === null || String(datos[c]).trim() === '') {
          return { error: `El campo ${c} es obligatorio.` };
        }
      }
    }

    for (const [c, fn] of Object.entries(config.validadores || {})) {
      if (datos[c] === undefined) continue;
      const r = fn(datos[c]);
      if (r && typeof r === 'object' && r.error) return { error: r.error };
      datos[c] = r;
    }
    return { datos };
  }

  async function listar(req, res) {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const condiciones = [];
    const params = [];

    if (busqueda.length) {
      const q = `%${String(req.query.search || '').trim()}%`;
      condiciones.push('(' + busqueda.map((c) => `COALESCE(${c}, '') LIKE ?`).join(' OR ') + ')');
      busqueda.forEach(() => params.push(q));
    }
    if (conEstado && req.query.estado) {
      condiciones.push('estado = ?');
      params.push(String(req.query.estado));
    }

    const where = condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '';

    const [rows] = await pool.query(
      `SELECT ${select} FROM ${tabla} ${where} ORDER BY ${orden} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM ${tabla} ${where}`,
      params
    );

    res.json({
      ok: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  }

  async function ver(req, res) {
    const [rows] = await pool.query(
      `SELECT ${select} FROM ${tabla} WHERE id = ?`,
      [req.params.id]
    );
    if (!rows.length) {
      return res.status(404).json({ ok: false, message: 'Registro no encontrado.' });
    }
    res.json({ ok: true, data: rows[0] });
  }

  async function crear(req, res) {
    const { error, datos } = depurar(req.body || {}, false);
    if (error) return res.status(400).json({ ok: false, message: error });

    const columnas = Object.keys(datos);
    if (!columnas.length) {
      return res.status(400).json({ ok: false, message: 'No enviaste datos.' });
    }
    const marcadores = columnas.map(() => '?').join(', ');

    try {
      const [r] = await pool.query(
        `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${marcadores})`,
        columnas.map((c) => datos[c])
      );
      const [rows] = await pool.query(
        `SELECT ${select} FROM ${tabla} WHERE id = ?`,
        [r.insertId]
      );
      res.status(201).json({ ok: true, data: rows[0] });
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ ok: false, message: 'Ese valor ya existe.' });
      }
      throw e;
    }
  }

  async function actualizar(req, res) {
    const [existe] = await pool.query(
      `SELECT id FROM ${tabla} WHERE id = ?`,
      [req.params.id]
    );
    if (!existe.length) {
      return res.status(404).json({ ok: false, message: 'Registro no encontrado.' });
    }

    const { error, datos } = depurar(req.body || {}, true);
    if (error) return res.status(400).json({ ok: false, message: error });

    const columnas = Object.keys(datos).filter((c) => campos.includes(c));
    if (!columnas.length) {
      return res.status(400).json({ ok: false, message: 'No enviaste campos para actualizar.' });
    }
    const sets = columnas.map((c) => `${c} = ?`).join(', ');

    try {
      await pool.query(
        `UPDATE ${tabla} SET ${sets} WHERE id = ?`,
        [...columnas.map((c) => datos[c]), req.params.id]
      );
      const [rows] = await pool.query(
        `SELECT ${select} FROM ${tabla} WHERE id = ?`,
        [req.params.id]
      );
      res.json({ ok: true, data: rows[0] });
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ ok: false, message: 'Ese valor ya existe.' });
      }
      throw e;
    }
  }

  async function eliminar(req, res) {
    const [r] = await pool.query(`DELETE FROM ${tabla} WHERE id = ?`, [req.params.id]);
    if (!r.affectedRows) {
      return res.status(404).json({ ok: false, message: 'Registro no encontrado.' });
    }
    res.json({ ok: true, message: 'Registro eliminado.' });
  }

  return { listar, ver, crear, actualizar, eliminar };
}

module.exports = {
  crud,
  textoReq,
  textoOpc,
  correo,
  numero,
  numeroOpc,
  fechaOpc,
  enumo
};