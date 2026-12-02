// এখানে আপনার Firebase config বসান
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
