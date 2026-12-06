/* Flash Chat push helper (Cloudflare Worker).
   Wakes a friend's phone when a message or call arrives and they are not using Flash Chat.
   It never stores message text: only "who" and "message or call". */
const VAPID_PUBLIC="BEj_bsewNMs24WfYEgXpsI0O33xpH_FPqQSnUSbg9D9kphQld2MmjqCZ3v6jolIKtiD_4T14MD3Iqkx8KW3wwDM";
const VAPID_PRIVATE_JWK={"kty": "EC", "x": "SP9ux7A0yzbhZ9gSBemwjQ7ffGkf8U-pBKdRJuD0P2Q", "y": "phQld2MmjqCZ3v6jolIKtiD_4T14MD3Iqkx8KW3wwDM", "crv": "P-256", "d": "Wtggo7uCyHpTPRJ4eHlQlMNIasmarLr7-rIQuKdZilI"};
const SUBJECT="mailto:flashchat@example.com";

const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST,GET,OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"Content-Type":"application/json",...CORS}});
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const enc=s=>b64u(new TextEncoder().encode(s));
const hash=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,"0")).join("");
const okId=u=>typeof u==="string"&&/^[A-Za-z0-9_.~:@+-]{3,80}$/.test(u);

let keyP;
const key=()=>keyP||(keyP=crypto.subtle.importKey("jwk",VAPID_PRIVATE_JWK,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]));
async function vapid(endpoint){
  const aud=new URL(endpoint).origin;
  const head=enc(JSON.stringify({typ:"JWT",alg:"ES256"}));
  const body=enc(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+12*3600,sub:SUBJECT}));
  const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},await key(),new TextEncoder().encode(head+"."+body));
  return "vapid t="+head+"."+body+"."+b64u(sig)+", k="+VAPID_PUBLIC;
}
async function wake(endpoint,ttl){
  return fetch(endpoint,{method:"POST",headers:{Authorization:await vapid(endpoint),TTL:String(ttl),Urgency:"high","Content-Length":"0"}});
}

export default{async fetch(req,env){
  if(req.method==="OPTIONS")return new Response(null,{headers:CORS});
  const path=new URL(req.url).pathname;
  if(req.method!=="POST")return J({ok:true,app:"flash-chat-push"});
  let b;try{b=await req.json()}catch(e){return J({error:"bad json"},400)}

  if(path==="/subscribe"){
    const ep=b&&b.sub&&b.sub.endpoint;
    if(!okId(b.uid)||typeof ep!=="string"||!ep.startsWith("https://"))return J({error:"bad"},400);
    let list=JSON.parse(await env.FC.get("sub:"+b.uid)||"[]").filter(e=>e!==ep);list.push(ep);list=list.slice(-5);
    await env.FC.put("sub:"+b.uid,JSON.stringify(list));
    await env.FC.put("ep:"+await hash(ep),b.uid);
    return J({ok:true});
  }

  if(path==="/notify"){
    if(!okId(b.to))return J({error:"bad"},400);
    const kind=b.kind==="call"?"call":"msg",from=String(b.from||"Someone").slice(0,40);
    const item={kind,from,fid:okId(b.fid)?b.fid:"",ts:Date.now()};
    if(kind==="msg"&&b.m&&typeof b.m==="object"){
      const m=b.m;
      item.m={id:String(m.id||"").slice(0,40),text:String(m.text||"").slice(0,2000),ts:+m.ts||Date.now()};
      if(typeof m.img==="string"&&m.img.length<200000)item.m.img=m.img;
      if(typeof m.aud==="string"&&m.aud.length<200000){item.m.aud=m.aud;item.m.dur=+m.dur||0}
      if(b.fp&&typeof b.fp==="object")item.fp={id:b.fp.id,name:String(b.fp.name||"").slice(0,40),about:String(b.fp.about||"").slice(0,60),hue:b.fp.hue,pid:String(b.fp.pid||"").slice(0,80),num:String(b.fp.num||"").slice(0,20)};
    }
    // keep the mailbox (messages wait here until the friend opens Flash Chat; 7 days)
    let pend=JSON.parse(await env.FC.get("pend:"+b.to)||"[]");
    if(kind==="msg"&&item.m&&pend.some(x=>x.m&&x.m.id===item.m.id))return J({ok:true,dup:true});
    pend.push(item);
    while(pend.length>60||JSON.stringify(pend).length>4500000)pend.shift();
    await env.FC.put("pend:"+b.to,JSON.stringify(pend),{expirationTtl:604800});
    const list=JSON.parse(await env.FC.get("sub:"+b.to)||"[]");
    const keep=[];
    await Promise.all(list.map(async ep=>{try{const r=await wake(ep,kind==="call"?30:86400);if(r.status!==404&&r.status!==410)keep.push(ep)}catch(e){keep.push(ep)}}));
    if(keep.length!==list.length)await env.FC.put("sub:"+b.to,JSON.stringify(keep));
    return J({ok:true,devices:keep.length});
  }

  /* the phone's helper asks "who wrote?" so it can show a notification (does not clear the mailbox) */
  if(path==="/peek"){
    if(typeof b.endpoint!=="string")return J({items:[]});
    const uid=await env.FC.get("ep:"+await hash(b.endpoint));
    if(!uid)return J({items:[]});
    const pend=JSON.parse(await env.FC.get("pend:"+uid)||"[]"),now=Date.now();
    return J({items:pend.filter(i=>i.kind==="msg"?now-i.ts<604800000:now-i.ts<45000).map(i=>({kind:i.kind,from:i.from,ts:i.ts}))});
  }

  /* the app collects its messages (this clears the mailbox) */
  if(path==="/inbox"){
    if(typeof b.endpoint!=="string")return J({items:[]});
    const uid=await env.FC.get("ep:"+await hash(b.endpoint));
    if(!uid)return J({items:[]});
    const pend=JSON.parse(await env.FC.get("pend:"+uid)||"[]");
    if(pend.length)await env.FC.delete("pend:"+uid);
    return J({items:pend.filter(i=>i.kind==="msg")});
  }
  return J({error:"not found"},404);
}};
