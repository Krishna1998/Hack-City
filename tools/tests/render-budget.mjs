import assert from 'node:assert/strict';
import {createRenderQuality,createFramePacer,parseGraphicsMode,renderPixelRatio,renderFogRange,RENDER_TIERS} from '../../src/game/renderQuality.ts';
const q=createRenderQuality(false,false);
assert.equal(q.tier,1);
assert(!q.sample(15,1000),'one short stutter must not degrade imagery');
assert(!q.sample(60,2000));
assert(!q.sample(40,3000));assert(!q.sample(40,4000));assert(q.sample(40,5000));assert.equal(q.tier,2);
assert(!q.sample(30,6000));assert(!q.sample(30,7000));assert(q.sample(30,8000));assert.equal(q.tier,3);
for(let i=1;i<=29;i++)assert(!q.sample(10,8000+i*1000),'hardware GPU must never enter software fallback');
for(let i=1;i<=30;i++)q.sample(60,37000+i*1000);
assert.equal(q.tier,1,'recover detail after sustained good FPS');
assert(q.setMode('high',68000));assert.equal(q.tier,0);
assert(!q.sample(12,69000),'explicit high override stays high');
assert(q.setMode('smooth',70000));assert.equal(q.tier,2);
assert(!q.sample(32,71000));assert(!q.sample(32,72000));assert(q.sample(32,73000));assert.equal(q.tier,3);
assert.equal(createRenderQuality(true,false).tier,2);
const software=createRenderQuality(true,true,'high');
assert.equal(software.tier,4);assert(!software.sample(60,100000));
assert.equal(parseGraphicsMode('invalid'),'auto');
assert.equal(parseGraphicsMode('smooth'),'smooth');
for(let i=0;i<RENDER_TIERS.length;i++){
  for(const [w,h,d] of [[1920,1080,1],[3840,2160,3],[390,800,3],[200,200,1]]) {
    const ratio=renderPixelRatio(i,w,h,d);
    assert(ratio<=RENDER_TIERS[i].dpr);assert(w*h*ratio*ratio<=RENDER_TIERS[i].pixels+1);
  }
  if(i>0){assert(RENDER_TIERS[i].pixels<RENDER_TIERS[i-1].pixels);assert(RENDER_TIERS[i].rain<RENDER_TIERS[i-1].rain);}
}
// Even after prolonged lag, a normal 1080p hardware viewport stays close to native.
for(let i=0;i<4;i++){
  const dpr=renderPixelRatio(i,1920,1080,1);
  assert(dpr>=.9,`tier ${i} is too blurry on 1080p: ${dpr}`);
  for(const weather of [.68,1,1.25,1.45,2]){
    const fog=renderFogRange(i,weather);
    assert(fog.near>=90,'street-level geometry must remain clear');
    assert(fog.far>fog.near&&fog.far<=RENDER_TIERS[i].far);
  }
}
assert.equal(renderPixelRatio(2,1920,1080,1),1,'Smooth HD renders full HD at standard DPR');
console.log('Hardware 1080p clarity floor, distance-only fog and graphics recovery passed.');
for(const refresh of [30,60,75,90,120,144,165,240]){
  const pacer=createFramePacer();let frames=0;
  for(let i=0;i<refresh*10;i++)if(pacer.shouldRender(i*1000/refresh))frames++;
  assert(Math.abs(frames/10-Math.min(refresh,60))<=1,`refresh ${refresh} rendered ${frames/10}`);
  pacer.reset();assert(pacer.shouldRender(100000));
  console.log(`${refresh}Hz display: ${frames/10} paced FPS (simulated clocks)`);
}
console.log('Adaptive budgets, downgrade/upgrade hysteresis, high override, and frame pacing passed.');
