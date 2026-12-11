const app = require('./app');
const { port } = require('./config/env');
const { probarConexion } = require('./config/db');

(async () => {
  try {
    await probarConexion();
    console.log('MySQL conectada ✅');
    app.listen(port, () => console.log(`API en http://localhost:${port}`));
  } catch (e) {
    console.error('No conecta MySQL ❌', e.message);
    process.exit(1);
  }
})();