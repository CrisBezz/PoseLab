// H18: original analytic HDR studio emitters. The same spherical Gaussian
// radiance field supplies an actual prefiltered environment map for Three PBR
// surfaces and broad directional lobes for the custom fibre approximation.
import * as T from '../Studio/vendor/three.module.js';

const unit=xyz=>Object.freeze(new T.Vector3(...xyz).normalize().toArray());
const lobe=(xyz,rgb,k)=>Object.freeze({direction:unit(xyz),rgb:Object.freeze(rgb),k});
const profile=(sky,floor,lights)=>Object.freeze({sky:Object.freeze(sky),floor:Object.freeze(floor),lights:Object.freeze(lights)});
export const STUDIO_ENVIRONMENTS=Object.freeze({
 softbox:profile([.15,.17,.20],[.06,.065,.075],[
  lobe([-.85,.8,.8],[3.8,3.65,3.4],10),
  lobe([.9,.5,.25],[1.4,1.65,1.9],6),
  lobe([.15,.75,-.8],[2.8,2.95,3.2],14)
 ]),
 warm:profile([.19,.12,.065],[.075,.045,.027],[
  lobe([-.65,.78,.55],[4.8,3.15,1.85],9),
  lobe([.9,.3,.12],[1.45,.72,.33],6),
  lobe([0,.42,-1],[3.8,2.1,.85],12)
 ]),
 cool:profile([.085,.135,.21],[.035,.05,.08],[
  lobe([.7,.82,.65],[2.45,3.4,4.5],10),
  lobe([-.92,.45,.3],[.85,1.3,2.05],6),
  lobe([-.15,.4,-1],[1.85,2.65,4.2],14)
 ])
});
export function environmentProfile(name){
 if(name==='off')return null;
 if(!Object.hasOwn(STUDIO_ENVIRONMENTS,name))throw Error('Invalid studio environment.');
 return STUDIO_ENVIRONMENTS[name];
}
export function environmentRadiance(profile,direction,out=[0,0,0]){
 const h=Math.max(0,Math.min(1,direction[1]*.5+.5));
 for(let c=0;c<3;c++)out[c]=profile.floor[c]*(1-h)+profile.sky[c]*h;
 for(const light of profile.lights){
  const cosine=direction[0]*light.direction[0]+direction[1]*light.direction[1]+direction[2]*light.direction[2];
  const amount=Math.exp(light.k*(Math.min(1,cosine)-1));
  for(let c=0;c<3;c++)out[c]+=light.rgb[c]*amount;
 }
 return out;
}
// Softboxes are deliberately broad enough for a compact 256×128 HDR map.
// 256 KiB CPU input; no RGBA8 quantisation, tone mapping or transfer encoding.
export function makeStudioHDR(name){
 const p=environmentProfile(name);if(!p)throw Error('Choose an active studio environment.');
 const w=256,h=128,data=new Uint16Array(w*h*4),rgb=[0,0,0],d=[0,0,0];
 for(let y=0;y<h;y++){
  const phi=((y+.5)/h-.5)*Math.PI,cos=Math.cos(phi);d[1]=Math.sin(phi);
  for(let x=0;x<w;x++){
   const theta=((x+.5)/w-.5)*2*Math.PI;
   d[0]=cos*Math.cos(theta);d[2]=cos*Math.sin(theta);
   environmentRadiance(p,d,rgb);const i=(y*w+x)*4;
   for(let c=0;c<3;c++)data[i+c]=T.DataUtils.toHalfFloat(rgb[c]);
   data[i+3]=T.DataUtils.toHalfFloat(1);
  }
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
 tex.name='HairLab original HDR '+name;tex.mapping=T.EquirectangularReflectionMapping;
 tex.colorSpace=T.LinearSRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;
 tex.needsUpdate=true;return tex;
}
export function createStudioEnvironmentMap(renderer,name){
 const tex=makeStudioHDR(name),pmrem=new T.PMREMGenerator(renderer);
 try{
  const target=pmrem.fromEquirectangular(tex);
  target.texture.name='HairLab PMREM '+name;
  return target;
 }finally{tex.dispose();pmrem.dispose()}
}
