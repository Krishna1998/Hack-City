import {enamel} from './finish';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type BikeStyle = 'sportbike' | 'cruiser' | 'dirtbike' | 'scooter' | 'caferacer';

const gltfLoader = new GLTFLoader();
const glbCache = new Map<BikeStyle, Promise<THREE.Group | null>>();

/** Lazily loads a real PBR .glb model from public/models/bikes/<style>.glb if present. */
function loadBikeGlb(style: BikeStyle): Promise<THREE.Group | null> {
  const cached = glbCache.get(style);
  if (cached) return cached;
  const base = (typeof import.meta !== 'undefined' && (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL) || '/';
  const url = `${base.endsWith('/') ? base : base + '/'}models/bikes/${style}.glb`;
  const promise = new Promise<THREE.Group | null>((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const scene = gltf.scene;
        // Normalize size to ~2.1m length facing +Z and resting on y=0
        const box3 = new THREE.Box3().setFromObject(scene);
        const size = new THREE.Vector3();
        box3.getSize(size);
        const maxSpan = Math.max(size.x, size.z, 0.001);
        const targetLen = style === 'cruiser' ? 2.45 : style === 'scooter' ? 1.85 : 2.15;
        const scale = targetLen / maxSpan;
        scene.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(scene);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        scene.position.set(-center.x, -scaledBox.min.y, -center.z);
        scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true;
            o.receiveShadow = false;
          }
        });
        resolve(scene);
      },
      undefined,
      () => resolve(null) // Graceful fallback to procedural bike when .glb isn't present yet
    );
  });
  glbCache.set(style, promise);
  return promise;
}

export interface BikeVisualOptions {
  bodyHex: string;
  accentHex: string;
  style?: BikeStyle;
  shadowTex: THREE.Texture;
}

const paint = (hex: string | number) => new THREE.Color(hex);
const bikeMat = enamel();
const rubber = paint(0x14171c);
const tireSide = paint(0x1b1f26);
const chrome = paint(0xd0d8e0);
const goldFork = paint(0xd4a448);
const darkMetal = paint(0x1f252e);
const alloy = paint(0x4b5563);
const discSteel = paint(0x9aa4b0);
const caliperRed = paint(0xb91c1c);
const seatLeather = paint(0x1b1816);
const brownLeather = paint(0x6b3f22);
const glass = paint(0x18344b);
const visor = paint(0x0b1622);
const exhaustTint = paint(0x8c8276);

function tint(geo: THREE.BufferGeometry, color: THREE.Color) {
  const n = geo.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(c, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

function mesh(
  group: THREE.Object3D,
  geo: THREE.BufferGeometry,
  color: THREE.Color,
  x = 0, y = 0, z = 0,
  rx = 0, ry = 0, rz = 0
) {
  const m = new THREE.Mesh(tint(geo, color), bikeMat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  group.add(m);
  return m;
}

function box(
  group: THREE.Object3D,
  c: THREE.Color,
  x: number, y: number, z: number,
  w: number, h: number, d: number,
  rx = 0, ry = 0, rz = 0
) {
  return mesh(group, h>=.09 && d>.25 ? new RoundedBoxGeometry(w,h,d,2,Math.min(.065,w*.4,h*.42)) : new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
}

function cyl(
  group: THREE.Object3D,
  c: THREE.Color,
  x: number, y: number, z: number,
  rt: number, rb: number, h: number,
  segs = 12, rx = 0, ry = 0, rz = 0
) {
  return mesh(group, new THREE.CylinderGeometry(rt, rb, h, segs), c, x, y, z, rx, ry, rz);
}

function tube(
  group: THREE.Object3D,
  c: THREE.Color,
  a: [number, number, number],
  b: [number, number, number],
  radius: number,
  segs = 8
) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const mid = start.clone().lerp(end, 0.5);
  const dir = end.sub(start);
  const m = mesh(group, new THREE.CylinderGeometry(radius, radius, dir.length(), segs), c, mid.x, mid.y, mid.z);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

const wheelGeoCache = new Map<string, THREE.BufferGeometry>();

function getBikeWheelGeo(
  radius: number,
  width: number,
  rimColor: THREE.Color,
  knobby: boolean,
  spoked: boolean
): THREE.BufferGeometry {
  const key = `${radius.toFixed(2)}_${width.toFixed(2)}_${rimColor.getHexString()}_${knobby ? 1 : 0}_${spoked ? 1 : 0}`;
  const cached = wheelGeoCache.get(key);
  if (cached) return cached;

  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: THREE.Color) => parts.push(tint(g, c));

  // Rounded lathed sport/street tire profile
  const hw = width * 0.5;
  const innerR = radius * 0.68;
  const profile = [
    new THREE.Vector2(innerR, -hw * 0.85),
    new THREE.Vector2(radius * 0.84, -hw),
    new THREE.Vector2(radius * 0.96, -hw * 0.72),
    new THREE.Vector2(radius, -hw * 0.25),
    new THREE.Vector2(radius, hw * 0.25),
    new THREE.Vector2(radius * 0.96, hw * 0.72),
    new THREE.Vector2(radius * 0.84, hw),
    new THREE.Vector2(innerR, hw * 0.85),
  ];
  add(new THREE.LatheGeometry(profile, 40).rotateZ(Math.PI / 2), rubber);

  // Subtle sidewall band
  add(new THREE.TorusGeometry(radius * 0.82, width * 0.08, 8, 36).rotateY(Math.PI / 2).translate(hw * 0.88, 0, 0), tireSide);
  add(new THREE.TorusGeometry(radius * 0.82, width * 0.08, 8, 36).rotateY(Math.PI / 2).translate(-hw * 0.88, 0, 0), tireSide);

  // Knobby off-road treads for dirtbike
  if (knobby) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      add(new THREE.BoxGeometry(width * 0.88, 0.038, 0.055).translate(0, radius + 0.012, 0).rotateX(a), rubber);
    }
  }

  // Painted/accented rim lip
  add(new THREE.TorusGeometry(innerR, 0.022, 8, 36).rotateY(Math.PI / 2).translate(hw * 0.76, 0, 0), rimColor);
  add(new THREE.TorusGeometry(innerR, 0.022, 8, 36).rotateY(Math.PI / 2).translate(-hw * 0.76, 0, 0), rimColor);

  // Alloy or wire spokes
  const spokeCount = spoked ? 10 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    if (spoked) {
      add(new THREE.CylinderGeometry(0.008, 0.008, innerR * 1.9, 5).rotateX(a), chrome);
    } else {
      add(new THREE.BoxGeometry(0.024, 0.028, innerR * 0.92).rotateX(0.14).translate(0, 0, innerR * 0.45).rotateX(a), alloy);
      add(new THREE.BoxGeometry(0.024, 0.028, innerR * 0.92).rotateX(-0.14).translate(0, 0, innerR * 0.45).rotateX(a), alloy);
    }
  }

  // Center hub & axle bolt
  add(new THREE.CylinderGeometry(0.068, 0.068, width * 1.15, 12).rotateZ(Math.PI / 2), darkMetal);
  add(new THREE.CylinderGeometry(0.032, 0.032, width * 1.28, 10).rotateZ(Math.PI / 2), chrome);

  // Dual front/rear brake rotor discs + caliper
  const discR = radius * 0.48;
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(discR, discR, 0.012, 16).rotateZ(Math.PI / 2).translate(s * (hw + 0.025), 0, 0), discSteel);
  }
  // Perforated rotor detail and six mounting bolts on each side
  for(const side of [-1,1]){
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9;
      add(new THREE.CircleGeometry(.009,6).rotateY(side*Math.PI/2).translate(side*(hw+.032),discR*.83,0).rotateX(a),darkMetal);
      if(i%3===0)add(new THREE.CircleGeometry(.011,6).rotateY(side*Math.PI/2).translate(side*(hw+.032),discR*.55,0).rotateX(a),chrome);
    }
  }
  // Brake calipers are attached to the fork and swing arm below.


  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error('Bike wheel geometry merge failed');
  wheelGeoCache.set(key, merged);
  return merged;
}

/** NPC-only rider shown on ambient traffic bikes. Player rides with their own character rig so their dress never changes. */
function buildNpcRider(group: THREE.Object3D, style: BikeStyle, accent: THREE.Color, bars: THREE.Group, grip:THREE.Vector3) {
  const rider = new THREE.Group();
  const isSport = style === 'sportbike' || style === 'caferacer';
  const isScooter = style === 'scooter';
  const isCruiser = style === 'cruiser';

  const seatY = isCruiser ? 0.68 : isScooter ? 0.79 : style === 'dirtbike' ? 0.92 : 0.82;
  const seatZ = isCruiser ? -0.32 : isScooter ? -0.25 : -0.18;
  const torsoLean = isSport ? 0.50 : isCruiser ? -0.12 : isScooter ? 0.04 : 0.14;

  const jacket = accent.clone().lerp(paint(0x141820), 0.52);
  const pants = paint(0x1c2230);
  const helmet = accent.clone().lerp(paint(0xf1f5f9), 0.38);

  box(rider, pants, 0, seatY + 0.08, seatZ, 0.31, 0.17, 0.27);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, seatY + 0.14, seatZ);
  torsoGroup.rotation.x = torsoLean;
  rider.add(torsoGroup);

  box(torsoGroup, jacket, 0, 0.28, 0, 0.33, 0.49, 0.23);
  box(torsoGroup, accent, 0, 0.30, -0.122, 0.08, 0.36, 0.018);

  // Full-face helmet + dark tinted visor
  mesh(torsoGroup, new THREE.SphereGeometry(0.148, 12, 10), helmet, 0, 0.66, 0.02);
  box(torsoGroup, visor, 0, 0.67, 0.138, 0.19, 0.085, 0.08);

  // Articulated sleeves bridge the moving shoulders and the grips. Each
  // pivot owns its segment, so static batching never freezes the elbow.
  const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
  const arms=[-1,1].map(sign=>{
    const createSegment=(radius:number)=>{
      const pivot=new THREE.Group();rider.add(pivot);
      mesh(pivot,new THREE.CylinderGeometry(radius*.88,radius,1,9),jacket,0,0,0);
      return pivot;
    };
    const upper=createSegment(.064),lower=createSegment(.055);
    const sleeve=(segment:THREE.Group,a:THREE.Vector3,b:THREE.Vector3)=>{
      segment.position.lerpVectors(a,b,.5);
      segment.scale.y=axis.subVectors(b,a).length()+.024;
      segment.quaternion.setFromUnitVectors(up,axis.normalize());
    };
    const glove=new THREE.Group();rider.add(glove);
    mesh(glove,new THREE.SphereGeometry(.056,9,6).scale(1.23,.88,1),darkMetal,0,0,0);
    const shoulder=new THREE.Vector3(),elbow=new THREE.Vector3();
    return (time:number)=>{
      shoulder.set(sign*.185,.438,0).applyQuaternion(torsoGroup.quaternion).add(torsoGroup.position);
      const hand=glove.position.copy(grip);hand.x*=sign;
      hand.applyQuaternion(bars.quaternion).add(bars.position);
      glove.rotation.x=.1*Math.sin(time*2+sign);
      elbow.lerpVectors(shoulder,hand,.47);
      elbow.x+=sign*.078;
      elbow.y-=.105+.012*Math.sin(time*2+sign);
      elbow.z-=.079;
      sleeve(upper,shoulder,elbow);sleeve(lower,elbow,hand);
    };
  });
  const updateRider=(time:number)=>{
    torsoGroup.rotation.x=torsoLean+.017*Math.sin(time*1.9+rider.id);
    for(const update of arms)update(time);
  };
  updateRider(0);

  for (const s of [-1, 1]) {
    if (isScooter) {
      cyl(rider, pants, s * 0.155, seatY - 0.08, seatZ + 0.22, 0.068, 0.058, 0.42, 8, 1.35);
      cyl(rider, pants, s * 0.155, seatY - 0.28, seatZ + 0.40, 0.058, 0.048, 0.42, 8, 0.05);
      box(rider, darkMetal, s * 0.155, 0.32, seatZ + 0.46, 0.095, 0.068, 0.18);
    } else if (isCruiser) {
      cyl(rider, pants, s * 0.195, seatY - 0.02, seatZ + 0.24, 0.068, 0.058, 0.46, 8, 1.25, s * 0.15);
      cyl(rider, pants, s * 0.235, seatY - 0.22, seatZ + 0.54, 0.058, 0.048, 0.42, 8, 0.45);
      box(rider, darkMetal, s * 0.235, 0.34, seatZ + 0.66, 0.095, 0.068, 0.19);
    } else {
      cyl(rider, pants, s * 0.18, seatY - 0.04, seatZ + 0.18, 0.07, 0.058, 0.42, 8, 1.15, s * 0.12);
      cyl(rider, pants, s * 0.21, seatY - 0.28, seatZ + 0.16, 0.058, 0.048, 0.40, 8, -0.35);
      box(rider, darkMetal, s * 0.21, 0.38, seatZ + 0.06, 0.095, 0.068, 0.18);
    }
  }

  group.add(rider);
  return {rider,updateRider};
}

export function buildBikeVisual(options: BikeVisualOptions, falloff?: THREE.Texture, far = false) {
  const style: BikeStyle = options.style ?? 'sportbike';
  const body = paint(options.bodyHex);
  const accent = paint(options.accentHex);

  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const isSport = style === 'sportbike';
  const isCruiser = style === 'cruiser';
  const isDirt = style === 'dirtbike';
  const isScooter = style === 'scooter';
  const isCafe = style === 'caferacer';

  const wheelRadius = isScooter ? 0.26 : isCruiser ? 0.35 : isDirt ? 0.39 : 0.35;
  const tireWidth = isScooter ? 0.13 : isCruiser ? 0.19 : isDirt ? 0.14 : 0.17;
  const wheelbase = isScooter ? 1.50 : isCruiser ? 1.94 : isDirt ? 1.70 : 1.66;
  const frontZ = wheelbase * 0.52;
  const rearZ = -wheelbase * 0.48;

  const wheels: THREE.Mesh[] = [];
  const frontSteering: THREE.Group[] = [];

  // Front steering assembly (USD fork + wheel + brake + fender + handlebars + headlight)
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0, frontZ - 0.14);
  leanGroup.add(frontPivot);
  frontSteering.push(frontPivot);

  const frontWheelZ = 0.14;
  const frontWheel = new THREE.Mesh(
    getBikeWheelGeo(wheelRadius, tireWidth, isCafe ? chrome : accent, isDirt, isCafe || isCruiser),
    bikeMat
  );
  frontWheel.position.set(0, wheelRadius, frontWheelZ);
  frontWheel.castShadow = true;
  frontPivot.add(frontWheel);
  wheels.push(frontWheel);

  // Rear wheel (wider on sport/cruiser)
  const rearWheel = new THREE.Mesh(
    getBikeWheelGeo(wheelRadius, tireWidth * (isSport || isCruiser ? 1.3 : 1.08), isCafe ? chrome : accent, isDirt, isCafe || isCruiser),
    bikeMat
  );
  rearWheel.position.set(0, wheelRadius, rearZ);
  rearWheel.castShadow = true;
  leanGroup.add(rearWheel);
  wheels.push(rearWheel);
  if(!far){
    box(frontPivot,caliperRed,tireWidth*.5+.035,wheelRadius+.022,frontWheelZ-wheelRadius*.39,.052,.11,.07);
    box(leanGroup,caliperRed,tireWidth*.6+.035,wheelRadius+.022,rearZ+wheelRadius*.39,.052,.11,.07);
    // Rear coil-over and recessed hub, clear of the rotating tyre
    for(const sign of [-1,1]){
      const x=sign*(tireWidth*.65+.04);
      tube(leanGroup,chrome,[x,wheelRadius,rearZ],[x,.69,rearZ+.17],.016,10);
      for(let i=1;i<9;i++){
        const t=i/10;
        mesh(leanGroup,new THREE.TorusGeometry(.033,.007,5,12),accent,x,wheelRadius+(.69-wheelRadius)*t,rearZ+.17*t,1.99);
      }
    }
  }

  // Inverted USD front forks + triple clamp
  const forkTopY = isCruiser ? 1.04 : isDirt ? 1.12 : isScooter ? 0.86 : 0.96;
  const forkTopZ = isCruiser ? -0.18 : isDirt ? -0.06 : isScooter ? -0.06 : -0.04;
  for (const s of [-1, 1]) {
    const x = s * (tireWidth * 0.80 + 0.045);
    tube(frontPivot, isSport || isDirt ? goldFork : chrome, [x, forkTopY, forkTopZ], [x, wheelRadius + 0.18, frontWheelZ - 0.05], 0.032, 10);
    tube(frontPivot, chrome, [x, wheelRadius + 0.22, frontWheelZ - 0.06], [x, wheelRadius, frontWheelZ], 0.022, 10);
  }
  box(frontPivot, darkMetal, 0, forkTopY - 0.02, forkTopZ, tireWidth * 1.9 + 0.12, 0.04, 0.12);
  box(frontPivot, darkMetal, 0, forkTopY - 0.22, forkTopZ + 0.04, tireWidth * 1.9 + 0.12, 0.04, 0.11);

  // Sculpted front fender
  if (!isCruiser) {
    const fenderGeo = new THREE.TorusGeometry(wheelRadius + 0.045, 0.048, 8, 12, Math.PI * 0.55)
      .rotateY(Math.PI / 2)
      .rotateX(isDirt ? 1.05 : 1.18);
    if (isDirt) {
      box(frontPivot, body, 0, wheelRadius + 0.44, frontWheelZ + 0.08, tireWidth + 0.06, 0.05, 0.52, -0.22);
    } else {
      mesh(frontPivot, fenderGeo, body, 0, wheelRadius, frontWheelZ);
    }
  } else {
    const fenderGeo = new THREE.TorusGeometry(wheelRadius + 0.04, 0.065, 8, 14, Math.PI * 0.65)
      .rotateY(Math.PI / 2)
      .rotateX(1.22);
    mesh(frontPivot, fenderGeo, body, 0, wheelRadius, frontWheelZ);
  }

  // Handlebars, grips, levers & mirrors
  const barY = isCruiser ? 1.15 : isDirt ? 1.16 : isScooter ? 1.04 : isSport ? 0.96 : 0.95;
  const barZ = isCruiser ? -0.26 : isDirt ? -0.07 : isScooter ? -0.14 : -0.06;
  const barW = isCruiser ? 0.84 : isDirt ? 0.82 : isSport ? 0.58 : 0.64;
  cyl(frontPivot, chrome, 0, barY, barZ, 0.02, 0.02, barW, 8, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    cyl(frontPivot, rubber, s * (barW * 0.48), barY, barZ - 0.02, 0.032, 0.032, 0.16, 8, 0, s * 0.2, Math.PI / 2);
    if (!far) {
      // Brake / clutch lever
      box(frontPivot, alloy, s * (barW * 0.40), barY - 0.01, barZ + 0.05, 0.12, 0.012, 0.018);
      // Mirror stalk + housing
      tube(frontPivot, darkMetal, [s * (barW * 0.38), barY + 0.02, barZ], [s * (barW * 0.45), barY + 0.19, barZ], 0.011, 6);
      box(frontPivot, darkMetal, s * (barW * 0.47), barY + 0.20, barZ, 0.12, 0.075, 0.025);
    }
  }
  // Instrument cluster dash
  box(frontPivot, darkMetal, 0, barY - 0.04, barZ + 0.08, 0.22, 0.09, 0.05, -0.45);
  box(frontPivot, paint(0x38bdf8).multiplyScalar(1.3), 0, barY - 0.035, barZ + 0.065, 0.16, 0.055, 0.012, -0.45);

  // Headlight & front fairing / windscreen
  const hlY = isCruiser ? 0.92 : isDirt ? 1.00 : isScooter ? 0.88 : 0.84;
  const hlZ = isCruiser ? 0.06 : isScooter ? 0.14 : 0.12;
  if (isSport) {
    // Aggressive sculpted nose fairing
    mesh(frontPivot, new THREE.SphereGeometry(0.24, 26, 18).scale(0.95, 0.72, 1.35), body, 0, hlY + 0.02, hlZ - 0.08);
    // Dual LED projector DRLs
    for (const s of [-1, 1]) {
      box(frontPivot, paint(0xf0faff).multiplyScalar(2.6), s * 0.11, hlY - 0.01, hlZ + 0.16, 0.13, 0.048, 0.04, 0, s * -0.18, s * 0.15);
    }
    // Tinted bubble windscreen
    mesh(frontPivot, new THREE.SphereGeometry(0.21, 12, 8).scale(0.82, 0.65, 1.25), glass, 0, hlY + 0.20, hlZ - 0.08, -0.35);
  } else if (isScooter) {
    // Curved Vespa-style front shield
    mesh(frontPivot, new THREE.CylinderGeometry(0.22, 0.26, 0.58, 12, 1, false, -Math.PI * 0.5, Math.PI), body, 0, 0.66, 0.02, -0.15);
    box(frontPivot, chrome, 0, 0.66, 0.16, 0.06, 0.40, 0.03, -0.15);
    cyl(frontPivot, chrome, 0, hlY + 0.04, 0.09, 0.12, 0.10, 0.12, 14, Math.PI / 2);
    mesh(frontPivot, new THREE.CircleGeometry(0.105, 14), paint(0xfff4d6).multiplyScalar(2.3), 0, hlY + 0.04, 0.152);
  } else {
    cyl(frontPivot, isCruiser || isCafe ? chrome : darkMetal, 0, hlY, hlZ, 0.115, 0.095, 0.14, 14, Math.PI / 2);
    mesh(frontPivot, new THREE.CircleGeometry(0.10, 14), paint(0xfff6dc).multiplyScalar(2.4), 0, hlY, hlZ + 0.072);
  }

  // Chassis, Engine, Frame, Swingarm, Exhaust & Bodywork
  if (isScooter) {
    box(leanGroup, darkMetal, 0, 0.34, 0.02, 0.42, 0.08, 0.80);
    // Rounded sculpted rear cowl
    mesh(leanGroup, new THREE.SphereGeometry(0.28, 14, 10).scale(0.88, 0.78, 1.65), body, 0, 0.62, rearZ + 0.16);
    box(leanGroup, accent, 0, 0.64, rearZ + 0.18, 0.47, 0.045, 0.58);
    // Comfortable brown leather seat
    mesh(leanGroup, new THREE.BoxGeometry(0.36, 0.11, 0.62), brownLeather, 0, 0.82, rearZ + 0.24);
    // Chrome rear rack
    if (!far) {
      cyl(leanGroup, chrome, 0, 0.86, rearZ - 0.16, 0.015, 0.015, 0.34, 8, 0, 0, Math.PI / 2);
      tube(leanGroup, chrome, [-0.16, 0.86, rearZ - 0.16], [-0.16, 0.74, rearZ + 0.02], 0.014, 6);
      tube(leanGroup, chrome, [0.16, 0.86, rearZ - 0.16], [0.16, 0.74, rearZ + 0.02], 0.014, 6);
    }
  } else {
    // Tubular trellis frame connecting steering neck to engine & rear subframe
    for (const s of [-1, 1]) {
      const fx = s * 0.15;
      tube(leanGroup, isDirt ? accent : darkMetal, [fx, 0.90, 0.38], [fx, 0.62, -0.05], 0.024, 8);
      tube(leanGroup, isDirt ? accent : darkMetal, [fx, 0.82, 0.36], [fx, 0.46, 0.08], 0.022, 8);
      tube(leanGroup, darkMetal, [fx, 0.62, -0.05], [fx, 0.78, rearZ + 0.15], 0.020, 8);
      // Swingarm
      box(leanGroup, alloy, s * (tireWidth * 0.84 + 0.03), wheelRadius + 0.04, rearZ * 0.56, 0.048, 0.08, Math.abs(rearZ) * 0.92);
    }

    // Engine block + cooling fins + radiator
    box(leanGroup, darkMetal, 0, 0.48, 0.04, 0.30, 0.36, 0.52);
    box(leanGroup, alloy, 0, 0.55, 0.08, 0.33, 0.14, 0.36);
    // Radiator behind front wheel
    box(leanGroup, darkMetal, 0, 0.56, 0.36, 0.30, 0.22, 0.05, -0.25);

    if (isCruiser) {
      // V-twin cylinders
      cyl(leanGroup, chrome, 0, 0.64, 0.16, 0.11, 0.11, 0.28, 12, 0.42);
      cyl(leanGroup, chrome, 0, 0.64, -0.06, 0.11, 0.11, 0.28, 12, -0.42);
    }

    // Sculpted rounded fuel tank
    const tankY = isCruiser ? 0.82 : isDirt ? 0.95 : 0.87;
    const tankZ = isCruiser ? 0.14 : 0.18;
    mesh(leanGroup, new THREE.SphereGeometry(0.24, 26, 18).scale(isDirt ? 0.70 : 0.86, 0.64, 1.48), body, 0, tankY, tankZ);
    if(!far){
      cyl(leanGroup,chrome,0,tankY+.159,tankZ,.069,.069,.012,24);
      cyl(leanGroup,darkMetal,0,tankY+.167,tankZ,.048,.048,.006,20);
    }
    // Center racing stripe / tank emblem
    box(leanGroup, accent, 0, tankY + 0.135, tankZ, 0.085, 0.025, 0.50);

    // Side fairings for sportbike
    if (isSport) {
      for (const s of [-1, 1]) {
        box(leanGroup, body, s * 0.20, 0.64, 0.26, 0.06, 0.36, 0.70, 0.10, s * -0.08);
        box(leanGroup, accent, s * 0.23, 0.61, 0.26, 0.025, 0.06, 0.58, 0.10, s * -0.08);
      }
      // Underbelly pan
      box(leanGroup, darkMetal, 0, 0.30, 0.12, 0.34, 0.09, 0.66);
    }

    // Seat
    const seatY = isCruiser ? 0.67 : isDirt ? 0.93 : 0.79;
    const seatCol = isCafe || isCruiser ? brownLeather : seatLeather;
    if(!far&&(isCruiser||isCafe)){
      for(let i=0;i<8;i++)box(leanGroup,seatCol,0,seatY+.047,-.48+.062*i,.244,.02,.035);
    }
    box(leanGroup, seatCol, 0, seatY, -0.26, 0.28, 0.10, isDirt ? 0.68 : 0.58);

    // Tail section
    if (isSport) {
      box(leanGroup, body, 0, 0.88, rearZ + 0.08, 0.26, 0.14, 0.48, 0.28);
      // License plate bracket
      box(leanGroup, darkMetal, 0, 0.70, rearZ - 0.16, 0.16, 0.20, 0.02, 0.42);
    } else if (isCafe) {
      mesh(leanGroup, new THREE.SphereGeometry(0.15, 12, 8).scale(0.95, 0.78, 1.2), body, 0, seatY + 0.06, rearZ + 0.18);
    } else if (isCruiser) {
      // Sissy bar chrome backrest
      cyl(leanGroup, chrome, 0, 1.00, rearZ + 0.04, 0.018, 0.018, 0.44, 8, -0.22);
      box(leanGroup, seatLeather, 0, 1.12, rearZ + 0.02, 0.22, 0.16, 0.08);
    } else if (isDirt) {
      box(leanGroup, body, 0, 0.92, rearZ + 0.02, 0.20, 0.06, 0.44, 0.18);
    }

    // Exhaust header + muffler pipe(s)
    const exY = isDirt ? 0.66 : 0.36;
    tube(leanGroup, exhaustTint, [0.16, 0.40, 0.22], [0.22, exY, rearZ * 0.15], 0.032, 8);
    cyl(leanGroup, isSport ? darkMetal : chrome, 0.23, exY + (isDirt ? 0.04 : 0.02), rearZ * 0.52, 0.048, 0.056, 0.76, 12, Math.PI / 2 - (isDirt ? 0.22 : 0.08));
    if (isCruiser || isSport) {
      // Second exhaust pipe for symmetrical aggressive look
      tube(leanGroup, exhaustTint, [-0.16, 0.40, 0.22], [-0.22, exY, rearZ * 0.15], 0.032, 8);
      cyl(leanGroup, isSport ? darkMetal : chrome, -0.23, exY + 0.02, rearZ * 0.52, 0.048, 0.056, 0.76, 12, Math.PI / 2 - 0.08);
    }

    // Rear chain & sprocket on left side
    if (!far) {
      box(leanGroup, darkMetal, -tireWidth * 0.62, wheelRadius + 0.03, rearZ * 0.52, 0.025, 0.045, Math.abs(rearZ) * 0.86);
    }
  }

  // LED Tail / brake light
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff2233,
    emissiveIntensity: 1.7,
    roughness: 0.2,
  });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.04), tailLightMat);
  tailLight.position.set(0, isDirt ? 0.89 : isScooter ? 0.67 : 0.84, rearZ - (isSport ? 0.14 : 0.08));
  leanGroup.add(tailLight);

  // Subtle underglow
  const underglowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  if (!far) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.018, wheelbase * 0.52), underglowMat);
    glow.position.y = 0.22;
    leanGroup.add(glow);
  }

  // NPC rider (hidden when parked or when player rides with their own dress)
  const rider = far ? undefined : buildNpcRider(leanGroup, style, accent,frontPivot,new THREE.Vector3(barW*.48,barY,barZ-.02));
  const riderGroup=rider?.rider;

  // If a real PBR .glb model exists at public/models/bikes/<style>.glb, swap it in seamlessly!
  if (!far && typeof window !== 'undefined' && import.meta.env?.VITE_BIKE_GLBS === 'true') {
    void loadBikeGlb(style).then((template) => {
      if (!template) return;
      const model = template.clone(true);
      // Remove procedural body/wheels but keep riderGroup, leanGroup, shadow & headlight glow
      const keep = new Set<THREE.Object3D>();
      if (riderGroup) keep.add(riderGroup);
      for (let i = leanGroup.children.length - 1; i >= 0; i--) {
        const child = leanGroup.children[i];
        if (!keep.has(child)) leanGroup.remove(child);
      }
      leanGroup.add(model);
    });
  }

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, wheelbase * 1.46),
    new THREE.MeshBasicMaterial({ map: options.shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;

  // Headlight ground falloff cone
  let headlightGlow: THREE.Mesh | undefined;
  if (!far) {
    root.add(shadow);
    if (falloff) {
      headlightGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.38, 6.4),
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          side: THREE.DoubleSide,
          map: falloff,
          blending: THREE.AdditiveBlending,
        })
      );
      headlightGlow.rotation.x = -Math.PI / 2;
      headlightGlow.position.set(0, 0.056, frontZ + 2.8);
      root.add(headlightGlow);
    }
  } else {
    const parts: THREE.BufferGeometry[] = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material === bikeMat) {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        parts.push(g.applyMatrix4(o.matrixWorld));
        o.geometry.dispose();
      }
    });
    const proxy = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    root.clear();
    if (proxy) root.add(new THREE.Mesh(proxy, new THREE.MeshLambertMaterial({ vertexColors: true })));
    root.add(shadow);
  }

  return {
    group: root,
    leanGroup,
    riderGroup,
    updateRider:rider?.updateRider,
    wheels,
    frontSteering,
    headlightGlow,
    underglowMat,
    tailLightMat,
    sirenRed: undefined as THREE.Mesh | undefined,
    sirenBlue: undefined as THREE.Mesh | undefined,
  };
}
