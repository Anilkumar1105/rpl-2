import {db} from './firebase.js';
import {doc,onSnapshot,getDoc,collection,query,where} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// Lightweight public-display access gate. No Firestore listeners/reads start until PIN is entered.
const RPL_DISPLAY_PIN = '955313';
function requestDisplayPin(){
  return new Promise(resolve=>{
    if(sessionStorage.getItem('rpl_led_access')==='granted'){resolve(true);return;}
    const overlay=document.createElement('div');
    overlay.id='rplPinGate';
    overlay.style.cssText='position:fixed;inset:0;z-index:999999;background:rgba(3,9,20,.96);display:grid;place-items:center;padding:20px;font-family:system-ui,sans-serif';
    overlay.innerHTML=`<form id="rplPinForm" style="width:min(420px,100%);background:#132238;border:1px solid #3b526f;border-radius:18px;padding:28px;color:#fff;box-shadow:0 24px 80px #0009"><div style="font-size:12px;letter-spacing:.18em;font-weight:800;color:#ffc247">RGM SPORTS CLUB</div><h2 style="margin:8px 0 6px;font-size:25px">Public LED Screen Access</h2><p style="margin:0 0 18px;color:#aebed2;font-size:14px">Enter the access PIN to view the live auction screen.</p><label for="rplPinInput" style="display:block;margin-bottom:7px;font-size:13px">Access PIN</label><input id="rplPinInput" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required style="box-sizing:border-box;width:100%;padding:14px;border-radius:9px;border:1px solid #526780;background:#091424;color:white;font-size:22px;letter-spacing:.3em;text-align:center"><div id="rplPinError" style="min-height:22px;margin-top:8px;color:#ff8585;font-size:13px"></div><button type="submit" style="width:100%;padding:13px;border:0;border-radius:9px;background:#ffc247;color:#111;font-weight:800;font-size:16px">Unlock Public Screen</button></form>`;
    document.body.appendChild(overlay);
    const form=overlay.querySelector('#rplPinForm'),input=overlay.querySelector('#rplPinInput'),error=overlay.querySelector('#rplPinError');
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(input.value===RPL_DISPLAY_PIN){sessionStorage.setItem('rpl_led_access','granted');overlay.remove();resolve(true);}
      else{error.textContent='Incorrect PIN. Please try again.';input.value='';input.focus();}
    });
    input.focus();
  });
}
if(await requestDisplayPin()){
const script=document.querySelector('script[data-category]');
const category=script?.dataset.category||new URLSearchParams(location.search).get('category')||'volleyball';
const $=id=>document.getElementById(id),money=n=>Number(n||0).toLocaleString('en-IN');
const min=category==='volleyball'?10:11,max=12;
function safe(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('sportTitle').textContent=category.toUpperCase()+' AUCTION';$('squadRule').textContent='';$('squadRule').hidden=true;
const setBadge=$('currentSetBadge');
let renderedPlayerId=null,photoLoadToken=0,winnerLogoTeamId=null,publicTeams=[],publicPlayers=[];
const imageCache=new Map();
const placeholder='data:image/svg+xml;charset=UTF-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#203b5c"/><stop offset="1" stop-color="#101a2d"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="250" cy="175" r="75" fill="#536780"/><path d="M90 470c10-115 75-170 160-170s150 55 160 170" fill="#536780"/><text x="250" y="490" font-size="24" text-anchor="middle" fill="#fff">RPL PLAYER</text></svg>');
async function loadPlayerPhoto(d){
 const token=++photoLoadToken,photo=$('livePhoto');photo.src=placeholder;photo.alt='Player photo placeholder';
 try{let src=d.imageUrl||d.photoUrl||'';if(!src&&d.imageDocumentId){if(imageCache.has('player:'+d.imageDocumentId))src=imageCache.get('player:'+d.imageDocumentId);else{const im=await getDoc(doc(db,'playerImages',d.imageDocumentId));if(im.exists()){const data=im.data();src=data.dataUrl||data.imageUrl||data.url||'';if(src)imageCache.set('player:'+d.imageDocumentId,src);}}}if(token!==photoLoadToken)return;if(src){photo.src=src;photo.alt=d.playerName||'Player photo';}}
 catch(err){console.warn('Player image load failed',err);}
}
onSnapshot(doc(db,'currentAuction',category),async snap=>{
 const d=snap.exists()?snap.data():{};const runningSet=Number(d.setNumber??d.setSequence??d.currentSet??0);
 if(setBadge){setBadge.textContent=runningSet>0?`${d.setName||'RUNNING SET'} · ${String(runningSet).padStart(2,'0')}`:'WAITING FOR SET';setBadge.classList.toggle('set-live',runningSet>0);}
 $('liveName').textContent=d.playerName||'Waiting for next player';$('liveJersey').textContent=d.jerseyNumber!=null?`Jersey No: ${d.jerseyNumber}`:'Jersey No: —';
 $('currentBid').textContent=money(d.currentBid??d.soldPrice??1000);
 $('liveTeam').textContent=d.bidTeamName?`LEADING BID: ${d.bidTeamName}`:d.winningTeamName?`SOLD TO ${d.winningTeamName}`:'Awaiting first bid';
 $('updated').textContent=d.updatedAt?.toDate?d.updatedAt.toDate().toLocaleTimeString('en-IN'):'LIVE';
 const status=d.status||'WAITING',isSold=status==='SOLD',isUnsold=status==='UNSOLD';
 $('resultBanner').className='result-banner '+(isSold?'sold':isUnsold?'unsold':status==='PAUSED'?'paused':status==='BIDDING'?'bidding':'');
 $('resultBanner').textContent=isSold?`✓ SOLD TO ${d.winningTeamName||'TEAM'} · ${money(d.soldPrice)} PTS`:isUnsold?'UNSOLD – MOVED TO UNSOLD POOL':status==='PAUSED'?'AUCTION PAUSED':status==='BIDDING'?'BIDDING LIVE':'WAITING FOR PLAYER';
 const sticker=$('photoStatusSticker');sticker.hidden=!(isSold||isUnsold);sticker.className='photo-status-sticker '+(isSold?'sold':'unsold');sticker.textContent=isSold?'SOLD':isUnsold?'UNSOLD':'';
 const winnerBrand=$('winnerBrand');winnerBrand.hidden=!isSold;$('winnerTeamLabel').textContent=isSold?(d.winningTeamName||'Winning team'):'';
 const winnerImg=$('winnerLogo');
 if(isSold&&d.winningTeamId&&winnerLogoTeamId!==d.winningTeamId){winnerLogoTeamId=d.winningTeamId;winnerImg.src=placeholder;try{const wt=publicTeams.find(t=>t.id===d.winningTeamId);const logoId=wt?.logoDocumentId;if(logoId){const key='logo:'+logoId;if(imageCache.has(key))winnerImg.src=imageCache.get(key);else{const lg=await getDoc(doc(db,'teamLogos',logoId));if(lg.exists()&&lg.data().dataUrl){winnerImg.src=lg.data().dataUrl;imageCache.set(key,lg.data().dataUrl);}}}}catch(e){console.warn('Winner logo unavailable',e);}}
 if(!isSold){winnerLogoTeamId=null;winnerImg.src=placeholder;}
 const playerKey=d.playerId||'waiting';if(playerKey!==renderedPlayerId){renderedPlayerId=playerKey;if(d.playerId)await loadPlayerPhoto(d);else{$('livePhoto').src=placeholder;$('livePhoto').alt='Waiting for player';photoLoadToken++;}}
});
function teamSquad(t){return (t.playerIds||[]).map(id=>publicPlayers.find(p=>p.id===id)).filter(p=>p&&p.auctionStatus==='SOLD');}
function renderTeamBoard(){
 const list=publicTeams.slice().sort((a,b)=>String(a.teamName).localeCompare(String(b.teamName)));
 $('teamGrid').innerHTML=list.map(t=>{
  const squad=teamSquad(t),bought=squad.length,minSlots=Math.max(0,min-bought),maxSlots=Math.max(0,max-bought);
  const logo=t.logoDocumentId?`<img class="team-logo" data-logo="${safe(t.logoDocumentId)}" alt="${safe(t.teamName)} logo">`:'<div class="team-logo placeholder">🏆</div>';
  const rows=squad.map(p=>`<div class="squad-row"><span class="squad-player">${safe(p.name)} <small>#${safe(p.jerseyNumber??'—')}</small></span><b>${money(p.soldPrice)} pts</b></div>`).join('');
  return `<article class="team-card" data-team-id="${safe(t.id)}" role="button" tabindex="0" aria-label="Open ${safe(t.teamName)} squad details"><div class="team-head">${logo}<div class="team-name">${safe(t.teamName)}</div><span class="team-open-hint">VIEW ↗</span></div><div class="purse">${money(t.remainingPurse)} <small>PTS LEFT</small></div><div class="team-meta"><span>SPENT ${money(t.totalSpent)}</span><span>${bought}/${max} BOUGHT</span></div><div class="team-slots">AVAILABLE SLOTS: <b>${minSlots}–${maxSlots}</b></div><div class="squad-preview">${squad.length?`${squad.length} players purchased · Tap to view full squad`:'No players purchased yet · Tap for team details'}</div><div class="progress"><div style="width:${Math.max(0,Math.min(100,(Number(t.remainingPurse||0)/100000)*100))}%"></div></div></article>`;
 }).join('')||'<div class="empty">Franchises will appear here when added by the Admin.</div>';
 $('teamCount').textContent=list.length;$('totalSpent').textContent=money(list.reduce((n,t)=>n+Number(t.totalSpent||0),0));
 document.querySelectorAll('[data-logo]').forEach(async im=>{try{const key='logo:'+im.dataset.logo;if(imageCache.has(key)){im.src=imageCache.get(key);return;}const x=await getDoc(doc(db,'teamLogos',im.dataset.logo));if(x.exists()&&x.data().dataUrl){imageCache.set(key,x.data().dataUrl);im.src=x.data().dataUrl;}else im.replaceWith(Object.assign(document.createElement('div'),{className:'team-logo placeholder',textContent:'🏆'}));}catch{im.replaceWith(Object.assign(document.createElement('div'),{className:'team-logo placeholder',textContent:'🏆'}));}});
 renderAuctionInsights();
}
function timestampValue(v){return v?.toMillis?.()||v?.seconds*1000||0;}
function renderAuctionInsights(){
 const sold=publicPlayers.filter(p=>p.auctionStatus==='SOLD'&&Number(p.soldPrice)>0);
 const top=[...sold].sort((a,b)=>Number(b.soldPrice||0)-Number(a.soldPrice||0)).slice(0,5);
 const chips=top.map((p,i)=>`<div class="top-bid-chip"><span class="top-bid-rank">${i+1}</span><span class="top-bid-player">${safe(p.name)} <small>#${safe(p.jerseyNumber??'—')}</small><em>${safe(p.winningTeamName||'')}</em></span><b>${money(p.soldPrice)}</b></div>`);
 $('topBidsTrack').innerHTML=chips.length?chips.concat(chips).join(''):'<span class="insight-empty">Top bids will appear after players are sold</span>';
 $('topBidsTrack').classList.toggle('is-moving',top.length>1);
}
function openTeamDetails(teamId){
 const team=publicTeams.find(t=>t.id===teamId);if(!team)return;
 const squad=teamSquad(team);const logo=team.logoDocumentId?`<img class="team-detail-logo" data-detail-logo="${safe(team.logoDocumentId)}" alt="">`:'<div class="team-detail-logo placeholder">🏆</div>';
 const rows=squad.map((p,i)=>`<div class="team-detail-row"><span><b>${i+1}. ${safe(p.name)}</b><small>Jersey #${safe(p.jerseyNumber??'—')}</small></span><strong>${money(p.soldPrice)} pts</strong></div>`).join('');
 const bought=squad.length;$('teamDetailBody').innerHTML=`<div class="team-detail-heading">${logo}<div><div class="team-board-kicker">FRANCHISE SQUAD</div><h3 id="teamDetailTitle">${safe(team.teamName)}</h3></div></div><div class="team-detail-stats"><div><small>REMAINING PURSE</small><b>${money(team.remainingPurse)} pts</b></div><div><small>TOTAL SPENT</small><b>${money(team.totalSpent)} pts</b></div><div><small>PLAYERS BOUGHT</small><b>${bought}/${max}</b></div><div><small>AVAILABLE SLOTS</small><b>${Math.max(0,min-bought)}–${Math.max(0,max-bought)}</b></div></div><div class="team-detail-list-title">PURCHASED PLAYERS <span>${bought} PLAYERS</span></div><div class="team-detail-list">${rows||'<div class="squad-empty">No players purchased yet.</div>'}</div>`;
 $('teamDetailModal').hidden=false;
 const img=$('[data-detail-logo]');if(img){const key='logo:'+img.dataset.detailLogo;if(imageCache.has(key))img.src=imageCache.get(key);else getDoc(doc(db,'teamLogos',img.dataset.detailLogo)).then(x=>{if(x.exists()&&x.data().dataUrl){imageCache.set(key,x.data().dataUrl);img.src=x.data().dataUrl;}}).catch(()=>{});}
}
$('teamGrid').addEventListener('click',e=>{const card=e.target.closest('[data-team-id]');if(card)openTeamDetails(card.dataset.teamId);});
$('teamGrid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-team-id]')){e.preventDefault();openTeamDetails(e.target.dataset.teamId);}});
$('teamDetailModal')?.addEventListener('click',e=>{if(e.target.closest('[data-close-team-detail]'))$('teamDetailModal').hidden=true;});
onSnapshot(query(collection(db,'publicTeams'),where('category','==',category)),snap=>{publicTeams=snap.docs.map(x=>({id:x.id,...x.data()}));renderTeamBoard();});
onSnapshot(query(collection(db,'publicPlayers'),where('category','==',category)),snap=>{publicPlayers=snap.docs.map(x=>({id:x.id,...x.data()}));renderTeamBoard();});
const fsBtn=document.getElementById('fullscreenBtn');
if(fsBtn)fsBtn.addEventListener('click',async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();fsBtn.textContent='FULL SCREEN ACTIVE';}else{await document.exitFullscreen();fsBtn.textContent='⛶ FULL SCREEN';}}catch(e){alert('Fullscreen is blocked by the browser. Press F11 to hide browser tabs and address bar.');}});
document.addEventListener('fullscreenchange',()=>{if(fsBtn)fsBtn.textContent=document.fullscreenElement?'FULL SCREEN ACTIVE':'⛶ FULL SCREEN';});


// Slide-out team purse and squad board. The live player and Firestore listeners stay active.
const teamBoard=document.getElementById('teamBoard');
const teamBoardToggle=document.getElementById('teamBoardToggle');
const teamBoardScrim=document.getElementById('teamBoardScrim');
const closeTeamBoard=document.getElementById('closeTeamBoard');
function setTeamBoardOpen(open){
 if(!teamBoard||!teamBoardToggle||!teamBoardScrim)return;
 teamBoard.classList.toggle('is-open',open);
 teamBoardScrim.hidden=!open;
 teamBoard.setAttribute('aria-hidden',String(!open));
 teamBoardToggle.setAttribute('aria-expanded',String(open));
 teamBoardToggle.classList.toggle('is-open',open);
 const label=teamBoardToggle.querySelector('.toggle-label');
 if(label)label.textContent=open?'CLOSE TEAM BOARD':'TEAM PURSE & SQUADS';
 document.body.classList.toggle('team-board-visible',open);
}
teamBoardToggle?.addEventListener('click',()=>setTeamBoardOpen(!teamBoard?.classList.contains('is-open')));
closeTeamBoard?.addEventListener('click',()=>setTeamBoardOpen(false));
teamBoardScrim?.addEventListener('click',()=>setTeamBoardOpen(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const modal=$('teamDetailModal');if(modal&&!modal.hidden)modal.hidden=true;else setTeamBoardOpen(false);}});

}
