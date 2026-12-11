const {
  crud, textoReq, textoOpc, numero, numeroOpc, enumo
} = require('./generico.controller');

module.exports = crud({
  tabla: 'cajas',
  campos: [
    'nombre', 'usuario_id', 'base_inicial', 'efectivo_contado',
    'monedas_contado', 'nequi_contado', 'helados_contado',
    'diferencia', 'diferencia_nequi', 'entregado_a', 'observaciones', 'estado'
  ],
  obligatorios: ['nombre', 'base_inicial'],
  defectos: { estado: 'abierta' },
  busqueda: ['nombre', 'entregado_a'],
  validadores: {
    nombre: textoReq('nombre'),
    usuario_id: numeroOpc('usuario_id', { entero: true, min: 1 }),
    base_inicial: numero('base_inicial'),
    efectivo_contado: numeroOpc('efectivo_contado'),
    monedas_contado: numeroOpc('monedas_contado'),
    nequi_contado: numeroOpc('nequi_contado'),
    helados_contado: numeroOpc('helados_contado'),
    diferencia: numeroOpc('diferencia'),
    diferencia_nequi: numeroOpc('diferencia_nequi'),
    entregado_a: textoOpc,
    observaciones: textoOpc,
    estado: enumo('estado', ['abierta', 'cerrada'])
  }
});