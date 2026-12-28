// H8: actual dense tapered camera-facing strand ribbons, GPU expansion with
// a second light-facing depth pass. The authoritative H7 groom never changes.
// One indexed strip per strand, packed tangents/parameters, no per-hair meshes.
import * as T from '../Studio/vendor/three.module.js';
import {TriangleNearest} from '../Studio/own-rig.js?v=P51.0';
import {generateRenderStrands,MAX_RENDER_STRANDS} from './strands.js?v=H8.0';
export const DEFAULT_RENDER_SETTINGS=Object.freeze({quality:'studio',diameter:.42,shadow:true,gloss:.65,ambient:.55,coverage:.7,cardCore:true});
export function validateRenderSettings(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid render settings.');
 const v={...DEFAULT_RENDER_SETTINGS,...input};
 if(!['draft','studio','fine'].includes(v.quality)||typeof v.shadow!=='boolean'||typeof v.cardCore!=='boolean')throw Error('Invalid render quality/shadows.');
 for(const [k,min,max] of [['diameter',.06,.8],['gloss',0,1],['ambient',.1,1],['coverage',0,1]])if(typeof v[k]!=='number'||!Number.isFinite(v[k])||v[k]<min||v[k]>max)throw Error('Invalid render '+k+'.');
 return {quality:v.quality,diameter:v.diameter,shadow:v.shadow,gloss:v.gloss,ambient:v.ambient,coverage:v.coverage,cardCore:v.cardCore}
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function buildFibreGeometry(strands){
 if(!Array.isArray(strands)||strands.length>MAX_RENDER_STRANDS)throw Error('Render strand limit exceeded.');
 const samples=strands.reduce((n,s)=>n+s.points.length,0),verts=samples*2,faces=(samples-strands.length)*2;
 // cap independently of geometry passed by a caller; vertex count <=1.1M.
 if(samples>MAX_RENDER_STRANDS*33||strands.some(s=>!Array.isArray(s.points)||s.points.length<2||s.points.length>33))throw Error('Invalid fibre geometry size.');
 const position=new Float32Array(verts*3),tangent=new Int16Array(verts*3),params=new Uint8Array(verts*4),indices=new Uint32Array(faces*3);
 let v=0,idx=0;const dir=new T.Vector3(),previous=new T.Vector3();
 for(const s of strands){
  const base=v,points=s.points;previous.set(0,1,0);
  for(let i=0;i<points.length;i++){
   const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
   if(!p.every(Number.isFinite))throw Error('Invalid fibre point.');
   dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);if(dir.lengthSq()<1e-15)dir.copy(previous);else dir.normalize();previous.copy(dir);
   const u=Math.round(i/(points.length-1)*255),color=Math.round(clamp(s.colorFactor,0,1)*255),varWidth=Math.round(((s.guideId*73+s.index*151)>>>0)%256);
   for(let side=0;side<2;side++){
    position.set(p,v*3);tangent.set([Math.round(dir.x*32767),Math.round(dir.y*32767),Math.round(dir.z*32767)],v*3);params.set([side*255,u,color,varWidth],v*4);v++;
   }
   if(i<points.length-1){const a=base+i*2;indices.set([a,a+1,a+2,a+1,a+3,a+2],idx);idx+=6}
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(position,3));
 geo.setAttribute('strandTangent',new T.BufferAttribute(tangent,3,true));
 geo.setAttribute('fiber',new T.BufferAttribute(params,4,true));
 geo.setIndex(new T.BufferAttribute(indices,1));geo.computeBoundingSphere();geo.computeBoundingBox();
 // conservative local bound for view-facing expansion
 geo.boundingSphere.radius+=.001;geo.boundingBox.expandByScalar(.001);
 return {geo,count:strands.length,triangles:faces,bytes:position.byteLength+tangent.byteLength+params.byteLength+indices.byteLength};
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
 uniform float screenHeight;uniform vec3 keyDir;
 varying vec3 vT;varying vec3 vP;varying vec4 vFiber;
 varying float vCoverage;
 void main(){
  vec3 side=ribbonSide();
  float physical=radiusOfFiber();
  // Approximate subpixel coverage with an expanded anti-aliased strip;
  // only the visible pass uses screen-size filtering. Shadows use metres.
  float minimum=1.2/(max(1.,screenHeight)*projectionMatrix[1][1]);
  float radius=max(physical,minimum);
  vec3 ofs=side*(fiber.x*2.-1.)*radius;
  vec4 viewPos=modelViewMatrix*vec4(position,1.);
  viewPos.xyz+=ofs;
  vec4 worldPosition=modelMatrix*vec4(position,1.);
  worldPosition.xyz+=inverseTransformDirection(side,viewMatrix)*(fiber.x*2.-1.)*radius;
  vec3 transformedNormal=normalize(mat3(viewMatrix)*keyDir); // bias along the light to avoid self-acne
  vP=worldPosition.xyz;vT=normalize(mat3(modelMatrix)*strandTangent);vFiber=fiber;
  vCoverage=clamp(physical/radius,0.,1.);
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
 uniform vec3 keyDir;
 uniform float keyPower;uniform float fillPower;uniform float rimPower;
 uniform float gloss;uniform float softLight;uniform float highlightStrength;
 varying vec3 vT;varying vec3 vP;varying vec4 vFiber;
 varying float vCoverage;
 // Longitudinal directional lobes, different widths for cuticle sheen and
 // internal coloured scatter. An approximation, not a Marschner/path tracer.
 float lobe(vec3 t,vec3 l,vec3 v,float shift,float power){
  float q=clamp(dot(t,normalize(l+v))+shift,-1.,1.);
  return pow(max(0.,1.-q*q),power);
 }
 void main(){
  float edge=abs(vFiber.x*2.-1.);
  float alpha=(1.-smoothstep(.78,1.,edge))*max(.55,vCoverage);
  if(alpha<.055)discard;
  vec3 t=normalize(vT);vec3 v=normalize(cameraPosition-vP);
  vec3 fillDir=normalize(vec3(-5.,3.,2.));vec3 rimDir=normalize(vec3(1.,5.,-6.));
  float keyD=sqrt(max(0.,1.-pow(dot(t,keyDir),2.)));
  float fillD=sqrt(max(0.,1.-pow(dot(t,fillDir),2.)));
  float shadow=getShadowMask();
  float root=mix(.48,1.,smoothstep(0.,.7,vFiber.y));
  vec3 tint=mix(baseColor,highColor,clamp((.07+.55*vFiber.z)*highlightStrength,0.,.77))*root;
  float s=lobe(t,keyDir,v,.075,mix(10.,55.,gloss));
  float broad=lobe(t,keyDir,v,-.16,mix(5.,16.,gloss));
  float rim=lobe(t,rimDir,v,-.08,12.);
  float atten=mix(.12,1.,shadow);
  vec3 lit=tint*(.18+.50*softLight+.50*keyPower*keyD*atten+.16*fillPower*fillD);
  lit+=mix(tint,vec3(1.,.9,.78),.20)*s*keyPower*atten*(.12+.46*gloss);
  lit+=mix(tint,highColor,.48)*broad*keyPower*atten*.22;
  lit+=mix(tint,vec3(.50,.68,1.),.28)*rim*rimPower*.22;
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
  count++;
 }
 return count;
}
export function makeFibreRender(guides,strandSettings,appearance,lights,renderSettings,screenHeight,headGeometry=null){
 const r=validateRenderSettings(renderSettings),strands=generateRenderStrands(guides,strandSettings,r.quality,r.coverage);
 const anchored=anchorRenderRoots(strands,guides,headGeometry),data=buildFibreGeometry(strands);
 const uniform=T.UniformsUtils.merge([T.UniformsLib.lights,{
  fiberDiameter:{value:r.diameter/1000},screenHeight:{value:screenHeight},baseColor:{value:new T.Color(appearance.base)},highColor:{value:new T.Color(appearance.highlight)},keyDir:{value:new T.Vector3()},keyPower:{value:1},fillPower:{value:.7},rimPower:{value:.4},gloss:{value:r.gloss},softLight:{value:r.ambient},highlightStrength:{value:appearance.highlightStrength}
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
 const mesh=new T.Mesh(data.geo,mat);mesh.name='Dense studio fibre ribbons';mesh.customDepthMaterial=depth;mesh.frustumCulled=false;
 mesh.userData.fibreStats={count:data.count,triangles:data.triangles,bytes:data.bytes,anchored};
 mesh.userData.fibreRender=true;
 updateFibreRender(mesh,appearance,lights,r,screenHeight,true);
 return mesh;
}
export function updateFibreRender(mesh,appearance,s,r,screenHeight,studioEnabled){
 if(!mesh?.userData?.fibreRender)return;
 const u=mesh.material.uniforms,a=s.angle*Math.PI/180,e=s.elevation*Math.PI/180,c=Math.cos(a),sin=Math.sin(a);
 u.keyDir.value.set((.774*c-.633*sin)*Math.cos(e),Math.sin(e),(.774*sin+.633*c)*Math.cos(e)).normalize();
 u.keyPower.value=studioEnabled?s.key/100:1;u.fillPower.value=studioEnabled?s.fill/100:.8;u.rimPower.value=studioEnabled?s.rim/100:.4;
 u.baseColor.value.set(appearance.base);u.highColor.value.set(appearance.highlight);u.highlightStrength.value=appearance.highlightStrength;
 u.fiberDiameter.value=r.diameter/1000;u.screenHeight.value=screenHeight;u.gloss.value=r.gloss;u.softLight.value=r.ambient;
 mesh.castShadow=mesh.receiveShadow=studioEnabled&&r.shadow;
}
