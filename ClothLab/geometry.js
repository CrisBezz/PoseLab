import {ownOBJ,ownNOM} from '../Studio/own-export.js?v=P42.0';
import {buildPosedGLB} from '../Studio/posed-glb.js?v=P10.2';
export const BODY_VERTICES=37105,BODY_TRIANGLES=72464;
export function checkedBody(positions,indices){
 if(!(positions instanceof Float32Array)||positions.length!==BODY_VERTICES*3||positions.some(x=>!Number.isFinite(x)||Math.abs(x)>20)||!(indices instanceof Uint16Array)||indices.length!==BODY_TRIANGLES*3||indices.some(x=>x>=BODY_VERTICES))throw Error('Expected the verified GNM Body v4 geometry in metres.');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<positions.length;i++){lo[i%3]=Math.min(lo[i%3],positions[i]);hi[i%3]=Math.max(hi[i%3],positions[i]);}
 const span=hi.map((x,i)=>x-lo[i]);if(Math.max(...span)<.5||Math.max(...span)>4)throw Error('Body extent outside the supported metre-scale range.');
 return {lo,hi,span};
}
export function bodyOffset(positions,neutral){
 // Use same-index central trunk points to align initial garment placement.
 // Only a rigid translation is removed for simulation and restored on output.
 const d=[0,0,0];let n=0;
 for(let i=0;i<neutral.length;i+=3)if(Math.abs(neutral[i])<.16&&neutral[i+1]>.87&&neutral[i+1]<1.15){
  for(let k=0;k<3;k++)d[k]+=positions[i+k]-neutral[i+k];n++;
 }
 return d.map(x=>n?x/n:0);
}
export function importedAvatar(positions,indices,offset=[0,0,0]){
 checkedBody(positions,indices);
 return {name:'PoseLab GNM Body v4',source_format:'obj',
  vertices_m:Array.from({length:BODY_VERTICES},(_,i)=>[positions[i*3]-offset[0],positions[i*3+1]-offset[1],positions[i*3+2]-offset[2]]),
  triangles:Array.from({length:BODY_TRIANGLES},(_,i)=>[indices[i*3],indices[i*3+1],indices[i*3+2]])};
}
export function translatePositions(positions,offset){return Float32Array.from(positions,(x,i)=>x+offset[i%3]);}
export function validateResult(r){
 if(!r||!r.ok||!Number.isInteger(r.particles)||r.particles<3||r.particles>18000||!Number.isInteger(r.triangles)||r.triangles<1||r.triangles>40000||r.positions?.length!==r.particles*3||r.patternPositions?.length!==r.particles*2||r.triangleIndices?.length!==r.triangles*3||r.positions.some(x=>!Number.isFinite(x)||Math.abs(x)>30)||r.patternPositions.some(x=>!Number.isFinite(x)||Math.abs(x)>10000)||r.triangleIndices.some(x=>!Number.isInteger(x)||x<0||x>=r.particles)||!Array.isArray(r.pieceRegions)||!r.pieceRegions.length||r.pieceRegions.length>32)throw Error('Cloth solver returned invalid or oversized geometry.');
 let last=0;for(const p of r.pieceRegions){if(typeof p.id!=='string'||p.particles?.length!==2||p.particles[0]!==last||!Number.isInteger(p.particles[1])||p.particles[1]<=last||p.particles[1]>r.particles)throw Error('Invalid fabric panel correspondence.');last=p.particles[1];}if(last!==r.particles)throw Error('Incomplete fabric panels.');
 if(!Number.isFinite(r.summary?.stitch_gap_max_mm)||!Number.isFinite(r.summary?.stretch_error_mean_ratio))throw Error('Solver validation metrics unavailable.');
 return r;
}
// Pack the true 2D pattern coordinates, never project the folded 3D garment.
// Each panel gets its own non-overlapping chart with equal physical scale.
export function meshFromResult(r,offset=[0,0,0],name='ClothLab garment'){
 validateResult(r);const groupOf=new Uint16Array(r.particles),p=r.patternPositions,pad=12,charts=[];
 let width=0,height=0;
 for(let g=0;g<r.pieceRegions.length;g++){
  const [a,b]=r.pieceRegions[g].particles;let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let i=a;i<b;i++){groupOf[i]=g;minX=Math.min(minX,p[i*2]);maxX=Math.max(maxX,p[i*2]);minY=Math.min(minY,p[i*2+1]);maxY=Math.max(maxY,p[i*2+1]);}
  const w=maxX-minX,h=maxY-minY;if(w<.01||h<.01)throw Error('Degenerate garment UV chart.');
  charts.push({a,b,minX,minY,w,h,x:width+pad,y:pad});width+=w+pad*2;height=Math.max(height,h+pad*2);
 }
 const scale=Math.max(width,height),uvs=new Float32Array(p.length);for(const c of charts)for(let i=c.a;i<c.b;i++){uvs[i*2]=(c.x+p[i*2]-c.minX)/scale;uvs[i*2+1]=(c.y+p[i*2+1]-c.minY)/scale;}
 const faceIndices=Uint32Array.from(r.triangleIndices),faceGroups=new Uint16Array(r.triangles);
 for(let f=0;f<r.triangles;f++){const g=groupOf[faceIndices[f*3]];if(groupOf[faceIndices[f*3+1]]!==g||groupOf[faceIndices[f*3+2]]!==g)throw Error('Garment triangle crosses unjoined pattern panels.');faceGroups[f]=g;}
 const positions=translatePositions(r.positions,offset);
 return {name,positions,faceOffsets:Uint32Array.from({length:r.triangles+1},(_,i)=>i*3),faceIndices,uvIndices:faceIndices.slice(),uvs,completeUV:true,partialUV:false,faceGroups,groups:r.pieceRegions.map(x=>x.id),charts};
}
export function garmentExports(mesh){
 return {obj:ownOBJ(mesh,mesh.positions),glb:buildPosedGLB(mesh,mesh.positions).bytes,nom:ownNOM(mesh,mesh.positions)};
}
