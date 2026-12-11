const { crud, textoReq, textoOpc, correo } = require('./generico.controller');

module.exports = crud({
  tabla: 'clientes',
  campos: ['nombre', 'identificacion', 'telefono', 'email', 'direccion'],
  obligatorios: ['nombre'],
  busqueda: ['nombre', 'identificacion', 'telefono'],
  validadores: {
    nombre: textoReq('nombre'),
    identificacion: textoOpc,
    telefono: textoOpc,
    email: correo,
    direccion: textoOpc
  }
});