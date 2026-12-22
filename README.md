# 📋 Attendance & Payroll Management App (Contractor / Labour)

এটি একটি সম্পূর্ণ **ফ্রি (Free) ওয়েব-বেজড অ্যাটেনডেন্স, স্যালারি, লেজার ও স্মার্ট রিপোর্ট ম্যানেজমেন্ট অ্যাপ**। কোনো পেইড API বা সার্ভার ছাড়া এটি **GitHub Pages** এবং **Firebase Free Plan**-এ চলার জন্য ডিজাইন করা হয়েছে। মোবাইল ও ডেস্কটপ—দুই জায়গায়ই রেসপন্সিভভাবে কাজ করে।

---

## 🛠️ টেক স্ট্যাক (Tech Stack)

| উপাদান | প্রযুক্তি |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES6) |
| Hosting | GitHub Pages |
| Database & Auth | Firebase Firestore (Free Plan) + Firebase Auth |
| Image Hosting | ImgBB API (Free) |
| Map | Leaflet.js + OpenStreetMap |
| Image Cropper | Cropper.js |
| QR Code | api.qrserver.com |
| QR Scanner | Html5Qrcode |

---

## 📂 ফাইল স্ট্রাকচার

| ফাইল | কাজ |
|---|---|
| `index.html` | লগইন পেজ (Admin Email/Password ও Worker WhatsApp+PIN আলাদা) |
| `admin.html` | অ্যাডমিন ড্যাশবোর্ড (সব ট্যাব ও মডাল) |
| `worker.html` | ওয়ার্কার ড্যাশবোর্ড (ম্যাপ, Start/Stop, ক্যালেন্ডার, স্যালারি, পেমেন্ট) |
| `app.js` | সমস্ত মূল লজিক (ডেটাবেস, হিসাব, রিপোর্ট, ভেরিফিকেশন) |
| `firebase-config.js` | Firebase ও ImgBB API key |
| `translations.js` | বহুভাষিক সাপোর্ট (ভবিষ্যতের জন্য) |
| `style.css` | গ্লোবাল স্টাইল |

---

## 🔐 অথেনটিকেশন (Authentication)

- **Admin:** Firebase Email/Password Auth। শুধু অ্যাডমিন প্যানেলে লগইন করতে পারে।
- **Worker:** WhatsApp নাম্বার + ৪ ডিজিটের PIN (ডিফল্ট `1234`)। প্রথমবার লগইনে Firebase Anonymous Auth সেশন ধরে রাখে (`localStorage.workerId`)।
- **Logout:** হেডার থেকে Logout বাটন।

---

## 🗄️ Firestore ডেটা মডেল (Collections)

### 1. `workers`
```js
{
  name, whatsapp, workerType, salaryType, rate, pin,
  fullHr, halfHr, quarterHr, otHr, shiftTime,
  imageUrl, active, joinedAt, updatedAt,
  verifyOverride: { qr: "default|on|off", selfie: "default|on|off" }
}
```

### 2. `sites`
```js
{ name, address, lat, lng, radius, imageUrl, createdAt, updatedAt }
```

### 3. `assignments`
```js
{ workerId, siteId, assignedAt }
```

### 4. `attendance`
```js
{
  workerId, siteId, date, startTime, endTime, durationMin,
  status: "present|half|quarter|absent|holiday",
  manual, createdAt, updatedAt, whatsapp (optional)
}
```
> রানিং কাজ: `startTime` আছে কিন্তু `endTime` নেই → গণনায় বাদ, ক্যালেন্ডারে `⏳` দেখায়।

### 5. `ledger`
```js
{
  workerId, type: "advance|bonus|payment", amount, date,
  status: "pending|verified", note, createdAt, verifiedAt, whatsapp (optional)
}
```

### 6. `settings/global`
```js
{ gps, qr, selfie, otRate }
```

### 7. `holidays`
```js
{ date, name, paid }
```

### 8. `rate_history`
```js
{ workerId, effectiveDate, newRate, createdAt }
```

### 9. `qr_codes`
```js
{ siteId, date, code, createdAt }
```

### 10. `emergencies`
```js
{ workerId, time, status }
```

---

## ⚙️ মূল ফিচারসমূহ (Key Features)

### ১. Geo-Fencing
- অ্যাডমিন সাইটের lat/lng ও radius (যেমন ১০০ মিটার) সেট করেন।
- ওয়ার্কার রেডিয়াসের বাইরে থাকলে Start Work বাটন নিষ্ক্রিয় থাকে।
- Leaflet ম্যাপে লাল বৃত্ত ও নিজের লোকেশন মার্কার দেখায়।
- "Go to Site" বাটনে Google Maps ডিরেকশন ওপেন হয়।

### ২. Shift Time
- অ্যাডমিন ওয়ার্কারের জন্য শিফট শুরুর সময় (যেমন `09:00`) সেট করেন।
- শিফটের আগে Start Work চাপলে কাজ শুরু হয় না, মেসেজ দেখায়।

### ৩. Image Crop & Upload
- ক্যামেরা বা গ্যালারি থেকে ছবি → Cropper.js দিয়ে ৪০০×৪০০ px → ImgBB-তে আপলোড।
- সাইটের ছবি ও ওয়ার্কারের প্রোফাইল ছবি আলাদা।

### ৪. Anti-Fraud (Stop Work Confirmation)
- Stop Work চাপলে কাজের সময় দেখে Full / Half / Quarter / Absent হিসাব করে কাস্টম মডালে কনফার্মেশন দেখায়।
- ভুল টাচ প্রতিরোধে কাস্টম মডাল (ব্রাউজারের `confirm()` নয়)।

### ৫. Attendance Rules (Per Worker)
- অ্যাডমিন প্রতিটি ওয়ার্কারের জন্য সেট করেন:
  - `fullHr` (ডিফল্ট 8)
  - `halfHr` (ডিফল্ট 4)
  - `quarterHr` (ডিফল্ট 2)
  - `otHr` (OT শুরুর ঘণ্টা, ডিফল্ট 8)
  - `shiftTime` (ডিফল্ট 09:00)
- কাজের সময় অনুযায়ী স্ট্যাটাস অটো-নিরূপণ হয়।

### ৬. Global + Per-Worker Verification Override (নতুন)
- **GPS:** সবসময় Global (Admin Settings অনুযায়ী) — ওয়ার্কার ফর্মে আলাদা অপশন নেই।
- **QR ও Selfie:** প্রতিটি ওয়ার্কারের জন্য আলাদা সেট করা যায়:
  - `Use Global` — গ্লোবাল সেটিং মানবে
  - `Force ON` — বাধ্যতামূলক চালু (গ্লোবাল OFF থাকলেও)
  - `Force OFF` — সম্পূর্ণ বন্ধ (গ্লোবাল ON থাকলেও)
- `startWork()` ও `checkVerificationSettings()`-এ ৩-স্টেট লজিক বসানো আছে।

### ৭. Salary Calculation (Monthly/Daily/Hourly + Rate History)
- Monthly: `Daily Rate = Monthly / Days in Month`
- Daily: `Daily Rate = Rate`
- Hourly: `Daily Rate = Rate × 8`
- Earned = `Present + Half×0.5 + Quarter×0.25` (প্রতিটি দিনের সঠিক রেট `rate_history` থেকে)
- Overtime: `durationMin > otHr` হলে অতিরিক্ত সময় × OT Rate
- Closing = `Earned + Bonus + OT − Advance − Paid`

### ৮. Worker Ledger & Verification
- অ্যাডমিন Advance/Bonus/Payment যোগ করলে `status: "pending"` থাকে।
- ওয়ার্কারের ফোনে Pending অনুরোধ আসে; PIN দিয়ে Accept করলে `verified` হয়।
- Verified হলেই কেবল হিসাবে যুক্ত হয়।

### ৯. Rate History (নতুন)
- ওয়ার্কারের বেতন পরিবর্তন করলে `effectiveDate` সহ `rate_history`-এ সেভ হয়।
- পুরনো দিনের হিসাব পুরনো রেটেই হয়, নতুন দিনে নতুন রেট।

### ১০. Worker Dashboard (নতুনতর)
- **Month Navigator:** `◀ Month Year ▶` + `📍 Current Month` — অতীতের যেকোনো মাসের ক্যালেন্ডার ও হিসাব দেখা যায়।
- **ক্যালেন্ডার:** Present (সবুজ ✓), Half (বেগুনি ½), Quarter (কমলা ¼), Absent (লাল ✗), Holiday (নীল 🎉), Running (হলুদ ⏳), Today (হলুদ ●)।
- **রানিং কাজ:** Present/Earned-এ গণনা হয় না, শুধু ক্যালেন্ডারে ⏳ দেখায়।
- **Salary Summary:**
  - Present Days, Total Earned, Advance Taken
  - **Closing Balance:** Due হলে লাল (বকেয়া), পজিটিভ হলে সবুজ
  - **Monthly Net** ও **Total Outstanding** আলাদা বক্স
  - **Recovery Progress Bar:** Advance Adjusted (₹recovered / ₹advance) + %
- **Payment History** ও **Pending Payments** (Accept বাটন)
- **Salary Slip Modal:** Print/PDF, Share, "You Owe / Net Payable" ডাইনামিক লেবেল ও রঙ
- **Report Period:** Monthly / Quarterly / Yearly রিপোর্ট জেনারেট
- **PANIC Button:** ইমার্জেন্সি অ্যালার্ট `emergencies` কালেকশনে পাঠায়

### ১১. Admin Smart Reports (নতুন)
- **Period Type:** Monthly / Yearly / Custom Range
- **Worker Selector:** Searchable Custom Dropdown (নাম বা WhatsApp দিয়ে সার্চ)
- **All Workers টেবিল:** Name, Days, Earned, Adv, Bonus, Net (Recoverable/Payable লেবেল ও রঙ)
- **Individual Worker ফিল্টার**
- **Export:**
  - 🖨 Print — সাদা ব্যাকগ্রাউন্ডে প্রিন্ট-ফ্রেন্ডলি রিপোর্ট
  - 📄 PDF — Print-to-PDF ডায়ালগ
  - 📊 CSV — Excel/Sheets-এ খোলার জন্য `.csv`
  - 📤 Share — টেক্সট শেয়ার
- **Recoverable / Payable** অ্যাডমিনের দৃষ্টিতে: নেগেটিভ = অ্যাম্বার (Recoverable), পজিটিভ = সবুজ (Payable)

### ১২. Admin Calendar
- Monthly Calendar-এ যেকোনো দিনে ক্লিক করে Present/Half/Quarter/Absent/Holiday সেট/এডিট করা যায়।
- Manual Attendance ফর্মও আছে।

### ১৩. Holiday Management
- তারিখ, নাম, Paid চেকবক্স সহ ছুটি যোগ ও ডিলিট।

### ১৪. Daily QR Code
- সাইট সিলেক্ট করে আজকের QR তৈরি; QR স্ক্যান করে ওয়ার্কার ভেরিফাই করে।

### ১৫. Settings
- Global: GPS Required, QR Required, Selfie Required, OT Rate।
- Reset Worker PIN।

### ১৬. Multi-language
- বাংলা, English, हिन्दी, اردو, தமிழ், తెలుగు (ড্রপডাউন) — `translations.js` ভিত্তিক।

---

## 🧠 স্মার্ট লজিক সারসংক্ষেপ

### ওয়ার্কারের হিসাব (Worker Panel)
| উপাদান | উৎস | রঙ/লেবেল |
|---|---|---|
| Present Days | attendance (completed only) | নীল |
| Total Earned | rate_history + status | অ্যাম্বার |
| Advance Taken | ledger (verified) | লাল |
| Closing Balance | Earned + Bonus + OT − Adv − Paid | Due হলে লাল, নাহলে সবুজ |
| Monthly Net | শুধু দেখানো মাসের হিসাব | লাল/সবুজ |
| Total Outstanding | সব মাস মিলিয়ে (monthEnd পর্যন্ত) | লাল/সবুজ |
| Recovery Bar | recovered/advance % | অ্যাম্বার→সবুজ |

### অ্যাডমিনের হিসাব (Smart Reports)
| Column | অর্থ |
|---|---|
| Days | Present + Half×0.5 + Quarter×0.25 |
| Earned | রেট হিস্ট্রি অনুযায়ী মোট আয় |
| Adv | Verified Advance |
| Bonus | Verified Bonus |
| Net | Earned + Bonus + OT − Adv − Paid |
| Recoverable | Net < 0 → অ্যাম্বার |
| Payable | Net ≥ 0 → সবুজ |

---

## 🐞 সমাধানকৃত সমস্যা (Resolved Issues)

1. **Worker Salary ০ দেখানো:** `totalEarned` initialization-এর আগে ব্যবহারের কারণে `ReferenceError` হচ্ছিল; ফাংশন পুনর্গঠন করা হয়েছে।
2. **Admin-Worker হিসাব mismatch:** `workerId` + `whatsapp` (digit-only) ম্যাচিং যোগ করা হয়েছে।
3. **Running Work Present হিসেবে গণনা:** `startTime && !endTime` ফিল্টার করে বাদ দেওয়া হয়েছে।
4. **Calendar-এ Half/Quarter সবুজ:** আলাদা `.cal-half` (বেগুনি) ও `.cal-quarter` (কমলা) ক্লাস যোগ করা হয়েছে।
5. **আজকের Present দিন হলুদ দেখানো:** ক্যালেন্ডার লুপে `attendanceMap` চেক `i === currentDay`-এর আগে আনা হয়েছে।
6. **Composite Index Error:** Firebase Console-এ index তৈরি (নিচে দেখুন)।
7. **HTML DOM ভাঙা (Smart Reports সব ট্যাবে):** `</section>` ট্যাগ সঠিক স্থানে বসিয়ে Salary ট্যাব আলাদা করা হয়েছে।
8. **Print Blank:** প্রিন্ট-ফ্রেন্ডলি সাদা রিপোর্ট উইন্ডো (`printSmartReport`) যোগ করা হয়েছে।
9. **Net Payable নেগেটিভ বিভ্রান্তি:** Worker-এ "You Owe" (লাল), Admin-এ "Recoverable" (অ্যাম্বার)।
10. **Worker Form-এ otHr/shiftTime এরর:** Firestore থেকে সরাসরি লোড করে প্যারামিটার-নির্ভরতা সরানো হয়েছে।

---

## 🔥 Firebase Indexes (আবশ্যক)

Firestore → Indexes → Composite:

| Collection | Fields | Scope |
|---|---|---|
| `assignments` | `workerId` ↑, `assignedAt` ↓ | Collection |
| `attendance` | `workerId` ↑, `date` ↑ | Collection |
| `attendance` | `date` ↑ (single-field, auto) | Collection |
| `ledger` | `workerId` ↑, `createdAt` ↓ | Collection |
| `ledger` | `date` ↑ (single-field, auto) | Collection |
| `rate_history` | `workerId` ↑, `effectiveDate` ↑ | Collection |

> ইনডেক্স ছাড়া query ফেল করে `The query requires an index` এরর দেয়।

---

## 🔐 Firestore Security Rules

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

> **নিরাপত্তা নোট:** ভবিষ্যতে admin-only write ও worker নিজের ডেটা সীমিত করতে আরও কড়া রুলস লেখা যায় (যেমন `workers` ডকুমেন্টে admin claim চেক)।

---

## 🚀 নতুন ডেভেলপারের জন্য ধাপে ধাপে গাইড

1. **GitHub Pages:** রিপোজিটরি আপলোড → Settings → Pages → Branch `main` → Save।
2. **Firebase Project:** Console → Add Project → Web App যোগ → config কপি।
3. **Firebase Auth:** Email/Password ও Anonymous চালু।
4. **Firestore:** Database তৈরি (Production mode), তারপর উপরের Security Rules বসান।
5. **Indexes:** উপরের টেবিল অনুযায়ী কম্পোজিট ইনডেক্স তৈরি করুন (অথবা কনসোলের লিংক থেকে এক ক্লিকে)।
6. **`firebase-config.js`:** নিজের Firebase config ও `IMGBB_API_KEY` বসান।
7. **Admin তৈরি:** Firebase Auth-এ একটি Email/Password ইউজার তৈরি করুন।
8. **প্রথম সেটআপ:**
   - Sites ট্যাবে সাইট যোগ করুন (ম্যাপে পিন বসিয়ে)।
   - Workers ট্যাবে ওয়ার্কার যোগ করুন (WhatsApp, Rate, Rules, Override)।
   - Assign ট্যাবে ওয়ার্কার-সাইট অ্যাসাইন করুন (বা Worker ফর্মের Quick Assign)।
   - Settings-এ GPS/QR/Selfie/OT Rate সেট করুন।
9. **ওয়ার্কার লগইন:** WhatsApp + PIN `1234`।

---

## 🧪 পরীক্ষার চেকলিস্ট (Testing)

- [ ] Admin লগইন ও সব ট্যাব আলাদাভাবে কাজ করে
- [ ] Smart Reports: Monthly/Yearly/Custom + Worker Search + Print/PDF/CSV/Share
- [ ] Worker: ক্যালেন্ডার রঙ (Present/Half/Quarter/Absent/Holiday/Running)
- [ ] Worker: Month Navigator (◀ ▶, Current Month)
- [ ] Worker: Present Days/Total Earned/Closing/Recovery Bar সঠিক
- [ ] Worker: Slip-এ "You Owe / Net Payable" লেবেল ও রঙ
- [ ] Stop Work কনফার্মেশন মডাল
- [ ] Geo-fence ও Shift Time ব্লক
- [ ] QR/Selfie Global + Per-Worker Override (Force ON/OFF)
- [ ] Advance Accept (PIN) → ledger verified → হিসাবে যুক্ত
- [ ] PANIC Button → `emergencies` ডকুমেন্ট

---

## ⚠️ গুরুত্বপূর্ণ নোট

- `workerId` ম্যাচিংয়ে সবসময় `whatsapp` digit-only fallback আছে (পুরনো ডুপ্লিকেট নিরাপত্তা)।
- রানিং কাজ (`startTime && !endTime`) কখনো Present/Earned-এ গণনা হয় না।
- লেজার কোয়েরিতে `date <= monthEnd` ফিল্টার রাখা হয়েছে (ভবিষ্যতের ডেটা যেন না ঢোকে)।
- পুরনো `loadSalarySummary`/`viewSalaryDetail` ফাংশনগুলো এখনো `app.js`-এ থাকতে পারে, কিন্তু UI থেকে ব্যবহৃত হয় না (Smart Reports প্রধান)।
- Worker প্যানেলের `workerLedgerList` এলিমেন্ট না থাকলে `loadWorkerLedger` null এরর দিতে পারে—`worker.html`-এ `<div id="workerLedgerList"></div>` রাখা ভালো।

---

## 🗺️ ভবিষ্যৎ রোডম্যাপ (Roadmap)

- [ ] Site-level Verification Override
- [ ] Monthly Trend Graph (প্রতি মাসের Earned তুলনা)
- [ ] Automated Monthly Report সেভ (`reports` কালেকশন)
- [ ] Worker Ranking (সর্বাধিক কাজ)
- [ ] WhatsApp/SMS অটো-রিপোর্ট (Cloud Function)
- [ ] GPS Force ON/OFF override (ঐচ্ছিক)
- [ ] FCM Push Notification (পেন্ডিং পেমেন্ট/ইমার্জেন্সি)

---

## 📄 লাইসেন্স

এই প্রজেক্টটি ব্যক্তিগত/ছোট ব্যবসায়িক ব্যবহারের জন্য উন্মুক্ত। পুনঃবিতরণ বা বাণিজ্যিক ব্যবহারের আগে নিজ দায়িত্বে যাচাই করুন।

---

## 🙏 কৃতজ্ঞতা

- Firebase, Leaflet, OpenStreetMap, ImgBB, Cropper.js, qrserver.com, Html5Qrcode
