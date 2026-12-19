/* =========================================================================
   AHMEDCARE · Hospital OS — Schema definition
   Mirrors the 14 tables of the hospital database ER diagram exactly
   (table + column names are kept 1:1 so the UI maps straight to SQL / an API).
   ========================================================================= */
(function () {
  const SCHEMA = {};
  const T = (name, def) => (SCHEMA[name] = Object.assign({ name }, def));

  /* Choices come from the hospital data itself (js/data.js), so they always match the database */
  const SEED = typeof window.generateSeed === 'function' ? window.generateSeed() : {};
  const distinct = (table, col, extra = []) => [...new Set([...(SEED[table] || []).map((r) => r[col]), ...extra].filter((v) => v != null && v !== ''))];
  const JOB_TITLES = distinct('employee', 'job_title');
  const DOCTOR_TITLES = JOB_TITLES.filter((t) => /physician|surgeon|doctor|radiologist|anesthesiologist/i.test(t));
  const ROOM_TYPES = distinct('Room', 'room_type');
  const BED_TYPES = ROOM_TYPES.filter((t) => /ward|intensive care|\bicu\b/i.test(t));
  const BUILDING_TYPES = distinct('buildings', 'building_type');
  const FREQUENCIES = distinct('prescriptionitem', 'frequency', ['Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'At bedtime', 'As needed', 'As directed']);
  const PAYMENT_METHODS = distinct('invoice', 'payment_method', ['Cash', 'Card', 'Bank Transfer', 'Insurance']);

  /* ------------------------------ Infrastructure ------------------------------ */
  T('buildings', {
    label: 'Buildings', singular: 'Building', icon: 'building', group: 'Infrastructure', pk: 'building_id',
    display: (r) => r.building_name,
    sub: (r) => r.building_type,
    primary: 'building_name',
    fields: [
      { key: 'building_id', label: 'ID', type: 'pk' },
      { key: 'building_name', label: 'Building name', type: 'text', required: true, span: 2 },
      { key: 'building_type', label: 'Type', type: 'select', required: true,
        options: BUILDING_TYPES,
        tones: Object.fromEntries(BUILDING_TYPES.map((t) => [t, /emergency/i.test(t) ? 'coral' : /outpatient/i.test(t) ? 'sky' : /cancer|oncology/i.test(t) ? 'violet' : /surgery/i.test(t) ? 'amber' : 'accent'])) },
    ],
    columns: ['building_id', 'building_name', 'building_type'],
  });

  T('Floors', {
    label: 'Floors', singular: 'Floor', icon: 'layers', group: 'Infrastructure', pk: 'floor_id',
    display: (r, db) => `${db.label('buildings', r.building_id, true)} · F${r.floor_number}${r.floor_name ? ' · ' + r.floor_name : ''}`,
    primary: 'floor_name',
    sub: (r, db) => db.label('buildings', r.building_id, true),
    fields: [
      { key: 'floor_id', label: 'ID', type: 'pk' },
      { key: 'floor_number', label: 'Floor number', type: 'int', required: true },
      { key: 'floor_name', label: 'Floor name', type: 'text' },
      { key: 'building_id', label: 'Building', type: 'fk', ref: 'buildings', required: true, span: 2 },
    ],
    columns: ['floor_id', 'floor_name', 'floor_number', 'building_id'],
  });

  T('Departments', {
    label: 'Departments', singular: 'Department', icon: 'departments', group: 'People', pk: 'department_id',
    display: (r) => r.department_name,
    sub: (r, db) => db.label('buildings', r.building_id, true),
    primary: 'department_name',
    fields: [
      { key: 'department_id', label: 'ID', type: 'pk' },
      { key: 'department_name', label: 'Department name', type: 'text', required: true, span: 2 },
      { key: 'building_id', label: 'Building', type: 'fk', ref: 'buildings', required: true, span: 2 },
    ],
    columns: ['department_id', 'department_name', 'building_id'],
  });

  T('Room', {
    label: 'Rooms', singular: 'Room', icon: 'door', group: 'Infrastructure', pk: 'room_id',
    display: (r) => `Room ${r.room_number}`,
    sub: (r) => r.room_type,
    primary: 'room_number',
    fields: [
      { key: 'room_id', label: 'ID', type: 'pk' },
      { key: 'room_number', label: 'Room number', type: 'int', required: true },
      { key: 'room_type', label: 'Room type', type: 'select', required: true, options: ROOM_TYPES,
        tones: Object.fromEntries(ROOM_TYPES.map((t) => [t, /intensive|icu|critical|emergency/i.test(t) ? 'coral' : /operating/i.test(t) ? 'amber' : /ward/i.test(t) ? 'accent' : /clinic/i.test(t) ? 'sky' : /laboratory|x-ray|ct |mri|ultrasound/i.test(t) ? 'violet' : 'muted'])) },
      { key: 'building_id', label: 'Building', type: 'fk', ref: 'buildings', required: true },
      { key: 'floor_id', label: 'Floor', type: 'fk', ref: 'Floors', required: true, filter: { field: 'building_id', match: 'building_id' } },
    ],
    columns: ['room_id', 'room_number', 'room_type', 'building_id', 'floor_id'],
  });

  /* ---------------------------------- People ---------------------------------- */
  T('patient', {
    label: 'Patients', singular: 'Patient', icon: 'user', group: 'Clinical', pk: 'patient_id',
    display: (r) => r.patient_fullname,
    sub: (r) => r.email || r.phone || '',
    primary: 'patient_fullname', avatar: true, profile: true,
    fields: [
      { key: 'patient_id', label: 'ID', type: 'pk' },
      { key: 'patient_fullname', label: 'Full name', type: 'text', required: true, span: 2 },
      { key: 'gender', label: 'Gender', type: 'select', required: true, options: ['Male', 'Female'], tones: { Male: 'sky', Female: 'violet' } },
      { key: 'blood_type', label: 'Blood type', type: 'select', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], tones: {}, blood: true },
      { key: 'phone', label: 'Phone', type: 'phone' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'registration_date', label: 'Registered on', type: 'datetime', default: 'now', span: 2 },
    ],
    columns: ['patient_id', 'patient_fullname', 'gender', 'blood_type', 'phone', 'registration_date'],
  });

  T('employee', {
    label: 'Staff', singular: 'Employee', icon: 'users', group: 'People', pk: 'employee_id',
    display: (r) => (DOCTOR_TITLES.includes(r.job_title) ? 'Dr. ' : '') + r.employee_fullname,
    sub: (r, db) => `${r.job_title} · ${db.label('Departments', r.department_id)}`,
    primary: 'employee_fullname', avatar: true,
    fields: [
      { key: 'employee_id', label: 'ID', type: 'pk' },
      { key: 'employee_fullname', label: 'Full name', type: 'text', required: true, span: 2 },
      { key: 'job_title', label: 'Job title', type: 'select', required: true, options: JOB_TITLES },
      { key: 'department_id', label: 'Department', type: 'fk', ref: 'Departments', required: true },
      { key: 'phone', label: 'Phone', type: 'phone' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'salary', label: 'Monthly salary', type: 'money', span: 2 },
    ],
    columns: ['employee_id', 'employee_fullname', 'job_title', 'department_id', 'phone', 'salary'],
  });

  /* --------------------------------- Clinical --------------------------------- */
  T('appointment', {
    label: 'Appointments', singular: 'Appointment', icon: 'calendar', group: 'Clinical', pk: 'appointment_id',
    display: (r, db) => `${db.label('patient', r.patient_id, true)} · ${App.fmt.date(r.appointment_date)} ${App.fmt.time(r.appointment_time)}`,
    primary: 'reason',
    fields: [
      { key: 'appointment_id', label: 'ID', type: 'pk' },
      { key: 'patient_id', label: 'Patient', type: 'fk', ref: 'patient', required: true, span: 2 },
      { key: 'employee_id', label: 'Doctor', type: 'fk', ref: 'employee', required: true, span: 2, prefer: (r) => DOCTOR_TITLES.includes(r.job_title) },
      { key: 'appointment_date', label: 'Date', type: 'date', required: true, default: 'today' },
      { key: 'appointment_time', label: 'Time', type: 'time', required: true, default: '09:00' },
      { key: 'status', label: 'Status', type: 'select', required: true, options: ['Scheduled', 'Completed', 'Cancelled', 'No-show'], default: 'Scheduled',
        tones: { Scheduled: 'sky', Completed: 'accent', Cancelled: 'coral', 'No-show': 'amber' } },
      { key: 'reason', label: 'Reason for visit', type: 'text' },
    ],
    columns: ['appointment_id', 'appointment_date', 'appointment_time', 'patient_id', 'employee_id', 'reason', 'status'],
  });

  T('medicalrecord', {
    label: 'Medical Records', singular: 'Medical record', icon: 'clipboard', group: 'Clinical', pk: 'record_id',
    display: (r) => `${r.diagnosis || 'Record'} · ${App.fmt.date(r.record_date)}`,
    primary: 'diagnosis',
    fields: [
      { key: 'record_id', label: 'ID', type: 'pk' },
      { key: 'patient_id', label: 'Patient', type: 'fk', ref: 'patient', required: true, span: 2 },
      { key: 'employee_id', label: 'Doctor', type: 'fk', ref: 'employee', required: true, prefer: (r) => DOCTOR_TITLES.includes(r.job_title) },
      { key: 'record_date', label: 'Record date', type: 'date', required: true, default: 'today' },
      { key: 'appointment_id', label: 'Appointment', type: 'fk', ref: 'appointment', required: true, span: 2, filter: { field: 'patient_id', match: 'patient_id' } },
      { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', required: true, span: 2 },
      { key: 'treatment', label: 'Treatment plan', type: 'textarea', span: 2 },
    ],
    columns: ['record_id', 'record_date', 'patient_id', 'diagnosis', 'employee_id'],
  });

  T('prescription', {
    label: 'Prescriptions', singular: 'Prescription', icon: 'rx', group: 'Clinical', pk: 'prescription_id',
    display: (r, db) => `Rx-${String(r.prescription_id).padStart(4, '0')} · ${db.label('patient', r.patient_id, true)}`,
    primary: 'prescription_id',
    fields: [
      { key: 'prescription_id', label: 'ID', type: 'pk' },
      { key: 'patient_id', label: 'Patient', type: 'fk', ref: 'patient', required: true, span: 2 },
      { key: 'employee_id', label: 'Prescribed by', type: 'fk', ref: 'employee', required: true, prefer: (r) => DOCTOR_TITLES.includes(r.job_title) },
      { key: 'prescription_date', label: 'Date', type: 'date', required: true, default: 'today' },
      { key: 'record_id', label: 'Medical record', type: 'fk', ref: 'medicalrecord', required: true, span: 2, filter: { field: 'patient_id', match: 'patient_id' } },
    ],
    columns: ['prescription_id', 'prescription_date', 'patient_id', 'employee_id', 'record_id'],
  });

  T('prescriptionitem', {
    label: 'Prescription Items', singular: 'Prescription item', icon: 'list', group: 'Pharmacy & Billing', pk: 'prescriptionitem_id',
    display: (r, db) => `${db.label('medicine', r.medicine_id, true)} × ${r.quantity}`,
    primary: 'medicine_id',
    fields: [
      { key: 'prescriptionitem_id', label: 'ID', type: 'pk' },
      { key: 'prescriotion_id', label: 'Prescription', type: 'fk', ref: 'prescription', required: true, span: 2 },
      { key: 'medicine_id', label: 'Medicine', type: 'fk', ref: 'medicine', required: true, span: 2 },
      { key: 'quantity', label: 'Quantity', type: 'int', required: true, default: 1 },
      { key: 'frequency', label: 'Frequency', type: 'select', required: true,
        options: FREQUENCIES },
    ],
    columns: ['prescriptionitem_id', 'prescriotion_id', 'medicine_id', 'quantity', 'frequency'],
  });

  T('Adimission', {
    label: 'Admissions', singular: 'Admission', icon: 'bed', group: 'Clinical', pk: 'adimission_id',
    display: (r, db) => `${db.label('patient', r.patient_id, true)} · ${db.label('Room', r.room_id, true)}`,
    primary: 'admission_reason',
    fields: [
      { key: 'adimission_id', label: 'ID', type: 'pk' },
      { key: 'patient_id', label: 'Patient', type: 'fk', ref: 'patient', required: true, span: 2 },
      { key: 'employee_id', label: 'Attending doctor', type: 'fk', ref: 'employee', required: true, prefer: (r) => DOCTOR_TITLES.includes(r.job_title) },
      { key: 'room_id', label: 'Room', type: 'fk', ref: 'Room', required: true, prefer: (r) => BED_TYPES.includes(r.room_type) },
      { key: 'admission_date', label: 'Admitted on', type: 'datetime', required: true, default: 'now' },
      { key: 'discharge_date', label: 'Discharged on', type: 'datetime' },
      { key: 'status', label: 'Status', type: 'select', required: true, options: ['Admitted', 'Discharged'], default: 'Admitted',
        tones: { Admitted: 'coral', Discharged: 'accent' } },
      { key: 'admission_reason', label: 'Reason for admission', type: 'textarea', span: 2 },
    ],
    columns: ['adimission_id', 'patient_id', 'room_id', 'admission_date', 'discharge_date', 'employee_id', 'status'],
  });

  T('laboratory', {
    label: 'Laboratories', singular: 'Laboratory', icon: 'flask', group: 'Clinical', pk: 'laboratory_id',
    display: (r) => r.laboratory_name,
    sub: (r, db) => db.label('buildings', r.building_id, true),
    primary: 'laboratory_name',
    fields: [
      { key: 'laboratory_id', label: 'ID', type: 'pk' },
      { key: 'laboratory_name', label: 'Laboratory name', type: 'text', required: true, span: 2 },
      { key: 'building_id', label: 'Building', type: 'fk', ref: 'buildings', required: true },
      { key: 'floor_id', label: 'Floor', type: 'fk', ref: 'Floors', required: true, filter: { field: 'building_id', match: 'building_id' } },
      { key: 'description', label: 'Description', type: 'textarea', span: 2 },
    ],
    columns: ['laboratory_id', 'laboratory_name', 'building_id', 'floor_id', 'description'],
  });

  /* ----------------------------- Pharmacy & Billing ---------------------------- */
  T('medicine', {
    label: 'Medicines', singular: 'Medicine', icon: 'pill', group: 'Pharmacy & Billing', pk: 'medicine_id',
    display: (r) => r.medicine_name,
    sub: (r) => r.description,
    primary: 'medicine_name',
    fields: [
      { key: 'medicine_id', label: 'ID', type: 'pk' },
      { key: 'medicine_name', label: 'Medicine name', type: 'text', required: true },
      { key: 'unit_price', label: 'Unit price', type: 'money', required: true },
      { key: 'description', label: 'Description', type: 'textarea', span: 2 },
    ],
    columns: ['medicine_id', 'medicine_name', 'unit_price'],
  });

  T('invoice', {
    label: 'Invoices', singular: 'Invoice', icon: 'receipt', group: 'Pharmacy & Billing', pk: 'invoice_id',
    display: (r, db) => `INV-${String(r.invoice_id).padStart(5, '0')} · ${db.label('patient', r.patient_id, true)}`,
    primary: 'invoice_id',
    fields: [
      { key: 'invoice_id', label: 'ID', type: 'pk' },
      { key: 'patient_id', label: 'Patient', type: 'fk', ref: 'patient', required: true, span: 2 },
      { key: 'invoice_date', label: 'Invoice date', type: 'datetime', required: true, default: 'now' },
      { key: 'total_amount', label: 'Total amount', type: 'money', required: true },
      { key: 'status', label: 'Status', type: 'select', required: true, options: ['Pending', 'Paid', 'Cancelled'], default: 'Pending',
        tones: { Paid: 'accent', Pending: 'sky', Overdue: 'coral', Cancelled: 'muted' } },
      { key: 'payment_method', label: 'Payment method', type: 'select', options: PAYMENT_METHODS },
      { key: 'payment_date', label: 'Paid on', type: 'datetime', span: 2 },
    ],
    columns: ['invoice_id', 'invoice_date', 'patient_id', 'total_amount', 'payment_method', 'status'],
  });

  /* Order used for sidebar + schema page */
  const ORDER = ['patient', 'appointment', 'medicalrecord', 'prescription', 'Adimission', 'laboratory',
    'employee', 'Departments', 'medicine', 'prescriptionitem', 'invoice', 'buildings', 'Floors', 'Room'];

  /* Reverse foreign-key map: table -> [{table, field}] that point at it */
  const REFS = {};
  ORDER.forEach((t) => (REFS[t] = []));
  ORDER.forEach((t) => SCHEMA[t].fields.forEach((f) => { if (f.type === 'fk') REFS[f.ref].push({ table: t, field: f.key }); }));

  window.SCHEMA = SCHEMA;
  window.SCHEMA_ORDER = ORDER;
  window.SCHEMA_REFS = REFS;
  window.DOCTOR_TITLES = DOCTOR_TITLES;
  window.BED_TYPES = BED_TYPES;
})();
