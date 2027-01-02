import {nativeGNMBlend,gnmBlendSnapshot} from './native-blend.js?v=BL5';
import {saveBlenderPackage} from './blender-package.js?v=BL1';
import {writeArtistSnapshot,clearArtistSnapshot} from './artist-workspace-handoff.js?v=P64.0';
import {deviceProfile} from './device-profile.js?v=P61.0';
import {hitFaceTarget} from './face-targets.js?v=P38.1';
import {hasLocalShape,copyLocalShape,setLocalShape,installLocalShape} from './local-shape.js?v=P51.0';
import {isStylised,setStylised,coefficientBounds,exceedsNormal,normalizedIdentity} from './shape-mode.js?v=P51.0';
import {randomCharacterValues} from './random-character.js?v=P51.0';
import {pcaZones,pcaTargets,pcaRegionPicker,pcaValue,pcaApply,mountPcaControls,installPcaSkeleton} from './pca-direct.js?v=P51.0';
import {boneLengthCm,boneLengthFit} from './bone-length.js?v=P51.0';
import {installSkeletonShapeView} from './skeleton-shape-view.js?v=P40.1';
import {buildBodyZones,bodyTargets,bodyZoneValue,bodyZoneDisplay,bodyZoneApply} from './body-zones.js?v=P51.0';
import {bodyFaceZones} from './face-zones.js?v=P40.3';
import {installFaceZoneUI} from './face-zone-ui.js?v=P51.0';
import {multiresProject,readMultiresProject,MULTI_MAX} from './multires.js?v=P60.0';
import {cleanProjectName,projectOutputName,namedProjectText,preparedNOMSummary,nativeOutputSuffix} from './project-output.js?v=P36.0';
import {canonicalPhysiqueNOM} from './physique-export.js?v=P14.1';
import {openPhysiqueFit} from './physique-fit-ui.js?v=P62.0';
import {copyPreviewIdentity,blendPhysiqueIdentity,buildPhysiquePreviewPanel} from './physique-preview.js?v=P60.0';
import {openPosedPhysiqueFit} from './posed-physique-ui.js?v=P62.0';
import {bodyHeight,standingReferencePose} from './physique-fit.js?v=P62.0';
import {buildHeadAttachPanel} from './head-attach-ui.js?v=P60.0';
import {attachedFaceZones,attachedFaceDelta,zeroFaceDetail} from './attached-face.js?v=P60.0';
import {expressionPresets,mountExpressionGallery} from './expression-presets.js?v=P40.2';
import {parseHeadPack,readHeadHandoff} from './head-transfer.js?v=P13.1';
import {defaultHeadSettings,validateHeadSettings,splitCanonical,subsetBody,bodySurfaceIndices,bodyWireIndices,headTriangles,mappedBinding,posedAttachment,unifiedVertices,originalHeadVertices,posedIndexedAttachment,mappedIndexedHeadBinding,replaceIndexedHead} from './head-assembly.js?v=P60.0';
import {assemblyNOM} from './assembly-nom.js?v=P13.1';
import {parseHairProject,hairSourceMatches,headVertices,applyHairGeometry,hairTexture,hairTriangles,hairEdges,HAIR_PROJECT_MAX,hairLocalMaterials,setHairMaterialGroups,attachedHairNOM,attachedHairGLB} from './hair-attachment.js?v=H43.0';
import {readHairHandoff} from './hair-handoff.js?v=H19.0';
import {referenceSheet} from './reference-sheet.js?v=P10.3';
import {buildRiggedGLB} from './rigged-export.js?v=P10.2';
import {canonicalMesh,buildPosedGLB} from './posed-glb.js?v=P10.2';
import {composePose,resetRegion,reflectPose} from './pose-compose.js?v=P10.0';
import {buildWeightMirror,MIN_MIRROR_COVERAGE} from './own-weight-mirror.js?v=P9.3';
import {EDIT_WEIGHT_LIMIT,weightAdjacency,brushVertices,makeStroke,paintDab,finishStroke,applyWeightPatch} from './own-weights.js?v=P9.3';
import {detectMeshViews,fitRenderedPose} from './own-auto-fit.js?v=P60.0';
import {fitRenderedProportions,PROPORTION_VERTEX_LIMIT,PROPORTION_TRIANGLE_LIMIT} from './own-proportions.js?v=P60.0';
import {configureFit,fitNode,resetFitNode,validFit,isFitHand,fitGroup} from './own-fit.js?v=P8.1';
import {setupOffline, RELEASE as STUDIO_RELEASE} from './offline-ui.js?v=P66.1';
import {startRecovery} from './recovery.js?v=P7.0';
import * as T from './vendor/three.module.js';
import {createTouchHistory} from './touch-history.js?v=P5.3';
import {OrbitControls} from './vendor/OrbitControls.js?v=P7.1';
import {TransformControls} from './vendor/TransformControls.js?v=P7.1';
import {verifiedModel,verifiedPhysique,extendModel,loadTopology} from './model.js?v=P43.0';
import {buildShapePanel,buildDetailPanel} from './physique-ui.js?v=P51.0';
import {validatePhysique,buildMouthControl} from './physique.js?v=P51.0';
import {checkedBytes} from './performance-detector.js?v=P3.0';
import {vectorAt,quatAt,axisAngle,getFrame,applyPreset,chainFor,solveIK,newState,serialize,deserialize} from './pose.js?v=P51.0';
import {positionTarget,movePelvisTarget,moveFreeposeTarget,seatFeetOnGround,moveGroundedTarget} from './freepose.js?v=P51.0';
import {makePose,blendPose,applyHandPreset} from './pose-library.js?v=P11.0';
import {buildPoseLibrary,buildPoseBlendPanel} from './pose-library-ui.js?v=P63.0';
import {pairedJoint,mirrorJointRotation,mirroredIK,mirroredLegEditBlocked} from './pose-symmetry.js?v=P10.0';
import {buildGNMAtlas,sourceUVCharts,uvBounds,drawUVLayout} from './uv-atlas.js?v=P5.1';
import {objBytes,nomBytes,download,downloadNomad,openNomad} from './export.js?v=P6.0';
import {fitPhotoPose,pinFoot,solveFootPins} from './photo-pose.js?v=P34.0';
import {createPhotoUI} from './photo-ui.js?v=P34.0';
import {createPerformanceUI} from './performance-ui.js?v=P5.1';
import {buildFaceFit,calibrateFace,captureFrame} from './performance-pose.js?v=P34.0';
import {createOwnUI} from './own-ui.js?v=P60.0';
import {artistMixNOM,committedArtistMix,posedArtistMixNOM} from './artist-layer.js?v=P60.0';
import {saveArtistPalette,openArtistPalette} from './artist-palette.js?v=P60.0';
import {artistNeutralSource,blendArtistPositions,artistTarget,mixArtistPositions,artistAdditionalSample} from './artist-morph.js?v=P60.0';
import {indexedOrderCandidate,artistIndexCandidate,artistIndexReason,restoreTaggedIndexedOrder} from './indexed-order.js?v=P60.0';
import {importOwnFile,parseOwnOBJ,parseOwnNOM,wireIndices,markArtistIndexIssue} from './own-mesh.js?v=P33.0';
import {makeAlignment,alignmentMatrix,transformVertices,fitDriverWrists,bindTransforms,skinOwn,exportPoseVertices,bounds,OWN_K} from './own-rig.js?v=P51.0';
import {ownOBJ,ownNOM,ownName} from './own-export.js?v=P42.0';
import {indexedCompatibility,estimateIndexedFit,indexedBinding,neutralArtistNOM,artistLayerNOM,indexedArtistSampleNOM,indexedArtistAssemblyNOM} from './indexed-artist.js?v=P60.0';
import {serializeOwnProject,deserializeOwnProject} from './own-project.js?v=P51.0';
const $=id=>document.getElementById(id),button=(id,fn)=>$(id).addEventListener('click',fn);
let solver,state,topology,scene,camera,renderer,orbit,gizmo,mesh,wire,grid,rig,proxy,dots=[],segments,selected=-1,mode='orbit',tab='pose',workflowStage='pose',dirty=true,dragging=false,history=[],redo=[],noticeTimer,sliderStart=null,skipTransform=false,photoUI=null,performanceUI=null,captureSession=null,pins={left_foot:null,right_foot:null};
let groundFeet=false;
const groundUsable=()=>!ownCharacter&&!ownBusy&&!captureSession&&!poseBlendSession;
const groundActive=()=>mode==='freepose'&&groundFeet&&groundUsable();
let faceZones=[],faceUI=null,faceDrag=false,faceRigSaved=null;
let bodyUI=null,bodyZoneModel=null,bodyGroup=0,bodyDrag=false,bodyRigSaved=null,skeletonShapeView=null,boneShapeMode=false,boneShowSkin=true,boneReadout=null;
let pcaUI=null,pcaSkeleton=null,pcaGroup='',pcaChoice=[],pcaRigSaved=null,pcaShowSkin=true;
const pcaOptions=new Map(),pcaLastByGroup=new Map(),pcaAutoByGroup=new Map();
let pcaControlsUI=null,pcaAutoPick=null;
const pcaModeArrays=new WeakMap();
const pcaArray=z=>{if(!pcaModeArrays.has(z))pcaModeArrays.set(z,[z]);return pcaModeArrays.get(z)};
const pcaAutomatic=()=>pcaAutoByGroup.get(pcaGroup)!==false;
function pcaSelectFromViewport(z){if(!z||!pcaEnabled())return z;if(pcaChoice[0]!==z){pcaChoice=pcaArray(z);pcaLastByGroup.set(pcaGroup,z);pcaControlsUI?.select(z)}return z;}
const pcaTab=k=>['body-morphs','skeletal-pca'].includes(k)?'shape':'detail';
const pcaUsable=()=>!ownCharacter&&!attachment&&!ownBusy&&!captureSession&&!poseBlendSession&&!projectOpening;
const pcaEnabled=()=>!!pcaChoice.length&&pcaTab(pcaGroup)===tab&&mode==='orbit'&&pcaUsable()&&!bodyDrag&&!faceDrag;
function stopPca(){
 pcaUI?.release();pcaGroup='';pcaChoice=[];pcaShowSkin=true;pcaControlsUI=null;pcaAutoPick=null;
 if(pcaRigSaved!==null&&rig){rig.visible=pcaRigSaved;press('bones',rig.visible);pcaRigSaved=null}
 pcaSkeleton?.clear();dirty=true;
}
function framePcaHand(side){
 releaseViewport();
 const center=vectorAt(solver.worldT,solver.jointMap[side+'_hand_middle_1']);
 orbit.target.copy(center);camera.position.copy(center).add(new T.Vector3(0,0,.52));orbit.update();dirty=true;
 if(pcaEnabled())pcaUI.highlightZone(pcaChoice[0]);
}
function mountPca(group,key,field,controls){
 if(!pcaUI||!pcaUsable()||!controls.length)return;
 if(!pcaOptions.has(key))pcaOptions.set(key,pcaZones(solver,field,controls,{skeletal:key==='skeletal-pca'}));
 const zones=pcaOptions.get(key);
 const active=()=>pcaGroup===key&&pcaEnabled();
 function choose(z,lock=true){
  if(lock){pcaAutoByGroup.set(key,false);pcaAutoPick=null}pcaLastByGroup.set(key,z);
  if(!active()||pcaChoice[0]===z)return;
  pcaUI.release();pcaChoice=pcaArray(z);pcaUI.highlightZone(z);
 }
 function toggle(on,z){
  if(!on){stopPca();renderPanel();return}
  if(!pcaUsable())return;
  releaseViewport();stopPca();stopBodyDrag();stopFaceDrag();if(mode!=='orbit')setMode('orbit');
  if(key==='face-identity'||key==='expression-modes')frameHead();
  else if(key==='hand-identity')framePcaHand('right');else frame('front');
  pcaGroup=key;pcaChoice=pcaArray(z);pcaLastByGroup.set(key,z);
  pcaRigSaved=rig.visible;rig.visible=false;press('bones',false);
  renderPanel();pcaUI.highlightZone(z);dirty=true;
  say(key==='skeletal-pca'?'Hover or touch a bone, then drag left/right.':'Hover or touch a region, then drag left/right.');
 }
 const controlsUI=mountPcaControls(group,zones,{active,current:()=>pcaLastByGroup.get(key),choose,toggle,automatic:()=>pcaAutoByGroup.get(key)!==false,setAutomatic:on=>{pcaAutoByGroup.set(key,on);if(active()){pcaAutoPick=null;pcaUI.highlightZone(pcaChoice[0])}}});group.dataset.pcaGroup=key;if(active())pcaControlsUI=controlsUI;
 if(key==='hand-identity'&&active()){
  const frames=document.createElement('div');frames.className='preset pca-hand-frame';
  frames.append(panelButton('Frame left hand',()=>framePcaHand('left')),panelButton('Frame right hand',()=>framePcaHand('right')));
  group.insertBefore(frames,group.children[2]||null);
 }
 if(key==='skeletal-pca'&&active()){
  const isolate=panelButton('Isolate PCA skeleton · '+(!pcaShowSkin?'ON':'OFF'),()=>{pcaShowSkin=!pcaShowSkin;renderPanel();dirty=true});
  isolate.className='wide';isolate.setAttribute('aria-pressed',String(!pcaShowSkin));group.insertBefore(isolate,group.children[2]||null);
 }
 for(const z of zones){const input=[...group.querySelectorAll('input[type=range]')].find(input=>input.getAttribute('aria-label')===z.label);
  const row=input?.closest('.slider');if(!row)continue;
  const select=()=>{if(active()){choose(z,false);controlsUI.select(z)}};
  row.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!e.buttons)select()});
  row.addEventListener('pointerdown',select,true);
 }
 refresh(()=>{if(active())pcaUI.highlightZone(pcaChoice[0])});
}
const shapeDragEnabled=()=>bodyDrag&&tab==='shape'&&mode==='orbit'&&!ownCharacter&&!attachment&&!ownBusy&&!captureSession&&!poseBlendSession&&!projectOpening;
const boneShapeActive=()=>shapeDragEnabled()&&bodyGroup===1&&boneShapeMode;
function stopBodyDrag(){boneReadout=null;boneShapeMode=false;skeletonShapeView?.clear();
if(bodyRigSaved!==null&&rig){rig.visible=bodyRigSaved;press('bones',rig.visible);bodyRigSaved=null;dirty=true}bodyDrag=false;}
function bodyZones(){return bodyZoneModel.groups[bodyGroup].zones}
function enableBodyDrag(){if(mode!=='orbit')setMode('orbit');if(!bodyDrag)bodyRigSaved=rig.visible;bodyDrag=true;rig.visible=false;press('bones',false);if(bodyZoneModel.groups[bodyGroup].key==='face')frameHead();else frame('front');say('Shape drag · hover or touch a coloured region.')}
function skeletonShapeDisplay(z,a){
 const c=boneShapeActive()?skeletonShapeView?.controlFor(z):null;
 return c?boneLengthCm(solver,c,a).toFixed(1)+' cm · '+bodyZoneDisplay(z,a,isStylised(state.identity)):bodyZoneDisplay(z,a,isStylised(state.identity))
}
function syncBoneReadout(z){
 const r=boneReadout,c=boneShapeActive()?skeletonShapeView?.controlFor(z):null;if(!r||!c)return;
 const q=boneLengthFit(solver,c,state.identity),lo=Math.ceil(q.min*10)/10,hi=Math.floor(q.max*10)/10;
 r.label.textContent=z.label+' · neutral length (cm)';r.hint.textContent=q.kind+' · '+lo.toFixed(1)+' to '+hi.toFixed(1)+' cm at current shape';
 r.input.min=String(lo);r.input.max=String(hi);r.input.step='.1';if(r.key!==z.key||document.activeElement!==r.input){r.input.value=q.current.toFixed(1);r.key=z.key}
}
function mountBoneReadout(panel){
 const r=document.createElement('section');r.className='bone-length-readout';const label=document.createElement('label');label.htmlFor='boneLengthValue';const input=document.createElement('input');input.id='boneLengthValue';input.type='number';input.inputMode='decimal';input.setAttribute('aria-label','Selected bone length in centimetres');const go=panelButton('Set cm',apply),hint=document.createElement('p');hint.className='bone-length-hint';const row=document.createElement('div');row.append(input,go);r.append(label,row,hint);panel.append(r);
 function apply(){const z=bodyUI.selectedZone(),c=boneShapeActive()?skeletonShapeView?.controlFor(z):null;if(!c)return;const v=input.valueAsNumber,q=boneLengthFit(solver,c,state.identity,v);if(!q.ok){say('Choose a length between '+(Math.ceil(q.min*10)/10).toFixed(1)+' and '+(Math.floor(q.max*10)/10).toFixed(1)+' cm.');return}bodyUI.release();if(transaction(()=>{state.identity[z.index]=q.coefficient}))say('Set '+z.label+' to '+q.length.toFixed(1)+' cm.')}
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply()}});boneReadout={label,input,hint,key:null};syncBoneReadout(bodyUI.selectedZone());
}
function mountBodyDrag(p){
 boneReadout=null;const groups=bodyZoneModel.groups,select=document.createElement('select');select.setAttribute('aria-label','Shape zone category');groups.forEach((g,i)=>select.append(new Option(g.label,i)));select.value=String(bodyGroup);
 select.onchange=()=>{bodyUI.release();boneShapeMode=false;skeletonShapeView?.clear();bodyGroup=+select.value;renderPanel();if(shapeDragEnabled()){if(groups[bodyGroup].key==='face')frameHead();else frame('front')}};
 p.append(select);
 if(bodyGroup===1){const row=document.createElement('div');row.className='preset bone-shape-buttons';const bone=panelButton('Skeleton view · '+(boneShapeActive()?'ON':'OFF'),()=>{bodyUI.release();if(!shapeDragEnabled()){stopPca();enableBodyDrag()}boneShapeMode=!boneShapeMode;if(!boneShapeMode)skeletonShapeView.clear();renderPanel();dirty=true});bone.setAttribute('aria-pressed',String(boneShapeActive()));row.append(bone);
 const skin=panelButton('Show skin · '+(boneShowSkin?'ON':'OFF'),()=>{boneShowSkin=!boneShowSkin;renderPanel();dirty=true});skin.setAttribute('aria-pressed',String(boneShowSkin));skin.disabled=!boneShapeActive();row.append(skin);p.append(row)}
 const direct=bodyUI.mount(p,{toggle:true,onToggle:()=>{const next=!shapeDragEnabled();if(next){stopPca();enableBodyDrag()}else stopBodyDrag();renderPanel()},description:boneShapeActive()?'Drag coloured bone segments or handles left/right. Both sides share the original length slider. The skeleton follows the actual pose; Show skin OFF isolates it.':'Choose body measurements, skeletal proportions or face measurements. Touch a coloured grab zone and drag left/right to shrink or grow. Both sides share the original GNM shape slider. The colours identify controls, not the full deformation.'});if(boneShapeActive())mountBoneReadout(direct);refresh(()=>bodyUI.sync())
}
// Explicit entry points in each named group use the same existing shape
// controller. In particular the skeletal group enters with the real bones
// visible, rather than requiring a second mode change after the surface map.
function mountNamedDrag(parent,index){
 if(ownCharacter||attachment||!bodyUI)return;
 const labels=['Body measurements','Skeletal proportions','Facial measurements'];
 const active=()=>shapeDragEnabled()&&bodyGroup===index&&(index!==1||boneShapeActive());
 const b=panelButton(labels[index]+' drag · '+(active()?'ON':'OFF'),()=>{
  const next=!active();bodyUI.release();if(next)stopPca();
  if(!next){stopBodyDrag();renderPanel();return}
  bodyGroup=index;boneShapeMode=index===1;
  if(!shapeDragEnabled())enableBodyDrag();
  else if(index===2)frameHead();else frame('front');
  if(index===1)say('Drag a coloured bone or handle left/right to change its length.');
  renderPanel();dirty=true;
 });
 b.className='wide named-drag-toggle';b.setAttribute('aria-pressed',String(active()));parent.append(b);
 if(index===1&&active()){const isolate=panelButton('Isolate skeleton · '+(!boneShowSkin?'ON':'OFF'),()=>{boneShowSkin=!boneShowSkin;renderPanel();dirty=true});isolate.className='wide';isolate.setAttribute('aria-pressed',String(!boneShowSkin));parent.append(isolate)}

}
function hoverBodyControl(key){if(!bodyUI||!shapeDragEnabled())return;bodyUI.highlightZone(key?bodyZones().find(z=>z.key===key)||null:null)}

function stopFaceDrag(){if(faceRigSaved!==null&&rig){rig.visible=faceRigSaved;press('bones',rig.visible);faceRigSaved=null;dirty=true}faceDrag=false;}
const faceDragEnabled=()=>faceDrag&&(tab==='detail'||tab==='attach'&&!!attachment)&&mode==='orbit'&&(!ownCharacter||!!attachment)&&!ownBusy&&!captureSession&&!poseBlendSession&&!projectOpening;
let panelRefresh=[],anatomyGroups=null,detailColored=false,poseSymmetry=false,poseBlendSession=null;
let projectOpening=false,releaseViewport=()=>{},projectName='';
function outputName(fallback,suffix){return projectOutputName(projectName,fallback,suffix)}
function setProjectName(value,source=null){projectName=cleanProjectName(value);for(const id of ['workspaceProjectName','exportProjectName']){const input=$(id);if(input&&input!==source)input.value=projectName}const save=$('save');if(save)save.title=projectName?'Save '+projectName:'Save PoseLab project';if($('exportDialog')?.open)refreshPreparedSummary();refreshWorkflowCharacter()}
function namedText(text){return namedProjectText(text,projectName)}
let weightPaint=false,weightRadius=.065,weightStrength=.6,weightOp='add',weightPointer=null,finishWeightInteraction=()=>{};
let ownCharacter=null,ownRender=null,ownWire=null,ownUI=null,ownBusy=false,ownWorker=null,ownRevision=0,artistBlendSession=null,multiCancel=null,multiExportRevision=0;
let attachment=null,attachedRender=null,attachedWire=null,fullBodyIndex=null,fullWireIndex=null,attachmentRevision=0;
let headEditStart=null;
let hairAttachment=null,hairRender=null,hairWire=null,hairMapTexture=null,hairRevision=0,hairError='',useSourceHead=false;
const say=msg=>{$('notice').textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',4500)};
const press=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
const snapshot=()=>ownCharacter?.fitOffsets?JSON.stringify({...JSON.parse(serialize(state)),ownFit:Array.from(ownCharacter.fitOffsets)}):serialize(state);
let fitSymmetry=true,fitWholeHand=true,mitten=false;
const fingerNode=j=>j>=0&&/^(left|right)_hand_/.test(solver.jointNames[j]);
const hideFinger=j=>mitten&&!weightPaint&&!ownCharacter?.weightView&&fingerNode(j);
const wristFor=j=>solver.jointMap[solver.jointNames[j].startsWith("left_")?"left_hand":"right_hand"];
function toggleMitten(){if(ownBusy||captureSession||poseBlendSession)return;releaseViewport();mitten=!mitten;if(hideFinger(selected))selected=wristFor(selected);if(mitten&&mode==="fit")fitWholeHand=true;selectionText();update();renderPanel();say(mitten?"Mitten · wrist movement and rotation; fingers preserved.":"Full hand · individual finger nodes visible.")}
const canFit=()=>!!ownCharacter&&!ownCharacter.binding&&!ownBusy;
function installFit(value){const fitted=configureFit(solver,value);if(ownCharacter){ownCharacter.fitOffsets=fitted;ownCharacter.pending=null;ownCharacter.lastReport=null}}
const weightMirrorActive=()=>weightPaint&&!!ownCharacter?.weightMirrorEnabled;
function weightPartner(){const p=pairedJoint(solver,selected);return p>=0?p:selected}
function fitModeUI(){ $('groundFeet').hidden=mode!=='freepose';$('groundFeet').disabled=!groundUsable();press('groundFeet',groundActive()); $('handPoints').textContent=mitten?'Mitten':'Full hands';press('handPoints',mitten);$('handPoints').disabled=ownBusy||!!captureSession||!!poseBlendSession||weightPaint||!!ownCharacter?.weightView; $('fit').hidden=!ownCharacter||!!ownCharacter.binding;press('fit',mode==='fit');press('symmetry',weightPaint?weightMirrorActive():mode==='fit'?fitSymmetry:mode!=='freepose'&&poseSymmetry);$('symmetry').disabled=ownBusy||!!captureSession||!!poseBlendSession||inlineExportOpen()||mode==='freepose'; }
function toggleFitMirror(){if(!canFit()||dragging)return;fitSymmetry=!fitSymmetry;fitModeUI();selectionText();update();renderPanel()}
function toggleFitHand(){if(!canFit()||dragging)return;fitWholeHand=!fitWholeHand;selectionText();update();renderPanel()}
function resetFitted(all){if(!canFit()||(!all&&selected<0))return;releaseViewport();const before=snapshot();try{installFit(all?null:resetFitNode(solver,state,selected,fitSymmetry,fitWholeHand));record(before);update();renderPanel();ownStatus(all?'All node edits reset.':fitWholeHand&&isFitHand(solver,selected)?'Hand position reset; finger spacing preserved.':'Selected node reset.')}catch(e){update();ownStatus(e.message)}}

function trimHistory(){while(history.length>60||history.reduce((s,h)=>s+(h?.bytes||0),0)>24*1048576)history.shift()}
function record(before){if(before===snapshot())return;history.push(before);trimHistory();redo=[];syncHistory()}
function invalidateWeights(){if(!ownCharacter?.binding)return;ownCharacter.weightRevision=(ownCharacter.weightRevision||0)+1;ownCharacter.lastBinding=null;ownCharacter.weightLast=-2;updateOwnRender();dirty=true}
function recordWeight(p){if(!p)return;history.push(p);trimHistory();redo=[];invalidateWeights();syncHistory()}
function stepWeight(p,after){applyWeightPatch(ownCharacter.binding,p,after);invalidateWeights();renderPanel()}
const inlineExportOpen=()=>!!$('exportDialog')?.open&&$('exportDialog').classList.contains('workflow-inline');
function syncHistory(){$('undo').disabled=inlineExportOpen()||ownBusy||!!captureSession||!!poseBlendSession||!history.length;$('redo').disabled=inlineExportOpen()||ownBusy||!!captureSession||!!poseBlendSession||!redo.length}
function historyStep(action,{gesture=false}={}){if(inlineExportOpen()||ownBusy||captureSession||poseBlendSession||dragging||sliderStart!==null||headEditStart!==null||weightPointer||faceUI?.active()||bodyUI?.active()||pcaUI?.active())return false;
 if(action==='undo'&&history.length){const p=history.pop();if(p?.kind==='weights'){redo.push(p);stepWeight(p,false)}else if(p?.kind==='artist-shape'){redo.push(p);stepArtistShape(p,false)}else if(p?.kind==='head-settings'){redo.push(p);stepHeadSettings(p,false)}else if(p?.kind==='hair'){redo.push(p);stepHair(p,false)}else{redo.push(snapshot());restore(p)}}else if(action==='redo'&&redo.length){const p=redo.pop();if(p?.kind==='weights'){history.push(p);stepWeight(p,true)}else if(p?.kind==='artist-shape'){history.push(p);stepArtistShape(p,true)}else if(p?.kind==='head-settings'){history.push(p);stepHeadSettings(p,true)}else if(p?.kind==='hair'){history.push(p);stepHair(p,true)}else{history.push(snapshot());restore(p)}}else return false;syncHistory();if(gesture)say(action==='undo'?'Undo · two-finger tap':'Redo · three-finger tap');return true}
function clearPins(){pins={left_foot:null,right_foot:null}}
function activeMirror(j){return !weightPaint&&mode!=='freepose'&&(mode==='fit'?fitSymmetry:poseSymmetry)&&!captureSession&&!poseBlendSession&&pairedJoint(solver,j)>=0}
function blockedMirror(j){return mode!=='fit'&&activeMirror(j)&&mirroredLegEditBlocked(solver,j,pins)}
function mirrorNotice(){say('Unpin both ankles before mirrored leg edits. Foot locks remain protected.')}
function selectionText(){
 const group=pcaEnabled()?({'body-morphs':'Body morphs','skeletal-pca':'Skeletal PCA','face-identity':'Face identity','hand-identity':'Hand identity','expression-modes':'Expression modes'}[pcaGroup]):shapeDragEnabled()?bodyZoneModel?.groups[bodyGroup]?.label:faceDragEnabled()?'Facial posing':null;
 const done=$('directDone'),dock=$('directModeDock');
 const editing=!!group||mode!=='orbit'||weightPaint;if(done)done.hidden=!editing;if(dock)dock.classList.toggle('direct-active',editing);
 if(group){const message=group+' · drag ← →';if($('selection').textContent!==message)$('selection').textContent=message;return}
 let label=selected<0?(mode==='fit'?'Tap a node to fit':workflowStage==='character'?'Choose your character':workflowStage==='shape'?'Choose a shape control':workflowStage==='export'?'Ready to export':'Tap a joint to pose'):solver.jointNames[selected].replaceAll('_',' ');
 const hand=mode==='fit'&&fitWholeHand&&isFitHand(solver,selected);
 if(hand)label+=' · whole';
 $('selection').textContent=activeMirror(selected)?label+' ↔ '+solver.jointNames[pairedJoint(solver,selected)].replaceAll('_',' '):label;
}
function toggleSymmetry(){
 if(weightPaint){toggleWeightMirror();return}
 if(mode==='fit'){toggleFitMirror();return}
 if(mode==='freepose'){say('Freepose moves one target at a time. Return to IK or Rotate for symmetry.');return}
 if(ownBusy||captureSession||poseBlendSession||dragging)return;
 poseSymmetry=!poseSymmetry;press('symmetry',poseSymmetry);selectionText();update();renderPanel();
 if(blockedMirror(selected))mirrorNotice();
}
function mirrorManual(j){if(activeMirror(j))mirrorJointRotation(solver,state.rotations,j)}
function resetPoseJoint(j){
 if(blockedMirror(j)){mirrorNotice();return}
 transaction(()=>{state.rotations.fill(0,j*3,j*3+3);mirrorManual(j)});
}
function constrainPins(before){
 if(!Object.values(pins).some(Boolean))return true;
 const residual=solveFootPins(solver,state,pins);
 if(residual>.002){deserialize(state,before);say('Foot lock: target out of reach. Last valid position held.');return false}
 return true;
}
function toggleGroundFeet(){
 if(mode!=='freepose'||!groundUsable())return;
 releaseViewport();
 if(groundFeet){groundFeet=false;fitModeUI();say('Feet on ground OFF · free movement.');return}
 const before=snapshot(),r=seatFeetOnGround(solver,state,pins);
 if(!r.accepted){say(r.reason);update();return}
 groundFeet=true;record(before);update();renderPanel();say('Feet on ground ON · pull pelvis to crouch; drag a foot to slide or lift it.');
}
function applyPoseTarget(j,target){
 const kind=positionTarget(solver,j,mode,pins);
 if(!kind)return false;
 let result;
 if(groundActive())result=moveGroundedTarget(solver,state,j,target,pins);
 else if(kind==='pelvis')result=movePelvisTarget(solver,state,target,pins);
 else if(mode==='freepose')result=moveFreeposeTarget(solver,state,j,target,pins);
 else{
  const prior=snapshot();
  if(activeMirror(j))mirroredIK(solver,state,j,target);else solveIK(solver,state,j,target);
  return constrainPins(prior);
 }
 if(!result.accepted){say(result.reason);return false}
 if(result.groundLimited)say('Feet on ground · floor contact.');else if(result.limited)say('Freepose · target limited by existing bone lengths.');
 return true;
}
function safeShape(before){
 if(validatePhysique(solver,state)&&validFit(solver))return true;
 deserialize(state,before);say('Proportion limit: the last valid shape was kept.');return false;
}
function transaction(fn,{resetPins=false}={}){
 if(captureSession||ownBusy||poseBlendSession)return false;const before=snapshot(),oldIdentity=state.identity.slice(),oldLocal=JSON.stringify(state.identity.localShape||null);fn();
 const changed=state.identity.some((v,i)=>v!==oldIdentity[i])||oldLocal!==JSON.stringify(state.identity.localShape||null);
 if(changed&&ownCharacter?.binding){deserialize(state,before);say('Unbind your character before changing driver proportions.');update();renderPanel();return false}
 if(changed&&!safeShape(before)){update();renderPanel();return false}
 if(resetPins)clearPins();else if(!constrainPins(before)){update();renderPanel();return false}
 record(before);if(ownCharacter&&!ownCharacter.binding)ownCharacter.pending=null;update();renderPanel();return true;
}
function addStylisedMode(p){
 const on=isStylised(state.identity),unavailable=!!ownCharacter||!!attachment;
 const b=panelButton('Stylised mode · '+(on?'ON':'OFF'),()=>{
  if(ownCharacter||attachment||ownBusy||captureSession||poseBlendSession||inlineExportOpen())return;
  const next=!isStylised(state.identity);if(!next&&exceedsNormal(state.identity)){say('Shape exceeds normal ranges. Normalize to normal or reduce the wide sliders before turning Stylised OFF.');return}
  releaseViewport();stopPca();stopBodyDrag();stopFaceDrag();const before=snapshot();setStylised(state.identity,next);record(before);update();renderPanel();
  say(next?'Stylised mode ON. Extreme shapes may distort, intersect or look messy.':'Normal identity ranges restored.');
 });b.id='stylisedMode';b.className='wide';b.setAttribute('aria-pressed',String(on));b.disabled=unavailable;p.append(b);
 const hint=document.createElement('p');hint.className='stylised-mode-hint';hint.textContent=unavailable?'Stylised mode is only available on the standard unattached GNM character.':on?'Local feathered Body / Face sculpt controls. Raw PCA is separate and still linked; extreme geometry may distort or intersect. Turn OFF for photo physique matching or fitting imported meshes.':'Optional experimental exaggeration beyond the trained realistic range.';p.append(hint);
 if(on){
  const localReset=panelButton('Reset local sculpt only',()=>{releaseViewport();stopPca();stopBodyDrag();stopFaceDrag();if(transaction(()=>setLocalShape(state.identity,null)))say('Local sculpt cleared; original GNM coefficients retained. Undo restores the edits.')});localReset.id='resetLocalSculpt';localReset.className='wide';p.append(localReset);const syncLocal=()=>{localReset.hidden=!hasLocalShape(state.identity);localReset.style.display=localReset.hidden?'none':''};syncLocal();refresh(syncLocal);
  const n=panelButton(hasLocalShape(state.identity)?'Normalize & remove local edits':'Normalize to normal range',()=>{releaseViewport();stopPca();stopBodyDrag();stopFaceDrag();if(transaction(()=>{state.identity.set(normalizedIdentity(state.identity));setStylised(state.identity,false)}))say('Normalized shape and removed local sculpt edits; Undo restores the artistic shape.')});n.id='normalizeStylised';n.className='wide';p.append(n);const sync=()=>{n.textContent=hasLocalShape(state.identity)?'Normalize & remove local edits':'Normalize to normal range';n.hidden=!exceedsNormal(state.identity);n.style.display=n.hidden?'none':''};sync();refresh(sync);
 }
}
function addRandomCharacter(p){
 const unavailable=!!ownCharacter||!!attachment;
 const b=panelButton('Randomise character',()=>{
  if(ownCharacter||attachment||captureSession||ownBusy||poseBlendSession||inlineExportOpen())return;
  if(Object.values(pins).some(Boolean)){say('Unpin the ankles before randomising so your current pose is preserved.');return}
  releaseViewport();stopPca();stopBodyDrag();stopFaceDrag();if(mode!=='orbit')setMode('orbit');
  try{const next=randomCharacterValues(solver,state,faceZones);if(transaction(()=>{state.identity.set(next.identity);setLocalShape(state.identity,null);state.expression.set(next.expression)}))say('New random character · shape and expression updated, pose unchanged.')}catch(e){say(e.message);update();renderPanel()}
 });
 b.id='randomCharacter';b.className='wide';b.disabled=unavailable;p.append(b);
 const hint=document.createElement('p');hint.className='random-character-hint';hint.textContent=unavailable?'Randomise is only available on the standard unattached GNM character.':'A new physique, proportions, face, hands and expression. Your current pose stays.';p.append(hint);
}
function poseAvailable(){
 if(poseBlendSession||captureSession||ownBusy||dragging||sliderStart!==null)return false;
 if(ownCharacter&&!ownCharacter.binding){say('Bind your character first to reuse a pose.');return false}
 return true;
}
function posePinsPermit(){
 if(Object.values(pins).some(Boolean)){say('Unpin the ankles before applying, blending or reflecting pose regions.');return false}
 return true;
}
// Thumbnails show a neutral authentic GNM mannequin rather than the current
// character, so the saved pose remains shape-independent. Rendering is
// synchronous; the active solver is restored even if rendering throws.
function poseThumbnail(p){
 const geo=new T.BufferGeometry(),fit=solver.fitOffsets;
 try{
  solver.fitOffsets=null;
  solver.evaluate(null,null,p.rotations,[0,0,0]);solver.computeNormals();
  geo.setAttribute('position',new T.BufferAttribute(solver.vOut.slice(),3));
  geo.setAttribute('normal',new T.BufferAttribute(solver.vNorm.slice(),3));
  geo.setIndex(new T.BufferAttribute(solver.visibleTriangles,1));
  return referenceSheet(renderer,geo,{width:128,height:160});
 }finally{
  geo.dispose();solver.fitOffsets=fit;
  solver.evaluate(state.identity,state.expression,state.rotations,state.translation);solver.computeNormals();
 }
}
function applyLibraryPose(p,region='all'){
 if(!poseAvailable()||!posePinsPermit())return;
 const target=composePose(solver,state,p,region);transaction(()=>{state.rotations.set(target.rotations);state.translation.set(target.translation)});
}
function applyLibraryHand(side,key){
 if(!poseAvailable())return;
 transaction(()=>applyHandPreset(solver,state,side,key));
}
function setBlendLock(on){
 for(const id of ['save','open','export','fk','ik','freepose','fit','symmetry'])$(id).disabled=on;
 document.querySelectorAll('[data-tab]').forEach(b=>b.disabled=on);
 syncHistory();
}
function editPoseRegion(action,region){
 if(!poseAvailable()||!posePinsPermit())return;
 const target=action==='reset'?resetRegion(solver,state,region):reflectPose(solver,state,action);
 transaction(()=>{state.rotations.set(target.rotations);state.translation.set(target.translation)});
}
function beginPoseBlend(p,region='all'){
 if(!poseAvailable()||!posePinsPermit())return;
 const target=composePose(solver,state,p,region);
 poseBlendSession={before:snapshot(),from:makePose('Starting pose',state),target,mode,region,strength:1};
 mode='orbit';for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);
 setBlendLock(true);setPoseBlendStrength(1);selectionText();renderPanel();
}
function setPoseBlendStrength(strength){
 const b=poseBlendSession;if(!b)return;b.strength=strength;blendPose(state,b.from,b.target,strength);update();
}
function finishPoseBlend(keep){
 const b=poseBlendSession;if(!b)return;poseBlendSession=null;
 if(keep){record(b.before);if(ownCharacter&&!ownCharacter.binding)ownCharacter.pending=null;}
 else deserialize(state,b.before);
 mode=b.mode;for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);
 setBlendLock(false);selectionText();update();renderPanel();say(keep?'Pose blend applied.':'Pose blend cancelled.');
}
// Match Physique uses the existing pose-blend viewport lock and main renderer.
// A preview is session-only, never part of autosave or Undo until accepted.
function beginPhysiquePreview(id,{onCancel,onApply}){
 if(!poseAvailable()||ownCharacter||projectOpening||nomSharing||!poseBlendSession&&tab!=='shape')throw Error('Finish the current operation before previewing a physique.');
 if(Object.values(pins).some(Boolean))throw Error('Unpin both ankles before previewing so the exact current pose and root stay unchanged.');
 if(attachment&&hasLocalShape(id))throw Error('Detach the fitted head before previewing a local sculpt fit.');
 releaseViewport();
 const from=copyPreviewIdentity(state.identity),target=copyPreviewIdentity(id);
 const b={kind:'physique',before:snapshot(),from,target,mode,strength:0,rigVisible:rig.visible,onCancel,onApply,workspaceDisabled:$('workspace').disabled,panelDisabled:$('togglePanel').disabled};
 poseBlendSession=b;mode='orbit';for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);
 rig.visible=false;press('bones',false);setBlendLock(true);$('workspace').disabled=$('togglePanel').disabled=true;
 // Try the exact full target; if unsafe for the present pose, remain at 0%.
 // A smaller, independently validated strength is still available.
 setPhysiquePreviewStrength(1);selectionText();renderPanel();
}
function setPhysiquePreviewStrength(strength){
 const b=poseBlendSession;if(b?.kind!=='physique')return;
 const previous=snapshot();
 try{
  const id=blendPhysiqueIdentity(b.from,b.target,strength);
  if(hasLocalShape(id))installLocalShape(solver);
  if(!validatePhysique(solver,{...state,identity:id})||!validFit(solver))throw Error('Preview strength exceeds the safe physique range.');
  state.identity.set(id);setStylised(state.identity,isStylised(id));copyLocalShape(state.identity,id);
  update();
  if(!solver.vOut.every(Number.isFinite))throw Error('Preview deformation was not finite.');
  b.strength=strength;clearTimeout(noticeTimer);$('notice').textContent='';
 }catch(e){deserialize(state,previous);update();say(e.message+' Last valid preview held.')}
}
function finishPhysiquePreview(keep){
 const b=poseBlendSession;if(b?.kind!=='physique')return;
 releaseViewport();poseBlendSession=null;
 if(keep)record(b.before);else deserialize(state,b.before);
 mode=b.mode;for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);
 rig.visible=b.rigVisible;press('bones',rig.visible);setBlendLock(false);$('workspace').disabled=b.workspaceDisabled;$('togglePanel').disabled=b.panelDisabled;
 selectionText();update();renderPanel();
 if(keep){b.onApply?.();say('Physique preview applied · '+Math.round(b.strength*100)+'%. Pose and expression unchanged.')}
 else{b.onCancel?.();say('Physique preview cancelled.')}
}
function matchPhoto(data,options){
 const result=fitPhotoPose(solver,state,data,options),before=snapshot();
 clearPins();for(const k of Object.keys(state))state[k].set(result.state[k]);
 record(before);update();renderPanel();return result;
}
// A capture session previews the same character arrays without writing per-frame
// history. Freeze commits exactly one step; Cancel restores arrays and ankle pins.
function beginCapture(){
 releaseViewport();captureSession={before:snapshot(),pins,mode};clearPins();mode='orbit';for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);
 for(const id of ['save','open','export','fk','ik','freepose','fit','symmetry'])$(id).disabled=true;syncHistory();selectionText();update();
}
function sampleCapture(results,options){
 if(!captureSession)return {body:0,hands:0,handSides:[],face:false,expression:false,eyes:0};
 const result=captureFrame(solver,state,results,options);
 if(result.stats.body||result.stats.hands||result.stats.face){for(const k of Object.keys(state))state[k].set(result.state[k]);update()}
 return result.stats;
}
function finishCapture(keep){
 const session=captureSession;if(!session)return;captureSession=null;
 if(keep)record(session.before);else{deserialize(state,session.before);pins=session.pins;mode=session.mode;for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode)}
 for(const id of ['save','open','export','fk','ik','freepose','fit','symmetry'])$(id).disabled=false;syncHistory();selectionText();update();
}
function restore(text){deserialize(state,text);if(ownCharacter&&!ownCharacter.binding)installFit(JSON.parse(text).ownFit||null);clearPins();update();renderPanel()}
function profileContext(){return ownCharacter?.multires?'Level '+ownCharacter.multires.level+' preview':ownCharacter?'Own mesh '+(ownCharacter.mesh.positions.length/3)+' verts':hairAttachment?'GNM + hair':attachment?'GNM + fitted head':'GNM body'}
function update(){const whole=deviceProfile.begin('Pose / shape update',profileContext());const solve=deviceProfile.begin('Body evaluate',whole?.context);if(hideFinger(selected)){selected=wristFor(selected);selectionText()}solver.evaluate(state.identity,state.expression,state.rotations,state.translation);deviceProfile.end(solve);mesh.geometry.attributes.position.needsUpdate=true;const normals=deviceProfile.begin('Surface normals',whole?.context);solver.computeNormals();deviceProfile.end(normals);mesh.geometry.attributes.normal.needsUpdate=true;mesh.geometry.computeBoundingSphere();wire.geometry.attributes.position.needsUpdate=true;wire.geometry.computeBoundingSphere();updateOwnRender();updateAttachedHead();updateHairRender();
 let a=segments.geometry.attributes.position,at=0;for(let j=1;j<solver.numControlJoints;j++){if(hideFinger(j))continue;a.setXYZ(at++,...vectorAt(solver.worldT,solver.jointParents[j]).toArray());a.setXYZ(at++,...vectorAt(solver.worldT,j).toArray())}segments.geometry.setDrawRange(0,at);a.needsUpdate=true;segments.geometry.computeBoundingSphere();const group=mode==='fit'?fitGroup(solver,selected,fitWholeHand):[selected],mirrorGroup=activeMirror(selected)?(mode==='fit'?fitGroup(solver,pairedJoint(solver,selected),fitWholeHand):[pairedJoint(solver,selected)]):[];dots.forEach((d,j)=>{d.visible=!hideFinger(j);d.position.copy(vectorAt(solver.worldT,j));const mirrored=mirrorGroup.includes(j),grouped=group.includes(j);const ikReady=!captureSession&&!poseBlendSession&&!!positionTarget(solver,j,mode,pins)&&!blockedMirror(j);d.material.color.set(pins[solver.jointNames[j]]?0x64eea0:grouped?0xffc473:mirrored?0xe6a5ed:ikReady?0xa99bff:0x81bcca);d.userData.markerScale=j===selected?1.5:grouped?1.22:mirrored?1.3:ikReady?1.22:1});if(!dragging)syncGizmo();fitModeUI();dirty=true;deviceProfile.end(whole)}
function syncGizmo(){if(!gizmo)return;skipTransform=true;gizmo.detach();if(!ownBusy&&!poseBlendSession&&selected>=0&&mode!=='orbit'&&rig.visible&&!blockedMirror(selected)&&(!['ik','freepose'].includes(mode)||positionTarget(solver,selected,mode,pins))){proxy.position.copy(vectorAt(solver.worldT,selected));proxy.quaternion.copy(mode==='fk'?getFrame(solver,selected).multiply(quatAt(state.rotations,selected)):new T.Quaternion());gizmo.setMode(mode==='fk'?'rotate':'translate');gizmo.setSpace(mode==='fk'?'local':'world');gizmo.attach(proxy)}skipTransform=false}
function select(j){if(captureSession||ownBusy||poseBlendSession)return;if(hideFinger(j))j=wristFor(j);if(weightPointer)releaseViewport();if(dragging)releaseViewport();selected=j;selectionText();if(blockedMirror(j))mirrorNotice();else if(['ik','freepose'].includes(mode)&&j>=0&&pins[solver.jointNames[j]])say('Unpin this ankle before moving its IK target.');else if(['ik','freepose'].includes(mode)&&j>=0&&!positionTarget(solver,j,mode,pins))say(mode==='ik'?'IK is available on pelvis, wrists and ankles.':'Choose a purple Freepose target; other nodes use Rotate.');update();renderPanel()}
function setMode(m){if(inlineExportOpen()||ownBusy||poseBlendSession||captureSession&&m!=='orbit'||m==='fit'&&!canFit())return;releaseViewport();exitWeightPaint();mode=m;if(m!=='freepose')groundFeet=false;if(['ik','freepose'].includes(m)&&selected<0)selected=solver.jointMap.hips;if(m!=='orbit'){stopPca();stopFaceDrag();stopBodyDrag()}if(m==='fit'){if(mitten)fitWholeHand=true;if(tab!=='own')goTab('own');clearPins();if(selected<0)selected=solver.jointMap.hips;}for(let k of ['orbit','fk','ik','freepose','fit'])press(k,k===m);fitModeUI();selectionText();if(m!=='orbit'&&!rig.visible){rig.visible=true;press('bones',true)}update();renderPanel()}
function frame(view='front'){releaseViewport();let box=new T.Box3().setFromBufferAttribute((ownRender||mesh).geometry.attributes.position);if(attachedRender)box.union(new T.Box3().setFromBufferAttribute(attachedRender.geometry.attributes.position));let center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),dist=Math.max(size.y,size.x/(camera.aspect||1),.4)*.62/Math.tan(T.MathUtils.degToRad(camera.fov/2));orbit.target.copy(center);camera.position.copy(center).add(view==='side'?new T.Vector3(dist,0,0):new T.Vector3(view==='front'?0:dist*.18,0,dist));orbit.update();dirty=true;faceUI?.sync();bodyUI?.sync();if(pcaEnabled())pcaUI.highlightZone(pcaChoice[0])}
function panelButton(text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}
function heading(p,t){let h=document.createElement('h3');h.textContent=t;p.append(h)}
function refresh(fn){panelRefresh.push(fn)}
function refreshPanel(){for(const f of panelRefresh)f()}
function adjust(input,{apply,update:refreshInput,identity=false}){
 input.addEventListener('pointerdown',()=>sliderStart=snapshot());input.addEventListener('keydown',()=>{sliderStart??=snapshot()});
 input.oninput=()=>{
  sliderStart??=snapshot();const previous=snapshot(),exact=apply();
  if(identity&&ownCharacter?.binding){deserialize(state,previous);say('Unbind before adjusting driver physique.');refreshInput();update();return}
  if(identity&&!safeShape(previous)){refreshInput();refreshPanel();update();return}
  if(!constrainPins(previous)){refreshInput();refreshPanel();update();return}
  if(exact===false)say(identity&&isStylised(state.identity)?'Local sculpt limit reached; closest valid shape held.':'Morph limit reached; closest valid shape kept.');
  if(ownCharacter&&!ownCharacter.binding)ownCharacter.pending=null;refreshInput();refreshPanel();update();
 };
 input.onchange=()=>{if(sliderStart!==null)record(sliderStart);sliderStart=null};
 input.onblur=()=>{if(sliderStart!==null){record(sliderStart);sliderStart=null}};
 input.addEventListener('pointercancel',input.onblur);
}
function slider(p,label,array,index,min,max,step,angle=false){
 const row=document.createElement('div');row.className='slider';const lab=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');lab.textContent=label;input.type='range';input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label',label);
 const val=()=>angle?array[index]*180/Math.PI:array[index];function updateValue(){if(array===state.identity){const [lo,hi]=coefficientBounds(min,max,isStylised(state.identity));input.min=Math.min(lo,val());input.max=Math.max(hi,val())}input.value=val();out.textContent=val().toFixed(angle?0:2)+(angle?'°':'')}
 adjust(input,{apply:()=>{const j=tab==='pose'&&array===state.rotations?Math.floor(index/3):-1;if(blockedMirror(j)){mirrorNotice();return true}if(groundActive()&&array===state.translation){let t=vectorAt(solver.worldT,solver.jointMap.hips);t.setComponent(index,t.getComponent(index)+Number(input.value)-array[index]);applyPoseTarget(solver.jointMap.hips,t);return true}array[index]=Number(input.value)*(angle?Math.PI/180:1);if(j>=0)mirrorManual(j);return true},update:updateValue,identity:array===state.identity});refresh(updateValue);updateValue();
 row.append(lab,out,input);p.append(row)
}
function detailColors(enabled){if(!mesh)return;detailColored=!!enabled;mesh.material.vertexColors=detailColored;mesh.material.color.set(detailColored?0xffffff:0xb6b0a7);mesh.material.needsUpdate=true;press('anatomyView',detailColored);dirty=true}
function frameHead(){releaseViewport();if(!ownCharacter&&!attachment)detailColors(true);let c=vectorAt(solver.worldT,solver.jointMap.head).add(new T.Vector3(0,.06,.02)),dist=.58;if(attachment){const attr=attachedRender?.geometry.attributes.position||(attachment.settings.indexed&&ownCharacter?.output?new T.BufferAttribute(originalHeadVertices(ownCharacter.output),3):null);if(attr){const box=new T.Box3().setFromBufferAttribute(attr),size=box.getSize(new T.Vector3());c=box.getCenter(new T.Vector3());dist=Math.max(.35,Math.max(size.y,size.x/(camera.aspect||1),.2)*.62/Math.tan(T.MathUtils.degToRad(camera.fov/2)))}}orbit.target.copy(c);camera.position.copy(c).add(new T.Vector3(0,0,dist));orbit.update();dirty=true;faceUI?.sync();bodyUI?.sync();if(pcaEnabled())pcaUI.highlightZone(pcaChoice[0])}
function footControls(p){
 heading(p,'Foot lock (ankles)');let g=document.createElement('div');g.className='foot-pins';
 for(let [name,label] of [['left_foot','Left foot'],['right_foot','Right foot']]){
  let b=panelButton(label+(pins[name]?' · Pinned':' · Free'),()=>{pins[name]=pins[name]?null:pinFoot(solver,state,name);update();renderPanel()});
  b.setAttribute('aria-pressed',String(!!pins[name]));b.dataset.pin=name;g.append(b);
 }
 p.append(g);let tip=document.createElement('p');tip.textContent='Pin either ankle, then choose IK and drag the pelvis down or move root translation. The pelvis target also holds the locked foot orientation. Out-of-reach edits hold the last valid pose. Pins are session-only; presets, photo matching, Undo/Redo and Open clear them.';p.append(tip);
}
function addPosedPhysiqueButton(p){if(!ownCharacter&&!attachment){const knownPose=panelButton('Match physique in current pose · beta',()=>{releaseViewport();let cm;try{solver.evaluate(state.identity,new Float32Array(state.expression.length),new Float32Array(state.rotations.length),new Float32Array(3));cm=bodyHeight(solver.vBind)*100}finally{solver.evaluate(state.identity,state.expression,state.rotations,state.translation)}openPosedPhysiqueFit({height:cm,identity:Array.from(state.identity),rotations:Array.from(state.rotations),apply:id=>{if(transaction(()=>applyFittedIdentity(id),{resetPins:true}))say('Known-pose physique applied. Original pose, root and expression retained.')}})});knownPose.className='wide';knownPose.disabled=isStylised(state.identity);p.append(knownPose);if(knownPose.disabled){const hint=document.createElement('p');hint.textContent='Normalize Stylised shape before guided current-pose fitting.';p.append(hint)}}}
function applyFittedIdentity(id){state.identity.set(id);const local=hasLocalShape(id);if(local)installLocalShape(solver);setStylised(state.identity,local);copyLocalShape(state.identity,id)}
function renderPanel(){if(isStylised(state.identity))installLocalShape(solver);selectionText();refreshWorkflow();let p=$('panel');if(tab==='export'&&$('exportDialog').classList.contains('workflow-inline')&&$('exportDialog').open)return;if(tab==='capture'&&p.firstChild===performanceUI?.element)return;if(tab==='own'&&p.firstChild===ownUI?.element){ownUI.refresh();return}if(tab==='photo'&&p.firstChild===photoUI?.element&&p.lastChild?.classList?.contains('photo-foot-dock')){p.lastChild.replaceChildren();footControls(p.lastChild);return}p.replaceChildren();panelRefresh=[];if(tab==='export'){renderExportStage(p);return}if(poseBlendSession){if(poseBlendSession.kind==='physique')buildPhysiquePreviewPanel(p,poseBlendSession,{strength:setPhysiquePreviewStrength,finish:finishPhysiquePreview});else buildPoseBlendPanel(p,poseBlendSession,{strength:setPoseBlendStrength,finish:finishPoseBlend});return}if(tab==='own'){p.append(ownUI.element);ownUI.refresh();return}if(tab==='attach'){headAttachmentUI(p);return}if(tab==='hair'){hairPanel(p);return}if(attachment&&tab==='detail'){mountAttachedFaceEditor(p);p.append(panelButton('Head placement & photo expression',()=>goTab('attach')));return}if(ownCharacter?.binding&&(tab==='shape'||tab==='detail')){heading(p,'Your character is bound');const msg=document.createElement('p');msg.textContent=tab==='shape'?'Driver proportions are fixed to the bind rig. Return to Own → Unbind / refit to adjust them.':'Your imported mesh follows head, eye and body bones. GNM soft-tissue expression morphs do not transfer to an unrelated mesh.';p.append(msg);if(tab==='shape'){addStylisedMode(p);addRandomCharacter(p)}return}if(tab==='photo'){const dock=document.createElement('section');dock.className='photo-foot-dock';p.append(photoUI.element,dock);footControls(dock);return}if(tab==='capture'){if(ownCharacter&&!ownCharacter.binding){heading(p,'Bind your mesh first');let msg=document.createElement('p');msg.textContent='Go to Own and Auto bind rig before using performance capture on your mesh.';p.append(msg);return}p.append(performanceUI.element);return}if(tab==='pose'){heading(p,'Pose presets');let g=document.createElement('div');g.className='preset';for(let [key,label] of [['apose','A Pose'],['tpose','T Pose'],['wave','Wave'],['stride','Stride']])g.append(panelButton(label,()=>transaction(()=>{applyPreset(solver,state.rotations,key);state.translation.fill(0)},{resetPins:true})));p.append(g);buildPoseLibrary(p,{state,apply:applyLibraryPose,preview:beginPoseBlend,hand:applyLibraryHand,reflect:a=>editPoseRegion(a),resetRegion:r=>editPoseRegion('reset',r),thumbnail:poseThumbnail,release:releaseViewport,say});heading(p,'Joint control');if(['ik','freepose'].includes(mode)){let key=document.createElement('p');key.className='ik-key';key.textContent=mode==='ik'?'Purple · drag pelvis, wrists and ankles. Pin both ankles and lower pelvis to crouch.':'Purple · drag pelvis, limbs, upper spine, neck, head and shoulders. Freepose uses existing bone lengths and no extra angular limits; not physics. One target at a time. Feet on ground holds floor contact during node/root drags; manual pins take priority. Native GNM only.';p.append(key)}if(poseSymmetry&&mode!=='freepose'){let hint=document.createElement('p');hint.className='symmetry-hint';hint.textContent='Symmetry ON · manual left/right FK and wrist/ankle IK. Centre joints, presets, Photo and Capture stay independent.';p.append(hint)}let sel=document.createElement('select');sel.setAttribute('aria-label','Select joint');sel.append(new Option('Select joint','-1'));solver.jointNames.forEach((n,i)=>{if(!hideFinger(i))sel.append(new Option(n.replaceAll('_',' '),i))});sel.value=selected;sel.onchange=()=>select(+sel.value);p.append(sel);if(selected>=0){for(let i=0;i<3;i++)slider(p,['Bone X','Bone Y','Bone Z (twist)'][i],state.rotations,selected*3+i,-180,180,1,true);let b=panelButton('Reset joint',()=>resetPoseJoint(selected));b.className='wide';p.append(b);if(positionTarget(solver,selected,'ik',pins)){let b=panelButton('Move IK target',()=>setMode('ik'));b.className='wide';p.append(b)}if(positionTarget(solver,selected,'freepose',pins)&&!positionTarget(solver,selected,'ik',pins)){let b=panelButton('Move Freepose target',()=>setMode('freepose'));b.className='wide';p.append(b)}}else{let t=document.createElement('p');t.textContent='Tap a rig joint, then Rotate for the FK rings. Select pelvis, wrist or ankle and choose IK to drag its target. Freepose exposes more positional controls.';p.append(t)}heading(p,'Root translation (m)');['X','Y','Z'].forEach((n,i)=>slider(p,n,state.translation,i,-1.5,1.5,.01));let reset=panelButton('Reset pose',()=>transaction(()=>{state.rotations.fill(0);state.translation.fill(0)},{resetPins:true}));reset.className='wide';p.append(reset);footControls(p)}else if(tab==='shape'){addStylisedMode(p);addRandomCharacter(p);if(!ownCharacter&&!attachment&&bodyUI)mountBodyDrag(p);if(!ownCharacter){const match=panelButton('Match physique from photos · beta',()=>{releaseViewport();let cm;try{cm=bodyHeight(solver.evaluate(state.identity,new Float32Array(state.expression.length),new Float32Array(state.rotations.length),new Float32Array(3)))*100}finally{solver.evaluate(state.identity,state.expression,state.rotations,state.translation)}openPhysiqueFit({allowLocal:!attachment,replaceLocal:hasLocalShape(state.identity),height:cm,identity:state.identity.slice(),preview:beginPhysiquePreview,downloadReferences:blob=>download(blob,'PoseLab-References.poserefs','application/octet-stream'),apply:id=>{if(hasLocalShape(id)&&attachment){say('Detach the fitted head before applying a local sculpt fit.');return}if(transaction(()=>applyFittedIdentity(id)))say(hasLocalShape(id)?'Local fitted physique applied in Stylised mode. Pose and expression unchanged.':'Fitted physique applied. Pose and expression remain unchanged.')},applyStance:(id,referencePose,stance)=>{if(hasLocalShape(id)&&attachment){say('Detach the fitted head before applying a local sculpt fit.');return}if(transaction(()=>{applyFittedIdentity(id);const detail=state.rotations.slice();if(referencePose==='standing'&&stance)standingReferencePose(solver,state.rotations,stance);else applyPreset(solver,state.rotations,referencePose);for(let j=0;j<solver.numControlJoints;j++)if(/head|neck|eye|thumb|index|middle|ring|pinky|finger|hand/.test(solver.jointNames[j]))state.rotations.set(detail.subarray(j*3,j*3+3),j*3);state.translation.fill(0);const v=solver.evaluate(state.identity,state.expression,state.rotations,state.translation);let low=Infinity;for(let i=1;i<v.length;i+=3)low=Math.min(low,v[i]);if(Number.isFinite(low))state.translation[1]=-low},{resetPins:true}))say('Fitted physique and reference stance applied. Refine the pose as needed.')},applyAndPhoto:(id,blob)=>{if(hasLocalShape(id)&&attachment){say('Detach the fitted head before applying a local sculpt fit.');return}if(transaction(()=>applyFittedIdentity(id))){goTab('photo');photoUI.loadReference(blob);say('Fitted physique applied. Review front-photo landmarks before matching pose.')}}})});match.className='accent wide';match.disabled=isStylised(state.identity)&&!(hasLocalShape(state.identity)&&!attachment&&state.identity.every(v=>Math.abs(v)<=3));p.append(match);if(match.disabled){const h=document.createElement('p');h.textContent='Turn Stylised mode OFF (normalize if needed) before matching a photo in the realistic range.';p.append(h)}}addPosedPhysiqueButton(p);buildShapePanel(p,{solver,state,transaction,slider,adjust,refresh,say,zoneHover:hoverBodyControl,mountNamedDrag,mountPca})}
 else{if(workflowStage==='pose'&&!ownCharacter&&!attachment&&faceUI){faceUI.mount(p,{toggle:true,onToggle:()=>{const next=!faceDragEnabled();if(next){stopPca();if(mode!=='orbit')setMode('orbit');faceDrag=true;faceRigSaved=rig.visible;rig.visible=false;press('bones',false);frameHead();say('Face drag · hover or touch a facial zone.');}else stopFaceDrag();renderPanel()}});refresh(()=>faceUI.sync())}buildDetailPanel(p,{solver,state,transaction,slider,adjust,refresh,frame:frameHead,detailColors,isDetailColored:()=>detailColored,mountPca,identityFirst:workflowStage==='shape'})}}

function ownStatus(message){ownUI?.status(message);say(message)}
const workflowStageForTab=next=>({own:'character',shape:'shape',attach:'shape',hair:'shape',pose:'pose',detail:'pose',photo:'pose',capture:'pose',export:'export'}[next]||'pose');
let focusHandSide='left';
function refreshWorkflowCharacter(){
 const own=ownCharacter,multi=own?.multires,name=own?.mesh.name||'GNM Body v4';
 const label=projectName?projectName+' · '+name:name;
 const info=multi?'Level '+multi.level+' · '+multi.vertices.toLocaleString()+' vertices · Rig ready':own?(own.binding?'Rig ready':'Needs fitting / binding')+' · '+(own.mesh.positions.length/3).toLocaleString()+' vertices':(attachment?'Body + fitted head':'Ready to pose')+(hairAttachment?' + hair':'')+' · Level 0'+(isStylised(state?.identity)?' · Stylised':'');
 for(const [id,value] of [['workflowCharacterName',label],['workflowCharacterInfo',info]])if($(id).textContent!==value)$(id).textContent=value;
 $('workflowCharacterName').title=label;
}
function refreshWorkflow(){
 const own=ownCharacter;refreshWorkflowCharacter();
 $('workflowCharacterStart').hidden=workflowStage!=='character';
 $('chooseGNM').textContent=own?'Return to GNM base':'GNM starting physique';$('chooseGNM').disabled=ownBusy;
 $('workflowFocus').hidden=workflowStage!=='shape'&&workflowStage!=='pose';
 let subCount=0;document.querySelectorAll('[data-context]').forEach(b=>{b.hidden=!b.dataset.context.split(' ').includes(workflowStage);if(!b.hidden)subCount++;b.setAttribute('aria-pressed',String(b.dataset.tab===tab));if(b.dataset.tab==='detail')b.textContent=workflowStage==='shape'?'Face & hand identity':'Expressions'});$('workflowSubnav').hidden=!subCount;
 document.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stage===workflowStage)));
 document.body.dataset.workflowStage=workflowStage;document.body.dataset.workflowTab=tab;for(const suffix of ['Body','Hands','Face','Skeleton'])$('focus'+suffix).disabled=ownBusy||!!poseBlendSession||!!captureSession;
}
function goTab(next,stageHint=null){
 if(nomSharing||poseBlendSession||ownBusy&&next!=='own')return;
 if(next==='attach'&&ownCharacter?.multires){say('Head attachment is not available in multires posing yet.');return}
 const targetStage=stageHint||workflowStageForTab(next),changed=next!==tab||targetStage!==workflowStage;
 if(changed&&$('exportDialog').classList.contains('workflow-inline'))closeInlineExport();
 releaseViewport();if(changed)stopPca();if(next!=='detail'||changed)stopFaceDrag();if(next!=='shape'||changed)stopBodyDrag();if(next!=='own')exitWeightPaint();
 if((mode==='fit'&&next!=='own')||(changed&&next!=='pose'&&mode!=='orbit'))setMode('orbit');
 if(tab==='capture'&&next!=='capture')performanceUI.stop(true);
 tab=next;workflowStage=targetStage;
 if(changed){const show=next==='pose'||(next==='own'&&!!ownCharacter&&!ownCharacter.binding);rig.visible=show;press('bones',show);syncGizmo();dirty=true;$('panel').scrollTop=0}
 refreshWorkflow();renderPanel();
}
function activateShapeFocus(index){
 if(ownCharacter||attachment||!bodyUI){say('Direct GNM shaping requires the standard unattached body.');return}
 if(tab!=='shape')goTab('shape');releaseViewport();stopPca();stopFaceDrag();bodyGroup=index;boneShapeMode=index===1;
 if(!shapeDragEnabled())enableBodyDrag();else if(index===2)frameHead();else frame('front');renderPanel();dirty=true;
}
function activateFaceFocus(){if(tab!=='detail')goTab('detail','pose');const toggle=document.querySelector('.face-zone-panel button[aria-pressed]');if(!faceDragEnabled()&&toggle&&toggle.textContent.startsWith('Face drag'))toggle.click();else frameHead();}
function workflowFocus(kind){
 if(ownBusy||poseBlendSession||captureSession)return;
 if(kind==='body'){if(workflowStage==='shape'&&!ownCharacter&&!attachment)activateShapeFocus(0);else frame('front');return}
 if(kind==='hands'){if(workflowStage==='shape'&&!ownCharacter&&!attachment){if(tab!=='detail')goTab('detail','shape');const group=$('panel').querySelector('[data-pca-group=hand-identity]');if(group){group.open=true;const toggle=group.querySelector('.pca-mode-controls button');if(toggle?.getAttribute('aria-pressed')==='false')toggle.click()}}framePcaHand(focusHandSide);focusHandSide=focusHandSide==='left'?'right':'left';return}
 if(kind==='face'){if(workflowStage==='shape'&&!ownCharacter&&!attachment)activateShapeFocus(2);else if(workflowStage==='pose'&&(!ownCharacter||!!attachment))activateFaceFocus();else frameHead();return}
 if(kind==='skeleton'){if(workflowStage==='shape'&&!ownCharacter&&!attachment)activateShapeFocus(1);else{releaseViewport();rig.visible=true;press('bones',true);syncGizmo();frame('front')}}
}
function renderExportStage(p){
 heading(p,'Export character');const intro=document.createElement('p');intro.textContent=ownCharacter?.multires?'Full-detail NOM retains original topology, UVs and sculpt layers.':'Choose the output that suits your next step. UV layout and editable sculpt layers are configured in export options.';p.append(intro);
 const buttons=document.createElement('div');buttons.className='workflow-export-options';const setup=panelButton('Export options · formats, layers & UVs',()=>openExportDialog(true));setup.className='accent wide';buttons.append(setup);p.append(buttons);
 const hint=document.createElement('p');hint.textContent=ownCharacter?.multires?'NOM · Full resolution. Reference sheet · Lightweight pose preview.':attachment?'NOM · Body and head assembly with editable layers.':'NOM · Native Nomad Sculpt. GLB · Posed mesh or rig. OBJ · Quad mesh. PNG · Reference sheet.';p.append(hint);
 const save=panelButton('Save PoseLab project',saveProject);save.className='wide';p.append(save);
}
function inlineExportLock(on){
 for(const id of ['open','workspace','fk','ik','freepose','fit','symmetry'])$(id).disabled=on||ownBusy||!!captureSession||!!poseBlendSession;syncHistory();
}
function closeInlineExport(){const d=$('exportDialog');if(!d.classList.contains('workflow-inline'))return;d.close();d.classList.remove('workflow-inline');document.body.append(d);inlineExportLock(false);}

function headValues(){return attachment?.settings.face||zeroFaceDetail()}
function setHeadSettings(value){
 if(!attachment)return false;
 const prior=attachment.settings;
 try{const next=validateHeadSettings(value);attachedFaceDelta(solver,next.face,1);attachment.settings=next;attachmentRevision++;update();refreshPanel();return true}
 catch(e){if(attachment.settings!==prior){attachment.settings=prior;attachmentRevision++;try{update();refreshPanel()}catch{}}say(e.message);return false}
}
function recordHeadSettings(before){
 if(!attachment||!before||JSON.stringify(before)===JSON.stringify(attachment.settings))return;
 history.push({kind:'head-settings',before,after:validateHeadSettings(attachment.settings)});trimHistory();redo=[];syncHistory();
}
function stepHeadSettings(p,after){setHeadSettings(after?p.after:p.before);renderPanel()}
function finishHeadEdit(cancel=false){
 if(!headEditStart)return;
 const before=headEditStart;headEditStart=null;
 if(cancel)setHeadSettings(before);else recordHeadSettings(before);
}
function headTransaction(fn){if(!attachment||ownBusy||captureSession||poseBlendSession||projectOpening)return;finishHeadEdit();const before=validateHeadSettings(attachment.settings),next=validateHeadSettings(before);fn(next);if(setHeadSettings(next))recordHeadSettings(before);refreshPanel()}
function headSlider(input,{apply,update:sync}){
 const usable=()=>!!attachment&&!ownBusy&&!captureSession&&!poseBlendSession&&!projectOpening;
 const begin=()=>{if(usable()&&!headEditStart)headEditStart=validateHeadSettings(attachment.settings)};
 input.addEventListener('pointerdown',begin);input.addEventListener('keydown',begin);
 input.oninput=()=>{begin();if(usable()){const a=apply();if(a)setHeadSettings(a)}sync()};
 input.onchange=()=>finishHeadEdit();input.onblur=()=>finishHeadEdit();input.addEventListener('pointerup',()=>finishHeadEdit());input.addEventListener('pointercancel',()=>{finishHeadEdit(true);sync()});
}
function mountAttachedFaceEditor(panel){
 if(!attachment||!faceUI)return;
 heading(panel,'Attached face refinement');
 const hint=document.createElement('p');hint.textContent='These are genuine mapped GNM Body expression controls on the fitted head, independent of its photo-matched expression. They do not replace the Head Studio identity or alter body shape. Set the photo expression to 0% for a neutral starting point. Extreme combinations may intersect.';panel.append(hint);
 const row=document.createElement('div');row.className='preset';row.append(panelButton('Frame head',frameHead),panelButton('Neutral photo base',()=>{headTransaction(s=>s.expression=0);renderPanel()}),panelButton('Reset face detail',()=>{headTransaction(s=>delete s.face);renderPanel()}));panel.append(row);
 faceUI.mount(panel,{toggle:true,onToggle:()=>{const next=!faceDragEnabled();if(next){stopPca();if(mode!=='orbit')setMode('orbit');faceDrag=true;faceRigSaved=rig.visible;rig.visible=false;press('bones',false);frameHead();say('Attached face drag · hover or touch a facial zone.')}else stopFaceDrag();renderPanel()},description:'Directly drag the fitted head facial regions, or open Facial zone sliders. Each edit affects only the independent Face Detail layer.'});refresh(()=>faceUI.sync());
 const a=attachment;a.expressionController??={};a.presets??=expressionPresets(a.zones,solver.numExpression);
 const gallery=mountExpressionGallery(panel,a.presets,{model:'body',controller:a.expressionController,getValues:headValues,apply:values=>headTransaction(s=>s.face=Array.from(values)),adjust:(input,{apply,update})=>headSlider(input,{apply:()=>{const v=apply();return v?{...attachment.settings,face:Array.from(v)}:null},update})});refresh(gallery.sync);
}
function detachHead({refresh=true}={}){
 if(refresh&&hairAttachment?.pack){say('Remove the fitted hairstyle first, then detach its source head.');return}
 finishHeadEdit();stopFaceDrag();faceUI?.release();history=history.filter(h=>h?.kind!=='head-settings');redo=redo.filter(h=>h?.kind!=='head-settings');syncHistory();
 if(attachedRender){scene.remove(attachedRender);attachedRender.geometry.dispose();attachedRender.material.dispose();attachedRender=null}
 if(attachedWire){scene.remove(attachedWire);attachedWire.geometry.dispose();attachedWire.material.dispose();attachedWire=null}
 if(mesh&&fullBodyIndex)mesh.geometry.setIndex(fullBodyIndex);
 if(wire&&fullWireIndex)wire.geometry.setIndex(fullWireIndex);
 fullBodyIndex=fullWireIndex=null;attachment=null;attachmentRevision++;dirty=true;
 if(refresh){update();renderPanel()}
}
function installHead(pack,settings){if(hairAttachment?.pack&&!hairSourceMatches(hairAttachment,pack))throw Error('Remove the fitted hairstyle before replacing its source head.');if(isStylised(state.identity))throw Error('Turn Stylised mode OFF before attaching a head.');if(ownCharacter?.multires)throw Error('Head attachment is not available in multires posing yet.');
 settings=validateHeadSettings(settings);attachedFaceDelta(solver,settings.face,1);const zones=attachedFaceZones(solver,pack);if(settings.custom!==!!ownCharacter||ownCharacter&&!ownCharacter.binding)throw Error('Attach to a bound custom body or canonical GNM body.');
 if(settings.indexed){
  if(!indexedOwnCompatible())throw Error('Indexed head replacement requires the exact original GNM artist topology and UVs.');
  detachHead({refresh:false});attachment={pack,settings,zones,split:null,binding:null,indexedWeightRevision:null};attachmentRevision++;update();goTab('attach');frame('front');say('Fitted head replaced the indexed artist head patch. Original shared UVs remain.');return;
 }

 const split=splitCanonical(topology),binding=mappedBinding(solver),geometry=new T.BufferGeometry();
 geometry.setIndex(new T.BufferAttribute(new Uint16Array(headTriangles(pack.quads)),1));
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(pack.neutral.length),3).setUsage(T.DynamicDrawUsage));
 detachHead({refresh:false});
 attachment={pack,settings,zones,binding,split};fullBodyIndex=mesh.geometry.index;fullWireIndex=wire.geometry.index;
 if(!settings.custom){mesh.geometry.setIndex(new T.BufferAttribute(bodySurfaceIndices(solver.visibleTriangles),1));wire.geometry.setIndex(new T.BufferAttribute(bodyWireIndices(split),1))}
 attachedRender=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xb6b0a7,roughness:.76,side:T.DoubleSide}));scene.add(attachedRender);
 const edges=new Uint16Array(pack.quads.length*2);for(let i=0;i<pack.quads.length;i+=4)for(let j=0;j<4;j++){edges[i*2+j*2]=pack.quads[i+j];edges[i*2+j*2+1]=pack.quads[i+(j+1)%4]}
 const wg=new T.BufferGeometry();wg.setAttribute('position',geometry.attributes.position);wg.setIndex(new T.BufferAttribute(edges,1));attachedWire=new T.LineSegments(wg,new T.LineBasicMaterial({color:0x30353a,transparent:true,opacity:.58}));scene.add(attachedWire);
 attachmentRevision++;update();goTab('attach');frame('front');say('Fitted head attached as separate mesh.');
}
async function loadAttachedHead(file){
 if(ownBusy||captureSession||poseBlendSession)return;
 try{releaseViewport();if(file.size>4*1024*1024)throw Error('Fitted head file exceeds 4 MiB.');
  const pack=await parseHeadPack(await file.text());installHead(pack,{...defaultHeadSettings(),custom:!!ownCharacter,...(indexedOwnCompatible()?{indexed:true}:{})});
 }catch(e){say(e.message)}
}
function headAttachmentUI(panel){
 if(isStylised(state.identity)){heading(panel,'Head attachment paused');const p=document.createElement('p');p.textContent='Turn Stylised mode OFF (normalize if needed) before attaching a fitted head.';panel.append(p);return}
 buildHeadAttachPanel(panel,{get:()=>attachment?.settings,studioURL:()=> $('headStudioLink').href,own:()=>ownCharacter,indexed:indexedOwnCompatible,load:loadAttachedHead,local:async()=>{try{if(ownBusy||captureSession||poseBlendSession||projectOpening)return;releaseViewport();const own=ownCharacter,pack=await readHeadHandoff();if(own!==ownCharacter)throw Error("Body changed during handoff; retry.");installHead(pack,{...defaultHeadSettings(),custom:!!ownCharacter,...(indexedOwnCompatible()?{indexed:true}:{})})}catch(e){say(e.message)}},
  bindSlider:(key,input,sync)=>headSlider(input,{apply:()=>{if(!attachment)return null;const s=validateHeadSettings(attachment.settings);if(key==='scale'||key==='expression')s[key]=+input.value;else s.offset['xyz'.indexOf(key)]=+input.value;return s},update:sync}),
  expression:value=>{headTransaction(s=>s.expression=value);renderPanel()},
  splitFit:value=>{headTransaction(s=>s.splitFit=value);renderPanel()},
  reset:()=>{headTransaction(s=>{s.scale=1;s.offset=[0,0,0]});renderPanel()},
  mountFace:mountAttachedFaceEditor,
  remove:()=>detachHead(),export:()=>openExportDialog()});
}
function updateAttachedHead(){
 if(!attachment||!attachedRender)return;const a=attachment,posed=posedAttachment(a.pack,solver,a.settings,a.binding);a.hairTargets=hairAttachment?{bind:posed.neutral,posed:posed.posedNeutral}:null;
 const g=attachedRender.geometry;g.attributes.position.array.set(posed.posedExpression);g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();if(attachedWire){attachedWire.geometry.boundingSphere?.copy(g.boundingSphere);attachedWire.visible=$('wire').getAttribute('aria-pressed')==='true'}
}
function buildAssemblyNOM(layer,unified=false,physique=false,components=false){
 if(!attachment)throw Error('No fitted head attached.');
 if(attachment.settings.indexed)return indexedArtistAssemblyNOM(ownCharacter,solver,state,topology,attachment.pack,attachment.settings,layer,physique,components);
 if(physique&&(!layer||ownCharacter))throw Error('PHYSIQUE with attached head requires canonical GNM and BODY POSE + EXPRESSION layers.');
 const a=attachment,s={...a.settings,expression:layer?1:a.settings.expression},headFit=layer&&!!s.splitFit&&!ownCharacter,split=splitCanonical(canonicalUV()),presentHead=posedAttachment(a.pack,solver,s,a.binding);
 const presentBody=ownCharacter?skinOwn(ownCharacter.rest,ownCharacter.binding,solver):unified?solver.vOut.slice():subsetBody(solver.vOut,split);
 let baseBody,baseHead,referenceHead,originalBody,originalHead;
 try{
  const rest=newState(solver);
  if(ownCharacter){if(!ownCharacter.binding)throw Error('Bind this headless mesh first.');deserialize(rest,ownCharacter.bindPose)}
  else{rest.identity.set(state.identity);copyLocalShape(rest.identity,state.identity);rest.expression.set(state.expression)}
  solver.evaluate(rest.identity,rest.expression,rest.rotations,rest.translation);
  baseHead=posedAttachment(a.pack,solver,s,a.binding).posedNeutral;if(headFit)referenceHead=originalHeadVertices(solver.vOut);baseBody=ownCharacter?ownCharacter.rest.slice():unified?solver.vOut.slice():subsetBody(solver.vOut,split);
  if(physique){const v=solver.evaluate(new Float32Array(state.identity.length),rest.expression,rest.rotations,rest.translation).slice();originalBody=unified?v:subsetBody(v,split);originalHead=originalHeadVertices(v)}
 }finally{solver.evaluate(state.identity,state.expression,state.rotations,state.translation)}
 if(unified){
  if(ownCharacter)throw Error("Single GNM mesh requires the canonical body.");
  const base=unifiedVertices(baseBody,baseHead),reference=headFit?unifiedVertices(baseBody,referenceHead):base,posed=unifiedVertices(presentBody,presentHead.posedNeutral),photo=unifiedVertices(presentBody,presentHead.posedPhoto),final=unifiedVertices(presentBody,presentHead.posedExpression);
  const original=physique?unifiedVertices(originalBody,originalHead):reference;
  const layers=layer?[{name:"BODY POSE",from:base,to:posed},{name:"EXPRESSION",from:posed,to:photo},...(s.face?.some(Boolean)?[{name:'FACE DETAIL',from:photo,to:final}]:[])]:[];
  if(headFit)layers.unshift({name:'HEAD FIT',from:reference,to:base});
  if(physique)layers.unshift({name:'PHYSIQUE',from:original,to:reference});
  return ownNOM({...canonicalMesh(canonicalUV()),positions:original},final,{sculptLayers:layers});
 }
 const body=ownCharacter?{...ownCharacter.mesh,name:ownCharacter.mesh.name+' · body',positions:baseBody}:{...split,positions:physique?originalBody:baseBody};
 const bodyLayers=layer?[{name:'BODY POSE',from:baseBody,to:presentBody}]:[],headLayers=layer?[{name:'BODY POSE',from:baseHead,to:presentHead.posedNeutral},{name:'EXPRESSION',from:presentHead.posedNeutral,to:presentHead.posedPhoto},...(s.face?.some(Boolean)?[{name:'FACE DETAIL',from:presentHead.posedPhoto,to:presentHead.posedExpression}]:[])]:[];
 if(headFit)headLayers.unshift({name:'HEAD FIT',from:referenceHead,to:baseHead});
 if(physique){bodyLayers.unshift({name:'PHYSIQUE',from:originalBody,to:baseBody});headLayers.unshift({name:'PHYSIQUE',from:originalHead,to:headFit?referenceHead:baseHead})}
 return assemblyNOM([{mesh:body,vertices:presentBody,layers:bodyLayers},{mesh:{...presentHead.mesh,positions:physique?originalHead:headFit?referenceHead:baseHead},vertices:presentHead.posedExpression,layers:headLayers}]);
}
// HairLab uses the actual source scalp correspondence and the live evaluated
// head. No second body rig, no global vertex-index or texture guesses.
function hairTargets(value=hairAttachment){
 if(ownCharacter)throw Error('Hair attachment currently supports the canonical GNM body only.');
 if(attachment){if(!hairSourceMatches(value,attachment.pack))throw Error('Attach the matching fitted head first.');return attachment.hairTargets||(()=>{const p=posedAttachment(attachment.pack,solver,attachment.settings,attachment.binding);return {bind:p.neutral,posed:p.posedNeutral}})()}
 if(value?.pack)throw Error('Attach the hairstyle’s source fitted head first.');
 return {bind:headVertices(solver.vBind),posed:headVertices(solver.vOut)}
}
function disposeHairRender(){
 if(hairRender){scene.remove(hairRender);hairRender.geometry.dispose();for(const mat of Array.isArray(hairRender.material)?hairRender.material:[hairRender.material])mat.dispose();hairRender=null}
 if(hairWire){scene.remove(hairWire);hairWire.geometry.dispose();hairWire.material.dispose();hairWire=null}
 if(hairMapTexture){hairMapTexture.dispose();hairMapTexture=null}
}
function setHair(value){
 if(value&&(ownCharacter||!hairSourceMatches(value,attachment?.pack)))throw Error('Attach the matching GNM head before using this hairstyle.');
 let initial=null;if(value){const t=hairTargets(value);initial=applyHairGeometry(value,t.bind,t.posed)}
 disposeHairRender();hairAttachment=value;hairRevision++;hairError='';
 if(value){
  const m=value.mesh,g=new T.BufferGeometry(),positions=initial;g.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));g.setAttribute('uv',new T.BufferAttribute(m.uvs,2));g.setIndex(new T.BufferAttribute(hairTriangles(m),1));
  hairMapTexture=hairTexture(value.pixels);hairMapTexture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const materials=hairLocalMaterials(value,hairMapTexture);if(Array.isArray(materials))setHairMaterialGroups(g,m);hairRender=new T.Mesh(g,materials);scene.add(hairRender);
  const w=new T.BufferGeometry();w.setAttribute('position',g.attributes.position);w.setIndex(new T.BufferAttribute(hairEdges(m),1));hairWire=new T.LineSegments(w,new T.LineBasicMaterial({color:0x3a2a20,transparent:true,opacity:.58}));scene.add(hairWire);
 }
 update();renderPanel();
}
function updateHairRender(){
 if(!hairRender||!hairAttachment)return;
 try{
  const t=hairTargets(),g=hairRender.geometry;applyHairGeometry(hairAttachment,t.bind,t.posed,g.attributes.position.array);g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  hairRender.visible=true;hairWire.geometry.computeBoundingSphere();hairWire.visible=$('wire').getAttribute('aria-pressed')==='true';
  hairError='';
 }catch(e){hairError=e.message;hairRender.visible=false;hairWire.visible=false}
 dirty=true
}
function hairHistoryBytes(h){if(!h)return 0;const textures=new Set([h.png,h.opacityPNG]);for(const l of h.nativeLayers){textures.add(l.png);textures.add(l.opacityPNG)}return h.raw.length+[...textures].reduce((n,x)=>n+x.length,0)}
function recordHair(before,after){history.push({kind:'hair',before,after,bytes:hairHistoryBytes(before)+hairHistoryBytes(after)});redo=[];trimHistory();syncHistory()}
function stepHair(p,after){try{setHair(after?p.after:p.before)}catch(e){say(e.message)}}
function clearHairHistory(){history=history.filter(h=>h?.kind!=='hair');redo=redo.filter(h=>h?.kind!=='hair');syncHistory()}
function removeHair({record=true}={}){const before=hairAttachment;if(!before)return;setHair(null);if(record)recordHair(before,null);else clearHairHistory()}
function clearHairForProject(){if(hairAttachment){disposeHairRender();hairAttachment=null;hairError='';hairRevision++;clearHairHistory()}}
async function loadHair(raw){
 if(ownCharacter){say('Return to the canonical GNM body before attaching hair.');return}
 if(ownBusy||captureSession||poseBlendSession||projectOpening)return;
 releaseViewport();ownBusyControls(true);
 let h;
 try{const text=await raw();h=await parseHairProject(text,solver.templateVertices,topology)}catch(e){say(e.message);return}
 finally{ownBusyControls(false)}
 try{
  const before=hairAttachment,needsHead=!hairSourceMatches(h,attachment?.pack);
  if(needsHead){
   if(!useSourceHead)throw Error('This hairstyle needs its matching fitted head. Enable Use source fitted head, then load again.');
   if(isStylised(state.identity))throw Error('Normalize Stylised mode before attaching the source fitted head.');
   if(!h.pack)throw Error('The source fitted head is unavailable.');
   // Explicit checkbox authorizes replacing the head with the source. Preflight
   // head settings & zones through the normal installer, preserve the body pose.
   const settings=defaultHeadSettings(),trial=posedAttachment(h.pack,solver,settings,mappedBinding(solver));applyHairGeometry(h,trial.neutral,trial.posedNeutral);clearHairForProject();installHead(h.pack,settings);
  }
  setHair(h);recordHair(needsHead?null:before,h);goTab('hair','shape');frameHead();say(needsHead?'Source fitted head and hairstyle attached · pose retained.':'Hairstyle attached · follows the head in pose.');
 }catch(e){say(e.message)}
}
function hairPanel(p){
 heading(p,'HairLab · hairstyle attachment');
 const msg=document.createElement('p');msg.textContent=ownCharacter?'Hair attachment requires the standard GNM body. Return to GNM before attaching.':'Use a hairstyle made on the neutral GNM head, or the exact fitted Head Studio identity. Hair remains editable textured quad geometry, with layer tint, opacity cutoff and custom UVs. No arbitrary Own or multires head binding.';p.append(msg);
 const link=document.createElement('a');link.href=$('hairLabLink').href;link.target='_blank';link.rel='noopener';link.className='workspace-link';link.textContent='Open HairLab ↗';p.append(link);
 const latest=panelButton('Use latest hairstyle',()=>loadHair(readHairHandoff));latest.className='wide accent';latest.disabled=!!ownCharacter||ownBusy;p.append(latest);
 const label=document.createElement('label');label.className='file-label';label.textContent='Or open HairLab project (.posehair)';const input=document.createElement('input');input.type='file';input.className='native-file';input.setAttribute('aria-label','Open HairLab project');input.disabled=!!ownCharacter||ownBusy;input.onchange=()=>{const f=input.files[0];input.value='';if(!f)return;loadHair(async()=>{if(f.size>HAIR_PROJECT_MAX)throw Error('Hair project exceeds 12 MiB.');return f.text()})};label.append(input);p.append(label);
 const source=document.createElement('label');source.className='row';const text=document.createElement('span');text.textContent='Use source fitted head if needed';const check=document.createElement('input');check.type='checkbox';check.checked=useSourceHead;check.onchange=()=>useSourceHead=check.checked;source.append(text,check);p.append(source);
 const note=document.createElement('p');note.textContent='When enabled, a mismatched fitted hairstyle replaces the current head with its saved source identity, without changing the body pose.';p.append(note);
 if(hairAttachment){
  const state=document.createElement('p');state.textContent=hairError?'Hairstyle hidden: '+hairError:hairAttachment.anchors.length+' hair cards · '+hairAttachment.mesh.faceGroups.length+' quads · RGBA + opacity atlas · '+(hairAttachment.nativeLayers.length>1?'independent card materials · ':'')+(hairAttachment.pack?'fitted-head source':'canonical GNM source');p.append(state);
  const row=document.createElement('div');row.className='preset';row.append(panelButton('Frame head',frameHead),panelButton('Remove hair',()=>removeHair()));p.append(row);
  const native=panelButton('Export character + textured hair NOM',()=>goTab('export'));native.className='wide accent';p.append(native);
  const hairOnly=panelButton('Export posed hair only · NOM',()=>exportHairOnly('nom'));hairOnly.className='wide';p.append(hairOnly);
  const glb=panelButton('Export posed hair only · GLB',()=>exportHairOnly('glb'));glb.className='wide';p.append(glb);
 }
}
function hairExportGeometry(){
 const h=hairAttachment,t=hairTargets();return {h,posed:applyHairGeometry(h,t.bind,t.posed),base:applyHairGeometry(h,t.bind,t.bind)};
}
function exportHairOnly(type){
 try{const {h,posed}=hairExportGeometry();if(type==='nom')downloadNomad(attachedHairNOM(h,posed),outputName('PoseLab-posed-hair.nom','-HAIR.nom'));else download(attachedHairGLB(h,posed).bytes,outputName('PoseLab-posed-hair.glb','-HAIR.glb'),'model/gltf-binary');say('Posed textured hair export requested.')}catch(e){say(e.message)}
}
function hairProjectText(body){
 const assembled=assemblyProjectText(body);if(!hairAttachment)return assembled;
 const result=JSON.stringify({format:'PoseLab hair assembly',version:1,body:assembled,hair:hairAttachment.raw});if(result.length>128*1024*1024)throw Error('Hair assembly exceeds 128 MiB.');return result
}
function assemblyProjectText(body){
 if(!attachment)return body;
 const text=JSON.stringify({format:'PoseLab assembly',version:1,body,head:attachment.pack.raw,placement:attachment.settings});if(text.length>128*1024*1024)throw Error('Assembly project exceeds 128 MiB. Save a simpler body and separate head pack.');return text;
}
function updateGuide(){
 if(!mesh)return;const active=!!ownCharacter;
 mesh.visible=!active||ownCharacter.guide;mesh.material.transparent=active;mesh.material.opacity=active?.25:1;mesh.material.depthWrite=!active;mesh.material.depthTest=!active;mesh.material.vertexColors=!active&&detailColored;mesh.material.color.set(active?0xe7ac6b:detailColored?0xffffff:0xb6b0a7);mesh.renderOrder=active?2:0;mesh.material.needsUpdate=true;
 wire.visible=!active&&$('wire').getAttribute('aria-pressed')==='true';if(attachedWire)attachedWire.visible=$('wire').getAttribute('aria-pressed')==='true';if(hairWire)hairWire.visible=!!hairRender?.visible&&$('wire').getAttribute('aria-pressed')==='true';if(active&&$('wire').getAttribute('aria-pressed')==='true')ensureOwnWire();if(ownWire)ownWire.visible=active&&$('wire').getAttribute('aria-pressed')==='true';
 $('anatomyView').disabled=active;dirty=true;
}
function removeOwnRender(){
 if(ownRender){scene.remove(ownRender);ownRender.geometry.dispose();ownRender.material.dispose();ownRender=null}
 if(ownWire){scene.remove(ownWire);ownWire.geometry.dispose();ownWire.material.dispose();ownWire=null}
}
function ensureOwnWire(){
 if(ownWire||!ownRender||!ownCharacter)return;const wg=new T.BufferGeometry();wg.setAttribute('position',ownRender.geometry.attributes.position);wg.setIndex(new T.BufferAttribute(wireIndices(ownCharacter.mesh),1));wg.computeBoundingSphere();ownWire=new T.LineSegments(wg,new T.LineBasicMaterial({color:0x242a31,opacity:.6,transparent:true}));scene.add(ownWire);
}
function createOwnRender(){
 removeOwnRender();if(!ownCharacter){updateGuide();return}
 const own=ownCharacter,g=new T.BufferGeometry();if(rig){rig.visible=!own.binding;press('bones',rig.visible)}own.output=own.rest.slice();g.setAttribute('position',new T.BufferAttribute(own.output,3).setUsage(T.DynamicDrawUsage));g.setIndex(new T.BufferAttribute(own.mesh.triangleIndices,1));g.computeVertexNormals();g.computeBoundingSphere();
 ownRender=new T.Mesh(g,new T.MeshStandardMaterial({color:0xbac3cc,roughness:.78,side:T.DoubleSide}));scene.add(ownRender);own.lastRest=null;own.lastBinding=null;own.lastRigR=null;own.lastSkinT=null;own.weightLast=-2;updateGuide();
}
function updateOwnRender(){
 refreshWorkflowCharacter();const own=ownCharacter;if(!own||!ownRender){$('modelInfo').textContent='37,105 vertices · 37,000 quads';return}
 $('modelInfo').textContent=(own.multires?'Level '+own.multires.level+' preview · ':'')+(own.mesh.positions.length/3).toLocaleString()+' vertices · '+(own.mesh.faceOffsets.length-1).toLocaleString()+' faces';
 const indexed=attachment?.settings.indexed&&own.binding,indexedRevision=indexed?attachmentRevision:-1;
 const changed=own.lastIndexedRevision!==indexedRevision||own.lastRest!==own.rest||own.lastBinding!==own.binding||(own.binding&&(!own.lastRigR||!solver.rigR.every((v,i)=>v===own.lastRigR[i])||!solver.skinT.every((v,i)=>v===own.lastSkinT[i])));
 if(changed){
  if(own.binding){skinOwn(own.rest,own.binding,solver,own.output);own.lastRigR=solver.rigR.slice();own.lastSkinT=solver.skinT.slice();}else own.output.set(own.rest);
  if(indexed){
   const a=attachment;if(!a.binding||a.indexedWeightRevision!==(own.weightRevision||0)||a.indexedOwner!==own.binding){a.binding=mappedIndexedHeadBinding(own);a.indexedOwner=own.binding;a.indexedWeightRevision=own.weightRevision||0;}
   const head=posedIndexedAttachment(a.pack,solver,a.settings,own,a.binding);replaceIndexedHead(own.output,head.posedExpression);
  }
  own.lastIndexedRevision=indexedRevision;own.lastRest=own.rest;own.lastBinding=own.binding;
  ownRender.geometry.attributes.position.needsUpdate=true;ownRender.geometry.computeVertexNormals();ownRender.geometry.computeBoundingSphere();if(ownWire){ownWire.geometry.attributes.position.needsUpdate=true;ownWire.geometry.boundingSphere?.copy(ownRender.geometry.boundingSphere)}
 }
 if(own.weightView&&own.binding){
  if(own.weightLast!==selected){
   if(!ownRender.geometry.attributes.color)ownRender.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(own.output.length),3).setUsage(T.DynamicDrawUsage));
   const a=ownRender.geometry.attributes.color,c=new T.Color(),cold=new T.Color(0x275d91),hot=new T.Color(0xffb54f),mirrorColor=new T.Color(0xe6a5ed),b=own.binding,partner=weightMirrorActive()?weightPartner():-1;
   for(let i=0;i<own.mesh.positions.length/3;i++){let w=0,mw=0;for(let k=0;k<OWN_K;k++){const bone=solver.rigCtrlIdx[b.joints[i*OWN_K+k]],v=b.weights[i*OWN_K+k];if(bone===selected)w+=v;else if(bone===partner)mw+=v}c.copy(cold).lerp(hot,Math.min(1,w)).lerp(mirrorColor,Math.min(1,mw));a.setXYZ(i,c.r,c.g,c.b)}a.needsUpdate=true;own.weightLast=selected;
  }
  if(!ownRender.material.vertexColors){ownRender.material.vertexColors=true;ownRender.material.color.set(0xffffff);ownRender.material.needsUpdate=true}
 }else if(ownRender.material.vertexColors){ownRender.material.vertexColors=false;ownRender.material.color.set(0xbac3cc);ownRender.material.needsUpdate=true}
}
function ownBusyControls(on){
 if(on)releaseViewport();ownBusy=on;for(const id of ['save','open','export','fk','ik','freepose','fit','symmetry'])$(id).disabled=on;document.querySelectorAll('[data-tab]').forEach(b=>b.disabled=on&&b.dataset.tab!=='own');syncHistory();syncGizmo();ownUI?.refresh();refreshWorkflow();
}
function cancelOwnWork(){
 if(artistBlendSession){finishArtistBlend(false);return}
 if(!ownBusy)return;multiCancel?.();multiCancel=null;ownRevision++;if(ownWorker){ownWorker.terminate();ownWorker=null}ownBusyControls(false);ownStatus('Cancelled. Existing character remains unchanged.');
}
function resetOwnHistory(){exitWeightPaint();if(ownCharacter){ownCharacter.weightMirrorEnabled=false;ownCharacter.weightMirrorMap=null;ownCharacter.weightMirrorRest=null}history=[];redo=[];clearPins();syncHistory()}
function adoptMesh(source){
 if(hairAttachment)throw Error('Remove the hairstyle before importing an Own character.');
 ownCharacter?.multires?.worker.terminate();
 if(attachment)detachHead({refresh:false});
 const returnState=ownCharacter?.returnState||snapshot();
 // New own character starts from an upright neutral driver with the existing
 // identity, while original GNM session stays available on return.
 configureFit(solver,null);fitSymmetry=true;state.rotations.fill(0);state.translation.fill(0);state.expression.fill(0);solver.evaluate(state.identity,state.expression,state.rotations,state.translation);
 const alignment=makeAlignment(source.positions,solver.vOut),rest=transformVertices(source.positions,alignmentMatrix(alignment));
 ownCharacter={mesh:source,alignment,rest,fitOffsets:null,binding:null,bindPose:null,returnState,guide:true,weightView:false,pending:null,lastReport:null};resetOwnHistory();createOwnRender();goTab('own');update();frame('front');ownStatus('Mesh imported. Compare the amber GNM guide, fit the rig and Auto bind.');
}
async function loadOwn(source){
 if(ownBusy)return;if(hairAttachment){ownStatus('Remove hair in HairLab / attach before switching to Own.');return}if(isStylised(state.identity)){ownStatus('Turn Stylised mode OFF (normalize if needed) before importing an Own character.');return}if(attachment&&!confirm('Importing a new body will remove the current head attachment. Save the assembled project first if needed. Continue?'))return;if(ownCharacter&&!confirm('Replace the current own character? Save its project first if needed.'))return;
 const token=++ownRevision;ownBusyControls(true);ownUI.status('Reading original geometry…');
 try{let mesh=await source();if(token!==ownRevision)return;
  let recovered=false;
  if(mesh.artistIndexTag)try{mesh=restoreTaggedIndexedOrder(mesh,topology).mesh;recovered=true}catch(e){markArtistIndexIssue(mesh,e.message)}
  adoptMesh(mesh);
  if(recovered)ownStatus('GNM INDEX tag verified. Original topology and UVs restored automatically; sculpt shape unchanged. Blend or fit the artist rig.');
 }catch(e){if(token===ownRevision)ownStatus('Import failed: '+e.message)}
 finally{if(token===ownRevision)ownBusyControls(false)}
}
async function loadMultires(file,reference=null,saved=null){
 if(ownBusy||!file)return false;if(hairAttachment&&!saved){ownStatus('Remove hair before switching to a high-resolution Own sculpt.');return false} // Verified multires starts a separate neutral driver; the original Stylised GNM is retained in returnState.
 if(ownCharacter?.multires?.level===3&&file.size>32*1024*1024){const message='Save your current Level 3 project, then Return to GNM before opening another large sculpt.';ownStatus(message);return false}
 if(file.size>MULTI_MAX||reference?.size>128*1024*1024){ownStatus('Native sculpt exceeds 512 MiB (reference limit 128 MiB).');return false}
 if(!saved&&(attachment||ownCharacter)&&!confirm('Replace the current character? Save its project first if needed.'))return false;
 const token=++ownRevision;ownBusyControls(true);ownStatus('Opening high-resolution sculpt locally…');
 return new Promise(resolve=>{
  let w;const close=(message)=>{if(token!==ownRevision)return;w?.terminate();ownWorker=null;multiCancel=null;ownBusyControls(false);ownStatus(message);resolve(false)};
  multiCancel=()=>resolve(false);
  try{
   w=ownWorker=new Worker(new URL('./multires-worker.js?v=P60.0',import.meta.url),{type:'module'});
   w.onerror=e=>close('High-resolution import failed: '+e.message);
   w.onmessage=({data:d})=>{
    if(token!==ownRevision)return;
    if(d.progress){ownStatus(d.progress);return}
    if(d.error){close(d.error);return}
    if(!d.ready)return;
    const prior=solver.fitOffsets,previous=serialize(state);
    try{
     const neutral=newState(solver),pose=newState(solver);
     if(saved){deserialize(pose,saved.driver);if(isStylised(pose.identity)||pose.identity.some(v=>v!==0))throw Error('Invalid saved multires driver shape.')}
     configureFit(solver,null);solver.evaluate(neutral.identity,neutral.expression,neutral.rotations,neutral.translation);
     const preview=d.ready.preview,rest=preview.positions.slice(),height=bounds(rest).size[1];
     if(height<.5||height>4)throw Error('Sculpt must use original upright GNM metre scale.');
     let fit=null;
     try{fit=estimateIndexedFit(solver,neutral,rest).offsets}catch(e){const err=Math.sqrt(rest.reduce((a,v,i)=>a+(v-solver.vOut[i])**2,0)/(rest.length/3));if(err>height*.04)throw Error('Sculpt differs too far from the original neutral GNM rig. Inspect the source before binding.')}
     configureFit(solver,fit);solver.evaluate(neutral.identity,neutral.expression,neutral.rotations,neutral.translation);if(!validFit(solver))throw Error('Recovered fitting nodes invalid.');
     const binding=indexedBinding(solver,rest),bindPose=serialize(neutral),alignment={matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],height,scale:1,settings:{up:'y',yaw:0,relativeScale:1,offset:[0,0,0]}};
     if(attachment)detachHead({refresh:false});const returnState=ownCharacter?.returnState||previous;ownCharacter?.multires?.worker.terminate();
     clearHairForProject();const multi={...d.ready,preview:undefined,file,reference,worker:w};ownCharacter={mesh:preview,alignment,rest,binding,bindPose,fitOffsets:fit,returnState,guide:false,weightView:false,pending:null,lastReport:binding.report,multires:multi};
     for(const k of Object.keys(state))state[k].set(pose[k]);setStylised(state.identity,false);ownWorker=null;multiCancel=null;w.onerror=e=>{if(ownCharacter?.multires===multi){ownStatus('High-resolution worker error: '+e.message);if($('exportDialog').open){preparedNOM=null;preparedInfo=null;refreshPreparedSummary();nomStatus('High-resolution worker interrupted. Reopen your saved project.');for(const id of ['nom','share','alternateShare'])$(id).disabled=true}}};
     w.onmessage=({data:r})=>{if(ownCharacter?.multires!==multi||r.exportId!==multiExportRevision||!$('exportDialog').open)return;
      if(r.error){deviceProfile.end(multiProfile,false);multiProfile=null;nomStatus(r.error);return}if(r.bytes)try{preparedNOM=r.bytes;preparedInfo=preparedNOMSummary(preparedNOM);refreshPreparedSummary();for(const id of ['nom','share','alternateShare'])$(id).disabled=false;nomStatus('Full resolution ready. Save to Files, then open in Nomad.');deviceProfile.end(multiProfile);multiProfile=null}catch(e){deviceProfile.end(multiProfile,false);multiProfile=null;preparedNOM=null;preparedInfo=null;nomStatus(e.message)}};
     resetOwnHistory();createOwnRender();ownBusyControls(false);goTab('own');setMode('orbit');update();frame('front');photoUI.clear();if(saved)setProjectName(saved.projectName);ownStatus('Verified Level '+multi.level+' · '+(multi.provenance||'index correspondence')+' · full-resolution GNM rig ready. Pose the lightweight preview, then export your detailed sculpt.');resolve(true);
    }catch(e){configureFit(solver,prior);deserialize(state,previous);update();close(e.message)}
   };
   w.postMessage({action:'open',file,reference,top:{quads:topology.quads,uvs:topology.uvs,uvFaces:topology.uvFaces},skinJ:solver.sparseJ,skinW:solver.sparseW});
  }catch(e){close(e.message)}
 })
}
function alignOwn(settings){
 if(!ownCharacter||ownCharacter.binding||ownBusy)return;
 try{const own=ownCharacter,old=solver.fitOffsets;try{configureFit(solver,null);solver.evaluate(state.identity,state.expression,state.rotations,state.translation);own.alignment=makeAlignment(own.mesh.positions,solver.vOut,settings)}finally{configureFit(solver,old)};own.rest=transformVertices(own.mesh.positions,alignmentMatrix(own.alignment));own.pending=null;own.lastReport=null;update();ownUI.refresh();ownUI.status('Alignment updated. Inspect front and side.')}catch(e){update();ownStatus(e.message)}
}
function setGuidePose(key){if(!ownCharacter||ownCharacter.binding||ownBusy)return;transaction(()=>{applyPreset(solver,state.rotations,key);state.translation.fill(0)},{resetPins:true});ownUI.status('Guide pose changed; refine alignment before binding.')}
function estimateWrists(){
 if(!ownCharacter||ownCharacter.binding||ownBusy)return;let report;
 transaction(()=>{report=fitDriverWrists(solver,state,ownCharacter.rest)},{resetPins:true});
 ownUI.status(report.map(x=>x.side+': '+(x.matched?'estimated wrist ('+(x.residual*100).toFixed(1)+' cm IK residual)':'not detected')).join(' · ')+'. Inspect and refine with IK.');
}
async function autoFitPosedOwn(proportions=false){
 if(!canFit()||!ownRender)return;
 if(proportions&&(ownCharacter.mesh.positions.length/3>PROPORTION_VERTEX_LIMIT||ownCharacter.mesh.triangleIndices.length/3>PROPORTION_TRIANGLE_LIMIT)){ownStatus('Limb-length fitting is limited to 150,000 vertices / 300,000 triangles. Use ordinary Auto fit then edit fitting nodes.');return}
 const own=ownCharacter,token=++ownRevision,before=snapshot();
 ownBusyControls(true);ownUI.status('Preparing local posed-mesh detection…');
 try{
  const views=await detectMeshViews(renderer,ownRender.geometry,{current:()=>token===ownRevision,progress:(i,n)=>ownUI.status('Auto fit: checking view '+i+' of '+n+' locally…')});
  if(!views||token!==ownRevision)return;
  ownUI.status('Comparing 3D guide against your actual mesh…');
  await new Promise(r=>setTimeout(r,30));if(token!==ownRevision)return;
  const result=proportions?fitRenderedProportions(solver,state,views,own.rest,own.mesh.triangleIndices):fitRenderedPose(solver,state,views,own.rest);
  if(proportions)installFit(result.offsets);
  for(const k of Object.keys(state))state[k].set(result.state[k]);
  clearPins();own.pending=null;own.lastReport=null;own.guide=true;updateGuide();record(before);update();
  // Only a preview of the estimated guide, never auto-bind the imported mesh.
  if(proportions)ownStatus('Auto fit lengths: '+result.segments.length+' observed limb segments · near-guide '+Math.round(result.initial.coverage*100)+'% → '+Math.round(result.quality.coverage*100)+'% · two-way mean '+(result.baseline.mean*100).toFixed(1)+' → '+(result.quality.mean*100).toFixed(1)+' cm vs pose-only. Review nodes before binding.');
  else ownStatus('Auto fit: '+result.core+'/12 body joints · sampled near-guide '+Math.round(result.initial.coverage*100)+'% → '+Math.round(result.quality.coverage*100)+'%. Inspect front/side and edit fitting nodes before binding.');
 }catch(e){if(token===ownRevision){update();ownStatus('Auto fit: '+e.message)}}
 finally{if(token===ownRevision){ownBusyControls(false);renderPanel()}}
}
function acceptBinding(){
 const own=ownCharacter,p=own?.pending;if(!p||ownBusy)return;
 if(p.pose!==snapshot()||JSON.stringify(own.alignment.matrix)!==p.alignment){own.pending=null;ownStatus('Guide changed. Run Auto bind again.');ownUI.refresh();return}
 if(mode==='fit')setMode('orbit');own.binding=p.binding;own.bindPose=serialize(state);own.pending=null;own.guide=false;own.weightView=false;own.weightLast=-2;resetOwnHistory();updateGuide();update();ownUI.refresh();ownStatus('Rig ready! Use Pose, Photo or Capture to move your own mesh. Save the project to keep this binding.');
}
function exampleIndexedArtist(){loadOwn(async()=>parseOwnNOM(indexedArtistSampleNOM(solver,state,topology),'Indexed-Artist-Sample.nom'))}
function indexedOwnCompatible(){return !!ownCharacter&&!ownCharacter.multires&&indexedCompatibility(ownCharacter.mesh,topology)}
function ownOrderCandidate(){return !!ownCharacter&&!ownCharacter.mesh.artistIndexIssue&&(artistIndexCandidate(ownCharacter.mesh,topology)||indexedOrderCandidate(ownCharacter.mesh,topology))}
function restoreOwnIndexedOrder(){
 const own=ownCharacter;if(!own||own.binding||ownBusy||!ownOrderCandidate()||indexedOwnCompatible())return;
 const token=++ownRevision;ownBusyControls(true);ownStatus('Checking original GNM atlas and oriented topology…');
 try{ownWorker=new Worker(new URL('./indexed-order-worker.js?v=P60.0',import.meta.url),{type:'module'});const w=ownWorker;
  const fail=message=>{if(token!==ownRevision)return;w.terminate();ownWorker=null;ownBusyControls(false);ownStatus(message)};
  w.onerror=e=>fail('Index restore failed: '+e.message);
  w.onmessage=e=>{if(token!==ownRevision||own!==ownCharacter)return;if(e.data.progress){ownStatus(e.data.progress);return}if(e.data.error){fail(e.data.error);return}
   const {mesh,report}=e.data.result||{};if(!mesh||!indexedCompatibility(mesh,topology)){fail('Restored mesh could not prove original topology. No changes made.');return}
   w.terminate();ownWorker=null;own.mesh=mesh;own.rest=transformVertices(mesh.positions,alignmentMatrix(own.alignment));own.pending=null;own.lastReport=null;resetOwnHistory();createOwnRender();update();ownBusyControls(false);renderPanel();
   ownStatus('Original GNM indexing restored: '+report.verticesMoved.toLocaleString()+' vertices, '+report.facesMoved.toLocaleString()+' faces and '+(report.uvsRestored?'original UVs restored':report.uvsMoved.toLocaleString()+' UVs reordered')+'. Geometry unchanged. Inspect the guide, then Fit indexed skeleton.');
  };w.postMessage({mesh:own.mesh,top:{quads:topology.quads,uvs:topology.uvs,uvFaces:topology.uvFaces}});
 }catch(e){ownWorker?.terminate();ownWorker=null;ownBusyControls(false);ownStatus(e.message)}
}
function stepArtistShape(p,after){
 if(!ownCharacter||ownCharacter.binding)return;const side=after?p.after:p.before;
 ownCharacter.mesh.positions=side.positions.slice();ownCharacter.artistMix=side.mix||null;ownCharacter.rest=transformVertices(ownCharacter.mesh.positions,alignmentMatrix(ownCharacter.alignment));ownCharacter.pending=null;ownCharacter.lastReport=null;restore(side.state);
}
function exportArtistMix(){
 const b=artistBlendSession;if(!b||b.loading)return;
 try{const bytes=artistMixNOM(b.own.mesh,b,topology);download(bytes,'PoseLab-Artist-Mix.nom','application/octet-stream');ownStatus('Artist mix NOM exported. Each layer at 100% contributes its chosen weight; zero removes that contribution. Your preview is unchanged.')}
 catch(e){ownStatus(e.message)}
}
function exportArtistRoundtrip(){
 const b=artistBlendSession;if(!b||b.loading)return;
 try{if(!indexedCompatibility(b.own.mesh,topology))throw Error('Original GNM indexing is required.');
  download(ownNOM({...b.own.mesh,name:'PoseLab recoverable artist sculpt',positions:b.preview},b.preview,{artistRoundtrip:true}),'PoseLab-Artist-Sculpt-Source.nom','application/octet-stream');
  ownStatus('Recoverable sculpt source saved. In Nomad leave the INDEX layer hidden at 0%; sculpt on a NEW layer. The index tag restores original UVs automatically on return.');
 }catch(e){ownStatus(e.message)}
}
async function savePaletteFile(){
 const b=artistBlendSession;if(!b||b.loading)return;b.loading=true;ownUI.refresh();ownStatus('Packing artist palette locally…');
 try{const blob=await saveArtistPalette(b.own,state,b,topology);if(b!==artistBlendSession)return;download(blob,'PoseLab-Artist-Palette.posemorphs','application/octet-stream');ownStatus('Palette saved with original sculpt, sources and slider weights.')}
 catch(e){if(b===artistBlendSession)ownStatus(e.message)}
 finally{if(b===artistBlendSession){b.loading=false;ownUI.refresh()}}
}
async function loadPaletteFile(file){
 if(ownBusy||captureSession||poseBlendSession||projectOpening)return;
 if((ownCharacter||attachment)&&!confirm('Open this artist palette in place of the current character? Save the current project first if needed.'))return;
 const token=++ownRevision;ownBusyControls(true);ownStatus('Checking local artist palette and original topology…');
 try{const p=await openArtistPalette(file,solver,topology);if(token!==ownRevision)return;ownBusyControls(false);installLoadedOwn(p.loaded);beginArtistBlend();
  const b=artistBlendSession;if(!b)throw Error('Artist palette preview could not start.');
  b.base=p.base;b.label=p.label;b.third=p.third;b.thirdLabel=p.thirdLabel;b.strength=p.strength;b.thirdStrength=p.thirdStrength;previewArtistMix(b);ownStatus('Artist palette reopened with original source and all slider weights. Review before using the blended sculpt.');
 }catch(e){if(token===ownRevision){ownBusyControls(false);update();ownStatus('Could not open palette: '+e.message)}}
 finally{if(token===ownRevision&&!artistBlendSession)ownBusyControls(false)}
}
function beginArtistBlend(){
 const own=ownCharacter;if(!own||own.binding||ownBusy||!indexedOwnCompatible())return;releaseViewport();
 try{const neutral=artistNeutralSource(own,solver,state);artistBlendSession={own,before:{positions:own.mesh.positions.slice(),state:snapshot(),mix:own.artistMix||null},oldRest:own.rest,guide:own.guide,rigVisible:rig.visible,mode,base:neutral,neutral,label:'original neutral GNM',strength:1,third:null,thirdLabel:'',thirdStrength:0,loading:false,preview:own.mesh.positions.slice()};
  own.guide=false;rig.visible=false;mode='orbit';for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);updateGuide();ownBusyControls(true);ownStatus('Blend preview · drag the strength slider; orbit to inspect.');
 }catch(e){ownStatus(e.message)}
}
function previewArtistMix(b){b.preview=mixArtistPositions(b.base,b.before.positions,b.third,b.strength,b.thirdStrength);b.own.rest=transformVertices(b.preview,alignmentMatrix(b.own.alignment));updateOwnRender();dirty=true;ownUI.refresh()}
function setArtistStrength(t){const b=artistBlendSession;if(!b||b.loading)return;try{b.strength=t;b.thirdStrength=Math.min(b.thirdStrength,1-t);previewArtistMix(b)}catch(e){ownStatus(e.message)}}
function setThirdStrength(t){const b=artistBlendSession;if(!b||b.loading||!b.third)return;try{b.thirdStrength=t;b.strength=Math.min(b.strength,1-t);previewArtistMix(b)}catch(e){ownStatus(e.message)}}
async function loadArtistTarget(file,third=false){
 const b=artistBlendSession;if(!b||b.loading)return;b.loading=true;ownUI.refresh();ownStatus('Reading indexed sculpt…');
 try{let mesh=await importOwnFile(file);if(b!==artistBlendSession)return;
  if(mesh.artistIndexTag)mesh=restoreTaggedIndexedOrder(mesh,topology).mesh;
  if(mesh.artistIndexIssue)throw Error(artistIndexReason(mesh,topology));
  const v=artistTarget(b.own,mesh,topology);
  if(third){b.third=v;b.thirdLabel=mesh.name;b.thirdStrength=0}else{b.base=v;b.label=mesh.name}
  b.loading=false;previewArtistMix(b);ownStatus('Sculpt loaded in its original source coordinates. Drag the strength sliders to blend.')}
 catch(e){if(b===artistBlendSession){ownStatus(e.message);b.loading=false;ownUI.refresh()}}
}
function addArtistSample(){const b=artistBlendSession;if(!b||b.loading)return;try{b.third=artistAdditionalSample(b.own,b.neutral);b.thirdLabel='Demo hip and leg sculpt';b.thirdStrength=0;previewArtistMix(b);ownStatus('Additional sample loaded. Set its strength to mix.')}catch(e){ownStatus(e.message)}}
function removeArtistThird(){const b=artistBlendSession;if(!b||b.loading)return;b.third=null;b.thirdLabel='';b.thirdStrength=0;previewArtistMix(b)}
function resetArtistNeutral(){const b=artistBlendSession;if(!b||b.loading)return;b.base=b.neutral;b.label='original neutral GNM';setArtistStrength(b.strength);ownUI.refresh()}
function fitArtistPhotos(){
 const b=artistBlendSession;if(!b||b.loading)return;
 const matrix=alignmentMatrix(b.own.alignment),artist={base:transformVertices(b.base,matrix),target:transformVertices(b.before.positions,matrix),third:b.third?transformVertices(b.third,matrix):null,triangles:solver.visibleTriangles.slice(),initialStrength:b.strength,initialThirdStrength:b.thirdStrength};
 openPhysiqueFit({artist,height:Math.max(60,Math.min(260,bounds(b.own.rest).size[1]*100)),downloadReferences:blob=>download(blob,'PoseLab-Artist-References.poserefs','application/octet-stream'),applyArtist:(strength,thirdStrength=0)=>{if(b!==artistBlendSession)return;b.strength=strength;b.thirdStrength=thirdStrength;previewArtistMix(b);ownStatus('Matched artist blend '+Math.round(strength*100)+'%'+(b.third?' + '+Math.round(thirdStrength*100)+'%':'')+'. Inspect the preview and use blended sculpt when satisfied.')}});
}
function finishArtistBlend(keep){
 const b=artistBlendSession;if(!b||keep&&b.loading)return;artistBlendSession=null;const own=b.own;
 own.guide=b.guide;rig.visible=b.rigVisible;mode=b.mode;for(const m of ['orbit','fk','ik','freepose','fit'])press(m,m===mode);
 if(keep&&b.preview.some((x,i)=>x!==b.before.positions[i])){
  own.artistMix=committedArtistMix(own.mesh,b);own.mesh.positions=b.preview.slice();own.rest=transformVertices(own.mesh.positions,alignmentMatrix(own.alignment));own.pending=null;own.lastReport=null;state.rotations.fill(0);state.translation.fill(0);state.expression.fill(0);installFit(null);clearPins();
  const after={positions:own.mesh.positions.slice(),state:snapshot(),mix:own.artistMix};const size=side=>side.positions.byteLength+(side.mix?side.mix.base.byteLength+side.mix.mid.byteLength:0);history.push({kind:'artist-shape',before:b.before,after,bytes:size(b.before)+size(after)});trimHistory();redo=[];
 }else own.rest=b.oldRest;
 updateGuide();ownBusyControls(false);update();renderPanel();ownStatus(keep?'Blended sculpt selected. Fit the indexed skeleton before binding. Undo restores the original source shape.':'Blend cancelled. Original sculpt and guide retained.');
}
function fitIndexedOwn(){
 if(!canFit()||!indexedOwnCompatible())return;releaseViewport();const before=snapshot();
 try{const result=estimateIndexedFit(solver,state,ownCharacter.rest);state.rotations.fill(0);state.translation.fill(0);state.expression.fill(0);installFit(result.offsets);record(before);clearPins();update();renderPanel();ownStatus('Indexed skeleton fitted: corresponding guide difference '+(result.before*100).toFixed(1)+' → '+(result.after*100).toFixed(1)+' cm. Review nodes before binding.')}
 catch(e){update();ownStatus(e.message)}
}
function bindIndexedOwn(){
 const own=ownCharacter;if(!own||own.binding||ownBusy||!indexedOwnCompatible())return;releaseViewport();solver.evaluate(state.identity,state.expression,state.rotations,state.translation);
 if(!validFit(solver)){ownStatus('Invalid fitted skeleton. Edit or reset the nodes before binding.');return}
 if(state.rotations.some(x=>Math.abs(x)>.00001)||state.translation.some(x=>Math.abs(x)>.00001)){ownStatus('Exact topology binding requires the original neutral sculpt-base pose. Use Fit indexed skeleton or reset the guide before binding.');return}
 try{const binding=indexedBinding(solver,own.rest);own.pending={pose:snapshot(),alignment:JSON.stringify(own.alignment.matrix),binding};own.lastReport=binding.report;acceptBinding();ownStatus('Exact original GNM vertex weights bound. Review bending and save your artist sculpt project.')}
 catch(e){ownStatus(e.message)}
}
function saveArtistBase(){
 if(ownCharacter||attachment)return;say('Preparing the neutral sculpt base…');try{download(neutralArtistNOM(solver,state,topology),'PoseLab-GNM-Artist-Base.nom','application/octet-stream');say('GNM sculpt base exported with recovery INDEX layer. In Nomad leave it hidden at 0%, sculpt on a NEW layer, and avoid remeshing.');}
 catch(e){say(e.message)}
}
function bindOwn(smooth){
 const own=ownCharacter;if(!own||own.binding||ownBusy)return;releaseViewport();solver.evaluate(state.identity,state.expression,state.rotations,state.translation);if(!validFit(solver)){ownStatus('Fit contains an invalid bone. Reset or edit nodes before binding.');return}
 const token=++ownRevision,pose=snapshot(),matrix=JSON.stringify(own.alignment.matrix),transforms=bindTransforms(solver);
 own.pending=null;own.lastReport=null;ownBusyControls(true);ownUI.status('Transferring GNM surface skin weights…');
 try{
  ownWorker=new Worker(new URL('./own-bind-worker.js?v=P6.1',import.meta.url),{type:'module'});const w=ownWorker;
  const fail=e=>{if(token!==ownRevision)return;w.terminate();ownWorker=null;ownBusyControls(false);ownStatus('Bind failed: '+e)};
  w.onerror=e=>fail(e.message||'Worker unavailable.');
  w.onmessage=e=>{
   if(token!==ownRevision||ownCharacter!==own)return;
   if(e.data.error){fail(e.data.error);return}
   if(e.data.progress!==undefined){ownUI.status('Transferring skin weights… '+Math.round(e.data.progress*100)+'%');return}
   const result=e.data.result;if(!result)return;w.terminate();ownWorker=null;own.lastReport=result.report;
   ownBusyControls(false);
   if(result.report.coverage<.55){ownUI.refresh();ownStatus('Alignment too far from the guide ('+Math.round(result.report.coverage*100)+'% near). Adjust pose / proportions before binding.');return}
   own.pending={pose,alignment:matrix,binding:{joints:result.joints,weights:result.weights,report:result.report,...transforms}};
   if(result.report.coverage>=.80&&result.report.max<=result.report.height*.35)acceptBinding();
   else{ownUI.refresh();ownStatus('Approximate alignment. Inspect the guide and accept only if the fit looks usable, or refine and rebind.')}
  };
  w.postMessage({target:own.rest,reference:solver.vOut,triangles:solver.visibleTriangles,skinJ:solver.sparseJ,skinW:solver.sparseW,height:bounds(solver.vOut).size[1],faces:own.mesh.faceIndices,offsets:own.mesh.faceOffsets,smooth});
 }catch(e){if(ownWorker)ownWorker.terminate();ownWorker=null;ownBusyControls(false);ownStatus(e.message)}
}
function restoreBind(){releaseViewport();if(ownCharacter?.binding)transaction(()=>deserialize(state,ownCharacter.bindPose),{resetPins:true})}
function unbindOwn(){
 if(ownCharacter?.multires)return;
 const own=ownCharacter;if(!own?.binding||!confirm('Unbind and restore your original source geometry? Save a project first to keep the current rig.'))return;
 if(attachment)detachHead({refresh:false});deserialize(state,own.bindPose);own.binding=own.pending=null;own.bindPose=null;own.weightView=false;own.guide=true;own.lastReport=null;resetOwnHistory();updateGuide();update();ownUI.refresh();ownUI.status('Rig unbound. Refit the guide and bind again.');
}
function returnToGNM(){
 if(!ownCharacter||!confirm('Return to GNM? Save the own-character project first if you want to reuse its rig.'))return;
 if(attachment)detachHead({refresh:false});const old=ownCharacter.returnState;ownCharacter.multires?.worker.terminate();ownCharacter=null;configureFit(solver,null);if(mode==='fit')setMode('orbit');removeOwnRender();if(old)deserialize(state,old);resetOwnHistory();updateGuide();update();frame('angle');goTab('pose');ownStatus('Returned to GNM.');
}
function setWeightsView(value){if(!ownCharacter?.binding)return;if(!value)exitWeightPaint();ownCharacter.weightView=value;ownCharacter.weightLast=-2;if(value&&selected<0)selected=0;update();ownUI.refresh()}
function exitWeightPaint(){if(!weightPaint)return;finishWeightInteraction();weightPaint=false;$('symmetry').disabled=ownBusy||!!captureSession||!!poseBlendSession;press('symmetry',poseSymmetry);press('orbit',mode==='orbit');$('weightBrush').hidden=true;$('mirrorWeightBrush').hidden=true;if(ownCharacter?.output&&ownRender?.geometry.attributes.position.array===ownCharacter.output){ownCharacter.weightLast=-2;updateOwnRender();dirty=true}}
function toggleWeightMirror(){
 if(!weightPaint||!ownCharacter?.binding||ownBusy)return;
 finishWeightInteraction();const own=ownCharacter;
 if(own.weightMirrorEnabled){own.weightMirrorEnabled=false}
 else{
  try{if(own.weightMirrorRest!==own.rest){own.weightMirrorMap=buildWeightMirror(own.rest);own.weightMirrorRest=own.rest}
   const m=own.weightMirrorMap;if(m.coverage<MIN_MIRROR_COVERAGE){ownStatus('Only '+Math.round(m.coverage*100)+'% of lateral vertices have reliable mirrored partners. Keep painting independently.');renderPanel();return}
   own.weightMirrorEnabled=true;ownStatus('Mirror brush enabled · '+Math.round(m.coverage*100)+'% paired in bind mesh. Unmatched vertices stay independent.');
  }catch(e){ownStatus(e.message);return}
 }
 own.weightLast=-2;fitModeUI();updateOwnRender();dirty=true;renderPanel();
}

function toggleWeightPaint(){
 if(weightPaint){exitWeightPaint();renderPanel();return}
 if(!ownCharacter?.binding||ownBusy||ownCharacter.multires)return;
 if(ownCharacter.mesh.positions.length/3>EDIT_WEIGHT_LIMIT){say('Weight painting is limited to 150,000 vertices. Inspection is still available.');return}
 releaseViewport();setMode('orbit');goTab('own');
 ownCharacter.weightAdj??=weightAdjacency(ownCharacter.mesh);
 weightPaint=true;ownCharacter.weightView=true;ownCharacter.weightLast=-2;
 if(selected<0)selected=0;press('orbit',false);update();renderPanel();
 say('Paint on the surface · choose View to navigate.');
}
function brushSettings(op,radius,strength){finishWeightInteraction();weightOp=op;weightRadius=radius;weightStrength=strength}
async function exampleOwn(){
 return loadOwn(async()=>{const r=await fetch('./assets/own-example.obj.gz');if(!r.ok)throw Error('Example unavailable.');const bytes=await r.arrayBuffer(),text=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');if(digest!=='7094969cc2fc9288902f1ce06a32af95834dff5d902cfae95a378035712a98ae')throw Error('Example checksum mismatch.');
 return parseOwnOBJ(text,'MakeHuman HM08');});
}
function saveProject(){
 if(poseBlendSession)return;releaseViewport();const timing=deviceProfile.begin('Project save preparation',profileContext());let ok=true;
 try{
  if(ownCharacter?.multires){const m=ownCharacter.multires;download(multiresProject(m.file,m.reference,serialize(state),projectName),outputName('PoseLab-Multires.poselab','.poselab'),'application/octet-stream');say('Full multires project download requested. Keep it in Files.');return}
  if(hairAttachment){download(namedText(hairProjectText(snapshot())),outputName('PoseLab-hair-assembly.poselab','.poselab'),'application/json');say('Character, head and hairstyle project download requested.');return}
  if(attachment){download(namedText(assemblyProjectText(ownCharacter?serializeOwnProject(ownCharacter,state):snapshot())),outputName('PoseLab-assembly.poselab','.poselab'),'application/json');say('Assembled head and body project download requested.');return}
  if(ownCharacter){download(namedText(serializeOwnProject(ownCharacter,state)),outputName(ownName(ownCharacter.mesh,'.poselab'),'.poselab'),'application/json');say('Own-character project download requested. Keep it in Files.')}
  else download(namedText(snapshot()),outputName('PoseLab-character.poselab','.poselab'),'application/json');
 }catch(e){ok=false;say(e.message)}finally{deviceProfile.end(timing,ok)}
}
function installLoadedOwn(loaded){
 if(isStylised(loaded.state.identity))throw Error('Stylised drivers are not supported in Own projects.');
 if(loaded.own.artistMix&&!indexedCompatibility(loaded.own.mesh,topology))throw Error('Artist component project lacks exact original GNM index correspondence.');
 if(!validatePhysique(solver,loaded.state))throw Error('Saved driver proportions invalid.');
 clearHairForProject();if(attachment)detachHead({refresh:false});const returnState=ownCharacter?.returnState||snapshot();ownCharacter?.multires?.worker.terminate();for(const k of Object.keys(state))state[k].set(loaded.state[k]);setStylised(state.identity,false);
 ownCharacter={...loaded.own,returnState,guide:!loaded.own.binding,weightView:false,pending:null,lastReport:null};configureFit(solver,loaded.own.fitOffsets);if(mode==='fit'&&!canFit())setMode('orbit');resetOwnHistory();createOwnRender();goTab('own');update();frame('front');photoUI.clear();ownStatus('Own-character project loaded.');
}
async function openProjectFile(file,options={}){
 const timing=!options.nested&&file?deviceProfile.begin('Project open',file.size>=100*1048576?'100+ MiB':file.size>=10*1048576?'10–100 MiB':'under 10 MiB'):null;
 let ok=false;try{const result=await openProjectFileImpl(file,options);ok=true;return result}finally{deviceProfile.end(timing,ok)}
}
async function openProjectFileImpl(file,{nested=false}={}){
 if(!file)return;if(file.size>MULTI_MAX)throw Error('Project exceeds 512 MiB size limit.');
 const multires=await readMultiresProject(file);if(multires){if(nested)throw Error('Multires assembly not supported.');performanceUI.stop(false);await loadMultires(multires.source,multires.reference,multires);return}
 if(file.size>128*1024*1024)throw Error('Standard project exceeds 128 MiB size limit.');
 // iPad Files can report custom extensions as a generic type. The chooser
 // is unrestricted; the actual project header and existing strict codecs
 // validate content, never the file label or extension.
 let text;try{text=await file.text()}catch(e){throw Error('Unable to read the selected file. Download it locally and try again.')}
 let kind,parsed;try{parsed=JSON.parse(text);kind=parsed?.format}catch(e){throw Error('Not a readable PoseLab project. Choose a .poselab file saved by PoseLab.')}
 if(kind==='PoseLab hair assembly'){
  if(nested||parsed.version!==1||typeof parsed.body!=='string'||typeof parsed.hair!=='string')throw Error('Invalid HairLab assembly project.');
  const body=JSON.parse(parsed.body);let target=null,core=body;
  if(body.format==='PoseLab assembly'){if(body.version!==1||typeof body.body!=='string'||typeof body.head!=='string')throw Error('Invalid hair head assembly.');core=JSON.parse(body.body);target=await parseHeadPack(body.head);if(validateHeadSettings(body.placement).custom)throw Error('Own hair assembly unsupported.')}
  if(core.format!=='PoseLab')throw Error('Hair assembly requires the canonical GNM body.');
  const h=await parseHairProject(parsed.hair,solver.templateVertices,topology);if(!hairSourceMatches(h,target))throw Error('Hair assembly source head does not match.');
  const check=newState(solver);deserialize(check,JSON.stringify(core));if(!validatePhysique(solver,check))throw Error('Invalid hair assembly physique.');
  await openProjectFile(new File([parsed.body],'body.poselab',{type:'application/json'}),{nested:true});setHair(h);clearHairHistory();setProjectName(parsed.projectName);goTab('hair','shape');say('Character and hairstyle restored.');return
 }
 if(kind==='PoseLab assembly'){
  if(parsed.version!==1||typeof parsed.body!=='string'||typeof parsed.head!=='string')throw Error('Invalid assembled project.');
  const body=JSON.parse(parsed.body),settings=validateHeadSettings(parsed.placement);if(body.version>=3&&body.format==='PoseLab')throw Error('Stylised projects cannot contain an attached head.');if((body.format==='PoseLab own')!==settings.custom||settings.custom&&!body.binding||!['PoseLab','PoseLab own'].includes(body.format))throw Error('Invalid assembly body package.');
  const pack=await parseHeadPack(parsed.head);attachedFaceDelta(solver,settings.face,1);
  if(settings.indexed){const check=deserializeOwnProject(parsed.body,solver);if(!check.own.binding||!indexedCompatibility(check.own.mesh,topology))throw Error('Indexed artist assembly does not retain original GNM topology and UVs.');}
  await openProjectFile(new File([parsed.body],'body.poselab',{type:'application/json'}),{nested:true});installHead(pack,settings);if(!nested)setProjectName(parsed.projectName);say('Assembled head and body restored.');return
 }
 if(kind!=='PoseLab own'&&kind!=='PoseLab')throw Error('Not a PoseLab project. Choose a .poselab file saved by PoseLab.');
 if(poseBlendSession)throw Error('Finish the pose blend first.');performanceUI.stop(false);
 if(kind==='PoseLab own'){
  installLoadedOwn(deserializeOwnProject(text,solver));
 }else if(ownCharacter){
  const next=newState(solver);deserialize(next,text);if(!validatePhysique(solver,next))throw Error('Invalid physique.');
  clearHairForProject();if(attachment)detachHead({refresh:false});ownCharacter?.multires?.worker.terminate();ownCharacter=null;configureFit(solver,null);if(mode==='fit')setMode('orbit');removeOwnRender();for(const k of Object.keys(state))state[k].set(next[k]);setStylised(state.identity,isStylised(next.identity));copyLocalShape(state.identity,next.identity);resetOwnHistory();updateGuide();goTab('pose');update();photoUI.clear();say('Project loaded');
 }else if(transaction(()=>deserialize(state,text),{resetPins:true})){clearHairForProject();if(attachment)detachHead();photoUI.clear();say('Project loaded')}else throw Error('Project could not be restored.');
 if(!nested)setProjectName(parsed.projectName);
}
// Circles face the camera and use the projection at each joint's own depth.
 // Their radius is specified in CSS pixels, independent of zoom, DPR and
 // proximity to an individual finger. Existing 24px nearest-node picking is
 // retained so touch targets remain comfortably larger than the markers.
function resizeRigMarkers(){
 if(!rig.visible)return;
 const h=renderer.domElement.clientHeight;if(!h)return;
 camera.updateMatrixWorld();const view=camera.matrixWorldInverse.elements,pxToWorld=2/(h*camera.projectionMatrix.elements[5]);
 for(const d of dots){if(!d.visible)continue;const {x,y,z}=d.position,depth=-(view[2]*x+view[6]*y+view[10]*z+view[14]),radius=(fingerNode(d.userData.joint)?4:5)*(d.userData.markerScale||1);
  d.quaternion.copy(camera.quaternion);d.scale.setScalar(Math.max(camera.near,depth)*pxToWorld*radius)
 }
}
function createScene(){scene=new T.Scene();camera=new T.PerspectiveCamera(33,1,.01,30);renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;$('canvas').append(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();say('Graphics context lost. Reload PoseLab.');});orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.minDistance=.22;orbit.maxDistance=12;orbit.touches.ONE=T.TOUCH.ROTATE;orbit.touches.TWO=T.TOUCH.DOLLY_PAN;orbit.addEventListener('change',()=>dirty=true);scene.add(new T.HemisphereLight(0xe9f1ff,0x756856,1.4));for(let [color,power,pos] of [[0xfff0db,2.5,[2,3,3]],[0xb9d5ff,1.0,[-3,1,2]],[0xffffff,1.8,[0,3,-3]]]){let l=new T.DirectionalLight(color,power);l.position.set(...pos);scene.add(l)}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(solver.vOut,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(solver.vNorm,3).setUsage(T.DynamicDrawUsage));geo.setIndex(new T.BufferAttribute(solver.visibleTriangles,1));
 const colors=new Float32Array(solver.numVertices*3),clay=new T.Color(0xb6b0a7);for(let i=0;i<solver.numVertices;i++)clay.toArray(colors,i*3);
 for(const [group,value] of Object.entries({scleras:0xeee9e1,irises:0x718c99,pupils:0x222b33,teeth:0xe3dace,gums:0xb98787,tongue:0xbe8589})){
  const c=new T.Color(value),indices=anatomyGroups[group];if(!Array.isArray(indices)||indices.some(i=>!Number.isInteger(i)||i<0||i>=solver.numVertices))throw Error('Invalid GNM anatomy preview group.');
  for(const i of indices)c.toArray(colors,i*3)
 }geo.setAttribute('color',new T.BufferAttribute(colors,3));
 mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xb6b0a7,roughness:.76,metalness:0,side:T.DoubleSide}));scene.add(mesh);
 let edges=new Uint16Array(topology.quads.length*2);for(let i=0;i<topology.quads.length;i+=4)for(let k=0;k<4;k++){edges[i*2+k*2]=topology.quads[i+k];edges[i*2+k*2+1]=topology.quads[i+(k+1)%4]}let wg=new T.BufferGeometry();wg.setAttribute('position',geo.attributes.position);wg.setIndex(new T.BufferAttribute(edges,1));wire=new T.LineSegments(wg,new T.LineBasicMaterial({color:0x30353a,transparent:true,opacity:.58}));wire.visible=false;scene.add(wire);
 grid=new T.GridHelper(6,30,0x786e60,0x44505b);grid.position.y=-.005;scene.add(grid);
 rig=new T.Group();scene.add(rig);let sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(new Float32Array((solver.numControlJoints-1)*6),3));segments=new T.LineSegments(sg,new T.LineBasicMaterial({color:0x8db9c6,transparent:true,opacity:.8,depthTest:false}));segments.renderOrder=3;rig.add(segments);let ball=new T.CircleGeometry(1,24);for(let j=0;j<solver.numControlJoints;j++){let dot=new T.Mesh(ball,new T.MeshBasicMaterial({color:0x81bcca,depthTest:false}));dot.renderOrder=4;dot.userData.joint=j;rig.add(dot);dots.push(dot)}
 proxy=new T.Object3D();scene.add(proxy);gizmo=new TransformControls(camera,renderer.domElement);gizmo.setSize(.65);scene.add(gizmo);let before=null;gizmo.addEventListener('dragging-changed',e=>{dragging=e.value;orbit.enabled=!dragging;if(dragging){orbit.cancelInteraction(false);before=snapshot()}else{if(before)record(before);before=null;syncGizmo();renderPanel()}dirty=true});gizmo.addEventListener('change',()=>dirty=true);gizmo.addEventListener('objectChange',()=>{if(ownBusy||poseBlendSession||skipTransform||!dragging||selected<0)return;if(blockedMirror(selected)){mirrorNotice();return}let previous=snapshot();if(mode==='fit'){if(!canFit())return;try{ownCharacter.fitOffsets=fitNode(solver,state,selected,proxy.position,fitSymmetry,fitWholeHand);ownCharacter.pending=null;ownCharacter.lastReport=null}catch(e){proxy.position.copy(vectorAt(solver.worldT,selected));say(e.message)}selectionText();update();return;}if(mode==='fk'){let q=getFrame(solver,selected).invert().multiply(proxy.quaternion);axisAngle(q).toArray(state.rotations,selected*3);mirrorManual(selected)}else if(['ik','freepose'].includes(mode)){applyPoseTarget(selected,proxy.position);}if(mode==='fk')constrainPins(previous);if(ownCharacter&&!ownCharacter.binding)ownCharacter.pending=null;selectionText();update()});
 let down=new Map(),moved=false;const canvas=renderer.domElement;const touchHistory=createTouchHistory();
 // Keep native text/edit or zoom gestures off the canvas only; panel and
 // modal touch behavior are intentionally untouched. Pointer events remain
 // owned by OrbitControls/TransformControls for actual navigation/posing.
 canvas.addEventListener('touchstart',e=>{if(e.touches.length>=2&&e.cancelable)e.preventDefault()},{passive:false});
 canvas.addEventListener('touchmove',e=>{if(e.touches.length>=2&&e.cancelable)e.preventDefault()},{passive:false});
 const historyBlocked=()=>dragging||ownBusy||!!captureSession||!!poseBlendSession||sliderStart!==null||headEditStart!==null||faceUI?.active()||bodyUI?.active()||pcaUI?.active();
 // Physical pointer timestamps remain accurate when a dense render delays dispatch.
 const eventTime=e=>Number.isFinite(e.timeStamp)?e.timeStamp:performance.now();
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch')touchHistory.down(e.pointerId,e.clientX,e.clientY,eventTime(e),historyBlocked()||[...down.values()].some(p=>p[2]!=='touch'));
  else touchHistory.block();
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'){touchHistory.move(e.pointerId,e.clientX,e.clientY);if(historyBlocked())touchHistory.block()}
 });
 canvas.addEventListener('pointercancel',e=>touchHistory.cancel(e.pointerId));
 canvas.addEventListener('lostpointercapture',e=>{touchHistory.cancel(e.pointerId);if(down.delete(e.pointerId))moved=true});
 const resetTouches=()=>{touchHistory.reset();down.clear();moved=true};
 // Pull an actual eligible node directly in the screen plane after entering
 // Freepose (or the pelvis in normal IK). Axis gizmo and camera controls are
 // untouched outside the small node hit radius. One history entry per drag.
 let nodeDrag=null,nodeOwnerType=null;const nodeContacts=new Set(),nodeRay=new T.Raycaster();
 const swallowNode=e=>{e.preventDefault();e.stopImmediatePropagation()};
 function nodePoint(e,plane){const r=canvas.getBoundingClientRect();camera.updateMatrixWorld();nodeRay.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);return nodeRay.ray.intersectPlane(plane,new T.Vector3())}
 function finishNodeDrag(cancel=false){
  if(!nodeDrag)return;const prior=nodeDrag;nodeDrag=null;dragging=false;
  if(cancel){deserialize(state,prior.before);update()}else record(prior.before);
  orbit.enabled=nodeContacts.size===0;syncGizmo();renderPanel();dirty=true;
 }
 function nodeCandidate(e){
  if(!rig.visible||ownBusy||inlineExportOpen()||captureSession||poseBlendSession||weightPaint||dragging||!['ik','freepose'].includes(mode))return -1;
  const rect=canvas.getBoundingClientRect();let best=-1,distance=12;
  for(let i=0;i<dots.length;i++){
   if(!dots[i].visible||blockedMirror(i)||!positionTarget(solver,i,mode,pins)||mode==='ik'&&solver.jointNames[i]!=='hips')continue;
   const v=dots[i].position.clone().project(camera);if(v.z<-1||v.z>1)continue;
   const d=Math.hypot((v.x+1)*rect.width/2+rect.left-e.clientX,(1-v.y)*rect.height/2+rect.top-e.clientY);
   if(d<distance){best=i;distance=d}
  }
  return best;
 }
 canvas.addEventListener('pointerdown',e=>{
  // If every end event got lost, a new primary of the same device proves
  // the stale direct contact ended. Commit its visible last valid pose and
  // let this new gesture start normally, as with the existing FK owner.
  if(nodeContacts.size&&e.isPrimary&&e.pointerType===nodeOwnerType){
   const old=[...nodeContacts];nodeContacts.clear();nodeOwnerType=null;finishNodeDrag(false);for(const id of old)if(id!==e.pointerId&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);orbit.enabled=true;
  }
  if(nodeContacts.size){swallowNode(e);nodeContacts.add(e.pointerId);canvas.setPointerCapture(e.pointerId);finishNodeDrag(true);return}
  if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
  const j=nodeCandidate(e);if(j<0)return;
  const origin=vectorAt(solver.worldT,j),plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),origin),point=nodePoint(e,plane);if(!point)return;
  swallowNode(e);select(j);touchHistory.reset();down.clear();orbit.cancelInteraction(false);orbit.enabled=false;
  nodeContacts.add(e.pointerId);nodeOwnerType=e.pointerType;nodeDrag={pointer:e.pointerId,j,plane,offset:origin.sub(point),before:snapshot()};dragging=true;canvas.setPointerCapture(e.pointerId);dirty=true;
 },true);
 canvas.addEventListener('pointermove',e=>{
  if(!nodeContacts.has(e.pointerId))return;swallowNode(e);
  if(!nodeDrag||nodeDrag.pointer!==e.pointerId)return;
  const point=nodePoint(e,nodeDrag.plane);if(!point)return;
  applyPoseTarget(nodeDrag.j,point.add(nodeDrag.offset));
  if(ownCharacter&&!ownCharacter.binding)ownCharacter.pending=null;update();
  proxy.position.copy(vectorAt(solver.worldT,nodeDrag.j));dirty=true;
 },true);
 function nodeEnd(e,cancel){
  if(!nodeContacts.has(e.pointerId))return;swallowNode(e);nodeContacts.delete(e.pointerId);
  if(nodeDrag?.pointer===e.pointerId)finishNodeDrag(cancel);
  if(!nodeContacts.size){nodeOwnerType=null;orbit.enabled=true}
 }
 canvas.addEventListener('pointerup',e=>nodeEnd(e,false),true);
 canvas.addEventListener('pointercancel',e=>nodeEnd(e,true),true);
 canvas.addEventListener('lostpointercapture',e=>nodeEnd(e,true),true);

 // A browser gesture or app switch can cancel a contact without pointerup.
 // End the gizmo's one history transaction, then release all navigation IDs.
 releaseViewport=()=>{const contactIds=[...nodeContacts];nodeContacts.clear();nodeOwnerType=null;finishNodeDrag(false);for(const id of contactIds)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);faceUI?.release();bodyUI?.release();pcaUI?.release();finishWeightInteraction();resetTouches();gizmo.cancelInteraction();orbit.cancelInteraction();orbit.enabled=true;finishHeadEdit();if(sliderStart!==null){record(sliderStart);sliderStart=null}if(pcaEnabled())pcaUI.highlightZone(pcaChoice[0])};
 window.addEventListener('blur',releaseViewport);window.addEventListener('pagehide',releaseViewport);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseViewport()});
 // If the OS swallowed every end event, a new primary of the same device
 // type proves the previous contact ended. Heal before either control sees it.
 canvas.addEventListener('pointerdown',e=>{if(e.isPrimary&&[...down.values()].some(p=>p[2]===e.pointerType))releaseViewport()},true);
 canvas.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch')return;
  const action=touchHistory.up(e.pointerId,e.clientX,e.clientY,eventTime(e),historyBlocked());
  if(action){moved=true;historyStep(action,{gesture:true})}
 });
 canvas.addEventListener('pointerdown',e=>{if(!down.size)moved=false;down.set(e.pointerId,[e.clientX,e.clientY,e.pointerType]);if(down.size>1||dragging||gizmo.axis)moved=true});canvas.addEventListener('pointermove',e=>{let p=down.get(e.pointerId);if(p&&Math.hypot(e.clientX-p[0],e.clientY-p[1])>7)moved=true});canvas.addEventListener('pointercancel',e=>{down.delete(e.pointerId);moved=true});canvas.addEventListener('pointerup',e=>{let p=down.get(e.pointerId);down.delete(e.pointerId);if(!p||moved||dragging||!rig.visible)return;let rect=canvas.getBoundingClientRect(),best=-1,distance=24;for(let i=0;i<dots.length;i++){if(!dots[i].visible)continue;let v=dots[i].position.clone().project(camera);if(v.z<-1||v.z>1)continue;let d=Math.hypot((v.x+1)*rect.width/2+rect.left-e.clientX,(1-v.y)*rect.height/2+rect.top-e.clientY);if(d<distance){best=i;distance=d}}select(best)});
 faceZones=bodyFaceZones(solver);faceUI=installFaceZoneUI({canvas,camera,scene,orbit,getMesh:()=>attachment?(attachment.settings.indexed?ownRender:attachedRender):mesh,getZones:()=>attachment?.zones||faceZones,enabled:faceDragEnabled,getValues:()=>attachment?headValues():state.expression,begin:()=>attachment?{head:validateHeadSettings(attachment.settings)}:snapshot(),preview:a=>{if(attachment)setHeadSettings({...attachment.settings,face:Array.from(a)});else{state.expression.set(a);update();refreshPanel()}},finish:(prior,cancel)=>{if(prior?.head){if(cancel)setHeadSettings(prior.head);else recordHeadSettings(prior.head)}else if(cancel){deserialize(state,prior);update();refreshPanel()}else record(prior)},notify:()=>dirty=true});
 bodyZoneModel=buildBodyZones(solver);
 skeletonShapeView=installSkeletonShapeView({canvas,camera,solver,zones:bodyZoneModel.groups[1].zones,active:boneShapeActive,dirty:()=>dirty=true});
 bodyUI=installFaceZoneUI({canvas,camera,scene,orbit,getMesh:()=>mesh,getZones:bodyZones,enabled:shapeDragEnabled,getValues:()=>state.identity,copyValues:a=>copyLocalShape(Float32Array.from(a),a),begin:()=>snapshot(),preview:a=>{const prior=snapshot();state.identity.set(a);copyLocalShape(state.identity,a);if(safeShape(prior)){constrainPins(prior);if(a.independentLimit)say('Local sculpt limit reached; closest valid shape held.')}update();refreshPanel()},finish:(prior,cancel)=>{if(cancel){deserialize(state,prior);update();refreshPanel()}else record(prior)},notify:()=>dirty=true,targetBuilder:(zones,count)=>bodyTargets(bodyZoneModel,zones,count),readValue:(z,a)=>bodyZoneValue(z,a,isStylised(state.identity)),applyValue:(z,a,u)=>bodyZoneApply(z,a,u,isStylised(state.identity)),formatValue:skeletonShapeDisplay,presentation:skeletonShapeView,ui:{selectionChanged:syncBoneReadout,title:'Direct body shaping',toggle:'Shape drag',map:'Show shape zones',picker:'Body shape zone picker',auto:'Auto pick shape zone',panelClass:'face-zone-panel body-zone-panel',legendClass:'body-zone-legend',singleSlider:true}});
 pcaSkeleton=installPcaSkeleton({canvas,camera,getZone:()=>pcaChoice[0],active:()=>pcaEnabled()&&pcaChoice[0]?.skeletal,dirty:()=>dirty=true,getAutoZones:()=>pcaAutomatic()?pcaOptions.get(pcaGroup):null,onPick:pcaSelectFromViewport});
 pcaUI=installFaceZoneUI({canvas,camera,scene,orbit,getMesh:()=>mesh,getZones:()=>pcaChoice,enabled:pcaEnabled,getValues:()=>state[pcaChoice[0]?.field||'identity'],copyValues:a=>copyLocalShape(Float32Array.from(a),a),begin:snapshot,preview:a=>{
  const field=pcaChoice[0].field,prior=snapshot();state[field].set(a);
  if(field==='identity'&&safeShape(prior))constrainPins(prior);update();refreshPanel();
 },finish:(prior,cancel)=>{if(cancel){deserialize(state,prior);update();refreshPanel()}else record(prior)},notify:()=>dirty=true,targetBuilder:pcaTargets,pickSurface:(targets,ids,bary)=>{if(!pcaAutomatic())return hitFaceTarget(targets,ids,bary);pcaAutoPick??=pcaRegionPicker(pcaOptions.get(pcaGroup),targets.owner.length);return pcaSelectFromViewport(pcaAutoPick(ids,bary,pcaChoice[0]))},readValue:(z,a)=>pcaValue(z,a,isStylised(state.identity)),applyValue:(z,a,u)=>pcaApply(z,a,u,isStylised(state.identity)),formatValue:(z,a)=>a[z.index].toFixed(2),presentation:pcaSkeleton,ui:{legendClass:'pca-zone-legend'}});
 installWeightInteraction(canvas);
 let resize=()=>{let w=$('canvas').clientWidth,h=$('canvas').clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);dirty=true};new ResizeObserver(resize).observe($('canvas'));resize();update();frame('angle');function draw(time=performance.now()){requestAnimationFrame(draw);orbit.update();if(dirty||deviceProfile.active){const measure=deviceProfile.active,started=measure?performance.now():0;resizeRigMarkers();const hide=(boneShapeActive()&&!boneShowSkin)||(pcaEnabled()&&pcaChoice[0]?.skeletal&&!pcaShowSkin),mv=mesh.visible,wv=wire.visible,hv=hairRender?.visible,hw=hairWire?.visible;if(hide){mesh.visible=false;wire.visible=false;if(hairRender)hairRender.visible=false;if(hairWire)hairWire.visible=false}renderer.render(scene,camera);mesh.visible=mv;wire.visible=wv;if(hairRender)hairRender.visible=hv;if(hairWire)hairWire.visible=hw;skeletonShapeView?.drawFrame();pcaSkeleton?.drawFrame();dirty=false;if(measure)deviceProfile.frame(time,performance.now()-started,{triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,pixelWidth:renderer.domElement.width,pixelHeight:renderer.domElement.height})}}draw()}
// Paint mode owns pointer streams; View switches back to normal navigation.
// One finger/Pencil paints; a stationary 2/3-finger chord retains history.
function installWeightInteraction(canvas){
 const touch=createTouchHistory(),contacts=new Set(),ray=new T.Raycaster(),circle=$('weightBrush'),mirrorCircle=$('mirrorWeightBrush');
 let stroke=null,multi=false,last=null,started=null;
 const capture=e=>{e.preventDefault();e.stopImmediatePropagation()};
 const point=e=>[e.clientX,e.clientY];
 function dab(x,y){
  if(!weightPaint||!ownCharacter?.binding||selected<0)return;
  const r=canvas.getBoundingClientRect();camera.updateMatrixWorld();
  ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),camera);
  const hit=ray.intersectObject(ownRender,false)[0];if(!hit){circle.hidden=mirrorCircle.hidden=true;return}
  const p=hit.point,view=p.clone().applyMatrix4(camera.matrixWorldInverse),pr=Math.max(1,weightRadius*r.height/(2*Math.max(.02,-view.z)*Math.tan(T.MathUtils.degToRad(camera.fov/2)))),box=$('viewport').getBoundingClientRect();
  Object.assign(circle.style,{width:pr*2+'px',height:pr*2+'px',left:x-box.left+'px',top:y-box.top+'px'});circle.hidden=false;
  const own=ownCharacter,vs=brushVertices(own.output,own.weightAdj,[hit.face.a,hit.face.b,hit.face.c],p.toArray(),weightRadius);
  if(!stroke)stroke=makeStroke();
  const mirrored=weightMirrorActive()?own.weightMirrorMap:null;
  mirrorCircle.hidden=true;
  if(mirrored){
   const nearest=vs.find(([i])=>mirrored.pairs[i]>=0&&mirrored.pairs[i]!==i);
   if(nearest){const j=mirrored.pairs[nearest[0]],q=new T.Vector3().fromArray(own.output,j*3),depth=-q.clone().applyMatrix4(camera.matrixWorldInverse).z,ndc=q.project(camera);
    if(depth>0&&ndc.z>=-1&&ndc.z<=1){const rr=weightRadius*r.height/(2*Math.max(.02,depth)*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
     Object.assign(mirrorCircle.style,{width:rr*2+'px',height:rr*2+'px',left:r.left-box.left+(ndc.x+1)*r.width/2+'px',top:r.top-box.top+(1-ndc.y)*r.height/2+'px'});mirrorCircle.hidden=false}
   }
  }
  if(paintDab(own.binding,solver,own.weightAdj,vs,selected,weightOp,weightStrength,stroke,mirrored,weightPartner())){own.lastBinding=null;own.weightLast=-2;updateOwnRender();dirty=true}
 }
 function commit(){if(stroke&&ownCharacter?.binding)recordWeight(finishStroke(ownCharacter.binding,stroke));stroke=null;circle.hidden=mirrorCircle.hidden=true}
 finishWeightInteraction=()=>{commit();for(const id of contacts)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)}catch{}contacts.clear();touch.reset();multi=false;weightPointer=null;started=last=null;circle.hidden=mirrorCircle.hidden=true};
 canvas.addEventListener('pointerdown',e=>{
  if(!weightPaint)return;
  if(e.isPrimary&&contacts.size)finishWeightInteraction();
  capture(e);contacts.add(e.pointerId);if(e.pointerType==='touch')touch.down(e.pointerId,e.clientX,e.clientY,Number.isFinite(e.timeStamp)?e.timeStamp:performance.now(),false);else touch.block();
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  if(contacts.size>1){multi=true;if(stroke){commit();touch.block()}weightPointer=null;return}
  weightPointer=e.pointerId;started=last=point(e);multi=false;
 },true);
 canvas.addEventListener('pointermove',e=>{
  if(!weightPaint)return;capture(e);if(e.pointerType==='touch')touch.move(e.pointerId,e.clientX,e.clientY);
  if(multi||weightPointer!==e.pointerId||!last)return;
  const q=point(e),dx=q[0]-last[0],dy=q[1]-last[1],length=Math.hypot(dx,dy);
  if(length<4)return;
  if(!stroke)dab(...started);
  const count=Math.min(8,Math.max(1,Math.ceil(length/9)));for(let i=1;i<=count;i++)dab(last[0]+dx*i/count,last[1]+dy*i/count);last=q;
 },true);
 function end(e,cancel=false){
  if(!weightPaint||!contacts.has(e.pointerId))return;capture(e);
  if(cancel)touch.cancel(e.pointerId);
  const action=!cancel&&e.pointerType==='touch'?touch.up(e.pointerId,e.clientX,e.clientY,Number.isFinite(e.timeStamp)?e.timeStamp:performance.now(),false):null;
  if(!multi&&weightPointer===e.pointerId){if(!cancel&&!stroke)dab(...point(e));commit();weightPointer=null}
  contacts.delete(e.pointerId);if(!contacts.size){multi=false;started=last=null;weightPointer=null;if(action)historyStep(action,{gesture:true})}
 }
 canvas.addEventListener('pointerup',e=>end(e),true);canvas.addEventListener('pointercancel',e=>end(e,true),true);canvas.addEventListener('lostpointercapture',e=>end(e,true),true);
}
// Prepare a single exact NOM snapshot when the export dialog opens. A
// subsequent tap starts the system picker immediately, with a fresh gesture.
let preparedNOM=null,preparedName=null,preparedInfo=null,nomSharing=false,gnmAtlas=null;
function preparedOutputName(){return outputName(preparedName,nativeOutputSuffix(preparedInfo,!!attachment).replace(/\.nom$/,hairAttachment?'-HAIR.nom':'.nom'))}
function refreshPreparedSummary(){
 const panel=$('nomPreparedSummary');panel.hidden=!preparedInfo;if(!preparedInfo)return;
 const n=x=>x.toLocaleString(),p=preparedInfo;
 $('nomPreparedName').textContent=preparedOutputName();
 $('nomPreparedCounts').textContent=p.objects.length+' '+(p.objects.length===1?'mesh':'meshes')+' · '+n(p.vertices)+' vertices · '+n(p.faces)+' faces · '+n(p.uvs)+' UV vertices · '+(p.bytes/1048576).toFixed(2)+' MiB';
 const rows=$('nomPreparedObjects');rows.replaceChildren();for(const m of p.objects){const li=document.createElement('li'),label=document.createElement('strong'),details=document.createElement('span');label.textContent=m.name;details.textContent=(p.objects.length>1?n(m.vertices)+' vertices · '+n(m.faces)+' faces · '+n(m.uvs)+' UV vertices — ':'')+(m.layers.length?'Layers: '+m.layers.map(l=>l.name+(!l.visible?' (hidden)':l.factor!==1?' ('+Math.round(l.factor*100)+'%)':'')).join(' · '):'Baked mesh · no editable sculpt layers');li.append(label,details);rows.append(li)}
}
function nomStatus(message){$('nomShareStatus').textContent=message}
function canonicalUV(){
 if($('uvMode').value==='original')return topology;
 if(!gnmAtlas)gnmAtlas=buildGNMAtlas(topology,solver.templateVertices);
 return gnmAtlas;
}
function refreshUVExport(){
 $('gnmUVOptions').hidden=!!ownCharacter;$('ownUVStatus').hidden=!ownCharacter;
 if(ownCharacter){
  const m=ownCharacter.mesh,b=uvBounds(m.uvs);
  $('ownUVStatus').textContent=m.partialUV?'Imported partial UVs preserved in OBJ only. NOM and GLB need complete UVs or none.':m.completeUV?(b?.tiled?'Imported UVs extend outside the 0–1 tile. Preserved unchanged; Nomad may not support tiled textures.':'Imported indexed UV mapping preserved unchanged. UV overlap is not automatically removed.'):'No imported UVs. Geometry-only export.';
  return;
 }
 try{
  const t=canonicalUV(),original=t===topology;
  $('uvStatus').textContent=original?'Original GNM UVs are retained without repacking. Use existing GNM maps or separate islands in Nomad.':'52 original GNM UV islands packed into one tile, balanced for neutral surface area. Original seams and tiny internal folds retained. Existing GNM textures need repacking.';
  if(attachment&&$('assemblyMode').value!=='unified')$('uvStatus').textContent+=' Separate head keeps its own original head UV map.';
  $('uvGuide').disabled=!!attachment&&$('assemblyMode').value!=='unified';
  if($('uvInspect').open)drawUVLayout($('uvCanvas'),t,gnmAtlas?.ids||sourceUVCharts(topology).ids);
 }catch(e){$('uvStatus').textContent=e.message;$('uvGuide').disabled=true}
}
function saveUVGuide(){
 if(ownCharacter)return;
 try{const t=canonicalUV(),c=document.createElement('canvas');c.width=c.height=2048;drawUVLayout(c,t,gnmAtlas?.ids||sourceUVCharts(topology).ids,{transparent:true});
  const suffix='-'+(t===topology?'source':'atlas')+'-UV.png',fileName=outputName('PoseLab-GNM'+suffix,suffix);
  c.toBlob(blob=>{if(!blob){say('Could not create UV guide');return}download(blob,fileName,'image/png')},'image/png')
 }catch(e){say(e.message)}
}
function artistPartsAvailable(){return !!ownCharacter?.binding&&!!ownCharacter.artistMix&&(!attachment||attachment.settings.indexed)&&indexedOwnCompatible()}
let multiProfile=null;
function prepareExportNOM(){const timing=deviceProfile.begin('NOM preparation',profileContext());multiProfile=null;
 if(ownCharacter?.multires){
  preparedNOM=null;preparedInfo=null;refreshPreparedSummary();const o=ownCharacter;preparedName='PoseLab-Level-'+o.multires.level+'-POSE.nom';
  for(const id of ['nom','share','alternateShare'])$(id).disabled=true;$('alternateShare').hidden=true;nomStatus('Preparing all '+o.multires.vertices.toLocaleString()+' vertices in the background…');
  multiProfile=timing;o.multires.worker.postMessage({action:'export',id:++multiExportRevision,bind:{rotations:o.binding.rotations,translations:o.binding.translations},current:{rigR:solver.rigR.slice(),skinT:solver.skinT.slice()},poseLayer:true});return
 }
 preparedNOM=null;preparedInfo=null;nomStatus('');$('alternateShare').hidden=true;if(!artistPartsAvailable())$('nomArtistMix').checked=false;$('nomArtistMixHint').hidden=!$('nomArtistMix').checked;const indexedAssembly=!!attachment?.settings.indexed,artist=!!ownCharacter&&(!attachment||indexedAssembly)&&indexedOwnCompatible();$('nomPhysiqueHint').hidden=!$('nomPhysique').checked||!!ownCharacter&&!artist;
  $('nomArtistMixHint').textContent=indexedAssembly?'ARTIST A/B restore the selected sculpt contributions, HEAD FIT replaces its neutral head and neck transition, BODY POSE and EXPRESSION add the final pose and matched expression. All sliders at 0% restore the saved palette base. Each layer is additive: partial mixes do not recompute the rig or head fit.':'ARTIST A/B at 100% restore their chosen contributions, both at 0% restore the palette base. BODY POSE adds the current baked pose independently.';
 if(artist&&!indexedAssembly)$('nomLayerRow').querySelector('span').textContent=($('nomPhysique').checked||$('nomArtistMix').checked)?'Editable BODY POSE · sculpt to posed':'Editable POSE sculpt layer · source to posed';
 $('nomPhysiqueHint').textContent=indexedAssembly?'PHYSIQUE: original GNM → artist sculpt + fitted neutral head. BODY POSE then EXPRESSION apply independently. Original shared UVs and topology are retained in one mesh.':artist?'PHYSIQUE: aligned original neutral GNM → original artist sculpt. BODY POSE: source sculpt → current posed sculpt. Uncheck BODY POSE to export the source sculpt shape. Keep the same quad order and UVs.':'Set all sculpt layers to 0% to see the original GNM identity. Raise PHYSIQUE, then BODY POSE, then EXPRESSION where available. Separate head/body objects have independent sliders.';
 try{
  if(attachment){const unified=!ownCharacter&&$('assemblyMode').value==='unified';preparedName=indexedAssembly?($('nomArtistMix').checked?'PoseLab-Artist-Components-and-Head.nom':'PoseLab-Indexed-Artist-Head.nom'):unified?'PoseLab-Unified-GNM.nom':'PoseLab-Body-and-Head.nom';preparedNOM=buildAssemblyNOM($('nomLayer').checked,unified,$('nomPhysique').checked,$('nomArtistMix').checked)}
  else if(ownCharacter){const layer=$('nomLayer').checked,artist=indexedOwnCompatible()&&$('nomPhysique').checked;const parts=artistPartsAvailable()&&$('nomArtistMix').checked;preparedName=ownName(ownCharacter.mesh,parts?'-ARTIST-COMPONENTS.nom':artist?'-ARTIST.nom':layer?'-POSE.nom':'.nom');const v=exportPoseVertices(ownCharacter,solver);preparedNOM=parts?posedArtistMixNOM(ownCharacter,v,topology,layer):artist?artistLayerNOM(ownCharacter,solver,state,topology,v,layer):ownNOM(ownCharacter.mesh,v,{layer})}
  else{
   const layer=$('nomLayer').checked,posed=solver.vOut.slice();
   preparedName=layer?'PoseLab-GNM-POSE.nom':'PoseLab-GNM.nom';
   if($('nomPhysique').checked){preparedName='PoseLab-GNM-PHYSIQUE.nom';preparedNOM=canonicalPhysiqueNOM(solver,state,canonicalUV(),layer)}
   else{let base=null;
   if(layer){try{base=solver.evaluate(state.identity,state.expression,new Float32Array(state.rotations.length),new Float32Array(3)).slice()}finally{solver.evaluate(state.identity,state.expression,state.rotations,state.translation)}}
   preparedNOM=nomBytes(posed,canonicalUV(),{baseVertices:hairAttachment&&base&&!posed.some((x,i)=>x!==base[i])?null:base});}
  }
  if(hairAttachment){const {h,posed,base}=hairExportGeometry();preparedNOM=attachedHairNOM(h,posed,{baseNom:preparedNOM,basePositions:$('nomLayer').checked?base:null});preparedName=preparedName.replace(/\.nom$/i,'-HAIR.nom')}
  // Parse the actual bytes before presenting readiness. A failed build must
  // never leave a previous character's download or summary enabled.
  preparedInfo=preparedNOMSummary(preparedNOM);if(hairAttachment)nomStatus('Native hair includes the embedded RGBA colour and cutoff opacity maps. Custom material layers are separate objects. BODY POSE and HAIR POSE sliders are independent.');
 }catch(e){preparedNOM=null;preparedInfo=null;nomStatus(e.message)}
 refreshPreparedSummary();
 for(const id of ['nom','share','alternateShare'])$(id).disabled=!preparedNOM; deviceProfile.end(timing,!!preparedNOM);
}
function saveGLB(){
 const status=$('glbStatus');status.textContent='';
 try{
  const m=ownCharacter?.mesh||canonicalMesh(canonicalUV()),v=ownCharacter?exportPoseVertices(ownCharacter,solver):solver.vOut;
  const result=buildPosedGLB(m,v),name=outputName(ownCharacter?ownName(m,'.glb'):'PoseLab-GNM.glb','.glb');
  download(result.bytes,name,'model/gltf-binary');
  status.textContent='GLB download requested · '+result.vertexCount.toLocaleString()+' vertices · '+result.triangleCount.toLocaleString()+' triangles'+(result.vertexCount>500000?' · Exceeds PoseLab re-import vertex limit.':'.');
  say('GLB export prepared');
 }catch(e){status.textContent=e.message;say(e.message)}
}
let nativeBlendBusy=false,nativeBlendURL=null,nativeBlendGeneration=0;
function clearNativeBlend(){
 nativeBlendGeneration++;nativeBlendBusy=false;
 if(nativeBlendURL)URL.revokeObjectURL(nativeBlendURL);nativeBlendURL=null;
 $('nativeBlendReady').removeAttribute('href');$('nativeBlendReady').hidden=true;$('nativeBlendStatus').textContent='';
}
function nativeBlendEligible(){return !ownCharacter&&!attachment&&!hairAttachment}
function refreshNativeBlend(){
 const eligible=nativeBlendEligible();$('nativeBlend').disabled=!eligible||nativeBlendBusy||nomSharing;
 $('nativeBlendHint').textContent=eligible?'Native Blender 4.3 file · original GNM UVs and 5-weight skinning, editable FK pose and physique/expression shape keys, packed CC0 sample skin. No add-on needed.':'Direct rigged BLEND currently supports the canonical GNM Body. For Own meshes, attached heads or hair use Blender package / Bridge.';
}
async function saveNativeBlend(){
 if(nativeBlendBusy||nomSharing||!nativeBlendEligible())return;
 const generation=++nativeBlendGeneration;nativeBlendBusy=true;refreshNativeBlend();
 if(nativeBlendURL)URL.revokeObjectURL(nativeBlendURL);nativeBlendURL=null;$('nativeBlendReady').hidden=true;
 $('nativeBlendStatus').textContent='Preparing genuine Blender scene…';
 try{
  const data=gnmBlendSnapshot(solver,state), filename=outputName('PoseLab-GNM-Rig.blend','.blend');
  const bytes=await nativeGNMBlend(data);
  if(generation!==nativeBlendGeneration||!$('exportDialog').open)return;
  const link=$('nativeBlendReady');nativeBlendURL=URL.createObjectURL(new Blob([bytes],{type:'application/x-blender'}));link.href=nativeBlendURL;link.download=filename;link.hidden=false;
  $('nativeBlendStatus').textContent='Native BLEND ready · 64 FK controls / 88 skin joints · '+(bytes.length/1048576).toFixed(1)+' MiB. If Files does not open, tap Download prepared BLEND again.';
  link.click();say('Blender file prepared');
 }catch(e){if(generation===nativeBlendGeneration)$('nativeBlendStatus').textContent=e.message}
 finally{if(generation===nativeBlendGeneration){nativeBlendBusy=false;refreshNativeBlend()}}
}
function saveRigGLB(){
 const status=$('glbStatus');status.textContent='';
 const bind=$('rigBindPose').checked,four=$('rigFourWeights').checked;
 try{
  let result;
  try{
   if(bind){
    const rest=newState(solver);
    if(ownCharacter){if(!ownCharacter.binding)throw Error('Bind your character first.');deserialize(rest,ownCharacter.bindPose)}
    else{rest.identity.set(state.identity);copyLocalShape(rest.identity,state.identity);rest.expression.set(state.expression)}
    solver.evaluate(rest.identity,rest.expression,rest.rotations,rest.translation);
   }
   result=buildRiggedGLB(solver,ownCharacter?topology:canonicalUV(),ownCharacter,{fourWeights:four});
  }finally{if(bind)solver.evaluate(state.identity,state.expression,state.rotations,state.translation)}
  const suffix=bind?'-BIND-RIG.glb':'-RIG.glb',name=outputName(ownCharacter?ownName(ownCharacter.mesh,suffix):'PoseLab-GNM'+suffix,suffix);
  download(result.bytes,name,'model/gltf-binary');
  status.textContent='Rigged GLB download requested · '+result.vertexCount.toLocaleString()+' vertices · 88 skin joints · '+(bind?'source bind pose':'current pose')+(four?' · 4-weight approximation (max '+(result.maxDroppedWeight*100).toFixed(1)+'% omitted before normalization).':' · all influences.');
  say('Rigged GLB prepared');
 }catch(e){status.textContent=e.message;say(e.message)}
}
function rigGLBEnabled(){return !ownCharacter?.multires&&!attachment&&!hairAttachment&&(!ownCharacter||!!ownCharacter.binding&&!ownCharacter.mesh.partialUV)}
function openExportDialog(inline=false){
 const dialog=$('exportDialog');if(dialog.open||projectOpening)return;if(inline===true){dialog.classList.add('workflow-inline');$('panel').replaceChildren(dialog)}
 releaseViewport();clearNativeBlend();refreshNativeBlend();$('assemblyModeRow').hidden=!attachment||!!ownCharacter;$('assemblyMode').value='separate';$('glbStatus').textContent=hairAttachment?'Character + textured hair exports via NOM. Hair-only NOM/GLB in HairLab / attach; remove hair for body-only formats.':attachment?'Attached head is exported via NOM. Remove it for body-only OBJ/GLB/reference sheets.':'';$('obj').disabled=!!attachment||!!hairAttachment;$('referenceSheet').disabled=!!attachment||!!hairAttachment;$('glb').disabled=!!attachment||!!hairAttachment||!!ownCharacter?.mesh.partialUV;$('rigGLB').disabled=!rigGLBEnabled();$('rigGLBHint').hidden=!rigGLBEnabled();$('rigBindPose').checked=false;$('rigFourWeights').checked=false;$('nomLayerRow').hidden=!!ownCharacter&&!ownCharacter.binding;$('nomLayerRow').querySelector('span').textContent=attachment?'Editable BODY POSE + EXPRESSION'+(attachment.settings.face?.some(Boolean)?' + FACE DETAIL':'')+' layers':ownCharacter?'Editable POSE sculpt layer · source to posed':'Editable POSE sculpt layer · neutral to posed';$('nomLayer').checked=!!attachment||!!hairAttachment;$('artistBase').hidden=!!ownCharacter||!!attachment||!!hairAttachment;$('nomPhysiqueRow').hidden=!!ownCharacter&&((!!attachment&&!attachment.settings.indexed)||!indexedOwnCompatible());$('nomPhysiqueRow').querySelector('span').textContent=ownCharacter?'Editable PHYSIQUE · original GNM to artist sculpt':'Editable PHYSIQUE layer · original GNM to current shape';$('nomPhysique').checked=false;$('nomPhysique').disabled=false;$('nomArtistMixRow').hidden=!artistPartsAvailable();$('nomArtistMixRow').querySelector('span').textContent=attachment?.settings.indexed?'Editable artist A/B + HEAD FIT':'Editable artist A/B contributions';$('nomArtistMix').checked=false;$('nomArtistMix').disabled=false;$('uvMode').value='original';$('uvInspect').open=false;refreshUVExport();if(ownCharacter?.multires){$('obj').disabled=true;$('glb').disabled=true;$('rigGLB').disabled=true;$('nomLayerRow').hidden=true;$('nomPhysiqueRow').hidden=true;$('nomArtistMixRow').hidden=true;$('nomPhysiqueHint').hidden=true;$('nomArtistMixHint').hidden=true;$('ownUVStatus').textContent='Multires NOM exports original full-resolution UVs and sculpt layers. OBJ/GLB unavailable in this workflow.';$('glbStatus').textContent='Full-detail native NOM only. Reference sheet uses the lightweight pose preview.'}prepareExportNOM();if(inline===true){dialog.show();inlineExportLock(true)}else dialog.showModal();
}
function savePreparedNOM(){
 if(!preparedNOM)return;downloadNomad(preparedNOM,preparedOutputName());
 nomStatus('NOM download requested. Open the .nom in Downloads / Files, or use Import in Nomad.');
 say('NOM export prepared');
}
async function sharePreparedNOM(alternate=false){
 if(!preparedNOM||nomSharing)return;
 nomSharing=true;refreshNativeBlend();for(const id of ['share','alternateShare','nom','closeExport','nomLayer','nomPhysique','nomArtistMix','uvMode','assemblyMode','glb','rigGLB','rigBindPose','rigFourWeights','referenceSheet','artistBase','exportProjectName'])$(id).disabled=true;
 try{
  const result=await openNomad(preparedNOM,{alternate,name:preparedOutputName()});
  $('alternateShare').hidden=result.status==='downloaded';
  if(result.status==='shared')nomStatus('File handed to the system share sheet. If Nomad was not listed, try Alternate share or save the NOM.');
  if(result.status==='cancelled')nomStatus('Share dismissed. If Nomad was not listed, try Alternate share or save the NOM. No file downloaded.');
  if(result.status==='retry')nomStatus('The browser could not share this file. Try Alternate share or save the NOM.');
  if(result.status==='downloaded')nomStatus('Direct file sharing unavailable. The NOM download was requested; open it in Downloads / Files.');
 }catch(e){nomStatus(e.message)}
 finally{nomSharing=false;refreshNativeBlend();$('exportProjectName').disabled=false;$('artistBase').disabled=false;$('referenceSheet').disabled=!!attachment||!!hairAttachment;$('rigBindPose').disabled=false;$('rigFourWeights').disabled=false;$('rigGLB').disabled=!rigGLBEnabled();$('glb').disabled=!!ownCharacter?.multires||!!attachment||!!hairAttachment||!!ownCharacter?.mesh.partialUV;$('nomLayer').disabled=false;$('nomPhysique').disabled=false;$('nomArtistMix').disabled=false;$('uvMode').disabled=false;$('assemblyMode').disabled=false;for(const id of ['share','alternateShare','nom','closeExport'])$(id).disabled=!preparedNOM&&id!=='closeExport'}
}
function createSheet(width,height){
 const geometry=(ownRender||mesh).geometry,showBones=$('sheetBones').checked&&(!ownCharacter||ownCharacter.binding);
 return referenceSheet(renderer,geometry,{width,height,light:$('sheetBackground').value==='light',edges:$('sheetWire').checked?(ownCharacter?wireIndices(ownCharacter.mesh):wire.geometry.index.array):null,bones:showBones?{positions:solver.worldT,parents:solver.jointParents}:null});
}
function previewSheet(){
 const target=$('sheetCanvas'),status=$('sheetStatus');
 try{const c=createSheet(384,480);target.width=c.width;target.height=c.height;target.getContext('2d').drawImage(c,0,0);status.textContent='Ready · same scale in all four views.';$('saveSheet').disabled=false}
 catch(e){status.textContent=e.message;$('saveSheet').disabled=true}
 finally{dirty=true}
}
function openSheet(){
 releaseViewport();$('exportDialog').close();$('sheetBonesRow').hidden=!!ownCharacter&&!ownCharacter.binding;if($('sheetBonesRow').hidden)$('sheetBones').checked=false;
 $('sheetDialog').showModal();previewSheet();dirty=true;
}
function saveReferenceSheet(){
 $('saveSheet').disabled=true;$('sheetStatus').textContent='Rendering full-resolution PNG…';
 try{const name=outputName(ownCharacter?ownName(ownCharacter.mesh,'-reference.png'):'PoseLab-reference.png','-reference.png'),c=createSheet(1024,1280);c.toBlob(blob=>{if(blob){download(blob,name,'image/png');$('sheetStatus').textContent='Reference PNG download requested.'}else $('sheetStatus').textContent='Could not encode the PNG.';$('saveSheet').disabled=false},'image/png')}
 catch(e){$('sheetStatus').textContent=e.message;$('saveSheet').disabled=false}
 dirty=true;
}
function setupWorkspace(){
 const refreshOffline=setupOffline();
 const refreshProfile=()=>{
  const report=deviceProfile.report(),v=report.view;
  $('profileCollect').checked=deviceProfile.enabled;$('profileViewport').disabled=deviceProfile.active;
  $('profileOverlay').hidden=!deviceProfile.active;
  $('profileResult').textContent=deviceProfile.active?'Measuring viewport…':(v?v.context+' · '+v.fps.toFixed(1)+' FPS · '+v.frameMs.p95.toFixed(1)+' ms p95 frame · '+v.cpuSubmitMs.median.toFixed(1)+' ms median CPU submit · '+v.triangles.toLocaleString()+' triangles · '+v.pixelWidth+' × '+v.pixelHeight+' px. '+report.viewReason:report.viewReason||'Not measured yet.');
  $('profileStartup').textContent=report.startup?'Startup to ready: '+report.startup.readyMs.toFixed(0)+' ms · '+(report.startup.prepared?'prepared offline build':'online build')+' (cache state varies).':'';
  $('profileOperations').textContent=report.operations.map(o=>o.label+': '+(o.timingMs?o.timingMs.median.toFixed(1)+' ms median / '+o.timingMs.p95.toFixed(1)+' ms p95 ('+o.timingMs.samples+' samples)':'No successful sample')+(o.failed?' · '+o.failed+' failed':'' )).join('\n');
  $('profileOperations').hidden=!report.operations.length;$('profileSave').disabled=!v&&!report.operations.length;
 };
 deviceProfile.onChange(()=>{refreshProfile();if(!deviceProfile.active&&deviceProfile.report().viewReason==='Viewport measurement complete.')say('Viewport measurement complete · Workspace → Device performance.')});
 $('profileCollect').onchange=()=>{deviceProfile.enable($('profileCollect').checked);refreshProfile()};
 button('profileViewport',()=>{if(ownBusy||captureSession||poseBlendSession||projectOpening){say('Finish the current operation before measuring.');return}releaseViewport();$('workspaceDialog').close();deviceProfile.start(profileContext())});
 button('profileCancel',()=>deviceProfile.cancel());button('profileClear',()=>{deviceProfile.clear();refreshProfile()});
 button('profileSave',()=>download(JSON.stringify({...deviceProfile.report(),release:STUDIO_RELEASE},null,2),'PoseLab-performance.json','application/json'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)deviceProfile.cancel('Viewport test interrupted by backgrounding.')});
 window.addEventListener('pagehide',()=>deviceProfile.cancel());
 renderer.domElement.addEventListener('webglcontextlost',()=>deviceProfile.cancel('Graphics interrupted. Reload before measuring.'));
 refreshProfile();
 for(const id of ['workspaceProjectName','exportProjectName']){const input=$(id);input.oninput=()=>setProjectName(input.value,input);input.onblur=()=>setProjectName(input.value);input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}}}
 button('workspace',()=>{releaseViewport();if(deviceProfile.active)deviceProfile.cancel('Measurement interrupted by opening Workspace.');refreshOffline();refreshProfile();$('workspaceDialog').showModal()});
 for(const [key,id,label] of [['skin-body','sendSkinBody','Skin Studio'],['cloth','sendClothBody','ClothLab']]){
  button(id,async()=>{
   const status=$('artistHandoffStatus');
   if(ownBusy||captureSession||poseBlendSession||projectOpening||dragging||sliderStart!==null){status.textContent='Finish the current edit before sending.';return}
   if(ownCharacter||attachment){status.textContent='This proof supports original GNM only. Your assembled or Own character remains unchanged.';return}
   releaseViewport();$(id).disabled=true;
   try{const r=await writeArtistSnapshot(key,solver.vOut,projectName||'GNM Body');status.textContent='Character ready in '+label+' · '+new Date(r.savedAt).toLocaleTimeString()+'. Open the workspace and tap Use latest Body Studio character.'}
   catch(e){status.textContent=e.message}finally{$(id).disabled=false}
  });
 }
 button('clearArtistBody',async()=>{const status=$('artistHandoffStatus');try{await Promise.all(['cloth','skin-body'].map(clearArtistSnapshot));status.textContent='Local Body Studio artist snapshots cleared. Current model unchanged.'}catch(e){status.textContent=e.message}});
 for(const [id,path] of [['skinStudioLink','SkinStudio'],['clothLabLink','ClothLab']])$(id).href=new URL(location.pathname.split('/Studio/')[0]+'/'+path+'/',location.origin).href;
 button('closeWorkspace',()=>$('workspaceDialog').close());
 startRecovery({
  signature:()=>[projectName,snapshot(),ownCharacter?.mesh,ownCharacter?.binding,ownCharacter?.alignment,ownCharacter?.bindPose,ownCharacter?.weightRevision,attachmentRevision,hairRevision],
  stable:()=>!ownBusy&&!captureSession&&!poseBlendSession&&!dragging&&sliderStart===null&&headEditStart===null&&!faceUI?.active()&&!bodyUI?.active()&&!pcaUI?.active()&&!projectOpening&&!nomSharing&&!weightPointer,
  serialize:()=>{if(ownCharacter?.multires)return null;const body=ownCharacter?(ownCharacter.mesh.positions.length/3<=100000?serializeOwnProject(ownCharacter,state):null):snapshot();return body===null?null:namedText(hairProjectText(body))},
  restore:async file=>{projectOpening=true;try{await openProjectFile(file);$('workspaceDialog').close()}finally{projectOpening=false}}
 });
}
function bind(){button('groundFeet',toggleGroundFeet);button('directDone',()=>{releaseViewport();stopPca();stopBodyDrag();stopFaceDrag();if(mode!=='orbit'||weightPaint){setMode('orbit');rig.visible=false;press('bones',false);syncGizmo()}renderPanel();dirty=true;clearTimeout(noticeTimer);$('notice').textContent=''});button('frame',()=>frame('angle'));button('front',()=>frame('front'));button('side',()=>frame('side'));button('headView',frameHead);button('anatomyView',()=>{detailColors(!detailColored);refreshPanel()});button('grid',()=>{grid.visible=!grid.visible;press('grid',grid.visible);dirty=true});button('wire',()=>{press('wire',$('wire').getAttribute('aria-pressed')!=='true');updateGuide();dirty=true});button('bones',()=>{releaseViewport();rig.visible=!rig.visible;if(faceDrag)faceRigSaved=rig.visible;if(bodyDrag)bodyRigSaved=rig.visible;if(pcaEnabled())pcaRigSaved=rig.visible;press('bones',rig.visible);syncGizmo();dirty=true});for(let m of ['orbit','fk','ik','freepose','fit'])button(m,()=>setMode(m));button('symmetry',toggleSymmetry);button('handPoints',toggleMitten);$('headStudioLink').href=new URL(location.pathname.split('/Studio/')[0]+'/HeadStudio/',location.origin).href;$('hairLabLink').href=new URL(location.pathname.split('/Studio/')[0]+'/HairLab/',location.origin).href;document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(!ownBusy)goTab(b.dataset.tab,b.dataset.stage||(b.dataset.tab==='detail'?workflowStage:null))});button('chooseGNM',()=>{if(ownCharacter)returnToGNM();else goTab('shape')});button('togglePanel',()=>{const hidden=document.body.classList.toggle('workflow-panel-hidden');press('togglePanel',!hidden);});for(const kind of ['Body','Hands','Face','Skeleton'])button('focus'+kind,()=>workflowFocus(kind.toLowerCase()));button('undo',()=>historyStep('undo'));button('redo',()=>historyStep('redo'));button('save',saveProject);button('open',()=>{releaseViewport();$('projectFile').click()});$('projectFile').onchange=async e=>{try{if(e.target.files[0]){projectOpening=true;await openProjectFile(e.target.files[0])}}catch(e){update();say(e.message)}finally{projectOpening=false;e.target.value=''}};button('export',openExportDialog);button('closeExport',()=>{if($('exportDialog').classList.contains('workflow-inline')){closeInlineExport();renderPanel()}else $('exportDialog').close()});$('exportDialog').addEventListener('cancel',e=>{if(nomSharing)e.preventDefault()});$('exportDialog').addEventListener('close',()=>{if(!$('exportDialog').open){if($('exportDialog').classList.contains('workflow-inline')){closeInlineExport();renderPanel()}preparedNOM=null;preparedInfo=null;refreshPreparedSummary();nomStatus('');clearNativeBlend()}});button('obj',()=>{try{if(ownCharacter?.multires)throw Error('Use full-resolution NOM export.');if(ownCharacter)download(ownOBJ(ownCharacter.mesh,exportPoseVertices(ownCharacter,solver)),outputName(ownName(ownCharacter.mesh,'.obj'),'.obj'),'text/plain');else download(objBytes(solver.vOut,canonicalUV()),outputName('PoseLab-GNM.obj','.obj'),'text/plain');say('OBJ exported')}catch(e){say(e.message)}});$('nomLayer').onchange=()=>{if(attachment&&!$('nomLayer').checked){$('nomPhysique').checked=false;$('nomArtistMix').checked=false;}prepareExportNOM()};$('nomPhysique').onchange=()=>{if($('nomPhysique').checked)$('nomArtistMix').checked=false;if(attachment&&$('nomPhysique').checked)$('nomLayer').checked=true;prepareExportNOM()};$('nomArtistMix').onchange=()=>{if($('nomArtistMix').checked){$('nomPhysique').checked=false;$('nomLayer').checked=true}prepareExportNOM()};$('assemblyMode').onchange=()=>{refreshUVExport();prepareExportNOM()};$('uvMode').onchange=()=>{refreshUVExport();prepareExportNOM()};$('uvInspect').ontoggle=()=>{if($('uvInspect').open)refreshUVExport()};button('uvGuide',saveUVGuide);button('referenceSheet',openSheet);button('closeSheet',()=>$('sheetDialog').close());button('saveSheet',saveReferenceSheet);for(const id of ['sheetBackground','sheetWire','sheetBones'])$(id).onchange=previewSheet;button('glb',saveGLB);button('rigGLB',saveRigGLB);button('nativeBlend',saveNativeBlend);button('artistBase',saveArtistBase);button('nom',savePreparedNOM);button('blenderPackage',async()=>{if(!preparedNOM||nomSharing){nomStatus('Prepare an editable NOM first.');return}try{const n=preparedOutputName().replace(/\.nom$/i,'');await saveBlenderPackage({character:preparedNOM},n+'-Blender.zip');nomStatus('Blender package saved with the selected sculpt layers, original quads and UVs.')}catch(e){nomStatus(e.message)}});button('share',()=>sharePreparedNOM());button('alternateShare',()=>sharePreparedNOM(true));syncHistory()}
(async()=>{try{let [raw,t,extra,mouthBytes,anatomyBytes]=await Promise.all([verifiedModel(),loadTopology(),verifiedPhysique(),checkedBytes(new URL('./assets/mouth-support.json',import.meta.url),'f847fbf81f1b21c5bbe911c63b384ce66d1954cdd501b5dd17a138487b9d3cbd'),checkedBytes(new URL('./assets/anatomy-groups.json',import.meta.url),'28e5a652f278005ff60fb5e8ab4fb765bce701c58bcb6fd7d104c927fd0f3d17')]);anatomyGroups=JSON.parse(new TextDecoder().decode(anatomyBytes));topology=t;solver=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));solver.raw.physique.mouth=buildMouthControl(solver,JSON.parse(new TextDecoder().decode(mouthBytes)));state=newState(solver);photoUI=createPhotoUI({fit:matchPhoto,say});performanceUI=createPerformanceUI({begin:beginCapture,sample:sampleCapture,finish:finishCapture,prepareFace:b=>buildFaceFit(solver,state,b),neutralFace:o=>calibrateFace(solver,state,o),say});ownUI=createOwnUI({get:()=>ownCharacter,busy:()=>ownBusy,joints:()=>solver.jointNames,selected:()=>selected,importFile:f=>loadOwn(()=>importOwnFile(f)),multiresOpen:loadMultires,multiresExport:openExportDialog,artistBase:saveArtistBase,canArtistBase:()=>!ownCharacter&&!attachment,example:exampleOwn,indexedExample:exampleIndexedArtist,guide:v=>{if(ownCharacter){ownCharacter.guide=v;updateGuide();update()}},align:alignOwn,pose:setGuidePose,wrists:estimateWrists,autoPose:()=>autoFitPosedOwn(false),autoProportions:()=>autoFitPosedOwn(true),indexedCompatible:indexedOwnCompatible,indexedOrderCandidate:ownOrderCandidate,indexReason:()=>artistIndexReason(ownCharacter?.mesh,topology),restoreIndexedOrder:restoreOwnIndexedOrder,artistBlendSession:()=>artistBlendSession,paletteOpen:loadPaletteFile,paletteSave:savePaletteFile,artistLayers:exportArtistMix,artistRoundtrip:exportArtistRoundtrip,beginArtistBlend,artistStrength:setArtistStrength,artistTarget:loadArtistTarget,artistNeutral:resetArtistNeutral,artistPhotoFit:fitArtistPhotos,artistThird:f=>loadArtistTarget(f,true),artistThirdSample:addArtistSample,artistThirdRemove:removeArtistThird,artistThirdStrength:setThirdStrength,finishArtistBlend,indexedFit:fitIndexedOwn,indexedBind:bindIndexedOwn,bind:bindOwn,accept:acceptBinding,cancel:cancelOwnWork,restoreBind,unbind:unbindOwn,returnToGNM,weightView:setWeightsView,weightPaint:()=>weightPaint,toggleWeightPaint,weightMirror:()=>weightMirrorActive(),toggleWeightMirror,brushSettings,select,fitMode:()=>mode==='fit',enterFit:()=>setMode(mode==='fit'?'orbit':'fit'),fitMirror:()=>fitSymmetry,toggleFitMirror,fitWholeHand:()=>fitWholeHand,isFitHand:j=>isFitHand(solver,j),toggleFitHand,resetFit:resetFitted,nodePosition:j=>j>=0?vectorAt(solver.worldT,j).toArray():null});createScene();bind();renderPanel();setupWorkspace();$('loading').hidden=true;$('modelInfo').textContent='37,105 vertices · 37,000 quads';deviceProfile.markStartup(performance.now(),/\/offline\/P\d+\.\d+\//.test(location.pathname));document.body.dataset.ready='true';}catch(e){console.error(e);$('loading').replaceChildren();let h=document.createElement('strong'),p=document.createElement('p'),b=panelButton('Retry',()=>location.reload());h.textContent='Cannot open GNM Studio';p.textContent=e.message;$('loading').append(h,p,b)}})();
