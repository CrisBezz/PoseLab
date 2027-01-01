// Explicit same-device transfer of canonical evaluated geometry. No project,
// photo, capture data, rig state, network access or implicit import.
const DB='poselab-artist-workspace-v1',STORE='snapshots';
const SPECS=Object.freeze({cloth:['gnm-body-v4',37105], 'skin-body':['gnm-body-v4',37105], 'skin-head':['gnm-head-v4',17821]});
function spec(key){if(!Object.hasOwn(SPECS,key))throw Error('Unknown artist workspace.');return SPECS[key]}
export function validateArtistSnapshot(key,record){
 const [kind,vertices]=spec(key);
 if(!record||record.version!==1||record.kind!==kind||!(record.positions instanceof Float32Array)||record.positions.length!==vertices*3||
    !Number.isFinite(record.savedAt)||record.savedAt<=0||typeof record.name!=='string'||record.name.length>80)throw Error('Incompatible GNM character snapshot.');
 for(let i=0;i<record.positions.length;i++)if(!Number.isFinite(record.positions[i]))throw Error('Character snapshot contains invalid positions.');
 return record;
}
function open(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Artist workspace storage is busy.'));
})}
export async function writeArtistSnapshot(key,positions,name=''){
 const [kind]=spec(key),record=validateArtistSnapshot(key,{version:1,kind,positions:positions.slice(),name:String(name).slice(0,80),savedAt:Date.now()});
 const db=await open();try{await new Promise((resolve,reject)=>{
   const t=db.transaction(STORE,'readwrite');t.objectStore(STORE).put(record,key);
   t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error||Error('Could not save the character snapshot.'));
 })}finally{db.close()}
 return record;
}
export async function readArtistSnapshot(key){
 spec(key);const db=await open();try{
  const record=await new Promise((resolve,reject)=>{const t=db.transaction(STORE,'readonly'),r=t.objectStore(STORE).get(key);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);t.onabort=()=>reject(t.error)});
  if(!record)throw Error('No character sent yet. Send your current model from Body Studio or Head Studio.');
  return validateArtistSnapshot(key,record);
 }finally{db.close()}
}
export async function clearArtistSnapshot(key){
 spec(key);const db=await open();try{await new Promise((resolve,reject)=>{
   const t=db.transaction(STORE,'readwrite');t.objectStore(STORE).delete(key);
   t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error||Error('Could not clear the character snapshot.'));
 })}finally{db.close()}
}
