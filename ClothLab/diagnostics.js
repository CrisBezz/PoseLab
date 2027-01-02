// Independent sampled body-clearance check. Nearest oriented triangle sign is
// a local surface estimate (not a continuous or watertight volume proof).
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function closest(p,a,b,c){
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,ab,d1/(d1-d3));
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,ac,d2/(d2-d6));
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,sub(c,b),(d4-d3)/(d4-d3+d5-d6));
 const f=1/(va+vb+vc);return add(add(a,ab,vb*f),ac,vc*f);
}
function boxDistance(p,b){let d=0;for(let k=0;k<3;k++){const x=Math.max(b.min[k]-p[k],0,p[k]-b.max[k]);d+=x*x;}return d}
export function bodyTree(v,ix){
 const tris=[],point=i=>[v[i*3],v[i*3+1],v[i*3+2]];
 for(let j=0;j<ix.length;j+=3){
  const a=point(ix[j]),b=point(ix[j+1]),c=point(ix[j+2]),n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n);
  if(l<1e-12)continue;
  tris.push({a,b,c,indices:[ix[j],ix[j+1],ix[j+2]],n:n.map(x=>x/l),min:a.map((x,k)=>Math.min(x,b[k],c[k])),max:a.map((x,k)=>Math.max(x,b[k],c[k])),mid:a.map((x,k)=>(x+b[k]+c[k])/3)});
 }
 if(!tris.length)throw Error('Body collider has no valid surface.');
 function build(items){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const t of items)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t.min[k]);max[k]=Math.max(max[k],t.max[k]);}
  if(items.length<=8)return {min,max,items};
  const span=max.map((x,k)=>x-min[k]),axis=span.indexOf(Math.max(...span));items.sort((a,b)=>a.mid[axis]-b.mid[axis]);const m=items.length>>1;
  return {min,max,left:build(items.slice(0,m)),right:build(items.slice(m))};
 }
 return build(tris);
}
export function nearestSurface(p,tree){
 let best=Infinity,sign=1,point=null,normal=null,indices=null;
 function visit(node){
  if(boxDistance(p,node)>best)return;
  if(node.items){for(const t of node.items){const q=closest(p,t.a,t.b,t.c),d=sub(p,q),d2=dot(d,d);if(d2<best){best=d2;sign=dot(d,t.n)<0?-1:1;point=q;normal=t.n;indices=t.indices;}}return;}
  const a=node.left,b=node.right;if(boxDistance(p,a)<=boxDistance(p,b)){visit(a);visit(b)}else{visit(b);visit(a)}
 }
 visit(tree);return {distance:Math.sqrt(best)*sign,point,normal,indices};
}
export const signedSurfaceDistance=(p,tree)=>nearestSurface(p,tree).distance;
export function penetrationReport(body,indices,cloth,faces,{threshold=.001,tree=bodyTree(body,indices)}={}){let inside=0,deepest=0,vertInside=0,centroidInside=0,total=0;const points=[];
 function sample(p,kind){total++;const d=signedSurfaceDistance(p,tree);if(!Number.isFinite(d))throw Error('Body-clearance comparison failed.');
  if(d<-threshold){inside++;deepest=Math.max(deepest,-d);kind===0?vertInside++:centroidInside++;if(points.length<1500*3)points.push(...p);}
 }
 const strideV=Math.max(1,Math.ceil(cloth.length/3/12000)), strideF=Math.max(1,Math.ceil(faces.length/3/18000));
 for(let i=0;i<cloth.length;i+=3*strideV)sample([cloth[i],cloth[i+1],cloth[i+2]],0);
 for(let i=0;i<faces.length;i+=3*strideF){const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;sample([0,1,2].map(k=>(cloth[a+k]+cloth[b+k]+cloth[c+k])/3),1);}
 return {inside,vertInside,centroidInside,total,deepestMm:deepest*1000,thresholdMm:threshold*1000,points:Float32Array.from(points),sampled:strideV>1||strideF>1};
}
