# 📋 Attendance & Payroll Management App (Multi-Tenant SaaS / Contractor & Labour)

এটি একটি সম্পূর্ণ **ফ্রি (Free) ওয়েব-বেজড মাল্টি-টেন্যান্ট অ্যাটেনডেন্স, পে-রোল, লেজার, সাবস্ক্রিপশন ও স্মার্ট রিপোর্ট ম্যানেজমেন্ট প্ল্যাটফর্ম**। কোনো পেইড API, পেইড গেটওয়ে বা ডেডিকেটেড সার্ভার ছাড়া এটি **GitHub Pages** এবং **Firebase Free Plan**-এ চলার জন্য ডিজাইন করা হয়েছে। মোবাইল ও ডেস্কটপ—দুই জায়গায়ই রেসপন্সিভ।

---

## 🛠️ টেক স্ট্যাক (Tech Stack)

| উপাদান | প্রযুক্তি |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES6) |
| Hosting | GitHub Pages |
| Database & Auth | Firebase Firestore (Free Plan) + Firebase Auth (Email/Password + Anonymous) |
| Secondary Auth | Firebase Secondary App (ম্যানেজার তৈরি করতে অ্যাডমিন লগআউট না হয়ে) |
| Image Hosting | ImgBB API (Free) |
| Map | Leaflet.js + OpenStreetMap |
| Image Cropper | Cropper.js |
| QR Code Generator | api.qrserver.com + `qrcode` lib |
| QR Scanner | Html5Qrcode |
| Biometric / Phone Lock | WebAuthn (Passkey API) |
| Voice Recording | Browser `MediaRecorder` API |
| Multi-language Engine | Custom `i18n.js` + `locales.js` |

---

## 📂 ফাইল স্ট্রাকচার

| ফাইল | কাজ |
|---|---|
| `index.html` | লগইন পেজ (Segmented Switcher: ওয়ার্কার / অ্যাডমিন; সুপার অ্যাডমিনও এখান থেকেই লগইন করে) |
| `admin.html` | টেন্যান্ট অ্যাডমিন ও ম্যানেজার ড্যাশবোর্ড |
| `worker.html` | ওয়ার্কার ড্যাশবোর্ড (ম্যাপ, Start/Stop, QR/Selfie, ক্যালেন্ডার, স্যালারি, পেমেন্ট, PANIC) |
| `superadmin.html` | সুপার অ্যাডমিন প্যানেল (টেন্যান্ট লিস্ট, প্ল্যান প্রাইসিং, পেন্ডিং পেমেন্ট Approve/Reject) |
| `app.js` | সমস্ত মূল লজিক (ডেটাবেস, হিসাব, রিপোর্ট, ভেরিফিকেশন, ম্যানেজার, অডিট) |
| `firebase-config.js` | Firebase config, ImgBB key, `SUPER_ADMIN_EMAIL`, `UPI_ID`, `UPI_NAME`, `DEFAULT_PLANS` |
| `locales.js` | ৬টি ভাষার সম্পূর্ণ ডিকশনারি (প্রতিটি ভাষা আলাদা ব্লকে) |
| `i18n.js` | ভাষা ইঞ্জিন (`t()`, `applyTranslations()`, `changeLanguage()`, RTL সাপোর্ট) |
| `style.css` | গ্লোবাল স্টাইল |

> ⚠️ **লোডিং ক্রম:** সবসময় `firebase-config.js` → `locales.js` → `i18n.js` → `app.js` (শুধু একবার, ডুপ্লিকেট `app.js?v=2` নয়)।

---

## 🔐 অথেনটিকেশন, রোল ও নিরাপত্তা

### রোল হায়ারার্কি
| ভূমিকা | অ্যাক্সেস | ডেটা স্কোপ |
|---|---|---|
| **Super Admin** | সব টেন্যান্ট, প্ল্যান, পেমেন্ট Approve/Reject, সাবস্ক্রিপশন | সব (`superadmin.html`) |
| **Admin (Tenant Owner)** | নিজের সব সাইট, ওয়ার্কার, ম্যানেজার, রিপোর্ট, সাবস্ক্রিপশন | শুধু নিজের `tenantId` |
| **Manager** | অ্যাডমিনের দেওয়া নির্দিষ্ট পারমিশন অনুযায়ী `admin.html` | নিজের `tenantId` + পারমিশন |
| **Worker** | নিজের সাইট, অ্যাটেনডেন্স, স্যালারি, লেজার | নিজের `tenantId` + `workerId` |

- **Super Admin:** `firebase-config.js`-এর `SUPER_ADMIN_EMAIL` মিললেই অটো `super_admin` রোল সেট ও `superadmin.html`-এ রিডাইরেক্ট।
- **Admin:** Email/Password রেজিস্ট্রেশন → ৭ দিনের Trial → `admin.html`।
- **Manager:** অ্যাডমিন `👥 Team` ট্যাব থেকে তৈরি করে; ৯টি টগল পারমিশন (`canSites`, `canWorkers`, `canAssign`, `canAttendance`, `canLedgerView`, `canLedgerWrite`, `canReports`, `canAlerts`, `canQRHoliday`)।
  - **রিয়েল-টাইম রিভোক:** অ্যাডমিন পারমিশন তুলে নিলে বা Suspend করলে ম্যানেজার সাথে সাথে লগআউট হয়ে যায় (`watchManagerAccess()`)।
  - ম্যানেজার নিজে পারমিশন বাড়াতে/কমাতে পারে না; `deleted` ও Restoration শুধু অ্যাডমিন করতে পারে।
- **Worker:** WhatsApp + ৪–৬ ডিজিটের PIN (ডিফল্ট `1234`, ফর্ম থেকে পরিবর্তনযোগ্য)। লগইনে Firebase Anonymous Auth + `localStorage`।

### ডিভাইস বাইন্ডিং ও ফোন লক (Anti-Fraud)
- **Device Fingerprint:** ব্রাউজারের UA, ভাষা, স্ক্রিন, টাইমজোন, প্ল্যাটফর্ম মিলিয়ে SHA-256 `deviceId`।
- **এক ওয়ার্কার = এক ডিভাইস (`trustedDeviceId`):** অন্য ফোন থেকে লগইন চেষ্টা করলে ব্লক + `security_logs`-এ `new_device_attempt`।
- **Single Active Device:** `isLoggedIn` + `activeDeviceId`—এক ডিভাইসে লগইন থাকলে অন্য ডিভাইস থেকে লগইন ব্লক।
- **Passkey / Phone Lock (WebAuthn):** প্রথমবার "Enable Phone Lock" দিয়ে ফোনের ফিঙ্গারপ্রিন্ট/ফেস/স্ক্রিন লক সেট করা যায়। এরপর `index.html`-এ শুধু "🔓 Unlock with Phone Lock" বাটন দেখায়; WhatsApp+PIN ফর্ম লুকানো থাকে এবং ওই ডিভাইসে PIN দিয়ে লগইন ব্লক।
- **সেশন স্থায়ী:** `setPersistence(LOCAL)` + Auto-Logout বন্ধ; ইউজার Logout না চাপা পর্যন্ত সেশন থাকে। Logout-এ শুধু `workerId` ও `deviceLock` মোছে, `deviceId` ও `workerPasskeyId` থাকে।

---

## 🗄️ Firestore ডেটা মডেল (Collections)

### ১. `tenants`
```js
{
  tenantId, name, ownerName, email, phone, whatsapp,
  plan: "trial|starter|basic|pro|enterprise",
  sitesLimit, workersLimit, status: "active",
  trialExpiresAt, expiresAt, uniqueSuffix,
  createdAt, updatedAt
}
```

### ২. `users`
```js
{
  uid, email, name, whatsapp, role: "super_admin|admin|manager",
  tenantId, tenantName,
  permissions: { canSites, canWorkers, canAssign, canAttendance,
                 canLedgerView, canLedgerWrite, canReports, canAlerts, canQRHoliday },
  active, createdBy, createdAt
}
```

### ৩. `workers`
```js
{
  name, whatsapp, workerType, salaryType, rate, pin,
  fullHr, halfHr, quarterHr, otHr, shiftTime,
  imageUrl, active, joinedAt, updatedAt, tenantId,
  verifyOverride: { qr: "default|on|off", selfie: "default|on|off" },
  // Security
  trustedDeviceId, deviceRegisteredAt, deviceLockEnabled,
  passkeyCredentialId, lastLoginDevice, lastLoginAt,
  isLoggedIn, activeDeviceId,
  // Soft Delete
  deleted: false, deletedAt, deletedBy, restoredAt
}
```

### ৪. `sites`
```js
{ name, address, lat, lng, radius, imageUrl, createdAt, updatedAt, tenantId,
  deleted: false, deletedAt, deletedBy, restoredAt }
```

### ৫. `assignments`
```js
{ workerId, siteId, assignedAt, tenantId }
```

### ৬. `attendance`
```js
{
  workerId, siteId, date, startTime, endTime, durationMin,
  status: "present|half|quarter|absent|holiday|pending",
  manual, createdAt, updatedAt, whatsapp (optional), tenantId,
  autoClosed: true/false, autoClosedAt
}
```
> রানিং কাজ: `startTime` আছে কিন্তু `endTime` নেই → গণনায় বাদ, ক্যালেন্ডারে `⏳`।  
> ১৬ ঘণ্টা পার হলে অটো-ক্লোজ (`status: "pending"`, `autoClosed: true`) → অ্যাডমিন Verify না করা পর্যন্ত স্যালারিতে যোগ হবে না।

### ৭. `ledger`
```js
{
  workerId, type: "advance|bonus|payment", amount, date,
  status: "pending|verified", note, createdAt, verifiedAt, whatsapp, tenantId
}
```

### ৮. `settings` (প্রতি টেন্যান্টের আলাদা ডকুমেন্ট: `settings/{tenantId}`)
```js
{ gps, qr, selfie, otRate }
```
এছাড়া `settings/plans` ডকুমেন্টে সুপার অ্যাডমিনের কাস্টম প্ল্যান প্রাইসিং থাকে।

### ৯. `holidays`
```js
{ date, name, paid, tenantId }
```

### ১০. `rate_history`
```js
{ workerId, effectiveDate, newRate, createdAt }
```

### ১১. `qr_codes`
```js
{ siteId, date, code, createdAt, tenantId }
```

### ১২. `emergencies`
```js
{
  workerId, workerName, whatsapp, siteName, tenantId,
  reason: "Accident|Medical|Fire|Threat|Other", note,
  lat, lng, voiceBase64 (15s WebM/Opus),
  time, status: "pending|resolved", resolvedAt
}
```

### ১৩. `security_logs`
```js
{ workerId, workerName, whatsapp, event, deviceId, timestamp, status: "unread|read", tenantId }
```

### ১৪. `subscription_requests`
```js
{
  tenantId, tenantName, email, whatsapp,
  plan, duration, amount, utr, screenshotUrl,
  status: "pending|approved|rejected", rejectReason,
  createdAt, reviewedAt, reviewedBy
}
```

### ১৫. `subscription_history`
```js
{ tenantId, plan, duration, amount, utr, startAt, endAt, approvedAt, approvedBy }
```

### ১৬. `audit_logs`
```js
{ tenantId, actorId, actorName, actorRole, action, target, details, timestamp }
```

---

## ⚙️ মূল ফিচারসমূহ (Key Features)

### ১. Multi-Tenant Data Isolation
- সব ডকুমেন্টে `tenantId`; সব কোয়েরিতে `.where("tenantId", "==", TID())`।
- `TID()` হেল্পার `localStorage.getItem("tenantId")` রিটার্ন করে।
- সাইট/ওয়ার্কারের ডুপ্লিকেট চেকও `tenantId` স্কোপে।

### ২. Subscription & Manual UPI Payment Flow
- **প্ল্যান:** Trial (৭ দিন, ১ সাইট/৫ ওয়ার্কার), Starter, Basic, Pro, Enterprise (সুপার অ্যাডমিন `settings/plans` থেকে দাম/লিমিট এডিট করতে পারে)।
- **ডিউরেশন:** Monthly / Quarterly / Half-Yearly / Yearly।
- **Unique Amount (স্মার্ট):** `(Base − 1) + (WhatsApp-এর শেষ ২ ডিজিট / 100)`। যেমন ₹299 ও `...64` → **₹298.64**; `...87` → **₹298.87**। এতে প্রতিটি টেন্যান্টের পেমেন্ট আলাদা করে চেনা যায়।
- **UPI QR + Direct App:** ডায়নামিক `upi://pay` QR + GPay/PhonePe/Paytm বাটন (`UPI_ID` `firebase-config.js`-এ হার্ডকোড)।
- **প্রুফ সাবমিশন:** UTR + স্ক্রিনশট (ImgBB) → `subscription_requests` (`pending`)।
- **Super Admin Approve:** Expiry বাড়ে (আগের মেয়াদ শেষ না হলে সেখান থেকে), `subscription_history`-তে রেকর্ড।
- **লিমিট এনফোর্সমেন্ট:** সাইট/ওয়ার্কার যোগের আগে `sitesLimit`/`workersLimit` চেক; সীমা ছাড়ালে আপগ্রেড করার অ্যালার্ট।
- **Expiry কাউন্টডাউন:** বড় ৪-ঘরের `Days : Hours : Mins : Secs` টাইমার; ৭ দিনের কম হলে কমলা, ৩ দিনের কম হলে লাল, শেষ হলে `EXPIRED`। ৩ দিন আগে থেকেই উপরে ব্যানার।

### ৩. Geo-Fencing (কঠোর)
- Start, Stop, QR Scan ও Selfie—সব বাটনেই রেডিয়াস চেক (`dist > radius` হলে ব্লক)।
- বাইরে থেকে জোর করে `scanQR()`/`uploadSelfie()` কল করলেও ভেতরের `getLiveGeoStatus()` আটকে দেয়।
- স্ক্যানার খোলা থাকলে ওয়ার্কার বাইরে গেলে অটো-স্টপ ও সতর্কবার্তা।
- `window._lastKnownDist` ফলব্যাক; GPS না পেলে `confirm()` দিয়ে স্টপ করার সুযোগ (ডেডলক এড়াতে)।
- GPS এরর হলে ৩০ সেকেন্ড পর অটো-রিট্রাই (`timeout: 15000, maximumAge: 5000`)।

### ৪. Shift Time ও Attendance Rules
- প্রতিটি ওয়ার্কারের জন্য `fullHr`, `halfHr`, `quarterHr`, `otHr`, `shiftTime`।
- শিফটের আগে Start বাটন নিষ্ক্রিয়।
- Stop Work চাপলে কাজের সময় অনুযায়ী Full/Half/Quarter/Absent হিসাব করে কাস্টম মডালে কনফার্মেশন।

### ৫. ১৬-ঘণ্টা Stale Session Auto-Close
- `startTime` আছে, `endTime` নেই এবং `now − startTime ≥ 16h` হলে সিস্টেম অটো-ক্লোজ করে (`endTime = startTime + 16h`, `durationMin = 960`)।
- `status = "pending"`, `autoClosed = true`—অ্যাডমিন ম্যানুয়ালি Present/Half/Quarter/Absent ঠিক করবেন।
- ওয়ার্কার ও অ্যাডমিন ক্যালেন্ডারে `⏳` (হলুদ) দেখায়; Present/Earned-এ গণনা হয় না যতক্ষণ অ্যাডমিন Verify না করেন।
- নাইট শিফটের ওয়ার্কারদের জন্য এটি উপযোগী (23:59-এ ক্লোজ না করে ১৬ ঘণ্টা পূর্ণ হওয়ায় ক্লোজ)।
- অটো-ক্লোজ হলেই `security_logs`-এ `stale_session_auto_closed` রেকর্ড; পরের দিন Start বাটন সক্রিয় হয়।

### ৬. Salary Calculation + Rate History
- Monthly: `Daily Rate = Monthly / Days in Month`
- Daily: `Daily Rate = Rate`
- Hourly: `Daily Rate = Rate × 8`
- Earned = `Present + Half×0.5 + Quarter×0.25` (প্রতিদিনের সঠিক রেট `rate_history` থেকে)
- Overtime: `durationMin > otHr` হলে অতিরিক্ত সময় × OT Rate
- Closing = `Earned + Bonus + OT − Advance − Paid`
- **Net Payable স্মার্ট লেবেল:** Worker-এ নেগেটিভ হলে "You Owe" (লাল), অ্যাডমিনে "Recoverable" (অ্যাম্বার)।

### ৭. Worker Dashboard
- **Month Navigator:** `◀ Month Year ▶` + `📍 Current Month` — অতীতের যেকোনো মাসের হিসাব।
- **ক্যালেন্ডার:** Present (সবুজ ✓), Half (বেগুনি ½), Quarter (কমলা ¼), Absent (লাল ✗), Holiday (নীল 🎉), Running/Pending (হলুদ ⏳), Today (হলুদ ●)।
- **Salary Summary:** Closing Balance, Advance Taken, Total Earned, Present Days, Rate + **Monthly Net** ও **Total Outstanding** আলাদা বক্স + **Recovery Progress Bar**।
- **Report Period:** Monthly / Quarterly / Yearly স্লিপ জেনারেট + Print/PDF, Share।
- **Pending Payments:** PIN দিয়ে Accept করলে `ledger` verified হয় ও হিসাবে যুক্ত হয়।

### ৮. Admin Smart Reports
- Period: Monthly / Yearly / Custom Range; Worker: Searchable Custom Dropdown (নাম/WhatsApp সার্চ)।
- টেবিল: Name, Days, Earned, Adv, Bonus, Net (Recoverable/Payable)।
- Export: 🖨 Print (সাদা ব্যাকগ্রাউন্ড), 📄 PDF, 📊 CSV, 📤 Share।

### ৯. Manager Delegation & Audit Trail
- অ্যাডমিন `👥 Team` ট্যাবে ম্যানেজার তৈরি ও পারমিশন টগল করে।
- ম্যানেজার লগইন করলে শুধু অনুমোদিত ট্যাব দেখে; প্রতিটি অ্যাকশনে `hasPerm()` গার্ড।
- প্রতিটি কাজ `logAudit()` দিয়ে `audit_logs`-এ রেকর্ড হয় (কে, কখন, কী)।
- অ্যাডমিন `📜 Activity` ট্যাব থেকে Audit Trail ও Trash দেখতে পারে।

### ১০. Soft Delete & Recovery (Trash)
- ওয়ার্কার/সাইট ডিলিট করলে `deleted: true`, `deletedBy`, `deletedAt` সেট হয় (হার্ড ডিলিট নয়)।
- `loadWorkers()`/`loadSites()`-এ `if(x.deleted === true) return;` থাকায় লিস্ট/ড্রপডাউনে দেখায় না।
- ডিলিটেড ওয়ার্কার লগইন ব্লক (`w.deleted === true`)।
- অ্যাডমিন `📜 Activity → Trash` থেকে এক ক্লিকে `♻️ Restore` করতে পারে (`deleted: false`)।

### ১১. Panic Button + Voice Recording
- PANIC চাপলে কাস্টম মডাল: কারণ (`Accident/Medical/Fire/Threat/Other`), নোট, এবং ১৫ সেকেন্ডের ভয়েস রেকর্ডিং (`MediaRecorder`, Base64)।
- লোকেশন (lat/lng) ও সাইটের নামসহ `emergencies`-এ সেভ।
- অ্যাডমিন প্যানেলে ১৫ সেকেন্ড পরপর চেক; নতুন Panic এলে বিপ শব্দ + Alerts মডালে 📞 Call, 🗺️ Map, 🔊, ✅ Resolve বাটন।

### ১২. Alerts & Security Logs
- `🚨 Alerts` বাটনে unread `security_logs` + pending `emergencies`-এর মোট সংখ্যা ব্যাজ।
- মডালে প্রতিটি লগের পাশে `✔ Mark Read` / `✅ Resolve`—ক্লিক করলে ব্যাজ কমে।

### ১৩. Multi-language (i18n) — সম্পূর্ণ নতুন ইঞ্জিন
- **`locales.js`:** ৬টি ভাষা (`bn`, `en`, `hi`, `ur`, `ta`, `te`)—প্রতিটি আলাদা ব্লকে, কোনো কী বাদ নেই।
- **`i18n.js`:** `t(key, vars)` (ভ্যারিয়েবল ইন্টারপোলেশন), `applyTranslations(root)`, `changeLanguage(lang)`।
- **অ্যাট্রিবিউট:** `data-i18n`, `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-html`।
- **RTL:** `ur` সিলেক্ট করলে অটো `dir="rtl"`।
- **Missing Key Warning:** কোনো কী না থাকলে Console-এ `⚠️ Missing i18n key` এবং স্ক্রিনে `[key]` দেখায়।
- **Fallback:** `currentLang` → `bn` → `en`।
- ভাষা বদলালে `languageChanged` ইভেন্ট—ডাইনামিক লিস্ট (Workers/Sites) অটো রি-লোড হয়।

### ১৪. Additional Features
- **Image Crop & Upload:** Cropper.js 400×400 → ImgBB।
- **Daily QR:** সাইট সিলেক্ট করে আজকের QR; ওয়ার্কার স্ক্যান করলে ভেরিফাই।
- **Holiday Management:** তারিখ, নাম, Paid চেকবক্স।
- **Worker PIN:** Settings থেকে সরিয়ে Worker Add/Edit ফর্মে আনা হয়েছে (ইউজার-ফ্রেন্ডলি)।

---

## 🧠 স্মার্ট ফর্মুলা ও লজিক সারসংক্ষেপ

### Unique Subscription Amount
```js
uniqueAmount = (BasePrice - 1) + (parseInt(last2DigitsOfWhatsApp, 10) / 100)
// উদাহরণ: Base 299, WhatsApp ...64 → 298.64
```

### ১৬h Auto-Close
```js
if (startTime && !endTime && (Date.now() - startTime) >= 16*3600*1000) {
  endTime = startTime + 16*3600*1000;
  durationMin = 960;
  status = "pending";
  autoClosed = true;
}
```

### Salary Status Threshold
- `diffHrs >= fullHr` → `present`
- `diffHrs >= halfHr` → `half`
- `diffHrs >= quarterHr` → `quarter`
- অন্যথায় → `absent`

---

## 🐞 সমাধানকৃত গুরুত্বপূর্ণ সমস্যা (Resolved Issues)

1. **`Identifier 'currentLang' has already been declared`:** `app.js`-এ পুরনো `let currentLang` ও পুরনো `changeLanguage`/`applyLanguage` মুছে `i18n.js`-কে একক সোর্স করা হয়েছে।
2. **`Unexpected identifier 'verifyOverride'`:** `addWorker()`-এ `tenantId: TID()`-এর পরে কমা না থাকায় SyntaxError—ঠিক করা হয়েছে।
3. **`await is only valid in async functions`:** `scanQR()` ও অন্যান্য ফাংশনে `async` যোগ করা হয়েছে।
4. **`Html5Qrcode is not defined`:** `worker.html`-এ `https://unpkg.com/html5-qrcode` স্ক্রিপ্ট যোগ করা হয়েছে।
5. **`Cannot set properties of null ('innerHTML')`:** `worker.html`-এ `<div id="workerLedgerList"></div>` যোগ করা হয়েছে।
6. **`tenantId is not defined`:** `checkVerificationSettings()` ও `startWork()`-এ `const tenantId = (currentWorkerData && currentWorkerData.tenantId) || TID() || "";` যোগ করা হয়েছে।
7. **`app.js` দুবার লোড (`app.js` + `app.js?v=2`):** `admin.html` থেকে ডুপ্লিকেট স্ক্রিপ্ট ট্যাগ সরানো হয়েছে।
8. **Worker Salary ০ / Admin-Worker mismatch:** `workerId` + digit-only `whatsapp` fallback এবং `totalEarned` ঠিকভাবে initialize করা হয়েছে।
9. **Running Work Present হিসেবে গণনা:** `startTime && !endTime` ফিল্টার করে বাদ; ক্যালেন্ডারে `⏳`।
10. **Calendar-এ Half/Quarter সবুজ:** `.cal-half` (বেগুনি) ও `.cal-quarter` (কমলা) আলাদা করা হয়েছে।
11. **আজকের Present দিন হলুদ:** ক্যালেন্ডার লুপে `attendanceMap` চেক `i === currentDay`-এর আগে আনা হয়েছে।
12. **Print Blank:** `printSmartReport()` সাদা ব্যাকগ্রাউন্ডের আলাদা উইন্ডো ব্যবহার করে।
13. **Net Payable নেগেটিভ বিভ্রান্তি:** Worker-এ "You Owe" (লাল), Admin-এ "Recoverable" (অ্যাম্বার)।
14. **Worker Edit-এ `otHr`/`shiftTime` error:** Firestore থেকে সরাসরি ডেটা লোড করা হয়।
15. **Geo-Fence শুধু Start-এ ছিল:** এখন Stop, QR, Selfie—সব জায়গায় কঠোরভাবে প্রয়োগ করা হয়েছে।
16. **Subscription Amount-এ `.00` আসা:** `tenantWhatsapp` `tenants/{id}` ডকুমেন্ট থেকেও ফälltback নেওয়া হচ্ছে।
17. **`siteId` ড্রপডাউন ফাঁকা:** `where("tenant Id", ...)`-এর স্পেস/বানান ভুল ঠিক করে `"tenantId"` করা হয়েছে।

---

## 🔥 Firebase Composite Indexes (আবশ্যক)

Firestore → Indexes → Structured:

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

> ইনডেক্স না থাকলে কনসোলের নীল লিংক থেকে এক ক্লিকে তৈরি করা যায়। তৈরি হতে ৫–১০ মিনিট লাগে।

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

> **নিরাপত্তা নোট:** বর্তমানে লগইন করা যেকোনো ইউজার (Anonymous ওয়ার্কারসহ) রিড/রাইট করতে পারে। ভবিষ্যতে আরও কড়া করতে `users/{uid}` থেকে `role` ও `tenantId` মিলিয়ে রুলস লেখা যেতে পারে (যেমন ম্যানেজারকে `users` রাইট থেকে ব্লক করা, ওয়ার্কারকে শুধু নিজের `attendance`/`ledger` আপডেটে সীমাবদ্ধ রাখা)।

---

## 🚀 নতুন ডেভেলপারের জন্য ধাপে ধাপে গাইড

1. **GitHub Pages:** রিপোজিটরি আপলোড → Settings → Pages → Branch `main` → Save।
2. **Firebase Project:** Console → Add Project → Web App → config কপি।
3. **Firebase Auth:** Email/Password ও Anonymous চালু করুন।
4. **Super Admin তৈরি:** Firebase Auth → Users → `SUPER_ADMIN_EMAIL` দিয়ে একটি অ্যাকাউন্ট তৈরি করুন।
5. **Firestore:** Database তৈরি → উপরের Security Rules বসান।
6. **Indexes:** উপরের টেবিল অনুযায়ী তৈরি করুন।
7. **`firebase-config.js`:** Firebase config, `IMGBB_API_KEY`, `SUPER_ADMIN_EMAIL`, `UPI_ID`, `UPI_NAME`, `DEFAULT_PLANS` বসান।
8. **ফাইল লোডিং ক্রম নিশ্চিত করুন:** `firebase-config.js` → `locales.js` → `i18n.js` → `app.js` (একবার)।
9. **প্রথম লগইন ও সেটআপ:**
   - `index.html` → অ্যাডমিন ট্যাব → Super Admin ইমেইল/পাসওয়ার্ড → `superadmin.html`।
   - নতুন অ্যাডমিন রেজিস্ট্রেশন → ৭ দিনের Trial → সাইট যোগ → ওয়ার্কার যোগ (PIN, Rules, Override) → Assign।
   - Settings-এ GPS/QR/Selfie/OT Rate সেট করুন।
   - প্রয়োজনে `👥 Team` থেকে ম্যানেজার তৈরি করুন।
10. **ওয়ার্কার লগইন:** WhatsApp + PIN → প্রথমবার Phone Lock সেটআপ → কাজ শুরু।

---

## 🧪 পরীক্ষার চেকলিস্ট (Testing)

- [ ] Super Admin লগইন → `superadmin.html`; প্ল্যান প্রাইস এডিট ও টেন্যান্ট লিস্ট
- [ ] নতুন অ্যাডমিন রেজিস্ট্রেশন → Trial → লিমিট এনফোর্সমেন্ট
- [ ] Subscription Unique Amount (শেষ ২ ডিজিট অনুযায়ী `.64`/`.87`) + QR + UPI App + UTR/স্ক্রিনশট
- [ ] Super Admin Approve → Expiry বাড়া + Countdown টাইমার
- [ ] ম্যানেজার তৈরি + পারমিশন টগল; পারমিশন তুলে নিলে সাথে সাথে লগআউট
- [ ] Audit Trail-এ ম্যানেজারের প্রতিটি কাজ রেকর্ড
- [ ] Soft Delete (Worker/Site) → Trash → Restore; ডিলিটেড ওয়ার্কার লগইন ব্লক
- [ ] Worker Passkey/Phone Lock; অন্য ডিভাইসে লগইন ব্লক; Single Active Device
- [ ] Geo-Fence: রেডিয়াসের বাইরে Start/Stop/QR/Selfie ব্লক
- [ ] ১৬h Auto-Close → `⏳ Pending` → অ্যাডমিন Verify → স্যালারিতে যোগ
- [ ] Worker ক্যালেন্ডার রঙ, Month Navigator, Recovery Bar, Salary Slip (You Owe/Net Payable)
- [ ] Smart Reports: Monthly/Yearly/Custom + Searchable Worker + Print/PDF/CSV/Share
- [ ] Panic Button → কারণ + ভয়েস রেকর্ডিং → অ্যাডমিনে বিপ শব্দ + Call/Map/Play/Resolve
- [ ] Alerts ব্যাজ Mark Read/Resolve-এ কমা
- [ ] ৬টি ভাষা (bn/en/hi/ur/ta/te) সিলেক্ট করলে পুরো UI + ডাইনামিক লিস্ট বদলানো; উর্দুতে RTL

---

## ⚠️ গুরুত্বপূর্ণ নোট (ভবিষ্যতের জন্য)

- **ডুপ্লিকেট গ্লোবাল ভেরিয়েবল নয়:** `currentLang`, `viewingMonth`, `map` ইত্যাদি একবারই ডিক্লেয়ার হবে (`i18n.js` বনাম `app.js` সংঘর্ষ এড়াতে)।
- **`app.js` একবারই লোড:** কোনো `app.js?v=2` ডুপ্লিকেট রাখবেন না।
- **Dynamic রেন্ডারে `t()` ব্যবহার:** নতুন কোডে hardcoded বাংলা/ইংরেজি না লিখে সবসময় `t("key")` ব্যবহার করুন এবং নতুন কী ৬টি ভাষার ব্লকেই যোগ করুন।
- **Console-এ Missing Key চেক:** `console.log(Object.keys(LOCALES.bn).filter(k => !LOCALES.ur[k]))`—যে ভাষায় কী বাদ আছে তা সাথে সাথে ধরা পড়বে।
- **রানিং/পেন্ডিং কাজ:** `startTime && !endTime` বা `autoClosed`/`status === "pending"` কখনো Present/Earned-এ গণনা হবে না।
- **লেজার কোয়েরিতে `date <= monthEnd`** রাখা হয়েছে যাতে ভবিষ্যতের ডেটা না ঢোকে।
- **Worker প্যানেলে `workerLedgerList`:** `worker.html`-এ `<div id="workerLedgerList" style="display:none;"></div>` রাখা আছে—না থাকলে `loadWorkerLedger` null এরর দেয়।
- **Firebase Anonymous Users:** লগআউটে `signOut()` না করে শুধু `workerId`/`deviceLock` মোছা হয়, যাতে অপ্রয়োজনীয় নতুন Anonymous UID না তৈরি হয়। প্রয়োজনে পুরনো Anonymous UID Firebase Console থেকে ডিলিট করা যায়।

---

## 🗺️ ভবিষ্যৎ রোডম্যাপ (Roadmap)

- [ ] Site-level Verification Override
- [ ] Monthly Trend Graph ও Worker Ranking
- [ ] Automated Monthly Report সেভ (`reports` collection)
- [ ] WhatsApp/SMS অটো-রিপোর্ট (Cloud Function)
- [ ] Firestore Rules-এ কঠোর Role-based Access (Manager/Worker সীমাবদ্ধতা)
- [ ] FCM Push Notification (পেন্ডিং পেমেন্ট/ইমার্জেন্সি)
- [ ] Invoice/Receipt PDF জেনারেট (Subscription Approve হলে)

---

## 📄 লাইসেন্স

এই প্রজেক্টটি ব্যক্তিগত/ছোট ব্যবসায়িক ব্যবহারের জন্য উন্মুক্ত। পুনঃবিতরণ বা বাণিজ্যিক ব্যবহারের আগে নিজ দায়িত্বে যাচাই করুন।

---

## 🙏 কৃতজ্ঞতা

Firebase, Leaflet, OpenStreetMap, ImgBB, Cropper.js, qrserver.com, Html5Qrcode, WebAuthn/Passkey API, MediaRecorder API
