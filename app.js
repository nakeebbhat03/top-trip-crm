// ================= SUPER ADMIN & 30-DAY ACCOUNT LOGIC =================
const SUPER_ADMIN = { email: 'admin@crm.com', password: 'admin123', role: 'admin' };
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

let agencies = JSON.parse(localStorage.getItem('crm_agencies_db')) || [];
let currentSession = JSON.parse(sessionStorage.getItem('crm_active_session')) || null;

function enforceThirtyDayExpiry() {
  const now = Date.now();
  let updated = false;
  agencies.forEach(ag => {
    if (ag.isActive && now >= ag.expiresAt) {
      ag.isActive = false;
      updated = true;
    }
  });
  if (updated) localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
}

function getDaysRemaining(expiresAt) {
  const diff = expiresAt - Date.now();
  return diff <= 0 ? 0 : Math.ceil(diff / (1000 * 60 * 60 * 24));
}

document.getElementById('login-form').addEventListener('submit', function (e) {
  e.preventDefault();
  enforceThirtyDayExpiry();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass = document.getElementById('login-pass').value.trim();
  const errEl = document.getElementById('login-error');

  if (email === SUPER_ADMIN.email && pass === SUPER_ADMIN.password) {
    currentSession = { role: 'admin', email: SUPER_ADMIN.email };
    sessionStorage.setItem('crm_active_session', JSON.stringify(currentSession));
    errEl.textContent = '';
    launchPortal();
    return;
  }

  const agency = agencies.find(a => a.email.toLowerCase() === email && a.password === pass);
  if (!agency) {
    errEl.textContent = 'Galat Email ya Password!';
    return;
  }
  if (!agency.isActive || Date.now() >= agency.expiresAt) {
    errEl.textContent = 'Aapka account deactivate ho gaya hai (30-Day validity expired). Admin se contact karein.';
    return;
  }

  currentSession = { role: 'agency', agencyId: agency.id };
  sessionStorage.setItem('crm_active_session', JSON.stringify(currentSession));
  errEl.textContent = '';
  launchPortal();
});

function logoutUser() {
  sessionStorage.removeItem('crm_active_session');
  currentSession = null;
  document.getElementById('admin-app').style.display = 'none';
  document.getElementById('agency-app').style.display = 'none';
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('login-form').reset();
}

function launchPortal() {
  enforceThirtyDayExpiry();
  if (!currentSession) return;
  document.getElementById('login-screen').style.display = 'none';

  if (currentSession.role === 'admin') {
    document.getElementById('admin-app').style.display = 'flex';
    document.getElementById('agency-app').style.display = 'none';
    renderAdminAgencies();
  } else {
    const ag = agencies.find(a => a.id === currentSession.agencyId);
    if (!ag || !ag.isActive) return logoutUser();
    document.getElementById('admin-app').style.display = 'none';
    document.getElementById('agency-app').style.display = 'flex';
    initAgencyDashboard(ag);
  }
}

// ================= ADMIN CONTROLS =================
document.getElementById('create-agency-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const name = document.getElementById('ag-name').value.trim();
  const email = document.getElementById('ag-email').value.trim().toLowerCase();
  const password = document.getElementById('ag-pass').value.trim();

  if (email === SUPER_ADMIN.email || agencies.some(a => a.email === email)) {
    alert('Ye Email pehle se registered hai!');
    return;
  }

  const now = Date.now();
  agencies.unshift({
    id: now.toString(),
    name,
    email,
    password,
    createdAt: new Date(now).toLocaleDateString('en-IN'),
    expiresAt: now + THIRTY_DAYS_MS,
    isActive: true
  });

  localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
  renderAdminAgencies();
  this.reset();
});

function toggleAgencyActive(id) {
  const ag = agencies.find(a => a.id === id);
  if (!ag) return;
  ag.isActive = !ag.isActive;
  if (ag.isActive && Date.now() >= ag.expiresAt) ag.expiresAt = Date.now() + THIRTY_DAYS_MS;
  localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
  renderAdminAgencies();
}

function renewAgency30Days(id) {
  const ag = agencies.find(a => a.id === id);
  if (!ag) return;
  ag.expiresAt = Date.now() + THIRTY_DAYS_MS;
  ag.isActive = true;
  localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
  renderAdminAgencies();
  alert(`${ag.name} ka account agle 30 din ke liye renew ho gaya hai!`);
}

function changeAgencyPassword(id) {
  const ag = agencies.find(a => a.id === id);
  if (!ag) return;
  const newPass = prompt(`${ag.name} (${ag.email}) ke liye naya password enter karein:`, ag.password);
  if (newPass && newPass.trim()) {
    ag.password = newPass.trim();
    localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
    renderAdminAgencies();
  }
}

function deleteAgency(id) {
  if (!confirm('Kya aap is agency account ko permanently delete karna chahte hain?')) return;
  agencies = agencies.filter(a => a.id !== id);
  localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
  renderAdminAgencies();
}

function renderAdminAgencies() {
  enforceThirtyDayExpiry();
  const tbody = document.getElementById('admin-agencies-table');
  if (agencies.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">Abhi tak koi Travel Agency account create nahi hua hai.</td></tr>';
    return;
  }

  tbody.innerHTML = agencies.map(ag => {
    const daysLeft = getDaysRemaining(ag.expiresAt);
    const expiryDateStr = new Date(ag.expiresAt).toLocaleDateString('en-IN');
    return `
      <tr>
        <td><strong>${ag.name}</strong></td>
        <td>${ag.email}</td>
        <td><code>${ag.password}</code></td>
        <td>${ag.createdAt}</td>
        <td>${expiryDateStr} <br><small style="color:#64748b;">(${daysLeft} days left)</small></td>
        <td><span class="badge ${ag.isActive ? 'badge-Active' : 'badge-Inactive'}">${ag.isActive ? 'Active' : 'Deactivated'}</span></td>
        <td>
          <button class="btn-sm ${ag.isActive ? 'btn-warn' : 'btn-ok'}" onclick="toggleAgencyActive('${ag.id}')">${ag.isActive ? 'Deactivate' : 'Activate'}</button>
          <button class="btn-sm btn-dl" onclick="changeAgencyPassword('${ag.id}')">Change Pass</button>
          <button class="btn-sm btn-ok" onclick="renewAgency30Days('${ag.id}')">+30 Days</button>
          <button class="btn-sm btn-del" onclick="deleteAgency('${ag.id}')">Delete</button>
        </td>
      </tr>
    `;
  }).join('');
}

// ================= ACCORDION EXPAND / COLLAPSE =================
function toggleAccordion(headerBtn) {
  const card = headerBtn.closest('.acc-card');
  if (!card) return;
  card.classList.toggle('open');
}

// ================= ITINERARY 5-STEP WIZARD NAVIGATION =================
const WIZARD_STEP_TITLES = {
  1: 'Guest & Package Details',
  2: 'Package Overview & Cover Photos',
  3: 'Day-Wise Plan',
  4: 'Select Hotels & Transport',
  5: 'Pricing & Night Breakup'
};

function goToItinStep(stepNum) {
  document.querySelectorAll('.wizard-pane').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(`itin-step-${stepNum}`);
  if (target) target.classList.add('active');

  document.getElementById('wizard-step-badge').textContent = `STEP ${stepNum} OF 5`;
  document.getElementById('wizard-step-name').textContent = WIZARD_STEP_TITLES[stepNum] || '';
  document.getElementById('wizard-bar-fill').style.width = `${(stepNum / 5) * 100}%`;

  if (stepNum === 2) renderCoverGalleryPicker();
  if (stepNum === 3) renderDaysEditor();
  if (stepNum === 4) {
    renderItinHotelCards();
    renderTransportCards();
  }
}

// ================= VEHICLE / CAR LOGO HELPER =================
const DEFAULT_FLEET_CARS = [
  'Innova Crysta',
  'Sedan Etios',
  'Dzire',
  '17 Seater Tempo Traveller',
  'Urbania 17 Seater',
  'Urbania 14 Seater',
  'Fortuner'
];

function getCarMetaAndLogo(carName) {
  const lower = (carName || '').toLowerCase();

  // Luxury Van / Urbania / Tempo Traveller SVG Logo
  if (lower.includes('traveller') || lower.includes('urbania') || lower.includes('tempo') || lower.includes('bus')) {
    const seats = lower.includes('14') ? '14 Seater Van' : '17 Seater Van';
    return {
      tag: seats,
      svg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="11" rx="2"/><path d="M2 11h20"/><path d="M7 6v5"/><path d="M12 6v5"/><path d="M17 6v5"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/></svg>`
    };
  }

  // Premium SUV / Innova Crysta / Fortuner SVG Logo
  if (lower.includes('innova') || lower.includes('crysta') || lower.includes('fortuner') || lower.includes('suv')) {
    return {
      tag: lower.includes('fortuner') ? 'Luxury 4x4 SUV' : 'Premium MUV/SUV',
      svg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l2-5h11l4 5v4h-2"/><path d="M3 13v4h2"/><path d="M7 17h8"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/><path d="M10 8v5"/></svg>`
    };
  }

  // Sedan (Etios / Dzire / Default Car) SVG Logo
  return {
    tag: 'AC Sedan (4+1)',
    svg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11l2-4h10l2 4"/><path d="M3 11h18v5h-2"/><path d="M3 16h2"/><path d="M7 16h10"/><circle cx="6.5" cy="16.5" r="2"/><circle cx="17.5" cy="16.5" r="2"/></svg>`
  };
}

// ================= AGENCY SETTINGS & BRAND STUDIO =================
let activeAgency = null;

function defaultAgencySettings(ag) {
  return {
    companyName: ag.name,
    phone: '+91 9876543210',
    website: 'www.toptripholidays.in',
    address: 'Srinagar, Jammu & Kashmir',
    primaryColor: '#0f4c3a',
    accentColor: '#f59e0b',
    logoBase64: '',
    coverPhotos: [null, null, null, null, null, null, null, null],
    dayTemplates: [
      { title: 'Arrival & Local Sightseeing', dist: '15 KM', time: '4 Hours', desc: 'Airport pickup, transfer to hotel/houseboat, Mughal Gardens & evening Shikara ride on Dal Lake.' }
    ],
    overviews: [
      { title: 'Kashmir Paradise Welcome', text: 'Rightly called Paradise on Earth, Kashmir bestows its visitors with snow-clad peaks, serene lakes, and unforgettable hospitality.' }
    ],
    tiers: ['Silver', 'Gold', 'Platinum', 'Premium Luxury'],
    regions: ['Srinagar', 'Gulmarg', 'Pahalgam', 'Sonamarg'],
    rooms: ['Standard Room', 'Deluxe Room', 'Super Deluxe', 'Luxury Suite'],
    cabs: [...DEFAULT_FLEET_CARS],
    terms: [
      'Package is subject to availability at the time of booking.',
      '50% advance payment required to confirm the reservation.'
    ],
    cancellations: [
      'Cancellation before 30 days: 10% of total package cost.',
      'Cancellation within 7 days of arrival: No refund.'
    ]
  };
}

function getAgencySettings() {
  const saved = JSON.parse(localStorage.getItem(`crm_settings_${activeAgency.id}`));
  if (!saved) return defaultAgencySettings(activeAgency);
  while (saved.coverPhotos.length < 8) {
    saved.coverPhotos.push(null);
  }
  if (!saved.cabs || saved.cabs.length === 0) {
    saved.cabs = [...DEFAULT_FLEET_CARS];
  }
  return saved;
}

function saveAgencySettingsObj(obj) {
  localStorage.setItem(`crm_settings_${activeAgency.id}`, JSON.stringify(obj));
}

function initAgencyDashboard(agency) {
  activeAgency = agency;
  const daysLeft = getDaysRemaining(agency.expiresAt);
  const st = getAgencySettings();

  document.getElementById('sidebar-agency-name').innerHTML = `${st.companyName || agency.name}<span>CRM</span>`;
  document.getElementById('sidebar-expiry-badge').textContent = `${daysLeft} Days Left`;
  document.getElementById('prof-ag-expiry-pill').textContent = `Valid Till ${new Date(agency.expiresAt).toLocaleDateString('en-IN')} (${daysLeft} Days Left)`;

  renderPastPDFs();
  renderAgencyHotels();
  renderSettingsStudio();
  initItineraryBuilder();
}

function switchAgencyTab(tabId, btn) {
  document.querySelectorAll('#agency-app .tab-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#agency-app .nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  if (btn) btn.classList.add('active');

  if (tabId === 'create-itin-tab') {
    initItineraryBuilder();
    goToItinStep(1);
  }
}

// ================= SETTINGS STUDIO FUNCTIONS =================
function renderSettingsStudio() {
  const st = getAgencySettings();

  document.getElementById('set-company-name').value = st.companyName || '';
  document.getElementById('set-company-phone').value = st.phone || '';
  document.getElementById('set-company-web').value = st.website || '';
  document.getElementById('set-company-addr').value = st.address || '';
  document.getElementById('set-primary-color').value = st.primaryColor || '#0f4c3a';
  document.getElementById('set-accent-color').value = st.accentColor || '#f59e0b';

  const logoArea = document.getElementById('studio-logo-preview');
  const delLogoBtn = document.getElementById('btn-del-logo');
  if (st.logoBase64) {
    logoArea.innerHTML = `<img src="${st.logoBase64}" alt="Logo" />`;
    delLogoBtn.style.display = 'inline-block';
  } else {
    logoArea.innerHTML = '<span>No Logo Uploaded</span>';
    delLogoBtn.style.display = 'none';
  }

  const eightGrid = document.getElementById('settings-eight-cover-grid');
  eightGrid.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const photo = st.coverPhotos[i];
    const slotDiv = document.createElement('div');
    slotDiv.className = 'photo-slot';
    if (photo) {
      slotDiv.innerHTML = `
        <img src="${photo}" alt="Cover ${i + 1}" />
        <button type="button" class="slot-del-btn" onclick="deleteCoverPhoto(${i})">×</button>
      `;
    } else {
      slotDiv.innerHTML = `
        <label style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;cursor:pointer;margin:0;">
          <input type="file" accept="image/*" onchange="uploadCoverPhoto(event, ${i})" style="display:none;" />
          <span>+ Photo ${i + 1}</span>
        </label>
      `;
    }
    eightGrid.appendChild(slotDiv);
  }

  document.getElementById('saved-day-templates-list').innerHTML = st.dayTemplates.map((d, i) => `
    <div class="saved-row-card">
      <div>
        <strong>${d.title}</strong>
        <small>📍 ${d.dist || '-'} | ⏱ ${d.time || '-'}</small>
        <small>${d.desc}</small>
      </div>
      <button type="button" class="mini-del-x" title="Delete" onclick="deleteDayTemplate(${i})">×</button>
    </div>
  `).join('');

  document.getElementById('saved-overviews-list').innerHTML = st.overviews.map((ov, i) => `
    <div class="saved-row-card">
      <div>
        <strong>${ov.title}</strong>
        <small>${ov.text}</small>
      </div>
      <button type="button" class="mini-del-x" title="Delete" onclick="deleteOverviewTemplate(${i})">×</button>
    </div>
  `).join('');

  renderChipGroup('tiers', st.tiers);
  renderChipGroup('regions', st.regions);
  renderChipGroup('rooms', st.rooms);
  renderChipGroup('cabs', st.cabs);

  renderListRowGroup('terms', st.terms);
  renderListRowGroup('cancellations', st.cancellations);
}

function saveAgencyCoreSettings() {
  const st = getAgencySettings();
  st.companyName = document.getElementById('set-company-name').value.trim();
  st.phone = document.getElementById('set-company-phone').value.trim();
  st.website = document.getElementById('set-company-web').value.trim();
  st.address = document.getElementById('set-company-addr').value.trim();
  st.primaryColor = document.getElementById('set-primary-color').value;
  st.accentColor = document.getElementById('set-accent-color').value;
  saveAgencySettingsObj(st);
  document.getElementById('sidebar-agency-name').innerHTML = `${st.companyName || activeAgency.name}<span>CRM</span>`;
}

function uploadAgencyLogo(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const st = getAgencySettings();
    st.logoBase64 = e.target.result;
    saveAgencySettingsObj(st);
    renderSettingsStudio();
  };
  reader.readAsDataURL(file);
}

function deleteAgencyLogo() {
  const st = getAgencySettings();
  st.logoBase64 = '';
  saveAgencySettingsObj(st);
  renderSettingsStudio();
}

function uploadCoverPhoto(event, idx) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const maxW = 450;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

      const st = getAgencySettings();
      st.coverPhotos[idx] = canvas.toDataURL('image/jpeg', 0.72);
      saveAgencySettingsObj(st);
      renderSettingsStudio();
      renderCoverGalleryPicker();
      renderItineraryPDF();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function deleteCoverPhoto(idx) {
  const st = getAgencySettings();
  st.coverPhotos[idx] = null;
  saveAgencySettingsObj(st);
  selectedCoverIndices = selectedCoverIndices.filter(i => i !== idx);
  renderSettingsStudio();
  renderCoverGalleryPicker();
  renderItineraryPDF();
}

function addDayTemplate() {
  const title = document.getElementById('tpl-day-title').value.trim();
  const dist = document.getElementById('tpl-day-dist').value.trim();
  const time = document.getElementById('tpl-day-time').value.trim();
  const desc = document.getElementById('tpl-day-desc').value.trim();
  if (!title) return alert('Day template title likhein.');

  const st = getAgencySettings();
  st.dayTemplates.unshift({ title, dist, time, desc });
  saveAgencySettingsObj(st);

  document.getElementById('tpl-day-title').value = '';
  document.getElementById('tpl-day-dist').value = '';
  document.getElementById('tpl-day-time').value = '';
  document.getElementById('tpl-day-desc').value = '';
  renderSettingsStudio();
}

function deleteDayTemplate(idx) {
  const st = getAgencySettings();
  st.dayTemplates.splice(idx, 1);
  saveAgencySettingsObj(st);
  renderSettingsStudio();
}

function addOverviewTemplate() {
  const title = document.getElementById('tpl-ov-title').value.trim();
  const text = document.getElementById('tpl-ov-text').value.trim();
  if (!title || !text) return alert('Overview title aur description dono likhein.');

  const st = getAgencySettings();
  st.overviews.unshift({ title, text });
  saveAgencySettingsObj(st);

  document.getElementById('tpl-ov-title').value = '';
  document.getElementById('tpl-ov-text').value = '';
  renderSettingsStudio();
}

function deleteOverviewTemplate(idx) {
  const st = getAgencySettings();
  st.overviews.splice(idx, 1);
  saveAgencySettingsObj(st);
  renderSettingsStudio();
}

function renderChipGroup(key, arr) {
  document.getElementById(`list-${key}`).innerHTML = (arr || []).map((val, idx) => `
    <span class="studio-chip">
      <span>${val}</span>
      <button type="button" class="mini-del-x" onclick="deleteChipItem('${key}', ${idx})">×</button>
    </span>
  `).join('');
}

function addChipItem(key, inputId) {
  const inp = document.getElementById(inputId);
  const val = inp.value.trim();
  if (!val) return;
  const st = getAgencySettings();
  if (!st[key].includes(val)) {
    st[key].push(val);
    saveAgencySettingsObj(st);
    renderSettingsStudio();
  }
  inp.value = '';
}

function deleteChipItem(key, idx) {
  const st = getAgencySettings();
  st[key].splice(idx, 1);
  saveAgencySettingsObj(st);
  renderSettingsStudio();
}

function renderListRowGroup(key, arr) {
  document.getElementById(`list-${key}`).innerHTML = (arr || []).map((val, idx) => `
    <div class="saved-row-card">
      <span>${val}</span>
      <button type="button" class="mini-del-x" onclick="deleteListRowItem('${key}', ${idx})">×</button>
    </div>
  `).join('');
}

function addListRowItem(key, inputId) {
  const inp = document.getElementById(inputId);
  const val = inp.value.trim();
  if (!val) return;
  const st = getAgencySettings();
  st[key].push(val);
  saveAgencySettingsObj(st);
  renderSettingsStudio();
  inp.value = '';
}

function deleteListRowItem(key, idx) {
  const st = getAgencySettings();
  st[key].splice(idx, 1);
  saveAgencySettingsObj(st);
  renderSettingsStudio();
}

// ================= HOTELS REPOSITORY MODULE =================
let selectedAmenities = [];
let selectedHotelStars = 3;
let fourPhotosArray = [null, null, null, null];

function getAgencyHotels() {
  return JSON.parse(localStorage.getItem(`crm_hotels_${activeAgency.id}`)) || [];
}

function saveAgencyHotels(list) {
  localStorage.setItem(`crm_hotels_${activeAgency.id}`, JSON.stringify(list));
}

function openAddHotelForm() {
  document.getElementById('hotel-save-form').reset();
  selectedAmenities = [];
  fourPhotosArray = [null, null, null, null];
  setHotelStar(3);
  document.querySelectorAll('#amenities-selector .amen-btn').forEach(b => b.classList.remove('selected'));
  renderChosenAmenities();
  resetPhotoSlotsUI();
  document.getElementById('add-hotel-panel').style.display = 'block';
}

function closeAddHotelForm() {
  document.getElementById('add-hotel-panel').style.display = 'none';
}

function toggleAmenity(btn, label) {
  btn.classList.toggle('selected');
  if (selectedAmenities.includes(label)) {
    selectedAmenities = selectedAmenities.filter(a => a !== label);
  } else {
    selectedAmenities.push(label);
  }
  renderChosenAmenities();
}

function addCustomAmenity() {
  const inp = document.getElementById('custom-amen-input');
  const val = inp.value.trim();
  if (!val) return;
  if (!selectedAmenities.includes(val)) {
    selectedAmenities.push(val);
    renderChosenAmenities();
  }
  inp.value = '';
}

function removeAmenity(idx) {
  const removed = selectedAmenities.splice(idx, 1)[0];
  document.querySelectorAll('#amenities-selector .amen-btn').forEach(btn => {
    if (btn.textContent.trim() === removed) btn.classList.remove('selected');
  });
  renderChosenAmenities();
}

function renderChosenAmenities() {
  document.getElementById('chosen-amenities-box').innerHTML = selectedAmenities
    .map((a, i) => `<span class="pill-tag">${a} <span onclick="removeAmenity(${i})">×</span></span>`)
    .join('');
}

function setHotelStar(starVal) {
  selectedHotelStars = starVal;
  document.querySelectorAll('#interactive-stars .rate-star').forEach(star => {
    const val = parseInt(star.dataset.val);
    star.classList.toggle('active', val <= starVal);
  });
  document.getElementById('star-label-text').textContent = `(${starVal} Star Hotel)`;
}

function uploadSlotPhoto(event, slotIndex) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const maxW = 450;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

      const compressed = canvas.toDataURL('image/jpeg', 0.72);
      fourPhotosArray[slotIndex] = compressed;
      document.getElementById(`slot-${slotIndex}`).innerHTML = `
        <input type="file" accept="image/*" onchange="uploadSlotPhoto(event, ${slotIndex})" style="display:none;" />
        <img src="${compressed}" alt="Photo ${slotIndex + 1}" />
      `;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function resetPhotoSlotsUI() {
  for (let i = 0; i < 4; i++) {
    document.getElementById(`slot-${i}`).innerHTML = `
      <input type="file" accept="image/*" onchange="uploadSlotPhoto(event, ${i})" style="display:none;" />
      <span>${i === 0 ? '+ Photo 1 (Cover)' : '+ Photo ' + (i + 1)}</span>
    `;
  }
}

document.getElementById('hotel-save-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const validPhotos = fourPhotosArray.filter(Boolean);
  const hotels = getAgencyHotels();
  hotels.unshift({
    id: Date.now().toString(),
    name: document.getElementById('h-name').value.trim(),
    landmark: document.getElementById('h-landmark').value.trim(),
    amenities: [...selectedAmenities],
    stars: selectedHotelStars,
    photos: validPhotos
  });
  saveAgencyHotels(hotels);
  closeAddHotelForm();
  renderAgencyHotels();
});

function deleteAgencyHotel(id) {
  if (!confirm('Is hotel ko delete karein?')) return;
  saveAgencyHotels(getAgencyHotels().filter(h => h.id !== id));
  renderAgencyHotels();
}

function renderAgencyHotels() {
  const hotels = getAgencyHotels();
  const container = document.getElementById('saved-hotels-container');
  if (hotels.length === 0) {
    container.innerHTML = '<div class="card"><p class="hint-text">Abhi tak koi hotel add nahi kiya gaya hai. Upar <strong>"+ Add Hotels"</strong> par click karke apna pehla hotel add karein.</p></div>';
    return;
  }

  container.innerHTML = hotels.map(h => {
    const starsStr = '★'.repeat(h.stars);
    const mainImg = h.photos[0] ? `<img src="${h.photos[0]}" alt="${h.name}" />` : `<div style="display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:0.8rem;">No Cover Photo</div>`;
    const subImgs = h.photos.slice(1, 4).map(src => `<img src="${src}" alt="Gallery" />`).join('');
    const amenitiesHtml = h.amenities.length ? `
      <div class="hotel-amen-heading">AMENITIES</div>
      <div class="hotel-pro-amens">
        ${h.amenities.map(a => `<div class="hotel-pro-amen-item"><span class="amen-check-icon">✓</span><span>${a}</span></div>`).join('')}
      </div>` : '';

    return `
      <div class="hotel-repo-card">
        <div class="hotel-card-photos">${mainImg}<div class="hotel-card-subgrid">${subImgs}</div></div>
        <div class="hotel-repo-body">
          <div class="hotel-title-row"><h4>${h.name}</h4><span class="hotel-stars-gold">${starsStr}</span></div>
          <p class="hotel-addr-text">📍 ${h.landmark}</p>
          ${amenitiesHtml}
        </div>
        <div class="hotel-repo-actions">
          <span class="hotel-ready-tag">● Saved in Repository</span>
          <button class="btn-sm btn-del" onclick="deleteAgencyHotel('${h.id}')">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

// ================= CREATE ITINERARY BUILDER (ALL 5 STEPS) =================
let itineraryDays = [];
let selectedItinHotels = [];
let selectedCoverIndices = [];
let selectedCabName = 'Innova Crysta';
let nightBreakupPoints = [];
let calculatedGrandTotal = 30000;

function getDayCalendarDate(dayIndex) {
  const startVal = document.getElementById('it-date').value;
  if (!startVal) return '';
  const parts = startVal.split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  d.setDate(d.getDate() + dayIndex);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function setExactDaysCount(targetCount) {
  const count = Math.max(1, Math.min(30, parseInt(targetCount) || 1));
  while (itineraryDays.length < count) {
    itineraryDays.push({ title: '', dist: '', time: '', desc: '' });
  }
  if (itineraryDays.length > count) {
    itineraryDays = itineraryDays.slice(0, count);
  }
  renderDaysEditor();
  renderItineraryPDF();
}

function handleDurationChange() {
  const sel = document.getElementById('it-duration-select');
  const manualBox = document.getElementById('manual-duration-box');

  if (sel.value === 'MANUAL') {
    manualBox.style.display = 'block';
    applyManualDaysCount();
  } else {
    manualBox.style.display = 'none';
    const opt = sel.options[sel.selectedIndex];
    const daysNum = parseInt(opt.dataset.days) || 5;
    setExactDaysCount(daysNum);
  }
}

function applyManualDaysCount() {
  const count = parseInt(document.getElementById('it-manual-days-count').value) || 1;
  setExactDaysCount(count);
}

function handleStartDateChange() {
  renderDaysEditor();
  renderItineraryPDF();
}

function getActiveDurationText() {
  const sel = document.getElementById('it-duration-select');
  if (sel.value === 'MANUAL') {
    return document.getElementById('it-manual-label').value.trim() || `${itineraryDays.length} Days`;
  }
  return sel.value;
}

// Step 2: Tick up to 4 Cover Photos
function renderCoverGalleryPicker() {
  const st = getAgencySettings();
  const container = document.getElementById('it-cover-gallery-picker');
  const validPhotos = st.coverPhotos
    .map((src, idx) => ({ src, idx }))
    .filter(item => Boolean(item.src));

  selectedCoverIndices = selectedCoverIndices.filter(idx => Boolean(st.coverPhotos[idx]));

  if (selectedCoverIndices.length === 0 && validPhotos.length > 0) {
    selectedCoverIndices = validPhotos.slice(0, 4).map(item => item.idx);
  }

  document.getElementById('cover-tick-counter').textContent = `${selectedCoverIndices.length} / 4 Selected`;

  if (validPhotos.length === 0) {
    container.innerHTML = '<p class="hint-text" style="grid-column:1/-1;">Abhi tak Settings mein koi cover photo upload nahi hui hai.</p>';
    return;
  }

  container.innerHTML = validPhotos.map(item => {
    const isTicked = selectedCoverIndices.includes(item.idx);
    return `
      <div class="pickable-cover-item ${isTicked ? 'ticked' : ''}" onclick="toggleTickCoverPhoto(${item.idx})">
        <img src="${item.src}" alt="Cover ${item.idx + 1}" />
        <span class="tick-badge">${isTicked ? '✓' : ''}</span>
      </div>
    `;
  }).join('');
}

function toggleTickCoverPhoto(idx) {
  if (selectedCoverIndices.includes(idx)) {
    selectedCoverIndices = selectedCoverIndices.filter(i => i !== idx);
  } else {
    if (selectedCoverIndices.length >= 4) {
      alert('Maximum 4 photos hi tick ho sakti hain. Pehle kisi ek ko untick karein.');
      return;
    }
    selectedCoverIndices.push(idx);
  }
  renderCoverGalleryPicker();
  renderItineraryPDF();
}

// Step 3: Per-Day Dropdown Auto-Fill
function fillSpecificDayFromTemplate(dayIndex, tplIndexStr) {
  if (tplIndexStr === '') return;
  const st = getAgencySettings();
  const tpl = st.dayTemplates[parseInt(tplIndexStr)];
  if (!tpl) return;

  itineraryDays[dayIndex] = { ...tpl };
  renderDaysEditor();
  renderItineraryPDF();
}

function addBlankDay() {
  itineraryDays.push({ title: '', dist: '', time: '', desc: '' });
  renderDaysEditor();
  renderItineraryPDF();
}

function removeItinDay(idx) {
  itineraryDays.splice(idx, 1);
  renderDaysEditor();
  renderItineraryPDF();
}

function renderDaysEditor() {
  const st = getAgencySettings();
  document.getElementById('days-auto-badge').textContent = `${itineraryDays.length} Days Plan`;

  const tplOptionsHtml = '<option value="">-- Fill Day from Saved Template --</option>' +
    st.dayTemplates.map((t, idx) => `<option value="${idx}">${t.title}${t.dist ? ' (' + t.dist + ')' : ''}</option>`).join('');

  document.getElementById('it-days-editor').innerHTML = itineraryDays.map((d, i) => {
    const calDate = getDayCalendarDate(i);
    return `
      <div class="day-edit-box">
        <div class="day-header-bar">
          <div>
            <strong>Day ${i + 1}</strong>
            ${calDate ? `<span class="day-date-chip">📅 ${calDate}</span>` : ''}
          </div>
          ${itineraryDays.length > 1 ? `<button type="button" class="mini-del-x" onclick="removeItinDay(${i})">×</button>` : ''}
        </div>

        <select class="per-day-tpl-select" onchange="fillSpecificDayFromTemplate(${i}, this.value)">
          ${tplOptionsHtml}
        </select>

        <input type="text" value="${d.title}" placeholder="Day ${i + 1} Title (e.g., Arrival / Sightseeing)" oninput="itineraryDays[${i}].title=this.value;renderItineraryPDF()" style="margin-bottom:6px;" />
        <div class="form-grid" style="margin-bottom:6px;">
          <input type="text" value="${d.dist}" placeholder="Distance (e.g. 52 KM)" oninput="itineraryDays[${i}].dist=this.value;renderItineraryPDF()" />
          <input type="text" value="${d.time}" placeholder="Time (e.g. 2 Hours)" oninput="itineraryDays[${i}].time=this.value;renderItineraryPDF()" />
        </div>
        <textarea rows="2" placeholder="Day ${i + 1} activities..." oninput="itineraryDays[${i}].desc=this.value;renderItineraryPDF()">${d.desc}</textarea>
      </div>
    `;
  }).join('');
}

// Step 4A: Visual Hotel Image Cards + Search Bar
function renderItinHotelCards() {
  const hotels = getAgencyHotels();
  const searchVal = (document.getElementById('it-hotel-search')?.value || '').trim().toLowerCase();
  const grid = document.getElementById('it-hotels-visual-grid');

  document.getElementById('hotels-selected-badge').textContent = `${selectedItinHotels.length} Selected`;

  const filtered = hotels.filter(h =>
    `${h.name} ${h.landmark}`.toLowerCase().includes(searchVal)
  );

  if (filtered.length === 0) {
    grid.innerHTML = '<p class="hint-text" style="grid-column:1/-1;">Koi hotel nahi mila. Pehle <strong>Hotels</strong> tab mein hotel add karein ya search change karein.</p>';
    return;
  }

  grid.innerHTML = filtered.map(h => {
    const isSelected = selectedItinHotels.includes(h.id);
    const imgHtml = h.photos && h.photos[0]
      ? `<img src="${h.photos[0]}" alt="${h.name}" />`
      : `<div class="visual-hotel-noimg">No Image</div>`;

    return `
      <div class="visual-hotel-card ${isSelected ? 'selected' : ''}" onclick="toggleVisualHotel('${h.id}')">
        ${imgHtml}
        <span class="tick-badge">${isSelected ? '✓' : ''}</span>
        <div class="visual-hotel-meta">
          <strong>${h.name} <span style="color:#f59e0b;font-size:0.8rem;">${'★'.repeat(h.stars)}</span></strong>
          <small>📍 ${h.landmark}</small>
        </div>
      </div>
    `;
  }).join('');
}

function toggleVisualHotel(id) {
  if (selectedItinHotels.includes(id)) {
    selectedItinHotels = selectedItinHotels.filter(x => x !== id);
  } else {
    selectedItinHotels.push(id);
  }
  renderItinHotelCards();
  renderItineraryPDF();
}

// Step 4B: Transport Selector Below Hotels (All Requested Cars + Custom Car Logos)
function renderTransportCards() {
  const st = getAgencySettings();
  const allCars = [...new Set([...DEFAULT_FLEET_CARS, ...(st.cabs || [])])];

  if (!allCars.includes(selectedCabName)) {
    selectedCabName = allCars[0] || 'Innova Crysta';
  }

  document.getElementById('selected-cab-badge').textContent = selectedCabName;

  document.getElementById('it-transport-logo-grid').innerHTML = allCars.map(car => {
    const meta = getCarMetaAndLogo(car);
    const isSel = selectedCabName === car;
    return `
      <div class="car-option-card ${isSel ? 'selected' : ''}" onclick="selectTransportCar('${car.replace(/'/g, "\\'")}')">
        <span class="car-logo-circle">${meta.svg}</span>
        <div class="car-option-text">
          <strong>${car}</strong>
          <small>${meta.tag}</small>
        </div>
      </div>
    `;
  }).join('');
}

function selectTransportCar(carName) {
  selectedCabName = carName;
  renderTransportCards();
  renderItineraryPDF();
}

// Step 5A: Auto-Calculate Package Pricing
function recalculatePackagePricing() {
  const adults = Math.max(0, parseInt(document.getElementById('p-adults').value) || 0);
  const child = Math.max(0, parseInt(document.getElementById('p-child').value) || 0);
  const adultRate = Math.max(0, parseFloat(document.getElementById('p-adult-rate').value) || 0);
  const childRate = Math.max(0, parseFloat(document.getElementById('p-child-rate').value) || 0);
  const extraBeds = Math.max(0, parseInt(document.getElementById('p-extrabed').value) || 0);
  const extraBedCost = Math.max(0, parseFloat(document.getElementById('p-extrabed-cost').value) || 0);
  const cnbCount = Math.max(0, parseInt(document.getElementById('p-cnb').value) || 0);
  const cnbCost = Math.max(0, parseFloat(document.getElementById('p-cnb-cost').value) || 0);

  const totalPax = adults + child;
  document.getElementById('p-total-pax').value = totalPax;

  calculatedGrandTotal = (adults * adultRate) + (child * childRate) + (extraBeds * extraBedCost) + (cnbCount * cnbCost);
  document.getElementById('p-grand-total-display').textContent = `₹${calculatedGrandTotal.toLocaleString('en-IN')}/-`;

  renderItineraryPDF();
}

// Step 5B: Night Breakup Schedule at Bottom of Step 5
function addNightBreakupPoint() {
  nightBreakupPoints.push({ location: '', nights: '1 Night' });
  renderNightBreakupList();
  renderItineraryPDF();
}

function removeNightBreakupPoint(idx) {
  nightBreakupPoints.splice(idx, 1);
  renderNightBreakupList();
  renderItineraryPDF();
}

function renderNightBreakupList() {
  const box = document.getElementById('night-breakup-list');
  if (nightBreakupPoints.length === 0) {
    box.innerHTML = '<p class="hint-text">Neeche "+ Add Route Point" par click karke night breakup add karein (e.g., Srinagar - 2 Nights).</p>';
    return;
  }

  box.innerHTML = nightBreakupPoints.map((pt, i) => `
    <div class="night-breakup-row">
      <input type="text" value="${pt.location}" placeholder="Destination (e.g., Srinagar)" oninput="nightBreakupPoints[${i}].location=this.value;renderItineraryPDF()" />
      <input type="text" value="${pt.nights}" placeholder="Nights (e.g., 2 Nights)" oninput="nightBreakupPoints[${i}].nights=this.value;renderItineraryPDF()" />
      <button type="button" class="mini-del-x" onclick="removeNightBreakupPoint(${i})">×</button>
    </div>
  `).join('');
}

function initItineraryBuilder() {
  const st = getAgencySettings();

  const dateInput = document.getElementById('it-date');
  if (!dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  document.getElementById('it-tier-select').innerHTML = st.tiers.map(t => `<option value="${t}">${t}</option>`).join('');
  document.getElementById('it-region-select').innerHTML = st.regions.map(r => `<option value="${r}">${r}</option>`).join('');
  document.getElementById('it-room-select').innerHTML = st.rooms.map(r => `<option value="${r}">${r}</option>`).join('');

  document.getElementById('it-overview-picker').innerHTML =
    '<option value="">-- Choose Saved Overview Template --</option>' +
    st.overviews.map((ov, i) => `<option value="${i}">${ov.title}</option>`).join('');

  if (!document.getElementById('it-overview-text').value && st.overviews[0]) {
    document.getElementById('it-overview-text').value = st.overviews[0].text;
  }

  if (itineraryDays.length === 0) {
    setExactDaysCount(5);
  } else {
    renderDaysEditor();
  }

  renderCoverGalleryPicker();
  renderItinHotelCards();
  renderTransportCards();
  renderNightBreakupList();
  recalculatePackagePricing();
}

function applyOverviewTemplate(idx) {
  if (idx === '') return;
  const st = getAgencySettings();
  if (st.overviews[idx]) {
    document.getElementById('it-overview-text').value = st.overviews[idx].text;
    renderItineraryPDF();
  }
}

function renderItineraryPDF() {
  const st = getAgencySettings();
  const hotels = getAgencyHotels().filter(h => selectedItinHotels.includes(h.id));

  const client = document.getElementById('it-client').value || 'Valued Guest';
  const tagline = document.getElementById('it-tagline').value || 'Explore';
  const title = document.getElementById('it-title').value || 'MAGICAL KASHMIR TOUR';
  const duration = getActiveDurationText();
  const tier = document.getElementById('it-tier-select').value || 'Premium Luxury';
  const region = document.getElementById('it-region-select').value || 'Srinagar';
  const overview = document.getElementById('it-overview-text').value || '';

  const adults = parseInt(document.getElementById('p-adults').value) || 0;
  const child = parseInt(document.getElementById('p-child').value) || 0;
  const totalPax = adults + child;
  const rooms = parseInt(document.getElementById('p-rooms').value) || 0;
  const extraBeds = parseInt(document.getElementById('p-extrabed').value) || 0;
  const cnbCount = parseInt(document.getElementById('p-cnb').value) || 0;
  const roomType = document.getElementById('it-room-select').value || 'Deluxe Room';

  const carMeta = getCarMetaAndLogo(selectedCabName);

  const chosenCoverImgs = selectedCoverIndices
    .map(idx => st.coverPhotos[idx])
    .filter(Boolean);

  const coverCollageHtml = chosenCoverImgs.length
    ? `<div class="pdf-hero-collage">${chosenCoverImgs.map(src => `<img src="${src}" />`).join('')}</div>`
    : `<div style="text-align:center;opacity:0.75;font-size:0.8rem;">Select Cover Photos in Step 2</div>`;

  const logoHtml = st.logoBase64
    ? `<div class="pdf-hero-logo-box"><img src="${st.logoBase64}" alt="Logo" /></div>`
    : `<div style="font-weight:800;font-size:1rem;margin-bottom:10px;letter-spacing:1px;">${st.companyName}</div>`;

  const daysHtml = itineraryDays.map((d, i) => {
    const calDate = getDayCalendarDate(i);
    return `
      <div class="pdf-day-card" style="border-left-color:${st.primaryColor};">
        <strong>Day ${i + 1}${calDate ? ' (' + calDate + ')' : ''}: ${d.title || 'Sightseeing & Leisure'}</strong>
        <div class="pdf-day-meta">${d.dist ? '📍 DISTANCE: ' + d.dist : ''} ${d.time ? ' &nbsp; ⏱ TIME: ' + d.time : ''}</div>
        <p style="color:#475569;">${d.desc || ''}</p>
      </div>
    `;
  }).join('');

  const validBreakups = nightBreakupPoints.filter(p => p.location.trim());
  const nightBreakupHtml = validBreakups.length
    ? `
      <h4 class="pdf-sec-heading" style="color:${st.primaryColor};">Night Breakup Schedule</h4>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        ${validBreakups.map(p => `<span style="background:#f1f5f9;border:1px solid #cbd5e1;padding:5px 12px;border-radius:6px;font-weight:700;font-size:0.78rem;">📍 ${p.location}: ${p.nights}</span>`).join('')}
      </div>
    `
    : '';

  const hotelsHtml = hotels.map(h => {
    const mainImg = h.photos[0] ? `<img src="${h.photos[0]}" />` : '';
    const subImgs = h.photos.slice(1, 4).map(s => `<img src="${s}" />`).join('');
    return `
      <div class="pdf-hotel-showcase-item">
        <div>
          <strong style="font-size:0.9rem;">${h.name}</strong> <span style="color:#f59e0b;">${'★'.repeat(h.stars)}</span>
          <div style="font-size:0.75rem;color:#64748b;margin:3px 0 8px;">📍 ${h.landmark}</div>
          <div style="font-size:0.68rem;font-weight:800;margin-bottom:4px;">AMENITIES</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px;font-size:0.72rem;">
            ${h.amenities.map(a => `<span>✔ ${a}</span>`).join('')}
          </div>
        </div>
        <div class="pdf-hotel-photos-grid">
          ${mainImg}
          ${subImgs ? `<div class="pdf-hotel-mini-3">${subImgs}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('live-pdf-sheet').innerHTML = `
    <div class="pdf-hero-banner" style="background: linear-gradient(135deg, ${st.primaryColor}, #0b1726);">
      <div>
        ${logoHtml}
        <div class="pdf-hero-tagline" style="color:${st.accentColor};">${tagline}</div>
        <div class="pdf-hero-title">${title}</div>
        <div class="pdf-hero-pill" style="background:${st.accentColor};color:#0f172a;">
          ${duration} • ${tier}
        </div>
        <div class="pdf-hero-client">PREPARED FOR: ${client.toUpperCase()}</div>
      </div>
      ${coverCollageHtml}
    </div>

    <div class="pdf-contact-strip">
      <span>📞 ${st.phone}</span>
      <span>🌐 ${st.website}</span>
      <span>🏢 ${st.companyName}</span>
    </div>

    <div class="pdf-body-pad">
      ${overview ? `<h4 class="pdf-sec-heading" style="color:${st.primaryColor};">Package Overview</h4><p style="color:#475569;">${overview}</p>` : ''}

      ${nightBreakupHtml}

      <h4 class="pdf-sec-heading" style="color:${st.primaryColor};">Day Wise Itinerary (${region})</h4>
      ${daysHtml}

      ${hotels.length ? `<h4 class="pdf-sec-heading" style="color:${st.primaryColor};">Selected Accommodation</h4>${hotelsHtml}` : ''}

      <div class="pdf-pricing-summary">
        <strong style="color:${st.primaryColor};font-size:0.9rem;">Tour Package Pricing & Transport</strong>
        <div class="pdf-price-row"><span>Total Travelers</span><strong>${totalPax} PAX (${adults} Adults, ${child} Child)</strong></div>
        <div class="pdf-price-row"><span>Room Type & Rooms</span><strong>${roomType} (${rooms} Rooms)</strong></div>
        ${extraBeds > 0 ? `<div class="pdf-price-row"><span>Extra Beds</span><strong>${extraBeds}</strong></div>` : ''}
        ${cnbCount > 0 ? `<div class="pdf-price-row"><span>Child No Bed (CNB)</span><strong>${cnbCount}</strong></div>` : ''}
        <div class="pdf-price-row">
          <span>Private Transport</span>
          <strong style="display:inline-flex;align-items:center;gap:6px;">${carMeta.svg} ${selectedCabName}</strong>
        </div>
        <div class="pdf-price-row" style="border:none;font-size:0.98rem;padding-top:8px;">
          <span>Total Package Cost</span>
          <strong style="color:${st.primaryColor};">₹${calculatedGrandTotal.toLocaleString('en-IN')}/-</strong>
        </div>
      </div>

      <div class="pdf-policies-grid">
        <div>
          <strong>Terms & Conditions</strong>
          <ul>${st.terms.map(t => `<li>${t}</li>`).join('')}</ul>
        </div>
        <div>
          <strong>Cancellation Policy</strong>
          <ul>${st.cancellations.map(c => `<li>${c}</li>`).join('')}</ul>
        </div>
      </div>
    </div>
  `;
}

// ================= EXPORT PDF & SAVE TO COLLECTION =================
function getAgencyPDFs() {
  return JSON.parse(localStorage.getItem(`crm_pdfs_${activeAgency.id}`)) || [];
}

function exportItineraryPDF() {
  const sheet = document.getElementById('live-pdf-sheet');
  const client = document.getElementById('it-client').value.trim() || 'Guest';
  const title = document.getElementById('it-title').value.trim() || 'Kashmir Package';
  const duration = getActiveDurationText();
  const tier = document.getElementById('it-tier-select').value;
  const filename = `${client.replace(/\s+/g, '_')}_Itinerary.pdf`;

  const list = getAgencyPDFs();
  list.unshift({
    id: Date.now().toString(),
    title: `${client} — ${title}`,
    meta: `${duration} • ${tier}`,
    createdAt: new Date().toLocaleString('en-IN'),
    filename,
    html: sheet.outerHTML
  });
  localStorage.setItem(`crm_pdfs_${activeAgency.id}`, JSON.stringify(list));
  renderPastPDFs();

  html2pdf().set({
    margin: 0,
    filename,
    image: { type: 'png', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(sheet).save();
}

function renderPastPDFs() {
  const list = getAgencyPDFs();
  const tbody = document.getElementById('past-pdfs-tbody');
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5">Abhi tak koi Itinerary PDF create nahi ki gayi hai.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map((pdf, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${pdf.title}</strong></td>
      <td>${pdf.meta || '-'}</td>
      <td>${pdf.createdAt}</td>
      <td>
        <button class="btn-sm btn-dl" onclick="reDownloadCollectionPDF('${pdf.id}')">Download Again</button>
        <button class="btn-sm btn-del" onclick="deleteCollectionPDF('${pdf.id}')">Delete</button>
      </td>
    </tr>
  `).join('');
}

function reDownloadCollectionPDF(id) {
  const item = getAgencyPDFs().find(p => p.id === id);
  if (!item) return;
  const box = document.createElement('div');
  box.innerHTML = item.html;
  html2pdf().set({
    margin: 0,
    filename: item.filename,
    image: { type: 'png', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(box.firstElementChild).save();
}

function deleteCollectionPDF(id) {
  if (!confirm('Is PDF ko Collection se delete karein?')) return;
  const list = getAgencyPDFs().filter(p => p.id !== id);
  localStorage.setItem(`crm_pdfs_${activeAgency.id}`, JSON.stringify(list));
  renderPastPDFs();
}

if (currentSession) launchPortal();