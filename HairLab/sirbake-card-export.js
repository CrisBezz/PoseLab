// Static CARD interchange. Native geometry uses the existing Own mesh writer.
// GLB keeps source positions, UVs & unit normals and triangulates polygons.
// Standard two-sided PBR/cutout mapping, not proprietary Sisir shader.
import {ownNOM} from '../Studio/own-export.js?v=P42.0';
import {sirBakeCRC} from './sirbake-guides.js?v=H41.0';
import {combineCardPixels} from './sirbake-cards.js?v=H41.0';
const enc=new TextEncoder(),dec=new TextDecoder(),align4=x=>Math.ceil(x/4)*4,MAX_BYTES=128*1024*1024;
const srgb=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,linear=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
export function materialKey(layer){return layer.look.id>=0?'uv'+layer.look.id+(layer.look.paths.color?'':':'+layer.look.fallback.join(',')):'layer'+layer.index;}
export function getCardLooks(bake,assets){
 const looks=new Map();let pixels=0;
 for(const layer of bake.layers){
  const {look}=layer,key=materialKey(layer);if(looks.has(key))continue;
  const color=assets.get(look.paths.color),mask=assets.get(look.paths.mask),missing=[];
  if(look.paths.color&&!color)missing.push(look.paths.color);if(look.paths.mask&&!mask)missing.push(look.paths.mask);
  if(!missing.length&&(color||mask)){pixels+=(color??mask).width*(color??mask).height;if(pixels>6291456)throw Error('Sisir card material previews exceed 6 Mi-pixels. Bake fewer materials for iPad.');}
  const img=missing.length||!color&&!mask?null:combineCardPixels(look,color,mask);
  looks.set(key,{look,img,missing});
 }
 return looks;
}
function requireLooks(looks){const missing=[...looks.values()].flatMap(x=>x.missing);if(missing.length)throw Error('Select the referenced local colour/mask files before textured export: '+[...new Set(missing)].join(', '));}
export function buildSirCardOBJ(bake){
 const lines=['# Sisir v1 static CARD geometry · metres Y up · bottom-left UVs'];let offset=1;
 for(const l of bake.layers){
  lines.push('o '+l.name,'g '+l.layerName);
  for(let i=0;i<l.positions.length;i+=3)lines.push('v '+l.positions[i]+' '+l.positions[i+1]+' '+l.positions[i+2]);
  for(let i=0;i<l.uvs.length;i+=2)lines.push('vt '+l.uvs[i]+' '+l.uvs[i+1]);
  for(let i=0;i<l.normals.length;i+=3)lines.push('vn '+l.normals[i]+' '+l.normals[i+1]+' '+l.normals[i+2]);
  for(let i=0;i<l.faceOffsets.length-1;i++){const face=[];for(let k=l.faceOffsets[i];k<l.faceOffsets[i+1];k++){const id=l.corners[k]+offset;face.push(id+'/'+id+'/'+id)}lines.push('f '+face.join(' '));}
  offset+=l.positions.length/3;
 }
 return enc.encode(lines.join('\n')+'\n');
}
function pngChunk(tag,data){const out=new Uint8Array(data.length+12),v=new DataView(out.buffer);v.setUint32(0,data.length);out.set(enc.encode(tag),4);out.set(data,8);v.setUint32(8+data.length,sirBakeCRC(out.subarray(4,8+data.length)));return out;}
export async function encodeSirCardPNG(pixels,w,h){
 if(pixels.length!==w*h*4||w<1||w>2048||h<1||h>2048)throw Error('Invalid Sisir card PNG dimensions.');
 const rows=new Uint8Array((w*4+1)*h),stride=w*4;
 for(let y=0;y<h;y++){const src=y*stride,o=y*(stride+1);rows[o]=1;for(let x=0;x<stride;x++)rows[o+x+1]=(pixels[src+x]-(x>=4?pixels[src+x-4]:0))&255;}
 const compressed=new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
 const ihdr=new Uint8Array(13),d=new DataView(ihdr.buffer);d.setUint32(0,w);d.setUint32(4,h);ihdr[8]=8;ihdr[9]=6;
 const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),pngChunk('IHDR',ihdr),pngChunk('IDAT',compressed),pngChunk('IEND',new Uint8Array())];
 const bytes=new Uint8Array(parts.reduce((a,b)=>a+b.length,0));let at=0;for(const p of parts){bytes.set(p,at);at+=p.length}return bytes;
}
function nativeMesh(l){return {name:l.name,positions:l.positions,faceOffsets:l.faceOffsets,faceIndices:l.corners,uvIndices:Int32Array.from(l.corners),uvs:l.uvs,completeUV:true,partialUV:false,faceGroups:new Uint16Array(l.faceOffsets.length-1),groups:[l.layerName]};}
function rebase(o,delta){if(!o||typeof o!=='object')return;if(Number.isInteger(o.offset)&&Number.isInteger(o.length)&&typeof o.type==='string'){o.offset+=delta;return;}for(const v of Object.values(o))rebase(v,delta);}
export async function buildSirCardNOM(bake,looks,{textured=true}={}){
 if(textured)requireLooks(looks);
 const p={meshes:[],materials:[],scene:[],images:[]},chunks=[],materialIndex=new Map(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let at=0;
 function append(data){const start=at;at=align4(at+data.length);if(at>MAX_BYTES)throw Error('Sisir card NOM exceeds 128 MiB export limit.');chunks.push({start,data});return start;}
 function image(bytes){const index=p.images.length;p.images.push({offset:append(bytes),length:bytes.length,type:'image/png'});return index;}
 const texture=(index,name)=>({index,name,projection:'uv',wrapS:'repeat',wrapT:'repeat',magFilter:'auto',minFilter:'auto',offset:[0,0],scale:[1,1],rotation:0,triplanar_hardness:[.9,.9,.9],triplanar_world:true});
 for(const l of bake.layers){
  const key=materialKey(l);let id=materialIndex.get(key);
  if(id===undefined){
   const {look,img}=looks.get(key);const mat={version:1,material_type:'opaque',color:look.fallback,opacity:1,roughness:look.roughness,metalness:0,two_sided:1,smooth_shading:1};
   if(textured&&img){
    const rgba=img.rgba.slice(),{tint}=img;
    for(let i=0;i<rgba.length;i+=4)for(let k=0;k<3;k++)rgba[i+k]=Math.round(Math.min(1,linear(srgb(rgba[i+k]/255)*tint[k]))*255);
    const cp=await encodeSirCardPNG(rgba,img.width,img.height),mp=await encodeSirCardPNG(img.cutout,img.width,img.height),ci=image(cp),oi=image(mp);
    Object.assign(mat,{material_type:'blending',color:[1,1,1],factorColor:[1,1,1],intensityColor:1,factorOpacity:1,intensityOpacity:1,use_color_opacity:0,textures:{color:texture(ci,'Sisir '+key+' colour.png'),opacity:texture(oi,'Sisir '+key+' cutout.png')}});
   }
   id=p.materials.length;p.materials.push(mat);materialIndex.set(key,id);
  }
  const bytes=ownNOM(nativeMesh(l),l.positions),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const ja=Number(d.getBigUint64(24,true)),jl=Number(d.getBigUint64(32,true)),ba=Number(d.getBigUint64(40,true)),bl=Number(d.getBigUint64(48,true));
  const q=JSON.parse(dec.decode(bytes.subarray(ja,ja+jl))),m=q.meshes[0];rebase(m,append(bytes.subarray(ba,ba+bl)));m.material=id;
  const index=p.meshes.length;p.meshes.push(m);p.scene.push({...q.scene[0],mesh:index,selected:index===0,selected_main:index===0});
  for(let i=0;i<l.positions.length;i++){const k=i%3;lo[k]=Math.min(lo[k],l.positions[i]);hi[k]=Math.max(hi[k],l.positions[i]);}
 }
 p.settings={camera_pivot:lo.map((x,i)=>(x+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((x,i)=>hi[i]-x))]};
 if(!p.images.length)delete p.images;
 const json=enc.encode(JSON.stringify(p)),ba=align4(72+json.length),size=ba+at;if(size>MAX_BYTES)throw Error('Sisir card NOM exceeds 128 MiB export limit.');
 const out=new Uint8Array(size),h=new DataView(out.buffer);out.set(enc.encode('Nomad Sculpt'));h.setUint32(12,7,true);[size,72,json.length,ba,at,0,0].forEach((n,i)=>h.setBigUint64(16+i*8,BigInt(n),true));out.set(json,72);out.fill(32,72+json.length,ba);
 for(const {start,data} of chunks)out.set(data,ba+start);return out;
}
export async function buildSirCardGLB(bake,looks){
 requireLooks(looks);
 const j={asset:{version:'2.0',generator:'PoseLab HairLab · Sisir baked CARD'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[],buffers:[{byteLength:0}],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9729,wrapS:10497,wrapT:10497}]},chunks=[],materials=new Map();let at=0;
 function view(data,target){const start=at;at=align4(at+data.length);if(at>MAX_BYTES)throw Error('Sisir card GLB exceeds 128 MiB export limit.');const index=j.bufferViews.length;j.bufferViews.push({buffer:0,byteOffset:start,byteLength:data.length,...(target?{target}:{})});chunks.push({start,data});return index;}
 function accessor(a,componentType,type,count,target,extra={}){const index=j.accessors.length;j.accessors.push({bufferView:view(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),target),componentType,type,count,...extra});return index;}
 for(const l of bake.layers){
  const key=materialKey(l),{look,img}=looks.get(key);let material=materials.get(key);
  if(material===undefined){
   material=j.materials.length;materials.set(key,material);
   const pbr={baseColorFactor:[...(img?img.tint:look.fallback),1],metallicFactor:0,roughnessFactor:look.roughness},m={name:'Sisir '+key,doubleSided:true,pbrMetallicRoughness:pbr};
   if(img){const png=await encodeSirCardPNG(img.rgba,img.width,img.height),source=j.images.length,tex=j.textures.length;j.images.push({name:'Sisir '+key+' RGBA',mimeType:'image/png',bufferView:view(png)});j.textures.push({source,sampler:0});pbr.baseColorTexture={index:tex,texCoord:0};m.alphaMode='MASK';m.alphaCutoff=look.cutoff;}
   j.materials.push(m);
  }
  const n=l.positions.length/3,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<l.positions.length;i++){const k=i%3;lo[k]=Math.min(lo[k],l.positions[i]);hi[k]=Math.max(hi[k],l.positions[i]);}
  const normals=l.normals.slice();for(let i=0;i<normals.length;i+=3){const len=Math.hypot(normals[i],normals[i+1],normals[i+2]);for(let k=0;k<3;k++)normals[i+k]/=len;}
  const uv=l.uvs.map((x,i)=>i%2?1-x:x),attributes={POSITION:accessor(l.positions,5126,'VEC3',n,34962,{min:lo,max:hi}),NORMAL:accessor(normals,5126,'VEC3',n,34962),TEXCOORD_0:accessor(uv,5126,'VEC2',n,34962)};
  const short=n<=65535,a=short?Uint16Array.from(l.triangles):l.triangles,indices=accessor(a,short?5123:5125,'SCALAR',a.length,34963);
  const mesh=j.meshes.length;j.meshes.push({name:l.name,primitives:[{attributes,indices,material,mode:4}]});j.nodes.push({name:l.name,mesh});j.scenes[0].nodes.push(j.nodes.length-1);
 }
 if(!j.images.length){delete j.images;delete j.textures;delete j.samplers;}
 j.buffers[0].byteLength=at;const json=enc.encode(JSON.stringify(j)),len=align4(json.length),size=28+len+at;if(size>MAX_BYTES)throw Error('Sisir card GLB exceeds 128 MiB export limit.');
 const out=new Uint8Array(size),v=new DataView(out.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,size,true);v.setUint32(12,len,true);v.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+len);out.set(json,20);v.setUint32(20+len,at,true);v.setUint32(24+len,0x004e4942,true);
 for(const {start,data} of chunks)out.set(data,28+len+start);return out;
}
