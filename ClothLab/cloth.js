import {mountBoxLabMaterialSet} from './material-set-ui.js?v=C8.0';
import {localGrab} from './grab.js?v=C8.0';
import {bodyTree,penetrationReport} from './diagnostics.js?v=C8.0';
import {checkPNG,materialExport} from './materials.js?v=C8.0';
import * as T from '../Studio/vendor/three.module.js';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js?v=P7.1';
import {download} from '../Studio/export.js?v=P6.0';
import {readArtistSnapshot} from '../Studio/artist-workspace-handoff.js?v=P64.0';
import {neutralGeometry} from './engine.js?v=C8.0';
import {checkedBody,garmentExports} from './geometry.js?v=C8.0';
import {clone,patternWithSettings,pathD,seamOptions,pairSeams,movePoint,portablePattern,GARMENTS,sleeveCuffMm,isShirt} from './pattern.js?v=C8.0';
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',status=x=>{$('status').textContent=x};
let pendingPattern=null;let gnm,positions,sourceLabel='Neutral GNM',patterns,fabrics=[],base,kind='tshirt-fitted',worker,pendingId=0,ready=false,running=false,result=null,history=[],drag=null,playing=false,playStart=0,frameIndex=-1,dirty=true,disposed=false;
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
 const b=checkedBody(v,gnm.indices);positions=v.slice();sourceLabel=label;clearMesh(bodyMesh);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setIndex(new T.BufferAttribute(gnm.indices,1));g.computeVertexNormals();bodyMesh=new T.Mesh(g,bodyMaterial);scene.add(bodyMesh);grid.position.y=b.lo[1];dirty=true;
 $('body-label').textContent=label+' · GNM v4';$('body-info').textContent='37,105 vertices · 72,464 collider triangles · current extent '+(b.span[1]*100).toFixed(1)+' cm (no scaling)';
 invalidate();frame('angle');
}
function frame(view='angle'){
 if(grabState)cancelGrab();if(!bodyMesh)return;const b=new T.Box3().setFromBufferAttribute(bodyMesh.geometry.attributes.position),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3()),d=Math.max(s.y,s.x/Math.max(camera.aspect,.5),.6)*.64/Math.tan(T.MathUtils.degToRad(camera.fov/2));orbit.target.copy(c);camera.position.copy(c).add(view==='side'?new T.Vector3(d,0,0):view==='front'?new T.Vector3(0,0,d):new T.Vector3(d*.58,.025,d*.82));orbit.update();dirty=true;
}
function renderResize(){const w=$('viewport').clientWidth,h=$('viewport').clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);dirty=true}
new ResizeObserver(renderResize).observe($('viewport'));
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();status('Graphics context lost. Reload ClothLab.');});
function stopReplay(){playing=false;$('play').textContent='Replay drape'}
function renderedGeometry(mesh,positions){
 const geo=new T.BufferGeometry(),flat=new Float32Array(mesh.faceIndices.length*3),uv=new Float32Array(mesh.faceIndices.length*2);
 for(let i=0;i<mesh.faceIndices.length;i++){flat.set(positions.subarray(mesh.faceIndices[i]*3,mesh.faceIndices[i]*3+3),i*3);uv.set(mesh.uvs.subarray(mesh.uvIndices[i]*2,mesh.uvIndices[i]*2+2),i*2);}
 // Compute normals on the welded position topology before splitting UV corners.
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions.slice(),3));g.setIndex(new T.BufferAttribute(mesh.faceIndices,1));g.computeVertexNormals();const normals=new Float32Array(flat.length);for(let i=0;i<mesh.faceIndices.length;i++)normals.set(g.attributes.normal.array.subarray(mesh.faceIndices[i]*3,mesh.faceIndices[i]*3+3),i*3);g.dispose();
 geo.setAttribute('position',new T.BufferAttribute(flat,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('normal',new T.BufferAttribute(normals,3));return geo;
}
function chosenMesh(){return $('finish-seams').checked&&result?.finish?.mesh&&result.finish.closed.length?(grabEdit?.mesh||result.finish.mesh):result.mesh}
function chosenDiag(mesh){return mesh===grabEdit?.mesh?grabEdit.diagnostic:mesh!==result.mesh?result.finish.diagnostic:result.diagnostic}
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
 const mesh=chosenMesh();add('Cloth mesh',mesh.positions.length/3+' verts / '+mesh.faceIndices.length/3+' tris');add('Seam finish',r.finish.closed.length+' closed / '+r.finish.skipped.length+' left open');add('Welded vertices',String(mesh!==r.mesh?r.finish.merged:0));if(r.finish.refined?.length)add('Seam refinement',r.finish.refined.length+' repaired, '+r.finish.maxMoveMm.toFixed(2)+' mm max weld move');if(r.finish.winding?.flipped)add('Face orientation',r.finish.winding.flipped+' faces corrected');if(r.finish.fairing){add('Sleeve fairing',r.finish.fairing.before.mean.toFixed(0)+'° → '+r.finish.fairing.after.mean.toFixed(0)+'° mean seam bend');add('Local cloth crossings',r.finish.fairing.crossingsBefore+' → '+r.finish.fairing.crossingsAfter+' local pairs');}else if(r.finish.fairingRefusal)add('Sleeve fairing','Not applied · original weld retained');if(mesh===grabEdit?.mesh)add('Local grab',grabEdit.stats.active+' particles · '+grabEdit.stats.meanMs.toFixed(1)+' ms / step');if(mesh===grabEdit?.mesh)add('Dense contact check',grabEdit.stats.denseSamples+' samples');add('Sewing constraints',String(r.summary.stitch_constraint_count));add('Max seam gap (solver)',r.summary.stitch_gap_max_mm.toFixed(2)+' mm');add('Mean stretch error (solver)',(r.summary.stretch_error_mean_ratio*100).toFixed(1)+'%');add('Waist pins',String(r.summary.pinned_particle_count));const diag=chosenDiag(mesh);add('Body depth samples',diag.inside+' / '+diag.total);add('Max estimated penetration',diag.deepestMm.toFixed(2)+' mm');add('Fabric mass',(r.summary.fabric_mass_kg*1000).toFixed(1)+' g');add('Self-contact pairs (solver)',String(r.selfContacts));add('Solver iterations',String(r.iterations??12));add('Physics calculation',(r.solveMs/1000).toFixed(2)+' s');
 $('metrics').hidden=false;const warning=diag.inside>0||r.summary.stitch_gap_max_mm>5||r.finish.skipped.length>0||!!r.finish.fairingRefusal;
 $('fit-warning').textContent=warning?'Fit needs review. Clearance shows red sampled locations deeper than 1 mm; large seam gaps or crossing folds may remain. This is a static beta result, not collision-free certification.':'Sampled body clearance and sewing look encouraging. Inspect visually; sampled clearance is not continuous collision certification.';
}
function invalidate(){stopReplay();cancelGrab();setGrabMode(false);grabEdit=null;grabHistory=[];grabTree=null;result=null;activeMapFactors=null;boxlabMaps?.clear();clearMesh(clothMesh);clothMesh=null;clearMesh(marks);marks=null;$('metrics').hidden=true;dirty=true;syncControls()}
function settings(){return {width:+$('width').value/100,length:+$('length').value/100,cuff:isShirt(kind)?+$('cuff').value/100:1,settle:$('settle-quality').value,waistPins:$('waist').checked,fabric:$('fabric').value,print:$('print').value,spacing:+$('spacing').value,steps:+$('steps').value}}
function syncControls(){
 const busy=running||!!grabState;
 for(const id of ['garment','width','length','cuff','fabric','spacing','steps','settle-quality','waist','print','use-body','neutral','reset-pattern','reset-drape','apply-size','edit-pattern','save-pattern','open-pattern','remove-choice','remove-seam','seam-a','seam-b','sew','reverse-seam'])$(id).disabled=!ready||busy;
 $('run').disabled=!ready||busy||!positions||!base;$('cancel').disabled=!running;$('undo-pattern').disabled=busy||!history.length;
 for(const id of ['play','final','reset-drape','export-obj','export-glb','export-nom','finish-seams','color-file','normal-file','roughness-file','reset-maps'])$(id).disabled=busy||!result;
 $('grab-mode').disabled=busy||!result||!result.finish.mesh||result.finish.skipped.length>0;
 $('grab-undo').disabled=busy||!grabHistory.length;
 $('grab-reset').disabled=busy||!grabEdit;
 $('grab-cancel').disabled=!grabState;
 $('grab-radius').disabled=busy||!result;
 $('grab-hold').disabled=busy||!result;
 $('width-value').textContent=$('width').value+'%';$('length-value').textContent=$('length').value+'%';$('waist-row').hidden=kind!=='skirt';$('cuff-row').hidden=!isShirt(kind);$('placement-note').textContent=kind==='tshirt-fitted'?'Calibrated sleeve wrap for standing GNM. Fine 25 mm recommended for reliable seams. Exact body collider; posed/custom fits need review.':'Original wrap; inspect fit on posed bodies.';if(base&&isShirt(kind))$('cuff-value').textContent=(sleeveCuffMm(base)*(+$('width').value/100)*(+$('cuff').value/100)/10).toFixed(1)+' cm';
 $('apply-size').disabled=!ready||running||(+ $('width').value===100&&+ $('length').value===100&&+ $('cuff').value===100);boxlabMaps?.sync();
}
function remember(){if(base){history.push({base:clone(base),width:$('width').value,length:$('length').value,cuff:$('cuff').value});if(history.length>25)history.shift();}}
function selectStarter(value){kind=value;base=clone(patterns[value]);history=[];$('finish-seams').checked=kind==='tshirt-fitted';$('width').value=100;$('length').value=100;$('cuff').value=100;$('waist').checked=true;invalidate();renderPattern();syncControls();status(GARMENTS[kind]+' selected. Edit pattern or Run drape.')}
function setPatternVisible(visible){$('pattern-pane').hidden=!visible;$('stage').classList.toggle('pattern-open',visible);$('pattern-toggle').setAttribute('aria-pressed',String(visible));if(visible)renderPattern();dirty=true;}
function element(name,attrs={},parent){const e=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(parent)parent.append(e);return e;}
function rebuildSeams(){
 if(!base)return;const occupied=new Set(base.sewing.flatMap(s=>[s.a,s.b].map(x=>x.piece+'|'+x.seam)));
 const labels=seamOptions(base),open=labels.filter(x=>!occupied.has(x.value));
 for(const id of ['seam-a','seam-b']){const sel=$(id),v=sel.value;sel.replaceChildren(new Option('Choose free seam',''));for(const option of open)sel.add(new Option(option.label,option.value));if(open.some(x=>x.value===v))sel.value=v;}
 const r=$('remove-choice'),v=r.value;r.replaceChildren(...base.sewing.map(x=>new Option(x.name||x.id,x.id)));if(base.sewing.some(x=>x.id===v))r.value=v;
 $('seam-count').textContent=base.pieces.length+' panels · '+base.sewing.length+' sewn connections · '+open.length+' free edges.';
}
function renderPattern(){
 if(!base)return;const p=patternWithSettings(base,settings()),svg=$('pattern-view');svg.replaceChildren();
 const all=p.pieces.flatMap(o=>[o.outline.start,...o.outline.segments.flatMap(x=>[x.to,...(x.c1?[x.c1]:[]),...(x.c2?[x.c2]:[])])]);
 const lo=[Math.min(...all.map(x=>x[0])),Math.min(...all.map(x=>x[1]))],hi=[Math.max(...all.map(x=>x[0])),Math.max(...all.map(x=>x[1]))],pad=60;
 if(!drag)svg.setAttribute('viewBox',[lo[0]-pad,-hi[1]-pad,hi[0]-lo[0]+pad*2,hi[1]-lo[1]+pad*2].join(' '));
 const root=element('g',{transform:'scale(1 -1)'},svg),canDrag=+ $('width').value===100&&+ $('length').value===100&&+ $('cuff').value===100&&!running;
 const palette=new Map();p.sewing.forEach((s,i)=>[s.a,s.b].forEach(x=>palette.set(x.piece+'|'+x.seam,colors[i%colors.length])));
 for(const [i,part] of p.pieces.entries()){
  element('path',{d:pathD(part.outline),fill:colors[i%colors.length]+'29',stroke:colors[i%colors.length], 'stroke-width':3,'vector-effect':'non-scaling-stroke'},root);
  let start=part.outline.start;for(const seg of part.outline.segments){const line=(part.seam_lines||[]).find(s=>s.segment_ids.includes(seg.id)),color=palette.get(part.id+'|'+line?.id);
   if(color)element('path',{d:pathD({start,segments:[seg],closed:false}),fill:'none',stroke:color,'stroke-width':2,'vector-effect':'non-scaling-stroke'},root);start=seg.to;}
  for(const line of part.internal_lines||[])if(line.path)element('path',{d:pathD(line.path),stroke:'#adbed1',fill:'none','stroke-width':1,'stroke-dasharray':'7 6','vector-effect':'non-scaling-stroke'},root);
  for(const [j,point] of [part.outline.start,...part.outline.segments.slice(0,-1).map(x=>x.to)].entries()){
   const circle=element('circle',{cx:point[0],cy:point[1],r:12,fill:canDrag?'#eafff6':'#798795',stroke:colors[i%colors.length],'stroke-width':2,'vector-effect':'non-scaling-stroke','class':'pattern-handle','data-piece':part.id,'data-index':j},root);circle.style.pointerEvents=canDrag?'auto':'none';
  }
  const pts=[part.outline.start,...part.outline.segments.map(x=>x.to)],cx=pts.reduce((s,x)=>s+x[0],0)/pts.length,cy=pts.reduce((s,x)=>s+x[1],0)/pts.length;
  const text=element('text',{x:cx,y:-cy,'text-anchor':'middle',fill:'#cfdfec','font-size':22,'pointer-events':'none'},svg);text.textContent=part.name;
 }
 $('pattern-hint').textContent=canDrag?'Drag the outline points; matching seam colours remain attached.':'Apply size to pattern first to edit points at their new dimensions.';
 if(!drag)rebuildSeams();syncControls();
}
function svgPoint(e){const svg=$('pattern-view'),p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return [q.x,-q.y];}
const svg=$('pattern-view');
svg.addEventListener('pointerdown',e=>{const t=e.target;if(running||!t.dataset?.piece||drag)return;e.preventDefault();drag={base:clone(base),piece:t.dataset.piece,index:+t.dataset.index,id:e.pointerId,moved:false};svg.setPointerCapture(e.pointerId);});
svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;e.preventDefault();try{if(!drag.moved)invalidate();base=movePoint(drag.base,drag.piece,drag.index,svgPoint(e));drag.moved=true;renderPattern()}catch(err){status(err.message)}});
function endDrag(e,cancel){if(!drag||e.pointerId!==drag.id)return;const old=drag;drag=null;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);if(cancel)base=old.base;else if(old.moved){history.push({base:old.base,width:'100',length:'100',cuff:'100'});status('Outline point updated. Run drape to validate and sew the edited pattern.');}renderPattern();}
svg.addEventListener('pointerup',e=>endDrag(e,false));svg.addEventListener('pointercancel',e=>endDrag(e,true));svg.addEventListener('lostpointercapture',e=>{if(drag)endDrag(e,true)});
function terminate(){if(worker){worker.terminate();worker=null;}}
function spawnWorker(){
 terminate();const w=new Worker(new URL('./solver.js?v=C8.0',import.meta.url),{type:'module'});worker=w;
 w.onerror=()=>{if(w!==worker)return;running=false;ready=false;terminate();syncControls();status('Cloth engine failed. Reload ClothLab to retry.');};
 w.onmessage=e=>{
  if(worker!==w||e.data.id!==pendingId)return;
  const d=e.data;
  if(!d.ok){running=false;pendingPattern=null;syncControls();status(d.error);return}
  if(d.patterns){patterns=d.patterns;fabrics=d.fabrics;if(!base){base=clone(patterns[kind]);$('fabric').replaceChildren(...fabrics.map(f=>new Option(f.name,f.id)));$('fabric').value='cotton_poplin';applyFabric();renderPattern();}ready=true;syncControls();if(gnm){document.body.dataset.ready='true';status('Ready · choose a garment and Run drape.');}}
  else if(d.validated&&pendingPattern){
    const p=pendingPattern;pendingPattern=null;running=false;kind=p.kind;base=p.base;history=[];$('finish-seams').checked=kind==='tshirt-fitted';$('garment').value=kind;$('width').value=100;$('length').value=100;$('cuff').value=100;$('waist').checked=p.waistPins;
    invalidate();renderPattern();syncControls();status('Saved pattern opened. Run drape on the current character.');
  }
  else if(d.result){running=false;showResult(d.result)}
 };
 w.postMessage({id:++pendingId,method:'init'});
}
function run(){
 if(!ready||running||grabState||!positions||!base)return;stopReplay();setGrabMode(false);running=true;syncControls();status('Simulating real sewn panels on the selected GNM body…');
 worker.postMessage({id:++pendingId,method:'run',payload:{kind,base,settings:settings(),positions:positions.slice(),indices:gnm.indices.slice(),neutral:gnm.positions.slice()}});
}
$('run').onclick=run;$('cancel').onclick=()=>{if(!running)return;running=false;pendingPattern=null;ready=false;terminate();syncControls();status('Cancelled. Preparing a clean solver.');spawnWorker()};
$('play').onclick=()=>{if(!result||grabState)return;setGrabMode(false);if(playing){stopReplay();return;}playing=true;playStart=performance.now();frameIndex=-1;updateFrame(0);$('play').textContent='Pause replay'};
$('final').onclick=()=>{stopReplay();updateFrame(result.frames.length-1)};
$('reset-drape').onclick=()=>{invalidate();status('Drape cleared; pattern and character preserved.')};
$('front').onclick=()=>frame('front');$('side').onclick=()=>frame('side');$('frame').onclick=()=>frame('angle');
$('wire').onclick=()=>{const on=$('wire').getAttribute('aria-pressed')!=='true';$('wire').setAttribute('aria-pressed',String(on));clothMaterial.wireframe=on;dirty=true};
$('inspect').onclick=()=>{const on=$('inspect').getAttribute('aria-pressed')!=='true';$('inspect').setAttribute('aria-pressed',String(on));if(marks)marks.visible=on&&frameIndex===result.frames.length-1;dirty=true};
$('pattern-toggle').onclick=()=>setPatternVisible($('pattern-pane').hidden);$('hide-pattern').onclick=()=>setPatternVisible(false);$('edit-pattern').onclick=()=>setPatternVisible(true);
$('garment').onchange=()=>selectStarter($('garment').value);$('reset-pattern').onclick=()=>selectStarter(kind);
for(const id of ['width','length','cuff'])$(id).oninput=()=>{invalidate();renderPattern();status('Pattern size changed. Run drape to preview the new fit.')};
for(const id of ['waist','fabric','spacing','steps','print','settle-quality'])$(id).onchange=()=>{invalidate();applyFabric();status('Drape settings changed. Run drape.');};
$('apply-size').onclick=()=>{remember();base=patternWithSettings(base,{...settings(),waistPins:false});$('width').value=100;$('length').value=100;$('cuff').value=100;invalidate();renderPattern();status('Size committed to the editable outline.');};
$('undo-pattern').onclick=()=>{const last=history.pop();if(!last)return;base=last.base;$('width').value=last.width;$('length').value=last.length;$('cuff').value=last.cuff??100;invalidate();renderPattern();status('Previous pattern restored. Run drape again.');};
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
$('use-body').onclick=async()=>{try{const snap=await readArtistSnapshot('cloth');if(running)return;if(!snap)throw Error('No character sent yet. Send from Body Studio first.');setBody(snap.positions,snap.name||'Body Studio character');status('Exact Body Studio character loaded. Run drape; strongly bent poses may require corrections.')}catch(e){status(e.message)}};
for(const id of ['obj','glb','nom'])$('export-'+id).onclick=()=>{if(!result||running||grabState)return;try{const mesh=chosenMesh();let bytes=garmentExports(mesh)[id];if(id!=='obj')bytes=materialExport(bytes,id,activeMaps,fabrics.find(f=>f.id===$('fabric').value).roughness,fabrics.find(f=>f.id===$('fabric').value).base_color,activeMapFactors);download(bytes,'ClothLab-'+kind+'.'+id,{obj:'text/plain',glb:'model/gltf-binary',nom:'application/x-nomad-sculpt'}[id]);status(id.toUpperCase()+' exported · final triangles and pattern UVs, garment only.')}catch(e){status(e.message)}};
$('finish-seams').onchange=()=>{if(result){setGrabMode(false);stopReplay();updateFrame(result.frames.length-1);showMetrics(result)}};
$('reset-maps').onclick=()=>{if(result){activeMaps=result.material?{color:result.material}:{};activeMapFactors=null;boxlabMaps?.clear();refreshMaps()}};
for(const k of ['color','normal','roughness'])$(k+'-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||!result||running)return;const current=result;try{if(file.size>32*1024*1024)throw Error('Map exceeds 32 MiB.');const bytes=new Uint8Array(await file.arrayBuffer());checkPNG(bytes);const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));if(k==='roughness'){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height).data;if(pixels.some((x,i)=>i%4===0&&(x!==pixels[i+1]||x!==pixels[i+2]))) {image.close();throw Error('Use a grayscale roughness PNG, not a packed ORM texture.');}}image.close();if(result!==current||running)return;activeMaps={...activeMaps,[k]:bytes};if(activeMapFactors&&(k==='normal'||k==='roughness'))activeMapFactors={...activeMapFactors,[k]:1};boxlabMaps?.clear();refreshMaps();status(k+' map applied to the existing garment UV atlas.');}catch(e){status(e.message)}};

const grabRay=new T.Raycaster(),grabNdc=new T.Vector2(),grabPlane=new T.Plane(),grabPoint=new T.Vector3(),grabCanvas=renderer.domElement;
function setGrabMode(on){
 $('grab-mode').setAttribute('aria-pressed',String(on));grabCanvas.style.cursor=on?'grab':'';
}
function grabRayAt(e){const r=grabCanvas.getBoundingClientRect();grabNdc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);grabRay.setFromCamera(grabNdc,camera);}
$('grab-mode').onclick=()=>{
 if(grabState||!result||!result.finish.mesh||result.finish.skipped.length)return;
 const on=$('grab-mode').getAttribute('aria-pressed')!=='true';
 if(on){stopReplay();$('finish-seams').checked=true;updateFrame(result.frames.length-1);showMetrics(result);status('Preparing local grab contact surface…');try{grabTree??=bodyTree(positions,gnm.indices);}catch(e){status(e.message);return}setGrabMode(true);status('Grab on · Pencil or mouse on cloth; finger or background orbits. Drag, then release to settle.');}
 else{setGrabMode(false);status('Grab off · orbit normally.');}
};
function startGrab(e){
 if($('grab-mode').getAttribute('aria-pressed')!=='true'||grabState||running||!result||e.pointerType==='touch'||e.button!==0)return;
 grabRayAt(e);const hit=grabRay.intersectObject(clothMesh,false)[0];if(!hit)return;
 const bodyHit=grabRay.intersectObject(bodyMesh,false)[0];if(bodyHit&&bodyHit.distance+0.0005<hit.distance)return;
 const mesh=chosenMesh(),offset=hit.faceIndex*3,vs=mesh.faceIndices.slice(offset,offset+3);
 if(vs.length!==3)return;
 const v=Array.from(vs).sort((a,b)=>hit.point.distanceToSquared(new T.Vector3().fromArray(mesh.positions,a*3))-hit.point.distanceToSquared(new T.Vector3().fromArray(mesh.positions,b*3)))[0];
 try{
  const session=localGrab(mesh,grabTree,v,{radius:+$('grab-radius').value/100,pins:result.finish.pins||[]});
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
   const dense=g.session.finalize(),candidate={...g.mesh,positions:v.slice()},diag=penetrationReport(positions,gnm.indices,candidate.positions,candidate.faceIndices,{tree:grabTree}),before=chosenDiag(g.mesh);
   if(diag.inside>before.inside||diag.deepestMm>before.deepestMm+1){cancelGrab();status('Grab refused: sampled body clearance worsened. Try a smaller movement.');return}
   // At final commit only, reject a collapsed or excessively stretched edge.
   for(let i=0;i<candidate.faceIndices.length;i+=3){const [a,b,c]=Array.from(candidate.faceIndices.slice(i,i+3),x=>x*3);for(const [x,y] of [[a,b],[b,c],[c,a]]){const l=p=>Math.hypot(p[x]-p[y],p[x+1]-p[y+1],p[x+2]-p[y+2]),old=l(g.mesh.positions),next=l(v);if(old>1e-6&&(next<old*.15||next>old*2.5))throw Error('Grab exceeded safe local edge stretch. Try a smaller movement.');}}
   grabHistory.push(g.prior);if(grabHistory.length>15)grabHistory.shift();grabEdit={mesh:candidate,diagnostic:diag,stats:{...g.session.stats(),denseSamples:dense.samples,corrected:dense.corrected}};grabState=null;orbit.enabled=true;grabCanvas.style.cursor='grab';updateFrame(result.frames.length-1);showMetrics(result);syncControls();status('Grab settled · editable final mesh, original UVs retained. Undo or export.');
  }
 }catch(err){cancelGrab();status(err.message)}
}
grabCanvas.addEventListener('pointerdown',startGrab,true);grabCanvas.addEventListener('pointermove',moveGrab,true);grabCanvas.addEventListener('pointerup',e=>endGrab(e),true);grabCanvas.addEventListener('pointercancel',e=>endGrab(e,true),true);grabCanvas.addEventListener('lostpointercapture',e=>endGrab(e,true),true);
$('grab-cancel').onclick=()=>cancelGrab();
$('grab-undo').onclick=()=>{if(grabState||!grabHistory.length)return;grabEdit=grabHistory.pop();stopReplay();$('finish-seams').checked=true;updateFrame(result.frames.length-1);showMetrics(result);syncControls();status('Previous local cloth shape restored.');};
$('grab-reset').onclick=()=>{if(grabState||!grabEdit)return;grabHistory.push(grabEdit);grabEdit=null;stopReplay();updateFrame(result.frames.length-1);showMetrics(result);syncControls();status('Original finished drape restored.');};

window.addEventListener('pagehide' ,()=>{disposed=true;terminate();});
boxlabMaps=mountBoxLabMaterialSet({mount:$('color-file').closest('label'),getResult:()=>result,getTicket:()=>materialTicket,isBusy:()=>running||!!grabState,commit:(maps,factors)=>{activeMaps=maps;activeMapFactors=factors;refreshMaps();},status});
(async()=>{try{gnm=await neutralGeometry();setBody(gnm.positions,'Neutral GNM');spawnWorker();}catch(e){status(e.message)}})();
