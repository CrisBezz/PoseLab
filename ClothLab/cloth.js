import {importedGarment,placedGarment,garmentBounds,garmentClearance,triangulatedView,IMPORT_LIMITS} from './imported-garment.js?v=BL4.0';
import {mountBoxLabMaterialSet} from './material-set-ui.js?v=C11.0';
import {localGrab} from './grab.js?v=C8.0';
import {bodyTree,penetrationReport} from './diagnostics.js?v=C8.0';
import {checkPNG,materialExport} from './materials.js?v=C8.0';
import * as T from '../Studio/vendor/three.module.js';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js?v=P7.1';
import {download} from '../Studio/export.js?v=P6.0';
import {readArtistSnapshot} from '../Studio/artist-workspace-handoff.js?v=P64.0';
import {poseDelta} from './pose-fit.js?v=C10.0';
import {neutralGeometry} from './engine.js?v=C8.0';
import {checkedBody,garmentExports,bodyOffset} from './geometry.js?v=C8.0';
import {CUSTOM_NAME,ROLES,ROLE_BOX,blankPattern,customCopy,roleAllowed,rectanglePoints,mirrorHalf,addPanel,removePanel,duplicatePanel,vertices,seamLength,segmentLength,relation,editPoint,editCurve,matchSeam,setSeamLength} from './pattern-author.js?v=C9.0';
import {clone,patternWithSettings,pathD,seamOptions,pairSeams,movePoint,portablePattern,GARMENTS,sleeveCuffMm,isShirt,isSkirt,isFitted} from './pattern.js?v=C11.0';
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',status=x=>{$('status').textContent=x};
let importSource=null,importHistory=[],importPreview=null,pendingImportFit=null,importSerial=0;
let pendingPattern=null;let gnm,positions,sourceLabel='Neutral GNM',patterns,fabrics=[],base,kind='tshirt-fitted',worker,pendingId=0,ready=false,running=false,result=null,history=[],drag=null,playing=false,playStart=0,frameIndex=-1,dirty=true,disposed=false;
let selectedEdge=null,selectedPanel=null,drawing=null,posedSource=false;
const on=id=>$(id).getAttribute('aria-pressed')==='true',authorOpts=()=>({symmetry:on('symmetry'),linked:on('link-lengths')}),sizeApplied=()=>+ $('width').value===100&&+ $('length').value===100&&+ $('cuff').value===100;
const customSkirt=()=>kind==='custom'&&base?.pieces.some(p=>p.id.startsWith('skirt'));
const colors=['#92d5bc','#e9b78d','#91b9e8','#e1a6d2','#ceb9ef','#dcdc83'];
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.01,40),renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;$('viewport').append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.minDistance=.25;orbit.maxDistance=10;orbit.touches.ONE=T.TOUCH.ROTATE;orbit.touches.TWO=T.TOUCH.DOLLY_PAN;orbit.addEventListener('change',()=>dirty=true);
scene.add(new T.HemisphereLight(0xe9f1ff,0x786c60,1.65));
for(const [c,p,v] of [[0xfff0db,2.2,[2,3,3]],[0xc4ddff,1.2,[-2,1,2]],[0xffffff,1.5,[0,3,-3]]]){const l=new T.DirectionalLight(c,p);l.position.set(...v);scene.add(l)}
const grid=new T.GridHelper(4,40,0x68717e,0x3b4753);scene.add(grid);
let bodyMesh,clothMesh,marks,finishedView=false,activeMaps={},materialTicket=0,activeMapFactors=null,boxlabMaps;
let grabState=null,grabTree=null,grabEdit=null,grabHistory=[];
const bodyMaterial=new T.MeshStandardMaterial({color:0x929ca9,roughness:.76,metalness:0,side:T.DoubleSide});
let clothMaterial=new T.MeshStandardMaterial({color:0x9fd8c3,roughness:.85,metalness:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const markMaterial=new T.PointsMaterial({color:0xff5144,size:.012,sizeAttenuation:true,depthTest:false});
function clearMesh(m){if(m){scene.remove(m);m.geometry.dispose()}}
function setBody(v,label){
 const garment=result?.imported?chosenMesh():null;
 const b=checkedBody(v,gnm.indices);positions=v.slice();sourceLabel=label;const d=poseDelta(positions,gnm.positions,bodyOffset(positions,gnm.positions));posedSource=d.rms>.025||d.max>.08;if(posedSource)$('finish-seams').checked=true;clearMesh(bodyMesh);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setIndex(new T.BufferAttribute(gnm.indices,1));g.computeVertexNormals();bodyMesh=new T.Mesh(g,bodyMaterial);scene.add(bodyMesh);grid.position.y=b.lo[1];dirty=true;
 $('body-label').textContent=label+' · GNM v4';$('body-info').textContent='37,105 vertices · 72,464 collider triangles · current extent '+(b.span[1]*100).toFixed(1)+' cm (no scaling)';
 if(garment){importPreview=null;resetPlacementControls();showImported(garment,garmentClearance(garment,positions,gnm.indices),{preserveMaps:true});}else invalidate();frame('angle');
}
function frame(view='angle'){
 if(grabState)cancelGrab();if(!bodyMesh)return;const b=new T.Box3().setFromBufferAttribute(bodyMesh.geometry.attributes.position),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3()),d=Math.max(s.y,s.x/Math.max(camera.aspect,.5),.6)*.64/Math.tan(T.MathUtils.degToRad(camera.fov/2));orbit.target.copy(c);camera.position.copy(c).add(view==='side'?new T.Vector3(d,0,0):view==='front'?new T.Vector3(0,0,d):new T.Vector3(d*.58,.025,d*.82));orbit.update();dirty=true;
}
function renderResize(){const w=$('viewport').clientWidth,h=$('viewport').clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);dirty=true}
new ResizeObserver(renderResize).observe($('viewport'));
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();status('Graphics context lost. Reload ClothLab.');});
function stopReplay(){playing=false;$('play').textContent='Replay drape'}
function renderedGeometry(mesh,positions){
 mesh=triangulatedView(mesh);
 const geo=new T.BufferGeometry(),flat=new Float32Array(mesh.faceIndices.length*3),uv=new Float32Array(mesh.faceIndices.length*2);
 for(let i=0;i<mesh.faceIndices.length;i++){flat.set(positions.subarray(mesh.faceIndices[i]*3,mesh.faceIndices[i]*3+3),i*3);if(mesh.uvIndices[i]>=0)uv.set(mesh.uvs.subarray(mesh.uvIndices[i]*2,mesh.uvIndices[i]*2+2),i*2);}
 // Compute normals on the welded position topology before splitting UV corners.
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions.slice(),3));g.setIndex(new T.BufferAttribute(mesh.faceIndices,1));g.computeVertexNormals();const normals=new Float32Array(flat.length);for(let i=0;i<mesh.faceIndices.length;i++)normals.set(g.attributes.normal.array.subarray(mesh.faceIndices[i]*3,mesh.faceIndices[i]*3+3),i*3);g.dispose();
 geo.setAttribute('position',new T.BufferAttribute(flat,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('normal',new T.BufferAttribute(normals,3));return geo;
}
function chosenMesh(){if(result?.imported)return grabEdit?.mesh||result.mesh;return $('finish-seams').checked&&result?.finish?.mesh&&result.finish.closed.length?(grabEdit?.mesh||result.finish.mesh):result.mesh}
function chosenDiag(mesh){return mesh===grabEdit?.mesh?grabEdit.diagnostic:!result.imported&&mesh!==result.mesh?result.finish.diagnostic:result.diagnostic}
function updateFrame(index){
 if(!result||!clothMesh||index<0||index>=result.frames.length)return;
 frameIndex=index;const last=index===result.frames.length-1,mesh=last?chosenMesh():result.mesh;
 clothMesh.geometry.dispose();clothMesh.geometry=renderedGeometry(mesh,last?mesh.positions:result.frames[index].positions);
 finishedView=mesh!==result.mesh;const diag=chosenDiag(mesh);
 if(marks){marks.geometry.dispose();marks.geometry=new T.BufferGeometry();marks.geometry.setAttribute('position',new T.BufferAttribute(diag.points,3));marks.visible=$('inspect').getAttribute('aria-pressed')==='true'&&last;}dirty=true;
}
function draw(now){if(disposed)return;requestAnimationFrame(draw);orbit.update();if(playing&&result){
 const index=Math.min(result.frames.length-1,Math.floor((now-playStart)/130));if(index!==frameIndex)updateFrame(index);
 if(index===result.frames.length-1)stopReplay();
 }if(grabState)advanceGrab();if(dirty){renderer.render(scene,camera);dirty=false;}}
requestAnimationFrame(draw);
function applyFabric(){const f=fabrics.find(x=>x.id===$('fabric').value);if(!f)return;clothMaterial.color.setRGB(...f.base_color);clothMaterial.roughness=f.roughness;dirty=true;$('fabric-info').textContent=f.description+' · '+f.density_g_m2+' g/m²';$('fabric-physics').textContent='Solver coefficients · stretch '+f.stretch+' · bend '+f.bend+' · shear '+f.shear;}
function refreshMaps(){const ticket=++materialTicket;applyFabric();clothMaterial.normalScale.set(activeMapFactors?.normal??1,activeMapFactors?.normal??1);if(activeMapFactors)clothMaterial.roughness=activeMapFactors.roughness;for(const k of ['map','normalMap','roughnessMap']){clothMaterial[k]?.dispose();clothMaterial[k]=null}const slots={color:'map',normal:'normalMap',roughness:'roughnessMap'};
 for(const [k,bytes] of Object.entries(activeMaps)){if(!bytes)continue;const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));new T.TextureLoader().load(url,tx=>{URL.revokeObjectURL(url);if(ticket!==materialTicket){tx.dispose();return;}tx.colorSpace=k==='color'?T.SRGBColorSpace:T.NoColorSpace;clothMaterial[slots[k]]=tx;if(k==='color')clothMaterial.color.setRGB(1,1,1);if(k==='roughness')clothMaterial.roughness=activeMapFactors?.roughness??1;clothMaterial.needsUpdate=true;dirty=true;},undefined,()=>URL.revokeObjectURL(url));}
 clothMaterial.needsUpdate=true;dirty=true;$('map-status').textContent=(Object.keys(activeMaps).join(', ')||'Flat fabric')+(activeMapFactors?' · roughness '+Math.round(activeMapFactors.roughness*100)+'% / normal '+Math.round(activeMapFactors.normal*100)+'%':'');
}
function showResult(r){
 stopReplay();clearMesh(clothMesh);clearMesh(marks);result=r;grabEdit=null;grabHistory=[];grabTree=null;setGrabMode(false);const mesh=chosenMesh();clothMesh=new T.Mesh(renderedGeometry(mesh,mesh.positions),clothMaterial);scene.add(clothMesh);
 marks=new T.Points(new T.BufferGeometry(),markMaterial);scene.add(marks);frameIndex=r.frames.length-1;activeMaps=r.material?{color:r.material}:{};activeMapFactors=null;boxlabMaps?.clear();refreshMaps();updateFrame(frameIndex);showMetrics(r);dirty=true;syncControls();status(r.finish.skipped.length&&$('finish-seams').checked?'Drape complete · '+r.finish.closed.length+'/'+(r.finish.closed.length+r.finish.skipped.length)+' sewn; remaining seams stay open. Try Fine mesh or adjust fit.':'Drape complete · inspect the fit, then export or adjust the pattern.');
}
function showMetrics(r){
 const m=$('metric-list');m.replaceChildren();const add=(name,value)=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;m.append(dt,dd);};
 const mesh=chosenMesh();
 if(r.imported){const tri=triangulatedView(mesh),diag=chosenDiag(mesh);add('Imported garment',mesh.name);add('Source polygons',mesh.positions.length/3+' verts / '+(mesh.faceOffsets.length-1)+' faces');add('Evaluated triangles',String(tri.faceIndices.length/3));add('UV corners',mesh.completeUV?String(mesh.uvIndices.length)+' · preserved':'No source UVs');add('Body depth samples',diag.inside+' / '+diag.total);add('Max estimated penetration',diag.deepestMm.toFixed(2)+' mm');if(r.importStats){const q=r.importStats;add(q.mode==='pose'?'Guarded pose transfer':'Bounded contact correction',q.before+' → '+q.after+' samples');add('Mean edge error',(q.meanEdgeError*100).toFixed(1)+'%');add('Maximum movement',q.maxMoveMm.toFixed(1)+' mm');}if(mesh===grabEdit?.mesh){add('Local grab',grabEdit.stats.active+' particles · '+grabEdit.stats.meanMs.toFixed(1)+' ms / step');add('Dense contact check',grabEdit.stats.denseSamples+' samples');}$('metrics').hidden=false;$('fit-warning').textContent=diag.inside?'Imported geometry has sampled body contact. Adjust placement or try a guarded fit. No sewing or collision-free guarantee.':'No sampled deep contact. Inspect visually; imported geometry is not a sewn pattern or continuous collision proof.';return;}
 if(r.poseFit){add('Pose-aware fit',r.poseFit.method);if(r.poseFit.corrections?.length)add('Final contact correction',r.poseFit.corrections.map(c=>c.before+' → '+c.after+' samples').join(', '));}add('Cloth mesh',mesh.positions.length/3+' verts / '+mesh.faceIndices.length/3+' tris');add('Seam finish',r.finish.closed.length+' closed / '+r.finish.skipped.length+' left open');add('Welded vertices',String(mesh!==r.mesh?r.finish.merged:0));if(r.finish.refined?.length)add('Seam refinement',r.finish.refined.length+' repaired, '+r.finish.maxMoveMm.toFixed(2)+' mm max weld move');if(r.finish.winding?.flipped)add('Face orientation',r.finish.winding.flipped+' faces corrected');if(r.finish.fairing){add('Sleeve fairing',r.finish.fairing.before.mean.toFixed(0)+'° → '+r.finish.fairing.after.mean.toFixed(0)+'° mean seam bend');add('Local cloth crossings',r.finish.fairing.crossingsBefore+' → '+r.finish.fairing.crossingsAfter+' local pairs');}else if(r.finish.fairingRefusal)add('Sleeve fairing','Not applied · original weld retained');if(mesh===grabEdit?.mesh)add('Local grab',grabEdit.stats.active+' particles · '+grabEdit.stats.meanMs.toFixed(1)+' ms / step');if(mesh===grabEdit?.mesh)add('Dense contact check',grabEdit.stats.denseSamples+' samples');add('Sewing constraints',String(r.summary.stitch_constraint_count));add('Max seam gap (solver)',r.summary.stitch_gap_max_mm.toFixed(2)+' mm');add('Mean stretch error (solver)',(r.summary.stretch_error_mean_ratio*100).toFixed(1)+'%');add('Waist pins',String(r.summary.pinned_particle_count));const diag=chosenDiag(mesh);add('Body depth samples',diag.inside+' / '+diag.total);add('Max estimated penetration',diag.deepestMm.toFixed(2)+' mm');add('Fabric mass',(r.summary.fabric_mass_kg*1000).toFixed(1)+' g');add('Self-contact pairs (solver)',String(r.selfContacts));add('Solver iterations',String(r.iterations??12));add('Physics substeps',String(r.substeps??1));add('Physics calculation',(r.solveMs/1000).toFixed(2)+' s');
 $('metrics').hidden=false;const warning=diag.inside>0||r.summary.stitch_gap_max_mm>5||r.finish.skipped.length>0||!!r.finish.fairingRefusal;
 $('fit-warning').textContent=warning?'Fit needs review. Clearance shows red sampled locations deeper than 1 mm; large seam gaps or crossing folds may remain. This is a static beta result, not collision-free certification.':'Sampled body clearance and sewing look encouraging. Inspect visually; sampled clearance is not continuous collision certification.';
}
function invalidate(){stopReplay();cancelGrab();setGrabMode(false);grabEdit=null;grabHistory=[];grabTree=null;result=null;activeMapFactors=null;boxlabMaps?.clear();clearMesh(clothMesh);clothMesh=null;clearMesh(marks);marks=null;$('metrics').hidden=true;dirty=true;syncControls()}
function settings(){return {width:+$('width').value/100,length:+$('length').value/100,cuff:isShirt(kind)?+$('cuff').value/100:1,settle:$('settle-quality').value,waistPins:$('waist').checked,fabric:$('fabric').value,print:$('print').value,spacing:+$('spacing').value,steps:+$('steps').value}}
function resetPlacementControls(){for(const [id,v] of [['import-scale',100],['import-rotation',0],['import-x',0],['import-y',0],['import-z',0]])$(id).value=v;$('import-scale-value').textContent='100%';$('import-rotation-value').textContent='0°';}
function showImported(mesh,diagnostic,{preserveMaps=false,stats=null}={}){
 stopReplay();cancelGrab();setGrabMode(false);clearMesh(clothMesh);clearMesh(marks);grabEdit=null;grabHistory=[];grabTree=null;importPreview=null;
 result={imported:true,mesh,diagnostic,importStats:stats,frames:[{positions:mesh.positions}],finish:{pins:[]},material:null};
 clothMesh=new T.Mesh(renderedGeometry(mesh,mesh.positions),clothMaterial);scene.add(clothMesh);marks=new T.Points(new T.BufferGeometry(),markMaterial);scene.add(marks);frameIndex=0;
 if(!preserveMaps){activeMaps={};activeMapFactors=null;boxlabMaps?.clear();}
 refreshMaps();updateFrame(0);showMetrics(result);resetPlacementControls();dirty=true;syncControls();
}
function importCommit(mesh,diagnostic,stats=null){
 importHistory.push({mesh:chosenMesh(),stats:result.importStats});if(importHistory.length>10)importHistory.shift();
 showImported(mesh,diagnostic,{preserveMaps:true,stats});
}
function importPlacement(){
 if(!result?.imported||running||grabState)return;
 try{setGrabMode(false);const candidate=placedGarment(chosenMesh(),{scale:+$('import-scale').value/100,rotation:+$('import-rotation').value,x:+$('import-x').value/100,y:+$('import-y').value/100,z:+$('import-z').value/100});$('import-scale-value').textContent=$('import-scale').value+'%';$('import-rotation-value').textContent=$('import-rotation').value+'°';importPreview=candidate;clothMesh.geometry.dispose();clothMesh.geometry=renderedGeometry(candidate,candidate.positions);marks.visible=false;dirty=true;syncControls();status('Placement preview · Apply to check clearance or Cancel.');}catch(e){status(e.message)}
}
function cancelImportPreview(){if(!importPreview)return;importPreview=null;resetPlacementControls();updateFrame(0);syncControls();status('Placement preview cancelled.');}
function importFit(mode){
 if(!result?.imported||running||grabState||importPreview)return;
 if(mode==='pose'&&(!$('import-neutral-confirm').checked||!posedSource)){status('Load a posed Body Studio character and confirm the garment is aligned around neutral GNM.');return;}
 setGrabMode(false);pendingImportFit={mesh:chosenMesh(),mode};running=true;syncControls();status(mode==='pose'?'Guarded neutral-to-pose placement against the current GNM…':'Checking actual body contact and relaxing small inward intersections…');
 worker.postMessage({id:++pendingId,method:'import-fit',payload:{mesh:pendingImportFit.mesh,positions:positions.slice(),indices:gnm.indices.slice(),neutral:gnm.positions.slice(),mode}});
}
$('import-garment').onclick=()=>$('import-garment-file').click();
$('import-garment-file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||!ready||running||grabState||importPreview)return;
 const token=++importSerial;running=true;syncControls();status('Reading source garment geometry…');
 try{if(file.size>IMPORT_LIMITS.bytes)throw Error('Garment file exceeds 16 MiB.');const bytes=new Uint8Array(await file.arrayBuffer());if(token!==importSerial)return;const mesh=importedGarment(bytes,file.name,$('import-units').value),diag=garmentClearance(mesh,positions,gnm.indices);
 importSource=mesh;importHistory=[];$('import-neutral-confirm').checked=false;running=false;setPatternVisible(false);$('import-garment-controls').open=true;showImported(mesh,diag);frame('angle');status('Garment imported · original polygon/UV data retained. Place it around the current body; source material maps are not loaded.');
 }catch(err){if(token===importSerial){running=false;syncControls();status(err.message);}}
};
for(const id of ['import-scale','import-rotation','import-x','import-y','import-z'])$(id).oninput=importPlacement;
$('import-place').onclick=()=>{if(!importPreview||running)return;try{const m=importPreview,d=garmentClearance(m,positions,gnm.indices);importCommit(m,d);status('Placement applied · '+d.inside+' sampled contact locations.');}catch(e){status(e.message)}};
$('import-cancel').onclick=cancelImportPreview;
$('import-neutral-confirm').onchange=syncControls;$('import-fit').onclick=()=>importFit('contact');$('import-pose-fit').onclick=()=>importFit('pose');
$('import-undo').onclick=()=>{if(!importHistory.length||running||grabState||importPreview)return;const p=importHistory.pop();showImported(p.mesh,garmentClearance(p.mesh,positions,gnm.indices),{preserveMaps:true,stats:p.stats});status('Previous imported garment restored.');};
$('import-reset').onclick=()=>{if(!importSource||running||grabState||importPreview)return;importCommit(importSource,garmentClearance(importSource,positions,gnm.indices));status('Original imported geometry restored.');};
$('back-pattern').onclick=()=>{if(running||grabState||importPreview)return;importSource=null;importHistory=[];$('finish-seams').checked=posedSource||isFitted(kind)||kind==='custom';invalidate();renderPattern();status('Returned to the existing pattern; garment drafting unchanged.');};
function syncControls(){
 const busy=running||!!grabState;
 for(const id of ['garment','width','length','cuff','fabric','spacing','steps','settle-quality','waist','print','use-body','neutral','reset-pattern','reset-drape','apply-size','edit-pattern','save-pattern','open-pattern','remove-choice','remove-seam','seam-a','seam-b','sew','reverse-seam'])$(id).disabled=!ready||busy;
 $('run').disabled=!ready||busy||!!drawing||!positions||!base||!base.pieces.length;$('cancel').disabled=!running;$('undo-pattern').disabled=busy||!history.length;
 for(const id of ['play','final','reset-drape','export-obj','export-glb','export-nom','finish-seams','color-file','normal-file','roughness-file','reset-maps'])$(id).disabled=busy||!result;
 $('grab-mode').disabled=busy||!result||!result.finish.mesh||result.finish.skipped.length>0;
 $('grab-undo').disabled=busy||!grabHistory.length;
 $('grab-reset').disabled=busy||!grabEdit;
 $('grab-cancel').disabled=!grabState;
 $('grab-radius').disabled=busy||!result;
 $('grab-hold').disabled=busy||!result;
 $('width-value').textContent=$('width').value+'%';$('length-value').textContent=$('length').value+'%';$('waist-row').hidden=!isSkirt(kind)&&!customSkirt();$('cuff-row').hidden=!isShirt(kind);$('placement-note').textContent=isFitted(kind)?'Fine 25 mm recommended. Standing garments use the original fit; posed bodies use pose-aware placement and a physical settle.':'Fine mesh recommended; pose-aware fit uses the exact body collider.';if(base&&isShirt(kind))$('cuff-value').textContent=(sleeveCuffMm(base)*(+$('width').value/100)*(+$('cuff').value/100)/10).toFixed(1)+' cm';
 $('apply-size').disabled=!ready||running||(+ $('width').value===100&&+ $('length').value===100&&+ $('cuff').value===100);
 const imported=!!result?.imported,preview=!!importPreview;
 $('import-garment').disabled=!ready||busy||preview;$('import-units').disabled=busy||preview;if(preview){$('use-body').disabled=true;$('neutral').disabled=true;}
 $('import-placement').hidden=!imported;$('pattern-card').hidden=imported;
 $('pattern-toggle').disabled=imported||busy;
 if(imported){const m=chosenMesh(),b=garmentBounds(m.positions),canFit=m.positions.length/3<=IMPORT_LIMITS.fitVertices&&triangulatedView(m).faceIndices.length/3<=IMPORT_LIMITS.fitTriangles;
 $('import-info').textContent=m.name+' · '+m.format+' · '+b.span.map(v=>(v*100).toFixed(1)).join(' × ')+' cm';
 $('placement-note').textContent='Imported geometry has no 2D sewing pattern. Use placement, guarded fit and local Grab instead of Run drape.';
 $('fabric-physics').textContent='Imported garment · fabric colour preview only';
 for(const id of ['run','play','final','reset-drape','finish-seams','spacing','steps','settle-quality','print'])$(id).disabled=true;
 $('grab-mode').disabled=busy||preview;$('grab-undo').disabled=busy||preview||!grabHistory.length;$('grab-reset').disabled=busy||preview||!grabEdit;
 for(const id of ['import-scale','import-rotation','import-x','import-y','import-z'])$(id).disabled=busy;
 $('import-place').disabled=$('import-cancel').disabled=busy||!preview;
 $('import-fit').disabled=busy||preview||!canFit||!chosenDiag(m).inside;
 $('import-pose-fit').disabled=busy||preview||!canFit||!posedSource||!$('import-neutral-confirm').checked;
 $('import-neutral-confirm').disabled=busy||preview;$('import-undo').disabled=busy||preview||!importHistory.length;$('import-reset').disabled=$('back-pattern').disabled=busy||preview;
 for(const id of ['export-obj','export-glb','export-nom'])$(id).disabled=busy||preview;
 for(const id of ['color-file','normal-file','roughness-file','reset-maps'])$(id).disabled=busy||preview||!m.completeUV;
 }
 boxlabMaps?.sync();syncAuthorControls(busy);
}
function remember(){if(base){history.push({base:clone(base),kind,weld:$('finish-seams').checked,waist:$('waist').checked,width:$('width').value,length:$('length').value,cuff:$('cuff').value});if(history.length>25)history.shift();}}
function selectStarter(value){kind=value;base=clone(patterns[value]);history=[];selectedEdge=null;selectedPanel=null;drawing=null;$('author-controls').open=kind==='custom';$('finish-seams').checked=posedSource||isFitted(kind)||kind==='custom';$('width').value=100;$('length').value=100;$('cuff').value=100;$('waist').checked=true;invalidate();renderPattern();syncControls();status(GARMENTS[kind]+' selected. Edit pattern or Run drape.')}
function setPatternVisible(visible){$('pattern-pane').hidden=!visible;$('stage').classList.toggle('pattern-open',visible);$('pattern-toggle').setAttribute('aria-pressed',String(visible));if(!visible){drawing=null;$('stage').classList.remove('pattern-full');$('full-pattern').setAttribute('aria-pressed','false');}if(visible)renderPattern();else syncControls();dirty=true;}
function element(name,attrs={},parent){const e=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(parent)parent.append(e);return e;}
function rebuildSeams(){
 if(!base)return;const occupied=new Set(base.sewing.flatMap(s=>[s.a,s.b].map(x=>x.piece+'|'+x.seam)));
 const labels=seamOptions(base),open=labels.filter(x=>!occupied.has(x.value));
 for(const id of ['seam-a','seam-b']){const sel=$(id),v=sel.value;sel.replaceChildren(new Option('Choose free seam',''));for(const option of open)sel.add(new Option(option.label+' · '+seamLength(patternWithSettings(base,settings()),option.value).toFixed(1)+' mm',option.value));if(open.some(x=>x.value===v))sel.value=v;}
 const r=$('remove-choice'),v=r.value;r.replaceChildren(...base.sewing.map(x=>new Option(x.name||x.id,x.id)));if(base.sewing.some(x=>x.id===v))r.value=v;
 $('seam-count').textContent=base.pieces.length+' panels · '+base.sewing.length+' sewn connections · '+open.length+' free edges.';
}
function chosenEdge(p=base){
 if(!selectedEdge||!p)return null;const q=p.pieces.find(x=>x.id===selectedEdge.id),seg=q?.outline.segments[selectedEdge.i];if(!seg)return null;const line=q.seam_lines.find(l=>l.segment_ids.includes(seg.id)),ref=line?q.id+'|'+line.id:null;return {q,seg,line,ref,i:selectedEdge.i};
}
function syncAuthorControls(busy=running||!!grabState){
 if(!base)return;const enabled=ready&&!busy&&!drawing&&sizeApplied(),sel=chosenEdge();
 for(const id of ['symmetry','link-lengths','snap-pattern','custom-copy','blank-pattern','panel-role','panel-width','panel-height','selected-panel','add-rectangle','draw-outline','draw-half','copy-panel','mirror-panel','delete-panel','curve-edge','straight-edge','edge-as-seam','first-edge','second-edge','match-length','edge-length','set-edge-length'])$(id).disabled=!enabled;
 const role=$('panel-role').value,allow=roleAllowed(base,role);for(const id of ['add-rectangle','draw-outline'])$(id).disabled=!enabled||!allow;$('draw-half').disabled=!enabled||!allow||role.startsWith('sleeve');
 for(const id of ['copy-panel','mirror-panel'])$(id).disabled=!enabled||!allow||!selectedPanel;
 $('delete-panel').disabled=!enabled||!selectedPanel;
 $('curve-edge').disabled=!enabled||!sel||sel.seg.kind!=='line';
 $('straight-edge').disabled=!enabled||!sel||sel.seg.kind==='line';
 $('edge-as-seam').disabled=!enabled||!sel||!!sel.ref;
 const rel=sel?.ref?relation(base,sel.ref):null;
 $('first-edge').disabled=$('second-edge').disabled=!enabled||!sel?.ref||!!rel;
 $('match-length').disabled=!enabled||!rel;$('set-edge-length').disabled=$('edge-length').disabled=!enabled||!sel?.ref;
 $('snap-pattern').disabled=!ready||busy;$('draw-actions').hidden=!drawing;$('finish-outline').disabled=!drawing||drawing.points.length<3;$('draw-undo').disabled=!drawing||!drawing.points.length;
}
function syncSelection(){
 if(!base)return;const panel=$('selected-panel');if(!base.pieces.some(x=>x.id===selectedPanel))selectedPanel=base.pieces[0]?.id||null;
 panel.replaceChildren(...base.pieces.map(p=>new Option(p.name,p.id)));panel.value=selectedPanel||'';
 const list=$('panel-role'),current=list.value,roles=Object.entries(ROLES).filter(([k])=>roleAllowed(base,k));
 list.replaceChildren(...(roles.length?roles.map(([k,label])=>new Option(label,k)):[new Option('All placements occupied','')]));if(roles.some(([k])=>k===current))list.value=current;
 if(!roles.some(([k])=>k===current))setPanelDimensions();
 const sel=chosenEdge(patternWithSettings(base,settings()));if(!sel){$('edge-info').textContent='Tap an edge in 2D to inspect its actual curve length.';$('edge-length').value='';}
 else{const r=sel.ref?relation(base,sel.ref):null,len=sel.ref?seamLength(patternWithSettings(base,settings()),sel.ref):segmentLength(sel.q,sel.i),other=r?seamLength(patternWithSettings(base,settings()),r.other):null;$('edge-info').textContent=sel.q.name+' · '+(sel.line?.name||sel.seg.id)+': '+len.toFixed(2)+' mm'+(r?' / sewn mate '+other.toFixed(2)+' mm (difference '+(len-other).toFixed(2)+' mm)':' · free edge');if(document.activeElement!==$('edge-length'))$('edge-length').value=len.toFixed(2);}
 syncAuthorControls();
}
function setPanelDimensions(){const b=ROLE_BOX[$('panel-role').value];if(b){$('panel-width').value=b[2]-b[0];$('panel-height').value=b[3]-b[1];}}
function drawPreview(svg){
 const {role,points}=drawing,b=ROLE_BOX[role],pad=65;svg.setAttribute('viewBox',[b[0]-pad,-b[3]-pad,b[2]-b[0]+pad*2,b[3]-b[1]+pad*2].join(' '));
 const root=element('g',{transform:'scale(1 -1)'},svg);
 element('rect',{x:b[0],y:b[1],width:b[2]-b[0],height:b[3]-b[1],fill:'#24323d',stroke:'#536a79','stroke-dasharray':'8 5','vector-effect':'non-scaling-stroke'},root);
 for(const axis of [0,1]){const mid=(b[axis]+b[axis+2])/2,a=axis===0?[mid,b[1]]:[b[0],mid],z=axis===0?[mid,b[3]]:[b[2],mid];element('line',{x1:a[0],y1:a[1],x2:z[0],y2:z[1],stroke:'#6b7d8b','stroke-dasharray':'5 5','vector-effect':'non-scaling-stroke'},root);}
 if(points.length){let preview=points;if(drawing.half&&points.length>=3)try{preview=mirrorHalf(role,points)}catch{}element('polyline',{points:[...preview,...(preview.length>2?[preview[0]]:[])].map(p=>p.join(',')).join(' '),stroke:'#94ddc5','stroke-width':2,'vector-effect':'non-scaling-stroke',fill:points.length>2?'#94ddc522':'none'},root);for(const p of points)element('circle',{cx:p[0],cy:p[1],r:9,fill:'#ddfff1',stroke:'#739d8c','vector-effect':'non-scaling-stroke'},root);}
 $('pattern-hint').textContent='Drawing '+ROLES[role]+' · '+(drawing.half?'tap a centreline start, one side only, then finish on centreline. Close reflects the other half.':'tap 3–32 points in millimetre layout; Close outline to create the actual panel.')+' '+points.length+' points.';syncAuthorControls();
}
function renderPattern(){
 if(!base)return;const svg=$('pattern-view');svg.replaceChildren();if(drawing){drawPreview(svg);return;}
 const p=patternWithSettings(base,settings()),all=p.pieces.flatMap(o=>[o.outline.start,...o.outline.segments.flatMap(x=>[x.to,...(x.c1?[x.c1]:[]),...(x.c2?[x.c2]:[])])]);
 if(!all.length){svg.setAttribute('viewBox','0 0 560 600');const msg=element('text',{x:280,y:300,'text-anchor':'middle',fill:'#afc3cf','font-size':18},svg);msg.textContent='Add or draw your first panel →';$('pattern-hint').textContent='Choose panel placement in Design your own pattern.';rebuildSeams();syncSelection();syncControls();return;}
 const lo=[Math.min(...all.map(x=>x[0])),Math.min(...all.map(x=>x[1]))],hi=[Math.max(...all.map(x=>x[0])),Math.max(...all.map(x=>x[1]))],pad=60;
 if(!drag)svg.setAttribute('viewBox',[lo[0]-pad,-hi[1]-pad,hi[0]-lo[0]+pad*2,hi[1]-lo[1]+pad*2].join(' '));
 const root=element('g',{transform:'scale(1 -1)'},svg),outlines=element('g',{},root),seamLayer=element('g',{},root),edgeHits=element('g',{},root),handles=element('g',{},root),canDrag=sizeApplied()&&!running,selectedHandles=[],selectedHits=[];
 const palette=new Map();p.sewing.forEach((s,i)=>[s.a,s.b].forEach(x=>palette.set(x.piece+'|'+x.seam,colors[i%colors.length])));
 for(const [i,part] of p.pieces.entries()){
  element('path',{d:pathD(part.outline),fill:colors[i%colors.length]+(selectedPanel===part.id?'45':'29'),stroke:colors[i%colors.length], 'stroke-width':3,'vector-effect':'non-scaling-stroke','data-panel':part.id},outlines);
  let start=part.outline.start;for(const [j,seg] of part.outline.segments.entries()){const line=(part.seam_lines||[]).find(s=>s.segment_ids.includes(seg.id)),ref=part.id+'|'+line?.id,color=palette.get(ref),selected=selectedEdge?.id===part.id&&selectedEdge.i===j,rel=chosenEdge(p)?.ref?relation(p,chosenEdge(p).ref):null,paired=rel?.other===ref;
   const d=pathD({start,segments:[seg],closed:false});if(color||selected||paired)element('path',{d,fill:'none',stroke:selected?'#ffd78a':paired?'#ffab77':color,'stroke-width':selected||paired?4:2,'vector-effect':'non-scaling-stroke','pointer-events':'none'},seamLayer);
   const hit=element('path',{d,fill:'none',stroke:'transparent','stroke-width':15,'vector-effect':'non-scaling-stroke','class':'pattern-edge','data-edge':j,'data-piece':part.id},edgeHits);if(part.id===selectedPanel)selectedHits.push(hit);
   if(selected){for(const k of ['c1','c2'])if(seg[k]){const from=k==='c1'?start:seg.to;const to=seg[k];element('line',{x1:from[0],y1:from[1],x2:to[0],y2:to[1],stroke:'#ffdc91','stroke-dasharray':'4 4','vector-effect':'non-scaling-stroke'},outlines);element('circle',{cx:to[0],cy:to[1],r:12,fill:'#ffd78a',stroke:'#776541','stroke-width':2,'vector-effect':'non-scaling-stroke','class':'pattern-control','data-piece':part.id,'data-index':j,'data-control':k},handles);}}
   start=seg.to;}
  for(const line of part.internal_lines||[])if(line.path)element('path',{d:pathD(line.path),stroke:'#adbed1',fill:'none','stroke-width':1,'stroke-dasharray':'7 6','vector-effect':'non-scaling-stroke','pointer-events':'none'},outlines);
  for(const [j,point] of vertices(part).entries()){
   const circle=element('circle',{cx:point[0],cy:point[1],r:12,fill:canDrag?'#eafff6':'#798795',stroke:colors[i%colors.length],'stroke-width':2,'vector-effect':'non-scaling-stroke','class':'pattern-handle','data-piece':part.id,'data-index':j},handles);if(part.id===selectedPanel)selectedHandles.push(circle);circle.style.pointerEvents=canDrag?'auto':'none';
  }
  const pts=vertices(part),cx=pts.reduce((s,x)=>s+x[0],0)/pts.length,cy=pts.reduce((s,x)=>s+x[1],0)/pts.length;
  const text=element('text',{x:cx,y:-cy,'text-anchor':'middle',fill:'#cfdfec','font-size':22,'pointer-events':'none'},svg);text.textContent=part.name;
 }
 for(const h of selectedHits)edgeHits.append(h);
 // Keep visible handles in stable panel/vertex order (selection and Undo
 // must not change their identity). Invisible selected-panel hit proxies
 // resolve an overlapping endpoint without moving any rendered handle.
 for(const h of selectedHandles){const proxy=h.cloneNode(false);proxy.setAttribute('class','pattern-handle-proxy');proxy.setAttribute('fill','transparent');proxy.setAttribute('stroke','transparent');proxy.setAttribute('aria-hidden','true');handles.append(proxy);}
 $('pattern-hint').textContent=canDrag?(on('symmetry')?'Symmetry on · ':'')+(on('link-lengths')?'Link lengths on · ':'')+'Drag points; tap edges to measure, sew or curve.':'Apply size to pattern first to edit points at their new dimensions.';
 if(!drag){rebuildSeams();syncSelection();}else if(selectedEdge){const q=chosenEdge(p);if(q?.ref){const r=relation(p,q.ref),len=seamLength(p,q.ref);$('edge-info').textContent=q.q.name+' · '+len.toFixed(2)+' mm'+(r?' / mate '+seamLength(p,r.other).toFixed(2)+' mm':'');}}
 syncControls();
}
function svgPoint(e){const svg=$('pattern-view'),p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return [q.x,-q.y];}
const svg=$('pattern-view');
svg.addEventListener('pointerdown',e=>{const t=e.target;if(running||drag)return;e.preventDefault();
 if(drawing){let q=svgPoint(e);if(on('snap-pattern'))q=q.map(x=>Math.round(x/5)*5);if(drawing.points.length>=(drawing.half?17:32)){status('Point limit reached. Close outline or undo a point.');return;}if(drawing.points.length&&Math.hypot(...q.map((x,k)=>x-drawing.points.at(-1)[k]))<5)return;drawing.points.push(q);renderPattern();return;}
 if(t.dataset?.edge!==undefined){selectedEdge={id:t.dataset.piece,i:+t.dataset.edge};selectedPanel=selectedEdge.id;$('edge-controls').open=true;renderPattern();return;}
 if(t.dataset?.panel){selectedPanel=t.dataset.panel;selectedEdge=null;renderPattern();return;}
 if(!t.dataset?.piece||!sizeApplied())return;
 selectedPanel=t.dataset.piece;drag={base:clone(base),kind,weld:$('finish-seams').checked,waist:$('waist').checked,piece:t.dataset.piece,index:+t.dataset.index,control:t.dataset.control,id:e.pointerId,moved:false};svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;e.preventDefault();try{let next=svgPoint(e);if(on('snap-pattern'))next=next.map(x=>Math.round(x/5)*5);const opts=authorOpts(),r=drag.control?editCurve(drag.base,drag.piece,drag.index,{...opts,control:drag.control,next}):opts.symmetry||opts.linked?editPoint(drag.base,drag.piece,drag.index,next,opts):{pattern:movePoint(drag.base,drag.piece,drag.index,next)};if(!drag.moved)invalidate();base=r.pattern;drag.moved=true;drag.residual=r.residual;renderPattern()}catch(err){status(err.message)}});
function endDrag(e,cancel){if(!drag||e.pointerId!==drag.id)return;const old=drag;drag=null;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);if(cancel)base=old.base;else if(old.moved){history.push({base:old.base,kind:old.kind,weld:old.weld,waist:old.waist,width:'100',length:'100',cuff:'100'});status('Outline updated'+(old.residual!==undefined&&on('link-lengths')?' · seam-link error '+old.residual.toFixed(2)+' mm':'')+'. Run drape to validate and sew.');}renderPattern();}
svg.addEventListener('pointerup',e=>endDrag(e,false));svg.addEventListener('pointercancel',e=>endDrag(e,true));svg.addEventListener('lostpointercapture',e=>{if(drag)endDrag(e,true)});
$('full-pattern').onclick=()=>{const full=!on('full-pattern');$('full-pattern').setAttribute('aria-pressed',String(full));$('stage').classList.toggle('pattern-full',full);};
for(const id of ['symmetry','link-lengths','snap-pattern'])$(id).onclick=()=>{$(id).setAttribute('aria-pressed',String(!on(id)));renderPattern()};
$('panel-role').onchange=()=>{setPanelDimensions();syncAuthorControls()};
$('selected-panel').onchange=()=>{selectedPanel=$('selected-panel').value;selectedEdge=null;renderPattern()};
function commitPattern(next,message,{asCustom=false}={}){remember();base=next;if(asCustom){kind='custom';$('garment').value=kind;$('finish-seams').checked=true;$('author-controls').open=true;}drawing=null;invalidate();renderPattern();status(message);}
function authorAction(fn){try{if(!sizeApplied())throw Error('Apply size to pattern first.');fn()}catch(err){status(err.message)}}
$('blank-pattern').onclick=()=>authorAction(()=>{selectedPanel=null;selectedEdge=null;commitPattern(blankPattern(),'Blank custom pattern ready. Choose a placement and draw/add a panel.',{asCustom:true});setPatternVisible(true)});
$('custom-copy').onclick=()=>authorAction(()=>{commitPattern(customCopy(base),'Starter copied to an editable custom pattern.',{asCustom:true});setPatternVisible(true)});
$('add-rectangle').onclick=()=>authorAction(()=>{const role=$('panel-role').value,next=addPanel(base,role,rectanglePoints(role,+$('panel-width').value,+$('panel-height').value));selectedPanel=role;selectedEdge=null;commitPattern(next,'Rectangle panel created. Drag vertices or curve edges to shape it.',{asCustom:true});setPatternVisible(true)});
for(const [drawId,half] of [['draw-outline',false],['draw-half',true]])$(drawId).onclick=()=>authorAction(()=>{const role=$('panel-role').value;if(!roleAllowed(base,role))throw Error('Choose a free placement.');drawing={role,points:[],half};$('stage').classList.add('pattern-full');$('full-pattern').setAttribute('aria-pressed','true');setPatternVisible(true);status('Tap outline points, then Close outline.');syncControls()});
$('draw-undo').onclick=()=>{drawing?.points.pop();renderPattern()};
$('cancel-outline').onclick=()=>{drawing=null;renderPattern();status('Uncommitted outline discarded.')};
$('finish-outline').onclick=()=>authorAction(()=>{if(!drawing)return;const role=drawing.role,next=addPanel(base,role,drawing.half?mirrorHalf(role,drawing.points):drawing.points);selectedPanel=role;selectedEdge=null;commitPattern(next,'Custom panel drawn. Select edges to sew.',{asCustom:true})});
for(const [id,mirror] of [['copy-panel',false],['mirror-panel',true]])$(id).onclick=()=>authorAction(()=>{const role=$('panel-role').value,next=duplicatePanel(base,selectedPanel,role,mirror);selectedPanel=role;selectedEdge=null;commitPattern(next,'Panel copied to '+ROLES[role]+'. Connect its seams.',{asCustom:true})});
$('delete-panel').onclick=()=>authorAction(()=>{const next=removePanel(base,selectedPanel);selectedPanel=null;selectedEdge=null;commitPattern(next,'Panel and its sewing connections removed. Undo to restore.',{asCustom:true})});
$('edge-as-seam').onclick=()=>authorAction(()=>{const sel=chosenEdge();if(!sel||sel.ref)return;const q=clone(base),panel=q.pieces.find(p=>p.id===sel.q.id),id=sel.seg.id;panel.seam_lines.push({id,name:id.replaceAll('_',' '),segment_ids:[id]});commitPattern(q,'Edge is now available to sew.')});
for(const [id,straight] of [['curve-edge',false],['straight-edge',true]])$(id).onclick=()=>authorAction(()=>{const sel=chosenEdge();if(!sel)return;const r=editCurve(base,sel.q.id,sel.i,{...authorOpts(),straight});commitPattern(r.pattern,straight?'Edge straightened.':'Curved edge created. Drag the amber control point.')});
for(const [id,field] of [['first-edge','seam-a'],['second-edge','seam-b']])$(id).onclick=()=>{const sel=chosenEdge();if(sel?.ref){$('sewing-controls').open=true;$(field).value=sel.ref;status((field==='seam-a'?'First':'Second')+' seam selected.');}};
$('set-edge-length').onclick=()=>authorAction(()=>{const sel=chosenEdge();if(!sel?.ref)return;const r=setSeamLength(base,sel.ref,+$('edge-length').value,authorOpts());commitPattern(r.pattern,'Requested seam length applied · residual '+r.residual.toFixed(2)+' mm.');});
$('match-length').onclick=()=>authorAction(()=>{const sel=chosenEdge();if(!sel?.ref)return;const r=matchSeam(base,sel.ref,authorOpts());commitPattern(r.pattern,'Sewn opposite arc matched · residual '+r.residual.toFixed(2)+' mm.')});
function terminate(){if(worker){worker.terminate();worker=null;}}
function spawnWorker(){
 terminate();const w=new Worker(new URL('./solver.js?v=C11.0',import.meta.url),{type:'module'});worker=w;
 w.onerror=()=>{if(w!==worker)return;running=false;ready=false;terminate();syncControls();status('Cloth engine failed. Reload ClothLab to retry.');};
 w.onmessage=e=>{
  if(worker!==w||e.data.id!==pendingId)return;
  const d=e.data;
  if(!d.ok){running=false;pendingPattern=null;pendingImportFit=null;syncControls();status(d.error);return}
  if(d.progress){status(d.progress);return}
  if(d.patterns){patterns=d.patterns;fabrics=d.fabrics;if(!base){base=clone(patterns[kind]);$('fabric').replaceChildren(...fabrics.map(f=>new Option(f.name,f.id)));$('fabric').value='cotton_poplin';applyFabric();renderPattern();}ready=true;syncControls();if(gnm){document.body.dataset.ready='true';status('Ready · choose a garment and Run drape.');}}
  else if(d.validated&&pendingPattern){
    const p=pendingPattern;pendingPattern=null;running=false;kind=p.kind;base=p.base;history=[];selectedPanel=null;selectedEdge=null;drawing=null;$('author-controls').open=kind==='custom';$('finish-seams').checked=posedSource||isFitted(kind)||kind==='custom';$('garment').value=kind;$('width').value=100;$('length').value=100;$('cuff').value=100;$('waist').checked=p.waistPins;
    invalidate();renderPattern();syncControls();status('Saved pattern opened. Run drape on the current character.');
  }
  else if(d.importFit&&pendingImportFit){const p=pendingImportFit;pendingImportFit=null;running=false;const q=d.importFit;importCommit({...p.mesh,positions:q.positions},q.diagnostic,q.stats);$('import-neutral-confirm').checked=false;syncControls();status('Guarded fit applied · '+q.stats.before+' → '+q.stats.after+' sampled contacts. Inspect before export.');}
  else if(d.result){running=false;showResult(d.result)}
 };
 w.postMessage({id:++pendingId,method:'init'});
}
function run(){
 if(!ready||running||grabState||drawing||result?.imported||!positions||!base)return;stopReplay();setGrabMode(false);running=true;syncControls();status('Simulating sewn panels on the selected GNM body. Posed fitting may take longer…');
 worker.postMessage({id:++pendingId,method:'run',payload:{kind,base,settings:settings(),positions:positions.slice(),indices:gnm.indices.slice(),neutral:gnm.positions.slice()}});
}
$('run').onclick=run;$('cancel').onclick=()=>{if(!running)return;running=false;pendingPattern=null;pendingImportFit=null;importSerial++;ready=false;terminate();syncControls();status('Cancelled. Preparing a clean solver.');spawnWorker()};
$('play').onclick=()=>{if(!result||grabState)return;setGrabMode(false);if(playing){stopReplay();return;}playing=true;playStart=performance.now();frameIndex=-1;updateFrame(0);$('play').textContent='Pause replay'};
$('final').onclick=()=>{stopReplay();updateFrame(result.frames.length-1)};
$('reset-drape').onclick=()=>{invalidate();status('Drape cleared; pattern and character preserved.')};
$('front').onclick=()=>frame('front');$('side').onclick=()=>frame('side');$('frame').onclick=()=>frame('angle');
$('wire').onclick=()=>{const on=$('wire').getAttribute('aria-pressed')!=='true';$('wire').setAttribute('aria-pressed',String(on));clothMaterial.wireframe=on;dirty=true};
$('inspect').onclick=()=>{const on=$('inspect').getAttribute('aria-pressed')!=='true';$('inspect').setAttribute('aria-pressed',String(on));if(marks)marks.visible=on&&frameIndex===result.frames.length-1;dirty=true};
$('pattern-toggle').onclick=()=>setPatternVisible($('pattern-pane').hidden);$('hide-pattern').onclick=()=>setPatternVisible(false);$('edit-pattern').onclick=()=>setPatternVisible(true);
$('garment').onchange=()=>selectStarter($('garment').value);$('reset-pattern').onclick=()=>selectStarter(kind);
for(const id of ['width','length','cuff'])$(id).oninput=()=>{invalidate();renderPattern();status('Pattern size changed. Run drape to preview the new fit.')};
for(const id of ['waist','fabric','spacing','steps','print','settle-quality'])$(id).onchange=()=>{if(result?.imported){refreshMaps();syncControls();status('Imported garment fabric preview updated.');return;}invalidate();applyFabric();status('Drape settings changed. Run drape.');};
$('apply-size').onclick=()=>{remember();base=patternWithSettings(base,{...settings(),waistPins:false});$('width').value=100;$('length').value=100;$('cuff').value=100;invalidate();renderPattern();status('Size committed to the editable outline.');};
$('undo-pattern').onclick=()=>{const last=history.pop();if(!last)return;base=last.base;kind=last.kind??kind;$('garment').value=kind;$('waist').checked=last.waist??$('waist').checked;$('finish-seams').checked=last.weld??$('finish-seams').checked;selectedPanel=null;selectedEdge=null;drawing=null;$('width').value=last.width;$('length').value=last.length;$('cuff').value=last.cuff??100;invalidate();renderPattern();status('Previous pattern restored. Run drape again.');};
$('remove-seam').onclick=()=>{const id=$('remove-choice').value;if(!id)return;remember();base.sewing=base.sewing.filter(s=>s.id!==id);invalidate();renderPattern();status('Seam relation removed. Choose free edges to sew again.');};
$('sew').onclick=()=>{try{const next=pairSeams(base,$('seam-a').value,$('seam-b').value,$('reverse-seam').checked);remember();base=next;invalidate();renderPattern();status('Seam added. Run drape to check the sewn result.')}catch(e){status(e.message)}};
$('save-pattern').onclick=()=>{try{const p=patternWithSettings(base,settings());download(new TextEncoder().encode(JSON.stringify(p,null,2)),GARMENTS[kind].replaceAll(' ','-')+'.muslin','application/json');status('Saved actual 2D pattern and seam recipe.')}catch(e){status(e.message)}};
$('open-pattern').onclick=()=>$('pattern-file').click();
$('pattern-file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||running||!ready)return;
 try{if(file.size>256000)throw Error('Saved pattern exceeds 256 KB.');const p=portablePattern(JSON.parse(await file.text()));pendingPattern=p;running=true;syncControls();status('Checking saved pattern with the real solver…');worker.postMessage({id:++pendingId,method:'validate',payload:patternWithSettings(p.base,{width:1,length:1,waistPins:p.waistPins})});}
 catch(err){running=false;pendingPattern=null;syncControls();status(err.message);}
};
$('neutral').onclick=()=>{setBody(gnm.positions,'Neutral GNM');status('Neutral GNM loaded. Run drape.');};
$('use-body').onclick=async()=>{try{const snap=await readArtistSnapshot('cloth');if(running)return;if(!snap)throw Error('No character sent yet. Send from Body Studio first.');setBody(snap.positions,snap.name||'Body Studio character');status(result?.imported?'Exact Body Studio character loaded. Imported garment world placement retained; check fit.':'Exact Body Studio character loaded. Run drape to fit clothing around the current pose.')}catch(e){status(e.message)}};
for(const id of ['obj','glb','nom'])$('export-'+id).onclick=()=>{if(!result||running||grabState||importPreview)return;try{const mesh=chosenMesh();let bytes=garmentExports(mesh)[id];if(id!=='obj')bytes=materialExport(bytes,id,activeMaps,fabrics.find(f=>f.id===$('fabric').value).roughness,fabrics.find(f=>f.id===$('fabric').value).base_color,activeMapFactors);download(bytes,'ClothLab-'+(result.imported?mesh.name.replace(/[^a-zA-Z0-9 _-]/g,'_').slice(0,70):kind)+'.'+id,{obj:'text/plain',glb:'model/gltf-binary',nom:'application/x-nomad-sculpt'}[id]);status(id.toUpperCase()+(result.imported?' exported · garment only, source UVs retained.':' exported · final triangles and pattern UVs, garment only.'))}catch(e){status(e.message)}};
$('finish-seams').onchange=()=>{if(result){setGrabMode(false);stopReplay();updateFrame(result.frames.length-1);showMetrics(result)}};
$('reset-maps').onclick=()=>{if(result){activeMaps=result.material?{color:result.material}:{};activeMapFactors=null;boxlabMaps?.clear();refreshMaps()}};
for(const k of ['color','normal','roughness'])$(k+'-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||!result||running)return;const current=result;try{if(file.size>32*1024*1024)throw Error('Map exceeds 32 MiB.');const bytes=new Uint8Array(await file.arrayBuffer());checkPNG(bytes);const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));if(k==='roughness'){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height).data;if(pixels.some((x,i)=>i%4===0&&(x!==pixels[i+1]||x!==pixels[i+2]))) {image.close();throw Error('Use a grayscale roughness PNG, not a packed ORM texture.');}}image.close();if(result!==current||running)return;activeMaps={...activeMaps,[k]:bytes};if(activeMapFactors&&(k==='normal'||k==='roughness'))activeMapFactors={...activeMapFactors,[k]:1};boxlabMaps?.clear();refreshMaps();status(k+' map applied to the existing garment UV atlas.');}catch(e){status(e.message)}};

const grabRay=new T.Raycaster(),grabNdc=new T.Vector2(),grabPlane=new T.Plane(),grabPoint=new T.Vector3(),grabCanvas=renderer.domElement;
function setGrabMode(on){
 $('grab-mode').setAttribute('aria-pressed',String(on));grabCanvas.style.cursor=on?'grab':'';
}
function grabRayAt(e){const r=grabCanvas.getBoundingClientRect();grabNdc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);grabRay.setFromCamera(grabNdc,camera);}
$('grab-mode').onclick=()=>{
 if(grabState||!result||importPreview||!result.imported&&(!result.finish.mesh||result.finish.skipped.length))return;
 const on=$('grab-mode').getAttribute('aria-pressed')!=='true';
 if(on){stopReplay();if(!result.imported)$('finish-seams').checked=true;updateFrame(result.frames.length-1);showMetrics(result);status('Preparing local grab contact surface…');try{grabTree??=bodyTree(positions,gnm.indices);}catch(e){status(e.message);return}setGrabMode(true);status('Grab on · Pencil or mouse on cloth; finger or background orbits. Drag, then release to settle.');}
 else{setGrabMode(false);status('Grab off · orbit normally.');}
};
function startGrab(e){
 if($('grab-mode').getAttribute('aria-pressed')!=='true'||grabState||running||!result||e.pointerType==='touch'||e.button!==0)return;
 grabRayAt(e);const hit=grabRay.intersectObject(clothMesh,false)[0];if(!hit)return;
 const bodyHit=grabRay.intersectObject(bodyMesh,false)[0];if(bodyHit&&bodyHit.distance+0.0005<hit.distance)return;
 const mesh=chosenMesh(),tri=triangulatedView(mesh),offset=hit.faceIndex*3,vs=tri.faceIndices.slice(offset,offset+3);
 if(vs.length!==3)return;
 const v=Array.from(vs).sort((a,b)=>hit.point.distanceToSquared(new T.Vector3().fromArray(mesh.positions,a*3))-hit.point.distanceToSquared(new T.Vector3().fromArray(mesh.positions,b*3)))[0];
 try{
  const session=localGrab(tri,grabTree,v,{radius:+$('grab-radius').value/100,pins:result.finish.pins||[]});
  grabPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),hit.point);grabState={session,mesh,pointer:e.pointerId,start:hit.point.clone(),target:session.origin.slice(),settle:0,released:false,moved:false,hold:$('grab-hold').checked,prior:grabEdit};
  e.preventDefault();e.stopImmediatePropagation();orbit.enabled=false;grabCanvas.setPointerCapture(e.pointerId);grabCanvas.style.cursor='grabbing';syncControls();
 }catch(err){status(err.message)}
}
function moveGrab(e){
 if(!grabState||grabState.pointer!==e.pointerId||grabState.released)return;
 grabRayAt(e);if(!grabRay.ray.intersectPlane(grabPlane,grabPoint))return;
 const d=grabPoint.clone().sub(grabState.start);grabState.target=grabState.session.origin.map((x,k)=>x+d.getComponent(k));if(d.length()>.002)grabState.moved=true;
 e.preventDefault();e.stopImmediatePropagation();
}
function endGrab(e,cancel=false){
 if(!grabState||grabState.pointer!==e.pointerId||grabState.released)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(cancel||!grabState.moved){cancelGrab();return}
 grabState.released=true;grabState.settle=10;orbit.enabled=true;
 if(grabCanvas.hasPointerCapture(e.pointerId))grabCanvas.releasePointerCapture(e.pointerId);
 status('Settling the local cloth patch…');
}
function cancelGrab(){
 if(!grabState)return;const g=grabState;grabState=null;orbit.enabled=true;if(grabCanvas.hasPointerCapture(g.pointer))grabCanvas.releasePointerCapture(g.pointer);
 if(result&&clothMesh){updateFrame(result.frames.length-1);syncControls();status('Grab cancelled; previous drape retained.');}
 grabCanvas.style.cursor=$('grab-mode').getAttribute('aria-pressed')==='true'?'grab':'';
}
function advanceGrab(){
 const g=grabState;if(!g||!g.moved)return;
 try{
  const v=g.session.step(!g.released||g.hold?g.target:null);
  clothMesh.geometry.dispose();clothMesh.geometry=renderedGeometry(g.mesh,v);if(marks)marks.visible=false;dirty=true;
  if(g.released&&--g.settle<=0){
   const dense=g.session.finalize(),candidate={...g.mesh,positions:v.slice()},diag=penetrationReport(positions,gnm.indices,candidate.positions,triangulatedView(candidate).faceIndices,{tree:grabTree}),before=chosenDiag(g.mesh);
   if(diag.inside>before.inside||diag.deepestMm>before.deepestMm+1){cancelGrab();status('Grab refused: sampled body clearance worsened. Try a smaller movement.');return}
   // At final commit only, reject a collapsed or excessively stretched edge.
   const tri=triangulatedView(candidate);for(let i=0;i<tri.faceIndices.length;i+=3){const [a,b,c]=Array.from(tri.faceIndices.slice(i,i+3),x=>x*3);for(const [x,y] of [[a,b],[b,c],[c,a]]){const l=p=>Math.hypot(p[x]-p[y],p[x+1]-p[y+1],p[x+2]-p[y+2]),old=l(g.mesh.positions),next=l(v);if(old>1e-6&&(next<old*.15||next>old*2.5))throw Error('Grab exceeded safe local edge stretch. Try a smaller movement.');}}
   grabHistory.push(g.prior);if(grabHistory.length>15)grabHistory.shift();grabEdit={mesh:candidate,diagnostic:diag,stats:{...g.session.stats(),denseSamples:dense.samples,corrected:dense.corrected}};grabState=null;orbit.enabled=true;grabCanvas.style.cursor='grab';updateFrame(result.frames.length-1);showMetrics(result);syncControls();status('Grab settled · editable final mesh, original UVs retained. Undo or export.');
  }
 }catch(err){cancelGrab();status(err.message)}
}
grabCanvas.addEventListener('pointerdown',startGrab,true);grabCanvas.addEventListener('pointermove',moveGrab,true);grabCanvas.addEventListener('pointerup',e=>endGrab(e),true);grabCanvas.addEventListener('pointercancel',e=>endGrab(e,true),true);grabCanvas.addEventListener('lostpointercapture',e=>endGrab(e,true),true);
$('grab-cancel').onclick=()=>cancelGrab();
$('grab-undo').onclick=()=>{if(grabState||!grabHistory.length)return;grabEdit=grabHistory.pop();stopReplay();$('finish-seams').checked=true;updateFrame(result.frames.length-1);showMetrics(result);syncControls();status('Previous local cloth shape restored.');};
$('grab-reset').onclick=()=>{if(grabState||!grabEdit)return;grabHistory.push(grabEdit);grabEdit=null;stopReplay();updateFrame(result.frames.length-1);showMetrics(result);syncControls();status(result.imported?'Imported garment before local grab restored.':'Original finished drape restored.');};

window.addEventListener('pagehide' ,()=>{disposed=true;terminate();});
boxlabMaps=mountBoxLabMaterialSet({mount:$('color-file').closest('label'),getResult:()=>result?.imported&&!chosenMesh().completeUV?null:result,getTicket:()=>materialTicket,isBusy:()=>running||!!grabState||!!importPreview,commit:(maps,factors)=>{activeMaps=maps;activeMapFactors=factors;refreshMaps();},status});
(async()=>{try{gnm=await neutralGeometry();setBody(gnm.positions,'Neutral GNM');spawnWorker();}catch(e){status(e.message)}})();
