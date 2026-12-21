/* Loads a .sql file into MySQL using the login in server/.env.  usage: node load-sql.js <file.sql> */
const fs = require('fs'), path = require('path'), mysql = require('mysql2/promise');
for (const l of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m) process.env[m[1]] = m[2]; }
(async () => {
  const c = await mysql.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true });
  const db = process.env.DB_NAME || 'Hospital';
  const [have] = await c.query('SELECT COUNT(*) n FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [db]);
  if (have[0].n > 0) {
    const [[p]] = await c.query(`SELECT COUNT(*) n FROM \`${db}\`.patient`).catch(() => [[{ n: 0 }]]);
    console.log(`Database ${db} already has ${have[0].n} tables and ${p.n} patients. Not loading again.`); await c.end(); return;
  }
  await c.query(fs.readFileSync(process.argv[2], 'utf8'));
  const [rows] = await c.query(`SELECT TABLE_NAME t, TABLE_ROWS r FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`, [db]);
  console.log('Loaded:', rows.map((r) => r.t).join(', ')); await c.end();
})().catch((e) => { console.error('ERROR', e.code || '', e.sqlMessage || e.message); process.exit(1); });
