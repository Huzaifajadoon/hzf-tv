(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2,9);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const ss={get:(k,d)=>{try{const v=sessionStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set:(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}}};
const _blobUrls=new Map();
function trackBlob(id,url){if(_blobUrls.has(id)){try{URL.revokeObjectURL(_blobUrls.get(id))}catch{}}_blobUrls.set(id,url);return url}
function revokeClipBlob(id){const u=_blobUrls.get(id);if(u){try{URL.revokeObjectURL(u)}catch{}_blobUrls.delete(id)}}
function revokeAllBlobs(){for(const u of _blobUrls.values()){try{URL.revokeObjectURL(u)}catch{}}_blobUrls.clear()}
function safeRevoke(url){setTimeout(()=>{try{URL.revokeObjectURL(url)}catch{}},1500)}
const IDB={db:null,open(){if(this.db)return Promise.resolve(this.db);return new Promise((res)=>{try{const req=indexedDB.open('ja_studio_media_db',1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('media'))d.createObjectStore('media',{keyPath:'id'})};req.onsuccess=()=>{this.db=req.result;res(this.db)};req.onerror=()=>res(null)}catch{res(null)}})},
  async put(id,blob,type,name){const d=await this.open();if(!d)return;try{const tx=d.transaction('media','readwrite');tx.objectStore('media').put({id,blob,type,name})}catch{}},
  async get(id){const d=await this.open();if(!d)return null;return new Promise(res=>{try{const tx=d.transaction('media','readonly');const r=tx.objectStore('media').get(id);r.onsuccess=()=>res(r.result||null);r.onerror=()=>res(null)}catch{res(null)}})},
  async del(id){const d=await this.open();if(!d)return;try{const tx=d.transaction('media','readwrite');tx.objectStore('media').delete(id)}catch{}}};

function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2200)}
function copyText(txt){
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(()=>toast('Copied')).catch(()=>fbCopy(txt))}else fbCopy(txt);
  function fbCopy(s){const a=document.createElement('textarea');a.value=s;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('Copied')}catch{toast('Copy failed')}a.remove()}
}

/* ====== STATE ====== */
const S={
  user:ls.get('ja_v1_user',null),
  projects:ls.get('ja_v1_projects',[]),
  refs:ls.get('ja_v1_refs',[]),
  skills:ls.get('ja_v1_skills',['Fast cuts · Bold white title · Purple glow']),
  activeSkills:ls.get('ja_v3_active_skills',[0]),
  persistKeys:ls.get('ja_v3_persist_keys',false),
  keys:Object.assign({},ls.get('ja_v1_keys',{}),ss.get('ja_v3_keys',{})),
  googleClientId:ls.get('ja_v3_google_client_id',''),
  prov:ls.get('ja_v3_prov','workers_llama4'),
  provGroup:'all',
  provTier:'all',
  cmdCat:'All',
  cmdSearch:'',
  modelOverrides:ls.get('ja_v3_models',{}),
  customUrls:ls.get('ja_v3_custom_urls',{}),
  workerUrl:ls.get('ja_v3_worker_url',''),
  workerToken:ss.get('ja_v3_worker_token','')||ls.get('ja_v3_worker_token',''),
  stageZoom:1,
  pid:null,
  playing:false,
  t:0,
  dur:8,
  fps:30,
  ratio:'9:16 Reel',
  w:540,h:960,
  bg:'#090412',
  unit:'SEC',
  snap:true,
  speed:1,
  zoom:100,
  locked:false,
  selId:null,
  tracks:[],
  clips:[],
  hist:[],
  fut:[],
  editTab:'transform',
  aiTab:'free',
  mediaMap:{},
  audioCtx:null,
  audioDest:null,
  audioNodes:{},
  lastTick:0,
  raf:0
};

function defTracks(){
  return [
    {id:'L4',name:'Layer 4',type:'visual',vis:true,lock:false},
    {id:'L3',name:'Layer 3',type:'visual',vis:true,lock:false},
    {id:'L2',name:'Layer 2',type:'visual',vis:true,lock:false},
    {id:'L1',name:'Layer 1',type:'visual',vis:true,lock:false},
    {id:'A1',name:'Audio 1',type:'audio',vis:true,lock:false},
    {id:'SFX',name:'SFX',type:'sfx',vis:true,lock:false}
  ];
}
function mkClip(o){
  return Object.assign({
    id:uid(),track:'L1',kind:'text',name:'Text',text:'JADOON AGENCY',start:0,dur:4,
    x:0,y:0,scale:100,rot:0,tiltX:0,tiltY:0,opacity:100,flipH:false,flipV:false,blend:'source-over',
    shape:'roundrect',mask:'none',radius:24,feather:0,cropT:0,cropB:0,cropL:0,cropR:0,
    color:'#f8f5ff',fill:'#2b1452',stroke:'#d6bcff',strokeW:0,shadow:16,glow:18,bgPill:false,
    font:'Inter',size:46,weight:800,trackSp:0,lineH:1.15,align:'center',
    lut:'None',bright:100,contrast:100,sat:100,hue:0,blur:0,vignette:0,
    fx:'None',trIn:'None',trOut:'None',trDur:.5,
    anim:'pop',animDur:.6,kfEase:'ease-in-out',kfCurve:[0.42,0,0.58,1],
    vol:100,pan:0,fadeIn:.1,fadeOut:.2,mute:false,audioPreset:'Studio Voice 1',sfxIdx:0,sourceOffset:0,isCaption:false
  },o);
}
function seedProject(name='Project 1',ratio='9:16 Reel',fps=30,qual='1080p HD'){
  const r=RATIOS.find(x=>x[0]===ratio)||RATIOS[0];
  return {
    id:uid(),name,ratio:r[0],w:r[1],h:r[2],fps,qual,bg:'#090412',dur:8,
    tracks:defTracks(),
    clips:[
      mkClip({track:'L1',kind:'shape',name:'JA Glass Frame',shape:'roundrect',start:0,dur:7.5,scale:118,fill:'rgba(110,58,210,0.28)',stroke:'#c49cff',strokeW:3,radius:36}),
      mkClip({track:'L2',kind:'text',name:'Jadoon Agency',text:'JADOON\nAGENCY',start:0,dur:7.5,size:54,color:'#ffffff',glow:22}),
      mkClip({track:'L3',kind:'text',name:'Studio V3.2',text:'STUDIO V3.2',start:.5,dur:7,y:115,size:20,weight:700,trackSp:6,color:'#d6bcff',anim:'fade'}),
      mkClip({track:'SFX',kind:'sfx',name:'Whoosh Soft',start:0,dur:1.1,sfxIdx:0})
    ]
  };
}
if(!S.projects.length){S.projects=[seedProject('Project 1','9:16 Reel',30,'1080p HD'),seedProject('Project 2','16:9 YouTube',60,'4K UHD')];ls.set('ja_v1_projects',S.projects)}

function snapHist(){
  S.hist.push(JSON.stringify({clips:S.clips,tracks:S.tracks,bg:S.bg,ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,selId:S.selId}));
  if(S.hist.length>40)S.hist.shift();
  S.fut=[];
}
function applySnap(str){
  const o=JSON.parse(str);
  Object.assign(S,o);
  if($('#ratioBtn'))$('#ratioBtn').textContent=S.ratio+' ▾';
  if($('#fpsBtn'))$('#fpsBtn').textContent=S.fps+' fps';
  if($('#bgDot'))$('#bgDot').style.background=S.bg;
  if($('#snapBtn'))$('#snapBtn').classList.toggle('on',!!S.snap);
  if($('#unitBtn'))$('#unitBtn').textContent=S.unit;
  if($('#zoomPct'))$('#zoomPct').textContent=S.zoom+'%';
  if(typeof syncZoomSlider==='function')syncZoomSlider(S.zoom);
  if($('#speedBtn'))$('#speedBtn').textContent=S.speed+'x';
  recalcDur();
  renderAll();
}
function snapStateObj(){return JSON.stringify({clips:S.clips,tracks:S.tracks,bg:S.bg,ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,selId:S.selId})}
function saveProj(){
  const p=S.projects.find(x=>x.id===S.pid);
  if(p){Object.assign(p,{ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,bg:S.bg,dur:S.dur,tracks:S.tracks,clips:S.clips});ls.set('ja_v1_projects',S.projects)}
}
function curClip(){return S.clips.find(c=>c.id===S.selId)||null}
const DEFAULT_WORKER_API='https://hzf-tv.hs19113181.workers.dev/api/ai';
function getApiAiUrl(){
  if(S.workerUrl&&/^https?:\/\//i.test(S.workerUrl.trim())){
    const base=S.workerUrl.trim().replace(/\/+$/,'');
    return base.endsWith('/api/ai')?base:base+'/api/ai';
  }
  const proto=location.protocol;
  if(proto==='file:'||proto==='capacitor:'||proto==='ionic:'||location.hostname==='capacitor.localhost')return DEFAULT_WORKER_API;
  return '/api/ai';
}
function parseHexColor(str){
  if(!str)return [0,255,0];
  let s=String(str).trim();
  const gm=s.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/);
  if(gm)s=gm[0];
  const rm=s.match(/^rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if(rm)return [Number(rm[1]),Number(rm[2]),Number(rm[3])];
  if(s.startsWith('#')){
    let h=s.slice(1);
    if(h.length===3||h.length===4)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    if(h.length>=6)return [parseInt(h.slice(0,2),16)||0,parseInt(h.slice(2,4),16)||0,parseInt(h.slice(4,6),16)||0];
  }
  return [0,255,0];
}
function isClipLocked(c){if(!c)return false;const tr=S.tracks.find(t=>t.id===c.track);return !!(tr&&tr.lock)}
function isTrackVisible(trackId){const tr=S.tracks.find(t=>t.id===trackId);return !tr||tr.vis!==false}
function recalcDur(){S.dur=Math.max(8,...S.clips.map(k=>(k.start||0)+(k.dur||0)));if(S.t>S.dur)S.t=S.dur}
function pauseClipMedia(id){const el=S.mediaMap[id];if(el&&typeof el.pause==='function'){try{el.pause()}catch{}}}
function cleanupProjectMedia(){
  Object.keys(S.mediaMap).forEach(id=>pauseClipMedia(id));
  Object.values(S.audioNodes).forEach(n=>{try{n.src.disconnect();n.low.disconnect();n.mid.disconnect();n.high.disconnect();if(n.pan)n.pan.disconnect();n.gain.disconnect()}catch{}});
  S.audioNodes={};
  revokeAllBlobs();
  S.mediaMap={};
  if(typeof _ckCacheMap!=='undefined')_ckCacheMap.clear();
  if(typeof _vidThumbCache!=='undefined')_vidThumbCache.clear();
}
async function cloneClipMedia(oldId,newId,kind){
  try{
    const rec=await IDB.get(oldId);
    if(rec&&rec.blob){
      await IDB.put(newId,rec.blob,rec.type,rec.name);
      const url=trackBlob(newId,URL.createObjectURL(rec.blob));
      if(kind==='image'){const im=new Image();im.onload=renderFrame;im.src=url;S.mediaMap[newId]=im}
      else if(kind==='video'){const vd=document.createElement('video');vd.src=url;vd.playsInline=true;vd.onloadeddata=()=>{renderFrame();const cl=S.clips.find(z=>z.id===newId);if(cl)extractVideoThumb(cl,vd)};S.mediaMap[newId]=vd}
      else if(kind==='audio'){S.mediaMap[newId]=new Audio(url)}
      renderFrame();
      return true;
    }
  }catch{}
  return false;
}

/* ====== UNIVERSAL KNOB-ONLY GEAR SLIDER ====== */
function gearSlider(container,opts){
  const {label='',min=0,max=100,step=1,value=0,unit='',onChange=()=>{}}=opts;
  const wrap=document.createElement('div');
  if(label)wrap.className='gsl-row';
  const dec=step<1?2:0;
  wrap.innerHTML=(label?`<div class="gsl-top"><span>${esc(label)}</span><b>${Number(value).toFixed(dec)}${esc(unit)}</b></div>`:'')+
    `<div class="gsl"><button class="gsl-btn" data-d="-1">−</button><div class="gsl-track"><div class="gsl-ticks"></div><div class="gsl-fill"></div><div class="gsl-knob"></div></div><button class="gsl-btn" data-d="1">+</button><input class="gsl-val" type="number" step="${step}" value="${Number(value).toFixed(dec)}"></div>`;
  container.appendChild(wrap);
  const track=wrap.querySelector('.gsl-track'),fill=wrap.querySelector('.gsl-fill'),knob=wrap.querySelector('.gsl-knob'),inp=wrap.querySelector('.gsl-val'),lblVal=wrap.querySelector('.gsl-top b');
  let v=clamp(Number(value),min,max);
  function paint(){
    const pct=((v-min)/(max-min||1))*100;
    fill.style.width=pct+'%';
    knob.style.left=pct+'%';
    inp.value=Number(v).toFixed(dec);
    if(lblVal)lblVal.textContent=Number(v).toFixed(dec)+unit;
  }
  function setV(nv,fire=true){v=clamp(Math.round(nv/step)*step,min,max);paint();if(fire)onChange(v)}
  paint();
  wrap._setGsl=nv=>setV(nv,false);
  wrap.querySelectorAll('.gsl-btn').forEach(b=>b.onclick=()=>{if(typeof snapHist==='function'&&opts.hist!==false)snapHist();setV(v+Number(b.dataset.d)*step)});
  inp.onchange=()=>{if(typeof snapHist==='function'&&opts.hist!==false)snapHist();setV(Number(inp.value)||0)};
  // Knob-only drag (empty track clicks intentionally ignored)
  knob.addEventListener('pointerdown',e=>{
    e.stopPropagation();let histSaved=false;knob.setPointerCapture(e.pointerId);
    const move=ev=>{
      if(!histSaved&&typeof snapHist==='function'&&opts.hist!==false){snapHist();histSaved=true}
      const r=track.getBoundingClientRect();
      const pct=clamp((ev.clientX-r.left)/(r.width||1),0,1);
      setV(min+pct*(max-min));
    };
    const up=()=>{knob.removeEventListener('pointermove',move);knob.removeEventListener('pointerup',up);knob.removeEventListener('pointercancel',up);if(histSaved&&typeof saveProj==='function')saveProj()};
    knob.addEventListener('pointermove',move);
    knob.addEventListener('pointerup',up);
    knob.addEventListener('pointercancel',up);
  });
}

/* ====== CUSTOM GLASS PICKER (ZERO NATIVE <select>) ====== */
function openPicker(title,items,selected,onPick){
  $('#pickerTitle').textContent=title;
  const b=$('#pickerBody');b.innerHTML='';
  items.forEach(it=>{
    const val=typeof it==='object'?it.value:it,lbl=typeof it==='object'?it.label:String(it);
    const btn=document.createElement('button');
    btn.className='pick-item'+(val===selected?' on':'');
    btn.innerHTML=`<span>${esc(lbl)}</span><span class="pick-dot"></span>`;
    btn.onclick=()=>{onPick(val);$('#pickerModal').classList.add('hidden')};
    b.appendChild(btn);
  });
  $('#pickerModal').classList.remove('hidden');
}

/* ====== COLOR & GRADIENT WHEEL ====== */
let cwCb=null;
let _cwLight=50;
function drawColorWheel(light=50){
  const cv=$('#colorWheel'),ctx=cv.getContext('2d'),cx=105,cy=105,r=104;
  ctx.clearRect(0,0,cv.width,cv.height);
  for(let a=0;a<360;a++){
    const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,`hsl(0,0%,${Math.min(100,light*2)}%)`);g.addColorStop(1,`hsl(${a},100%,${light}%)`);
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,(a-1)*Math.PI/180,(a+1)*Math.PI/180);ctx.closePath();
    ctx.fillStyle=g;ctx.fill();
  }
}
function initColorWheel(){
  const cv=$('#colorWheel'),ctx=cv.getContext('2d');
  drawColorWheel(_cwLight);
  if($('#cwBrightWrap'))gearSlider($('#cwBrightWrap'),{label:'Brightness',min:5,max:95,step:1,value:_cwLight,unit:'%',hist:false,onChange:v=>{_cwLight=v;drawColorWheel(v)}});
  const pick=e=>{
    const rect=cv.getBoundingClientRect();
    const x=clamp(Math.round((e.clientX-rect.left)*(cv.width/rect.width)),0,cv.width-1);
    const y=clamp(Math.round((e.clientY-rect.top)*(cv.height/rect.height)),0,cv.height-1);
    const d=ctx.getImageData(x,y,1,1).data;
    const hex='#'+[d[0],d[1],d[2]].map(n=>n.toString(16).padStart(2,'0')).join('');
    $('#cwHex').value=hex;
  };
  let drag=false;
  cv.addEventListener('pointerdown',e=>{drag=true;cv.setPointerCapture(e.pointerId);pick(e)});
  cv.addEventListener('pointermove',e=>{if(drag)pick(e)});
  cv.addEventListener('pointerup',()=>drag=false);
  const sw=['#000000','#1e1233','#4c1d95','#7c3aed','#a855f7','#d6bcff','#ffffff'];
  $('#cwSwatches').innerHTML=sw.map(c=>`<button class="swatch" style="background:${c}" data-c="${c}"></button>`).join('');
  const gr=['linear-gradient(135deg,#2a0e5a,#090412)','linear-gradient(135deg,#9b5cff,#3b0764)','linear-gradient(135deg,#120d26,#030208)','linear-gradient(135deg,#f3e8ff,#9b5cff)','linear-gradient(135deg,#18181b,#09090b)'];
  $('#cwGrads').innerHTML=gr.map(g=>`<button class="gswatch" style="background:${g}" data-c="${g}"></button>`).join('');
  $('#colorModal').querySelectorAll('[data-c]').forEach(el=>el.onclick=()=>$('#cwHex').value=el.dataset.c);
  $('#cwApplyBtn').onclick=()=>{if(cwCb)cwCb($('#cwHex').value.trim());$('#colorModal').classList.add('hidden')};
}
function openColor(initVal,cb){$('#cwHex').value=initVal||'#9b5cff';cwCb=cb;$('#colorModal').classList.remove('hidden')}
let _cmCb=null;
function openConfirm({title='Confirm',msg='',okLabel='Confirm',input=null,danger=false,onOk}){$('#cmTitle').textContent=title;$('#cmMsg').textContent=msg;const inp=$('#cmInput');if(input!==null){inp.classList.remove('hidden');inp.value=input;setTimeout(()=>inp.focus(),40)}else inp.classList.add('hidden');const ok=$('#cmOkBtn');ok.textContent=okLabel;ok.className='pill '+(danger?'danger':'pri');_cmCb=val=>{onOk(val);$('#confirmModal').classList.add('hidden')};$('#confirmModal').classList.remove('hidden');}

/* ====== REAL WEB AUDIO ENGINE (A1, VIDEO AUDIO, 3-BAND EQ, PAN, FADES, SFX) ====== */
function ensureAudioCtx(){
  if(!S.audioCtx){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return null;
    S.audioCtx=new AC();
    S.audioDest=S.audioCtx.createMediaStreamDestination();
    S.monitorGain=S.audioCtx.createGain();
    S.monitorGain.gain.value=1;
    S.monitorGain.connect(S.audioCtx.destination);
  }
  if(S.audioCtx.state==='suspended'){S.audioCtx.resume().catch(()=>{})}
  return S.audioCtx;
}
function wireMediaAudio(clip,el){
  const ctx=ensureAudioCtx();if(!ctx||!el||S.audioNodes[clip.id])return;
  try{
    el.muted=false;
    const src=ctx.createMediaElementSource(el);
    const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=220;
    const mid=ctx.createBiquadFilter();mid.type='peaking';mid.frequency.value=1200;mid.Q.value=1.0;
    const high=ctx.createBiquadFilter();high.type='highshelf';high.frequency.value=4200;
    const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
    const gain=ctx.createGain();
    src.connect(low);low.connect(mid);mid.connect(high);
    if(pan){high.connect(pan);pan.connect(gain)}else{high.connect(gain)}
    gain.connect(S.monitorGain||ctx.destination);
    if(S.audioDest)gain.connect(S.audioDest);
    S.audioNodes[clip.id]={src,low,mid,high,pan,gain,el};
  }catch{}
}
function syncAudioNodes(playing){
  const ctx=S.audioCtx;
  S.clips.filter(c=>c.kind==='audio'||c.kind==='video').forEach(c=>{
    const el=S.mediaMap[c.id];if(!el)return;
    if(playing&&!S.audioNodes[c.id])wireMediaAudio(c,el);
    const vis=isTrackVisible(c.track);
    const active=vis&&S.t>=c.start&&S.t<=c.start+c.dur;
    const relT=Math.max(0,S.t-c.start);
    const lt=Math.max(0,(c.sourceOffset||0)+relT);
    const n=S.audioNodes[c.id];
    if(n&&ctx){
      n.low.gain.setTargetAtTime(c.eqLow||0,ctx.currentTime,.03);
      n.mid.gain.setTargetAtTime(c.eqMid||0,ctx.currentTime,.03);
      n.high.gain.setTargetAtTime(c.eqHigh||0,ctx.currentTime,.03);
      if(n.pan)n.pan.pan.setTargetAtTime(clamp((c.pan||0)/100,-1,1),ctx.currentTime,.03);
      let g=(c.mute||!active||!vis)?0:((c.vol??100)/100);
      if(active&&!c.mute&&vis){
        const fi=Math.max(0,c.fadeIn||0),fo=Math.max(0,c.fadeOut||0);
        if(fi>0&&relT<fi)g*=relT/fi;
        if(fo>0&&c.dur-relT<fo)g*=Math.max(0,(c.dur-relT)/fo);
      }
      n.gain.gain.setTargetAtTime(clamp(g,0,2),ctx.currentTime,.03);
    }
    try{
      if(playing&&active&&!c.mute){
        if(Math.abs(el.currentTime-lt)>0.28)el.currentTime=lt;
        el.playbackRate=clamp(S.speed,0.25,4);
        if(el.paused)el.play().catch(()=>{});
      }else{
        if(!el.paused)el.pause();
        if(active&&!playing&&Math.abs(el.currentTime-lt)>0.12)el.currentTime=lt;
      }
    }catch{}
  });
}
function playSfx(idx=0,clip=null){
  try{
    if(clip&&(!isTrackVisible(clip.track)||clip.mute))return;
    const s=SFX_LIB[idx%SFX_LIB.length];
    const ac=ensureAudioCtx();if(!ac)return;
    const now=ac.currentTime,osc=ac.createOscillator(),gain=ac.createGain();
    const pan=ac.createStereoPanner?ac.createStereoPanner():null;
    const spd=clamp(S.speed||1,0.25,4);
    const dur=Math.max(0.05,s.dur/spd);
    const peak=clamp(0.18*((clip?.vol??100)/100),0.002,0.5);
    const fi=Math.min(dur*0.4,Math.max(0.005,(clip?.fadeIn||0.01)/spd));
    osc.type=s.type;osc.frequency.setValueAtTime(s.freq*spd,now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40,s.freq*.35*spd),now+dur);
    gain.gain.setValueAtTime(0.001,now);
    gain.gain.linearRampToValueAtTime(peak,now+fi);
    gain.gain.exponentialRampToValueAtTime(0.001,now+dur);
    osc.connect(gain);
    if(pan){pan.pan.value=clamp((clip?.pan||0)/100,-1,1);gain.connect(pan);pan.connect(S.monitorGain||ac.destination);if(S.audioDest)pan.connect(S.audioDest)}
    else{gain.connect(S.monitorGain||ac.destination);if(S.audioDest)gain.connect(S.audioDest)}
    osc.start(now);osc.stop(now+dur+.02);
  }catch{}
}

/* ====== RENDER CANVAS & CACHED CHROMA KEY ====== */
const cv=$('#stageCanvas'),ctx=cv.getContext('2d');
const _ckCacheMap=new Map();
function getChromaCanvas(key,el,ow,oh,colStr,tolPct){
  if(_ckCacheMap.has(key)){const hit=_ckCacheMap.get(key);_ckCacheMap.delete(key);_ckCacheMap.set(key,hit);return hit}
  const c=document.createElement('canvas');c.width=ow;c.height=oh;
  const x=c.getContext('2d',{willReadFrequently:true});
  x.clearRect(0,0,ow,oh);x.drawImage(el,0,0,ow,oh);
  const img=x.getImageData(0,0,ow,oh),d=img.data;
  const [kr,kg,kb]=parseHexColor(colStr);
  const tol=(tolPct||38)*2.55;
  for(let i=0;i<d.length;i+=4){const dist=Math.hypot(d[i]-kr,d[i+1]-kg,d[i+2]-kb);if(dist<tol)d[i+3]=0}
  x.putImageData(img,0,0);
  _ckCacheMap.set(key,c);
  if(_ckCacheMap.size>12){const first=_ckCacheMap.keys().next().value;_ckCacheMap.delete(first)}
  return c;
}
const _fxCanvas=document.createElement('canvas');
const _fxCtx=_fxCanvas.getContext('2d');
const _mkCanvas=document.createElement('canvas');
const _mkCtx=_mkCanvas.getContext('2d');
let _lastClipBounds=[];
function sizeStage(){
  const wrap=$('#stageWrap');
  const aw=wrap.clientWidth-16,ah=wrap.clientHeight-16;
  const sc=Math.min(aw/S.w,ah/S.h,1.25);
  const bw=Math.max(120,Math.round(S.w*sc)),bh=Math.max(120,Math.round(S.h*sc));
  const box=$('#stageBox');box.style.width=bw+'px';box.style.height=bh+'px';
  if(cv.width!==S.w||cv.height!==S.h){cv.width=S.w;cv.height=S.h}
}
function traceShape(type,w,h,r){
  const hw=w/2,hh=h/2;ctx.beginPath();
  if(type==='circle'||type==='ellipse'){ctx.ellipse(0,0,hw,hh,0,0,Math.PI*2)}
  else if(type==='triangle'){ctx.moveTo(0,-hh);ctx.lineTo(hw,hh);ctx.lineTo(-hw,hh);ctx.closePath()}
  else if(type==='diamond'){ctx.moveTo(0,-hh);ctx.lineTo(hw,0);ctx.lineTo(0,hh);ctx.lineTo(-hw,0);ctx.closePath()}
  else if(type==='star'){for(let i=0;i<10;i++){const rad=i%2?hw*.46:hw;const a=i*Math.PI/5-Math.PI/2;i?ctx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad):ctx.moveTo(Math.cos(a)*rad,Math.sin(a)*rad)}ctx.closePath()}
  else if(type==='hexagon'){for(let i=0;i<6;i++){const a=i*Math.PI/3;i?ctx.lineTo(Math.cos(a)*hw,Math.sin(a)*hh):ctx.moveTo(Math.cos(a)*hw,Math.sin(a)*hh)}ctx.closePath()}
  else if(type==='pentagon'){for(let i=0;i<5;i++){const a=i*2*Math.PI/5-Math.PI/2;i?ctx.lineTo(Math.cos(a)*hw,Math.sin(a)*hh):ctx.moveTo(Math.cos(a)*hw,Math.sin(a)*hh)}ctx.closePath()}
  else if(type==='octagon'){for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;i?ctx.lineTo(Math.cos(a)*hw,Math.sin(a)*hh):ctx.moveTo(Math.cos(a)*hw,Math.sin(a)*hh)}ctx.closePath()}
  else if(type==='heart'){ctx.moveTo(0,hh*.8);ctx.bezierCurveTo(-hw*1.2,hh*.1,-hw,-hh*.9,0,-hh*.25);ctx.bezierCurveTo(hw,-hh*.9,hw*1.2,hh*.1,0,hh*.8);ctx.closePath()}
  else if(type==='arrow'){ctx.moveTo(-hw,-hh*.35);ctx.lineTo(hw*.1,-hh*.35);ctx.lineTo(hw*.1,-hh*.8);ctx.lineTo(hw,0);ctx.lineTo(hw*.1,hh*.8);ctx.lineTo(hw*.1,hh*.35);ctx.lineTo(-hw,hh*.35);ctx.closePath()}
  else if(type==='cross'){const t=Math.min(hw,hh)*.38;ctx.moveTo(-t,-hh);ctx.lineTo(t,-hh);ctx.lineTo(t,-t);ctx.lineTo(hw,-t);ctx.lineTo(hw,t);ctx.lineTo(t,t);ctx.lineTo(t,hh);ctx.lineTo(-t,hh);ctx.lineTo(-t,t);ctx.lineTo(-hw,t);ctx.lineTo(-hw,-t);ctx.lineTo(-t,-t);ctx.closePath()}
  else if(type==='badge'){ctx.moveTo(-hw*.85,-hh*.8);ctx.lineTo(hw*.85,-hh*.8);ctx.lineTo(hw*.85,hh*.25);ctx.lineTo(0,hh);ctx.lineTo(-hw*.85,hh*.25);ctx.closePath()}
  else if(type==='frame'){ctx.rect(-hw,-hh,w,h);ctx.rect(-hw*.72,-hh*.72,w*.72,h*.72)}
  else if(type==='rect'){ctx.rect(-hw,-hh,w,h)}
  else{const rr=Math.min(type==='pill'?Math.min(hw,hh):r,hw,hh);ctx.roundRect(-hw,-hh,w,h,Math.max(0,rr))}
}
const _loadedFonts=new Set(['Inter']);
function ensureFont(name){
  if(!name||_loadedFonts.has(name))return;
  _loadedFonts.add(name);
  const ln=document.createElement('link');ln.rel='stylesheet';
  ln.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(name)+':wght@400;600;700;800&display=swap';
  ln.onload=()=>renderFrame();
  document.head.appendChild(ln);
}
function drawBg(){
  if(S.bg.startsWith('linear-gradient')){
    const cols=S.bg.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g)||['#1a0a36','#06030d'];
    const g=ctx.createLinearGradient(0,0,S.w,S.h);
    g.addColorStop(0,cols[0]);g.addColorStop(1,cols[1]||'#06030d');ctx.fillStyle=g;
  }else ctx.fillStyle=S.bg;
  ctx.fillRect(0,0,S.w,S.h);
}
/* ====== CUBIC-BEZIER SMOOTHNESS CURVE SOLVER ====== */
function evalCubicBezier(x1,y1,x2,y2,t){
  const u=clamp(Number(t)||0,0,1);
  if(u===0||u===1)return u;
  if(x1===y1&&x2===y2)return u;
  const cx=3*x1,bx=3*(x2-x1)-cx,ax=1-cx-bx;
  const cy=3*y1,by=3*(y2-y1)-cy,ay=1-cy-by;
  const sampleX=s=>((ax*s+bx)*s+cx)*s;
  const sampleY=s=>((ay*s+by)*s+cy)*s;
  const sampleDX=s=>(3*ax*s+2*bx)*s+cx;
  let s=u;
  for(let i=0;i<8;i++){
    const err=sampleX(s)-u;
    if(Math.abs(err)<1e-4)break;
    const dx=sampleDX(s);
    if(Math.abs(dx)<1e-5)break;
    s=clamp(s-err/dx,0,1);
  }
  let lo=0,hi=1;
  if(Math.abs(sampleX(s)-u)>1e-3){
    s=u;
    for(let i=0;i<14;i++){
      const ex=sampleX(s);
      if(Math.abs(ex-u)<1e-4)break;
      if(ex<u)lo=s;else hi=s;
      s=(lo+hi)*0.5;
    }
  }
  return sampleY(s);
}
function getClipCurve(c){
  if(Array.isArray(c?.kfCurve)&&c.kfCurve.length===4)return c.kfCurve.map(Number);
  const p=EASING_PRESETS.find(x=>x.id===c?.kfEase);
  return p?p.c:[0.42,0,0.58,1];
}
function syncZoomSlider(z){
  const w=$('#zoomSlider')?.firstElementChild;
  if(w&&typeof w._setGsl==='function')w._setGsl(z);
}
function renderFrame(){
  drawBg();
  // Bottom-up order: L1 first, L4 on top
  const visTracks=[...S.tracks].filter(t=>t.type==='visual'&&t.vis).reverse();
  let selBounds=null;
  _lastClipBounds=[];
  visTracks.forEach(tr=>{
    S.clips.filter(c=>c.track===tr.id&&S.t>=c.start&&S.t<=c.start+c.dur).forEach(c=>{
      const lt=S.t-c.start,p=clamp(lt/Math.max(.1,c.animDur),0,1);
      let aOp=c.opacity/100,aSc=c.scale/100,ax=0,ay=0,ar=0;
      if(c.anim==='fade')aOp*=p;
      else if(c.anim==='pop')aSc*=.5+.5*(1-Math.pow(1-p,3));
      else if(c.anim==='slide-up')ay=(1-p)*80;
      else if(c.anim==='slide-down')ay=-(1-p)*80;
      else if(c.anim==='slide-left')ax=(1-p)*90;
      else if(c.anim==='slide-right')ax=-(1-p)*90;
      else if(c.anim==='zoom-in')aSc*=0.4+0.6*p;
      else if(c.anim==='zoom-out')aSc*=1.5-0.5*p;
      else if(c.anim==='spin')ar=(1-p)*360;
      else if(c.anim==='bounce')ay=-Math.abs(Math.sin(p*Math.PI*2))*(1-p)*50;
      else if(c.anim==='pulse')aSc*=1+Math.sin(lt*4)*.05;
      else if(c.anim==='tilt-in')ar=(1-p)*-18;
      else if(c.anim==='glitch'&&p<1){ax+=Math.sin(lt*90)*14*(1-p);ay+=Math.cos(lt*75)*6*(1-p)}

      // Real In / Out Transitions
      const td=Math.max(.1,c.trDur||.5);
      let trFlipX=1,trFlipY=1,trBlur=0,trWipe=null;
      const applyTr=(name,q)=>{
        if(!name||name==='None'||q>=1)return;
        const n=name.toLowerCase(),inv=1-q;
        if(n.includes('fade')||n.includes('dissolve'))aOp*=q;
        else if(n.includes('slide l'))ax-=inv*160;
        else if(n.includes('slide r'))ax+=inv*160;
        else if(n.includes('slide u'))ay-=inv*160;
        else if(n.includes('slide d'))ay+=inv*160;
        else if(n.includes('zoom in'))aSc*=0.25+0.75*q;
        else if(n.includes('zoom out'))aSc*=1.7-0.7*q;
        else if(n.includes('spin'))ar+=inv*270;
        else if(n.includes('flash'))aOp*=0.3+0.7*q;
        else if(n.includes('whip')||n.includes('push'))ax+=inv*220;
        else if(n.includes('glitch'))ax+=Math.sin(q*40)*18*inv;
        else if(n.includes('flip x'))trFlipX*=Math.max(.08,q);
        else if(n.includes('flip y'))trFlipY*=Math.max(.08,q);
        else if(n.includes('blur'))trBlur+=inv*12;
        else if(n.includes('wipe l'))trWipe={t:'l',q};
        else if(n.includes('wipe r'))trWipe={t:'r',q};
        else if(n.includes('iris'))trWipe={t:'iris',q};
      };
      if(lt<td)applyTr(c.trIn,clamp(lt/td,0,1));
      if(c.dur-lt<td)applyTr(c.trOut,clamp((c.dur-lt)/td,0,1));

      // Real FX intensity-scaled filter mapping
      const fxLow=(c.fx||'').toLowerCase();
      const fxInt=fxLow.endsWith(' low')?0.4:fxLow.endsWith(' mid')?0.7:fxLow.endsWith(' high')?1.0:fxLow.endsWith(' pro')?1.35:fxLow.endsWith(' max')?1.8:1.0;
      let fxFlt='',fxGlow=c.glow||0,fxShake=0;
      if(fxLow.includes('blur'))fxFlt+=` blur(${(2.5*fxInt).toFixed(1)}px)`;
      else if(fxLow.includes('invert'))fxFlt+=` invert(${Math.min(100,Math.round(60+40*Math.min(1,fxInt)))}%)`;
      else if(fxLow.includes('posterize'))fxFlt+=` contrast(${Math.round(115+75*fxInt)}%) saturate(${Math.round(110+45*fxInt)}%)`;
      else if(fxLow.includes('duotone'))fxFlt+=` grayscale(100%) sepia(${Math.min(100,Math.round(55*fxInt))}%) hue-rotate(235deg) saturate(${Math.round(130+80*fxInt)}%)`;
      else if(fxLow.includes('vhs')||fxLow.includes('crt'))fxFlt+=` contrast(${Math.round(108+22*fxInt)}%) saturate(${Math.round(108+28*fxInt)}%) sepia(${Math.min(60,Math.round(12*fxInt))}%)`;
      else if(fxLow.includes('sharpen'))fxFlt+=` contrast(${Math.round(108+25*fxInt)}%) brightness(${Math.round(100+6*fxInt)}%)`;
      else if(fxLow.includes('bloom')||fxLow.includes('glow'))fxGlow=Math.max(fxGlow,Math.round(20*fxInt));
      else if(fxLow.includes('shake'))fxShake=Math.sin(lt*42)*6*fxInt;
      else if(fxLow.includes('prism')||fxLow.includes('chroma'))fxFlt+=` hue-rotate(${Math.round(18*fxInt)}deg) saturate(${Math.round(115+45*fxInt)}%)`;
      else if(fxLow.includes('grain'))fxFlt+=` contrast(${Math.round(104+10*fxInt)}%) sepia(${Math.round(6*fxInt)}%)`;
      else if(fxLow.includes('pulse'))aSc*=1+Math.sin(lt*6)*0.05*fxInt;

      // Keyframe interpolation
      let kfx=0,kfy=0,kfs=1,kfr=0;
      if(Array.isArray(c.kfs)&&c.kfs.length>=2){
        const srt=[...c.kfs].sort((a,b)=>a.t-b.t);
        if(lt<=srt[0].t){kfx=srt[0].x;kfy=srt[0].y;kfs=srt[0].scale/100;kfr=srt[0].rot}
        else if(lt>=srt[srt.length-1].t){const z=srt[srt.length-1];kfx=z.x;kfy=z.y;kfs=z.scale/100;kfr=z.rot}
        else{const cv4=getClipCurve(c);for(let i=0;i<srt.length-1;i++){const a=srt[i],b=srt[i+1];if(lt>=a.t&&lt<=b.t){const rawU=(lt-a.t)/Math.max(.001,b.t-a.t);const u=evalCubicBezier(cv4[0],cv4[1],cv4[2],cv4[3],rawU);kfx=a.x+(b.x-a.x)*u;kfy=a.y+(b.y-a.y)*u;kfs=(a.scale+(b.scale-a.scale)*u)/100;kfr=a.rot+(b.rot-a.rot)*u;break}}}
        ax+=kfx-c.x;ay+=kfy-c.y;aSc*=kfs;ar+=kfr-c.rot;
      }

      const lutObj=LUTS.find(l=>l.n===c.lut);
      const flt=[
        `brightness(${c.bright}%)`,`contrast(${c.contrast}%)`,`saturate(${c.sat}%)`,
        `hue-rotate(${c.hue}deg)`,`blur(${(c.blur||0)+trBlur}px)`,lutObj&&lutObj.f?lutObj.f:'',fxFlt
      ].filter(Boolean).join(' ');

      ctx.save();
      ctx.globalAlpha=clamp(aOp,0,1);
      ctx.globalCompositeOperation=c.blend||'source-over';
      ctx.filter=flt||'none';
      const cx=S.w/2+c.x+ax+fxShake,cy=S.h/2+c.y+ay;
      ctx.translate(cx,cy);
      ctx.rotate(((c.rot+ar)*Math.PI)/180);
      // 3D Tilt X/Y projection approximation
      const sx=(c.flipH?-1:1)*aSc*trFlipX*Math.max(.2,Math.cos(c.tiltY*Math.PI/180));
      const sy=(c.flipV?-1:1)*aSc*trFlipY*Math.max(.2,Math.cos(c.tiltX*Math.PI/180));
      const skX=Math.tan((c.tiltY*0.35)*Math.PI/180);
      const skY=Math.tan((c.tiltX*0.35)*Math.PI/180);
      ctx.transform(sx,skY,skX,sy,0,0);

      let bw=220,bh=220;
      if(c.kind==='shape'){
        bw=210;bh=260;
        if(c.cropT||c.cropB||c.cropL||c.cropR){
          ctx.beginPath();ctx.rect(-bw/2+bw*c.cropL/100,-bh/2+bh*c.cropT/100,bw*(1-(c.cropL+c.cropR)/100),bh*(1-(c.cropT+c.cropB)/100));ctx.clip();
        }
        if(trWipe){ctx.save();ctx.beginPath();if(trWipe.t==='l')ctx.rect(-bw/2,-bh/2,bw*trWipe.q,bh);else if(trWipe.t==='r')ctx.rect(bw/2-bw*trWipe.q,-bh/2,bw*trWipe.q,bh);else ctx.arc(0,0,Math.hypot(bw,bh)*.6*trWipe.q,0,Math.PI*2);ctx.clip()}
        traceShape(c.shape,bw,bh,c.radius);
        ctx.fillStyle=c.fill||'rgba(155,92,255,.35)';
        if(c.shape==='frame')ctx.fill('evenodd');else ctx.fill();
        if(c.strokeW>0){ctx.strokeStyle=c.stroke||'#d6bcff';ctx.lineWidth=c.strokeW;ctx.stroke()}
        if(trWipe)ctx.restore();
      }else if(c.kind==='text'){
        ensureFont(c.font);
        ctx.font=`${c.weight} ${c.size}px "${c.font}",Inter,sans-serif`;
        ctx.textAlign=c.align||'center';ctx.textBaseline='middle';
        if('letterSpacing' in ctx)ctx.letterSpacing=(c.trackSp||0)+'px';
        const lines=(c.text||'').split('\n');
        const lh=c.size*(c.lineH||1.15);
        bw=Math.max(120,...lines.map(l=>ctx.measureText(l).width))+28;
        bh=lines.length*lh+20;
        if(c.bgPill){ctx.fillStyle=c.fill||'rgba(20,10,36,.75)';ctx.beginPath();ctx.roundRect(-bw/2,-bh/2,bw,bh,c.radius);ctx.fill()}
        if(fxGlow>0||c.shadow>0){ctx.shadowColor=fxGlow>0?(c.stroke||'#a855f7'):'rgba(0,0,0,.7)';ctx.shadowBlur=Math.max(fxGlow,c.shadow||0)}
        const tx=c.align==='left'?-bw/2+14:c.align==='right'?bw/2-14:0;
        lines.forEach((l,i)=>{
          const ly=(i-(lines.length-1)/2)*lh;
          if(c.strokeW>0){ctx.strokeStyle=c.stroke;ctx.lineWidth=c.strokeW;ctx.strokeText(l,tx,ly)}
          ctx.fillStyle=c.color||'#fff';ctx.fillText(l,tx,ly);
        });
      }else if(c.kind==='image'||c.kind==='video'){
        const el=S.mediaMap[c.id];
        if(el){
          const iw=el.videoWidth||el.naturalWidth||320,ih=el.videoHeight||el.naturalHeight||320;
          const s=Math.min(S.w*.85/iw,S.h*.85/ih);bw=iw*s;bh=ih*s;
          const mediaT=Math.max(0,(c.sourceOffset||0)+lt);
          if(c.kind==='video'&&!S.playing&&Math.abs(el.currentTime-mediaT)>.15){try{el.currentTime=mediaT}catch{}}
          const drawSrc=c.chromaKey?(()=>{
            const ow=Math.max(1,Math.round(bw)),oh=Math.max(1,Math.round(bh));
            const ckKey=`${c.id}|${c.chromaKey}|${c.chromaTol||38}|${ow}x${oh}|${c.kind==='video'?Math.round(el.currentTime*15):'img'}`;
            return getChromaCanvas(ckKey,el,ow,oh,c.chromaKey,c.chromaTol||38);
          })():el;
          try{
            if(c.cropT||c.cropB||c.cropL||c.cropR){
              ctx.beginPath();ctx.rect(-bw/2+bw*c.cropL/100,-bh/2+bh*c.cropT/100,bw*(1-(c.cropL+c.cropR)/100),bh*(1-(c.cropT+c.cropB)/100));ctx.clip();
            }
            if(trWipe){ctx.save();ctx.beginPath();if(trWipe.t==='l')ctx.rect(-bw/2,-bh/2,bw*trWipe.q,bh);else if(trWipe.t==='r')ctx.rect(bw/2-bw*trWipe.q,-bh/2,bw*trWipe.q,bh);else ctx.arc(0,0,Math.hypot(bw,bh)*.6*trWipe.q,0,Math.PI*2);ctx.clip()}
            if(c.mask!=='none'&&(c.feather||0)>0){
              const ow=Math.max(4,Math.round(bw)),oh=Math.max(4,Math.round(bh));
              if(_mkCanvas.width!==ow||_mkCanvas.height!==oh){_mkCanvas.width=ow;_mkCanvas.height=oh}
              _mkCtx.save();_mkCtx.clearRect(0,0,ow,oh);_mkCtx.translate(ow/2,oh/2);
              _mkCtx.filter=`blur(${c.feather}px)`;_mkCtx.fillStyle='#fff';
              // Draw mask shape onto offscreen canvas with blur feather
              const prevCtx=_mkCtx;
              prevCtx.beginPath();
              const hw=bw/2,hh=bh/2,r=c.radius;
              if(c.mask==='circle'||c.mask==='ellipse')prevCtx.ellipse(0,0,Math.max(2,hw-c.feather),Math.max(2,hh-c.feather),0,0,Math.PI*2);
              else if(c.mask==='diamond'){prevCtx.moveTo(0,-hh+c.feather);prevCtx.lineTo(hw-c.feather,0);prevCtx.lineTo(0,hh-c.feather);prevCtx.lineTo(-hw+c.feather,0);prevCtx.closePath()}
              else if(c.mask==='triangle'){prevCtx.moveTo(0,-hh+c.feather);prevCtx.lineTo(hw-c.feather,hh-c.feather);prevCtx.lineTo(-hw+c.feather,hh-c.feather);prevCtx.closePath()}
              else prevCtx.roundRect(-hw+c.feather,-hh+c.feather,Math.max(4,bw-c.feather*2),Math.max(4,bh-c.feather*2),Math.max(0,r));
              prevCtx.fill();_mkCtx.filter='none';
              _mkCtx.globalCompositeOperation='source-in';
              _mkCtx.drawImage(drawSrc,-bw/2,-bh/2,bw,bh);
              _mkCtx.restore();
              ctx.drawImage(_mkCanvas,-bw/2,-bh/2,bw,bh);
            }else{
              if(c.mask!=='none'){traceShape(c.mask,bw,bh,c.radius);ctx.clip()}
              if(fxLow.includes('rgb split')){
                const ow=Math.max(4,Math.round(bw)),oh=Math.max(4,Math.round(bh)),off=Math.max(1,Math.round(4*fxInt));
                if(_fxCanvas.width!==ow||_fxCanvas.height!==oh){_fxCanvas.width=ow;_fxCanvas.height=oh}
                _fxCtx.clearRect(0,0,ow,oh);_fxCtx.drawImage(drawSrc,0,0,ow,oh);
                const srcImg=_fxCtx.getImageData(0,0,ow,oh),outImg=_fxCtx.createImageData(ow,oh);
                const sd=srcImg.data,od=outImg.data;
                for(let y=0;y<oh;y++){
                  const row=y*ow;
                  for(let x=0;x<ow;x++){
                    const i=(row+x)*4;
                    const rx=Math.max(0,x-off),bx=Math.min(ow-1,x+off);
                    od[i]=sd[(row+rx)*4];
                    od[i+1]=sd[i+1];
                    od[i+2]=sd[(row+bx)*4+2];
                    od[i+3]=sd[i+3];
                  }
                }
                _fxCtx.putImageData(outImg,0,0);
                ctx.drawImage(_fxCanvas,-bw/2,-bh/2,bw,bh);
              }else{
                ctx.drawImage(drawSrc,-bw/2,-bh/2,bw,bh);
              }
            }
            if(trWipe)ctx.restore();
          }catch{}
        }else{
          bw=240;bh=150;ctx.fillStyle='rgba(155,92,255,.2)';ctx.fillRect(-bw/2,-bh/2,bw,bh);
          ctx.fillStyle='#fff';ctx.font='600 14px Inter';ctx.textAlign='center';ctx.fillText(c.name,0,4);
        }
      }
      if(fxLow.includes('rgb split')&&c.kind==='text'){
        const off=Math.round(4*fxInt);
        ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=clamp(0.45*fxInt,0.2,0.8);
        const lines=(c.text||'').split('\n'),lh=c.size*(c.lineH||1.15),tx=c.align==='left'?-bw/2+14:c.align==='right'?bw/2-14:0;
        lines.forEach((l,i)=>{const ly=(i-(lines.length-1)/2)*lh;ctx.fillStyle='#ff2850';ctx.fillText(l,tx-off,ly);ctx.fillStyle='#28dcff';ctx.fillText(l,tx+off,ly)});
        ctx.restore();
      }else if(fxLow.includes('scanline')||fxLow.includes('crt')||fxLow.includes('vhs')){
        const step=Math.max(3,Math.round(7-fxInt*1.5));
        ctx.fillStyle=`rgba(0,0,0,${clamp(0.16*fxInt,0.08,0.45)})`;for(let y=-bh/2;y<bh/2;y+=step)ctx.fillRect(-bw/2,y,bw,Math.max(1,Math.round(fxInt)));
        if(fxLow.includes('vhs')){const barY=((lt*90)%bh)-bh/2;ctx.fillStyle=`rgba(255,255,255,${clamp(0.08*fxInt,0.04,0.22)})`;ctx.fillRect(-bw/2,barY,bw,8*fxInt)}
      }else if(fxLow.includes('halftone')){
        const sp=Math.max(7,Math.round(14-fxInt*2)),rad=clamp(1.6*fxInt,1,3.8);
        ctx.fillStyle=`rgba(0,0,0,${clamp(0.18*fxInt,0.1,0.45)})`;for(let y=-bh/2;y<bh/2;y+=sp)for(let x=-bw/2;x<bw/2;x+=sp){ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill()}
      }else if(fxLow.includes('grain')){
        const dots=Math.round(120*fxInt);
        for(let i=0;i<dots;i++){const gx=((Math.sin(i*12.9898+lt*43.1)*43758.5453)%1)*bw-bw/2;const gy=((Math.sin(i*78.233+lt*17.7)*24634.6345)%1)*bh-bh/2;ctx.fillStyle=i%2?`rgba(255,255,255,${clamp(0.08*fxInt,0.03,0.22)})`:`rgba(0,0,0,${clamp(0.1*fxInt,0.04,0.28)})`;ctx.fillRect(gx,gy,2,2)}
      }else if(fxLow.includes('echo')){
        const off=Math.round(6*fxInt);
        ctx.strokeStyle=`rgba(214,188,255,${clamp(0.28*fxInt,0.12,0.65)})`;ctx.lineWidth=2;ctx.strokeRect(-bw/2-off,-bh/2-off,bw+off*2,bh+off*2);ctx.strokeRect(-bw/2+off,-bh/2+off,bw-off*2,bh-off*2);
      }else if(fxLow.includes('lens')){
        const lg=ctx.createRadialGradient(0,0,Math.min(bw,bh)*.15,0,0,Math.max(bw,bh)*.62);lg.addColorStop(0,`rgba(255,255,255,${clamp(0.12*fxInt,0.05,0.28)})`);lg.addColorStop(1,`rgba(0,0,0,${clamp(0.35*fxInt,0.15,0.72)})`);ctx.fillStyle=lg;ctx.fillRect(-bw/2,-bh/2,bw,bh);
      }else if(fxLow.includes('vignette')){
        const vg=ctx.createRadialGradient(0,0,Math.min(bw,bh)*.22,0,0,Math.max(bw,bh)*.65);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,`rgba(0,0,0,${clamp(0.45*fxInt,0.2,0.88)})`);ctx.fillStyle=vg;ctx.fillRect(-bw/2,-bh/2,bw,bh);
      }
      ctx.restore();
      const bObj={id:c.id,x:cx,y:cy,w:bw*Math.abs(sx),h:bh*Math.abs(sy),rot:(c.rot||0)+ar,skX:Math.atan(skX)*180/Math.PI,skY:Math.atan(skY)*180/Math.PI};
      _lastClipBounds.push(bObj);
      if(c.id===S.selId)selBounds=bObj;
    });
  });
  // Global Vignette for active clips
  const vig=Math.max(0,...S.clips.filter(c=>S.t>=c.start&&S.t<=c.start+c.dur).map(c=>c.vignette||0));
  if(vig>0){const g=ctx.createRadialGradient(S.w/2,S.h/2,S.w*.25,S.w/2,S.h/2,Math.max(S.w,S.h)*.72);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${vig/100})`);ctx.fillStyle=g;ctx.fillRect(0,0,S.w,S.h)}
  const sb=$('#selBox');
  if(selBounds&&!S.locked){
    const rx=($('#stageBox').clientWidth||S.w)/S.w,ry=($('#stageBox').clientHeight||S.h)/S.h;
    sb.classList.remove('hidden');
    sb.style.left=(selBounds.x*rx-selBounds.w*rx/2)+'px';
    sb.style.top=(selBounds.y*ry-selBounds.h*ry/2)+'px';
    sb.style.width=(selBounds.w*rx)+'px';
    sb.style.height=(selBounds.h*ry)+'px';
    sb.style.transform=`rotate(${selBounds.rot||0}deg) skew(${(selBounds.skX||0).toFixed(1)}deg,${(selBounds.skY||0).toFixed(1)}deg)`;
  }else sb.classList.add('hidden');
  updateTimecode();
}

function fmtTime(t){
  if(S.unit==='FRAMES')return `F ${Math.round(t*S.fps)} / ${Math.round(S.dur*S.fps)}`;
  const f=x=>{const m=Math.floor(x/60),s=Math.floor(x%60),ms=Math.floor((x%1)*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(2,'0')}`};
  return `${f(t)} / ${f(S.dur)}`;
}
function updateTimecode(){
  $('#timecode').textContent=fmtTime(S.t);
  const pxPerSec=72*(S.zoom/100);
  $('#playhead').style.left=(S.t*pxPerSec)+'px';
}

/* ====== TIMELINE ====== */
const _vidThumbCache=new Map();
function shapePreviewSvg(type,fill,stroke){
  const f=esc(fill||'rgba(155,92,255,.55)'),s=esc(stroke||'#d6bcff');
  const map={
    circle:`<circle cx="12" cy="12" r="9" fill="${f}" stroke="${s}" stroke-width="1.6"/>`,
    ellipse:`<ellipse cx="12" cy="12" rx="10" ry="7" fill="${f}" stroke="${s}" stroke-width="1.6"/>`,
    triangle:`<polygon points="12,3 21,20 3,20" fill="${f}" stroke="${s}" stroke-width="1.6"/>`,
    diamond:`<polygon points="12,2 21,12 12,22 3,12" fill="${f}" stroke="${s}" stroke-width="1.6"/>`,
    star:`<polygon points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6" fill="${f}" stroke="${s}" stroke-width="1.3"/>`,
    heart:`<path d="M12 20s-8-4.8-8-10.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.2 12 20 12 20z" fill="${f}" stroke="${s}" stroke-width="1.4"/>`,
    hexagon:`<polygon points="12,2 20,7 20,17 12,22 4,17 4,7" fill="${f}" stroke="${s}" stroke-width="1.5"/>`,
    pentagon:`<polygon points="12,2 21,9 17.5,20 6.5,20 3,9" fill="${f}" stroke="${s}" stroke-width="1.5"/>`,
    octagon:`<polygon points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8" fill="${f}" stroke="${s}" stroke-width="1.5"/>`,
    arrow:`<polygon points="2,8 12,8 12,3 22,12 12,21 12,16 2,16" fill="${f}" stroke="${s}" stroke-width="1.4"/>`,
    cross:`<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="${f}" stroke="${s}" stroke-width="1.4"/>`,
    badge:`<polygon points="4,3 20,3 20,15 12,21 4,15" fill="${f}" stroke="${s}" stroke-width="1.5"/>`,
    frame:`<path d="M3 3h18v18H3zM7 7v10h10V7z" fill-rule="evenodd" fill="${f}" stroke="${s}" stroke-width="1.4"/>`,
    pill:`<rect x="2" y="6" width="20" height="12" rx="6" fill="${f}" stroke="${s}" stroke-width="1.6"/>`,
    rect:`<rect x="3" y="4" width="18" height="16" fill="${f}" stroke="${s}" stroke-width="1.6"/>`,
    roundrect:`<rect x="3" y="4" width="18" height="16" rx="5" fill="${f}" stroke="${s}" stroke-width="1.6"/>`
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${map[type]||map.roundrect}</svg>`;
}
function extractVideoThumb(c,vd){
  if(!vd||!vd.videoWidth||_vidThumbCache.has(c.id))return;
  try{
    const tc=document.createElement('canvas');tc.width=64;tc.height=40;
    const tx=tc.getContext('2d');tx.drawImage(vd,0,0,64,40);
    _vidThumbCache.set(c.id,tc.toDataURL('image/jpeg',0.55));
    renderTimeline();
  }catch{}
}
function buildWaveHtml(seedStr,wPx){
  const bars=clamp(Math.floor(wPx/5),8,140);
  let seed=0;for(let i=0;i<seedStr.length;i++)seed=(seed*31+seedStr.charCodeAt(i))>>>0;
  let out='';
  for(let i=0;i<bars;i++){
    seed=(seed*1664525+1013904223)>>>0;
    const h=18+Math.round(((seed>>>16)%76));
    out+=`<i style="height:${h}%"></i>`;
  }
  return `<div class="clip-wave">${out}</div>`;
}
function buildClipPreviewHtml(c,wPx){
  if(c.kind==='text'){
    const col=esc(c.color||'#fff');
    const bg=c.bgPill?esc(c.fill||'rgba(20,10,36,.85)'):'rgba(10,5,20,.68)';
    const gl=c.glow>0?`text-shadow:0 0 6px ${esc(c.stroke||'#a855f7')};`:'';
    const sample=esc((c.text||'Aa').replace(/\n/g,' ').slice(0,3)||'Aa');
    return {icon:`<span class="clip-pv-txt" style="color:${col};font-family:'${esc(c.font||'Inter')}',Inter,sans-serif;${gl}">${sample}</span>`,bg:`<div style="position:absolute;inset:0;background:linear-gradient(90deg,${bg},transparent 75%);opacity:.35;pointer-events:none"></div>`};
  }
  if(c.kind==='shape'){
    return {icon:shapePreviewSvg(c.shape,c.fill,c.stroke),bg:''};
  }
  if(c.kind==='image'){
    const im=S.mediaMap[c.id];
    if(im&&im.src){
      const count=clamp(Math.ceil(wPx/36),1,14);
      const imgs=Array(count).fill(`<img src="${esc(im.src)}" alt="">`).join('');
      return {icon:`<img src="${esc(im.src)}" alt="" style="width:100%;height:100%;object-fit:cover">`,bg:`<div class="clip-film">${imgs}</div>`};
    }
    return {icon:'🖼',bg:''};
  }
  if(c.kind==='video'){
    const vd=S.mediaMap[c.id];
    if(vd&&vd.videoWidth&&!_vidThumbCache.has(c.id))setTimeout(()=>extractVideoThumb(c,vd),60);
    const thumb=_vidThumbCache.get(c.id);
    if(thumb){
      const count=clamp(Math.ceil(wPx/42),1,14);
      const imgs=Array(count).fill(`<img src="${thumb}" alt="">`).join('');
      return {icon:`<img src="${thumb}" alt="" style="width:100%;height:100%;object-fit:cover">`,bg:`<div class="clip-film">${imgs}</div>`};
    }
    return {icon:'▶',bg:''};
  }
  if(c.kind==='sfx'){
    return {icon:'✦',bg:buildWaveHtml(c.id+'sfx'+(c.sfxIdx||0),wPx)};
  }
  return {icon:'♪',bg:buildWaveHtml(c.id,wPx)};
}
function renderTimeline(){
  const pxPerSec=72*(S.zoom/100);
  const totalW=Math.max(640,Math.ceil(S.dur*pxPerSec)+140);
  $('#tlLanes').style.width=totalW+'px';
  // Ruler
  let rHtml='';
  for(let s=0;s<=Math.ceil(S.dur)+1;s++){
    rHtml+=`<div class="tl-tick" style="left:${s*pxPerSec}px">${s}s</div>`;
  }
  $('#tlRuler').innerHTML=rHtml;
  // Heads (visual top -> audio/sfx bottom)
  $('#tlHeads').innerHTML=S.tracks.map(tr=>`
    <div class="tl-hd ${tr.type}">
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tr.name)}</span>
      <span style="display:flex;gap:1px">
        <button data-eye="${esc(tr.id)}" class="${tr.vis?'':'off'}" aria-label="Toggle track visibility">👁</button>
        <button data-lck="${esc(tr.id)}" class="${tr.lock?'':'off'}" aria-label="Toggle track lock">${tr.lock?'🔒':'🔓'}</button>
      </span>
    </div>`).join('');
  $('#tlHeads').querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const t=S.tracks.find(x=>x.id===b.dataset.eye);t.vis=!t.vis;renderAll()});
  $('#tlHeads').querySelectorAll('[data-lck]').forEach(b=>b.onclick=()=>{const t=S.tracks.find(x=>x.id===b.dataset.lck);t.lock=!t.lock;renderAll()});
  // Lanes with Always-Visible Live Previews + Keyframe Diamonds
  $('#tlTrackRows').innerHTML=S.tracks.map(tr=>{
    const clips=S.clips.filter(c=>c.track===tr.id).map(c=>{
      const wPx=Math.max(36,Math.round(c.dur*pxPerSec));
      const pvHtml=buildClipPreviewHtml(c,wPx);
      const kfHtml=(Array.isArray(c.kfs)&&c.kfs.length)?c.kfs.map(kf=>{
        const pct=clamp((kf.t/Math.max(0.05,c.dur))*100,2,98);
        return `<span class="clip-kf-dot" style="left:${pct.toFixed(1)}%" title="KF ${kf.t.toFixed(1)}s"></span>`;
      }).join(''):'';
      const subLabel=c.kind==='text'?`T · ${c.font||'Inter'}`
        :c.kind==='shape'?`◆ ${c.shape||'shape'}`
        :c.kind==='video'?`▶ ${c.dur.toFixed(1)}s`
        :c.kind==='image'?`IMG`
        :c.kind==='sfx'?`SFX`
        :`AUD · ${c.dur.toFixed(1)}s`;
      return `
      <div class="clip ${tr.type} clip-kind-${esc(c.kind)} ${c.id===S.selId?'sel':''}" data-cid="${c.id}" style="left:${c.start*pxPerSec}px;width:${wPx}px" title="${esc(c.name)} (${esc(c.track)} · ${esc(c.kind)})">
        ${pvHtml.bg||''}
        <div class="clip-pv">${pvHtml.icon||''}</div>
        <div class="clip-meta"><span class="clip-name">${esc(c.kind==='text'?(c.text||c.name).split('\n')[0].slice(0,24):c.name)}</span><span class="clip-sub">${esc(subLabel)}</span></div>
        ${kfHtml}
        <span class="clip-sel-dot"></span>
        <div class="h l" data-h="l"></div><div class="h r" data-h="r"></div>
      </div>`;
    }).join('');
    return `<div class="tl-lane ${tr.type}" data-tid="${tr.id}">${clips}</div>`;
  }).join('');
  // Clip drag / trim / track-to-track / select
  $('#tlTrackRows').querySelectorAll('.clip').forEach(el=>{
    el.addEventListener('pointerdown',e=>{
      e.stopPropagation();
      const c=S.clips.find(x=>x.id===el.dataset.cid);if(!c)return;
      const tr=S.tracks.find(t=>t.id===c.track);
      S.selId=c.id;renderFrame();
      $$('.clip').forEach(x=>x.classList.toggle('sel',x.dataset.cid===c.id));
      if(tr&&tr.lock)return;
      const mode=e.target.dataset.h||'move';
      const sx=e.clientX,oStart=c.start,oDur=c.dur,oOff=c.sourceOffset||0;
      let histSaved=false,dropTrack=null;
      el.setPointerCapture(e.pointerId);
      const move=ev=>{
        const dt=(ev.clientX-sx)/pxPerSec;
        if(Math.abs(ev.clientX-sx)<3&&mode!=='move')return;
        if(!histSaved&&(Math.abs(ev.clientX-sx)>=3||mode==='move')){snapHist();histSaved=true}
        if(mode==='move'){
          let ns=Math.max(0,oStart+dt);
          if(S.snap)ns=Math.round(ns*10)/10;
          c.start=ns;
          $$('.tl-lane').forEach(ln=>ln.classList.remove('drop-over'));
          const hitLane=[...$$('.tl-lane')].find(ln=>{const r=ln.getBoundingClientRect();return ev.clientY>=r.top&&ev.clientY<=r.bottom});
          if(hitLane){
            const tid=hitLane.dataset.tid,targetTr=S.tracks.find(t=>t.id===tid);
            const compat=targetTr&&!targetTr.lock&&((c.kind==='audio'&&targetTr.type==='audio')||(c.kind==='sfx'&&targetTr.type==='sfx')||((c.kind!=='audio'&&c.kind!=='sfx')&&targetTr.type==='visual'));
            if(compat&&tid!==c.track){hitLane.classList.add('drop-over');dropTrack=tid}else dropTrack=null;
          }else dropTrack=null;
        }
        else if(mode==='r'){let nd=Math.max(.3,oDur+dt);if(S.snap)nd=Math.max(.3,Math.round(nd*10)/10);c.dur=nd}
        else if(mode==='l'){let d=clamp(dt,-oStart,oDur-.3);if(S.snap)d=clamp(Math.round((oStart+d)*10)/10-oStart,-oStart,oDur-.3);c.start=oStart+d;c.dur=oDur-d;c.sourceOffset=Math.max(0,oOff+d)}
        el.style.left=(c.start*pxPerSec)+'px';el.style.width=Math.max(22,c.dur*pxPerSec)+'px';
        recalcDur();
        renderFrame();
      };
      const up=()=>{
        el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);
        $$('.tl-lane').forEach(ln=>ln.classList.remove('drop-over'));
        if(dropTrack){c.track=dropTrack;renderTimeline()}
        recalcDur();saveProj();
      };
      el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    });
  });
}
function renderAll(){sizeStage();renderTimeline();renderFrame();saveProj()}

/* ====== PLAYBACK LOOP ====== */
function tick(now){
  if(!S.playing)return;
  const prevT=S.t;
  const dt=(now-S.lastTick)/1000*S.speed;S.lastTick=now;
  S.t+=dt;
  let looped=false;
  if(S.t>=S.dur){S.t=0;looped=true}
  S.clips.filter(c=>c.kind==='sfx'&&!c.mute&&isTrackVisible(c.track)&&(c.start>prevT&&c.start<=S.t||(looped&&c.start<=S.t))).forEach(c=>playSfx(c.sfxIdx,c));
  syncAudioNodes(true);
  renderFrame();
  S.raf=requestAnimationFrame(tick);
}
function setPlay(on){
  S.playing=on;
  $('#playBtn').textContent=on?'❚❚':'▶';
  cancelAnimationFrame(S.raf);
  if(on){
    ensureAudioCtx();
    S.lastTick=performance.now();
    S.clips.filter(c=>c.kind==='sfx'&&!c.mute&&isTrackVisible(c.track)&&S.t>=c.start&&S.t<=c.start+.2).forEach(c=>playSfx(c.sfxIdx,c));
    syncAudioNodes(true);
    S.raf=requestAnimationFrame(tick);
  }else{
    syncAudioNodes(false);
  }
}

/* ====== HUB ====== */
function showView(id){
  ['#auth','#hub','#studio'].forEach(v=>$(v).classList.toggle('hidden',v!=='#'+id));
  if(id==='hub')renderHub();
  if(id==='studio'){sizeStage();renderAll()}
}
function renderHub(){
  $('#hubUserBtn').textContent=S.user?S.user.name.split(' ')[0]:'Local';
  $('#refCount').textContent=`${S.refs.length} files`;
  if($('#refList'))$('#refList').innerHTML=S.refs.map((r,i)=>{const nm=typeof r==='string'?r:(r.name||'ref');return `<span class="ref-chip"><span>${esc(nm.slice(0,20))}</span><button data-rdel="${i}" aria-label="Remove reference">×</button></span>`}).join('');
  if($('#refList'))$('#refList').querySelectorAll('[data-rdel]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.rdel);const item=S.refs[i];if(item&&typeof item==='object'&&item.id)IDB.del('ref_'+item.id);S.refs.splice(i,1);ls.set('ja_v1_refs',S.refs);renderHub();toast('Reference removed')});
  $('#skillList').innerHTML=S.skills.map((s,i)=>`<span class="ref-chip" style="padding:2px 4px 2px 8px;${S.activeSkills.includes(i)?'background:rgba(155,92,255,.35);border-color:var(--acc2)':''}"><button data-sk="${i}" style="font-size:11px;padding:2px 4px;opacity:1">${esc(s.slice(0,26))}</button><button data-skdel="${i}" aria-label="Delete skillset">×</button></span>`).join('');
  $('#skillList').querySelectorAll('[data-sk]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.sk);if(S.activeSkills.includes(i))S.activeSkills=S.activeSkills.filter(x=>x!==i);else S.activeSkills.push(i);ls.set('ja_v3_active_skills',S.activeSkills);renderHub();toast(S.activeSkills.includes(i)?'Skillset active for AI':'Skillset deactivated')});
  $('#skillList').querySelectorAll('[data-skdel]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();const i=Number(btn.dataset.skdel);S.skills.splice(i,1);S.activeSkills=S.activeSkills.filter(x=>x!==i).map(x=>x>i?x-1:x);ls.set('ja_v1_skills',S.skills);ls.set('ja_v3_active_skills',S.activeSkills);renderHub();toast('Skillset deleted')});
  $('#projCount').textContent=`${S.projects.length} saved`;
  $('#projGrid').innerHTML=S.projects.map(p=>`
    <div class="proj-card glass" data-open="${esc(p.id)}">
      <div class="proj-thumb">JA · ${Number(p.fps)||30}fps<span class="proj-badge">${esc((p.ratio||'9:16').split(' ')[0])}</span></div>
      <div class="proj-meta">
        <div style="min-width:0"><b>${esc(p.name)}</b><small>${(p.clips||[]).length} clips · ${esc(p.qual||'1080p')}</small></div>
        <div class="proj-actions">
          <button class="pill ico" style="width:24px;min-width:24px;height:24px;min-height:24px;font-size:11px" data-pren="${esc(p.id)}" title="Rename" aria-label="Rename project">✎</button>
          <button class="pill ico" style="width:24px;min-width:24px;height:24px;min-height:24px;font-size:11px" data-pdup="${esc(p.id)}" title="Duplicate" aria-label="Duplicate project">⧉</button>
          <button class="pill ico danger" style="width:24px;min-width:24px;height:24px;min-height:24px;font-size:11px" data-pdel="${esc(p.id)}" title="Delete" aria-label="Delete project">✕</button>
        </div>
      </div>
    </div>`).join('');
  $('#projGrid').querySelectorAll('[data-open]').forEach(el=>el.onclick=e=>{
    if(e.target.closest('[data-pdel],[data-pren],[data-pdup]'))return;
    openProject(el.dataset.open);
  });
  $('#projGrid').querySelectorAll('[data-pren]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();const p=S.projects.find(x=>x.id===b.dataset.pren);if(!p)return;
    openConfirm({title:'Rename Project',msg:'Enter a new name:',okLabel:'Save',input:p.name,onOk:v=>{if(!v.trim())return;p.name=v.trim();ls.set('ja_v1_projects',S.projects);renderHub();toast('Project renamed')}});
  });
  $('#projGrid').querySelectorAll('[data-pdup]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();const p=S.projects.find(x=>x.id===b.dataset.pdup);if(!p)return;
    const cp=JSON.parse(JSON.stringify(p));cp.id=uid();cp.name=p.name+' Copy';
    (cp.clips||[]).forEach(cl=>{const oldId=cl.id;cl.id=uid();if(cl.kind==='image'||cl.kind==='video'||cl.kind==='audio'){IDB.get(oldId).then(rec=>{if(rec&&rec.blob)IDB.put(cl.id,rec.blob,rec.type,rec.name)})}});
    S.projects.unshift(cp);ls.set('ja_v1_projects',S.projects);renderHub();toast('Project duplicated');
  });
  $('#projGrid').querySelectorAll('[data-pdel]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();const p=S.projects.find(x=>x.id===b.dataset.pdel);if(!p)return;
    openConfirm({title:'Delete Project',msg:`Delete "${p.name}" permanently?`,okLabel:'Delete',danger:true,onOk:()=>{
      const remaining=S.projects.filter(x=>x.id!==p.id);
      const keepIds=new Set(remaining.flatMap(pr=>(pr.clips||[]).map(cl=>cl.id)));
      (p.clips||[]).forEach(cl=>{if(!keepIds.has(cl.id))IDB.del(cl.id)});
      if(S.pid===p.id){cleanupProjectMedia();S.pid=null}
      S.projects=remaining;ls.set('ja_v1_projects',S.projects);renderHub();toast('Project & unused media deleted');
    }});
  });
}
async function openProject(id){
  const p=S.projects.find(x=>x.id===id);if(!p)return;
  setPlay(false);
  cleanupProjectMedia();
  S.pid=p.id;S.ratio=p.ratio;S.w=p.w;S.h=p.h;S.fps=p.fps;S.bg=p.bg;S.dur=p.dur;
  S.tracks=JSON.parse(JSON.stringify(p.tracks||defTracks()));
  S.clips=JSON.parse(JSON.stringify(p.clips||[]));
  S.selId=S.clips[0]?.id||null;S.t=0;S.hist=[];S.fut=[];S.stageZoom=1;
  $('#ratioBtn').textContent=S.ratio+' ▾';
  $('#fpsBtn').textContent=S.fps+' fps';
  $('#bgDot').style.background=S.bg;
  showView('studio');
  await hydrateProjectMedia();
}
async function hydrateProjectMedia(){
  for(const c of S.clips){
    if((c.kind==='image'||c.kind==='video'||c.kind==='audio')&&!S.mediaMap[c.id]){
      const rec=await IDB.get(c.id);
      if(rec&&rec.blob){
        const url=trackBlob(c.id,URL.createObjectURL(rec.blob));
        if(c.kind==='image'){const im=new Image();im.onload=renderFrame;im.src=url;S.mediaMap[c.id]=im}
        else if(c.kind==='video'){const vd=document.createElement('video');vd.src=url;vd.playsInline=true;vd.onloadeddata=()=>{renderFrame();extractVideoThumb(c,vd)};S.mediaMap[c.id]=vd}
        else if(c.kind==='audio'){const au=new Audio(url);S.mediaMap[c.id]=au}
      }
    }
  }
  renderFrame();
}

/* ====== EDIT INSPECTOR SHEET ====== */
const EDIT_TABS=[['transform','Transform'],['crop','Crop & Mask'],['fx','FX (100)'],['color','Color (101)'],['text','Text (104)'],['tr','Trans (101)'],['audio','Audio & SFX'],['anim','Graph & KF']];
/* ====== INTERACTIVE KEYFRAME SMOOTHNESS GRAPH EDITOR ====== */
let _kfAnimRaf=0;
function renderGraphEditor(container,c){
  const cv4=getClipCurve(c).slice();
  const wrap=document.createElement('div');
  wrap.className='kf-graph-wrap';
  wrap.innerHTML=`
    <div class="kf-graph-hd">
      <strong style="font-size:12px">∿ Smoothness Curve</strong>
      <span style="font-size:11px;color:var(--acc2)" id="kfEaseName">${esc(c.kfEase||'custom')}</span>
    </div>
    <div class="kf-graph-cv-wrap">
      <canvas id="kfGraphCv" class="kf-graph-cv" width="196" height="156"></canvas>
      <div class="kf-graph-side">
        <div class="kf-bezier-readout" id="kfReadout">cubic-bezier(${cv4.map(n=>n.toFixed(2)).join(', ')})</div>
        <div class="row" style="gap:6px">
          <button id="kfCopyCurveBtn" class="pill" style="flex:1;height:28px;font-size:11px">Copy curve cmd</button>
          <button id="kfPreviewBtn" class="pill acc" style="height:28px;font-size:11px">▶ Test</button>
        </div>
        <div style="font-size:11px;color:var(--mut)">Drag the glowing P1 &amp; P2 dots to sculpt motion speed.</div>
      </div>
    </div>
    <div class="kf-preset-row" id="kfPresetRow">
      ${EASING_PRESETS.map(p=>`<button class="pill ${c.kfEase===p.id?'on':''}" style="height:26px;min-height:26px;font-size:11px;padding:0 9px" data-ease="${p.id}">${esc(p.n)}</button>`).join('')}
    </div>`;
  container.appendChild(wrap);
  const gcv=wrap.querySelector('#kfGraphCv'),gctx=gcv.getContext('2d');
  const padX=22,padY=26,gw=gcv.width-padX*2,gh=gcv.height-padY*2;
  const toX=u=>padX+u*gw,toY=v=>gcv.height-padY-v*gh;
  const fromX=px=>clamp((px-padX)/gw,0,1),fromY=py=>clamp((gcv.height-padY-py)/gh,-0.4,1.6);
  let ballU=-1;
  const paint=()=>{
    const [x1,y1,x2,y2]=cv4;
    gctx.clearRect(0,0,gcv.width,gcv.height);
    // Grid
    gctx.strokeStyle='rgba(196,156,255,.12)';gctx.lineWidth=1;
    for(let i=0;i<=4;i++){
      const gx=padX+(gw*i)/4,gy=padY+(gh*i)/4;
      gctx.beginPath();gctx.moveTo(gx,padY);gctx.lineTo(gx,padY+gh);gctx.stroke();
      gctx.beginPath();gctx.moveTo(padX,gy);gctx.lineTo(padX+gw,gy);gctx.stroke();
    }
    // Linear diagonal
    gctx.setLineDash([4,4]);gctx.strokeStyle='rgba(255,255,255,.2)';
    gctx.beginPath();gctx.moveTo(toX(0),toY(0));gctx.lineTo(toX(1),toY(1));gctx.stroke();gctx.setLineDash([]);
    // Handle stems
    gctx.strokeStyle='rgba(214,188,255,.6)';gctx.lineWidth=1.5;
    gctx.beginPath();gctx.moveTo(toX(0),toY(0));gctx.lineTo(toX(x1),toY(y1));gctx.stroke();
    gctx.beginPath();gctx.moveTo(toX(1),toY(1));gctx.lineTo(toX(x2),toY(y2));gctx.stroke();
    // Smooth curve
    gctx.strokeStyle='#b78bff';gctx.lineWidth=3;
    gctx.shadowColor='rgba(155,92,255,.8)';gctx.shadowBlur=8;
    gctx.beginPath();gctx.moveTo(toX(0),toY(0));
    for(let i=1;i<=48;i++){const u=i/48;gctx.lineTo(toX(u),toY(evalCubicBezier(x1,y1,x2,y2,u)))}
    gctx.stroke();gctx.shadowBlur=0;
    // Endpoints
    [[0,0],[1,1]].forEach(([u,v])=>{gctx.fillStyle='#fff';gctx.beginPath();gctx.arc(toX(u),toY(v),4,0,Math.PI*2);gctx.fill()});
    // Draggable control dots
    [[x1,y1,'#34d399'],[x2,y2,'#fbbf24']].forEach(([u,v,col])=>{
      gctx.fillStyle=col;gctx.strokeStyle='#fff';gctx.lineWidth=1.8;
      gctx.beginPath();gctx.arc(toX(u),toY(v),7,0,Math.PI*2);gctx.fill();gctx.stroke();
    });
    // Preview ball
    if(ballU>=0&&ballU<=1){
      const bv=evalCubicBezier(x1,y1,x2,y2,ballU);
      gctx.fillStyle='#fff';gctx.shadowColor='#d6bcff';gctx.shadowBlur=12;
      gctx.beginPath();gctx.arc(toX(ballU),toY(bv),5.5,0,Math.PI*2);gctx.fill();gctx.shadowBlur=0;
    }
    const ro=wrap.querySelector('#kfReadout');
    if(ro)ro.textContent=`cubic-bezier(${cv4.map(n=>n.toFixed(2)).join(', ')})`;
  };
  paint();
  let dragIdx=-1,histDone=false;
  const pt=e=>{const r=gcv.getBoundingClientRect();return {x:(e.clientX-r.left)*(gcv.width/r.width),y:(e.clientY-r.top)*(gcv.height/r.height)}};
  gcv.addEventListener('pointerdown',e=>{
    const p=pt(e);
    const d1=Math.hypot(p.x-toX(cv4[0]),p.y-toY(cv4[1]));
    const d2=Math.hypot(p.x-toX(cv4[2]),p.y-toY(cv4[3]));
    dragIdx=d1<=d2?0:1;histDone=false;gcv.setPointerCapture(e.pointerId);
  });
  gcv.addEventListener('pointermove',e=>{
    if(dragIdx<0)return;
    if(!histDone){snapHist();histDone=true}
    const p=pt(e);
    const nx=Number(fromX(p.x).toFixed(2)),ny=Number(fromY(p.y).toFixed(2));
    if(dragIdx===0){cv4[0]=nx;cv4[1]=ny}else{cv4[2]=nx;cv4[3]=ny}
    c.kfCurve=cv4.slice();c.kfEase='custom';
    wrap.querySelector('#kfEaseName').textContent='custom';
    wrap.querySelectorAll('[data-ease]').forEach(b=>b.classList.remove('on'));
    paint();renderFrame();
  });
  const endDrag=()=>{if(dragIdx>=0){dragIdx=-1;saveProj()}};
  gcv.addEventListener('pointerup',endDrag);gcv.addEventListener('pointercancel',endDrag);
  wrap.querySelectorAll('[data-ease]').forEach(btn=>btn.onclick=()=>{
    const pr=EASING_PRESETS.find(x=>x.id===btn.dataset.ease);if(!pr)return;
    snapHist();c.kfEase=pr.id;c.kfCurve=pr.c.slice();
    cv4[0]=pr.c[0];cv4[1]=pr.c[1];cv4[2]=pr.c[2];cv4[3]=pr.c[3];
    wrap.querySelector('#kfEaseName').textContent=pr.n;
    wrap.querySelectorAll('[data-ease]').forEach(b=>b.classList.toggle('on',b===btn));
    paint();renderFrame();saveProj();toast('Curve → '+pr.n);
  });
  wrap.querySelector('#kfCopyCurveBtn').onclick=()=>copyText(`curve ${cv4.map(n=>n.toFixed(2)).join(' ')}`);
  wrap.querySelector('#kfPreviewBtn').onclick=()=>{
    cancelAnimationFrame(_kfAnimRaf);
    const t0=performance.now();
    const step=now=>{
      const u=clamp((now-t0)/850,0,1);ballU=u;paint();
      if(Array.isArray(c.kfs)&&c.kfs.length>=2){
        const srt=[...c.kfs].sort((a,b)=>a.t-b.t);
        S.t=clamp(c.start+srt[0].t+(srt[srt.length-1].t-srt[0].t)*u,0,S.dur);
        renderFrame();
      }
      if(u<1)_kfAnimRaf=requestAnimationFrame(step);
      else{ballU=-1;paint()}
    };
    _kfAnimRaf=requestAnimationFrame(step);
  };
}
function openEditSheet(tab){
  if(tab)S.editTab=tab;
  const c=curClip();
  $('#editLayerBadge').textContent=c?`${c.track} · ${c.kind}`:'—';
  $('#editTitle').textContent=c?c.name:'Select a Clip';
  $('#prevClipBtn').onclick=()=>{if(!S.clips.length)return;const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i-1+S.clips.length)%S.clips.length].id;renderAll();openEditSheet(S.editTab)};
  $('#nextClipBtn').onclick=()=>{if(!S.clips.length)return;const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i+1)%S.clips.length].id;renderAll();openEditSheet(S.editTab)};
  $('#editTabs').innerHTML=EDIT_TABS.map(([id,l])=>`<button class="pill ${S.editTab===id?'on':''}" data-et="${id}">${l}</button>`).join('');
  $('#editTabs').querySelectorAll('[data-et]').forEach(b=>b.onclick=()=>openEditSheet(b.dataset.et));
  const b=$('#editBody');b.innerHTML='';
  if(!c){b.innerHTML='<div style="font-size:12px;color:var(--mut);text-align:center;padding:20px">Tap a clip on the timeline first.</div>';$('#editSheet').classList.remove('hidden');return}
  if(isClipLocked(c)){b.innerHTML='<div style="font-size:12px;color:var(--warn);text-align:center;padding:20px">🔒 This track is locked. Unlock it on the timeline to edit.</div>';$('#editSheet').classList.remove('hidden');return}

  if(S.editTab==='transform'){
    gearSlider(b,{label:'Start Time',min:0,max:Math.max(30,S.dur+10),step:.1,value:c.start,unit:'s',onChange:v=>{c.start=v;recalcDur();renderTimeline();renderFrame()}});
    gearSlider(b,{label:'Duration',min:.3,max:Math.max(30,c.dur+15),step:.1,value:c.dur,unit:'s',onChange:v=>{c.dur=v;recalcDur();renderTimeline();renderFrame()}});
    gearSlider(b,{label:'Position X',min:-480,max:480,step:1,value:c.x,unit:'px',onChange:v=>{c.x=v;renderFrame()}});
    gearSlider(b,{label:'Position Y',min:-480,max:480,step:1,value:c.y,unit:'px',onChange:v=>{c.y=v;renderFrame()}});
    gearSlider(b,{label:'Scale',min:10,max:300,step:1,value:c.scale,unit:'%',onChange:v=>{c.scale=v;renderFrame()}});
    gearSlider(b,{label:'Rotate',min:-180,max:180,step:1,value:c.rot,unit:'°',onChange:v=>{c.rot=v;renderFrame()}});
    gearSlider(b,{label:'3D Tilt X-Axis',min:-75,max:75,step:1,value:c.tiltX,unit:'°',onChange:v=>{c.tiltX=v;renderFrame()}});
    gearSlider(b,{label:'3D Tilt Y-Axis',min:-75,max:75,step:1,value:c.tiltY,unit:'°',onChange:v=>{c.tiltY=v;renderFrame()}});
    gearSlider(b,{label:'Opacity',min:0,max:100,step:1,value:c.opacity,unit:'%',onChange:v=>{c.opacity=v;renderFrame()}});
    const r=document.createElement('div');r.className='row';r.style.marginTop='10px';
    r.innerHTML=`<button class="pill ${c.flipH?'on':''}" id="edFh">Flip H</button><button class="pill ${c.flipV?'on':''}" id="edFv">Flip V</button><button class="pill" id="edBl">Blend: ${c.blend} ▾</button>`;
    b.appendChild(r);
    $('#edFh').onclick=()=>{snapHist();c.flipH=!c.flipH;renderFrame();openEditSheet('transform')};
    $('#edFv').onclick=()=>{snapHist();c.flipV=!c.flipV;renderFrame();openEditSheet('transform')};
    $('#edBl').onclick=()=>openPicker('Blend Mode',BLENDS,c.blend,v=>{c.blend=v;renderFrame();openEditSheet('transform')});
  }
  else if(S.editTab==='crop'){
    gearSlider(b,{label:'Crop Top',min:0,max:45,step:1,value:c.cropT,unit:'%',onChange:v=>{c.cropT=v;renderFrame()}});
    gearSlider(b,{label:'Crop Bottom',min:0,max:45,step:1,value:c.cropB,unit:'%',onChange:v=>{c.cropB=v;renderFrame()}});
    gearSlider(b,{label:'Crop Left',min:0,max:45,step:1,value:c.cropL,unit:'%',onChange:v=>{c.cropL=v;renderFrame()}});
    gearSlider(b,{label:'Crop Right',min:0,max:45,step:1,value:c.cropR,unit:'%',onChange:v=>{c.cropR=v;renderFrame()}});
    gearSlider(b,{label:'Corner Radius',min:0,max:120,step:1,value:c.radius,unit:'px',onChange:v=>{c.radius=v;renderFrame()}});
    gearSlider(b,{label:'Mask Feather',min:0,max:40,step:1,value:c.feather||0,unit:'px',onChange:v=>{c.feather=v;renderFrame()}});
    const sLbl=document.createElement('div');sLbl.className='lbl';sLbl.style.marginTop='10px';sLbl.textContent='Shapes (16)';b.appendChild(sLbl);
    const sg=document.createElement('div');sg.className='lib-grid';
    sg.innerHTML=SHAPES.map(s=>`<button class="lib-card ${c.shape===s?'on':''}" data-sh="${s}">${s}</button>`).join('');b.appendChild(sg);
    sg.querySelectorAll('[data-sh]').forEach(el=>el.onclick=()=>{
      if(c.kind==='shape'){snapHist();c.shape=el.dataset.sh;renderFrame();saveProj();toast('Shape → '+c.shape);openEditSheet('crop')}
      else{snapHist();const nc=mkClip({track:'L1',kind:'shape',name:el.dataset.sh,shape:el.dataset.sh,start:S.t,dur:4,fill:'rgba(155,92,255,.35)',stroke:'#d6bcff',strokeW:2});S.clips.push(nc);S.selId=nc.id;renderAll();toast('Added shape on L1');openEditSheet('crop')}
    });
    const mLbl=document.createElement('div');mLbl.className='lbl';mLbl.style.marginTop='12px';mLbl.textContent='Shape Masks (10)';b.appendChild(mLbl);
    const mg=document.createElement('div');mg.className='lib-grid';
    mg.innerHTML=MASKS.map(m=>`<button class="lib-card ${c.mask===m?'on':''}" data-mk="${m}">${m}</button>`).join('');b.appendChild(mg);
    mg.querySelectorAll('[data-mk]').forEach(el=>el.onclick=()=>{snapHist();c.mask=el.dataset.mk;renderFrame();saveProj();openEditSheet('crop')});
  }
  else if(S.editTab==='fx'){
    b.innerHTML=`<input id="fxS" class="inp" placeholder="Search ${FX_LIB.length} effects..."><div id="fxG" class="lib-grid"></div>`;
    const draw=q=>{$('#fxG').innerHTML=FX_LIB.filter(x=>x.n.toLowerCase().includes(q)).map(x=>`<button class="lib-card ${c.fx===x.n?'on':''}" data-fx="${x.n}">${x.n}</button>`).join('');
      $('#fxG').querySelectorAll('[data-fx]').forEach(el=>el.onclick=()=>{snapHist();c.fx=el.dataset.fx;$('#fxG').querySelectorAll('.lib-card').forEach(k=>k.classList.toggle('on',k===el));renderFrame();saveProj();toast(c.fx)})};
    draw('');$('#fxS').oninput=e=>draw(e.target.value.toLowerCase());
  }
  else if(S.editTab==='color'){
    gearSlider(b,{label:'Brightness',min:20,max:200,step:1,value:c.bright,unit:'%',onChange:v=>{c.bright=v;renderFrame()}});
    gearSlider(b,{label:'Contrast',min:20,max:200,step:1,value:c.contrast,unit:'%',onChange:v=>{c.contrast=v;renderFrame()}});
    gearSlider(b,{label:'Saturation',min:0,max:250,step:1,value:c.sat,unit:'%',onChange:v=>{c.sat=v;renderFrame()}});
    gearSlider(b,{label:'Hue',min:-180,max:180,step:1,value:c.hue,unit:'°',onChange:v=>{c.hue=v;renderFrame()}});
    gearSlider(b,{label:'Blur',min:0,max:20,step:.5,value:c.blur,unit:'px',onChange:v=>{c.blur=v;renderFrame()}});
    gearSlider(b,{label:'Vignette',min:0,max:100,step:1,value:c.vignette||0,unit:'%',onChange:v=>{c.vignette=v;renderFrame()}});
    const top=document.createElement('div');top.className='row';top.style.margin='8px 0';
    top.innerHTML=`<button class="pill" id="edColBtn">Text/Shape Color</button><button class="pill" id="edFillBtn">Fill Color</button><button class="pill danger" id="edColRst">Reset</button><input id="lutS" class="inp" style="flex:1;min-width:130px" placeholder="Search ${LUTS.length} LUTs...">`;
    b.appendChild(top);
    $('#edColBtn').onclick=()=>openColor(c.color,v=>{snapHist();c.color=v;renderFrame();saveProj()});
    $('#edFillBtn').onclick=()=>openColor(c.fill,v=>{snapHist();c.fill=v;renderFrame();saveProj()});
    $('#edColRst').onclick=()=>{snapHist();Object.assign(c,{lut:'None',bright:100,contrast:100,sat:100,hue:0,blur:0,vignette:0});renderFrame();saveProj();openEditSheet('color');toast('Color reset')};
    const lg=document.createElement('div');lg.className='lib-grid';b.appendChild(lg);
    const draw=q=>{lg.innerHTML=LUTS.filter(x=>x.n.toLowerCase().includes(q)).map(x=>`<button class="lib-card ${c.lut===x.n?'on':''}" data-lut="${x.n}">${x.n}</button>`).join('');
      lg.querySelectorAll('[data-lut]').forEach(el=>el.onclick=()=>{snapHist();c.lut=el.dataset.lut;lg.querySelectorAll('.lib-card').forEach(k=>k.classList.toggle('on',k===el));renderFrame();saveProj();toast(c.lut)})};
    draw('');$('#lutS').oninput=e=>draw(e.target.value.toLowerCase());
  }
  else if(S.editTab==='text'){
    b.innerHTML=`<label class="lbl">Text</label><textarea id="edTxt" class="inp" style="min-height:60px;margin-bottom:10px">${esc(c.text||'')}</textarea>`;
    $('#edTxt').oninput=e=>{c.text=e.target.value;c.name=(e.target.value||'Text').split('\n')[0].slice(0,18);renderAll()};
    gearSlider(b,{label:'Font Size',min:12,max:160,step:1,value:c.size,unit:'px',onChange:v=>{c.size=v;renderFrame()}});
    gearSlider(b,{label:'Line Height',min:.8,max:2.2,step:.05,value:c.lineH,unit:'',onChange:v=>{c.lineH=v;renderFrame()}});
    gearSlider(b,{label:'Glow',min:0,max:60,step:1,value:c.glow,unit:'px',onChange:v=>{c.glow=v;renderFrame()}});
    gearSlider(b,{label:'Stroke',min:0,max:12,step:.5,value:c.strokeW,unit:'px',onChange:v=>{c.strokeW=v;renderFrame()}});
    gearSlider(b,{label:'Letter Spacing',min:-4,max:24,step:1,value:c.trackSp||0,unit:'px',onChange:v=>{c.trackSp=v;renderFrame()}});
    gearSlider(b,{label:'Shadow',min:0,max:50,step:1,value:c.shadow||0,unit:'px',onChange:v=>{c.shadow=v;renderFrame()}});
    const r=document.createElement('div');r.className='row';r.style.margin='8px 0';
    r.innerHTML=`<button class="pill" id="edWt">W:${c.weight} ▾</button><button class="pill" id="edAl">${c.align} ▾</button><button class="pill ${c.bgPill?'on':''}" id="edPill">BG Pill</button><input id="fntS" class="inp" style="flex:1;min-width:130px" placeholder="Search ${FONTS.length} fonts...">`;
    b.appendChild(r);
    $('#edWt').onclick=()=>openPicker('Font Weight',[300,400,500,600,700,800,900],c.weight,v=>{c.weight=v;renderFrame();openEditSheet('text')});
    $('#edAl').onclick=()=>openPicker('Alignment',['left','center','right'],c.align,v=>{c.align=v;renderFrame();openEditSheet('text')});
    $('#edPill').onclick=()=>{snapHist();c.bgPill=!c.bgPill;renderFrame();saveProj();openEditSheet('text')};
    const fg=document.createElement('div');fg.className='lib-grid';b.appendChild(fg);
    const draw=q=>{fg.innerHTML=FONTS.filter(x=>x.toLowerCase().includes(q)).map(x=>`<button class="lib-card ${c.font===x?'on':''}" data-ft="${x}">${x}</button>`).join('');
      fg.querySelectorAll('[data-ft]').forEach(el=>el.onclick=()=>{snapHist();c.font=el.dataset.ft;fg.querySelectorAll('.lib-card').forEach(k=>k.classList.toggle('on',k===el));renderFrame();saveProj();toast(c.font)})};
    draw('');$('#fntS').oninput=e=>draw(e.target.value.toLowerCase());
  }
  else if(S.editTab==='tr'){
    gearSlider(b,{label:'Transition Duration',min:.1,max:2.5,step:.1,value:c.trDur,unit:'s',onChange:v=>{c.trDur=v}});
    b.insertAdjacentHTML('beforeend',`<div class="row" style="margin-bottom:8px"><button id="trModeIn" class="pill on">In: ${c.trIn}</button><button id="trModeOut" class="pill">Out: ${c.trOut}</button></div><input id="trS" class="inp" placeholder="Search ${TRANSITIONS.length} transitions..."><div id="trG" class="lib-grid"></div>`);
    let trMode='in';
    const setM=m=>{trMode=m;$('#trModeIn').classList.toggle('on',m==='in');$('#trModeOut').classList.toggle('on',m==='out');draw($('#trS').value.toLowerCase())};
    $('#trModeIn').onclick=()=>setM('in');$('#trModeOut').onclick=()=>setM('out');
    const draw=q=>{$('#trG').innerHTML=TRANSITIONS.filter(x=>x.n.toLowerCase().includes(q)).map(x=>`<button class="lib-card ${(trMode==='in'?c.trIn:c.trOut)===x.n?'on':''}" data-tr="${x.n}">${x.n}</button>`).join('');
      $('#trG').querySelectorAll('[data-tr]').forEach(el=>el.onclick=()=>{snapHist();if(trMode==='in'){c.trIn=el.dataset.tr;$('#trModeIn').textContent='In: '+c.trIn;S.t=c.start}else{c.trOut=el.dataset.tr;$('#trModeOut').textContent='Out: '+c.trOut;S.t=Math.max(c.start,c.start+c.dur-.4)}$('#trG').querySelectorAll('.lib-card').forEach(k=>k.classList.toggle('on',k===el));renderFrame();saveProj();toast(el.dataset.tr)})};
    draw('');$('#trS').oninput=e=>draw(e.target.value.toLowerCase());
  }
  else if(S.editTab==='audio'){
    const mRow=document.createElement('div');mRow.className='row';mRow.style.marginBottom='8px';
    mRow.innerHTML=`<button id="edMuteBtn" class="pill ${c.mute?'danger on':''}">${c.mute?'🔇 Muted':'🔊 Mute Clip'}</button>`;
    b.appendChild(mRow);
    $('#edMuteBtn').onclick=()=>{snapHist();c.mute=!c.mute;syncAudioNodes(S.playing);openEditSheet('audio');toast(c.mute?'Clip muted':'Clip unmuted')};
    gearSlider(b,{label:'Volume',min:0,max:200,step:1,value:c.vol,unit:'%',onChange:v=>{c.vol=v}});
    gearSlider(b,{label:'Fade In',min:0,max:3,step:.1,value:c.fadeIn,unit:'s',onChange:v=>{c.fadeIn=v}});
    gearSlider(b,{label:'Fade Out',min:0,max:3,step:.1,value:c.fadeOut,unit:'s',onChange:v=>{c.fadeOut=v}});
    gearSlider(b,{label:'Pan',min:-100,max:100,step:1,value:c.pan||0,unit:'',onChange:v=>{c.pan=v}});
    gearSlider(b,{label:'EQ Low',min:-12,max:12,step:1,value:c.eqLow||0,unit:'dB',onChange:v=>{c.eqLow=v}});
    gearSlider(b,{label:'EQ Mid',min:-12,max:12,step:1,value:c.eqMid||0,unit:'dB',onChange:v=>{c.eqMid=v}});
    gearSlider(b,{label:'EQ High',min:-12,max:12,step:1,value:c.eqHigh||0,unit:'dB',onChange:v=>{c.eqHigh=v}});
    const aLbl=document.createElement('div');aLbl.className='lbl';aLbl.style.marginTop='8px';aLbl.textContent=`Audio Presets (${AUDIO_PRESETS.length})`;b.appendChild(aLbl);
    const apS=document.createElement('input');apS.className='inp';apS.placeholder=`Search ${AUDIO_PRESETS.length} audio presets...`;b.appendChild(apS);
    const ap=document.createElement('div');ap.className='lib-grid';ap.style.maxHeight='140px';ap.style.overflowY='auto';b.appendChild(ap);
    const drawAp=q=>{ap.innerHTML=AUDIO_PRESETS.filter(x=>x.n.toLowerCase().includes(q)).map(x=>`<button class="lib-card ${c.audioPreset===x.n?'on':''}" data-ap="${x.n}">${x.n}</button>`).join('');
      ap.querySelectorAll('[data-ap]').forEach(el=>el.onclick=()=>{const p=AUDIO_PRESETS.find(z=>z.n===el.dataset.ap);if(!p)return;snapHist();c.audioPreset=p.n;c.eqLow=clamp(p.low,-12,12);c.eqMid=clamp(p.mid,-12,12);c.eqHigh=clamp(p.high,-12,12);c.vol=clamp(p.gain??100,0,200);toast(c.audioPreset);openEditSheet('audio')})};
    drawAp('');apS.oninput=e=>drawAp(e.target.value.toLowerCase());
    const sLbl=document.createElement('div');sLbl.className='lbl';sLbl.style.marginTop='12px';sLbl.textContent=`SFX Library (${SFX_LIB.length}) — tap to preview & add`;b.appendChild(sLbl);
    const sg=document.createElement('div');sg.className='lib-grid';
    sg.innerHTML=SFX_LIB.map((x,i)=>`<button class="lib-card" data-sfx="${i}">${x.n}<small>▶ Add</small></button>`).join('');
    b.appendChild(sg);
    sg.querySelectorAll('[data-sfx]').forEach(el=>el.onclick=()=>{
      const idx=Number(el.dataset.sfx);playSfx(idx);snapHist();
      S.clips.push(mkClip({track:'SFX',kind:'sfx',name:SFX_LIB[idx].n,start:S.t,dur:Math.max(.5,SFX_LIB[idx].dur*2),sfxIdx:idx}));
      renderAll();toast(`Added ${SFX_LIB[idx].n}`);
    });
  }
  else if(S.editTab==='anim'){
    renderGraphEditor(b,c);
    const kr=document.createElement('div');kr.className='row';kr.style.marginBottom='8px';
    kr.innerHTML=`<button id="kfAddBtn" class="pill pri">◆ Add Keyframe (${(c.kfs||[]).length})</button><button id="kfClrBtn" class="pill danger">Clear KFs</button><button id="kfCopyCmdBtn" class="pill">Copy Cmd</button>`;
    b.appendChild(kr);
    $('#kfCopyCmdBtn').onclick=()=>{const cv4=getClipCurve(c).map(n=>Number(n).toFixed(2)).join(' ');copyText(`keyframe; curve ${cv4}`)};
    if(Array.isArray(c.kfs)&&c.kfs.length){
      const kl=document.createElement('div');kl.className='row';kl.style.marginBottom='10px';
      const sorted=[...c.kfs].map((kf,idx)=>({kf,idx})).sort((a,b)=>a.kf.t-b.kf.t);
      kl.innerHTML=sorted.map(({kf,idx})=>`<span class="kf-chip" data-kfseek="${idx}"><span>◆ ${kf.t.toFixed(1)}s</span><button data-kfdel="${idx}" aria-label="Delete keyframe">×</button></span>`).join('');
      b.appendChild(kl);
      kl.querySelectorAll('[data-kfseek]').forEach(el=>el.onclick=e=>{if(e.target.closest('[data-kfdel]'))return;const kf=c.kfs[Number(el.dataset.kfseek)];if(kf){S.t=clamp(c.start+kf.t,0,S.dur);renderFrame()}});
      kl.querySelectorAll('[data-kfdel]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();snapHist();c.kfs.splice(Number(btn.dataset.kfdel),1);renderFrame();openEditSheet('anim');toast('Keyframe removed')});
    }
    $('#kfAddBtn').onclick=()=>{snapHist();c.kfs=c.kfs||[];c.kfs.push({t:clamp(S.t-c.start,0,c.dur),x:c.x,y:c.y,scale:c.scale,rot:c.rot});toast('Keyframe added');openEditSheet('anim')};
    $('#kfClrBtn').onclick=()=>{snapHist();c.kfs=[];toast('Keyframes cleared');openEditSheet('anim')};
    gearSlider(b,{label:'Duration',min:.1,max:3,step:.1,value:c.animDur,unit:'s',onChange:v=>{c.animDur=v;S.t=c.start;renderFrame()}});
    const ag=document.createElement('div');ag.className='lib-grid';
    ag.innerHTML=ANIMS.map(a=>`<button class="lib-card ${c.anim===a?'on':''}" data-an="${a}">${a}</button>`).join('');
    b.appendChild(ag);
    ag.querySelectorAll('[data-an]').forEach(el=>el.onclick=()=>{c.anim=el.dataset.an;S.t=c.start+.15;renderFrame();toast(c.anim);openEditSheet('anim')});
  }
  $('#editSheet').classList.remove('hidden');
}

/* ====== COMMAND ENGINE (QUOTE-AWARE, FULL UNDO/REDO, SAFE CLAMPING) ====== */
function splitCommands(raw){
  const out=[];let cur='',q=null;
  for(let i=0;i<(raw||'').length;i++){
    const ch=raw[i];
    if((ch==='"'||ch==="'")&&raw[i-1]!=='\\'){q=q===ch?null:(!q?ch:q);cur+=ch}
    else if(!q&&(ch==='\n'||ch==='\r'||ch===';')){if(cur.trim())out.push(cur.trim());cur=''}
    else cur+=ch;
  }
  if(cur.trim())out.push(cur.trim());
  return out;
}
function runCommands(raw){
  const lines=splitCommands(raw);
  const logs=[];
  if(!lines.length)return ['✗ No commands given'];
  const preSnap=snapStateObj();
  let mutated=false;
  lines.forEach(line=>{
    const l=line.toLowerCase();
    const num=(re)=>{const m=line.match(re);return m?parseFloat(m[1]):null};
    const quoted=()=>{const m=line.match(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'/);return m?(m[1]??m[2]).replace(/\\(["'])/g,'$1'):null};
    let c=curClip();
    if(l.startsWith('add text')){
      const txt=quoted()||line.replace(/^add text\s*/i,'')||'New Text';
      const nc=mkClip({track:'L3',kind:'text',name:txt.slice(0,16),text:txt,start:S.t,dur:4});
      S.clips.push(nc);S.selId=nc.id;logs.push(`✓ Added text "${txt}"`);
    }else if(l.startsWith('add shape')){
      const sh=[...SHAPES].sort((a,b)=>b.length-a.length).find(s=>l.includes(s))||'roundrect';
      const nc=mkClip({track:'L1',kind:'shape',name:sh,shape:sh,start:S.t,dur:4});
      S.clips.push(nc);S.selId=nc.id;logs.push(`✓ Added shape ${sh}`);
    }else if(l.startsWith('add sfx')){
      const sfxQ=l.replace(/^add sfx\s*/,'').trim();let idx=SFX_LIB.findIndex(x=>x.n.toLowerCase()===sfxQ||x.n.toLowerCase().includes(sfxQ));if(idx===-1)idx=SFX_LIB.findIndex(x=>sfxQ.includes(x.n.toLowerCase().split(' ')[0]));
      if(idx===-1){logs.push(`✗ Unknown SFX: ${line}`);return}
      const nc=mkClip({track:'SFX',kind:'sfx',name:SFX_LIB[idx].n,start:S.t,dur:1,sfxIdx:idx});
      S.clips.push(nc);playSfx(idx);logs.push(`✓ Added SFX ${SFX_LIB[idx].n}`);mutated=true;
    }else if(l.startsWith('ratio')){
      const r=RATIOS.find(x=>l.includes(x[0].split(' ')[0].toLowerCase()));
      if(r){S.ratio=r[0];S.w=r[1];S.h=r[2];$('#ratioBtn').textContent=S.ratio+' ▾';logs.push(`✓ Ratio → ${r[0]}`)}
      else logs.push(`✗ Unknown ratio: ${line}`);
    }else if(l.startsWith('bg ')){
      S.bg=line.slice(3).trim();$('#bgDot').style.background=S.bg;logs.push(`✓ Background → ${S.bg}`);
    }else if(l.startsWith('fps')){
      const f=num(/(\d+)/);if(f&&FPS_LIST.includes(f)){S.fps=f;$('#fpsBtn').textContent=f+' fps';logs.push(`✓ FPS → ${f}`)}
      else logs.push(`✗ FPS must be one of ${FPS_LIST.join(', ')}`);
    }else if(l.startsWith('speed')){
      const sp=num(/([\d.]+)/);if(sp){S.speed=clamp(sp,.25,4);$('#speedBtn').textContent=S.speed+'x';logs.push(`✓ Speed → ${S.speed}x`)}
    }else if(l==='split'){
      doSplit();logs.push('✓ Split at playhead');
    }else if(l==='delete left'){
      doCutLeft();logs.push('✓ Deleted left');
    }else if(l==='delete right'){
      doCutRight();logs.push('✓ Deleted right');
    }else if(l==='delete'){
      if(c&&!isClipLocked(c)){pauseClipMedia(c.id);S.clips=S.clips.filter(x=>x.id!==c.id);S.selId=S.clips[0]?.id||null;recalcDur();logs.push(`✓ Deleted ${c.name}`)}
      else if(c)logs.push('✗ Track is locked');
    }else if(l==='duplicate'){
      if(c&&!isClipLocked(c)){const nc={...JSON.parse(JSON.stringify(c)),id:uid(),start:c.start+.4};S.clips.push(nc);if(c.kind==='image'||c.kind==='video'||c.kind==='audio')cloneClipMedia(c.id,nc.id,c.kind);S.selId=nc.id;recalcDur();logs.push('✓ Duplicated')}
      else if(c)logs.push('✗ Track is locked');
    }else if(l==='clear all'){
      S.clips.forEach(cl=>pauseClipMedia(cl.id));S.clips=[];S.selId=null;recalcDur();logs.push('✓ Cleared timeline');
    }else if(l.startsWith('seek')){
      const t=num(/([\d.]+)/);if(t!==null){S.t=clamp(t,0,S.dur);logs.push(`✓ Seek → ${S.t}s`)}
    }else if(l==='play'){setPlay(true);logs.push('✓ Playing')}
    else if(l==='pause'){setPlay(false);logs.push('✓ Paused')}
    else if(l==='undo'){if(S.hist.length){S.fut.push(snapStateObj());applySnap(S.hist.pop());logs.push('✓ Undone')}else logs.push('✗ Nothing to undo')}
    else if(l==='redo'){if(S.fut.length){S.hist.push(snapStateObj());applySnap(S.fut.pop());logs.push('✓ Redone')}else logs.push('✗ Nothing to redo')}
    else if(l==='export png'){exportPng();logs.push('✓ Exported PNG')}
    else if(l==='export json'){exportJson();logs.push('✓ Exported JSON')}
    else if(l==='hub'){setPlay(false);saveProj();showView('hub');logs.push('✓ Opened Projects Hub')}
    else if(l==='auth'){openAuthModal();logs.push('✓ Opened Google Login & Agent Auth')}
    else if(l==='logout'){S.user=null;ls.set('ja_v1_user',null);showView('auth');logs.push('✓ Signed out')}
    else if(l.startsWith('profile ')){const nm=quoted()||line.slice(8).trim();if(nm){S.user={...(S.user||{email:'Local Browser Storage',authType:'local'}),name:nm};ls.set('ja_v1_user',S.user);if(!$('#hub').classList.contains('hidden'))renderHub();logs.push(`✓ Profile → ${nm}`)}}
    else if(l.startsWith('new project')){const nm=quoted()||line.slice(11).trim()||('Project '+(S.projects.length+1));const np=seedProject(nm,S.ratio,S.fps,'1080p HD');S.projects.unshift(np);ls.set('ja_v1_projects',S.projects);openProject(np.id);logs.push(`✓ Created project "${nm}"`)}
    else if(l.startsWith('open project')){const q=(quoted()||line.slice(12).trim()).toLowerCase();const fp=S.projects.find(p=>p.name.toLowerCase().includes(q));if(fp){openProject(fp.id);logs.push(`✓ Opened "${fp.name}"`)}else logs.push(`✗ Project not found: ${q}`)}
    else if(l.startsWith('rename project')){const nm=quoted()||line.slice(14).trim();const cp=S.projects.find(p=>p.id===S.pid);if(cp&&nm){cp.name=nm;ls.set('ja_v1_projects',S.projects);logs.push(`✓ Project renamed → ${nm}`)}else logs.push('✗ No active project')}
    else if(l==='duplicate project'){const cp=S.projects.find(p=>p.id===S.pid);if(cp){const dp=JSON.parse(JSON.stringify(cp));dp.id=uid();dp.name=cp.name+' Copy';S.projects.unshift(dp);ls.set('ja_v1_projects',S.projects);logs.push(`✓ Duplicated "${cp.name}"`)}else logs.push('✗ No active project')}
    else if(l==='delete project'){const cp=S.projects.find(p=>p.id===S.pid);if(cp){S.projects=S.projects.filter(p=>p.id!==cp.id);ls.set('ja_v1_projects',S.projects);cleanupProjectMedia();S.pid=null;showView('hub');logs.push(`✓ Deleted project "${cp.name}"`)}else logs.push('✗ No active project')}
    else if(l==='save frame'){exportPng();logs.push('✓ Saved frame PNG')}
    else if(l==='export srt'){exportSrtCaptions();logs.push('✓ Exported SRT captions')}
    else if(l==='export mp4'||l==='export webm'){const curP=S.projects.find(x=>x.id===S.pid);exportWebm(curP?.qual||'1080p HD');logs.push('✓ Exporting Video')}
    else if(l==='fit'){S.zoom=100;$('#zoomPct').textContent='100%';syncZoomSlider(100);logs.push('✓ Timeline zoom → 100%')}
    else if(l==='canvas lock'){S.locked=true;$('#lockCanvasBtn').textContent='🔒';logs.push('✓ Canvas locked')}
    else if(l==='canvas unlock'){S.locked=false;$('#lockCanvasBtn').textContent='🔓';logs.push('✓ Canvas unlocked')}
    else if(l==='next clip'){if(S.clips.length){const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i+1)%S.clips.length].id;logs.push('✓ Selected next clip')}}
    else if(l==='prev clip'){if(S.clips.length){const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i-1+S.clips.length)%S.clips.length].id;logs.push('✓ Selected previous clip')}}
    else if(l.startsWith('select layer ')){const tid=line.slice(13).trim().toLowerCase();const fc=S.clips.find(x=>x.track.toLowerCase()===tid);if(fc){S.selId=fc.id;logs.push(`✓ Selected ${fc.name} on ${fc.track}`)}else logs.push(`✗ No clip on track ${tid}`)}
    else if(l.startsWith('select ')){const q=(quoted()||line.slice(7).trim()).toLowerCase();const fc=S.clips.find(x=>(x.name||'').toLowerCase().includes(q)||(x.text||'').toLowerCase().includes(q));if(fc){S.selId=fc.id;logs.push(`✓ Selected "${fc.name}"`)}else logs.push(`✗ Clip not found: ${q}`)}
    else if(l.startsWith('track hide ')||l.startsWith('track show ')||l.startsWith('track lock ')||l.startsWith('track unlock ')||l.startsWith('delete track ')){
      const parts=line.trim().split(/\s+/),tid=(parts[parts.length-1]||'').toLowerCase();
      const tr=S.tracks.find(x=>x.id.toLowerCase()===tid||x.name.toLowerCase()===tid);
      if(!tr)logs.push(`✗ Track not found: ${tid}`);
      else if(l.startsWith('track hide ')){tr.vis=false;logs.push(`✓ Hidden ${tr.name}`)}
      else if(l.startsWith('track show ')){tr.vis=true;logs.push(`✓ Shown ${tr.name}`)}
      else if(l.startsWith('track lock ')){tr.lock=true;logs.push(`✓ Locked ${tr.name}`)}
      else if(l.startsWith('track unlock ')){tr.lock=false;logs.push(`✓ Unlocked ${tr.name}`)}
      else if(l.startsWith('delete track ')){S.tracks=S.tracks.filter(x=>x.id!==tr.id);S.clips=S.clips.filter(x=>x.track!==tr.id);logs.push(`✓ Deleted track ${tr.name}`)}
    }
    else if(l.startsWith('captions ')){
      const txt=quoted()||line.slice(9).trim();
      const segs=txt.split(/\||\n/).map(s=>s.trim()).filter(Boolean);
      if(segs.length){let t=S.t;segs.forEach((ln,i)=>{const d=Math.max(1.4,Math.min(4,ln.length*0.09));S.clips.push(mkClip({track:'L3',kind:'text',name:'Cap '+(i+1),text:ln,start:t,dur:d,y:240,size:30,bgPill:true,fill:'rgba(10,5,20,.78)',isCaption:true}));t+=d});S.dur=Math.max(S.dur,t);logs.push(`✓ Added ${segs.length} caption clip(s)`)}
    }
    else if(l==='graph open'){openEditSheet('anim');logs.push('✓ Opened smoothness graph')}
    else if(l==='graph close'){$('#editSheet').classList.add('hidden');logs.push('✓ Closed inspector')}
    else if(l.startsWith('edit ')){const tb=l.slice(5).trim();const match=EDIT_TABS.find(t=>t[0]===tb||t[1].toLowerCase().includes(tb));openEditSheet(match?match[0]:'transform');logs.push(`✓ Opened Edit → ${match?match[1]:'Transform'}`)}
    else if(l.startsWith('ai ')){const tb=l.slice(3).trim();const map={free:'free',dict:'dict',commands:'dict',list:'dict',tools:'tools',agents:'agents'};openAiSheet(map[tb]||'free');logs.push(`✓ Opened Jadoon AI → ${map[tb]||'free'}`)}
    else if(l.startsWith('agent tier ')){const tg=l.slice(11).trim();S.provGroup=(tg==='free-limit'||tg==='limited'||tg==='limit')?'free-limit':tg==='free'?'free':tg==='paid'?'paid':'all';openAiSheet('agents');logs.push(`✓ Agent filter → ${S.provGroup}`)}
    else if(l.startsWith('agent select ')){const q=l.slice(13).trim();const pr=PROVIDERS.find(x=>x.id.toLowerCase()===q||x.name.toLowerCase().includes(q));if(pr){S.prov=pr.id;ls.set('ja_v3_prov',pr.id);openAiSheet('agents');logs.push(`✓ Active agent → ${pr.name}`)}else logs.push(`✗ Agent not found: ${q}`)}
    else if(l==='agent verify'){openAiSheet('agents');setTimeout(()=>$('#agentVerifyBtn')?.click(),40);logs.push('✓ Verifying active agent...')}
    else if(l.startsWith('agent run ')){const q=quoted()||line.slice(10).trim();openAiSheet('agents');setTimeout(()=>{if($('#agentPrompt'))$('#agentPrompt').value=q;$('#agentRunBtn')?.click()},40);logs.push('✓ Running active agent...')}
    else if(!c){logs.push(`✗ Select a clip for: ${line}`)}
    else if(isClipLocked(c)){logs.push('✗ Selected track is locked')}
    else if(l.startsWith('start ')){const n=num(/([\d.]+)/);if(n!==null){c.start=Math.max(0,n);recalcDur();logs.push(`✓ Start → ${c.start}s`)}}
    else if(l.startsWith('duration ')){const n=num(/([\d.]+)/);if(n!==null){c.dur=Math.max(0.3,n);recalcDur();logs.push(`✓ Duration → ${c.dur}s`)}}
    else if(l.startsWith('offset ')){const n=num(/([\d.]+)/);if(n!==null){c.sourceOffset=Math.max(0,n);logs.push(`✓ Offset → ${c.sourceOffset}s`)}}
    else if(l.startsWith('shape ')){const sh=[...SHAPES].sort((a,b)=>b.length-a.length).find(s=>l.includes(s));if(sh){c.shape=sh;logs.push(`✓ Shape → ${sh}`)}} 
    else if(l.startsWith('feather')){const n=num(/(\d+)/);if(n!==null){c.feather=clamp(n,0,40);logs.push(`✓ Feather → ${c.feather}px`)}}
    else if(l.startsWith('lineheight')){const n=num(/([\d.]+)/);if(n!==null){c.lineH=clamp(n,0.8,2.2);logs.push(`✓ LineHeight → ${c.lineH}`)}}
    else if(l.startsWith('strokecolor ')){c.stroke=line.slice(12).trim();logs.push(`✓ Stroke Color → ${c.stroke}`)}
    else if(l==='chroma off'){c.chromaKey=null;logs.push('✓ Chroma key off')}
    else if(l.startsWith('chroma ')){const parts=line.slice(7).trim().split(/\s+/);c.chromaKey=parts[0]||'#00ff00';if(parts[1])c.chromaTol=clamp(Number(parts[1])||38,5,90);logs.push(`✓ Chroma → ${c.chromaKey} (${c.chromaTol||38}%)`)}
    else if(l==='keyframe clear'){c.kfs=[];logs.push('✓ Keyframes cleared')}
    else if(l.startsWith('keyframe delete')){const i=num(/(\d+)/);if(i!==null&&Array.isArray(c.kfs)&&c.kfs[i]){c.kfs.splice(i,1);logs.push(`✓ Deleted keyframe #${i}`)}else logs.push('✗ Keyframe index not found')}
    else if(l.startsWith('easing ')){const q=l.slice(7).trim();const pr=EASING_PRESETS.find(x=>x.id===q||x.n.toLowerCase()===q||x.n.toLowerCase().includes(q));if(pr){c.kfEase=pr.id;c.kfCurve=pr.c.slice();logs.push(`✓ Easing → ${pr.n}`)}else logs.push('✗ Unknown easing preset')}
    else if(l.startsWith('curve ')){const ms=line.match(/-?\d+(\.\d+)?/g);if(ms&&ms.length>=4){c.kfCurve=ms.slice(0,4).map(Number);c.kfEase='custom';logs.push(`✓ Curve → (${c.kfCurve.join(', ')})`)}else logs.push('✗ curve needs 4 numbers')}
    else if(l==='isolate voice'){c.eqLow=-10;c.eqMid=8;c.eqHigh=4;c.audioPreset='Voice Isolated';logs.push('✓ Voice isolated')}
    else if(l==='isolate music'){c.eqLow=7;c.eqMid=-8;c.eqHigh=6;c.audioPreset='Music Isolated';logs.push('✓ Music isolated')}
    else if(l==='isolate flat'){c.eqLow=0;c.eqMid=0;c.eqHigh=0;c.audioPreset='Flat';logs.push('✓ Audio EQ flat')}
    else if(l.startsWith('text ')){c.text=quoted()||line.slice(5).trim();c.name=c.text.slice(0,16);logs.push(`✓ Text updated`)}
    else if(l.startsWith('font ')){const q=line.slice(5).trim().toLowerCase();const f=FONTS.find(x=>x.toLowerCase().includes(q));if(f){c.font=f;logs.push(`✓ Font → ${f}`)}else logs.push(`✗ Font not found`)}
    else if(l.startsWith('color ')){c.color=line.slice(6).trim();logs.push(`✓ Color → ${c.color}`)}
    else if(l.startsWith('size')){const n=num(/([\d.]+)/);if(n){c.size=clamp(n,10,200);logs.push(`✓ Size → ${c.size}`)}}
    else if(l.startsWith('move')){const ms=line.match(/-?\d+(\.\d+)?/g);if(ms&&ms.length>=2){c.x=Number(ms[0]);c.y=Number(ms[1]);logs.push(`✓ Move → ${c.x}, ${c.y}`)}}
    else if(l.startsWith('scale')){const n=num(/([\d.]+)/);if(n){c.scale=clamp(n,10,300);logs.push(`✓ Scale → ${c.scale}%`)}}
    else if(l.startsWith('rotate')){const n=num(/(-?[\d.]+)/);if(n!==null){c.rot=n;logs.push(`✓ Rotate → ${n}°`)}}
    else if(l.startsWith('tiltx')){const n=num(/(-?[\d.]+)/);if(n!==null){c.tiltX=clamp(n,-75,75);logs.push(`✓ Tilt X → ${c.tiltX}°`)}}
    else if(l.startsWith('tilty')){const n=num(/(-?[\d.]+)/);if(n!==null){c.tiltY=clamp(n,-75,75);logs.push(`✓ Tilt Y → ${c.tiltY}°`)}}
    else if(l.startsWith('opacity')){const n=num(/([\d.]+)/);if(n!==null){c.opacity=clamp(n,0,100);logs.push(`✓ Opacity → ${c.opacity}%`)}}
    else if(l.includes('flip h')){c.flipH=!c.flipH;logs.push('✓ Flip H')}
    else if(l.includes('flip v')){c.flipV=!c.flipV;logs.push('✓ Flip V')}
    else if(l.startsWith('blend ')){const b=BLENDS.find(x=>l.includes(x));if(b){c.blend=b;logs.push(`✓ Blend → ${b}`)}}
    else if(l.startsWith('crop')){const ms=line.match(/\d+/g);if(ms&&ms.length>=4){[c.cropT,c.cropB,c.cropL,c.cropR]=ms.slice(0,4).map(v=>clamp(Number(v),0,45));mutated=true;logs.push(`✓ Cropped (${c.cropT}/${c.cropB}/${c.cropL}/${c.cropR}%)`)}else logs.push('✗ crop needs 4 numbers (0-45)')}
    else if(l.startsWith('mask ')){const m=MASKS.find(x=>l.includes(x));if(m){c.mask=m;logs.push(`✓ Mask → ${m}`)}}
    else if(l.startsWith('radius')){const n=num(/(\d+)/);if(n!==null){c.radius=clamp(n,0,120);logs.push(`✓ Radius → ${c.radius}`)}}
    else if(l.startsWith('lut ')){const q=line.slice(4).trim().toLowerCase();const f=LUTS.find(x=>x.n.toLowerCase().includes(q));if(f){c.lut=f.n;logs.push(`✓ LUT → ${f.n}`)}}
    else if(l.startsWith('fx ')){const q=line.slice(3).trim().toLowerCase();const f=FX_LIB.find(x=>x.n.toLowerCase().includes(q));if(f){c.fx=f.n;logs.push(`✓ FX → ${f.n}`)}}
    else if(l.startsWith('transition ')){const q=line.slice(11).trim().toLowerCase();const f=TRANSITIONS.find(x=>x.n.toLowerCase().includes(q));if(f){c.trIn=f.n;logs.push(`✓ Transition → ${f.n}`)}}
    else if(l.startsWith('audio ')){const q=line.slice(6).trim().toLowerCase();const f=AUDIO_PRESETS.find(x=>x.n.toLowerCase().includes(q));if(f){c.audioPreset=f.n;c.eqLow=clamp(f.low,-12,12);c.eqMid=clamp(f.mid,-12,12);c.eqHigh=clamp(f.high,-12,12);c.vol=clamp(f.gain??100,0,200);logs.push(`✓ Audio → ${f.n}`)}}
    else if(l.startsWith('anim ')){const a=ANIMS.find(x=>l.includes(x));if(a){c.anim=a;logs.push(`✓ Anim → ${a}`)}}
    else if(l.startsWith('volume')){const n=num(/(\d+)/);if(n!==null){c.vol=clamp(n,0,200);logs.push(`✓ Volume → ${c.vol}%`)}}
    else if(l==='mute'){c.mute=!c.mute;logs.push(`✓ Mute → ${c.mute}`)}
    else if(l.startsWith('weight')){const n=num(/(\d+)/);if(n){c.weight=clamp(n,100,900);logs.push(`✓ Weight → ${c.weight}`)}}
    else if(l.startsWith('align ')){const a=['left','center','right'].find(x=>l.includes(x));if(a){c.align=a;logs.push(`✓ Align → ${a}`)}}
    else if(l.startsWith('spacing')){const n=num(/(-?\d+)/);if(n!==null){c.trackSp=clamp(n,-10,40);logs.push(`✓ Spacing → ${c.trackSp}`)}}
    else if(l.startsWith('shadow')){const n=num(/(\d+)/);if(n!==null){c.shadow=clamp(n,0,60);logs.push(`✓ Shadow → ${c.shadow}`)}}
    else if(l.startsWith('glow')){const n=num(/(\d+)/);if(n!==null){c.glow=clamp(n,0,80);logs.push(`✓ Glow → ${c.glow}`)}}
    else if(l.startsWith('stroke')){const n=num(/([\d.]+)/);if(n!==null){c.strokeW=clamp(n,0,20);logs.push(`✓ Stroke → ${c.strokeW}`)}}
    else if(l.startsWith('pill ')){c.bgPill=l.includes('on');logs.push(`✓ BG Pill → ${c.bgPill}`)}
    else if(l.startsWith('fill ')){c.fill=line.slice(5).trim();logs.push(`✓ Fill → ${c.fill}`)}
    else if(l.startsWith('bright')){const n=num(/(\d+)/);if(n!==null){c.bright=clamp(n,20,200);logs.push(`✓ Bright → ${c.bright}%`)}}
    else if(l.startsWith('contrast')){const n=num(/(\d+)/);if(n!==null){c.contrast=clamp(n,20,200);logs.push(`✓ Contrast → ${c.contrast}%`)}}
    else if(l.startsWith('sat')){const n=num(/(\d+)/);if(n!==null){c.sat=clamp(n,0,250);logs.push(`✓ Sat → ${c.sat}%`)}}
    else if(l.startsWith('hue')){const n=num(/(-?\d+)/);if(n!==null){c.hue=clamp(n,-180,180);logs.push(`✓ Hue → ${c.hue}°`)}}
    else if(l.startsWith('blur')){const n=num(/([\d.]+)/);if(n!==null){c.blur=clamp(n,0,20);logs.push(`✓ Blur → ${c.blur}`)}}
    else if(l.startsWith('vignette')){const n=num(/(\d+)/);if(n!==null){c.vignette=clamp(n,0,100);logs.push(`✓ Vignette → ${c.vignette}%`)}}
    else if(l.startsWith('trin ')){const q=line.slice(5).trim().toLowerCase();const f=TRANSITIONS.find(x=>x.n.toLowerCase().includes(q));if(f){c.trIn=f.n;logs.push(`✓ TrIn → ${f.n}`)}}
    else if(l.startsWith('trout ')){const q=line.slice(6).trim().toLowerCase();const f=TRANSITIONS.find(x=>x.n.toLowerCase().includes(q));if(f){c.trOut=f.n;logs.push(`✓ TrOut → ${f.n}`)}}
    else if(l.startsWith('trdur')){const n=num(/([\d.]+)/);if(n!==null){c.trDur=clamp(n,.1,2.5);logs.push(`✓ TrDur → ${c.trDur}s`)}}
    else if(l.startsWith('fadein')){const n=num(/([\d.]+)/);if(n!==null){c.fadeIn=clamp(n,0,5);logs.push(`✓ FadeIn → ${c.fadeIn}s`)}}
    else if(l.startsWith('fadeout')){const n=num(/([\d.]+)/);if(n!==null){c.fadeOut=clamp(n,0,5);logs.push(`✓ FadeOut → ${c.fadeOut}s`)}}
    else if(l.startsWith('pan')){const n=num(/(-?\d+)/);if(n!==null){c.pan=clamp(n,-100,100);logs.push(`✓ Pan → ${c.pan}`)}}
    else if(l.startsWith('eq')){const ms=line.match(/-?\d+/g);if(ms&&ms.length>=3){[c.eqLow,c.eqMid,c.eqHigh]=ms.slice(0,3).map(v=>clamp(Number(v),-12,12));logs.push(`✓ EQ → ${c.eqLow}/${c.eqMid}/${c.eqHigh}dB`)}}
    else if(l==='keyframe'){c.kfs=c.kfs||[];c.kfs.push({t:clamp(S.t-c.start,0,c.dur),x:c.x,y:c.y,scale:c.scale,rot:c.rot});logs.push('✓ Keyframe added')}
    else if(l.startsWith('snap ')){S.snap=l.includes('on');$('#snapBtn').classList.toggle('on',S.snap);logs.push(`✓ Snap → ${S.snap}`)}
    else if(l.startsWith('zoom')){const n=num(/(\d+)/);if(n){S.zoom=clamp(n,40,260);$('#zoomPct').textContent=S.zoom+'%';syncZoomSlider(S.zoom);logs.push(`✓ Zoom → ${S.zoom}%`)}}
    else if(l.startsWith('unit ')){S.unit=l.includes('frame')?'FRAMES':'SEC';$('#unitBtn').textContent=S.unit;logs.push(`✓ Unit → ${S.unit}`)}
    else if(l.startsWith('rename')){c.name=quoted()||line.slice(7).trim();logs.push(`✓ Renamed → ${c.name}`)}
    else if(l.startsWith('add track')){const tp=l.includes('audio')?'audio':l.includes('sfx')?'sfx':'visual';const id=(tp==='audio'?'A':tp==='sfx'?'SFX':'L')+(S.tracks.length+1);const nt={id,name:(tp==='audio'?'Audio ':tp==='sfx'?'SFX ':'Layer ')+(S.tracks.length+1),type:tp,vis:true,lock:false};if(tp==='visual')S.tracks.unshift(nt);else S.tracks.push(nt);logs.push(`✓ Track added (${tp})`)}
    else if(l==='export webm'){const curP=S.projects.find(x=>x.id===S.pid);exportWebm(curP?.qual||'1080p HD');logs.push('✓ Exporting Video')}
    else if(l==='reset clip'){Object.assign(c,{x:0,y:0,scale:100,rot:0,tiltX:0,tiltY:0,opacity:100,flipH:false,flipV:false,blend:'source-over',bright:100,contrast:100,sat:100,hue:0,blur:0,vignette:0,mask:'none',feather:0,cropT:0,cropB:0,cropL:0,cropR:0,chromaKey:null,chromaTol:38,kfs:[],trIn:'None',trOut:'None',trDur:.5,anim:'none',animDur:.6,shadow:16,glow:18,strokeW:0,bgPill:false,trackSp:0,pan:0,eqLow:0,eqMid:0,eqHigh:0,fadeIn:.1,fadeOut:.2,vol:100,mute:false,audioPreset:'Studio Voice 1',lut:'None',fx:'None'});logs.push('✓ Clip reset')}
    else logs.push(`✗ Unrecognized: ${line}`);
    if(logs.length&&logs[logs.length-1].startsWith('✓')&&!/^(undo|redo|play|pause|seek|export)/.test(l))mutated=true;
  });
  if(mutated){S.hist.push(preSnap);if(S.hist.length>40)S.hist.shift();S.fut=[]}
  renderAll();
  return logs;
}

/* ====== JADOON AI SHEET ====== */
function openAiSheet(tab){
  if(tab)S.aiTab=tab;
  if($('#aiAgentsTabBtn'))$('#aiAgentsTabBtn').textContent=`AI Agents (${PROVIDERS.length})`;
  $('#aiTabs').querySelectorAll('[data-aitab]').forEach(b=>b.classList.toggle('on',b.dataset.aitab===S.aiTab));
  const b=$('#aiBody');b.innerHTML='';
  if(S.aiTab==='free'){
    b.innerHTML=`
      <label class="lbl">Paste Commands (1 per line)</label>
      <textarea id="freeCmdBox" class="inp" placeholder="add text &quot;JADOON V1&quot;&#10;font Oswald&#10;tiltx 12&#10;anim pop&#10;add sfx whoosh"></textarea>
      <div class="row" style="margin-top:8px">
        <button id="runFreeBtn" class="pill pri" style="flex:1">▶ Run Commands</button>
        <button id="copyAllPromptBtn" class="pill acc">Copy AI Prompt</button>
      </div>
      <div id="freeLog" class="ai-log"><span class="inf">Ready. All ${CMD_DOCS.length} command groups supported.</span></div>`;
    $('#runFreeBtn').onclick=()=>{
      const logs=runCommands($('#freeCmdBox').value);
      $('#freeLog').innerHTML=logs.map(x=>`<div class="${x.startsWith('✓')?'ok':'er'}">${esc(x)}</div>`).join('');
    };
    $('#copyAllPromptBtn').onclick=()=>copyText('Return ONLY Jadoon Agency commands (one per line) using:\n'+CMD_DOCS.map(c=>c[0]+' — '+c[1]).join('\n'));
  }
  else if(S.aiTab==='dict'){
    const cats=['All',...new Set(CMD_DOCS.map(c=>c[2]||'General'))];
    const full=CMD_DOCS.map(c=>`${c[0]}  # ${c[1]} [${c[2]||'General'}]`).join('\n');
    b.innerHTML=`
      <div class="row" style="justify-content:space-between;margin-bottom:8px">
        <span class="lbl" style="margin:0">${CMD_DOCS.length} Commands · 100% App Coverage</span>
        <button id="copyDictBtn" class="pill pri" style="height:28px;font-size:11px">Copy All</button>
      </div>
      <div class="row-nb" style="margin-bottom:8px" id="cmdCatBar">
        ${cats.map(cat=>`<button class="pill ${S.cmdCat===cat?'on':''}" style="height:26px;min-height:26px;font-size:11px" data-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>
      <input id="cmdSearchInp" class="inp" style="margin-bottom:8px" value="${esc(S.cmdSearch)}" placeholder="Search commands (curve, shape, agent, google, export)...">
      <div id="cmdListWrap"></div>`;
    const drawDict=()=>{
      const q=(S.cmdSearch||'').toLowerCase();
      const filtered=CMD_DOCS.filter(([cmd,desc,cat])=>(S.cmdCat==='All'||(cat||'General')===S.cmdCat)&&((cmd+' '+desc+' '+(cat||'')).toLowerCase().includes(q)));
      $('#cmdListWrap').innerHTML=filtered.length?filtered.map(([cmd,desc,cat])=>`
        <div class="cmd-item">
          <div style="min-width:0;flex:1">
            <code>${esc(cmd)}</code><span class="cmd-cat-tag">${esc(cat||'General')}</span>
            <div style="font-size:11px;color:var(--mut);margin-top:2px">${esc(desc)}</div>
          </div>
          <div class="cmd-actions">
            <button class="pill" style="height:26px;font-size:11px;padding:0 8px" data-run="${esc(cmd)}">Run</button>
            <button class="pill acc" style="height:26px;font-size:11px;padding:0 8px" data-cp="${esc(cmd)}">Copy</button>
          </div>
        </div>`).join(''):'<div style="font-size:11px;color:var(--mut);padding:12px;text-align:center">No matching commands.</div>';
      $('#cmdListWrap').querySelectorAll('[data-cp]').forEach(btn=>btn.onclick=()=>copyText(btn.dataset.cp));
      $('#cmdListWrap').querySelectorAll('[data-run]').forEach(btn=>btn.onclick=()=>{const logs=runCommands(btn.dataset.run);toast(logs[0]||'Executed')});
    };
    drawDict();
    $('#copyDictBtn').onclick=()=>copyText(full);
    $('#cmdSearchInp').oninput=e=>{S.cmdSearch=e.target.value;drawDict()};
    $('#cmdCatBar').querySelectorAll('[data-cat]').forEach(btn=>btn.onclick=()=>{S.cmdCat=btn.dataset.cat;openAiSheet('dict')});
  }
  else if(S.aiTab==='tools'){
    b.innerHTML=`
      <div class="glass" style="padding:12px;border-radius:16px;margin-bottom:10px">
        <div class="row" style="justify-content:space-between;margin-bottom:6px"><strong>Auto Captions (Free)</strong><span style="font-size:11px;color:var(--ok)">On-Device</span></div>
        <textarea id="capText" class="inp" style="min-height:56px;margin-bottom:8px" placeholder="Paste transcript lines OR tap Mic Dictate..."></textarea>
        <div class="row">
          <button id="capMicBtn" class="pill">🎙 Mic Dictate</button>
          <button id="capGenBtn" class="pill pri" style="flex:1">+ Add to Layer 3</button>
          <button id="capSrtBtn" class="pill">.SRT</button>
        </div>
      </div>
      <div class="glass" style="padding:12px;border-radius:16px;margin-bottom:10px">
        <div class="row" style="justify-content:space-between;margin-bottom:6px"><strong>Background Remover (Chroma)</strong><span style="font-size:11px;color:var(--ok)">Live Canvas</span></div>
        <div class="row" style="margin-bottom:8px">
          <button id="bgGreenBtn" class="pill">Green Key</button>
          <button id="bgBlackBtn" class="pill">Black Key</button>
          <button id="bgWhiteBtn" class="pill">White Key</button>
          <button id="bgOffBtn" class="pill danger">Off</button>
        </div>
        <div id="bgTolWrap"></div>
      </div>
      <div class="glass" style="padding:12px;border-radius:16px">
        <div class="row" style="justify-content:space-between;margin-bottom:6px"><strong>Voice &amp; Music Isolator</strong><span style="font-size:11px;color:var(--ok)">Web Audio DSP</span></div>
        <div class="row">
          <button id="isoVoiceBtn" class="pill acc" style="flex:1">Isolate Voice</button>
          <button id="isoMusicBtn" class="pill" style="flex:1">Isolate Music</button>
          <button id="isoFlatBtn" class="pill">Flat</button>
        </div>
        <div id="isoStatus" style="font-size:11px;color:var(--mut);margin-top:6px">Select an audio or video clip to apply live EQ isolation.</div>
      </div>`;
    // Auto Captions
    let _micRec=null;
    $('#capMicBtn').onclick=()=>{
      const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
      if(!SR)return toast('Speech mic unavailable in this browser');
      if(_micRec){_micRec.stop();_micRec=null;$('#capMicBtn').textContent='🎙 Mic Dictate';$('#capMicBtn').classList.remove('acc');return}
      const rec=new SR();rec.lang='en-US';rec.continuous=true;rec.interimResults=false;
      _micRec=rec;$('#capMicBtn').textContent='⏹ Stop Mic';$('#capMicBtn').classList.add('acc');
      toast('Listening continuously...');
      rec.onresult=e=>{let add='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)add+=' '+e.results[i][0].transcript}if(add.trim())$('#capText').value=($('#capText').value+' '+add.trim()).trim()};
      rec.onerror=e=>{toast('Mic error: '+(e.error||'denied'));_micRec=null;if($('#capMicBtn')){$('#capMicBtn').textContent='🎙 Mic Dictate';$('#capMicBtn').classList.remove('acc')}};
      rec.onend=()=>{_micRec=null;if($('#capMicBtn')){$('#capMicBtn').textContent='🎙 Mic Dictate';$('#capMicBtn').classList.remove('acc')}};
      rec.start();
    };
    $('#capGenBtn').onclick=()=>{
      const lines=$('#capText').value.split(/\r?\n|(?<=[.!?])\s+/).map(s=>s.trim()).filter(Boolean);
      if(!lines.length)return toast('Enter text first');
      snapHist();let t=S.t;
      lines.forEach((ln,i)=>{
        const d=Math.max(1.4,Math.min(4,ln.length*0.09));
        S.clips.push(mkClip({track:'L3',kind:'text',name:'Cap '+(i+1),text:ln,start:t,dur:d,y:240,size:30,bgPill:true,fill:'rgba(10,5,20,.78)',isCaption:true}));
        t+=d;
      });
      S.dur=Math.max(S.dur,t);renderAll();toast(`Added ${lines.length} caption clips to L3`);
    };
    $('#capSrtBtn').onclick=()=>{
      let caps=S.clips.filter(x=>x.kind==='text'&&(x.isCaption||/^Cap \d+/i.test(x.name||''))).sort((a,b)=>a.start-b.start);
      if(!caps.length){caps=S.clips.filter(x=>x.kind==='text').sort((a,b)=>a.start-b.start);if(caps.length)toast('No caption clips found; exporting all text layers')}
      const tf=s=>{const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),ss=Math.floor(s%60),ms=Math.floor((s%1)*1000);return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')},${String(ms).padStart(3,'0')}`};
      const srt=caps.map((x,i)=>`${i+1}\n${tf(x.start)} --> ${tf(x.start+x.dur)}\n${x.text}`).join('\n\n');
      const u=URL.createObjectURL(new Blob([srt],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='jadoon-captions.srt';a.click();safeRevoke(u);toast('Exported .SRT');
    };
    // Background Remover (Chroma Key)
    const setKey=(col,label)=>{const c=curClip();if(!c)return toast('Select a clip');snapHist();c.chromaKey=col;c.chromaTol=c.chromaTol||38;renderFrame();saveProj();toast('BG Key: '+label)};
    $('#bgGreenBtn').onclick=()=>setKey('#00ff00','Green');
    $('#bgBlackBtn').onclick=()=>setKey('#000000','Black');
    $('#bgWhiteBtn').onclick=()=>setKey('#ffffff','White');
    $('#bgOffBtn').onclick=()=>{const c=curClip();if(c){snapHist();c.chromaKey=null;renderFrame();saveProj();toast('BG Key off')}};
    const cc=curClip();
    gearSlider($('#bgTolWrap'),{label:'Key Tolerance',min:5,max:90,step:1,value:cc?.chromaTol||38,unit:'%',onChange:v=>{const z=curClip();if(z){z.chromaTol=v;renderFrame()}}});
    // Voice / Music Isolator
    const setIso=(mode,l,m,h)=>{const c=curClip();if(!c)return toast('Select a clip');c.eqLow=l;c.eqMid=m;c.eqHigh=h;c.audioPreset=mode;$('#isoStatus').textContent=`Active: ${mode} (Low ${l}dB / Mid ${m}dB / High ${h}dB)`;toast(mode)};
    $('#isoVoiceBtn').onclick=()=>setIso('Voice Isolated',-10,8,4);
    $('#isoMusicBtn').onclick=()=>setIso('Music Isolated',7,-8,6);
    $('#isoFlatBtn').onclick=()=>setIso('Flat',0,0,0);
  }
  else if(S.aiTab==='agents'){
    const p=PROVIDERS.find(x=>x.id===S.prov)||PROVIDERS[0];
    const activeModel=S.modelOverrides[p.id]||p.model;
    const effUrl=(p.mode==='webhook'||p.mode==='proxy')?(S.customUrls[p.id]||p.apiUrl):p.apiUrl;
    const isLocalHost=effUrl.startsWith('http://localhost')||effUrl.startsWith('http://127.0.0.1');
    const isWorkers=p.mode==='workers';
    const isCustomUrl=p.mode==='webhook'||p.mode==='proxy';
    const cntAll=PROVIDERS.length;
    const cntFree=PROVIDERS.filter(x=>x.billingGroup==='free').length;
    const cntLimit=PROVIDERS.filter(x=>x.billingGroup==='free-limit').length;
    const cntPaid=PROVIDERS.filter(x=>x.billingGroup==='paid').length;
    const tierFilters=[['all','All Tiers'],['free-nokey','No Key'],['local','Local'],['free-tier','Free Quota'],['open-source','Open Source'],['paid-sota','Paid SOTA']];
    b.innerHTML=`
      <div class="tier-group-bar" id="billingGroupBar">
        <button class="tier-group-btn ${S.provGroup==='all'?'on':''}" data-grp="all">All (${cntAll})</button>
        <button class="tier-group-btn g-free ${S.provGroup==='free'?'on':''}" data-grp="free">Free (${cntFree})</button>
        <button class="tier-group-btn g-limit ${S.provGroup==='free-limit'?'on':''}" data-grp="free-limit">Limit (${cntLimit})</button>
        <button class="tier-group-btn g-paid ${S.provGroup==='paid'?'on':''}" data-grp="paid">Paid (${cntPaid})</button>
      </div>
      <div class="row-nb" style="margin-bottom:8px" id="tierPills">
        ${tierFilters.map(([id,l])=>`<button class="pill ${S.provTier===id?'on':''}" style="height:26px;min-height:26px;font-size:11px" data-tier="${id}">${esc(l)}</button>`).join('')}
      </div>
      <input id="provSearch" class="inp" placeholder="Search free open-source, paid SOTA, or local models...">
      <div id="provGrid" class="prov-grid"></div>
      <div class="glass" style="padding:12px;border-radius:16px">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <div>
            <strong id="pName">${esc(p.name)}</strong>
            <div id="pSub" style="font-size:11px;color:var(--mut)">${esc(p.sub)}</div>
            <span class="prov-tier ${esc(p.tier)}">${esc(TIER_LABELS[p.tier]||p.tier)}</span><span class="prov-group-tag ${esc(p.billingGroup)}">${esc(BILLING_LABELS[p.billingGroup]||p.billingGroup)}</span>${p.freeLimit?`<div class="prov-limit-badge">Limit: ${esc(p.freeLimit)}</div>`:''}
          </div>
          <div class="row" style="gap:4px"><button id="copyAgentCmdBtn" class="pill" style="font-size:11px;height:28px">Copy Cmd</button><a id="agentKeyLink" href="${esc(p.keyUrl||'#')}" target="_blank" rel="noopener noreferrer" class="pill" style="font-size:11px;height:28px;text-decoration:none">${isWorkers?'Docs ↗':'Get Key ↗'}</a></div>
        </div>
        <label class="lbl">Model ID (Editable — Latest 2026 Models)</label>
        <div class="row" style="margin-bottom:8px">
          <input id="agentModel" class="inp" style="flex:1" value="${esc(activeModel)}" placeholder="Model identifier...">
          <button id="agentModelPick" class="pill" style="height:38px" title="Choose model">Models ▾</button>
        </div>
        ${isCustomUrl?`<label class="lbl">Custom HTTPS API / Gateway URL</label><input id="agentCustomUrl" class="inp" type="url" value="${esc(S.customUrls[p.id]||'')}" placeholder="https://your-gateway.example.com/v1/chat/completions" style="margin-bottom:8px">`:''}
        ${isLocalHost&&location.protocol==='https:'?'<div style="font-size:11px;color:var(--warn);margin-bottom:8px">⚠ Note: Safari/Firefox/mobile may block HTTP localhost requests on HTTPS pages (mixed content). Use Desktop app or HTTPS tunnel if blocked.</div>':''}
        ${isWorkers?`<div style="font-size:11px;color:var(--ok);margin-bottom:6px">✓ Runs free on Cloudflare Workers AI (endpoint: ${esc(getApiAiUrl())}).</div>
        <div class="row" style="margin-bottom:8px">
          <input id="workerUrlInp" class="inp" style="flex:1" value="${esc(S.workerUrl)}" placeholder="Custom Worker URL (optional)">
          <input id="workerTokInp" class="inp" type="password" style="flex:1" value="${esc(S.workerToken)}" placeholder="X-Jadoon-Token (if set)">
        </div>`:`
        <div class="row" style="justify-content:space-between;margin-bottom:4px">
          <label class="lbl" style="margin:0">API Key ${p.needsKey?'':'(Optional)'}</label>
          <button id="persistKeyBtn" class="pill ${S.persistKeys?'acc':''}" style="height:24px;min-height:24px;font-size:11px;padding:0 8px">${S.persistKeys?'Remember in Browser':'Session-Only (Safer)'}</button>
        </div>
        <input id="agentKey" class="inp" type="password" value="${esc(S.keys[p.id]||'')}" placeholder="${isLocalHost?'Leave blank for local Ollama / LM Studio':'Paste API key...'}" style="margin-bottom:8px">`}
        <div class="lbl">1-Click Offline Editing Recipes</div>
        <div class="row-nb" style="margin-bottom:8px" id="recipeRow">
          ${AGENT_RECIPES.map((r,i)=>`<button class="pill" style="height:26px;min-height:26px;font-size:11px" data-rec="${i}">⚡ ${esc(r.n)}</button>`).join('')}
        </div>
        <label class="lbl">Agent Task</label>
        <textarea id="agentPrompt" class="inp" style="min-height:58px" placeholder="Make a bold 9:16 intro with Anton font, purple glow, pop animation and whoosh SFX"></textarea>
        <div class="row" style="margin-top:8px">
          <button id="agentVerifyBtn" class="pill" style="flex:1">✓ ${isWorkers?'Test Workers AI':'Verify Connection'}</button>
          <button id="agentRunBtn" class="pill acc" style="flex:1">✦ Run Agent</button>
        </div>
        <div id="agentLog" class="ai-log"><span class="inf">${isWorkers?'Ready! Tap Run Agent to execute free open-source AI directly on Cloudflare.':'Select a provider, enter a key if needed, then run.'}</span></div>
      </div>`;
    const saveKey=(id,val)=>{
      S.keys[id]=val;
      if(S.persistKeys)ls.set('ja_v1_keys',S.keys);
      else{ss.set('ja_v3_keys',S.keys);ls.set('ja_v1_keys',{})}
    };
    if($('#copyAgentCmdBtn'))$('#copyAgentCmdBtn').onclick=()=>copyText(`agent select ${p.id}`);
    $('#billingGroupBar').querySelectorAll('[data-grp]').forEach(btn=>btn.onclick=()=>{S.provGroup=btn.dataset.grp;S.provTier='all';openAiSheet('agents')});
    $('#tierPills').querySelectorAll('[data-tier]').forEach(btn=>btn.onclick=()=>{S.provTier=btn.dataset.tier;openAiSheet('agents')});
    const drawProv=q=>{
      const list=PROVIDERS.filter(x=>(S.provGroup==='all'||x.billingGroup===S.provGroup)&&(S.provTier==='all'||x.tier===S.provTier)&&((x.name+' '+x.sub+' '+x.model+' '+(x.freeLimit||'')+' '+(TIER_LABELS[x.tier]||'')+' '+(BILLING_LABELS[x.billingGroup]||'')).toLowerCase().includes(q)));
      $('#provGrid').innerHTML=list.length?list.map(x=>`
        <button class="prov-card ${x.id===S.prov?'on':''}" data-pid="${esc(x.id)}">
          ${(!x.needsKey||S.keys[x.id])?'<span class="prov-badge">✓</span>':''}
          ${esc(x.name)}<small>${esc(x.sub)}</small>
          <span class="prov-tier ${esc(x.tier)}">${esc(TIER_LABELS[x.tier]||x.tier)}</span>${x.freeLimit?`<div class="prov-limit-badge">${esc(x.freeLimit)}</div>`:''}
        </button>`).join(''):'<div style="font-size:11px;color:var(--mut);padding:8px">No matching providers.</div>';
      $('#provGrid').querySelectorAll('[data-pid]').forEach(el=>el.onclick=()=>{S.prov=el.dataset.pid;ls.set('ja_v3_prov',S.prov);openAiSheet('agents')});
    };
    drawProv('');
    $('#provSearch').oninput=e=>drawProv(e.target.value.toLowerCase());
    $('#agentModel').oninput=e=>{S.modelOverrides[p.id]=e.target.value.trim();ls.set('ja_v3_models',S.modelOverrides)};
    $('#agentModelPick').onclick=()=>openPicker(`${p.name} Models`,p.altModels,S.modelOverrides[p.id]||p.model,v=>{S.modelOverrides[p.id]=v;ls.set('ja_v3_models',S.modelOverrides);$('#agentModel').value=v;toast('Model → '+v)});
    if($('#persistKeyBtn'))$('#persistKeyBtn').onclick=()=>{S.persistKeys=!S.persistKeys;ls.set('ja_v3_persist_keys',S.persistKeys);if(S.persistKeys)ls.set('ja_v1_keys',S.keys);else{ss.set('ja_v3_keys',S.keys);ls.set('ja_v1_keys',{})}openAiSheet('agents')};
    if($('#agentKey'))$('#agentKey').oninput=e=>saveKey(p.id,e.target.value.trim());
    if($('#agentCustomUrl'))$('#agentCustomUrl').oninput=e=>{S.customUrls[p.id]=e.target.value.trim();ls.set('ja_v3_custom_urls',S.customUrls)};
    if($('#workerUrlInp'))$('#workerUrlInp').oninput=e=>{S.workerUrl=e.target.value.trim();ls.set('ja_v3_worker_url',S.workerUrl)};
    if($('#workerTokInp'))$('#workerTokInp').oninput=e=>{S.workerToken=e.target.value.trim();ss.set('ja_v3_worker_token',S.workerToken);if(S.persistKeys)ls.set('ja_v3_worker_token',S.workerToken)};
    $('#recipeRow').querySelectorAll('[data-rec]').forEach(btn=>btn.onclick=()=>{const r=AGENT_RECIPES[Number(btn.dataset.rec)];const logs=runCommands(r.cmd);$('#agentLog').innerHTML=logs.map(x=>`<div class="${x.startsWith('✓')?'ok':'er'}">${esc(x)}</div>`).join('');toast('Applied '+r.n)});

    async function callAgentProxy(payload){
      const hdr={'Content-Type':'application/json'};
      if(S.workerToken)hdr['X-Jadoon-Token']=S.workerToken;
      const res=await fetch(getApiAiUrl(),{method:'POST',headers:hdr,body:JSON.stringify(payload)});
      return res.json();
    }
    function buildAiContext(){
      const parts=[];
      const activeSk=S.skills.filter((_,i)=>S.activeSkills.includes(i));
      if(activeSk.length)parts.push('ACTIVE SKILLSETS:\n- '+activeSk.join('\n- '));
      if(S.refs.length){
        const rDesc=S.refs.map(r=>typeof r==='string'?r:`${r.name} (${r.type||'file'})${r.text?': '+r.text.slice(0,220):''}`).join('\n- ');
        parts.push('ATTACHED REFERENCES:\n- '+rDesc);
      }
      return parts.join('\n\n');
    }

    $('#agentVerifyBtn').onclick=async()=>{
      const key=$('#agentKey')?$('#agentKey').value.trim():'';
      const mdl=$('#agentModel').value.trim()||p.model;
      const log=$('#agentLog');
      if(p.needsKey&&!key){log.innerHTML='<span class="er">✗ Enter an API key first.</span>';return}
      if(!isWorkers&&$('#agentKey'))saveKey(p.id,key);
      log.innerHTML=`<span class="inf">Checking ${esc(p.name)} (${esc(mdl)})...</span>`;
      try{
        if(isLocalHost){
          const res=await fetch(p.apiUrl,key?{headers:{Authorization:`Bearer ${key}`}}:{});
          log.innerHTML=res.ok?`<span class="ok">✓ Connected to local ${esc(p.name)}!</span>`:`<span class="er">✗ Local HTTP ${res.status}</span>`;
          return;
        }
        const targetUrl=isCustomUrl?(S.customUrls[p.id]||''):p.apiUrl;
        if(isCustomUrl&&!targetUrl){log.innerHTML='<span class="er">✗ Enter your custom HTTPS API/Gateway URL first.</span>';return}
        const out=await callAgentProxy({action:'verify',mode:p.mode,apiUrl:targetUrl,model:mdl,key});
        if(out.ok){log.innerHTML=`<span class="ok">✓ Verified ${esc(p.name)} ready!</span>`;drawProv($('#provSearch').value.toLowerCase())}
        else log.innerHTML=`<span class="er">✗ ${esc(out.error||('HTTP '+(out.status||'error')))}</span>`;
      }catch(err){
        log.innerHTML=`<span class="er">✗ Verification failed. Check your Worker deployment or local server.</span>`;
      }
    };

    $('#agentRunBtn').onclick=async()=>{
      const key=$('#agentKey')?$('#agentKey').value.trim():'';
      const mdl=$('#agentModel').value.trim()||p.model;
      const task=$('#agentPrompt').value.trim();
      const log=$('#agentLog');
      if(!task){log.innerHTML='<span class="er">✗ Enter an editing task prompt first.</span>';return}
      if(p.needsKey&&!key){log.innerHTML='<span class="er">✗ Need API key for '+esc(p.name)+' (or pick a Free · No Key Workers AI model!).</span>';return}
      log.innerHTML=`<span class="inf">Running ${esc(p.name)} · ${esc(mdl)}...</span>`;
      const ctxExtra=buildAiContext();
      const sys='Reply ONLY with raw Jadoon Agency commands, one per line. No markdown fences or explanations. Supported:\n'+CMD_DOCS.map(c=>c[0]).join('\n')+(ctxExtra?'\n\n'+ctxExtra:'');
      try{
        let outText='';
        const targetUrl=isCustomUrl?(S.customUrls[p.id]||''):p.apiUrl;
        if(isCustomUrl&&!targetUrl){log.innerHTML='<span class="er">✗ Enter your custom HTTPS API/Gateway URL first.</span>';return}
        if(isLocalHost){
          const ep=targetUrl.replace(/\/+$/,'').replace(/\/models$/,'')+'/chat/completions';
          const hdr={'Content-Type':'application/json'};if(key)hdr.Authorization=`Bearer ${key}`;
          const r=await fetch(ep,{method:'POST',headers:hdr,body:JSON.stringify({model:mdl,messages:[{role:'system',content:sys},{role:'user',content:task}]})});
          const j=await r.json();outText=j?.choices?.[0]?.message?.content||'';
        }else{
          const resp=await callAgentProxy({mode:p.mode,apiUrl:targetUrl,model:mdl,key,system:sys,task});
          if(!resp.ok){log.innerHTML=`<span class="er">✗ ${esc(resp.error||'Provider error')}</span>`;return}
          outText=resp.text||'';
        }
        if(!outText){log.innerHTML='<span class="er">✗ Empty response from provider.</span>';return}
        const logs=runCommands(outText.replace(/```[a-z]*\n?/gi,'').replace(/```/g,''));
        log.innerHTML=logs.map(x=>`<div class="${x.startsWith('✓')?'ok':'er'}">${esc(x)}</div>`).join('');
      }catch(e){
        log.innerHTML='<span class="er">✗ Request failed. Check network, local server, or Cloudflare Worker deployment.</span>';
      }
    };
  }
  $('#aiSheet').classList.remove('hidden');
}

/* ====== TIMELINE OPS ====== */
function doSplit(){
  const c=curClip();if(!c)return toast('Select clip');
  if(isClipLocked(c))return toast('Track is locked');
  if(S.t<=c.start+.1||S.t>=c.start+c.dur-.1)return toast('Move playhead inside clip');
  snapHist();
  const leftDur=S.t-c.start;
  const rDur=c.start+c.dur-S.t;
  c.dur=leftDur;
  const nc={...JSON.parse(JSON.stringify(c)),id:uid(),start:S.t,dur:rDur,sourceOffset:(c.sourceOffset||0)+leftDur};
  S.clips.push(nc);
  if(c.kind==='image'||c.kind==='video'||c.kind==='audio')cloneClipMedia(c.id,nc.id,c.kind);
  S.selId=nc.id;recalcDur();renderAll();
}
function doCutLeft(){
  const c=curClip();if(!c)return;
  if(isClipLocked(c))return toast('Track is locked');
  if(S.t>c.start&&S.t<c.start+c.dur){snapHist();const d=S.t-c.start;c.start=S.t;c.dur-=d;c.sourceOffset=(c.sourceOffset||0)+d;recalcDur();renderAll()}
}
function doCutRight(){
  const c=curClip();if(!c)return;
  if(isClipLocked(c))return toast('Track is locked');
  if(S.t>c.start&&S.t<c.start+c.dur){snapHist();c.dur=S.t-c.start;recalcDur();renderAll()}
}

/* ====== EXPORTS ====== */
function exportSrtCaptions(){
  let caps=S.clips.filter(x=>x.kind==='text'&&(x.isCaption||/^Cap \d+/i.test(x.name||''))).sort((a,b)=>a.start-b.start);
  if(!caps.length)caps=S.clips.filter(x=>x.kind==='text').sort((a,b)=>a.start-b.start);
  const tf=s=>{const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=Math.floor(s%60),ms=Math.floor((s%1)*1000);return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')},${String(ms).padStart(3,'0')}`};
  const srt=caps.map((x,i)=>`${i+1}\n${tf(x.start)} --> ${tf(x.start+x.dur)}\n${x.text}`).join('\n\n');
  const u=URL.createObjectURL(new Blob([srt],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='jadoon-captions.srt';a.click();safeRevoke(u);toast('Exported .SRT');
}
function exportPng(){
  renderFrame();const a=document.createElement('a');
  a.href=cv.toDataURL('image/png');a.download='jadoon-frame.png';a.click();toast('Frame saved');
}
function exportJson(){
  const curP=S.projects.find(x=>x.id===S.pid);
  const payload={ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,qual:curP?.qual||'1080p HD',bg:S.bg,tracks:S.tracks,clips:S.clips};
  const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='jadoon-project.json';a.click();safeRevoke(u);toast('JSON exported');
}
function getExportScale(q){const m={'720p HD':1.33,'1080p HD':2,'2K QHD':2.67,'4K UHD':4};return m[q]||2}
let _expCancel=null;
function exportWebm(expQ='1080p HD'){
  try{
    if(_expCancel)_expCancel();
    ensureAudioCtx();
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'video/webm';
    const ext=mime.includes('mp4')?'mp4':'webm';
    const scale=getExportScale(expQ);
    const ec=document.createElement('canvas');
    ec.width=Math.max(2,Math.round(S.w*scale/2)*2);
    ec.height=Math.max(2,Math.round(S.h*scale/2)*2);
    const ectx=ec.getContext('2d');
    const targetFps=clamp(S.fps||30,15,60);
    const vStream=ec.captureStream(0);
    const vTrack=vStream.getVideoTracks()[0];
    const supportsReqFrame=!!(vTrack&&typeof vTrack.requestFrame==='function');
    const tracks=[...vStream.getVideoTracks()];
    if(S.audioDest)tracks.push(...S.audioDest.stream.getAudioTracks());
    const stream=new MediaStream(tracks);
    const rec=new MediaRecorder(stream,{mimeType:mime});
    const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    const speed=Math.max(0.25,S.speed||1);
    const ms=Math.max(500,(S.dur/speed)*1000),t0=performance.now();
    const prevMon=S.monitorGain?S.monitorGain.gain.value:1;
    if(S.monitorGain)S.monitorGain.gain.value=0; // Silent export — audio still goes to S.audioDest
    let exporting=true,canceled=false,expRaf=0,lastFrameTs=0;
    const frameInterval=1000/targetFps;
    const setUiActive=on=>{
      if($('#expWebmBtn'))$('#expWebmBtn').classList.toggle('hidden',on);
      if($('#expCancelBtn'))$('#expCancelBtn').classList.toggle('hidden',!on);
    };
    $('#expBar').style.width='0%';
    setUiActive(true);
    const stepExp=now=>{
      if(!exporting)return;
      const elapsed=now-t0;
      if(!lastFrameTs||now-lastFrameTs>=frameInterval){
        lastFrameTs=now;
        S.t=Math.min(S.dur,(elapsed/1000)*speed);
        renderFrame();
        ectx.drawImage(cv,0,0,ec.width,ec.height);
        if(supportsReqFrame)vTrack.requestFrame();
        $('#expBar').style.width=Math.min(100,Math.round(elapsed/ms*100))+'%';
      }
      if(elapsed>=ms){exporting=false;try{rec.stop()}catch{}return}
      expRaf=requestAnimationFrame(stepExp);
    };
    const finish=()=>{
      exporting=false;cancelAnimationFrame(expRaf);
      if(S.monitorGain)S.monitorGain.gain.value=prevMon;
      setUiActive(false);_expCancel=null;
      setPlay(false);S.t=0;renderFrame();
    };
    _expCancel=()=>{canceled=true;exporting=false;cancelAnimationFrame(expRaf);try{if(rec.state!=='inactive')rec.stop()}catch{}finish();$('#expBar').style.width='0%';$('#expStatus').textContent='Export canceled.'};
    rec.onstop=()=>{
      finish();
      if(canceled)return;
      $('#expBar').style.width='100%';
      const u=URL.createObjectURL(new Blob(chunks,{type:mime}));
      const a=document.createElement('a');a.href=u;a.download=`jadoon-export-${expQ.split(' ')[0]}.${ext}`;a.click();
      safeRevoke(u);$('#expStatus').textContent=`Saved ${ec.width}×${ec.height} .${ext.toUpperCase()} (${S.dur.toFixed(1)}s @ ${speed}x) ✓`;
    };
    S.t=0;setPlay(true);rec.start(250);expRaf=requestAnimationFrame(stepExp);
    $('#expStatus').textContent=`Rendering ${ec.width}×${ec.height} (${S.dur.toFixed(1)}s @ ${speed}x) with audio...`;
  }catch{$('#expStatus').textContent='Video recording unavailable on this browser.'}
}

/* ====== GOOGLE LOGIN (REAL GIS OAUTH) & AGENT AUTH MANAGER ====== */
function decodeJwtPayload(jwt){
  try{
    const part=String(jwt||'').split('.')[1];
    if(!part)return null;
    const b64=part.replace(/-/g,'+').replace(/_/g,'/');
    const jsonStr=decodeURIComponent(atob(b64).split('').map(c=>'%'+('00'+c.charCodeAt(0).toString(16)).slice(-2)).join(''));
    return JSON.parse(jsonStr);
  }catch{return null}
}
let _gsiLoading=false;
function loadGoogleGsi(cb){
  if(window.google?.accounts?.id){cb(true);return}
  if(_gsiLoading)return;
  _gsiLoading=true;
  const sc=document.createElement('script');
  sc.src='https://accounts.google.com/gsi/client';
  sc.async=true;sc.defer=true;
  sc.onload=()=>{_gsiLoading=false;cb(true)};
  sc.onerror=()=>{_gsiLoading=false;cb(false)};
  document.head.appendChild(sc);
}
function renderGsiButton(slotEl){
  if(!slotEl||!S.googleClientId)return;
  loadGoogleGsi(ok=>{
    if(!ok||!window.google?.accounts?.id)return;
    try{
      window.google.accounts.id.initialize({
        client_id:S.googleClientId,
        callback:resp=>{
          const data=decodeJwtPayload(resp?.credential);
          if(!data)return toast('Google sign-in token invalid');
          S.user={name:data.name||data.email||'Google Creator',email:data.email||'',picture:data.picture||'',authType:'google',sub:data.sub||''};
          ls.set('ja_v1_user',S.user);
          $('#authModal')?.classList.add('hidden');
          showView('hub');
          toast('Signed in as '+S.user.name);
        }
      });
      slotEl.innerHTML='';
      window.google.accounts.id.renderButton(slotEl,{theme:'filled_black',size:'large',shape:'pill',width:280});
    }catch{}
  });
}
function openAuthModal(){
  const body=$('#authModalBody');if(!body)return;
  const u=S.user;
  const init=(u?.name||'L').slice(0,1).toUpperCase();
  const keyIds=Object.keys(S.keys||{}).filter(k=>S.keys[k]);
  const limCount=keyIds.filter(id=>PROVIDERS.find(p=>p.id===id)?.billingGroup==='free-limit').length;
  const paidCount=keyIds.filter(id=>PROVIDERS.find(p=>p.id===id)?.billingGroup==='paid').length;
  body.innerHTML=`
    <div class="auth-profile-box">
      ${u?.picture?`<img src="${esc(u.picture)}" class="auth-avatar" alt="">`:`<div class="auth-avatar">${esc(init)}</div>`}
      <div style="min-width:0;flex:1">
        <div style="font-size:13px;font-weight:800">${esc(u?.name||'Guest Creator')}</div>
        <div style="font-size:11px;color:var(--mut);overflow:hidden;text-overflow:ellipsis">${esc(u?.email||'Local Browser Storage')}</div>
        <span class="prov-group-tag ${u?.authType==='google'?'free':'free-limit'}" style="margin-left:0;margin-top:4px">${u?.authType==='google'?'GOOGLE VERIFIED':'LOCAL SESSION'}</span>
      </div>
      ${u?`<button id="amSignOutBtn" class="pill danger" style="height:28px;font-size:11px">Sign Out</button>`:''}
    </div>
    <label class="lbl">Google OAuth Client ID (Real Sign-In)</label>
    <div class="row" style="margin-bottom:8px">
      <input id="amGClientId" class="inp" style="flex:1" value="${esc(S.googleClientId)}" placeholder="123456.apps.googleusercontent.com">
      <button id="amSaveGidBtn" class="pill pri" style="height:36px">Save</button>
    </div>
    <div id="amGsiSlot" class="gsi-slot"></div>
    <div class="lbl" style="margin-top:10px">Agent Authentication Status</div>
    <div class="agent-auth-row">
      <span><span class="auth-dot ok"></span>Free Agents (No Key / Local)</span>
      <strong style="color:var(--ok)">Ready</strong>
    </div>
    <div class="agent-auth-row">
      <span><span class="auth-dot ${S.workerToken?'ok':'warn'}"></span>Cloudflare Worker Token</span>
      <span>${S.workerToken?'Configured':'Open / Optional'}</span>
    </div>
    <div class="agent-auth-row">
      <span><span class="auth-dot ${keyIds.length?'ok':'warn'}"></span>Saved API Keys</span>
      <span>${limCount} Free-Limit · ${paidCount} Paid</span>
    </div>
    <div class="row" style="margin-top:10px">
      <button id="amPersistBtn" class="pill ${S.persistKeys?'acc':''}" style="flex:1;height:32px;font-size:11px">${S.persistKeys?'Keys: Remembered':'Keys: Session-Only'}</button>
      <button id="amOpenAgentsBtn" class="pill" style="height:32px;font-size:11px">Manage Agents</button>
      <button id="amClearKeysBtn" class="pill danger" style="height:32px;font-size:11px">Clear Keys</button>
    </div>
    <div class="row" style="margin-top:8px">
      <button id="amCopyAuthCmdBtn" class="pill" style="width:100%;height:30px;font-size:11px">Copy command: auth</button>
    </div>`;
  if(S.googleClientId)renderGsiButton($('#amGsiSlot'));
  if($('#amSignOutBtn'))$('#amSignOutBtn').onclick=()=>{S.user=null;ls.set('ja_v1_user',null);$('#authModal').classList.add('hidden');showView('auth');toast('Signed out')};
  $('#amSaveGidBtn').onclick=()=>{
    S.googleClientId=$('#amGClientId').value.trim();
    ls.set('ja_v3_google_client_id',S.googleClientId);
    if(S.googleClientId){renderGsiButton($('#amGsiSlot'));toast('Google Client ID saved')}
    else{$('#amGsiSlot').innerHTML='';toast('Google Client ID cleared')}
  };
  $('#amPersistBtn').onclick=()=>{
    S.persistKeys=!S.persistKeys;ls.set('ja_v3_persist_keys',S.persistKeys);
    if(S.persistKeys)ls.set('ja_v1_keys',S.keys);else{ss.set('ja_v3_keys',S.keys);ls.set('ja_v1_keys',{})}
    openAuthModal();
  };
  $('#amOpenAgentsBtn').onclick=()=>{$('#authModal').classList.add('hidden');openAiSheet('agents')};
  $('#amClearKeysBtn').onclick=()=>{
    openConfirm({title:'Clear Saved API Keys',msg:'Remove all stored API keys and worker tokens from this browser?',okLabel:'Clear',danger:true,onOk:()=>{
      S.keys={};S.workerToken='';ls.set('ja_v1_keys',{});ss.set('ja_v3_keys',{});ls.set('ja_v3_worker_token','');ss.set('ja_v3_worker_token','');
      openAuthModal();toast('All agent keys cleared');
    }});
  };
  $('#amCopyAuthCmdBtn').onclick=()=>copyText('auth');
  $('#authModal').classList.remove('hidden');
}
/* ====== WIRE EVENTS ====== */
function wire(){
  // Close buttons & backdrop clicks
  $$('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).classList.add('hidden'));
  $$('.backdrop').forEach(bd=>bd.onclick=e=>{if(e.target===bd)bd.classList.add('hidden')});
  $('#cmOkBtn').onclick=()=>{if(_cmCb)_cmCb($('#cmInput').value)};

  // Local Workspace Entry
  if($('#googleAuthSetupBtn'))$('#googleAuthSetupBtn').onclick=()=>{if(S.googleClientId){renderGsiButton($('#gsiBtnSlot'));toast('Tap Google Sign-In button above')}else openAuthModal()};
  if($('#studioAuthBtn'))$('#studioAuthBtn').onclick=openAuthModal;
  $('#googleSignInBtn').onclick=()=>{S.user={name:'Local Creator',email:'Local Browser Storage',authType:'local'};ls.set('ja_v1_user',S.user);showView('hub');toast('Local Studio ready')};
  $('#emailSignInBtn').onclick=()=>{const nm=$('#authEmail').value.trim()||'Local Creator';S.user={name:nm,email:'Local Browser Storage'};ls.set('ja_v1_user',S.user);showView('hub');toast('Welcome, '+nm)};

  // Hub
  $('#hubUserBtn').onclick=openAuthModal;
  $('#hubAiBtn').onclick=()=>openAiSheet('free');
  const openNP=()=>{$('#npName').value='Project '+(S.projects.length+1);$('#newModal').classList.remove('hidden')};
  $('#hubNewBtn').onclick=openNP;$('#hubCreateCard').onclick=openNP;
  let npR='9:16 Reel',npF=30,npQ='1080p HD';
  $('#npRatioBtn').onclick=()=>openPicker('Timeline Ratio',RATIOS.map(r=>r[0]),npR,v=>{npR=v;$('#npRatioBtn').textContent=v+' ▾'});
  $('#npFpsBtn').onclick=()=>openPicker('Frame Rate',FPS_LIST.map(f=>({value:f,label:f+' fps'})),npF,v=>{npF=v;$('#npFpsBtn').textContent=v+' fps ▾'});
  $('#npQualBtn').onclick=()=>openPicker('Render Quality',QUAL_LIST,npQ,v=>{npQ=v;$('#npQualBtn').textContent=v+' ▾'});
  $('#npCreateBtn').onclick=()=>{
    const p=seedProject($('#npName').value.trim()||'Untitled',npR,npF,npQ);
    S.projects.unshift(p);ls.set('ja_v1_projects',S.projects);
    $('#newModal').classList.add('hidden');openProject(p.id);
  };
  $$('[data-preset]').forEach(btn=>btn.onclick=()=>{
    const [rat,fps,q]=btn.dataset.preset.split('|');
    const r=RATIOS.find(x=>x[0].startsWith(rat))||RATIOS[0];
    const p=seedProject(r[0],r[0],Number(fps),q);
    S.projects.unshift(p);ls.set('ja_v1_projects',S.projects);openProject(p.id);
  });
  const addRefFiles=async files=>{
    for(const f of files){
      const id=uid();
      await IDB.put('ref_'+id,f,f.type,f.name);
      let text='';
      if(f.type.startsWith('text/')||/\.(txt|md|json|srt)$/i.test(f.name)){try{text=(await f.text()).slice(0,400)}catch{}}
      S.refs.push({id,name:f.name,type:f.type||'file',size:f.size||0,text});
    }
    ls.set('ja_v1_refs',S.refs);renderHub();toast(`Added ${files.length} reference(s)`);
  };
  $('#refDrop').onclick=()=>$('#refInput').click();
  $('#refDrop').ondragover=e=>{e.preventDefault();$('#refDrop').classList.add('drag')};
  $('#refDrop').ondragleave=()=>$('#refDrop').classList.remove('drag');
  $('#refDrop').ondrop=e=>{e.preventDefault();$('#refDrop').classList.remove('drag');if(e.dataTransfer?.files?.length)addRefFiles([...e.dataTransfer.files])};
  $('#refInput').onchange=e=>{if(e.target.files?.length)addRefFiles([...e.target.files]);e.target.value=''};
  $('#skillSaveBtn').onclick=()=>{const v=$('#skillInput').value.trim();if(!v)return;S.skills.unshift(v);S.activeSkills=[0,...S.activeSkills.map(x=>x+1)];ls.set('ja_v1_skills',S.skills);ls.set('ja_v3_active_skills',S.activeSkills);$('#skillInput').value='';renderHub();toast('Skillset saved & active')};
  $('#impProjBtn').onclick=()=>$('#impProjInp').click();
  $('#impProjInp').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);const p=seedProject(f.name.replace(/\.json$/i,''),o.ratio||'9:16 Reel',o.fps||30,o.qual||'1080p HD');p.clips=Array.isArray(o.clips)?o.clips:p.clips;p.tracks=Array.isArray(o.tracks)?o.tracks:p.tracks;p.dur=Number(o.dur)||p.dur;p.w=Number(o.w)||p.w;p.h=Number(o.h)||p.h;p.qual=o.qual||p.qual;p.bg=o.bg||p.bg;S.projects.unshift(p);ls.set('ja_v1_projects',S.projects);renderHub();toast('Project imported')}catch{toast('Invalid JSON')}};r.readAsText(f);e.target.value=''};

  // Studio Top/Sub
  $('#backHubBtn').onclick=()=>{setPlay(false);saveProj();showView('hub')};
  $('#openAiBtn').onclick=()=>openAiSheet('free');
  $('#dupBtn').onclick=()=>{const c=curClip();if(!c)return;if(isClipLocked(c))return toast('Track is locked');snapHist();const nc={...JSON.parse(JSON.stringify(c)),id:uid(),start:c.start+.35};S.clips.push(nc);if(c.kind==='image'||c.kind==='video'||c.kind==='audio')cloneClipMedia(c.id,nc.id,c.kind);S.selId=nc.id;recalcDur();renderAll();toast('Duplicated')};
  $('#importBtn').onclick=()=>$('#mediaInput').click();
  $('#mediaInput').onchange=e=>{
    const files=[...e.target.files];if(!files.length)return;
    snapHist();
    files.forEach(f=>{
      const id=uid(),url=trackBlob(id,URL.createObjectURL(f));
      IDB.put(id,f,f.type,f.name);
      if(f.type.startsWith('image/')){const im=new Image();im.onload=renderFrame;im.src=url;S.mediaMap[id]=im;S.clips.push(mkClip({id,track:'L2',kind:'image',name:f.name.slice(0,16),start:S.t,dur:4}));S.selId=id}
      else if(f.type.startsWith('video/')){const vd=document.createElement('video');vd.src=url;vd.playsInline=true;vd.onloadeddata=()=>{if(vd.duration&&isFinite(vd.duration)){const cl=S.clips.find(z=>z.id===id);if(cl){cl.dur=Math.max(1,Math.round(vd.duration*10)/10);S.dur=Math.max(S.dur,cl.start+cl.dur);renderTimeline()}}renderFrame()};S.mediaMap[id]=vd;S.clips.push(mkClip({id,track:'L1',kind:'video',name:f.name.slice(0,16),start:S.t,dur:5}));S.selId=id}
      else{const au=new Audio(url);au.onloadedmetadata=()=>{if(au.duration&&isFinite(au.duration)){const cl=S.clips.find(z=>z.id===id);if(cl){cl.dur=Math.max(1,Math.round(au.duration*10)/10);S.dur=Math.max(S.dur,cl.start+cl.dur);renderTimeline()}}};S.mediaMap[id]=au;S.clips.push(mkClip({id,track:'A1',kind:'audio',name:f.name.slice(0,16),start:S.t,dur:5}));S.selId=id}
    });
    e.target.value='';renderAll();toast('Imported & saved locally');
  };
  $('#undoBtn').onclick=()=>{if(S.hist.length){S.fut.push(snapStateObj());applySnap(S.hist.pop());toast('Undo')}};
  $('#redoBtn').onclick=()=>{if(S.fut.length){S.hist.push(snapStateObj());applySnap(S.fut.pop());toast('Redo')}};
  $('#ratioBtn').onclick=()=>openPicker('Canvas Ratio',RATIOS.map(r=>r[0]),S.ratio,v=>{snapHist();const r=RATIOS.find(x=>x[0]===v);S.ratio=r[0];S.w=r[1];S.h=r[2];$('#ratioBtn').textContent=v+' ▾';renderAll()});
  $('#bgBtn').onclick=()=>openColor(S.bg,v=>{snapHist();S.bg=v;$('#bgDot').style.background=v;renderAll()});
  $('#lockCanvasBtn').onclick=()=>{S.locked=!S.locked;$('#lockCanvasBtn').textContent=S.locked?'🔒':'🔓';renderFrame()};
  let expQ='1080p HD';
  $('#exportBtn').onclick=()=>{const cp=S.projects.find(x=>x.id===S.pid);expQ=cp?.qual||'1080p HD';$('#expQualBtn').textContent=expQ+' ▾';$('#expFpsBtn').textContent=S.fps+' fps ▾';$('#expBar').style.width='0%';$('#expStatus').textContent='';$('#exportModal').classList.remove('hidden')};
  $('#expQualBtn').onclick=()=>openPicker('Export Quality',QUAL_LIST,expQ,v=>{expQ=v;$('#expQualBtn').textContent=v+' ▾';const cp=S.projects.find(x=>x.id===S.pid);if(cp){cp.qual=v;ls.set('ja_v1_projects',S.projects)}});
  $('#expFpsBtn').onclick=()=>openPicker('Export FPS',FPS_LIST.map(f=>({value:f,label:f+' fps'})),S.fps,v=>{S.fps=v;$('#expFpsBtn').textContent=v+' fps ▾';$('#fpsBtn').textContent=v+' fps';saveProj()});
  $('#expWebmBtn').onclick=()=>exportWebm(expQ);
  if($('#expCancelBtn'))$('#expCancelBtn').onclick=()=>{if(_expCancel)_expCancel()};
  $('#expPngBtn').onclick=exportPng;$('#expJsonBtn').onclick=exportJson;

  // Transport & Tools
  $('#playBtn').onclick=()=>setPlay(!S.playing);
  $('#toStartBtn').onclick=()=>{S.t=0;renderFrame()};
  $('#toEndBtn').onclick=()=>{S.t=S.dur;renderFrame()};
  $('#stepBackBtn').onclick=()=>{S.t=Math.max(0,S.t-1/S.fps);renderFrame()};
  $('#stepFwdBtn').onclick=()=>{S.t=Math.min(S.dur,S.t+1/S.fps);renderFrame()};
  $('#fpsBtn').onclick=()=>openPicker('FPS',FPS_LIST.map(f=>({value:f,label:f+' fps'})),S.fps,v=>{S.fps=v;$('#fpsBtn').textContent=v+' fps';updateTimecode()});
  $('#unitBtn').onclick=()=>{S.unit=S.unit==='SEC'?'FRAMES':'SEC';$('#unitBtn').textContent=S.unit;updateTimecode()};
  $('#splitBtn').onclick=doSplit;$('#delLeftBtn').onclick=doCutLeft;$('#delRightBtn').onclick=doCutRight;
  $('#snapBtn').onclick=()=>{S.snap=!S.snap;$('#snapBtn').classList.toggle('on',S.snap)};
  $('#speedBtn').onclick=()=>openPicker('Speed',[.25,.5,1,1.25,1.5,2,3,4].map(x=>({value:x,label:x+'x'})),S.speed,v=>{S.speed=v;$('#speedBtn').textContent=v+'x'});
  $('#addMenuBtn').onclick=()=>openPicker('Add Layer',['Text','Shape','SFX Whoosh'],'',v=>{
    snapHist();
    if(v==='Text'){const nc=mkClip({track:'L3',kind:'text',name:'Text',text:'NEW TEXT',start:S.t,dur:4});S.clips.push(nc);S.selId=nc.id}
    else if(v==='Shape'){const nc=mkClip({track:'L1',kind:'shape',name:'Shape',shape:'roundrect',start:S.t,dur:4});S.clips.push(nc);S.selId=nc.id}
    else{S.clips.push(mkClip({track:'SFX',kind:'sfx',name:'Whoosh Soft',start:S.t,dur:1,sfxIdx:0}));playSfx(0)}
    renderAll();
  });
  $('#flipHBtn').onclick=()=>{const c=curClip();if(c){snapHist();c.flipH=!c.flipH;renderFrame()}};
  $('#flipVBtn').onclick=()=>{const c=curClip();if(c){snapHist();c.flipV=!c.flipV;renderFrame()}};
  $('#delClipBtn').onclick=()=>{const c=curClip();if(!c)return;if(isClipLocked(c))return toast('Track is locked');snapHist();pauseClipMedia(c.id);S.clips=S.clips.filter(x=>x.id!==c.id);S.selId=S.clips[0]?.id||null;recalcDur();renderAll();toast('Deleted — Ctrl+Z to Undo')};
  $('#editBtn').onclick=()=>openEditSheet();
  if($('#addTrackBtn'))$('#addTrackBtn').onclick=()=>openPicker('Add Track',[{value:'visual',label:'Visual Layer (top)'},{value:'audio',label:'Audio Track (bottom)'},{value:'sfx',label:'SFX Track (bottom)'}],'',tp=>{snapHist();const id=(tp==='audio'?'A':tp==='sfx'?'SFX':'L')+(S.tracks.length+1);const nt={id,name:(tp==='audio'?'Audio ':tp==='sfx'?'SFX ':'Layer ')+(S.tracks.length+1),type:tp,vis:true,lock:false};if(tp==='visual')S.tracks.unshift(nt);else S.tracks.push(nt);renderAll();toast('Added '+nt.name)});
  if($('#graphBtn'))$('#graphBtn').onclick=()=>openEditSheet('anim');
  $('#fitBtn').onclick=()=>{S.zoom=100;$('#zoomPct').textContent='100%';syncZoomSlider(100);renderTimeline()};
  gearSlider($('#zoomSlider'),{min:40,max:260,step:10,value:100,onChange:v=>{S.zoom=v;$('#zoomPct').textContent=v+'%';renderTimeline()}});

  // Ruler scrub (with Snap support)
  $('#tlRuler').addEventListener('pointerdown',e=>{
    const pxPerSec=72*(S.zoom/100);
    const scrub=ev=>{const r=$('#tlRuler').getBoundingClientRect();let nt=clamp((ev.clientX-r.left)/pxPerSec,0,S.dur);if(S.snap)nt=clamp(Math.round(nt*10)/10,0,S.dur);S.t=nt;renderFrame()};
    scrub(e);$('#tlRuler').setPointerCapture(e.pointerId);
    const up=()=>{$('#tlRuler').removeEventListener('pointermove',scrub);$('#tlRuler').removeEventListener('pointerup',up);$('#tlRuler').removeEventListener('pointercancel',up)};
    $('#tlRuler').addEventListener('pointermove',scrub);$('#tlRuler').addEventListener('pointerup',up);$('#tlRuler').addEventListener('pointercancel',up);
  });

  // Stage pinch-to-zoom + tap-to-select + keyframe-aware drag
  const _ptrs=new Map();
  let _pinchDist=0,_pinchStartZ=1;
  $('#stageBox').addEventListener('dblclick',()=>{S.stageZoom=1;$('#stageBox').style.transform='';renderFrame()});
  $('#stageBox').addEventListener('pointerdown',e=>{
    _ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(_ptrs.size===2){
      const pts=[..._ptrs.values()];
      _pinchDist=Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)||1;
      _pinchStartZ=S.stageZoom||1;
      return;
    }
    if(S.locked)return;
    const rect=$('#stageBox').getBoundingClientRect(),sc=S.w/rect.width;
    const mx=(e.clientX-rect.left)*sc,my=(e.clientY-rect.top)*sc;
    // Tap-to-select topmost visible clip under pointer
    const hit=[..._lastClipBounds].reverse().find(b=>{const a=-(b.rot||0)*Math.PI/180,dx=mx-b.x,dy=my-b.y,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a);return Math.abs(lx)<=b.w/2&&Math.abs(ly)<=b.h/2});
    if(hit){S.selId=hit.id;$$('.clip').forEach(x=>x.classList.toggle('sel',x.dataset.cid===hit.id));renderFrame()}
    const c=curClip();if(!c||isClipLocked(c))return;
    const sx=e.clientX,sy=e.clientY,ox=c.x,oy=c.y;
    const oKfs=Array.isArray(c.kfs)&&c.kfs.length>=2?c.kfs.map(k=>({...k})):null;
    let histSaved=false;
    $('#stageBox').setPointerCapture(e.pointerId);
    const move=ev=>{
      if(_ptrs.has(ev.pointerId))_ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
      if(_ptrs.size===2){
        const pts=[..._ptrs.values()];
        const d=Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)||1;
        S.stageZoom=clamp(_pinchStartZ*(d/_pinchDist),0.5,3);
        $('#stageBox').style.transform=`scale(${S.stageZoom.toFixed(2)})`;
        return;
      }
      const dx=Math.round((ev.clientX-sx)*sc),dy=Math.round((ev.clientY-sy)*sc);
      if(!histSaved&&Math.hypot(dx,dy)>=2){snapHist();histSaved=true}
      c.x=ox+dx;c.y=oy+dy;
      if(oKfs)c.kfs=oKfs.map(k=>({...k,x:k.x+dx,y:k.y+dy}));
      renderFrame();
    };
    const up=ev=>{_ptrs.delete(ev.pointerId);$('#stageBox').removeEventListener('pointermove',move);$('#stageBox').removeEventListener('pointerup',up);$('#stageBox').removeEventListener('pointercancel',up);if(histSaved)saveProj()};
    $('#stageBox').addEventListener('pointermove',move);$('#stageBox').addEventListener('pointerup',up);$('#stageBox').addEventListener('pointercancel',up);
  });
  $('#stageBox').addEventListener('pointerup',e=>_ptrs.delete(e.pointerId));
  $('#stageBox').addEventListener('pointercancel',e=>_ptrs.delete(e.pointerId));

  // AI Tabs
  $('#aiTabs').querySelectorAll('[data-aitab]').forEach(b=>b.onclick=()=>openAiSheet(b.dataset.aitab));

  // Keyboard shortcuts + Escape to close modals
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){['confirmModal','colorModal','pickerModal','authModal','exportModal','newModal','aiSheet','editSheet'].forEach(id=>{const el=$('#'+id);if(el&&!el.classList.contains('hidden'))el.classList.add('hidden')});return}
    if(/input|textarea/i.test(document.activeElement?.tagName))return;
    if(e.code==='Space'){e.preventDefault();setPlay(!S.playing)}
    else if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='z'){e.preventDefault();$('#redoBtn').click()}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();$('#redoBtn').click()}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$('#undoBtn').click()}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();$('#delClipBtn').click()}
  });
  window.addEventListener('resize',()=>{if(!$('#studio').classList.contains('hidden')){sizeStage();renderFrame()}});
}

/* ====== INIT ====== */
initColorWheel();
wire();
if(S.googleClientId&&$('#gsiBtnSlot'))renderGsiButton($('#gsiBtnSlot'));
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
setTimeout(()=>{
  $('#splash').classList.add('out');
  showView(S.user?'hub':'auth');
},1150);
})();
