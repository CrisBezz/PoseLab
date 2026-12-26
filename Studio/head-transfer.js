// Compact local Head Studio -> Body Studio interchange. No photo/model weights;
// genuine GNM v4 topology and three exact geometric arrays, bounded validation.
import {BRIDGE_DATA} from './head-map.js?v=P13.1';
export const HEAD_V=17821,HEAD_Q=17662,HEAD_PACK_MAX=4*1024*1024;
const TEMPLATE_SHA='47abbb7e46f52c241ae1cb7a798ca59d73a281540e05c651d0f7468f5c52f3cf';
function encode(a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let chunks=[];for(let i=0;i<b.length;i+=16384)chunks.push(String.fromCharCode(...b.subarray(i,i+16384)));return btoa(chunks.join(''))}
function decode(text,T,n){if(typeof text!=='string'||text.length!==4*Math.ceil(n*T.BYTES_PER_ELEMENT/3))throw Error('Invalid fitted head array length.');const raw=atob(text);if(raw.length!==n*T.BYTES_PER_ELEMENT)throw Error('Invalid fitted head bytes.');const b=new Uint8Array(raw.length);for(let i=0;i<b.length;i++)b[i]=raw.charCodeAt(i);return new T(b.buffer)}
const hex=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');
export const headMap=decode(BRIDGE_DATA.map,Uint16Array,HEAD_V),seamFade=decode(BRIDGE_DATA.fade,Uint8Array,HEAD_V),headSeam=decode(BRIDGE_DATA.seam,Uint16Array,110);
export function makeHeadPack(template,neutral,matched,quads,uvs){
 return {format:'PoseLab fitted head mesh',version:1,rig:'GNM Head v4',template:encode(Float32Array.from(template)),neutral:encode(Float32Array.from(neutral)),matched:encode(Float32Array.from(matched)),quads:encode(Int32Array.from(quads)),uvs:encode(Float32Array.from(uvs))};
}
export async function parseHeadPack(raw){
 if(typeof raw!=='string'||raw.length>HEAD_PACK_MAX)throw Error('Fitted head file exceeds 4 MiB.');
 const p=JSON.parse(raw);
 if(p?.format!=='PoseLab fitted head mesh'||p.version!==1||p.rig!=='GNM Head v4')throw Error('Choose a .poseheadmesh file from Head Studio → Export head for Body.');
 const template=decode(p.template,Float32Array,HEAD_V*3),neutral=decode(p.neutral,Float32Array,HEAD_V*3),matched=decode(p.matched,Float32Array,HEAD_V*3),quads=decode(p.quads,Int32Array,HEAD_Q*4),uvs=decode(p.uvs,Float32Array,HEAD_Q*8);
 const checks=await Promise.all([hex(template),hex(quads),hex(uvs)]);if(checks[0]!==TEMPLATE_SHA||checks[1]!==BRIDGE_DATA.quadSHA||checks[2]!==BRIDGE_DATA.uvSHA)throw Error('Unrecognized GNM Head template/topology/UVs. No attachment loaded.');
 for(const v of [neutral,matched])if(!v.every((x,i)=>Number.isFinite(x)&&Math.abs(x-template[i])<.35))throw Error('Invalid fitted head coordinates.');
 return {raw,template,neutral,matched,quads,uvs};
}
export function transferHeadMesh(p){
 return {name:'Fitted GNM Head',positions:p.neutral,faceIndices:p.quads,faceOffsets:Uint32Array.from({length:HEAD_Q+1},(_,i)=>i*4),uvIndices:Int32Array.from({length:HEAD_Q*4},(_,i)=>i),uvs:p.uvs,faceGroups:new Uint16Array(HEAD_Q),groups:['GNM Head'],completeUV:true,partialUV:false};
}

// Explicit local, same-origin handoff; never stores source photos or weights.
const HANDOFF_DB='poselab-head-handoff-v1';
async function openHandoff(){return new Promise((resolve,reject)=>{const r=indexedDB.open(HANDOFF_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('head');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Head handoff storage is busy.'))})}
export async function writeHeadHandoff(raw){await parseHeadPack(raw);const db=await openHandoff();try{await new Promise((resolve,reject)=>{const tx=db.transaction('head','readwrite');tx.objectStore('head').put({raw,savedAt:Date.now()},'latest');tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
export async function readHeadHandoff(){const db=await openHandoff();try{const entry=await new Promise((resolve,reject)=>{const tx=db.transaction('head','readonly'),r=tx.objectStore('head').get('latest');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});if(!entry)throw Error('No local Head Studio result yet. Fit a head and choose Send fitted head to Body.');return await parseHeadPack(entry.raw)}finally{db.close()}}
export async function clearHeadHandoff(){const db=await openHandoff();try{await new Promise((resolve,reject)=>{const tx=db.transaction('head','readwrite');tx.objectStore('head').delete('latest');tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
