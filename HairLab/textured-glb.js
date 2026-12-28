// Extend the existing PoseLab GLB serializer without changing its geometry/rig/export.
import {buildPosedGLB} from '../Studio/posed-glb.js?v=P10.2';
import {validateAppearance,ATLAS_WIDTH,ATLAS_HEIGHT} from './appearance.js?v=H3.0';
const enc=new TextEncoder(),dec=new TextDecoder(),align4=n=>(n+3)&~3;
export function buildTexturedHairGLB(mesh,positions,png,appearance){
 const a=validateAppearance(appearance);
 if(!(png instanceof Uint8Array)||png.length<33||png.length>4*1024*1024||png[0]!==137||png[1]!==80||png[2]!==78||png[3]!==71||String.fromCharCode(...png.subarray(12,16))!=='IHDR')throw Error('Invalid PNG hair atlas.');
 const header=new DataView(png.buffer,png.byteOffset,png.byteLength);
 if(header.getUint32(16)!==ATLAS_WIDTH||header.getUint32(20)!==ATLAS_HEIGHT||png[25]!==6)throw Error('Expected 1024×512 RGBA atlas PNG.');
 const result=buildPosedGLB(mesh,positions),old=result.bytes,d=new DataView(old.buffer,old.byteOffset,old.byteLength),jsonLength=d.getUint32(12,true),j=JSON.parse(dec.decode(old.subarray(20,20+jsonLength))),binStart=28+jsonLength,binLength=d.getUint32(20+jsonLength,true);
 const offset=align4(binLength),totalBin=align4(offset+png.length),view=j.bufferViews.length;
 j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:png.length});
 j.images=[{name:'HairLab RGBA strand atlas',mimeType:'image/png',bufferView:view}];j.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];j.textures=[{name:'HairLab strand atlas',sampler:0,source:0}];
 for(const m of j.materials){m.doubleSided=true;m.alphaMode='MASK';m.alphaCutoff=a.cutoff;m.pbrMetallicRoughness={baseColorFactor:[1,1,1,1],baseColorTexture:{index:0,texCoord:0},metallicFactor:0,roughnessFactor:a.roughness}}
 j.asset.generator='PoseLab HairLab H3';j.buffers[0].byteLength=totalBin;
 const raw=enc.encode(JSON.stringify(j)),len=align4(raw.length),size=28+len+totalBin;if(size>128*1024*1024)throw Error('Hair GLB exceeds 128 MiB.');
 const out=new Uint8Array(size),v=new DataView(out.buffer);
 v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,size,true);v.setUint32(12,len,true);v.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+len);out.set(raw,20);v.setUint32(20+len,totalBin,true);v.setUint32(24+len,0x004e4942,true);out.set(old.subarray(binStart,binStart+binLength),28+len);out.set(png,28+len+offset);
 return {...result,bytes:out};
}
