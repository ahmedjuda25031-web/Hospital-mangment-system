/* =========================================================================
   AHMEDCARE · Calendar, Facility map, Schema (ER) explorer, Settings
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  /* ================================ CALENDAR ================================ */
  const CAL = { start: null, doctor: '', dept: '' };
  const weekStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const back = (x.getDay() + 1) % 7; x.setDate(x.getDate() - back); return x; }; // Saturday-first week
  const H0 = 8, H1 = 18, ROW = 84;

  App.pages.calendar = {
    render() {
      App.setCrumbs([{ label: 'Overview' }, { label: 'Calendar' }]);
      if (!CAL.start) CAL.start = weekStart(new Date());
      const days = [...Array(7)].map((_, i) => { const d = new Date(CAL.start); d.setDate(d.getDate() + i); return d; });
      const end = days[6];
      const docs = Store.all('employee').filter((e) => isDoctor(e.job_title));
      const depts = Store.all('department').filter((d) => docs.some((e) => +e.department_id === +d.department_id));
      const range = `${days[0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      return `
        <div class="page-head">
          <div><div class="eyebrow">${icon('calendar', 15)} Appointments</div><h1>Calendar</h1><p class="muted">${range}</p></div>
          <div class="head-actions">
            <div class="btn-group"><button class="icon-btn" id="prevW" title="Previous week">${icon('left')}</button><button class="btn ghost sm" id="todayW">Today</button><button class="icon-btn" id="nextW" title="Next week">${icon('right')}</button></div>
            <button class="btn primary" id="newAppt">${icon('plus', 16)} Book appointment</button>
          </div>
        </div>
        <div class="cal-filters">
          <div class="select-wrap"><select class="input" id="calDept"><option value="">All departments</option>${depts.map((d) => `<option value="${d.department_id}" ${+CAL.dept === d.department_id ? 'selected' : ''}>${esc(d.department_name)}</option>`).join('')}</select>${icon('down', 15)}</div>
          <div class="select-wrap"><select class="input" id="calDoc"><option value="">All doctors</option>${docs.filter((d) => !CAL.dept || +d.department_id === +CAL.dept).map((d) => `<option value="${d.employee_id}" ${+CAL.doctor === d.employee_id ? 'selected' : ''}>${esc(Store.label('employee', d.employee_id))}</option>`).join('')}</select>${icon('down', 15)}</div>
          <span class="grow"></span>
          <div class="legend-inline">${['Scheduled', 'Completed', 'Cancelled', 'No-show'].map((s) => `<span><i class="tone-${SCHEMA.appointment.fields[5].tones[s]}"></i>${s}</span>`).join('')}</div>
        </div>
        <section class="card cal-card"><div class="cal" id="cal"></div></section>`;
    },
    mount(root) {
      const days = [...Array(7)].map((_, i) => { const d = new Date(CAL.start); d.setDate(d.getDate() + i); return d; });
      const today = fmt.iso(new Date());
      let A = Store.all('appointment').filter((a) => a.appointment_date >= fmt.iso(days[0]) && a.appointment_date <= fmt.iso(days[6]));
      if (CAL.doctor) A = A.filter((a) => +a.employee_id === +CAL.doctor);
      else if (CAL.dept) A = A.filter((a) => +Store.get('employee', a.employee_id)?.department_id === +CAL.dept);
      const hours = []; for (let h = H0; h < H1; h++) hours.push(h);
      const col = (d) => {
        const ds = fmt.iso(d); const list = A.filter((a) => a.appointment_date === ds);
        const slots = {}; list.forEach((a) => (slots[a.appointment_time] = slots[a.appointment_time] || []).push(a));
        const evs = Object.values(slots).flatMap((group) => group.map((a, i) => {
          const [h, m] = a.appointment_time.split(':').map(Number); const top = (h - H0 + m / 60) * ROW; const w = 100 / group.length;
          const t = SCHEMA.appointment.fields[5].tones[a.status];
          return `<button class="cal-ev tone-${t} ${a.status === 'Cancelled' ? 'strike' : ''}" style="top:${top + 2}px;height:${ROW / 2 - 4}px;left:calc(${i * w}% + 3px);width:calc(${w}% - 6px)" data-open="${a.appointment_id}" title="${esc(Store.label('patient', a.patient_id))} — ${esc(a.reason)}">
            <b>${esc(Store.label('patient', a.patient_id).split(' ')[0])}</b><small>${fmt.time(a.appointment_time)}${group.length < 3 ? ' · ' + esc(Store.label('employee', a.employee_id).replace('Dr. ', 'Dr ').split(' ').slice(0, 2).join(' ')) : ''}</small></button>`;
        })).join('');
        let nowLine = '';
        if (ds === today) { const n = new Date(); const hh = n.getHours() + n.getMinutes() / 60; if (hh >= H0 && hh <= H1) nowLine = `<div class="now-line" style="top:${(hh - H0) * ROW}px"><i></i></div>`; }
        return `<div class="cal-col ${ds === today ? 'today' : ''} ${d.getDay() === 5 ? 'weekend' : ''}" data-date="${ds}">${hours.map((h) => `<div class="cal-slot" data-h="${h}" style="height:${ROW}px"><span class="slot-half" data-m="0"></span><span class="slot-half" data-m="30"></span></div>`).join('')}${evs}${nowLine}</div>`;
      };
      root.querySelector('#cal').innerHTML = `
        <div class="cal-head"><span></span>${days.map((d) => { const ds = fmt.iso(d); const n = A.filter((a) => a.appointment_date === ds).length; return `<div class="cal-dh ${ds === today ? 'today' : ''}"><small>${d.toLocaleDateString('en', { weekday: 'short' })}</small><b>${d.getDate()}</b><em>${n ? n + ' appt' + (n > 1 ? 's' : '') : ''}</em></div>`; }).join('')}</div>
        <div class="cal-body"><div class="cal-times">${hours.map((h) => `<span style="height:${ROW}px">${h > 12 ? h - 12 : h} ${h >= 12 ? 'PM' : 'AM'}</span>`).join('')}</div>${days.map(col).join('')}</div>`;
      const body = root.querySelector('.cal-body');
      const nowL = root.querySelector('.now-line'); body.scrollTop = nowL ? Math.max(0, nowL.offsetTop - 120) : 0;

      const shift = (n) => { CAL.start = new Date(CAL.start); CAL.start.setDate(CAL.start.getDate() + n); App.rerender(); };
      root.querySelector('#prevW').onclick = () => shift(-7);
      root.querySelector('#nextW').onclick = () => shift(7);
      root.querySelector('#todayW').onclick = () => { CAL.start = weekStart(new Date()); App.rerender(); };
      root.querySelector('#calDoc').onchange = (e) => { CAL.doctor = e.target.value; App.rerender(); };
      root.querySelector('#calDept').onchange = (e) => { CAL.dept = e.target.value; CAL.doctor = ''; App.rerender(); };
      root.querySelector('#newAppt').onclick = () => App.create('appointment', CAL.doctor ? { employee_id: +CAL.doctor } : {});
      root.querySelector('#cal').addEventListener('click', (e) => {
        const ev = e.target.closest('[data-open]'); if (ev) return App.openDetail('appointment', +ev.dataset.open);
        const half = e.target.closest('.slot-half'); if (!half) return;
        const date = half.closest('.cal-col').dataset.date, h = half.parentElement.dataset.h;
        App.create('appointment', Object.assign({ appointment_date: date, appointment_time: `${fmt.pad(h)}:${fmt.pad(half.dataset.m)}` }, CAL.doctor ? { employee_id: +CAL.doctor } : {}));
      });
    },
  };

  /* ============================== FACILITY MAP ============================== */
  let FAC_B = null;
  let FAC_VIEW = (() => { try { return localStorage.getItem('ahmedcare.facview') || '3d'; } catch (e) { return '3d'; } })();
  const FAC_CAM = { rx: 54, rz: -34 };

  /* A real 3D model of the selected building: one slab per floor, one block per room.
     Built only from CSS 3D transforms, so every room stays a clickable, focusable button. */
  function building3d(b, floors, rooms, occByRoom, ABBR) {
    const asc = floors.slice().sort((x, y) => x.floor_number - y.floor_number);
    const byFloor = asc.map((f) => rooms.filter((x) => +x.floor_id === +f.floor_id).sort((x, y) => x.room_number - y.room_number));
    const most = Math.max(1, ...byFloor.map((r) => r.length));
    const cols = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(most * 2)))); const rowsN = Math.max(1, ...byFloor.map((r) => Math.ceil(r.length / cols)));
    const CELL = 46, LBL = 46, PAD = 14, GAP = 68;
    const W = LBL + cols * CELL + PAD, D = rowsN * CELL + PAD * 2;
    const lc = App.lastChange; const fresh = lc && lc.t === 'admission' && Date.now() - lc.at < 4000 ? Store.get('admission', lc.id) : null;
    const slab = '<i class="sd sf"></i><i class="sd sb"></i><i class="sd sr"></i><i class="sd sl"></i>';
    const box = '<i class="rf"></i><i class="rb"></i><i class="rr"></i><i class="rl"></i>';
    const fl = asc.map((f, k) => {
      const rs = byFloor[k];
      const cells = rs.map((x, i) => {
        const occ = occByRoom.get(+x.room_id); const bed = bedType(x.room_type);
        const pn = occ ? Store.label('patient', occ.patient_id) : '';
        const just = fresh && occ && +fresh.admission_id === +occ.admission_id;
        const tip = occ ? `data-tip="${esc(pn)}" data-sub="Room ${x.room_number} · ${x.room_type} · day ${App.stayDay(occ)}"` : bed ? `data-tip="Free ${x.room_type.toLowerCase()} bed" data-sub="Room ${x.room_number} · click to admit"` : `data-tip="${esc(x.room_type)}" data-sub="Room ${x.room_number}"`;
        return `<button class="r3 ${occ ? 'occ' : bed ? 'free' : 'na'} ${just ? 'just' : ''}" style="left:${LBL + (i % cols) * CELL}px;top:${PAD + Math.floor(i / cols) * CELL}px" data-room="${x.room_id}" ${tip} aria-label="Floor ${f.floor_number}, room ${x.room_number}, ${x.room_type}${occ ? ', ' + esc(pn) : bed ? ', free bed' : ''}"><i class="rt"><em>${x.room_number}</em><small>${App.roomAbbr(x.room_type) || ''}</small></i>${box}</button>`;
      }).join('');
      return `<div class="f3" data-k="${k}" style="--z:${k * GAP}px;--k:${k};width:${W}px;height:${D}px;left:${-W / 2}px;top:${-D / 2}px">${slab}<span class="f3-no">F${f.floor_number}</span>${cells}</div>`;
    }).join('');
    const roof = `<div class="f3 roof" data-k="${asc.length}" style="--z:${asc.length * GAP}px;--k:${asc.length};width:${W}px;height:${D}px;left:${-W / 2}px;top:${-D / 2}px">${slab}<span class="heli"><b>H</b></span></div>`;
    const ground = `<div class="ground3" style="width:${W + 120}px;height:${D + 120}px;left:${-(W + 120) / 2}px;top:${-(D + 120) / 2}px"></div>`;
    const list = asc.slice().reverse().map((f) => {
      const k = asc.indexOf(f); const rs = byFloor[k]; const bb = rs.filter((x) => bedType(x.room_type)); const u = bb.filter((x) => occByRoom.has(+x.room_id)).length;
      return `<button class="f3-item" data-fl="${k}"><b>F${f.floor_number}</b><span><span class="f3-n">${esc(f.floor_name || 'Floor ' + f.floor_number)}</span><small>${bb.length ? `${u} of ${bb.length} beds in use` : `${rs.length} rooms, no beds`}</small></span>${bb.length ? `<i class="f3-bar"><i style="width:${Math.round((u / bb.length) * 100)}%"></i></i>` : ''}</button>`;
    }).join('');
    const sceneH = Math.round(200 + (asc.length + 1) * GAP * 0.8 + D * 0.55);
    return `<div class="b3-wrap">
      <div class="scene3d" id="scene3d" tabindex="0" style="--sh:${sceneH}px" aria-label="3D model of ${esc(b.building_name)}. Drag or use the arrow keys to turn it.">
        <div class="b3" id="b3" style="--rx:${FAC_CAM.rx}deg;--rz:${FAC_CAM.rz}deg">${ground}${fl}${roof}</div>
        <p class="scene-hint">Drag to turn the building. Choose a floor to lift the floors above it.</p>
      </div>
      <div class="f3-list" id="f3list">${list}</div>
    </div>`;
  }
  function mount3d(root, scene) {
    const b3 = scene.querySelector('#b3'); const list = root.querySelector('#f3list');
    const floors = [...b3.querySelectorAll('.f3')]; let pinned = -1;
    App.bedTips(scene, '.r3');
    const apply = () => { b3.style.setProperty('--rx', `${FAC_CAM.rx}deg`); b3.style.setProperty('--rz', `${FAC_CAM.rz}deg`); };
    const open = (k) => {
      floors.forEach((f) => { const i = +f.dataset.k; f.classList.toggle('up', k >= 0 && i > k); f.classList.toggle('on', i === k); });
      list.querySelectorAll('.f3-item').forEach((x) => { x.classList.toggle('on', +x.dataset.fl === k); x.setAttribute('aria-pressed', String(+x.dataset.fl === pinned)); });
    };
    list.addEventListener('pointerover', (e) => { const it = e.target.closest('.f3-item'); if (it) open(+it.dataset.fl); });
    list.addEventListener('pointerleave', () => open(pinned));
    list.addEventListener('focusin', (e) => { const it = e.target.closest('.f3-item'); if (it) open(+it.dataset.fl); });
    list.addEventListener('focusout', () => open(pinned));
    list.addEventListener('click', (e) => { const it = e.target.closest('.f3-item'); if (!it) return; const k = +it.dataset.fl; pinned = pinned === k ? -1 : k; open(pinned); });
    /* drag (mouse or touch) to turn the building */
    let drag = null, moved = false; const ac = new AbortController(); const live = () => { if (document.body.contains(scene)) return true; ac.abort(); return false; };
    scene.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, rx: FAC_CAM.rx, rz: FAC_CAM.rz }; moved = false; });
    window.addEventListener('pointermove', (e) => {
      if (!live() || !drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) { moved = true; b3.classList.add('dragging'); App.hideBedTip(); }
      FAC_CAM.rz = drag.rz + dx * 0.4; FAC_CAM.rx = Math.min(74, Math.max(28, drag.rx - dy * 0.3)); apply();
    }, { signal: ac.signal });
    window.addEventListener('pointerup', () => { if (!live() || !drag) return; drag = null; b3.classList.remove('dragging'); }, { signal: ac.signal });
    scene.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    scene.addEventListener('dblclick', (e) => { if (e.target.closest('.r3')) return; FAC_CAM.rx = 54; FAC_CAM.rz = -34; apply(); });
    scene.addEventListener('keydown', (e) => {
      if (e.target !== scene) return;
      const k = { ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [-6, 0], ArrowDown: [6, 0] }[e.key];
      if (k) { e.preventDefault(); FAC_CAM.rx = Math.min(74, Math.max(28, FAC_CAM.rx + k[0])); FAC_CAM.rz += k[1]; apply(); }
      if (e.key === 'Home') { FAC_CAM.rx = 54; FAC_CAM.rz = -34; apply(); }
    });
  }

  /* short code for a room type: bed categories get a fixed code, anything else its initials (Operating Room 1 -> OR1) */
  App.roomAbbr = (t) => {
    const C = { Ward: 'WRD', Private: 'PVT', ICU: 'ICU', Recovery: 'REC', 'Emergency Bay': 'ER', 'Operating Theatre': 'OR', Consultation: 'CON', Imaging: 'IMG', Laboratory: 'LAB', Office: 'OFF' };
    if (C[t]) return C[t]; const b = bedType(t); if (b) return C[b];
    const w = String(t || '').replace(/\(.*?\)/g, '').split(/\s+/).filter((x) => /^[A-Z0-9]/.test(x) && !/^(and|of|the)$/i.test(x));
    return w.map((x) => (/^\d+$/.test(x) ? x : x[0])).join('').slice(0, 4).toUpperCase();
  };

  App.pages.facility = {
    render(r) {
      App.setCrumbs([{ label: 'Overview' }, { label: 'Facility map' }]);
      const B = Store.all('buildings');
      if (r.query.b) FAC_B = +r.query.b;
      if (!FAC_B || !Store.get('buildings', FAC_B)) FAC_B = B[0]?.building_id;
      const admitted = Store.all('admission').filter((a) => a.status === 'Admitted');
      const occByRoom = new Map(admitted.map((a) => [+a.room_id, a]));
      const b = Store.get('buildings', FAC_B);
      if (!b) return `<div class="empty big"><div class="empty-ic">${icon('building', 30)}</div><b>No buildings yet</b><button class="btn primary sm" onclick="App.create('buildings')">Add a building</button></div>`;
      const floors = Store.where('floors', 'building_id', b.building_id).sort((x, y) => y.floor_number - x.floor_number);
      const rooms = Store.where('room', 'building_id', b.building_id);
      const beds = rooms.filter((x) => bedType(x.room_type));
      const used = beds.filter((x) => occByRoom.has(+x.room_id)).length;
      const depts = Store.where('department', 'building_id', b.building_id);
      const labs = Store.all('laboratory').filter((l) => floors.some((f) => +f.floor_id === +l.floor_id));
      const ABBR = { Ward: 'WRD', Private: 'PVT', ICU: 'ICU', Recovery: 'REC', 'Emergency Bay': 'ER', 'Operating Theatre': 'OR', Consultation: 'CON', Imaging: 'IMG', Laboratory: 'LAB', Office: 'OFF' };
      return `
        <div class="page-head"><div><div class="eyebrow">${icon('map', 15)} Infrastructure</div><h1>Facility map</h1><p class="muted">Live room occupancy across every building and floor</p></div>
          <div class="head-actions"><button class="btn ghost" onclick="location.hash='#/t/room'">${icon('table', 16)} Rooms table</button><button class="btn primary" data-admit>${icon('bed', 16)} Admit patient</button></div></div>
        <div class="bld-tabs">${B.map((x) => { const rr = Store.where('room', 'building_id', x.building_id).filter((y) => bedType(y.room_type)); const u = rr.filter((y) => occByRoom.has(+y.room_id)).length; const p = rr.length ? Math.round((u / rr.length) * 100) : 0;
          return `<button class="bld ${x.building_id === FAC_B ? 'on' : ''}" data-b="${x.building_id}"><span class="bld-ic">${icon('building', 20)}</span><div><b>${esc(x.building_name)}</b><small>${esc(x.building_type)} · ${Store.where('floors', 'building_id', x.building_id).length} floors</small></div>${rr.length ? `<span class="bld-ring" style="--p:${p}"><em>${p}%</em></span>` : '<span class="bld-ring none"><em>—</em></span>'}</button>`; }).join('')}</div>
        <div class="fac">
          <section class="card fac-main">
            <header class="card-h"><div><h3>${esc(b.building_name)}</h3><p>${floors.length} floors · ${rooms.length} rooms · ${beds.length ? `${used}/${beds.length} beds occupied` : 'no inpatient beds'}</p></div>
              <div class="fac-tools"><div class="legend-inline"><span><i class="key-occ"></i>Occupied bed</span><span><i class="key-free"></i>Free bed</span><span><i class="tone-muted"></i>Other room</span></div>
              <div class="seg" role="group" aria-label="Map view"><button class="${FAC_VIEW === '3d' ? 'on' : ''}" data-view="3d" aria-pressed="${FAC_VIEW === '3d'}">${icon('building', 14)} 3D model</button><button class="${FAC_VIEW === 'plan' ? 'on' : ''}" data-view="plan" aria-pressed="${FAC_VIEW === 'plan'}">${icon('map', 14)} Floor plan</button></div></div></header>
            ${FAC_VIEW === '3d' ? building3d(b, floors, rooms, occByRoom, ABBR) : `<div class="tower">
              <div class="roof"></div>
              ${(() => { let k = 0; const lc = App.lastChange; const fresh = lc && lc.t === 'admission' && Date.now() - lc.at < 4000 ? Store.get('admission', lc.id) : null; return floors.map((f, fi) => { const fr = rooms.filter((x) => +x.floor_id === +f.floor_id).sort((x, y) => x.room_number - y.room_number);
                return `<div class="floor" style="--d:${fi * 60}ms"><div class="floor-l"><b>F${f.floor_number}</b><small>${esc(f.floor_name || '')}</small></div><div class="floor-rooms">${fr.map((x) => {
                  const occ = occByRoom.get(+x.room_id); const bed = bedType(x.room_type);
                  const pn = occ ? Store.label('patient', occ.patient_id) : '';
                  const just = fresh && occ && +fresh.admission_id === +occ.admission_id && fresh.status === 'Admitted';
                  const tip = occ ? `data-tip="${esc(pn)}" data-sub="Room ${x.room_number} · ${x.room_type} · day ${App.stayDay(occ)}"` : bed ? `data-tip="Free ${x.room_type.toLowerCase()} bed" data-sub="Room ${x.room_number} · click to admit"` : `data-tip="${esc(x.room_type)}" data-sub="Room ${x.room_number}"`;
                  return `<button class="rm ${occ ? 'occ' : bed ? 'free' : 'na'} ${just ? 'just' : ''}" style="--i:${bed ? k++ : 0}" data-room="${x.room_id}" ${tip} aria-label="Room ${x.room_number}, ${x.room_type}${occ ? ', ' + esc(pn) : bed ? ', free bed' : ''}">${bed ? '<span class="rm-bed"><i></i></span>' : ''}<span class="rm-n">${x.room_number}</span><span class="rm-t">${App.roomAbbr(x.room_type) || ''}</span>${occ ? `<span class="rm-p">${esc(fmt.initials(pn))}</span>` : ''}</button>`;
                }).join('') || '<span class="faint">No rooms on this floor</span>'}</div></div>`; }).join(''); })()}
              <div class="ground"></div>
            </div>`}
          </section>
          <aside class="fac-side">
            <div class="card"><header class="card-h"><div><h3>Occupancy</h3><p>Inpatient beds</p></div></header>
              <div class="gauge-wrap">${App.gauge(beds.length ? (used / beds.length) * 100 : 0, used / Math.max(1, beds.length) > 0.85 ? css('--coral') : css('--accent'), 180)}<div class="gauge-c"><b>${beds.length ? Math.round((used / beds.length) * 100) : 0}%</b><small>${used} of ${beds.length} beds</small></div></div>
              <div class="occ-types">${BED_TYPES.map((t) => { const bb = beds.filter((x) => bedType(x.room_type) === t); if (!bb.length) return ''; return `<div><small>${t}</small><b>${bb.filter((x) => occByRoom.has(+x.room_id)).length}<span>/${bb.length}</span></b></div>`; }).join('')}</div></div>
            <div class="card"><header class="card-h"><div><h3>Departments</h3><p>Based in this building</p></div></header>
              <div class="side-list">${depts.map((d) => `<button data-open="department:${d.department_id}">${icon('departments', 16)}<span>${esc(d.department_name)}</span><small>${Store.where('employee', 'department_id', d.department_id).length} staff</small></button>`).join('') || '<p class="faint pad">None</p>'}</div></div>
            ${labs.length ? `<div class="card"><header class="card-h"><div><h3>Laboratories</h3><p>On these floors</p></div></header><div class="side-list">${labs.map((l) => `<button data-open="laboratory:${l.laboratory_id}">${icon('flask', 16)}<span>${esc(l.laboratory_name)}</span><small>F${Store.get('floors', l.floor_id)?.floor_number}</small></button>`).join('')}</div></div>` : ''}
          </aside>
        </div>`;
    },
    mount(root) {
      const tower = root.querySelector('.tower'); if (tower) App.bedTips(tower, '.rm');
      const scene = root.querySelector('#scene3d'); if (scene) mount3d(root, scene);
      root.addEventListener('click', (e) => {
        App.hideBedTip();
        const v = e.target.closest('[data-view]'); if (v) { FAC_VIEW = v.dataset.view; try { localStorage.setItem('ahmedcare.facview', FAC_VIEW); } catch (er) {} App.rerender(); return; }
        if (e.target.closest('.f3-item')) return;
        const b = e.target.closest('[data-b]'); if (b) { FAC_B = +b.dataset.b; history.replaceState(null, '', '#/facility'); App.rerender(); return; }
        if (e.target.closest('[data-admit]')) return App.create('admission');
        const o = e.target.closest('[data-open]'); if (o) { const [t, id] = o.dataset.open.split(':'); return App.openDetail(t, +id); }
        const rm = e.target.closest('[data-room]'); if (!rm) return;
        const id = +rm.dataset.room; const occ = Store.all('admission').find((a) => +a.room_id === id && a.status === 'Admitted');
        if (occ) return App.openDetail('admission', occ.admission_id);
        if (rm.classList.contains('free')) return App.create('admission', { room_id: id });
        App.openDetail('room', id);
      });
    },
  };

  /* =============================== SCHEMA (ER) =============================== */
  const POS_KEY = 'ahmedcare.er.pos';
  const DEF_POS = { medicalrecord: [30, 30], appointment: [320, 30], department: [620, 30], room: [910, 30],
    prescription: [30, 330], buildings: [330, 330], invoice: [620, 270], admission: [910, 300], laboratory: [1200, 300],
    patient: [30, 560], floors: [330, 600], employee: [620, 580], medicine: [910, 640], prescriptionitem: [30, 860] };
  App.pages.schema = {
    render() {
      App.setCrumbs([{ label: 'Database', href: '#/database' }, { label: 'ER diagram' }]);
      const rels = SCHEMA_ORDER.reduce((a, t) => a + SCHEMA[t].fields.filter((f) => f.type === 'fk').length, 0);
      return `<div class="page-head"><div><div class="eyebrow">${icon('database', 15)} Database</div><h1>Database schema</h1><p class="muted">${SCHEMA_ORDER.length} tables · ${rels} foreign-key relationships · drag tables to rearrange, hover to trace links</p></div>
        <div class="head-actions"><button class="btn ghost" id="erSql">${icon('download', 16)} Export SQL</button><a class="btn primary" href="#/sql">${icon('terminal', 16)} SQL console</a></div></div>
        <section class="card er-card">
          <div class="er-bar"><div class="btn-group"><button class="icon-btn" id="erOut" title="Zoom out">${icon('zoomout', 17)}</button><button class="er-z" id="erZ" title="Reset zoom">100%</button><button class="icon-btn" id="erIn" title="Zoom in">${icon('zoomin', 17)}</button><button class="icon-btn" id="erFit" title="Fit to screen">${icon('expand', 16)}</button></div>
            <button class="btn ghost sm" id="erReset">${icon('refresh', 15)} Reset layout</button><label class="tgl"><input type="checkbox" id="erFlow" ${localStorage.getItem('ahmedcare.er.flow') === 'off' ? '' : 'checked'}/><span></span>Data flow</label><span class="grow"></span>
            <div class="er-legend"><span><i class="lg-pk">${icon('key', 11)}</i>Primary key</span><span><i class="fk-dot"></i>Foreign key</span><span><svg width="34" height="14"><path d="M2 7h30M24 7l8-5M24 7l8 5M4 2v10M8 2v10" stroke="currentColor" fill="none" stroke-width="1.6"/></svg>one → many</span></div></div>
          <div class="er-scroll" id="erScroll"><div class="er-sizer" id="erSizer"><div class="er" id="er"><svg class="er-lines" id="erLines"></svg></div></div></div></section>`;
    },
    mount(root) {
      const pos = Object.assign({}, DEF_POS, JSON.parse(localStorage.getItem(POS_KEY) || '{}'));
      const er = root.querySelector('#er'), svg = root.querySelector('#erLines'), sizer = root.querySelector('#erSizer'), scroll = root.querySelector('#erScroll');
      let Z = +(localStorage.getItem('ahmedcare.er.zoom') || 1), dims = [0, 0];
      const applyZoom = () => { er.style.transform = `scale(${Z})`; sizer.style.width = dims[0] * Z + 'px'; sizer.style.height = dims[1] * Z + 'px'; root.querySelector('#erZ').textContent = Math.round(Z * 100) + '%'; localStorage.setItem('ahmedcare.er.zoom', Z); };
      const setZoom = (z) => { Z = Math.min(1.6, Math.max(0.35, Math.round(z * 100) / 100)); applyZoom(); };
      const W = 250, HEAD = 40, ROWH = 27;
      SCHEMA_ORDER.forEach((t) => {
        const s = SCHEMA[t]; const [x, y] = pos[t];
        const el = document.createElement('div'); el.className = 'er-t'; el.dataset.t = t; el.style.cssText = `left:${x}px;top:${y}px;width:${W}px`;
        el.innerHTML = `<header>${icon(s.icon, 15)}<b>${t}</b><em>${Store.count(t)}</em><a href="#/t/${t}" title="Open table">${icon('arrow', 13)}</a></header>${s.fields.map((f) => `<div class="er-f ${f.type === 'pk' ? 'pk' : ''} ${f.type === 'fk' ? 'fk' : ''}" data-f="${f.key}"><span>${f.type === 'pk' ? icon('link', 12) : f.type === 'fk' ? '<i class="fk-dot"></i>' : ''}${f.key}</span><small>${{ pk: 'int PK', fk: 'int FK', int: 'int', money: 'decimal(10,2)', text: 'varchar', select: 'varchar', phone: 'varchar', email: 'varchar', textarea: 'text', date: 'date', time: 'time', datetime: 'datetime' }[f.type]}</small></div>`).join('')}`;
        er.appendChild(el);
      });
      const lines = [];
      SCHEMA_ORDER.forEach((t) => SCHEMA[t].fields.forEach((f, fi) => { if (f.type === 'fk') lines.push({ from: t, fi, to: f.ref }); }));
      let flow = localStorage.getItem('ahmedcare.er.flow') !== 'off';
      const draw = () => {
        let maxX = 0, maxY = 0;
        const out = lines.map((l, i) => {
          const [ax, ay] = pos[l.from], [bx, by] = pos[l.to];
          const y1 = ay + HEAD + l.fi * ROWH + ROWH / 2, y2 = by + HEAD + ROWH / 2;
          let x1, x2, c1, c2;
          if (ax + W < bx) { x1 = ax + W; x2 = bx; } else if (bx + W < ax) { x1 = ax; x2 = bx + W; } else { x1 = ax + W; x2 = bx + W; }
          const dx = Math.max(40, Math.abs(x2 - x1) / 2);
          c1 = x1 + (x1 === ax ? -dx : dx); c2 = x2 + (x2 === bx ? -dx : dx);
          const s1 = c1 > x1 ? 1 : -1, s2 = c2 > x2 ? 1 : -1; const d = `M${x1},${y1} C${c1},${y1} ${c2},${y2} ${x2},${y2}`;
          const crow = `M${x1},${y1 - 6} L${x1 + s1 * 11},${y1} L${x1},${y1 + 6} M${x1},${y1} L${x1 + s1 * 11},${y1} M${x1 + s1 * 15},${y1 - 6} v12`;
          const one = `M${x2 + s2 * 7},${y2 - 6} v12 M${x2 + s2 * 12},${y2 - 6} v12`;
          return `<path d="${d}" data-from="${l.from}" data-to="${l.to}" class="er-l"/><path d="${crow}" class="er-mk" data-from="${l.from}" data-to="${l.to}"/><path d="${one}" class="er-mk" data-from="${l.from}" data-to="${l.to}"/>`
            + (flow ? `<circle r="3" class="er-dot" data-from="${l.from}" data-to="${l.to}"><animateMotion dur="${(2.6 + (i % 4) * 0.45).toFixed(2)}s" begin="${(i * 0.29).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>` : '');
        }).join('');
        SCHEMA_ORDER.forEach((t) => { maxX = Math.max(maxX, pos[t][0] + W + 60); maxY = Math.max(maxY, pos[t][1] + HEAD + SCHEMA[t].fields.length * ROWH + 60); });
        er.style.width = maxX + 'px'; er.style.height = maxY + 'px'; dims = [maxX, maxY]; applyZoom();
        svg.setAttribute('width', maxX); svg.setAttribute('height', maxY); svg.innerHTML = out;
      };
      draw();
      const hl = (t) => { er.classList.toggle('focus', !!t); er.querySelectorAll('.er-t').forEach((x) => x.classList.toggle('hl', !!t && (x.dataset.t === t || lines.some((l) => (l.from === t && l.to === x.dataset.t) || (l.to === t && l.from === x.dataset.t))))); svg.querySelectorAll('[data-from]').forEach((p) => p.classList.toggle('hl', !!t && (p.dataset.from === t || p.dataset.to === t))); };
      er.querySelectorAll('.er-t').forEach((el) => {
        el.addEventListener('mouseenter', () => hl(el.dataset.t)); el.addEventListener('mouseleave', () => hl(null));
        const head = el.querySelector('header');
        head.addEventListener('pointerdown', (e) => {
          if (e.target.closest('a')) return;
          e.preventDefault(); head.setPointerCapture(e.pointerId); el.classList.add('drag');
          const t = el.dataset.t, sx = e.clientX, sy = e.clientY, [ox, oy] = pos[t];
          const mv = (ev) => { pos[t] = [Math.max(0, ox + (ev.clientX - sx) / Z), Math.max(0, oy + (ev.clientY - sy) / Z)]; el.style.left = pos[t][0] + 'px'; el.style.top = pos[t][1] + 'px'; draw(); hl(t); };
          const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); el.classList.remove('drag'); localStorage.setItem(POS_KEY, JSON.stringify(pos)); };
          head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
        });
      });
      root.querySelector('#erReset').onclick = () => { localStorage.removeItem(POS_KEY); localStorage.removeItem('ahmedcare.er.zoom'); App.rerender(); };
      root.querySelector('#erIn').onclick = () => setZoom(Z + 0.1);
      root.querySelector('#erOut').onclick = () => setZoom(Z - 0.1);
      root.querySelector('#erZ').onclick = () => setZoom(1);
      root.querySelector('#erFit').onclick = () => setZoom(Math.min((scroll.clientWidth - 20) / dims[0], (window.innerHeight - 260) / dims[1]));
      root.querySelector('#erFlow').onchange = (e) => { flow = e.target.checked; localStorage.setItem('ahmedcare.er.flow', flow ? 'on' : 'off'); draw(); };
      scroll.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(Z - Math.sign(e.deltaY) * 0.08); }, { passive: false });
      /* drag the empty canvas to pan */
      scroll.addEventListener('pointerdown', (e) => { if (e.target.closest('.er-t') || e.button !== 0) return; const sx = e.clientX, sy = e.clientY, l = scroll.scrollLeft, tp = scroll.scrollTop; scroll.classList.add('panning');
        const mv = (ev) => { scroll.scrollLeft = l - (ev.clientX - sx); scroll.scrollTop = tp - (ev.clientY - sy); }; const up = () => { scroll.classList.remove('panning'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); });
      root.querySelector('#erSql').onclick = () => { App.download('ahmedcare_hospital.sql', Store.exportSQL(), 'text/sql'); App.toast('Exported <b>ahmedcare_hospital.sql</b> — schema + all rows'); };
    },
  };

  /* ================================ SETTINGS ================================ */
  App.pages.settings = {
    render() {
      App.setCrumbs([{ label: 'System' }, { label: 'Settings & data' }]);
      const api = Store.getApi(); const cur = localStorage.getItem('ahmedcare.currency') || 'IQD';
      const total = SCHEMA_ORDER.reduce((a, t) => a + Store.count(t), 0);
      return `<div class="page-head"><div><div class="eyebrow">${icon('settings', 15)} System</div><h1>Settings & data</h1><p class="muted">Connect a backend, export your data and personalise the interface</p></div></div>
      <div class="settings">
        <section class="card set-card">
          <header class="card-h"><div><h3>${icon('database', 18)} Data source</h3><p>Currently: <b>${Store.mode === 'api' ? 'REST API' : 'Demo data in this browser'}</b> · ${fmt.num(total)} rows across ${SCHEMA_ORDER.length} tables</p></div></header>
          <div class="set-body">
            <div class="src-opts"><label class="src ${Store.mode === 'local' ? 'on' : ''}"><input type="radio" name="src" value="local" ${!api ? 'checked' : ''}/><span class="src-ic">${icon('sparkles', 20)}</span><b>Demo data</b><small>Realistic sample hospital stored in localStorage. Every create, edit and delete is saved.</small></label>
              <label class="src ${Store.mode === 'api' ? 'on' : ''}"><input type="radio" name="src" value="api" ${api ? 'checked' : ''}/><span class="src-ic">${icon('link', 20)}</span><b>Your backend</b><small>Point AhmedCare at a REST API in front of your MySQL / SQL Server database.</small></label></div>
            <div class="api-box" ${api ? '' : 'hidden'}><label class="field"><span class="field-l">API base URL</span><input class="input mono" id="apiUrl" placeholder="http://localhost:3000/api" value="${esc(api)}"/></label>
              <p class="hint">Expected endpoints for each table (e.g. <code>patient</code>): <code>GET /patient</code> · <code>POST /patient</code> · <code>PUT /patient/:id</code> · <code>DELETE /patient/:id</code>, returning JSON rows with the exact column names from your schema.</p>
              <div class="row-gap"><button class="btn ghost" id="testApi">${icon('activity', 16)} Test connection</button><span id="apiRes" class="muted"></span></div></div>
            <div class="row-gap end"><button class="btn primary" id="saveSrc">${icon('check', 16)} Apply & reload</button></div>
          </div>
        </section>
        <section class="card set-card">
          <header class="card-h"><div><h3>${icon('download', 18)} Import & export</h3><p>Move your data in and out</p></div></header>
          <div class="set-body action-grid">
            <button class="act-tile" id="expSql">${icon('database', 22)}<b>Export SQL</b><small>CREATE TABLE + INSERT script for MySQL</small></button>
            <button class="act-tile" id="expJson">${icon('download', 22)}<b>Export JSON</b><small>Full backup of every table</small></button>
            <label class="act-tile">${icon('upload', 22)}<b>Import JSON</b><small>Restore from a AhmedCare backup</small><input type="file" accept=".json" id="impJson" hidden/></label>
            <button class="act-tile danger" id="reset">${icon('refresh', 22)}<b>Reset demo data</b><small>Regenerate a fresh sample hospital</small></button>
          </div>
        </section>
        <section class="card set-card">
          <header class="card-h"><div><h3>${icon('sparkles', 18)} Preferences</h3><p>Look and feel</p></div></header>
          <div class="set-body">
            <div class="pref"><div><b>Table density</b><small>How much room each row gets</small></div><div class="seg">${['Comfortable', 'Compact'].map((c) => `<button data-density="${c}" class="${(document.body.classList.contains('dense') ? 'Compact' : 'Comfortable') === c ? 'on' : ''}">${c}</button>`).join('')}</div></div>
            <div class="pref"><div><b>Sidebar</b><small>Show labels or icons only</small></div><div class="seg">${['Expanded', 'Icons only'].map((c) => `<button data-side="${c}" class="${(document.body.classList.contains('collapsed') ? 'Icons only' : 'Expanded') === c ? 'on' : ''}">${c}</button>`).join('')}</div></div>
          </div>
        </section>
        <section class="card set-card">
          <header class="card-h"><div><h3>${icon('cmd', 18)} Keyboard shortcuts</h3><p>Move faster</p></div></header>
          <div class="set-body keys">
            <div><span>Search everything</span><span><kbd>Ctrl</kbd><kbd>K</kbd> or <kbd>/</kbd></span></div>
            <div><span>Save a form</span><span><kbd>Ctrl</kbd><kbd>Enter</kbd></span></div>
            <div><span>Close dialog / drawer</span><span><kbd>Esc</kbd></span></div>
            <div><span>Navigate results</span><span><kbd>↑</kbd><kbd>↓</kbd><kbd>Enter</kbd></span></div>
          </div>
        </section>
      </div>`;
    },
    mount(root) {
      const box = root.querySelector('.api-box');
      root.querySelectorAll('input[name=src]').forEach((r) => (r.onchange = () => { box.hidden = r.value !== 'api' || !r.checked; root.querySelectorAll('.src').forEach((s) => s.classList.toggle('on', s.contains(root.querySelector('input[name=src]:checked')))); }));
      root.querySelector('#testApi').onclick = async () => {
        const url = root.querySelector('#apiUrl').value.trim().replace(/\/$/, ''); const out = root.querySelector('#apiRes');
        if (!url) return (out.textContent = 'Enter a URL first');
        out.innerHTML = 'Testing…';
        try { const res = await fetch(url + '/patient'); if (!res.ok) throw new Error('HTTP ' + res.status); const j = await res.json(); out.innerHTML = `<span class="t-accent">${icon('check', 14)} Connected — ${(Array.isArray(j) ? j : j.data || []).length} patients found</span>`; }
        catch (e) { out.innerHTML = `<span class="t-coral">${icon('alert', 14)} ${esc(e.message)}</span>`; }
      };
      root.querySelector('#saveSrc').onclick = () => { const v = root.querySelector('input[name=src]:checked').value; Store.setApi(v === 'api' ? root.querySelector('#apiUrl').value.trim() : ''); location.reload(); };
      root.querySelector('#expSql').onclick = () => { App.download('ahmedcare_hospital.sql', Store.exportSQL(), 'text/sql'); App.toast('SQL script downloaded'); };
      root.querySelector('#expJson').onclick = () => { App.download(`ahmedcare-backup-${fmt.iso(new Date())}.json`, Store.exportJSON(), 'application/json'); App.toast('Backup downloaded'); };
      root.querySelector('#impJson').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { Store.importJSON(await f.text()); App.toast('Data imported'); } catch (err) { App.toast('Import failed: ' + esc(err.message), 'err'); } };
      root.querySelector('#reset').onclick = async () => { if (await App.confirm({ title: 'Reset demo data?', message: 'All changes you made will be replaced with a freshly generated sample hospital.', confirm: 'Reset data' })) { Store.resetDemo(); App.toast('Demo data regenerated'); } };
      root.querySelectorAll('[data-density]').forEach((b) => (b.onclick = () => { document.body.classList.toggle('dense', b.dataset.density === 'Compact'); localStorage.setItem('ahmedcare.dense', b.dataset.density === 'Compact' ? '1' : ''); App.rerender(); }));
      root.querySelectorAll('[data-side]').forEach((b) => (b.onclick = () => { document.body.classList.toggle('collapsed', b.dataset.side === 'Icons only'); localStorage.setItem('ahmedcare.collapsed', b.dataset.side === 'Icons only' ? '1' : ''); App.rerender(); }));
    },
  };

  App.pages.notfound = {
    render() { App.setCrumbs([{ label: 'Not found' }]); return `<div class="empty big"><div class="empty-ic">${icon('map', 30)}</div><b>This page doesn't exist</b><small>Check the address or head back to the dashboard.</small><a class="btn primary sm" href="#/">Go to dashboard</a></div>`; },
  };
})();
