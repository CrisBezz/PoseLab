import {evaluateHead} from './head-model.js?v=P12.1';
import {ownNOM} from '../Studio/own-export.js?v=P12.1';
// Exactly the same topology and fitted identity at both sculpt-layer ends.
// Preview expression amount never alters the full matched expression target.
export function expressionNOM(model,mesh,id,expression,identityStrength=1){
 const neutral=evaluateHead(model,id,null,identityStrength);
 const matched=evaluateHead(model,id,expression,identityStrength,1);
 if(!matched.some((x,i)=>x!==neutral[i]))throw Error('This reference has no measurable expression change. Choose another photo or uncheck EXPRESSION layer.');
 return ownNOM({...mesh,positions:neutral},matched,{layer:true,layerName:'EXPRESSION'});
}
// Original neutral → fitted identity → expression using exact evaluated endpoints.
export function blenderHeadNOM(model,mesh,id,expression,identityStrength=1,{preview=null}={}){
 const base=model.base.slice(),neutral=evaluateHead(model,id,null,identityStrength);
 const final=preview||evaluateHead(model,id,expression,identityStrength,1);
 return ownNOM({...mesh,positions:base},final,{sculptLayers:[{name:'HEAD FIT',from:base,to:neutral},{name:'EXPRESSION',from:neutral,to:final}]});
}
