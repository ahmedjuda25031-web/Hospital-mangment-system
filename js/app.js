/* =========================================================================
   AHMEDCARE · App shell — layout, router, command palette, shortcuts, boot
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;
  App.pages = App.pages || {};

  const NAV = [
    { group: 'Overview', items: [
      { href: '#/', label: 'Dashboard', icon: 'dashboard', key: 'dashboard' },
      { href: '#/calendar', label: 'Calendar', icon: 'calendar', key: 'calendar' },
      { href: '#/facility', label: 'Facility map', icon: 'map', key: 'facility' },
    ] },
    { group: 'Database', items: [
      { href: '#/sql', label: 'SQL console', icon: 'terminal', key: 'sql', badge: 'SQL' },
      { href: '#/database', label: 'Database overview', icon: 'database', key: 'database' },
      { href: '#/schema', label: 'ER diagram', icon: 'schema', key: 'schema' },
    ] },
    { group: 'Clinical', tables: ['patient', 'appointment', 'medicalrecord', 'prescription', 'admission', 'laboratory'] },
    { group: 'People', tables: ['employee', 'department'] },
    { group: 'Pharmacy & Billing', tables: ['medicine', 'prescriptionitem', 'invoice'] },
    { group: 'Infrastructure', tables: ['buildings', 'floors', 'room'] },
    { group: 'System', items: [
      { href: '#/settings', label: 'Settings & data', icon: 'settings', key: 'settings' },
    ] },
  ];

  const LOGO = `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b97f5"/><stop offset="1" stop-color="#0f4ea3"/></linearGradient></defs>
    <rect width="40" height="40" rx="12" fill="url(#lg)"/><path d="M16 7h8v9h9v8h-9v9h-8v-9H7v-8h9z" fill="#fff" opacity=".14"/><path class="logo-pulse" d="M6 21h7l2.5-6 4 12 3.5-9 2 3h9" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  App.LOGO = LOGO;

  function shell() {
    let ni = 0;
    const navHtml = NAV.map((g) => {
      const items = g.items || g.tables.map((t) => ({ href: `#/t/${t}`, label: SCHEMA[t].label, icon: SCHEMA[t].icon, key: 't:' + t, count: t }));
      return `<div class="nav-group"><div class="nav-h">${esc(g.group)}</div>${items.map((it) => `<a class="nav-item" href="${it.href}" data-key="${it.key}" aria-label="${esc(it.label)}" style="--i:${ni++}"><span class="nav-ic">${icon(it.icon, 17)}</span><span class="nav-l">${esc(it.label)}</span>${it.count ? `<span class="nav-c" data-count-of="${it.count}"></span>` : ''}${it.badge ? `<span class="nav-badge">${it.badge}</span>` : ''}</a>`).join('')}</div>`;
    }).join('');
    document.getElementById('app').innerHTML = `
      <aside class="side" id="side">
        <div class="brand"><a href="#/" class="brand-link">${LOGO}<div class="brand-t"><b>AhmedCare <span class="brand-ar" lang="ar">رعاية</span></b><small>Hospital OS</small></div></a>
          <button class="icon-btn side-collapse" id="collapse" title="Collapse sidebar">${icon('panel', 18)}</button></div>
        <a href="#/facility" class="vitals" id="vitals" aria-label="Hospital pulse">
          <div class="vitals-h"><span class="v-heart">${icon('heart', 15)}</span><b>Hospital pulse</b><span class="v-live"><i></i>LIVE</span></div>
          <div class="vitals-ecg"><svg viewBox="0 0 400 36" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20 H30 l4 -4 l4 4 H46 l3 -14 l4 26 l4 -16 l3 4 H70 l5 -5 l5 5 H100 H130 l4 -4 l4 4 H146 l3 -14 l4 26 l4 -16 l3 4 H170 l5 -5 l5 5 H200 H230 l4 -4 l4 4 H246 l3 -14 l4 26 l4 -16 l3 4 H270 l5 -5 l5 5 H300 H330 l4 -4 l4 4 H346 l3 -14 l4 26 l4 -16 l3 4 H370 l5 -5 l5 5 H400"/></svg></div>
          <div class="vitals-s"><div><b data-v="beds">0</b><small>in beds</small></div><div><b data-v="visits">0</b><small>visits today</small></div><div><b data-v="occ">0%</b><small>occupancy</small></div></div>
        </a>
        <div class="nav-wrap" id="navWrap"><span class="spine"><i></i></span><nav class="nav"><span class="nav-ink" id="navInk"></span>${navHtml}</nav></div>
        <div class="side-foot"><div class="mode-card" id="modeCard"></div></div>
      </aside>
      <div class="scrim" id="scrim"></div>
      <div class="main">
        <header class="top">
          <button class="icon-btn only-mobile" id="burger" aria-label="Menu">${icon('menu')}</button>
          <div class="crumbs" id="crumbs"></div>
          <button class="search-trigger" id="searchBtn">${icon('search', 16)}<span>Search patients, staff, invoices…</span><kbd>Ctrl K</kbd></button>
          <div class="top-actions">
            <div class="menu-anchor"><button class="btn primary sm" id="quickAdd">${icon('plus', 16)}<span class="hide-sm">New</span></button></div>
            <div class="menu-anchor"><button class="icon-btn" id="dbAct" aria-label="SQL activity" title="SQL activity">${icon('terminal')}<span class="act-n" id="actN" hidden></span></button></div>
            <div class="menu-anchor"><button class="icon-btn" id="bell" aria-label="Notifications">${icon('bell')}<span class="bell-dot" id="bellDot"></span></button></div>
            <div class="me">${App.avatar('Admin Reception', 34)}<div class="hide-sm"><b>Front Desk</b><small>Administrator</small></div></div>
          </div>
        </header>
        <div class="route-bar" id="routeBar"></div>
        <main id="view" class="view"></main>
      </div>`;

    document.getElementById('collapse').onclick = () => { document.body.classList.toggle('collapsed'); localStorage.setItem('ahmedcare.collapsed', document.body.classList.contains('collapsed') ? '1' : ''); if (current) { setActiveNav(current); setTimeout(() => setActiveNav(current), 320); } };
    if (localStorage.getItem('ahmedcare.collapsed')) document.body.classList.add('collapsed');
    if (localStorage.getItem('ahmedcare.dense')) document.body.classList.add('dense');
    document.getElementById('burger').onclick = () => document.body.classList.add('nav-open');
    document.getElementById('scrim').onclick = () => document.body.classList.remove('nav-open');
    document.getElementById('searchBtn').onclick = openPalette;
    document.getElementById('quickAdd').onclick = (e) => quickMenu(e.currentTarget);
    document.getElementById('bell').onclick = (e) => bellMenu(e.currentTarget);
    document.getElementById('dbAct').onclick = (e) => { unseen = 0; syncAct(); actMenu(e.currentTarget); };
    syncTheme(); updateCounts(); updateMode(); railFx();
  }

  /* ------------------------- Vital rail: sidebar motion ------------------------- */
  function updateVitals() {
    const el = document.getElementById('vitals'); if (!el) return;
    const today = fmt.iso(new Date());
    const adm = Store.all('admission').filter((a) => a.status === 'Admitted');
    const beds = adm.length;
    const visits = Store.all('appointment').filter((a) => a.appointment_date === today).length;
    const used = new Set(adm.map((a) => +a.room_id));
    const bedRooms = Store.all('room').filter((r) => bedType(r.room_type));
    const cap = bedRooms.length;
    const occ = cap ? Math.min(100, Math.round((bedRooms.filter((r) => used.has(+r.room_id)).length / cap) * 100)) : 0;
    el.querySelector('[data-v=beds]').textContent = beds;
    el.querySelector('[data-v=visits]').textContent = visits;
    el.querySelector('[data-v=occ]').textContent = cap ? occ + '%' : '—';
    el.style.setProperty('--bpm', (1.6 - Math.min(occ, 100) / 160).toFixed(2) + 's');
  }
  function railFx() {
    const side = document.getElementById('side'), wrap = document.getElementById('navWrap');
    side.addEventListener('pointermove', (e) => { const r = wrap.getBoundingClientRect(); side.style.setProperty('--sy', (e.clientY - r.top) + 'px'); });
    side.addEventListener('pointerleave', () => side.style.setProperty('--sy', '-400px'));
    const tip = document.createElement('div'); tip.className = 'nav-tip'; document.body.appendChild(tip);
    side.addEventListener('pointerover', (e) => {
      const a = e.target.closest('.nav-item');
      if (!a || !document.body.classList.contains('collapsed') || innerWidth <= 860) { tip.classList.remove('on'); return; }
      const r = a.getBoundingClientRect();
      tip.textContent = a.getAttribute('aria-label'); tip.style.top = (r.top + r.height / 2) + 'px'; tip.style.left = (r.right + 14) + 'px'; tip.classList.add('on');
    });
    side.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.nav-item')) tip.classList.remove('on'); });
  }

  /* --------------------------------- Theme --------------------------------- */
  function syncTheme() {
    const t = document.documentElement.dataset.theme;
    const b = document.getElementById('themeBtn'); if (b) b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
  }
  function toggleTheme() {
    const next = 'dark';
    document.documentElement.classList.add('theming');
    document.documentElement.dataset.theme = next; localStorage.setItem('ahmedcare.theme', next); syncTheme();
    setTimeout(() => document.documentElement.classList.remove('theming'), 400);
    rerender();
  }
  App.toggleTheme = toggleTheme;

  function updateCounts() {
    document.querySelectorAll('[data-count-of]').forEach((el) => (el.textContent = fmt.compact(Store.count(el.dataset.countOf))));
    updateVitals();
    const overdue = Store.all('invoice').filter((i) => i.status === 'Overdue').length;
    const dot = document.getElementById('bellDot'); if (dot) dot.style.display = overdue ? '' : 'none';
  }
  function updateMode() {
    const el = document.getElementById('modeCard'); if (!el) return;
    const api = Store.mode === 'api';
    const my = Store.live === 'mysql';
    el.innerHTML = `<span class="mode-dot ${api && !Store.apiError ? 'live' : ''}"></span><div><b>${my ? (Store.apiError ? 'MySQL not connected' : `MySQL · ${esc(Store.dbInfo?.database || 'Hospital')}`) : api ? 'Live database' : Store.snapshot ? 'MySQL snapshot' : 'Demo data'}</b><small>${my ? (Store.apiError ? 'Check server/.env' : esc(Store.dbInfo?.server || '')) : api ? esc(Store.apiBase) : Store.snapshot ? `Exported ${esc(fmt.date(Store.snapshot.exportedAt))}` : 'Stored in this browser'}</small></div><a href="#/settings" class="icon-btn sm" title="Data settings">${icon('settings', 15)}</a>`;
  }

  /* ------------------------------ Popover menus ------------------------------ */
  function popover(anchor, html, onMount) {
    document.querySelectorAll('.pop').forEach((p) => p.remove());
    const pop = document.createElement('div'); pop.className = 'pop'; pop.innerHTML = html;
    anchor.parentElement.appendChild(pop);
    requestAnimationFrame(() => pop.classList.add('in'));
    const close = () => { pop.classList.remove('in'); setTimeout(() => pop.remove(), 160); document.removeEventListener('mousedown', out); };
    const out = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener('mousedown', out), 0);
    pop.addEventListener('click', (e) => { if (e.target.closest('[data-act],a')) close(); });
    onMount && onMount(pop, close);
  }
  function quickMenu(anchor) {
    const items = [['patient', 'Register patient', 'Add a new patient file'], ['appointment', 'Book appointment', 'Schedule a visit with a doctor'], ['admission', 'Admit patient', 'Assign a room and attending doctor'],
      ['prescription', 'Write prescription', 'With medicines and dosage'], ['invoice', 'Create invoice', 'Bill a patient'], ['medicalrecord', 'Add medical record', 'Diagnosis & treatment']];
    popover(anchor, `<div class="pop-h">Create new</div>${items.map(([t, l, s]) => `<button class="pop-item" data-act="${t}"><span class="pop-ic">${icon(SCHEMA[t].icon, 17)}</span><div><b>${l}</b><small>${s}</small></div></button>`).join('')}`,
      (pop) => pop.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => App.create(b.dataset.act))));
  }
  function bellMenu(anchor) {
    const inv = Store.all('invoice'); const overdue = inv.filter((i) => i.status === 'Overdue');
    const today = fmt.iso(new Date());
    const upcoming = Store.all('appointment').filter((a) => a.appointment_date === today && a.status === 'Scheduled');
    const long = Store.all('admission').filter((a) => a.status === 'Admitted' && (Date.now() - fmt.parse(a.admission_date)) / 864e5 > 7);
    const n = (c, t, s, href, tone) => `<a class="pop-item" href="${href}"><span class="pop-ic tone-${tone}">${icon(c, 17)}</span><div><b>${t}</b><small>${s}</small></div></a>`;
    popover(anchor, `<div class="pop-h">Needs attention</div>
      ${n('receipt', `${overdue.length} overdue invoices`, `${fmt.money(overdue.reduce((a, i) => a + +i.total_amount, 0))} outstanding`, '#/t/invoice?status=Overdue', 'coral')}
      ${n('calendar', `${upcoming.length} appointments left today`, upcoming[0] ? `Next at ${fmt.time(upcoming[0].appointment_time)}` : 'Nothing else scheduled', '#/calendar', 'sky')}
      ${n('bed', `${long.length} long-stay patients`, 'Admitted for more than 7 days', '#/t/admission?status=Admitted', 'amber')}`);
  }

  let unseen = 0;
  function syncAct() { const n = document.getElementById('actN'); if (!n) return; n.hidden = !unseen; n.textContent = unseen > 9 ? '9+' : unseen; }
  function actMenu(anchor) {
    const items = Store.log.slice(0, 6);
    popover(anchor, `<div class="pop-h">SQL activity <span class="faint">· ${Store.log.length} statements</span></div><div class="act-list">${items.length ? items.map((e) => App.logItem(e, true)).join('') : '<p class="faint pad">Nothing yet — every create, edit and delete runs as SQL and shows up here.</p>'}</div>
      <div class="pop-foot"><a class="btn ghost sm" href="#/database#log">${icon('activity', 14)} Full query log</a><a class="btn primary sm" href="#/sql">${icon('terminal', 14)} SQL console</a></div>`);
    document.querySelector('.pop')?.classList.add('pop-wide');
  }

  /* --------------------------- Create (smart routes) --------------------------- */
  App.create = (table, presets = {}) => (table === 'prescription' ? App.prescriptionBuilder(presets) : App.openForm(table, null, presets));

  /* ------------------------------ Command palette ------------------------------ */
  function openPalette() {
    if (document.querySelector('.palette')) return;
    const pages = [['Dashboard', '#/', 'dashboard'], ['SQL console', '#/sql', 'terminal'], ['Database overview', '#/database', 'database'], ['ER diagram', '#/schema', 'schema'], ['Calendar', '#/calendar', 'calendar'], ['Facility map', '#/facility', 'map'], ['Settings & data', '#/settings', 'settings'],
      ...SCHEMA_ORDER.map((t) => [SCHEMA[t].label, `#/t/${t}`, SCHEMA[t].icon])];
    const actions = SCHEMA_ORDER.map((t) => [`New ${SCHEMA[t].singular.toLowerCase()}`, t, 'plus']);
    const { el, close } = App.modal({ title: '', size: 'palette', body: `<div class="pal-in">${icon('search', 20)}<input placeholder="Type a name, ID, invoice no. or command…" autocomplete="off"/><kbd>Esc</kbd></div><div class="pal-res"></div>
      <div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl</kbd><kbd>K</kbd> toggle</span></div>` });
    el.closest('.overlay').classList.add('palette');
    const inp = el.querySelector('input'), res = el.querySelector('.pal-res');
    let items = [], active = 0;
    const render = () => {
      const q = inp.value.trim().toLowerCase();
      const groups = [];
      const mt = (s) => s.toLowerCase().includes(q);
      if (!q) {
        groups.push(['Jump to', pages.slice(0, 5).map(([l, h, ic]) => ({ l, ic, go: () => (location.hash = h) }))]);
        groups.push(['Quick actions', actions.filter((a) => ['patient', 'appointment', 'admission', 'invoice', 'prescription'].includes(a[1])).map(([l, t, ic]) => ({ l, ic, go: () => App.create(t) }))]);
        const recent = Store.all('patient').slice(-4).reverse();
        groups.push(['Recently registered', recent.map((p) => ({ l: p.full_name, sub: `Patient #${p.patient_id}`, av: true, go: () => (location.hash = `#/patient/${p.patient_id}`) }))]);
      } else {
        const idq = q.replace(/^(#|inv-?|rx-?)/, ''); const isNum = /^\d+$/.test(idq);
        const P = Store.all('patient').filter((p) => mt(p.full_name) || (p.phone || '').includes(q) || mt(p.email || '') || (isNum && +idq === p.patient_id)).slice(0, 6);
        const E = Store.all('employee').filter((e) => mt(e.full_name) || mt(e.job_title)).slice(0, 4);
        const M = Store.all('medicine').filter((m) => mt(m.medicine_name)).slice(0, 4);
        const I = isNum ? Store.all('invoice').filter((i) => String(i.invoice_id).startsWith(String(+idq))).slice(0, 3) : [];
        const D = Store.all('department').filter((d) => mt(d.department_name)).slice(0, 3);
        if (P.length) groups.push(['Patients', P.map((p) => ({ l: p.full_name, sub: `#${p.patient_id} · ${p.phone || ''}`, av: true, go: () => (location.hash = `#/patient/${p.patient_id}`) }))]);
        if (E.length) groups.push(['Staff', E.map((e) => ({ l: Store.label('employee', e.employee_id), sub: e.job_title + ' · ' + Store.label('department', e.department_id), av: true, go: () => App.openDetail('employee', e.employee_id) }))]);
        if (I.length) groups.push(['Invoices', I.map((i) => ({ l: Store.label('invoice', i.invoice_id), sub: `${fmt.money(i.total_amount)} · ${i.status}`, ic: 'receipt', go: () => App.openDetail('invoice', i.invoice_id) }))]);
        if (M.length) groups.push(['Medicines', M.map((m) => ({ l: m.medicine_name, sub: fmt.money(m.unit_price), ic: 'pill', go: () => App.openDetail('medicine', m.medicine_id) }))]);
        if (D.length) groups.push(['department', D.map((d) => ({ l: d.department_name, ic: 'departments', go: () => App.openDetail('department', d.department_id) }))]);
        if (/^\s*(select|show|describe|explain|insert|update|delete)\b/i.test(inp.value)) groups.unshift(['SQL', [{ l: 'Run in SQL console', sub: inp.value.trim().slice(0, 80), ic: 'play', go: () => App.openSql(inp.value.trim()) }]]);
        SCHEMA_ORDER.filter((t) => mt(t) && !mt(SCHEMA[t].label)).slice(0, 3).forEach((t) => groups.push(['Tables', [{ l: t, sub: `Table · ${Store.count(t)} rows`, ic: SCHEMA[t].icon, go: () => (location.hash = `#/t/${t}?tab=structure`) }]]));
        const pg = pages.filter(([l]) => mt(l)); if (pg.length) groups.push(['Pages', pg.slice(0, 5).map(([l, h, ic]) => ({ l, ic, go: () => (location.hash = h) }))]);
        const ac = actions.filter(([l]) => mt(l)); if (ac.length) groups.push(['Actions', ac.slice(0, 5).map(([l, t, ic]) => ({ l, ic, go: () => (t === '__theme' ? toggleTheme() : App.create(t)) }))]);
      }
      items = groups.flatMap((g) => g[1]); active = 0; let k = 0;
      res.innerHTML = items.length ? groups.map(([h, arr]) => `<div class="pal-h">${h}</div>${arr.map((it) => `<div class="pal-it ${k === 0 ? 'active' : ''}" data-i="${k++}">${it.av ? App.avatar(it.l, 28, 'xs') : `<span class="pal-ic">${icon(it.ic, 16)}</span>`}<div><b>${esc(it.l)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div>${icon('right', 15, 'pal-go')}</div>`).join('')}`).join('')
        : `<div class="empty sm"><div class="empty-ic">${icon('search', 22)}</div><b>No results for “${esc(inp.value)}”</b><small>Try a patient name, phone number or invoice number</small></div>`;
    };
    const go = (i) => { const it = items[i]; if (!it) return; close(); setTimeout(it.go, 60); };
    inp.oninput = render;
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); res.querySelectorAll('.pal-it').forEach((o, i) => o.classList.toggle('active', i === active)); res.querySelector('.active')?.scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') go(active);
    };
    res.onclick = (e) => { const o = e.target.closest('.pal-it'); if (o) go(+o.dataset.i); };
    res.onmousemove = (e) => { const o = e.target.closest('.pal-it'); if (o && +o.dataset.i !== active) { active = +o.dataset.i; res.querySelectorAll('.pal-it').forEach((x, i) => x.classList.toggle('active', i === active)); } };
    render(); inp.focus();
  }
  App.openPalette = openPalette;

  /* --------------------------------- Router --------------------------------- */
  let current = null;
  let booted = false;
  let vtNow = null;
  function parseHash() {
    const raw = location.hash.replace(/^#/, '').split('#')[0] || '/';
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    if (!parts.length) return { page: 'dashboard', query };
    if (parts[0] === 't' && SCHEMA[parts[1]]) return { page: 'table', table: parts[1], id: parts[2], query };
    if (parts[0] === 'patient' && parts[1]) return { page: 'patient', id: +parts[1], query };
    if (App.pages[parts[0]] && !['table', 'patient'].includes(parts[0])) return { page: parts[0], query };
    return { page: 'notfound', query };
  }
  function setActiveNav(r) {
    const key = r.page === 'table' ? 't:' + r.table : r.page === 'patient' ? 't:patient' : r.page;
    let act = null;
    document.querySelectorAll('.nav-item').forEach((a) => { const on = a.dataset.key === key; if (on && !a.classList.contains('active')) { a.classList.remove('arrive'); void a.offsetWidth; a.classList.add('arrive'); } a.classList.toggle('active', on); if (on) act = a; });
    const ink = document.getElementById('navInk');
    if (ink) { if (act) { ink.style.opacity = 1; ink.style.transform = `translateY(${act.offsetTop}px)`; ink.style.height = act.offsetHeight + 'px'; } else ink.style.opacity = 0; }
  }
  App.setCrumbs = (parts) => {
    document.getElementById('crumbs').innerHTML = parts.map((p, i) => (i < parts.length - 1 ? `${p.href ? `<a href="${p.href}">${esc(p.label)}</a>` : `<span>${esc(p.label)}</span>`}${icon('right', 14)}` : `<b>${esc(p.label)}</b>`)).join('');
    document.title = `${parts[parts.length - 1].label} · AhmedCare OS`;
  };

  function route(soft) {
    const r = parseHash();
    const view = document.getElementById('view');
    document.body.classList.remove('nav-open');
    if (!soft) document.querySelectorAll('#overlays > *, .pop').forEach((el) => el.remove());
    setActiveNav(r);
    const page = App.pages[r.page] || App.pages.notfound;
    current = r;
    if (!soft) { const bar = document.getElementById('routeBar'); bar.classList.remove('go'); void bar.offsetWidth; bar.classList.add('go'); }
    const y = soft ? window.scrollY : 0;
    const paint = () => {
      view.innerHTML = `<div class="page ${soft ? '' : 'enter'}">${page.render(r)}</div>`;
      page.mount && page.mount(view.firstElementChild, r);
      App.countUp(view);
      window.scrollTo(0, y);
    };
    /* only animate a visible page, and never let a cancelled transition throw or leave the old page up */
    const canVT = !soft && booted && document.startViewTransition && document.visibilityState === 'visible' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (canVT) {
      try {
        if (vtNow) vtNow.skipTransition();
        let painted = false;
        const vt = (vtNow = document.startViewTransition(() => { painted = true; paint(); }));
        [vt.ready, vt.finished, vt.updateCallbackDone].forEach((pr) => pr.catch(() => {}));
        /* if the browser can't start the transition quickly (a throttled tab), show the page at once */
        setTimeout(() => { if (!painted) vt.skipTransition(); }, 120);
        vt.finished.finally(() => { if (vtNow === vt) vtNow = null; });
      } catch (e) { paint(); }
    } else paint();
    if (!soft && location.hash.endsWith('#log')) setTimeout(() => document.getElementById('log')?.scrollIntoView({ behavior: 'smooth' }), 400);
  }
  let rr; function rerender() {
    clearTimeout(rr);
    rr = setTimeout(() => {
      updateCounts();
      const pg = current && App.pages[current.page];
      if (pg && pg.keep) { pg.refresh && pg.refresh(); return; } /* pages with live state (SQL console) update themselves */
      route(true);
    }, 30);
  }
  App.rerender = rerender;

  /* --------------------------------- Boot --------------------------------- */
  async function boot() {
    const t = 'dark';
    document.documentElement.dataset.theme = t;
    const intro = playIntro();
    const loading = Store.init();
    const slow = Store.mode === 'api';
    if (slow) {
      /* a real backend is loading: show the app with skeletons instead of a blank screen */
      SCHEMA_ORDER.forEach((t) => (Store.data[t] = Store.data[t] || [])); Store.reindex();
      shell(); setActiveNav(parseHash());
      document.getElementById('view').innerHTML = App.skeleton(parseHash());
      document.body.classList.add('loading-data');
      await intro; hideBoot();
      await loading;
      document.body.classList.remove('loading-data');
      updateCounts(); updateMode();
    } else { await loading; shell(); }
    Store.on((tbl, kind) => { updateCounts(); if (kind === 'reset') updateMode(); rerender(); });
    window.addEventListener('hashchange', () => route(false));
    let rw; window.addEventListener('resize', () => { clearTimeout(rw); rw = setTimeout(() => { if (!(current && App.pages[current.page] && App.pages[current.page].keep)) route(true); setActiveNav(current); }, 180); });
    Store.onLog((e) => { if (e) { unseen++; syncAct(); const b = document.getElementById('dbAct'); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); } });
    App.initTicker();
    /* any element with data-open-sql opens that query in the console */
    document.addEventListener('click', (e) => { const o = e.target.closest('[data-open-sql]'); if (o) { e.preventDefault(); document.querySelectorAll('.drawer-wrap').forEach((d) => d.remove()); App.openSql(o.dataset.openSql); } });
    /* spotlight that follows the cursor on cards */
    document.addEventListener('pointermove', (e) => { const c = e.target.closest && e.target.closest('.card, .db-tile, .stat'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`); }, { passive: true });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const p = document.querySelector('.palette'); if (p) p.querySelector('.modal-x').click(); else openPalette(); }
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('.overlay')) { e.preventDefault(); openPalette(); }
    });
    if (Store.apiError) setTimeout(() => App.toast(Store.live === 'mysql' ? `Couldn't load your MySQL data: ${esc(Store.apiError)}` : `Couldn't reach the API (${esc(Store.apiError)}). Showing demo data instead.`, 'err', { duration: 9000 }), 900);
    microFx();
    route(false);
    booted = true;
    if (!slow) { await intro; hideBoot(); }
  }

  /* -------------------------------- Intro -------------------------------- */
  function playIntro() {
    const b = document.getElementById('boot');
    const quick = !b || b.classList.contains('quick');
    try { sessionStorage.setItem('ahmedcare.intro', '1'); } catch (e) {}
    return new Promise((done) => {
      const t = setTimeout(done, quick ? 380 : 2100);
      const skip = () => { clearTimeout(t); done(); };
      if (b && !quick) { b.addEventListener('click', skip, { once: true }); document.addEventListener('keydown', skip, { once: true }); }
    });
  }
  function hideBoot() {
    const b = document.getElementById('boot'); if (!b || b.classList.contains('done')) return;
    b.classList.add('done'); document.body.classList.add('intro-out');
    setTimeout(() => { b.remove(); document.body.classList.remove('intro-out'); }, 1000);
  }

  /* --------------------------- Micro-interactions --------------------------- */
  function microFx() {
    /* ripple on press */
    document.addEventListener('pointerdown', (e) => {
      const el = e.target.closest && e.target.closest('.btn, .chip-btn, .icon-btn, .nav-item, .seg button, .tab, .ex, .tq, .db-tile, .vitals');
      if (!el || el.disabled || e.button !== 0) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
      const host = document.createElement('span'); host.className = 'rip-host';
      const dot = document.createElement('span'); dot.className = 'rip';
      dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
      host.appendChild(dot); el.appendChild(host);
      setTimeout(() => host.remove(), 650);
    }, { passive: true });
    /* KPI cards tilt toward the cursor in 3D (mouse only, never for reduced motion) */
    if (matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let tilted = null;
      const reset = () => { if (tilted) { tilted.classList.remove('tilt'); tilted.style.transform = ''; tilted = null; } };
      document.addEventListener('pointermove', (e) => {
        const k = e.target.closest && e.target.closest('.kpi');
        if (k !== tilted) reset();
        if (!k) return;
        const r = k.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        tilted = k; k.classList.add('tilt');
        k.style.transform = `perspective(700px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg) translateY(-3px)`;
        k.style.setProperty('--ga', `${Math.round(Math.atan2(py, px) * 57.3)}deg`);
      }, { passive: true });
      document.addEventListener('pointerleave', reset);
      window.addEventListener('hashchange', reset);
    }
    /* remember the last record that changed, so its row can glow */
    Store.on((t, kind, row) => {
      if ((kind === 'insert' || kind === 'update') && row && SCHEMA[t]) App.lastChange = { t, id: +row[SCHEMA[t].pk], kind, at: Date.now() };
      /* the hospital pulse answers every change to the data with one beat */
      const v = document.getElementById('vitals'); if (!v) return;
      v.classList.remove('beat'); void v.offsetWidth; v.classList.add('beat');
      clearTimeout(v._bt); v._bt = setTimeout(() => v.classList.remove('beat'), 1300);
    });
  }

  /* ------------------------------ Skeletons ------------------------------ */
  App.skeleton = (r) => {
    const bar = (w, h = 12, c = '') => `<span class="sk ${c}" style="width:${w};height:${h}px"></span>`;
    const head = `<div class="sk-head">${bar('90px', 10)}${bar('260px', 30, 'mt8')}${bar('360px', 12, 'mt8')}</div>`;
    const kpis = (n) => `<div class="sk-kpis">${Array.from({ length: n }, () => `<div class="sk-card">${bar('34px', 34, 'r10')}${bar('70%', 22, 'mt16')}${bar('45%', 10, 'mt8')}</div>`).join('')}</div>`;
    const rows = (n) => `<div class="sk-card sk-table">${bar('40%', 34, 'r10')}${Array.from({ length: n }, (_, i) => `<div class="sk-row" style="--i:${i}">${bar('32px', 32, 'round')}<div class="sk-col">${bar(`${55 + ((i * 17) % 35)}%`, 11)}${bar(`${30 + ((i * 11) % 25)}%`, 9, 'mt6')}</div>${bar('70px', 22, 'r20')}${bar('90px', 11)}</div>`).join('')}</div>`;
    let body;
    if (r.page === 'table' || r.page === 'patient') body = head + kpis(4) + rows(8);
    else if (r.page === 'dashboard') body = `<div class="sk-card sk-hero">${bar('180px', 10)}${bar('380px', 34, 'mt12')}${bar('300px', 12, 'mt12')}</div>` + kpis(4) + `<div class="sk-two"><div class="sk-card">${bar('30%', 14)}${bar('100%', 180, 'mt16 r10')}</div><div class="sk-card">${bar('40%', 14)}${bar('160px', 160, 'mt16 round center')}</div></div>`;
    else body = head + kpis(3) + rows(5);
    return `<div class="page skel" aria-busy="true" aria-label="Loading data">${body}</div>`;
  };

  document.addEventListener('DOMContentLoaded', boot);
})();
