/* User-supplied YouTube links use the official, visible IFrame Player. User-provided local audio also remains available. */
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
  const form=el("form");form.className="music-add";
  const link=el("input");link.type="url";link.className="music-url";link.placeholder="YouTube link…";link.setAttribute("aria-label","YouTube video or playlist link");link.required=true;
  const add=el("button","+ Add");add.type="submit";add.setAttribute("aria-label","Add YouTube link");form.append(link,add);
  const videoBtn=control("Video","Show or expand YouTube video",()=>revealVideo(),"music-video");videoBtn.setAttribute("aria-expanded","false");
  const file=el("input");file.type="file";file.accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus";file.multiple=true;file.hidden=true;file.setAttribute("aria-label","Choose audio files");
  const fileBtn=control("+ Audio","Choose audio files",()=>file.click(),"music-file");file.onchange=async()=>{await addAudio(Array.from(file.files||[]));file.value=""};
  const volLabel=el("label","🔊");volLabel.className="music-volume";volLabel.title="Music volume";
  const volInput=el("input");volInput.type="range";volInput.min="0";volInput.max="100";volInput.value=String(K.prefs.music.volume);volInput.setAttribute("aria-label","Music volume");
  volInput.oninput=()=>{K.prefs.music.volume=Number(volInput.value);audio.volume=K.prefs.music.volume/100;if(ytReady)ytPlayer.setVolume(K.prefs.music.volume)};
  volInput.onchange=()=>{K.save();save()};volLabel.append(volInput);
  const remove=control("×","Remove selected track",()=>deleteTrack(selected),"music-remove");
  const notification=control("🔔","Notifications",()=>K.openSettings?.("notifications"),"music-notify");const badge=el("span");badge.className="notify-badge";badge.hidden=true;notification.append(badge);
  const setting=control("","Settings",()=>K.openSettings?.(),"music-settings");const icon=el("img");icon.src="settings-icon.webp";icon.alt="";setting.append(icon,el("span","Settings"));
  const message=el("div");message.className="music-message";message.setAttribute("role","status");
  bar.append(brand,transport,select,form,videoBtn,file,volLabel,remove,notification,setting);dock.append(bar,message);document.body.append(dock);
  // The compact player is always visible while YouTube is playing; closing it stops playback.
  // Official controls and branding are left intact. No audio extraction or hidden iframe.
  const panel=el("section");panel.id="music-panel";panel.hidden=true;panel.setAttribute("aria-label","YouTube video player");
  const panelHeader=el("div");panelHeader.className="music-panel-header";
  const panelTitle=el("strong","YouTube");panelTitle.className="music-panel-title";
  const expand=control("⤢","Expand video",()=>setExpanded(!panel.classList.contains("expanded")),"music-panel-expand");
  const close=control("×","Close video and stop playback",()=>closeYouTube(),"music-panel-close");
  panelHeader.append(panelTitle,expand,close);
  const frameHost=el("div");frameHost.className="music-frame-host";panel.append(panelHeader,frameHost);document.body.append(panel);
  const styling=el("style");styling.textContent=`
#music-panel[hidden]{display:none!important}
#music-panel{width:min(342px,calc(100vw - 20px));box-sizing:border-box;padding:8px;background:var(--card);color:var(--ink);border-color:var(--line);right:10px;max-height:none;overflow:visible}
#music-panel.expanded{width:min(520px,calc(100vw - 20px))}
#music-panel .music-panel-header{display:flex;align-items:center;gap:6px;margin-bottom:7px;min-width:0}
#music-panel .music-panel-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:600 .76rem system-ui,sans-serif;color:var(--main)}
#music-panel .music-panel-header button{cursor:pointer;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;padding:4px 10px;font:600 1rem system-ui,sans-serif;min-height:30px}
#music-panel .music-frame-host{width:100%;background:#161616;min-width:200px;min-height:200px;overflow:hidden;border-radius:8px}
#music-panel .music-frame-host iframe{display:block;width:100%;height:200px;min-width:200px;min-height:200px;border:0}
#music-panel.expanded .music-frame-host iframe{height:auto;aspect-ratio:16/9;min-height:200px}
#music-dock .music-add{flex:0 1 225px;max-width:225px}
#music-dock .music-url{min-width:90px;max-width:175px}
#music-dock .music-video{min-width:48px}
@media(max-width:850px){#music-dock .music-add{flex:1 0 100%;max-width:none}#music-dock .music-url{max-width:none}}
@media(max-height:460px){#music-panel{right:6px;bottom:calc(var(--music-dock-height,66px) + 3px);padding:4px}}
`;document.head.append(styling);
  let ytPlayer=null,ytReady=false,ytState=-1,ytFrame=null,ytGeneration=0,ytAPI=null;
  function setExpanded(value){panel.classList.toggle("expanded",!!value);expand.textContent=value?"↙":"⤢";expand.setAttribute("aria-label",value?"Make video compact":"Expand video");expand.title=expand.getAttribute("aria-label");videoBtn.setAttribute("aria-expanded",String(!!value))}
  function closeYouTube(){ytGeneration++;const old=ytPlayer;ytPlayer=null;ytReady=false;ytState=-1;ytFrame=null;try{old?.destroy()}catch{}frameHost.replaceChildren();panel.hidden=true;setExpanded(false);updatePlay()}
  function getYouTubeAPI(){
    if(window.YT?.Player)return Promise.resolve();
    if(ytAPI)return ytAPI;
    ytAPI=new Promise((resolve,reject)=>{const old=window.onYouTubeIframeAPIReady;let timer;let tag;
      window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);try{if(typeof old==="function")old()}finally{resolve()}};
      tag=el("script");tag.src="https://www.youtube.com/iframe_api";tag.async=true;tag.onerror=()=>{clearTimeout(timer);tag.remove();ytAPI=null;reject(Error("YouTube API could not load"))};
      timer=setTimeout(()=>{tag.remove();ytAPI=null;reject(Error("YouTube API loading timed out"))},15000);document.head.append(tag);
    });return ytAPI;
  }
  function syncYTPreferences(){if(!ytReady||!ytPlayer)return;try{ytPlayer.setVolume(K.prefs.music.volume);if(current()?.playlistId){ytPlayer.setLoop(K.prefs.music.mode==="repeat-all");ytPlayer.setShuffle(K.prefs.music.mode==="shuffle")}}catch{}}
  function openYouTube(autoplay=false,expanded=false){
    const item=current();if(item?.kind!=="youtube")return;
    if(ytFrame){if(expanded)setExpanded(true);if(autoplay&&ytReady)ytPlayer.playVideo();return}
    stop();const token=++ytGeneration;panel.hidden=false;setExpanded(expanded);panelTitle.textContent=item.name+" · YouTube";
    const url=new URL(item.videoId?"https://www.youtube.com/embed/"+item.videoId:"https://www.youtube.com/embed/videoseries");
    if(item.playlistId)url.searchParams.set("list",item.playlistId);
    url.searchParams.set("enablejsapi","1");url.searchParams.set("playsinline","1");url.searchParams.set("controls","1");url.searchParams.set("origin",location.origin);
    if(autoplay)url.searchParams.set("autoplay","1");
    const frame=el("iframe");frame.id="kiera-youtube-"+token;frame.title="YouTube – "+item.name;frame.allow="autoplay; encrypted-media; fullscreen; picture-in-picture";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";frame.src=url.href;ytFrame=frame;ytState=autoplay?3:-1;frameHost.replaceChildren(frame);updatePlay();
    getYouTubeAPI().then(()=>{if(token!==ytGeneration||frame!==ytFrame)return;ytPlayer=new YT.Player(frame.id,{events:{
      onReady:e=>{if(token!==ytGeneration)return;ytReady=true;ytState=e.target.getPlayerState();syncYTPreferences();updatePlay();if(document.hidden)e.target.pauseVideo();else if(autoplay&&ytState!==1&&ytState!==3){try{e.target.playVideo()}catch{}}else say("")},
      onStateChange:e=>{if(token!==ytGeneration)return;ytState=e.data;updatePlay();if(e.data===1){say("");if(document.hidden)e.target.pauseVideo()}if(e.data===0){if(K.prefs.music.mode==="repeat-one"){e.target.seekTo(0,true);e.target.playVideo();return}if(item.playlistId){try{const list=e.target.getPlaylist();if(list?.length&&(e.target.getPlaylistIndex()<list.length-1||K.prefs.music.mode==="repeat-all"||K.prefs.music.mode==="shuffle"))return}catch{}}ended()}},
      onError:()=>{if(token===ytGeneration){ytState=-1;updatePlay();say("This YouTube video cannot be played in an embedded player. Try another link.")}},
      onAutoplayBlocked:()=>{if(token===ytGeneration){ytState=-1;updatePlay();say("Tap Play inside the video to start playback.")}}
    }})}).catch(()=>{if(token===ytGeneration){ytState=-1;updatePlay();say("Use the Play button in the YouTube player.")}});
  }
  function revealVideo(){if(current()?.kind!=="youtube")return;if(!ytFrame)openYouTube(false,true);else setExpanded(!panel.classList.contains("expanded"))}
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&ytFrame){if(ytReady)try{ytPlayer.pauseVideo()}catch{closeYouTube()}else closeYouTube()}});
  const audio=new Audio();audio.preload="metadata";audio.volume=Number(K.prefs.music.volume)/100;let objectURL="",loadedId="",generation=0;
  const current=()=>tracks[selected]||null;
  const playing=()=>current()?.kind==="youtube"?ytState===1||ytState===3:!!current()&&!audio.paused;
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
    const item=current(),isPlaying=playing();
    play.textContent=isPlaying?"Ⅱ":"▶";play.setAttribute("aria-label",isPlaying?"Pause music":item?"Play selected track":"Add a YouTube link to play music");play.title=play.getAttribute("aria-label");play.setAttribute("aria-pressed",String(isPlaying))
  }
  function refresh(){
    select.replaceChildren(...(tracks.length?tracks.map((t,i)=>{const o=el("option",(t.kind==="youtube"?"YouTube · ":"♪ ")+t.name);o.value=String(i);return o}):[el("option","Add a YouTube link")]));
    if(tracks.length)select.value=String(selected);select.disabled=!tracks.length;previous.disabled=next.disabled=tracks.length<2&&!current()?.playlistId;play.disabled=remove.disabled=!tracks.length;videoBtn.disabled=current()?.kind!=="youtube";
    if(ytFrame&&current()?.kind==="youtube")panelTitle.textContent=current().name+" · YouTube";updatePlay();
  }
  function stop(){generation++;closeYouTube();audio.pause();audio.removeAttribute("src");audio.load();if(objectURL)URL.revokeObjectURL(objectURL);objectURL="";loadedId="";updatePlay()}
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
    const item=current();if(!item){link.focus();return}
    if(item.kind==="youtube"){
      if(!ytFrame){openYouTube(true,false);return}
      if(!ytReady){if(ytState===3)closeYouTube();else say("Tap Play inside the video.");return}
      if(playing())ytPlayer.pauseVideo();else ytPlayer.playVideo();return
    }
    if(!audio.paused){audio.pause();updatePlay();return}loadAudio(true)
  }
  function choose(i,autoplay){if(!Number.isInteger(i)||i<0||i>=tracks.length)return;const changed=i!==selected;if(changed)stop();selected=i;save();refresh();say("");if(autoplay){if(current()?.kind==="youtube")openYouTube(true,false);else loadAudio(true)}}
  function move(delta){
    if(current()?.kind==="youtube"&&current().playlistId&&ytReady){if(delta<0)ytPlayer.previousVideo();else ytPlayer.nextVideo();return}
    if(tracks.length<2)return;const wasPlaying=playing();choose((selected+delta+tracks.length)%tracks.length,wasPlaying)
  }
  function addYouTube(value,name=""){
    const parsed=parseLink(value);if(!parsed){say("Paste a full YouTube video or playlist link.");return false}const {videoId,playlistId}=parsed;
    const found=tracks.findIndex(x=>x.kind==="youtube"&&x.videoId===videoId&&x.playlistId===playlistId);if(found>=0){if(name.trim())tracks[found].name=name.trim().slice(0,100);choose(found,false);say("Link selected. Press Play to listen here.");return true}
    tracks.push({kind:"youtube",videoId,playlistId,name:name.trim().slice(0,100)||(videoId?"Video ":"Playlist ")+(tracks.length+1)});
    choose(tracks.length-1,false);say("YouTube link added. Press Play to listen here.");return true
  }
  async function addAudio(files){let n=0;for(const f of files){
    if(!(/^audio\//i.test(f.type)||/\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i.test(f.name)))continue;
    try{const fileId="audio-"+K.id();await K.media.put({id:fileId,kind:"audio",name:f.name,blob:f,type:f.type,size:f.size});tracks.push({kind:"audio",fileId,name:f.name.replace(/\.[^.]+$/,"")});n++}catch(e){say("Could not save "+f.name+".")}
  }if(n){choose(tracks.length-1,false);say(n+" audio file(s) saved. Press Play to listen.")}else if(files.length)say("Choose a playable audio file.");return n}
  async function deleteTrack(i){if(!tracks[i])return;const item=tracks[i];if(item.kind==="audio"&&!tracks.some((x,j)=>j!==i&&x.fileId===item.fileId))try{await K.media.remove(item.fileId)}catch(e){say("Could not delete audio. Try again.");return}if(i===selected)stop();tracks.splice(i,1);if(i<selected)selected--;selected=Math.max(0,Math.min(selected,tracks.length-1));save();refresh();say("Track removed.")}
  function rename(i,name){if(!tracks[i]||!name.trim())return;tracks[i].name=name.trim().slice(0,100);save();refresh()}
  audio.onplay=audio.onpause=updatePlay;audio.onerror=()=>{if(loadedId)say("This audio file could not be played.")};
  function ended(){
    updatePlay();const mode=K.prefs.music.mode;if(mode==="shuffle"){const ids=tracks.map((_,i)=>i).filter(i=>i!==selected);if(ids.length)choose(ids[Math.floor(Math.random()*ids.length)],true);return}
    if(selected<tracks.length-1)choose(selected+1,true);else if(mode==="repeat-all"&&tracks.length)choose(0,true);
  }
  audio.onended=()=>{if(K.prefs.music.mode==="repeat-one"){audio.currentTime=0;audio.play().catch(()=>{});return}ended()};
  form.onsubmit=e=>{e.preventDefault();if(addYouTube(link.value)){link.value=""}};
  document.addEventListener("kiera:preferences",()=>{volInput.value=String(K.prefs.music.volume);audio.volume=K.prefs.music.volume/100;audio.loop=K.prefs.music.mode==="repeat-one";syncYTPreferences();setting.querySelector("span").textContent=K.t("Settings","Cài đặt");brand.textContent=K.t("♫ Music","♫ Âm nhạc")});
  const girl=document.getElementById("girl");if(girl){girl.onclick=()=>current()?toggle():K.openSettings?.("music");girl.setAttribute("aria-label","Open music player")}
  K.music={get tracks(){return tracks},get selected(){return selected},addYouTube,addAudio,deleteTrack,rename,choose,toggle,stop,refresh,save,notifyCount:n=>{badge.hidden=!n;badge.textContent=String(n)},fileBtn};
  const size=()=>document.documentElement.style.setProperty("--music-dock-height",Math.ceil(dock.getBoundingClientRect().height)+"px");
  if(typeof ResizeObserver==="function")new ResizeObserver(size).observe(dock);window.addEventListener("resize",size);size();refresh();
})();



