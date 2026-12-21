/* =========================================================================
   AHMEDCARE · Data store
   Two interchangeable sources:
     • local  – demo data persisted in localStorage (works with zero backend)
     • api    – any REST backend:  GET /{table}  POST /{table}
                PUT /{table}/{id}  DELETE /{table}/{id}
   All rows are cached in memory so the UI stays instant either way.
   ========================================================================= */
(function () {
  const KEY = 'ahmedcare.db.v3';
  const CFG = 'ahmedcare.api';
  const LOG = 'ahmedcare.sqllog';
  const q = (v) => (v == null || v === '' ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
  const sqlInsert = (t, r) => { const keys = SCHEMA[t].fields.map((f) => f.key).filter((k) => r[k] != null && r[k] !== ''); return `INSERT INTO ${t} (${keys.join(', ')})
VALUES (${keys.map((k) => q(r[k])).join(', ')});`; };
  const sqlUpdate = (t, id, patch) => `UPDATE ${t}
SET ${Object.keys(patch).map((k) => `${k} = ${q(patch[k])}`).join(', ')}
WHERE ${SCHEMA[t].pk} = ${id};`;
  const sqlDelete = (t, id) => `DELETE FROM ${t}
WHERE ${SCHEMA[t].pk} = ${id};`;

  const Store = {
    data: {},
    index: {},
    listeners: new Set(),
    mode: 'local',
    apiBase: '',
    log: [],
    logListeners: new Set(),
    _batch: 0,
    _seq: 0,

    async init() {
      try { this.log = JSON.parse(localStorage.getItem(LOG) || '[]'); this._seq = this.log.reduce((m, e) => Math.max(m, e.id || 0), 0); } catch { this.log = []; }
      /* served by the AhmedCare server (server/server.js): always the user's MySQL database, never demo data */
      if (window.AHMEDCARE_API) {
        this.mode = 'api'; this.live = 'mysql'; this.apiBase = String(window.AHMEDCARE_API).replace(/\/$/, '');
        try {
          const info = await this._req('GET', '/_info'); this.dbInfo = info;
          const results = await Promise.all(SCHEMA_ORDER.map((t) => this._req('GET', `/${t}`)));
          SCHEMA_ORDER.forEach((t, i) => (this.data[t] = results[i]));
        } catch (e) {
          console.warn('MySQL unreachable', e); this.apiError = e.message || String(e);
          SCHEMA_ORDER.forEach((t) => (this.data[t] = []));
        }
        this.reindex();
        return;
      }
      const cfg = JSON.parse(localStorage.getItem(CFG) || 'null');
      if (cfg && cfg.base) {
        this.mode = 'api'; this.apiBase = cfg.base.replace(/\/$/, '');
        try {
          const results = await Promise.all(SCHEMA_ORDER.map((t) => this._req('GET', `/${t}`)));
          SCHEMA_ORDER.forEach((t, i) => (this.data[t] = Array.isArray(results[i]) ? results[i] : results[i].data || []));
          this.reindex();
          return;
        } catch (e) {
          console.warn('API unreachable, falling back to local data', e);
          this.mode = 'local'; this.apiError = e.message || String(e);
        }
      }
      /* a published copy (GitHub Pages) can carry a snapshot exported from MySQL: use it instead of demo data */
      if (window.AHMEDCARE_SNAPSHOT) {
        this.key = KEY + '.snapshot';
        try {
          const snap = await (await fetch(window.AHMEDCARE_SNAPSHOT, { cache: 'no-store' })).json();
          this.snapshot = snap.meta || {};
          const mine = JSON.parse(localStorage.getItem(this.key) || 'null');
          /* keep this browser's own edits, unless a newer snapshot has been published since */
          this.data = mine && mine.at === this.snapshot.exportedAt ? mine.data : snap.tables;
        } catch (e) { console.warn('Snapshot unavailable', e); this.snapshot = null; }
      }
      const saved = this.snapshot ? null : localStorage.getItem(KEY);
      if (this.snapshot) { /* loaded above */ }
      else if (saved) { try { this.data = JSON.parse(saved); } catch { this.data = generateSeed(); } }
      else this.data = generateSeed();
      SCHEMA_ORDER.forEach((t) => (this.data[t] = this.data[t] || []));
      /* SQL semantics: an empty value is NULL */
      SCHEMA_ORDER.forEach((t) => this.data[t].forEach((r) => Object.keys(r).forEach((k) => { if (r[k] === '') r[k] = null; })));
      this.reindex(); this.persist();
    },

    async _req(method, path, body) {
      const res = await fetch(this.apiBase + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      if (!res.ok) { let m = `${method} ${path} → ${res.status}`; try { const j = await res.json(); if (j && j.error) m = j.error; } catch (e) {} throw new Error(m); }
      const txt = await res.text();
      return txt ? JSON.parse(txt) : null;
    },

    persist() {
      if (this.mode !== 'local' || this._batch) return;
      if (this.snapshot) localStorage.setItem(this.key, JSON.stringify({ at: this.snapshot.exportedAt, data: this.data }));
      else localStorage.setItem(KEY, JSON.stringify(this.data));
    },

    /* ---------- SQL activity log: every write the app makes, as real SQL ---------- */
    addLog(sql, extra = {}) {
      const kind = (/^\s*(\w+)/.exec(sql) || [, 'SQL'])[1].toUpperCase();
      const e = Object.assign({ id: ++this._seq, ts: Date.now(), sql, kind, source: 'app' }, extra);
      this.log.unshift(e); if (this.log.length > 200) this.log.length = 200;
      try { localStorage.setItem(LOG, JSON.stringify(this.log.slice(0, 150))); } catch (_) { /* quota */ }
      this.logListeners.forEach((fn) => fn(e));
      return e;
    },
    onLog(fn) { this.logListeners.add(fn); return () => this.logListeners.delete(fn); },
    clearLog() { this.log = []; localStorage.removeItem(LOG); this.logListeners.forEach((fn) => fn(null)); },
    /* Run many writes as one unit: one save, one change event, one log line */
    async transaction(fn, statement, extra = {}) {
      this._batch++; const t0 = performance.now(); let ok = false;
      try { await fn(); ok = true; }
      finally {
        this._batch--;
        if (!this._batch) {
          this.persist();
          if (statement) this.addLog(statement, Object.assign({ source: 'console', ms: performance.now() - t0, failed: !ok }, extra));
          this.emit('*', 'bulk');
        }
      }
    },
    reindex(t) {
      (t ? [t] : SCHEMA_ORDER).forEach((name) => {
        const pk = SCHEMA[name].pk; const m = new Map();
        this.data[name].forEach((r) => m.set(+r[pk], r));
        this.index[name] = m;
      });
    },
    emit(t, kind, row) { this.listeners.forEach((fn) => fn(t, kind, row)); },
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },

    all(t) { return this.data[t] || []; },
    get(t, id) { return id == null || id === '' ? null : this.index[t].get(+id) || null; },
    where(t, field, value) { return this.all(t).filter((r) => +r[field] === +value); },
    count(t) { return this.all(t).length; },
    label(t, id, short) {
      const r = this.get(t, id); if (!r) return id == null || id === '' ? '—' : `#${id}`;
      return SCHEMA[t].display(r, this) || `#${id}`;
    },
    nextId(t) { const pk = SCHEMA[t].pk; return this.all(t).reduce((m, r) => Math.max(m, +r[pk] || 0), 0) + 1; },

    async insert(t, row) {
      const pk = SCHEMA[t].pk;
      let saved;
      row = Object.assign({}, row); Object.keys(row).forEach((k) => { if (row[k] === '') row[k] = null; });
      if (this.mode === 'api') saved = await this._req('POST', `/${t}`, row);
      saved = Object.assign({}, row, saved || {});
      if (saved[pk] == null) saved[pk] = this.nextId(t);
      this.data[t].push(saved); this.reindex(t);
      if (!this._batch) { this.persist(); this.addLog(sqlInsert(t, saved), { table: t }); this.emit(t, 'insert', saved); }
      return saved;
    },
    async update(t, id, patch) {
      const row = this.get(t, id); if (!row) throw new Error('Record not found');
      if (this.mode === 'api') await this._req('PUT', `/${t}/${id}`, Object.assign({}, row, patch));
      const diff = {}; Object.keys(patch).forEach((k) => { if (String(row[k] ?? '') !== String(patch[k] ?? '')) diff[k] = patch[k]; });
      Object.assign(row, patch);
      if (!this._batch) { this.persist(); if (Object.keys(diff).length) this.addLog(sqlUpdate(t, id, diff), { table: t }); this.emit(t, 'update', row); }
      return row;
    },
    references(t, id) {
      return SCHEMA_REFS[t].map(({ table, field }) => ({ table, field, rows: this.where(table, field, id) })).filter((x) => x.rows.length);
    },
    /* Every row a cascading delete would remove, grouped by table */
    cascadePlan(t, id) {
      const seen = new Map();
      const walk = (tb, rid) => SCHEMA_REFS[tb].forEach(({ table, field }) => this.where(table, field, rid).forEach((r) => {
        const k = table + ':' + r[SCHEMA[table].pk]; if (seen.has(k)) return; seen.set(k, table); walk(table, r[SCHEMA[table].pk]);
      }));
      walk(t, id);
      const counts = {}; seen.forEach((tb) => (counts[tb] = (counts[tb] || 0) + 1));
      return counts;
    },
    async remove(t, id, { cascade = false } = {}) {
      if (!this.get(t, id)) return;
      const refs = this.references(t, id);
      if (refs.length && !cascade) { const e = new Error('Record is referenced'); e.refs = refs; throw e; }
      const tx = cascade && refs.length && !this._batch && !this._inCascade;
      if (tx) { this._inCascade = true; this.addLog('START TRANSACTION;', { table: t }); }
      try { if (cascade) for (const r of refs) for (const row of r.rows.slice()) await this.remove(r.table, row[SCHEMA[r.table].pk], { cascade: true }); }
      finally { if (tx) this._inCascade = false; }
      if (this.mode === 'api') await this._req('DELETE', `/${t}/${id}`);
      const pk = SCHEMA[t].pk;
      this.data[t] = this.data[t].filter((r) => +r[pk] !== +id);
      this.reindex(t);
      if (!this._batch) { this.persist(); this.addLog(sqlDelete(t, id), { table: t }); if (tx) this.addLog('COMMIT;', { table: t }); this.emit(t, 'delete', { [pk]: id }); }
    },

    /* reload every table from MySQL (after the SQL console changes data) */
    async reloadAll() {
      const results = await Promise.all(SCHEMA_ORDER.map((t) => this._req('GET', `/${t}`)));
      SCHEMA_ORDER.forEach((t, i) => (this.data[t] = results[i]));
      this.reindex(); this.emit('*', 'bulk');
    },
    resetDemo() { if (this.snapshot) { localStorage.removeItem(this.key); location.reload(); return; } localStorage.removeItem(KEY); this.data = generateSeed(); this.reindex(); this.persist(); this.emit('*', 'reset'); },
    setApi(base) { if (base) localStorage.setItem(CFG, JSON.stringify({ base })); else localStorage.removeItem(CFG); },
    getApi() { return (JSON.parse(localStorage.getItem(CFG) || 'null') || {}).base || ''; },

    exportJSON() { return JSON.stringify(this.data, null, 2); },
    importJSON(text) {
      const obj = JSON.parse(text);
      SCHEMA_ORDER.forEach((t) => { if (!Array.isArray(obj[t])) throw new Error(`Missing table "${t}"`); });
      this.data = obj; this.reindex(); this.persist(); this.emit('*', 'reset');
    },
    /* Produces MySQL-compatible DDL + INSERTs for the whole database */
    exportSQL() {
      const q = (v) => (v == null || v === '' ? 'NULL' : typeof v === 'number' ? v : `'${String(v).replace(/'/g, "''")}'`);
      const sqlType = { pk: 'INT AUTO_INCREMENT PRIMARY KEY', int: 'INT', fk: 'INT NOT NULL', text: 'VARCHAR(255)', select: 'VARCHAR(50)', phone: 'VARCHAR(30)', email: 'VARCHAR(120)', textarea: 'TEXT', money: 'DECIMAL(10,2)', date: 'DATE', time: 'TIME', datetime: 'DATETIME' };
      const order = ['buildings', 'floors', 'department', 'room', 'patient', 'employee', 'appointment', 'medicalrecord', 'prescription', 'medicine', 'prescriptionitem', 'admission', 'invoice', 'laboratory'];
      let out = '-- AhmedCare OS export · ' + new Date().toISOString() + '\nSET FOREIGN_KEY_CHECKS = 0;\n\n';
      order.forEach((t) => {
        const s = SCHEMA[t];
        const cols = s.fields.map((f) => `  \`${f.key}\` ${sqlType[f.type]}`);
        s.fields.filter((f) => f.type === 'fk').forEach((f) => cols.push(`  FOREIGN KEY (\`${f.key}\`) REFERENCES \`${f.ref}\`(\`${SCHEMA[f.ref].pk}\`)`));
        out += `CREATE TABLE IF NOT EXISTS \`${t}\` (\n${cols.join(',\n')}\n);\n`;
        const rows = this.all(t);
        if (rows.length) {
          out += `INSERT INTO \`${t}\` (${s.fields.map((f) => '`' + f.key + '`').join(', ')}) VALUES\n`;
          out += rows.map((r) => '  (' + s.fields.map((f) => q(r[f.key])).join(', ') + ')').join(',\n') + ';\n';
        }
        out += '\n';
      });
      return out + 'SET FOREIGN_KEY_CHECKS = 1;\n';
    },
  };
  window.Store = Store;
})();
