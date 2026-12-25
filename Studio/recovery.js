// One device-local draft, shared by the online and versioned offline studio.
// The Files project codec stays authoritative; no capture/photographs stored.
const DB='PoseLab-Studio-recovery-v1',STORE='draft',MAX=32*1048576;
function openDB(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Recovery database busy'));
})}
function read(db){return new Promise((resolve,reject)=>{
 const t=db.transaction(STORE),r=t.objectStore(STORE).get('latest');r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);
})}
function write(db,expected,next){return new Promise((resolve,reject)=>{
 const t=db.transaction(STORE,'readwrite'),s=t.objectStore(STORE),r=s.get('latest');let changed=false;
 r.onsuccess=()=>{if((r.result?.revision||null)!==expected)return;changed=true;try{if(next)s.put(next,'latest');else s.delete('latest')}catch(e){reject(e);t.abort()}};
 t.oncomplete=()=>resolve(changed);t.onabort=t.onerror=()=>reject(t.error||Error('Recovery write failed'));
})}
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
export function startRecovery({signature,serialize,restore,stable}){
 const status=document.getElementById('recoveryStatus'),restoreButton=document.getElementById('restoreRecovery'),discard=document.getElementById('discardRecovery'),workspace=document.getElementById('workspace');
 let db,draft,last=signature(),candidate,observedAt=0,locked=false,writing=false,failed=false;
 function tell(message){status.textContent=message;restoreButton.disabled=!draft||writing;discard.disabled=!draft||writing;workspace.textContent=locked&&draft?'Workspace •':'Workspace'}
 function draftLabel(){return draft?'Recovery draft · '+new Date(draft.time).toLocaleString()+'.':'No recovery draft yet.'}
 function fail(e){failed=true;tell('Recovery paused: '+e.message+'. Save to Files to keep your work.')}
 async function tick(){
  if(!db||locked||writing||failed||!stable())return;
  const sig=signature();if(same(sig,last)){candidate=null;return}
  if(!same(sig,candidate)){candidate=sig;observedAt=Date.now();return}
  if(Date.now()-observedAt<1800)return;
  writing=true;
  try{
   const text=serialize();if(text===null||new Blob([text]).size>MAX){last=sig;tell('This mesh is too large for automatic recovery. Save to Files.');return}
   const next={revision:crypto.randomUUID(),time:Date.now(),text};
   if(!await write(db,draft?.revision||null,next)){draft=await read(db);locked=true;tell('Another PoseLab tab changed recovery. Restore or discard that draft before continuing.');return}
   draft=next;last=sig;tell(draftLabel()+' Local only; Save to Files for a permanent copy.');
  }catch(e){fail(e)}finally{writing=false;restoreButton.disabled=!draft;discard.disabled=!draft}
 }
 restoreButton.onclick=async()=>{
  if(!db||!draft||writing||!stable())return;
  if(!confirm('Restore the local recovery draft? Current unsaved edits will be replaced.'))return;
  writing=true;tell('Restoring recovery draft…');
  try{
   const latest=await read(db);if(!latest)throw Error('Draft no longer exists');
   if(latest.revision!==draft.revision){draft=latest;locked=true;tell('Recovery changed in another tab. Review and tap Restore again.');return}
   await restore(new File([draft.text],'Recovery.poselab',{type:'application/json'}));
   last=signature();candidate=null;locked=false;failed=false;tell(draftLabel()+' Restored. Save to Files for a permanent copy.');
  }catch(e){fail(e)}finally{writing=false;restoreButton.disabled=!draft;discard.disabled=!draft}
 };
 discard.onclick=async()=>{
  if(!db||!draft||writing||!confirm('Delete only the device-local recovery draft? Files projects are unaffected.'))return;
  writing=true;
  try{
   if(!await write(db,draft.revision,null)){draft=await read(db);locked=!!draft;tell('Recovery changed in another tab. Review and try again.');return}
   draft=null;locked=false;failed=false;last=signature();candidate=null;tell('Recovery draft discarded. New edits will be backed up automatically.');
  }catch(e){fail(e)}finally{writing=false;restoreButton.disabled=!draft;discard.disabled=!draft}
 };
 (async()=>{try{db=await openDB();draft=await read(db);locked=!!draft;tell(draft?draftLabel()+' Restore or discard before automatic backups resume.':'Automatic recovery is ready. Save to Files for a permanent copy.');setInterval(tick,1200)}catch(e){fail(e)}})();
}
