// Non-destructive ordered operations on the authoritative authored guides.
// The same existing grooming owners are evaluated on temporary guide copies;
// no change to the guide format, geometry kernel or shared Body importer.
import {GROUPS,validateGuide,validateProject,smoothGuide} from './cards.js?v=H19.0';
import {trimGrowGuide} from './scalp-masks.js?v=H19.0';
import {shapeGroom} from './groom-shape.js?v=H7.0';
import {applyLocalGroom} from './local-groom.js?v=H19.0';
export const MAX_MODIFIERS=6;
export const MODIFIERS=Object.freeze({
 length:{label:'Length',min:15,max:185,step:1,value:115},
 lift:{label:'Root lift',min:0,max:100,step:1,value:40},
 gravity:{label:'Gravity',min:-100,max:100,step:1,value:45},
 smooth:{label:'Smooth',min:0,max:100,step:1,value:40},
 frizz:{label:'Frizz',min:0,max:100,step:1,value:35},
 clump:{label:'Clump',min:0,max:100,step:1,value:35}
});
export function validateModifierStacks(raw={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>GROUPS.length)throw Error('Invalid HairLab modifier stack.');
 const out={};
 for(const [group,entries] of Object.entries(raw)){
  if(!GROUPS.includes(group)||!Array.isArray(entries)||entries.length>MAX_MODIFIERS)throw Error('Invalid layer modifier stack.');
  for(const m of entries){
   const def=m&&Object.hasOwn(MODIFIERS,m.kind)?MODIFIERS[m.kind]:null;
   if(!def||typeof m.enabled!=='boolean'||!Number.isInteger(m.value)||m.value<def.min||m.value>def.max||!Number.isInteger(m.seed)||m.seed<1||m.seed>2147483647)throw Error('Invalid HairLab modifier settings.');
  }
  if(entries.length)out[group]=entries.map(({kind,value,enabled,seed})=>({kind,value,enabled,seed}));
 }
 return out;
}
function neutral(m){return !m.enabled||(m.kind==='length'?m.value===100:m.value===0)}
function familyOp(group,m){
 const v=m.value/100;
 if(m.kind==='length')return group.map(g=>trimGrowGuide(g,v));
 if(m.kind==='smooth')return group.map(g=>smoothGuide(g,v));
 if(m.kind==='lift'||m.kind==='gravity')return shapeGroom(group,m.kind==='lift'?{rootLift:v}:{gravity:v});
 return applyLocalGroom(group,{kind:m.kind,strength:v,seed:m.seed,frequency:4,frizzAmplitude:.006}).guides
}
function safeLayer(before,m){
 // A valid source may contain unusually close points; retain the particular
 // guide if a modifier can't form a finite valid ribbon. Never lose a root.
 try{
  const out=familyOp(before,m);
  return out.map((g,i)=>{const b=before[i];try{
   if(g===b)return b;
   const result=validateGuide(g);result.points[0]=b.points[0].slice();return validateGuide(result);
  }catch{return b}});
 }catch{
  // Isolate independent modifiers so one pathological guide won't suppress
  // its neighbours. Clump uses a real neighbouring guide set.
  if(m.kind==='clump'||m.kind==='frizz')return before;
  return before.map(g=>{try{const r=familyOp([g],m)[0];r.points[0]=g.points[0].slice();return validateGuide(r)}catch{return g}})
 }
}
export function evaluateModifierStacks(guides,raw={}){
 const stacks=validateModifierStacks(raw);
 if(!Object.values(stacks).some(a=>a.some(m=>!neutral(m))))return guides;
 const out=new Map();
 for(const group of GROUPS){
  const stack=stacks[group]||[];if(!stack.some(m=>!neutral(m)))continue;
  let layer=guides.filter(g=>g.group===group);
  if(!layer.length)continue;
  for(const m of stack)if(!neutral(m))layer=safeLayer(layer,m);
  for(const g of layer)out.set(g.id,g);
 }
 return guides.map(g=>out.get(g.id)??g);
}

// The primary portable guides are the evaluated groom, so legacy Body and
// HairLab readers see the actual exported shape. Only HairLab restores the
// authored source + stack. Require exact derivation; never accept mismatched
// source or geometry and silently change a saved style.
export function readModifierProject(raw,project=validateProject(raw)){
 const stacks=validateModifierStacks(Object.hasOwn(raw,'modifierStacks')?raw.modifierStacks:{});
 if(!Object.keys(stacks).length){
  if(Object.hasOwn(raw,'modifierSourceGuides'))throw Error('Unexpected modifier source guides.');
  return {stacks,source:project.guides}
 }
 const authored=validateProject({...raw,version:project.version,guides:raw.modifierSourceGuides}).guides;
 if(authored.length!==project.guides.length||authored.some((g,i)=>g.id!==project.guides[i].id||g.group!==project.guides[i].group))throw Error('Modifier source and evaluated guide identities do not match.');
 const evaluated=evaluateModifierStacks(authored,stacks);
 if(JSON.stringify(evaluated)!==JSON.stringify(project.guides))throw Error('Saved modifier result does not match its source and stack.');
 return {stacks,source:authored}
}
