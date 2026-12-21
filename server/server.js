/* =========================================================================
   AhmedCare OS · local server
   Serves the app and a small REST API on top of your MySQL "Hospital" database.
     GET    /api/{table}        all rows
     POST   /api/{table}        insert, returns the saved row
     PUT    /api/{table}/{id}   update
     DELETE /api/{table}/{id}   delete
     POST   /api/_sql           run statements from the SQL console on MySQL
   Settings come from server/.env (copy .env.example). Listens on 127.0.0.1 only.
   ========================================================================= */
const http = require('http');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

/* ---------- settings ---------- */
const envFile = path.join(__dirname, '.env');
const fromEnv = {};
/* read server/.env again on every (re)connect, so a changed password works without a restart */
function loadEnv() {
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) fromEnv[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const env = (k, d) => process.env[k] ?? fromEnv[k] ?? d;
const CFG = {};
function readCfg() {
  loadEnv();
  Object.assign(CFG, { host: env('DB_HOST', '127.0.0.1'), port: +env('DB_PORT', 3306), user: env('DB_USER', 'root'), password: env('DB_PASSWORD', ''), database: env('DB_NAME', 'Hospital') });
}
readCfg();
const PORT = +env('PORT', 5180);
const ROOT = path.resolve(__dirname, '..');

/* ---------- the app's display values <-> your ENUM values ---------- */
const ENUMS = {
  'patient.gender': { male: 'Male', female: 'Female' },
  'appointment.status': { scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled', 'no show': 'No-show' },
  'admission.status': { admitted: 'Admitted', discharge: 'Discharged' },
  'invoice.status': { unpaid: 'Pending', paid: 'Paid', cancelled: 'Cancelled' },
};
const OVERDUE_DAYS = 30;
const toApp = (t, row) => {
  for (const [k, map] of Object.entries(ENUMS)) {
    const [tb, col] = k.split('.');
    if (tb === t && row[col] != null) row[col] = map[String(row[col]).toLowerCase()] || row[col];
  }
  /* an unpaid invoice older than 30 days is shown as overdue (still 'unpaid' in MySQL) */
  if (t === 'invoice' && row.status === 'Pending' && row.invoice_date && Date.now() - new Date(row.invoice_date.replace(' ', 'T')) > OVERDUE_DAYS * 864e5) row.status = 'Overdue';
  return row;
};
const toDb = (t, row) => {
  const out = {};
  for (const [col, v] of Object.entries(row)) {
    let val = v === '' ? null : v;
    const map = ENUMS[`${t}.${col}`];
    if (map && val != null) {
      if (t === 'invoice' && col === 'status' && val === 'Overdue') val = 'unpaid';
      else { const back = Object.entries(map).find(([, app]) => app === val); if (back) val = back[0]; }
    }
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val)) val = val.replace('T', ' ').slice(0, 19);
    out[col] = val;
  }
  return out;
};

/* ---------- database ---------- */
let pool, TABLES = {};
async function connect() {
  readCfg();
  if (pool) await pool.end().catch(() => {});
  pool = mysql.createPool({ ...CFG, dateStrings: true, decimalNumbers: true, connectionLimit: 8, charset: 'utf8mb4' });
  const [cols] = await pool.query(
    `SELECT TABLE_NAME t, COLUMN_NAME c, COLUMN_KEY k, EXTRA x FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? ORDER BY ORDINAL_POSITION`, [CFG.database]);
  TABLES = {};
  for (const r of cols) {
    const t = (TABLES[r.t] = TABLES[r.t] || { cols: [], pk: null });
    t.cols.push(r.c); if (r.k === 'PRI' && !t.pk) t.pk = r.c;
  }
  if (!Object.keys(TABLES).length) throw new Error(`Database "${CFG.database}" has no tables. Load Hospital_Complete_EN.sql into it first.`);
}
const table = (name) => { const t = TABLES[name]; if (!t) { const e = new Error(`Unknown table ${name}`); e.status = 404; throw e; } return t; };
const pick = (t, row) => Object.fromEntries(Object.entries(row).filter(([k]) => TABLES[t].cols.includes(k)));
const getRow = async (t, id) => { const [r] = await pool.query(`SELECT * FROM \`${t}\` WHERE \`${TABLES[t].pk}\` = ?`, [id]); return r[0] ? toApp(t, r[0]) : null; };

/* ---------- http ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };
const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
const readBody = (req) => new Promise((ok, bad) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 5e6) bad(new Error('Body too large')); }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { bad(e); } }); });

async function api(req, res, parts) {
  if (!pool) await connect();
  const [name, id] = parts;
  if (name === '_info') {
    const [[v]] = await pool.query('SELECT VERSION() AS v');
    return send(res, 200, { database: CFG.database, host: CFG.host, server: 'MySQL ' + v.v, tables: Object.keys(TABLES).length });
  }
  if (name === '_reload') { await connect(); return send(res, 200, { ok: true }); }
  if (name === '_sql' && req.method === 'POST') {
    const { sql } = await readBody(req);
    const conn = await pool.getConnection();
    try {
      await conn.query('START TRANSACTION');
      const out = [];
      for (const stmt of splitSql(sql)) {
        const [r] = await conn.query(stmt);
        out.push(Array.isArray(r) ? { rows: r.length } : { affected: r.affectedRows, insertId: r.insertId || null });
      }
      await conn.query('COMMIT');
      return send(res, 200, { results: out });
    } catch (e) { await conn.query('ROLLBACK').catch(() => {}); throw e; } finally { conn.release(); }
  }
  const t = table(name);
  if (req.method === 'GET' && !id) { const [rows] = await pool.query(`SELECT * FROM \`${name}\` ORDER BY \`${t.pk}\``); return send(res, 200, rows.map((r) => toApp(name, r))); }
  if (req.method === 'GET') return send(res, 200, await getRow(name, id));
  if (req.method === 'POST') {
    const row = pick(name, toDb(name, await readBody(req)));
    if (row[t.pk] == null) delete row[t.pk];
    const [r] = await pool.query(`INSERT INTO \`${name}\` SET ?`, [row]);
    return send(res, 201, await getRow(name, row[t.pk] ?? r.insertId));
  }
  if (req.method === 'PUT') {
    const row = pick(name, toDb(name, await readBody(req))); delete row[t.pk];
    await pool.query(`UPDATE \`${name}\` SET ? WHERE \`${t.pk}\` = ?`, [row, id]);
    return send(res, 200, await getRow(name, id));
  }
  if (req.method === 'DELETE') { await pool.query(`DELETE FROM \`${name}\` WHERE \`${t.pk}\` = ?`, [id]); return send(res, 204, ''); }
  send(res, 405, { error: 'Method not allowed' });
}

/* split a script on semicolons that are outside quotes and comments */
function splitSql(src) {
  const out = []; let cur = '', q = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (!q && c === '-' && n === '-') { while (i < src.length && src[i] !== '\n') i++; cur += '\n'; continue; }
    if (!q && c === '/' && n === '*') { i = src.indexOf('*/', i + 2); if (i < 0) break; i++; continue; }
    if (q) { cur += c; if (c === '\\') { cur += n; i++; } else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; cur += c; continue; }
    if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent));
    if (url.pathname === '/api-config.js') return send(res, 200, "window.AHMEDCARE_API = '/api';", TYPES['.js']);
    let file = path.normalize(path.join(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    const rel = path.relative(ROOT, file);
    if (rel.startsWith('..') || path.isAbsolute(rel) || /^(server|blender|node_modules)([\\/]|$)/i.test(rel)) return send(res, 404, 'Not found', 'text/plain');
    fs.readFile(file, (err, data) => err ? send(res, 404, 'Not found', 'text/plain') : send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream'));
  } catch (e) {
    const msg = e.code === 'ER_ACCESS_DENIED_ERROR' ? 'MySQL refused the login. Check DB_USER and DB_PASSWORD in server/.env.'
      : e.code === 'ER_BAD_DB_ERROR' ? `Database "${CFG.database}" does not exist. Load Hospital_Complete_EN.sql first.`
      : e.code === 'ECONNREFUSED' ? `Can't reach MySQL at ${CFG.host}:${CFG.port}. Is the MySQL80 service running?` : e.sqlMessage || e.message;
    if (e.code === 'ER_ACCESS_DENIED_ERROR' || e.code === 'ECONNREFUSED' || e.code === 'ER_BAD_DB_ERROR' || /has no tables/.test(e.message)) { const p = pool; pool = null; if (p) p.end().catch(() => {}); }
    send(res, e.status || (e.sqlMessage ? 400 : 500), { error: msg });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`AhmedCare OS on http://localhost:${PORT}  ·  MySQL ${CFG.user}@${CFG.host}:${CFG.port}/${CFG.database}`));
