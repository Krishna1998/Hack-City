import { buildBikeVisual } from '../../src/game/bikeVisuals.ts';
import { buildVehicleVisual } from '../../src/game/vehicleVisuals.ts';
import assert from 'node:assert/strict';
import { Texture, SkinnedMesh, Vector3 } from 'three';
import { createCharacterModel } from '../../src/game/models3d.ts';
import { batchRigidMeshes, rigControls } from '../../src/game/renderOptimizations.ts';
import { animateHumanElbows } from '../../src/game/humanMotion.ts';
import { chooseDoor, timing, seatPose, curbSpot, localPoint } from '../../src/game/boarding.ts';
import {
  circle,
  box,
  createCollisionWorld,
  moveWalker,
  overlaps,
  PLAYER_RADIUS,
  vehicleShape,
} from '../../src/game/collision.ts';
import { INITIAL_VEHICLES, ROAD_RECTS } from '../../src/game/cityLayout.ts';

const world = createCollisionWorld(),
  shadowTex = new Texture();
const player = createCharacterModel('player', shadowTex);
const citizen = createCharacterModel('citizen', shadowTex);
const bikes = INITIAL_VEHICLES.filter((v) => v.kind === 'bike');
assert.equal(bikes.length, 8);
for (const v of bikes) {
  const body = vehicleShape(v, false, 'bike');
  assert(!world.blocked(body));
  assert(!ROAD_RECTS.some((r) => overlaps(body, box(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2))), v.id);
  const visual = buildBikeVisual({
    style: v.bikeStyle,
    bodyHex: v.bodyColor,
    accentHex: v.stripeColor,
    shadowTex,
  });
  batchRigidMeshes(visual.group, rigControls(visual), new Set());
  visual.updateRider(2.3);
}
const bike = { x: 570, y: 1030, angle: -Math.PI / 2 };
const park = curbSpot(bike, (v) => world.blocked(vehicleShape(v, false, 'bike')));
assert(park && Math.abs(park.x - 500) < 14);
assert(!curbSpot(bike, () => true));
const wall = box(110, 100, 10, 50);
const step = moveWalker({ x: 60, y: 100 }, 80, 0, (p) => overlaps(circle(p.x, p.y, PLAYER_RADIUS), wall));
assert(step.hit && Math.abs(100 - step.x - PLAYER_RADIUS) < 0.09);
for (const car of [
  ...INITIAL_VEHICLES.filter((v) => v.kind !== 'bike'),
  { id: 'traffic-8', x: 1100, y: 1848, angle: 0 },
  { id: 'hcpd-pursuit-1', x: 1300, y: 320, angle: 1.2 },
]) {
  const visual = buildVehicleVisual({
    bodyHex: '#4479af',
    accentHex: '#fff',
    shadowTex,
    isSports: !!car.name,
    isPolice: car.id.startsWith('hcpd'),
  });
  batchRigidMeshes(visual.group, rigControls(visual), new Set());
  assert.equal(visual.doors.length, 2);
  for (const side of [-1, 1]) {
    const walk = (p) => overlaps(circle(p.x, p.y, PLAYER_RADIUS), vehicleShape(car));
    const start = localPoint(car, side * 30, 0);
    const access = chooseDoor(car, start, false, true, walk, () => false);
    assert.equal(access.side, side);
    const door = visual.doors[side < 0 ? 0 : 1];
    const corner = () => door.localToWorld(new Vector3(0, 0, -1.3));
    const closed = corner();
    for (const exit of [false, true]) {
      for (let k = 0; k <= 240; k++) {
        const frame = timing(k / 60, exit, !exit);
        door.rotation.y = -side * 1.17 * frame.open;
        if (k === 36) assert(corner().distanceTo(closed) > 1);
        if (!exit && frame.depart < 1) assert.equal(frame.sit, 0);
        if (frame.sit > 0 && frame.sit < 1) assert.equal(frame.open, 1);
        seatPose(player, car, side, frame.sit);
        if (!exit) seatPose(citizen, car, side, 1 - frame.depart);
      }
      assert(corner().distanceTo(closed) < 1e-6);
      assert.equal(timing(4, exit, !exit).done, true);
    }
  }
  assert.equal(
    chooseDoor(
      car,
      car,
      true,
      false,
      () => true,
      () => true,
    ),
    null,
  );
}
for (const actor of [player, citizen]) {
  const body = actor.group.children.find((o) => o instanceof SkinnedMesh);
  const wrist = body.skeleton.bones.indexOf(actor.rightWrist);
  const geo = body.geometry;
  let index = -1;
  for (let i = 0; i < geo.attributes.position.count; i++)
    if (geo.attributes.skinIndex.getZ(i) === wrist && geo.attributes.skinWeight.getZ(i) > 0.95) {
      index = i;
      break;
    }
  assert(index >= 0);
  actor.group.updateMatrixWorld(true);
  const before = body.getVertexPosition(index, new Vector3());
  for (let i = 0; i < 30; i++) animateHumanElbows(actor, i * 0.1, 0.2, false, 1 / 60, true, i / 60);
  actor.group.updateMatrixWorld(true);
  assert(before.distanceTo(body.getVertexPosition(index, new Vector3())) > 0.01);
}
console.log(
  'PASS: 8 curbside bikes, hand skinning, approach distance, occupied handoff, door clearance, seats and exits for six sports cars, sedan and patrol.',
);
