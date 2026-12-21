/* Exports every table of the MySQL Hospital database to data/hospital.json,
   for the published website (GitHub Pages), which can't reach your MySQL.
   Needs the server running (npm start). usage: node export-snapshot.js [port] */
const fs = require('fs'), path = require('path');
const TABLES = ['patient', 'appointment', 'medicalrecord', 'prescription', 'admission', 'laboratory',
  'employee', 'department', 'medicine', 'prescriptionitem', 'invoice', 'buildings', 'floors', 'room'];
const base = `http://127.0.0.1:${process.argv[2] || 5180}/api/`;
(async () => {
  const info = await (await fetch(base + '_info')).json();
  if (info.error) throw new Error(info.error);
  const tables = {};
  for (const t of TABLES) {
    const rows = await (await fetch(base + t)).json();
    if (!Array.isArray(rows)) throw new Error(`${t}: ${rows.error || 'unexpected answer'}`);
    tables[t] = rows;
  }
  const meta = { exportedAt: new Date().toISOString(), database: info.database, server: info.server,
    rows: Object.values(tables).reduce((a, r) => a + r.length, 0) };
  const out = path.join(__dirname, '..', 'data', 'hospital.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ meta, tables }));
  console.log(`Exported ${meta.rows} rows from ${info.database} to data/hospital.json`);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
