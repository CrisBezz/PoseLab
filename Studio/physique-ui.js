import {hasLocalShape,setLocalShape} from './local-shape.js?v=P51.0';
import {isStylised,measurementBounds} from './shape-mode.js?v=P51.0';
import {bodyFaceZones} from './face-zones.js?v=P40.3';
import {expressionPresets,mountExpressionGallery} from './expression-presets.js?v=P43.0';
import {startingPhysiqueBlend,startingPhysiquePosition} from './starting-physique.js?v=P39.1';
import {measureValue,setMeasurement,tongueOffset,setTongue,makePreset,physiqueJSON,parsePhysique,readPresetLibrary,savePresetLibrary,MAX_PRESETS} from './physique.js?v=P51.0';
import {download} from './export.js?v=P3.1';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const detailsState=new Map(),expressionCache=new WeakMap(),expressionControllers=new WeakMap();
function group(parent,title,open=false){
 const d=el('details',null,'physique-group');d.open=detailsState.get(title)??open;d.append(el('summary',title));d.ontoggle=()=>detailsState.set(title,d.open);parent.append(d);return d;
}
function section(parent,title){const h=el('h3',title);parent.append(h);return h}
export function buildShapePanel(panel,{solver,state,transaction,slider,adjust,refresh,say,zoneHover=()=>{},mountPca=()=>{},mountNamedDrag=()=>{}}){
 const data=solver.raw.physique;if(!data)throw Error('Physique data is missing');
 section(panel,'Starting physique');
 panel.append(el('p','Choose an editable starting silhouette on the same GNM mesh. Pose and expression stay as they are.'));
 const blend=el('section',null,'starting-blend'),blendRow=el('div',null,'slider'),blendLabel=el('label','Starting physique blend'),blendOut=el('output'),blendInput=el('input');blendInput.type='range';blendInput.min='0';blendInput.max='100';blendInput.step='1';blendInput.setAttribute('aria-label','Masculine to Feminine physique');blendRow.append(blendLabel,blendOut,blendInput);blend.append(blendRow);
 const anchors=el('div',null,'starting-blend-anchors');anchors.append(el('span','Masculine'),el('span','Neutral'),el('span','Feminine'));blend.append(anchors);
 const hint=el('p');blend.append(hint);panel.append(blend);
 function syncBlend(){const q=startingPhysiquePosition(data.presets,state.identity),p=Math.round(q.percent);blendInput.value=String(p);blendOut.textContent=p===0?'Masculine':p===50?'Neutral':p===100?'Feminine':p+'%';hint.textContent=q.exact&&!hasLocalShape(state.identity)?'Live starting shape. Refine with the shape zones afterwards.':'Custom physique. Moving this slider sets a fresh starting shape; pose and expression stay.';blendInput.setAttribute('aria-valuetext',(q.exact?'':'Custom, nearest starter ')+blendOut.textContent)}
 adjust(blendInput,{apply:()=>{state.identity.set(startingPhysiqueBlend(data.presets,+blendInput.value));setLocalShape(state.identity,null);return true},update:syncBlend,identity:true});syncBlend();refresh(syncBlend);
 const grid=el('div',null,'physique-gallery');
 for(const p of data.presets){
  const b=el('button',null,'physique-card');b.dataset.physique=p.key;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');svg.setAttribute('viewBox','0 0 96 108');svg.setAttribute('aria-hidden','true');use.setAttribute('href','./assets/physique-silhouettes.svg?v=P43.0#'+p.key);use.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href','./assets/physique-silhouettes.svg?v=P43.0#'+p.key);svg.append(use);
  b.append(svg,el('span',p.label));b.setAttribute('aria-pressed',String(!hasLocalShape(state.identity)&&p.identity.every((v,i)=>Math.abs(v-state.identity[i])<1e-6)));
  b.onclick=()=>transaction(()=>{state.identity.set(p.identity);setLocalShape(state.identity,null)});grid.append(b);
 }
 panel.append(grid);
 const library=group(panel,'My physiques',false),name=el('input');name.type='text';name.maxLength=48;name.placeholder='Name current physique';name.setAttribute('aria-label','Physique name');
 const list=el('select');list.setAttribute('aria-label','Saved physiques');let records=readPresetLibrary();
 const sync=()=>{list.replaceChildren(new Option('Choose saved physique',''));records.forEach((p,i)=>list.append(new Option(p.name,String(i))));apply.disabled=remove.disabled=true};
 const buttons=el('div',null,'preset');const save=el('button','Save current'),apply=el('button','Apply saved'),remove=el('button','Delete saved'),exportButton=el('button','Export physique'),importButton=el('button','Import physique'),file=el('input');file.type='file';file.hidden=true; // Custom iPad extensions may have a generic MIME; validate content below.
 buttons.append(save,apply,remove,exportButton,importButton);library.append(name,list,buttons,file);
 const selected=()=>list.value===''?null:records[+list.value];
 const applyRecord=p=>{if(p.stylised&&!isStylised(state.identity)){say('Enable Stylised mode before applying this artistic physique.');return false}return transaction(()=>{state.identity.set(p.identity);setLocalShape(state.identity,p.localShape)})};
 list.onchange=()=>{apply.disabled=remove.disabled=!selected()};sync();
 save.onclick=()=>{try{
  const p=makePreset(name.value,state.identity);if(records.some(r=>r.name.toLowerCase()===p.name.toLowerCase()))throw Error('Name already saved; choose a different name.');
  if(records.length>=MAX_PRESETS)throw Error('Library is full; export or remove a preset.');
  const next=[...records,p];savePresetLibrary(next);records=next;sync();list.value=String(records.length-1);list.onchange();say('Physique saved on this device.');
 }catch(e){say(e.message)}};
 apply.onclick=()=>{const p=selected();if(p)applyRecord(p)};
 remove.onclick=()=>{const p=selected();if(!p||!confirm('Delete saved physique "'+p.name+'"?'))return;try{const next=records.filter(r=>r!==p);savePresetLibrary(next);records=next;sync();say('Saved physique removed.')}catch(e){say(e.message)}};
 exportButton.onclick=()=>{try{const label=name.value.trim()||'My physique',text=physiqueJSON(label,state.identity),safe=label.replace(/[^a-zA-Z0-9 _-]/g,'_');download(text,safe+'.posephysique','application/json');say('Physique exported.')}catch(e){say(e.message)}};
 importButton.onclick=()=>file.click();file.onchange=async()=>{try{if(file.files[0]){if(file.files[0].size>65536)throw Error('Physique file is too large.');const p=parsePhysique(await file.files[0].text());if(applyRecord(p))say('Physique loaded: '+p.name)}}catch(e){say(e.message)}finally{file.value=''}};
 library.append(el('p','Saved starts are stored on this device only. Export a physique to carry it between devices.'));
 const measureRows=[];const hover=(row,key)=>{row.addEventListener('pointerenter',()=>zoneHover(key));row.addEventListener('pointerleave',()=>zoneHover(null))};
 function dimSlider(parent,m,factor=100,unit='cm'){
  const row=el('div',null,'slider'),label=el('label',m.label),output=el('output'),input=el('input');input.type='range';input.step='.1';input.setAttribute('aria-label',m.label);row.append(label,output,input);parent.append(row);hover(row,'measure:'+m.label);
  const update=()=>{const val=measureValue(m,state.identity)*factor,[lo,hi]=measurementBounds(m,isStylised(state.identity),state.identity);input.min=(Math.floor(Math.min(lo*factor,val)*10)/10).toFixed(1);input.max=(Math.ceil(Math.max(hi*factor,val)*10)/10).toFixed(1);input.value=String(val);output.textContent=val.toFixed(1)+' '+unit};
  measureRows.push(update);
  adjust(input,{apply:()=>setMeasurement(m,state.identity,+input.value/factor,data.measurements),update:()=>{measureRows.forEach(f=>f());for(const b of grid.children)b.setAttribute('aria-pressed','false')},identity:true});
  // Bind actual values after all helpers exist.
  update();
 }
 const bodyMeasures=group(panel,'Body measurements',true);mountNamedDrag(bodyMeasures,0);bodyMeasures.append(el('p',isStylised(state.identity)?'Local artistic sculpt controls use soft anatomical falloff. Neighboring details within the region can move; the distant body stays fixed.':'Neutral-body landmark spans / thicknesses in cm, not clothing circumferences. Sliders redistribute genuine GNM shape modes.'));
 const bodySliders=group(bodyMeasures,'Measurement sliders');for(const m of data.measurements.filter(m=>m.region==='body'))dimSlider(bodySliders,m);
 const proportions=group(panel,'Skeletal proportions',true);mountNamedDrag(proportions,1);
 const proportionSliders=group(proportions,'Proportion sliders');solver.raw.boneScaleLabels.forEach((n,i)=>{slider(proportionSliders,n,state.identity,8+i,-3,3,.05);hover(proportionSliders.lastElementChild,'proportion:'+(8+i))});
 data.identityLabels.forEach((n,i)=>{if(data.identityKinds[i]==='proportion'){slider(proportionSliders,n,state.identity,42+i,-2,2,.05);hover(proportionSliders.lastElementChild,'proportion:'+(42+i))}});
 const facial=group(panel,'Face measurements');mountNamedDrag(facial,2);if(isStylised(state.identity))facial.append(el('p','Local facial sculpt controls. Raw Face identity PCA modes remain correlated.'));const facialSliders=group(facial,'Facial measurement sliders');for(const m of data.measurements.filter(m=>m.region==='face'))dimSlider(facialSliders,m);
 const advanced=group(panel,'Advanced body morphs'),bodyPca=[];if(isStylised(state.identity))advanced.append(el('p','Raw GNM PCA modes are inherently correlated across the surface. For independent named dimensions, use Body measurements.'));
 const add=(parent,controls,label,index)=>{const c={label,index,min:-3,max:3};controls.push(c);slider(parent,label,state.identity,index,c.min,c.max,.05)};
 for(let i=0;i<8;i++)add(advanced,bodyPca,'Body '+(i+1),16+i);
 data.identityLabels.forEach((n,i)=>{if(data.identityKinds[i]==='body')add(advanced,bodyPca,n,42+i)});
 mountPca(advanced,'body-morphs','identity',bodyPca);
 const skeleton=group(panel,'Advanced skeletal PCA'),skeletalPca=[];
 for(let i=0;i<8;i++)add(skeleton,skeletalPca,'Skeleton '+(i+1),i);
 data.identityLabels.forEach((n,i)=>{if(data.identityKinds[i]==='skeletal')add(skeleton,skeletalPca,n,42+i)});
 mountPca(skeleton,'skeletal-pca','identity',skeletalPca);
 const reset=el('button','Reset shape','wide');reset.onclick=()=>transaction(()=>{state.identity.fill(0);setLocalShape(state.identity,null)});panel.append(reset);
 refresh(()=>{measureRows.forEach(f=>f());for(const b of grid.children){const p=data.presets.find(x=>x.key===b.dataset.physique);b.setAttribute('aria-pressed',String(!hasLocalShape(state.identity)&&p.identity.every((v,i)=>Math.abs(v-state.identity[i])<1e-6)))}});
}
// The complete authoritative Detail PCA list drives both the existing raw
// sliders and the direct surface editor. No parallel index catalogue.
export function detailPcaGroups(solver){
 const data=solver.raw.physique,control=(index,label)=>({index,label,min:-3,max:3});
 const face=Array.from({length:10},(_,i)=>control(24+i,'Face '+(i+1)));
 data.identityLabels.forEach((name,i)=>{if(data.identityKinds[i]==='face')face.push(control(42+i,name))});
 return [
  {key:'face-identity',title:'Face identity',field:'identity',open:false,controls:face},
  {key:'hand-identity',title:'Hand identity',field:'identity',open:false,controls:Array.from({length:8},(_,i)=>control(34+i,'Hand '+(i+1)))},
  {key:'expression-modes',title:'Expression modes',field:'expression',open:false,controls:solver.raw.expressionLabels.map((name,i)=>control(i,name))}
 ];
}
export function buildDetailPanel(panel,{solver,state,transaction,slider,adjust,frame,refresh,detailColors,isDetailColored,mountPca=()=>{},identityFirst=false}){
 const data=solver.raw.physique;
 if(identityFirst){
  section(panel,'Face & hand identity');panel.append(el('p','Shape the actual GNM facial and hand identity. Expressions and gaze are in Pose → Expressions.'));
  for(const modes of detailPcaGroups(solver).filter(m=>m.field==='identity')){
   const d=group(panel,modes.title,modes.open);for(const c of modes.controls)slider(d,c.label,state.identity,c.index,c.min,c.max,.05);mountPca(d,modes.key,modes.field,modes.controls);
  }
  return;
 }
 section(panel,'Face and tongue');
 const focus=el('button','Frame head','wide');focus.onclick=frame;panel.append(focus);const colors=el('button','Eye & mouth colours','wide');const sync=()=>colors.setAttribute('aria-pressed',String(isDetailColored()));colors.onclick=()=>{detailColors(!isDetailColored());sync()};sync();refresh(sync);panel.append(colors);
 let presets=expressionCache.get(solver);if(!presets){presets=expressionPresets(bodyFaceZones(solver),state.expression.length);expressionCache.set(solver,presets)}
 let controller=expressionControllers.get(solver);if(!controller){controller={};expressionControllers.set(solver,controller)}
 const gallery=mountExpressionGallery(panel,presets,{model:'body',controller,getValues:()=>state.expression,apply:values=>transaction(()=>state.expression.set(values)),adjust:(input,{apply,update})=>adjust(input,{apply:()=>{const a=apply();if(a)state.expression.set(a);return true},update,identity:false})});refresh(gallery.sync);
 panel.append(el('p','Tongue adjustment is manual. Open the mouth using the opening control before moving it forward; extreme settings can intersect. No automatic tongue tracking.'));
 function expressionMeasure(label,m){
  const row=el('div',null,'slider'),lab=el('label',label),out=el('output'),input=el('input');input.type='range';input.step='.5';input.setAttribute('aria-label',label);row.append(lab,out,input);panel.append(row);
  function update(){let value=tongueOffset(m,state.expression)*1000;input.min=(Math.floor(Math.min(-m.range*1000,value)*2)/2).toFixed(1);input.max=(Math.ceil(Math.max(m.range*1000,value)*2)/2).toFixed(1);input.value=value;out.textContent=value.toFixed(1)+' mm'}
  adjust(input,{apply:()=>setTongue(m,state.expression,+input.value/1000),update,identity:false});update();refresh(update);
 }
 if(data.mouth)expressionMeasure('Mouth opening change',data.mouth);
 expressionMeasure('Tongue forward / back',data.tongue);
 const eyes=group(panel,'Manual eyes');for(const side of ['left','right']){const j=solver.jointMap[side+'_eye'];for(let a=0;a<2;a++)slider(eyes,side+' eye '+['pitch','yaw'][a],state.rotations,j*3+a,-25,25,1,true)}
 for(const modes of detailPcaGroups(solver)){
  const section=group(panel,modes.title,modes.open),values=state[modes.field];
  for(const c of modes.controls)slider(section,c.label,values,c.index,c.min,c.max,.05);
  mountPca(section,modes.key,modes.field,modes.controls);
 }
 const resetExp=el('button','Reset expression / gaze','wide');resetExp.onclick=()=>transaction(()=>{state.expression.fill(0);for(let side of ['left','right'])state.rotations.fill(0,solver.jointMap[side+'_eye']*3,solver.jointMap[side+'_eye']*3+3)});panel.append(resetExp);
 const reset=el('button','Reset character','wide');reset.onclick=()=>transaction(()=>{for(let a of Object.values(state))a.fill(0)},{resetPins:true});panel.append(reset);
}
