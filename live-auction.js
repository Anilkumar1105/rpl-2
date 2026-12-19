import {db} from './firebase.js';
import {doc,onSnapshot,getDoc,collection,query,where} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const script=document.querySelector('script[data-category]');
const category=script?.dataset.category||new URLSearchParams(location.search).get('category')||'volleyball';
const $=id=>document.getElementById(id),money=n=>Number(n||0).toLocaleString('en-IN');
const min=category==='volleyball'?9:12,max=category==='volleyball'?11:15;
function safe(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('sportTitle').textContent=category.toUpperCase()+' AUCTION';$('squadRule').textContent='';$('squadRule').hidden=true;
const setBadge=$('currentSetBadge');
let renderedPlayerId=null,photoLoadToken=0,winnerLogoTeamId=null,publicTeams=[],publicPlayers=[];
const squadCarouselIndexes=new Map();let squadCarouselTimer=null;
const placeholder='data:image/svg+xml;charset=UTF-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#203b5c"/><stop offset="1" stop-color="#101a2d"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="250" cy="175" r="75" fill="#536780"/><path d="M90 470c10-115 75-170 160-170s150 55 160 170" fill="#536780"/><text x="250" y="490" font-size="24" text-anchor="middle" fill="#fff">RPL PLAYER</text></svg>');
async function loadPlayerPhoto(d){
 const token=++photoLoadToken,photo=$('livePhoto');photo.src=placeholder;photo.alt='Player photo placeholder';
 try{let src=d.imageUrl||d.photoUrl||'';if(!src&&d.imageDocumentId){const im=await getDoc(doc(db,'playerImages',d.imageDocumentId));if(im.exists()){const data=im.data();src=data.dataUrl||data.imageUrl||data.url||'';}}if(token!==photoLoadToken)return;if(src){photo.src=src;photo.alt=d.playerName||'Player photo';}}
 catch(err){console.warn('Player image load failed',err);}
}
onSnapshot(doc(db,'currentAuction',category),async snap=>{
 const d=snap.exists()?snap.data():{};const runningSet=Number(d.setNumber??d.setSequence??d.currentSet??0);
 if(setBadge){setBadge.textContent=runningSet>0?`RUNNING SET · ${String(runningSet).padStart(2,'0')}`:'WAITING FOR SET';setBadge.classList.toggle('set-live',runningSet>0);}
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
 if(isSold&&d.winningTeamId&&winnerLogoTeamId!==d.winningTeamId){winnerLogoTeamId=d.winningTeamId;winnerImg.src=placeholder;try{const wt=await getDoc(doc(db,'publicTeams',d.winningTeamId));const logoId=wt.exists()?wt.data().logoDocumentId:null;if(logoId){const lg=await getDoc(doc(db,'teamLogos',logoId));if(lg.exists()&&lg.data().dataUrl)winnerImg.src=lg.data().dataUrl;}}catch(e){console.warn('Winner logo unavailable',e);}}
 if(!isSold){winnerLogoTeamId=null;winnerImg.src=placeholder;}
 const playerKey=d.playerId||'waiting';if(playerKey!==renderedPlayerId){renderedPlayerId=playerKey;if(d.playerId)await loadPlayerPhoto(d);else{$('livePhoto').src=placeholder;$('livePhoto').alt='Waiting for player';photoLoadToken++;}}
});
function renderTeamBoard(){
 const list=publicTeams.slice().sort((a,b)=>String(a.teamName).localeCompare(String(b.teamName)));
 $('teamGrid').innerHTML=list.map(t=>{
  const bought=(t.playerIds||[]).length,minSlots=Math.max(0,min-bought),maxSlots=Math.max(0,max-bought);
  const squad=(t.playerIds||[]).map(id=>publicPlayers.find(p=>p.id===id)).filter(p=>p&&p.auctionStatus==='SOLD');
  const logo=t.logoDocumentId?`<img class="team-logo" data-logo="${safe(t.logoDocumentId)}" alt="${safe(t.teamName)} logo">`:'<div class="team-logo placeholder">🏆</div>';
  const activeIndex=squad.length?(squadCarouselIndexes.get(t.id)||0)%squad.length:0;
  const slides=squad.map(p=>`<div class="squad-slide"><span class="squad-player">${safe(p.name)} <small>#${safe(p.jerseyNumber??'—')}</small></span><b>${money(p.soldPrice)} pts</b></div>`).join('');
  const dots=squad.map((_,i)=>`<i class="squad-dot ${i===activeIndex?'active':''}"></i>`).join('');
  const carousel=squad.length?`<div class="squad-carousel" data-team-carousel="${safe(t.id)}" data-count="${squad.length}" data-index="${activeIndex}"><div class="squad-carousel-window"><div class="squad-carousel-track" style="transform:translateX(-${activeIndex*100}%)">${slides}</div></div><div class="squad-carousel-footer"><span class="squad-counter">PLAYER ${activeIndex+1} / ${squad.length}</span><span class="squad-dots">${dots}</span></div></div>`:'<div class="squad-empty">Awaiting first signing</div>';
  return `<article class="team-card"><div class="team-head">${logo}<div class="team-name">${safe(t.teamName)}</div></div><div class="purse">${money(t.remainingPurse)} <small>PTS LEFT</small></div><div class="team-meta"><span>SPENT ${money(t.totalSpent)}</span><span>${bought}/${max} BOUGHT</span></div><div class="team-slots">AVAILABLE SLOTS: <b>${minSlots}–${maxSlots}</b></div>${carousel}<div class="progress"><div style="width:${Math.max(0,Math.min(100,(Number(t.remainingPurse||0)/100000)*100))}%"></div></div></article>`;
 }).join('')||'<div class="empty">Franchises will appear here when added by the Admin.</div>';
 $('teamCount').textContent=list.length;$('totalSpent').textContent=money(list.reduce((n,t)=>n+Number(t.totalSpent||0),0));
 startSquadCarousels();
 document.querySelectorAll('[data-logo]').forEach(async im=>{try{const x=await getDoc(doc(db,'teamLogos',im.dataset.logo));if(x.exists()&&x.data().dataUrl)im.src=x.data().dataUrl;else im.replaceWith(Object.assign(document.createElement('div'),{className:'team-logo placeholder',textContent:'🏆'}));}catch{im.replaceWith(Object.assign(document.createElement('div'),{className:'team-logo placeholder',textContent:'🏆'}));}});
}

function startSquadCarousels(){
 if(squadCarouselTimer)clearInterval(squadCarouselTimer);
 const advance=()=>document.querySelectorAll('[data-team-carousel]').forEach(el=>{
  const count=Number(el.dataset.count||0);if(count<2)return;
  const teamId=el.dataset.teamCarousel;const next=((Number(el.dataset.index||0)+1)%count);
  squadCarouselIndexes.set(teamId,next);el.dataset.index=String(next);
  const track=el.querySelector('.squad-carousel-track');if(track)track.style.transform=`translateX(-${next*100}%)`;
  const counter=el.querySelector('.squad-counter');if(counter)counter.textContent=`PLAYER ${next+1} / ${count}`;
  el.querySelectorAll('.squad-dot').forEach((dot,i)=>dot.classList.toggle('active',i===next));
 });
 squadCarouselTimer=setInterval(advance,3200);
}

onSnapshot(query(collection(db,'publicTeams'),where('category','==',category)),snap=>{publicTeams=snap.docs.map(x=>({id:x.id,...x.data()}));renderTeamBoard();});
onSnapshot(collection(db,'publicPlayers'),snap=>{publicPlayers=snap.docs.map(x=>({id:x.id,...x.data()}));renderTeamBoard();});
const fsBtn=document.getElementById('fullscreenBtn');
if(fsBtn)fsBtn.addEventListener('click',async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();fsBtn.textContent='FULL SCREEN ACTIVE';}else{await document.exitFullscreen();fsBtn.textContent='⛶ FULL SCREEN';}}catch(e){alert('Fullscreen is blocked by the browser. Press F11 to hide browser tabs and address bar.');}});
document.addEventListener('fullscreenchange',()=>{if(fsBtn)fsBtn.textContent=document.fullscreenElement?'FULL SCREEN ACTIVE':'⛶ FULL SCREEN';});
