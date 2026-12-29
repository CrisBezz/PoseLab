import assert from 'node:assert/strict';
import {makeGuide} from '../HairLab/cards.js';
import {defaultAppearance} from '../HairLab/appearance.js';
import {validateFibreMaterials,fibreMaterialFor} from '../HairLab/fibre-materials.js';
import {DEFAULT_RENDER_SETTINGS,makeFibreRender,updateFibreRender} from '../HairLab/fibre-render.js';
import {bakeFibres} from '../HairLab/fibre-bake.js';
import {buildFibreNOM,buildFibreGLB} from '../HairLab/fibre-export.js';
const appearance=defaultAppearance(),r=DEFAULT_RENDER_SETTINGS,lights={angle:0,elevation:40,key:70,fill:50,rim:30};
const override=validateFibreMaterials({Crown:{base:'#F80003',highlight:'#F80003',roughness:.2},Back:{base:'#0000FF',highlight:'#0000FF',highlightStrength:0,roughness:.9}});
assert.equal(override.Crown.base,'#f80003');assert.equal(fibreMaterialFor(appearance,r,override,'Fringe').gloss,r.gloss);assert.equal(fibreMaterialFor(appearance,r,override,'Crown').gloss,.8);assert.equal(fibreMaterialFor({...appearance,highlightStrength:.25},r,override,'Crown').highlightStrength,.25);
assert.throws(()=>validateFibreMaterials({Unknown:{base:'#ff0000'}}));assert.throws(()=>validateFibreMaterials({Crown:{roughness:3}}));assert.throws(()=>validateFibreMaterials({Back:{bad:3}}));assert.deepEqual(validateFibreMaterials({Crown:{}}),{});
const a=makeGuide(1,'Crown',[[.02,1.7,.02],[.03,1.75,.06],[.02,1.70,.12]],[0,1,0]),b=makeGuide(2,'Back',[[.07,1.7,.02],[.08,1.74,.06],[.08,1.70,.12]],[1,0,0]),c=makeGuide(3,'Sides',[[.1,1.7,.02],[.11,1.74,.06],[.11,1.70,.12]],[1,0,0]),source=[a,b,c],opts={density:2,samples:20};
const mesh=makeFibreRender(source,opts,appearance,lights,{...r,quality:'draft'},800,null,override),geo=mesh.geometry;
assert.deepEqual([...new Set(geo.attributes.fibreLayer.array)].sort(),[1,2,3]);assert(mesh.material.uniforms.layeredMaterials.value);assert.equal(mesh.material.uniforms.layerFinish.value[2].y,.8);
updateFibreRender(mesh,appearance,lights,r,800,true,{});assert(!mesh.material.uniforms.layeredMaterials.value);assert.equal(mesh.geometry,geo);
const config={appearance,quality:'draft',compact:true,segments:20,rootBlend:0},base=bakeFibres(source,opts,config),layer=bakeFibres(source,opts,{...config,layerMaterials:override});
assert.deepEqual(layer.positions,base.positions);assert.deepEqual(layer.faceIndices,base.faceIndices);assert.deepEqual(layer.faceGroups,base.faceGroups);
assert.deepEqual(layer.groupRoughness,[appearance.roughness,.2,.9]);for(let g=0;g<layer.groups.length;g++){const x=layer.groupStarts[g]*4,y=layer.groupStarts[g+1]*4;
 if(layer.groups[g]==='Sides')assert.deepEqual(layer.colors.subarray(x,y),base.colors.subarray(x,y));
 else if(layer.groups[g]==='Crown')assert(layer.colors[x]>100&&layer.colors[x+2]===0);
 else assert(layer.colors[x+2]>=100&&layer.colors[x]===0);
}
function jsonNom(data){const d=new DataView(data.buffer);return {json:JSON.parse(new TextDecoder().decode(data.subarray(72,72+Number(d.getBigUint64(32,true))))),bin:Number(d.getBigUint64(40,true))}}
const nom=buildFibreNOM(layer),n=jsonNom(nom),native=n.json.meshes[0];assert.equal(native.roughness.type,'u8');assert.equal(native.roughness.count,layer.plan.vertices);
for(let i=0;i<layer.groups.length;i++)assert(nom.subarray(n.bin+native.roughness.offset+layer.groupStarts[i],n.bin+native.roughness.offset+layer.groupStarts[i+1]).every(x=>x===Math.round(layer.groupRoughness[i]*255)));
assert.equal(jsonNom(buildFibreNOM(base)).json.meshes[0].roughness,undefined);
const glb=buildFibreGLB(layer).bytes,j=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+new DataView(glb.buffer).getUint32(12,true))));assert.deepEqual(j.materials.map(x=>x.pbrMetallicRoughness.roughnessFactor),layer.groupRoughness);assert(j.meshes[0].primitives.every(p=>p.attributes.COLOR_0!==undefined));
console.log('PASS sparse material inheritance, local shader palette, unchanged tube geometry/other layer colours, NOM roughness paint and GLB material separation');
