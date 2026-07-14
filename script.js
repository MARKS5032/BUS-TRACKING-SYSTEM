// ================================================================
// ==================== BUS TRACK PRO – MAIN LOGIC ================
// ================================================================

// ---------- GLOBAL STATE ----------
let currentUser = null;
let map, markers = [];
let busPaths = [];
let animationFrame;
let mapInitialized = false;
let userLocationMarker = null;
let driverLocationMarker = null;
let driverWatchId = null;
let passengerTrackingInterval = null;
let isSharing = false;
let demoBusesVisible = true;
let currentAdminTab = 'manageUsers';
let notificationInterval = null;
let selectedPaymentMethod = 'mpesa';

console.log("✅ BusTrack Pro loaded");

// ---------- PAGE SWITCHING ----------
function showPage(pageId) {
  console.log("➡️ showPage:", pageId);
  const protectedPages = ['page-passenger', 'page-driver', 'page-admin'];
  if (protectedPages.includes(pageId) && !currentUser) {
    alert('Please login first to access your dashboard.');
    pageId = 'page-login';
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(pageId);
  if (target) target.classList.add('active');

  if (pageId === 'page-login') clearLoginFields();
  if (pageId === 'page-admin') renderAdminContent();
  if (pageId === 'page-register') clearRegistrationForm();
  if (pageId === 'page-profile') loadProfileData();
  if (pageId === 'page-passenger') { 
    refreshPassengerData(); 
    renderAvailableRoutes();
    startNotificationPolling();
  }
  if (pageId === 'page-driver') {
    refreshDriverData();
    renderCompanyOverview();
  }

  document.getElementById('navLinks').classList.remove('active');
  if (pageId === 'page-map' && map) setTimeout(() => map.invalidateSize(), 200);
  updateNavbar();
}

function toggleMenu() {
  document.getElementById('navLinks').classList.toggle('active');
}

// ---------- NAVBAR ----------
function updateNavbar() {
  const isLoggedIn = currentUser !== null;
  const role = isLoggedIn ? currentUser.role : null;

  document.querySelectorAll('.nav-public').forEach(el => el.style.display = '');
  document.querySelectorAll('.nav-auth').forEach(el => el.style.display = isLoggedIn ? 'none' : '');
  document.querySelectorAll('.nav-user').forEach(el => el.style.display = isLoggedIn ? '' : 'none');

  document.querySelectorAll('.nav-passenger, .nav-driver, .nav-admin').forEach(el => el.style.display = 'none');
  if (isLoggedIn) {
    if (role === 'passenger') document.querySelector('.nav-passenger').style.display = '';
    else if (role === 'driver') document.querySelector('.nav-driver').style.display = '';
    else if (role === 'admin') document.querySelector('.nav-admin').style.display = '';

    document.getElementById('userNameDisplay').textContent = `${currentUser.name} (${role})`;
    const avatar = document.getElementById('userAvatar');
    if (currentUser.image && currentUser.image.startsWith('data:image')) {
      avatar.src = currentUser.image;
    } else {
      avatar.src = 'images/logo-gold.png';
    }
    avatar.style.display = 'block';
  } else {
    document.getElementById('userNameDisplay').textContent = '';
    document.getElementById('userAvatar').src = '';
  }
}

// ---------- PASSWORD TOGGLE ----------
function togglePasswordVisibility(fieldId) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  const eyeIcon = field.parentElement.querySelector('i');
  if (field.type === 'password') {
    field.type = 'text';
    eyeIcon.className = 'fas fa-eye-slash';
  } else {
    field.type = 'password';
    eyeIcon.className = 'fas fa-eye';
  }
}

// ---------- IMAGE PREVIEW (Registration) ----------
function previewImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const preview = document.getElementById('profilePreview');
    const placeholder = document.getElementById('profilePlaceholder');
    if (preview && placeholder) {
      preview.src = e.target.result;
      preview.style.display = 'block';
      placeholder.style.display = 'none';
    }
  };
  reader.readAsDataURL(file);
}

// ---------- CLEAR LOGIN FIELDS ----------
function clearLoginFields() {
  document.getElementById('loginEmail').value = '';
  document.getElementById('loginPassword').value = '';
}

// ---------- CLEAR REGISTRATION FORM ----------
function clearRegistrationForm() {
  document.getElementById('regName').value = '';
  document.getElementById('regEmail').value = '';
  document.getElementById('regPhone').value = '';
  document.getElementById('regRole').value = '';
  document.getElementById('regCompany').value = '';
  document.getElementById('regPassword').value = '';
  document.getElementById('regConfirm').value = '';
  const fileInput = document.getElementById('profileImage');
  if (fileInput) fileInput.value = '';
  const preview = document.getElementById('profilePreview');
  const placeholder = document.getElementById('profilePlaceholder');
  if (preview) { preview.src = ''; preview.style.display = 'none'; }
  if (placeholder) placeholder.style.display = 'block';
}

// ---------- REGISTER ----------
function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const role = document.getElementById('regRole').value;
  const company = document.getElementById('regCompany').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirm = document.getElementById('regConfirm').value;
  const imageFile = document.getElementById('profileImage').files[0];

  if (!/^[A-Za-zÀ-ÿ\s\-']+$/.test(name)) { alert('❌ Name: letters, spaces, hyphens only.'); return; }
  if (!/^\S+@\S+\.\S+$/.test(email)) { alert('❌ Invalid email.'); return; }
  if (!/^[\+\d\s\-\(\)]{7,20}$/.test(phone)) { alert('❌ Phone: digits, spaces, +, -, ().'); return; }
  if (!role) { alert('❌ Select a role.'); return; }
  if (!company && (role === 'admin' || role === 'driver')) { alert('❌ Admins and drivers must specify a company.'); return; }
  const strongPwdRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
  if (!strongPwdRegex.test(password)) { alert('❌ Password: min 8 chars, uppercase, lowercase, digit, special.'); return; }
  if (password !== confirm) { alert('❌ Passwords do not match.'); return; }

  let imageData = '';
  if (imageFile) {
    const reader = new FileReader();
    reader.onload = function(ev) {
      imageData = ev.target.result;
      completeRegistration(name, email, phone, role, company, password, imageData);
    };
    reader.readAsDataURL(imageFile);
  } else {
    completeRegistration(name, email, phone, role, company, password, '');
  }
}

function completeRegistration(name, email, phone, role, company, password, imageData) {
  const users = JSON.parse(localStorage.getItem('bustrack_users') || '[]');
  if (users.find(u => u.email === email)) { alert('❌ Email already registered.'); return; }
  const newUser = { name, email, phone, role, company, password, image: imageData };
  users.push(newUser);
  localStorage.setItem('bustrack_users', JSON.stringify(users));

  currentUser = { name, email, phone, role, company, image: imageData };
  localStorage.setItem('bustrack_current_user', JSON.stringify(currentUser));

  alert(`✅ Registration successful! Welcome ${name} (${role})`);
  clearRegistrationForm();
  redirectToDashboard(role);
}

// ---------- LOGIN ----------
function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  if (!email || !password) { alert('Please enter email and password.'); return; }
  const users = JSON.parse(localStorage.getItem('bustrack_users') || '[]');
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) { alert('❌ Invalid email or password.'); return; }

  const role = user.role ? user.role.toLowerCase() : 'passenger';
  currentUser = {
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: role,
    company: user.company || 'None',
    image: user.image || ''
  };
  localStorage.setItem('bustrack_current_user', JSON.stringify(currentUser));

  alert(`✅ Welcome back, ${user.name}!`);
  redirectToDashboard(role);
}

// ---------- LOGOUT ----------
function logout() {
  if (isSharing) stopSharingLocation();
  if (notificationInterval) clearInterval(notificationInterval);
  currentUser = null;
  localStorage.removeItem('bustrack_current_user');
  localStorage.removeItem('driver_live_location');
  clearLoginFields();
  clearRegistrationForm();
  updateNavbar();
  showPage('page-home');
  alert('You have been logged out.');
}

// ---------- REDIRECT TO DASHBOARD ----------
function redirectToDashboard(role) {
  const r = role ? role.toLowerCase() : 'passenger';
  let pageId;
  if (r === 'passenger') pageId = 'page-passenger';
  else if (r === 'driver') pageId = 'page-driver';
  else if (r === 'admin') pageId = 'page-admin';
  else pageId = 'page-passenger';

  if (currentUser) {
    const img = currentUser.image || 'images/logo-gold.png';
    if (r === 'passenger') {
      document.getElementById('passengerName').textContent = currentUser.name;
      document.getElementById('passengerAvatar').src = img;
      refreshPassengerData();
      renderAvailableRoutes();
      startNotificationPolling();
    } else if (r === 'driver') {
      document.getElementById('driverName').textContent = currentUser.name;
      document.getElementById('driverAvatar').src = img;
      refreshDriverData();
      renderCompanyOverview();
    } else if (r === 'admin') {
      document.getElementById('adminName').textContent = currentUser.name;
      document.getElementById('adminAvatar').src = img;
      renderAdminContent();
    }
  }
  loadProfileData();
  updateNavbar();
  showPage(pageId);
}

// ================================================================
// ==================== PASSENGER FUNCTIONS =======================
// ================================================================

function refreshPassengerData() {
  const bookings = JSON.parse(localStorage.getItem('bustrack_bookings') || '[]');
  const userBookings = bookings.filter(b => b.passenger === currentUser.email);
  const upcoming = userBookings.filter(b => new Date(b.date + 'T' + b.time) > new Date());
  const history = userBookings.filter(b => new Date(b.date + 'T' + b.time) <= new Date());

  document.getElementById('upcomingTrips').innerHTML = upcoming.length === 0 ?
    '<p>No upcoming trips.</p>' :
    upcoming.map(b => `<p>🚌 ${b.route} – ${b.date} at ${b.time} ${b.paid ? '<span style="color:#2ecc71;">✅ Paid</span>' : '<span style="color:#e74c3c;">❌ Unpaid</span>'}</p>`).join('');
  document.getElementById('bookingHistory').innerHTML = history.length === 0 ?
    '<p>No history.</p>' :
    history.map(b => `<p>📅 ${b.route} – ${b.date} at ${b.time} ${b.paid ? '<span style="color:#2ecc71;">✅ Paid</span>' : '<span style="color:#e74c3c;">❌ Unpaid</span>'}</p>`).join('');
}

// NEW: Render Available Routes (with search)
function renderAvailableRoutes() {
  const container = document.getElementById('availableRoutesList');
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  const users = JSON.parse(localStorage.getItem('bustrack_users') || '[]');
  const search = document.getElementById('routeSearch')?.value.toLowerCase() || '';

  if (routes.length === 0) {
    container.innerHTML = '<p style="color:#8892b0;">No routes available yet.</p>';
    return;
  }

  // Filter routes based on search (company or route name)
  const filtered = routes.filter(r => {
    const companyName = users.find(u => u.company === r.company)?.company || r.company;
    return r.name.toLowerCase().includes(search) || (companyName && companyName.toLowerCase().includes(search));
  });

  if (filtered.length === 0) {
    container.innerHTML = '<p style="color:#8892b0;">No matching routes found.</p>';
    return;
  }

  container.innerHTML = filtered.map(r => `
    <div class="route-item">
      <div class="route-info">
        <strong>${r.name}</strong> 
        <span style="color:#a8b2d1; font-size:0.8rem;">(${r.company || 'Unknown'})</span><br>
        <span style="color:#a8b2d1; font-size:0.75rem;">Departure: ${r.departureDate || 'N/A'} at ${r.departureTime || 'N/A'} | Fare: KSh ${r.fare || '0'}</span>
      </div>
      <button class="route-book-btn" onclick="quickBook('${r.name}')">Book</button>
    </div>
  `).join('');
}

// Quick Book from Available Routes
function quickBook(routeName) {
  const parts = routeName.split(' → ');
  if (parts.length === 2) {
    document.getElementById('bookFrom').value = parts[0];
    document.getElementById('bookTo').value = parts[1];
    updatePrice();
    showPage('page-book');
  } else {
    alert('Invalid route format.');
  }
}

function trackBookedBus() {
  if (!currentUser || currentUser.role !== 'passenger') { alert('Please login as a passenger.'); return; }
  const driverData = JSON.parse(localStorage.getItem('driver_live_location') || '{"sharing":false}');
  if (!driverData.sharing) { alert('🚫 No driver is sharing location right now.'); return; }
  showPage('page-map');
  clearDemoBuses();
  document.getElementById('mapStatusMessage').innerText = '📍 Tracking your booked bus in real-time!';

  const busIcon = L.divIcon({
    className: 'bus-marker',
    html: `<div style="background: radial-gradient(circle at 30% 30%, #F9D423, #D4A017); width:34px; height:34px; border-radius:50%; border:3px solid #0A192F; box-shadow: 0 0 30px rgba(212,160,23,0.9); display:flex; align-items:center; justify-content:center; color:#0A192F; font-weight:900; font-size:16px;">🚌</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  });

  if (!driverLocationMarker) {
    driverLocationMarker = L.marker([driverData.lat, driverData.lng], { icon: busIcon }).addTo(map).bindPopup('🚌 Your Booked Bus (Live)');
  } else {
    driverLocationMarker.setLatLng([driverData.lat, driverData.lng]);
    driverLocationMarker.setIcon(busIcon);
  }
  map.setView([driverData.lat, driverData.lng], 15);
  document.getElementById('busCount').innerText = '1';

  if (passengerTrackingInterval) clearInterval(passengerTrackingInterval);
  passengerTrackingInterval = setInterval(() => {
    const newData = JSON.parse(localStorage.getItem('driver_live_location') || '{"sharing":false}');
    if (!newData.sharing) {
      alert('⚠️ Driver stopped sharing. Tracking ended.');
      clearInterval(passengerTrackingInterval);
      passengerTrackingInterval = null;
      document.getElementById('mapStatusMessage').innerText = 'Driver stopped sharing.';
      restoreDemoBuses();
      return;
    }
    if (driverLocationMarker) {
      driverLocationMarker.setLatLng([newData.lat, newData.lng]);
      driverLocationMarker.getPopup().setContent(`🚌 Your Booked Bus (Live)<br><small>Updated: ${new Date().toLocaleTimeString()}</small>`);
    }
  }, 2000);
}

// ================================================================
// ==================== DRIVER FUNCTIONS ==========================
// ================================================================

function refreshDriverData() {
  const assignments = JSON.parse(localStorage.getItem('bustrack_assignments') || '[]');
  const myAssign = assignments.find(a => a.driverEmail === currentUser.email);
  if (myAssign) {
    document.getElementById('driverBus').textContent = myAssign.busNumber;
    document.getElementById('driverRoute').textContent = myAssign.route;
    const bookings = JSON.parse(localStorage.getItem('bustrack_bookings') || '[]');
    document.getElementById('driverPassengers').textContent = bookings.filter(b => b.route === myAssign.route).length;
  } else {
    document.getElementById('driverBus').textContent = 'Not assigned';
    document.getElementById('driverRoute').textContent = 'Not assigned';
    document.getElementById('driverPassengers').textContent = '0';
  }
}

// NEW: Render Company Overview for Drivers
function renderCompanyOverview() {
  const container = document.getElementById('companyOverview');
  if (!currentUser || !currentUser.company) {
    container.innerHTML = '<p style="color:#8892b0;">No company assigned.</p>';
    return;
  }
  const company = currentUser.company;
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]').filter(r => r.company === company);
  const buses = JSON.parse(localStorage.getItem('bustrack_buses') || '[]').filter(b => b.company === company);

  let html = '';
  if (routes.length === 0 && buses.length === 0) {
    html = '<p style="color:#8892b0;">No routes or buses found for your company.</p>';
  } else {
    if (buses.length > 0) {
      html += `<p><strong>🚌 Buses:</strong> ${buses.map(b => b.number).join(', ') || 'None'}</p>`;
    }
    if (routes.length > 0) {
      html += `<p><strong>🗺️ Routes:</strong></p><ul style="list-style:none; padding-left:10px;">`;
      routes.forEach(r => {
        html += `<li style="padding:4px 0; border-bottom:1px solid rgba(212,160,23,0.1);">
          ${r.name} – Departure: ${r.departureDate || 'N/A'} ${r.departureTime || ''} (KSh ${r.fare || '0'})
        </li>`;
      });
      html += '</ul>';
    }
  }
  container.innerHTML = html;
}

function toggleLocationSharing() {
  isSharing ? stopSharingLocation() : startSharingLocation();
}

function startSharingLocation() {
  if (!navigator.geolocation) { alert('Geolocation not supported.'); return; }
  if (isSharing) return;
  navigator.geolocation.getCurrentPosition(() => {}, (err) => {
    if (err.code === 1) alert('Location permission denied.');
    else alert('Error accessing location.');
  });

  isSharing = true;
  document.getElementById('sharingStatus').innerHTML = '🟢 Sharing live location...';
  document.getElementById('sharingStatus').className = 'active';
  document.getElementById('shareToggleBtn').innerHTML = '⏹ Stop Sharing';
  document.getElementById('shareToggleBtn').style.background = '#e74c3c';
  document.getElementById('shareToggleBtn').style.color = 'white';
  localStorage.setItem('driver_live_location', JSON.stringify({ sharing: true, lat: 0, lng: 0 }));

  driverWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude, timestamp: Date.now(), sharing: true };
      localStorage.setItem('driver_live_location', JSON.stringify(loc));
      if (driverLocationMarker) driverLocationMarker.setLatLng([loc.lat, loc.lng]);
    },
    (err) => { alert('Error getting location.'); stopSharingLocation(); },
    { enableHighAccuracy: true, timeout: 5000, maximumAge: 2000 }
  );
}

function stopSharingLocation() {
  isSharing = false;
  if (driverWatchId) { navigator.geolocation.clearWatch(driverWatchId); driverWatchId = null; }
  localStorage.setItem('driver_live_location', JSON.stringify({ sharing: false }));
  document.getElementById('sharingStatus').innerHTML = '🔴 Not sharing';
  document.getElementById('sharingStatus').className = '';
  document.getElementById('shareToggleBtn').innerHTML = '📍 Start Sharing';
  document.getElementById('shareToggleBtn').style.background = 'var(--gold)';
  document.getElementById('shareToggleBtn').style.color = 'var(--navy)';
  alert('Location sharing stopped.');
}

// ---------- BROADCAST NOTIFICATIONS ----------
function broadcastNotification() {
  if (!currentUser || currentUser.role !== 'driver') { alert('Only drivers can broadcast.'); return; }
  const msgInput = document.getElementById('broadcastMessage');
  const message = msgInput.value.trim();
  if (!message) { alert('Please enter a message.'); return; }
  const assignments = JSON.parse(localStorage.getItem('bustrack_assignments') || '[]');
  const myAssign = assignments.find(a => a.driverEmail === currentUser.email);
  if (!myAssign) { alert('You are not assigned to any route yet.'); return; }
  const notification = {
    route: myAssign.route,
    driverName: currentUser.name,
    message,
    timestamp: Date.now(),
    busNumber: myAssign.busNumber
  };
  const notifications = JSON.parse(localStorage.getItem('bustrack_notifications') || '[]');
  notifications.push(notification);
  if (notifications.length > 50) notifications.shift();
  localStorage.setItem('bustrack_notifications', JSON.stringify(notifications));
  msgInput.value = '';
  alert('✅ Notification broadcasted to passengers on your route!');
}

function checkNotifications() {
  if (!currentUser || currentUser.role !== 'passenger') return;
  const all = JSON.parse(localStorage.getItem('bustrack_notifications') || '[]');
  const bookings = JSON.parse(localStorage.getItem('bustrack_bookings') || '[]');
  const myRoutes = bookings.filter(b => b.passenger === currentUser.email).map(b => b.route);
  const relevant = all.filter(n => myRoutes.includes(n.route));
  const container = document.getElementById('passengerNotifications');
  if (relevant.length === 0) { container.innerHTML = '<p style="color:#8892b0;">No new notifications.</p>'; return; }
  const latest = relevant.slice(-5).reverse();
  container.innerHTML = latest.map(n =>
    `<div style="border-bottom:1px solid rgba(212,160,23,0.2); padding:6px 0;">
      <strong style="color:var(--gold-light);">${n.driverName}</strong>
      <span style="color:#a8b2d1; font-size:0.75rem;">(${new Date(n.timestamp).toLocaleTimeString()})</span>
      <br>${n.message}
    </div>`
  ).join('');
}

function startNotificationPolling() {
  if (notificationInterval) clearInterval(notificationInterval);
  if (currentUser && currentUser.role === 'passenger') {
    notificationInterval = setInterval(checkNotifications, 5000);
    checkNotifications();
  }
}

// ================================================================
// ==================== ADMIN FUNCTIONS ===========================
// ================================================================

function switchAdminTab(tab) {
  currentAdminTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => {
    if (b.textContent.toLowerCase().includes(tab.replace('manage', '').toLowerCase())) b.classList.add('active');
  });
  renderAdminContent();
}

function renderAdminContent() {
  const container = document.getElementById('adminContent');
  if (!currentUser || currentUser.role !== 'admin') { container.innerHTML = '<p>Access denied.</p>'; return; }
  const company = currentUser.company;
  const users = JSON.parse(localStorage.getItem('bustrack_users') || '[]');
  const drivers = users.filter(u => u.role === 'driver' && u.company === company);
  const buses = JSON.parse(localStorage.getItem('bustrack_buses') || '[]');
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  const assignments = JSON.parse(localStorage.getItem('bustrack_assignments') || '[]');

  if (currentAdminTab === 'manageUsers') {
    let html = `<h3>👥 Drivers in ${company}</h3>`;
    if (drivers.length === 0) html += '<p>No drivers registered yet.</p>';
    else {
      html += `<table><tr><th>Name</th><th>Email</th><th>Assigned Bus</th><th>Assigned Route</th><th>Action</th></tr>`;
      drivers.forEach(d => {
        const assign = assignments.find(a => a.driverEmail === d.email);
        const bus = assign ? assign.busNumber : '—';
        const route = assign ? assign.route : '—';
        html += `<tr>
          <td>${d.name}</td>
          <td>${d.email}</td>
          <td>${bus}</td>
          <td>${route}</td>
          <td>
            <select id="assignBus_${d.email}" style="background:transparent;color:white;border:1px solid var(--gold);padding:4px;">
              <option value="">Select Bus</option>
              ${buses.filter(b => b.company === company).map(b => `<option value="${b.number}">${b.number}</option>`).join('')}
            </select>
            <select id="assignRoute_${d.email}" style="background:transparent;color:white;border:1px solid var(--gold);padding:4px;">
              <option value="">Select Route</option>
              ${routes.filter(r => r.company === company).map(r => `<option value="${r.name}">${r.name}</option>`).join('')}
            </select>
            <button class="dash-btn" onclick="assignDriver('${d.email}')" style="padding:4px 12px;">Assign</button>
          </td>
        </tr>`;
      });
      html += '</table>';
    }
    container.innerHTML = html;
  } else if (currentAdminTab === 'manageBuses') {
    let html = `<h3>🚌 Buses in ${company}</h3><div style="margin-bottom:20px;">
      <input type="text" id="newBusNumber" placeholder="Bus Number (e.g. KBZ 123A)" style="background:transparent;color:white;border:1px solid var(--gold);padding:8px;margin-right:10px;width:250px;">
      <button class="dash-btn" onclick="addBus()">Add Bus</button>
    </div>`;
    const companyBuses = buses.filter(b => b.company === company);
    if (companyBuses.length === 0) html += '<p>No buses registered.</p>';
    else {
      html += `<ul style="list-style:none;padding:0;">`;
      companyBuses.forEach(b => html += `<li style="padding:8px;border-bottom:1px solid rgba(212,160,23,0.2);">${b.number} <button class="delete-btn" onclick="deleteBus('${b.number}')">Delete</button></li>`);
      html += '</ul>';
    }
    container.innerHTML = html;
 } else if (currentAdminTab === 'manageRoutes') {
  let html = `<h3>🗺️ Routes in ${company}</h3>
    <div style="margin-bottom:20px; display:flex; flex-wrap:wrap; gap:10px; align-items:end;">
      <div class="form-group" style="flex:1; min-width:120px;">
        <label>From</label>
        <input type="text" id="newRouteFrom" list="stations" placeholder="Nairobi CBD" style="background:transparent;color:white;border:1px solid var(--gold);padding:8px;width:100%;">
      </div>
      <div class="form-group" style="flex:1; min-width:120px;">
        <label>To</label>
        <input type="text" id="newRouteTo" list="stations" placeholder="Westlands" style="background:transparent;color:white;border:1px solid var(--gold);padding:8px;width:100%;">
      </div>
      <div class="form-group" style="flex:1; min-width:100px;">
        <label>Departure Date</label>
        <input type="date" id="newRouteDate" value="2026-07-20" style="background:transparent;color:white;border:1px solid var(--gold);padding:8px;width:100%;">
      </div>
      <div class="form-group" style="flex:1; min-width:100px;">
        <label>Departure Time</label>
        <input type="time" id="newRouteTime" value="08:00" style="background:transparent;color:white;border:1px solid var(--gold);padding:8px;width:100%;">
      </div>
      <div class="form-group" style="flex:1; min-width:100px;">
        <label>Fare (KSh)</label>
        <input type="number" id="newRouteFare" placeholder="150" style="background:transparent;color:white;border:1px solid var(--gold);padding:8px;width:100%;">
      </div>
      <div style="flex:0 0 auto;">
        <button class="dash-btn" onclick="addRoute()">Add Route</button>
      </div>
    </div>`;
  const companyRoutes = routes.filter(r => r.company === company);
  if (companyRoutes.length === 0) html += '<p>No routes defined.</p>';
  else {
    html += `<table style="width:100%;border-collapse:collapse;margin-top:10px;">
      <tr style="border-bottom:1px solid var(--gold);"><th>Route</th><th>Departure</th><th>Fare (KSh)</th><th>Actions</th></tr>`;
    companyRoutes.forEach(r => {
      html += `<tr style="border-bottom:1px solid rgba(212,160,23,0.2);">
        <td>${r.name}</td>
        <td>${r.departureDate || 'N/A'} ${r.departureTime || ''}</td>
        <td>${r.fare || '—'}</td>
        <td>
          <button class="edit-btn" onclick="openEditRouteModal('${r.id}')">Edit</button>
          <button class="delete-btn" onclick="deleteRoute('${r.id}')">Delete</button>
        </td>
      </tr>`;
    });
    html += '</table>';
  }
  container.innerHTML = html;
}
}

// ---------- ASSIGN DRIVER ----------
function assignDriver(driverEmail) {
  const bus = document.getElementById(`assignBus_${driverEmail}`).value;
  const route = document.getElementById(`assignRoute_${driverEmail}`).value;
  if (!bus || !route) { alert('Please select both a bus and a route.'); return; }
  const assignments = JSON.parse(localStorage.getItem('bustrack_assignments') || '[]');
  const filtered = assignments.filter(a => a.driverEmail !== driverEmail);
  filtered.push({ driverEmail, busNumber: bus, route });
  localStorage.setItem('bustrack_assignments', JSON.stringify(filtered));
  alert('✅ Driver assigned successfully!');
  renderAdminContent();
  refreshDriverData();
}

// ---------- BUS CRUD ----------
function addBus() {
  const number = document.getElementById('newBusNumber').value.trim();
  if (!number) { alert('Please enter a bus number.'); return; }
  const buses = JSON.parse(localStorage.getItem('bustrack_buses') || '[]');
  if (buses.find(b => b.number === number && b.company === currentUser.company)) {
    alert('❌ This bus already exists for your company.');
    return;
  }
  buses.push({ number, company: currentUser.company, id: Date.now() });
  localStorage.setItem('bustrack_buses', JSON.stringify(buses));
  alert('✅ Bus added.');
  renderAdminContent();
}

function deleteBus(busNumber) {
  if (!confirm(`Delete bus ${busNumber}?`)) return;
  let buses = JSON.parse(localStorage.getItem('bustrack_buses') || '[]');
  buses = buses.filter(b => b.number !== busNumber || b.company !== currentUser.company);
  localStorage.setItem('bustrack_buses', JSON.stringify(buses));
  // Also remove assignments for this bus
  let assignments = JSON.parse(localStorage.getItem('bustrack_assignments') || '[]');
  assignments = assignments.filter(a => a.busNumber !== busNumber);
  localStorage.setItem('bustrack_assignments', JSON.stringify(assignments));
  alert('✅ Bus deleted.');
  renderAdminContent();
}

// ---------- ROUTE CRUD ----------
function addRoute() {
  const from = document.getElementById('newRouteFrom').value.trim();
  const to = document.getElementById('newRouteTo').value.trim();
  const departureDate = document.getElementById('newRouteDate').value;
  const departureTime = document.getElementById('newRouteTime').value;
  const fare = parseInt(document.getElementById('newRouteFare').value);
  if (!from || !to) { alert('Please enter both "From" and "To".'); return; }
  if (!departureDate) { alert('Please select a departure date.'); return; }
  if (!departureTime) { alert('Please select a departure time.'); return; }
  if (!fare || fare <= 0) { alert('Please enter a valid fare.'); return; }
  const name = `${from} → ${to}`;
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  if (routes.some(r => r.name === name && r.company === currentUser.company)) {
    alert('❌ This route already exists for your company.');
    return;
  }
  routes.push({ 
    id: Date.now(), 
    name, 
    company: currentUser.company, 
    departureDate, 
    departureTime, 
    fare 
  });
  localStorage.setItem('bustrack_routes', JSON.stringify(routes));
  alert('✅ Route added successfully!');
  renderAdminContent();
}
function openEditRouteModal(routeId) {
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  const route = routes.find(r => r.id == routeId);
  if (!route) { alert('Route not found.'); return; }
  // Split route name into from and to
  const parts = route.name.split(' → ');
  const from = parts[0] || '';
  const to = parts[1] || '';
  document.getElementById('editRouteId').value = route.id;
  document.getElementById('editRouteFrom').value = from;
  document.getElementById('editRouteTo').value = to;
  document.getElementById('editRouteDate').value = route.departureDate || '';
  document.getElementById('editRouteTime').value = route.departureTime || '';
  document.getElementById('editRouteFare').value = route.fare || '';
  document.getElementById('editRouteModal').style.display = 'flex';
}

function closeEditRouteModal() {
  document.getElementById('editRouteModal').style.display = 'none';
}

function updateRoute() {
  const id = document.getElementById('editRouteId').value;
  const from = document.getElementById('editRouteFrom').value.trim();
  const to = document.getElementById('editRouteTo').value.trim();
  const departureDate = document.getElementById('editRouteDate').value;
  const departureTime = document.getElementById('editRouteTime').value;
  const fare = parseInt(document.getElementById('editRouteFare').value);

  if (!from || !to) { alert('Please enter both "From" and "To".'); return; }
  if (!departureDate || !departureTime || !fare) {
    alert('Please fill in all fields.');
    return;
  }
  const name = `${from} → ${to}`;

  let routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  const index = routes.findIndex(r => r.id == id);
  if (index === -1) { alert('Route not found.'); return; }

  // Check for duplicate name (excluding itself)
  const duplicate = routes.some((r, i) => i !== index && r.name === name && r.company === routes[index].company);
  if (duplicate) { alert('❌ Another route with this name already exists for your company.'); return; }

  routes[index].name = name;
  routes[index].departureDate = departureDate;
  routes[index].departureTime = departureTime;
  routes[index].fare = fare;
  localStorage.setItem('bustrack_routes', JSON.stringify(routes));
  alert('✅ Route updated successfully!');
  closeEditRouteModal();
  renderAdminContent();
}

function deleteRoute(routeId) {
  if (!confirm('Delete this route permanently?')) return;
  let routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  routes = routes.filter(r => r.id != routeId);
  localStorage.setItem('bustrack_routes', JSON.stringify(routes));
  // Clean up assignments for this route
  let assignments = JSON.parse(localStorage.getItem('bustrack_assignments') || '[]');
  const routeName = routes.find(r => r.id == routeId)?.name || '';
  assignments = assignments.filter(a => a.route !== routeName);
  localStorage.setItem('bustrack_assignments', JSON.stringify(assignments));
  alert('✅ Route deleted.');
  renderAdminContent();
}

// ================================================================
// ==================== BOOKING & PRICE ===========================
// ================================================================

function updatePrice() {
  const from = document.getElementById('bookFrom').value.trim();
  const to = document.getElementById('bookTo').value.trim();
  const routeName = from && to ? `${from} → ${to}` : '';
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  const matched = routes.find(r => r.name === routeName);
  const price = matched ? matched.fare : 0;
  document.getElementById('priceDisplay').textContent = price > 0 ? `KSh ${price}` : 'KSh 0';
  document.getElementById('departureTimeDisplay').textContent = matched ? `Departure: ${matched.departureDate || 'N/A'} at ${matched.departureTime || '--'}` : 'Departure: --';
}

function handleBooking(e) {
  e.preventDefault();
  if (!currentUser || currentUser.role !== 'passenger') {
    alert('Please login as a passenger to book a trip.');
    showPage('page-login');
    return;
  }
  const from = document.getElementById('bookFrom').value.trim();
  const to = document.getElementById('bookTo').value.trim();
  const date = document.getElementById('bookDate').value;
  const time = document.getElementById('bookTime').value;
  if (!from || !to || !date || !time) { alert('Please fill in all fields.'); return; }
  const route = `${from} → ${to}`;
  const routes = JSON.parse(localStorage.getItem('bustrack_routes') || '[]');
  const matched = routes.find(r => r.name === route);
  const price = matched ? matched.fare : 0;
  if (price === 0) { alert('❌ Route not found or fare not set. Please contact admin.'); return; }
  window.pendingBooking = { route, date, time, passenger: currentUser.email, price };
  document.getElementById('paymentRoute').textContent = route;
  document.getElementById('paymentAmount').textContent = price;
  document.getElementById('paymentModal').style.display = 'flex';
}

// ================================================================
// ==================== PAYMENT ===================================
// ================================================================

function selectPaymentMethod(method) {
  selectedPaymentMethod = method;
  document.querySelectorAll('.payment-method-btn').forEach(b => b.classList.remove('active'));
  if (method === 'mpesa') {
    document.getElementById('btnMpesa').classList.add('active');
    document.getElementById('mpesaForm').style.display = 'block';
    document.getElementById('cardForm').style.display = 'none';
  } else {
    document.getElementById('btnCard').classList.add('active');
    document.getElementById('mpesaForm').style.display = 'none';
    document.getElementById('cardForm').style.display = 'block';
  }
}

function closePaymentModal() {
  document.getElementById('paymentModal').style.display = 'none';
  window.pendingBooking = null;
}

function processMpesaPayment() {
  const phone = document.getElementById('mpesaPhone').value.trim();
  if (!phone || phone.length < 10) { alert('Please enter a valid M-Pesa phone number.'); return; }
  alert(`📱 M-Pesa prompt sent to ${phone}. (Demo)`);
  completePayment();
}

function processCardPayment() {
  const card = document.getElementById('cardNumber').value.trim();
  const expiry = document.getElementById('cardExpiry').value.trim();
  const cvv = document.getElementById('cardCvv').value.trim();
  if (!card || !expiry || !cvv) { alert('Please fill in all card details.'); return; }
  alert(`💳 Card ending in ${card.slice(-4)} processed. (Demo)`);
  completePayment();
}

function completePayment() {
  const booking = window.pendingBooking;
  if (!booking) { alert('No booking in progress.'); return; }
  const bookings = JSON.parse(localStorage.getItem('bustrack_bookings') || '[]');
  bookings.push({
    route: booking.route,
    date: booking.date,
    time: booking.time,
    passenger: booking.passenger,
    price: booking.price,
    paid: true,
    paymentMethod: selectedPaymentMethod,
    timestamp: Date.now()
  });
  localStorage.setItem('bustrack_bookings', JSON.stringify(bookings));
  closePaymentModal();
  alert(`✅ Booking confirmed! ${booking.route} on ${booking.date} at ${booking.time}. Paid KSh ${booking.price}.`);
  showPage('page-passenger');
  refreshPassengerData();
}

// ---------- NOTIFICATION BELL ----------
function triggerNotification() {
  const badge = document.getElementById('notifBadge');
  badge.innerHTML = '🔔 Bus arriving in 5 min!';
  badge.style.color = '#0A192F';
  setTimeout(() => { badge.innerHTML = 'Test Alert'; badge.style.color = '#0A192F'; }, 4000);
}

// ================================================================
// ==================== PROFILE ===================================
// ================================================================

function loadProfileData() {
  if (!currentUser) {
    document.getElementById('profilePageName').value = '';
    document.getElementById('profilePageEmail').value = '';
    document.getElementById('profilePagePhone').value = '';
    document.getElementById('profilePageRole').value = '';
    document.getElementById('profilePageCompany').value = '';
    document.getElementById('profilePageAvatar').src = 'images/logo-gold.png';
    return;
  }
  document.getElementById('profilePageName').value = currentUser.name || '';
  document.getElementById('profilePageEmail').value = currentUser.email || '';
  document.getElementById('profilePagePhone').value = currentUser.phone || '';
  document.getElementById('profilePageRole').value = currentUser.role || '';
  document.getElementById('profilePageCompany').value = currentUser.company || 'None';
  document.getElementById('profilePageAvatar').src = currentUser.image || 'images/logo-gold.png';
}

function previewProfileImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) { document.getElementById('profilePageAvatar').src = e.target.result; };
  reader.readAsDataURL(file);
}

function updateProfile() {
  if (!currentUser) { alert('Please login first.'); return; }
  const name = document.getElementById('profilePageName').value.trim();
  const phone = document.getElementById('profilePagePhone').value.trim();
  const imageInput = document.getElementById('profilePageImageInput');
  if (!/^[A-Za-zÀ-ÿ\s\-']+$/.test(name)) { alert('❌ Name must contain only letters, spaces, hyphens, and apostrophes.'); return; }
  if (!/^[\+\d\s\-\(\)]{7,20}$/.test(phone)) { alert('❌ Phone must contain only digits, spaces, +, -, and parentheses.'); return; }
  if (imageInput.files && imageInput.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) { saveProfileData(name, phone, e.target.result); };
    reader.readAsDataURL(imageInput.files[0]);
  } else {
    saveProfileData(name, phone, currentUser.image || '');
  }
}

function saveProfileData(name, phone, imageData) {
  let users = JSON.parse(localStorage.getItem('bustrack_users') || '[]');
  const userIndex = users.findIndex(u => u.email === currentUser.email);
  if (userIndex === -1) { alert('❌ Error: User not found.'); return; }
  users[userIndex].name = name;
  users[userIndex].phone = phone;
  users[userIndex].image = imageData;
  localStorage.setItem('bustrack_users', JSON.stringify(users));

  currentUser.name = name;
  currentUser.phone = phone;
  currentUser.image = imageData;
  localStorage.setItem('bustrack_current_user', JSON.stringify(currentUser));

  updateNavbar();
  loadProfileData();
  if (currentUser.role === 'passenger') {
    refreshPassengerData();
    document.getElementById('passengerName').textContent = name;
    document.getElementById('passengerAvatar').src = imageData || 'images/logo-gold.png';
  } else if (currentUser.role === 'driver') {
    refreshDriverData();
    document.getElementById('driverName').textContent = name;
    document.getElementById('driverAvatar').src = imageData || 'images/logo-gold.png';
  } else if (currentUser.role === 'admin') {
    document.getElementById('adminName').textContent = name;
    document.getElementById('adminAvatar').src = imageData || 'images/logo-gold.png';
  }
  alert('✅ Profile updated successfully!');
}

// ================================================================
// ==================== MAP =======================================
// ================================================================

function locateUser() {
  if (!navigator.geolocation) { alert('Geolocation not supported.'); return; }
  if (!map) { alert('Map is loading.'); return; }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      if (userLocationMarker) userLocationMarker.setLatLng([lat, lng]);
      else {
        const userIcon = L.divIcon({
          className: 'user-location-marker',
          html: `<div style="background:#3498db;width:16px;height:16px;border-radius:50%;border:2px solid white;box-shadow:0 0 20px #3498db;animation:pulse 1.5s infinite;"></div>`,
          iconSize: [16, 16], iconAnchor: [8, 8]
        });
        userLocationMarker = L.marker([lat, lng], { icon: userIcon }).addTo(map).bindPopup('📍 You are here');
      }
      map.setView([lat, lng], 16);
      document.getElementById('mapStatusMessage').innerText = 'Showing your location and active buses.';
    },
    (err) => { alert('Unable to get location.'); console.error(err); },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

// ---------- DEMO BUS MANAGEMENT ----------
function clearDemoBuses() {
  if (markers.length > 0) {
    markers.forEach(b => { if (b.marker && map) map.removeLayer(b.marker); });
    markers = [];
  }
  demoBusesVisible = false;
  document.getElementById('busCount').innerText = '1';
}

function restoreDemoBuses() {
  if (demoBusesVisible || !map) return;
  demoBusesVisible = true;
  createDemoBuses();
  document.getElementById('busCount').innerText = markers.length;
}

function createDemoBuses() {
  if (!map || markers.length > 0) return;
  const route1 = [[-1.2921,36.8219],[-1.2890,36.8150],[-1.2850,36.8080],[-1.2800,36.8020],[-1.2750,36.7980],[-1.2700,36.7950],[-1.2650,36.7920]];
  const route2 = [[-1.2921,36.8219],[-1.2980,36.8230],[-1.3050,36.8250],[-1.3120,36.8280],[-1.3180,36.8300],[-1.3220,36.8330]];
  const route3 = [[-1.2921,36.8219],[-1.2900,36.8280],[-1.2880,36.8350],[-1.2850,36.8420],[-1.2820,36.8490],[-1.2780,36.8550]];
  busPaths = [route1, route2, route3];
  const colors = ['#F9D423','#FFA500','#FFC0CB'];
  busPaths.forEach((route, index) => {
    const startPos = route[0];
    const busIcon = L.divIcon({
      className: 'bus-marker',
      html: `<div style="background:radial-gradient(circle at 30% 30%, ${colors[index%colors.length]}, #D4A017);width:26px;height:26px;border-radius:50%;border:2px solid #0A192F;box-shadow:0 0 20px rgba(212,160,23,0.8);display:flex;align-items:center;justify-content:center;color:#0A192F;font-weight:900;font-size:12px;">${index+1}</div>`,
      iconSize: [26,26], iconAnchor: [13,13]
    });
    const marker = L.marker(startPos, { icon: busIcon, title: `Demo Bus ${index+1}` }).addTo(map);
    marker.bindPopup(`<div style="color:#0A192F;font-weight:600;">Demo Bus #${index+1}</div>`);
    markers.push({ marker, route, currentIndex: 0, direction: 1 });
    L.polyline(route, { color: '#D4A017', weight: 2, opacity: 0.25, dashArray: '5, 10' }).addTo(map);
  });
  document.getElementById('busCount').innerText = markers.length;
  startBusAnimation();
}

function startBusAnimation() {
  if (animationFrame) clearInterval(animationFrame);
  animationFrame = setInterval(() => {
    if (!demoBusesVisible || markers.length === 0) return;
    markers.forEach((busData, idx) => {
      const route = busData.route;
      let index = busData.currentIndex + busData.direction;
      if (index >= route.length - 1 || index <= 0) busData.direction *= -1;
      busData.currentIndex = Math.min(Math.max(index, 0), route.length - 1);
      busData.marker.setLatLng(route[busData.currentIndex]);
      const eta = Math.floor(Math.random() * 8) + 2;
      busData.marker.getPopup().setContent(
        `<div style="color:#0A192F;font-weight:600;">Demo Bus #${idx+1} <br> <span style="color:#D4A017;">🚀 ETA: ${eta} min</span></div>`
      );
    });
    if (demoBusesVisible) document.getElementById('busCount').innerText = markers.length;
  }, 1500);
}

// ---------- INIT MAP ----------
function initMap() {
  if (mapInitialized) return;
  mapInitialized = true;
  const nairobi = [-1.2921, 36.8219];
  map = L.map('map', { center: nairobi, zoom: 13, zoomControl: true, fadeAnimation: true, attributionControl: true });
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, &copy; CartoDB',
    subdomains: 'abcd', maxZoom: 19, minZoom: 10
  }).addTo(map);

  const driverData = JSON.parse(localStorage.getItem('driver_live_location') || '{"sharing":false}');
  if (driverData.sharing && driverData.lat && driverData.lng) {
    document.getElementById('mapStatusMessage').innerText = 'Driver is sharing location. Live bus on map.';
    const busIcon = L.divIcon({
      className: 'bus-marker',
      html: `<div style="background:radial-gradient(circle at 30% 30%, #F9D423, #D4A017);width:34px;height:34px;border-radius:50%;border:3px solid #0A192F;box-shadow:0 0 30px rgba(212,160,23,0.9);display:flex;align-items:center;justify-content:center;color:#0A192F;font-weight:900;font-size:16px;">🚌</div>`,
      iconSize: [34,34], iconAnchor: [17,17]
    });
    driverLocationMarker = L.marker([driverData.lat, driverData.lng], { icon: busIcon }).addTo(map).bindPopup('🚌 Driver is live!');
    map.setView([driverData.lat, driverData.lng], 15);
    document.getElementById('busCount').innerText = '1';
    demoBusesVisible = false;
  } else {
    document.getElementById('mapStatusMessage').innerText = 'No driver sharing. Showing demo buses.';
    createDemoBuses();
    demoBusesVisible = true;
  }
}

// ================================================================
// ==================== RESTORE SESSION ===========================
// ================================================================

function restoreSession() {
  const saved = localStorage.getItem('bustrack_current_user');
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      if (!currentUser.image) currentUser.image = '';
      if (!currentUser.phone) currentUser.phone = '';
      if (!currentUser.company) currentUser.company = 'None';

      const role = currentUser.role;
      if (role === 'passenger') {
        document.getElementById('passengerName').textContent = currentUser.name;
        document.getElementById('passengerAvatar').src = currentUser.image || 'images/logo-gold.png';
        refreshPassengerData();
        renderAvailableRoutes();
        startNotificationPolling();
      } else if (role === 'driver') {
        document.getElementById('driverName').textContent = currentUser.name;
        document.getElementById('driverAvatar').src = currentUser.image || 'images/logo-gold.png';
        refreshDriverData();
        renderCompanyOverview();
        const driverData = JSON.parse(localStorage.getItem('driver_live_location') || '{"sharing":false}');
        if (driverData.sharing) {
          isSharing = true;
          document.getElementById('sharingStatus').innerHTML = '🟢 Sharing live location...';
          document.getElementById('sharingStatus').className = 'active';
          document.getElementById('shareToggleBtn').innerHTML = '⏹ Stop Sharing';
          document.getElementById('shareToggleBtn').style.background = '#e74c3c';
          document.getElementById('shareToggleBtn').style.color = 'white';
          startSharingLocation();
        }
      } else if (role === 'admin') {
        document.getElementById('adminName').textContent = currentUser.name;
        document.getElementById('adminAvatar').src = currentUser.image || 'images/logo-gold.png';
        renderAdminContent();
      }
      loadProfileData();
      updateNavbar();
    } catch (e) { console.warn('Session restore failed', e); }
  }
}

// ================================================================
// ==================== INIT ON LOAD ==============================
// ================================================================
function seedDemoData() {
  const users = JSON.parse(localStorage.getItem('bustrack_users') || '[]');
  // Only seed if no admin demo exists
  if (!users.some(u => u.email === 'admin@demo.com')) {
    users.push(
      { name: 'Admin Demo', email: 'admin@demo.com', phone: '+254 700 000 000', role: 'admin', company: 'Demo Transport', password: 'Demo@123', image: '' },
      { name: 'Driver Demo', email: 'driver@demo.com', phone: '+254 700 000 001', role: 'driver', company: 'Demo Transport', password: 'Demo@123', image: '' },
      { name: 'Passenger Demo', email: 'passenger@demo.com', phone: '+254 700 000 002', role: 'passenger', company: 'None', password: 'Demo@123', image: '' }
    );
    localStorage.setItem('bustrack_users', JSON.stringify(users));
    console.log('✅ Demo accounts created.');
  }
}
window.addEventListener('load', function() {
  console.log('🚀 Window loaded');
  restoreSession();
  seedDemoData();
  setTimeout(initMap, 300);
});
window.addEventListener('resize', function() { if (map) map.invalidateSize(); });

// ---------- FALLBACK ----------
window.onerror = function(msg) {
  if (msg.includes('L') || msg.includes('leaflet')) {
    const mapDiv = document.getElementById('map');
    if (mapDiv) {
      mapDiv.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;background:#112240;color:#F9D423;text-align:center;padding:20px;flex-direction:column;">
        <i class="fas fa-map-marked-alt" style="font-size:3rem;margin-bottom:15px;"></i>
        <h3>Live Map Ready</h3>
        <p style="max-width:400px;color:#a8b2d1;margin-top:10px;">Please ensure you have an internet connection to load the OpenStreetMap tiles.</p>
      </div>`;
    }
  }
};