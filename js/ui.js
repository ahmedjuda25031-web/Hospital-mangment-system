/* =========================================================================
   AHMEDCARE · UI kit — icons, formatting, toasts, modals, drawers, forms
   ========================================================================= */
(function () {
  const App = (window.App = window.App || {});
  App.pages = App.pages || {};

  /* --------------------------------- Icons --------------------------------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    door: '<path d="M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01"/><path d="M13 4.56v16.32a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.51-1.94l4-1A2 2 0 0 1 13 4.56z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    rx: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6"/><path d="M8 12h2.5a1.5 1.5 0 0 1 0 3H8v-3zm0 3v3m2.2-3 3.3 3.5m0-3.5-2 2"/>',
    pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
    flask: '<path d="M9 3h6M10 9V3M14 9V3"/><path d="M10 9 4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9"/><path d="M7 16h10"/>',
    departments: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5M10 9h4M12 7v4"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
    right: '<path d="m9 18 6-6-6-6"/>', left: '<path d="m15 18-6-6 6-6"/>', down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m18 15-6-6-6 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    map: '<path d="M14.1 6.3 9.9 3.7a2 2 0 0 0-1.8 0L3.6 5.8A1 1 0 0 0 3 6.7v13.2a1 1 0 0 0 1.4.9l4.2-2.1a2 2 0 0 1 1.8 0l4.2 2.1a2 2 0 0 0 1.8 0l4.5-2.2a1 1 0 0 0 .6-.9V4.6a1 1 0 0 0-1.4-.9l-4.2 2.1a2 2 0 0 1-1.8 0Z"/><path d="M15 5.8v15M9 3.2v15"/>',
    schema: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M10 6.5h4a2 2 0 0 1 2 2V14"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    cmd: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>',
    sort: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    play: '<path d="M6 4.5v15a1 1 0 0 0 1.5.86l12.4-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5z"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    wand: '<path d="m15 4-1-1M15 4l1-1M15 4V2M15 4v2M18 7h2M12 7h-2M3 21l12-12M17.8 11.8 19 13M17.8 6.2 19 5M12.2 11.8 11 13"/>',
    zoomin: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
    zoomout: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3M8 11h6"/>',
    expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    network: '<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8"/>',
  };
  App.icon = (name, size = 18, cls = '') =>
    `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.grid}</svg>`;

  /* ------------------------------- Formatting ------------------------------- */
  const pad = (n) => String(n).padStart(2, '0');
  const parse = (v) => { if (!v) return null; if (v instanceof Date) return v; const s = String(v); const d = s.length <= 10 ? new Date(s + 'T00:00:00') : new Date(s.replace(' ', 'T')); return isNaN(d) ? null : d; };
  const curr = () => localStorage.getItem('ahmedcare.currency') || 'IQD';
  App.fmt = {
    parse,
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    date: (v) => { const d = parse(v); return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; },
    dateShort: (v) => { const d = parse(v); return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'; },
    datetime: (v) => { const d = parse(v); return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'; },
    time: (v) => { if (!v) return '—'; const [h, m] = String(v).split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; return `${((h + 11) % 12) + 1}:${pad(m || 0)} ${ap}`; },
    money: (v, compact) => {
      if (v == null || v === '') return '—'; const n = +v; const c = curr();
      if (compact && Math.abs(n) >= 1000) return (c === 'IQD' ? '' : '$') + new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n) + (c === 'IQD' ? ' IQD' : '');
      return c === 'IQD' ? new Intl.NumberFormat('en').format(Math.round(n)) + ' IQD' : new Intl.NumberFormat('en', { style: 'currency', currency: c }).format(n);
    },
    num: (n) => new Intl.NumberFormat('en').format(n),
    compact: (n) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n),
    rel: (v) => {
      const d = parse(v); if (!d) return '—';
      const diff = (d - new Date()) / 1000; const a = Math.abs(diff);
      const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
      if (a < 3600) return rtf.format(Math.round(diff / 60), 'minute');
      if (a < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
      if (a < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
      if (a < 86400 * 365) return rtf.format(Math.round(diff / 86400 / 30), 'month');
      return rtf.format(Math.round(diff / 86400 / 365), 'year');
    },
    initials: (name) => String(name || '?').replace(/^Dr\.\s*/, '').split(/\s+/).filter((w) => !/^al-?$/i.test(w)).map((w) => w.replace(/^Al-/i, '')[0]).slice(0, 2).join('').toUpperCase(),
    iso: (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    isoDT: (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    pad,
  };
  const esc = App.fmt.esc;

  const HUES = [168, 200, 262, 18, 38, 330, 140, 225];
  App.avatar = (name, size = 36, extra = '') => {
    let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const hue = HUES[h % HUES.length];
    return `<span class="avatar ${extra}" style="--h:${hue};width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px">${esc(App.fmt.initials(name))}</span>`;
  };
  App.chip = (text, tone = 'muted', dot = true) => (text ? `<span class="chip tone-${tone}">${dot ? '<i></i>' : ''}${esc(text)}</span>` : '<span class="faint">—</span>');
  App.blood = (bt) => (bt ? `<span class="blood">${App.icon('drop', 12)}${esc(bt)}</span>` : '<span class="faint">—</span>');

  /* Render a field value for display (tables, drawers) */
  App.renderValue = (table, f, row, { link = true } = {}) => {
    const v = row[f.key];
    switch (f.type) {
      case 'pk': return `<span class="mono id">#${v}</span>`;
      case 'fk': {
        if (v == null || v === '') return '<span class="faint">—</span>';
        const ref = SCHEMA[f.ref]; const r = Store.get(f.ref, v);
        if (!r) return `<span class="mono faint">#${v}</span>`;
        const lbl = Store.label(f.ref, v);
        const href = ref.profile ? `#/patient/${v}` : `#/t/${f.ref}/${v}`;
        const av = ref.avatar ? App.avatar(lbl, 22, 'xs') : '';
        return link ? `<a class="fk" href="${href}" data-stop>${av}<span>${esc(lbl)}</span></a>` : esc(lbl);
      }
      case 'select': if (f.blood) return App.blood(v); return f.tones ? App.chip(v, f.tones[v] || 'muted') : esc(v || '—');
      case 'money': return `<span class="num">${App.fmt.money(v)}</span>`;
      case 'date': return App.fmt.date(v);
      case 'time': return App.fmt.time(v);
      case 'datetime': return v ? App.fmt.datetime(v) : '<span class="faint">—</span>';
      case 'email': return v ? `<a href="mailto:${esc(v)}" class="soft-link" data-stop>${esc(v)}</a>` : '<span class="faint">—</span>';
      case 'phone': return v ? `<span class="mono">${esc(v)}</span>` : '<span class="faint">—</span>';
      case 'int': return `<span class="num">${v ?? '—'}</span>`;
      case 'textarea': return v ? `<span class="clamp">${esc(v)}</span>` : '<span class="faint">—</span>';
      default: return v ? esc(v) : '<span class="faint">—</span>';
    }
  };

  /* --------------------------------- Toasts --------------------------------- */
  App.toast = (msg, type = 'ok', opts = {}) => {
    const host = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<span class="toast-ic">${App.icon(type === 'ok' ? 'check' : type === 'err' ? 'alert' : 'sparkles', 16)}</span><div>${msg}</div>${opts.action ? `<button class="toast-act">${esc(opts.action.label)}</button>` : ''}`;
    host.appendChild(el);
    if (opts.action) el.querySelector('.toast-act').onclick = () => { opts.action.run(); close(); };
    requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); };
    setTimeout(close, opts.duration || 3600);
  };

  /* --------------------------------- Modals --------------------------------- */
  App.modal = ({ title, subtitle = '', icon = '', body, footer = '', size = 'md', onMount, onClose }) => {
    const host = document.getElementById('overlays');
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML = `<div class="modal modal-${size}" role="dialog" aria-modal="true">
      <header class="modal-head">${icon ? `<span class="modal-ic">${App.icon(icon, 20)}</span>` : ''}<div><h3>${title}</h3>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
      <button class="icon-btn modal-x" aria-label="Close">${App.icon('x')}</button></header>
      <div class="modal-body">${body}</div>${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}</div>`;
    host.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('in'));
    const close = () => { wrap.classList.remove('in'); document.removeEventListener('keydown', key); setTimeout(() => wrap.remove(), 220); onClose && onClose(); };
    const key = (e) => { if (e.key === 'Escape' && host.lastElementChild === wrap) close(); };
    document.addEventListener('keydown', key);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    wrap.querySelector('.modal-x').onclick = close;
    const m = wrap.querySelector('.modal');
    onMount && onMount(m, close);
    return { el: m, close };
  };

  App.confirm = ({ title, message, confirm = 'Delete', tone = 'danger' }) => new Promise((resolve) => {
    let done = false;
    const { el, close } = App.modal({
      title, icon: tone === 'danger' ? 'trash' : 'alert', size: 'sm', body: `<p class="muted">${message}</p>`,
      footer: `<button class="btn ghost" data-no>Cancel</button><button class="btn ${tone === 'danger' ? 'danger' : 'primary'}" data-yes>${confirm}</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    el.querySelector('[data-no]').onclick = () => close();
    el.querySelector('[data-yes]').onclick = () => { done = true; resolve(true); close(); };
    setTimeout(() => el.querySelector('[data-yes]').focus(), 50);
  });

  /* --------------------------------- Drawer --------------------------------- */
  App.drawer = ({ html, onMount, width = 520 }) => {
    const host = document.getElementById('overlays');
    host.querySelectorAll('.drawer-wrap').forEach((d) => d.remove());
    const wrap = document.createElement('div');
    wrap.className = 'drawer-wrap';
    wrap.innerHTML = `<div class="drawer" style="width:min(${width}px,100vw)">${html}</div>`;
    host.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('in'));
    const close = () => { wrap.classList.remove('in'); document.removeEventListener('keydown', key); setTimeout(() => wrap.remove(), 260); };
    const key = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) close(); };
    document.addEventListener('keydown', key);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    wrap.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
    wrap.addEventListener('click', (e) => { if (e.target.closest('a[href^="#/"]')) close(); });
    onMount && onMount(wrap.querySelector('.drawer'), close);
    return { close };
  };

  /* -------------------------- Searchable FK combobox ------------------------- */
  App.combo = (container, { table, value, placeholder = 'Search…', filterFn, preferFn, onChange }) => {
    container.classList.add('combo');
    container.innerHTML = `<button type="button" class="combo-btn input"><span class="combo-val"></span>${App.icon('down', 16, 'combo-caret')}</button>
      <div class="combo-pop"><div class="combo-search">${App.icon('search', 15)}<input placeholder="${esc(placeholder)}"/></div><div class="combo-list" role="listbox"></div></div>`;
    const btn = container.querySelector('.combo-btn'), pop = container.querySelector('.combo-pop'), inp = pop.querySelector('input'), list = pop.querySelector('.combo-list'), val = container.querySelector('.combo-val');
    const s = SCHEMA[table];
    let current = value == null || value === '' ? '' : +value;
    let active = 0, items = [];
    const show = () => {
      const r = current !== '' && Store.get(table, current);
      val.innerHTML = r ? `${s.avatar ? App.avatar(Store.label(table, current), 22, 'xs') : ''}<span>${esc(Store.label(table, current))}</span><span class="mono faint">#${current}</span>` : `<span class="faint">Select ${esc(s.singular.toLowerCase())}…</span>`;
    };
    const render = () => {
      const q = inp.value.trim().toLowerCase();
      let rows = Store.all(table);
      if (filterFn) rows = rows.filter(filterFn);
      rows = rows.map((r) => ({ r, l: Store.label(table, r[s.pk]), sub: s.sub ? s.sub(r, Store) : '' }))
        .filter((x) => !q || x.l.toLowerCase().includes(q) || String(x.r[s.pk]) === q || String(x.sub).toLowerCase().includes(q));
      if (preferFn) rows.sort((a, b) => (preferFn(b.r) ? 1 : 0) - (preferFn(a.r) ? 1 : 0));
      items = rows.slice(0, 80);
      active = Math.max(0, items.findIndex((x) => +x.r[s.pk] === current));
      list.innerHTML = items.length ? items.map((x, i) => `<div class="combo-opt ${i === active ? 'active' : ''} ${+x.r[s.pk] === current ? 'sel' : ''}" data-i="${i}">
          ${s.avatar ? App.avatar(x.l, 26, 'xs') : ''}<div class="combo-txt"><b>${esc(x.l)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</div><span class="mono faint">#${x.r[s.pk]}</span></div>`).join('')
        + (rows.length > 80 ? `<div class="combo-more">${rows.length - 80} more — keep typing to narrow</div>` : '')
        : `<div class="combo-empty">No matches${filterFn ? ' for the current selection' : ''}</div>`;
    };
    const choose = (i) => { const x = items[i]; if (!x) return; current = +x.r[s.pk]; show(); closePop(); onChange && onChange(current); };
    const place = () => {
      const r = btn.getBoundingClientRect(); const h = Math.min(330, pop.scrollHeight || 330);
      const below = window.innerHeight - r.bottom - 12;
      pop.style.left = r.left + 'px'; pop.style.width = r.width + 'px';
      if (below < h && r.top > below) { pop.style.top = ''; pop.style.bottom = window.innerHeight - r.top + 6 + 'px'; pop.classList.add('up'); }
      else { pop.style.bottom = ''; pop.style.top = r.bottom + 6 + 'px'; pop.classList.remove('up'); }
    };
    const ensure = (el) => { if (!el) return; const lt = list.scrollTop, lh = list.clientHeight, et = el.offsetTop, eh = el.offsetHeight; if (et < lt) list.scrollTop = et - 6; else if (et + eh > lt + lh) list.scrollTop = et + eh - lh + 6; };
    const onScroll = (e) => { if (!pop.contains(e.target)) closePop(); };
    const openPop = () => {
      document.querySelectorAll('.combo-pop.open').forEach((p) => p !== pop && p.dispatchEvent(new Event('combo-close')));
      document.body.appendChild(pop); /* portal: escape transformed / scrolling ancestors */
      inp.value = ''; render(); place(); container.classList.add('open'); void pop.offsetWidth; pop.classList.add('open'); inp.focus({ preventScroll: true });
      setTimeout(() => inp.focus({ preventScroll: true }), 30); ensure(list.querySelector('.active'));
      window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', closePop);
    };
    const closePop = () => {
      if (!container.classList.contains('open')) return;
      container.classList.remove('open'); pop.classList.remove('open');
      window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', closePop);
      setTimeout(() => { if (!pop.classList.contains('open')) container.appendChild(pop); }, 180);
    };
    pop.addEventListener('combo-close', closePop);
    btn.onclick = () => (container.classList.contains('open') ? closePop() : openPop());
    inp.oninput = () => { render(); if (pop.classList.contains('up')) place(); };
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, Math.min(items.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))); list.querySelectorAll('.combo-opt').forEach((o, i) => o.classList.toggle('active', i === active)); ensure(list.querySelector('.active')); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(active); btn.focus(); }
      else if (e.key === 'Escape') { e.stopPropagation(); closePop(); btn.focus(); }
    };
    list.onmousedown = (e) => { const o = e.target.closest('.combo-opt'); if (o) { e.preventDefault(); choose(+o.dataset.i); } };
    const outside = (e) => { if (!container.isConnected) return document.removeEventListener('mousedown', outside); if (!container.contains(e.target) && !pop.contains(e.target)) closePop(); };
    document.addEventListener('mousedown', outside);
    show();
    return { get value() { return current; }, set(v) { current = v === '' || v == null ? '' : +v; show(); }, refresh: show };
  };

  /* ------------------------------ Record forms ------------------------------ */
  const toInput = (f, v) => {
    if (v == null) return '';
    if (f.type === 'datetime') return String(v).replace(' ', 'T').slice(0, 16);
    if (f.type === 'time') return String(v).slice(0, 5);
    return v;
  };
  const defaultFor = (f) => {
    const now = new Date();
    if (f.default === 'now') return App.fmt.isoDT(now);
    if (f.default === 'today') return App.fmt.iso(now);
    return f.default ?? '';
  };

  App.openForm = (table, id = null, presets = {}) => new Promise((resolve) => {
    const s = SCHEMA[table];
    const existing = id != null ? Store.get(table, id) : null;
    const row = existing ? Object.assign({}, existing) : {};
    if (!existing) s.fields.forEach((f) => { if (f.type !== 'pk') row[f.key] = defaultFor(f); });
    Object.assign(row, presets);
    const fieldsHtml = s.fields.filter((f) => f.type !== 'pk').map((f) => {
      const req = f.required ? '<em>*</em>' : '';
      const v = esc(toInput(f, row[f.key]));
      let control;
      switch (f.type) {
        case 'select': control = `<div class="select-wrap"><select class="input" name="${f.key}">${f.required ? '' : '<option value="">—</option>'}${f.options.map((o) => `<option ${String(row[f.key]) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>${App.icon('down', 16)}</div>`; break;
        case 'textarea': control = `<textarea class="input" name="${f.key}" rows="3">${v}</textarea>`; break;
        case 'fk': control = `<div data-combo="${f.key}"></div>`; break;
        case 'money': control = `<div class="input-affix"><input class="input" type="number" step="0.01" min="0" name="${f.key}" value="${v}"/><span>${esc(localStorage.getItem('ahmedcare.currency') || 'IQD')}</span></div>`; break;
        case 'int': control = `<input class="input" type="number" step="1" name="${f.key}" value="${v}"/>`; break;
        case 'date': control = `<input class="input" type="date" name="${f.key}" value="${v}"/>`; break;
        case 'time': control = `<input class="input" type="time" name="${f.key}" value="${v}"/>`; break;
        case 'datetime': control = `<input class="input" type="datetime-local" name="${f.key}" value="${v}"/>`; break;
        case 'email': control = `<input class="input" type="email" name="${f.key}" value="${v}" placeholder="name@example.com"/>`; break;
        case 'phone': control = `<input class="input" type="tel" name="${f.key}" value="${v}" placeholder="07xx xxx xxxx"/>`; break;
        default: control = `<input class="input" type="text" name="${f.key}" value="${v}"/>`;
      }
      return `<label class="field ${f.span === 2 ? 'span2' : ''}" data-field="${f.key}"><span class="field-l">${esc(f.label)}${req}</span>${control}<small class="field-err"></small></label>`;
    }).join('');

    let saved = false;
    App.modal({
      title: existing ? `Edit ${s.singular.toLowerCase()}` : `New ${s.singular.toLowerCase()}`,
      subtitle: existing ? `${esc(Store.label(table, id))} · <span class="mono">${s.pk} = ${id}</span>` : `Adds a row to <span class="mono">${table}</span>`,
      icon: s.icon, size: 'lg',
      body: `<form class="form-grid" novalidate>${fieldsHtml}</form><div class="sql-prev ${localStorage.getItem('ahmedcare.sqlprev') === 'closed' ? '' : 'open'}"><button type="button" class="sql-prev-h">${App.icon('terminal', 14)}<b>SQL that will run</b><span class="sql-prev-k">${existing ? 'UPDATE' : 'INSERT'}</span><span class="grow"></span>${App.icon('down', 14, 'sql-prev-car')}</button><pre class="sql-prev-code"></pre></div>`,
      footer: `${existing ? `<button class="btn ghost danger-text" data-del>${App.icon('trash', 16)} Delete</button>` : ''}<span class="grow"></span><button class="btn ghost" data-cancel>Cancel</button><button class="btn primary" data-save>${App.icon('check', 16)} ${existing ? 'Save changes' : 'Create ' + s.singular.toLowerCase()}</button>`,
      onClose: () => resolve(saved),
      onMount: (m, close) => {
        const form = m.querySelector('form');
        const combos = {};
        let preview = () => {};
        s.fields.filter((f) => f.type === 'fk').forEach((f) => {
          const host = form.querySelector(`[data-combo="${f.key}"]`);
          const filterFn = f.filter ? (r) => { const dep = combos[f.filter.field] ? combos[f.filter.field].value : row[f.filter.field]; return dep === '' || dep == null || +r[f.filter.match] === +dep; } : null;
          combos[f.key] = App.combo(host, { table: f.ref, value: row[f.key], filterFn, preferFn: f.prefer, placeholder: `Search ${SCHEMA[f.ref].label.toLowerCase()}…`,
            onChange: (v) => {
              host.closest('.field').classList.remove('invalid');
              /* clear dependants whose filter no longer matches */
              s.fields.filter((d) => d.filter && d.filter.field === f.key).forEach((d) => { const cur = combos[d.key].value; const r = cur !== '' && Store.get(d.ref, cur); if (r && +r[d.filter.match] !== +v) combos[d.key].set(''); });
              /* auto-fill parent from a child pick (e.g. floor → building) */
              s.fields.filter((p) => f.filter && p.key === f.filter.field).forEach((p) => { const r = Store.get(f.ref, v); if (r && combos[p.key] && combos[p.key].value === '') combos[p.key].set(r[f.filter.match]); });
              setTimeout(() => preview(), 0);
            } });
        });
        form.addEventListener('input', (e) => e.target.closest('.field')?.classList.remove('invalid'));
        /* Live SQL preview of exactly what Save will execute */
        const prevBox = m.querySelector('.sql-prev'), prevEl = m.querySelector('.sql-prev-code');
        m.querySelector('.sql-prev-h').onclick = () => { prevBox.classList.toggle('open'); localStorage.setItem('ahmedcare.sqlprev', prevBox.classList.contains('open') ? 'open' : 'closed'); };
        preview = () => {
          const vals = {};
          s.fields.filter((f) => f.type !== 'pk').forEach((f) => {
            let v = f.type === 'fk' ? combos[f.key].value : (form.elements[f.key] ? form.elements[f.key].value.trim() : '');
            if (v === '' || v == null) v = null; else if (['int', 'fk'].includes(f.type)) v = parseInt(v, 10); else if (f.type === 'money') v = isNaN(+v) ? v : +v; else if (f.type === 'datetime') v = v.replace('T', ' ').slice(0, 16);
            vals[f.key] = v;
          });
          let sql;
          if (existing) {
            const ch = Object.keys(vals).filter((k) => String(existing[k] ?? '') !== String(vals[k] ?? ''));
            sql = ch.length ? `UPDATE ${table}\nSET ${ch.map((k) => `${k} = ${Sql.lit(vals[k])}`).join(',\n    ')}\nWHERE ${s.pk} = ${id};` : `-- Nothing changed yet. Edit a field to see the UPDATE.\nUPDATE ${table} SET … WHERE ${s.pk} = ${id};`;
          } else {
            const ks = Object.keys(vals).filter((k) => vals[k] != null);
            sql = `INSERT INTO ${table} (${ks.join(', ')})\nVALUES (${ks.map((k) => Sql.lit(vals[k])).join(', ')});`;
          }
          prevEl.innerHTML = Sql.highlight(sql);
          prevEl.classList.remove('pulse'); void prevEl.offsetWidth; prevEl.classList.add('pulse');
        };
        form.addEventListener('input', () => preview()); form.addEventListener('change', () => preview());
        preview();
        m.querySelector('[data-cancel]').onclick = close;
        const del = m.querySelector('[data-del]');
        if (del) del.onclick = async () => { close(); await App.deleteRecord(table, id); };
        const save = async () => {
          const out = {}; let ok = true;
          s.fields.filter((f) => f.type !== 'pk').forEach((f) => {
            let v;
            if (f.type === 'fk') v = combos[f.key].value;
            else v = form.elements[f.key].value.trim();
            const fe = form.querySelector(`[data-field="${f.key}"]`);
            let err = '';
            if (f.required && (v === '' || v == null)) err = 'Required';
            else if (f.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) err = 'Enter a valid email';
            else if (f.type === 'phone' && v && !/^[+\d][\d\s-]{6,}$/.test(v)) err = 'Enter a valid phone number';
            else if ((f.type === 'money' || f.type === 'int') && v !== '' && isNaN(+v)) err = 'Must be a number';
            fe.classList.toggle('invalid', !!err); fe.querySelector('.field-err').textContent = err;
            if (err) ok = false;
            if (v === '') v = null;
            else if (['int', 'fk'].includes(f.type)) v = parseInt(v, 10);
            else if (f.type === 'money') v = Math.round(+v * 100) / 100;
            else if (f.type === 'datetime') v = v.replace('T', ' ').slice(0, 16);
            out[f.key] = v;
          });
          if (out.discharge_date && out.admission_date && out.discharge_date < out.admission_date) {
            const fe = form.querySelector('[data-field="discharge_date"]'); fe.classList.add('invalid'); fe.querySelector('.field-err').textContent = 'Must be after admission'; ok = false;
          }
          if (!ok) { m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); form.querySelector('.invalid input, .invalid select, .invalid textarea, .invalid button')?.focus(); return; }
          const btn = m.querySelector('[data-save]'); btn.disabled = true; btn.classList.add('loading');
          try {
            if (existing) { await Store.update(table, id, out); App.toast(`${s.singular} <b>${esc(Store.label(table, id))}</b> updated`); }
            else { const r = await Store.insert(table, out); App.toast(`${s.singular} <b>${esc(Store.label(table, r[s.pk]))}</b> created`, 'ok', { action: { label: 'View', run: () => App.openDetail(table, r[s.pk]) } }); presets.__created = r; }
            saved = true; close();
          } catch (e) { App.toast(esc(e.message), 'err'); btn.disabled = false; btn.classList.remove('loading'); }
        };
        m.querySelector('[data-save]').onclick = save;
        form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });
        setTimeout(() => form.querySelector('input,select,textarea,.combo-btn')?.focus(), 60);
      },
    });
  });

  App.deleteRecord = async (table, id) => {
    const s = SCHEMA[table];
    const refs = Store.references(table, id);
    const name = esc(Store.label(table, id));
    let cascade = false;
    if (refs.length) {
      const plan = Store.cascadePlan(table, id);
      const total = Object.values(plan).reduce((a, b) => a + b, 0);
      const list = Object.entries(plan).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<li><b>${n}</b> ${esc((n === 1 ? SCHEMA[t].singular : SCHEMA[t].label).toLowerCase())} <span class="mono faint">${t}</span></li>`).join('');
      const ok = await App.confirm({ title: `Delete ${s.singular.toLowerCase()} and linked rows?`, confirm: 'Delete everything',
        message: `<b>${name}</b> has linked records. Deleting it also removes <b>${total}</b> dependent row${total === 1 ? '' : 's'}:<ul class="ref-list">${list}</ul>This can't be undone.` });
      if (!ok) return false; cascade = true;
    } else {
      const ok = await App.confirm({ title: `Delete ${s.singular.toLowerCase()}?`, message: `<b>${name}</b> will be permanently removed from <span class="mono">${table}</span>.` });
      if (!ok) return false;
    }
    try { await Store.remove(table, id, { cascade }); App.toast(`${s.singular} deleted`); return true; }
    catch (e) { App.toast(esc(e.message), 'err'); return false; }
  };

  /* Download helper */
  App.download = (name, text, type = 'text/plain') => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  /* Count-up animation for KPIs */
  App.countUp = (root) => {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const target = +el.dataset.count; const fmt = el.dataset.fmt; const start = performance.now(); const dur = 1100;
      const step = (t) => { const p = Math.min(1, (t - start) / dur); const e = 1 - Math.pow(1 - p, 4); const v = target * e;
        el.textContent = fmt === 'money' ? App.fmt.money(v, true) : fmt === 'pct' ? Math.round(v) + '%' : App.fmt.num(Math.round(v));
        if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  };
})();
