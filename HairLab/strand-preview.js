// Bounded individual-line preview, not a path tracer. Each visible segment
// has the original strand tangent, root-to-tip tint and stable variation.
import * as T from '../Studio/vendor/three.module.js';
export function makeStrandPreview(strands,appearance,settings,studioEnabled){
 const count=strands.reduce((n,s)=>n+Math.max(0,s.points.length-1),0),positions=new Float32Array(count*6),tangents=new Float32Array(count*6),colors=new Float32Array(count*6);
 const base=new T.Color(appearance.base),highlight=new T.Color(appearance.highlight),c=new T.Color(),v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();let i=0;
 for(const s of strands)for(let j=1;j<s.points.length;j++){
  a.fromArray(s.points[j-1]);b.fromArray(s.points[j]);v.copy(b).sub(a).normalize();
  for(let k=0;k<2;k++){
   const u=(j-1+k)/(s.points.length-1),t=Math.min(.88,.10+(.10+.54*s.colorFactor)*appearance.highlightStrength);
   c.copy(base).lerp(highlight,t).multiplyScalar(.60+.40*Math.sqrt(u));
   positions.set(k?s.points[j]:s.points[j-1],i);tangents.set(v.toArray(),i);colors.set(c.toArray(),i);i+=3
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setAttribute('strandTangent',new T.BufferAttribute(tangents,3));geo.setAttribute('strandColor',new T.BufferAttribute(colors,3));geo.computeBoundingSphere();
 const mat=new T.ShaderMaterial({uniforms:{keyDir:{value:new T.Vector3()},keyPower:{value:1},fillPower:{value:.45},rimPower:{value:.3},shine:{value:1}},vertexShader:`
 attribute vec3 strandTangent; attribute vec3 strandColor;
 varying vec3 vT; varying vec3 vP; varying vec3 vC;
 void main(){vT=normalize(mat3(modelMatrix)*strandTangent); vP=(modelMatrix*vec4(position,1.0)).xyz; vC=strandColor; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
 `,fragmentShader:`
 uniform vec3 keyDir; uniform float keyPower; uniform float fillPower; uniform float rimPower; uniform float shine;
 varying vec3 vT; varying vec3 vP; varying vec3 vC;
 void main(){vec3 t=normalize(vT);vec3 v=normalize(cameraPosition-vP);vec3 h=normalize(v+keyDir);float x=dot(t,keyDir);float d=sqrt(max(0.,1.-x*x));float s=pow(max(0.,1.-pow(dot(t,h),2.)),18.)*shine;
 float r=pow(max(0.,1.-pow(dot(t,normalize(v+vec3(.12,.65,-.75))),2.)),9.);
 vec3 color=vC*(.40+.58*keyPower*d+.30*fillPower)+mix(vC,vec3(1.,.87,.71),.12)*s*.45*keyPower+mix(vC,vec3(.49,.68,1.),.15)*r*.34*rimPower;
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }
 `,depthTest:true,depthWrite:true,toneMapped:true});
 const line=new T.LineSegments(geo,mat);line.name='Individual groom strands';updateStrandLight(line,appearance,settings,studioEnabled);return line;
}
export function updateStrandLight(line,appearance,s,enabled){
 if(!line||!line.material.uniforms)return;const u=line.material.uniforms,angle=s.angle*Math.PI/180,elev=s.elevation*Math.PI/180,c=Math.cos(angle),sin=Math.sin(angle);
 u.keyDir.value.set((.774*c-.633*sin)*Math.cos(elev),Math.sin(elev),(.774*sin+.633*c)*Math.cos(elev)).normalize();
 u.keyPower.value=enabled?s.key/100:1;u.fillPower.value=enabled?s.fill/100:.8;u.rimPower.value=enabled?s.rim/100:.4;u.shine.value=(1-appearance.roughness)*1.8;
}
