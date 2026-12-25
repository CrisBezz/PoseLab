import {POSE_REGIONS} from './pose-compose.js?v=P10.0';
import {makePose,poseJSON,parsePose,readPoseLibrary,savePoseLibrary,MAX_POSES,HAND_PRESETS} from './pose-library.js?v=P10.0';
import {download} from './export.js?v=P6.0';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
let libraryOpen=false,handsOpen=false,savedSelection='',handSide='both',region='all',toolsOpen=false;
function group(panel,title,open,set){const d=el('details',null,'physique-group');d.open=open;d.append(el('summary',title));d.ontoggle=()=>set(d.open);panel.append(d);return d}
export function buildPoseLibrary(panel,api){
 const d=group(panel,'My poses',libraryOpen,v=>libraryOpen=v);
 d.append(el('p','Save joint rotations and root position separately from physique and facial expressions. Blend them onto any GNM or bound character.'));
 const name=el('input');name.type='text';name.maxLength=48;name.placeholder='Name current pose';name.setAttribute('aria-label','Pose name');
 const list=el('select');list.setAttribute('aria-label','Saved poses');
 const scope=el('select');scope.setAttribute('aria-label','Pose region');for(const [v,label] of Object.entries(POSE_REGIONS))scope.append(new Option(label,v));scope.value=region;scope.onchange=()=>{region=scope.value};
 const g=el('div',null,'preset'),save=el('button','Save pose'),apply=el('button','Apply saved pose'),preview=el('button','Blend saved pose'),exportButton=el('button','Export pose'),importButton=el('button','Import pose'),remove=el('button','Delete pose'),file=el('input');
 save.type=apply.type=preview.type=exportButton.type=importButton.type=remove.type='button';
 file.type='file';file.hidden=true; // iPad file type filtering for custom extension is unreliable.
 let rows=readPoseLibrary(),selected=()=>rows.find(p=>p.name===list.value);
 const sync=()=>{list.replaceChildren(new Option('Choose saved pose',''));rows.forEach(p=>list.append(new Option(p.name,p.name)));list.value=rows.some(p=>p.name===savedSelection)?savedSelection:'';const off=!selected();apply.disabled=preview.disabled=remove.disabled=exportButton.disabled=off};
 list.onchange=()=>{savedSelection=list.value;sync()};
 const add=p=>{if(rows.some(r=>r.name.toLowerCase()===p.name.toLowerCase()))throw Error('Name already saved. Rename the pose first.');if(rows.length>=MAX_POSES)throw Error('Pose library is full.');rows=savePoseLibrary([...rows,p]);savedSelection=p.name;sync()};
 save.onclick=()=>{try{add(makePose(name.value,api.state));api.say('Pose saved on this device.')}catch(e){api.say(e.message)}};
 apply.onclick=()=>{const p=selected();if(p)api.apply(p,region)};
 preview.onclick=()=>{const p=selected();if(p)api.preview(p,region)};
 exportButton.onclick=()=>{const p=selected();if(p)download(poseJSON(p),'PoseLab-'+p.name.replace(/[^a-zA-Z0-9 _-]/g,'_')+'.posepreset','application/json')};
 importButton.onclick=()=>file.click();file.onchange=async()=>{try{if(file.files[0]){if(file.files[0].size>65536)throw Error('Pose file is too large.');const p=parsePose(await file.files[0].text());add(p);api.say('Imported pose: '+p.name)}}catch(e){api.say(e.message)}finally{file.value=''}};
 remove.onclick=()=>{const p=selected();if(p&&confirm('Delete saved pose "'+p.name+'"?')){try{rows=savePoseLibrary(rows.filter(r=>r!==p));savedSelection='';sync();api.say('Saved pose removed.')}catch(e){api.say(e.message)}}};
 g.append(save,apply,preview,exportButton,importButton,remove);d.append(name,list,el('p','Apply or blend just a region, or the full pose. Save always stores the complete pose.'),scope,g,file);sync();
 const tools=group(panel,'Pose editing',toolsOpen,v=>toolsOpen=v);
 tools.append(el('p','Flip the current pose in place, or mirror one side onto the other. The root position and physique stay fixed.'));
 const edits=el('div',null,'preset');
 for(const [action,label] of [['flip','Flip pose'],['leftToRight','Copy left → right'],['rightToLeft','Copy right → left']]){const b=el('button',label);b.onclick=()=>api.reflect(action);edits.append(b)}
 const reset=el('select');reset.setAttribute('aria-label','Reset region');for(const [v,label] of Object.entries(POSE_REGIONS))if(v!=='all')reset.append(new Option(label,v));
 const rb=el('button','Reset region');rb.onclick=()=>api.resetRegion(reset.value);tools.append(edits,reset,rb);
 const h=group(panel,'Hand poses',handsOpen,v=>handsOpen=v),s=el('select');s.setAttribute('aria-label','Hand pose side');for(const [v,label] of [['both','Both hands'],['left','Left only'],['right','Right only']])s.append(new Option(label,v));s.value=handSide;s.onchange=()=>{handSide=s.value};h.append(el('p','Set individual finger articulation without changing wrist, arm or physique.'),s);const grid=el('div',null,'preset');for(const [key,p] of Object.entries(HAND_PRESETS)){const b=el('button',p.label);b.onclick=()=>api.hand(handSide,key);grid.append(b)}h.append(grid);
}
export function buildPoseBlendPanel(panel,session,api){
 panel.append(el('h3','Blend pose'),el('p',session.target.name+' · '+POSE_REGIONS[session.region]),el('p','0% = previous pose. 100% = selected saved pose region. Other regions, physique and expression stay unchanged.'));
 const row=el('div',null,'slider'),label=el('label','Pose strength'),out=el('output'),input=el('input');input.type='range';input.min=0;input.max=100;input.step=1;input.value=Math.round(session.strength*100);input.setAttribute('aria-label','Pose strength');out.textContent=input.value+'%';
 input.oninput=()=>{out.textContent=input.value+'%';api.strength(+input.value/100)};
 row.append(label,out,input);panel.append(row);
 const g=el('div',null,'preset'),a=el('button','Apply blend','accent'),c=el('button','Cancel blend');a.onclick=()=>api.finish(true);c.onclick=()=>api.finish(false);g.append(a,c);panel.append(g);
 panel.append(el('p','Orbit and inspect the preview before applying. Apply records one Undo. Cancel restores the exact starting pose.'));
}
