# Attendance & Payroll Management App (Contractor/Labour)

এটি একটি সম্পূর্ণ ফ্রি (Free) ওয়েব-বেজড অ্যাটেনডেন্স এবং স্যালারি ম্যানেজমেন্ট অ্যাপ। কোনো পেইড API বা সার্ভার ছাড়া এটি GitHub Pages এবং Firebase-এর ফ্রি প্ল্যানে চলার জন্য ডিজাইন করা হয়েছে।

## 🛠️ টেক স্ট্যাক (Tech Stack)
*   **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6)
*   **Hosting:** GitHub Pages
*   **Database & Auth:** Firebase Firestore (Free Plan)
*   **Image Hosting:** ImgBB API (Free)
*   **Map:** Leaflet.js (OpenStreetMap)
*   **QR Code:** api.qrserver.com

## 🔐 অথেনটিকেশন (Authentication)
*   **Admin:** Firebase Email/Password Auth। শুধুমাত্র অ্যাডমিন প্যানেলে লগইন করতে পারে।
*   **Worker:** WhatsApp নাম্বার + ৪ ডিজিটের PIN (ডিফল্ট 1234)। ওয়ার্কার প্রথমবার লগইন করলে Firebase Anonymous Auth ব্যবহার করে সেশন ধরে রাখা হয়।

## 📂 ফাইল স্ট্রাকচার
*   `index.html` - লগইন পেজ (ওয়ার্কার এবং অ্যাডমিন লগইন অপশন আলাদা)।
*   `admin.html` - অ্যাডমিন ড্যাশবোর্ড (Sites, Workers, Assign, Attendance, Salary, Ledger, Holidays, QR, Settings)।
*   `worker.html` - ওয়ার্কার ড্যাশবোর্ড (ম্যাপ, Start/Stop, ক্যালেন্ডার, স্যালারি সামারি, পেমেন্ট)।
*   `app.js` - অ্যাপের সমস্ত মূল লজিক (ডেটাবেস রিড/রাইট, ক্যালকুলেশন)।
*   `firebase-config.js` - Firebase এবং ImgBB API key কনফিগারেশন।
*   `translations.js` - (ভবিষ্যতে বহুভাষিক সমর্থনের জন্য)।

## 🗄️ Firestore ডেটা মডেল (Collections)
1.  **`workers`**: `{ name, whatsapp, workerType, salaryType, rate, pin, fullHr, halfHr, quarterHr, otHr, shiftTime, imageUrl }`
2.  **`sites`**: `{ name, address, lat, lng, radius, imageUrl }`
3.  **`assignments`**: `{ workerId, siteId, assignedAt }`
4.  **`attendance`**: `{ workerId, siteId, date, startTime, endTime, durationMin, status, manual }`
5.  **`ledger`**: `{ workerId, type (advance/bonus/payment), amount, date, status (pending/verified), note }`
6.  **`settings`**: `{ gps: bool, qr: bool, selfie: bool, otRate: number }`
7.  **`holidays`**: `{ date, name, paid: bool }`

## ⚙️ মূল ফিচারসমূহ (Key Features)
*   **Geo-Fencing:** অ্যাডমিন সাইটের রেডিয়াস (যেমন ১০০ মিটার) সেট করে দেন। ওয়ার্কার সেই রেডিয়াসের বাইরে থাকলে "Start Work" বাটন কাজ করে না।
*   **Shift Time:** অ্যাডমিন নির্দিষ্ট করে দেন কাজ শুরুর সময় (যেমন সকাল ৯টা)। এর আগে বাটন চাপলে কাজ শুরু হবে না।
*   **Image Crop & Upload:** ক্যামেরা বা গ্যালারি থেকে ছবি এনে Cropper.js দিয়ে ৪০০x৪০০ পিক্সেলে ক্রপ করে ImgBB-তে আপলোড হয়।
*   **Anti-Fraud:** ওয়ার্কার Stop Work চাপলে সিস্টেম তার কাজের সময় হিসাব করে (Full, Half, Quarter, Absent) কনফার্মেশন মেসেজ দেখায়। ভুল টাচ প্রতিরোধে Custom Modal ব্যবহার করা হয়েছে।
*   **Salary Calculation (কোডে বিদ্যমান):**
    *   Monthly Salary / Days in Month = Daily Rate
    *   Total Earned = (Present Days + Half*0.5 + Quarter*0.25) * Daily Rate
    *   Closing Balance = Total Earned + Bonus - Advance - Paid
*   **Worker Ledger & Verification:** অ্যাডমিন টাকা (Advance/Bonus) দিলে ওয়ার্কারের ফোনে "Pending" মেসেজ যায়। ওয়ার্কার তার PIN দিয়ে Accept করলে তা "Verified" হয় এবং হিসাবে যুক্ত হয়।

## 🐞 বর্তমানে যে সমস্যাটি আছে (Known Issue)
বর্তমানে ওয়ার্কার প্যানেলে **Present Days এবং Total Earned** ০ দেখাচ্ছে। এর মূল কারণ হলো ডেটাবেসে `workerId` এবং `attendance` কালেকশনের `workerId` মিলছে না (হয়তো ডুপ্লিকেট ওয়ার্কার তৈরি হয়েছে)। 

**সমাধানের উপায় (নতুন ডেভেলপারের জন্য):**
`app.js`-এর `loadCalendarAndSalary` ফাংশনে `attendance` ডেটা খোঁজার সময় `workerId` ফিল্টার বাদ দিয়ে শুধু `date` ফিল্টার করতে হবে। এরপর `.forEach` লুপের ভেতরে `data.workerId === workerId || data.whatsapp === currentWorkerData.whatsapp` চেক করে ফিল্টার করতে হবে। 

## 🚀 নতুন ডেভেলপারের জন্য নির্দেশনা
১. GitHub-এ কোড আপলোড করুন এবং GitHub Pages চালু করুন।
২. Firebase Console-এ Firestore Rules `if request.auth != null;` সেট করুন।
৩. Firestore-এ `attendance` কালেকশনের জন্য `workerId` (Ascending) এবং `date` (Ascending) কম্পোজিট ইনডেক্স তৈরি করুন।
৪. `firebase-config.js`-এ নিজের Firebase ও ImgBB key বসিয়ে নিন।
