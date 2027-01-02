import {CUSTOM_LEGACY_NAME} from './pattern-author.js?v=C9.0';
import {orientWelded,fairArmholes} from './seam-fairing.js?v=C8.0';
import {finishSeams} from './finish.js?v=C8.0';
import {createEngine} from './engine.js?v=C1.0';
import {garmentPattern,patternWithSettings,GARMENTS,isShirt} from './pattern.js?v=C9.0';
import {checkedBody,bodyOffset,importedAvatar,translatePositions,validateResult,meshFromResult} from './geometry.js?v=C1.0';
import {penetrationReport} from './diagnostics.js?v=C8.0';
// Pure functions also used by the numeric regression; the only simulation is
// the pinned MIT Muslin core for the drape; local interactive finish is separate.
export function computeDrape(e,{kind,base,settings,positions,indices,neutral}){
 if(!GARMENTS[kind])throw Error('Unknown garment.');
 if(![45,35,25].includes(settings.spacing)||![80,140,220].includes(settings.steps))throw Error('Invalid drape quality.');
 checkedBody(positions,indices);checkedBody(neutral,indices);
 const pattern=patternWithSettings(base,settings);
 const skirt=kind==='skirt'||kind==='custom'&&pattern.pieces.every(p=>p.id.startsWith('skirt'));
 if(kind==='custom'){const ids=new Set(pattern.pieces.map(p=>p.id));if(!(skirt?ids.has('skirt_front')&&ids.has('skirt_back'):ids.has('front')&&ids.has('back')))throw Error('Custom drape needs front and back panels of the same garment family.');if(!pattern.sewing.length)throw Error('Connect at least one seam before draping a custom pattern.');}
 const offset=bodyOffset(positions,neutral),avatar=importedAvatar(positions,indices,offset);
 e.loadPattern(JSON.stringify(pattern));const issues=e.validation();
 if(issues.length)throw Error('Pattern: '+issues.slice(0,3).map(x=>x.message).join('; '));
 const knownShirt=isShirt(kind)||kind==='custom'&&['sleeve_left','sleeve_right','front','back'].every(id=>pattern.pieces.some(p=>p.id===id))&&['armhole-left-front','armhole-left-back','armhole-right-front','armhole-right-back'].every(id=>pattern.sewing.some(s=>s.id===id));
 const fitted=kind==='tshirt-fitted'||kind==='custom'&&!skirt&&pattern.name!==CUSTOM_LEGACY_NAME,iterations=settings.settle==='firm'?18:12;
 // The exact imported GNM remains the collider. Only Muslin's real built-in
 // avatar wrap initializer changes for the calibrated fitted garment.
 const placement=fitted?{poseBlend:{from:'a_pose',to:'t_pose',t:.45},avatarMeasurements:{height_cm:174,chest_cm:98,waist_cm:82,hip_cm:100}}:{};
 const started=performance.now();
 const r=e.simulate({template:skirt?'ensemble':'tshirt',avatar:true,steps:settings.steps,spacingMm:settings.spacing,iterations,substeps:1,...placement,fabric:settings.fabric,selfCollision:true,importedAvatar:avatar,frames:true,frameStride:Math.ceil(settings.steps/20)});
 const solveMs=performance.now()-started;validateResult(r);
 if(r.avatarMesh?.source!=='imported'||r.avatarMesh.positions.length!==positions.length||r.avatarMesh.indices.length!==indices.length)throw Error('Simulation did not use the selected GNM collider.');
 for(let i=0;i<positions.length;i++)if(r.avatarMesh.positions[i]!==Math.fround(positions[i]-offset[i%3]))throw Error('Collider coordinates unexpectedly changed.');
 for(let i=0;i<indices.length;i++)if(r.avatarMesh.indices[i]!==indices[i])throw Error('Collider topology unexpectedly changed.');
 const frames=r.frames.filter(f=>f.positions?.length===r.positions.length&&f.positions.every(Number.isFinite));
 if(frames.length!==r.frames.length||!frames.length||frames.length>23)throw Error('Invalid solver timeline.');
 const self=e.collisionOverlay({frame:frames.length-1}).overlay;
 const diagnostic=penetrationReport(positions,indices,translatePositions(r.positions,offset),r.triangleIndices);
 const mesh=meshFromResult(r,offset,GARMENTS[kind]);
 const raw=JSON.parse(new TextDecoder().decode(e.resultJson()));
 let finish;
 function checkedFinish(refineArmholes){const f=finishSeams(mesh,raw,{refineArmholes,refineMatchedSleeves:fitted&&refineArmholes});if(f.closed.length){const d=penetrationReport(positions,indices,f.mesh.positions,f.mesh.faceIndices);if(d.inside>diagnostic.inside||d.deepestMm>diagnostic.deepestMm+1)throw Error('Finishing worsened sampled clearance');f.diagnostic=d;}f.pins=Array.from(new Set((raw.pinned_particles||[]).map(v=>f.vertexMap[v])));delete f.vertexMap;return f;}
 try{finish=checkedFinish(false);if(knownShirt&&(finish.skipped.length||fitted)){try{const improved=checkedFinish(true);if(improved.closed.length>finish.closed.length||fitted&&improved.closed.length===finish.closed.length&&improved.added<finish.added)finish=improved;}catch(err){finish.refinementRefusal=err.message;}}}catch(err){finish={mesh:null,closed:[],skipped:raw.sewing.map(s=>s.id),reason:err.message};}
 // C7 fixes actual inherited panel orientation before local seam geometry fairing.
 // Preserve the raw C1/C2 drape and C5 closure if the local visual-quality guard
 // refuses an unusual custom/posed shirt.
 if(finish.mesh&&finish.closed.length){
  try{const oriented=orientWelded(finish.mesh);finish.mesh=oriented.mesh;finish.winding={flipped:oriented.flipped,wrongEdges:oriented.wrongEdges};}
  catch(err){finish={mesh:null,closed:[],skipped:raw.sewing.map(s=>s.id),reason:'Finished sewing orientation refused: '+err.message};}
  if(finish.mesh&&knownShirt&&!finish.skipped.length){
   try{const fair=fairArmholes(finish.mesh,positions,indices),{mesh:fm,diagnostic:fd,...stats}=fair;
    if(fair.valid&&fd.inside<=finish.diagnostic.inside&&fd.deepestMm<=finish.diagnostic.deepestMm+1){finish.mesh=fm;finish.diagnostic=fd;finish.fairing=stats;}
    else finish.fairingRefusal='Sleeve smoothing did not pass local shape/contact checks; oriented welded mesh retained.';
   }catch(err){finish.fairingRefusal=err.message;}
  }
 }
 const material=settings.print&&settings.print!=='none'?e.fabricPreviewPng({fabric:settings.fabric,pattern:settings.print,size:1024}):null;
 const frameList=frames.map(f=>({step:f.step,positions:translatePositions(f.positions,offset)}));
 // The last rendered result and exports use the authoritative final positions,
 // regardless of whether the requested solver stride landed on that exact step.
 if(frameList.at(-1).step!==r.steps)frameList.push({step:r.steps,positions:mesh.positions.slice()});
 else frameList[frameList.length-1]={step:r.steps,positions:mesh.positions.slice()};
 return {mesh,finish,placement,iterations,material,frames:frameList,summary:r.summary,diagnostic,selfContacts:self.contact_pairs,selfDepthMm:self.max_depth_mm??Math.max(0,...(self.contacts||[]).map(c=>c.depth_mm)),solveMs,colliderVertices:r.avatarMesh.vertices,colliderTriangles:r.avatarMesh.triangles,pattern,offset,sourceVersion:r.coreVersion};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 let enginePromise;const engine=()=>enginePromise??=createEngine();
 self.onmessage=async e=>{
  const {id,method,payload}=e.data;
  try{
   const core=await engine();
   if(method==='init'){
    const patterns=Object.fromEntries(Object.keys(GARMENTS).map(k=>[k,garmentPattern(core,k)]));
    self.postMessage({id,ok:true,patterns,fabrics:core.fabrics(),coreVersion:core.version});return;
   }
   if(method==='validate'){
    core.loadPattern(JSON.stringify(payload));const issues=core.validation();
    if(issues.length)throw Error('Pattern: '+issues.slice(0,3).map(x=>x.message).join('; '));
    self.postMessage({id,ok:true,validated:true});return;
   }
   if(method!=='run')throw Error('Unsupported ClothLab worker request.');
   const result=computeDrape(core,payload);
   const {mesh,frames,diagnostic}=result;
   self.postMessage({id,ok:true,result},[mesh.positions.buffer,mesh.uvs.buffer,mesh.faceOffsets.buffer,mesh.faceIndices.buffer,mesh.uvIndices.buffer,mesh.faceGroups.buffer,diagnostic.points.buffer,...frames.map(f=>f.positions.buffer)]);
  }catch(err){self.postMessage({id,ok:false,error:String(err.message||err)});}
 };
}
