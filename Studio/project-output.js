// Project labels are optional file metadata, not solver state. Legacy unnamed
// projects and default export names remain byte-for-byte unchanged.
export const PROJECT_NAME_LIMIT=80;
export function cleanProjectName(value){
 return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,PROJECT_NAME_LIMIT).trim():'';
}
export function projectOutputName(value,fallback,suffix){
 const stem=cleanProjectName(value).replace(/[<>:"/\\|?*]/g,'-').replace(/^[.\s]+|[.\s]+$/g,'');
 if(!stem)return fallback;
 return (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem)?'PoseLab-'+stem:stem)+suffix;
}
export function namedProjectText(text,value){
 const name=cleanProjectName(value);
 if(!name)return text;
 // The existing codecs supply an object root; do not parse the entire large
 // encoded Own/assembly again solely to insert this small optional property.
 if(typeof text!=='string'||text[0]!=='{')throw Error('Invalid project package.');
 const result='{"projectName":'+JSON.stringify(name)+','+text.slice(1);
 if(result.length>128*1024*1024)throw Error('Named project exceeds 128 MiB size limit.');
 return result;
}
// The readiness summary comes directly from the already generated NOM v7
// header, so omitted zero-offset layers and actual per-object mesh/UV counts
// agree with the exact bytes that Save / Open in Nomad will send.
export function preparedNOMSummary(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<72)throw Error('Invalid native mesh package.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),dec=new TextDecoder();
 const ja=Number(d.getBigUint64(24,true)),jl=Number(d.getBigUint64(32,true)),end=ja+jl;
 if(dec.decode(bytes.subarray(0,12))!=='Nomad Sculpt'||d.getUint32(12,true)!==7||!Number.isSafeInteger(end)||ja<72||jl<2||end>bytes.byteLength)throw Error('Invalid native mesh header.');
 const meta=JSON.parse(dec.decode(bytes.subarray(ja,end)));
 if(!Array.isArray(meta.meshes)||!meta.meshes.length||!Array.isArray(meta.scene))throw Error('Native mesh metadata missing.');
 const count=x=>{if(!Number.isSafeInteger(x)||x<0)throw Error('Invalid native mesh count.');return x};
 const objects=meta.meshes.map((m,i)=>({
  name:String(meta.scene.find(n=>n.mesh===i)?.name||'Mesh '+(i+1)),
  vertices:count(m.count_vertex),faces:count(m.count_face),uvs:count(m.count_uv),
  layers:(m.layers||[]).map(l=>({name:String(l.name),factor:Number(l.factor??1),visible:l.visible!==false&&l.visible_offset!==false}))
 }));
 return {objects,bytes:bytes.byteLength,vertices:objects.reduce((n,m)=>n+m.vertices,0),faces:objects.reduce((n,m)=>n+m.faces,0),uvs:objects.reduce((n,m)=>n+m.uvs,0)};
}
export function nativeOutputSuffix(summary,hasHead=false){
 const names=summary?.objects.flatMap(o=>o.layers.filter(l=>l.factor!==0&&l.visible).map(l=>l.name))||[];
 const sculpt=names.some(n=>/^ARTIST [AB](?:\s|$)/i.test(n))?'ARTIST-COMPONENTS':names.includes('PHYSIQUE')?'PHYSIQUE':names.some(n=>/POSE|EXPRESSION/.test(n))?'POSE':'';
 const tags=[sculpt,hasHead?'BODY-HEAD':''].filter(Boolean);
 return (tags.length?'-'+tags.join('-'):'')+'.nom';
}
