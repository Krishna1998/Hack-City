import assert from 'node:assert/strict';
import {createRenderQuality,createFramePacer,parseGraphicsMode,renderPixelRatio,RENDER_TIERS} from '../../src/game/renderQuality.ts';
const q=createRenderQuality(false,false);
assert.equal(q.tier,2);
assert(q.sample(40,1000));assert.equal(q.tier,3);
assert(!q.sample(30,1500));assert(q.sample(30,2000));assert.equal(q.tier,4);
for(let i=1;i<=44;i++)q.sample(60,2000+i*1000);
assert.equal(q.tier,4,'do not bounce back into a slow profile');
assert(q.sample(60,47000));assert.equal(q.tier,3);
assert(q.setMode('high',48000));assert.equal(q.tier,0);
assert(!q.sample(12,49000),'explicit high override stays high');
assert(q.setMode('smooth',50000));assert.equal(q.tier,3);
assert(q.sample(32,51000));assert.equal(q.tier,4);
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
for(const refresh of [30,60,75,90,120,144,165,240]){
  const pacer=createFramePacer();let frames=0;
  for(let i=0;i<refresh*10;i++)if(pacer.shouldRender(i*1000/refresh))frames++;
  assert(Math.abs(frames/10-Math.min(refresh,60))<=1,`refresh ${refresh} rendered ${frames/10}`);
  pacer.reset();assert(pacer.shouldRender(100000));
  console.log(`${refresh}Hz display: ${frames/10} paced FPS (simulated clocks)`);
}
console.log('Adaptive budgets, downgrade/upgrade hysteresis, high override, and frame pacing passed.');
