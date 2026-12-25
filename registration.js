import { db, firebaseConfigured } from "./firebase.js";
import {
  addDoc, collection, doc, getDoc, serverTimestamp, setDoc, writeBatch, runTransaction
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const MAX_IMAGE_BYTES = 350 * 1024; // Keep Base64 document safely below Firestore's 1 MiB document limit.
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// All times are India Standard Time (UTC+05:30).
const VOLLEYBALL_FEE_INCREASE_AT = new Date("2026-12-26T00:00:00+05:30").getTime();
const REGISTRATION_CLOSES_AT = new Date("2026-12-28T00:00:00+05:30").getTime();
const isRegistrationClosed = () => Date.now() >= REGISTRATION_CLOSES_AT;
const isVolleyballFeeIncreased = () => Date.now() >= VOLLEYBALL_FEE_INCREASE_AT;

function showError(id, message) {
  const el = $(id);
  el.textContent = message;
  el.classList.remove("d-none");
}
function clearError(id) { const el = $(id); if (el) { el.textContent = ""; el.classList.add("d-none"); } }
function showModal(id) { bootstrap.Modal.getOrCreateInstance($(id)).show(); }
function setBusy(button, busy, label) {
  button.disabled = busy;
  button.innerHTML = busy ? '<span class="spinner-border spinner-border-sm me-2"></span>Submitting...' : label;
}
function clean(value) { return String(value ?? "").trim(); }

async function loadPublicSettings() {
  if (!firebaseConfigured) return {};
  try {
    const snap = await getDoc(doc(db, "siteSettings", "public"));
    return snap.exists() ? snap.data() : {};
  } catch (error) {
    console.warn("Could not load public payment settings:", error);
    return {};
  }
}

function readImage(file, maxDimension, quality) {
  return new Promise((resolve, reject) => {
    if (!file || !ALLOWED_TYPES.includes(file.type)) return reject(new Error("Please select a JPG, PNG or WebP image."));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Selected file is not a valid image."));
      image.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (dataUrl.length > MAX_IMAGE_BYTES * 1.38) {
          dataUrl = canvas.toDataURL("image/jpeg", Math.max(.45, quality - .15));
        }
        if (dataUrl.length > MAX_IMAGE_BYTES * 1.38) return reject(new Error("Image is too large after compression. Choose a smaller image."));
        resolve(dataUrl);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function previewInput(inputId, previewId, dimension = 600) {
  const input = $(inputId);
  if (!input) return;
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    const preview = $(previewId);
    if (!file) { preview.classList.add("d-none"); return; }
    try {
      const dataUrl = await readImage(file, dimension, .72);
      preview.src = dataUrl;
      preview.classList.remove("d-none");
    } catch (err) {
      input.value = "";
      preview.classList.add("d-none");
      alert(err.message);
    }
  });
}

function registrationCode(prefix, docId) {
  return `${prefix}-${docId.slice(-8).toUpperCase()}`;
}

async function transactionClaimId(transactionId) {
  // Hash the normalized transaction reference so the claim document ID is safe.
  // The Firestore rule allows create only; existing claims cannot be overwritten.
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure transaction validation requires HTTPS or localhost. Please reopen the site using Live Server.");
  }
  const normalized = transactionId.trim().toLowerCase();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function initPlayerForm() {
  const form = $("playerForm");
  if (!form) return;
  previewInput("playerPhoto", "photoPreview", 720);
  const settings = await loadPublicSettings();
  // QR images are stored separately in siteAssets to keep the public settings
  // document small and avoid Firestore's 1 MiB document-size limit.
  async function loadAsset(assetId){
    try{
      const assetSnap=await getDoc(doc(db,"siteAssets",assetId));
      return assetSnap.exists()?assetSnap.data().dataUrl||null:null;
    }catch(error){
      console.warn(`Could not load ${assetId} QR asset:`,error);
      return null;
    }
  }
  const [cricketQr,volleyballQr]=await Promise.all([loadAsset("cricketQr"),loadAsset("volleyballQr")]);
  const category = $("category");
  const submitButton = $("submitPlayer");
  const requestedCategory = new URLSearchParams(location.search).get("category");
  if (["cricket", "volleyball"].includes(requestedCategory)) category.value = requestedCategory;

  function getRegistrationFee(value) {
    if (value === "cricket") return Number(settings.cricketRegistrationFee ?? 200);
    if (value === "volleyball") {
      const baseFee = Number(settings.volleyballRegistrationFee ?? 150);
      return baseFee + (isVolleyballFeeIncreased() ? 50 : 0);
    }
    return 0;
  }

  function updateRegistrationStatus() {
    const closed = isRegistrationClosed();
    if (submitButton) {
      submitButton.disabled = closed;
      submitButton.innerHTML = closed ? 'REGISTRATION CLOSED' : 'SUBMIT PLAYER REGISTRATION <i class="bi bi-arrow-right"></i>';
    }
    if (closed) {
      category.disabled = true;
      showError("formError", "Registrations for both Cricket and Volleyball are closed. The final deadline was 28 December 2026 at 12:00 AM IST (midnight).");
    } else {
      clearError("formError");
    }
  }

  function updatePayment() {
    const value = category.value;
    const isCricket = value === "cricket";
    const fee = getRegistrationFee(value);
    $("feeAmount").textContent = value ? `₹${fee.toLocaleString("en-IN")}` : "Select a category";
    const cricketSideFee = $("sideCricketFee");
    const volleyballSideFee = $("sideVolleyballFee");
    if (cricketSideFee) cricketSideFee.textContent = `₹${getRegistrationFee("cricket").toLocaleString("en-IN")}`;
    if (volleyballSideFee) volleyballSideFee.textContent = `₹${getRegistrationFee("volleyball").toLocaleString("en-IN")}`;
    const volleyballOption = category.querySelector('option[value="volleyball"]');
    if (volleyballOption) volleyballOption.textContent = `Volleyball – ₹${getRegistrationFee("volleyball").toLocaleString("en-IN")}`;
    const qr = isCricket ? cricketQr : volleyballQr;
    const instructions = isCricket ? settings.cricketPaymentInstructions : settings.volleyballPaymentInstructions;
    $("paymentInstructions").textContent = instructions || "Please scan the official QR code and pay the exact registration fee. If no QR is displayed, contact the club admin before paying.";
    if (qr && /^data:image\/(png|jpeg|webp);base64,/.test(qr)) {
      $("paymentQr").src = qr;
      $("paymentQr").classList.remove("d-none");
      $("qrPlaceholder").classList.add("d-none");
    } else {
      $("paymentQr").classList.add("d-none");
      $("qrPlaceholder").classList.remove("d-none");
    }
  }
  category.addEventListener("change", updatePayment);
  updatePayment();
  updateRegistrationStatus();
  // Refresh the price at the exact 12:00 AM IST fee-change boundary and close the form at deadline.
  const scheduleRefresh = window.setInterval(() => {
    updatePayment();
    updateRegistrationStatus();
    if (isRegistrationClosed()) window.clearInterval(scheduleRefresh);
  }, 1000);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError("formError");
    if (isRegistrationClosed()) {
      updateRegistrationStatus();
      return;
    }
    if (!form.reportValidity()) return;
    if (!firebaseConfigured) return showError("formError", "Firebase is not configured yet. Add your Firebase Web App settings in firebase.js before accepting registrations.");
    const button = $("submitPlayer");
    setBusy(button, true, "SUBMIT PLAYER REGISTRATION");
    try {
      const name = clean($("fullName").value);
      const jerseyNumber = Number($("jerseyNumber").value);
      const jerseySize = clean($("jerseySize").value);
      const selectedCategory = category.value;
      const mobile = clean($("mobile").value).replace(/\D/g, "");
      const village = clean($("village").value);
      const transactionId = clean($("transactionId").value);
      if (!/^\d{10}$/.test(mobile)) throw new Error("Enter a valid 10-digit mobile number.");
      if (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 999) throw new Error("Enter a valid jersey number from 0 to 999.");
      if (!["XS","S","M","L","XL","XXL","XXXL"].includes(jerseySize)) throw new Error("Please select a jersey size.");
      if (!transactionId) throw new Error("Enter the payment transaction ID.");
      const photoFile = $("playerPhoto").files[0];
      const proofFile = $("paymentScreenshot").files[0];
      if (!photoFile || !proofFile) throw new Error("Upload both the player photo and payment screenshot.");
      const [playerPhotoData, paymentProofData] = await Promise.all([
        readImage(photoFile, 720, .72),
        readImage(proofFile, 1000, .65)
      ]);
      // Images are kept in separate documents, not embedded in the player record.
      const photoRef = await addDoc(collection(db, "playerImages"), {
        dataUrl: playerPhotoData, contentType: playerPhotoData.slice(5, playerPhotoData.indexOf(";")), category: selectedCategory, createdAt: serverTimestamp(), visibility: "pending"
      });
      const proofRef = await addDoc(collection(db, "paymentProofs"), {
        dataUrl: paymentProofData, contentType: paymentProofData.slice(5, paymentProofData.indexOf(";")), category: selectedCategory, createdAt: serverTimestamp()
      });
      // Recalculate at submit time so a form left open across midnight uses the new fee.
      const fee = getRegistrationFee(selectedCategory);
      if (isRegistrationClosed()) throw new Error("Registrations for both games are closed. The deadline was 28 December 2026 at 12:00 AM IST (midnight).");
      const playerRef = doc(collection(db, "players"));
      const claimId = await transactionClaimId(transactionId);
      const claimRef = doc(db, "registrationClaims", claimId);
      const prefix = selectedCategory === "cricket" ? "RGM-CR" : "RGM-VB";
      const publicRegistrationId = registrationCode(prefix, playerRef.id);
      // Atomically allocate a registration sequence so simultaneous registrations
      // cannot be assigned to the same slot. Every 10 registrations starts a new set.
      const counterRef = doc(db, "registrationCounters", selectedCategory);
      await runTransaction(db, async (tx) => {
        const counterSnap = await tx.get(counterRef);
        const nextSequence = (counterSnap.exists() ? Number(counterSnap.data().totalRegistered || 0) : 0) + 1;
        const setNumber = Math.ceil(nextSequence / 10);
        const setPosition = ((nextSequence - 1) % 10) + 1;
        tx.set(counterRef, { category: selectedCategory, totalRegistered: nextSequence, updatedAt: serverTimestamp() });
        tx.set(claimRef, {
          category: selectedCategory,
          transactionIdNormalized: transactionId.toLowerCase(),
          playerId: playerRef.id,
          createdAt: serverTimestamp()
        });
        tx.set(playerRef, {
          registrationId: publicRegistrationId,
          name, nameLower: name.toLowerCase(), jerseyNumber, jerseySize, category: selectedCategory,
          mobile, village, imageDocumentId: photoRef.id, paymentProofDocumentId: proofRef.id,
          transactionId, transactionIdNormalized: transactionId.toLowerCase(),
          registrationFee: fee, registrationStatus: "PENDING", auctionStatus: "UPCOMING",
          registrationSequence: nextSequence, setNumber, setPosition,
          createdAt: serverTimestamp()
        });
      });
      $("generatedId").textContent = publicRegistrationId;
      form.reset();
      $("photoPreview").classList.add("d-none");
      updatePayment();
      showModal("successModal");
    } catch (error) {
      console.error("Player registration failed:", error);
      showError("formError", error.message || "Registration could not be submitted. Please try again.");
    } finally {
      setBusy(button, false, "SUBMIT PLAYER REGISTRATION");
    }
  });
}

async function initOwnerForm() {
  const form = $("ownerForm");
  if (!form) return;
  previewInput("teamLogo", "logoPreview", 500);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError("ownerError");
    if (!form.reportValidity()) return;
    if (!firebaseConfigured) return showError("ownerError", "Firebase is not configured yet. Add your Firebase Web App settings in firebase.js before accepting applications.");
    const button = $("submitOwner");
    setBusy(button, true, "SUBMIT OWNER APPLICATION");
    try {
      const ownerName = clean($("ownerName").value);
      const mobile = clean($("ownerMobile").value).replace(/\D/g, "");
      const email = clean($("ownerEmail").value);
      const village = clean($("ownerVillage").value);
      const teamName = clean($("teamName").value);
      const category = $("ownerCategory").value;
      if (!/^\d{10}$/.test(mobile)) throw new Error("Enter a valid 10-digit mobile number.");
      let logoDocumentId = null;
      const logoFile = $("teamLogo").files[0];
      if (logoFile) {
        const logoDataUrl = await readImage(logoFile, 500, .7);
        const logoRef = await addDoc(collection(db, "teamLogos"), { dataUrl: logoDataUrl, category, createdAt: serverTimestamp(), visibility: "pending" });
        logoDocumentId = logoRef.id;
      }
      const ownerRef = await addDoc(collection(db, "owners"), {
        ownerName, mobile, email: email || null, village, proposedTeamName: teamName,
        category, logoDocumentId, approvalStatus: "PENDING", createdAt: serverTimestamp()
      });
      $("ownerGeneratedId").textContent = registrationCode("RGM-OWN", ownerRef.id);
      form.reset();
      $("logoPreview").classList.add("d-none");
      showModal("ownerSuccessModal");
    } catch (error) {
      console.error("Owner application failed:", error);
      showError("ownerError", error.message || "Application could not be submitted. Please try again.");
    } finally {
      setBusy(button, false, "SUBMIT OWNER APPLICATION");
    }
  });
}

initPlayerForm();
initOwnerForm();
