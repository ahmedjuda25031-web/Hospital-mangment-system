/* =========================================================================
   AHMEDCARE · Hand-built SVG charts (no libraries): area, bars, donut, sparkline
   ========================================================================= */
(function () {
  const App = window.App;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => App.fmt.esc(s);

  /* Smooth monotone path through points */
  function smooth(pts) {
    if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
    const n = pts.length, dx = [], dy = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dy[i] / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      d += ` C${pts[i][0] + h},${pts[i][1] + h * t[i]} ${pts[i + 1][0] - h},${pts[i + 1][1] - h * t[i + 1]} ${pts[i + 1][0]},${pts[i + 1][1]}`;
    }
    return d;
  }
  const niceMax = (v) => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const r = v / p; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p; };

  function tooltip(host) {
    let tip = host.querySelector('.chart-tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; host.appendChild(tip); }
    return tip;
  }

  /* ------------------------------ Area / line ------------------------------ */
  App.areaChart = (host, { labels, series, height = 260, format = (v) => App.fmt.num(v), tipLabels }) => {
    host.classList.add('chart');
    const W = Math.max(320, host.clientWidth || 600), H = height, L = 56, R = 14, T = 16, B = 30;
    const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)) * 1.08);
    const x = (i) => L + (i * (W - L - R)) / Math.max(1, labels.length - 1);
    const y = (v) => T + (H - T - B) * (1 - v / max);
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = (max * k) / 4, yy = y(v); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="grid"/><text x="${L - 10}" y="${yy + 4}" class="axis" text-anchor="end">${esc(format(v, true))}</text>`; }
    const every = Math.ceil(labels.length / Math.floor((W - L) / 64));
    labels.forEach((l, i) => { if (i % every === 0 || i === labels.length - 1) g += `<text x="${x(i)}" y="${H - 8}" class="axis" text-anchor="middle">${esc(l)}</text>`; });
    let paths = '';
    series.forEach((s, si) => {
      const pts = s.values.map((v, i) => [x(i), y(v)]);
      const line = smooth(pts);
      const id = `g${Math.random().toString(36).slice(2, 8)}`;
      paths += `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity="${si === 0 ? 0.28 : 0.12}"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>`;
      if (s.fill !== false) paths += `<path d="${line} L${x(pts.length - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="url(#${id})" class="area-fill"/>`;
      paths += `<path d="${line}" fill="none" stroke="${s.color}" stroke-width="${si === 0 ? 2.4 : 1.8}" ${s.dashed ? 'stroke-dasharray="5 5"' : ''} class="area-line" style="--len:${W * 2}"/>`;
    });
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;height:auto">${g}${paths}
      <line class="cross" y1="${T}" y2="${H - B}" x1="-10" x2="-10"/>${series.map((s, i) => `<circle class="dot" r="5" cx="-10" cy="-10" fill="var(--surface)" stroke="${s.color}" stroke-width="2.5" data-s="${i}"/>`).join('')}
      <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" class="hit"/></svg>`;
    const svg = host.querySelector('svg'), tip = tooltip(host), cross = svg.querySelector('.cross'), dots = svg.querySelectorAll('.dot');
    svg.querySelector('.hit').addEventListener('mousemove', (e) => {
      const rect = svg.getBoundingClientRect(); const px = ((e.clientX - rect.left) / rect.width) * W;
      const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - L) / (W - L - R)) * (labels.length - 1))));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      dots.forEach((d) => { const s = series[+d.dataset.s]; d.setAttribute('cx', x(i)); d.setAttribute('cy', y(s.values[i])); });
      tip.innerHTML = `<b>${esc((tipLabels || labels)[i])}</b>${series.map((s) => `<div><i style="background:${s.color}"></i>${esc(s.name)}<span>${esc(format(s.values[i]))}</span></div>`).join('')}`;
      tip.style.left = `${(x(i) / W) * rect.width}px`; tip.style.top = `${(Math.min(...series.map((s) => y(s.values[i]))) / H) * rect.height}px`;
      tip.classList.add('on'); host.classList.add('hovering');
    });
    svg.querySelector('.hit').addEventListener('mouseleave', () => { tip.classList.remove('on'); host.classList.remove('hovering'); cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); dots.forEach((d) => d.setAttribute('cx', -10)); });
  };

  /* --------------------------------- Bars --------------------------------- */
  App.barChart = (host, { data, height = 220, format = (v) => App.fmt.num(v), color = 'var(--accent)' }) => {
    host.classList.add('chart');
    const W = Math.max(280, host.clientWidth || 500), H = height, L = 8, R = 8, T = 22, B = 28;
    const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
    const bw = (W - L - R) / data.length, gap = Math.min(14, bw * 0.28);
    let out = '';
    data.forEach((d, i) => {
      const h = ((H - T - B) * d.value) / max, xx = L + i * bw + gap / 2, yy = H - B - h, w = bw - gap;
      out += `<g class="bar-g" data-i="${i}"><rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"/>
        <rect class="bar-bg" x="${xx}" y="${T}" width="${w}" height="${H - T - B}" rx="${Math.min(8, w / 2)}"/>
        <rect class="bar" x="${xx}" y="${yy}" width="${w}" height="${Math.max(h, 2)}" rx="${Math.min(8, w / 2)}" fill="${d.color || color}" style="--d:${i * 40}ms"/>
        <text class="bar-v" x="${xx + w / 2}" y="${yy - 7}" text-anchor="middle">${esc(format(d.value, true))}</text>
        <text class="axis" x="${xx + w / 2}" y="${H - 8}" text-anchor="middle">${esc(d.label)}</text></g>`;
    });
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;height:auto">${out}</svg>`;
  };

  /* --------------------------------- Donut --------------------------------- */
  App.donut = (host, { data, size = 176, thickness = 20, center, sub, format = (v) => App.fmt.num(v) }) => {
    const total = data.reduce((a, d) => a + d.value, 0) || 1;
    const r = (size - thickness) / 2, C = 2 * Math.PI * r;
    let off = 0;
    const arcs = data.map((d, i) => {
      const len = (d.value / total) * C; const gap = data.length > 1 && d.value ? Math.min(4, len * 0.3) : 0;
      const s = `<circle class="arc" data-i="${i}" r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${d.color}" stroke-width="${thickness}" stroke-linecap="butt"
        stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-off}" style="--C:${C}"/>`;
      off += len; return s;
    }).join('');
    host.innerHTML = `<div class="donut"><div class="donut-svg" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--line)" stroke-width="${thickness}"/>${arcs}</svg>
      <div class="donut-c"><b>${center ?? App.fmt.num(total)}</b><small>${esc(sub || 'total')}</small></div></div>
      <ul class="legend">${data.map((d, i) => `<li data-i="${i}"><i style="background:${d.color}"></i><span>${esc(d.label)}</span><b>${esc(format(d.value))}</b><small>${Math.round((d.value / total) * 100)}%</small></li>`).join('')}</ul></div>`;
    const c = host.querySelector('.donut-c');
    const hi = (i) => { host.querySelectorAll('.arc').forEach((a) => a.classList.toggle('dim', i != null && +a.dataset.i !== i)); host.querySelectorAll('.legend li').forEach((a) => a.classList.toggle('dim', i != null && +a.dataset.i !== i));
      c.innerHTML = i == null ? `<b>${center ?? App.fmt.num(total)}</b><small>${esc(sub || 'total')}</small>` : `<b>${esc(format(data[i].value))}</b><small>${esc(data[i].label)}</small>`; };
    host.querySelectorAll('.arc, .legend li').forEach((el) => { el.addEventListener('mouseenter', () => hi(+el.dataset.i)); el.addEventListener('mouseleave', () => hi(null)); });
  };

  /* ------------------------------- Sparkline ------------------------------- */
  App.spark = (values, color = 'var(--accent)', w = 110, h = 34) => {
    const max = Math.max(...values, 1), min = Math.min(...values, 0);
    const pts = values.map((v, i) => [(i * w) / Math.max(1, values.length - 1), h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
    const d = smooth(pts);
    const id = 's' + Math.random().toString(36).slice(2, 7);
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${w},${h} L0,${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
  };

  /* Radial gauge (occupancy) */
  App.gauge = (pct, color = 'var(--accent)', size = 120) => {
    const r = size / 2 - 10, C = Math.PI * r;
    return `<svg class="gauge" viewBox="0 0 ${size} ${size / 2 + 12}" width="${size}" height="${size / 2 + 12}">
      <path d="M10 ${size / 2} A ${r} ${r} 0 0 1 ${size - 10} ${size / 2}" fill="none" stroke="var(--line)" stroke-width="12" stroke-linecap="round"/>
      <path d="M10 ${size / 2} A ${r} ${r} 0 0 1 ${size - 10} ${size / 2}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * pct) / 100} ${C}" class="gauge-arc" style="--C:${C}"/></svg>`;
  };
})();
