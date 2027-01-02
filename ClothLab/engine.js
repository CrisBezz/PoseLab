// Local, import-free upstream WASM. Split only for delivery; verify all exact bytes.
import {loadEngine} from './vendor/muslin-loader.js';
export const MUSLIN_VERSION='2.7.0';
export const MUSLIN_SHA='5f8e8b290bcf031d72e0e69b1f302c8f47b1b29fdc9d9fc89cc01af5d75247ea';
export const GNM_SHA='0756f20d367eb171a183e0d333c9464c5425da750d95025b6fd2bae3c09149ca';
export const MUSLIN_PARTS=Object.freeze(Array.from({length:5},(_,i)=>'vendor/muslin_web.wasm.'+String(i).padStart(2,'0')+'.bin'));
export const GNM_PARTS=Object.freeze(Array.from({length:2},(_,i)=>'assets/gnm-cloth-collider.bin.gz.'+String(i).padStart(2,'0')+'.bin'));
export async function joinVerified(parts,size,sha){
 const chunks=await Promise.all(parts.map(async path=>{const r=await fetch(new URL(path,import.meta.url));if(!r.ok)throw Error('Local asset unavailable: '+path);return new Uint8Array(await r.arrayBuffer());}));
 if(chunks.reduce((s,x)=>s+x.length,0)!==size)throw Error('Local asset size mismatch.');
 const bytes=new Uint8Array(size);let o=0;for(const c of chunks){bytes.set(c,o);o+=c.length}
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==sha)throw Error('Local asset checksum mismatch. Reload the current build.');
 return bytes;
}
export async function createEngine(){
 const bytes=await joinVerified(MUSLIN_PARTS,2959727,MUSLIN_SHA);
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/wasm'}));
 try{const e=await loadEngine(url);if(e.version!==MUSLIN_VERSION||e.wasmBytes!==bytes.length)throw Error('Unexpected cloth engine version.');return e;}
 finally{URL.revokeObjectURL(url);}
}
export async function neutralGeometry(){
 const zipped=await joinVerified(GNM_PARTS,775441,GNM_SHA);
 const bin=await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 return decodeNeutral(bin);
}
export function decodeNeutral(bin){
 const h=new DataView(bin);
 if(bin.byteLength!==16+37105*12+72464*6||h.getUint32(0,false)!==0x434c474d||h.getUint32(4,true)!==1||h.getUint32(8,true)!==37105||h.getUint32(12,true)!==72464)throw Error('Invalid verified GNM collider.');
 const positions=new Float32Array(37105*3),indices=new Uint16Array(72464*3);
 for(let i=0;i<positions.length;i++)positions[i]=h.getFloat32(16+i*4,true);
 for(let i=0;i<indices.length;i++)indices[i]=h.getUint16(16+positions.byteLength+i*2,true);
 if(positions.some(x=>!Number.isFinite(x))||indices.some(i=>i>=37105))throw Error('Invalid GNM geometry.');
 return {positions,indices};
}

export const POSED_SIZE=2964216,POSED_SHA="f67accdd91678b91740a95f3d1cd8ef1ef2316db390b99ddc386a40c0a0d24bf";
export const POSED_PARTS=Object.freeze(['vendor/pose-warm-start/muslin_pose.wasm.00.bin', 'vendor/pose-warm-start/muslin_pose.wasm.01.bin', 'vendor/pose-warm-start/muslin_pose.wasm.02.bin', 'vendor/pose-warm-start/muslin_pose.wasm.03.bin', 'vendor/pose-warm-start/muslin_pose.wasm.04.bin']);
export async function createPosedEngine(){
 const bytes=await joinVerified(POSED_PARTS,POSED_SIZE,POSED_SHA);
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/wasm'}));
 try{const e=await loadEngine(url);if(e.version!==MUSLIN_VERSION||e.wasmBytes!==bytes.length)throw Error('Unexpected pose-aware cloth engine version.');return e;}
 finally{URL.revokeObjectURL(url);}
}
