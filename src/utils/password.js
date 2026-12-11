const bcrypt = require('bcryptjs');

function cifrar(texto) {
  return bcrypt.hashSync(texto, 10);
}

function verificar(texto, hash) {
  const hashNormalizado = String(hash).replace(/^\$2y\$/, '$2a$');
  return bcrypt.compareSync(texto, hashNormalizado);
}

module.exports = { cifrar, verificar };