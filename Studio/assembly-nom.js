import {ownNOM} from './own-export.js?v=P13.0';
const enc=new TextEncoder(),align4=x=>Math.ceil(x/4)*4;
// Combine only our own validated single-mesh writer results, preserving each
// independent topology and native sculpt layers with rebased array offsets.
export function assemblyNOM(components){
 if(!Array.isArray(components)||components.length<2||components.length>4)throw Error('Choose separate body and head meshes.');
 let offset=0;const chunks=[],meshes=[],scene=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 let material;
 function rebase(o,at){if(!o||typeof o!=='object')return;if(Array.isArray(o)){o.forEach(x=>rebase(x,at));return}if(Number.isInteger(o.offset)&&Number.isInteger(o.length)&&typeof o.type==='string'){o.offset+=at;return}for(const v of Object.values(o))rebase(v,at)}
 for(const c of components){
  const bytes=ownNOM(c.mesh,c.vertices,{sculptLayers:c.layers||[]}),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const ja=Number(d.getBigUint64(24,true)),jl=Number(d.getBigUint64(32,true)),ba=Number(d.getBigUint64(40,true)),bl=Number(d.getBigUint64(48,true));
  const p=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))),mesh=p.meshes[0];rebase(mesh,offset);meshes.push(mesh);material=p.materials[0];
  scene.push({...p.scene[0],mesh:meshes.length-1,selected:meshes.length===1,selected_main:meshes.length===1});
  chunks.push({at:offset,data:bytes.subarray(ba,ba+bl)});offset+=align4(bl);
  for(let i=0;i<c.vertices.length;i++){const j=i%3;lo[j]=Math.min(lo[j],c.vertices[i]);hi[j]=Math.max(hi[j],c.vertices[i])}
 }
 if(offset>128*1024*1024)throw Error('Assembly exceeds native export memory limit.');
 const project={meshes,scene,materials:[material],settings:{camera_pivot:lo.map((x,i)=>(x+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((x,i)=>hi[i]-x))]}};
 const json=enc.encode(JSON.stringify(project)),binAt=align4(72+json.length),size=binAt+offset,out=new Uint8Array(size),h=new DataView(out.buffer);
 out.set(enc.encode('Nomad Sculpt'));h.setUint32(12,7,true);[size,72,json.length,binAt,offset,0,0].forEach((n,i)=>h.setBigUint64(16+i*8,BigInt(n),true));out.set(json,72);out.fill(32,72+json.length,binAt);for(const {at,data} of chunks)out.set(data,binAt+at);return out;
}
