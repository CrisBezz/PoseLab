// P37: explicit, bounded Nomad Catmull-Clark hierarchy. No proximity guessing.
// The same GNM rig drives a recovered 37k-vertex preview and the full source.
import {decodeLZ4Block,validateOwnMesh} from './own-mesh.js?v=P33.0';
import {ARTIST_INDEX_TAG,artistIndexOffsets,decodeArtistIndexOffsets} from './artist-index-tag.js';
import {canonicalMesh} from './posed-glb.js?v=P10.2';
import {OWN_K,skinOwn} from './own-rig.js?v=P6.1';
import {ownNOM} from './own-export.js?v=P37.0';
export const COUNTS=[37105,148199,592387],FACES=[37000,148000,592000];
const MAX=128*1024*1024, decoder=new TextDecoder();
const finite=x=>x.every(Number.isFinite);
const fail=m=>{throw Error(m)};
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function readMultires(input,name='Sculpt.nom'){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<72||bytes.length>MAX||decoder.decode(bytes.subarray(0,12))!=='Nomad Sculpt'||dv.getUint32(12,true)!==7)fail('Choose an editable NOM v7 under 128 MiB.');
 const [jo,jl,bo,bl]=[24,32,40,48].map(i=>Number(dv.getBigUint64(i,true)));
 if(![jo,jl,bo,bl].every(Number.isSafeInteger)||jo<72||jl<0||bo<jo+jl||bl<0||bo+bl>bytes.length)fail('Invalid native blocks.');
 const meta=JSON.parse(decoder.decode(bytes.subarray(jo,jo+jl))),s=meta.meshes?.[0],node=meta.scene?.[0],level=s?.multires_level;
 if(meta.meshes?.length!==1||meta.scene?.length!==1||node?.mesh!==0||node.visible===false||node.children?.length||node.repeats?.length||!eq(node.matrix||[],[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]))fail('Use one upright, untransformed GNM sculpt.');
 if(s.mesh_type!=='multiresolution'||![1,2].includes(level)||s.multires_levels?.length!==level+1)fail('Choose a Level 1 or 2 Nomad Multiresolution file saved at its highest level. Keep the complete subdivision hierarchy.');
 const specs={f32vec3:[Float32Array,3],f32vec2:[Float32Array,2],i32vec4:[Int32Array,4],u16:[Uint16Array,1]};
 function field(e,type,max,expect){
  const [T,n]=specs[type];if(!e||!Number.isInteger(e.count)||e.count<1||e.count>max||expect!==undefined&&e.count!==expect||!e.only_zeros&&e.type!==type)fail('Invalid '+type+' native array.');
  const size=e.count*n*T.BYTES_PER_ELEMENT;if(e.only_zeros)return new T(e.count*n);
  if(!Number.isSafeInteger(e.offset)||!Number.isSafeInteger(e.length)||e.offset<0||e.length<0||e.offset+e.length>bl)fail('Native array outside file.');
  let raw;if(e.lz4){raw=new Uint8Array(size);let p=bo+e.offset,k=0,end=p+e.length;while(k<size){if(p+8>end)fail('Truncated compressed native array.');const un=dv.getUint32(p,true),co=dv.getUint32(p+4,true);p+=8;if(!un||!co||p+co>end||k+un>size)fail('Invalid compressed array block.');raw.set(decodeLZ4Block(bytes.subarray(p,p+co),un),k);p+=co;k+=un}if(p!==end)fail('Trailing compressed array data.')}
  else{if(e.length!==size)fail('Invalid raw native array size.');raw=new Uint8Array(bytes.subarray(bo+e.offset,bo+e.offset+size))}
  return new T(raw.buffer);
 }
 const levels=[];
 for(let k=0;k<=level;k++){
  const l=s.multires_levels[k],src=k===level?s:l,n=COUNTS[k],f=FACES[k];
  if(src.count_vertex!==n||src.count_face!==f||l.count_vertex!==n||l.count_face!==f||l.method!=='catmull'||l.linear||l.sharp_group||l.sticky_border||!l.ordered)fail('Expected ordered, smooth Catmull-Clark GNM hierarchy. Do not remesh, reverse arbitrarily, or use sharp/linear subdivision.');
  const faces=field(src.faces||l.faces,'i32vec4',f,f);if(faces.some(i=>i<0||i>=n))fail('Only original quad subdivision is supported.');
  const uv=field(src.uvs||l.uvs,'f32vec2',1500000),fu=field(src.faces_uv||l.faces_uv,'i32vec4',f,f);
  if(!finite(uv)||fu.some(i=>i<0||i>=uv.length/2))fail('A complete indexed UV hierarchy is required.');
  levels.push({n,f,faces,uv,fu});
 }
 const n=COUNTS[level],f=FACES[level],last=levels[level],positions=field(s.vertices,'f32vec3',n,n);
 if(!finite(positions))fail('Invalid sculpt geometry.');
 const groups=(s.groups||[{name:'GNM'}]).map(x=>String(x.name||'Group').slice(0,90));if(!groups.length||groups.length>32768)fail('Invalid groups.');
 const fg=s.faces_group?field(s.faces_group,'u16',f,f):new Uint16Array(f);if(fg.some(x=>x>=groups.length))fail('Invalid facegroups.');
 const layers=[];let tag=null;
 if((s.layers||[]).length>12)fail('Too many sculpt layers for the bounded multires workflow.');
 for(const x of s.layers||[]){
  if(!x.offsets)continue;
  if(x.name===ARTIST_INDEX_TAG){if(tag||x.factor!==0)fail('Keep the INDEX layer untouched and at zero.');tag=field(x.offsets,'f32vec3',n,n);if(!finite(tag))fail('Invalid INDEX tag.');continue}
  const factor=x.factor??1,part=x.factor_offset??1,visible=x.visible!==false&&x.visible_offset!==false;
  if(!Number.isFinite(factor)||!Number.isFinite(part)||factor<0||factor>1||part<0||part>1)fail('Only ordinary 0–100% additive sculpt layers are supported.');
  if(/^(BODY POSE|POSE)$/i.test(x.name)){if(visible&&factor*part!==0)fail('Set the old BODY POSE layer to 0% in Nomad before importing.');continue}
  const offsets=field(x.offsets,'f32vec3',n,n);if(!finite(offsets))fail('Invalid sculpt layer.');
  layers.push({name:String(x.name||'Sculpt').replace(/[\u0000-\u001f]/g,' ').slice(0,64),factor:factor*part,visible,offsets});
 }
 if(layers.length>8)fail('Up to eight sculpt geometry layers are supported in this milestone.');
 const high={name:name.replace(/\.nom$/i,''),positions,uvs:last.uv.map((x,i)=>i%2?1-x:x),nativeUV:last.uv,faceIndices:Uint32Array.from(last.faces),uvIndices:last.fu,faceOffsets:Uint32Array.from({length:f+1},(_,i)=>i*4),faceGroups:fg,groups,completeUV:true,partialUV:false};
 return {level,levels,high,layers,tag};
}
// Derive sparse Catmull-Clark weights from actual ordered native parent/child
// quads, proving every child, shared edge and generated vertex exactly once.
export function subdivisionStencil(parent,child){
 const N=parent.n,H=child.n,F=parent.f,faces=new Int32Array(parent.faces.length),cf=child.faces;
 if(child.f!==4*F)fail('Subdivision face count changed.');
 const parentKeys=new Set();for(let i=0;i<parent.faces.length;i+=4)parentKeys.add(key(parent.faces,i));if(parentKeys.size!==F)fail("Duplicate parent quads.");
 const edgeMap=new Map(),eA=[],eB=[],eID=[],eF0=[],eF1=[],center=new Int32Array(F),used=new Uint8Array(H),incF=Array.from({length:N},()=>[]),incE=Array.from({length:N},()=>[]);
 for(let f=0;f<F;f++){
  const o=f*4,k=f*16,x=cf[k],y=cf[k+5],z=cf[k+10],w=cf[k+15],a=cf[k+1],b=cf[k+6],c=cf[k+11],d=cf[k+12],m=cf[k+2];
  faces.set([x,y,z,w],o);const q=faces.subarray(o,o+4);if(q.some(v=>v<0||v>=N)||!parentKeys.delete(key(faces,o)))fail("Child quad parent correspondence differs.");
  const expected=[x,a,m,d,a,y,b,m,m,b,z,c,d,m,c,w];
  for(let t=0;t<16;t++)if(cf[k+t]!==expected[t])fail('Nomad child quad hierarchy differs or was reordered. Save with Keep topology and intact ordered levels.');
  if(m<N||m>=H||used[m]++)fail('Invalid subdivided face centre.');center[f]=m;
  const ids=[a,b,c,d];for(let j=0;j<4;j++){
   const u=q[j],v=q[(j+1)%4],key=Math.min(u,v)*N+Math.max(u,v),id=ids[j];incF[u].push(f);
   if(u===v||id<N||id>=H)fail('Invalid subdivided edge.');let e=edgeMap.get(key);
   if(e===undefined){if(used[id]++)fail('Duplicate generated vertex.');e=eA.length;edgeMap.set(key,e);eA.push(u);eB.push(v);eID.push(id);eF0.push(f);eF1.push(-1);incE[u].push(e);incE[v].push(e)}
   else{if(eID[e]!==id||eF1[e]>=0)fail('Invalid shared edge or nonmanifold topology.');eF1[e]=f}
  }
 }
 for(let i=N;i<H;i++)if(used[i]!==1)fail('Incomplete subdivision identity.');
 // Two-pass typed CSR avoids retaining hundreds of thousands of maps.
 const ptr=new Uint32Array(H+1),m=new Map(),face=(f,w)=>{for(let k=0;k<4;k++)add(faces[f*4+k],w)},add=(j,w)=>m.set(j,(m.get(j)||0)+w);
 function visit(emit){
  for(let f=0;f<F;f++){m.clear();face(f,.25);emit(center[f],m)}
  for(let e=0;e<eA.length;e++){m.clear();const a=eA[e],b=eB[e],f=eF0[e],g=eF1[e];if(g<0){add(a,.5);add(b,.5)}else{add(a,.25);add(b,.25);face(f,.0625);face(g,.0625)}emit(eID[e],m)}
  for(let v=0;v<N;v++){
   m.clear();const es=incE[v],fs=incF[v],n=es.length,bd=es.filter(e=>eF1[e]<0);
   if(bd.length===2){add(v,.75);for(const e of bd)add(eA[e]===v?eB[e]:eA[e],.125)}
   else if(!bd.length&&n===fs.length&&n>=3){add(v,(n-2)/n);for(const e of es)add(eA[e]===v?eB[e]:eA[e],1/(n*n));for(const f of fs)face(f,.25/(n*n))}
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
 const stencils=[];for(let i=0;i<data.level;i++){progress('Verifying subdivision level '+(i+1)+'…');stencils.push(subdivisionStencil(data.levels[i],data.levels[i+1]))}
 let map,tagBase;
 if(data.tag){progress('Recovering the hidden GNM index signature…');const p=provenTag(data,stencils,top);map=p.map;tagBase=p.base}
 else{
  if(!reference||reference.level!==1||!reference.tag)fail('This sculpt has no INDEX tag. Choose its matching tagged Level 1 source.');
  const refs=[subdivisionStencil(reference.levels[0],reference.levels[1])],p=provenTag(reference,refs,top),highMap=mapReference(reference.levels[1],data.levels[1]),baseMap=highMap.subarray(0,COUNTS[0]);if(baseMap.some(x=>x>=COUNTS[0]))fail("Reference coarse vertex identities differ.");
  // Verify both lower and upper stencil correspondence, independent of face order.
  for(let i=0;i<stencils[0].H;i++){const s=stencils[0],r=refs[0],h=highMap[i],lookup=new Map();for(let k=r.ptr[h];k<r.ptr[h+1];k++)lookup.set(r.col[k],r.weight[k]);for(let k=s.ptr[i];k<s.ptr[i+1];k++){const n=baseMap[s.col[k]];if(Math.abs((lookup.get(n)??-1)-s.weight[k])>1e-9)fail('Reference subdivision weights differ.');lookup.delete(n)}if(lookup.size)fail('Reference subdivision ancestry differs.')}
  map=Uint32Array.from(baseMap,i=>p.map[i]);checkBase(map,data.levels[0].faces,top);tagBase=new Float32Array(map.length*3);for(let i=0;i<map.length;i++)tagBase.set(p.base.subarray(baseMap[i]*3,baseMap[i]*3+3),i*3);
 }
 progress('Recovering the low-resolution sculpt guide…');let coarse=data.high.positions;for(let i=stencils.length-1;i>=0;i--)coarse=reverseSubdivision(stencils[i],coarse);
 const positions=new Float32Array(map.length*3);for(let i=0;i<map.length;i++)positions.set(coarse.subarray(i*3,i*3+3),map[i]*3);
 const preview=validateOwnMesh({...canonicalMesh(top),name:data.high.name+' · posing preview',format:'Multires',positions,warnings:[]});
 progress('Transferring exact GNM skin weights to the full mesh…');
 let joints=new Uint8Array(map.length*OWN_K),weights=new Float32Array(map.length*OWN_K);for(let i=0;i<map.length;i++)for(let k=0;k<5;k++){joints[i*OWN_K+k]=skinJ[map[i]*5+k];weights[i*OWN_K+k]=skinW[map[i]*5+k]}
 for(const S of stencils){({joints,weights}=weightsLevel(S,joints,weights));tagBase=subdivide(S,tagBase)}
 return {preview,high:data.high,layers:data.layers,tag:Float32Array.from(tagBase),joints,weights,level:data.level};
}
export function multiresNOM(p,bind,current,poseLayer=true){
 const v=skinOwn(p.high.positions,{joints:p.joints,weights:p.weights,...bind},current);
 const layers=p.layers.slice();if(poseLayer){const offsets=Float32Array.from(v,(x,i)=>x-p.high.positions[i]);if(offsets.some(x=>x!==0))layers.push({name:'BODY POSE',factor:1,visible:true,offsets})}
 return ownNOM(p.high,v,{nativeSculptOffsets:layers,multiresIndexTag:p.tag,nativeUV:p.high.nativeUV});
}
const MAGIC='PoseLab multires';
export function multiresProject(source,reference,driver,projectName){const json=new TextEncoder().encode(JSON.stringify({version:1,driver,projectName,sourceName:source.name,referenceName:reference?.name??''})),header=new Uint8Array(32),dv=new DataView(header.buffer);header.set(new TextEncoder().encode(MAGIC));dv.setUint32(16,json.length,true);dv.setUint32(20,source.size,true);dv.setUint32(24,reference?.size||0,true);if(header.length+json.length+source.size+(reference?.size||0)>MAX)fail('Multires project exceeds 128 MiB. Keep the original NOM separately.');return new Blob([header,json,source,...(reference?[reference]:[])],{type:'application/octet-stream'})}
export async function readMultiresProject(file){if(file.size<32)return null;const h=new Uint8Array(await file.slice(0,32).arrayBuffer());if(decoder.decode(h.subarray(0,16))!==MAGIC)return null;const dv=new DataView(h.buffer),j=dv.getUint32(16,true),s=dv.getUint32(20,true),r=dv.getUint32(24,true);if(j>20000||s<72||s>MAX||r>MAX||32+j+s+r!==file.size||file.size>MAX)fail('Invalid multires project lengths.');const meta=JSON.parse(await file.slice(32,32+j).text());if(meta.version!==1||typeof meta.driver!=='string'||typeof meta.sourceName!=='string'||typeof meta.referenceName!=='string')fail('Invalid multires project metadata.');return {...meta,source:new File([file.slice(32+j,32+j+s)],meta.sourceName),reference:r?new File([file.slice(32+j+s)],meta.referenceName):null}}
