import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {MAX_GUIDES,validateProject,makeGuide,collectCards} from '../Studio/hair-cards.js';
import {generateStrands,generateRenderStrands,MAX_RENDER_STRANDS} from '../HairLab/strands.js';
import {buildFibreGeometry,anchorRenderRoots,validateRenderSettings,DEFAULT_RENDER_SETTINGS,makeFibreRender,updateFibreRender} from '../HairLab/fibre-render.js';
import {defaultAppearance,renderAtlas} from '../Studio/hair-appearance.js';
import {prepareHairGeometry,applyHairGeometry} from '../Studio/hair-attachment.js';
import {texturedHairNOM,hairCutoutPixels} from '../Studio/hair-nom.js';
import {encodeHairPNG} from '../Studio/hair-png.js';
import {exportGuidesPLY,parseGuidesPLY} from '../HairLab/special-groom.js';
import {createScalpBrush,createScalpMasks,applyScalpMasks} from '../HairLab/scalp-masks.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();geo.computeVertexNormals();
const b=geo.boundingBox,center=b.getCenter(new T.Vector3());center.y=b.max.y-(b.max.y-b.min.y)*.28;
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),guides=[];
assert.equal(MAX_GUIDES,720);
for(let i=0;i<MAX_GUIDES;i++){
 const a=i*2.399963,u=.05+1.1*(i%37)/36,d=new T.Vector3(Math.sin(u)*Math.cos(a),Math.cos(u),Math.sin(u)*Math.sin(a));
 ray.set(center.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];assert(hit);
 const n=hit.face.normal.clone();if(n.dot(d)<0)n.negate();const p=hit.point.clone().addScaledVector(n,.003),t=new T.Vector3(.013,-.045,.025);
 guides.push(makeGuide(i+1,'Crown',[p.toArray(),p.clone().addScaledVector(n,.015).addScaledVector(t,.5).toArray(),p.clone().addScaledVector(n,.021).add(t).toArray()],n.toArray(),{width:.035,taper:.4,twist:0,segments:40,arch:.16}))
}
const committed=JSON.stringify(guides),cards=collectCards(guides,[],{atlas:true});
const opts={density:32,samples:32,curl:.45,flyaways:.1};
const lighter=generateStrands(guides,opts),draft=generateRenderStrands(guides,opts,'draft',0);assert.deepEqual(lighter,draft);
const start=performance.now(),dense=generateRenderStrands(guides,opts,'fine',.7);
assert.equal(dense.length,MAX_RENDER_STRANDS);
assert.equal(new Set(dense.map(s=>s.guideId)).size,MAX_GUIDES);assert.equal(new Set(lighter.map(s=>s.guideId)).size,MAX_GUIDES);
const oldTip=dense.map(s=>s.points.at(-1).slice());const n=anchorRenderRoots(dense,guides,geo);assert(n>dense.length*.90);
assert(dense.every((s,i)=>s.points.at(-1).every((x,j)=>x===oldTip[i][j])));
const tree=new TriangleNearest(v,tri);for(let i=0;i<dense.length;i+=137){const h=tree.query(...dense[i].points[0]);assert(h.distance<.012)}
const data=buildFibreGeometry(dense);assert.equal(data.count,16384);assert.equal(data.triangles,16384*32*2);assert(data.bytes<40*1048576);
assert.equal(data.geo.attributes.position.count,16384*33*2);assert(data.geo.attributes.position.array.every(Number.isFinite));
assert(data.geo.index.array.every(i=>i<data.geo.attributes.position.count));
assert(data.geo.attributes.fiber.normalized&&data.geo.attributes.strandTangent.normalized);
assert.equal(JSON.stringify(guides),committed);assert.deepEqual(collectCards(guides,[],{atlas:true}).positions,cards.positions);
assert.deepEqual(validateRenderSettings({}),DEFAULT_RENDER_SETTINGS);
assert.throws(()=>validateRenderSettings({diameter:10}));assert.throws(()=>validateRenderSettings({quality:'max'}));
const fixture=makeFibreRender(guides.slice(0,3),{density:16},defaultAppearance(),{angle:0,elevation:52,key:100,fill:100,rim:100},{...DEFAULT_RENDER_SETTINGS,quality:'draft'},762,geo);
assert(fixture.castShadow&&fixture.receiveShadow&&fixture.customDepthMaterial);
const old=fixture.geometry;updateFibreRender(fixture,defaultAppearance(),{angle:90,elevation:52,key:100,fill:100,rim:100},{...DEFAULT_RENDER_SETTINGS,diameter:.5,shadow:false},762,true);assert(!fixture.castShadow&&!fixture.receiveShadow&&fixture.geometry===old&&fixture.material.uniforms.fiberDiameter.value===.0005);
const project={format:'PoseLab HairLab',version:2,guides,hidden:[],head:null,appearance:defaultAppearance(),strandSettings:{...opts},groomView:'cards'};
const valid=validateProject(project);
assert.equal(valid.guides.length,720);
assert.throws(()=>validateProject({...project,guides:[...guides,{...guides[0],id:721}]}));
const brush=createScalpBrush(v,q),masks=createScalpMasks(brush.vertexCount);
for(const direction of [[0,1,0],[1,.4,0],[-1,.4,0],[0,.4,-1]]){
 const d=new T.Vector3(...direction).normalize();ray.set(center.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];assert(hit);
 brush.paint(masks,'density',{point:hit.point.toArray(),faceIndex:hit.faceIndex,radius:.08,target:1,strength:1});
}
const grown=applyScalpMasks(guides.slice(0,240),masks,brush,{nextId:1000,applyLength:false});
assert(grown.guides.length>240&&grown.guides.length<=MAX_GUIDES);
assert.deepEqual(grown.guides.slice(0,240),guides.slice(0,240));
const exported=exportGuidesPLY(guides,{unit:'m'}),imported=parseGuidesPLY(exported,{firstId:1,group:'Crown',projectRoot:p=>brush.surface(p,{offset:.002})});assert.equal(imported.length,MAX_GUIDES);
const source=prepareHairGeometry(valid,{positions:v,quads:q});
assert.equal(source.anchors.length,MAX_GUIDES);assert.equal(source.mesh.faceGroups.length,MAX_GUIDES*80);
const target=Float32Array.from(v,(x,i)=>x+(i%3===0?.025:0));
const posed=applyHairGeometry(source,v,target);
const original=source.mesh.positions;
for(let i=0;i<posed.length;i++)assert(Math.abs(posed[i]-original[i]-(i%3===0?.025:0))<2e-6);
const a=defaultAppearance(),pixels=renderAtlas(a),png=await encodeHairPNG(pixels),opacityPNG=await encodeHairPNG(hairCutoutPixels(pixels,a.cutoff));
const bytes=texturedHairNOM(source.mesh,posed,png,a,{opacityPNG,basePositions:original}),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(dv.getBigUint64(24,true)),jl=Number(dv.getBigUint64(32,true)),ba=Number(dv.getBigUint64(40,true)),meta=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))),native=meta.meshes[0];
assert.equal(native.count_face,57600);assert.equal(native.count_vertex,88560);assert.equal(native.layers[0].name,'HAIR POSE');
for(let i=0;i<posed.length;i++){const p=dv.getFloat32(ba+native.vertices.offset+i*4,true),delta=dv.getFloat32(ba+native.layers[0].offsets.offset+i*4,true);assert(Math.abs(p-delta-original[i])<2e-6);}
if(process.env.POSEL_HAIR_DENSE_FIXTURE)fs.writeFileSync(process.env.POSEL_HAIR_DENSE_FIXTURE,JSON.stringify(project));
console.log('PASS H19',grown.guides.length,'painted guide population from 240;',MAX_GUIDES,'roots/PLY/validated guides;',native.count_vertex,'vertices',native.count_face,'quad faces, native posed layer exact',bytes.length,'bytes');
console.log('PASS H8 unchanged original groom, dense rooted field, packed tapered strip indices, shadow depth material and independent render controls:',data.count,'fibres',n,'anchored,',data.triangles,'triangles,',(data.bytes/1048576).toFixed(2),'MiB,',Math.round(performance.now()-start),'ms cloud including numeric proof');
