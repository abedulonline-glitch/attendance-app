# 📋 Attendance & Payroll Management App (Multi-Tenant SaaS + Field/Market Visit)

একটি সম্পূর্ণ **ফ্রি (Free) ওয়েব-বেজড মাল্টি-টেন্যান্ট অ্যাটেনডেন্স, পে-রোল, লেজার, সাবস্ক্রিপশন, স্মার্ট রিপোর্ট ও মার্কেট-ভিজিট (ফিল্ড ফোর্স) ম্যানেজমেন্ট প্ল্যাটফর্ম**। কোনো পেইড API, পেইড গেটওয়ে বা ডেডিকেটেড সার্ভার ছাড়া **GitHub Pages + Firebase Free Plan**-এ চলে। মোবাইল ও ডেস্কটপ—দুই জায়গায়ই রেসপন্সিভ।

---

## 🛠️ টেক স্ট্যাক (Tech Stack)

| উপাদান | প্রযুক্তি |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES6) |
| Hosting | GitHub Pages |
| Database & Auth | Firebase Firestore (Free) + Firebase Auth (Email/Password + Anonymous) |
| Secondary Auth | Firebase Secondary App (ম্যানেজার তৈরি করতে অ্যাডমিন লগআউট না হয়ে) |
| Image Hosting | ImgBB API (Free) |
| Map | Leaflet.js + OpenStreetMap + Esri Satellite |
| Image Cropper | Cropper.js |
| QR Code Generator | api.qrserver.com + `qrcode` lib |
| QR Scanner | Html5Qrcode |
| Biometric / Phone Lock | WebAuthn (Passkey API) |
| Voice Recording | Browser `MediaRecorder` API (silent, 24 kbps, 2-min cap) |
| Reverse Geocoding | Nominatim (OSM) + BigDataCloud (fallback, BN/EN) |
| Route Distance | OSRM Public Server (free, no key) + Haversine ×1.3 fallback |
| Multi-language Engine | Custom `i18n.js` + `locales.js` |

---

## 📂 ফাইল স্ট্রাকচার

| ফাইল | কাজ |
|---|---|
| `index.html` | লগইন পেজ (Segmented Switcher: ওয়ার্কার / অ্যাডমিন; সুপার অ্যাডমিনও এখান থেকে) |
| `admin.html` | টেন্যান্ট অ্যাডমিন ও ম্যানেজার ড্যাশবোর্ড |
| `worker.html` | ওয়ার্কার ড্যাশবোর্ড — Site mode + Market Visit mode (ম্যাপ, Start/Stop Day, Visit Report, Ledger, PANIC) |
| `superadmin.html` | সুপার অ্যাডমিন প্যানেল (টেন্যান্ট, প্ল্যান, পেমেন্ট Approve, Sync All Tenants) |
| `app.js` | সব মূল লজিক (DB, হিসাব, রিপোর্ট, ভেরিফিকেশন, ম্যানেজার, অডিট, ফিল্ড ভিজিট) |
| `firebase-config.js` | Firebase config, ImgBB key, `SUPER_ADMIN_EMAIL`, `UPI_ID`, `UPI_NAME`, `DEFAULT_PLANS` |
| `locales.js` | ৬ ভাষার ডিকশনারি (প্রতিটি ভাষা আলাদা ব্লকে) |
| `i18n.js` | ভাষা ইঞ্জিন (`t()`, `applyTranslations()`, `changeLanguage()`, RTL) |
| `style.css` | গ্লোবাল স্টাইল |

> ⚠️ **লোডিং ক্রম:** `firebase-config.js` → `locales.js` → `i18n.js` → `app.js` (শুধু একবার; `app.js?v=2` ডুপ্লিকেট নিষিদ্ধ)।

---

## 🔐 রোল, অথেনটিকেশন ও নিরাপত্তা

### রোল হায়ারার্কি
| ভূমিকা | অ্যাক্সেস | ডেটা স্কোপ |
|---|---|---|
| **Super Admin** | সব টেন্যান্ট, প্ল্যান, পেমেন্ট Approve/Reject | সব (`superadmin.html`) |
| **Admin (Tenant Owner)** | নিজের সব সাইট, ওয়ার্কার, পার্টি, প্ল্যান, রিপোর্ট | `tenantId` |
| **Manager** | অ্যাডমিনের দেওয়া ১০টি টগল পারমিশন অনুযায়ী | `tenantId` + পারমিশন |
| **Worker** | Site mode বা Market Visit mode অনুযায়ী নিজের ডেটা | `tenantId` + `workerId` |

### Manager পারমিশন (১০টি টগল)
`canSites`, `canWorkers`, `canAssign`, `canAttendance`, `canLedgerView`, `canLedgerWrite`, `canReports`, `canAlerts`, `canQRHoliday`, **`canResetPin`** (নতুন)

- **রিয়েল-টাইম রিভোক:** অ্যাডমিন পারমিশন তুলে নিলে বা Suspend করলে ম্যানেজার সাথে সাথে লগআউট (`watchManagerAccess()`)।
- ম্যানেজার নিজে পারমিশন বাড়াতে/কমাতে পারে না; `deleted` ও Restore শুধু অ্যাডমিন।
- **`canResetPin` না থাকলে:** Worker Edit/Add-এ PIN ইনপুট ডিজেবল ও মান মুছে যায়; প্লেসহোল্ডার "🔒 শুধু অ্যাডমিন পরিবর্তন করতে পারবেন"।
- PIN বদলালে → `deviceLockEnabled: false`, `trustedDeviceId: null`, `passkeyCredentialId: null` অটো রিসেট → ওয়ার্কার WhatsApp+PIN দিয়ে লগইন করতে পারবে।

### Worker লগইন + ডিভাইস বাইন্ডিং
- WhatsApp + ৪–৬ ডিজিট PIN (ডিফল্ট `1234`)।
- **Device Fingerprint:** UA, ভাষা, স্ক্রিন, টাইমজোন, প্ল্যাটফর্ম → SHA-256 `deviceId`।
- **এক ওয়ার্কার = এক ডিভাইস** (`trustedDeviceId`); অন্য ফোন থেকে লগইনে ব্লক + `security_logs`।
- **Single Active Device:** `isLoggedIn` + `activeDeviceId`; এক ডিভাইসে লগইন থাকলে অন্য ডিভাইস থেকে ব্লক।
- **Passkey/Phone Lock (WebAuthn):** প্রথমবার "Enable Phone Lock" → ফিঙ্গারপ্রিন্ট/ফেস/স্ক্রিন লক। এরপর `index.html`-এ শুধু "🔓 Unlock with Phone Lock" বাটন (PIN ফর্ম লুকানো)।
  - Passkey সফল হলে অটো লগইন (আগের ধাপের `workerLogin`-এও অটো passkey প্রম্পট).
  - `lastWorkerId` localStorage-এ সংরক্ষিত → লগআউটের পরও বাটন দেখায়।
  - ব্যর্থ হলে `waPinForm` অটো দৃশ্যমান (deadlock নেই)।
  - হিন্ট: `data-i18n="auth.phone_lock_hint"` — "ফিঙ্গারপ্রিন্ট/ফেস কাজ না করলে অ্যাডমিনকে PIN পরিবর্তন করতে বলুন"।
- **সেশন persist (LOCAL):** ইউজার Logout না চাপা পর্যন্ত সেশন থাকে।
- **Logout:** শুধু `workerId` ও `deviceLock` মোছে; `deviceId`, `workerPasskeyId`, `lastWorkerId` থাকে।

---

## 🗄️ Firestore ডেটা মডেল (Collections)

### ১. `tenants`
```js
{
  tenantId, name, ownerName, email, phone, whatsapp,
  plan: "trial|starter|basic|pro|enterprise",
  sitesLimit, workersLimit,
  fieldWorkerLimit, fieldWorkerRatePerMonth, fuelRatePerKm,   // ✅ নতুন
  status, trialExpiresAt, expiresAt, uniqueSuffix,
  createdAt, updatedAt
}
```

### ২. `users`
```js
{
  uid, email, name, whatsapp, role: "super_admin|admin|manager",
  tenantId, tenantName,
  permissions: { canSites, canWorkers, canAssign, canAttendance,
                 canLedgerView, canLedgerWrite, canReports, canAlerts,
                 canQRHoliday, canResetPin },               // ✅ নতুন
  active, createdBy, createdAt
}
```

### ৩. `workers`
```js
{
  name, whatsapp, workerType, salaryType, rate, pin,
  fullHr, halfHr, quarterHr, otHr, shiftTime,
  imageUrl, active, joinedAt, updatedAt, tenantId,
  workerMode: "site|market_visit",                          // ✅ নতুন
  fuelRatePerKm,                                            // ✅ নতুন (0 = tenant default)
  verifyOverride: { qr: "default|on|off", selfie: "default|on|off" },
  trustedDeviceId, deviceRegisteredAt, deviceLockEnabled,
  passkeyCredentialId, lastLoginDevice, lastLoginAt,
  isLoggedIn, activeDeviceId,
  deleted, deletedAt, deletedBy, restoredAt
}
```

### ৪. `sites` (Site Worker-এর জন্য)
```js
{ name, address, lat, lng, radius, imageUrl, createdAt, updatedAt,
  tenantId, deleted, deletedAt, deletedBy, restoredAt }
```

### ৫. `parties` (Market Visit Shop Master — ✅ নতুন)
```js
{
  tenantId, partyName, ownerName, phone, address,
  lat, lng, radius: 50, shopPhotoUrl,
  autoCreated: true/false,          // ওয়ার্কার নিজে যোগ করলে true
  deleted, createdAt, updatedAt
}
```

### ৬. `assignments`
```js
{ workerId, siteId, assignedAt, tenantId }
```

### ৭. `attendance`
```js
{
  workerId, siteId, date, startTime, endTime, durationMin,
  status: "present|half|quarter|absent|holiday|pending",
  manual, createdAt, updatedAt, whatsapp, tenantId,
  autoClosed, autoClosedAt,
  // ✅ Market Visit ফিল্ড
  workerMode: "market_visit",
  routePoints: [{ lat, lng, t }],
  totalVisits, totalOrders, totalPayments,
  totalDistanceKm, distanceCalcMethod: "osrm|haversine|mixed",
  fuelRateUsed, fuelCost
}
```
> রানিং (`startTime && !endTime`) → গণনায় বাদ, ক্যালেন্ডারে `⏳`।  
> ১৬ ঘণ্টা পার হলে অটো-ক্লোজ (`status:"pending"`, `autoClosed:true`) → অ্যাডমিন Verify না করা পর্যন্ত স্যালারিতে যোগ হয় না।

### ৮. `visit_plans` (দিনের রুট — ✅ নতুন)
```js
{
  tenantId, workerId, workerName, date: "YYYY-MM-DD",
  status: "planned|in_progress|completed|cancelled",
  parties: [
    { partyId, partyName, order, status: "pending|visited|skipped", visitLogId }
  ],
  notes, createdBy, createdAt, updatedAt
}
```

### ৯. `visit_logs` (প্রতিটি ভিজিট — ✅ নতুন)
```js
{
  tenantId, workerId, workerName, date,
  partyId, partyName, ownerName, phone,
  adHoc: true|false, planId: null|id,
  signInTime, signOutTime,
  photos: [url1, url2, ...],
  reportType: "owner_absent|shop_closed|order_placed|payment_done|meeting_done|other",
  note, orderAmount, paymentAmount,
  lat, lng,
  voiceBase64 (ঐচ্ছিক — silent recording),
  createdAt
}
```

### ১০. `live_locations` (রিয়েল-টাইম — ✅ নতুন)
```js
// docId = workerId
{
  workerId, tenantId, workerName,
  lat, lng, accuracy,
  battery: 0-100, lastVisitTime,
  isOnline: true/false, updatedAt
}
```

### ১১. `notifications` (Admin Field Updates — ✅ নতুন)
```js
{
  tenantId, type: "visit_completed",
  workerId, workerName, partyName,
  reportType, orderAmount, paymentAmount, date,
  voiceBase64 (ঐচ্ছিক),
  createdAt, read: false, readAt
}
```

### ১২. `ledger`
```js
{ workerId, type: "advance|bonus|payment", amount, date,
  status: "pending|verified", note, createdAt, verifiedAt, whatsapp, tenantId }
```

### ১৩. `settings`
- `settings/{tenantId}` → `{ gps, qr, selfie, otRate }`
- `settings/plans` → `{ plans: { trial, starter, basic, pro, enterprise } }` (Super Admin কাস্টমাইজ করে)

### ১৪. `holidays`
```js
{ date, name, paid, tenantId }
```

### ১৫. `rate_history`
```js
{ workerId, effectiveDate, newRate, createdAt }
```

### ১৬. `qr_codes`
```js
{ siteId, date, code, createdAt, tenantId }
```

### ১৭. `emergencies`
```js
{ workerId, workerName, whatsapp, siteName, tenantId,
  reason, note, lat, lng, voiceBase64 (15s),
  time, status: "pending|resolved", resolvedAt }
```

### ১৮. `security_logs`
```js
{ workerId, workerName, whatsapp, event, deviceId,
  timestamp, status: "unread|read", tenantId }
```

### ১৯. `subscription_requests`
```js
{ tenantId, tenantName, email, whatsapp,
  plan, duration, amount, utr, screenshotUrl,
  status: "pending|approved|rejected", rejectReason,
  createdAt, reviewedAt, reviewedBy }
```

### ২০. `subscription_history`
```js
{ tenantId, plan, duration, amount, utr, startAt, endAt, approvedAt, approvedBy }
```

### ২১. `audit_logs`
```js
{ tenantId, actorId, actorName, actorRole, action, target, details, timestamp }
```

---

## ⚙️ মূল ফিচারসমূহ

### ১. Multi-Tenant Isolation
সব ডকুমেন্টে `tenantId`; সব কোয়েরিতে `.where("tenantId","==",TID())`; `TID()` হেল্পার।

### ২. Subscription & Manual UPI Payment
- প্ল্যান: Trial/Starter/Basic/Pro/Enterprise — Super Admin `settings/plans` থেকে লিমিট ও দাম এডিট করতে পারে (Sites, Workers, **Field Workers, ₹/Field Worker, ⛽ Fuel ₹/km**)।
- **Sync All Tenants** বাটন — এক ক্লিকে সব টেন্যান্টের লিমিট আপডেট।
- ডিউরেশন: Monthly / Quarterly / Half-Yearly / Yearly।
- **Unique Amount:** `(Base − 1) + (WhatsApp-এর শেষ ২ ডিজিট / 100)`। যেমন ₹299 ও `...64` → **₹298.64**।
- UPI QR + GPay/PhonePe/Paytm বাটন (`UPI_ID` হার্ডকোড)।
- UTR + স্ক্রিনশট (ImgBB) → Super Admin Approve → Expiry বাড়ে।
- **Expiry Countdown:** ৪-ঘরের টাইমার (Days:Hours:Mins:Secs) — ৭ দিনে কমলা, ৩ দিনে লাল, শেষে EXPIRED; উপরে ব্যানার (ক্লিকযোগ্য → Subscription ট্যাব)।
- **লিমিট:** Sites, Workers, Field Workers (মডেল অনুযায়ী); সীমা ছাড়ালে আপগ্রেড অ্যালার্ট।

### ৩. Geo-Fencing (কঠোর)
- Start, Stop, QR Scan, Selfie — সব বাটনে radius চেক; বাইরে থাকলে ব্লক।
- বাইরে থেকে জোর করে `scanQR()`/`uploadSelfie()` কল করলেও `getLiveGeoStatus()` আটকায়।
- স্ক্যানার খোলা অবস্থায় বাইরে গেলে অটো-স্টপ ও সতর্কবার্তা।
- `window._lastKnownDist` ফলব্যাক; GPS না পেলে `confirm()`-এর সুযোগ।
- GPS এরর হলে ৩০ সেকেন্ডে অটো-রিট্রাই (`timeout:15000, maximumAge:5000`)।

### ৪. Shift Time ও Attendance Rules (Site Worker)
- `fullHr`, `halfHr`, `quarterHr`, `otHr`, `shiftTime`।
- শিফটের আগে Start ব্লক। Stop-এ Full/Half/Quarter/Absent কনফার্মেশন মডাল।

### ৫. ১৬-ঘণ্টা Stale Session Auto-Close
- `startTime && !endTime && now−startTime ≥ 16h` → অটো-ক্লোজ (`endTime=startTime+16h`, `durationMin=960`, `status:"pending"`, `autoClosed:true`)।
- ক্যালেন্ডারে `⏳`; Present/Earned-এ যোগ নয় যতক্ষণ Admin Verify না করেন।
- `security_logs`-এ `stale_session_auto_closed` রেকর্ড; পরের দিন Start সক্রিয়।

### ৬. Salary Calculation + Rate History
- Monthly: `Daily = Monthly / Days in Month`; Daily: `Daily = Rate`; Hourly: `Daily = Rate × 8`
- Earned = `Present + Half×0.5 + Quarter×0.25` (প্রতিদিনের `rate_history` রেট)
- OT: `durationMin > otHr` হলে অতিরিক্ত × OT Rate
- **Closing = Earned + Bonus + OT + Fuel − Advance − Paid** (Market Worker-এ Fuel যোগ)
- Net नेगेटিভ হলে Worker-এ "You Owe" (লাল), Admin-এ "Recoverable" (অ্যাম্বার)।

### ৭. Worker Dashboard (উভয় মোড)
- **Site Worker:** Site box + ম্যাপ (লাল বৃত্ত) + Distance + Start/Stop + QR/Selfie + Salary Summary + Month Navigator + Recovery Bar + Slip (Print/PDF/Share)।
- **Market Visit Worker (`workerMode: market_visit`):**
  - Site box/timer/verification সম্পূর্ণ লুকানো (QR/Selfie চাপেনা)।
  - **Day Timer** — `▶ Start Day` → `⏹ Stop Day`।
  - **আজকের ভিজিট প্ল্যান** — Plan-এর দোকানগুলো (pending/visited) + রেডিয়াস চেক (default 50m)।
  - **➕ নিজের ইচ্ছায় দোকান** — Party Master থেকে বাছাই বা নতুন দোকান (নাম/মালিক/ফোন/ঠিকানা/লোকেশন/ম্যাপ) → `autoCreated:true`।
  - **ম্যাপ কার্ড:** Roadmap + Satellite লেয়ার, নীল পিন (নিজে) + দোকানের সবুজ/কমলা পিন + নিকটতম পেন্ডিং দূরত্ব।
  - **রিভার্স জিওকোডিং:** Nominatim (BN/EN) + BigDataCloud (EN/BN) ফলব্যাক → ঠিকানা অটো-ফিল।
  - **Visit Report (Bottom Sheet):** ফর্ম ৭৫% উচ্চতা, উপরের ম্যাপ/প্ল্যান দৃশ্যমান; 🔽 ছোট করুন + উপরে ট্যাপে minimize; নিচে ফ্লোটিং সবুজ বার; **কোনো অটো-মিনিমাইজ নেই**।
  - ছবি (একাধিক, ImgBB), Report Type (ড্রপডাউন), order/payment amount (শর্তসাপেক্ষ), নোট, **silent voice recording (2 মিনিট ক্যাপ, 24kbps)** → submit-এ `visit_logs` + `notifications`-এ `voiceBase64`।
  - Submit হলে Plan-এ `status:"visited"`, সব ভিজিট হলে `plan.status:"completed"`।
  - Stop Day-এ OSRM দূরত্ব + Fuel + Present/Half/Quarter/Absent → `attendance` আপডেট।
- **Salary Slip:** Fuel লাইন (Market Worker-এ >0 হলে), Month Navigator, Report Period (Monthly/Quarterly/Yearly)।
- **Pending Payments:** PIN দিয়ে Accept → ledger verified।

### ৮. Admin Smart Reports
- Period: Monthly/Yearly/Custom; Worker: Searchable Dropdown (নাম/WhatsApp)।
- টেবিল: Name, Days, Earned, Fuel (যদি থাকে), Adv, Bonus, Net।
- Total লাইনে Fuel যোগ; Net ও Recoverable/Payable।
- Export: 🖨 Print (সাদা), 📄 PDF, 📊 CSV, 📤 Share।

### ৯. Admin Field Live (F5 — ✅ নতুন)
- `🗺️ Field Live` ট্যাব — সব market_visit ওয়ার্কারের রিয়েল-টাইম ম্যাপ।
- `onSnapshot` দিয়ে `live_locations` → ৬০ সেকেন্ডে Worker আপডেট।
- পিনের রঙ: 🟢 Online (<2min), 🟡 Stale (2–15min), 🔴 Offline।
- Worker কার্ড: নাম, WhatsApp, 🔋 ব্যাটারি, শেষ আপডেট, আজকের ভিজিট/দূরত্ব/ফুয়েল + `🗺️ রুট` + `📞 কল`।
- **Route Modal:** Polyline + Start/End মার্কার + ভিজিট মার্কার (reportType অনুযায়ী রঙ) + Stats (Distance, Fuel, Visits, Orders, Payments)।
- ফিট সব / রিফ্রেশ বাটন; ট্যাব ছাড়লে লিসেনার বন্ধ (quota-friendly)।

### ১০. Manager Delegation & Audit
- `👥 Team` ট্যাব → ১০টি পারমিশন টগল (canResetPin সহ) → Create Manager (Secondary App)।
- প্রতিটি অ্যাকশনে `hasPerm()` গার্ড + `logAudit()` → `audit_logs`।
- `📜 Activity` ট্যাবে Audit Trail + Trash (Deleted Workers/Sites) → ♻️ Restore।

### ১১. Soft Delete & Recovery
- Worker/Site ডিলিট → `deleted:true`, `deletedBy`, `deletedAt` (হার্ড ডিলিট নয়)।
- লিস্ট/ড্রপডাউনে লুকানো (`if(x.deleted === true) return;`); ডিলিটেড ওয়ার্কার লগইন ব্লক।
- Admin Restore → `deleted:false` → সব জায়গায় ফিরে আসে।

### ১২. Panic Button + Voice Recording
- PANIC → কারণ, নোট, ১৫ সেকেন্ড ভয়েস রেকর্ডিং → `emergencies`।
- Admin ১৫ সেকেন্ডে চেক; নতুন Panic এলে বিপ শব্দ + Alerts মডাল (📞 Call, 🗺️ Map, 🔊, ✅ Resolve)।

### ১৩. Alerts & Field Updates
- `🚨 Alerts` ব্যাজ = unread `security_logs` + pending `emergencies` + unread `notifications`।
- মডালে ৩টি সেকশন: **🔔 Field Updates** (Mark Read + 🔊 শুনুন), Emergencies, Security Logs।
- Worker-এর ভয়েস রেকর্ডিং Admin শুনতে পারে (`playNotifVoice()`); Mark Read করলে ব্যাজ কমে।

### ১৪. Multi-language (i18n)
- ৬ ভাষা (`bn`, `en`, `hi`, `ur`, `ta`, `te`); `ur` → RTL।
- `data-i18n`, `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-html`।
- `t(key, vars)` (ইন্টারপোলেশন) + `applyTranslations(root)`।
- Missing Key → Console warning + UI-তে `[key]` (ধরা পড়ে সহজে)।
- Fallback: currentLang → `bn` → `en`।
- `languageChanged` ইভেন্ট → ডাইনামিক লিস্ট (Workers/Sites) অটো রি-লোড।

### ১৫. Additional
- Image Crop (Cropper.js 400×400) → ImgBB।
- Daily QR (api.qrserver.com); Worker স্ক্যান করে ভেরিফাই।
- Holiday Management।
- Worker PIN এখন Worker Add/Edit ফর্মে (Settings থেকে সরানো)।
- **Worker Mode** Worker ফর্মে ড্রপডাউন (`site`/`market_visit`); market_visit সিলেক্টে Fuel Rate ইনপুট।

---

## 🧠 স্মার্ট ফর্মুলা

### Unique Subscription Amount
```js
uniqueAmount = (BasePrice - 1) + (parseInt(last2DigitsOfWhatsApp, 10) / 100)
```

### ১৬h Auto-Close
```js
if (startTime && !endTime && (Date.now() - startTime) >= 16*3600*1000) {
  endTime = startTime + 16*3600*1000;
  durationMin = 960; status = "pending"; autoClosed = true;
}
```

### OSRM Route Distance + Fuel
```js
// Chunk 20 waypoints; 300ms gap; Haversine ×1.3 fallback
totalDistanceKm = sum(OSRM route distances)
fuelCost = totalDistanceKm × fuelRate   // Worker → Tenant → Plan → 6
```

### Fuel Rate Hierarchy
```
worker.fuelRatePerKm > tenant.fuelRatePerKm > settings/plans[plan].fuelRatePerKm > 6
```

### Salary Status Threshold
```
diffHrs >= fullHr → present
diffHrs >= halfHr → half
diffHrs >= quarterHr → quarter
else → absent
```

---

## 🐞 সমাধানকৃত গুরুত্বপূর্ণ সমস্যা

1. `Identifier 'currentLang' has already been declared` → `app.js` থেকে পুরনো `currentLang`/`changeLanguage`/`applyLanguage` মোছা; `i18n.js` একক সোর্স।
2. `Unexpected identifier 'verifyOverride'` → `addWorker()`-এ `tenantId: TID(),`-এর পরে কমা।
3. `await is only valid in async functions` → `scanQR()` ইত্যাদিতে `async`।
4. `Html5Qrcode is not defined` → `worker.html`-এ html5-qrcode স্ক্রিপ্ট।
5. `Cannot set properties of null ('innerHTML')` → `worker.html`-এ `<div id="workerLedgerList">` যোগ।
6. `tenantId is not defined` → `startWork`/`checkVerificationSettings`-এ `const tenantId = (currentWorkerData?.tenantId) || TID() || ""`।
7. `app.js` ডুপ্লিকেট লোড (`app.js?v=2`) → সরানো।
8. Worker Salary ০ / Admin-Worker mismatch → `workerId` + digit-only `whatsapp` fallback।
9. Running Work Present হিসেবে গণনা → `startTime && !endTime` ফিল্টার।
10. Calendar Half/Quarter সবুজ → `.cal-half` (বেগুনি) / `.cal-quarter` (কমলা)।
11. আজকের Present দিন হলুদ → `attendanceMap` চেক `i===currentDay`-এর আগে।
12. Print Blank → `printSmartReport()` সাদা উইন্ডো।
13. Net नेगेटিভ বিভ্রান্তি → Worker "You Owe", Admin "Recoverable"।
14. Worker Edit-এ `otHr`/`shiftTime` error → Firestore থেকে ডেটা লোড।
15. Geo-Fence শুধু Start-এ → Stop/QR/Selfie-তেও কঠোর।
16. Subscription Amount `.00` → `tenantWhatsapp` fallback (tenants ডকুমেন্ট থেকে)।
17. `siteId` ড্রপডাউন ফাঁকা → `"tenant Id"` টাইপো ঠিক।
18. Field Worker Limit কাজ না করা → `tenants.{fieldWorkerLimit}` + `settings/plans` fallback; Super Admin Plan Editor-এ ৩টি নতুন কলাম; Sync All Tenants।
19. `superadmin.html` Pending Approve-এ নতুন ফিল্ড → `approveRequest()`-এ fieldWorkerLimit/fieldWorkerRatePerMonth/fuelRatePerKm।
20. Phone Lock ডেডলক (বাটন লুকানো) → `checkPasskeyAvailability()` async + Firestore যাচাই; `lastWorkerId`; `credId` lookup; ব্যর্থ হলে `waPinForm` ফলব্যাক।
21. Ad-hoc ফর্ম পুরনো ডেটা → `openAdHocModal()`-এ ফিল্ড ক্লিয়ার + `adhocLastAutofill` রিসেট।
22. Ad-hoc ঠিকানা ফাঁকা → Nominatim + BigDataCloud (BN/EN) ফলব্যাক; ম্যানুয়াল টাইপ রক্ষা (`adhocLastAutofill`)।
23. Visit modal অটো-মিনিমাইজ → ম্যানুয়াল (bottom-sheet 75vh + sticky header + 🔽 বাটন + উপরে ট্যাপে minimize; নিচে সবুজ ফ্লোটিং বার)।
24. Market worker-এ QR/Selfie দেখানো → `initWorker()`-এ market_visit হলে `siteBox`/`workTimerCard`/`verificationSection` লুকানো; `checkVerificationSettings` ও `startWatchingLocation`-এ market_visit গার্ড।
25. Ad-hoc ম্যাপ → Roadmap+Satellite লেয়ার, non-draggable পিন।
26. Worker Dashboard “Loading...”-এ আটকে → `initWorker()`-এ `deviceLockEnabled` চেক + `tenantId` টাইপো ফিক্স + market_visit early-return।
27. `openVisitModal`/`reopenVisitModal` bracket `}` বাদ → `SyntaxError: Unexpected end of input`; ফাংশন দুটি পুনর্গঠিত।
28. `applyPinPermUI()` কল না হওয়া → `applyRoleUI()` শেষে এবং `editWorker`/`resetWorkerForm` শেষে কল।
29. `market.*` locale key না থাকায় `[market.ad_hoc_existing_badge]` → `locales.js`-এ ৬ ভাষায় কী যোগ।
30. `Unlock with Phone Lock` বাটন হিন্ট → `data-i18n="auth.phone_lock_hint"`।

---

## 🔥 Firestore Composite Indexes (আবশ্যক)

| Collection | Fields | Scope |
|---|---|---|
| `assignments` | `workerId` ↑, `assignedAt` ↓ | Collection |
| `attendance` | `workerId` ↑, `date` ↑ | Collection |
| `attendance` | `tenantId` ↑, `createdAt` ↓ | Collection |
| `attendance` | `tenantId` ↑, `date` ↑ | Collection |
| `ledger` | `workerId` ↑, `createdAt` ↓ | Collection |
| `ledger` | `tenantId` ↑, `createdAt` ↓ | Collection |
| `ledger` | `tenantId` ↑, `date` ↑ | Collection |
| `holidays` | `tenantId` ↑, `date` ↑ | Collection |
| `rate_history` | `workerId` ↑, `effectiveDate` ↑ | Collection |
| `security_logs` | `tenantId` ↑, `status` ↑, `timestamp` ↓ | Collection |
| `subscription_requests` | `tenantId` ↑, `createdAt` ↓ | Collection |
| `subscription_requests` | `status` ↑, `createdAt` ↑ | Collection |
| `audit_logs` | `tenantId` ↑, `timestamp` ↓ | Collection |
| `visit_plans` | `tenantId` ↑, `date` ↓ | Collection |
| `visit_plans` | `workerId` ↑, `date` ↑ | Collection |
| `visit_logs` | `tenantId` ↑, `date` ↓ | Collection |
| `visit_logs` | `workerId` ↑, `date` ↑ | Collection |
| `notifications` | `tenantId` ↑, `read` ↑ | Collection |

> ইনডেক্স না থাকলে কনসোলে নীল লিংক থেকে এক ক্লিকে তৈরি; ৫–১০ মিনিট লাগে।

---

## 🔐 Firestore Security Rules (বর্তমান)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

> **নিরাপত্তা নোট:** ভবিষ্যতে `users/{uid}` থেকে `role`/`tenantId` মিলিয়ে কঠোর Rules লেখা যাবে।

---

## 🚀 নতুন ডেভেলপারের গাইড

1. **GitHub Pages:** আপলোড → Settings → Pages → Branch `main` → Save।
2. **Firebase Project:** Add Project → Web App → config কপি।
3. **Auth:** Email/Password + Anonymous চালু।
4. **Super Admin:** Firebase Auth-এ `SUPER_ADMIN_EMAIL` অ্যাকাউন্ট তৈরি।
5. **Firestore:** Database তৈরি → Security Rules বসান।
6. **Indexes:** উপরের টেবিল অনুযায়ী তৈরি।
7. **`firebase-config.js`:** Firebase config, `IMGBB_API_KEY`, `SUPER_ADMIN_EMAIL`, `UPI_ID`, `UPI_NAME`, `DEFAULT_PLANS` (৬ ফিল্ড/প্ল্যান)।
8. **Script Loading Order:** `firebase-config.js` → `locales.js` → `i18n.js` → `app.js` (একবার)।
9. **প্রথম সেটআপ:**
   - Super Admin লগইন → Plan Pricing-এ Field Workers/Fuel রেট সেট → Sync All Tenants।
   - নতুন Admin রেজিস্ট্রেশন → Trial → Sites/Parties → Workers (Site বা Market Visit মোড) → Assign/Plan।
   - Settings: GPS/QR/Selfie/OT Rate।
   - `👥 Team` → ম্যানেজার + পারমিশন।
10. **Worker লগইন:** WhatsApp + PIN → Phone Lock সেটআপ → (Site) Start/Stop বা (Market Visit) Start Day → Visit → Stop Day।

---

## 🧪 টেস্ট চেকলিস্ট

- [ ] Super Admin লগইন → `superadmin.html`; ৬ কলামের প্ল্যান এডিটর; Sync All Tenants
- [ ] নতুন Admin Registration → Trial → লিমিট এনফোর্সমেন্ট (Sites/Workers/Field Workers)
- [ ] Unique Amount (`.64`/`.87`) + QR + UPI App + UTR/স্ক্রিনশট → Approve → Expiry + Countdown
- [ ] Manager তৈরি + ১০ টগল পারমিশন; পারমিশন তুললে সাথে সাথে লগআউট
- [ ] `canResetPin` OFF → ম্যানেজার PIN ফিল্ড ডিজেবল; PIN বদলালে Device Lock রিসেট
- [ ] Audit Trail + Trash Restore
- [ ] Worker Passkey/Phone Lock; `lastWorkerId` Fallback; ব্যর্থ হলে PIN ফর্ম
- [ ] Single Active Device; অন্য ডিভাইসে ব্লক
- [ ] Site Worker: Geo-Fence (Start/Stop/QR/Selfie), 16h Auto-Close, Salary Summary
- [ ] Market Worker: `Start Day` → Plan/Ad-hoc → Visit Report (ছবি + রিপোর্ট + অ্যামাউন্ট + ভয়েস) → Submit → `Stop Day` (OSRM + Fuel)
- [ ] Market Map: Roadmap/Satellite, নিজ পিন + দোকান পিন + নিকটতম দূরত্ব
- [ ] Ad-hoc ফর্ম ক্লিয়ার + অটো ঠিকানা (Nominatim/BigDataCloud)
- [ ] Visit Modal Bottom-Sheet (৭৫%), ম্যানুয়াল মিনিমাইজ, নিচে সবুজ বার, অটো মিনিমাইজ নেই
- [ ] Admin `🗺️ Field Live`: রিয়েল-টাইম পিন (🟢🟡🔴), ব্যাটারি, শেষ আপডেট, Route Modal (Polyline + Stats)
- [ ] Admin `🚨 Alerts → 🔔 Field Updates`: 🔊 শুনুন + ✔ পড়া হয়েছে
- [ ] Smart Report: Fuel কলাম শর্তসাপেক্ষে, Print/PDF/CSV/Share
- [ ] Panic → ভয়েস + কারণ → Admin বিপ শব্দ + Resolve
- [ ] ৬ ভাষায় UI + ডাইনামিক লিস্ট; উর্দু RTL
- [ ] Console-এ কোনো `SyntaxError`/`ReferenceError` নেই

---

## ⚠️ গুরুত্বপূর্ণ নোট

- **ডুপ্লিকেট গ্লোবাল ভেরিয়েবল নয়:** `currentLang`, `viewingMonth`, `map` ইত্যাদি একবারই।
- **`app.js` একবারই লোড।**
- **Dynamic রেন্ডারে `t()`:** নতুন কোডে hardcoded টেক্সট নয়; নতুন কী ৬ ভাষার ব্লকেই যোগ।
- **Missing Key চেক:** `console.log(Object.keys(LOCALES.bn).filter(k => !LOCALES.ur[k]))`।
- **রানিং/পেন্ডিং:** Present/Earned-এ কখনো গণনা নয়।
- **Ledger/Attendance range:** `date <= monthEnd` রাখা হয়েছে।
- **Worker প্যানেলে `workerLedgerList`** `<div id="workerLedgerList" style="display:none;"></div>` রাখা (null এরর এড়াতে)।
- **Firebase Anonymous:** Logout-এ `signOut()` না করে শুধু `workerId`/`deviceLock` মোছা; `lastWorkerId`/`deviceId`/`workerPasskeyId` থাকে।
- **OSRM Public Server:** দিনে ২০–৫০ কল নিরাপদ; বাল্ক হলে চাঙ্ক ২০, ৩০০ms গ্যাপ।
- **Voice Storage:** Firestore 1MB limit; 24kbps × 2min ≈ 360KB → base64 ~480KB; >800KB হলে skip।
- **Reverse Geocoding:** Nominatim polite use (১ req/sec) — বর্তমানে debounce নেই, ম্যানুয়াল টাইপ রক্ষা হয় `adhocLastAutofill` দিয়ে।
- **Live_locations:** ৬০ সেকেন্ডে Worker আপডেট (battery সহ); Admin-এ `onSnapshot` শুধু Field Live ট্যাবে খোলা থাকলে।

---

## 🗺️ ভবিষ্যৎ রোডম্যাপ

- [ ] Site-level Verification Override
- [ ] Monthly Trend Graph ও Worker Ranking
- [ ] Automated Monthly Report সেভ (`reports` collection)
- [ ] WhatsApp/SMS অটো-রিপোর্ট (Cloud Function)
- [ ] কঠোর Role-based Firestore Rules
- [ ] FCM Push Notification (Panic/Visit/Payment)
- [ ] Invoice/Receipt PDF (Subscription Approve)
- [ ] Offline Queue (IndexedDB) — দুর্বল নেটওয়ার্কে ভিজিট সেভ
- [ ] Admin "Reset Device Lock" বাটন (Passkey হারালে)
- [ ] Visit Plan Auto-Optimization (Nearest Neighbor)
- [ ] Suspicious Activity Flags (GPS gap / কম স্টে-টাইম)

---

## 📄 লাইসেন্স

ব্যক্তিগত/ছোট ব্যবসায়িক ব্যবহারের জন্য উন্মুক্ত। পুনঃবিতরণ বা বাণিজ্যিক ব্যবহারের আগে নিজ দায়িত্বে যাচাই করুন।

---

## 🙏 কৃতজ্ঞতা

Firebase, Leaflet, OpenStreetMap, Esri, ImgBB, Cropper.js, qrserver.com, Html5Qrcode, WebAuthn/Passkey API, MediaRecorder API, OSRM, Nominatim, BigDataCloud
