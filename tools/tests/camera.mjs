import assert from 'node:assert/strict';
import {
  CLOSE_CHASE_DISTANCE, CLOSE_CHASE_HEIGHT, WALK_FOCUS_HEIGHT, createCameraPointerGesture, behindYaw, cameraClearance, cameraElevation, createFollowCamera, orbitCamera, recenterFollowCamera,
  updateCameraClearance, updateFollowCamera, walkInput, wrapAngle,
} from '../../src/game/followCamera.ts';

let checks = 0;
assert(CLOSE_CHASE_DISTANCE < 6.5 && CLOSE_CHASE_HEIGHT < 3);
const check = (condition, label) => { assert.ok(condition, label); checks++; };
const close = (a, b, eps = .001) => Math.abs(a - b) < eps;
const angleClose = (a, b, eps = .01) => close(wrapAngle(a - b), 0, eps);
const defaults = { heading: 0, moved: true, subject: 'walk', driving: false,
  signedSpeed: 0, speedRatio: 0, mode: 'chase', zoom: CLOSE_CHASE_DISTANCE, manualOrbit: false, now: 0, dt: 1 / 60 };
const tick = (s, opts = {}) => updateFollowCamera(s, { ...defaults, ...opts });
const settle = (s, opts = {}, frames = 180) => {
  for (let i = 0; i < frames; i++) tick(s, { now: 2000 + i * 1000 / 60, ...opts });
};

for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2, .7, -2.1]) {
  const s = createFollowCamera(heading);
  check(close(Math.sin(s.yaw), -Math.cos(heading)), 'behind X');
  check(close(Math.cos(s.yaw), -Math.sin(heading)), 'behind Z');
  const w = walkInput(s, true, false, false, false, false);
  check(close(w.vx, Math.cos(heading)) && close(w.vy, Math.sin(heading)), 'W forward');
}
for (const dt of [1/120, 1/60, 1/30, .05]) {
  for (const angle of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const s = createFollowCamera(0);
    let previous = s.yaw;
    for (let i = 0; i < Math.ceil(3/dt); i++) {
      tick(s, { heading: angle, dt, now: 2000 + i * dt * 1000 });
      check(Math.abs(wrapAngle(s.yaw - previous)) <= 5 * dt + 1e-9, 'bounded angular velocity');
      check(close(s.distance, CLOSE_CHASE_DISTANCE), 'orbit radius stable during turn');
      previous = s.yaw;
    }
    check(angleClose(s.yaw, behindYaw(angle)), 'converges to turn');
  }
}
{
  const s = createFollowCamera(-Math.PI / 2 - 3.1);
  const initial = s.yaw;
  tick(s, { heading: -Math.PI / 2 + 3.1 });
  check(wrapAngle(s.yaw - initial) > 0, 'takes shortest route across angle wrap');
}
for (const keys of [[false, false, true, false], [false, true, false, false],
  [false, false, false, true], [true, false, true, false]]) {
  const s = createFollowCamera(0);
  const initial = walkInput(s, ...keys, false);
  for (let i = 0; i < 240; i++) {
    const v = walkInput(s, ...keys, false);
    check(close(initial.vx, v.vx) && close(initial.vy, v.vy), 'held input keeps bearing');
    tick(s, { heading: Math.atan2(v.vy, v.vx), now: i * 1000 / 60 });
  }
  walkInput(s, false, false, false, false, false);
  const w = walkInput(s, true, false, false, false, false);
  check(angleClose(Math.atan2(w.vy, w.vx), Math.atan2(initial.vy, initial.vx)), 'released input uses aligned camera');
}
{
  const s = createFollowCamera(0);
  orbitCamera(s, .8, 0);
  settle(s, { moved: false });
  check(angleClose(s.yaw, behindYaw(0) + .8), 'manual orbit persists while idle');
  tick(s, { now: 500, manualOrbit: true, heading: Math.PI });
  check(angleClose(s.targetYaw, behindYaw(0) + .8), 'manual orbit takes priority');
  settle(s, { heading: Math.PI });
  check(angleClose(s.yaw, behindYaw(Math.PI)), 'auto resumes on movement');
  recenterFollowCamera(s, Math.PI / 2);
  settle(s, { moved: false, heading: Math.PI / 2 });
  check(angleClose(s.yaw, behindYaw(Math.PI / 2)), 'fast travel recenters even while idle');
}
{
  const s = createFollowCamera(0);
  const car = { subject: 'car-1', driving: true, heading: Math.PI / 2, signedSpeed: 100, speedRatio: .6 };
  settle(s, car);
  check(angleClose(s.yaw, behindYaw(car.heading)), 'driving follows actual heading');
  check(s.distance > 9 && s.lead > 2.5, 'speed dependent zoom and lead');
  settle(s, { ...car, heading: 2 });
  check(angleClose(s.yaw, behindYaw(2)), 'follows vehicle steering');
  settle(s, { ...car, signedSpeed: -70 });
  check(s.reverse && angleClose(s.yaw, behindYaw(car.heading + Math.PI)), 'reverse follows travel direction');
  settle(s, { ...car, signedSpeed: 2, moved: false });
  check(s.reverse && angleClose(s.yaw, behindYaw(car.heading + Math.PI)), 'stopped car keeps reverse view');
  settle(s, { ...car, signedSpeed: 100, mode: 'aerial' });
  check(!s.reverse && angleClose(s.yaw, behindYaw(car.heading)) && s.height > 28, 'aerial follows forward driving');
  settle(s, { heading: -1, moved: false });
  check(angleClose(s.yaw, behindYaw(-1)) && !s.reverse && close(s.distance, CLOSE_CHASE_DISTANCE), 'exit recenters to walking view');
}
{
  const s = createFollowCamera(0);
  const from = { x: 0, y: 1.7, z: 0 }, to = { x: 10, y: 7.6, z: 0 };
  const near = { min: { x: 3, y: 0, z: -2 }, max: { x: 5, y: 15, z: 2 } };
  const far = { min: { x: 6, y: 0, z: -2 }, max: { x: 8, y: 15, z: 2 } };
  const off = { min: { x: 3, y: 0, z: 2 }, max: { x: 5, y: 15, z: 4 } };
  const low = { min: { x: 3, y: 0, z: -1 }, max: { x: 5, y: 1, z: 1 } };
  check(cameraClearance(from, to, [off, low]) === 1, 'clear / over low obstacle');
  const clipped = cameraClearance(from, to, [far, near]);
  check(clipped < .3 && clipped > .2, 'nearest obstacle wins');
  check(updateCameraClearance(s, clipped, 1/60) === clipped, 'immediate collision avoidance');
  const recover = updateCameraClearance(s, 1, 1/60);
  check(recover > clipped && recover < 1, 'smooth recovery');
  for(let i=0; i<180; i++) updateCameraClearance(s, 1, 1/60);
  check(close(s.clearance, 1), 'restores normal view');
  check(close(cameraElevation(WALK_FOCUS_HEIGHT, CLOSE_CHASE_HEIGHT, 1), CLOSE_CHASE_HEIGHT), 'normal elevation in open streets');
  check(cameraElevation(WALK_FOCUS_HEIGHT, CLOSE_CHASE_HEIGHT, .025) > 2.5, 'close wall lifts camera above player');
  check(cameraElevation(1.2, 3.1, .025) > 2.5, 'close wall lifts camera above car');
}
console.log(`PASS: ${checks} camera assertions (follow, input, orbit, driving, aerial, occlusion)`);

{
  const g=createCameraPointerGesture();
  assert.equal(g.end(1,10,10),null,'UI release without canvas press cannot trigger action');
  assert(g.begin(1,0,10,10));assert.equal(g.move(1,12,12),null);
  assert.equal(g.end(1,12,12),'click');
  assert(g.begin(2,0,10,10));
  assert.equal(g.move(99,100,100),null);
  assert.deepEqual(g.move(2,42,20),{dx:32,dy:10});
  assert(g.dragging);assert.equal(g.end(2,42,20),'drag');
  assert.equal(g.end(2,42,20),null);
  assert(g.begin(3,2,10,10));assert(g.dragging);assert.equal(g.cancel(3),true);
  const s=createFollowCamera(0);
  orbitCamera(s,.7,100,.3);settle(s,{moved:false});
  assert(s.height>CLOSE_CHASE_HEIGHT+1);
  orbitCamera(s,0,1000,-20);settle(s,{moved:false});
  assert(s.height>WALK_FOCUS_HEIGHT&&s.height<CLOSE_CHASE_HEIGHT);
  recenterFollowCamera(s,0);settle(s,{moved:false});assert(close(s.height,CLOSE_CHASE_HEIGHT));
  console.log('PASS: left/right drag vs click, unrelated pointers, pitch adjustment and recenter.');
}
