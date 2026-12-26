/* Inline playback of user-provided audio; saved YouTube links are references only. */
(()=>{
  const K=window.Kiera,keyName="kiera-youtube-dock-v1",validId=/^[a-zA-Z0-9_-]{11}$/,validList=/^[a-zA-Z0-9_-]{10,150}$/;
  let tracks=[],selected=0;
  try{const saved=JSON.parse(localStorage.getItem(keyName)||"null");if(saved){
    tracks=(Array.isArray(saved.tracks)?saved.tracks:[]).filter(x=>x&&(validId.test(x.videoId)||validList.test(x.playlistId)||x.kind==="audio"&&typeof x.fileId==="string")).map(x=>({kind:validId.test(x.videoId)||validList.test(x.playlistId)?"youtube":"audio",videoId:x.videoId,playlistId:x.playlistId,fileId:x.fileId,name:typeof x.name==="string"?x.name.slice(0,120):"Track"}));
    const scope=window.KieraCloudScope;const count=tracks.length;tracks=tracks.filter(t=>t.kind!=="audio"||!scope?.isDeleted(scope.account,"media:"+t.fileId));
    selected=Math.min(Math.max(0,Math.trunc(Number(saved.selected)||0)),Math.max(0,tracks.length-1));if(count!==tracks.length)localStorage.setItem(keyName,JSON.stringify({...saved,tracks,selected}));
    if(!localStorage.getItem(K.PREF)&&Number.isFinite(saved.volume))K.prefs.music.volume=Math.max(0,Math.min(100,saved.volume));
  }}catch(e){}
  const dock=el("section");dock.id="music-dock";dock.setAttribute("aria-label","Music player");
  const bar=el("div");bar.className="music-bar";
  const brand=el("span","♫ Music");brand.className="music-brand";
  const transport=el("div");transport.className="music-transport";
  const control=(text,label,fn,cls)=>{const b=el("button",text,fn);b.className=cls||"";b.setAttribute("aria-label",label);b.title=label;return b};
  const previous=control("⏮","Previous track",()=>move(-1),"music-skip");
  const play=control("▶","Play selected track",toggle,"music-play");
  const next=control("⏭","Next track",()=>move(1),"music-skip");transport.append(previous,play,next);
  const select=el("select");select.className="music-playlist";select.setAttribute("aria-label","Music playlist");select.onchange=()=>choose(Number(select.value),false);
  const file=el("input");file.type="file";file.accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus";file.multiple=true;file.hidden=true;file.setAttribute("aria-label","Choose audio files");
  const fileBtn=control("+ Audio","Choose audio files",()=>file.click(),"music-file");file.onchange=async()=>{await addAudio(Array.from(file.files||[]));file.value=""};
  const volLabel=el("label","🔊");volLabel.className="music-volume";volLabel.title="Volume for local audio";
  const volInput=el("input");volInput.type="range";volInput.min="0";volInput.max="100";volInput.value=String(K.prefs.music.volume);volInput.setAttribute("aria-label","Music volume");
  volInput.oninput=()=>{K.prefs.music.volume=Number(volInput.value);audio.volume=K.prefs.music.volume/100};
  volInput.onchange=()=>{K.save();save()};volLabel.append(volInput);
  const remove=control("×","Remove selected track",()=>deleteTrack(selected),"music-remove");
  const notification=control("🔔","Notifications",()=>K.openSettings?.("notifications"),"music-notify");const badge=el("span");badge.className="notify-badge";badge.hidden=true;notification.append(badge);
  const setting=control("","Settings",()=>K.openSettings?.(),"music-settings");const icon=el("img");icon.src="settings-icon.webp";icon.alt="";setting.append(icon,el("span","Settings"));
  const message=el("div");message.className="music-message";message.setAttribute("role","status");
  bar.append(brand,transport,select,fileBtn,file,volLabel,remove,notification,setting);dock.append(bar,message);document.body.append(dock);
  const audio=new Audio();audio.preload="metadata";audio.volume=Number(K.prefs.music.volume)/100;let objectURL="",loadedId="",generation=0;
  const current=()=>tracks[selected]?.kind==="audio"?tracks[selected]:null;
  const playable=()=>tracks.map((t,i)=>t.kind==="audio"?i:-1).filter(i=>i>=0);
  function parseLink(value){
    let u;try{u=new URL(value.trim())}catch(e){return null}if(!["https:","http:"].includes(u.protocol))return null;
    const host=u.hostname.toLowerCase().replace(/^www\./,"");let videoId="",playlistId="";
    if(host==="youtu.be"){videoId=u.pathname.split("/").filter(Boolean)[0]||"";playlistId=u.searchParams.get("list")||"";}
    else if(["youtube.com","m.youtube.com","music.youtube.com","youtube-nocookie.com"].includes(host)){
      playlistId=u.searchParams.get("list")||"";if(u.pathname==="/watch")videoId=u.searchParams.get("v")||"";
      else{const m=u.pathname.match(/^\/(?:shorts|live|embed)\/([^/?#]+)/);if(m)videoId=m[1]}
    }return validId.test(videoId)||validList.test(playlistId)?{videoId:validId.test(videoId)?videoId:undefined,playlistId:validList.test(playlistId)?playlistId:undefined}:null
  }
  const say=text=>message.textContent=text||"";
  function save(){try{localStorage.setItem(keyName,JSON.stringify({tracks,selected,volume:K.prefs.music.volume}));document.dispatchEvent(new CustomEvent("kiera:musicchange"));return true}catch(e){say("Could not save your playlist.");return false}}
  function updatePlay(){
    const item=current(),playing=item?.kind==="audio"&&!audio.paused;
    play.textContent=playing?"Ⅱ":"▶";play.setAttribute("aria-label",playing?"Pause music":item?"Play selected track":"Add an audio file to play music");play.title=play.getAttribute("aria-label");play.setAttribute("aria-pressed",String(playing))
  }
  function refresh(){
    const ids=playable();if(ids.length&&!ids.includes(selected)){selected=ids[0];stop()}
    select.replaceChildren(...(ids.length?ids.map(i=>{const o=el("option","♪ "+tracks[i].name);o.value=String(i);return o}):[el("option","Add an audio file to listen")]));
    if(ids.length)select.value=String(selected);select.disabled=!ids.length;previous.disabled=next.disabled=ids.length<2;play.disabled=remove.disabled=!ids.length;
    volInput.disabled=false;volInput.title="Music volume";updatePlay();
  }
  function stop(){generation++;audio.pause();audio.removeAttribute("src");audio.load();if(objectURL)URL.revokeObjectURL(objectURL);objectURL="";loadedId="";updatePlay()}
  async function loadAudio(autoplay){
    const item=current();if(!item||item.kind!=="audio")return;
    if(loadedId===item.fileId&&audio.src){if(autoplay)try{await audio.play()}catch(e){say("Press Play to start your audio.")}return}
    stop();const token=generation;try{
      const record=await K.media.get(item.fileId);if(token!==generation||current()?.fileId!==item.fileId)return;
      if(!record?.blob){say("This file is missing. Add the audio file again.");return}
      objectURL=URL.createObjectURL(record.blob);audio.src=objectURL;loadedId=item.fileId;audio.volume=K.prefs.music.volume/100;audio.loop=K.prefs.music.mode==="repeat-one";
      if(autoplay)await audio.play()
    }catch(e){if(token===generation)say("This audio format could not be played on this browser.")}
  }
  function toggle(){
    const item=current();if(!item){file.click();return}
    if(!audio.paused){audio.pause();updatePlay();return}loadAudio(true)
  }
  function choose(i,autoplay){if(!Number.isInteger(i)||i<0||i>=tracks.length||tracks[i].kind!=="audio")return;const changed=i!==selected;selected=i;if(changed)stop();save();refresh();say("");if(autoplay)loadAudio(true)}
  function move(delta){const ids=playable();if(ids.length<2)return;const playing=!audio.paused,pos=ids.indexOf(selected);choose(ids[(pos+delta+ids.length)%ids.length],playing)}
  function addYouTube(value,name){
    const parsed=parseLink(value);if(!parsed){say("Paste a full YouTube video or playlist link.");return false}const {videoId,playlistId}=parsed;
    const found=tracks.findIndex(x=>x.kind==="youtube"&&x.videoId===videoId&&x.playlistId===playlistId);if(found>=0){if(name.trim())tracks[found].name=name.trim().slice(0,100);save();say("YouTube reference already saved.");return true}
    tracks.push({kind:"youtube",videoId,playlistId,name:name.trim().slice(0,100)||(videoId?"Video ":"Playlist ")+(tracks.length+1)});
    save();say("YouTube reference saved. Add an audio file to listen here.");return true
  }
  async function addAudio(files){let n=0;for(const f of files){
    if(!(/^audio\//i.test(f.type)||/\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i.test(f.name)))continue;
    try{const fileId="audio-"+K.id();await K.media.put({id:fileId,kind:"audio",name:f.name,blob:f,type:f.type,size:f.size});tracks.push({kind:"audio",fileId,name:f.name.replace(/\.[^.]+$/,"")});n++}catch(e){say("Could not save "+f.name+".")}
  }if(n){choose(tracks.length-1,false);say(n+" audio file(s) saved. Press Play to listen.")}else if(files.length)say("Choose a playable audio file.");return n}
  async function deleteTrack(i){if(!tracks[i])return;const item=tracks[i];if(item.kind==="audio"&&!tracks.some((x,j)=>j!==i&&x.fileId===item.fileId))try{await K.media.remove(item.fileId)}catch(e){say("Could not delete audio. Try again.");return}if(i===selected)stop();tracks.splice(i,1);if(i<selected)selected--;selected=Math.max(0,Math.min(selected,tracks.length-1));save();refresh();say("Track removed.")}
  function rename(i,name){if(!tracks[i]||!name.trim())return;tracks[i].name=name.trim().slice(0,100);save();refresh()}
  audio.onplay=audio.onpause=updatePlay;audio.onerror=()=>{if(loadedId)say("This audio file could not be played.")};
  audio.onended=()=>{
    updatePlay();if(K.prefs.music.mode==="repeat-one"){audio.currentTime=0;audio.play().catch(()=>{});return}
    if(K.prefs.music.mode==="shuffle"){
      const choices=tracks.map((_,i)=>i).filter(i=>i!==selected&&tracks[i].kind==="audio");
      if(choices.length)choose(choices[Math.floor(Math.random()*choices.length)],true);return
    }
    const ids=playable(),pos=ids.indexOf(selected);if(pos>=0&&pos<ids.length-1)choose(ids[pos+1],true);
    else if(K.prefs.music.mode==="repeat-all"&&ids.length)choose(ids[0],true);
  };
  document.addEventListener("kiera:preferences",()=>{volInput.value=String(K.prefs.music.volume);audio.volume=K.prefs.music.volume/100;audio.loop=K.prefs.music.mode==="repeat-one";setting.querySelector("span").textContent=K.t("Settings","Cài đặt");brand.textContent=K.t("♫ Music","♫ Âm nhạc")});
  const girl=document.getElementById("girl");if(girl){girl.onclick=()=>current()?toggle():K.openSettings?.("music");girl.setAttribute("aria-label","Open music player")}
  K.music={get tracks(){return tracks},get selected(){return selected},addYouTube,addAudio,deleteTrack,rename,choose,toggle,stop,refresh,save,notifyCount:n=>{badge.hidden=!n;badge.textContent=String(n)},fileBtn};
  const size=()=>document.documentElement.style.setProperty("--music-dock-height",Math.ceil(dock.getBoundingClientRect().height)+"px");
  if(typeof ResizeObserver==="function")new ResizeObserver(size).observe(dock);window.addEventListener("resize",size);size();refresh();
})();


