/* =========================================================================
   AHMEDCARE · Generic table page (works for all 14 tables), record drawer,
          and the prescription builder
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;

  /* ----------------------- Computed / derived columns ----------------------- */
  const isOccupied = (roomId) => Store.all('Adimission').some((a) => +a.room_id === +roomId && a.status === 'Admitted');
  const rxTotal = (rxId) => Store.where('prescriptionitem', 'prescriotion_id', rxId).reduce((a, it) => a + (Store.get('medicine', it.medicine_id)?.unit_price || 0) * it.quantity, 0);
  App.rxTotal = rxTotal;
  const COMPUTED = {
    patient: [{ label: 'Visits', align: 'r', get: (r) => Store.where('appointment', 'patient_id', r.patient_id).length, render: (v) => `<span class="num">${v}</span>` }],
    employee: [{ label: 'Patients seen', align: 'r', get: (r) => Store.where('appointment', 'employee_id', r.employee_id).filter((a) => a.status === 'Completed').length, render: (v) => `<span class="num">${v || '<span class=faint>—</span>'}</span>` }],
    Departments: [{ label: 'Staff', align: 'r', get: (r) => Store.where('employee', 'department_id', r.department_id).length, render: (v) => `<span class="num">${v}</span>` },
      { label: 'Labs in building', align: 'r', get: (r) => Store.where('laboratory', 'building_id', r.building_id).length, render: (v) => `<span class="num">${v}</span>` }],
    buildings: [{ label: 'Floors', align: 'r', get: (r) => Store.where('Floors', 'building_id', r.building_id).length, render: (v) => `<span class="num">${v}</span>` },
      { label: 'Rooms', align: 'r', get: (r) => Store.where('Room', 'building_id', r.building_id).length, render: (v) => `<span class="num">${v}</span>` }],
    Floors: [{ label: 'Rooms', align: 'r', get: (r) => Store.where('Room', 'floor_id', r.floor_id).length, render: (v) => `<span class="num">${v}</span>` }],
    Room: [{ label: 'Occupancy', get: (r) => (BED_TYPES.includes(r.room_type) ? (isOccupied(r.room_id) ? 2 : 1) : 0), render: (v) => (v === 2 ? App.chip('Occupied', 'coral') : v === 1 ? App.chip('Available', 'accent') : '<span class="faint">n/a</span>') }],
    prescription: [{ label: 'Medicines', get: (r) => Store.where('prescriptionitem', 'prescriotion_id', r.prescription_id).length,
      render: (v, r) => { const its = Store.where('prescriptionitem', 'prescriotion_id', r.prescription_id); return its.length ? `<span class="pill-stack">${its.slice(0, 2).map((it) => `<span class="pill-tag">${icon('pill', 12)}${esc((Store.get('medicine', it.medicine_id)?.medicine_name || '').split(' ')[0])}</span>`).join('')}${its.length > 2 ? `<span class="pill-tag more">+${its.length - 2}</span>` : ''}</span>` : '<span class="faint">No items</span>'; } },
      { label: 'Cost', align: 'r', get: (r) => rxTotal(r.prescription_id), render: (v) => `<span class="num">${fmt.money(v)}</span>` }],
    prescriptionitem: [{ label: 'Line total', align: 'r', get: (r) => (Store.get('medicine', r.medicine_id)?.unit_price || 0) * r.quantity, render: (v) => `<span class="num">${fmt.money(v)}</span>` }],
    medicine: [{ label: 'Prescribed', align: 'r', get: (r) => Store.where('prescriptionitem', 'medicine_id', r.medicine_id).length, render: (v) => `<span class="num">${v}×</span>` }],
    Adimission: [{ label: 'Stay', align: 'r', get: (r) => { const a = fmt.parse(r.admission_date), d = r.discharge_date ? fmt.parse(r.discharge_date) : new Date(); return a ? Math.max(0, Math.round((d - a) / 864e5)) : 0; }, render: (v) => `<span class="num">${v} d</span>` }],
  };
  App.COMPUTED = COMPUTED;

  /* Table-specific summary strips */
  function summary(table) {
    const sum = (rows, k) => rows.reduce((a, r) => a + (+r[k] || 0), 0);
    const tile = (label, value, tone, sub = '', fmtType = '') => `<div class="mini-stat tone-${tone}"><small>${label}</small><b ${fmtType ? `data-count="${value}" data-fmt="${fmtType}"` : ''}>${fmtType ? '' : value}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    if (table === 'invoice') {
      const rows = Store.all('invoice');
      const by = (s) => rows.filter((r) => r.status === s);
      return tile('Collected', sum(by('Paid'), 'total_amount'), 'accent', `${by('Paid').length} paid invoices`, 'money') + tile('Pending', sum(by('Pending'), 'total_amount'), 'sky', `${by('Pending').length} awaiting payment`, 'money')
        + tile('Overdue', sum(by('Overdue'), 'total_amount'), 'coral', `${by('Overdue').length} past due`, 'money') + tile('Avg. invoice', rows.length ? sum(rows, 'total_amount') / rows.length : 0, 'violet', 'across all statuses', 'money');
    }
    if (table === 'appointment') {
      const rows = Store.all('appointment'); const today = fmt.iso(new Date());
      const t = rows.filter((r) => r.appointment_date === today);
      const done = rows.filter((r) => r.status === 'Completed').length, closed = rows.filter((r) => r.status !== 'Scheduled').length;
      return tile('Today', t.length, 'sky', `${t.filter((r) => r.status === 'Scheduled').length} still to come`, 'n') + tile('Upcoming', rows.filter((r) => r.appointment_date > today && r.status === 'Scheduled').length, 'violet', 'scheduled ahead', 'n')
        + tile('Completion rate', closed ? (done / closed) * 100 : 0, 'accent', 'of past appointments', 'pct') + tile('No-shows', rows.filter((r) => r.status === 'No-show').length, 'amber', 'all time', 'n');
    }
    if (table === 'Adimission') {
      const rows = Store.all('Adimission'); const cur = rows.filter((r) => r.status === 'Admitted');
      const beds = Store.all('Room').filter((r) => BED_TYPES.includes(r.room_type)).length;
      const los = rows.filter((r) => r.discharge_date).map((r) => (fmt.parse(r.discharge_date) - fmt.parse(r.admission_date)) / 864e5);
      return tile('Currently admitted', cur.length, 'coral', 'inpatients right now', 'n') + tile('Bed occupancy', beds ? (cur.length / beds) * 100 : 0, 'amber', `${cur.length} of ${beds} beds`, 'pct')
        + tile('Avg. length of stay', los.length ? (los.reduce((a, b) => a + b, 0) / los.length).toFixed(1) + ' days' : '—', 'violet', 'discharged patients') + tile('Total admissions', rows.length, 'accent', 'all time', 'n');
    }
    if (table === 'employee') {
      const rows = Store.all('employee'); const docs = rows.filter((r) => DOCTOR_TITLES.includes(r.job_title));
      return tile('Total staff', rows.length, 'accent', `${Store.count('Departments')} departments`, 'n') + tile('Doctors', docs.length, 'sky', 'physicians & surgeons', 'n')
        + tile('Nursing', rows.filter((r) => /Nurse/.test(r.job_title)).length, 'violet', 'nurses & head nurses', 'n') + tile('Monthly payroll', sum(rows, 'salary'), 'amber', 'gross salaries', 'money');
    }
    if (table === 'patient') {
      const rows = Store.all('patient'); const m30 = new Date(Date.now() - 30 * 864e5);
      return tile('Registered patients', rows.length, 'accent', 'all time', 'n') + tile('New this month', rows.filter((r) => fmt.parse(r.registration_date) > m30).length, 'sky', 'last 30 days', 'n')
        + tile('Female / Male', `${rows.filter((r) => r.gender === 'Female').length} / ${rows.filter((r) => r.gender === 'Male').length}`, 'violet', 'gender split') + tile('O-negative donors', rows.filter((r) => r.blood_type === 'O-').length, 'coral', 'universal donors on file', 'n');
    }
    return '';
  }

  /* ------------------------------- Table state ------------------------------- */
  const STATE = {};
  const st = (t) => (STATE[t] = STATE[t] || { q: '', sort: { key: SCHEMA[t].pk, dir: ['appointment', 'invoice', 'Adimission', 'medicalrecord', 'prescription', 'patient'].includes(t) ? -1 : 1 }, page: 1, per: 15, filters: {}, sel: new Set() });

  function rowsFor(table) {
    const s = SCHEMA[table], S = st(table), comp = COMPUTED[table] || [];
    let rows = Store.all(table).slice();
    Object.entries(S.filters).forEach(([k, v]) => { if (v !== '' && v != null) rows = rows.filter((r) => String(r[k]) === String(v)); });
    if (S.q) {
      const q = S.q.toLowerCase();
      rows = rows.filter((r) => s.fields.some((f) => { const v = r[f.key]; if (v == null) return false; if (f.type === 'fk') return Store.label(f.ref, v).toLowerCase().includes(q); if (f.type === 'pk') return String(v) === q.replace('#', ''); return String(v).toLowerCase().includes(q); }) || (s.display(r, Store) || '').toLowerCase().includes(q));
    }
    const { key, dir } = S.sort;
    const ci = key.startsWith('__c') ? comp[+key.slice(3)] : null;
    const f = s.fields.find((x) => x.key === key);
    const val = (r) => (ci ? ci.get(r) : f && f.type === 'fk' ? Store.label(f.ref, r[key]) : r[key]);
    rows.sort((a, b) => { let x = val(a), y = val(b); if (x == null || x === '') return 1; if (y == null || y === '') return -1; if (typeof x === 'number' || (!isNaN(+x) && !isNaN(+y) && f && ['int', 'money', 'pk', 'decimal'].includes(f.type))) return (x - y) * dir; return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir; });
    return rows;
  }

  /* The SQL behind the current view (search, filters, sort, page) */
  function viewSql(t) {
    const s = SCHEMA[t], S = st(t), where = [];
    Object.entries(S.filters).forEach(([k, v]) => { if (v === '' || v == null) return; const f = s.fields.find((x) => x.key === k); where.push(`${k} = ${f && ['int', 'fk', 'pk', 'money'].includes(f.type) ? +v : Sql.lit(v)}`); });
    if (S.q) { const like = Sql.lit('%' + S.q + '%'); const cols = s.fields.filter((f) => !['pk', 'fk', 'int', 'money'].includes(f.type)).map((f) => f.key); if (cols.length) where.push('(' + cols.map((c) => `${c} LIKE ${like}`).join(' OR ') + ')'); }
    const comp = COMPUTED[t] || []; const key = S.sort.key;
    const ord = key.startsWith('__c') ? `/* ${comp[+key.slice(3)]?.label || 'computed'} */ ${s.pk}` : key;
    return `SELECT *\nFROM ${t}${where.length ? '\nWHERE ' + where.join('\n  AND ') : ''}\nORDER BY ${ord} ${S.sort.dir < 0 ? 'DESC' : 'ASC'}\nLIMIT ${S.per} OFFSET ${(S.page - 1) * S.per};`;
  }
  App.tableViewSql = viewSql;

  App.pages.table = {
    render(r) {
      const t = r.table, s = SCHEMA[t];
      const S = st(t);
      /* query-string filters: ?status=Paid&patient_id=4 */
      const qf = Object.entries(r.query || {}).filter(([k]) => s.fields.some((f) => f.key === k));
      if (qf.length) { S.filters = Object.fromEntries(qf); S.page = 1; }
      const tab = ['structure', 'relations', 'sql'].includes((r.query || {}).tab) ? r.query.tab : 'data';
      App.setCrumbs([{ label: s.group, href: null }, { label: s.label, href: tab === 'data' ? null : `#/t/${t}` }].concat(tab === 'data' ? [] : [{ label: tab === 'sql' ? 'SQL' : tab[0].toUpperCase() + tab.slice(1) }]));
      const tabsHtml = `<nav class="tabs ttabs">${[['data', 'Data', 'table', fmt.num(Store.count(t))], ['structure', 'Structure', 'list', s.fields.length], ['relations', 'Relations', 'network', s.fields.filter((f) => f.type === 'fk').length + SCHEMA_REFS[t].length], ['sql', 'SQL', 'terminal']].map(([k, l, ic, n]) => `<a class="tab ${k === tab ? 'on' : ''}" href="#/t/${t}${k === 'data' ? '' : '?tab=' + k}">${icon(ic, 15)} ${l}${n != null ? ` <em>${n}</em>` : ''}</a>`).join('')}<span class="tab-ink"></span></nav>`;
      const head = `<div class="page-head">
          <div><div class="eyebrow">${icon(s.icon, 15)} ${esc(s.group)}</div><h1>${esc(s.label)}</h1>
          <p class="muted">Table <code>${t}</code> · <span id="totalCount">${fmt.num(Store.count(t))}</span> rows · primary key <code>${s.pk}</code></p></div>
          <div class="head-actions">
            ${tab === 'data' ? `<button class="btn ghost" id="exportCsv">${icon('download', 16)} Export CSV</button>` : `<button class="btn ghost" data-open-sql="SELECT *\nFROM ${t}\nLIMIT 100;">${icon('terminal', 16)} Query in console</button>`}
            <button class="btn primary" id="newRow">${icon('plus', 16)} New ${esc(s.singular.toLowerCase())}</button>
          </div>
        </div>`;
      if (tab !== 'data') return head + tabsHtml + `<div class="tab-pane">${tab === 'structure' ? App.tableStructure(t) : tab === 'relations' ? App.tableRelations(t) : App.tableSqlView(t, viewSql(t))}</div>`;
      const selFilters = s.fields.filter((f) => f.type === 'select' && f.tones && Object.keys(f.tones).length);
      const sumHtml = summary(t);
      return `${head}${tabsHtml}
        ${sumHtml ? `<div class="mini-stats">${sumHtml}</div>` : ''}
        <section class="card table-card">
          <div class="toolbar">
            <label class="search">${icon('search', 16)}<input id="q" placeholder="Search ${esc(s.label.toLowerCase())}…" value="${esc(S.q)}"/><kbd class="q-clear" ${S.q ? '' : 'hidden'}>${icon('x', 12)}</kbd></label>
            ${selFilters.map((f) => `<div class="seg" data-filter="${f.key}"><button data-v="" class="${!S.filters[f.key] ? 'on' : ''}">All</button>${f.options.filter((o) => f.tones[o]).map((o) => `<button data-v="${esc(o)}" class="${S.filters[f.key] === o ? 'on' : ''}"><i class="dot tone-${f.tones[o]}"></i>${esc(o)}</button>`).join('')}</div>`).join('')}
            <div class="fk-filters" id="fkFilters"></div>
            <span class="grow"></span>
            <div class="bulk" id="bulk" hidden><span id="bulkN"></span><button class="btn sm danger" id="bulkDel">${icon('trash', 15)} Delete</button></div>
          </div>
          <div class="sql-strip" title="The SQL query behind this view"><span class="sql-strip-k">${icon('terminal', 13)} SQL</span><code id="viewSql"></code><button class="soft-link" id="viewSqlRun">${icon('play', 11)} Run in console</button></div>
          <div class="table-wrap"><table class="tbl" id="tbl"><thead></thead><tbody></tbody></table></div>
          <div class="pager" id="pager"></div>
        </section>`;
    },
    mount(root, r) {
      const t = r.table, s = SCHEMA[t], S = st(t), comp = COMPUTED[t] || [];
      const ink = root.querySelector('.ttabs .tab-ink'), on = root.querySelector('.ttabs .tab.on');
      if (ink && on) { ink.style.width = on.offsetWidth + 'px'; ink.style.transform = `translateX(${on.offsetLeft}px)`; }
      root.querySelector('#newRow').onclick = () => App.create(t, Object.assign({}, S.filters));
      if (!root.querySelector('#tbl')) {
        root.querySelector('.relmap')?.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) location.hash = `#/t/${g.dataset.go}?tab=relations`; });
        return;
      }
      const cols = s.columns.map((k) => s.fields.find((f) => f.key === k));
      const thead = root.querySelector('thead'), tbody = root.querySelector('tbody'), pager = root.querySelector('#pager');
      const headCell = (key, label, align) => `<th class="${align === 'r' ? 'r' : ''} sortable ${S.sort.key === key ? 'sorted' : ''}" data-sort="${key}">${esc(label)}<span class="sort-ic">${icon(S.sort.key === key ? (S.sort.dir > 0 ? 'up' : 'down') : 'sort', 13)}</span></th>`;
      const drawHead = () => {
        thead.innerHTML = `<tr><th class="chk"><label class="cb"><input type="checkbox" id="chkAll"/><span></span></label></th>${cols.map((f) => headCell(f.key, f.type === 'pk' ? 'ID' : f.label, ['money', 'int'].includes(f.type) ? 'r' : '')).join('')}${comp.map((c, i) => headCell('__c' + i, c.label, c.align)).join('')}<th class="act"></th></tr>`;
        thead.querySelector('#chkAll').onchange = (e) => { const ids = currentRows.map((x) => +x[s.pk]); ids.forEach((id) => (e.target.checked ? S.sel.add(id) : S.sel.delete(id))); draw(); };
      };
      let currentRows = [];
      const draw = () => {
        const all = rowsFor(t);
        const pages = Math.max(1, Math.ceil(all.length / S.per));
        S.page = Math.min(S.page, pages);
        currentRows = all.slice((S.page - 1) * S.per, S.page * S.per);
        tbody.innerHTML = currentRows.length ? currentRows.map((row, ri) => {
          const id = row[s.pk];
          return `<tr data-id="${id}" class="${S.sel.has(+id) ? 'selected' : ''}" style="--i:${ri}">
            <td class="chk" data-stop><label class="cb"><input type="checkbox" ${S.sel.has(+id) ? 'checked' : ''} data-sel="${id}"/><span></span></label></td>
            ${cols.map((f) => {
              if (f.key === s.primary && s.avatar) return `<td><div class="cell-main">${App.avatar(s.display(row, Store), 34)}<div><b>${esc(s.display(row, Store))}</b><small>${esc(s.sub ? s.sub(row, Store) : '')}</small></div></div></td>`;
              if (f.key === s.primary && f.type !== 'pk') return `<td><div class="cell-main"><div><b>${f.type === 'fk' ? esc(Store.label(f.ref, row[f.key])) : esc(row[f.key] ?? '—')}</b>${t === 'medicine' ? `<small>${esc(row.description || '')}</small>` : ''}</div></div></td>`;
              return `<td class="${['money', 'int'].includes(f.type) ? 'r' : ''} ${f.type === 'textarea' ? 'wide' : ''}">${App.renderValue(t, f, row)}</td>`;
            }).join('')}
            ${comp.map((c) => `<td class="${c.align === 'r' ? 'r' : ''}">${c.render(c.get(row), row)}</td>`).join('')}
            <td class="act" data-stop><div class="row-acts"><button class="icon-btn sm" data-edit="${id}" title="Edit">${icon('edit', 15)}</button><button class="icon-btn sm danger-h" data-del="${id}" title="Delete">${icon('trash', 15)}</button></div></td></tr>`;
        }).join('') : `<tr><td colspan="99"><div class="empty"><div class="empty-ic">${icon(s.icon, 26)}</div><b>${S.q || Object.keys(S.filters).length ? 'No matching records' : `No ${esc(s.label.toLowerCase())} yet`}</b><small>${S.q || Object.keys(S.filters).length ? 'Try a different search or clear the filters.' : `Create the first ${esc(s.singular.toLowerCase())} to get started.`}</small>
            ${S.q || Object.keys(S.filters).length ? `<button class="btn ghost sm" id="clearAll">Clear filters</button>` : `<button class="btn primary sm" id="emptyNew">${icon('plus', 15)} New ${esc(s.singular.toLowerCase())}</button>`}</div></td></tr>`;
        const from = all.length ? (S.page - 1) * S.per + 1 : 0, to = Math.min(all.length, S.page * S.per);
        const nums = []; for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - S.page) <= 1) nums.push(p); else if (nums[nums.length - 1] !== '…') nums.push('…');
        pager.innerHTML = `<span class="muted">Showing <b>${from}–${to}</b> of <b>${fmt.num(all.length)}</b>${all.length !== Store.count(t) ? ` <span class="faint">(filtered from ${fmt.num(Store.count(t))})</span>` : ''}</span><span class="grow"></span>
          <label class="per">Rows <div class="select-wrap sm"><select id="per">${[10, 15, 25, 50, 100].map((n) => `<option ${n === S.per ? 'selected' : ''}>${n}</option>`).join('')}</select>${icon('down', 14)}</div></label>
          <div class="pages"><button class="icon-btn sm" data-pg="${S.page - 1}" ${S.page <= 1 ? 'disabled' : ''}>${icon('left', 16)}</button>${nums.map((n) => (n === '…' ? '<span class="faint">…</span>' : `<button class="pg ${n === S.page ? 'on' : ''}" data-pg="${n}">${n}</button>`)).join('')}<button class="icon-btn sm" data-pg="${S.page + 1}" ${S.page >= pages ? 'disabled' : ''}>${icon('right', 16)}</button></div>`;
        const chkAll = thead.querySelector('#chkAll');
        chkAll.checked = currentRows.length > 0 && currentRows.every((x) => S.sel.has(+x[s.pk]));
        chkAll.indeterminate = !chkAll.checked && currentRows.some((x) => S.sel.has(+x[s.pk]));
        const bulk = root.querySelector('#bulk'); bulk.hidden = !S.sel.size; root.querySelector('#bulkN').textContent = `${S.sel.size} selected`;
        root.querySelector('#clearAll')?.addEventListener('click', () => { S.q = ''; S.filters = {}; root.querySelector('#q').value = ''; syncFilters(); draw(); });
        root.querySelector('#emptyNew')?.addEventListener('click', () => App.create(t));
        drawFk();
        const vs = viewSql(t); root.querySelector('#viewSql').innerHTML = Sql.highlight(vs.replace(/\s*\n\s*/g, ' '));
      };
      root.querySelector('#viewSqlRun').onclick = () => App.openSql(viewSql(t));
      const drawFk = () => {
        const fk = Object.entries(S.filters).filter(([k]) => s.fields.find((f) => f.key === k && f.type !== 'select'));
        root.querySelector('#fkFilters').innerHTML = fk.map(([k, v]) => { const f = s.fields.find((x) => x.key === k); return `<span class="filter-tag">${esc(f.label)}: <b>${esc(f.type === 'fk' ? Store.label(f.ref, v) : v)}</b><button data-unf="${k}">${icon('x', 12)}</button></span>`; }).join('');
        root.querySelectorAll('[data-unf]').forEach((b) => (b.onclick = () => { delete S.filters[b.dataset.unf]; history.replaceState(null, '', `#/t/${t}`); draw(); }));
      };
      const syncFilters = () => root.querySelectorAll('.seg').forEach((seg) => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (S.filters[seg.dataset.filter] || '') === b.dataset.v)));
      drawHead(); draw();

      thead.addEventListener('click', (e) => { const th = e.target.closest('[data-sort]'); if (!th) return; const k = th.dataset.sort; S.sort = { key: k, dir: S.sort.key === k ? -S.sort.dir : 1 }; drawHead(); draw(); });
      const q = root.querySelector('#q'), qc = root.querySelector('.q-clear');
      let qt; q.oninput = () => { clearTimeout(qt); qc.hidden = !q.value; qt = setTimeout(() => { S.q = q.value.trim(); S.page = 1; draw(); }, 120); };
      qc.onclick = () => { q.value = ''; qc.hidden = true; S.q = ''; draw(); q.focus(); };
      root.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v) S.filters[seg.dataset.filter] = b.dataset.v; else delete S.filters[seg.dataset.filter]; S.page = 1; if (location.hash.includes('?')) history.replaceState(null, '', `#/t/${t}`); syncFilters(); draw(); }));
      pager.addEventListener('click', (e) => { const b = e.target.closest('[data-pg]'); if (!b || b.disabled) return; S.page = +b.dataset.pg; draw(); root.querySelector('.table-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      pager.addEventListener('change', (e) => { if (e.target.id === 'per') { S.per = +e.target.value; S.page = 1; draw(); } });
      tbody.addEventListener('change', (e) => { const c = e.target.closest('[data-sel]'); if (!c) return; const id = +c.dataset.sel; c.checked ? S.sel.add(id) : S.sel.delete(id); draw(); });
      tbody.addEventListener('click', (e) => {
        const ed = e.target.closest('[data-edit]'), de = e.target.closest('[data-del]');
        if (ed) return t === 'prescription' ? App.prescriptionBuilder({ id: +ed.dataset.edit }) : App.openForm(t, +ed.dataset.edit);
        if (de) return App.deleteRecord(t, +de.dataset.del).then((ok) => ok && S.sel.delete(+de.dataset.del));
        if (e.target.closest('[data-stop]')) return;
        const tr = e.target.closest('tr[data-id]'); if (!tr) return;
        if (s.profile) location.hash = `#/patient/${tr.dataset.id}`; else App.openDetail(t, +tr.dataset.id);
      });
      root.querySelector('#bulkDel').onclick = async () => {
        const ids = [...S.sel]; const refd = ids.filter((id) => Store.references(t, id).length);
        const ok = await App.confirm({ title: `Delete ${ids.length} ${ids.length === 1 ? s.singular.toLowerCase() : s.label.toLowerCase()}?`, confirm: `Delete ${ids.length}`,
          message: `This permanently removes ${ids.length} rows from <span class="mono">${t}</span>.${refd.length ? ` <b>${refd.length}</b> of them have linked records that will be deleted too.` : ''}` });
        if (!ok) return;
        await Store.transaction(async () => { for (const id of ids) await Store.remove(t, id, { cascade: true }); }, `DELETE FROM ${t}\nWHERE ${s.pk} IN (${ids.join(', ')});`, { source: 'app' });
        S.sel.clear(); App.toast(`${ids.length} records deleted`);
      };
      root.querySelector('#exportCsv').onclick = () => {
        const rows = rowsFor(t);
        const keys = s.fields.map((f) => f.key);
        const csv = [keys.join(',')].concat(rows.map((r) => keys.map((k) => { const v = r[k] == null ? '' : String(r[k]); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(','))).join('\n');
        App.download(`${t}.csv`, csv, 'text/csv'); App.toast(`Exported <b>${rows.length}</b> rows to ${t}.csv`);
      };
      if (r.id) setTimeout(() => App.openDetail(t, +r.id), 120);
    },
  };

  /* ------------------------------ Record drawer ------------------------------ */
  App.openDetail = (table, id) => {
    const s = SCHEMA[table]; const row = Store.get(table, id);
    if (!row) return App.toast('Record not found', 'err');
    const title = Store.label(table, id);
    const hero = heroFor(table, row);
    const fields = s.fields.filter((f) => f.type !== 'pk').map((f) => `<div class="kv ${f.type === 'textarea' ? 'span2' : ''}"><dt>${esc(f.label)}</dt><dd>${f.type === 'textarea' ? (row[f.key] ? `<p class="prose">${esc(row[f.key])}</p>` : '<span class="faint">—</span>') : App.renderValue(table, f, row)}</dd></div>`).join('');
    const comp = (COMPUTED[table] || []).map((c) => `<div class="kv"><dt>${esc(c.label)}</dt><dd>${c.render(c.get(row), row)}</dd></div>`).join('');
    const related = SCHEMA_REFS[table].map(({ table: rt, field }) => {
      const rows = Store.where(rt, field, id); if (!rows.length) return '';
      const rs = SCHEMA[rt];
      const statusF = rs.fields.find((f) => f.key === 'status');
      const dateF = rs.fields.find((f) => ['date', 'datetime'].includes(f.type));
      const sorted = dateF ? rows.slice().sort((a, b) => String(b[dateF.key]).localeCompare(String(a[dateF.key]))) : rows;
      return `<section class="rel"><header><span>${icon(rs.icon, 15)} ${esc(rs.label)} <em>${rows.length}</em></span>${rows.length > 5 ? `<a href="#/t/${rt}?${field}=${id}" class="soft-link">View all ${icon('right', 13)}</a>` : ''}</header>
        ${sorted.slice(0, 5).map((r) => `<button class="rel-row" data-open="${rt}:${r[rs.pk]}">${rs.avatar ? App.avatar(Store.label(rt, r[rs.pk]), 26, 'xs') : `<span class="rel-ic">${icon(rs.icon, 14)}</span>`}<span class="rel-t">${esc(Store.label(rt, r[rs.pk]))}</span>${dateF && rt !== 'appointment' ? `<small>${fmt.dateShort(r[dateF.key])}</small>` : ''}${statusF ? App.chip(r.status, statusF.tones[r.status]) : ''}${icon('right', 14, 'faint')}</button>`).join('')}</section>`;
    }).join('');
    const avatar = s.avatar ? App.avatar(title, 52) : `<span class="dr-ic">${icon(s.icon, 24)}</span>`;
    App.drawer({
      html: `<header class="dr-head">${avatar}<div class="dr-t"><small>${esc(s.singular)} · <span class="mono">${s.pk} ${id}</span></small><h2>${esc(title)}</h2></div><button class="icon-btn" data-close>${icon('x')}</button></header>
        <div class="dr-actions">${s.profile ? `<a class="btn primary sm" href="#/patient/${id}">${icon('user', 15)} Open profile</a>` : ''}<button class="btn ${s.profile ? 'ghost' : 'primary'} sm" data-edit>${icon('edit', 15)} Edit</button>${table === 'invoice' ? `<button class="btn ghost sm" data-print>${icon('printer', 15)} Print</button>` : ''}${table === 'invoice' && row.status !== 'Paid' ? `<button class="btn ghost sm" data-pay>${icon('check', 15)} Mark paid</button>` : ''}${table === 'Adimission' && row.status === 'Admitted' ? `<button class="btn ghost sm" data-discharge>${icon('logout', 15)} Discharge</button>` : ''}${table === 'appointment' && row.status === 'Scheduled' ? `<button class="btn ghost sm" data-complete>${icon('check', 15)} Mark completed</button>` : ''}${table === 'appointment' && row.status === 'Completed' && !Store.where('medicalrecord', 'appointment_id', id).length ? `<button class="btn ghost sm" data-record>${icon('clipboard', 15)} Add record</button>` : ''}${table === 'medicalrecord' && !Store.where('prescription', 'record_id', id).length ? `<button class="btn ghost sm" data-rx>${icon('rx', 15)} Prescribe</button>` : ''}<span class="grow"></span><button class="icon-btn sm danger-h" data-del title="Delete">${icon('trash', 16)}</button></div>
        <div class="dr-body">${hero}<dl class="kv-grid">${fields}${comp}</dl>${related ? `<div class="dr-sec-h">Linked records</div>${related}` : ''}</div>`,
      width: 540,
      onMount: (d, close) => {
        d.querySelector('[data-edit]').onclick = () => { close(); table === 'prescription' ? App.prescriptionBuilder({ id }) : App.openForm(table, id); };
        d.querySelector('[data-del]').onclick = async () => { if (await App.deleteRecord(table, id)) close(); };
        d.querySelector('[data-pay]')?.addEventListener('click', async () => { const m = await pickPayment(); if (!m) return; await Store.update('invoice', id, { status: 'Paid', payment_method: m, payment_date: fmt.isoDT(new Date()) }); App.toast('Invoice marked as paid'); close(); App.openDetail(table, id); });
        d.querySelector('[data-discharge]')?.addEventListener('click', async () => { await Store.update('Adimission', id, { status: 'Discharged', discharge_date: fmt.isoDT(new Date()) }); App.toast(`${esc(Store.label('patient', row.patient_id))} discharged — room is now free`); close(); });
        d.querySelector('[data-print]')?.addEventListener('click', () => App.printInvoice(id));
        d.querySelector('[data-complete]')?.addEventListener('click', async () => { await Store.update('appointment', id, { status: 'Completed' }); App.toast('Appointment marked as completed', 'ok', { action: { label: 'Add record', run: () => App.create('medicalrecord', { patient_id: row.patient_id, employee_id: row.employee_id, appointment_id: id }) } }); close(); App.openDetail(table, id); });
        d.querySelector('[data-record]')?.addEventListener('click', () => { close(); App.create('medicalrecord', { patient_id: row.patient_id, employee_id: row.employee_id, appointment_id: id, record_date: row.appointment_date }); });
        d.querySelector('[data-rx]')?.addEventListener('click', () => { close(); App.prescriptionBuilder({ record_id: id }); });
        d.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => { const [rt, rid] = b.dataset.open.split(':'); if (SCHEMA[rt].profile) location.hash = `#/patient/${rid}`; else App.openDetail(rt, +rid); }));
      },
    });
  };

  function pickPayment() {
    return new Promise((resolve) => {
      let v = null;
      const { el, close } = App.modal({ title: 'Record payment', icon: 'wallet', size: 'sm', onClose: () => resolve(v),
        body: `<div class="pay-grid">${['Cash', 'Card', 'Insurance', 'Bank Transfer'].map((m) => `<button class="pay-opt" data-m="${m}">${icon(m === 'Cash' ? 'wallet' : m === 'Card' ? 'receipt' : m === 'Insurance' ? 'heart' : 'building', 20)}<b>${m}</b></button>`).join('')}</div>` });
      el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { v = b.dataset.m; close(); }));
    });
  }

  function heroFor(table, r) {
    if (table === 'invoice') {
      const tone = SCHEMA.invoice.fields.find((f) => f.key === 'status').tones[r.status];
      return `<div class="hero-card tone-${tone}"><small>Total amount</small><b class="hero-num">${fmt.money(r.total_amount)}</b><div class="hero-meta">${App.chip(r.status, tone)}<span>Issued ${fmt.date(r.invoice_date)}</span>${r.payment_date ? `<span>Paid ${fmt.rel(r.payment_date)} via ${esc(r.payment_method || '—')}</span>` : ''}</div></div>`;
    }
    if (table === 'appointment') {
      const d = fmt.parse(r.appointment_date);
      return `<div class="hero-card appt"><div class="cal-leaf"><small>${d.toLocaleDateString('en', { month: 'short' })}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en', { weekday: 'short' })}</small></div><div><b class="hero-title">${fmt.time(r.appointment_time)}</b><p>${esc(r.reason || 'General consultation')}</p><div class="hero-meta">${App.chip(r.status, SCHEMA.appointment.fields.find((f) => f.key === 'status').tones[r.status])}<span>${fmt.rel(r.appointment_date + ' ' + r.appointment_time)}</span></div></div></div>`;
    }
    if (table === 'prescription') {
      const items = Store.where('prescriptionitem', 'prescriotion_id', r.prescription_id);
      return `<div class="rx-card"><div class="rx-head"><span class="rx-mark">℞</span><div><b>${esc(Store.label('patient', r.patient_id))}</b><small>${fmt.date(r.prescription_date)} · ${esc(Store.label('employee', r.employee_id))}</small></div></div>
        ${items.length ? items.map((it) => { const m = Store.get('medicine', it.medicine_id); return `<div class="rx-line"><span class="rx-pill">${icon('pill', 14)}</span><div><b>${esc(m?.medicine_name || '—')}</b><small>${esc(it.frequency)} · qty ${it.quantity}</small></div><span class="num">${fmt.money((m?.unit_price || 0) * it.quantity)}</span></div>`; }).join('') : '<p class="faint">No medicines on this prescription yet.</p>'}
        <div class="rx-total"><span>Total</span><b>${fmt.money(rxTotal(r.prescription_id))}</b></div></div>`;
    }
    if (table === 'Adimission') {
      const a = fmt.parse(r.admission_date), d = r.discharge_date ? fmt.parse(r.discharge_date) : new Date();
      const days = Math.max(0, (d - a) / 864e5);
      return `<div class="hero-card tone-${r.status === 'Admitted' ? 'coral' : 'accent'}"><small>${r.status === 'Admitted' ? 'In hospital for' : 'Length of stay'}</small><b class="hero-num">${days < 1 ? Math.round(days * 24) + ' hours' : days.toFixed(1) + ' days'}</b>
        <div class="hero-meta">${App.chip(r.status, { Admitted: 'coral', Discharged: 'accent', Transferred: 'amber' }[r.status])}<span>${esc(Store.label('Room', r.room_id))} · ${esc(Store.get('Room', r.room_id)?.room_type || '')}</span></div></div>`;
    }
    if (table === 'Room') {
      const cur = Store.all('Adimission').find((a) => +a.room_id === +r.room_id && a.status === 'Admitted');
      return BED_TYPES.includes(r.room_type) ? `<div class="hero-card tone-${cur ? 'coral' : 'accent'}"><small>Current status</small><b class="hero-title">${cur ? 'Occupied' : 'Available'}</b>${cur ? `<div class="hero-meta"><a class="fk" href="#/patient/${cur.patient_id}">${App.avatar(Store.label('patient', cur.patient_id), 22, 'xs')}${esc(Store.label('patient', cur.patient_id))}</a><span>since ${fmt.dateShort(cur.admission_date)}</span></div>` : ''}</div>` : '';
    }
    if (table === 'medicine') return `<div class="hero-card tone-violet"><small>Unit price</small><b class="hero-num">${fmt.money(r.unit_price)}</b><div class="hero-meta"><span>${Store.where('prescriptionitem', 'medicine_id', r.medicine_id).length} prescription lines</span></div></div>`;
    return '';
  }

  /* ----------------------------- Invoice printout ----------------------------- */
  App.printInvoice = (id) => {
    const r = Store.get('invoice', id), p = Store.get('patient', r.patient_id);
    const w = window.open('', '_blank', 'width=760,height=900');
    if (!w) return App.toast('Allow pop-ups to print invoices', 'err');
    w.document.write(`<!DOCTYPE html><html><head><title>INV-${String(id).padStart(5, '0')}</title><style>body{font-family:system-ui,sans-serif;color:#0b1b1f;padding:48px;max-width:640px;margin:auto}h1{font-size:28px;margin:0}.row{display:flex;justify-content:space-between;align-items:flex-start;margin:24px 0}.muted{color:#6b7c80}.tot{font-size:32px;font-weight:700}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:10px 0;border-bottom:1px solid #e5e9e8}.badge{display:inline-block;padding:4px 10px;border-radius:99px;background:#e6f6f3;color:#06574e;font-weight:600;font-size:12px}</style></head><body>
      <div class="row"><div>${App.LOGO.replace('url(#lg)', '#14b8a6')}<h1>AhmedCare Hospital</h1><div class="muted">Patient invoice</div></div><div style="text-align:right"><b>INV-${String(id).padStart(5, '0')}</b><div class="muted">${fmt.date(r.invoice_date)}</div><div class="badge">${esc(r.status)}</div></div></div>
      <div class="row"><div><div class="muted">Billed to</div><b>${esc(p?.patient_fullname)}</b><div>${esc(p?.phone || '')}</div><div>${esc(p?.email || '')}</div></div><div style="text-align:right"><div class="muted">Payment</div><div>${esc(r.payment_method || '—')}</div><div>${r.payment_date ? fmt.date(r.payment_date) : 'Unpaid'}</div></div></div>
      <table><tr><td>Medical services</td><td style="text-align:right">${fmt.money(r.total_amount)}</td></tr><tr><td><b>Total</b></td><td style="text-align:right" class="tot">${fmt.money(r.total_amount)}</td></tr></table>
      <p class="muted" style="margin-top:48px">Thank you for trusting us with your care.</p><script>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  };

  /* --------------------------- Prescription builder --------------------------- */
  App.prescriptionBuilder = ({ id = null, patient_id, record_id } = {}) => {
    const existing = id ? Store.get('prescription', id) : null;
    const base = existing ? Object.assign({}, existing) : { prescription_date: fmt.iso(new Date()), patient_id: patient_id ?? '', record_id: record_id ?? '', employee_id: '' };
    if (!existing && record_id) { const rec = Store.get('medicalrecord', record_id); if (rec) { base.patient_id = rec.patient_id; base.employee_id = rec.employee_id; } }
    let items = existing ? Store.where('prescriptionitem', 'prescriotion_id', id).map((it) => Object.assign({}, it)) : [{ medicine_id: '', quantity: 14, frequency: 'Twice daily' }];
    const FREQ = SCHEMA.prescriptionitem.fields.find((f) => f.key === 'frequency').options;
    App.modal({
      title: existing ? `Edit prescription Rx-${String(id).padStart(4, '0')}` : 'Write a prescription', subtitle: 'Creates one <span class="mono">prescription</span> row plus a <span class="mono">prescriptionitem</span> row per medicine',
      icon: 'rx', size: 'xl',
      body: `<div class="rx-builder"><div class="form-grid">
          <label class="field span2"><span class="field-l">Patient<em>*</em></span><div id="cbP"></div><small class="field-err"></small></label>
          <label class="field"><span class="field-l">Prescribed by<em>*</em></span><div id="cbE"></div><small class="field-err"></small></label>
          <label class="field"><span class="field-l">Date<em>*</em></span><input class="input" type="date" id="rxDate" value="${esc(base.prescription_date)}"/></label>
          <label class="field span2"><span class="field-l">Medical record<em>*</em></span><div id="cbR"></div><small class="field-err"></small></label></div>
        <div class="rx-items"><div class="rx-items-h"><b>Medicines</b><button class="btn ghost sm" id="addItem">${icon('plus', 15)} Add medicine</button></div><div id="itemRows"></div>
        <div class="rx-sum"><span>Estimated cost</span><b id="rxSum"></b></div></div></div>`,
      footer: `<span class="grow"></span><button class="btn ghost" data-cancel>Cancel</button><button class="btn primary" data-save>${icon('check', 16)} ${existing ? 'Save prescription' : 'Issue prescription'}</button>`,
      onMount: (m, close) => {
        const cbE = App.combo(m.querySelector('#cbE'), { table: 'employee', value: base.employee_id, preferFn: (r) => DOCTOR_TITLES.includes(r.job_title), placeholder: 'Search doctors…' });
        const cbR = App.combo(m.querySelector('#cbR'), { table: 'medicalrecord', value: base.record_id, filterFn: (r) => !cbP || cbP.value === '' || +r.patient_id === +cbP.value, placeholder: 'Search records…',
          onChange: (v) => { const rec = Store.get('medicalrecord', v); if (rec && cbE.value === '') cbE.set(rec.employee_id); } });
        const cbP = App.combo(m.querySelector('#cbP'), { table: 'patient', value: base.patient_id, placeholder: 'Search patients…',
          onChange: (v) => { const rec = Store.get('medicalrecord', cbR.value); if (rec && +rec.patient_id !== +v) cbR.set(''); const recs = Store.where('medicalrecord', 'patient_id', v); if (recs.length && cbR.value === '') cbR.set(recs[recs.length - 1].record_id); } });
        const host = m.querySelector('#itemRows');
        const combos = [];
        const total = () => { m.querySelector('#rxSum').textContent = fmt.money(items.reduce((a, it) => a + (Store.get('medicine', it.medicine_id)?.unit_price || 0) * (+it.quantity || 0), 0)); };
        const drawItems = () => {
          combos.length = 0;
          host.innerHTML = items.map((it, i) => `<div class="rx-row" data-i="${i}"><span class="rx-n">${i + 1}</span><div class="rx-med" data-cb="${i}"></div>
            <input class="input" type="number" min="1" value="${esc(it.quantity)}" data-q="${i}" title="Quantity"/>
            <div class="select-wrap"><select class="input" data-f="${i}">${FREQ.map((f) => `<option ${f === it.frequency ? 'selected' : ''}>${f}</option>`).join('')}</select>${icon('down', 15)}</div>
            <span class="num rx-line-t" data-t="${i}"></span><button class="icon-btn sm danger-h" data-rm="${i}" ${items.length < 2 ? 'disabled' : ''}>${icon('x', 15)}</button></div>`).join('');
          items.forEach((it, i) => { combos[i] = App.combo(host.querySelector(`[data-cb="${i}"]`), { table: 'medicine', value: it.medicine_id, placeholder: 'Search medicines…', onChange: (v) => { it.medicine_id = v; lineT(i); total(); } }); lineT(i); });
          total();
        };
        const lineT = (i) => { const it = items[i]; host.querySelector(`[data-t="${i}"]`).textContent = it.medicine_id ? fmt.money((Store.get('medicine', it.medicine_id)?.unit_price || 0) * (+it.quantity || 0)) : '—'; };
        host.addEventListener('input', (e) => { const q = e.target.dataset.q; if (q != null) { items[+q].quantity = e.target.value; lineT(+q); total(); } });
        host.addEventListener('change', (e) => { const f = e.target.dataset.f; if (f != null) items[+f].frequency = e.target.value; });
        host.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { items.splice(+b.dataset.rm, 1); drawItems(); } });
        m.querySelector('#addItem').onclick = () => { items.push({ medicine_id: '', quantity: 14, frequency: 'Twice daily' }); drawItems(); host.lastElementChild.querySelector('.combo-btn').click(); };
        drawItems();
        m.querySelector('[data-cancel]').onclick = close;
        m.querySelector('[data-save]').onclick = async () => {
          const head = { prescription_date: m.querySelector('#rxDate').value, patient_id: cbP.value, employee_id: cbE.value, record_id: cbR.value };
          let ok = true;
          [['#cbP', head.patient_id], ['#cbE', head.employee_id], ['#cbR', head.record_id]].forEach(([sel, v]) => { const fe = m.querySelector(sel).closest('.field'); fe.classList.toggle('invalid', v === ''); fe.querySelector('.field-err').textContent = v === '' ? 'Required' : ''; if (v === '') ok = false; });
          const valid = items.filter((it) => it.medicine_id !== '' && +it.quantity > 0);
          if (!valid.length) { App.toast('Add at least one medicine', 'err'); ok = false; }
          if (!ok || !head.prescription_date) { m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); return; }
          try {
            let rxId = id;
            if (existing) { await Store.update('prescription', id, head); for (const old of Store.where('prescriptionitem', 'prescriotion_id', id).slice()) await Store.remove('prescriptionitem', old.prescriptionitem_id); }
            else rxId = (await Store.insert('prescription', head)).prescription_id;
            for (const it of valid) await Store.insert('prescriptionitem', { frequency: it.frequency, quantity: +it.quantity, prescriotion_id: rxId, medicine_id: +it.medicine_id });
            App.toast(`Prescription <b>Rx-${String(rxId).padStart(4, '0')}</b> ${existing ? 'updated' : 'issued'} with ${valid.length} medicine${valid.length > 1 ? 's' : ''}`, 'ok', { action: { label: 'View', run: () => App.openDetail('prescription', rxId) } });
            close();
          } catch (e) { App.toast(esc(e.message), 'err'); }
        };
      },
    });
  };
})();
