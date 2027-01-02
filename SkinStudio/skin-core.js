import {MAP_SHA,MAP_CHUNKS} from './asset-checks.js?v=S2.1';
// Skin Studio uses only immutable canonical GNM data; no reconstructed geometry.
// Binary SKN1 stores positions, original quad corners, UVs, corner UVs and component labels.
export const REGIONS=Object.freeze(['Skin','Eyes','Corneas','Teeth and gums','Tongue']);
export const SPECS=Object.freeze({body:{vertices:37105,faces:37000,uvs:38655,sha:'a3a2be23805b89fde6251d767406c3f163a06cd4c1111e502fb70f048e8a4086'},head:{vertices:17821,faces:17662,uvs:18108,sha:'5b931c30c3f6ed2009020294d344a721d1c441c8abac575a6bbef663b7ba1253'}});
export const PRESETS=Object.freeze([
 {id:'light',name:'Light · natural',source:'MakeHuman young_caucasian_female',description:'Original photo-based diffuse with fine scalp stubble.'},
 {id:'vitruvian',name:'Vitruvian · HD',source:'Vitruvian CC0 4K original UDIM',description:'Authored detail and roughness transferred to canonical GNM.'},
 {id:'deep',name:'Deep · natural',source:'MakeHuman middleage_african_male',description:'Original photo-based diffuse with mature skin detail.'}
]);
export const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
export function parseGeometry(bytes,variant){
 const s=SPECS[variant];if(!s||!(bytes instanceof Uint8Array)||bytes.length<16)throw Error('Invalid model variant.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),V=d.getUint32(4,true),Q=d.getUint32(8,true),U=d.getUint32(12,true);
 if(d.getUint32(0,true)!==0x314e4b53||V!==s.vertices||Q!==s.faces||U!==s.uvs||bytes.length!==16+12*V+8*Q+8*U+16*Q+Q)throw Error('Canonical GNM geometry size mismatch.');
 let p=16;const take=(T,n)=>{let b=bytes.buffer.slice(bytes.byteOffset+p,bytes.byteOffset+p+n*T.BYTES_PER_ELEMENT);p+=b.byteLength;return new T(b)};
 const positions=take(Float32Array,V*3),quads=take(Uint16Array,Q*4),uvs=take(Float32Array,U*2),uvFaces=take(Uint32Array,Q*4),groups=take(Uint8Array,Q);
 if(!positions.every(Number.isFinite)||!uvs.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||quads.some(x=>x>=V)||uvFaces.some(x=>x>=U)||groups.some(x=>x>=REGIONS.length))throw Error('Invalid canonical GNM arrays.');
 return {variant,positions,quads,uvs,uvFaces,groups,faceOffsets:Uint32Array.from({length:Q+1},(_,i)=>i*4)};
}
export async function loadGeometry(variant){
 const s=SPECS[variant];if(!s)throw Error('Model unavailable.');
 const r=await fetch(new URL('./assets/'+variant+'.bin.gz',import.meta.url));if(!r.ok)throw Error('Canonical GNM geometry not available.');
 const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(await hex(bytes)!==s.sha)throw Error('Canonical geometry checksum mismatch.');
 return parseGeometry(bytes,variant);
}
export function validatePositions(g,p){
 if(!(p instanceof Float32Array)||p.length!==g.positions.length||!p.every(Number.isFinite))throw Error('This snapshot does not use the selected GNM topology.');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.length;i++){let k=i%3;lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i])}
 if(Math.max(...lo.map((n,i)=>hi[i]-n))<.04||Math.max(...lo.map((n,i)=>hi[i]-n))>40)throw Error('Snapshot scale is outside the supported preview range.');
 return p;
}
export function meshFor(g,p){
 return {name:'GNM '+g.variant,positions:validatePositions(g,p),faceIndices:g.quads,faceOffsets:g.faceOffsets,uvIndices:g.uvFaces,uvs:g.uvs,groups:[...REGIONS],faceGroups:Uint16Array.from(g.groups),completeUV:true,partialUV:false};
}
export function submesh(g,p,region){
 validatePositions(g,p);const fs=[];
 for(let i=0;i<g.groups.length;i++)if(g.groups[i]===region)fs.push(i);
 if(!fs.length)throw Error('Empty anatomical material region.');
 const vset=new Set(),uset=new Set();for(const f of fs)for(let k=0;k<4;k++){vset.add(g.quads[f*4+k]);uset.add(g.uvFaces[f*4+k])}
 const vi=[...vset].sort((a,b)=>a-b),ui=[...uset].sort((a,b)=>a-b),vm=new Map(vi.map((v,i)=>[v,i])),um=new Map(ui.map((v,i)=>[v,i])),positions=new Float32Array(vi.length*3),uvs=new Float32Array(ui.length*2);
 vi.forEach((v,i)=>positions.set(p.subarray(v*3,v*3+3),i*3));ui.forEach((v,i)=>uvs.set(g.uvs.subarray(v*2,v*2+2),i*2));
 const faceIndices=new Uint32Array(fs.length*4),uvIndices=new Uint32Array(fs.length*4);
 fs.forEach((f,i)=>{for(let k=0;k<4;k++){faceIndices[i*4+k]=vm.get(g.quads[f*4+k]);uvIndices[i*4+k]=um.get(g.uvFaces[f*4+k])}});
 return {name:REGIONS[region],positions,faceIndices,faceOffsets:Uint32Array.from({length:fs.length+1},(_,i)=>i*4),uvIndices,uvs,groups:[REGIONS[region]],faceGroups:new Uint16Array(fs.length),completeUV:true,partialUV:false,originalVertexIds:Uint32Array.from(vi)};
}
// Normals are computed on the original shared canonical topology, not split at UV seams.
export function canonicalNormals(g,p){
 const n=new Float32Array(p.length);
 function tri(a,b,c){a*=3;b*=3;c*=3;let ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const i of [a,b,c]){n[i]+=x;n[i+1]+=y;n[i+2]+=z}}
 for(let f=0;f<g.quads.length;f+=4){let a=g.quads[f],b=g.quads[f+1],c=g.quads[f+2],d=g.quads[f+3];tri(a,b,c);tri(a,c,d)}
 for(let i=0;i<n.length;i+=3){let l=Math.hypot(n[i],n[i+1],n[i+2]);if(l>1e-12){n[i]/=l;n[i+1]/=l;n[i+2]/=l}else n[i+1]=1}
 return n;
}
export function renderArrays(g,p){
 validatePositions(g,p);
 const origN=canonicalNormals(g,p),map=new Map(),orig=[],uv=[],idx=[],drawGroups=[],uvCount=g.uvs.length/2;
 function get(f){const v=g.quads[f],u=g.uvFaces[f],key=v*uvCount+u;let i=map.get(key);if(i===undefined){i=orig.length;map.set(key,i);orig.push(v);uv.push(g.uvs[u*2],g.uvs[u*2+1]);}return i}
 for(let region=0;region<REGIONS.length;region++){const start=idx.length;for(let f=0;f<g.groups.length;f++)if(g.groups[f]===region){let k=f*4,a=get(k),b=get(k+1),c=get(k+2),d=get(k+3);idx.push(a,b,c,a,c,d)}drawGroups.push({start,count:idx.length-start,materialIndex:region})}
 const pos=new Float32Array(orig.length*3),norm=new Float32Array(pos.length);
 orig.forEach((v,i)=>{pos.set(p.subarray(v*3,v*3+3),i*3);norm.set(origN.subarray(v*3,v*3+3),i*3)});
 return {positions:pos,normals:norm,uv:Float32Array.from(uv),indices:Uint32Array.from(idx),drawGroups};
}
export function mapFiles(variant,skin,eye){
 if(!SPECS[variant]||!PRESETS.some(p=>p.id===skin)||!['brown','blue','green'].includes(eye))throw Error('Unknown skin material.');
 return {color:skin+'-'+variant+'-color.png',normal:skin+'-'+variant+'-normal.png',roughness:skin+'-'+variant+'-roughness.png',eye:'eye-'+eye+'.png',oral:'oral-color.png',...(skin==='vitruvian'?{height:skin+'-'+variant+'-height.png'}:{})};
}
export async function loadMapBytes(name){
 const chunk=MAP_CHUNKS[name];
 async function get(path){const url=new URL('./assets/'+path,import.meta.url);if(chunk)url.searchParams.set('v',MAP_SHA[name].slice(0,16));const r=await fetch(url);if(!r.ok)throw Error('Skin map unavailable: '+path);return new Uint8Array(await r.arrayBuffer())}
 if(!chunk)return get(name);
 if(chunk.bytes>32*1024*1024||chunk.parts.length>16)throw Error('Invalid HD map transport manifest.');
 const out=new Uint8Array(chunk.bytes);let i=0;
 for(const path of chunk.parts){const part=await get(path);if(part.length>2500000||i+part.length>out.length)throw Error('HD map transport size mismatch.');out.set(part,i);i+=part.length}
 if(i!==out.length)throw Error('HD map transport incomplete.');return out;
}
export async function loadMaps(variant,skin,eye){
 const result={};const files=mapFiles(variant,skin,eye);
 await Promise.all(Object.entries(files).map(async ([key,name])=>{
  const bytes=await loadMapBytes(name);validatePNG(bytes,['eye','oral'].includes(key)?512:skin==='vitruvian'?4096:2048,key==='height');if(await hex(bytes)!==MAP_SHA[name])throw Error('Skin map checksum mismatch: '+name);result[key]=bytes;
 }));
 return result;
}
export function validatePNG(bytes,n,height=false){
 if(!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>32*1024*1024||![137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x))throw Error('Invalid material texture PNG.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(d.getUint32(16)!==n||d.getUint32(20)!==n||bytes[24]!==(height?16:8)||!(height?[0]:[0,2,6]).includes(bytes[25]))throw Error('Incorrect material texture dimensions.');
}
