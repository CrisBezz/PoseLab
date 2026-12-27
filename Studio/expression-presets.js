// Artistic starting expressions derived from the genuine GNM expression
// response basis. Signed targets describe physical landmark motion, in units
// of each existing manual zone's measured range, not authored vertex offsets.
import {zoneValue} from './face-zones.js';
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
 {key:'wink-right',label:'Wink R',targets:{'right-lid':.94,...both('smile',.26)}}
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
export function mountExpressionGallery(parent,presets,{getValues,apply,busy=()=>false}){
 const section=document.createElement('section'),title=document.createElement('h3'),hint=document.createElement('p'),grid=document.createElement('div');
 section.className='expression-gallery';title.textContent='Base expressions';hint.textContent='Editable artistic starts. Refine using facial zones or expression sliders.';grid.className='preset';section.append(title,hint,grid);
 for(const p of presets){const b=document.createElement('button');b.type='button';b.textContent=p.label;b.dataset.expressionPreset=p.key;b.setAttribute('aria-pressed','false');b.onclick=()=>{if(!busy())apply(p.values)};grid.append(b)}
 function sync(){const current=getValues();for(const [i,b] of [...grid.children].entries()){b.disabled=busy();b.setAttribute('aria-pressed',String(current?.length===presets[i].values.length&&presets[i].values.every((v,j)=>Math.abs(v-current[j])<1e-5)))}}
 parent.append(section);sync();return {section,sync};
}
