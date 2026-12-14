import type { WeatherOption } from '../types/simulation';

export type DayNightPhaseKey =
  | 'midnight'
  | 'dawn'
  | 'daylight'
  | 'sunset'
  | 'dusk';

export interface DayNightTheme {
  phaseKey: DayNightPhaseKey;
  phaseLabel: string;
  /** CSS sky gradient stops for HackCityWorld container */
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  /** Radial sun/moon horizon glow */
  horizonGlow: string;
  /** Overall theme lighting overlay tints (non-blocking atmospheric color grade) */
  lightingVeilTop: string;
  lightingVeilBottom: string;
  hudAccentHex: string;
  /** 0 = pure daylight, 1 = deep midnight */
  nightFactor: number;
  /** 0..1 peak at Neon Sunset */
  sunsetFactor: number;
  /** Three.js scene lighting & fog parameters */
  fogHex: number;
  fogDensityMult: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyLightHex: number;
  keyLightIntensity: number;
  keyLightPos: [number, number, number];
  rimLightHex: number;
  rimLightIntensity: number;
  oceanHex: number;
  exposure: number;
  neonGlowMult: number;
}

interface ColorRGB {
  r: number;
  g: number;
  b: number;
}

interface TimeKeyframe {
  minute: number;
  skyTop: ColorRGB;
  skyMid: ColorRGB;
  skyLow: ColorRGB;
  skyHorizon: ColorRGB;
  horizonGlow: ColorRGB;
  horizonGlowAlpha: number;
  veilTop: ColorRGB;
  veilTopAlpha: number;
  veilBottom: ColorRGB;
  veilBottomAlpha: number;
  fog: ColorRGB;
  fogDensityMult: number;
  hemiSky: ColorRGB;
  hemiGround: ColorRGB;
  hemiIntensity: number;
  keyLight: ColorRGB;
  keyLightIntensity: number;
  keyPos: [number, number, number];
  rimLight: ColorRGB;
  rimLightIntensity: number;
  ocean: ColorRGB;
  exposure: number;
  neonGlowMult: number;
  nightFactor: number;
  sunsetFactor: number;
}

function hex(h: number): ColorRGB {
  return {
    r: (h >> 16) & 0xff,
    g: (h >> 8) & 0xff,
    b: h & 0xff,
  };
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(a: ColorRGB, b: ColorRGB, t: number): ColorRGB {
  return {
    r: Math.round(lerpNum(a.r, b.r, t)),
    g: Math.round(lerpNum(a.g, b.g, t)),
    b: Math.round(lerpNum(a.b, b.b, t)),
  };
}

function rgbToHexNum(c: ColorRGB): number {
  return ((c.r & 0xff) << 16) | ((c.g & 0xff) << 8) | (c.b & 0xff);
}

function rgbToCssHex(c: ColorRGB): string {
  return `#${rgbToHexNum(c).toString(16).padStart(6, '0')}`;
}

function rgbToRgba(c: ColorRGB, alpha: number): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha.toFixed(3)})`;
}

// Sunset Boulevard coastal palette across the existing 24-hour simulation timeline
const KEYFRAMES: TimeKeyframe[] = [
  // 00:00 — Deep Midnight
  {
    minute: 0,
    skyTop: hex(0x10131d),
    skyMid: hex(0x172b34),
    skyLow: hex(0x24444a),
    skyHorizon: hex(0x514044),
    horizonGlow: hex(0xe7a271),
    horizonGlowAlpha: 0.14,
    veilTop: hex(0x294256),
    veilTopAlpha: 0.14,
    veilBottom: hex(0xb76d55),
    veilBottomAlpha: 0.05,
    fog: hex(0x28393d),
    fogDensityMult: 1.05,
    hemiSky: hex(0x809cba),
    hemiGround: hex(0x38383a),
    hemiIntensity: 0.88,
    keyLight: hex(0xe5e5d3),
    keyLightIntensity: 1.25,
    keyPos: [120, 98, 60],
    rimLight: hex(0x5caeaa),
    rimLightIntensity: 0.58,
    ocean: hex(0x113a42),
    exposure: 1.12,
    neonGlowMult: 1.15,
    nightFactor: 1.0,
    sunsetFactor: 0.0,
  },
  // 03:30 — Deep Midnight (late night hold)
  {
    minute: 210,
    skyTop: hex(0x10141f),
    skyMid: hex(0x173039),
    skyLow: hex(0x2c494b),
    skyHorizon: hex(0x55464c),
    horizonGlow: hex(0xd9a783),
    horizonGlowAlpha: 0.16,
    veilTop: hex(0x324b5c),
    veilTopAlpha: 0.13,
    veilBottom: hex(0xb47b60),
    veilBottomAlpha: 0.05,
    fog: hex(0x2c4245),
    fogDensityMult: 1.02,
    hemiSky: hex(0x819fb7),
    hemiGround: hex(0x403d3d),
    hemiIntensity: 0.9,
    keyLight: hex(0xf1e5ce),
    keyLightIntensity: 1.28,
    keyPos: [135, 92, 65],
    rimLight: hex(0x70aea6),
    rimLightIntensity: 0.56,
    ocean: hex(0x12404b),
    exposure: 1.13,
    neonGlowMult: 1.12,
    nightFactor: 0.98,
    sunsetFactor: 0.0,
  },
  // 05:45 — Cyber Dawn
  {
    minute: 345,
    skyTop: hex(0x536d91),
    skyMid: hex(0xad8ba4),
    skyLow: hex(0xe6a5a0),
    skyHorizon: hex(0xffd5a0),
    horizonGlow: hex(0xffdf9f),
    horizonGlowAlpha: 0.42,
    veilTop: hex(0xb996a6),
    veilTopAlpha: 0.12,
    veilBottom: hex(0xeec8ac),
    veilBottomAlpha: 0.14,
    fog: hex(0xc9a897),
    fogDensityMult: 0.85,
    hemiSky: hex(0xf2d8cc),
    hemiGround: hex(0x8e857e),
    hemiIntensity: 1.12,
    keyLight: hex(0xffdfbf),
    keyLightIntensity: 1.72,
    keyPos: [175, 42, 40],
    rimLight: hex(0x9cded6),
    rimLightIntensity: 0.65,
    ocean: hex(0x237d86),
    exposure: 1.19,
    neonGlowMult: 0.78,
    nightFactor: 0.42,
    sunsetFactor: 0.55,
  },
  // 10:00 — Synth Daylight
  {
    minute: 600,
    skyTop: hex(0x448cad),
    skyMid: hex(0x80b9d0),
    skyLow: hex(0xc0d9d1),
    skyHorizon: hex(0xffebc5),
    horizonGlow: hex(0xfff0be),
    horizonGlowAlpha: 0.3,
    veilTop: hex(0xc3e3e4),
    veilTopAlpha: 0.08,
    veilBottom: hex(0xead2b8),
    veilBottomAlpha: 0.07,
    fog: hex(0xaac8c7),
    fogDensityMult: 0.62,
    hemiSky: hex(0xd3ebec),
    hemiGround: hex(0xa9a095),
    hemiIntensity: 1.38,
    keyLight: hex(0xfff4e3),
    keyLightIntensity: 2.1,
    keyPos: [95, 130, 55],
    rimLight: hex(0xf4c0a3),
    rimLightIntensity: 0.44,
    ocean: hex(0x279d9b),
    exposure: 1.24,
    neonGlowMult: 0.5,
    nightFactor: 0.0,
    sunsetFactor: 0.0,
  },
  // 15:00 — Late Afternoon Golden Warmth
  {
    minute: 900,
    skyTop: hex(0x6198b5),
    skyMid: hex(0xa2b0c3),
    skyLow: hex(0xe6b6ab),
    skyHorizon: hex(0xffd8a7),
    horizonGlow: hex(0xffe7ac),
    horizonGlowAlpha: 0.34,
    veilTop: hex(0xd1b4b4),
    veilTopAlpha: 0.09,
    veilBottom: hex(0xf4c9ac),
    veilBottomAlpha: 0.1,
    fog: hex(0xc0aba1),
    fogDensityMult: 0.72,
    hemiSky: hex(0xf0dfd5),
    hemiGround: hex(0xa39a8d),
    hemiIntensity: 1.28,
    keyLight: hex(0xffe4c8),
    keyLightIntensity: 1.98,
    keyPos: [-65, 105, 85],
    rimLight: hex(0xb4d9c7),
    rimLightIntensity: 0.58,
    ocean: hex(0x298d8a),
    exposure: 1.22,
    neonGlowMult: 0.68,
    nightFactor: 0.15,
    sunsetFactor: 0.32,
  },
  // 18:30 — NEON SUNSET (Peak Vice City Magenta / Amber Horizon)
  {
    minute: 1110,
    skyTop: hex(0x856e9b),
    skyMid: hex(0xc98c99),
    skyLow: hex(0xf3a184),
    skyHorizon: hex(0xffd7a2),
    horizonGlow: hex(0xffe6a3),
    horizonGlowAlpha: 0.52,
    veilTop: hex(0xe89f96),
    veilTopAlpha: 0.06,
    veilBottom: hex(0xf3cfb4),
    veilBottomAlpha: 0.05,
    fog: hex(0xcab4b0),
    fogDensityMult: 0.68,
    hemiSky: hex(0xf6dfd3),
    hemiGround: hex(0xa09991),
    hemiIntensity: 1.43,
    keyLight: hex(0xffe2c8),
    keyLightIntensity: 2.22,
    keyPos: [-165, 46, 125],
    rimLight: hex(0x98ddd1),
    rimLightIntensity: 0.52,
    ocean: hex(0x2d9e96),
    exposure: 1.15,
    neonGlowMult: 0.54,
    nightFactor: 0.35,
    sunsetFactor: 1.0,
  },
  // 20:30 — Electric Dusk (Twilight transition into Deep Midnight)
  {
    minute: 1230,
    skyTop: hex(0x344659),
    skyMid: hex(0x6a687e),
    skyLow: hex(0xb27783),
    skyHorizon: hex(0xe8a78e),
    horizonGlow: hex(0xeaa885),
    horizonGlowAlpha: 0.3,
    veilTop: hex(0x747b92),
    veilTopAlpha: 0.15,
    veilBottom: hex(0xe69882),
    veilBottomAlpha: 0.1,
    fog: hex(0x7e7580),
    fogDensityMult: 0.96,
    hemiSky: hex(0xd6bbc2),
    hemiGround: hex(0x70635e),
    hemiIntensity: 1.02,
    keyLight: hex(0xf4d7cb),
    keyLightIntensity: 1.48,
    keyPos: [-85, 68, 110],
    rimLight: hex(0x7ec8c0),
    rimLightIntensity: 0.76,
    ocean: hex(0x20636b),
    exposure: 1.16,
    neonGlowMult: 1.06,
    nightFactor: 0.78,
    sunsetFactor: 0.42,
  },
  // 22:30 — Deep Midnight
  {
    minute: 1350,
    skyTop: hex(0x10131d),
    skyMid: hex(0x172b34),
    skyLow: hex(0x24444a),
    skyHorizon: hex(0x514044),
    horizonGlow: hex(0xe7a271),
    horizonGlowAlpha: 0.15,
    veilTop: hex(0x294256),
    veilTopAlpha: 0.14,
    veilBottom: hex(0xb76d55),
    veilBottomAlpha: 0.05,
    fog: hex(0x28393d),
    fogDensityMult: 1.05,
    hemiSky: hex(0x809cba),
    hemiGround: hex(0x38383a),
    hemiIntensity: 0.88,
    keyLight: hex(0xe5e5d3),
    keyLightIntensity: 1.25,
    keyPos: [105, 96, 65],
    rimLight: hex(0x5caeaa),
    rimLightIntensity: 0.58,
    ocean: hex(0x113a42),
    exposure: 1.12,
    neonGlowMult: 1.15,
    nightFactor: 1.0,
    sunsetFactor: 0.0,
  },
  // 24:00 — Wrap back to 00:00 Deep Midnight
  {
    minute: 1440,
    skyTop: hex(0x10131d),
    skyMid: hex(0x172b34),
    skyLow: hex(0x24444a),
    skyHorizon: hex(0x514044),
    horizonGlow: hex(0xe7a271),
    horizonGlowAlpha: 0.14,
    veilTop: hex(0x294256),
    veilTopAlpha: 0.14,
    veilBottom: hex(0xb76d55),
    veilBottomAlpha: 0.05,
    fog: hex(0x28393d),
    fogDensityMult: 1.05,
    hemiSky: hex(0x809cba),
    hemiGround: hex(0x38383a),
    hemiIntensity: 0.88,
    keyLight: hex(0xe5e5d3),
    keyLightIntensity: 1.25,
    keyPos: [120, 98, 60],
    rimLight: hex(0x5caeaa),
    rimLightIntensity: 0.58,
    ocean: hex(0x113a42),
    exposure: 1.12,
    neonGlowMult: 1.15,
    nightFactor: 1.0,
    sunsetFactor: 0.0,
  },
];

function getPhaseInfo(minute: number): {
  phaseKey: DayNightPhaseKey;
  phaseLabel: string;
  hudAccentHex: string;
} {
  if (minute >= 1020 && minute < 1185) {
    return {
      phaseKey: 'sunset',
      phaseLabel: 'Neon Sunset',
      hudAccentHex: '#FB923C',
    };
  }
  if (minute >= 1185 && minute < 1305) {
    return {
      phaseKey: 'dusk',
      phaseLabel: 'Electric Dusk',
      hudAccentHex: '#F43F8E',
    };
  }
  if (minute >= 270 && minute < 435) {
    return {
      phaseKey: 'dawn',
      phaseLabel: 'Cyber Dawn',
      hudAccentHex: '#F59E0B',
    };
  }
  if (minute >= 435 && minute < 1020) {
    return {
      phaseKey: 'daylight',
      phaseLabel: 'Synth Daylight',
      hudAccentHex: '#38BDF8',
    };
  }
  return {
    phaseKey: 'midnight',
    phaseLabel: 'Deep Midnight',
    hudAccentHex: '#818CF8',
  };
}

export function computeDayNightTheme(
  clockMinutes: number,
  weather: WeatherOption
): DayNightTheme {
  const m = ((clockMinutes % 1440) + 1440) % 1440;

  let a = KEYFRAMES[0];
  let b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (m >= KEYFRAMES[i].minute && m <= KEYFRAMES[i + 1].minute) {
      a = KEYFRAMES[i];
      b = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(1, b.minute - a.minute);
  const linearT = Math.min(1, Math.max(0, (m - a.minute) / span));
  // Smoothstep for gentle natural easing around horizon transitions
  const t = linearT * linearT * (3 - 2 * linearT);

  let skyTop = lerpColor(a.skyTop, b.skyTop, t);
  let skyMid = lerpColor(a.skyMid, b.skyMid, t);
  let skyLow = lerpColor(a.skyLow, b.skyLow, t);
  let skyHorizon = lerpColor(a.skyHorizon, b.skyHorizon, t);
  const horizonGlowRgb = lerpColor(a.horizonGlow, b.horizonGlow, t);
  let horizonGlowAlpha = lerpNum(a.horizonGlowAlpha, b.horizonGlowAlpha, t);
  const veilTopRgb = lerpColor(a.veilTop, b.veilTop, t);
  let veilTopAlpha = lerpNum(a.veilTopAlpha, b.veilTopAlpha, t);
  const veilBottomRgb = lerpColor(a.veilBottom, b.veilBottom, t);
  let veilBottomAlpha = lerpNum(a.veilBottomAlpha, b.veilBottomAlpha, t);

  let fog = lerpColor(a.fog, b.fog, t);
  let fogDensityMult = lerpNum(a.fogDensityMult, b.fogDensityMult, t);
  let hemiSky = lerpColor(a.hemiSky, b.hemiSky, t);
  const hemiGround = lerpColor(a.hemiGround, b.hemiGround, t);
  let hemiIntensity = lerpNum(a.hemiIntensity, b.hemiIntensity, t);
  const keyLight = lerpColor(a.keyLight, b.keyLight, t);
  let keyLightIntensity = lerpNum(a.keyLightIntensity, b.keyLightIntensity, t);
  const keyLightPos: [number, number, number] = [
    lerpNum(a.keyPos[0], b.keyPos[0], t),
    lerpNum(a.keyPos[1], b.keyPos[1], t),
    lerpNum(a.keyPos[2], b.keyPos[2], t),
  ];
  const rimLight = lerpColor(a.rimLight, b.rimLight, t);
  const rimLightIntensity = lerpNum(a.rimLightIntensity, b.rimLightIntensity, t);
  const ocean = lerpColor(a.ocean, b.ocean, t);
  let exposure = lerpNum(a.exposure, b.exposure, t);
  const neonGlowMult = lerpNum(a.neonGlowMult, b.neonGlowMult, t);
  const nightFactor = lerpNum(a.nightFactor, b.nightFactor, t);
  const sunsetFactor = lerpNum(a.sunsetFactor, b.sunsetFactor, t);

  // Weather atmospheric tint modulation
  if (weather === 'Heavy Neon Rain') {
    skyTop = lerpColor(skyTop, hex(0x37434f), 0.22);
    skyMid = lerpColor(skyMid, hex(0x7b7b8a), 0.18);
    skyHorizon = lerpColor(skyHorizon, hex(0xd4a28f), 0.15);
    fog = lerpColor(fog, hex(0x677c81), 0.18);
    fogDensityMult *= 1.25;
    keyLightIntensity *= 0.76;
    horizonGlowAlpha *= 0.72;
    veilTopAlpha += 0.03;
  } else if (weather === 'Heatwave') {
    skyLow = lerpColor(skyLow, hex(0xe39776), 0.22);
    skyHorizon = lerpColor(skyHorizon, hex(0xf59e0b), 0.26);
    fog = lerpColor(fog, hex(0xb58a68), 0.16);
    hemiSky = lerpColor(hemiSky, hex(0xf5be77), 0.18);
    fogDensityMult *= 1.12;
    veilBottomAlpha += 0.05;
    exposure += 0.04;
  }

  const phase = getPhaseInfo(m);

  return {
    phaseKey: phase.phaseKey,
    phaseLabel: phase.phaseLabel,
    skyTop: rgbToCssHex(skyTop),
    skyMid: rgbToCssHex(skyMid),
    skyLow: rgbToCssHex(skyLow),
    skyHorizon: rgbToCssHex(skyHorizon),
    horizonGlow: rgbToRgba(horizonGlowRgb, horizonGlowAlpha),
    lightingVeilTop: rgbToRgba(veilTopRgb, veilTopAlpha),
    lightingVeilBottom: rgbToRgba(veilBottomRgb, veilBottomAlpha),
    hudAccentHex: phase.hudAccentHex,
    nightFactor,
    sunsetFactor,
    fogHex: rgbToHexNum(fog),
    fogDensityMult,
    hemiSkyHex: rgbToHexNum(hemiSky),
    hemiGroundHex: rgbToHexNum(hemiGround),
    hemiIntensity,
    keyLightHex: rgbToHexNum(keyLight),
    keyLightIntensity,
    keyLightPos,
    rimLightHex: rgbToHexNum(rimLight),
    rimLightIntensity,
    oceanHex: rgbToHexNum(ocean),
    exposure,
    neonGlowMult,
  };
}

/** User-facing lighting preference. 'golden' is a visual override, not a clock change. */
export type CityLightingMode = 'golden' | 'clock';

/** Golden-hour art direction with weather response. Preserve the simulation factors
 * consumed by traffic/gameplay even while the rendered sky is held at sunset. */
export function computeCityVisualTheme(
  clockMinutes: number,
  weather: WeatherOption,
  mode: CityLightingMode = 'golden'
): DayNightTheme {
  const actual = computeDayNightTheme(clockMinutes, weather);
  if (mode === 'clock') return actual;
  const golden = computeDayNightTheme(1110, weather);
  return {
    ...golden,
    phaseLabel: 'Sunset Boulevard — Golden Hour',
    nightFactor: actual.nightFactor,
    sunsetFactor: actual.sunsetFactor,
    hudAccentHex: '#FF826D',
  };
}
