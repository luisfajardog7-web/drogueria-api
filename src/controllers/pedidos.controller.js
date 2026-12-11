const { pool } = require('../config/db');

const ESTADOS = ['pending', 'confirmado', 'enviado', 'entregado', 'cancelado'];
const PRESENTACIONES = ['unidad', 'caja'];

function texto(valor) {
  return String(valor ?? '').trim();
}

function entero(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isInteger(n) ? n : null;
}

function dinero(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

function esCliente(req) {
  return req.usuario.rol === 'cliente';
}

function esOperacion(req) {
  return req.usuario.rol === 'administrador' || req.usuario.rol === 'farmaceutico';
}

function normalizarItems(items) {
  const salida = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i] || {};
    const productoId = entero(item.producto_id);
    const cantidad = entero(item.cantidad);
    const presentacion = texto(item.presentacion || 'unidad').toLowerCase();

    if (!productoId || productoId < 1) {
      return { error: `Item ${i + 1}: el producto no es válido.` };
    }
    if (!cantidad || cantidad < 1 || cantidad > 999) {
      return { error: `Item ${i + 1}: la cantidad debe ser un entero entre 1 y 999.` };
    }
    if (!PRESENTACIONES.includes(presentacion)) {
      return { error: `Item ${i + 1}: la presentación debe ser "unidad" o "caja".` };
    }

    salida.push({ productoId, cantidad, presentacion });
  }

  return { items: salida };
}

async function consultarPedido(id) {
  const [rows] = await pool.query(
    `SELECT p.*, u.nombre AS usuario_nombre, u.email AS usuario_email
       FROM pedidos p
       LEFT JOIN usuarios u ON u.id = p.usuario_id
      WHERE p.id = ?`,
    [id]
  );

  if (!rows.length) return null;

  const [detalle] = await pool.query(
    `SELECT d.*, pr.nombre AS producto_nombre
       FROM detalle_pedido d
       LEFT JOIN productos pr ON pr.id = d.producto_id
      WHERE d.pedido_id = ?
      ORDER BY d.id`,
    [id]
  );

  return { ...rows[0], detalle };
}

async function listar(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;

  const condiciones = [];
  const params = [];

  const search = texto(req.query.search);
  if (search) {
    condiciones.push('(p.cliente LIKE ? OR p.metodo_pago LIKE ? OR CAST(p.id AS CHAR) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (req.query.estado !== undefined && texto(req.query.estado) !== '') {
    const estado = texto(req.query.estado).toLowerCase();
    if (!ESTADOS.includes(estado)) {
      return res.status(400).json({ ok: false, message: 'Estado de pedido no válido.' });
    }
    condiciones.push('p.estado = ?');
    params.push(estado);
  }

  if (esCliente(req)) {
    condiciones.push('p.usuario_id = ?');
    params.push(req.usuario.id);
  }

  const where = condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '';

  const [rows] = await pool.query(
    `SELECT p.*, u.nombre AS usuario_nombre,
            (SELECT COUNT(*) FROM detalle_pedido d WHERE d.pedido_id = p.id) AS items
       FROM pedidos p
       LEFT JOIN usuarios u ON u.id = p.usuario_id
       ${where}
      ORDER BY p.id DESC
      LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM pedidos p ${where}`,
    params
  );

  res.json({
    ok: true,
    data: rows,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

async function ver(req, res) {
  const pedido = await consultarPedido(req.params.id);

  if (!pedido) {
    return res.status(404).json({ ok: false, message: 'Pedido no encontrado.' });
  }

  if (esCliente(req) && Number(pedido.usuario_id) !== Number(req.usuario.id)) {
    return res.status(403).json({
      ok: false,
      message: 'No tienes permiso para ver este pedido.'
    });
  }

  res.json({ ok: true, data: pedido });
}

async function crear(req, res) {
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (!items.length) {
    return res.status(400).json({
      ok: false,
      message: 'Debes agregar al menos un producto al pedido.'
    });
  }
  if (items.length > 50) {
    return res.status(400).json({
      ok: false,
      message: 'El pedido no puede tener más de 50 líneas.'
    });
  }

  const norm = normalizarItems(items);
  if (norm.error) {
    return res.status(400).json({ ok: false, message: norm.error });
  }

  const metodoPago = texto(req.body.metodo_pago || 'efectivo').toLowerCase();
  if (!metodoPago || metodoPago.length > 20) {
    return res.status(400).json({ ok: false, message: 'Método de pago no válido.' });
  }

  const comprobante = texto(req.body.comprobante_pago) || null;
  if (comprobante && comprobante.length > 255) {
    return res.status(400).json({ ok: false, message: 'El comprobante es demasiado largo.' });
  }

  let usuarioId = req.usuario.id;
  let estado = 'pending';
  let clienteNombre = null;

  if (esOperacion(req)) {
    if (texto(req.body.usuario_id) !== '') {
      usuarioId = entero(req.body.usuario_id);
      if (!usuarioId) {
        return res.status(400).json({ ok: false, message: 'usuario_id no válido.' });
      }
    }

    if (req.body.estado !== undefined) {
      estado = texto(req.body.estado).toLowerCase();
      if (!ESTADOS.includes(estado)) {
        return res.status(400).json({ ok: false, message: 'Estado de pedido no válido.' });
      }
    }

    clienteNombre = texto(req.body.cliente) || null;
  }

  let cajaId = null;
  if (req.body.caja_id !== undefined && req.body.caja_id !== null && texto(req.body.caja_id) !== '') {
    cajaId = entero(req.body.caja_id);
    if (!cajaId) {
      return res.status(400).json({ ok: false, message: 'caja_id no válido.' });
    }
  }

  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [usuarios] = await conn.query(
      'SELECT id, nombre FROM usuarios WHERE id = ?',
      [usuarioId]
    );

    if (!usuarios.length) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: 'El usuario del pedido no existe.' });
    }

    if (!clienteNombre) clienteNombre = usuarios[0].nombre;
    if (clienteNombre.length > 150) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: 'El nombre del cliente es demasiado largo.' });
    }

    const ids = [...new Set(norm.items.map((i) => i.productoId))];
    const [productos] = await conn.query(
      `SELECT id, nombre, precio, precio_caja, unidades_por_caja, stock
         FROM productos
        WHERE id IN (?)
        FOR UPDATE`,
      [ids]
    );

    const mapa = new Map(productos.map((p) => [Number(p.id), p]));
    const restante = new Map(productos.map((p) => [Number(p.id), Number(p.stock) || 0]));
    const lineas = [];
    let total = 0;

    for (const item of norm.items) {
      const p = mapa.get(item.productoId);

      if (!p) {
        await conn.rollback();
        return res.status(400).json({
          ok: false,
          message: `El producto ${item.productoId} no existe.`
        });
      }

      const upc = Number(p.unidades_por_caja) > 0 ? Number(p.unidades_por_caja) : 1;
      let unidades;
      let precioUnitario;

      if (item.presentacion === 'caja') {
        unidades = item.cantidad * upc;
        precioUnitario = p.precio_caja !== null && p.precio_caja !== undefined
          ? dinero(p.precio_caja)
          : dinero(Number(p.precio) * upc);
      } else {
        unidades = item.cantidad;
        precioUnitario = dinero(p.precio);
      }

      const disponible = restante.get(item.productoId);
      if (unidades > disponible) {
        await conn.rollback();
        return res.status(400).json({
          ok: false,
          message: `Stock insuficiente de "${p.nombre}". Disponible: ${disponible}, solicitado: ${unidades}.`
        });
      }

      restante.set(item.productoId, disponible - unidades);

      const subtotal = dinero(precioUnitario * item.cantidad);
      total = dinero(total + subtotal);

      lineas.push({
        productoId: item.productoId,
        cantidad: item.cantidad,
        presentacion: item.presentacion,
        unidades,
        precioUnitario,
        subtotal
      });
    }

    let pagoCon = null;
    if (req.body.pago_con !== undefined && texto(req.body.pago_con) !== '') {
      pagoCon = Number(req.body.pago_con);
      if (!Number.isFinite(pagoCon) || pagoCon < 0) {
        await conn.rollback();
        return res.status(400).json({ ok: false, message: 'El valor pagado no es válido.' });
      }
      pagoCon = dinero(pagoCon);
      if (pagoCon < total) {
        await conn.rollback();
        return res.status(400).json({
          ok: false,
          message: `El valor pagado (${pagoCon}) es menor al total (${total}).`
        });
      }
    }

    const cambio = pagoCon === null ? null : dinero(pagoCon - total);

    const [pedido] = await conn.query(
      `INSERT INTO pedidos
        (usuario_id, cliente, fecha_total, estado, metodo_pago, caja_id, total, pago_con, cambio, comprobante_pago)
       VALUES (?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?)`,
      [usuarioId, clienteNombre, estado, metodoPago, cajaId, total, pagoCon, cambio, comprobante]
    );

    for (const linea of lineas) {
           await conn.query(
        `INSERT INTO detalle_pedido
          (pedido_id, producto_id, cantidad, presentacion, unidades, precio_unitario)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          pedido.insertId,
          linea.productoId,
          linea.cantidad,
          linea.presentacion,
          linea.unidades,
          linea.precioUnitario
        ]
      );
    }

    for (const [productoId, saldo] of restante) {
      const original = Number(mapa.get(productoId).stock) || 0;
      if (saldo !== original) {
        await conn.query('UPDATE productos SET stock = ? WHERE id = ?', [saldo, productoId]);
      }
    }

    await conn.commit();

    const data = await consultarPedido(pedido.insertId);
    res.status(201).json({ ok: true, data });
  } catch (e) {
    if (conn) {
      try { await conn.rollback(); } catch (_) { /* nada */ }
    }
    throw e;
  } finally {
    if (conn) conn.release();
  }
}

async function actualizar(req, res) {
  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT * FROM pedidos WHERE id = ? FOR UPDATE', [req.params.id]);

    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Pedido no encontrado.' });
    }

    const actual = rows[0];
    
    if (esCliente(req)) {
      if (Number(actual.usuario_id) !== Number(req.usuario.id)) {
        await conn.rollback();
        return res.status(403).json({
          ok: false,
          message: 'No tienes permiso para modificar este pedido.'
        });
      }

      const estadoSolicitado = texto(req.body.estado).toLowerCase();

      if (estadoSolicitado !== 'cancelado') {
        await conn.rollback();
        return res.status(403).json({
          ok: false,
          message: 'Solo puedes cancelar tu pedido.'
        });
      }

      if (!['pending', 'confirmado'].includes(actual.estado)) {
        await conn.rollback();
        return res.status(400).json({
          ok: false,
          message: 'Este pedido ya no se puede cancelar.'
        });
      }

      req.body = { estado: 'cancelado' };
    }

    const estadoAnterior = actual.estado;

    let estado = estadoAnterior;
    if (req.body.estado !== undefined) {
      estado = texto(req.body.estado).toLowerCase();
      if (!ESTADOS.includes(estado)) {
        await conn.rollback();
        return res.status(400).json({ ok: false, message: 'Estado de pedido no válido.' });
      }
    }

    const metodoPago = req.body.metodo_pago !== undefined
      ? texto(req.body.metodo_pago).toLowerCase()
      : actual.metodo_pago;

    if (!metodoPago || metodoPago.length > 20) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: 'Método de pago no válido.' });
    }

    let cajaId = actual.caja_id === null ? null : Number(actual.caja_id);
    if (req.body.caja_id !== undefined) {
      if (req.body.caja_id === null || texto(req.body.caja_id) === '') {
        cajaId = null;
      } else {
        cajaId = entero(req.body.caja_id);
        if (!cajaId) {
          await conn.rollback();
          return res.status(400).json({ ok: false, message: 'caja_id no válido.' });
        }
      }
    }

    const clienteNombre = req.body.cliente !== undefined
      ? texto(req.body.cliente)
      : actual.cliente;

    if (!clienteNombre || clienteNombre.length > 150) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: 'El nombre del cliente no es válido.' });
    }

    const comprobante = req.body.comprobante_pago !== undefined
      ? (texto(req.body.comprobante_pago) || null)
      : actual.comprobante_pago;

    if (comprobante && comprobante.length > 255) {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: 'El comprobante es demasiado largo.' });
    }

    let pagoCon = actual.pago_con === null ? null : Number(actual.pago_con);
    if (req.body.pago_con !== undefined) {
      if (texto(req.body.pago_con) === '' || req.body.pago_con === null) {
        pagoCon = null;
      } else {
        pagoCon = Number(req.body.pago_con);
        if (!Number.isFinite(pagoCon) || pagoCon < 0) {
          await conn.rollback();
          return res.status(400).json({ ok: false, message: 'El valor pagado no es válido.' });
        }
        pagoCon = dinero(pagoCon);
      }
    }

    const total = Number(actual.total) || 0;
    if (pagoCon !== null && pagoCon < total) {
      await conn.rollback();
      return res.status(400).json({
        ok: false,
        message: `El valor pagado (${pagoCon}) es menor al total (${dinero(total)}).`
      });
    }

    const cambio = pagoCon === null ? null : dinero(pagoCon - total);

    if (estado === 'cancelado' && estadoAnterior !== 'cancelado') {
      const [detalle] = await conn.query(
        'SELECT producto_id, unidades FROM detalle_pedido WHERE pedido_id = ?',
        [actual.id]
      );

      for (const d of detalle) {
        await conn.query(
          'UPDATE productos SET stock = COALESCE(stock, 0) + ? WHERE id = ?',
          [d.unidades, d.producto_id]
        );
      }
    } else if (estado !== 'cancelado' && estadoAnterior === 'cancelado') {
      const [detalle] = await conn.query(
        `SELECT d.producto_id, d.unidades, p.nombre, p.stock
           FROM detalle_pedido d
           LEFT JOIN productos p ON p.id = d.producto_id
          WHERE d.pedido_id = ?
          FOR UPDATE`,
        [actual.id]
      );

      for (const d of detalle) {
        const disponible = Number(d.stock) || 0;
        if (Number(d.unidades) > disponible) {
          await conn.rollback();
          return res.status(400).json({
            ok: false,
            message: `No se puede reactivar: stock insuficiente de "${d.nombre}".`
          });
        }
        await conn.query('UPDATE productos SET stock = stock - ? WHERE id = ?', [
          d.unidades,
          d.producto_id
        ]);
      }
    }

    await conn.query(
      `UPDATE pedidos
          SET cliente = ?, estado = ?, metodo_pago = ?, caja_id = ?,
              pago_con = ?, cambio = ?, comprobante_pago = ?
        WHERE id = ?`,
      [clienteNombre, estado, metodoPago, cajaId, pagoCon, cambio, comprobante, actual.id]
    );

    await conn.commit();

    const data = await consultarPedido(actual.id);
    res.json({ ok: true, data });
  } catch (e) {
    if (conn) {
      try { await conn.rollback(); } catch (_) { /* nada */ }
    }
    throw e;
  } finally {
    if (conn) conn.release();
  }
}

async function eliminar(req, res) {
  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT * FROM pedidos WHERE id = ? FOR UPDATE', [req.params.id]);

    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Pedido no encontrado.' });
    }

    const pedido = rows[0];

    if (pedido.estado !== 'cancelado') {
      const [detalle] = await conn.query(
        'SELECT producto_id, unidades FROM detalle_pedido WHERE pedido_id = ?',
        [pedido.id]
      );

      for (const d of detalle) {
        await conn.query(
          'UPDATE productos SET stock = COALESCE(stock, 0) + ? WHERE id = ?',
          [d.unidades, d.producto_id]
        );
      }
    }

    await conn.query('DELETE FROM detalle_pedido WHERE pedido_id = ?', [pedido.id]);
    await conn.query('DELETE FROM pedidos WHERE id = ?', [pedido.id]);

    await conn.commit();

    res.json({ ok: true, message: 'Pedido eliminado y stock restaurado.' });
  } catch (e) {
    if (conn) {
      try { await conn.rollback(); } catch (_) { /* nada */ }
    }
    throw e;
  } finally {
    if (conn) conn.release();
  }
}

module.exports = { listar, ver, crear, actualizar, eliminar };