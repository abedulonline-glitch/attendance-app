// ============ COMMON ============
const IMGBB = "https://api.imgbb.com/1/upload?key=" + IMGBB_API_KEY;

async function uploadImg(file){
  const fd = new FormData(); fd.append("image", file);
  const r = await fetch(IMGBB, {method:"POST", body:fd});
  const j = await r.json();
  return j.data.url;
}

function showTab(id){
  document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
  document.getElementById("tab-"+id).classList.add("active");
}

// ============ SITES ============
async function addSite(){
  let img="";
  if(siteImg.files[0]) img = await uploadImg(siteImg.files[0]);
  await db.collection("sites").add({
    name: siteName.value, address: siteAddr.value,
    lat: parseFloat(siteLat.value), lng: parseFloat(siteLng.value),
    radius: parseInt(siteRadius.value)||100,
    imageUrl: img, createdAt: Date.now()
  });
  alert("Site added"); loadSites();
}
async function loadSites(){
  const s = await db.collection("sites").get();
  sitesList.innerHTML = s.docs.map(d=>{
    const x=d.data();
    return `<div class="row">🏗 <b>${x.name}</b> — ${x.address} (${x.radius}m)
    <button onclick="deleteDoc('sites','${d.id}')">🗑</button></div>`;
  }).join("");
  // populate dropdowns
  qrSite.innerHTML = attSite.innerHTML = s.docs.map(d=>{
    const x=d.data();
    return `<option value="${d.id}">${x.name}</option>`;
  }).join("");
}

// ============ WORKERS ============
async function addWorker(){
  let img="";
  if(wImg.files[0]) img = await uploadImg(wImg.files[0]);
  await db.collection("workers").add({
    name: wName.value, whatsapp: wWa.value,
    workerType: wType.value, salaryType: wSalType.value,
    rate: parseFloat(wRate.value), imageUrl: img,
    pin: "1234", active: true, joinedAt: Date.now()
  });
  alert("Worker added"); loadWorkers();
}
async function loadWorkers(){
  const s = await db.collection("workers").get();
  workersList.innerHTML = s.docs.map(d=>{
    const x=d.data();
    return `<div class="row">👷 <b>${x.name}</b> (${x.whatsapp})
      ${x.workerType} — ₹${x.rate}/${x.salaryType}
      <button onclick="deleteDoc('workers','${d.id}')">🗑</button></div>`;
  }).join("");
  attWorker.innerHTML = resetWorker.innerHTML = s.docs.map(d=>{
    const x=d.data();
    return `<option value="${d.id}">${x.name} (${x.whatsapp})</option>`;
  }).join("");
}

async function resetPin(){
  await db.collection("workers").doc(resetWorker.value)
    .update({pin: newPin.value || "1234"});
  alert("PIN reset"); newPin.value="";
}

async function deleteDoc(col,id){
  if(!confirm("Delete?"))return;
  await db.collection(col).doc(id).delete();
  alert("Deleted"); loadSites(); loadWorkers();
}

// ============ MANUAL ATTENDANCE ============
async function manualAttendance(){
  await db.collection("attendance").add({
    workerId: attWorker.value, siteId: attSite.value,
    date: attDate.value, status: attStatus.value,
    manual: true, createdAt: Date.now()
  });
  alert("Saved"); loadAttendance();
}
async function loadAttendance(){
  const s = await db.collection("attendance")
    .orderBy("createdAt","desc").limit(50).get();
  attList.innerHTML = s.docs.map(d=>{
    const x=d.data();
    return `<div class="row">${x.date} — Worker:${x.workerId.slice(0,6)}
      → ${x.status}</div>`;
  }).join("");
}

// ============ HOLIDAYS ============
async function addHoliday(){
  await db.collection("holidays").add({
    date: holDate.value, name: holName.value, paid: holPaid.checked
  });
  alert("Holiday added"); loadHolidays();
}
async function loadHolidays(){
  const s = await db.collection("holidays").orderBy("date").get();
  holList.innerHTML = s.docs.map(d=>{
    const x=d.data();
    return `<div class="row">🎉 ${x.date} — ${x.name} ${x.paid?"(Paid)":""}
      <button onclick="deleteDoc('holidays','${d.id}')">🗑</button></div>`;
  }).join("");
}

// ============ QR ============
async function generateQR(){
  const date = new Date().toISOString().slice(0,10);
  const code = qrSite.value + "_" + date + "_" + Math.random().toString(36).slice(2,8);
  await db.collection("qr_codes").add({
    siteId: qrSite.value, date, code, createdAt: Date.now()
  });
  qrBox.innerHTML = "";
  new QRCode(qrBox, {text: code, width: 250, height: 250});
  qrBox.innerHTML += `<p>${code}</p><button onclick="window.print()">🖨 Print</button>`;
}

// ============ SETTINGS ============
async function saveSettings(){
  await db.collection("settings").doc("global").set({
    gps: setGps.checked, qr: setQr.checked,
    selfie: setSelfie.checked
  });
  alert("Settings saved");
}
async function loadSettings(){
  const d = await db.collection("settings").doc("global").get();
  if(d.exists){
    const x=d.data();
    setGps.checked=!!x.gps; setQr.checked=!!x.qr; setSelfie.checked=!!x.selfie;
  }
}

// ============ SALARY ============
async function loadSalary(){
  const month = salMonth.value; // 2025-12
  const workers = await db.collection("workers").get();
  const att = await db.collection("attendance")
    .where("date",">=",month+"-01")
    .where("date","<=",month+"-31").get();
  const hol = await db.collection("holidays")
    .where("date",">=",month+"-01")
    .where("date","<=",month+"-31").get();
  const holidays = hol.docs.map(d=>d.data());

  let html="";
  workers.docs.forEach(w=>{
    const wd=w.data();
    const myAtt = att.docs.map(d=>d.data()).filter(a=>a.workerId===w.id);
    const present = myAtt.filter(a=>a.status==="present").length;
    const absent = myAtt.filter(a=>a.status==="absent").length;
    const holidayPaid = holidays.filter(h=>h.paid).length;
    let gross = 0;
    if(wd.salaryType==="daily") gross = (present+holidayPaid)*wd.rate;
    if(wd.salaryType==="hourly") gross = present*8*wd.rate; // simple
    if(wd.salaryType==="monthly") gross = wd.rate;
    html += `<div class="row"><b>${wd.name}</b> — Present:${present}
      Absent:${absent} Holiday:${holidayPaid} → Gross ₹${gross.toFixed(2)}</div>`;
  });
  salList.innerHTML = html || "No data";
}

// ============ WORKER PANEL ============
let workerId = localStorage.getItem("workerId");
let currentSite = null, watchId = null;

async function workerInit(){
  if(!workerId) return location.href="index.html";
  const w = await db.collection("workers").doc(workerId).get();
  if(!w.exists) return location.href="index.html";
  const wd = w.data();
  welcome.textContent = "👋 " + wd.name;

  const sites = await db.collection("sites").get();
  if(!sites.empty){
    currentSite = {id: sites.docs[0].id, ...sites.docs[0].data()};
    siteInfo.textContent = `${currentSite.name} — ${currentSite.address}`;
    startWatching();
  }

  // Today's attendance
  const today = new Date().toISOString().slice(0,10);
  const a = await db.collection("attendance")
    .where("workerId","==",workerId).where("date","==",today).get();
  if(!a.empty && a.docs[0].data().startTime){
    startBtn.disabled=true; stopBtn.disabled=!a.docs[0].data().endTime;
  } else {
    startBtn.disabled=false;
  }
  loadCalendar(); loadSalaryInfo();
}

function startWatching(){
  if(!navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition(pos=>{
    const d = distance(pos.coords.latitude, pos.coords.longitude,
                       currentSite.lat, currentSite.lng);
    distance.textContent = `Distance: ${d.toFixed(0)} m (radius ${currentSite.radius}m)`;
    if(d <= currentSite.radius && !startBtn.disabled) startBtn.disabled=false;
  });
}
function distance(lat1,lon1,lat2,lon2){
  const R=6371000, dLat=(lat2-lat1)*Math.PI/180, dLon=(lon2-lon1)*Math.PI/180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*
            Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}

async function startWork(){
  const today = new Date().toISOString().slice(0,10);
  await db.collection("attendance").add({
    workerId, siteId: currentSite.id, date: today,
    startTime: Date.now(), status:"present", createdAt: Date.now()
  });
  startBtn.disabled=true; stopBtn.disabled=false;
  alert("Work started!");
}
async function stopWork(){
  const today = new Date().toISOString().slice(0,10);
  const a = await db.collection("attendance")
    .where("workerId","==",workerId).where("date","==",today)
    .where("endTime","==",null).get();
  if(!a.empty){
    const doc = a.docs[0];
    await doc.ref.update({endTime: Date.now(),
      durationMin: Math.floor((Date.now()-doc.data().startTime)/60000)});
  }
  stopBtn.disabled=true;
  alert("Work stopped!");
}

function scanQR(){
  const qr = new Html5Qrcode("calendar"); // simple placeholder
  qr.start({facingMode:"environment"},
    cfg=>{
      qr.stop().then(()=>{
        alert("QR: "+cfg);
        db.collection("qr_codes").where("code","==",cfg).get()
          .then(s=>{ if(s.empty) alert("Invalid QR"); else alert("✅ QR verified"); });
      });
    }, err=>{});
}

async function loadCalendar(){
  const month = new Date().toISOString().slice(0,7);
  const a = await db.collection("attendance")
    .where("workerId","==",workerId)
    .where("date",">=",month+"-01").get();
  const map={};
  a.docs.forEach(d=>map[d.data().date]=d.data().status);
  let html="";
  for(let i=1;i<=31;i++){
    const dt=month+"-"+String(i).padStart(2,"0");
    const st=map[dt]||"";
    const color = st==="present"?"green":st==="absent"?"red":st==="holiday"?"blue":"#333";
    html+=`<span class="cal-day" style="background:${color}">${i}</span>`;
  }
  calendar.innerHTML=html;
}
async function loadSalaryInfo(){
  const w = await db.collection("workers").doc(workerId).get();
  const wd=w.data();
  salaryInfo.textContent = `Type: ${wd.salaryType} — Rate: ₹${wd.rate}`;
}

// ============ PAGE ROUTING ============
window.addEventListener("DOMContentLoaded", ()=>{
  if(location.pathname.includes("admin.html")){
    loadSites(); loadWorkers(); loadAttendance(); loadHolidays(); loadSettings();
  }
  if(location.pathname.includes("worker.html")){
    auth.onAuthStateChanged(u=>{ if(u) workerInit(); else location.href="index.html"; });
  }
});
