// H8: actual dense tapered camera-facing strand ribbons, GPU expansion with
// a second light-facing depth pass. The authoritative H7 groom never changes.
// One indexed strip per strand, packed tangents/parameters, no per-hair meshes.
import * as T from '../Studio/vendor/three.module.js';
import {environmentProfile} from './studio-environment.js?v=H18.0';
import {TriangleNearest} from '../Studio/own-rig.js?v=P51.0';
import {GROUPS} from './cards.js?v=H19.0';
import {validateFibreMaterials,fibreMaterialFor} from './fibre-materials.js?v=H31.0';
import {fibreLODOrder} from './fibre-lod.js?v=H40.0';
import {generateRenderStrands,MAX_RENDER_STRANDS} from './strands.js?v=H29.0';
export const DEFAULT_RENDER_SETTINGS=Object.freeze({quality:'studio',diameter:.42,shadow:true,gloss:.65,ambient:.55,coverage:.7,cardCore:true,rootBlend:.72,scatter:.55,contact:.72,adaptive:true,finish:0});
export function validateRenderSettings(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid render settings.');
 const v={...DEFAULT_RENDER_SETTINGS,...input};
 if(!['draft','studio','fine'].includes(v.quality)||typeof v.shadow!=='boolean'||typeof v.cardCore!=='boolean'||typeof v.adaptive!=='boolean')throw Error('Invalid render quality/shadows.');
 for(const [k,min,max] of [['diameter',.06,.8],['gloss',0,1],['ambient',.1,1],['coverage',0,1],['rootBlend',0,1],['scatter',0,1],['contact',0,1],['finish',0,1]])if(typeof v[k]!=='number'||!Number.isFinite(v[k])||v[k]<min||v[k]>max)throw Error('Invalid render '+k+'.');
 return {quality:v.quality,diameter:v.diameter,shadow:v.shadow,gloss:v.gloss,ambient:v.ambient,coverage:v.coverage,cardCore:v.cardCore,rootBlend:v.rootBlend,scatter:v.scatter,contact:v.contact,adaptive:v.adaptive,finish:v.finish}
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function buildFibreGeometry(strands){
 if(!Array.isArray(strands)||strands.length>MAX_RENDER_STRANDS)throw Error('Render strand limit exceeded.');
 const samples=strands.reduce((n,s)=>n+s.points.length,0),verts=samples*2,faces=(samples-strands.length)*2;
 // cap independently of geometry passed by a caller; vertex count <=1.1M.
 if(samples>MAX_RENDER_STRANDS*33||strands.some(s=>!Array.isArray(s.points)||s.points.length<2||s.points.length>33))throw Error('Invalid fibre geometry size.');
 const position=new Float32Array(verts*3),tangent=new Int16Array(verts*3),params=new Uint8Array(verts*4),rootParams=new Uint8Array(verts*2),layers=new Uint8Array(verts),indices=new Uint32Array(faces*3);
 let v=0,idx=0;const dir=new T.Vector3(),previous=new T.Vector3();
 for(const s of strands){
  const base=v,points=s.points,layer=Math.max(0,GROUPS.indexOf(s.group));previous.set(0,1,0);let depth=0;
  for(let i=0;i<points.length;i++){
   const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
   if(!p.every(Number.isFinite))throw Error('Invalid fibre point.');
   dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);if(dir.lengthSq()<1e-15)dir.copy(previous);else dir.normalize();previous.copy(dir);
   if(i)depth+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);
   // Actual world-scale root gradients, not a fixed percentage of long hair.
   // Unanchored/floating fibres do not borrow scalp colour or contact occlusion.
   const blend=s.rootAnchored?Math.round(255*(1-clamp(depth/.006,0,1))**2):0;
   const contact=s.rootAnchored?Math.round(255*(1-clamp(depth/.017,0,1))**2):0;
   const u=Math.round(i/(points.length-1)*255),color=Math.round(clamp(s.colorFactor,0,1)*255),varWidth=Math.round(((s.guideId*73+s.index*151)>>>0)%256);
   for(let side=0;side<2;side++){
    position.set(p,v*3);tangent.set([Math.round(dir.x*32767),Math.round(dir.y*32767),Math.round(dir.z*32767)],v*3);params.set([side*255,u,color,varWidth],v*4);rootParams.set([blend,contact],v*2);layers[v]=layer;v++;
   }
   if(i<points.length-1){const a=base+i*2;indices.set([a,a+1,a+2,a+1,a+3,a+2],idx);idx+=6}
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(position,3));
 geo.setAttribute('strandTangent',new T.BufferAttribute(tangent,3,true));
 geo.setAttribute('fiber',new T.BufferAttribute(params,4,true));
 geo.setAttribute('fibreLayer',new T.BufferAttribute(layers,1));
 geo.setAttribute('strandRoot',new T.BufferAttribute(rootParams,2,true));
 geo.setIndex(new T.BufferAttribute(indices,1));geo.computeBoundingSphere();geo.computeBoundingBox();
 // conservative local bound for view-facing expansion
 geo.boundingSphere.radius+=.001;geo.boundingBox.expandByScalar(.001);
 return {geo,count:strands.length,triangles:faces,bytes:position.byteLength+tangent.byteLength+params.byteLength+rootParams.byteLength+layers.byteLength+indices.byteLength};
}
const ribbonCommon=`
 attribute vec3 strandTangent;
 attribute vec4 fiber;
 uniform float fiberDiameter;
 float radiusOfFiber(){
  float taper=mix(1.0,0.07,smoothstep(.68,1.,fiber.y));
  return fiberDiameter*.5*mix(.68,1.32,fiber.w)*taper;
 }
 vec3 ribbonSide(){
  vec3 tangent=normalize(mat3(modelViewMatrix)*strandTangent);
  vec3 side=cross(tangent,vec3(0.,0.,1.));
  if(dot(side,side)<1e-6)side=vec3(1.,0.,0.);
  return normalize(side);
 }
`;
const vertex=`
 #include <common>
 #include <shadowmap_pars_vertex>
 ${ribbonCommon}
 attribute vec2 strandRoot;attribute float fibreLayer;
 varying float vLayer;
 uniform float screenHeight;uniform vec3 keyDir;uniform bool adaptive;uniform float artistFinish;
 varying vec3 vT;varying vec3 vP;varying vec4 vFiber;
 varying float vCoverage;varying vec2 vRoot;
 void main(){
  vec3 side=ribbonSide();
  float physical=radiusOfFiber();
  // Opt-in optical root body: only actual anchored root samples, fading over
  // the first 6mm. This is a visible ribbon footprint, not extra strands or
  // a physical diameter change. Shadow and export stay on radiusOfFiber().
  if(artistFinish>0.)physical*=1.+artistFinish*.45*strandRoot.x;
  // Approximate subpixel coverage with an expanded anti-aliased strip;
  // only the visible pass uses screen-size filtering. Shadows use metres.
  float minimum=(adaptive?1.45:1.2)/(max(1.,screenHeight)*projectionMatrix[1][1]);
  float radius=max(physical,minimum);
  vec3 ofs=side*(fiber.x*2.-1.)*radius;
  vec4 viewPos=modelViewMatrix*vec4(position,1.);
  viewPos.xyz+=ofs;
  vec4 worldPosition=modelMatrix*vec4(position,1.);
  worldPosition.xyz+=inverseTransformDirection(side,viewMatrix)*(fiber.x*2.-1.)*radius;
  vec3 transformedNormal=normalize(mat3(viewMatrix)*keyDir); // bias along the light to avoid self-acne
  vP=worldPosition.xyz;vT=normalize(mat3(modelMatrix)*strandTangent);vFiber=fiber;
  vCoverage=clamp(physical/radius,0.,1.);vRoot=strandRoot;vLayer=fibreLayer;
  gl_Position=projectionMatrix*viewPos;
  #include <shadowmap_vertex>
 }
`;
const fragment=`
 #include <common>
 #include <packing>
 #include <shadowmap_pars_fragment>
 uniform bool receiveShadow;
 #include <shadowmask_pars_fragment>
 uniform vec3 baseColor;uniform vec3 highColor;
 uniform bool layeredMaterials;uniform vec3 layerBases[4];uniform vec3 layerHighlights[4];uniform vec2 layerFinish[4];varying float vLayer;
 uniform vec3 keyDir;
 uniform float keyPower;uniform float fillPower;uniform float rimPower;
 uniform float gloss;uniform float softLight;uniform float highlightStrength;
 uniform float rootBlend;uniform float scatter;uniform float contact;uniform bool adaptive;uniform float artistFinish;uniform vec3 scalpColor;
 uniform float environmentPower;
 uniform vec3 environmentSky;uniform vec3 environmentFloor;
 uniform vec3 environmentDirs[3];uniform vec3 environmentEnergy[3];
 varying vec3 vT;varying vec3 vP;varying vec4 vFiber;
 varying float vCoverage;varying vec2 vRoot;
 // Longitudinal directional lobes, different widths for cuticle sheen and
 // internal coloured scatter. An approximation, not a Marschner/path tracer.
 float lobe(vec3 t,vec3 l,vec3 v,float shift,float power){
  vec3 halfVector=l+v;
  float q=clamp(dot(t,halfVector*inversesqrt(max(dot(halfVector,halfVector),1e-7)))+shift,-1.,1.);
  return pow(max(0.,1.-q*q),power);
 }
 void main(){
  float edge=abs(vFiber.x*2.-1.);
  // Analytic subpixel edge filtering in the *visible* pass. Preserve physical
  // width in the shadow map, which is independent of zoom.
  float pixelFootprint=adaptive?max(.16,fwidth(edge)):.22;
  float alpha=(1.-smoothstep(max(0.,1.-pixelFootprint),1.,edge))*max(adaptive?.09:.55,vCoverage);
  if(alpha<.045)discard;
  vec3 t=normalize(vT);vec3 v=isOrthographic?normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])):normalize(cameraPosition-vP);
  vec3 fillDir=normalize(vec3(-5.,3.,2.));vec3 rimDir=normalize(vec3(1.,5.,-6.));
  float keyDot=dot(t,keyDir),fillDot=dot(t,fillDir),rimDot=dot(t,rimDir);
  float keyD=sqrt(max(0.,1.-keyDot*keyDot));
  float fillD=sqrt(max(0.,1.-fillDot*fillDot));
  float rimD=sqrt(max(0.,1.-rimDot*rimDot));
  float shadow=getShadowMask();
  float root=mix(.48,1.,smoothstep(0.,.45,vFiber.y));
  int layer=int(floor(vLayer+.5));
  vec3 materialBase=layeredMaterials?layerBases[layer]:baseColor,materialHighlight=layeredMaterials?layerHighlights[layer]:highColor;
  vec2 finish=layeredMaterials?layerFinish[layer]:vec2(highlightStrength,gloss);
  float materialGloss=finish.y;
  vec3 tint=mix(materialBase,materialHighlight,clamp((.07+.55*vFiber.z)*finish.x,0.,.77))*root;
  // Actual scalp-colour bridge at anchored follicles. The bridge is limited
  // to a few millimetres and soft-fades along arc length; do not recolour tips.
  tint=mix(tint,scalpColor*.72,rootBlend*vRoot.x*.60);
  float localContact=1.-contact*vRoot.y*.65;
  float atten=mix(.12,1.,shadow);
  float resolutionMix=adaptive?smoothstep(.12,.85,vCoverage):1.;
  // Broadening at subpixel sizes reduces glitter and produces stable tones
  // across zoom levels. Cuticle and coloured internal lobes are distinct.
  float specPower=mix(7.,mix(14.,60.,materialGloss),resolutionMix);
  float s=lobe(t,keyDir,v,.075,specPower);
  float broad=lobe(t,keyDir,v,-.22,mix(4.,15.,materialGloss)*mix(.6,1.,resolutionMix));
  // Reconstruct the lit half of an approximate cylindrical cross-section
  // instead of painting a longitudinal lobe uniformly over a flat strip.
  // Suppress azimuthal variation when the fibre is end-on or subpixel.
  float finishDiffuse=1.;
  if(artistFinish>0.){
   vec3 viewCross=v-t*dot(t,v);
   float viewLen2=dot(viewCross,viewCross);
   vec3 radialView=viewCross*inversesqrt(max(viewLen2,1e-7));
   vec3 across=cross(t,radialView);
   float lateral=clamp(vFiber.x*2.-1.,-1.,1.);
   vec3 radialNormal=radialView*sqrt(max(0.,1.-lateral*lateral))+across*lateral;
   float micro=artistFinish*smoothstep(.16,.75,vCoverage)*smoothstep(.015,.16,viewLen2);
   vec3 h=keyDir+v;h-=t*dot(t,h);
   float hlen2=dot(h,h);
   float azimuth=clamp(dot(radialNormal,h*inversesqrt(max(hlen2,1e-7))),0.,1.);
   float fidelity=mix(.42,1.48,pow(azimuth,mix(2.,7.,materialGloss)));
   s*=mix(1.,fidelity,micro*smoothstep(.015,.12,hlen2));
   // Broader colored sheen still surrounds the narrow cuticle highlight.
   broad*=mix(1.,mix(.72,1.15,azimuth),micro);
   float radialLight=clamp(dot(radialNormal,keyDir),0.,1.);
   finishDiffuse=mix(1.,.83+.30*radialLight,micro);
  }
  float rim=lobe(t,rimDir,v,-.12,10.);
  float fillLobe=lobe(t,fillDir,v,.07,9.);
  float transKey=pow(clamp(-dot(v,keyDir),0.,1.),2.)*keyD;
  float transRim=pow(clamp(-dot(v,rimDir),0.,1.),2.)*rimD;
  // Melanin-like absorbance approximation: stronger saturation for deep
  // fibre colours, neutral highlights from surface reflection. Not ray tracing.
  vec3 transmission=sqrt(max(tint,vec3(0.)));
  vec3 ambientLight=mix(vec3(.95,.87,.76),vec3(.70,.82,1.),.5+.5*t.y);
  vec3 lit=tint*(.14+.52*softLight*ambientLight+.50*keyPower*keyD*atten*finishDiffuse+.18*fillPower*fillD)*localContact;
  lit+=vec3(1.,.90,.78)*s*keyPower*atten*(.06+.29*materialGloss)*(.25+.75*sqrt(max(.001,dot(tint,vec3(.2126,.7152,.0722)))))*localContact;
  lit+=mix(tint,materialHighlight,.40)*broad*keyPower*atten*(.10+.22*scatter)*localContact;
  lit+=vec3(.50,.68,1.)*fillLobe*fillPower*.07*materialGloss*localContact;
  lit+=mix(tint,vec3(.55,.73,1.),.25)*rim*rimPower*.20*localContact;
  lit+=transmission*scatter*(.28*keyPower*transKey*mix(.35,1.,shadow)+.40*rimPower*transRim)*localContact;
  if(environmentPower>0.){
   // Approximate integrated contribution of the exact same HDR emitters as
   // the PBR environment, preserving hair's tangent-dependent surface lobe.
   vec3 envDiffuse=mix(environmentFloor,environmentSky,.5+.5*t.y);
   vec3 envReflect=vec3(0.);
   for(int i=0;i<3;i++){
    vec3 d=environmentDirs[i];
    float td=dot(t,d),crossLit=sqrt(max(0.,1.-td*td));
    float sheen=lobe(t,d,v,.06,mix(4.,14.,materialGloss)*mix(.4,1.,resolutionMix));
    float through=pow(clamp(-dot(v,d),0.,1.),2.)*crossLit;
    envDiffuse+=environmentEnergy[i]*crossLit*.68;
    envReflect+=environmentEnergy[i]*(sheen*(.08+.25*materialGloss)+through*scatter*.22);
   }
   lit+=environmentPower*localContact*(tint*envDiffuse+mix(vec3(1.),transmission,.32)*envReflect);
  }
  gl_FragColor=vec4(lit,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
// Anchor broadened render roots onto the same real head triangles. Only the
// short root portion of derived render fibres moves; project/bake stays exact.
export function anchorRenderRoots(strands,guides,headGeometry){
 if(!headGeometry||!strands.length)return 0;
 const v=headGeometry.attributes.position.array,tri=headGeometry.index.array,tree=new TriangleNearest(v,tri),normalById=new Map(guides.map(g=>[g.id,new T.Vector3(...g.normal)]));
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),q=new T.Vector3(),p=new T.Vector3();
 let count=0;
 for(const s of strands){
  const root=s.points[0],hit=tree.query(...root);if(hit.distance>.022)continue;
  a.fromArray(v,3*hit.indices[0]);b.fromArray(v,3*hit.indices[1]);c.fromArray(v,3*hit.indices[2]);
  n.copy(b).sub(a).cross(c.clone().sub(a)).normalize();const normal=normalById.get(s.guideId);
  if(n.dot(normal)<0)n.negate();if(n.dot(normal)<.45)continue;
  q.copy(a).multiplyScalar(hit.bary[0]).addScaledVector(b,hit.bary[1]).addScaledVector(c,hit.bary[2]).addScaledVector(n,.0018);
  q.sub(p.fromArray(root));if(q.length()>.022)continue;
  for(let i=0;i<s.points.length;i++){const x=Math.min(1,i/Math.max(1,(s.points.length-1)*.22)),w=1-x*x*(3-2*x);s.points[i]=p.fromArray(s.points[i]).addScaledVector(q,w).toArray();if(x===1)break}
  s.rootAnchored=true;count++;
 }
 return count;
}
export function makeFibreRender(guides,strandSettings,appearance,lights,renderSettings,screenHeight,headGeometry=null,layerMaterials={},adaptiveLOD=false){
 const r=validateRenderSettings(renderSettings),strands=generateRenderStrands(guides,strandSettings,r.quality,r.coverage);
 const anchored=anchorRenderRoots(strands,guides,headGeometry),lod=adaptiveLOD?fibreLODOrder(strands):null,data=buildFibreGeometry(lod?.ordered??strands);
 const uniform=T.UniformsUtils.merge([T.UniformsLib.lights,{
  layeredMaterials:{value:false},layerBases:{value:GROUPS.map(()=>new T.Color())},layerHighlights:{value:GROUPS.map(()=>new T.Color())},layerFinish:{value:GROUPS.map(()=>new T.Vector2())},fiberDiameter:{value:r.diameter/1000},screenHeight:{value:screenHeight},baseColor:{value:new T.Color(appearance.base)},highColor:{value:new T.Color(appearance.highlight)},keyDir:{value:new T.Vector3()},keyPower:{value:1},fillPower:{value:.7},rimPower:{value:.4},gloss:{value:r.gloss},softLight:{value:r.ambient},highlightStrength:{value:appearance.highlightStrength},rootBlend:{value:r.rootBlend},artistFinish:{value:r.finish},scatter:{value:r.scatter},contact:{value:r.contact},adaptive:{value:r.adaptive},scalpColor:{value:new T.Color(0xaeb8c0)},environmentPower:{value:0},environmentSky:{value:new T.Vector3()},environmentFloor:{value:new T.Vector3()},environmentDirs:{value:Array.from({length:3},()=>new T.Vector3(1,0,0))},environmentEnergy:{value:Array.from({length:3},()=>new T.Vector3())}
 }]);
 const mat=new T.ShaderMaterial({uniforms:uniform,vertexShader:vertex,fragmentShader:fragment,lights:true,side:T.DoubleSide,alphaToCoverage:true,depthWrite:true,transparent:false,toneMapped:true});
 mat.shadowSide=T.DoubleSide;
 // Three's packed native shadow-depth pass uses the same tapered strips
 // facing the directional light's own camera, not screen-space thick lines.
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 depth.onBeforeCompile=shader=>{
  shader.uniforms.fiberDiameter=mat.uniforms.fiberDiameter;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+ribbonCommon).replace('#include <project_vertex>',`
   vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
   mvPosition.xyz+=ribbonSide()*(fiber.x*2.-1.)*radiusOfFiber()*1.6;
   gl_Position=projectionMatrix*mvPosition;
  `);
 };
 depth.customProgramCacheKey=()=> 'HairLab-fibre-depth-v1';
 const mesh=new T.Mesh(data.geo,mat);mesh.name='Dense studio fibre ribbons · H13';mesh.customDepthMaterial=depth;mesh.frustumCulled=false;
 mesh.userData.fibreStats={count:data.count,triangles:data.triangles,bytes:data.bytes,anchored};
 mesh.userData.fibreRender=true;
 if(lod)mesh.userData.fibreLOD={levels:lod.levels,level:2};
 updateFibreRender(mesh,appearance,lights,r,screenHeight,true,layerMaterials);
 return mesh;
}
export function updateFibreRender(mesh,appearance,s,r,screenHeight,studioEnabled,layerMaterials={}){
 if(!mesh?.userData?.fibreRender)return;
 const u=mesh.material.uniforms,a=s.angle*Math.PI/180,e=s.elevation*Math.PI/180,c=Math.cos(a),sin=Math.sin(a);
 u.keyDir.value.set((.774*c-.633*sin)*Math.cos(e),Math.sin(e),(.774*sin+.633*c)*Math.cos(e)).normalize();
 u.keyPower.value=studioEnabled?s.key/100:1;u.fillPower.value=studioEnabled?s.fill/100:.8;u.rimPower.value=studioEnabled?s.rim/100:.4;
 u.baseColor.value.set(appearance.base);u.highColor.value.set(appearance.highlight);u.highlightStrength.value=appearance.highlightStrength;
 const overrides=validateFibreMaterials(layerMaterials);u.layeredMaterials.value=Object.keys(overrides).length>0;
 GROUPS.forEach((name,i)=>{const m=fibreMaterialFor(appearance,r,overrides,name);u.layerBases.value[i].set(m.base);u.layerHighlights.value[i].set(m.highlight);u.layerFinish.value[i].set(m.highlightStrength,m.gloss)});
 u.fiberDiameter.value=r.diameter/1000;u.screenHeight.value=screenHeight;u.gloss.value=r.gloss;u.softLight.value=r.ambient;const polish=validateRenderSettings(r);u.rootBlend.value=polish.rootBlend;u.artistFinish.value=polish.finish;u.scatter.value=polish.scatter;u.contact.value=polish.contact;u.adaptive.value=polish.adaptive;
 const env=environmentProfile(s.environment??'off');
 u.environmentPower.value=studioEnabled&&env?clamp(s.environmentStrength??70,0,100)/100:0;
 if(env){
  u.environmentSky.value.fromArray(env.sky);u.environmentFloor.value.fromArray(env.floor);
  for(let i=0;i<3;i++){
   const l=env.lights[i];u.environmentDirs.value[i].fromArray(l.direction);
   // Spherical Gaussian integral; convert directional peak to energy.
   u.environmentEnergy.value[i].fromArray(l.rgb).multiplyScalar((1-Math.exp(-2*l.k))/l.k);
  }
 }
 mesh.castShadow=mesh.receiveShadow=studioEnabled&&r.shadow;
}
