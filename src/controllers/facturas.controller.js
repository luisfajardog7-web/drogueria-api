const {
  crud, textoReq, textoOpc, numero, numeroOpc, fechaOpc, enumo
} = require('./generico.controller');

module.exports = crud({
  tabla: 'facturas_proveedor',
  campos: ['proveedor_id', 'numero', 'fecha', 'monto', 'estado', 'fecha_pago', 'foto', 'notas'],
  obligatorios: ['numero', 'monto', 'proveedor_id'],
  defectos: {
    estado: 'pendiente',
    fecha: () => new Date().toISOString().slice(0, 10)
  },
  busqueda: ['numero', 'notas'],
  validadores: {
    proveedor_id: numeroOpc('proveedor_id', { entero: true, min: 1 }),
    numero: textoReq('numero'),
    fecha: fechaOpc('fecha'),
    monto: numero('monto'),
    estado: enumo('estado', ['pendiente', 'pagada']),
    fecha_pago: fechaOpc('fecha_pago'),
    foto: textoOpc,
    notas: textoOpc
  }
});