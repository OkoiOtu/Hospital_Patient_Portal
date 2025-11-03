/* script.js
   Handles:
   - section navigation
   - appointments (create, render, cancel) with localStorage
   - prescriptions list + refill request
   - lab results display
   - messages/chat (persisted) with simulated replies
   - doctors list with "Request appointment" prefilling appointment form
   - settings save + update sidebar
*/

(function () {
  // ---------- Utilities ----------
  const qs = s => document.querySelector(s);
  const qsa = s => Array.from(document.querySelectorAll(s));
  const $ = qs;

  const LS_KEYS = {
    APPTS: 'pt_appts_v1',
    MESSAGES: 'pt_msgs_v1',
    PROFILE: 'pt_profile_v1'
  };

  function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
  function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch(e){ return fallback; } }
  function formatDateTime(dateIso, time) {
    // dateIso: 'YYYY-MM-DD', time: 'HH:MM'
    if (!dateIso || !time) return '';
    const dt = new Date(`${dateIso}T${time}`);
    const opts = { weekday: 'short', month: 'short', day: 'numeric' , hour: 'numeric', minute:'2-digit' };
    return dt.toLocaleString(undefined, opts);
  }

  // ---------- App state ----------
  let appointments = load(LS_KEYS.APPTS, [
    // keep a seeded example (optional)
    { id: 'a1', doctor: 'Dr. Ifeoma Chukwu', department: 'Cardiology', date: '2025-11-06', time: '10:30', status: 'upcoming' }
  ]);
  let messages = load(LS_KEYS.MESSAGES, [
    { id: 'm1', who: 'system', text: 'Welcome to Clinic Portal! Use Messages to contact your care team.', at: Date.now() }
  ]);
  let profile = load(LS_KEYS.PROFILE, { name: 'Amaka Okoye', email: 'amaka@example.com', phone: '+2347000000000', id: 'PT-984513' });

  // ---------- Cached DOM ----------
  const navItems = qsa('.nav-item');
  const sections = qsa('.content-section');
  const menuToggle = $('#menu-toggle');

  // Appointment elements
  const apptForm = $('#appointment-form');
  const apptDoctor = $('#doctorName');
  const apptDepartment = $('#department');
  const apptDate = $('#appointmentDate');
  const apptTime = $('#appointmentTime');
  const apptList = $('#appointments-list');
  const upcomingBody = $('#upcoming-body');
  const statUpcoming = $('#stat-upcoming');
  const nextVisitDate = $('#next-visit-date');
  const nextVisitDesc = $('#next-visit-desc');

  // Prescriptions / labs
  const prescriptionList = $('#prescription-list');
  const miniPrescriptions = $('#mini-prescriptions');
  const labList = $('#lab-list');
  const miniLabs = $('#mini-labs');

  // Messages
  const chatBox = $('#chat-box');
  const messageForm = $('#message-form');
  const messageInput = $('#message-input');

  // Doctors
  const doctorListEl = $('#doctor-list');

  // Settings
  const settingsForm = $('#settings-form');
  const settingsName = $('#settings-name');
  const settingsEmail = $('#settings-email');
  const settingsPhone = $('#settings-phone');

  // Sidebar profile
  const profileNameEl = $('#profile-name');
  const profileIdEl = $('#profile-id');

  // ---------- Static data (can be replaced by API) ----------
  const prescriptionsSeed = [
    { id: 'p1', title: 'Bisoprolol 5mg', note: 'Take once daily' },
    { id: 'p2', title: 'Atorvastatin 10mg', note: 'Take at night' },
    { id: 'p3', title: 'Metformin 500mg', note: 'Twice daily' }
  ];

  const labsSeed = [
    { id: 'l1', test: 'Complete Blood Count', result: 'Normal', detail: 'All parameters within reference ranges.' },
    { id: 'l2', test: 'HbA1c', result: '6.2% (Pre-diabetes)', detail: 'Recommend lifestyle, follow-up in 3 months.' },
    { id: 'l3', test: 'Lipid Panel', result: 'LDL elevated', detail: 'Consider diet and statin therapy.' }
  ];

  const doctorsSeed = [
    { id: 'd1', name: 'Dr. Ifeoma Chukwu', dept: 'Cardiology', avatar: 'https://images.unsplash.com/photo-1607746882042-944635dfe10e?q=80&w=120&auto=format&fit=crop' },
    { id: 'd2', name: 'Dr. Ahmed Musa', dept: 'General Practice', avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?q=80&w=400&auto=format&fit=crop' },
    { id: 'd3', name: 'Dr. Laura Mensah', dept: 'Endocrinology', avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=400&auto=format&fit=crop' }
  ];

  // ---------- Rendering functions ----------
  function renderProfile() {
    profileNameEl.textContent = profile.name;
    profileIdEl.textContent = profile.id;
    $('#profile-avatar').src = profile.avatar || $('#profile-avatar').src;
    $('#settings-name').value = profile.name || '';
    $('#settings-email').value = profile.email || '';
    $('#settings-phone').value = profile.phone || '';
  }

  function renderUpcomingTable() {
    upcomingBody.innerHTML = '';
    // show up to first 6
    const sorted = appointments.slice().sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
    sorted.slice(0,6).forEach(a => {
      const tr = document.createElement('tr');

      const tdDoctor = document.createElement('td');
      tdDoctor.innerHTML = `<div class="with-avatar"><img src="${(doctorsSeed.find(d=>a.doctor && a.doctor.includes(d.name))||{}).avatar||'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=120&auto=format&fit=crop'}" alt=""><div><strong>${a.doctor}</strong><div class="muted">${a.department||''}</div></div></div>`;
      const tdDept = document.createElement('td'); tdDept.textContent = a.department || '';
      const tdDT = document.createElement('td'); tdDT.textContent = formatDateTime(a.date, a.time);
      const tdStatus = document.createElement('td'); tdStatus.innerHTML = `<span class="badge ${a.status==='done'?'done':'upcoming'}">${a.status==='done'?'Completed':'Upcoming'}</span>`;

      tr.appendChild(tdDoctor); tr.appendChild(tdDept); tr.appendChild(tdDT); tr.appendChild(tdStatus);
      upcomingBody.appendChild(tr);
    });
  }

  function renderAppointmentList() {
    apptList.innerHTML = '';
    const sorted = appointments.slice().sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
    sorted.forEach(a => {
      const li = document.createElement('li');
      li.dataset.id = a.id;
      li.innerHTML = `<div style="flex:1"><strong>${a.doctor}</strong> <div class="muted">${a.department} • ${formatDateTime(a.date,a.time)}</div></div>
                      <div style="display:flex;gap:8px">
                        <button class="small-btn ghost btn-cancel" data-id="${a.id}">Cancel</button>
                      </div>`;
      apptList.appendChild(li);
    });

    // update upcoming stat
    const upcomingCount = appointments.filter(a => a.status === 'upcoming').length;
    statUpcoming.innerHTML = `${upcomingCount} <span class="muted">appointment${upcomingCount !== 1 ? 's' : ''}</span>`;

    // update next visit info if any upcoming
    const next = appointments.filter(a=>a.status==='upcoming').slice().sort((a,b)=> (a.date+a.time).localeCompare(b.date+b.time))[0];
    if (next) {
      nextVisitDate.textContent = formatDateTime(next.date, next.time);
      nextVisitDesc.textContent = `${next.department} — ${next.doctor}`;
      $('#next-appointment').textContent = formatDateTime(next.date, next.time);
    } else {
      nextVisitDate.textContent = 'No upcoming visits';
      nextVisitDesc.textContent = '';
      $('#next-appointment').textContent = 'No upcoming appointment';
    }
  }

  function renderPrescriptions() {
    prescriptionList.innerHTML = '';
    miniPrescriptions.innerHTML = '';
    prescriptionsSeed.forEach(p => {
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>${p.title}</strong><div class="muted">${p.note}</div></div>`;
      prescriptionList.appendChild(li);

      const mini = document.createElement('li');
      mini.innerHTML = `<strong>${p.title}</strong> <span class="muted">— ${p.note}</span>`;
      miniPrescriptions.appendChild(mini);
    });
  }

  function renderLabs() {
    labList.innerHTML = '';
    miniLabs.innerHTML = '';
    labsSeed.forEach(l => {
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>${l.test}</strong><div class="muted">${l.result}</div></div><button class="small-btn ghost" data-id="${l.id}" aria-expanded="false">View</button>
                      <div class="lab-detail muted" style="display:none;margin-top:6px">${l.detail}</div>`;
      labList.appendChild(li);

      const mini = document.createElement('li');
      mini.innerHTML = `<div>${l.test} — <span class="muted">${l.result}</span></div>`;
      miniLabs.appendChild(mini);
    });
  }

  // ==========================
  // Doctor Section Enhancement (fixed integration)
  // ==========================

  // Extend your existing doctorsSeed with full info (no re-declaration)
  doctorsSeed.forEach(d => {
    // Add extra details if missing
    if (d.name === 'Dr. Ifeoma Chukwu') {
      Object.assign(d, {
        experience: '12 years',
        rating: 4.8,
        phone: '+234 801 234 5678',
        email: 'ifeoma.chukwu@clinic.com',
        bio: 'Specialist in cardiovascular diseases with a passion for patient wellness and preventive care. Focused on improving heart health through holistic treatment.'
      });
    } else if (d.name === 'Dr. Ahmed Musa') {
      Object.assign(d, {
        experience: '10 years',
        rating: 4.6,
        phone: '+234 802 345 6789',
        email: 'ahmed.musa@clinic.com',
        bio: 'Experienced general practitioner providing family care, diagnosis, and treatment for common illnesses with a patient-first approach.'
      });
    } else if (d.name === 'Dr. Laura Mensah') {
      Object.assign(d, {
        experience: '8 years',
        rating: 4.9,
        phone: '+234 803 456 7890',
        email: 'laura.mensah@clinic.com',
        bio: 'Endocrinologist focused on diabetes and metabolic health. Dedicated to empowering patients through education and personalized care plans.'
      });
    }
  });

  // Use the already declared doctorListEl (no need to redefine it)
  function renderDoctors() {
    doctorListEl.innerHTML = '';
    doctorsSeed.forEach(d => {
      const li = document.createElement('li');
      li.innerHTML = `
        <img src="${d.avatar}" alt="" style="width:52px;height:52px;border-radius:8px;object-fit:cover">
        <div style="flex:1">
          <strong>${d.name}</strong>
          <div class="muted">${d.dept}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          <button class="small-btn ghost btn-request" data-name="${d.name}" data-dept="${d.dept}">Request Appointment</button>
          <button class="small-btn btn-view" data-name="${d.name}">View</button>
        </div>
      `;
      doctorListEl.appendChild(li);
    });
  }

  // Create modal structure dynamically (once)
  const modalHTML = `
  <div class="modal-overlay" id="doctorModalOverlay"></div>
  <div class="modal" id="doctorModal">
    <div class="modal-header">
      <h2 id="doctorName"></h2>
      <button id="closeDoctorModal" class="close-btn">&times;</button>
    </div>
    <div class="modal-body">
      <img id="doctorAvatar" src="" alt="" class="doctor-avatar">
      <p><strong>Department:</strong> <span id="doctorDept"></span></p>
      <p><strong>Experience:</strong> <span id="doctorExperience"></span></p>
      <p><strong>Rating:</strong> ⭐ <span id="doctorRating"></span></p>
      <p><strong>Phone:</strong> <span id="doctorPhone"></span></p>
      <p><strong>Email:</strong> <span id="doctorEmail"></span></p>
      <p id="doctorBio" class="muted"></p>
      <button id="bookWithDoctor" class="btn-primary">Book Appointment</button>
    </div>
  </div>
  `;
  document.body.insertAdjacentHTML('beforeend', modalHTML);

  // Modal refs
  const doctorModal = document.getElementById('doctorModal');
  const overlay = document.getElementById('doctorModalOverlay');
  const closeBtn = document.getElementById('closeDoctorModal');
  const bookBtn = document.getElementById('bookWithDoctor');

  // Modal display logic
  function showDoctorModal(doctor) {
    $('#doctorName').textContent = doctor.name;
    $('#doctorAvatar').src = doctor.avatar;
    $('#doctorDept').textContent = doctor.dept;
    $('#doctorExperience').textContent = doctor.experience;
    $('#doctorRating').textContent = doctor.rating;
    $('#doctorPhone').textContent = doctor.phone;
    $('#doctorEmail').textContent = doctor.email;
    $('#doctorBio').textContent = doctor.bio;

    doctorModal.classList.add('active');
    overlay.classList.add('active');

    // booking button
    bookBtn.onclick = () => {
      apptDoctor.value = doctor.name;
      apptDepartment.value = doctor.dept;
      doctorModal.classList.remove('active');
      overlay.classList.remove('active');
      showSection('appointments');
      setTimeout(() => apptDate.focus(), 200);
    };
  }

  // Listen for doctor view clicks
  doctorListEl.addEventListener('click', e => {
    const btn = e.target.closest('.btn-view');
    if (!btn) return;
    const docName = btn.dataset.name;
    const doc = doctorsSeed.find(d => d.name === docName);
    if (doc) showDoctorModal(doc);
  });

  // Close modal
  [closeBtn, overlay].forEach(el => el.addEventListener('click', () => {
    doctorModal.classList.remove('active');
    overlay.classList.remove('active');
  }));


  function renderMessages() {
    chatBox.innerHTML = '';
    messages.slice().forEach(m => {
      const div = document.createElement('div');
      div.classList.add('chat-message', m.who === 'user' ? 'user' : 'system');
      div.textContent = m.text;
      chatBox.appendChild(div);
    });
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  // ---------- Event handlers ----------
  function attachNavHandlers() {
    navItems.forEach(item => {
      item.addEventListener('click', ev => {
        ev.preventDefault();
        const target = item.dataset.section;
        if (!target) return;
        showSection(target);

        // close mobile sidebar if open
        if (menuToggle && menuToggle.checked) menuToggle.checked = false;
      });
    });

    // header icon that targets messages (for convenience)
    qsa('.header-icons .icon-btn').forEach(btn=>{
      btn.addEventListener('click', (e)=>{
        const trg = btn.dataset.section;
        if (trg) showSection(trg);
      });
    });

    // "See all" links with data-section
    qsa('[data-section]').forEach(el=>{
      el.addEventListener('click', (e)=>{
        const target = el.dataset.section;
        if (target) { e.preventDefault(); showSection(target); }
      });
    });
  }

  function showSection(id) {
    sections.forEach(s => s.classList.remove('active-section'));
    const dest = document.getElementById(id);
    if (dest) dest.classList.add('active-section');

    // update active nav item
    navItems.forEach(n => n.classList.toggle('active', n.dataset.section === id));
  }

  function attachAppointmentHandlers() {
    if (!apptForm) return;

    apptForm.addEventListener('submit', ev => {
      ev.preventDefault();
      const doctor = apptDoctor.value.trim();
      const department = apptDepartment.value.trim();
      const date = apptDate.value;
      const time = apptTime.value;
      if (!doctor || !department || !date || !time) {
        alert('Please fill all appointment fields.');
        return;
      }
      const id = 'a' + Date.now();
      const appt = { id, doctor, department, date, time, status: 'upcoming' };
      appointments.push(appt);
      save(LS_KEYS.APPTS, appointments);
      renderAppointmentList();
      renderUpcomingTable();
      apptForm.reset();
      alert('✅ Appointment booked');
      // go to dashboard (optional)
      showSection('appointments');
    });

    // clear appt button
    $('#clear-appt').addEventListener('click', () => apptForm.reset());

    // cancel appointment (event delegation)
    apptList.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-cancel');
      if (!btn) return;
      const id = btn.dataset.id;
      if (!confirm('Cancel this appointment?')) return;
      appointments = appointments.filter(a => a.id !== id);
      save(LS_KEYS.APPTS, appointments);
      renderAppointmentList(); renderUpcomingTable();
    });
  }

  function attachPrescriptionHandlers() {
    $('#request-refill').addEventListener('click', () => {
      alert('Refill request sent to pharmacy. (Demo)');
    });
  }

  function attachLabHandlers() {
    // toggle lab detail
    labList.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const li = btn.closest('li');
      const detail = li.querySelector('.lab-detail');
      if (!detail) return;
      const shown = detail.style.display !== 'none';
      detail.style.display = shown ? 'none' : 'block';
      btn.textContent = shown ? 'View' : 'Hide';
    });
  }

  function attachMessageHandlers() {
    messageForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = messageInput.value.trim();
      if (!text) return;
      const msg = { id: 'm' + Date.now(), who: 'user', text, at: Date.now() };
      messages.push(msg);
      save(LS_KEYS.MESSAGES, messages);
      renderMessages();
      messageInput.value = '';

      // simulate reply
      setTimeout(() => {
        const reply = { id: 'm' + (Date.now()+1), who: 'system', text: "Doctor: Thank you. We'll review and respond within 24 hours.", at: Date.now() };
        messages.push(reply);
        save(LS_KEYS.MESSAGES, messages);
        renderMessages();
      }, 900);
    });

    $('#clear-chat').addEventListener('click', () => {
      if (!confirm('Clear all messages?')) return;
      messages = [];
      save(LS_KEYS.MESSAGES, messages);
      renderMessages();
    });
  }

  function attachDoctorHandlers() {
    // request appointment buttons inside doctors list
    doctorListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-request');
      if (!btn) return;
      const name = btn.dataset.name;
      const dept = btn.dataset.dept;
      // prefill appointment form and navigate to appointments
      apptDoctor.value = name;
      apptDepartment.value = dept;
      showSection('appointments');
      // focus date field
      setTimeout(()=> apptDate.focus(), 120);
    });
  }

  function attachSettingsHandlers() {
    settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      profile.name = settingsName.value.trim() || profile.name;
      profile.email = settingsEmail.value.trim() || profile.email;
      profile.phone = settingsPhone.value.trim() || profile.phone;
      save(LS_KEYS.PROFILE, profile);
      renderProfile();
      alert('✅ Settings saved');
    });
  }

  // ---------- Init ----------
  function init() {
    renderProfile();
    renderUpcomingTable();
    renderAppointmentList();
    renderPrescriptions();
    renderLabs();
    renderDoctors();
    renderMessages();

    attachNavHandlers();
    attachAppointmentHandlers();
    attachPrescriptionHandlers();
    attachLabHandlers();
    attachMessageHandlers();
    attachDoctorHandlers();
    attachSettingsHandlers();

    // ensure dashboard visible on load
    showSection('dashboard');
  }

  // run
  document.addEventListener('DOMContentLoaded', init);
})();
