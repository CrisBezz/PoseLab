// Portable, strictly model-specific GNM coefficients. No pose, identity,
// reference images, fitted head geometry or uploaded data are stored here.
export const EXPRESSION_BASIS={
 body:{id:'GNM Body v4 / PoseLab P4 expression 43 / 34e16a846e3aa5ed3-2cce0e0f317946a7',count:43},
 head:{id:'GNM Head v4 / PoseLab P12 expression 56 / 89bfb586614cf9ba',count:56}
};
export const MAX_EXPRESSIONS=64,MAX_EXPRESSION_FILE=262144;
const key=basis=>'poselab.expressions.v1.'+basis.id;
const named=n=>n.toLocaleLowerCase('en');
export function expressionRecord(basis,name,values){
 if(typeof name!=='string'||!(name=name.trim())||name.length>48||/\p{Cc}/u.test(name))throw Error('Choose a name of 1–48 characters.');
 if(!(Array.isArray(values)||ArrayBuffer.isView(values))||values.length!==basis.count||!Array.from(values).every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=3.000001))throw Error('Invalid expression coefficients for this model.');
 return {name,values:Array.from(values)};
}
export function cleanExpressions(basis,records){
 if(!Array.isArray(records)||records.length>MAX_EXPRESSIONS)throw Error('Expression library limit: '+MAX_EXPRESSIONS+'.');
 const names=new Set();return records.map(r=>{const p=expressionRecord(basis,r?.name,r?.values),n=named(p.name);if(names.has(n))throw Error('Duplicate expression name: '+p.name);names.add(n);return p});
}
export function expressionLibraryJSON(basis,records){
 return JSON.stringify({format:'PoseLab expression library',version:1,basis:basis.id,records:cleanExpressions(basis,records)});
}
export function parseExpressionLibrary(basis,text){
 if(typeof text!=='string'||text.length>MAX_EXPRESSION_FILE)throw Error('Expression file is too large.');
 const p=JSON.parse(text);
 if(p?.format!=='PoseLab expression library'||p.version!==1||p.basis!==basis.id)throw Error('Incompatible expression library. Body and Head use different GNM expression models.');
 return cleanExpressions(basis,p.records);
}
export function readExpressions(basis,storage=globalThis.localStorage){
 const data=storage.getItem(key(basis));return data===null?[]:parseExpressionLibrary(basis,data);
}
export function writeExpressions(basis,records,storage=globalThis.localStorage){
 const text=expressionLibraryJSON(basis,records);storage.setItem(key(basis),text);return cleanExpressions(basis,records);
}
export function mergeExpressions(basis,current,incoming){
 const old=cleanExpressions(basis,current),fresh=cleanExpressions(basis,incoming),names=new Set(old.map(x=>named(x.name))),add=fresh.filter(x=>!names.has(named(x.name)));
 const records=cleanExpressions(basis,[...old,...add]);return {records,added:add.length,skipped:fresh.length-add.length};
}
export function expressionAtStrength(values,percent){if(!Number.isFinite(percent))throw Error('Invalid expression intensity.');return Float32Array.from(values,v=>v*Math.max(0,Math.min(100,percent))/100)}
// Recover the exact slider strength from an existing expression vector. This
// keeps the slider in sync after undo, redo, project reopen and manual edits.
export function expressionStrengthOf(source,current){
 if(!source||!current||source.length!==current.length)return null;
 let dot=0,norm=0;for(let i=0;i<source.length;i++){dot+=source[i]*current[i];norm+=source[i]*source[i]}
 const strength=norm>1e-12?100*dot/norm:100;
 if(strength<-.0001||strength>100.0001)return null;
 const percent=Math.round(Math.max(0,Math.min(100,strength)));
 return source.every((v,i)=>Math.abs(current[i]-v*percent/100)<1e-5)?percent:null;
}
