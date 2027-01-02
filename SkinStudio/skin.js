import {mountSkinPaint} from './skin-paint.js?v=S2.1';
import {MAP_SHA} from './asset-checks.js?v=S2.1';
import * as T from '../Studio/vendor/three.module.js';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js';
import {createStudioEnvironmentMap} from '../HairLab/studio-environment.js';
import {BRIDGE_DATA} from '../Studio/head-map.js';
import {readArtistSnapshot} from '../Studio/artist-workspace-handoff.js?v=P64.0';
import {loadGeometry,validatePositions,renderArrays,loadMaps,mapFiles,PRESETS} from './skin-core.js?v=S2.1';
import {exportSkinGLB,exportSkinNOM,skinZIP} from './skin-export.js?v=S2.1';
const $=id=>document.getElementById(id),status=t=>{$('status').textContent=t},stage=$('stage'),canvas=$('canvas'),loading=$('loading');
let variant='body',skin='light',eye='brown',g=null,positions=null,source='Neutral GNM v4',maps=null,mat=null,tex=null,mesh=null,env=null,compare=false,relief=false,mapKind='color',serial=0,ready=false;
let mapPreviewURL=null;
const modelCache=new Map(),snapshots=new Map();
const options={normal:.35,roughness:1};
let renderer,scene,camera,controls,key,fill,rim,ambient,paint;
function busy(on,message='Loading…'){loading.hidden=!on;loading.textContent=message;ready=!on;for(const id of ['exportNom','exportGLB','exportZIP'])$(id).disabled=on||!g||!maps;$('latest').disabled=on;$('neutral').disabled=on}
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
async function prepareMaterial(m){
 const entries=await Promise.all(Object.entries(m).filter(([k])=>k!=='height').map(async([k,bytes])=>[k,await colorTexture(bytes,['color','eye','oral'].includes(k))]));const tx=Object.fromEntries(entries);
 const surface=new T.MeshStandardMaterial({map:relief?null:tx.color,normalMap:tx.normal,normalScale:new T.Vector2(options.normal,options.normal),roughnessMap:tx.roughness,roughness:options.roughness,metalness:0,envMapIntensity:.65,side:T.DoubleSide});
 const eyes=new T.MeshStandardMaterial({map:tx.eye,roughness:.26,metalness:0,envMapIntensity:.9});
 const cornea=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.07,transparent:true,opacity:.09,depthWrite:false,metalness:0,clearcoat:1,clearcoatRoughness:.04});
 const oral=new T.MeshStandardMaterial({map:tx.oral,roughness:.4,metalness:0});
 const tongue=new T.MeshStandardMaterial({color:new T.Color().setRGB(.48,.19,.19),roughness:.48,metalness:0});
 return {tx,materials:[surface,eyes,cornea,oral,tongue]};
}
const clayMat=new T.MeshStandardMaterial({color:0xc2a996,roughness:.7,metalness:0,side:T.DoubleSide});
function disposeMaterials(){mat?.forEach(x=>x.dispose());if(tex)Object.values(tex).forEach(x=>x.dispose())}
function changeMaps(prepared){disposeMaterials();mat=prepared.materials;tex=prepared.tx;paint?.reattach();if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat;draw()}
function updateMesh(){
 if(mesh){scene.remove(mesh);mesh.geometry.dispose();}
 const a=renderArrays(g,positions),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(a.positions,3));geo.setAttribute('normal',new T.BufferAttribute(a.normals,3));geo.setAttribute('uv',new T.BufferAttribute(a.uv,2));geo.setIndex(new T.BufferAttribute(a.indices,1));for(const {start,count,materialIndex} of a.drawGroups)geo.addGroup(start,count,materialIndex);
 mesh=new T.Mesh(geo,compare?[clayMat,...mat.slice(1)]:mat);scene.add(mesh);
 const n=g.positions.length/3,q=g.quads.length/4;$('hand').hidden=variant!=='body';$('badge').textContent=n.toLocaleString()+' verts · '+q.toLocaleString()+' canonical quads · '+(skin==='vitruvian'?'4K':'2K')+' skin';
 $('source').textContent=source;$('latest').textContent=variant==='body'?'Use latest Body Studio character':'Use latest Head Studio result';
}
function markButtons(){
 for(const btn of document.querySelectorAll('[data-skin]'))btn.setAttribute('aria-pressed',String(btn.dataset.skin===skin));
 for(const btn of document.querySelectorAll('[data-eye]'))btn.setAttribute('aria-pressed',String(btn.dataset.eye===eye));
 $('bodyView').setAttribute('aria-pressed',String(variant==='body'));$('headView').setAttribute('aria-pressed',String(variant==='head'));
 for(const btn of document.querySelectorAll('[data-map]'))btn.setAttribute('aria-pressed',String(btn.dataset.map===mapKind));
 const files=mapFiles(variant,skin,eye);for(const btn of document.querySelectorAll('[data-map]'))btn.hidden=!files[btn.dataset.map];if(!files[mapKind])mapKind='color';if(mapPreviewURL)URL.revokeObjectURL(mapPreviewURL);mapPreviewURL=null;if(skin==='vitruvian'&&maps?.[mapKind]){mapPreviewURL=URL.createObjectURL(new Blob([maps[mapKind]],{type:'image/png'}));$('mapPreview').src=mapPreviewURL}else $('mapPreview').src='./assets/'+files[mapKind];$('badge').textContent=(g.positions.length/3).toLocaleString()+' verts · '+(skin==='vitruvian'?'4K':'2K')+' skin';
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
 if(!ready&&g)return;if(g&&next!==variant&&paint&&!paint.guardSwitch())return;
 let token=++serial;busy(true,'Preparing canonical '+next+' and skin maps…');
 try{
  const ng=modelCache.get(next)||await loadGeometry(next);modelCache.set(next,ng);
  const renderMap=await loadMaps(next,skin,eye),prepared=await prepareMaterial(renderMap);
  if(token!==serial){prepared.materials.forEach(x=>x.dispose());Object.values(prepared.tx).forEach(x=>x.dispose());return}
  const snap=record||snapshots.get(next);variant=next;g=ng;positions=snap?validatePositions(g,snap.positions):g.positions;
  source=snap?'Snapshot · '+(snap.name||'Current GNM'):'Neutral GNM v4';if(snap)snapshots.set(next,snap);
  maps=renderMap;changeMaps(prepared);updateMesh();markButtons();frame();status('Skin ready. Original GNM topology and UVs preserved.');busy(false);
 }catch(e){if(token!==serial)return;busy(false);status(e.message);if(!g){loading.hidden=false;loading.textContent='Cannot load Skin Studio: '+e.message}}
}
async function changeSkin(nextSkin,nextEye=eye){
 if(!ready)return;if(nextSkin!==skin&&paint&&!paint.guardSwitch())return;
 if(!g)return;let token=++serial;busy(true,'Preparing skin and eye maps…');const old={skin,eye,normal:options.normal};if(skin!==nextSkin)options.normal=nextSkin==='vitruvian'?1:.35;
 try{const newmaps=await loadMaps(variant,nextSkin,nextEye),prepared=await prepareMaterial(newmaps);if(token!==serial){prepared.materials.forEach(x=>x.dispose());Object.values(prepared.tx).forEach(x=>x.dispose());return}skin=nextSkin;eye=nextEye;maps=newmaps;$('normal').value=options.normal;$('normalOut').textContent=Math.round(options.normal*100)+'%';changeMaps(prepared);markButtons();status('Material updated. Character geometry unchanged.');busy(false)}
 catch(e){if(token!==serial)return;skin=old.skin;eye=old.eye;options.normal=old.normal;markButtons();busy(false);status(e.message)}
}
function dl(bytes,name,type){const blob=bytes instanceof Blob?bytes:new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60_000)}
function doExport(kind){if(!ready||!g||!maps)return;const snap={g,positions,maps,options:{...options},variant,skin,eye,serial};busy(true,'Preparing '+kind+'…');setTimeout(async()=>{try{let data;const exportMaps=paint?await paint.bakedMaps(snap.maps):snap.maps;if(serial!==snap.serial||g!==snap.g||positions!==snap.positions)throw Error('Character changed during export; retry.');
 if(kind==='NOM')data=exportSkinNOM(snap.g,snap.positions,exportMaps,snap.options);else if(kind==='GLB')data=exportSkinGLB(snap.g,snap.positions,exportMaps,snap.options);else data=skinZIP(snap.variant,snap.skin,snap.eye,exportMaps,{...snap.options,colorEditsBaked:exportMaps!==snap.maps});
 dl(data,'SkinStudio-'+snap.variant+'-'+snap.skin+'.'+kind.toLowerCase(),kind==='NOM'?'application/x-nomad-sculpt':kind==='GLB'?'model/gltf-binary':'application/zip');
 status(kind+' exported · '+((data.byteLength||data.size)/1048576).toFixed(2)+' MiB. '+(kind==='ZIP'?'All compatible region maps and manifest.':'Baked evaluated character with separate anatomy materials.'));}catch(e){if(serial===snap.serial)status('Export refused: '+e.message)}finally{if(serial===snap.serial)busy(false)}},30)}
$('bodyView').onclick=()=>switchVariant('body');$('headView').onclick=()=>switchVariant('head');
$('latest').onclick=async()=>{const requested=variant,token=serial;try{const snap=await readArtistSnapshot('skin-'+requested);if(requested!==variant||token!==serial)return;validatePositions(g,snap.positions);snapshots.set(requested,snap);positions=snap.positions;source='Snapshot · '+(snap.name||'Current GNM');updateMesh();frame();status('Loaded your explicit latest '+variant+' snapshot. No original project was changed.')}catch(e){status(e.message)}};
$('neutral').onclick=()=>{if(!g)return;snapshots.delete(variant);positions=g.positions;source='Neutral GNM v4';updateMesh();frame();status('Neutral geometry restored. Saved studio snapshot remains available.')};
for(const b of document.querySelectorAll('[data-skin]'))b.onclick=()=>changeSkin(b.dataset.skin);
for(const b of document.querySelectorAll('[data-eye]'))b.onclick=()=>changeSkin(skin,b.dataset.eye);
for(const b of document.querySelectorAll('[data-map]'))b.onclick=()=>{mapKind=b.dataset.map;markButtons()};
$('normal').oninput=e=>{options.normal=+e.target.value;$('normalOut').textContent=Math.round(options.normal*100)+'%';mat?.[0].normalScale.set(options.normal,options.normal);draw()};
$('roughness').oninput=e=>{options.roughness=+e.target.value;$('roughnessOut').textContent=Math.round(options.roughness*100)+'%';if(mat)mat[0].roughness=options.roughness;draw()};
$('lighting').onchange=e=>light(e.target.value);
$('front').onclick=()=>frame([0,0,1]);$('side').onclick=()=>frame([1,0,0]);$('back').onclick=()=>frame([0,0,-1]);$('threeq').onclick=()=>frame([.8,.08,1]);$('face').onclick=()=>frame([0,0,1],'head');$('hand').onclick=()=>frame([.25,.12,1],'hand');$('frame').onclick=()=>frame();
$('relief').onclick=()=>{relief=!relief;compare=false;$('clay').setAttribute('aria-pressed','false');$('relief').setAttribute('aria-pressed',String(relief));if(mat){mat[0].map=relief?null:(paint?.colorTexture()||tex.color);mat[0].needsUpdate=true;mesh.material=mat;}draw()};
$('clay').onclick=()=>{compare=!compare;$('clay').setAttribute('aria-pressed',String(compare));if(mesh)mesh.material=compare?[clayMat,...mat.slice(1)]:mat;draw()};
$('togglePanel').onclick=()=>{const hidden=document.querySelector('main').classList.toggle('hide-panel');$('togglePanel').setAttribute('aria-pressed',String(!hidden));requestAnimationFrame(()=>frame())};
$('exportNom').onclick=()=>doExport('NOM');$('exportGLB').onclick=()=>doExport('GLB');$('exportZIP').onclick=()=>doExport('ZIP');
try{init();paint=mountSkinPaint({T,element:renderer.domElement,getMesh:()=>mesh,getCamera:()=>camera,getMaterial:()=>mat?.[0],getImage:()=>tex?.color?.image,getBaseTexture:()=>tex?.color,isRelief:()=>relief,getSourceKey:()=>variant+':'+skin+':'+MAP_SHA[mapFiles(variant,skin,eye).color],isReady:()=>ready,draw,status,mount:$('exportNom').closest('section')});light('softbox');switchVariant('body')}catch(e){status('WebGL preview unavailable: '+e.message);loading.textContent='This device could not create the WebGL preview.'}
