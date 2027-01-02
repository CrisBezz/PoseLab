// Portable local Blender package. ZIP STORE, original component bytes untouched.
const enc=new TextEncoder(),MiB=1048576,MAX=256*MiB;
export const BLENDER_ROLES=Object.freeze({character:'character.nom',hair:'hair.nom',cloth:'cloth.nom',bodySkin:'body-skin.zip',headSkin:'head-skin.zip',rig:'rig.glb',curves:'curves.json'});
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc32(a){let c=0xffffffff;for(const b of a)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
export function inspectBlenderComponent(role,a){
 if(!BLENDER_ROLES[role]||!(a instanceof Uint8Array)||!a.length||a.length>128*MiB)throw Error('Invalid or excessive '+role+' file (128 MiB max).');
 const v=new DataView(a.buffer,a.byteOffset,a.byteLength),s=new TextDecoder(),check=(cond,msg)=>{if(!cond)throw Error(msg)};
 if(['character','hair','cloth'].includes(role)){
  check(a.length>72&&s.decode(a.subarray(0,12))==='Nomad Sculpt'&&v.getUint32(12,true)===7,'Choose a PoseLab NOM v7 export.');
  const at=Number(v.getBigUint64(24,true)),len=Number(v.getBigUint64(32,true)),bin=Number(v.getBigUint64(40,true)),bl=Number(v.getBigUint64(48,true));
  check([at,len,bin,bl].every(Number.isSafeInteger)&&at>=72&&len>0&&len<=8*MiB&&bin>=at+len&&bin+bl<=a.length,'Invalid NOM header.');
  const j=JSON.parse(s.decode(a.subarray(at,at+len)));check(Array.isArray(j.meshes)&&j.meshes.length>0&&j.meshes.length<=4096,'Invalid NOM mesh list.');
  return {objects:j.meshes.length,vertices:j.meshes.reduce((n,m)=>n+(m.count_vertex||0),0),layers:j.meshes.reduce((n,m)=>n+(m.layers?.length||0),0),uvObjects:j.meshes.filter(m=>m.count_uv>0).length};
 }
 if(role==='rig'){check(a.length>20&&v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===a.length,'Choose a PoseLab rigged GLB.');const l=v.getUint32(12,true);check(l>0&&l<a.length-20&&l<8*MiB,'Invalid GLB header.');const j=JSON.parse(s.decode(a.subarray(20,20+l)));check(Array.isArray(j.skins)&&j.skins.length&&!j.buffers?.some(x=>x.uri)&&!j.images?.some(x=>x.uri),'Rig GLB must contain an embedded skin rig, no external files.');return {bones:j.skins[0].joints.length};}
 if(role==='curves'){check(a.length<=32*MiB,'Curve JSON exceeds 32 MiB.');const j=JSON.parse(s.decode(a));check(j.format==='PoseLab HairLab Blender Curves'&&j.version===1&&Array.isArray(j.curves)&&j.curves.length>0&&j.curves.length<=16384,'Choose HairLab Blender curve JSON.');return {curves:j.curves.length};}
 // Skin Studio ZIP validated by its own manifest and exact atlas on native import.
 check(a.length>=22&&v.getUint32(0,true)===0x04034b50,'Choose a Skin Studio texture ZIP.');return {note:'Atlas verified in Blender before binding'};
}
function zipStore(entries){
 const parts=[],central=[],enc=new TextEncoder();let at=0;
 for(const [name,data] of entries){const n=enc.encode(name),crc=crc32(data),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);
  const c=new Uint8Array(46+n.length),d=new DataView(c.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,n.length,true);d.setUint32(42,at,true);c.set(n,46);
  parts.push(h,data);central.push(c);at+=h.length+data.length;
 }
 const size=central.reduce((n,c)=>n+c.length,0),f=new Uint8Array(22),v=new DataView(f.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,size,true);v.setUint32(16,at,true);
 return new Blob([...parts,...central,f],{type:'application/zip'});
}
export async function buildBlenderPackage(parts){
 const entries=[],roles=[];let total=0;
 for(const [role,value] of Object.entries(parts)){
  if(!value)continue;
  const a=value instanceof Uint8Array?value:new Uint8Array(await value.arrayBuffer()),summary=inspectBlenderComponent(role,a);total+=a.length;if(total>MAX)throw Error('Blender package exceeds 256 MiB. Export smaller components separately.');
  const name=BLENDER_ROLES[role],sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');
  entries.push([name,a]);roles.push({role,name,bytes:a.length,sha256:sha,summary});
 }
 if(!roles.some(r=>['character','hair','cloth','curves','rig'].includes(r.role)))throw Error('Add at least one model, groom or rig.');
 const meta={format:'PoseLab Blender Package',version:1,units:'metres',up:'Y',roles};
 return zipStore([['PoseLabBlender.json',enc.encode(JSON.stringify(meta,null,2))],...entries]);
}
export async function saveBlenderPackage(parts,name='PoseLab-Blender.zip'){
 const blob=await buildBlenderPackage(parts),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return blob.size;
}
