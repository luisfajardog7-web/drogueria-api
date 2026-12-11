/* ============================================================================
   Permisos por rol
   ========================================================================== */

function tieneRol(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({
        ok: false,
        message: 'Debes iniciar sesión.'
      });
    }

    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({
        ok: false,
        message: 'No tienes permiso para realizar esta acción.'
      });
    }

    next();
  };
}

const soloAdmin = tieneRol('administrador');
const operacion = tieneRol('administrador', 'farmaceutico');
const clienteOOperacion = tieneRol('administrador', 'farmaceutico', 'cliente');
const todos = tieneRol('administrador', 'farmaceutico', 'proveedor', 'cliente');

module.exports = {
  tieneRol,
  soloAdmin,
  operacion,
  clienteOOperacion,
  todos
};