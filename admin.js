import {auth,db} from "./firebase.js";
import {onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {collection,doc,getDoc,getDocs,query,where,documentId,addDoc,updateDoc,setDoc,deleteDoc,serverTimestamp,runTransaction,writeBatch,orderBy,limit} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const $=id=>document.getElementById(id);let admin=null,role=null,activeCategory=null,players=[],teams=[],sets=[];
const catLabel=c=>c==="cricket"?"Cricket":"Volleyball";
function alertAdmin(msg){$("adminAlert").textContent=msg;$("adminAlert").classList.remove("d-none");}
function money(n){return "₹"+Number(n||0).toLocaleString("en-IN");}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function canManage(c){return role==="super"||role===c;}
onAuthStateChanged(auth,async user=>{if(!user){location.href="./admin-login.html";return;}try{const s=await getDoc(doc(db,"admins",user.uid));if(!s.exists()||!s.data().active||!["cricket","volleyball","super"].includes(s.data().role)){await signOut(auth);location.href="./admin-login.html";return;}admin=user;role=s.data().role;activeCategory=role==="super"?"cricket":role;if(role==="super"){$("setsCategorySelect").style.display="";$("setsCategorySelect").value=activeCategory;}$("adminRole").textContent=role.toUpperCase()+" ADMIN";$("adminWelcome").textContent=`Signed in as ${user.email||user.uid}`;await refreshAll();await loadSettingsIntoForm();}catch(e){console.error(e);alertAdmin("Unable to verify admin permissions: "+e.message);}});
$("logoutBtn").onclick=()=>signOut(auth);
$("refreshBtn").onclick=refreshAll;
async function refreshAll(){if(!admin)return;try{const [pSnap,tSnap,oSnap,sSnap]=await Promise.all([getDocs(query(collection(db,"players"),where("category","==",activeCategory))),getDocs(query(collection(db,"teams"),where("category","==",activeCategory))),getDocs(query(collection(db,"owners"),where("category","==",activeCategory))),getDocs(query(collection(db,"auctionSets"),where("category","==",activeCategory)))]);players=pSnap.docs.map(d=>({id:d.id,...d.data()}));teams=tSnap.docs.map(d=>({id:d.id,...d.data()}));sets=sSnap.docs.map(d=>({id:d.id,...d.data()}));await syncAutomaticSets();renderPlayers();renderTeams();renderOwners(oSnap.docs.map(d=>({id:d.id,...d.data()})));renderSets();updateStats();populateAuction();}catch(e){console.error(e);alertAdmin("Data load failed. Check Firestore rules and indexes: "+e.message);}}
async function syncAutomaticSets(){
  // Existing sets are the source of truth. Never auto-create or silently
  // recreate a set that an admin has deleted.
  const activeSets=sets.filter(s=>!s.deleted);
  for(const set of activeSets){
    const members=players.filter(p=>Number(p.setNumber)===Number(set.sequence));
    const ids=members.map(p=>p.id);
    const oldIds=Array.isArray(set.playerIds)?set.playerIds:[];
    if(ids.length!==oldIds.length||ids.some((id,i)=>id!==oldIds[i])){
      await updateDoc(doc(db,"auctionSets",set.id),{playerIds:ids,playerCount:ids.length,updatedAt:serverTimestamp()});
      set.playerIds=ids;set.playerCount=ids.length;
    }
  }
}
function updateStats(){const pending=players.filter(p=>p.registrationStatus==="PENDING").length,approved=players.filter(p=>p.registrationStatus==="APPROVED"&&p.active!==false).length,sold=players.filter(p=>p.auctionStatus==="SOLD").length;$("pendingCount").textContent=pending;$("approvedCount").textContent=approved;$("teamCount").textContent=teams.length;$("soldCount").textContent=sold;}
function renderPlayers(){const search=($("playerSearch").value||"").toLowerCase();const rows=players.filter(p=>`${p.name} ${p.jerseyNumber}`.toLowerCase().includes(search));$("playersTable").innerHTML=rows.map(p=>`<tr class="${p.active===false?'opacity-50':''}"><td><strong>${escapeHtml(p.name)}</strong><div class="small text-secondary">${escapeHtml(p.registrationId||p.id)}</div></td><td>${p.jerseyNumber??"—"}<div class="small text-secondary">Size: ${escapeHtml(p.jerseySize||"—")}</div></td><td>${catLabel(p.category)}<div class="small text-secondary">Set ${p.setNumber||"—"}</div></td><td>${escapeHtml(p.transactionId||"—")}</td><td><span class="badge ${p.active===false?'text-bg-secondary':p.registrationStatus==="APPROVED"?"text-bg-success":p.registrationStatus==="REJECTED"?"text-bg-danger":"text-bg-warning"}">${p.active===false?'INACTIVE':p.registrationStatus||"PENDING"}</span></td><td class="text-nowrap">${p.registrationStatus==="PENDING"?`<button class="btn btn-sm btn-success me-1" data-approve="${p.id}">Approve</button><button class="btn btn-sm btn-outline-danger me-1" data-reject="${p.id}">Reject</button>`:""}<button class="btn btn-sm btn-outline-info me-1" data-edit-player="${p.id}">Edit</button>${p.active===false?`<button class="btn btn-sm btn-outline-success me-1" data-toggle-player="${p.id}" data-next="true">Activate</button>`:`<button class="btn btn-sm btn-outline-warning me-1" data-toggle-player="${p.id}" data-next="false">Deactivate</button>`}<button class="btn btn-sm btn-outline-danger me-1" data-delete-player="${p.id}">Delete</button><button class="btn btn-sm btn-outline-light me-1" data-proof="${p.id}">Proof</button><button class="btn btn-sm btn-outline-light" data-photo="${p.id}">Photo</button></td></tr>`).join("")||'<tr><td colspan="6">No player registrations found.</td></tr>';document.querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>approvePlayer(b.dataset.approve));document.querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>rejectPlayer(b.dataset.reject));document.querySelectorAll("[data-proof]").forEach(b=>b.onclick=()=>viewProof(b.dataset.proof));document.querySelectorAll("[data-photo]").forEach(b=>b.onclick=()=>viewImage(b.dataset.photo));document.querySelectorAll("[data-edit-player]").forEach(b=>b.onclick=()=>openEditPlayer(b.dataset.editPlayer));document.querySelectorAll("[data-toggle-player]").forEach(b=>b.onclick=()=>setPlayerActive(b.dataset.togglePlayer,b.dataset.next==="true"));document.querySelectorAll("[data-delete-player]").forEach(b=>b.onclick=()=>deletePlayer(b.dataset.deletePlayer));}
function openEditPlayer(id){const p=players.find(x=>x.id===id);if(!p)return;$("editPlayerId").value=id;$("editPlayerName").value=p.name||"";$("editPlayerJersey").value=p.jerseyNumber??"";$("editPlayerSize").value=p.jerseySize||"";$("editPlayerMobile").value=p.mobile||"";$("editPlayerVillage").value=p.village||"";$("editPlayerTransaction").value=p.transactionId||"";$("editPlayerSet").value=p.setNumber||1;$("editPlayerPhoto").value="";bootstrap.Modal.getOrCreateInstance($("editPlayerModal")).show();}
$("editPlayerForm").addEventListener("submit",async e=>{e.preventDefault();const id=$("editPlayerId").value,p=players.find(x=>x.id===id);if(!p)return;const name=$("editPlayerName").value.trim(),jerseyNumber=Number($("editPlayerJersey").value),jerseySize=$("editPlayerSize").value,mobile=$("editPlayerMobile").value.trim(),village=$("editPlayerVillage").value.trim(),transactionId=$("editPlayerTransaction").value.trim(),setNumber=Number($("editPlayerSet").value);if(name.length<2||name.length>70||!Number.isInteger(jerseyNumber)||jerseyNumber<0||jerseyNumber>999||!/^[0-9]{10}$/.test(mobile)||transactionId.length<4||!Number.isInteger(setNumber)||setNumber<1||!jerseySize)return alert("Please check the player details.");try{let imageDocumentId=p.imageDocumentId||null;const photoFile=$("editPlayerPhoto").files?.[0];if(photoFile){const imageData=await compress(photoFile);const imageRef=await addDoc(collection(db,"playerImages"),{dataUrl:imageData,contentType:imageData.slice(5,imageData.indexOf(";")),category:p.category,createdAt:serverTimestamp(),visibility:p.registrationStatus==="APPROVED"?"approved":"pending",updatedBy:admin.uid});imageDocumentId=imageRef.id;}await updateDoc(doc(db,"players",id),{name,jerseyNumber,jerseySize,mobile,village,transactionId,setNumber,imageDocumentId,updatedAt:serverTimestamp(),updatedBy:admin.uid});if(p.registrationStatus==="APPROVED"&&p.active!==false)await setDoc(doc(db,"publicPlayers",id),{name,jerseyNumber,jerseySize,category:p.category,registrationId:p.registrationId||id,imageDocumentId,auctionStatus:p.auctionStatus||"UPCOMING",winningTeamName:p.winningTeamName||null,soldPrice:p.soldPrice||null});bootstrap.Modal.getInstance($("editPlayerModal")).hide();await refreshAll();alert("Player details updated.");}catch(err){alert("Update failed: "+err.message);}});
async function setPlayerActive(id,active){const p=players.find(x=>x.id===id);if(!p)return;if(!confirm(`${active?"Activate":"Deactivate"} ${p.name}?`))return;try{await updateDoc(doc(db,"players",id),{active,activeUpdatedAt:serverTimestamp(),activeUpdatedBy:admin.uid});if(active&&p.registrationStatus==="APPROVED")await setDoc(doc(db,"publicPlayers",id),{name:p.name,jerseyNumber:p.jerseyNumber,jerseySize:p.jerseySize||null,category:p.category,registrationId:p.registrationId||id,imageDocumentId:p.imageDocumentId||null,auctionStatus:p.auctionStatus||"UPCOMING",winningTeamName:p.winningTeamName||null,soldPrice:p.soldPrice||null});else await deleteDoc(doc(db,"publicPlayers",id));await refreshAll();}catch(err){alert("Could not update player status: "+err.message);}}
async function deletePlayer(id){const p=players.find(x=>x.id===id);if(!p)return;if(p.auctionStatus==="SOLD")return alert("This player has been sold in the auction. Deactivate the player instead; do not delete auction history.");if(!confirm(`Permanently delete ${p.name}? This cannot be undone. Payment proof and photo records will be retained for audit.`))return;try{await deleteDoc(doc(db,"players",id));await deleteDoc(doc(db,"publicPlayers",id));await refreshAll();alert("Player record deleted.");}catch(err){alert("Delete failed: "+err.message);}}

$("playerSearch").addEventListener("input",renderPlayers);

$("manualPlayerCategory").value=activeCategory;
$("manualPlayerCategory").onchange=()=>{if(role!=="super")$("manualPlayerCategory").value=role;};
$("manualPlayerForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const category=role==="super"?$("manualPlayerCategory").value:role;
 const name=$("manualPlayerName").value.trim(),jerseyNumber=Number($("manualPlayerJersey").value),
 mobile=$("manualPlayerMobile").value.trim(),jerseySize=$("manualPlayerSize").value,
 setNumber=Number($("manualPlayerSet").value),village=$("manualPlayerVillage").value.trim(),
 photo=$("manualPlayerPhoto").files?.[0];
 if(!["cricket","volleyball"].includes(category)||name.length<2||name.length>70||
    !Number.isInteger(jerseyNumber)||jerseyNumber<0||jerseyNumber>999||
    !/^[0-9]{10}$/.test(mobile)||!jerseySize||!Number.isInteger(setNumber)||setNumber<1||setNumber>100)
   return alert("Please enter valid player details.");
 if(players.some(p=>p.category===category&&Number(p.jerseyNumber)===jerseyNumber&&jerseyNumber!==0))
   return alert("This jersey number is already used in this sport. Please choose another number.");
 if(players.some(p=>p.category===category&&p.mobile===mobile&&p.active!==false))
   return alert("A player with this mobile number already exists in this sport.");
 const submit=e.submitter; if(submit)submit.disabled=true;
 try{
   let imageDocumentId=null;
   if(photo){
     const dataUrl=await compress(photo);
     const imageRef=await addDoc(collection(db,"playerImages"),{dataUrl,contentType:dataUrl.slice(5,dataUrl.indexOf(";")),category,createdAt:serverTimestamp(),visibility:"approved",uploadedByAdmin:admin.uid});
     imageDocumentId=imageRef.id;
   }
   const playerRef=doc(collection(db,"players"));
   const registrationId=`MANUAL-${category.toUpperCase()}-${playerRef.id.slice(0,8).toUpperCase()}`;
   const playerData={name,jerseyNumber,jerseySize,mobile,village,category,setNumber,
     registrationId,transactionId:`MANUAL-${Date.now()}`,registrationFee:0,
     registrationStatus:"APPROVED",auctionStatus:"UPCOMING",active:true,
     imageDocumentId,paymentProofDocumentId:null,createdAt:serverTimestamp(),
     approvedAt:serverTimestamp(),approvedBy:admin.uid,createdByAdmin:admin.uid,
     createdManually:true};
   await setDoc(playerRef,playerData);
   await setDoc(doc(db,"publicPlayers",playerRef.id),{name,jerseyNumber,jerseySize,category,
     registrationId,imageDocumentId,auctionStatus:"UPCOMING",winningTeamId:null,
     winningTeamName:null,soldPrice:null,createdAt:serverTimestamp()});
   if(role==="super")activeCategory=category;
   $("manualPlayerForm").reset();
   $("manualPlayerCategory").value=role==="super"?category:role;
   $("manualPlayerSet").value="1";
   $("manualPlayerFeedback").textContent=`${name} was added to ${catLabel(category)} as an approved upcoming player.`;
   await refreshAll();
 }catch(err){console.error(err);alert("Could not add player: "+err.message);}
 finally{if(submit)submit.disabled=false;}
});

async function approvePlayer(id){try{const player=players.find(p=>p.id===id);await updateDoc(doc(db,"players",id),{registrationStatus:"APPROVED",approvedAt:serverTimestamp(),approvedBy:admin.uid});if(player?.imageDocumentId)await updateDoc(doc(db,"playerImages",player.imageDocumentId),{visibility:"approved"});await setDoc(doc(db,"publicPlayers",id),{name:player.name,jerseyNumber:player.jerseyNumber,jerseySize:player.jerseySize||null,category:player.category,registrationId:player.registrationId||id,imageDocumentId:player.imageDocumentId||null,auctionStatus:player.auctionStatus||"UPCOMING",createdAt:player.createdAt||serverTimestamp()});await refreshAll();}catch(e){alert(e.message);}}
async function rejectPlayer(id){const reason=prompt("Reason for rejection (shown to admins):");if(reason===null)return;try{await updateDoc(doc(db,"players",id),{registrationStatus:"REJECTED",rejectionReason:reason.slice(0,250),rejectedAt:serverTimestamp(),rejectedBy:admin.uid});await deleteDoc(doc(db,"publicPlayers",id));await refreshAll();}catch(e){alert(e.message);}}
async function viewProof(id){const p=players.find(x=>x.id===id);if(!p?.paymentProofDocumentId)return alert("No proof document linked.");try{const s=await getDoc(doc(db,"paymentProofs",p.paymentProofDocumentId));if(!s.exists())return alert("Payment proof not found.");const w=window.open();if(!w)return alert("Allow pop-ups to view payment proof.");w.document.write(`<title>Payment proof</title><img src="${s.data().dataUrl}" style="max-width:100%;height:auto">`);}catch(e){alert("Could not load proof: "+e.message);}}

async function viewImage(id){const p=players.find(x=>x.id===id);if(!p?.imageDocumentId)return alert("No player photo linked.");try{const s=await getDoc(doc(db,"playerImages",p.imageDocumentId));if(!s.exists())return alert("Player photo not found.");const w=window.open();if(!w)return alert("Allow pop-ups to view photo.");w.document.write(`<title>Player photo</title><img src="${s.data().dataUrl}" style="max-width:100%;height:auto">`);}catch(e){alert("Could not load photo: "+e.message);}}
let ownerRecords=[];
function renderOwners(owners){
 ownerRecords=owners;
 $("ownersTable").innerHTML=owners.map(o=>`<tr class="${o.active===false?'opacity-50':''}">
 <td><strong>${escapeHtml(o.ownerName)}</strong><div class="small text-secondary">${escapeHtml(o.proposedTeamName)}</div></td>
 <td>${escapeHtml(o.mobile)}</td><td>${catLabel(o.category)}</td>
 <td><span class="badge ${o.active===false?'text-bg-secondary':o.approvalStatus==="APPROVED"?'text-bg-success':o.approvalStatus==="REJECTED"?'text-bg-danger':'text-bg-warning'}">${o.active===false?'INACTIVE':escapeHtml(o.approvalStatus||"PENDING")}</span></td>
 <td class="text-nowrap">
 ${o.approvalStatus==="PENDING"&&o.active!==false?`<button class="btn btn-sm btn-success me-1" data-approve-owner="${o.id}">Approve</button>`:''}
 <button class="btn btn-sm btn-outline-info me-1" data-edit-owner="${o.id}">Edit</button>
 ${o.active===false?`<button class="btn btn-sm btn-outline-success me-1" data-toggle-owner="${o.id}" data-next="true">Activate</button>`:`<button class="btn btn-sm btn-outline-warning me-1" data-toggle-owner="${o.id}" data-next="false">Deactivate</button>`}
 <button class="btn btn-sm btn-outline-danger" data-delete-owner="${o.id}">Delete</button>
 </td></tr>`).join("")||'<tr><td colspan="5">No owner applications.</td></tr>';
 document.querySelectorAll("[data-approve-owner]").forEach(b=>b.onclick=()=>approveOwner(b.dataset.approveOwner));
 document.querySelectorAll("[data-edit-owner]").forEach(b=>b.onclick=()=>openEditOwner(b.dataset.editOwner));
 document.querySelectorAll("[data-toggle-owner]").forEach(b=>b.onclick=()=>setOwnerActive(b.dataset.toggleOwner,b.dataset.next==="true"));
 document.querySelectorAll("[data-delete-owner]").forEach(b=>b.onclick=()=>deleteOwner(b.dataset.deleteOwner));
}
async function approveOwner(id){
 const o=ownerRecords.find(x=>x.id===id);if(!o)return;
 try{await updateDoc(doc(db,"owners",id),{approvalStatus:"APPROVED",approvedAt:serverTimestamp(),approvedBy:admin.uid});await refreshAll();}
 catch(e){alert("Owner approval failed: "+e.message);}
}
function openEditOwner(id){
 const o=ownerRecords.find(x=>x.id===id);if(!o)return;
 $("editOwnerId").value=id;$("editOwnerName").value=o.ownerName||"";
 $("editOwnerTeam").value=o.proposedTeamName||"";$("editOwnerMobile").value=o.mobile||"";
 bootstrap.Modal.getOrCreateInstance($("editOwnerModal")).show();
}
$("editOwnerForm").addEventListener("submit",async e=>{
 e.preventDefault();const id=$("editOwnerId").value,o=ownerRecords.find(x=>x.id===id);if(!o)return;
 const ownerName=$("editOwnerName").value.trim(),proposedTeamName=$("editOwnerTeam").value.trim(),mobile=$("editOwnerMobile").value.trim();
 if(ownerName.length<2||ownerName.length>70||proposedTeamName.length<2||proposedTeamName.length>80||!/^\\d{10}$/.test(mobile))return alert("Enter a valid owner name, team name and 10-digit mobile number.");
 try{await updateDoc(doc(db,"owners",id),{ownerName,proposedTeamName,mobile,updatedAt:serverTimestamp(),updatedBy:admin.uid});bootstrap.Modal.getInstance($("editOwnerModal")).hide();await refreshAll();alert("Owner details updated.");}
 catch(err){alert("Owner update failed: "+err.message);}
});
async function setOwnerActive(id,active){
 const o=ownerRecords.find(x=>x.id===id);if(!o)return;
 if(!confirm(`${active?"Activate":"Deactivate"} owner ${o.ownerName}?`))return;
 try{await updateDoc(doc(db,"owners",id),{active,activeUpdatedAt:serverTimestamp(),activeUpdatedBy:admin.uid});await refreshAll();}
 catch(e){alert("Could not change owner status: "+e.message);}
}
async function deleteOwner(id){
 const o=ownerRecords.find(x=>x.id===id);if(!o)return;
 if(!confirm(`Permanently delete owner application for ${o.ownerName} (${o.proposedTeamName})? This cannot be undone.`))return;
 try{await deleteDoc(doc(db,"owners",id));await refreshAll();alert("Owner application deleted.");}
 catch(e){alert("Owner deletion failed: "+e.message);}
}
$("teamForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const category=activeCategory,teamName=$("teamName").value.trim(),ownerName=$("teamOwner").value.trim(),ownerMobile=$("teamMobile").value.trim(),logoFile=$("teamLogoFile").files?.[0];
 if(teamName.length<2||teamName.length>80)return alert("Team name must contain 2–80 characters.");
 if(ownerName.length>70)return alert("Owner name must be 70 characters or fewer.");
 if(ownerMobile&&!/^\d{10}$/.test(ownerMobile))return alert("Enter a valid 10-digit owner mobile number.");
 if(teams.some(t=>(t.teamName||"").trim().toLowerCase()===teamName.toLowerCase()))return alert("A team with this name already exists.");
 const maxTeams=category==="volleyball"?8:6;if(teams.length>=maxTeams)return alert(`The ${category} category allows a maximum of ${maxTeams} franchises.`);
 const submit=e.submitter;if(submit)submit.disabled=true;
 try{
  let logoDocumentId=null;
  if(logoFile){const logoData=await compress(logoFile);const logoRef=await addDoc(collection(db,"teamLogos"),{dataUrl:logoData,category,createdAt:serverTimestamp(),visibility:"approved",uploadedBy:admin.uid});logoDocumentId=logoRef.id;}
  const teamRef=doc(collection(db,"teams"));
  const teamData={logoDocumentId,teamName,ownerName,ownerMobile,category,initialPurse:100000,remainingPurse:100000,totalSpent:0,playerIds:[],createdAt:serverTimestamp(),createdBy:admin.uid};
  await setDoc(teamRef,teamData);
  await setDoc(doc(db,"publicTeams",teamRef.id),{teamName,ownerName,category,logoDocumentId,initialPurse:100000,remainingPurse:100000,totalSpent:0,playerIds:[]});
  e.target.reset();await refreshAll();alert(`${teamName} added successfully.`);
 }catch(ex){console.error(ex);alert("Team creation failed: "+ex.message);}
 finally{if(submit)submit.disabled=false;}
});
function renderTeams(){
 $("teamsTable").innerHTML=teams.map(t=>`<tr><td><strong>${escapeHtml(t.teamName)}</strong>${t.logoDocumentId?'<div class="small text-success">Logo uploaded</div>':'<div class="small text-secondary">No logo</div>'}</td><td>${escapeHtml(t.ownerName||"—")}</td><td>${money(t.initialPurse)}</td><td>${money(t.totalSpent)}</td><td>${money(t.remainingPurse)}</td><td class="text-nowrap"><button class="btn btn-sm btn-outline-info me-1" data-edit-team="${t.id}">Edit team</button><button class="btn btn-sm btn-outline-danger" data-delete-team="${t.id}">Delete</button></td></tr>`).join("")||'<tr><td colspan="6">No teams created.</td></tr>';
 document.querySelectorAll("[data-edit-team]").forEach(b=>b.onclick=()=>openEditTeam(b.dataset.editTeam));
 document.querySelectorAll("[data-delete-team]").forEach(b=>b.onclick=()=>deleteTeam(b.dataset.deleteTeam));
}
async function openEditTeam(id){
 const t=teams.find(x=>x.id===id);if(!t)return;
 $("editTeamId").value=id;$("editTeamName").value=t.teamName||"";$("editTeamOwner").value=t.ownerName||"";$("editTeamMobile").value=t.ownerMobile||"";
 $("editTeamLogoFile").value="";$("removeTeamLogo").checked=false;
 const preview=$("editTeamLogoPreview"),status=$("editTeamLogoStatus");preview.removeAttribute("src");status.textContent="No logo uploaded";
 if(t.logoDocumentId){try{const snap=await getDoc(doc(db,"teamLogos",t.logoDocumentId));if(snap.exists()&&snap.data().dataUrl){preview.src=snap.data().dataUrl;status.textContent="Current logo loaded";}else status.textContent="Logo record not found — upload a replacement.";}catch(err){status.textContent="Could not load current logo — you can upload a replacement.";}}
 bootstrap.Modal.getOrCreateInstance($("editTeamModal")).show();
}
$("editTeamLogoFile").addEventListener("change",()=>{
 const f=$("editTeamLogoFile").files?.[0];if(!f)return;
 if(!["image/png","image/jpeg","image/webp"].includes(f.type)){alert("Please choose a PNG, JPG or WEBP logo.");$("editTeamLogoFile").value="";return;}
 const reader=new FileReader();reader.onload=()=>{$("editTeamLogoPreview").src=reader.result;$("editTeamLogoStatus").textContent="New logo selected — save to apply.";};reader.readAsDataURL(f);
});
$("editTeamForm").addEventListener("submit",async e=>{
 e.preventDefault();const id=$("editTeamId").value,t=teams.find(x=>x.id===id);if(!t)return;
 const teamName=$("editTeamName").value.trim(),ownerName=$("editTeamOwner").value.trim(),ownerMobile=$("editTeamMobile").value.trim(),file=$("editTeamLogoFile").files?.[0],removeLogo=$("removeTeamLogo").checked;
 if(teamName.length<2||teamName.length>80)return alert("Team name must contain 2–80 characters.");
 if(ownerName.length>70)return alert("Owner name must be 70 characters or fewer.");
 if(ownerMobile&&!/^\d{10}$/.test(ownerMobile))return alert("Enter a valid 10-digit owner mobile number.");
 if(teams.some(x=>x.id!==id&&(x.teamName||"").trim().toLowerCase()===teamName.toLowerCase()))return alert("Another team already uses this name.");
 if(file&&removeLogo)return alert("Choose either a new logo or remove the logo, not both.");
 const submit=e.submitter;if(submit)submit.disabled=true;
 try{
  let logoDocumentId=t.logoDocumentId||null;
  if(file){const dataUrl=await compress(file);const ref=await addDoc(collection(db,"teamLogos"),{dataUrl,category:activeCategory,createdAt:serverTimestamp(),visibility:"approved",uploadedBy:admin.uid});logoDocumentId=ref.id;}
  else if(removeLogo)logoDocumentId=null;
  const update={teamName,ownerName,ownerMobile,logoDocumentId,updatedAt:serverTimestamp(),updatedBy:admin.uid};
  await updateDoc(doc(db,"teams",id),update);
  await setDoc(doc(db,"publicTeams",id),{teamName,ownerName,ownerMobile,category:activeCategory,logoDocumentId,initialPurse:t.initialPurse??100000,remainingPurse:t.remainingPurse??100000,totalSpent:t.totalSpent??0,playerIds:t.playerIds||[]});
  bootstrap.Modal.getOrCreateInstance($("editTeamModal")).hide();await refreshAll();alert("Team details updated successfully.");
 }catch(err){console.error(err);alert("Team update failed: "+err.message);}
 finally{if(submit)submit.disabled=false;}
});
async function deleteTeam(id){
 const t=teams.find(x=>x.id===id);if(!t)return;
 const members=Array.isArray(t.playerIds)?t.playerIds:[];
 if(members.length||Number(t.totalSpent||0)>0)return alert(`Cannot delete ${t.teamName} because it has auction history or players in its squad. Transfer/remove its players or reverse its auction transactions first. This protects auction records and team purse balances.`);
 if(!confirm(`Permanently delete ${t.teamName} and its public team entry? This cannot be undone. You can then create the team again with a new logo.`))return;
 try{
  const batch=writeBatch(db);batch.delete(doc(db,"teams",id));batch.delete(doc(db,"publicTeams",id));await batch.commit();
  await refreshAll();alert(`${t.teamName} deleted. You can now add the team again.`);
 }catch(err){console.error(err);alert("Team deletion failed: "+err.message);}
}
$("generateSetsBtn").onclick=()=>alert("Existing sets only. Rename, move players, lock/unlock, or delete an existing set. New sets are not generated automatically.");
$("setsCategorySelect").onchange=async()=>{if(role!=="super")return;activeCategory=$("setsCategorySelect").value;await refreshAll();};
$("downloadAllSetsBtn").onclick=()=>downloadSetsPdf(null);
function renderSets(){
 const activeSets=sets.filter(s=>!s.deleted).sort((a,b)=>a.sequence-b.sequence);
 $("setsOutput").innerHTML=activeSets.map(s=>{
  const members=(s.playerIds||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean);
  const title=s.name||`Set ${s.sequence}`;
  return `<div class="p-3 mb-2 rounded border border-secondary"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2"><div><strong>${escapeHtml(title)}</strong><div class="small text-secondary">Original group: Set ${String(s.sequence).padStart(2,"0")}</div></div><span class="badge ${s.completed?"text-bg-success":s.locked?"text-bg-info":"text-bg-warning"}">${s.completed?"COMPLETED":s.locked?"LOCKED":"OPEN"} · ${members.length} players</span><div class="d-flex gap-2"><button class="btn btn-sm btn-outline-success" data-complete-set="${s.id}">${s.completed?"Reopen set":"Mark completed"}</button><button class="btn btn-sm btn-outline-warning" data-download-set="${s.id}"><i class="bi bi-file-earmark-pdf"></i> Download PDF</button><button class="btn btn-sm btn-outline-info" data-rename-set="${s.id}">Rename</button><button class="btn btn-sm btn-outline-info" data-toggle-set="${s.id}">${s.locked?"Unlock":"Lock"}</button><button class="btn btn-sm btn-outline-danger" data-delete-set="${s.id}">Delete set</button></div></div><div class="small text-secondary mt-2">${members.map(p=>`${escapeHtml(p.name)} <button class="btn btn-sm btn-link p-0" data-move-player="${p.id}">Move</button>`).join(" · ")||"No players"}</div></div>`;
 }).join("")||'<p class="text-secondary">No active sets. Existing sets can be managed here; new sets are not created automatically.</p>';
 document.querySelectorAll("[data-download-set]").forEach(b=>b.onclick=()=>downloadSetsPdf(b.dataset.downloadSet));
 document.querySelectorAll("[data-rename-set]").forEach(b=>b.onclick=async()=>{const set=sets.find(x=>x.id===b.dataset.renameSet);if(!set)return;const value=prompt("Enter a display name for this set:",set.name||`Set ${set.sequence}`);if(value===null)return;const name=value.trim();if(name.length<2||name.length>40)return alert("Set name must be between 2 and 40 characters.");try{await updateDoc(doc(db,"auctionSets",set.id),{name,updatedAt:serverTimestamp(),updatedBy:admin.uid});set.name=name;renderSets();populateAuction();}catch(e){alert("Could not rename set: "+e.message);}});
 document.querySelectorAll("[data-delete-set]").forEach(b=>b.onclick=async()=>{const set=sets.find(x=>x.id===b.dataset.deleteSet);if(!set)return;const count=(set.playerIds||[]).length;if(!confirm(`Delete ${set.name||`Set ${set.sequence}`}? ${count} player(s) will become unassigned. This does not delete player registrations.`))return;try{const batch=writeBatch(db);for(const id of (set.playerIds||[])){const p=players.find(x=>x.id===id);if(p)batch.update(doc(db,"players",id),{setNumber:null,setPosition:null,setUpdatedAt:serverTimestamp(),setUpdatedBy:admin.uid});}batch.update(doc(db,"auctionSets",set.id),{deleted:true,playerIds:[],playerCount:0,deletedAt:serverTimestamp(),deletedBy:admin.uid});await batch.commit();await refreshAll();}catch(e){alert("Could not delete set: "+e.message);}});
 document.querySelectorAll("[data-complete-set]").forEach(b=>b.onclick=async()=>{const set=sets.find(x=>x.id===b.dataset.completeSet);if(!set)return;const completed=!set.completed;try{await updateDoc(doc(db,"auctionSets",set.id),{completed,completedAt:completed?serverTimestamp():null,completedBy:completed?admin.uid:null,updatedAt:serverTimestamp()});set.completed=completed;renderSets();}catch(e){alert("Could not update completed status: "+e.message);}});
 document.querySelectorAll("[data-toggle-set]").forEach(b=>b.onclick=async()=>{const set=sets.find(x=>x.id===b.dataset.toggleSet);if(!set)return;try{await updateDoc(doc(db,"auctionSets",set.id),{locked:!set.locked,manualLockOverride:true,lockedUpdatedAt:serverTimestamp(),lockedUpdatedBy:admin.uid});set.locked=!set.locked;renderSets();}catch(e){alert("Could not update set lock: "+e.message);}});
 document.querySelectorAll("[data-move-player]").forEach(b=>b.onclick=async()=>{const p=players.find(x=>x.id===b.dataset.movePlayer);if(!p)return;const available=activeSets.map(x=>`${x.sequence}: ${x.name||`Set ${x.sequence}`}`).join("\n");const value=prompt(`Enter an existing set number for ${p.name}.\n\n${available}\n\nEnter 0 to unassign:`,String(p.setNumber||1));if(value===null)return;const n=Number(value);if(!Number.isInteger(n)||n<0||n>100||(n!==0&&!activeSets.some(x=>Number(x.sequence)===n)))return alert("Choose an existing set number, or 0 to unassign.");try{await updateDoc(doc(db,"players",p.id),{setNumber:n||null,setPosition:null,setUpdatedAt:serverTimestamp(),setUpdatedBy:admin.uid});await refreshAll();}catch(e){alert("Could not move player: "+e.message);}});
}


async function downloadSetsPdf(singleSetId=null){
 const selectedSets=sets.filter(s=>!s.deleted&&(singleSetId===null||s.id===singleSetId)).sort((a,b)=>Number(a.sequence)-Number(b.sequence));
 if(!selectedSets.length)return alert("There are no active sets to download for "+catLabel(activeCategory)+".");
 if(!window.jspdf?.jsPDF)return alert("PDF generator could not load. Check your internet connection and try again.");
 const button=singleSetId?document.querySelector(`[data-download-set="${singleSetId}"]`):$("downloadAllSetsBtn");
 const oldLabel=button?.innerHTML;
 if(button){button.disabled=true;button.textContent="Preparing PDF…";}
 try{
  const imageMap=new Map();
  const imageIds=[...new Set(selectedSets.flatMap(s=>(s.playerIds||[]).map(id=>players.find(p=>p.id===id)?.imageDocumentId).filter(Boolean)))];
  // Read only the exact photo documents referenced by these sets. Individual
  // document reads let Firestore evaluate the existing category-based admin
  // rule per document; a documentId IN query cannot prove that rule's category.
  // This avoids broadening Firestore rules and avoids requiring a composite index.
  const photoResults=await Promise.all(imageIds.map(async imageId=>{
   const photoSnap=await getDoc(doc(db,"playerImages",imageId));
   if(!photoSnap.exists())return [imageId,""];
   const photo=photoSnap.data();
   if(photo.category!==activeCategory)return [imageId,""];
   return [imageId,photo.dataUrl||photo.imageUrl||""];
  }));
  photoResults.forEach(([id,src])=>imageMap.set(id,src));
  const {jsPDF}=window.jspdf;
  const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
  const pageW=210,pageH=297,margin=8,cardW=92,cardH=62,gapX=6,gapY=5,cols=2,rows=4,perPage=cols*rows;
  let pageStarted=false;
  selectedSets.forEach((set,setIndex)=>{
   const members=(set.playerIds||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean);
   const title=set.name||`Set ${set.sequence}`;
   const pages=Math.max(1,Math.ceil(members.length/perPage));
   for(let page=0;page<pages;page++){
    if(pageStarted)pdf.addPage();pageStarted=true;
    pdf.setFillColor(12,20,34);pdf.rect(0,0,pageW,25,"F");
    pdf.setTextColor(255,255,255);pdf.setFont("helvetica","bold");pdf.setFontSize(16);pdf.text(`${activeCategory.toUpperCase()} · ${title}`,margin,11);
    pdf.setFont("helvetica","normal");pdf.setFontSize(9);const pageLabel=pages>1?`  ·  Page ${page+1}/${pages}`:"";pdf.text(`${members.length} PLAYERS${pageLabel}`,margin,19);
    pdf.setTextColor(195,205,220);pdf.setFontSize(8);pdf.text("RGM SPORTS CLUB  |  RPL SEASON 2",pageW-margin,19,{align:"right"});
    const pageMembers=members.slice(page*perPage,(page+1)*perPage);
    pageMembers.forEach((player,index)=>{
     const col=index%cols,row=Math.floor(index/cols),x=margin+col*(cardW+gapX),y=30+row*(cardH+gapY);
     pdf.setDrawColor(205,211,220);pdf.setFillColor(248,249,251);pdf.roundedRect(x,y,cardW,cardH,2,2,"FD");
     const image=imageMap.get(player.imageDocumentId)||"";
     if(image){try{const format=image.startsWith("data:image/png")?"PNG":image.startsWith("data:image/webp")?"WEBP":"JPEG";pdf.addImage(image,format,x+3,y+3,37,56,undefined,"FAST");}catch{pdf.setFillColor(225,230,237);pdf.rect(x+3,y+3,37,56,"F");}}
     else{pdf.setFillColor(225,230,237);pdf.roundedRect(x+3,y+3,37,56,1,1,"F");pdf.setTextColor(100,110,125);pdf.setFontSize(8);pdf.text("NO PHOTO",x+21.5,y+33,{align:"center"});}
     pdf.setTextColor(25,35,50);pdf.setFont("helvetica","bold");pdf.setFontSize(11);const nameLines=pdf.splitTextToSize(String(player.name||"Unnamed Player"),47);pdf.text(nameLines.slice(0,3),x+43,y+18);
     pdf.setFont("helvetica","normal");pdf.setFontSize(10);pdf.setTextColor(75,85,100);pdf.text(`JERSEY  #${player.jerseyNumber??"—"}`,x+43,y+43);
     pdf.setFontSize(8);pdf.text(`PLAYER ${page*perPage+index+1}`,x+43,y+52);
    });
    if(!members.length){pdf.setTextColor(90,100,115);pdf.setFontSize(12);pdf.text("No players assigned to this set.",pageW/2,150,{align:"center"});}
    pdf.setTextColor(120,130,145);pdf.setFontSize(7);pdf.text(`Generated ${new Date().toLocaleDateString("en-IN")}`,margin,pageH-5);
    if(selectedSets.length>1)pdf.text(`Set ${setIndex+1} of ${selectedSets.length}`,pageW-margin,pageH-5,{align:"right"});
   }
  });
  const filename=`RPL-Season-2-${activeCategory}-${singleSetId?`set-${selectedSets[0].sequence||""}`:"all-sets"}.pdf`.replace(/[^a-z0-9._-]/gi,"-");
  pdf.save(filename);
 }catch(error){console.error("Set PDF export failed:",error);alert("Could not create the PDF: "+error.message);}
 finally{if(button){button.disabled=false;button.innerHTML=oldLabel;}}
}

function populateAuction(){const previousSet=$("auctionSet").value;$("auctionSet").innerHTML=sets.filter(s=>!s.deleted).sort((a,b)=>a.sequence-b.sequence).map(s=>`<option value="${s.id}">${escapeHtml(s.name||`Set ${s.sequence}`)} (${s.playerCount||s.playerIds?.length||0})</option>`).join("");if(sets.some(s=>s.id===previousSet&&!s.deleted))$("auctionSet").value=previousSet;$("winningTeam").innerHTML=teams.map(t=>`<option value="${t.id}">${escapeHtml(t.teamName)} – ${money(t.remainingPurse)}</option>`).join("");populatePlayers();}
$("auctionSet").onchange=populatePlayers;
function populatePlayers(){const s=sets.find(x=>x.id===$("auctionSet").value);const ids=s?.playerIds||[];const candidates=ids.map(id=>players.find(p=>p.id===id)).filter(p=>p&&p.registrationStatus==="APPROVED"&&p.active!==false&&p.auctionStatus!=="SOLD");$("auctionPlayer").innerHTML=candidates.map(p=>`<option value="${p.id}">${escapeHtml(p.name)} (#${p.jerseyNumber})</option>`).join("")||'<option value="">No eligible players in this set</option>';}
async function settle(status){const playerId=$("auctionPlayer").value;if(!playerId)return alert("Select an eligible player.");const teamId=$("winningTeam").value;const amount=Number($("bidAmount").value);if(status==="SOLD"&&(!teamId||!Number.isInteger(amount)||amount<1000))return alert("Select a team and enter a valid bid of at least ₹1,000.");if(!confirm(`Mark this player ${status}?`))return;try{await runTransaction(db,async tx=>{const pRef=doc(db,"players",playerId),pSnap=await tx.get(pRef);if(!pSnap.exists())throw new Error("Player no longer exists.");const p=pSnap.data();if(p.registrationStatus!=="APPROVED"||p.active===false||p.auctionStatus==="SOLD")throw new Error("Player is not eligible or has already been sold.");let teamRef=null,teamData=null;if(status==="SOLD"){teamRef=doc(db,"teams",teamId);const tSnap=await tx.get(teamRef);if(!tSnap.exists())throw new Error("Winning team not found.");teamData=tSnap.data();if(teamData.category!==activeCategory)throw new Error("Team category mismatch.");if(Number(teamData.remainingPurse)<amount)throw new Error("Team does not have enough purse balance.");tx.update(teamRef,{remainingPurse:Number(teamData.remainingPurse)-amount,totalSpent:Number(teamData.totalSpent||0)+amount,playerIds:[...(teamData.playerIds||[]),playerId]});}tx.update(pRef,{auctionStatus:status,winningTeamId:status==="SOLD"?teamId:null,winningTeamName:status==="SOLD"?teamData.teamName:null,soldPrice:status==="SOLD"?amount:null,auctionUpdatedAt:serverTimestamp()});const publicPlayerRef=doc(db,"publicPlayers",playerId);tx.set(publicPlayerRef,{name:p.name,jerseyNumber:p.jerseyNumber,jerseySize:p.jerseySize||null,category:p.category,registrationId:p.registrationId||playerId,imageDocumentId:p.imageDocumentId||null,auctionStatus:status,winningTeamName:status==="SOLD"?teamData.teamName:null,soldPrice:status==="SOLD"?amount:null,auctionUpdatedAt:status==="SOLD"?serverTimestamp():null});if(status==="SOLD"){const publicTeamRef=doc(db,"publicTeams",teamId);tx.set(publicTeamRef,{teamName:teamData.teamName,ownerName:teamData.ownerName||"",category:teamData.category,logoDocumentId:teamData.logoDocumentId||null,initialPurse:teamData.initialPurse,remainingPurse:Number(teamData.remainingPurse)-amount,totalSpent:Number(teamData.totalSpent||0)+amount,playerIds:[...(teamData.playerIds||[]),playerId]});}const logRef=doc(collection(db,"auctionTransactions"));tx.set(logRef,{playerId,playerName:p.name,category:activeCategory,setId:sets.find(s=>s.playerIds.includes(playerId))?.id||null,status,winningTeamId:status==="SOLD"?teamId:null,winningTeamName:status==="SOLD"?teamData.teamName:null,soldPrice:status==="SOLD"?amount:null,adminUid:admin.uid,createdAt:serverTimestamp()});tx.set(doc(db,"currentAuction",activeCategory),{category:activeCategory,playerId,playerName:p.name,jerseyNumber:p.jerseyNumber,imageDocumentId:p.imageDocumentId||null,status,winningTeamName:status==="SOLD"?teamData.teamName:null,soldPrice:status==="SOLD"?amount:null,updatedAt:serverTimestamp()});});$("auctionFeedback").textContent=`${status} saved. Refreshing auction data…`;for(const setItem of sets){if(!setItem.locked)await updateDoc(doc(db,"auctionSets",setItem.id),{locked:true});}await refreshAll();}catch(e){alert("Auction update failed: "+e.message);}}
async function undoLastAuction(){if(!confirm("Undo the latest auction transaction for this sport? This restores the player and team purse."))return;try{const txSnap=await getDocs(query(collection(db,"auctionTransactions"),where("category","==",activeCategory),orderBy("createdAt","desc"),limit(50)));const revSnap=await getDocs(query(collection(db,"auctionReversals"),where("category","==",activeCategory)));const reversed=new Set(revSnap.docs.map(d=>d.data().transactionId));const latest=txSnap.docs.find(d=>!reversed.has(d.id));if(!latest)throw new Error("No reversible auction transaction found.");const entry={id:latest.id,...latest.data()};await runTransaction(db,async tx=>{const pRef=doc(db,"players",entry.playerId),pSnap=await tx.get(pRef);if(!pSnap.exists())throw new Error("Player record not found.");let teamRef=null,teamSnap=null;if(entry.status==="SOLD"&&entry.winningTeamId){teamRef=doc(db,"teams",entry.winningTeamId);teamSnap=await tx.get(teamRef);if(!teamSnap.exists())throw new Error("Winning team record not found.");}tx.update(pRef,{auctionStatus:"UPCOMING",winningTeamId:null,winningTeamName:null,soldPrice:null,auctionUpdatedAt:serverTimestamp()});const publicPlayerRef=doc(db,"publicPlayers",entry.playerId);tx.set(publicPlayerRef,{name:pSnap.data().name,jerseyNumber:pSnap.data().jerseyNumber,jerseySize:pSnap.data().jerseySize||null,category:pSnap.data().category,registrationId:pSnap.data().registrationId||entry.playerId,imageDocumentId:pSnap.data().imageDocumentId||null,auctionStatus:"UPCOMING",winningTeamName:null,soldPrice:null,auctionUpdatedAt:null});if(teamRef&&teamSnap){const t=teamSnap.data();tx.update(teamRef,{remainingPurse:Number(t.remainingPurse||0)+Number(entry.soldPrice||0),totalSpent:Math.max(0,Number(t.totalSpent||0)-Number(entry.soldPrice||0)),playerIds:(t.playerIds||[]).filter(id=>id!==entry.playerId)});const publicTeamRef=doc(db,"publicTeams",entry.winningTeamId);tx.set(publicTeamRef,{teamName:t.teamName,ownerName:t.ownerName||"",category:t.category,logoDocumentId:t.logoDocumentId||null,initialPurse:t.initialPurse,remainingPurse:Number(t.remainingPurse||0)+Number(entry.soldPrice||0),totalSpent:Math.max(0,Number(t.totalSpent||0)-Number(entry.soldPrice||0)),playerIds:(t.playerIds||[]).filter(id=>id!==entry.playerId)});}tx.set(doc(db,"currentAuction",activeCategory),{category:activeCategory,playerName:"Auction transaction reversed",status:"UPCOMING",updatedAt:serverTimestamp()});const revRef=doc(collection(db,"auctionReversals"));tx.set(revRef,{transactionId:entry.id,playerId:entry.playerId,category:activeCategory,adminUid:admin.uid,createdAt:serverTimestamp()});});alert("Latest auction transaction was reversed.");await refreshAll();}catch(e){alert("Undo failed: "+e.message);}}
$("soldBtn").onclick=()=>settle("SOLD");$("unsoldBtn").onclick=()=>settle("UNSOLD");$("undoBtn").onclick=undoLastAuction;
async function loadSettingsIntoForm(){
  try{
    const settingsSnap=await getDoc(doc(db,"siteSettings","public"));
    const settings=settingsSnap.exists()?settingsSnap.data():{};
    $("cricketFeeInput").value=settings.cricketRegistrationFee??200;
    $("volleyballFeeInput").value=settings.volleyballRegistrationFee??150;
    $("cricketInstructions").value=settings.cricketPaymentInstructions??"";
    $("volleyballInstructions").value=settings.volleyballPaymentInstructions??"";
    $("publicMessage").value=settings.publicAuctionMessage??"Auction updates will appear here.";
    const previews=[["logo","logoCurrentPreview"],["cricketQr","cricketQrCurrentPreview"],["volleyballQr","volleyballQrCurrentPreview"]];
    await Promise.all(previews.map(async([assetId,previewId])=>{
      const img=$(previewId);if(!img)return;
      const assetSnap=await getDoc(doc(db,"siteAssets",assetId));
      const dataUrl=assetSnap.exists()?assetSnap.data().dataUrl:null;
      if(dataUrl&&/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl)){img.src=dataUrl;img.classList.remove("d-none");}
      else{img.removeAttribute("src");img.classList.add("d-none");}
    }));
  }catch(error){console.error("Could not load saved website assets/settings:",error);alertAdmin("Could not load saved QR/logo previews: "+error.message);}
}
async function compress(file){if(!file)return null;if(!file.type.startsWith("image/"))throw new Error("Please choose an image.");return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(new Error("Cannot read image"));r.onload=()=>{const im=new Image();im.onerror=()=>reject(new Error("Invalid image"));im.onload=()=>{const c=document.createElement("canvas"),sc=Math.min(1,800/Math.max(im.width,im.height));c.width=im.width*sc;c.height=im.height*sc;c.getContext("2d").drawImage(im,0,0,c.width,c.height);const data=c.toDataURL("image/webp",.65);if(data.length>450000)return reject(new Error("Image too large; choose a smaller file."));resolve(data);};im.src=r.result;};r.readAsDataURL(file);});}
$("saveSettingsBtn").onclick=async()=>{try{const [logo,cr,vl]=await Promise.all([compress($("logoFile").files[0]),compress($("cricketQrFile").files[0]),compress($("volleyballQrFile").files[0])]);const ref=doc(db,"siteSettings","public"),snap=await getDoc(ref);const data={cricketRegistrationFee:Number($("cricketFeeInput").value)||200,volleyballRegistrationFee:Number($("volleyballFeeInput").value)||150,cricketPaymentInstructions:$("cricketInstructions").value,volleyballPaymentInstructions:$("volleyballInstructions").value,publicAuctionMessage:$("publicMessage").value,updatedAt:serverTimestamp()};const {setDoc}=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js");if(snap.exists())await updateDoc(ref,data);else await setDoc(ref,data);for(const [id,value] of [["logo",logo],["cricketQr",cr],["volleyballQr",vl]])if(value)await setDoc(doc(db,"siteAssets",id),{dataUrl:value,updatedAt:serverTimestamp()});await loadSettingsIntoForm();alert("Settings saved. Existing images were kept; newly selected assets were updated.");}catch(e){alert(e.message);}};
$("exportCsvBtn").onclick=()=>{const cols=["name","jerseyNumber","jerseySize","category","setNumber","mobile","village","transactionId","registrationStatus","auctionStatus"];const csv=[cols.join(","),...players.map(p=>cols.map(k=>`"${String(p[k]??"").replace(/"/g,'""')}"`).join(","))].join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=`rgm-${activeCategory}-players.csv`;a.click();URL.revokeObjectURL(a.href);};

$("exportExcelBtn").onclick=async()=>{try{const XLSX=await import("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm");const rows=players.map(p=>({Name:p.name,Jersey:p.jerseyNumber,JerseySize:p.jerseySize||"",Set:p.setNumber||"",Category:p.category,Mobile:p.mobile,Village:p.village,TransactionID:p.transactionId,RegistrationStatus:p.registrationStatus,AuctionStatus:p.auctionStatus,SoldPrice:p.soldPrice||""}));const wb=XLSX.utils.book_new();const ws=XLSX.utils.json_to_sheet(rows);XLSX.utils.book_append_sheet(wb,ws,"Players");XLSX.writeFile(wb,`rgm-${activeCategory}-players.xlsx`);}catch(e){alert("Excel export failed: "+e.message);}};
$("printReportBtn").onclick=()=>{const rows=players.map(p=>`<tr><td>${escapeHtml(p.name)}</td><td>${p.jerseyNumber??""}</td><td>${p.category}</td><td>${p.registrationStatus}</td><td>${p.auctionStatus}</td><td>${p.soldPrice?money(p.soldPrice):""}</td></tr>`).join("");const w=window.open("","_blank");if(!w)return alert("Allow pop-ups to print report.");w.document.write(`<!doctype html><html><head><title>RGM ${activeCategory} report</title><style>body{font:14px Arial;padding:24px}h1{font-size:22px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:7px;text-align:left}th{background:#eee}@media print{button{display:none}}</style></head><body><h1>RGM Sports Club – ${activeCategory.toUpperCase()} Player Report</h1><p>Generated: ${new Date().toLocaleString("en-IN")}</p><button onclick="window.print()">Print / Save as PDF</button><table><thead><tr><th>Name</th><th>Jersey</th><th>Category</th><th>Registration</th><th>Auction</th><th>Sold Price</th></tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>{};<\/script></body></html>`);w.document.close();};
