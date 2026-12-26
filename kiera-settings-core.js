/* Device-local preferences and media. No account credentials are sent anywhere. */
(()=>{
  const PREF="kiera-settings-v1",MEDIA_DB="kiera-personal-media-v1";
  const defaults=()=>({
    theme:"system",accent:"pink",font:"charm",background:"pattern",
    weather:{enabled:true,mode:"auto",effect:"petals",city:"hcm",intensity:45,speed:60,wind:true},
    profile:{name:"",email:"",bio:"",avatar:false},
    dashboard:{order:["tasks","notes","focus","countdown"],hidden:[]},
    notifications:{enabled:true,deadline:true,teaching:true,study:true,task:true,lead:3,browser:false},
    music:{mode:"sequential",volume:70},
    region:{language:"en",timezone:"device",dateFormat:"dd/mm/yyyy",timeFormat:"24"},
    calendar:{start:"monday",view:"month",colors:{deadline:"#d66b92",teaching:"#9c7ac9",study:"#70a5d0",task:"#78b4a3",personal:"#e3b972"}},
    personal:{greeting:"",nickname:"",quote:"Hard work, pays off",daily:false}
  });
  const merge=(base,obj)=>{
    if(!obj||typeof obj!=="object"||Array.isArray(obj))return base;
    for(const k of Object.keys(base)){
      if(!Object.hasOwn(obj,k))continue;
      const b=base[k],v=obj[k];
      if(Array.isArray(b)){if(Array.isArray(v))base[k]=v}
      else if(b&&typeof b==="object")base[k]=merge(b,v);
      else if(typeof b===typeof v)base[k]=v
    }return base;
  };
  let prefs=defaults();try{prefs=merge(prefs,JSON.parse(localStorage.getItem(PREF)||"null"))}catch(e){}
  const localZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Ho_Chi_Minh";
  const validZone=z=>{try{new Intl.DateTimeFormat("en",{timeZone:z}).format();return true}catch(e){return false}};
  const zone=()=>prefs.region.timezone!=="device"&&validZone(prefs.region.timezone)?prefs.region.timezone:localZone();
  const locale=()=>prefs.region.language==="vi"?"vi-VN":"en-GB";
  const parts=(date=new Date())=>Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:zone(),year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date).map(x=>[x.type,x.value]));
  const localDate=(date=new Date())=>{const p=parts(date);return new Date(+p.year,+p.month-1,+p.day)};
  const stamp=(date=new Date())=>{const p=parts(date);return p.year+"-"+p.month+"-"+p.day};
  const dateText=d=>{const a=[String(d.getDate()).padStart(2,"0"),String(d.getMonth()+1).padStart(2,"0"),String(d.getFullYear())];return prefs.region.dateFormat==="yyyy-mm-dd"?a.reverse().join("-"):prefs.region.dateFormat==="mm/dd/yyyy"?[a[1],a[0],a[2]].join("/"):a.join("/")};
  const t=(en,vi)=>prefs.region.language==="vi"?vi:en;
  const save=()=>{try{localStorage.setItem(PREF,JSON.stringify(prefs));document.dispatchEvent(new CustomEvent("kiera:preferences",{detail:prefs}));return true}catch(e){return false}};
  let mediaPromise;
  function mediaDB(){if(!mediaPromise)mediaPromise=new Promise((resolve,reject)=>{const q=indexedDB.open(MEDIA_DB,1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains("media"))q.result.createObjectStore("media",{keyPath:"id"})};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(new Error("Media storage is blocked"))}).catch(e=>{mediaPromise=null;throw e});return mediaPromise}
  async function mediaOp(mode,fn){const db=await mediaDB();return new Promise((resolve,reject)=>{const tx=db.transaction("media",mode);let q;try{q=fn(tx.objectStore("media"))}catch(e){reject(e);return}tx.oncomplete=()=>resolve(q?.result);tx.onerror=()=>reject(tx.error||q?.error);tx.onabort=()=>reject(tx.error||new Error("Storage operation cancelled"))})}
  const media={all:()=>mediaOp("readonly",s=>s.getAll()),get:id=>mediaOp("readonly",s=>s.get(id)),put:r=>mediaOp("readwrite",s=>s.put(r)),remove:id=>mediaOp("readwrite",s=>s.delete(id)),db:mediaDB};
  const id=()=>typeof crypto.randomUUID==="function"?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2);
  const palettes={
    pink:{bg:"#ffe8f0",main:"#c2457a",line:"#f7b6cf",ink:"#5a2a40",darkBg:"#2b1620",darkCard:"#41212f",darkLine:"#7a3b58",darkMain:"#ff9ec4",darkInk:"#ffe3ee"},
    lavender:{bg:"#f0e6ff",main:"#8762b1",line:"#d2b8ed",ink:"#493463",darkBg:"#272033",darkCard:"#352842",darkLine:"#71558b",darkMain:"#d9bfff",darkInk:"#f3eaff"},
    blue:{bg:"#e5f3ff",main:"#4d83ba",line:"#aed5f0",ink:"#31516e",darkBg:"#1a2b3d",darkCard:"#25384b",darkLine:"#496e92",darkMain:"#a9d3ff",darkInk:"#e6f3ff"},
    mint:{bg:"#e5f7ef",main:"#458f7b",line:"#a7d9c8",ink:"#365a51",darkBg:"#1d302a",darkCard:"#28423a",darkLine:"#4f8975",darkMain:"#a0dec9",darkInk:"#e0fff2"},
    peach:{bg:"#fff0e3",main:"#b87952",line:"#ebc7ac",ink:"#714a34",darkBg:"#33241d",darkCard:"#483226",darkLine:"#8d6650",darkMain:"#ffd2a8",darkInk:"#fff0e1"}
  };
  function appearance(){
    const root=document.documentElement,mode=prefs.theme,look=palettes[prefs.accent]||palettes.pink,dark=mode==="dark"||(mode==="system"&&matchMedia("(prefers-color-scheme:dark)").matches);
    if(mode==="system")delete root.dataset.theme;else root.dataset.theme=mode==="dark"?"dark":"light";
    root.dataset.palette=prefs.accent;root.dataset.font=prefs.font;root.dataset.background=prefs.background;root.lang=prefs.region.language==="vi"?"vi":"en";
    for(const [name,val] of Object.entries({bg:dark?look.darkBg:look.bg,card:dark?look.darkCard:"#fff",ink:dark?look.darkInk:look.ink,main:dark?look.darkMain:look.main,line:dark?look.darkLine:look.line}))root.style.setProperty("--"+name,val);
  }
  const K={PREF,prefs,defaults,merge,save,zone,locale,parts,localDate,stamp,dateText,t,media,id,appearance,palettes};
  window.Kiera=K;appearance();matchMedia("(prefers-color-scheme:dark)").addEventListener?.("change",appearance);
})();
