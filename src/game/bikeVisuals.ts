import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type BikeStyle = 'sportbike' | 'cruiser' | 'dirtbike' | 'scooter' | 'caferacer';

export interface BikeVisualOptions {
  bodyHex: string;
  accentHex: string;
  style?: BikeStyle;
  shadowTex: THREE.Texture;
}

const paint = (hex: string | number) => new THREE.Color(hex);
const bikeMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.24,
  metalness: 0.42,
  envMapIntensity: 1.25,
});

const rubber = paint(0x14171c);
const chrome = paint(0xc4cdd6);
const darkMetal = paint(0x232933);
const seatLeather = paint(0x1e1a18);
const brownLeather = paint(0x5c3a21);
const glass = paint(0x1b3a52);
const visor = paint(0x0b1622);
const skin = paint(0xd4a57a);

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
  return mesh(group, new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
}

function cyl(
  group: THREE.Object3D,
  c: THREE.Color,
  x: number, y: number, z: number,
  rt: number, rb: number, h: number,
  segs = 10, rx = 0, ry = 0, rz = 0
) {
  return mesh(group, new THREE.CylinderGeometry(rt, rb, h, segs), c, x, y, z, rx, ry, rz);
}

const wheelGeoCache = new Map<string, THREE.BufferGeometry>();

function getBikeWheelGeo(radius: number, width: number, rimColor: THREE.Color, knobby: boolean): THREE.BufferGeometry {
  const key = `${radius.toFixed(2)}_${width.toFixed(2)}_${rimColor.getHexString()}_${knobby ? 1 : 0}`;
  const cached = wheelGeoCache.get(key);
  if (cached) return cached;

  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: THREE.Color) => parts.push(tint(g, c));

  // Rounded tire torus
  const tube = width * 0.52;
  const tire = new THREE.TorusGeometry(radius - tube * 0.65, tube, 10, 22).rotateY(Math.PI / 2);
  add(tire, rubber);

  // Knobby treads for dirtbike
  if (knobby) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const knob = new THREE.BoxGeometry(width * 0.9, 0.04, 0.06)
        .translate(0, radius + 0.01, 0)
        .rotateX(a);
      add(knob, rubber);
    }
  }

  // Rim ring
  const rim = new THREE.TorusGeometry(radius - tube * 1.15, 0.022, 6, 18).rotateY(Math.PI / 2);
  add(rim, rimColor);

  // Spokes
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(0.022, radius * 1.35, 0.024).rotateX(a);
    add(spoke, chrome);
  }

  // Hub
  add(new THREE.CylinderGeometry(0.06, 0.06, width * 1.15, 10).rotateZ(Math.PI / 2), darkMetal);

  // Brake disc
  const disc = new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, 0.018, 14)
    .rotateZ(Math.PI / 2)
    .translate(width * 0.52, 0, 0);
  add(disc, chrome);

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error('Bike wheel geometry merge failed');
  wheelGeoCache.set(key, merged);
  return merged;
}

function buildRider(group: THREE.Object3D, style: BikeStyle, accent: THREE.Color) {
  const rider = new THREE.Group();
  const isSport = style === 'sportbike' || style === 'caferacer';
  const isScooter = style === 'scooter';
  const isCruiser = style === 'cruiser';

  const seatY = isCruiser ? 0.68 : isScooter ? 0.78 : style === 'dirtbike' ? 0.92 : 0.80;
  const seatZ = isCruiser ? -0.32 : isScooter ? -0.26 : -0.18;
  const torsoLean = isSport ? 0.48 : isCruiser ? -0.12 : isScooter ? 0.04 : 0.14;

  // Jacket color derived from accent so every rider looks coordinated
  const jacket = accent.clone().lerp(paint(0x141820), 0.55);
  const pants = paint(0x1b2230);
  const helmet = accent.clone().lerp(paint(0xeef2f7), 0.35);

  // Pelvis / hips
  box(rider, pants, 0, seatY + 0.08, seatZ, 0.32, 0.18, 0.28);

  // Torso
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, seatY + 0.14, seatZ);
  torsoGroup.rotation.x = torsoLean;
  rider.add(torsoGroup);

  box(torsoGroup, jacket, 0, 0.28, 0, 0.34, 0.50, 0.24);
  // Subtle racing stripe on jacket back
  box(torsoGroup, accent, 0, 0.30, -0.125, 0.09, 0.36, 0.02);

  // Helmet + visor
  const headY = 0.66;
  mesh(torsoGroup, new THREE.SphereGeometry(0.145, 12, 10), helmet, 0, headY, 0.02);
  box(torsoGroup, visor, 0, headY + 0.01, 0.135, 0.18, 0.08, 0.08);

  // Arms reaching forward to handlebars
  for (const s of [-1, 1]) {
    const armLen = isSport ? 0.52 : isCruiser ? 0.58 : 0.48;
    const armPitch = isSport ? 1.05 : isCruiser ? 1.35 : 1.15;
    cyl(torsoGroup, jacket, s * 0.22, 0.42, 0.18, 0.055, 0.048, armLen, 8, armPitch, 0, s * -0.12);
    // Gloves
    mesh(torsoGroup, new THREE.SphereGeometry(0.05, 8, 6), darkMetal, s * 0.26, isSport ? 0.30 : 0.36, 0.40);
  }

  // Legs gripping bike sides
  for (const s of [-1, 1]) {
    if (isScooter) {
      // Knees forward, feet on floorboard
      cyl(rider, pants, s * 0.16, seatY - 0.08, seatZ + 0.22, 0.07, 0.06, 0.42, 8, 1.35);
      cyl(rider, pants, s * 0.16, seatY - 0.28, seatZ + 0.40, 0.06, 0.05, 0.42, 8, 0.05);
      box(rider, darkMetal, s * 0.16, 0.32, seatZ + 0.46, 0.10, 0.07, 0.18);
    } else if (isCruiser) {
      // Feet forward pegs
      cyl(rider, pants, s * 0.20, seatY - 0.02, seatZ + 0.24, 0.07, 0.06, 0.46, 8, 1.25, s * 0.15);
      cyl(rider, pants, s * 0.24, seatY - 0.22, seatZ + 0.54, 0.06, 0.05, 0.42, 8, 0.45);
      box(rider, darkMetal, s * 0.24, 0.34, seatZ + 0.66, 0.10, 0.07, 0.19);
    } else {
      // Sport / dirt / cafe tucked legs
      cyl(rider, pants, s * 0.18, seatY - 0.04, seatZ + 0.18, 0.072, 0.06, 0.42, 8, 1.15, s * 0.12);
      cyl(rider, pants, s * 0.21, seatY - 0.28, seatZ + 0.16, 0.06, 0.05, 0.40, 8, -0.35);
      box(rider, darkMetal, s * 0.21, 0.38, seatZ + 0.06, 0.10, 0.07, 0.18);
    }
  }

  group.add(rider);
  return rider;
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

  // Proportions per model
  const wheelRadius = isScooter ? 0.25 : isCruiser ? 0.34 : isDirt ? 0.38 : 0.34;
  const tireWidth = isScooter ? 0.12 : isCruiser ? 0.18 : isDirt ? 0.13 : 0.16;
  const wheelbase = isScooter ? 1.48 : isCruiser ? 1.88 : isDirt ? 1.66 : 1.62;
  const frontZ = wheelbase * 0.52;
  const rearZ = -wheelbase * 0.48;

  const wheels: THREE.Mesh[] = [];
  const frontSteering: THREE.Group[] = [];

  // Front steering assembly (fork + wheel + handlebars + headlight turn together)
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0, frontZ - 0.12);
  leanGroup.add(frontPivot);
  frontSteering.push(frontPivot);

  const frontWheelZ = 0.12;
  const frontWheel = new THREE.Mesh(
    getBikeWheelGeo(wheelRadius, tireWidth, isCafe ? chrome : accent, isDirt),
    bikeMat
  );
  frontWheel.position.set(0, wheelRadius, frontWheelZ);
  frontWheel.castShadow = true;
  frontPivot.add(frontWheel);
  wheels.push(frontWheel);

  // Rear wheel
  const rearWheel = new THREE.Mesh(
    getBikeWheelGeo(wheelRadius, tireWidth * (isSport || isCruiser ? 1.25 : 1.05), isCafe ? chrome : accent, isDirt),
    bikeMat
  );
  rearWheel.position.set(0, wheelRadius, rearZ);
  rearWheel.castShadow = true;
  leanGroup.add(rearWheel);
  wheels.push(rearWheel);

  // Front forks
  const forkRake = isCruiser ? -0.44 : isDirt ? -0.26 : -0.24;
  const forkH = isCruiser ? 0.88 : isDirt ? 0.92 : isScooter ? 0.62 : 0.72;
  for (const s of [-1, 1]) {
    cyl(
      frontPivot,
      isDirt ? accent : chrome,
      s * (tireWidth * 0.78 + 0.04),
      wheelRadius + forkH * 0.36,
      frontWheelZ - 0.08,
      0.028, 0.032, forkH,
      8, forkRake
    );
  }

  // Front fender
  if (!isCruiser) {
    const fenderY = isDirt ? wheelRadius + 0.42 : wheelRadius + 0.34;
    box(frontPivot, body, 0, fenderY, frontWheelZ + 0.02, tireWidth + 0.06, 0.06, isDirt ? 0.48 : 0.36, isDirt ? -0.18 : 0.15);
  }

  // Handlebars
  const barY = isCruiser ? 1.12 : isDirt ? 1.14 : isScooter ? 1.02 : isSport ? 0.96 : 0.98;
  const barZ = isCruiser ? -0.22 : isDirt ? -0.06 : isScooter ? -0.14 : -0.06;
  const barW = isCruiser ? 0.82 : isDirt ? 0.80 : isSport ? 0.56 : 0.64;
  cyl(frontPivot, chrome, 0, barY, barZ, 0.022, 0.022, barW, 8, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    cyl(frontPivot, rubber, s * (barW * 0.48), barY, barZ - 0.02, 0.03, 0.03, 0.15, 8, 0, s * 0.18, Math.PI / 2);
    // Mirrors
    if (!far) {
      cyl(frontPivot, darkMetal, s * (barW * 0.40), barY + 0.12, barZ, 0.012, 0.012, 0.18, 6, 0, 0, s * -0.22);
      box(frontPivot, darkMetal, s * (barW * 0.44), barY + 0.21, barZ, 0.11, 0.07, 0.025);
    }
  }

  // Headlight
  const hlY = isCruiser ? 0.90 : isDirt ? 0.98 : isScooter ? 0.86 : 0.82;
  const hlZ = isCruiser ? 0.04 : isScooter ? 0.12 : 0.10;
  if (isSport) {
    box(frontPivot, body, 0, hlY, hlZ - 0.05, 0.40, 0.24, 0.34, 0.22);
    box(frontPivot, paint(0xeef8ff).multiplyScalar(2.4), 0, hlY - 0.02, hlZ + 0.11, 0.30, 0.07, 0.04);
    box(frontPivot, glass, 0, hlY + 0.21, hlZ - 0.10, 0.30, 0.04, 0.30, 0.65);
  } else if (isScooter) {
    box(frontPivot, body, 0, 0.66, 0.04, 0.42, 0.54, 0.22, -0.18);
    mesh(frontPivot, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12).rotateX(Math.PI / 2), paint(0xfff4d6).multiplyScalar(2.2), 0, hlY, 0.14);
  } else {
    cyl(frontPivot, darkMetal, 0, hlY, hlZ, 0.11, 0.09, 0.12, 12, Math.PI / 2);
    mesh(frontPivot, new THREE.CircleGeometry(0.095, 12), paint(0xfff4d6).multiplyScalar(2.3), 0, hlY, hlZ + 0.062);
  }

  // Frame & Engine block
  if (isScooter) {
    // Step-through floorboard
    box(leanGroup, darkMetal, 0, 0.34, 0.0, 0.40, 0.08, 0.82);
    // Rounded rear cowl
    box(leanGroup, body, 0, 0.60, rearZ + 0.18, 0.44, 0.36, 0.72);
    box(leanGroup, accent, 0, 0.62, rearZ + 0.18, 0.46, 0.06, 0.56);
    // Seat
    box(leanGroup, brownLeather, 0, 0.79, rearZ + 0.22, 0.36, 0.10, 0.62);
  } else {
    // Engine block
    box(leanGroup, darkMetal, 0, 0.48, 0.02, 0.28, 0.34, 0.48);
    // Cooling fins / accent
    box(leanGroup, chrome, 0, 0.54, 0.04, 0.31, 0.14, 0.34);

    // Swingarm connecting rear wheel to frame
    for (const s of [-1, 1]) {
      box(leanGroup, darkMetal, s * (tireWidth * 0.82 + 0.03), wheelRadius + 0.05, rearZ * 0.56, 0.045, 0.075, Math.abs(rearZ) * 0.92);
    }

    // Fuel tank
    const tankY = isCruiser ? 0.80 : isDirt ? 0.94 : 0.84;
    const tankZ = isCruiser ? 0.14 : 0.16;
    if (isCruiser) {
      mesh(leanGroup, new THREE.SphereGeometry(0.24, 12, 10).scale(0.85, 0.62, 1.45), body, 0, tankY, tankZ);
    } else if (isSport) {
      // Sculpted sportbike fairing + tank
      box(leanGroup, body, 0, 0.68, 0.26, 0.44, 0.38, 0.68, 0.12);
      box(leanGroup, accent, 0, 0.62, 0.26, 0.46, 0.07, 0.58, 0.12);
      box(leanGroup, body, 0, 0.88, 0.12, 0.38, 0.22, 0.52);
    } else if (isDirt) {
      box(leanGroup, body, 0, tankY, 0.18, 0.28, 0.22, 0.48, -0.15);
      box(leanGroup, accent, 0, tankY + 0.02, 0.20, 0.30, 0.07, 0.36, -0.15);
    } else {
      // Cafe racer sculpted tank
      mesh(leanGroup, new THREE.SphereGeometry(0.22, 12, 10).scale(0.82, 0.62, 1.45), body, 0, tankY, 0.16);
      box(leanGroup, accent, 0, tankY + 0.10, 0.16, 0.09, 0.05, 0.52);
    }

    // Seat
    const seatY = isCruiser ? 0.66 : isDirt ? 0.92 : 0.78;
    const seatCol = isCafe || isCruiser ? brownLeather : seatLeather;
    box(leanGroup, seatCol, 0, seatY, -0.26, 0.28, 0.10, isDirt ? 0.66 : 0.56);

    // Tail section
    if (isSport) {
      box(leanGroup, body, 0, 0.86, rearZ + 0.06, 0.28, 0.16, 0.46, 0.28);
    } else if (isCafe) {
      mesh(leanGroup, new THREE.SphereGeometry(0.14, 10, 8).scale(0.95, 0.78, 1.15), body, 0, seatY + 0.06, rearZ + 0.18);
    } else if (isCruiser) {
      // Sissy bar backrest
      cyl(leanGroup, chrome, 0, 0.98, rearZ + 0.04, 0.02, 0.02, 0.42, 6, -0.22);
      box(leanGroup, seatLeather, 0, 1.08, rearZ + 0.02, 0.22, 0.16, 0.08);
    } else if (isDirt) {
      box(leanGroup, body, 0, 0.90, rearZ + 0.02, 0.20, 0.06, 0.42, 0.18);
    }

    // Exhaust pipe(s)
    const exhaustSides = isCruiser || isSport ? [1] : [1];
    for (const s of exhaustSides) {
      const exY = isDirt ? 0.64 : 0.36;
      cyl(leanGroup, chrome, s * 0.22, exY, rearZ * 0.48, 0.042, 0.052, 0.78, 10, Math.PI / 2 - (isDirt ? 0.22 : 0.08));
      if (isCruiser) {
        cyl(leanGroup, chrome, s * 0.22, exY + 0.12, rearZ * 0.45, 0.036, 0.042, 0.72, 10, Math.PI / 2 - 0.04);
      }
    }
  }

  // Tail / brake light
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff2233,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.065, 0.04), tailLightMat);
  tailLight.position.set(0, isDirt ? 0.88 : isScooter ? 0.66 : 0.80, rearZ - (isSport ? 0.14 : 0.08));
  leanGroup.add(tailLight);

  // Subtle underglow
  const underglowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  if (!far) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, wheelbase * 0.55), underglowMat);
    glow.position.y = 0.24;
    leanGroup.add(glow);
  }

  // Rider mesh (visible when occupied by player or NPC traffic)
  const riderGroup = far ? undefined : buildRider(leanGroup, style, accent);

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, wheelbase * 1.45),
    new THREE.MeshBasicMaterial({ map: options.shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;

  // Headlight ground cone
  let headlightGlow: THREE.Mesh | undefined;
  if (!far) {
    root.add(shadow);
    if (falloff) {
      headlightGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.35, 6.2),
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
    wheels,
    frontSteering,
    headlightGlow,
    underglowMat,
    tailLightMat,
    sirenRed: undefined as THREE.Mesh | undefined,
    sirenBlue: undefined as THREE.Mesh | undefined,
  };
}
