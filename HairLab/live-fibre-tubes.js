// Preserve the existing physical fibre bake's actual sampled centres and radii,
// not the camera-facing preview. Nomad requires a polygon cache even for live
// primitives. This is the verified MeshUtilz/BoxLab 6×12 donor topology and schema.
import * as T from '../Studio/vendor/three.module.js';
import {bakeFibres,fibreBakePlan} from './fibre-bake.js?v=H53.2';
import {TUBE_DONOR} from './live-tube-donor.js?v=H53.2';

export const LIVE_TUBE_CAPS=[128,256,512,1024,2048];
const SECTION=12,SIDES=4,RING=SIDES*(SECTION+1),MAX_BYTES=32*1024*1024;
const ID=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],enc=new TextEncoder(),align4=n=>Math.ceil(n/4)*4;
export function liveTubePlan(guides,settings,options,cap){
 if(!LIVE_TUBE_CAPS.includes(cap))throw Error('Invalid live Tube object cap.');
 return fibreBakePlan(guides,settings,{...options,segments:SECTION,strandCap:cap});
}
export function buildLiveFibreNOM(guides,settings,options={},cap=512){
 liveTubePlan(guides.filter(g=>!(options.hidden??[]).includes(g.group)),settings,options,cap);
 const m=bakeFibres(guides,settings,{...options,segments:SECTION,strandCap:cap,compact:false});
 const {mesh:template,arrays,material}=TUBE_DONOR,parts=[],meshes=[],regionNodes=new Map(),materials=[],materialMap=new Map();
 let offset=0;
 function field(data,type,channels){
  const raw=new Uint8Array(data.buffer,data.byteOffset,data.byteLength),entry={count:data.length/channels,type,offset,length:raw.length,lz4:false,only_zeros:false};
  parts.push([offset,raw]);offset+=align4(raw.length);return entry;
 }
 // Same donor topology but independent binary fields, matching native export.
 const uv=new Float32Array(arrays.uvs),faces=new Int32Array(arrays.faces),uvFaces=new Int32Array(arrays.faces_uv),groups=new Uint16Array(arrays.faces_group);
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let k=0;k<m.plan.count;k++){
  const centers=[],radii=[],frames=[],start=k*RING;
  for(let i=0;i<=SECTION;i++){
   const ring=Array.from({length:SIDES},(_,j)=>new T.Vector3().fromArray(m.positions,(start+i*SIDES+j)*3));
   const center=ring.reduce((a,v)=>a.add(v),new T.Vector3()).multiplyScalar(1/SIDES);
   const axis=ring[0].clone().sub(ring[2]).normalize(),bin=ring[1].clone().sub(ring[3]).normalize();
   bin.addScaledVector(axis,-bin.dot(axis)).normalize();
   const r=ring.reduce((n,v)=>n+v.distanceTo(center),0)/SIDES;
   if(!Number.isFinite(r)||r<=0||axis.lengthSq()<.9||bin.lengthSq()<.9)throw Error('A fibre is too small for an editable Tube. Increase diameter or adjust its guide.');
   centers.push(center);radii.push(r);frames.push({axis,bin});
   for(let j=0;j<3;j++){const v=center.getComponent(j);lo[j]=Math.min(lo[j],v-r);hi[j]=Math.max(hi[j],v+r);}
  }
  const root=centers[0],points=centers.map(v=>v.clone().sub(root).toArray()),cached=new Float32Array(arrays.vertices.length);
  for(let i=0;i<cached.length;i+=3){
   const [x,y,z]=arrays.vertices.slice(i,i+3),section=Math.max(0,Math.min(SECTION,Math.round((y+.5)*SECTION))),{axis,bin}=frames[section],p=new T.Vector3(...points[section]);
   // Donor X/Z ring, measured radius at each real physical fibre section.
   // Match BoxLab winding: donor Z is axis cross tangent (negative baked bin).
   p.addScaledVector(axis,2*x*radii[section]).addScaledVector(bin,-2*z*radii[section]);p.toArray(cached,i);
  }
  if(!cached.every(Number.isFinite))throw Error('Invalid live Tube cache.');
  const group=m.faceGroups[k*m.plan.faces/m.plan.count],groupName=m.groups[group];
  // Solid native material remains editable/regenerable. Use the exact baked tip
  // tint (not light/shadow) and local roughness. Root gradient is baked-only.
  const at=(start+RING-1)*4,color=m.colors?Array.from(m.colors.subarray(at,at+3),x=>x/255):[.64,.64,.64],roughness=m.groupRoughness?.[group]??options.appearance?.roughness??.6;
  const key=JSON.stringify([color,roughness]);if(!materialMap.has(key)){materialMap.set(key,materials.length);materials.push({...material,color,roughness,metalness:0,opacity:1,translucency:false,smooth_shading:1});}
  const native=structuredClone(template);Object.assign(native,{uvs:field(uv,'f32vec2',2),faces:field(faces,'i32vec4',4),faces_uv:field(uvFaces,'i32vec4',4),faces_group:field(groups,'u16',1),vertices:field(cached,'f32vec3',3),material:materialMap.get(key),symmetry_x:false});
  Object.assign(native.config_tube,{radiuses:radii,rotates:points.map(()=>0),spirals:points.map(()=>0)});
  Object.assign(native.config_tube.curve,{points,sharps:points.map(()=>0),normal0:frames[0].axis.toArray(),closed:false});
  meshes.push(native);
  const matrix=ID.slice();matrix.splice(12,3,...root.toArray());
  if(!regionNodes.has(groupName))regionNodes.set(groupName,[]);
  regionNodes.get(groupName).push({name:groupName+' fibre '+(k+1),mesh:k,matrix,selected:false,selected_main:false,children:[],visible:true});
 }
 // Native scene groups use the same group-node schema as BoxLab's accepted
 // assembly exporter. No mesh or transform on the parent: child placement,
 // unique live Tube recipes, and material indices remain exactly unchanged.
 const scene=m.groups.filter(name=>regionNodes.has(name)).map((name,i)=>({name,group:i,selected:i===0,selected_main:i===0,children:regionNodes.get(name),visible:true,node_collapse:true,lock:false}));
 const project={meshes,materials,scene,settings:{camera_pivot:lo.map((v,i)=>(v+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((v,i)=>hi[i]-v))]}};
 const json=enc.encode(JSON.stringify(project)),binAt=align4(72+json.length),size=binAt+offset;
 if(size>MAX_BYTES)throw Error('Live Tube export exceeds 32 MiB. Select fewer independent objects.');
 const bytes=new Uint8Array(size),h=new DataView(bytes.buffer);
 bytes.set(enc.encode('Nomad Sculpt'));h.setUint32(12,7,true);[size,72,json.length,binAt,offset,0,0].forEach((n,i)=>h.setBigUint64(16+i*8,BigInt(n),true));bytes.set(json,72);bytes.fill(32,72+json.length,binAt);for(const [at,data] of parts)bytes.set(data,binAt+at);
 return {bytes,count:m.plan.count,requested:m.plan.requested,limited:m.plan.limited,groupCount:scene.length};
}
