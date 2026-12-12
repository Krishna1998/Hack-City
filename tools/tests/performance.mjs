import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createRenderQuality,renderPixelRatio,RENDER_TIERS} from '../../src/game/renderQuality.ts';
import {createDynamicCollisionIndex, overlaps, circle, box, createCollisionWorld} from '../../src/game/collision.ts';

const q=createRenderQuality(false,false);
assert.equal(q.tier,1);
assert(q.sample(40,1500));assert.equal(q.tier,2);
assert(!q.sample(40,2000));
assert(q.sample(25,3000));assert.equal(q.tier,3);
for(let i=1;i<=6;i++)q.sample(60,3000+i*1500);
assert.equal(q.tier,2);
assert.equal(createRenderQuality(true,true).tier,3);
for(let i=0;i<4;i++){
  const dpr=renderPixelRatio(i,3840,2160,3);
  assert(dpr<=RENDER_TIERS[i].dpr);
  assert(3840*2160*dpr*dpr<=RENDER_TIERS[i].pixels+1);
}
let seed=123;
const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};
const shape=()=>random()>.5?circle(random()*3300,random()*2100,5+random()*15):box(random()*3300,random()*2100,23,12,random()*Math.PI*2);
const bodies=Array.from({length:40},(_,i)=>({id:String(i),shape:shape()}));
const probes=[...Array.from({length:15000},shape),...bodies.map(b=>b.shape)];
const index=createDynamicCollisionIndex(bodies);
let start=performance.now();
const expected=probes.map(p=>bodies.some(b=>overlaps(p,b.shape)));
const baseline=performance.now()-start;
start=performance.now();
const actual=probes.map(p=>index(p));
const optimized=performance.now()-start;
assert.deepEqual(actual,expected);
const world=createCollisionWorld();
for(const p of probes.slice(0,2000))assert.equal(world.blocked(p,{dynamic:bodies}),world.blocked(p,{dynamicIndex:index}));
console.log(`Collision broad phase: ${probes.length} identical results, baseline ${baseline.toFixed(1)} ms, cached ${optimized.toFixed(1)} ms`);
console.log('Adaptive quality, resolution caps, hysteresis and collision equivalence passed.');
