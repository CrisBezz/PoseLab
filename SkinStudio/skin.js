import {mountDonorImport} from './donor-import.js?v=S6.0';
import {mountUVGuide} from './uv-guide.js?v=S4.0';
import {transferMakeHuman,loadMakeHumanExample} from './makehuman-transfer.js?v=S4.0';
import {readSkinMaterial,verifyMaterial,mapSourceKey,atlasSize} from './skin-material.js?v=S6.0';
import {mountSkinPaint,validateMaterialEdits} from './skin-paint.js?v=S3.0';
import {MAP_SHA} from './asset-checks.js?v=S2.2';
import * as T from '../Studio/vendor/three.module.js';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js';
import {createStudioEnvironmentMap} from '../HairLab/studio-environment.js';
import {BRIDGE_DATA} from '../Studio/head-map.js';
import {readArtistSnapshot} from '../Studio/artist-workspace-handoff.js?v=P64.0';
import {loadGeometry,validatePositions,renderArrays,loadMaps,loadMapBytes,mapFiles,PRESETS,hex,validatePNG} from './skin-core.js?v=S2.2';
import {exportSkinGLB,exportSkinNOM,skinZIP} from './skin-export.js?v=S6.0';
const $=id=>document.getElementById(id),status=t=>{$('status').textContent=t},stage=$('stage'),canvas=$('canvas'),loading=$('loading');
let uvGuide=null;
let variant='body',skin='light',eye='brown',g=null,positions=null,source='Neutral GNM v4',maps=null,mat=null,tex=null,mesh=null,env=null,compare=false,relief=false,mapKind='color',serial=0,ready=false;
let previewState=null,donorExample=null,customTransfer=null;
let originalFactors={normal:.35,roughness:1};
let mapPreviewURL=null,reviewURL=null,draft=null,customKey=null,customRoughKey=null,originalPreset='light',importSerial=0;
const modelCache=new Map(),snapshots=new Map(),downloadURLs=new Set();
const options={normal:.35,roughness:1};
let renderer,scene,camera,controls,key,fill,rim,ambient,paint;
function syncAvailability(){for(const id of ['exportNom','exportGLB','exportZIP','exportEditable'])$(id).disabled=!ready||!!previewState||!g||!maps;$('latest').disabled=!ready||!!previewState;$('neutral').disabled=!ready||!!previewState;for(const id of ['relief','clay','normal','roughness'])$(id).disabled=!!previewState;uvGuide?.sync()}
function busy(on,message='Loading…'){loading.hidden=!on;loading.textContent=message;ready=!on;syncAvailability()}
function draw(){if(!renderer||!camera)return;renderer.render(scene,camera)}
function init(){
 renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;canvas.append(renderer.domElement);
 scene=new T.Scene();scene.background=new T.Color(0x282f39);camera=new T.PerspectiveCamera(38,1,.001,100);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.enablePan=true;controls.enableZoom=true;controls.target.set(0,.8,0);controls.addEventListener('change',draw);controls.maxDistance=20;controls.minDistance=.04;
 ambient=new T.HemisphereLight(0xfff6ef,0x718092,.58);scene.add(ambient);
 key=new T.DirectionalLight(0xfff0dc,1.8);key.position.set(-2,3,4);scene.add(key);
 fill=new T.DirectionalLight(0xc8e0ff,.72);fill.position.set(2,1.2,3);scene.add(fill);
 rim=new T.DirectionalLight(0xf7e1cc,.75);rim.position.set(.5,2,-3);scene.add(rim);
 new ResizeObserver(()=>{const r=canvas.getBoundingClientRect();if(r.width&&r.height){renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();draw()}}).observe(canvas);
}
function light(name){if(!renderer)return;const grazing=name==='grazing';key.position.set(...(grazing?[-4,.4,1]:[-2,3,4]));key.intensity=grazing?2.7:1.8;fill.intensity=grazing?.15:.72;rim.intensity=grazing?.1:.75;ambient.intensity=grazing?.11:.58;try{if(grazing){scene.environment=null}else{const n=createStudioEnvironmentMap(renderer,name);scene.environment=n.texture;env?.dispose();env=n}draw()}catch(e){status('Studio environment unavailable on this device. Direct lighting remains active.');}}
function colorTexture(bytes,color){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));const im=new Image();im.onload=()=>{URL.revokeObjectURL(url);const t=new T.Texture(im);if(color)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;resolve(t)};im.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Texture image decode failed.'))};im.src=url})}
async function prepareMaterial(m,checked=false,factors=options){
 const tx={};
 try{
  for(const [k,bytes] of Object.entries(m))if(k!=='height')tx[k]=await colorTexture(bytes,['color','eye','oral'].includes(k));
  if(checked){
   // Decode every supplied image before commit, validating opaque colour and
   // matching scalar roughness channels in strips to avoid a second 4K readback.
   for(const k of ['color','normal','roughness','eye','oral']){
    const image=tx[k].image,n=image.naturalWidth;
    if(n!==atlasSize(m[k])||image.naturalHeight!==n)throw Error('Cannot decode '+k+' at expected dimensions.');
    // RGB/greyscale without tRNS has no alpha; only scalar roughness or RGBA needs pixel readback.
    if(m[k][25]!==6&&(k!=='roughness'||m[k][25]===0))continue;
    const c=document.createElement('canvas');c.width=n;c.height=64;const ctx=c.getContext('2d',{willReadFrequently:true});
    for(let y=0;y<n;y+=64){const h=Math.min(64,n-y);ctx.clearRect(0,0,n,64);ctx.drawImage(image,0,y,n,h,0,0,n,h);const pixels=ctx.getImageData(0,0,n,h).data;
     for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]!==255)throw Error(k+' texture must be opaque.');if(k==='roughness'&&(pixels[i]!==pixels[i+1]||pixels[i]!==pixels[i+2]))throw Error('Roughness PNG must use a single greyscale value in all channels.')}
    }c.width=c.height=1;
   }
   if(m.height){const h=await colorTexture(m.height,false);try{if(h.image.naturalWidth!==atlasSize(m.height)||h.image.naturalHeight!==atlasSize(m.height))throw Error('Height decode failed.')}finally{h.dispose();h.image=null}}
  }
 }catch(e){Object.values(tx).forEach(t=>t.dispose());throw e}
 const surface=new T.MeshStandardMaterial({map:relief?null:tx.color,normalMap:tx.normal,normalScale:new T.Vector2(factors.normal,factors.normal),roughnessMap:tx.roughness,roughness:factors.roughness,metalness:0,envMapIntensity:.65,side:T.DoubleSide});
 const eyes=new T.MeshStandardMaterial({map:tx.eye,roughness:.26,metalness:0,envMapIntensity:.9});
 const cornea=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.07,transparent:true,opacity:.09,depthWrite:false,metalness:0,clearcoat:1,clearcoatRoughness:.04});
 const oral=new T.MeshStandardMaterial({map:tx.oral,roughness:.4,metalness:0});
 const tongue=new T.MeshStandardMaterial({color:new T.Color().setRGB(.48,.19,.19),roughness:.48,metalness:0});
 return {tx,materials:[surface,eyes,cornea,oral,tongue]};
}
const clayMat=new T.MeshStandardMaterial({color:0xc2a996,roughness:.7,metalness:0,side:T.DoubleSide});
function disposeMaterials(){mat?.forEach(x=>x.dispose());if(tex)Object.values(tex).forEach(x=>{x.dispose();x.image=null})}
function changeMaps(prepared){disposeMaterials();mat=prepared.materials;tex=prepared.tx;paint?.reattach();if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat;draw()}
function updateMesh(){
 if(mesh){scene.remove(mesh);mesh.geometry.dispose();}
 const a=renderArrays(g,positions),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(a.positions,3));geo.setAttribute('normal',new T.BufferAttribute(a.normals,3));geo.setAttribute('uv',new T.BufferAttribute(a.uv,2));geo.setIndex(new T.BufferAttribute(a.indices,1));for(const {start,count,materialIndex} of a.drawGroups)geo.addGroup(start,count,materialIndex);
 mesh=new T.Mesh(geo,compare?[clayMat,...mat.slice(1)]:mat);scene.add(mesh);
 const n=g.positions.length/3,q=g.quads.length/4;$('hand').hidden=variant!=='body';$('badge').textContent=n.toLocaleString()+' verts · '+q.toLocaleString()+' canonical quads · '+(maps?atlasSize(maps.color)/1024+'K':'')+' skin';
 $('source').textContent=source;$('latest').textContent=variant==='body'?'Use latest Body Studio character':'Use latest Head Studio result';
}
function markButtons(){
 for(const btn of document.querySelectorAll('[data-skin]'))btn.setAttribute('aria-pressed',String(btn.dataset.skin===skin));
 for(const btn of document.querySelectorAll('[data-eye]'))btn.setAttribute('aria-pressed',String(btn.dataset.eye===eye));
 $('bodyView').setAttribute('aria-pressed',String(variant==='body'));$('headView').setAttribute('aria-pressed',String(variant==='head'));
 for(const btn of document.querySelectorAll('[data-map]'))btn.setAttribute('aria-pressed',String(btn.dataset.map===mapKind));
 $('customVariant').textContent=variant==='body'?'Body':'Head';$('donorVariant').textContent=variant==='body'?'Body':'Head';$('resetCustom').hidden=skin!=='custom';for(const btn of document.querySelectorAll('[data-map]'))btn.hidden=!maps?.[btn.dataset.map];if(!maps?.[mapKind])mapKind='color';if(mapPreviewURL)URL.revokeObjectURL(mapPreviewURL);mapPreviewURL=null;if(maps?.[mapKind]){mapPreviewURL=URL.createObjectURL(new Blob([maps[mapKind]],{type:'image/png'}));$('mapPreview').src=mapPreviewURL};$('badge').textContent=(g.positions.length/3).toLocaleString()+' verts · '+(skin==='custom'?'Custom · ':'')+(maps?atlasSize(maps.color)/1024+'K':'')+' skin';
 uvGuide?.sync();
}
function frame(direction=[0,0,1],focus='all'){
 if(!g||!mesh)return;
 const box=new T.Box3();if(focus==='head'&&variant==='body'){const b=Uint8Array.from(atob(BRIDGE_DATA.map),c=>c.charCodeAt(0)),ids=new Uint16Array(b.buffer);for(const i of ids)box.expandByPoint(new T.Vector3().fromArray(positions,i*3))}
 else if(focus==='hand'&&variant==='body'){for(let i=0;i<g.positions.length;i+=3){if(g.positions[i]>.49&&g.positions[i+1]<1.12)box.expandByPoint(new T.Vector3().fromArray(positions,i))}}
 else box.setFromBufferAttribute(mesh.geometry.attributes.position);
 const center=box.getCenter(new T.Vector3()),sz=box.getSize(new T.Vector3()),vert=Math.max(sz.y,.06),width=Math.max(sz.x,sz.z,.06);
 const distance=Math.max(vert/(2*Math.tan(camera.fov*Math.PI/360)),width/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(camera.aspect,.3)))*1.22+sz.z*.6;
 controls.target.copy(center);camera.position.copy(center).add(new T.Vector3(...direction).normalize().multiplyScalar(distance));camera.near=Math.max(.001,distance/2000);camera.far=Math.max(20,distance*8);camera.updateProjectionMatrix();controls.update();draw();
}
async function switchVariant(next,record=null){
 if(!ready&&g)return;if(g&&next===variant)return;if(g&&next!==variant&&paint&&!paint.guardSwitch())return;if(skin==='custom'&&!confirm('This custom material belongs to the current GNM atlas. Save its ZIP first if needed. Switch to the other model and restore the original preset?'))return;cancelReview();$('confirmUV').checked=false;for(const id of ['importColor','importNormal','importRoughness','importHeight'])$(id).value='';
 let token=++serial;const oldOptions={...options};busy(true,'Preparing canonical '+next+' and skin maps…');
 try{
  const ng=modelCache.get(next)||await loadGeometry(next);modelCache.set(next,ng);
  const chosen=skin==='custom'?originalPreset:skin;if(skin==='custom')Object.assign(options,originalFactors);const renderMap=await loadMaps(next,chosen,eye),prepared=await prepareMaterial(renderMap);
  if(token!==serial){prepared.materials.forEach(x=>x.dispose());Object.values(prepared.tx).forEach(x=>x.dispose());return}
  const snap=record||snapshots.get(next);variant=next;skin=chosen;customKey=null;customRoughKey=null;customTransfer=null;g=ng;positions=snap?validatePositions(g,snap.positions):g.positions;
  source=snap?'Snapshot · '+(snap.name||'Current GNM'):'Neutral GNM v4';if(snap)snapshots.set(next,snap);
  maps=renderMap;$('normal').value=options.normal;$('normalOut').textContent=Math.round(options.normal*100)+'%';$('roughness').value=options.roughness;$('roughnessOut').textContent=Math.round(options.roughness*100)+'%';changeMaps(prepared);updateMesh();markButtons();frame();status('Skin ready. Original GNM topology and UVs preserved.');busy(false);
 }catch(e){if(token!==serial)return;Object.assign(options,oldOptions);busy(false);status(e.message);if(!g){loading.hidden=false;loading.textContent='Cannot load Skin Studio: '+e.message}}
}
async function checkedEye(nextEye){const name='eye-'+nextEye+'.png',bytes=await loadMapBytes(name);validatePNG(bytes,512);if(await hex(bytes)!==MAP_SHA[name])throw Error('Eye map checksum mismatch.');return bytes}
async function changeSkin(nextSkin,nextEye=eye){
 if(!ready)return;if(nextSkin!==skin&&paint&&!paint.guardSwitch())return;cancelReview();
 if(!g)return;let token=++serial;busy(true,'Preparing skin and eye maps…');const old={skin,eye,...options};if(skin!==nextSkin){if(skin==='custom'&&nextSkin===originalPreset)Object.assign(options,originalFactors);else{options.normal=nextSkin==='vitruvian'?1:.35;if(skin==='custom')options.roughness=1}}
 try{const newmaps=nextSkin==='custom'?{...maps,eye:await checkedEye(nextEye)}:await loadMaps(variant,nextSkin,nextEye),prepared=await prepareMaterial(newmaps);if(token!==serial){prepared.materials.forEach(x=>x.dispose());Object.values(prepared.tx).forEach(x=>x.dispose());return}skin=nextSkin;if(skin!=='custom'){originalPreset=skin;customKey=null;customRoughKey=null;customTransfer=null;}eye=nextEye;maps=newmaps;$('normal').value=options.normal;$('normalOut').textContent=Math.round(options.normal*100)+'%';$('roughness').value=options.roughness;$('roughnessOut').textContent=Math.round(options.roughness*100)+'%';changeMaps(prepared);markButtons();status('Material updated. Character geometry unchanged.');busy(false)}
 catch(e){if(token!==serial)return;skin=old.skin;eye=old.eye;options.normal=old.normal;options.roughness=old.roughness;markButtons();busy(false);status(e.message)}
}
function dl(bytes,name,type){const blob=bytes instanceof Blob?bytes:new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');
 // Keep the newest two downloads available for Safari's Files handoff, but
 // never retain an unbounded series of 50–100 MiB archive object URLs.
 const revoke=u=>{downloadURLs.delete(u);URL.revokeObjectURL(u)};
 downloadURLs.add(url);while(downloadURLs.size>2)revoke(downloadURLs.values().next().value);
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>revoke(url),60_000)
}
function doExport(kind){if(!ready||previewState||!g||!maps)return;const snap={g,positions,maps,options:{...options},variant,skin,eye,serial,transfer:customTransfer};busy(true,'Preparing '+kind+'…');setTimeout(async()=>{try{let data;const exportMaps=paint?await paint.bakedMaps(snap.maps):snap.maps;if(serial!==snap.serial||g!==snap.g||positions!==snap.positions)throw Error('Character changed during export; retry.');
 if(kind==='NOM')data=exportSkinNOM(snap.g,snap.positions,exportMaps,snap.options);else if(kind==='GLB')data=exportSkinGLB(snap.g,snap.positions,exportMaps,snap.options);else data=skinZIP(snap.variant,snap.skin,snap.eye,exportMaps,{...snap.options,colorEditsBaked:exportMaps.color!==snap.maps.color,roughnessEditsBaked:exportMaps.roughness!==snap.maps.roughness},null,snap.transfer);
 dl(data,'SkinStudio-'+snap.variant+'-'+snap.skin+'.'+kind.toLowerCase(),kind==='NOM'?'application/x-nomad-sculpt':kind==='GLB'?'model/gltf-binary':'application/zip');
 status(kind+' exported · '+((data.byteLength||data.size)/1048576).toFixed(2)+' MiB. '+(kind==='ZIP'?'All compatible region maps and manifest.':'Baked evaluated character with separate anatomy materials.'));}catch(e){if(serial===snap.serial)status('Export refused: '+e.message)}finally{if(serial===snap.serial)busy(false)}},30)}
function disposePrepared(prepared,pendingLayers){prepared?.materials.forEach(x=>x.dispose());Object.values(prepared?.tx||{}).forEach(x=>{x.dispose();x.image=null});for(const p of Object.values(pendingLayers||{})){p.layer.release();p.texture?.dispose()}}
function cancelReview(){
 importSerial++;draft=null;if(previewState){const p=previewState;previewState=null;if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat;disposePrepared(p.prepared,p.pendingLayers);$('badge').textContent=p.badge;draw()}
 if(reviewURL)URL.revokeObjectURL(reviewURL);reviewURL=null;$('materialReview').hidden=true;$('reviewColorPreview').removeAttribute('src');$('previewApply').disabled=true;$('previewOnModel').disabled=true;$('previewOnModel').textContent='Preview on model';syncAvailability()
}
async function review(result,token,nextVariant){
 const keys={color:await mapSourceKey(nextVariant,result.maps),roughness:nextVariant+':custom:roughness:'+await hex(result.maps.roughness)};result.validatedEdits=validateMaterialEdits(result.edits,keys,atlasSize(result.maps.color));
 if(token!==importSerial||nextVariant!==variant||!ready)throw Error('Character or map selection changed during review.');
 draft={...result,variant};reviewURL=URL.createObjectURL(new Blob([result.maps.color],{type:'image/png'}));$('reviewColorPreview').src=reviewURL;
 $('materialReviewInfo').textContent=result.label+' · '+atlasSize(result.maps.color)+'px · Colour / OpenGL normal / roughness'+(result.maps.height?' / 16-bit height':'')+' · '+variant+' UV'+(result.validatedEdits?' · editable paint layers included':'')+'. Review then Apply.';
 $('materialReview').hidden=false;$('previewApply').disabled=false;$('previewOnModel').disabled=false;status('Validated material ready for review. Current skin unchanged.');
}
async function readMapFile(file){if(!file||file.size>32*1048576)throw Error('Each map must be a PNG up to 32 MiB.');return new Uint8Array(await file.arrayBuffer())}
$('openMaterialZIP').onclick=()=>{if(ready)$('materialZIP').click()};
$('materialZIP').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file||!ready)return;
 cancelReview();const token=importSerial,nextVariant=variant;status('Validating local Skin Studio ZIP…');
 try{if(file.size>192*1048576)throw Error('Skin ZIP cannot exceed 192 MiB.');await review(readSkinMaterial(new Uint8Array(await file.arrayBuffer()),nextVariant),token,nextVariant)}catch(e){if(token===importSerial)status('Import refused: '+e.message)}
};
$('reviewMaps').onclick=async()=>{
 if(!ready)return;cancelReview();const token=importSerial,nextVariant=variant,files=['Color','Normal','Roughness','Height'].map(k=>$('import'+k).files?.[0]);
 try{if(!$('confirmUV').checked)throw Error('Confirm the maps use this Body/Head GNM atlas.');if(files.slice(0,3).some(f=>!f))throw Error('Choose colour, normal and roughness PNGs.');
  status('Validating local PNG maps…');const result={color:await readMapFile(files[0]),normal:await readMapFile(files[1]),roughness:await readMapFile(files[2]),eye:maps.eye,oral:maps.oral};if(files[3])result.height=await readMapFile(files[3]);
  await review({maps:verifyMaterial(result),factors:{normal:1,roughness:1},eye,label:'Your local GNM maps'},token,nextVariant)
 }catch(e){if(token===importSerial)status('Import refused: '+e.message)}
};
for(const id of ['importColor','importNormal','importRoughness','importHeight','confirmUV'])$(id).onchange=cancelReview;
$('donorColor').onchange=()=>{cancelReview();donorExample=null;$('confirmDonor').checked=false;$('donorSelected').textContent=$('donorColor').files?.[0]?.name||'Choose a square 2K or 4K donor colour image.'};
for(const id of ['donorRoughness','donorDetail','confirmDonor'])$(id).onchange=cancelReview;
$('donorExample').onclick=async()=>{if(!ready)return;cancelReview();const token=importSerial;status('Loading genuine local MakeHuman donor example…');try{const example=await loadMakeHumanExample();if(token!==importSerial)return;donorExample=example;$('donorColor').value='';$('donorSelected').textContent=example.name+' · exact CC0 sample';$('confirmDonor').checked=true;status('MakeHuman source example selected. Transfer to '+variant+' when ready.')}catch(e){if(token===importSerial)status(e.message)}};
$('donorExampleSave').onclick=async()=>{if(!ready||previewState)return;try{const example=await loadMakeHumanExample();dl(example.bytes,example.name,'image/png');status('Original CC0 MakeHuman source PNG downloaded.')}catch(e){status(e.message)}};
$('transferDonor').onclick=async()=>{
 if(!ready||!g||!maps)return;cancelReview();const token=importSerial,nextVariant=variant,detail=$('donorDetail').value,sourceFile=$('donorColor').files?.[0],roughFile=$('donorRoughness').files?.[0],current=maps,selectedExample=donorExample;let holding=false;
 try{if(!$('confirmDonor').checked)throw Error('Confirm your images use the exact MakeHuman standard base UV layout.');if(!sourceFile&&!selectedExample)throw Error('Choose a donor colour PNG or use the genuine example.');
  busy(true,'Preparing donor transfer…');holding=true;const input=selectedExample?selectedExample.bytes:await readMapFile(sourceFile),rough=roughFile?await readMapFile(roughFile):null;
  const result=await transferMakeHuman(nextVariant,input,rough,detail,current,t=>{loading.textContent=t;status(t)});
  if(token!==importSerial||nextVariant!==variant)throw Error('Donor selection or character changed; retry.');
  busy(false);holding=false;const info=result.info,transfer={format:'makehuman-gnm-v1',variant:nextVariant,sourceSize:result.sourceSize,targetSize:2048,detail,roughness:rough?'donor':detail==='retain'?'retained':'flat',coverageTexels:info.coverageTexels,p95mm:info.stats.projected_distance_p95_mm};
  $('customMaterial').open=true;
  await review({maps:verifyMaterial(result.maps),factors:{normal:detail==='retain'?options.normal:1,roughness:detail==='retain'&&!rough?options.roughness:1},eye,transfer,label:'MakeHuman donor → '+nextVariant+' · '+info.coverageTexels.toLocaleString()+' skin texels · '+info.stats.projected_distance_p95_mm.toFixed(1)+'mm p95 projection'},token,nextVariant);
  $('materialReview').scrollIntoView({block:'nearest'});
 }catch(e){if(token===importSerial)status('Transfer refused: '+e.message)}finally{if(holding)busy(false)}
};
$('previewOnModel').onclick=async()=>{
 if(!draft||!ready||previewState||draft.variant!==variant)return;if(paint&&!paint.guardSwitch())return;
 const selected=draft;let prepared=null,pendingLayers=null;busy(true,'Preparing private material preview…');
 try{prepared=await prepareMaterial(selected.maps,true,selected.factors);pendingLayers=paint.prepareLayers(selected.validatedEdits,prepared.tx);if(draft!==selected)throw Error('Material selection changed.');
  prepared.materials[0].map=pendingLayers.color?.texture||prepared.tx.color;if(pendingLayers.roughness)prepared.materials[0].roughnessMap=pendingLayers.roughness.texture;prepared.materials[0].needsUpdate=true;
  previewState={selected,prepared,pendingLayers,badge:$('badge').textContent};mesh.material=prepared.materials;$('badge').textContent='PRIVATE PREVIEW · Apply or Cancel';$('previewOnModel').disabled=true;$('previewOnModel').textContent='Previewing on model';draw();status('Private material preview. Rotate or zoom to inspect, then Apply or Cancel.');
 }catch(e){if(previewState?.selected===selected){previewState=null;if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat}disposePrepared(prepared,pendingLayers);status('Preview refused: '+e.message)}finally{busy(false)}
};
$('previewCancel').onclick=()=>{cancelReview();status('Import cancelled. Original material unchanged.')};
$('previewApply').onclick=async()=>{
 if(!draft||!ready||draft.variant!==variant)return;
 if(paint&&!paint.guardSwitch())return;
 const selected=draft,token=++serial,old={...options};let prepared=null,pendingLayers=null,committed=false;busy(true,'Decoding and applying reviewed material…');
 try{Object.assign(options,selected.factors);const key=await mapSourceKey(variant,selected.maps),roughKey=variant+':custom:roughness:'+await hex(selected.maps.roughness);if(previewState?.selected===selected){({prepared,pendingLayers}=previewState);previewState=null}else{prepared=await prepareMaterial(selected.maps,true);pendingLayers=paint.prepareLayers(selected.validatedEdits,prepared.tx);}
  if(serial!==token||draft!==selected)throw Error('Material review changed; retry.');
  if(skin!=='custom'){originalPreset=skin;originalFactors=old;}skin='custom';customKey=key;customRoughKey=roughKey;customTransfer=selected.transfer||null;eye=selected.eye;maps=selected.maps;
  $('normal').value=options.normal;$('normalOut').textContent=Math.round(options.normal*100)+'%';$('roughness').value=options.roughness;$('roughnessOut').textContent=Math.round(options.roughness*100)+'%';
  prepared.materials[0].map=relief?null:prepared.tx.color;changeMaps(prepared);paint.installLayers(pendingLayers);committed=true;markButtons();cancelReview();for(const id of ['importColor','importNormal','importRoughness','importHeight'])$(id).value='';$('confirmUV').checked=false;status('Custom GNM skin applied. Save texture maps ZIP to reopen this material from Files.');
 }catch(e){if(!committed){if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat;disposePrepared(prepared,pendingLayers);draw()}Object.assign(options,old);status('Import refused: '+e.message)}finally{busy(false)}
};
$('resetCustom').onclick=()=>changeSkin(originalPreset);
$('bodyView').onclick=()=>switchVariant('body');$('headView').onclick=()=>switchVariant('head');
$('latest').onclick=async()=>{const requested=variant,token=serial;try{const snap=await readArtistSnapshot('skin-'+requested);if(requested!==variant||token!==serial)return;validatePositions(g,snap.positions);snapshots.set(requested,snap);positions=snap.positions;source='Snapshot · '+(snap.name||'Current GNM');updateMesh();frame();status('Loaded your explicit latest '+variant+' snapshot. No original project was changed.')}catch(e){status(e.message)}};
$('neutral').onclick=()=>{if(!g)return;snapshots.delete(variant);positions=g.positions;source='Neutral GNM v4';updateMesh();frame();status('Neutral geometry restored. Saved studio snapshot remains available.')};
for(const b of document.querySelectorAll('[data-skin]'))b.onclick=()=>changeSkin(b.dataset.skin);
for(const b of document.querySelectorAll('[data-eye]'))b.onclick=()=>changeSkin(skin,b.dataset.eye);
for(const b of document.querySelectorAll('[data-map]'))b.onclick=()=>{if(!ready||!g||previewState)return;mapKind=b.dataset.map;markButtons()};
$('normal').oninput=e=>{if(!ready||previewState){e.target.value=options.normal;return}options.normal=+e.target.value;$('normalOut').textContent=Math.round(options.normal*100)+'%';mat?.[0].normalScale.set(options.normal,options.normal);draw()};
$('roughness').oninput=e=>{if(!ready||previewState){e.target.value=options.roughness;return}options.roughness=+e.target.value;$('roughnessOut').textContent=Math.round(options.roughness*100)+'%';if(mat)mat[0].roughness=options.roughness;draw()};
$('lighting').onchange=e=>light(e.target.value);
$('front').onclick=()=>frame([0,0,1]);$('side').onclick=()=>frame([1,0,0]);$('back').onclick=()=>frame([0,0,-1]);$('threeq').onclick=()=>frame([.8,.08,1]);$('face').onclick=()=>frame([0,0,1],'head');$('hand').onclick=()=>frame([.25,.12,1],'hand');$('frame').onclick=()=>frame();
$('relief').onclick=()=>{if(previewState)return;relief=!relief;compare=false;$('clay').setAttribute('aria-pressed','false');$('relief').setAttribute('aria-pressed',String(relief));if(mat){mat[0].map=relief?null:(paint?.colorTexture()||tex.color);mat[0].needsUpdate=true;mesh.material=mat;}draw()};
$('clay').onclick=()=>{if(previewState)return;compare=!compare;$('clay').setAttribute('aria-pressed',String(compare));if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat;draw()};
$('togglePanel').onclick=()=>{const hidden=document.querySelector('main').classList.toggle('hide-panel');$('togglePanel').setAttribute('aria-pressed',String(!hidden));requestAnimationFrame(()=>frame())};
$('exportEditable').onclick=async()=>{
 if(!ready||previewState||!maps)return;const token=serial,snapMaps=maps,v=variant,preset=skin,e=eye,factors={...options};busy(true,'Saving editable skin material…');
 try{const keys={color:await mapSourceKey(v,snapMaps),roughness:v+':custom:roughness:'+await hex(snapMaps.roughness)},edits=paint.snapshot(keys);
  if(serial!==token||maps!==snapMaps)throw Error('Material changed; retry.');
  const data=skinZIP(v,preset,e,snapMaps,{...factors,editableLayers:true},edits,customTransfer);dl(data,'SkinStudio-'+v+'-editable.zip','application/zip');status('Editable material ZIP saved: original maps and independent paint journals, no browser storage required.');
 }catch(e){status('Export refused: '+e.message)}finally{busy(false)}
};
$('exportNom').onclick=()=>doExport('NOM');$('exportGLB').onclick=()=>doExport('GLB');$('exportZIP').onclick=()=>doExport('ZIP');
uvGuide=mountUVGuide({image:$('mapPreview'),getGeometry:()=>g,getSize:()=>maps?atlasSize(maps.color):2048,isReady:()=>ready&&!previewState,download:dl,status});
try{init();paint=mountSkinPaint({T,element:renderer.domElement,getMesh:()=>mesh,getCamera:()=>camera,getMaterial:()=>mat?.[0],getImage:(channel='color')=>tex?.[channel]?.image,getBaseTexture:(channel='color')=>tex?.[channel],getRoughnessSourceKey:()=>skin==='custom'?customRoughKey:variant+':'+skin+':roughness:'+MAP_SHA[mapFiles(variant,skin,eye).roughness],isRelief:()=>relief,getSourceKey:()=>skin==='custom'?customKey:variant+':'+skin+':'+MAP_SHA[mapFiles(variant,skin,eye).color],isReady:()=>ready&&!previewState,draw,status,mount:$('exportNom').closest('section')});light('softbox');switchVariant('body')}catch(e){status('WebGL preview unavailable: '+e.message);loading.textContent='This device could not create the WebGL preview.'}

mountDonorImport({
 current:()=>ready&&!previewState&&g&&maps?{variant,g,maps,serial}:null,
 status,
 review:async(out,report,c)=>{
  if(!ready||variant!==c.variant||maps!==c.maps||serial!==c.serial){status('Character changed during donor transfer. Retry.');return}
  cancelReview();const token=importSerial,nextVariant=variant;
  const pct=(report.mappedTexels/report.coverageTexels*100).toFixed(1);
  $('customMaterial').open=true;
  try{await review({maps:verifyMaterial(out),factors:{normal:1,roughness:options.roughness},eye,transfer:report,label:'Local donor '+variant+' → GNM · '+pct+'% matched skin · '+report.p95mm.toFixed(1)+'mm p95 · unmatched skin retained'},token,nextVariant);$('materialReview').scrollIntoView({block:'nearest'})}catch(e){status('Donor review refused: '+e.message)}
 }
});
