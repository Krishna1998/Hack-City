// Only actual contact with a person or a police vehicle creates a police case.
// Public city events remain separate from player crimes.
export function isPoliceCollisionIncident(kind: string): boolean {
  return kind === 'civilian_collision' || kind === 'npc_collision' || kind === 'officer_collision';
}

/** A genuine collision adds exactly one star, never a minimum 2/4-star penalty. */
export function collisionWantedLevel(current: number, kind: string, max = 5): number {
  const stars = Number.isFinite(current) ? Math.max(0,Math.min(max,Math.floor(current))) : 0;
  return isPoliceCollisionIncident(kind) ? Math.min(max,stars+1) : stars;
}

// Heading-relative walking: use the same held-input steering idea as driving.
// A/D turn in place, W/S walk along the current facing, and W+A/D trace a curve.
export function steerWalkInput(heading: number, up: boolean, down: boolean,
  left: boolean, right: boolean, dt: number) {
  const turn = (Number(right) - Number(left)) * 2.6 * Math.max(0, dt);
  const angle = Math.atan2(Math.sin(heading + turn), Math.cos(heading + turn));
  const throttle = Number(up) - Number(down);
  return { angle, vx: Math.cos(angle) * throttle, vy: Math.sin(angle) * throttle };
}
