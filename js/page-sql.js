/* =========================================================================
   AHMEDCARE · SQL console — editor with highlighting + autocomplete, schema
   browser, example library, history, result grid, charts and query plan.
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;

  /* ------------------------------ Example library ------------------------------ */
  const EX = [
    { group: 'Basics', icon: 'table', items: [
      ['Newest patients', 'SELECT * with ORDER BY and LIMIT', `SELECT *\nFROM patient\nORDER BY registration_date DESC\nLIMIT 25;`],
      ['Patients by blood type', 'GROUP BY with COUNT', `SELECT blood_type, COUNT(*) AS patients\nFROM patient\nGROUP BY blood_type\nORDER BY patients DESC;`],
      ['Search by name', 'Pattern matching with LIKE', `SELECT patient_id, full_name, phone, email\nFROM patient\nWHERE full_name LIKE '%Ali%'\nORDER BY full_name;`],
      ['Ages of staff salaries', 'CASE expression buckets', `SELECT CASE\n         WHEN salary >= 3000000 THEN 'Senior band'\n         WHEN salary >= 1500000 THEN 'Middle band'\n         ELSE 'Entry band'\n       END AS band,\n       COUNT(*) AS staff,\n       ROUND(AVG(salary)) AS avg_salary\nFROM employee\nGROUP BY band\nORDER BY avg_salary DESC;`],
    ] },
    { group: 'Joins', icon: 'link', items: [
      ['Upcoming appointments', '4-table INNER JOIN', `SELECT a.appointment_date, a.appointment_time,\n       p.full_name AS patient,\n       e.full_name AS doctor,\n       d.department_name, a.status\nFROM appointment a\nJOIN patient p ON p.patient_id = a.patient_id\nJOIN employee e ON e.employee_id = a.employee_id\nJOIN department d ON d.department_id = e.department_id\nWHERE a.appointment_date BETWEEN CURDATE() AND CURDATE() + INTERVAL 7 DAY\nORDER BY a.appointment_date, a.appointment_time;`],
      ['Who is in which bed', '5 tables from admission to building', `SELECT b.building_name, f.floor_number AS floor, r.room_number,\n       r.room_type, p.full_name,\n       DATEDIFF(NOW(), ad.admission_date) AS days_in\nFROM admission ad\nJOIN patient p   ON p.patient_id = ad.patient_id\nJOIN room r      ON r.room_id = ad.room_id\nJOIN floors f    ON f.floor_id = r.floor_id\nJOIN buildings b ON b.building_id = r.building_id\nWHERE ad.status = 'Admitted'\nORDER BY days_in DESC;`],
      ['Prescription lines with cost', 'Join + calculated column', `SELECT pr.prescription_id, p.full_name,\n       m.medicine_name, pi.quantity, pi.frequency,\n       pi.quantity * m.unit_price AS line_cost\nFROM prescriptionitem pi\nJOIN prescription pr ON pr.prescription_id = pi.prescription_id\nJOIN medicine m      ON m.medicine_id = pi.medicine_id\nJOIN patient p       ON p.patient_id = pr.patient_id\nORDER BY pr.prescription_id DESC\nLIMIT 40;`],
      ['Buildings without a lab', 'LEFT JOIN … IS NULL (anti-join)', `SELECT b.building_name, b.building_type\nFROM buildings b\nLEFT JOIN laboratory l ON l.building_id = b.building_id\nWHERE l.laboratory_id IS NULL;`],
    ] },
    { group: 'Reports', icon: 'chart', items: [
      ['Monthly revenue', 'Conditional SUM by month — try the Chart tab', `SELECT DATE_FORMAT(invoice_date, '%Y-%m') AS month,\n       SUM(CASE WHEN status = 'Paid' THEN total_amount ELSE 0 END) AS collected,\n       SUM(total_amount) AS billed,\n       COUNT(*) AS invoices\nFROM invoice\nGROUP BY month\nORDER BY month;`],
      ['Busiest doctors', 'Aggregates over a join', `SELECT e.full_name, e.job_title,\n       COUNT(*) AS appointments,\n       SUM(a.status = 'Completed') AS completed,\n       ROUND(100 * SUM(a.status = 'No-show') / COUNT(*), 1) AS no_show_pct\nFROM appointment a\nJOIN employee e ON e.employee_id = a.employee_id\nGROUP BY e.employee_id, e.full_name, e.job_title\nORDER BY appointments DESC\nLIMIT 10;`],
      ['Bed occupancy by room type', 'LEFT JOIN with extra ON condition', `SELECT r.room_type,\n       COUNT(DISTINCT r.room_id) AS beds,\n       COUNT(ad.admission_id) AS occupied,\n       ROUND(100 * COUNT(ad.admission_id) / COUNT(DISTINCT r.room_id), 1) AS occupancy_pct\nFROM room r\nLEFT JOIN admission ad\n       ON ad.room_id = r.room_id AND ad.status = 'Admitted'\nWHERE r.room_type IN ('Ward', 'Private', 'ICU', 'Recovery', 'Emergency Bay')\nGROUP BY r.room_type\nORDER BY occupancy_pct DESC;`],
      ['Salary by job title', 'MIN / AVG / MAX', `SELECT job_title, COUNT(*) AS staff,\n       MIN(salary) AS lowest, ROUND(AVG(salary)) AS average, MAX(salary) AS highest\nFROM employee\nGROUP BY job_title\nORDER BY average DESC;`],
      ['Most prescribed medicines', 'SUM + COUNT DISTINCT', `SELECT m.medicine_name,\n       SUM(pi.quantity) AS units,\n       COUNT(DISTINCT pi.prescription_id) AS prescriptions,\n       SUM(pi.quantity * m.unit_price) AS value\nFROM prescriptionitem pi\nJOIN medicine m ON m.medicine_id = pi.medicine_id\nGROUP BY m.medicine_id, m.medicine_name\nORDER BY units DESC\nLIMIT 10;`],
      ['Busiest weekdays', 'Date functions', `SELECT DAYNAME(appointment_date) AS weekday,\n       COUNT(*) AS appointments\nFROM appointment\nGROUP BY weekday, DAYOFWEEK(appointment_date)\nORDER BY DAYOFWEEK(appointment_date);`],
    ] },
    { group: 'Subqueries', icon: 'layers', items: [
      ['Patients with overdue bills', 'Correlated subquery + EXISTS', `SELECT p.full_name, p.phone,\n       (SELECT SUM(i.total_amount) FROM invoice i\n        WHERE i.patient_id = p.patient_id\n          AND i.status IN ('Pending', 'Overdue')) AS outstanding\nFROM patient p\nWHERE EXISTS (SELECT 1 FROM invoice i\n              WHERE i.patient_id = p.patient_id AND i.status = 'Overdue')\nORDER BY outstanding DESC;`],
      ['Above-average invoices', 'Scalar subquery', `SELECT invoice_id, patient_id, total_amount, status\nFROM invoice\nWHERE total_amount > (SELECT AVG(total_amount) FROM invoice)\nORDER BY total_amount DESC\nLIMIT 20;`],
      ['Patients never seen', 'NOT IN subquery', `SELECT patient_id, full_name, registration_date\nFROM patient\nWHERE patient_id NOT IN (SELECT patient_id FROM appointment)\nORDER BY registration_date DESC;`],
      ['Visit-count buckets', 'Derived table in FROM', `SELECT CASE WHEN visits = 0 THEN '0 visits'\n            WHEN visits <= 2 THEN '1-2 visits'\n            WHEN visits <= 5 THEN '3-5 visits'\n            ELSE '6+ visits' END AS bucket,\n       COUNT(*) AS patients\nFROM (SELECT p.patient_id, COUNT(a.appointment_id) AS visits\n      FROM patient p\n      LEFT JOIN appointment a ON a.patient_id = p.patient_id\n      GROUP BY p.patient_id) AS v\nGROUP BY bucket\nORDER BY bucket;`],
    ] },
    { group: 'Data quality', icon: 'shield', items: [
      ['Orphaned appointments', 'Referential-integrity check', `-- Rows whose foreign key points at nothing (should be 0)\nSELECT a.*\nFROM appointment a\nLEFT JOIN patient p ON p.patient_id = a.patient_id\nWHERE p.patient_id IS NULL;`],
      ['Room vs floor building', 'Finds 3NF update anomalies', `-- Room stores building_id AND floor_id, but a floor already\n-- belongs to a building. If they disagree, the data is inconsistent.\nSELECT r.room_id, r.room_number,\n       r.building_id AS room_says, f.building_id AS floor_says\nFROM room r\nJOIN floors f ON f.floor_id = r.floor_id\nWHERE r.building_id <> f.building_id;`],
      ['Paid but no payment date', 'Business-rule check', `SELECT invoice_id, status, payment_method, payment_date\nFROM invoice\nWHERE status = 'Paid' AND payment_date IS NULL;`],
      ['Duplicate phone numbers', 'GROUP BY … HAVING COUNT > 1', `SELECT phone, COUNT(*) AS patients,\n       GROUP_CONCAT(full_name SEPARATOR ', ') AS names\nFROM patient\nWHERE phone IS NOT NULL\nGROUP BY phone\nHAVING COUNT(*) > 1;`],
    ] },
    { group: 'Modify data', icon: 'edit', items: [
      ['Insert a medicine', 'INSERT … VALUES', `INSERT INTO medicine (medicine_name, unit_price, description)\nVALUES ('Cetirizine 10mg', 1500, 'Antihistamine for allergies');\n\nSELECT * FROM medicine WHERE medicine_id = LAST_INSERT_ID();`],
      ['Raise prices by 5%', 'UPDATE with expression', `UPDATE medicine\nSET unit_price = ROUND(unit_price * 1.05)\nWHERE unit_price < 2000;`],
      ['Mark old pending invoices overdue', 'UPDATE with date math', `UPDATE invoice\nSET status = 'Overdue'\nWHERE status = 'Pending'\n  AND invoice_date < NOW() - INTERVAL 30 DAY;`],
      ['Try to break a foreign key', 'See the constraint error', `-- Patient #1 has appointments, so InnoDB refuses this:\nDELETE FROM patient WHERE patient_id = 1;`],
    ] },
    { group: 'Metadata', icon: 'database', items: [
      ['List tables', 'SHOW TABLES', 'SHOW TABLES;'],
      ['Table structure', 'DESCRIBE', 'DESCRIBE appointment;'],
      ['Table DDL', 'SHOW CREATE TABLE', 'SHOW CREATE TABLE prescriptionitem;'],
      ['Storage per table', 'SHOW TABLE STATUS', 'SHOW TABLE STATUS;'],
      ['Indexes', 'SHOW INDEX', 'SHOW INDEX FROM appointment;'],
      ['Query plan', 'EXPLAIN shows how it runs', `EXPLAIN\nSELECT p.full_name, COUNT(*) AS visits\nFROM appointment a\nJOIN patient p ON p.patient_id = a.patient_id\nWHERE a.status = 'Completed'\nGROUP BY p.patient_id\nORDER BY visits DESC\nLIMIT 5;`],
    ] },
  ];
  App.SQL_EXAMPLES = EX;

  const DEFAULT = `-- Welcome to the AhmedCare SQL console.\n-- Press Ctrl+Enter to run. Open Examples on the left for more.\nSELECT d.department_name,\n       COUNT(a.appointment_id) AS appointments,\n       SUM(a.status = 'Completed') AS completed,\n       ROUND(100 * SUM(a.status = 'No-show') / COUNT(*), 1) AS no_show_pct\nFROM appointment a\nJOIN employee e    ON e.employee_id = a.employee_id\nJOIN department d ON d.department_id = e.department_id\nGROUP BY d.department_name\nORDER BY appointments DESC;`;

  const S = {
    text: localStorage.getItem('ahmedcare.sql.text') || DEFAULT,
    out: null, err: null, sel: 0, tab: 'results', side: 'schema', open: new Set(['patient']),
    hist: JSON.parse(localStorage.getItem('ahmedcare.sql.hist') || '[]'), sort: null, autoRun: false, running: false, chart: {},
  };
  const saveHist = () => localStorage.setItem('ahmedcare.sql.hist', JSON.stringify(S.hist.slice(0, 40)));

  /* Open the console with a query (from anywhere in the app) */
  App.openSql = (text, run = true) => {
    S.text = text; localStorage.setItem('ahmedcare.sql.text', text); S.autoRun = run;
    if (location.hash.startsWith('#/sql')) App.pages.sql._mountAgain && App.pages.sql._mountAgain(); else location.hash = '#/sql';
  };

  /* ================================ Editor ================================ */
  const ALIAS_RE = /\b(?:FROM|JOIN|UPDATE|INTO)\s+`?([A-Za-z_]\w*)`?(?:\s+(?:AS\s+)?([A-Za-z_]\w*))?/gi;
  App.sqlEditor = (host, { value = '', onChange, onRun, onFormat, rows } = {}) => {
    host.innerHTML = `<div class="sqled"${rows ? ` style="height:${rows * 22 + 30}px"` : ''}><div class="sqled-gut"><div class="sqled-nums"></div></div>
      <div class="sqled-body"><pre class="sqled-hl" aria-hidden="true"><code></code></pre><textarea class="sqled-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="SQL editor"></textarea>
      <span class="sqled-measure">MMMMMMMMMM</span></div><div class="sqled-ac" hidden></div></div>`;
    const root = host.firstElementChild, ta = root.querySelector('textarea'), code = root.querySelector('code'), pre = root.querySelector('pre'), nums = root.querySelector('.sqled-nums'), ac = root.querySelector('.sqled-ac');
    ta.value = value;
    let lastLines = 0;
    const paint = () => {
      code.innerHTML = Sql.highlight(ta.value) + '\n ';
      const n = ta.value.split('\n').length;
      if (n !== lastLines) { nums.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join(''); lastLines = n; }
      sync(); markLine();
    };
    const sync = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; nums.style.transform = `translateY(${-ta.scrollTop}px)`; };
    const caret = () => { const before = ta.value.slice(0, ta.selectionStart); const lines = before.split('\n'); return { line: lines.length, col: lines[lines.length - 1].length + 1 }; };
    const markLine = () => { const { line } = caret(); nums.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); nums.children[line - 1]?.classList.add('on'); root.dispatchEvent(new CustomEvent('caret', { detail: caret() })); };
    ta.addEventListener('scroll', sync);
    ta.addEventListener('input', () => { paint(); onChange && onChange(ta.value); suggest(); });
    ta.addEventListener('click', () => { markLine(); closeAc(); });
    ta.addEventListener('keyup', (e) => { if (/Arrow|Home|End|Page/.test(e.key)) markLine(); });
    ta.addEventListener('blur', () => setTimeout(closeAc, 150));

    /* ---- editing helpers ---- */
    const replaceRange = (s, e, text, selS, selE) => { ta.setRangeText(text, s, e, 'end'); if (selS != null) ta.setSelectionRange(selS, selE ?? selS); paint(); onChange && onChange(ta.value); };
    const toggleComment = () => {
      const v = ta.value; let s = v.lastIndexOf('\n', ta.selectionStart - 1) + 1; let e = v.indexOf('\n', ta.selectionEnd); if (e < 0) e = v.length;
      const lines = v.slice(s, e).split('\n'); const all = lines.every((l) => /^\s*--/.test(l) || !l.trim());
      const out = lines.map((l) => (all ? l.replace(/^(\s*)-- ?/, '$1') : l.trim() ? '-- ' + l : l)).join('\n');
      replaceRange(s, e, out, s, s + out.length);
    };

    /* ---- autocomplete ---- */
    let acItems = [], acIdx = 0, acRange = null;
    const cw = () => root.querySelector('.sqled-measure').getBoundingClientRect().width / 10 || 8;
    const tablesInText = () => { const m = new Map(); let x; ALIAS_RE.lastIndex = 0; while ((x = ALIAS_RE.exec(ta.value))) { try { const t = Sql.tableName(x[1]); m.set(t.toLowerCase(), t); if (x[2] && !/^(ON|WHERE|JOIN|LEFT|RIGHT|INNER|CROSS|SET|GROUP|ORDER|LIMIT|VALUES|USING|AS)$/i.test(x[2])) m.set(x[2].toLowerCase(), t); } catch (_) { /* not a table */ } } return m; };
    function suggest() {
      const pos = ta.selectionStart; if (pos !== ta.selectionEnd) return closeAc();
      const before = ta.value.slice(0, pos);
      if (/--[^\n]*$/.test(before) || (before.split("'").length % 2 === 0)) return closeAc();
      const m = /([A-Za-z_]\w*)\.(\w*)$|([A-Za-z_]\w*)$/.exec(before); if (!m) return closeAc();
      const map = tablesInText(); let cands = [];
      if (m[1] !== undefined) {
        const t = map.get(m[1].toLowerCase()) || SCHEMA_ORDER.find((x) => x.toLowerCase() === m[1].toLowerCase()); if (!t) return closeAc();
        const p = m[2].toLowerCase();
        cands = SCHEMA[t].fields.filter((f) => f.key.toLowerCase().includes(p)).map((f) => ({ v: f.key, k: f.type === 'pk' ? 'pk' : f.type === 'fk' ? 'fk' : 'col', hint: Sql.SQL_TYPE[f.type] }));
        acRange = [pos - m[2].length, pos];
      } else {
        const p = m[3].toLowerCase(); if (p.length < 1) return closeAc();
        const used = [...new Set(map.values())];
        const cols = []; used.forEach((t) => SCHEMA[t].fields.forEach((f) => cols.push({ v: f.key, k: f.type === 'pk' ? 'pk' : f.type === 'fk' ? 'fk' : 'col', hint: t })));
        const pool = [...cols, ...SCHEMA_ORDER.map((t) => ({ v: t, k: 'table', hint: Store.count(t) + ' rows' })), ...Sql.KEYWORDS.map((k) => ({ v: k, k: 'kw' })), ...Sql.FUNCTIONS.map((f) => ({ v: f, k: 'fn', hint: 'function' }))];
        const seen = new Set();
        cands = pool.filter((c) => { const key = c.v.toLowerCase(); if (seen.has(key + c.k) || !key.startsWith(p) || key === p) return false; seen.add(key + c.k); return true; });
        if (cands.length < 8) cands = cands.concat(pool.filter((c) => { const key = c.v.toLowerCase(); return !key.startsWith(p) && key.includes(p) && p.length > 1 && !seen.has(key + c.k) && seen.add(key + c.k); }));
        acRange = [pos - m[3].length, pos];
      }
      acItems = cands.slice(0, 8); acIdx = 0;
      if (!acItems.length) return closeAc();
      ac.innerHTML = acItems.map((c, i) => `<div class="ac-it ${i === 0 ? 'on' : ''}" data-i="${i}"><i class="ac-k ac-${c.k}">${{ pk: 'PK', fk: 'FK', col: 'col', table: 'tbl', kw: 'kw', fn: 'fx' }[c.k]}</i><b>${esc(c.v)}</b>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</div>`).join('');
      const lines = before.split('\n'); const st = getComputedStyle(ta); const lh = parseFloat(st.lineHeight) || 22;
      const x = (lines[lines.length - 1].length - (acRange[1] - acRange[0])) * cw() + parseFloat(st.paddingLeft) - ta.scrollLeft + ta.offsetLeft;
      const y = lines.length * lh + parseFloat(st.paddingTop) - ta.scrollTop + 4;
      ac.style.left = Math.max(4, Math.min(x, root.clientWidth - 260)) + 'px'; ac.style.top = y + 'px'; ac.hidden = false;
    }
    function closeAc() { ac.hidden = true; acItems = []; }
    function accept(i = acIdx) {
      const c = acItems[i]; if (!c) return;
      let txt = c.v; if (c.k === 'fn') txt += '(';
      replaceRange(acRange[0], acRange[1], txt, acRange[0] + txt.length); closeAc(); ta.focus();
    }
    ac.addEventListener('mousedown', (e) => { const it = e.target.closest('.ac-it'); if (it) { e.preventDefault(); accept(+it.dataset.i); } });

    ta.addEventListener('keydown', (e) => {
      if (!ac.hidden && acItems.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); acIdx = (acIdx + (e.key === 'ArrowDown' ? 1 : -1) + acItems.length) % acItems.length; ac.querySelectorAll('.ac-it').forEach((x, i) => x.classList.toggle('on', i === acIdx)); return; }
        if (e.key === 'Tab' || (e.key === 'Enter' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); accept(); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAc(); return; }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); closeAc(); onRun && onRun(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === '/') { e.preventDefault(); toggleComment(); return; }
      if ((e.shiftKey && e.altKey && e.key.toLowerCase() === 'f') || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f')) { e.preventDefault(); onFormat && onFormat(); return; }
      if (e.key === 'Tab') { e.preventDefault(); replaceRange(ta.selectionStart, ta.selectionEnd, '  '); return; }
      if (e.key === 'Enter') { /* keep indentation */
        const v = ta.value, s = v.lastIndexOf('\n', ta.selectionStart - 1) + 1; const ind = /^\s*/.exec(v.slice(s, ta.selectionStart))[0];
        e.preventDefault(); replaceRange(ta.selectionStart, ta.selectionEnd, '\n' + ind); return;
      }
      const pairs = { '(': ')', "'": "'" };
      if (pairs[e.key] && ta.selectionStart !== ta.selectionEnd) { e.preventDefault(); const s = ta.selectionStart, en = ta.selectionEnd; replaceRange(s, en, e.key + ta.value.slice(s, en) + pairs[e.key], s + 1, en + 1); return; }
      if (e.key === ')' && ta.value[ta.selectionStart] === ')' && ta.selectionStart === ta.selectionEnd) { const before = ta.value.slice(0, ta.selectionStart); if ((before.match(/\(/g) || []).length > (before.match(/\)/g) || []).length) { e.preventDefault(); ta.setSelectionRange(ta.selectionStart + 1, ta.selectionStart + 1); } }
    });
    paint();
    return {
      el: root, ta,
      get value() { return ta.value; },
      set(v) { ta.value = v; paint(); onChange && onChange(v); },
      insert(text) { replaceRange(ta.selectionStart, ta.selectionEnd, text); ta.focus(); },
      selected() { return ta.value.slice(ta.selectionStart, ta.selectionEnd); },
      focus() { ta.focus(); },
      goto(pos) { ta.focus(); ta.setSelectionRange(pos, pos); const lh = parseFloat(getComputedStyle(ta).lineHeight) || 22; const line = ta.value.slice(0, pos).split('\n').length; ta.scrollTop = Math.max(0, (line - 3) * lh); markLine(); },
      caret,
    };
  };

  /* ============================ Result rendering ============================ */
  const isNum = (v) => typeof v === 'number';
  const colType = (rows, i) => { let t = null; for (const r of rows) { const v = r[i]; if (v == null) continue; const k = isNum(v) ? 'num' : /^\d{4}-\d{2}-\d{2}/.test(v) ? 'date' : 'text'; if (t && t !== k) return 'text'; t = k; if (rows.length > 200 && r === rows[200]) break; } return t || 'null'; };
  const pkTable = {}; SCHEMA_ORDER.forEach((t) => (pkTable[SCHEMA[t].pk.toLowerCase()] = t));
  function linkTarget(r, i) {
    const s = r.sources && r.sources[i];
    if (s && s.table) { const f = SCHEMA[s.table].fields.find((x) => x.key === s.col); if (f && f.type === 'pk') return s.table; if (f && f.type === 'fk') return f.ref; }
    const name = r.columns[i].toLowerCase(); return pkTable[name] || null;
  }
  App.sqlCell = (v, target) => {
    if (v == null) return '<span class="null">NULL</span>';
    if (target && isNum(v) && Store.get(target, v)) return `<button class="cell-link" data-open="${target}:${v}" title="${esc(Store.label(target, v))}">${v}</button>`;
    if (isNum(v)) return `<span class="n">${Number.isInteger(v) ? fmt.num(v) : fmt.num(Math.round(v * 100) / 100)}</span>`;
    const s = String(v); return s.length > 140 ? `<span title="${esc(s)}">${esc(s.slice(0, 140))}…</span>` : esc(s);
  };
  App.sqlGrid = (r, { max = 1000, sort } = {}) => {
    let rows = r.rows;
    if (sort) { const { i, dir } = sort; rows = rows.slice().sort((a, b) => { const x = a[i], y = b[i]; if (x == null) return y == null ? 0 : -dir; if (y == null) return dir; return (isNum(x) && isNum(y) ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * dir; }); }
    const types = r.columns.map((_, i) => colType(r.rows, i)), targets = r.columns.map((_, i) => linkTarget(r, i));
    const body = rows.slice(0, max).map((row, ri) => `<tr style="--i:${Math.min(ri, 30)}"><td class="rn">${ri + 1}</td>${row.map((v, i) => `<td class="${types[i] === 'num' ? 'r' : ''}">${App.sqlCell(v, targets[i])}</td>`).join('')}</tr>`).join('');
    return `<div class="rgrid-wrap"><table class="rgrid"><thead><tr><th class="rn">#</th>${r.columns.map((c, i) => `<th data-sort-i="${i}" class="${types[i] === 'num' ? 'r' : ''} ${sort && sort.i === i ? 'sorted' : ''}"><span>${esc(c)}</span><em class="ty ty-${types[i]}">${types[i]}</em>${sort && sort.i === i ? icon(sort.dir > 0 ? 'up' : 'down', 12) : ''}</th>`).join('')}</tr></thead>
      <tbody>${body || `<tr><td colspan="${r.columns.length + 1}"><div class="empty sm"><b>Empty set</b><small>The query ran fine but matched no rows.</small></div></td></tr>`}</tbody></table></div>
      ${rows.length > max ? `<div class="rgrid-more">Showing the first ${fmt.num(max)} of ${fmt.num(rows.length)} rows</div>` : ''}`;
  };

  /* Visual query plan */
  App.sqlPlan = (r) => {
    const plan = r.plan || []; if (!plan.length) return `<div class="empty sm"><b>No plan</b><small>Only SELECT queries have an execution plan.</small></div>`;
    const max = Math.max(1, ...plan.map((p) => Math.max(p.rows || 0, p.scanned || 0)));
    const tips = [];
    if (plan.some((p) => p.op === 'Full table scan') && plan.some((p) => p.op === 'Filter')) tips.push(['filter', 'The filter runs after a full scan. Filtering on a primary or foreign key lets the engine jump straight to matching rows instead.']);
    if (plan.some((p) => /hash/.test(p.op))) tips.push(['zap', 'Hash joins build a lookup table on the join key once, so each row finds its partner in constant time instead of scanning the other table.']);
    if (plan.some((p) => /nested loop/.test(p.op))) tips.push(['alert', 'A nested-loop join compares every pair of rows. Add an equality (a.x = b.y) to the ON clause to get a hash join.']);
    if (r.correlated) tips.push(['history', `A correlated subquery ran ${fmt.num(r.subRuns)} times (once per outer row). Rewriting it as a JOIN with GROUP BY usually runs it once.`]);
    else if (r.subRuns) tips.push(['check', `Subqueries ran once and were cached (${fmt.num(r.subHits)} reuses) because they don't depend on the outer row.`]);
    if (plan.some((p) => /lookup/.test(p.op))) tips.push(['key', 'An index lookup read only the matching rows — no full table scan needed.']);
    return `<div class="plan">
      <div class="plan-sum"><div><small>Total time</small><b>${r.ms < 1 ? r.ms.toFixed(2) : r.ms.toFixed(1)} ms</b></div><div><small>Rows read</small><b>${fmt.num(r.scanned || 0)}</b></div><div><small>Rows returned</small><b>${fmt.num(r.rows ? r.rows.length : 0)}</b></div><div><small>Steps</small><b>${plan.length}</b></div></div>
      <ol class="plan-steps">${plan.map((p, i) => `<li style="--d:${i * 70}ms"><span class="plan-ic">${icon(p.ic || 'grid', 16)}</span><div class="plan-b"><div class="plan-h"><b>${esc(p.op)}</b>${p.scanned != null && p.scanned !== p.rows ? `<span class="plan-io">${fmt.num(p.scanned)} → <b>${fmt.num(p.rows)}</b> rows</span>` : `<span class="plan-io"><b>${fmt.num(p.rows)}</b> rows</span>`}</div>
        ${p.detail ? `<code class="plan-d">${Sql.highlight(p.detail)}</code>` : ''}${p.note ? `<small class="plan-n">${esc(p.note)}</small>` : ''}
        <div class="plan-bar"><i style="--w:${((p.rows || 0) / max) * 100}%"></i>${p.scanned != null ? `<s style="--w:${(p.scanned / max) * 100}%"></s>` : ''}</div></div></li>`).join('')}</ol>
      ${tips.length ? `<div class="plan-tips">${tips.map(([ic, t]) => `<div>${icon(ic, 16)}<span>${t}</span></div>`).join('')}</div>` : ''}</div>`;
  };

  /* ================================ Page ================================ */
  const sideSchema = () => SCHEMA_ORDER.slice().sort((a, b) => a.localeCompare(b)).map((t) => `<div class="tree-t ${S.open.has(t) ? 'open' : ''}" data-t="${t}">
      <button class="tree-h" data-toggle="${t}">${icon('right', 13, 'tree-car')}${icon(SCHEMA[t].icon, 15)}<b>${t}</b><em>${fmt.compact(Store.count(t))}</em><span class="tree-run" data-q="${t}" title="SELECT * FROM ${t}">${icon('play', 12)}</span></button>
      <div class="tree-cols">${SCHEMA[t].fields.map((f) => `<button class="tree-c" data-ins="${f.key}" title="Insert ${f.key}">${f.type === 'pk' ? `<i class="k pk">PK</i>` : f.type === 'fk' ? `<i class="k fk">FK</i>` : '<i class="k"></i>'}<span>${f.key}</span><small>${Sql.SQL_TYPE[f.type].replace(/\(.*\)/, '')}</small></button>`).join('')}</div></div>`).join('');
  const sideExamples = () => EX.map((g) => `<div class="ex-g"><div class="ex-h">${icon(g.icon, 14)} ${g.group}</div>${g.items.map(([t, d, q], i) => `<button class="ex" data-ex="${esc(g.group)}|${i}"><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join('')}</div>`).join('');
  const sideHistory = () => (S.hist.length ? S.hist.map((h, i) => `<button class="hist ${h.ok ? '' : 'bad'}" data-hist="${i}"><code>${esc(h.q.replace(/--[^\n]*\n?/g, '').replace(/\s+/g, ' ').trim().slice(0, 110))}</code><small>${h.ok ? icon('check', 12) : icon('alert', 12)} ${esc(h.info)} · ${fmt.rel(h.ts)}</small></button>`).join('') + `<button class="btn ghost sm clear-h" id="clearHist">${icon('trash', 14)} Clear history</button>`
    : `<div class="empty sm"><div class="empty-ic">${icon('history', 22)}</div><b>No history yet</b><small>Queries you run appear here.</small></div>`);

  function resultHtml() {
    if (S.running) return `<div class="res-running"><div class="res-bar"></div><span>${icon('database', 16)} Executing…</span></div>`;
    if (S.err) {
      const e = S.err; const src = S.errSrc || ''; let where = '';
      if (e.pos != null && src) {
        const before = src.slice(0, e.pos); const line = before.split('\n').length; const col = before.length - before.lastIndexOf('\n');
        const text = src.split('\n')[line - 1] || '';
        where = `<div class="err-at"><small>Line ${line}, column ${col}</small><pre><span class="ln">${line}</span>${esc(text)}\n<span class="ln"> </span>${' '.repeat(Math.max(0, col - 1))}<b>^</b></pre></div>`;
      }
      const partial = (e.partial || []).length ? `<p class="muted">${e.partial.length} earlier statement${e.partial.length === 1 ? '' : 's'} ran successfully before this one.</p>` : '';
      return `<div class="res-err"><span class="err-ic">${icon('alert', 22)}</span><div><b>${e.name === 'SqlError' || e instanceof Sql.SqlError ? 'Query failed' : 'Error'}</b><p>${esc(e.message)}</p>${e.hint ? `<p class="err-hint">${icon('sparkles', 14)} ${esc(e.hint)}</p>` : ''}${where}${partial}</div></div>`;
    }
    if (!S.out) {
      return `<div class="res-empty"><div class="res-art">${icon('terminal', 30)}</div><b>Run a query to see results</b><small>Press <kbd>Ctrl</kbd><kbd>Enter</kbd>, or try one of these</small>
        <div class="res-try">${[['Reports', 0], ['Joins', 1], ['Subqueries', 0], ['Metadata', 5]].map(([g, i]) => { const it = EX.find((x) => x.group === g).items[i]; return `<button class="chip-btn" data-ex="${g}|${i}">${icon('play', 11)} ${esc(it[0])}</button>`; }).join('')}</div></div>`;
    }
    const all = S.out.results, r = all[Math.min(S.sel, all.length - 1)];
    const stmts = all.length > 1 ? `<div class="stmts">${all.map((x, i) => `<button class="${i === S.sel ? 'on' : ''}" data-stmt="${i}">${icon(x.kind === 'write' ? 'edit' : 'table', 13)} ${i + 1}. ${esc(x.text.replace(/--[^\n]*\n?/g, '').replace(/\s+/g, ' ').trim().slice(0, 34))}</button>`).join('')}</div>` : '';
    if (r.kind === 'write') {
      const verb = { INSERT: 'inserted into', UPDATE: 'updated in', DELETE: 'deleted from' }[r.verb];
      return `${stmts}<div class="res-write"><span class="ok-burst">${icon('check', 26)}</span><div><b><span data-count="${r.affected}">0</span> row${r.affected === 1 ? '' : 's'} ${verb} <code>${r.table}</code></b>
        <p class="muted">${r.verb === 'UPDATE' && r.matched !== r.affected ? `${fmt.num(r.matched)} matched, ${fmt.num(r.affected)} changed · ` : ''}${r.insertId ? `Last insert id <b>${r.insertId}</b> · ` : ''}${r.ms.toFixed(1)} ms · committed and saved</p>
        <div class="row-gap"><a class="btn ghost sm" href="#/t/${r.table}">${icon('table', 15)} Open ${esc(SCHEMA[r.table].label)}</a><button class="btn ghost sm" data-q="${r.table}">${icon('play', 13)} SELECT * FROM ${r.table}</button></div></div></div>`;
    }
    if (r.kind === 'msg') return `${stmts}<div class="res-write"><span class="ok-burst">${icon('check', 26)}</span><div><b>OK</b><p class="muted">${esc(r.msg)}</p></div></div>`;
    const tabs = [['results', 'Results', 'table'], ['chart', 'Chart', 'chart'], ['plan', 'Execution plan', 'zap']];
    if (r.ddl) tabs.push(['ddl', 'DDL', 'code']);
    const tab = tabs.some((t) => t[0] === S.tab) ? S.tab : r.kind === 'plan' ? 'plan' : 'results';
    return `${stmts}<header class="res-h"><div class="res-stat"><span class="ok-dot"></span><b>${fmt.num(r.rows.length)} row${r.rows.length === 1 ? '' : 's'}</b><span class="muted">in ${r.ms < 1 ? r.ms.toFixed(2) : r.ms.toFixed(1)} ms</span>${r.scanned ? `<span class="muted">· ${fmt.num(r.scanned)} rows read</span>` : ''}</div>
      <div class="tabs sm res-tabs">${tabs.map(([k, l, ic]) => `<button class="tab ${k === tab ? 'on' : ''}" data-rtab="${k}">${icon(ic, 14)} ${l}</button>`).join('')}</div>
      <div class="res-acts"><button class="icon-btn sm" id="copyRes" title="Copy as tab-separated text">${icon('copy', 15)}</button><button class="icon-btn sm" id="csvRes" title="Download CSV">${icon('download', 15)}</button></div></header>
      <div class="res-body" data-tab="${tab}">${tab === 'results' ? App.sqlGrid(r, { sort: S.sort }) : tab === 'plan' ? App.sqlPlan(r) : tab === 'ddl' ? `<pre class="ddl">${Sql.highlight(r.ddl)}</pre>` : chartHtml(r)}</div>`;
  }

  function chartHtml(r) {
    const types = r.columns.map((_, i) => colType(r.rows, i));
    const nums = types.map((t, i) => (t === 'num' ? i : -1)).filter((i) => i >= 0);
    if (!nums.length || !r.rows.length) return `<div class="empty sm"><div class="empty-ic">${icon('chart', 22)}</div><b>Nothing to chart</b><small>Charts need at least one numeric column — try GROUP BY with COUNT or SUM.</small></div>`;
    const labels = types.map((t, i) => i).filter((i) => !(nums.length > 1 && i === nums[0] && types[i] === 'num' && /_id$/.test(r.columns[i])));
    const C = S.chart; const x = C.x != null && C.x < r.columns.length ? C.x : (types.findIndex((t) => t !== 'num') >= 0 ? types.findIndex((t) => t !== 'num') : 0);
    let ys = (C.ys || []).filter((i) => nums.includes(i) && i !== x); if (!ys.length) ys = nums.filter((i) => i !== x && !/_id$/.test(r.columns[i])).slice(0, types[x] === 'text' && r.rows.length <= 16 ? 1 : 2); if (!ys.length) ys = nums.filter((i) => i !== x).slice(0, 1); if (!ys.length) ys = [nums[0]];
    return `<div class="chart-ctl"><label>Label <div class="select-wrap sm"><select id="chX">${r.columns.map((c, i) => `<option value="${i}" ${i === x ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>${icon('down', 14)}</div></label>
      <div class="chart-ys">${nums.map((i) => `<label class="chk-pill ${ys.includes(i) ? 'on' : ''}"><input type="checkbox" data-y="${i}" ${ys.includes(i) ? 'checked' : ''}/>${esc(r.columns[i])}</label>`).join('')}</div></div>
      <div id="resChart" class="res-chart" data-x="${x}" data-ys="${ys.join(',')}"></div>${r.rows.length > 40 ? `<p class="faint pad-s">Showing the first 40 of ${r.rows.length} rows.</p>` : ''}`;
  }
  const PAL = ['var(--accent)', 'var(--violet)', 'var(--amber)', 'var(--sky)', 'var(--coral)'];
  function drawChart(root, r) {
    const host = root.querySelector('#resChart'); if (!host) return;
    const x = +host.dataset.x, ys = host.dataset.ys.split(',').map(Number);
    const rows = r.rows.slice(0, 40); const label = (v) => (v == null ? 'NULL' : String(v).length > 14 ? String(v).slice(0, 13) + '…' : String(v));
    const big = (v) => (Math.abs(v) >= 1e4 ? fmt.compact(v) : fmt.num(Math.round(v * 10) / 10));
    if (ys.length === 1 && rows.length <= 16) App.barChart(host, { data: rows.map((row, i) => ({ label: label(row[x]), value: +row[ys[0]] || 0, color: PAL[i % 1] })), height: 280, format: big });
    else App.areaChart(host, { labels: rows.map((row) => label(row[x])), series: ys.map((i, k) => ({ name: r.columns[i], values: rows.map((row) => +row[i] || 0), color: PAL[k % PAL.length] })), height: 290, format: big });
  }

  App.pages.sql = {
    keep: true,
    render() {
      App.setCrumbs([{ label: 'Database' }, { label: 'SQL console' }]);
      const rows = SCHEMA_ORDER.reduce((a, t) => a + Store.count(t), 0);
      return `<div class="page-head"><div><div class="eyebrow">${icon('terminal', 15)} Database</div><h1>SQL console</h1><p class="muted">Query the live hospital data with real SQL — joins, grouping, subqueries, inserts, updates and deletes, enforced by the same foreign keys as your schema.</p></div>
        <div class="head-actions"><span class="conn"><span class="conn-dot"></span><div><b>${Sql.DB_NAME}</b><small>MySQL 8 dialect · ${fmt.num(rows)} rows</small></div></span></div></div>
      <div class="sqlc">
        <aside class="card sqlc-side">
          <div class="seg full side-tabs" id="sideTabs">${[['schema', 'Schema', 'database'], ['examples', 'Examples', 'book'], ['history', 'History', 'history']].map(([k, l, ic]) => `<button data-side="${k}" class="${S.side === k ? 'on' : ''}">${icon(ic, 14)} ${l}</button>`).join('')}</div>
          <div class="sqlc-side-b" id="sideBody"></div>
        </aside>
        <div class="sqlc-main">
          <section class="card sqlc-ed">
            <div class="sqlc-bar"><span class="file-tab">${icon('code', 14)} query.sql</span><span class="grow"></span>
              <button class="btn ghost sm" id="fmtBtn" title="Format (Shift+Alt+F)">${icon('wand', 15)} <span class="hide-sm">Format</span></button>
              <button class="btn ghost sm" id="explainBtn" title="Show the execution plan">${icon('zap', 15)} <span class="hide-sm">Explain</span></button>
              <button class="btn primary sm run-btn" id="runBtn">${icon('play', 14)} Run <kbd>Ctrl ↵</kbd></button></div>
            <div id="ed"></div>
            <div class="sqlc-foot"><span>${icon('sparkles', 13)} Autocomplete as you type · <kbd>Tab</kbd> accept · <kbd>Ctrl</kbd><kbd>/</kbd> comment · run a selection to execute just that part</span><span class="grow"></span><span class="mono faint" id="pos">Ln 1, Col 1</span></div>
          </section>
          <section class="card sqlc-res" id="res"></section>
        </div>
      </div>`;
    },
    mount(root) {
      const res = root.querySelector('#res'), side = root.querySelector('#sideBody');
      const drawSide = () => { side.innerHTML = S.side === 'schema' ? sideSchema() : S.side === 'examples' ? sideExamples() : sideHistory(); };
      const drawRes = (animate) => {
        res.innerHTML = resultHtml(); if (animate) { res.classList.remove('flash'); void res.offsetWidth; res.classList.add('flash'); }
        App.countUp(res);
        const r = S.out && S.out.results[Math.min(S.sel, S.out.results.length - 1)];
        if (r && res.querySelector('#resChart')) drawChart(res, r);
      };
      const ed = App.sqlEditor(root.querySelector('#ed'), {
        value: S.text,
        onChange: (v) => { S.text = v; localStorage.setItem('ahmedcare.sql.text', v); },
        onRun: () => run(), onFormat: () => format(),
      });
      ed.el.addEventListener('caret', (e) => (root.querySelector('#pos').textContent = `Ln ${e.detail.line}, Col ${e.detail.col}`));
      const format = () => { const sel = ed.selected(); if (sel.trim()) ed.insert(Sql.format(sel)); else ed.set(Sql.format(ed.value)); App.toast('Query formatted'); };

      async function run(opts = {}) {
        const sel = ed.selected(); let q = (opts.text || (sel.trim() ? sel : ed.value));
        if (opts.explain && !/^\s*(--[^\n]*\n\s*)*EXPLAIN/i.test(q)) q = 'EXPLAIN ' + q.replace(/^\s*(--[^\n]*\n\s*)*/, '');
        if (!q.trim()) return;
        let stmts; try { stmts = Sql.parse(q); } catch (e) { stmts = null; }
        if (stmts) {
          const risky = stmts.filter((s) => (s.type === 'delete' || s.type === 'update') && !s.where);
          if (risky.length && !(await App.confirm({ title: `${risky[0].type === 'delete' ? 'Delete' : 'Update'} every row?`, message: `<code>${esc(risky[0].text.slice(0, 80))}</code> has no <b>WHERE</b> clause, so it affects <b>all ${fmt.num(Store.count(Sql.tableName(risky[0].ref.name)))}</b> rows in <span class="mono">${esc(risky[0].ref.name)}</span>.`, confirm: 'Run anyway' }))) return;
        }
        S.running = true; S.err = null; drawRes();
        root.querySelector('#runBtn').classList.add('loading');
        await new Promise((r) => setTimeout(r, 30));
        const t0 = performance.now();
        try {
          /* connected to MySQL: changes are made in MySQL itself (in one transaction), then the app reloads */
          const writes = Store.live === 'mysql' && stmts && stmts.some((s) => ['insert', 'update', 'delete'].includes(s.type));
          const out = writes ? await (async () => {
            const t1 = performance.now(); const r = await Store._req('POST', '/_sql', { sql: q }); await Store.reloadAll(); const ms = performance.now() - t1;
            return { results: r.results.map((x, i) => { const st = stmts[i] || {}; return x.affected != null
              ? { kind: 'write', verb: String(st.type || 'update').toUpperCase(), table: SCHEMA[st.table] ? st.table : (Sql.table ? Sql.table(st.table) : st.table), affected: x.affected, matched: x.affected, insertId: x.insertId, ms, text: st.text || '' }
              : { kind: 'msg', msg: `${x.rows} rows read in MySQL`, text: st.text || '' }; }) };
          })() : await Sql.execute(q, { plan: true });
          S.out = out; S.sel = out.results.length - 1; S.sort = null; S.chart = {};
          const last = out.results[S.sel];
          if (last.kind === 'plan') S.tab = 'plan'; else if (S.tab === 'plan' && !opts.keepTab) S.tab = 'results'; else if (last.ddl) S.tab = 'ddl'; else if (S.tab === 'ddl') S.tab = 'results';
          const info = last.kind === 'write' ? `${last.affected} row${last.affected === 1 ? '' : 's'} ${last.verb.toLowerCase()}` : last.kind === 'msg' ? 'OK' : `${last.rows.length} rows`;
          S.hist.unshift({ q: q.trim(), ok: true, info, ts: Date.now() });
          const reads = out.results.filter((x) => x.kind !== 'write');
          if (reads.length) Store.addLog(reads.map((x) => x.text).join(';\n') + ';', { source: 'console', ms: performance.now() - t0, rows: reads[reads.length - 1].rows ? reads[reads.length - 1].rows.length : 0, read: true });
        } catch (e) {
          S.err = e; S.errSrc = q; S.out = null;
          S.hist.unshift({ q: q.trim(), ok: false, info: e.message.slice(0, 60), ts: Date.now() });
          if (e.pos != null && !sel.trim() && q === ed.value) setTimeout(() => ed.goto(e.pos), 50);
          Store.addLog(q.trim(), { source: 'console', failed: true, error: e.message });
        }
        S.hist = S.hist.slice(0, 40); saveHist();
        S.running = false; root.querySelector('#runBtn').classList.remove('loading');
        drawRes(true); if (S.side !== 'examples') drawSide();
      }
      App.pages.sql._run = run;

      /* side panel */
      root.querySelector('#sideTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-side]'); if (!b) return; S.side = b.dataset.side; root.querySelectorAll('#sideTabs button').forEach((x) => x.classList.toggle('on', x === b)); drawSide(); });
      side.addEventListener('click', (e) => {
        const qrun = e.target.closest('[data-q]'); if (qrun) { e.stopPropagation(); ed.set(`SELECT *\nFROM ${qrun.dataset.q}\nLIMIT 100;`); return run(); }
        const tg = e.target.closest('[data-toggle]'); if (tg) { const t = tg.dataset.toggle; S.open.has(t) ? S.open.delete(t) : S.open.add(t); tg.parentElement.classList.toggle('open'); return; }
        const ins = e.target.closest('[data-ins]'); if (ins) return ed.insert(ins.dataset.ins);
        const ex = e.target.closest('[data-ex]'); if (ex) { const [g, i] = ex.dataset.ex.split('|'); const it = EX.find((x) => x.group === g).items[+i]; ed.set(it[2]); side.querySelectorAll('.ex').forEach((x) => x.classList.toggle('on', x === ex)); return run(); }
        const h = e.target.closest('[data-hist]'); if (h) { ed.set(S.hist[+h.dataset.hist].q); return ed.focus(); }
        if (e.target.closest('#clearHist')) { S.hist = []; saveHist(); drawSide(); }
      });
      side.addEventListener('dblclick', (e) => { const tg = e.target.closest('[data-toggle]'); if (tg) { ed.insert(tg.dataset.toggle); } });

      /* results panel */
      res.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-rtab]'); if (t) { S.tab = t.dataset.rtab; return drawRes(); }
        const st = e.target.closest('[data-stmt]'); if (st) { S.sel = +st.dataset.stmt; S.sort = null; return drawRes(); }
        const th = e.target.closest('[data-sort-i]'); if (th) { const i = +th.dataset.sortI; S.sort = S.sort && S.sort.i === i ? (S.sort.dir > 0 ? { i, dir: -1 } : null) : { i, dir: 1 }; return drawRes(); }
        const o = e.target.closest('[data-open]'); if (o) { const [tb, id] = o.dataset.open.split(':'); return tb === 'patient' ? (location.hash = `#/patient/${id}`) : App.openDetail(tb, +id); }
        const ex = e.target.closest('[data-ex]'); if (ex) { const [g, i] = ex.dataset.ex.split('|'); ed.set(EX.find((x) => x.group === g).items[+i][2]); return run(); }
        const q = e.target.closest('[data-q]'); if (q) { ed.set(`SELECT *\nFROM ${q.dataset.q}\nORDER BY ${SCHEMA[q.dataset.q].pk} DESC\nLIMIT 50;`); return run(); }
        const r = S.out && S.out.results[Math.min(S.sel, S.out.results.length - 1)]; if (!r || !r.rows) return;
        if (e.target.closest('#csvRes')) { const csv = [r.columns.join(',')].concat(r.rows.map((row) => row.map((v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(','))).join('\n'); App.download('query_result.csv', csv, 'text/csv'); App.toast(`Exported ${r.rows.length} rows`); }
        if (e.target.closest('#copyRes')) { const tsv = [r.columns.join('\t')].concat(r.rows.map((row) => row.map((v) => (v == null ? 'NULL' : v)).join('\t'))).join('\n'); try { await navigator.clipboard.writeText(tsv); App.toast(`Copied ${r.rows.length} rows`); } catch { App.toast('Clipboard is blocked here — use Download CSV instead', 'err'); } }
      });
      res.addEventListener('change', (e) => {
        const r = S.out && S.out.results[Math.min(S.sel, S.out.results.length - 1)]; if (!r) return;
        if (e.target.id === 'chX') { S.chart.x = +e.target.value; drawRes(); }
        if (e.target.dataset.y != null) { S.chart.ys = [...res.querySelectorAll('[data-y]:checked')].map((x) => +x.dataset.y); if (!S.chart.ys.length) S.chart.ys = [+e.target.dataset.y]; drawRes(); }
      });

      root.querySelector('#runBtn').onclick = () => run();
      root.querySelector('#explainBtn').onclick = () => run({ explain: true });
      root.querySelector('#fmtBtn').onclick = format;
      App.pages.sql._mountAgain = () => { ed.set(S.text); if (S.autoRun) { S.autoRun = false; run(); } };
      App.pages.sql.refresh = () => { if (S.side === 'schema') drawSide(); };
      drawSide(); drawRes();
      if (S.autoRun) { S.autoRun = false; run(); } else setTimeout(() => ed.focus(), 80);
    },
  };
})();
