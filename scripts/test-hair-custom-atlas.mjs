import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import * as T from '../Studio/vendor/three.module.js';
import {buildStarterStyle,STARTER_STYLES} from '../HairLab/starter-styles.js';
import {generateStrands} from '../HairLab/strands.js';
import {validateGuide} from '../HairLab/cards.js';
import {defaultAppearance,renderAtlas,ATLAS_WIDTH as W,ATLAS_HEIGHT as H} from '../HairLab/appearance.js';
import {bakeGroomAtlas} from '../HairLab/groom-atlas.js';
import {collectStyledCards,cardAtlasUVs,buildStyledCardGLB,buildStyledCardNOM} from '../HairLab/card-materials.js';
import {encodeHairPNG} from '../HairLab/png.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.10;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}}
const opts=STARTER_STYLES.find(x=>x.id==='sidepart').strandSettings,source=buildStarterStyle('sidepart',{scalpRay,scale:size.y/.345}),a=defaultAppearance();
const legacyStrands=generateStrands(source,opts),legacy=bakeGroomAtlas(source,legacyStrands,a,{detailMaps:true});
const hash=b=>createHash('sha256').update(b).digest('hex'),legacyHash=[legacy.pixels,...Object.values(legacy.maps)].map(hash);
// Recorded from the unchanged H40 source, independent of this generalized path.
assert.deepEqual(legacyHash,['6e0cff64321f53acd97e2a636e97f21b286dc54906332833c7d148f5d7295477','68544346b58771ebcf2f09ef8516a137668e0d9d997ecbce7a1df869fa36fd94','dbb2b3a52f3e2c58a607064ce2e145a81316fd3d475d58957446ba9ec77bdd07','8ea9a5dc5567873de18720cff1d39d170e598ae50d071928a0960b11196cd4ca']);
console.log('Legacy colour/depth/normal/AO exact H40 SHA256');
// Two adjacent rectangles, many cards share each; a third occupied legacy
// band remains separate. Sampled paths are authentic 3D GNM-rooted strands.
const rectA=[30,20,530,260],rectB=[30,260,530,490],band=[768,0,1024,512],guides=source.map(g=>validateGuide({...g,tile:3})),N=Math.floor(guides.length/3),regions={};
for(let i=0;i<guides.length;i++)if(i<2*N)regions[guides[i].id]=(i<N?rectA:rectB).slice();
const strands=generateStrands(guides,opts),before=JSON.stringify(guides),beforeUV=JSON.stringify(regions),r=bakeGroomAtlas(guides,strands,a,{regions,detailMaps:true});
assert.equal(JSON.stringify(guides),before);assert.equal(JSON.stringify(regions),beforeUV);assert(r.stats.custom);assert.equal(r.stats.tiles.length,3);assert(r.stats.tiles.every(x=>x.paths>0&&x.cutoutPixels>500));assert.deepEqual(r.pixels,renderAtlas(r.appearance));
assert.deepEqual(bakeGroomAtlas(guides.slice().reverse(),strands.slice().reverse(),a,{regions,detailMaps:true}).pixels,r.pixels);
function inside(x,y,q){return x>=q[0]&&x<q[2]&&y>=q[1]&&y<q[3]}
const rects=[rectA,rectB,band],counts=[0,0,0];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const i=(y*W+x)*4,alpha=r.pixels[i+3],q=rects.findIndex(v=>inside(x,y,v));if(q<0)assert.equal(alpha,0);else if(alpha>127)counts[q]++;
 for(const v of Object.values(r.maps))assert.equal(v[i+3],alpha);
}
assert(counts.every(x=>x>500),counts);
// Adjacent rectangles must not influence one another's derivative/overlap
// kernels. Alter real strands in B, but A and the legacy band remain exact.
const bIds=new Set(guides.slice(N,2*N).map(g=>g.id)),modified=strands.map(s=>bIds.has(s.guideId)?{...s,colorFactor:1-s.colorFactor,points:s.points.map(([x,y,z])=>[x,y,z+.002])}:s);
const rr=bakeGroomAtlas(guides,modified,a,{detailMaps:true,regions});
const left=[r.pixels,...Object.values(r.maps)],right=[rr.pixels,...Object.values(rr.maps)];let changed=0;
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(inside(x,y,rectA)||inside(x,y,band))for(let k=0;k<4;k++)for(let m=0;m<left.length;m++)assert.equal(left[m][i+k],right[m][i+k]);else if(inside(x,y,rectB)&&left[1][i]!==right[1][i])changed++;}
assert(changed>100,'actual changed fibres must alter their own rectangle relief');

const incompatible={...regions,[guides[N].id]:[40,120,500,400]};
assert.throws(()=>bakeGroomAtlas(guides,strands,a,{regions:incompatible}),/Overlapping/);
assert.throws(()=>bakeGroomAtlas(guides,strands,a,{regions:{...regions,[guides[0].id]:[800,30,900,200]}}),/Overlapping/);
const mesh=collectStyledCards(guides,[],{atlas:true,regions}),standard=collectStyledCards(guides,[],{atlas:true});
assert.deepEqual(mesh.positions,standard.positions);assert.deepEqual(mesh.faceIndices,standard.faceIndices);assert.notDeepEqual(mesh.uvs,standard.uvs);
assert.deepEqual(cardAtlasUVs([0,1,1,0],guides[0],regions),Float32Array.from([30.5/W,1-20.5/H,529.5/W,1-259.5/H]));
const atlas=await encodeHairPNG(r.pixels),glb=buildStyledCardGLB(mesh,atlas,r.appearance,{}).bytes,nom=await buildStyledCardNOM(guides,[],regions,r.appearance,{},r.pixels,encodeHairPNG);
const d=new DataView(glb.buffer),jl=d.getUint32(12,true),gj=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+jl))),gb=28+jl,im=gj.bufferViews[gj.images[0].bufferView];assert.deepEqual(glb.subarray(gb+im.byteOffset,gb+im.byteOffset+im.byteLength),atlas);
const nd=new DataView(nom.buffer),ja=Number(nd.getBigUint64(24,true)),njl=Number(nd.getBigUint64(32,true)),nb=Number(nd.getBigUint64(40,true)),nj=JSON.parse(new TextDecoder().decode(nom.subarray(ja,ja+njl))),ni=nj.images[nj.materials[0].textures.color.index];assert.deepEqual(nom.subarray(nb+ni.offset,nb+ni.offset+ni.length),atlas);
const nativeUV=nj.meshes[0].uvs;assert.deepEqual(new Float32Array(nom.slice(nb+nativeUV.offset,nb+nativeUV.offset+nativeUV.length).buffer),mesh.uvs.map((x,i)=>i%2?1-x:x));
console.log('PASS H45 real GNM custom/shared regions and adjacent bounds, occupied band conflict, exact alpha/matching maps, unchanged guide and native geometry/UV/PNG, per-region covered counts',counts);
