import { db, firebaseConfigured } from "./firebase.js";
import { collection, doc, getDoc, getDocs, limit, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
$("year").textContent = new Date().getFullYear();

function toast(message) {
  $("toastMessage").textContent = message;
  if (window.bootstrap) bootstrap.Toast.getOrCreateInstance($("appToast")).show();
}

function setText(id, value) { const el = $(id); if (el && value !== undefined && value !== null) el.textContent = value; }

async function loadPublicSettings() {
  if (!firebaseConfigured) {
    console.info("Firebase not configured. Showing default homepage settings.");
    return;
  }
  try {
    const settingsSnap = await getDoc(doc(db, "siteSettings", "public"));
    if (settingsSnap.exists()) {
      const settings = settingsSnap.data();
      setText("cricketFee", `₹${Number(settings.cricketRegistrationFee ?? 200).toLocaleString("en-IN")}`);
      setText("volleyballFee", `₹${Number(settings.volleyballRegistrationFee ?? 150).toLocaleString("en-IN")}`);
      setText("auctionStatus", settings.publicAuctionMessage || "Auction updates will appear here.");
      let logoDataUrl = settings.logoDataUrl || null;
      try { const logoSnap = await getDoc(doc(db, "siteAssets", "logo")); if (logoSnap.exists()) logoDataUrl = logoSnap.data().dataUrl; } catch (e) { console.warn("Logo asset unavailable", e); }
      if (logoDataUrl) {
        $("brandLogo").src = logoDataUrl;
        $("brandLogo").classList.remove("d-none");
        $("brandFallback").classList.add("d-none");
      }
    }
    const [cricket, volleyball] = await Promise.all([
      getDocs(query(collection(db, "players"), where("category", "==", "cricket"), where("registrationStatus", "==", "APPROVED"), limit(500))),
      getDocs(query(collection(db, "players"), where("category", "==", "volleyball"), where("registrationStatus", "==", "APPROVED"), limit(500)))
    ]);
    setText("statCricket", cricket.size.toLocaleString("en-IN"));
    setText("statVolleyball", volleyball.size.toLocaleString("en-IN"));
  } catch (error) {
    console.error("Homepage data could not be loaded:", error);
    toast("Live data is temporarily unavailable. Please try again later.");
  }
}

loadPublicSettings();
