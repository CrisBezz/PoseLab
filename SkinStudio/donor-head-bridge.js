// Official vertex correspondence allows exact per-corner head atlas lookup.
import {BRIDGE_DATA} from '../Studio/head-map.js';
export function headBridge(body,head){
 const b=Uint8Array.from(atob(BRIDGE_DATA.map),x=>x.charCodeAt(0)),ids=new Uint16Array(b.buffer),faces=new Map();
 const key=a=>a.slice().sort((x,y)=>x-y).join(',');
 for(let f=0;f<head.groups.length;f++)if(head.groups[f]===0){
  const verts=Array.from(head.quads.subarray(f*4,f*4+4),v=>ids[v]);
  faces.set(key(verts),{verts,f})
 }
 // True shared boundary distance; the shoulder seam is not a horizontal line.
 const adjacency=new Map(),edges=new Map();
 for(let f=0;f<body.groups.length;f++)if(body.groups[f]===0){
  const vs=Array.from(body.quads.subarray(f*4,f*4+4)),matched=faces.has(key(vs));
  for(let i=0;i<4;i++){const a=vs[i],b=vs[(i+1)%4],k=key([a,b]);let z=edges.get(k);if(!z){z={a,b,has:0};edges.set(k,z)}z.has|=matched?1:2;
   if(matched){const d=Math.hypot(...[0,1,2].map(k=>body.positions[a*3+k]-body.positions[b*3+k]));for(const [x,y] of [[a,b],[b,a]]){const list=adjacency.get(x)||[];list.push([y,d]);adjacency.set(x,list)}}
  }
 }
 const distances=new Float32Array(body.positions.length/3).fill(Infinity),queue=[];
 for(const {a,b,has} of edges.values())if(has===3)for(const v of [a,b])if(distances[v]!==0){distances[v]=0;queue.push(v)}
 for(let q=0;q<queue.length;q++){const a=queue[q],d=distances[a];if(d>=.06)continue;for(const [b,w] of adjacency.get(a)||[])if(d+w+1e-6<distances[b]){distances[b]=d+w;queue.push(b)}}
 const p=[],uv=[],headUV=[],headP=[],headMask=[],headBlend=[];
 for(let f=0;f<body.groups.length;f++)if(body.groups[f]===0){
  const verts=Array.from(body.quads.subarray(f*4,f*4+4)),h=faces.get(key(verts));
  for(const k of [0,1,2,0,2,3]){
   const v=verts[k],u=body.uvFaces[f*4+k];p.push(...body.positions.subarray(v*3,v*3+3));uv.push(...body.uvs.subarray(u*2,u*2+2));
   headBlend.push(h?Math.min(1,distances[v]/.045):0);
   if(h){const j=h.f*4+h.verts.indexOf(v),t=head.uvFaces[j],w=head.quads[j];headUV.push(...head.uvs.subarray(t*2,t*2+2));headP.push(...head.positions.subarray(w*3,w*3+3))}
   else{headUV.push(0,0);headP.push(0,0,0)}
  }
  headMask.push(+!!h,+!!h)
 }
 return {p:Float32Array.from(p),uv:Float32Array.from(uv),headUV:Float32Array.from(headUV),headP:Float32Array.from(headP),headMask:Uint8Array.from(headMask),headBlend:Float32Array.from(headBlend)}
}
export function bodyRegistrationTarget(g){
 const p=[],uv=[];for(let i=0;i<g.headMask.length;i++)if(!g.headMask[i]){p.push(...g.p.subarray(i*9,i*9+9));uv.push(...g.uv.subarray(i*6,i*6+6))}
 return {p:Float32Array.from(p),uv:Float32Array.from(uv)}
}
