import {ADDITIONAL_PHYSIQUES} from './starter-physiques.js';
export const PHYSIQUE_SHA='2cce0e0f317946a7b8aaa1894214dc194759cddac3dad1d97f5657157a2f93ab';
export const MODEL_SHA='34e16a846e3aa5ed3ea1dce156a1cedd27ea0ef09a991142304697ccffea2691';
export const decode=(s,T)=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new T(a.buffer)};
export async function verifiedModel(){
 const parts=await Promise.all(Array.from({length:9},async(_,i)=>{const response=await fetch('./assets/model-'+String(i).padStart(2,'0')+'.bin');if(!response.ok)throw Error('GNM model part '+i+' unavailable');return response.arrayBuffer()}));
 const bytes=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==MODEL_SHA)throw Error('Model checksum mismatch. Refusing unverified model.');
 const text=new TextDecoder().decode(bytes),start=text.indexOf('window.GNM_BODY_DATA = ');if(start<0)throw Error('Unexpected GNM data');
 const raw=JSON.parse(text.slice(start+23).trim().replace(/;$/,''));
 if(raw.version!=='4.0'||raw.numVertices!==37105||raw.numControlJoints!==64||raw.numDeformationJoints!==88)throw Error('Unexpected GNM version');
 return raw;
}
export async function loadTopology(){let r=await fetch('./assets/topology.json.gz');if(!r.ok)throw Error('Canonical topology unavailable');let t=JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());let quads=decode(t.quads,Uint16Array),uvs=decode(t.uvs,Float32Array),uvFaces=decode(t.uvFaces,Uint32Array);if(quads.length!==148000||uvFaces.length!==quads.length||uvs.length%2||quads.some(x=>x>=37105)||uvFaces.some(x=>x>=uvs.length/2))throw Error('Invalid canonical topology');return {quads,uvs,uvFaces}}

export function extendModel(raw,extra){
 if(raw.numIdentityInteractive!==42||raw.numExpressionInteractive!==16||extra.format!=='PoseLab-GNM-P4'||extra.baseModelSha!==MODEL_SHA||
  extra.identityLabels?.length!==54||extra.expressionLabels?.length!==27||extra.identityBasis?.counts?.length!==54||extra.expressionBasis?.counts?.length!==27||
  extra.presets?.some(p=>p.identity.length!==96||p.identity.some(v=>!Number.isFinite(v)||Math.abs(v)>3)))throw Error('Incompatible GNM physique expansion.');
 return {...raw,numIdentityInteractive:96,numExpressionInteractive:43,expressionLabels:[...raw.expressionLabels,...extra.expressionLabels],physique:{...extra,presets:[...extra.presets,...ADDITIONAL_PHYSIQUES]}};
}
export async function verifiedPhysique(){
 const r=await fetch('./assets/physique-v1.json.gz');if(!r.ok)throw Error('GNM physique expansion unavailable.');
 const bytes=await r.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==PHYSIQUE_SHA)throw Error('Physique expansion checksum mismatch.');
 return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
