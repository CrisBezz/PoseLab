import assert from 'node:assert/strict';
import {createTouchHistory} from '../Studio/touch-history.js';
const g=createTouchHistory();
function chord(n,start=0){
 for(let i=0;i<n;i++)g.down(i,20*i,50,start+30*i);
 for(let i=0;i<n-1;i++)assert.equal(g.up(i,20*i+2,51,start+150+i*10),null);
 return g.up(n-1,20*(n-1),50,start+170+n*10);
}
assert.equal(chord(1),null);
assert.equal(chord(2),'undo');
assert.equal(chord(3),'redo');
assert.equal(chord(4),null);
assert.equal(chord(2),'undo','next chord survives rejected four contact tap');
g.down(10,0,0,0);g.down(11,40,0,20);g.move(10,11,0);
assert.equal(g.up(10,0,0,80),null);assert.equal(g.up(11,40,0,90),null,'movement remains invalid if finger returns');
g.down(10,0,0,0);g.down(11,40,0,20);
g.up(10,0,0,100);assert.equal(g.up(11,40,0,401),null,'held chord');
g.down(10,0,0,0);g.down(11,40,0,181);g.up(11,40,0,200);assert.equal(g.up(10,0,0,210),null,'late joining finger');
g.down(10,0,0,0);g.down(11,40,0,20);g.up(10,0,0,60);assert.equal(g.up(11,40,0,261),null,'slow release');
g.down(10,0,0,0);g.down(11,40,0,20);g.up(10,0,0,50);g.down(12,70,0,65);g.up(11,40,0,80);assert.equal(g.up(12,70,0,90),null,'late replacement is not three-finger chord');
g.down(10,0,0,0);g.down(11,40,0,20);g.cancel(10);assert.equal(g.up(11,40,0,90),null,'cancellation');
g.down(10,0,0,0,true);g.down(11,40,0,20);g.up(10,0,0,80);assert.equal(g.up(11,40,0,90),null,'blocked at contact');
g.down(10,0,0,0);g.down(11,40,0,20);g.block();g.up(10,0,0,80);assert.equal(g.up(11,40,0,90),null,'mixed input or active drag');
g.down(10,0,0,0);g.down(11,40,0,20);g.up(10,0,0,80);assert.equal(g.up(11,40,0,90,true),null,'blocked at release');
assert.equal(chord(3),'redo','recovery after all rejects');
console.log('PASS: touch-history simultaneous chord count, one-shot release, motion/hold/join/release/mixed/cancel guards and recovery');
