/* =========================================================================
   AHMEDCARE · Demo data generator (deterministic, relative to today's date)
   Produces realistic, referentially-consistent rows for all 14 tables.
   ========================================================================= */
(function () {
  function generate(seedValue = 25031) {
    let s = seedValue >>> 0;
    const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const chance = (p) => rnd() < p;
    const weighted = (pairs) => { const tot = pairs.reduce((a, p) => a + p[1], 0); let r = rnd() * tot; for (const [v, w] of pairs) { if ((r -= w) <= 0) return v; } return pairs[0][0]; };
    const pad = (n) => String(n).padStart(2, '0');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const addDays = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
    const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dts = (d, h, m) => `${ds(d)} ${pad(h)}:${pad(m)}`;
    const nowH = new Date().getHours();

    const MALE = ['Ahmed', 'Mohammed', 'Ali', 'Hussein', 'Omar', 'Mustafa', 'Hassan', 'Karrar', 'Haider', 'Yousif', 'Zaid', 'Abbas', 'Ammar', 'Saif', 'Murtadha', 'Ibrahim', 'Khalid', 'Hamza', 'Ayman', 'Bilal', 'Sajjad', 'Muntadhar', 'Laith', 'Firas', 'Tariq'];
    const FEMALE = ['Zainab', 'Fatima', 'Maryam', 'Noor', 'Sara', 'Hiba', 'Rusul', 'Zahraa', 'Aya', 'Tabarak', 'Shahad', 'Rana', 'Huda', 'Dalia', 'Layla', 'Ruqaya', 'Ban', 'Mina', 'Hawraa', 'Israa', 'Sura', 'Duaa', 'Asmaa', 'Rand'];
    const LAST = ['Al-Jubouri', 'Al-Obaidi', 'Al-Saadi', 'Al-Tamimi', 'Al-Dulaimi', 'Al-Rubaie', 'Al-Khafaji', 'Al-Hashimi', 'Al-Shammari', 'Al-Bayati', 'Al-Zubaidi', 'Al-Ani', 'Al-Hilli', 'Al-Musawi', 'Al-Kubaisi', 'Al-Janabi', 'Al-Azzawi', 'Al-Karkhi', 'Al-Lami', 'Al-Kinani'];
    const person = (g) => `${pick(g === 'Male' ? MALE : FEMALE)} ${pick(MALE)} ${pick(LAST)}`;
    const phone = () => `07${pick(['70', '71', '72', '80', '81', '50', '51'])}${int(1000000, 9999999)}`;
    const email = (name) => { const p = name.toLowerCase().replace(/al-/g, '').split(' '); return `${p[0]}.${p[p.length - 1]}${int(1, 99)}@${pick(['mail.com', 'inbox.iq', 'post.net'])}`; };

    /* ---------- buildings / floors / rooms ---------- */
    const BUILDINGS = [
      ['Al-Noor Main Tower', 'Main Hospital', ['Reception & Admissions', 'Internal Medicine', 'Cardiology Suite', 'Surgery & Theatres', 'Intensive Care', 'Maternity & Pediatrics']],
      ['Cedar Outpatient Pavilion', 'Outpatient', ['Clinics A', 'Clinics B', 'Imaging & Diagnostics']],
      ['Tigris Emergency Wing', 'Emergency', ['Trauma & Triage', 'Acute Care']],
      ['Euphrates Research Center', 'Research', ['Laboratories', 'Molecular Research', 'Administration']],
    ];
    const ROOMPLAN = {
      'Reception & Admissions': [['Consultation', 4], ['Ward', 3]], 'Internal Medicine': [['Ward', 6], ['Private', 3]],
      'Cardiology Suite': [['Private', 4], ['ICU', 2], ['Consultation', 2]], 'Surgery & Theatres': [['Operating Theatre', 4], ['Recovery', 4]],
      'Intensive Care': [['ICU', 8]], 'Maternity & Pediatrics': [['Ward', 5], ['Private', 3]],
      'Clinics A': [['Consultation', 8]], 'Clinics B': [['Consultation', 7]], 'Imaging & Diagnostics': [['Imaging', 4], ['Consultation', 2]],
      'Trauma & Triage': [['Emergency Bay', 8]], 'Acute Care': [['Ward', 5], ['ICU', 2]],
      Laboratories: [['Laboratory', 4]], 'Molecular Research': [['Laboratory', 3], ['Office', 2]], Administration: [['Office', 5]],
    };
    const buildings = [], Floors = [], Room = [];
    BUILDINGS.forEach(([name, type, floors], bi) => {
      const building_id = bi + 1;
      buildings.push({ building_id, building_name: name, building_type: type });
      floors.forEach((fname, fi) => {
        const floor_id = Floors.length + 1;
        Floors.push({ floor_id, floor_number: fi + 1, floor_name: fname, building_id });
        let n = 1;
        ROOMPLAN[fname].forEach(([rt, count]) => { for (let i = 0; i < count; i++) Room.push({ room_id: Room.length + 1, room_type: rt, room_number: (fi + 1) * 100 + n++, building_id, floor_id }); });
      });
    });

    /* ---------- departments ---------- */
    const DEPTS = [['Cardiology', 1], ['Neurology', 1], ['Pediatrics', 1], ['Orthopedics', 1], ['Oncology', 1], ['Emergency Medicine', 3], ['Radiology', 2],
      ['General Surgery', 1], ['Obstetrics & Gynecology', 1], ['Internal Medicine', 1], ['Dermatology', 2], ['Pathology & Laboratory', 4], ['Pharmacy', 2], ['Administration', 4]];
    const Departments = DEPTS.map(([n, b], i) => ({ department_id: i + 1, department_name: n, building_id: b }));
    const deptId = (n) => Departments.find((d) => d.department_name === n).department_id;

    /* ---------- medicines ---------- */
    const MEDS = [
      ['Amoxicillin 500mg', 'Broad-spectrum penicillin antibiotic, capsules', 3500], ['Paracetamol 500mg', 'Analgesic and antipyretic, tablets', 1500],
      ['Ibuprofen 400mg', 'NSAID for pain and inflammation', 2500], ['Metformin 850mg', 'Oral biguanide for type 2 diabetes', 4000],
      ['Atorvastatin 20mg', 'HMG-CoA reductase inhibitor (statin)', 7500], ['Amlodipine 5mg', 'Calcium-channel blocker for hypertension', 4500],
      ['Omeprazole 20mg', 'Proton-pump inhibitor, gastro-resistant capsules', 3500], ['Salbutamol Inhaler 100mcg', 'Short-acting β2 agonist bronchodilator', 9000],
      ['Insulin Glargine 100IU/ml', 'Long-acting basal insulin, pre-filled pen', 42000], ['Azithromycin 250mg', 'Macrolide antibiotic, tablets', 8000],
      ['Ceftriaxone 1g', 'Third-generation cephalosporin, IV/IM vial', 6500], ['Losartan 50mg', 'Angiotensin II receptor blocker', 5500],
      ['Prednisolone 5mg', 'Oral corticosteroid', 2500], ['Cetirizine 10mg', 'Non-sedating antihistamine', 2000],
      ['Diclofenac 50mg', 'NSAID, enteric-coated tablets', 2500], ['Clopidogrel 75mg', 'Antiplatelet agent', 9500],
      ['Aspirin 81mg', 'Low-dose antiplatelet therapy', 1500], ['Bisoprolol 5mg', 'Cardioselective beta blocker', 5000],
      ['Levothyroxine 50mcg', 'Synthetic thyroid hormone', 4500], ['Furosemide 40mg', 'Loop diuretic', 2000],
      ['Ondansetron 4mg', 'Antiemetic, 5-HT3 antagonist', 6000], ['Pantoprazole 40mg', 'Proton-pump inhibitor', 5000],
      ['Ciprofloxacin 500mg', 'Fluoroquinolone antibiotic', 5500], ['Vitamin D3 50,000 IU', 'Cholecalciferol, weekly capsule', 6000],
      ['Ferrous Sulfate 200mg', 'Iron supplement', 2000], ['Folic Acid 5mg', 'Vitamin B9 supplement', 1500],
      ['Tramadol 50mg', 'Opioid analgesic, controlled', 4500], ['Enoxaparin 40mg', 'Low-molecular-weight heparin, injection', 14000],
      ['Dexamethasone 4mg', 'Corticosteroid, injection', 3000], ['Fluconazole 150mg', 'Azole antifungal', 3500],
      ['Hydrocortisone Cream 1%', 'Topical corticosteroid', 4000], ['Montelukast 10mg', 'Leukotriene receptor antagonist', 8500],
      ['Gabapentin 300mg', 'Anticonvulsant / neuropathic pain', 9000], ['Sumatriptan 50mg', 'Triptan for acute migraine', 11000],
      ['Isotretinoin 20mg', 'Oral retinoid for severe acne', 18000], ['Methotrexate 2.5mg', 'Antimetabolite / DMARD', 7000],
      ['Tamoxifen 20mg', 'Selective estrogen receptor modulator', 12000], ['Metronidazole 500mg', 'Nitroimidazole antibiotic', 2500],
      ['Ursodeoxycholic Acid 250mg', 'Bile acid for gallstone dissolution', 16000], ['Levetiracetam 500mg', 'Antiepileptic', 13000],
    ];
    const medicine = MEDS.map(([n, d, p], i) => ({ medicine_id: i + 1, medicine_name: n, description: d, unit_price: p }));
    const medId = (prefix) => (medicine.find((m) => m.medicine_name.startsWith(prefix)) || medicine[0]).medicine_id;

    /* ---------- clinical knowledge: dept -> reasons + [diagnosis, treatment, meds] ---------- */
    const CLIN = {
      Cardiology: { r: ['Chest discomfort', 'Blood pressure review', 'Palpitations', 'ECG follow-up', 'Shortness of breath on exertion'],
        d: [['Essential hypertension', 'Lifestyle modification, low-salt diet; start antihypertensive therapy and review in 4 weeks.', ['Amlodipine', 'Losartan']],
          ['Stable angina pectoris', 'Antianginal and antiplatelet therapy; exercise stress test scheduled.', ['Aspirin', 'Atorvastatin', 'Bisoprolol']],
          ['Atrial fibrillation', 'Rate control and anticoagulation assessment (CHA₂DS₂-VASc = 3).', ['Bisoprolol', 'Enoxaparin']],
          ['Congestive heart failure (NYHA II)', 'Diuretic therapy, fluid restriction 1.5 L/day, daily weights.', ['Furosemide', 'Bisoprolol', 'Losartan']]] },
      Neurology: { r: ['Recurrent headaches', 'Numbness in hands', 'Seizure follow-up', 'Dizziness'],
        d: [['Migraine without aura', 'Acute triptan therapy; headache diary; avoid triggers.', ['Sumatriptan', 'Paracetamol']],
          ['Peripheral neuropathy', 'Neuropathic pain management; HbA1c and B12 levels ordered.', ['Gabapentin']],
          ['Epilepsy — focal seizures', 'Continue antiepileptic therapy; EEG in 3 months; driving advice given.', ['Levetiracetam']],
          ['Tension-type headache', 'Simple analgesia, posture and stress counselling.', ['Ibuprofen']]] },
      Pediatrics: { r: ['Fever and cough', 'Ear pain', 'Vaccination visit', 'Wheezing', 'Growth check'],
        d: [['Acute otitis media', 'Oral antibiotic course for 7 days; analgesia as needed.', ['Amoxicillin', 'Paracetamol']],
          ['Viral upper respiratory infection', 'Supportive care, fluids and antipyretics; review if fever > 3 days.', ['Paracetamol']],
          ['Childhood asthma', 'Reliever inhaler with spacer; asthma action plan provided.', ['Salbutamol', 'Montelukast']],
          ['Iron-deficiency anemia', 'Oral iron supplementation for 3 months; dietary advice.', ['Ferrous', 'Folic']]] },
      Orthopedics: { r: ['Lower back pain', 'Knee pain', 'Wrist injury', 'Shoulder stiffness'],
        d: [['Lumbar disc herniation (L4–L5)', 'Physiotherapy programme, NSAIDs; MRI reviewed — no surgical indication.', ['Diclofenac', 'Gabapentin']],
          ['Knee osteoarthritis', 'Weight reduction, quadriceps strengthening, analgesia.', ['Ibuprofen', 'Paracetamol']],
          ['Distal radius fracture', 'Closed reduction and cast immobilisation for 6 weeks.', ['Tramadol', 'Paracetamol']],
          ['Rotator cuff tendinopathy', 'Physiotherapy and activity modification.', ['Diclofenac']]] },
      Oncology: { r: ['Chemotherapy review', 'Follow-up scan results', 'Fatigue and weakness'],
        d: [['Breast carcinoma — adjuvant follow-up', 'Continue hormonal therapy; mammogram in 6 months.', ['Tamoxifen']],
          ['Chemotherapy-induced nausea', 'Antiemetic prophylaxis before next cycle.', ['Ondansetron', 'Dexamethasone']],
          ['Iron-deficiency anemia (treatment-related)', 'Iron and folate supplementation; CBC in 4 weeks.', ['Ferrous', 'Folic']]] },
      'Emergency Medicine': { r: ['Acute abdominal pain', 'Fall with head injury', 'Severe flank pain', 'Allergic reaction'],
        d: [['Acute appendicitis', 'Surgical referral; IV antibiotics and NPO.', ['Ceftriaxone', 'Metronidazole']],
          ['Minor head injury', 'Neurological observation for 6 hours; head-injury advice sheet.', ['Paracetamol']],
          ['Renal colic', 'IV analgesia; CT KUB shows 4 mm distal stone — expectant management.', ['Diclofenac']],
          ['Anaphylactic reaction', 'IM adrenaline given, steroids and antihistamines; observed 6 hours.', ['Dexamethasone', 'Cetirizine']]] },
      Radiology: { r: ['Imaging review', 'Chest X-ray follow-up'], d: [['Pulmonary nodule — surveillance', 'Repeat low-dose CT in 6 months.', []], ['Normal chest imaging', 'No acute findings; discharged to GP.', []]] },
      'General Surgery': { r: ['Groin swelling', 'Right upper abdominal pain', 'Post-operative review'],
        d: [['Inguinal hernia', 'Elective laparoscopic repair listed.', ['Paracetamol']],
          ['Symptomatic cholelithiasis', 'Low-fat diet; laparoscopic cholecystectomy planned.', ['Ursodeoxycholic', 'Pantoprazole']],
          ['Post-operative wound review', 'Wound healing well; sutures removed.', []]] },
      'Obstetrics & Gynecology': { r: ['Antenatal check-up', 'Irregular cycles', 'Glucose tolerance results'],
        d: [['Routine antenatal care (24 weeks)', 'Normal growth scan; continue supplements.', ['Folic', 'Ferrous']],
          ['Polycystic ovary syndrome', 'Lifestyle intervention and insulin sensitiser.', ['Metformin']],
          ['Gestational diabetes', 'Dietitian referral; glucose monitoring 4×/day.', ['Metformin']]] },
      'Internal Medicine': { r: ['Diabetes review', 'Persistent cough with fever', 'Fatigue and weight gain', 'Heartburn'],
        d: [['Type 2 diabetes mellitus', 'Titrate oral therapy; HbA1c target < 7%; foot and eye screening.', ['Metformin', 'Atorvastatin']],
          ['Community-acquired pneumonia', 'Oral antibiotics for 7 days; chest X-ray in 6 weeks.', ['Azithromycin', 'Amoxicillin', 'Paracetamol']],
          ['Primary hypothyroidism', 'Start thyroxine; TSH recheck in 6 weeks.', ['Levothyroxine']],
          ['Gastro-oesophageal reflux disease', 'PPI for 8 weeks; avoid late meals.', ['Omeprazole']],
          ['Vitamin D deficiency', 'High-dose replacement for 8 weeks.', ['Vitamin D3']]] },
      Dermatology: { r: ['Itchy rash', 'Scaly plaques', 'Acne'],
        d: [['Atopic dermatitis', 'Emollients and topical steroid for flares.', ['Hydrocortisone', 'Cetirizine']],
          ['Psoriasis vulgaris', 'Topical therapy; consider systemic agent if > 10% BSA.', ['Methotrexate', 'Folic']],
          ['Acne vulgaris (severe nodular)', 'Oral isotretinoin with monthly monitoring.', ['Isotretinoin']],
          ['Vaginal candidiasis', 'Single-dose oral antifungal.', ['Fluconazole']]] },
    };
    const CLINICAL_DEPTS = Object.keys(CLIN);

    /* ---------- employees ---------- */
    const SAL = { 'Consultant Physician': [5200000, 6800000], 'Specialist Physician': [3800000, 5000000], 'Resident Doctor': [1800000, 2600000], Surgeon: [5500000, 7200000],
      Anesthesiologist: [4500000, 6000000], Radiologist: [4200000, 5600000], 'Head Nurse': [1600000, 2100000], Nurse: [950000, 1450000], Pharmacist: [1400000, 2000000],
      'Lab Technician': [1000000, 1500000], Receptionist: [750000, 1000000], Administrator: [1300000, 2200000] };
    const employee = [];
    const addEmp = (title, dept) => {
      const g = title.includes('Nurse') ? weighted([['Female', 8], ['Male', 2]]) : chance(0.5) ? 'Male' : 'Female';
      const name = person(g);
      const [a, b] = SAL[title];
      employee.push({ employee_id: employee.length + 1, full_name: name, phone: phone(), email: email(name).replace(/@.*/, '@ahmedcare.iq'), job_title: title, salary: Math.round((a + rnd() * (b - a)) / 5000) * 5000, department_id: deptId(dept) });
    };
    CLINICAL_DEPTS.forEach((d) => {
      if (d === 'Radiology') { addEmp('Radiologist', d); addEmp('Radiologist', d); addEmp('Resident Doctor', d); addEmp('Nurse', d); return; }
      const surgical = ['General Surgery', 'Orthopedics'].includes(d);
      addEmp(surgical ? 'Surgeon' : 'Consultant Physician', d);
      addEmp(surgical ? 'Surgeon' : 'Specialist Physician', d);
      if (chance(0.7)) addEmp('Specialist Physician', d);
      addEmp('Resident Doctor', d);
      addEmp('Head Nurse', d);
      for (let i = 0, n = int(2, 3); i < n; i++) addEmp('Nurse', d);
    });
    addEmp('Anesthesiologist', 'General Surgery'); addEmp('Anesthesiologist', 'Emergency Medicine');
    for (let i = 0; i < 4; i++) addEmp('Lab Technician', 'Pathology & Laboratory');
    addEmp('Consultant Physician', 'Pathology & Laboratory');
    for (let i = 0; i < 3; i++) addEmp('Pharmacist', 'Pharmacy');
    for (let i = 0; i < 3; i++) addEmp('Receptionist', 'Administration');
    for (let i = 0; i < 3; i++) addEmp('Administrator', 'Administration');
    const DOCS = employee.filter((e) => isDoctor(e.job_title) && e.job_title !== 'Anesthesiologist' && CLINICAL_DEPTS.includes(Departments[e.department_id - 1].department_name));
    const deptOf = (e) => Departments[e.department_id - 1].department_name;

    /* ---------- patients ---------- */
    const patient = [];
    for (let i = 0; i < 186; i++) {
      const g = chance(0.5) ? 'Male' : 'Female';
      const name = person(g);
      const back = Math.floor(Math.pow(rnd(), 1.3) * 720);
      patient.push({ patient_id: i + 1, full_name: name, phone: phone(), gender: g,
        blood_type: weighted([['O+', 34], ['A+', 28], ['B+', 20], ['AB+', 6], ['O-', 5], ['A-', 4], ['B-', 2], ['AB-', 1]]),
        registration_date: dts(addDays(-back), int(8, 17), pick([0, 10, 20, 30, 40, 50])), email: chance(0.82) ? email(name) : null });
    }
    patient.sort((a, b) => a.registration_date.localeCompare(b.registration_date)).forEach((p, i) => (p.patient_id = i + 1));
    const regDay = (p) => Math.round((new Date(p.registration_date.slice(0, 10)) - today) / 864e5);

    /* ---------- appointments ---------- */
    let appts = [];
    for (let i = 0; i < 760; i++) {
      const off = chance(0.17) ? int(1, 24) : chance(0.018) ? 0 : -Math.floor(Math.pow(rnd(), 1.1) * 362) - 1;
      const p = pick(patient);
      if (regDay(p) > off) { i--; continue; }
      const doc = pick(DOCS);
      const day = addDays(off);
      if (day.getDay() === 5 && chance(0.85)) { i--; continue; } // Fridays mostly closed
      const h = int(8, 16), m = pick([0, 30]);
      let status;
      if (off > 0) status = chance(0.92) ? 'Scheduled' : 'Cancelled';
      else if (off === 0) status = h < nowH ? (chance(0.85) ? 'Completed' : 'No-show') : 'Scheduled';
      else status = weighted([['Completed', 78], ['Cancelled', 12], ['No-show', 10]]);
      appts.push({ appointment_date: ds(day), appointment_time: `${pad(h)}:${pad(m)}`, status, reason: pick(CLIN[deptOf(doc)].r), patient_id: p.patient_id, employee_id: doc.employee_id });
    }
    appts.sort((a, b) => (a.appointment_date + a.appointment_time).localeCompare(b.appointment_date + b.appointment_time));
    const appointment = appts.map((a, i) => Object.assign({ appointment_id: i + 1 }, a));

    /* ---------- records, prescriptions, items ---------- */
    const medicalrecord = [], prescription = [], prescriptionitem = [];
    const FREQ = ['Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'At bedtime', 'As needed'];
    appointment.filter((a) => a.status === 'Completed').forEach((a) => {
      if (!chance(0.82)) return;
      const doc = employee[a.employee_id - 1];
      const [diagnosis, treatment, meds] = pick(CLIN[deptOf(doc)].d);
      const rec = { record_id: medicalrecord.length + 1, record_date: a.appointment_date, diagnosis, treatment, patient_id: a.patient_id, employee_id: a.employee_id, appointment_id: a.appointment_id };
      medicalrecord.push(rec);
      if (meds.length && chance(0.8)) {
        const rx = { prescription_id: prescription.length + 1, prescription_date: a.appointment_date, patient_id: a.patient_id, employee_id: a.employee_id, record_id: rec.record_id };
        prescription.push(rx);
        meds.forEach((mp) => {
          const id = medId(mp); const nm = medicine[id - 1].medicine_name;
          const packish = /Inhaler|Cream|Insulin|IU|1g|Enoxaparin/.test(nm);
          prescriptionitem.push({ prescriptionitem_id: prescriptionitem.length + 1, frequency: /Vitamin D3/.test(nm) ? 'Weekly' : pick(FREQ), quantity: packish ? int(1, 3) : pick([7, 10, 14, 20, 28, 30, 60]), prescription_id: rx.prescription_id, medicine_id: id });
        });
      }
    });

    /* ---------- admissions ---------- */
    const ADM_REASONS = ['Community-acquired pneumonia requiring IV antibiotics', 'Acute decompensated heart failure', 'Post-operative monitoring after laparoscopic cholecystectomy',
      'Diabetic ketoacidosis', 'Acute appendicitis — appendectomy', 'Chest pain, rule out acute coronary syndrome', 'Road traffic accident — polytrauma observation',
      'Exacerbation of COPD', 'Pre-eclampsia monitoring', 'Severe dehydration and gastroenteritis', 'Status epilepticus', 'Hip fracture — ORIF', 'Sepsis of urinary origin',
      'Elective total knee replacement', 'Febrile neutropenia after chemotherapy', 'Stroke — thrombolysis and observation'];
    const bedRooms = Room.filter((r) => window.bedType(r.room_type));
    const admission = [];
    const shuffled = bedRooms.slice().sort(() => rnd() - 0.5);
    const current = shuffled.slice(0, 31);
    for (let i = 0; i < 84; i++) {
      const p = pick(patient); const start = -int(4, 360); if (regDay(p) > start) { i--; continue; }
      const los = int(1, 12); const room = pick(bedRooms);
      admission.push({ admission_date: dts(addDays(start), int(0, 23), pick([0, 15, 30, 45])), discharge_date: dts(addDays(Math.min(start + los, -1)), int(9, 18), pick([0, 30])),
        admission_reason: pick(ADM_REASONS), status: 'Discharged', patient_id: p.patient_id, employee_id: pick(DOCS).employee_id, room_id: room.room_id });
    }
    const inBed = new Set();
    current.forEach((room) => {
      let p = pick(patient); while (inBed.has(p.patient_id)) p = pick(patient); inBed.add(p.patient_id); const start = -int(0, 9);
      admission.push({ admission_date: dts(addDays(start), start === 0 ? int(0, Math.max(0, nowH - 1)) : int(0, 23), pick([0, 15, 30, 45])), discharge_date: null,
        admission_reason: pick(ADM_REASONS), status: 'Admitted', patient_id: p.patient_id, employee_id: pick(DOCS).employee_id, room_id: room.room_id });
    });
    admission.sort((a, b) => a.admission_date.localeCompare(b.admission_date)).forEach((a, i) => (a.admission_id = i + 1));
    admission.forEach((a) => { const id = a.admission_id; delete a.admission_id; Object.assign(a, { admission_id: id }); });

    /* ---------- invoices ---------- */
    const inv = [];
    const mkInvoice = (dateStr, amount, patient_id, openOk) => {
      const d = new Date(dateStr.replace(' ', 'T'));
      const age = Math.round((today - d) / 864e5);
      let status = age > 45 ? weighted([['Paid', 95], ['Overdue', 3], ['Cancelled', 2]]) : weighted([['Paid', 62], ['Pending', 34], ['Cancelled', 4]]);
      if (status === 'Pending' && age > 30) status = 'Overdue';
      if (!openOk && status === 'Pending') status = 'Paid';
      let payment_date = null, payment_method = null;
      if (status === 'Paid') { const pd = new Date(d); const lag = Math.min(int(0, 14), Math.max(age, 0)); pd.setDate(d.getDate() + lag); payment_date = lag ? dts(pd, int(9, 17), pick([0, 15, 30, 45])) : dts(pd, Math.min(23, d.getHours() + int(0, 3)), Math.min(59, d.getMinutes() + pick([0, 5, 10, 15, 20]))); payment_method = weighted([['Cash', 40], ['Card', 25], ['Insurance', 25], ['Bank Transfer', 10]]); }
      inv.push({ invoice_date: dateStr, total_amount: amount, status, payment_date, payment_method, patient_id });
    };
    appointment.filter((a) => a.status === 'Completed').forEach((a) => {
      if (!chance(0.78)) return;
      const rx = prescription.find((p) => medicalrecord[p.record_id - 1].appointment_id === a.appointment_id);
      let amount = Math.round(int(25000, 90000) / 5000) * 5000;
      if (rx) prescriptionitem.filter((it) => it.prescription_id === rx.prescription_id).forEach((it) => (amount += medicine[it.medicine_id - 1].unit_price * Math.min(it.quantity, 3)));
      mkInvoice(`${a.appointment_date} ${a.appointment_time}`, amount, a.patient_id, true);
    });
    admission.forEach((a) => {
      if (a.status === 'Admitted') { if (chance(0.4)) mkInvoice(a.admission_date, Math.round(int(300000, 1500000) / 25000) * 25000, a.patient_id, true); return; }
      mkInvoice(a.discharge_date, Math.round(int(450000, 7500000) / 25000) * 25000, a.patient_id, true);
    });
    inv.sort((a, b) => a.invoice_date.localeCompare(b.invoice_date));
    const invoice = inv.map((x, i) => Object.assign({ invoice_id: i + 1 }, x));

    /* ---------- laboratories ---------- */
    const fl = (name) => Floors.find((f) => f.floor_name === name).floor_id;
    const LABS = [
      ['Hematology Laboratory', 'Complete blood counts, coagulation profiles and blood film review.', 'Pathology & Laboratory', 'Laboratories'],
      ['Clinical Chemistry', 'Renal, liver and lipid panels, HbA1c, electrolytes and cardiac enzymes.', 'Pathology & Laboratory', 'Laboratories'],
      ['Microbiology & Culture', 'Bacterial cultures, sensitivity testing and infection control surveillance.', 'Pathology & Laboratory', 'Laboratories'],
      ['Histopathology', 'Tissue processing, frozen sections and cytology.', 'Pathology & Laboratory', 'Laboratories'],
      ['Molecular Diagnostics (PCR)', 'PCR panels, viral loads and genetic screening.', 'Pathology & Laboratory', 'Molecular Research'],
      ['Immunology & Serology', 'Autoimmune screening, hormone assays and serological markers.', 'Internal Medicine', 'Molecular Research'],
      ['Cardiac Catheterization Lab', 'Coronary angiography and percutaneous interventions.', 'Cardiology', 'Cardiology Suite'],
      ['Imaging & Radiology Suite', 'CT, MRI, ultrasound and digital radiography.', 'Radiology', 'Imaging & Diagnostics'],
      ['Emergency Point-of-Care Lab', 'Rapid blood gases, troponin and lactate testing.', 'Emergency Medicine', 'Trauma & Triage'],
    ];
    const laboratory = LABS.map(([n, d, dep, f], i) => ({ laboratory_id: i + 1, laboratory_name: n, description: d, building_id: Floors.find((x) => x.floor_id === fl(f)).building_id, floor_id: fl(f) }));

    return { buildings, floors: Floors, department: Departments, room: Room, patient, employee, appointment, medicalrecord, prescription, prescriptionitem, admission, medicine, invoice, laboratory };
  }
  window.generateSeed = generate;
})();
