// Native layer endpoints from the actual GNM solver. No geometry/UV remapping.
import {ownNOM} from './own-export.js?v=P13.0';
import {canonicalMesh} from './posed-glb.js?v=P10.2';
export function canonicalPhysiqueNOM(solver,state,topology,poseLayer){
 const final=solver.vOut.slice(),identity=new Float32Array(state.identity.length),rotations=poseLayer?new Float32Array(state.rotations.length):state.rotations,translation=poseLayer?new Float32Array(3):state.translation;
 let original,shaped;
 try{
  original=solver.evaluate(identity,state.expression,rotations,translation).slice();
  shaped=solver.evaluate(state.identity,state.expression,rotations,translation).slice();
 }finally{solver.evaluate(state.identity,state.expression,state.rotations,state.translation)}
 if(!shaped.some((x,i)=>x!==original[i]))throw Error('Change the physique first; the PHYSIQUE layer would have no effect.');
 const layers=[{name:'PHYSIQUE',from:original,to:shaped}];
 if(poseLayer)layers.push({name:'BODY POSE',from:shaped,to:final});
 return ownNOM({...canonicalMesh(topology),positions:original},final,{sculptLayers:layers});
}
