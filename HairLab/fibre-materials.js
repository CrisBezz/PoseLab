// Sparse per-layer fibre palettes. Existing shared editable-card atlas is intentionally unchanged.
import {GROUPS} from './cards.js?v=H19.0';
export function validateFibreMaterials(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid fibre material layers.');
 const out={};
 for(const [name,fields] of Object.entries(input)){
  if(!GROUPS.includes(name)||!fields||typeof fields!=='object'||Array.isArray(fields))throw Error('Invalid fibre material layer.');
  const result={};
  for(const [key,value] of Object.entries(fields)){
   if(key==='base'||key==='highlight'){if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('Invalid fibre material colour.');result[key]=value.toLowerCase()}
   else if(['highlightStrength','roughness'].includes(key)){if(typeof value!=='number'||!Number.isFinite(value)||value<(key==='roughness'?.15:0)||value>1)throw Error('Invalid fibre material '+key+'.');result[key]=value}
   else throw Error('Invalid fibre material field.');
  }
  if(Object.keys(result).length)out[name]=result;
 }
 return out;
}
export function fibreMaterialFor(appearance,renderSettings,overrides,name){
 const local=overrides[name]??{};
 return {base:local.base??appearance.base,highlight:local.highlight??appearance.highlight,highlightStrength:local.highlightStrength??appearance.highlightStrength,roughness:local.roughness??appearance.roughness,gloss:local.roughness===undefined?renderSettings.gloss:1-local.roughness};
}
