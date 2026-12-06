/* Flash Chat service worker: system notifications (home/lock screen) + wake-up pushes when the app is closed. */
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));

self.addEventListener("push",e=>{e.waitUntil((async()=>{
  let items=[];
  try{
    const c=await (await caches.open("fc-cfg")).match("/cfg");
    const url=c&&(await c.json()).url;
    const sub=await self.registration.pushManager.getSubscription();
    if(url&&sub){
      const r=await fetch(url+"/peek",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({endpoint:sub.endpoint})});
      items=(await r.json()).items||[];
    }
  }catch(x){}
  const wins=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  wins.forEach(w=>{try{w.postMessage({inbox:1})}catch(x){}});
  if(wins.some(w=>w.focused&&w.visibilityState==="visible"))return;   // app is on screen: it already shows the message itself
  if(!items.length)items=[{kind:"msg",from:""}];
  items=items.filter(i=>i.kind==="msg"||Date.now()-i.ts<45000);
  const call=items.filter(i=>i.kind==="call").pop();
  if(call){
    await self.registration.showNotification("📞 "+(call.from||"Someone")+" is calling",{
      body:"Tap to answer in Flash Chat",tag:"fc-call",renotify:true,requireInteraction:true,
      vibrate:[600,300,600,300,600,300,600,300,600],data:{call:1}});
  }
  const msgs=items.filter(i=>i.kind==="msg"),by={};
  msgs.forEach(i=>{by[i.from]=(by[i.from]||0)+1});
  for(const f in by){
    await self.registration.showNotification((f||"New message")+" · Flash Chat",{
      body:by[f]>1?by[f]+" new messages":"New message",tag:"fc-msg-"+f,renotify:true,vibrate:[200,100,200],data:{}});
  }
})())});

self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const id=e.notification.data&&e.notification.data.open;
  e.waitUntil((async()=>{
    const all=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    if(all.length){const c=all[0];try{await c.focus()}catch(x){}if(id)c.postMessage({open:id});return}
    await self.clients.openWindow(self.registration.scope);
  })());
});
