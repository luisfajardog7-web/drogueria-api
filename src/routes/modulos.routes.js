const router = require('express').Router();
const { requiereAuth } = require('../middlewares/auth');
const { soloAdmin, operacion, clienteOOperacion, todos } = require('../middlewares/roles');

router.use(requiereAuth);

/* Productos: todos los roles autenticados pueden ver; solo admin/farmacéutico escriben. */
const productos = require('../controllers/productos.controller');
router.get('/productos', todos, productos.listar);
router.get('/productos/:id', todos, productos.ver);
router.post('/productos', operacion, productos.crear);
router.put('/productos/:id', operacion, productos.actualizar);
router.delete('/productos/:id', soloAdmin, productos.eliminar);

/* Módulos internos: solo admin/farmacéutico. */
function montarInterno(ruta, ctrl) {
  router.get('/' + ruta, operacion, ctrl.listar);
  router.get('/' + ruta + '/:id', operacion, ctrl.ver);
  router.post('/' + ruta, operacion, ctrl.crear);
  router.put('/' + ruta + '/:id', operacion, ctrl.actualizar);
  router.delete('/' + ruta + '/:id', soloAdmin, ctrl.eliminar);
}

montarInterno('clientes', require('../controllers/clientes.controller'));
montarInterno('proveedores', require('../controllers/proveedores.controller'));
montarInterno('facturas', require('../controllers/facturas.controller'));
montarInterno('cajas', require('../controllers/cajas.controller'));

/* Usuarios: solo administrador. */
const usuarios = require('../controllers/usuarios.controller');
router.get('/usuarios', soloAdmin, usuarios.listar);
router.get('/usuarios/:id', soloAdmin, usuarios.ver);
router.post('/usuarios', soloAdmin, usuarios.crear);
router.put('/usuarios/:id', soloAdmin, usuarios.actualizar);
router.delete('/usuarios/:id', soloAdmin, usuarios.eliminar);

/* PQRS: cliente puede crear y ver las suyas; admin/farmacéutico gestionan todas. */
const pqrs = require('../controllers/pqrs.controller');
router.get('/pqrs', clienteOOperacion, pqrs.listar);
router.get('/pqrs/:id', clienteOOperacion, pqrs.ver);
router.post('/pqrs', clienteOOperacion, pqrs.crear);
router.put('/pqrs/:id', operacion, pqrs.actualizar);
router.delete('/pqrs/:id', soloAdmin, pqrs.eliminar);

/* Pedidos: cliente puede crear y ver los suyos; admin/farmacéutico gestionan todos. */
const pedidos = require('../controllers/pedidos.controller');
router.get('/pedidos', clienteOOperacion, pedidos.listar);
router.get('/pedidos/:id', clienteOOperacion, pedidos.ver);
router.post('/pedidos', clienteOOperacion, pedidos.crear);
router.put('/pedidos/:id', clienteOOperacion, pedidos.actualizar);
router.delete('/pedidos/:id', soloAdmin, pedidos.eliminar);

/* Reportes: solo admin/farmacéutico. */
router.get('/reportes/ventas', operacion, require('../controllers/reportes.controller').ventas);

module.exports = router;