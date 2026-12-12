/* =========================================================================
   AHMEDCARE · Patient profile (360° view of one patient across all tables)
   ========================================================================= */
(function () {
  const App = window.App;
  const { icon, fmt } = App;
  const esc = fmt.esc;
  let TAB = 'timeline';
  const tone = (t, s) => SCHEMA[t].fields.find((f) => f.key === 'status').tones[s];

  App.pages.patient = {
    render(r) {
      const p = Store.get('patient', r.id);
      if (!p) { App.setCrumbs([{ label: 'Patients', href: '#/t/patient' }, { label: 'Not found' }]); return `<div class="empty big"><div class="empty-ic">${icon('user', 30)}</div><b>Patient #${r.id} doesn't exist</b><small>It may have been deleted.</small><a class="btn primary sm" href="#/t/patient">Back to patients</a></div>`; }
      App.setCrumbs([{ label: 'Patients', href: '#/t/patient' }, { label: p.patient_fullname }]);
      const id = p.patient_id;
      const appts = Store.where('appointment', 'patient_id', id).sort((a, b) => (b.appointment_date + b.appointment_time).localeCompare(a.appointment_date + a.appointment_time));
      const recs = Store.where('medicalrecord', 'patient_id', id).sort((a, b) => b.record_date.localeCompare(a.record_date));
      const rxs = Store.where('prescription', 'patient_id', id).sort((a, b) => b.prescription_date.localeCompare(a.prescription_date));
      const adms = Store.where('Adimission', 'patient_id', id).sort((a, b) => b.admission_date.localeCompare(a.admission_date));
      const invs = Store.where('invoice', 'patient_id', id).sort((a, b) => b.invoice_date.localeCompare(a.invoice_date));
      const today = fmt.iso(new Date());
      const next = appts.filter((a) => a.status === 'Scheduled' && a.appointment_date >= today).pop();
      const last = appts.find((a) => a.status === 'Completed');
      const owed = invs.filter((i) => ['Pending', 'Overdue'].includes(i.status)).reduce((a, i) => a + +i.total_amount, 0);
      const billed = invs.filter((i) => i.status !== 'Cancelled').reduce((a, i) => a + +i.total_amount, 0);
      const current = adms.find((a) => a.status === 'Admitted');

      const tabs = [['timeline', 'Timeline', null], ['appointment', 'Appointments', appts.length], ['medicalrecord', 'Records', recs.length], ['prescription', 'Prescriptions', rxs.length], ['Adimission', 'Admissions', adms.length], ['invoice', 'Invoices', invs.length]];

      return `
      <section class="profile">
        <div class="profile-card">
          <div class="profile-bg" aria-hidden="true"></div>
          <div class="profile-main">
            ${App.avatar(p.patient_fullname, 92, 'xl')}
            <div class="profile-id">
              <small class="mono">PATIENT · #${String(id).padStart(5, '0')}</small>
              <h1>${esc(p.patient_fullname)}</h1>
              <div class="profile-tags">${App.chip(p.gender, p.gender === 'Female' ? 'violet' : 'sky')}${App.blood(p.blood_type)}<span class="tag">${icon('clock', 13)} Patient since ${fmt.date(p.registration_date)}</span></div>
            </div>
            <div class="profile-acts">
              <button class="btn primary" data-act="appointment">${icon('calendar', 16)} Book</button>
              <button class="btn ghost" data-act="prescription">${icon('rx', 16)} Prescribe</button>
              <button class="btn ghost" data-act="Adimission" ${current ? 'disabled title="Already admitted"' : ''}>${icon('bed', 16)} Admit</button>
              <button class="btn ghost" data-act="invoice">${icon('receipt', 16)} Bill</button>
              <button class="icon-btn" data-act="edit" title="Edit patient">${icon('edit', 17)}</button>
              <button class="icon-btn danger-h" data-act="delete" title="Delete patient">${icon('trash', 17)}</button>
            </div>
          </div>
          <div class="profile-contact">
            <a href="tel:${esc(p.phone)}">${icon('phone', 15)}<span>${esc(p.phone || '—')}</span></a>
            <a href="mailto:${esc(p.email)}">${icon('mail', 15)}<span>${esc(p.email || 'No email on file')}</span></a>
            ${next ? `<span>${icon('calendar', 15)}<span>Next visit <b>${fmt.date(next.appointment_date)}</b> at ${fmt.time(next.appointment_time)}</span></span>` : `<span class="faint">${icon('calendar', 15)}<span>No upcoming visit</span></span>`}
          </div>
        </div>
        ${current ? `<div class="banner tone-coral"><span class="banner-ic">${icon('bed', 18)}</span><div><b>Currently admitted</b> · ${esc(Store.label('Room', current.room_id))} (${esc(Store.get('Room', current.room_id)?.room_type || '')}) since ${fmt.datetime(current.admission_date)} — ${esc(current.admission_reason || '')}</div><button class="btn sm light" data-discharge="${current.adimission_id}">${icon('logout', 15)} Discharge</button></div>` : ''}
        <div class="mini-stats">
          <div class="mini-stat tone-sky"><small>Visits</small><b data-count="${appts.filter((a) => a.status === 'Completed').length}" data-fmt="n"></b><span>${appts.length} booked in total</span></div>
          <div class="mini-stat tone-accent"><small>Last visit</small><b>${last ? fmt.dateShort(last.appointment_date) : '—'}</b><span>${last ? esc(Store.label('employee', last.employee_id)) : 'No completed visits'}</span></div>
          <div class="mini-stat tone-violet"><small>Total billed</small><b data-count="${billed}" data-fmt="money"></b><span>${invs.length} invoices</span></div>
          <div class="mini-stat tone-${owed ? 'coral' : 'accent'}"><small>Balance due</small><b data-count="${owed}" data-fmt="money"></b><span>${owed ? 'Pending or overdue' : 'All settled'}</span></div>
        </div>
        <div class="tabs" role="tablist">${tabs.map(([k, l, n]) => `<button class="tab ${TAB === k ? 'on' : ''}" data-tab="${k}">${l}${n != null ? `<em>${n}</em>` : ''}</button>`).join('')}<span class="tab-ink"></span></div>
        <div id="tabBody" class="tab-body"></div>
      </section>`;
    },

    mount(root, r) {
      const p = Store.get('patient', r.id); if (!p) return;
      const id = p.patient_id;
      const body = root.querySelector('#tabBody');
      const ink = root.querySelector('.tab-ink');
      const moveInk = () => { const on = root.querySelector('.tab.on'); if (on) { ink.style.width = on.offsetWidth + 'px'; ink.style.transform = `translateX(${on.offsetLeft}px)`; } };

      const list = (t, rows, cols, empty) => rows.length ? `<div class="card table-card flat"><div class="table-wrap"><table class="tbl compact"><thead><tr>${cols.map((c) => `<th class="${c.r ? 'r' : ''}">${c.h}</th>`).join('')}</tr></thead><tbody>
        ${rows.map((row) => `<tr data-open="${t}:${row[SCHEMA[t].pk]}">${cols.map((c) => `<td class="${c.r ? 'r' : ''}">${c.v(row)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`
        : `<div class="empty"><div class="empty-ic">${icon(SCHEMA[t].icon, 24)}</div><b>${empty}</b><button class="btn primary sm" data-act="${t}">${icon('plus', 15)} Add ${SCHEMA[t].singular.toLowerCase()}</button></div>`;
      const F = (t, k) => SCHEMA[t].fields.find((f) => f.key === k);
      const rv = (t, k) => (row) => App.renderValue(t, F(t, k), row);

      const draw = () => {
        const appts = Store.where('appointment', 'patient_id', id).sort((a, b) => (b.appointment_date + b.appointment_time).localeCompare(a.appointment_date + a.appointment_time));
        const recs = Store.where('medicalrecord', 'patient_id', id).sort((a, b) => b.record_date.localeCompare(a.record_date));
        const rxs = Store.where('prescription', 'patient_id', id).sort((a, b) => b.prescription_date.localeCompare(a.prescription_date));
        const adms = Store.where('Adimission', 'patient_id', id).sort((a, b) => b.admission_date.localeCompare(a.admission_date));
        const invs = Store.where('invoice', 'patient_id', id).sort((a, b) => b.invoice_date.localeCompare(a.invoice_date));
        let html = '';
        if (TAB === 'timeline') {
          const ev = [];
          appts.forEach((a) => ev.push({ t: `${a.appointment_date} ${a.appointment_time}`, ic: 'calendar', tone: tone('appointment', a.status), title: `${a.status === 'Scheduled' ? 'Upcoming appointment' : 'Appointment'} · ${a.reason || ''}`, sub: `${Store.label('employee', a.employee_id)} · ${fmt.time(a.appointment_time)}`, chip: App.chip(a.status, tone('appointment', a.status)), open: `appointment:${a.appointment_id}` }));
          recs.forEach((m) => ev.push({ t: `${m.record_date} 23:58`, ic: 'clipboard', tone: 'sky', title: m.diagnosis, sub: m.treatment, open: `medicalrecord:${m.record_id}` }));
          rxs.forEach((x) => { const its = Store.where('prescriptionitem', 'prescriotion_id', x.prescription_id); ev.push({ t: `${x.prescription_date} 23:59`, ic: 'pill', tone: 'violet', title: `Prescription Rx-${String(x.prescription_id).padStart(4, '0')}`, sub: its.map((it) => `${Store.label('medicine', it.medicine_id)} (${it.frequency.toLowerCase()})`).join(' · ') || 'No items', open: `prescription:${x.prescription_id}` }); });
          adms.forEach((a) => { ev.push({ t: a.admission_date, ic: 'bed', tone: 'coral', title: `Admitted · ${Store.label('Room', a.room_id)}`, sub: a.admission_reason, chip: App.chip(a.status, tone('Adimission', a.status)), open: `Adimission:${a.adimission_id}` }); if (a.discharge_date) ev.push({ t: a.discharge_date, ic: 'logout', tone: 'accent', title: 'Discharged', sub: `After ${Math.max(1, Math.round((fmt.parse(a.discharge_date) - fmt.parse(a.admission_date)) / 864e5))} days in ${Store.label('Room', a.room_id)}`, open: `Adimission:${a.adimission_id}` }); });
          invs.forEach((i) => ev.push({ t: i.invoice_date, ic: 'receipt', tone: tone('invoice', i.status), title: `Invoice ${fmt.money(i.total_amount)}`, sub: i.status === 'Paid' ? `Paid via ${i.payment_method} on ${fmt.date(i.payment_date)}` : i.status, chip: App.chip(i.status, tone('invoice', i.status)), open: `invoice:${i.invoice_id}` }));
          ev.push({ t: p.registration_date, ic: 'sparkles', tone: 'amber', title: 'Registered at AhmedCare Hospital', sub: 'Patient file created' });
          ev.sort((a, b) => String(b.t).localeCompare(String(a.t)));
          let lastMonth = '';
          html = `<div class="timeline">${ev.map((e, i) => {
            const d = fmt.parse(e.t); const mk = d.toLocaleDateString('en', { month: 'long', year: 'numeric' });
            const head = mk !== lastMonth ? `<div class="tl-month">${mk}</div>` : ''; lastMonth = mk;
            return `${head}<div class="tl-it ${e.open ? 'click' : ''}" ${e.open ? `data-open="${e.open}"` : ''} style="--d:${Math.min(i, 12) * 35}ms"><div class="tl-date"><b>${d.getDate()}</b><small>${d.toLocaleDateString('en', { weekday: 'short' })}</small></div><span class="tl-dot tone-${e.tone}">${icon(e.ic, 14)}</span>
              <div class="tl-card"><div class="tl-top"><b>${esc(e.title)}</b>${e.chip || ''}</div>${e.sub ? `<p>${esc(e.sub)}</p>` : ''}</div></div>`;
          }).join('')}</div>`;
        } else if (TAB === 'appointment') {
          html = list('appointment', appts, [{ h: 'Date', v: (a) => `<b>${fmt.date(a.appointment_date)}</b>` }, { h: 'Time', v: rv('appointment', 'appointment_time') }, { h: 'Doctor', v: rv('appointment', 'employee_id') }, { h: 'Reason', v: (a) => esc(a.reason || '—') }, { h: 'Status', v: rv('appointment', 'status') }], 'No appointments yet');
        } else if (TAB === 'medicalrecord') {
          html = recs.length ? `<div class="rec-grid">${recs.map((m) => `<button class="rec-card" data-open="medicalrecord:${m.record_id}"><div class="rec-top"><span class="chip tone-sky"><i></i>${fmt.date(m.record_date)}</span><span class="mono faint">#${m.record_id}</span></div><h4>${esc(m.diagnosis)}</h4><p>${esc(m.treatment || '')}</p><footer>${App.avatar(Store.label('employee', m.employee_id), 22, 'xs')}<span>${esc(Store.label('employee', m.employee_id))}</span></footer></button>`).join('')}</div>`
            : list('medicalrecord', [], [], 'No medical records yet');
        } else if (TAB === 'prescription') {
          html = rxs.length ? `<div class="rec-grid">${rxs.map((x) => { const its = Store.where('prescriptionitem', 'prescriotion_id', x.prescription_id); return `<button class="rec-card rx" data-open="prescription:${x.prescription_id}"><div class="rec-top"><span class="rx-mark sm">℞</span><span class="mono faint">Rx-${String(x.prescription_id).padStart(4, '0')} · ${fmt.date(x.prescription_date)}</span></div>
            <ul class="rx-mini">${its.map((it) => `<li>${icon('pill', 13)}<b>${esc(Store.label('medicine', it.medicine_id))}</b><small>${esc(it.frequency)} · ×${it.quantity}</small></li>`).join('') || '<li class="faint">No items</li>'}</ul><footer><span>${esc(Store.label('employee', x.employee_id))}</span><b class="num">${fmt.money(App.rxTotal(x.prescription_id))}</b></footer></button>`; }).join('')}</div>`
            : list('prescription', [], [], 'No prescriptions yet');
        } else if (TAB === 'Adimission') {
          html = list('Adimission', adms, [{ h: 'Admitted', v: rv('Adimission', 'admission_date') }, { h: 'Discharged', v: rv('Adimission', 'discharge_date') }, { h: 'Room', v: rv('Adimission', 'room_id') }, { h: 'Doctor', v: rv('Adimission', 'employee_id') }, { h: 'Status', v: rv('Adimission', 'status') }], 'No admissions on record');
        } else if (TAB === 'invoice') {
          html = list('invoice', invs, [{ h: 'Invoice', v: (i) => `<span class="mono">INV-${String(i.invoice_id).padStart(5, '0')}</span>` }, { h: 'Date', v: rv('invoice', 'invoice_date') }, { h: 'Method', v: (i) => esc(i.payment_method || '—') }, { h: 'Status', v: rv('invoice', 'status') }, { h: 'Amount', r: 1, v: rv('invoice', 'total_amount') }], 'No invoices yet');
        }
        body.innerHTML = `<div class="fade-in">${html}</div>`;
      };
      draw(); requestAnimationFrame(moveInk);

      root.addEventListener('click', async (e) => {
        const tb = e.target.closest('[data-tab]');
        if (tb) { TAB = tb.dataset.tab; root.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t === tb)); moveInk(); draw(); return; }
        const op = e.target.closest('[data-open]');
        if (op && !e.target.closest('a')) { const [t, rid] = op.dataset.open.split(':'); App.openDetail(t, +rid); return; }
        const dis = e.target.closest('[data-discharge]');
        if (dis) { await Store.update('Adimission', +dis.dataset.discharge, { status: 'Discharged', discharge_date: fmt.isoDT(new Date()) }); App.toast(`${esc(p.patient_fullname)} discharged`); return; }
        const a = e.target.closest('[data-act]'); if (!a || a.disabled) return;
        const act = a.dataset.act;
        if (act === 'edit') return App.openForm('patient', id);
        if (act === 'delete') { if (await App.deleteRecord('patient', id)) location.hash = '#/t/patient'; return; }
        if (act === 'prescription') { const rec = Store.where('medicalrecord', 'patient_id', id).sort((x, y) => y.record_date.localeCompare(x.record_date))[0]; return App.prescriptionBuilder({ patient_id: id, record_id: rec?.record_id }); }
        if (act === 'invoice') { const owedRx = 0; return App.openForm('invoice', null, { patient_id: id, total_amount: owedRx || '' }); }
        App.create(act, { patient_id: id });
      });
    },
  };
})();
