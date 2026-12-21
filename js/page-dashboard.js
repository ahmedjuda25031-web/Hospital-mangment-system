/* =========================================================================
   AHMEDCARE · Dashboard
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  function monthKeys(n) {
    const out = []; const d = new Date(); d.setDate(1);
    for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push({ key: `${x.getFullYear()}-${fmt.pad(x.getMonth() + 1)}`, label: x.toLocaleDateString('en', { month: 'short' }), full: x.toLocaleDateString('en', { month: 'long', year: 'numeric' }) }); }
    return out;
  }

  /* one floating tooltip for beds and rooms (dashboard ward board, facility map) */
  let bedTip = null;
  App.hideBedTip = () => bedTip && bedTip.classList.remove('on');
  App.bedTips = (host, sel) => {
    if (!bedTip || !document.body.contains(bedTip)) { bedTip = document.createElement('div'); bedTip.className = 'bed-tip'; bedTip.setAttribute('aria-hidden', 'true'); document.body.appendChild(bedTip); }
    const show = (el) => { const r = el.getBoundingClientRect(); bedTip.innerHTML = `<b>${el.dataset.tip}</b><small>${el.dataset.sub}</small>`; bedTip.style.left = `${r.left + r.width / 2}px`; bedTip.style.top = `${r.top}px`; bedTip.classList.add('on'); };
    host.addEventListener('pointerover', (e) => { const b = e.target.closest(sel); b && b.dataset.tip ? show(b) : App.hideBedTip(); });
    host.addEventListener('pointerleave', App.hideBedTip);
    host.addEventListener('focusin', (e) => { const b = e.target.closest(sel); if (b && b.dataset.tip) show(b); });
    host.addEventListener('focusout', App.hideBedTip);
    window.addEventListener('hashchange', App.hideBedTip, { once: true });
    window.addEventListener('scroll', App.hideBedTip, { once: true, passive: true });
  };
  App.stayDay = (a) => Math.max(1, Math.ceil((Date.now() - new Date(String(a.admission_date).replace(' ', 'T'))) / 864e5));

  /* Rendered in Blender (isometric, orthographic): the campus, plus the ambulance on its own layer.
     Positions are percentages of the image, projected from the Blender scene by the render script. */
  const CAMPUS = {"w": 1100, "h": 855, "tower": [49.62, 40.966], "entrance": [34.603, 50.141], "amb": {"l": 17.688, "t": 55.225, "w": 16.188, "dx": -22.05, "dy": -16.373, "lr": [24.985, 62.082], "lb": [25.974, 61.348]}};
  App.campus = ({ admitted, beds, ROOMS }) => {
    const er = ROOMS.filter((r) => bedType(r.room_type) === 'Emergency Bay'); const erIds = new Set(er.map((r) => +r.room_id));
    const erUsed = admitted.filter((a) => erIds.has(+a.room_id)).length;
    const a = CAMPUS.amb, pin = (k, cls, label, sub, href) => `<a class="cpin ${cls}" href="${href}" style="left:${CAMPUS[k][0]}%;top:${CAMPUS[k][1]}%"><i></i><span><b>${label}</b><small>${sub}</small></span></a>`;
    return `<div class="hero-campus" id="campus" style="--ax:${a.dx}%;--ay:${a.dy}%">
      <img class="campus-img" src="img/campus.webp" width="${CAMPUS.w}" height="${CAMPUS.h}" alt="3D model of the AhmedCare hospital campus: inpatient tower with a rooftop helipad, emergency wing and ambulance">
      <div class="amb-layer" aria-hidden="true"><img src="img/ambulance.webp" style="left:${a.l}%;top:${a.t}%;width:${a.w}%" alt=""><i class="siren r" style="left:${a.lr[0]}%;top:${a.lr[1]}%"></i><i class="siren b" style="left:${a.lb[0]}%;top:${a.lb[1]}%"></i></div>
      ${pin('tower', 'p-tower', `${admitted.length} of ${beds.length} beds`, 'Inpatient tower', '#/facility')}
      ${pin('entrance', 'p-er', `${erUsed} of ${er.length} ER bays`, 'Emergency entrance', '#/facility')}
    </div>`;
  };

  App.pages.dashboard = {
    render() {
      App.setCrumbs([{ label: 'Overview' }, { label: 'Dashboard' }]);
      const now = new Date(); const today = fmt.iso(now);
      const P = Store.all('patient'), A = Store.all('appointment'), ADM = Store.all('admission'), INV = Store.all('invoice'), ROOMS = Store.all('room');
      const months = monthKeys(12);
      const regByMonth = months.map((m) => P.filter((p) => String(p.registration_date).startsWith(m.key)).length);
      const newThisMonth = regByMonth[11];
      const todayA = A.filter((a) => a.appointment_date === today).sort((a, b) => a.appointment_time.localeCompare(b.appointment_time));
      const todayDone = todayA.filter((a) => a.status !== 'Scheduled').length;
      const beds = ROOMS.filter((r) => bedType(r.room_type));
      const admitted = ADM.filter((a) => a.status === 'Admitted');
      const occ = beds.length ? Math.round((admitted.length / beds.length) * 100) : 0;
      const paidBy = months.map((m) => INV.filter((i) => i.status === 'Paid' && String(i.payment_date || i.invoice_date).startsWith(m.key)).reduce((a, i) => a + +i.total_amount, 0));
      const billedBy = months.map((m) => INV.filter((i) => i.status !== 'Cancelled' && String(i.invoice_date).startsWith(m.key)).reduce((a, i) => a + +i.total_amount, 0));
      const rev = paidBy[11], revPrev = paidBy[10];
      const delta = revPrev ? Math.round(((rev - revPrev) / revPrev) * 100) : 0;
      const hour = now.getHours();
      const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
      const left = todayA.filter((a) => a.status === 'Scheduled').length;
      const overdue = INV.filter((i) => i.status === 'Overdue');

      return `
      <section class="hero has-campus">
        <div class="hero-bg" aria-hidden="true"><svg viewBox="0 0 1200 200" preserveAspectRatio="none"><path class="ecg" d="M0 120 H360 l18 -10 l14 10 H470 l12 -70 l16 120 l14 -80 l10 30 H640 l16 -14 l16 14 H1200"/></svg></div>
        <div class="hero-main"><div class="hero-txt">
          <div class="eyebrow light">${icon('heart', 15)} ${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <h1>${greet}, <em>Front Desk</em></h1>
          <p>${left ? `<b>${left}</b> appointment${left > 1 ? 's' : ''} still to come today` : 'No more appointments today'}, <b>${admitted.length}</b> patients in beds and <b>${overdue.length}</b> overdue invoice${overdue.length === 1 ? '' : 's'} to follow up.</p>
        </div>
        <div class="hero-acts">
          <button class="btn glass" data-new="patient">${icon('user', 16)} Register patient</button>
          <button class="btn glass" data-new="appointment">${icon('calendar', 16)} Book appointment</button>
          <button class="btn light" data-new="admission">${icon('bed', 16)} Admit patient</button>
        </div></div>
        ${App.campus({ admitted, beds, ROOMS })}
      </section>

      <section class="kpis">
        <a class="kpi" href="#/t/patient" style="--d:0ms">
          <div class="kpi-top"><span class="kpi-ic tone-accent">${icon('users', 19)}</span><span class="trend up">+${newThisMonth} this month</span></div>
          <b data-count="${P.length}" data-fmt="n">0</b><small>Registered patients</small>
          <div class="kpi-spark">${App.spark(regByMonth, css('--accent'))}</div>
        </a>
        <a class="kpi" href="#/calendar" style="--d:60ms">
          <div class="kpi-top"><span class="kpi-ic tone-sky">${icon('calendar', 19)}</span><span class="trend">${todayDone}/${todayA.length} seen</span></div>
          <b data-count="${todayA.length}" data-fmt="n">0</b><small>Appointments today</small>
          <div class="progress"><i style="--w:${todayA.length ? (todayDone / todayA.length) * 100 : 0}%"></i></div>
        </a>
        <a class="kpi" href="#/facility" style="--d:120ms">
          <div class="kpi-top"><span class="kpi-ic tone-coral">${icon('bed', 19)}</span><span class="trend ${occ > 85 ? 'down' : ''}">${occ > 85 ? 'Near capacity' : 'Beds available'}</span></div>
          <b data-count="${admitted.length}" data-fmt="n">0</b><small>Inpatients right now</small>
          <div class="kpi-gauge">${App.gauge(occ, occ > 85 ? css('--coral') : css('--amber'), 92)}<em data-count="${occ}" data-fmt="pct">0%</em></div>
        </a>
        <a class="kpi" href="#/t/invoice" style="--d:180ms">
          <div class="kpi-top"><span class="kpi-ic tone-violet">${icon('wallet', 19)}</span><span class="trend ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs last month</span></div>
          <b data-count="${rev}" data-fmt="money">0</b><small>Collected in ${months[11].full}</small>
          <div class="kpi-spark">${App.spark(paidBy, css('--violet'))}</div>
        </a>
      </section>

      <section class="grid g-2-1">
        <div class="card">
          <header class="card-h"><div><h3>Revenue</h3><p>Billed vs. collected, last 12 months</p></div><div class="legend-inline"><span><i style="background:var(--accent)"></i>Collected</span><span><i class="dash" style="border-color:var(--violet)"></i>Billed</span></div></header>
          <div id="revChart"></div>
          <footer class="card-f"><div><small>12-month collected</small><b>${fmt.money(paidBy.reduce((a, b) => a + b, 0), true)}</b></div><div><small>Outstanding</small><b class="t-coral">${fmt.money(INV.filter((i) => ['Pending', 'Overdue'].includes(i.status)).reduce((a, i) => a + +i.total_amount, 0), true)}</b></div><div><small>Collection rate</small><b>${Math.round((paidBy.reduce((a, b) => a + b, 0) / Math.max(1, billedBy.reduce((a, b) => a + b, 0))) * 100)}%</b></div></footer>
        </div>
        <div class="card">
          <header class="card-h"><div><h3>Appointments</h3><p>By status, all time</p></div><a href="#/t/appointment" class="icon-btn sm" title="Open appointments">${icon('arrow', 16)}</a></header>
          <div id="apptDonut" class="center-pad"></div>
        </div>
      </section>

      <section class="grid g-3">
        <div class="card">
          <header class="card-h"><div><h3>Today's schedule</h3><p>${todayA.length} appointment${todayA.length === 1 ? '' : 's'} · ${now.toLocaleDateString('en-GB', { weekday: 'long' })}</p></div><a href="#/calendar" class="icon-btn sm" title="Calendar">${icon('arrow', 16)}</a></header>
          <div class="schedule">${todayA.length ? todayA.slice(0, 7).map((a) => {
            const isNow = a.status === 'Scheduled' && a.appointment_time.slice(0, 2) == fmt.pad(hour);
            return `<button class="sched ${a.status !== 'Scheduled' ? 'past' : ''} ${isNow ? 'now' : ''}" data-open="appointment:${a.appointment_id}"><span class="sched-t">${fmt.time(a.appointment_time)}</span><span class="sched-line"><i class="tone-${SCHEMA.appointment.fields[5].tones[a.status]}"></i></span>
              <span class="sched-b">${App.avatar(Store.label('patient', a.patient_id), 30, 'xs')}<span><b>${esc(Store.label('patient', a.patient_id))}</b><small>${esc(a.reason)} · ${esc(Store.label('employee', a.employee_id))}</small></span></span></button>`;
          }).join('') + (todayA.length > 7 ? `<a class="more-link" href="#/calendar">+${todayA.length - 7} more today</a>` : '') : `<div class="empty sm"><div class="empty-ic">${icon('calendar', 22)}</div><b>Clear schedule</b><small>No appointments booked for today</small></div>`}</div>
        </div>
        <div class="card">
          <header class="card-h"><div><h3>Bed occupancy</h3><p>${admitted.length} of ${beds.length} beds in use</p></div><a href="#/facility" class="icon-btn sm" title="Facility map">${icon('arrow', 16)}</a></header>
          <div class="ward" id="ward">${(() => {
            const byRoom = {}; admitted.forEach((x) => (byRoom[+x.room_id] = x));
            const lc = App.lastChange; const fresh = lc && lc.t === 'admission' && Date.now() - lc.at < 4000 ? Store.get('admission', lc.id) : null;
            let k = 0;
            return BED_TYPES.map((t) => {
              const bb = beds.filter((r) => bedType(r.room_type) === t).sort((x, y) => x.room_number - y.room_number); if (!bb.length) return '';
              const used = bb.filter((r) => byRoom[+r.room_id]).length; const p = Math.round((used / bb.length) * 100);
              return `<div class="ward-row ${p >= 85 ? 'tight' : ''}"><div class="ward-h"><b>${t}</b><span>${used}<i>/${bb.length}</i>${p >= 85 ? '<em>Near capacity</em>' : ''}</span></div><div class="beds">${bb.map((r) => {
                const a = byRoom[+r.room_id];
                const just = fresh && a && +fresh.admission_id === +a.admission_id;
                return a
                  ? `<button class="bed in ${just ? 'just' : ''}" style="--i:${k++}" data-adm="${a.admission_id}" aria-label="Room ${r.room_number}, ${esc(Store.label('patient', a.patient_id))}" data-tip="${esc(Store.label('patient', a.patient_id))}" data-sub="Room ${r.room_number} · day ${App.stayDay(a)}"><i></i></button>`
                  : `<button class="bed" style="--i:${k++}" data-room="${r.room_id}" aria-label="Room ${r.room_number}, free bed" data-tip="Free bed" data-sub="Room ${r.room_number} · click to admit"><i></i></button>`;
              }).join('')}</div></div>`;
            }).join('');
          })()}
          <div class="ward-key"><span><i class="bed in"></i>Occupied</span><span><i class="bed"></i>Free</span><span class="grow"></span><span>${occ}% of beds in use</span></div></div>
        </div>
        <div class="card">
          <header class="card-h"><div><h3>Department load</h3><p>Appointments, last 30 days</p></div></header>
          <div class="hbar-list" id="deptLoad"></div>
        </div>
      </section>

      <section class="grid g-1-2">
        <div class="card">
          <header class="card-h"><div><h3>Patient mix</h3><p>Blood type distribution</p></div></header>
          <div class="blood-grid">${['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((bt) => { const n = P.filter((p) => p.blood_type === bt).length; return `<a class="blood-cell" href="#/t/patient?blood_type=${encodeURIComponent(bt)}" style="--a:${Math.max(0.08, n / Math.max(1, P.length) * 2.6)}"><span>${bt}</span><b>${n}</b></a>`; }).join('')}</div>
          <div class="gender-bar"><div style="--w:${(P.filter((p) => p.gender === 'Female').length / Math.max(1, P.length)) * 100}%"></div></div>
          <div class="gender-l"><span><i class="tone-violet"></i>Female ${P.filter((p) => p.gender === 'Female').length}</span><span><i class="tone-sky"></i>Male ${P.filter((p) => p.gender === 'Male').length}</span></div>
        </div>
        <div class="card">
          <header class="card-h"><div><h3>Busiest hours</h3><p>When patients visit — appointments by weekday and hour</p></div></header>
          <div id="heat"></div>
        </div>
      </section>

      <section class="grid g-2">
        <div class="card">
          <header class="card-h"><div><h3>Recent activity</h3><p>Latest events across the hospital</p></div></header>
          <div class="feed" id="feed"></div>
        </div>
        <div class="card">
          <header class="card-h"><div><h3>Top prescribed medicines</h3><p>By number of prescription lines</p></div><a href="#/t/medicine" class="icon-btn sm">${icon('arrow', 16)}</a></header>
          <div class="hbar-list" id="topMeds"></div>
        </div>
      </section>`;
    },

    mount(root) {
      const campus = root.querySelector('#campus');
      if (campus && matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const hero = campus.closest('.hero');
        hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5; campus.style.setProperty('--tx', `${(px * 8).toFixed(2)}deg`); campus.style.setProperty('--ty', `${(-py * 6).toFixed(2)}deg`); });
        hero.addEventListener('pointerleave', () => { campus.style.setProperty('--tx', '0deg'); campus.style.setProperty('--ty', '0deg'); });
      }
      const ward = root.querySelector('#ward');
      if (ward) {
        App.bedTips(ward, '.bed');
        ward.addEventListener('click', (e) => { const b = e.target.closest('.bed'); if (!b) return; App.hideBedTip(); if (b.dataset.adm) App.openDetail('admission', +b.dataset.adm); else App.create('admission', { room_id: +b.dataset.room }); });
      }
      const months = monthKeys(12);
      const INV = Store.all('invoice'), A = Store.all('appointment');
      const paid = months.map((m) => INV.filter((i) => i.status === 'Paid' && String(i.payment_date || i.invoice_date).startsWith(m.key)).reduce((a, i) => a + +i.total_amount, 0));
      const billed = months.map((m) => INV.filter((i) => i.status !== 'Cancelled' && String(i.invoice_date).startsWith(m.key)).reduce((a, i) => a + +i.total_amount, 0));
      App.areaChart(root.querySelector('#revChart'), { labels: months.map((m) => m.label), tipLabels: months.map((m) => m.full), height: 270,
        series: [{ name: 'Collected', values: paid, color: css('--accent') }, { name: 'Billed', values: billed, color: css('--violet'), dashed: true, fill: false }],
        format: (v, axis) => (axis ? fmt.compact(v) : fmt.money(v)) });

      const st = ['Completed', 'Scheduled', 'Cancelled', 'No-show'];
      const tone = { Completed: '--accent', Scheduled: '--sky', Cancelled: '--coral', 'No-show': '--amber' };
      App.donut(root.querySelector('#apptDonut'), { data: st.map((s) => ({ label: s, value: A.filter((a) => a.status === s).length, color: css(tone[s]) })), sub: 'appointments' });

      /* department load */
      const since = fmt.iso(new Date(Date.now() - 30 * 864e5)), today = fmt.iso(new Date());
      const recent = A.filter((a) => a.appointment_date >= since && a.appointment_date <= today);
      const load = Store.all('department').map((d) => ({ d, n: recent.filter((a) => +Store.get('employee', a.employee_id)?.department_id === +d.department_id).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 7);
      const maxL = Math.max(1, ...load.map((x) => x.n));
      root.querySelector('#deptLoad').innerHTML = load.map((x, i) => `<button class="hbar" data-open="department:${x.d.department_id}" style="--d:${i * 50}ms"><span class="hbar-l">${esc(x.d.department_name)}</span><span class="hbar-track"><i style="--w:${(x.n / maxL) * 100}%"></i></span><b>${x.n}</b></button>`).join('') || '<div class="empty sm"><small>No recent appointments</small></div>';

      /* top meds */
      const counts = {}; Store.all('prescriptionitem').forEach((it) => (counts[it.medicine_id] = (counts[it.medicine_id] || 0) + 1));
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 7); const maxM = Math.max(1, ...top.map((t) => t[1]));
      root.querySelector('#topMeds').innerHTML = top.map(([id, n], i) => `<button class="hbar violet" data-open="medicine:${id}" style="--d:${i * 50}ms"><span class="hbar-l">${icon('pill', 14)} ${esc(Store.label('medicine', id))}</span><span class="hbar-track"><i style="--w:${(n / maxM) * 100}%"></i></span><b>${n}</b></button>`).join('');

      /* heatmap */
      const days = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'], hours = [8, 9, 10, 11, 12, 13, 14, 15, 16];
      const grid = {}; A.forEach((a) => { const d = fmt.parse(a.appointment_date).getDay(); const h = +a.appointment_time.slice(0, 2); const k = `${(d + 1) % 7}-${h}`; grid[k] = (grid[k] || 0) + 1; });
      const maxH = Math.max(1, ...Object.values(grid));
      root.querySelector('#heat').innerHTML = `<div class="heat"><span></span>${hours.map((h) => `<span class="heat-x">${h > 12 ? h - 12 : h}${h >= 12 ? 'p' : 'a'}</span>`).join('')}
        ${days.map((d, di) => `<span class="heat-y">${d}</span>${hours.map((h) => { const v = grid[`${di}-${h}`] || 0; return `<span class="heat-c" style="--a:${v ? 0.12 + (v / maxH) * 0.88 : 0}" title="${d} ${h}:00 — ${v} appointments"><em>${v || ''}</em></span>`; }).join('')}`).join('')}</div>
        <div class="heat-scale"><small>Fewer</small>${[0.12, 0.34, 0.56, 0.78, 1].map((a) => `<span style="--a:${a}"></span>`).join('')}<small>More</small></div>`;

      /* activity feed */
      const ev = [];
      Store.all('admission').slice(-8).forEach((a) => { ev.push({ t: a.admission_date, ic: 'bed', tone: 'coral', html: `<b>${esc(Store.label('patient', a.patient_id))}</b> admitted to ${esc(Store.label('room', a.room_id))}`, open: `admission:${a.admission_id}` }); if (a.discharge_date) ev.push({ t: a.discharge_date, ic: 'logout', tone: 'accent', html: `<b>${esc(Store.label('patient', a.patient_id))}</b> discharged`, open: `admission:${a.admission_id}` }); });
      INV.filter((i) => i.payment_date).slice(-8).forEach((i) => ev.push({ t: i.payment_date, ic: 'wallet', tone: 'violet', html: `Payment of <b>${fmt.money(i.total_amount)}</b> received from ${esc(Store.label('patient', i.patient_id))}`, open: `invoice:${i.invoice_id}` }));
      Store.all('medicalrecord').slice(-6).forEach((r) => ev.push({ t: r.record_date + ' 12:00', ic: 'clipboard', tone: 'sky', html: `${esc(Store.label('employee', r.employee_id))} recorded <b>${esc(r.diagnosis)}</b>`, open: `medicalrecord:${r.record_id}` }));
      Store.all('patient').slice(-5).forEach((p) => ev.push({ t: p.registration_date, ic: 'user', tone: 'amber', html: `New patient <b>${esc(p.full_name)}</b> registered`, open: `patient:${p.patient_id}` }));
      const nowS = fmt.isoDT(new Date());
      ev.filter((e) => e.t <= nowS).sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 8);
      root.querySelector('#feed').innerHTML = ev.filter((e) => e.t <= nowS).sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 8)
        .map((e, i) => `<button class="feed-it" data-open="${e.open}" style="--d:${i * 40}ms"><span class="feed-ic tone-${e.tone}">${icon(e.ic, 15)}</span><span class="feed-t">${e.html}</span><small>${fmt.rel(e.t)}</small></button>`).join('');

      root.addEventListener('click', (e) => {
        const n = e.target.closest('[data-new]'); if (n) return App.create(n.dataset.new);
        const o = e.target.closest('[data-open]'); if (!o) return;
        const [t, id] = o.dataset.open.split(':');
        if (t === 'patient') location.hash = `#/patient/${id}`; else App.openDetail(t, +id);
      });
    },
  };
})();
