// P37: explicit, bounded Nomad Catmull-Clark hierarchy. No proximity guessing.
// The same GNM rig drives a recovered 37k-vertex preview and the full source.
import {decodeLZ4Block,validateOwnMesh} from './own-mesh.js?v=P33.0';
import {ARTIST_INDEX_TAG,artistIndexOffsets,decodeArtistIndexOffsets} from './artist-index-tag.js';
import {proveIndexedUVOrder} from './indexed-order.js?v=P52.0';
import {canonicalMesh} from './posed-glb.js?v=P10.2';
import {OWN_K,skinOwn} from './own-rig.js?v=P6.1';
import {ownNOM} from './own-export.js?v=P42.0';
export const COUNTS=[37105,148199,592387,2368763],FACES=[37000,148000,592000,2368000];
export const MULTI_MAX=512*1024*1024;
const MAX=MULTI_MAX, decoder=new TextDecoder();
const finite=x=>x.every(Number.isFinite);
const fail=m=>{throw Error(m)};
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function header(bytes,size){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(size<72||size>MAX||bytes.length<72||decoder.decode(bytes.subarray(0,12))!=='Nomad Sculpt'||dv.getUint32(12,true)!==7)fail('Choose an editable NOM v7 under 512 MiB.');
 const [jo,jl,bo,bl]=[24,32,40,48].map(i=>Number(dv.getBigUint64(i,true)));
 if(![jo,jl,bo,bl].every(Number.isSafeInteger)||jo<72||jl<0||jl>2*1024*1024||bo<jo+jl||bl<0||bo+bl>size)fail('Invalid native blocks.');
 return {jo,jl,bo,bl};
}
function nativeMultiresInfo(meta){
 const s=meta.meshes?.[0],node=meta.scene?.[0],level=s?.multires_level;
 if(!s||!node||meta.meshes?.length!==1||meta.scene?.length!==1||node?.mesh!==0||node.visible===false||node.children?.length||node.repeats?.length||!eq(node.matrix||[],[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]))fail('Use one upright, untransformed GNM sculpt.');
 if(s.mesh_type==='multiresolution'&&level===4)fail('Level 4 has 9,473,515 vertices. It is not enabled yet: full-resolution file and worker memory need separate validation. Use Level 3 for now.');
 if(s.mesh_type!=='multiresolution'){
  const known=COUNTS.indexOf(s.count_vertex);
  if(known===0&&s.count_face===FACES[0])fail('This is the original Level 0 artist base. In Nomad subdivide with Multiresolution, sculpt, then save a native NOM with the complete stack.');
  if(known>0&&s.count_face===FACES[known])fail('This is a single-level dense Level '+known+' mesh, not a Multiresolution stack. In Nomad return to the original saved Multiresolution project (or recover its ordered subdivision levels), set old BODY POSE to 0%, and save the full hierarchy.');
 }
 if(s.mesh_type!=='multiresolution'||![1,2,3].includes(level)||s.multires_levels?.length!==level+1)fail('Choose a Level 1, 2 or 3 Nomad Multiresolution file saved at its highest level. Keep the complete subdivision hierarchy.');
 const levels=s.multires_levels;
 for(let k=0;k<=level;k++){
  const l=levels[k],src=k===level?s:l,n=COUNTS[k],f=FACES[k];
  if(src.count_vertex!==n||src.count_face!==f||l.count_vertex!==n||l.count_face!==f||l.method!=='catmull'||l.linear||l.sharp_group||l.sticky_border||!l.ordered)fail('Expected ordered, smooth Catmull-Clark GNM hierarchy. Do not remesh, reverse arbitrarily, or use sharp/linear subdivision.');
 }
 const layers=s.layers||[],tags=layers.filter(x=>x.name===ARTIST_INDEX_TAG&&x.offsets);
 if(tags.length>1||tags.some(x=>x.factor!==0))fail('Keep the INDEX layer untouched and at zero.');
 if(layers.length>12)fail('Too many sculpt layers for the bounded multires workflow.');
 if(layers.some(x=>x.offsets&&/^(BODY POSE|POSE)$/i.test(x.name)&&x.visible!==false&&x.visible_offset!==false&&(x.factor??1)*(x.factor_offset??1)!==0))fail('Set the old BODY POSE layer to 0% in Nomad before importing.');
 const sculptLayers=layers.filter(x=>x.offsets&&x.name!==ARTIST_INDEX_TAG&&!/^(BODY POSE|POSE)$/i.test(x.name)).length;
 if(sculptLayers>8)fail('Up to eight sculpt geometry layers are supported in this milestone.');
 return {level,vertices:COUNTS[level],faces:FACES[level],tag:tags.length===1,sculptLayers};
}
// Metadata-only preflight: read at most the native header and bounded JSON.
// This is not identity proof; worker still verifies every topology and tag.
export async function inspectMultiresFile(file){
 const read=async(a,b)=>new Uint8Array(await file.slice(a,b).arrayBuffer());
 const {jo,jl}=header(await read(0,72),file.size);
 return nativeMultiresInfo(JSON.parse(decoder.decode(await read(jo,jo+jl))));
}
function* parseMultires(meta,bl,name){
 const {level}=nativeMultiresInfo(meta),s=meta.meshes[0];
 const specs={f32vec3:[Float32Array,3],f32vec2:[Float32Array,2],i32vec4:[Int32Array,4],u16:[Uint16Array,1]};
 let decodedBytes=0;
 function* field(e,type,max,expect){
  const [T,n]=specs[type];if(!e||!Number.isInteger(e.count)||e.count<1||e.count>max||expect!==undefined&&e.count!==expect||!e.only_zeros&&e.type!==type)fail('Invalid '+type+' native array.');
  const size=e.count*n*T.BYTES_PER_ELEMENT;decodedBytes+=size;if(decodedBytes>384*1024*1024)fail('Decoded sculpt arrays exceed 384 MiB. Save a copy with fewer sculpt layers or a lower subdivision level.');if(e.only_zeros)return new T(e.count*n);
  if(!Number.isSafeInteger(e.offset)||!Number.isSafeInteger(e.length)||e.offset<0||e.length<0||e.offset+e.length>bl||!e.lz4&&e.length!==size)fail('Native array outside file or invalid raw size.');
  const raw=yield {e,size};return new T(raw.buffer,raw.byteOffset,e.count*n);
 }
 const levels=[];
 for(let k=0;k<=level;k++){
  const l=s.multires_levels[k],src=k===level?s:l,n=COUNTS[k],f=FACES[k];
  const faces=(yield* field(src.faces||l.faces,'i32vec4',f,f));if(faces.some(i=>i<0||i>=n))fail('Only original quad subdivision is supported.');
  const uv=(yield* field(src.uvs||l.uvs,'f32vec2',level===3?3000000:1500000)),fu=(yield* field(src.faces_uv||l.faces_uv,'i32vec4',f,f));
  if(!finite(uv)||fu.some(i=>i<0||i>=uv.length/2))fail('A complete indexed UV hierarchy is required.');
  levels.push({n,f,faces,uv,fu});
 }
 const n=COUNTS[level],f=FACES[level],last=levels[level],positions=(yield* field(s.vertices,'f32vec3',n,n));
 if(!finite(positions))fail('Invalid sculpt geometry.');
 const groups=(s.groups||[{name:'GNM'}]).map(x=>String(x.name||'Group').slice(0,90));if(!groups.length||groups.length>32768)fail('Invalid groups.');
 const fg=s.faces_group?(yield* field(s.faces_group,'u16',f,f)):new Uint16Array(f);if(fg.some(x=>x>=groups.length))fail('Invalid facegroups.');
 const layers=[];let tag=null;
 if((s.layers||[]).length>12)fail('Too many sculpt layers for the bounded multires workflow.');
 for(const x of s.layers||[]){
  if(!x.offsets)continue;
  if(x.name===ARTIST_INDEX_TAG){if(tag||x.factor!==0)fail('Keep the INDEX layer untouched and at zero.');tag=(yield* field(x.offsets,'f32vec3',n,n));if(!finite(tag))fail('Invalid INDEX tag.');continue}
  const factor=x.factor??1,part=x.factor_offset??1,visible=x.visible!==false&&x.visible_offset!==false;
  if(!Number.isFinite(factor)||!Number.isFinite(part)||factor<0||factor>1||part<0||part>1)fail('Only ordinary 0–100% additive sculpt layers are supported.');
  if(/^(BODY POSE|POSE)$/i.test(x.name)){if(visible&&factor*part!==0)fail('Set the old BODY POSE layer to 0% in Nomad before importing.');continue}
  const offsets=(yield* field(x.offsets,'f32vec3',n,n));if(!finite(offsets))fail('Invalid sculpt layer.');
  layers.push({name:String(x.name||'Sculpt').replace(/[\u0000-\u001f]/g,' ').slice(0,64),factor:factor*part,visible,offsets});
 }
 if(layers.length>8)fail('Up to eight sculpt geometry layers are supported in this milestone.');
 const high={name:name.replace(/\.nom$/i,''),positions,uvs:last.uv.map((x,i)=>i%2?1-x:x),nativeUV:last.uv,faceIndices:last.faces,uvIndices:last.fu,faceOffsets:Uint32Array.from({length:f+1},(_,i)=>i*4),faceGroups:fg,groups,completeUV:true,partialUV:false};
 return {level,levels,high,layers,tag};
}
function unpack(raw,size){const out=new Uint8Array(size),dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);let p=0,k=0;while(k<size){if(p+8>raw.length)fail('Truncated compressed native array.');const un=dv.getUint32(p,true),co=dv.getUint32(p+4,true);p+=8;if(!un||!co||p+co>raw.length||k+un>size)fail('Invalid compressed array block.');out.set(decodeLZ4Block(raw.subarray(p,p+co),un),k);p+=co;k+=un}if(p!==raw.length)fail('Trailing compressed array data.');return out}
export function readMultires(input,name='Sculpt.nom'){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input),{jo,jl,bo,bl}=header(bytes,bytes.length),it=parseMultires(JSON.parse(decoder.decode(bytes.subarray(jo,jo+jl))),bl,name);
 let r=it.next();while(!r.done){const {e,size}=r.value,raw=bytes.subarray(bo+e.offset,bo+e.offset+e.length);r=it.next(e.lz4?unpack(raw,size):new Uint8Array(raw))}return r.value;
}
// File-backed worker reader: header and one array at a time. Never allocate a
// second complete copy of the source NOM. Decode compressed blocks directly
// into their destination; the temporary compressed frame is released each time.
export async function readMultiresFile(file,progress=()=>{}){
 const read=async(a,b)=>new Uint8Array(await file.slice(a,b).arrayBuffer()),{jo,jl,bo,bl}=header(await read(0,72),file.size);
 const it=parseMultires(JSON.parse(decoder.decode(await read(jo,jo+jl))),bl,file.name);let r=it.next();
 while(!r.done){const {e,size}=r.value,at=bo+e.offset;let raw;
  if(!e.lz4)raw=await read(at,at+size);
  else{raw=new Uint8Array(size);let p=0,k=0;while(k<size){if(p+8>e.length)fail('Truncated compressed native array.');const h=await read(at+p,at+p+8),dv=new DataView(h.buffer),un=dv.getUint32(0,true),co=dv.getUint32(4,true);p+=8;if(!un||!co||p+co>e.length||k+un>size)fail('Invalid compressed array block.');raw.set(decodeLZ4Block(await read(at+p,at+p+co),un),k);p+=co;k+=un}if(p!==e.length)fail('Trailing compressed array data.')}
  r=it.next(raw);
 }
 return r.value;
}
// Derive sparse Catmull-Clark weights from actual ordered native parent/child
// quads, proving every child, shared edge and generated vertex exactly once.
export function subdivisionStencil(parent,child){
 const N=parent.n,H=child.n,F=parent.f,faces=new Int32Array(parent.faces.length),cf=child.faces;
 if(child.f!==4*F)fail('Subdivision face count changed.');
 // Compact typed adjacency: do not allocate a JS object, string or array
 // per edge/vertex. Match oriented parents via their minimum corner.
 const heads=new Int32Array(N).fill(-1),next=new Int32Array(F),seen=new Uint8Array(F);
 const min=(q,o)=>Math.min(q[o],q[o+1],q[o+2],q[o+3]);
 for(let f=0;f<F;f++){const v=min(parent.faces,f*4);next[f]=heads[v];heads[v]=f}
 const HN=H-N,edgeFirst=new Int32Array(HN).fill(-1),edgeSecond=new Int32Array(HN).fill(-1),center=new Int32Array(F),used=new Uint8Array(HN),incHead=new Int32Array(N).fill(-1),incNext=new Int32Array(F*4);
 const edgeAt=(f,j)=>cf[f*16+[1,6,11,12][j]];
 for(let f=0;f<F;f++){
  const o=f*4,k=f*16,x=cf[k],y=cf[k+5],z=cf[k+10],w=cf[k+15],a=cf[k+1],b=cf[k+6],c=cf[k+11],d=cf[k+12],m=cf[k+2];
  faces[o]=x;faces[o+1]=y;faces[o+2]=z;faces[o+3]=w;
  if(x<0||y<0||z<0||w<0||x>=N||y>=N||z>=N||w>=N)fail('Child quad parent correspondence differs.');
  let match=-1;for(let g=heads[min(faces,o)];g>=0;g=next[g]){for(let j=0;j<4;j++){if(parent.faces[g*4+j]!==x)continue;if(parent.faces[g*4+(j+1)%4]===y&&parent.faces[g*4+(j+2)%4]===z&&parent.faces[g*4+(j+3)%4]===w){if(match>=0)fail('Duplicate parent quads.');match=g}}}
  if(match<0||seen[match]++)fail('Child quad parent correspondence differs.');
  const expected=[x,a,m,d,a,y,b,m,m,b,z,c,d,m,c,w];
  for(let t=0;t<16;t++)if(cf[k+t]!==expected[t])fail('Nomad child quad hierarchy differs or was reordered. Save with Keep topology and intact ordered levels.');
  if(m<N||m>=H||used[m-N]++)fail('Invalid subdivided face centre.');center[f]=m;
  for(let j=0;j<4;j++){
   const u=faces[o+j],v=faces[o+(j+1)%4],id=edgeAt(f,j),e=id-N,corner=o+j;
   incNext[corner]=incHead[u];incHead[u]=corner;
   if(u===v||id<N||id>=H)fail('Invalid subdivided edge.');
   if(edgeFirst[e]<0){if(used[e]++)fail('Duplicate generated vertex.');edgeFirst[e]=corner}
   else{const prev=edgeFirst[e],p=faces[prev],q=faces[(prev&~3)+((prev+1)&3)];if(edgeSecond[e]>=0||!((p===u&&q===v)||(p===v&&q===u)))fail('Invalid shared edge or nonmanifold topology.');edgeSecond[e]=corner}
  }
 }
 for(let e=0;e<HN;e++)if(used[e]!==1)fail('Incomplete subdivision identity.');
 // A second edge for the same parent vertex pair is invalid even if each
 // generated ID itself is unique. The incident vertex scan below proves it.
 // Two-pass typed CSR avoids retaining hundreds of thousands of maps.
 const ptr=new Uint32Array(H+1),m=new Map(),face=(f,w)=>{for(let k=0;k<4;k++)add(faces[f*4+k],w)},add=(j,w)=>m.set(j,(m.get(j)||0)+w);
 function visit(emit){
  for(let f=0;f<F;f++){m.clear();face(f,.25);emit(center[f],m)}
  for(let e=0;e<HN;e++){const corner=edgeFirst[e];if(corner<0)continue;m.clear();const a=faces[corner],b=faces[(corner&~3)+((corner+1)&3)],f=corner>>2,g=edgeSecond[e]>>2;if(g<0){add(a,.5);add(b,.5)}else{add(a,.25);add(b,.25);face(f,.0625);face(g,.0625)}emit(e+N,m)}
  const neighbors=new Map(),boundary=[];
  for(let v=0;v<N;v++){
   m.clear();neighbors.clear();boundary.length=0;let nf=0;
   for(let corner=incHead[v];corner>=0;corner=incNext[corner]){
    nf++;const f=corner>>2,j=corner&3;
    for(const k of [j,(j+3)&3]){const other=faces[f*4+(k===j?(j+1)&3:(j+3)&3)],e=edgeAt(f,k)-N,prior=neighbors.get(other);if(prior!==undefined&&prior!==e)fail('Invalid shared edge.');if(prior===undefined){neighbors.set(other,e);if(edgeSecond[e]<0)boundary.push(other)}}
   }
   const n=neighbors.size;
   if(boundary.length===2){add(v,.75);for(const b of boundary)add(b,.125)}
   else if(!boundary.length&&n===nf&&n>=3){add(v,(n-2)/n);for(const other of neighbors.keys())add(other,1/(n*n));for(let corner=incHead[v];corner>=0;corner=incNext[corner])face(corner>>2,.25/(n*n))}
   else fail('Unsupported subdivision boundary or isolated vertex.');
   emit(v,m)
  }
 }
 visit((i,m)=>ptr[i+1]=m.size);for(let i=0;i<H;i++){if(!ptr[i+1])fail('Missing subdivision row.');ptr[i+1]+=ptr[i]}
 const col=new Uint32Array(ptr[H]),weight=new Float64Array(ptr[H]);visit((i,m)=>{let k=ptr[i];for(const [c,w] of m){col[k]=c;weight[k++]=w}});
 return {N,H,ptr,col,weight};
}
export function subdivide(S,x){const out=new Float64Array(S.H*3);for(let i=0;i<S.H;i++)for(let k=S.ptr[i];k<S.ptr[i+1];k++){const c=S.col[k]*3,w=S.weight[k];for(let j=0;j<3;j++)out[i*3+j]+=w*x[c+j]}return out}
// Conjugate gradient on S^T S. Bounded iterations and an independent
// forward-residual check for index tags; coarse guiding geometry is approximate.
export function reverseSubdivision(S,y,{tag=false}={}){
 const {N,H,ptr,col,weight}=S,diag=new Float64Array(N),rhs=new Float64Array(N),x=new Float64Array(N),r=new Float64Array(N),p=new Float64Array(N),z=new Float64Array(N),ap=new Float64Array(N),tmp=new Float64Array(H),out=new Float64Array(N*3);
 for(let i=0;i<H;i++)for(let k=ptr[i];k<ptr[i+1];k++)diag[col[k]]+=weight[k]*weight[k];
 function normal(a,result){result.fill(0);for(let i=0;i<H;i++){let v=0;for(let k=ptr[i];k<ptr[i+1];k++)v+=weight[k]*a[col[k]];tmp[i]=v}for(let i=0;i<H;i++){const v=tmp[i];for(let k=ptr[i];k<ptr[i+1];k++)result[col[k]]+=weight[k]*v}}
 for(let axis=0;axis<3;axis++){
  rhs.fill(0);for(let i=0;i<H;i++){const v=y[i*3+axis];for(let k=ptr[i];k<ptr[i+1];k++)rhs[col[k]]+=weight[k]*v}for(let i=0;i<N;i++)x[i]=y[i*3+axis];normal(x,ap);
  let rz=0;for(let i=0;i<N;i++){r[i]=rhs[i]-ap[i];p[i]=z[i]=r[i]/diag[i];rz+=r[i]*z[i]}const goal=Math.max(1e-32,rz*(tag?1e-22:1e-12));
  for(let it=0;it<160&&rz>goal;it++){normal(p,ap);let den=0;for(let i=0;i<N;i++)den+=p[i]*ap[i];if(!(den>0))break;const a=rz/den;let next=0;for(let i=0;i<N;i++){x[i]+=a*p[i];r[i]-=a*ap[i];z[i]=r[i]/diag[i];next+=r[i]*z[i]}let beta=next/rz;for(let i=0;i<N;i++)p[i]=z[i]+beta*p[i];rz=next}
  for(let i=0;i<N;i++)out[i*3+axis]=x[i];
 }
 if(!finite(out))fail('Subdivision reverse solve failed.');
 return out;
}
function key(q,o){let r=0;for(let k=1;k<4;k++)if(q[o+k]<q[o+r])r=k;return [0,1,2,3].map(k=>q[o+(k+r)%4]).join(',')}
function checkBase(map,f,top){const faces=new Set();for(let i=0;i<top.quads.length;i+=4)faces.add(key(top.quads,i));const actual=Uint32Array.from(f,j=>map[j]);for(let i=0;i<actual.length;i+=4)if(!faces.delete(key(actual,i)))fail('Original oriented GNM quads do not match.');if(faces.size)fail('Incomplete original GNM quads.')}
function mapReference(a,b){ // same oriented corner sequence AND original UVs
 if(a.n!==b.n||a.f!==b.f)fail('Reference subdivision level does not match.');
 const m=new Int32Array(a.n).fill(-1),rev=new Int32Array(a.n).fill(-1);
 for(let k=0;k<a.faces.length;k++){const i=b.faces[k],j=a.faces[k];if(m[i]>=0&&m[i]!==j||rev[j]>=0&&rev[j]!==i)fail('Reference vertex correspondence is ambiguous.');m[i]=j;rev[j]=i;const u=b.fu[k]*2,v=a.fu[k]*2;for(let c=0;c<2;c++)if(Math.abs(b.uv[u+c]-a.uv[v+c])>2e-6)fail('Reference UV corners differ.')}
 if(m.some(x=>x<0)||rev.some(x=>x<0))fail('Incomplete reference mapping.');return m;
}
function provenTag(data,stencils,top){let v=data.tag;if(!v)fail('No INDEX tag. Choose a matching tagged Level 1 reference, or start from the recoverable GNM Artist Base.');
 // Recover each successive level, quantize only the original signature.
 for(let i=stencils.length-1;i>=0;i--)v=reverseSubdivision(stencils[i],v,{tag:true});
 const step=2**-27,base=Float32Array.from(v,x=>Math.round(x/step)*step);const map=decodeArtistIndexOffsets(base);checkBase(map,data.levels[0].faces,top);
 let expected=base;for(const S of stencils)expected=subdivide(S,expected);let error=0;for(let i=0;i<expected.length;i++)error=Math.max(error,Math.abs(expected[i]-data.tag[i]));if(error>3e-9)fail('Subdivided INDEX data differs from the verified signature.');return {map,base,expected};
}
function weightsLevel(S,joints,weights){const outJ=new Uint8Array(S.H*OWN_K),outW=new Float32Array(S.H*OWN_K),m=new Float64Array(88);
 for(let i=0;i<S.H;i++){m.fill(0);for(let at=S.ptr[i];at<S.ptr[i+1];at++){const k=S.col[at]*OWN_K,w=S.weight[at];for(let p=0;p<OWN_K;p++)m[joints[k+p]]+=weights[k+p]*w}let sum=0,count=0;for(let j=0;j<88;j++)if(m[j]>1e-10){if(count===OWN_K)fail('Unsupported skin influence count.');outJ[i*OWN_K+count]=j;outW[i*OWN_K+count++]=m[j];sum+=m[j]}if(!(sum>.98&&sum<1.02))fail('Invalid interpolated skin weights.');for(let k=0;k<count;k++)outW[i*OWN_K+k]/=sum}return {joints:outJ,weights:outW}
}
export function prepareMultires(data,top,skinJ,skinW,reference=null,progress=()=>{}){
 let coarseProof=null;
 if(!data.tag&&!reference){
  progress('INDEX absent · proving original coarse UV atlas and every oriented quad…');
  const b=data.levels[0];
  try{
   coarseProof=proveIndexedUVOrder({positions:new Float32Array(b.n*3),faceOffsets:Uint32Array.from({length:b.f+1},(_,i)=>i*4),faceIndices:b.faces,uvIndices:b.fu,uvs:b.uv.map((x,i)=>i%2?1-x:x),completeUV:true,partialUV:false},top,{progress});
  }catch(e){fail('No INDEX tag, and original UV/topology proof failed: '+e.message+' Choose the matching tagged Level 1 reference. Your sculpt has not been changed.');}
 }
 const stencils=[];for(let i=0;i<data.level;i++){progress('Verifying subdivision level '+(i+1)+'…');stencils.push(subdivisionStencil(data.levels[i],data.levels[i+1]))}
 let map,tagBase,provenance;
 if(coarseProof){
  map=coarseProof.map;checkBase(map,data.levels[0].faces,top);
  const original=artistIndexOffsets();tagBase=new Float32Array(map.length*3);
  for(let i=0;i<map.length;i++)tagBase.set(original.subarray(map[i]*3,map[i]*3+3),i*3);
  provenance='original UV / oriented topology';
 }
 else if(data.tag&&(!reference||data.level<3)){progress('Recovering the hidden GNM index signature…');const p=provenTag(data,stencils,top);map=p.map;tagBase=p.base;provenance='INDEX tag'}
 else{
  if(!reference||reference.level!==1||!reference.tag)fail('This sculpt has no INDEX tag. Choose its matching tagged Level 1 source.');
  const refs=[subdivisionStencil(reference.levels[0],reference.levels[1])],p=provenTag(reference,refs,top),highMap=mapReference(reference.levels[1],data.levels[1]),baseMap=highMap.subarray(0,COUNTS[0]);if(baseMap.some(x=>x>=COUNTS[0]))fail("Reference coarse vertex identities differ.");
  // Verify both lower and upper stencil correspondence, independent of face order.
  for(let i=0;i<stencils[0].H;i++){const s=stencils[0],r=refs[0],h=highMap[i],lookup=new Map();for(let k=r.ptr[h];k<r.ptr[h+1];k++)lookup.set(r.col[k],r.weight[k]);for(let k=s.ptr[i];k<s.ptr[i+1];k++){const n=baseMap[s.col[k]];if(Math.abs((lookup.get(n)??-1)-s.weight[k])>1e-9)fail('Reference subdivision weights differ.');lookup.delete(n)}if(lookup.size)fail('Reference subdivision ancestry differs.')}
  provenance='matching tagged Level 1';map=Uint32Array.from(baseMap,i=>p.map[i]);checkBase(map,data.levels[0].faces,top);tagBase=new Float32Array(map.length*3);for(let i=0;i<map.length;i++)tagBase.set(p.base.subarray(baseMap[i]*3,baseMap[i]*3+3),i*3);
 }
 progress('Recovering the low-resolution sculpt guide…');let coarse=data.high.positions;for(let i=stencils.length-1;i>=0;i--) {progress('Recovering coarse sculpt from level '+(i+1)+'…');coarse=reverseSubdivision(stencils[i],coarse);}
 const positions=new Float32Array(map.length*3);for(let i=0;i<map.length;i++)positions.set(coarse.subarray(i*3,i*3+3),map[i]*3);
 const preview=validateOwnMesh({...canonicalMesh(top),name:data.high.name+' · posing preview',format:'Multires',positions,warnings:[]});
 progress('Transferring exact GNM skin weights to the full mesh…');
 let joints=new Uint8Array(map.length*OWN_K),weights=new Float32Array(map.length*OWN_K);for(let i=0;i<map.length;i++)for(let k=0;k<5;k++){joints[i*OWN_K+k]=skinJ[map[i]*5+k];weights[i*OWN_K+k]=skinW[map[i]*5+k]}
 for(const S of stencils){({joints,weights}=weightsLevel(S,joints,weights));tagBase=subdivide(S,tagBase)}
 if(data.tag){let error=0;for(let i=0;i<tagBase.length;i++)error=Math.max(error,Math.abs(tagBase[i]-data.tag[i]));if(error>3e-9)fail('Subdivided INDEX data differs from the verified signature.');}
 return {preview,high:data.high,layers:data.layers,tag:Float32Array.from(tagBase),joints,weights,level:data.level,provenance};
}
export function multiresNOM(p,bind,current,poseLayer=true){
 const v=skinOwn(p.high.positions,{joints:p.joints,weights:p.weights,...bind},current);
 const layers=p.layers.slice();if(poseLayer){const offsets=Float32Array.from(v,(x,i)=>x-p.high.positions[i]);if(offsets.some(x=>x!==0))layers.push({name:'BODY POSE',factor:1,visible:true,offsets})}
 return ownNOM(p.high,v,{nativeSculptOffsets:layers,multiresIndexTag:p.tag,nativeUV:p.high.nativeUV});
}
const MAGIC='PoseLab multires';
export function multiresProject(source,reference,driver,projectName){const json=new TextEncoder().encode(JSON.stringify({version:1,driver,projectName,sourceName:source.name,referenceName:reference?.name??''})),header=new Uint8Array(32),dv=new DataView(header.buffer);header.set(new TextEncoder().encode(MAGIC));dv.setUint32(16,json.length,true);dv.setUint32(20,source.size,true);dv.setUint32(24,reference?.size||0,true);if(header.length+json.length+source.size+(reference?.size||0)>MAX)fail('Multires project exceeds 512 MiB. Keep the original NOM separately.');return new Blob([header,json,source,...(reference?[reference]:[])],{type:'application/octet-stream'})}
export async function readMultiresProject(file){if(file.size<32)return null;const h=new Uint8Array(await file.slice(0,32).arrayBuffer());if(decoder.decode(h.subarray(0,16))!==MAGIC)return null;const dv=new DataView(h.buffer),j=dv.getUint32(16,true),s=dv.getUint32(20,true),r=dv.getUint32(24,true);if(j>20000||s<72||s>MAX||r>MAX||32+j+s+r!==file.size||file.size>MAX)fail('Invalid multires project lengths.');const meta=JSON.parse(await file.slice(32,32+j).text());if(meta.version!==1||typeof meta.driver!=='string'||typeof meta.sourceName!=='string'||typeof meta.referenceName!=='string')fail('Invalid multires project metadata.');return {...meta,source:new File([file.slice(32+j,32+j+s)],meta.sourceName),reference:r?new File([file.slice(32+j+s)],meta.referenceName):null}}
