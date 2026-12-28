// Compensated measurement deltas in the authoritative GNM shape basis.
// No new vertices, skinning, rig edits or stored offsets. Each target is a
// linear neutral-bind landmark measurement; all other named landmarks are
// equality constraints. Project the target onto the nullspace of the other
// rows, advancing to the nearest coefficient bound and repeating on the
// remaining free variables. A saturated direction can stop short of a
// requested target, but never trades unrelated named dimensions for it.
import {STYLISED_SHAPE_LIMIT} from './shape-mode.js?v=P48.0';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function orthogonalRows(rows){
 const q=[];
 for(const row of rows){
  const r=Float64Array.from(row),initial=Math.sqrt(dot(r,r));if(initial<1e-12)continue;
  // Reorthogonalize to avoid cancellation in correlated PCA landmark rows.
  for(let pass=0;pass<2;pass++)for(const u of q){const d=dot(r,u);for(let i=0;i<r.length;i++)r[i]-=d*u[i]}
  const norm=Math.sqrt(dot(r,r));if(norm>Math.max(initial*1e-8,1e-12)){for(let i=0;i<r.length;i++)r[i]/=norm;q.push(r)}
 }
 return q;
}
export function adjustIndependentMeasurement(measurement,measurements,identity,target){
 if(!Number.isFinite(target)||!Array.isArray(measurements)||identity.length!==measurement.gradient.length)return false;
 const index=measurements.findIndex(m=>m===measurement||m.label===measurement.label);if(index<0)return false;
 // Use only the same authentic regional coefficients as the old measurement
 // direction. This leaves raw skeleton, hand and opposite region PCA values
 // alone. Other-region named dimensions are nevertheless constrained.
 const indices=measurement.direction.map((d,i)=>Math.abs(d)>1e-12?i:-1).filter(i=>i>=0);
 const rows=measurements.map(m=>indices.map(i=>m.gradient[i]/m.base)),curr=measurement.base+dot(measurement.gradient,identity),wanted=(target-curr)/measurement.base;
 if(Math.abs(wanted)<1e-8)return true;
 const a=Float64Array.from(indices,i=>identity[i]),start=a.slice(),limit=STYLISED_SHAPE_LIMIT;let active=indices.map((_,i)=>i);
 for(let iteration=0;iteration<indices.length&&active.length;iteration++){
  const g=Float64Array.from(active,i=>rows[index][i]),r=g.slice(),other=rows.filter((_,i)=>i!==index).map(row=>active.map(i=>row[i]));
  const basis=orthogonalRows(other);
  for(let pass=0;pass<2;pass++)for(const u of basis){const d=dot(r,u);for(let j=0;j<r.length;j++)r[j]-=d*u[j]}
  const gain=dot(g,r);if(!(gain>1e-12))break;
  const achieved=dot(rows[index],a.map((v,i)=>v-start[i])),remaining=wanted-achieved;if(Math.abs(remaining)<1e-8)break;
  const dir=r.map(v=>Math.sign(remaining)*v/gain);
  let step=Math.abs(remaining),bounds=new Float64Array(active.length).fill(Infinity);
  for(let j=0;j<active.length;j++){
   const d=dir[j],x=a[active[j]];
   if(d>1e-11)bounds[j]=Math.max(0,(limit-x)/d);else if(d< -1e-11)bounds[j]=Math.max(0,(-limit-x)/d);
   step=Math.min(step,bounds[j]);
  }
  if(!Number.isFinite(step)||step<0)break;
  for(let j=0;j<active.length;j++)a[active[j]]=Math.max(-limit,Math.min(limit,a[active[j]]+step*dir[j]));
  if(step>=Math.abs(remaining)-1e-8)break;
  // Deterministic simultaneous saturation; preserve equality constraints on
  // the remaining step, including coefficients already at their bounds.
  const next=active.filter((_,j)=>bounds[j]>step+1e-10);if(next.length===active.length)break;active=next;
 }
 const delta=a.map((v,i)=>v-start[i]);
 // Refuse any ill-conditioned or accidental cross-region changes rather than
 // silently relink independent target controls (0.01 mm numerical tolerance).
 for(let i=0;i<rows.length;i++)if(i!==index&&Math.abs(dot(rows[i],delta)*measurements[i].base)>1e-5)return false;
 for(let i=0;i<indices.length;i++)identity[indices[i]]=a[i];
 return Math.abs(target-(measurement.base+dot(measurement.gradient,identity)))<1e-5;
}
