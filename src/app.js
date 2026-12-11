require('express-async-errors');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { corsOrigin } = require('./config/env');
const { pool } = require('./config/db');

const app = express();

app.use(helmet());
app.use(cors({ origin: corsOrigin }));
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/v1/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true, service: 'drogueria-api', db: 'conectada' });
});

app.use('/api/v1/auth', require('./routes/auth.routes'));
app.use('/api/v1', require('./routes/modulos.routes'));

app.use((req, res) => {
  res.status(404).json({ ok: false, message: 'Ruta no encontrada.' });
});

app.use((err, req, res, next) => {
  console.error(err);

  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      ok: false,
      message: 'El ID relacionado no existe. Revisa el proveedor, usuario o caja.'
    });
  }

  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(400).json({
      ok: false,
      message: 'No se puede eliminar: tiene registros relacionados.'
    });
  }

  res.status(err.status || 500).json({
    ok: false,
    message: err.message || 'Error interno.'
  });
});

module.exports = app;
