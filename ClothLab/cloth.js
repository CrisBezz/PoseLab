import {checkPNG,materialExport} from './materials.js?v=C3.0';
import * as T from '../Studio/vendor/three.module.js';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js?v=P7.1';
import {download} from '../Studio/export.js?v=P6.0';
import {readArtistSnapshot} from '../Studio/artist-workspace-handoff.js?v=P64.0';
import {neutralGeometry} from './engine.js?v=C3.0';
import {checkedBody,garmentExports} from './geometry.js?v=C3.0';
import {clone,patternWithSettings,pathD,seamOptions,pairSeams,movePoint,portablePattern,GARMENTS} from './pattern.js?v=C3.0';
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',status=x=>{$('status').textContent=x};
let pendingPattern=null;let gnm,positions,sourceLabel='Neutral GNM',patterns,fabrics=[],base,kind='tshirt',worker,pendingId=0,ready=false,running=false,result=null,history=[],drag=null,playing=false,playStart=0,frameIndex=-1,dirty=true,disposed=false;
const colors=['#92d5bc','#e9b78d','#91b9e8','#e1a6d2','#ceb9ef','#dcdc83'];
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.01,40),renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;$('viewport').append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.minDistance=.25;orbit.maxDistance=10;orbit.touches.ONE=T.TOUCH.ROTATE;orbit.touches.TWO=T.TOUCH.DOLLY_PAN;orbit.addEventListener('change',()=>dirty=true);
scene.add(new T.HemisphereLight(0xe9f1ff,0x786c60,1.65));
for(const [c,p,v] of [[0xfff0db,2.2,[2,3,3]],[0xc4ddff,1.2,[-2,1,2]],[0xffffff,1.5,[0,3,-3]]]){const l=new T.DirectionalLight(c,p);l.position.set(...v);scene.add(l)}
const grid=new T.GridHelper(4,40,0x68717e,0x3b4753);scene.add(grid);
let bodyMesh,clothMesh,marks,finishedView=false,activeMaps={},materialTicket=0;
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
 if(!bodyMesh)return;const b=new T.Box3().setFromBufferAttribute(bodyMesh.geometry.attributes.position),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3()),d=Math.max(s.y,s.x/Math.max(camera.aspect,.5),.6)*.64/Math.tan(T.MathUtils.degToRad(camera.fov/2));orbit.target.copy(c);camera.position.copy(c).add(view==='side'?new T.Vector3(d,0,0):view==='front'?new T.Vector3(0,0,d):new T.Vector3(d*.58,.025,d*.82));orbit.update();dirty=true;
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
function chosenMesh(){return $('finish-seams').checked&&result?.finish?.mesh&&result.finish.closed.length?result.finish.mesh:result.mesh}
function updateFrame(index){
 if(!result||!clothMesh||index<0||index>=result.frames.length)return;
 frameIndex=index;const last=index===result.frames.length-1,mesh=last?chosenMesh():result.mesh;
 clothMesh.geometry.dispose();clothMesh.geometry=renderedGeometry(mesh,last?mesh.positions:result.frames[index].positions);
 finishedView=mesh!==result.mesh;const diag=finishedView?result.finish.diagnostic:result.diagnostic;
 if(marks){marks.geometry.dispose();marks.geometry=new T.BufferGeometry();marks.geometry.setAttribute('position',new T.BufferAttribute(diag.points,3));marks.visible=$('inspect').getAttribute('aria-pressed')==='true'&&last;}dirty=true;
}
function draw(now){if(disposed)return;requestAnimationFrame(draw);orbit.update();if(playing&&result){
 const index=Math.min(result.frames.length-1,Math.floor((now-playStart)/130));if(index!==frameIndex)updateFrame(index);
 if(index===result.frames.length-1)stopReplay();
 }if(dirty){renderer.render(scene,camera);dirty=false;}}
requestAnimationFrame(draw);
function applyFabric(){const f=fabrics.find(x=>x.id===$('fabric').value);if(!f)return;clothMaterial.color.setRGB(...f.base_color);clothMaterial.roughness=f.roughness;dirty=true;$('fabric-info').textContent=f.description+' · '+f.density_g_m2+' g/m²';}
function refreshMaps(){const ticket=++materialTicket;applyFabric();for(const k of ['map','normalMap','roughnessMap']){clothMaterial[k]?.dispose();clothMaterial[k]=null}const slots={color:'map',normal:'normalMap',roughness:'roughnessMap'};
 for(const [k,bytes] of Object.entries(activeMaps)){if(!bytes)continue;const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));new T.TextureLoader().load(url,tx=>{URL.revokeObjectURL(url);if(ticket!==materialTicket){tx.dispose();return;}tx.colorSpace=k==='color'?T.SRGBColorSpace:T.NoColorSpace;clothMaterial[slots[k]]=tx;if(k==='color')clothMaterial.color.setRGB(1,1,1);if(k==='roughness')clothMaterial.roughness=1;clothMaterial.needsUpdate=true;dirty=true;},undefined,()=>URL.revokeObjectURL(url));}
 clothMaterial.needsUpdate=true;dirty=true;$('map-status').textContent=Object.keys(activeMaps).join(', ')||'Flat fabric';
}
function showResult(r){
 stopReplay();clearMesh(clothMesh);clearMesh(marks);result=r;const mesh=chosenMesh();clothMesh=new T.Mesh(renderedGeometry(mesh,mesh.positions),clothMaterial);scene.add(clothMesh);
 marks=new T.Points(new T.BufferGeometry(),markMaterial);scene.add(marks);frameIndex=r.frames.length-1;activeMaps=r.material?{color:r.material}:{};refreshMaps();updateFrame(frameIndex);showMetrics(r);dirty=true;syncControls();status('Drape complete · inspect the fit, then export or adjust the pattern.');
}
function showMetrics(r){
 const m=$('metric-list');m.replaceChildren();const add=(name,value)=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;m.append(dt,dd);};
 const mesh=chosenMesh();add('Cloth mesh',mesh.positions.length/3+' verts / '+mesh.faceIndices.length/3+' tris');add('Seam finish',r.finish.closed.length+' closed / '+r.finish.skipped.length+' left open');add('Welded vertices',String(mesh!==r.mesh?r.finish.merged:0));add('Sewing constraints',String(r.summary.stitch_constraint_count));add('Max seam gap',r.summary.stitch_gap_max_mm.toFixed(2)+' mm');add('Mean stretch error',(r.summary.stretch_error_mean_ratio*100).toFixed(1)+'%');add('Waist pins',String(r.summary.pinned_particle_count));const diag=mesh!==r.mesh?r.finish.diagnostic:r.diagnostic;add('Body depth samples',diag.inside+' / '+diag.total);add('Max estimated penetration',diag.deepestMm.toFixed(2)+' mm');add('Fabric mass',(r.summary.fabric_mass_kg*1000).toFixed(1)+' g');add('Self-contact pairs',String(r.selfContacts));add('Physics calculation',(r.solveMs/1000).toFixed(2)+' s');
 $('metrics').hidden=false;const warning=diag.inside>0||r.summary.stitch_gap_max_mm>5||r.finish.skipped.length>0;
 $('fit-warning').textContent=warning?'Fit needs review. Clearance shows red sampled locations deeper than 1 mm; large seam gaps or crossing folds may remain. This is a static beta result, not collision-free certification.':'Sampled body clearance and sewing look encouraging. Inspect visually; sampled clearance is not continuous collision certification.';
}
function invalidate(){stopReplay();result=null;clearMesh(clothMesh);clothMesh=null;clearMesh(marks);marks=null;$('metrics').hidden=true;dirty=true;syncControls()}
function settings(){return {width:+$('width').value/100,length:+$('length').value/100,waistPins:$('waist').checked,fabric:$('fabric').value,print:$('print').value,spacing:+$('spacing').value,steps:+$('steps').value}}
function syncControls(){
 for(const id of ['garment','width','length','fabric','spacing','steps','waist','print','use-body','neutral','reset-pattern','reset-drape','apply-size','edit-pattern','save-pattern','open-pattern','remove-choice','remove-seam','seam-a','seam-b','sew','reverse-seam'])$(id).disabled=!ready||running;
 $('run').disabled=!ready||running||!positions||!base;$('cancel').disabled=!running;$('undo-pattern').disabled=running||!history.length;
 for(const id of ['play','final','reset-drape','export-obj','export-glb','export-nom','finish-seams','color-file','normal-file','roughness-file','reset-maps'])$(id).disabled=running||!result;
 $('width-value').textContent=$('width').value+'%';$('length-value').textContent=$('length').value+'%';$('waist-row').hidden=kind!=='skirt';
 $('apply-size').disabled=!ready||running||(+ $('width').value===100&&+ $('length').value===100);
}
function remember(){if(base){history.push({base:clone(base),width:$('width').value,length:$('length').value});if(history.length>25)history.shift();}}
function selectStarter(value){kind=value;base=clone(patterns[value]);history=[];$('width').value=100;$('length').value=100;$('waist').checked=true;invalidate();renderPattern();syncControls();status(GARMENTS[kind]+' selected. Edit pattern or Run drape.')}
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
 const root=element('g',{transform:'scale(1 -1)'},svg),canDrag=+ $('width').value===100&&+ $('length').value===100&&!running;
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
function endDrag(e,cancel){if(!drag||e.pointerId!==drag.id)return;const old=drag;drag=null;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);if(cancel)base=old.base;else if(old.moved){history.push({base:old.base,width:'100',length:'100'});status('Outline point updated. Run drape to validate and sew the edited pattern.');}renderPattern();}
svg.addEventListener('pointerup',e=>endDrag(e,false));svg.addEventListener('pointercancel',e=>endDrag(e,true));svg.addEventListener('lostpointercapture',e=>{if(drag)endDrag(e,true)});
function terminate(){if(worker){worker.terminate();worker=null;}}
function spawnWorker(){
 terminate();const w=new Worker(new URL('./solver.js?v=C3.0',import.meta.url),{type:'module'});worker=w;
 w.onerror=()=>{if(w!==worker)return;running=false;ready=false;terminate();syncControls();status('Cloth engine failed. Reload ClothLab to retry.');};
 w.onmessage=e=>{
  if(worker!==w||e.data.id!==pendingId)return;
  const d=e.data;
  if(!d.ok){running=false;pendingPattern=null;syncControls();status(d.error);return}
  if(d.patterns){patterns=d.patterns;fabrics=d.fabrics;if(!base){base=clone(patterns[kind]);$('fabric').replaceChildren(...fabrics.map(f=>new Option(f.name,f.id)));$('fabric').value='cotton_poplin';applyFabric();renderPattern();}ready=true;syncControls();if(gnm){document.body.dataset.ready='true';status('Ready · choose a garment and Run drape.');}}
  else if(d.validated&&pendingPattern){
    const p=pendingPattern;pendingPattern=null;running=false;kind=p.kind;base=p.base;history=[];$('garment').value=kind;$('width').value=100;$('length').value=100;$('waist').checked=p.waistPins;
    invalidate();renderPattern();syncControls();status('Saved pattern opened. Run drape on the current character.');
  }
  else if(d.result){running=false;showResult(d.result)}
 };
 w.postMessage({id:++pendingId,method:'init'});
}
function run(){
 if(!ready||running||!positions||!base)return;stopReplay();running=true;syncControls();status('Simulating real sewn panels on the selected GNM body…');
 worker.postMessage({id:++pendingId,method:'run',payload:{kind,base,settings:settings(),positions:positions.slice(),indices:gnm.indices.slice(),neutral:gnm.positions.slice()}});
}
$('run').onclick=run;$('cancel').onclick=()=>{if(!running)return;running=false;pendingPattern=null;ready=false;terminate();syncControls();status('Cancelled. Preparing a clean solver.');spawnWorker()};
$('play').onclick=()=>{if(!result)return;if(playing){stopReplay();return;}playing=true;playStart=performance.now();frameIndex=-1;updateFrame(0);$('play').textContent='Pause replay'};
$('final').onclick=()=>{stopReplay();updateFrame(result.frames.length-1)};
$('reset-drape').onclick=()=>{invalidate();status('Drape cleared; pattern and character preserved.')};
$('front').onclick=()=>frame('front');$('side').onclick=()=>frame('side');$('frame').onclick=()=>frame('angle');
$('wire').onclick=()=>{const on=$('wire').getAttribute('aria-pressed')!=='true';$('wire').setAttribute('aria-pressed',String(on));clothMaterial.wireframe=on;dirty=true};
$('inspect').onclick=()=>{const on=$('inspect').getAttribute('aria-pressed')!=='true';$('inspect').setAttribute('aria-pressed',String(on));if(marks)marks.visible=on&&frameIndex===result.frames.length-1;dirty=true};
$('pattern-toggle').onclick=()=>setPatternVisible($('pattern-pane').hidden);$('hide-pattern').onclick=()=>setPatternVisible(false);$('edit-pattern').onclick=()=>setPatternVisible(true);
$('garment').onchange=()=>selectStarter($('garment').value);$('reset-pattern').onclick=()=>selectStarter(kind);
for(const id of ['width','length'])$(id).oninput=()=>{invalidate();renderPattern();status('Pattern size changed. Run drape to preview the new fit.')};
for(const id of ['waist','fabric','spacing','steps','print'])$(id).onchange=()=>{invalidate();applyFabric();status('Drape settings changed. Run drape.');};
$('apply-size').onclick=()=>{remember();base=patternWithSettings(base,{...settings(),waistPins:false});$('width').value=100;$('length').value=100;invalidate();renderPattern();status('Size committed to the editable outline.');};
$('undo-pattern').onclick=()=>{const last=history.pop();if(!last)return;base=last.base;$('width').value=last.width;$('length').value=last.length;invalidate();renderPattern();status('Previous pattern restored. Run drape again.');};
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
for(const id of ['obj','glb','nom'])$('export-'+id).onclick=()=>{if(!result||running)return;try{const mesh=chosenMesh();let bytes=garmentExports(mesh)[id];if(id!=='obj')bytes=materialExport(bytes,id,activeMaps,fabrics.find(f=>f.id===$('fabric').value).roughness,fabrics.find(f=>f.id===$('fabric').value).base_color);download(bytes,'ClothLab-'+kind+'.'+id,{obj:'text/plain',glb:'model/gltf-binary',nom:'application/x-nomad-sculpt'}[id]);status(id.toUpperCase()+' exported · final triangles and pattern UVs, garment only.')}catch(e){status(e.message)}};
$('finish-seams').onchange=()=>{if(result){stopReplay();updateFrame(result.frames.length-1);showMetrics(result)}};
$('reset-maps').onclick=()=>{if(result){activeMaps=result.material?{color:result.material}:{};refreshMaps()}};
for(const k of ['color','normal','roughness'])$(k+'-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||!result||running)return;const current=result;try{if(file.size>32*1024*1024)throw Error('Map exceeds 32 MiB.');const bytes=new Uint8Array(await file.arrayBuffer());checkPNG(bytes);const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));if(k==='roughness'){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height).data;if(pixels.some((x,i)=>i%4===0&&(x!==pixels[i+1]||x!==pixels[i+2]))) {image.close();throw Error('Use a grayscale roughness PNG, not a packed ORM texture.');}}image.close();if(result!==current||running)return;activeMaps={...activeMaps,[k]:bytes};refreshMaps();status(k+' map applied to the existing garment UV atlas.');}catch(e){status(e.message)}};
window.addEventListener('pagehide' ,()=>{disposed=true;terminate();});
(async()=>{try{gnm=await neutralGeometry();setBody(gnm.positions,'Neutral GNM');spawnWorker();}catch(e){status(e.message)}})();
