// Separate session-only static baked preview/export. Editable guides,
// project save, Undo and Body appearance remain in the original owners.
import * as T from 'three';
import {parseSirBakeCards,requiredCardAssets,matchCardFiles} from './sirbake-cards.js?v=H41.0';
import {MAX_SIRBAKE_BYTES} from './sirbake-guides.js?v=H41.0';
import {materialKey,getCardLooks,buildSirCardOBJ,buildSirCardNOM,buildSirCardGLB} from './sirbake-card-export.js?v=H41.0';
import {sisirCardDemo} from './sirbake-card-demo.js?v=H41.0';
import {download,downloadNomad} from '../Studio/export.js?v=P6.0';
const $=id=>document.getElementById(id),MAX_ASSET=16*1024*1024,MAX_ASSET_TOTAL=32*1024*1024;
function imageSize(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length>=33&&[137,80,78,71,13,10,26,10].every((x,i)=>x===bytes[i])&&String.fromCharCode(...bytes.subarray(12,16))==='IHDR')return [v.getUint32(16),v.getUint32(20)];
 if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216){
  let i=2;
  while(i+4<=bytes.length){
   if(bytes[i++]!==255)break;while(i<bytes.length&&bytes[i]===255)i++;
   const tag=bytes[i++];if(tag===0xd9||tag===0xda)break;if(tag===0xd8||tag===1||tag>=0xd0&&tag<=0xd7)continue;
   if(i+2>bytes.length)break;const length=v.getUint16(i);if(length<2||i+length>bytes.length)break;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(tag)&&length>=8)return [v.getUint16(i+5),v.getUint16(i+3)];i+=length;
  }
 }
 throw Error('Use local PNG or JPEG Sisir texture files.');
}
async function decodeFile(file){
 if(file.size>MAX_ASSET)throw Error('A Sisir texture file exceeds 16 MiB.');
 const bytes=new Uint8Array(await file.arrayBuffer()),[w,h]=imageSize(bytes);
 if(!w||!h||w>2048||h>2048)throw Error('Sisir texture exceeds 2048 × 2048. Export a smaller atlas.');
 const kind=bytes[0]===137?'image/png':'image/jpeg';
 const bitmap=await createImageBitmap(new Blob([bytes],{type:kind}),{imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
 try{
  if(bitmap.width!==w||bitmap.height!==h)throw Error('Unrecognised texture dimensions/orientation.');
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);return {width:w,height:h,pixels:new Uint8Array(ctx.getImageData(0,0,w,h).data)};
 }finally{bitmap.close();}
}
function cardPreview(bake,looks){
 const meshes=[],textures=new Map(),materials=new Map();
 try{
  for(const l of bake.layers){
   const key=materialKey(l),{look,img}=looks.get(key);let mat=materials.get(key);
   if(!mat){
    let map=null;if(img){map=new T.DataTexture(img.rgba,img.width,img.height,T.RGBAFormat);map.colorSpace=T.SRGBColorSpace;map.flipY=true;map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;textures.set(key,map);}
    mat=new T.MeshStandardMaterial({color:new T.Color(...(img?img.tint:look.fallback)),map,alphaTest:img?look.cutoff:0,roughness:look.roughness,side:T.DoubleSide,metalness:0});materials.set(key,mat);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(l.positions,3));g.setAttribute('normal',new T.BufferAttribute(l.normals,3));g.setAttribute('uv',new T.BufferAttribute(l.uvs,2));g.setIndex(new T.BufferAttribute(l.triangles,1));g.computeBoundingSphere();
   const mesh=new T.Mesh(g,mat);mesh.name=l.name;meshes.push(mesh);
  }
  return {meshes,textures,materials};
 }catch(e){disposePreview({meshes,textures,materials});throw e;}
}
function disposePreview(p){if(!p)return;for(const m of p.meshes)m.geometry.dispose();for(const m of p.materials.values())m.dispose();for(const t of p.textures.values())t.dispose();}
export function createSirCardPanel({scene,redraw,frame,canUse=()=>true}){
 const group=new T.Group();group.name='Sisir static baked CARDs';scene.add(group);
 let source=null,bake=null,looks=null,assets=new Map(),preview=null,pending=false,shown=true;
 const change=()=>{group.visible=!!bake&&shown&&((document.body.dataset.workspace==='cards'&&document.body.dataset.workflowPage==='sisir')||document.body.dataset.workspace==='all');redraw();};
 function status(){
  const paths=bake?requiredCardAssets(bake):[],missing=paths.filter(x=>!assets.has(x)),advanced=bake?[...new Set(bake.layers.flatMap(l=>l.look.ignored))]:[];
  $('sirCardState').textContent=bake?bake.layers.length+' visible '+bake.variant+' layers · '+bake.vertices.toLocaleString()+' vertices · '+bake.faces.toLocaleString()+' original faces · '+bake.skippedHidden+' hidden layers, '+bake.skippedVariant+' unavailable variant layers, '+bake.ignored.guides+' GUID and '+bake.ignored.hair+' HAIR chunks skipped.':'Choose a pre-baked Sisir v1 file; geometry stays separate from editable guides.';
  $('sirCardAssetsInfo').textContent=bake?(paths.length?(missing.length?'Select from the Sisir assets folder: '+missing.join(', '):'All referenced colour/mask images selected.'):'No colour/mask assets referenced; layer colours are used.')+(advanced.length?' Other source maps not imported: '+advanced.join(', ')+'.':''):'';
  $('sirCardShow').checked=shown;for(const id of ['sirCardAssets','sirCardClear','sirCardShow','sirCardFrame','sirCardOBJ','sirCardNOMGeometry'])$(id).disabled=!bake||pending;
  $('sirCardDemo').disabled=pending;$('sirCardFile').disabled=pending;$('sirCardVariant').disabled=pending;$('sirCardNOM').disabled=!bake||pending||!!missing.length;$('sirCardGLB').disabled=!bake||pending||!!missing.length;change();
 }
 function install(next,nextAssets,bytes=source){
  const nextLooks=getCardLooks(next,nextAssets),nextPreview=cardPreview(next,nextLooks);
  group.clear();disposePreview(preview);preview=nextPreview;for(const m of preview.meshes)group.add(m);source=bytes;bake=next;looks=nextLooks;assets=nextAssets;status();
 }
 async function transaction(task){
  if(pending||!canUse()){$('sirCardMessage').textContent='Finish the active HairLab edit or preview first.';return;}
  pending=true;status();$('sirCardMessage').textContent='Working…';
  try{await task();}catch(e){$('sirCardMessage').textContent=e?.message||String(e)}finally{pending=false;status();}
 }
 $('sirCardDemo').onclick=()=>transaction(async()=>{
  const bytes=sisirCardDemo('gnm-cards.sirbake'),next=parseSirBakeCards(bytes,{variant:$('sirCardVariant').value}),nextAssets=new Map();
  for(const path of requiredCardAssets(next)){const name=path.split('/').at(-1);nextAssets.set(path,await decodeFile(new File([sisirCardDemo(name)],name,{type:'image/png'})));}
  install(next,nextAssets,bytes);shown=true;$('sirCardMessage').textContent='Loaded generated reference-contract test cards and their two local sample textures. Not a Sisir.exe capture.';
 });
 $('sirCardFile').onchange=e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  void transaction(async()=>{if(file.size>MAX_SIRBAKE_BYTES)throw Error('Sisir bake must be under 64 MiB.');const bytes=new Uint8Array(await file.arrayBuffer()),next=parseSirBakeCards(bytes,{variant:$('sirCardVariant').value});install(next,new Map(),bytes);shown=true;$('sirCardMessage').textContent='Baked cards imported. Check source alignment in Front/Side or Frame cards. Guide project unchanged.';});
 };
 $('sirCardVariant').onchange=()=>{
  if(!source)return;
  void transaction(async()=>{try{const next=parseSirBakeCards(source,{variant:$('sirCardVariant').value});install(next,new Map(assets));$('sirCardMessage').textContent='Using original '+next.variant+' geometry, never both variants.';}catch(e){$('sirCardVariant').value=bake.variant;throw e;}});
 };
 $('sirCardAssets').onchange=e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  void transaction(async()=>{
   const matches=matchCardFiles(requiredCardAssets(bake),files);if(!matches.size)throw Error('No selected filename matches a referenced Sisir colour/mask asset.');
   if([...matches.values()].reduce((n,f)=>n+f.size,0)>MAX_ASSET_TOTAL)throw Error('Selected Sisir texture files exceed 32 MiB.');
   let pixels=[...assets.values()].reduce((n,x)=>n+x.width*x.height,0);const next=new Map(assets);
   for(const [name,file] of matches){const old=next.get(name),img=await decodeFile(file);pixels+=img.width*img.height-(old?old.width*old.height:0);if(pixels>8388608)throw Error('Sisir texture inputs exceed eight Mi-pixels; choose smaller atlases.');next.set(name,img);}
   install(bake,next);$('sirCardMessage').textContent=matches.size+' matching local texture files loaded. Missing files remain listed.';
  });
 };
 $('sirCardShow').onchange=()=>{shown=$('sirCardShow').checked;change();};
 $('sirCardFrame').onclick=()=>{if(!bake||!canUse())return;shown=true;status();const box=new T.Box3().setFromObject(group);if(!box.isEmpty())frame(box);};
 $('sirCardClear').onclick=()=>{if(pending||!canUse())return;group.clear();disposePreview(preview);source=bake=looks=preview=null;assets=new Map();shown=true;$('sirCardMessage').textContent='Cleared static baked cards. Your guide project is unchanged.';status();};
 $('sirCardOBJ').onclick=()=>transaction(async()=>{download(buildSirCardOBJ(bake),'HairLab-Sisir-cards.obj','text/plain');$('sirCardMessage').textContent='Exported source polygons, normals and UVs (OBJ geometry only).';});
 $('sirCardGLB').onclick=()=>transaction(async()=>{download(await buildSirCardGLB(bake,looks),'HairLab-Sisir-cards.glb','model/gltf-binary');$('sirCardMessage').textContent='Exported separate baked meshes with colour/cutout and roughness.';});
 for(const [id,textured] of [['sirCardNOM',true],['sirCardNOMGeometry',false]])$(id).onclick=()=>transaction(async()=>{downloadNomad(await buildSirCardNOM(bake,looks,{textured}),'HairLab-Sisir-cards.nom');$('sirCardMessage').textContent='Exported separate editable original tri/quad meshes'+(textured?' with colour and binary opacity.':' (no textures).');});
 new MutationObserver(change).observe(document.body,{attributes:true,attributeFilter:['data-workspace','data-workflow-page']});
 status();return {get hasCards(){return !!bake;},group};
}
