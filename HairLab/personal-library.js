// H44 complete portable project snapshots. Metadata and content are separate
// stores so browsing never allocates all project data. Writes are atomic.
export const LIBRARY_LIMITS=Object.freeze({items:24,bytes:48*1024*1024,project:12*1024*1024,thumbnail:64*1024,backup:64*1024*1024});
const DB='poselab-personal-hairstyles-v1',ENC=new TextEncoder();
const textBytes=s=>ENC.encode(s).byteLength;
export function hairstyleName(value){
 if(typeof value!=='string')throw Error('Enter a hairstyle name.');
 const name=value.trim().replace(/\s+/g,' ');
 if(!name||name.length>60||/[\u0000-\u001f\u007f]/.test(name))throw Error('Enter a hairstyle name of 1–60 characters.');return name;
}
function thumbnailValue(value){
 if(value==null||value==='')return null;
 if(typeof value!=='string'||value.length>LIBRARY_LIMITS.thumbnail||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Invalid saved thumbnail.');return value;
}
export function libraryEntry(name,raw,thumbnail=null){
 if(typeof raw!=='string'||raw.length>LIBRARY_LIMITS.project||textBytes(raw)>LIBRARY_LIMITS.project)throw Error('Hairstyle project exceeds 12 MiB.');
 const p=JSON.parse(raw);
 if(p?.format!=='PoseLab HairLab'||![1,2,3].includes(p.version)||!Array.isArray(p.guides)||!p.guides.length||p.guides.length>720)throw Error('Choose a HairLab project with at least one guide.');
 const title=hairstyleName(name),thumb=thumbnailValue(thumbnail),bytes=textBytes(raw);
 return {name:title,raw,thumbnail:thumb,bytes:bytes+(thumb?.length??0),guides:p.guides.length,head:p.version===3?'Own reference head':p.head?'Fitted GNM head':'Neutral GNM head'};
}
const nameKey=name=>name.normalize('NFKC').toLocaleLowerCase();
function nonOverwritingName(name,used){
 if(!used.has(nameKey(name)))return name;
 for(let n=2;n<1000;n++){const suffix=' ('+n+')',next=name.slice(0,60-suffix.length).trimEnd()+suffix;if(!used.has(nameKey(next)))return next}
 throw Error('Choose a different hairstyle name.');
}
export function planLibraryAdds(existing,entries,{limits=LIBRARY_LIMITS,id=()=>crypto.randomUUID(),now=()=>Date.now()}={}){
 if(!Array.isArray(existing)||!Array.isArray(entries)||!entries.length)throw Error('No hairstyles to add.');
 if(existing.length+entries.length>limits.items)throw Error('Personal library is full ('+limits.items+' styles). Back up your library and delete an unwanted style first.');
 const total=existing.reduce((n,e)=>n+e.bytes,0)+entries.reduce((n,e)=>n+e.bytes,0);
 if(!Number.isSafeInteger(total)||total>limits.bytes)throw Error('Personal library storage limit reached. Back up your library and delete an unwanted style first.');
 const used=new Set(existing.map(e=>nameKey(e.name))),ids=new Set(existing.map(e=>e.id)),result=[];
 for(const entry of entries){const name=nonOverwritingName(entry.name,used);used.add(nameKey(name));const key=id();if(ids.has(key))throw Error('Could not allocate a new hairstyle ID. Please try again.');ids.add(key);result.push({...entry,name,id:key,savedAt:now()})}
 return result;
}
export function parseLibraryBackup(text){
 if(typeof text!=='string'||text.length>LIBRARY_LIMITS.backup||textBytes(text)>LIBRARY_LIMITS.backup)throw Error('Library backup exceeds 64 MiB.');
 const raw=JSON.parse(text);
 if(raw?.format!=='PoseLab Hairstyle Library'||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length<1||raw.entries.length>LIBRARY_LIMITS.items)throw Error('Invalid hairstyle library backup.');
 const entries=raw.entries.map(e=>libraryEntry(e?.name,e?.raw,e?.thumbnail));
 if(entries.reduce((n,e)=>n+e.bytes,0)>LIBRARY_LIMITS.bytes)throw Error('Library backup exceeds the 48 MiB content budget.');return entries;
}
export function encodeLibraryBackup(entries){
 const text=JSON.stringify({format:'PoseLab Hairstyle Library',version:1,entries:entries.map(({name,raw,thumbnail})=>({name,raw,thumbnail}))});
 if(textBytes(text)>LIBRARY_LIMITS.backup)throw Error('Library backup exceeds 64 MiB. Export individual hairstyles instead.');return text;
}
function storageError(error){
 if(error?.name==='QuotaExceededError')return Error('Device storage is full. Existing hairstyles were retained. Use .posehair files or back up and free storage.');
 return error||Error('Could not access the personal hairstyle library.');
}
async function database(){
 return new Promise((resolve,reject)=>{
  let settled=false;if(!globalThis.indexedDB){reject(Error('Local hairstyle storage is unavailable in this browser. Use .posehair files.'));return}
  const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('metadata',{keyPath:'id'});r.result.createObjectStore('projects')};
  r.onsuccess=()=>{if(settled){r.result.close();return}settled=true;resolve(r.result)};
  r.onerror=()=>{settled=true;reject(storageError(r.error))};
  r.onblocked=()=>{settled=true;reject(Error('Another HairLab tab is holding the library open. Close it and try again.'))};
 });
}
async function transaction(mode,work){
 const db=await database();
 try{return await new Promise((resolve,reject)=>{
  const t=db.transaction(['metadata','projects'],mode),meta=t.objectStore('metadata'),projects=t.objectStore('projects');
  let result,failure=null;const done=v=>{result=v};const guard=fn=>()=>{try{fn()}catch(e){failure=e;try{t.abort()}catch{reject(storageError(e))}}};
  t.oncomplete=()=>resolve(result);t.onabort=()=>reject(storageError(failure||t.error));t.onerror=()=>{};
  try{work(meta,projects,done,guard)}catch(e){failure=e;t.abort()}
 })}finally{db.close()}
}
function metadata({raw,...m}){return m}
export const listHairstyles=()=>transaction('readonly',(m,p,done,guard)=>{const r=m.getAll();r.onsuccess=guard(()=>done(r.result.sort((a,b)=>b.savedAt-a.savedAt||a.name.localeCompare(b.name))))});
export const readHairstyle=id=>transaction('readonly',(m,p,done,guard)=>{const a=m.get(id),b=p.get(id);let ready=0;const finish=guard(()=>{if(++ready!==2)return;if(!a.result||typeof b.result!=='string')throw Error('Saved hairstyle is missing. Refresh your library.');done({...a.result,raw:b.result})});a.onsuccess=b.onsuccess=finish});
export const addHairstyles=entries=>transaction('readwrite',(m,p,done,guard)=>{const r=m.getAll();r.onsuccess=guard(()=>{const rows=planLibraryAdds(r.result,entries);for(const row of rows){m.add(metadata(row));p.add(row.raw,row.id)}done(rows.map(metadata))})});
export const renameHairstyle=(id,value)=>transaction('readwrite',(m,p,done,guard)=>{const name=hairstyleName(value),r=m.getAll();r.onsuccess=guard(()=>{const rows=r.result,current=rows.find(e=>e.id===id);if(!current)throw Error('Saved hairstyle no longer exists.');if(rows.some(e=>e.id!==id&&nameKey(e.name)===nameKey(name)))throw Error('A hairstyle already has that name. Choose another.');m.put({...current,name});done(name)})});
export const deleteHairstyle=id=>transaction('readwrite',(m,p,done,guard)=>{const r=m.get(id);r.onsuccess=guard(()=>{if(!r.result)throw Error('Saved hairstyle no longer exists.');m.delete(id);p.delete(id);done(true)})});
export const readLibraryBackup=()=>transaction('readonly',(m,p,done,guard)=>{const a=m.getAll(),r=p.getAllKeys(),v=p.getAll();let ready=0;const finish=guard(()=>{if(++ready!==3)return;const data=new Map(r.result.map((key,i)=>[key,v.result[i]]));if(data.size!==a.result.length||a.result.some(e=>typeof data.get(e.id)!=='string'))throw Error('Library contents are incomplete. Export individual hairstyles instead.');done(encodeLibraryBackup(a.result.map(e=>({...e,raw:data.get(e.id)}))))});a.onsuccess=r.onsuccess=v.onsuccess=finish});

// The same HairLab portable-project validator and loader own scene changes.
export function createPersonalLibrary({currentProject,validateProject,openProject,saveFile,captureThumbnail=()=>null}){
 const $=id=>document.getElementById(id),status=$('personalLibraryStatus'),select=$('personalLibrarySelect');
 let rows=[],running=false,available=false,locked=true,hasGroom=false;
 function controls(){
  const chosen=rows.find(e=>e.id===select.value),local=running||!available;
  $('personalLibraryName').disabled=local;$('personalLibrarySave').disabled=local||locked||!hasGroom;select.disabled=local||!rows.length;
  $('personalLibraryOpen').disabled=local||locked||!chosen;for(const id of ['personalLibraryDownload','personalLibraryRename','personalLibraryDelete'])$(id).disabled=local||!chosen;
  $('personalLibraryBackup').disabled=local||!rows.length;$('personalLibraryImport').disabled=local;$('personalLibraryRefresh').disabled=running;
  const img=$('personalLibraryThumb');if(chosen?.thumbnail){if(img.getAttribute('src')!==chosen.thumbnail)img.src=chosen.thumbnail;img.hidden=false}else{img.removeAttribute('src');img.hidden=true}
  $('personalLibraryDetail').textContent=chosen?chosen.name+' · '+chosen.guides+' guides · '+chosen.head+' · '+(chosen.bytes/1048576).toFixed(2)+' MiB':'Choose a saved hairstyle.';
  const total=rows.reduce((n,e)=>n+e.bytes,0);$('personalLibraryCapacity').textContent=rows.length+' / '+LIBRARY_LIMITS.items+' styles · '+(total/1048576).toFixed(2)+' / 48 MiB';
 }
 async function refresh(preferred=select.value){
  rows=await listHairstyles();available=true;const options=rows.map(e=>{const o=document.createElement('option');o.value=e.id;o.textContent=e.name;return o});
  if(!options.length){const o=document.createElement('option');o.textContent='No saved hairstyles';o.value='';options.push(o)}
  select.replaceChildren(...options);if(rows.some(e=>e.id===preferred))select.value=preferred;controls();
 }
 async function run(work){if(running)return;running=true;controls();try{await work()}catch(e){status.textContent=e?.message||String(e)}finally{running=false;controls()}}
 $('personalLibraryRefresh').onclick=()=>run(async()=>{await refresh();status.textContent='Personal library refreshed.'});
 $('personalLibrarySave').onclick=()=>run(async()=>{if(!hasGroom||locked)return;const name=hairstyleName($('personalLibraryName').value),raw=currentProject(),entry=libraryEntry(name,raw,captureThumbnail());status.textContent='Validating hairstyle…';await validateProject(entry.raw);const [saved]=await addHairstyles([entry]);await refresh(saved.id);$('personalLibraryName').value='';status.textContent='Saved '+saved.name+' as a separate complete project.'});
 select.onchange=controls;
 $('personalLibraryOpen').onclick=()=>run(async()=>{if(locked)return;const e=await readHairstyle(select.value);if(await openProject(e.raw,e.name))status.textContent='Opened '+e.name+' with its original reference head.'});
 $('personalLibraryDownload').onclick=()=>run(async()=>{const e=await readHairstyle(select.value);saveFile(e.raw,e.name.replace(/[^a-z0-9 _.-]/gi,'_')+'.posehair','application/json');status.textContent='Saved portable .posehair file.'});
 $('personalLibraryRename').onclick=()=>run(async()=>{const name=hairstyleName($('personalLibraryName').value);await renameHairstyle(select.value,name);await refresh();$('personalLibraryName').value='';status.textContent='Renamed saved hairstyle to '+name+'.'});
 $('personalLibraryDelete').onclick=()=>run(async()=>{const e=rows.find(r=>r.id===select.value);if(!e||!confirm('Delete saved hairstyle "'+e.name+'"? Your open groom is not affected.'))return;await deleteHairstyle(e.id);await refresh();status.textContent='Deleted '+e.name+'. Current groom unchanged.'});
 $('personalLibraryBackup').onclick=()=>run(async()=>{const raw=await readLibraryBackup();saveFile(raw,'HairLab-personal-library.posehairlibrary','application/json');status.textContent='Library backup saved as one portable file.'});
 $('personalLibraryImport').onclick=()=>$('personalLibraryFile').click();
 $('personalLibraryFile').onchange=e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;run(async()=>{if(file.size>LIBRARY_LIMITS.backup)throw Error('Library backup exceeds 64 MiB.');const entries=parseLibraryBackup(await file.text());status.textContent='Checking every hairstyle in the backup…';for(const entry of entries)await validateProject(entry.raw);const saved=await addHairstyles(entries);await refresh(saved[0].id);status.textContent='Imported '+saved.length+' hairstyles as new copies. Nothing overwritten.'})};
 run(async()=>{await refresh();status.textContent='Saved on this browser only; keep a portable backup.'});
 return {sync({canSave,blocked}){hasGroom=canSave;locked=blocked;controls()}};
}
