// Artistic starting expressions derived from the genuine GNM expression
// response basis. Signed targets describe physical landmark motion, in units
// of each existing manual zone's measured range, not authored vertex offsets.
import {zoneValue} from './face-zones.js';
import {EXPRESSION_BASIS,MAX_EXPRESSION_FILE,expressionRecord,readExpressions,writeExpressions,expressionLibraryJSON,parseExpressionLibrary,mergeExpressions,expressionAtStrength,expressionStrengthOf} from './expression-library.js?v=P40.2';
import {download} from './export.js?v=P3.1';
const both=(part,value)=>({['left-'+part]:value,['right-'+part]:value});
export const EXPRESSION_STARTERS=[
 {key:'neutral',label:'Neutral',targets:{}},
 {key:'happy',label:'Happy',targets:{...both('smile',.65),...both('cheek',.65),...both('lid',.16),mouth:.16}},
 {key:'sad',label:'Sad',targets:{...both('smile',-.46),...both('brow',.21),...both('lid',.26),...both('cheek',-.18)}},
 {key:'surprised',label:'Surprised',targets:{...both('brow',.84),...both('lid',-.18),mouth:.72,pucker:.15}},
 {key:'angry',label:'Angry',targets:{...both('brow',-.55),...both('lid',.37),...both('smile',-.24),nose:.40}},
 {key:'worried',label:'Worried',targets:{...both('brow',.50),...both('smile',-.28),mouth:.17,...both('lid',.16)}},
 {key:'skeptical',label:'Sceptical',targets:{'left-brow':.72,'right-brow':-.30,'right-lid':.23,'left-smile':.22}},
 {key:'pucker',label:'Pucker',targets:{pucker:.78,mouth:.07,...both('smile',-.12)}},
 {key:'wink-left',label:'Wink L',targets:{'left-lid':.94,...both('smile',.26)}},
 {key:'wink-right',label:'Wink R',targets:{'right-lid':.94,...both('smile',.26)}},
 {key:'soft-smile',label:'Soft smile',targets:{...both('smile',.28),...both('cheek',.28),...both('lid',.07)}},
 {key:'laugh',label:'Laugh',targets:{...both('smile',.73),...both('cheek',.76),...both('lid',.52),mouth:.65}},
 {key:'squint',label:'Squint',targets:{...both('lid',.67),...both('cheek',.24),...both('brow',-.26)}},
 {key:'sleepy',label:'Sleepy',targets:{...both('lid',.48),...both('brow',-.08),...both('smile',-.08),mouth:.07}},
 {key:'eyes-closed',label:'Eyes closed',targets:{...both('lid',.92)}},
 {key:'disgust',label:'Disgust',targets:{nose:.75,...both('smile',-.32),...both('brow',-.25),...both('lid',.31),mouth:.17}},
 {key:'fear',label:'Fear',targets:{...both('brow',.72),...both('lid',-.30),...both('smile',-.16),mouth:.40}},
 {key:'smirk-left',label:'Smirk L',targets:{'left-smile':.57,'left-cheek':.38,'right-smile':.02,'left-brow':.20}},
 {key:'smirk-right',label:'Smirk R',targets:{'right-smile':.57,'right-cheek':.38,'left-smile':.02,'right-brow':.20}},
 {key:'yawn',label:'Yawn',targets:{mouth:.90,pucker:.21,...both('lid',.45),...both('brow',.18)}},
 {key:'determined',label:'Determined',targets:{...both('brow',-.36),...both('lid',.28),...both('smile',-.15),pucker:.06}},
 {key:'confused',label:'Confused',targets:{'left-brow':.44,'right-brow':-.18,'right-lid':.23,'left-smile':-.23,mouth:.12}}
];
// Bounded regularized least squares in the real coefficient basis. This
// solves the coupled measured targets together instead of stacking edits
// that can undo previous targets. Restrict each row to its existing PCA
// region (the manual zone direction is the region-support authority).
export function expressionPresets(zones,count){
 const allowed=zones.map(z=>new Set(z.direction.map((v,i)=>Math.abs(v)>1e-9?i:-1).filter(i=>i>=0)));
 const support=Object.fromEntries(zones.map((z,i)=>[z.family,new Set(zones.flatMap((x,j)=>x.family===z.family?[...allowed[j]]:[]))]));
 const rows=zones.map(z=>z.gradient.map((g,i)=>support[z.family].has(i)?g/z.range:0));
 return EXPRESSION_STARTERS.map(p=>{
  const values=new Float32Array(count),target=zones.map(z=>p.targets[z.key]||0),res=target.map(v=>-v);
  // A small ridge prevents high coefficients along weakly observable modes.
  const ridge=.025;
  for(let iter=0;iter<120;iter++){let change=0;
   for(let i=0;i<count;i++){let a=ridge,b=ridge*values[i];for(let j=0;j<rows.length;j++){a+=rows[j][i]**2;b+=rows[j][i]*res[j]}
    const next=Math.max(-2.4,Math.min(2.4,values[i]-b/a)),d=next-values[i];if(!d)continue;values[i]=next;change=Math.max(change,Math.abs(d));for(let j=0;j<rows.length;j++)res[j]+=rows[j][i]*d;
   }
   if(change<1e-6)break;
  }
  // Expose measured outcomes for verification, without promising that a
  // generic starting expression exactly matches every character identity.
  return {...p,values,measured:Object.fromEntries(zones.map(z=>[z.key,zoneValue(z,values)]))};
 });
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const hasMotion=v=>v?.some(x=>Math.abs(x)>1e-7);
export function mountExpressionGallery(parent,presets,{getValues,apply,adjust,busy=()=>false,model,controller={}}){
 const basis=EXPRESSION_BASIS[model];
 if(!basis||basis.count!==presets[0].values.length)throw Error('Expression library model mismatch.');
 const section=el('section',null,'expression-gallery'),title=el('h3','Base expressions'),hint=el('p','Editable artistic starts. Refine using facial zones or expression sliders.'),grid=el('div',null,'preset');
 section.append(title,hint,grid);
 let records=[],storageError=false;
 const status=el('p');status.setAttribute('role','status');
 const message=s=>{status.textContent=s};
 try{records=readExpressions(basis)}catch(e){storageError=true;message('Saved expressions could not be read. Existing data has not been replaced.')}
 function choose(p){if(busy())return;controller.active={key:p.key,label:p.label,values:Array.from(p.values)};apply(p.values);sync()}
 for(const p of presets){const b=el('button',p.label);b.type='button';b.dataset.expressionPreset=p.key;b.setAttribute('aria-pressed','false');b.onclick=()=>choose(p);grid.append(b)}
 const row=el('div',null,'slider'),lab=el('label','Expression intensity'),out=el('output'),input=el('input');input.type='range';input.min='0';input.max='100';input.step='1';input.setAttribute('aria-label','Expression intensity');row.append(lab,out,input);section.append(row);
 const activeHint=el('p'),useCurrent=el('button','Use current as intensity source');useCurrent.type='button';useCurrent.onclick=()=>{const current=getValues();if(!busy()&&hasMotion(current)){controller.active={key:'current',label:'Current custom',values:Array.from(current)};controller.custom=controller.active;sync()}};
 section.append(activeHint,useCurrent);
 const group=el('details',null,'expression-library physique-group');group.open=!!controller.libraryOpen;group.ontoggle=()=>controller.libraryOpen=group.open;group.append(el('summary','My expressions'));
 const name=el('input');name.type='text';name.maxLength=48;name.placeholder='Name current expression';name.setAttribute('aria-label','Expression name');
 name.value=controller.name||'';name.oninput=()=>controller.name=name.value;
 const select=el('select');select.setAttribute('aria-label','Saved expressions');
 const buttons=el('div',null,'preset');const save=el('button','Save current'),load=el('button','Apply saved'),remove=el('button','Delete saved'),backup=el('button','Backup library'),open=el('button','Import library'),file=el('input');
 for(const b of [save,load,remove,backup,open])b.type='button';
 file.type='file';file.hidden=true;buttons.append(save,load,remove,backup,open);group.append(name,select,buttons,file,el('p','Saved expressions contain only GNM facial coefficients, on this device. Backup to Files to transfer. Body and Head libraries are separate. Imports never overwrite saved names.'),status);section.append(group);
 const saved=()=>select.value===''?null:records[+select.value];
 const savedSource=r=>({key:'saved:'+r.name,label:r.name,values:r.values});
 function rebuild(){select.replaceChildren(new Option('Choose saved expression',''));records.forEach((r,i)=>select.append(new Option(r.name,String(i))));const idx=records.findIndex(x=>x.name===controller.selectedName);select.value=idx<0?'':String(idx);sync()}
 select.onchange=()=>{controller.selectedName=saved()?.name||'';sync()};
 save.onclick=()=>{try{
  if(storageError)throw Error('Saved expressions storage is unavailable.');const p=expressionRecord(basis,name.value,getValues());
  const next=mergeExpressions(basis,readExpressions(basis),[p]);if(!next.added)throw Error('Name already saved. Choose a different name.');
  records=writeExpressions(basis,next.records);controller.selectedName=p.name;message('Saved '+p.name+'.');rebuild();
 }catch(e){message(e.message)}};
 load.onclick=()=>{const r=saved();if(r)choose(savedSource(r))};
 remove.onclick=()=>{const r=saved();if(!r||!confirm('Delete the saved expression “'+r.name+'”? The current expression stays unchanged.'))return;
  try{const latest=readExpressions(basis),existing=latest.find(x=>x.name===r.name);if(existing&&JSON.stringify(existing)!==JSON.stringify(r))throw Error('This saved name changed in another tab. Reopen the gallery and try again.');records=writeExpressions(basis,latest.filter(x=>x.name!==r.name));controller.selectedName='';if(controller.active?.key===savedSource(r).key)controller.active={key:'current',label:'Current custom',values:controller.active.values};message('Deleted saved expression.');rebuild()}catch(e){message(e.message)}
 };
 backup.onclick=()=>{try{download(expressionLibraryJSON(basis,readExpressions(basis)),'PoseLab-'+(model==='head'?'Head':'Body')+'-Expressions.poseexpressions','application/json');message('Expression library exported.')}catch(e){message(e.message)}};
 open.onclick=()=>file.click();file.onchange=async()=>{try{
   if(storageError)throw Error('Saved expressions storage is unavailable.');const f=file.files[0];if(!f)return;if(f.size>MAX_EXPRESSION_FILE)throw Error('Expression file is too large.');
   const incoming=parseExpressionLibrary(basis,await f.text()),next=mergeExpressions(basis,readExpressions(basis),incoming);records=writeExpressions(basis,next.records);message('Imported '+next.added+' expression(s); '+next.skipped+' existing name(s) retained.');rebuild();
  }catch(e){message(e.message)}finally{file.value=''}};
 function sync(){
  const current=getValues(),disabled=busy()||!current;
  let active=controller.active,strength=expressionStrengthOf(active?.values,current);
  if(strength===null){
   const candidates=[...presets,...records.map(savedSource),...(controller.custom?[controller.custom]:[])];
   // Prefer exact stored starts; a nonzero partial expression can also be
   // recovered after Undo/reopen. Do not infer a random preset at neutral.
   const matches=candidates.map(p=>({p,t:expressionStrengthOf(p.values,current)})).filter(x=>x.t!==null);
   const known=matches.find(x=>x.t===100)||matches.find(x=>x.t>0);
   active=known?.p||null;strength=known?.t??null;controller.active=active;
  }
  for(const [i,b] of [...grid.children].entries()){b.disabled=disabled;b.setAttribute('aria-pressed',String(active?.key===presets[i].key))}
  input.disabled=disabled||!hasMotion(active?.values);input.value=String(strength??100);out.textContent=input.disabled&&strength===null?'Custom':input.value+'%';
  activeHint.textContent=active?active.label+' · intensity adjusts from neutral.':'Custom expression · fine-tuned independently. Capture it as an intensity source to scale it.';
  useCurrent.disabled=disabled||!hasMotion(current);
  name.disabled=disabled||storageError;select.disabled=disabled||storageError;save.disabled=disabled||storageError;load.disabled=disabled||!saved();remove.disabled=disabled||storageError||!saved();backup.disabled=disabled||storageError||!records.length;open.disabled=disabled||storageError;
 }
 adjust(input,{apply:()=>{if(controller.active)return expressionAtStrength(controller.active.values,+input.value);return null},update:sync});
 parent.append(section);rebuild();return {section,sync,resetSource:()=>{controller.active=null;sync()}};
}
