import * as T from 'three';
import {createPersonalLibrary,LIBRARY_LIMITS} from './personal-library.js?v=H44.0';
import {MODIFIERS,MAX_MODIFIERS,validateModifierStacks,evaluateModifierStacks,readModifierProject} from './modifier-stack.js?v=H42.0';
import {createFibreLOD,applyFibreLOD} from './fibre-lod.js?v=H40.0';
import {createViewportProfile} from './viewport-profile.js?v=H29.0';
import {installInteractionGuard} from './interaction-guard.js?v=H29.0';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js?v=P7.1';
import {parseHeadPack,readHeadHandoff} from '../Studio/head-transfer.js?v=P13.1';
import {importOwnFile} from '../Studio/own-mesh.js?v=P33.0';
import {OWN_HEAD_LIMITS,alignOwnHead,serializeOwnHead,readOwnHead} from './own-head.js?v=H39.0';
import {transplantReference,transplantGuides,assessTransferContacts} from './head-transplant.js?v=H48.0';
import {HEAD_LANDMARKS,validateLandmark} from './head-landmarks.js?v=H48.0';
import {createTouchHistory} from '../Studio/touch-history.js?v=P5.3';
import {ownNOM,ownOBJ} from '../Studio/own-export.js?v=P42.0';
import {buildPosedGLB} from '../Studio/posed-glb.js?v=P10.2';
import {download,downloadNomad} from '../Studio/export.js?v=P6.0';
import {GROUPS,COLORS,MAX_GUIDES,MAX_POINTS,defaultStyle,makeGuide,validateGuide,validateProject,ribbon,mirrorGuide,reRoot,smoothGuide,deformGuide,collectCards} from './cards.js?v=H19.0';
import {defaultAppearance,validateAppearance,renderAtlas,encodeAtlas,validateImportedPixels,atlasUVs,tileFor,alphaAt,HAIR_COLOURS,ATLAS_WIDTH,ATLAS_HEIGHT} from './appearance.js?v=H4.0';
import {buildTexturedHairGLB} from './textured-glb.js?v=H4.0';
import {validateCardMaterials,cardMaterialFor,validateUVRect,validateCardUVRegions,pruneCardUVRegions,assignUVRegions,cardAtlasUVs,collectStyledCards,buildStyledCardGLB,buildStyledCardNOM} from './card-materials.js?v=H43.0';
import {createCardUVEditor} from './card-uv-editor.js?v=H37.0';
import {encodeHairPNG} from './png.js?v=H4.0';
import {textureArchive} from './texture-archive.js?v=H30.0';
import {assignCardTile,createCardTilePicker} from './card-tile-picker.js?v=H37.0';
import {texturedHairNOM,hairCutoutPixels} from '../Studio/hair-nom.js?v=H4.0';
import {writeHairHandoff} from '../Studio/hair-handoff.js?v=H19.0';
import {createHairStudio} from './studio-look.js?v=H19.0';
import {multiGuideWeights,moveWeightedGuide} from './guide-multi-selection.js?v=H29.0';
import {createGuideLockSelection,selectStrokeSamples,scopedPairs} from './guide-lock-selection.js?v=H47.0';
import {pairSymmetricGuides,symmetryDrivers,resampleControlValues,reflectPoint,reflectDelta,reflectedFreeEdit} from './guide-symmetry.js?v=H35.0';
import {guideSoftWeights,moveSoftNodes} from './guide-soft-selection.js?v=H23.0';
import {createWorkflow} from './workflow.js?v=H51.0';
import {STYLE_ZONES,STYLE_COMBINATIONS,defaultComposition,validateSavedComposition,createStyleComposer,createComposerRay} from './make-style.js?v=H52.0';
import {installHairOffline} from './hair-offline.js?v=H54.0';
import {ZONE_THUMBNAILS} from './make-style-thumbnails.js?v=H51.0';
import {COMBINATION_THUMBNAILS} from './make-style-combo-thumbnails.js?v=H52.0';
import {scalpSampleAreas,measureScalpCoverage,repairScalpCoverage} from './scalp-coverage.js?v=H36.0';
import {SCALP_REGIONS,createScalpRegions,fillScalpRegion} from './scalp-regions.js?v=H39.0';
import {settleGuides,spreadGuideContacts,measureSettleCollision,createGuideSimulation} from './guide-settle.js?v=H38.0';
import {precisionDrape,PRECISION_DRAPE_LIMITS} from './precision-drape.js?v=H46.0';
import {shapeGroom} from './groom-shape.js?v=H7.0';
import {generateStrands,validateStrandOptions,validateLayerStrandOverrides,DEFAULT_STRAND_OPTIONS,MAX_STRANDS} from './strands.js?v=H29.0';
import {blenderFibrePlan,buildBlenderFibreMesh,encodeBlenderCurveData} from './blender-fibres.js?v=BL2.0';
import {bakeFibres,fibreBakePlan} from './fibre-bake.js?v=H53.2';
import {buildLiveFibreNOM,liveTubePlan} from './live-fibre-tubes.js?v=H53.2';
import {buildFibreNOM,buildFibreGLB,fibreExportBudget} from './fibre-export.js?v=H54.0';
import {bakeCards,bakeLocks} from './groom-bake.js?v=H19.0';
import {makeStrandPreview,updateStrandLight} from './strand-preview.js?v=H7.0';
import {makeFibreRender,updateFibreRender,DEFAULT_RENDER_SETTINGS,validateRenderSettings} from './fibre-render.js?v=H49.0';
import {validateFibreMaterials,fibreMaterialFor} from './fibre-materials.js?v=H31.0';
import {STARTER_STYLES,buildStarterStyle} from './starter-styles.js?v=H20.0';
import {STARTER_THUMBNAILS} from './starter-thumbnails.js?v=H20.0';
import {createScalpBrush,validateScalpMasks,serializeScalpMasks,maskColors,applyScalpMasks,trimGrowGuide,guideArcLength} from './scalp-masks.js?v=H39.0';
import {createHairSurface,shapeGuides,surfaceCombGuide,constrainCardEdit} from './card-shape.js?v=H19.0';
import {bakeGroomAtlas} from './groom-atlas.js?v=H45.0';
import {parseSirBakeGuides,MAX_SIRBAKE_BYTES} from './sirbake-guides.js?v=H41.0';
import {createSirCardPanel} from './sirbake-card-panel.js?v=H41.0';
import {tieGuides,braidGuides,exportGuidesPLY,parseGuidesPLY} from './special-groom.js?v=H19.0';
import {FACIAL_STYLES,buildFacialStyle} from './facial-groom.js?v=H19.0';
import {bridgeGuides,mirrorBridgeGuides} from './card-bridge.js?v=H19.0';
import {applyLocalGroom,screenGuideWeights} from './local-groom.js?v=H19.0';
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).addEventListener('click',fn),V=a=>new T.Vector3(...a),A=v=>v.toArray(),clone=structuredClone;
const viewport=$('viewport'),scene=new T.Scene();scene.background=new T.Color('#2b323b');
const camera=new T.OrthographicCamera(-.22,.22,.22,-.22,.001,20),renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor('#2b323b');$('canvas').append(renderer.domElement);const canvas=renderer.domElement;installInteractionGuard(viewport,canvas);
const workingLights=[new T.HemisphereLight(0xf5f1e9,0x536173,2.5)];scene.add(workingLights[0]);
for(const [pos,power] of [[[3,4,5],3.2],[[-4,1,-2],2.2]]){const light=new T.DirectionalLight(0xfff4e6,power);light.position.set(...pos);scene.add(light);workingLights.push(light)}
const headMat=new T.MeshStandardMaterial({color:0xaeb8c0,roughness:.79,side:T.DoubleSide}),cardGroup=new T.Group(),lineGroup=new T.Group(),nodeGroup=new T.Group();const strandGroup=new T.Group();scene.add(cardGroup,lineGroup,nodeGroup,strandGroup);
const ray=new T.Raycaster(),ndc=new T.Vector2(),pointer=new Map(),touchHistory=createTouchHistory();
let head=null,headRaw=null,ownHead=null,defaultData=null,referenceData=null,transplantPreview=null,center=new T.Vector3(),bounds=new T.Box3(),headSize=new T.Vector3(),scalpCenter=new T.Vector3(),zoomSpan=.43;
let appearance=defaultAppearance(),atlasPixels=null,atlasTexture=null,atlasKey=null,atlasImported=null;
let guides=[],hidden=[],selected=null,group='Crown',style=defaultStyle(),nextId=1,mode='view',sym=false,history=[],redo=[],gesture=null,touchNav=null,busy=false,dirty=true,wire=false,showGuides=true;
let strandSettings={...DEFAULT_STRAND_OPTIONS},layerOverrides={},groomView='cards',shapePreview=null,groomFrame=0,strandFrame=0,strandBefore=null;
let fibreMaterials={};
let cardMaterials={},cardUVRegions={},newCardUVRegion=null;
let guideOnly=false,softHover=null,detailMapBake=null,detailBundlePending=false;
const lockSelection=createGuideLockSelection();
const lockGuideView=()=>guideOnly||lockSelection.isolated;
const lockBrushTarget=g=>visible(g)&&(lockSelection.enabled?lockSelection.has(g.id):g.group===group);
let modifierStacks={},modifierSource=false,modifierCache=null,modifierDrag=null,modifierFrame=0;
let scalpRegions=null,regionChoice="crown",regionPreview=false,workflow=null;
let composeSession=null,composeTimer=0,composeCache=null,lastComposition=null;
let coveragePreview=false,coverageArea=null,coverageCache=null;
let liveSimulation=null,liveGrab=null,liveTimer=0;
let personalLibrary=null,finishPanelReady=false;
let fitWholeStyle=false,scalpBrush=null,scalpMasks=null,hairSurface=null,shapeOwner='gravity',bridgeFirst=null;
let renderSettings={...DEFAULT_RENDER_SETTINGS},renderTimer=0,renderRevision=0,renderPending=false,lastGroomView='cards';
const groomKnobs=[['groomGravity','gravity',0],['groomStiff','stiffness',.45],['groomLift','rootLift',0],['groomX','combX',0],['groomZ','combZ',0]];
const strandKnobs=[['strandDensity','density'],['strandClump','clump'],['strandLength','lengthVariation'],['strandCurl','curl'],['strandFlyaways','flyaways'],['strandWidth','width']];
function evaluatedGuides(){
 if(!Object.keys(modifierStacks).length)return guides;
 const old=modifierCache;
 if(old&&old.stacks===modifierStacks&&old.source.length===guides.length&&old.source.every((g,i)=>g===guides[i]))return old.result;
 const result=evaluateModifierStacks(guides,modifierStacks);
 modifierCache={source:guides.slice(),stacks:modifierStacks,result};return result;
}
const editingModifierSource=()=>modifierSource||!['view','select'].includes(mode);
const shownGuides=()=>shapePreview??(editingModifierSource()?guides:evaluatedGuides());
const effectiveStrands=()=>({...strandSettings,layerOverrides});
const visibleStrands=(source=shownGuides())=>generateStrands(source.filter(visible),effectiveStrands());
const lockMesh=(source=shownGuides())=>bakeLocks(source,visibleStrands(source),{widthScale:+$('bakeWidth').value,hidden});
const studio=createHairStudio(renderer,scene,workingLights,()=>{dirty=true});
const orbit=new OrbitControls(camera,canvas);orbit.enableDamping=false;orbit.enablePan=true;orbit.enableZoom=true;orbit.minZoom=.25;orbit.maxZoom=12;orbit.touches.ONE=T.TOUCH.ROTATE;orbit.touches.TWO=T.TOUCH.DOLLY_PAN;orbit.enabled=false;orbit.addEventListener('change',()=>{dirty=true;resizeNodes()});
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;const a=w/h;camera.left=-zoomSpan/2*a;camera.right=zoomSpan/2*a;camera.top=zoomSpan/2;camera.bottom=-zoomSpan/2;camera.updateProjectionMatrix();renderer.setSize(w,h,false);resizeNodes();refreshFibreUniforms();dirty=true}
new ResizeObserver(resize).observe(viewport);resize();
const fibreLOD=createFibreLOD();let autoFibreLOD=false;
const viewportProfile=createViewportProfile(r=>{
 $('profileViewport').textContent='Measure viewport speed';
 $('profileResult').textContent=r.label+' · '+r.fps.toFixed(1)+' fps · '+r.p95.toFixed(1)+' ms 95th percentile · '+r.triangles.toLocaleString()+' rendered triangles · '+r.width+' × '+r.height+' pixels. CPU submit '+r.cpu.toFixed(1)+' ms; not GPU timing.';
});
function cancelProfile(reason){if(!viewportProfile.active)return;viewportProfile.cancel();$('profileViewport').textContent='Measure viewport speed';$('profileResult').textContent=reason;}
on('profileViewport',()=>{
 if(viewportProfile.active){cancelProfile('Measurement cancelled.');return}
 if(renderPending||busy||!head||guideOnly||groomView!=='render'||!strandGroup.children.some(m=>m.userData.fibreRender)){ $('profileResult').textContent='Show the finished Fibre Render first.';return}
 viewportProfile.start(renderSettings.quality+' fibres'+(autoFibreLOD?' · fixed current Auto budget':''));$('profileViewport').textContent='Stop measurement';$('profileResult').textContent='Measuring live viewport for about 2 seconds. You can orbit the head.';
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelProfile('Measurement cancelled when the page was hidden.');fibreLOD.idle()}});
function loop(time=performance.now()){
 requestAnimationFrame(loop);
 if(viewportProfile.active&&(renderPending||groomView!=='render'||guideOnly||wire||busy))cancelProfile('Render changed. Measure again when it is ready.');
 if(dirty||viewportProfile.active){
  const lodActive=autoFibreLOD&&!viewportProfile.active&&!renderPending&&!busy&&!document.hidden&&groomView==='render'&&!guideOnly&&!wire&&!coveragePreview&&!(mode==='mask'&&$('maskHideHair').checked)&&!shapePreview&&!!head;
  if(lodActive){fibreLOD.project(viewport.clientHeight*headSize.y*camera.zoom/zoomSpan);updateAutoFibreLOD()}
  const start=performance.now();renderer.render(scene,camera);dirty=false;
  if(viewportProfile.active)viewportProfile.frame(time,performance.now()-start,{triangles:renderer.info.render.triangles,width:canvas.width,height:canvas.height});
  if(lodActive){const before=fibreLOD.level;fibreLOD.frame(time);if(before!==fibreLOD.level)dirty=true}
  else fibreLOD.idle();
 }else fibreLOD.idle();
}loop();
const notify=s=>$('hint').textContent=s;
function fail(e){notify(e?.message||String(e))}
const tilePicker=createCardTilePicker({assign(scope,tile){
 action(()=>{const result=assignCardTile(guides,{scope,selected,group,hidden,tile});guides=result.guides;cardUVRegions=assignUVRegions(cardUVRegions,guides,{scope,selected,group,hidden,rect:null}).regions;if(scope==='selected'&&selected===null)newCardUVRegion=null;
  if(scope==='selected'&&(selected===null||result.count)){if(tile<0)delete style.tile;else style.tile=tile}
  notify((result.count?result.count+' cards':'New guide default')+' · '+(tile<0?'automatic bands':'tile '+(tile+1))+'.');
 });
}});
const uvEditor=createCardUVEditor({assign(scope,rect){
 action(()=>{const result=assignUVRegions(cardUVRegions,guides,{scope,selected,group,hidden,rect});cardUVRegions=result.regions;
  if(scope==='selected'&&selected===null)newCardUVRegion=rect;
  notify((result.count?result.count+' cards':'New guide default')+' · '+(rect?'custom UV region':'original texture bands')+'.');
 });
}});
function syncTilePicker(){tilePicker.sync({guides,style,selected,group,hidden,pixels:atlasPixels,source:$('atlasPreview'),locked:busy||!!shapePreview,regions:cardUVRegions,defaultRect:newCardUVRegion})}
function syncCardUVEditor(){uvEditor.sync({guides,style,selected,group,hidden,pixels:atlasPixels,source:$('atlasPreview'),locked:busy||!!shapePreview,regions:cardUVRegions,defaultRect:newCardUVRegion})}
$('cardTileScope').onchange=syncTilePicker;
$('cardTilePreview').onclick=()=>{if(busy||shapePreview)return;setGroomView('cards')};
function visible(g){return !hidden.includes(g.group)}
function current(){return guides.find(g=>g.id===selected)}
function snapshot(){return clone({guides,hidden,selected,group,style,nextId,appearance,strandSettings,layerOverrides,fibreMaterials,cardMaterials,cardUVRegions,newCardUVRegion,modifierStacks,fitWholeStyle,lastComposition,scalpMasks:scalpMasks?serializeScalpMasks(scalpMasks):null})}
function restore(s){({guides,hidden,selected,group,style,nextId,appearance,strandSettings,layerOverrides,fibreMaterials,cardMaterials,cardUVRegions,newCardUVRegion,modifierStacks,fitWholeStyle,lastComposition}=clone(s));lastComposition=lastComposition??null;cardMaterials=cardMaterials??{};cardUVRegions=cardUVRegions??{};newCardUVRegion=newCardUVRegion??null;modifierStacks=modifierStacks??{};modifierCache=null;scalpMasks=head?validateScalpMasks(s.scalpMasks??undefined,head.geometry.attributes.position.count):null;rebuild();sync()}
function commit(before){cardUVRegions=pruneCardUVRegions(cardUVRegions,guides);const after=snapshot();if(before.appearance.imported===after.appearance.imported&&JSON.stringify({...before,appearance:{...before.appearance,imported:null}})===JSON.stringify({...after,appearance:{...after.appearance,imported:null}}))return false;history.push(before);if(history.length>50)history.shift();redo=[];sync();return true}
function action(fn){if(busy||!head||shapePreview)return;const before=snapshot();try{fn();rebuild();commit(before);sync()}catch(e){restore(before);fail(e)}}
// Only deliberate transplantation adds a cross-reference history record.
function referenceSnapshot(){return {reference:{data:referenceData,raw:headRaw,custom:!!ownHead},state:snapshot()}}
function restoreReference(entry){
 const prior=history.slice(),future=redo.slice();
 setHead(entry.reference.data,entry.reference.raw,entry.reference.custom);
 restore(entry.state);history=prior;redo=future;sync();
}
function undo(){if(busy||gesture||shapePreview||!history.length)return;const entry=history.pop();redo.push(entry.reference?referenceSnapshot():snapshot());if(entry.reference)restoreReference(entry);else restore(entry);notify('Undo')}
function redoIt(){if(busy||gesture||shapePreview||!redo.length)return;const entry=redo.pop();history.push(entry.reference?referenceSnapshot():snapshot());if(entry.reference)restoreReference(entry);else restore(entry);notify('Redo')}
function setMode(m){if(!head)return;if(coveragePreview)setCoveragePreview(false);if(shapePreview||groomFrame){if(m!=='view')return;finishShapePreview(false)}resetInput();softHover=null;if(!['view','select','edit','comb','smooth','length'].includes(m))lockSelection.end();mode=m;if(m==='view')modifierSource=false;for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===m));$('brushRing').hidden=true;rebuild();sync();notify(({view:'Finger · orbit; two fingers · pan and zoom',draw:'Pencil · tap scalp to plant a guide, or draw a free path. Finger · orbit.',select:lockSelection.enabled?'Pencil · paint a set of guides; Add or Remove. Finger · orbit.':'Pencil · tap a card to select. Finger or background drag · orbit.',edit:'Pencil · drag a guide point. Soft selection moves nearby nodes; set Off to merge. Finger · orbit.',comb:lockSelection.enabled?'Pencil · comb marked guides only. Finger · orbit.':'Pencil · comb the active group. Finger or background drag · orbit.',smooth:'Pencil · smooth guides. Finger or background drag · orbit.',mask:'Pencil · paint scalp mask. Finger · orbit.',length:lockSelection.enabled?'Pencil · trim or grow marked guides only. Finger · orbit.':'Pencil · trim or grow guides in the active group. Finger · orbit.',local:'Pencil · paint local clump, frizz or parting on guides. Finger · orbit.'})[m])}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{setMode(b.dataset.mode);if(!shapePreview&&workflow?.stage!=='all'){if(['draw','select','edit'].includes(b.dataset.mode))workflow?.set('guides','start');else if(['comb','smooth','length'].includes(b.dataset.mode)&&workflow?.stage!=='hair')workflow?.set('guides','groom')}else if(b.dataset.mode==='length'&&!$('panel').hidden)$('brushSection').scrollIntoView({block:'start',behavior:'auto'})};
function disposeChildren(g){for(const o of [...g.children]){g.remove(o);o.geometry?.dispose();o.customDepthMaterial?.dispose();if(o.material?.dispose)o.material.dispose()}}
function meshGeo(p,t,uv){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setIndex(new T.BufferAttribute(t,1));if(uv)geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.computeVertexNormals();geo.computeBoundingSphere();return geo}
function resizeNodes(){const s=zoomSpan/camera.zoom/Math.max(1,viewport.clientHeight)*5;for(const n of nodeGroup.children)n.scale.setScalar(n.userData.snap?s*1.65:s);dirty=true}
function ensureAtlas(){
 const key=JSON.stringify([appearance.base,appearance.highlight,appearance.density,appearance.variation,appearance.highlightStrength,appearance.seed]);
 if(atlasPixels&&atlasImported===appearance.imported&&(appearance.imported!==null||atlasKey===key))return;
 atlasPixels=renderAtlas(appearance);atlasImported=appearance.imported;atlasKey=key;
 const flipped=new Uint8Array(atlasPixels.length),stride=ATLAS_WIDTH*4;
 for(let y=0;y<ATLAS_HEIGHT;y++)flipped.set(atlasPixels.subarray(y*stride,(y+1)*stride),(ATLAS_HEIGHT-1-y)*stride);
 if(!atlasTexture){atlasTexture=new T.DataTexture(flipped,ATLAS_WIDTH,ATLAS_HEIGHT,T.RGBAFormat,T.UnsignedByteType);atlasTexture.colorSpace=T.SRGBColorSpace;atlasTexture.magFilter=T.LinearFilter;atlasTexture.minFilter=T.LinearMipmapLinearFilter;atlasTexture.generateMipmaps=true;atlasTexture.flipY=false;atlasTexture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())}
 else atlasTexture.image.data=flipped;
 atlasTexture.needsUpdate=true;
 $('atlasPreview').getContext('2d').putImageData(new ImageData(atlasPixels,ATLAS_WIDTH,ATLAS_HEIGHT),0,0);
}
function textured(){return appearance.preview&&!wire}
function materialSettings(g,isSel){const a=cardMaterialFor(appearance,cardMaterials,g.group);return {color:textured()?a.tint:isSel?0xf4d29b:COLORS[GROUPS.indexOf(g.group)],map:textured()?atlasTexture:null,alphaTest:textured()?a.cutoff:0,roughness:textured()?a.roughness:.8,metalness:0,side:T.DoubleSide,transparent:false,depthWrite:true}}
function refreshAppearance(){
 ensureAtlas();
 for(const m of cardGroup.children){const g=guides.find(h=>h.id===m.userData.id);if(!g)continue;const a=materialSettings(g,g.id===selected),mat=m.material,changed=mat.map!==a.map||!!mat.alphaTest!==!!a.alphaTest;mat.color.set(a.color);mat.map=a.map;mat.alphaTest=a.alphaTest;mat.roughness=a.roughness;const anisotropy=studio.enabled&&textured()?.58:0,sheen=studio.enabled&&textured()?.08:0;if(!!mat.anisotropy!==!!anisotropy||!!mat.sheen!==!!sheen)mat.needsUpdate=true;mat.anisotropy=anisotropy;mat.sheen=sheen;if(changed)mat.needsUpdate=true}
 if(studio.enabled)renderer.shadowMap.needsUpdate=true;if(groomView==='render'&&strandGroup.children.some(m=>m.userData.fibreRender))refreshFibreUniforms();else refreshGroomView();dirty=true;
}
function rebuild(){
 lockSelection.prune(guides,hidden);if(lockSelection.enabled&&!lockSelection.has(selected))selected=null;
 updateModifierBadge();ensureAtlas();
 disposeChildren(cardGroup);disposeChildren(lineGroup);disposeChildren(nodeGroup);
 for(const g of shownGuides()){if(!visible(g)||!lockSelection.shown(g.id))continue;const r=ribbon(g),isSel=g.id===selected,mat=new T.MeshPhysicalMaterial({...materialSettings(g,isSel),anisotropy:studio.enabled&&textured()?.58:0,anisotropyRotation:Math.PI/2,sheen:studio.enabled&&textured()?.08:0,sheenRoughness:.7});const m=new T.Mesh(meshGeo(r.positions,r.triangles,cardAtlasUVs(r.uvs,g,cardUVRegions)),mat);m.castShadow=m.receiveShadow=studio.enabled;m.userData.id=g.id;cardGroup.add(m);
  if(wire){const edges=[];for(let i=0;i<r.quads.length;i+=4)for(let j=0;j<4;j++){const a=r.quads[i+j]*3,b=r.quads[i+(j+1)%4]*3;edges.push(...r.positions.subarray(a,a+3),...r.positions.subarray(b,b+3))}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(edges,3));const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:isSel?0xffe3a7:0x25201d,transparent:true,opacity:.88}));lines.renderOrder=3;lineGroup.add(lines)}
  if((lockGuideView()||showGuides||lockSelection.enabled||(mode==='edit'&&multiSoftEnabled()))&&(lockGuideView()||isSel||lockSelection.has(g.id)||lockSelection.enabled&&mode==='select'||mode==='comb'||mode==='smooth'||mode==='length'||mode==='local'||mode==='draw'||(mode==='edit'&&multiSoftEnabled()))){const curve=new T.CatmullRomCurve3(g.points.map(V)),line=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(Math.max(12,g.segments*2))),new T.LineBasicMaterial({color:isSel?0xffd68e:0x42cfdb,transparent:true,opacity:isSel?1:.55,depthTest:!isSel}));line.renderOrder=isSel?4:2;line.userData.guideId=g.id;lineGroup.add(line)}
  if(isSel&&(mode==='edit'||lockGuideView()))for(let i=0;i<g.points.length;i++){const n=new T.Mesh(new T.SphereGeometry(1,10,8),new T.MeshBasicMaterial({color:gesture?.type==='edit'&&gesture.guide===g.id&&gesture.merge===i?0xff7638:i?0xffd58e:0x53dbe3,depthTest:false}));n.position.fromArray(g.points[i]);n.renderOrder=5;n.userData.point=i;n.userData.snap=gesture?.type==='edit'&&gesture.guide===g.id&&gesture.merge===i;nodeGroup.add(n)}
 }
 if(gesture?.type==='draw'&&gesture.points.length>1){const line=new T.Line(new T.BufferGeometry().setFromPoints(gesture.points.map(V)),new T.LineBasicMaterial({color:0x66e6e6,depthTest:false}));line.renderOrder=6;lineGroup.add(line)}
 refreshGroomView();updateMaskView();
 if(studio.enabled)renderer.shadowMap.needsUpdate=true;resizeNodes();paintSoftNodes();dirty=true;
}
function sync(){
 const g=current(),s=g||style;
 syncLockSelection();
 $('cardTile').value=String(s.tile??-1);
 $('cardGroup').disabled=!g;$('cardGroup').value=g?.group||group;
 $('selectedGuideLength').disabled=!g||busy;const cm=g?guideArcLength(g)*100:0;$('selectedGuideLength').max=String(Math.max(150,Math.ceil(cm)));if(!selectedLengthBefore)$('selectedGuideLength').value=String(cm);$('selectedGuideLengthOut').textContent=g?cm.toFixed(1)+' cm'+(lockSelection.enabled?' · scale set':''):'Select a guide';
 const name=workflow?.stage==='all'?'card':'guide';$('selection').textContent=g?'Selected '+name+' '+g.id+' · '+g.group:'No '+name+' selected · new '+name+' settings';
 for(const key of ['width','taper','twist','segments','arch']){const v=s[key];$(key).value=v;$(key+'Out').textContent=key==='width'?(v*100).toFixed(1)+' cm':key==='twist'?Math.round(v)+'°':key==='segments'?String(v):Math.round(v*100)+'%'}
 const countGuides=shapeOwner==='compose'&&shapePreview?shapePreview:guides;
 for(const b of document.querySelectorAll('[data-group]')){b.setAttribute('aria-pressed',String(b.dataset.group===group));b.dataset.count=String(countGuides.filter(g=>g.group===b.dataset.group).length)}for(const b of document.querySelectorAll('[data-eye]')){const vis=!hidden.includes(b.dataset.eye);b.setAttribute('aria-pressed',String(vis));b.textContent=vis?'◉':'○';b.setAttribute('aria-label',(vis?'Hide ':'Show ')+b.dataset.eye)}
 $('undo').disabled=!history.length||busy;$('redo').disabled=!redo.length||busy;
 for(const id of ['delete','duplicate','mirror','distribute'])$(id).disabled=!g||busy;
 $('save').disabled=!head||busy;$('export').disabled=!guides.some(visible)||busy;$('sendBody').disabled=!guides.some(visible)||busy||!!ownHead;syncOwnHead();
 const n=countGuides.filter(visible).reduce((a,g)=>a+g.segments*2,0);
 $('stats').textContent=composeSession?countGuides.length+' preview guides · '+n+' quads · Apply to edit':guides.filter(visible).length+' visible / '+guides.length+' cards · '+n+' quads · '+(MAX_GUIDES-guides.length)+' guide slots free';
 syncAppearance();syncLayerMaterial();syncGroom();syncCompose();syncDetailMaps();syncMask();syncBridge();syncWorkflow();syncSoftGuide();syncModifiers();syncTilePicker();syncCardUVEditor();syncCardMaterial();personalLibrary?.sync({canSave:!!head&&guides.length>0,blocked:busy||!!shapePreview||!!gesture});
}
for(const name of GROUPS){const d=document.createElement('div');d.className='group';const b=document.createElement('button');b.dataset.group=name;b.textContent=name;b.style.setProperty('--layer-color',['#e56b55','#55b8e3','#e8bd5c','#ba82e6'][GROUPS.indexOf(name)]);b.onclick=()=>{group=name;selected=null;sync();rebuild();notify(name+' · active grooming group')};const eye=document.createElement('button');eye.dataset.eye=name;eye.onclick=()=>action(()=>{if(hidden.includes(name))hidden=hidden.filter(x=>x!==name);else{hidden.push(name);if(current()?.group===name)selected=null}});d.append(b,eye);$('groups').append(d)}
function setSelected(id){softHover=null;selected=id;const g=current();if(g){group=g.group;style={width:g.width,taper:g.taper,twist:g.twist,segments:g.segments,arch:g.arch,...(g.tile!==undefined?{tile:g.tile}:{})}}rebuild();sync()}
function setHead(data,raw,custom=false){
 composeCache=null;lastComposition=null;lockSelection.end();fitWholeStyle=false;shapePreview=null;shapeOwner='gravity';bridgeFirst=null;resetGroomKnobs();
 const {positions,quads}=data,tri=data.triangles??new Uint32Array(quads.length/4*6);
 if(!data.triangles)for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
 // Create all indexed geometry owners before removing the previous head.
 const nextBrush=createScalpBrush(positions,quads,custom?tri:null),nextRegions=createScalpRegions(custom?positions:defaultData?.positions??positions,positions,{arbitrary:custom}),nextArea=scalpSampleAreas(positions,quads),nextMasks=validateScalpMasks(undefined,positions.length/3),nextSurface=createHairSurface(positions,tri);
 const nextGeo=meshGeo(positions,tri);
 if(head){scene.remove(head);head.geometry.dispose()}
 head=new T.Mesh(nextGeo,headMat);head.castShadow=false;head.receiveShadow=studio.enabled;scene.add(head);head.updateMatrixWorld(true);headRaw=raw;ownHead=custom?data:null;referenceData=data;
 scalpBrush=nextBrush;scalpRegions=nextRegions;coverageArea=nextArea;coveragePreview=false;coverageCache=null;regionPreview=false;scalpMasks=nextMasks;hairSurface=nextSurface;if(mode==='mask'||mode==='local'||mode==='length'){mode='view';for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode==='view'))}
 bounds.setFromBufferAttribute(head.geometry.attributes.position);bounds.getCenter(center);bounds.getSize(headSize);studio.layout(bounds);
 scalpCenter.copy(center);scalpCenter.y=bounds.max.y-headSize.y*.28;scalpCenter.z=center.z-headSize.z*.10;
 $('headName').textContent=custom?'Own head · '+data.mesh.name:raw?'Fitted GNM Head · neutral photo identity':'GNM Body v4 · original neutral head';if(custom){$('ownHeadHeight').value=String(headSize.y*100);$('ownHeadHeightOut').textContent=(headSize.y*100).toFixed(1)+' cm';}guides=[];hidden=[];selected=null;nextId=1;layerOverrides={};fibreMaterials={};cardMaterials={};cardUVRegions={};newCardUVRegion=null;modifierStacks={};modifierSource=false;modifierCache=null;history=[];redo=[];frame(0);rebuild();sync()
}
async function loadDefault(){if(defaultData)return defaultData;const r=await fetch('./gnm-head.bin.gz?v=H2.0');if(!r.ok)throw Error('GNM head unavailable.');const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(hex!=='bd5a59b5cdf2fc376e7881d4508bf044745b9881a9b33f7af65d55680f61b71e'||b.byteLength!==17821*12+17662*8)throw Error('Invalid original GNM head.');defaultData={positions:new Float32Array(b,0,17821*3),quads:new Uint16Array(b,17821*12,17662*4)};return defaultData}
function frame(a=0){if(!head)return;if(shapeOwner==='compose'&&shapePreview||fitWholeStyle&&guides.length){frameHair(a);return}zoomSpan=Math.max(headSize.y,headSize.x/Math.max(.7,viewport.clientWidth/viewport.clientHeight)) *1.3;camera.zoom=1;camera.position.copy(center).add(new T.Vector3(Math.sin(a)*.9,0,Math.cos(a)*.9));orbit.target.copy(center);camera.lookAt(center);orbit.update();resize()}
function frameHair(a=null){
 if(!head)return;const box=bounds.clone(),shown=shownGuides().filter(visible);
 for(const g of shown)for(const point of g.points){const p=V(point),pad=g.width*.58;box.expandByPoint(p.clone().addScalar(pad));box.expandByPoint(p.clone().addScalar(-pad))}
 const target=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),direction=a===null?camera.position.clone().sub(orbit.target).normalize():new T.Vector3(Math.sin(a),0,Math.cos(a));
 zoomSpan=Math.max(size.y,Math.hypot(size.x,size.z)/Math.max(.7,viewport.clientWidth/viewport.clientHeight))*1.17;camera.zoom=1;camera.position.copy(target).addScaledVector(direction,.9+Math.max(0,size.length()-.5));orbit.target.copy(target);camera.lookAt(target);orbit.update();resize();
}
for(const [id,a] of [['front',0],['side',Math.PI/2],['back',Math.PI],['threeq',Math.PI/4]])on(id,()=>frame(a));on('frame',()=>{fitWholeStyle=true;frameHair()});
function requestHead(get){if(busy||shapePreview||gesture)return;if(guides.length&&!confirm('Change reference head and clear the current cards? Save your HairLab project first if needed.'))return;switchHead(get)}
async function switchHead(get,starter=false){busy=true;sync();$('loading').hidden=false;$('loading').textContent='Loading reference head…';try{const p=await get();if(p.mesh)setHead(p,null,true);else if(p.raw)setHead({positions:p.neutral,quads:p.quads},p.raw);else setHead(p,null);if(starter)starterHair('crop');notify('Ready · finger to orbit; Pencil to draw or groom.')}catch(e){fail(e)}finally{busy=false;$('loading').hidden=true;sync()}}
on('defaultHead',()=>requestHead(loadDefault));on('latestHead',()=>requestHead(readHeadHandoff));
$('headFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>4*1024*1024){fail(Error('Fitted head must be under 4 MiB.'));return}requestHead(async()=>parseHeadPack(await f.text()))});
function syncOwnHead(){
 const custom=!!ownHead,locked=busy||!!shapePreview||!!gesture;
 $('ownHeadAlignment').hidden=!custom;$('ownHeadFile').disabled=locked;
 for(const id of ['ownHeadX','ownHeadY','ownHeadZ','ownHeadApplySize'])$(id).disabled=locked||!custom||guides.length>0;
 $('ownHeadOBJ').disabled=locked||!custom;$('ownHeadNOM').disabled=locked||!custom||ownHead?.mesh.partialUV;
 for(const b of document.querySelectorAll('[data-facial-style]'))b.disabled=custom||locked;
 $('ownHeadInfo').textContent=custom?ownHead.mesh.positions.length/3+' vertices · '+ownHead.triangles.length/3+' triangles · '+(guides.length?'Clear and save the groom before realigning.':'Check Front and Side views before drawing.')+(ownHead.mesh.partialUV?' Partial UV: export aligned OBJ.':''):'';
 $('sendBody').title=custom?'Own sculpt reference has no indexed GNM correspondence. Export the head and hair together instead.':'';
 $('facialStatus').hidden=custom;
 syncTransplant();
 $('transferSection').querySelector('p').textContent=custom?'Own head has no indexed GNM correspondence. Save aligned head and hair separately for Nomad.':'Body → HairLab / attach → Use latest hairstyle. Hair moves with the GNM head. Sends editable cards; bake the groom first to transfer its new card shape.';
}
$('ownHeadHeight').oninput=()=>$('ownHeadHeightOut').textContent=(+$('ownHeadHeight').value).toFixed(1)+' cm';
$('ownHeadFile').onchange=e=>{
 const file=e.target.files[0];e.target.value='';if(!file||busy||shapePreview||gesture)return;
 if(file.size>OWN_HEAD_LIMITS.bytes){fail(Error('Reference head file must be under 32 MiB; decimate a copy first.'));return}
 requestHead(async()=>alignOwnHead(await importOwnFile(file),{height:+$('ownHeadHeight').value/100}));
};
function realignOwnHead(key=null){
 if(!ownHead||busy||shapePreview||gesture||guides.length)return;
 const source=ownHead.mesh,height=key?headSize.y:+$('ownHeadHeight').value/100;
 switchHead(()=>alignOwnHead(source,{height,...(key?{[key]:90}:{})}));
}
on('ownHeadX',()=>realignOwnHead('rx'));on('ownHeadY',()=>realignOwnHead('ry'));on('ownHeadZ',()=>realignOwnHead('rz'));on('ownHeadApplySize',()=>realignOwnHead());
on('ownHeadOBJ',()=>{if(ownHead&&!busy&&!shapePreview)try{download(ownOBJ(ownHead.mesh,ownHead.positions),'HairLab-aligned-head.obj','text/plain');notify('Aligned head OBJ saved · matches hair export coordinates.')}catch(e){fail(e)}});
on('ownHeadNOM',()=>{if(ownHead&&!busy&&!shapePreview)try{downloadNomad(ownNOM(ownHead.mesh,ownHead.positions),'HairLab-aligned-head.nom');notify('Aligned head NOM saved · matches hair export coordinates.')}catch(e){fail(e)}});
// H42: source reference and project stay intact until Apply. Only the
// actual preview mesh and evaluated display guides are temporarily swapped.
const transplantAxes=['X','Y','Z'];
const landmarkGroup=new T.Group();scene.add(landmarkGroup);
for(const m of HEAD_LANDMARKS){const o=document.createElement('option');o.value=m.id;o.textContent=m.label;$('transplantLandmarkPoint').append(o)}
function landmarkCount(q){return ['source','target'].map(k=>Object.keys(q.marks[k]).length)}
function refreshTransplantMarkers(){
 const q=transplantPreview;disposeChildren(landmarkGroup);
 if(q?.markSide)for(const m of HEAD_LANDMARKS){
  const p=q.marks[q.markSide][m.id];if(!p)continue;
  const n=new T.Mesh(new T.SphereGeometry(.003,12,8),new T.MeshBasicMaterial({color:m.color,depthTest:true}));n.position.fromArray(p);landmarkGroup.add(n);
 }
 dirty=true;
}
function frameLandmark(){
 const q=transplantPreview;if(!q?.markSide)return;
 const m=HEAD_LANDMARKS.find(x=>x.id===$('transplantLandmarkPoint').value);
 frame(0);camera.position.copy(center).addScaledVector(V(m.direction).normalize(),.9);camera.lookAt(center);orbit.update();camera.updateMatrixWorld();dirty=true;
}
function showTransplantHead(q,side){
 q.v.head.visible=side==='source';q.mesh.visible=side==='target';head=side==='source'?q.v.head:q.mesh;
 const ref=side==='source'?q.sourceRef:q.targetRef;
 bounds.setFromBufferAttribute(head.geometry.attributes.position);bounds.getCenter(center);bounds.getSize(headSize);scalpCenter.set(...ref.scalp);studio.layout(bounds);
 $('headName').textContent=side==='source'?'Mark source · original head':'Preview · '+(q.custom?q.data.mesh.name:q.raw?'Fitted GNM':'Neutral GNM');
}
function markTransplantSide(side){
 const q=transplantPreview;if(!q?.landmarkMode||busy)return;
 q.markSide=side;q.dirty=true;showTransplantHead(q,side);fitWholeStyle=false;shapePreview=[];rebuild();frameLandmark();refreshTransplantMarkers();syncTransplant();
 $('transplantStatus').textContent='Tap the chosen anatomical point on the bare '+side+' head.';
}
function captureTransplantLandmark(e){
 const q=transplantPreview;if(!q?.markSide)return false;
 screenRay(e.clientX,e.clientY);const hit=ray.intersectObject(head,false)[0];
 if(!hit){$('transplantStatus').textContent='Tap the actual scalp, or drag to orbit.';return true}
 try{const id=$('transplantLandmarkPoint').value,ref=q.markSide==='source'?q.sourceRef:q.targetRef;
  q.marks[q.markSide][id]=validateLandmark(A(hit.point),id,ref);q.dirty=true;
  refreshTransplantMarkers();syncTransplant();
  $('transplantStatus').textContent=HEAD_LANDMARKS.find(m=>m.id===id).label+' marked on '+q.markSide+'. Select the next landmark.';
 }catch(err){$('transplantStatus').textContent=err.message}
 return true;
}
on('transplantMarkSource',()=>markTransplantSide('source'));on('transplantMarkTarget',()=>markTransplantSide('target'));
$('transplantLandmarkPoint').onchange=frameLandmark;
on('transplantClearMarks',()=>{const q=transplantPreview;if(!q?.landmarkMode)return;q.marks={source:{},target:{}};markTransplantSide(q.markSide||'source')});
function transplantOffset(){return transplantAxes.map(axis=>+$('transplant'+axis).value/1000)}
function syncTransplant(){
 const running=!!transplantPreview,locked=busy||!!gesture||!!shapePreview&&!running,available=!!head&&guides.some(visible);
 for(const id of ['transplantFile','transplantNeutral','transplantLatest','transplantHeight','transplantRX','transplantRY','transplantRZ','transplantLandmarks'])$(id).disabled=locked||running||!available;
 for(const axis of transplantAxes){$('transplant'+axis).disabled=locked||!available;$('transplant'+axis+'Out').textContent=$('transplant'+axis).value+' mm'}
 $('transplantHeightOut').textContent=(+$('transplantHeight').value).toFixed(1)+' cm';
 $('transplantReset').disabled=locked||!available;
 $('transplantUpdate').disabled=locked||!running;
 const q=transplantPreview,marking=!!q?.landmarkMode;
 $('transplantLandmarkEditor').hidden=!marking;
 if(marking){const [a,b]=landmarkCount(q);$('transplantLandmarkCount').textContent='Source '+a+'/5 · Target '+b+'/5'+(q.markSide?' · Marking '+q.markSide:' · Inspect fitted result');
  for(const side of ['source','target'])$('transplantMark'+side[0].toUpperCase()+side.slice(1)).setAttribute('aria-pressed',String(side===q.markSide));
  $('transplantUpdate').disabled=locked||a!==5||b!==5;
 }
 if(running)$('previewApply').disabled=!!transplantPreview.dirty;
}
function transplantVisualState(){return {head,mode,guideOnly,regionPreview,coveragePreview,coverageCache,scalpCenter:scalpCenter.clone(),bounds:bounds.clone(),center:center.clone(),size:headSize.clone(),fitWholeStyle,zoomSpan,camera:camera.position.clone(),zoom:camera.zoom,orbit:orbit.target.clone(),headLabel:$('headName').textContent,modifierSource}}
function restoreTransplantVisual(v){
 head=v.head;head.visible=true;mode=v.mode;guideOnly=v.guideOnly;regionPreview=v.regionPreview;coveragePreview=v.coveragePreview;coverageCache=v.coverageCache;bounds.copy(v.bounds);center.copy(v.center);headSize.copy(v.size);scalpCenter.copy(v.scalpCenter);fitWholeStyle=v.fitWholeStyle;zoomSpan=v.zoomSpan;camera.position.copy(v.camera);camera.zoom=v.zoom;orbit.target.copy(v.orbit);camera.lookAt(orbit.target);orbit.update();modifierSource=v.modifierSource;studio.layout(bounds);resize();$('headName').textContent=v.headLabel;$('guideOnly').setAttribute('aria-pressed',String(guideOnly));for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
}
function checkTransplant(q,offset){
 const result=transplantGuides(q.sourceState.state.guides,q.sourceRef,q.targetRef,{offset,landmarks:q.landmarkMode?q.marks:null});
 const stacks=q.sourceState.state.modifierStacks,derived=evaluateModifierStacks(result.guides,stacks);
 if(Object.keys(stacks).length){
  const sourceDerived=evaluateModifierStacks(q.sourceState.state.guides,stacks);
  const extra=assessTransferContacts(sourceDerived,derived,q.sourceRef,q.targetRef);
  result.report.maxExtraPenetration=Math.max(result.report.maxExtraPenetration,extra.maxExtraPenetration);
  result.report.contactGuides=Math.max(result.report.contactGuides,extra.contactGuides);
 }
 // Preflight exact portable target incl. existing guide metadata and mesh.
 const raw={...q.sourceProject,version:q.custom?3:2,head:q.raw,guides:derived};
 if(q.custom)raw.ownHead=serializeOwnHead(q.data);else delete raw.ownHead;
 if(Object.keys(stacks).length)raw.modifierSourceGuides=result.guides;
 delete raw.scalpMasks;
 if(new TextEncoder().encode(JSON.stringify(raw)).byteLength>12*1024*1024)throw Error('Transferred project would exceed 12 MiB. Reduce guide/texture or target mesh size first.');
 return {...result,derived};
}
function statusTransplant(q){
 const r=q.result.report,mm=n=>(n*1000).toFixed(1);
 $('transplantStatus').textContent=r.count+' scalp roots matched · largest projection '+mm(r.maxProjection)+' mm · root clearance '+mm(r.maxRootOffset)+' mm'+(r.contactGuides?' · '+r.contactGuides+' guides have additional sampled scalp contact (max '+mm(r.maxExtraPenetration)+' mm). Inspect and refine.':' · no additional sampled contact above 2 mm.')+(q.landmarkMode?' · landmark RMS '+mm(r.baselineLandmarkError)+' → '+mm(r.rmsLandmarkError)+' mm.':'')+' Apply keeps guide metadata and clears source scalp masks.';
}
async function beginTransplant(get){
 if(busy||gesture||shapePreview||!head||!guides.some(visible))return;
 let q=null,sourceState=null,v=null;
 try{
  v=transplantVisualState();sourceState=referenceSnapshot();const sourceProject=projectObject(),sourceRef=transplantReference(head.geometry.attributes.position.array,head.geometry.index.array,hairSurface);
  busy=true;sync();$('loading').hidden=false;$('loading').textContent='Matching hairstyle to target scalp…';$('transplantStatus').textContent='Checking actual target triangles…';
  await new Promise(resolve=>setTimeout(resolve,35));
  const p=await get(),custom=!!p.mesh,raw=p.raw??null,data=custom?p:raw?{positions:p.neutral,quads:p.quads}:p;
  const tri=data.triangles??new Uint32Array(data.quads.length/4*6);
  if(!data.triangles)for(let i=0,j=0;i<data.quads.length;i+=4,j+=6)tri.set([data.quads[i],data.quads[i+1],data.quads[i+2],data.quads[i],data.quads[i+2],data.quads[i+3]],j);
  const targetRef=transplantReference(data.positions,tri);q={v,sourceState,sourceProject,sourceRef,targetRef,data,custom,raw,mesh:null,dirty:false,landmarkMode:$('transplantLandmarks').checked,marks:{source:{},target:{}},markSide:null};
  if(!q.landmarkMode)q.result=checkTransplant(q,transplantOffset());else q.dirty=true;
  q.mesh=new T.Mesh(meshGeo(data.positions,tri),headMat);q.mesh.receiveShadow=studio.enabled;scene.add(q.mesh);q.mesh.updateMatrixWorld(true);
  resetInput();cancelFibreBuild();disposeChildren(strandGroup);head.visible=false;head=q.mesh;transplantPreview=q;shapeOwner='transfer';shapePreview=q.result?.derived??[];modifierSource=false;guideOnly=false;regionPreview=coveragePreview=false;mode='view';
  bounds.setFromBufferAttribute(head.geometry.attributes.position);bounds.getCenter(center);bounds.getSize(headSize);scalpCenter.set(...targetRef.scalp);studio.layout(bounds);fitWholeStyle=true;frameHair(0);$('guideOnly').setAttribute('aria-pressed','false');for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode==='view'));
  $('headName').textContent='Preview · '+(custom?data.mesh.name:raw?'Fitted GNM':'Neutral GNM');rebuild();if(q.landmarkMode){busy=false;markTransplantSide('source');notify('Pair five anatomical points on both bare heads.')}else{statusTransplant(q);notify('Inspect Front and Side, adjust scalp registration if needed, then Apply or Cancel.');}
 }catch(e){
  if(q?.mesh){cancelFibreBuild();disposeChildren(strandGroup);scene.remove(q.mesh);q.mesh.geometry.dispose();transplantPreview=null;shapePreview=null;shapeOwner='gravity';restoreTransplantVisual(v);restore(sourceState.state)}
  $('transplantStatus').textContent=e.message||String(e);fail(e)
 }finally{busy=false;$('loading').hidden=true;sync()}
}
function markTransplantShift(){
 if(transplantPreview){transplantPreview.dirty=true;$('transplantStatus').textContent='Registration changed. Update preview before applying.'}
 syncTransplant();
}
function updateTransplant(){
 const q=transplantPreview;if(!q||busy)return;
 try{q.result=checkTransplant(q,transplantOffset());q.dirty=false;q.markSide=null;shapePreview=q.result.derived;if(q.landmarkMode){showTransplantHead(q,'target');refreshTransplantMarkers();fitWholeStyle=true;frameHair(0)}rebuild();statusTransplant(q)}
 catch(e){q.dirty=true;$('transplantStatus').textContent=e.message||String(e);fail(e)}
 sync();
}
function finishTransplant(apply){
 const q=transplantPreview;if(!q||busy||apply&&q.dirty)return;
 cancelFibreBuild();disposeChildren(strandGroup);transplantPreview=null;disposeChildren(landmarkGroup);shapePreview=null;shapeOwner='gravity';$('previewApply').disabled=false;scene.remove(q.mesh);q.mesh.geometry.dispose();restoreTransplantVisual(q.v);
 if(!apply){restore(q.sourceState.state);$('transplantStatus').textContent='Transfer cancelled · original groom untouched.';notify('Transfer cancelled.');return}
 const prior=history.slice(),future=redo.slice(),state={...q.sourceState.state,guides:q.result.guides,scalpMasks:null,fitWholeStyle:true};
 try{
  // The new reference has new scalp topology. The source mask cannot be
  // remapped by guessed indices; explicit Apply clears it, Undo restores it.
  guideOnly=false;mode='view';modifierSource=false;$('guideOnly').setAttribute('aria-pressed','false');for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode==='view'));
  setHead(q.data,q.raw,q.custom);restore(state);
  history=[...prior,q.sourceState].slice(-50);redo=[];sync();frameHair(0);
  $('transplantStatus').textContent='Transfer applied · '+q.result.guides.length+' guides. Undo restores the previous head and groom.';notify('Hairstyle transferred · Undo restores the source head and groom.')
 }catch(e){
  setHead(q.sourceState.reference.data,q.sourceState.reference.raw,q.sourceState.reference.custom);restore(q.sourceState.state);history=prior;redo=future;sync();fail(e)
 }
}
$('transplantHeight').oninput=syncTransplant;
for(const axis of transplantAxes)$('transplant'+axis).oninput=markTransplantShift;
on('transplantReset',()=>{for(const axis of transplantAxes)$('transplant'+axis).value=0;markTransplantShift();if(transplantPreview&&!$('transplantUpdate').disabled)updateTransplant()});
on('transplantUpdate',updateTransplant);
on('transplantNeutral',()=>beginTransplant(loadDefault));on('transplantLatest',()=>beginTransplant(readHeadHandoff));
$('transplantFile').onchange=e=>{
 const f=e.target.files[0];e.target.value='';if(!f||busy||shapePreview||gesture)return;
 const fitted=f.name.toLowerCase().endsWith('.poseheadmesh');
 if(f.size>(fitted?4*1024*1024:OWN_HEAD_LIMITS.bytes)){fail(Error('Transfer target file exceeds head import size limit.'));return}
 beginTransplant(async()=>fitted?parseHeadPack(await f.text()):alignOwnHead(await importOwnFile(f),{height:+$('transplantHeight').value/100,rx:+$('transplantRX').value,ry:+$('transplantRY').value,rz:+$('transplantRZ').value}));
};
function screenRay(x,y){const r=canvas.getBoundingClientRect();ndc.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);camera.updateMatrixWorld();ray.setFromCamera(ndc,camera);return ray.ray}
function normalAt(hit){if(ownHead){return V(hairSurface.closest(A(hit.point)).normal)}const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(scalpCenter))<0)n.negate();return n}
function screenHead(x,y){screenRay(x,y);const h=ray.intersectObject(head,false)[0];if(!h)return null;const n=normalAt(h);return {point:A(h.point.clone().addScaledVector(n,.002)),normal:A(n),faceIndex:h.faceIndex,surfacePoint:A(h.point)}}
function scalpRay(dir,offset=.003){const d=dir.clone().normalize(),o=scalpCenter.clone().addScaledVector(d,1);ray.set(o,d.clone().negate());const h=ray.intersectObject(head,false)[0];if(!h)return null;const n=normalAt(h);return {point:A(h.point.clone().addScaledVector(n,offset)),normal:A(n)}}
function polar(theta,phi){return new T.Vector3(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi))}
function cardAt(x,y){screenRay(x,y);
 if(lockGuideView()){const h=ray.intersectObject(head,false)[0];ray.params.Line.threshold=zoomSpan/camera.zoom/Math.max(1,viewport.clientHeight)*15;
  const hit=ray.intersectObjects(lineGroup.children,false).find(v=>v.object.userData.guideId!=null&&(v.object.userData.guideId===selected||!h||v.distance<h.distance+.003));return hit?.object.userData.guideId??null;}
 const hits=ray.intersectObjects(cardGroup.children,false),h=ray.intersectObject(head,false)[0],valid=hits.filter(hit=>!h||hit.distance<h.distance+.002);const hit=textured()?valid.find(hit=>hit.uv&&alphaAt(atlasPixels,hit.uv.x,hit.uv.y)>=hit.object.material.alphaTest)||valid[0]:valid[0];return hit?.object.userData.id??null}
function project(p){const a=V(p).project(camera),r=canvas.getBoundingClientRect();return [r.left+(a.x+1)*r.width/2,r.top+(1-a.y)*r.height/2]}
function planeFor(p){return new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()).normalize(),V(p))}
function planePoint(x,y,plane){return screenRay(x,y).intersectPlane(plane,new T.Vector3())}
function drawPoint(e,g){
 const onHead=$('guideSurfaceSnap').checked?screenHead(e.clientX,e.clientY):null,point=onHead?V(onHead.point).addScaledVector(V(onHead.normal),.004):planePoint(e.clientX,e.clientY,g.plane);if(!point)return;
 const prev=V(g.points.at(-1));if(point.distanceTo(prev)<.0025||g.points.length>=MAX_POINTS)return;g.points.push(A(point));rebuild()
}
function plantGuide(root,normal){
 const n=V(normal).normalize(),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),len=+$('newGuideLength').value/100;
 // A small outward bias keeps the three controls distinguishable in the current view.
 const dir=n.clone().addScaledVector(up,.85).addScaledVector(right,.22).normalize();
 if(dir.dot(n)<.2)dir.copy(n).addScaledVector(up,.25).normalize();
 return [root,A(V(root).addScaledVector(dir,len*.5)),A(V(root).addScaledVector(dir,len))];
}
function createCard(points,normal){if(guides.length+(sym?2:1)>MAX_GUIDES)throw Error(MAX_GUIDES+' card limit reached.');const g=makeGuide(nextId++,group,points,normal,style);guides.push(g);if(newCardUVRegion)cardUVRegions={...cardUVRegions,[g.id]:newCardUVRegion.slice()};selected=g.id;if(sym&&Math.abs(g.points[0][0]-center.x)>.003){const m=mirrorGuide(g,nextId,center.x),hit=scalpRay(V(m.points[0]).sub(scalpCenter),.002);if(hit){const h=reRoot(m,nextId++,hit.point,hit.normal);guides.push(h);if(newCardUVRegion)cardUVRegions={...cardUVRegions,[h.id]:newCardUVRegion.slice()}}}hidden=hidden.filter(x=>x!==group)}
function simplify(pts){const a=[pts[0]];const step=Math.max(1,Math.ceil((pts.length-1)/11));for(let i=step;i<pts.length-1;i+=step)a.push(pts[i]);a.push(pts.at(-1));return a}
function findNode(x,y){let best=null,d=21;for(const n of nodeGroup.children){const p=project(A(n.position)),t=Math.hypot(p[0]-x,p[1]-y);if(t<d){best=n.userData.point;d=t}}return best}
// Single-guide falloff follows arc length; the optional neighbouring guides use real 3D distance.
function lockAllPairs(){return sym?pairSymmetricGuides(guides,center.x,{hidden}):null}
function strokePairs(){return scopedPairs(lockAllPairs(),lockSelection)}
function softAmount(){return +$('softGuide').value/100}
function multiSoftEnabled(){return softAmount()>0&&$('softGuideScope').value!=='single'}
function softMap(g,index){return multiSoftEnabled()?multiGuideWeights(lockSelection.enabled?guides.filter(h=>lockSelection.has(h.id)):guides,g,index,softAmount(),+$('softGuideRadius').value/100,{scope:$('softGuideScope').value,hidden}):null}
const softCold=new T.Color(0x6486d8),softHot=new T.Color(0xff8844);
function paintSoftNodes(){
 const g=current(),active=gesture?.type==='edit'&&gesture.guide===selected?gesture:null;
 const point=active?.point??softHover,multi=active?active.multi:mode==='edit'&&g&&point!=null?softMap(g,point):null,weights=active?.weights??(g&&point!=null&&point>0?guideSoftWeights(g.points,point,softAmount()):null);
 for(const n of nodeGroup.children){
  const i=n.userData.point,w=weights?.[i]??0;
  if(n.userData.snap)n.material.color.setHex(0xff7638);
  else if(i===0)n.material.color.setHex(0x53dbe3);
  else if(w>0&&softAmount()>0)n.material.color.copy(softCold).lerp(softHot,w);
  else n.material.color.setHex(weights&&softAmount()>0?0x89929d:0xffd58e);
 }
 for(const line of lineGroup.children){
  const id=line.userData.guideId;if(id===undefined)continue;
  const isSel=id===selected,w=multi?.get(id),isMirror=active?.pairs?.get(selected)===id,strength=isMirror?1:w?Math.max(...w):0;
  if(!isSel&&strength>0){line.material.color.copy(softCold).lerp(softHot,strength);line.material.opacity=1;line.material.depthTest=false;line.renderOrder=4;}
  else{const marked=lockSelection.has(id);line.material.color.setHex(isSel?0xffd68e:marked?0x92f6af:0x42cfdb);line.material.opacity=isSel||marked?1:.55;line.material.depthTest=!(isSel||marked);line.renderOrder=isSel||marked?4:2;}
 }
 if(multi?.size)$('softGuideHint').textContent=multi.size+' guides in reach · orange strongest, blue softer · roots pinned.';
 else if(multiSoftEnabled())$('softGuideHint').textContent='Hover or drag a free node · 3D falloff across nearby guides.';
 if(active?.pairs&&active.point>0){const base=multi?.size?multi.size+' guides in reach · roots pinned.':softAmount()?'Orange = strongest · blue = softer · anchored root.':'Off · drag a free node or merge adjacent nodes.';$('softGuideHint').textContent=base+' · '+(active.pairs.has(selected)?'Opposite guide linked.':'No safe opposite guide.');}
 dirty=true;
}
function syncSoftGuide(){
 $('softGuideControls').hidden=mode!=='edit';
 const amount=softAmount();$('softGuideScopeRow').hidden=!amount;$('softGuideRadiusRow').hidden=!multiSoftEnabled();$('softGuideRadiusOut').textContent=(+$('softGuideRadius').value*amount).toFixed(1)+' cm';$('softGuideOut').textContent=amount?Math.round(amount*100)+'%':'Off';
 $('softGuideHint').textContent=amount?'Orange = strongest · blue = softer · anchored root. Set Off to merge.':'Off · drag one node, or merge it onto its neighbour.';
 paintSoftNodes();
}
$('softGuide').addEventListener('input',()=>{
 const changed=mode==='edit'&&$('softGuideScope').value!=='single'&&($('softGuideScopeRow').hidden!==(softAmount()===0));
 syncSoftGuide();if(changed)rebuild()
});
$('softGuideScope').addEventListener('change',()=>{softHover=null;syncSoftGuide();rebuild()});
$('softGuideRadius').addEventListener('input',syncSoftGuide);
function brush(e,g){const radius=+$('radius').value,strength=+$('strength').value,prev=planePoint(g.x,g.y,g.plane),now=planePoint(e.clientX,e.clientY,g.plane);if(!prev||!now)return;const delta=now.sub(prev);
 if(delta.length()<.00015)return;g.x=e.clientX;g.y=e.clientY;
 const weight=h=>h.points.map(p=>{const q=project(p),d=Math.hypot(q[0]-e.clientX,q[1]-e.clientY);return d<radius?Math.pow(1-d/radius,1.7):0});
 const apply=(h,w,d)=>{const ds=w.map((v,i)=>i?d.map(n=>n*(v*strength)):[0,0,0]);return g.type==='comb'?($('surfaceComb').checked?surfaceCombGuide(h,ds,cardOptions(),hairSurface):deformGuide(h,ds)):($('surfaceComb').checked?constrainCardEdit(h,smoothGuide(h,strength*.3,w),cardOptions(),hairSurface):smoothGuide(h,strength*.3,w))};
 if(!g.pairs)guides=guides.map(h=>{if(!lockBrushTarget(h))return h;const w=weight(h);if(!w.slice(1).some(x=>x>0))return h;try{return apply(h,w,A(delta))}catch{return h}});
 else{
  const weights=new Map(),byId=new Map(guides.map(h=>[h.id,h])),updated=new Map();
  for(const h of guides)if(lockBrushTarget(h)){const w=weight(h);w[0]=0;if(w.some(x=>x>0))weights.set(h.id,w)}
  // Compute both sides from the same pre-event state; overlap never doubles a brush.
  for(const {source,partner,weight:w} of symmetryDrivers(weights,g.pairs)){
   const a=byId.get(source),b=byId.get(partner);
   try{const first=apply(a,w,A(delta)),second=b?apply(b,resampleControlValues(w,b.points.length),reflectDelta(A(delta))):null;updated.set(source,first);if(second)updated.set(partner,second)}catch{}
  }
  guides=guides.map(h=>updated.get(h.id)??h);
 }
 rebuild()
}
// A small screen-space edge tolerance is only for starting a scalp stroke.
function drawRoot(x,y){
 const hit=screenHead(x,y);if(hit)return hit;
 for(const r of [2,4])for(let i=0;i<8;i++){const a=i*Math.PI/4,h=screenHead(x+r*Math.cos(a),y+r*Math.sin(a));if(h)return h}
 return null;
}
function brushTarget(x,y){
 if(screenHead(x,y)||cardAt(x,y)!==null)return true;
 const reach=Math.min(12,+$('radius').value*.35);
 return guides.some(g=>lockBrushTarget(g)&&g.points.some(p=>{const q=project(p);return Math.hypot(q[0]-x,q[1]-y)<=reach}));
}
function ring(e){
 if(!['comb','smooth','mask','length','local'].includes(mode)||e.pointerType==='touch'||navigation||(!gesture&&e.buttons)){ $('brushRing').hidden=true;return }
 const r=viewport.getBoundingClientRect(),b=$('brushRing'),d=+$('radius').value*2;b.hidden=false;b.style.width=b.style.height=d+'px';b.style.left=e.clientX-r.left+'px';b.style.top=e.clientY-r.top+'px'
}
function lengthStroke(e,g){
 const radius=+$('radius').value,strength=+$('strength').value,amount=+$('guideLength').value;
 let touched=false;
 for(const guide of g.before.guides){if(!lockBrushTarget(guide))continue;
 const near=Math.min(...guide.points.slice(1).map(p=>{const q=project(p);return Math.hypot(q[0]-e.clientX,q[1]-e.clientY)})),weight=near<radius?Math.pow(1-near/radius,1.5):0;
 if(weight>(g.weights.get(guide.id)??0)){g.weights.set(guide.id,weight);touched=true}}
 if(touched){
 const effective=g.pairs?new Map(symmetryDrivers(g.weights,g.pairs).flatMap(({source,partner,weight})=>partner===undefined?[[source,weight]]:[[source,weight],[partner,weight]])):g.weights;
 guides=g.before.guides.map(h=>{const w=effective.get(h.id);if(!w)return h;try{return trimGrowGuide(h,1+amount*strength*w)}catch{return h}});rebuild()
 }
}
$('guideLength').oninput=()=>$('guideLengthOut').textContent=Math.round(+$('guideLength').value*100)+'%';
function cancelGesture(){if(!gesture)return;const old=gesture;gesture=null;softHover=null;if(old.type==='lockSelect'){lockSelection.restore(old.before);rebuild();sync()}else restore(old.before);$('brushRing').hidden=true}
// Return false for genuine background so the same pointer can orbit instead.
function start(e){
 if(liveSimulation)return startLiveGrab(e);
 if(busy||!head||e.button!==0||mode==='view'||shapePreview)return false;
 if(mode==='draw'){const root=drawRoot(e.clientX,e.clientY);if(!root)return false;gesture={type:'draw',id:e.pointerId,before:snapshot(),points:[root.point],normal:root.normal,plane:planeFor(root.point),x:e.clientX,y:e.clientY,moved:false}}
 else if(mode==='select'){const id=cardAt(e.clientX,e.clientY);if(id===null)return false;if(lockSelection.enabled){gesture={type:'lockSelect',id:e.pointerId,before:lockSelection.snapshot(),x:e.clientX,y:e.clientY,pairs:lockAllPairs(),last:id};lockSelection.paint([id],guides,hidden,gesture.pairs);paintSoftNodes();syncLockSelection()}else setSelected(id);return true}
 else if(mode==='edit'){const p=findNode(e.clientX,e.clientY);if(p===null){const id=cardAt(e.clientX,e.clientY);if(id===null)return false;if(!lockSelection.allows(id)){notify('Guide outside marked set. Add it in Select, or tap Done.');return true}setSelected(id);return true}const g=current();if(!g)return false;gesture={type:'edit',id:e.pointerId,before:snapshot(),point:p,guide:g.id,plane:planeFor(g.points[p]),x:e.clientX,y:e.clientY,moved:false,merge:null,soft:softAmount()>0,weights:guideSoftWeights(g.points,p,softAmount()),multi:softMap(g,p),pairs:strokePairs()};softHover=p;paintSoftNodes()}
 else if(mode==='mask'){const hit=screenHead(e.clientX,e.clientY);if(!hit)return false;gesture={type:'mask',id:e.pointerId,before:snapshot(),x:e.clientX,y:e.clientY};paintScalp(hit); }
 else if(mode==='local'){if(!brushTarget(e.clientX,e.clientY))return false;gesture={type:'local',id:e.pointerId,before:snapshot(),weights:new Map(),x:e.clientX,y:e.clientY};localStroke(e,gesture)}
 else if(mode==='length'){if(!brushTarget(e.clientX,e.clientY))return false;gesture={type:'length',id:e.pointerId,before:snapshot(),weights:new Map(),pairs:strokePairs()};lengthStroke(e,gesture)}
 else if(mode==='comb'||mode==='smooth'){if(!brushTarget(e.clientX,e.clientY))return false;gesture={type:mode,id:e.pointerId,before:snapshot(),x:e.clientX,y:e.clientY,plane:planeFor(A(center)),pairs:strokePairs()}}
 return !!gesture;
}
function move(e){if(liveSimulation&&liveGrab?.id===e.pointerId){const q=planePoint(e.clientX,e.clientY,liveGrab.plane);if(q){const target=A(q.add(liveGrab.offset));liveSimulation.solver.drag(target)}return}
 if(!gesture||gesture.id!==e.pointerId)return;
 const g=gesture;
 if(g.type==='lockSelect'){
  if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<5)return;
  const ids=selectStrokeSamples(g.x,g.y,e.clientX,e.clientY).map(([x,y])=>cardAt(x,y)).filter(id=>id!==null);
  g.x=e.clientX;g.y=e.clientY;if(ids.length)g.last=ids.at(-1);
  if(lockSelection.paint(ids,guides,hidden,g.pairs)){paintSoftNodes();syncLockSelection()}
  return;
 }
 if(g.type==='draw'){if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)return;g.moved=true;drawPoint(e,g);return}
 if(g.type==='length'){lengthStroke(e,g);return}
 if(g.type==='local'){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)return;g.x=e.clientX;g.y=e.clientY;localStroke(e,g);return}
 if(g.type==='mask'){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<3)return;g.x=e.clientX;g.y=e.clientY;const hit=screenHead(g.x,g.y);if(hit)paintScalp(hit);return}
 if(g.type==='edit'){const guide=guides.find(h=>h.id===g.guide);if(!guide)return;let p,n;if(g.point===0){const h=screenHead(e.clientX,e.clientY);if(!h)return;p=h.point;n=h.normal;
 const partner=g.pairs?.get(guide.id);
 if(partner===undefined){try{guides=guides.map(h=>h.id===guide.id?reRoot(h,h.id,p,n):h)}catch{}}
 else{
  const a=g.before.guides.find(h=>h.id===guide.id),b=g.before.guides.find(h=>h.id===partner);
  if(!a||!b)return;
  if((a.points[0][0]-center.x)*(p[0]-center.x)<=0||Math.abs(p[0]-center.x)<=.003){notify('Paired root stays on its side. Switch Symmetry off to cross the centre.');return}
  const hit=scalpRay(V(reflectPoint(p,center.x)).sub(scalpCenter),.002);if(!hit){notify('No safe opposite scalp hit · retained last valid pair.');return}
  try{const first=reRoot(a,a.id,p,n),second=reRoot(b,b.id,hit.point,hit.normal);guides=guides.map(h=>h.id===a.id?first:h.id===b.id?second:h)}catch{}
 }
 }
 else{
 const original=g.before.guides.find(h=>h.id===g.guide);if(!original)return;
 if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)return;g.moved=true;
 // Only an adjacent node of this very guide may absorb the dragged free node.
 const neighbors=[g.point-1,g.point+1].filter(i=>i>=0&&i<original.points.length);
 const nearest=neighbors.map(i=>({i,d:Math.hypot(...project(original.points[i]).map((q,j)=>q-[e.clientX,e.clientY][j]))})).sort((a,b)=>a.d-b.d)[0];
 g.merge=!g.soft&&original.points.length>2&&nearest?.d<=14?nearest.i:null;
 if(g.merge!==null){guides=g.pairs?g.before.guides:guides.map(h=>h.id===guide.id?original:h);notify('Snap · release to remove this node (root stays anchored).');rebuild();return}
 const h=$('guideSurfaceSnap').checked?screenHead(e.clientX,e.clientY):null,free=h?V(h.point).addScaledVector(V(h.normal),.004):planePoint(e.clientX,e.clientY,g.plane);if(!free)return;p=A(free);
 const target=g.soft&&!h?A(V(original.points[g.point]).add(free.clone().sub(planePoint(g.x,g.y,g.plane)??V(original.points[g.point])))):p;
 const points=g.soft?moveSoftNodes(original.points,g.point,target,g.weights):original.points.map((x,i)=>i===g.point?p:x);try{const raw=validateGuide({...original,points}),next=$('surfaceComb').checked?constrainCardEdit(original,raw,cardOptions(),hairSurface):raw;
 if(g.pairs){
  const base=g.before.guides,byId=new Map(base.map(h=>[h.id,h])),updated=new Map(),weights=g.multi??new Map([[guide.id,g.weights]]);
  const delta=target.map((v,i)=>v-original.points[g.point][i]);
  const constrain=(src,raw)=>$('surfaceComb').checked?constrainCardEdit(src,raw,cardOptions(),hairSurface):raw;
  for(const {source,partner,weight:w} of symmetryDrivers(weights,g.pairs,guide.id)){
   const src=byId.get(source),dest=byId.get(partner);
   const first=source===guide.id?next:constrain(src,validateGuide({...src,points:moveWeightedGuide(src.points,delta,w)}));
   const second=dest?constrain(dest,validateGuide({...dest,points:reflectedFreeEdit(src,first,dest)})):null;
   updated.set(source,first);if(second)updated.set(partner,second);
  }
  guides=base.map(h=>updated.get(h.id)??h);
 }else if(g.multi?.size>1){
  const delta=target.map((v,i)=>v-original.points[g.point][i]);
  // Evaluate every affected guide against the frozen stroke baseline; all-or-nothing if invalid.
  const updated=g.before.guides.map(src=>{
   if(src.id===guide.id)return next;const weights=g.multi.get(src.id);if(!weights)return src;
   const raw=validateGuide({...src,points:moveWeightedGuide(src.points,delta,weights)});
   return $('surfaceComb').checked?constrainCardEdit(src,raw,cardOptions(),hairSurface):raw;
  });guides=updated;
 }else guides=guides.map(h=>h.id===guide.id?next:h);
 }catch{}
 }
 rebuild();return}
 brush(e,g)
}
function finish(e){if(liveGrab?.id===e.pointerId){releaseLiveGrab();return}
 if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;softHover=null;
 if(g.type==='lockSelect'){const primary=lockSelection.has(g.last)?g.last:lockSelection.has(selected)?selected:lockSelection.list().at(-1)??null;setSelected(primary);notify(lockSelection.size+' marked guides · Edit / Comb / Smooth / Trim stay inside the set.');return}
 try{if(g.type==='draw'){if(!g.moved)createCard(plantGuide(g.points[0],g.normal),g.normal);else if(g.points.length<2||V(g.points[0]).distanceTo(V(g.points.at(-1)))<.006){restore(g.before);notify('Draw a longer stroke from the scalp.');return}else createCard(simplify(g.points),g.normal)}else if(g.type==='edit'&&g.merge!==null&&g.point>0){const original=g.before.guides.find(h=>h.id===g.guide);if(original?.points.length>2){const next=validateGuide({...original,points:original.points.filter((_,i)=>i!==g.point)}),partner=g.before.guides.find(h=>h.id===g.pairs?.get(original.id));const mirror=partner&&partner.points.length===original.points.length?validateGuide({...partner,points:partner.points.filter((_,i)=>i!==g.point)}):null;guides=guides.map(h=>h.id===next.id?next:mirror&&h.id===mirror.id?mirror:h)}}rebuild();commit(g.before);sync();notify(g.type==='draw'?'Card created · live sliders edit the selected card.':g.type==='edit'?(g.merge!==null?'Guide node removed · root retained.':'Guide updated.'):g.type==='mask'?'Scalp mask painted · Apply masks to change the groom.':'Groom stroke applied.')}catch(err){restore(g.before);fail(err)}
}
// Single pointer owner: touch always navigates; Pencil/mouse choose a tool
// or background orbit at pointer-down and never switch mid-stroke.
let navigation=null,toolPointer=null,multiTouch=false,multiMoved=false;
const DRAG_SLOP=6;
function navState(){const a=[...pointer.values()];if(a.length!==2)return null;return {x:(a[0][0]+a[1][0])/2,y:(a[0][1]+a[1][1])/2,d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])}}
function rotate(dx,dy){
 const scale=2*Math.PI/Math.max(1,viewport.clientHeight),s=new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
 s.theta-=dx*scale;s.phi-=dy*scale;s.makeSafe();
 camera.position.copy(orbit.target).add(new T.Vector3().setFromSpherical(s));orbit.update();camera.updateMatrixWorld();dirty=true;
}
function beginOrbit(e){navigation={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};$('brushRing').hidden=true}
function moveOrbit(e){if(navigation?.id!==e.pointerId)return;const dx=e.clientX-navigation.x,dy=e.clientY-navigation.y;if(!navigation.moved&&Math.hypot(dx,dy)<DRAG_SLOP)return;navigation.moved=true;rotate(dx,dy);navigation.x=e.clientX;navigation.y=e.clientY;touchHistory.block()}
function panZoom(){
 const n=navState();if(!n||!touchNav||!touchNav.d){touchNav=n;return}
 if(!multiMoved&&Math.hypot(n.x-touchNav.x,n.y-touchNav.y,n.d-touchNav.d)<10)return;
 multiMoved=true;touchHistory.block();
 camera.updateMatrixWorld();const scale=zoomSpan/(viewport.clientHeight*camera.zoom),right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),delta=right.multiplyScalar(-(n.x-touchNav.x)*scale).addScaledVector(up,(n.y-touchNav.y)*scale);
 camera.position.add(delta);orbit.target.add(delta);camera.zoom=T.MathUtils.clamp(camera.zoom*n.d/touchNav.d,.25,12);camera.updateProjectionMatrix();orbit.update();camera.updateMatrixWorld();resizeNodes();touchNav=n;dirty=true
}
function capture(e){try{canvas.setPointerCapture(e.pointerId)}catch{}e.preventDefault()}
canvas.addEventListener('pointerdown',e=>{
 if(!head||busy||e.button!==0)return;
 if(e.pointerType==='touch'){
  // Ignore palm/finger contacts during an active Pencil/mouse action.
  if(toolPointer!==null||navigation&&pointer.size===0)return;
  touchHistory.down(e.pointerId,e.clientX,e.clientY,performance.now());pointer.set(e.pointerId,[e.clientX,e.clientY]);capture(e);
  if(pointer.size===1&&!multiTouch)beginOrbit(e);
  else{navigation=null;multiTouch=true;touchNav=navState()}
  return;
 }
 if(pointer.size||toolPointer!==null||navigation)return;
 if(start(e))toolPointer=e.pointerId;else beginOrbit(e);
 capture(e);ring(e);
});
canvas.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'){
  if(!pointer.has(e.pointerId))return;
  touchHistory.move(e.pointerId,e.clientX,e.clientY);pointer.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointer.size===2)panZoom();else if(!multiTouch)moveOrbit(e);return;
 }
 ring(e);if(navigation?.id===e.pointerId)moveOrbit(e);else if(toolPointer===e.pointerId)move(e);else if(mode==='edit'&&!busy&&softAmount()>0){const p=findNode(e.clientX,e.clientY);if(p!==softHover){softHover=p;paintSoftNodes()}}
});
canvas.addEventListener('pointerup',e=>{
 if(e.pointerType==='touch'){
  if(!pointer.has(e.pointerId))return;
  pointer.delete(e.pointerId);const a=touchHistory.up(e.pointerId,e.clientX,e.clientY,performance.now());
  const landmarkTap=navigation?.id===e.pointerId&&!navigation.moved&&!multiTouch;
  if(navigation?.id===e.pointerId)navigation=null;
  if(landmarkTap)captureTransplantLandmark(e);
  if(!pointer.size){touchNav=null;multiTouch=false;multiMoved=false}else touchNav=navState();
  if(a)a==='undo'?undo():redoIt();return;
 }
 if(navigation?.id===e.pointerId){const tap=!navigation.moved;navigation=null;if(tap&&!captureTransplantLandmark(e)&&(mode==='select'||mode==='edit')&&!lockSelection.enabled)setSelected(null)}
 if(toolPointer===e.pointerId){toolPointer=null;finish(e)}
 $('brushRing').hidden=true;
});
function resetInput(){releaseLiveGrab();const ids=[...pointer.keys(),toolPointer,navigation?.id];cancelGesture();pointer.clear();touchHistory.reset();touchNav=null;navigation=null;toolPointer=null;multiTouch=false;multiMoved=false;for(const id of ids)if(id!=null&&canvas.hasPointerCapture(id))try{canvas.releasePointerCapture(id)}catch{}$('brushRing').hidden=true}
for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
 if(pointer.has(e.pointerId)||toolPointer===e.pointerId||navigation?.id===e.pointerId)resetInput()
});
canvas.addEventListener('pointerleave',()=>{$('brushRing').hidden=true;if(!gesture){softHover=null;paintSoftNodes()}});
canvas.addEventListener('wheel',e=>{if(busy||!head||gesture||toolPointer!==null||pointer.size||navigation)return;e.preventDefault();camera.zoom=T.MathUtils.clamp(camera.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?.035:.0015)),.25,12);camera.updateProjectionMatrix();resizeNodes();dirty=true},{passive:false});
window.addEventListener('blur',resetInput);window.addEventListener('pagehide',resetInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)resetInput()});
on('undo',undo);on('redo',redoIt);on('texturePreview',()=>appearanceAction(()=>{appearance={...appearance,preview:!appearance.preview};notify(appearance.preview?'Textured hair preview · alpha cutout.':'Solid card preview · geometry editing.')}));on('mirrorDraw',()=>{if(busy||gesture||shapePreview)return;sym=!sym;const button=$('mirrorDraw');button.setAttribute('aria-pressed',String(sym));button.textContent=sym?'Symmetry: On':'Symmetry: Off';coverageCache=null;syncCoverage();if(coveragePreview)updateMaskView();notify(sym?'Symmetry on · new guides, scalp paint, fill and paired guide editing/brushes. Visible same-layer matches only.':'Symmetry off · edit one side freely.')});
on('guideOnly',()=>{if(shapePreview)return;if(coveragePreview)setCoveragePreview(false);if(lockSelection.isolated){lockSelection.setIsolated(false);rebuild();sync();return}guideOnly=!guideOnly;$('guideOnly').setAttribute('aria-pressed',String(guideOnly));rebuild();syncWorkflow();notify(guideOnly?'Guides only · Pencil select/edit; tap again to restore your hair preview.':'Restored your hair preview.')});
$('newGuideLength').oninput=()=>$('newGuideLengthOut').textContent=(+$('newGuideLength').value).toFixed(1)+' cm';
let selectedLengthBefore=null,selectedLengthPairs=null,selectedLengthLock=null;
const lengthControl=$('selectedGuideLength');
function beginSelectedLength(){if(!selectedLengthBefore&&current()){selectedLengthBefore=snapshot();selectedLengthPairs=strokePairs();selectedLengthLock=lockSelection.enabled?new Set(lockSelection.list()):null}}
lengthControl.addEventListener('pointerdown',beginSelectedLength);lengthControl.addEventListener('keydown',beginSelectedLength);
lengthControl.addEventListener('input',()=>{beginSelectedLength();const before=selectedLengthBefore?.guides.find(h=>h.id===selected);if(!before)return;const root=V(before.points[0]),factor=(+lengthControl.value/100)/guideArcLength(before);try{if(selectedLengthLock){const changed=selectedLengthBefore.guides.map(h=>selectedLengthLock.has(h.id)?validateGuide({...h,points:h.points.map((p,i)=>i?p.map((v,k)=>h.points[0][k]+(v-h.points[0][k])*factor):p)}):h);guides=changed;rebuild();sync();return}const next=validateGuide({...before,points:before.points.map((p,i)=>i?A(V(p).sub(root).multiplyScalar(factor).add(root)):p)}),partner=selectedLengthBefore.guides.find(h=>h.id===selectedLengthPairs?.get(before.id)),mirror=partner?validateGuide({...partner,points:partner.points.map((p,i)=>i?p.map((v,k)=>partner.points[0][k]+(v-partner.points[0][k])*factor):p)}):null;guides=guides.map(h=>h.id===next.id?next:mirror&&h.id===mirror.id?mirror:h);rebuild();sync()}catch(e){fail(e)}});
function endSelectedLength(){if(selectedLengthBefore){const b=selectedLengthBefore;selectedLengthBefore=null;selectedLengthPairs=null;selectedLengthLock=null;commit(b);sync()}}
for(const event of ['change','pointerup','blur','keyup'])lengthControl.addEventListener(event,endSelectedLength);
lengthControl.addEventListener('pointercancel',()=>{if(selectedLengthBefore){const b=selectedLengthBefore;selectedLengthBefore=null;selectedLengthPairs=null;selectedLengthLock=null;restore(b)}});
on('guideToggle',()=>{showGuides=!showGuides;$('guideToggle').setAttribute('aria-pressed',String(showGuides));rebuild()});
on('wire',()=>{if(liveSimulation){notify('Apply or Cancel interactive gravity first.');return}wire=!wire;$('wire').setAttribute('aria-pressed',String(wire));rebuild()});
on('panelToggle',()=>{$('panel').hidden=!$('panel').hidden;if(workflow?.stage!=='all')$('layerRail').hidden=$('panel').hidden;$('panelToggle').setAttribute('aria-pressed',String(!$('panel').hidden));resize()});
let sliderBefore=null;
for(const key of ['width','taper','twist','segments','arch']){const input=$(key),begin=()=>{if(!sliderBefore)sliderBefore=snapshot()};input.addEventListener('pointerdown',begin);input.addEventListener('keydown',begin);input.addEventListener('input',()=>{begin();const v=+input.value,g=current();if(g){const next=validateGuide({...g,[key]:v});guides=guides.map(h=>h.id===g.id?next:h)}style={...style,[key]:v};rebuild();sync()});const end=()=>{if(sliderBefore){const b=sliderBefore;sliderBefore=null;commit(b)}};for(const event of ['change','pointerup','blur','keyup'])input.addEventListener(event,end);input.addEventListener('pointercancel',()=>{if(sliderBefore){restore(sliderBefore);sliderBefore=null}})}
for(const [id,text] of [['spread',x=>x],['spreadRadius',x=>x+' cm'],['radius',x=>x+' px'],['strength',x=>Math.round(x*100)+'%']])$(id).oninput=()=>$(id+'Out').textContent=text($(id).value);
$('cardTile').onchange=()=>action(()=>{const g=current(),v=+$('cardTile').value,next={...(g||style)};if(v<0)delete next.tile;else next.tile=v;if(g)guides=guides.map(h=>h.id===g.id?validateGuide(next):h);if(g)cardUVRegions=assignUVRegions(cardUVRegions,guides,{scope:'selected',group,selected,hidden,rect:null}).regions;else newCardUVRegion=null;if(v<0)delete style.tile;else style.tile=v;notify(v<0?'Automatic texture tile.':'Selected texture tile applied.');});
$('cardGroup').onchange=()=>action(()=>{const g=current();if(!g)return;group=$('cardGroup').value;hidden=hidden.filter(x=>x!==group);guides=guides.map(h=>h.id===g.id?validateGuide({...h,group}):h)});
on('clear',()=>action(()=>{lockSelection.end();guides=[];selected=null;layerOverrides={};fibreMaterials={};cardMaterials={};cardUVRegions={};newCardUVRegion=null;modifierStacks={};modifierSource=false;if(workflow?.stage!=='all'){hidden=[];nextId=1;style=defaultStyle();scalpMasks=validateScalpMasks(undefined,head.geometry.attributes.position.count);regionPreview=true;fitWholeStyle=false;guideOnly=true;$('guideOnly').setAttribute('aria-pressed','true');setMode('draw');frame(0)}notify('Cleared all guides · Undo restores them.')}));on('delete',()=>action(()=>{guides=guides.filter(g=>g.id!==selected);selected=null}));
function scalpCopy(g,offset,angle,id){const r=V(g.points[0]).sub(scalpCenter),n=V(g.normal).normalize(),a=new T.Vector3().crossVectors(n,Math.abs(n.y)>.8?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize(),b=new T.Vector3().crossVectors(n,a).normalize();let dir=r.clone().addScaledVector(a,Math.cos(angle)*offset).addScaledVector(b,Math.sin(angle)*offset);const hit=scalpRay(dir,.002);if(!hit)return null;const candidate=reRoot(g,id,hit.point,hit.normal);return candidate}
on('duplicate',()=>action(()=>{const g=current();if(!g||guides.length>=MAX_GUIDES)return;const h=scalpCopy(g,.018,0,nextId);if(!h)throw Error('No neighbouring scalp point.');nextId++;guides.push(h);if(cardUVRegions[g.id])cardUVRegions={...cardUVRegions,[h.id]:cardUVRegions[g.id].slice()};selected=h.id;notify('Duplicated at neighbouring scalp root.')}));
on('mirror',()=>action(()=>{const g=current();if(!g||guides.length>=MAX_GUIDES)return;const m=mirrorGuide(g,nextId,center.x),r=V(m.points[0]).sub(scalpCenter),hit=scalpRay(r,.002);if(!hit)throw Error('No opposite scalp point.');const h=reRoot(m,nextId++,hit.point,hit.normal);guides.push(h);if(cardUVRegions[g.id])cardUVRegions={...cardUVRegions,[h.id]:cardUVRegions[g.id].slice()};selected=h.id;notify('Mirrored card rooted to opposite head surface.')}));
on('distribute',()=>action(()=>{const g=current(),count=Math.min(+$('spread').value,MAX_GUIDES-guides.length),radius=+$('spreadRadius').value/100;if(!g||count<1)return;let added=0;for(let i=0;i<count;i++){const h=scalpCopy(g,radius*Math.sqrt((i+1)/count),i*2.399963,nextId);if(!h)continue;if(guides.some(x=>V(x.points[0]).distanceTo(V(h.points[0]))<.003))continue;h.width=T.MathUtils.clamp(h.width*(.88+.24*((i*37)%11)/10),.004,.12);h.twist=T.MathUtils.clamp(h.twist+((i%3)-1)*8,-180,180);guides.push(h);if(cardUVRegions[g.id])cardUVRegions={...cardUVRegions,[h.id]:cardUVRegions[g.id].slice()};nextId++;added++}if(!added)throw Error('No new scalp roots at this radius.');notify('Distributed '+added+' cards on actual head surface.')}));
function starterHair(kind){
 const wasWhole=fitWholeStyle;lockSelection.end();fitWholeStyle=false;guides=[];selected=null;hidden=[];nextId=1;layerOverrides={};fibreMaterials={};cardMaterials={};cardUVRegions={};newCardUVRegion=null;modifierStacks={};modifierSource=false;
 const settings={crop:{rings:[[.06,3],[.29,9],[.54,15],[.79,20],[1.04,24],[1.28,20]],width:.049,travel:.43},bob:{rings:[[.08,4],[.35,10],[.62,16],[.88,24],[1.11,26]],width:.052,travel:.68},sweep:{rings:[[.08,4],[.31,10],[.57,16],[.82,20],[1.06,24],[1.25,20]],width:.048,travel:.51}}[kind];
 const scale=headSize.y/.345;
 for(const [theta,count] of settings.rings)for(let j=0;j<count;j++){
  const phi=j*2*Math.PI/count+theta*.9,front=Math.cos(phi)>.55,backs=Math.cos(phi)<-.43;
  if(front&&theta>1.2)continue;
  const root=scalpRay(polar(theta,phi),.0035*scale);if(!root)continue;
  const name=front&&theta>.68?'Fringe':theta<.65?'Crown':backs?'Back':'Sides';
  const points=[root.point],dist=settings.travel*(.94+.12*((j*23)%7)/6);
  const frontLimit=kind==='bob'?1.38:1.31,limit=front?frontLimit:(kind==='bob'?1.6:1.79);
  for(let k=1;k<=4;k++){
   const u=k/4,th=Math.min(theta+dist*u,limit-.025*(1-u)),yaw=phi+(kind==='sweep'?.34:kind==='crop'?.10:.025)*u;
   const lift=(.004+.005*Math.sin(Math.PI*u)+(kind==='sweep'?.010*Math.sin(Math.PI*u):0))*scale;
   const hit=scalpRay(polar(th,yaw),lift);if(!hit)continue;const v=V(hit.point);
   if(kind==='bob'&&!front&&k>=2){
    const drop=.14*scale*Math.max(0,u-.25);v.y-=drop;v.addScaledVector(V(hit.normal),.012*scale*u)
   }
   if(!front&&kind==='crop')v.y-=.005*scale*u;
   if(v.distanceTo(V(points.at(-1)))>.001)points.push(A(v));
  }
  if(points.length<2)continue;
  try{guides.push(makeGuide(nextId++,name,points,root.normal,{width:T.MathUtils.clamp(settings.width*scale*(.93+(j%4)*.035)*(theta<.15?.85:1),.004,.12),taper:kind==='bob'?.72:kind==='sweep'?.62:.60,twist:kind==='sweep'?((j%3)-1)*6:0,segments:12,arch:.15}))}catch{}
 }
 group='Crown';if(wasWhole)frame(0);rebuild();sync();notify(kind==='crop'?'Short crop · all cards editable.':kind==='bob'?'Bob · editable scalp-rooted cards.':'Side sweep · editable scalp-rooted cards.')
}
function revealStarterPreview(){if(workflow?.stage!=='all'){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false');regionPreview=false;setMode('view');}}
for(const b of document.querySelectorAll('[data-style]'))b.onclick=()=>action(()=>{starterHair(b.dataset.style);revealStarterPreview()});
function selectArtistStarter(id){
 const preset=STARTER_STYLES.find(s=>s.id===id);if(!preset||!head||busy||gesture||shapePreview)return;
 cancelFibreBuild();busy=true;sync();$('loading').hidden=false;$('loading').textContent='Building '+preset.label+'…';
 // Give the loading state a paint before ray-rooting the full hairstyle.
 setTimeout(()=>{busy=false;try{action(()=>{
  const next=buildStarterStyle(id,{scale:headSize.y/.345,scalpRay:(direction,offset)=>scalpRay(V(direction),offset)});
  if(!next.length)throw Error('Could not seed this hairstyle on the current head.');
  lockSelection.end();guides=next.map(validateGuide);hidden=[];selected=null;group='Crown';nextId=Math.max(...guides.map(g=>g.id))+1;style=defaultStyle();
  strandSettings=validateStrandOptions({...DEFAULT_STRAND_OPTIONS,...preset.strandSettings});layerOverrides={};fibreMaterials={};cardMaterials={};cardUVRegions={};newCardUVRegion=null;modifierStacks={};modifierSource=false;
  fitWholeStyle=true;revealStarterPreview();frameHair(Math.PI/12);notify(preset.label+' · editable guides and tailored strand settings.');
 })}finally{$('loading').hidden=true;sync()}},40);
}
for(const preset of STARTER_STYLES){
 const button=document.createElement('button');button.type='button';button.dataset.artistStyle=preset.id;button.className='artist-preset';
 const thumbnail=STARTER_THUMBNAILS[preset.id];if(thumbnail){const img=document.createElement('img');img.src=thumbnail;img.alt='';img.loading='lazy';button.append(img)}
 const label=document.createElement('span');label.textContent=preset.label;button.append(label);button.onclick=()=>selectArtistStarter(preset.id);$('artistStyles').append(button);
}

function projectObject({bakeModifiers=false}={}){return {format:'PoseLab HairLab',version:ownHead?3:2,head:headRaw,...(ownHead?{ownHead:serializeOwnHead(ownHead)}:{}),guides:evaluatedGuides(),hidden,appearance,strandSettings,...(!bakeModifiers&&Object.keys(modifierStacks).length?{modifierStacks,modifierSourceGuides:guides}:{}),...(Object.keys(layerOverrides).length?{layerOverrides}:{}),...(Object.keys(fibreMaterials).length?{fibreMaterials}:{}),...(Object.keys(cardMaterials).length?{cardMaterials}:{}),...(Object.keys(cardUVRegions).length?{cardUVRegions:pruneCardUVRegions(cardUVRegions,guides)}:{}),...(newCardUVRegion?{newCardUVRegion}:{}),groomView,renderSettings,fitWholeStyle,...(!bakeModifiers&&lastComposition?{makeStyleRecipe:lastComposition}:{}),...(studio.settings.environment!=='off'||studio.settings.environmentStrength!==70?{studioEnvironment:{environment:studio.settings.environment,environmentStrength:studio.settings.environmentStrength}}:{}),...(scalpMasks&&serializeScalpMasks(scalpMasks)?{scalpMasks:serializeScalpMasks(scalpMasks)}:{}),bakeWidth:+$('bakeWidth').value}}
on('sendBody',async()=>{const status=$('finishTransferStatus');status.hidden=false;status.textContent='Preparing editable cards…';try{if(sirCardPanel.hasCards)throw Error('Sisir baked CARDs stay separate. Export them in Cards → Sisir or clear baked cards before sending guides to Body.');if(ownHead)throw Error('Own reference heads have no verified GNM correspondence. Export the aligned head and hair for Nomad.');if(!guides.some(visible))throw Error('Show some hair cards first.');await writeHairHandoff(JSON.stringify(projectObject({bakeModifiers:true})));status.textContent='Sent locally. Open Body Studio and use the latest hairstyle. Send again after further edits.';notify('Editable cards sent locally. Open Body → HairLab / attach → Use latest hairstyle.')}catch(e){status.textContent='Not sent: '+(e?.message||String(e));fail(e)}});
function serializeHairProject(){
 const text=JSON.stringify(projectObject());if(new TextEncoder().encode(text).byteLength>LIBRARY_LIMITS.project)throw Error('Project exceeds 12 MiB. Bake or remove a modifier layer to reduce the portable source and result.');return text;
}
async function prepareHairProject(text){
 if(typeof text!=='string'||text.length>LIBRARY_LIMITS.project||new TextEncoder().encode(text).byteLength>LIBRARY_LIMITS.project)throw Error('HairLab project exceeds 12 MiB.');
 const raw=JSON.parse(text),custom=raw.version===3;if((custom&&(raw.head!==null||!raw.ownHead))||(!custom&&raw.ownHead!==undefined))throw Error('Invalid own reference head project.');const p=validateProject(custom?{...raw,version:2}:raw),ss=validateStrandOptions(raw.strandSettings??DEFAULT_STRAND_OPTIONS),so=validateLayerStrandOverrides(raw.layerOverrides??{}),mp=readModifierProject(raw,p),fm=validateFibreMaterials(raw.fibreMaterials??{}),cm=validateCardMaterials(raw.cardMaterials??{}),uvr=validateCardUVRegions(raw.cardUVRegions??{},p.guides),nur=raw.newCardUVRegion==null?null:validateUVRect(raw.newCardUVRegion),pv=['cards','strands','hybrid','locks','render'].includes(raw.groomView)?raw.groomView:'cards',rs=validateRenderSettings(raw.renderSettings??DEFAULT_RENDER_SETTINGS),bw=Number.isFinite(raw.bakeWidth)&&raw.bakeWidth>=.5&&raw.bakeWidth<=1.5?raw.bakeWidth:1,h=custom?readOwnHead(raw.ownHead):p.head?await parseHeadPack(p.head):await loadDefault(),a=p.appearance||{...defaultAppearance(),preview:false},masks=validateScalpMasks(raw.scalpMasks??undefined,(p.head?h.neutral:h.positions).length/3),env=raw.studioEnvironment??{environment:'off',environmentStrength:70};if(!['off','softbox','warm','cool'].includes(env.environment)||!Number.isFinite(env.environmentStrength)||env.environmentStrength<0||env.environmentStrength>100)throw Error('Invalid saved studio environment.');if(custom){const surface=createHairSurface(h.positions,h.triangles);if([...p.guides,...mp.source].some(g=>surface.closest(g.points[0]).distance>.012))throw Error('Saved own-head guide roots do not match the reference surface.');}if(a.imported!==null)renderAtlas(a);
 const recipe=raw.makeStyleRecipe===undefined?null:validateSavedComposition(raw.makeStyleRecipe);
 return {raw,custom,p,ss,so,mp,fm,cm,uvr,nur,pv,rs,bw,h,a,masks,env,recipe};
}
function applyHairProject({raw,custom,p,ss,so,mp,fm,cm,uvr,nur,pv,rs,bw,h,a,masks,env,recipe}){
 appearance=a;strandSettings=ss;groomView=pv;renderSettings=rs;guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false');lastGroomView=pv==='render'?'cards':pv;$('bakeWidth').value=bw;$('bakeWidthOut').textContent=Math.round(bw*100)+'%';if(custom)setHead(h,null,true);else if(p.head)setHead({positions:h.neutral,quads:h.quads},p.head);else setHead(h,null);layerOverrides=so;fibreMaterials=fm;cardMaterials=cm;cardUVRegions=uvr;newCardUVRegion=nur;modifierStacks=mp.stacks;modifierSource=false;modifierCache=null;scalpMasks=masks;let envFallback=false;try{studio.set(env)}catch{studio.set({environment:'off',environmentStrength:70});envFallback=true}syncStudio();guides=mp.source;lastComposition=recipe;hidden=p.hidden;nextId=Math.max(0,...guides.map(g=>g.id))+1;selected=null;fitWholeStyle=raw.fitWholeStyle===true;if(Object.keys(mp.stacks).length)setMode('view');if(fitWholeStyle)frameHair(0);rebuild();notify(envFallback?'HairLab project reopened; studio environment unsupported, original lights used.':'HairLab project reopened with original guides and reference head.')
}
async function openHairProject(text,libraryName=null){
 if(busy||shapePreview||gesture)return false;
 if(libraryName&&guides.length&&!confirm('Open "'+libraryName+'" with its original reference head? Save your current groom first if needed.'))return false;
 busy=true;sync();
 try{if(typeof text!=='string')text=await text();applyHairProject(await prepareHairProject(text));return true}catch(e){if(libraryName)throw e;fail(e);return false}finally{busy=false;sync()}
}
on('save',()=>{if(!head)return;try{download(serializeHairProject(),'HairLab.posehair','application/json')}catch(e){fail(e)}});
on('open',()=>$('projectFile').click());
$('projectFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;await openHairProject(async()=>{if(f.size>LIBRARY_LIMITS.project)throw Error('HairLab project exceeds 12 MiB.');return f.text()})});
function captureLibraryThumbnail(){
 if(!head||renderPending||shapePreview||(sirCardPanel.hasCards&&sirCardPanel.group.visible))return null;
 try{renderer.render(scene,camera);const thumb=document.createElement('canvas');thumb.width=224;thumb.height=160;const ctx=thumb.getContext('2d');const scale=Math.min(thumb.width/canvas.width,thumb.height/canvas.height),w=canvas.width*scale,h=canvas.height*scale;ctx.fillStyle='#2b323b';ctx.fillRect(0,0,thumb.width,thumb.height);ctx.drawImage(canvas,(thumb.width-w)/2,(thumb.height-h)/2,w,h);const data=thumb.toDataURL('image/jpeg',.72);return data.length<=LIBRARY_LIMITS.thumbnail?data:null}catch{return null}
}
personalLibrary=createPersonalLibrary({currentProject:()=>{if(busy||shapePreview||gesture||!guides.length)throw Error('Finish the current edit before saving a hairstyle.');return serializeHairProject()},validateProject:prepareHairProject,openProject:openHairProject,saveFile:download,captureThumbnail:captureLibraryThumbnail});
on('export',()=>{try{ensureAtlas();const pixels=atlasPixels.slice(),mask=hairCutoutPixels(pixels,appearance.cutoff);$('exportAtlasPreview').getContext('2d').putImageData(new ImageData(pixels,ATLAS_WIDTH,ATLAS_HEIGHT),0,0);let visible=0;for(let i=3;i<pixels.length;i+=4){pixels[i]=mask[i];if(mask[i])visible++}$('exportCutoutPreview').getContext('2d').putImageData(new ImageData(pixels,ATLAS_WIDTH,ATLAS_HEIGHT),0,0);$('exportLookInfo').textContent='1024 × 512 atlas · '+Math.round(appearance.cutoff*100)+'% cutoff · '+Math.round(visible/(ATLAS_WIDTH*ATLAS_HEIGHT)*100)+'% of atlas pixels retained.'+(Object.keys(cardMaterials).length?' Shared source preview only; local tint/cutoff/roughness applied on textured export.':'');$('fibreBakeDiameter').value=renderSettings.diameter;syncFibreBake();$('exportDialog').showModal()}catch(e){fail(e)}});on('closeExport',()=>$('exportDialog').close());on('exportDoneTop',()=>$('exportDialog').close());for(const [id,target] of [['exportJumpCards','exportCardsHeading'],['exportJumpLocks','exportLocksHeading'],['exportJumpFibres','exportFibresHeading']])on(id,()=>$(target).scrollIntoView({block:'start',behavior:'auto'}));
function fibreBakeOptions(){return {quality:$('fibreBakeQuality').value,diameter:+$('fibreBakeDiameter').value,segments:+$('fibreBakeSegments').value,budget:+$('fibreBakeBudget').value,appearance:$('fibreBakeColour').checked?appearance:null,layerMaterials:$('fibreBakeColour').checked?fibreMaterials:{},rootBlend:renderSettings.rootBlend,coverage:renderSettings.coverage,hidden,compact:true}}
function syncFibreBake(){
 const opts=fibreBakeOptions(),plan=fibreBakePlan(evaluatedGuides().filter(visible),effectiveStrands(),opts);
 $('fibreBakeDiameterOut').textContent=opts.diameter.toFixed(2)+' mm';
 const bytes=fibreExportBudget(plan,!!opts.appearance,!!opts.appearance&&Object.keys(fibreMaterials).some(name=>fibreMaterials[name].roughness!==undefined)),mb=n=>(n/1048576).toFixed(1)+' MiB';
 $('fibreBakeInfo').textContent=plan.count.toLocaleString()+' / '+plan.requested.toLocaleString()+' fibres · '+plan.faces.toLocaleString()+' quads · '+plan.vertices.toLocaleString()+' vertices'+(plan.limited?' · quad cap applied (evenly distributed).':'')+' · estimated NOM '+mb(bytes.nom)+' / GLB '+mb(bytes.glb)+'.'+(plan.faces>1000000?' High-memory export; actual device capacity varies. Save your groom first.':'');
 $('fibreNOM').disabled=$('fibreGLB').disabled=!plan.count;
 const live=liveTubePlan(evaluatedGuides().filter(visible),effectiveStrands(),opts,+$('liveTubeCap').value);
 $('liveTubeInfo').textContent=live.count.toLocaleString()+' / '+live.requested.toLocaleString()+' independent native Tubes · grouped by hair region'+(live.limited?' · object cap applied (evenly distributed across guides).':' · all requested fibres.')+' · 13 editable radius/curve controls each · grouped by region.';
 $('liveTubeNOM').disabled=!live.count;
 const blender=blenderFibrePlan(evaluatedGuides(),effectiveStrands(),opts);
 $('blenderFibreInfo').textContent=blender.count.toLocaleString()+' fibres · '+blender.faces.toLocaleString()+' quads'+(blender.limited?' · safety budget applied.':'.');
 $('blenderFibreNOM').disabled=$('blenderFibreJSON').disabled=!blender.count;

}
for(const id of ['fibreBakeQuality','fibreBakeDiameter','fibreBakeSegments','fibreBakeBudget','fibreBakeColour','liveTubeCap'])$(id).addEventListener('input',syncFibreBake);
async function doExport(type){
 if(busy||shapePreview)return;
 try{
  if(type==='atlasPNG'||type==='maskPNG'){ensureAtlas();let pixels=atlasPixels.slice();if(type==='maskPNG')for(let i=0;i<pixels.length;i+=4){const a=pixels[i+3];pixels[i]=pixels[i+1]=pixels[i+2]=a;pixels[i+3]=255}download(await encodeHairPNG(pixels),type==='atlasPNG'?'HairLab-atlas.png':'HairLab-opacity.png','image/png');notify('Exported 1024 × 512 '+(type==='atlasPNG'?'RGBA hair atlas.':'opacity mask.'));return}
  if(type==='liveTubeNOM'){
   const opts=fibreBakeOptions(),cap=+$('liveTubeCap').value;busy=true;sync();$('liveTubeNOM').disabled=$('fibreNOM').disabled=$('fibreGLB').disabled=true;$('liveTubeInfo').textContent='Preparing independently editable tapered Tubes…';
   try{
    await new Promise(resolve=>setTimeout(resolve,50));
    const r=buildLiveFibreNOM(evaluatedGuides(),effectiveStrands(),{...opts,headGeometry:head.geometry},cap);
    downloadNomad(r.bytes,'HairLab-live-tapered-tubes.nom');
    notify('Exported '+r.count.toLocaleString()+' live Nomad Tubes in '+r.groupCount+' region group'+(r.groupCount===1?'':'s')+(r.limited?' (object cap applied).':'.'));
   }finally{busy=false;sync();syncFibreBake()}return;
  }
  if(type==='blenderFibreNOM'||type==='blenderFibreJSON'){
   const opts=fibreBakeOptions();busy=true;sync();$('blenderFibreNOM').disabled=$('blenderFibreJSON').disabled=true;$('blenderFibreInfo').textContent='Preparing Blender fibres…';
   try{
    await new Promise(resolve=>setTimeout(resolve,50));
    const m=buildBlenderFibreMesh(evaluatedGuides(),effectiveStrands(),{...opts,headGeometry:head.geometry});
    if(type==='blenderFibreNOM')downloadNomad(buildFibreNOM(m,{roughness:m.colors?appearance.roughness:.6}),'HairLab-Blender-fibres.nom');
    else download(encodeBlenderCurveData(m),'HairLab-Blender-curves.json','application/json');
    notify('Exported '+m.plan.count.toLocaleString()+' Blender fibres.');
   }finally{busy=false;sync();syncFibreBake()}return;
  }
  if(type==='fibreNOM'||type==='fibreGLB'){
   const opts=fibreBakeOptions();busy=true;sync();$('fibreNOM').disabled=$('fibreGLB').disabled=true;$('fibreBakeInfo').textContent='Baking fibres… large exports can take a moment.';
   try{
    await new Promise(resolve=>setTimeout(resolve,50));
    const m=bakeFibres(evaluatedGuides(),effectiveStrands(),{...opts,headGeometry:head.geometry});
    if(type==='fibreNOM')downloadNomad(buildFibreNOM(m,{roughness:m.colors?appearance.roughness:.6}),'HairLab-baked-fibres.nom');
    else download(buildFibreGLB(m,{roughness:m.colors?appearance.roughness:.78}).bytes,'HairLab-baked-fibres.glb','model/gltf-binary');
    notify('Baked '+m.plan.count.toLocaleString()+' solid fibres · '+m.plan.faces.toLocaleString()+' quads'+(m.colors?' · vertex colour.':'.'));
   }finally{busy=false;sync();syncFibreBake()}return;
  }
  if(['lockNOM','lockOBJ','lockGLB'].includes(type)){
   const m=lockMesh(evaluatedGuides());if(type==='lockNOM')downloadNomad(ownNOM(m,m.positions),'HairLab-sculpt-locks.nom');else if(type==='lockOBJ')download(ownOBJ(m,m.positions),'HairLab-sculpt-locks.obj','text/plain');else download(buildPosedGLB(m,m.positions).bytes,'HairLab-sculpt-locks.glb','model/gltf-binary');notify('Exported '+m.faceGroups.length+' closed-lock quad faces · separate sculptable locks.');return;
  }
  const source=evaluatedGuides(),m=collectStyledCards(source,hidden,{atlas:type==='glb'||type==='nomTextured'||type==='plainGLB'&&Object.keys(cardUVRegions).length>0||(type==='obj'||type==='nom')&&$('atlasUVExport').checked,regions:cardUVRegions});
  if(type==='obj')download(ownOBJ(m,m.positions),'HairLab-cards.obj','text/plain');
  else if(type==='nom')downloadNomad(ownNOM(m,m.positions),'HairLab-cards.nom');
  else if(type==='nomTextured'){ensureAtlas();const a={...appearance},pixels=atlasPixels.slice(),local=clone(cardMaterials),uvs=clone(cardUVRegions);downloadNomad(await buildStyledCardNOM(source,hidden.slice(),uvs,a,local,pixels,encodeHairPNG),'HairLab-textured.nom');}
  else if(type==='plainGLB')download(buildPosedGLB(m,m.positions).bytes,'HairLab-geometry.glb','model/gltf-binary');
  else{ensureAtlas();const a={...appearance},local=clone(cardMaterials),png=await encodeHairPNG(atlasPixels.slice());download(buildStyledCardGLB(m,png,a,local).bytes,'HairLab-textured.glb','model/gltf-binary')}
  notify('Exported '+m.faceGroups.length+' visible quad faces'+(type==='glb'||type==='nomTextured'?' with embedded atlas and card materials.':'.'));
 }catch(e){fail(e)}
}
for(const t of ['obj','nom','nomTextured','glb','plainGLB','atlasPNG','maskPNG','lockNOM','lockOBJ','lockGLB','fibreNOM','fibreGLB','liveTubeNOM','blenderFibreNOM','blenderFibreJSON'])on(t,()=>doExport(t));
function syncStudio(){
 const s=studio.settings;$('studioEnvironment').disabled=!studio.environmentSupported;$('studioEnvironmentStrength').disabled=!studio.environmentSupported||s.environment==='off';$('studioEnvironment').value=s.environment;$('studioEnvironmentStrength').value=s.environmentStrength;$('studioEnvironmentStrengthOut').textContent=s.environmentStrength+'%';for(const [id,key,unit] of [['studioAngle','angle','°'],['studioElevation','elevation','°'],['studioKey','key','%'],['studioFill','fill','%'],['studioRim','rim','%']]){$(id).value=s[key];$(id+'Out').textContent=s[key]+unit}
 $('studioBackground').value=s.background;$('studioPreview').setAttribute('aria-pressed',String(studio.enabled));$('studioModeInfo').textContent=studio.enabled?'BoxLab lighting · alpha-cutout shadows':'Original grooming lights';if(head){head.castShadow=false;head.receiveShadow=studio.enabled;}for(const m of strandGroup.children)if(!m.userData.fibreRender)updateStrandLight(m,appearance,studio.settings,studio.enabled);refreshFibreUniforms();syncFibreControls()
}
on('studioPreview',()=>{studio.toggle();syncStudio();rebuild();notify(studio.enabled?'Studio lighting · realtime alpha-cutout shadows.':'Grooming lights · original preview.')});
for(const [id,key] of [['studioAngle','angle'],['studioElevation','elevation'],['studioKey','key'],['studioFill','fill'],['studioRim','rim']])$(id).oninput=()=>{studio.set({[key]:+$(id).value});syncStudio()};
$('studioBackground').onchange=()=>{studio.set({background:$('studioBackground').value});syncStudio()};
$('studioEnvironment').onchange=()=>{try{studio.set({environment:$('studioEnvironment').value})}catch(e){fail(e)}syncStudio()};$('studioEnvironmentStrength').oninput=()=>{try{studio.set({environmentStrength:+$('studioEnvironmentStrength').value})}catch(e){fail(e)}syncStudio()};
on('resetStudio',()=>{studio.reset();syncStudio()});
on('captureStudio',()=>{
 if(!head||renderPending)return;
 try{const guide=lineGroup.visible,node=nodeGroup.visible;lineGroup.visible=nodeGroup.visible=false;
 renderer.render(scene,camera);canvas.toBlob(blob=>{if(blob){download(blob,'HairLab-studio-render.png','image/png');notify('Clean studio render saved.')}else fail(Error('Could not encode render.'))},'image/png');
 lineGroup.visible=guide;nodeGroup.visible=node;dirty=true
 }catch(e){lineGroup.visible=nodeGroup.visible=true;dirty=true;fail(e)}
});
syncStudio();
function syncAppearance(){
 const imported=appearance.imported!==null,preset=Object.entries(HAIR_COLOURS).find(([,pair])=>pair[0]===appearance.base&&pair[1]===appearance.highlight);
 $('appearanceStatus').textContent=(imported?'Imported PNG atlas':'Procedural atlas')+' · '+(textured()?'RGBA cutout':'solid geometry preview');
 $('texturePreview').setAttribute('aria-pressed',String(appearance.preview));$('hairColour').value=preset?.[0]||'';$('hairColour').disabled=imported;
 $('proceduralTools').hidden=imported;$('useProcedural').hidden=!imported;
 $('hairBase').value=appearance.base;$('hairHighlight').value=appearance.highlight;
 for(const key of ['density','variation','highlightStrength','cutoff','roughness']){$(key).value=appearance[key];$(key+'Out').textContent=Math.round(appearance[key]*100)+'%'}
}
const fibreMaterialKnobs=[['fibreLayerBase','base'],['fibreLayerHighlight','highlight'],['fibreLayerHighlightStrength','highlightStrength'],['fibreLayerRoughness','roughness']];
function syncLayerMaterial(){
 const shown=fibreMaterialFor(appearance,renderSettings,fibreMaterials,group),local=fibreMaterials[group]??{};
 $('fibreLayerMaterialName').textContent=group+' · '+Object.keys(local).length+' local fields. Other fields inherit global settings.';
 $('resetFibreLayerMaterial').disabled=busy||!!shapePreview||!Object.keys(local).length;
 for(const [id,key] of fibreMaterialKnobs){$(id).value=shown[key];$(id).disabled=busy||!!shapePreview;$(id+'Out').textContent=(typeof shown[key]==='number'?Math.round(shown[key]*100)+'% · ':'')+(Object.hasOwn(local,key)?'local':'global');$('inherit'+id).disabled=busy||!!shapePreview||!Object.hasOwn(local,key);}
}
function setFibreLayerField(name,key,value){
 const next={...fibreMaterials,[name]:{...fibreMaterials[name],[key]:value}};
 fibreMaterials=validateFibreMaterials(next);refreshFibreUniforms();syncLayerMaterial();
}
let fibreMaterialBefore=null,materialStrokeGroup=null;
for(const [id,key] of fibreMaterialKnobs){
 const input=$(id),isColor=input.type==='color';
 function begin(){if(!fibreMaterialBefore){fibreMaterialBefore=snapshot();materialStrokeGroup=group}}
 function end(){if(fibreMaterialBefore){const b=fibreMaterialBefore;fibreMaterialBefore=null;materialStrokeGroup=null;commit(b)}}
 input.addEventListener('input',()=>{if(busy||shapePreview||!head)return;begin();setFibreLayerField(materialStrokeGroup,key,isColor?input.value:+input.value)});
 for(const e of isColor?['change','blur']:['change','pointerup','keyup','blur'])input.addEventListener(e,end);
 input.addEventListener('pointercancel',()=>{if(fibreMaterialBefore){const b=fibreMaterialBefore;fibreMaterialBefore=null;materialStrokeGroup=null;restore(b)}});
 on('inherit'+id,()=>fibreMaterialAction(()=>{const next={...fibreMaterials,[group]:{...fibreMaterials[group]}};delete next[group][key];fibreMaterials=validateFibreMaterials(next);}));
}
function fibreMaterialAction(fn){if(busy||shapePreview||!head)return;const b=snapshot();fn();refreshFibreUniforms();commit(b);syncLayerMaterial()}
on('resetFibreLayerMaterial',()=>fibreMaterialAction(()=>{const n={...fibreMaterials};delete n[group];fibreMaterials=n}));
on('previewFibreLayerMaterial',()=>{if(!head||busy||shapePreview)return;setGroomView('render')});
function syncCardMaterial(){
 const local=cardMaterials[group]??{},a=cardMaterialFor(appearance,cardMaterials,group),locked=busy||!!shapePreview;
 $('cardMaterialStatus').textContent=group+' · '+(Object.keys(local).length?'Local overrides':'Shared source material');
 for(const [id,k] of [['cardTint','tint'],['cardRoughness','roughness'],['cardCutoff','cutoff']]){
  $(id).value=a[k];$(id).disabled=locked;$(id+'Inherit').disabled=locked||!Object.hasOwn(local,k);
  if(k!=='tint')$(id+'Out').textContent=Math.round(a[k]*100)+'% · '+(Object.hasOwn(local,k)?'local':'global');
 }
 $('cardMaterialReset').disabled=locked||!Object.keys(local).length;
}
function cardMaterialAction(fn){
 if(busy||shapePreview||!head)return;
 const before=snapshot();try{fn();cardMaterials=validateCardMaterials(cardMaterials);refreshAppearance();sync();commit(before)}catch(e){restore(before);fail(e)}
}
let cardMaterialStroke=null;
for(const [id,k] of [['cardTint','tint'],['cardRoughness','roughness'],['cardCutoff','cutoff']]){
 const input=$(id),begin=()=>{if(!cardMaterialStroke)cardMaterialStroke={before:snapshot(),group}},end=()=>{
  if(cardMaterialStroke){const b=cardMaterialStroke.before;cardMaterialStroke=null;commit(b)}
 };
 input.addEventListener('input',()=>{if(busy||shapePreview||!head)return;begin();const g=cardMaterialStroke.group;cardMaterials=validateCardMaterials({...cardMaterials,[g]:{...cardMaterials[g],[k]:k==='tint'?input.value:+input.value}});refreshAppearance();syncCardMaterial();});
 for(const e of ['change','pointerup','keyup','blur'])input.addEventListener(e,end);
 input.addEventListener('pointercancel',()=>{if(cardMaterialStroke){const b=cardMaterialStroke.before;cardMaterialStroke=null;restore(b)}});
 on(id+'Inherit',()=>cardMaterialAction(()=>{const f={...cardMaterials[group]};delete f[k];cardMaterials={...cardMaterials,[group]:f}}));
}
on('cardMaterialReset',()=>cardMaterialAction(()=>{const n={...cardMaterials};delete n[group];cardMaterials=n}));
function appearanceAction(fn){if(busy||!head||shapePreview)return;const before=snapshot();try{fn();appearance=validateAppearance(appearance);refreshAppearance();commit(before);sync()}catch(e){restore(before);fail(e)}}
let lookBefore=null,lookFrame=0;
function queueLook(){if(!lookFrame)lookFrame=requestAnimationFrame(()=>{lookFrame=0;refreshAppearance()})}
function finishLook(){if(lookFrame){cancelAnimationFrame(lookFrame);lookFrame=0}refreshAppearance()}
for(const [id,key] of [['density','density'],['variation','variation'],['highlightStrength','highlightStrength'],['cutoff','cutoff'],['roughness','roughness'],['hairBase','base'],['hairHighlight','highlight']]){
 const input=$(id),isColor=input.type==='color',begin=()=>{if(!lookBefore)lookBefore=snapshot()};
 input.addEventListener('input',()=>{begin();appearance=validateAppearance({...appearance,[key]:isColor?input.value:+input.value});if(key==='cutoff'||key==='roughness')refreshAppearance();else queueLook();sync()});
 const end=()=>{if(lookBefore){const b=lookBefore;lookBefore=null;finishLook();commit(b)}};
 for(const ev of isColor?['change','blur']:['change','pointerup','keyup','blur'])input.addEventListener(ev,end);
 if(!isColor){input.addEventListener('pointerdown',begin);input.addEventListener('keydown',begin);input.addEventListener('pointercancel',()=>{if(lookBefore){const b=lookBefore;lookBefore=null;restore(b)}})}
}
$('hairColour').onchange=()=>appearanceAction(()=>{const pair=HAIR_COLOURS[$('hairColour').value];if(pair)appearance={...appearance,base:pair[0],highlight:pair[1]}});
on('reseed',()=>appearanceAction(()=>{appearance={...appearance,seed:appearance.seed%2147483646+1}}));
on('resetAppearance',()=>appearanceAction(()=>{appearance=defaultAppearance()}));
on('useProcedural',()=>appearanceAction(()=>{appearance={...appearance,imported:null}}));
$('atlasFile').addEventListener('change',async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||busy||!head)return;
 try{
  if(f.size>8*1024*1024||f.size<33)throw Error('Choose a PNG under 8 MiB.');const header=new Uint8Array(await f.slice(0,33).arrayBuffer()),v=new DataView(header.buffer);
  if(header[0]!==137||header[1]!==80||header[2]!==78||header[3]!==71||String.fromCharCode(...header.slice(12,16))!=='IHDR')throw Error('Choose a valid transparent PNG.');
  const w=v.getUint32(16),h=v.getUint32(20);if(w<128||h<64||w>4096||h>4096||w%4!==0||w*h>16777216)throw Error('Use four equal columns, width 128–4096 divisible by 4, height 64–4096.');
  let img;try{img=await createImageBitmap(f)}catch{const url=URL.createObjectURL(f);try{img=new Image();img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}}
  const c=document.createElement('canvas');c.width=ATLAS_WIDTH;c.height=ATLAS_HEIGHT;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,ATLAS_WIDTH,ATLAS_HEIGHT);img.close?.();const pixels=validateImportedPixels(ctx.getImageData(0,0,ATLAS_WIDTH,ATLAS_HEIGHT).data),encoded=encodeAtlas(pixels);
  appearanceAction(()=>{appearance={...appearance,imported:encoded,preview:true};notify('Imported local RGBA atlas · four tiles.')});
 }catch(err){fail(err)}
});
// H5–H7 share the same guide source. Shape preview never mutates the
// committed guides, and derived strand/lock views never modify card topology.
function resetGroomKnobs(){for(const [id,key,value] of groomKnobs){$(id).value=value;$(id+'Out').textContent=Math.round(value*100)+'%'}}
function syncGroom(){
 const preview=!!shapePreview,cardPreview=preview&&shapeOwner==='card',localPreview=preview&&shapeOwner==='local',active=guides.filter(visible).length;
 const layerMode=$('strandScope').value==='layer',shown=layerMode?{...strandSettings,...layerOverrides[group]}:strandSettings;
 $('strandLayerName').textContent=layerMode?group+' · '+Object.keys(layerOverrides[group]??{}).length+' overrides. Other controls inherit global settings.':'Global · layers retain their explicit overrides.';
 $('strandLayerReset').hidden=!layerMode;$('strandLayerReset').disabled=preview||busy||!layerOverrides[group];
 $('strandScope').disabled=preview||busy;
 for(const [id,key] of strandKnobs){$(id).value=shown[key];$(id+'Out').textContent=(key==='density'?String(shown[key]):Math.round(shown[key]*100)+'%')+(layerMode?(Object.hasOwn(layerOverrides[group]??{},key)?' · local':' · global'):'')}
 $('groomView').value=groomView;$('strandToggle').setAttribute('aria-pressed',String(groomView==='strands'||groomView==='hybrid'));$('renderToggle').setAttribute('aria-pressed',String(groomView==='render'));syncFibreControls();
 $('groomApply').disabled=$('groomCancel').disabled=!preview||shapeOwner!=='gravity';$('cardShapeApply').disabled=$('cardShapeCancel').disabled=!cardPreview;$('localApply').disabled=$('localCancel').disabled=!localPreview;
 $('groomShapeStatus').textContent=preview?'Live preview · Apply shape or Cancel. Finger can orbit.':'Drag a slider to preview. Roots and guide lengths stay fixed.';
 $('groomScope').querySelector('[value=selected]').disabled=!current()||!visible(current());
 if($('groomScope').value==='selected'&&!current())$('groomScope').value='all';
 workflow?.setLocked(preview||busy);
 const owner=shapeOwner==='compose'?'makeStyleSection':shapeOwner==='transfer'?'headSection':shapeOwner==='live'?'settleSection':localPreview?'localSection':cardPreview?'cardShapeSection':'groomShapeSection';
 for(const section of $('panel').querySelectorAll(':scope > section')){
  const locked=preview&&section.id!==owner&&(shapeOwner==='transfer'||section.id!=='strandSection'&&!section.querySelector('#studioTools'));
  // Keep summaries and scroll navigation usable while the geometry transaction is pending.
  for(const child of section.children){
   if(child.tagName==='DETAILS'){for(const content of child.children)if(content.tagName!=='SUMMARY')content.inert=locked}
   else child.inert=locked;
  }
 }
 $('previewActions').hidden=!preview;
 $('previewOwner').textContent=shapeOwner==='compose'?'Make-a-Style · replace on Apply':shapeOwner==='transfer'?'Head transfer · inspect Front and Side':shapeOwner==='live'?'Interactive gravity preview':localPreview?'Local styling preview':cardPreview?'Card shaping preview':'Gravity & groom preview';
 for(const b of $('modes').querySelectorAll('button'))b.disabled=preview&&b.dataset.mode!=='view';
 $('mirrorDraw').disabled=preview||busy||!head;
 for(const id of ['save','open','export','sendBody','undo','redo'])if(preview)$(id).disabled=true;
 if(!preview)$('open').disabled=busy;
 $('bakeAtlas').disabled=$('bakeCards').disabled=preview||!active||busy;$('previewLocks').disabled=!active||busy;
 for(const [id] of strandKnobs)$(id).disabled=preview||busy;
 $('strandSeed').disabled=preview||busy;
}
function updateGroomShape(){
 if(!head||busy||shapePreview&&shapeOwner!=='gravity')return;
 shapeOwner='gravity';const scope=$('groomScope').value,targets=guides.filter(g=>visible(g)&&(scope==='all'||scope==='group'&&g.group===group||scope==='selected'&&g.id===selected));
 if(!targets.length){shapePreview=null;rebuild();sync();notify('Choose a visible guide or group first.');return}
 const options=Object.fromEntries(groomKnobs.map(([id,key])=>[key,+$(id).value]));
 const shaped=shapeGroom(targets,options).map(validateGuide),map=new Map(shaped.map(g=>[g.id,g]));
 shapePreview=guides.map(g=>map.get(g.id)??g);rebuild();sync();
}
function queueGroomShape(){
 for(const [id] of groomKnobs)$(id+'Out').textContent=Math.round(+$(id).value*100)+'%';
 if(!groomFrame)groomFrame=requestAnimationFrame(()=>{groomFrame=0;try{updateGroomShape()}catch(e){shapePreview=null;rebuild();sync();fail(e)}})
}
function finishShapePreview(apply){
 if(shapeOwner==='compose')finishComposition(apply);
 else if(shapeOwner==='transfer')finishTransplant(apply);
 else if(shapeOwner==='live')finishLiveSimulation(apply);
 else if(shapeOwner==='card')finishCardShape(apply);
 else if(shapeOwner==='local')finishLocalStyle(apply);
 else finishGroomShape(apply);
}
on('previewApply',()=>finishShapePreview(true));on('previewCancel',()=>finishShapePreview(false));
function finishGroomShape(apply){
 if(shapeOwner!=='gravity')return;if(groomFrame){cancelAnimationFrame(groomFrame);groomFrame=0;updateGroomShape()}
 const proposed=shapePreview;shapePreview=null;resetGroomKnobs();
 if(apply&&proposed)action(()=>{guides=proposed;notify('Groom shape applied · Undo restores original guides.')});
 else{rebuild();sync();notify('Groom preview cancelled.')}
}
for(const [id] of groomKnobs)$(id).oninput=queueGroomShape;
$('groomScope').onchange=()=>{if(shapePreview)queueGroomShape()};
on('groomApply',()=>finishGroomShape(true));on('groomCancel',()=>finishGroomShape(false));
function layoutGroomStudio(){
 if(head&&studio.enabled&&!gesture){const box=bounds.clone();for(const m of [...cardGroup.children,...strandGroup.children]){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox)}studio.layout(box);renderer.shadowMap.needsUpdate=true}
}
function cancelFibreBuild(){
 renderRevision++;if(renderTimer)clearTimeout(renderTimer);renderTimer=0;renderPending=false;
}
function refreshFibreUniforms(){
 for(const mesh of strandGroup.children)updateFibreRender(mesh,appearance,studio.settings,renderSettings,canvas.height,studio.enabled,fibreMaterials);
 if(groomView==='render'&&studio.enabled)renderer.shadowMap.needsUpdate=true;dirty=true;
}
function updateAutoFibreLOD(){
 const mesh=strandGroup.children.find(m=>m.userData.fibreLOD);
 if(!mesh)return;
 const changed=applyFibreLOD(mesh,fibreLOD.level),st=mesh.userData.fibreStats,current=mesh.userData.fibreLOD.levels[fibreLOD.level];
 if(changed){renderer.shadowMap.needsUpdate=true;dirty=true}
 const info='Auto · '+current.count.toLocaleString()+' / '+st.count.toLocaleString()+' fibres · '+current.triangles.toLocaleString()+' drawn triangles'+(fibreLOD.performance<fibreLOD.distance?' · performance limit':' · zoom detail')+'. Full mesh '+(st.bytes/1048576).toFixed(1)+' MiB; export unchanged.';
 if($('fibreLODInfo').textContent!==info)$('fibreLODInfo').textContent=info;
 if(changed)$('strandCount').textContent=current.count.toLocaleString()+' render fibres · Auto';
}
function syncFibreControls(){
 $('fibreAutoLOD').checked=autoFibreLOD;
 if(!autoFibreLOD)$('fibreLODInfo').textContent='Manual detail · selected quality at all zooms. Auto changes only drawn fibres, not export.';
 else if(groomView!=='render'||guideOnly||wire||coveragePreview||!strandGroup.children.some(m=>m.userData.fibreLOD))$('fibreLODInfo').textContent='Auto armed · applies to dense fibre preview only.';
 if(renderPending&&autoFibreLOD)$('fibreLODInfo').textContent='Auto · preparing the selected maximum fibre quality…';

 $('fibreQuality').value=renderSettings.quality;$('fibreDiameter').value=renderSettings.diameter;$('fibreGloss').value=renderSettings.gloss;$('fibreAmbient').value=renderSettings.ambient;$('fibreShadow').checked=renderSettings.shadow;$('fibreCardCore').checked=renderSettings.cardCore;$('fibreCoverage').value=renderSettings.coverage;$('fibreCoverageOut').textContent=Math.round(renderSettings.coverage*100)+'%';
 $('fibreDiameterOut').textContent=renderSettings.diameter.toFixed(2)+' mm';$('fibreGlossOut').textContent=Math.round(renderSettings.gloss*100)+'%';$('fibreAmbientOut').textContent=Math.round(renderSettings.ambient*100)+'%';
 for(const [id,key] of [['fibreRootBlend','rootBlend'],['fibreScatter','scatter'],['fibreContact','contact'],['fibreArtistFinish','finish']]){$(id).value=renderSettings[key];$(id+'Out').textContent=Math.round(renderSettings[key]*100)+'%'}$('fibreAdaptive').checked=renderSettings.adaptive;
 $('captureStudio').disabled=renderPending;$('studioModeInfo').textContent=studio.enabled?(groomView==='render'?'Dense fibre lighting · shadows '+(renderSettings.shadow?'ON':'OFF'):'BoxLab lighting · alpha-cutout shadows'):'Original grooming lights';
}
function queueFibreBuild(source){
 const revision=renderRevision;renderPending=true;
 $('fibreStatus').textContent='Updating dense fibres…';$('strandCount').textContent='Rendering fibres…';syncFibreControls();cardGroup.visible=!strandGroup.children.length||renderSettings.cardCore;dirty=true;
 // Let the browser paint the loading hint before bounded CPU path sampling.
 renderTimer=setTimeout(()=>{
  if(revision!==renderRevision||groomView!=='render'||wire)return;
  renderTimer=0;
  try{
   const mesh=makeFibreRender(source.filter(visible),effectiveStrands(),appearance,studio.settings,renderSettings,canvas.height,head.geometry,fibreMaterials,autoFibreLOD);
   if(revision!==renderRevision){mesh.geometry.dispose();mesh.material.dispose();mesh.customDepthMaterial.dispose();return}
   disposeChildren(strandGroup);strandGroup.add(mesh);cardGroup.visible=renderSettings.cardCore;refreshFibreUniforms();layoutGroomStudio();
   const st=mesh.userData.fibreStats;$('strandCount').textContent=st.count.toLocaleString()+' render fibres';$('fibreStatus').textContent=st.count.toLocaleString()+' fibres · '+st.triangles.toLocaleString()+' triangles · '+(st.bytes/1048576).toFixed(1)+' MiB geometry · '+st.anchored.toLocaleString()+' roots anchored';
   if(autoFibreLOD){fibreLOD.idle();fibreLOD.project(viewport.clientHeight*headSize.y*camera.zoom/zoomSpan);updateAutoFibreLOD()}
   if(mode==='view')notify('Dense fibre render · select a tool to groom, finger to orbit.');
  }catch(e){cardGroup.visible=!strandGroup.children.length||renderSettings.cardCore;$('fibreStatus').textContent='Render unavailable; try Draft.';fail(e)}
  finally{renderPending=false;syncFibreControls();dirty=true}
 },40);
}
function refreshGroomView(){
 cancelFibreBuild();
 const active=shownGuides().filter(visible);
 const inspectMask=mode==='mask'&&$('maskHideHair').checked||coveragePreview;
 // Retain the previous fibre geometry until the next valid render is ready;
 // repeated brush movement must not flash back to cards.
 const keepFibre=groomView==='render'&&!lockGuideView()&&!wire&&!inspectMask&&active.length&&strandGroup.children.some(m=>m.userData.fibreRender);
 if(!keepFibre)disposeChildren(strandGroup);
 if(lockGuideView()&&!inspectMask){cardGroup.visible=false;lineGroup.visible=nodeGroup.visible=mode!=='mask';studio.setFibreShadows(false);$('strandCount').textContent=lockSelection.isolated?'Isolated marked guides · full groom retained':'Guide-only view · hair preview retained';dirty=true;return}
 if(inspectMask){cardGroup.visible=lineGroup.visible=nodeGroup.visible=false;studio.setFibreShadows(false);$('strandCount').textContent='Scalp inspection · hair hidden by choice';dirty=true;return}
 lineGroup.visible=nodeGroup.visible=(groomView!=='render'||wire||mode!=='view')&&mode!=='mask';studio.setFibreShadows(groomView==='render'&&!wire&&renderSettings.shadow);
 if(groomView!=='render'){$('fibreStatus').textContent='Use Render to enter the dense studio preview.'}

 cardGroup.visible=groomView==='cards'||groomView==='hybrid'||wire;
 if(groomView==='cards'||wire){$('strandCount').textContent=wire&&groomView!=='cards'?'Wire · strand preview paused':'Editable guide cards';layoutGroomStudio();return}
 const source=shownGuides();
 if(!active.length){$('strandCount').textContent='No visible groom';$('fibreStatus').textContent='No visible groom. Draw or show guides.';layoutGroomStudio();return}
 if(groomView==='render'){queueFibreBuild(source);return}
 try{
  const opts={...effectiveStrands(),...(gesture?{densityLimit:Math.max(1,Math.floor(1024/active.length))}:{})};
  const strands=generateStrands(active,opts);
  if(groomView==='locks'){
   const m=bakeLocks(source,strands,{widthScale:+$('bakeWidth').value,hidden});
   const mesh=new T.Mesh(meshGeo(m.positions,m.triangles),new T.MeshStandardMaterial({color:appearance.base,roughness:.47,side:T.DoubleSide}));
   mesh.castShadow=mesh.receiveShadow=studio.enabled;strandGroup.add(mesh);
   $('strandCount').textContent=active.length+' locks · '+m.faceGroups.length+' quads';
  }else{
   strandGroup.add(makeStrandPreview(strands,appearance,studio.settings,studio.enabled));
   $('strandCount').textContent=strands.length.toLocaleString()+' individual hairs'+(strands.length>=MAX_STRANDS?' · preview limit':'');
  }
 }catch(e){cardGroup.visible=true;$('strandCount').textContent='Preview unavailable';fail(e)}
 layoutGroomStudio();
}
function setGroomView(view){if(transplantPreview){notify('Apply or Cancel head transfer before changing the render mode.');return}if(coveragePreview)setCoveragePreview(false);if(liveSimulation){notify('Apply or Cancel interactive gravity first.');return}if(lockSelection.isolated){lockSelection.setIsolated(false);rebuild();syncLockSelection()}if(guideOnly){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false')}if(view==='render'&&groomView!=='render')lastGroomView=groomView;groomView=view;if(view!=='cards'&&wire){wire=false;$('wire').setAttribute('aria-pressed','false');rebuild()}else refreshGroomView();if(studio.enabled)renderer.shadowMap.needsUpdate=true;syncGroom();syncWorkflow();dirty=true;notify(view==='strands'?'Actual individual guide-following strands.':view==='hybrid'?'Textured cards plus individual strands.':view==='locks'?'Closed solid sculpt locks · guides remain editable.':view==='render'?'Building dense fibre preview…':'Editable textured cards.')}
$('groomView').onchange=()=>setGroomView($('groomView').value);on('strandToggle',()=>setGroomView(groomView==='strands'||groomView==='hybrid'?'cards':'strands'));
on('renderToggle',()=>{if(transplantPreview){notify('Apply or Cancel head transfer first.');return}if(liveSimulation){notify('Apply or Cancel interactive gravity first.');return}if(guideOnly&&groomView==='render'){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false');rebuild();return}if(groomView==='render'){setGroomView(lastGroomView);return}setGroomView('render');if(!$('panel').hidden&&workflow?.stage==='all'){$('studioTools').open=true;$('fibreSettings').scrollIntoView({block:'start',behavior:'auto'})}});
$('fibreAutoLOD').onchange=()=>{if(busy||shapePreview||gesture){syncFibreControls();return}autoFibreLOD=$('fibreAutoLOD').checked;fibreLOD.reset();cancelProfile('Detail mode changed. Measure again.');if(groomView==='render')refreshGroomView();syncFibreControls()};
$('fibreQuality').onchange=()=>{fibreLOD.reset();renderSettings=validateRenderSettings({...renderSettings,quality:$('fibreQuality').value});if(groomView==='render')refreshGroomView();else setGroomView('render');syncFibreControls()};
for(const [id,key] of [['fibreDiameter','diameter'],['fibreGloss','gloss'],['fibreAmbient','ambient'],['fibreRootBlend','rootBlend'],['fibreScatter','scatter'],['fibreContact','contact'],['fibreArtistFinish','finish']])$(id).oninput=()=>{renderSettings=validateRenderSettings({...renderSettings,[key]:+$(id).value});refreshFibreUniforms();syncFibreControls()};
$('fibreAdaptive').onchange=()=>{renderSettings=validateRenderSettings({...renderSettings,adaptive:$('fibreAdaptive').checked});refreshFibreUniforms();syncFibreControls()};
let coverageTimer=0;
$('fibreCoverage').oninput=()=>{renderSettings=validateRenderSettings({...renderSettings,coverage:+$('fibreCoverage').value});syncFibreControls();clearTimeout(coverageTimer);coverageTimer=setTimeout(()=>{if(groomView==='render')refreshGroomView()},150)};
$('fibreCardCore').onchange=()=>{renderSettings=validateRenderSettings({...renderSettings,cardCore:$('fibreCardCore').checked});if(groomView==='render'&&!lockGuideView()&&!renderPending){cardGroup.visible=renderSettings.cardCore;renderer.shadowMap.needsUpdate=true;dirty=true}syncFibreControls()};
$('fibreShadow').onchange=()=>{renderSettings=validateRenderSettings({...renderSettings,shadow:$('fibreShadow').checked});studio.setFibreShadows(groomView==='render'&&!guideOnly&&renderSettings.shadow);refreshFibreUniforms();syncFibreControls()};

function setStrandField(key,value){
 if($('strandScope').value==='layer'){
  layerOverrides=validateLayerStrandOverrides({...layerOverrides,[group]:{...layerOverrides[group],[key]:value}});
 }else strandSettings=validateStrandOptions({...strandSettings,[key]:value});
}
$('strandScope').onchange=()=>{finishStrandEdit();syncGroom()};
on('strandLayerReset',()=>action(()=>{const next={...layerOverrides};delete next[group];layerOverrides=next;if(groomView==='cards')groomView='strands';notify(group+' strand settings now inherit global values.')}));
function finishStrandEdit(){
 if(strandFrame){cancelAnimationFrame(strandFrame);strandFrame=0;refreshGroomView();dirty=true}
 if(strandBefore){const b=strandBefore;strandBefore=null;commit(b)}
}
for(const [id,key] of strandKnobs){const input=$(id),begin=()=>{if(!strandBefore)strandBefore=snapshot()};
 input.addEventListener('pointerdown',begin);input.addEventListener('keydown',begin);
 input.addEventListener('input',()=>{begin();setStrandField(key,+input.value);if(groomView==='cards')groomView='strands';$(id+'Out').textContent=key==='density'?input.value:Math.round(+input.value*100)+'%';if(!strandFrame)strandFrame=requestAnimationFrame(()=>{strandFrame=0;refreshGroomView();syncGroom();dirty=true})});
 for(const event of ['change','pointerup','keyup','blur'])input.addEventListener(event,finishStrandEdit);
 input.addEventListener('pointercancel',()=>{if(strandBefore){const b=strandBefore;strandBefore=null;restore(b)}});
}
on('strandSeed',()=>action(()=>{setStrandField("seed",(($("strandScope").value==="layer"?layerOverrides[group]?.seed:undefined)??strandSettings.seed)%2147483646+1);if(groomView==='cards')groomView='strands';notify('New deterministic strand distribution.')}));
$('bakeWidth').oninput=()=>{$('bakeWidthOut').textContent=Math.round(+$('bakeWidth').value*100)+'%';if(groomView==='locks'){refreshGroomView();dirty=true}};
on('bakeCards',()=>action(()=>{
 const source=evaluatedGuides(),active=source.filter(visible),baked=bakeCards(active,visibleStrands(source),{widthScale:+$('bakeWidth').value}),byId=new Map(baked.map(g=>[g.id,validateGuide(g)]));
 guides=guides.map(g=>byId.get(g.id)??g);modifierStacks=Object.fromEntries(Object.entries(modifierStacks).filter(([name])=>hidden.includes(name)));groomView='cards';notify('Baked '+baked.length+' strand bundles into editable atlas cards · Undo restores guides.');
}));
on('previewLocks',()=>setGroomView('locks'));
// H10: one source-head vertex field per channel. Masks are non-destructive
// until explicitly applied. Each Pencil stroke is a single history operation.
function syncMask(){
 $('localBrush').setAttribute('aria-pressed',String(mode==='local'));
 const active=mode==='mask';$('maskMode').setAttribute('aria-pressed',String(active));$('maskDone').hidden=!active;
 $('maskRadius').value=$('radius').value;$('maskRadiusOut').textContent=$('radius').value+' px';$('maskStrength').value=$('strength').value;$('maskStrengthOut').textContent=Math.round(+$('strength').value*100)+'%';
 const m=scalpMasks&&serializeScalpMasks(scalpMasks);$('maskApply').disabled=!m||busy||!!shapePreview;$('maskReset').disabled=!m||busy;
}
function updateMaskView(){
 if(!head||!scalpMasks)return;
 const active=mode==='mask'||(regionPreview||coveragePreview)&&!!scalpRegions;if(headMat.vertexColors!==active){headMat.vertexColors=active;headMat.color.set(active?0xffffff:0xaeb8c0);headMat.needsUpdate=true}
 if(active){const col=mode==='mask'?maskColors(scalpMasks,$('maskChannel').value):coveragePreview?coverageMeasure().colors:scalpRegions.colors(regionChoice,scalpMasks);let attribute=head.geometry.getAttribute('color');if(!attribute){attribute=new T.BufferAttribute(col,3);head.geometry.setAttribute('color',attribute)}else{attribute.array.set(col);attribute.needsUpdate=true}dirty=true}
}
function paintScalp(hit){
 const channel=$('maskChannel').value,radius=+ $('radius').value*zoomSpan/(Math.max(1,viewport.clientHeight)*camera.zoom),c={point:hit.surfacePoint??hit.point,faceIndex:hit.faceIndex,radius:Math.max(.001,Math.min(.12,radius)),target:+$('maskValue').value,strength:+$('strength').value};
 scalpBrush.paint(scalpMasks,channel,c);coverageCache=null;
 if(sym){const p=[2*center.x-c.point[0],c.point[1],c.point[2]],mir=scalpRay(V(p).sub(scalpCenter),0);if(mir)scalpBrush.paint(scalpMasks,channel,{...c,faceIndex:undefined,point:mir.point})}
 updateMaskView();syncMask();$('maskStatus').textContent='Painted '+channel+' mask. Apply to alter the guides.';dirty=true;
}
$('maskRadius').oninput=()=>{$('radius').value=$('maskRadius').value;$('radius').oninput();syncMask()};$('maskStrength').oninput=()=>{$('strength').value=$('maskStrength').value;$('strength').oninput();syncMask()};
on('maskMode',()=>{setMode(mode==='mask'?'view':'mask');if(mode==='mask')$('scalpTools').open=true});on('maskDone',()=>setMode('view'));
$('maskChannel').onchange=()=>updateMaskView();$('maskHideHair').onchange=()=>refreshGroomView();
$('maskValue').oninput=()=>$('maskValueOut').textContent=Math.round(+$('maskValue').value*100)+'%';
for(const [id,v] of [['maskLow',0],['maskNeutral',.5],['maskHigh',1]])on(id,()=>{$('maskValue').value=v;$('maskValue').oninput()});
on('maskReset',()=>action(()=>{scalpMasks=validateScalpMasks(undefined,head.geometry.attributes.position.count);$('maskStatus').textContent='Both masks cleared.'}));
on('maskApply',()=>action(()=>{
 const result=applyScalpMasks(guides,scalpMasks,scalpBrush,{hidden,remove:$('maskRemove').checked,nextId,projectRoot:p=>scalpBrush.surface(p,{offset:.002})});
 if(!result.added.length&&!result.removed.length&&!result.changed.length){notify(guides.length>=MAX_GUIDES?'Guide capacity '+MAX_GUIDES+' reached. Remove unused cards before adding more.':'No guides changed. Paint uncovered scalp with a stronger density mask, or enable density removal to thin the groom.');return}guides=result.guides;nextId=result.nextId;if(!current())selected=null;scalpMasks=validateScalpMasks(undefined,head.geometry.attributes.position.count);
 const msg=result.added.length+' added · '+result.removed.length+' removed · '+result.changed.length+' length edits';$('maskStatus').textContent=msg;notify(msg+' · Undo restores masks and guides.');if(mode==='mask')setMode('view');
}));
// H11: preview from committed guides, no accumulation as sliders move.
function cardOptions(){return {ridge:+$('cardRidge').value,sink:+$('cardSink').value,ridgeCenter:+$('cardRidgeCenter').value,ridgeRadius:+$('cardRidgeRadius').value,tipLock:$('cardTipLock').checked,collision:$('cardCollision').checked}}
function updateCardShape(){
 if(!head||busy||shapePreview&&shapeOwner!=='card')return;
 try{const scope=$('cardShapeScope').value,targets=guides.filter(g=>visible(g)&&(scope==='all'||scope==='group'&&g.group===group||scope==='selected'&&g.id===selected));
 if(!targets.length)throw Error('Select a visible card or active group.');shapeOwner='card';if(mode==='mask')setMode('view');
 const result=shapeGuides(targets,cardOptions(),hairSurface),map=new Map(result.map(g=>[g.id,g]));
 shapePreview=guides.map(g=>map.get(g.id)??g);rebuild();sync();$('cardShapeStatus').textContent='Previewing '+targets.length+' guides · Apply or Cancel.';
 }catch(e){shapePreview=null;rebuild();sync();fail(e)}
}
function finishCardShape(apply){if(shapeOwner!=='card')return;const proposal=shapePreview;shapePreview=null;shapeOwner='gravity';if(apply&&proposal)action(()=>{guides=proposal;notify('Card shaping applied · Undo restores original guides.')});else{rebuild();sync();notify('Card shape preview cancelled.')} $('cardShapeStatus').textContent='Select a card or group. Shape is a reversible preview.'}
for(const id of ['cardRidge','cardSink','cardRidgeCenter','cardRidgeRadius'])$(id).oninput=()=>{$(id+'Out').textContent=Math.round(+$(id).value*100)+'%';updateCardShape()};
for(const id of ['cardTipLock','cardCollision','cardShapeScope'])$(id).onchange=()=>{if(shapeOwner==='card'&&shapePreview)updateCardShape()};
on('cardShapePreview',updateCardShape);on('cardShapeCancel',()=>finishCardShape(false));on('cardShapeApply',()=>finishCardShape(true));
// H12: bake actual generated strand paths to the existing native RGBA atlas.
$('atlasFibreWidth').oninput=()=>$('atlasFibreWidthOut').textContent=(+$('atlasFibreWidth').value).toFixed(1)+' px';
on('bakeAtlas',()=>appearanceAction(()=>{const source=evaluatedGuides(),result=bakeGroomAtlas(source,generateStrands(source,effectiveStrands()),appearance,{width:+$('atlasFibreWidth').value,regions:cardUVRegions});appearance=result.appearance;appearance.preview=true;notify('Baked actual groom colour / opacity atlas · Undo restores original texture.');$('groomAtlasStatus').textContent='Groom-specific RGBA atlas baked. Export NOM or GLB to use the actual map.'}));
// Auxiliary maps are intentionally transient, only valid for the last matching
// guide/strand/colour bake; never imply native NOM contains these extra maps.
function currentAtlasStrands(){return typeof effectiveStrands==='function'?effectiveStrands():strandSettings}
function detailMapsValid(){
 const b=detailMapBake,source=evaluatedGuides();
 return b&&b.regions===JSON.stringify(cardUVRegions)&&b.guides.length===source.length&&b.guides.every((g,i)=>g===source[i])&&
  b.strands===JSON.stringify(currentAtlasStrands())&&b.width===+$('atlasFibreWidth').value&&b.imported===appearance.imported;
}
function syncDetailMaps(){
 const ok=detailMapsValid();
 $('bakeDetailMaps').disabled=busy||!!shapePreview||!guides.length;
 $('detailMapResult').hidden=!ok;
 $('downloadDetailBundle').disabled=!ok||busy||!!shapePreview||detailBundlePending;
 if(detailMapBake&&!ok)$('detailMapStatus').textContent='Groom, texture or width changed. Rebake to produce matching auxiliary maps.';
}
function viewDetailMap(){
 if(!detailMapsValid())return syncDetailMaps();
 const kind=$('detailMapKind').value,pixels=detailMapBake.maps[kind];
 $('detailMapPreview').getContext('2d').putImageData(new ImageData(pixels,ATLAS_WIDTH,ATLAS_HEIGHT),0,0);
}
$('detailMapKind').onchange=viewDetailMap;
$('atlasFibreWidth').addEventListener('input',syncDetailMaps);
on('bakeDetailMaps',()=>appearanceAction(()=>{
 const opts=currentAtlasStrands(),width=+$('atlasFibreWidth').value,source=evaluatedGuides(),
  r=bakeGroomAtlas(source,generateStrands(source,opts),appearance,{width,detailMaps:true,regions:cardUVRegions});
 appearance=r.appearance;detailMapBake={maps:r.maps,guides:source.slice(),strands:JSON.stringify(opts),width,regions:JSON.stringify(cardUVRegions),imported:appearance.imported};
 $('detailMapStatus').textContent='Baked matching shared UV maps from '+r.stats.projectedPaths+' paths. Save all six PNGs together as ZIP, or save a selected map. Auxiliary maps are not embedded in NOM/GLB.';
 $('groomAtlasStatus').textContent='Colour / opacity atlas and auxiliary detail maps baked. Undo restores previous colour atlas.';
 notify('Actual groom detail maps baked · preview or save PNGs.');viewDetailMap();
}));
on('downloadDetailMap',async()=>{
 if(!detailMapsValid()){syncDetailMaps();return;}
 try{const kind=$('detailMapKind').value;download(await encodeHairPNG(detailMapBake.maps[kind]),'HairLab-'+kind+'.png','image/png');notify('Exported '+kind+' map PNG.')}catch(e){fail(e)}
});
// All maps are exported from one validated snapshot. PNGs are already
// compressed, so STORE them in a ZIP without re-compression or external code.
on('downloadDetailBundle',async()=>{
 if(!detailMapsValid()||detailBundlePending||busy||shapePreview){syncDetailMaps();return;}
 detailBundlePending=true;syncDetailMaps();
 try{
  const bake=detailMapBake,cutoff=appearance.cutoff;ensureAtlas();
  const colour=atlasPixels.slice(),opacity=colour.slice();
  const cutout=hairCutoutPixels(colour,cutoff);
  for(let i=0;i<opacity.length;i+=4){const a=opacity[i+3];opacity[i]=opacity[i+1]=opacity[i+2]=a;opacity[i+3]=255;}
  const images=[['atlas',colour],['opacity',opacity],['cutout',cutout],['depth',bake.maps.depth],['normal',bake.maps.normal],['occlusion',bake.maps.occlusion]],entries=[];
  for(const [kind,pixels] of images)entries.push({name:'HairLab-'+kind+'.png',bytes:await encodeHairPNG(pixels)});
  if(bake!==detailMapBake||!detailMapsValid()||cutoff!==appearance.cutoff||busy||shapePreview)throw Error('Texture or groom changed during export. Rebake if needed and retry.');
  download(textureArchive(entries),'HairLab-texture-maps.zip','application/zip');
  notify('Exported all six matching shared-source texture maps in one ZIP.');
 }catch(e){fail(e)}finally{detailBundlePending=false;syncDetailMaps();}
});
// H14: operate on the actual active group and preserve every source ID/root.
for(const [id,format] of [['tiePos',v=>Math.round(v*100)+'%'],['tieTight',v=>Math.round(v*100)+'%'],['braidTurns',v=>v],['braidRadius',v=>Math.round(v*1000)+' mm']])$(id).oninput=()=>$(id+'Out').textContent=format(+$(id).value);
function specialStyle(braid){action(()=>{const targets=guides.filter(g=>g.group===group&&visible(g));if(targets.length<3)throw Error('Choose an active visible group with at least three guides.');const result=braid?braidGuides(targets,{position:+$('tiePos').value,turns:+$('braidTurns').value,radius:+$('braidRadius').value}):tieGuides(targets,{position:+$('tiePos').value,tightness:+$('tieTight').value});const map=new Map(result.map(g=>[g.id,validateGuide(g)]));guides=guides.map(g=>map.get(g.id)??g);fitWholeStyle=true;frameHair();notify((braid?'Braided ':'Gathered ')+targets.length+' rooted guides · Undo restores the groom.')})}
on('tieGuides',()=>specialStyle(false));on('braidGuides',()=>specialStyle(true));
on('savePLY',()=>{try{if(!guides.some(visible))throw Error('Show guides before exporting.');download(exportGuidesPLY(evaluatedGuides(),{hidden,unit:'m'}),'HairLab-guides.ply','text/plain');notify('Exported Sisir-compatible guide PLY.')}catch(e){fail(e)}});
$('guidePLY').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy||!head)return;try{if(file.size>8*1024*1024)throw Error('Guide PLY must be under 8 MiB.');const incoming=parseGuidesPLY(await file.text(),{firstId:nextId,group,style,projectRoot:p=>{const hit=scalpBrush.surface(p,{offset:.002});return hit&&V(hit.point).distanceTo(V(p))<.012?hit:null}});if(guides.length+incoming.length>MAX_GUIDES)throw Error('Guide import would exceed the '+MAX_GUIDES+' card limit. Clear hair or remove some cards first.');action(()=>{guides.push(...incoming);nextId=Math.max(nextId,...incoming.map(g=>g.id+1));notify('Imported '+incoming.length+' verified scalp-rooted PLY guides.')})}catch(e){fail(e)}};
$('guideSirBake').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy||!head||shapePreview)return;try{
 if(file.size>MAX_SIRBAKE_BYTES)throw Error('Sisir bake must be under 64 MiB.');
 const sourceHead=head,sourceGuides=guides,sourceNext=nextId,sourceGroup=group;const data=await file.arrayBuffer();if(busy||!head||shapePreview||head!==sourceHead||guides!==sourceGuides||nextId!==sourceNext||group!==sourceGroup)throw Error('Groom changed while reading the Sisir bake. Please import again.');
 const result=parseSirBakeGuides(data,{firstId:nextId,group,style,available:MAX_GUIDES-guides.length,projectRoot:p=>{const h=scalpBrush.surface(p,{offset:.002});return h&&V(h.point).distanceTo(V(p))<.012?h:null}});
 action(()=>{guides.push(...result.guides);nextId+=result.guides.length;hidden=hidden.filter(x=>x!==group);selected=result.guides[0].id;notify('Imported '+result.guides.length+' visible baked guides into '+group+' · '+result.skipped+' hidden guides / '+result.ignoredChunks+' non-guide chunks skipped. Guides only; other source data is not imported.')})
 }catch(e){fail(e)}};

// H15: mapped actual GNM face presets, additive by default. Caller
// explicitly chooses replacing the existing groom; all edits share Undo.
function selectFacialStyle(kind){
 if(ownHead){fail(Error('Facial presets need the indexed GNM head. Draw your own facial guides manually.'));return}
 action(()=>{const replace=$('replaceFacial').checked,limit=replace?MAX_GUIDES:MAX_GUIDES-guides.length;
 if(limit<4)throw Error('Make room below the '+MAX_GUIDES+'-card limit first.');const firstId=replace?1:nextId;
 const targetGroup=replace?(FACIAL_STYLES.find(x=>x.id===kind)?.defaultGroup??group):group;const result=buildFacialStyle(kind,{canonical:defaultData,positions:head.geometry.attributes.position.array,group:targetGroup,firstId,limit,scale:headSize.y/.345});if(replace)group=targetGroup;
 if(!result.length)throw Error('Could not create facial hair on this head.');if(replace){lockSelection.end();guides=[];hidden=[];selected=null;cardMaterials={};cardUVRegions={};newCardUVRegion=null;modifierStacks={};modifierSource=false}
 guides.push(...result);nextId=Math.max(firstId,...result.map(g=>g.id+1));hidden=hidden.filter(x=>x!==group);fitWholeStyle=true;frameHair(0);
 $('facialStatus').textContent=result.length+' actual face-rooted guides added.';notify('Facial hair · '+result.length+' editable guides.');});
}
for(const f of FACIAL_STYLES){const el=document.createElement('button');el.type='button';el.dataset.facialStyle=f.id;el.textContent=f.label;el.onclick=()=>selectFacialStyle(f.id);$('facialStyles').append(el)}
// H16: a two-card bridge with verified scalp anchoring and original paths.
function syncBridge(){const first=guides.find(g=>g.id===bridgeFirst&&visible(g)),second=current();$('bridgeMark').disabled=!second||busy||!!shapePreview;$('bridgeApply').disabled=!first||!second||first.id===second.id||busy||!!shapePreview;
 $('bridgeStatus').textContent=first?'First card '+first.id+' marked. Select a nearby second card, then Bridge.':'Select an existing card, mark it as the first, then select a nearby second card.'}
on('bridgeMark',()=>{if(current()){bridgeFirst=selected;syncBridge();notify('First guide marked · select the other card.')}});
$('bridgeCount').oninput=()=>$('bridgeCountOut').textContent=$('bridgeCount').value;
on('bridgeApply',()=>action(()=>{const a=guides.find(g=>g.id===bridgeFirst),b=current(),count=+$('bridgeCount').value,mirror=$('bridgeMirror').checked;
 if(!a||!b||!visible(a)||!visible(b)||a.id===b.id)throw Error('Select two different nearby guides.');
 if(guides.length+count*(mirror?2:1)>MAX_GUIDES)throw Error('Bridge would exceed the '+MAX_GUIDES+' card limit.');
 const created=bridgeGuides(a,b,{count,nextId,group:a.group,existingGuides:guides,projectRoot:(p,n)=>scalpBrush.surface(p,{offset:.002,normalHint:n})},hairSurface);
 const mirrored=mirror?mirrorBridgeGuides(created,{nextId:nextId+created.length,center:center.x,existingGuides:[...guides,...created],projectRoot:(p,n)=>scalpBrush.surface(p,{offset:.002,normalHint:n})},hairSurface):[];
 guides.push(...created,...mirrored);nextId=Math.max(nextId,...created.map(g=>g.id+1),...mirrored.map(g=>g.id+1));bridgeFirst=null;selected=created[0]?.id??selected;notify('Bridged '+(created.length+mirrored.length)+' editable scalp-rooted guides.')}));
 // H17 local modifiers remain separate from gravity and card shape previews.
function localOptions(weights=null){const kind=$('localKind').value;return {kind,group:$('localScope').value==='group'?group:null,hidden,weights,strength:+$('localStrength').value*(weights?+$('strength').value:1),referenceId:kind==='clump'?selected:null,partPoint:[scalpCenter.x+(+$('localPart').value),scalpCenter.y,scalpCenter.z],partNormal:[1,0,0],partWidth:+$('localPartWidth').value,frizzAmplitude:+$('localFrizz').value,frequency:+$('localFrequency').value,seed:strandSettings.seed}}
function localStroke(e,g){const weights=screenGuideWeights(g.before.guides,{project,point:[e.clientX,e.clientY],radius:+$('radius').value,group:$('localScope').value==='group'?group:null,hidden});let touched=false;for(const [id,w] of weights){if(w>(g.weights.get(id)??0)){g.weights.set(id,w);touched=true}}if(touched){try{guides=applyLocalGroom(g.before.guides,localOptions(g.weights)).guides;rebuild()}catch(err){fail(err)}}}
on('localBrush',()=>setMode(mode==='local'?'view':'local'));
function updateLocalStyle(){if(!head||busy||shapePreview&&shapeOwner!=='local')return;try{
 if(mode==='mask')setMode('view');const r=applyLocalGroom(guides,localOptions());
 shapeOwner='local';shapePreview=r.guides;rebuild();sync();$('localStatus').textContent='Preview · '+r.changed.length+' guides affected. Apply or Cancel.';
 }catch(e){shapePreview=null;rebuild();sync();fail(e)}}
function finishLocalStyle(apply){if(shapeOwner!=='local')return;const proposal=shapePreview;shapePreview=null;shapeOwner='gravity';if(apply&&proposal)action(()=>{guides=proposal;notify('Local styling applied · Undo restores original groom.')});else{rebuild();sync();notify('Local style preview cancelled.')} $('localStatus').textContent='Clump, frizz or part locally. Use Preview to compare before committing.'}
for(const [id,format] of [['localStrength',v=>Math.round(v*100)+'%'],['localFrizz',v=>Math.round(v*1000)+' mm'],['localFrequency',v=>String(v)],['localPart',v=>Math.round(v*1000)+' mm'],['localPartWidth',v=>Math.round(v*1000)+' mm']])$(id).oninput=()=>{$(id+'Out').textContent=format(+$(id).value);if(shapePreview&&shapeOwner==='local')updateLocalStyle()};
for(const id of ['localKind','localScope'])$(id).onchange=()=>{if(shapePreview&&shapeOwner==='local')updateLocalStyle()};
on('localPreview',updateLocalStyle);on('localCancel',()=>finishLocalStyle(false));on('localApply',()=>finishLocalStyle(true));
// H21/22: contextual guide-first workflow and actual scalp-region population.
function syncFinish(){
 if(!finishPanelReady)return;
 const visibleGuides=guides.filter(visible),quads=visibleGuides.reduce((n,g)=>n+g.segments*2,0),blocked=busy||!!shapePreview||!!gesture||!!liveSimulation||!!transplantPreview;
 $('finishCounts').textContent=visibleGuides.length
  ? visibleGuides.length+' visible guides · '+quads.toLocaleString()+' editable card quads · '+(guides.length-visibleGuides.length)+' hidden guides (not exported).'
  : guides.length?'All guides hidden. Show a layer to export.':'Create or open a hairstyle first.';
 $('finishCompatibility').textContent=sirCardPanel.hasCards?'Static imported Sisir CARDs must be exported separately in Cards → Sisir.':
  ownHead?'Own reference head · export aligned head and hair separately. Body attachment needs indexed GNM.':
  visibleGuides.length?'GNM reference · compatible editable card transfer to Body Studio.':'No visible hairstyle to transfer.';
 for(const id of ['finishReview','finishExport'])$(id).disabled=blocked||!head||!visibleGuides.length;
 for(const id of ['finishLibrary','finishSave'])$(id).disabled=blocked||!head||!guides.length;
}
function syncWorkflow(){
 syncLockSelection();updateModifierBadge();syncFinish();
 if(!$('regionButtons'))return;document.body.dataset.guideSelected=String(!!current());document.body.dataset.guideMode=mode;
 for(const b of $('regionButtons').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.region===regionChoice));
 $('regionPreview').setAttribute('aria-pressed',String(regionPreview));$('regionPreview').textContent=regionPreview?'Hide region':'Show region';
 $('guideShowOnly').setAttribute('aria-pressed',String(guideOnly));$('guideShowOnly').textContent=guideOnly?'Restore hair preview':'Show only guides';
 $('guideQuickDelete').hidden=!current();$('guideQuickDelete').disabled=busy||!!shapePreview;
 $('quickDraw').setAttribute('aria-pressed',String(mode==='draw'));$('quickEdit').setAttribute('aria-pressed',String(mode==='edit'));
 $('regionFill').disabled=busy||!!shapePreview||!head||guides.length>=MAX_GUIDES;
 $('settleApply').disabled=busy||!!shapePreview||!head||!guides.some(visible);
 syncLiveSimulation();syncCoverage();
}
function selectRegion(key,highlight=true){
 if(!SCALP_REGIONS.some(r=>r.id===key))return;
 regionChoice=key;regionPreview=highlight&&!coveragePreview;
 const r=SCALP_REGIONS.find(r=>r.id===key);
 if(r.group&&workflow?.stage==='guides')group=r.group;
 $('regionStatus').textContent=r.label+' selected · '+(key==='custom'?'painted density area.':'new roots follow this area.');
 sync();updateMaskView();dirty=true;
}
for(const r of SCALP_REGIONS){const b=document.createElement('button');b.type='button';b.dataset.region=r.id;b.textContent=r.id==='custom'?'Painted area':r.label;b.onclick=()=>{if(!busy&&!shapePreview)selectRegion(r.id)};$('regionButtons').append(b)}
on('regionPreview',()=>{if(busy||shapePreview)return;if(coveragePreview)setCoveragePreview(false);regionPreview=!regionPreview;syncWorkflow();updateMaskView()});
on('regionPaint',()=>{if(busy||shapePreview)return;setCoveragePreview(false);selectRegion('custom',false);workflow?.set('hair','paint');$('maskChannel').value='density';$('maskValue').value=1;$('maskValue').oninput();setMode('mask');notify('Paint the scalp with Pencil. Then tap Fill painted area.');});
on('fillPainted',()=>{if(busy||shapePreview)return;if(mode==='mask')setMode('view');selectRegion('custom');workflow?.set('hair','fill')});
function syncLockSelection(){
 const onLock=lockSelection.enabled,locked=busy||!!shapePreview||!!gesture||!!liveSimulation;
 $('lockBegin').setAttribute('aria-pressed',String(onLock));$('lockBegin').textContent=onLock?'Multi guide selection · On':'Select multiple guides';
 $('lockBegin').disabled=!head||locked||!guides.some(visible);$('lockBegin').hidden=!head||(!onLock&&!guides.some(visible));$('lockControls').hidden=!onLock;$('lockDock').hidden=!onLock;
 $('lockCount').textContent=lockSelection.size+' marked'+(lockSelection.isolated?' · isolated':'');
 $('lockAdd').setAttribute('aria-pressed',String(!lockSelection.subtract));$('lockRemove').setAttribute('aria-pressed',String(lockSelection.subtract));
 $('lockIsolate').setAttribute('aria-pressed',String(lockSelection.isolated));$('lockIsolate').textContent=lockSelection.isolated?'Show all':'Isolate';
 for(const id of ['lockAdd','lockRemove','lockLayer','lockDone','lockClear','lockIsolate'])$(id).disabled=locked||((id==='lockClear'||id==='lockIsolate')&&!lockSelection.size);
}
function chooseLockPrimary(prefer=null){setSelected(lockSelection.has(prefer)?prefer:lockSelection.has(selected)?selected:lockSelection.list().at(-1)??null)}
function lockCanEdit(){return !!head&&!busy&&!shapePreview&&!gesture&&!liveSimulation}
function endGuideLock(){if(!lockSelection.enabled)return;lockSelection.end();rebuild();sync();notify('Multi guide selection ended. Normal grooming scope restored.')}
on('lockBegin',()=>{if(!lockCanEdit())return;if(lockSelection.enabled){endGuideLock();return}lockSelection.begin(guides,hidden,selected);regionPreview=false;setMode('select');notify('Pencil tap or stroke to Add / Remove frontmost guides. Finger orbits.');});
on('lockAdd',()=>{if(!lockCanEdit())return;lockSelection.setSubtract(false);lockSelection.setIsolated(false);setMode('select')});
on('lockRemove',()=>{if(!lockCanEdit())return;lockSelection.setSubtract(true);setMode('select')});
on('lockLayer',()=>{if(!lockCanEdit())return;const active=group;lockSelection.addLayer(guides,hidden,active);const last=guides.filter(g=>visible(g)&&g.group===active).at(-1);chooseLockPrimary(last?.id);notify(lockSelection.size+' marked guides. Active layer added.');});
on('lockClear',()=>{if(!lockCanEdit())return;lockSelection.clear();setSelected(null);notify('Marked guides cleared. Pencil to Add.');});
on('lockIsolate',()=>{if(!lockCanEdit())return;lockSelection.setIsolated(!lockSelection.isolated);rebuild();sync();notify(lockSelection.isolated?'Isolated guides only · full project and visible-layer export unchanged.':'Whole hair preview restored. Marked grooming scope retained.');});
on('lockDone',()=>{if(lockCanEdit())endGuideLock()});
on('guideQuickDelete',()=>$('delete').click());on('quickDraw',()=>setMode('draw'));on('quickEdit',()=>setMode('edit'));
on('guideShowOnly',()=>{$('guideOnly').click();syncWorkflow()});
on('quickGravity',()=>workflow?.set('guides','settle'));on('quickLibrary',()=>workflow?.set('guides','library'));
on('quickFill',()=>{if(busy||shapePreview)return;if(guideOnly)$('guideOnly').click();if(mode!=='view')setMode('view');workflow?.set('hair','fill')});
$('regionCount').oninput=()=>$('regionCountOut').textContent=$('regionCount').value;
$('regionSpacing').oninput=()=>$('regionSpacingOut').textContent=$('regionSpacing').value+' mm';
on('regionFill',()=>action(()=>{
 const source=$('regionSource').value,sourceIds=source==='selected'?[selected]:source==='group'?guides.filter(g=>g.group===group&&visible(g)).map(g=>g.id):null;
 if(!scalpRegions)throw Error('Load a reference head first.');
 if(source==='selected'&&(!current()||!visible(current())))throw Error('Select a visible guide first.');
 if(regionChoice==='custom'&&!scalpRegions.ids('custom',scalpMasks).length)throw Error('Paint the custom density area first.');
 const r=fillScalpRegion(guides,scalpRegions,scalpBrush,{regions:regionChoice,masks:scalpMasks,spacing:+$('regionSpacing').value/1000,count:+$('regionCount').value,nextId,hidden,group:$('regionActiveOnly').checked?group:null,sourceIds,symmetry:sym,centerX:center.x,style,scalpRay:(d,offset)=>scalpRay(V(d),offset)});
 if(!r.added.length){const msg='No new roots · '+r.remaining+' slots free. Try smaller spacing, a wider painted area or a visible layer.';$('regionStatus').textContent=msg;notify(msg);return}
 guides=r.guides;nextId=r.nextId;regionPreview=false;if(guideOnly){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false')}if(mode==='mask')setMode('view');
 const msg=r.added.length+' new rooted guides · '+r.remaining+' slots free. Original guides kept.';$('regionStatus').textContent=msg;notify(msg+' Undo restores.');
}));
// H36 root coverage in an explicit temporary viewport inspection.
function coverageOptions(){return {region:regionChoice,masks:scalpMasks,reach:+$('coverageReach').value/1000,area:coverageArea,hidden,symmetry:sym}}
function coverageMeasure(){
 const options=coverageOptions(),last=coverageCache;
 if(last&&last.region===options.region&&last.reach===options.reach&&last.symmetry===sym&&last.area===coverageArea&&last.masks===scalpMasks&&last.hidden===hidden.join(',')&&last.guides.length===guides.length&&last.guides.every((g,i)=>g===guides[i]))return last.data;
 const data=measureScalpCoverage(guides,scalpRegions,scalpBrush,options);
 coverageCache={region:options.region,reach:options.reach,symmetry:sym,area:coverageArea,masks:scalpMasks,hidden:hidden.join(','),guides:guides.slice(),data};
 return data
}
function syncCoverage(){
 $('coverageInspect').setAttribute('aria-pressed',String(coveragePreview));$('coverageInspect').textContent=coveragePreview?'Restore hair preview':'Inspect gaps';
 $('coverageReachOut').textContent=$('coverageReach').value+' mm';$('coverageCountOut').textContent=$('coverageCount').value;
 const open=workflow?.stage==='hair'&&workflow?.page==='coverage'||coveragePreview;
 $('coverageInspect').disabled=!head||busy||!!shapePreview;
 const source=guides.some(g=>visible(g)&&($('coverageSource').value!=='layer'||g.group===group));
 $('coverageRepair').disabled=!head||busy||!!shapePreview||guides.length>=MAX_GUIDES||!source;
 if(transplantPreview||!head||!scalpRegions||!coverageArea||!scalpMasks||!open)return;
 const m=coverageMeasure();$('coverageRepair').disabled||=!m.samples||!m.unsupported;
 $('coverageStatus').textContent=m.samples?m.percent.toFixed(1)+'% supported at '+$('coverageReach').value+' mm · '+m.unsupported+' unsupported samples · '+(MAX_GUIDES-guides.length)+' slots free.'+(!source?' Plant or show a source guide first.':guides.length>=MAX_GUIDES?' Guide limit reached.':''):'No allowed scalp samples. Choose another region or paint density High inside the scalp.';
}
function setCoveragePreview(enabled){
 if(coveragePreview===enabled)return;
 if(enabled){if(busy||shapePreview||!head||!scalpRegions)return;if(mode!=='view')setMode('view');regionPreview=false}
 coveragePreview=enabled;regionPreview=false;syncCoverage();updateMaskView();refreshGroomView();dirty=true;
}
on('coverageInspect',()=>setCoveragePreview(!coveragePreview));
$('coverageReach').oninput=()=>{coverageCache=null;syncCoverage();if(coveragePreview)updateMaskView()};
$('coverageCount').oninput=syncCoverage;$('coverageSource').onchange=syncCoverage;
on('coverageRepair',()=>action(()=>{
 const r=repairScalpCoverage(guides,scalpRegions,scalpBrush,{...coverageOptions(),count:+$('coverageCount').value,activeGroup:$('coverageSource').value==='layer'?group:null,nextId,centerX:center.x,scalpRay:(d,o)=>scalpRay(V(d),o)});
 if(!r.added.length){notify('No safe local gaps to repair. Plant a nearby source, check your masks or turn symmetry off.');return}
 guides=r.guides;nextId=r.nextId;coverageCache=null;
 const msg=r.added.length+' guides added · root support '+r.before.percent.toFixed(1)+'% → '+r.after.percent.toFixed(1)+'%. Undo removes additions.';
 notify(msg);
}));

$('settleGuideContact').onchange=()=>{$('settleGapRow').hidden=!$('settleGuideContact').checked};
$('settleGap').oninput=()=>$('settleGapOut').textContent=$('settleGap').value+' mm';
for(const [id,k] of [['settleGravity','settleGravityOut'],['settleStiff','settleStiffOut']])$(id).oninput=()=>$(k).textContent=Math.round(+$(id).value*100)+'%';

function syncLiveSimulation(){
 const live=!!liveSimulation;
 $('liveStart').disabled=busy||!!shapePreview||!head||!guides.some(visible);
 $('livePause').disabled=!live;$('livePause').textContent=liveSimulation?.paused?'Resume':'Pause';
 for(const id of ['settleScope','settleCollision','settleTip','settleGuideContact','settleGap','liveDetailedContact','precisionDrape'])$(id).disabled=live;
}
for(const id of ['liveDamping','liveFriction'])$(id).oninput=()=>$(id+'Out').textContent=Math.round(+$(id).value*100)+'%';
function liveSettings(){return {gravity:+$('settleGravity').value,stiffness:+$('settleStiff').value,damping:+$('liveDamping').value,friction:+$('liveFriction').value}}
function releaseLiveGrab(){if(liveGrab){liveSimulation?.solver.release();liveGrab=null}}
function pauseLiveSimulation(reason='Paused · resume or Apply / Cancel.'){
 if(!liveSimulation)return;clearTimeout(liveTimer);liveTimer=0;liveSimulation.paused=true;
 releaseLiveGrab();$('liveStatus').textContent=reason;syncLiveSimulation()
}
function startLiveGrab(e){
 if(!liveSimulation||liveSimulation.paused||e.button!==0)return false;
 let hit=null,best=22;
 for(const g of liveSimulation.solver.guides())for(let i=1;i<g.points.length-($('settleTip').checked?1:0);i++){
  const q=project(g.points[i]),d=Math.hypot(q[0]-e.clientX,q[1]-e.clientY);
  if(d<best){best=d;hit={g,index:i,p:g.points[i]}}
 }
 if(!hit)return false;
 const plane=planeFor(hit.p),q=planePoint(e.clientX,e.clientY,plane);
 if(!q||!liveSimulation.solver.grab(hit.g.id,hit.index,hit.p))return false;
 liveGrab={id:e.pointerId,guide:hit.g.id,plane,offset:V(hit.p).sub(q)};notify('Pencil grab · release to let gravity move the guide.');return true
}
function updateLiveLines(next){
 const byId=new Map(next.map(g=>[g.id,g]));
 shapePreview=guides.map(g=>byId.get(g.id)??g);
 for(const line of lineGroup.children){
  const g=byId.get(line.userData.guideId);if(!g)continue;
  const curve=new T.CatmullRomCurve3(g.points.map(V));line.geometry.dispose();line.geometry=new T.BufferGeometry().setFromPoints(curve.getPoints(Math.max(12,g.segments*2)));
  line.material.color.set(liveGrab?.guide===g.id?0xf9d086:0x54dcf3);line.material.depthTest=false;
 }
 const pointData=next.flatMap(g=>g.points.slice(1,$('settleTip').checked?-1:undefined).flat());
 let handles=lineGroup.children.find(o=>o.userData.liveControls);
 if(!handles){handles=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xf9cf8b,size:4,sizeAttenuation:false,depthTest:false}));handles.userData.liveControls=true;handles.renderOrder=5;lineGroup.add(handles)}
 handles.geometry.dispose();handles.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pointData,3));handles.geometry.computeBoundingSphere();
 // During live simulation the chosen curves are highlighted; selected guide
 // handles follow their actual evolving particle coordinates.
 const g=byId.get(selected);
 if(g){if(nodeGroup.children.length!==g.points.length){
  disposeChildren(nodeGroup);for(let i=0;i<g.points.length;i++){const n=new T.Mesh(new T.SphereGeometry(1,10,8),new T.MeshBasicMaterial({color:i?0xffd58e:0x53dbe3,depthTest:false}));n.renderOrder=5;n.userData.point=i;nodeGroup.add(n)}
 }
 for(let i=0;i<g.points.length;i++)nodeGroup.children[i].position.fromArray(g.points[i]);resizeNodes()}
 dirty=true
}
function liveTick(){
 const live=liveSimulation;if(!live||live.paused)return;const t=performance.now();
 try{
  const r=live.solver.step(liveSettings());updateLiveLines(r.guides);
  const ms=performance.now()-t;live.frames++;live.slow=ms>70?live.slow+1:0;
  const detail=r.report.detail,bundle=r.report.bundle;
  const msg='Live · '+live.solver.count+' guides / '+live.solver.controls+' controls · step '+r.report.ticks+' · '+r.report.guarded+' held by guard'+(r.report.contacts?' · sampled deficit '+(r.report.maxPenetration*1000).toFixed(1)+' mm':' · sampled clearance satisfied')+(detail?' · segment deficit '+(detail.maxPenetration*1000).toFixed(1)+' mm'+(detail.limited?' (sample cap)':''):'')+(bundle?' · '+bundle.pairs+' segment pairs · gap deficit '+(bundle.maxPenetration*1000).toFixed(1)+' mm':'');
  $('liveStatus').textContent=msg;
  if(live.slow>=3){pauseLiveSimulation('Paused by computation budget. Apply or use a smaller selection.');return}
  if(live.frames>=240){pauseLiveSimulation('Paused at live session limit. Resume or Apply / Cancel.');return}
  liveTimer=setTimeout(liveTick,Math.max(20,70-ms))
 }catch(e){pauseLiveSimulation('Paused: '+e.message)}
}
on('liveStart',()=>{
 if(busy||shapePreview||!head)return;
 const scope=$('settleScope').value,targets=guides.filter(g=>visible(g)&&(scope==='all'||scope==='group'&&g.group===group||scope==='selected'&&g.id===selected));
 try{
  const solver=createGuideSimulation(targets,{gravity:+$('settleGravity').value,stiffness:+$('settleStiff').value,collision:$('settleCollision').checked,tipLock:$('settleTip').checked,detailedContact:$('liveDetailedContact').checked,bundleContact:$('settleGuideContact').checked,guideGap:+$('settleGap').value/1000},hairSurface);
  setMode('view');liveSimulation={solver,guideOnly,paused:false,slow:0,frames:0};
  guideOnly=true;$('guideOnly').setAttribute('aria-pressed','true');shapeOwner='live';shapePreview=guides.slice();rebuild();sync();
  notify('Live gravity · Pencil grab, finger orbit. Apply or Cancel the guide preview.');
  liveTimer=setTimeout(liveTick,0)
 }catch(e){$('liveStatus').textContent=e.message;fail(e)}
});
on('livePause',()=>{
 if(!liveSimulation)return;
 if(liveSimulation.paused){liveSimulation.paused=false;liveSimulation.slow=0;liveSimulation.frames=0;syncLiveSimulation();liveTimer=setTimeout(liveTick,0)}
 else pauseLiveSimulation()
});
function finishLiveSimulation(apply){
 if(!liveSimulation)return;
 const proposal=shapePreview,wasGuideOnly=liveSimulation.guideOnly;
 clearTimeout(liveTimer);liveTimer=0;releaseLiveGrab();liveSimulation=null;shapePreview=null;shapeOwner='gravity';
 guideOnly=wasGuideOnly;$('guideOnly').setAttribute('aria-pressed',String(guideOnly));resetInput();
 if(apply&&proposal)action(()=>{guides=proposal;notify('Interactive gravity applied · one Undo restores the starting guides.')});
 else{rebuild();sync();notify('Interactive gravity cancelled.')}
 $('liveStatus').textContent=apply?'Applied to authored guides.':'Preview discarded.'
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&liveSimulation)pauseLiveSimulation('Paused when page hidden. Resume or Apply / Cancel.')});
on('settleApply',async()=>{
 if(busy||shapePreview||!head)return;
 const scope=$('settleScope').value,targets=guides.filter(g=>visible(g)&&(scope==='all'||scope==='group'&&g.group===group||scope==='selected'&&g.id===selected));
 if(!targets.length){notify('Select a guide or a visible layer to settle.');return}
 const precise=$('precisionDrape').checked;
 if(precise&&(!$('settleCollision').checked||$('settleGuideContact').checked||targets.length>PRECISION_DRAPE_LIMITS.scope)){const msg='Precision drape needs Head collision, separate bundle-contact pass, and at most '+PRECISION_DRAPE_LIMITS.scope+' guides. Choose a smaller visible layer.';$('settleStatus').textContent=msg;notify(msg);return}
 if(precise&&targets.some(g=>modifierStacks[g.group]?.some(m=>m.enabled))){const msg='Precision drape protects authored cards. Bake enabled guide modifiers in the target layers first.';$('settleStatus').textContent=msg;notify(msg);return}
 const before=snapshot(),options={gravity:+$('settleGravity').value,stiffness:+$('settleStiff').value,collision:$('settleCollision').checked,tipLock:$('settleTip').checked},bundleContact=$('settleGuideContact').checked,bundleGap=+$('settleGap').value/1000,result=new Map(),report={changed:0,retained:0,contacts:0,maxPenetration:0};
 busy=true;$('loading').hidden=false;sync();
 const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
 try{
  for(let i=0;i<targets.length;i+=8){
   $('loading').textContent='Settling guides '+Math.min(i+8,targets.length)+' / '+targets.length+'…';await tick();
   const part=settleGuides(targets.slice(i,i+8),options,hairSurface);
   for(const g of part.guides)result.set(g.id,g);
   for(const key of ['changed','retained','contacts'])report[key]+=part.report[key];
   report.maxPenetration=Math.max(report.maxPenetration,part.report.maxPenetration);
  }
  let bundle='';
  if(bundleContact){
   $('loading').textContent='Separating guide bundles…';await tick();
   const spread=spreadGuideContacts(targets.map(g=>result.get(g.id)),{...options,guideGap:bundleGap},hairSurface);
   for(const g of spread.guides)result.set(g.id,g);
   if(options.collision&&spread.report.changed){
    report.contacts=0;report.maxPenetration=0;
    for(const g of spread.guides){const m=measureSettleCollision(g,hairSurface,options);report.contacts+=m.contacts;report.maxPenetration=Math.max(report.maxPenetration,m.maxPenetration)}
   }
   bundle=' · bundle contact pairs '+spread.report.before.pairs+' → '+spread.report.after.pairs+' · max remaining deficit '+(spread.report.after.maxPenetration*1000).toFixed(1)+' mm';
  }
  let precision='';
  if(precise){
   let originalMax=0,finalMax=0,limited=0;report.changed=0;report.retained=0;report.contacts=0;report.maxPenetration=0;
   for(let i=0;i<targets.length;i++){
    if(i%2===0){$('loading').textContent='Protecting card width '+Math.min(i+2,targets.length)+' / '+targets.length+'…';await tick()}
    const source=targets[i],p=precisionDrape(source,result.get(source.id),hairSurface,options);
    originalMax=Math.max(originalMax,p.report.before.maxPenetration);finalMax=Math.max(finalMax,p.report.after.maxPenetration);limited+=Number(p.report.budgetLimited);
    result.set(source.id,p.guide);report[JSON.stringify(source)===JSON.stringify(p.guide)?'retained':'changed']++;
    const m=measureSettleCollision(p.guide,hairSurface,options);report.contacts+=m.contacts;report.maxPenetration=Math.max(report.maxPenetration,m.maxPenetration);
   }
   precision=' · sampled card-width deficit '+(originalMax*1000).toFixed(1)+' → '+(finalMax*1000).toFixed(1)+' mm'+(limited?' · '+limited+' guide sample cap':'');
  }
  guides=guides.map(g=>result.get(g.id)??g);busy=false;rebuild();commit(before);sync();
  const msg=report.changed+' settled · '+report.retained+' retained by constraints'+(report.contacts?' · sampled clearance deficit up to '+(report.maxPenetration*1000).toFixed(1)+' mm':' · sampled clearance satisfied');
  $('settleStatus').textContent=msg+bundle+precision;notify(msg+bundle+precision+' · Undo restores.');
 }catch(e){busy=false;restore(before);fail(e)}
 finally{busy=false;$('loading').hidden=true;sync()}
});
// H32: persistent deterministic ordered modifiers on each authored layer.
// Source preview/ordinary pencil editing never pick derived points. Export
// always uses the evaluated guides, including during explicit source compare.
function updateModifierBadge(){
 const b=$('modifierSourceBadge');if(!b)return;
 const count=Object.values(modifierStacks).reduce((n,a)=>n+a.filter(m=>m.enabled).length,0);
 b.hidden=!count;b.textContent=shapePreview?'Source tool preview · modifiers retained':editingModifierSource()?'Editing SOURCE guides · export applies modifiers':'MODIFIERS preview · export matches this groom';
}
function showModifierResult(){
 if(mode!=='view')setMode('view');
 modifierSource=false;
 if(guideOnly){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false')}
}
function setModifierLayer(entries){
 const next={...modifierStacks};if(entries.length)next[group]=entries;else delete next[group];
 modifierStacks=validateModifierStacks(next);
}
function editModifierLayer(fn){
 if(busy||shapePreview||gesture||!head||modifierDrag)return;
 showModifierResult();action(()=>{setModifierLayer(fn([...(modifierStacks[group]??[])]));notify(group+' · evaluated guide modifier stack')});
}
function syncModifiers(){
 updateModifierBadge();if(!$('modifierList')||modifierDrag)return;
 const entries=modifierStacks[group]??[],locked=busy||!!shapePreview||!head;
 $('modifierLayer').textContent=group+' · '+entries.length+' / '+MAX_MODIFIERS+' modifiers';
 $('modifierAdd').disabled=locked||entries.length>=MAX_MODIFIERS;
 $('modifierBake').disabled=$('modifierClear').disabled=locked||!entries.length;
 $('modifierCompare').disabled=locked||!Object.keys(modifierStacks).length;
 $('modifierCompare').textContent=editingModifierSource()?'Show evaluated groom':'Compare source guides';
 $('modifierCompare').setAttribute('aria-pressed',String(editingModifierSource()));
 const rows=$('modifierList');rows.replaceChildren();
 for(const [index,m] of entries.entries()){
  const def=MODIFIERS[m.kind],row=document.createElement('div');row.className='modifier-row';
  const bar=document.createElement('div');bar.className='row';
  const toggle=document.createElement('button');toggle.textContent=m.enabled?'On':'Off';toggle.setAttribute('aria-label',def.label+' enabled');toggle.setAttribute('aria-pressed',String(m.enabled));toggle.dataset.modifierToggle=String(index);toggle.disabled=locked;
  toggle.onclick=()=>editModifierLayer(a=>{a[index]={...a[index],enabled:!m.enabled};return a});
  const title=document.createElement('strong');title.textContent=(index+1)+'. '+def.label;
  bar.append(toggle,title);
  for(const [delta,label] of [[-1,'↑'],[1,'↓']]){
   const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-label',delta<0?'Move up':'Move down');b.dataset[delta<0?'modifierUp':'modifierDown']=String(index);b.disabled=locked||index+delta<0||index+delta>=entries.length;
   b.onclick=()=>editModifierLayer(a=>{[a[index],a[index+delta]]=[a[index+delta],a[index]];return a});bar.append(b)
  }
  const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Remove '+def.label);remove.dataset.modifierRemove=String(index);remove.disabled=locked;remove.onclick=()=>editModifierLayer(a=>a.filter((_,j)=>j!==index));bar.append(remove);
  const label=document.createElement('label');label.className='slider';label.textContent='Amount ';
  const out=document.createElement('output');out.textContent=m.value+'%';
  const field=document.createElement('input');field.type='range';field.min=def.min;field.max=def.max;field.step=def.step;field.value=m.value;field.disabled=locked;field.dataset.modifierAmount=String(index);field.setAttribute('aria-label',def.label+' amount');label.append(out,field);
  field.oninput=()=>{
   if(busy||shapePreview||gesture)return;
   if(!modifierDrag){
    // Keep the original control alive while switching the viewport to Result.
    modifierDrag={before:snapshot(),layer:group};
    showModifierResult();
   }
   if(modifierDrag.layer!==group)return;
   const a=[...(modifierStacks[group]??[])];a[index]={...a[index],value:+field.value};setModifierLayer(a);out.textContent=field.value+'%';
   // Debounce heavy layer operations while a Pencil moves the slider. The
   // render and source update share the same deterministic evaluator.
   clearTimeout(modifierFrame);modifierFrame=setTimeout(()=>{modifierFrame=0;rebuild();syncDetailMaps()},90)
  };
  const finish=(cancel=false)=>{
   if(!modifierDrag)return;
   clearTimeout(modifierFrame);modifierFrame=0;const before=modifierDrag.before;modifierDrag=null;
   if(cancel){restore(before);return}rebuild();commit(before);sync();
  };
  field.onchange=()=>finish();field.onpointercancel=()=>finish(true);field.onblur=()=>finish();
  row.append(bar,label);rows.append(row)
 }
}
on('modifierAdd',()=>editModifierLayer(a=>{
 const kind=$('modifierKind').value,def=MODIFIERS[kind];if(a.length>=MAX_MODIFIERS||!def)return a;
 a.push({kind,value:def.value,enabled:true,seed:strandSettings.seed});return a
}));
on('modifierClear',()=>editModifierLayer(()=>[]));
on('modifierBake',()=>{
 if(busy||shapePreview||gesture||!head||modifierDrag||!modifierStacks[group]?.length)return;
 showModifierResult();action(()=>{
  const byId=new Map(evaluatedGuides().filter(g=>g.group===group).map(g=>[g.id,g]));guides=guides.map(g=>byId.get(g.id)??g);setModifierLayer([]);notify(group+' modifiers baked into source guides · Undo restores stack and source.')
 })
});
on('modifierCompare',()=>{
 if(busy||shapePreview||gesture||!head)return;
 const wasSource=editingModifierSource();if(mode!=='view')setMode('view');
 modifierSource=!wasSource;rebuild();sync();notify(modifierSource?'Source comparison · exports still include modifiers.':'Evaluated guide modifier preview.')
});
const sirCardPanel=createSirCardPanel({scene,redraw:()=>{dirty=true},canUse:()=>!!head&&!busy&&!gesture&&!shapePreview,frame:box=>{
 const c=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),direction=camera.position.clone().sub(orbit.target).normalize();
 zoomSpan=Math.max(.04,size.y,Math.hypot(size.x,size.z)/Math.max(.7,viewport.clientWidth/viewport.clientHeight))*1.2;camera.zoom=1;
 camera.position.copy(c).addScaledVector(direction,.9+Math.max(0,size.length()-.5));orbit.target.copy(c);camera.lookAt(c);orbit.update();resize();
}});
finishPanelReady=true;
on('finishReview',()=>{if($('finishReview').disabled)return;
 if(mode!=='view')setMode('view');
 if(guideOnly){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false');rebuild()}
 if(groomView!=='render')setGroomView('render');
 fitWholeStyle=true;frameHair(Math.PI/4);sync();
});
on('finishLibrary',()=>{if($('finishLibrary').disabled)return;workflow.set('guides','library');$('personalLibraryTools').open=true;$('personalLibraryTools').scrollIntoView({block:'start'});});
on('finishSave',()=>{if(!$('finishSave').disabled)$('save').click()});
on('finishExport',()=>{if(!$('finishExport').disabled)$('export').click()});
workflow=createWorkflow({onChange:(stage,page,previous)=>{
 $('panel').hidden=false;$('panelToggle').setAttribute('aria-pressed','true');
 if(composeSession&&(stage!=='guides'||page!=='compose')&&stage!=='all')finishComposition(false);
 if(head&&lockSelection.enabled&&stage!=='all'&&(stage!=='guides'||!['start','groom'].includes(page))){lockSelection.end();rebuild();sync()}
 if(head&&stage!==previous&&stage!=='guides'&&stage!=='all'&&guideOnly&&!shapePreview){guideOnly=false;$('guideOnly').setAttribute('aria-pressed','false');rebuild()}
 if(head&&stage!==previous&&stage!=='all'&&stage!=='guides'&&!shapePreview)setMode(stage==='cards'?'select':'view');
 if(head&&stage==='render'&&stage!==previous&&groomView!=='render'&&!shapePreview)setGroomView('render');
 if(coveragePreview&&(stage!=='hair'||page!=='coverage')&&stage!=='all')setCoveragePreview(false);
 if(head&&stage==='render'&&regionPreview){regionPreview=false;updateMaskView()}
 if(head&&mode==='mask'&&stage!=='hair'&&stage!=='all'&&!shapePreview)setMode('view');
 syncWorkflow();
}});

// A single geometry preview transaction; all existing render/export/undo owners
// remain authoritative. Only an explicitly applied recipe becomes project metadata.
function syncCompose(){
 const q=composeSession;$('composeStart').disabled=!head||busy||!!shapePreview||!!gesture;$('composeStart').hidden=!!q;
 $('composeEdit').hidden=!!q||!lastComposition;$('composeEdit').disabled=$('composeStart').disabled;
 $('composeRecipeHelp').hidden=!!q||!lastComposition;$('composeCombinations').hidden=!!q;
 for(const b of $('composeCombinations').querySelectorAll('button'))b.disabled=$('composeStart').disabled;
 $('composeEditor').hidden=!q;if(!q)return;
 const r=q.recipe[q.zone],label=STYLE_ZONES.find(z=>z.id===q.zone);
 for(const b of $('composeZones').children){const z=STYLE_ZONES.find(z=>z.id===b.dataset.zone);b.setAttribute('aria-pressed',String(z.id===q.zone));b.querySelector('small').textContent=z.choices.find(c=>c.id===q.recipe[z.id].choice).label;}
 $('composeSummary').textContent=label.label+' · '+label.choices.find(c=>c.id===r.choice).label;
 for(const b of $('composeCards').children)b.setAttribute('aria-pressed',String(b.dataset.choice===r.choice));
 $('composeCopySide').hidden=!['left','right'].includes(q.zone);
 $('previewApply').disabled=busy||!!composeTimer||!shapePreview?.length;
}
function paintComposeCards(){
 const q=composeSession;if(!q)return;const zone=STYLE_ZONES.find(z=>z.id===q.zone),r=q.recipe[q.zone],box=$('composeCards');box.replaceChildren();
 for(const choice of zone.choices){const b=document.createElement('button');b.type='button';b.className='artist-preset';b.dataset.choice=choice.id;
  const img=document.createElement('img');img.alt=zone.label+' · '+choice.label;img.src=ZONE_THUMBNAILS[zone.id][choice.id];b.append(img);
  const label=document.createElement('span');label.textContent=choice.label;b.append(label);
  b.onclick=()=>{if(!composeSession||busy)return;r.choice=choice.id;queueComposition();syncCompose()};box.append(b)
 }
 for(const [id,k] of [['composeLength','length'],['composeVolume','volume'],['composeCurl','curl']]){$(id).value=String(r[k]);$(id+'Out').textContent=Math.round(r[k]*100)+'%'}
 $('composeBlend').value=String(q.blend);$('composeBlendOut').textContent=Math.round(q.blend*100)+'%';syncCompose();
}
for(const z of STYLE_ZONES){const b=document.createElement('button');b.type='button';b.dataset.zone=z.id;b.textContent=z.label;b.append(document.createElement('small'));b.onclick=()=>{if(!composeSession||busy)return;composeSession.zone=z.id;paintComposeCards()};$('composeZones').append(b)}
function buildComposition(){
 const q=composeSession;if(!q)return;composeTimer=0;
 try{
  if(!composeCache||composeCache.head!==head){composeCache={head:null,engine:createStyleComposer({center:A(scalpCenter),scale:headSize.y/.345,surface:hairSurface,scalpRay:createComposerRay(head.geometry.attributes.position.array,head.geometry.index.array,A(scalpCenter),{surface:ownHead?hairSurface:null})})};composeCache.head=head}
  const result=composeCache.engine.build(q.recipe,q.blend);
  if(!result.length)throw Error('Choose at least one populated hair zone.');
  shapePreview=result;rebuild();if(!q.framed){frameHair(Math.PI/12);q.framed=true}
  $('composeStatus').textContent=result.length+' editable guides · live preview. Tiles show the actual selected zone on a neutral head.';sync();
 }catch(e){$('composeStatus').textContent=e.message;finishComposition(false);fail(e)}
}
function queueComposition(){
 if(!composeSession)return;if(composeTimer)clearTimeout(composeTimer);
 $('composeStatus').textContent='Updating hairstyle…';composeTimer=setTimeout(buildComposition,70);syncCompose();
}
function beginComposition(saved=null){
 if(!head||busy||gesture||shapePreview)return;
 const before=snapshot(),visual={guideOnly,groomView,wire,regionPreview,fitWholeStyle};
 lockSelection.end();setMode('view');guideOnly=false;wire=false;regionPreview=false;coveragePreview=false;groomView='render';fitWholeStyle=true;modifierSource=false;
 $('guideOnly').setAttribute('aria-pressed','false');$('wire').setAttribute('aria-pressed','false');
 // Source project remains in the saved transaction snapshot, not in the preview.
 hidden=[];selected=null;layerOverrides={};fibreMaterials={};cardMaterials={};cardUVRegions={};newCardUVRegion=null;modifierStacks={};modifierCache=null;
 strandSettings=validateStrandOptions({...DEFAULT_STRAND_OPTIONS,density:28});shapeOwner='compose';shapePreview=[];
 composeSession={before,visual,recipe:saved?clone(saved.recipe):defaultComposition(),zone:'fringe',blend:saved?.blend??.65,framed:false};paintComposeCards();rebuild();sync();queueComposition();
}
on('composeStart',()=>beginComposition());
on('composeEdit',()=>{if(lastComposition)beginComposition(lastComposition)});
for(const preset of STYLE_COMBINATIONS){const b=document.createElement('button');b.type='button';b.className='artist-preset';b.dataset.combination=preset.id;const img=document.createElement('img');img.alt='';img.src=COMBINATION_THUMBNAILS[preset.id];b.append(img);const label=document.createElement('span');label.textContent=preset.label;b.append(label);b.onclick=()=>beginComposition(preset);$('composeCombinationCards').append(b)}
for(const [id,key] of [['composeLength','length'],['composeVolume','volume'],['composeCurl','curl'],['composeBlend','blend']])$(id).oninput=()=>{
 const q=composeSession;if(!q)return;const value=+$(id).value;$(id+'Out').textContent=Math.round(value*100)+'%';if(key==='blend')q.blend=value;else q.recipe[q.zone][key]=value;queueComposition()
};
on('composeCopySide',()=>{const q=composeSession;if(!q||!['left','right'].includes(q.zone))return;q.recipe[q.zone==='left'?'right':'left']={...q.recipe[q.zone]};queueComposition();syncCompose()});
on('composeReset',()=>{if(!composeSession)return;composeSession.recipe=defaultComposition();composeSession.blend=.65;paintComposeCards();queueComposition()});
function finishComposition(apply){
 const q=composeSession;if(!q)return;
 if(apply&&(composeTimer||!shapePreview?.length))return;
 clearTimeout(composeTimer);composeTimer=0;const next=shapePreview;composeSession=null;shapePreview=null;shapeOwner='gravity';
 $('previewApply').disabled=false;
 if(apply){lastComposition=validateSavedComposition({version:1,recipe:q.recipe,blend:q.blend});guides=next;hidden=[];selected=null;group='Crown';style=defaultStyle();nextId=Math.max(...guides.map(g=>g.id))+1;scalpMasks=validateScalpMasks(undefined,head.geometry.attributes.position.count);fitWholeStyle=true;rebuild();commit(q.before);sync();notify('Make-a-Style applied · all guides editable. Undo restores your original groom.')}
 else{({guideOnly,groomView,wire,regionPreview,fitWholeStyle}=q.visual);$('guideOnly').setAttribute('aria-pressed',String(guideOnly));$('wire').setAttribute('aria-pressed',String(wire));restore(q.before);notify('Composition cancelled · original hairstyle restored.')}
}
installHairOffline({button:$('hairPrepareOffline'),status:$('hairOfflineStatus')});

sync();await switchHead(loadDefault,workflow.stage==='all');if(workflow.stage!=='all'){groomView='render';regionPreview=true;guideOnly=true;$('guideOnly').setAttribute('aria-pressed','true');setMode('draw');notify('Ready · choose a region, then Pencil tap to plant a guide.');}
