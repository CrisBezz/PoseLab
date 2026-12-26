import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {parseOwnOBJ} from '../Studio/own-mesh.js';import {ownOBJ} from '../Studio/own-export.js';import {bounds} from '../Studio/own-rig.js';
const m=parseOwnOBJ(gunzipSync(fs.readFileSync('Studio/assets/own-example.obj.gz')).toString(),'Headless MakeHuman HM08'),b=bounds(m.positions),cut=b.lo[1]+b.size[1]*.84;
const ids=[],uvs=[],map=new Map(),umap=new Map(),fi=[],ui=[],fo=[0],fg=[];
for(let f=0;f<m.faceOffsets.length-1;f++){const a=m.faceOffsets[f],z=m.faceOffsets[f+1];let okay=true;for(let i=a;i<z;i++)if(m.positions[m.faceIndices[i]*3+1]>cut)okay=false;if(!okay)continue;
 for(let i=a;i<z;i++){const v=m.faceIndices[i],u=m.uvIndices[i];if(!map.has(v)){map.set(v,ids.length/3);ids.push(...m.positions.subarray(v*3,v*3+3))}if(u>=0&&!umap.has(u)){umap.set(u,uvs.length/2);uvs.push(...m.uvs.subarray(u*2,u*2+2))}fi.push(map.get(v));ui.push(u>=0?umap.get(u):-1)}
 fo.push(fi.length);fg.push(m.faceGroups[f]);}
const positions=Float32Array.from(ids),headless={...m,positions,uvs:Float32Array.from(uvs),faceIndices:Uint32Array.from(fi),uvIndices:Int32Array.from(ui),faceOffsets:Uint32Array.from(fo),faceGroups:Uint16Array.from(fg)};
fs.writeFileSync(process.env.POSEL_HEADLESS_FIXTURE||'/tmp/p13-headless.obj',ownOBJ(headless,positions));console.log('Real headless MakeHuman fixture',positions.length/3,fo.length-1,'height ratio',bounds(positions).size[1]/b.size[1]);
