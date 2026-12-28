// Keep independent head/body topology; verified GNM head correspondences
// drive the actual GNM deformation rig, not a second pose solver.
import {headMap,seamFade,headSeam,HEAD_V,transferHeadMesh} from './head-transfer.js?v=P13.1';
import {skinOwn,OWN_K} from './own-rig.js?v=P6.1';
import {validateFaceDetail,attachedFaceDelta} from './attached-face.js?v=P60.0';
const headMask=new Uint8Array(37105);for(const i of headMap)headMask[i]=1;
export const defaultHeadSettings=()=>({scale:1,offset:[0,0,0],expression:1,custom:false});
export function validateHeadSettings(s){
 if(!s||typeof s.custom!=='boolean'||s.indexed!==undefined&&typeof s.indexed!=='boolean'||s.indexed&&!s.custom||!Number.isFinite(s.scale)||s.scale<.5||s.scale>1.8||!Array.isArray(s.offset)||s.offset.length!==3||s.offset.some(x=>!Number.isFinite(x)||Math.abs(x)>.18)||!Number.isFinite(s.expression)||s.expression<0||s.expression>1)throw Error('Invalid head placement settings.');
 const face=validateFaceDetail(s.face);if(s.splitFit!==undefined&&typeof s.splitFit!=='boolean'||s.splitFit&&s.custom&&!s.indexed)throw Error('Invalid separate HEAD FIT settings.');
 return {scale:s.scale,offset:[...s.offset],expression:s.expression,custom:s.custom,...(s.indexed?{indexed:true}:{}),...(face?{face}:{}),...(s.splitFit?{splitFit:true}:{})};
}
export function splitCanonical(top){
 const faces=[],uvIndices=[],used=new Uint8Array(37105),usedUV=new Uint8Array(top.uvs.length/2);let removed=0;
 for(let i=0;i<top.quads.length;i+=4){let all=true;for(let j=0;j<4;j++)if(!headMask[top.quads[i+j]])all=false;
  if(all){removed++;continue}for(let j=0;j<4;j++){const v=top.quads[i+j],u=top.uvFaces[i+j];used[v]=1;usedUV[u]=1;faces.push(v);uvIndices.push(u)}
 }
 if(removed!==17662)throw Error('Canonical GNM head correspondence no longer matches the topology.');
 const kept=[],vmap=new Int32Array(37105).fill(-1),umap=new Int32Array(usedUV.length).fill(-1),uvs=[];
 for(let i=0;i<used.length;i++)if(used[i]){vmap[i]=kept.length;kept.push(i)}
 for(let i=0;i<usedUV.length;i++)if(usedUV[i]){umap[i]=uvs.length/2;uvs.push(top.uvs[i*2],top.uvs[i*2+1])}
 const n=faces.length/4;
 return {kept:Uint16Array.from(kept),positions:new Float32Array(kept.length*3),name:'GNM Body (separate head)',faceIndices:Uint32Array.from(faces,v=>vmap[v]),uvIndices:Int32Array.from(uvIndices,u=>umap[u]),uvs:Float32Array.from(uvs),faceOffsets:Uint32Array.from({length:n+1},(_,i)=>i*4),completeUV:true,partialUV:false,faceGroups:new Uint16Array(n),groups:['GNM Body'],originalFaces:Uint16Array.from(faces)};
}
export function subsetBody(v,split){const out=new Float32Array(split.kept.length*3);for(let i=0;i<split.kept.length;i++)out.set(v.subarray(split.kept[i]*3,split.kept[i]*3+3),i*3);return out}
export function bodySurfaceIndices(triangles){let out=[];for(let i=0;i<triangles.length;i+=3){if(headMask[triangles[i]]&&headMask[triangles[i+1]]&&headMask[triangles[i+2]])continue;out.push(triangles[i],triangles[i+1],triangles[i+2])}return Uint16Array.from(out)}
export function bodyWireIndices(split){const out=[];const f=split.originalFaces;for(let i=0;i<f.length;i+=4)for(let j=0;j<4;j++)out.push(f[i+j],f[i+(j+1)%4]);return Uint16Array.from(out)}
export function headTriangles(quads){const out=new Uint16Array(quads.length/4*6);for(let i=0,j=0;i<quads.length;i+=4,j+=6)out.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);return out}
export function mappedBinding(s){
 const joints=new Uint8Array(HEAD_V*OWN_K),weights=new Float32Array(HEAD_V*OWN_K),rotations=new Float64Array(88*9),translations=new Float64Array(88*3);
 for(let d=0;d<88;d++)rotations.set([1,0,0,0,1,0,0,0,1],d*9);
 for(let i=0;i<HEAD_V;i++)for(let k=0;k<5;k++){joints[i*OWN_K+k]=s.sparseJ[headMap[i]*5+k];weights[i*OWN_K+k]=s.sparseW[headMap[i]*5+k]}
 return {joints,weights,rotations,translations};
}
// Similarity on the mapped upper-head template, not a naive joint-position
// paste. Native body template correspondence is exact topologically; the
// original head UVs differ in atlas placement, retained as a separate mesh.
export function headRest(pack,s,settings,bindOverride=null){
 const base=pack.template,bind=bindOverride??s.vBind,a=[0,0,0],b=[0,0,0];let count=0;
 for(let i=0;i<HEAD_V;i++)if(base[i*3+1]>.19){const k=headMap[i]*3;for(let j=0;j<3;j++){a[j]+=base[i*3+j];b[j]+=bind[k+j]}count++}
 for(let j=0;j<3;j++){a[j]/=count;b[j]/=count}
 let dot=0,norm=0;for(let i=0;i<HEAD_V;i++)if(base[i*3+1]>.19){const k=headMap[i]*3;for(let j=0;j<3;j++){const d=base[i*3+j]-a[j];dot+=d*(bind[k+j]-b[j]);norm+=d*d}}
 const scale=Math.max(.5,Math.min(1.8,dot/norm))*settings.scale,neutral=new Float32Array(base.length),photoExpressed=new Float32Array(base.length);
 for(let i=0;i<HEAD_V;i++){const fade=settings.custom&&!settings.indexed?1:seamFade[i]/255,k=headMap[i]*3;
  for(let j=0;j<3;j++){const p=i*3+j,fit=b[j]+settings.offset[j]+scale*(pack.neutral[p]-a[j]);
   neutral[p]=fade===0?bind[k+j]:bind[k+j]+fade*(fit-bind[k+j]);
   photoExpressed[p]=neutral[p]+fade*scale*(pack.matched[p]-pack.neutral[p])*settings.expression;
  }
 }
 const detail=attachedFaceDelta(s,settings.face,scale),expressed=detail?Float32Array.from(photoExpressed,(v,i)=>v+detail[i]):photoExpressed;
 return {neutral,photoExpressed,expressed,scale};
}
export function posedAttachment(pack,s,settings,binding=mappedBinding(s)){
 const rest=headRest(pack,s,settings),posedExpression=skinOwn(rest.expressed,binding,s),posedPhoto=rest.photoExpressed===rest.expressed?posedExpression:skinOwn(rest.photoExpressed,binding,s);return {...rest,posedNeutral:skinOwn(rest.neutral,binding,s),posedPhoto,posedExpression,mesh:transferHeadMesh(pack)};
}
export function seamError(head,body){let e=0;for(const i of headSeam)for(let k=0;k<3;k++)e=Math.max(e,Math.abs(head[i*3+k]-body[headMap[i]*3+k]));return e}

// Insert verified head correspondence into a copy of the original body vertex array.
export function unifiedVertices(body,head){
 if(body.length!==37105*3||head.length!==HEAD_V*3)throw Error('Invalid canonical assembly array lengths.');
 const out=body.slice();for(let i=0;i<HEAD_V;i++)out.set(head.subarray(i*3,i*3+3),headMap[i]*3);return out;
}

export function originalHeadVertices(body){
 if(body.length!==37105*3)throw Error('Invalid original GNM body geometry.');
 const out=new Float32Array(HEAD_V*3);for(let i=0;i<HEAD_V;i++)out.set(body.subarray(headMap[i]*3,headMap[i]*3+3),i*3);return out;
}

// The same ordered canonical head map can also operate on a verified indexed
// artist sculpt. The actual artist rest vertices and bind transforms are the
// seam authority, even when the artist has edited skin weights.
export function mappedIndexedHeadBinding(own){
 if(!own?.binding||own.rest.length!==37105*3)throw Error('Bind the indexed artist sculpt first.');
 const source=own.binding,joints=new Uint8Array(HEAD_V*OWN_K),weights=new Float32Array(HEAD_V*OWN_K);
 for(let i=0;i<HEAD_V;i++){const n=headMap[i]*OWN_K;joints.set(source.joints.subarray(n,n+OWN_K),i*OWN_K);weights.set(source.weights.subarray(n,n+OWN_K),i*OWN_K)}
 return {joints,weights,rotations:source.rotations,translations:source.translations};
}
export function posedIndexedAttachment(pack,s,settings,own,binding=mappedIndexedHeadBinding(own)){
 const rest=headRest(pack,s,{...settings,custom:true,indexed:true},own.rest);
 const posedExpression=skinOwn(rest.expressed,binding,s),posedPhoto=rest.photoExpressed===rest.expressed?posedExpression:skinOwn(rest.photoExpressed,binding,s);return {...rest,posedNeutral:skinOwn(rest.neutral,binding,s),posedPhoto,posedExpression};
}
export function replaceIndexedHead(body,head){
 if(body.length!==37105*3||head.length!==HEAD_V*3)throw Error('Invalid indexed head/body geometry.');
 for(let i=0;i<HEAD_V;i++)body.set(head.subarray(i*3,i*3+3),headMap[i]*3);return body;
}
