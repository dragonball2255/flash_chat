const MODE2=true;
const SUPABASE_URL="https://rncdlbwgjetlqnaiplqv.supabase.co",SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJuY2RsYndnamV0bHFuYWlwbHF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NjcwNzUsImV4cCI6MjExMjA0MzA3NX0.756VRQnudRG_FiWAv1yHd2yCa1cNth_3cb2ElJpmvms";
let cloudDb=null,cloudUserId=null,cloudMessagesSub=null,cloudRealtimeReady=false;
const $=s=>document.querySelector(s);
const pvt=m=>m.aud?"🎤 Voice message":m.img?"📷 Photo":m.text;
const E=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const LS={g(k){try{return localStorage.getItem(k)}catch(e){return null}},s(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
/* one-time clean start for this version: clears data saved by older test versions */
try{if(localStorage.getItem("fc-v")!=="3"){Object.keys(localStorage).filter(k=>/^fc-/.test(k)).forEach(k=>localStorage.removeItem(k));localStorage.setItem("fc-v","3")}}catch(e){}
const san=s=>String(s).replace(/[^A-Za-z0-9_.~:@+-]/g,"_");
const pairId=(a,b)=>[san(a),san(b)].sort().join("__");
const ini=n=>(n||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"?";
const PAL=[["#c1232f","#8f1a24"],["#5d5d63","#38383d"],["#e0434b","#b01f2b"],["#7a7a82","#4b4b51"],["#d6313b","#6b6b72"],["#a31d28","#5d5d63"]],palG=h=>{const q=PAL[((Math.round(h)%6)+6)%6];return "linear-gradient(135deg,"+q[0]+","+q[1]+")"};
const grad=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))%360;const pr=profs[id];if(pr&&typeof pr.hue==="number")h=pr.hue;return palG(h)};
const tm=t=>new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const dayLbl=t=>{const d=new Date(t),n=new Date(),y=new Date(Date.now()-864e5);return d.toDateString()===n.toDateString()?"Today":d.toDateString()===y.toDateString()?"Yesterday":d.toLocaleDateString([],{day:"numeric",month:"short",year:"numeric"})};
function avatar(p,sz){const d=E("div","av",p.id==="bot"?"⚡":ini(p.name));d.style.cssText="width:"+sz+"px;height:"+sz+"px;font-size:"+Math.round(sz*.4)+"px;background:"+(p.id==="bot"?"linear-gradient(135deg,#c1232f,#6b6b72)":grad(p.id));return d}

let local=false,db=null,user=null,me={id:"local",name:"You"},profs={},own={ids:[],hidden:[]},linked=[],subs={},active=null,query="",online=false;
const chats={bot:[{id:"w",from:"bot",ts:Date.now(),text:"Hey! I’m Flash AI ⚡ Ask me anything, then tap “Add contact” to start chatting with real friends."}]};
const linkedSet=new Set();
let room=null,peerList=[],tt;const seen={},T0=Date.now();let actx;
function beep(){try{actx=actx||new(window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain();o.connect(g);g.connect(actx.destination);o.frequency.value=880;g.gain.value=.07;o.start();o.stop(actx.currentTime+.14)}catch(e){}}
function updateTitle(){let n=0;try{n=contacts().reduce((a,i)=>a+unread(i),0)}catch(e){}if(!flashT||!n)document.title=(n?"("+n+") ":"")+"Flash Chat";flashTitle(n)}
function toast(id,m){const box=$("#toasts"),t=E("button","toast"),mid=E("div","mid");mid.append(E("div","nm",nameOf(id)),E("div","pv",pvt(m)));t.append(avatar({id,name:nameOf(id)},38),mid);t.onclick=()=>{t.remove();openChat(id)};box.append(t);setTimeout(()=>t.remove(),5000)}
/* ===== Background alerts: service-worker notifications, ringing call alert, keep-alive ===== */
let swReg=null;
try{if("serviceWorker" in navigator){navigator.serviceWorker.register("sw.js").then(r=>{swReg=r}).catch(()=>{});navigator.serviceWorker.addEventListener("message",e=>{const d=e.data||{};if(d.open){try{window.focus()}catch(x){}try{if(!call)openChat(d.open)}catch(x){}}})}}catch(e){}
async function sysNote(title,opts){
  opts=opts||{};
  try{if(!(window.Notification&&Notification.permission==="granted"))return null;
    let r=swReg;if(!r&&navigator.serviceWorker){try{r=await Promise.race([navigator.serviceWorker.ready,new Promise(z=>setTimeout(z,800))])}catch(e){}}
    if(r&&r.showNotification){await r.showNotification(title,opts);return"sw"}
    const n=new Notification(title,opts);n.onclick=()=>{window.focus();if(opts.data&&opts.data.open)try{openChat(opts.data.open)}catch(e){}n.close()};return"page"
  }catch(e){return null}
}
async function closeNote(tag){try{const r=swReg||(navigator.serviceWorker&&await navigator.serviceWorker.getRegistration());if(r){(await r.getNotifications({tag})).forEach(n=>n.close())}}catch(e){}}
/* ringtone that keeps playing when the tab is in the background (a real audio element, not just oscillators) */
let bgRingEl=null,bgRingUrl=null;
function ringWav(){const sr=8000,len=sr*3,b=new ArrayBuffer(44+len*2),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
  w(0,"RIFF");v.setUint32(4,36+len*2,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,len*2,true);
  for(let i=0;i<len;i++){const t=i/sr;let a=0;[[0,.4],[.5,.9]].forEach(([s,e])=>{if(t>=s&&t<e){const f=s?740:620,env=Math.exp(-(t-s)*5);a+=Math.sin(2*Math.PI*f*t)*env*.5}});v.setInt16(44+i*2,a*32767,true)}
  return URL.createObjectURL(new Blob([b],{type:"audio/wav"}))}
function bgRing(on){try{if(!on){if(bgRingEl){bgRingEl.pause();bgRingEl.currentTime=0}return}
  if(!bgRingEl){bgRingUrl=ringWav();bgRingEl=new Audio(bgRingUrl);bgRingEl.loop=true}
  bgRingEl.play().catch(()=>{})}catch(e){}}
/* keep the connection alive while the page is in the background (only after alerts are turned on) */
let keepEl=null;
function keepAlive(){try{if(keepEl||!(window.Notification&&Notification.permission==="granted"))return;
  const sr=8000,len=sr,b=new ArrayBuffer(44+len*2),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
  w(0,"RIFF");v.setUint32(4,36+len*2,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,len*2,true);
  keepEl=new Audio(URL.createObjectURL(new Blob([b],{type:"audio/wav"})));keepEl.loop=true;keepEl.volume=.01;
  keepEl.play().catch(()=>{keepEl=null});
  if(navigator.mediaSession){try{navigator.mediaSession.metadata=new MediaMetadata({title:"Flash Chat",artist:"Listening for messages and calls"})}catch(e){}}
}catch(e){}}
document.addEventListener("pointerdown",function k(){keepAlive();if(keepEl)document.removeEventListener("pointerdown",k)},{passive:true});
/* ===== Wake-up pushes (needs the free push helper: see worker.js) ===== */
const PUSH_URL="https://YOUR-WORKER.workers.dev",VAPID_PUB="BEj_bsewNMs24WfYEgXpsI0O33xpH_FPqQSnUSbg9D9kphQld2MmjqCZ3v6jolIKtiD_4T14MD3Iqkx8KW3wwDM";
const PUSH_ON=()=>!!PUSH_URL&&!/YOUR-WORKER/.test(PUSH_URL);
const u8=b=>{const p="=".repeat((4-b.length%4)%4),r=atob((b+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(r,c=>c.charCodeAt(0))};
async function pushSetup(){try{
  if(!PUSH_ON()||!local||!("serviceWorker" in navigator)||!window.PushManager||!(window.Notification&&Notification.permission==="granted"))return;
  const reg=await navigator.serviceWorker.ready;
  try{await (await caches.open("fc-cfg")).put("/cfg",new Response(JSON.stringify({url:PUSH_URL})))}catch(e){}
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(VAPID_PUB)});
  await fetch(PUSH_URL+"/subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({uid:me.id,sub:sub.toJSON()})});
  inboxPull();
}catch(e){}}
const pushLast={};
function pushTo(id,kind,m){try{
  if(!PUSH_ON()||!local||!id||id==="bot")return;
  if(kind==="call"){const n=Date.now();if(pushLast[id]&&n-pushLast[id]<5000)return;pushLast[id]=n}
  const body={to:id,from:me.name||"Someone",fid:me.id,kind};
  if(kind==="msg"&&m){body.m={id:m.id,text:m.text||"",img:m.img,aud:m.aud,dur:m.dur,ts:m.ts};body.fp=myProf()}
  fetch(PUSH_URL+"/notify",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})
    .then(r=>r.json()).then(j=>{if(m&&j&&j.ok){m._mb=1;try{saveChat(cid(id))}catch(e){}}}).catch(()=>{});
}catch(e){}}
/* collect messages that were left for me while Flash Chat was closed */
let inboxBusy=0;
async function inboxPull(){if(inboxBusy)return;inboxBusy=1;try{
  if(!PUSH_ON()||!local||!("serviceWorker" in navigator)||!window.PushManager)return;
  const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(!sub)return;
  const r=await fetch(PUSH_URL+"/inbox",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({endpoint:sub.endpoint})});
  const j=await r.json();
  for(const it of (j.items||[])){
    if(!it.m||!it.fid||it.fid===me.id)continue;
    const fp=it.fp;
    if(fp&&fp.id===it.fid){profs[it.fid]=Object.assign({},profs[it.fid]||{},fp);saveProfs();own.hidden=own.hidden.filter(x=>x!==it.fid);if(!own.ids.includes(it.fid)){own.ids.push(it.fid);saveOwn()}}
    onPeerMsg({_pid:it.fid,readyState:"closed",send(){}},JSON.stringify({t:"m",id:it.m.id,text:it.m.text,img:it.m.img,aud:it.m.aud,dur:it.m.dur,ts:it.m.ts}));
  }
  if((j.items||[]).length){renderList();try{fcReconnect()}catch(e){}}
}catch(e){}finally{inboxBusy=0}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(inboxPull,400)});
window.addEventListener("focus",()=>setTimeout(inboxPull,400));
try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener("message",e=>{if(e.data&&e.data.inbox)inboxPull()})}catch(e){}
/* messages the friend hasn't received yet get left in their mailbox (retry every 20 s until accepted) */
function mailboxRetry(){try{if(!PUSH_ON()||!local)return;for(const id of contacts()){if(rtcOpen(id))continue;for(const m of msgs(id))if(m.from===me.id&&!m.d&&!m._mb&&!m.call)pushTo(id,"msg",m)}}catch(e){}}
setInterval(mailboxRetry,20000);
function notify(id,m){
  if(LS.g("fc-mute")==="1")return;
  const focused=document.hasFocus();
  if(focused&&active===id)return;
  beep();
  if(!document.hidden)toast(id,m);try{if(navigator.vibrate)navigator.vibrate(120)}catch(e){}
  if(!focused){sysNote(nameOf(id)+" · Flash Chat",{body:pvt(m),tag:cid(id),renotify:true,vibrate:[200,100,200],data:{open:id}})}
}
addEventListener("focus",()=>{markRead();renderList()});
const rtc={},callLinks={},typingFrom={},seenCloudSignals=new Set();
const rtcOpen=id=>!!(rtc[id]&&rtc[id].dc.readyState==="open");
const isOn=id=>id==="bot"||(local?rtcOpen(id):peerList.some(p=>!p.isMe&&p.presence.uid===id));
const isTyping=id=>id!=="bot"&&(local?!!typingFrom[id]:false)||id!=="bot"&&!local&&peerList.some(p=>!p.isMe&&p.presence.uid===id&&p.presence.typing===san(me.id));
function typBubble(){const box=$("#msgs"),o=$("#typb");if(o)o.remove();if(!active||active==="bot"||!isTyping(active))return;const near=box.scrollHeight-box.scrollTop-box.clientHeight<170;const t=E("div","msg in typing");t.id="typb";t.append(E("i"),E("i"),E("i"));box.append(t);if(near)box.scrollTop=box.scrollHeight}
function decorate(){const w=$("#chav");if(w)w.classList.toggle("online",!!active&&isOn(active));const c=$("#chsub");if(c)c.classList.toggle("live",!!active&&(isOn(active)||isTyping(active)));typBubble()}
const updateSub=()=>{decorate();if(active)$("#chsub").textContent=active==="bot"?"Always online":isTyping(active)?"typing…":(isOn(active)?"online":(local&&PUSH_ON()?"away · message or call anytime":"away"))+(profs[active]&&profs[active].about?" · "+profs[active].about:"")};

const root=document.documentElement;
(function(){const t=LS.g("fc-theme");if(t)root.dataset.theme=t})();
$("#theme").onclick=()=>{const dark=root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;const n=dark?"light":"dark";root.dataset.theme=n;LS.s("fc-theme",n)};

const cid=id=>id==="bot"?"bot":pairId(me.id,id);
const J=(k,d)=>{try{const v=JSON.parse(LS.g(k));return v==null?d:v}catch(e){return d}};
const rid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
function saveChat(c){if(!local)return;const a=(chats[c]=(chats[c]||[]).slice(-150));
  for(let n=0;n<4;n++){try{localStorage.setItem("fc-chat:"+c,JSON.stringify(a));return}catch(e){const m=a.find(x=>x.img||x.aud);if(!m)return;delete m.img;delete m.aud;m.text=m.text||"(media removed to save space)"}}}
const msgs=id=>{const c=cid(id);return chats[c]||(local?(chats[c]=J("fc-chat:"+c,[])):[])};
const lastOf=id=>{const m=msgs(id);return m[m.length-1]};
const contacts=()=>[...new Set([...own.ids,...linked])].filter(i=>!own.hidden.includes(i)&&i!==san(me.id));
const nameOf=id=>id==="bot"?"Flash AI":(profs[id]&&profs[id].name)||"Friend";
const unread=id=>{const r=+LS.g("r:"+cid(id))||0;return msgs(id).filter(m=>m.from!==me.id&&m.ts>r).length};
function markRead(){if(!active)return;const l=lastOf(active);LS.s("r:"+cid(active),String(l?l.ts:Date.now()))}

function renderList(){
  const L=$("#list");L.replaceChildren();updateTitle();
  const items=[...contacts()].filter(i=>nameOf(i).toLowerCase().includes(query));
  items.sort((a,b)=>((lastOf(b)||{}).ts||0)-((lastOf(a)||{}).ts||0));
  for(const id of items){
    const r=E("button","row"+(id===active?" on":""));
    const aw=E("span","avw"+(isOn(id)?" online":""));aw.append(avatar({id,name:nameOf(id)},48));r.append(aw);
    const mid=E("div","mid");mid.append(E("div","nm",nameOf(id)));
    const l=lastOf(id);const pv=E("div","pv"+(isTyping(id)?" typ":""),isTyping(id)?"typing…":l?(l.from===me.id?"You: ":"")+pvt(l):"Say hi 👋");mid.append(pv);
    r.append(mid);
    const meta=E("div","meta");if(l)meta.append(E("span","",tm(l.ts)));
    const u=id===active?0:unread(id);if(u)meta.append(E("span","bd",String(u)));
    r.append(meta);r.onclick=()=>openChat(id);L.append(r);
  }
  if(items.length<2&&!query)L.append(E("div","empty","No contacts yet — tap “Add contact” below."));
}
function vplayer(m){
  const w=E("div","vm"),au=E("audio");au.preload="metadata";au.src=m.aud;
  const btn=E("button","vp","▶"),bars=E("div","vb"),N=30,bs=[];let h=0;
  for(const c of String(m.id||"x"))h=(h*31+c.charCodeAt(0))>>>0;
  for(let i=0;i<N;i++){h=(h*1664525+1013904223)>>>0;const i2=E("i");i2.style.height=(22+(h>>>8)%78)+"%";bars.append(i2);bs.push(i2)}
  const tl=E("span","vt",fmt(m.dur||0));
  const total=()=>isFinite(au.duration)&&au.duration>0?au.duration:(m.dur||1);
  const paint=()=>{const r=Math.min(1,au.currentTime/total());bs.forEach((x,i)=>x.classList.toggle("p",i<r*N))};
  btn.onclick=()=>{if(au.paused){document.querySelectorAll("#msgs audio").forEach(a=>{if(a!==au)a.pause()});au.play().catch(()=>{})}else au.pause()};
  au.onplay=()=>btn.textContent="⏸";au.onpause=()=>btn.textContent="▶";
  au.onended=()=>{au.currentTime=0;btn.textContent="▶";paint();tl.textContent=fmt(m.dur||0)};
  au.ontimeupdate=()=>{paint();tl.textContent=fmt(Math.round(au.currentTime))};
  bars.onclick=e=>{const r=bars.getBoundingClientRect();try{au.currentTime=Math.max(0,(e.clientX-r.left)/r.width*total())}catch(x){}paint()};
  w.append(btn,bars,tl,au);return w}
const rk={id:null,n:0};
function renderMsgs(force){
  if(!active)return;
  if(!force&&[...document.querySelectorAll("#msgs audio")].some(a=>!a.paused))return;
  const box=$("#msgs"),near=box.scrollHeight-box.scrollTop-box.clientHeight<140;box.replaceChildren();
  const list=msgs(active),prevN=rk.id===active?rk.n:Infinity;rk.id=active;rk.n=list.length;
  let day="",prev=null;
  list.forEach((m,i)=>{
    const d=new Date(m.ts).toDateString();if(d!==day){day=d;prev=null;box.append(E("div","day",dayLbl(m.ts)))}
    if(m.call){box.append(E("div","day crec"+(m.miss?" miss":""),m.text));prev=null;return}
    const mine=m.from===me.id,grp=prev&&prev.from===m.from&&m.ts-prev.ts<300000;prev=m;
    const b=E("div","msg "+(mine?"out":"in")+(grp?" g":"")+(i>=prevN?" new":""));
    if(m.img&&String(m.img).startsWith("data:image/")){const im=E("img");im.src=m.img;im.alt="Photo";im.onload=()=>{if(near||force)box.scrollTop=box.scrollHeight};b.append(im)}
    if(m.aud&&String(m.aud).startsWith("data:audio/"))b.append(vplayer(m));
    if(m.text)b.append(E("span","t",m.text));
    b.append(E("span","tm",tm(m.ts)+(mine?((!local||m.d||active==="bot")?" ✓":" 🕓"):"")));box.append(b);
  });
  typBubble();
  if(near||force)box.scrollTop=box.scrollHeight;
}
function openChat(id){
  active=id;$("#app").classList.add("has","chatopen");
  $("#chav").replaceChildren(avatar({id,name:nameOf(id)},42));
  $("#chname").textContent=nameOf(id);
  updateSub();
  $("#rm").style.display=id==="bot"?"none":"";$("#rm").textContent="Remove";
  markRead();renderMsgs(true);renderList();
  if(cloudDb&&id!=="bot")cloudLoadChat(id).catch(()=>note("Couldn’t load chat history from Supabase."));
  if(matchMedia("(min-width:761px)").matches)$("#inp").focus();
}
$("#back").onclick=()=>{$("#app").classList.remove("chatopen");active=null;$("#app").classList.remove("has");renderList()};
$("#q").oninput=e=>{query=e.target.value.toLowerCase();renderList()};

const botReplies=[[/hi|hello|hey/,"Hey there! ⚡ Ready to chat."],[/who|what are you/,"I’m Flash AI, a tiny built-in friend so this app is never empty."],[/help|how/,"Tap “Add contact”, pick a friend who has opened Flash Chat, and message away."],[/thank/,"Anytime! 💜"],[/joke/,"Why did the message cross the network? To get to the other inbox 😄"]];
function botReply(t){const l=t.toLowerCase();for(const[r,a]of botReplies)if(r.test(l))return a;return["Got it! ⚡","Tell me more 👀","Nice one!","Flash approved ✅"][Math.floor(Math.random()*4)]}


function ensureLink(id){
  if(!online||cloudDb||linkedSet.has(id))return;linkedSet.add(id);
  db.doc("links/"+san(id)+"/with/"+san(me.id)).set({ts:Date.now()}).catch(()=>linkedSet.delete(id));
}
async function send(){
  const el=$("#inp"),text=el.value.trim();if(!text||!active)return;el.value="";el.style.height="auto";
  const id=active;
  if(id==="bot"){
    chats.bot.push({id:"u"+Date.now(),from:me.id,ts:Date.now(),text});saveChat("bot");renderMsgs(true);renderList();setTimeout(()=>{chats.bot.push({id:"b"+Date.now(),from:"bot",ts:Date.now(),text:aiBrain(text)});saveChat("bot");if(active==="bot"){markRead();renderMsgs(true)}renderList()},700);
    return;
  }
  if(local){sendLocal(id,{text:text.slice(0,2000)});return}
  if(!online)return;
  ensureLink(id);
  try{await db.collection("chats/"+cid(id)+"/m").add({from:me.id,text:text.slice(0,2000),ts:Date.now()})}catch(e){el.value=text}
}
$("#send").onclick=send;
$("#inp").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}});
$("#inp").addEventListener("input",e=>{e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,120)+"px"});
let lastTy=0;
$("#inp").addEventListener("input",()=>{if(local&&active&&active!=="bot"&&rtcOpen(active)&&Date.now()-lastTy>1500){lastTy=Date.now();try{rtc[active].dc.send(JSON.stringify({t:"ty"}))}catch(e){}}});
$("#inp").addEventListener("input",()=>{if(!room||!active||active==="bot")return;room.presence({typing:san(active)}).catch(()=>{});clearTimeout(tt);tt=setTimeout(()=>room.presence({typing:null}).catch(()=>{}),2500)});
function shrink(f){return new Promise((ok,no)=>{const r=new FileReader();r.onerror=no;r.onload=()=>{const im=new Image();im.onerror=no;im.onload=()=>{const k=Math.min(1,640/Math.max(im.width,im.height)),w=Math.round(im.width*k),h=Math.round(im.height*k),c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(im,0,0,w,h);let q=.7,u=c.toDataURL("image/jpeg",q);while(u.length>120000&&q>.3){q-=.1;u=c.toDataURL("image/jpeg",q)}u.length>120000?no():ok(u)};im.src=r.result};r.readAsDataURL(f)})}
async function sendImg(url){
  const id=active;if(!id)return;
  if(id==="bot"){chats.bot.push({id:"u"+Date.now(),from:me.id,ts:Date.now(),text:"",img:url});saveChat("bot");renderMsgs(true);renderList();setTimeout(()=>{chats.bot.push({id:"b"+Date.now(),from:"bot",ts:Date.now(),text:"Nice pic! 📸"});saveChat("bot");if(active==="bot"){markRead();renderMsgs(true)}renderList()},650);return}
  if(local){sendLocal(id,{text:"",img:url});return}
  if(!online)return;ensureLink(id);
  try{await db.collection("chats/"+cid(id)+"/m").add({from:me.id,text:"",img:url,ts:Date.now()})}catch(e){}
}
async function sendAud(url,dur){
  const id=active;if(!id)return;
  if(id==="bot"){chats.bot.push({id:"u"+Date.now(),from:me.id,ts:Date.now(),text:"",aud:url,dur});saveChat("bot");renderMsgs(true);renderList();setTimeout(()=>{chats.bot.push({id:"b"+Date.now(),from:"bot",ts:Date.now(),text:"Got your voice message 🎧 — sounds great!"});saveChat("bot");if(active==="bot"){markRead();renderMsgs(true)}renderList()},900);return}
  if(local){sendLocal(id,{text:"",aud:url,dur});return}
  if(!online)return;ensureLink(id);
  try{await db.collection("chats/"+cid(id)+"/m").add({from:me.id,text:"",aud:url,dur,ts:Date.now()})}catch(e){}
}
let rec=null;
const fmt=n=>Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
function recUI(on,sec){const b=$("#mic");b.classList.toggle("rec",on);b.innerHTML=on?"■ "+fmt(sec||0):MIC;$("#micx").style.display=on?"":"none";$("#attach").style.display=$("#emobtn").style.display=on?"none":""}
async function startRec(){
  if(!active)return;
  if(!navigator.mediaDevices||!window.MediaRecorder){note(window.isSecureContext?"Voice recording isn’t supported in this browser.":micHelp());return}
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){note("Microphone blocked. Allow it from the 🔒 icon by the address bar (and open the page in its own tab).");return}
  const target=active,chunks=[];let mr;
  try{mr=new MediaRecorder(st,{audioBitsPerSecond:14000})}catch(e){mr=new MediaRecorder(st)}
  rec={mr,cancel:false,t0:Date.now()};
  mr.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
  mr.onstop=async()=>{
    clearInterval(rec.iv);st.getTracks().forEach(t=>t.stop());const cancel=rec.cancel,dur=Math.max(1,Math.round((Date.now()-rec.t0)/1000));rec=null;recUI(false);
    if(cancel||!chunks.length)return;
    const blob=new Blob(chunks,{type:mr.mimeType||"audio/webm"});
    const url=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(blob)});
    if(url.length>150000){note("That voice message is too long — keep it under about 40 seconds.");return}
    if(active!==target){note("Chat changed — voice message discarded.");return}
    sendAud(url,dur);
  };
  mr.start();recUI(true,0);
  rec.iv=setInterval(()=>{const sec=Math.round((Date.now()-rec.t0)/1000);recUI(true,sec);if(sec>=40)stopRec()},500);
}
function stopRec(cancel){if(!rec)return;rec.cancel=!!cancel;try{rec.mr.stop()}catch(e){rec=null;recUI(false)}}
$("#mic").onclick=()=>rec?stopRec(false):startRec();
$("#micx").onclick=()=>stopRec(true);
$("#back").addEventListener("click",()=>stopRec(true));
$("#attach").onclick=()=>$("#file").click();
$("#file").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f||!active||!f.type.startsWith("image/"))return;try{await sendImg(await shrink(f))}catch(x){}};
const emo=$("#emo");["😀","😂","🤣","😍","😎","🥳","😢","😭","😡","🤔","🙄","😴","👍","👏","🙏","💪","🔥","⚡","💜","❤️","🎉","✨","👀","💯"].forEach(x=>{const b=E("button","",x);b.onclick=()=>{$("#inp").value+=x;$("#inp").focus()};emo.append(b)});
$("#emobtn").onclick=()=>emo.classList.toggle("show");

let rmTimer;
$("#rm").onclick=async e=>{
  const b=e.currentTarget;if(b.dataset.arm){clearTimeout(rmTimer);delete b.dataset.arm;
    own.ids=own.ids.filter(i=>i!==active);if(!own.hidden.includes(active))own.hidden.push(active);
    await saveOwn();$("#back").click();return}
  b.dataset.arm=1;b.textContent="Tap again to confirm";rmTimer=setTimeout(()=>{delete b.dataset.arm;b.textContent="Remove"},3000);
};
const saveOwn=()=>local?(LS.s("fc-own",JSON.stringify(own)),Promise.resolve()):online?db.collection("data/users/"+san(me.id)).doc("contacts").set(own).catch(()=>{}):Promise.resolve();

function renderPeople(){
  const pl=$("#pl");pl.replaceChildren();const s=$("#aq").value.toLowerCase();
  const have=new Set(contacts());
  const list=Object.entries(profs).filter(([i,p])=>i!==san(me.id)&&!have.has(i)&&(FC.found[i]||(p.name||"").toLowerCase().includes(s)));
  if(!list.length){pl.append(E("div","empty",""));return}
  for(const[i,p]of list){
    const r=E("div","row");const mid=E("div","mid");mid.append(E("div","nm",p.name));const sub=[p.num?"+"+p.num:"",p.about].filter(Boolean).join(" · ");if(sub)mid.append(E("div","pv",sub));r.append(avatar({id:i,name:p.name},40),mid);
    const b=E("button","add","Add");b.onclick=async()=>{
      const phone=String(p.num||"").replace(/\D/g,"");
      const old=phone?[...new Set([...own.ids,...own.hidden])].filter(x=>!isCloudUserId(x)&&String((profs[x]||{}).num||"").replace(/\D/g,"")===phone):[];
      if(old.length===1){own.ids=own.ids.filter(x=>x!==old[0]);own.hidden=own.hidden.filter(x=>x!==old[0]);delete profs[old[0]];saveProfs();if(active===old[0])active=i}
      own.hidden=own.hidden.filter(x=>x!==i);if(!own.ids.includes(i))own.ids.push(i);
      await saveOwn();ensureLink(i);sync();renderPeople();renderList();openChat(i);$("#ovAdd").classList.remove("show")};
    r.append(b);pl.append(r);
  }
}
$("#addbtn").onclick=()=>{$("#aq").value="";fcMsg("");renderPeople();$("#ovAdd").classList.add("show");$("#aq").focus()};
$("#aq").oninput=renderPeople;
$("#closeAdd").onclick=()=>$("#ovAdd").classList.remove("show");

let hue=null;const HUES=[0,1,2,3,4,5];
function prev(){const d=avatar({id:san(me.id),name:$("#nameIn").value||"?"},64);if(hue!==null)d.style.background=palG(hue);$("#mePrev").replaceChildren(d)}
function drawSw(){const sw=$("#sw");sw.replaceChildren();HUES.forEach(h=>{const b=E("button",hue===h?"on":"");b.style.background=PAL[h][0];b.onclick=()=>{hue=h;drawSw();prev()};sw.append(b)})}
function setBtns(){const p=window.Notification?Notification.permission:"unsupported";$("#notifBtn").style.display="";$("#notifBtn").textContent=p==="granted"?"🔔 Desktop alerts: on":p==="denied"?"🔕 Alerts blocked — tap to fix":p==="unsupported"?"🔕 Alerts unsupported — tap for help":"🔔 Enable desktop alerts";$("#muteBtn").textContent=LS.g("fc-mute")==="1"?"🔇 Sound & pop-ups: off":"🔊 Sound & pop-ups: on"}
function showMe(){const _p=profs[san(me.id)]||{};$("#ovMe h3").textContent=_p.name?"Your profile":"Choose your name";$("#ovMe h3+p").textContent=_p.name?"Your name, status and color are what contacts see.":"Pick a name. Friends find you by your name or mobile number.";if($("#numIn"))$("#numIn").value=_p.num||LS.g("fc-num")||"";const pr=profs[san(me.id)]||{};$("#nameIn").value=me.name&&me.name!=="You"?me.name:"";$("#aboutIn").value=pr.about||"";hue=typeof pr.hue==="number"?pr.hue:null;drawSw();prev();setBtns();$("#closeMe").style.display=pr.name?"":"none";$("#ovMe").classList.add("show");$("#nameIn").focus()}
$("#nameIn").addEventListener("input",prev);
$("#closeMe").onclick=()=>$("#ovMe").classList.remove("show");
$("#notifBtn").onclick=async()=>{
  let p=window.Notification?Notification.permission:"unsupported";
  if(p==="default"){try{p=await Notification.requestPermission()}catch(e){}}
  setBtns();
  if(p==="granted"){keepAlive();pushSetup();sysNote("Flash Chat ⚡",{body:"Alerts are on. You'll get messages and calls even when Flash Chat isn't open on screen."});return}
  if(p==="default")return;
  const framed=(()=>{try{return window.top!==window}catch(e){return true}})();
  note(framed?"This page is inside a preview frame, which can’t show alerts. Open it in its own browser tab, then tap this again.":p==="unsupported"?"This browser can’t show desktop alerts here. Sound, pop-ups and the tab badge still work.":"Click the 🔒 / ⓘ icon left of the address bar → Notifications → Allow, then reload this page.");
};
/* tab-title flash + favicon badge so you notice messages even when alerts are blocked */
let flashT=null,baseTitle="Flash Chat";
function badgeIcon(n){try{const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),g=x.createLinearGradient(0,0,64,64);g.addColorStop(0,"#c1232f");g.addColorStop(1,"#6b6b72");x.fillStyle=g;x.beginPath();x.arc(32,32,30,0,7);x.fill();x.fillStyle="#fff";x.font="bold 34px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("⚡",32,34);if(n){x.fillStyle="#ff3b5c";x.beginPath();x.arc(46,18,16,0,7);x.fill();x.fillStyle="#fff";x.font="bold 20px sans-serif";x.fillText(n>9?"9+":n,46,19)}let l=document.querySelector("link[rel=icon]");if(!l){l=document.createElement("link");l.rel="icon";document.head.append(l)}l.href=c.toDataURL()}catch(e){}}
function flashTitle(n){
  clearInterval(flashT);flashT=null;badgeIcon(n);
  if(n&&document.hidden){let on=0;flashT=setInterval(()=>{on=!on;document.title=on?"💬 New message!":"("+n+") "+baseTitle},1000)}
}
document.addEventListener("visibilitychange",()=>{updateTitle()});
/* No automatic permission pop-ups: alerts are only requested if the user taps "Enable desktop alerts" in their profile. */
$("#muteBtn").onclick=()=>{LS.s("fc-mute",LS.g("fc-mute")==="1"?"0":"1");setBtns()};
$("#me").onclick=()=>(online||local)?showMe():0;
$("#saveMe").onclick=async()=>{
  const n=$("#nameIn").value.trim().slice(0,24);if(!n)return;
  const reg=cloudDb?true:await fcRegister(n,($("#numIn")||{}).value);if(reg!==true){note(reg);return}
  me.name=n;const pd={id:me.id,name:n,about:$("#aboutIn").value.trim().slice(0,60),ts:Date.now()};
  if(hue!==null)pd.hue=hue;pd.pid=FC.pid;pd.num=FC.num||String(($("#numIn")||{}).value||LS.g("fc-num")||"").replace(/\D/g,"");
  if(cloudDb&&(pd.num.length<6||pd.num.length>15)){note("Enter a valid mobile number (6 to 15 digits).");return}
  if(pd.num)LS.s("fc-num",pd.num);
  if(local){LS.s("fc-prof",JSON.stringify(pd));for(const k in rtc)try{rtc[k].dc.send(JSON.stringify({t:"hello",p:myProf(pd)}))}catch(e){}}
  if(cloudDb)try{await cloudSaveProfile(pd)}catch(e){note("Couldn’t save your profile to Supabase. Check setup.sql and try again.");return}
  else if(!local)try{await db.doc("profiles/"+san(me.id)).set(pd)}catch(e){}
  if(cloudDb)fcStart(pd);
  $("#ovMe").classList.remove("show");profs[san(me.id)]=pd;$("#me").replaceChildren(avatar({id:san(me.id),name:n},30));renderList();
};
$("#nameIn").addEventListener("keydown",e=>{if(e.key==="Enter")$("#saveMe").click()});

function sync(){
  if(cloudDb)return;
  const want=new Set(contacts());
  for(const id of want){const c=cid(id);if(subs[c])continue;
    subs[c]=db.collection("chats/"+c+"/m").orderBy("ts","desc").limit(40).onSnapshot(s=>{
      chats[c]=s.docs.map(d=>({id:d.id,...d.data()})).reverse();
      s.docChanges().forEach(ch=>{if(ch.type==="added"){const m=ch.doc.data();if(m.from!==me.id&&(seen[c]||m.ts>T0))notify(id,m)}});seen[c]=true;
      if(active&&cid(active)===c){if(document.hasFocus())markRead();renderMsgs()}renderList()},()=>{});}
  for(const c of Object.keys(subs)){if(![...want].some(i=>cid(i)===c)){subs[c]();delete subs[c]}}
}

/* ===== Supabase-backed messaging with local storage and PeerJS fallback ===== */
const note=(t)=>{const n=E("div","toast",t);$("#toasts").append(n);setTimeout(()=>n.remove(),4500)};
const cloudReady=()=>SUPABASE_URL.indexOf("YOUR-PROJECT")<0&&SUPABASE_ANON_KEY!=="YOUR_SUPABASE_ANON_KEY";
const isCloudUserId=id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(id||""));
async function cloudStart(){
  if(!cloudReady())return false;
  if(!window.supabase)throw new Error("Supabase client library did not load");
  const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  let {data,error}=await client.auth.getSession();if(error)throw error;
  if(!data.session){({data,error}=await client.auth.signInAnonymously());if(error)throw error}
  cloudDb=client;cloudUserId=(data.session&&data.session.user||data.user).id;online=true;return true;
}
async function cloudSaveProfile(profile){
  const row={user_id:me.id,name:profile.name,phone:String(profile.num||"").replace(/\D/g,""),about:profile.about||"",hue:typeof profile.hue==="number"?profile.hue:null,peer_id:profile.pid||""};
  const {error}=await cloudDb.from("profiles").upsert(row,{onConflict:"user_id"});if(error)throw error;
}
function cloudMessage(row){
  if(!row||row.recipient_id!==me.id||!row.sender_id||!row.payload)return;
  const p=row.payload;if(!p.id)return;
  if(p.kind==="signal"){
    const ts=+p.ts||0,key=String(row.id||p.id);
    if(Date.now()-ts>(p.t==="ring"?45000:300000)||ts>Date.now()+30000||seenCloudSignals.has(key))return;
    seenCloudSignals.add(key);if(seenCloudSignals.size>500)seenCloudSignals.delete(seenCloudSignals.values().next().value);
    if(!callLinks[row.sender_id]&&p.t==="ring")callLinks[row.sender_id]=cloudCallLink(row.sender_id);
    if(callLinks[row.sender_id]||rtc[row.sender_id])callMsg(row.sender_id,p);
    return;
  }
  const list=msgs(row.sender_id);if(list.some(m=>m.id===p.id))return;
  const m={id:String(p.id).slice(0,40),from:row.sender_id,ts:Math.min(+p.ts||Date.now(),Date.now()),text:String(p.text||"").slice(0,2000)};
  if(p.img&&typeof p.img==="string"&&p.img.startsWith("data:image/")&&p.img.length<200000)m.img=p.img;
  if(p.aud&&typeof p.aud==="string"&&/^data:audio\//.test(p.aud)&&p.aud.length<200000){m.aud=p.aud;m.dur=Math.min(+p.dur||0,60)}
  const c=cid(row.sender_id);list.push(m);list.sort((a,b)=>a.ts-b.ts);saveChat(c);
  const pr=p.profile;if(pr&&pr.id===row.sender_id){profs[row.sender_id]=Object.assign({},profs[row.sender_id]||{},pr);saveProfs()}
  if(!own.ids.includes(row.sender_id)){own.ids.push(row.sender_id);saveOwn()}
  notify(row.sender_id,m);if(active===row.sender_id){if(document.hasFocus())markRead();renderMsgs()}renderList();
}
async function cloudSendMessage(id,m){
  if(!isCloudUserId(id)){
    if(rtcOpen(id)){deliver(id,m);return}
    note("This is a pre-Supabase contact. Both devices must use Supabase, then find and add each other again by name or phone number.");
    return;
  }
  try{
    const payload={id:m.id,text:m.text||"",img:m.img,aud:m.aud,dur:m.dur,ts:m.ts,profile:{id:me.id,name:me.name,about:(profs[me.id]||{}).about||"",hue:(profs[me.id]||{}).hue,pid:FC.pid}};
    const {error}=await cloudDb.from("messages").insert({sender_id:me.id,recipient_id:id,payload});
    if(error)throw error;
  }catch(e){
    console.error("Supabase message send failed",e);
    const details=[e&&e.code,e&&e.message].filter(Boolean).join(": ").slice(0,160);
    note("Supabase send failed"+(details?": "+details:"")+". Check your setup and try again.");
  }
}
function cloudCallLink(id){
  return{dc:{readyState:"open",send(raw){
    let message;try{message=JSON.parse(raw)}catch(e){note("Couldn’t prepare call signaling.");return}
    cloudSendSignal(id,message);
  }}};
}
async function cloudSendSignal(id,message){
  if(!cloudDb||!cloudRealtimeReady){note("Supabase call connection isn’t ready. Try again in a moment.");return}
  try{
    const payload=Object.assign({},message,{id:rid(),kind:"signal",ts:Date.now()});
    const {error}=await cloudDb.from("messages").insert({sender_id:me.id,recipient_id:id,payload});
    if(error)throw error;
  }catch(e){
    console.error("Supabase call signaling failed",e);
    const details=[e&&e.code,e&&e.message].filter(Boolean).join(": ").slice(0,160);
    note("Supabase call signaling failed"+(details?": "+details:"")+". Check setup.sql and try again.");
  }
}
async function cloudLoadChat(id){
  if(!cloudDb||!isCloudUserId(id))return;
  const [sent,received]=await Promise.all([
    cloudDb.from("messages").select("sender_id,recipient_id,payload").eq("sender_id",me.id).eq("recipient_id",id).order("created_at",{ascending:false}).limit(150),
    cloudDb.from("messages").select("sender_id,recipient_id,payload").eq("sender_id",id).eq("recipient_id",me.id).order("created_at",{ascending:false}).limit(150)
  ]);
  if(sent.error||received.error){note("Couldn’t load chat history from Supabase.");return}
  const merged=new Map(msgs(id).map(m=>[m.id,m]));
  for(const row of [...(sent.data||[]),...(received.data||[])]){
    const p=row.payload||{};if(!p.id||p.kind==="signal")continue;
    const m={id:String(p.id),from:row.sender_id,text:String(p.text||""),ts:+p.ts||Date.now()};
    if(p.img)m.img=p.img;if(p.aud){m.aud=p.aud;m.dur=p.dur}
    merged.set(m.id,m);
  }
  chats[cid(id)]=[...merged.values()].sort((a,b)=>a.ts-b.ts).slice(-150);saveChat(cid(id));
  if(active===id){renderMsgs(true);renderList()}
}
function cloudWatch(){
  if(!cloudDb||cloudMessagesSub)return;
  cloudMessagesSub=cloudDb.channel("flash-chat-messages-"+me.id)
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"recipient_id=eq."+me.id},e=>cloudMessage(e.new))
    .subscribe(status=>{cloudRealtimeReady=status==="SUBSCRIBED";if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")note("Supabase message connection interrupted. Check your internet connection.")});
}
async function cloudFind(q){
  try{
    const {data,error}=await cloudDb.rpc("find_profiles",{search_text:q.trim()});
    if(error)throw error;
    FC.found={};
    for(const p of data||[]){const id=p.user_id;profs[id]={id,name:p.name,num:p.phone,about:p.about||"",hue:p.hue,pid:p.peer_id};FC.found[id]=profs[id]}
    renderPeople();fcMsg(data&&data.length?"Found ✓ Tap Add to start chatting.":"Couldn’t find that person. Check their name or number and make sure they have signed up.");
  }catch(e){fcMsg("Couldn’t search Supabase. Check your connection and setup.sql.")}
}
const myProf=(o)=>{const pr=o||profs[me.id]||{};return{id:me.id,name:me.name,about:pr.about||"",hue:typeof pr.hue==="number"?pr.hue:undefined,ts:Date.now(),pid:FC.pid,num:FC.num}};
function startLocal(){
  local=true;
  let uid=cloudUserId||LS.g("fc-uid");if(!uid){uid="u"+rid()}LS.s("fc-uid",uid);
  me.id=uid;profs=J("fc-profs",{});own=J("fc-own",{ids:[],hidden:[]});
  const b=J("fc-chat:bot",null);if(b&&b.length)chats.bot=b;
  const bn=E("div","banner",cloudDb?"Chats sync through Supabase. Tap Add contact and search by name or mobile number.":"Chats are saved on this device. Tap Add contact and type your friend’s name or mobile number.");
  bn.onclick=()=>bn.remove();$("#banner").append(bn);
  let pr=J("fc-prof",null);if(!(pr&&pr.name)&&LS.g("fc-name")){pr={id:uid,name:LS.g("fc-name"),about:"",ts:Date.now(),num:LS.g("fc-num")||""};LS.s("fc-prof",JSON.stringify(pr))}
  if(pr&&pr.name){pr.id=uid;me.name=pr.name;profs[uid]=pr;setTimeout(pushSetup,2000);if(cloudDb)cloudSaveProfile(pr).catch(()=>note("Couldn’t sync your profile to Supabase."));fcStart(pr);$("#me").replaceChildren(avatar({id:uid,name:pr.name},30))}else showMe();
  renderList();
}
const saveProfs=()=>{const o={};for(const k in profs)if(k!==me.id)o[k]=profs[k];LS.s("fc-profs",JSON.stringify(o))};
function dsend(dc,o){try{if(dc.readyState==="open")dc.send(JSON.stringify(o))}catch(e){}}
function deliver(id,m){if(!rtcOpen(id)){if(!m.call)pushTo(id,"msg",m);return}dsend(rtc[id].dc,{t:"m",id:m.id,text:m.text||"",img:m.img,aud:m.aud,dur:m.dur,ts:m.ts})}
function flush(id){for(const m of msgs(id))if(m.from===me.id&&!m.d&&!m.call)deliver(id,m)}
function sendLocal(id,part){
  const m=Object.assign({id:rid(),from:me.id,ts:Date.now()},part);
  const c=cid(id);(chats[c]=msgs(id)).push(m);saveChat(c);renderMsgs(true);renderList();
  if(cloudDb)cloudSendMessage(id,m);else deliver(id,m);
}
function onPeerMsg(dc,raw){
  let o;try{o=JSON.parse(raw)}catch(e){return}
  if(o.t==="hello"&&o.p&&o.p.id){
    const p=o.p;
    if(p.id===me.id){note("That’s this same browser profile — connect from a different device or browser.");try{dc.close()}catch(e){}return}
    dc._pid=p.id;rtc[p.id]={pc:dc._pc,dc};profs[p.id]=p;saveProfs();if(dc._find&&!own.ids.includes(p.id)){FC.found[p.id]=p;FC.finding=false;fcMsg("Found ✓ Tap Add to start chatting.");renderPeople();return}
    own.hidden=own.hidden.filter(x=>x!==p.id);if(!own.ids.includes(p.id)){own.ids.push(p.id);saveOwn()}
    flush(p.id);renderList();updateSub();
    if(!dc._said){dc._said=1;note("Connected with "+(p.name||"a friend")+" ⚡");$("#ovAdd").classList.remove("show")}
    return;
  }
  const id=dc._pid;if(!id)return;
  if(o.t&&callMsg(id,o))return;
  if(o.t==="ty"){typingFrom[id]=1;clearTimeout(dc._tt);dc._tt=setTimeout(()=>{delete typingFrom[id];renderList();updateSub()},2500);renderList();updateSub();return}
  if(o.t==="ack"){const m=msgs(id).find(x=>x.id===o.id);if(m&&!m.d){m.d=1;saveChat(cid(id));if(active===id)renderMsgs()}return}
  if(o.t==="m"&&o.id){
    dsend(dc,{t:"ack",id:o.id});
    const list=msgs(id);if(list.some(x=>x.id===o.id))return;
    const m={id:o.id,from:id,ts:Math.min(+o.ts||Date.now(),Date.now()),text:String(o.text||"").slice(0,2000)};
    if(o.img&&String(o.img).startsWith("data:image/")&&String(o.img).length<200000)m.img=o.img;
    if(o.aud&&/^data:audio\//.test(String(o.aud))&&String(o.aud).length<200000){m.aud=o.aud;m.dur=Math.min(+o.dur||0,60)}
    list.push(m);list.sort((a,b)=>a.ts-b.ts);delete typingFrom[id];
    saveChat(cid(id));notify(id,m);
    if(active===id){if(document.hasFocus())markRead();renderMsgs()}renderList();
  }
}
function wire(dc,pc){
  dc._pc=pc;pc.ontrack=onTrack;dc.onopen=()=>dsend(dc,{t:"hello",p:myProf()});
  dc.onmessage=e=>onPeerMsg(dc,e.data);
  dc.onclose=()=>{const id=dc._pid;if(call&&call.id===id)endCall("Connection lost");if(id&&rtc[id]&&rtc[id].dc===dc){delete rtc[id];delete typingFrom[id];renderList();updateSub()}};
}
const ICE={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:["turn:eu-0.turn.peerjs.com:3478","turn:us-0.turn.peerjs.com:3478"],username:"peerjs",credential:"peerjsp"}]};


/* ===== Sign-up, find-by-name/number (PeerJS free public signaling, no account) ===== */
const FC={pid:"",num:"",ids:[],peers:[],sig:"",finding:false,found:{}};
let fcReconnectTimer=null;
const slug=n=>String(n||"").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,24);
const fcMsg=t=>{const e=$("#fmsg");if(e)e.textContent=t||""};
function fcPeer(id){return new Promise((ok,no)=>{
  let p;try{p=new Peer(id,{config:ICE})}catch(e){no("lib");return}
  const to=setTimeout(()=>{try{p.destroy()}catch(e){}no("timeout")},15000);
  p.on("open",()=>{clearTimeout(to);ok(p)});
  p.on("error",e=>{clearTimeout(to);no(e&&e.type||"error")});
})}
async function fcPeerRetry(id){
  for(let i=0;i<8;i++){try{return await fcPeer(id)}catch(e){if(e!=="unavailable-id"||i===7)throw e;await new Promise(r=>setTimeout(r,4000))}}
}
function fcConn(c){
  c.on("open",()=>{const dc=c.dataChannel,pc=c.peerConnection;if(!dc||!pc)return;dc._find=c._find;wire(dc,pc);dsend(dc,{t:"hello",p:myProf()})});
}
function fcHook(p){
  p.on("connection",fcConn);
  p.on("disconnected",()=>{try{p.reconnect()}catch(e){}});
  p.on("error",e=>{if(e&&e.type==="peer-unavailable"&&FC.finding){FC.finding=false;fcMsg("Couldn’t find that person. Check the spelling, and make sure they have signed up and have Flash Chat open.")}});
}
async function fcRegister(name,num){
  const s=slug(name);
  if(s.length<3)return"Use at least 3 letters or numbers in your name (a–z, 0–9).";
  let ids;
  if(MODE2){num=String(num||"").replace(/\D/g,"");if(num.length<6||num.length>15)return"Enter your phone number (6 to 15 digits).";ids=["flashchat2n-"+num,"flashchat2a-"+s]}
  else ids=["flashchat1-"+s];
  const sig=ids.join("|");
  if(FC.sig===sig&&FC.peers.length)return true;
  FC.peers.forEach(p=>{try{p.destroy()}catch(e){}});FC.peers=[];FC.ids=[];FC.sig="";
  const got=[];
  for(let k=0;k<ids.length;k++){
    try{const p=await fcPeerRetry(ids[k]);fcHook(p);got.push(p);FC.ids.push(ids[k])}
    catch(e){
      if(k===0){got.forEach(p=>{try{p.destroy()}catch(x){}});FC.ids=[];
        return e==="unavailable-id"?(MODE2?"That number is already signed up.":"That name is already taken. Try another."):e==="lib"?"Couldn’t load the connection service. Check your internet and reload.":"Couldn’t reach the connection service. Check your internet and try again."}
      /* name id taken in number mode: number still works */
    }
  }
  FC.peers=got;FC.sig=sig;FC.pid=ids[0];FC.num=MODE2?num:"";
  return true;
}
function fcConnect(pid){
  const p=FC.peers[0];if(!p||!pid)return null;
  const c=p.connect(pid,{reliable:true});fcConn(c);
  setTimeout(()=>{if(!c.open){try{c.close()}catch(e){}}},12000);return c;
}
function fcReconnect(){
  if(!FC.peers.length)return;
  for(const id of contacts()){
    if(rtcOpen(id))continue;const pr=profs[id];if(!pr)continue;
    const pid=pr.pid;if(pid&&!FC.ids.includes(pid))fcConnect(pid);
  }
}
function fcTarget(q){
  q=String(q||"").trim();if(!q)return"";
  const d=q.replace(/\D/g,"");
  if(MODE2&&d.length>=6&&/^[+\d\s()-]+$/.test(q)){let n=d;if(!q.startsWith("+")){const cc=LS.g("fc-cc")||"";n=d.replace(/^0+/,"");if(!(cc&&n.startsWith(cc)&&n.length>10))n=cc+n}return"flashchat2n-"+n}
  const s=slug(q);if(!s)return"";
  return(MODE2?"flashchat2a-":"flashchat1-")+s;
}
function fcFind(){
  if(cloudDb){const q=$("#aq").value.trim();if(!q){fcMsg("Type your friend’s name or number.");return}cloudFind(q);return}
  const q=$("#aq").value,id=fcTarget(q);
  if(!id){fcMsg(MODE2?"Type your friend’s name or number.":"Type your friend’s name.");return}
  if(!FC.peers.length){
    fcMsg("Connecting your account…");
    fcRegister(me.name||LS.g("fc-name"),(J("fc-prof",null)||{}).num||LS.g("fc-num")).then(r=>{if(r===true&&FC.peers.length){fcReconnect();fcFind()}else fcMsg(r===true?"Couldn’t connect. Check your internet and try again.":r)});
    return}
  if(FC.ids.includes(id)){fcMsg("That’s you!");return}
  FC.found={};renderPeople();FC.finding=true;fcMsg("Looking for “"+q.trim()+"”…");
  const c=fcConnect(id);if(!c)return;c._find=1;
  c.on("open",()=>{FC.finding=false;fcMsg("Found ✓")});
  setTimeout(()=>{if(FC.finding){FC.finding=false;fcMsg("Couldn’t reach them. They need to be signed up and have Flash Chat open.")}},13000);
}
function fcStart(pr){
  fcRegister(pr.name,pr.num||LS.g("fc-num")).then(r=>{if(r!==true){if(!cloudDb)note(r);return}if(cloudDb)cloudSaveProfile(Object.assign({},pr,{pid:FC.pid})).catch(()=>note("Couldn’t sync your call connection to Supabase."));fcMsg("You’re online ✓ Friends can find you by your name or number.");fcReconnect();if(!fcReconnectTimer)fcReconnectTimer=setInterval(fcReconnect,20000)});
}
$("#findBtn").onclick=fcFind;
$("#aq").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();fcFind()}});

function mkCP(r){
  const c=call,cp=new RTCPeerConnection(ICE);c.cp=cp;cp.ontrack=onTrack;
  cp.onicecandidate=e=>{if(e.candidate)dsend(r.dc,{t:"ice",c:e.candidate})};
  cp.onconnectionstatechange=()=>{if(call!==c)return;if(cp.connectionState==="connected")connected();else if(cp.connectionState==="failed")endCall("Call failed")};
  return cp}
async function flushIce(cp){const c=call;if(!c||!c.pi)return;for(const x of c.pi.splice(0)){try{await cp.addIceCandidate(x)}catch(e){}}}

/* ===== Voice calls ===== */
const MIC="<svg viewBox=\"0 0 24 24\"><rect x=\"9\" y=\"3\" width=\"6\" height=\"12\" rx=\"3\"/><path d=\"M5 11a7 7 0 0 0 14 0M12 18v3\"/></svg>";
let call=null,ringT=null;
const ra=$("#ra"),cEl=$("#call"),MC={audio:{echoCancellation:true,noiseSuppression:true}};
const AC=()=>{actx=actx||new(window.AudioContext||window.webkitAudioContext)();actx.resume&&actx.resume();return actx};
function ringTone(on,out){clearInterval(ringT);ringT=null;bgRing(!!on&&!out&&document.hidden);if(!on){closeNote("fc-call");return}const f=()=>{try{const c=AC();[0,.24].forEach(d=>{const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+d;o.connect(g);g.connect(c.destination);o.frequency.value=out?440:d?740:620;g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.start(t);o.stop(t+.22)})}catch(e){}};f();ringT=setInterval(f,out?3000:1800)}
const callUI=(st,t)=>{cEl.className="call show "+st+(call&&call.video?" vid":"")+(call&&call.ai?" ai":"")+(call&&call.live?" live":"");$("#cst").textContent=t};
const VC={audio:MC.audio,video:{facingMode:"user",width:{ideal:640},height:{ideal:480}}};
const setLocal=st=>{const v=$("#lvid");v.srcObject=st;v.hidden=!(st&&st.getVideoTracks().length)};
function logCall(id,text,miss){const m={id:rid(),from:miss?id:me.id,ts:Date.now(),text,call:1,miss:miss?1:0},c=cid(id);(chats[c]=msgs(id)).push(m);saveChat(c);if(active===id)renderMsgs(true);renderList()}
function begin(id,role,v){call={id,role,t0:0,muted:false,video:!!v};setLocal(null);$("#cname").textContent=nameOf(id);$("#cavi").replaceChildren(avatar({id,name:nameOf(id)},112));$("#cbg").style.background=grad(id);cEl.style.setProperty("--rv",0);cEl.style.setProperty("--lv",0)}
function meter(st,k){try{const c=AC(),a=c.createAnalyser();a.fftSize=256;c.createMediaStreamSource(st).connect(a);const d=new Uint8Array(a.frequencyBinCount),f=()=>{if(!call)return;a.getByteFrequencyData(d);let s=0;for(const v of d)s+=v;cEl.style.setProperty(k,Math.min(1,s/d.length/70).toFixed(2));requestAnimationFrame(f)};f()}catch(e){}}
function connected(){if(!call||call.t0)return;call.t0=Date.now();clearTimeout(call.to);ringTone(0);callUI("act","0:00");call.iv=setInterval(()=>{if(call)$("#cst").textContent=fmt(Math.floor((Date.now()-call.t0)/1000))},500)}
function endCall(txt,miss){
  if(!call)return;const c=call;call=null;clearInterval(c.iv);clearTimeout(c.to);ringTone(0);
  delete callLinks[c.id];
  try{c.st&&c.st.getTracks().forEach(t=>t.stop())}catch(e){}
  try{if(c.cp){c.cp.getTransceivers().forEach(t=>{try{t.stop()}catch(e){}});c.cp.close()}}catch(e){}
  ra.srcObject=null;setLocal(null);try{speechSynthesis.cancel()}catch(e){}
  if(c.ai){c.stopped=true;try{c.rec&&c.rec.abort()}catch(e){}aiSt("");const av=$("#aiav");av.classList.remove("talk","listen")}
  const d=c.t0?Math.round((Date.now()-c.t0)/1000):0;
  const ic=c.video?"🎥 ":"📞 ";logCall(c.id,c.t0?ic+(c.video?"Video":"Voice")+" call · "+fmt(d):ic+(txt||"Call ended"),miss&&!c.t0);
  callUI("end",c.t0?"Call ended · "+fmt(d):txt||"Call ended");setTimeout(()=>{if(!call)cEl.className="call"},1200)
}

async function getMedia(v){
  const g=c=>navigator.mediaDevices.getUserMedia(c);
  if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){
    try{return{st:await g(v?VC:MC)}}catch(e){}
    if(v){try{return{st:await g(MC),msg:"Camera unavailable — joining with audio only."}}catch(e){}}
  }
  return{st:new MediaStream(),msg:micHelp()+" You can still hear and see your friend."};
}
function ensureRecv(pc,st,video){
  try{
    if(!st.getAudioTracks().length)pc.addTransceiver("audio",{direction:"recvonly"});
    if(video&&!st.getVideoTracks().length)pc.addTransceiver("video",{direction:"recvonly"});
  }catch(e){}
}

async function startCall(id,v){
  if(call)return;
  if(id==="bot"){startAiCall(v);return}
  const useCloud=!rtcOpen(id)&&cloudDb&&isCloudUserId(id);
  if(!rtcOpen(id)&&!useCloud){
    if(local&&PUSH_ON()&&!window._pw){window._pw=1;pushTo(id,"call");try{fcReconnect()}catch(e){}note("Calling "+nameOf(id)+"… they’ll get a ringing alert. Keep this screen open.");let tk=0;const t0=Date.now(),iv=setInterval(()=>{if(++tk%5===0)try{fcReconnect()}catch(e){}if(rtcOpen(id)){clearInterval(iv);window._pw=0;startCall(id,v)}else if(Date.now()-t0>60000){clearInterval(iv);window._pw=0;note("No answer")}},1000);return}
    note(local?"They’re offline right now. Connect first: Add contact → Connect a friend.":"Voice calls need a direct connection — use Add contact → Connect a friend.");return}
  if(useCloud&&!cloudRealtimeReady){note("Supabase call connection isn’t ready. Try again in a moment.");return}
  const gm=await getMedia(v),st=gm.st;if(gm.msg)note(gm.msg);
  if(call||(!useCloud&&!rtcOpen(id))){st.getTracks().forEach(t=>t.stop());return}
  const r=useCloud?(callLinks[id]=cloudCallLink(id)):rtc[id];
  begin(id,"out",v);call.st=st;setLocal(st);callUI("act ring","Ringing…");ringTone(1,1);meter(st,"--lv");dsend(r.dc,{t:"ring",v:v?1:0});
  call.to=setTimeout(()=>{if(call&&!call.t0){dsend(r.dc,{t:"end"});endCall("No answer")}},40000)
}
function onTrack(e){const st=e.streams[0]||new MediaStream([e.track]);if(ra.srcObject!==st){ra.srcObject=st;if(call)meter(st,"--rv")}ra.play&&ra.play().catch(()=>{});if(call){if(e.track.kind==="video"){call.video=true;call.live=1}connected();callUI("act",$("#cst").textContent)}}
function callMsg(id,o){
  const T=o.t;if(!["ring","accept","decline","busy","end","sdp","ice"].includes(T))return false;
  const r=callLinks[id]||rtc[id];if(!r)return true;
  if(T==="ring"){
    if(call){dsend(r.dc,{t:"busy"});return true}
    begin(id,"in",o.v);callUI("in ring",o.v?"Incoming video call":"Incoming voice call");ringTone(1);beep();
    if(!document.hasFocus())sysNote("📞 "+nameOf(id)+" is calling",{body:o.v?"Incoming video call · Flash Chat":"Incoming voice call · Flash Chat",tag:"fc-call",renotify:true,requireInteraction:true,vibrate:[600,300,600,300,600,300,600],data:{open:id}});
    call.to=setTimeout(()=>{if(call&&!call.t0)endCall("Missed call",1)},40000);return true}
  if(!call||call.id!==id)return true;
  if(T==="accept"&&call.role==="out"){ringTone(0);callUI("act","Connecting…");(async()=>{try{const cp=mkCP(r);call.st.getTracks().forEach(t=>cp.addTrack(t,call.st));ensureRecv(cp,call.st,call.video);await cp.setLocalDescription(await cp.createOffer());dsend(r.dc,{t:"sdp",d:{type:"offer",sdp:cp.localDescription.sdp}})}catch(e){endCall("Call failed")}})()}
  else if(T==="ice"&&o.c){if(call.cp&&call.cp.remoteDescription){call.cp.addIceCandidate(o.c).catch(()=>{})}else(call.pi=call.pi||[]).push(o.c)}
  else if(T==="sdp"&&o.d){(async()=>{try{const cp=call.cp||mkCP(r);await cp.setRemoteDescription(o.d);await flushIce(cp);if(o.d.type==="offer"){if(call.st)call.st.getTracks().forEach(t=>cp.addTrack(t,call.st));await cp.setLocalDescription(await cp.createAnswer());dsend(r.dc,{t:"sdp",d:{type:"answer",sdp:cp.localDescription.sdp}})}}catch(e){endCall("Call failed")}})()}
  else if(T==="decline")endCall("Call declined");
  else if(T==="busy")endCall("Line busy");
  else if(T==="end")endCall(call.role==="in"?"Missed call":"Call ended",call.role==="in");
  return true}
$("#callBtn").onclick=()=>active&&startCall(active);
$("#vidBtn").onclick=()=>active&&startCall(active,1);
$("#ccam").onclick=e=>{if(!call||!call.st)return;const b=e.currentTarget.classList.toggle("on");call.st.getVideoTracks().forEach(t=>t.enabled=!b)};
$("#cacc").onclick=async()=>{
  if(!call||call.role!=="in")return;const c=call;ringTone(0);clearTimeout(c.to);const gm=await getMedia(c.video),st=gm.st;if(gm.msg)note(gm.msg);
  if(call!==c){st.getTracks().forEach(t=>t.stop());return}
  c.st=st;setLocal(st);meter(st,"--lv");callUI("act","Connecting…");const r=callLinks[c.id]||rtc[c.id];if(r)dsend(r.dc,{t:"accept"})
};
$("#cend").onclick=()=>{if(!call)return;const c=call,r=callLinks[c.id]||rtc[c.id];if(c.id!=="bot"&&r)dsend(r.dc,{t:!c.t0&&c.role==="in"?"decline":"end"});endCall(c.t0?"":c.role==="in"?"Declined call":"Call cancelled")};
$("#cmute").onclick=e=>{if(!call)return;call.muted=!call.muted;if(call.ai){call.stopped=call.muted;if(call.muted){try{call.rec&&call.rec.abort()}catch(x){}aiSt("Muted")}else aiListenOnce(call)}e.currentTarget.classList.toggle("on",call.muted);call.st&&call.st.getAudioTracks().forEach(t=>t.enabled=!call.muted)};

/* ===== Sign-up: country + mobile number, then name ===== */
const CTRY="IN:India:91,US:United States:1,GB:United Kingdom:44,CA:Canada:1,AU:Australia:61,AE:United Arab Emirates:971,SA:Saudi Arabia:966,PK:Pakistan:92,BD:Bangladesh:880,LK:Sri Lanka:94,NP:Nepal:977,BT:Bhutan:975,MV:Maldives:960,AF:Afghanistan:93,ID:Indonesia:62,MY:Malaysia:60,SG:Singapore:65,TH:Thailand:66,PH:Philippines:63,VN:Vietnam:84,CN:China:86,JP:Japan:81,KR:South Korea:82,HK:Hong Kong:852,TW:Taiwan:886,DE:Germany:49,FR:France:33,IT:Italy:39,ES:Spain:34,PT:Portugal:351,NL:Netherlands:31,BE:Belgium:32,CH:Switzerland:41,AT:Austria:43,SE:Sweden:46,NO:Norway:47,DK:Denmark:45,FI:Finland:358,IE:Ireland:353,PL:Poland:48,RU:Russia:7,UA:Ukraine:380,TR:Turkey:90,GR:Greece:30,IL:Israel:972,QA:Qatar:974,KW:Kuwait:965,OM:Oman:968,BH:Bahrain:973,IR:Iran:98,IQ:Iraq:964,EG:Egypt:20,NG:Nigeria:234,GH:Ghana:233,KE:Kenya:254,ZA:South Africa:27,ET:Ethiopia:251,TZ:Tanzania:255,UG:Uganda:256,MA:Morocco:212,DZ:Algeria:213,BR:Brazil:55,MX:Mexico:52,AR:Argentina:54,CO:Colombia:57,CL:Chile:56,PE:Peru:51,NZ:New Zealand:64".split(",").map(x=>x.split(":")).sort((a,b)=>a[1].localeCompare(b[1]));
(()=>{const sel=$("#cc"),rg=((navigator.language||"").split("-")[1]||"").toUpperCase();let def="IN";
  for(const[iso,nm,dc]of CTRY){const o=E("option","",String.fromCodePoint(...[...iso].map(ch=>127397+ch.charCodeAt(0)))+" "+nm+" +"+dc);o.value=dc;o.dataset.iso=iso;if(iso===def)o.selected=true;sel.append(o)}})();
let authDone=LS.g("fc-done")==="1",authCbs=[];
const whenAuthed=f=>authDone?f():authCbs.push(f);
const aStep=n=>["a1","a2","a3"].forEach((x,i)=>$("#"+x).hidden=i+1!==n);
function authShow(){if(authDone)return;$("#auth").style.display="flex";aStep(1);setTimeout(()=>$("#numA").focus(),300)}
function authFinish(){authDone=true;LS.s("fc-done","1");const a=$("#auth");a.classList.add("out");setTimeout(()=>a.remove(),500);authCbs.splice(0).forEach(f=>f())}
function numGo(){
  const cc=$("#cc").value,nat=$("#numA").value.replace(/\D/g,"").replace(/^0+/,"");
  if(nat.length<5||(cc+nat).length>15){$("#am1").textContent="Enter a valid mobile number for the selected country (without the country code).";return}
  LS.s("fc-num",cc+nat);LS.s("fc-cc",cc);aStep(2);setTimeout(()=>$("#nameA").focus(),100)}
function nameGo(){
  const n=$("#nameA").value.trim().slice(0,24);
  if(slug(n).length<3){$("#am2").textContent="Use at least 3 letters or numbers in your name.";return}
  LS.s("fc-name",n);try{localStorage.removeItem("fc-prof")}catch(e){}aStep(3);permInit()}
$("#numGo").onclick=numGo;$("#numA").addEventListener("keydown",e=>{if(e.key==="Enter")numGo()});
$("#nameGo").onclick=nameGo;$("#nameA").addEventListener("keydown",e=>{if(e.key==="Enter")nameGo()});
function permInit(){if(!navigator.mediaDevices){$("#am3").textContent="This page isn’t on a secure https link, so the browser can’t ask for the microphone and camera. Open the https link of this app to use calls.";$("#allowBtn").textContent="Continue";$("#skipPerm").style.display="none"}}
$("#allowBtn").onclick=async()=>{
  const b=$("#allowBtn");
  if(!navigator.mediaDevices||b.dataset.done){LS.s("fc-perm","1");authFinish();return}
  let ok=0;for(const c of[{audio:true,video:true},{audio:true}]){try{const s=await navigator.mediaDevices.getUserMedia(c);s.getTracks().forEach(t=>t.stop());ok=1;break}catch(e){}}
  if(ok){LS.s("fc-perm","1");authFinish();return}
  $("#am3").textContent="Blocked. Tap the lock icon next to the address bar, choose Permissions, allow Microphone and Camera, then reload. You can continue for now.";
  b.textContent="Continue";b.dataset.done=1};
$("#skipPerm").onclick=()=>{LS.s("fc-perm","1");authFinish()};

addEventListener("pagehide",()=>FC.peers.forEach(p=>{try{p.destroy()}catch(e){}}));
$("#logout").onclick=()=>{if(!confirm("Log out and clear all chats and contacts on this device?"))return;FC.peers.forEach(p=>{try{p.destroy()}catch(e){}});try{Object.keys(localStorage).filter(k=>/^fc-/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}location.reload()};

/* ===== Flash AI: brain + voice call (speech-to-text in, text-to-speech out) ===== */
const AIJ=["Why did the message cross the network? To get to the other inbox!","I told my phone a joke, but the screen didn’t crack up.","Why was the computer cold? It left its Windows open."];
function aiBrain(t){
  const s=t.toLowerCase().trim();
  const m=s.match(/(-?\d+(?:\.\d+)?)\s*(plus|\+|minus|-|times|\*|×|multiplied by|divided by|÷|\/)\s*(-?\d+(?:\.\d+)?)/);
  if(m){const a=+m[1],b=+m[3],o=m[2],r=/plus|\+/.test(o)?a+b:/minus|-/.test(o)?a-b:/times|\*|×|multiplied/.test(o)?a*b:b?a/b:NaN;return isFinite(r)?a+" "+o+" "+b+" is "+(+r.toFixed(4))+".":"I can’t divide by zero."}
  const R=[[/\b(bye|goodbye|see you|hang up)\b/,"Goodbye! Talk to you soon."],
  [/how are you|how(’|')?s it going/,"I’m doing great, thanks for asking! How are you?"],
  [/\b(hi|hello|hey|hola)\b/,"Hey there! Great to hear you. What’s on your mind?"],
  [/your name|who are you|what are you/,"I’m Flash AI, the built-in assistant of Flash Chat."],
  [/\btime\b/,()=>"It’s "+new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+"."],
  [/\b(date|today|day is it)\b/,()=>"Today is "+new Date().toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})+"."],
  [/joke|funny/,()=>AIJ[Math.floor(Math.random()*AIJ.length)]],
  [/thank/,"You’re welcome!"],
  [/help|what can you do|how do i|add (a )?(contact|friend)/,"Tap Add contact, type your friend’s name, and once they’re online you can message, send voice notes and photos, or call them. You can also just chat with me."],
  [/weather|news|stock|price/,"I can’t look things up online yet, but I can chat, tell jokes, do quick maths, and tell you the time or date."]];
  for(const[r,a]of R)if(r.test(s))return typeof a==="function"?a():a;
  return["Interesting! Tell me more.","I hear you. Go on.","Got it. What else is on your mind?","Nice! Want to hear a joke?"][Math.floor(Math.random()*4)]}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,LANG=navigator.language||"en-US";
const micHelp=()=>window.isSecureContext?"The microphone is blocked. Allow it in your browser’s site settings, then try again. You can also type below.":"This page isn’t on a secure https link, so the browser blocks the microphone and camera. Open the https link of this app (not a downloaded file).";
const aiSt=t=>{const e=$("#aist");if(e)e.textContent=t||""};
const aiFace=(k,on)=>$("#aiav").classList.toggle(k,on);
function aiListenOnce(c){
  if(!c||call!==c||c.stopped||c.busy||c.nomic)return;
  if(!SR){c.nomic=1;aiSt("Voice input isn’t supported in this browser. Type below and I’ll answer out loud.");return}
  try{c.rec&&c.rec.abort()}catch(e){}
  const r=new SR();c.rec=r;r.lang=LANG;r.interimResults=true;r.continuous=false;let fin="";
  r.onstart=()=>{c.ef=0;aiSt("Listening…");aiFace("listen",1)};
  r.onresult=e=>{let t="";for(let i=e.resultIndex;i<e.results.length;i++){t+=e.results[i][0].transcript;if(e.results[i].isFinal)fin+=e.results[i][0].transcript}aiSt("“"+(fin||t)+"”")};
  r.onerror=e=>{if(/not-allowed|service-not-allowed|audio-capture/.test(e.error)){c.nomic=1;aiSt(micHelp())}};
  r.onend=()=>{aiFace("listen",0);if(call!==c||c.busy||c.stopped)return;if(fin.trim())aiHandle(c,fin.trim());else if(!c.nomic)setTimeout(()=>aiListenOnce(c),400)};
  try{r.start()}catch(e){if((c.ef=(c.ef||0)+1)<5)setTimeout(()=>aiListenOnce(c),800)}}
function aiHandle(c,text){
  if(call!==c||c.busy)return;c.busy=true;try{c.rec&&c.rec.abort()}catch(e){}
  aiSt("Thinking…");const bye=/\b(bye|goodbye|hang up)\b/i.test(text);
  setTimeout(()=>aiSay(c,aiBrain(text),bye),600)}
function aiSay(c,text,end){
  if(call!==c)return;c.busy=true;c.sd=0;aiSt(text);aiFace("talk",1);
  c.pv=setInterval(()=>cEl.style.setProperty("--rv",(Math.random()*.8).toFixed(2)),120);
  const ms=Math.max(2500,text.length*85),to=setTimeout(()=>done(),ms+4000);
  function done(){if(c.sd)return;c.sd=1;clearTimeout(to);clearInterval(c.pv);aiFace("talk",0);cEl.style.setProperty("--rv",0);if(call!==c)return;c.busy=false;if(end){$("#cend").click();return}aiListenOnce(c)}
  try{const u=new SpeechSynthesisUtterance(text);u.lang=LANG;u.onend=u.onerror=done;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){setTimeout(done,ms)}}
async function startAiCall(v){
  if(call)return;
  try{speechSynthesis.speak(new SpeechSynthesisUtterance(""))}catch(e){}AC();
  begin("bot","out",v);const c=call;c.ai=1;c.busy=true;
  let st=null;
  if(v){if(navigator.mediaDevices){try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user"}})}catch(e){}}if(!st)note(micHelp().replace("The microphone is","The camera is").replace("microphone and camera","camera"))}
  if(call!==c){st&&st.getTracks().forEach(t=>t.stop());return}
  c.st=st;if(st)setLocal(st);
  connected();aiSay(c,"Hi! I’m Flash AI. I’m listening, go ahead and talk to me.")}
const aiGo=()=>{const i=$("#aiin"),t=i.value.trim();i.value="";if(t&&call&&call.ai)aiHandle(call,t)};
$("#aisend").onclick=aiGo;$("#aiin").addEventListener("keydown",e=>{if(e.key==="Enter")aiGo()});

const LOGO="data:image/png;base64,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";
document.querySelectorAll("img[data-logo]").forEach(i=>i.src=LOGO);
(()=>{const it=$("#intro"),go=()=>{it.classList.add("out");setTimeout(()=>it.remove(),500);authShow()};
  if(/[#&]c=/.test(location.hash)){it.remove();authShow();return}
  $("#introGo").onclick=go;document.addEventListener("keydown",function k(e){if(e.key==="Enter"&&document.body.contains(it)){go();document.removeEventListener("keydown",k)}})})();
async function init(){
  renderList();
  try{
    if(await cloudStart()){
      const {data,error}=await cloudDb.from("profiles").select("name,phone,about,hue,peer_id").eq("user_id",cloudUserId).maybeSingle();
      if(error)throw error;
      if(data){const pr={id:cloudUserId,name:data.name,num:data.phone,about:data.about||"",hue:data.hue,pid:data.peer_id};LS.s("fc-prof",JSON.stringify(pr));me.name=pr.name}
      startLocal();cloudWatch();return;
    }
  }catch(e){cloudDb=null;cloudUserId=null;online=false;note("Supabase isn’t configured or reachable. Using local storage and PeerJS for now.")}
  startLocal();
}
init();
