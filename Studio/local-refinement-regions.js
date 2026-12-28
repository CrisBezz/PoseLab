// Select only existing guarded P51 body fields for the optional second pass.
// These groups are artist controls, not a semantic partition of the mesh:
// nearby feathered fields can overlap. All fields remain available by default.
export const LOCAL_REGIONS=Object.freeze([
 {id:'chest',label:'Chest',fields:[0,1,2]},
 {id:'waist',label:'Waist',fields:[3,4]},
 {id:'hips',label:'Hips',fields:[5,6]},
 {id:'arms',label:'Arms',fields:[7,8]},
 {id:'legs',label:'Legs',fields:[9,10]}
].map(g=>Object.freeze({...g,fields:Object.freeze(g.fields)})));
export function validateLocalRegions(value){
 if(value==null)return null;
 if(!Array.isArray(value)||value.length<1||value.length>LOCAL_REGIONS.length||new Set(value).size!==value.length||!value.every(id=>LOCAL_REGIONS.some(g=>g.id===id)))throw Error('Invalid local refinement regions. Select one or more body regions.');
 const ordered=LOCAL_REGIONS.filter(g=>value.includes(g.id)).map(g=>g.id);
 return ordered.length===LOCAL_REGIONS.length?null:ordered;
}
export function localRegionFields(value){
 const selected=validateLocalRegions(value);
 return LOCAL_REGIONS.filter(g=>!selected||selected.includes(g.id)).flatMap(g=>g.fields);
}
export function localRegionNames(value){
 const selected=validateLocalRegions(value);
 return selected?LOCAL_REGIONS.filter(g=>selected.includes(g.id)).map(g=>g.label).join(', '):'All body regions';
}
