import {STARTER_POSES} from './starter-poses.js?v=P43.0';
import {openPoseGallery} from './pose-gallery.js?v=P11.1';
import {POSE_REGIONS} from './pose-compose.js?v=P10.0';
import {makePose,poseJSON,parsePose,readPoseLibrary,savePoseLibrary,MAX_POSES,HAND_PRESETS,poseArchive,parsePoseArchive,mergePoseArchive,MAX_POSE_ARCHIVE} from './pose-library.js?v=P11.0';
import {download} from './export.js?v=P6.0';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
let libraryOpen=false,handsOpen=false,savedSelection='',starterSelection='',handSide='both',region='all',toolsOpen=false;
function group(panel,title,open,set){const d=el('details',null,'physique-group');d.open=open;d.append(el('summary',title));d.ontoggle=()=>set(d.open);panel.append(d);return d}
export function buildPoseLibrary(panel,api){
 const d=group(panel,'My poses',libraryOpen,v=>libraryOpen=v);
 d.append(el('p','Save joint rotations and root position separately from physique and facial expressions. Blend them onto any GNM or bound character.'));
 const name=el('input');name.type='text';name.maxLength=48;name.placeholder='Pose name (save / rename)';name.setAttribute('aria-label','Pose name');
 const list=el('select');list.setAttribute('aria-label','Saved poses');
 const scope=el('select');scope.setAttribute('aria-label','Pose region');for(const [v,label] of Object.entries(POSE_REGIONS))scope.append(new Option(label,v));scope.value=region;scope.onchange=()=>{region=scope.value};
 const g=el('div',null,'preset'),save=el('button','Save pose'),apply=el('button','Apply saved pose'),preview=el('button','Blend saved pose'),exportButton=el('button','Export pose'),importButton=el('button','Import pose'),remove=el('button','Delete pose'),file=el('input');
 save.type=apply.type=preview.type=exportButton.type=importButton.type=remove.type='button';
 file.type='file';file.hidden=true;file.setAttribute('aria-label','Import individual pose file'); // iPad file type filtering for custom extension is unreliable.
 let rows=readPoseLibrary(),selected=()=>starterSelection?STARTER_POSES.find(p=>p.name===starterSelection):rows.find(p=>p.name===list.value);
 const sync=()=>{list.replaceChildren(new Option('Choose saved pose',''));rows.forEach(p=>list.append(new Option(p.name,p.name)));list.value=rows.some(p=>p.name===savedSelection)?savedSelection:'';const off=!selected();gallery.disabled=!rows.length;backup.disabled=!rows.length;rename.disabled=remove.disabled=off||!!starterSelection;apply.disabled=preview.disabled=exportButton.disabled=off;copyStarter.disabled=copyStarter.hidden=starterStatus.hidden=!starterSelection;starterStatus.textContent=starterSelection?'Starter: '+starterSelection+' · Apply / Blend or save a copy.':''};
 list.onchange=()=>{starterSelection='';savedSelection=list.value;if(savedSelection)name.value=savedSelection;sync()};
 const starters=el('button','Browse starter poses'),copyStarter=el('button','Copy starter to My poses'),starterStatus=el('p'),gallery=el('button','Browse poses visually'),backup=el('button','Backup all poses'),restore=el('button','Import pose library'),rename=el('button','Rename selected'),archiveFile=el('input');
 starters.className=gallery.className=copyStarter.className='wide';starterStatus.setAttribute('role','status');archiveFile.type='file';archiveFile.hidden=true;archiveFile.setAttribute('aria-label','Import pose library file');
 starters.onclick=()=>{api.release();openPoseGallery({rows:STARTER_POSES,selected:starterSelection,thumbnail:api.thumbnail,title:'Starter pose gallery',choose:p=>{starterSelection=p.name;savedSelection='';name.value=p.name;d.open=true;libraryOpen=true;sync();api.say('Selected '+p.name+' · Apply or Blend to use it.')}})};
 copyStarter.onclick=()=>{try{const p=selected();if(!starterSelection||!p)return;add(makePose(name.value,p));api.say('Starter copied to My poses.')}catch(e){api.say(e.message)}};
 gallery.onclick=()=>{api.release();openPoseGallery({rows,selected:savedSelection,thumbnail:api.thumbnail,choose:p=>{starterSelection='';savedSelection=p.name;sync();name.value=p.name;api.say('Selected '+p.name+' · Apply or Blend to use it.')}})};
 backup.onclick=()=>{try{download(poseArchive(rows),'PoseLab-library.posepack','application/json');api.say('Pose library exported.')}catch(e){api.say(e.message)}};
 restore.onclick=()=>archiveFile.click();archiveFile.onchange=async()=>{try{const f=archiveFile.files[0];if(!f)return;if(f.size>MAX_POSE_ARCHIVE)throw Error('Pose library file is too large.');const merged=mergePoseArchive(readPoseLibrary(),parsePoseArchive(await f.text()));rows=savePoseLibrary(merged.rows);sync();api.say(merged.added+' new poses imported. Existing poses preserved.')}catch(e){api.say(e.message)}finally{archiveFile.value=''}};
 rename.onclick=()=>{try{const p=selected();if(!p||starterSelection)return;const renamed=makePose(name.value,p);rows=savePoseLibrary(rows.map(r=>r===p?renamed:r));savedSelection=renamed.name;sync();api.say('Pose renamed.')}catch(e){api.say(e.message)}};
 const add=p=>{if(rows.some(r=>r.name.toLowerCase()===p.name.toLowerCase()))throw Error('Name already saved. Rename the pose first.');if(rows.length>=MAX_POSES)throw Error('Pose library is full.');rows=savePoseLibrary([...rows,p]);starterSelection='';savedSelection=p.name;sync()};
 save.onclick=()=>{try{add(makePose(name.value,api.state));api.say('Pose saved on this device.')}catch(e){api.say(e.message)}};
 apply.onclick=()=>{const p=selected();if(p)api.apply(p,region)};
 preview.onclick=()=>{const p=selected();if(p)api.preview(p,region)};
 exportButton.onclick=()=>{const p=selected();if(p)download(poseJSON(p),'PoseLab-'+p.name.replace(/[^a-zA-Z0-9 _-]/g,'_')+'.posepreset','application/json')};
 importButton.onclick=()=>file.click();file.onchange=async()=>{try{if(file.files[0]){if(file.files[0].size>65536)throw Error('Pose file is too large.');const p=parsePose(await file.files[0].text());add(p);api.say('Imported pose: '+p.name)}}catch(e){api.say(e.message)}finally{file.value=''}};
 remove.onclick=()=>{const p=selected();if(p&&!starterSelection&&confirm('Delete saved pose "'+p.name+'"?')){try{rows=savePoseLibrary(rows.filter(r=>r!==p));savedSelection='';sync();api.say('Saved pose removed.')}catch(e){api.say(e.message)}}};
 g.append(save,apply,preview,exportButton,importButton,remove,rename,backup,restore);d.append(gallery,starterStatus,name,list,copyStarter,el('p','Apply or blend just a region, or the full pose. Save always stores the complete pose.'),scope,g,file,archiveFile);panel.insertBefore(starters,d);sync();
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
