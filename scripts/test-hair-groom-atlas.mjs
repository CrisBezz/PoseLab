import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync,inflateSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,defaultStyle,collectCards,validateProject} from '../HairLab/cards.js';
import {generateStrands} from '../HairLab/strands.js';
import {STARTER_STYLES,buildStarterStyle} from '../HairLab/starter-styles.js';
import {defaultAppearance,renderAtlas,decodeAtlas,tileFor,ATLAS_WIDTH as W,ATLAS_HEIGHT as H} from '../HairLab/appearance.js';
import {bakeGroomAtlas} from '../HairLab/groom-atlas.js';
import {encodeHairPNG} from '../HairLab/png.js';
import {buildTexturedHairGLB} from '../HairLab/textured-glb.js';
import {texturedHairNOM,hairCutoutPixels} from '../Studio/hair-nom.js';

// Genuine H9 scalp-rooted hairstyle on authentic GNM source.
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){
 const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}
}
const opts=STARTER_STYLES.find(x=>x.id==='sidepart').strandSettings,guides=buildStarterStyle('sidepart',{scalpRay,scale:size.y/.345}),
 strands=generateStrands(guides,opts),source=JSON.stringify(guides),sourceStrands=JSON.stringify(strands),a=defaultAppearance(),mesh=collectCards(guides,[],{atlas:true});
const t=performance.now(),result=bakeGroomAtlas(guides,strands,a),ms=performance.now()-t;
assert.equal(JSON.stringify(guides),source);assert.equal(JSON.stringify(strands),sourceStrands);assert.equal(a.imported,null);
assert.deepEqual(collectCards(guides,[],{atlas:true}),mesh);
assert(result.stats.tiles.every(x=>x.sourcePaths===0?x.cutoutPixels===0:x.selectedPaths===128&&x.paths>0&&x.cutoutPixels>5000&&x.cutoutPixels<256*512));
const counts=result.stats.tiles.map(x=>x.cutoutPixels);
assert(result.stats.projectedPaths<=512&&result.stats.projectedPaths>0);
const rgba=result.pixels;assert.equal(rgba.length,W*H*4);
assert.deepEqual(renderAtlas(result.appearance),rgba);assert.deepEqual(decodeAtlas(result.appearance.imported),rgba);
assert.notDeepEqual(renderAtlas(a),rgba);
assert.deepEqual(bakeGroomAtlas(guides.slice().reverse(),strands.slice().reverse(),a).pixels,rgba);
for(let y=0;y<H;y++)for(let t=0;t<4;t++)for(const x of [t*256,t*256+1,t*256+254,t*256+255])assert.equal(rgba[(y*W+x)*4+3],0,'tile gutter');
const p=validateProject(JSON.parse(JSON.stringify({format:'PoseLab HairLab',version:2,head:null,guides,hidden:[],appearance:result.appearance})));
assert.deepEqual(renderAtlas(p.appearance),rgba);

// Actual H6 parameter changes (not unrelated noise): length / curl / clump
// alter coverage; recolouring the same fibres changes RGB only.
const short=generateStrands(guides,{...opts,lengthVariation:.6,curl:.0,clump:.9});
const shortAtlas=bakeGroomAtlas(guides,short,a,{maxPathsPerTile:64});
const curled=generateStrands(guides,{...opts,lengthVariation:.12,curl:1,clump:0});
const curlAtlas=bakeGroomAtlas(guides,curled,a,{maxPathsPerTile:64});
assert(shortAtlas.pixels.some((x,i)=>i%4===3&&x!==curlAtlas.pixels[i]));
const recolour=bakeGroomAtlas(guides,strands,{...a,base:'#74321d',highlight:'#df9050'}).pixels;
assert(recolour.some((x,i)=>i%4!==3&&x!==rgba[i]));
for(let i=3;i<rgba.length;i+=4)assert.equal(recolour[i],rgba[i]);
const dense=bakeGroomAtlas(guides,strands,a,{width:3,maxPathsPerTile:64});
const thin=bakeGroomAtlas(guides,strands,a,{width:1,maxPathsPerTile:64});assert(dense.stats.cutoutPixels>thin.stats.cutoutPixels);

// Controlled fibre exactly offset to right swaps opacity centroid in actual
// card texture space. Root-first mapping, geometric clipping and unused tiles.
const g=makeGuide(1,'Crown',[[0,1.70,0],[0,1.75,.05],[0,1.8,.1]],[0,1,0],{...defaultStyle(),width:.04,taper:1,tile:2});
const simple=Array.from({length:16},(_,i)=>({guideId:1,index:i,colorFactor:.5,points:[[.01+i*.0004,1.70,0],[.01+i*.0004,1.75,.05],[.01+i*.0004,1.8,.1]],lengthFactor:1}));
const first=bakeGroomAtlas([g],simple,a),later=bakeGroomAtlas([g],simple.map(s=>({...s,points:s.points.map(([x,y,z])=>[-x,y,z])})),a);
function meanX(r){let sx=0,n=0;for(let y=0;y<H;y++)for(let x=512;x<768;x++){const v=r.pixels[(y*W+x)*4+3];sx+=(x-512)*v;n+=v}return sx/n}
assert(Math.abs(meanX(first)-meanX(later))>100);assert(first.stats.tiles.filter(x=>x.tile!==2).every(x=>x.opaquePixels===0&&x.paths===0));
const shortened=bakeGroomAtlas([g],simple.map(s=>({...s,lengthFactor:.5,points:s.points.map(([x,y,z])=>[x,1.7+(y-1.7)*.5,z*.5])})),a);
assert(shortened.stats.cutoutPixels<first.stats.cutoutPixels*.7);
for(let y=320;y<H;y++)for(let x=512;x<768;x++)assert.equal(shortened.pixels[(y*W+x)*4+3],0);
assert.throws(()=>bakeGroomAtlas([g],[],a));assert.throws(()=>bakeGroomAtlas([g],[{...simple[0],guideId:99}],a));assert.throws(()=>bakeGroomAtlas([g],simple,a,{width:Infinity}));

const png=await encodeHairPNG(rgba),mask=hairCutoutPixels(rgba,a.cutoff),opacityPNG=await encodeHairPNG(mask);
function glb(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true);return {j:JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n))),bin:bytes.subarray(28+n)}}
const tex=glb(buildTexturedHairGLB(mesh,mesh.positions,png,result.appearance).bytes),view=tex.j.bufferViews[tex.j.images[0].bufferView];
assert.deepEqual(tex.bin.subarray(view.byteOffset,view.byteOffset+view.byteLength),png);assert.equal(tex.j.materials[0].alphaCutoff,a.cutoff);
function nom(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),at=Number(d.getBigUint64(24,true)),n=Number(d.getBigUint64(32,true)),bin=Number(d.getBigUint64(40,true));return {j:JSON.parse(new TextDecoder().decode(bytes.subarray(at,at+n))),bin:bytes.subarray(bin)}}
const nativeBytes=texturedHairNOM(mesh,mesh.positions,png,result.appearance,{opacityPNG}),native=nom(nativeBytes),mat=native.j.materials[native.j.meshes[0].material];
for(const [slot,expected] of [['color',png],['opacity',opacityPNG]]){const im=native.j.images[mat.textures[slot].index];assert.deepEqual(native.bin.subarray(im.offset,im.offset+im.length),expected)}
assert.equal(native.j.meshes[0].count_vertex,mesh.positions.length/3);assert.equal(native.j.meshes[0].count_face,mesh.faceOffsets.length-1);
if(process.env.H12_ATLAS_FIXTURE){fs.writeFileSync(process.env.H12_ATLAS_FIXTURE,png);fs.writeFileSync(process.env.H12_ATLAS_FIXTURE+'.nom',nativeBytes);fs.writeFileSync(process.env.H12_ATLAS_FIXTURE+'.opacity.png',opacityPNG)}
console.log('PASS H12 actual GNM sidepart groom projected '+result.stats.projectedPaths+' / '+strands.length+' paths into 4 shared tile UVs; cutoff pixels',counts,'cloud bake',Math.round(ms)+'ms; exact RGBA project, NOM and GLB, genuine curl/clump/length, width and controlled geometric projection.');

// Detail maps share exact H12 RGBA coverage. They reflect measured projection
// height, preserve transparent gutters, and respond to different actual fibres.
const detail=bakeGroomAtlas([g],simple,a,{detailMaps:true});
const altered=bakeGroomAtlas([g],simple.map(s=>({...s,points:s.points.map(([x,y,z])=>[x,y+.004,z-.004])})),a,{detailMaps:true});
assert.deepEqual(detail.pixels,first.pixels);
const genuine=bakeGroomAtlas(guides,strands,a,{detailMaps:true});assert.deepEqual(genuine.pixels,rgba);
for(const name of ['depth','normal','occlusion']){
 const m=detail.maps[name];assert.equal(m.length,W*H*4);
 for(let i=3;i<m.length;i+=4)assert.equal(m[i],detail.pixels[i]);
 const vmap=genuine.maps[name],values=new Set();for(let i=0;i<vmap.length;i+=4)if(vmap[i+3]>127)values.add(vmap[i]);assert(values.size>2,name);
 const png=await encodeHairPNG(m);assert(png.length>1000);
}
let delta=0;for(let i=0;i<detail.pixels.length;i+=4)if(detail.pixels[i+3]>200&&altered.pixels[i+3]>200)delta+=Math.abs(detail.maps.depth[i]-altered.maps.depth[i]);
assert(delta>1000,'actual out-of-plane strand motion changes depth relief');
console.log('PASS matching depth/normal/overlap maps · exact shared colour alpha and actual displaced fibre response',delta);
