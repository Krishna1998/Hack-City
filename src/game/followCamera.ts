// Camera motion is independent of the physics tick and uses radians / world metres.
export interface FollowCamera {
  yaw: number;
  targetYaw: number;
  pitchOffset: number;
  manualUntil: number;
  inputSignature: number;
  inputYaw: number;
  subject: string;
  reverse: boolean;
  distance: number;
  height: number;
  lead: number;
  clearance: number;
}

export interface CameraPoint { x: number; y: number; z: number }
export interface CameraObstacle { min: CameraPoint; max: CameraPoint }

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const behindYaw = (heading: number) => wrapAngle(-Math.PI / 2 - heading);
const damp = (a: number, b: number, rate: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-rate * dt));

export const CLOSE_CHASE_DISTANCE = 5.8;
export const CLOSE_CHASE_HEIGHT = 2.65;
export const WALK_FOCUS_HEIGHT = 1.22;
export function createFollowCamera(heading: number, zoom = CLOSE_CHASE_DISTANCE): FollowCamera {
  const yaw = behindYaw(heading);
  return {
    yaw, targetYaw: yaw, pitchOffset: 0, manualUntil: 0, inputSignature: 0, inputYaw: yaw,
    subject: 'walk', reverse: false, distance: zoom, height: CLOSE_CHASE_HEIGHT, lead: .8,
    clearance: 1,
  };
}

export function recenterFollowCamera(state: FollowCamera, heading: number) {
  state.targetYaw = behindYaw(heading);
  state.pitchOffset = 0;
  state.manualUntil = 0;
  state.inputSignature = 0;
  state.reverse = false;
}

export function orbitCamera(state: FollowCamera, delta: number, now: number, pitchDelta = 0) {
  state.targetYaw = wrapAngle(state.targetYaw + delta);
  state.pitchOffset = Math.max(-.55,Math.min(.75,state.pitchOffset+pitchDelta));
  state.manualUntil = now + 2000;
}

// Keep a held directional input on its original world bearing while the automatic
// camera turns. Otherwise camera-relative A/D/S would feed back into a circular path.
export function walkInput(state: FollowCamera, up: boolean, down: boolean,
  left: boolean, right: boolean, manualOrbit: boolean) {
  const x = Number(right) - Number(left);
  const z = Number(down) - Number(up);
  const signature = x === 0 && z === 0 ? 0 : (x + 1) * 3 + z + 2;
  if (signature !== state.inputSignature || manualOrbit) state.inputYaw = state.yaw;
  state.inputSignature = signature;
  const sin = Math.sin(state.inputYaw), cos = Math.cos(state.inputYaw);
  return { vx: sin * z + cos * x, vy: cos * z - sin * x };
}

export function updateFollowCamera(state: FollowCamera, options: {
  heading: number; moved: boolean; subject: string; driving: boolean;
  signedSpeed: number; speedRatio: number; mode: 'chase' | 'aerial';
  zoom: number; manualOrbit: boolean; now: number; dt: number;
}) {
  const { heading, moved, subject, driving, signedSpeed, speedRatio, mode,
    zoom, manualOrbit, now, dt } = options;
  const changed = subject !== state.subject;
  if (changed) {
    state.subject = subject;
    state.inputSignature = 0;
    state.reverse = false;
    if (!manualOrbit) state.manualUntil = 0;
  }
  // Hysteresis: don't flip the view at zero speed or on a collision.
  if (driving && moved && Math.abs(signedSpeed) > 12) state.reverse = signedSpeed < 0;
  if (manualOrbit) state.manualUntil = now + 2000;
  else if ((moved || changed) && now >= state.manualUntil) {
    state.targetYaw = behindYaw(heading + (driving && state.reverse ? Math.PI : 0));
  }
  const error = wrapAngle(state.targetYaw - state.yaw);
  const maxStep = (manualOrbit ? 8 : 5) * dt;
  const step = error * (1 - Math.exp(-(manualOrbit ? 14 : 7) * dt));
  state.yaw = wrapAngle(state.yaw + Math.max(-maxStep, Math.min(maxStep, step)));

  const aerial = mode === 'aerial';
  state.distance = damp(state.distance, aerial ? Math.max(zoom,14.5) * 1.65 * .65 :
    zoom + (driving ? 2.9 + speedRatio * 1.9 : 0), 5.5, dt);
  const baseHeight = aerial ? Math.max(zoom,14.5)*1.65*1.25 :
    driving ? 3.0 + speedRatio * .55 + Math.max(0,zoom-CLOSE_CHASE_DISTANCE)*.12 : CLOSE_CHASE_HEIGHT + Math.max(0,zoom-CLOSE_CHASE_DISTANCE)*.16;
  const baseDistance = aerial ? Math.max(zoom,14.5)*1.65*.65 : zoom+(driving?2.9+speedRatio*1.9:0);
  const focusHeight=driving?1.2:WALK_FOCUS_HEIGHT;
  const basePitch=Math.atan2(baseHeight-focusHeight,baseDistance);
  const angle=Math.max(.065,Math.min(1.12,basePitch+state.pitchOffset));
  state.height = damp(state.height, focusHeight+Math.tan(angle)*baseDistance, 5.5, dt);
  state.lead = damp(state.lead, aerial ? 1.2 :
    driving ? 1.6 + speedRatio * 2.3 : .8, 5, dt);
}

// Pick the nearest wall along the focus-to-camera ray using slab intersections.
// Solids are conservative world-space bounds; this avoids expensive mesh raycasts.
export function cameraClearance(from: CameraPoint, to: CameraPoint, obstacles: readonly CameraObstacle[]) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const length = Math.hypot(dx, dy, dz);
  if (length < .001) return 1;
  let fraction = 1;
  for (const box of obstacles) {
    let enter = 0, exit = 1;
    for (const axis of ['x', 'y', 'z'] as const) {
      const origin = from[axis], delta = to[axis] - origin;
      if (Math.abs(delta) < 1e-8) {
        if (origin < box.min[axis] || origin > box.max[axis]) { enter = Infinity; break; }
        continue;
      }
      const a = (box.min[axis] - origin) / delta;
      const b = (box.max[axis] - origin) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) break;
    }
    if (enter <= exit && enter <= 1 && exit >= 0) {
      fraction = Math.min(fraction, Math.max(0, enter - .32 / length));
    }
  }
  // Keep a non-degenerate view even in the unlikely event of a bad spawn.
  return Math.max(.015, fraction);
}

export function updateCameraClearance(state: FollowCamera, allowed: number, dt: number) {
  state.clearance = Math.min(allowed, damp(state.clearance, allowed, 5, dt));
  return state.clearance;
}

// A wall can leave less than a metre of horizontal clearance. Keep the view
// above the actor instead of pushing the lens into their head or car chassis.
export function cameraElevation(focusHeight: number, desiredHeight: number, clearance: number) {
  return focusHeight + Math.max((desiredHeight - focusHeight) * clearance, ((desiredHeight > 10) ? 4.8 : 1.55) * (1 - clearance));
}


/** Distinguish a short canvas click (walk/interact) from an orbit gesture. */
export function createCameraPointerGesture() {
  let id:number|null=null,button=0,startX=0,startY=0,lastX=0,lastY=0,dragging=false;
  return {
    get active(){return id!==null;},
    get dragging(){return dragging;},
    begin(pointerId:number,mouseButton:number,x:number,y:number,altKey=false){
      if(id!==null||(mouseButton!==0&&mouseButton!==2))return false;
      id=pointerId;button=mouseButton;startX=lastX=x;startY=lastY=y;
      dragging=mouseButton===2||altKey;
      return true;
    },
    move(pointerId:number,x:number,y:number){
      if(id!==pointerId)return null;
      if(!dragging){
        if(Math.hypot(x-startX,y-startY)<6)return null;
        dragging=true;
      }
      const delta={dx:x-lastX,dy:y-lastY};
      lastX=x;lastY=y;
      return delta;
    },
    end(pointerId:number,x:number,y:number){
      if(id!==pointerId)return null;
      const result=dragging||Math.hypot(x-startX,y-startY)>=6?'drag':button===0?'click':'drag';
      id=null;dragging=false;return result;
    },
    cancel(pointerId?:number){
      if(pointerId!==undefined&&id!==pointerId)return false;
      const wasDragging=dragging;id=null;dragging=false;return wasDragging;
    },
  };
}
