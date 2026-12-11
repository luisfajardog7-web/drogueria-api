const { crud, textoReq, textoOpc, correo } = require('./generico.controller');

module.exports = crud({
  tabla: 'proveedores',
  campos: ['nombre', 'nit', 'telefono', 'email', 'direccion', 'factura_foto'],
  obligatorios: ['nombre'],
  busqueda: ['nombre', 'nit', 'telefono'],
  validadores: {
    nombre: textoReq('nombre'),
    nit: textoOpc,
    telefono: textoOpc,
    email: correo,
    direccion: textoOpc,
    factura_foto: textoOpc
  }
});