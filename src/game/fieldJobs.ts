import type { SideQuest } from '../types/simulation';

type Point = { x: number; y: number };
type Driver = Point & { inVehicleId?: string | null };
type Ride = { id: string; speed: number };
export type Job = NonNullable<SideQuest['job']>;
export type Progress = {
  id: string;
  loaded?: string;
  leg: number;
  distance: number;
  done?: boolean;
  waiting?: number;
  reverse?: boolean;
};
export const beginJob = (id: string): Progress => ({ id, leg: 0, distance: 0 });

// Keep transfer points at the curb, outside building footprints.
const depots = [
  { x: 580, y: 936, label: 'Harbor Ave' },
  { x: 1840, y: 388, label: 'Palm Arcade' },
  { x: 2505, y: 1440, label: 'Police Plaza' },
  { x: 1210, y: 1856, label: 'Cinema Row' },
];
export function planJob(key: string, dest: Point): Job | undefined {
  const sorted = [...depots].sort(
    (a, b) => Math.hypot(b.x - dest.x, b.y - dest.y) - Math.hypot(a.x - dest.x, a.y - dest.y),
  );
  if (key.startsWith('delivery-')) return { kind: 'cargo', stops: [sorted[0]] };
  if (key.startsWith('relay-')) return { kind: 'relay', stops: sorted.slice(0, 2) };
  if (!key.startsWith('chase-')) return;
  const kind = /sedan|blueprint|coupe/.test(key) ? 'sedan' : 'runner';
  // A closed city block follows the avenue and boulevard grid in cityLayout.
  const xs = [585, 1210, 1840, 2505, 3120],
    ys = [325, 870, 1385, 1910];
  const block = (lines: number[], v: number) => Math.max(0, lines.findIndex((n) => n > v) - 1);
  const i = dest.x >= 3120 ? 3 : block(xs, dest.x),
    j = dest.y >= 1910 ? 2 : block(ys, dest.y);
  const inset = kind === 'runner' ? 62 : 29;
  const l = xs[i] + inset,
    r = xs[i + 1] - inset,
    t = ys[j] + inset,
    b = ys[j + 1] - inset;
  const stops = [
    { x: l, y: t },
    { x: r, y: t },
    { x: r, y: b },
    { x: l, y: b },
  ].map((p) => ({ ...p, label: 'Intercept' }));
  const first = stops.reduce(
    (a, p, k) =>
      Math.hypot(p.x - dest.x, p.y - dest.y) < Math.hypot(stops[a].x - dest.x, stops[a].y - dest.y) ? k : a,
    0,
  );
  return { kind, stops: [...stops.slice(first), ...stops.slice(0, first)] };
}

export function jobFrame(q: SideQuest, s: Progress, p: Driver, ride: Ride | undefined, dt: number) {
  const job = q.job!;
  const { kind, stops } = job;
  const driving = !!ride && ride.id === p.inVehicleId;
  const stopped = driving && Math.abs(ride!.speed) < 14;
  let x = q.targetX,
    y = q.targetY,
    yaw = 0,
    action = '',
    hint = '',
    range = 95,
    allowed = false;
  if (kind === 'cargo' || kind === 'relay') {
    const stop = stops[s.leg];
    if (stop) ({ x, y } = stop);
    const cargo = kind === 'cargo';
    const correct = !s.loaded || ride?.id === s.loaded;
    action = cargo ? (stop ? 'Load parcel' : 'Deliver parcel') : stop ? 'Scan checkpoint' : 'Finish relay';
    allowed = stopped && correct;
    hint = !correct
      ? 'Return to loaded vehicle'
      : !driving
        ? 'Get a car or bike'
        : stop
          ? (cargo ? 'Load at ' : 'Scan ' + (s.leg + 1) + '/2 · ') + stop.label
          : 'Drop at ' + q.targetLabel;
    if (!cargo && !stop && driving) hint = 'Finish at ' + q.targetLabel;
    if (driving && correct && !stopped && Math.hypot(p.x - x, p.y - y) < range)
      hint = 'Slow down · ' + hint;
  } else {
    const car = kind === 'sedan';
    const bend = car ? 55 : 18;
    s.distance += dt * (car ? 158 : 51) * (s.reverse ? -1 : 1);
    if (s.distance < 0) {
      s.leg = (s.leg + stops.length - 1) % stops.length;
      const a = stops[s.leg],
        b = stops[(s.leg + 1) % stops.length];
      s.distance += Math.hypot(b.x - a.x, b.y - a.y) - 2 * bend + (bend * Math.PI) / 2;
    }
    for (;;) {
      const a = stops[s.leg],
        b = stops[(s.leg + 1) % stops.length];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy);
      // Tangent quarter-circles keep heading and speed continuous at intersections.
      const straight = len - 2 * bend,
        arc = (bend * Math.PI) / 2,
        ux = dx / len,
        uy = dy / len;
      if (s.distance < straight) {
        x = a.x + ux * (bend + s.distance);
        y = a.y + uy * (bend + s.distance);
        yaw = Math.atan2(dx, dy);
        break;
      }
      if (s.distance < straight + arc) {
        const angle = (s.distance - straight) / bend;
        const along = bend * (Math.sin(angle) - 1),
          across = bend * (1 - Math.cos(angle));
        x = b.x + ux * along - uy * across;
        y = b.y + uy * along + ux * across;
        yaw = Math.atan2(dx, dy) - angle;
        break;
      }
      s.distance -= straight + arc;
      s.leg = (s.leg + 1) % stops.length;
    }
    if (s.reverse) yaw += Math.PI;
    range = car ? 80 : 40;
    allowed = car ? driving : !p.inVehicleId;
    action = car ? 'Intercept sedan' : 'Detain runner';
    hint = car
      ? driving
        ? 'Close to 8 m · intercept'
        : 'Get a car or bike'
      : allowed
        ? 'Close to 4 m · detain'
        : 'Dismount to detain';
  }
  const ready =
    allowed &&
    Math.hypot(p.x - x, p.y - y) < range &&
    !s.done &&
    s.id === q.id &&
    q.status === 'active' &&
    (!q.expiresAt || q.expiresAt > Date.now());
  return { x, y, yaw, hint, action, ready };
}

export function interactJob(q: SideQuest, s: Progress, p: Driver, ride?: Ride) {
  if (!jobFrame(q, s, p, ride, 0).ready) return false;
  const { kind, stops } = q.job!;
  if ((kind === 'cargo' || kind === 'relay') && s.leg < stops.length) {
    if (kind === 'cargo') s.loaded = ride!.id;
    s.leg++;
    return false;
  }
  s.done = true;
  return true;
}
