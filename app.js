// ============ GLOBAL VARIABLES ============
let map, marker, cropper, currentCropType = null;
const IMGBB_URL = "https://api.imgbb.com/1/upload?key=";

// ============ INITIALIZATION ============
function initAdmin(){
  showTab('sites');
  initMap();
  loadSites(); 
  loadWorkers(); 
  loadAttendance(); 
  loadHolidays(); 
  loadSettings();
  // Set default date
  document.getElementById('attDate').value = new Date().toISOString().slice(0,10);
  document.getElementById('holDate').value = new Date().toISOString().slice(0,10);
  document.getElementById('salMonth').value = new Date().toISOString().slice(0,7);
}

function showTab(id){
  document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
  document.getElementById("tab-"+id).classList.add("active");
}

// ============ MAP & LOCATION (Leaflet) ============
function initMap(){
  map = L.map('map').setView([20.5937, 78.9629], 5);
  
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: '© Esri' });
  const roadmap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' });
  
  roadmap.addTo(map);
  L.control.layers({ "Roadmap": roadmap, "Satellite": satellite }).addTo(map);

  marker = L.marker([20.5937, 78.9629], {draggable: true}).addTo(map);
  
  // পিন মুভ করলে Lat/Long আপডেট এবং অ্যাড্রেস খোঁজা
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
    getAddressFromLatLng(lat, lng); // লোকেশন পেলেই অ্যাড্রেস বের করবে
  }, err => {
    alert("Error getting location: " + err.message);
  }, { enableHighAccuracy: true });
}

// ============ REVERSE GEOCODING (Auto Address) ============
async function getAddressFromLatLng(lat, lng) {
  const addressInput = document.getElementById('siteAddr');
  addressInput.value = "খোঁজা হচ্ছে... (Fetching address...)";
  
  try {
    // Nominatim Free API ব্যবহার করে অ্যাড্রেস বের করা
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
    const data = await response.json();
    
    if (data && data.display_name) {
      // পুরো ঠিকানা অনেক লম্বা হতে পারে, তাই শুধু গুরুত্বপূর্ণ অংশ নিচ্ছি
      // display_name সাধারণত রোড, এরিয়া, শহর, জেলা এভাবে আসে
      addressInput.value = data.display_name;
    } else {
      addressInput.value = `Lat: ${lat}, Lng: ${lng}`; // না পেলে lat/lng দেখাবে
    }
  } catch (error) {
    console.error("Address fetch error:", error);
    addressInput.value = "ঠিকানা পাওয়া যায়নি (Address not found)";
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
    cropper = new Cropper(image, {
      aspectRatio: 1,
      viewMode: 1,
      background: false
    });
  };
  reader.readAsDataURL(file);
}

function closeModal() {
  document.getElementById('cropModal').style.display = 'none';
  document.getElementById('siteImgInput').value = '';
  document.getElementById('wImgInput').value = '';
}

async function cropAndUpload() {
  if(!cropper) return;
  
  const canvas = cropper.getCroppedCanvas({ width: 400, height: 400 });
  const base64Image = canvas.toDataURL('image/jpeg').split(',')[1];
  
  const btn = event.target;
  btn.textContent = "Uploading...";
  btn.disabled = true;

  try {
    const fd = new FormData();
    fd.append("image", base64Image);
    const res = await fetch(IMGBB_URL + IMGBB_API_KEY, { method: "POST", body: fd });
    const json = await res.json();
    const imgUrl = json.data.url;
    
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
    btn.textContent = "Crop & Save";
    btn.disabled = false;
  }
}

// ============ SITES ============
async function addSite(){
  const name = document.getElementById('siteName').value;
  const addr = document.getElementById('siteAddr').value;
  const lat = document.getElementById('siteLat').value;
  const lng = document.getElementById('siteLng').value;
  const radius = document.getElementById('siteRadius').value;
  const imgUrl = document.getElementById('siteImgPreview').dataset.url || "";
  
  if(!name || !lat || !lng) return alert("Name, Lat, Lng required!");
  
  await firebase.firestore().collection("sites").add({
    name: name, address: addr,
    lat: parseFloat(lat), lng: parseFloat(lng),
    radius: parseInt(radius)||100,
    imageUrl: imgUrl, createdAt: Date.now()
  });
  
  alert("Site saved!"); 
  loadSites();
  
  // Clear form
  document.getElementById('siteName').value = '';
  document.getElementById('siteAddr').value = '';
  document.getElementById('siteImgPreview').style.display = 'none';
  document.getElementById('siteImgPreview').dataset.url = '';
  document.getElementById('siteRadius').value = '100';
}

async function loadSites(){
  const s = await firebase.firestore().collection("sites").get();
  let html = "";
  let options = "";
  
  s.docs.forEach(d => {
    const x = d.data();
    html += `<div class="row">🏗 <b>${x.name}</b> — ${x.radius}m
      <button onclick="deleteDoc('sites','${d.id}')">🗑</button></div>`;
    options += `<option value="${d.id}">${x.name}</option>`;
  });
  
  document.getElementById('sitesList').innerHTML = html;
  document.getElementById('attSite').innerHTML = options;
  document.getElementById('qrSite').innerHTML = options;
}

// ============ WORKERS ============
async function addWorker(){
  const name = document.getElementById('wName').value;
  const wa = document.getElementById('wWa').value;
  const type = document.getElementById('wType').value;
  const salType = document.getElementById('wSalType').value;
  const rate = parseFloat(document.getElementById('wRate').value);
  const imgUrl = document.getElementById('wImgPreview').dataset.url || "";
  
  if(!name || !wa || !rate) return alert("Fill all fields!");
  
  await firebase.firestore().collection("workers").add({
    name: name, whatsapp: wa,
    workerType: type, salaryType: salType,
    rate: rate, imageUrl: imgUrl,
    pin: "1234", active: true, joinedAt: Date.now()
  });
  
  alert("Worker added!"); 
  loadWorkers();
  // Clear form
  document.getElementById('wName').value = '';
  document.getElementById('wWa').value = '';
  document.getElementById('wRate').value = '';
  document.getElementById('wImgPreview').style.display = 'none';
  document.getElementById('wImgPreview').dataset.url = '';
}

async function loadWorkers(){
  const s = await firebase.firestore().collection("workers").get();
  let html = "";
  let options = "";
  
  s.docs.forEach(d => {
    const x = d.data();
    html += `<div class="row">👷 <b>${x.name}</b> (${x.whatsapp}) — ₹${x.rate}/${x.salaryType}
      <button onclick="deleteDoc('workers','${d.id}')">🗑</button></div>`;
    options += `<option value="${d.id}">${x.name} (${x.whatsapp})</option>`;
  });
  
  document.getElementById('workersList').innerHTML = html;
  document.getElementById('attWorker').innerHTML = options;
  document.getElementById('resetWorker').innerHTML = options;
}

async function resetPin(){
  const id = document.getElementById('resetWorker').value;
  const newPin = document.getElementById('newPin').value || "1234";
  await firebase.firestore().collection("workers").doc(id).update({pin: newPin});
  alert("PIN reset to: " + newPin); 
  document.getElementById('newPin').value = "";
}

async function deleteDoc(col, id){
  if(!confirm("Are you sure you want to delete?")) return;
  await firebase.firestore().collection(col).doc(id).delete();
  alert("Deleted"); 
  loadSites(); loadWorkers();
}

// ============ ATTENDANCE & HOLIDAYS ============
async function manualAttendance(){
  const date = document.getElementById('attDate').value;
  const workerId = document.getElementById('attWorker').value;
  const siteId = document.getElementById('attSite').value;
  const status = document.getElementById('attStatus').value;
  
  if(!date || !workerId) return alert("Select date and worker");
  
  await firebase.firestore().collection("attendance").add({
    workerId, siteId, date, status, manual: true, createdAt: Date.now()
  });
  alert("Attendance saved!"); loadAttendance();
}

async function loadAttendance(){
  const s = await firebase.firestore().collection("attendance").orderBy("createdAt","desc").limit(20).get();
  document.getElementById('attList').innerHTML = s.docs.map(d=>{
    const x = d.data();
    return `<div class="row">${x.date} — ${x.status.toUpperCase()}</div>`;
  }).join("");
}

async function addHoliday(){
  const date = document.getElementById('holDate').value;
  const name = document.getElementById('holName').value;
  const paid = document.getElementById('holPaid').checked;
  
  if(!date || !name) return alert("Enter date and name");
  await firebase.firestore().collection("holidays").add({ date, name, paid });
  alert("Holiday added!"); loadHolidays();
}

async function loadHolidays(){
  const s = await firebase.firestore().collection("holidays").orderBy("date").get();
  document.getElementById('holList').innerHTML = s.docs.map(d=>{
    const x = d.data();
    return `<div class="row">🎉 ${x.date} — ${x.name} ${x.paid?"(Paid)":""}
      <button onclick="deleteDoc('holidays','${d.id}')">🗑</button></div>`;
  }).join("");
}

// ============ SETTINGS & QR ============
async function saveSettings(){
  await firebase.firestore().collection("settings").doc("global").set({
    gps: document.getElementById('setGps').checked,
    qr: document.getElementById('setQr').checked,
    selfie: document.getElementById('setSelfie').checked
  });
  alert("Settings saved");
}

async function loadSettings(){
  const d = await firebase.firestore().collection("settings").doc("global").get();
  if(d.exists){
    const x = d.data();
    document.getElementById('setGps').checked = !!x.gps;
    document.getElementById('setQr').checked = !!x.qr;
    document.getElementById('setSelfie').checked = !!x.selfie;
  }
}

async function generateQR(){
  const siteId = document.getElementById('qrSite').value;
  const date = new Date().toISOString().slice(0,10);
  const code = siteId + "_" + date + "_" + Math.random().toString(36).slice(2,8);
  
  await firebase.firestore().collection("qr_codes").add({
    siteId, date, code, createdAt: Date.now()
  });
  
  const qrBox = document.getElementById('qrBox');
  qrBox.innerHTML = "";
  new QRCode(qrBox, { text: code, width: 250, height: 250 });
  qrBox.innerHTML += `<p style="margin-top:10px; font-weight:bold;">${code}</p>
    <button onclick="window.print()" style="width:auto; padding:10px; margin-top:10px;">🖨 Print QR</button>`;
}

// ============ SALARY (Basic) ============
async function loadSalary(){
  const month = document.getElementById('salMonth').value;
  if(!month) return alert("Select month");
  
  const workers = await firebase.firestore().collection("workers").get();
  const att = await firebase.firestore().collection("attendance")
    .where("date", ">=", month + "-01").where("date", "<=", month + "-31").get();
  const hol = await firebase.firestore().collection("holidays")
    .where("date", ">=", month + "-01").where("date", "<=", month + "-31").get();
    
  const holidays = hol.docs.map(d=>d.data());
  let html = "";
  
  workers.docs.forEach(w => {
    const wd = w.data();
    const myAtt = att.docs.map(d=>d.data()).filter(a=>a.workerId === w.id);
    const present = myAtt.filter(a=>a.status==="present").length;
    const absent = myAtt.filter(a=>a.status==="absent").length;
    const holidayPaid = holidays.filter(h=>h.paid).length;
    
    let gross = 0;
    if(wd.salaryType === "daily") gross = (present + holidayPaid) * wd.rate;
    if(wd.salaryType === "hourly") gross = present * 8 * wd.rate; 
    if(wd.salaryType === "monthly") gross = wd.rate; 
    
    html += `<div class="row"><b>${wd.name}</b> — P:${present} A:${absent} H:${holidayPaid} → Net ₹${gross.toFixed(2)}</div>`;
  });
  
  document.getElementById('salList').innerHTML = html || "No data for this month";
}
