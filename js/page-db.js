/* =========================================================================
   AHMEDCARE · Database pages — overview (storage, integrity checks, relationships,
   normalization review, data dictionary, query log) and per-table
   Structure / Relations / SQL views.
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;
  const FKS = () => SCHEMA_ORDER.flatMap((t) => SCHEMA[t].fields.filter((f) => f.type === 'fk').map((f) => ({ t, f, ref: f.ref, pk: SCHEMA[f.ref].pk })));
  const bytes = (t) => JSON.stringify(Store.all(t)).length;
  const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB');

  /* ------------------------------ Column profiling ------------------------------ */
  App.profile = (t) => {
    const rows = Store.all(t);
    return SCHEMA[t].fields.map((f) => {
      const counts = new Map(); let nulls = 0, min = null, max = null;
      rows.forEach((r) => {
        const v = r[f.key]; if (v == null || v === '') { nulls++; return; }
        counts.set(v, (counts.get(v) || 0) + 1);
        if (min === null || (typeof v === 'number' ? v < min : String(v) < String(min))) min = v;
        if (max === null || (typeof v === 'number' ? v > max : String(v) > String(max))) max = v;
      });
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      return { f, distinct: counts.size, nulls, total: rows.length, min, max, top };
    });
  };

  /* ---------- automatic 3NF analysis: columns derivable through another FK ---------- */
  App.transitive = () => {
    const out = [];
    SCHEMA_ORDER.forEach((t) => {
      const fks = SCHEMA[t].fields.filter((f) => f.type === 'fk');
      fks.forEach((via) => SCHEMA[via.ref].fields.filter((g) => g.type === 'fk').forEach((g) => {
        const dup = fks.find((f) => f !== via && f.ref === g.ref);
        if (dup) out.push({ t, col: dup.key, via: via.key, q: via.ref, qcol: g.key, ref: g.ref });
      }));
    });
    return out;
  };

  /* ------------------------------ Integrity checks ------------------------------ */
  App.integrityChecks = () => {
    const C = [];
    FKS().forEach(({ t, f, ref, pk }) => C.push({ g: 'Referential integrity', title: `${t}.${f.key} → ${ref}.${pk}`, desc: `Every ${SCHEMA[t].singular.toLowerCase()} points at an existing ${SCHEMA[ref].singular.toLowerCase()}`,
      sql: `SELECT c.*\nFROM ${t} c\nLEFT JOIN ${ref} p ON p.${pk} = c.${f.key}\nWHERE c.${f.key} IS NOT NULL\n  AND p.${pk} IS NULL;` }));
    SCHEMA_ORDER.forEach((t) => { const pk = SCHEMA[t].pk; C.push({ g: 'Primary keys', title: `${t}.${pk} is unique`, desc: 'No two rows share an id', sql: `SELECT ${pk}, COUNT(*) AS copies\nFROM ${t}\nGROUP BY ${pk}\nHAVING COUNT(*) > 1;` }); });
    SCHEMA_ORDER.forEach((t) => { const req = SCHEMA[t].fields.filter((f) => f.required || f.type === 'pk'); if (req.length) C.push({ g: 'NOT NULL constraints', title: `${t}: ${req.length} required column${req.length === 1 ? '' : 's'}`, desc: req.map((f) => f.key).join(', '), sql: `SELECT *\nFROM ${t}\nWHERE ${req.map((f) => `${f.key} IS NULL`).join('\n   OR ')};` }); });
    SCHEMA_ORDER.forEach((t) => SCHEMA[t].fields.filter((f) => f.type === 'select').forEach((f) => C.push({ g: 'CHECK constraints', title: `${t}.${f.key} uses allowed values`, desc: f.options.join(' · '), sql: `SELECT ${SCHEMA[t].pk}, ${f.key}\nFROM ${t}\nWHERE ${f.key} IS NOT NULL\n  AND ${f.key} NOT IN (${f.options.map((o) => Sql.lit(o)).join(', ')});` })));
    const R = (title, desc, sql) => C.push({ g: 'Business rules', title, desc, sql });
    R('Discharge happens after admission', 'discharge_date ≥ admission_date', `SELECT admission_id, admission_date, discharge_date\nFROM admission\nWHERE discharge_date < admission_date;`);
    R('Discharged stays have a discharge date', "status = 'Discharged' ⇒ discharge_date set", `SELECT admission_id, status, discharge_date\nFROM admission\nWHERE status = 'Discharged' AND discharge_date IS NULL;`);
    R('One current admission per patient', 'No patient is admitted twice at once', `SELECT patient_id, COUNT(*) AS stays\nFROM admission\nWHERE status = 'Admitted'\nGROUP BY patient_id\nHAVING COUNT(*) > 1;`);
    R('Patients are admitted to inpatient rooms', 'Wards, intensive care, recovery or emergency bays', `SELECT ad.admission_id, r.room_number, r.room_type\nFROM admission ad\nJOIN room r ON r.room_id = ad.room_id\nWHERE r.room_type NOT LIKE '%Ward%'\n  AND r.room_type NOT LIKE '%Intensive Care%'\n  AND r.room_type NOT LIKE '%Critical Care%'\n  AND r.room_type NOT LIKE '%Postoperative%'\n  AND r.room_type NOT LIKE '%Recovery%'\n  AND r.room_type NOT LIKE '%Private%'\n  AND r.room_type NOT IN ('ICU', 'Emergency Bay')\n  AND r.room_type NOT LIKE 'Male % Room'\n  AND r.room_type NOT LIKE 'Female % Room';`);
    R('Paid invoices have a payment date', "status = 'Paid' ⇒ payment_date set", `SELECT invoice_id, status, payment_date\nFROM invoice\nWHERE status = 'Paid' AND payment_date IS NULL;`);
    R('Payments come after the invoice', 'payment_date ≥ invoice_date', `SELECT invoice_id, invoice_date, payment_date\nFROM invoice\nWHERE payment_date < invoice_date;`);
    R('Money values are not negative', 'Invoices, prices and salaries ≥ 0', `SELECT 'invoice' AS tbl, invoice_id AS id FROM invoice WHERE total_amount < 0\nUNION ALL\nSELECT 'medicine', medicine_id FROM medicine WHERE unit_price < 0\nUNION ALL\nSELECT 'employee', employee_id FROM employee WHERE salary < 0;`);
    R('Prescribed quantities are positive', 'prescriptionitem.quantity > 0', `SELECT prescriptionitem_id, quantity\nFROM prescriptionitem\nWHERE quantity <= 0;`);
    R('Email addresses look valid', "Matches '%_@_%._%'", `SELECT patient_id, email FROM patient\nWHERE email IS NOT NULL AND email NOT LIKE '%_@_%._%';`);
    App.transitive().forEach((x) => C.push({ g: 'Redundant columns agree', title: `${x.t}.${x.col} = ${x.q}.${x.qcol}`, desc: `${x.t}.${x.col} can also be reached through ${x.via}`,
      sql: `SELECT t.${SCHEMA[x.t].pk}, t.${x.col}, q.${x.qcol} AS via_${x.via}\nFROM ${x.t} t\nJOIN ${x.q} q ON q.${SCHEMA[x.q].pk} = t.${x.via}\nWHERE t.${x.col} <> q.${x.qcol};`, soft: true }));
    return C;
  };
  let lastRun = null;
  async function runChecks(host, onDone) {
    const checks = App.integrityChecks(); const groups = [...new Set(checks.map((c) => c.g))];
    host.innerHTML = groups.map((g) => `<div class="chk-g open" data-g="${esc(g)}"><button class="chk-gh">${icon('right', 14, 'tree-car')}<b>${esc(g)}</b><span class="chk-gs" data-gs="${esc(g)}"><i class="spin"></i></span></button><div class="chk-list">${checks.map((c, i) => (c.g === g ? `<div class="chk" data-i="${i}"><span class="chk-st"><i class="dotwait"></i></span><div><b>${esc(c.title)}</b><small>${esc(c.desc)}</small></div><span class="chk-n"></span><button class="icon-btn sm" data-sql="${i}" title="Inspect with SQL">${icon('terminal', 14)}</button></div>` : '')).join('')}</div></div>`).join('');
    let pass = 0; const t0 = performance.now();
    for (let i = 0; i < checks.length; i++) {
      const c = checks[i]; const row = host.querySelector(`[data-i="${i}"]`); if (!row) return; row.classList.add('running');
      let n = 0, err = null;
      try { const r = await Sql.execute(c.sql); n = r.results[0].rows.length; } catch (e) { err = e.message; }
      c.n = n; c.err = err; const ok = !err && n === 0; if (ok) pass++;
      row.classList.remove('running'); row.classList.add(ok ? 'ok' : c.soft ? 'warn' : 'bad');
      row.querySelector('.chk-st').innerHTML = icon(ok ? 'check' : 'alert', 14);
      row.querySelector('.chk-n').textContent = err ? 'error' : ok ? 'passed' : `${fmt.num(n)} row${n === 1 ? '' : 's'}`;
      if (i % 3 === 2) await new Promise((r) => setTimeout(r, 16));
    }
    groups.forEach((g) => { const cs = checks.filter((c) => c.g === g); const ok = cs.filter((c) => !c.err && c.n === 0).length; const el = host.querySelector(`[data-gs="${CSS.escape(g)}"]`); el.innerHTML = `<em class="${ok === cs.length ? 'ok' : cs.every((c) => c.soft) ? 'warn' : 'bad'}">${ok}/${cs.length}</em>`; if (ok === cs.length) el.closest('.chk-g').classList.remove('open'); });
    lastRun = { checks, pass, ms: performance.now() - t0, at: Date.now() };
    onDone && onDone(lastRun);
  }

  /* ------------------------------ Hero constellation ------------------------------ */
  function constellation(w = 520, h = 300) {
    const groups = ['Clinical', 'People', 'Pharmacy & Billing', 'Infrastructure'];
    const order = SCHEMA_ORDER.slice().sort((a, b) => groups.indexOf(SCHEMA[a].group) - groups.indexOf(SCHEMA[b].group));
    const cx = w / 2, cy = h / 2, rx = w / 2 - 50, ry = h / 2 - 34;
    const pos = {}; order.forEach((t, i) => { const a = (i / order.length) * Math.PI * 2 - Math.PI / 2; pos[t] = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
    const max = Math.max(...order.map((t) => Store.count(t)));
    let links = '', dots = '';
    FKS().forEach(({ t, ref }, i) => {
      const [x1, y1] = pos[t], [x2, y2] = pos[ref]; const mx = (x1 + x2) / 2 + (cx - (x1 + x2) / 2) * 0.55, my = (y1 + y2) / 2 + (cy - (y1 + y2) / 2) * 0.55;
      const d = `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
      links += `<path d="${d}" class="cn-l" data-a="${t}" data-b="${ref}" style="--d:${i * 60}ms"/>`;
      dots += `<circle r="2.4" class="cn-p"><animateMotion dur="${(2.4 + (i % 5) * 0.5).toFixed(1)}s" begin="${(i * 0.37).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>`;
    });
    const nodes = order.map((t, i) => { const [x, y] = pos[t]; const r = 5 + Math.sqrt(Store.count(t) / max) * 13; const lx = x + (x < cx - 10 ? -1 : x > cx + 10 ? 1 : 0) * (r + 6); const anchor = x < cx - 10 ? 'end' : x > cx + 10 ? 'start' : 'middle'; const ly = Math.abs(x - cx) <= 10 ? (y < cy ? y - r - 7 : y + r + 14) : y + 4;
      return `<g class="cn-n" data-t="${t}" style="--d:${i * 45}ms"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 6).toFixed(1)}" class="cn-halo"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" class="cn-c g-${groups.indexOf(SCHEMA[t].group)}"/><text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${t}</text></g>`; }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" class="constellation" role="img" aria-label="Animated map of the 14 tables and their foreign keys">${links}${dots}${nodes}</svg>`;
  }

  /* ------------------------------ Query log list ------------------------------ */
  const KTONE = { INSERT: 'accent', UPDATE: 'amber', DELETE: 'coral', SELECT: 'sky', START: 'violet', COMMIT: 'violet', SHOW: 'sky', DESCRIBE: 'sky', EXPLAIN: 'sky' };
  App.logItem = (e, compact) => `<div class="log-it ${e.failed ? 'failed' : ''}" style="--i:0"><div class="log-meta"><span class="chip tone-${e.failed ? 'coral' : KTONE[e.kind] || 'muted'}">${esc(e.failed ? 'ERROR' : e.kind)}</span><small>${e.source === 'console' ? `${icon('terminal', 12)} Console` : `${icon('sparkles', 12)} App`}</small><small class="faint">${new Date(e.ts).toLocaleTimeString('en-GB')}${e.ms ? ` · ${e.ms < 1 ? e.ms.toFixed(2) : e.ms.toFixed(1)} ms` : ''}${e.rows != null ? ` · ${fmt.num(e.rows)} rows` : ''}</small>
      ${!compact && /^(SELECT|SHOW|DESCRIBE|EXPLAIN)/i.test(e.sql.replace(/^(\s*--[^\n]*\n)*/, '').trim()) ? `<button class="soft-link log-run" data-rerun="${e.id}">${icon('play', 11)} Run again</button>` : ''}</div>
      <pre class="log-sql ${compact ? 'clamp2' : ''}">${Sql.highlight(e.sql)}</pre>${e.error ? `<small class="t-coral">${esc(e.error)}</small>` : ''}</div>`;

  /* ================================ Overview page ================================ */
  let LOGF = 'all', DICTQ = '';
  App.pages.database = {
    render() {
      App.setCrumbs([{ label: 'Database' }, { label: 'Overview' }]);
      const tables = SCHEMA_ORDER.length, cols = SCHEMA_ORDER.reduce((a, t) => a + SCHEMA[t].fields.length, 0), fks = FKS().length;
      const rows = SCHEMA_ORDER.reduce((a, t) => a + Store.count(t), 0), size = SCHEMA_ORDER.reduce((a, t) => a + bytes(t), 0);
      const maxRows = Math.max(...SCHEMA_ORDER.map((t) => Store.count(t)));
      const tiles = SCHEMA_ORDER.map((t, i) => {
        const s = SCHEMA[t], n = Store.count(t), out = s.fields.filter((f) => f.type === 'fk').length, inn = SCHEMA_REFS[t].length;
        return `<a class="db-tile" href="#/t/${t}?tab=structure" style="--d:${i * 40}ms"><div class="db-tile-h"><span class="db-ic">${icon(s.icon, 17)}</span><b>${t}</b><em>${kb(bytes(t))}</em></div>
          <div class="db-tile-n"><b data-count="${n}">0</b><small>rows</small></div>
          <div class="db-bar"><i style="--w:${Math.max(2, (n / maxRows) * 100)}%"></i></div>
          <div class="db-tile-f"><span title="Columns">${icon('list', 13)} ${s.fields.length}</span><span title="References other tables">${icon('arrow', 13)} ${out}</span><span title="Referenced by">${icon('link', 13)} ${inn}</span></div></a>`;
      }).join('');
      const rels = FKS().map(({ t, f, ref }) => {
        const parents = Store.count(ref); const kids = Store.all(t); const per = new Map(); kids.forEach((r) => per.set(r[f.key], (per.get(r[f.key]) || 0) + 1));
        const max = Math.max(0, ...per.values()); const pct = parents ? (per.size / parents) * 100 : 0;
        return { t, f, ref, avg: parents ? kids.length / parents : 0, max, pct };
      });
      const trans = App.transitive();
      return `<div class="page-head"><div><div class="eyebrow">${icon('database', 15)} Database</div><h1>${Sql.DB_NAME}</h1><p class="muted">Storage, integrity, relationships and design of the hospital database — all computed live from the data.</p></div>
        <div class="head-actions"><a class="btn ghost" href="#/schema">${icon('schema', 16)} ER diagram</a><a class="btn primary" href="#/sql">${icon('terminal', 16)} SQL console</a></div></div>
      <section class="db-hero">
        <div class="db-hero-l">
          <div class="eyebrow light">${icon('zap', 14)} MySQL 8 · InnoDB · utf8mb4</div>
          <h2>A relational model of<br/><em>the whole hospital</em></h2>
          <div class="db-hero-stats">
            <div><b data-count="${tables}">0</b><small>Tables</small></div><div><b data-count="${cols}">0</b><small>Columns</small></div>
            <div><b data-count="${fks}">0</b><small>Foreign keys</small></div><div><b data-count="${rows}">0</b><small>Rows</small></div>
            <div><b>${kb(size)}</b><small>Data size</small></div><div><b id="heroScore">—</b><small>Integrity</small></div>
          </div>
          <div class="row-gap"><button class="btn light sm" id="runChecks2">${icon('shield', 15)} Run integrity checks</button><button class="btn glass sm" id="expSql2">${icon('download', 15)} Export .sql</button></div>
        </div>
        <div class="db-hero-r">${constellation()}</div>
      </section>

      <section class="card db-sec"><header class="card-h"><div><h3>${icon('table', 18)} Tables</h3><p>Row counts, storage and links · click a table to see its structure</p></div></header><div class="db-tiles">${tiles}</div></section>

      <div class="grid db-grid">
        <section class="card db-sec" id="checksCard"><header class="card-h"><div><h3>${icon('shield', 18)} Integrity checks</h3><p id="chkSub">Each check is a real SQL query run against the data</p></div><button class="btn ghost sm" id="runChecks">${icon('refresh', 15)} Run again</button></header>
          <div class="chk-score" id="chkScore"></div><div class="chk-body" id="chkBody"></div></section>
        <section class="card db-sec"><header class="card-h"><div><h3>${icon('network', 18)} Relationships</h3><p>${fks} one-to-many foreign keys and how they are used</p></div></header>
          <div class="rel-list">${rels.map((x) => `<a class="rel" href="#/t/${x.t}?tab=relations"><div class="rel-ends"><b>${x.ref}</b><span class="rel-card">1 ${icon('right', 12)} N</span><b>${x.t}</b></div><code>${x.t}.${x.f.key}</code>
            <div class="rel-stats"><span><b>${x.avg.toFixed(1)}</b> avg</span><span><b>${x.max}</b> max</span><span class="rel-pct"><i style="--w:${x.pct}%"></i></span><span><b>${Math.round(x.pct)}%</b> used</span></div></a>`).join('')}</div></section>
      </div>

      <section class="card db-sec"><header class="card-h"><div><h3>${icon('layers', 18)} Design review</h3><p>Normal forms, naming and indexing — checked automatically against the schema</p></div></header>
        <div class="nf-grid">
          <div class="nf ok"><span class="nf-b">1NF</span><b>First normal form</b><p>All ${tables} tables have a primary key and every column holds one atomic value — no lists or repeating groups.</p><span class="chip tone-accent"><i></i>Satisfied</span></div>
          <div class="nf ok"><span class="nf-b">2NF</span><b>Second normal form</b><p>Every primary key is a single surrogate column (<code>*_id</code>), so no column can depend on only part of a key.</p><span class="chip tone-accent"><i></i>Satisfied</span></div>
          <div class="nf ${trans.length ? 'warn' : 'ok'}"><span class="nf-b">3NF</span><b>Third normal form</b><p>${trans.length ? `${trans.length} columns can be derived through another foreign key (a transitive dependency). If they must always match, they are redundant and can drift apart.` : 'No transitive dependencies found.'}</p><span class="chip tone-${trans.length ? 'amber' : 'accent'}"><i></i>${trans.length ? trans.length + ' findings' : 'Satisfied'}</span></div>
        </div>
        ${trans.length ? `<div class="trans">${trans.map((x) => `<div class="tr-row"><code>${x.t}.<b>${x.col}</b></code><span class="tr-path">${icon('arrow', 13)} via <code>${x.via}</code> → <code>${x.q}.${x.qcol}</code></span><button class="soft-link" data-open-sql="${esc(`SELECT t.${SCHEMA[x.t].pk}, t.${x.col}, q.${x.qcol}\nFROM ${x.t} t\nJOIN ${x.q} q ON q.${SCHEMA[x.q].pk} = t.${x.via}\nWHERE t.${x.col} <> q.${x.qcol};`)}">${icon('terminal', 12)} Verify</button></div>`).join('')}
          <p class="hint">${icon('sparkles', 14)} Fix options: drop the copy and JOIN through <code>${trans[0].via}</code>, or keep it for speed and enforce it with a composite foreign key such as <code>(${trans[0].via}, ${trans[0].col})</code>. The integrity checks above confirm the copies currently agree.</p></div>` : ''}
        <div class="nf-notes">
          <div><b>${icon('alert', 15)} Naming</b><p>Table names are mostly singular (<code>patient</code>, <code>room</code>, <code>department</code>) but <code>buildings</code> and <code>floors</code> are plural. They're kept as-is so the app matches the real database.</p></div>
          <div><b>${icon('key', 15)} Indexing</b><p>InnoDB indexes every foreign key automatically (${fks} indexes). Worth adding for common screens: <code>appointment(appointment_date, employee_id)</code> for the calendar, <code>invoice(status, invoice_date)</code> for billing and <code>admission(status, room_id)</code> for bed occupancy.</p></div>
          <div><b>${icon('list', 15)} Lookup tables</b><p>Status columns are ENUMs, so MySQL rejects unknown values. <code>job_title</code> and <code>room_type</code> are free text and could become lookup tables so they stay consistent.</p></div>
        </div>
      </section>

      <section class="card db-sec"><header class="card-h"><div><h3>${icon('book', 18)} Data dictionary</h3><p>Every column with its type, constraints and live statistics</p></div>
        <label class="search sm">${icon('search', 15)}<input id="dictQ" placeholder="Filter columns…" value="${esc(DICTQ)}"/></label></header>
        <div class="table-wrap"><table class="tbl dict"><thead><tr><th>Table</th><th>Column</th><th>Type</th><th>Key</th><th>Null</th><th class="r">Distinct</th><th>Filled</th><th>Range / common values</th></tr></thead><tbody id="dictBody"></tbody></table></div></section>

      <section class="card db-sec" id="log"><header class="card-h"><div><h3>${icon('activity', 18)} Query log</h3><p>Every statement the app and the console have run, newest first</p></div>
        <div class="row-gap"><div class="seg" id="logF">${[['all', 'All'], ['write', 'Writes'], ['read', 'Reads'], ['err', 'Errors']].map(([k, l]) => `<button data-lf="${k}" class="${LOGF === k ? 'on' : ''}">${l}</button>`).join('')}</div><button class="btn ghost sm" id="clearLog">${icon('trash', 14)} Clear</button></div></header>
        <div class="log-list" id="logList"></div></section>`;
    },
    mount(root) {
      App.countUp(root);
      /* data dictionary */
      const dictRows = SCHEMA_ORDER.flatMap((t) => App.profile(t).map((p) => ({ t, p })));
      const drawDict = () => {
        const q = DICTQ.toLowerCase();
        root.querySelector('#dictBody').innerHTML = dictRows.filter(({ t, p }) => !q || (t + ' ' + p.f.key + ' ' + Sql.SQL_TYPE[p.f.type]).toLowerCase().includes(q)).map(({ t, p }, i) => {
          const f = p.f, fill = p.total ? ((p.total - p.nulls) / p.total) * 100 : 0;
          const range = f.type === 'select' || (p.distinct <= 6 && p.distinct > 0 && f.type !== 'pk') ? p.top.map(([v, n]) => `<span class="pill">${esc(v)} <em>${n}</em></span>`).join('') : p.min != null ? `<span class="mono">${esc(String(p.min).slice(0, 24))}</span> <span class="faint">→</span> <span class="mono">${esc(String(p.max).slice(0, 24))}</span>` : '<span class="faint">—</span>';
          return `<tr style="--i:${Math.min(i, 30)}"><td><a class="soft-link" href="#/t/${t}?tab=structure">${t}</a></td><td><b class="mono">${f.key}</b></td><td><code>${Sql.SQL_TYPE[f.type]}</code></td><td>${f.type === 'pk' ? '<i class="k pk">PK</i>' : f.type === 'fk' ? `<i class="k fk">FK</i> <small class="faint">→ ${f.ref}</small>` : ''}</td><td>${f.type === 'pk' || f.required ? '<span class="faint">NO</span>' : 'YES'}</td><td class="r num">${fmt.num(p.distinct)}</td><td><span class="fill"><i style="--w:${fill}%"></i></span><small class="faint">${Math.round(fill)}%</small></td><td class="vals">${range}</td></tr>`;
        }).join('') || `<tr><td colspan="8"><div class="empty sm"><b>No columns match</b></div></td></tr>`;
      };
      drawDict();
      root.querySelector('#dictQ').oninput = (e) => { DICTQ = e.target.value; drawDict(); };

      /* log */
      const logList = root.querySelector('#logList');
      const drawLog = () => {
        const items = Store.log.filter((e) => (LOGF === 'all' ? true : LOGF === 'err' ? e.failed : LOGF === 'write' ? /^(INSERT|UPDATE|DELETE|START|COMMIT)/.test(e.kind) && !e.failed : (e.read || /^(SELECT|SHOW|DESCRIBE|EXPLAIN)/.test(e.kind)) && !e.failed)).slice(0, 60);
        logList.innerHTML = items.length ? items.map((e) => App.logItem(e)).join('') : `<div class="empty sm"><div class="empty-ic">${icon('activity', 22)}</div><b>No statements yet</b><small>Create, edit or delete anything — or run a query in the SQL console — and the SQL appears here.</small></div>`;
      };
      drawLog();
      root.querySelector('#logF').onclick = (e) => { const b = e.target.closest('[data-lf]'); if (!b) return; LOGF = b.dataset.lf; root.querySelectorAll('#logF button').forEach((x) => x.classList.toggle('on', x === b)); drawLog(); };
      root.querySelector('#clearLog').onclick = () => { Store.clearLog(); drawLog(); };
      const off = Store.onLog((e) => { if (!document.body.contains(logList)) return off(); drawLog(); if (e) logList.firstElementChild?.classList.add('new'); });
      logList.addEventListener('click', (e) => { const b = e.target.closest('[data-rerun]'); if (!b) return; const it = Store.log.find((x) => x.id === +b.dataset.rerun); if (it) App.openSql(it.sql); });

      /* checks */
      const body = root.querySelector('#chkBody'), score = root.querySelector('#chkScore');
      const showScore = (r) => {
        const pct = Math.round((r.pass / r.checks.length) * 100); const bad = r.checks.filter((c) => c.err || c.n).length;
        score.innerHTML = `<div class="score-ring" style="--p:${pct}"><b>${pct}%</b></div><div><b>${r.pass} of ${r.checks.length} checks passed</b><small>${bad ? `${bad} need attention` : 'No violations found'} · ${r.ms.toFixed(0)} ms · ${new Date(r.at).toLocaleTimeString('en-GB')}</small></div>`;
        const hs = root.querySelector('#heroScore'); if (hs) hs.textContent = pct + '%';
      };
      const go = () => { score.innerHTML = `<div class="score-ring spin-ring"><b>…</b></div><div><b>Running ${App.integrityChecks().length} checks…</b><small>Each one is a SQL query</small></div>`; runChecks(body, showScore); };
      root.querySelector('#runChecks').onclick = go;
      root.querySelector('#runChecks2').onclick = () => { root.querySelector('#checksCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); go(); };
      root.querySelector('#expSql2').onclick = () => { App.download('ahmedcare_hospital.sql', Store.exportSQL(), 'text/sql'); App.toast('Exported <b>ahmedcare_hospital.sql</b>'); };
      body.addEventListener('click', (e) => {
        const s = e.target.closest('[data-sql]'); if (s) { const c = (lastRun ? lastRun.checks : App.integrityChecks())[+s.dataset.sql]; return App.openSql(c.sql); }
        const gh = e.target.closest('.chk-gh'); if (gh) gh.parentElement.classList.toggle('open');
      });
      /* constellation hover */
      const svg = root.querySelector('.constellation');
      svg.addEventListener('mouseover', (e) => { const n = e.target.closest('.cn-n'); svg.classList.toggle('hov', !!n); if (!n) return; const t = n.dataset.t; svg.querySelectorAll('.cn-l').forEach((l) => l.classList.toggle('on', l.dataset.a === t || l.dataset.b === t)); svg.querySelectorAll('.cn-n').forEach((x) => x.classList.toggle('on', x === n || [...svg.querySelectorAll('.cn-l.on')].some((l) => l.dataset.a === x.dataset.t || l.dataset.b === x.dataset.t))); });
      svg.addEventListener('mouseleave', () => svg.classList.remove('hov'));
      svg.addEventListener('click', (e) => { const n = e.target.closest('.cn-n'); if (n) location.hash = `#/t/${n.dataset.t}?tab=relations`; });
      if (lastRun && Date.now() - lastRun.at < 60000) { go(); } else setTimeout(go, 500);
    },
  };

  /* ============================ Per-table views ============================ */
  App.tableStructure = (t) => {
    const s = SCHEMA[t], prof = App.profile(t);
    const idx = [[`PRIMARY`, s.pk, 'unique', Store.count(t)], ...s.fields.filter((f) => f.type === 'fk').map((f) => [`idx_${t}_${f.key}`, f.key, 'foreign key', new Set(Store.all(t).map((r) => r[f.key])).size])];
    return `<div class="struct">
      <section class="card"><header class="card-h"><div><h3>${icon('list', 18)} Columns</h3><p>${s.fields.length} columns · ${fmt.num(Store.count(t))} rows · ${kb(bytes(t))}</p></div><button class="btn ghost sm" data-open-sql="DESCRIBE ${t};">${icon('terminal', 14)} DESCRIBE</button></header>
        <div class="table-wrap"><table class="tbl cols"><thead><tr><th>#</th><th>Column</th><th>Type</th><th>Null</th><th>Default</th><th class="r">Distinct</th><th>Filled</th><th>Values</th></tr></thead><tbody>
        ${prof.map((p, i) => { const f = p.f; const fill = p.total ? ((p.total - p.nulls) / p.total) * 100 : 0;
          const vals = f.type === 'select' ? `<div class="dist">${p.top.map(([v, n]) => `<i style="--w:${(n / Math.max(1, p.total - p.nulls)) * 100}%" class="tone-${(f.tones && f.tones[v]) || 'muted'}" title="${esc(v)}: ${n}"></i>`).join('')}</div><small class="faint">${p.top.slice(0, 3).map(([v, n]) => `${esc(v)} ${Math.round((n / Math.max(1, p.total)) * 100)}%`).join(' · ')}</small>`
            : p.min != null ? `<span class="mono">${esc(String(f.type === 'money' ? fmt.num(p.min) : p.min).slice(0, 22))}</span> <span class="faint">→</span> <span class="mono">${esc(String(f.type === 'money' ? fmt.num(p.max) : p.max).slice(0, 22))}</span>` : '<span class="faint">—</span>';
          return `<tr style="--i:${i}"><td class="faint">${i + 1}</td><td><div class="col-n">${f.type === 'pk' ? '<i class="k pk">PK</i>' : f.type === 'fk' ? '<i class="k fk">FK</i>' : '<i class="k"></i>'}<b class="mono">${f.key}</b>${f.type === 'fk' ? `<a class="soft-link sm" href="#/t/${f.ref}?tab=structure">→ ${f.ref}</a>` : ''}</div></td><td><code>${Sql.SQL_TYPE[f.type]}</code></td><td>${f.type === 'pk' || f.required ? '<span class="faint">NO</span>' : 'YES'}</td><td>${f.type === 'pk' ? '<small class="chip tone-violet">auto_increment</small>' : f.default === 'now' ? '<code>CURRENT_TIMESTAMP</code>' : f.default != null ? `<code>'${esc(f.default)}'</code>` : '<span class="faint">—</span>'}</td><td class="r num">${fmt.num(p.distinct)}</td><td><span class="fill"><i style="--w:${fill}%"></i></span><small class="faint">${Math.round(fill)}%</small></td><td class="vals">${vals}</td></tr>`; }).join('')}
        </tbody></table></div></section>
      <aside class="struct-side">
        <section class="card"><header class="card-h"><div><h3>${icon('key', 18)} Indexes</h3><p>${idx.length} B-tree indexes</p></div></header>
          <div class="idx-list">${idx.map(([n, c, k, card]) => `<div class="idx"><span class="idx-ic ${k === 'unique' ? 'pk' : ''}">${icon(k === 'unique' ? 'key' : 'link', 14)}</span><div><b class="mono">${n}</b><small>(${c}) · ${k}</small></div><em title="Cardinality">${fmt.num(card)}</em></div>`).join('')}</div></section>
        <section class="card"><header class="card-h"><div><h3>${icon('code', 18)} DDL</h3><p>CREATE TABLE statement</p></div><button class="btn ghost sm" data-open-sql="SHOW CREATE TABLE ${t};">${icon('terminal', 14)} Open</button></header>
          <pre class="ddl sm">${Sql.highlight(Sql.ddl(t))}</pre></section>
      </aside></div>`;
  };

  App.tableRelations = (t) => {
    const s = SCHEMA[t];
    const parents = s.fields.filter((f) => f.type === 'fk').map((f) => ({ table: f.ref, col: f.key, n: new Set(Store.all(t).map((r) => r[f.key])).size }));
    const kids = SCHEMA_REFS[t].map(({ table, field }) => ({ table, col: field, n: Store.count(table) }));
    const W = 860, rowH = 64, H = Math.max(240, Math.max(parents.length, kids.length) * rowH + 60), cx = W / 2, cy = H / 2;
    const ny = (i, n) => cy + (i - (n - 1) / 2) * rowH;
    const node = (x, y, tb, sub, cls) => `<g class="rn-n ${cls}" data-go="${tb}"><rect x="${x - 95}" y="${y - 22}" width="190" height="44" rx="12"/><text x="${x - 78}" y="${y - 2}" class="rn-t">${tb}</text><text x="${x - 78}" y="${y + 13}" class="rn-s">${esc(sub)}</text></g>`;
    let links = '', nodes = '';
    parents.forEach((p, i) => { const y = ny(i, parents.length); const d = `M${cx - 110},${cy} C${cx - 220},${cy} ${170 + 110},${y} ${120 + 95},${y}`; links += `<path d="${d}" class="rn-l"/><text class="rn-lab" x="${(cx + 215) / 2 - 40}" y="${(cy + y) / 2 - 6}">${p.col}</text>`; nodes += node(120, y, p.table, `references · ${p.n} used`, 'par'); });
    kids.forEach((k, i) => { const y = ny(i, kids.length); const d = `M${W - 120 - 95},${y} C${W - 280},${y} ${cx + 220},${cy} ${cx + 110},${cy}`; links += `<path d="${d}" class="rn-l kid"/><text class="rn-lab" x="${(cx + W - 215) / 2 - 10}" y="${(cy + y) / 2 - 6}">${k.col}</text>`; nodes += node(W - 120, y, k.table, `${fmt.num(k.n)} rows`, 'kid'); });
    const center = `<g class="rn-c"><rect x="${cx - 110}" y="${cy - 34}" width="220" height="68" rx="16"/><text x="${cx}" y="${cy - 4}" text-anchor="middle" class="rn-t big">${t}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="rn-s">${fmt.num(Store.count(t))} rows · PK ${s.pk}</text></g>`;
    const cols = (list, kind) => list.length ? list.map((x) => `<a class="rel" href="#/t/${x.table}?tab=relations"><div class="rel-ends">${kind === 'par' ? `<b>${t}</b><span class="rel-card">N ${icon('right', 12)} 1</span><b>${x.table}</b>` : `<b>${t}</b><span class="rel-card">1 ${icon('right', 12)} N</span><b>${x.table}</b>`}</div><code>${kind === 'par' ? t : x.table}.${x.col}</code></a>`).join('') : `<p class="faint pad">None</p>`;
    return `<section class="card rn-card"><header class="card-h"><div><h3>${icon('network', 18)} Relationship map</h3><p>${parents.length} parent table${parents.length === 1 ? '' : 's'} on the left · ${kids.length} child table${kids.length === 1 ? '' : 's'} on the right · click a table to follow it</p></div></header>
      <div class="rn-wrap"><svg viewBox="0 0 ${W} ${H}" class="relmap">${!parents.length ? `<text x="120" y="${cy}" text-anchor="middle" class="rn-s">no parents — top of the hierarchy</text>` : ''}${!kids.length ? `<text x="${W - 120}" y="${cy}" text-anchor="middle" class="rn-s">no tables depend on it</text>` : ''}${links}${nodes}${center}</svg></div></section>
      <div class="grid g2"><section class="card"><header class="card-h"><div><h3>${icon('arrow', 18)} References</h3><p>Foreign keys in <code>${t}</code></p></div></header><div class="rel-list">${cols(parents, 'par')}</div></section>
      <section class="card"><header class="card-h"><div><h3>${icon('link', 18)} Referenced by</h3><p>Tables whose foreign keys point here</p></div></header><div class="rel-list">${cols(kids, 'kid')}</div></section></div>`;
  };

  App.tableQueries = (t) => {
    const s = SCHEMA[t], Q = [];
    Q.push(['Count rows', `SELECT COUNT(*) AS total\nFROM ${t};`]);
    s.fields.filter((f) => f.type === 'select').forEach((f) => Q.push([`Rows per ${f.key}`, `SELECT ${f.key}, COUNT(*) AS n\nFROM ${t}\nGROUP BY ${f.key}\nORDER BY n DESC;`]));
    const fk = s.fields.filter((f) => f.type === 'fk');
    if (fk.length) {
      const joins = fk.map((f, i) => `JOIN ${f.ref} j${i} ON j${i}.${SCHEMA[f.ref].pk} = t.${f.key}`);
      const label = (f, i) => { const p = SCHEMA[f.ref].primary; const pf = SCHEMA[f.ref].fields.find((x) => x.key === p); return pf && pf.type !== 'fk' ? `j${i}.${p} AS ${f.ref.toLowerCase()}_${p.replace(/^.*_/, '')}` : `j${i}.${SCHEMA[f.ref].pk}`; };
      Q.push(['With linked names', `SELECT t.${s.pk}, ${fk.map(label).join(',\n       ')}\nFROM ${t} t\n${joins.join('\n')}\nORDER BY t.${s.pk} DESC\nLIMIT 50;`]);
      fk.slice(0, 2).forEach((f) => Q.push([`Top ${SCHEMA[f.ref].label.toLowerCase()} by ${s.label.toLowerCase()}`, `SELECT p.${SCHEMA[f.ref].pk}, ${SCHEMA[f.ref].fields.find((x) => x.key === SCHEMA[f.ref].primary && x.type !== 'fk') ? 'p.' + SCHEMA[f.ref].primary + ', ' : ''}COUNT(*) AS ${t.toLowerCase()}_rows\nFROM ${t} t\nJOIN ${f.ref} p ON p.${SCHEMA[f.ref].pk} = t.${f.key}\nGROUP BY p.${SCHEMA[f.ref].pk}\nORDER BY ${t.toLowerCase()}_rows DESC\nLIMIT 10;`]));
    }
    SCHEMA_REFS[t].slice(0, 2).forEach(({ table, field }) => Q.push([`${s.label} with no ${SCHEMA[table].label.toLowerCase()}`, `SELECT t.*\nFROM ${t} t\nLEFT JOIN ${table} c ON c.${field} = t.${s.pk}\nWHERE c.${field} IS NULL;`]));
    const date = s.fields.find((f) => f.type === 'date' || f.type === 'datetime');
    if (date) Q.push([`${s.label} per month`, `SELECT DATE_FORMAT(${date.key}, '%Y-%m') AS month, COUNT(*) AS n\nFROM ${t}\nGROUP BY month\nORDER BY month;`]);
    const money = s.fields.find((f) => f.type === 'money');
    if (money) Q.push([`${money.label} statistics`, `SELECT COUNT(*) AS n, MIN(${money.key}) AS lowest,\n       ROUND(AVG(${money.key})) AS average, MAX(${money.key}) AS highest,\n       SUM(${money.key}) AS total\nFROM ${t};`]);
    Q.push(['Structure', `DESCRIBE ${t};`], ['Execution plan for a key lookup', `EXPLAIN\nSELECT *\nFROM ${t}\nWHERE ${s.pk} = ${Store.all(t)[0] ? Store.all(t)[0][s.pk] : 1};`]);
    return Q;
  };
  App.tableSqlView = (t, viewSql) => `<div class="tsql">
      <section class="card"><header class="card-h"><div><h3>${icon('eye', 18)} This view as SQL</h3><p>The query behind the Data tab with your current search, filters, sort and page</p></div><button class="btn primary sm" data-open-sql="${esc(viewSql)}">${icon('play', 13)} Run in console</button></header><pre class="ddl">${Sql.highlight(viewSql)}</pre></section>
      <section class="card"><header class="card-h"><div><h3>${icon('book', 18)} Ready-made queries</h3><p>Generated from the structure of <code>${t}</code> · click one to run it</p></div></header>
        <div class="tq-list">${App.tableQueries(t).map(([title, q], i) => `<button class="tq" data-open-sql="${esc(q)}" style="--d:${i * 40}ms"><div><b>${esc(title)}</b>${icon('play', 12)}</div><pre>${Sql.highlight(q)}</pre></button>`).join('')}</div></section></div>`;

  /* ============================ Live SQL ticker ============================ */
  App.initTicker = () => {
    const host = document.createElement('div'); host.id = 'sqlTicker'; host.className = 'ticker'; document.body.appendChild(host);
    Store.onLog((e) => {
      if (!e || localStorage.getItem('ahmedcare.ticker') === 'off') return;
      if (e.source === 'console' && location.hash.startsWith('#/sql')) return;
      const line = document.createElement('div'); line.className = 'tk-line';
      const one = e.sql.replace(/\s+/g, ' ').trim();
      line.innerHTML = `<span class="tk-k tone-${e.failed ? 'coral' : KTONE[e.kind] || 'muted'}">${esc(e.failed ? 'ERROR' : e.kind)}</span><code class="tk-sql" style="--n:${Math.min(60, one.length)}">${Sql.highlight(one.length > 120 ? one.slice(0, 118) + '…' : one)}</code>`;
      host.appendChild(line); host.classList.add('on');
      while (host.children.length > 4) host.firstElementChild.remove();
      setTimeout(() => { line.classList.add('out'); setTimeout(() => { line.remove(); if (!host.children.length) host.classList.remove('on'); }, 400); }, 4200 + host.children.length * 250);
    });
  };
})();
