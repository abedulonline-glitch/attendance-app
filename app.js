// ============ GLOBAL VARIABLES ============
let subCountdownInterval = null;
let viewingMonth = new Date().toISOString().slice(0, 7); // বর্তমান মাস
let map, marker, cropper, currentCropType = null;
let editingSiteId = null; 
let editingWorkerId = null; // ওয়ার্কার এডিটের জন্য
let editingPartyId = null;
let partyMap, partyMarker;
// ============ MULTI-TENANT HELPER ============
function TID() {
  return localStorage.getItem("tenantId") || "";
}
const IMGBB_URL = "https://api.imgbb.com/1/upload?key=";

// ============ INITIALIZATION ============
async function initAdmin() {
  // ✅ Multi-tenant: tenantId, role ও permissions লোড
  try {
    const uid = firebase.auth().currentUser?.uid;
    if (!uid) {
      window.location.href = "index.html";
      return;
    }

    const uDoc = await firebase.firestore().collection("users").doc(uid).get();

    // ✅ uDoc না থাকলে (Anonymous/Worker) অ্যাডমিন প্যানেলে ঢুকতে দেবে না
    if (!uDoc.exists) {
      window.location.href = "index.html";
      return;
    }

    const ud = uDoc.data();

    // Super Admin হলে superadmin.html-এ পাঠাও
    if (ud.role === "super_admin") {
      location.href = "superadmin.html";
      return;
    }

    // ✅ শুধু admin বা manager হলে অ্যাডমিন প্যানেলে ঢুকতে দাও
    if (ud.role !== "admin" && ud.role !== "manager") {
      window.location.href = "index.html";
      return;
    }

    localStorage.setItem("tenantId", ud.tenantId || "");
    localStorage.setItem("tenantName", ud.name || ud.email || "Tenant");
    if (ud.whatsapp) localStorage.setItem("tenantWhatsapp", ud.whatsapp);

    // ✅ Role ও Permissions সেভ
    localStorage.setItem("userRole", ud.role || "admin");
    localStorage.setItem("userName", ud.name || ud.email || "");
    localStorage.setItem("userPermissions", JSON.stringify(ud.permissions || {}));
    window._myRole = ud.role || "admin";
    window._myPerms = ud.permissions || {};

  } catch (e) {
    console.log("tenant load err", e);
  }

  // ✅ Tenant নাম হেডারে দেখানো
  if (document.getElementById("tenantNameDisplay")) {
    document.getElementById("tenantNameDisplay").textContent =
      localStorage.getItem("tenantName") || "—";
  }

    showTab('sites');
  if (typeof L !== 'undefined') {
    initMap();
  } else {
    console.warn("Leaflet not loaded — map skipped");
  }
  loadSites();
  if (typeof loadParties === "function") loadParties();
  loadWorkers();
  loadAttendance();
  loadAssignments();
  loadHolidays();
  loadSettings();
  loadLedger();
  loadSecurityAlerts();

  if (document.getElementById('attDate')) document.getElementById('attDate').value = new Date().toISOString().slice(0, 10);
  if (document.getElementById('holDate')) document.getElementById('holDate').value = new Date().toISOString().slice(0, 10);
  if (document.getElementById('repMonth')) document.getElementById('repMonth').value = new Date().toISOString().slice(0, 7);
  if (document.getElementById('repYear')) document.getElementById('repYear').value = new Date().getFullYear();

  // ✅ Subscription Expiry চেক ও রেড ব্যানার
  try {
    const t = await getTenantDoc();
    if (t && t.expiresAt) {
      const diffDays = (t.expiresAt - Date.now()) / (1000 * 60 * 60 * 24);
      const nav = document.querySelector("nav.tabs");
      if (nav && !document.getElementById("expBanner") && diffDays <= 3) {
        const expired = diffDays <= 0;
        const b = document.createElement("div");
        b.id = "expBanner";
        b.style.cssText = `background:${expired ? '#ef4444' : '#f59e0b'}; color:${expired ? '#fff' : '#000'}; padding:10px; text-align:center; font-size:13px; font-weight:bold; cursor:pointer;`;
        b.textContent = expired
          ? "⛔ সাবস্ক্রিপশনের মেয়াদ শেষ! রিনিউ করতে এখানে ক্লিক করুন।"
          : `⚠️ মেয়াদ শেষ হতে মাত্র ${Math.ceil(diffDays)} দিন বাকি! আগেই রিনিউ করুন (এখানে ক্লিক করুন)।`;
        b.onclick = () => showTab('subscription');
        nav.parentNode.insertBefore(b, nav);
      }
    }
  } catch (e) {}

  // ✅ NEW: Role অনুযায়ী UI সাজানো ও রিয়েল-টাইম পারমিশন রিভোক ওয়াচার
  if (typeof applyRoleUI === "function") applyRoleUI();
  if (typeof applyPinPermUI === "function") applyPinPermUI();
  if (typeof watchManagerAccess === "function") watchManagerAccess();
}

function showTab(id){
  // ✅ অ্যাক্টিভ বাটন হাইলাইট (হলুদ/অরেঞ্জ)
  document.querySelectorAll("nav.tabs button").forEach(btn => {
    const oc = btn.getAttribute("onclick") || "";
    if (oc.includes(`showTab('${id}')`) || oc.includes(`showTab("${id}")`)) {
      btn.classList.add("active-tab");
    } else {
      btn.classList.remove("active-tab");
    }
  });

  if(id !== 'field_live') stopFieldLiveListeners();
  if(id !== 'subscription') stopSubscriptionCountdown();
  document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
  const tabEl = document.getElementById("tab-"+id);
  if(!tabEl) return;
  tabEl.classList.add("active");
  
  
  if(id === 'subscription') {
    loadSubscriptionTab();
  }

   if(id === 'parties') { initPartyMap(); loadParties(); }
  
  if(id === 'ledger') { 
    if(document.getElementById('ledgerDate')) document.getElementById('ledgerDate').value = new Date().toISOString().slice(0,10); 
    loadLedger(); 
  }
  
  if(id === 'attendance') {
    loadAdminCalendar();
  }

  // ✅ নতুন যোগ করা দুটি ট্যাব লোডার
  if(id === 'team') loadManagers();
  if(id === 'plans') loadPlansTab();
  if(id === 'activity') loadActivityTab();
  if(id === 'workers') applyPinPermUI();
  if(id === 'field_live') {
    loadFieldLiveTab();
    setTimeout(() => { if(fieldLiveMap) fieldLiveMap.invalidateSize(); }, 200);
  }
}
// ============ MAP & LOCATION ============
function initMap(){
  map = L.map('map').setView([20.5937, 78.9629], 5);
  
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: '© Esri' });
  const roadmap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' });
  
  roadmap.addTo(map);
  L.control.layers({ "Roadmap": roadmap, "Satellite": satellite }).addTo(map);

  marker = L.marker([20.5937, 78.9629], {draggable: true}).addTo(map);
  
  marker.on('dragend', function(e) {
    const pos = marker.getLatLng();
    updateLatLng(pos.lat, pos.lng);
    getAddressFromLatLng(pos.lat, pos.lng);
  });
}

function updateLatLng(lat, lng) {
  document.getElementById('siteLat').value = lat.toFixed(6);
  document.getElementById('siteLng').value = lng.toFixed(6);
}

function getMyLocation() {
  if(!navigator.geolocation) return alert("GPS not supported");
  alert("Fetching location...");
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    map.setView([lat, lng], 17);
    marker.setLatLng([lat, lng]);
    updateLatLng(lat, lng);
    getAddressFromLatLng(lat, lng);
  }, err => {
    alert("Error getting location: " + err.message);
  }, { enableHighAccuracy: true });
}

async function getAddressFromLatLng(lat, lng) {
  const addressInput = document.getElementById('siteAddr');
  addressInput.value = "Fetching address...";
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
    const data = await response.json();
    if (data && data.display_name) {
      addressInput.value = data.display_name;
    } else {
      addressInput.value = `Lat: ${lat}, Lng: ${lng}`;
    }
  } catch (error) {
    addressInput.value = "Address not found";
  }
}

// ============ IMAGE CROPPER ============
function loadImageForCrop(event, type) {
  const file = event.target.files[0];
  if(!file) return;
  
  currentCropType = type;
  const reader = new FileReader();
  reader.onload = (e) => {
    const modal = document.getElementById('cropModal');
    const image = document.getElementById('imageToCrop');
    modal.style.display = 'flex';
    image.src = e.target.result;
    
    if(cropper) cropper.destroy();
    cropper = new Cropper(image, { aspectRatio: 1, viewMode: 1, background: false });
  };
  reader.readAsDataURL(file);
}

function closeModal() {
  document.getElementById('cropModal').style.display = 'none';
  document.getElementById('siteImgInput').value = '';
  document.getElementById('wImgInput').value = '';
}

async function cropAndUpload(e) {
  if(!cropper) return;
  
  const canvas = cropper.getCroppedCanvas({ width: 400, height: 400 });
  const base64Image = canvas.toDataURL('image/jpeg').split(',')[1];
  const btn = e.target;
  btn.textContent = "Uploading..."; btn.disabled = true;

  try {
    const fd = new FormData();
    fd.append("image", base64Image);
    const res = await fetch(IMGBB_URL + IMGBB_API_KEY, { method: "POST", body: fd });
    const json = await res.json();
    const imgUrl = json.data.url;
    
       if(currentCropType === 'party') {
      document.getElementById('partyImgPreview').src = imgUrl;
      document.getElementById('partyImgPreview').style.display = 'block';
      document.getElementById('partyImgPreview').dataset.url = imgUrl;
    } else
    
    if(currentCropType === 'site') {
      document.getElementById('siteImgPreview').src = imgUrl;
      document.getElementById('siteImgPreview').style.display = 'block';
      document.getElementById('siteImgPreview').dataset.url = imgUrl;
    } else {
      document.getElementById('wImgPreview').src = imgUrl;
      document.getElementById('wImgPreview').style.display = 'block';
      document.getElementById('wImgPreview').dataset.url = imgUrl;
    }
    closeModal();
  } catch (err) {
    alert("Image upload failed!");
  } finally {
    btn.textContent = "Crop & Save"; btn.disabled = false;
  }
}

// ============ SITES (Add, Edit, Delete) ============
async function addSite(){
  if(!hasPerm('canSites')) return alert("⛔ সাইট পরিবর্তনের অনুমতি নেই!");
  const name = document.getElementById('siteName').value;
  const addr = document.getElementById('siteAddr').value;
  const lat = document.getElementById('siteLat').value;
  const lng = document.getElementById('siteLng').value;
  const radius = document.getElementById('siteRadius').value;
  const imgUrl = document.getElementById('siteImgPreview').dataset.url || "";

  if(!name || !lat || !lng) return alert("Name, Lat, Lng required!");

  const siteData = {
    name: name,
    address: addr,
    lat: parseFloat(lat),
    lng: parseFloat(lng),
    radius: parseInt(radius) || 100,
    imageUrl: imgUrl,
    updatedAt: Date.now(),
    tenantId: TID()
  };

  if(editingSiteId) {
    await firebase.firestore().collection("sites").doc(editingSiteId).update(siteData);
    alert("Site Updated!");
  } else {
    siteData.createdAt = Date.now();
    await firebase.firestore().collection("sites").add(siteData);
    alert("Site saved!");
  }

   await logAudit("site_saved", name, "");

  loadSites();
  resetSiteForm();
}

function resetSiteForm() {
  document.getElementById('siteName').value = '';
  document.getElementById('siteAddr').value = '';
  document.getElementById('siteImgPreview').style.display = 'none';
  document.getElementById('siteImgPreview').dataset.url = '';
  document.getElementById('siteRadius').value = '100';
  editingSiteId = null;
  document.getElementById('saveSiteBtn').textContent = "Save Site";
  document.getElementById('saveSiteBtn').style.background = "#10b981";
  document.getElementById('cancelSiteBtn').style.display = "none";
}

async function loadSites(){
  const s = await firebase.firestore().collection("sites")
    .where("tenantId", "==", TID())
    .get();

  let html = "";
  let options = "";

  s.docs.forEach(d => {
    const x = d.data();
    if(x.deleted === true) return; // ✅ ডিলিটেড সাইট লুকানো হলো

    html += `<div class="row">
      🏗 <b>${x.name}</b> — ${x.radius}m
      <div>
        <button onclick="editSite('${d.id}', ${x.lat}, ${x.lng}, '${x.name}', '${x.address}', '${x.radius}', '${x.imageUrl||''}')" style="background:#3b82f6; margin-right:5px;">✏️ Edit</button>
        <button onclick="deleteSite('${d.id}')" style="background:#ef4444;">🗑</button>
      </div>
    </div>`;
    options += `<option value="${d.id}">${x.name}</option>`;
  });

  document.getElementById('sitesList').innerHTML = html;
  document.getElementById('attSite').innerHTML = options;
  document.getElementById('qrSite').innerHTML = options;
  document.getElementById('assignSite').innerHTML = options;
  document.getElementById('quickAssignSite').innerHTML = options;
}


function editSite(id, lat, lng, name, address, radius, imgUrl) {
  editingSiteId = id;
  document.getElementById('siteName').value = name;
  document.getElementById('siteAddr').value = address;
  document.getElementById('siteRadius').value = radius;
  document.getElementById('siteLat').value = lat;
  document.getElementById('siteLng').value = lng;
  
  if(imgUrl) {
    document.getElementById('siteImgPreview').src = imgUrl;
    document.getElementById('siteImgPreview').style.display = 'block';
    document.getElementById('siteImgPreview').dataset.url = imgUrl;
  } else {
    document.getElementById('siteImgPreview').style.display = 'none';
    document.getElementById('siteImgPreview').dataset.url = '';
  }

  map.setView([lat, lng], 17);
  marker.setLatLng([lat, lng]);
  
  document.getElementById('saveSiteBtn').textContent = "Update Site";
  document.getElementById('saveSiteBtn').style.background = "#3b82f6";
  document.getElementById('cancelSiteBtn').style.display = "block";
  
  document.getElementById('tab-sites').scrollIntoView({ behavior: 'smooth' });
}

async function deleteSite(id) {
  try {
    const attCheck = await firebase.firestore().collection("attendance").where("siteId", "==", id).limit(1).get();
    if(!attCheck.empty) {
      alert("❌ এই সাইটে ওয়ার্কারের অ্যাটেনডেন্স রেকর্ড আছে! সাইটটি ডিলিট করা যাবে না।");
      return;
    }
    if(!confirm("Are you sure you want to delete this site?")) return;

    // ✅ সফট ডিলিট: ডেটা মুছে না ফেলে deleted ফ্ল্যাগ সেট
    await firebase.firestore().collection("sites").doc(id).update({
      deleted: true,
      deletedAt: Date.now(),
      deletedBy: (window._myRole === "manager" ? "Manager: " : "Admin: ") + (localStorage.getItem("userName") || "")
    });
    await logAudit("site_deleted", id, "Soft deleted");
    alert("Site moved to Trash (Admin can restore)!");
    loadSites();
  } catch (error) {
    alert("Error: " + error.message);
  }
}

// ============ WORKERS (Add, Edit, Delete) ============
async function addWorker(){
  if(!hasPerm('canWorkers')) return alert("⛔ ওয়ার্কার পরিবর্তনের অনুমতি নেই!");

  const name = document.getElementById('wName').value;
  const wa = document.getElementById('wWa').value;
  const type = document.getElementById('wType').value;
  const salType = document.getElementById('wSalType').value;
  const rate = parseFloat(document.getElementById('wRate').value);
  const imgUrl = document.getElementById('wImgPreview').dataset.url || "";
  const pinInput = document.getElementById('wPin');
  const pinVal = (pinInput && !pinInput.disabled) ? pinInput.value.trim() : "";
  if(!name || !wa || !rate) return alert("Fill all fields!");
  if(pinVal && !/^\d{4,6}$/.test(pinVal)) return alert("PIN ৪ থেকে ৬ ডিজিটের সংখ্যা হতে হবে!");
  if(pinVal && window._myRole === "manager" && !hasPerm('canResetPin')) {
    return alert(t("msg.perm_denied_pin"));
  }
  
  // নতুন ওয়ার্কার যোগ করার ক্ষেত্রে চেকগুলো
  if(!editingWorkerId) {
    // ১. Subscription Worker Limit চেক
    const t = await getTenantDoc();
    if(t) {
      const cnt = (await firebase.firestore().collection("workers").where("tenantId","==",TID()).get()).size;
      if(cnt >= (t.workersLimit || 5)) {
        return alert(`❌ ওয়ার্কার লিমিট শেষ (${t.workersLimit})। 💳 Subscription ট্যাব থেকে প্ল্যান আপগ্রেড করুন।`);
      }

            // ✅ Field Worker Limit চেক (tenant doc-এ না থাকলে plan থেকে fallback)
      const selectedMode = document.getElementById('wMode')?.value || "site";
      if(selectedMode === "market_visit") {
        const fwUsed = (await firebase.firestore().collection("workers")
          .where("tenantId","==",TID()).get()).docs
          .filter(d => d.data().workerMode === "market_visit" && d.data().deleted !== true).length;

        // tenant doc-এ fieldWorkerLimit না থাকলে settings/plans বা DEFAULT_PLANS থেকে নাও
        let fwLimit = t.fieldWorkerLimit;
        if(fwLimit === undefined || fwLimit === null) {
          try {
            const plansDoc = await firebase.firestore().collection("settings").doc("plans").get();
            const plans = (plansDoc.exists && plansDoc.data().plans) ? plansDoc.data().plans : DEFAULT_PLANS;
            const planData = plans[t.plan] || DEFAULT_PLANS[t.plan] || {};
            fwLimit = planData.fieldWorkerLimit || 0;
          } catch(e) { fwLimit = 0; }
        }

        if(fwUsed >= fwLimit) {
          return alert(`❌ ফিল্ড ওয়ার্কার লিমিট শেষ (${fwLimit})। 💳 Subscription ট্যাবে প্ল্যান আপগ্রেড করুন।`);
        }
      }
    }

    // ২. একই নাম্বার আগে থেকে আছে কি না
    const existing = await firebase.firestore().collection("workers")
      .where("tenantId", "==", TID()).get();
    const dup = existing.docs.some(d => String(d.data().whatsapp) === String(wa) && d.data().deleted !== true);
    if(dup) {
      const goEdit = confirm("❌ এই WhatsApp নাম্বার দিয়ে ইতিমধ্যে একজন ওয়ার্কার আছেন!\n\nতাকে কি এডিট করতে চান?");
      if(goEdit) {
        const dupDoc = existing.docs.find(d => String(d.data().whatsapp) === String(wa) && d.data().deleted !== true);
        const d = dupDoc.data();
        editWorker(dupDoc.id, d.name, d.whatsapp, d.workerType||"", d.salaryType, d.rate, d.imageUrl||"");
      }
      return;
    }
  }

  // workerData তৈরি
  const workerData = {
    name: name,
    whatsapp: wa,
    workerType: type || "Labour",
    salaryType: salType,
    rate: rate,
    imageUrl: imgUrl,
    updatedAt: Date.now(),
    fullHr: parseFloat(document.getElementById('wFullHr').value) || 8,
    halfHr: parseFloat(document.getElementById('wHalfHr').value) || 4,
    quarterHr: parseFloat(document.getElementById('wQuarterHr').value) || 2,
    otHr: parseFloat(document.getElementById('wOtHr').value) || 8,
    shiftTime: document.getElementById('wShiftTime').value || "09:00",
    // ✅ নতুন: Worker Mode ও Fuel Rate
    workerMode: document.getElementById('wMode')?.value || "site",
    fuelRatePerKm: parseFloat(document.getElementById('wFuelRate')?.value) || 0,
    tenantId: TID(),
    verifyOverride: {
      qr: document.getElementById('wQrOverride') ? document.getElementById('wQrOverride').value : "default",
      selfie: document.getElementById('wSelfieOverride') ? document.getElementById('wSelfieOverride').value : "default"
    }
  };

  if(editingWorkerId) {
    if(pinVal) {
      workerData.pin = pinVal;
      // ✅ PIN বদলালে সব সেশন বাতিল + pinVersion বাড়াও
      try {
        const prevDoc = await firebase.firestore().collection("workers").doc(editingWorkerId).get();
        const prev = prevDoc.exists ? prevDoc.data() : {};
        if(String(prev.pin || "1234") !== String(pinVal)) {
          workerData.pinVersion = (prev.pinVersion || 1) + 1;
          workerData.deviceLockEnabled = false;
          workerData.trustedDeviceId = null;
          workerData.passkeyCredentialId = null;
          workerData.isLoggedIn = false;
          workerData.activeDeviceId = null;
        }
      } catch(e) { console.log("pin change check err", e); }
    }
    await firebase.firestore().collection("workers").doc(editingWorkerId).update(workerData);
    alert("✅ Worker Updated!");
  } else {
    workerData.pin = pinVal || "1234";
    workerData.pinVersion = 1; // ✅ নতুন ওয়ার্কারের জন্য ডিফল্ট
    workerData.active = true;
    workerData.joinedAt = Date.now();
    workerData.deleted = false;
    await firebase.firestore().collection("workers").add(workerData);
    alert("✅ Worker Added!");
  }

  await logAudit("worker_saved", name, wa);

  await loadWorkers();
  resetWorkerForm();
}

function resetWorkerForm() {
  ['wName','wWa','wType','wRate','wShiftTime','wFullHr','wHalfHr','wQuarterHr','wOtHr'].forEach(id => {
    const el = document.getElementById(id);
    if(el) el.value = '';
  });
  const img = document.getElementById('wImgPreview');
  if(img) { img.style.display = 'none'; img.dataset.url = ''; }
  editingWorkerId = null;
  document.getElementById('saveWorkerBtn').textContent = "Save Worker";
  document.getElementById('saveWorkerBtn').style.background = "#10b981";
  document.getElementById('cancelWorkerBtn').style.display = "none";
  if(document.getElementById('wQrOverride')) document.getElementById('wQrOverride').value = 'default';
  if(document.getElementById('wSelfieOverride')) document.getElementById('wSelfieOverride').value = 'default';

  // ✅ নতুন যোগ করা PIN রিসেট লাইন
  if(document.getElementById('wPin')) document.getElementById('wPin').value = '';

  // ✅ নতুন: Worker Mode ও Fuel Rate রিসেট
  if(document.getElementById('wMode')) document.getElementById('wMode').value = 'site';
  if(document.getElementById('wFuelRate')) document.getElementById('wFuelRate').value = '';
  toggleWorkerModeFields();
  applyPinPermUI();
}

async function loadWorkers(){
  const s = await firebase.firestore().collection("workers")
    .where("tenantId", "==", TID())
    .get();

  let html = "";
  let options = "";
  let types = new Set();
  window._allWorkers = [];
  let activeCount = 0;

  s.docs.forEach(d => {
    const x = d.data();
    if(x.deleted === true) return; // ✅ সফট-ডিলিট হওয়া ওয়ার্কার লুকানো
    activeCount++;

    window._allWorkers.push({ id: d.id, name: x.name, whatsapp: x.whatsapp });
    if(x.workerType) types.add(x.workerType);

    const salLabel = t("salary." + (x.salaryType || "monthly"));
    const wType = x.workerType || t("worker.default_type");
    const modeIcon = x.workerMode === 'market_visit' ? '🛒 ' : '🏗 '; // ✅ নতুন আইকন

    html += `<div class="row" style="display:flex; justify-content:space-between; align-items:center; padding:10px; background:#1e293b; border-radius:8px; margin-bottom:8px;">
      <div>
        ${modeIcon}👷 <b>${x.name}</b> (${x.whatsapp}) <br>
        <span style="font-size:12px;color:#94a3b8;">${modeIcon}${wType} — ₹${x.rate}/${salLabel} | 🔑 PIN: ${x.pin || '1234'}</span>
      </div>
      <div>
        <button onclick="editWorker('${d.id}','${x.name}','${x.whatsapp}','${x.workerType||''}','${x.salaryType}','${x.rate}','${x.imageUrl||''}')" style="background:#3b82f6; margin-right:4px; padding:6px 10px;">${t("btn.edit")}</button>
        <button onclick="openRateModal('${d.id}','${x.name}','${x.rate}')" style="background:#f59e0b; margin-right:4px; padding:6px 10px;">${t("btn.rate")}</button>
        <button onclick="deleteWorker('${d.id}')" style="background:#ef4444; padding:6px 10px;">${t("btn.delete")}</button>
      </div>
    </div>`;
    options += `<option value="${d.id}">${modeIcon}${x.name} (${x.whatsapp})</option>`;
  });

  const header = t("admin.worker_list_header", { count: activeCount });
  document.getElementById('workersList').innerHTML = html
    ? `<h4 style="color:#60a5fa; margin-bottom:8px;">${header}</h4>` + html
    : `<p style="color:#94a3b8;">${t("admin.no_workers")}</p>`;

  ['ledgerWorker','attWorker','resetWorker','assignWorker'].forEach(id => {
    const el = document.getElementById(id);
    if(el) el.innerHTML = options;
  });

  if(document.getElementById('repWorker')) {
    document.getElementById('repWorker').innerHTML = `<option value="all">${t("admin.all_workers")}</option>` + options;
  }

  let typeOptions = "";
  types.forEach(tp => { typeOptions += `<option value="${tp}">`; });
  if(document.getElementById('workerTypes')) document.getElementById('workerTypes').innerHTML = typeOptions;
}

// ============ ASSIGNMENT LOGIC ============
async function assignWorkerToSite() {
  const workerId = document.getElementById('assignWorker').value;
  const siteId = document.getElementById('assignSite').value;
  
  if(!workerId || !siteId) return alert("Select both Worker and Site");

  // চেক করা হচ্ছে আগে থেকেই অ্যাসাইন করা আছে কি না
  const exist = await firebase.firestore().collection("assignments")
    .where("workerId", "==", workerId).where("siteId", "==", siteId).get();
    
  if(!exist.empty) {
    return alert("এই ওয়ার্কার ইতিমধ্যে এই সাইটে অ্যাসাইন করা আছে!");
  }

  await firebase.firestore().collection("assignments").add({
    workerId, siteId, assignedAt: Date.now(),tenantId: TID()
  });
  
  alert("Worker assigned successfully!");
  loadAssignments();
}

async function loadAssignments() {
  const snap = await firebase.firestore().collection("assignments").where ("tenantld","==",TID()).get();
  
  // ওয়ার্কার এবং সাইটের নাম বের করার জন্য ডেটা আনা
  const workersSnap = await firebase.firestore().collection("workers").where("ten antId","==",TID()).get();
  const sitesSnap = await firebase.firestore().collection("sites").where("tenant Id","==",TID()).get();
  
  const workers = {};
  workersSnap.docs.forEach(d => workers[d.id] = d.data().name);
  
  const sites = {};
  sitesSnap.docs.forEach(d => sites[d.id] = d.data().name);

  let html = "";
  snap.docs.forEach(d => {
    const x = d.data();
    html += `<div class="row">
      <div>👷 <b>${workers[x.workerId] || 'Unknown'}</b> ➡️ 🏗 <b>${sites[x.siteId] || 'Unknown'}</b></div>
      <button onclick="removeAssignment('${d.id}')" style="background: #ef4444;">Remove</button>
    </div>`;
  });
  
  document.getElementById('assignList').innerHTML = html || "No assignments yet.";
}

async function removeAssignment(id) {
  if(!confirm("Remove this worker from the site?")) return;
  await firebase.firestore().collection("assignments").doc(id).delete();
  alert("Assignment removed");
  loadAssignments();
}

async function editWorker(id, name, wa, type, salType, rate, imgUrl) {
  editingWorkerId = id;
  document.getElementById('wName').value = name;
  document.getElementById('wWa').value = wa;
  document.getElementById('wType').value = type;
  document.getElementById('wSalType').value = salType;
  document.getElementById('wRate').value = rate;

  try {
    const wDoc = await firebase.firestore().collection("workers").doc(id).get();
    if(wDoc.exists) {
      const wd = wDoc.data();
      if(document.getElementById('wFullHr')) document.getElementById('wFullHr').value = wd.fullHr || 8;
      if(document.getElementById('wHalfHr')) document.getElementById('wHalfHr').value = wd.halfHr || 4;
      if(document.getElementById('wQuarterHr')) document.getElementById('wQuarterHr').value = wd.quarterHr || 2;
      if(document.getElementById('wOtHr')) document.getElementById('wOtHr').value = wd.otHr || 8;
      if(document.getElementById('wShiftTime')) document.getElementById('wShiftTime').value = wd.shiftTime || "09:00";
      if(document.getElementById('wPin')) document.getElementById('wPin').value = wd.pin || "1234";

      // ✅ নতুন: Worker Mode ও Fuel Rate লোড
      if(document.getElementById('wMode')) document.getElementById('wMode').value = wd.workerMode || "site";
      if(document.getElementById('wFuelRate')) document.getElementById('wFuelRate').value = wd.fuelRatePerKm || "";
      toggleWorkerModeFields();

      const ov = wd.verifyOverride || {};
      if(document.getElementById('wQrOverride')) document.getElementById('wQrOverride').value = ov.qr || 'default';
      if(document.getElementById('wSelfieOverride')) document.getElementById('wSelfieOverride').value = ov.selfie || 'default';
    }
  } catch(e) { console.log("editWorker load error:", e); }
  
  if(imgUrl) {
    document.getElementById('wImgPreview').src = imgUrl;
    document.getElementById('wImgPreview').style.display = 'block';
    document.getElementById('wImgPreview').dataset.url = imgUrl;
  } else {
    document.getElementById('wImgPreview').style.display = 'none';
    document.getElementById('wImgPreview').dataset.url = '';
  }

  try {
    const assignSnap = await firebase.firestore().collection("assignments")
      .where("workerId", "==", id).orderBy("assignedAt", "desc").limit(1).get();
    if (!assignSnap.empty) {
      const currentSiteId = assignSnap.docs[0].data().siteId;
      document.getElementById('quickAssignSite').value = currentSiteId;
      const siteDoc = await firebase.firestore().collection("sites").doc(currentSiteId).get();
      if(siteDoc.exists) document.getElementById('quickAssignRadius').value = siteDoc.data().radius || 100;
    } else {
      document.getElementById('quickAssignSite').selectedIndex = 0;
      document.getElementById('quickAssignRadius').value = 100;
    }
  } catch(e) { console.log("editWorker assign load err:", e); }

  document.getElementById('saveWorkerBtn').textContent = "Update Worker";
  document.getElementById('saveWorkerBtn').style.background = "#3b82f6";
  document.getElementById('cancelWorkerBtn').style.display = "block";

  // ✅ নতুন: PIN ইনপুটের পারমিশন অনুযায়ী enable/disable সেট করা
  applyPinPermUI();
  
  document.getElementById('tab-workers').scrollIntoView({ behavior: 'smooth' });
}

async function deleteWorker(id) {
  try {
    // চেক ১: অ্যাটেনডেন্স আছে কি না
    const attCheck = await firebase.firestore().collection("attendance").where("workerId", "==", id).limit(1).get();
    // চেক ২: লেনদেন (advance/salary) আছে কি না
    const ledgerCheck = await firebase.firestore().collection("ledger").where("workerId", "==", id).limit(1).get();
    
    if(!attCheck.empty || !ledgerCheck.empty) {
      alert("❌ এই ওয়ার্কারের অ্যাটেনডেন্স বা টাকা লেনদেনের রেকর্ড আছে! ওয়ার্কার ডিলিট করা যাবে না।");
      return;
    }
    
    if(!confirm("Are you sure you want to delete this worker?")) return;
    
    // ✅ সফট ডিলিট: ডেটা মুছে না ফেলে deleted ফ্ল্যাগ সেট
    await firebase.firestore().collection("workers").doc(id).update({
      deleted: true,
      deletedAt: Date.now(),
      deletedBy: (window._myRole === "manager" ? "Manager: " : "Admin: ") + (localStorage.getItem("userName") || "")
    });
    await logAudit("worker_deleted", id, "Soft deleted");
    alert("Worker moved to Trash (Admin can restore)!");
    loadWorkers();
  } catch (error) {
    alert("Error: " + error.message);
  }
}

// ============ OTHERS ============
async function resetPin(){
  const id = document.getElementById('resetWorker').value;
  const newPin = document.getElementById('newPin').value || "1234";
  await firebase.firestore().collection("workers").doc(id).update({pin: newPin});
  alert("PIN reset to: " + newPin); 
  document.getElementById('newPin').value = "";
}

async function manualAttendance(){
  const date = document.getElementById('attDate').value;
  const workerId = document.getElementById('attWorker').value;
  const siteId = document.getElementById('attSite').value;
  const status = document.getElementById('attStatus').value;

  if(!date || !workerId) return alert("Select date and worker");

  try {
    const existing = await firebase.firestore().collection("attendance")
      .where("workerId", "==", workerId)
      .where("date", "==", date).get();

    if(!existing.empty) {
      // ✅ একাধিক ডুপ্লিকেট থাকলে প্রথমটি আপডেট ও বাকিগুলো ডিলিট
      const batch = firebase.firestore().batch();
      existing.docs.forEach((docSnap, idx) => {
        if(idx === 0) {
          batch.update(docSnap.ref, {
            siteId: siteId,
            status: status,
            updatedAt: Date.now(),
            manual: true,
            tenantId: TID()
          });
        } else {
          batch.delete(docSnap.ref);
        }
      });
      await batch.commit();
      alert("Attendance Updated successfully!");
    } else {
      await firebase.firestore().collection("attendance").add({
        workerId, siteId, date, status,
        manual: true, createdAt: Date.now(),
        tenantId: TID()
      });
      alert("Attendance saved!");
    }

    loadAttendance();
    loadAdminCalendar(); // ✅ ক্যালেন্ডার সাথে সাথে রিফ্রেশ

  } catch(e) {
    alert("Error: " + e.message);
  }
}

async function loadAttendance(){
  const s = await firebase.firestore().collection("attendance").where(" tenantId","==",TID()).orderBy("cr eatedAt","desc").limit(20).get();
  
  if(s.empty) {
    document.getElementById('attList').innerHTML = "<p style='color:#94a3b8;'>No recent attendance records.</p>";
    return;
  }
  
  const workersSnap = await firebase.firestore().collection("workers").get();
  const workers = {};
  workersSnap.docs.forEach(d => workers[d.id] = d.data().name);

  let html = "";
  s.docs.forEach(d => {
    const x = d.data();
    const wName = workers[x.workerId] || "Unknown Worker";
    const statusColor = x.status === "present" ? "#10b981" : 
  (x.status === "absent" ? "#ef4444" : 
  (x.status === "holiday" ? "#3b82f6" : 
  (x.status === "pending" ? "#f59e0b" : "#f59e0b")));
    
    const entryType = x.manual ? `<span style="background:#8b5cf6; color:white; font-size:10px; padding:2px 5px; border-radius:4px;">By Admin</span>` : `<span style="background:#0ea5e9; color:white; font-size:10px; padding:2px 5px; border-radius:4px;">By Worker</span>`;
    
    let timeDetails = "";
    if(!x.manual) {
      const st = x.startTime ? new Date(x.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : "N/A";
      if(x.endTime) {
        const et = new Date(x.endTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        timeDetails = `<div style="font-size:12px; color:#94a3b8; margin-top:4px;">⏱ ${st} - ${et} | ${x.durationMin || 0} mins</div>`;
      } else {
        timeDetails = `<div style="font-size:12px; color:#f59e0b; margin-top:4px;">⏱ Started: ${st} | 🟢 Running</div>`;
      }
    } else {
      timeDetails = `<div style="font-size:12px; color:#94a3b8; margin-top:4px;">📝 Manually entered</div>`;
    }

    html += `
      <div class="row" style="display: flex; justify-content: space-between; padding: 12px; margin-bottom: 8px; background: #1e293b; border-radius: 8px; border-left: 4px solid ${statusColor};">
        <div>
          <b>${wName}</b> ${entryType} <br>
          <span style="font-size: 12px; color: #94a3b8;">📅 ${x.date}</span>
          ${timeDetails}
        </div>
        <div style="text-align: right; display: flex; flex-direction: column; align-items: flex-end;">
          <span style="font-weight: bold; color: ${statusColor}; margin-bottom: 5px;">${x.status.toUpperCase()}</span>
          <button onclick="openEditAttModal('${d.id}', '${wName}', '${x.status}')" style="background:#3b82f6; padding:4px 8px; font-size:12px; width:auto;">✏️ Edit</button>
        </div>
      </div>
    `;
  });
  
  document.getElementById('attList').innerHTML = html;
}

// Edit Modal Open
function openEditAttModal(id, name, status) {
  document.getElementById('editAttId').value = id;
  document.getElementById('editAttWorkerName').textContent = "Worker: " + name;
  document.getElementById('editAttStatus').value = status;
  document.getElementById('editAttModal').style.display = 'flex';
}

function closeEditAttModal() {
  document.getElementById('editAttModal').style.display = 'none';
}

// Update Attendance in DB
async function updateAttendance() {
if(!hasPerm('canAttendance')) return alert("⛔ অ্যাটেনডেন্সের অনুমতি নেই!");
  const id = document.getElementById('editAttId').value;
  const newStatus = document.getElementById('editAttStatus').value;
  
  await firebase.firestore().collection("attendance").doc(id).update({
    status: newStatus,
    updatedAt: Date.now(),
    manual: true // এডিট করলে সেটি ম্যানুয়াল হিসেবে গণ্য হবে
  });
  
 await logAudit("attendance_updated", id, newStatus);
  
  alert("Attendance updated successfully!");
  closeEditAttModal();
  loadAttendance();
}

async function addHoliday(){
 if(!hasPerm('canQRHoliday')) return alert("⛔ ছুটি যোগের অনুমতি নেই!");
  const date = document.getElementById('holDate').value;
  const name = document.getElementById('holName').value;
  const paid = document.getElementById('holPaid').checked;
  
  if(!date || !name) return alert("Enter date and name");
  await firebase.firestore().collection("holidays").add({ date, name, paid ,tenantId: TID()});
  alert("Holiday added!"); loadHolidays();
  await logAudit("holiday_added", date, name);
}

async function loadHolidays(){
  const s = await firebase.firestore().collection("holidays").where("ten antld","==",TID()).orderBy("date") .get();
  document.getElementById('holList').innerHTML = s.docs.map(d=>{
    const x = d.data();
    return `<div class="row">🎉 ${x.date} — ${x.name} ${x.paid?"(Paid)":""}
      <button onclick="deleteDoc('holidays','${d.id}')" style="background:#ef4444;">🗑</button></div>`;
  }).join("");
}

async function deleteDoc(col, id){
  if(!confirm("Are you sure you want to delete?")) return;
  await firebase.firestore().collection(col).doc(id).delete();
  alert("Deleted"); 
  loadHolidays();
}

async function saveSettings(){
  await firebase.firestore().collection("settings").doc(TID()).set({
    gps: document.getElementById('setGps').checked,
    qr: document.getElementById('setQr').checked,
    selfie: document.getElementById('setSelfie').checked,
    otRate: parseFloat(document.getElementById('setOtRate').value) || 100 // নতুন
  });
  alert("Settings saved");
}

async function loadSettings(){
  const d = await firebase.firestore().collection("settings").doc(TID()).get();
  if(d.exists){
    const x = d.data();
    document.getElementById('setGps').checked = !!x.gps;
    document.getElementById('setQr').checked = !!x.qr;
    document.getElementById('setSelfie').checked = !!x.selfie;
    document.getElementById('setOtRate').value = x.otRate || 100; // নতুন
  }
}

async function generateQR(){
 if(!hasPerm('canQRHoliday')) return alert("⛔ QR তৈরির অনুমতি নেই!");
  const siteId = document.getElementById('qrSite').value;
  if(!siteId) return alert("Please select a site!");
  
  const qrBox = document.getElementById('qrBox');
  qrBox.innerHTML = "Generating QR...";
  
  const date = new Date().toISOString().slice(0,10);
  const code = siteId + "_" + date + "_" + Math.random().toString(36).slice(2,8);
  
  try {
    await firebase.firestore().collection("qr_codes").add({
      siteId: siteId, date: date, code: code, createdAt: Date.now(),tenantId: TID()
    });
    
    // QR কোড ইমেজ হিসেবে তৈরি করা (API ব্যবহার করে, যা ১০০% কাজ করবে)
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(code)}`;
    
    qrBox.innerHTML = `
      <div style="background: white; padding: 15px; border-radius: 10px; display: inline-block;">
        <img src="${qrUrl}" alt="QR Code" style="display: block; margin: auto;">
        <p style="color: black; font-weight: bold; margin-top: 10px; font-size: 14px;">${code}</p>
      </div>
      <br>
      <button onclick="window.print()" style="width:100%; padding:10px; margin-top:10px; background:#3b82f6; border-radius:5px;">🖨 Print QR</button>
    `;
    
  } catch(e) {
    qrBox.innerHTML = `<p style="color: red;">Error: ${e.message}</p>`;

   }
   await logAudit("qr_generated", siteId, code);
}

// গ্লোবাল ভেরিয়েবল

// গ্লোবাল ভেরিয়েবল


// ডিটেইলস দেখানোর ফাংশন




// শেয়ার ফাংশন


// Quick Assign ফাংশন
async function quickAssign() {
  const workerId = editingWorkerId || document.getElementById('assignWorker').value;
  const siteId = document.getElementById('quickAssignSite').value;
  const radiusInput = document.getElementById('quickAssignRadius').value;
  
  if(!workerId) return alert("আগে ওয়ার্কার সেভ করুন বা এডিট করুন!");
  if(!siteId) return alert("সাইট সিলেক্ট করুন!");

  try {
    // ১. সাইটের রেডিয়াস আপডেট করা
    if(radiusInput) {
      await firebase.firestore().collection("sites").doc(siteId).update({
        radius: parseInt(radiusInput)
      });
    }

    // ২. আগের সব অ্যাসাইনমেন্ট খুঁজে বের করা
    const oldAssignments = await firebase.firestore().collection("assignments")
      .where("workerId", "==", workerId).get();
      
    const batch = firebase.firestore().batch();
    oldAssignments.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    
    // ৩. নতুন সাইট অ্যাসাইন করা
    const newAssignRef = firebase.firestore().collection("assignments").doc();
    batch.set(newAssignRef, {
      workerId: workerId, 
      siteId: siteId, 
      assignedAt: Date.now(),tenantId: TID()
    });

    await batch.commit();
    
    alert("সফলভাবে অ্যাসাইন করা হয়েছে এবং সাইটের রেডিয়াস আপডেট হয়েছে!");
    
    loadAssignments();
    loadWorkers(); 
    
  } catch (error) {
    console.error("Assignment error: ", error);
    alert("অ্যাসাইন করতে সমস্যা হয়েছে: " + error.message);
  }
}

// ============ WORKER DASHBOARD LOGIC ============

let workerMap, workerMarker, siteMarker;
let currentSite = null;
let watchId = null;
let timerInterval = null;
let startTime = null;
let currentAttendanceDocId = null;
let currentWorkerData = null; // প্রোফাইল ডেটা রাখার জন্য

async function initWorker() {
  const workerId = localStorage.getItem("workerId");
  if(!workerId) return location.href="index.html";

  // ✅ Stale Session Auto-Close চেক
  try {
    const { autoClosedCount, stillRunningOld } = await checkAndAutoCloseStaleSessions(workerId);
    if(autoClosedCount > 0) {
      setTimeout(() => {
        alert("⚠️ আপনার আগের একটি কাজের সেশন ১৬ ঘণ্টা পূর্ণ হওয়ায় স্বয়ংক্রিয়ভাবে বন্ধ হয়েছে।\nঅ্যাডমিন যাচাই করবেন।");
      }, 1000);
    }
    window._staleStillRunning = stillRunningOld;
  } catch(e) { console.log(e); }

  try {
    // ১. ওয়ার্কারের ডেটা লোড
    const wDoc = await firebase.firestore().collection("workers").doc(workerId).get();
    if(!wDoc.exists) {
      alert("Worker data not found!");
      return location.href="index.html";
    }
    currentWorkerData = wDoc.data();
    if(currentWorkerData.tenantId) localStorage.setItem("tenantId", currentWorkerData.tenantId);

    // ✅ First-Time Device Lock Setup Screen
    if(!currentWorkerData.deviceLockEnabled) {
      const setupScreen = document.getElementById("deviceSetupScreen");
      if(setupScreen) setupScreen.style.display = "flex";
    }

    // হেডার আপডেট
    document.getElementById("topWorkerName").textContent = currentWorkerData.name || "Worker";
    document.getElementById("topWorkerType").textContent = currentWorkerData.workerType || "Worker";
    if(currentWorkerData.imageUrl) document.getElementById("topProfileImg").src = currentWorkerData.imageUrl;

    const rateEl = document.getElementById("workerRate");
    if (rateEl) {
      rateEl.dataset.real = `₹${currentWorkerData.rate} / ${currentWorkerData.salaryType}`;
      rateEl.textContent = "●●●●●"; // ✅ ডিফল্ট হাইড
    }

    // ✅ ছুটির আবেদন লিস্ট লোড (উভয় মোডে কাজ করবে)
    loadWorkerLeaves(workerId);

    // ✅ MARKET VISIT MODE: Site/Verification UI লুকিয়ে Market UI দেখাও
    if(currentWorkerData.workerMode === "market_visit") {
      const sb = document.getElementById("siteBox"); if(sb) sb.style.display = "none";
      const wt = document.getElementById("workTimerCard"); if(wt) wt.style.display = "none";
      const vs = document.getElementById("verificationSection"); if(vs) vs.style.display = "none";
      initMarketVisitMode();
      loadWorkerLedger(workerId);
      loadCalendarAndSalary(workerId, viewingMonth);
      loadPendingPayments(workerId);
      loadPaymentHistory(workerId);
      setInterval(() => {
        loadPendingPayments(workerId);
        loadPaymentHistory(workerId);
      }, 30000);
      return;
    }

    // ===== SITE WORKER (পুরনো ফ্লো) =====
    // ২. অ্যাসাইন করা সাইট খোঁজা
    const assignSnap = await firebase.firestore().collection("assignments")
      .where("workerId", "==", workerId)
      .orderBy("assignedAt", "desc")
      .limit(1).get();

    if(assignSnap.empty) {
      document.getElementById("siteDetails").textContent = "❌ You are not assigned to any site yet.";
      document.getElementById("distanceText").textContent = "";
      return;
    }

    const siteId = assignSnap.docs[0].data().siteId;
    const siteDoc = await firebase.firestore().collection("sites").doc(siteId).get();

    if(!siteDoc.exists) {
      document.getElementById("siteDetails").textContent = "❌ Site details not found in database.";
      return;
    }

    currentSite = siteDoc.data();
    currentSite.id = siteId;

    // ৩. লোকেশন চেক
    const siteLat = parseFloat(currentSite.lat);
    const siteLng = parseFloat(currentSite.lng);

    if(isNaN(siteLat) || isNaN(siteLng)) {
      document.getElementById("siteDetails").innerHTML = `❌ <b>${currentSite.name}</b> এর লোকেশন সেট করা নেই!`;
      document.getElementById("distanceText").textContent = "";
      return;
    }

    // ৪. সাইটের তথ্য দেখানো
    document.getElementById("siteDetails").innerHTML = `<b>${currentSite.name}</b><br>${currentSite.address || 'No address'}`;
    document.getElementById("distanceText").textContent = "Distance: Calculating...";

    // ৫. ম্যাপ লোড করা
    const mapContainer = document.getElementById('workerMap');
    mapContainer.innerHTML = "";
    workerMap = L.map('workerMap').setView([siteLat, siteLng], 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(workerMap);
    siteMarker = L.circle([siteLat, siteLng], {
      color: 'red', fillColor: '#f03', fillOpacity: 0.2, radius: currentSite.radius || 100
    }).addTo(workerMap);

    // ৬. নিজের লোকেশন ট্র্যাক করা + লোডিং
    startWatchingLocation(siteLat, siteLng);
    loadWorkerLedger(workerId);
    checkVerificationSettings();
    checkTodayAttendance(workerId);
    loadCalendarAndSalary(workerId, viewingMonth);
    loadPendingPayments(workerId);
    loadPaymentHistory(workerId);

    // প্রতি ৩০ সেকেন্ড পর পর পেমেন্ট চেক (অটো রিফ্রেশ)
    setInterval(() => {
      loadPendingPayments(workerId);
      loadPaymentHistory(workerId);
    }, 30000);

  } catch(error) {
    console.error(error);
    alert("Error loading dashboard: " + error.message);
  }
}

async function checkVerificationSettings() {
  if(currentWorkerData && currentWorkerData.workerMode === "market_visit") return;
  // ✅ tenantId ঠিকভাবে বের করা হলো (এরর সমাধান)
  const tenantId = (currentWorkerData && currentWorkerData.tenantId) || (typeof TID === 'function' ? TID() : "") || "";

  const settingsDoc = await firebase.firestore().collection("settings").doc(tenantId).get();
  if(!settingsDoc.exists) return;
  
  const st = settingsDoc.data();
  const ov = (currentWorkerData && currentWorkerData.verifyOverride) || {};
  
  const qrRequired = ov.qr === "on" ? true : ov.qr === "off" ? false : !!st.qr;
  const selfieRequired = ov.selfie === "on" ? true : ov.selfie === "off" ? false : !!st.selfie;
  
  let showVerification = false;
  if(qrRequired) {
    document.getElementById("qrVerifyBox").style.display = "block";
    showVerification = true;
  }
  if(selfieRequired) {
    document.getElementById("selfieVerifyBox").style.display = "block";
    showVerification = true;
  }
  if(showVerification) {
    document.getElementById("verificationSection").style.display = "block";
  }
}

function startWatchingLocation(siteLat, siteLng) {
  if(currentWorkerData && currentWorkerData.workerMode === "market_visit") return;
  if(!navigator.geolocation) return alert("GPS not supported");
  
  if(watchId) navigator.geolocation.clearWatch(watchId); // আগের ট্র্যাকিং বন্ধ
  
  watchId = navigator.geolocation.watchPosition(pos => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    
    if(!workerMarker) {
      workerMarker = L.marker([lat, lng]).addTo(workerMap).bindPopup("You are here");
    } else {
      workerMarker.setLatLng([lat, lng]);
    }
    
    // দূরত্ব হিসাব
    const dist = distanceInMeters(lat, lng, siteLat, siteLng);
    window._lastKnownDist = dist; // ✅ stopWork()-এর ফলব্যাকের জন্য
    document.getElementById("distanceText").textContent = `Distance: ${dist.toFixed(0)} meters (Radius: ${currentSite.radius}m)`;
    
    // ===== Start বাটন এনাবল/ডিজেবল + Shift Time চেক =====
    const startBtn = document.getElementById("startBtn");
    const startVisible = startBtn && startBtn.style.display !== "none";
    
    if(startVisible && dist <= currentSite.radius && startBtn.textContent.includes("Start")) {
      const now = new Date();
      const currentTime = now.getHours().toString().padStart(2, '0') + ":" + now.getMinutes().toString().padStart(2, '0');
      const shiftTime = currentWorkerData.shiftTime || "09:00";
      
      if(currentTime < shiftTime) {
        startBtn.disabled = true;
        startBtn.style.opacity = "0.5";
        document.getElementById("statusText").textContent = `Your shift starts at ${shiftTime}`;
      } else {
        startBtn.disabled = false;
        startBtn.style.opacity = "1";
        document.getElementById("statusText").textContent = "Ready to start";
      }
    } else if(startVisible && dist > currentSite.radius && startBtn.textContent.includes("Start")) {
      startBtn.disabled = true;
      startBtn.style.opacity = "0.5";
      document.getElementById("statusText").textContent = "Too far from site";
    }

    // ===== ✅ Stop Work বাটনেও Geo-Fence চেক =====
    const stopBtn = document.getElementById("stopBtn");
    if(stopBtn && stopBtn.style.display !== "none") {
      if(dist > currentSite.radius) {
        stopBtn.disabled = true;
        stopBtn.style.opacity = "0.5";
        stopBtn.textContent = "⛔ Too Far — Go Back to Site";
        document.getElementById("statusText").textContent = `সাইট থেকে ${dist.toFixed(0)}m দূরে — Stop করতে রেডিয়াসে ফিরুন`;
      } else {
        stopBtn.disabled = false;
        stopBtn.style.opacity = "1";
        stopBtn.textContent = "⏹ Stop Work";
        document.getElementById("statusText").textContent = "Working...";
      }
    }

    // ===== ✅ QR ও Selfie বাটনেও Geo-Fence লক =====
    const qrBtn = document.getElementById("qrScanBtn");
    const selfieBtn = document.getElementById("selfieBtn");
    const geoWarn = document.getElementById("geoVerifyWarning");

    if(dist > currentSite.radius) {
      if(qrBtn) {
        qrBtn.disabled = true;
        qrBtn.style.opacity = "0.5";
        qrBtn.textContent = "⛔ Too Far — Come to Site for QR";
      }
      if(selfieBtn) {
        selfieBtn.disabled = true;
        selfieBtn.style.opacity = "0.5";
        selfieBtn.textContent = "⛔ Too Far — Come to Site for Selfie";
      }
      if(geoWarn) {
        geoWarn.style.display = "block";
        geoWarn.textContent = `⛔ আপনি সাইট থেকে ${dist.toFixed(0)}m দূরে! QR বা সেলফি নেওয়ার আগে সাইটের ${currentSite.radius}m রেডিয়াসে ফিরে আসুন।`;
      }
      // স্ক্যানার খোলা থাকলে সাথে সাথে বন্ধ করে দাও
      if(typeof qrScanner !== "undefined" && qrScanner) {
        try {
          qrScanner.stop().then(() => {
            qrScanner = null;
            const r = document.getElementById("reader");
            if(r) r.style.display = "none";
            alert("⛔ আপনি রেডিয়াসের বাইরে চলে গেছেন! QR স্ক্যানার বন্ধ করা হয়েছে।");
          }).catch(()=>{});
        } catch(e) {}
      }
    } else {
      if(qrBtn) {
        qrBtn.disabled = false;
        qrBtn.style.opacity = "1";
        qrBtn.textContent = "📷 Scan QR";
      }
      if(selfieBtn) {
        selfieBtn.disabled = false;
        selfieBtn.style.opacity = "1";
        selfieBtn.textContent = "🤳 Take Selfie";
      }
      if(geoWarn) geoWarn.style.display = "none";
    }
    
  }, err => {
    console.log("GPS Error: ", err);
    document.getElementById("distanceText").textContent = "GPS Error: Please allow location access.";
    
    // ✅ ৩০ সেকেন্ড পর রিট্রাই
    setTimeout(() => {
      if(document.getElementById("distanceText").textContent.includes("GPS Error")) {
        startWatchingLocation(siteLat, siteLng);
      }
    }, 30000);
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
}
function goToSite() {
  if(!currentSite || !currentSite.lat || !currentSite.lng) {
    return alert("Site location not found! Please contact admin.");
  }
  
  let url = "";
  if(workerMarker) {
    const wLat = workerMarker.getLatLng().lat;
    const wLng = workerMarker.getLatLng().lng;
    url = `https://www.google.com/maps/dir/?api=1&origin=${wLat},${wLng}&destination=${currentSite.lat},${currentSite.lng}&travelmode=driving`;
  } else {
    url = `https://www.google.com/maps/search/?api=1&query=${currentSite.lat},${currentSite.lng}`;
  }
  
  window.open(url, '_blank');
}

function distanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

async function checkTodayAttendance(workerId) {
  const today = new Date().toISOString().slice(0, 10);

  // ১. যেকোনো তারিখের চলমান সেশন খোঁজা
  const allSnap = await firebase.firestore().collection("attendance")
    .where("workerId", "==", workerId).get();

  let runningDoc = null;
  allSnap.docs.forEach(d => {
    const x = d.data();
    if(x.startTime && !x.endTime) runningDoc = { id: d.id, data: x };
  });

  if(runningDoc) {
    const a = runningDoc.data;
    const elapsed = Date.now() - a.startTime;

    if(elapsed >= 16 * 3600 * 1000) {
      // ১৬ ঘণ্টা পার → অটো-ক্লোজ করে নিচের আজকের চেক চলবে
      await checkAndAutoCloseStaleSessions(workerId);
    } else {
      // ✅ চলমান সেশন রিস্টোর: Start লুকিয়ে Stop দেখাও
      currentAttendanceDocId = runningDoc.id;
      startTime = a.startTime;

      const startBtn = document.getElementById("startBtn");
      const stopBtn = document.getElementById("stopBtn");
      if(startBtn) startBtn.style.display = "none";
      if(stopBtn) {
        stopBtn.style.display = "block";
        stopBtn.disabled = false;
        stopBtn.style.opacity = "1";
        stopBtn.textContent = "⏹ Stop Work";
      }
      document.getElementById("statusText").textContent = "Working...";
      startTimer();
      return;
    }
  }

  // ২. আজকের সম্পন্ন সেশন চেক
  const snap = await firebase.firestore().collection("attendance")
    .where("workerId", "==", workerId)
    .where("date", "==", today).get();

  if(!snap.empty) {
    const data = snap.docs[0].data();
    currentAttendanceDocId = snap.docs[0].id;

    if(data.startTime && !data.endTime) {
      startTime = data.startTime;
      document.getElementById("startBtn").style.display = "none";
      document.getElementById("stopBtn").style.display = "block";
      document.getElementById("statusText").textContent = "Working...";
      startTimer();
    } else if(data.endTime) {
      document.getElementById("startBtn").style.display = "none";
      document.getElementById("statusText").textContent = "Work Completed for Today";
    }
  }
}

async function startWork() {
  // ✅ পুরনো রানিং সেশন চেক
  const workerId = localStorage.getItem("workerId");
  const allAtt = await firebase.firestore().collection("attendance")
    .where("workerId", "==", workerId).get();
  const runningDoc = allAtt.docs.find(d => {
    const x = d.data();
    return x.startTime && !x.endTime;
  });

  if (runningDoc) {
    const a = runningDoc.data();
    const elapsed = Date.now() - a.startTime;
    if (elapsed < 16 * 3600 * 1000) {
      return alert("⏳ আপনার আগের কাজের সেশন এখনো চলমান! ১৬ ঘণ্টা পূর্ণ হলে স্বয়ংক্রিয়ভাবে বন্ধ হবে।");
    } else {
      await checkAndAutoCloseStaleSessions(workerId);
    }
  }

  // ✅ tenantId ঠিকভাবে বের করা হলো (এরর সমাধান)
  const tenantId = (currentWorkerData && currentWorkerData.tenantId) || (typeof TID === 'function' ? TID() : "") || "";

  // ১. ভেরিফিকেশন চেক (Global + Per-Worker Override)
  const settingsDoc = await firebase.firestore().collection("settings").doc(tenantId).get();
  if (settingsDoc.exists) {
    const st = settingsDoc.data();
    const ov = (currentWorkerData && currentWorkerData.verifyOverride) || {};

    const qrRequired = ov.qr === "on" ? true : ov.qr === "off" ? false : !!st.qr;
    const selfieRequired = ov.selfie === "on" ? true : ov.selfie === "off" ? false : !!st.selfie;

    if (qrRequired && !isQrVerified) return alert("Please scan the site QR code first!");
    if (selfieRequired && !isSelfieVerified) return alert("Please upload a selfie first!");
  }

  // ২. কাজ শুরু করার লজিক
  const today = new Date().toISOString().slice(0, 10);

  startTime = Date.now();
  const docRef = await firebase.firestore().collection("attendance").add({
    workerId: workerId,
    siteId: currentSite.id,
    date: today,
    startTime: startTime,
    status: "present",
    createdAt: Date.now(),
    tenantId: tenantId
  });

  currentAttendanceDocId = docRef.id;

  // ৩. UI আপডেট
  document.getElementById("startBtn").style.display = "none";
  document.getElementById("stopBtn").style.display = "block";
  document.getElementById("statusText").textContent = "Working...";

  startTimer();
}
function startTimer() {
  if(timerInterval) clearInterval(timerInterval);
  
  timerInterval = setInterval(() => {
    const now = Date.now();
    const diff = now - startTime;
    
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    
    document.getElementById("timerDisplay").textContent = 
      `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }, 1000);
}

// গ্লোবাল ভেরিয়েবল
let pendingStopData = null;


async function stopWork() {
  if(!currentAttendanceDocId) return;

  // ✅ Geo-Fence চেক (GPS না পেলে শেষ পরিচিত দূরত্ব / কনফার্ম)
  let dist = (typeof window._lastKnownDist === "number") ? window._lastKnownDist : null;
  let geoOk = false;

  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 8000 });
    });
    dist = distanceInMeters(
      pos.coords.latitude, pos.coords.longitude,
      parseFloat(currentSite.lat), parseFloat(currentSite.lng)
    );
    geoOk = true;
    window._lastKnownDist = dist;
  } catch(e) {
    // GPS ব্যর্থ → dist আগের মান থাকতে পারে
  }

  const radius = currentSite.radius || 100;

  if(dist !== null && dist > radius) {
    return alert(`⛔ আপনি সাইট থেকে ${dist.toFixed(0)} মিটার দূরে আছেন!\nStop Work করতে সাইটের ${radius}m রেডিয়াসের ভেতরে ফিরে আসুন।`);
  }

  if(!geoOk && dist === null) {
    const ok = confirm("📍 লোকেশন যাচাই করা যাচ্ছে না (GPS বন্ধ/অনুমতি নেই)। তবুও কি Stop Work করবেন?");
    if(!ok) return;
  }

  const endTime = Date.now();
  const diffMins = Math.floor((endTime - startTime) / 60000);
  const diffHrs = diffMins / 60;

  // অ্যাডমিনের সেট করা রুলস (না থাকলে ডিফল্ট)
  const fullHr = parseFloat(currentWorkerData.fullHr) || 8;
  const halfHr = parseFloat(currentWorkerData.halfHr) || 4;
  const quarterHr = parseFloat(currentWorkerData.quarterHr) || 2;

  let statusMsg = "";
  let finalStatus = "absent";

  // সময় দেখে স্ট্যাটাস ক্যালকুলেশন
  if (diffHrs >= fullHr) {
    finalStatus = "present";
    statusMsg = `আপনি ${diffHrs.toFixed(1)} ঘণ্টা কাজ করেছেন। এটি Full Present হিসেবে গণ্য হবে। আপনি কি কাজ বন্ধ করতে চান?`;
  } else if (diffHrs >= halfHr) {
    finalStatus = "half";
    statusMsg = `আপনি ${diffHrs.toFixed(1)} ঘণ্টা কাজ করেছেন। এটি Half Present হিসেবে গণ্য হবে। আপনি কি কাজ বন্ধ করতে চান?`;
  } else if (diffHrs >= quarterHr) {
    finalStatus = "quarter";
    statusMsg = `আপনি ${diffHrs.toFixed(1)} ঘণ্টা কাজ করেছেন। এটি Quarter Present হিসেবে গণ্য হবে। আপনি কি কাজ বন্ধ করতে চান?`;
  } else {
    finalStatus = "absent";
    statusMsg = `আপনি মাত্র ${diffMins} মিনিট কাজ করেছেন। এটি Absent হিসেবে রেকর্ড হবে। আপনি কি কাজ বন্ধ করতে চান?`;
  }

  // পেন্ডিং ডেটা সেভ করে রাখা
  pendingStopData = {
    endTime: endTime,
    diffMins: diffMins,
    finalStatus: finalStatus
  };

  // কাস্টম মডাল দেখানো
  document.getElementById('modalMessage').textContent = statusMsg;
  document.getElementById('confirmModal').style.display = 'flex';
}

// ক্যানসেল করলে
function cancelStopWork() {
  document.getElementById('confirmModal').style.display = 'none';
  pendingStopData = null; // ডেটা মুছে ফেলা
}

// কনফার্ম করলে (হ্যাঁ)
async function confirmStopWork() {
  if(!pendingStopData) return;
  
  document.getElementById('confirmModal').style.display = 'none';
  const { endTime, diffMins, finalStatus } = pendingStopData;
  
  if(timerInterval) clearInterval(timerInterval);
  
  try {
    await firebase.firestore().collection("attendance").doc(currentAttendanceDocId).update({
      endTime: endTime,
      durationMin: diffMins,
      status: finalStatus
    });
    
    document.getElementById("stopBtn").style.display = "none";
    document.getElementById("statusText").textContent = "Work Completed for Today (" + finalStatus.toUpperCase() + ")";
    
    // সফলভাবে সেভ হলে পেজ রিফ্রেশ করে দেওয়া ভালো
    setTimeout(() => location.reload(), 1500);
    
  } catch(e) {
    alert("Error saving attendance: " + e.message);
  }
  
  pendingStopData = null;
}

// ============ SHARE APP (Admin) ============
function shareApp() {
  const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, "");
  const url = base + "index.html";
  if (navigator.share) {
    navigator.share({ title: "Attendance App", text: "আমাদের অ্যাপ ব্যবহার করুন:", url }).catch(console.log);
  } else {
    navigator.clipboard.writeText(url).then(() => alert("লিংক কপি হয়েছে!"));
  }
}

// ============ WORKER PANEL ADDITIONS ============
async function loadWorkerProfile(workerId) {
  const wDoc = await firebase.firestore().collection("workers").doc(workerId).get();
  if(wDoc.exists) {
    const wd = wDoc.data();
    
    if(wd.imageUrl) {
      const img = document.getElementById("workerProfileImg");
      img.src = wd.imageUrl;
      img.style.display = "block";
    }
    
    document.getElementById("workerTypeDisplay").textContent = wd.workerType || "Worker";
    document.getElementById("workerRateDisplay").textContent = `₹${wd.rate} / ${wd.salaryType}`;
    
    // ভবিষ্যতে লেজার থেকে ডেটা আসবে, আপাতত ডামি বা ০ দেখাচ্ছে
    document.getElementById("closingBalance").textContent = "₹0"; 
    document.getElementById("advanceTaken").textContent = "₹0";
  }
}

// Panic বাটনের লজিক
// ============ PANIC BUTTON WITH VOICE RECORDING ============
let panicMediaRecorder = null;
let panicChunks = [];
let panicVoiceBase64 = "";
let panicRecTimer = null;

function triggerPanic() {
  document.getElementById("panicModal").style.display = "flex";
}

function closePanicModal() {
  if(panicMediaRecorder && panicMediaRecorder.state === "recording") {
    panicMediaRecorder.stop();
  }
  if(panicRecTimer) clearTimeout(panicRecTimer);
  document.getElementById("panicModal").style.display = "none";
  panicVoiceBase64 = "";
  const playBtn = document.getElementById("panicPlayBtn");
  if(playBtn) playBtn.style.display = "none";
  document.getElementById("panicRecStatus").textContent = "🎙️ ভয়েস রেকর্ডিং (সর্বোচ্চ ১৫ সেকেন্ড)";
}

async function togglePanicRecording() {
  const btn = document.getElementById("panicRecBtn");
  const status = document.getElementById("panicRecStatus");

  if(panicMediaRecorder && panicMediaRecorder.state === "recording") {
    panicMediaRecorder.stop();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    panicChunks = [];
    panicMediaRecorder = new MediaRecorder(stream);

    panicMediaRecorder.ondataavailable = e => { if(e.data.size > 0) panicChunks.push(e.data); };
    panicMediaRecorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      if(panicRecTimer) clearTimeout(panicRecTimer);
      btn.textContent = "🎙️ Record Voice";

      const blob = new Blob(panicChunks, { type: "audio/webm" });
      if(blob.size > 300 * 1024) {
        status.textContent = "⚠️ অডিও বড় হয়ে গেছে, ছোট রেকর্ড করুন";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        panicVoiceBase64 = reader.result.split(",")[1];
        status.textContent = "✅ ভয়েস রেকর্ড হয়েছে";
        const playBtn = document.getElementById("panicPlayBtn");
        if(playBtn) playBtn.style.display = "block";
      };
      reader.readAsDataURL(blob);
    };

    panicMediaRecorder.start();
    btn.textContent = "⏹ Stop Recording";
    status.textContent = "🔴 Recording... (15s)";
    panicRecTimer = setTimeout(() => {
      if(panicMediaRecorder && panicMediaRecorder.state === "recording") panicMediaRecorder.stop();
    }, 15000);

  } catch(e) {
    alert("মাইক্রোফোন পারমিশন দিন: " + e.message);
  }
}

function playPanicPreview() {
  if(!panicVoiceBase64) return;
  const audio = new Audio("data:audio/webm;base64," + panicVoiceBase64);
  audio.play();
}

async function sendPanicAlert() {
  const reason = document.getElementById("panicReason").value;
  const note = document.getElementById("panicNote").value.trim();
  const workerId = localStorage.getItem("workerId");
  const workerName = (currentWorkerData && currentWorkerData.name) || "";
  const whatsapp = (currentWorkerData && currentWorkerData.whatsapp) || "";
  const tenantId = (currentWorkerData && currentWorkerData.tenantId) || TID() || "";
  const siteName = (currentSite && currentSite.name) || "";

  let lat = null, lng = null;
  if(workerMarker) {
    const p = workerMarker.getLatLng();
    lat = p.lat; lng = p.lng;
  } else if(currentSite) {
    lat = currentSite.lat; lng = currentSite.lng;
  }

  try {
    await firebase.firestore().collection("emergencies").add({
      workerId, workerName, whatsapp, siteName, tenantId,
      reason, note, lat, lng,
      voiceBase64: panicVoiceBase64 || "",
      time: Date.now(),
      status: "pending"
    });
    closePanicModal();
    alert("🚨 ইমার্জেন্সি অ্যালার্ট অ্যাডমিনের কাছে পাঠানো হয়েছে!");
  } catch(e) {
    alert("Failed to send alert: " + e.message);
  }
}


async function loadCalendarAndSalary(workerId, monthParam) {
  try {
    const today = new Date();
    const monthStr = monthParam || today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, '0');
    viewingMonth = monthStr;
    updateMonthLabel();
    
    const monthStart = monthStr + "-01";
    const monthEnd = monthStr + "-31";
    const [selYear, selMonth] = monthStr.split('-').map(Number);
    const daysInMonth = new Date(selYear, selMonth, 0).getDate();

    let presentCount = 0, halfCount = 0, quarterCount = 0;
    let advanceTotal = 0, bonusTotal = 0, paidTotal = 0;
    let totalEarned = 0;
    let fuelTotal = 0;

    // ========== ১. অ্যাটেনডেন্স ==========
    const attSnap = await firebase.firestore().collection("attendance")
      .where("date", ">=", monthStart)
      .where("date", "<=", monthEnd).get();

    const myWa = currentWorkerData && currentWorkerData.whatsapp
      ? String(currentWorkerData.whatsapp).replace(/\D/g, '') : "";

    let attendanceMap = {};
    let runningDates = new Set();

    attSnap.docs.forEach(doc => {
      const data = doc.data();
      const dataWa = data.whatsapp ? String(data.whatsapp).replace(/\D/g, '') : "";
      const isMyData = (data.workerId === workerId) ||
        (myWa && dataWa && dataWa === myWa) ||
        (myWa && dataWa && dataWa.includes(myWa.slice(-10)));

      if (isMyData) {
        if (data.fuelCost) fuelTotal += Number(data.fuelCost) || 0;
        const isRunning = data.startTime && !data.endTime;
        if (isRunning) {
          runningDates.add(data.date);
        } else {
          if (data.status === "pending" || data.autoClosed) {
            attendanceMap[data.date] = "pending";
          } else {
            attendanceMap[data.date] = data.status;
            if (data.status === "present") presentCount++;
            else if (data.status === "half") halfCount++;
            else if (data.status === "quarter") quarterCount++;
            // "leave" → presentCount/halfCount/quarterCount-এ যোগ হবে না (unpaid)
          }
        }
      }
    });

    // ========== ২. ক্যালেন্ডার ==========
    let calHtml = "";
    const currentDay = today.getDate();
    const isCurrentMonth = (monthStr === today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, '0'));

    for (let i = 1; i <= daysInMonth; i++) {
      const dayStr = `${monthStr}-${String(i).padStart(2, '0')}`;
      let statusClass = "cal-future";
      let icon = "";

      if (attendanceMap[dayStr]) {
        if (attendanceMap[dayStr] === "present") { statusClass = "cal-present"; icon = "✓"; }
        else if (attendanceMap[dayStr] === "absent") { statusClass = "cal-absent"; icon = "✗"; }
        else if (attendanceMap[dayStr] === "holiday") { statusClass = "cal-holiday"; icon = "🎉"; }
        else if (attendanceMap[dayStr] === "half") { statusClass = "cal-half"; icon = "½"; }
        else if (attendanceMap[dayStr] === "quarter") { statusClass = "cal-quarter"; icon = "¼"; }
        // ✅ ছুটি (Leave) → নীল 🏖️
        else if (attendanceMap[dayStr] === "leave") { statusClass = "cal-leave"; icon = "🏖️"; }
        // ✅ Pending / Auto-Closed দিন → ⏳
        else if (attendanceMap[dayStr] === "pending") { statusClass = "cal-today"; icon = "⏳"; }
      } else if (runningDates.has(dayStr)) {
        statusClass = "cal-today"; icon = "⏳";
      } else if (isCurrentMonth && i === currentDay) {
        statusClass = "cal-today"; icon = "●";
      } else if (i > currentDay) {
        statusClass = "cal-future";
      } else if (!isCurrentMonth) {
        statusClass = "cal-absent"; icon = "✗";
      } else if (i < currentDay) {
        statusClass = "cal-absent"; icon = "✗";
      }

      calHtml += `<div class="${statusClass}" style="display:flex; flex-direction:column; justify-content:center; align-items:center; height:40px; border-radius:5px; background:#1e293b; font-size:12px; border:1px solid #334155;">
        <span>${i}</span><span style="font-size:10px; font-weight:bold; color:#fff;">${icon}</span></div>`;
    }
    document.getElementById("calendarGrid").innerHTML = calHtml;

    // ========== ৩. লেজার ==========
    const ledSnap = await firebase.firestore().collection("ledger")
      .where("date", ">=", monthStart)
      .where("date", "<=", monthEnd).get();

    ledSnap.docs.forEach(d => {
      const data = d.data();
      const dataWa = data.whatsapp ? String(data.whatsapp).replace(/\D/g, '') : "";
      const isMyData = (data.workerId === workerId) ||
        (myWa && dataWa && dataWa === myWa) ||
        (myWa && dataWa && dataWa.includes(myWa.slice(-10)));

      if (isMyData && data.status === "verified") {
        if (data.type === "advance") advanceTotal += data.amount;
        if (data.type === "bonus") bonusTotal += data.amount;
        if (data.type === "payment") paidTotal += data.amount;
      }
    });

    // ========== ৪. রেট হিস্ট্রি ==========
    const rateHistSnap = await firebase.firestore().collection("rate_history")
      .where("workerId", "==", workerId).orderBy("effectiveDate", "asc").get();

    let rateHistory = [];
    rateHistSnap.docs.forEach(d => rateHistory.push(d.data()));
    if (rateHistory.length === 0) {
      rateHistory.push({ effectiveDate: monthStart, newRate: Number(currentWorkerData.rate) || 0 });
    }

    function getRateForDate(dateStr) {
      let activeRate = Number(rateHistory[0].newRate) || 0;
      for (let i = 0; i < rateHistory.length; i++) {
        if (dateStr >= rateHistory[i].effectiveDate) activeRate = Number(rateHistory[i].newRate) || 0;
      }
      return activeRate;
    }

    // ========== ৫. মোট আয় ==========
    for (let i = 1; i <= daysInMonth; i++) {
      const dayStr = `${monthStr}-${String(i).padStart(2, '0')}`;
      const status = attendanceMap[dayStr];
      if (status && (status === "present" || status === "half" || status === "quarter")) {
        const dayRate = getRateForDate(dayStr);
        let dayDailyRate = dayRate;
        if (currentWorkerData.salaryType === "monthly") dayDailyRate = dayRate / daysInMonth;
        else if (currentWorkerData.salaryType === "hourly") dayDailyRate = dayRate * 8;

        if (status === "present") totalEarned += dayDailyRate;
        else if (status === "half") totalEarned += (dayDailyRate * 0.5);
        else if (status === "quarter") totalEarned += (dayDailyRate * 0.25);
      }
    }

    // ========== ৬. Total Outstanding (সব লেজার মিলিয়ে) ==========
    let totalAdvanceAll = 0, totalBonusAll = 0, totalPaidAll = 0, totalEarnedAll = 0;
    
    // সব অ্যাটেনডেন্স (এ মাস পর্যন্ত) থেকে মোট আয়
    const allAttSnap = await firebase.firestore().collection("attendance")
      .where("date", "<=", monthEnd).get();
    
    allAttSnap.docs.forEach(doc => {
      const data = doc.data();
      const dataWa = data.whatsapp ? String(data.whatsapp).replace(/\D/g, '') : "";
      const isMyData = (data.workerId === workerId) ||
        (myWa && dataWa && dataWa === myWa) ||
        (myWa && dataWa && dataWa.includes(myWa.slice(-10)));
      if (isMyData && !(data.startTime && !data.endTime)) {
        const dayRate = getRateForDate(data.date);
        let dRate = dayRate;
        const [dy, dm] = data.date.split('-').map(Number);
        const dInMonth = new Date(dy, dm, 0).getDate();
        if (currentWorkerData.salaryType === "monthly") dRate = dayRate / dInMonth;
        else if (currentWorkerData.salaryType === "hourly") dRate = dayRate * 8;
        if (data.status === "present") totalEarnedAll += dRate;
        else if (data.status === "half") totalEarnedAll += dRate * 0.5;
        else if (data.status === "quarter") totalEarnedAll += dRate * 0.25;
      }
    });

    const allLedSnap = await firebase.firestore().collection("ledger")
      .where("date", "<=", monthEnd).get();
    allLedSnap.docs.forEach(d => {
      const data = d.data();
      const dataWa = data.whatsapp ? String(data.whatsapp).replace(/\D/g, '') : "";
      const isMyData = (data.workerId === workerId) ||
        (myWa && dataWa && dataWa === myWa) ||
        (myWa && dataWa && dataWa.includes(myWa.slice(-10)));
      if (isMyData && data.status === "verified") {
        if (data.type === "advance") totalAdvanceAll += data.amount;
        if (data.type === "bonus") totalBonusAll += data.amount;
        if (data.type === "payment") totalPaidAll += data.amount;
      }
    });

    const totalOutstanding = totalEarnedAll + totalBonusAll - totalAdvanceAll - totalPaidAll;

    // ========== ৭. UI আপডেট ==========
    const effDays = presentCount + (halfCount * 0.5) + (quarterCount * 0.25);
    const closingBal = totalEarned + bonusTotal + fuelTotal - advanceTotal - paidTotal;
    const isDue = closingBal < 0;

    if (document.getElementById("presentDaysDisplay")) document.getElementById("presentDaysDisplay").textContent = `${effDays.toFixed(1)} Days`;
    if (document.getElementById("totalEarned")) document.getElementById("totalEarned").textContent = "₹" + totalEarned.toFixed(0);
    if (document.getElementById("advanceTaken")) document.getElementById("advanceTaken").textContent = "₹" + advanceTotal;
    if (document.getElementById("closingBalance")) {
      const el = document.getElementById("closingBalance");
      if (isDue) { el.textContent = "₹" + Math.abs(closingBal).toFixed(0); el.style.color = "#ef4444"; }
      else { el.textContent = "₹" + closingBal.toFixed(0); el.style.color = "#10b981"; }
    }
    if (document.getElementById("monthlyNetBox")) {
      const el = document.getElementById("monthlyNetBox");
      el.textContent = (isDue ? "-" : "") + "₹" + Math.abs(closingBal).toFixed(0);
      el.style.color = isDue ? "#ef4444" : "#10b981";
    }
    if (document.getElementById("totalOutstandingBox")) {
      const el = document.getElementById("totalOutstandingBox");
      const isDue2 = totalOutstanding < 0;
      el.textContent = (isDue2 ? "-" : "") + "₹" + Math.abs(totalOutstanding).toFixed(0);
      el.style.color = isDue2 ? "#ef4444" : "#10b981";
    }

    // Recovery Bar
    const progressBox = document.getElementById("recoveryProgressBox");
    if (progressBox) {
      if (advanceTotal > 0) {
        const recovered = Math.min(totalEarned + bonusTotal, advanceTotal);
        const pct = Math.round((recovered / advanceTotal) * 100);
        progressBox.style.display = "block";
        progressBox.innerHTML = `
          <div style="margin-top:10px;">
            <div style="display:flex; justify-content:space-between; font-size:12px; color:#94a3b8; margin-bottom:4px;">
              <span>Advance Adjusted (${monthStr})</span>
              <span>₹${recovered.toFixed(0)} / ₹${advanceTotal} (${pct}%)</span>
            </div>
            <div style="background:#334155; border-radius:6px; height:10px; overflow:hidden;">
              <div style="width:${pct}%; background:${pct < 100 ? '#f59e0b' : '#10b981'}; height:100%; transition:width 0.4s;"></div>
            </div>
            ${isDue ? `<p style="font-size:12px; color:#ef4444; margin-top:6px;">⚠️ Remaining to recover: ₹${Math.abs(closingBal).toFixed(0)}</p>` : `<p style="font-size:12px; color:#10b981; margin-top:6px;">✅ Advance fully adjusted</p>`}
          </div>`;
      } else progressBox.style.display = "none";
    }

    window._wReport = { 
      present: presentCount, half: halfCount, quarter: quarterCount,
      earned: totalEarned, bonus: bonusTotal, advance: advanceTotal,
      paid: paidTotal, closing: closingBal, isDue: isDue,
      totalOutstanding: totalOutstanding, monthStr: monthStr, fuel: fuelTotal
    };
  } catch(e) {
    console.error("loadCalendarAndSalary error:", e);
  }
}

let qrScanner = null;
let isQrVerified = false;
let isSelfieVerified = false;

// ============ LIVE GEO-FENCE CHECK FOR QR/SELFIE ============
async function getLiveGeoStatus() {
  const radius = (currentSite && parseFloat(currentSite.radius)) || 100;
  let dist = (typeof window._lastKnownDist === "number") ? window._lastKnownDist : null;

  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 6000, maximumAge: 3000 });
    });
    dist = distanceInMeters(
      pos.coords.latitude, pos.coords.longitude,
      parseFloat(currentSite.lat), parseFloat(currentSite.lng)
    );
    window._lastKnownDist = dist;
  } catch(e) {}

  if(dist === null) {
    return { ok: false, dist: null, radius, msg: "📍 লোকেশন যাচাই করা যাচ্ছে না! GPS চালু করে আবার চেষ্টা করুন।" };
  }
  if(dist > radius) {
    return { ok: false, dist, radius, msg: `⛔ আপনি সাইট থেকে ${dist.toFixed(0)} মিটার দূরে আছেন!\nQR স্ক্যান বা সেলফি নিতে সাইটের ${radius}m রেডিয়াসের ভেতরে ফিরে আসুন।` };
  }
  return { ok: true, dist, radius };
}

// ✅ Selfie বাটনের জন্য Geo-Checked ওপেনার
async function openSelfieCamera() {
  const geo = await getLiveGeoStatus();
  if(!geo.ok) return alert(geo.msg);
  document.getElementById("selfieInput").click();
}

async function scanQR() {
  // ✅ Geo-Fence চেক: রেডিয়াসের বাইরে থাকলে ক্যামেরা খুলবে না
  const geo = await getLiveGeoStatus();
  if(!geo.ok) return alert(geo.msg);

  if(qrScanner) return;
  document.getElementById("reader").style.display = "block";
  qrScanner = new Html5Qrcode("reader");
  
  qrScanner.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: 250 },
    async (decodedText) => {
      // QR স্ক্যান সফল হলে ক্যামেরা বন্ধ করা
      try {
        await qrScanner.stop();
      } catch(e) {}
      qrScanner = null;
      const readerEl = document.getElementById("reader");
      if(readerEl) {
        readerEl.style.display = "none";
        readerEl.innerHTML = "";
      }
      
      // ডেটাবেসের সাথে QR কোড মিলানো
      const snap = await firebase.firestore().collection("qr_codes")
        .where("code", "==", decodedText).get();
      if(!snap.empty) {
        isQrVerified = true;
        document.getElementById("qrVerifyBox").innerHTML = "<p style='color:#10b981; font-weight:bold;'>✅ QR Verified!</p>";
      } else {
        alert("❌ Invalid QR Code!");
      }
    },
    (error) => { 
      // ক্যামেরা চলাকালীন QR না পেলে বারবার লগ আসে, তাই এটি শুধু console-এ রাখা হয়েছে
      console.log(error); 
    }
  ).catch(err => alert("Camera error: " + err));
}
async function uploadSelfie(event) {
  const file = event.target.files[0];
  if(!file) return;
// ✅ Geo-Fence ডাবল চেক (কেউ ফাইল ইনপুট বাইপাস করলেও আটকাবে)
  const geo = await getLiveGeoStatus();
  if(!geo.ok) {
    event.target.value = "";
    return alert(geo.msg);
  }
  
  document.getElementById("selfieStatus").textContent = "Uploading...";
  
  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64Image = e.target.result.split(',')[1];
    try {
      const fd = new FormData();
      fd.append("image", base64Image);
      const res = await fetch(IMGBB_URL + IMGBB_API_KEY, { method: "POST", body: fd });
      const json = await res.json();
      
      if(json.success) {
        isSelfieVerified = true;
        localStorage.setItem("todaySelfie", json.data.url);
        document.getElementById("selfieStatus").textContent = "✅ Selfie Uploaded!";
        document.getElementById("selfieStatus").style.color = "#10b981";
      }
    } catch (err) {
      alert("Selfie upload failed!");
    }
  };
  reader.readAsDataURL(file);
}

// ============ LEDGER LOGIC ============
async function addLedgerEntry() {
 if(!hasPerm('canLedgerWrite')) return alert("⛔ টাকা লেনদেনের অনুমতি নেই!");
  const workerId = document.getElementById('ledgerWorker').value;
  const type = document.getElementById('ledgerType').value;
  const amount = parseFloat(document.getElementById('ledgerAmount').value);
  const date = document.getElementById('ledgerDate').value;
  const note = document.getElementById('ledgerNote').value;

  if(!workerId || !amount || !date) return alert("Fill all required fields!");

  await firebase.firestore().collection("ledger").add({
    workerId, type, amount, date, note,
    status: "pending", // পেমেন্ট নিশ্চিত হওয়ার আগে pending থাকবে
    createdAt: Date.now(),tenantId: TID()
  });

  await logAudit("ledger_added", workerId, type + " ₹" + amount);
  alert("Entry added! Worker needs to verify this.");
  document.getElementById('ledgerAmount').value = '';
  document.getElementById('ledgerNote').value = '';
  loadLedger();
  }

async function loadLedger() {
  const snap = await firebase.firestore().collection("ledger")
    .where("tenantId", "==", TID()).get();
  const workersSnap = await firebase.firestore().collection("workers").where("tenantId","==",TID()).get();
  const workers = {};
  workersSnap.docs.forEach(d => workers[d.id] = d.data().name);

  const docs = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a,b) => (b.createdAt||0) - (a.createdAt||0))
    .slice(0, 50);

  let html = "";
  docs.forEach(x => {
    const wName = workers[x.workerId] || x.workerName || "Unknown";
    const statusColor = x.status === "verified" ? "#10b981" : "#f59e0b";
    const statusText = x.status === "verified" ? "✅ " + t("sub.approved") : "⏳ " + t("sub.pending");
    let icon = "💵", color = "#10b981", sign = "";
    if(x.type === "advance") { icon = "📤"; color = "#ef4444"; sign = "-"; }
    else if(x.type === "bonus") { icon = "🎁"; color = "#10b981"; }
    else if(x.type === "payment") { icon = "💵"; color = "#10b981"; }
    else if(x.type === "order") { icon = "📦"; color = "#3b82f6"; sign = "+"; }
    else if(x.type === "collection") { icon = "💰"; color = "#f59e0b"; sign = "+"; }
    const isField = x.source === "visit_log";
    const typeLabel = x.type === "order" ? t("ledger.order") : x.type === "collection" ? t("ledger.collection") : x.type.toUpperCase();

    html += `<div class="row" style="display:block; padding:12px; background:#1e293b; border-radius:8px; margin-bottom:8px; border-left:4px solid ${color};">
      <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
        <b style="font-size:15px;">${icon} ${wName}${isField && x.partyName ? " — 🏪 "+x.partyName : ""}</b>
        <span style="color:${statusColor}; font-size:11px; font-weight:bold;">${statusText}</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <span style="font-size:13px; color:#94a3b8;">${typeLabel}${isField ? " • " + t("ledger.from_visit") : ""} | ${x.date}</span><br>
          <span style="font-size:12px; color:#64748b;">${x.note || 'N/A'}</span>
        </div>
        <div style="text-align:right;">
          <span style="font-size:18px; font-weight:bold; color:${color};">${sign}₹${x.amount}</span><br>
          ${isField && x.status === "pending" ? `<button onclick="verifyFieldLedger('${x.id}')" style="width:auto; padding:4px 10px; font-size:11px; margin-top:4px; background:#10b981;">${t("ledger.verify_btn")}</button>` : ""}
          <button onclick="deleteLedger('${x.id}')" style="background:#ef4444; padding:4px 8px; font-size:11px; margin-top:4px;">🗑</button>
        </div>
      </div>
    </div>`;
  });

  document.getElementById('ledgerList').innerHTML = html || `<p style="color:#94a3b8;">${t("admin.no_plans")}</p>`;
}

async function deleteLedger(id) {
  if(!confirm("Are you sure you want to delete this entry?")) return;
  await firebase.firestore().collection("ledger").doc(id).delete();
  loadLedger();
}

// ============ WORKER LEDGER & VERIFICATION ============
async function loadWorkerLedger(workerId) {
  const snap = await firebase.firestore().collection("ledger")
    .where("workerId", "==", workerId)
    .orderBy("createdAt", "desc").get();

  let html = "";
  let pendingHtml = "";

  snap.docs.forEach(d => {
    const x = d.data();
    const isPending = x.status === "pending";
    
    // পেন্ডিং পেমেন্ট হলে Accept বাটন দেখাবে
    if(isPending && (x.type === "bonus" || x.type === "payment")) {
      pendingHtml += `<div style="background: #f59e0b; color: black; padding: 10px; border-radius: 8px; margin-bottom: 10px;">
        <b>New Request!</b><br>
        Admin added ${x.type.toUpperCase()} of ₹${x.amount}. 
        <button onclick="acceptPayment('${d.id}')" style="width: auto; padding: 5px 10px; margin-top: 5px; background: #10b981; color: white;">Accept</button>
      </div>`;
    }

    html += `<div class="row">
      <div>
        <b>${x.type.toUpperCase()}</b> — ₹${x.amount} <br>
        <span style="font-size:12px; color:#94a3b8;">${x.date} | ${x.status === 'verified' ? '✅ Verified' : '⏳ Pending'}</span>
      </div>
    </div>`;
  });

  // পেন্ডিং সেকশনটি ওয়ার্কার প্যানেলে দেখানোর জন্য (worker.html-এ একটি কন্টেইনার থাকতে হবে)
  document.getElementById('pendingPaymentBox').innerHTML = pendingHtml;
  document.getElementById('workerLedgerList').innerHTML = html || "No transactions yet.";
}

async function acceptPayment(ledgerId, amount) {
  const enteredPin = prompt(`আপনি ₹${amount} পেয়েছেন। কনফার্ম করতে আপনার লগইন পিন দিন:`);
  
  if(enteredPin === null) return; 
  
  const workerId = localStorage.getItem("workerId");
  const wDoc = await firebase.firestore().collection("workers").doc(workerId).get();
  const actualPin = wDoc.data().pin;
  
  if(enteredPin !== actualPin) {
    return alert("❌ ভুল পিন! পেমেন্ট কনফার্ম করা যায়নি।");
  }
  
  await firebase.firestore().collection("ledger").doc(ledgerId).update({
    status: "verified",
    verifiedAt: Date.now()
  });
  
  alert("✅ পেমেন্ট সফলভাবে কনফার্ম হয়েছে!");
  
  // ⚠️ এই লাইনগুলো নতুন যোগ করা হলো: Accept করার পর সাথে সাথে UI আপডেট হবে
  loadPendingPayments(workerId); // পেন্ডিং লিস্ট থেকে সরানোর জন্য
  loadPaymentHistory(workerId);  // নতুন হিস্ট্রি দেখানোর জন্য
  loadCalendarAndSalary(workerId); // অ্যাডভান্স ও ক্লোজিং ব্যালেন্স আপডেটের জন্য
}

// ============ WORKER PAYMENT VERIFICATION ============
async function loadPendingPayments(workerId) {
  try {
    const snap = await firebase.firestore().collection("ledger")
      .where("workerId", "==", workerId)
      .where("status", "==", "pending").get();
      
    const section = document.getElementById('pendingPaymentSection');
    const list = document.getElementById('pendingPaymentsList');
    
    if(snap.empty) {
      section.style.display = 'none';
      return;
    }
    
    section.style.display = 'block';
    let html = "";
    
    // ডেটগুলো সর্ট করা
    const docs = snap.docs.sort((a,b) => b.data().createdAt - a.data().createdAt);
    
    docs.forEach(doc => {
      const x = doc.data();
      html += `
        <div style="background: #0f172a; padding: 10px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid #f59e0b;">
          <p style="margin: 0 0 5px 0; font-size: 14px;">
            <b>${x.type.toUpperCase()}</b>: ₹${x.amount} <br>
            <span style="font-size: 12px; color: #94a3b8;">${x.date} | Note: ${x.note || 'N/A'}</span>
          </p>
          <button onclick="acceptPayment('${doc.id}', ${x.amount})" style="background: #10b981; padding: 8px; font-size: 13px; border-radius: 5px; width: 100%;">✅ Accept Payment</button>
        </div>
      `;
    });
    
    list.innerHTML = html;
  } catch(e) {
    console.log("Error loading pending payments", e);
  }
}


async function loadPaymentHistory(workerId) {
  let snap = await firebase.firestore().collection("ledger")
    .where("workerId", "==", workerId)
    .where("status", "==", "verified").get();
    
  // যদি ওয়ার্কার আইডি না মেলে, তবে ওয়ার্কারের নাম/নাম্বার দিয়ে খোঁজার চেষ্টা করবে
  if(snap.empty && currentWorkerData) {
    const wSnap = await firebase.firestore().collection("workers")
      .where("whatsapp", "==", currentWorkerData.whatsapp).get();
    if(!wSnap.empty) {
      const oldId = wSnap.docs[0].id;
      snap = await firebase.firestore().collection("ledger")
        .where("workerId", "==", oldId)
        .where("status", "==", "verified").get();
    }
  }
  
  let html = "";
  let totalAdv = 0;
  
  if(snap.empty) {
    html = "<p style='font-size:13px; color:#94a3b8;'>No verified payments yet.</p>";
  } else {
    // ডেটাগুলো নতুন থেকে পুরনো সাজানো
    const docs = snap.docs.sort((a,b) => (b.data().createdAt || 0) - (a.data().createdAt || 0));
    
    docs.forEach(doc => {
      const x = doc.data();
      if(x.type === "advance") totalAdv += x.amount;
      
      const icon = x.type === "advance" ? "📤" : (x.type === "bonus" ? "🎁" : "💵");
      const color = x.type === "advance" ? "#ef4444" : "#10b981";
      const sign = x.type === "advance" ? "-" : "+";
      
      html += `
        <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #334155; font-size: 13px;">
          <div>
            <span>${icon} ${x.type.toUpperCase()}</span><br>
            <span style="color:#94a3b8; font-size: 11px;">${x.date}</span>
          </div>
          <div style="color: ${color}; font-weight: bold; font-size: 15px;">
            ${sign}₹${x.amount}
          </div>
        </div>
      `;
    });
  }
  
  document.getElementById("paymentHistoryList").innerHTML = html;
  // অ্যাডভান্সের টাকা সরাসরি স্যালারি সামারিতে আপডেট
  if(document.getElementById("advanceTaken")) {
     document.getElementById("advanceTaken").textContent = "₹" + totalAdv;
  }
}

// ============ RATE HISTORY LOGIC ============
function openRateModal(id, name, currentRate) {
  document.getElementById('rateWorkerId').value = id;
  document.getElementById('rateWorkerName').textContent = "Worker: " + name;
  document.getElementById('rateNewAmount').value = currentRate;
  document.getElementById('rateEffectiveDate').value = new Date().toISOString().slice(0, 10); // আজকের তারিখ
  document.getElementById('rateModal').style.display = 'flex';
}

function closeRateModal() {
  document.getElementById('rateModal').style.display = 'none';
}

async function saveNewRate() {
  const workerId = document.getElementById('rateWorkerId').value;
  const date = document.getElementById('rateEffectiveDate').value;
  const newRate = parseFloat(document.getElementById('rateNewAmount').value);
  
  if(!date || !newRate) return alert("Please enter date and new rate!");

  try {
    // ১. ওয়ার্কারের মেইন ডকুমেন্টে বর্তমান রেট আপডেট করা
    await firebase.firestore().collection("workers").doc(workerId).update({
      rate: newRate
    });

    // ২. রেট হিস্ট্রি কালেকশনে নতুন রেকর্ড সেভ করা
    await firebase.firestore().collection("rate_history").add({
      workerId: workerId,
      effectiveDate: date,
      newRate: newRate,
      createdAt: Date.now()
    });

    alert("✅ নতুন রেট সফলভাবে সেভ হয়েছে! তারিখ: " + date);
    closeRateModal();
    loadWorkers();
  } catch(e) {
    alert("Error: " + e.message);
  }
}

// ============ ADMIN CALENDAR ============
async function loadAdminCalendar() {
  const workerId = document.getElementById('attWorker').value;
  if(!workerId) return;

  const today = new Date();
  const monthStr = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, '0');
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const currentDay = today.getDate();

  let attSnap = await firebase.firestore().collection("attendance")
    .where("workerId", "==", workerId)
    .where("date", ">=", monthStr + "-01")
    .where("date", "<=", monthStr + "-31").get();

  let attendanceMap = {};
  let runningDates = new Set();

  attSnap.docs.forEach(doc => {
    const data = doc.data();
    const isRunning = data.startTime && !data.endTime;
    if(isRunning) {
      runningDates.add(data.date);
    } else {
      // ✅ Auto-Closed / Pending হলে pending হিসেবে রাখা
      if(data.status === "pending" || data.autoClosed) {
        attendanceMap[data.date] = "pending";
      } else {
        attendanceMap[data.date] = data.status;
      }
    }
  });

  let html = "";
  for(let i=1; i<=daysInMonth; i++) {
    const dayStr = `${monthStr}-${String(i).padStart(2, '0')}`;
    let statusClass = "cal-future";
    let icon = "";

    if(runningDates.has(dayStr)) {
      statusClass = "cal-today"; icon = "⏳"; // রানিং কাজ
    } else if(attendanceMap[dayStr]) {
      if(attendanceMap[dayStr] === "present") { statusClass = "cal-present"; icon = "✓"; }
      else if(attendanceMap[dayStr] === "absent") { statusClass = "cal-absent"; icon = "✗"; }
      else if(attendanceMap[dayStr] === "holiday") { statusClass = "cal-holiday"; icon = "🎉"; }
      else if(attendanceMap[dayStr] === "half") { statusClass = "cal-half"; icon = "½"; }
      else if(attendanceMap[dayStr] === "quarter") { statusClass = "cal-quarter"; icon = "¼"; }
      // ✅ Pending / Auto-Closed দিন → ⏳
      else if(attendanceMap[dayStr] === "pending" || attendanceMap[dayStr] === "autoClosed") {
        statusClass = "cal-today"; icon = "⏳";
      }
    } else if (i < currentDay) {
      statusClass = "cal-absent"; icon = "✗";
    } else if (i === currentDay) {
      statusClass = "cal-today"; icon = "●";
    }

    html += `<div class="${statusClass}" onclick="openAttendanceEditor('${workerId}', '${dayStr}')" style="display: flex; flex-direction: column; justify-content: center; align-items: center; height: 40px; border-radius: 5px; background: #1e293b; font-size: 12px; border: 1px solid #334155; cursor: pointer; color: white;">
              <span>${i}</span>
              <span style="font-size: 10px; font-weight: bold;">${icon}</span>
            </div>`;
  }
  document.getElementById('adminCalendarGrid').innerHTML = html;
}

// ক্যালেন্ডারে ক্লিক করলে এডিট পপ-আপ ওপেন হবে
async function openAttendanceEditor(workerId, dateStr) {
  // ডেটাবেসে এই দিনের অ্যাটেনডেন্স আছে কি না খোঁজা
  const snap = await firebase.firestore().collection("attendance")
    .where("workerId", "==", workerId).where("date", "==", dateStr).get();
    
  let currentStatus = "absent";
  let docId = "";
  
  if(!snap.empty) {
    currentStatus = snap.docs[0].data().status;
    docId = snap.docs[0].id;
  }
  
  // এডিট মডাল ওপেন করা
  document.getElementById('editAttId').value = docId;
  document.getElementById('editAttWorkerName').textContent = `Date: ${dateStr}`;
  document.getElementById('editAttStatus').value = currentStatus;
  document.getElementById('editAttModal').style.display = 'flex';
  
  // মডালের আপডেট ফাংশন সাময়িকভাবে ওভাররাইড করা (নতুন ডেট হলে)
  window.updateAttendance = async function() {
    const newStatus = document.getElementById('editAttStatus').value;
    const id = document.getElementById('editAttId').value;
    
    if(id) {
      // আগের ডেটা আপডেট
      await firebase.firestore().collection("attendance").doc(id).update({
        status: newStatus, updatedAt: Date.now(), manual: true
      });
    } else {
      // নতুন ডেটা তৈরি
      await firebase.firestore().collection("attendance").add({
        workerId: workerId, siteId: document.getElementById('attSite').value,
        date: dateStr, status: newStatus, manual: true, createdAt: Date.now(),tenantId: TID()
      });
    }
    
    alert("Attendance updated for " + dateStr);
    closeEditAttModal();
    loadAdminCalendar(); // ক্যালেন্ডার রিফ্রেশ
    loadAttendance(); // লিস্ট রিফ্রেশ
  };
}

async function openWorkerReport() {
  try {
    const period = document.getElementById('reportPeriodSelect') ? document.getElementById('reportPeriodSelect').value : 'monthly';
    const workerId = localStorage.getItem("workerId");
    const d = window._wReport || { present: 0, half: 0, quarter: 0, earned: 0, bonus: 0, advance: 0, paid: 0, closing: 0 };

    let repLabel = "", repStart = "", repEnd = "", dataToShow = d;

    if(period === 'monthly') {
      repLabel = d.monthStr || viewingMonth;
      repStart = repLabel + "-01";
      repEnd = repLabel + "-31";
    } else if(period === 'quarterly') {
      const [y, m] = viewingMonth.split('-').map(Number);
      const startM = m - 2;
      const startY = startM <= 0 ? y - 1 : y;
      const sm = startM <= 0 ? startM + 12 : startM;
      repStart = `${startY}-${String(sm).padStart(2,'0')}-01`;
      repEnd = viewingMonth + "-31";
      repLabel = `${startY}-${String(sm).padStart(2,'0')} to ${viewingMonth}`;
      // Quarterly aggregated data
      dataToShow = await aggregatePeriodData(workerId, repStart, repEnd);
    } else if(period === 'yearly') {
      const y = viewingMonth.split('-')[0];
      repStart = y + "-01-01";
      repEnd = y + "-12-31";
      repLabel = y + " Yearly";
      dataToShow = await aggregatePeriodData(workerId, repStart, repEnd);
    }

    document.getElementById('wRepName').textContent = currentWorkerData.name;
    document.getElementById('wRepMonth').textContent = "Period: " + repLabel + " | " + (currentWorkerData.salaryType || '').toUpperCase();
    document.getElementById('wRepPresent').textContent = dataToShow.present;
    document.getElementById('wRepHalf').textContent = dataToShow.half + " / " + dataToShow.quarter;
    document.getElementById('wRepOt').textContent = "0h";
    document.getElementById('wRepBase').textContent = "₹" + dataToShow.earned.toFixed(0);
    document.getElementById('wRepBonus').textContent = "+₹" + dataToShow.bonus;
    document.getElementById('wRepAdvance').textContent = "-₹" + dataToShow.advance;
    document.getElementById('wRepPaid').textContent = "-₹" + dataToShow.paid;
    const fuelRow = document.getElementById('wRepFuelRow');
      if(fuelRow) {
   fuelRow.style.display = (d.fuel && d.fuel > 0) ? 'table-row' : 'none';
      if(d.fuel && d.fuel > 0 && document.getElementById('wRepFuel')) {
    document.getElementById('wRepFuel').textContent = "₹" + Number(d.fuel).toFixed(0);
  }
}
   
    
    const netEl = document.getElementById('wRepNet');
    const isDue = dataToShow.closing < 0;
    if (isDue) {
      netEl.textContent = "₹" + Math.abs(dataToShow.closing).toFixed(0) + " Due";
      netEl.style.color = "#ef4444";
      netEl.previousElementSibling.textContent = "You Owe:";
    } else {
      netEl.textContent = "₹" + dataToShow.closing.toFixed(0);
      netEl.style.color = "#10b981";
      netEl.previousElementSibling.textContent = "Net Payable:";
    }

    let msgEl = document.getElementById('workerReportMsg');
    if (!msgEl) {
      msgEl = document.createElement('p');
      msgEl.id = 'workerReportMsg';
      msgEl.style.cssText = "margin-top:12px; padding:10px; border-radius:8px; font-size:13px; font-weight:bold; text-align:center;";
      netEl.parentElement.parentElement.appendChild(msgEl);
    }
    if (isDue) {
      msgEl.textContent = "⚠️ আপনি মালিককে ₹" + Math.abs(dataToShow.closing).toFixed(0) + " ফেরত দিতে বকেয়া";
      msgEl.style.background = "#fee2e2"; msgEl.style.color = "#b91c1c";
    } else {
      msgEl.textContent = "✅ আপনার পাওনা ₹" + dataToShow.closing.toFixed(0);
      msgEl.style.background = "#dcfce7"; msgEl.style.color = "#166534";
    }

    document.getElementById('workerReportModal').style.display = 'flex';
  } catch(e) {
    alert("Could not load slip. Error: " + e.message);
  }
}

// Period Aggregation Helper
async function aggregatePeriodData(workerId, startDate, endDate) {
  const myWa = currentWorkerData && currentWorkerData.whatsapp ? String(currentWorkerData.whatsapp).replace(/\D/g, '') : "";
  
  let presentCount = 0, halfCount = 0, quarterCount = 0, totalEarned = 0;
  let advanceTotal = 0, bonusTotal = 0, paidTotal = 0;

  const attSnap = await firebase.firestore().collection("attendance")
    .where("date", ">=", startDate).where("date", "<=", endDate).get();
  
  attSnap.docs.forEach(doc => {
    const data = doc.data();
    const dataWa = data.whatsapp ? String(data.whatsapp).replace(/\D/g, '') : "";
    const isMyData = (data.workerId === workerId) || (myWa && dataWa && dataWa.includes(myWa.slice(-10)));
    if (isMyData && !(data.startTime && !data.endTime)) {
      if (data.status === "present") presentCount++;
      else if (data.status === "half") halfCount++;
      else if (data.status === "quarter") quarterCount++;
      
      const dayRate = Number(currentWorkerData.rate) || 0;
      const [y, m] = data.date.split('-').map(Number);
      const dInMonth = new Date(y, m, 0).getDate();
      let dRate = dayRate;
      if (currentWorkerData.salaryType === "monthly") dRate = dayRate / dInMonth;
      else if (currentWorkerData.salaryType === "hourly") dRate = dayRate * 8;
      
      if (data.status === "present") totalEarned += dRate;
      else if (data.status === "half") totalEarned += dRate * 0.5;
      else if (data.status === "quarter") totalEarned += dRate * 0.25;
    }
  });

  const ledSnap = await firebase.firestore().collection("ledger")
    .where("date", ">=", startDate).where("date", "<=", endDate).get();
  ledSnap.docs.forEach(d => {
    const data = d.data();
    const dataWa = data.whatsapp ? String(data.whatsapp).replace(/\D/g, '') : "";
    const isMyData = (data.workerId === workerId) || (myWa && dataWa && dataWa.includes(myWa.slice(-10)));
    if (isMyData && data.status === "verified") {
      if (data.type === "advance") advanceTotal += data.amount;
      if (data.type === "bonus") bonusTotal += data.amount;
      if (data.type === "payment") paidTotal += data.amount;
    }
  });

  const closing = totalEarned + bonusTotal - advanceTotal - paidTotal;
  return { present: presentCount, half: halfCount, quarter: quarterCount, earned: totalEarned, bonus: bonusTotal, advance: advanceTotal, paid: paidTotal, closing };
}

// ১. স্লিপ বন্ধ করার ফাংশন
function closeWorkerReport() {
  document.getElementById('workerReportModal').style.display = 'none';
}

// ২. প্রিন্ট বা PDF ডাউনলোড করার ফাংশন
function printWorkerReport() {
  window.print();
}

// ৩. শেয়ার করার ফাংশন
function shareWorkerReport() {
  try {
    const name = document.getElementById('wRepName').textContent;
    const net = document.getElementById('wRepNet').textContent;
    const month = document.getElementById('wRepMonth').textContent;
    
    const shareText = `Salary Slip (${month})\nName: ${name}\nNet Payable: ${net}`;
    
    if (navigator.share) {
      navigator.share({
        title: 'Salary Slip',
        text: shareText
      }).catch(err => console.log("Share failed", err));
    } else {
      // যদি ফোনে সরাসরি শেয়ার সাপোর্ট না করে, তবে কপি করে দেবে
      navigator.clipboard.writeText(shareText);
      alert("স্যালারি স্লিপ কপি করা হয়েছে! আপনি এটি WhatsApp-এ পেস্ট করতে পারেন।");
    }
  } catch(e) {
    alert("Share not supported in this browser.");
  }
}

// মাস পরিবর্তন
function changeMonth(delta) {
  const [year, month] = viewingMonth.split('-').map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  const newMonth = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, '0');
  
  // ভবিষ্যতের মাসে যাওয়া ব্লক
  const currentMonth = new Date().toISOString().slice(0, 7);
  if(newMonth > currentMonth) {
    return alert("ভবিষ্যতের মাসের রিপোর্ট এখনো তৈরি হয়নি!");
  }
  viewingMonth = newMonth;
  const workerId = localStorage.getItem("workerId");
  loadCalendarAndSalary(workerId, viewingMonth);
  updateMonthLabel();
}

function goToCurrentMonth() {
  viewingMonth = new Date().toISOString().slice(0, 7);
  const workerId = localStorage.getItem("workerId");
  loadCalendarAndSalary(workerId, viewingMonth);
  updateMonthLabel();
}

function updateMonthLabel() {
  const [year, month] = viewingMonth.split('-');
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const label = monthNames[parseInt(month) - 1] + " " + year;
  if(document.getElementById("viewingMonthLabel")) {
    document.getElementById("viewingMonthLabel").textContent = label;
  }
}


// Custom date রো টগল
function toggleCustomDates() {
  const type = document.getElementById('repPeriodType').value;
  document.getElementById('repMonthRow').style.display = (type === 'monthly') ? 'block' : 'none';
  document.getElementById('repYearRow').style.display = (type === 'yearly') ? 'block' : 'none';
  document.getElementById('repCustomRow').style.display = (type === 'custom') ? 'flex' : 'none';
}

// মূল রিপোর্ট জেনারেটর
async function generateSmartReport() {
  const type = document.getElementById('repPeriodType').value;
  const workerSel = document.getElementById('repWorker').value;
  const out = document.getElementById('smartReportOutput');
  out.innerHTML = "⏳ " + t("msg.loading");

  let startDate, endDate, periodLabel;
  if(type === 'monthly') {
    const m = document.getElementById('repMonth').value;
    if(!m) return alert(t("admin.select_date"));
    startDate = m + "-01"; endDate = m + "-31"; periodLabel = m;
  } else if(type === 'yearly') {
    const y = document.getElementById('repYear').value;
    if(!y) return alert(t("admin.select_date"));
    startDate = y + "-01-01"; endDate = y + "-12-31"; periodLabel = y + " Year";
  } else {
    startDate = document.getElementById('repFrom').value;
    endDate = document.getElementById('repTo').value;
    if(!startDate || !endDate) return alert(t("admin.select_date"));
    periodLabel = startDate + " to " + endDate;
  }

  const workersSnap = await firebase.firestore().collection("workers").where("tenantId","==",TID()).get();
  const attSnap = await firebase.firestore().collection("attendance")
    .where("tenantId","==",TID()).where("date",">=",startDate).where("date","<=",endDate).get();
  const ledSnap = await firebase.firestore().collection("ledger")
    .where("tenantId","==",TID()).where("date",">=",startDate).where("date","<=",endDate).get();
  const setDoc = await firebase.firestore().collection("settings").doc(TID()).get();
  const globalOtRate = setDoc.exists ? (setDoc.data().otRate || 0) : 0;

  const workers = workersSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(w => w.deleted !== true);

  const daysInMonthOf = (dateStr) => {
    const [y, m] = dateStr.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  };

  let rows = [];
  let totalEarnedAll = 0, totalAdvanceAll = 0, totalBonusAll = 0, totalPaidAll = 0, totalFuelAll = 0;

  workers.forEach(wd => {
    const wId = wd.id;
    const myWa = wd.whatsapp ? String(wd.whatsapp).replace(/\D/g, '') : "";

    const myAtt = attSnap.docs.map(d => d.data()).filter(a => {
      if(a.startTime && !a.endTime) return false;
      if(a.autoClosed || a.status === "pending") return false;
      const dWa = a.whatsapp ? String(a.whatsapp).replace(/\D/g, '') : "";
      return (a.workerId === wId) || (myWa && dWa && dWa.includes(myWa.slice(-10)));
    });

    let present = 0, half = 0, quarter = 0, otMins = 0, earned = 0, fuel = 0, distanceKm = 0;
    myAtt.forEach(a => {
      const dInM = daysInMonthOf(a.date);
      let dailyRate = Number(wd.rate) || 0;
      if(wd.salaryType === "monthly") dailyRate = dailyRate / dInM;
      else if(wd.salaryType === "hourly") dailyRate = dailyRate * 8;
      if(a.status === "present") { present++; earned += dailyRate; }
      else if(a.status === "half") { half++; earned += dailyRate * 0.5; }
      else if(a.status === "quarter") { quarter++; earned += dailyRate * 0.25; }
      if(a.durationMin && wd.otHr) {
        const workedHrs = a.durationMin / 60;
        if(workedHrs > wd.otHr) otMins += (workedHrs - wd.otHr) * 60;
      }
      if(a.fuelCost) fuel += Number(a.fuelCost) || 0;
      if(a.totalDistanceKm) distanceKm += Number(a.totalDistanceKm) || 0;
    });

    const otHours = otMins / 60;
    const otRate = globalOtRate > 0 ? globalOtRate : (Number(wd.rate) || 0);
    const otAmount = otHours * otRate;

    const myLed = ledSnap.docs.map(d => d.data()).filter(l => {
      const dWa = l.whatsapp ? String(l.whatsapp).replace(/\D/g, '') : "";
      return (l.workerId === wId) || (myWa && dWa && dWa.includes(myWa.slice(-10)));
    }).filter(l => l.status === "verified");

    let adv = 0, bon = 0, paid = 0;
    myLed.forEach(l => {
      if(l.type === "advance") adv += l.amount;
      if(l.type === "bonus") bon += l.amount;
      if(l.type === "payment") paid += l.amount;
    });

    const net = earned + bon + otAmount + fuel - adv - paid;
    totalEarnedAll += earned; totalAdvanceAll += adv; totalBonusAll += bon;
    totalPaidAll += paid; totalFuelAll += fuel;

    rows.push({ id: wId, name: wd.name, present, half, quarter, otHours, earned, fuel, distanceKm, bon, adv, paid, net });
  });

  if(workerSel !== 'all') rows = rows.filter(r => r.id === workerSel);

  const hasFuel = rows.some(r => (r.fuel || 0) > 0);

  let html = `<div style="font-size:12px; color:#94a3b8; margin-bottom:8px;">📅 ${t("admin.plan_date")}: <b>${periodLabel}</b></div>`;
  html += `<div style="overflow-x:auto; -webkit-overflow-scrolling:touch;"><table style="width:100%; min-width:${hasFuel?560:500}px; border-collapse:collapse; font-size:11px; color:#fff;">
    <thead><tr style="background:#0f172a;">
      <th style="padding:6px; border:1px solid #334155; white-space:nowrap;">${t("admin.worker_label")}</th>
      <th style="padding:6px; border:1px solid #334155; white-space:nowrap;">Days</th>
      <th style="padding:6px; border:1px solid #334155; white-space:nowrap;">Earned</th>
      ${hasFuel ? `<th style="padding:6px; border:1px solid #334155; white-space:nowrap;">${t("slip.fuel")}</th>` : ''}
      <th style="padding:6px; border:1px solid #334155; white-space:nowrap;">Adv</th>
      <th style="padding:6px; border:1px solid #334155; white-space:nowrap;">Bonus</th>
      <th style="padding:6px; border:1px solid #334155; white-space:nowrap;">Net</th>
    </tr></thead><tbody>`;

  rows.forEach(r => {
    const effDays = r.present + (r.half * 0.5) + (r.quarter * 0.25);
    const isDue = r.net < 0;
    const netColor = isDue ? "#f59e0b" : "#10b981";
    const netText = isDue ? "₹" + Math.abs(r.net).toFixed(0) + " Rec" : "₹" + r.net.toFixed(0);
    html += `<tr>
      <td style="padding:6px; border:1px solid #334155; white-space:nowrap;">${r.name}</td>
      <td style="padding:6px; border:1px solid #334155; text-align:center;">${effDays.toFixed(1)}</td>
      <td style="padding:6px; border:1px solid #334155; text-align:right;">₹${r.earned.toFixed(0)}</td>
      ${hasFuel ? `<td style="padding:6px; border:1px solid #334155; text-align:right;" title="${(r.distanceKm||0).toFixed(1)}km">₹${(r.fuel||0).toFixed(0)}</td>` : ''}
      <td style="padding:6px; border:1px solid #334155; text-align:right;">₹${r.adv}</td>
      <td style="padding:6px; border:1px solid #334155; text-align:right;">₹${r.bon}</td>
      <td style="padding:6px; border:1px solid #334155; text-align:right; color:${netColor}; font-weight:bold;">${netText}</td>
    </tr>`;
  });

  const grandNet = totalEarnedAll + totalBonusAll + totalFuelAll - totalAdvanceAll - totalPaidAll;
  html += `</tbody></table></div>`;
  html += `<div style="margin-top:10px; padding:10px; background:#0f172a; border-radius:8px; font-size:13px;">
    <b>Total:</b> Earned ₹${totalEarnedAll.toFixed(0)} | Adv ₹${totalAdvanceAll} | Bonus ₹${totalBonusAll}${hasFuel ? ` | Fuel ₹${totalFuelAll.toFixed(0)}` : ''} | 
    <span style="color:${grandNet < 0 ? '#f59e0b' : '#10b981'}; font-weight:bold;">
      ${grandNet < 0 ? 'Recoverable ₹' + Math.abs(grandNet).toFixed(0) : 'Payable ₹' + grandNet.toFixed(0)}
    </span>
  </div>`;

  html += `<div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap;">
    <button onclick="printSmartReport()" style="flex:1; padding:8px; background:#3b82f6; border-radius:6px; min-width:100px;">🖨 Print</button>
    <button onclick="downloadSmartReportPDF()" style="flex:1; padding:8px; background:#ef4444; border-radius:6px; min-width:100px;">📄 PDF</button>
    <button onclick="downloadSmartReportCSV()" style="flex:1; padding:8px; background:#10b981; border-radius:6px; min-width:100px;">📊 CSV</button>
    <button onclick="shareSmartReport()" style="flex:1; padding:8px; background:#8b5cf6; border-radius:6px; min-width:100px;">📤 Share</button>
  </div>`;

  out.innerHTML = html;
  window._smartReportData = { rows, periodLabel, grandNet, totalEarnedAll, totalAdvanceAll, totalBonusAll, totalPaidAll, totalFuelAll, hasFuel };
}
// শেয়ার ফাংশন
function shareSmartReport() {
  const d = window._smartReportData;
  if(!d) return alert("আগে রিপোর্ট তৈরি করুন");
  let text = `📊 Smart Report (${d.periodLabel})\n\n`;
  d.rows.forEach(r => {
    const eff = r.present + r.half * 0.5 + r.quarter * 0.25;
    text += `${r.name}: Days ${eff.toFixed(1)} | Earned ₹${r.earned.toFixed(0)} | Adv ₹${r.adv} | Net ₹${r.net.toFixed(0)}\n`;
  });
  text += `\nTotal: ${d.grandNet < 0 ? 'Recoverable ₹' + Math.abs(d.grandNet).toFixed(0) : 'Payable ₹' + d.grandNet.toFixed(0)}`;
  
  if(navigator.share) navigator.share({ title: 'Smart Report', text }).catch(console.error);
  else { navigator.clipboard.writeText(text); alert("রিপোর্ট কপি হয়েছে!"); }
}


// ========== PRINT (সাদা ব্যাকগ্রাউন্ডে রিপোর্ট) ==========
function printSmartReport() {
  const d = window._smartReportData;
  if(!d) return alert("আগে রিপোর্ট তৈরি করুন");

  let rowsHtml = "";
  d.rows.forEach(r => {
    const effDays = r.present + (r.half * 0.5) + (r.quarter * 0.25);
    const isDue = r.net < 0;
    const netText = isDue ? "₹" + Math.abs(r.net).toFixed(0) + " Rec." : "₹" + r.net.toFixed(0);
    rowsHtml += `<tr>
      <td>${r.name}</td>
      <td style="text-align:center;">${effDays.toFixed(1)}</td>
      <td style="text-align:right;">₹${r.earned.toFixed(0)}</td>
      <td style="text-align:right;">₹${r.adv}</td>
      <td style="text-align:right;">₹${r.bon}</td>
      <td style="text-align:right; color:${isDue ? '#b45309' : '#15803d'}; font-weight:bold;">${netText}</td>
    </tr>`;
  });

  const grandNet = d.grandNet;
  const totalRow = `<tr style="font-weight:bold; background:#f1f5f9;">
    <td>Total</td>
    <td></td>
    <td style="text-align:right;">₹${d.totalEarnedAll.toFixed(0)}</td>
    <td style="text-align:right;">₹${d.totalAdvanceAll}</td>
    <td style="text-align:right;">₹${d.totalBonusAll}</td>
    <td style="text-align:right; color:${grandNet < 0 ? '#b45309' : '#15803d'};">${grandNet < 0 ? 'Recoverable ₹' + Math.abs(grandNet).toFixed(0) : 'Payable ₹' + grandNet.toFixed(0)}</td>
  </tr>`;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <html><head><title>Smart Report - ${d.periodLabel}</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 20px; color: #000; }
      h2 { text-align: center; margin-bottom: 5px; }
      .sub { text-align: center; font-size: 13px; color: #555; margin-bottom: 20px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th, td { padding: 8px; border: 1px solid #ccc; }
      th { background: #1e293b; color: #fff; }
      .footer { margin-top: 20px; font-size: 12px; color: #555; text-align: center; }
    </style></head><body>
      <h2>📊 Smart Report</h2>
      <p class="sub">Period: ${d.periodLabel}</p>
      <table>
        <thead><tr><th>Name</th><th>Days</th><th>Earned</th><th>Adv</th><th>Bonus</th><th>Net</th></tr></thead>
        <tbody>${rowsHtml}${totalRow}</tbody>
      </table>
      <p class="footer">Generated on ${new Date().toLocaleString()}</p>
    </body></html>
  `);
  printWindow.document.close();
  printWindow.onload = () => { printWindow.print(); };
}

// ========== PDF (Print-to-PDF এর শর্টকাট) ==========
function downloadSmartReportPDF() {
  printSmartReport(); // ব্রাউজারের "Save as PDF" ডায়ালগ আসবে
}

// ========== CSV EXPORT ==========
function downloadSmartReportCSV() {
  const d = window._smartReportData;
  if(!d) return alert("আগে রিপোর্ট তৈরি করুন");

  let csv = "Name,Present Days,Half,Quarter,Effective Days,Earned,Advance,Bonus,Paid,Net Payable,Status\n";
  d.rows.forEach(r => {
    const effDays = (r.present + r.half * 0.5 + r.quarter * 0.25).toFixed(2);
    const status = r.net < 0 ? "Recoverable" : "Payable";
    csv += `"${r.name}",${r.present},${r.half},${r.quarter},${effDays},${r.earned.toFixed(0)},${r.adv},${r.bon},${r.paid},${r.net.toFixed(0)},${status}\n`;
  });

  const grandNet = d.grandNet;
  csv += `"TOTAL",,,,,${d.totalEarnedAll.toFixed(0)},${d.totalAdvanceAll},${d.totalBonusAll},,${grandNet.toFixed(0)},${grandNet < 0 ? "Recoverable" : "Payable"}\n`;

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `SmartReport_${d.periodLabel.replace(/\s/g,'_')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Worker Dropdown Toggle
function toggleWorkerDropdown() {
  const dd = document.getElementById('workerDropdown');
  dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
  if(dd.style.display === 'block') {
    document.getElementById('workerSearchInput').value = '';
    filterWorkerList();
    setTimeout(() => document.getElementById('workerSearchInput').focus(), 100);
  }
}

// সার্চ ফিল্টার
function filterWorkerList() {
  const term = (document.getElementById('workerSearchInput').value || '').toLowerCase();
  const list = document.getElementById('workerDropdownList');
  const allWorkers = window._allWorkers || [];
  
  let html = '';
  // All Workers অপশন
  if('all workers'.includes(term) || !term) {
    html += `<div onclick="selectWorker('all', 'All Workers')" style="padding:10px; border-bottom:1px solid #334155; cursor:pointer; color:#60a5fa; font-weight:bold;">👥 All Workers</div>`;
  }
  
  allWorkers.forEach(w => {
    const name = (w.name || '').toLowerCase();
    const wa = (w.whatsapp || '').toString();
    if(name.includes(term) || wa.includes(term)) {
      html += `<div onclick="selectWorker('${w.id}', '${w.name.replace(/'/g,"\\'")} (${w.whatsapp})')" style="padding:10px; border-bottom:1px solid #334155; cursor:pointer; color:#fff;">
        👷 ${w.name} <span style="color:#94a3b8; font-size:12px;">(${w.whatsapp})</span>
      </div>`;
    }
  });
  
  list.innerHTML = html || `<div style="padding:10px; color:#94a3b8; text-align:center;">No workers found</div>`;
}

// ওয়ার্কার সিলেক্ট
function selectWorker(id, label) {
  document.getElementById('repWorker').value = id;
  document.getElementById('workerSelectedLabel').textContent = label;
  document.getElementById('workerDropdown').style.display = 'none';
}

// বাইরে ক্লিক করলে ড্রপডাউন বন্ধ
document.addEventListener('click', function(e) {
  const dd = document.getElementById('workerDropdown');
  const btn = document.getElementById('workerSelectorBtn');
  if(dd && btn && !btn.contains(e.target) && !dd.contains(e.target)) {
    dd.style.display = 'none';
  }
});

// ============ DEVICE FINGERPRINT & SECURITY ============

// স্থির ডিভাইস ফিঙ্গারপ্রিন্ট তৈরি (SHA-256)
async function getDeviceFingerprint() {
  try {
    const raw = [
      navigator.userAgent || "",
      navigator.language || "",
      (screen.width + "x" + screen.height),
      new Date().getTimezoneOffset(),
      navigator.hardwareConcurrency || 0,
      navigator.platform || ""
    ].join("|");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  } catch(e) {
    // Fallback
    return "dev_" + btoa(navigator.userAgent + screen.width).replace(/[^a-z0-9]/gi,'').slice(0,32);
  }
}

// লগইন করা ডিভাইসের ফিঙ্গারপ্রিন্ট localStorage-এ সেভ
async function saveCurrentDeviceId() {
  const id = await getDeviceFingerprint();
  localStorage.setItem("deviceId", id);
  return id;
}

function getSavedDeviceId() {
  return localStorage.getItem("deviceId") || "";
}

// ============ ALERTS & EMERGENCIES (ADMIN) ============
let alertCheckInterval = null;


function playAdminAlertSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.3, 0.6].forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 880;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
  } catch(e) {}
}

async function openAlertsModal() {
  document.getElementById("alertsModal").style.display = "flex";
  await renderAlertsModalContent();
}

function closeAlertsModal() {
  document.getElementById("alertsModal").style.display = "none";
}

async function resolveEmergency(docId) {
  await firebase.firestore().collection("emergencies").doc(docId).update({ status: "resolved", resolvedAt: Date.now() });
  await renderAlertsModalContent();
  await loadSecurityAlerts();
}

async function markSecurityLogRead(docId) {
  await firebase.firestore().collection("security_logs").doc(docId).update({ status: "read", readAt: Date.now() });
  await renderAlertsModalContent();
  await loadSecurityAlerts();
}

let alertVoiceCache = {};
async function playAlertVoice(docId) {
  if(!alertVoiceCache[docId]) {
    const d = await firebase.firestore().collection("emergencies").doc(docId).get();
    alertVoiceCache[docId] = d.data().voiceBase64 || "";
  }
  if(alertVoiceCache[docId]) {
    new Audio("data:audio/webm;base64," + alertVoiceCache[docId]).play();
  }
}


function skipPhoneLockForNow() {
  document.getElementById("deviceSetupScreen").style.display = "none";
}

// ============ PASSKEY / WEBAUTHN (Phone Lock) ============

// Base64url এনকোড/ডিকোড হেল্পার
function bufferToBase64url(buf) {
  let bytes = new Uint8Array(buf);
  let str = '';
  for(let i=0; i<bytes.byteLength; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function base64urlToBuffer(str) {
  str = str.replace(/-/g,'+').replace(/_/g,'/');
  while(str.length % 4) str += '=';
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for(let i=0; i<bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

// Passkey নিবন্ধন (প্রথমবার)
async function enablePhoneLock() {
  const workerId = localStorage.getItem("workerId");
  if(!workerId) return alert("Worker সেশন নেই");

  if(!window.PublicKeyCredential) {
    return alert("এই ব্রাউজারে Phone Lock (Passkey) সাপোর্ট করে না। WhatsApp+PIN ব্যবহার করুন।");
  }

  // ৫. ইন-অ্যাপ ব্রাউজার সতর্কতা (WhatsApp/Facebook)
  const ua = navigator.userAgent || "";
  if(/FBAN|FBAV|Instagram|Line\/|WhatsApp/i.test(ua)) {
    return alert("⚠️ অনুগ্রহ করে Chrome ব্রাউজারে সরাসরি এই অ্যাপটি খুলুন। WhatsApp/Facebook-এর ভেতরের ব্রাউজারে Phone Lock কাজ করে না।");
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userIdBytes = new TextEncoder().encode(workerId);
    
    // 2. নিশ্চিত করা user.id আসল Uint8Array
    const userIdBuf = new Uint8Array(userIdBytes);

    // 1. rp.id = ডোমেইন (gh-pages এর জন্য)
    const rpId = window.location.hostname; // abedulonline-glitch.github.io

    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: challenge,
        rp: {
          name: "Attendance App",
          id: rpId
        },
        user: {
          id: userIdBuf,
          name: (currentWorkerData && currentWorkerData.whatsapp) ? String(currentWorkerData.whatsapp) : workerId,
          displayName: (currentWorkerData && currentWorkerData.name) ? currentWorkerData.name : "Worker"
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },   // ES256
          { type: "public-key", alg: -257 }  // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "discouraged" // 3. Android Chrome-এর জন্য নিরাপদ
        },
        timeout: 60000,
        attestation: "none"
      }
    });

    const credId = bufferToBase64url(cred.rawId);

    await firebase.firestore().collection("workers").doc(workerId).update({
      deviceLockEnabled: true,
      deviceLockEnabledAt: Date.now(),
      passkeyCredentialId: credId
    });

    localStorage.setItem("workerPasskeyId", credId);

    document.getElementById("deviceSetupScreen").style.display = "none";
    alert("✅ Phone Lock চালু হয়েছে! পরের লগইনে ফিঙ্গারপ্রিন্ট/ফেস দিয়ে ঢুকতে পারবেন।");

  } catch(err) {
    console.error("Passkey register error:", err);

    if(err.name === "NotAllowedError") {
      alert("ফোনের লক সেটআপ বাতিল হয়েছে বা ফোনে স্ক্রিন লক নেই। ফিঙ্গারপ্রিন্ট/ফেস/পিন সেট করে আবার চেষ্টা করুন।");
    } else if(err.name === "NotSupportedError" || /credential manager/i.test(err.message)) {
      alert("⚠️ Credential Manager এরর।\n\nসম্ভাব্য কারণ:\n• WhatsApp/Facebook-এর ভেতরের ব্রাউজারে খুলেছেন — Chrome-এ সরাসরি খুলুন।\n• ফোনে স্ক্রিন লক সেট নেই।\n• ব্রাউজার পুরনো।");
    } else if(err.name === "SecurityError") {
      alert("Security Error: শুধুমাত্র HTTPS সাইটে Phone Lock কাজ করে (GitHub Pages ঠিক আছে) বা ডোমেইন মিলছে না।");
    } else {
      alert("Passkey সেটআপ ব্যর্থ: " + err.message);
    }
  }
}

function skipPhoneLockForNow() {
  document.getElementById("deviceSetupScreen").style.display = "none";
}

// Passkey দিয়ে আনলক (worker.html-এর পুনরায় প্রবেশের জন্য)
async function authenticateWithPasskey(workerId) {
  const credId = localStorage.getItem("workerPasskeyId");
  if(!credId) throw new Error("No passkey saved");

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [{
        id: base64urlToBuffer(credId),
        type: "public-key",
        transports: ["internal"]
      }],
      userVerification: "required",
      timeout: 60000
    }
  });

  if(!assertion) throw new Error("Passkey authentication failed");
  return true;
}


 // ============ AUTO-CLOSE STALE SESSIONS (16h) ============
async function checkAndAutoCloseStaleSessions(workerId) {
  const SIXTEEN_H = 16 * 3600 * 1000;
  const now = Date.now();
  
  try {
    const snap = await firebase.firestore().collection("attendance")
      .where("workerId", "==", workerId)
      .get();
    
    let autoClosedCount = 0;
    let stillRunningOld = false;
    
    for (const doc of snap.docs) {
      const a = doc.data();
      // শুধু startTime আছে কিন্তু endTime নেই
      if(a.startTime && !a.endTime) {
        const elapsed = now - a.startTime;
        if(elapsed >= SIXTEEN_H) {
          // অটো-ক্লোজ: endTime = startTime + 16h
          const autoEnd = a.startTime + SIXTEEN_H;
          await doc.ref.update({
            endTime: autoEnd,
            durationMin: 16 * 60,
            status: "pending",      // অ্যাডমিন ম্যানুয়ালি ঠিক করবেন
            autoClosed: true,
            autoClosedAt: now,
            updatedAt: now
          });
          autoClosedCount++;
          
          // Security log
          try {
            await firebase.firestore().collection("security_logs").add({
              workerId: workerId,
              event: "stale_session_auto_closed",
              attendanceDocId: doc.id,
              date: a.date,
              timestamp: now,
              status: "unread"
            });
          } catch(e) {}
        } else {
          // এখনো ১৬ ঘণ্টা হয়নি → রানিং
          stillRunningOld = true;
        }
      }
    }
    
    return { autoClosedCount, stillRunningOld };
  } catch(e) {
    console.log("auto-close check error", e);
    return { autoClosedCount: 0, stillRunningOld: false };
  }
} 

// ============ SUBSCRIPTION ENGINE (PHASE 2) ============
const DURATION_MONTHS = { monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 };

function calcUniqueAmount(base, whatsapp) {
  const digits = String(whatsapp || "00").replace(/\D/g, "");
  const last2 = parseInt(digits.slice(-2), 10) || 0;
  return Number((base - 1 + (last2 / 100)).toFixed(2));
}

async function getTenantDoc() {
  const id = TID();
  if(!id) return null;
  const d = await firebase.firestore().collection("tenants").doc(id).get();
  return d.exists ? { id: d.id, ...d.data() } : null;
}

// ============ SUBSCRIPTION COUNTDOWN TIMER ============
function stopSubscriptionCountdown() {
  if(subCountdownInterval) {
    clearInterval(subCountdownInterval);
    subCountdownInterval = null;
  }
}

function startSubscriptionCountdown(expiresAt) {
  stopSubscriptionCountdown();
  const box = document.getElementById("subCountdownBox");
  if(!box) return;

  if(!expiresAt) {
    box.innerHTML = `<div style="color:#94a3b8; font-size:13px;">মেয়াদের তথ্য নেই</div>`;
    return;
  }

  function render() {
    const diff = expiresAt - Date.now();
    const el = document.getElementById("subCountdownBox");
    if(!el) return stopSubscriptionCountdown();

    if(diff <= 0) {
      stopSubscriptionCountdown();
      el.innerHTML = `
        <div style="background:#7f1d1d; border:2px solid #ef4444; border-radius:12px; padding:14px; text-align:center;">
          <div style="font-size:20px; font-weight:900; color:#fecaca;">⛔ EXPIRED</div>
          <div style="font-size:12px; color:#fca5a5; margin-top:4px;">সাবস্ক্রিপশনের মেয়াদ শেষ! এখনই রিনিউ করুন।</div>
        </div>`;
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);

    // রঙ নির্ধারণ (৩ দিনের কম হলে লাল, ৭ দিনের কম হলে কমলা, নাহলে সবুজ/নীল)
    let theme = { bg: "#0f172a", border: "#10b981", text: "#34d399", label: "#94a3b8", note: "✅ আপনার সাবস্ক্রিপশন সচল আছে" };
    if(days < 3) {
      theme = { bg: "#450a0a", border: "#ef4444", text: "#f87171", label: "#fca5a5", note: "🚨 মেয়াদ শেষ হতে মাত্র " + days + " দিন বাকি! এখনই রিনিউ করুন।" };
    } else if(days < 7) {
      theme = { bg: "#451a03", border: "#f59e0b", text: "#fbbf24", label: "#fcd34d", note: "⚠️ মেয়াদ শেষ হতে " + days + " দিন বাকি — আগেই রিনিউ করুন।" };
    }

    el.innerHTML = `
      <div style="background:${theme.bg}; border:2px solid ${theme.border}; border-radius:12px; padding:12px; text-align:center;">
        <div style="font-size:12px; color:${theme.label}; font-weight:bold; margin-bottom:8px; letter-spacing:0.5px;">
          ⏳ SUBSCRIPTION EXPIRES IN
        </div>
        <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px;">
          <div style="background:rgba(255,255,255,0.06); padding:8px 4px; border-radius:8px;">
            <div style="font-size:24px; font-weight:900; color:${theme.text}; font-family:monospace;">${String(days).padStart(2,'0')}</div>
            <div style="font-size:10px; color:${theme.label};">Days</div>
          </div>
          <div style="background:rgba(255,255,255,0.06); padding:8px 4px; border-radius:8px;">
            <div style="font-size:24px; font-weight:900; color:${theme.text}; font-family:monospace;">${String(hours).padStart(2,'0')}</div>
            <div style="font-size:10px; color:${theme.label};">Hours</div>
          </div>
          <div style="background:rgba(255,255,255,0.06); padding:8px 4px; border-radius:8px;">
            <div style="font-size:24px; font-weight:900; color:${theme.text}; font-family:monospace;">${String(mins).padStart(2,'0')}</div>
            <div style="font-size:10px; color:${theme.label};">Mins</div>
          </div>
          <div style="background:rgba(255,255,255,0.06); padding:8px 4px; border-radius:8px;">
            <div style="font-size:24px; font-weight:900; color:${theme.text}; font-family:monospace;">${String(secs).padStart(2,'0')}</div>
            <div style="font-size:10px; color:${theme.label};">Secs</div>
          </div>
        </div>
        <div style="font-size:12px; color:${theme.text}; margin-top:8px; font-weight:bold;">${theme.note}</div>
        <div style="font-size:11px; color:${theme.label}; margin-top:4px;">মেয়াদ শেষ: ${new Date(expiresAt).toLocaleString()}</div>
      </div>`;
  }

  render();
  subCountdownInterval = setInterval(render, 1000);
}

async function loadSubscriptionTab() {
  try {
    const t = await getTenantDoc();

    // ✅ tenants ডকুমেন্ট থেকে whatsapp নেওয়া (users ডকুমেন্টে না থাকলেও কাজ করবে)
    if(t) {
      const waVal = t.whatsapp || t.phone || localStorage.getItem("tenantWhatsapp") || "";
      if(waVal) {
        window._tenantWhatsapp = waVal;
        localStorage.setItem("tenantWhatsapp", waVal);
      }
    }

    // পুরনো অ্যাডমিনের users ডকুমেন্টে whatsapp না থাকলে সেটি বসিয়ে দেওয়া
    try {
      const uid = firebase.auth().currentUser?.uid;
      if(uid && t && t.whatsapp) {
        const uRef = firebase.firestore().collection("users").doc(uid);
        const uSnap = await uRef.get();
        if(uSnap.exists && !uSnap.data().whatsapp) {
          await uRef.update({ whatsapp: t.whatsapp });
        }
      }
    } catch(e) {}

    const plansDoc = await firebase.firestore().collection("settings").doc("plans").get();
    
    // ✅ plans লোড করা
    const plans = (plansDoc.exists && plansDoc.data().plans) ? plansDoc.data().plans : DEFAULT_PLANS;

    // ✅ ২.৫: _cachedPlans সেট করা
    window._cachedPlans = plans;

    // Populate plan select
    const planSel = document.getElementById("subPlan");
    if(planSel) {
      planSel.innerHTML = Object.keys(plans).filter(k => k !== "trial").map(k => 
        `<option value="${k}">${plans[k].name} — ₹${plans[k].priceMonthly}/mo (${plans[k].workersLimit} workers, ${plans[k].sitesLimit} sites)</option>`
      ).join("");
    }

    // Status Box
    const box = document.getElementById("subStatusBox");
    if(!t || !box) return;
    const expired = t.expiresAt && t.expiresAt < Date.now();
    const expStr = t.expiresAt ? new Date(t.expiresAt).toLocaleString() : "—";

    // Count usage
    const [sSnap, wSnap, fwSnap] = await Promise.all([
      firebase.firestore().collection("sites").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("workers").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("workers").where("tenantId","==",TID()).get()
    ]);
    t._fwUsed = fwSnap.docs.filter(d => d.data().workerMode === "market_visit" && d.data().deleted !== true).length;

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
        <b>${t.name || "Tenant"}</b>
        <span style="padding:2px 8px; border-radius:4px; font-size:11px; background:${expired?'#ef4444':'#10b981'}; color:white;">${expired?'EXPIRED':'ACTIVE'}</span>
      </div>
      <div style="font-size:13px; color:#cbd5e1;">Plan: <b style="color:#60a5fa;">${t.plan || "trial"}</b></div>
      <div style="font-size:12px; color:#94a3b8; margin-top:6px;">
        🏗 Sites: ${sSnap.size} / ${t.sitesLimit || 1} &nbsp;|&nbsp; 👷 Workers: ${wSnap.size} / ${t.workersLimit || 5}
        ${(t.fieldWorkerLimit || 0) > 0 ? `&nbsp;|&nbsp; 🚗 Field: ${t._fwUsed || 0} / ${t.fieldWorkerLimit}` : ""}
      </div>
      <div id="subCountdownBox" style="margin-top:12px;"></div>
    `;

    // ✅ কাউন্টডাউন টাইমার চালু
    startSubscriptionCountdown(t.expiresAt);

    updateSubAmount();
    loadSubscriptionRequests();
  } catch(e) { console.log("loadSubscriptionTab err", e); }
}

function updateSubAmount() {
  try {
    const planKey = document.getElementById("subPlan")?.value;
    const durKey = document.getElementById("subDuration")?.value;
    if(!planKey || !durKey) return;
        const wa = window._tenantWhatsapp || localStorage.getItem("tenantWhatsapp") || "00";
    const baseMonthly = (window._cachedPlans?.[planKey]?.priceMonthly) ?? (DEFAULT_PLANS[planKey]?.priceMonthly || 0);
    const months = DURATION_MONTHS[durKey] || 1;
    const baseTotal = baseMonthly * months;
    const uniqueAmt = calcUniqueAmount(baseTotal, wa);

    document.getElementById("subAmountDisplay").textContent = `Pay: ₹${uniqueAmt.toFixed(2)} (Base ₹${baseTotal})`;

    // QR
    const upiUrl = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(UPI_NAME)}&am=${uniqueAmt.toFixed(2)}&cu=INR&tn=${encodeURIComponent("Sub " + TID().slice(0,6))}`;
    const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUrl)}`;
    document.getElementById("subQrBox").innerHTML = `
      <img src="${qrApi}" style="background:white; padding:8px; border-radius:8px; width:200px; height:200px;">
      <div style="font-size:12px; color:#94a3b8; margin-top:4px;">UPI: ${UPI_ID}</div>
    `;
    window._currentSubAmount = uniqueAmt;
    window._currentUpiUrl = upiUrl;
  } catch(e) { console.log("updateSubAmount err", e); }
}

function openUpiApp() {
  if(window._currentUpiUrl) window.location.href = window._currentUpiUrl;
}

async function submitSubscriptionRequest() {
  const planKey = document.getElementById("subPlan").value;
  const durKey = document.getElementById("subDuration").value;
  const utr = document.getElementById("subUtr").value.trim();
  const fileInput = document.getElementById("subScreenshot");
  const file = fileInput.files[0];

  if(!utr) return alert("UTR / Transaction ID দিন!");
  if(!window._currentSubAmount) return alert("Amount হিসাব হয়নি");

  const btn = event.target;
  btn.disabled = true; btn.textContent = "Uploading...";

  try {
    let screenshotUrl = "";
    if(file) {
      const reader = new FileReader();
      const base64 = await new Promise((res, rej) => {
        reader.onload = e => res(e.target.result.split(',')[1]);
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });
      const fd = new FormData();
      fd.append("image", base64);
      const r = await fetch(IMGBB_URL + IMGBB_API_KEY, { method: "POST", body: fd });
      const j = await r.json();
      if(j.success) screenshotUrl = j.data.url;
    }

    const t = await getTenantDoc();
    const wa = t?.whatsapp || localStorage.getItem("tenantWhatsapp") || "";

    await firebase.firestore().collection("subscription_requests").add({
      tenantId: TID(),
      tenantName: t?.name || "",
      email: t?.email || "",
      whatsapp: wa,
      plan: planKey,
      duration: durKey,
      amount: window._currentSubAmount,
      utr: utr,
      screenshotUrl: screenshotUrl,
      status: "pending",
      createdAt: Date.now()
    });

    document.getElementById("subUtr").value = "";
    fileInput.value = "";
    alert("✅ Payment Proof জমা হয়েছে! Super Admin যাচাই করলে সাবস্ক্রিপশন চালু হবে।");
    loadSubscriptionRequests();
  } catch(e) {
    alert("❌ Error: " + e.message);
  } finally {
    btn.disabled = false; btn.textContent = "✅ Submit Payment Proof";
  }
}

async function loadSubscriptionRequests() {
  const el = document.getElementById("subRequestsList");
  if(!el) return;
  try {
    const snap = await firebase.firestore().collection("subscription_requests")
      .where("tenantId", "==", TID()).get();
    if(snap.empty) { el.innerHTML = "<p style='color:#94a3b8;font-size:13px;'>কোনো রিকোয়েস্ট নেই।</p>"; return; }
    const docs = snap.docs.sort((a,b) => (b.data().createdAt||0) - (a.data().createdAt||0));
    el.innerHTML = docs.map(d => {
      const r = d.data();
      const color = r.status === "approved" ? "#10b981" : r.status === "rejected" ? "#ef4444" : "#f59e0b";
      const label = r.status === "approved" ? "✅ Approved" : r.status === "rejected" ? "❌ Rejected" : "⏳ Pending";
      const dt = new Date(r.createdAt).toLocaleString();
      return `<div style="border-bottom:1px solid #334155; padding:8px 0; font-size:13px;">
        <div style="display:flex; justify-content:space-between;">
          <b>${r.plan.toUpperCase()} (${r.duration})</b>
          <span style="color:${color}; font-weight:bold;">${label}</span>
        </div>
        <div style="color:#94a3b8; font-size:11px;">₹${r.amount} | UTR: ${r.utr} | ${dt}</div>
        ${r.rejectReason ? `<div style="color:#ef4444; font-size:11px;">কারণ: ${r.rejectReason}</div>` : ""}
      </div>`;
    }).join("");
  } catch(e) { console.log("loadSubRequests err", e); }
}


// ============ MANAGER & PERMISSION SYSTEM ============
window._myRole = localStorage.getItem("userRole") || "admin";
window._myPerms = JSON.parse(localStorage.getItem("userPermissions") || "{}");

// ============ MANAGER & PERMISSION SYSTEM (CONSOLIDATED) ============

// ✅ গ্লোবাল স্টেট (initAdmin এ আবার সেট হবে, তবে পেজ লোডেই নিরাপদ থাকার জন্য)
window._myRole = localStorage.getItem("userRole") || "admin";
try {
  window._myPerms = JSON.parse(localStorage.getItem("userPermissions") || "{}");
} catch(e) {
  window._myPerms = {};
}

// ✅ পারমিশন চেক হেল্পার
function hasPerm(key) {
  if(window._myRole !== "manager") return true; // Admin সব পারবে
  return window._myPerms && window._myPerms[key] === true;
}

// ✅ অডিট লগ হেল্পার
async function logAudit(action, target, details) {
  try {
    await firebase.firestore().collection("audit_logs").add({
      tenantId: TID(),
      actorId: firebase.auth().currentUser?.uid || "",
      actorName: localStorage.getItem("userName") || localStorage.getItem("tenantName") || "Admin",
      actorRole: window._myRole || localStorage.getItem("userRole") || "admin",
      action: action,
      target: target || "",
      details: details || "",
      timestamp: Date.now()
    });
  } catch(e) { console.log("audit log err", e); }
}

// ✅ Role অনুযায়ী UI (ট্যাব লুকানো/দেখানো) ও হেডার ব্যাজ
function applyRoleUI() {
  const role = window._myRole || "admin";
  const p = window._myPerms || {};
  const permMap = {
    sites: "canSites",
    workers: "canWorkers",
    assign: "canAssign",
    attendance: "canAttendance",
    salary: "canReports",
    ledger: "canLedgerView",
    holidays: "canQRHoliday",
    qr: "canQRHoliday",
    team: null,
    activity: null,
    subscription: null,
    settings: null
  };

  document.querySelectorAll("nav.tabs button").forEach(btn => {
    const oc = btn.getAttribute("onclick") || "";
    const m = oc.match(/showTab\('([^']+)'\)/);
    if(!m) return;
    const tabId = m[1];
    if(role === "manager") {
      const permKey = permMap[tabId];
      btn.style.display = (permKey && p[permKey]) ? "inline-block" : "none";
    } else {
      btn.style.display = "inline-block";
    }
  });

  if(role === "manager") {
    const banner = document.getElementById("tenantBanner");
    if(banner) {
      banner.innerHTML = `👔 Manager: ${localStorage.getItem("userName")||""} | Tenant: ${localStorage.getItem("tenantName")||""}`;
    }
  }

  // ✅ PIN পারমিশন UI-ও এখান থেকে সক্রিয় হবে
  if(typeof applyPinPermUI === "function") applyPinPermUI();
}

function applyPinPermUI() {
  const pinInput = document.getElementById('wPin');
  if(!pinInput) return;
  const canReset = (window._myRole === "admin" || window._myRole === "super_admin" || hasPerm('canResetPin'));
  if(canReset) {
    pinInput.disabled = false;
    pinInput.placeholder = t("admin.pin_ph") || "PIN (ডিফল্ট 1234)";
  } else {
    pinInput.disabled = true;
    pinInput.placeholder = t("admin.pin_no_perm") || "🔒 শুধু অ্যাডমিন পরিবর্তন করতে পারবেন";
    pinInput.value = "";
  }
}

// ✅ রিয়েল-টাইম পারমিশন রিভোক ও সাসপেন্ড ওয়াচার
function watchManagerAccess() {
  const uid = firebase.auth().currentUser?.uid;
  if(!uid) return;
  firebase.firestore().collection("users").doc(uid).onSnapshot(doc => {
    if(!doc.exists) return;
    const d = doc.data();
    if(d.role !== "manager") return;

    if(d.active === false) {
      alert("⛔ আপনার অ্যাক্সেস বাতিল করা হয়েছে! লগআউট করা হচ্ছে।");
      firebase.auth().signOut().then(() => { localStorage.clear(); location.href = "index.html"; });
      return;
    }

    let oldP = {};
    try { oldP = JSON.parse(localStorage.getItem("userPermissions") || "{}"); } catch(e) {}
    const newP = d.permissions || {};
    let revoked = false;

    Object.keys(oldP).forEach(k => {
      if(oldP[k] === true && newP[k] !== true) revoked = true;
    });

    if(revoked) {
      alert("⛔ আপনার পারমিশন বাতিল করা হয়েছে! লগআউট করা হচ্ছে।");
      firebase.auth().signOut().then(() => { localStorage.clear(); location.href = "index.html"; });
    } else if(JSON.stringify(oldP) !== JSON.stringify(newP)) {
      localStorage.setItem("userPermissions", JSON.stringify(newP));
      window._myPerms = newP;
      applyRoleUI();
    }
  });
}

// ✅ ম্যানেজার লিস্ট
async function loadManagers() {
  const el = document.getElementById("managersList");
  if(!el) return;
  el.innerHTML = "Loading...";
  try {
    const snap = await firebase.firestore().collection("users").where("tenantId", "==", TID()).get();
    const mgrs = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(u => u.role === "manager");
    if(mgrs.length === 0) { el.innerHTML = "<p style='color:#94a3b8;'>কোনো ম্যানেজার নেই।</p>"; return; }

    el.innerHTML = mgrs.map(m => {
      const p = m.permissions || {};
      const permLabels = Object.keys(p).filter(k => p[k]).map(k => k.replace("can","")).join(", ");
      return `<div style="background:#1e293b; padding:12px; border-radius:8px; margin-bottom:8px; border-left:4px solid ${m.active?'#10b981':'#ef4444'};">
        <div style="display:flex; justify-content:space-between;">
          <b>${m.name || "Manager"}</b>
          <span style="font-size:11px; padding:2px 8px; border-radius:4px; background:${m.active?'#10b981':'#ef4444'}; color:#fff;">${m.active?'ACTIVE':'SUSPENDED'}</span>
        </div>
        <div style="font-size:12px; color:#94a3b8;">📧 ${m.email} | 📱 ${m.whatsapp||"—"}</div>
        <div style="font-size:11px; color:#60a5fa; margin-top:4px;">Perms: ${permLabels || "None"}</div>
        <div style="display:flex; gap:6px; margin-top:8px;">
          <button onclick="toggleManagerActive('${m.id}', ${!m.active})" style="width:auto; padding:5px 10px; background:${m.active?'#ef4444':'#10b981'}; font-size:12px;">${m.active?'⛔ Suspend':'✅ Activate'}</button>
          <button onclick="promptManagerPerms('${m.id}')" style="width:auto; padding:5px 10px; background:#3b82f6; font-size:12px;">✏️ Perms</button>
          <button onclick="deleteManagerDoc('${m.id}')" style="width:auto; padding:5px 10px; background:#ef4444; font-size:12px;">🗑 Delete</button>
        </div>
      </div>`;
    }).join("");
  } catch(e) { el.innerHTML = `<p style="color:#ef4444;">Error: ${e.message}</p>`; }
}

async function toggleManagerActive(uid, active) {
  if(window._myRole === "manager") return;
  await firebase.firestore().collection("users").doc(uid).update({ active: active });
  await logAudit(active ? "manager_activated" : "manager_suspended", uid, "");
  loadManagers();
}

async function promptManagerPerms(uid) {
  if(window._myRole === "manager") return;
  const doc = await firebase.firestore().collection("users").doc(uid).get();
  const p = doc.data().permissions || {};
  const keys = ["canSites","canWorkers","canAssign","canAttendance","canLedgerView","canLedgerWrite","canReports","canAlerts","canQRHoliday","canResetPin"];
  keys.forEach(k => {
    const cur = p[k] ? "1" : "0";
    const val = prompt(`${k} (1=ON, 0=OFF):`, cur);
    if(val !== null) p[k] = (val === "1");
  });
  await firebase.firestore().collection("users").doc(uid).update({ permissions: p });
  await logAudit("manager_perms_updated", uid, JSON.stringify(p));
  alert("✅ পারমিশন আপডেট হয়েছে!");
  loadManagers();
}

async function deleteManagerDoc(uid) {
  if(window._myRole === "manager") return;
  if(!confirm("এই ম্যানেজারকে ডিলিট করবেন? (লগইন অ্যাক্সেস মুছে যাবে)")) return;
  await firebase.firestore().collection("users").doc(uid).delete();
  await logAudit("manager_deleted", uid, "");
  loadManagers();
}

// ✅ Activity & Trash Recovery
async function loadActivityTab() {
  const auditEl = document.getElementById("auditLogsList");
  const trashEl = document.getElementById("trashList");
  if(auditEl) auditEl.innerHTML = "Loading...";
  if(trashEl) trashEl.innerHTML = "Loading...";

  try {
    const aSnap = await firebase.firestore().collection("audit_logs").where("tenantId","==",TID()).get();
    const logs = aSnap.docs.map(d => d.data()).sort((a,b)=>(b.timestamp||0)-(a.timestamp||0)).slice(0,100);
    if(auditEl) {
      if(logs.length === 0) auditEl.innerHTML = "<p style='color:#94a3b8;'>কোনো লগ নেই।</p>";
      else auditEl.innerHTML = logs.map(l => {
        const dt = new Date(l.timestamp).toLocaleString();
        return `<div style="border-bottom:1px solid #334155; padding:8px 0; font-size:12px;">
          <b style="color:#60a5fa;">${l.actorName} (${l.actorRole})</b> — <span style="color:#10b981;">${l.action}</span>
          <div style="color:#94a3b8;">${l.target||""} ${l.details?"| "+l.details:""}</div>
          <div style="color:#64748b; font-size:11px;">${dt}</div>
        </div>`;
      }).join("");
    }

    const [wSnap, sSnap] = await Promise.all([
      firebase.firestore().collection("workers").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("sites").where("tenantId","==",TID()).get()
    ]);
    const delW = wSnap.docs.filter(d => d.data().deleted === true);
    const delS = sSnap.docs.filter(d => d.data().deleted === true);

    if(trashEl) {
      if(delW.length === 0 && delS.length === 0) {
        trashEl.innerHTML = "<p style='color:#94a3b8;'>ডিলিট করা কোনো কিছু নেই।</p>";
      } else {
        let th = "";
        delW.forEach(d => {
          const x = d.data();
          th += `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <div>👷 <b>${x.name}</b> (${x.whatsapp}) <br><span style="font-size:11px;color:#ef4444;">Deleted by: ${x.deletedBy||"?"}</span></div>
            <button onclick="restoreWorker('${d.id}')" style="width:auto; padding:5px 10px; background:#10b981; font-size:12px;">♻️ Restore</button>
          </div>`;
        });
        delS.forEach(d => {
          const x = d.data();
          th += `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <div>🏗 <b>${x.name}</b> <br><span style="font-size:11px;color:#ef4444;">Deleted by: ${x.deletedBy||"?"}</span></div>
            <button onclick="restoreSite('${d.id}')" style="width:auto; padding:5px 10px; background:#10b981; font-size:12px;">♻️ Restore</button>
          </div>`;
        });
        trashEl.innerHTML = th;
      }
    }
  } catch(e) {
    console.log("loadActivityTab err", e);
  }
}

async function restoreWorker(id) {
  if(window._myRole === "manager") return alert("⛔ শুধু অ্যাডমিন রিস্টোর করতে পারবেন!");
  await firebase.firestore().collection("workers").doc(id).update({ deleted: false, restoredAt: Date.now() });
  await logAudit("worker_restored", id, "");
  alert("✅ ওয়ার্কার রিস্টোর হয়েছে!");
  loadActivityTab();
  loadWorkers();
}

async function restoreSite(id) {
  if(window._myRole === "manager") return alert("⛔ শুধু অ্যাডমিন রিস্টোর করতে পারবেন!");
  await firebase.firestore().collection("sites").doc(id).update({ deleted: false, restoredAt: Date.now() });
  await logAudit("site_restored", id, "");
  alert("✅ সাইট রিস্টোর হয়েছে!");
  loadActivityTab();
  loadSites();
}

// Real-time access revocation: Admin পারমিশন তুললে বা suspend করলে সাথে সাথে লগআউট
function watchManagerAccess() {
  const uid = firebase.auth().currentUser?.uid;
  if(!uid) return;
  firebase.firestore().collection("users").doc(uid).onSnapshot(doc => {
    if(!doc.exists) return;
    const d = doc.data();
    if(d.role !== "manager") return;

    if(d.active === false) {
      alert("⛔ আপনার অ্যাক্সেস বাতিল করা হয়েছে! লগআউট করা হচ্ছে।");
      firebase.auth().signOut().then(() => { localStorage.clear(); location.href = "index.html"; });
      return;
    }

    const oldP = JSON.parse(localStorage.getItem("userPermissions") || "{}");
    const newP = d.permissions || {};
    let revoked = false;
    Object.keys(oldP).forEach(k => {
      if(oldP[k] === true && newP[k] !== true) revoked = true;
    });

    if(revoked) {
      alert("⛔ আপনার পারমিশন বাতিল করা হয়েছে! লগআউট করা হচ্ছে।");
      firebase.auth().signOut().then(() => { localStorage.clear(); location.href = "index.html"; });
    } else {
      // পারমিশন যোগ হলে আপডেট করে UI রিফ্রেশ
      const oldStr = JSON.stringify(oldP), newStr = JSON.stringify(newP);
      if(oldStr !== newStr) {
        localStorage.setItem("userPermissions", newStr);
        window._myPerms = newP;
        applyRoleUI();
      }
    }
  });
}

// ============ TEAM (MANAGER CRUD) ============
async function createManager() {
  if(window._myRole === "manager") return alert("⛔ শুধু অ্যাডমিন ম্যানেজার তৈরি করতে পারবেন!");
  const name = document.getElementById("mgrName").value.trim();
  const email = document.getElementById("mgrEmail").value.trim();
  const pass = document.getElementById("mgrPass").value;
  const wa = document.getElementById("mgrWa").value.trim();

  if(!name || !email || pass.length < 6) return alert("নাম, ইমেইল ও ৬+ অক্ষরের পাসওয়ার্ড দিন!");

  const perms = {
    canSites: document.getElementById("perm_canSites").checked,
    canWorkers: document.getElementById("perm_canWorkers").checked,
    canAssign: document.getElementById("perm_canAssign").checked,
    canAttendance: document.getElementById("perm_canAttendance").checked,
    canLedgerView: document.getElementById("perm_canLedgerView").checked,
    canLedgerWrite: document.getElementById("perm_canLedgerWrite").checked,
    canReports: document.getElementById("perm_canReports").checked,
    canAlerts: document.getElementById("perm_canAlerts").checked,
    canQRHoliday: document.getElementById("perm_canQRHoliday").checked,
    canResetPin: document.getElementById("perm_canResetPin") ? document.getElementById("perm_canResetPin").checked : false
  };

  try {
    // Secondary App ব্যবহার করে ইউজার তৈরি (যাতে বর্তমান অ্যাডমিন লগআউট না হন)
    let secApp;
    try { secApp = firebase.app("Secondary"); } catch(e) { secApp = firebase.initializeApp(firebaseConfig, "Secondary"); }
    const secAuth = secApp.auth();
    const cred = await secAuth.createUserWithEmailAndPassword(email, pass);
    const newUid = cred.user.uid;
    await secAuth.signOut();

    await firebase.firestore().collection("users").doc(newUid).set({
      uid: newUid, name, email, whatsapp: wa,
      role: "manager", tenantId: TID(), tenantName: localStorage.getItem("tenantName") || "",
      permissions: perms, active: true, createdBy: firebase.auth().currentUser.uid, createdAt: Date.now()
    });

    await logAudit("manager_created", name, `Email: ${email}`);
    alert("✅ ম্যানেজার তৈরি হয়েছে!");
    document.getElementById("mgrName").value = "";
    document.getElementById("mgrEmail").value = "";
    document.getElementById("mgrPass").value = "";
    document.getElementById("mgrWa").value = "";
    loadManagers();
  } catch(e) {
    alert("❌ Error: " + e.message);
  }
}

async function loadManagers() {
  const el = document.getElementById("managersList");
  if(!el) return;
  el.innerHTML = "Loading...";
  try {
    const snap = await firebase.firestore().collection("users").where("tenantId", "==", TID()).get();
    const mgrs = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(u => u.role === "manager");
    if(mgrs.length === 0) { el.innerHTML = "<p style='color:#94a3b8;'>কোনো ম্যানেজার নেই।</p>"; return; }

    el.innerHTML = mgrs.map(m => {
      const p = m.permissions || {};
      const permLabels = Object.keys(p).filter(k => p[k]).map(k => k.replace("can","")).join(", ");
      return `<div style="background:#1e293b; padding:12px; border-radius:8px; margin-bottom:8px; border-left:4px solid ${m.active?'#10b981':'#ef4444'};">
        <div style="display:flex; justify-content:space-between;">
          <b>${m.name || "Manager"}</b>
          <span style="font-size:11px; padding:2px 8px; border-radius:4px; background:${m.active?'#10b981':'#ef4444'}; color:#fff;">${m.active?'ACTIVE':'SUSPENDED'}</span>
        </div>
        <div style="font-size:12px; color:#94a3b8;">📧 ${m.email} | 📱 ${m.whatsapp||"—"}</div>
        <div style="font-size:11px; color:#60a5fa; margin-top:4px;">Perms: ${permLabels || "None"}</div>
        <div style="display:flex; gap:6px; margin-top:8px;">
          <button onclick="toggleManagerActive('${m.id}', ${!m.active})" style="width:auto; padding:5px 10px; background:${m.active?'#ef4444':'#10b981'}; font-size:12px;">${m.active?'⛔ Suspend':'✅ Activate'}</button>
          <button onclick="promptManagerPerms('${m.id}')" style="width:auto; padding:5px 10px; background:#3b82f6; font-size:12px;">✏️ Perms</button>
          <button onclick="deleteManagerDoc('${m.id}')" style="width:auto; padding:5px 10px; background:#ef4444; font-size:12px;">🗑 Delete</button>
        </div>
      </div>`;
    }).join("");
  } catch(e) { el.innerHTML = `<p style="color:#ef4444;">Error: ${e.message}</p>`; }
}

async function toggleManagerActive(uid, active) {
  if(window._myRole === "manager") return;
  await firebase.firestore().collection("users").doc(uid).update({ active: active });
  await logAudit(active ? "manager_activated" : "manager_suspended", uid, "");
  loadManagers();
}

// ============ ACTIVITY & RECOVERY (SOFT DELETE) ============
async function loadActivityTab() {
  const auditEl = document.getElementById("auditLogsList");
  const trashEl = document.getElementById("trashList");
  if(auditEl) auditEl.innerHTML = "Loading...";
  if(trashEl) trashEl.innerHTML = "Loading...";

  try {
    // Audit logs
    const aSnap = await firebase.firestore().collection("audit_logs").where("tenantId","==",TID()).get();
    const logs = aSnap.docs.map(d => d.data()).sort((a,b)=>(b.timestamp||0)-(a.timestamp||0)).slice(0,100);
    if(auditEl) {
      if(logs.length === 0) auditEl.innerHTML = "<p style='color:#94a3b8;'>কোনো লগ নেই।</p>";
      else auditEl.innerHTML = logs.map(l => {
        const dt = new Date(l.timestamp).toLocaleString();
        return `<div style="border-bottom:1px solid #334155; padding:8px 0; font-size:12px;">
          <b style="color:#60a5fa;">${l.actorName} (${l.actorRole})</b> — <span style="color:#10b981;">${l.action}</span>
          <div style="color:#94a3b8;">${l.target||""} ${l.details?"| "+l.details:""}</div>
          <div style="color:#64748b; font-size:11px;">${dt}</div>
        </div>`;
      }).join("");
    }

    // Trash (deleted workers & sites)
    const [wSnap, sSnap] = await Promise.all([
      firebase.firestore().collection("workers").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("sites").where("tenantId","==",TID()).get()
    ]);
    const delW = wSnap.docs.filter(d => d.data().deleted === true);
    const delS = sSnap.docs.filter(d => d.data().deleted === true);
    if(trashEl) {
      if(delW.length === 0 && delS.length === 0) {
        trashEl.innerHTML = "<p style='color:#94a3b8;'>ডিলিট করা কোনো কিছু নেই।</p>";
      } else {
        let th = "";
        delW.forEach(d => {
          const x = d.data();
          th += `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <div>👷 <b>${x.name}</b> (${x.whatsapp}) <br><span style="font-size:11px;color:#ef4444;">Deleted by: ${x.deletedBy||"?"}</span></div>
            <button onclick="restoreWorker('${d.id}')" style="width:auto; padding:5px 10px; background:#10b981; font-size:12px;">♻️ Restore</button>
          </div>`;
        });
        delS.forEach(d => {
          const x = d.data();
          th += `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
            <div>🏗 <b>${x.name}</b> <br><span style="font-size:11px;color:#ef4444;">Deleted by: ${x.deletedBy||"?"}</span></div>
            <button onclick="restoreSite('${d.id}')" style="width:auto; padding:5px 10px; background:#10b981; font-size:12px;">♻️ Restore</button>
          </div>`;
        });
        trashEl.innerHTML = th;
      }
    }
  } catch(e) {
    console.log("loadActivityTab err", e);
  }
}

async function restoreWorker(id) {
  if(window._myRole === "manager") return alert("⛔ শুধু অ্যাডমিন রিস্টোর করতে পারবেন!");
  await firebase.firestore().collection("workers").doc(id).update({ deleted: false, restoredAt: Date.now() });
  await logAudit("worker_restored", id, "");
  alert("✅ ওয়ার্কার রিস্টোর হয়েছে!");
  loadActivityTab();
  loadWorkers();
}

async function restoreSite(id) {
  if(window._myRole === "manager") return alert("⛔ শুধু অ্যাডমিন রিস্টোর করতে পারবেন!");
  await firebase.firestore().collection("sites").doc(id).update({ deleted: false, restoredAt: Date.now() });
  await logAudit("site_restored", id, "");
  alert("✅ সাইট রিস্টোর হয়েছে!");
  loadActivityTab();
  loadSites();
}

// ✅ ভাষা পরিবর্তন হলে ডাইনামিক সেকশনগুলো রি-লোড করা
window.addEventListener("languageChanged", () => {
  const path = location.pathname;
  if(path.includes("admin.html")) {
    if(document.getElementById("workersList")) loadWorkers();
    if(document.getElementById("sitesList")) loadSites();
    if(document.getElementById("assignList")) loadAssignments();
    if(document.getElementById("holList")) loadHolidays();
    if(document.getElementById("ledgerList")) loadLedger();
    if(document.getElementById("managersList")) loadManagers();
    if(document.getElementById("subStatusBox")) loadSubscriptionTab();
  }
  // worker.html-এর জন্য
  if(path.includes("worker.html") && typeof loadCalendarAndSalary === "function") {
    const wId = localStorage.getItem("workerId");
    if(wId) loadCalendarAndSalary(wId, viewingMonth);
  }
});


// ============ PARTY (SHOP) MASTER ============
function initPartyMap() {
  if(partyMap) return;
 if (typeof L === 'undefined') return;
  partyMap = L.map('partyMap').setView([20.5937, 78.9629], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(partyMap);
  partyMarker = L.marker([20.5937, 78.9629], {draggable: true}).addTo(partyMap);
  partyMarker.on('dragend', e => {
    const p = partyMarker.getLatLng();
    document.getElementById('partyLat').value = p.lat.toFixed(6);
    document.getElementById('partyLng').value = p.lng.toFixed(6);
  });
}

function getPartyLocation() {
  if(!navigator.geolocation) return alert("GPS not supported");
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    initPartyMap();
    partyMap.setView([lat, lng], 17);
    partyMarker.setLatLng([lat, lng]);
    document.getElementById('partyLat').value = lat.toFixed(6);
    document.getElementById('partyLng').value = lng.toFixed(6);
  }, err => alert("Location error: " + err.message), { enableHighAccuracy: true });
}

function toggleWorkerModeFields() {
  const mode = document.getElementById('wMode')?.value || 'site';
  const box = document.getElementById('fuelRateBox');
  if(box) box.style.display = (mode === 'market_visit') ? 'block' : 'none';
}

async function addParty() {
  if(!hasPerm('canSites')) return alert("⛔ অনুমতি নেই!");
  const name = document.getElementById('partyName').value.trim();
  const owner = document.getElementById('partyOwner').value.trim();
  const phone = document.getElementById('partyPhone').value.trim();
  const addr = document.getElementById('partyAddr').value.trim();
  const lat = document.getElementById('partyLat').value;
  const lng = document.getElementById('partyLng').value;
  const radius = document.getElementById('partyRadius').value;
  const imgUrl = document.getElementById('partyImgPreview').dataset.url || "";

  if(!name || !lat || !lng) return alert("নাম, Lat, Lng আবশ্যক!");

  const partyData = {
    partyName: name, ownerName: owner, phone, address: addr,
    lat: parseFloat(lat), lng: parseFloat(lng),
    radius: parseInt(radius) || 50,
    shopPhotoUrl: imgUrl,
    tenantId: TID(),
    updatedAt: Date.now()
  };

  if(editingPartyId) {
    await firebase.firestore().collection("parties").doc(editingPartyId).update(partyData);
    alert("✅ Party Updated!");
  } else {
    partyData.createdAt = Date.now();
    partyData.deleted = false;
    await firebase.firestore().collection("parties").add(partyData);
    alert("✅ Party Saved!");
  }

  await logAudit("party_saved", name, phone);
  loadParties();
  resetPartyForm();
}

function resetPartyForm() {
  ['partyName','partyOwner','partyPhone','partyAddr','partyLat','partyLng'].forEach(id => {
    const el = document.getElementById(id);
    if(el) el.value = '';
  });
  const r = document.getElementById('partyRadius');
  if(r) r.value = '50';
  const img = document.getElementById('partyImgPreview');
  if(img) { img.style.display = 'none'; img.dataset.url = ''; }
  editingPartyId = null;
  const btn = document.getElementById('savePartyBtn');
  if(btn) { btn.textContent = "Save Party"; btn.style.background = "#10b981"; }
  const cancel = document.getElementById('cancelPartyBtn');
  if(cancel) cancel.style.display = 'none';
}

async function loadParties() {
  const s = await firebase.firestore().collection("parties")
    .where("tenantId", "==", TID()).get();

  let html = "", options = "";
  s.docs.forEach(d => {
    const x = d.data();
    if(x.deleted === true) return;
    html += `<div class="row" style="display:flex; justify-content:space-between; align-items:center; padding:10px; background:#1e293b; border-radius:8px; margin-bottom:8px;">
      <div>
        🏪 <b>${x.partyName}</b> ${x.ownerName ? "— "+x.ownerName : ""}<br>
        <span style="font-size:12px; color:#94a3b8;">📱 ${x.phone||"—"} | 📍 ${x.address||""} | R:${x.radius}m</span>
      </div>
      <div>
        <button onclick="editParty('${d.id}')" style="background:#3b82f6; margin-right:4px; padding:6px 10px;">✏️ Edit</button>
        <button onclick="deleteParty('${d.id}')" style="background:#ef4444; padding:6px 10px;">🗑</button>
      </div>
    </div>`;
    options += `<option value="${d.id}">${x.partyName}${x.ownerName ? " — "+x.ownerName : ""}</option>`;
  });

  document.getElementById('partiesList').innerHTML = html ||
    `<p style="color:#94a3b8;">এখনো কোনো দোকান নেই।</p>`;
}

async function editParty(id) {
  const doc = await firebase.firestore().collection("parties").doc(id).get();
  if(!doc.exists) return;
  const x = doc.data();
  editingPartyId = id;
  document.getElementById('partyName').value = x.partyName || '';
  document.getElementById('partyOwner').value = x.ownerName || '';
  document.getElementById('partyPhone').value = x.phone || '';
  document.getElementById('partyAddr').value = x.address || '';
  document.getElementById('partyLat').value = x.lat || '';
  document.getElementById('partyLng').value = x.lng || '';
  document.getElementById('partyRadius').value = x.radius || 50;
  if(x.shopPhotoUrl) {
    const img = document.getElementById('partyImgPreview');
    img.src = x.shopPhotoUrl;
    img.style.display = 'block';
    img.dataset.url = x.shopPhotoUrl;
  }
  initPartyMap();
  partyMap.setView([x.lat, x.lng], 17);
  partyMarker.setLatLng([x.lat, x.lng]);
  document.getElementById('savePartyBtn').textContent = "Update Party";
  document.getElementById('savePartyBtn').style.background = "#3b82f6";
  document.getElementById('cancelPartyBtn').style.display = 'block';
  document.getElementById('tab-parties').scrollIntoView({ behavior: 'smooth' });
}

async function deleteParty(id) {
  if(!hasPerm('canSites')) return alert("⛔ অনুমতি নেই!");
  if(!confirm("এই দোকান ডিলিট করবেন?")) return;
  await firebase.firestore().collection("parties").doc(id).update({
    deleted: true, deletedAt: Date.now(),
    deletedBy: (window._myRole === "manager" ? "Manager: " : "Admin: ") + (localStorage.getItem("userName") || "")
  });
  await logAudit("party_deleted", id, "Soft deleted");
  loadParties();
}

// ============ VISIT PLANS (F2 - TRANSLATED) + MARKET VISIT (F3) ============
let currentPlanParties = [];
let editingPlanId = null;
let marketPlanCache = null;
let marketVisitsCache = [];
let marketPartiesCache = {};
let marketPlanLoaded = false;
let marketDayStart = null;
let marketDayTimer = null;
let marketRoutePoints = [];
let marketWatchId = null;
let marketLiveInterval = null;
let marketCurrentLoc = null;
let activeVisit = null;
let visitPhotoUrls = [];
let adhocLatLng = null;

async function loadPlansTab() {
  try {
    const wSnap = await firebase.firestore().collection("workers").where("tenantId","==",TID()).get();
    const fwOptions = wSnap.docs
      .filter(d => d.data().workerMode === "market_visit" && d.data().deleted !== true)
      .map(d => `<option value="${d.id}">${d.data().name} (${d.data().whatsapp})</option>`).join("");
    const wSel = document.getElementById("planWorker");
    if(wSel) wSel.innerHTML = fwOptions || `<option value="">${t("admin.no_field_worker")}</option>`;

    const pSnap = await firebase.firestore().collection("parties").where("tenantId","==",TID()).get();
    const pOptions = pSnap.docs.filter(d => d.data().deleted !== true)
      .map(d => `<option value="${d.id}">${d.data().partyName}</option>`).join("");
    const pSel = document.getElementById("planPartyPick");
    if(pSel) pSel.innerHTML = pOptions || `<option value="">${t("admin.no_shop")}</option>`;
  } catch(e) { console.log("loadPlansTab err", e); }

  const d = document.getElementById("planDate");
  if(d && !d.value) d.value = new Date().toISOString().slice(0,10);

  renderPlanParties();
  loadPlansList();
  loadVisitedShops();
}

function addPartyToPlan() {
  const sel = document.getElementById("planPartyPick");
  const partyId = sel?.value;
  if(!partyId) return alert(t("admin.select_shop"));
  const partyName = sel.options[sel.selectedIndex]?.text || "";
  if(currentPlanParties.some(p => p.partyId === partyId)) return alert(t("admin.shop_in_route"));
  currentPlanParties.push({ partyId, partyName, order: currentPlanParties.length + 1 });
  renderPlanParties();
  loadVisitedShops();
}

function renderPlanParties() {
  const box = document.getElementById("planPartiesList");
  if(!box) return;
  if(currentPlanParties.length === 0) {
    box.innerHTML = `<p style="color:#94a3b8; font-size:13px; text-align:center;">${t("admin.no_plan_parties")}</p>`;
    return;
  }
  box.innerHTML = currentPlanParties.map((p, idx) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px; background:#1e293b; border-radius:6px; margin-bottom:6px;">
      <div><b style="color:#60a5fa;">${idx+1}.</b> 🏪 ${p.partyName}</div>
      <div>
        <button onclick="movePartyUp(${idx})" style="width:auto; padding:4px 8px; background:#3b82f6; margin-right:3px; font-size:12px;" ${idx===0?'disabled':''}>▲</button>
        <button onclick="movePartyDown(${idx})" style="width:auto; padding:4px 8px; background:#3b82f6; margin-right:3px; font-size:12px;" ${idx===currentPlanParties.length-1?'disabled':''}>▼</button>
        <button onclick="removePartyFromPlan(${idx})" style="width:auto; padding:4px 8px; background:#ef4444; font-size:12px;">✖</button>
      </div>
    </div>`).join("");
}

function movePartyUp(idx) {
  if(idx === 0) return;
  [currentPlanParties[idx-1], currentPlanParties[idx]] = [currentPlanParties[idx], currentPlanParties[idx-1]];
  renderPlanParties();
}

function movePartyDown(idx) {
  if(idx === currentPlanParties.length - 1) return;
  [currentPlanParties[idx], currentPlanParties[idx+1]] = [currentPlanParties[idx+1], currentPlanParties[idx]];
  renderPlanParties();
}

function removePartyFromPlan(idx) {
  currentPlanParties.splice(idx, 1);
  renderPlanParties();
  loadVisitedShops();
}

async function savePlan() {
  if(!hasPerm('canAssign')) return alert(t("msg.perm_denied"));
  const workerSel = document.getElementById("planWorker");
  const workerId = workerSel?.value;
  const date = document.getElementById("planDate").value;
  const notes = document.getElementById("planNotes").value.trim();
  if(!workerId) return alert(t("admin.select_worker"));
  if(!date) return alert(t("admin.select_date"));
  if(currentPlanParties.length === 0) return alert(t("admin.add_one_shop"));
  const workerName = workerSel.options[workerSel.selectedIndex]?.text || "";
  const planData = {
    tenantId: TID(), workerId, workerName, date, notes,
    parties: currentPlanParties.map((p, i) => ({ partyId: p.partyId, partyName: p.partyName, order: i+1, status: "pending", visitLogId: null })),
    status: "planned", updatedAt: Date.now()
  };
  if(editingPlanId) {
    await firebase.firestore().collection("visit_plans").doc(editingPlanId).update(planData);
    alert(t("admin.plan_updated"));
  } else {
    planData.createdAt = Date.now();
    planData.createdBy = firebase.auth().currentUser?.uid || "";
    await firebase.firestore().collection("visit_plans").add(planData);
    alert(t("admin.plan_saved"));
  }
  await logAudit("visit_plan_saved", workerName, `Date: ${date} | ${currentPlanParties.length} shops`);
  resetPlanForm();
  loadPlansList();
}

function resetPlanForm() {
  currentPlanParties = [];
  editingPlanId = null;
  const n = document.getElementById("planNotes"); if(n) n.value = "";
  const d = document.getElementById("planDate"); if(d) d.value = new Date().toISOString().slice(0,10);
  const btn = document.getElementById("cancelPlanBtn"); if(btn) btn.style.display = "none";
  renderPlanParties();
}

async function loadPlansList() {
  const el = document.getElementById("plansList");
  if(!el) return;
  el.innerHTML = t("msg.loading");
  try {
    const snap = await firebase.firestore().collection("visit_plans").where("tenantId","==",TID()).get();
    const plans = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a,b) => (b.date||"").localeCompare(a.date||"")).slice(0, 30);
    if(plans.length === 0) { el.innerHTML = `<p style='color:#94a3b8;'>${t("admin.no_plans")}</p>`; return; }
    el.innerHTML = plans.map(p => {
      const visited = (p.parties || []).filter(x => x.status === "visited").length;
      const total = (p.parties || []).length;
      return `<div style="background:#0f172a; padding:10px; border-radius:6px; margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
          <b style="color:#60a5fa;">📅 ${p.date}</b>
          <span style="font-size:11px; color:#94a3b8;">👷 ${p.workerName||"—"}</span>
        </div>
        <div style="font-size:12px; color:#cbd5e1;">${total} ${t("admin.shops")} | ${t("admin.visited")}: ${visited} | ${t("admin.status")}: ${p.status||"planned"}</div>
        <div style="display:flex; gap:6px; margin-top:6px;">
          <button onclick="editPlan('${p.id}')" style="width:auto; padding:4px 8px; background:#3b82f6; font-size:12px;">${t("btn.edit")}</button>
          <button onclick="deletePlan('${p.id}')" style="width:auto; padding:4px 8px; background:#ef4444; font-size:12px;">${t("btn.delete")}</button>
        </div>
      </div>`;
    }).join("");
  } catch(e) { el.innerHTML = `<p style="color:#ef4444;">${t("msg.error")}: ${e.message}</p>`; }
}

async function editPlan(planId) {
  const doc = await firebase.firestore().collection("visit_plans").doc(planId).get();
  if(!doc.exists) return;
  const p = doc.data();
  editingPlanId = planId;
  const wSel = document.getElementById("planWorker");
  if(wSel) wSel.value = p.workerId || "";
  document.getElementById("planDate").value = p.date || "";
  document.getElementById("planNotes").value = p.notes || "";
  currentPlanParties = (p.parties || []).map((x, i) => ({ partyId: x.partyId, partyName: x.partyName, order: i+1 }));
  renderPlanParties();
  document.getElementById("cancelPlanBtn").style.display = "inline-block";
  document.getElementById("tab-plans").scrollIntoView({ behavior: "smooth" });
}

async function deletePlan(planId) {
  if(!hasPerm('canAssign')) return alert(t("msg.perm_denied"));
  if(!confirm(t("admin.confirm_delete_plan"))) return;
  await firebase.firestore().collection("visit_plans").doc(planId).delete();
  await logAudit("visit_plan_deleted", planId, "");
  loadPlansList();
}

async function loadVisitedShops() {
  const el = document.getElementById("visitedShopsList");
  if(!el) return;
  el.innerHTML = t("msg.loading");
  try {
    const snap = await firebase.firestore().collection("visit_logs").where("tenantId","==",TID()).get();
    if(snap.empty) {
      el.innerHTML = `<p style='color:#94a3b8; font-size:12px;'>${t("admin.no_visits_yet")}</p>`;
      return;
    }
    const groups = {};
    snap.docs.forEach(d => {
      const v = d.data();
      const key = v.partyId || ("adhoc_" + (v.partyName||"").toLowerCase().trim());
      if(!groups[key]) groups[key] = { partyId: v.partyId || null, partyName: v.partyName || "Unknown", count: 0, lastDate: "", totalOrders: 0 };
      groups[key].count++;
      if(v.date && v.date > groups[key].lastDate) groups[key].lastDate = v.date;
      if(v.orderAmount) groups[key].totalOrders += v.orderAmount;
    });
    const list = Object.values(groups).sort((a,b) => (b.lastDate||"").localeCompare(a.lastDate||""));
    el.innerHTML = list.map(g => {
      const inPlan = g.partyId && currentPlanParties.some(p => p.partyId === g.partyId);
      let btnHtml = "";
      if(g.partyId && !inPlan) btnHtml = `<button onclick="quickAddFromVisited('${g.partyId}')" style="width:auto; padding:4px 10px; background:#10b981; font-size:12px;">${t("admin.add_to_plan")}</button>`;
      else if(inPlan) btnHtml = `<span style="font-size:11px; color:#10b981; font-weight:bold;">${t("admin.in_plan")}</span>`;
      else btnHtml = `<span style="font-size:11px; color:#f59e0b;">${t("admin.not_in_master")}</span>`;
      return `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
        <div>🏪 <b>${g.partyName}</b><br>
        <span style="font-size:11px; color:#94a3b8;">${t("admin.visits_count")}: ${g.count} | ${t("admin.last_visit")}: ${g.lastDate||"—"} | ${t("admin.orders_total")}: ₹${g.totalOrders}</span></div>
        ${btnHtml}
      </div>`;
    }).join("");
  } catch(e) { el.innerHTML = `<p style="color:#ef4444;">${t("msg.error")}: ${e.message}</p>`; }
}

function quickAddFromVisited(partyId) {
  const pSel = document.getElementById("planPartyPick");
  if(pSel) {
    const opt = [...pSel.options].find(o => o.value === partyId);
    if(opt) {
      if(currentPlanParties.some(p => p.partyId === partyId)) return alert(t("admin.shop_in_route"));
      currentPlanParties.push({ partyId, partyName: opt.text, order: currentPlanParties.length + 1 });
      renderPlanParties();
      loadVisitedShops();
      return;
    }
  }
  alert(t("admin.shop_not_in_master"));
}

// ============ MARKET VISIT WORKER (PHASE F3) ============
function initMarketVisitMode() {
  setTimeout(() => { requestMicPermission(); }, 800);
  const siteBox = document.getElementById("siteBox"); if(siteBox) siteBox.style.display = "none";
  const workTimer = document.getElementById("workTimerCard"); if(workTimer) workTimer.style.display = "none";
  const verSec = document.getElementById("verificationSection"); if(verSec) verSec.style.display = "none";
  const marketSec = document.getElementById("marketVisitSection"); if(marketSec) marketSec.style.display = "block";

  resumeMarketDayIfRunning();
  startMarketLocationWatch();
  loadTodayMarketPlan();
}

async function resumeMarketDayIfRunning() {
  try {
    const workerId = localStorage.getItem("workerId");
    const today = new Date().toISOString().slice(0,10);
    const snap = await firebase.firestore().collection("attendance")
      .where("workerId","==",workerId).where("date","==",today).get();
    if(snap.empty) return;
    const doc = snap.docs[0];
    const a = doc.data();
    if(a.workerMode !== "market_visit") return;
    currentAttendanceDocId = doc.id;
    if(a.startTime && !a.endTime) {
      marketDayStart = a.startTime;
      document.getElementById("startDayBtn").style.display = "none";
      document.getElementById("stopDayBtn").style.display = "block";
      document.getElementById("dayStatusText").textContent = t("market.day_running");
      startMarketDayTimer();
      const key = "market_route_" + today + "_" + workerId;
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "[]");
        if(Array.isArray(saved)) marketRoutePoints = saved;
      } catch(e) {}
      startMarketRouteTracking();
    } else if(a.endTime) {
      document.getElementById("startDayBtn").style.display = "none";
      document.getElementById("stopDayBtn").style.display = "none";
      document.getElementById("dayStatusText").textContent = t("market.day_completed");
    }
  } catch(e) { console.log("resumeMarketDay err", e); }
}

async function startMarketDay() {
  if(marketDayStart) return;
  const workerId = localStorage.getItem("workerId");
  const today = new Date().toISOString().slice(0,10);
  marketDayStart = Date.now();
  marketRoutePoints = [];
  const docRef = await firebase.firestore().collection("attendance").add({
    workerId, date: today, startTime: marketDayStart,
    status: "present", workerMode: "market_visit",
    siteId: "MARKET_VISIT",
    tenantId: (currentWorkerData && currentWorkerData.tenantId) || "",
    createdAt: Date.now(), routePoints: []
  });
  currentAttendanceDocId = docRef.id;
  document.getElementById("startDayBtn").style.display = "none";
  document.getElementById("stopDayBtn").style.display = "block";
  document.getElementById("dayStatusText").textContent = t("market.day_running");
  startMarketDayTimer();
  startMarketRouteTracking();
  loadTodayMarketPlan();
  alert(t("market.day_started"));
}

async function stopMarketDay() {
  if(!marketDayStart || !currentAttendanceDocId) return;
  if(!confirm(t("market.confirm_stop_day"))) return;
  
  const workerId = localStorage.getItem("workerId");
  const today = new Date().toISOString().slice(0,10);
  const endTime = Date.now();
  
  const stopBtn = document.getElementById("stopDayBtn");
  if(stopBtn) { stopBtn.disabled = true; stopBtn.textContent = "⏳ " + t("market.calculating_route"); }
  
  const diffMins = Math.floor((endTime - marketDayStart) / 60000);
  const diffHrs = diffMins / 60;
  const fullHr = parseFloat(currentWorkerData.fullHr) || 8;
  const halfHr = parseFloat(currentWorkerData.halfHr) || 4;
  const quarterHr = parseFloat(currentWorkerData.quarterHr) || 2;
  let status = "absent";
  if(diffHrs >= fullHr) status = "present";
  else if(diffHrs >= halfHr) status = "half";
  else if(diffHrs >= quarterHr) status = "quarter";
  
  if(marketWatchId) { navigator.geolocation.clearWatch(marketWatchId); marketWatchId = null; }
  if(marketLiveInterval) { clearInterval(marketLiveInterval); marketLiveInterval = null; }
  if(marketDayTimer) { clearInterval(marketDayTimer); marketDayTimer = null; }
  await setLiveOffline(workerId);
  
  // ✅ F4: distance + fuel calculation
  const distResult = await calculateRouteDistance(marketRoutePoints);
  const fuelRate = await getWorkerFuelRate();
  const fuelCost = Number((distResult.km * fuelRate).toFixed(2));
  
  const vSnap = await firebase.firestore().collection("visit_logs")
    .where("workerId","==",workerId).where("date","==",today).get();
  const totalVisits = vSnap.size;
  const totalOrders = vSnap.docs.reduce((s,d)=>s+(d.data().orderAmount||0),0);
  const totalPayments = vSnap.docs.reduce((s,d)=>s+(d.data().paymentAmount||0),0);
  
  await firebase.firestore().collection("attendance").doc(currentAttendanceDocId).update({
    endTime, durationMin: diffMins, status,
    routePoints: marketRoutePoints,
    totalVisits, totalOrders, totalPayments,
    totalDistanceKm: distResult.km,
    distanceCalcMethod: distResult.method,
    fuelRateUsed: fuelRate,
    fuelCost: fuelCost,
    updatedAt: Date.now()
  });
  
  localStorage.removeItem("market_route_" + today + "_" + workerId);
  marketDayStart = null;
  if(stopBtn) { stopBtn.style.display = "none"; stopBtn.disabled = false; }
  const statusEl = document.getElementById("dayStatusText");
  if(statusEl) statusEl.textContent = t("market.day_completed") + ` | ${distResult.km}km | ₹${fuelCost}`;
  alert(t("market.day_stopped") + " (" + status.toUpperCase() + ")");
  setTimeout(() => location.reload(), 1500);
}

function startMarketDayTimer() {
  if(marketDayTimer) clearInterval(marketDayTimer);
  marketDayTimer = setInterval(() => {
    if(!marketDayStart) return;
    const diff = Date.now() - marketDayStart;
    const h = Math.floor(diff/3600000);
    const m = Math.floor((diff%3600000)/60000);
    const s = Math.floor((diff%60000)/1000);
    const el = document.getElementById("dayTimerDisplay");
    if(el) el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }, 1000);
}

function startMarketLocationWatch() {
  if(!navigator.geolocation) return;
  initMarketWorkerMap(); // ✅ ম্যাপ প্রথমবার তৈরি
  if(marketWatchId) navigator.geolocation.clearWatch(marketWatchId);
  marketWatchId = navigator.geolocation.watchPosition(pos => {
    marketCurrentLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
    if(marketDayStart) {
      const last = marketRoutePoints[marketRoutePoints.length-1];
      const shouldPush = !last || distanceInMeters(last.lat,last.lng,marketCurrentLoc.lat,marketCurrentLoc.lng) > 20 || (Date.now() - last.t) > 30000;
      if(shouldPush) {
        marketRoutePoints.push({ lat: Number(marketCurrentLoc.lat.toFixed(6)), lng: Number(marketCurrentLoc.lng.toFixed(6)), t: Date.now() });
        const today = new Date().toISOString().slice(0,10);
        const workerId = localStorage.getItem("workerId");
        try { localStorage.setItem("market_route_"+today+"_"+workerId, JSON.stringify(marketRoutePoints)); } catch(e){}
      }
    }
    if(marketPlanLoaded) renderMarketPlan();
    updateMarketWorkerMap(); // ✅ লোকেশন আপডেট হলেই ম্যাপ রিফ্রেশ
  }, err => console.log("market geo err", err), { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
}

function startMarketRouteTracking() {
  if(!marketLiveInterval) {
    updateLiveLocation();
    marketLiveInterval = setInterval(updateLiveLocation, 60000);
  }
}

async function updateLiveLocation() {
  try {
    const workerId = localStorage.getItem("workerId");
    if(!workerId || !marketCurrentLoc) return;
    let battery = null;
    try { if(navigator.getBattery) { const b = await navigator.getBattery(); battery = Math.round(b.level*100); } } catch(e){}
    const today = new Date().toISOString().slice(0,10);
    const vSnap = await firebase.firestore().collection("visit_logs").where("workerId","==",workerId).where("date","==",today).get();
    let lastVisitTime = null;
    vSnap.docs.forEach(d => { const st = d.data().signOutTime; if(st && (!lastVisitTime || st > lastVisitTime)) lastVisitTime = st; });
    await firebase.firestore().collection("live_locations").doc(workerId).set({
      workerId, tenantId: (currentWorkerData && currentWorkerData.tenantId) || "",
      workerName: (currentWorkerData && currentWorkerData.name) || "",
      lat: marketCurrentLoc.lat, lng: marketCurrentLoc.lng, accuracy: marketCurrentLoc.accuracy || 0,
      battery, lastVisitTime, isOnline: true, updatedAt: Date.now()
    }, { merge: true });
  } catch(e) { console.log("live loc err", e); }
}

async function setLiveOffline(workerId) {
  try { await firebase.firestore().collection("live_locations").doc(workerId).set({ isOnline: false, updatedAt: Date.now() }, { merge: true }); } catch(e){}
}

async function loadTodayMarketPlan() {
  const box = document.getElementById("marketPlanList");
  if(!box) return;
  box.innerHTML = t("msg.loading");
  try {
    const workerId = localStorage.getItem("workerId");
    const today = new Date().toISOString().slice(0,10);
    const [planSnap, visitSnap, partySnap] = await Promise.all([
      firebase.firestore().collection("visit_plans").where("workerId","==",workerId).where("date","==",today).get(),
      firebase.firestore().collection("visit_logs").where("workerId","==",workerId).where("date","==",today).get(),
      firebase.firestore().collection("parties").where("tenantId","==",TID()).get()
    ]);
    marketPartiesCache = {};
    partySnap.docs.forEach(d => marketPartiesCache[d.id] = { id: d.id, ...d.data() });
    marketPlanCache = planSnap.empty ? null : { id: planSnap.docs[0].id, ...planSnap.docs[0].data() };
    marketVisitsCache = visitSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    marketPlanLoaded = true;
    renderMarketPlan();
  } catch(e) { console.log("loadTodayMarketPlan err", e); box.innerHTML = `<p style="color:#ef4444;">${t("msg.error")}: ${e.message}</p>`; }
}

function renderMarketPlan() {
  const box = document.getElementById("marketPlanList");
  if(!box || !marketPlanLoaded) return;
  const plan = marketPlanCache;
  const visits = marketVisitsCache || [];
  let items = [];

  if(plan && Array.isArray(plan.parties)) {
    plan.parties.forEach((pp, idx) => {
      const party = marketPartiesCache[pp.partyId] || {};
      const visit = visits.find(v => v.partyId === pp.partyId);
      items.push({
        type: "plan", planId: plan.id, partyIndex: idx,
        partyId: pp.partyId, partyName: pp.partyName || party.partyName || "?",
        ownerName: party.ownerName || "", phone: party.phone || "",
        lat: party.lat, lng: party.lng, radius: party.radius || 50,
        visited: !!visit, visit
      });
    });
  }
  const planPartyIds = new Set((plan && plan.parties ? plan.parties : []).map(p => p.partyId));
  visits.forEach(v => {
    if(v.adHoc && !planPartyIds.has(v.partyId)) {
      items.push({ type: "adhoc", partyId: v.partyId, partyName: v.partyName, ownerName: v.ownerName, phone: v.phone, lat: v.lat, lng: v.lng, radius: 50, visited: true, visit: v });
    }
  });

  if(items.length === 0) { box.innerHTML = `<p style="color:#94a3b8; font-size:13px;">${t("market.no_plan_today")}</p>`; return; }

  box.innerHTML = items.map(it => {
    let distTxt = "", canSign = false;
    if(it.lat && it.lng && marketCurrentLoc) {
      const d = distanceInMeters(marketCurrentLoc.lat, marketCurrentLoc.lng, it.lat, it.lng);
      distTxt = `${t("market.distance_to_shop")}: ${d.toFixed(0)}m (R:${it.radius}m)`;
      canSign = d <= (it.radius || 50);
    } else if(it.lat && it.lng) {
      distTxt = t("worker.distance");
    }
    let actionHtml = "";
    if(it.visited) {
      actionHtml = `<div style="font-size:11px; color:#10b981; font-weight:bold;">${t("market.visited")} — ${t("market.report_type")}: ${it.visit.reportType||""}</div>`;
    } else if(!marketDayStart) {
      actionHtml = `<button disabled style="opacity:0.5;">${t("market.sign_in")}</button>`;
    } else if(!canSign) {
      actionHtml = `<button disabled style="opacity:0.5;">${t("market.too_far_shop")}</button>`;
    } else {
      const planArg = it.planId ? `'${it.planId}'` : 'null';
      const idxArg = (typeof it.partyIndex === 'number') ? it.partyIndex : -1;
      const adHocArg = it.type === 'adhoc' ? 'true' : 'false';
      actionHtml = `<button onclick="openVisitModal('${it.partyId}', ${planArg}, ${idxArg}, ${adHocArg})" style="background:#10b981;">${t("market.sign_in")}</button>`;
    }
    return `<div style="background:#0f172a; padding:10px; border-radius:8px; margin-bottom:8px;">
      <div style="font-weight:bold; color:#e2e8f0;">🏪 ${it.partyName} ${it.ownerName ? "— "+it.ownerName : ""}</div>
      <div style="font-size:11px; color:#94a3b8; margin:2px 0;">${it.phone||""} ${it.visited ? "" : (it.type==='plan' ? "• " + t("market.pending") : "")}</div>
      <div style="font-size:11px; color:#f59e0b; margin:4px 0;">${distTxt}</div>
      ${actionHtml}
    </div>`;
  }).join("");
  updateMarketWorkerMap();
}

function openVisitModal(partyId, planId, partyIndex, adHoc) {
  if(!marketDayStart) { alert(t("market.start_day_first")); return; }
  const party = marketPartiesCache[partyId] || {};
  let partyName = party.partyName || "";
  if(!partyName && marketPlanCache && marketPlanCache.parties) {
    const pp = marketPlanCache.parties.find(p => p.partyId === partyId);
    if(pp) partyName = pp.partyName;
  }
  if(!partyName) { const v = (marketVisitsCache||[]).find(x => x.partyId === partyId); if(v) partyName = v.partyName; }
  activeVisit = {
    partyId, partyName, ownerName: party.ownerName || "", phone: party.phone || "",
    planId: planId || null, partyIndex: (typeof partyIndex === 'number') ? partyIndex : -1,
    adHoc: !!adHoc, signInTime: Date.now(),
    lat: marketCurrentLoc ? marketCurrentLoc.lat : (party.lat || null),
    lng: marketCurrentLoc ? marketCurrentLoc.lng : (party.lng || null)
  };
  visitPhotoUrls = [];
  document.getElementById("visitModalShopName").textContent = partyName + (party.ownerName ? " — " + party.ownerName : "");
  document.getElementById("visitPhotosInput").value = "";
  document.getElementById("visitPhotosPreview").innerHTML = "";
  document.getElementById("visitReportType").value = "";
  document.getElementById("visitNote").value = "";
  document.getElementById("visitOrderAmount").value = "";
  document.getElementById("visitPaymentAmount").value = "";
  toggleVisitAmountFields();
  document.getElementById("visitModal").style.display = "flex";
  document.getElementById("visitMinimizedBar").style.display = "none";

  // ✅ Silent recording start
  startVisitRecording();

   // ✅ Manual minimize only — no auto-minimize
    if(visitMinTimer) { clearTimeout(visitMinTimer); visitMinTimer = null; } 
}

function closeVisitModal() {
  stopVisitRecording();
  visitChunks = [];
  if(visitMinTimer) { clearTimeout(visitMinTimer); visitMinTimer = null; }
  document.getElementById("visitModal").style.display = "none";
  const bar = document.getElementById("visitMinimizedBar");
  if(bar) bar.style.display = "none";
  activeVisit = null;
  visitPhotoUrls = [];
}

function toggleVisitAmountFields() {
  const v = document.getElementById("visitReportType").value;
  document.getElementById("visitOrderAmtBox").style.display = (v === "order_placed") ? "block" : "none";
  document.getElementById("visitPaymentAmtBox").style.display = (v === "payment_done") ? "block" : "none";
}

async function handleVisitPhotos(event) {
  const files = Array.from(event.target.files || []);
  if(files.length === 0) return;
  const preview = document.getElementById("visitPhotosPreview");
  for(const file of files) {
    try {
      const base64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = e => res(e.target.result.split(',')[1]);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const fd = new FormData();
      fd.append("image", base64);
      const res = await fetch(IMGBB_URL + IMGBB_API_KEY, { method: "POST", body: fd });
      const j = await res.json();
      if(j.success) {
        visitPhotoUrls.push(j.data.url);
        const img = document.createElement("img");
        img.src = j.data.url;
        img.style.cssText = "width:60px; height:60px; object-fit:cover; border-radius:6px; border:1px solid #334155;";
        preview.appendChild(img);
      }
    } catch(e) { console.log("photo upload err", e); }
  }
  event.target.value = "";
}

async function submitVisit() {
  if(!activeVisit) return;
  const reportType = document.getElementById("visitReportType").value;
  if(visitPhotoUrls.length === 0) return alert(t("market.need_photo"));
  if(!reportType) return alert(t("market.need_report"));
  const orderAmount = parseFloat(document.getElementById("visitOrderAmount").value) || 0;
  const paymentAmount = parseFloat(document.getElementById("visitPaymentAmount").value) || 0;
  if(reportType === "order_placed" && !orderAmount) return alert(t("market.need_amount"));
  if(reportType === "payment_done" && !paymentAmount) return alert(t("market.need_amount"));
  const note = document.getElementById("visitNote").value.trim();
  const workerId = localStorage.getItem("workerId");
  const workerName = (currentWorkerData && currentWorkerData.name) || "";
  const today = new Date().toISOString().slice(0,10);
  const btn = document.getElementById("submitVisitBtn");
  btn.disabled = true; btn.textContent = t("msg.loading");
  try {
    // ✅ Stop recording and get base64
    await stopVisitRecording();
    let voiceBase64 = await getVisitRecordingBase64();
    if(voiceBase64 && voiceBase64.length > 800000) {
      console.log("⚠️ Audio too big, skipping:", voiceBase64.length);
      voiceBase64 = "";
    }

    const logData = {
      tenantId: TID(), workerId, workerName, date: today,
      partyId: activeVisit.partyId, partyName: activeVisit.partyName,
      ownerName: activeVisit.ownerName, phone: activeVisit.phone,
      adHoc: activeVisit.adHoc, planId: activeVisit.planId || null,
      signInTime: activeVisit.signInTime, signOutTime: Date.now(),
      photos: visitPhotoUrls, reportType, note, orderAmount, paymentAmount,
      lat: activeVisit.lat, lng: activeVisit.lng, createdAt: Date.now()
    };
    if(voiceBase64) logData.voiceBase64 = voiceBase64;

    const logRef = await firebase.firestore().collection("visit_logs").add(logData);
    // ✅ F6: Order/Collection → Ledger (pending; Admin will verify)
    try {
      if(reportType === "order_placed" && orderAmount > 0) {
        await firebase.firestore().collection("ledger").add({
          tenantId: TID(), workerId, workerName,
          partyId: activeVisit.partyId, partyName: activeVisit.partyName,
          type: "order", amount: orderAmount, date: today,
          status: "pending", source: "visit_log", visitLogId: logRef.id,
          note: `Order — ${activeVisit.partyName}`, createdAt: Date.now()
        });
      }
      if(reportType === "payment_done" && paymentAmount > 0) {
        await firebase.firestore().collection("ledger").add({
          tenantId: TID(), workerId, workerName,
          partyId: activeVisit.partyId, partyName: activeVisit.partyName,
          type: "collection", amount: paymentAmount, date: today,
          status: "pending", source: "visit_log", visitLogId: logRef.id,
          note: `Collection — ${activeVisit.partyName}`, createdAt: Date.now()
        });
      }
    } catch(e) { console.log("field ledger create err", e); }
    
    if(activeVisit.planId && activeVisit.partyIndex >= 0) {
      const planRef = firebase.firestore().collection("visit_plans").doc(activeVisit.planId);
      const pDoc = await planRef.get();
      if(pDoc.exists) {
        const p = pDoc.data();
        const arr = p.parties || [];
        if(arr[activeVisit.partyIndex]) { arr[activeVisit.partyIndex].status = "visited"; arr[activeVisit.partyIndex].visitLogId = logRef.id; }
        const allVisited = arr.every(x => x.status === "visited");
        await planRef.update({ parties: arr, status: allVisited ? "completed" : "in_progress", updatedAt: Date.now() });
      }
    }

    try {
      const notifData = {
        tenantId: TID(), type: "visit_completed", workerId, workerName,
        partyName: activeVisit.partyName, reportType, orderAmount, paymentAmount,
        date: today, createdAt: Date.now(), read: false
      };
      if(voiceBase64) notifData.voiceBase64 = voiceBase64;
      await firebase.firestore().collection("notifications").add(notifData);
    } catch(e) {}

    // ✅ Hide minimized bar
    const bar = document.getElementById("visitMinimizedBar");
    if(bar) bar.style.display = "none";

    alert(t("market.visit_saved"));
    closeVisitModal();
    await loadTodayMarketPlan();
  } catch(e) { alert("Error: " + e.message); }
  finally { btn.disabled = false; btn.textContent = t("market.submit_visit"); }
}

async function openAdHocModal() {
  if(!marketDayStart) return alert(t("market.start_day_first"));
  const sel = document.getElementById("adhocPartyPick");
  const parties = Object.values(marketPartiesCache || {}).filter(p => p.deleted !== true);
  if(parties.length === 0) sel.innerHTML = `<option value="__new__">${t("market.no_party_master")}</option>`;
  else sel.innerHTML = parties.map(p => `<option value="${p.id}">${p.partyName}${p.ownerName ? " — "+p.ownerName : ""}</option>`).join("") + `<option value="__new__">➕ ${t("market.or_new_shop")}</option>`;

  ['adhocShopName','adhocOwnerName','adhocPhone','adhocAddress'].forEach(id => {
    const el = document.getElementById(id);
    if(el) { el.value = ''; el.style.borderColor = ''; }
  });
  adhocLastAutofill = ""; // ✅ রিসেট

  adhocLatLng = null;
  adhocMarker = null;
  if(adhocMap) { adhocMap.remove(); adhocMap = null; }
  document.getElementById("adhocModal").style.display = "flex";
  toggleAdhocNewFields();
  initAdhocMap();
  if(marketCurrentLoc) setAdhocLocation(marketCurrentLoc.lat, marketCurrentLoc.lng);
  useMyLocationForAdhoc();
}

function closeAdHocModal() { document.getElementById("adhocModal").style.display = "none"; }

function toggleAdhocNewFields() {
  const sel = document.getElementById("adhocPartyPick");
  const box = document.getElementById("adhocNewShopBox");
  if(sel && box) box.style.display = (sel.value === "__new__") ? "block" : "none";
}

function useMyLocationForAdhoc() {
  if(!navigator.geolocation) return alert("GPS not supported");
  navigator.geolocation.getCurrentPosition(pos => {
    adhocLatLng = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    document.getElementById("adhocLatLngText").textContent = `Lat: ${adhocLatLng.lat.toFixed(6)}, Lng: ${adhocLatLng.lng.toFixed(6)}`;
  }, err => alert("Location error: " + err.message), { enableHighAccuracy: true });
}

async function saveAdHocAndSignIn() {
  const sel = document.getElementById("adhocPartyPick");
  const val = sel.value;
  if(!val) return alert(t("market.choose_shop"));
  let partyId = null;
  if(val !== "__new__") {
    partyId = val;
    const p = marketPartiesCache[partyId];
    if(p && p.lat && p.lng && marketCurrentLoc) {
      const d = distanceInMeters(marketCurrentLoc.lat, marketCurrentLoc.lng, p.lat, p.lng);
      if(d > (p.radius || 50)) return alert(t("market.too_far_shop"));
    }
  } else {
    const name = document.getElementById("adhocShopName").value.trim();
    if(!name) return alert(t("market.shop_name"));
    if(!adhocLatLng) return alert(t("market.use_location"));
    const docRef = await firebase.firestore().collection("parties").add({
      tenantId: TID(), partyName: name,
      ownerName: document.getElementById("adhocOwnerName").value.trim(),
      phone: document.getElementById("adhocPhone").value.trim(),
      address: document.getElementById("adhocAddress").value.trim(),
      lat: adhocLatLng.lat, lng: adhocLatLng.lng, radius: 50,
      shopPhotoUrl: "", autoCreated: true, deleted: false,
      createdAt: Date.now(), updatedAt: Date.now()
    });
    partyId = docRef.id;
    marketPartiesCache[partyId] = { id: partyId, partyName: name, ownerName: document.getElementById("adhocOwnerName").value.trim(), phone: document.getElementById("adhocPhone").value.trim(), lat: adhocLatLng.lat, lng: adhocLatLng.lng, radius: 50 };
    alert(t("market.adhoc_saved"));
  }
  closeAdHocModal();
  openVisitModal(partyId, null, -1, true);
}

// ============ ALERTS (F3 UPDATED with Field Notifications) ============
async function loadSecurityAlerts() {
  try {
    const [secSnap, emSnap, notifSnap, leaveSnap] = await Promise.all([
      firebase.firestore().collection("security_logs").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("emergencies").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("notifications").where("tenantId","==",TID()).where("read","==",false).get(),
      firebase.firestore().collection("leave_requests").where("tenantId","==",TID()).where("status","==","pending").get()
    ]);
    const unreadLogs = secSnap.docs.filter(d => d.data().status === "unread");
    const pendingEmergencies = emSnap.docs.filter(d => d.data().status === "pending");
    const unreadNotifs = notifSnap.docs;
    const total = unreadLogs.length + pendingEmergencies.length + unreadNotifs.length + leaveSnap.size;
    const badge = document.getElementById("securityBadge");
    if(badge) { if(total > 0) { badge.style.display = "inline-block"; badge.textContent = total; } else badge.style.display = "none"; }
    localStorage.setItem("unreadSecurityAlerts", total.toString());
    if(pendingEmergencies.length > (window._lastPanicCount || 0)) {
      playAdminAlertSound();
      if(!document.getElementById("alertsModal").style.display.includes("flex")) openAlertsModal();
    }
    window._lastPanicCount = pendingEmergencies.length;
    if(!alertCheckInterval) alertCheckInterval = setInterval(loadSecurityAlerts, 15000);
  } catch(e) { console.log("security alerts load err", e); }
}

async function renderAlertsModalContent() {
  const box = document.getElementById("alertsModalContent");
  box.innerHTML = t("msg.loading");
  try {
    const [secSnap, emSnap, notifSnap] = await Promise.all([
      firebase.firestore().collection("security_logs").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("emergencies").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("notifications").where("tenantId","==",TID()).where("read","==",false).get()
    ]);
    const emergencies = emSnap.docs.filter(d => d.data().status === "pending").sort((a,b) => (b.data().time||0)-(a.data().time||0));
    const logs = secSnap.docs.filter(d => d.data().status === "unread").sort((a,b) => (b.data().timestamp||0)-(a.data().timestamp||0));
    const notifs = notifSnap.docs.sort((a,b) => (b.data().createdAt||0)-(a.data().createdAt||0));
    let html = "";
    if(emergencies.length === 0 && logs.length === 0 && notifs.length === 0) html = `<p style="color:#10b981; text-align:center; padding:20px;">✅</p>`;
    if(notifs.length > 0) {
      html += `<h4 style="color:#60a5fa; margin:0 0 6px 0;">${t("admin.field_updates")}</h4>`;
      notifs.forEach(d => {
        const n = d.data();
        const dt = new Date(n.createdAt).toLocaleString();
        html += `<div style="background:#1e293b; border-left:4px solid #3b82f6; padding:8px; border-radius:6px; margin-bottom:6px; font-size:12px;">
          🏪 <b>${n.partyName||""}</b> — 👷 ${n.workerName||""} | ${n.reportType||""} ${n.orderAmount?("| ₹"+n.orderAmount):""} ${n.paymentAmount?("| ₹"+n.paymentAmount):""}<br>
          <span style="color:#94a3b8;">${dt}</span>
          <div style="display:flex; gap:4px; margin-top:4px; flex-wrap:wrap;">
            <button onclick="markNotificationRead('${d.id}')" style="width:auto; padding:4px 8px; background:#10b981; border-radius:6px; font-size:11px;">${t("admin.mark_read")}</button>
            ${n.voiceBase64 ? `<button onclick="playNotifVoice('${d.id}')" style="width:auto; padding:4px 8px; background:#8b5cf6; border-radius:6px; font-size:11px;" data-i18n="market.notif_voice_play">🔊 শুনুন</button>` : ""}
          </div>
        </div>`;
      });
    }
    emergencies.forEach(d => {
      const e = d.data();
      const mapLink = e.lat && e.lng ? `https://www.google.com/maps?q=${e.lat},${e.lng}` : null;
      const dt = new Date(e.time).toLocaleString();
      html += `<div style="background:#450a0a; border:1px solid #ef4444; padding:10px; border-radius:8px; margin-bottom:10px;">
        <div style="font-weight:bold; color:#fca5a5;">🚨 ${e.reason || "Emergency"} — ${e.workerName || "Worker"}</div>
        <div style="font-size:12px; color:#fecaca;">📱 ${e.whatsapp || "—"} | 🏗 ${e.siteName || "—"} | 🕒 ${dt}</div>
        ${e.note ? `<div style="font-size:12px; color:#fff; margin-top:4px;">📝 ${e.note}</div>` : ""}
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
          ${e.whatsapp ? `<a href="tel:${e.whatsapp}" style="padding:6px 10px; background:#10b981; color:#fff; border-radius:6px; text-decoration:none; font-size:12px;">📞</a>` : ""}
          ${mapLink ? `<a href="${mapLink}" target="_blank" style="padding:6px 10px; background:#3b82f6; color:#fff; border-radius:6px; text-decoration:none; font-size:12px;">🗺️</a>` : ""}
          ${e.voiceBase64 ? `<button onclick="playAlertVoice('${d.id}')" style="width:auto; padding:6px 10px; background:#8b5cf6; border-radius:6px; font-size:12px;">🔊</button>` : ""}
          <button onclick="resolveEmergency('${d.id}')" style="width:auto; padding:6px 10px; background:#475569; border-radius:6px; font-size:12px;">✅</button>
        </div>
      </div>`;
    });
    logs.forEach(d => {
      const l = d.data();
      const dt = new Date(l.timestamp || l.autoClosedAt || Date.now()).toLocaleString();
      html += `<div style="background:#1e293b; border-left:4px solid #f59e0b; padding:10px; border-radius:6px; margin-bottom:8px;">
        <div style="font-weight:bold; color:#fbbf24; font-size:13px;">⚠️ ${l.event || "Security Alert"}</div>
        <div style="font-size:12px; color:#94a3b8;">${l.workerName || ""} ${l.whatsapp ? "("+l.whatsapp+")" : ""} | ${dt}</div>
        <button onclick="markSecurityLogRead('${d.id}')" style="width:auto; margin-top:6px; padding:5px 10px; background:#10b981; border-radius:6px; font-size:12px;">✔</button>
      </div>`;
    });
    box.innerHTML = html;
  } catch(e) { box.innerHTML = `<p style="color:#ef4444;">Error: ${e.message}</p>`; }
}

async function markNotificationRead(docId) {
  await firebase.firestore().collection("notifications").doc(docId).update({ read: true, readAt: Date.now() });
  await renderAlertsModalContent();
  await loadSecurityAlerts();
}

// ============ MARKET VISIT MAP & ADHOC LOCATION ============
let marketWorkerMap = null, marketWorkerMarker = null, marketShopMarkers = [];
let adhocMap = null, adhocMarker = null;

function initMarketWorkerMap() {
  const el = document.getElementById("marketWorkerMap");
  if(!el || typeof L === "undefined") return;
  if(marketWorkerMap) { setTimeout(() => marketWorkerMap.invalidateSize(), 150); return; }
  marketWorkerMap = L.map("marketWorkerMap").setView([20.5937,78.9629], 5);
  const roadmap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution:'© OpenStreetMap' });
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution:'© Esri' });
  roadmap.addTo(marketWorkerMap);
  L.control.layers({ "Roadmap": roadmap, "Satellite": satellite }).addTo(marketWorkerMap);
  updateMarketWorkerMap();
}

function updateMarketWorkerMap() {
  if(!marketWorkerMap) initMarketWorkerMap();
  if(!marketWorkerMap) return;

  if(marketCurrentLoc) {
    if(!marketWorkerMarker) {
      marketWorkerMarker = L.circleMarker([marketCurrentLoc.lat, marketCurrentLoc.lng], {
        radius: 8, color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.9
      }).addTo(marketWorkerMap).bindPopup("You are here");
      marketWorkerMap.setView([marketCurrentLoc.lat, marketCurrentLoc.lng], 15);
    } else {
      marketWorkerMarker.setLatLng([marketCurrentLoc.lat, marketCurrentLoc.lng]);
    }
  }

  marketShopMarkers.forEach(m => marketWorkerMap.removeLayer(m));
  marketShopMarkers = [];
  const visits = marketVisitsCache || [];
  const plan = marketPlanCache;

  const addShopMarker = (lat, lng, name, visited, color) => {
    if(!lat || !lng) return;
    const m = L.circleMarker([lat, lng], { radius: 7, color, fillColor: color, fillOpacity: 0.85 })
      .addTo(marketWorkerMap)
      .bindPopup(`🏪 ${name} ${visited ? "✅" : "⏳"}`);
    marketShopMarkers.push(m);
  };

  let nearestDist = null, nearestName = "";
  const planPartyIds = new Set();

  if(plan && Array.isArray(plan.parties)) {
    plan.parties.forEach(pp => {
      planPartyIds.add(pp.partyId);
      const party = marketPartiesCache[pp.partyId];
      if(party && party.lat && party.lng) {
        const v = visits.find(x => x.partyId === pp.partyId);
        addShopMarker(party.lat, party.lng, party.partyName || pp.partyName, !!v, v ? '#10b981' : '#f59e0b');
        if(!v && marketCurrentLoc) {
          const d = distanceInMeters(marketCurrentLoc.lat, marketCurrentLoc.lng, party.lat, party.lng);
          if(nearestDist === null || d < nearestDist) { nearestDist = d; nearestName = party.partyName || pp.partyName; }
        }
      }
    });
  }
  visits.forEach(v => {
    if(v.adHoc && !planPartyIds.has(v.partyId)) addShopMarker(v.lat, v.lng, v.partyName, true, '#10b981');
  });

  const distEl = document.getElementById("marketWorkerDistText");
  if(distEl) {
    if(nearestDist !== null) distEl.textContent = `📍 Nearest pending shop: ${nearestName} (${nearestDist.toFixed(0)}m)`;
    else distEl.textContent = marketCurrentLoc ? "📍 Location updated" : "📍 Getting location...";
  }
}

function initAdhocMap() {
  const el = document.getElementById("adhocMap");
  if(!el || typeof L === "undefined") return;
  if(!adhocMap) {
    adhocMap = L.map("adhocMap").setView([20.5937,78.9629], 5);
    const roadmap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png');
    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}');
    roadmap.addTo(adhocMap);
    L.control.layers({ "Roadmap": roadmap, "Satellite": satellite }).addTo(adhocMap);
  }
  setTimeout(() => adhocMap.invalidateSize(), 200);
}

function setAdhocLocation(lat, lng) {
  adhocLatLng = { lat, lng };
  const txt = document.getElementById("adhocLatLngText");
  if(txt) txt.textContent = `Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`;
  initAdhocMap();
  if(adhocMap) {
    adhocMap.setView([lat, lng], 17);
    if(!adhocMarker) adhocMarker = L.marker([lat, lng], { draggable: false }).addTo(adhocMap).bindPopup("Shop Location");
    else adhocMarker.setLatLng([lat, lng]);
    setTimeout(() => adhocMap.invalidateSize(), 200);
  }
  reverseGeocodeAdhoc(lat, lng);
}

// ============ F3 FIX: ADHOC ADDRESS AUTO-FILL ============
let adhocLastAutofill = "";

async function reverseGeocodeAdhoc(lat, lng) {
  const addrEl = document.getElementById("adhocAddress");
  if(!addrEl) return;
  // ✅ ওয়ার্কার নিজে টাইপ করেছে কিন্তু autofill মান নয় → overwrite করব না
  if(addrEl.value.trim() && addrEl.value !== adhocLastAutofill) return;

  const oldPH = addrEl.placeholder;
  addrEl.placeholder = "📍 ঠিকানা খোঁজা হচ্ছে...";

  let address = "";

  // Try 1: Nominatim (OpenStreetMap)
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=bn,en`);
    if(r.ok) {
      const d = await r.json();
      if(d && d.display_name) address = d.display_name;
    }
  } catch(e) { console.log("nominatim err:", e); }

  // Try 2: BigDataCloud (fallback, free, no key)
  if(!address) {
    try {
      const r2 = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
      if(r2.ok) {
        const d = await r2.json();
        const parts = [d.locality, d.city, d.principalSubdivision, d.postcode, d.countryName].filter(Boolean);
        if(parts.length) address = parts.join(", ");
      }
    } catch(e) { console.log("bdc err:", e); }
  }

  // Try 3: BigDataCloud Bengali
  if(!address) {
    try {
      const r3 = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=bn`);
      if(r3.ok) {
        const d = await r3.json();
        const parts = [d.locality, d.city, d.principalSubdivision, d.countryName].filter(Boolean);
        if(parts.length) address = parts.join(", ");
      }
    } catch(e) { console.log("bdc bn err:", e); }
  }

  addrEl.placeholder = oldPH;

  if(address) {
    addrEl.value = address;
    adhocLastAutofill = address;
    addrEl.style.borderColor = "#10b981";
    setTimeout(() => { addrEl.style.borderColor = ""; }, 2000);
  } else {
    addrEl.placeholder = "⚠️ ঠিকানা পাওয়া যায়নি — নিজে লিখুন";
    setTimeout(() => { addrEl.placeholder = oldPH; }, 5000);
  }
}

function useMyLocationForAdhoc() {
  if(!navigator.geolocation) return alert("GPS not supported");
  const txt = document.getElementById("adhocLatLngText");
  if(txt) txt.textContent = "📍 Fetching location...";
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    marketCurrentLoc = { lat, lng, accuracy: pos.coords.accuracy };
    setAdhocLocation(lat, lng);
    updateMarketWorkerMap();
  }, err => {
    if(txt) txt.textContent = "❌ Location error: " + err.message;
    if(marketCurrentLoc) setAdhocLocation(marketCurrentLoc.lat, marketCurrentLoc.lng);
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 });
}

// ============ F4: ROUTE DISTANCE & FUEL ============
async function calculateRouteDistance(points) {
  if(!points || points.length < 2) return { km: 0, method: "none" };
  
  let totalKm = 0, osrmOk = 0, haversineFallback = 0;
  const CHUNK = 20;
  
  for(let i = 0; i < points.length - 1; i += CHUNK) {
    const chunk = points.slice(i, Math.min(i + CHUNK + 1, points.length));
    if(chunk.length < 2) continue;
    try {
      if(i > 0) await new Promise(r => setTimeout(r, 300));
      const coords = chunk.map(p => `${p.lng},${p.lat}`).join(";");
      const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`;
      const res = await fetch(url);
      if(!res.ok) throw new Error("OSRM " + res.status);
      const data = await res.json();
      if(data.code === "Ok" && data.routes && data.routes[0]) {
        totalKm += data.routes[0].distance / 1000;
        osrmOk++;
        continue;
      }
    } catch(e) { console.log("OSRM chunk err", e); }
    for(let j = 0; j < chunk.length - 1; j++) {
      totalKm += distanceInMeters(chunk[j].lat, chunk[j].lng, chunk[j+1].lat, chunk[j+1].lng) / 1000 * 1.3;
    }
    haversineFallback++;
  }
  
  const method = (osrmOk > 0 && haversineFallback === 0) ? "osrm"
               : (haversineFallback > 0 && osrmOk === 0) ? "haversine" : "mixed";
  return { km: Number(totalKm.toFixed(2)), method };
}

async function getWorkerFuelRate() {
  const workerRate = parseFloat(currentWorkerData && currentWorkerData.fuelRatePerKm) || 0;
  if(workerRate > 0) return workerRate;
  try {
    const tDoc = await firebase.firestore().collection("tenants").doc(TID()).get();
    if(tDoc.exists) {
      const tRate = parseFloat(tDoc.data().fuelRatePerKm) || 0;
      if(tRate > 0) return tRate;
      const plan = tDoc.data().plan || "trial";
      const plansDoc = await firebase.firestore().collection("settings").doc("plans").get();
      const plans = (plansDoc.exists && plansDoc.data().plans) ? plansDoc.data().plans : DEFAULT_PLANS;
      const planData = plans[plan] || DEFAULT_PLANS[plan] || {};
      const planRate = parseFloat(planData.fuelRatePerKm) || 0;
      if(planRate > 0) return planRate;
    }
  } catch(e) {}
  return 6;
}

// ============ PHASE F5: LIVE FIELD DASHBOARD ============
let fieldLiveMap = null;
let fieldLiveMarkers = [];
let fieldLiveUnsub = null;
let fieldLiveWorkersCache = {};
let fieldLiveAttCache = {};
let fieldLiveLocCache = {};
let fieldLiveVisitsCache = {};
let fieldLiveRouteModalMap = null;

function initFieldLiveMap() {
  const el = document.getElementById("fieldLiveMap");
  if(!el || typeof L === "undefined") return;
  if(fieldLiveMap) { setTimeout(() => fieldLiveMap.invalidateSize(), 150); return; }
  fieldLiveMap = L.map("fieldLiveMap").setView([20.5937,78.9629], 5);
  const roadmap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution:'© OpenStreetMap' });
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution:'© Esri' });
  roadmap.addTo(fieldLiveMap);
  L.control.layers({ "Roadmap": roadmap, "Satellite": satellite }).addTo(fieldLiveMap);
}

async function loadFieldLiveTab() {
   const dateInput = document.getElementById("fieldReportDate");
  if(dateInput && !dateInput.value) dateInput.value = new Date().toISOString().slice(0,10);
  
  try {
    const today = new Date().toISOString().slice(0,10);
    const [wSnap, aSnap, vSnap] = await Promise.all([
      firebase.firestore().collection("workers").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("attendance").where("tenantId","==",TID()).where("date","==",today).get(),
      firebase.firestore().collection("visit_logs").where("tenantId","==",TID()).where("date","==",today).get()
    ]);

    fieldLiveWorkersCache = {};
    wSnap.docs.forEach(d => {
      const x = d.data();
      if(x.workerMode !== "market_visit" || x.deleted === true) return;
      fieldLiveWorkersCache[d.id] = { id: d.id, ...x };
    });

    fieldLiveAttCache = {};
    aSnap.docs.forEach(d => {
      const x = d.data();
      if(x.workerMode === "market_visit") fieldLiveAttCache[x.workerId] = { id: d.id, ...x };
    });

    fieldLiveVisitsCache = {};
    vSnap.docs.forEach(d => {
      const x = d.data();
      if(!fieldLiveVisitsCache[x.workerId]) fieldLiveVisitsCache[x.workerId] = { visits: 0, orders: 0, payments: 0 };
      fieldLiveVisitsCache[x.workerId].visits++;
      fieldLiveVisitsCache[x.workerId].orders += x.orderAmount || 0;
      fieldLiveVisitsCache[x.workerId].payments += x.paymentAmount || 0;
    });

    initFieldLiveMap();

    if(fieldLiveUnsub) fieldLiveUnsub();
    fieldLiveUnsub = firebase.firestore().collection("live_locations")
      .where("tenantId","==",TID())
      .onSnapshot(snap => {
        fieldLiveLocCache = {};
        snap.docs.forEach(d => { fieldLiveLocCache[d.id] = d.data(); });
        renderFieldLiveAll();
      });

    renderFieldLiveAll();
  } catch(e) {
    console.log("loadFieldLiveTab err", e);
    const cardsEl = document.getElementById("fieldLiveCards");
    if(cardsEl) cardsEl.innerHTML = `<p style="color:#ef4444;">${t("msg.error")}: ${e.message}</p>`;
  }
}

function renderFieldLiveAll() {
  if(!fieldLiveMap) initFieldLiveMap();
  fieldLiveMarkers.forEach(m => fieldLiveMap.removeLayer(m));
  fieldLiveMarkers = [];

  const cardsEl = document.getElementById("fieldLiveCards");
  const workerIds = Object.keys(fieldLiveWorkersCache);
  if(workerIds.length === 0) {
    if(cardsEl) cardsEl.innerHTML = `<p style="color:#94a3b8;">${t("admin.field_live_empty")}</p>`;
    return;
  }

  const now = Date.now();
  const bounds = [];
  let cardsHtml = "";

  workerIds.forEach(wId => {
    const w = fieldLiveWorkersCache[wId];
    const loc = fieldLiveLocCache[wId];
    const att = fieldLiveAttCache[wId];
    const live = fieldLiveVisitsCache[wId] || { visits: 0, orders: 0, payments: 0 };

    let statusColor = "#94a3b8", statusLabel = t("admin.field_live_offline");
    if(loc && loc.isOnline !== false) {
      const age = now - (loc.updatedAt || 0);
      if(age < 2 * 60 * 1000) { statusColor = "#10b981"; statusLabel = t("admin.field_live_online"); }
      else if(age < 15 * 60 * 1000) { statusColor = "#f59e0b"; statusLabel = t("admin.field_live_stale"); }
    }

    let batteryHtml = "";
    if(loc && loc.battery !== null && loc.battery !== undefined) {
      const b = loc.battery;
      const icon = b >= 50 ? "🟢" : b >= 20 ? "🟡" : "🔴";
      batteryHtml = `${icon} ${b}%`;
    }

    let lastUpdate = "—";
    if(loc && loc.updatedAt) {
      const diffMin = Math.floor((now - loc.updatedAt) / 60000);
      lastUpdate = diffMin < 1 ? t("msg.just_now") : (diffMin + t("msg.min_ago"));
    }

    const distKm = att ? (att.totalDistanceKm || 0) : 0;
    const fuelCost = att ? (att.fuelCost || 0) : 0;
    const running = att && att.startTime && !att.endTime;

    if(loc && loc.lat && loc.lng) {
      bounds.push([loc.lat, loc.lng]);
      const marker = L.circleMarker([loc.lat, loc.lng], {
        radius: 9, color: statusColor, fillColor: statusColor, fillOpacity: 0.85, weight: 2
      }).addTo(fieldLiveMap);
      marker.bindPopup(`<div style="min-width:170px;"><b>${w.name}</b><br><span style="font-size:12px;color:#666;">${w.whatsapp||""}</span><br><span style="color:${statusColor};font-size:12px;">${statusLabel}</span>${batteryHtml?`<br>🔋 ${batteryHtml}`:""}<br><span style="font-size:11px;color:#666;">${lastUpdate}</span></div>`);
      fieldLiveMarkers.push(marker);
    }

    cardsHtml += `<div style="background:#0f172a; padding:10px; border-radius:8px; margin-bottom:8px; border-left:4px solid ${statusColor};">
      <div style="display:flex; justify-content:space-between; align-items:start; margin-bottom:4px;">
        <div>
          <b style="color:#e2e8f0;">${w.name}</b> <span style="color:${statusColor};font-size:11px;font-weight:bold;">${statusLabel}</span><br>
          <span style="font-size:11px;color:#94a3b8;">📱 ${w.whatsapp||"—"}${batteryHtml?" | 🔋 "+batteryHtml:""}</span>
        </div>
        <span style="font-size:11px;color:#94a3b8;text-align:right;">${lastUpdate}</span>
      </div>
      ${running ? `<div style="font-size:11px;color:#10b981;margin-bottom:4px;">▶ ${t("market.day_running")}</div>` : ""}
      <div style="font-size:11px;color:#cbd5e1;margin-bottom:6px;">
        ${t("admin.field_live_visits")}: <b>${live.visits}</b> | ${t("admin.field_live_distance")}: <b>${distKm.toFixed(1)}km</b> | ${t("admin.field_live_fuel")}: <b>₹${fuelCost.toFixed(0)}</b>
      </div>
      <div style="display:flex; gap:6px;">
        <button onclick="openWorkerRouteModal('${wId}')" style="flex:1; width:auto; padding:6px 8px; background:#3b82f6; font-size:12px;">🗺️ ${t("admin.field_live_route")}</button>
        ${w.whatsapp ? `<a href="tel:${w.whatsapp}" style="flex:1; padding:6px 8px; background:#10b981; color:#fff; text-align:center; text-decoration:none; font-size:12px; border-radius:6px;">📞 ${t("admin.field_live_call")}</a>` : ""}
      </div>
    </div>`;
  });

  if(cardsEl) cardsEl.innerHTML = cardsHtml;
  if(bounds.length > 0) fieldLiveMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
}

function centerAllFieldWorkers() {
  if(!fieldLiveMap) return;
  const bounds = [];
  Object.keys(fieldLiveWorkersCache).forEach(wId => {
    const loc = fieldLiveLocCache[wId];
    if(loc && loc.lat && loc.lng) bounds.push([loc.lat, loc.lng]);
  });
  if(bounds.length > 0) fieldLiveMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
  else fieldLiveMap.setView([20.5937,78.9629], 5);
}

async function refreshFieldLive() {
  try { await loadFieldLiveTab(); } catch(e) { console.log(e); }
}

async function openWorkerRouteModal(workerId) {
  const w = fieldLiveWorkersCache[workerId];
  if(!w) return;
  document.getElementById("routeModalTitle").textContent = "🗺️ " + w.name;
  document.getElementById("workerRouteStats").innerHTML = t("msg.loading");
  document.getElementById("workerRouteModal").style.display = "flex";

  if(fieldLiveRouteModalMap) { fieldLiveRouteModalMap.remove(); fieldLiveRouteModalMap = null; }
  document.getElementById("workerRouteMap").innerHTML = "";
  fieldLiveRouteModalMap = L.map("workerRouteMap").setView([20.5937,78.9629], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(fieldLiveRouteModalMap);
  setTimeout(() => { if(fieldLiveRouteModalMap) fieldLiveRouteModalMap.invalidateSize(); }, 200);

  try {
    const today = new Date().toISOString().slice(0,10);
    const [attSnap, visitSnap] = await Promise.all([
      firebase.firestore().collection("attendance").where("workerId","==",workerId).where("date","==",today).get(),
      firebase.firestore().collection("visit_logs").where("workerId","==",workerId).where("date","==",today).get()
    ]);

    let att = null;
    attSnap.docs.forEach(d => { if(d.data().workerMode === "market_visit") att = d.data(); });

    const bounds = [];

    if(att && att.routePoints && att.routePoints.length > 1) {
      const latlngs = att.routePoints.map(p => [p.lat, p.lng]);
      L.polyline(latlngs, { color: '#3b82f6', weight: 4, opacity: 0.85 }).addTo(fieldLiveRouteModalMap);
      latlngs.forEach(ll => bounds.push(ll));
      const first = att.routePoints[0], last = att.routePoints[att.routePoints.length-1];
      L.circleMarker([first.lat, first.lng], { radius: 7, color: '#10b981', fillColor: '#10b981', fillOpacity: 0.9 }).addTo(fieldLiveRouteModalMap).bindPopup("Start");
      L.circleMarker([last.lat, last.lng], { radius: 7, color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.9 }).addTo(fieldLiveRouteModalMap).bindPopup("End");
    }

    const visits = visitSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    visits.forEach(v => {
      if(v.lat && v.lng) {
        const color = v.reportType === 'order_placed' ? '#10b981' : v.reportType === 'payment_done' ? '#8b5cf6' : '#f59e0b';
        L.circleMarker([v.lat, v.lng], { radius: 8, color, fillColor: color, fillOpacity: 0.9 })
          .addTo(fieldLiveRouteModalMap)
          .bindPopup(`🏪 <b>${v.partyName}</b><br>${v.reportType||""}${v.orderAmount?" | ₹"+v.orderAmount:""}${v.paymentAmount?" | ₹"+v.paymentAmount:""}`);
        bounds.push([v.lat, v.lng]);
      }
    });

    if(bounds.length > 0) fieldLiveRouteModalMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });

    const live = fieldLiveVisitsCache[workerId] || { visits: visits.length, orders: 0, payments: 0 };
    const totalOrders = att ? (att.totalOrders || live.orders) : live.orders;
    const totalPayments = att ? (att.totalPayments || live.payments) : live.payments;

    let statsHtml = `<div style="background:#0f172a; padding:10px; border-radius:8px; margin-top:10px;">
      <div style="font-size:13px; margin-bottom:6px;">📍 <b>${t("admin.field_live_distance")}:</b> ${(att && att.totalDistanceKm ? att.totalDistanceKm : 0).toFixed(2)} km</div>
      <div style="font-size:13px; margin-bottom:6px;">⛽ <b>${t("admin.field_live_fuel")}:</b> ₹${(att && att.fuelCost ? att.fuelCost : 0).toFixed(2)}</div>
      <div style="font-size:13px; margin-bottom:6px;">🏪 <b>${t("admin.field_live_visits")}:</b> ${visits.length}</div>
      <div style="font-size:13px; margin-bottom:6px;">📦 <b>Orders:</b> ₹${totalOrders}</div>
      <div style="font-size:13px;">💰 <b>Payments:</b> ₹${totalPayments}</div>
    </div>`;
    document.getElementById("workerRouteStats").innerHTML = statsHtml;
  } catch(e) {
    document.getElementById("workerRouteStats").innerHTML = `<p style="color:#ef4444;">${t("msg.error")}: ${e.message}</p>`;
  }
}

function closeWorkerRouteModal() {
  document.getElementById("workerRouteModal").style.display = "none";
  if(fieldLiveRouteModalMap) { fieldLiveRouteModalMap.remove(); fieldLiveRouteModalMap = null; }
}

function stopFieldLiveListeners() {
  if(fieldLiveUnsub) { fieldLiveUnsub(); fieldLiveUnsub = null; }
}

// ============ F3+: VISIT SILENT RECORDING & MINIMIZE ============
let visitRecorder = null;
let visitChunks = [];
let visitMinTimer = null;
let visitRecTimer = null;

async function requestMicPermission() {
  try {
    if(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
      return true;
    }
  } catch(e) { console.log("Mic permission:", e); }
  return false;
}

async function startVisitRecording() {
  try {
    if(visitRecorder && visitRecorder.state === "recording") return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    visitChunks = [];
    visitRecorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
    visitRecorder.ondataavailable = e => { if(e.data.size > 0) visitChunks.push(e.data); };
    visitRecorder.onstop = () => {
      if(visitRecorder && visitRecorder.stream) visitRecorder.stream.getTracks().forEach(t => t.stop());
    };
    visitRecorder.start();
    console.log("🔴 Visit recording started");
    if(visitRecTimer) clearTimeout(visitRecTimer);
    visitRecTimer = setTimeout(() => {
      if(visitRecorder && visitRecorder.state === "recording") {
        visitRecorder.stop();
        console.log("⏱️ Recording auto-stopped (2 min cap)");
      }
    }, 2 * 60 * 1000);
  } catch(e) { console.log("Visit recording err:", e); }
}

function stopVisitRecording() {
  return new Promise(resolve => {
    if(!visitRecorder || visitRecorder.state !== "recording") { resolve(); return; }
    const onEnd = () => { resolve(); };
    visitRecorder.addEventListener("stop", onEnd, { once: true });
    visitRecorder.stop();
    if(visitRecTimer) { clearTimeout(visitRecTimer); visitRecTimer = null; }
  });
}

async function getVisitRecordingBase64() {
  if(!visitChunks || visitChunks.length === 0) return "";
  const blob = new Blob(visitChunks, { type: "audio/webm" });
  visitChunks = [];
  if(blob.size === 0) return "";
  return await new Promise(res => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result.split(',')[1]);
    reader.onerror = () => res("");
    reader.readAsDataURL(blob);
  });
}

function minimizeVisitModal() {
  if(visitMinTimer) { clearTimeout(visitMinTimer); visitMinTimer = null; }
  const modal = document.getElementById("visitModal");
  if(!modal || modal.style.display === "none") return;
  modal.style.display = "none";
  const bar = document.getElementById("visitMinimizedBar");
  if(bar) {
    bar.style.display = "flex";
    const nameEl = document.getElementById("visitMinShopName");
    if(nameEl && activeVisit) nameEl.textContent = activeVisit.partyName;
  }
}

function reopenVisitModal() {
  const bar = document.getElementById("visitMinimizedBar");
  if(bar) bar.style.display = "none";
  const modal = document.getElementById("visitModal");
  if(modal) modal.style.display = "flex";
   if(visitMinTimer) { clearTimeout(visitMinTimer); visitMinTimer = null; }
}

let notifVoiceCache = {};
async function playNotifVoice(docId) {
  try {
    if(!notifVoiceCache[docId]) {
      const d = await firebase.firestore().collection("notifications").doc(docId).get();
      notifVoiceCache[docId] = d.data().voiceBase64 || "";
    }
    if(notifVoiceCache[docId]) {
      new Audio("data:audio/webm;base64," + notifVoiceCache[docId]).play();
    } else {
      alert("কোনো রেকর্ডিং নেই");
    }
  } catch(e) { console.log("play voice err", e); }
}

async function verifyFieldLedger(docId) {
  if(!hasPerm('canLedgerWrite')) return alert(t("msg.perm_denied"));
  await firebase.firestore().collection("ledger").doc(docId).update({
    status: "verified", verifiedAt: Date.now(), verifiedBy: firebase.auth().currentUser?.uid || ""
  });
  await logAudit("field_ledger_verified", docId, "");
  alert(t("ledger.verified_msg"));
  loadLedger();
}

// ============ F6: DAILY FIELD REPORT (PRINT/PDF) ============
async function generateDailyFieldReport() {
  const dateStr = document.getElementById("fieldReportDate")?.value || new Date().toISOString().slice(0,10);
  const tenantName = localStorage.getItem("tenantName") || "Tenant";

  try {
    const [wSnap, attSnap, visitSnap] = await Promise.all([
      firebase.firestore().collection("workers").where("tenantId","==",TID()).get(),
      firebase.firestore().collection("attendance").where("tenantId","==",TID()).where("date","==",dateStr).get(),
      firebase.firestore().collection("visit_logs").where("tenantId","==",TID()).where("date","==",dateStr).get()
    ]);

    const workers = wSnap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(w => w.workerMode === "market_visit" && w.deleted !== true);
    const attByWorker = {};
    attSnap.docs.forEach(d => { const a = d.data(); if(a.workerMode === "market_visit") attByWorker[a.workerId] = a; });
    const visitsByWorker = {};
    visitSnap.docs.forEach(d => {
      const v = d.data();
      if(!visitsByWorker[v.workerId]) visitsByWorker[v.workerId] = [];
      visitsByWorker[v.workerId].push(v);
    });

    if(workers.length === 0) return alert(t("admin.field_report_no_data"));

    let totalVisits = 0, totalDist = 0, totalFuel = 0, totalOrders = 0, totalCollections = 0;
    const workerRows = [];

    workers.forEach(w => {
      const att = attByWorker[w.id] || {};
      const visits = (visitsByWorker[w.id] || []).sort((a,b) => (a.signInTime||0)-(b.signInTime||0));
      const orders = visits.reduce((s,v) => s + (v.orderAmount || 0), 0);
      const collections = visits.reduce((s,v) => s + (v.paymentAmount || 0), 0);
      const dist = att.totalDistanceKm || 0;
      const fuel = att.fuelCost || 0;

      totalVisits += visits.length;
      totalDist += dist;
      totalFuel += fuel;
      totalOrders += orders;
      totalCollections += collections;

      workerRows.push({ w, att, visits, orders, collections, dist, fuel });
    });

    const fmtTime = ts => ts ? new Date(ts).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : "—";
    const repLabels = {
      owner_absent: "মালিক অনুপস্থিত",
      shop_closed: "দোকান বন্ধ",
      order_placed: "অর্ডার দিয়েছে",
      payment_done: "পেমেন্ট করেছে",
      meeting_done: "মিটিং হয়েছে",
      other: "অন্যান্য"
    };

    let workersHtml = "";
    workerRows.forEach(({ w, att, visits, orders, collections, dist, fuel }) => {
      const startT = fmtTime(att.startTime);
      const endT = fmtTime(att.endTime);
      const dur = att.durationMin ? Math.floor(att.durationMin/60) + "h " + (att.durationMin%60) + "m" : "—";
      const status = (att.status || "—").toUpperCase();

      let visitsHtml = "";
      if(visits.length === 0) {
        visitsHtml = `<tr><td colspan="6" style="text-align:center; color:#888;">কোনো ভিজিট নেই</td></tr>`;
      } else {
        visits.forEach((v, i) => {
          const photosHtml = (v.photos || []).map(u => `<img src="${u}" style="width:46px;height:46px;object-fit:cover;border-radius:4px;margin:2px;border:1px solid #ccc;">`).join("");
          visitsHtml += `<tr>
            <td>${i+1}</td>
            <td>${fmtTime(v.signInTime)} - ${fmtTime(v.signOutTime)}</td>
            <td><b>${v.partyName||"—"}</b>${v.adHoc ? " <span style='font-size:10px;color:#888;'>(Ad-hoc)</span>" : ""}<br><span style="font-size:10px;color:#666;">${v.ownerName||""} ${v.phone||""}</span></td>
            <td>${repLabels[v.reportType] || v.reportType || "—"}${v.note ? "<br><span style='font-size:10px;color:#555;'>📝 "+v.note+"</span>" : ""}</td>
            <td style="text-align:right;">${v.orderAmount ? "₹"+v.orderAmount : "—"}</td>
            <td>${photosHtml || "—"}</td>
          </tr>`;
        });
      }

      workersHtml += `
        <div class="worker-block">
          <div class="worker-head">
            <h3>👷 ${w.name} <span style="font-size:12px;color:#555;">(${w.whatsapp||""})</span></h3>
            <div class="worker-meta">
              ⏱ ${startT} – ${endT} (${dur}) &nbsp;|&nbsp; 📌 ${status} &nbsp;|&nbsp; 🚗 ${dist.toFixed(1)}km &nbsp;|&nbsp; ⛽ ₹${fuel.toFixed(0)}
            </div>
            <div class="worker-stats">
              🏪 ${visits.length} ভিজিট &nbsp;|&nbsp; 📦 Orders: ₹${orders} &nbsp;|&nbsp; 💰 Collections: ₹${collections}
            </div>
          </div>
          <table class="visits-table">
            <thead><tr><th>#</th><th>সময়</th><th>দোকান</th><th>রিপোর্ট</th><th>অর্ডার</th><th>ছবি</th></tr></thead>
            <tbody>${visitsHtml}</tbody>
          </table>
        </div>`;
    });

    const printHtml = `
      <html><head><title>${t("admin.field_report_title")} - ${dateStr}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 15px; color: #000; background: #fff; }
        .head { text-align: center; border-bottom: 3px double #333; padding-bottom: 10px; margin-bottom: 12px; }
        .head h1 { margin: 0; font-size: 20px; }
        .head p { margin: 4px 0 0 0; font-size: 13px; color: #444; }
        .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
        .sum-box { background: #f4f4f4; padding: 8px; border-radius: 6px; text-align: center; border: 1px solid #ddd; }
        .sum-box div { font-size: 11px; color: #555; }
        .sum-box b { font-size: 16px; color: #111; }
        .worker-block { margin-bottom: 14px; border: 1px solid #ccc; border-radius: 8px; padding: 10px; page-break-inside: avoid; }
        .worker-head h3 { margin: 0 0 4px 0; font-size: 15px; }
        .worker-meta, .worker-stats { font-size: 12px; color: #333; margin-bottom: 3px; }
        .visits-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 6px; }
        .visits-table th, .visits-table td { border: 1px solid #bbb; padding: 4px 5px; vertical-align: top; }
        .visits-table th { background: #eaeaea; text-align: left; }
        .foot { text-align: center; font-size: 11px; color: #666; margin-top: 14px; }
        @media print { body { padding: 8px; } }
      </style></head><body>
      <div class="head">
        <h1>${t("admin.field_report_title")}</h1>
        <p><b>${tenantName}</b> &nbsp;|&nbsp; 📅 ${dateStr}</p>
      </div>
      <div class="summary">
        <div class="sum-box"><div>${t("admin.field_report_workers")}</div><b>${workers.length}</b></div>
        <div class="sum-box"><div>${t("admin.field_report_total_visits")}</div><b>${totalVisits}</b></div>
        <div class="sum-box"><div>${t("admin.field_report_total_dist")}</div><b>${totalDist.toFixed(1)} km</b></div>
        <div class="sum-box"><div>${t("admin.field_report_total_fuel")}</div><b>₹${totalFuel.toFixed(0)}</b></div>
        <div class="sum-box"><div>${t("admin.field_report_total_orders")}</div><b>₹${totalOrders}</b></div>
        <div class="sum-box"><div>${t("admin.field_report_total_collections")}</div><b>₹${totalCollections}</b></div>
      </div>
      ${workersHtml}
      <div class="foot">Generated: ${new Date().toLocaleString()}</div>
      </body></html>`;

    const w = window.open("", "_blank");
    w.document.write(printHtml);
    w.document.close();
    w.onload = () => setTimeout(() => w.print(), 400);
  } catch(e) {
    console.error("daily report err", e);
    alert(t("msg.error") + ": " + e.message);
  }
}

// ============ HIDE SALARY (Tap-to-Reveal, 5s auto-hide) ============
let _rateHideTimer = null;

function hideRateNow() {
  const el = document.getElementById("workerRate");
  if (el) el.textContent = "●●●●●";
  if (_rateHideTimer) {
    clearTimeout(_rateHideTimer);
    _rateHideTimer = null;
  }
}

function toggleRateVisibility(e) {
  if (e) e.stopPropagation();
  const el = document.getElementById("workerRate");
  if (!el) return;

  const isHidden = el.textContent.trim() === "●●●●●";
  if (isHidden) {
    el.textContent = el.dataset.real || "—";
    if (_rateHideTimer) clearTimeout(_rateHideTimer);
    _rateHideTimer = setTimeout(() => {
      el.textContent = "●●●●●";
      _rateHideTimer = null;
    }, 5000); // ✅ ৫ সেকেন্ড পর অটো হাইড
  } else {
    hideRateNow();
  }
}

// ✅其他地方 টাচ/ক্লিক করলে সাথে সাথে হাইড
document.addEventListener("click", function (e) {
  if (e.target && e.target.closest && e.target.closest("span[onclick*='toggleRateVisibility']")) return;
  hideRateNow();
});

let _isForceLoggingOut = false;

function forceWorkerLogout(reason) {
  if(_isForceLoggingOut) return; // ✅ বারবার alert আটকাও
  _isForceLoggingOut = true;

  if(typeof workerSessionWatcherUnsub !== "undefined" && workerSessionWatcherUnsub) {
    try { workerSessionWatcherUnsub(); } catch(e) {}
    workerSessionWatcherUnsub = null;
  }
  if(window._workerHeartbeat) {
    clearInterval(window._workerHeartbeat);
    window._workerHeartbeat = null;
  }

  setTimeout(() => {
    alert("🚨 " + reason + "\n\nএই ডিভাইস লগআউট হচ্ছে।");
    localStorage.removeItem("workerId");
    localStorage.removeItem("deviceLock");
    location.href = "index.html";
  }, 200);
}

function startWorkerSessionWatcher(workerId, myDevice) {
  if(workerSessionWatcherUnsub) {
    try { workerSessionWatcherUnsub(); } catch(e) {}
  }
  const localPinVer = String(localStorage.getItem("pinVersion") || "1");

  // ✅ স্তর ১: রিয়েল-টাইম onSnapshot
  workerSessionWatcherUnsub = firebase.firestore()
    .collection("workers").doc(workerId)
    .onSnapshot(docSnap => {
      if(!docSnap.exists) return forceWorkerLogout("ডেটা মুছে ফেলা হয়েছে।");
      const d = docSnap.data();
      if(d.deleted === true) return forceWorkerLogout("আপনার অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।");
      if(d.activeDeviceId && d.activeDeviceId !== myDevice) return forceWorkerLogout("অন্য ডিভাইসে লগইন হয়েছে।");
      if(String(d.pinVersion || 1) !== localPinVer) return forceWorkerLogout("PIN পরিবর্তন হয়েছে — পুনরায় লগইন করুন।");
    });

  // ✅ স্তর ২: অ্যাপে ফিরলেই তাৎক্ষণিক যাচাই
  const recheck = () => verifyWorkerSessionNow(workerId, myDevice, localPinVer);
  document.addEventListener("visibilitychange", () => { if(!document.hidden) recheck(); });
  window.addEventListener("focus", recheck);
  window.addEventListener("pageshow", recheck);

  // ✅ স্তর ৩: ৩০ সেকেন্ড Heartbeat (ব্যাকগ্রাউন্ড ফলব্যাক)
  if(window._workerHeartbeat) clearInterval(window._workerHeartbeat);
  window._workerHeartbeat = setInterval(recheck, 30000);
}

// ✅ একবার ফেচ করে যাচাই (onSnapshot ব্যর্থ হলেও কাজ করবে)
async function verifyWorkerSessionNow(workerId, myDevice, localPinVer) {
  if(_isForceLoggingOut) return;
  try {
    const snap = await firebase.firestore().collection("workers").doc(workerId).get();
    if(!snap.exists) return forceWorkerLogout("ডেটা মুছে ফেলা হয়েছে।");
    const d = snap.data();
    if(d.deleted === true) return forceWorkerLogout("আপনার অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।");
    if(d.activeDeviceId && d.activeDeviceId !== myDevice) return forceWorkerLogout("অন্য ডিভাইসে লগইন হয়েছে।");
    if(String(d.pinVersion || 1) !== String(localPinVer)) return forceWorkerLogout("PIN পরিবর্তন হয়েছে — পুনরায় লগইন করুন।");
  } catch(e) { console.log("session recheck err:", e); }
}

// ============ LEAVE REQUESTS (WORKER) ============
//let workerLeaveUnsub = null;

//async function submitLeaveRequest() {
 // const workerId = localStorage.getItem("workerId");
 // if(!workerId) return;
 // const fromDate = document.getElementById("leaveFrom").value;
 // const toDate = document.getElementById("leaveTo").value;
 // const reason = document.getElementById("leaveReason").value.trim();

 // if(!fromDate || !toDate) return alert(t("leave.select_dates"));
//  if(toDate < fromDate) return alert(t("leave.invalid_range"));

 // try {
  //  await firebase.firestore().collection("leave_requests").add({
  //    tenantId: (currentWorkerData && currentWorkerData.tenantId) || TID() || "",
   //   workerId,
    //  workerName: (currentWorkerData && currentWorkerData.name) || "",
   //   whatsapp: (currentWorkerData && currentWorkerData.whatsapp) || "",
     // fromDate, toDate, reason,
     // status: "pending",
    //  createdAt: Date.now()
  //  });
  //  document.getElementById("leaveReason").value = "";
  //  alert(t("leave.sent"));
  //  loadWorkerLeaves(workerId);
  //} catch(e) { alert("Error: " + e.message); }
//}

function loadWorkerLeaves(workerId) {
  const box = document.getElementById("workerLeaveList");
  if(!box) return;
  if(workerLeaveUnsub) { try { workerLeaveUnsub(); } catch(e) {} }
  workerLeaveUnsub = firebase.firestore().collection("leave_requests")
    .where("workerId", "==", workerId)
    .onSnapshot(snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a,b) => (b.createdAt||0)-(a.createdAt||0));
      if(docs.length === 0) {
        box.innerHTML = `<p style="color:#94a3b8; font-size:12px;">${t("leave.no_requests")}</p>`;
        return;
      }
      box.innerHTML = docs.map(l => {
        const color = l.status === "approved" ? "#10b981" : l.status === "rejected" ? "#ef4444" : "#f59e0b";
        const label = l.status === "approved" ? t("leave.approved") : l.status === "rejected" ? t("leave.rejected") : t("leave.pending");
        return `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; border-left:4px solid ${color}; font-size:12px;">
          📅 <b>${l.fromDate}</b>${l.fromDate !== l.toDate ? " → <b>"+l.toDate+"</b>" : ""}
          <span style="float:right; color:${color}; font-weight:bold;">${label}</span>
          ${l.reason ? `<div style="color:#94a3b8; margin-top:3px;">📝 ${l.reason}</div>` : ""}
          ${l.adminNote ? `<div style="color:#fca5a5; margin-top:3px;">Admin: ${l.adminNote}</div>` : ""}
        </div>`;
      }).join("");
    });
}

// ============ LEAVE REQUESTS (WORKER) ============
let workerLeaveUnsub = null;

async function submitLeaveRequest() {
  const workerId = localStorage.getItem("workerId");
  if(!workerId) return;
  const fromDate = document.getElementById("leaveFrom").value;
  const toDate = document.getElementById("leaveTo").value;
  const reason = document.getElementById("leaveReason").value.trim();

  if(!fromDate || !toDate) return alert(t("leave.select_dates"));
  if(toDate < fromDate) return alert(t("leave.invalid_range"));

  try {
    await firebase.firestore().collection("leave_requests").add({
      tenantId: (currentWorkerData && currentWorkerData.tenantId) || TID() || "",
      workerId,
      workerName: (currentWorkerData && currentWorkerData.name) || "",
      whatsapp: (currentWorkerData && currentWorkerData.whatsapp) || "",
      fromDate, toDate, reason,
      status: "pending",
      createdAt: Date.now()
    });
    document.getElementById("leaveReason").value = "";
    alert(t("leave.sent"));
    loadWorkerLeaves(workerId);
  } catch(e) { alert("Error: " + e.message); }
}

function loadWorkerLeaves(workerId) {
  const box = document.getElementById("workerLeaveList");
  if(!box) return;
  if(workerLeaveUnsub) { try { workerLeaveUnsub(); } catch(e) {} }
  workerLeaveUnsub = firebase.firestore().collection("leave_requests")
    .where("workerId", "==", workerId)
    .onSnapshot(snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a,b) => (b.createdAt||0)-(a.createdAt||0));
      if(docs.length === 0) {
        box.innerHTML = `<p style="color:#94a3b8; font-size:12px;">${t("leave.no_requests")}</p>`;
        return;
      }
      box.innerHTML = docs.map(l => {
        const color = l.status === "approved" ? "#10b981" : l.status === "rejected" ? "#ef4444" : "#f59e0b";
        const label = l.status === "approved" ? t("leave.approved") : l.status === "rejected" ? t("leave.rejected") : t("leave.pending");
        return `<div style="background:#0f172a; padding:8px; border-radius:6px; margin-bottom:6px; border-left:4px solid ${color}; font-size:12px;">
          📅 <b>${l.fromDate}</b>${l.fromDate !== l.toDate ? " → <b>"+l.toDate+"</b>" : ""}
          <span style="float:right; color:${color}; font-weight:bold;">${label}</span>
          ${l.reason ? `<div style="color:#94a3b8; margin-top:3px;">📝 ${l.reason}</div>` : ""}
          ${l.adminNote ? `<div style="color:#fca5a5; margin-top:3px;">Admin: ${l.adminNote}</div>` : ""}
        </div>`;
      }).join("");
    });
}

// ============ ADMIN: LEAVE APPROVE / REJECT ============
async function approveLeaveRequest(reqId) {
  if(!hasPerm('canAttendance') && window._myRole === "manager") return alert(t("msg.perm_denied"));
  try {
    const reqRef = firebase.firestore().collection("leave_requests").doc(reqId);
    const reqSnap = await reqRef.get();
    if(!reqSnap.exists) return alert("রিকোয়েস্ট পাওয়া যায়নি");
    const r = reqSnap.data();

    // ক্যালেন্ডারে প্রতিদিনের জন্য "leave" সেট করা
    const [sy, sm, sd] = r.fromDate.split("-").map(Number);
    const [ey, em, ed] = r.toDate.split("-").map(Number);
    let d = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);

    while(d <= end) {
      const dStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const existing = await firebase.firestore().collection("attendance")
        .where("workerId","==",r.workerId).where("date","==",dStr).get();
      if(!existing.empty) {
        await firebase.firestore().collection("attendance").doc(existing.docs[0].id).update({
          status: "leave", manual: true, leaveId: reqId, updatedAt: Date.now(), tenantId: TID()
        });
      } else {
        await firebase.firestore().collection("attendance").add({
          workerId: r.workerId, siteId: "LEAVE", date: dStr,
          status: "leave", manual: true, leaveId: reqId,
          createdAt: Date.now(), tenantId: TID()
        });
      }
      d.setDate(d.getDate() + 1);
    }

    await reqRef.update({
      status: "approved", reviewedAt: Date.now(),
      reviewedBy: firebase.auth().currentUser?.uid || ""
    });
    await logAudit("leave_approved", r.workerName || r.workerId, r.fromDate + " to " + r.toDate);
    alert(t("leave.approved_msg"));
    await renderAlertsModalContent();
    await loadSecurityAlerts();
    if(typeof loadAdminCalendar === "function") loadAdminCalendar();
    if(typeof loadAttendance === "function") loadAttendance();
  } catch(e) { alert("Error: " + e.message); }
}

async function rejectLeaveRequest(reqId) {
  if(!hasPerm('canAttendance') && window._myRole === "manager") return alert(t("msg.perm_denied"));
  const reason = prompt(t("leave.reject_prompt"));
  if(reason === null) return;
  try {
    await firebase.firestore().collection("leave_requests").doc(reqId).update({
      status: "rejected", adminNote: reason || "", reviewedAt: Date.now(),
      reviewedBy: firebase.auth().currentUser?.uid || ""
    });
    await logAudit("leave_rejected", reqId, reason || "");
    alert(t("leave.rejected_msg"));
    await renderAlertsModalContent();
    await loadSecurityAlerts();
  } catch(e) { alert("Error: " + e.message); }
}
