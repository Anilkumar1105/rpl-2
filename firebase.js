import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA_oglDeVO48bU2McAqm4AMjqKe89XhTVM",
  authDomain: "rpl-2-439fd.firebaseapp.com",
  projectId: "rpl-2-439fd",
  storageBucket: "rpl-2-439fd.firebasestorage.app",
  messagingSenderId: "193617916220",
  appId: "1:193617916220:web:14d46e09bc7357104cee39",
  measurementId: "G-ZZ9R903XD6"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Persistent IndexedDB cache shared by tabs on the same browser/device.
// This improves repeat visits and offline resilience; it does NOT eliminate
// billable reads from independent devices or active server listeners.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
export const firebaseConfigured = true;

// Backward-compatible export for registration.js builds using the older flag name.
export const isFirebaseConfigured = firebaseConfigured;
