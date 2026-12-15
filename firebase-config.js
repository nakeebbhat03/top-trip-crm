// ================= SUPER ADMIN & 30-DAY ACCOUNT LOGIC =================
const SUPER_ADMIN = {
  email: 'admin@crm.com',
  password: 'admin123',
  role: 'admin'
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

let agencies = JSON.parse(localStorage.getItem('crm_agencies_db')) || [];
let currentSession = JSON.parse(sessionStorage.getItem('crm_active_session')) || null;

// Check & Auto-Deactivate accounts older than 30 days
function enforceThirtyDayExpiry() {
  const now = Date.now();
  let updated = false;

  agencies.forEach(ag => {
    if (ag.isActive && now >= ag.expiresAt) {
      ag.isActive = false;
      updated = true;
    }
  });

  if (updated) {
    localStorage.setItem('crm_agencies_db', JSON.stringify(agencies));
  }
}

function getDaysRemaining(expiresAt) {
  const diff = expiresAt - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// Login Handler (Email & Password)
document.getElementById('login-form').addEventListener('submit', function (e) {
  e.preventDefault();
  enforceThirtyDayExpiry();

  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass = document.getElementById('login-pass').value.trim();
  const errEl = document.getElementById('login-error');

  // 1. Super Admin Login
  if (email === SUPER_ADMIN.email && pass === SUPER_ADMIN.password) {
    currentSession = { role: 'admin', email: SUPER_ADMIN.email };
    sessionStorage.setItem('crm_active_session', JSON.stringify(currentSession));
    errEl.textContent = '';
    launchPortal();
    return;
  }

  // 2. Agency User Login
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
    if (!ag || !ag.isActive) {
      logoutUser();
      return;
    }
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
    expiresAt: now + THIRTY_DAYS_MS, // Auto-deactivate after 30 days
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
  // Agar expired account ko activate kar rahe hain toh 30 din reset kar dein
  if (ag.isActive && Date.now() >= ag.expiresAt) {
    ag.expiresAt = Date.now() + THIRTY_DAYS_MS;
  }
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
    alert('Password successfully change ho gaya!');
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
  tbody.innerHTML = '';

  if (agencies.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">Abhi tak koi Travel Agency account create nahi hua hai.</td></tr>';
    return;
  }

  agencies.forEach(ag => {
    const daysLeft = getDaysRemaining(ag.expiresAt);
    const expiryDateStr = new Date(ag.expiresAt).toLocaleDateString('en-IN');
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${ag.name}</strong></td>
      <td>${ag.email}</td>
      <td><code>${ag.password}</code></td>
      <td>${ag.createdAt}</td>
      <td>${expiryDateStr} <br><small style="color:#64748b;">(${daysLeft} days left)</small></td>
      <td><span class="badge ${ag.isActive ? 'badge-Active' : 'badge-Inactive'}">${ag.isActive ? 'Active' : 'Deactivated'}</span></td>
      <td>
        <button class="btn-sm ${ag.isActive ? 'btn-warn' : 'btn-ok'}" onclick="toggleAgencyActive('${ag.id}')">
          ${ag.isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button class="btn-sm btn-dl" onclick="changeAgencyPassword('${ag.id}')">Change Pass</button>
        <button class="btn-sm btn-ok" onclick="renewAgency30Days('${ag.id}')">+30 Days</button>
        <button class="btn-sm btn-del" onclick="deleteAgency('${ag.id}')">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ================= AGENCY USER PORTAL =================
let activeAgency = null;
let selectedAmenities = [];
let selectedHotelStars = 3;
let fourPhotosArray = [null, null, null, null];

function initAgencyDashboard(agency) {
  activeAgency = agency;
  const daysLeft = getDaysRemaining(agency.expiresAt);

  document.getElementById('sidebar-agency-name').innerHTML = `${agency.name}<span>CRM</span>`;
  document.getElementById('sidebar-expiry-badge').textContent = `${daysLeft} Days Left`;

  document.getElementById('prof-ag-name').textContent = agency.name;
  document.getElementById('prof-ag-email').textContent = agency.email;
  document.getElementById('prof-ag-expiry').textContent = `${new Date(agency.expiresAt).toLocaleDateString('en-IN')} (${daysLeft} days remaining)`;

  renderPastPDFs();
  renderAgencyHotels();
}

function switchAgencyTab(tabId, btn) {
  document.querySelectorAll('#agency-app .tab-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#agency-app .nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  if (btn) btn.classList.add('active');
}

// 1. Past Itinerary PDFs (Per Agency Account)
function getAgencyPDFs() {
  return JSON.parse(localStorage.getItem(`crm_pdfs_${activeAgency.id}`)) || [];
}

function renderPastPDFs() {
  const list = getAgencyPDFs();
  const tbody = document.getElementById('past-pdfs-tbody');
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4">Abhi tak koi Itinerary PDF create nahi ki gayi hai.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map((pdf, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${pdf.title}</strong></td>
      <td>${pdf.createdAt}</td>
      <td><button class="btn-sm btn-dl" onclick="alert('PDF ready for download')">Download PDF</button></td>
    </tr>
  `).join('');
}

// 2. Hotels Module (Exact Requested Flow)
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

// Interactive Star Rating (Tap Stars)
function setHotelStar(starVal) {
  selectedHotelStars = starVal;
  document.querySelectorAll('#interactive-stars .rate-star').forEach(star => {
    const val = parseInt(star.dataset.val);
    star.classList.toggle('active', val <= starVal);
  });
  document.getElementById('star-label-text').textContent = `(${starVal} Star Hotel)`;
}

// 4 Dedicated Photo Slots Upload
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

      const slotEl = document.getElementById(`slot-${slotIndex}`);
      slotEl.innerHTML = `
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
    const labelText = i === 0 ? '+ Photo 1 (Cover)' : `+ Photo ${i + 1}`;
    document.getElementById(`slot-${i}`).innerHTML = `
      <input type="file" accept="image/*" onchange="uploadSlotPhoto(event, ${i})" style="display:none;" />
      <span>${labelText}</span>
    `;
  }
}

document.getElementById('hotel-save-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const validPhotos = fourPhotosArray.filter(Boolean);

  const newHotel = {
    id: Date.now().toString(),
    name: document.getElementById('h-name').value.trim(),
    landmark: document.getElementById('h-landmark').value.trim(),
    amenities: [...selectedAmenities],
    stars: selectedHotelStars,
    photos: validPhotos
  };

  const hotels = getAgencyHotels();
  hotels.unshift(newHotel);
  saveAgencyHotels(hotels);

  closeAddHotelForm();
  renderAgencyHotels();
});

function deleteAgencyHotel(id) {
  if (!confirm('Is hotel ko delete karein?')) return;
  const hotels = getAgencyHotels().filter(h => h.id !== id);
  saveAgencyHotels(hotels);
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
    const mainImg = h.photos[0] ? `<img src="${h.photos[0]}" alt="${h.name}" />` : `<div style="display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:0.8rem;">No Photo</div>`;
    const subImgs = h.photos.slice(1, 4).map(src => `<img src="${src}" />`).join('');

    return `
      <div class="hotel-repo-card">
        <div class="hotel-card-photos">
          ${mainImg}
          <div class="hotel-card-subgrid">${subImgs}</div>
        </div>
        <div class="hotel-repo-body">
          <h4>${h.name} <span class="hotel-stars-gold">${starsStr}</span></h4>
          <p class="hotel-addr-text">📍 ${h.landmark}</p>
          <div class="hotel-mini-amens">
            ${h.amenities.map(a => `<span>${a}</span>`).join('')}
          </div>
        </div>
        <div class="hotel-repo-actions">
          <button class="btn-sm btn-del" onclick="deleteAgencyHotel('${h.id}')">Delete Hotel</button>
        </div>
      </div>
    `;
  }).join('');
}

// Auto-launch if session active
if (currentSession) {
  launchPortal();
}