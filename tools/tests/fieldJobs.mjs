import assert from 'node:assert/strict';
import { beginJob, interactJob, jobFrame } from '../../src/game/fieldJobs.ts';
import { generateAutomaticSideQuest } from '../../src/game/autoSideQuests.ts';
import { createCollisionWorld, vehicleShape, circle } from '../../src/game/collision.ts';
import { buildBikeVisual } from '../../src/game/bikeVisuals.ts';
import { Texture, Box3 } from 'three';
const world = createCollisionWorld();
const canPark = (x, y) => {
  for (let dx = -80; dx <= 80; dx += 10)
    for (let dy = -80; dy <= 80; dy += 10) {
      if (Math.hypot(dx, dy) > 85) continue;
      for (const angle of [0, Math.PI / 2])
        if (!world.blocked(vehicleShape({ x: x + dx, y: y + dy, angle }))) return { x: x + dx, y: y + dy };
    }
};
const ride = { id: 'bike', speed: 0 },
  other = { id: 'car', speed: 0 };
for (const [jobKind, count] of Object.entries({ cargo: 8, runner: 3, sedan: 3, relay: 3 })) {
  const existingQuests = [];
  for (let i = 0; i < count; i++) {
    const { quest: q } = generateAutomaticSideQuest({
      jobKind,
      existingQuests,
      cityTime: '12:10',
      weather: 'Clear Night',
      cityEvent: 'Quiet Night',
    });
    assert.equal(q.job.kind, jobKind);
    existingQuests.push(q);
    const state = beginJob(q.id),
      p = { x: q.targetX, y: q.targetY };
    const test = (r) => interactJob(q, state, { ...p, inVehicleId: r?.id }, r);
    assert.equal(test(), false);
    if (jobKind === 'cargo' || jobKind === 'relay') {
      assert.equal(test(ride), false);
      assert.equal(state.leg, 0);
      for (const [leg, stop] of q.job.stops.entries()) {
        const parking = canPark(stop.x, stop.y);
        assert.ok(parking, stop.label);
        Object.assign(p, parking);
        assert.equal(test(), false);
        assert.equal(test({ ...ride, speed: -100 }), false);
        assert.equal(state.leg, leg);
        assert.equal(test(ride), false);
        assert.equal(state.leg, leg + 1);
      }
      const parking = canPark(q.targetX, q.targetY);
      assert.ok(parking, q.targetLabel);
      Object.assign(p, parking);
      if (jobKind === 'cargo') assert.equal(test(other), false);
      assert.equal(test(), false);
      assert.equal(test(ride), true);
      assert.equal(test(ride), false);
    } else {
      const runner = jobKind === 'runner';
      for (let j = 0; j < 1100; j++) {
        const f = jobFrame(q, state, p, undefined, 0.05);
        const shape = runner
          ? circle(f.x, f.y, 7)
          : vehicleShape({ x: f.x, y: f.y, angle: Math.PI / 2 - f.yaw });
        assert.ok(!world.blocked(shape), q.title + ' blocked at ' + f.x + ', ' + f.y);
        p.x = f.x;
        p.y = f.y;
      }
      assert.equal(test(runner ? ride : undefined), false);
      const required = runner ? undefined : ride;
      q.expiresAt = 1;
      assert.equal(test(required), false);
      q.expiresAt = Date.now() + 5000;
      assert.equal(test(required), true);
      assert.equal(test(required), false);
    }
  }
}
for (const style of ['sportbike', 'cruiser', 'scooter', 'dirtbike', 'caferacer']) {
  for (const far of [false, true]) {
    const rig = buildBikeVisual(
      { style, bodyHex: '#2156ac', accentHex: '#ff6425', shadowTex: new Texture() },
      undefined,
      far,
    );
    assert.ok(Number.isFinite(new Box3().setFromObject(rig.group).max.y));
    if (!far) assert.equal(rig.wheels.length, 2);
  }
}
console.log(
  'PASS: field jobs, reachable stops, pursuit routes, vehicle checks, expiry, duplicate claims and five bike styles at both detail levels.',
);
