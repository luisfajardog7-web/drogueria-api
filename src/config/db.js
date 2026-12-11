const mysql = require('mysql2/promise');
const { db } = require('./env');

const pool = mysql.createPool({
  host: db.host,
  port: db.port,
  user: db.user,
  password: db.password,
  database: db.database,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

async function probarConexion() {
  const conn = await pool.getConnection();
  await conn.query('SELECT 1');
  conn.release();
}

module.exports = { pool, probarConexion };