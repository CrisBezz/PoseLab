// Recover canonical indexing only when a complete unique correspondence can
// be PROVED from the unchanged UV atlas and oriented mesh connectivity.
// Geometry is never used for nearest-neighbour guesses and never modified.
import {validateOwnMesh} from './own-mesh.js?v=P33.0';
import {indexedCompatibility} from './indexed-artist.js?v=P36.0';
const V=37105,F=37000,TOL=2e-6;
export function indexedOrderCandidate(mesh,top){return !!mesh&&mesh.positions.length===V*3&&mesh.faceOffsets.length===F+1&&mesh.faceIndices.length===top.quads.length&&mesh.faceOffsets.every((x,i)=>x===i*4)&&mesh.completeUV&&!mesh.partialUV&&mesh.uvIndices.length===top.uvFaces.length&&mesh.uvs.length===top.uvs.length}
function exactUvColors(source,target,native=false){
 const n=target.length/2,keys=new Map(),canonical=new Int32Array(n),actual=new Int32Array(n),counts=new Int32Array(n);
 const key=(x,y)=>x+','+y;
 for(let i=0;i<n;i++){const x=target[i*2],v=target[i*2+1],y=native?Math.fround(1-Math.fround(1-v)):v,k=key(x,y);if(!keys.has(k))keys.set(k,keys.size);canonical[i]=keys.get(k);counts[canonical[i]]++}
 for(let i=0;i<n;i++){const c=keys.get(key(source[i*2],source[i*2+1]));if(c===undefined)return null;actual[i]=c;counts[c]--}
 return counts.some(x=>x)?null:{canonical,actual,mode:native?'exact-native-v':'exact-uv'};
}
function uvColors(source,target){
 const exact=exactUvColors(source,target)||exactUvColors(source,target,true);if(exact)return exact;
 const n=target.length/2,bins=new Map(),parent=Int32Array.from({length:n},(_,i)=>i),src=new Int32Array(n),key=(a,b)=>a+','+b;
 function find(x){while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x]}return x}
 function union(a,b){a=find(a);b=find(b);if(a!==b)parent[b]=a}
 function candidates(x,y){const a=Math.floor(x/TOL),b=Math.floor(y/TOL),out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const k of bins.get(key(a+i,b+j))||[])if(Math.abs(target[k*2]-x)<TOL&&Math.abs(target[k*2+1]-y)<TOL)out.push(k);return out}
 // Deliberately coarsen ambiguous UV coordinates. Nomad's V-axis float
 // conversion can collapse a few distinct atlas points. Never guess which.
 for(let i=0;i<n;i++){const x=target[i*2],y=target[i*2+1];for(const k of candidates(x,y))union(i,k);const cell=key(Math.floor(x/TOL),Math.floor(y/TOL));if(!bins.has(cell))bins.set(cell,[]);bins.get(cell).push(i)}
 for(let i=0;i<n;i++){const c=candidates(source[i*2],source[i*2+1]);if(!c.length)throw Error('UV coordinates differ from original GNM atlas. Restore the original UVs; no repair applied.');src[i]=c[0];for(let j=1;j<c.length;j++)union(c[0],c[j])}
 const canonical=Int32Array.from({length:n},(_,i)=>find(i)),actual=Int32Array.from(src,i=>find(i)),counts=new Int32Array(n);
 for(let i=0;i<n;i++){counts[canonical[i]]++;counts[actual[i]]--}
 if(counts.some(x=>x))throw Error('UV atlas multiplicity changed. No exact correspondence.');
 return {canonical,actual,mode:'tolerance-classes'};
}
function incidence(faces){const lists=Array.from({length:V},()=>[]);for(let i=0;i<faces.length;i++)lists[faces[i]].push(i);return lists}
function classify(a,b,fn){
 const map=new Map(),countA=[],countB=[],nextA=new Int32Array(V),nextB=new Int32Array(V);
 function encode(v,which){const key=fn(which,v),prior=map.get(key);let id=prior;if(id===undefined){id=map.size;map.set(key,id);countA.push(0);countB.push(0)}(which?countB:countA)[id]++;return id}
 for(let i=0;i<V;i++)nextA[i]=encode(i,0);
 for(let i=0;i<V;i++)nextB[i]=encode(i,1);
 if(countA.some((c,i)=>c!==countB[i]))throw Error('UV neighbourhoods or oriented connectivity differ. No exact vertex correspondence.');
 return {a:nextA,b:nextB,counts:countA,n:map.size};
}
function faceKey(a,b,c,d){
 if(a<b&&a<c&&a<d)return a+','+b+','+c+','+d;
 if(b<c&&b<d)return b+','+c+','+d+','+a;
 if(c<d)return c+','+d+','+a+','+b;
 return d+','+a+','+b+','+c;
}
export function artistIndexCandidate(mesh,top){
 return !!mesh?.artistIndexTag&&!mesh.artistIndexIssue&&mesh.positions.length===V*3&&mesh.faceOffsets.length===F+1&&mesh.faceIndices.length===top.quads.length&&mesh.faceOffsets.every((x,i)=>x===i*4);
}
export function artistIndexReason(mesh,top){
 if(!mesh)return '';
 if(mesh.artistIndexIssue)return 'Artist blend unavailable: '+mesh.artistIndexIssue+' Reopen the source in Nomad, leave the INDEX layer untouched at 0%, and export again.';
 if(artistIndexCandidate(mesh,top))return 'The GNM index tag is available. Restore only after every original oriented quad is proven; sculpt shape stays unchanged and original UVs replace any repack.';
 if(indexedOrderCandidate(mesh,top))return 'Original UV counts match. Restore exact indexing using the original UV atlas and oriented topology; no geometry guesses.';
 if(mesh.positions.length===V*3&&mesh.faceOffsets.length===F+1&&mesh.faceOffsets.every((x,i)=>x===i*4))return 'Artist blend unavailable: original GNM quad counts match, but the UV layout/count or index proof is missing. Use a fresh PoseLab Artist Base with the INDEX layer intact, or restore the original UVs in Nomad. A mesh with repacked UVs and no index tag cannot be safely guessed.';
 return 'Artist blend is only for the original GNM Artist Base (37,105 vertices, 37,000 quads). This mesh can still use normal rig fitting.';
}
// Exact marker identity is independent of the UV packing. Verify a full
// vertex bijection AND every oriented polygon. Restore canonical UVs, not
// the repacked layout; any imported paint is outside this geometry workflow.
export function restoreTaggedIndexedOrder(mesh,top,{progress=()=>{}}={}){
 if(!artistIndexCandidate(mesh,top))throw Error(mesh?.artistIndexIssue||'GNM index tag requires the original vertices and all original quads. No repair applied.');
 const map=mesh.artistIndexTag,seen=new Uint8Array(V);
 if(map.length!==V||map.some(v=>!Number.isInteger(v)||v<0||v>=V||seen[v]++))throw Error('GNM index tag is not a complete vertex bijection. No repair applied.');
 const positions=new Float32Array(mesh.positions.length),groups=new Uint16Array(F),faceMap=new Map(),used=new Uint8Array(F);
 let verticesMoved=0,facesMoved=0;
 for(let i=0;i<V;i++){positions.set(mesh.positions.subarray(i*3,i*3+3),map[i]*3);if(map[i]!==i)verticesMoved++}
 for(let k=0;k<top.quads.length;k+=4){const key=faceKey(...top.quads.subarray(k,k+4));if(faceMap.has(key))throw Error('Ambiguous canonical polygon.');faceMap.set(key,k/4)}
 progress('Verifying every tagged GNM vertex and oriented quad…');
 for(let f=0;f<F;f++){
  const k=f*4,ids=Array.from(mesh.faceIndices.subarray(k,k+4),v=>map[v]),dest=faceMap.get(faceKey(...ids));
  if(dest===undefined||used[dest])throw Error('Tagged polygon order / winding differs from original GNM. No repair applied.');
  used[dest]=1;groups[dest]=mesh.faceGroups[f];const at=dest*4,rot=ids.indexOf(top.quads[at]);if(rot||dest!==f)facesMoved++;
  for(let j=0;j<4;j++)if(ids[(j+rot)%4]!==top.quads[at+j])throw Error('Tagged polygon winding changed. No repair applied.');
 }
 if(used.some(x=>!x))throw Error('Incomplete tagged GNM topology. No repair applied.');
 const {artistIndexTag,artistIndexIssue,...rest}=mesh;
 const restored=validateOwnMesh({...rest,positions,faceIndices:Uint32Array.from(top.quads),faceOffsets:Uint32Array.from({length:F+1},(_,i)=>i*4),faceGroups:groups,uvs:Float32Array.from(top.uvs),uvIndices:Int32Array.from(top.uvFaces),warnings:[...mesh.warnings,'GNM index tag verified. Original UV layout restored; evaluated sculpt coordinates unchanged.']});
 if(!indexedCompatibility(restored,top))throw Error('Tagged mesh failed strict original GNM compatibility. No repair applied.');
 return {mesh:restored,report:{verticesMoved,facesMoved,uvsMoved:0,uvsRestored:true,refinements:0,uvMode:'index-tag'}};
}
// Shared proof: all 37,105 identities, 37,000 oriented faces and UV
// corner bijection. No geometry is read; usable on the coarse hierarchy.
export function proveIndexedUVOrder(mesh,top,{progress=()=>{}}={}){
 if(!indexedOrderCandidate(mesh,top))throw Error('Exact GNM counts, all quads and the original full UV atlas are required. No repair applied.');
 progress('Checking original UV atlas…');
 const uc=uvColors(mesh.uvs,top.uvs),faces=[top.quads,mesh.faceIndices],corners=[top.uvFaces,mesh.uvIndices],uv=[uc.canonical,uc.actual],inc=faces.map(incidence);
 let state=classify(null,null,(w,v)=>inc[w][v].map(k=>uv[w][corners[w][k]]).sort((a,b)=>a-b).join(',')),refinements=0;
 // Refine ambiguous UV signatures by oriented corner-neighbour colours.
 // All canonical and source vertices share the same labels/counts per pass.
 // Unresolved symmetries are refused rather than resolved by geometry proximity.
 while(state.n<V){
  if(refinements>=32)throw Error('Topology correspondence remains ambiguous. No repair applied.');
  progress('Proving indexed vertex correspondence · pass '+(refinements+1)+'…');
  const prev=state,colors=[prev.a,prev.b];
  state=classify(null,null,(w,v)=>{
   const c=colors[w][v];if(prev.counts[c]===1)return 'u'+c;
   const rings=inc[w][v].map(k=>{const start=k-k%4,o=k%4;let s='';for(let j=0;j<4;j++){const idx=start+(o+j)%4;s+=uv[w][corners[w][idx]]+':'+colors[w][faces[w][idx]]+','}return s}).sort();
   return 'a'+c+'|'+rings.join(';');
  });refinements++;
  if(state.n<=prev.n)throw Error('Multiple vertex mappings remain possible ('+state.n+'/'+V+' distinguished). No repair applied.');
 }
 const colorToCanonical=new Int32Array(V);for(let i=0;i<V;i++)colorToCanonical[state.a[i]]=i;
 const map=Int32Array.from(state.b,c=>colorToCanonical[c]);let verticesMoved=0,facesMoved=0,uvsMoved=0;
 for(let i=0;i<V;i++)if(map[i]!==i)verticesMoved++;
 progress('Verifying every oriented polygon and UV corner…');
 const faceMap=new Map();for(let k=0;k<top.quads.length;k+=4){const key=faceKey(...top.quads.subarray(k,k+4));if(faceMap.has(key))throw Error('Ambiguous canonical polygons.');faceMap.set(key,k/4)}
 const usedFaces=new Uint8Array(F),uvMap=new Int32Array(mesh.uvs.length/2).fill(-1),uvInverse=new Int32Array(mesh.uvs.length/2).fill(-1),groups=new Uint16Array(F),uvs=new Float32Array(mesh.uvs.length);
 for(let f=0;f<F;f++){
  const k=f*4,ids=Array.from(mesh.faceIndices.subarray(k,k+4),v=>map[v]),destination=faceMap.get(faceKey(...ids));
  if(destination===undefined||usedFaces[destination])throw Error('Polygon order / winding cannot be mapped exactly. No repair applied.');
  usedFaces[destination]=1;groups[destination]=mesh.faceGroups?.[f]||0;const d=destination*4,rot=ids.indexOf(top.quads[d]);if(f!==destination||rot)facesMoved++;
  for(let j=0;j<4;j++){
   const p=(rot+j)%4;if(ids[p]!==top.quads[d+j])throw Error('Polygon winding differs. No repair applied.');
   const a=mesh.uvIndices[k+p],b=top.uvFaces[d+j];
   if((uvMap[a]>=0&&uvMap[a]!==b)||(uvInverse[b]>=0&&uvInverse[b]!==a)||Math.abs(mesh.uvs[a*2]-top.uvs[b*2])>=TOL||Math.abs(mesh.uvs[a*2+1]-top.uvs[b*2+1])>=TOL)throw Error('UV corner correspondence changed or is ambiguous. No repair applied.');
   uvMap[a]=b;uvInverse[b]=a;
  }
 }
 if(usedFaces.some(x=>!x)||uvMap.some(x=>x<0)||uvInverse.some(x=>x<0))throw Error('Incomplete polygon or UV mapping. No repair applied.');
 for(let i=0;i<uvMap.length;i++){if(uvMap[i]!==i)uvsMoved++;uvs.set(mesh.uvs.subarray(i*2,i*2+2),uvMap[i]*2)}
 return {map,uvs,groups,report:{verticesMoved,facesMoved,uvsMoved,refinements,uvMode:uc.mode}};
}
export function restoreIndexedOrder(mesh,top,{progress=()=>{}}={}){
 if(mesh?.artistIndexIssue)throw Error(mesh.artistIndexIssue+' No repair applied.');
 if(mesh?.artistIndexTag)return restoreTaggedIndexedOrder(mesh,top,{progress});
 if(!indexedOrderCandidate(mesh,top))throw Error('Exact GNM counts, all quads and the original full UV atlas are required. No repair applied.');
 if(indexedCompatibility(mesh,top))return {mesh,report:{verticesMoved:0,facesMoved:0,uvsMoved:0,refinements:0}};
 const {map,uvs,groups,report}=proveIndexedUVOrder(mesh,top,{progress});
 const positions=new Float32Array(mesh.positions.length);
 for(let i=0;i<V;i++)positions.set(mesh.positions.subarray(i*3,i*3+3),map[i]*3);
 const restored=validateOwnMesh({...mesh,positions,uvs,faceIndices:Uint32Array.from(top.quads),uvIndices:Int32Array.from(top.uvFaces),faceOffsets:Uint32Array.from({length:F+1},(_,i)=>i*4),faceGroups:groups,warnings:[...mesh.warnings,'Original GNM array order restored by exact UV and oriented topology correspondence. Source coordinates retained.']});
 if(!indexedCompatibility(restored,top))throw Error('Restored geometry failed strict indexed gate. No repair applied.');
 return {mesh:restored,report};
}
