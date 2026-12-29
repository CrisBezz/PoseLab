// HairLab H4: compatible scalp correspondences, preserving rigid per-card shape.
// A verified source scalp triangle anchors each independent card; no new rig.
import * as T from './vendor/three.module.js';
import {headMap,HEAD_V,HEAD_Q,parseHeadPack} from './head-transfer.js?v=P13.1';
import {TriangleNearest} from './own-rig.js?v=P51.0';
import {GROUPS,validateProject} from './hair-cards.js?v=H19.0';
import {collectStyledCards,validateCardMaterials,validateCardUVRegions,prepareCardNativeLayers,packStyledCardNOM,cardMaterialFor,buildStyledCardGLB} from './hair-card-materials.js?v=H43.0';
import {defaultAppearance,renderAtlas,ATLAS_WIDTH,ATLAS_HEIGHT} from './hair-appearance.js?v=H4.0';
import {encodeHairPNG} from './hair-png.js?v=H4.0';
import {hairCutoutPixels} from './hair-nom.js?v=H4.0';
export const HAIR_PROJECT_MAX=12*1024*1024;
const vec=(a,i)=>new T.Vector3().fromArray(a,i*3);
export function canonicalHairHead(template,topology){
 if(template.length!==37105*3||topology.quads.length!==37000*4)throw Error('Unrecognized GNM reference.');
 const map=new Int32Array(37105).fill(-1);for(let i=0;i<HEAD_V;i++)map[headMap[i]]=i;
 const positions=headVertices(template),quads=[];
 for(let i=0;i<topology.quads.length;i+=4){const f=Array.from(topology.quads.subarray(i,i+4),x=>map[x]);if(f.every(x=>x>=0))quads.push(...f)}
 if(quads.length!==HEAD_Q*4)throw Error('Reference head topology has changed.');
 return {positions,quads:Uint32Array.from(quads)};
}
export function headVertices(body){const v=new Float32Array(HEAD_V*3);for(let i=0;i<HEAD_V;i++)v.set(body.subarray(headMap[i]*3,headMap[i]*3+3),i*3);return v}
function triFromQuads(q){const t=new Uint32Array(q.length/4*6);for(let i=0,j=0;i<q.length;i+=4,j+=6)t.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);return t}
function basis(positions,ids,bary){
 const a=vec(positions,ids[0]),b=vec(positions,ids[1]),c=vec(positions,ids[2]),x=b.clone().sub(a),z=x.clone().cross(c.clone().sub(a));
 if(x.lengthSq()<1e-15||z.lengthSq()<1e-22)throw Error('A scalp anchor triangle is degenerate. Return to a valid head shape.');
 x.normalize();z.normalize();const y=z.clone().cross(x).normalize(),origin=a.multiplyScalar(bary[0]).addScaledVector(b,bary[1]).addScaledVector(c,bary[2]);return {x,y,z,origin};
}
function radius(pos,indices){
 let x=0,y=0,z=0;for(const i of indices){x+=pos[i*3];y+=pos[i*3+1];z+=pos[i*3+2]}x/=indices.length;y/=indices.length;z/=indices.length;let sum=0;for(const i of indices){const k=i*3,dx=pos[k]-x,dy=pos[k+1]-y,dz=pos[k+2]-z;sum+=dx*dx+dy*dy+dz*dz}return Math.sqrt(sum/indices.length);
}
export function prepareHairGeometry(project,source){
 const mesh=collectStyledCards(project.guides,project.hidden,{atlas:true,regions:project.cardUVRegions??{}}),positions=source.positions,tri=triFromQuads(source.quads);
 if(positions.length!==HEAD_V*3||tri.length!==HEAD_Q*6||!positions.every(Number.isFinite)||tri.some(i=>i>=HEAD_V))throw Error('Invalid source scalp topology.');
 const ordered=GROUPS.flatMap(group=>project.guides.filter(g=>g.group===group&&!project.hidden.includes(group))),tree=new TriangleNearest(positions,tri),anchors=[],offsets=new Float32Array(mesh.positions.length);
 let at=0,maxDistance=0,yMax=-Infinity,yMin=Infinity;
 for(let i=1;i<positions.length;i+=3){yMax=Math.max(yMax,positions[i]);yMin=Math.min(yMin,positions[i])}
 const upper=[];for(let i=0;i<HEAD_V;i++)if(positions[i*3+1]>yMax-(yMax-yMin)*.49)upper.push(i);
 if(upper.length<100)throw Error('No reliable source scalp approximation.');
 for(const g of ordered){
  const hit=tree.query(...g.points[0]),ids=Array.from(hit.indices),bary=hit.bary;
  maxDistance=Math.max(maxDistance,hit.distance);
  if(hit.distance>.025)throw Error('Hair guide '+g.id+' is not rooted near its source head. Reposition its root in HairLab.');
  const f=basis(positions,ids,bary),count=(g.segments+1)*3;
  for(let i=at;i<at+count;i++){const v=vec(mesh.positions,i).sub(f.origin);offsets.set([v.dot(f.x),v.dot(f.y),v.dot(f.z)],i*3)}
  anchors.push({id:g.id,ids,bary,start:at,count});at+=count;
 }
 if(at*3!==mesh.positions.length)throw Error('Hair geometry and card anchor counts do not match.');
 return {mesh,anchors,offsets,upper,sourceRadius:radius(positions,upper),maxDistance};
}
export async function parseHairProject(raw,template,topology){
 if(typeof raw!=='string'||raw.length>HAIR_PROJECT_MAX)throw Error('Hair project exceeds 12 MiB.');
 const input=JSON.parse(raw);
 if(input.ownHead!==undefined||input.version===3)throw Error('Own reference heads have no verified GNM correspondence.');
 const project=validateProject(input);
 // Reject malformed local metadata before changing the scene. Original v1/v2
 // projects without this metadata retain the exact existing path.
 project.cardMaterials=validateCardMaterials(input.cardMaterials===undefined?{}:input.cardMaterials);
 project.cardUVRegions=validateCardUVRegions(input.cardUVRegions===undefined?{}:input.cardUVRegions,project.guides);
 if(!project.guides.some(g=>!project.hidden.includes(g.group)))throw Error('Show some hair cards in HairLab before attaching.');
 const pack=project.head?await parseHeadPack(project.head):null;
 const source=pack?{positions:pack.neutral,quads:pack.quads}:canonicalHairHead(template,topology);
 const a=project.appearance||defaultAppearance(),appearance={...a,preview:true},geometry=prepareHairGeometry(project,source),pixels=renderAtlas(appearance),[png,opacityPNG]=await Promise.all([encodeHairPNG(pixels),encodeHairPNG(hairCutoutPixels(pixels,appearance.cutoff))]);
 const nativeLayers=await prepareCardNativeLayers(geometry.mesh,appearance,project.cardMaterials,pixels,encodeHairPNG,{png,opacityPNG});
 return {raw,project,pack,appearance,...geometry,pixels,png,opacityPNG,nativeLayers};
}
export function hairSourceMatches(hair,targetPack){
 // Canonical head has proven GNM index correspondence to both body and fitted head.
 // A hairstyle authored on a specific fitted identity must use that same source.
 return !hair.pack||!!targetPack&&(hair.pack.raw===targetPack.raw||hair.pack.neutral.every((x,i)=>x===targetPack.neutral[i]));
}
export function applyHairGeometry(hair,targetBind,targetPosed,out=new Float32Array(hair.mesh.positions.length)){
 if(targetBind.length!==HEAD_V*3||targetPosed.length!==HEAD_V*3)throw Error('A compatible GNM scalp is required.');
 const scale=radius(targetBind,hair.upper)/hair.sourceRadius;
 if(!Number.isFinite(scale)||scale<.48||scale>2.1)throw Error('Head scale outside supported hairstyle range.');
 for(const a of hair.anchors){
  const f=basis(targetPosed,a.ids,a.bary),x=f.x.multiplyScalar(scale),y=f.y.multiplyScalar(scale),z=f.z.multiplyScalar(scale);
  for(let i=a.start;i<a.start+a.count;i++){const k=i*3,u=hair.offsets[k],v=hair.offsets[k+1],w=hair.offsets[k+2];out[k]=f.origin.x+x.x*u+y.x*v+z.x*w;out[k+1]=f.origin.y+x.y*u+y.y*v+z.y*w;out[k+2]=f.origin.z+x.z*u+y.z*v+z.z*w}
 }
 if(!out.every(Number.isFinite))throw Error('Nonfinite hair pose.');
 return out;
}
export function hairTexture(pixels){
 const stride=ATLAS_WIDTH*4,flipped=new Uint8Array(pixels.length);for(let y=0;y<ATLAS_HEIGHT;y++)flipped.set(pixels.subarray(y*stride,(y+1)*stride),(ATLAS_HEIGHT-1-y)*stride);
 const tex=new T.DataTexture(flipped,ATLAS_WIDTH,ATLAS_HEIGHT,T.RGBAFormat,T.UnsignedByteType);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.flipY=false;tex.needsUpdate=true;return tex;
}
export function hairTriangles(mesh){const t=new Uint32Array(mesh.faceGroups.length*6);for(let i=0,j=0;i<mesh.faceIndices.length;i+=4,j+=6)t.set([mesh.faceIndices[i],mesh.faceIndices[i+1],mesh.faceIndices[i+2],mesh.faceIndices[i],mesh.faceIndices[i+2],mesh.faceIndices[i+3]],j);return t}
export function hairEdges(mesh){const e=new Uint32Array(mesh.faceIndices.length*2);for(let i=0;i<mesh.faceIndices.length;i+=4)for(let j=0;j<4;j++){e[2*(i+j)]=mesh.faceIndices[i+j];e[2*(i+j)+1]=mesh.faceIndices[i+(j+1)%4]}return e}

// Render one geometry plus material groups, using the exact same linear tint,
// roughness and cutoff as HairLab and the corresponding native/GLB exports.
export function hairLocalMaterials(hair,texture){
 const names=hair.mesh.groups,overrides=hair.project.cardMaterials;
 const local=names.some(n=>overrides[n]);
 function mat(a){return new T.MeshStandardMaterial({map:texture,color:a.tint??0xffffff,alphaTest:a.cutoff,roughness:a.roughness,metalness:0,side:T.DoubleSide,transparent:false})}
 return local?names.map(n=>mat(cardMaterialFor(hair.appearance,overrides,n))):mat(hair.appearance);
}
export function setHairMaterialGroups(geometry,mesh){
 let start=0;
 while(start<mesh.faceGroups.length){const group=mesh.faceGroups[start];let end=start+1;while(end<mesh.faceGroups.length&&mesh.faceGroups[end]===group)end++;geometry.addGroup(start*6,(end-start)*6,group);start=end}
}
export function attachedHairNOM(hair,posed,{basePositions=null,baseNom=null}={}){
 return packStyledCardNOM(hair.nativeLayers,posed,{basePositions,baseNom});
}
export function attachedHairGLB(hair,posed){
 return buildStyledCardGLB(hair.mesh,hair.png,hair.appearance,hair.project.cardMaterials,posed);
}
