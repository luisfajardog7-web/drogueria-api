const router = require('express').Router();
const {
  registrar,
  registrarPorAdmin,
  login,
  yo
} = require('../controllers/auth.controller');
const { requiereAuth } = require('../middlewares/auth');
const { soloAdmin } = require('../middlewares/roles');

/* Registro público: siempre crea CLIENTE. */
router.post('/register', registrar);

/* Solo administrador crea farmacéutico, proveedor u otro admin. */
router.post('/register-admin', requiereAuth, soloAdmin, registrarPorAdmin);

router.post('/login', login);
router.get('/me', requiereAuth, yo);

module.exports = router;