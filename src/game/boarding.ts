import { MathUtils } from 'three';
import type { CharacterRig, VehicleRig } from './models3d';
import type { ParkedVehicle } from './cityLayout';
import { ROAD_RECTS } from './cityLayout';
import { clearSegment, planWalk, type Point, type VehiclePose } from './collision';

export const localPoint = (car: VehiclePose, x: number, z: number): Point => ({
  x: car.x + x * Math.sin(car.angle) + z * Math.cos(car.angle),
  y: car.y - x * Math.cos(car.angle) + z * Math.sin(car.angle),
});
export type Access = { side: number; stand: Point; stepOut: Point; path: Point[] };
export type Transfer = Access & {
  car: ParkedVehicle;
  rig: VehicleRig;
  exit: boolean;
  time: number;
  driver?: CharacterRig;
};

export function chooseDoor(
  car: VehiclePose,
  from: Point,
  exit: boolean,
  occupied: boolean,
  blocked: (p: Point) => boolean,
  passage: (p: Point) => boolean,
  seat = 1,
): Access | null {
  const near = exit
    ? seat
    : (from.x - car.x) * Math.sin(car.angle) - (from.y - car.y) * Math.cos(car.angle) >= 0
      ? 1
      : -1;
  for (const side of [near, -near]) {
    const stand = localPoint(car, side * 18, -6);
    if (blocked(stand) || !clearSegment(car, stand, passage)) continue;
    // Check the door sweep and leave room for a departing driver behind the passenger.
    const tip = localPoint(car, side * 22, 2);
    if (passage(tip) || !clearSegment(stand, tip, passage)) continue;
    const stepOut = localPoint(car, side * 22, -24);
    const wait = occupied ? localPoint(car, side * 29, 3) : stand;
    if (
      occupied &&
      (blocked(wait) ||
        blocked(stepOut) ||
        !clearSegment(stand, stepOut, blocked) ||
        !clearSegment(wait, stand, blocked))
    )
      continue;
    const path = exit ? [] : clearSegment(from, wait, blocked) ? [wait] : planWalk(from, wait, blocked);
    if (!path || (!exit && !path.length)) continue;
    return { side, stand, stepOut, path };
  }
  return null;
}
export const ease = (t: number) => MathUtils.smoothstep(t, 0, 1);
export function timing(t: number, exit: boolean, occupied: boolean) {
  const start = 0.46 + (occupied ? 1.28 : 0);
  const progress = ease((t - start) / 0.94);
  const close = ease((t - start - 0.97) / 0.42);
  return {
    open: ease(t / 0.44) * (1 - close),
    sit: exit ? 1 - progress : progress,
    depart: ease((t - 0.4) / 0.79),
    away: ease((t - 1.18) / 0.58),
    done: close >= 1,
  };
}

// The same rig moves from pavement to seat. Lower the hips, duck under the
// roof rail, bring the outside knee through last and settle at the wheel.
export function seatPose(
  r: CharacterRig,
  car: VehiclePose & { id: string },
  side: number,
  sit: number,
  reach = 0,
  driverSide = side,
) {
  const low = !car.id.startsWith('traffic-') && !car.id.startsWith('hcpd-');
  const dip = Math.sin(Math.PI * sit);
  const z = -6 + sit * 4.9;
  const pos = localPoint(car, MathUtils.lerp(side * 18, driverSide * 4.07, sit), z);
  r.group.visible = true;
  r.group.position.set(pos.x / 10, 0, pos.y / 10);
  r.group.rotation.set(0, Math.PI / 2 - car.angle - side * 1.33 * (1 - sit), 0);
  if (r.ringMesh) r.ringMesh.visible = false;
  const hip = 0.84 - 0.364 * sit - 0.029 * dip;
  r.torso.position.set(0, hip, 0);
  r.torso.rotation.set(0.61 * dip - 0.12 * sit, -side * 0.25 * dip, -side * 0.16 * dip);
  r.torso.scale.y = 1 - sit * (low ? 0.205 : 0.095);
  r.head.rotation.set(-0.28 * dip + 0.1 * sit, side * 0.31 * dip, 0);
  for (const sign of [-1, 1]) {
    const left = sign < 0,
      leg = left ? r.leftLeg : r.rightLeg,
      knee = left ? r.leftKnee : r.rightKnee;
    const ankle = left ? r.leftAnkle : r.rightAnkle;
    const arm = left ? r.leftArm : r.rightArm,
      elbow = left ? r.leftElbow : r.rightElbow;
    const lift = MathUtils.clamp(sit - sign * side * 0.18 * dip, 0, 1);
    leg.position.y = hip;
    // Maintain ground clearance while loading weight onto the outside foot.
    const fold = 0.66 * dip;
    leg.rotation.set(-1.47 * lift - fold, sign * 0.17 * dip, sign * 0.09 * sit);
    knee.rotation.set(1.23 * lift + fold * 1.44, 0, 0);
    ankle.rotation.set(0.22 * lift, 0, 0);
    const pull = side === sign ? reach : 0;
    arm.rotation.set(-0.89 * sit - 0.45 * dip - 0.73 * pull, sign * 0.12 * pull, sign * (0.13 + 0.4 * pull));
    elbow.rotation.set(-0.19 - 0.56 * sit - 0.4 * dip - 0.28 * pull, 0, 0);
    (left ? r.leftWrist : r.rightWrist).rotation.set(0.11 * sit, sign * 0.08, 0);
  }
  return pos;
}

// Test the complete sweep before moving a bike out of a traffic lane.
export function curbSpot(car: VehiclePose, blocked: (v: VehiclePose) => boolean) {
  const options: VehiclePose[] = [];
  for (const road of ROAD_RECTS) {
    const horizontal = road.w > road.h;
    const along = horizontal ? car.x : car.y;
    if (along < 0 || along > (horizontal ? road.w : road.h)) continue;
    const angle = horizontal
      ? Math.cos(car.angle) < 0
        ? Math.PI
        : 0
      : Math.sin(car.angle) < 0
        ? -Math.PI / 2
        : Math.PI / 2;
    for (const edge of [-9, (horizontal ? road.h : road.w) + 9]) {
      for (const shift of [0, 18, -18, 37, -37, 65, -65, 95, -95, 120, -120]) {
        const x = horizontal ? along + shift : road.x + edge,
          y = horizontal ? road.y + edge : along + shift;
        if (Math.hypot(x - car.x, y - car.y) > 160) continue;
        if (
          ROAD_RECTS.some(
            (r) => r !== road && x > r.x - 18 && x < r.x + r.w + 18 && y > r.y - 18 && y < r.y + r.h + 18,
          )
        )
          continue;
        options.push({
          x,
          y,
          angle: car.angle + Math.atan2(Math.sin(angle - car.angle), Math.cos(angle - car.angle)),
        });
      }
    }
  }
  options.sort((a, b) => Math.hypot(a.x - car.x, a.y - car.y) - Math.hypot(b.x - car.x, b.y - car.y));
  return options.find((v) => {
    const steps = Math.ceil(Math.hypot(v.x - car.x, v.y - car.y) / 2) + 12;
    for (let i = steps; i > 0; i--) if (blocked(bikePose(car, v, i / steps))) return false;
    return true;
  });
}
export function bikePose(a: VehiclePose, b: VehiclePose, t: number) {
  return {
    x: MathUtils.lerp(a.x, b.x, t),
    y: MathUtils.lerp(a.y, b.y, t),
    angle: MathUtils.lerp(a.angle, b.angle, t),
  };
}
