(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2,9);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let _lastAppError='';
let _storagePersistRequested=false;
let _unsavedDirty=false;
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));_unsavedDirty=false;return true}catch(e){_lastAppError=String(e?.message||e);_unsavedDirty=true;const isQ=e&&(e.name==='QuotaExceededError'||e.code===22||/quota/i.test(String(e)));if(typeof toast==='function')toast(isQ?'Storage full! Export Timeline JSON backup now to avoid losing work.':'Save failed: '+_lastAppError);return false}}};
function saveRecoverySnapshot(){try{sessionStorage.setItem('ja_recovery',JSON.stringify({ts:Date.now(),pid:S?.pid,dur:S?.dur,clips:S?.clips,tracks:S?.tracks}))}catch{}}
function logCrash(msg,extra=''){
  const entry={ts:new Date().toISOString(),msg:String(msg||'Error').slice(0,240),extra:String(extra||'').slice(0,160)};
  _lastAppError=entry.msg;
  try{
    const log=ls.get('ja_crash_log',[]);
    const arr=Array.isArray(log)?log:[];
    arr.push(entry);
    while(arr.length>25)arr.shift();
    localStorage.setItem('ja_crash_log',JSON.stringify(arr));
  }catch{}
}
function fmtBytes(b){
  const n=Number(b)||0;if(n<=0)return '';
  if(n<1024)return n+' B';
  if(n<1048576)return (n/1024).toFixed(n<10240?1:0)+' KB';
  if(n<1073741824)return (n/1048576).toFixed(1)+' MB';
  return (n/1073741824).toFixed(2)+' GB';
}
function getWorkerToken(){return String(S.workerToken||window.JA_CONFIG?.workerToken||'').trim();}
async function buildDebugInfo(){
  let pers=false;try{pers=!!(await navigator.storage?.persisted?.())}catch{}
  const crashes=ls.get('ja_crash_log',[]);
  return JSON.stringify({
    app:'Jadoon Agency Studio',
    version:'v3.4.9',
    sw:'v3.4.9',
    webCodecs:typeof VideoEncoder==='function',
    audioEnc:typeof AudioEncoder==='function',
    offlineAudio:!!(window.OfflineAudioContext||window.webkitOfflineAudioContext),
    hasMp4Muxer:!!window.Mp4Muxer,
    hasFflate:!!window.fflate,
    hasWorkerToken:!!getWorkerToken(),
    storagePersisted:pers,
    lastError:_lastAppError||'none',
    crashCount:Array.isArray(crashes)?crashes.length:0,
    recentCrashes:Array.isArray(crashes)?crashes.slice(-10):[],
    ua:navigator.userAgent
  },null,2);
}
window.addEventListener('error',e=>{logCrash(e?.message||'Runtime error',e?.filename?e.filename+':'+(e.lineno||0):'');saveRecoverySnapshot();if(typeof toast==='function')toast('Unexpected error — recovery snapshot saved.')});
window.addEventListener('unhandledrejection',e=>{logCrash(e?.reason?.message||e?.reason||'Promise error','unhandledrejection');saveRecoverySnapshot()});
window.addEventListener('beforeunload',e=>{if(_unsavedDirty){e.preventDefault();e.returnValue=''}});
const ss={get:(k,d)=>{try{const v=sessionStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set:(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}}};
const _blobUrls=new Map();
function trackBlob(id,url){if(_blobUrls.has(id)){try{URL.revokeObjectURL(_blobUrls.get(id))}catch{}}_blobUrls.set(id,url);return url}
function revokeClipBlob(id){const u=_blobUrls.get(id);if(u){try{URL.revokeObjectURL(u)}catch{}_blobUrls.delete(id)}}
function revokeAllBlobs(){for(const u of _blobUrls.values()){try{URL.revokeObjectURL(u)}catch{}}_blobUrls.clear()}
function safeRevoke(url){setTimeout(()=>{try{URL.revokeObjectURL(url)}catch{}},1500)}
const IDB={db:null,open(){if(this.db)return Promise.resolve(this.db);return new Promise((res)=>{try{const req=indexedDB.open('ja_studio_media_db',1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('media'))d.createObjectStore('media',{keyPath:'id'})};req.onsuccess=()=>{this.db=req.result;res(this.db)};req.onerror=()=>res(null)}catch{res(null)}})},
  async put(id,blob,type,name){if(!_storagePersistRequested){_storagePersistRequested=true;try{navigator.storage?.persist?.()}catch{}}const d=await this.open();if(!d)return;try{const tx=d.transaction('media','readwrite');tx.objectStore('media').put({id,blob,type,name})}catch(e){_lastAppError=String(e?.message||e);if(typeof toast==='function')toast('Media save failed (storage quota or privacy mode).')}},
  async get(id){const d=await this.open();if(!d)return null;return new Promise(res=>{try{const tx=d.transaction('media','readonly');const r=tx.objectStore('media').get(id);r.onsuccess=()=>res(r.result||null);r.onerror=()=>res(null)}catch{res(null)}})},
  async del(id){const d=await this.open();if(!d)return;try{const tx=d.transaction('media','readwrite');tx.objectStore('media').delete(id)}catch{}}};

function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2200)}
function copyText(txt){
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(()=>toast('Copied')).catch(()=>fbCopy(txt))}else fbCopy(txt);
  function fbCopy(s){const a=document.createElement('textarea');a.value=s;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('Copied')}catch{toast('Copy failed')}a.remove()}
}

/* ====== STATE ====== */
const S={
  user:ls.get('ja_user',null),
  projects:ls.get('ja_projects',[]),
  refs:ls.get('ja_refs',[]),
  refGroups:ls.get('ja_ref_groups',[]),
  activeRefGroupIds:ls.get('ja_active_ref_groups',[]),
  selectedRefGroupId:null,
  lastWorkflow:ls.get('ja_last_workflow',{prompt:'',commands:'',logs:[],savedAt:''}),
  skills:ls.get('ja_skills',['Fast cuts · Bold white title · Purple glow']),
  activeSkills:ls.get('ja_active_skills',[0]),
  persistKeys:ls.get('ja_persist_keys',false),
  keys:ls.get('ja_persist_keys',false)?Object.assign({},ls.get('ja_keys',{}),ss.get('ja_keys',{})):Object.assign({},ss.get('ja_keys',{})),
  selIds:[],
  selectMode:false,
  trackSeq:ls.get('ja_track_seq',{L:1,S:1}),
  driveToken:ss.get('ja_drive_token',''),
  driveSync:ls.get('ja_drive_sync',false),
  driveFolderId:ls.get('ja_drive_folder_id',''),
  driveStatus:'local',
  authModalTab:'account',
  aiSubView:'prompt',
  sheetH:48,
  googleClientId:ls.get('ja_google_client_id','')||(window.JA_CONFIG?.googleClientId||''),
  prov:ls.get('ja_prov','workers_llama4'),
  provGroup:'all',
  provTier:'all',
  cmdCat:'All',
  cmdSearch:'',
  modelOverrides:ls.get('ja_models',{}),
  customUrls:ls.get('ja_custom_urls',{}),
  workerUrl:ls.get('ja_worker_url',''),
  workerToken:(ls.get('ja_persist_keys',false)?(ss.get('ja_worker_token','')||ls.get('ja_worker_token','')):ss.get('ja_worker_token',''))||(window.JA_CONFIG?.workerToken||''),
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
  activeTrack:'L1',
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

const LAYER_COLORS_VIS=['#a855f7','#38bdf8','#f472b6','#2dd4bf','#fb923c','#818cf8','#facc15','#e879f9'];
const LAYER_COLORS_SND=['#34d399','#fbbf24','#2dd4bf','#4ade80','#f59e0b','#22d3ee'];
function getTrackColor(tr,idx=0){
  const pal=tr.type==='sound'?LAYER_COLORS_SND:LAYER_COLORS_VIS;
  return pal[Math.abs(idx)%pal.length];
}
function normalizeTracksAndClips(tracks,clips){
  const outTracks=[];
  const mapOldToNew={};
  const src=Array.isArray(tracks)&&tracks.length?tracks:defTracks();
  let vIdx=0,sIdx=0;
  for(const t of src){
    const rawType=(t.type==='audio'||t.type==='sfx'||t.type==='sound')?'sound':'visual';
    if(rawType==='sound'){
      const id=/^S\d+$/i.test(t.id)?t.id:('S'+(++sIdx));
      if(!outTracks.some(x=>x.id===id)){
        outTracks.push({id,name:t.name&&/^Sound/i.test(t.name)?t.name:('Sound '+sIdx),type:'sound',vis:t.vis!==false,lock:!!t.lock});
      }
      mapOldToNew[t.id]=id;
    }else{
      if(!outTracks.some(x=>x.id===t.id)){
        outTracks.push({id:t.id,name:t.name||('Layer '+(++vIdx)),type:'visual',vis:t.vis!==false,lock:!!t.lock});
      }
      mapOldToNew[t.id]=t.id;
    }
  }
  const fixedClips=(Array.isArray(clips)?clips:[]).map(c=>{
    const nt=mapOldToNew[c.track]||(c.kind==='audio'||c.kind==='sfx'?outTracks.find(x=>x.type==='sound')?.id:outTracks.find(x=>x.type==='visual')?.id)||'L1';
    return nt===c.track?c:{...c,track:nt};
  });
  return {tracks:outTracks,clips:fixedClips};
}
function defTracks(){
  return [
    {id:'L1',name:'Layer 1',type:'visual',vis:true,lock:false},
    {id:'S1',name:'Sound 1',type:'sound',vis:true,lock:false}
  ];
}
function haptic(ms=10){try{if(navigator.vibrate)navigator.vibrate(ms)}catch{}}
function mkClip(o){
  const _c=Object.assign({
    id:uid(),track:'L1',kind:'text',name:'Text',text:'JADOON AGENCY',start:0,dur:4,
    x:0,y:0,scale:100,rot:0,tiltX:0,tiltY:0,opacity:100,flipH:false,flipV:false,blend:'source-over',
    shape:'roundrect',mask:'none',radius:24,feather:0,cropT:0,cropB:0,cropL:0,cropR:0,
    color:'#f8f5ff',fill:'#2b1452',stroke:'#d6bcff',strokeW:0,shadow:16,glow:18,bgPill:false,
    font:'Inter',size:46,weight:800,trackSp:0,lineH:1.15,align:'center',
    lut:'None',bright:100,contrast:100,sat:100,hue:0,blur:0,vignette:0,
    fx:'None',trIn:'None',trOut:'None',trDur:.5,
    anim:'none',animDur:.6,kfEase:'ease-in-out',kfCurve:[0.42,0,0.58,1],
    speed:1,vol:100,pan:0,fadeIn:.1,fadeOut:.2,mute:false,audioPreset:'Studio Voice 1',sfxIdx:0,sourceOffset:0,isCaption:false
  },o);
  if(!Array.isArray(_c.kfs)){
    _c.kfs=[];
  }
  return _c;
}

/* ====== REFERENCE GROUPS, SKILL FOLDERS & AI PROMPT BUILDER ====== */
function ensureDefaultRefGroups(){
  if(!Array.isArray(S.refGroups))S.refGroups=[];
  if(!S.refGroups.length){
    const now=new Date().toISOString();
    S.refGroups=[
      {
        id:'grp_general',name:'General',description:'Default folder for uploaded references & quick notes',
        styleNotes:'Use clean cuts, readable typography, balanced audio levels, and smooth easing.',
        commands:'',tags:['general','default'],driveFolderId:'',driveSkillId:'',driveMetaId:'',createdAt:now,updatedAt:now
      }
    ];
    ls.set('ja_ref_groups',S.refGroups);
  }
  let migrated=false;
  S.refs=(S.refs||[]).map(r=>{
    if(typeof r==='string'){migrated=true;return {id:uid(),name:r,type:'text/plain',size:r.length,text:r,groupId:S.refGroups[0].id}}
    if(r&&!r.groupId){migrated=true;return {...r,groupId:S.refGroups[0].id}}
    return r;
  });
  if(migrated)ls.set('ja_refs',S.refs);
  if(!S.selectedRefGroupId||!S.refGroups.some(g=>g.id===S.selectedRefGroupId))S.selectedRefGroupId=S.refGroups[0].id;
}
ensureDefaultRefGroups();
function saveRefGroups(){ls.set('ja_ref_groups',S.refGroups);ls.set('ja_active_ref_groups',S.activeRefGroupIds)}
function getRefGroupById(id){ensureDefaultRefGroups();return S.refGroups.find(g=>g.id===id)||S.refGroups[0]}
function matchRefGroupsForTask(taskText){
  ensureDefaultRefGroups();
  if(S.activeRefGroupIds&&S.activeRefGroupIds.length){
    const pinned=S.refGroups.filter(g=>S.activeRefGroupIds.includes(g.id));
    if(pinned.length)return pinned;
  }
  const q=String(taskText||'').toLowerCase();
  if(!q.trim())return [];
  const words=q.split(/[^a-z0-9]+/).filter(w=>w.length>=3);
  const scored=S.refGroups.map(g=>{
    let score=0;
    const nm=(g.name||'').toLowerCase();
    if(nm&&q.includes(nm))score+=10;
    (g.tags||[]).forEach(tg=>{const t=String(tg).toLowerCase();if(t&&q.includes(t))score+=5});
    const hay=(nm+' '+(g.description||'')+' '+(g.styleNotes||'')).toLowerCase();
    words.forEach(w=>{if(hay.includes(w))score+=1});
    return {g,score};
  }).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score);
  return scored.length?[scored[0].g]:[];
}
function buildAiContext(taskText=''){
  ensureDefaultRefGroups();
  const parts=[];
  const activeSk=S.skills.filter((_,i)=>S.activeSkills.includes(i));
  if(activeSk.length)parts.push('ACTIVE SKILLSETS:\n- '+activeSk.join('\n- '));
  const dir=S.refGroups.map(g=>{
    const cnt=S.refs.filter(r=>r.groupId===g.id).length;
    return `- ${g.name} [${(g.tags||[]).join(', ')||'untagged'}] (${cnt} ref file${cnt===1?'':'s'}): ${g.description||''}`;
  }).join('\n');
  if(dir)parts.push('REFERENCE GROUP DIRECTORY:\n'+dir);
  const matchedGroups=matchRefGroupsForTask(taskText);
  if(matchedGroups.length){
    matchedGroups.forEach(g=>{
      const gFiles=S.refs.filter(r=>r.groupId===g.id);
      const fLines=gFiles.length?gFiles.map(r=>`  * ${r.name} (${r.type||'file'})${r.text?': '+r.text.slice(0,2000):''}`).join('\n'):'  * (no files attached yet)';
      const cmdBlock=g.commands?`\n  Saved Workflow Example:\n${g.commands.slice(0,1800)}`:'';
      parts.push(`SELECTED REFERENCE GROUP: "${g.name}"\n  What I liked & how to implement:\n  ${g.styleNotes||'(no notes)'}\n  Reference Files:\n${fLines}${cmdBlock}`);
    });
  }else if(S.refs.length){
    const rDesc=S.refs.slice(0,12).map(r=>`${r.name} (${r.type||'file'})${r.text?': '+r.text.slice(0,1000):''}`).join('\n- ');
    parts.push('ATTACHED REFERENCES:\n- '+rDesc);
  }
  return {text:parts.join('\n\n'),matchedGroups};
}
function saveWorkflowAsRefGroup(name,notes='',commandsOverride=''){
  ensureDefaultRefGroups();
  const cleanName=String(name||'').trim()||('Saved Workflow '+new Date().toLocaleDateString());
  const cmds=String(commandsOverride||S.lastWorkflow?.commands||'').trim();
  if(!cmds)return null;
  const now=new Date().toISOString();
  const tags=cleanName.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3);
  const g={
    id:uid(),
    name:cleanName,
    description:`Saved process from ${S.ratio} · ${S.fps}fps (${S.clips.length} clips)`,
    styleNotes:notes||`Saved workflow process. Prompt: ${S.lastWorkflow?.prompt||'Manual command script'}. Apply the same layering, 3D tilt, timing, and SFX style to future edits.`,
    commands:cmds,
    tags:[...new Set([...tags,'workflow','saved'])],
    driveFolderId:'',driveSkillId:'',driveMetaId:'',
    createdAt:now,updatedAt:now
  };
  S.refGroups.unshift(g);
  S.selectedRefGroupId=g.id;
  if(!S.activeRefGroupIds.includes(g.id))S.activeRefGroupIds.push(g.id);
  saveRefGroups();
  if(S.driveToken)syncAllToDrive();
  return g;
}
function buildFullAiInstructions(groupId=null){
  ensureDefaultRefGroups();
  const grp=groupId?S.refGroups.find(g=>g.id===groupId):matchRefGroupsForTask('')[0]||null;
  const cats={};
  CMD_DOCS.forEach(([cmd,desc,cat])=>{const k=cat||'General';(cats[k]=cats[k]||[]).push(`  ${cmd}  # ${desc}`)});
  const docTxt=Object.entries(cats).map(([k,lines])=>`[${k}]\n${lines.join('\n')}`).join('\n\n');
  const projInfo=`Current Studio State: Ratio=${S.ratio}, FPS=${S.fps}, BG=${S.bg}, Playhead=${S.t.toFixed(2)}s, ActiveLayer=${S.activeTrack}, Selected=${curClip()?.name||'none'}, Clips=${S.clips.length}`;
  const refSection=grp?`\nACTIVE REFERENCE GROUP: "${grp.name}"\nWhat I liked & how to implement:\n${grp.styleNotes||''}\n${grp.commands?'Saved workflow pattern:\n'+grp.commands.slice(0,1200)+'\n':''}`:'';
  return [
    'You are the editing director for Jadoon Agency Studio.',
    'OUTPUT RULES:',
    '- Reply with raw Jadoon Agency commands, ONE command per line.',
    '- Do NOT write introductions, explanations, or prose outside `# comment` lines.',
    '- Use `on L1 <command>` to target a specific layer, or `all clips <command>` for unlocked clips.',
    '- Use `tiltx`, `tilty`, `rotate`, `move x y`, `scale %`, and `keyframe x=.. y=.. scale=.. rot=.. at Ts` for motion.',
    '',
    projInfo,
    refSection.trim(),
    '',
    'FULL COMMAND REFERENCE:',
    docTxt
  ].filter(Boolean).join('\n');
}
function seedProject(name='Project 1',ratio='9:16 Reel',fps=30,qual='1080p HD'){
  const r=RATIOS.find(x=>x[0]===ratio)||RATIOS[0];
  return {
    id:uid(),name,ratio:r[0],w:r[1],h:r[2],fps,qual,bg:'#090412',dur:8,
    tracks:defTracks(),
    clips:[]
  };
}
if(!S.projects.length){S.projects=[seedProject('Project 1','9:16 Reel',30,'1080p HD')];ls.set('ja_projects',S.projects)}

function snapHist(){
  S.hist.push(JSON.stringify({clips:S.clips,tracks:S.tracks,bg:S.bg,ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,selId:S.selId,selIds:S.selIds}));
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
function snapStateObj(){return JSON.stringify({clips:S.clips,tracks:S.tracks,bg:S.bg,ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,selId:S.selId,selIds:S.selIds})}
function nextTrackNum(prefix){
  const p=(prefix==='audio'||prefix==='sfx'||prefix==='sound')?'S':prefix==='visual'?'L':String(prefix||'L').toUpperCase();
  S.trackSeq=S.trackSeq||{L:1,S:1};
  const re=new RegExp('^'+p+'(\\d+)$','i');
  let maxN=0;
  for(const tr of (S.tracks||[])){const m=String(tr.id||'').match(re);if(m)maxN=Math.max(maxN,Number(m[1])||0)}
  const n=maxN+1;
  S.trackSeq[p]=n;
  ls.set('ja_track_seq',S.trackSeq);
  return n;
}
function createTrackOfType(tp){
  const norm=(tp==='audio'||tp==='sfx'||tp==='sound')?'sound':'visual';
  const p=norm==='sound'?'S':'L';
  const n=nextTrackNum(p);
  const id=p+n;
  const label=(norm==='sound'?'Sound ':'Layer ')+n;
  const nt={id,name:label,type:norm,vis:true,lock:false};
  if(norm==='visual')S.tracks.unshift(nt);
  else S.tracks.push(nt);
  return nt;
}
function addLayer(tp='visual'){
  const norm=(tp==='audio'||tp==='sfx'||tp==='sound')?'sound':'visual';
  const occIds=new Set(S.clips.map(c=>c.track));
  const spare=S.tracks.find(t=>t.type===norm&&!occIds.has(t.id));
  if(spare){
    setActiveTrack(spare.id);
    renderAll();
    toast(`Selected spare ${spare.name} — ready to add clips`);
    return spare;
  }
  const nt=createTrackOfType(norm);
  setActiveTrack(nt.id);
  renderAll();
  toast('Added '+nt.name);
  return nt;
}
function moveTrack(tid,dir){
  const i=S.tracks.findIndex(t=>t.id===tid);
  if(i===-1)return false;
  const cur=S.tracks[i];
  const j=i+dir;
  if(j<0||j>=S.tracks.length){toast(`${cur.name} is already at the ${dir<0?'top':'bottom'}`);return false;}
  if(S.tracks[j].type!==cur.type){toast(`Can't move ${cur.type} layer past a ${S.tracks[j].type} layer`);return false;}
  snapHist();
  [S.tracks[i],S.tracks[j]]=[S.tracks[j],S.tracks[i]];
  setActiveTrack(cur.id);
  renderAll();
  toast(`Moved ${cur.name} ${dir<0?'up':'down'}`);
  return true;
}
function ensureSpareTracks(){
  // Exact N+1 rule: 0 occupied -> 1 visible, 1 occupied -> 2 visible, 2 occupied -> 3 visible, etc.
  ['visual','sound'].forEach(tp=>{
    const occIds=new Set(S.clips.map(c=>c.track));
    const list=S.tracks.filter(t=>t.type===tp);
    const occupied=list.filter(t=>occIds.has(t.id));
    const empty=list.filter(t=>!occIds.has(t.id));
    const targetEmpty=Math.max(1,occupied.length+1)-occupied.length;
    if(empty.length>targetEmpty){
      const keepEmpty=new Set((tp==='visual'?empty.slice(0,targetEmpty):empty.slice(empty.length-targetEmpty)).map(t=>t.id));
      S.tracks=S.tracks.filter(t=>t.type!==tp||occIds.has(t.id)||keepEmpty.has(t.id));
    }else{
      while(S.tracks.filter(t=>t.type===tp).length<Math.max(1,occupied.length+1)){
        createTrackOfType(tp);
      }
    }
  });
}
function getTrackColorById(tid){
  let vi=0,si=0;
  for(const tr of (S.tracks||[])){
    const col=getTrackColor(tr,tr.type==='sound'?si++:vi++);
    if(tr.id===tid)return col;
  }
  return '#a855f7';
}
function getActiveTrack(){
  if(S.activeTrack&&S.tracks.some(t=>t.id===S.activeTrack))return S.tracks.find(t=>t.id===S.activeTrack);
  return S.tracks.find(t=>t.type==='visual')||S.tracks[0]||null;
}
function syncActiveLayerUI(){
  const tr=getActiveTrack();
  if(tr)S.activeTrack=tr.id;
  const pill=$('#activeLayerPill'),dot=$('#alDot'),txt=$('#alText');
  if(pill&&tr){
    const col=getTrackColorById(tr.id);
    if(dot){dot.style.background=col;dot.style.boxShadow=`0 0 8px ${col}`;}
    if(txt)txt.textContent=tr.name+(tr.lock?' 🔒':!tr.vis?(tr.type==='sound'?' 🔇':' (hidden)'):'');
    pill.style.borderColor=col;
    pill.title=`Active layer: ${tr.name} (${tr.type}) — tap any layer header or lane to switch`;
  }
  const c=curClip();
  const fh=$('#flipHBtn'),fv=$('#flipVBtn'),ub=$('#undoBtn'),rb=$('#redoBtn');
  if(fh)fh.classList.toggle('on',!!(c&&c.flipH));
  if(fv)fv.classList.toggle('on',!!(c&&c.flipV));
  if(ub){ub.classList.toggle('is-dim',!S.hist.length);ub.disabled=!S.hist.length;}
  if(rb){rb.classList.toggle('is-dim',!S.fut.length);rb.disabled=!S.fut.length;}
  $$('.tl-hd').forEach(el=>el.classList.toggle('active',!!(tr&&el.dataset.tid===tr.id)));
  $$('.tl-lane').forEach(el=>el.classList.toggle('active',!!(tr&&el.dataset.tid===tr.id)));
}
function setActiveTrack(tid,opts={}){
  const tr=S.tracks.find(t=>t.id===tid);
  if(!tr)return null;
  S.activeTrack=tr.id;
  if(opts.haptic!==false)haptic(8);
  syncActiveLayerUI();
  if(opts.toast)toast(`Active: ${tr.name}${tr.lock?' (locked)':''}`);
  return tr;
}
function findFreeTrack(tp,start=S.t,dur=1){
  const norm=(tp==='audio'||tp==='sfx'||tp==='sound')?'sound':'visual';
  const overlaps=(tid)=>S.clips.some(c=>c.track===tid&&!(c.start+c.dur<=start+0.02||c.start>=start+dur-0.02));
  const act=getActiveTrack();
  if(act&&act.type===norm&&!act.lock&&!overlaps(act.id))return act.id;
  const candidates=S.tracks.filter(t=>t.type===norm&&!t.lock);
  const free=candidates.find(t=>!overlaps(t.id));
  if(free)return free.id;
  return createTrackOfType(norm).id;
}
function saveProj(){
  const p=S.projects.find(x=>x.id===S.pid);
  if(p){Object.assign(p,{ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,bg:S.bg,dur:S.dur,tracks:S.tracks,clips:S.clips});ls.set('ja_projects',S.projects)}
}
let _saveProjTimer=0;
function saveProjDebounced(ms=300){
  clearTimeout(_saveProjTimer);
  _saveProjTimer=setTimeout(()=>saveProj(),ms);
}
const SEEK_DRIFT_SEC=0.12;
function seekMediaEl(el,targetSec,force=false){
  if(!el||!isFinite(targetSec))return;
  const lt=Math.max(0,targetSec);
  if(force||Math.abs((el.currentTime||0)-lt)>SEEK_DRIFT_SEC){
    try{el.currentTime=lt}catch{}
  }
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
function getContentEnd(){if(!S.clips.length)return S.dur;const ends=S.clips.map(k=>(Number(k.start)||0)+(Number(k.dur)||0)).filter(v=>Number.isFinite(v)&&v>0);return ends.length?Math.max(0.2,...ends):S.dur;}
function pauseClipMedia(id){const el=S.mediaMap[id];if(el&&typeof el.pause==='function'){try{el.pause()}catch{}}}
function cleanupProjectMedia(){
  Object.keys(S.mediaMap).forEach(id=>pauseClipMedia(id));
  Object.values(S.audioNodes).forEach(n=>{try{n.src.disconnect();n.low.disconnect();n.mid.disconnect();n.high.disconnect();if(n.pan)n.pan.disconnect();n.gain.disconnect()}catch{}});
  S.audioNodes={};
  revokeAllBlobs();
  S.mediaMap={};
  if(typeof _ckCacheMap!=='undefined')_ckCacheMap.clear();
  if(typeof _vidThumbCache!=='undefined')_vidThumbCache.clear();
  if(typeof _filmstripCache!=='undefined')_filmstripCache.clear();
  if(typeof _waveCache!=='undefined')_waveCache.clear();
  if(typeof _matteCache!=='undefined')_matteCache.clear();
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
let _cwInited=false;
function initColorWheel(){
  if(_cwInited)return;
  _cwInited=true;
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
function openColor(initVal,cb){initColorWheel();$('#cwHex').value=initVal||'#9b5cff';cwCb=cb;$('#colorModal').classList.remove('hidden')}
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
function audioBufferToWavBlob(buffer){
  const numCh=Math.min(2,buffer.numberOfChannels||1),sr=buffer.sampleRate||44100,len=buffer.length||0;
  const bytesPerSample=2,blockAlign=numCh*bytesPerSample,dataSize=len*blockAlign;
  const ab=new ArrayBuffer(44+dataSize),dv=new DataView(ab);
  const ws=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i))};
  ws(0,'RIFF');dv.setUint32(4,36+dataSize,true);ws(8,'WAVE');ws(12,'fmt ');
  dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,numCh,true);
  dv.setUint32(24,sr,true);dv.setUint32(28,sr*blockAlign,true);dv.setUint16(32,blockAlign,true);dv.setUint16(34,16,true);
  ws(36,'data');dv.setUint32(40,dataSize,true);
  const chs=[];for(let c=0;c<numCh;c++)chs.push(buffer.getChannelData(c));
  let pos=44;
  for(let i=0;i<len;i++)for(let c=0;c<numCh;c++){
    const s=Math.max(-1,Math.min(1,chs[c][i]||0));
    dv.setInt16(pos,s<0?s*0x8000:s*0x7FFF,true);pos+=2;
  }
  return new Blob([ab],{type:'audio/wav'});
}
const _matteCache=new Map();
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
    const clipSpd=clamp(c.speed||1,0.25,4);
    const relT=Math.max(0,S.t-c.start);
    const lt=Math.max(0,(c.sourceOffset||0)+relT*clipSpd);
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
        if(Math.abs(el.currentTime-lt)>0.05)el.currentTime=lt;
        el.playbackRate=clamp(S.speed*clipSpd,0.25,4);
        if(el.paused)el.play().catch(()=>{});
      }else{
        if(!el.paused)el.pause();
        if(active&&!playing)seekMediaEl(el,lt);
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
function rgbToYCbCr(r,g,b){
  return [0.299*r+0.587*g+0.114*b, 128-0.168736*r-0.331264*g+0.5*b, 128+0.5*r-0.418688*g-0.081312*b];
}
function getChromaCanvas(key,el,ow,oh,colStr,tolPct,featherPct=12,spillPct=35,proMode=true){
  if(_ckCacheMap.has(key)){const hit=_ckCacheMap.get(key);_ckCacheMap.delete(key);_ckCacheMap.set(key,hit);return hit}
  const c=document.createElement('canvas');c.width=ow;c.height=oh;
  const x=c.getContext('2d',{willReadFrequently:true});
  x.clearRect(0,0,ow,oh);x.drawImage(el,0,0,ow,oh);
  const img=x.getImageData(0,0,ow,oh),d=img.data;
  const [kr,kg,kb]=parseHexColor(colStr);
  const [,kCb,kCr]=rgbToYCbCr(kr,kg,kb);
  const tol=Math.max(4,Number(tolPct)||38);
  const soft=Math.max(1,Number(featherPct)||12);
  const spill=clamp((Number(spillPct)||0)/100,0,1);
  const isGreen=kg>kr*1.15&&kg>kb*1.15;
  const isBlue=kb>kr*1.15&&kb>kg*1.15;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2];
    let dist=0;
    if(proMode){
      const [,cb,cr]=rgbToYCbCr(r,g,b);
      dist=Math.hypot(cb-kCb,cr-kCr)*1.35;
      // Include luma check for black/white keys
      const satKey=Math.max(kr,kg,kb)-Math.min(kr,kg,kb);
      if(satKey<28)dist=Math.hypot(r-kr,g-kg,b-kb)*0.45;
    }else{
      dist=Math.hypot(r-kr,g-kg,b-kb)*0.4;
    }
    if(dist<=tol){d[i+3]=0}
    else if(dist<tol+soft){d[i+3]=Math.round(d[i+3]*((dist-tol)/soft))}
    if(spill>0&&d[i+3]>0){
      if(isGreen&&g>Math.max(r,b)){const avg=(r+b)*0.5;d[i+1]=Math.round(g-(g-avg)*spill)}
      else if(isBlue&&b>Math.max(r,g)){const avg=(r+g)*0.5;d[i+2]=Math.round(b-(b-avg)*spill)}
    }
  }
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

      // Keyframe interpolation (scale replaces base scale cleanly; supports opacity)
      let kfx=0,kfy=0,kfs=1,kfr=0,kfop=null;
      if(Array.isArray(c.kfs)&&c.kfs.length>=2){
        const srt=[...c.kfs].sort((a,b)=>a.t-b.t);
        const opOf=k=>typeof k.opacity==='number'?k.opacity:(c.opacity??100);
        if(lt<=srt[0].t){kfx=srt[0].x;kfy=srt[0].y;kfs=srt[0].scale/100;kfr=srt[0].rot;kfop=opOf(srt[0])}
        else if(lt>=srt[srt.length-1].t){const z=srt[srt.length-1];kfx=z.x;kfy=z.y;kfs=z.scale/100;kfr=z.rot;kfop=opOf(z)}
        else{const cv4=getClipCurve(c);for(let i=0;i<srt.length-1;i++){const a=srt[i],b=srt[i+1];if(lt>=a.t&&lt<=b.t){const rawU=(lt-a.t)/Math.max(.001,b.t-a.t);const u=evalCubicBezier(cv4[0],cv4[1],cv4[2],cv4[3],rawU);kfx=a.x+(b.x-a.x)*u;kfy=a.y+(b.y-a.y)*u;kfs=(a.scale+(b.scale-a.scale)*u)/100;kfr=a.rot+(b.rot-a.rot)*u;kfop=opOf(a)+(opOf(b)-opOf(a))*u;break}}}
        const baseSc=Math.max(0.001,(c.scale??100)/100);
        const baseOp=Math.max(0.001,(c.opacity??100)/100);
        ax+=kfx-c.x;ay+=kfy-c.y;aSc=(aSc/baseSc)*kfs;ar+=kfr-c.rot;
        if(kfop!==null)aOp=(aOp/baseOp)*(clamp(kfop,0,100)/100);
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
        if(c.mask&&c.mask!=='none'){traceShape(c.mask,bw,bh,c.radius);ctx.clip()}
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
        if(c.cropT||c.cropB||c.cropL||c.cropR){
          ctx.beginPath();ctx.rect(-bw/2+bw*c.cropL/100,-bh/2+bh*c.cropT/100,bw*(1-(c.cropL+c.cropR)/100),bh*(1-(c.cropT+c.cropB)/100));ctx.clip();
        }
        if(c.mask&&c.mask!=='none'){traceShape(c.mask,bw,bh,c.radius);ctx.clip()}
        if(c.bgPill){ctx.fillStyle=c.fill||'rgba(20,10,36,.75)';ctx.beginPath();ctx.roundRect(-bw/2,-bh/2,bw,bh,c.radius);ctx.fill()}
        if(fxGlow>0||c.shadow>0){ctx.shadowColor=fxGlow>0?(c.stroke||'#a855f7'):'rgba(0,0,0,.7)';ctx.shadowBlur=Math.max(fxGlow,c.shadow||0)}
        const tx=c.align==='left'?-bw/2+14:c.align==='right'?bw/2-14:0;
        lines.forEach((l,i)=>{
          const ly=(i-(lines.length-1)/2)*lh;
          if(c.strokeW>0){ctx.strokeStyle=c.stroke;ctx.lineWidth=c.strokeW;ctx.strokeText(l,tx,ly)}
          ctx.fillStyle=c.color||'#fff';ctx.fillText(l,tx,ly);
        });
      }else if(c.kind==='compound'&&Array.isArray(c.children)&&c.children.length){
        const minSt=Math.min(...c.children.map(ch=>ch.start||0));
        const localT=S.t-c.start+minSt;
        let maxW=160,maxH=120;
        ctx.save();
        c.children.forEach(ch=>{
          if(localT<(ch.start||0)||localT>(ch.start||0)+(ch.dur||0))return;
          ctx.save();
          ctx.globalAlpha=clamp((ch.opacity??100)/100,0,1);
          ctx.globalCompositeOperation=ch.blend||'source-over';
          ctx.translate(ch.x||0,ch.y||0);
          ctx.rotate(((ch.rot||0)*Math.PI)/180);
          const cs=(ch.scale??100)/100;ctx.scale((ch.flipH?-1:1)*cs,(ch.flipV?-1:1)*cs);
          if(ch.kind==='shape'){
            traceShape(ch.shape||'roundrect',210,260,ch.radius||24);
            ctx.fillStyle=ch.fill||'rgba(155,92,255,.35)';if(ch.shape==='frame')ctx.fill('evenodd');else ctx.fill();
            if(ch.strokeW>0){ctx.strokeStyle=ch.stroke||'#d6bcff';ctx.lineWidth=ch.strokeW;ctx.stroke()}
            maxW=Math.max(maxW,210*cs);maxH=Math.max(maxH,260*cs);
          }else if(ch.kind==='text'){
            ensureFont(ch.font);ctx.font=`${ch.weight||800} ${ch.size||42}px "${ch.font||'Inter'}",Inter,sans-serif`;
            ctx.textAlign=ch.align||'center';ctx.textBaseline='middle';
            const lines=(ch.text||'').split('\n'),lh=(ch.size||42)*(ch.lineH||1.15);
            lines.forEach((ln,i)=>{const ly=(i-(lines.length-1)/2)*lh;if(ch.strokeW>0){ctx.strokeStyle=ch.stroke;ctx.lineWidth=ch.strokeW;ctx.strokeText(ln,0,ly)}ctx.fillStyle=ch.color||'#fff';ctx.fillText(ln,0,ly)});
            maxW=Math.max(maxW,220*cs);maxH=Math.max(maxH,lines.length*lh*cs+24);
          }else if(ch.kind==='image'||ch.kind==='video'){
            const mel=S.mediaMap[ch.id];
            if(mel){
              const iw=mel.videoWidth||mel.naturalWidth||320,ih=mel.videoHeight||mel.naturalHeight||320;
              const s=Math.min(S.w*.85/iw,S.h*.85/ih),dw=iw*s,dh=ih*s;
              try{ctx.drawImage(mel,-dw/2,-dh/2,dw,dh)}catch{}
              maxW=Math.max(maxW,dw*cs);maxH=Math.max(maxH,dh*cs);
            }
          }
          ctx.restore();
        });
        ctx.restore();
        bw=maxW;bh=maxH;
      }else if(c.kind==='image'||c.kind==='video'){
        const el=S.mediaMap[c.id];
        if(el){
          const iw=el.videoWidth||el.naturalWidth||320,ih=el.videoHeight||el.naturalHeight||320;
          const s=Math.min(S.w*.85/iw,S.h*.85/ih);bw=iw*s;bh=ih*s;
          const mediaT=Math.max(0,(c.sourceOffset||0)+lt*clamp(c.speed||1,0.25,4));
          if(c.kind==='video'&&!S.playing)seekMediaEl(el,mediaT);
          const matteEl=(c.matteActive&&_matteCache.get(c.id))||null;
          const drawSrc=matteEl?matteEl:c.chromaKey?(()=>{
            const ow=Math.max(1,Math.round(bw)),oh=Math.max(1,Math.round(bh));
            const ckKey=`${c.id}|${c.chromaKey}|${c.chromaTol||38}|${c.chromaFeather||12}|${c.chromaSpill||35}|${ow}x${oh}|${c.kind==='video'?Math.round(el.currentTime*15):'img'}`;
            return getChromaCanvas(ckKey,el,ow,oh,c.chromaKey,c.chromaTol||38,c.chromaFeather??12,c.chromaSpill??35,c.chromaPro!==false);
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
function fmtCutTimecode(t){
  const m=Math.floor(t/60),s=Math.floor(t%60),fr=Math.min(S.fps-1,Math.floor((t%1)*(S.fps||30)));
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(fr).padStart(2,'0')}`;
}
let _tlClipEls=new Map();
let _tlCachedH=180;
let _tcEl=null,_phEl=null,_pbEl=null;
function updateCutCue(){const sb=$('#splitBtn');if(!sb)return;const sel=S.clips.find(x=>x.id===S.selId);const cut=sel&&!isClipLocked(sel)?resolveCutTime(sel,S.t):null;sb.classList.toggle('can-cut',!!cut);sb.classList.toggle('cannot-cut',!cut);sb.title=cut?(cut.snapped?`Split (snaps 1fr inside ${cut.edge} edge)`:'Split clip at playhead'):'Select a clip and move playhead over it to split';}
function updateTimecode(){updateCutCue();
  if(!_tcEl)_tcEl=$('#timecode');
  if(!_phEl)_phEl=$('#playhead');
  if(!_pbEl)_pbEl=$('#phBadge');
  if(_tcEl)_tcEl.textContent=fmtTime(S.t);
  const pxPerSec=72*(S.zoom/100);
  if(_phEl){
    _phEl.style.left=(S.t*pxPerSec)+'px';
    _phEl.style.height=_tlCachedH+'px';
  }
  if(_pbEl)_pbEl.textContent=fmtCutTimecode(S.t);
  if(_tlClipEls.size){
    for(let i=0;i<S.clips.length;i++){
      const c=S.clips[i],el=_tlClipEls.get(c.id);
      if(el)el.classList.toggle('ph-hit',S.t>=c.start&&S.t<=c.start+c.dur);
    }
  }
}

/* ====== TIMELINE ====== */
const _vidThumbCache=new Map();
const _filmstripCache=new Map();
const _waveCache=new Map();
const _filmBusy=new Set();
const _waveBusy=new Set();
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
  }catch{}
}
async function generateVideoFilmstrip(c,wPx){
  const vd=S.mediaMap[c.id];
  if(!vd||!vd.src)return;
  const tileW=44,hPx=38,count=clamp(Math.ceil(wPx/tileW),1,28);
  const key=`${c.id}|${(c.sourceOffset||0).toFixed(1)}|${count}`;
  if(_filmstripCache.has(key)||_filmBusy.has(key))return;
  _filmBusy.add(key);
  try{
    const hv=document.createElement('video');
    hv.muted=true;hv.playsInline=true;hv.preload='auto';hv.src=vd.src;
    await new Promise((res,rej)=>{hv.onloadeddata=()=>res();hv.onerror=()=>rej();setTimeout(()=>rej(),4500)});
    const maxD=isFinite(hv.duration)?hv.duration:(c.sourceOffset||0)+c.dur;
    const frames=[];
    for(let i=0;i<count;i++){
      const targetT=clamp((c.sourceOffset||0)+(i/Math.max(1,count))*c.dur,0,Math.max(0,maxD-0.05));
      await new Promise(res=>{
        const done=()=>{hv.onseeked=null;res()};
        hv.onseeked=done;
        try{hv.currentTime=targetT}catch{done()}
        setTimeout(done,350);
      });
      const tc=document.createElement('canvas');tc.width=tileW;tc.height=hPx;
      tc.getContext('2d').drawImage(hv,0,0,tileW,hPx);
      frames.push(tc);
    }
    _filmstripCache.set(key,frames);
    if(_filmstripCache.size>24){const first=_filmstripCache.keys().next().value;_filmstripCache.delete(first)}
    paintFilmstripCanvas(c,wPx,key);
  }catch{}finally{_filmBusy.delete(key)}
}
function paintFilmstripCanvas(c,wPx,key){
  const el=document.querySelector(`.clip[data-cid="${c.id}"] canvas.clip-film-cv`);
  if(!el)return;
  const frames=_filmstripCache.get(key);
  if(!frames||!frames.length)return;
  el.width=Math.max(1,wPx);el.height=38;
  const g=el.getContext('2d');
  const tw=el.width/frames.length;
  frames.forEach((fr,i)=>g.drawImage(fr,i*tw,0,tw+0.5,el.height));
}
async function decodeAudioPeaks(c){
  if(_waveCache.has(c.id)||_waveBusy.has(c.id))return;
  _waveBusy.add(c.id);
  try{
    if(c.kind==='sfx'){
      const s=SFX_LIB[(c.sfxIdx||0)%SFX_LIB.length];
      const sr=16000,len=Math.max(800,Math.floor(Math.max(0.15,s.dur)*sr));
      const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
      if(!OAC)return;
      const oac=new OAC(1,len,sr);
      const osc=oac.createOscillator(),gain=oac.createGain();
      osc.type=s.type;osc.frequency.setValueAtTime(s.freq,0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40,s.freq*0.35),s.dur);
      gain.gain.setValueAtTime(0.01,0);gain.gain.linearRampToValueAtTime(0.9,Math.min(0.03,s.dur*0.2));
      gain.gain.exponentialRampToValueAtTime(0.001,s.dur);
      osc.connect(gain);gain.connect(oac.destination);osc.start(0);osc.stop(s.dur);
      const buf=await oac.startRendering();
      _waveCache.set(c.id,extractPeaksFromBuffer(buf,96));
    }else{
      const rec=await IDB.get(c.id);
      if(!rec||!rec.blob)return;
      const ab=await rec.blob.arrayBuffer();
      const ac=ensureAudioCtx();if(!ac)return;
      const buf=await ac.decodeAudioData(ab.slice(0));
      _waveCache.set(c.id,extractPeaksFromBuffer(buf,240));
    }
    paintWaveCanvas(c);
  }catch{}finally{_waveBusy.delete(c.id)}
}
function extractPeaksFromBuffer(buf,buckets=160){
  const ch=buf.getChannelData(0),step=Math.max(1,Math.floor(ch.length/buckets));
  const peaks=new Float32Array(buckets);
  let max=0.001;
  for(let i=0;i<buckets;i++){
    let m=0,start=i*step;
    for(let j=0;j<step&&start+j<ch.length;j++){const v=Math.abs(ch[start+j]);if(v>m)m=v}
    peaks[i]=m;if(m>max)max=m;
  }
  for(let i=0;i<buckets;i++)peaks[i]=peaks[i]/max;
  return peaks;
}
function paintWaveCanvas(c){
  const cvEl=document.querySelector(`.clip[data-cid="${c.id}"] canvas.clip-wave-cv`);
  const peaks=_waveCache.get(c.id);
  if(!cvEl||!peaks)return;
  const w=Math.max(1,cvEl.clientWidth||parseInt(cvEl.getAttribute('width'),10)||80),h=38;
  cvEl.width=w;cvEl.height=h;
  const g=cvEl.getContext('2d');
  g.clearRect(0,0,w,h);
  g.fillStyle=c.kind==='sfx'?'rgba(253,230,138,0.88)':'rgba(110,231,183,0.85)';
  const mid=h/2,barW=Math.max(2,Math.floor(w/Math.min(peaks.length,Math.max(12,Math.floor(w/3)))));
  const count=Math.max(8,Math.floor(w/barW));
  for(let i=0;i<count;i++){
    const idx=Math.min(peaks.length-1,Math.floor((i/count)*peaks.length));
    const bh=Math.max(2,peaks[idx]*(h-4));
    g.fillRect(i*barW,mid-bh/2,Math.max(1,barW-1),bh);
  }
}
function buildClipPreviewHtml(c,wPx){
  if(c.kind==='text'){
    const bg=c.bgPill?esc(c.fill||'rgba(20,10,36,.85)'):'rgba(10,5,20,.68)';
    return {bg:`<div style="position:absolute;inset:0;background:linear-gradient(90deg,${bg},transparent 75%);opacity:.35;pointer-events:none"></div>`,pillLabel:(c.text||c.name).split('\n')[0].slice(0,22)};
  }
  if(c.kind==='shape'){
    return {bg:`<div style="position:absolute;right:6px;top:50%;transform:translateY(-50%);width:22px;height:22px;opacity:.75;pointer-events:none">${shapePreviewSvg(c.shape,c.fill,c.stroke)}</div>`,pillLabel:c.name||c.shape};
  }
  if(c.kind==='image'){
    const im=S.mediaMap[c.id];
    const src=im&&im.src?`<div class="clip-film">${Array(clamp(Math.ceil(wPx/42),1,14)).fill(`<img src="${esc(im.src)}" alt="">`).join('')}</div>`:'';
    return {bg:src,pillLabel:c.name};
  }
  if(c.kind==='video'){
    return {bg:`<canvas class="clip-film-cv" width="${wPx}" height="38"></canvas>`,pillLabel:c.name};
  }
  return {bg:`<canvas class="clip-wave-cv" width="${wPx}" height="38"></canvas>`,pillLabel:c.name};
}
function getSelectedClips(){
  const ids=new Set(S.selIds&&S.selIds.length?S.selIds:(S.selId?[S.selId]:[]));
  if(S.selId)ids.add(S.selId);
  return S.clips.filter(x=>ids.has(x.id));
}
function renderTimeline(){
  ensureSpareTracks();
  const pxPerSec=72*(S.zoom/100);
  const totalW=Math.max(640,Math.ceil(S.dur*pxPerSec)+140);
  $('#tlLanes').style.width=totalW+'px';
  // Ruler
  let rHtml='';
  for(let s=0;s<=Math.ceil(S.dur)+1;s++){
    rHtml+=`<div class="tl-tick" style="left:${s*pxPerSec}px">${s}s</div>`;
  }
  $('#tlRuler').innerHTML=rHtml;
  // Heads (visual top -> unified sound bottom) with distinct per-layer color accent
  let _vi=0,_si=0;
  const _trColMap=new Map();
  S.tracks.forEach(tr=>{
    const col=getTrackColor(tr,tr.type==='sound'?_si++:_vi++);
    _trColMap.set(tr.id,col);
  });
  const activeTrId=getActiveTrack()?.id||null;
  $('#tlHeads').innerHTML=S.tracks.map(tr=>{
    const col=_trColMap.get(tr.id)||'#a855f7';
    const isAct=tr.id===activeTrId;
    return `
    <div class="tl-hd ${tr.type}${isAct?' active':''}" data-tid="${esc(tr.id)}" role="button" tabindex="0" aria-pressed="${isAct?'true':'false'}" title="Tap to select ${esc(tr.name)} (${tr.type})" style="--layer-c:${col}">
      <span class="tl-hd-name">${esc(tr.name)}</span>
      <span style="display:flex;gap:1px;flex-shrink:0">
        <button data-mv="${esc(tr.id)}" data-dir="-1" aria-label="Move layer up" title="Move layer up">↑</button>
        <button data-mv="${esc(tr.id)}" data-dir="1" aria-label="Move layer down" title="Move layer down">↓</button>
        <button data-eye="${esc(tr.id)}" class="${tr.vis?'':'off'}" aria-label="Toggle track visibility">${tr.type==='sound'?(tr.vis?'🔊':'🔇'):'👁'}</button>
        <button data-lck="${esc(tr.id)}" class="${tr.lock?'':'off'}" aria-label="Toggle track lock">${tr.lock?'🔒':'🔓'}</button>
      </span>
    </div>`;
  }).join('');
  const selectTrackFromHead=tid=>{
    if(!tid)return;
    setActiveTrack(tid,{toast:true});
    const onTr=S.clips.find(c=>c.track===tid&&S.t>=c.start&&S.t<=c.start+c.dur)||S.clips.find(c=>c.track===tid);
    if(onTr&&!S.selectMode){S.selId=onTr.id;S.selIds=[onTr.id];renderFrame();const st=new Set(S.selIds);$$('.clip').forEach(x=>x.classList.toggle('sel',st.has(x.dataset.cid)));updateGroupMergeBtn();}
  };
  $('#tlHeads').querySelectorAll('.tl-hd').forEach(hd=>{
    let _pStart=null,_lastSelAt=0;
    const trigger=()=>{const now=Date.now();if(now-_lastSelAt<250)return;_lastSelAt=now;selectTrackFromHead(hd.dataset.tid);};
    hd.addEventListener('pointerdown',e=>{
      if(e.target.closest('[data-eye],[data-lck],[data-mv]'))return;
      _pStart={x:e.clientX,y:e.clientY};
    });
    hd.addEventListener('pointerup',e=>{
      if(!_pStart||e.target.closest('[data-eye],[data-lck],[data-mv]')){_pStart=null;return;}
      const dist=Math.hypot(e.clientX-_pStart.x,e.clientY-_pStart.y);
      _pStart=null;
      if(dist<10)trigger();
    });
    hd.addEventListener('pointercancel',()=>{_pStart=null;});
    hd.onclick=e=>{
      if(e.target.closest('[data-eye],[data-lck],[data-mv]'))return;
      trigger();
    };
    hd.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();trigger();}};
  });
  $('#tlHeads').querySelectorAll('[data-eye]').forEach(b=>b.onclick=e=>{e.stopPropagation();const t=S.tracks.find(x=>x.id===b.dataset.eye);if(t){t.vis=!t.vis;haptic(8);toast(`${t.name}: ${t.vis?(t.type==='sound'?'unmuted':'visible'):(t.type==='sound'?'muted':'hidden')}`);renderAll()}});
  $('#tlHeads').querySelectorAll('[data-lck]').forEach(b=>b.onclick=e=>{e.stopPropagation();const t=S.tracks.find(x=>x.id===b.dataset.lck);if(t){t.lock=!t.lock;haptic(8);toast(`${t.name}: ${t.lock?'locked':'unlocked'}`);renderAll()}});
  $('#tlHeads').querySelectorAll('[data-mv]').forEach(b=>b.onclick=e=>{e.stopPropagation();moveTrack(b.dataset.mv,Number(b.dataset.dir)||0)});
  const selSet=new Set(S.selIds&&S.selIds.length?S.selIds:(S.selId?[S.selId]:[]));
  if(S.selId&&!S.selectMode)selSet.add(S.selId);
  const rowsEl=$('#tlTrackRows');
  rowsEl.classList.toggle('select-mode',!!S.selectMode);
  // Lanes with Clean Filmstrip/Waveform Canvases + Distinct Kind Colors
  rowsEl.innerHTML=S.tracks.map(tr=>{
    const col=_trColMap.get(tr.id)||'#a855f7';
    const clips=S.clips.filter(c=>c.track===tr.id).map(c=>{
      const wPx=Math.max(32,Math.round(c.dur*pxPerSec));
      const pv=buildClipPreviewHtml(c,wPx);
      const kfHtml=(Array.isArray(c.kfs)&&c.kfs.length)?c.kfs.map(kf=>{
        const pct=clamp((kf.t/Math.max(0.05,c.dur))*100,2,98);
        return `<span class="clip-kf-dot" style="left:${pct.toFixed(1)}%" title="KF ${kf.t.toFixed(1)}s"></span>`;
      }).join(''):'';
      const hidePill=wPx<68?' hidden-sm':'';
      const hitCls=(S.t>=c.start&&S.t<=c.start+c.dur)?' ph-hit':'';
      const grpCls=c.groupId?' grouped':'';
      const cmpCls=c.kind==='compound'?' compound':'';
      const lnkIco=c.linkedVideoId?'<span class="clip-link-ico">🔗</span>':'';
      return `
      <div class="clip ${tr.type} clip-kind-${esc(c.kind)}${selSet.has(c.id)?' sel':''}${hitCls}${grpCls}${cmpCls}" data-cid="${c.id}" style="left:${c.start*pxPerSec}px;width:${wPx}px" title="${esc(c.name)} (${esc(c.track)} · ${esc(c.kind)})">
        ${pv.bg||''}
        <span class="clip-pill-lbl${hidePill}">${lnkIco}${esc(pv.pillLabel||c.name)}</span>
        ${c.groupId?'<span class="clip-grp-dot" title="Grouped"></span>':''}
        ${kfHtml}
        <span class="clip-sel-dot"></span>
        <span class="clip-check">✓</span>
        <div class="h l" data-h="l"></div><div class="h r" data-h="r"></div>
      </div>`;
    }).join('');
    return `<div class="tl-lane ${tr.type}${tr.id===activeTrId?' active':''}" data-tid="${tr.id}" data-lc="1" style="--layer-c:${col}">${clips}</div>`;
  }).join('');
  _tlClipEls=new Map();
  rowsEl.querySelectorAll('.clip').forEach(el=>_tlClipEls.set(el.dataset.cid,el));
  _tlCachedH=Math.max(120,(($('#tlRuler')?.offsetHeight||24)+(rowsEl.scrollHeight||0)));
  rowsEl.querySelectorAll('.tl-lane').forEach(ln=>{
    let _lp=null,_lLast=0;
    const pickLane=e=>{
      if(e.target.closest('.clip'))return;
      const now=Date.now();if(now-_lLast<250)return;_lLast=now;
      const r=ln.getBoundingClientRect();
      let nt=clamp((e.clientX-r.left)/pxPerSec,0,S.dur);
      if(S.snap)nt=clamp(Math.round(nt*10)/10,0,S.dur);
      S.t=nt;
      setActiveTrack(ln.dataset.tid,{toast:true});
      const under=S.clips.find(c=>c.track===ln.dataset.tid&&nt>=c.start&&nt<=c.start+c.dur);
      if(under&&!S.selectMode){
        S.selId=under.id;S.selIds=[under.id];
        $$('.clip').forEach(x=>x.classList.toggle('sel',x.dataset.cid===under.id));
        updateGroupMergeBtn();
      }
      renderFrame();
    };
    ln.addEventListener('pointerdown',e=>{if(e.target.closest('.clip'))return;_lp={x:e.clientX,y:e.clientY};});
    ln.addEventListener('pointerup',e=>{if(!_lp||e.target.closest('.clip')){_lp=null;return;}const d=Math.hypot(e.clientX-_lp.x,e.clientY-_lp.y);_lp=null;if(d<10)pickLane(e);});
    ln.addEventListener('pointercancel',()=>{_lp=null;});
    ln.addEventListener('click',pickLane);
  });
  syncActiveLayerUI();
  updateGroupMergeBtn();
  // Hydrate real video filmstrips & audio/SFX waveforms after DOM paint
  S.clips.forEach(c=>{
    const wPx=Math.max(32,Math.round(c.dur*pxPerSec));
    if(c.kind==='video'){
      const count=clamp(Math.ceil(wPx/44),1,28);
      const key=`${c.id}|${(c.sourceOffset||0).toFixed(1)}|${count}`;
      if(_filmstripCache.has(key))paintFilmstripCanvas(c,wPx,key);
      else generateVideoFilmstrip(c,wPx);
    }else if(c.kind==='audio'||c.kind==='sfx'){
      if(_waveCache.has(c.id))paintWaveCanvas(c);
      else decodeAudioPeaks(c);
    }
  });
  // Cut preview guide on hover + clip drag / trim / multi-select / group move / Audio↔SFX drag
  $('#tlTrackRows').querySelectorAll('.clip').forEach(el=>{
    el.addEventListener('pointermove',e=>{
      if(e.buttons)return;
      let g=el.querySelector('.tl-cut-guide');
      if(!g){g=document.createElement('div');g.className='tl-cut-guide';el.appendChild(g)}
      const r=el.getBoundingClientRect();
      g.style.left=clamp(e.clientX-r.left,1,r.width-1)+'px';
    });
    el.addEventListener('pointerleave',()=>{el.querySelector('.tl-cut-guide')?.remove()});
    el.addEventListener('pointerdown',e=>{
      e.stopPropagation();
      const c=S.clips.find(x=>x.id===el.dataset.cid);if(!c)return;
      const tr=S.tracks.find(t=>t.id===c.track);
      if(tr){S.activeTrack=tr.id;syncActiveLayerUI();}
      if(e.shiftKey||S.selectMode){
        S.selIds=Array.isArray(S.selIds)?S.selIds.slice():[];
        if(S.selId&&!S.selectMode&&!S.selIds.includes(S.selId))S.selIds.push(S.selId);
        if(S.selIds.includes(c.id))S.selIds=S.selIds.filter(id=>id!==c.id);
        else S.selIds.push(c.id);
        S.selId=S.selIds[S.selIds.length-1]||null;
        haptic(8);
        updateGroupMergeBtn();
        renderFrame();
        const activeSet=new Set(S.selIds);
        $$('.clip').forEach(x=>x.classList.toggle('sel',activeSet.has(x.dataset.cid)));
        if(S.selectMode)return;
      }else if(c.groupId){
        S.selIds=S.clips.filter(x=>x.groupId===c.groupId).map(x=>x.id);
        S.selId=c.id;
        updateGroupMergeBtn();
        renderFrame();
        const activeSet=new Set(S.selIds);
        $$('.clip').forEach(x=>x.classList.toggle('sel',activeSet.has(x.dataset.cid)));
      }else{
        S.selIds=[c.id];
        S.selId=c.id;
        updateGroupMergeBtn();
        renderFrame();
        const activeSet=new Set(S.selIds);
        $$('.clip').forEach(x=>x.classList.toggle('sel',activeSet.has(x.dataset.cid)));
      }
      if(tr&&tr.lock)return;
      const mode=e.target.dataset.h||'move';
      const linked=c.groupId?S.clips.filter(x=>x.groupId===c.groupId&&!isClipLocked(x)):[c];
      const oStarts=new Map(linked.map(x=>[x.id,x.start]));
      const oDurs=new Map(linked.map(x=>[x.id,x.dur]));
      const oOffs=new Map(linked.map(x=>[x.id,x.sourceOffset||0]));
      const sx=e.clientX,sy=e.clientY;
      let histSaved=false,dropTrack=null,dragging=false;
      try{el.setPointerCapture(e.pointerId);}catch{}
      const move=ev=>{
        const distX=ev.clientX-sx,distY=ev.clientY-sy;
        if(!dragging&&Math.hypot(distX,distY)<6)return;
        dragging=true;
        const dt=distX/pxPerSec;
        if(!histSaved){snapHist();histSaved=true}
        if(mode==='move'){
          linked.forEach(lc=>{
            let ns=Math.max(0,(oStarts.get(lc.id)||0)+dt);
            if(S.snap)ns=Math.round(ns*10)/10;
            lc.start=ns;
            const lel=document.querySelector(`.clip[data-cid="${lc.id}"]`);
            if(lel)lel.style.left=(lc.start*pxPerSec)+'px';
          });
          $$('.tl-lane').forEach(ln=>ln.classList.remove('drop-over'));
          const hitLane=[...$$('.tl-lane')].find(ln=>{const r=ln.getBoundingClientRect();return ev.clientY>=r.top&&ev.clientY<=r.bottom});
          if(hitLane){
            const tid=hitLane.dataset.tid,targetTr=S.tracks.find(t=>t.id===tid);
            const isAudSfx=(c.kind==='audio'||c.kind==='sfx');
            const compat=targetTr&&!targetTr.lock&&(
              (isAudSfx&&targetTr.type==='sound')||
              (!isAudSfx&&targetTr.type==='visual')
            );
            if(compat&&tid!==c.track){hitLane.classList.add('drop-over');dropTrack=tid}else dropTrack=null;
          }else dropTrack=null;
        }
        else if(mode==='r'){
          linked.forEach(lc=>{
            let nd=Math.max(.3,(oDurs.get(lc.id)||0.3)+dt);
            if(S.snap)nd=Math.max(.3,Math.round(nd*10)/10);
            lc.dur=nd;
            const lel=document.querySelector(`.clip[data-cid="${lc.id}"]`);
            if(lel)lel.style.width=Math.max(22,lc.dur*pxPerSec)+'px';
          });
        }
        else if(mode==='l'){
          linked.forEach(lc=>{
            const os=oStarts.get(lc.id)||0,od=oDurs.get(lc.id)||0.3,oo=oOffs.get(lc.id)||0;
            let d=clamp(dt,-os,od-.3);
            if(S.snap)d=clamp(Math.round((os+d)*10)/10-os,-os,od-.3);
            lc.start=os+d;lc.dur=od-d;lc.sourceOffset=Math.max(0,oo+d);
            const lel=document.querySelector(`.clip[data-cid="${lc.id}"]`);
            if(lel){lel.style.left=(lc.start*pxPerSec)+'px';lel.style.width=Math.max(22,lc.dur*pxPerSec)+'px'}
          });
        }
        recalcDur();
        renderFrame();
      };
      const up=()=>{
        el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);
        $$('.tl-lane').forEach(ln=>ln.classList.remove('drop-over'));
        if(dropTrack){
          const targetTr=S.tracks.find(t=>t.id===dropTrack);
          linked.forEach(lc=>{
            const lcIsSnd=(lc.kind==='audio'||lc.kind==='sfx');
            if(targetTr&&((lcIsSnd&&targetTr.type==='sound')||(!lcIsSnd&&targetTr.type==='visual')))lc.track=dropTrack;
          });
          renderTimeline();
        }
        recalcDur();saveProjDebounced(150);
      };
      el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    });
  });
  updateTimecode();
}
function renderAll(){sizeStage();renderTimeline();renderFrame();saveProjDebounced(120)}

/* ====== PLAYBACK LOOP ====== */
function tick(now){
  if(!S.playing)return;
  const prevT=S.t;
  const dt=Math.min(0.1,Math.max(0,(now-S.lastTick)/1000))*S.speed;S.lastTick=now;
  S.t+=dt;
  let looped=false;
  if(S.t>=S.dur){S.t=0;looped=true}
  S.clips.filter(c=>c.kind==='sfx'&&!c.mute&&isTrackVisible(c.track)&&(c.start>prevT&&c.start<=S.t||(looped&&c.start<=S.t))).forEach(c=>playSfx(c.sfxIdx,c));
  syncAudioNodes(true);
  renderFrame();
  const sc=$('#tlScroll');
  if(sc){
    const pxPerSec=72*(S.zoom/100);
    const phX=S.t*pxPerSec;
    const visRight=sc.scrollLeft+Math.max(120,sc.clientWidth-100);
    if(phX>visRight-48)sc.scrollLeft=Math.max(0,phX-sc.clientWidth*0.65);
    else if(looped)sc.scrollLeft=0;
  }
  S.raf=requestAnimationFrame(tick);
}
function setPlay(on){
  S.playing=on;
  const pb=$('#playBtn');if(pb){pb.textContent=on?'❚❚':'▶';pb.classList.toggle('playing',on)}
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
  if($('#refList'))$('#refList').querySelectorAll('[data-rdel]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.rdel);const item=S.refs[i];if(item&&typeof item==='object'&&item.id)IDB.del('ref_'+item.id);S.refs.splice(i,1);ls.set('ja_refs',S.refs);renderHub();toast('Reference removed')});
  $('#skillList').innerHTML=S.skills.map((s,i)=>`<span class="ref-chip" style="padding:2px 4px 2px 8px;${S.activeSkills.includes(i)?'background:rgba(155,92,255,.35);border-color:var(--acc2)':''}"><button data-sk="${i}" style="font-size:11px;padding:2px 4px;opacity:1">${esc(s.slice(0,26))}</button><button data-skdel="${i}" aria-label="Delete skillset">×</button></span>`).join('');
  $('#skillList').querySelectorAll('[data-sk]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.sk);if(S.activeSkills.includes(i))S.activeSkills=S.activeSkills.filter(x=>x!==i);else S.activeSkills.push(i);ls.set('ja_active_skills',S.activeSkills);renderHub();toast(S.activeSkills.includes(i)?'Skillset active for AI':'Skillset deactivated')});
  $('#skillList').querySelectorAll('[data-skdel]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();const i=Number(btn.dataset.skdel);S.skills.splice(i,1);S.activeSkills=S.activeSkills.filter(x=>x!==i).map(x=>x>i?x-1:x);ls.set('ja_skills',S.skills);ls.set('ja_active_skills',S.activeSkills);renderHub();toast('Skillset deleted')});
  $('#projCount').textContent=`${S.projects.length} saved`;
  $('#projGrid').innerHTML=S.projects.map(p=>`
    <div class="proj-card glass" data-open="${esc(p.id)}">
      <div class="proj-thumb">JA · ${Number(p.fps)||30}fps<span class="proj-badge">${esc((p.ratio||'9:16').split(' ')[0])}</span></div>
      <div class="proj-meta">
        <div style="min-width:0"><b>${esc(p.name)}</b><small>${(p.clips||[]).length} clips · ${esc(p.qual||'1080p')}${(()=>{const tb=(p.clips||[]).reduce((sum,c)=>sum+(Number(c.bytes)||0)+((Array.isArray(c.children)?c.children:[]).reduce((s2,ch)=>s2+(Number(ch.bytes)||0),0)),0);return tb>0?' · '+fmtBytes(tb):''})()}</small></div>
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
    openConfirm({title:'Rename Project',msg:'Enter a new name:',okLabel:'Save',input:p.name,onOk:v=>{if(!v.trim())return;p.name=v.trim();ls.set('ja_projects',S.projects);renderHub();toast('Project renamed')}});
  });
  $('#projGrid').querySelectorAll('[data-pdup]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();const p=S.projects.find(x=>x.id===b.dataset.pdup);if(!p)return;
    const cp=JSON.parse(JSON.stringify(p));cp.id=uid();cp.name=p.name+' Copy';
    (cp.clips||[]).forEach(cl=>{const oldId=cl.id;cl.id=uid();if(cl.kind==='image'||cl.kind==='video'||cl.kind==='audio'){IDB.get(oldId).then(rec=>{if(rec&&rec.blob)IDB.put(cl.id,rec.blob,rec.type,rec.name)})}});
    S.projects.unshift(cp);ls.set('ja_projects',S.projects);renderHub();toast('Project duplicated');
  });
  $('#projGrid').querySelectorAll('[data-pdel]').forEach(b=>b.onclick=e=>{
    e.stopPropagation();const p=S.projects.find(x=>x.id===b.dataset.pdel);if(!p)return;
    openConfirm({title:'Delete Project',msg:`Delete "${p.name}" permanently?`,okLabel:'Delete',danger:true,onOk:()=>{
      const remaining=S.projects.filter(x=>x.id!==p.id);
      const keepIds=new Set(remaining.flatMap(pr=>(pr.clips||[]).flatMap(cl=>[cl.id,...(Array.isArray(cl.children)?cl.children.map(ch=>ch.id):[])])));
      (p.clips||[]).forEach(cl=>{if(!keepIds.has(cl.id))IDB.del(cl.id)});
      if(S.pid===p.id){cleanupProjectMedia();S.pid=null}
      S.projects=remaining;ls.set('ja_projects',S.projects);renderHub();toast('Project & unused media deleted');
    }});
  });
}
async function openProject(id){
  const p=S.projects.find(x=>x.id===id);if(!p)return;
  setPlay(false);
  cleanupProjectMedia();
  S.pid=p.id;S.ratio=p.ratio;S.w=p.w;S.h=p.h;S.fps=p.fps;S.bg=p.bg;S.dur=p.dur;
  const norm=normalizeTracksAndClips(JSON.parse(JSON.stringify(p.tracks||defTracks())),JSON.parse(JSON.stringify(p.clips||[])));
  S.tracks=norm.tracks;
  S.clips=norm.clips;
  S.selId=S.clips[0]?.id||null;S.selIds=S.selId?[S.selId]:[];S.activeTrack=S.clips[0]?.track||S.tracks.find(t=>t.type==='visual')?.id||'L1';S.selectMode=false;S.t=0;S.hist=[];S.fut=[];S.stageZoom=1;
  $('#ratioBtn').textContent=S.ratio+' ▾';
  $('#fpsBtn').textContent=S.fps+' fps';
  $('#bgDot').style.background=S.bg;
  showView('studio');
  await hydrateProjectMedia();
}
async function hydrateProjectMedia(){
  const toLoad=[];
  S.clips.forEach(c=>{
    if((c.kind==='image'||c.kind==='video'||c.kind==='audio')&&!S.mediaMap[c.id])toLoad.push(c);
    if(c.kind==='compound'&&Array.isArray(c.children)){
      c.children.forEach(ch=>{if((ch.kind==='image'||ch.kind==='video'||ch.kind==='audio')&&!S.mediaMap[ch.id])toLoad.push(ch)});
    }
  });
  await Promise.all(toLoad.map(async c=>{
    const rec=await IDB.get(c.id);
    if(rec&&rec.blob){
      const url=trackBlob(c.id,URL.createObjectURL(rec.blob));
      if(c.kind==='image'){const im=new Image();im.onload=renderFrame;im.src=url;S.mediaMap[c.id]=im}
      else if(c.kind==='video'){const vd=document.createElement('video');vd.src=url;vd.playsInline=true;vd.onloadeddata=()=>{renderFrame();extractVideoThumb(c,vd)};S.mediaMap[c.id]=vd}
      else if(c.kind==='audio'){const au=new Audio(url);S.mediaMap[c.id]=au}
    }
  }));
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
  $('#prevClipBtn').onclick=()=>{if(!S.clips.length)return;const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i-1+S.clips.length)%S.clips.length].id;S.selIds=[S.selId];renderAll();openEditSheet(S.editTab)};
  $('#nextClipBtn').onclick=()=>{if(!S.clips.length)return;const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i+1)%S.clips.length].id;S.selIds=[S.selId];renderAll();openEditSheet(S.editTab)};
  $('#editTabs').innerHTML=EDIT_TABS.map(([id,l])=>`<button class="pill ${S.editTab===id?'on':''}" data-et="${id}">${l}</button>`).join('');
  $('#editTabs').querySelectorAll('[data-et]').forEach(b=>b.onclick=()=>openEditSheet(b.dataset.et));
  const b=$('#editBody');b.innerHTML='';
  if(!c){b.innerHTML='<div style="font-size:12px;color:var(--mut);text-align:center;padding:20px">Tap a clip on the timeline first.</div>';$('#editSheet').classList.remove('hidden');$('#studio')?.classList.add('editing-open');sizeStage();renderFrame();return}
  if(isClipLocked(c)){b.innerHTML='<div style="font-size:12px;color:var(--warn);text-align:center;padding:20px">🔒 This track is locked. Unlock it on the timeline to edit.</div>';$('#editSheet').classList.remove('hidden');$('#studio')?.classList.add('editing-open');sizeStage();renderFrame();return}

  if(S.editTab==='transform'){
    gearSlider(b,{label:'Start Time',min:0,max:Math.max(30,S.dur+10),step:.1,value:c.start,unit:'s',onChange:v=>{c.start=v;recalcDur();renderTimeline();renderFrame()}});
    gearSlider(b,{label:'Duration',min:.3,max:Math.max(30,c.dur+15),step:.1,value:c.dur,unit:'s',onChange:v=>{c.dur=v;recalcDur();renderTimeline();renderFrame()}});
    if(c.kind==='video'||c.kind==='audio')gearSlider(b,{label:'Clip Speed (Slow-Mo)',min:.25,max:4,step:.05,value:c.speed||1,unit:'x',onChange:v=>{c.speed=v;syncAudioNodes(S.playing);renderFrame();saveProjDebounced()}});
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
      else{snapHist();const tid=findFreeTrack('visual',S.t,4);const nc=mkClip({track:tid,kind:'shape',name:el.dataset.sh,shape:el.dataset.sh,start:S.t,dur:4,fill:'rgba(155,92,255,.35)',stroke:'#d6bcff',strokeW:2});S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;renderAll();toast('Added shape on '+tid);openEditSheet('crop')}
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
    $('#edTxt').oninput=e=>{c.text=e.target.value;c.name=(e.target.value||'Text').split('\n')[0].slice(0,18);renderFrame();saveProjDebounced(300)};
    gearSlider(b,{label:'Font Size',min:12,max:160,step:1,value:c.size,unit:'px',onChange:v=>{c.size=v;renderFrame()}});
    gearSlider(b,{label:'Line Height',min:.8,max:2.2,step:.05,value:c.lineH,unit:'',onChange:v=>{c.lineH=v;renderFrame()}});
    gearSlider(b,{label:'Glow',min:0,max:60,step:1,value:c.glow,unit:'px',onChange:v=>{c.glow=v;renderFrame()}});
    gearSlider(b,{label:'Stroke',min:0,max:12,step:.5,value:c.strokeW,unit:'px',onChange:v=>{c.strokeW=v;renderFrame()}});
    gearSlider(b,{label:'Letter Spacing',min:-4,max:24,step:1,value:c.trackSp||0,unit:'px',onChange:v=>{c.trackSp=v;renderFrame()}});
    gearSlider(b,{label:'Shadow',min:0,max:50,step:1,value:c.shadow||0,unit:'px',onChange:v=>{c.shadow=v;renderFrame()}});
    const r=document.createElement('div');r.className='row';r.style.margin='8px 0';
    r.innerHTML=`<button class="pill" id="edWt">W:${c.weight} ▾</button><button class="pill" id="edAl">${c.align} ▾</button><button class="pill ${c.bgPill?'on':''}" id="edPill">BG Pill</button><button class="pill" id="edTxtBl">Blend: ${c.blend} ▾</button><input id="fntS" class="inp" style="flex:1;min-width:130px" placeholder="Search ${FONTS.length} fonts...">`;
    b.appendChild(r);
    $('#edWt').onclick=()=>openPicker('Font Weight',[300,400,500,600,700,800,900],c.weight,v=>{c.weight=v;renderFrame();openEditSheet('text')});
    $('#edAl').onclick=()=>openPicker('Alignment',['left','center','right'],c.align,v=>{c.align=v;renderFrame();openEditSheet('text')});
    $('#edPill').onclick=()=>{snapHist();c.bgPill=!c.bgPill;renderFrame();saveProj();openEditSheet('text')};
    $('#edTxtBl').onclick=()=>openPicker('Caption / Text Blend Mode',BLENDS,c.blend,v=>{c.blend=v;renderFrame();saveProj();openEditSheet('text')});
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
    const hasLinked=S.clips.some(x=>x.linkedVideoId===c.id);
    const detBtn=c.kind==='video'?(hasLinked?`<button id="edReattachBtn" class="pill acc">🔗 Merge Sound Back</button>`:`<button id="edDetachBtn" class="pill acc">🔊 Extract Audio to Sound Layer</button>`):(c.linkedVideoId?`<button id="edReattachBtn" class="pill acc">🔗 Merge Back to Video</button>`:'');
    mRow.innerHTML=`<button id="edMuteBtn" class="pill ${c.mute?'danger on':''}">${c.mute?'🔇 Muted':'🔊 Mute Clip'}</button>${detBtn}`;
    b.appendChild(mRow);
    $('#edMuteBtn').onclick=()=>{snapHist();c.mute=!c.mute;syncAudioNodes(S.playing);openEditSheet('audio');toast(c.mute?'Clip muted':'Clip unmuted')};
    if($('#edDetachBtn'))$('#edDetachBtn').onclick=()=>{extractVideoAudio(c);openEditSheet('audio')};
    if($('#edReattachBtn'))$('#edReattachBtn').onclick=()=>{reattachVideoAudio(c);openEditSheet('audio')};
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
      S.clips.push(mkClip({track:findFreeTrack('sound',S.t,Math.max(.5,SFX_LIB[idx].dur*2)),kind:'sfx',name:SFX_LIB[idx].n,start:S.t,dur:Math.max(.5,SFX_LIB[idx].dur*2),sfxIdx:idx}));
      renderAll();toast(`Added ${SFX_LIB[idx].n}`);
    });
  }
  else if(S.editTab==='anim'){
    renderGraphEditor(b,c);
    const kr=document.createElement('div');kr.className='row';kr.style.marginBottom='8px';
    kr.innerHTML=`<button id="kfAddBtn" class="pill pri">◆ Add Keyframe (${(c.kfs||[]).length})</button><button id="kfClrBtn" class="pill danger">Clear KFs</button><button id="kfCopyCmdBtn" class="pill">Copy Cmd</button>`;
    b.appendChild(kr);
    $('#kfCopyCmdBtn').onclick=()=>{const cv4=getClipCurve(c).map(n=>Number(n).toFixed(2)).join(' ');const kt=clamp(S.t-c.start,0,c.dur).toFixed(2);copyText(`keyframe x=${Math.round(c.x)} y=${Math.round(c.y)} scale=${Math.round(c.scale)} rot=${Math.round(c.rot)} opacity=${Math.round(c.opacity??100)} at ${kt}s; curve ${cv4}`)};
    if(Array.isArray(c.kfs)&&c.kfs.length){
      const kl=document.createElement('div');kl.className='row';kl.style.marginBottom='10px';
      const sorted=[...c.kfs].map((kf,idx)=>({kf,idx})).sort((a,b)=>a.kf.t-b.kf.t);
      kl.innerHTML=sorted.map(({kf,idx})=>`<span class="kf-chip" data-kfseek="${idx}"><span>◆ ${kf.t.toFixed(1)}s</span><button data-kfdel="${idx}" aria-label="Delete keyframe">×</button></span>`).join('');
      b.appendChild(kl);
      kl.querySelectorAll('[data-kfseek]').forEach(el=>el.onclick=e=>{if(e.target.closest('[data-kfdel]'))return;const kf=c.kfs[Number(el.dataset.kfseek)];if(kf){S.t=clamp(c.start+kf.t,0,S.dur);renderFrame()}});
      kl.querySelectorAll('[data-kfdel]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();snapHist();c.kfs.splice(Number(btn.dataset.kfdel),1);renderFrame();openEditSheet('anim');toast('Keyframe removed')});
    }
    $('#kfAddBtn').onclick=()=>{snapHist();c.kfs=c.kfs||[];c.kfs.push({t:clamp(S.t-c.start,0,c.dur),x:c.x,y:c.y,scale:c.scale,rot:c.rot,opacity:c.opacity??100});toast('Keyframe added');openEditSheet('anim')};
    $('#kfClrBtn').onclick=()=>{snapHist();c.kfs=[];toast('Keyframes cleared');openEditSheet('anim')};
    gearSlider(b,{label:'Duration',min:.1,max:3,step:.1,value:c.animDur,unit:'s',onChange:v=>{c.animDur=v;S.t=c.start;renderFrame()}});
    const ag=document.createElement('div');ag.className='lib-grid';
    ag.innerHTML=ANIMS.map(a=>`<button class="lib-card ${c.anim===a?'on':''}" data-an="${a}">${a}</button>`).join('');
    b.appendChild(ag);
    ag.querySelectorAll('[data-an]').forEach(el=>el.onclick=()=>{c.anim=el.dataset.an;S.t=c.start+.15;renderFrame();toast(c.anim);openEditSheet('anim')});
  }
  $('#editSheet').classList.remove('hidden');$('#studio')?.classList.add('editing-open');sizeStage();renderFrame();
}

/* ====== COMMAND ENGINE (3-TIER: EXACT → FUZZY TYPO ≤2 → NL INTENT) ====== */
function splitCommands(raw){
  const cleaned=String(raw||'').replace(/```[a-z0-9_-]*\r?\n?/gi,'').replace(/```/g,'');
  const out=[];let cur='',q=null;
  const pushLine=s=>{
    let ln=s.trim();
    if(!ln||ln.startsWith('#')||ln.startsWith('//'))return;
    ln=ln.replace(/^\d+[.)]\s+/,'').replace(/^[-*•]\s+/,'').trim();
    if(!ln||ln.startsWith('#')||ln.startsWith('//'))return;
    out.push(ln);
  };
  for(let i=0;i<cleaned.length;i++){
    const ch=cleaned[i];
    if((ch==='"'||ch==="'")&&cleaned[i-1]!=='\\'){q=q===ch?null:(!q?ch:q);cur+=ch}
    else if(!q&&(ch==='\n'||ch==='\r'||ch===';')){pushLine(cur);cur=''}
    else cur+=ch;
  }
  pushLine(cur);
  return out;
}
function levenshtein(a,b){
  const m=a.length,n=b.length;
  if(!m)return n;if(!n)return m;
  const dp=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);
  for(let j=1;j<=n;j++)dp[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){
    const cost=a[i-1]===b[j-1]?0:1;
    dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+cost);
  }
  return dp[m][n];
}
const CMD_VERBS=['add','ratio','bg','fps','speed','split','delete','duplicate','clear','clip','seek','play','pause','undo','redo','export','backup','hub','auth','logout','profile','new','open','rename','save','fit','canvas','next','prev','select','track','captions','graph','edit','ai','agent','start','duration','offset','shape','feather','lineheight','strokecolor','chroma','keyframe','easing','curve','isolate','text','font','color','size','move','scale','rotate','tiltx','tilty','opacity','flip','blend','crop','mask','radius','lut','fx','transition','audio','anim','volume','mute','weight','align','spacing','shadow','glow','stroke','pill','fill','bright','contrast','sat','hue','blur','vignette','trin','trout','trdur','fadein','fadeout','pan','eq','snap','zoom','unit','reset','group','ungroup','merge','layer','drive','copy','ref'];
const CMD_SYNONYMS={del:'delete',rm:'delete',remove:'delete',dup:'duplicate',copy:'duplicate',sz:'size',sc:'scale',rot:'rotate',op:'opacity',vol:'volume',tr:'transition',kf:'keyframe',col:'color',bgcol:'bg',bgkey:'chroma',sp:'speed',mov:'move',pos:'move',bigger:'scale',smaller:'scale'};
function normalizeCommandTier(line){
  const t=String(line||'').trim();
  const l=t.toLowerCase();
  if(!t)return {cmd:t,tier:'exact',note:''};
  // Tier 3: Natural-language intent mapper
  const nlRules=[
    [/^(make|set)\s+(the\s+)?(title|text|clip|it)\s+bigger$/i,'scale 125'],
    [/^(make|set)\s+(the\s+)?(title|text|clip|it)\s+smaller$/i,'scale 80'],
    [/^center(\s+it|\s+the\s+clip|\s+the\s+text)?$/i,'move 0 0'],
    [/^(remove|hide)\s+(the\s+)?(green\s+)?background$/i,'chroma pro #00ff00 38 14 40'],
    [/^(auto\s+)?captions?$/i,'ai captions auto'],
    [/^(separate|split)\s+(vocals|stems|voice\s+and\s+music)$/i,'ai stems'],
    [/^add\s+(a\s+)?whoosh(\s+sound)?$/i,'add sfx whoosh'],
    [/^add\s+(a\s+)?pop(\s+sound)?$/i,'add sfx pop'],
    [/^add\s+(a\s+)?(boom|impact)(\s+sound)?$/i,'add sfx impact'],
    [/^split\s+(everything|all\s+clips|all\s+layers)$/i,'split all'],
    [/^sync\s+(to\s+)?(google\s+)?drive$/i,'drive sync'],
    [/^connect\s+(google\s+)?drive$/i,'drive connect'],
    [/^merge(\s+selected)?$/i,'merge clips'],
    [/^move\s+(it\s+)?up(\s+a\s+layer)?$/i,'layer up'],
    [/^move\s+(it\s+)?down(\s+a\s+layer)?$/i,'layer down']
  ];
  for(const [re,mapped] of nlRules){
    if(re.test(t))return {cmd:mapped,tier:'nl',note:`[NL → ${mapped}]`};
  }
  const firstWord=l.split(/\s+/)[0];
  if(CMD_VERBS.includes(firstWord)||firstWord==='on'||firstWord==='all')return {cmd:t,tier:'exact',note:''};
  // Tier 2: Synonym or Levenshtein <= 2 typo correction
  if(CMD_SYNONYMS[firstWord]){
    const fixed=CMD_SYNONYMS[firstWord]+t.slice(firstWord.length);
    return {cmd:fixed,tier:'fuzzy',note:`[synonym → ${fixed}]`};
  }
  let best='',bestD=3;
  for(const v of CMD_VERBS){
    const d=levenshtein(firstWord,v);
    if(d<bestD){bestD=d;best=v}
  }
  if(best&&bestD<=2){
    const fixed=best+t.slice(firstWord.length);
    return {cmd:fixed,tier:'fuzzy',note:`[typo "${firstWord}" → "${best}"]`};
  }
  return {cmd:t,tier:'exact',note:''};
}
function matchPreset(list,query,defaultSuffix='Mid'){
  const q=String(query||'').trim().toLowerCase();
  if(!q)return null;
  const exact=list.find(x=>x.n.toLowerCase()===q);
  if(exact)return exact;
  const defMatch=list.find(x=>x.n.toLowerCase()===`${q} ${defaultSuffix.toLowerCase()}`);
  if(defMatch)return defMatch;
  const altDef=list.find(x=>x.n.toLowerCase()===`${q} pro`||x.n.toLowerCase()===`${q} smooth`||x.n.toLowerCase()===`${q} mid`);
  if(altDef)return altDef;
  const pref=list.find(x=>x.n.toLowerCase().startsWith(q+' ')||x.n.toLowerCase().startsWith(q));
  if(pref)return pref;
  return list.find(x=>x.n.toLowerCase().includes(q))||null;
}
/* ====== BUILT-IN NATURAL LANGUAGE -> COMMAND INTELLIGENCE (ZERO API KEY) ====== */
const NL_COLOR_MAP={white:'#ffffff',black:'#000000',red:'#ef4444',blue:'#3b82f6',green:'#22c55e',yellow:'#facc15',gold:'#fbbf24',purple:'#a855f7',violet:'#8b5cf6',pink:'#ec4899',cyan:'#06b6d4',teal:'#14b8a6',orange:'#f97316',lavender:'#d6bcff',gray:'#9ca3af',grey:'#9ca3af'};
function isDirectCommandLine(t){
  const l=String(t||'').trim().toLowerCase();
  if(!l)return false;
  const fw=l.split(/\s+/)[0];
  if(fw==='on'||fw==='all')return true;
  if(CMD_VERBS.includes(fw)){
    // Guard against conversational sentences starting with verbs like "add a big bold title saying ..."
    if(fw==='add'&&!/^add\s+(text|shape|sfx|track)\b/i.test(l))return false;
    if(fw==='move'&&!/^move\s+(-?\d|layer\b)/i.test(l))return false;
    if(fw==='scale'&&!/^scale\s+\d/i.test(l))return false;
    if(fw==='size'&&!/^size\s+\d/i.test(l))return false;
    if(fw==='speed'&&!/^speed\s+[\d.]/i.test(l))return false;
    if(fw==='color'&&!/^color\s+(#|rgb|hsl)/i.test(l))return false;
    if(fw==='bg'&&!/^bg\s+(#|rgb|hsl|linear-gradient|radial-gradient)/i.test(l))return false;
    if(fw==='rename'&&!/^rename\s+(project\b|"|')/i.test(l))return false;
    if(fw==='open'&&!/^open\s+project\b/i.test(l))return false;
    if(fw==='new'&&!/^new\s+project\b/i.test(l))return false;
    if(fw==='save'&&!/^save\s+frame\b/i.test(l))return false;
    if(fw==='copy'&&!/^copy\s+(debug|ai prompt)\b/i.test(l))return false;
    return true;
  }
  return false;
}
function parseNaturalClause(clause){
  const t=String(clause||'').trim().replace(/[.!?]+$/,'').trim();
  const l=t.toLowerCase();
  if(!t)return [];
  const cmds=[];
  // Project / Ratio / Export / UI
  if(/\b(9\s*:\s*16|reel|reels|tiktok|shorts?|vertical)\b/.test(l))cmds.push('ratio 9:16');
  else if(/\b(16\s*:\s*9|youtube|landscape|widescreen)\b/.test(l))cmds.push('ratio 16:9');
  else if(/\b(1\s*:\s*1|square)\b/.test(l))cmds.push('ratio 1:1');
  else if(/\b(4\s*:\s*5|portrait|instagram post)\b/.test(l))cmds.push('ratio 4:5');
  else if(/\b(21\s*:\s*9|cinema|ultrawide)\b/.test(l))cmds.push('ratio 21:9');
  const fpsM=l.match(/\b(24|25|30|48|50|60|120)\s*fps\b/);
  if(fpsM)cmds.push(`fps ${fpsM[1]}`);
  if(/\bexport\b.*\bmp4\b|\bsave\b.*\bvideo\b/.test(l))cmds.push('export mp4');
  else if(/\bexport\b.*\bwebm\b/.test(l))cmds.push('export webm');
  else if(/\bexport\b.*\b(png|frame|image|screenshot)\b|\bsave\s+(this\s+)?frame\b/.test(l))cmds.push('export png');
  else if(/\bexport\b.*\b(srt|subtitles?|captions?)\b/.test(l))cmds.push('export srt');
  else if(/\bexport\b.*\bzip\b|\bbackup\b/.test(l))cmds.push('export zip');
  else if(/\bexport\b.*\bjson\b/.test(l))cmds.push('export json');
  if(/\bopen\b.*\b(edit|editor|inspector)\b|\bedit\s+(this\s+)?(video|clip)\b/.test(l))cmds.push('edit transform');
  if(/\bopen\b.*\b(eq|equalizer)\b/.test(l))cmds.push('ai eq');
  if(/\bopen\b.*\bgraph\b/.test(l))cmds.push('graph open');
  if(/\b(auto\s*captions?|transcribe|generate\s+captions?|add\s+auto\s+subtitles?)\b/.test(l))cmds.push('ai captions auto');
  // Add captions with text
  const capSayM=t.match(/(?:add|create|put|make)\s+(?:a\s+)?(?:captions?|subtitles?)\s+(?:saying|reading|with\s+text|that\s+says|:)?\s*(?:"([^"]+)"|'([^']+)'|(.+))/i);
  if(capSayM&&!/\bauto\b/i.test(l)){
    const cTxt=(capSayM[1]||capSayM[2]||capSayM[3]||'').trim();
    if(cTxt)cmds.push(`captions "${cTxt.replace(/"/g,"'")}"`);
  }
  // Add text / title
  const txtAddM=t.match(/(?:add|create|put|insert|write|make)\s+(?:a\s+)?(?:(?:big|bold|small|cool|glowing|neon|centered|white|purple|red|gold|yellow)\s+)*(?:text|title|heading|headline|overlay|label)(?:\s+overlay)?\s+(?:saying|reading|called|titled|with\s+text|that\s+says|:)\s*(?:"([^"]+)"|'([^']+)'|([^,.;]+?)(?=\s+(?:in|with|using|font|color|size|at|on|and|then)\b|$))/i);
  if(txtAddM){
    const rawTxt=(txtAddM[1]||txtAddM[2]||txtAddM[3]||'Title').trim();
    cmds.push(`add text "${rawTxt.replace(/"/g,"'")}"`);
  }else if(/\b(add|create|put|insert)\s+(?:a\s+)?(?:(?:big|bold|new)\s+)*(?:text|title|heading)\b/i.test(l)){
    const qm=t.match(/"([^"]+)"|'([^']+)'/);
    if(qm)cmds.push(`add text "${(qm[1]||qm[2]).replace(/"/g,"'")}"`);
    else if(!txtAddM)cmds.push('add text "TITLE"');
  }
  // Add shape
  const shAddM=l.match(/\b(?:add|create|put|insert)\s+(?:a\s+)?(?:shape\s+)?(rect|roundrect|circle|ellipse|triangle|diamond|pentagon|hexagon|octagon|star|heart|arrow|badge|pill|frame|cross)\b/);
  if(shAddM)cmds.push(`add shape ${shAddM[1]}`);
  // Add SFX
  const sfxM=l.match(/\b(?:add|put|drop|play)\s+(?:a\s+)?(?:sfx\s+|sound\s+effect\s+)?(whoosh|riser|impact|click|pop|boom|ding|swish|glitch|swoosh|sub drop|laser|snap|shutter|blip|pulse|bell|swipe|spark|chime)\b/);
  if(sfxM)cmds.push(`add sfx ${sfxM[1]}`);
  // Font
  const fontHit=FONTS.find(f=>{const fl=f.toLowerCase();return l.includes(fl+' font')||l.includes('font '+fl)||l.includes('in '+fl)||l.includes('using '+fl)});
  if(fontHit)cmds.push(`font ${fontHit}`);
  // Text size / weight / align / glow / shadow / stroke / pill
  const szM=l.match(/\b(?:size|font\s*size)\s+(?:to\s+|of\s+)?(\d{2,3})\b/);
  if(szM)cmds.push(`size ${szM[1]}`);
  if(/\b(?:make\s+(?:it|the\s+text|title)?\s*)?bold\b/.test(l)&&!/\b(lut|cinema|drama|punch)\b/.test(l))cmds.push('weight 800');
  if(/\balign\s+(left|center|right)\b/.test(l))cmds.push(`align ${l.match(/\balign\s+(left|center|right)\b/)[1]}`);
  const glM=l.match(/\bglow\s*(?:to|of)?\s*(\d{1,2})\b/);
  if(glM)cmds.push(`glow ${glM[1]}`);else if(/\bglow\b/.test(l)&&!/\b(no|remove|off|disable)\s+(?:the\s+)?glow\b/.test(l))cmds.push('glow 28');
  if(/\bno\s+glow\b|\bremove\s+glow\b/.test(l))cmds.push('glow 0');
  const shdM=l.match(/\bshadow\s*(?:to|of)?\s*(\d{1,2})\b/);
  if(shdM)cmds.push(`shadow ${shdM[1]}`);else if(/\b(add|with)\s+(?:a\s+)?shadow\b/.test(l))cmds.push('shadow 22');
  const strM=l.match(/\b(?:stroke|outline)\s*(?:width)?\s*(\d{1,2})\b/);
  if(strM)cmds.push(`stroke ${strM[1]}`);else if(/\b(add|with)\s+(?:a\s+)?(?:stroke|outline)\b/.test(l))cmds.push('stroke 3');
  if(/\b(?:with|add|enable|turn\s+on)\s+(?:a\s+)?(?:text\s+)?(?:background\s+)?pill\b/.test(l))cmds.push('pill on');
  if(/\b(?:no|remove|disable|turn\s+off)\s+(?:the\s+)?(?:background\s+)?pill\b/.test(l))cmds.push('pill off');
  // Colors (hex or named)
  const hexM=t.match(/#[0-9a-f]{3,6}\b/i);
  if(/\b(?:background|bg)\b/.test(l)&&!/\b(remove|green|pill)\b/.test(l)){
    if(hexM)cmds.push(`bg ${hexM[0]}`);
    else{const cn=Object.keys(NL_COLOR_MAP).find(k=>new RegExp('\\b'+k+'\\b').test(l));if(cn)cmds.push(`bg ${NL_COLOR_MAP[cn]}`)}
  }else if(/\b(?:color|colour)\b/.test(l)||(/\b(?:white|black|red|blue|green|yellow|gold|purple|violet|pink|cyan|teal|orange|lavender)\b/.test(l)&&cmds.some(c=>c.startsWith('add text')))){
    if(hexM)cmds.push(`color ${hexM[0]}`);
    else{const cn=Object.keys(NL_COLOR_MAP).find(k=>new RegExp('\\b'+k+'\\b').test(l)&&!(k==='green'&&/green\s*screen/.test(l)));if(cn)cmds.push(`color ${NL_COLOR_MAP[cn]}`)}
  }
  // Background removal / chroma
  if(/\b(remove|delete|clear|hide|take\s+out)\s+(?:the\s+)?(?:green\s*screen|green\s+background|background|bg)\b/.test(l))cmds.push('chroma pro #00ff00 38 14 40');
  if(/\b(turn\s+off|disable)\s+(?:chroma|green\s*screen)\b/.test(l))cmds.push('chroma off');
  // Transform: scale, move, rotate, tilt, opacity, flip, crop, mask, radius
  const scM=l.match(/\b(?:scale|zoom\s+in|resize|size\s+up)\s+(?:(?:it|this|the|clip|text|to|by)\s+)*(\d{2,3})\s*%?\b/);
  if(scM)cmds.push(`scale ${scM[1]}`);
  else if(/\b(bigger|larger|enlarge|zoom\s+in)\b/.test(l))cmds.push('scale 125');
  else if(/\b(smaller|shrink|zoom\s+out)\b/.test(l))cmds.push('scale 80');
  if(/\bcenter(?:\s+it|\s+the\s+clip|\s+the\s+text|\s+title)?\b/.test(l))cmds.push('move 0 0');
  const rotM=l.match(/\brotate\s*(?:it|by|to)?\s*(-?\d+(?:\.\d+)?)\s*(?:deg|degrees|°)?\b/);
  if(rotM)cmds.push(`rotate ${rotM[1]}`);
  const opM=l.match(/\bopacity\s*(?:to|at)?\s*(\d{1,3})\s*%?\b/);
  if(opM)cmds.push(`opacity ${opM[1]}`);
  else if(/\b(semi[\s-]?transparent|half\s+opacity|see\s+through)\b/.test(l))cmds.push('opacity 50');
  else if(/\bfully\s+opaque\b/.test(l))cmds.push('opacity 100');
  if(/\bflip\s+(?:it\s+)?(?:horizontally|horiz|h|mirror)\b/.test(l))cmds.push('flip h');
  if(/\bflip\s+(?:it\s+)?(?:vertically|vert|v)\b/.test(l))cmds.push('flip v');
  const maskM=l.match(/\bmask\s+(circle|ellipse|roundrect|diamond|triangle|hexagon|star|heart|inset|none)\b/);
  if(maskM)cmds.push(`mask ${maskM[1]}`);
  const radM=l.match(/\b(?:round(?:ed)?\s+corners?|corner\s+radius|radius)\s*(?:to|of)?\s*(\d{1,3})\b/);
  if(radM)cmds.push(`radius ${radM[1]}`);
  const cropM=l.match(/\bcrop\s+(\d{1,2})\s*%?\b/);
  if(cropM&&!/\bcrop\s+\d+\s+\d+\s+\d+\s+\d+\b/.test(l)){const v=cropM[1];cmds.push(`crop ${v} ${v} ${v} ${v}`)}
  // Color & FX
  const lutHit=LUT_BASES.find(b=>{const bl=b.toLowerCase();if(bl==='fade')return /\b(fade\s+lut|fade\s+look|fade\s+grade|lut\s+fade)\b/.test(l);return new RegExp('\\b'+bl+'\\b').test(l)});
  if((lutHit&&!/\b(warm|cool|purple)\b/.test(l))||/\b(cinematic|film\s+look|color\s+grad|teal\s+orange|moody|noir|black\s+and\s+white|vintage|kodak|fuji|sepia|cyber)\b/.test(l)){
    const key=/black\s+and\s+white/.test(l)?'Noir':/cinematic|film\s+look/.test(l)?'Cinema':(lutHit||'Cinema');
    cmds.push(`lut ${key.toLowerCase()} pro`);
  }
  const brM=l.match(/\bbright(?:er|ness)?\s*(?:to|by)?\s*(\d{2,3})\s*%?\b/);
  if(brM)cmds.push(`bright ${brM[1]}`);else if(/\bbrighter\b|\bmore\s+bright\b/.test(l))cmds.push('bright 125');else if(/\bdarker\b|\bless\s+bright\b/.test(l))cmds.push('bright 80');
  const ctM=l.match(/\bcontrast\s*(?:to|by)?\s*(\d{2,3})\s*%?\b/);
  if(ctM)cmds.push(`contrast ${ctM[1]}`);else if(/\bmore\s+contrast\b|\bpunchier\b/.test(l))cmds.push('contrast 125');
  const saM=l.match(/\bsat(?:uration|urated)?\s*(?:to|by)?\s*(\d{1,3})\s*%?\b/);
  if(saM)cmds.push(`sat ${saM[1]}`);else if(/\bmore\s+saturated\b|\bvivid\b|\bvibrant\b/.test(l))cmds.push('sat 135');else if(/\bdesaturat/.test(l))cmds.push('sat 40');
  const blM=l.match(/\bblur\s*(?:to|of|by)?\s*(\d{1,2})\b/);
  if(blM)cmds.push(`blur ${blM[1]}`);else if(/\b(?:add|make\s+it)\s+(?:a\s+)?blur(?:ry)?\b/.test(l))cmds.push('blur 5');
  const vgM=l.match(/\bvignette\s*(?:to|of)?\s*(\d{1,3})\s*%?\b/);
  if(vgM)cmds.push(`vignette ${vgM[1]}`);else if(/\b(?:add|with)\s+(?:a\s+)?(?:little\s+)?vignette\b/.test(l))cmds.push('vignette 35');
  // Animation & Transitions & Easing
  const animHit=ANIMS.find(a=>a!=='none'&&new RegExp('\\b'+a.replace('-','[\\s-]')+'(?:\\s+anim(?:ation)?)?\\b').test(l));
  if(animHit&&!(animHit==='fade'&&/\bfade\s*(in|out)\b/.test(l))&&!cmds.some(c=>c.startsWith('add sfx'))&&(/\banim|\bbounce|\bslide|\bglitch|\bspin|\bpulse|\bpop|\bzoom|\bfade/.test(l)))cmds.push(`anim ${animHit}`);
  if(/\bfade\s*in\b/.test(l))cmds.push('fadein 0.5');
  if(/\bfade\s*out\b/.test(l))cmds.push('fadeout 0.5');
  const easHit=EASING_PRESETS.find(e=>l.includes(e.n.toLowerCase())||l.includes(e.id));
  if(easHit&&/\beas|smooth|snappy|spring|overshoot|dramatic\b/.test(l))cmds.push(`easing ${easHit.id}`);
  // Timeline & Audio
  if(/\bsplit\s+(?:everything|all\s+clips|all\s+layers|all)\b/.test(l))cmds.push('split all');
  else if(/\b(?:split|cut)\s+(?:here|at\s+playhead|the\s+clip|this\s+clip|video)?\b/.test(l)&&!/\b(left|right)\b/.test(l))cmds.push('split');
  if(/\b(?:delete|trim|cut|remove)\s+(?:the\s+)?left\b/.test(l))cmds.push('delete left');
  if(/\b(?:delete|trim|cut|remove)\s+(?:the\s+)?right\b/.test(l))cmds.push('delete right');
  if(/\b(?:duplicate|clone)\s*(?:this|the\s+clip|clip)?\b/.test(l))cmds.push('duplicate');
  if(/\b(?:delete|remove)\s+(?:this|the\s+selected|the)?\s*clip\b/.test(l))cmds.push('delete');
  if(/\bundo\b/.test(l))cmds.push('undo');
  if(/\bredo\b/.test(l))cmds.push('redo');
  if(/\b(?:un)?mute\b/.test(l))cmds.push('mute');
  const volM=l.match(/\bvolume\s*(?:to|at|up\s+to|down\s+to)?\s*(\d{1,3})\s*%?\b/);
  if(volM)cmds.push(`volume ${volM[1]}`);
  else if(/\blouder\b|\bturn\s+(?:it\s+)?up\b/.test(l))cmds.push('volume 150');
  else if(/\bquieter\b|\bsofter\b|\bturn\s+(?:it\s+)?down\b/.test(l))cmds.push('volume 40');
  const spdM=l.match(/\b(?:speed|play\s+at)\s*(?:to|at)?\s*([\d.]+)\s*x?\b/);
  if(spdM)cmds.push(`speed ${spdM[1]}`);
  else if(/\b(?:faster|speed\s+up)\b/.test(l))cmds.push('speed 1.5');
  else if(/\b(?:slower|slow\s+mo|slow\s+motion|slow\s+down)\b/.test(l))cmds.push('clip speed 0.5');
  const seekM=l.match(/\b(?:seek|jump|go)\s+(?:to\s+)?([\d.]+)\s*s(?:ec(?:onds?)?)?\b/);
  if(seekM)cmds.push(`seek ${seekM[1]}`);
  if(/^\s*play\b|\bstart\s+playing\b/.test(l))cmds.push('play');
  if(/^\s*pause\b|\bstop\s+playing\b/.test(l))cmds.push('pause');
  if(/\bclear\s+(?:all\s+)?keyframes?\b|\bremove\s+(?:all\s+)?keyframes?\b/.test(l))cmds.push('keyframe clear');
  else if(/\badd\s+(?:a\s+)?keyframe\b/.test(l))cmds.push('keyframe');
  if(/\b(?:separate|split)\s+(?:vocals|stems|voice\s+and\s+music)\b/.test(l))cmds.push('ai stems');
  if(/\bisolate\s+voice\b|\bboost\s+voice\b|\bcleaner\s+voice\b/.test(l))cmds.push('isolate voice');
  if(/\bmove\s+(?:it\s+)?up\s+(?:a\s+)?layer\b/.test(l))cmds.push('layer up');
  if(/\bmove\s+(?:it\s+)?down\s+(?:a\s+)?layer\b/.test(l))cmds.push('layer down');
  if(/\bmerge(\s+selected|\s+clips)?\b/.test(l))cmds.push('merge clips');
  if(/\bunmerge\b|\bungroup\b/.test(l))cmds.push('unmerge');
  return [...new Set(cmds)];
}
function smartExpandInputToCommands(raw){
  const lines=splitCommands(raw);
  const out=[];const notes=[];
  lines.forEach(ln=>{
    if(isDirectCommandLine(ln)){out.push(ln);return}
    // Check single-line NL rules first
    const directNl=normalizeCommandTier(ln);
    if(directNl.tier==='nl'){out.push(directNl.cmd);notes.push(`"${ln}" → ${directNl.cmd}`);return}
    // Multi-clause conversational decomposition (split on "then", ",", "and also", etc. outside quotes)
    const parts=ln.split(/(?:\bthen\b|\band\s+then\b|,\s+(?=(?:add|make|set|put|change|turn|rotate|move|scale|crop|blur|fade|cut|split|delete|trim|export|switch|mute|flip|zoom|glow|with|in|apply|give)\b))/i).map(x=>x.trim()).filter(Boolean);
    let converted=[];
    if(parts.length>1){
      parts.forEach(p=>{const res=parseNaturalClause(p);converted.push(...res)});
    }
    if(!converted.length)converted=parseNaturalClause(ln);
    if(converted.length){
      out.push(...converted);
      notes.push(`"${ln}" → ${converted.join('; ')}`);
    }else{
      out.push(ln);
    }
  });
  return {commands:out,notes};
}
function runCommands(raw){
  const expanded=smartExpandInputToCommands(raw);
  const rawLines=expanded.commands;
  const logs=[];
  if(expanded.notes.length)expanded.notes.forEach(n=>logs.push(`✓ [Smart AI: ${n}]`));
  if(!rawLines.length)return ['✗ No commands given'];
  const preSnap=snapStateObj();
  let mutated=false;
  rawLines.forEach(origLine=>{
    // Support layer targeting: "on L2 <cmd>" or "all clips <cmd>"
    let targetMode='sel',targetTrack=null,line=origLine;
    const onMatch=line.match(/^on\s+([a-z]+\d*)\s+(.+)$/i);
    const allMatch=line.match(/^all\s+clips\s+(.+)$/i);
    if(onMatch){targetMode='layer';targetTrack=onMatch[1].toLowerCase();line=onMatch[2].trim()}
    else if(allMatch){targetMode='all';line=allMatch[1].trim()}

    const norm=normalizeCommandTier(line);
    line=norm.cmd;
    const tag=norm.note?` ${norm.note}`:'';
    const l=line.toLowerCase();
    const num=(re)=>{const m=line.match(re);return m?parseFloat(m[1]):null};
    const quoted=()=>{const m=line.match(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'/);return m?(m[1]??m[2]).replace(/\\(["'])/g,'$1'):null};

    if(targetMode==='all'){
      const targets=S.clips.filter(x=>!isClipLocked(x));
      if(!targets.length){logs.push(`✗ No unlocked clips for: ${origLine}`);return}
      const prevSel=S.selId;let okCount=0;
      targets.forEach(tc=>{S.selId=tc.id;const sub=runSingleClipCmd(line,l,num,quoted,tc);if(sub&&sub.startsWith('✓'))okCount++});
      S.selId=prevSel;mutated=okCount>0;
      logs.push(`✓ Applied "${line}" to ${okCount}/${targets.length} clip(s)${tag}`);
      return;
    }
    if(targetMode==='layer'){
      const fc=S.clips.find(x=>x.track.toLowerCase()===targetTrack&&S.t>=x.start&&S.t<=x.start+x.dur)||S.clips.find(x=>x.track.toLowerCase()===targetTrack);
      if(!fc){logs.push(`✗ No clip found on layer ${targetTrack}`);return}
      const prevSel=S.selId;S.selId=fc.id;
      const sub=runSingleClipCmd(line,l,num,quoted,fc);
      S.selId=prevSel;
      logs.push((sub||`✗ Unrecognized: ${line}`)+` (on ${fc.track})${tag}`);
      if(sub&&sub.startsWith('✓'))mutated=true;
      return;
    }

    let c=curClip();
    if(l.startsWith('add text')){
      const txt=(quoted()||line.replace(/^add text\s*/i,'')||'New Text').replace(/\\n/g,'\n');
      const tid=findFreeTrack('visual',S.t,4);
      const nc=mkClip({track:tid,kind:'text',name:txt.slice(0,16),text:txt,start:S.t,dur:4});
      S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;logs.push(`✓ Added text "${txt}" on ${tid}${tag}`);
    }else if(l.startsWith('add shape')){
      const sh=[...SHAPES].sort((a,b)=>b.length-a.length).find(s=>l.includes(s))||'roundrect';
      const tid=findFreeTrack('visual',S.t,4);
      const nc=mkClip({track:tid,kind:'shape',name:sh,shape:sh,start:S.t,dur:4});
      S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;logs.push(`✓ Added shape ${sh} on ${tid}${tag}`);
    }else if(l.startsWith('add sfx')){
      const sfxQ=l.replace(/^add sfx\s*/,'').trim();
      let idx=SFX_LIB.findIndex(x=>x.n.toLowerCase()===sfxQ);
      if(idx===-1)idx=SFX_LIB.findIndex(x=>x.n.toLowerCase().startsWith(sfxQ+' '));
      if(idx===-1)idx=SFX_LIB.findIndex(x=>x.n.toLowerCase().includes(sfxQ));
      if(idx===-1)idx=SFX_LIB.findIndex(x=>sfxQ.includes(x.n.toLowerCase().split(' ')[0]));
      if(idx===-1){logs.push(`✗ Unknown SFX: ${line}`);return}
      const tid=findFreeTrack('sfx',S.t,1);
      const nc=mkClip({track:tid,kind:'sfx',name:SFX_LIB[idx].n,start:S.t,dur:1,sfxIdx:idx});
      S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;playSfx(idx,nc);logs.push(`✓ Added SFX ${SFX_LIB[idx].n} on ${tid}${tag}`);mutated=true;
    }else if(l.startsWith('ratio')){
      const r=RATIOS.find(x=>l.includes(x[0].split(' ')[0].toLowerCase()));
      if(r){S.ratio=r[0];S.w=r[1];S.h=r[2];$('#ratioBtn').textContent=S.ratio+' ▾';logs.push(`✓ Ratio → ${r[0]}${tag}`)}
      else logs.push(`✗ Unknown ratio: ${line}`);
    }else if(l.startsWith('bg ')){
      S.bg=line.slice(3).trim();$('#bgDot').style.background=S.bg;logs.push(`✓ Background → ${S.bg}${tag}`);
    }else if(l.startsWith('fps')){
      const f=num(/(\d+)/);if(f&&FPS_LIST.includes(f)){S.fps=f;$('#fpsBtn').textContent=f+' fps';logs.push(`✓ FPS → ${f}${f>60?' (timeline only · exports clamp to 60)':''}${tag}`)}
      else logs.push(`✗ FPS must be one of ${FPS_LIST.join(', ')}`);
    }else if(l.startsWith('speed')){
      const sp=num(/([\d.]+)/);if(sp){S.speed=clamp(sp,.25,4);$('#speedBtn').textContent=S.speed+'x';logs.push(`✓ Speed → ${S.speed}x${tag}`)}
    }else if(l==='split all'){
      const nBefore=S.clips.length;doSplit('all');logs.push(S.clips.length>nBefore?`✓ Split all unlocked clips at playhead${tag}`:'✗ No unlocked clips under playhead');
    }else if(l==='split'){
      const nBefore=S.clips.length;doSplit('selected');logs.push(S.clips.length>nBefore?`✓ Split selected clip(s) at playhead${tag}`:'✗ Move playhead inside selected clip');
    }else if(l==='group'||l==='merge clips'||l==='merge'){
      const nBefore=S.clips.length;groupOrMergeSelected();logs.push(S.clips.length<nBefore?`✓ Merged selected clips${tag}`:'✗ Select 2+ unlocked clips to merge');
    }else if(l==='ungroup'||l==='unmerge'){
      const hadGroup=getSelectedClips().some(x=>(x.kind==='compound'&&Array.isArray(x.children)&&x.children.length)||x.groupId);ungroupOrUnmergeSelected();logs.push(hadGroup?`✓ Unmerged/ungrouped selected clips${tag}`:'✗ Select a merged or grouped clip to unmerge');
    }else if(l==='extract audio'||l==='detach audio'){
      if(c&&c.kind==='video'){const nBefore=S.clips.length;extractVideoAudio(c);logs.push(S.clips.length>nBefore?`✓ Extracted video audio to Sound layer${tag}`:'✗ Audio already extracted to Sound layer')}
      else logs.push('✗ Select a video clip to extract audio');
    }else if(l==='delete left'){
      const cut=c&&!isClipLocked(c)?resolveCutTime(c,S.t):null;doCutLeft();logs.push(cut?`✓ Deleted left${tag}`:'✗ Move playhead inside the selected unlocked clip');
    }else if(l==='delete right'){
      const cut=c&&!isClipLocked(c)?resolveCutTime(c,S.t):null;doCutRight();logs.push(cut?`✓ Deleted right${tag}`:'✗ Move playhead inside the selected unlocked clip');
    }else if(l==='delete'){
      const sel=getSelectedClips().filter(x=>!isClipLocked(x));
      if(sel.length){sel.forEach(x=>pauseClipMedia(x.id));const rm=new Set(sel.map(x=>x.id));S.clips=S.clips.filter(x=>!rm.has(x.id));S.selId=S.clips[0]?.id||null;S.selIds=S.selId?[S.selId]:[];recalcDur();logs.push(`✓ Deleted ${sel.length} clip(s)${tag}`)}
      else if(c)logs.push('✗ Track is locked');
    }else if(l==='duplicate'){
      if(c&&!isClipLocked(c)){const nc={...JSON.parse(JSON.stringify(c)),id:uid(),start:c.start+.4};S.clips.push(nc);if(c.kind==='image'||c.kind==='video'||c.kind==='audio')cloneClipMedia(c.id,nc.id,c.kind);S.selId=nc.id;S.selIds=[nc.id];recalcDur();logs.push(`✓ Duplicated${tag}`)}
      else if(c)logs.push('✗ Track is locked');
    }else if(l==='clear all'){
      S.clips.forEach(cl=>pauseClipMedia(cl.id));S.clips=[];S.selId=null;S.selIds=[];recalcDur();logs.push(`✓ Cleared timeline${tag}`);
    }else if(l.startsWith('seek')){
      const t=num(/([\d.]+)/);if(t!==null){S.t=clamp(t,0,S.dur);logs.push(`✓ Seek → ${S.t}s${tag}`)}
    }else if(l==='play'){setPlay(true);logs.push('✓ Playing')}
    else if(l==='pause'){setPlay(false);logs.push('✓ Paused')}
    else if(l==='undo'){if(S.hist.length){S.fut.push(snapStateObj());applySnap(S.hist.pop());logs.push('✓ Undone')}else logs.push('✗ Nothing to undo')}
    else if(l==='redo'){if(S.fut.length){S.hist.push(snapStateObj());applySnap(S.fut.pop());logs.push('✓ Redone')}else logs.push('✗ Nothing to redo')}
    else if(l==='export png'||l==='save frame'){exportPng();logs.push('✓ Exported PNG')}
    else if(l==='export json'){exportJson();logs.push('✓ Exported JSON')}
    else if(l==='export srt'){exportSrtCaptions();logs.push('✓ Exported SRT captions')}
    else if(l==='export mp4'){const curP=S.projects.find(x=>x.id===S.pid);exportMp4(curP?.qual||'1080p HD');logs.push('✓ Exporting MP4 (H.264 / WebM fallback)')}
    else if(l==='export webm'){const curP=S.projects.find(x=>x.id===S.pid);exportWebm(curP?.qual||'1080p HD');logs.push('✓ Exporting WebM Video')}
    else if(l==='export zip'||l==='backup zip'){exportZip();logs.push('✓ Exporting ZIP Backup (schemaVersion: 3)')}
    else if(l==='copy debug'){buildDebugInfo().then(info=>{copyText(info);toast('Debug info copied')});logs.push('✓ Copied debug info & crash log')}
    else if(l==='hub'){setPlay(false);saveProj();showView('hub');logs.push('✓ Opened Projects Hub')}
    else if(l==='auth'){openAuthModal();logs.push('✓ Opened Account & Drive Auth')}
    else if(l==='drive connect'){connectGoogleDrive();logs.push('✓ Starting Google Drive sign-in...')}
    else if(l==='drive sync'){syncAllToDrive();logs.push('✓ Syncing references & projects to Drive...')}
    else if(l==='drive status'){logs.push(`✓ Drive status: ${S.driveStatus} (${S.driveToken?'connected':'not connected'})`)}
    else if(l==='copy ai prompt'){copyText(buildFullAiInstructions(S.selectedRefGroupId));logs.push('✓ Copied full AI instructions (with active reference group skill)')}
    else if(l==='ref list'){ensureDefaultRefGroups();logs.push('✓ Reference Groups: '+S.refGroups.map(g=>`${g.name} (${S.refs.filter(r=>r.groupId===g.id).length} files${S.activeRefGroupIds.includes(g.id)?', active':''})`).join(' · '))}
    else if(l.startsWith('ref select ')){ensureDefaultRefGroups();const q=(quoted()||line.slice(11).trim()).toLowerCase();const fg=S.refGroups.find(g=>g.name.toLowerCase()===q||g.name.toLowerCase().includes(q));if(fg){S.activeRefGroupIds=[fg.id];S.selectedRefGroupId=fg.id;saveRefGroups();logs.push(`✓ Active Reference Group → "${fg.name}"`)}else logs.push(`✗ Reference Group not found: ${q}`)}
    else if(l==='ref clear'){S.activeRefGroupIds=[];saveRefGroups();logs.push('✓ Reference Group filter cleared (auto-match enabled)')}
    else if(l.startsWith('ref save ')){const nm=quoted()||line.slice(9).trim();const saved=saveWorkflowAsRefGroup(nm,'',rawLines.filter(x=>!/^ref\s+save\b/i.test(x)).join('\n'));logs.push(saved?`✓ Saved workflow as Reference Group "${saved.name}"`:'✗ Nothing to save yet')}
    else if(l==='ai captions auto'){openAiSheet('tools');setTimeout(()=>$('#capWhisperBtn')?.click(),60);logs.push('✓ Launching Whisper auto captions...')}
    else if(l.startsWith('ai matting')){openAiSheet('tools');setTimeout(()=>$('#aiMatRunBtn')?.click(),60);logs.push('✓ Launching AI subject matting...')}
    else if(l==='ai stems'){openAiSheet('tools');setTimeout(()=>$('#stemRunBtn')?.click(),60);logs.push('✓ Launching HTDemucs v4 stem separation...')}
    else if(l==='ai eq'||l==='open eq'){openEditSheet('audio');logs.push('✓ Opened 3-band Equalizer (Audio tab)')}
    else if(l==='logout'){S.user=null;S.driveToken='';ss.set('ja_drive_token','');ls.set('ja_user',null);showView('auth');logs.push('✓ Signed out')}
    else if(l.startsWith('profile ')){const nm=quoted()||line.slice(8).trim();if(nm){S.user={...(S.user||{email:'Local Browser Storage',authType:'local'}),name:nm};ls.set('ja_user',S.user);if(!$('#hub').classList.contains('hidden'))renderHub();logs.push(`✓ Profile → ${nm}`)}}
    else if(l.startsWith('new project')){const nm=quoted()||line.slice(11).trim()||('Project '+(S.projects.length+1));const np=seedProject(nm,S.ratio,S.fps,'1080p HD');S.projects.unshift(np);ls.set('ja_projects',S.projects);openProject(np.id);logs.push(`✓ Created project "${nm}"`)}
    else if(l.startsWith('open project')){const q=(quoted()||line.slice(12).trim()).toLowerCase();const fp=S.projects.find(p=>p.name.toLowerCase().includes(q));if(fp){openProject(fp.id);logs.push(`✓ Opened "${fp.name}"`)}else logs.push(`✗ Project not found: ${q}`)}
    else if(l.startsWith('rename project')){const nm=quoted()||line.slice(14).trim();const cp=S.projects.find(p=>p.id===S.pid);if(cp&&nm){cp.name=nm;ls.set('ja_projects',S.projects);logs.push(`✓ Project renamed → ${nm}`)}else logs.push('✗ Name cannot be empty')}
    else if(l==='duplicate project'){const cp=S.projects.find(p=>p.id===S.pid);if(cp){const dp=JSON.parse(JSON.stringify(cp));dp.id=uid();dp.name=cp.name+' Copy';S.projects.unshift(dp);ls.set('ja_projects',S.projects);logs.push(`✓ Duplicated "${cp.name}"`)}else logs.push('✗ No active project')}
    else if(l==='delete project'){const cp=S.projects.find(p=>p.id===S.pid);if(cp){S.projects=S.projects.filter(p=>p.id!==cp.id);ls.set('ja_projects',S.projects);cleanupProjectMedia();S.pid=null;showView('hub');logs.push(`✓ Deleted project "${cp.name}"`)}else logs.push('✗ No active project')}
    else if(l==='fit'){S.zoom=100;$('#zoomPct').textContent='100%';syncZoomSlider(100);logs.push('✓ Timeline zoom → 100%')}
    else if(l==='canvas lock'){S.locked=true;$('#lockCanvasBtn').textContent='🔒';logs.push('✓ Canvas locked')}
    else if(l==='canvas unlock'){S.locked=false;$('#lockCanvasBtn').textContent='🔓';logs.push('✓ Canvas unlocked')}
    else if(l==='next clip'){if(S.clips.length){const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i+1)%S.clips.length].id;S.selIds=[S.selId];logs.push('✓ Selected next clip')}}
    else if(l==='prev clip'){if(S.clips.length){const i=Math.max(0,S.clips.findIndex(x=>x.id===S.selId));S.selId=S.clips[(i-1+S.clips.length)%S.clips.length].id;S.selIds=[S.selId];logs.push('✓ Selected previous clip')}}
    else if(l.startsWith('select layer ')){const tid=line.slice(13).trim().toLowerCase();const tr=S.tracks.find(x=>x.id.toLowerCase()===tid||x.name.toLowerCase()===tid);if(tr)S.activeTrack=tr.id;const fc=S.clips.find(x=>x.track.toLowerCase()===(tr?tr.id.toLowerCase():tid));if(fc){S.selId=fc.id;S.selIds=[fc.id];S.activeTrack=fc.track;logs.push(`✓ Selected ${fc.name} on ${fc.track}`)}else if(tr){syncActiveLayerUI();logs.push(`✓ Active layer → ${tr.name} (empty)`)}else logs.push(`✗ No track ${tid}`)}
    else if(l.startsWith('select ')){const q=(quoted()||line.slice(7).trim()).toLowerCase();const fc=S.clips.find(x=>(x.name||'').toLowerCase().includes(q)||(x.text||'').toLowerCase().includes(q));if(fc){S.selId=fc.id;S.selIds=[fc.id];S.activeTrack=fc.track;logs.push(`✓ Selected "${fc.name}" on ${fc.track}`)}else logs.push(`✗ Clip not found: ${q}`)}
    else if(l.startsWith('track select ')||l.startsWith('track hide ')||l.startsWith('track show ')||l.startsWith('track lock ')||l.startsWith('track unlock ')||l.startsWith('delete track ')){
      const parts=line.trim().split(/\s+/),tid=(parts[parts.length-1]||'').toLowerCase();
      const tr=S.tracks.find(x=>x.id.toLowerCase()===tid||x.name.toLowerCase()===tid);
      if(!tr)logs.push(`✗ Track not found: ${tid}`);
      else if(l.startsWith('track select ')){setActiveTrack(tr.id);logs.push(`✓ Active layer → ${tr.name}`)}
      else if(l.startsWith('track hide ')){tr.vis=false;logs.push(`✓ Hidden ${tr.name}`)}
      else if(l.startsWith('track show ')){tr.vis=true;logs.push(`✓ Shown ${tr.name}`)}
      else if(l.startsWith('track lock ')){tr.lock=true;logs.push(`✓ Locked ${tr.name}`)}
      else if(l.startsWith('track unlock ')){tr.lock=false;logs.push(`✓ Unlocked ${tr.name}`)}
      else if(l.startsWith('delete track ')){S.clips.filter(x=>x.track===tr.id).forEach(x=>pauseClipMedia(x.id));S.tracks=S.tracks.filter(x=>x.id!==tr.id);S.clips=S.clips.filter(x=>x.track!==tr.id);if(!S.clips.some(x=>x.id===S.selId)){S.selId=S.clips[0]?.id||null;S.selIds=S.selId?[S.selId]:[]}if(S.activeTrack===tr.id)S.activeTrack=S.tracks[0]?.id||'L1';syncActiveLayerUI();logs.push(`✓ Deleted track ${tr.name}`)}
    }
    else if(l.startsWith('captions ')){
      const txt=quoted()||line.slice(9).trim();
      const segs=txt.split(/\||\n/).map(s=>s.trim()).filter(Boolean);
      if(segs.length){const capTid=findFreeTrack('visual',S.t,segs.length*2);let t=S.t;segs.forEach((ln,i)=>{const d=Math.max(1.4,Math.min(4,ln.length*0.09));S.clips.push(mkClip({track:capTid,kind:'text',name:'Cap '+(i+1),text:ln,start:t,dur:d,y:240,size:30,bgPill:true,fill:'rgba(10,5,20,.78)',isCaption:true}));t+=d});recalcDur();S.dur=Math.max(S.dur,t);logs.push(`✓ Added ${segs.length} caption clip(s) on ${capTid}`)}
    }
    else if(l==='graph open'){openEditSheet('anim');logs.push('✓ Opened smoothness graph')}
    else if(l==='graph close'){closeEditSheet();logs.push('✓ Closed inspector')}
    else if(l.startsWith('edit ')){const tb=l.slice(5).trim();const match=EDIT_TABS.find(t=>t[0]===tb||t[1].toLowerCase().includes(tb));openEditSheet(match?match[0]:'transform');logs.push(`✓ Opened Edit → ${match?match[1]:'Transform'}`)}
    else if(l.startsWith('ai ')){const tb=l.slice(3).trim();const map={free:'free',dict:'dict',commands:'dict',list:'dict',tools:'tools',refs:'refs',references:'refs',ref:'refs',agents:'agents'};openAiSheet(map[tb]||'free');logs.push(`✓ Opened Jadoon AI → ${map[tb]||'free'}`)}
    else if(l.startsWith('agent tier ')){const tg=l.slice(11).trim();S.provGroup=(tg==='free-limit'||tg==='limited'||tg==='limit')?'free-limit':tg==='free'?'free':tg==='paid'?'paid':'all';S.aiSubView='models';openAiSheet('agents');logs.push(`✓ Agent filter → ${S.provGroup}`)}
    else if(l.startsWith('agent select ')){const q=l.slice(13).trim();const pr=PROVIDERS.find(x=>x.id.toLowerCase()===q||x.name.toLowerCase().includes(q));if(pr){S.prov=pr.id;ls.set('ja_prov',pr.id);openAiSheet('agents');logs.push(`✓ Active agent → ${pr.name}`)}else logs.push(`✗ Agent not found: ${q}`)}
    else if(l==='agent verify'){S.aiSubView='models';openAiSheet('agents');setTimeout(()=>$('#agentVerifyBtn')?.click(),40);logs.push('✓ Verifying active agent...')}
    else if(l.startsWith('agent run ')){const q=quoted()||line.slice(10).trim();openAiSheet('agents');setTimeout(()=>{if($('#agentPrompt'))$('#agentPrompt').value=q;$('#agentRunBtn')?.click()},40);logs.push('✓ Running active agent...')}
    else if(l.startsWith('add track')){const tp=l.includes('audio')||l.includes('sfx')||l.includes('sound')?'sound':'visual';const tr=addLayer(tp);logs.push(`✓ Active track → ${tr.name}`)}
    else if(l==='track up'){const at=getActiveTrack();if(at&&moveTrack(at.id,-1))logs.push(`✓ Moved ${at.name} up`);else logs.push('✗ Already at top')}
    else if(l==='track down'){const at=getActiveTrack();if(at&&moveTrack(at.id,1))logs.push(`✓ Moved ${at.name} down`);else logs.push('✗ Already at bottom')}
    else if(l.startsWith('snap ')){S.snap=l.includes('on');$('#snapBtn').classList.toggle('on',S.snap);logs.push(`✓ Snap → ${S.snap}`)}
    else if(l.startsWith('zoom')){const n=num(/(\d+)/);if(n){S.zoom=clamp(n,40,260);$('#zoomPct').textContent=S.zoom+'%';syncZoomSlider(S.zoom);logs.push(`✓ Zoom → ${S.zoom}%`)}}
    else if(l.startsWith('unit ')){S.unit=l.includes('frame')?'FRAMES':'SEC';$('#unitBtn').textContent=S.unit;logs.push(`✓ Unit → ${S.unit}`)}
    else if(!c){logs.push(`✗ Select a clip for: ${origLine}`)}
    else if(isClipLocked(c)){logs.push('✗ Selected track is locked')}
    else{
      const res=runSingleClipCmd(line,l,num,quoted,c);
      logs.push((res||`✗ Unrecognized: ${origLine}`)+tag);
    }
    if(logs.length&&logs[logs.length-1].startsWith('✓')&&!/^(undo|redo|play|pause|seek|export|drive status)/.test(l))mutated=true;
  });
  if(mutated){S.hist.push(preSnap);if(S.hist.length>40)S.hist.shift();S.fut=[]}
  if(rawLines.length&&logs.some(x=>x.startsWith('✓')&&!/^✓ (Reference Groups|Drive status|Copied full AI)/.test(x))){
    S.lastWorkflow={prompt:S.lastWorkflow?.prompt||'',commands:rawLines.join('\n'),logs:logs.slice(0,80),savedAt:new Date().toISOString()};
    ls.set('ja_last_workflow',S.lastWorkflow);
  }
  renderAll();
  return logs;
}
function runSingleClipCmd(line,l,num,quoted,c){
  if(l.startsWith('start ')){const n=num(/([\d.]+)/);if(n!==null){c.start=Math.max(0,n);recalcDur();return `✓ Start → ${c.start}s`}}
  else if(l.startsWith('duration ')){const n=num(/([\d.]+)/);if(n!==null){c.dur=Math.max(0.3,n);recalcDur();return `✓ Duration → ${c.dur}s`}}
  else if(l.startsWith('offset ')){const n=num(/([\d.]+)/);if(n!==null){c.sourceOffset=Math.max(0,n);return `✓ Offset → ${c.sourceOffset}s`}}
  else if(l.startsWith('clip speed ')||l.startsWith('clipspeed ')){const n=num(/([\d.]+)/);if(n!==null){c.speed=clamp(n,0.25,4);syncAudioNodes(S.playing);return `✓ Clip Speed → ${c.speed}x`}}
  else if(l.startsWith('shape ')){const sh=[...SHAPES].sort((a,b)=>b.length-a.length).find(s=>l.includes(s));if(sh){c.shape=sh;return `✓ Shape → ${sh}`}}
  else if(l.startsWith('feather')){const n=num(/(\d+)/);if(n!==null){c.feather=clamp(n,0,40);return `✓ Feather → ${c.feather}px`}}
  else if(l.startsWith('lineheight')){const n=num(/([\d.]+)/);if(n!==null){c.lineH=clamp(n,0.8,2.2);return `✓ LineHeight → ${c.lineH}`}}
  else if(l.startsWith('strokecolor ')){c.stroke=line.slice(12).trim();return `✓ Stroke Color → ${c.stroke}`}
  else if(l==='chroma off'){c.chromaKey=null;return '✓ Chroma key off'}
  else if(l.startsWith('chroma pro ')){const parts=line.slice(11).trim().split(/\s+/);c.chromaKey=parts[0]||'#00ff00';c.chromaTol=clamp(Number(parts[1])||38,5,90);c.chromaFeather=clamp(Number(parts[2])||14,1,50);c.chromaSpill=clamp(Number(parts[3])||35,0,100);c.chromaPro=true;return `✓ Pro Chroma → ${c.chromaKey} (tol ${c.chromaTol}, feather ${c.chromaFeather}, spill ${c.chromaSpill})`}
  else if(l.startsWith('chroma ')){const parts=line.slice(7).trim().split(/\s+/);c.chromaKey=parts[0]||'#00ff00';if(parts[1])c.chromaTol=clamp(Number(parts[1])||38,5,90);c.chromaPro=true;return `✓ Chroma → ${c.chromaKey} (${c.chromaTol||38}%)`}
  else if(l==='keyframe clear'){c.kfs=[];return '✓ Keyframes cleared'}
  else if(l.startsWith('keyframe delete')){const i=num(/(\d+)/);if(i!==null&&Array.isArray(c.kfs)&&c.kfs[i]){c.kfs.splice(i,1);return `✓ Deleted keyframe #${i}`}return '✗ Keyframe index not found'}
  else if(l.startsWith('keyframe')){
    // Parameterized keyframe support: keyframe x=10 y=-20 scale=120 rot=15 at 1.5s
    const atM=line.match(/\bat\s+([\d.]+)s?/i);
    const kt=atM?clamp(parseFloat(atM[1]),0,c.dur):clamp(S.t-c.start,0,c.dur);
    const gx=line.match(/\bx=(-?[\d.]+)/i),gy=line.match(/\by=(-?[\d.]+)/i),gs=line.match(/\bscale=([\d.]+)/i),gr=line.match(/\brot=(-?[\d.]+)/i),gop=line.match(/\b(?:opacity|op)=([\d.]+)/i);
    const kf={t:kt,x:gx?parseFloat(gx[1]):c.x,y:gy?parseFloat(gy[1]):c.y,scale:gs?parseFloat(gs[1]):c.scale,rot:gr?parseFloat(gr[1]):c.rot,opacity:gop?clamp(parseFloat(gop[1]),0,100):(c.opacity??100)};
    c.kfs=c.kfs||[];c.kfs.push(kf);
    return `✓ Keyframe @ ${kt.toFixed(2)}s (x:${kf.x}, y:${kf.y}, s:${kf.scale}%, r:${kf.rot}°, op:${kf.opacity}%)`;
  }
  else if(l.startsWith('easing ')){const q=l.slice(7).trim();const pr=EASING_PRESETS.find(x=>x.id===q||x.n.toLowerCase()===q||x.n.toLowerCase().includes(q));if(pr){c.kfEase=pr.id;c.kfCurve=pr.c.slice();return `✓ Easing → ${pr.n}`}return '✗ Unknown easing preset'}
  else if(l.startsWith('curve ')){const ms=line.match(/-?\d+(\.\d+)?/g);if(ms&&ms.length>=4){c.kfCurve=ms.slice(0,4).map(Number);c.kfEase='custom';return `✓ Curve → (${c.kfCurve.join(', ')})`}return '✗ curve needs 4 numbers'}
  else if(l==='isolate voice'){c.eqLow=-10;c.eqMid=8;c.eqHigh=4;c.audioPreset='Voice EQ';syncAudioNodes(S.playing);return '✓ Quick EQ Voice applied'}
  else if(l==='isolate music'){c.eqLow=7;c.eqMid=-8;c.eqHigh=6;c.audioPreset='Music EQ';syncAudioNodes(S.playing);return '✓ Quick EQ Music applied'}
  else if(l==='isolate flat'){c.eqLow=0;c.eqMid=0;c.eqHigh=0;c.audioPreset='Flat';syncAudioNodes(S.playing);return '✓ Quick EQ flat'}
  else if(l.startsWith('text ')){c.text=quoted()||line.slice(5).trim();c.name=(c.text||'Text').slice(0,16);return '✓ Text updated'}
  else if(l.startsWith('font ')){const q=line.slice(5).trim().toLowerCase();const f=FONTS.find(x=>x.toLowerCase()===q)||FONTS.find(x=>x.toLowerCase().includes(q));if(f){c.font=f;return `✓ Font → ${f}`}return '✗ Font not found'}
  else if(l.startsWith('color ')){c.color=line.slice(6).trim();return `✓ Color → ${c.color}`}
  else if(l.startsWith('size')){const n=num(/([\d.]+)/);if(n){c.size=clamp(n,10,200);return `✓ Size → ${c.size}`}}
  else if(l.startsWith('move layer ')){const tid=line.slice(11).trim().toLowerCase();const tr=S.tracks.find(t=>t.id.toLowerCase()===tid);if(tr){c.track=tr.id;return `✓ Moved to ${tr.name}`}return `✗ Track not found: ${tid}`}
  else if(l.startsWith('move')){const ms=line.match(/-?\d+(\.\d+)?/g);if(ms&&ms.length>=2){c.x=Number(ms[0]);c.y=Number(ms[1]);return `✓ Move → ${c.x}, ${c.y}`}}
  else if(l==='layer up'||l==='layer down'){
    const same=S.tracks.filter(t=>t.type===(S.tracks.find(z=>z.id===c.track)?.type||'visual'));
    const idx=same.findIndex(t=>t.id===c.track);
    const ni=l==='layer up'?Math.max(0,idx-1):Math.min(same.length-1,idx+1);
    if(same[ni]){c.track=same[ni].id;return `✓ Moved to ${same[ni].name}`}
  }
  else if(l.startsWith('scale')){const n=num(/([\d.]+)/);if(n){c.scale=clamp(n,10,300);return `✓ Scale → ${c.scale}%`}}
  else if(l.startsWith('rotate')){const n=num(/(-?[\d.]+)/);if(n!==null){c.rot=n;return `✓ Rotate → ${n}°`}}
  else if(l.startsWith('tiltx')){const n=num(/(-?[\d.]+)/);if(n!==null){c.tiltX=clamp(n,-75,75);return `✓ Tilt X → ${c.tiltX}°`}}
  else if(l.startsWith('tilty')){const n=num(/(-?[\d.]+)/);if(n!==null){c.tiltY=clamp(n,-75,75);return `✓ Tilt Y → ${c.tiltY}°`}}
  else if(l.startsWith('opacity')){const n=num(/([\d.]+)/);if(n!==null){c.opacity=clamp(n,0,100);return `✓ Opacity → ${c.opacity}%`}}
  else if(l.includes('flip h')){c.flipH=!c.flipH;return '✓ Flip H'}
  else if(l.includes('flip v')){c.flipV=!c.flipV;return '✓ Flip V'}
  else if(l.startsWith('blend ')){const b=BLENDS.find(x=>l.includes(x));if(b){c.blend=b;return `✓ Blend → ${b}`}}
  else if(l.startsWith('crop')){const ms=line.match(/\d+/g);if(ms&&ms.length>=4){[c.cropT,c.cropB,c.cropL,c.cropR]=ms.slice(0,4).map(v=>clamp(Number(v),0,45));return `✓ Cropped (${c.cropT}/${c.cropB}/${c.cropL}/${c.cropR}%)`}return '✗ crop needs 4 numbers (0-45)'}
  else if(l.startsWith('mask ')){const m=MASKS.find(x=>l.includes(x));if(m){c.mask=m;return `✓ Mask → ${m}`}}
  else if(l.startsWith('radius')){const n=num(/(\d+)/);if(n!==null){c.radius=clamp(n,0,120);return `✓ Radius → ${c.radius}`}}
  else if(l.startsWith('lut ')){const f=matchPreset(LUTS,line.slice(4),'Pro');if(f){c.lut=f.n;return `✓ LUT → ${f.n}`}return '✗ LUT not found'}
  else if(l.startsWith('fx ')){const f=matchPreset(FX_LIB,line.slice(3),'Mid');if(f){c.fx=f.n;return `✓ FX → ${f.n}`}return '✗ FX not found'}
  else if(l.startsWith('transition ')){const f=matchPreset(TRANSITIONS,line.slice(11),'Smooth');if(f){c.trIn=f.n;return `✓ Transition → ${f.n}`}return '✗ Transition not found'}
  else if(l.startsWith('audio ')){const f=matchPreset(AUDIO_PRESETS,line.slice(6),'1');if(f){c.audioPreset=f.n;c.eqLow=clamp(f.low,-12,12);c.eqMid=clamp(f.mid,-12,12);c.eqHigh=clamp(f.high,-12,12);c.vol=clamp(f.gain??100,0,200);syncAudioNodes(S.playing);return `✓ Audio → ${f.n}`}return '✗ Audio preset not found'}
  else if(l.startsWith('anim ')){const a=ANIMS.find(x=>l.includes(x));if(a){c.anim=a;return `✓ Anim → ${a}`}}
  else if(l.startsWith('volume')){const n=num(/(\d+)/);if(n!==null){c.vol=clamp(n,0,200);syncAudioNodes(S.playing);return `✓ Volume → ${c.vol}%`}}
  else if(l==='mute'){c.mute=!c.mute;syncAudioNodes(S.playing);return `✓ Mute → ${c.mute}`}
  else if(l.startsWith('weight')){const n=num(/(\d+)/);if(n){c.weight=clamp(n,100,900);return `✓ Weight → ${c.weight}`}}
  else if(l.startsWith('align ')){const a=['left','center','right'].find(x=>l.includes(x));if(a){c.align=a;return `✓ Align → ${a}`}}
  else if(l.startsWith('spacing')){const n=num(/(-?\d+)/);if(n!==null){c.trackSp=clamp(n,-10,40);return `✓ Spacing → ${c.trackSp}`}}
  else if(l.startsWith('shadow')){const n=num(/(\d+)/);if(n!==null){c.shadow=clamp(n,0,60);return `✓ Shadow → ${c.shadow}`}}
  else if(l.startsWith('glow')){const n=num(/(\d+)/);if(n!==null){c.glow=clamp(n,0,80);return `✓ Glow → ${c.glow}`}}
  else if(l.startsWith('stroke')){const n=num(/([\d.]+)/);if(n!==null){c.strokeW=clamp(n,0,20);return `✓ Stroke → ${c.strokeW}`}}
  else if(l.startsWith('pill ')){c.bgPill=l.includes('on');return `✓ BG Pill → ${c.bgPill}`}
  else if(l.startsWith('fill ')){c.fill=line.slice(5).trim();return `✓ Fill → ${c.fill}`}
  else if(l.startsWith('bright')){const n=num(/(\d+)/);if(n!==null){c.bright=clamp(n,20,200);return `✓ Bright → ${c.bright}%`}}
  else if(l.startsWith('contrast')){const n=num(/(\d+)/);if(n!==null){c.contrast=clamp(n,20,200);return `✓ Contrast → ${c.contrast}%`}}
  else if(l.startsWith('sat')){const n=num(/(\d+)/);if(n!==null){c.sat=clamp(n,0,250);return `✓ Sat → ${c.sat}%`}}
  else if(l.startsWith('hue')){const n=num(/(-?\d+)/);if(n!==null){c.hue=clamp(n,-180,180);return `✓ Hue → ${c.hue}°`}}
  else if(l.startsWith('blur')){const n=num(/([\d.]+)/);if(n!==null){c.blur=clamp(n,0,20);return `✓ Blur → ${c.blur}`}}
  else if(l.startsWith('vignette')){const n=num(/(\d+)/);if(n!==null){c.vignette=clamp(n,0,100);return `✓ Vignette → ${c.vignette}%`}}
  else if(l.startsWith('trin ')){const f=matchPreset(TRANSITIONS,line.slice(5),'Smooth');if(f){c.trIn=f.n;return `✓ TrIn → ${f.n}`}}
  else if(l.startsWith('trout ')){const f=matchPreset(TRANSITIONS,line.slice(6),'Smooth');if(f){c.trOut=f.n;return `✓ TrOut → ${f.n}`}}
  else if(l.startsWith('trdur')){const n=num(/([\d.]+)/);if(n!==null){c.trDur=clamp(n,.1,2.5);return `✓ TrDur → ${c.trDur}s`}}
  else if(l.startsWith('fadein')){const n=num(/([\d.]+)/);if(n!==null){c.fadeIn=clamp(n,0,5);return `✓ FadeIn → ${c.fadeIn}s`}}
  else if(l.startsWith('fadeout')){const n=num(/([\d.]+)/);if(n!==null){c.fadeOut=clamp(n,0,5);return `✓ FadeOut → ${c.fadeOut}s`}}
  else if(l.startsWith('pan')){const n=num(/(-?\d+)/);if(n!==null){c.pan=clamp(n,-100,100);return `✓ Pan → ${c.pan}`}}
  else if(l.startsWith('eq')){const ms=line.match(/-?\d+/g);if(ms&&ms.length>=3){[c.eqLow,c.eqMid,c.eqHigh]=ms.slice(0,3).map(v=>clamp(Number(v),-12,12));syncAudioNodes(S.playing);return `✓ EQ → ${c.eqLow}/${c.eqMid}/${c.eqHigh}dB`}}
  else if(l.startsWith('rename')){const nm=(quoted()||line.slice(7).trim());if(!nm)return '✗ Rename requires a non-empty name';c.name=nm;return `✓ Renamed → ${c.name}`}
  else if(l==='delete'){pauseClipMedia(c.id);S.clips=S.clips.filter(x=>x.id!==c.id);if(S.selId===c.id){S.selId=S.clips[0]?.id||null;S.selIds=S.selId?[S.selId]:[]}recalcDur();return `✓ Deleted ${c.name}`}
  else if(l==='reset clip'){Object.assign(c,{speed:1,x:0,y:0,scale:100,rot:0,tiltX:0,tiltY:0,opacity:100,flipH:false,flipV:false,blend:'source-over',bright:100,contrast:100,sat:100,hue:0,blur:0,vignette:0,mask:'none',feather:0,cropT:0,cropB:0,cropL:0,cropR:0,chromaKey:null,chromaTol:38,chromaFeather:12,chromaSpill:35,kfs:[],trIn:'None',trOut:'None',trDur:.5,anim:'none',animDur:.6,shadow:16,glow:18,strokeW:0,bgPill:false,trackSp:0,pan:0,eqLow:0,eqMid:0,eqHigh:0,fadeIn:.1,fadeOut:.2,vol:100,mute:false,audioPreset:'Studio Voice 1',lut:'None',fx:'None'});return '✓ Clip reset'}
  return null;
}

/* ====== JADOON AI SHEET ====== */
async function runLlmCommandFallback(taskText,logs){
  const p=PROVIDERS.find(x=>x.id===S.prov)||PROVIDERS[0];
  const mdl=S.modelOverrides[p.id]||p.model;
  const key=S.keys[p.id]||'';
  if(p.needsKey&&!key)return;
  const targetUrl=(p.mode==='webhook'||p.mode==='proxy')?(S.customUrls[p.id]||''):p.apiUrl;
  const sys='Reply ONLY with raw Jadoon Agency commands, one per line. Supported:\n'+CMD_DOCS.map(c=>c[0]).join('\n');
  try{
    const hdr={'Content-Type':'application/json'};const tok=getWorkerToken();if(tok)hdr['X-Jadoon-Token']=tok;
    const res=await fetch(getApiAiUrl(),{method:'POST',headers:hdr,body:JSON.stringify({mode:p.mode,apiUrl:targetUrl,model:mdl,key,system:sys,task:taskText})});
    const resp=await res.json().catch(()=>({}));
    if(!res.ok||!resp?.ok){
      const msg=resp?.error||(`AI proxy HTTP ${res.status}`);
      logs.push(`✗ ${msg}`);
      if(typeof toast==='function')toast(msg);
      return;
    }
    if(resp.text){
      const resolved=resp.text.replace(/```[a-z]*\n?/gi,'').replace(/```/g,'').trim();
      const subLogs=runCommands(resolved);
      logs.push(`✓ [LLM → ${resolved.replace(/\n/g,'; ')}]`);
      subLogs.forEach(s=>logs.push(s));
    }
  }catch(e){
    const msg='AI request failed: '+(e?.message||'network error');
    logs.push(`✗ ${msg}`);
    if(typeof toast==='function')toast(msg);
  }
}
function openAiSheet(tab){
  if(tab)S.aiTab=tab;
  if($('#aiAgentsTabBtn'))$('#aiAgentsTabBtn').textContent=`AI Agents (${PROVIDERS.length})`;
  $('#aiTabs').querySelectorAll('[data-aitab]').forEach(b=>b.classList.toggle('on',b.dataset.aitab===S.aiTab));
  const b=$('#aiBody');b.innerHTML='';
  const ap=PROVIDERS.find(x=>x.id===S.prov)||PROVIDERS[0];
  const am=S.modelOverrides[ap.id]||ap.model;
  const workerReady=ap.mode!=='workers'||!!getWorkerToken();
  const modelPillText=workerReady?`${ap.name.split(' ')[0]} · ${am.slice(0,14)} ▾`:'Smart Local AI ▾';
  const topBar=document.createElement('div');
  topBar.className='ai-topbar';
  topBar.innerHTML=`<input id="globalAiPrompt" placeholder="Tell me what to edit in plain English..." aria-label="Jadoon AI command bar"><button id="globalModelPill" class="ai-model-pill" title="${workerReady?'Models & Keys':'Built-in Smart Local AI active (add API key or Worker token for cloud LLM)'}">${esc(modelPillText)}</button>`;
  b.appendChild(topBar);
  topBar.querySelector('#globalModelPill').onclick=()=>{S.aiSubView='models';openAiSheet('agents')};
  topBar.querySelector('#globalAiPrompt').onkeydown=async e=>{
    if(e.key!=='Enter')return;
    const val=e.target.value.trim();if(!val)return;
    const logs=runCommands(val);
    const hasUnrec=logs.some(x=>x.startsWith('✗ Unrecognized'));
    const canCallCloud=ap.mode==='workers'?!!getWorkerToken():(!ap.needsKey||!!S.keys[ap.id]);
    if(hasUnrec&&canCallCloud){
      toast('Asking '+ap.name+'...');
      await runLlmCommandFallback(val,logs);
    }else if(hasUnrec&&ap.mode==='workers'){
      logs.push('ℹ Cloud Workers AI requires an X-Jadoon-Token in Account & Agent Auth. Built-in Smart Local AI already runs free offline!');
      toast('Try phrasing it simply (e.g. "add text Hello, make it bold, glow")');
    }else toast(logs[0]||'Done');
    const lg=$('#freeLog')||$('#agentLog');
    if(lg)lg.innerHTML=logs.map(x=>`<div class="${x.startsWith('✓')?'ok':x.startsWith('ℹ')?'inf':'er'}">${esc(x)}</div>`).join('');
  };
  if(S.aiTab==='free'){
    b.insertAdjacentHTML('beforeend',`
      <label class="lbl">Commands OR Plain English (auto-converts sentences to edits)</label>
      <textarea id="freeCmdBox" class="inp" style="min-height:110px" placeholder="Try plain English or commands:&#10;Add a bold title saying &quot;SALE&quot; in Oswald font, glow, anim pop&#10;Make the video brighter and cinematic, then fade in">${esc(S.lastWorkflow?.commands||'')}</textarea>
      <div class="row" style="margin-top:8px;flex-wrap:wrap">
        <button id="runFreeBtn" class="pill pri" style="flex:1">▶ Run Commands</button>
        <button id="copyAllPromptBtn" class="pill acc">Copy AI Instructions</button>
      </div>
      <div class="row" style="margin-top:6px;flex-wrap:wrap">
        <button id="saveFreeRefBtn" class="pill" style="flex:1">💾 Save Process as Ref</button>
      </div>
      <div id="freeLog" class="ai-log"><span class="inf">Ready. Paste commands from any AI chatbot or click Copy AI Instructions.</span></div>`);
    $('#runFreeBtn').onclick=()=>{
      const raw=$('#freeCmdBox').value;
      const logs=runCommands(raw);
      $('#freeLog').innerHTML=logs.map(x=>`<div class="${x.startsWith('✓')?'ok':'er'}">${esc(x)}</div>`).join('');
    };
    $('#copyAllPromptBtn').onclick=()=>copyText(buildFullAiInstructions(S.selectedRefGroupId));
    $('#saveFreeRefBtn').onclick=()=>{
      const cmds=$('#freeCmdBox').value.trim()||S.lastWorkflow?.commands||'';
      if(!cmds)return toast('Run or paste commands first');
      openConfirm({title:'Save Workflow',msg:'Name this reusable Reference Group:',okLabel:'Save',input:'My Workflow',onOk:nm=>{
        if(!nm||!nm.trim())return;
        const g=saveWorkflowAsRefGroup(nm.trim(),'',cmds);
        if(g){toast('Saved Reference Group: '+g.name);openAiSheet('refs')}
      }});
    };
  }
  else if(S.aiTab==='dict'){
    const cats=['All',...new Set(CMD_DOCS.map(c=>c[2]||'General'))];
    const full=CMD_DOCS.map(c=>`${c[0]}  # ${c[1]} [${c[2]||'General'}]`).join('\n');
    b.insertAdjacentHTML('beforeend',`
      <div class="row" style="justify-content:space-between;margin-bottom:8px">
        <span class="lbl" style="margin:0">${CMD_DOCS.length} Commands · 100% App Coverage</span>
        <button id="copyDictBtn" class="pill pri" style="height:28px;font-size:11px">Copy All</button>
      </div>
      <div class="row-nb" style="margin-bottom:8px" id="cmdCatBar">
        ${cats.map(cat=>`<button class="pill ${S.cmdCat===cat?'on':''}" style="height:26px;min-height:26px;font-size:11px" data-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>
      <input id="cmdSearchInp" class="inp" style="margin-bottom:8px" value="${esc(S.cmdSearch)}" placeholder="Search commands (curve, shape, agent, google, export)...">
      <div id="cmdListWrap"></div>`);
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
    const mediaClips=S.clips.filter(x=>x.kind==='video'||x.kind==='audio');
    const visualClips=S.clips.filter(x=>x.kind==='video'||x.kind==='image');
    const selMedia=mediaClips.find(x=>x.id===S.selId)||mediaClips[0]||null;
    const selVisual=visualClips.find(x=>x.id===S.selId)||visualClips[0]||null;
    const mediaItems=mediaClips.length?mediaClips.map(x=>({value:x.id,label:`${x.track} · ${x.name}`})):[{value:'',label:'No audio/video clips'}];
    const visItems=visualClips.length?visualClips.map(x=>({value:x.id,label:`${x.track} · ${x.name}`})):[{value:'',label:'No video/image clips'}];
    const capEngines=BROWSER_AI_MODELS.captions.map(m=>({value:m.model,label:m.label}));
    const bgEngines=[
      {value:'chroma',label:'Pro Chroma (YCbCr/HSL)'},
      {value:'modnet',label:'MODNet (AI Portrait)'},
      {value:'birefnet',label:'BiRefNet Lite (AI Subject)'},
      {value:'matanyone2',label:'MatAnyone 2 (Optional Backend)'}
    ];
    const stemEngines=[
      {value:'htdemucs',label:'HTDemucs v4 (WebGPU)'},
      {value:'eq',label:'Quick EQ Filter (Instant)'}
    ];
    if(!S._aiToolState)S._aiToolState={};
    const ts=S._aiToolState;
    ts.capSrc=(mediaClips.some(x=>x.id===ts.capSrc)?ts.capSrc:selMedia?.id)||'';
    ts.capEng=capEngines.some(e=>e.value===ts.capEng)?ts.capEng:'Xenova/whisper-tiny';
    ts.bgSrc=(visualClips.some(x=>x.id===ts.bgSrc)?ts.bgSrc:selVisual?.id)||'';
    ts.bgEng=bgEngines.some(e=>e.value===ts.bgEng)?ts.bgEng:'chroma';
    ts.stemSrc=(mediaClips.some(x=>x.id===ts.stemSrc)?ts.stemSrc:selMedia?.id)||'';
    ts.stemEng=stemEngines.some(e=>e.value===ts.stemEng)?ts.stemEng:'htdemucs';
    const lblOf=(items,val)=>(items.find(i=>i.value===val)||items[0]||{label:'Select'}).label;
    b.insertAdjacentHTML('beforeend',`
      <div class="glass" style="padding:12px;border-radius:16px;margin-bottom:10px">
        <div class="row" style="justify-content:space-between;margin-bottom:4px"><strong>Auto Captions (Whisper)</strong><span style="font-size:11px;color:var(--ok)">Transformers.js v4.3.2</span></div>
        <div class="tool-card-meta">
          <button type="button" id="capSrcBtn" class="ja-picker-btn" aria-label="Caption source clip"><span>${esc(lblOf(mediaItems,ts.capSrc))}</span><i>▾</i></button>
          <button type="button" id="capEngineBtn" class="ja-picker-btn" aria-label="Whisper engine"><span>${esc(lblOf(capEngines,ts.capEng))}</span><i>▾</i></button>
        </div>
        <div class="row" style="margin-bottom:8px">
          <button id="capWhisperBtn" class="pill acc" style="flex:1" title="Downloads Whisper model once into browser cache">✦ Run Auto Captions</button>
          <button id="capMicBtn" class="pill">🎙 Mic</button>
          <button id="capSrtBtn" class="pill">.SRT</button>
        </div>
        <textarea id="capText" class="inp" style="min-height:48px;margin-bottom:6px" placeholder="Or paste transcript lines..."></textarea>
        <button id="capGenBtn" class="pill pri" style="width:100%">+ Add Text Lines to Caption Layer</button>
        <div id="capStatus" style="font-size:11px;color:var(--mut);margin-top:6px"></div>
      </div>

      <div class="glass" style="padding:12px;border-radius:16px;margin-bottom:10px">
        <div class="row" style="justify-content:space-between;margin-bottom:4px"><strong>Background Remover</strong><span style="font-size:11px;color:var(--ok)">Pro Chroma + AI Matting</span></div>
        <div class="tool-card-meta">
          <button type="button" id="bgSrcBtn" class="ja-picker-btn" aria-label="Background remover target clip"><span>${esc(lblOf(visItems,ts.bgSrc))}</span><i>▾</i></button>
          <button type="button" id="bgEngineBtn" class="ja-picker-btn" aria-label="Matting engine"><span>${esc(lblOf(bgEngines,ts.bgEng))}</span><i>▾</i></button>
        </div>
        <div class="row" style="margin-bottom:6px">
          <button id="aiMatRunBtn" class="pill acc" style="flex:1" title="Apply Pro Chroma instantly or download AI matting model">✦ Run Background Removal</button>
          <button id="bgGreenBtn" class="pill">Green</button>
          <button id="bgBlackBtn" class="pill">Black</button>
          <button id="bgOffBtn" class="pill danger">Off</button>
        </div>
        <div id="bgTolWrap"></div>
        <div id="bgMatStatus" style="font-size:11px;color:var(--mut);margin-top:4px"></div>
      </div>

      <div class="glass" style="padding:12px;border-radius:16px">
        <div class="row" style="justify-content:space-between;margin-bottom:4px"><strong>Voice &amp; Music Isolator</strong><span style="font-size:11px;color:var(--ok)">HTDemucs v4 WebGPU</span></div>
        <div class="tool-card-meta">
          <button type="button" id="stemSrcBtn" class="ja-picker-btn" aria-label="Stem source clip"><span>${esc(lblOf(mediaItems,ts.stemSrc))}</span><i>▾</i></button>
          <button type="button" id="stemEngineBtn" class="ja-picker-btn" aria-label="Stem engine"><span>${esc(lblOf(stemEngines,ts.stemEng))}</span><i>▾</i></button>
        </div>
        <div class="row">
          <button id="stemRunBtn" class="pill acc" style="flex:1" title="Downloads HTDemucs model (~300+ MB) once into browser cache">✦ Separate Stems (~300+ MB)</button>
          <button id="isoVoiceBtn" class="pill">Quick EQ Voice</button>
          <button id="isoMusicBtn" class="pill">Quick EQ Music</button>
          <button id="isoFlatBtn" class="pill">Flat</button>
        </div>
        <div id="isoStatus" style="font-size:11px;color:var(--mut);margin-top:6px">Audio/video clips only. Stems save to new audio tracks with original muted as backup.</div>
      </div>`);
    const bindGlassPicker=(btnId,title,items,getVal,setVal)=>{
      const btn=$(btnId);if(!btn)return;
      btn.onclick=()=>openPicker(title,items,getVal(),v=>{setVal(v);btn.querySelector('span').textContent=lblOf(items,v)});
    };
    bindGlassPicker('#capSrcBtn','Caption Source Clip',mediaItems,()=>ts.capSrc,v=>{ts.capSrc=v});
    bindGlassPicker('#capEngineBtn','Whisper Engine',capEngines,()=>ts.capEng,v=>{ts.capEng=v});
    bindGlassPicker('#bgSrcBtn','Target Clip',visItems,()=>ts.bgSrc,v=>{ts.bgSrc=v});
    bindGlassPicker('#bgEngineBtn','Removal Engine',bgEngines,()=>ts.bgEng,v=>{ts.bgEng=v});
    bindGlassPicker('#stemSrcBtn','Audio/Video Clip',mediaItems,()=>ts.stemSrc,v=>{ts.stemSrc=v});
    bindGlassPicker('#stemEngineBtn','Stem Engine',stemEngines,()=>ts.stemEng,v=>{ts.stemEng=v});

    const decodeClipTo16kMono=async(clipId)=>{
      const rec=await IDB.get(clipId);
      if(!rec||!rec.blob)throw new Error('Clip audio data not found locally');
      const ab=await rec.blob.arrayBuffer();
      const ac=ensureAudioCtx();
      const rawBuf=await ac.decodeAudioData(ab.slice(0));
      const sr=16000,len=Math.max(1,Math.ceil(rawBuf.duration*sr));
      const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
      const oac=new OAC(1,len,sr);
      const srcNode=oac.createBufferSource();srcNode.buffer=rawBuf;srcNode.connect(oac.destination);srcNode.start(0);
      const rendered=await oac.startRendering();
      return {pcm:rendered.getChannelData(0),dur:rawBuf.duration};
    };

    $('#capWhisperBtn').onclick=async()=>{
      const cid=ts.capSrc;
      const st=$('#capStatus');
      const clip=S.clips.find(x=>x.id===cid&&(x.kind==='video'||x.kind==='audio'));
      if(!clip){st.textContent='✗ Select a video or audio clip first.';return}
      const modelId=ts.capEng||'Xenova/whisper-tiny';
      const device=(modelId.includes('turbo')&&navigator.gpu)?'webgpu':'wasm';
      st.textContent=`Decoding audio from "${clip.name}"...`;
      let pcm;
      try{
        ({pcm}=await decodeClipTo16kMono(clip.id));
      }catch(decErr){
        const em=decErr?.message||'';
        if(/not found/i.test(em))st.textContent='⚠ Clip audio not stored locally. Re-import the video and try again.';
        else st.textContent='⚠ This video has no readable audio track (or audio failed to decode). Use 🎙 Mic or paste text below.';
        return;
      }
      st.textContent=`Loading ${modelId.split('/')[1]||modelId} (${device.toUpperCase()})...`;
      try{
        const mod=await import(/* @vite-ignore */ BROWSER_AI_MODELS.transformersCdn);
        if(mod.env){mod.env.allowLocalModels=false;mod.env.useBrowserCache=true}
        const opts={device,dtype:'q8',progress_callback:p=>{
          if(p&&p.status==='progress'&&typeof p.progress==='number'){
            st.textContent=`Downloading model: ${Math.round(p.progress)}%...`;
          }
        }};
        const asr=await mod.pipeline('automatic-speech-recognition',modelId,opts);
        st.textContent='Transcribing audio...';
        const out=await asr(pcm,{return_timestamps:true,chunk_length_s:30,stride_length_s:5});
        const chunks=Array.isArray(out?.chunks)&&out.chunks.length?out.chunks:[{text:out?.text||'',timestamp:[0,clip.dur]}];
        snapHist();
        const capTid=findFreeTrack('visual',clip.start,clip.dur);
        chunks.forEach((ch,i)=>{
          const txt=(ch.text||'').trim();if(!txt)return;
          const [t0,t1]=Array.isArray(ch.timestamp)?ch.timestamp:[0,clip.dur];
          const s0=clip.start+(Number(t0)||0),dur=Math.max(0.6,(Number(t1)||s0+2)-(Number(t0)||0));
          S.clips.push(mkClip({track:capTid,kind:'text',name:'Cap '+(i+1),text:txt,start:s0,dur,y:240,size:30,bgPill:true,fill:'rgba(10,5,20,.78)',isCaption:true}));
        });
        recalcDur();renderAll();
        st.textContent=`✓ Added ${chunks.length} synced caption(s) to ${capTid}.`;
      }catch(e){
        const msg=e?.message||'WebGPU/WASM unavailable';
        st.textContent=/fetch|network|timeout/i.test(msg)
          ?`⚠ Could not download Whisper model (${msg}). Needs a faster connection to load once — use 🎙 Mic or paste text below.`
          :`⚠ Browser ML error: ${msg}. Use 🎙 Mic or paste text below.`;
      }
    };

    let _micRec=null;
    $('#capMicBtn').onclick=()=>{
      const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
      if(!SR)return toast('Speech mic unavailable in this browser');
      if(_micRec){_micRec.stop();_micRec=null;$('#capMicBtn').textContent='🎙 Mic';$('#capMicBtn').classList.remove('acc');return}
      const rec=new SR();rec.lang='en-US';rec.continuous=true;rec.interimResults=false;
      _micRec=rec;$('#capMicBtn').textContent='⏹ Stop';$('#capMicBtn').classList.add('acc');
      rec.onresult=e=>{let add='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)add+=' '+e.results[i][0].transcript}if(add.trim())$('#capText').value=($('#capText').value+' '+add.trim()).trim()};
      rec.onerror=()=>{_micRec=null;if($('#capMicBtn')){$('#capMicBtn').textContent='🎙 Mic';$('#capMicBtn').classList.remove('acc')}};
      rec.onend=()=>{_micRec=null;if($('#capMicBtn')){$('#capMicBtn').textContent='🎙 Mic';$('#capMicBtn').classList.remove('acc')}};
      rec.start();
    };
    $('#capGenBtn').onclick=()=>{
      const lines=$('#capText').value.split(/\r?\n|(?<=[.!?])\s+/).map(s=>s.trim()).filter(Boolean);
      if(!lines.length)return toast('Enter text first');
      snapHist();const capTid=findFreeTrack('visual',S.t,lines.length*2);let t=S.t;
      lines.forEach((ln,i)=>{
        const d=Math.max(1.4,Math.min(4,ln.length*0.09));
        S.clips.push(mkClip({track:capTid,kind:'text',name:'Cap '+(i+1),text:ln,start:t,dur:d,y:240,size:30,bgPill:true,fill:'rgba(10,5,20,.78)',isCaption:true}));
        t+=d;
      });
      S.dur=Math.max(S.dur,t);renderAll();toast(`Added ${lines.length} caption clip(s) to ${capTid}`);
    };
    $('#capSrtBtn').onclick=exportSrtCaptions;

    // Background Remover (Pro Chroma + AI Subject Matting)
    const getVisTarget=()=>S.clips.find(x=>x.id===ts.bgSrc&&(x.kind==='video'||x.kind==='image'))||null;
    const setKey=(col,label)=>{const c=getVisTarget();if(!c)return toast('Select a video or image clip');snapHist();c.chromaKey=col;c.chromaTol=c.chromaTol||38;c.chromaFeather=c.chromaFeather??14;c.chromaSpill=c.chromaSpill??35;c.chromaPro=true;renderFrame();saveProj();toast('Pro Chroma: '+label)};
    $('#bgGreenBtn').onclick=()=>setKey('#00ff00','Green');
    $('#bgBlackBtn').onclick=()=>setKey('#000000','Black');
    $('#bgOffBtn').onclick=()=>{const c=getVisTarget();if(c){snapHist();c.chromaKey=null;c.matteActive=false;_matteCache.delete(c.id);renderFrame();saveProj();toast('Background removal off')}};
    $('#aiMatRunBtn').onclick=async()=>{
      const c=getVisTarget(),st=$('#bgMatStatus'),eng=ts.bgEng;
      if(!c){st.textContent='✗ Only video or image clips are supported.';return}
      if(eng==='chroma'){setKey(c.chromaKey||'#00ff00','Pro Chroma');st.textContent='✓ Applied YCbCr/HSL Pro Chroma with spill suppression & feather.';return}
      if(eng==='matanyone2'){st.textContent='ℹ MatAnyone 2 requires an optional backend endpoint configured in Account → Advanced / Keys.';return}
      st.textContent=`Loading ${eng==='birefnet'?'BiRefNet Lite (WebGPU)':'MODNet (WASM)'} via Transformers.js v4.3.2...`;
      try{
        const el=S.mediaMap[c.id];
        if(!el)throw new Error('Clip media not loaded');
        const modelInfo=BROWSER_AI_MODELS.matting.find(m=>m.id===eng)||BROWSER_AI_MODELS.matting[0];
        const mod=await import(/* @vite-ignore */ BROWSER_AI_MODELS.transformersCdn);
        const seg=await mod.pipeline('background-removal',modelInfo.model,{device:modelInfo.device==='webgpu'&&navigator.gpu?'webgpu':'wasm'});
        const iw=el.videoWidth||el.naturalWidth||512,ih=el.videoHeight||el.naturalHeight||512;
        const sc=Math.min(1,768/Math.max(iw,ih));
        const fc=document.createElement('canvas');fc.width=Math.max(1,Math.round(iw*sc));fc.height=Math.max(1,Math.round(ih*sc));
        fc.getContext('2d').drawImage(el,0,0,fc.width,fc.height);
        const rawIn=mod.RawImage?.fromCanvas?mod.RawImage.fromCanvas(fc):fc.toDataURL('image/png');
        st.textContent=`Running ${modelInfo.label} inference on "${c.name}"...`;
        const res=await seg(rawIn);
        const outImg=Array.isArray(res)?res[0]:res;
        const outCv=outImg?.toCanvas?outImg.toCanvas():null;
        if(!outCv)throw new Error('Model returned no matte canvas');
        _matteCache.set(c.id,outCv);
        c.matteActive=true;c.chromaKey=null;
        renderFrame();saveProj();
        st.textContent=`✓ Applied real ${modelInfo.label} cutout to "${c.name}".`;
      }catch(e){
        st.textContent=`⚠ AI matting unavailable in this browser (${e?.message||'fallback'}). Using Pro Chroma instead.`;
        setKey(c.chromaKey||'#00ff00','Green');
      }
    };
    const cc=selVisual;
    gearSlider($('#bgTolWrap'),{label:'Key Tolerance',min:5,max:90,step:1,value:cc?.chromaTol||38,unit:'%',onChange:v=>{const z=getVisTarget();if(z){z.chromaTol=v;renderFrame();saveProjDebounced()}}});

    // Voice & Music Isolator (HTDemucs v4 WebGPU + Quick EQ Filter)
    const getAudTarget=()=>S.clips.find(x=>x.id===ts.stemSrc&&(x.kind==='audio'||x.kind==='video'))||null;
    const setIso=(mode,l,m,h)=>{
      const c=getAudTarget();
      if(!c){$('#isoStatus').textContent='✗ Select an audio or video clip first.';return}
      snapHist();c.eqLow=l;c.eqMid=m;c.eqHigh=h;c.audioPreset=mode;
      syncAudioNodes(S.playing);saveProj();
      $('#isoStatus').textContent=`Quick EQ Filter: ${mode} (Low ${l}dB / Mid ${m}dB / High ${h}dB)`;
      toast(mode);
    };
    $('#isoVoiceBtn').onclick=()=>setIso('Quick EQ Voice',-10,8,4);
    $('#isoMusicBtn').onclick=()=>setIso('Quick EQ Music',7,-8,6);
    $('#isoFlatBtn').onclick=()=>setIso('Flat',0,0,0);
    $('#stemRunBtn').onclick=async()=>{
      const c=getAudTarget(),st=$('#isoStatus'),eng=ts.stemEng;
      if(!c){st.textContent='✗ Select an audio or video clip first.';return}
      if(eng==='eq'){setIso('Quick EQ Voice',-10,8,4);return}
      st.textContent='Checking WebGPU & HTDemucs v4 (timcsy/demucs-web)...';
      try{
        const rec=await IDB.get(c.id);
        if(!rec||!rec.blob)throw new Error('Local audio blob missing');
        const dm=await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/demucs-web/+esm');
        st.textContent='Running HTDemucs v4 stem separation...';
        const ab=await rec.blob.arrayBuffer();
        const ac=ensureAudioCtx();
        const buf=await ac.decodeAudioData(ab.slice(0));
        const out=await (dm.separate?dm.separate(buf):dm.default?.separate?.(buf));
        if(!out)throw new Error('Separator returned no stems');
        const saveStemClip=async(stemBuf,label)=>{
          if(!stemBuf)return null;
          const sid=uid(),wav=audioBufferToWavBlob(stemBuf);
          await IDB.put(sid,wav,'audio/wav',label+'.wav');
          const url=trackBlob(sid,URL.createObjectURL(wav));
          const au=new Audio(url);S.mediaMap[sid]=au;
          const tid=findFreeTrack('audio',c.start,c.dur);
          S.clips.push(mkClip({id:sid,track:tid,kind:'audio',name:label,start:c.start,dur:c.dur,sourceOffset:0}));
          return tid;
        };
        const vocBuf=out.vocals||out[0]||null;
        const instBuf=out.instrumental||out.accompaniment||out.other||out[1]||null;
        if(!vocBuf&&!instBuf)throw new Error('No playable stem AudioBuffers returned');
        snapHist();
        c.mute=true;
        const vTid=await saveStemClip(vocBuf,c.name+' (Vocals)');
        const iTid=await saveStemClip(instBuf,c.name+' (Instrumental)');
        syncAudioNodes(S.playing);saveProj();renderAll();
        st.textContent=`✓ Saved real WAV stems: Vocals (${vTid||'—'}) + Instrumental (${iTid||'—'}); original muted.`;
      }catch(e){
        st.textContent=`⚠ HTDemucs v4 unavailable (${e?.message||'requires WebGPU model bundle'}). Apply Quick EQ Filter above for instant separation.`;
      }
    };
  }
  else if(S.aiTab==='refs'){
    ensureDefaultRefGroups();
    const curG=getRefGroupById(S.selectedRefGroupId);
    const gFiles=S.refs.filter(r=>r.groupId===curG.id);
    const isPinned=S.activeRefGroupIds.includes(curG.id);
    b.insertAdjacentHTML('beforeend',`
      <div class="ref-grp-bar" id="refGrpBar">
        ${S.refGroups.map(g=>{
          const cnt=S.refs.filter(r=>r.groupId===g.id).length;
          const pin=S.activeRefGroupIds.includes(g.id);
          return `<button class="pill ${g.id===curG.id?'pri':''}" style="height:28px;min-height:28px;font-size:11px;flex-shrink:0" data-gid="${esc(g.id)}">${pin?'★ ':''}${esc(g.name)} (${cnt})</button>`;
        }).join('')}
        <button id="newRefGrpBtn" class="pill acc" style="height:28px;min-height:28px;font-size:11px;flex-shrink:0">+ Group</button>
      </div>
      <div class="ref-grp-card ${isPinned?'active':''}">
        <div class="row" style="justify-content:space-between;margin-bottom:6px">
          <div style="min-width:0">
            <strong style="font-size:13px">${esc(curG.name)}</strong>
            ${isPinned?'<span class="ref-badge-ai" style="margin-left:6px">Pinned for AI</span>':''}
            <div style="font-size:11px;color:var(--mut)">${esc(curG.description||'Reference folder')} · ${gFiles.length} file(s)</div>
          </div>
          <button id="pinRefGrpBtn" class="pill ${isPinned?'acc':''}" style="height:26px;font-size:11px">${isPinned?'Unpin':'Use for AI'}</button>
        </div>
        <label class="lbl">Tags (comma-separated, used for AI auto-matching)</label>
        <input id="refGrpTags" class="inp" style="margin-bottom:8px" value="${esc((curG.tags||[]).join(', '))}" placeholder="vox, explainer, 3d, tutorial">
        <label class="lbl">What I Liked &amp; How To Implement (Skill Instructions)</label>
        <textarea id="refGrpNotes" class="inp" style="min-height:76px;margin-bottom:8px" placeholder="Describe pacing, colors, 3D tilt, fonts, transitions, SFX cues...">${esc(curG.styleNotes||'')}</textarea>
        <label class="lbl">Saved Workflow Commands (Optional Recipe)</label>
        <textarea id="refGrpCmds" class="inp" style="min-height:60px;margin-bottom:8px" placeholder="Commands saved from a successful video run...">${esc(curG.commands||'')}</textarea>
        <div class="row" style="flex-wrap:wrap;gap:6px">
          <button id="saveRefGrpBtn" class="pill pri" style="flex:1">Save Skill Notes</button>
          <button id="copyRefPromptBtn" class="pill acc">Copy AI Prompt</button>
          ${curG.commands?'<button id="runRefCmdsBtn" class="pill">▶ Run Saved</button>':''}
        </div>
        <div class="row" style="margin-top:6px;flex-wrap:wrap;gap:6px">
          <button id="uploadRefFileBtn" class="pill" style="flex:1">+ Upload Ref File</button>
          <input id="refFileInp" type="file" multiple class="hidden">
          <button id="syncRefGrpDriveBtn" class="pill">☁ Sync Folder</button>
          ${S.refGroups.length>1?'<button id="delRefGrpBtn" class="pill danger">Delete</button>':''}
        </div>
        <div style="margin-top:8px" id="refGrpFiles">
          ${gFiles.length?gFiles.map(r=>`<div class="ref-file-row"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)} ${r.driveSynced?'<span style="color:var(--ok)">✓ Drive</span>':''}</span><button class="pill danger" style="height:22px;min-height:22px;padding:0 6px;font-size:11px" data-rfdel="${esc(r.id)}">×</button></div>`).join(''):'<div style="font-size:11px;color:var(--mut);margin-top:4px">No files uploaded to this group yet.</div>'}
        </div>
      </div>`);
    $('#refGrpBar').querySelectorAll('[data-gid]').forEach(btn=>btn.onclick=()=>{S.selectedRefGroupId=btn.dataset.gid;openAiSheet('refs')});
    $('#newRefGrpBtn').onclick=()=>{
      openConfirm({title:'New Reference Group',msg:'Enter a name for this style folder:',okLabel:'Create',input:'',onOk:nm=>{
        if(!nm||!nm.trim())return;
        const clean=nm.trim();
        const now=new Date().toISOString();
        const ng={id:uid(),name:clean,description:'Custom reference group',styleNotes:'',commands:'',tags:clean.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3),driveFolderId:'',driveSkillId:'',driveMetaId:'',createdAt:now,updatedAt:now};
        S.refGroups.unshift(ng);S.selectedRefGroupId=ng.id;saveRefGroups();openAiSheet('refs');toast('Created group: '+ng.name);
      }});
    };
    $('#pinRefGrpBtn').onclick=()=>{
      if(S.activeRefGroupIds.includes(curG.id))S.activeRefGroupIds=S.activeRefGroupIds.filter(x=>x!==curG.id);
      else S.activeRefGroupIds=[...S.activeRefGroupIds,curG.id];
      saveRefGroups();openAiSheet('refs');
      toast(S.activeRefGroupIds.includes(curG.id)?'Pinned for AI':'Unpinned (auto-match enabled)');
    };
    $('#saveRefGrpBtn').onclick=()=>{
      curG.tags=$('#refGrpTags').value.split(',').map(x=>x.trim()).filter(Boolean);
      curG.styleNotes=$('#refGrpNotes').value.trim();
      curG.commands=$('#refGrpCmds').value.trim();
      curG.updatedAt=new Date().toISOString();
      saveRefGroups();toast('Saved skill notes for '+curG.name);
      if(S.driveToken)syncAllToDrive();
    };
    $('#copyRefPromptBtn').onclick=()=>copyText(buildFullAiInstructions(curG.id));
    if($('#runRefCmdsBtn'))$('#runRefCmdsBtn').onclick=()=>{const logs=runCommands(curG.commands);toast(logs[0]||'Applied saved workflow');openAiSheet('free')};
    $('#uploadRefFileBtn').onclick=()=>$('#refFileInp').click();
    $('#refFileInp').onchange=async e=>{
      const files=[...(e.target.files||[])];if(!files.length)return;
      for(const f of files){
        const id=uid();
        await IDB.put('ref_'+id,f,f.type,f.name);
        let text='';
        if(/^(text\/|application\/(json|javascript|xml))/.test(f.type)||/\.(txt|md|json|csv|srt)$/i.test(f.name)){try{text=await f.text()}catch{}}
        S.refs.push({id,groupId:curG.id,name:f.name,type:f.type||'file',size:f.size||0,text});
      }
      ls.set('ja_refs',S.refs);
      if(S.driveToken)syncAllToDrive();
      openAiSheet('refs');toast(`Added ${files.length} file(s) to ${curG.name}`);
    };
    $('#syncRefGrpDriveBtn').onclick=()=>{if(!S.driveToken)connectGoogleDrive();else syncAllToDrive()};
    if($('#delRefGrpBtn'))$('#delRefGrpBtn').onclick=()=>{
      const rmFiles=S.refs.filter(r=>r.groupId===curG.id);
      rmFiles.forEach(r=>IDB.del('ref_'+r.id));
      S.refs=S.refs.filter(r=>r.groupId!==curG.id);ls.set('ja_refs',S.refs);
      S.refGroups=S.refGroups.filter(g=>g.id!==curG.id);
      S.activeRefGroupIds=S.activeRefGroupIds.filter(x=>x!==curG.id);
      S.selectedRefGroupId=S.refGroups[0]?.id||null;
      saveRefGroups();openAiSheet('refs');toast('Deleted reference group');
    };
    $('#refGrpFiles').querySelectorAll('[data-rfdel]').forEach(btn=>btn.onclick=()=>{
      const rid=btn.dataset.rfdel;
      IDB.del('ref_'+rid);
      S.refs=S.refs.filter(r=>r.id!==rid);
      ls.set('ja_refs',S.refs);openAiSheet('refs');toast('Removed reference file');
    });
  }
  else if(S.aiTab==='agents'){
    const p=PROVIDERS.find(x=>x.id===S.prov)||PROVIDERS[0];
    const activeModel=S.modelOverrides[p.id]||p.model;
    const isModelsView=S.aiSubView==='models';
    const effUrl=(p.mode==='webhook'||p.mode==='proxy')?(S.customUrls[p.id]||p.apiUrl):p.apiUrl;
    const isLocalHost=effUrl.startsWith('http://localhost')||effUrl.startsWith('http://127.0.0.1');
    const isWorkers=p.mode==='workers';
    const isCustomUrl=p.mode==='webhook'||p.mode==='proxy';
    const cntAll=PROVIDERS.length;
    const cntFree=PROVIDERS.filter(x=>x.billingGroup==='free').length;
    const cntLimit=PROVIDERS.filter(x=>x.billingGroup==='free-limit').length;
    const cntPaid=PROVIDERS.filter(x=>x.billingGroup==='paid').length;
    const tierFilters=[['all','All Tiers'],['free-nokey','No Key'],['local','Local'],['free-tier','Free Quota'],['open-source','Open Source'],['paid-sota','Paid SOTA']];
    b.insertAdjacentHTML('beforeend',`
      <div class="modal-tabs">
        <button id="aiSubPromptBtn" class="${!isModelsView?'on':''}">Prompt &amp; Recipes</button>
        <button id="aiSubModelsBtn" class="${isModelsView?'on':''}">Models &amp; Keys (${cntAll})</button>
      </div>
      ${isModelsView?`
      <div class="tier-group-bar" id="billingGroupBar">
        <button class="tier-group-btn ${S.provGroup==='all'?'on':''}" data-grp="all">All (${cntAll})</button>
        <button class="tier-group-btn g-free ${S.provGroup==='free'?'on':''}" data-grp="free">Free (${cntFree})</button>
        <button class="tier-group-btn g-limit ${S.provGroup==='free-limit'?'on':''}" data-grp="free-limit">Limit (${cntLimit})</button>
        <button class="tier-group-btn g-paid ${S.provGroup==='paid'?'on':''}" data-grp="paid">Paid (${cntPaid})</button>
      </div>
      <div class="row-nb" style="margin-bottom:8px" id="tierPills">
        ${tierFilters.map(([id,l])=>`<button class="pill ${S.provTier===id?'on':''}" style="height:26px;min-height:26px;font-size:11px" data-tier="${id}">${esc(l)}</button>`).join('')}
      </div>
      <input id="provSearch" class="inp" placeholder="Search 49 providers or models...">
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
        <label class="lbl">Model ID</label>
        <div class="row" style="margin-bottom:8px">
          <input id="agentModel" class="inp" style="flex:1" value="${esc(activeModel)}" placeholder="Model identifier...">
          <button id="agentModelPick" class="pill" style="height:38px" title="Choose model">Models ▾</button>
        </div>
        ${isCustomUrl?`<label class="lbl">Custom HTTPS API / Gateway URL</label><input id="agentCustomUrl" class="inp" type="url" value="${esc(S.customUrls[p.id]||'')}" placeholder="https://your-gateway.example.com/v1/chat/completions" style="margin-bottom:8px">`:''}
        ${isWorkers?`<div style="font-size:11px;color:var(--ok);margin-bottom:6px">✓ Runs free on Cloudflare Workers AI (${esc(getApiAiUrl())}).</div>
        <div class="row" style="margin-bottom:8px">
          <input id="workerUrlInp" class="inp" style="flex:1" value="${esc(S.workerUrl)}" placeholder="Custom Worker URL (optional)">
          <input id="workerTokInp" class="inp" type="password" style="flex:1" value="${esc(S.workerToken)}" placeholder="X-Jadoon-Token (if set)">
        </div>`:`
        <div class="row" style="justify-content:space-between;margin-bottom:4px">
          <label class="lbl" style="margin:0">API Key ${p.needsKey?'':'(Optional)'}</label>
          <button id="persistKeyBtn" class="pill ${S.persistKeys?'acc':''}" style="height:24px;min-height:24px;font-size:11px;padding:0 8px">${S.persistKeys?'Remember in Browser':'Session-Only (Safer)'}</button>
        </div>
        <input id="agentKey" class="inp" type="password" value="${esc(S.keys[p.id]||'')}" placeholder="${isLocalHost?'Leave blank for local server':'Paste API key...'}" style="margin-bottom:8px">`}
        <button id="agentVerifyBtn" class="pill" style="width:100%">✓ ${isWorkers?'Test Workers AI':'Verify Connection'}</button>
        <div id="agentLog" class="ai-log"><span class="inf">Select a provider &amp; verify connection.</span></div>
      </div>`:`
      <div class="glass" style="padding:12px;border-radius:16px">
        <div class="lbl">1-Click Offline Editing Recipes</div>
        <div class="row-nb" style="margin-bottom:10px" id="recipeRow">
          ${AGENT_RECIPES.map((r,i)=>`<button class="pill" style="height:28px;min-height:28px;font-size:11px" data-rec="${i}">⚡ ${esc(r.n)}</button>`).join('')}
        </div>
        <label class="lbl">Agent Task</label>
        <textarea id="agentPrompt" class="inp" style="min-height:72px" placeholder="Make a bold 9:16 intro with Anton font, purple glow, pop animation and whoosh SFX"></textarea>
        <div class="row" style="margin-top:6px;justify-content:space-between">
          <span style="font-size:11px;color:var(--mut)">Ref Group: <strong style="color:var(--acc2)">${esc(S.activeRefGroupIds.length?S.refGroups.filter(g=>S.activeRefGroupIds.includes(g.id)).map(g=>g.name).join(', '):'Auto-match')}</strong></span>
          <button id="agentOpenRefsBtn" class="pill" style="height:24px;min-height:24px;font-size:11px;padding:0 8px">Manage Refs</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button id="agentRunBtn" class="pill acc" style="flex:1">✦ Run Agent</button>
          <button id="agentSaveRefBtn" class="pill">💾 Save Ref</button>
        </div>
        <div id="agentLog" class="ai-log"><span class="inf">${isWorkers?'Ready! Runs free on Cloudflare Workers AI.':'Active model: '+esc(p.name)+' · '+esc(activeModel)}</span></div>
      </div>`}`);

    const saveKey=(id,val)=>{
      S.keys[id]=val;
      if(S.persistKeys)ls.set('ja_keys',S.keys);
      else{ss.set('ja_keys',S.keys);ls.set('ja_keys',{})}
    };
    $('#aiSubPromptBtn').onclick=()=>{S.aiSubView='prompt';openAiSheet('agents')};
    $('#aiSubModelsBtn').onclick=()=>{S.aiSubView='models';openAiSheet('agents')};

    async function callAgentProxy(payload){
      const hdr={'Content-Type':'application/json'};
      const tok=getWorkerToken();
      if(tok)hdr['X-Jadoon-Token']=tok;
      const res=await fetch(getApiAiUrl(),{method:'POST',headers:hdr,body:JSON.stringify(payload)});
      const data=await res.json().catch(()=>({}));
      if(!res.ok&&!data.error)data.error='HTTP '+res.status;
      if(!res.ok&&data.ok===undefined)data.ok=false;
      if(!res.ok&&typeof toast==='function')toast(data.error||('AI proxy error '+res.status));
      return data;
    }


    if(isModelsView){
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
        $('#provGrid').querySelectorAll('[data-pid]').forEach(el=>el.onclick=()=>{S.prov=el.dataset.pid;ls.set('ja_prov',S.prov);openAiSheet('agents')});
      };
      drawProv('');
      $('#provSearch').oninput=e=>drawProv(e.target.value.toLowerCase());
      $('#agentModel').oninput=e=>{S.modelOverrides[p.id]=e.target.value.trim();ls.set('ja_models',S.modelOverrides)};
      $('#agentModelPick').onclick=()=>openPicker(`${p.name} Models`,p.altModels,S.modelOverrides[p.id]||p.model,v=>{S.modelOverrides[p.id]=v;ls.set('ja_models',S.modelOverrides);$('#agentModel').value=v;toast('Model → '+v)});
      if($('#persistKeyBtn'))$('#persistKeyBtn').onclick=()=>{S.persistKeys=!S.persistKeys;ls.set('ja_persist_keys',S.persistKeys);if(S.persistKeys)ls.set('ja_keys',S.keys);else{ss.set('ja_keys',S.keys);ls.set('ja_keys',{})}openAiSheet('agents')};
      if($('#agentKey'))$('#agentKey').oninput=e=>saveKey(p.id,e.target.value.trim());
      if($('#agentCustomUrl'))$('#agentCustomUrl').oninput=e=>{S.customUrls[p.id]=e.target.value.trim();ls.set('ja_custom_urls',S.customUrls)};
      if($('#workerUrlInp'))$('#workerUrlInp').oninput=e=>{S.workerUrl=e.target.value.trim();ls.set('ja_worker_url',S.workerUrl)};
      if($('#workerTokInp'))$('#workerTokInp').oninput=e=>{S.workerToken=e.target.value.trim();ss.set('ja_worker_token',S.workerToken);if(S.persistKeys)ls.set('ja_worker_token',S.workerToken)};
      $('#agentVerifyBtn').onclick=async()=>{
        const key=$('#agentKey')?$('#agentKey').value.trim():'';
        const mdl=$('#agentModel').value.trim()||p.model;
        const log=$('#agentLog');
        if(p.needsKey&&!key){log.innerHTML='<span class="er">✗ Enter an API key first.</span>';return}
        if(!isWorkers&&$('#agentKey'))saveKey(p.id,key);
        log.innerHTML=`<span class="inf">Checking ${esc(p.name)} (${esc(mdl)})...</span>`;
        try{
          if(isLocalHost){const res=await fetch(p.apiUrl,key?{headers:{Authorization:`Bearer ${key}`}}:{});log.innerHTML=res.ok?`<span class="ok">✓ Connected to local ${esc(p.name)}!</span>`:`<span class="er">✗ Local HTTP ${res.status}</span>`;return}
          const targetUrl=isCustomUrl?(S.customUrls[p.id]||''):p.apiUrl;
          if(isCustomUrl&&!targetUrl){log.innerHTML='<span class="er">✗ Enter your custom HTTPS API/Gateway URL first.</span>';return}
          const out=await callAgentProxy({action:'verify',mode:p.mode,apiUrl:targetUrl,model:mdl,key});
          if(out.ok){log.innerHTML=`<span class="ok">✓ Verified ${esc(p.name)} ready!</span>`;drawProv($('#provSearch').value.toLowerCase())}
          else log.innerHTML=`<span class="er">✗ ${esc(out.error||('HTTP '+(out.status||'error')))}</span>`;
        }catch{log.innerHTML='<span class="er">✗ Verification failed. Check your Worker deployment or local server.</span>'}
      };
    }else{
      $('#recipeRow').querySelectorAll('[data-rec]').forEach(btn=>btn.onclick=()=>{const r=AGENT_RECIPES[Number(btn.dataset.rec)];const logs=runCommands(r.cmd);$('#agentLog').innerHTML=logs.map(x=>`<div class="${x.startsWith('✓')?'ok':'er'}">${esc(x)}</div>`).join('');toast('Applied '+r.n)});
      if($('#agentOpenRefsBtn'))$('#agentOpenRefsBtn').onclick=()=>openAiSheet('refs');
      if($('#agentSaveRefBtn'))$('#agentSaveRefBtn').onclick=()=>{const cmds=S.lastWorkflow?.commands||'';if(!cmds)return toast('Run an agent or command first');openConfirm({title:'Save Workflow',msg:'Name this Reference Group:',okLabel:'Save',input:'Agent Workflow',onOk:nm=>{if(!nm||!nm.trim())return;const g=saveWorkflowAsRefGroup(nm.trim(),'',cmds);if(g){toast('Saved Reference Group: '+g.name);openAiSheet('refs')}}})};
      $('#agentRunBtn').onclick=async()=>{
        const key=S.keys[p.id]||'';
        const mdl=S.modelOverrides[p.id]||p.model;
        const task=($('#agentPrompt')?.value||'').trim()||($('#globalAiPrompt')?.value||'').trim();
        const log=$('#agentLog');
        if(!task){log.innerHTML='<span class="er">✗ Enter an editing task prompt first.</span>';return}
        if(p.needsKey&&!key){log.innerHTML='<span class="er">✗ Need API key for '+esc(p.name)+' — tap Models &amp; Keys above.</span>';return}
        log.innerHTML=`<span class="inf">Running ${esc(p.name)} · ${esc(mdl)}...</span>`;
        S.lastWorkflow={...(S.lastWorkflow||{}),prompt:task};
        const ctxRes=buildAiContext(task);
        const usedNames=ctxRes.matchedGroups.map(g=>g.name).join(', ');
        if(usedNames)log.innerHTML=`<span class="inf">Matched Reference Group: ${esc(usedNames)} · Running ${esc(p.name)}...</span>`;
        const sys='Reply ONLY with raw Jadoon Agency commands, one per line. No markdown fences or explanations. Supported:\n'+CMD_DOCS.map(c=>c[0]).join('\n')+(ctxRes.text?'\n\n'+ctxRes.text:'');
        try{
          let outText='';
          const targetUrl=isCustomUrl?(S.customUrls[p.id]||''):p.apiUrl;
          if(isCustomUrl&&!targetUrl){log.innerHTML='<span class="er">✗ Set custom HTTPS API URL in Models &amp; Keys.</span>';return}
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
          log.innerHTML=(usedNames?`<div class="inf">✓ Used Reference Group: ${esc(usedNames)}</div>`:'')+logs.map(x=>`<div class="${x.startsWith('✓')?'ok':'er'}">${esc(x)}</div>`).join('');
        }catch{log.innerHTML='<span class="er">✗ Request failed. Check network or Worker deployment.</span>'}
      };
    }
  }
  $('#aiSheet').classList.remove('hidden');
}

/* ====== TIMELINE OPS (SPLIT SELECTED/ALL, FRAME TOLERANCE, KF SHIFT, GROUP/MERGE) ====== */
function closeEditSheet(){
  $('#editSheet')?.classList.add('hidden');
  $('#studio')?.classList.remove('editing-open');
  if(!$('#studio')?.classList.contains('hidden')){sizeStage();renderFrame()}
}
function resolveCutTime(c,t=S.t){
  if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.dur)||c.dur<=0)return null;
  const fr=1/Math.max(12,S.fps||30);
  const edgeTol=fr*1.5;
  const start=c.start,end=c.start+c.dur;
  if(c.dur<=fr*2.2)return null;
  if(t>=start-edgeTol&&t<=start+fr)return {time:start+fr,snapped:true,edge:'start'};
  if(t>=end-fr&&t<=end+edgeTol)return {time:end-fr,snapped:true,edge:'end'};
  if(t>start+fr&&t<end-fr)return {time:t,snapped:false,edge:null};
  return null;
}
function doSplit(mode='selected'){
  const candidates=mode==='all'
    ? S.clips.filter(c=>!isClipLocked(c))
    : (()=> {
        const sel=getSelectedClips();
        const expanded=new Set(sel.map(x=>x.id));
        sel.forEach(c=>{if(c.groupId)S.clips.filter(x=>x.groupId===c.groupId).forEach(g=>expanded.add(g.id))});
        return S.clips.filter(c=>expanded.has(c.id)&&!isClipLocked(c));
      })();
  const pairs=candidates.map(c=>({c,cut:resolveCutTime(c,S.t)})).filter(x=>x.cut);
  if(!pairs.length)return toast(mode==='all'?'No unlocked clips under playhead':'Move playhead inside selected clip');
  snapHist();
  const newIds=[];let anySnapped=false;
  pairs.forEach(({c,cut})=>{
    if(cut.snapped)anySnapped=true;
    const splitT=cut.time;
    const leftDur=splitT-c.start;
    const rDur=c.start+c.dur-splitT;
    const allKfs=Array.isArray(c.kfs)?c.kfs.map(k=>({...k})):[];
    const leftKfs=allKfs.filter(kf=>kf.t<=leftDur);
    const rightKfs=allKfs.filter(kf=>kf.t>leftDur).map(kf=>({...kf,t:Number((kf.t-leftDur).toFixed(4))}));
    c.dur=leftDur;
    c.kfs=leftKfs;
    const nc={...JSON.parse(JSON.stringify(c)),id:uid(),start:splitT,dur:rDur,sourceOffset:(c.sourceOffset||0)+leftDur,kfs:rightKfs};
    S.clips.push(nc);
    if(c.kind==='image'||c.kind==='video'||c.kind==='audio')cloneClipMedia(c.id,nc.id,c.kind);
    newIds.push(nc.id);
  });
  S.selId=newIds[newIds.length-1]||S.selId;
  S.selIds=newIds;
  recalcDur();renderAll();
  toast(`Split ${pairs.length} clip(s)${anySnapped?' (snapped 1fr inside boundary)':''}`);
}
function updateGroupMergeBtn(){
  const btn=$('#groupMergeBtn');
  if(!btn)return;
  const sel=getSelectedClips();
  const isCompound=sel.length===1&&sel[0].kind==='compound';
  const isGrouped=sel.length>0&&sel.every(x=>x.groupId&&x.groupId===sel[0].groupId);
  if(isCompound||isGrouped){
    btn.textContent='Unmerge';
    btn.classList.add('acc');
  }else if(sel.length>=2){
    btn.textContent=`Merge (${sel.length})`;
    btn.classList.add('acc');
  }else{
    btn.textContent='Merge';
    btn.classList.remove('acc');
  }
}
function groupOrMergeSelected(){
  const sel=getSelectedClips().filter(c=>!isClipLocked(c));
  if(sel.length<2)return toast('Select 2+ clips to merge (use Select on phone or Shift+Click)');
  snapHist();
  const start=Math.min(...sel.map(c=>c.start));
  const end=Math.max(...sel.map(c=>c.start+c.dur));
  const allSound=sel.every(c=>c.kind==='audio'||c.kind==='sfx');
  const tid=findFreeTrack(allSound?'sound':'visual',start,end-start);
  const comp=mkClip({track:tid,kind:'compound',name:`Merged (${sel.length})`,start,dur:Math.max(0.3,end-start),children:JSON.parse(JSON.stringify(sel))});
  const rm=new Set(sel.map(c=>c.id));
  S.clips=S.clips.filter(c=>!rm.has(c.id));
  S.clips.push(comp);
  S.selId=comp.id;S.selIds=[comp.id];S.selectMode=false;
  const smBtn=$('#selectModeBtn');if(smBtn){smBtn.classList.remove('on');smBtn.setAttribute('aria-pressed','false')}
  haptic(14);recalcDur();renderAll();toast(`Merged ${sel.length} clips — tap Unmerge anytime`);
}
function ungroupOrUnmergeSelected(){
  const sel=getSelectedClips();
  if(!sel.length)return;
  const comps=sel.filter(c=>c.kind==='compound'&&Array.isArray(c.children)&&c.children.length);
  if(comps.length){
    snapHist();
    const restoredIds=[];
    comps.forEach(comp=>{
      const minSt=Math.min(...comp.children.map(ch=>ch.start||0));
      const shift=comp.start-minSt;
      comp.children.forEach(ch=>{
        const nc=JSON.parse(JSON.stringify(ch));
        nc.start=Math.max(0,(nc.start||0)+shift);
        nc.groupId=null;
        const isSnd=(nc.kind==='audio'||nc.kind==='sfx');
        if(!S.tracks.some(t=>t.id===nc.track))nc.track=findFreeTrack(isSnd?'sound':'visual',nc.start,nc.dur||1);
        S.clips.push(nc);
        restoredIds.push(nc.id);
      });
      S.clips=S.clips.filter(x=>x.id!==comp.id);
    });
    S.selIds=restoredIds;S.selId=restoredIds[0]||null;
    haptic(12);recalcDur();renderAll();toast(`Unmerged into ${restoredIds.length} clips`);
    return;
  }
  const gids=new Set(sel.map(c=>c.groupId).filter(Boolean));
  if(gids.size){
    snapHist();
    S.clips.forEach(c=>{if(gids.has(c.groupId))c.groupId=null});
    haptic(10);renderAll();toast('Unmerged group');
  }
}
function extractVideoAudio(vidClip){
  if(!vidClip||vidClip.kind!=='video')return;
  if(S.clips.some(x=>x.linkedVideoId===vidClip.id))return toast('Audio already extracted to Sound layer');
  snapHist();
  const sid=uid();
  const tid=findFreeTrack('sound',vidClip.start,vidClip.dur);
  const aClip=mkClip({id:sid,track:tid,kind:'audio',name:vidClip.name+' (Sound)',start:vidClip.start,dur:vidClip.dur,sourceOffset:vidClip.sourceOffset||0,vol:vidClip.vol??100,linkedVideoId:vidClip.id});
  vidClip.mute=true;
  S.clips.push(aClip);
  cloneClipMedia(vidClip.id,sid,'audio');
  haptic(12);recalcDur();renderAll();toast('Extracted audio to Sound layer');
}
function reattachVideoAudio(clip){
  const vid=clip.kind==='video'?clip:S.clips.find(x=>x.id===clip.linkedVideoId);
  if(!vid)return;
  const detached=S.clips.filter(x=>x.linkedVideoId===vid.id);
  if(!detached.length)return;
  snapHist();
  detached.forEach(a=>{pauseClipMedia(a.id);S.clips=S.clips.filter(x=>x.id!==a.id)});
  vid.mute=false;
  S.selId=vid.id;S.selIds=[vid.id];
  haptic(12);recalcDur();renderAll();toast('Merged sound back into video');
}
function doCutLeft(){
  const c=curClip();if(!c)return toast('Select a clip first to cut left');
  if(isClipLocked(c))return toast('Track is locked');
  const cut=resolveCutTime(c,S.t);
  if(cut){snapHist();const d=cut.time-c.start;c.start=cut.time;c.dur-=d;c.sourceOffset=(c.sourceOffset||0)+d;if(Array.isArray(c.kfs)&&c.kfs.length){c.kfs=c.kfs.map(k=>({...k,t:Number((k.t-d).toFixed(4))})).filter(k=>k.t>=0&&k.t<=c.dur)}S.t=cut.time;haptic(10);recalcDur();renderAll();toast(`Trimmed left edge${cut.snapped?' (snapped 1fr inside boundary)':''}`)}
  else toast('Move playhead inside the selected clip');
}
function doCutRight(){
  const c=curClip();if(!c)return toast('Select a clip first to cut right');
  if(isClipLocked(c))return toast('Track is locked');
  const cut=resolveCutTime(c,S.t);
  if(cut){snapHist();c.dur=cut.time-c.start;if(Array.isArray(c.kfs)&&c.kfs.length){c.kfs=c.kfs.filter(k=>k.t<=c.dur)}S.t=cut.time;haptic(10);recalcDur();renderAll();toast(`Trimmed right edge${cut.snapped?' (snapped 1fr inside boundary)':''}`)}
  else toast('Move playhead inside the selected clip');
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
  const payload={schemaVersion:2,note:'Timeline & clip metadata only; raw media stays in browser IndexedDB.',ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,qual:curP?.qual||'1080p HD',bg:S.bg,tracks:S.tracks,clips:S.clips};
  const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='jadoon-project.json';a.click();safeRevoke(u);toast('JSON exported');
}
function getExportDims(q){
  const shortSide={'720p HD':720,'1080p HD':1080,'2K QHD':1440,'4K UHD':2160}[q]||1080;
  const bw=Math.max(1,S.w||540),bh=Math.max(1,S.h||960);
  const scale=bw<=bh?(shortSide/bw):(shortSide/bh);
  return {
    w:Math.max(2,Math.round((bw*scale)/2)*2),
    h:Math.max(2,Math.round((bh*scale)/2)*2),
    scale
  };
}
function getExportScale(q){return getExportDims(q).scale}
let _expCancel=null;
function renderFrameTo(targetCtx,outW,outH){
  // Render composition natively at target resolution by scaling the vector/media coordinate space
  const origCv=cv,origW=S.w,origH=S.h;
  const sx=outW/origW,sy=outH/origH;
  const backupW=origCv.width,backupH=origCv.height;
  try{
    if(origCv.width!==outW||origCv.height!==outH){origCv.width=outW;origCv.height=outH}
    ctx.save();
    ctx.setTransform(sx,0,0,sy,0,0);
    renderFrame();
    ctx.restore();
    targetCtx.clearRect(0,0,outW,outH);
    targetCtx.drawImage(origCv,0,0,outW,outH);
  }finally{
    if(origCv.width!==backupW||origCv.height!==backupH){origCv.width=backupW;origCv.height=backupH}
  }
}
async function renderOfflineAudioMix(totalDurSec,speed){
  const sampleRate=48000,channels=2;
  const frameCount=Math.max(1,Math.ceil(totalDurSec*sampleRate));
  const OfflineCtx=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!OfflineCtx)return {buffer:null,warnings:['OfflineAudioContext unavailable — export is video-only.'],hasAudioClips:false};
  const off=new OfflineCtx(channels,frameCount,sampleRate);
  const warnings=[];
  const mediaClips=S.clips.filter(c=>(c.kind==='audio'||c.kind==='video')&&!c.mute&&isTrackVisible(c.track));
  const sfxClips=S.clips.filter(c=>c.kind==='sfx'&&!c.mute&&isTrackVisible(c.track));
  let contributed=0;

  // 1. Decode & schedule video/audio clips deterministically
  for(const c of mediaClips){
    try{
      let ab=null;
      const rec=await IDB.get(c.id);
      if(rec?.blob){ab=await rec.blob.arrayBuffer()}
      else if(S.mediaMap[c.id]?.src){
        const r=await fetch(S.mediaMap[c.id].src);
        ab=await r.arrayBuffer();
      }
      if(!ab){warnings.push(`Audio missing for "${c.name||c.kind}"`);continue}
      const decoded=await off.decodeAudioData(ab.slice(0));
      const src=off.createBufferSource();
      src.buffer=decoded;
      const clipSpd=clamp(c.speed||1,0.25,4);
      src.playbackRate.value=clamp(speed*clipSpd,0.25,4);
      const low=off.createBiquadFilter();low.type='lowshelf';low.frequency.value=220;low.gain.value=c.eqLow||0;
      const mid=off.createBiquadFilter();mid.type='peaking';mid.frequency.value=1200;mid.Q.value=1.0;mid.gain.value=c.eqMid||0;
      const high=off.createBiquadFilter();high.type='highshelf';high.frequency.value=4200;high.gain.value=c.eqHigh||0;
      const gain=off.createGain();
      const baseVol=clamp((c.vol??100)/100,0,2);
      const startAt=Math.max(0,(c.start||0)/speed);
      const playDur=Math.max(0.01,(c.dur||0)/speed);
      const offset=Math.max(0,c.sourceOffset||0);
      const fi=Math.min(playDur*0.5,Math.max(0,(c.fadeIn||0)/speed));
      const fo=Math.min(playDur*0.5,Math.max(0,(c.fadeOut||0)/speed));
      if(fi>0){gain.gain.setValueAtTime(0.0001,startAt);gain.gain.linearRampToValueAtTime(baseVol,startAt+fi)}
      else{gain.gain.setValueAtTime(baseVol,startAt)}
      if(fo>0){gain.gain.setValueAtTime(baseVol,Math.max(startAt,startAt+playDur-fo));gain.gain.linearRampToValueAtTime(0.0001,startAt+playDur)}
      src.connect(low);low.connect(mid);mid.connect(high);
      if(off.createStereoPanner){const pan=off.createStereoPanner();pan.pan.value=clamp((c.pan||0)/100,-1,1);high.connect(pan);pan.connect(gain)}
      else{high.connect(gain)}
      gain.connect(off.destination);
      src.start(startAt,Math.min(offset,Math.max(0,decoded.duration-0.01)),Math.max(0.01,(c.dur||decoded.duration)*clipSpd));
      contributed++;
    }catch(e){warnings.push(`Skipped audio for "${c.name||c.kind}"`)}
  }

  // 2. Render synthesized SFX deterministically at exact timeline positions (P0-2 fix)
  for(const c of sfxClips){
    try{
      const idx=Number(c.sfxIdx??0)||0;
      const s=SFX_LIB[Math.abs(idx)%SFX_LIB.length];
      if(!s)continue;
      const startAt=Math.max(0,(c.start||0)/speed);
      if(startAt>=totalDurSec)continue;
      const dur=Math.max(0.05,(s.dur||0.3)/speed);
      const peak=clamp(0.18*((c.vol??100)/100),0.002,0.5);
      const fi=Math.min(dur*0.4,Math.max(0.005,(c.fadeIn||0.01)/speed));
      const osc=off.createOscillator();
      const gain=off.createGain();
      osc.type=s.type||'sine';
      osc.frequency.setValueAtTime(Math.max(20,(s.freq||440)*speed),startAt);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40,(s.freq||440)*0.35*speed),startAt+dur);
      gain.gain.setValueAtTime(0.0001,startAt);
      gain.gain.linearRampToValueAtTime(peak,startAt+fi);
      gain.gain.exponentialRampToValueAtTime(0.0001,startAt+dur);
      osc.connect(gain);
      if(off.createStereoPanner){const pan=off.createStereoPanner();pan.pan.value=clamp((c.pan||0)/100,-1,1);gain.connect(pan);pan.connect(off.destination)}
      else{gain.connect(off.destination)}
      osc.start(startAt);
      osc.stop(Math.min(totalDurSec,startAt+dur+0.02));
      contributed++;
    }catch{}
  }

  const hasAudioClips=mediaClips.length+sfxClips.length>0;
  if(!hasAudioClips)return {buffer:null,warnings,hasAudioClips:false};
  if(contributed===0){warnings.push('No audio clips contributed to export.');return {buffer:null,warnings,hasAudioClips:true}}
  const buffer=await off.startRendering();
  return {buffer,warnings,hasAudioClips:true};
}
async function pickVideoEncoderConfig(w,h,fps){
  if(typeof window.VideoEncoder!=='function')return null;
  const bitrate=Math.round(clamp(w*h*fps*0.09,1_200_000,18_000_000));
  const candidates=[
    {codec:'vp09.00.10.08',mux:'V_VP9',label:'VP9'},
    {codec:'vp8',mux:'V_VP8',label:'VP8'}
  ];
  for(const cand of candidates){
    try{
      const cfg={codec:cand.codec,width:w,height:h,bitrate,framerate:fps};
      const sup=await VideoEncoder.isConfigSupported(cfg);
      if(sup&&sup.supported)return {cfg,mux:cand.mux,label:cand.label};
    }catch{}
  }
  return null;
}
async function saveExportBlob(blob,filename,mime='video/webm',desc='WebM Video'){
  const ext=filename.includes('.')?filename.slice(filename.lastIndexOf('.')):'.bin';
  if(typeof window.showSaveFilePicker==='function'){
    try{
      const accept={};accept[mime]=[ext];
      const handle=await window.showSaveFilePicker({suggestedName:filename,types:[{description:desc,accept}]});
      const writable=await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    }catch(e){if(e&&e.name==='AbortError')return false}
  }
  const u=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=u;a.download=filename;a.click();
  safeRevoke(u);
  return true;
}
function guessExtFromMime(mime,name=''){
  if(name&&name.includes('.'))return name.slice(name.lastIndexOf('.')).toLowerCase().replace(/[^.a-z0-9]/g,'')||'.bin';
  const m=String(mime||'').toLowerCase();
  if(m.includes('mp4'))return '.mp4';
  if(m.includes('webm'))return '.webm';
  if(m.includes('png'))return '.png';
  if(m.includes('jpeg')||m.includes('jpg'))return '.jpg';
  if(m.includes('webp'))return '.webp';
  if(m.includes('mpeg')||m.includes('mp3'))return '.mp3';
  if(m.includes('wav'))return '.wav';
  if(m.includes('ogg'))return '.ogg';
  return '.bin';
}
async function exportZip(){
  if(!window.fflate||typeof window.fflate.zipSync!=='function'){
    toast('ZIP library (fflate) unavailable — exporting metadata JSON instead');
    exportJson();
    return;
  }
  try{
    if($('#expStatus'))$('#expStatus').textContent='Packing project & media into ZIP...';
    const curP=S.projects.find(x=>x.id===S.pid);
    const files={};
    const mediaManifest={};
    const seen=new Set();
    const gather=async(clipList)=>{
      for(const c of (clipList||[])){
        if(!c||seen.has(c.id))continue;
        if(c.kind==='image'||c.kind==='video'||c.kind==='audio'){
          seen.add(c.id);
          const rec=await IDB.get(c.id);
          if(rec&&rec.blob){
            const ext=guessExtFromMime(rec.type||rec.blob.type,rec.name||c.name);
            const entryPath=`media/${c.id}${ext}`;
            const buf=new Uint8Array(await rec.blob.arrayBuffer());
            files[entryPath]=buf;
            c.bytes=buf.byteLength;
            mediaManifest[c.id]={path:entryPath,type:rec.type||rec.blob.type||'application/octet-stream',name:rec.name||c.name||c.id,bytes:buf.byteLength};
          }
        }
        if(Array.isArray(c.children))await gather(c.children);
      }
    };
    const clipsCopy=JSON.parse(JSON.stringify(S.clips));
    await gather(clipsCopy);
    const payload={
      schemaVersion:3,
      app:'Jadoon Agency Studio',
      exportedAt:new Date().toISOString(),
      name:curP?.name||'Jadoon Project',
      ratio:S.ratio,w:S.w,h:S.h,fps:S.fps,dur:S.dur,qual:curP?.qual||'1080p HD',bg:S.bg,
      tracks:S.tracks,clips:clipsCopy,mediaManifest
    };
    files['project.json']=window.fflate.strToU8(JSON.stringify(payload,null,2));
    const zipped=window.fflate.zipSync(files,{level:6});
    const blob=new Blob([zipped],{type:'application/zip'});
    const safeName=(curP?.name||'jadoon-project').replace(/[^a-z0-9-_]+/gi,'-').replace(/^-+|-+$/g,'')||'jadoon-project';
    const saved=await saveExportBlob(blob,`${safeName}-backup.zip`,'application/zip','ZIP Project Backup');
    const msg=saved?`Saved "${safeName}-backup.zip" in Downloads (${Object.keys(mediaManifest).length} media files · ${fmtBytes(zipped.byteLength)})`:'ZIP backup canceled.';
    if($('#expStatus'))$('#expStatus').textContent=msg;
    toast(msg);
  }catch(e){
    logCrash('ZIP export failed: '+(e?.message||e),'exportZip');
    toast('ZIP export failed: '+(e?.message||'unknown error'));
  }
}
async function importZip(file){
  if(!window.fflate||typeof window.fflate.unzipSync!=='function'){
    toast('ZIP library (fflate) unavailable');
    return;
  }
  try{
    const bytes=new Uint8Array(await file.arrayBuffer());
    const entries=window.fflate.unzipSync(bytes);
    const projRaw=entries['project.json'];
    if(!projRaw)throw new Error('Missing project.json in ZIP');
    const o=JSON.parse(window.fflate.strFromU8(projRaw));
    if(!o||typeof o!=='object')throw new Error('Invalid project.json');
    const p=seedProject(o.name||file.name.replace(/\.zip$/i,''),typeof o.ratio==='string'?o.ratio:'9:16 Reel',clamp(Number(o.fps)||30,15,60),typeof o.qual==='string'?o.qual:'1080p HD');
    const validKinds=new Set(['video','image','audio','sfx','text','shape','compound']);
    const rawTracks=Array.isArray(o.tracks)?o.tracks.filter(t=>t&&typeof t.id==='string'&&(t.type==='visual'||t.type==='sound'||t.type==='audio'||t.type==='sfx')):p.tracks;
    p.tracks=rawTracks.length?rawTracks:p.tracks;
    const rawClips=Array.isArray(o.clips)?o.clips.filter(c=>c&&typeof c.id==='string'&&validKinds.has(c.kind)&&Number.isFinite(Number(c.start))&&Number.isFinite(Number(c.dur))&&Number(c.dur)>0):p.clips;
    p.clips=rawClips;
    p.dur=clamp(Number(o.dur)||p.dur,0.5,3600);
    p.w=clamp(Number(o.w)||p.w,160,3840);
    p.h=clamp(Number(o.h)||p.h,160,3840);
    p.qual=typeof o.qual==='string'?o.qual:p.qual;
    p.bg=typeof o.bg==='string'?o.bg:p.bg;
    let restored=0;
    const manifest=o.mediaManifest&&typeof o.mediaManifest==='object'?o.mediaManifest:{};
    for(const [id,meta] of Object.entries(manifest)){
      const data=entries[meta.path];
      if(!data)continue;
      const blob=new Blob([data],{type:meta.type||'application/octet-stream'});
      await IDB.put(id,blob,blob.type,meta.name||id);
      const cl=p.clips.find(x=>x.id===id);if(cl)cl.bytes=data.byteLength;
      restored++;
    }
    S.projects.unshift(p);ls.set('ja_projects',S.projects);renderHub();
    toast(`ZIP restored: ${p.name} (${restored} media file${restored===1?'':'s'})`);
  }catch(e){
    logCrash('ZIP import failed: '+(e?.message||e),'importZip');
    toast('Invalid backup ZIP: '+(e?.message||'unknown error'));
  }
}
async function pickMp4VideoEncoderConfig(w,h,fps){
  if(typeof window.VideoEncoder!=='function')return null;
  const bitrate=Math.round(clamp(w*h*fps*0.1,1_500_000,20_000_000));
  const needsHighLvl=(w*h>2073600)||fps>30;
  const candidates=needsHighLvl
    ? ['avc1.640033','avc1.640032','avc1.640028','avc1.4d002a','avc1.42E01E']
    : ['avc1.640028','avc1.4d001f','avc1.42001f','avc1.42E01E','avc1.640033'];
  for(const codec of candidates){
    try{
      const cfg={codec,width:w,height:h,bitrate,framerate:fps,avc:{format:'avc'}};
      const sup=await VideoEncoder.isConfigSupported(cfg);
      if(sup&&sup.supported)return {cfg,codec,label:'H.264'};
    }catch{}
  }
  return null;
}
async function exportMp4(expQ='1080p HD'){
  if(_expCancel)_expCancel();
  const dims=getExportDims(expQ);
  const targetFps=clamp(S.fps||30,15,60);
  const speed=Math.max(0.25,S.speed||1);
  const contentEnd=getContentEnd();
  const outDurSec=Math.max(0.2,contentEnd/speed);
  const totalFrames=Math.max(1,Math.ceil(outDurSec*targetFps));
  const vSupport=await pickMp4VideoEncoderConfig(dims.w,dims.h,targetFps);
  if(!vSupport||!window.Mp4Muxer||typeof window.Mp4Muxer.Muxer!=='function'){
    toast('MP4 (H.264) unavailable — falling back to WebM');
    if($('#expStatus'))$('#expStatus').textContent='H.264 unavailable — exporting WebM fallback...';
    return exportWebm(expQ);
  }
  const ec=document.createElement('canvas');ec.width=dims.w;ec.height=dims.h;
  const ectx=ec.getContext('2d');
  const setUiActive=on=>{
    if($('#expMp4Btn'))$('#expMp4Btn').classList.toggle('hidden',on);
    if($('#expWebmBtn'))$('#expWebmBtn').classList.toggle('hidden',on);
    if($('#expCancelBtn'))$('#expCancelBtn').classList.toggle('hidden',!on);
    if(on&&$('#expDoneBtn'))$('#expDoneBtn').classList.add('hidden');
  };
  const showDone=()=>{
    if($('#expMp4Btn'))$('#expMp4Btn').classList.remove('hidden');
    if($('#expWebmBtn'))$('#expWebmBtn').classList.remove('hidden');
    if($('#expCancelBtn'))$('#expCancelBtn').classList.add('hidden');
    if($('#expDoneBtn'))$('#expDoneBtn').classList.remove('hidden');
  };
  $('#expBar').style.width='0%';
  setUiActive(true);
  setPlay(false);
  const prevT=S.t;
  let canceled=false,vEnc=null,aEnc=null;
  _expCancel=()=>{
    canceled=true;
    try{vEnc?.close()}catch{}
    try{aEnc?.close()}catch{}
    S.t=prevT;renderFrame();setUiActive(false);_expCancel=null;
    $('#expBar').style.width='0%';
    $('#expStatus').textContent='Export canceled.';
  };
  try{
    $('#expStatus').textContent=`Mixing audio & SFX (${outDurSec.toFixed(1)}s)...`;
    const mix=await renderOfflineAudioMix(outDurSec,speed);
    if(canceled)return;
    let useAudio=false;
    if(mix.buffer&&typeof window.AudioEncoder==='function'){
      try{
        const aSup=await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:128000});
        if(aSup&&aSup.supported)useAudio=true;
      }catch{}
    }
    if(mix.hasAudioClips&&mix.buffer&&!useAudio){
      mix.warnings.push('AAC AudioEncoder unavailable — MP4 is video-only.');
    }
    const target=new window.Mp4Muxer.ArrayBufferTarget();
    const muxer=new window.Mp4Muxer.Muxer({
      target,
      video:{codec:'avc',width:dims.w,height:dims.h},
      audio:useAudio?{codec:'aac',numberOfChannels:2,sampleRate:48000}:undefined,
      fastStart:'in-memory'
    });
    let encErr=null;
    vEnc=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{encErr=e}});
    vEnc.configure(vSupport.cfg);
    if(useAudio){
      aEnc=new AudioEncoder({output:(chunk,meta)=>muxer.addAudioChunk(chunk,meta),error:e=>{encErr=e}});
      aEnc.configure({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:128000});
      const ch0=mix.buffer.getChannelData(0);
      const ch1=mix.buffer.numberOfChannels>1?mix.buffer.getChannelData(1):ch0;
      const step=1024;
      for(let off=0;off<mix.buffer.length;off+=step){
        if(canceled||encErr)break;
        const n=Math.min(step,mix.buffer.length-off);
        const planar=new Float32Array(n*2);
        planar.set(ch0.subarray(off,off+n),0);
        planar.set(ch1.subarray(off,off+n),n);
        const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round((off/48000)*1_000_000),data:planar});
        aEnc.encode(ad);
        ad.close();
        while(aEnc.encodeQueueSize>20)await new Promise(r=>setTimeout(r,2));
      }
      await aEnc.flush();
    }
    const frameDurUs=Math.round(1_000_000/targetFps);
    for(let i=0;i<totalFrames;i++){
      if(canceled||encErr)break;
      S.t=Math.min(contentEnd,(i/targetFps)*speed);
      for(const vc of S.clips){
        if(vc.kind==='video'&&S.t>=vc.start&&S.t<=vc.start+vc.dur){
          const mel=S.mediaMap[vc.id];
          if(mel){
            const lt=Math.max(0,(vc.sourceOffset||0)+(S.t-vc.start));
            if(Math.abs((mel.currentTime||0)-lt)>0.02){
              await new Promise(res=>{const done=()=>{mel.removeEventListener('seeked',done);res()};mel.addEventListener('seeked',done,{once:true});try{mel.currentTime=lt}catch{res()}setTimeout(res,250)});
            }
          }
        }
      }
      renderFrameTo(ectx,dims.w,dims.h);
      const vf=new VideoFrame(ec,{timestamp:Math.round((i/targetFps)*1_000_000),duration:frameDurUs});
      vEnc.encode(vf,{keyFrame:i===0||i%(targetFps*2)===0});
      vf.close();
      while(vEnc.encodeQueueSize>6)await new Promise(r=>setTimeout(r,2));
      if(i%3===0||i===totalFrames-1){
        $('#expBar').style.width=Math.min(99,Math.round(((i+1)/totalFrames)*100))+'%';
        $('#expStatus').textContent=`Encoding MP4 ${dims.w}×${dims.h} · H.264 (${i+1}/${totalFrames} frames)...`;
        await new Promise(r=>setTimeout(r,0));
      }
    }
    if(canceled)return;
    if(encErr)throw encErr;
    await vEnc.flush();
    vEnc.close();vEnc=null;
    if(aEnc){aEnc.close();aEnc=null}
    muxer.finalize();
    const blob=new Blob([target.buffer],{type:'video/mp4'});
    const fname=`jadoon-export-${expQ.split(' ')[0]}.mp4`;
    const saved=await saveExportBlob(blob,fname,'video/mp4','MP4 Video');
    S.t=prevT;renderFrame();_expCancel=null;showDone();
    $('#expBar').style.width=saved?'100%':'0%';
    const warnSuffix=mix.warnings.length?' · ⚠ '+mix.warnings[0]:'';
    $('#expStatus').textContent=saved?`Saved ${dims.w}×${dims.h} .MP4 (${outDurSec.toFixed(1)}s, ${totalFrames} frames @ ${targetFps}fps · H.264${useAudio?'+AAC':''}) ✓${warnSuffix}`:'Save canceled.';
  }catch(e){
    try{vEnc?.close()}catch{}
    try{aEnc?.close()}catch{}
    _expCancel=null;
    S.t=prevT;renderFrame();setUiActive(false);
    toast('MP4 failed — falling back to WebM');
    return exportWebm(expQ);
  }
}
async function exportWebm(expQ='1080p HD'){
  if(_expCancel)_expCancel();
  const dims=getExportDims(expQ);
  const targetFps=clamp(S.fps||30,15,60);
  const speed=Math.max(0.25,S.speed||1);
  const contentEnd=getContentEnd();
  const outDurSec=Math.max(0.2,contentEnd/speed);
  const totalFrames=Math.max(1,Math.ceil(outDurSec*targetFps));
  const ec=document.createElement('canvas');ec.width=dims.w;ec.height=dims.h;
  const ectx=ec.getContext('2d');
  const setUiActive=on=>{
    if($('#expMp4Btn'))$('#expMp4Btn').classList.toggle('hidden',on);
    if($('#expWebmBtn'))$('#expWebmBtn').classList.toggle('hidden',on);
    if($('#expCancelBtn'))$('#expCancelBtn').classList.toggle('hidden',!on);
    if(on&&$('#expDoneBtn'))$('#expDoneBtn').classList.add('hidden');
  };
  const showDone=()=>{
    if($('#expMp4Btn'))$('#expMp4Btn').classList.remove('hidden');
    if($('#expWebmBtn'))$('#expWebmBtn').classList.remove('hidden');
    if($('#expCancelBtn'))$('#expCancelBtn').classList.add('hidden');
    if($('#expDoneBtn'))$('#expDoneBtn').classList.remove('hidden');
  };
  $('#expBar').style.width='0%';
  setUiActive(true);
  setPlay(false);
  const prevT=S.t;

  // Primary path: True offline WebCodecs + OfflineAudioContext (incl. SFX) + JaWebmMuxer
  const vSupport=await pickVideoEncoderConfig(dims.w,dims.h,targetFps);
  if(vSupport&&typeof window.JaWebmMuxer==='function'){
    let canceled=false,vEnc=null,aEnc=null;
    _expCancel=()=>{
      canceled=true;
      try{vEnc?.close()}catch{}
      try{aEnc?.close()}catch{}
      S.t=prevT;renderFrame();setUiActive(false);_expCancel=null;
      $('#expBar').style.width='0%';
      $('#expStatus').textContent='Export canceled.';
    };
    try{
      $('#expStatus').textContent=`Mixing audio & SFX (${outDurSec.toFixed(1)}s)...`;
      const mix=await renderOfflineAudioMix(outDurSec,speed);
      if(canceled)return;
      let useAudio=false;
      if(mix.buffer&&typeof window.AudioEncoder==='function'){
        try{
          const aSup=await AudioEncoder.isConfigSupported({codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:128000});
          if(aSup&&aSup.supported)useAudio=true;
        }catch{}
      }
      if(mix.hasAudioClips&&mix.buffer&&!useAudio){
        mix.warnings.push('Opus AudioEncoder unavailable — video-only export.');
      }
      const muxer=new window.JaWebmMuxer({
        width:dims.w,height:dims.h,codec:vSupport.mux,fps:targetFps,
        hasAudio:useAudio,sampleRate:48000,channels:2,durationMs:outDurSec*1000
      });
      let encErr=null;
      vEnc=new VideoEncoder({
        output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),
        error:e=>{encErr=e}
      });
      vEnc.configure(vSupport.cfg);
      if(useAudio){
        aEnc=new AudioEncoder({
          output:(chunk,meta)=>muxer.addAudioChunk(chunk,meta),
          error:e=>{encErr=e}
        });
        aEnc.configure({codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:128000});
        // Feed planar Float32 audio buffer in 20ms chunks (960 frames @ 48kHz)
        const ch0=mix.buffer.getChannelData(0);
        const ch1=mix.buffer.numberOfChannels>1?mix.buffer.getChannelData(1):ch0;
        const step=960;
        for(let off=0;off<mix.buffer.length;off+=step){
          if(canceled||encErr)break;
          const n=Math.min(step,mix.buffer.length-off);
          const planar=new Float32Array(n*2);
          planar.set(ch0.subarray(off,off+n),0);
          planar.set(ch1.subarray(off,off+n),n);
          const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round((off/48000)*1_000_000),data:planar});
          aEnc.encode(ad);
          ad.close();
          while(aEnc.encodeQueueSize>20)await new Promise(r=>setTimeout(r,2));
        }
        await aEnc.flush();
      }
      const frameDurUs=Math.round(1_000_000/targetFps);
      for(let i=0;i<totalFrames;i++){
        if(canceled||encErr)break;
        S.t=Math.min(contentEnd,(i/targetFps)*speed);
        // Seek any video element deterministically before drawing
        for(const vc of S.clips){
          if(vc.kind==='video'&&S.t>=vc.start&&S.t<=vc.start+vc.dur){
            const mel=S.mediaMap[vc.id];
            if(mel){
              const lt=Math.max(0,(vc.sourceOffset||0)+(S.t-vc.start));
              if(Math.abs((mel.currentTime||0)-lt)>0.02){
                await new Promise(res=>{const done=()=>{mel.removeEventListener('seeked',done);res()};mel.addEventListener('seeked',done,{once:true});try{mel.currentTime=lt}catch{res()}setTimeout(res,250)});
              }
            }
          }
        }
        renderFrameTo(ectx,dims.w,dims.h);
        const vf=new VideoFrame(ec,{timestamp:Math.round((i/targetFps)*1_000_000),duration:frameDurUs});
        vEnc.encode(vf,{keyFrame:i===0||i%(targetFps*2)===0});
        vf.close();
        while(vEnc.encodeQueueSize>6)await new Promise(r=>setTimeout(r,2));
        if(i%3===0||i===totalFrames-1){
          $('#expBar').style.width=Math.min(99,Math.round(((i+1)/totalFrames)*100))+'%';
          $('#expStatus').textContent=`Encoding ${dims.w}×${dims.h} · ${vSupport.label} (${i+1}/${totalFrames} frames)...`;
          await new Promise(r=>setTimeout(r,0));
        }
      }
      if(canceled)return;
      if(encErr)throw encErr;
      await vEnc.flush();
      vEnc.close();vEnc=null;
      if(aEnc){aEnc.close();aEnc=null}
      const blob=muxer.finalize();
      const fname=`jadoon-export-${expQ.split(' ')[0]}.webm`;
      const saved=await saveExportBlob(blob,fname);
      S.t=prevT;renderFrame();_expCancel=null;showDone();
      $('#expBar').style.width=saved?'100%':'0%';
      const warnSuffix=mix.warnings.length?' · ⚠ '+mix.warnings[0]:'';
      $('#expStatus').textContent=saved?`Saved ${dims.w}×${dims.h} .WEBM (${outDurSec.toFixed(1)}s, ${totalFrames} frames @ ${targetFps}fps · ${vSupport.label}${useAudio?'+Opus':''}) ✓${warnSuffix}`:'Save canceled.';
      return;
    }catch(e){
      try{vEnc?.close()}catch{}
      try{aEnc?.close()}catch{}
      _expCancel=null;
      S.t=prevT;renderFrame();setUiActive(false);
      $('#expStatus').textContent='WebCodecs export failed: '+(e?.message||'unknown error');
      return;
    }
  }

  // Fallback compatibility mode (MediaRecorder) only if WebCodecs is unavailable
  try{
    ensureAudioCtx();
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'video/webm';
    const vStream=ec.captureStream(0);
    const vTrack=vStream.getVideoTracks()[0];
    const tracks=[...vStream.getVideoTracks()];
    if(S.audioDest)tracks.push(...S.audioDest.stream.getAudioTracks());
    const rec=new MediaRecorder(new MediaStream(tracks),{mimeType:mime});
    const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    const prevMon=S.monitorGain?S.monitorGain.gain.value:1;
    if(S.monitorGain)S.monitorGain.gain.value=0;
    let exporting=true,canceled=false,frameIndex=0,expTimer=0;
    const step=()=>{
      if(!exporting)return;
      if(frameIndex>=totalFrames){exporting=false;try{rec.stop()}catch{}return}
      S.t=Math.min(contentEnd,(frameIndex/targetFps)*speed);frameIndex++;
      syncAudioNodes(true);renderFrameTo(ectx,dims.w,dims.h);
      if(vTrack&&typeof vTrack.requestFrame==='function')vTrack.requestFrame();
      $('#expBar').style.width=Math.min(100,Math.round((frameIndex/totalFrames)*100))+'%';
      expTimer=setTimeout(step,Math.max(0,Math.round(1000/targetFps)));
    };
    _expCancel=()=>{canceled=true;exporting=false;clearTimeout(expTimer);try{if(rec.state!=='inactive')rec.stop()}catch{}if(S.monitorGain)S.monitorGain.gain.value=prevMon;setUiActive(false);_expCancel=null;S.t=prevT;renderFrame();$('#expStatus').textContent='Export canceled.'};
    rec.onstop=()=>{
      exporting=false;clearTimeout(expTimer);if(S.monitorGain)S.monitorGain.gain.value=prevMon;
      syncAudioNodes(false);S.t=prevT;renderFrame();_expCancel=null;showDone();
      if(canceled)return;
      $('#expBar').style.width='100%';
      const u=URL.createObjectURL(new Blob(chunks,{type:mime}));
      const a=document.createElement('a');a.href=u;a.download=`jadoon-export-${expQ.split(' ')[0]}.webm`;a.click();
      safeRevoke(u);$('#expStatus').textContent=`Saved ${dims.w}×${dims.h} .WEBM (compatibility mode — ${totalFrames} frames) ✓`;
    };
    S.t=0;rec.start(250);step();
    $('#expStatus').textContent=`Rendering ${dims.w}×${dims.h} (compatibility mode, ${totalFrames} frames)...`;
  }catch{setUiActive(false);$('#expStatus').textContent='Video export unavailable on this browser.'}
}

/* ====== GOOGLE LOGIN, DRIVE OAUTH SYNC & 2-TAB ACCOUNT MODAL ====== */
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
  if(window.google?.accounts?.id||window.google?.accounts?.oauth2){cb(true);return}
  if(_gsiLoading)return;
  _gsiLoading=true;
  const sc=document.createElement('script');
  sc.src='https://accounts.google.com/gsi/client';
  sc.async=true;sc.defer=true;
  sc.onload=()=>{_gsiLoading=false;cb(true)};
  sc.onerror=()=>{_gsiLoading=false;cb(false)};
  document.head.appendChild(sc);
}
function updateDriveBadge(status,text){
  S.driveStatus=status;
  const el=$('#driveSyncBadge');
  if(!el)return;
  el.className='drive-badge'+(status==='synced'?' synced':status==='syncing'?' syncing':status==='err'?' err':'');
  el.textContent=text||(status==='synced'?'Drive Synced':status==='syncing'?'Syncing...':status==='err'?'Sync Error':'Local');
}
async function ensureDriveFolder(token){
  const q=async(name,parent='')=>{
    const safeName=String(name||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    const qs=`name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`+(parent?` and '${parent}' in parents`:'');
    const r=await fetch('https://www.googleapis.com/drive/v3/files?fields=files(id,name)&q='+encodeURIComponent(qs),{headers:{Authorization:`Bearer ${token}`}});
    const j=await r.json();
    if(j?.files?.length)return j.files[0].id;
    const cr=await fetch('https://www.googleapis.com/drive/v3/files',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder',...(parent?{parents:[parent]}:{})})});
    const cj=await cr.json();
    return cj.id;
  };
  const rootId=await q('Jadoon Agency Studio');
  const refsId=await q('references',rootId);
  S.driveFolderId=refsId;
  ls.set('ja_drive_folder_id',refsId);
  return {rootId,refsId,ensureSub:q};
}
async function syncAllToDrive(){
  if(!S.driveToken){updateDriveBadge('local','Local');return false}
  updateDriveBadge('syncing','Syncing...');
  try{
    const {rootId,refsId,ensureSub}=await ensureDriveFolder(S.driveToken);
    const upsertFile=async(folderId,name,blob,mimeType,knownId='')=>{
      let fid=knownId||'';
      if(!fid){
        const safeFile=String(name||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");
        const qs=`name='${safeFile}' and '${folderId}' in parents and trashed=false`;
        const sr=await fetch('https://www.googleapis.com/drive/v3/files?fields=files(id)&q='+encodeURIComponent(qs),{headers:{Authorization:`Bearer ${S.driveToken}`}});
        const sj=await sr.json();
        fid=sj?.files?.[0]?.id||'';
      }
      const meta=fid?{name,mimeType}:{name,parents:[folderId],mimeType};
      const fd=new FormData();
      fd.append('metadata',new Blob([JSON.stringify(meta)],{type:'application/json'}));
      fd.append('file',blob);
      const url=fid?`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fid)}?uploadType=multipart`:'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
      const ur=await fetch(url,{method:fid?'PATCH':'POST',headers:{Authorization:`Bearer ${S.driveToken}`},body:fd});
      const uj=await ur.json();
      return uj?.id||fid;
    };
    const bakBlob=new Blob([JSON.stringify({updatedAt:new Date().toISOString(),projects:S.projects},null,2)],{type:'application/json'});
    S.driveBackupId=await upsertFile(rootId,'jadoon-projects-backup.json',bakBlob,'application/json',S.driveBackupId||'');
    ensureDefaultRefGroups();
    for(const g of S.refGroups){
      const grpFolderId=await ensureSub(g.name||'General',refsId);
      g.driveFolderId=grpFolderId;
      const gFiles=S.refs.filter(r=>r&&typeof r==='object'&&r.groupId===g.id);
      for(const r of gFiles){
        const rec=await IDB.get('ref_'+r.id);
        const fBlob=rec?.blob||new Blob([r.text||''],{type:r.type||'text/plain'});
        const mime=rec?.type||r.type||'application/octet-stream';
        r.driveFileId=await upsertFile(grpFolderId,r.name||'reference',fBlob,mime,r.driveFileId||'');
        r.driveSynced=true;
      }
      const skillMd=`# ${g.name}\n\nTags: ${(g.tags||[]).join(', ')}\nDescription: ${g.description||''}\n\n## What I Liked & How To Implement\n${g.styleNotes||''}\n\n## Reference Files\n${gFiles.map(x=>'- '+x.name).join('\n')||'- (none)'}\n\n## Saved Workflow Commands\n\`\`\`\n${g.commands||''}\n\`\`\`\n`;
      g.driveSkillId=await upsertFile(grpFolderId,'SKILL.md',new Blob([skillMd],{type:'text/markdown'}),'text/markdown',g.driveSkillId||'');
      g.driveMetaId=await upsertFile(grpFolderId,'skill.json',new Blob([JSON.stringify(g,null,2)],{type:'application/json'}),'application/json',g.driveMetaId||'');
    }
    saveRefGroups();
    ls.set('ja_refs',S.refs);
    updateDriveBadge('synced','Drive Synced');
    toast('Synced projects & references to Drive');
    return true;
  }catch(e){
    updateDriveBadge('err','Sync Error');
    toast('Drive sync failed: '+(e?.message||'check permissions'));
    return false;
  }
}
function connectGoogleDrive(){
  if(!S.googleClientId){openAuthModal('advanced');toast('Add Google OAuth Client ID first');return}
  loadGoogleGsi(ok=>{
    if(!ok||!window.google?.accounts?.oauth2)return toast('Google OAuth unavailable');
    try{
      const tc=window.google.accounts.oauth2.initTokenClient({
        client_id:S.googleClientId,
        scope:'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata',
        callback:resp=>{
          if(resp?.access_token){
            S.driveToken=resp.access_token;ss.set('ja_drive_token',resp.access_token);
            S.driveSync=true;ls.set('ja_drive_sync',true);
            syncAllToDrive();
            if(!$('#authModal')?.classList.contains('hidden'))openAuthModal('account');
          }else toast('Google Drive authorization canceled');
        }
      });
      tc.requestAccessToken({prompt:'consent'});
    }catch(e){toast('Drive OAuth error')}
  });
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
          ls.set('ja_user',S.user);
          $('#authModal')?.classList.add('hidden');
          showView('hub');
          toast('Signed in as '+S.user.name);
        }
      });
      slotEl.innerHTML='';
      window.google.accounts.id.renderButton(slotEl,{theme:'filled_black',size:'large',shape:'pill',width:280,text:'continue_with'});
      const fb=$('#googleAuthSetupBtn');if(fb&&slotEl.id==='gsiBtnSlot')fb.classList.add('hidden');
    }catch{}
  });
}
function openAuthModal(tab){
  if(tab)S.authModalTab=tab;
  const body=$('#authModalBody');if(!body)return;
  const u=S.user;
  const init=(u?.name||'L').slice(0,1).toUpperCase();
  const keyIds=Object.keys(S.keys||{}).filter(k=>S.keys[k]);
  const limCount=keyIds.filter(id=>PROVIDERS.find(p=>p.id===id)?.billingGroup==='free-limit').length;
  const paidCount=keyIds.filter(id=>PROVIDERS.find(p=>p.id===id)?.billingGroup==='paid').length;
  const isAdv=S.authModalTab==='advanced';
  body.innerHTML=`
    <div class="modal-tabs">
      <button id="amTabAcc" class="${!isAdv?'on':''}">Account &amp; Drive</button>
      <button id="amTabAdv" class="${isAdv?'on':''}">Advanced / Keys</button>
    </div>
    ${!isAdv?`
    <div class="auth-profile-box">
      ${u?.picture?`<img src="${esc(u.picture)}" class="auth-avatar" alt="">`:`<div class="auth-avatar">${esc(init)}</div>`}
      <div style="min-width:0;flex:1">
        <div style="font-size:13px;font-weight:800">${esc(u?.name||'Guest Creator')}</div>
        <div style="font-size:11px;color:var(--mut);overflow:hidden;text-overflow:ellipsis">${esc(u?.email||'Local Browser Storage')}</div>
        <span class="prov-group-tag ${u?.authType==='google'?'free':'free-limit'}" style="margin-left:0;margin-top:4px">${u?.authType==='google'?'GOOGLE VERIFIED':'LOCAL SESSION'}</span>
      </div>
      ${u?`<button id="amSignOutBtn" class="pill danger" style="height:28px;font-size:11px">Sign Out</button>`:''}
    </div>
    <div id="amGsiSlot" class="gsi-slot"></div>
    <div class="agent-auth-row">
      <span><span class="auth-dot ${S.driveToken?'ok':'warn'}"></span>Google Drive Sync (references/)</span>
      <span class="drive-badge ${S.driveStatus==='synced'?'synced':S.driveStatus==='syncing'?'syncing':''}">${esc(S.driveStatus==='synced'?'Synced':S.driveToken?'Connected':'Local')}</span>
    </div>
    <div class="row" style="margin-top:10px">
      <button id="amDriveBtn" class="pill acc" style="flex:1">${S.driveToken?'Sync Now':'Connect Drive'}</button>
      <button id="amExportBakBtn" class="pill">Backup JSON</button>
    </div>`:`
    <label class="lbl">Google OAuth Client ID</label>
    <div class="row" style="margin-bottom:10px">
      <input id="amGClientId" class="inp" style="flex:1" value="${esc(S.googleClientId)}" placeholder="123456.apps.googleusercontent.com">
      <button id="amSaveGidBtn" class="pill pri" style="height:36px">Save</button>
    </div>
    <label class="lbl">Cloudflare Worker Token (Optional)</label>
    <input id="amWorkerTok" class="inp" type="password" value="${esc(S.workerToken)}" placeholder="X-Jadoon-Token" style="margin-bottom:10px">
    <button id="amCopyDbgBtn" class="pill" style="width:100%;margin-bottom:10px">Copy Debug Info</button>
    <div class="agent-auth-row">
      <span><span class="auth-dot ${keyIds.length?'ok':'warn'}"></span>Saved API Keys</span>
      <span>${limCount} Free-Limit · ${paidCount} Paid</span>
    </div>
    <div class="row" style="margin-top:10px">
      <button id="amPersistBtn" class="pill ${S.persistKeys?'acc':''}" style="flex:1;height:32px;font-size:11px">${S.persistKeys?'Keys: Remembered':'Keys: Session-Only'}</button>
      <button id="amOpenAgentsBtn" class="pill" style="height:32px;font-size:11px">Models &amp; Keys</button>
      <button id="amClearKeysBtn" class="pill danger" style="height:32px;font-size:11px">Clear Keys</button>
    </div>`}`;

  $('#amTabAcc').onclick=()=>openAuthModal('account');
  $('#amTabAdv').onclick=()=>openAuthModal('advanced');
  if(!isAdv){
    if(S.googleClientId)renderGsiButton($('#amGsiSlot'));
    if($('#amSignOutBtn'))$('#amSignOutBtn').onclick=()=>{S.user=null;S.driveToken='';ls.set('ja_user',null);updateDriveBadge('local','Local');$('#authModal').classList.add('hidden');showView('auth');toast('Signed out')};
    $('#amDriveBtn').onclick=()=>S.driveToken?syncAllToDrive():connectGoogleDrive();
    $('#amExportBakBtn').onclick=exportJson;
  }else{
    $('#amSaveGidBtn').onclick=()=>{
      S.googleClientId=$('#amGClientId').value.trim();
      ls.set('ja_google_client_id',S.googleClientId);
      toast(S.googleClientId?'Google Client ID saved':'Google Client ID cleared');
    };
    if($('#amCopyDbgBtn'))$('#amCopyDbgBtn').onclick=async()=>{copyText(await buildDebugInfo());toast('Debug info copied')};
    $('#amWorkerTok').oninput=e=>{
      S.workerToken=e.target.value.trim();
      ss.set('ja_worker_token',S.workerToken);
      if(S.persistKeys)ls.set('ja_worker_token',S.workerToken);
    };
    $('#amPersistBtn').onclick=()=>{
      S.persistKeys=!S.persistKeys;ls.set('ja_persist_keys',S.persistKeys);
      if(S.persistKeys){ls.set('ja_keys',S.keys);if(S.workerToken)ls.set('ja_worker_token',S.workerToken)}
      else{ss.set('ja_keys',S.keys);ls.set('ja_keys',{});ls.set('ja_worker_token','')}
      openAuthModal('advanced');
    };
    $('#amOpenAgentsBtn').onclick=()=>{$('#authModal').classList.add('hidden');S.aiSubView='models';openAiSheet('agents')};
    $('#amClearKeysBtn').onclick=()=>{
      openConfirm({title:'Clear Saved API Keys',msg:'Remove all stored API keys and worker tokens from this browser?',okLabel:'Clear',danger:true,onOk:()=>{
        S.keys={};S.workerToken='';ls.set('ja_keys',{});ss.set('ja_keys',{});ls.set('ja_worker_token','');ss.set('ja_worker_token','');
        openAuthModal('advanced');toast('All agent keys cleared');
      }});
    };
  }
  $('#authModal').classList.remove('hidden');
}
/* ====== WIRE EVENTS ====== */
function wire(){
  // Close buttons & backdrop clicks
  $$('[data-close]').forEach(b=>b.onclick=()=>{if(b.dataset.close==='editSheet')closeEditSheet();else $('#'+b.dataset.close).classList.add('hidden')});
  $$('.backdrop').forEach(bd=>bd.onclick=e=>{if(e.target===bd){if(bd.id==='editSheet')closeEditSheet();else bd.classList.add('hidden')}});
  $('#cmOkBtn').onclick=()=>{if(_cmCb)_cmCb($('#cmInput').value)};

  // Local Workspace Entry
  if($('#googleAuthSetupBtn'))$('#googleAuthSetupBtn').onclick=()=>{if(!S.googleClientId)return openAuthModal('advanced');loadGoogleGsi(ok=>{if(!ok)return toast('Google Sign-In unavailable');renderGsiButton($('#gsiBtnSlot'));try{window.google.accounts.id.prompt()}catch{connectGoogleDrive()}})};
  if($('#studioAuthBtn'))$('#studioAuthBtn').onclick=openAuthModal;
  $('#googleSignInBtn').onclick=()=>{S.user={name:'Local Creator',email:'Local Browser Storage',authType:'local'};ls.set('ja_user',S.user);showView('hub');toast('Local Studio ready')};
  $('#emailSignInBtn').onclick=()=>{const nm=$('#authEmail').value.trim()||'Local Creator';S.user={name:nm,email:'Local Browser Storage'};ls.set('ja_user',S.user);showView('hub');toast('Welcome, '+nm)};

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
    S.projects.unshift(p);ls.set('ja_projects',S.projects);
    $('#newModal').classList.add('hidden');openProject(p.id);
  };
  $$('[data-preset]').forEach(btn=>btn.onclick=()=>{
    const [rat,fps,q]=btn.dataset.preset.split('|');
    const r=RATIOS.find(x=>x[0].startsWith(rat))||RATIOS[0];
    const p=seedProject(r[0],r[0],Number(fps),q);
    S.projects.unshift(p);ls.set('ja_projects',S.projects);openProject(p.id);
  });
  const addRefFiles=async files=>{
    for(const f of files){
      const id=uid();
      await IDB.put('ref_'+id,f,f.type,f.name);
      let text='';
      if(f.type.startsWith('text/')||/\.(txt|md|json|srt)$/i.test(f.name)){try{text=await f.text()}catch{}}
      ensureDefaultRefGroups();S.refs.push({id,groupId:S.selectedRefGroupId||S.refGroups[0].id,name:f.name,type:f.type||'file',size:f.size||0,text});
    }
    ls.set('ja_refs',S.refs);if(S.driveToken)syncAllToDrive();renderHub();toast(`Added ${files.length} reference(s)`);
  };
  $('#refDrop').onclick=()=>$('#refInput').click();
  $('#refDrop').ondragover=e=>{e.preventDefault();$('#refDrop').classList.add('drag')};
  $('#refDrop').ondragleave=()=>$('#refDrop').classList.remove('drag');
  $('#refDrop').ondrop=e=>{e.preventDefault();$('#refDrop').classList.remove('drag');if(e.dataTransfer?.files?.length)addRefFiles([...e.dataTransfer.files])};
  $('#refInput').onchange=e=>{if(e.target.files?.length)addRefFiles([...e.target.files]);e.target.value=''};
  $('#skillSaveBtn').onclick=()=>{const v=$('#skillInput').value.trim();if(!v)return;S.skills.unshift(v);S.activeSkills=[0,...S.activeSkills.map(x=>x+1)];ls.set('ja_skills',S.skills);ls.set('ja_active_skills',S.activeSkills);if(S.driveToken)syncAllToDrive();$('#skillInput').value='';renderHub();toast(S.driveToken?'Skill saved & synced to Drive':'Skill saved & active for AI')};
  $('#impProjBtn').onclick=()=>$('#impProjInp').click();
  $('#impProjInp').onchange=e=>{const f=e.target.files[0];if(!f)return;if(/\.zip$/i.test(f.name)||f.type==='application/zip'){importZip(f);e.target.value='';return}const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(!o||typeof o!=='object')throw new Error('bad root');const p=seedProject(f.name.replace(/\.json$/i,''),typeof o.ratio==='string'?o.ratio:'9:16 Reel',clamp(Number(o.fps)||30,15,60),typeof o.qual==='string'?o.qual:'1080p HD');const validKinds=new Set(['video','image','audio','sfx','text','shape','compound']);const rawTracks=Array.isArray(o.tracks)?o.tracks.filter(t=>t&&typeof t.id==='string'&&(t.type==='visual'||t.type==='sound'||t.type==='audio'||t.type==='sfx')):p.tracks;p.tracks=rawTracks.length?rawTracks:p.tracks;const rawClips=Array.isArray(o.clips)?o.clips.filter(c=>c&&typeof c.id==='string'&&validKinds.has(c.kind)&&Number.isFinite(Number(c.start))&&Number.isFinite(Number(c.dur))&&Number(c.dur)>0):p.clips;const dropped=Array.isArray(o.clips)?o.clips.length-rawClips.length:0;p.clips=rawClips;p.dur=clamp(Number(o.dur)||p.dur,0.5,3600);p.w=clamp(Number(o.w)||p.w,160,3840);p.h=clamp(Number(o.h)||p.h,160,3840);p.qual=typeof o.qual==='string'?o.qual:p.qual;p.bg=typeof o.bg==='string'?o.bg:p.bg;S.projects.unshift(p);ls.set('ja_projects',S.projects);renderHub();toast(dropped?`Project imported (${dropped} invalid clip${dropped>1?'s':''} skipped)`:'Project metadata imported')}catch{toast('Invalid project JSON file')}};r.readAsText(f);e.target.value=''};

  // Studio Top/Sub
  $('#backHubBtn').onclick=()=>{setPlay(false);saveProj();showView('hub')};
  $('#openAiBtn').onclick=()=>openAiSheet('free');
  $('#dupBtn').onclick=()=>{const c=curClip();if(!c)return toast('Select a clip to duplicate');if(isClipLocked(c))return toast('Track is locked');snapHist();const nc={...JSON.parse(JSON.stringify(c)),id:uid(),start:c.start+.35};S.clips.push(nc);if(c.kind==='image'||c.kind==='video'||c.kind==='audio')cloneClipMedia(c.id,nc.id,c.kind);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=nc.track;haptic(8);recalcDur();renderAll();toast('Duplicated')};
  $('#importBtn').onclick=()=>$('#mediaInput').click();
  $('#mediaInput').onchange=e=>{
    const files=[...e.target.files];if(!files.length)return;
    snapHist();
    files.forEach(f=>{
      const id=uid(),url=trackBlob(id,URL.createObjectURL(f));
      IDB.put(id,f,f.type,f.name);
      if(f.type.startsWith('image/')){const tid=findFreeTrack('visual',S.t,4);const im=new Image();im.onload=renderFrame;im.src=url;S.mediaMap[id]=im;S.clips.push(mkClip({id,track:tid,kind:'image',name:f.name.slice(0,16),start:S.t,dur:4,bytes:f.size||0}));S.selId=id;S.selIds=[id];S.activeTrack=tid}
      else if(f.type.startsWith('video/')){const tid=findFreeTrack('visual',S.t,5);const vd=document.createElement('video');vd.src=url;vd.playsInline=true;vd.onloadeddata=()=>{if(vd.duration&&isFinite(vd.duration)){const cl=S.clips.find(z=>z.id===id);if(cl){cl.dur=Math.max(1,Math.round(vd.duration*10)/10);S.dur=Math.max(S.dur,cl.start+cl.dur);renderTimeline()}}renderFrame()};S.mediaMap[id]=vd;S.clips.push(mkClip({id,track:tid,kind:'video',name:f.name.slice(0,16),start:S.t,dur:5,bytes:f.size||0}));S.selId=id;S.selIds=[id];S.activeTrack=tid}
      else{const tid=findFreeTrack('audio',S.t,5);const au=new Audio(url);au.onloadedmetadata=()=>{if(au.duration&&isFinite(au.duration)){const cl=S.clips.find(z=>z.id===id);if(cl){cl.dur=Math.max(1,Math.round(au.duration*10)/10);S.dur=Math.max(S.dur,cl.start+cl.dur);renderTimeline()}}};S.mediaMap[id]=au;S.clips.push(mkClip({id,track:tid,kind:'audio',name:f.name.slice(0,16),start:S.t,dur:5,bytes:f.size||0}));S.selId=id;S.selIds=[id];S.activeTrack=tid}
    });
    e.target.value='';renderAll();toast('Imported & saved locally');
  };
  $('#undoBtn').onclick=()=>{if(S.hist.length){S.fut.push(snapStateObj());applySnap(S.hist.pop());haptic(8);toast('Undo')}else toast('Nothing to undo')};
  $('#redoBtn').onclick=()=>{if(S.fut.length){S.hist.push(snapStateObj());applySnap(S.fut.pop());haptic(8);toast('Redo')}else toast('Nothing to redo')};
  $('#ratioBtn').onclick=()=>openPicker('Canvas Ratio',RATIOS.map(r=>r[0]),S.ratio,v=>{snapHist();const r=RATIOS.find(x=>x[0]===v);S.ratio=r[0];S.w=r[1];S.h=r[2];$('#ratioBtn').textContent=v+' ▾';renderAll()});
  $('#bgBtn').onclick=()=>openColor(S.bg,v=>{snapHist();S.bg=v;$('#bgDot').style.background=v;renderAll()});
  $('#lockCanvasBtn').onclick=()=>{S.locked=!S.locked;$('#lockCanvasBtn').textContent=S.locked?'🔒':'🔓';haptic(8);renderFrame();toast(S.locked?'Canvas locked':'Canvas unlocked')};
  let expQ='1080p HD';
  $('#exportBtn').onclick=()=>{const cp=S.projects.find(x=>x.id===S.pid);expQ=cp?.qual||'1080p HD';$('#expQualBtn').textContent=expQ+' ▾';$('#expFpsBtn').textContent=S.fps+(S.fps>60?' fps (→60) ▾':' fps ▾');$('#expBar').style.width='0%';$('#expStatus').textContent=S.fps>60?'Note: 120 fps timeline exports clamped to 60 fps.':'';if($('#expMp4Btn'))$('#expMp4Btn').classList.remove('hidden');if($('#expWebmBtn'))$('#expWebmBtn').classList.remove('hidden');if($('#expCancelBtn'))$('#expCancelBtn').classList.add('hidden');if($('#expDoneBtn'))$('#expDoneBtn').classList.add('hidden');$('#exportModal').classList.remove('hidden')};
  $('#expQualBtn').onclick=()=>openPicker('Export Quality',QUAL_LIST,expQ,v=>{expQ=v;$('#expQualBtn').textContent=v+' ▾';const cp=S.projects.find(x=>x.id===S.pid);if(cp){cp.qual=v;ls.set('ja_projects',S.projects)}});
  $('#expFpsBtn').onclick=()=>openPicker('Export FPS (15–60)',FPS_LIST.map(f=>({value:f,label:f>60?f+' fps (timeline only · exports at 60)':f+' fps'})),S.fps,v=>{S.fps=v;$('#expFpsBtn').textContent=v+(v>60?' fps (→60) ▾':' fps ▾');$('#fpsBtn').textContent=v+' fps';if(v>60)toast('120 fps is timeline-only — export clamps to 60 fps');saveProj()});
  if($('#expMp4Btn'))$('#expMp4Btn').onclick=()=>exportMp4(expQ);
  $('#expWebmBtn').onclick=()=>exportWebm(expQ);
  if($('#expZipBtn'))$('#expZipBtn').onclick=exportZip;
  if($('#expCancelBtn'))$('#expCancelBtn').onclick=()=>{if(_expCancel)_expCancel()};
  $('#expPngBtn').onclick=exportPng;$('#expJsonBtn').onclick=exportJson;

  // Transport & Tools
  $('#playBtn').onclick=()=>setPlay(!S.playing);
  $('#toStartBtn').onclick=()=>{S.t=0;renderFrame()};
  $('#toEndBtn').onclick=()=>{S.t=S.dur;renderFrame()};
  $('#stepBackBtn').onclick=()=>{S.t=Math.max(0,S.t-1/S.fps);renderFrame()};
  $('#stepFwdBtn').onclick=()=>{S.t=Math.min(S.dur,S.t+1/S.fps);renderFrame()};
  $('#fpsBtn').onclick=()=>openPicker('FPS',FPS_LIST.map(f=>({value:f,label:f>60?f+' fps (timeline only · exports at 60)':f+' fps'})),S.fps,v=>{S.fps=v;$('#fpsBtn').textContent=v+' fps';if(v>60)toast('120 fps is timeline-only — export clamps to 60 fps');updateTimecode()});
  $('#unitBtn').onclick=()=>{S.unit=S.unit==='SEC'?'FRAMES':'SEC';$('#unitBtn').textContent=S.unit;updateTimecode()};
  $('#splitBtn').onclick=doSplit;$('#delLeftBtn').onclick=doCutLeft;$('#delRightBtn').onclick=doCutRight;
  $('#snapBtn').onclick=()=>{S.snap=!S.snap;$('#snapBtn').classList.toggle('on',S.snap);haptic(6);toast(S.snap?'Snap ON':'Snap OFF')};
  $('#speedBtn').onclick=()=>openPicker('Speed',[.25,.5,1,1.25,1.5,2,3,4].map(x=>({value:x,label:x+'x'})),S.speed,v=>{S.speed=v;$('#speedBtn').textContent=v+'x'});
  if($('#activeLayerPill'))$('#activeLayerPill').onclick=()=>{const tr=getActiveTrack();if(!tr)return;const idx=S.tracks.findIndex(t=>t.id===tr.id);const next=S.tracks[(idx+1)%S.tracks.length];if(next)setActiveTrack(next.id,{toast:true});};
  $('#addMenuBtn').onclick=()=>openPicker('Add to '+(getActiveTrack()?.name||'Layer'),['Text','Shape','SFX Whoosh'],'',v=>{
    snapHist();
    if(v==='Text'){const tid=findFreeTrack('visual',S.t,4);const nc=mkClip({track:tid,kind:'text',name:'Text',text:'NEW TEXT',start:S.t,dur:4});S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;toast(`Added Text on ${tid}`)}
    else if(v==='Shape'){const tid=findFreeTrack('visual',S.t,4);const nc=mkClip({track:tid,kind:'shape',name:'Shape',shape:'roundrect',start:S.t,dur:4});S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;toast(`Added Shape on ${tid}`)}
    else{const tid=findFreeTrack('sfx',S.t,1);const nc=mkClip({track:tid,kind:'sfx',name:'Whoosh Soft',start:S.t,dur:1,sfxIdx:0});S.clips.push(nc);S.selId=nc.id;S.selIds=[nc.id];S.activeTrack=tid;playSfx(0,nc);toast(`Added SFX on ${tid}`)}
    renderAll();
  });
  $('#flipHBtn').onclick=()=>{const c=curClip();if(!c)return toast('Select a clip to flip');if(isClipLocked(c))return toast('Track is locked');snapHist();c.flipH=!c.flipH;haptic(6);syncActiveLayerUI();renderFrame();toast(c.flipH?'Flipped H':'Unflipped H')};
  $('#flipVBtn').onclick=()=>{const c=curClip();if(!c)return toast('Select a clip to flip');if(isClipLocked(c))return toast('Track is locked');snapHist();c.flipV=!c.flipV;haptic(6);syncActiveLayerUI();renderFrame();toast(c.flipV?'Flipped V':'Unflipped V')};
  if($('#selectModeBtn'))$('#selectModeBtn').onclick=()=>{
    S.selectMode=!S.selectMode;
    if(S.selectMode){S.selIds=[];S.selId=null;}
    $('#selectModeBtn').classList.toggle('on',S.selectMode);
    $('#selectModeBtn').setAttribute('aria-pressed',S.selectMode?'true':'false');
    haptic(10);
    renderTimeline();
    toast(S.selectMode?'Select Mode ON — tap clips to merge/unmerge':'Select Mode OFF');
  };
  if($('#groupMergeBtn'))$('#groupMergeBtn').onclick=()=>{
    const sel=getSelectedClips();
    const canUnmerge=(sel.length===1&&sel[0].kind==='compound')||(sel.length>0&&sel.every(x=>x.groupId&&x.groupId===sel[0].groupId));
    if(canUnmerge)ungroupOrUnmergeSelected();
    else groupOrMergeSelected();
  };
  if($('#editDragHandle')){
    const dh=$('#editDragHandle'),box=$('#editSheetBox');
    dh.addEventListener('pointerdown',e=>{
      e.preventDefault();box?.classList.add('dragging');dh.setPointerCapture(e.pointerId);
      const move=ev=>{
        const pct=clamp(((window.innerHeight-ev.clientY)/window.innerHeight)*100,26,86);
        document.documentElement.style.setProperty('--sheet-h',pct.toFixed(1)+'dvh');
        sizeStage();renderFrame();
      };
      const up=ev=>{
        box?.classList.remove('dragging');
        dh.removeEventListener('pointermove',move);dh.removeEventListener('pointerup',up);dh.removeEventListener('pointercancel',up);
        const curPct=clamp(((window.innerHeight-ev.clientY)/window.innerHeight)*100,26,86);
        const snaps=[34,48,82];
        const snap=snaps.reduce((a,b)=>Math.abs(b-curPct)<Math.abs(a-curPct)?b:a,48);
        S.sheetH=snap;
        document.documentElement.style.setProperty('--sheet-h',snap+'dvh');
        sizeStage();renderFrame();
      };
      dh.addEventListener('pointermove',move);dh.addEventListener('pointerup',up);dh.addEventListener('pointercancel',up);
    });
  }
  $('#delClipBtn').onclick=()=>{const rawSel=getSelectedClips();if(!rawSel.length)return toast('Select a clip to delete');const sel=rawSel.filter(x=>!isClipLocked(x));if(!sel.length)return toast('Track is locked — unlock first');snapHist();const rm=new Set(sel.map(x=>x.id));sel.forEach(x=>pauseClipMedia(x.id));S.clips=S.clips.filter(x=>!rm.has(x.id));S.selId=S.clips[0]?.id||null;S.selIds=S.selId?[S.selId]:[];if(S.clips[0])S.activeTrack=S.clips[0].track;haptic(12);recalcDur();renderAll();toast(`Deleted ${sel.length} clip(s) — Undo available`)};
  $('#editBtn').onclick=()=>openEditSheet();
  if($('#qaCapBtn'))$('#qaCapBtn').onclick=()=>{openAiSheet('tools');setTimeout(()=>$('#capWhisperBtn')?.scrollIntoView({behavior:'smooth',block:'center'}),80)};
  if($('#qaBgBtn'))$('#qaBgBtn').onclick=()=>{openAiSheet('tools');setTimeout(()=>$('#bgEngineBtn')?.scrollIntoView({behavior:'smooth',block:'center'}),80)};
  if($('#qaEqBtn'))$('#qaEqBtn').onclick=()=>openEditSheet('audio');
  if($('#qaStemBtn'))$('#qaStemBtn').onclick=()=>{openAiSheet('tools');setTimeout(()=>$('#stemRunBtn')?.scrollIntoView({behavior:'smooth',block:'center'}),80)};
  if($('#addTrackBtn'))$('#addTrackBtn').onclick=()=>openPicker('Add Layer',[{value:'visual',label:'Visual Layer (top)'},{value:'sound',label:'Sound Layer (audio + SFX)'}],'',tp=>{snapHist();addLayer(tp)});
  if($('#graphBtn'))$('#graphBtn').onclick=()=>openEditSheet('anim');
  $('#fitBtn').onclick=()=>{S.zoom=100;$('#zoomPct').textContent='100%';syncZoomSlider(100);renderTimeline()};
  gearSlider($('#zoomSlider'),{min:40,max:260,step:10,value:100,onChange:v=>{S.zoom=v;$('#zoomPct').textContent=v+'%';renderTimeline()}});

  // Draggable playhead handle (#phGrab) for smooth mobile & desktop scrubbing
  const phGrab=$('#phGrab');
  if(phGrab){
    phGrab.addEventListener('pointerdown',e=>{
      e.preventDefault();e.stopPropagation();
      const pxPerSec=72*(S.zoom/100);
      const scrub=ev=>{const r=$('#tlLanes').getBoundingClientRect();let nt=clamp((ev.clientX-r.left)/pxPerSec,0,S.dur);if(S.snap)nt=clamp(Math.round(nt*10)/10,0,S.dur);S.t=nt;renderFrame();updateTimecode()};
      scrub(e);
      try{phGrab.setPointerCapture(e.pointerId)}catch{}
      const up=()=>{phGrab.removeEventListener('pointermove',scrub);phGrab.removeEventListener('pointerup',up);phGrab.removeEventListener('pointercancel',up)};
      phGrab.addEventListener('pointermove',scrub);phGrab.addEventListener('pointerup',up);phGrab.addEventListener('pointercancel',up);
    });
  }
  // Ruler scrub (with Snap support)
  $('#tlRuler').addEventListener('pointerdown',e=>{
    e.preventDefault();
    const ruler=$('#tlRuler');
    const pxPerSec=72*(S.zoom/100);
    const scrub=ev=>{const r=ruler.getBoundingClientRect();let nt=clamp((ev.clientX-r.left)/pxPerSec,0,S.dur);if(S.snap)nt=clamp(Math.round(nt*10)/10,0,S.dur);S.t=nt;renderFrame();updateTimecode()};
    scrub(e);try{ruler.setPointerCapture(e.pointerId)}catch{}
    const up=()=>{ruler.removeEventListener('pointermove',scrub);ruler.removeEventListener('pointerup',up);ruler.removeEventListener('pointercancel',up)};
    ruler.addEventListener('pointermove',scrub);ruler.addEventListener('pointerup',up);ruler.addEventListener('pointercancel',up);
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
    if(hit){S.selId=hit.id;S.selIds=[hit.id];$$('.clip').forEach(x=>x.classList.toggle('sel',x.dataset.cid===hit.id));updateGroupMergeBtn();renderFrame()}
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
    if(e.key==='Escape'){['confirmModal','colorModal','pickerModal','authModal','exportModal','newModal','aiSheet','editSheet'].forEach(id=>{const el=$('#'+id);if(el&&!el.classList.contains('hidden')){if(id==='editSheet')closeEditSheet();else el.classList.add('hidden')}});return}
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
wire();
if(S.googleClientId&&$('#gsiBtnSlot'))renderGsiButton($('#gsiBtnSlot'));
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
requestAnimationFrame(()=>{
  setTimeout(()=>{
    $('#splash').classList.add('out');
    showView(S.user?'hub':'auth');
  },220);
});
})();
