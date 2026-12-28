import {inspectMultiresFile} from './multires.js?v=P60.0';
export function createOwnUI(api){
 const section=document.createElement('section');section.className='own-controls';
 section.innerHTML=`<h3>Your character</h3>
 <p>Import a static humanoid mesh; an upright A or T pose is easiest, but posed humanoids can also be fitted. Align the actual GNM guide, then transfer its skin weights onto your original topology.</p>
 <div class="preset"><button id="ownImport" class="accent">Import mesh</button><button id="ownExample">Try sample</button></div>
 <details id="ownMultiPanel"><summary>High-resolution GNM sculpt · Levels 1–3</summary>
 <h3>1 · Send to Nomad</h3>
 <button class="wide accent" id="ownMultiBase">Export recoverable GNM sculpt base · NOM</button>
 <p id="ownMultiBaseHint">Exports the current GNM physique in its neutral pose, with original UVs and a hidden recovery tag.</p>
 <details id="ownMultiInstructions"><summary>Nomad workflow · step by step</summary><ol><li>Open the recoverable NOM in Nomad. Leave the hidden PoseLab GNM INDEX layer at 0%; do not delete or edit it.</li><li>Enable Keep topology. Use Multiresolution, smooth Catmull-Clark, no sharp/linear subdivision. At Level 1 save a separate matching tagged NOM: 148,199 vertices.</li><li>Subdivide to Level 2 (592,387) or Level 3 (2,368,763). Sculpt on new layers. Keep the original UVs; no remesh, decimate, dynamic topology or UV repack.</li><li>Save a native .nom at the highest level with the complete hierarchy. Return here. Choose the sculpt and, if needed, the matching tagged Level 1 backup.</li></ol></details>
 <h3>2 · Return from Nomad</h3>
 <button class="wide" id="ownMultiSource">Choose subdivided NOM</button><input type="file" id="ownMultiFile" hidden><p id="ownMultiName">No sculpt selected.</p><p id="ownMultiCheck" role="status">Choose a native Multiresolution NOM to check its level and recovery tag.</p>
 <button class="wide" id="ownMultiRef">Choose matching tagged Level 1 reference (optional)</button><input type="file" id="ownMultiRefFile" hidden><p id="ownMultiRefName">Optional if the original UV and topology identity can be proven; recommended for Level 3.</p><button class="wide" id="ownMultiRefClear" hidden>Clear Level 1 reference</button><p id="ownMultiRefCheck" role="status"></p><button class="wide accent" id="ownMultiOpen" disabled>Verify and bind high-resolution sculpt</button>
 <p>The current GNM shape, including Stylised edits, remains available through Return to GNM. The rig previews the recovered original 37,105 vertices; full-detail NOM retains your high-resolution quads, UVs and editable sculpt layers. Keep BODY POSE at 0% before reimport. The output is a single detailed level; recover Multiresolution in Nomad before another subdivision. Geometry and UVs only; paint and materials are not transferred. Level 3 is a high-memory preview: save your source first; allow time for preparation. Level 4 remains disabled pending memory verification.</p></details>
 <button class="wide" id="ownPaletteOpen">Open artist palette</button><input type="file" id="ownPaletteFile" hidden><button class="wide" id="ownIndexedExample">Try indexed sculpt sample</button><input id="ownFile" type="file" hidden>
 <div id="ownStatus" class="photo-status" role="status">Choose OBJ, GLB or Nomad v7. Up to 500k vertices, 1M evaluated triangles, 128 MiB.</div>
 <div id="ownBody" hidden><h3 id="ownTitle"></h3><p id="ownCounts"></p><p id="ownWarnings"></p>
 <label class="row"><span>Show GNM guide</span><input type="checkbox" id="ownGuide" checked></label>
 <div id="ownSetup" hidden>
  <h3>1 · Align to the rig</h3>
  <label class="row"><span>Source up axis</span><select id="ownUp" aria-label="Source up axis"><option value="y">Y up</option><option value="z">Z up</option></select></label>
  <label class="row"><span>Turn source</span><select id="ownYaw" aria-label="Turn source"><option value="0">0°</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option></select></label>
  <label class="row"><span>Fit scale</span><output id="ownScaleValue">100%</output></label><input id="ownScale" aria-label="Own mesh scale" type="range" min="50" max="150" value="100" step="1">
  <div id="ownOffsets"></div>
  <button class="wide" id="ownAuto">Reset / auto align</button>
  <h3>2 · Fit the skeleton</h3>
  <p id="ownIndexReason" hidden></p><div id="ownOrderTools" hidden><p>Source file is not overwritten; current fitted-node history is cleared.</p><button class="wide" id="ownRestoreOrder">Restore exact GNM indexing</button></div><div id="ownIndexedTools" hidden><p>Original GNM quad order and shared UVs verified. For an upright artist sculpt made from the PoseLab sculpt base, estimate the skeleton from matching vertices and bind by exact GNM skin influence indices.</p><button class="wide accent" id="ownArtistBlend">Blend artist physique</button><div id="ownArtistBlendControls" hidden><p id="ownArtistEndpoint">0% = original neutral GNM; 100% = imported sculpt.</p><label class="row"><span>Artist physique strength</span><output id="ownArtistStrengthOut">100%</output></label><input type="range" min="0" max="100" step="1" value="100" id="ownArtistStrength" aria-label="Artist physique strength"><button class="wide" id="ownArtistTarget">Choose alternate 0% sculpt</button><input type="file" id="ownArtistTargetFile" hidden><button class="wide" id="ownArtistNeutral">Use original neutral as 0%</button><button class="wide" id="ownArtistThird">Add another sculpt target</button><input id="ownArtistThirdFile" type="file" hidden><button class="wide" id="ownArtistThirdSample">Try additional sculpt sample</button><div id="ownArtistThirdControls" hidden><p id="ownArtistThirdLabel"></p><label class="row"><span>Additional sculpt strength</span><output id="ownArtistThirdOut">0%</output></label><input type="range" min="0" max="100" step="1" value="0" id="ownArtistThirdStrength" aria-label="Additional sculpt strength"><button class="wide" id="ownArtistThirdRemove">Remove additional sculpt</button><p id="ownArtistWeights"></p></div><button class="wide" id="ownPaletteSave">Save artist palette</button><button class="wide" id="ownArtistLayers">NOM · editable artist mix</button><button class="wide" id="ownArtistRoundtrip">NOM · recoverable sculpt source</button><p>To sculpt the chosen blend in Nomad and return to PoseLab, use the recoverable source. Leave the hidden INDEX layer at 0%; put sculpt edits on a new layer. The source is baked and the original UV layout will be restored when imported.</p><p>Artist A/B layers at 100% reproduce the selected mix. Slide each to zero to remove that contribution. This export is a neutral sculpt, not a posed rig.</p><button class="wide accent" id="ownArtistPhotoFit">Match blend from photos</button><div class="preset"><button class="accent" id="ownArtistApply">Use blended sculpt</button><button id="ownArtistCancel">Cancel blend</button></div><p>Both sculpts must use the same neutral GNM source coordinates. Original files are untouched. Review the live mesh; interpolation does not guarantee absence of folds. Apply is one Undo step before binding.</p></div><button class="wide" id="ownIndexedFit">Fit indexed skeleton</button><button class="wide accent" id="ownIndexedBind">Bind exact GNM topology</button></div>
  <div class="preset"><button id="ownA">A Pose guide</button><button id="ownT">T Pose guide</button></div>
  <button class="wide accent" id="ownAutoPose">Auto fit posed mesh · Beta</button>
  <p>For a posed humanoid, match the source orientation first. The app checks five 3D views locally and suggests a body rig only when alignment improves. Inspect the joints before binding.</p>
  <button class="wide" id="ownAutoProportions">Auto fit pose + limb lengths · Beta</button>
  <p>Optional for stylised or asymmetric limbs: compare independently observed left/right arm and leg lengths across five views, then refine the rest rig only if the actual mesh fits better than pose-only. No extra skin binding or mesh edits. Dense sources above 150,000 vertices / 300,000 triangles use ordinary pose fit or manual nodes.</p>
  <button class="wide" id="ownWrists">Estimate wrist targets</button>
  <p>Shape and IK can get you close. Then use explicit node fitting for unusual proportions.</p>
  <button class="wide accent" id="ownFitNodes" aria-pressed="false">Edit fitting nodes</button>
  <div id="ownFitControls" hidden>
   <label class="row"><span>Mirror node positions</span><input id="ownFitMirror" type="checkbox" checked></label>
   <select id="ownFitJoint" aria-label="Fitting node"></select>
   <label class="row"><span>Move whole hand at wrist</span><input id="ownFitWholeHand" type="checkbox" checked></label>
   <p id="ownFitPosition"></p>
   <p>Tap any rig node and drag the gizmo's centre in Front or Side view, or drag an axis. Mirror ON fits both sides; OFF lets you adjust one side. Select a wrist (hand) to move its whole finger rig as one. Tap a finger for individual adjustment. Uncheck Move whole hand for wrist-only edits. Other nodes hold position.</p>
   <div class="preset"><button id="ownFitReset">Reset node</button><button id="ownFitResetAll">Reset all nodes</button></div>
  </div>
  <h3>3 · Transfer skin weights</h3>
  <label class="row"><span>Soften weights</span><input type="checkbox" id="ownSmooth" checked></label>
  <button class="wide accent" id="ownBind">Auto bind rig</button><button class="wide" id="ownAccept" hidden>Accept approximate bind</button>
  <p id="ownQuality"></p>
 </div>
 <div id="ownMultiBound" hidden><h3>High-resolution rig ready</h3><p id="ownMultiCounts"></p><p>Lightweight posing preview; full detail is held locally for Export → NOM. The existing pose presets, FK/IK, Photo and body capture drive the same rig. Save a full .poselab project in Files; recovery is not available for high-resolution sources. Weight editing and head attachment are not enabled for this workflow yet.</p><button id="ownMultiExport" class="wide accent">Export full-resolution NOM</button><button id="ownMultiRestore" class="wide">Restore source pose</button></div>
 <div id="ownBound" hidden><h3>Rig ready</h3><p id="ownBoundQuality"></p>
 <button class="wide" id="ownRestoreBind">Restore source pose</button>
 <label class="row"><span>Inspect bone weights</span><input id="ownWeights" type="checkbox"></label>
 <select id="ownBone" aria-label="Inspect bone" hidden></select>
 <button class="wide accent" id="ownPaintWeights" aria-pressed="false">Paint weights</button>
 <div id="ownWeightControls" hidden>
  <label class="row"><span>Mirror brush</span><input id="ownWeightMirror" type="checkbox"></label>
  <p id="ownMirrorCoverage">Mirror uses reliable left/right partners in the original bind mesh.</p>
  <label class="row"><span>Brush mode</span><select id="ownWeightOp" aria-label="Weight brush mode"><option value="add">Add</option><option value="remove">Subtract</option><option value="smooth">Smooth</option></select></label>
  <label class="row"><span>Radius</span><output id="ownWeightRadiusValue">6.5 cm</output></label><input id="ownWeightRadius" type="range" aria-label="Weight brush radius" min="1" max="25" step=".5" value="6.5">
  <label class="row"><span>Strength</span><output id="ownWeightStrengthValue">60%</output></label><input id="ownWeightStrength" type="range" aria-label="Weight brush strength" min="5" max="100" step="5" value="60">
  <p>Choose a bone above, paint on the connected surface with Pencil or touch. Amber = strong influence. Add, Subtract and Smooth redistribute normalized weights; use View to navigate. Undo/Redo each stroke. Mirror ON paints the paired bone in pink; OFF edits one side. Unmatched vertices stay independent.</p>
 </div>
 <p id="ownWeightLimit" hidden>Weight painting is limited to 150,000 imported vertices; dense meshes can still be inspected and posed.</p>
 <p>Blue = no selected bone influence, amber = strong influence. Pose, Photo and Capture drive the GNM skeleton. Your mesh has no GNM facial shape morphs; head/eye bones can move, but soft-tissue expression transfer is not provided.</p>
 <button class="wide" id="ownUnbind">Unbind / refit</button></div>
 <button class="wide" id="ownReturn">Return to GNM</button>
 <p>Save a .poselab project to keep this rig. Export uses original source scale and topology. Layered NOM adds a POSE sculpt layer (0 = original, 100% = posed).</p></div>
 <button class="wide" id="ownCancelWork" hidden>Cancel work</button>`;
 const $=id=>section.querySelector('#'+id);let displayed=null,multiSource=null,multiRef=null,sourceInfo=null,refInfo=null,sourceChecking=false,refChecking=false,sourceRevision=0,refRevision=0;
 for(const axis of ['X','Y','Z']){
  const row=document.createElement('label');row.className='row';const label=document.createElement('span'),out=document.createElement('output'),input=document.createElement('input');label.textContent=axis+' offset';out.id='own'+axis+'Value';row.append(label,out);
  input.type='range';input.min=-30;input.max=30;input.step=.5;input.value=0;input.id='own'+axis;input.setAttribute('aria-label','Own '+axis+' offset (cm)');$('ownOffsets').append(row,input);
  input.oninput=()=>api.align(readSettings());
 }
 function readSettings(){return {up:$('ownUp').value,yaw:+$('ownYaw').value,relativeScale:+$('ownScale').value/100,offset:['X','Y','Z'].map(x=>+$('own'+x).value/100)}}
 function setFields(s){$('ownUp').value=s.up;$('ownYaw').value=s.yaw;$('ownScale').value=Math.round(s.relativeScale*100);$('ownScaleValue').textContent=Math.round(s.relativeScale*100)+'%';['X','Y','Z'].forEach((x,i)=>{$('own'+x).value=s.offset[i]*100;$('own'+x+'Value').textContent=(s.offset[i]*100).toFixed(1)+' cm'})}
 function quality(r){if(!r)return '';if(r.method==='indexed-gnm')return '100% indexed skin correspondence · mean shape difference '+(r.mean*100).toFixed(1)+' cm. Inspect deformation; this is not an alignment confidence score.';return Math.round(r.coverage*100)+'% within '+(r.height*.05*100).toFixed(1)+' cm of guide · mean '+(r.mean*100).toFixed(1)+' cm · 95th percentile '+(r.p95*100).toFixed(1)+' cm. This measures alignment, not guaranteed rig quality.'}
 function status(message){$('ownStatus').textContent=message}
 function refresh(){
  const own=api.get(),busy=api.busy(),has=!!own,bound=!!own?.binding,pending=own?.pending;
  $('ownBody').hidden=!has;$('ownSetup').hidden=!has||bound;$('ownBound').hidden=!bound||!!own?.multires;$('ownMultiBound').hidden=!own?.multires;$('ownMultiCounts').textContent=own?.multires?'Level '+own.multires.level+' · '+own.multires.vertices.toLocaleString()+' vertices · '+own.multires.faces.toLocaleString()+' quads · '+own.multires.layers.length+' sculpt layers · verified by '+(own.multires.provenance||'index correspondence'):'';for(const id of ['ownMultiSource','ownMultiRef','ownMultiExport','ownMultiRestore'])$(id).disabled=busy;$('ownMultiBase').disabled=busy||!api.canArtistBase();$('ownMultiBaseHint').textContent=api.canArtistBase()?'Exports current GNM physique in its neutral pose, with original UVs and a hidden recovery tag.':'Return to the standard GNM character to export a new recoverable base.';$('ownMultiRefClear').hidden=!multiRef;$('ownMultiRefClear').disabled=busy;$('ownMultiOpen').disabled=busy||sourceChecking||refChecking||!multiSource||!sourceInfo||!!multiRef&&!refInfo;$('ownCancelWork').hidden=!busy||!!api.artistBlendSession();$('ownAccept').hidden=!pending;
  for(const id of ['ownPaletteOpen','ownImport','ownExample','ownIndexedExample','ownGuide','ownUp','ownYaw','ownScale','ownX','ownY','ownZ','ownAuto','ownA','ownT','ownWrists','ownAutoPose','ownAutoProportions','ownSmooth','ownBind','ownAccept','ownReturn','ownUnbind','ownRestoreBind','ownWeights','ownBone','ownPaintWeights','ownWeightOp','ownWeightMirror','ownWeightRadius','ownWeightStrength','ownFitNodes','ownFitMirror','ownFitWholeHand','ownFitJoint','ownFitReset','ownFitResetAll','ownIndexedFit','ownIndexedBind','ownRestoreOrder','ownArtistBlend'])$(id).disabled=busy;
  if(!has){displayed=null;return}
  const m=own.mesh;const exact=api.indexedCompatible();$('ownIndexedTools').hidden=bound||!exact;const blend=api.artistBlendSession();$('ownArtistBlendControls').hidden=!blend;$('ownArtistBlend').hidden=!!blend;if(blend){$('ownArtistStrength').value=String(Math.round(blend.strength*100));$('ownArtistStrengthOut').textContent=Math.round(blend.strength*100)+'%';$('ownArtistEndpoint').textContent='0% = '+blend.label+'; 100% = imported sculpt.';for(const id of ['ownArtistStrength','ownArtistTarget','ownArtistNeutral','ownArtistPhotoFit','ownArtistApply','ownArtistThird','ownArtistThirdSample','ownArtistThirdStrength','ownArtistThirdRemove','ownPaletteSave','ownArtistLayers','ownArtistRoundtrip'])$(id).disabled=!!blend.loading;$('ownArtistCancel').disabled=false;$('ownArtistThirdControls').hidden=!blend.third;
 $('ownArtistThirdStrength').value=String(Math.round(blend.thirdStrength*100));$('ownArtistThirdOut').textContent=Math.round(blend.thirdStrength*100)+'%';
 $('ownArtistThirdLabel').textContent=blend.thirdLabel||'';
 $('ownArtistWeights').textContent='Base '+Math.round((1-blend.strength-blend.thirdStrength)*100)+'% · Imported '+Math.round(blend.strength*100)+'% · Additional '+Math.round(blend.thirdStrength*100)+'%';
 $('ownArtistPhotoFit').disabled=!!blend.loading;
 $('ownArtistPhotoFit').title=blend.third?'Search two sculpt contributions.':''}$('ownIndexReason').hidden=bound||exact;$('ownIndexReason').textContent=api.indexReason();$('ownOrderTools').hidden=bound||exact||!api.indexedOrderCandidate();$('ownTitle').textContent=m.name;$('ownCounts').textContent=(own.multires?'Posing preview · ':'')+(m.positions.length/3).toLocaleString()+' vertices · '+(m.faceOffsets.length-1).toLocaleString()+' faces · '+(m.completeUV?'indexed UVs':m.partialUV?'partial UVs':'no UVs')+' · '+m.groups.length+' group(s)';
  $('ownWarnings').textContent=(m.positions.length/3>150000||m.triangleIndices.length/3>300000?'Dense mesh: binding and posing may be slower on iPad. ':'')+m.warnings.join(' ');$('ownGuide').checked=own.guide;$('ownWeights').checked=!!own.weightView;$('ownBone').hidden=!own.weightView;
  if(displayed!==own){setFields(own.alignment.settings);$('ownBone').replaceChildren(...api.joints().map((n,i)=>new Option(n.replaceAll('_',' '),i)));$('ownFitJoint').replaceChildren(...api.joints().map((n,i)=>new Option(n.replaceAll('_',' '),i)));displayed=own}
  $('ownBone').value=String(Math.max(0,api.selected()));
  $('ownPaintWeights').disabled=busy||!bound||m.positions.length/3>150000;$('ownPaintWeights').textContent=api.weightPaint()?'Done painting · View':'Paint weights';$('ownPaintWeights').setAttribute('aria-pressed',String(api.weightPaint()));$('ownWeightControls').hidden=!api.weightPaint();$('ownWeightMirror').checked=api.weightMirror();$('ownMirrorCoverage').textContent=own.weightMirrorMap?Math.round(own.weightMirrorMap.coverage*100)+'% of lateral vertices paired · tolerance '+(own.weightMirrorMap.tolerance*100).toFixed(2)+' cm. Unmatched vertices stay independent.':'Mirror uses reliable left/right partners in the original bind mesh.';$('ownWeightLimit').hidden=m.positions.length/3<=150000;
  if(!bound){const editing=api.fitMode(),j=api.selected();$('ownFitNodes').setAttribute('aria-pressed',String(editing));$('ownFitNodes').textContent=editing?'Done fitting nodes':'Edit fitting nodes';$('ownFitControls').hidden=!editing;$('ownFitMirror').checked=api.fitMirror();$('ownFitJoint').value=String(j);$('ownFitWholeHand').checked=api.fitWholeHand();$('ownFitWholeHand').disabled=busy;$('ownFitReset').textContent=api.fitWholeHand()&&api.isFitHand(j)?'Reset hand position':'Reset node';$('ownFitReset').disabled=busy||j<0;$('ownFitResetAll').disabled=busy||!own.fitOffsets;$('ownFitPosition').textContent=j>=0?api.nodePosition(j).map((v,i)=>'XYZ'[i]+' '+(v*100).toFixed(1)+' cm').join(' · '):'Select a node';setFields(own.alignment.settings);$('ownQuality').textContent=quality(pending?.binding.report||own.lastReport)}else $('ownBoundQuality').textContent=quality(own.binding.report);
 }
 $('ownMultiSource').onclick=()=>$('ownMultiFile').click();$('ownMultiRef').onclick=()=>$('ownMultiRefFile').click();$('ownMultiBase').onclick=api.artistBase;
 function clearRef(){refRevision++;multiRef=null;refInfo=null;refChecking=false;$('ownMultiRefName').textContent='Optional if the original UV and topology identity can be proven; recommended for Level 3.';$('ownMultiRefCheck').textContent='';refresh()}
 $('ownMultiRefClear').onclick=clearRef;
 $('ownMultiFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const revision=++sourceRevision;multiSource=file;sourceInfo=null;sourceChecking=true;clearRef();
  $('ownMultiName').textContent=file.name;$('ownMultiCheck').textContent='Checking native file metadata…';refresh();
  try{const info=await inspectMultiresFile(file);if(revision!==sourceRevision)return;sourceInfo=info;$('ownMultiCheck').textContent='Level '+info.level+' · '+info.vertices.toLocaleString()+' vertices · '+info.faces.toLocaleString()+' quads · '+info.sculptLayers+' sculpt layers · '+(info.tag?'INDEX tag found. Still requires full verification.':'No INDEX tag. PoseLab can try to prove the original coarse UV atlas and topology. If this fails, choose the matching tagged Level 1 source.')}
  catch(err){if(revision!==sourceRevision)return;$('ownMultiCheck').textContent=err.message;status(err.message)}
  finally{if(revision===sourceRevision){sourceChecking=false;refresh()}}
 };
 $('ownMultiRefFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const revision=++refRevision;multiRef=file;refInfo=null;refChecking=true;$('ownMultiRefName').textContent=file.name;$('ownMultiRefCheck').textContent='Checking reference metadata…';refresh();
  try{if(file.size>128*1024*1024)throw Error('Level 1 reference must be under 128 MiB.');const info=await inspectMultiresFile(file);if(revision!==refRevision)return;if(info.level!==1||!info.tag)throw Error('Choose a Level 1 NOM with its untouched INDEX tag, or clear this reference.');refInfo=info;$('ownMultiRefCheck').textContent='Tagged Level 1 found · must match this sculpt during verification.'}
  catch(err){if(revision!==refRevision)return;$('ownMultiRefCheck').textContent=err.message}
  finally{if(revision===refRevision){refChecking=false;refresh()}}
 };
 $('ownMultiOpen').onclick=()=>api.multiresOpen(multiSource,multiRef);$('ownMultiExport').onclick=api.multiresExport;$('ownMultiRestore').onclick=api.restoreBind;
 $('ownPaletteOpen').onclick=()=>$('ownPaletteFile').click();$('ownPaletteFile').onchange=async e=>{const input=e.currentTarget,f=input.files?.[0];try{if(f)await api.paletteOpen(f)}finally{input.value=''}};$('ownPaletteSave').onclick=api.paletteSave;$('ownArtistLayers').onclick=api.artistLayers;$('ownArtistRoundtrip').onclick=api.artistRoundtrip;$('ownImport').onclick=()=>$('ownFile').click();$('ownFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)api.importFile(f)};
 $('ownExample').onclick=api.example;$('ownIndexedExample').onclick=api.indexedExample;$('ownGuide').onchange=()=>api.guide($('ownGuide').checked);
 for(const id of ['ownUp','ownYaw','ownScale'])$(id).oninput=()=>api.align(readSettings());
 $('ownAuto').onclick=()=>api.align({up:$('ownUp').value,yaw:+$('ownYaw').value,relativeScale:1,offset:[0,0,0]});
 $('ownA').onclick=()=>api.pose('apose');$('ownT').onclick=()=>api.pose('tpose');$('ownWrists').onclick=api.wrists;$('ownAutoPose').onclick=api.autoPose;$('ownAutoProportions').onclick=api.autoProportions;$('ownFitNodes').onclick=api.enterFit;$('ownFitMirror').onchange=api.toggleFitMirror;$('ownFitWholeHand').onchange=api.toggleFitHand;$('ownFitJoint').onchange=()=>api.select(+$('ownFitJoint').value);$('ownFitReset').onclick=()=>api.resetFit(false);$('ownFitResetAll').onclick=()=>api.resetFit(true);
 $('ownArtistBlend').onclick=api.beginArtistBlend;$('ownArtistStrength').oninput=()=>{$('ownArtistStrengthOut').textContent=$('ownArtistStrength').value+'%';api.artistStrength(+$('ownArtistStrength').value/100)};$('ownArtistTarget').onclick=()=>$('ownArtistTargetFile').click();$('ownArtistTargetFile').onchange=async e=>{const input=e.currentTarget,file=input.files?.[0];try{if(file)await api.artistTarget(file)}finally{input.value=''}};$('ownArtistNeutral').onclick=api.artistNeutral;$('ownArtistPhotoFit').onclick=api.artistPhotoFit;
 $('ownArtistThird').onclick=()=>$('ownArtistThirdFile').click();
 $('ownArtistThirdFile').onchange=async e=>{const input=e.currentTarget,file=input.files?.[0];try{if(file)await api.artistThird(file)}finally{input.value=''}};
 $('ownArtistThirdSample').onclick=api.artistThirdSample;$('ownArtistThirdRemove').onclick=api.artistThirdRemove;
 $('ownArtistThirdStrength').oninput=()=>api.artistThirdStrength(+$('ownArtistThirdStrength').value/100);$('ownArtistApply').onclick=()=>api.finishArtistBlend(true);$('ownArtistCancel').onclick=()=>api.finishArtistBlend(false);
 $('ownRestoreOrder').onclick=api.restoreIndexedOrder;$('ownIndexedFit').onclick=api.indexedFit;$('ownIndexedBind').onclick=api.indexedBind;$('ownBind').onclick=()=>api.bind($('ownSmooth').checked);$('ownAccept').onclick=api.accept;
 $('ownCancelWork').onclick=api.cancel;$('ownRestoreBind').onclick=api.restoreBind;$('ownUnbind').onclick=api.unbind;$('ownReturn').onclick=api.returnToGNM;
 $('ownPaintWeights').onclick=api.toggleWeightPaint;$('ownWeightMirror').onchange=api.toggleWeightMirror;
 function brush(){const r=+$('ownWeightRadius').value,v=+$('ownWeightStrength').value;$('ownWeightRadiusValue').textContent=r.toFixed(1)+' cm';$('ownWeightStrengthValue').textContent=v+'%';api.brushSettings($('ownWeightOp').value,r/100,v/100)}
 $('ownWeightOp').onchange=brush;$('ownWeightRadius').oninput=brush;$('ownWeightStrength').oninput=brush;
 $('ownWeights').onchange=()=>api.weightView($('ownWeights').checked);$('ownBone').onchange=()=>api.select(+$('ownBone').value);
 refresh();return {element:section,status,refresh};
}
