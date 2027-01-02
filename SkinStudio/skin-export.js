// Reuse the established PoseLab GLB and native mesh writers. Append standard
// PBR images independently, rather than pretending stacked eye/oral UVs are skin.
import {ownNOM} from '../Studio/own-export.js';
import {buildPosedGLB} from '../Studio/posed-glb.js';
import {textureArchive} from './skin-texture-archive.js?v=S2.2';
import {REGIONS,meshFor,submesh,validatePNG} from './skin-core.js?v=S2.2';
const enc=new TextEncoder(),dec=new TextDecoder(),align4=n=>(n+3)&~3;
function validate(maps,options){const n=new DataView(maps.color.buffer,maps.color.byteOffset,maps.color.byteLength).getUint32(16);if(![2048,4096].includes(n))throw Error('Unsupported skin dimensions.');if(maps.height)validatePNG(maps.height,n,true);for(const k of ['color','normal','roughness','eye','oral'])validatePNG(maps[k],['eye','oral'].includes(k)?512:n);if(!Number.isFinite(options.normal)||options.normal<0||options.normal>3||!Number.isFinite(options.roughness)||options.roughness<.15||options.roughness>1)throw Error('Invalid material controls.')}
const tongue=[.48,.19,.19];
export function exportSkinGLB(g,p,maps,options){
 validate(maps,options);const mesh=meshFor(g,p),old=buildPosedGLB(mesh,p).bytes,d=new DataView(old.buffer),jl=d.getUint32(12,true),j=JSON.parse(dec.decode(old.subarray(20,20+jl))),bl=d.getUint32(20+jl,true),ba=28+jl;
 const chunks=[{at:0,bytes:old.subarray(ba,ba+bl)}];let at=align4(bl);
 j.images=[];j.textures=[];j.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];const indexes={};
 for(const [key,bytes] of Object.entries(maps).filter(([k])=>k!=='height')){
  const i=j.bufferViews.length;j.bufferViews.push({buffer:0,byteOffset:at,byteLength:bytes.length});indexes[key]=j.textures.length;j.images.push({name:key,mimeType:'image/png',bufferView:i});j.textures.push({name:key,sampler:0,source:j.images.length-1});chunks.push({at,bytes});at=align4(at+bytes.length);
 }
 const pbr=(color,roughness=.5)=>({baseColorFactor:color,metallicFactor:0,roughnessFactor:roughness});
 for(const m of j.materials){
  switch(REGIONS.indexOf(m.name)){
   case 0:m.pbrMetallicRoughness={...pbr([1,1,1,1],options.roughness),baseColorTexture:{index:indexes.color},metallicRoughnessTexture:{index:indexes.roughness}};m.normalTexture={index:indexes.normal,scale:options.normal};break;
   case 1:m.pbrMetallicRoughness={...pbr([1,1,1,1],.26),baseColorTexture:{index:indexes.eye}};break;
   case 2:m.pbrMetallicRoughness=pbr([1,1,1,.09],.07);m.alphaMode='BLEND';m.doubleSided=false;break;
   case 3:m.pbrMetallicRoughness={...pbr([1,1,1,1],.4),baseColorTexture:{index:indexes.oral}};break;
   case 4:m.pbrMetallicRoughness=pbr([...tongue,1],.48);break;
  }
 }
 j.asset.generator='PoseLab Skin Studio S4.0';j.asset.extras={workflow:'Snapshot baked mesh, original canonical UVs, independent anatomical materials; no rig or morph layers.'};j.buffers[0].byteLength=at;
 const payload=enc.encode(JSON.stringify(j)),len=align4(payload.length),total=28+len+at;if(total>128*1024*1024)throw Error('GLB exceeds 128 MiB.');
 const out=new Uint8Array(total),v=new DataView(out.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,total,true);v.setUint32(12,len,true);v.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+len);out.set(payload,20);v.setUint32(20+len,at,true);v.setUint32(24+len,0x004e4942,true);for(const c of chunks)out.set(c.bytes,28+len+c.at);return out;
}
function rebase(o,delta){if(!o||typeof o!=='object')return;if(Number.isInteger(o.offset)&&Number.isInteger(o.length)&&typeof o.type==='string'){o.offset+=delta;return;}for(const v of Object.values(o))rebase(v,delta);}
function tex(index,name){return {index,name:name+'.png',projection:'uv',wrapS:'clamp',wrapT:'clamp',magFilter:'auto',minFilter:'auto',offset:[0,0],scale:[1,1],rotation:0,triplanar_hardness:[.9,.9,.9],triplanar_world:true}}
export function exportSkinNOM(g,p,maps,options){
 validate(maps,options);const project={meshes:[],scene:[],materials:[],images:[],settings:null},chunks=[];let at=0;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.length;i++){let k=i%3;lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i])}
 function material(region){const m={version:1,material_type:'opaque',color:[1,1,1],factorColor:[1,1,1],intensityColor:1,opacity:1,metalness:0,roughness:.6,smooth_shading:1,two_sided:0,textures:{}};
  switch(region){
   case 0:m.roughness=options.roughness;m.factorRoughness=options.roughness;m.factorNormal=options.normal;m.normal_neg_y=false;m.textures.color=tex(0,'Skin color');m.textures.normal=tex(1,'Skin normal');m.textures.roughness=tex(2,'Skin roughness');break;
   case 1:m.roughness=.26;m.textures.color=tex(3,'Eyes');break;
   case 2:m.roughness=.07;m.opacity=.09;m.factorOpacity=1;m.material_type='blending';m.use_color_opacity=0;break;
   case 3:m.roughness=.4;m.textures.color=tex(4,'Oral');break;
   case 4:m.color=[...tongue];m.factorColor=[...tongue];m.roughness=.48;break;
  }return m;
 }
 for(let region=0;region<REGIONS.length;region++){
  const m=submesh(g,p,region),bytes=ownNOM(m,m.positions),d=new DataView(bytes.buffer),ja=Number(d.getBigUint64(24,true)),jl=Number(d.getBigUint64(32,true)),ba=Number(d.getBigUint64(40,true)),bl=Number(d.getBigUint64(48,true)),old=JSON.parse(dec.decode(bytes.subarray(ja,ja+jl))),native=old.meshes[0];rebase(native,at);native.material=region;project.meshes.push(native);project.materials.push(material(region));project.scene.push({...old.scene[0],mesh:region,selected:region===0,selected_main:region===0});chunks.push({at,bytes:bytes.subarray(ba,ba+bl)});at=align4(at+bl);
 }
 for(const name of ['color','normal','roughness','eye','oral']){const bytes=maps[name];project.images.push({offset:at,length:bytes.length,type:'image/png'});chunks.push({at,bytes});at=align4(at+bytes.length);}
 project.settings={camera_pivot:lo.map((x,i)=>(x+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((x,i)=>hi[i]-x))]};
 const json=enc.encode(JSON.stringify(project)),ba=align4(72+json.length),total=ba+at;if(total>128*1024*1024)throw Error('NOM exceeds 128 MiB.');
 const out=new Uint8Array(total),d=new DataView(out.buffer);out.set(enc.encode('Nomad Sculpt'));d.setUint32(12,7,true);[total,72,json.length,ba,at,0,0].forEach((v,i)=>d.setBigUint64(16+i*8,BigInt(v),true));out.set(json,72);out.fill(32,72+json.length,ba);for(const c of chunks)out.set(c.bytes,ba+c.at);return out;
}
export function skinZIP(variant,preset,eye,maps,options,edits=null,transfer=null){
 validate(maps,options);
 const manifest={format:'PoseLab GNM skin maps',version:1,model:'GNM '+variant+' v4',preset,eye,source:{skin:'MakeHuman system asset CC0-1.0',eye:'RoboPoets/digital_human CC0-1.0',normal:'Subtle generated high-pass relief, not a scanned normal',roughness:'Generated approximate roughness'},uv:'Legacy separate GNM regions, tile equivalents below. Do not apply every map to the full stacked mesh.',tiles:{1001:{baseColor:'skin-color.1001.png',normal:'skin-normal.1001.png',roughness:'skin-roughness.1001.png'},1002:{baseColor:'eyes.png'},1003:{material:'cornea transparent'},1004:{baseColor:'eyes.png'},1005:{material:'cornea transparent'},1006:{baseColor:'oral.png'},1007:{material:'tongue'}},factors:options,sources:'https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html ; https://github.com/RoboPoets/digital_human',notes:'Body and head skin tile 1001 have different UV layouts. Eyes and oral tiles share coordinates.'};
 if(maps.height&&preset==='vitruvian'){manifest.source.skin='Vitruvian CC0 original 4K UDIM';manifest.source.normal='Derived from authored height in target tangent frame, artist gain calibrated';manifest.source.roughness='Vitruvian authored roughness';manifest.sources='https://github.com/Upliner/CharMorph-Vitruvian';manifest.tiles[1001].height='skin-height.1001.png';manifest.heightEncoding={bitDepth:16,sourceValue:'pixel/65535 - 0.5',note:'Authored height values, not measured physical displacement. ZIP only; do not apply unchanged to arbitrary topology.'};}if(preset==='custom'){manifest.source={skin:'Artist-provided local GNM UV map',normal:'Artist-provided OpenGL tangent normal',roughness:'Artist-provided roughness',eye:'Original or imported Skin Studio region image'};manifest.sources='Local artist material';if(maps.height){manifest.tiles[1001].height='skin-height.1001.png';manifest.heightEncoding={bitDepth:16,note:'Artist-supplied grayscale height preserved verbatim. ZIP only; displacement scale is not inferred.'}}}if(transfer?.format==='makehuman-gnm-v1'&&transfer.variant===variant){manifest.transfer=transfer;manifest.source.skin='User-supplied MakeHuman standard base UV diffuse, registered projection to canonical GNM v4';manifest.source.normal=transfer.detail==='retain'?'Retained compatible GNM tangent normal':transfer.detail==='derived'?'Approximate high-frequency colour relief in target GNM UVs':'Flat tangent normal';manifest.source.roughness=transfer.roughness==='donor'?'Registered source scalar roughness projection':transfer.roughness==='retained'?'Retained compatible GNM roughness':'Constant roughness 60%';manifest.sources='MakeHuman standard base UV; user-provided texture; GNM transfer lookup from pinned CC0 source mesh';}if(transfer?.format==='local-donor-gnm-v1'&&transfer.variant===variant){manifest.transfer=transfer;manifest.source.skin='Private artist-supplied donor surface projection to canonical GNM; unmatched regions retained';manifest.source.normal=transfer.normal==='transported'?'Registered tangent-space normal transport (triangle frame beta)':'Flat donor tangent normal (no source tangent map)';manifest.source.roughness=transfer.roughness==='donor'?'Projected donor scalar roughness with GNM fallback':'Retained GNM roughness resampled to 2K';manifest.sources='Local donor files; no donor mesh or source map distributed in this project';}const entries=[{name:'SkinStudio.json',bytes:enc.encode(JSON.stringify(manifest,null,2))},{name:'skin-color.1001.png',bytes:maps.color},{name:'skin-normal.1001.png',bytes:maps.normal},{name:'skin-roughness.1001.png',bytes:maps.roughness},{name:'eyes.png',bytes:maps.eye},{name:'oral.png',bytes:maps.oral}];
 if(maps.height)entries.push({name:'skin-height.1001.png',bytes:maps.height});if(edits)entries.push({name:'SkinPaint.json',bytes:enc.encode(JSON.stringify(edits))});return textureArchive(entries);
}
