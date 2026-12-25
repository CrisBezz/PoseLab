import {transferWeights} from './own-rig.js?v=P5.0';
self.onmessage=e=>{
 try{const result=transferWeights(e.data,progress=>self.postMessage({progress}));self.postMessage({result},[result.joints.buffer,result.weights.buffer,result.distances.buffer]);}
 catch(error){self.postMessage({error:error.message||String(error)})}
};
