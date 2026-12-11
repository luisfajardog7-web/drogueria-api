const { pool } = require('../config/db');

async function ventas(req, res) {
  const desde = String(req.query.desde || '1970-01-01');
  const hasta = String(req.query.hasta || '2999-12-31');

  const [[pedidos]] = await pool.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS ingresos
       FROM pedidos
      WHERE DATE(fecha_total) BETWEEN ? AND ?`,
    [desde, hasta]
  );

  const [[facturas]] = await pool.query(
    'SELECT COUNT(*) AS total, COALESCE(SUM(monto), 0) AS monto FROM facturas_proveedor WHERE estado = \'pendiente\''
  );

  const [[bajo]] = await pool.query(
    'SELECT COUNT(*) AS total FROM productos WHERE stock <= 5'
  );

  const [[pendientes]] = await pool.query(
    'SELECT COUNT(*) AS total FROM pqrs WHERE estado = \'pendiente\''
  );

  const [top] = await pool.query(
    `SELECT p.nombre, SUM(d.cantidad) AS unidades, SUM(d.subtotal) AS total
       FROM detalle_pedido d
       JOIN productos p ON p.id = d.producto_id
      GROUP BY p.id, p.nombre
      ORDER BY unidades DESC
      LIMIT 5`
  );

  const [estados] = await pool.query(
    `SELECT estado, COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto
       FROM pedidos
      WHERE DATE(fecha_total) BETWEEN ? AND ?
      GROUP BY estado`,
    [desde, hasta]
  );

  res.json({
    ok: true,
    data: {
      desde,
      hasta,
      pedidos,
      facturasPendientes: facturas,
      productosStockBajo: bajo.total,
      pqrsPendientes: pendientes.total,
      topProductos: top,
      porEstado: estados
    }
  });
}

module.exports = { ventas };