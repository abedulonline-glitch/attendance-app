// ============ FIREBASE CONFIG ============
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDtB0LfAYhew04OYai_98XdhFO0JvViTpA",
  authDomain: "attendance-app-f1923.firebaseapp.com",
  projectId: "attendance-app-f1923",
  storageBucket: "attendance-app-f1923.firebasestorage.app",
  messagingSenderId: "121025973116",
  appId: "1:121025973116:web:e7095d6699398d7f9db2f9",
  measurementId: "G-QZZBJV8JXM"
};

const IMGBB_API_KEY = "493904e927fb86161e0a4944d5b28de6";

// Firebase Initialize
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();

// ============ MULTI-TENANT & PAYMENT CONFIG ============
// ⚠️ এই ইমেইলটি Firebase Auth-এ তৈরি করুন — এটিই Super Admin
const SUPER_ADMIN_EMAIL = "tajmarble18@gmail.com";   // 👈 এখানে আপনার সুপার অ্যাডমিন ইমেইল বসান

// ⚠️ আপনার UPI ID ও ব্যবসার নাম (কোডে হার্ডকোড — নিরাপদ)
const UPI_ID = "9851713487@ybl";                 // 👈 এখানে আপনার আসল UPI ID বসান
const UPI_NAME = "ABEDUL MALLICK";                        // 👈 ব্যবসার নাম

// ডিফল্ট প্ল্যান (Super Admin পরে বদলাতে পারবে)
const DEFAULT_PLANS = {
  trial:      { name: "Trial",      sitesLimit: 1,   workersLimit: 5,   priceMonthly: 0,    trialDays: 7, fieldWorkerLimit: 0,  fieldWorkerRatePerMonth: 0,  fuelRatePerKm: 6 },
  starter:    { name: "Starter",    sitesLimit: 2,   workersLimit: 10,  priceMonthly: 299,  trialDays: 0, fieldWorkerLimit: 0,  fieldWorkerRatePerMonth: 49, fuelRatePerKm: 6 },
  basic:      { name: "Basic",      sitesLimit: 5,   workersLimit: 30,  priceMonthly: 599,  trialDays: 0, fieldWorkerLimit: 2,  fieldWorkerRatePerMonth: 49, fuelRatePerKm: 6 },
  pro:        { name: "Pro",        sitesLimit: 10,  workersLimit: 70,  priceMonthly: 999,  trialDays: 0, fieldWorkerLimit: 5,  fieldWorkerRatePerMonth: 39, fuelRatePerKm: 6 },
  enterprise: { name: "Enterprise", sitesLimit: 999, workersLimit: 999, priceMonthly: 1999, trialDays: 0, fieldWorkerLimit: 20, fieldWorkerRatePerMonth: 29, fuelRatePerKm: 6 }
};
