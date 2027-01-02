// Patch existing authoritative native/indexed garment export. All edited UV
// corners remain untouched; PNG maps use the same atlas in both formats.
const enc=new TextEncoder(),dec=new TextDecoder(),align=n=>(n+3)&~3;
export function checkPNG(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>32*1024*1024||![137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)||dec.decode(bytes.slice(12,16))!=='IHDR')throw Error('Choose a valid PNG texture map.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=d.getUint32(16),h=d.getUint32(20);
 if(w<1||h<1||w>2048||h>2048||bytes[24]!==8)throw Error('PNG must be 8-bit and at most 2048 × 2048.');
 return [w,h];
}
export function materialExport(bytes,format,maps,roughness=.8,baseColor=[1,1,1],factors=null){
 const rough=factors?.roughness??(maps.roughness?1:roughness),normal=factors?.normal??1;if(!Number.isFinite(rough)||rough<0||rough>1||!Number.isFinite(normal)||normal<0||normal>2)throw Error('Invalid fabric material factors.');
 const entries=Object.entries(maps).filter(([,v])=>v);if(!entries.length)return bytes;
 for(const [k,v] of entries){if(!['color','normal','roughness'].includes(k))throw Error('Unsupported map slot');checkPNG(v)}
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),isNom=format==='nom',ja=isNom?Number(d.getBigUint64(24,true)):20,jl=isNom?Number(d.getBigUint64(32,true)):d.getUint32(12,true),ba=isNom?Number(d.getBigUint64(40,true)):28+jl,bl=isNom?Number(d.getBigUint64(48,true)):d.getUint32(20+jl,true);
 const j=JSON.parse(dec.decode(bytes.subarray(ja,ja+jl))),chunks=[{at:0,bytes:bytes.subarray(ba,ba+bl)}];let at=align(bl);
 j.images=[];if(!isNom){j.textures=[];j.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}]}
 const indices={};for(const [k,v] of entries){indices[k]=j.images.length;if(isNom)j.images.push({offset:at,length:v.length,type:'image/png'});else{const i=j.bufferViews.length;j.bufferViews.push({buffer:0,byteOffset:at,byteLength:v.length});j.images.push({name:k,mimeType:'image/png',bufferView:i});j.textures.push({name:k,sampler:0,source:indices[k]})}chunks.push({at,bytes:v});at=align(at+v.length)}
 for(const m of j.materials){if(isNom){Object.assign(m,{color:maps.color?[1,1,1]:baseColor,factorColor:maps.color?[1,1,1]:baseColor,intensityColor:1,roughness:rough,metalness:0,factorRoughness:maps.roughness?rough:1,factorNormal:normal,normal_neg_y:false,textures:{}});for(const [k,i] of Object.entries(indices))m.textures[k]={index:i,name:k+'.png',projection:'uv',wrapS:'clamp',wrapT:'clamp',magFilter:'auto',minFilter:'auto',offset:[0,0],scale:[1,1],rotation:0,triplanar_hardness:[.9,.9,.9],triplanar_world:true};
 }else{m.pbrMetallicRoughness={baseColorFactor:[...(maps.color?[1,1,1]:baseColor),1],metallicFactor:0,roughnessFactor:rough};if(indices.color!==undefined)m.pbrMetallicRoughness.baseColorTexture={index:indices.color};if(indices.roughness!==undefined)m.pbrMetallicRoughness.metallicRoughnessTexture={index:indices.roughness};if(indices.normal!==undefined)m.normalTexture={index:indices.normal,...(factors?{scale:normal}:{})};}}
 if(!isNom)j.buffers[0].byteLength=at;
 const json=enc.encode(JSON.stringify(j)),newJL=align(json.length),newBA=isNom?align(72+json.length):28+newJL,total=newBA+at;if(total>128*1024*1024)throw Error('Textured garment exceeds 128 MiB.');
 const out=new Uint8Array(total),v=new DataView(out.buffer);
 if(isNom){out.set(enc.encode('Nomad Sculpt'));v.setUint32(12,7,true);[total,72,json.length,newBA,at,0,0].forEach((x,i)=>v.setBigUint64(16+i*8,BigInt(x),true));out.fill(32,72+json.length,newBA);out.set(json,72);}
 else{v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,total,true);v.setUint32(12,newJL,true);v.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+newJL);out.set(json,20);v.setUint32(20+newJL,at,true);v.setUint32(24+newJL,0x004e4942,true);}
 for(const c of chunks)out.set(c.bytes,newBA+c.at);return out;
}
