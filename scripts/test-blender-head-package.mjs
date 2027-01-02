import fs from 'node:fs';import zlib from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {readHeadModel,headMesh,evaluateHead} from '../HeadStudio/head-model.js';import {blenderHeadNOM} from '../HeadStudio/head-export.js';
import {parseGeometry,meshFor} from '../SkinStudio/skin-core.js';import {ownNOM} from '../Studio/own-export.js';import {buildStarterStyle,STARTER_STYLES} from '../HairLab/starter-styles.js';import {buildBlenderFibreMesh,encodeBlenderCurveData} from '../HairLab/blender-fibres.js';import {buildBlenderPackage} from '../Studio/blender-package.js';import {defaultAppearance} from '../HairLab/appearance.js';
const dir=process.env.POSEL_BLENDER_FIXTURES||'/tmp/bl-fixtures',assets=process.env.GNM_HEAD_ASSETS||'/tmp/headAssets';
const model=await readHeadModel(new Uint8Array(fs.readFileSync(assets+'/gnm_head.npz')),JSON.parse(fs.readFileSync(assets+'/metadata.json')));
const id=new Float32Array(model.ni),ex=new Float32Array(model.ne);id[0]=.4;ex[0]=.35;
const pack=async(name,roles)=>fs.writeFileSync(dir+'/'+name,Buffer.from(await (await buildBlenderPackage(roles)).arrayBuffer()));
await pack('head-package.zip',{character:blenderHeadNOM(model,headMesh(model),id,ex,.8),headSkin:new Uint8Array(fs.readFileSync(dir+'/head-light.zip'))});
for(const [name,v] of [['base',model.base],['fit',evaluateHead(model,id,null,.8)],['expression',evaluateHead(model,id,ex,.8,1)]])fs.writeFileSync(dir+'/head.'+name,Buffer.from(v.buffer));
const g=parseGeometry(new Uint8Array(zlib.gunzipSync(fs.readFileSync('SkinStudio/assets/head.bin.gz'))),'head'),tri=new Uint32Array(g.quads.length/4*6);for(let i=0,j=0;i<g.quads.length;i+=4,j+=6)tri.set([g.quads[i],g.quads[i+1],g.quads[i+2],g.quads[i],g.quads[i+2],g.quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(g.positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(mesh,false)[0];if(!hit)return null;const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}}
const starter=STARTER_STYLES.find(s=>s.id==='coils'),groom=buildStarterStyle(starter.id,{scalpRay,scale:size.y/.345});const hair=buildBlenderFibreMesh(groom,starter.strandSettings,{quality:'draft',segments:8,diameter:.24,coverage:.7,headGeometry:geo,appearance:defaultAppearance(),strandCap:128});
await pack('bound-package.zip',{character:ownNOM(meshFor(g,g.positions),g.positions),headSkin:new Uint8Array(fs.readFileSync(dir+'/head-light.zip')),curves:encodeBlenderCurveData(hair)});
console.log('Official Head model and 128 real anchored GNM scalp curves package ready');
