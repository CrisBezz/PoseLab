import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3} from '../Studio/vendor/three.module.js';
import {newState,serialize,applyPreset,vectorAt} from '../Studio/pose.js';
import {moveFreeposeTarget,moveGroundedTarget,seatFeetOnGround,soleHeights} from '../Studio/freepose.js';
import {setStylised} from '../Studio/shape-mode.js';
import {extendModel} from '../Studio/model.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))))),a=newState(s),evalPose=()=>s.evaluate(a.identity,a.expression,a.rotations,a.translation),pos=n=>vectorAt(s.worldT,s.jointMap[n]);
const feet=['left_foot','right_foot'],level=()=>soleHeights(s,a),hold=()=>assert(Math.min(...Object.values(level()))>=-.0015);
function move(n,t,pins={}){const r=moveGroundedTarget(s,a,s.jointMap[n],t,pins);assert(r.accepted,r.reason);hold();return r}
for(const wide of [false,true]){
 a.identity.fill(0);setStylised(a.identity,wide);if(wide)a.identity[14]=4;
 applyPreset(s,a.rotations,'apose');a.translation.fill(0);a.translation[1]=.22;evalPose();
 assert(seatFeetOnGround(s,a).accepted);hold();assert(Math.min(...Object.values(level()))<.002);
 const hip=pos('hips'),ankles=feet.map(pos),lengths=()=>s.jointNames.map((n,i)=>i?pos(n).distanceTo(vectorAt(s.worldT,s.jointParents[i])):0),rest=lengths();
 for(let i=1;i<=8;i++)move('hips',hip.clone().add(new Vector3(0,-i*.035,0)));
 assert(pos('hips').y<hip.y-.26);for(let i=0;i<2;i++)assert(pos(feet[i]).distanceTo(ankles[i])<.002);
 const knee=pos('left_knee');move('left_knee',knee.clone().add(new Vector3(.08,0,.04)));assert(pos('left_knee').distanceTo(knee)>.02);
 let foot=pos('left_foot');move('left_foot',foot.clone().add(new Vector3(.09,-.1,0)));assert(pos('left_foot').x>foot.x+.04);
 const contact=level().left_foot;assert(contact<.003,contact);
 foot=pos('left_foot');move('left_foot',foot.clone().add(new Vector3(0,.14,0)));assert(level().left_foot>.08);
 foot=pos('left_foot');move('left_foot',foot.clone().add(new Vector3(0,-.3,0)));assert(level().left_foot<.003);
 const before=serialize(a);assert(!moveGroundedTarget(s,a,s.jointMap.hips,new Vector3(0,5,0)).accepted);assert.equal(serialize(a),before);
 const exact=feet[1],pin=pos(exact);move('left_elbow',pos('left_elbow').add(new Vector3(.03,.05,0)),{[exact]:pin});assert(pos(exact).distanceTo(pin)<.0002);
 assert(Math.max(...lengths().map((x,i)=>Math.abs(x-rest[i])))<1e-6);
 console.log(wide?'Stylised':'Normal', 'crouch, knee, foot slide/lift/land, pin priority, bone lengths, rollback PASS',level());
}
a.identity.fill(0);setStylised(a.identity,false);a.translation.fill(0);applyPreset(s,a.rotations,'apose');evalPose();
const hip=pos('hips');assert(moveFreeposeTarget(s,a,s.jointMap.hips,hip.clone().add(new Vector3(0,-.15,0))).accepted);assert(Math.min(...Object.values(level()))<-.10,'OFF preserves unrestricted pose');
const saved=serialize(a);assert(!seatFeetOnGround(s,a,{left_foot:pos('left_foot')}).accepted);assert.equal(serialize(a),saved);
assert(seatFeetOnGround(s,a).accepted);hold();console.log('OFF free movement and explicit conflict rollback PASS');
