import * as THREE from 'three';
import { sculptedPositions } from './sculptedMeshes.generated';

/** Procedural glowing neon signboard texture for landmarks */
export function createNeonSignTexture(
  label: string,
  neonHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090714';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = neonHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.shadowColor = neonHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

type SculptedPart = keyof typeof sculptedPositions;
const sculptedGeometry = new Map<SculptedPart, THREE.BufferGeometry>();
/** Baked, watertight Sculta meshes, shared by all instances at runtime. */
function sculpt(part: SculptedPart, material: THREE.Material, x: number, y: number, z: number) {
  let geometry = sculptedGeometry.get(part);
  if (!geometry) {
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(sculptedPositions[part], 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    sculptedGeometry.set(part, geometry);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(x, y, z);
  return mesh;
}

/** One draw per material for repeated architectural detailing. */
function boxBatch(group: THREE.Group, material: THREE.Material,
  boxes: Array<[number, number, number, number, number, number]>) {
  if (!boxes.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, boxes.length);
  const m = new THREE.Matrix4();
  boxes.forEach(([x,y,z,w,h,d], i) => {
    m.makeScale(w,h,d).setPosition(x,y,z);
    mesh.setMatrixAt(i,m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}


const glowTextures = new WeakMap<THREE.Texture, THREE.CanvasTexture>();
export function createLightFalloff(sceneKey: THREE.Texture) {
  let tex = glowTextures.get(sceneKey);
  if (!tex) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d')!;
    const g=ctx.createRadialGradient(64,64,0,64,64,62);
    g.addColorStop(0,'rgba(255,255,255,.85)');
    g.addColorStop(.38,'rgba(255,255,255,.38)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    tex=new THREE.CanvasTexture(canvas);
    glowTextures.set(sceneKey,tex);
  }
  return tex;
}

interface SceneDetailMaps {
  fabricBump: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
}

const sceneDetailMapCache = new WeakMap<THREE.Texture, SceneDetailMaps>();

function makeProceduralBump(
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function getSceneDetailMaps(sceneKey: THREE.Texture): SceneDetailMaps {
  let maps = sceneDetailMapCache.get(sceneKey);
  if (!maps) {
    // Diagonal woven twill fabric micro-grain
    const fabricBump = makeProceduralBump(128, 3, 3, (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const weave = ((x + y) >> 1) % 2 === 0 ? 156 : 104;
          const jitter = ((x * 37 + y * 73) % 19) - 9;
          const v = Math.max(0, Math.min(255, weave + jitter));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    });

    // Vulcanized rubber tire tread & sidewall rib bump
    const tireTreadBump = makeProceduralBump(128, 4, 2, (ctx, s) => {
      ctx.fillStyle = '#a8a8a8';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#242424';
      ctx.lineWidth = 4;
      for (let i = -s; i < s * 2; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 28, s * 0.5);
        ctx.lineTo(i, s);
        ctx.stroke();
      }
      ctx.fillStyle = '#363636';
      ctx.fillRect(0, s * 0.46, s, 6);
    });

    // Fine directional brushed steel / aluminum grain
    const brushedMetalBump = makeProceduralBump(128, 2, 2, (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        const v = 112 + ((y * 53 + (y % 5) * 17) % 34);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, s, 1);
      }
    });

    // Organic pebbled leather grain
    const leatherBump = makeProceduralBump(128, 2, 2, (ctx, s) => {
      ctx.fillStyle = '#747474';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) {
        const px = (i * 47) % s;
        const py = (i * 83) % s;
        const r = 2 + (i % 3);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(185,185,185,0.45)' : 'rgba(62,62,62,0.45)';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    maps = { fabricBump, tireTreadBump, brushedMetalBump, leatherBump };
    sceneDetailMapCache.set(sceneKey, maps);
  }
  return maps;
}

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  ringMesh?: THREE.Mesh;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  headlightGlow?: THREE.Mesh;
  underglowMat: THREE.MeshStandardMaterial;
}

/** Soft radial ground contact shadow texture */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Articulated composite 3D humanoid character with realistic PBR fabrics,
 * sculpted anatomy, facial contours, and tailored accessories.
 * Pivots at bottom-center (y = 0) so boots sit flush on the sidewalk.
 */
export function createCharacterModel(
  variant:
    | 'player'
    | 'zoya'
    | 'marco'
    | 'elena'
    | 'marcus'
    | 'meera'
    | 'aarav'
    | 'rohan'
    | 'nisha'
    | 'kabir'
    | 'maya'
    | 'devika'
    | 'tariq'
    | 'sid'
    | 'citizen',
  shadowTex: THREE.Texture,
  citizenPalette?: {
    jacket: number;
    accent: number;
    pants: number;
    skin: number;
    hair: number;
  }
): CharacterRig {
  const group = new THREE.Group();
  const detailMaps = getSceneDetailMaps(shadowTex);

  const palette =
    variant === 'citizen'
      ? {
          jacket: citizenPalette?.jacket ?? 0x252042,
          accent: citizenPalette?.accent ?? 0x38bdf8,
          pants: citizenPalette?.pants ?? 0x161a2b,
          skin: citizenPalette?.skin ?? 0xdba984,
          hair: citizenPalette?.hair ?? 0x15141c,
          ring: 0x38bdf8,
        }
      : {
          player: {
            jacket: 0xe5c8a6,
            accent: 0x388e82,
            pants: 0x364942,
            skin: 0xe6be9c,
            hair: 0x111827,
            ring: 0x52d9bf,
          },
          zoya: {
            jacket: 0x1c1426,
            accent: 0xfb7185,
            pants: 0x141625,
            skin: 0xe2b18d,
            hair: 0x1a111b,
            ring: 0xfb7185,
          },
          marco: {
            jacket: 0x2b2d26,
            accent: 0x22d3ee,
            pants: 0x1c1e1b,
            skin: 0xd9a882,
            hair: 0x27272a,
            ring: 0x22d3ee,
          },
          elena: {
            jacket: 0x3b2f2f,
            accent: 0xf59e0b,
            pants: 0x1f2438,
            skin: 0xf0cbb0,
            hair: 0x291a16,
            ring: 0xf59e0b,
          },
          marcus: {
            jacket: 0x1a1c29,
            accent: 0xf43f8e,
            pants: 0x11131d,
            skin: 0xc69572,
            hair: 0x111116,
            ring: 0xf43f8e,
          },
          meera: {
            jacket: 0xeaf6f4,
            accent: 0x10b981,
            pants: 0x0f766e,
            skin: 0xdca886,
            hair: 0x171419,
            ring: 0x10b981,
          },
          aarav: {
            jacket: 0x0ea5e9,
            accent: 0xf97316,
            pants: 0x1e293b,
            skin: 0xd8a37f,
            hair: 0x12131a,
            ring: 0x38bdf8,
          },
          rohan: {
            jacket: 0x4c1026,
            accent: 0x10b981,
            pants: 0x14131c,
            skin: 0xd8a47f,
            hair: 0x141218,
            ring: 0x10b981,
          },
          nisha: {
            jacket: 0x111a36,
            accent: 0x22d3ee,
            pants: 0x0f172a,
            skin: 0xd7a17c,
            hair: 0x0e1320,
            ring: 0x22d3ee,
          },
          kabir: {
            jacket: 0x2a1f18,
            accent: 0xf59e0b,
            pants: 0x1b191a,
            skin: 0xcf9770,
            hair: 0x171312,
            ring: 0xf59e0b,
          },
          maya: {
            jacket: 0x3b185f,
            accent: 0xe879f9,
            pants: 0x171526,
            skin: 0xeecbb0,
            hair: 0x14121d,
            ring: 0xe879f9,
          },
          devika: {
            jacket: 0x450d26,
            accent: 0xf43f8e,
            pants: 0x1c101b,
            skin: 0xdba784,
            hair: 0x181116,
            ring: 0xf43f8e,
          },
          tariq: {
            jacket: 0x0f243a,
            accent: 0x38bdf8,
            pants: 0x131d29,
            skin: 0xc28d68,
            hair: 0x4b5563,
            ring: 0x38bdf8,
          },
          sid: {
            jacket: 0x6ec5f5,
            accent: 0x0284c7,
            pants: 0x2c3648,
            skin: 0xc9926b,
            hair: 0x131620,
            ring: 0x38bdf8,
          },
        }[variant];

  const jacketSheen = new THREE.Color(palette.jacket).lerp(new THREE.Color(0xe2e8f0), 0.32);
  const pantsSheen = new THREE.Color(palette.pants).lerp(new THREE.Color(0xcbd5e1), 0.22);
  const hairSheen = new THREE.Color(palette.hair).lerp(new THREE.Color(0x94a3b8), 0.25);

  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: palette.jacket,
    roughness: variant === 'player' ? 0.56 : 0.78,
    metalness: variant === 'player' ? 0.16 : 0.05,
    bumpMap: detailMaps.fabricBump,
    bumpScale: 0.012,
    sheen: 0.42,
    sheenRoughness: 0.68,
    sheenColor: jacketSheen,
    envMapIntensity: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    emissive: palette.accent,
    emissiveIntensity: 0.75,
    roughness: 0.22,
    metalness: 0.45,
  });
  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: palette.pants,
    roughness: 0.84,
    metalness: 0.04,
    bumpMap: detailMaps.fabricBump,
    bumpScale: 0.014,
    sheen: 0.28,
    sheenRoughness: 0.76,
    sheenColor: pantsSheen,
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: 0x12141c,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
    bumpMap: detailMaps.leatherBump,
    bumpScale: 0.008,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x090a0e,
    roughness: 0.94,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: palette.skin,
    roughness: 0.54,
    metalness: 0.0,
    sheen: 0.18,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xffd6b8),
    clearcoat: 0.05,
    clearcoatRoughness: 0.72,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: palette.hair,
    roughness: 0.62,
    metalness: 0.04,
    sheen: 0.32,
    sheenRoughness: 0.55,
    sheenColor: hairSheen,
  });
  const hardwareMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.24,
    metalness: 0.88,
    bumpMap: detailMaps.brushedMetalBump,
    bumpScale: 0.004,
  });
  const shirtColor =
    variant === 'sid' || variant === 'rohan'
      ? 0xf1f5f9
      : variant === 'meera'
      ? 0x0f766e
      : 0x1e2433;
  const shirtMat = new THREE.MeshPhysicalMaterial({
    color: shirtColor,
    roughness: 0.82,
    metalness: 0.02,
    bumpMap: detailMaps.fabricBump,
    bumpScale: 0.008,
    sheen: 0.22,
    sheenRoughness: 0.75,
  });

  // Ground contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  // Subtle neon ground locator ring for NPCs & player (omitted on ambient citizens)
  let ringMesh: THREE.Mesh | undefined;
  if (variant !== 'citizen') {
    ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.88, 32),
      new THREE.MeshBasicMaterial({
        color: palette.ring,
        transparent: true,
        opacity: variant === 'player' ? 0.45 : 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    group.add(ringMesh);
  }

  // Articulated Left & Right Legs (pivoting at hip y = 0.84) with realistic thigh-knee-calf taper
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.84, 0);

    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.114, 10, 8), pantsMat);
    hipCap.position.y = -0.02;
    legPivot.add(hipCap);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.114, 0.094, 0.36, 12),
      pantsMat
    );
    thigh.position.y = -0.20;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.094, 10, 8), pantsMat);
    knee.scale.set(0.98, 0.92, 0.94);
    knee.position.set(0, -0.39, 0.015);
    legPivot.add(knee);

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.075, 0.33, 12),
      pantsMat
    );
    calf.position.y = -0.56;
    calf.castShadow = true;
    legPivot.add(calf);

    // Tailored trouser hem cuff above the boot collar
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.085, 0.052, 12),
      pantsMat
    );
    cuff.position.y = -0.70;
    legPivot.add(cuff);

    const boot = sculpt('boot', bootMat, 0.238, 0.174, 0.37);
    boot.position.set(0, -0.752, 0.048);
    boot.castShadow = true;
    legPivot.add(boot);

    const sole = sculpt('chamfer', soleMat, 0.252, 0.048, 0.386);
    sole.position.set(0, -0.816, 0.048);
    legPivot.add(sole);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.165);
  const rightLeg = makeLeg(0.165);
  group.add(leftLeg, rightLeg);

  // Upper Body Torso Group
  const torso = new THREE.Group();
  torso.position.y = 0.84;
  group.add(torso);

  // Main tailored jacket torso
  const chest = sculpt('jacket', jacketMat, 0.70, 0.76, 0.40);
  chest.position.y = 0.39;
  chest.castShadow = true;
  torso.add(chest);

  // Inner shirt V-placket + structured jacket collar transitioning to neck
  const innerShirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.34, 0.045),
    shirtMat
  );
  innerShirt.position.set(0, 0.56, 0.185);
  torso.add(innerShirt);

  const jacketCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.175, 0.11, 14, 1, false),
    jacketMat
  );
  jacketCollar.position.set(0, 0.76, -0.015);
  torso.add(jacketCollar);

  // Realistic leather waist belt + brushed metallic buckle
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.295, 0.295, 0.068, 16),
    bootMat
  );
  waistBelt.scale.set(1.12, 1, 0.70);
  waistBelt.position.set(0, 0.055, 0);
  torso.add(waistBelt);

  const beltBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.064, 0.028),
    hardwareMat
  );
  beltBuckle.position.set(0, 0.055, 0.21);
  torso.add(beltBuckle);

  // Character-specific garment silhouette details
  if (variant === 'marcus') {
    // Long noir trench coat skirt + upturned collar
    const coatTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 0.56, 14, 1, false),
      jacketMat
    );
    coatTail.position.y = -0.08;
    coatTail.castShadow = true;
    torso.add(coatTail);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.14, 14),
      jacketMat
    );
    collar.position.y = 0.78;
    torso.add(collar);
  } else if (variant === 'elena') {
    // Barista canvas apron front panel + amber pin
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.84, 0.06),
      new THREE.MeshPhysicalMaterial({
        color: 0x4b4237,
        roughness: 0.9,
        bumpMap: detailMaps.fabricBump,
        bumpScale: 0.015,
        sheen: 0.25,
      })
    );
    apron.position.set(0, 0.16, 0.17);
    torso.add(apron);
  } else if (variant === 'meera') {
    // Doctor's long crisp white lab coat tail + teal scrub V-panel + stethoscope loop
    const labCoatTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.36, 0.5, 14, 1, false),
      jacketMat
    );
    labCoatTail.position.y = -0.06;
    labCoatTail.castShadow = true;
    torso.add(labCoatTail);

    const scrubPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.56, 0.05),
      pantsMat
    );
    scrubPanel.position.set(0, 0.42, 0.16);
    torso.add(scrubPanel);

    const steth = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 8, 18, Math.PI * 1.15),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.72,
        roughness: 0.28,
      })
    );
    steth.rotation.x = Math.PI * 0.38;
    steth.rotation.z = Math.PI;
    steth.position.set(0, 0.68, 0.12);
    torso.add(steth);
  } else if (variant === 'aarav') {
    // Bright orange hoodie chest stripe + mini backpack
    const hoodieStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.16, 0.36),
      accentMat
    );
    hoodieStripe.position.set(0, 0.28, 0);
    torso.add(hoodieStripe);

    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.48, 0.2),
      new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        roughness: 0.64,
        bumpMap: detailMaps.fabricBump,
        bumpScale: 0.012,
      })
    );
    backpack.position.set(0, 0.4, -0.24);
    backpack.castShadow = true;
    torso.add(backpack);
  } else if (variant === 'zoya') {
    // Cropped neon-rose street jacket hem + crossbody leather bag
    const cropBelt = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.09, 0.36),
      accentMat
    );
    cropBelt.position.set(0, 0.08, 0);
    torso.add(cropBelt);

    const crossbodyBag = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, 0.24),
      new THREE.MeshPhysicalMaterial({
        color: 0xfb7185,
        roughness: 0.32,
        metalness: 0.22,
        clearcoat: 0.35,
        bumpMap: detailMaps.leatherBump,
        bumpScale: 0.008,
      })
    );
    crossbodyBag.position.set(-0.34, 0.08, 0.05);
    torso.add(crossbodyBag);
  } else if (variant === 'rohan') {
    // Casino pit-boss tailored velvet tuxedo tail + golden tie/pocket square
    const tuxTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.34, 0.34, 14, 1, false),
      jacketMat
    );
    tuxTail.position.y = -0.02;
    torso.add(tuxTail);
    const goldTie = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.44, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.24 })
    );
    goldTie.position.set(0, 0.46, 0.2);
    torso.add(goldTie);
  } else if (variant === 'nisha') {
    // High-tech illuminated cybertech collar + wrist deck strap
    const techCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.16, 14, 1, true),
      jacketMat
    );
    techCollar.position.y = 0.78;
    const collarGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.245, 0.018, 8, 20),
      accentMat
    );
    collarGlow.rotation.x = Math.PI / 2;
    collarGlow.position.y = 0.85;
    torso.add(techCollar, collarGlow);
  } else if (variant === 'kabir') {
    // Warm saffron street-chef apron
    const chefApron = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.86, 0.07),
      new THREE.MeshPhysicalMaterial({
        color: 0xd97706,
        roughness: 0.85,
        bumpMap: detailMaps.fabricBump,
        bumpScale: 0.014,
      })
    );
    chefApron.position.set(0, 0.14, 0.17);
    torso.add(chefApron);
  } else if (variant === 'maya') {
    // Glowing neon DJ headphones resting around neck
    const djBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.028, 8, 18, Math.PI * 1.3),
      accentMat
    );
    djBand.rotation.x = Math.PI * 0.45;
    djBand.rotation.z = Math.PI;
    djBand.position.set(0, 0.74, 0.08);
    torso.add(djBand);
  } else if (variant === 'devika') {
    // Regal rose-gold evening coat skirt + gold collar sash
    const gownTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.44, 0.62, 14, 1, false),
      jacketMat
    );
    gownTail.position.y = -0.1;
    gownTail.castShadow = true;
    const sash = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.08, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.25 })
    );
    sash.position.set(0, 0.14, 0);
    torso.add(gownTail, sash);
  } else if (variant === 'tariq') {
    // Heavy sea captain peacoat skirt + high storm collar
    const peaTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.42, 0.54, 14, 1, false),
      jacketMat
    );
    peaTail.position.y = -0.08;
    peaTail.castShadow = true;
    const stormCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.27, 0.17, 14),
      jacketMat
    );
    stormCollar.position.y = 0.79;
    torso.add(peaTail, stormCollar);
  } else if (variant === 'sid') {
    // Everyday corporate navy necktie + crisp Apex Corp hanging ID badge lanyard
    const navyTie = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.44, 0.045),
      new THREE.MeshPhysicalMaterial({ color: 0x1e3a5f, roughness: 0.48, metalness: 0.08, sheen: 0.4 })
    );
    navyTie.position.set(0, 0.45, 0.21);
    const tieKnot = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.08, 0.055),
      new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.48 })
    );
    tieKnot.position.set(0, 0.69, 0.215);
    const lanyardStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.015, 6, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.65 })
    );
    lanyardStrap.rotation.x = Math.PI * 0.68;
    lanyardStrap.position.set(0, 0.58, 0.14);
    const idCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.15, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 })
    );
    idCard.position.set(0.13, 0.33, 0.218);
    const idHeader = new THREE.Mesh(
      new THREE.BoxGeometry(0.112, 0.032, 0.022),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
    );
    idHeader.position.set(0.13, 0.39, 0.219);
    torso.add(navyTie, tieKnot, lanyardStrap, idCard, idHeader);
  }

  // Sculpted neck, seams, tailored symmetric lapels, and metallic zipper pull
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.116, 0.19, 14), skinMat);
  neck.position.y = 0.80;
  torso.add(neck);

  const seamMat = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.82 });
  const clothDetails: Array<[number, number, number, number, number, number]> = [
    [0, 0.38, 0.205, 0.02, 0.55, 0.016],
    [-0.18, 0.34, 0.19, 0.14, 0.04, 0.025],
    [0.18, 0.34, 0.19, 0.14, 0.04, 0.025],
  ];
  boxBatch(torso, seamMat, clothDetails);

  for (const side of [-1, 1]) {
    const lapel = sculpt('chamfer', jacketMat, 0.075, 0.23, 0.036);
    lapel.position.set(side * 0.115, 0.62, 0.188);
    lapel.rotation.z = side * 0.34;
    torso.add(lapel);
  }
  const accentPin = sculpt('chamfer', accentMat, 0.085, 0.055, 0.032);
  accentPin.position.set(0.19, 0.53, 0.198);
  torso.add(accentPin);

  // Sculpted anatomical shoulder caps
  const shoulderGeo = new THREE.SphereGeometry(0.132, 12, 10);
  const leftShoulder = new THREE.Mesh(shoulderGeo, jacketMat);
  leftShoulder.scale.set(0.96, 1.02, 0.92);
  leftShoulder.position.set(-0.365, 0.655, 0);
  const rightShoulder = new THREE.Mesh(shoulderGeo, jacketMat);
  rightShoulder.scale.set(0.96, 1.02, 0.92);
  rightShoulder.position.set(0.365, 0.655, 0);
  torso.add(leftShoulder, rightShoulder);

  // Articulated Arms with tapered upper arm, elbow, forearm, cuff, wristwatch, and sculpted hand
  const makeArm = (
    xOffset: number,
    prop:
      | 'none'
      | 'wrench'
      | 'espresso'
      | 'medkit'
      | 'drone_ctrl'
      | 'phone'
      | 'chip'
      | 'deck'
      | 'ladle'
      | 'camera'
      | 'clutch'
      | 'lantern'
      | 'briefcase'
      | 'chai_mug'
  ) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 0.66, 0);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.077, 0.24, 12),
      jacketMat
    );
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.077, 10, 8), jacketMat);
    elbow.position.y = -0.265;
    armPivot.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.062, 0.22, 12),
      jacketMat
    );
    forearm.position.y = -0.38;
    forearm.castShadow = true;
    armPivot.add(forearm);

    const sleeveCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.067, 0.042, 12),
      jacketMat
    );
    sleeveCuff.position.y = -0.485;
    armPivot.add(sleeveCuff);

    const wrist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.047, 0.045, 0.052, 10),
      skinMat
    );
    wrist.position.y = -0.515;
    armPivot.add(wrist);

    // Subtle metallic wristwatch on left wrist
    if (xOffset < 0) {
      const watchBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.022, 12),
        hardwareMat
      );
      watchBand.position.y = -0.51;
      const watchFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12),
        new THREE.MeshPhysicalMaterial({
          color: 0x090d18,
          roughness: 0.1,
          clearcoat: 1.0,
        })
      );
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(-0.048, -0.51, 0.008);
      armPivot.add(watchBand, watchFace);
    }

    // Sculpted anatomical palm + fingers + opposing thumb
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), skinMat);
    palm.scale.set(0.74, 1.06, 0.90);
    palm.position.set(0, -0.568, 0.008);
    armPivot.add(palm);

    const fingers = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.036, 0.042, 4, 8),
      skinMat
    );
    fingers.scale.set(0.75, 1, 1.15);
    fingers.position.set(0, -0.612, 0.018);
    armPivot.add(fingers);

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.017, 0.038, 4, 6),
      skinMat
    );
    thumb.position.set(-Math.sign(xOffset) * 0.044, -0.565, 0.048);
    thumb.rotation.x = 0.55;
    thumb.rotation.z = Math.sign(xOffset) * 0.35;
    armPivot.add(thumb);

    if (prop === 'wrench') {
      // Marco's brushed chrome wrench prop
      const wrenchMat = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        metalness: 0.92,
        roughness: 0.18,
        bumpMap: detailMaps.brushedMetalBump,
        bumpScale: 0.004,
      });
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.045, 0.44),
        wrenchMat
      );
      handle.position.set(0, -0.56, 0.18);
      armPivot.add(handle);
      const jaw = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.024, 8, 14, Math.PI * 1.45),
        wrenchMat
      );
      jaw.rotation.x = Math.PI / 2;
      jaw.position.set(0, -0.56, 0.4);
      armPivot.add(jaw);
    } else if (prop === 'espresso') {
      // Elena's Midnight Synth espresso cup
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.055, 0.16, 12),
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          roughness: 0.45,
        })
      );
      cup.position.set(0, -0.56, 0.12);
      const sleeveBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074, 0.064, 0.06, 12),
        accentMat
      );
      sleeveBand.position.set(0, -0.56, 0.12);
      armPivot.add(cup, sleeveBand);
    } else if (prop === 'medkit') {
      // Dr. Meera's emergency trauma medkit
      const kitBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.24, 0.3),
        new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.3, clearcoat: 0.4 })
      );
      kitBox.position.set(0.02, -0.66, 0.06);
      const crossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.13, 0.045),
        accentMat
      );
      crossV.position.set(0.02, -0.66, 0.06);
      const crossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.045, 0.13),
        accentMat
      );
      crossH.position.set(0.02, -0.66, 0.06);
      armPivot.add(kitBox, crossV, crossH);
    } else if (prop === 'drone_ctrl') {
      // Aarav's drone controller
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.08, 0.18),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.85,
          roughness: 0.25,
        })
      );
      pad.position.set(0, -0.56, 0.14);
      armPivot.add(pad);
    } else if (prop === 'phone') {
      // Zoya's sleek smartphone
      const phone = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.175, 0.02),
        new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          emissive: 0xfb7185,
          emissiveIntensity: 0.9,
          roughness: 0.1,
          metalness: 0.6,
          clearcoat: 1.0,
        })
      );
      phone.position.set(0, -0.56, 0.12);
      phone.rotation.x = -0.35;
      armPivot.add(phone);
    } else if (prop === 'chip') {
      // Rohan Ace's VIP casino chip
      const chip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.022, 16),
        accentMat
      );
      chip.rotation.x = Math.PI / 2;
      chip.position.set(0, -0.56, 0.12);
      armPivot.add(chip);
    } else if (prop === 'deck') {
      // Nisha's holo-cyberdeck tablet
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.036, 0.18),
        new THREE.MeshPhysicalMaterial({
          color: 0x090f20,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.9,
          roughness: 0.18,
          metalness: 0.65,
          clearcoat: 0.8,
        })
      );
      deck.position.set(0, -0.56, 0.15);
      armPivot.add(deck);
    } else if (prop === 'ladle') {
      // Kabir's polished steel wok ladle
      const steel = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.18,
        bumpMap: detailMaps.brushedMetalBump,
        bumpScale: 0.004,
      });
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.44), steel);
      shaft.position.set(0, -0.56, 0.18);
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, Math.PI * 0.45), steel);
      scoop.position.set(0, -0.57, 0.4);
      armPivot.add(shaft, scoop);
    } else if (prop === 'camera') {
      // Maya's indie 35mm cinema camera
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.6 })
      );
      body.position.set(0, -0.56, 0.14);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.12, 14), accentMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, -0.56, 0.28);
      armPivot.add(body, lens);
    } else if (prop === 'clutch') {
      // Devika's sleek rose-gold VIP clutch
      const clutch = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.13, 0.06),
        new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, metalness: 0.84, roughness: 0.2, clearcoat: 0.6 })
      );
      clutch.position.set(0, -0.58, 0.12);
      armPivot.add(clutch);
    } else if (prop === 'lantern') {
      // Captain Tariq's warm glowing brass harbor lantern
      const frame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.1, 0.24, 10),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.1,
          roughness: 0.3,
        })
      );
      frame.position.set(0, -0.68, 0.12);
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.08, 10),
        new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.85, roughness: 0.3 })
      );
      cap.position.set(0, -0.54, 0.12);
      armPivot.add(frame, cap);
    } else if (prop === 'briefcase') {
      // Sid's pebbled dark leather corporate laptop briefcase
      const bagMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e2430,
        roughness: 0.46,
        metalness: 0.15,
        clearcoat: 0.28,
        bumpMap: detailMaps.leatherBump,
        bumpScale: 0.01,
      });
      const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.40), bagMat);
      caseBody.position.set(0.03, -0.71, 0.04);
      caseBody.castShadow = true;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12, Math.PI), bagMat);
      handle.rotation.y = Math.PI / 2;
      handle.position.set(0.03, -0.57, 0.04);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.035, 0.06), hardwareMat);
      clasp.position.set(0.03, -0.63, 0.04);
      armPivot.add(caseBody, handle, clasp);
    } else if (prop === 'chai_mug') {
      // Sid's warm glazed ceramic office filter-chai mug
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.056, 0.13, 12),
        new THREE.MeshPhysicalMaterial({ color: 0xe6b98a, roughness: 0.32, clearcoat: 0.55 })
      );
      mug.position.set(0, -0.55, 0.11);
      const chaiTop = new THREE.Mesh(
        new THREE.CircleGeometry(0.052, 10),
        new THREE.MeshStandardMaterial({ color: 0x4e2d18, roughness: 0.18 })
      );
      chaiTop.rotation.x = -Math.PI / 2;
      chaiTop.position.set(0, -0.483, 0.11);
      armPivot.add(mug, chaiTop);
    }

    return armPivot;
  };

  const leftArm = makeArm(-0.375, variant === 'sid' ? 'chai_mug' : 'none');
  const propByVariant: Record<string, Parameters<typeof makeArm>[1]> = {
    marco: 'wrench',
    elena: 'espresso',
    meera: 'medkit',
    aarav: 'drone_ctrl',
    zoya: 'phone',
    rohan: 'chip',
    nisha: 'deck',
    kabir: 'ladle',
    maya: 'camera',
    devika: 'clutch',
    tariq: 'lantern',
    sid: 'briefcase',
  };
  const rightArm = makeArm(0.375, propByVariant[variant] ?? 'none');
  torso.add(leftArm, rightArm);

  // Articulated Head Pivot with realistic oval jawline, brow ridge, layered hair, and expressive eyes
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.222, 20, 16), skinMat);
  skull.scale.set(0.88, 1.08, 0.94);
  skull.position.y = 0.02;
  skull.castShadow = true;
  head.add(skull);

  // Tapered chin / jawline contour
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  jaw.scale.set(0.84, 0.88, 0.92);
  jaw.position.set(0, -0.105, 0.022);
  head.add(jaw);

  // Subtle brow ridge
  const browRidge = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8), skinMat);
  browRidge.scale.set(1.06, 0.24, 0.58);
  browRidge.position.set(0, 0.068, 0.135);
  head.add(browRidge);

  // Layered hair cap + back occipital volume + temple sideburns
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.236, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCrown.scale.set(0.92, 1.08, 0.98);
  hairCrown.position.set(0, 0.04, -0.015);
  head.add(hairCrown);

  const hairBackBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 14, 10),
    hairMat
  );
  hairBackBase.scale.set(0.92, 0.92, 0.72);
  hairBackBase.position.set(0, -0.01, -0.085);
  head.add(hairBackBase);

  for (const side of [-1, 1]) {
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.07), hairMat);
    temple.position.set(side * 0.188, 0.045, 0.025);
    head.add(temple);
  }

  if (variant === 'elena' || variant === 'meera' || variant === 'devika') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), hairMat);
    bun.position.set(0, variant === 'devika' ? 0.22 : variant === 'meera' ? 0.18 : 0.14, -0.14);
    head.add(bun);
  } else if (variant === 'marcus') {
    // Undercover tactical earpiece LED
    const earpiece = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      accentMat
    );
    earpiece.position.set(0.215, -0.02, 0.02);
    head.add(earpiece);
  } else if (variant === 'aarav') {
    // Child-sized shorter body scale + playful hair tuft
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), hairMat);
    tuft.position.set(0.04, 0.23, 0.08);
    head.add(tuft);
    group.scale.set(0.72, 0.72, 0.72);
  } else if (variant === 'zoya' || variant === 'maya') {
    // Flowing dark wavy hair / chic bob + neon highlight streak
    const hairBack = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.175, variant === 'maya' ? 0.18 : 0.28, 8, 12),
      hairMat
    );
    hairBack.position.set(0, -0.05, -0.13);
    head.add(hairBack);

    const hairStreak = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.2, 0.045),
      accentMat
    );
    hairStreak.position.set(0.175, -0.04, 0.045);
    head.add(hairStreak);
    group.scale.set(0.95, 0.96, 0.95);
  } else if (variant === 'nisha') {
    // Cyber netrunner asymmetrical cyan hair streak
    const cyberStreak = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.24, 0.055),
      accentMat
    );
    cyberStreak.position.set(-0.17, 0.02, 0.08);
    head.add(cyberStreak);
  } else if (variant === 'kabir') {
    // Night-market chef headband
    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.222, 0.032, 8, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.72, bumpMap: detailMaps.fabricBump, bumpScale: 0.01 })
    );
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 0.125;
    head.add(headband);
  } else if (variant === 'tariq') {
    // Peaked harbor captain cap with brass anchor badge
    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.265, 0.215, 0.13, 16),
      new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.65, bumpMap: detailMaps.fabricBump, bumpScale: 0.01 })
    );
    capCrown.position.set(0, 0.23, 0);
    const capBrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.31, 0.028, 0.22),
      new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.22, clearcoat: 0.65 })
    );
    capBrim.position.set(0, 0.16, 0.18);
    const anchorBadge = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.18 })
    );
    anchorBadge.position.set(0, 0.23, 0.235);
    head.add(capCrown, capBrim, anchorBadge);
  }

  // Sculpted ears, nose bridge + tip, natural skin-matched lips, and angled eyebrows
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
    ear.scale.set(0.58, 1.08, 0.68);
    ear.position.set(side * 0.198, -0.005, -0.005);
    head.add(ear);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.015, 0.02), hairMat);
    brow.position.set(side * 0.075, 0.066, 0.198);
    brow.rotation.z = side * -0.08;
    head.add(brow);
  }

  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.068, 0.045), skinMat);
  noseBridge.position.set(0, 0.012, 0.198);
  noseBridge.rotation.x = -0.18;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), skinMat);
  noseTip.scale.set(0.86, 0.85, 1.05);
  noseTip.position.set(0, -0.026, 0.222);
  head.add(noseBridge, noseTip);

  const lipColor = new THREE.Color(palette.skin).lerp(new THREE.Color(0x7c3b36), 0.45);
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColor,
    roughness: 0.48,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
  });
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.046, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, -0.095, 0.184);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.038, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.11, 0.181);
  head.add(upperLip, lowerLip);

  // Sleek polarized aviator/cyber shades for player, Marcus, and Nisha; realistic eyes with catchlights for all others
  if (variant === 'player' || variant === 'marcus' || variant === 'nisha') {
    const shadeFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.22,
      metalness: 0.88,
    });
    const shadeLensMat = new THREE.MeshPhysicalMaterial({
      color: 0x050a16,
      emissive: palette.accent,
      emissiveIntensity: variant === 'player' || variant === 'nisha' ? 0.36 : 0.14,
      roughness: 0.05,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.062, 0.022), shadeLensMat);
      lens.position.set(side * 0.078, 0.024, 0.208);
      lens.rotation.y = side * -0.14;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.026), shadeFrameMat);
      topBar.position.set(side * 0.078, 0.056, 0.208);
      topBar.rotation.y = side * -0.14;
      const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.21), shadeFrameMat);
      templeArm.position.set(side * 0.186, 0.032, 0.095);
      head.add(lens, topBar, templeArm);
    }
    const noseBridgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.013, 0.024), shadeFrameMat);
    noseBridgeBar.position.set(0, 0.042, 0.215);
    head.add(noseBridgeBar);
  } else {
    const scleraMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f5f0,
      roughness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    });
    const irisMat = new THREE.MeshPhysicalMaterial({
      color: variant === 'elena' || variant === 'maya' ? 0x3b4d3e : 0x2c231e,
      roughness: 0.18,
      clearcoat: 0.9,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x05070b });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), scleraMat);
      eye.scale.set(1.02, 0.66, 0.52);
      eye.position.set(side * 0.078, 0.024, 0.194);
      head.add(eye);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), irisMat);
      iris.scale.set(1, 1, 0.45);
      iris.position.set(side * 0.078, 0.024, 0.209);
      head.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), pupilMat);
      pupil.scale.set(1, 1, 0.4);
      pupil.position.set(side * 0.078, 0.024, 0.215);
      head.add(pupil);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 6, 6), catchlightMat);
      catchlight.position.set(side * 0.078 + 0.007, 0.031, 0.218);
      head.add(catchlight);
    }
    if (variant === 'sid') {
      // Smart dark rectangular office spectacles with realistic clearcoat lenses
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.55 });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.26,
        roughness: 0.06,
        metalness: 0.1,
        clearcoat: 1.0,
      });
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.066, 0.016), frameMat);
        rim.position.set(side * 0.08, 0.025, 0.222);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.048, 0.019), lensMat);
        lens.position.set(side * 0.08, 0.025, 0.222);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.20), frameMat);
        arm.position.set(side * 0.185, 0.03, 0.10);
        head.add(rim, lens, arm);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.016), frameMat);
      bridge.position.set(0, 0.032, 0.223);
      head.add(bridge);
    }
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, torso, head, ringMesh };
}

/**
 * High-craft realistic 3D Sports Car / Sedan / VCPD Police Interceptor
 * Faces +Z locally (so rotation.y aligns naturally with Math.atan2(dx, dz)).
 */
export function createVehicleModel(options: {
  bodyHex: string;
  accentHex: string;
  isPolice?: boolean;
  isSports?: boolean;
  shadowTex: THREE.Texture;
}): VehicleRig {
  const group = new THREE.Group();
  const detailMaps = getSceneDetailMaps(options.shadowTex);
  const len = options.isSports ? 4.8 : 4.4;
  const wid = options.isSports ? 2.15 : 2.0;

  // Multi-coat automotive metallic lacquer
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.bodyHex),
    roughness: 0.21,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  // Semi-transparent laminated tinted cabin glass revealing the cockpit inside
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1322,
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.74,
    ior: 1.52,
    envMapIntensity: 1.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x11141e,
    roughness: 0.68,
    metalness: 0.24,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.16,
    metalness: 0.94,
    bumpMap: detailMaps.brushedMetalBump,
    bumpScale: 0.004,
  });
  const interiorMat = new THREE.MeshPhysicalMaterial({
    color: 0x141720,
    roughness: 0.78,
    metalness: 0.05,
    bumpMap: detailMaps.leatherBump,
    bumpScale: 0.01,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(options.accentHex),
    emissive: new THREE.Color(options.accentHex),
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.35,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(wid * 1.46, len * 1.26),
    new THREE.MeshBasicMaterial({
      map: options.shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // Lower sculpted aerodynamic chassis
  const lowerBody = sculpt('car-body', bodyMat, wid, 0.66, len);
  lowerBody.position.y = 0.62;
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Sloped hood deck with subtle power bulge
  const hood = sculpt('chamfer', bodyMat, wid * 0.89, 0.19, len * 0.42);
  hood.position.set(0, 0.92, len * 0.22);
  hood.rotation.x = 0.08;
  group.add(hood);

  // Realistic dark interior cockpit visible through the tinted greenhouse
  const dash = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.22, 0.42), interiorMat);
  dash.position.set(0, 0.99, len * 0.11);
  const gaugeGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.07, 0.04),
    new THREE.MeshBasicMaterial({ color: options.isPolice ? 0x38bdf8 : 0x22d3ee })
  );
  gaugeGlow.position.set(-wid * 0.18, 1.05, len * 0.06);
  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.02, 8, 16),
    trimMat
  );
  steeringWheel.rotation.x = 0.35;
  steeringWheel.position.set(-wid * 0.18, 1.07, len * 0.03);
  group.add(dash, gaugeGlow, steeringWheel);

  for (const sx of [-wid * 0.19, wid * 0.19]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.11), interiorMat);
    seatBack.position.set(sx, 1.05, -len * 0.11);
    seatBack.rotation.x = -0.18;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.09), interiorMat);
    headrest.position.set(sx, 1.26, -len * 0.135);
    group.add(seatBack, headrest);
  }

  // Upper cabin & laminated reflective greenhouse
  const cabinHeight = options.isSports ? 0.56 : 0.70;
  const cabin = sculpt('car-cabin', glassMat, wid * 0.85, cabinHeight, len * 0.48);
  cabin.position.set(0, 1.12, -len * 0.06);
  cabin.castShadow = true;
  group.add(cabin);

  // Body-colored roof cap + subtle shark-fin roof antenna
  const roofY = options.isSports ? 1.42 : 1.49;
  const roof = sculpt('chamfer', bodyMat, wid * 0.66, 0.105, len * 0.30);
  roof.position.set(0, roofY, -len * 0.085);
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 4), bodyMat);
  sharkFin.rotation.x = -0.45;
  sharkFin.scale.set(0.55, 1, 1.8);
  sharkFin.position.set(0, roofY + 0.075, -len * 0.21);
  group.add(roof, sharkFin);

  // Front splitter & rear diffuser bumpers
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 1.02, 0.20, 0.22),
    trimMat
  );
  frontBumper.position.set(0, 0.42, len / 2);
  const frontSplitter = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 1.04, 0.045, 0.28),
    trimMat
  );
  frontSplitter.position.set(0, 0.31, len / 2 + 0.04);
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 1.02, 0.24, 0.22),
    trimMat
  );
  rearBumper.position.set(0, 0.44, -len / 2);
  group.add(frontBumper, frontSplitter, rearBumper);

  // Honeycomb front grille recess, hood intake vents, rocker skirts, rear diffuser & chrome accents
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.85, metalness: 0.2 });
  const grilleBoxes: Array<[number, number, number, number, number, number]> = [
    [0, 0.59, len * 0.492, wid * 0.48, 0.21, 0.07],
    [0, 0.45, -len * 0.495, wid * 0.72, 0.12, 0.07],
    [-wid * 0.18, 0.99, len * 0.24, 0.22, 0.025, 0.38],
    [wid * 0.18, 0.99, len * 0.24, 0.22, 0.025, 0.38],
  ];
  const chromeBoxes: Array<[number, number, number, number, number, number]> = [
    [0, 0.61, len * 0.505, wid * 0.44, 0.026, 0.03],
    [0, 0.64, len * 0.508, 0.12, 0.075, 0.03],
  ];
  for (const side of [-1, 1]) {
    grilleBoxes.push(
      [side * wid * 0.485, 0.36, 0, 0.04, 0.11, len * 0.46],
      [side * wid * 0.475, 0.77, -len * 0.06, 0.035, 0.035, 0.22]
    );
    // Flush brushed-chrome door handles
    chromeBoxes.push([side * wid * 0.502, 0.84, -len * 0.04, 0.028, 0.036, 0.18]);

    // Aerodynamic wing mirrors on angled dark stalks
    const mirrorStalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.065), trimMat);
    mirrorStalk.position.set(side * wid * 0.46, 1.03, len * 0.12);
    mirrorStalk.rotation.z = side * 0.32;
    const mirrorHousing = sculpt('chamfer', bodyMat, 0.22, 0.12, 0.18);
    mirrorHousing.position.set(side * wid * 0.52, 1.07, len * 0.115);
    group.add(mirrorStalk, mirrorHousing);
  }
  boxBatch(group, grilleMat, grilleBoxes);
  boxBatch(group, chromeMat, chromeBoxes);

  // Subtle side accent trim + underglow strip
  const stripeBoxes: Array<[number, number, number, number, number, number]> = [];
  for (const side of [-1, 1]) stripeBoxes.push([side * wid * 0.496, 0.74, 0, 0.02, 0.04, len * 0.40]);
  boxBatch(group, accentMat, stripeBoxes);

  const underglow = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.94, 0.045, len * 0.76),
    accentMat
  );
  underglow.position.y = 0.27;
  group.add(underglow);

  // Twin (or quad on sports) brushed stainless exhaust tips + illuminated rear license plate
  const exhaustGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.18, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustInnerGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.19, 10);
  exhaustInnerGeo.rotateX(Math.PI / 2);
  const exhaustOffsets = options.isSports
    ? [-wid * 0.30, -wid * 0.22, wid * 0.22, wid * 0.30]
    : [-wid * 0.27, wid * 0.27];
  for (const ex of exhaustOffsets) {
    const tip = new THREE.Mesh(exhaustGeo, chromeMat);
    tip.position.set(ex, 0.39, -len / 2 - 0.08);
    const bore = new THREE.Mesh(exhaustInnerGeo, grilleMat);
    bore.position.set(ex, 0.39, -len / 2 - 0.085);
    group.add(tip, bore);
  }

  const plateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.18, 0.03),
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    })
  );
  plateMesh.position.set(0, 0.50, -len / 2 - 0.09);
  group.add(plateMesh);

  // Sports aerodynamic rear wing with vertical endplates
  if (options.isSports) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.94, 0.065, 0.34),
      bodyMat
    );
    wing.position.set(0, 1.16, -len * 0.44);
    wing.rotation.x = 0.08;
    const strutGeo = new THREE.BoxGeometry(0.075, 0.26, 0.16);
    const endplateGeo = new THREE.BoxGeometry(0.04, 0.18, 0.38);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, trimMat);
      strut.position.set(side * wid * 0.32, 1.01, -len * 0.44);
      const plate = new THREE.Mesh(endplateGeo, trimMat);
      plate.position.set(side * wid * 0.47, 1.16, -len * 0.44);
      group.add(strut, plate);
    }
    group.add(wing);
  }

  // Multi-element LED projector headlights (+Z front) with amber corner turn indicators
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.3,
    roughness: 0.1,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });
  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.09), grilleMat);
    bezel.position.set(side * wid * 0.32, 0.66, len / 2 + 0.01);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.095, 0.06), headMat);
    drl.position.set(side * wid * 0.30, 0.66, len / 2 + 0.038);
    const turn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.06), amberMat);
    turn.position.set(side * wid * 0.44, 0.66, len / 2 + 0.036);
    group.add(bezel, drl, turn);
  }

  // Smoked rear taillight housing + crisp full-width LED tailbar (-Z rear)
  const tailHousing = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.92, 0.17, 0.08),
    grilleMat
  );
  tailHousing.position.set(0, 0.68, -len / 2 - 0.01);
  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.88, 0.105, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.1,
    })
  );
  tailBar.position.set(0, 0.68, -len / 2 - 0.032);
  group.add(tailHousing, tailBar);

  // Soft headlight projection plane on asphalt ahead of car
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
    map: createLightFalloff(options.shadowTex),
    blending: THREE.AdditiveBlending,
  });
  const headlightGlow = new THREE.Mesh(new THREE.PlaneGeometry(wid * 2.1, 7.8), beamMat);
  headlightGlow.rotation.x = -Math.PI / 2;
  headlightGlow.position.set(0, 0.056, len / 2 + 3.1);
  group.add(headlightGlow);

  // 4 Rotating 3D Wheels: vulcanized treaded tire + deep alloy rim + drilled brake disc + painted caliper
  const tireGeo = new THREE.CylinderGeometry(0.385, 0.385, 0.31, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0e1016,
    roughness: 0.88,
    metalness: 0.04,
    bumpMap: detailMaps.tireTreadBump,
    bumpScale: 0.018,
  });
  const rimGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.324, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const rimInnerGeo = new THREE.CylinderGeometry(0.205, 0.205, 0.332, 16);
  rimInnerGeo.rotateZ(Math.PI / 2);
  const rotorGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.05, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.18,
    metalness: 0.92,
    bumpMap: detailMaps.brushedMetalBump,
    bumpScale: 0.005,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.34,
    metalness: 0.85,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: options.isPolice ? 0x2563eb : 0xdc2626,
    roughness: 0.32,
    metalness: 0.45,
  });

  const wheelOffsets: Array<[number, number]> = [
    [-wid / 2 + 0.04, len * 0.31],
    [wid / 2 - 0.04, len * 0.31],
    [-wid / 2 + 0.04, -len * 0.31],
    [wid / 2 - 0.04, -len * 0.31],
  ];

  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of wheelOffsets) {
    const sideSign = Math.sign(wx);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, 0.385, wz);
    tire.castShadow = true;

    const rim = new THREE.Mesh(rimGeo, rimMat);
    const rimWell = new THREE.Mesh(rimInnerGeo, grilleMat);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.set(sideSign * 0.08, 0, 0);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.09), caliperMat);
    caliper.position.set(sideSign * 0.09, 0.05, -0.11);
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.348, 12).rotateZ(Math.PI / 2), rimMat);
    tire.add(rim, rimWell, rotor, caliper, hubCap);

    // 5-spoke machined alloy star wheel
    const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.042, 0.22), rimMat, 5);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 5; i++) {
      matrix.makeRotationX((i * Math.PI * 2) / 5);
      matrix.setPosition(sideSign * 0.168, 0, 0);
      spokes.setMatrixAt(i, matrix);
    }
    spokes.instanceMatrix.needsUpdate = true;
    tire.add(spokes);

    group.add(tire);
    wheels.push(tire);
  }

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (options.isPolice) {
    // Crisp white VCPD interceptor door livery panels
    const policeWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    for (const side of [-1, 1]) {
      const doorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.44, len * 0.42),
        policeWhiteMat
      );
      doorPanel.position.set(side * (wid * 0.495), 0.65, -len * 0.03);
      group.add(doorPanel);

      // A-pillar tactical spotlight lamps
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), chromeMat);
      spot.position.set(side * (wid * 0.46), 1.16, len * 0.18);
      group.add(spot);
    }

    // Heavy matte-steel front interceptor push-bar / bullbar
    const bullbarBoxes: Array<[number, number, number, number, number, number]> = [
      [-wid * 0.23, 0.56, len / 2 + 0.16, 0.075, 0.44, 0.14],
      [wid * 0.23, 0.56, len / 2 + 0.16, 0.075, 0.44, 0.14],
      [0, 0.72, len / 2 + 0.18, wid * 0.54, 0.065, 0.07],
      [0, 0.52, len / 2 + 0.18, wid * 0.54, 0.065, 0.07],
    ];
    boxBatch(group, trimMat, bullbarBoxes);

    // Sleek polycarbonate roof lightbar housing + twin red/blue LED arrays
    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.085, 0.28),
      trimMat
    );
    barBase.position.set(0, roofY + 0.055, -0.08);
    group.add(barBase);

    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.13, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 2.6,
        roughness: 0.15,
      })
    );
    sirenRed.position.set(-0.32, roofY + 0.115, -0.08);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.13, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 2.6,
        roughness: 0.15,
      })
    );
    sirenBlue.position.set(0.32, roofY + 0.115, -0.08);
    const barCenter = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.135, 0.24),
      chromeMat
    );
    barCenter.position.set(0, roofY + 0.115, -0.08);
    group.add(sirenRed, sirenBlue, barCenter);

    // Rear trunk radio whip antenna
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.95, 6), chromeMat);
    whip.position.set(wid * 0.34, 1.38, -len * 0.42);
    whip.rotation.x = -0.14;
    group.add(whip);
  }

  return {
    group,
    wheels,
    sirenRed,
    sirenBlue,
    headlightGlow,
    underglowMat: accentMat,
  };
}

/**
 * 3D Architectural Curved Gooseneck Street Lamp with Cobra-Head LED Luminaire
 */
export function createStreetLamp3D(colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x36574e,
    metalness: 0.82,
    roughness: 0.32,
  });
  const trimRingMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.88,
    roughness: 0.26,
  });

  // Fluted cast-iron octagonal base plinth + collar molding
  const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.72, 8), poleMat);
  basePlinth.position.y = 0.36;
  const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.18, 12), trimRingMat);
  collarRing.position.y = 0.78;
  group.add(basePlinth, collarRing);

  // Tapered galvanized steel mast
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.145, 5.9, 12),
    poleMat
  );
  pole.position.y = 3.75;
  group.add(pole);

  // Smooth curved gooseneck cantilever arm
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 6.55, 0),
    new THREE.Vector3(0.08, 7.36, 0),
    new THREE.Vector3(1.36, 7.16, 0)
  );
  const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.068, 8, false), poleMat);
  group.add(arm);

  // Decorative tension strut
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 6), trimRingMat);
  brace.position.set(0.36, 6.72, 0);
  brace.rotation.z = -0.78;
  group.add(brace);

  // Aerodynamic cobra-head luminaire housing + recessed glowing LED glass diffuser
  const housing = sculpt('chamfer', poleMat, 0.96, 0.21, 0.44);
  housing.position.set(1.42, 7.16, 0);
  const heatSink = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.34), trimRingMat);
  heatSink.position.set(1.38, 7.28, 0);
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.09, 0.29),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 2.6,
      roughness: 0.15,
    })
  );
  bulb.position.set(1.44, 7.04, 0);
  group.add(housing, heatSink, bulb);

  return group;
}

/**
 * 3D Realistic Tactical VCPD Police Helicopter patrolling overhead during Bank Heist
 */
export function createPoliceChopper3D(): {
  group: THREE.Group;
  rotor: THREE.Group;
  beam: THREE.Mesh;
} {
  const group = new THREE.Group();
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.62,
    roughness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
    metalness: 0.2,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x081326,
    roughness: 0.06,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.24,
  });

  // Sculpted streamlined fuselage + rounded aerodynamic nose + glossy panoramic cockpit canopy
  const fuselage = sculpt('chamfer', darkMat, 2.05, 1.38, 3.8);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.02, 16, 12), darkMat);
  nose.scale.set(0.95, 0.66, 1.35);
  nose.position.set(0, -0.08, 1.85);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.98, 16, 12), canopyMat);
  canopy.scale.set(0.92, 0.64, 1.25);
  canopy.position.set(0, 0.16, 1.55);

  // VCPD crisp white side fuselage accent stripes
  for (const side of [-1, 1]) {
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 3.0), stripeMat);
    sideStripe.position.set(side * 1.03, -0.05, 0.0);
    group.add(sideStripe);
  }

  // Top twin-turbine engine cowling & exhaust nozzles
  const turbine = sculpt('chamfer', darkMat, 1.22, 0.56, 2.35);
  turbine.position.set(0, 0.86, -0.35);
  for (const side of [-0.32, 0.32]) {
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 0.45, 10).rotateX(Math.PI / 2),
      metalMat
    );
    exhaust.position.set(side, 0.88, -1.55);
    group.add(exhaust);
  }

  // Tapered cylindrical tail boom, swept vertical fin, horizontal tailplane, and tail rotor
  const tailBoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.42, 4.3, 12).rotateX(Math.PI / 2),
    darkMat
  );
  tailBoom.position.set(0, 0.26, -3.7);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.55, 0.92), darkMat);
  tailFin.position.set(0, 0.78, -5.65);
  tailFin.rotation.x = -0.24;
  const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.48), darkMat);
  tailPlane.position.set(0, 0.34, -4.65);
  const tailRotorHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.28, 10).rotateZ(Math.PI / 2),
    metalMat
  );
  tailRotorHub.position.set(0.18, 0.95, -5.7);
  const tailBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.12), metalMat);
  tailBlade1.position.set(0.26, 0.95, -5.7);
  const tailBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 1.15), metalMat);
  tailBlade2.position.set(0.26, 0.95, -5.7);

  // Tubular steel landing skids + cross struts
  for (const side of [-1, 1]) {
    const skid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 4.1, 10).rotateX(Math.PI / 2),
      metalMat
    );
    skid.position.set(side * 1.15, -1.18, 0.35);
    const skidTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.065, 0.55, 8).rotateX(Math.PI / 2 - 0.55),
      metalMat
    );
    skidTip.position.set(side * 1.15, -1.04, 2.55);
    group.add(skid, skidTip);

    for (const sz of [-0.75, 1.05]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), metalMat);
      strut.position.set(side * 0.92, -0.86, sz);
      strut.rotation.z = side * -0.42;
      group.add(strut);
    }
  }

  // Port (red) and Starboard (green) aviation nav beacons + nose FLIR turret
  const navRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  navRed.position.set(-1.08, -0.1, 0.4);
  const navGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  navGreen.position.set(1.08, -0.1, 0.4);
  const flirGimbal = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), darkMat);
  flirGimbal.position.set(0, -0.58, 2.15);

  group.add(
    fuselage,
    nose,
    canopy,
    turbine,
    tailBoom,
    tailFin,
    tailPlane,
    tailRotorHub,
    tailBlade1,
    tailBlade2,
    navRed,
    navGreen,
    flirGimbal
  );

  // Main rotor mast + hub + 4 swept blades
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.45, 10), metalMat);
  mast.position.set(0, 1.18, -0.1);
  group.add(mast);

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.38, -0.1);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 12), darkMat);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.045, 0.28), metalMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 7.6), metalMat);
  rotor.add(hub, b1, b2);
  group.add(rotor);

  // Volumetric spotlight cone sweeping downward
  const beamGeo = new THREE.ConeGeometry(8.5, 29, 20, 1, true);
  beamGeo.translate(0, -14.5, 0);
  const beam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beam.position.set(0, -0.62, 2.15);
  group.add(beam);

  return { group, rotor, beam };
}

/**
 * 3D Realistic Offshore Racing Getaway Speedboat & Pulsing Intercept Beacon at Harbor Pier 9
 */
export function createGetawayBoat3D(): {
  group: THREE.Group;
  boatHull: THREE.Group;
  beacon: THREE.Mesh;
  beaconRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const boatHull = new THREE.Group();
  group.add(boatHull);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.18,
    metalness: 0.55,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const whiteDeckMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.9,
  });
  const teakMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.56,
    metalness: 0.05,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.16,
  });
  const marineGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x071222,
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0xf43f8e,
    emissive: 0xf43f8e,
    emissiveIntensity: 2.0,
  });

  // Sculpted V-chine offshore hull + flared pointed bow + white gunwale cap
  const mainHull = sculpt('chamfer', hullMat, 2.65, 0.96, 6.2);
  mainHull.position.y = 0.26;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.52, 2.75, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.02, 0.58, 1);
  bow.position.set(0, 0.34, 4.18);

  const bowDeck = new THREE.Mesh(new THREE.ConeGeometry(1.38, 2.45, 4), whiteDeckMat);
  bowDeck.rotation.x = Math.PI / 2;
  bowDeck.rotation.y = Math.PI / 4;
  bowDeck.scale.set(1.0, 0.24, 1);
  bowDeck.position.set(0, 0.66, 3.85);

  const gunwaleLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 5.7), whiteDeckMat);
  gunwaleLeft.position.set(-1.18, 0.74, -0.1);
  const gunwaleRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 5.7), whiteDeckMat);
  gunwaleRight.position.set(1.18, 0.74, -0.1);

  // Warm teak cockpit flooring inlay
  const teakFloor = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 4.4), teakMat);
  teakFloor.position.set(0, 0.58, -0.45);

  // Raked wrap-around marine windshield + helm console + twin bolstered seats
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.56, 0.12), marineGlassMat);
  windshield.position.set(0, 1.02, 1.32);
  windshield.rotation.x = -0.52;
  for (const side of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 1.15), marineGlassMat);
    sideGlass.position.set(side * 1.04, 0.96, 0.76);
    boatHull.add(sideGlass);

    // Chrome bow rail posts
    const bowRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 2.1, 8).rotateX(Math.PI / 2),
      chromeMat
    );
    bowRail.position.set(side * 0.72, 0.92, 2.85);
    bowRail.rotation.y = side * -0.34;
    boatHull.add(bowRail);
  }

  const helmConsole = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 0.65), whiteDeckMat);
  helmConsole.position.set(0, 0.76, 1.05);
  const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 8, 16), chromeMat);
  helmWheel.position.set(0.45, 0.95, 0.68);
  helmWheel.rotation.x = 0.45;

  const seatMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.48, clearcoat: 0.25 });
  for (const sx of [-0.52, 0.52]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.58), seatMat);
    seatBase.position.set(sx, 0.74, -0.15);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.16), seatMat);
    seatBack.position.set(sx, 1.05, -0.40);
    seatBack.rotation.x = -0.15;
    boatHull.add(seatBase, seatBack);
  }

  // Twin high-output dark outboard racing motors at the stern transom
  for (const mx of [-0.52, 0.52]) {
    const cowling = sculpt('chamfer', hullMat, 0.46, 0.68, 0.68);
    cowling.position.set(mx, 0.78, -3.28);
    const lowerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.32), chromeMat);
    lowerUnit.position.set(mx, 0.22, -3.32);
    boatHull.add(cowling, lowerUnit);
  }

  // Neon waterline trim stripe + heist emerald duffel bag
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.10, 5.85), neonMat);
  stripe.position.y = 0.54;

  const duffel = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 0.65, 6, 10),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.32,
      roughness: 0.75,
    })
  );
  duffel.rotation.z = Math.PI / 2;
  duffel.position.set(0, 0.86, -1.65);

  boatHull.add(
    mainHull,
    bow,
    bowDeck,
    gunwaleLeft,
    gunwaleRight,
    teakFloor,
    windshield,
    helmConsole,
    helmWheel,
    stripe,
    duffel
  );

  // Tall translucent amber intercept beacon column visible across the harbor
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.5, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beacon.position.y = 11;
  group.add(beacon);

  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 3.1, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.12;
  group.add(beaconRing);

  return { group, boatHull, beacon, beaconRing };
}

/**
 * Composite 3D Dynamic Side-Quest Beacon (Ground Ring + Translucent Pillar + Spinning Crystal)
 */
export function createQuestBeacon3D(): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.9, 14, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  pillar.position.y = 7;
  group.add(pillar);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.65, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.7,
    })
  );
  crystal.position.y = 2.6;
  group.add(crystal);

  return { group, crystal, ring };
}

export interface ImpactBurstRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  sparks: Array<{
    mesh: THREE.Mesh;
    dirX: number;
    dirY: number;
    dirZ: number;
  }>;
  sparkMat: THREE.MeshBasicMaterial;
}

/**
 * Reusable zero-allocation 3D collision shockwave ring + radial spark burst
 */
export function createImpactBurst3D(): ImpactBurstRig {
  const group = new THREE.Group();
  group.visible = false;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.72, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  group.add(ring);

  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.36);
  const sparks: ImpactBurstRig['sparks'] = [];
  const count = 10;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 2) * 0.2;
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.position.set(0, 0.9, 0);
    group.add(mesh);
    sparks.push({
      mesh,
      dirX: Math.cos(a),
      dirY: 0.55 + (i % 3) * 0.32,
      dirZ: Math.sin(a),
    });
  }

  return { group, ring, ringMat, sparks, sparkMat };
}

export interface PoliceLockupRig {
  group: THREE.Group;
  redBeacon: THREE.Mesh;
  blueBeacon: THREE.Mesh;
}

/**
 * Composite 3D VCPD Police Holding Cell / Lockup (concrete plinth, steel bars,
 * reinforced back wall, roof frame, neon VCPD LOCKUP sign, and siren beacons).
 */
export function createPoliceLockupCell3D(maxAnisotropy: number): PoliceLockupRig {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e2233,
    roughness: 0.88,
    metalness: 0.08,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x131726,
    roughness: 0.78,
    metalness: 0.18,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.86,
  });
  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.65,
  });

  // Concrete security pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.28, 8.6), concreteMat);
  pad.position.y = 0.14;
  pad.receiveShadow = true;
  group.add(pad);

  // Rear concrete wall (+X side) & steel bench inside cell
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 7.6), wallMat);
  backWall.position.set(3.55, 2.24, 0);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 2.8), steelMat);
  bench.position.set(2.85, 0.56, 0);
  bench.castShadow = true;
  group.add(bench);

  // Overhead canopy slab & glowing trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.36, 8.2), darkFrameMat);
  roof.position.y = 4.42;
  roof.castShadow = true;
  group.add(roof);

  const neonTrimMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.9,
  });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 8.28), neonTrimMat);
  frontTrim.position.set(-4.05, 4.46, 0);
  group.add(frontTrim);

  // Corner heavy pillars
  const cornerGeo = new THREE.BoxGeometry(0.32, 4.16, 0.32);
  for (const [cx, cz] of [
    [-3.6, -3.6],
    [-3.6, 3.6],
    [3.6, -3.6],
    [3.6, 3.6],
  ]) {
    const post = new THREE.Mesh(cornerGeo, darkFrameMat);
    post.position.set(cx, 2.24, cz);
    post.castShadow = true;
    group.add(post);
  }

  // Vertical iron jail bars on front (-X), north (-Z), and south (+Z) faces
  const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 4.1, 8);
  for (let i = -3.0; i <= 3.01; i += 0.6) {
    // Front gate bars (-X facing Ocean Drive)
    const frontBar = new THREE.Mesh(barGeo, steelMat);
    frontBar.position.set(-3.6, 2.22, i);
    frontBar.castShadow = true;
    group.add(frontBar);

    // North & South side bars
    const northBar = new THREE.Mesh(barGeo, steelMat);
    northBar.position.set(i, 2.22, -3.6);
    group.add(northBar);

    const southBar = new THREE.Mesh(barGeo, steelMat);
    southBar.position.set(i, 2.22, 3.6);
    group.add(southBar);
  }

  // Horizontal locking cross-bars across the front gate
  const crossGeo = new THREE.BoxGeometry(0.14, 0.14, 7.2);
  for (const yPos of [1.45, 2.95]) {
    const cross = new THREE.Mesh(crossGeo, darkFrameMat);
    cross.position.set(-3.6, yPos, 0);
    group.add(cross);
  }

  // Illuminated "VCPD LOCKUP" neon signboard facing Ocean Drive (-X)
  const signTex = createNeonSignTexture('VCPD LOCKUP', '#EF4444', maxAnisotropy);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.55),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(-4.18, 5.42, 0);
  group.add(sign);

  // Flashing roof Red & Blue precinct beacons
  const redBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.38, 12),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
    })
  );
  redBeacon.position.set(-3.5, 4.78, -2.4);
  const blueBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.38, 12),
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 2.2,
    })
  );
  blueBeacon.position.set(-3.5, 4.78, 2.4);
  group.add(redBeacon, blueBeacon);

  return { group, redBeacon, blueBeacon };
}

/**
 * Sleek glowing 3D directional waypoint chevron that orbits cleanly around the player
 * pointing toward the active quest's (targetX, targetY) for effortless high-speed navigation.
 * Locally faces +Z so pointerPivot.rotation.y = Math.atan2(dx, dz) points directly at the target.
 */
export function createWaypointArrow3D() {
  const group = new THREE.Group();
  const pointerPivot = new THREE.Group();
  group.add(pointerPivot);

  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.9,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.92,
  });

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Subtle ground/orbit compass ring around the player
  const orbitRing = new THREE.Mesh(
    new THREE.RingGeometry(2.55, 2.75, 40),
    glowMat
  );
  orbitRing.rotation.x = -Math.PI / 2;
  orbitRing.position.y = 0.14;
  group.add(orbitRing);

  // Forward-pointing glowing arrow tip (Cone oriented along +Z)
  const tipGeo = new THREE.ConeGeometry(0.55, 1.35, 4);
  tipGeo.rotateX(Math.PI / 2);
  tipGeo.rotateZ(Math.PI / 4);
  const tip = new THREE.Mesh(tipGeo, arrowMat);
  tip.scale.set(1.05, 0.36, 1.15);
  tip.position.set(0, 0.42, 3.65);
  pointerPivot.add(tip);

  // Swept inner tail bar for unmistakable directionality at high speed
  const tailGeo = new THREE.BoxGeometry(0.32, 0.12, 0.72);
  const tail = new THREE.Mesh(tailGeo, arrowMat);
  tail.position.set(0, 0.42, 2.85);
  pointerPivot.add(tail);

  // Soft diamond halo underneath the arrow head
  const underGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 16),
    glowMat
  );
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.set(0, 0.16, 3.45);
  pointerPivot.add(underGlow);

  let currentHex = 0x22d3ee;
  const setColor = (hex: number) => {
    if (currentHex === hex) return;
    currentHex = hex;
    arrowMat.color.setHex(hex);
    arrowMat.emissive.setHex(hex);
    glowMat.color.setHex(hex);
  };

  return { group, pointerPivot, orbitRing, arrowMat, glowMat, setColor };
}

export interface OfficeWorkspaceRig {
  group: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshStandardMaterial;
  chaiRing: THREE.Mesh;
}

/**
 * Dedicated multi-part PBR 3D Office Courtyard & Walk-In Workspace built beside
 * Apex Corp Office specifically for everyday analyst Siddharth "Sid" Sharma:
 * - Travertine corporate courtyard deck + welcome floor plaque
 * - Brushed-aluminum & frosted-glass work pavilion pergola
 * - Walnut executive workstation with dual glowing spreadsheet monitors, keyboard, chair & desk lamp
 * - Office water cooler + filter-chai / espresso break station
 * - Free-standing corporate directory & "Employee of the Month: Sid Sharma" noticeboard
 * - Flanking potted ficus office planters + commuter e-scooter dock
 */
export function createOfficeWorkspace3D(maxAnisotropy: number): OfficeWorkspaceRig {
  const group = new THREE.Group();
  group.name = 'sid-office-workspace';

  // 1. Procedural Travertine Plaza Deck (polygon-offsetted above sidewalk to prevent Z-fighting)
  const deckCanvas = document.createElement('canvas');
  deckCanvas.width = 256;
  deckCanvas.height = 256;
  const dCtx = deckCanvas.getContext('2d')!;
  dCtx.fillStyle = '#334155';
  dCtx.fillRect(0, 0, 256, 256);
  dCtx.strokeStyle = '#475569';
  dCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    dCtx.beginPath();
    dCtx.moveTo(i, 0);
    dCtx.lineTo(i, 256);
    dCtx.stroke();
    dCtx.beginPath();
    dCtx.moveTo(0, i);
    dCtx.lineTo(256, i);
    dCtx.stroke();
  }
  const deckTex = new THREE.CanvasTexture(deckCanvas);
  deckTex.colorSpace = THREE.SRGBColorSpace;
  deckTex.wrapS = THREE.RepeatWrapping;
  deckTex.wrapT = THREE.RepeatWrapping;
  deckTex.repeat.set(4, 5);
  deckTex.anisotropy = maxAnisotropy;

  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    roughness: 0.72,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.08, 15.8), deckMat);
  deck.position.set(0, 0.04, 5.1);
  deck.receiveShadow = true;
  group.add(deck);

  // Sky-blue subtle corporate border trim around courtyard perimeter
  const trimGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.06, 0.14), trimGlowMat);
  frontTrim.position.set(0, 0.06, 12.95);
  const westTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 15.8), trimGlowMat);
  westTrim.position.set(-5.85, 0.06, 5.1);
  group.add(frontTrim, westTrim);

  // Welcome floor mat plaque at southern entrance of the plaza
  const matCanvas = document.createElement('canvas');
  matCanvas.width = 512;
  matCanvas.height = 128;
  const mCtx = matCanvas.getContext('2d')!;
  mCtx.fillStyle = '#0f172a';
  mCtx.fillRect(0, 0, 512, 128);
  mCtx.strokeStyle = '#38bdf8';
  mCtx.lineWidth = 6;
  mCtx.strokeRect(8, 8, 496, 112);
  mCtx.fillStyle = '#e0f2fe';
  mCtx.font = '700 32px system-ui, sans-serif';
  mCtx.textAlign = 'center';
  mCtx.textBaseline = 'middle';
  mCtx.fillText("APEX CORP • SID'S OFFICE PLAZA", 256, 48);
  mCtx.fillStyle = '#7dd3fc';
  mCtx.font = '600 20px system-ui, sans-serif';
  mCtx.fillText('SUITE 402 COURTYARD  •  9-TO-5 CHAI & ACCOUNTS', 256, 90);
  const matTex = new THREE.CanvasTexture(matCanvas);
  matTex.colorSpace = THREE.SRGBColorSpace;
  matTex.anisotropy = maxAnisotropy;
  const welcomeMat = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.35),
    new THREE.MeshStandardMaterial({
      map: matTex,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  welcomeMat.rotation.x = -Math.PI / 2;
  welcomeMat.position.set(0, 0.095, 11.4);
  group.add(welcomeMat);

  // 2. Brushed-Aluminum & Tinted-Glass Office Work Pavilion (centered at local 0, 0, 0 -> pavilionX, pavilionY)
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.78,
    roughness: 0.28,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.42,
  });
  const glassRoofMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.34,
    roughness: 0.14,
    metalness: 0.35,
    depthWrite: false,
  });

  // Four structural pavilion pillars
  for (const px of [-3.7, 3.7]) {
    for (const pz of [-1.9, 1.9]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.35, 0.22), steelMat);
      post.position.set(px, 1.7, pz);
      post.castShadow = true;
      group.add(post);
    }
  }
  // Pavilion fascia frame + frosted glass canopy + warm ceiling downlight strip
  const roofFrameF = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.22, 0.24), darkMetalMat);
  roofFrameF.position.set(0, 3.38, 1.9);
  const roofFrameB = roofFrameF.clone();
  roofFrameB.position.z = -1.9;
  const roofFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 4.0), darkMetalMat);
  roofFrameL.position.set(-3.82, 3.38, 0);
  const roofFrameR = roofFrameL.clone();
  roofFrameR.position.x = 3.82;
  const glassPanel = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.07, 3.65), glassRoofMat);
  glassPanel.position.set(0, 3.44, 0);
  const ceilingLight = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.06, 0.22),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    })
  );
  ceilingLight.position.set(0, 3.28, 0);
  group.add(roofFrameF, roofFrameB, roofFrameL, roofFrameR, glassPanel, ceilingLight);

  // Pavilion Header Signboard
  const signTex = createNeonSignTexture("APEX SUITE 402 • SID'S DESK", '#38BDF8', maxAnisotropy);
  const pavilionSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 1.05),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  pavilionSign.position.set(0, 3.55, 2.04);
  group.add(pavilionSign);

  // Translucent acoustic privacy back glass panel behind desk
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 0.1), glassRoofMat);
  backGlass.position.set(0, 1.4, -1.85);
  group.add(backGlass);

  // 3. Sid's Executive Workstation Desk (Walnut + Brushed Steel + Dual Spreadsheet Monitors)
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x7c4f2b,
    roughness: 0.56,
    metalness: 0.08,
  });
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.6, 0.08, -0.35);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.45), walnutMat);
  deskTop.position.set(0, 0.92, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  const modesty = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.65, 0.08), darkMetalMat);
  modesty.position.set(0, 0.55, 0.52);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 1.3), steelMat);
  legL.position.set(-1.45, 0.45, 0);
  const legR = legL.clone();
  legR.position.x = 1.45;
  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 1.15), darkMetalMat);
  drawerUnit.position.set(1.02, 0.43, -0.05);
  deskGroup.add(deskTop, modesty, legL, legR, drawerUnit);

  // Procedural Spreadsheet + Sticky Note Dual Monitor Screen Texture
  const monCanvas = document.createElement('canvas');
  monCanvas.width = 512;
  monCanvas.height = 256;
  const sCtx = monCanvas.getContext('2d')!;
  sCtx.fillStyle = '#0f172a';
  sCtx.fillRect(0, 0, 512, 256);
  // Excel green titlebar
  sCtx.fillStyle = '#047857';
  sCtx.fillRect(0, 0, 512, 34);
  sCtx.fillStyle = '#ecfdf5';
  sCtx.font = '700 18px system-ui, sans-serif';
  sCtx.fillText('Q4_HACK_CITY_AUDIT_FINAL_v9.xlsx  —  APEX CORP', 14, 22);
  // Spreadsheet grid
  sCtx.strokeStyle = '#334155';
  sCtx.lineWidth = 1.5;
  for (let gx = 16; gx < 350; gx += 64) {
    sCtx.beginPath();
    sCtx.moveTo(gx, 46);
    sCtx.lineTo(gx, 236);
    sCtx.stroke();
  }
  for (let gy = 46; gy < 238; gy += 28) {
    sCtx.beginPath();
    sCtx.moveTo(16, gy);
    sCtx.lineTo(350, gy);
    sCtx.stroke();
  }
  sCtx.fillStyle = '#38bdf8';
  sCtx.font = '600 13px monospace';
  sCtx.fillText('PIER-9 WIRE    $4,200,000  [FLAGGED]', 22, 66);
  sCtx.fillStyle = '#94a3b8';
  sCtx.fillText('OFFICE CHAI    $145.00     [PAID]', 22, 94);
  sCtx.fillText('BAYVIEW RENT   $1,850.00   [DUE]', 22, 122);
  sCtx.fillStyle = '#34d399';
  sCtx.fillText('Q4 TAX REFUND  +$450.00    [READY]', 22, 150);
  // Yellow sticky note on right panel
  sCtx.fillStyle = '#facc15';
  sCtx.fillRect(368, 52, 128, 124);
  sCtx.fillStyle = '#1e293b';
  sCtx.font = '700 15px system-ui, sans-serif';
  sCtx.fillText('REMINDER:', 378, 78);
  sCtx.font = '600 13px system-ui, sans-serif';
  sCtx.fillText('1PM Wok Lunch', 378, 102);
  sCtx.fillText('4PM Boss Call', 378, 124);
  sCtx.fillText('Chai Break!!', 378, 148);

  const monTex = new THREE.CanvasTexture(monCanvas);
  monTex.colorSpace = THREE.SRGBColorSpace;
  monTex.anisotropy = maxAnisotropy;

  const screenMat = new THREE.MeshStandardMaterial({
    map: monTex,
    emissive: 0x38bdf8,
    emissiveMap: monTex,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.15,
  });

  // Dual angled office monitors
  for (const [mx, yaw] of [
    [-0.58, 0.16],
    [0.44, -0.16],
  ]) {
    const monPivot = new THREE.Group();
    monPivot.position.set(mx, 1.36, -0.22);
    monPivot.rotation.y = yaw;
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.06), darkMetalMat);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.48), screenMat);
    screen.position.z = 0.035;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.08), steelMat);
    stand.position.set(0, -0.28, -0.02);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.24), steelMat);
    foot.position.set(0, -0.44, 0);
    monPivot.add(bezel, screen, stand, foot);
    deskGroup.add(monPivot);
  }

  // Mechanical keyboard, mouse, audit file stack & warm desk lamp
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.035, 0.25), darkMetalMat);
  kb.position.set(-0.1, 0.99, 0.26);
  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.15), darkMetalMat);
  mouse.position.set(0.42, 0.99, 0.28);
  const fileStack1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.06, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })
  );
  fileStack1.position.set(-1.18, 1.01, 0.12);
  const fileStack2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.05, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.72 })
  );
  fileStack2.position.set(-1.16, 1.06, 0.1);
  fileStack2.rotation.y = 0.14;

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 12), steelMat);
  lampBase.position.set(1.18, 1.0, -0.22);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 8), steelMat);
  lampStem.position.set(1.18, 1.26, -0.22);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 12), lampGlowMat);
  lampShade.position.set(1.1, 1.52, -0.14);
  lampShade.rotation.z = 0.35;

  // Ergonomic Swivel Office Chair behind desk
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.64), chairMat);
  seat.position.set(-0.1, 0.58, -1.02);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.78, 0.1), chairMat);
  backrest.position.set(-0.1, 1.02, -1.32);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.48, 8), steelMat);
  stem.position.set(-0.1, 0.3, -1.02);
  const baseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 5), darkMetalMat);
  baseWheel.position.set(-0.1, 0.06, -1.02);
  deskGroup.add(kb, mouse, fileStack1, fileStack2, lampBase, lampStem, lampShade, seat, backrest, stem, baseWheel);
  group.add(deskGroup);

  // 4. Office Water Cooler & Filter-Chai Break Counter (East side of Pavilion)
  const coolerGroup = new THREE.Group();
  coolerGroup.position.set(2.55, 0.08, -0.4);
  const coolerBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 1.12, 0.64),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.12 })
  );
  coolerBody.position.y = 0.56;
  coolerBody.castShadow = true;
  const waterJug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.58, 14),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
    })
  );
  waterJug.position.y = 1.42;
  // Compact chai / espresso counter next to water cooler
  const chaiCounter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.96, 0.72), walnutMat);
  chaiCounter.position.set(0, 0.48, 1.05);
  chaiCounter.castShadow = true;
  const kettle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.17, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.24 })
  );
  kettle.position.set(-0.22, 1.1, 1.02);
  const cup1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
  );
  cup1.position.set(0.22, 1.03, 1.08);
  coolerGroup.add(coolerBody, waterJug, chaiCounter, kettle, cup1);
  group.add(coolerGroup);

  // Interactive glowing Chai Break floor ring right in front of the Chai Station
  const chaiRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.04, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  chaiRing.rotation.x = -Math.PI / 2;
  chaiRing.position.set(3.55, 0.11, 4.0);
  group.add(chaiRing);

  // 5. Free-Standing Corporate Directory & "Employee of the Month: Sid Sharma" Kiosk (West Flank)
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 256;
  boardCanvas.height = 384;
  const bCtx = boardCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0f172a';
  bCtx.fillRect(0, 0, 256, 384);
  bCtx.strokeStyle = '#38bdf8';
  bCtx.lineWidth = 8;
  bCtx.strokeRect(8, 8, 240, 368);
  bCtx.fillStyle = '#38bdf8';
  bCtx.fillRect(16, 16, 224, 52);
  bCtx.fillStyle = '#0f172a';
  bCtx.font = '800 22px system-ui, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.fillText('APEX CORP DIRECTORY', 128, 49);
  bCtx.fillStyle = '#facc15';
  bCtx.font = '700 18px system-ui, sans-serif';
  bCtx.fillText('★ EMPLOYEE OF MONTH ★', 128, 104);
  bCtx.fillStyle = '#f8fafc';
  bCtx.font = '700 22px system-ui, sans-serif';
  bCtx.fillText('SIDDHARTH SHARMA', 128, 134);
  bCtx.fillStyle = '#94a3b8';
  bCtx.font = '600 15px system-ui, sans-serif';
  bCtx.fillText('Senior Accounts Analyst', 128, 158);
  bCtx.fillStyle = '#e2e8f0';
  bCtx.textAlign = 'left';
  bCtx.font = '600 15px monospace';
  bCtx.fillText('09:00  Morning Standup', 26, 212);
  bCtx.fillText('11:00  Audit Reviews', 26, 242);
  bCtx.fillText('13:00  Night Mkt Lunch', 26, 272);
  bCtx.fillText('16:00  Chai & Client Call', 26, 302);
  bCtx.fillText('18:30  Commute Home*', 26, 332);
  bCtx.fillStyle = '#7dd3fc';
  bCtx.font = '600 12px system-ui, sans-serif';
  bCtx.fillText('*unless urgent Excel fix', 26, 358);

  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = maxAnisotropy;

  const kiosk = new THREE.Group();
  kiosk.position.set(-4.65, 0.08, 4.2);
  kiosk.rotation.y = Math.PI * 0.25;
  const kioskStand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 1.38), darkMetalMat);
  kioskStand.position.y = 1.18;
  kioskStand.castShadow = true;
  const kioskFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 1.86),
    new THREE.MeshBasicMaterial({ map: boardTex })
  );
  kioskFace.position.set(0.09, 1.34, 0);
  kioskFace.rotation.y = Math.PI / 2;
  const kioskBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 1.56), steelMat);
  kioskBase.position.y = 0.07;
  kiosk.add(kioskStand, kioskFace, kioskBase);
  group.add(kiosk);

  // 6. Flanking Composite Potted Ficus Planters framing the Courtyard Entrance
  const potMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6f44, roughness: 0.82 });
  for (const fx of [-4.6, 4.6]) {
    const ficus = new THREE.Group();
    ficus.position.set(fx, 0.08, 10.6);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.72, 10), potMat);
    pot.position.y = 0.36;
    pot.castShadow = true;
    const stemF = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.9, 8), trunkMat);
    stemF.position.y = 1.02;
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), leafMat);
    crown1.position.set(0, 1.68, 0);
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), leafMat);
    crown2.position.set(0.24, 1.98, 0.12);
    ficus.add(pot, stemF, crown1, crown2);
    group.add(ficus);
  }

  return { group, screenMat, lampGlowMat, chaiRing };
}

export interface ApexOfficeInteriorRig {
  group: THREE.Group;
  upperFloorsGroup: THREE.Group;
  southDoorLeft: THREE.Mesh;
  southDoorRight: THREE.Mesh;
  westDoorNorth: THREE.Mesh;
  westDoorSouth: THREE.Mesh;
  serverLedMat: THREE.MeshStandardMaterial;
  fiberCableMat: THREE.MeshStandardMaterial;
  internetRing: THREE.Mesh;
  wifiHalo: THREE.Mesh;
  interiorGroup: THREE.Group;
}

/**
 * Walkable 3D Corporate Office Interior for Apex Corp Office (`apex-tower` footprint 18.5m x 16.5m).
 * Local origin sits at building center (3457.5, 0, 122.5) / SCALE:
 * - Open-plan marble lobby with automatic sliding glass doors (South Street & West Sid Plaza)
 * - Reception desk, open-plan financial workstation pod, executive accounts corner desk
 * - Redesigned East-Wing 10 Gbps Fiber-Optic & High-Speed Internet Hub (illuminated server racks,
 *   overhead cyan fiber conduit bridges, 4-station ultrawide internet bar, Wi-Fi 7 beacon & lounge)
 * - Removable 5-story glass-and-limestone upper tower (`upperFloorsGroup`) that lifts cleanly
 *   when the player enters the building so the 3D camera gets a clear architectural cutaway view.
 */
export function createApexOfficeInterior3D(maxAnisotropy: number): ApexOfficeInteriorRig {
  const group = new THREE.Group();
  group.name = 'apex-office-walkable-building';

  // ---- Shared Materials ----
  const wallOuterMat = new THREE.MeshStandardMaterial({
    color: 0xe2d2bb,
    roughness: 0.78,
    metalness: 0.08,
  });
  const wallInnerMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.76,
    metalness: 0.05,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0x416b64,
    roughness: 0.36,
    metalness: 0.72,
  });
  const glassPaneMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.28,
  });
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.4,
    transparent: true,
    opacity: 0.42,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x6e472b,
    roughness: 0.56,
    metalness: 0.08,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    color: 0xc29b70,
    roughness: 0.52,
    metalness: 0.06,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.75,
  });
  const frostedMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.1,
    transparent: true,
    opacity: 0.52,
  });
  const chairMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.68,
    metalness: 0.16,
  });
  const cyanAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.22,
  });

  // ---- 1. Procedural Polished Marble & Tech-Zone Interior Floor ----
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#cfd8e3';
  fCtx.fillRect(0, 0, 512, 512);
  fCtx.strokeStyle = '#94a3b8';
  fCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    fCtx.beginPath();
    fCtx.moveTo(i, 0);
    fCtx.lineTo(i, 512);
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(0, i);
    fCtx.lineTo(512, i);
    fCtx.stroke();
  }
  // Subtle marble sheen speckles
  fCtx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let i = 0; i < 42; i++) {
    fCtx.fillRect((i * 73) % 490, (i * 119) % 490, 26, 4);
  }
  const floorTex = new THREE.CanvasTexture(floorCanvas);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 3);
  floorTex.anisotropy = maxAnisotropy;

  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(18.5, 0.12, 16.5),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.34,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  floorSlab.position.set(0, 0.06, 0);
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  // Redesigned East-Wing Internet Hub Tech Floor Pad (localX: +1.7..+8.6, localZ: -7.5..+4.2)
  const netFloorCanvas = document.createElement('canvas');
  netFloorCanvas.width = 256;
  netFloorCanvas.height = 256;
  const nfCtx = netFloorCanvas.getContext('2d')!;
  nfCtx.fillStyle = '#0f1f36';
  nfCtx.fillRect(0, 0, 256, 256);
  nfCtx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  nfCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    nfCtx.beginPath();
    nfCtx.moveTo(i, 0);
    nfCtx.lineTo(i, 256);
    nfCtx.stroke();
    nfCtx.beginPath();
    nfCtx.moveTo(0, i);
    nfCtx.lineTo(256, i);
    nfCtx.stroke();
  }
  nfCtx.fillStyle = 'rgba(14, 165, 233, 0.16)';
  nfCtx.fillRect(16, 16, 224, 224);
  const netFloorTex = new THREE.CanvasTexture(netFloorCanvas);
  netFloorTex.colorSpace = THREE.SRGBColorSpace;
  netFloorTex.wrapS = THREE.RepeatWrapping;
  netFloorTex.wrapT = THREE.RepeatWrapping;
  netFloorTex.repeat.set(2, 3);
  netFloorTex.anisotropy = maxAnisotropy;

  const netFloorPad = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.05, 11.8),
    new THREE.MeshStandardMaterial({
      map: netFloorTex,
      roughness: 0.42,
      metalness: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  netFloorPad.position.set(5.05, 0.13, -1.6);
  netFloorPad.receiveShadow = true;
  group.add(netFloorPad);

  // Glowing perimeter floor strip framing the Redesigned Internet Hub
  const netBorderW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 11.8), cyanAccentMat);
  netBorderW.position.set(1.55, 0.145, -1.6);
  const netBorderS = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.04, 0.08), cyanAccentMat);
  netBorderS.position.set(5.05, 0.145, 4.3);
  group.add(netBorderW, netBorderS);

  // ---- 2. Ground-Floor Perimeter Walls, Panoramic Glass & Automatic Sliding Doors ----
  const wallH = 4.4;
  // North Solid Feature Wall (localZ = -7.9)
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(18.5, wallH, 0.7), wallInnerMat);
  wallN.position.set(0, wallH / 2, -7.9);
  wallN.castShadow = true;
  wallN.receiveShadow = true;
  group.add(wallN);

  // Corporate Lobby Brand Wall Plaque on North Wall
  const brandCanvas = document.createElement('canvas');
  brandCanvas.width = 512;
  brandCanvas.height = 128;
  const bCtx = brandCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0f172a';
  bCtx.fillRect(0, 0, 512, 128);
  bCtx.strokeStyle = '#38bdf8';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(8, 8, 496, 112);
  bCtx.fillStyle = '#38bdf8';
  bCtx.font = '700 40px system-ui, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.fillText('APEX CORP · HQ', 256, 62);
  bCtx.fillStyle = '#e2e8f0';
  bCtx.font = '600 20px system-ui, sans-serif';
  bCtx.fillText('FINANCE · AUDIT · 10G FIBER INTERNET HUB', 256, 98);
  const brandTex = new THREE.CanvasTexture(brandCanvas);
  brandTex.colorSpace = THREE.SRGBColorSpace;
  brandTex.anisotropy = maxAnisotropy;
  const brandSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 1.45),
    new THREE.MeshStandardMaterial({
      map: brandTex,
      emissive: 0x38bdf8,
      emissiveMap: brandTex,
      emissiveIntensity: 0.72,
      roughness: 0.3,
    })
  );
  brandSign.position.set(-0.8, 2.55, -7.52);
  group.add(brandSign);

  // Helper to build a glazed curtain-wall segment (knee wall + glass + header + mullions)
  const addGlazedWall = (
    cx: number,
    cz: number,
    len: number,
    alongX: boolean
  ) => {
    const seg = new THREE.Group();
    seg.position.set(cx, 0, cz);
    if (!alongX) seg.rotation.y = Math.PI / 2;

    const knee = new THREE.Mesh(new THREE.BoxGeometry(len, 0.75, 0.56), wallOuterMat);
    knee.position.y = 0.375;
    knee.castShadow = true;
    knee.receiveShadow = true;
    const header = new THREE.Mesh(new THREE.BoxGeometry(len, 0.75, 0.56), mullionMat);
    header.position.y = wallH - 0.375;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, wallH - 1.5, 0.12), glassPaneMat);
    glass.position.y = 0.75 + (wallH - 1.5) / 2;
    seg.add(knee, header, glass);

    const bays = Math.max(2, Math.round(len / 2.2));
    for (let i = 0; i <= bays; i++) {
      const mx = -len / 2 + (i / bays) * len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, wallH, 0.42), mullionMat);
      post.position.set(mx, wallH / 2, 0);
      seg.add(post);
    }
    group.add(seg);
  };

  // East wall (x: 3543..3550 -> localX = +8.9, len = 16.5)
  addGlazedWall(8.9, 0, 16.5, false);
  // South wall left (x: 3365..3434 -> localX = -5.8, len = 6.9)
  addGlazedWall(-5.8, 7.9, 6.9, true);
  // South wall right (x: 3482..3550 -> localX = +5.85, len = 6.8)
  addGlazedWall(5.85, 7.9, 6.8, true);
  // West wall north (y: 40..124 -> localZ = -4.05, len = 8.4)
  addGlazedWall(-8.9, -4.05, 8.4, false);
  // West wall south (y: 166..205 -> localZ = +6.3, len = 3.9)
  addGlazedWall(-8.9, 6.3, 3.9, false);

  // South Main Entrance Doorway Arch + Canopy + Automatic Sliding Glass Doors (localX: -2.35..+2.45)
  const southHeader = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.9, 0.65), mullionMat);
  southHeader.position.set(0.05, wallH - 0.45, 7.9);
  const southAwning = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 1.5), mullionMat);
  southAwning.position.set(0.05, 3.55, 8.75);
  const southAwningStrip = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.07, 0.08), cyanAccentMat);
  southAwningStrip.position.set(0.05, 3.52, 9.5);
  group.add(southHeader, southAwning, southAwningStrip);

  const openCanvas = document.createElement('canvas');
  openCanvas.width = 512;
  openCanvas.height = 96;
  const oCtx = openCanvas.getContext('2d')!;
  oCtx.fillStyle = '#0c192c';
  oCtx.fillRect(0, 0, 512, 96);
  oCtx.fillStyle = '#38bdf8';
  oCtx.fillRect(0, 86, 512, 10);
  oCtx.fillStyle = '#f8fafc';
  oCtx.font = '700 32px system-ui, sans-serif';
  oCtx.textAlign = 'center';
  oCtx.fillText('APEX CORP OFFICE · ENTER', 256, 56);
  const openTex = new THREE.CanvasTexture(openCanvas);
  openTex.colorSpace = THREE.SRGBColorSpace;
  openTex.anisotropy = maxAnisotropy;
  const openBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 0.85),
    new THREE.MeshStandardMaterial({
      map: openTex,
      emissive: 0x38bdf8,
      emissiveMap: openTex,
      emissiveIntensity: 0.78,
      roughness: 0.25,
    })
  );
  openBanner.position.set(0.05, 4.02, 8.26);
  group.add(openBanner);

  const southDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.4, 0.08), doorGlassMat);
  southDoorLeft.position.set(-1.15, 1.75, 7.9);
  const southDoorRight = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.4, 0.08), doorGlassMat);
  southDoorRight.position.set(1.25, 1.75, 7.9);
  group.add(southDoorLeft, southDoorRight);

  // West Patio Sliding Glass Doors connecting to Sid's Plaza (localZ: +0.15..+4.35, center +2.25)
  const westHeader = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 4.3), mullionMat);
  westHeader.position.set(-8.9, wallH - 0.45, 2.25);
  const westDoorNorth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 2.05), doorGlassMat);
  westDoorNorth.position.set(-8.9, 1.75, 1.2);
  const westDoorSouth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 2.05), doorGlassMat);
  westDoorSouth.position.set(-8.9, 1.75, 3.3);
  group.add(westHeader, westDoorNorth, westDoorSouth);

  const interiorStartIdx = group.children.length;

  // ---- 3. Reception Desk (South-West: localX = -5.35, localZ = +5.4) ----
  const receptionGroup = new THREE.Group();
  receptionGroup.position.set(-5.35, 0.12, 5.4);
  const recBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.25), walnutMat);
  recBase.position.y = 0.525;
  recBase.castShadow = true;
  const recTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.08, 1.38), oakMat);
  recTop.position.y = 1.08;
  const recGlow = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 0.05), cyanAccentMat);
  recGlow.position.set(0, 0.85, 0.65);
  const recMonitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.42, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.95 })
  );
  recMonitor.position.set(-0.4, 1.38, -0.15);
  const recMonStand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), darkMetalMat);
  recMonStand.position.set(-0.4, 1.18, -0.15);
  receptionGroup.add(recBase, recTop, recGlow, recMonitor, recMonStand);
  group.add(receptionGroup);

  // Helper to build a sleek monitor screen texture
  const makeDashTex = (title: string, metric: string, accent: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#071324';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 22);
    ctx.fillStyle = '#020617';
    ctx.font = '700 13px monospace';
    ctx.fillText(title, 8, 15);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px monospace';
    ctx.fillText(metric, 12, 58);
    // Mini bar chart
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? accent : '#34d399';
      const bh = 16 + ((i * 19) % 34);
      ctx.fillRect(14 + i * 28, 114 - bh, 18, bh);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const financeScreenMat = new THREE.MeshStandardMaterial({
    map: makeDashTex('APEX AUDIT v9.4', 'Q4 BALANCED', '#38bdf8'),
    emissive: 0x38bdf8,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  const fiberScreenMat = new THREE.MeshStandardMaterial({
    map: makeDashTex('10G FIBER-NET', '9.84 Gbps · 1ms', '#22d3ee'),
    emissive: 0x22d3ee,
    emissiveIntensity: 0.92,
    roughness: 0.2,
  });

  const addSwivelChair = (x: number, z: number, yaw: number) => {
    const ch = new THREE.Group();
    ch.position.set(x, 0.12, z);
    ch.rotation.y = yaw;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 8), darkMetalMat);
    base.position.y = 0.04;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), darkMetalMat);
    stem.position.y = 0.25;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.5), chairMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.64, 0.08), chairMat);
    back.position.set(0, 0.82, -0.22);
    ch.add(base, stem, seat, back);
    group.add(ch);
  };

  // ---- 4. Open-Plan Workstation Pod A (Center-West: localX = -4.45, localZ = -0.25) ----
  const podGroup = new THREE.Group();
  podGroup.position.set(-4.45, 0.12, -0.25);
  const podTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.08, 2.0), oakMat);
  podTop.position.y = 0.76;
  podTop.castShadow = true;
  podGroup.add(podTop);
  for (const lx of [-1.85, 1.85]) {
    for (const lz of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), darkMetalMat);
      leg.position.set(lx, 0.37, lz);
      podGroup.add(leg);
    }
  }
  const divider = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.48, 0.06), frostedMat);
  divider.position.set(0, 1.04, 0);
  podGroup.add(divider);
  for (const mx of [-1.05, 1.05]) {
    for (const mz of [-0.36, 0.36]) {
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.44, 0.05), financeScreenMat);
      mon.position.set(mx, 1.12, mz);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), darkMetalMat);
      stand.position.set(mx, 0.88, mz);
      podGroup.add(mon, stand);
    }
  }
  group.add(podGroup);
  addSwivelChair(-5.5, -1.65, 0);
  addSwivelChair(-3.4, -1.65, 0);
  addSwivelChair(-5.5, 1.15, Math.PI);
  addSwivelChair(-3.4, 1.15, Math.PI);

  // ---- 5. Executive & Accounts Desk (North-West: localX = -4.65, localZ = -5.55) ----
  const execGroup = new THREE.Group();
  execGroup.position.set(-4.65, 0.12, -5.55);
  const execTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.1, 1.65), walnutMat);
  execTop.position.y = 0.78;
  execTop.castShadow = true;
  const execModesty = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.68, 0.1), walnutMat);
  execModesty.position.set(0, 0.36, 0.7);
  const execDrawerL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 1.5), darkMetalMat);
  execDrawerL.position.set(-1.55, 0.36, 0);
  const execDrawerR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 1.5), darkMetalMat);
  execDrawerR.position.set(1.55, 0.36, 0);
  const execMon1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.5, 0.05), financeScreenMat);
  execMon1.position.set(-0.52, 1.18, 0.1);
  execMon1.rotation.y = 0.12;
  const execMon2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.5, 0.05), financeScreenMat);
  execMon2.position.set(0.52, 1.18, 0.1);
  execMon2.rotation.y = -0.12;
  execGroup.add(execTop, execModesty, execDrawerL, execDrawerR, execMon1, execMon2);
  group.add(execGroup);
  addSwivelChair(-4.65, -6.75, 0);

  // ---- 6. REDESIGNED INTERNET & 10G FIBER-OPTIC HUB (East Wing) ----
  // 6a. Overhead Architectural Gantry Arch & Illuminated Sign ("10G FIBER-NET · INTERNET HUB")
  const archLeftPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), mullionMat);
  archLeftPost.position.set(1.6, 1.9, -4.4);
  const archRightPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), mullionMat);
  archRightPost.position.set(1.6, 1.9, 4.1);
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 8.7), mullionMat);
  archBeam.position.set(1.6, 3.65, -0.15);
  group.add(archLeftPost, archRightPost, archBeam);

  const hubSignCanvas = document.createElement('canvas');
  hubSignCanvas.width = 512;
  hubSignCanvas.height = 96;
  const hCtx = hubSignCanvas.getContext('2d')!;
  hCtx.fillStyle = '#061529';
  hCtx.fillRect(0, 0, 512, 96);
  hCtx.strokeStyle = '#22d3ee';
  hCtx.lineWidth = 4;
  hCtx.strokeRect(4, 4, 504, 88);
  hCtx.fillStyle = '#22d3ee';
  hCtx.font = '700 30px system-ui, sans-serif';
  hCtx.textAlign = 'center';
  hCtx.fillText('10G FIBER-NET · INTERNET AREA', 256, 44);
  hCtx.fillStyle = '#a5f3fc';
  hCtx.font = '600 17px monospace';
  hCtx.fillText('HIGH-SPEED WORKSTATIONS · WI-FI 7 · SERVER RACKS', 256, 74);
  const hubSignTex = new THREE.CanvasTexture(hubSignCanvas);
  hubSignTex.colorSpace = THREE.SRGBColorSpace;
  hubSignTex.anisotropy = maxAnisotropy;
  const hubSignMat = new THREE.MeshStandardMaterial({
    map: hubSignTex,
    emissive: 0x22d3ee,
    emissiveMap: hubSignTex,
    emissiveIntensity: 0.9,
    roughness: 0.24,
  });
  const hubSignW = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.05), hubSignMat);
  hubSignW.position.set(1.46, 3.45, -0.15);
  hubSignW.rotation.y = -Math.PI / 2;
  const hubSignE = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.05), hubSignMat);
  hubSignE.position.set(1.74, 3.45, -0.15);
  hubSignE.rotation.y = Math.PI / 2;
  group.add(hubSignW, hubSignE);

  // 6b. 3 Illuminated Fiber Server Racks (North-East: localX = +5.55, localZ = -6.6)
  const serverLedMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const fiberCableMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });

  for (let r = 0; r < 3; r++) {
    const rack = new THREE.Group();
    rack.position.set(4.15 + r * 1.4, 0.14, -6.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.7, 1.2), darkMetalMat);
    body.position.y = 1.35;
    body.castShadow = true;
    const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.45, 0.05), glassPaneMat);
    glassDoor.position.set(0, 1.35, 0.61);
    rack.add(body, glassDoor);
    // 6 Horizontal Server Blades with blinking cyan/emerald LED strips
    for (let b = 0; b < 6; b++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.04), serverLedMat);
      led.position.set(0, 0.42 + b * 0.37, 0.62);
      rack.add(led);
    }
    group.add(rack);

    // Glowing Overhead Fiber-Optic Conduit running from each Rack to the Internet Bar!
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 7.6), fiberCableMat);
    cable.position.set(4.15 + r * 1.4, 3.25, -2.8);
    const dropV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), fiberCableMat);
    dropV.position.set(4.15 + r * 1.4, 3.0, -6.5);
    group.add(cable, dropV);
  }

  // 6c. Redesigned 4-Station High-Speed Co-Working Internet Bar (East: localX = +5.45, localZ = +0.85)
  const netBar = new THREE.Group();
  netBar.position.set(5.45, 0.14, 0.85);
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.78, 4.3), darkMetalMat);
  barBase.position.y = 0.39;
  barBase.castShadow = true;
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.1, 4.45), oakMat);
  barTop.position.y = 0.83;
  barTop.castShadow = true;
  const barUnderGlowW = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.3), fiberCableMat);
  barUnderGlowW.position.set(-1.42, 0.75, 0);
  const barUnderGlowE = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.3), fiberCableMat);
  barUnderGlowE.position.set(1.42, 0.75, 0);
  netBar.add(barBase, barTop, barUnderGlowW, barUnderGlowE);

  // Central Spine + Wi-Fi 7 Gigabit Router Beacon Tower
  const barSpine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 4.2), frostedMat);
  barSpine.position.set(0, 1.11, 0);
  const routerTower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.05, 12), darkMetalMat);
  routerTower.position.set(0, 1.4, 0);
  const wifiHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.04, 10, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.4,
    })
  );
  wifiHalo.rotation.x = Math.PI / 2;
  wifiHalo.position.set(0, 1.88, 0);
  netBar.add(barSpine, routerTower, wifiHalo);

  // 4 Ultrawide Fiber-Speed Monitors (2 facing West aisle, 2 facing East window)
  for (const mz of [-1.25, 1.25]) {
    const monW = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 1.15), fiberScreenMat);
    monW.position.set(-0.34, 1.24, mz);
    const monE = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 1.15), fiberScreenMat);
    monE.position.set(0.34, 1.24, mz);
    netBar.add(monW, monE);
  }
  group.add(netBar);

  addSwivelChair(3.6, -0.4, Math.PI / 2);
  addSwivelChair(3.6, 2.1, Math.PI / 2);
  addSwivelChair(7.3, -0.4, -Math.PI / 2);
  addSwivelChair(7.3, 2.1, -Math.PI / 2);

  // Glowing Interactive Floor Ring at the 10G Fiber Internet Terminal (localX = +2.25, localZ = +0.85)
  const internetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.86, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  internetRing.rotation.x = -Math.PI / 2;
  internetRing.position.set(2.25, 0.17, 0.85);
  group.add(internetRing);

  // ---- 7. Break & Visitor Waiting Lounge (South-East: localX = +5.95, localZ = +6.05) ----
  const loungeTable = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.44, 1.15), glassPaneMat);
  loungeTable.position.set(5.95, 0.36, 6.05);
  const loungeFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 1.05), darkMetalMat);
  loungeFrame.position.set(5.95, 0.16, 6.05);
  group.add(loungeTable, loungeFrame);

  // Corner Indoor Potted Planters
  const potMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  for (const [px, pz] of [
    [-7.8, -6.8],
    [7.8, 6.8],
    [-7.6, 6.8],
  ]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.6, 10), potMat);
    pot.position.set(px, 0.42, pz);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), leafMat);
    bush.position.set(px, 1.12, pz);
    group.add(pot, bush);
  }

  // Move all interior furniture & hub fixtures into a distance-cullable sub-group
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'apex-office-interior-detail';
  const interiorChildren = group.children.slice(interiorStartIdx);
  for (const child of interiorChildren) {
    interiorGroup.add(child);
  }
  group.add(interiorGroup);

  // ---- 8. Removable Upper Corporate Tower Floors 2–6 (Cutaway when Player Enters!) ----
  const upperFloorsGroup = new THREE.Group();
  upperFloorsGroup.name = 'apex-office-upper-tower';
  const upperH = 18.6;
  const upperShell = new THREE.Mesh(
    new THREE.BoxGeometry(18.5, upperH, 16.5),
    new THREE.MeshStandardMaterial({
      color: 0x1b2d45,
      roughness: 0.34,
      metalness: 0.48,
    })
  );
  upperShell.position.set(0, wallH + upperH / 2, 0);
  upperShell.castShadow = true;
  upperShell.receiveShadow = true;
  upperFloorsGroup.add(upperShell);

  // Horizontal limestone slab bands & illuminated corporate window strips for floors 2–6
  const litBandMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.45,
  });
  for (let fl = 0; fl < 5; fl++) {
    const fy = wallH + 0.6 + fl * 3.55;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(18.8, 0.42, 16.8), wallOuterMat);
    slab.position.set(0, fy, 0);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(18.62, 1.9, 16.62), litBandMat);
    winBand.position.set(0, fy + 1.55, 0);
    upperFloorsGroup.add(slab, winBand);
  }

  // Rooftop Parapet & Illuminated "APEX CORP OFFICE" Sky Sign
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(18.9, 0.75, 16.9), mullionMat);
  roofCap.position.set(0, wallH + upperH + 0.35, 0);
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.16, 17.0), cyanAccentMat);
  roofTrim.position.set(0, wallH + upperH + 0.78, 0);
  upperFloorsGroup.add(roofCap, roofTrim);

  const skySign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 1.9),
    new THREE.MeshStandardMaterial({
      map: openTex,
      emissive: 0x38bdf8,
      emissiveMap: openTex,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  skySign.position.set(0, wallH + upperH - 1.2, 8.34);
  upperFloorsGroup.add(skySign);

  group.add(upperFloorsGroup);

  // Freeze static sub-mesh matrices (keep moving doors, pulsing ring & wifi halo dynamic)
  const dynamicSet = new Set<THREE.Object3D>([
    group,
    interiorGroup,
    upperFloorsGroup,
    southDoorLeft,
    southDoorRight,
    westDoorNorth,
    westDoorSouth,
    internetRing,
    wifiHalo,
  ]);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (!dynamicSet.has(obj)) {
      obj.matrixAutoUpdate = false;
    }
  });

  return {
    group,
    upperFloorsGroup,
    southDoorLeft,
    southDoorRight,
    westDoorNorth,
    westDoorSouth,
    serverLedMat,
    fiberCableMat,
    internetRing,
    wifiHalo,
    interiorGroup,
  };
}

export interface PalmGrandHotelRig {
  group: THREE.Group;
  upperFloorsGroup: THREE.Group;
  southDoorLeft: THREE.Mesh;
  southDoorRight: THREE.Mesh;
  northDoorLeft: THREE.Mesh;
  northDoorRight: THREE.Mesh;
  danceFloorMat: THREE.MeshStandardMaterial;
  candleMat: THREE.MeshStandardMaterial;
  dinnerRing: THREE.Mesh;
  danceRing: THREE.Mesh;
  restRing: THREE.Mesh;
  interiorGroup: THREE.Group;
}

/**
 * Walk-In 3D Luxury Hotel for Palm Grand Hotel (`ocean-motel` footprint 37.5m x 26.5m).
 * Local origin sits at building center (2162.5, 0, 592.5) / SCALE:
 * - Red-carpeted brass-and-glass automatic entrances (South Strip & North Promenade)
 * - Marble & brass Concierge Lobby with central floral atrium fountain
 * - Candlelit Date-Night Dining & Mocktail Lounge (North-West)
 * - Neon Sunset Dance Floor & DJ Booth (Center-North & East)
 * - Cozy Skyline Rest & Recovery Suite (South-East)
 * - Removable 3-story coastal luxury hotel upper floors (`upperFloorsGroup`)
 */
export function createPalmGrandHotel3D(maxAnisotropy: number): PalmGrandHotelRig {
  const group = new THREE.Group();
  group.name = 'palm-grand-hotel-walkable';

  // ---- Shared Luxury Materials ----
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcab89b, roughness: 0.74, metalness: 0.06 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xede3d2, roughness: 0.76, metalness: 0.04 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a44c, roughness: 0.28, metalness: 0.82 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x563522, roughness: 0.54, metalness: 0.08 });
  const velvetRoseMat = new THREE.MeshStandardMaterial({ color: 0x9d174d, roughness: 0.82, metalness: 0.05 });
  const velvetTealMat = new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.8, metalness: 0.06 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xf8f3eb, roughness: 0.86, metalness: 0.02 });
  const glassPaneMat = new THREE.MeshStandardMaterial({
    color: 0x99f6e4,
    roughness: 0.14,
    metalness: 0.32,
    transparent: true,
    opacity: 0.28,
  });
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.42,
    transparent: true,
    opacity: 0.44,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const roseGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 1.4,
    roughness: 0.24,
  });
  const candleMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // ---- 1. Warm Cream-Marble Lobby Floor + Red-Carpet Runner + Suite Rug ----
  const marbleCanvas = document.createElement('canvas');
  marbleCanvas.width = 512;
  marbleCanvas.height = 512;
  const mCtx = marbleCanvas.getContext('2d')!;
  mCtx.fillStyle = '#e7dfd3';
  mCtx.fillRect(0, 0, 512, 512);
  mCtx.strokeStyle = '#c9bba6';
  mCtx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    mCtx.beginPath();
    mCtx.moveTo(i, 0);
    mCtx.lineTo(i, 512);
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.moveTo(0, i);
    mCtx.lineTo(512, i);
    mCtx.stroke();
  }
  mCtx.fillStyle = 'rgba(212, 164, 76, 0.22)';
  for (let x = 0; x < 512; x += 128) {
    for (let y = 0; y < 512; y += 128) {
      mCtx.fillRect(x + 60, y + 60, 8, 8);
    }
  }
  const marbleTex = new THREE.CanvasTexture(marbleCanvas);
  marbleTex.colorSpace = THREE.SRGBColorSpace;
  marbleTex.wrapS = THREE.RepeatWrapping;
  marbleTex.wrapT = THREE.RepeatWrapping;
  marbleTex.repeat.set(5, 4);
  marbleTex.anisotropy = maxAnisotropy;

  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(37.5, 0.12, 26.5),
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.3,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  floorSlab.position.set(0, 0.06, 0);
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  // Red Carpet Welcome Runner from South Sidewalk into Lobby Atrium
  const runner = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.04, 13.8), velvetRoseMat);
  runner.position.set(-7.25, 0.13, 7.6);
  const runnerTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 13.8), brassMat);
  runnerTrimL.position.set(-9.35, 0.135, 7.6);
  const runnerTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 13.8), brassMat);
  runnerTrimR.position.set(-5.15, 0.135, 7.6);
  group.add(runner, runnerTrimL, runnerTrimR);

  // Cozy Suite Carpet in South-East Rest Wing
  const suiteRug = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.04, 9.8), velvetTealMat);
  suiteRug.position.set(13.6, 0.13, 7.2);
  group.add(suiteRug);

  // ---- 2. Ground-Floor Perimeter Walls, Panoramic Glass & Automatic Brass-Glass Doors ----
  const wallH = 4.6;
  const addHotelGlazedWall = (cx: number, cz: number, len: number, alongX: boolean) => {
    const seg = new THREE.Group();
    seg.position.set(cx, 0, cz);
    if (!alongX) seg.rotation.y = Math.PI / 2;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(len, 0.85, 0.65), stoneMat);
    knee.position.y = 0.425;
    knee.castShadow = true;
    knee.receiveShadow = true;
    const header = new THREE.Mesh(new THREE.BoxGeometry(len, 0.85, 0.65), stoneMat);
    header.position.y = wallH - 0.425;
    const brassBand = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.72), brassMat);
    brassBand.position.y = wallH - 0.86;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, wallH - 1.7, 0.12), glassPaneMat);
    glass.position.y = 0.85 + (wallH - 1.7) / 2;
    seg.add(knee, header, brassBand, glass);
    const bays = Math.max(2, Math.round(len / 3.0));
    for (let i = 0; i <= bays; i++) {
      const mx = -len / 2 + (i / bays) * len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, wallH, 0.48), brassMat);
      post.position.set(mx, wallH / 2, 0);
      seg.add(post);
    }
    group.add(seg);
  };

  // West wall (x: 1975..1983 -> localX = -18.35) & East wall (x: 2342..2350 -> localX = +18.35)
  addHotelGlazedWall(-18.35, 0, 26.5, false);
  addHotelGlazedWall(18.35, 0, 26.5, false);
  // South wall left (x: 1975..2062 -> localX = -14.4, len = 8.7) & right (x: 2118..2350 -> localX = +7.15, len = 23.2)
  addHotelGlazedWall(-14.4, 12.85, 8.7, true);
  addHotelGlazedWall(7.15, 12.85, 23.2, true);
  // North wall left (x: 1975..2186 -> localX = -8.2, len = 21.1) & right (x: 2234..2350 -> localX = +12.95, len = 11.6)
  addHotelGlazedWall(-8.2, -12.85, 21.1, true);
  addHotelGlazedWall(12.95, -12.85, 11.6, true);

  // Marquee Sign Texture Helper
  const makeHotelSign = (title: string, subtitle: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1b1128';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 500, 100);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 54);
    ctx.fillStyle = '#f9a8d4';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 88);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    return t;
  };

  const entranceSignTex = makeHotelSign('PALM GRAND HOTEL', 'LOUNGE · DINING · SUITES · ENTER');

  // South Grand Entrance Canopy & Automatic Sliding Doors (localX = -7.25, width 5.6m)
  const southArch = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.9, 0.72), stoneMat);
  southArch.position.set(-7.25, wallH - 0.45, 12.85);
  const southCanopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 2.2), walnutMat);
  southCanopy.position.set(-7.25, 3.65, 14.0);
  const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.08, 0.08), warmGlowMat);
  canopyGlow.position.set(-7.25, 3.6, 15.1);
  const entranceBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 1.1),
    new THREE.MeshStandardMaterial({
      map: entranceSignTex,
      emissive: 0xf59e0b,
      emissiveMap: entranceSignTex,
      emissiveIntensity: 0.75,
      roughness: 0.26,
    })
  );
  entranceBanner.position.set(-7.25, 4.18, 13.3);
  group.add(southArch, southCanopy, canopyGlow, entranceBanner);

  const southDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(2.75, 3.55, 0.08), doorGlassMat);
  southDoorLeft.position.set(-8.62, 1.82, 12.85);
  const southDoorRight = new THREE.Mesh(new THREE.BoxGeometry(2.75, 3.55, 0.08), doorGlassMat);
  southDoorRight.position.set(-5.88, 1.82, 12.85);
  group.add(southDoorLeft, southDoorRight);

  // North Garden Patio Sliding Doors (localX = +4.75, width 4.8m)
  const northArch = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.9, 0.72), stoneMat);
  northArch.position.set(4.75, wallH - 0.45, -12.85);
  const northDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.55, 0.08), doorGlassMat);
  northDoorLeft.position.set(3.57, 1.82, -12.85);
  const northDoorRight = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.55, 0.08), doorGlassMat);
  northDoorRight.position.set(5.93, 1.82, -12.85);
  group.add(northArch, northDoorLeft, northDoorRight);

  const interiorStartIdx = group.children.length;

  // ---- 3. Concierge Check-In Desk (South-West: localX = -13.95, localZ = +5.85) ----
  const concierge = new THREE.Group();
  concierge.position.set(-13.95, 0.12, 5.85);
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 1.6), walnutMat);
  deskBody.position.y = 0.55;
  deskBody.castShadow = true;
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 1.75), creamWallMat);
  deskTop.position.y = 1.14;
  const deskBrass = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.12, 0.08), brassMat);
  deskBrass.position.set(0, 0.92, 0.82);
  const deskLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 10), warmGlowMat);
  deskLamp.position.set(1.5, 1.38, 0.1);
  concierge.add(deskBody, deskTop, deskBrass, deskLamp);
  group.add(concierge);

  // ---- 4. Central Floral Atrium Fountain (localX = -2.85, localZ = +0.75) ----
  const atrium = new THREE.Group();
  atrium.position.set(-2.85, 0.12, 0.75);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.72, 16), creamWallMat);
  basin.position.y = 0.36;
  const basinRim = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.08, 8, 24), brassMat);
  basinRim.rotation.x = Math.PI / 2;
  basinRim.position.y = 0.74;
  const waterGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.38, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.15 })
  );
  waterGlow.position.y = 0.66;
  const centerPalmPot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 1.1, 10), brassMat);
  centerPalmPot.position.y = 1.05;
  const palmCrown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 })
  );
  palmCrown.position.y = 2.05;
  atrium.add(basin, basinRim, waterGlow, centerPalmPot, palmCrown);
  group.add(atrium);

  // ---- 5. Candlelit Date-Night Dining & Mocktail Lounge (North-West) ----
  // Mocktail Bar (localX = -13.75, localZ = -10.85)
  const bar = new THREE.Group();
  bar.position.set(-13.75, 0.12, -10.85);
  const barCounter = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.08, 1.4), walnutMat);
  barCounter.position.y = 0.54;
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.09, 1.55), brassMat);
  barTop.position.y = 1.12;
  const barLight = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.08, 0.06), warmGlowMat);
  barLight.position.set(0, 0.95, 0.72);
  bar.add(barCounter, barTop, barLight);
  group.add(bar);

  // Two Candlelit Dining Tables (inside palm-dining-tables: localX = -14.4 & -11.0, localZ = -6.15)
  for (const tx of [-14.4, -11.0]) {
    const tbl = new THREE.Group();
    tbl.position.set(tx, 0.12, -6.15);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 0.74, 10), brassMat);
    base.position.y = 0.37;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 16), linenMat);
    top.position.y = 0.78;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 8), candleMat);
    candle.position.y = 0.93;
    tbl.add(base, top, candle);
    // Flanking velvet chairs
    for (const cz of [-1.25, 1.25]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.54), velvetRoseMat);
      seat.position.set(0, 0.25, cz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.1), velvetRoseMat);
      back.position.set(0, 0.68, cz + (cz > 0 ? 0.24 : -0.24));
      tbl.add(seat, back);
    }
    group.add(tbl);
  }

  // Interactive Dinner & Mocktails Floor Ring (localX = -7.45, localZ = -7.05)
  const dinnerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.92, 28),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  dinnerRing.rotation.x = -Math.PI / 2;
  dinnerRing.position.set(-7.45, 0.16, -7.05);
  group.add(dinnerRing);

  // ---- 6. Neon Sunset Dance Floor & DJ Booth (Center-North & East) ----
  const danceCanvas = document.createElement('canvas');
  danceCanvas.width = 256;
  danceCanvas.height = 256;
  const dCtx = danceCanvas.getContext('2d')!;
  const colors = ['#ec4899', '#38bdf8', '#f59e0b', '#a855f7'];
  for (let gx = 0; gx < 8; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      dCtx.fillStyle = colors[(gx + gy) % colors.length];
      dCtx.fillRect(gx * 32 + 2, gy * 32 + 2, 28, 28);
    }
  }
  const danceTex = new THREE.CanvasTexture(danceCanvas);
  danceTex.colorSpace = THREE.SRGBColorSpace;
  const danceFloorMat = new THREE.MeshStandardMaterial({
    map: danceTex,
    emissive: 0xec4899,
    emissiveMap: danceTex,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const danceFloor = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.05, 6.2), danceFloorMat);
  danceFloor.position.set(3.95, 0.135, -5.65);
  group.add(danceFloor);

  // DJ Booth Console (localX = +11.95, localZ = -8.25)
  const djBooth = new THREE.Group();
  djBooth.position.set(11.95, 0.12, -8.25);
  const djBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 4.4), walnutMat);
  djBody.position.y = 0.575;
  const djNeon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 4.1), roseGlowMat);
  djNeon.position.set(-1.22, 0.62, 0);
  const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), brassMat);
  deck1.position.set(0, 1.2, -0.75);
  const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), brassMat);
  deck2.position.set(0, 1.2, 0.75);
  djBooth.add(djBody, djNeon, deck1, deck2);
  group.add(djBooth);

  // Interactive Dance Floor Ring (localX = +3.95, localZ = -5.65)
  const danceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.02, 28),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.84 })
  );
  danceRing.rotation.x = -Math.PI / 2;
  danceRing.position.set(3.95, 0.17, -5.65);
  group.add(danceRing);

  // ---- 7. Cozy Skyline Rest & Recovery Suite (South-East Wing) ----
  // Privacy Partition Screen (palm-suite-divider-s: localX = +8.75, localZ = +10.4)
  const dividerWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 4.0), walnutMat);
  dividerWall.position.set(8.75, 1.9, 10.4);
  const dividerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 4.05), brassMat);
  dividerTrim.position.set(8.75, 3.68, 10.4);
  group.add(dividerWall, dividerTrim);

  // Plush King Relaxation Daybed (palm-suite-bed: localX = +15.05, localZ = +6.95)
  const suiteBed = new THREE.Group();
  suiteBed.position.set(15.05, 0.14, 6.95);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.42, 4.8), walnutMat);
  bedFrame.position.y = 0.21;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.34, 4.55), linenMat);
  mattress.position.y = 0.56;
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.18, 2.8), velvetRoseMat);
  duvet.position.set(0, 0.72, 0.75);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8, 4.8), walnutMat);
  headboard.position.set(1.9, 0.9, 0);
  const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.2, 1.4), linenMat);
  pillow1.position.set(1.25, 0.82, -1.0);
  const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.2, 1.4), linenMat);
  pillow2.position.set(1.25, 0.82, 1.0);
  const lampL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.38, 10), warmGlowMat);
  lampL.position.set(1.5, 1.15, -2.55);
  const lampR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.38, 10), warmGlowMat);
  lampR.position.set(1.5, 1.15, 2.55);
  suiteBed.add(bedFrame, mattress, duvet, headboard, pillow1, pillow2, lampL, lampR);
  group.add(suiteBed);

  // Interactive Rest & Recharge Floor Ring (localX = +10.35, localZ = +6.95)
  const restRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.92, 28),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  restRing.rotation.x = -Math.PI / 2;
  restRing.position.set(10.35, 0.16, 6.95);
  group.add(restRing);

  // Move all interior furniture & lounge fixtures into a distance-cullable sub-group
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'palm-grand-interior-detail';
  const interiorChildren = group.children.slice(interiorStartIdx);
  for (const child of interiorChildren) {
    interiorGroup.add(child);
  }
  group.add(interiorGroup);

  // ---- 8. Removable Upper Luxury Hotel Floors (Cutaway when Player Enters!) ----
  const upperFloorsGroup = new THREE.Group();
  upperFloorsGroup.name = 'palm-grand-upper-floors';
  const upperH = 10.6;
  const upperBody = new THREE.Mesh(
    new THREE.BoxGeometry(37.5, upperH, 26.5),
    new THREE.MeshStandardMaterial({ color: 0x2a1f3d, roughness: 0.55, metalness: 0.25 })
  );
  upperBody.position.set(0, wallH + upperH / 2, 0);
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  upperFloorsGroup.add(upperBody);

  const suiteWinMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.28,
  });
  for (let fl = 0; fl < 3; fl++) {
    const fy = wallH + 0.55 + fl * 3.35;
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(37.9, 0.36, 26.9), stoneMat);
    balcony.position.set(0, fy, 0);
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(37.62, 1.65, 26.62), suiteWinMat);
    winStrip.position.set(0, fy + 1.4, 0);
    upperFloorsGroup.add(balcony, winStrip);
  }
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(38.1, 0.22, 27.1), roseGlowMat);
  roofTrim.position.set(0, wallH + upperH + 0.15, 0);
  upperFloorsGroup.add(roofTrim);

  const roofSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 2.5),
    new THREE.MeshStandardMaterial({
      map: entranceSignTex,
      emissive: 0xf59e0b,
      emissiveMap: entranceSignTex,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  roofSign.position.set(0, wallH + upperH - 1.5, 13.34);
  upperFloorsGroup.add(roofSign);

  group.add(upperFloorsGroup);

  // Freeze static sub-mesh matrices (keep moving doors & pulsing rings dynamic)
  const dynamicSet = new Set<THREE.Object3D>([
    group,
    interiorGroup,
    upperFloorsGroup,
    southDoorLeft,
    southDoorRight,
    northDoorLeft,
    northDoorRight,
    dinnerRing,
    danceRing,
    restRing,
  ]);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (!dynamicSet.has(obj)) {
      obj.matrixAutoUpdate = false;
    }
  });

  return {
    group,
    upperFloorsGroup,
    southDoorLeft,
    southDoorRight,
    northDoorLeft,
    northDoorRight,
    danceFloorMat,
    candleMat,
    dinnerRing,
    danceRing,
    restRing,
    interiorGroup,
  };
}


