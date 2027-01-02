// BL4 geometry-only garment interoperability. Source polygons, UV corners,
// groups and topology stay authoritative; triangulation is a private view
// for renderer/contact/local fitting, never the source of NOM/OBJ export.
import {parseOwnOBJ,parseOwnGLB} from '../Studio/own-mesh.js';
import {bodyTree,nearestSurface,penetrationReport} from './diagnostics.js?v=C10.0';
import {fitPose} from './pose-fit.js?v=C10.0';
import {checkedBody} from './geometry.js?v=C8.0';
export const IMPORT_LIMITS={bytes:16*1024*1024,vertices:12000,triangles:18000,fitVertices:3000,fitTriangles:6000};
export function garmentBounds(p){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i++){const k=i%3;lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i]);}
 return {lo,hi,span:hi.map((x,k)=>x-lo[k]),center:hi.map((x,k)=>(x+lo[k])/2)};
}
export function importedGarment(bytes,name,units='m'){
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>IMPORT_LIMITS.bytes)throw Error('Garment file must be within 16 MiB.');
 const ext=name.toLowerCase().split('.').at(-1),u={m:1,dm:.1,cm:.01,mm:.001}[units];if(!u)throw Error('Choose source garment units.');
 const mesh=ext==='obj'?parseOwnOBJ(new TextDecoder().decode(bytes),name):ext==='glb'?parseOwnGLB(bytes,name):null;if(!mesh)throw Error('Choose OBJ or GLB geometry from BoxLab or another modeller.');
 if(mesh.positions.length/3>IMPORT_LIMITS.vertices||mesh.triangleIndices.length/3>IMPORT_LIMITS.triangles)throw Error('ClothLab import limit: 12,000 vertices / 18,000 evaluated triangles. Reduce mesh density in the source app.');
 if(mesh.partialUV)throw Error('Garment has only partial UVs. Export complete UVs or no UVs from BoxLab; no UVs will be silently removed.');
 const vertices=Float32Array.from(mesh.positions,x=>x*u),b=garmentBounds(vertices);
 if(vertices.some(x=>!Number.isFinite(x)||Math.abs(x)>10)||Math.max(...b.span)>4||Math.max(...b.span)<.01)throw Error('Garment size is outside 1 cm–4 m. Select its source units before importing.');
 return {...mesh,positions:vertices,sourceUnits:units};
}
export function triangulatedView(mesh){
 // The common Muslin triangle path incurs no extra allocations.
 if(mesh.faceIndices.length===(mesh.faceOffsets.length-1)*3)return mesh;
 const n=mesh.faceOffsets.length-1,ix=[],uv=[];
 for(let i=0;i<n;i++){const a=mesh.faceOffsets[i],e=mesh.faceOffsets[i+1],corners=e-a===4?[a,a+1,a+2,a,a+2,a+3]:[a,a+1,a+2];for(const j of corners){ix.push(mesh.faceIndices[j]);uv.push(mesh.uvIndices[j]);}}
 return {...mesh,faceIndices:Uint32Array.from(ix),uvIndices:Int32Array.from(uv)};
}
export function placedGarment(mesh,{scale=1,x=0,y=0,z=0,rotation=0}={}){
 if(![scale,x,y,z,rotation].every(Number.isFinite)||scale<.25||scale>4||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>2||Math.abs(rotation)>180)throw Error('Placement range: scale 25–400%, offsets ±200 cm, rotation ±180°.');
 const c=garmentBounds(mesh.positions).center,a=rotation*Math.PI/180,s=Math.sin(a),co=Math.cos(a),p=mesh.positions.slice();
 for(let i=0;i<p.length;i+=3){const X=(p[i]-c[0])*scale,Z=(p[i+2]-c[2])*scale;p[i]=c[0]+co*X+s*Z+x;p[i+1]=c[1]+(p[i+1]-c[1])*scale+y;p[i+2]=c[2]-s*X+co*Z+z;}
 const b=garmentBounds(p);if(p.some(v=>Math.abs(v)>10)||Math.max(...b.span)>4)throw Error('Placed garment exceeds 4 m. Use smaller placement changes.');
 return {...mesh,positions:p};
}
export function garmentClearance(mesh,body,indices,tree=bodyTree(body,indices)){
 return penetrationReport(body,indices,mesh.positions,triangulatedView(mesh).faceIndices,{tree});
}
export function fitImportedGarment(mesh,body,indices,{neutral=body,mode='contact'}={}){
 checkedBody(body,indices);checkedBody(neutral,indices);
 const tri=triangulatedView(mesh);
 if(mesh.positions.length/3>IMPORT_LIMITS.fitVertices||tri.faceIndices.length/3>IMPORT_LIMITS.fitTriangles)throw Error('Automatic correction limit: 3,000 vertices / 6,000 triangles. Use placement and smaller local grabs or simplify in BoxLab.');
 if(!['contact','pose'].includes(mode))throw Error('Unknown garment fit operation.');
 const targetTree=bodyTree(body,indices),sourceTree=mode==='pose'?bodyTree(neutral,indices):targetTree,before=garmentClearance(mesh,mode==='pose'?neutral:body,indices,sourceTree);
 if(mode==='contact'&&!before.inside)throw Error('No estimated body samples are deeper than 1 mm. The garment is already clear at checked samples.');
 if(mode==='pose'){
  // Source neutral placement is an explicit user precondition. Reject distant
  // objects or strongly embedded clothes instead of projecting arbitrary props.
  let far=0;for(let i=0;i<mesh.positions.length;i+=3){const d=nearestSurface(Array.from(mesh.positions.subarray(i,i+3)),sourceTree).distance;if(Math.abs(d)>.25||d<-.025)far++;}
  if(far>mesh.positions.length/3*.02||before.deepestMm>12)throw Error('Place the garment around the neutral GNM first. Source is too distant or deeply embedded for guarded pose transfer.');
 }
 const started=performance.now(),r=fitPose(tri,mode==='pose'?neutral:body,body,indices,{sourceTree,targetTree,iterations:mode==='contact'?24:36,contactOnly:mode==='contact'});
 if(r.slivers||r.meanEdgeError>(mode==='contact'?.08:.14)||r.maxEdgeError>1.5||r.maxMoveMm>(mode==='contact'?46:650))throw Error('Fit rolled back: excessive stretch, collapse or movement. Use placement/smaller local grabs.');
 if(mode==='contact'?(r.diagnostic.inside>=before.inside||r.diagnostic.deepestMm>before.deepestMm+.1):(r.diagnostic.inside>Math.max(before.inside,12)||r.diagnostic.deepestMm>Math.max(before.deepestMm,3)))throw Error('Fit rolled back: sampled clearance did not pass. Use placement/smaller local grabs.');
 return {positions:r.mesh.positions,diagnostic:r.diagnostic,stats:{mode,before:before.inside,after:r.diagnostic.inside,depthBefore:before.deepestMm,depthAfter:r.diagnostic.deepestMm,meanEdgeError:r.meanEdgeError,maxMoveMm:r.maxMoveMm,ms:performance.now()-started}};
}
