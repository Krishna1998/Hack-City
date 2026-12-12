import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BriefcaseMedical,
  Camera,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coffee,
  Coins,
  Compass,
  EyeOff,
  Flame,
  Heart,
  Lock,
  MessageSquare,
  Moon,
  Music,
  Navigation,
  Paintbrush,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Star,
  Sunset,
  Timer,
  UserCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { computeDayNightTheme } from '../game/dayNightTheme';
import {
  ALLEY_HIDE_SECONDS,
  COMPANION_SKILLS,
  EMOTION_STYLES,
  LOCKUP_POS,
  LOCKUP_RELEASE_POS,
  MAX_MEDICAL_KITS,
  MAX_WANTED_STARS,
  NPC_ORDER,
  NPC_PROFILES,
  RESPRAY_COOLDOWN_COST,
  VIKRAM_GARAGE_RESPRAY_POS,
  getMedicalKitPrice,
  getWeatherChangeReaction,
} from '../data/npcs';
import {
  BUILDINGS,
  CHECKPOINT_BARRICADES,
  EAST_PIER_RECT,
  INITIAL_VEHICLES,
  NPC_PLACEMENTS,
  PALM_TREES,
  PIER_RECT,
  ROAD_RECTS,
  STREET_LIGHTS,
  WATER_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  isPositionBlocked,
  type ParkedVehicle,
} from '../game/cityLayout';
import {
  createBuilding3D,
  createCharacterModel,
  createContactShadowTexture,
  createGetawayBoat3D,
  createImpactBurst3D,
  createPalmTree3D,
  createPoliceChopper3D,
  createPoliceLockupCell3D,
  createQuestBeacon3D,
  createStreetLamp3D,
  createVehicleModel,
  createWaypointArrow3D,
  createWindowTexture,
  type CharacterRig,
  type ImpactBurstRig,
  type VehicleRig,
} from '../game/models3d';
import {
  isSfxMuted,
  playCarHitSound,
  playLockupSlamSound,
  playNitroBoostSound,
  playPoliceSirenPulse,
  subscribeSfxMute,
  toggleSfxMuted,
} from '../game/impactAudio';
import {
  computeCityPath,
  getNearestLandmarkLabel,
  pickAutonomousRoutine,
  type NavPoint,
} from '../game/npcNavigation';
import type {
  NpcEmotion,
  NpcId,
  NpcRuntimeState,
  PlayerState,
  SideQuest,
  SpatialObservationType,
  WorldEffectsState,
  WorldState,
  ZoyaCompanionAction,
} from '../types/simulation';

const SCALE = 10; // 10 layout pixels = 1 Three.js meter (360m x 240m Big City)
const PIER9_INTERCEPT_POS = { x: 415, y: 2160 };

const ALLEY_HIDEOUTS: Array<{ id: string; x: number; y: number; label: string }> = [
  { id: 'west-docks', x: 465, y: 600, label: 'Harbor Storage Alley' },
  { id: 'midtown', x: 1088, y: 600, label: 'Clinic Shadow Alley' },
  { id: 'synth-strip', x: 1728, y: 1120, label: 'Vice Vinyl Back-Alley' },
  { id: 'casino-row', x: 2385, y: 600, label: 'Palm Hotel Back-Alley' },
  { id: 'skyline-marina', x: 3008, y: 1120, label: 'Night Market Alley' },
];

const EMOTION_RING_HEX: Record<NpcEmotion, number> = {
  Neutral: 0x38bdf8,
  Friendly: 0x10b981,
  Suspicious: 0xf59e0b,
  Angry: 0xef4444,
  Panicked: 0xf43f8e,
};

const NPC_PATROL_ROUTES: Record<
  NpcId,
  {
    patrol: Array<{ x: number; y: number }>;
    shelter: { x: number; y: number };
  }
> = {
  zoya: {
    patrol: [
      { x: 895, y: 1202 },
      { x: 938, y: 1206 },
      { x: 856, y: 1196 },
    ],
    shelter: { x: 895, y: 1212 },
  },
  marco: {
    patrol: [
      { x: 455, y: 1085 },
      { x: 486, y: 1126 },
      { x: 438, y: 1110 },
    ],
    shelter: { x: 448, y: 1072 },
  },
  elena: {
    patrol: [
      { x: 1525, y: 735 },
      { x: 1554, y: 762 },
      { x: 1495, y: 752 },
    ],
    shelter: { x: 1515, y: 726 },
  },
  marcus: {
    patrol: [
      { x: 1070, y: 260 },
      { x: 1105, y: 274 },
      { x: 1045, y: 272 },
    ],
    shelter: { x: 1068, y: 252 },
  },
  meera: {
    patrol: [
      { x: 895, y: 745 },
      { x: 932, y: 752 },
      { x: 860, y: 748 },
    ],
    shelter: { x: 895, y: 732 },
  },
  aarav: {
    patrol: [
      { x: 1525, y: 222 },
      { x: 1565, y: 230 },
      { x: 1485, y: 226 },
    ],
    shelter: { x: 1525, y: 214 },
  },
};

function getAmbientBark(
  id: NpcId,
  emotion: NpcEmotion,
  weather: WorldState['weather'],
  cityEvent: WorldState['cityEvent'],
  inCarName: string | null,
  pier9Active: boolean
): string {
  if (inCarName) {
    if (id === 'zoya') return `Oye hero! Sick ${inCarName.split(' ').pop()}—unlock shotgun right now, no cap!`;
    if (id === 'marco') return `Nice ${inCarName.split(' ').pop()} — pop the hood if you want real torque.`;
    if (id === 'elena') return 'Whoa, watch the wet curb! Want an espresso to-go?';
    if (id === 'meera') return 'Please drive carefully on these wet roads—my ER is already full!';
    if (id === 'aarav') return `WHOA!! Cool ${inCarName.split(' ').pop()}!! Rev it once, Bhaiya!`;
    return 'Nice wheels. Hope those plates are clean tonight.';
  }
  if (pier9Active && id === 'marcus') {
    return 'Getaway boat is at Harbor Pier 9 — move in now!';
  }
  if (emotion === 'Angry') {
    if (id === 'zoya') return 'Excuse me?! Drama mat kar—apologize with hot chai right now!';
    if (id === 'marco') return 'Back off before I swing this wrench.';
    if (id === 'elena') return 'Please leave my café alone!';
    if (id === 'meera') return 'This is a medical sanctuary—step back right now.';
    if (id === 'aarav') return "Hey, that's not fair! Leave me alone!";
    return 'Watch yourself. You are one step from cuffs.';
  }
  if (emotion === 'Panicked') {
    if (id === 'zoya') return 'Brooo sirens everywhere—grab my hand, let’s dip fast!';
    if (id === 'elena') return 'Did you hear those sirens? Stay low!';
    if (id === 'marco') return 'Too much heat on the docks tonight…';
    if (id === 'meera') return 'Stay calm—are there more injured people downtown?!';
    if (id === 'aarav') return 'Whoa, those sirens are scary… I hope Mom doesn’t see me!';
    return 'My cover might be blown. Keep moving.';
  }
  if (weather === 'Heavy Neon Rain') {
    if (id === 'zoya') return 'Neon rain + midnight date? Full Bollywood main-character energy, jaanu!';
    if (id === 'marco') return 'Acid rain rusts good chrome. Step under the bay.';
    if (id === 'elena') return 'Brutal downpour — hot oat espresso inside!';
    if (id === 'meera') return 'Come under the clinic awning—you will catch a chill out here.';
    if (id === 'aarav') return 'My mini-drone hates this rain—look at all the neon puddles!';
    return 'Rain washes away tracks, not motives.';
  }
  if (weather === 'Heatwave') {
    if (id === 'zoya') return 'Uff this heatwave is wild—need iced cutting chai right now!';
    if (id === 'marco') return 'Engines run hot in this heatwave—watch your coolant gauge.';
    if (id === 'elena') return 'Sweltering night out there—step in for iced midnight espresso!';
    if (id === 'meera') return 'Stay hydrated in this heatwave—dehydration hits fast while sprinting.';
    if (id === 'aarav') return 'This heatwave is crazy, but my mini-drone loves the warm updrafts!';
    return 'Humid heatwave keeps tempers short across Downtown.';
  }
  if (weather === 'Clear Night' && cityEvent === 'Quiet Night') {
    if (id === 'zoya') return 'Clear neon skies & zero stress—perfect night to cruise the strip!';
    if (id === 'marco') return 'Dry asphalt and cool air—ideal conditions for the Turbo Banshee.';
    if (id === 'elena') return 'Love a clear breeze over Café Neon after all those storms.';
    if (id === 'meera') return 'Calm, clear night—the clinic can finally catch its breath.';
    if (id === 'aarav') return 'Clear skies mean maximum signal range for my mini-drone!';
    return 'Clear skyline tonight—every movement on the docks is visible.';
  }
  if (cityEvent === 'Police Checkpoint Lockdown') {
    if (id === 'zoya') return 'Cops locking the strip? Chill scenes babe, I’ll distract them anytime!';
    if (id === 'marco') return 'VCPD locked the bridges. Bad night for loud exhausts.';
    if (id === 'elena') return 'Checkpoint lights everywhere tonight…';
    if (id === 'meera') return 'Ambulances can barely get through these checkpoints…';
    if (id === 'aarav') return 'Police barricades everywhere! Feels like an arcade level!';
    return 'Lockdown holds the rat in the cage.';
  }
  if (emotion === 'Friendly') {
    if (id === 'zoya') return 'Arey jaanu!! Say less—where we causing chaos tonight?';
    if (id === 'marco') return 'Hey, good to see someone who respects real steel.';
    if (id === 'elena') return 'Hey friend! Fresh midnight roast just finished.';
    if (id === 'meera') return 'Good to see you safe! Need a quick checkup or stamina tonic?';
    if (id === 'aarav') return 'Hey Bhaiya!! Wanna see what my mini-drone spotted?';
    return 'Good timing. Got fresh intel for the case?';
  }
  if (id === 'zoya') return 'Oye hero, vibe check! Need a ride-or-die partner tonight?';
  if (id === 'marco') return 'You buying parts or wasting my midnight?';
  if (id === 'elena') return 'Late night in Hack City — rough shift out there?';
  if (id === 'meera') return 'Neon Mercy Clinic is open—everything alright?';
  if (id === 'aarav') return 'Psst! Did you see that super fast black car go by?';
  return 'Step into the light. Let me see who you are.';
}

// Pre-allocated scratch vectors (zero GC in render loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _rayHit = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _targetFogColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetKeyColor = new THREE.Color();
const _targetRimColor = new THREE.Color();
const _targetOceanColor = new THREE.Color();

interface HackCityWorldProps {
  world: WorldState;
  activeNpcId: NpcId;
  npcs: Record<NpcId, NpcRuntimeState>;
  worldEffects: WorldEffectsState;
  player: PlayerState;
  meeraTrust: number;
  dockOpen?: boolean;
  activeQuest: SideQuest | null;
  npcSpeechBubbles: Partial<Record<NpcId, { text: string; expiresAt: number }>>;
  thinkingNpcId?: NpcId | null;
  npcPositionsRef?: MutableRefObject<Record<NpcId, { x: number; y: number }>>;
  onProximityBanter?: (pair: {
    fromNpcId: NpcId;
    toNpcId: NpcId;
    distance: number;
  }) => void;
  teleportTarget: { npcId: NpcId; nonce: number } | null;
  onTalkToNpc: (npcId: NpcId) => void;
  onFocusNpc: (npcId: NpcId) => void;
  onVehicleChange?: (vehicleName: string | null) => void;
  onCompletePier9Sting?: () => void;
  onCompleteSideQuest?: (questId: string) => void;
  onSpatialObservation?: (obs: {
    type: SpatialObservationType;
    npcId: NpcId;
    summary: string;
  }) => void;
  onUseMedicalKit?: () => void;
  onBuyMedicalKit?: () => void;
  onPlayerDamage?: (
    amount: number,
    source?: 'crash' | 'traffic_hit'
  ) => void;
  onCitizenHit?: (citizenName: string, vehicleName: string) => void;
  onPlayerArrested?: () => void;
  onEvadePolice?: () => void;
  onPayBail?: () => void;
  onReleaseFromLockup?: () => void;
  onResprayCoolDown?: () => void;
  onClearHeat?: (source: 'alley' | 'respray') => void;
  onUseBribePass?: () => void;
  onQuestExpired?: (questId: string) => void;
  onSyncStamina?: (stamina: number) => void;
  onSetClockMinutes?: (minutes: number) => void;
  onNpcFaceToFaceMeet?: (info: {
    npcAId: NpcId;
    npcBId: NpcId;
    locationLabel: string;
    playerNearby: boolean;
  }) => void;
  onNpcInterruptMeeting?: (info: {
    talkedNpcId: NpcId;
    partnerNpcId: NpcId;
  }) => void;
  onNpcEmergencyAction?: (info: {
    npcId: NpcId;
    kind: 'treat_victim' | 'investigate_scene';
    summary: string;
  }) => void;
  summonMeeting?: { npcAId: NpcId; npcBId: NpcId; nonce: number } | null;
  zoyaFollowing?: boolean;
  zoyaCommandSignal?: { action: ZoyaCompanionAction; nonce: number } | null;
  onZoyaCommand?: (action: ZoyaCompanionAction) => void;
  activeCompanionId?: NpcId | null;
  companionSkillCooldownSec?: number;
  onTriggerCompanionSkill?: (npcId: NpcId) => void;
  onDismissCompanion?: () => void;
  unreadPhoneCount?: number;
  onOpenBurnerPhone?: () => void;
  finaleUnlocked?: boolean;
  finaleCompleted?: boolean;
  onLaunchFinale?: () => void;
}

interface PolicePursuitUnit {
  id: string;
  active: boolean;
  x: number;
  y: number;
  angle: number;
  speed: number;
  stuckTimer: number;
  rig: VehicleRig;
}

interface AmbientTraffic {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  isPolice: boolean;
  brakeTimer: number;
  rig: VehicleRig;
}

interface AmbientCitizen {
  id: string;
  name: string;
  x: number;
  y: number;
  route: Array<{ x: number; y: number }>;
  waypointIdx: number;
  speed: number;
  walkCycle: number;
  knockVx: number;
  knockVy: number;
  airY: number;
  velY: number;
  stunTimer: number;
  panicTimer: number;
  tumbleDir: number;
  hitCooldownUntil: number;
  barkText: string | null;
  barkUntil: number;
  rig: CharacterRig;
}

interface ProjectedNpcLabel {
  id: NpcId;
  x: number;
  y: number;
  visible: boolean;
  bubbleText: string | null;
  activityLabel: string | null;
  inMeeting: boolean;
}

interface ProjectedCitizenBark {
  id: string;
  name: string;
  x: number;
  y: number;
  text: string;
}

interface HudState {
  nearbyNpcId: NpcId | null;
  nearbyMeetingPartnerId: NpcId | null;
  nearbyVehicleName: string | null;
  inVehicleName: string | null;
  nearPier9Sting: boolean;
  nearActiveQuest: boolean;
  nearVikramGarage: boolean;
  espressoSecondsLeft: number;
  staminaSurgeSecondsLeft: number;
  districtName: string;
  speedMph: number;
  cameraMode: 'chase' | 'aerial';
  hitFlashActive: boolean;
  arrestPercent: number;
  evadeSecondsLeft: number;
  alleyHideSecondsLeft: number;
  alleyHideLabel: string | null;
  questSecondsLeft: number;
  activeQuestDistanceM: number;
  lockupSecondsLeft: number;
  activePoliceCount: number;
  labels: Record<NpcId, ProjectedNpcLabel>;
  citizenBarks: ProjectedCitizenBark[];
}

const CITIZEN_BARKS = [
  'Arey! Dekh ke chala!!',
  'Hey!! Watch where you are driving!',
  'Ouch!! My phone almost broke!',
  'Bhai, brake laga le!!',
  'Whoa! Are you trying to run me over?!',
  'Hey! Slow down on the avenue!',
];

const CITIZEN_DEFS: Array<{
  id: string;
  name: string;
  palette: {
    jacket: number;
    accent: number;
    pants: number;
    skin: number;
    hair: number;
  };
  speed: number;
  route: Array<{ x: number; y: number }>;
}> = [
  {
    id: 'cit-rohan',
    name: 'Rohan',
    palette: { jacket: 0x312e81, accent: 0x38bdf8, pants: 0x1e293b, skin: 0xdca884, hair: 0x111827 },
    speed: 44,
    route: [
      { x: 760, y: 762 },
      { x: 1080, y: 762 },
      { x: 1350, y: 762 },
      { x: 1640, y: 762 },
    ],
  },
  {
    id: 'cit-priya',
    name: 'Priya',
    palette: { jacket: 0x831843, accent: 0xf472b6, pants: 0x1f2937, skin: 0xe6b998, hair: 0x171419 },
    speed: 48,
    route: [
      { x: 1620, y: 982 },
      { x: 1320, y: 982 },
      { x: 1090, y: 982 },
      { x: 750, y: 982 },
    ],
  },
  {
    id: 'cit-kabir',
    name: 'Kabir',
    palette: { jacket: 0x14532d, accent: 0x34d399, pants: 0x18181b, skin: 0xc99672, hair: 0x18181b },
    speed: 46,
    route: [
      { x: 472, y: 970 },
      { x: 695, y: 970 },
      { x: 695, y: 762 },
      { x: 472, y: 762 },
    ],
  },
  {
    id: 'cit-neha',
    name: 'Neha',
    palette: { jacket: 0x7c2d12, accent: 0xfb923c, pants: 0x1e1b4b, skin: 0xe8be9e, hair: 0x1c1917 },
    speed: 42,
    route: [
      { x: 240, y: 222 },
      { x: 695, y: 222 },
      { x: 1085, y: 222 },
      { x: 695, y: 222 },
    ],
  },
  {
    id: 'cit-siddharth',
    name: 'Siddharth',
    palette: { jacket: 0x1e3a5f, accent: 0x22d3ee, pants: 0x0f172a, skin: 0xd5a07a, hair: 0x11131d },
    speed: 50,
    route: [
      { x: 1102, y: 755 },
      { x: 1325, y: 755 },
      { x: 1325, y: 980 },
      { x: 1102, y: 980 },
    ],
  },
  {
    id: 'cit-anjali',
    name: 'Anjali',
    palette: { jacket: 0x581c87, accent: 0xe879f9, pants: 0x1e293b, skin: 0xe4b592, hair: 0x171419 },
    speed: 45,
    route: [
      { x: 472, y: 440 },
      { x: 472, y: 755 },
      { x: 695, y: 755 },
      { x: 695, y: 440 },
    ],
  },
  {
    id: 'cit-dev',
    name: 'Dev',
    palette: { jacket: 0x3f3f46, accent: 0xfacc15, pants: 0x111827, skin: 0xcf9b76, hair: 0x18181b },
    speed: 47,
    route: [
      { x: 1732, y: 758 },
      { x: 1945, y: 758 },
      { x: 1945, y: 432 },
      { x: 1732, y: 432 },
    ],
  },
  {
    id: 'cit-zoya',
    name: 'Meenakshi',
    palette: { jacket: 0x155e75, accent: 0x67e8f9, pants: 0x1e1b4b, skin: 0xebc2a4, hair: 0x1c1917 },
    speed: 44,
    route: [
      { x: 720, y: 432 },
      { x: 1095, y: 432 },
      { x: 1335, y: 432 },
      { x: 1680, y: 432 },
    ],
  },
  {
    id: 'cit-vikrant',
    name: 'Vikrant',
    palette: { jacket: 0x1e293b, accent: 0x22d3ee, pants: 0x0f172a, skin: 0xd9a882, hair: 0x111827 },
    speed: 48,
    route: [
      { x: 2620, y: 222 },
      { x: 3010, y: 222 },
      { x: 3010, y: 746 },
      { x: 2620, y: 746 },
    ],
  },
  {
    id: 'cit-tanya',
    name: 'Tanya',
    palette: { jacket: 0x701a75, accent: 0xf43f8e, pants: 0x1f2937, skin: 0xe8be9e, hair: 0x1a111b },
    speed: 46,
    route: [
      { x: 2620, y: 982 },
      { x: 3010, y: 982 },
      { x: 3010, y: 1268 },
      { x: 2620, y: 1268 },
    ],
  },
  {
    id: 'cit-arjun-k',
    name: 'Karan',
    palette: { jacket: 0x1e3a8a, accent: 0xf59e0b, pants: 0x111827, skin: 0xcf9b76, hair: 0x18181b },
    speed: 45,
    route: [
      { x: 700, y: 1498 },
      { x: 1330, y: 1498 },
      { x: 1330, y: 1802 },
      { x: 700, y: 1802 },
    ],
  },
  {
    id: 'cit-simran',
    name: 'Simran',
    palette: { jacket: 0x064e3b, accent: 0x34d399, pants: 0x18181b, skin: 0xe4b592, hair: 0x171419 },
    speed: 47,
    route: [
      { x: 1945, y: 1802 },
      { x: 2620, y: 1802 },
      { x: 2620, y: 2022 },
      { x: 1945, y: 2022 },
    ],
  },
  {
    id: 'cit-rahul',
    name: 'Rahul',
    palette: { jacket: 0x3f1d38, accent: 0xfb7185, pants: 0x0f172a, skin: 0xd5a07a, hair: 0x11131d },
    speed: 49,
    route: [
      { x: 3010, y: 746 },
      { x: 3228, y: 746 },
      { x: 3228, y: 1498 },
      { x: 3010, y: 1498 },
    ],
  },
  {
    id: 'cit-diya',
    name: 'Diya',
    palette: { jacket: 0x312e81, accent: 0xa855f7, pants: 0x1e1b4b, skin: 0xe6b998, hair: 0x1c1917 },
    speed: 44,
    route: [
      { x: 1330, y: 2022 },
      { x: 1945, y: 2022 },
      { x: 1945, y: 1498 },
      { x: 1330, y: 1498 },
    ],
  },
];

function getDistrictLabel(x: number, y: number): string {
  if (x >= 3040 && y < 1470) return 'Skyline Financial Heights';
  if (x >= 3040) return 'Skyline Marina Club';
  if (x >= 2420 && y < 430) return 'Cybertech Plaza';
  if (x >= 2420 && y < 960) return 'Starlight Casino Strip';
  if (x >= 2420 && y < 1470) return 'Neon Night Market';
  if (x >= 2420) return 'East Bay Resort · Boardwalk';
  if (y >= 1780 && x < 670) return 'Harbor Pier 9 · Docks';
  if (y >= 1780) return 'Oceanfront Promenade';
  if (y >= 1300 && x < 670) return 'Pier 9 Customs District';
  if (y >= 1300 && x < 1920) return 'Sunset Strip · Synth Mall';
  if (y >= 1300) return 'Bayview Coastal Towers';
  if (x >= 1920 && y >= 960) return 'VCPD Central Precinct';
  if (x >= 1920) return 'Palm Grand Strip';
  if (y > 960 && x < 700) return 'Neon Docks · Garage';
  if (y < 420 && x < 680) return 'Downtown Bank Plaza';
  if (y < 420 && x >= 680 && x < 1300) return 'Rooftop Overlook';
  if (x >= 1300 && y >= 420 && y <= 960) return 'Midnight Synth Strip';
  if (y > 960) return 'Marina Lounge District';
  return 'Hack City Boulevard';
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function HackCityWorld({
  world,
  activeNpcId,
  npcs,
  worldEffects,
  player,
  meeraTrust,
  dockOpen = false,
  activeQuest,
  npcSpeechBubbles,
  thinkingNpcId = null,
  npcPositionsRef,
  onProximityBanter,
  teleportTarget,
  onTalkToNpc,
  onFocusNpc,
  onVehicleChange,
  onCompletePier9Sting,
  onCompleteSideQuest,
  onSpatialObservation,
  onUseMedicalKit,
  onBuyMedicalKit,
  onPlayerDamage,
  onCitizenHit,
  onPlayerArrested,
  onEvadePolice,
  onPayBail,
  onReleaseFromLockup,
  onResprayCoolDown,
  onClearHeat,
  onUseBribePass,
  onQuestExpired,
  onSyncStamina,
  onSetClockMinutes,
  onNpcFaceToFaceMeet,
  onNpcInterruptMeeting,
  onNpcEmergencyAction,
  summonMeeting,
  zoyaFollowing = false,
  zoyaCommandSignal,
  onZoyaCommand,
  activeCompanionId = null,
  companionSkillCooldownSec = 0,
  onTriggerCompanionSkill,
  onDismissCompanion,
  unreadPhoneCount = 0,
  onOpenBurnerPhone,
  finaleUnlocked = false,
  finaleCompleted = false,
  onLaunchFinale,
}: HackCityWorldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const radarRef = useRef<HTMLCanvasElement | null>(null);

  const worldRef = useRef(world);
  worldRef.current = world;

  const npcsRef = useRef(npcs);
  npcsRef.current = npcs;

  const worldEffectsRef = useRef(worldEffects);
  worldEffectsRef.current = worldEffects;

  const playerStateRef = useRef(player);
  playerStateRef.current = player;

  const staminaLocalRef = useRef<number>(player.stamina);
  useEffect(() => {
    if (Math.abs(player.stamina - staminaLocalRef.current) >= 12 || player.stamina === 100) {
      staminaLocalRef.current = player.stamina;
    }
  }, [player.stamina]);

  const activeQuestRef = useRef<SideQuest | null>(activeQuest);
  activeQuestRef.current = activeQuest;

  const speechBubblesRef = useRef(npcSpeechBubbles);
  speechBubblesRef.current = npcSpeechBubbles;

  const onTalkRef = useRef(onTalkToNpc);
  onTalkRef.current = onTalkToNpc;

  const onFocusRef = useRef(onFocusNpc);
  onFocusRef.current = onFocusNpc;

  const onVehicleChangeRef = useRef(onVehicleChange);
  onVehicleChangeRef.current = onVehicleChange;

  const onCompletePier9Ref = useRef(onCompletePier9Sting);
  onCompletePier9Ref.current = onCompletePier9Sting;

  const onCompleteQuestRef = useRef(onCompleteSideQuest);
  onCompleteQuestRef.current = onCompleteSideQuest;

  const onSpatialObsRef = useRef(onSpatialObservation);
  onSpatialObsRef.current = onSpatialObservation;

  const onUseMedkitRef = useRef(onUseMedicalKit);
  onUseMedkitRef.current = onUseMedicalKit;

  const onPlayerDamageRef = useRef(onPlayerDamage);
  onPlayerDamageRef.current = onPlayerDamage;

  const onCitizenHitRef = useRef(onCitizenHit);
  onCitizenHitRef.current = onCitizenHit;

  const onPlayerArrestedRef = useRef(onPlayerArrested);
  onPlayerArrestedRef.current = onPlayerArrested;

  const onEvadePoliceRef = useRef(onEvadePolice);
  onEvadePoliceRef.current = onEvadePolice;

  const onReleaseFromLockupRef = useRef(onReleaseFromLockup);
  onReleaseFromLockupRef.current = onReleaseFromLockup;

  const onClearHeatRef = useRef(onClearHeat);
  onClearHeatRef.current = onClearHeat;

  const onQuestExpiredRef = useRef(onQuestExpired);
  onQuestExpiredRef.current = onQuestExpired;

  const onSyncStaminaRef = useRef(onSyncStamina);
  onSyncStaminaRef.current = onSyncStamina;

  const onNpcFaceToFaceMeetRef = useRef(onNpcFaceToFaceMeet);
  onNpcFaceToFaceMeetRef.current = onNpcFaceToFaceMeet;

  const onNpcInterruptMeetingRef = useRef(onNpcInterruptMeeting);
  onNpcInterruptMeetingRef.current = onNpcInterruptMeeting;

  const onNpcEmergencyActionRef = useRef(onNpcEmergencyAction);
  onNpcEmergencyActionRef.current = onNpcEmergencyAction;

  const onProximityBanterRef = useRef(onProximityBanter);
  onProximityBanterRef.current = onProximityBanter;
  const npcPositionsOutRef = useRef(npcPositionsRef);
  npcPositionsOutRef.current = npcPositionsRef;
  const lastProximityBanterAtRef = useRef<number>(0);

  const spatialCooldownRef = useRef<Record<string, number>>({});
  const lastCrashDamageAtRef = useRef<number>(0);
  const cameraShakeRef = useRef<number>(0);
  const hitFlashUntilRef = useRef<number>(0);
  const arrestProgressRef = useRef<number>(0);
  const evadeTimerRef = useRef<number>(0);
  const alleyHideTimerRef = useRef<number>(0);
  const alleyHideLabelRef = useRef<string | null>(null);
  const expiredQuestIdRef = useRef<string | null>(null);
  const wasLockedUpRef = useRef<boolean>(false);
  const lastSirenAtRef = useRef<number>(0);
  const lastNitroSfxAtRef = useRef<number>(0);
  const sirenToneFlipRef = useRef<boolean>(true);
  const zoyaFollowingRef = useRef<boolean>(zoyaFollowing);
  zoyaFollowingRef.current = zoyaFollowing;
  const activeCompanionRef = useRef<NpcId | null>(
    activeCompanionId ?? (zoyaFollowing ? 'zoya' : null)
  );
  activeCompanionRef.current = activeCompanionId ?? (zoyaFollowing ? 'zoya' : null);
  const zoyaDanceUntilRef = useRef<number>(0);
  const zoyaDistractUntilRef = useRef<number>(0);
  const companionInCarRef = useRef<NpcId | null>(null);
  const prevWeatherRef = useRef<WorldState['weather']>(world.weather);
  const weatherReactUntilRef = useRef<number>(0);

  const [webglLost, setWebglLost] = useState(false);
  const [sfxMuted, setSfxMutedState] = useState<boolean>(() => isSfxMuted());

  useEffect(() => subscribeSfxMute(setSfxMutedState), []);

  const keysRef = useRef<Set<string>>(new Set());
  const dpadRef = useRef({ up: false, down: false, left: false, right: false });

  // Dynamic NPC live positions, autonomous sidewalk pathfinding, face-to-face meetings & car-hit physics
  const npcAgentsRef = useRef<
    Record<
      NpcId,
      {
        x: number;
        y: number;
        waypointIdx: number;
        waitTimer: number;
        walkCycle: number;
        barkText: string | null;
        barkUntil: number;
        lastBarkAt: number;
        knockVx: number;
        knockVy: number;
        airY: number;
        velY: number;
        stunTimer: number;
        tumbleDir: number;
        hitCooldownUntil: number;
        mode: 'roaming' | 'meeting' | 'emergency';
        pathQueue: NavPoint[];
        destinationLabel: string;
        activityLabel: string;
        routineTimer: number;
        visitNpcId: NpcId | null;
        meetingPartnerId: NpcId | null;
        meetingUntil: number;
        meetingCooldownUntil: number;
        emergencyKind: 'treat' | 'investigate' | null;
        emergencyCitizenId: string | null;
        emergencyX: number;
        emergencyY: number;
        emergencyTreatTimer: number;
      }
    >
  >({
    zoya: {
      x: NPC_PLACEMENTS.zoya.x,
      y: NPC_PLACEMENTS.zoya.y,
      waypointIdx: 0,
      waitTimer: 1.5,
      walkCycle: 0,
      barkText: null,
      barkUntil: 0,
      lastBarkAt: 0,
      knockVx: 0,
      knockVy: 0,
      airY: 0,
      velY: 0,
      stunTimer: 0,
      tumbleDir: 1,
      hitCooldownUntil: 0,
      mode: 'roaming',
      pathQueue: [],
      destinationLabel: 'Marina Lounge Promenade',
      activityLabel: 'Vibing at Marina Lounge',
      routineTimer: 5.5,
      visitNpcId: null,
      meetingPartnerId: null,
      meetingUntil: 0,
      meetingCooldownUntil: 0,
      emergencyKind: null,
      emergencyCitizenId: null,
      emergencyX: 0,
      emergencyY: 0,
      emergencyTreatTimer: 0,
    },
    marco: {
      x: NPC_PLACEMENTS.marco.x,
      y: NPC_PLACEMENTS.marco.y,
      waypointIdx: 0,
      waitTimer: 2.0,
      walkCycle: 0,
      barkText: null,
      barkUntil: 0,
      lastBarkAt: 0,
      knockVx: 0,
      knockVy: 0,
      airY: 0,
      velY: 0,
      stunTimer: 0,
      tumbleDir: 1,
      hitCooldownUntil: 0,
      mode: 'roaming',
      pathQueue: [],
      destinationLabel: 'Neon Docks Garage',
      activityLabel: 'Tending Neon Docks Garage',
      routineTimer: 6.5,
      visitNpcId: null,
      meetingPartnerId: null,
      meetingUntil: 0,
      meetingCooldownUntil: 0,
      emergencyKind: null,
      emergencyCitizenId: null,
      emergencyX: 0,
      emergencyY: 0,
      emergencyTreatTimer: 0,
    },
    elena: {
      x: NPC_PLACEMENTS.elena.x,
      y: NPC_PLACEMENTS.elena.y,
      waypointIdx: 0,
      waitTimer: 3.0,
      walkCycle: 0,
      barkText: null,
      barkUntil: 0,
      lastBarkAt: 0,
      knockVx: 0,
      knockVy: 0,
      airY: 0,
      velY: 0,
      stunTimer: 0,
      tumbleDir: 1,
      hitCooldownUntil: 0,
      mode: 'roaming',
      pathQueue: [],
      destinationLabel: 'Midnight Synth Café',
      activityLabel: 'Running Midnight Café',
      routineTimer: 4.5,
      visitNpcId: null,
      meetingPartnerId: null,
      meetingUntil: 0,
      meetingCooldownUntil: 0,
      emergencyKind: null,
      emergencyCitizenId: null,
      emergencyX: 0,
      emergencyY: 0,
      emergencyTreatTimer: 0,
    },
    marcus: {
      x: NPC_PLACEMENTS.marcus.x,
      y: NPC_PLACEMENTS.marcus.y,
      waypointIdx: 0,
      waitTimer: 1.5,
      walkCycle: 0,
      barkText: null,
      barkUntil: 0,
      lastBarkAt: 0,
      knockVx: 0,
      knockVy: 0,
      airY: 0,
      velY: 0,
      stunTimer: 0,
      tumbleDir: 1,
      hitCooldownUntil: 0,
      mode: 'roaming',
      pathQueue: [],
      destinationLabel: 'Rooftop Overlook',
      activityLabel: 'Scanning Downtown Beat',
      routineTimer: 3.5,
      visitNpcId: null,
      meetingPartnerId: null,
      meetingUntil: 0,
      meetingCooldownUntil: 0,
      emergencyKind: null,
      emergencyCitizenId: null,
      emergencyX: 0,
      emergencyY: 0,
      emergencyTreatTimer: 0,
    },
    meera: {
      x: NPC_PLACEMENTS.meera.x,
      y: NPC_PLACEMENTS.meera.y,
      waypointIdx: 0,
      waitTimer: 2.5,
      walkCycle: 0,
      barkText: null,
      barkUntil: 0,
      lastBarkAt: 0,
      knockVx: 0,
      knockVy: 0,
      airY: 0,
      velY: 0,
      stunTimer: 0,
      tumbleDir: 1,
      hitCooldownUntil: 0,
      mode: 'roaming',
      pathQueue: [],
      destinationLabel: 'Neon Mercy Clinic',
      activityLabel: 'On ER Duty at Clinic',
      routineTimer: 5.2,
      visitNpcId: null,
      meetingPartnerId: null,
      meetingUntil: 0,
      meetingCooldownUntil: 0,
      emergencyKind: null,
      emergencyCitizenId: null,
      emergencyX: 0,
      emergencyY: 0,
      emergencyTreatTimer: 0,
    },
    aarav: {
      x: NPC_PLACEMENTS.aarav.x,
      y: NPC_PLACEMENTS.aarav.y,
      waypointIdx: 0,
      waitTimer: 1.2,
      walkCycle: 0,
      barkText: null,
      barkUntil: 0,
      lastBarkAt: 0,
      knockVx: 0,
      knockVy: 0,
      airY: 0,
      velY: 0,
      stunTimer: 0,
      tumbleDir: 1,
      hitCooldownUntil: 0,
      mode: 'roaming',
      pathQueue: [],
      destinationLabel: 'Palm Arcade Corner',
      activityLabel: 'Flying Mini-Drone',
      routineTimer: 2.8,
      visitNpcId: null,
      meetingPartnerId: null,
      meetingUntil: 0,
      meetingCooldownUntil: 0,
      emergencyKind: null,
      emergencyCitizenId: null,
      emergencyX: 0,
      emergencyY: 0,
      emergencyTreatTimer: 0,
    },
  });

  // Immediate 3D NPC awareness whenever Hack City weather shifts (automatic or manual)
  useEffect(() => {
    const prevWeather = prevWeatherRef.current;
    if (prevWeather === world.weather) return;
    prevWeatherRef.current = world.weather;
    const now = Date.now();
    weatherReactUntilRef.current = now + 5500;

    for (const id of NPC_ORDER) {
      const ag = npcAgentsRef.current[id];
      if (!ag) continue;
      ag.barkText = getWeatherChangeReaction(id, prevWeather, world.weather);
      ag.barkUntil = now + 7500;
      ag.lastBarkAt = now;
      if (ag.mode === 'roaming') {
        ag.activityLabel =
          world.weather === 'Heavy Neon Rain'
            ? 'Reacting to sudden neon rain'
            : world.weather === 'Heatwave'
              ? 'Cooling off from sudden heatwave'
              : 'Noticing the clear night sky';
        // When a downpour hits, prompt roaming NPCs to seek shelter sooner
        if (world.weather === 'Heavy Neon Rain' && ag.routineTimer > 3.5) {
          ag.routineTimer = 1.5 + Math.random() * 2.0;
        }
      }
    }
  }, [world.weather]);

  // Playable character & camera mutable 3D state
  const playerRef = useRef({
    x: NPC_PLACEMENTS[activeNpcId].spawnPlayerX,
    y: NPC_PLACEMENTS[activeNpcId].spawnPlayerY,
    angle: Math.PI, // 2D heading in radians (0 = +X, PI/2 = +Z)
    walkCycle: 0,
    inVehicleId: null as string | null,
    knockVx: 0,
    knockVy: 0,
    airY: 0,
    velY: 0,
    stunTimer: 0,
    tumbleDir: 1,
    invulnUntil: 0,
  });

  const cameraCtrlRef = useRef({
    mode: 'chase' as 'chase' | 'aerial',
    yawOffset: 0,
    distance: 14.5,
    dragging: false,
    lastMouseX: 0,
  });

  const waypointRef = useRef<{ x: number; y: number } | null>(null);
  const vehiclesRef = useRef<ParkedVehicle[]>(
    INITIAL_VEHICLES.map((v) => ({ ...v }))
  );

  const [hud, setHud] = useState<HudState>({
    nearbyNpcId: activeNpcId,
    nearbyMeetingPartnerId: null,
    nearbyVehicleName: null,
    inVehicleName: null,
    nearPier9Sting: false,
    nearActiveQuest: false,
    nearVikramGarage: false,
    espressoSecondsLeft: 0,
    staminaSurgeSecondsLeft: 0,
    districtName: getDistrictLabel(
      NPC_PLACEMENTS[activeNpcId].spawnPlayerX,
      NPC_PLACEMENTS[activeNpcId].spawnPlayerY
    ),
    speedMph: 0,
    cameraMode: 'chase',
    hitFlashActive: false,
    arrestPercent: 0,
    evadeSecondsLeft: 0,
    alleyHideSecondsLeft: 0,
    alleyHideLabel: null,
    questSecondsLeft: 0,
    activeQuestDistanceM: 0,
    lockupSecondsLeft: 0,
    activePoliceCount: 0,
    labels: {
      zoya: { id: 'zoya', x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
      marco: { id: 'marco', x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
      elena: { id: 'elena', x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
      marcus: { id: 'marcus', x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
      meera: { id: 'meera', x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
      aarav: { id: 'aarav', x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
    },
    citizenBarks: [],
  });

  // Fast-travel to an NPC's LIVE roaming position when selecting an NPC card in sidebar (disabled while locked in lockup)
  useEffect(() => {
    if (!teleportTarget) return;
    if (playerStateRef.current.lockupUntil > Date.now()) return;
    const spot = NPC_PLACEMENTS[teleportTarget.npcId];
    const agent = npcAgentsRef.current[teleportTarget.npcId];
    const isCheckpoint =
      worldRef.current.cityEvent === 'Police Checkpoint Lockdown';

    // Pick a clear offset right next to the NPC's live location
    const offsets = [
      { dx: 0, dy: 68 },
      { dx: 68, dy: 0 },
      { dx: -68, dy: 0 },
      { dx: 0, dy: -68 },
      { dx: 52, dy: 52 },
    ];
    let landX = spot.spawnPlayerX;
    let landY = spot.spawnPlayerY;
    for (const off of offsets) {
      const cx = agent.x + off.dx;
      const cy = agent.y + off.dy;
      if (!isPositionBlocked(cx, cy, 14, isCheckpoint, false)) {
        landX = cx;
        landY = cy;
        break;
      }
    }

    playerRef.current.inVehicleId = null;
    onVehicleChangeRef.current?.(null);
    playerRef.current.x = landX;
    playerRef.current.y = landY;
    playerRef.current.angle = Math.atan2(agent.y - landY, agent.x - landX);
    waypointRef.current = null;
  }, [teleportTarget]);

  // On-demand "Watch Live Meeting": bring two NPCs face-to-face on Vice Strip & position player nearby to watch
  useEffect(() => {
    if (!summonMeeting) return;
    if (playerStateRef.current.lockupUntil > Date.now()) return;
    const a = npcAgentsRef.current[summonMeeting.npcAId];
    const b = npcAgentsRef.current[summonMeeting.npcBId];
    if (!a || !b) return;

    const spotX = 1210;
    const spotY = 746;
    a.x = spotX - 36;
    a.y = spotY;
    b.x = spotX + 36;
    b.y = spotY;
    a.mode = 'roaming';
    b.mode = 'roaming';
    a.pathQueue = [{ x: spotX - 18, y: spotY }];
    b.pathQueue = [{ x: spotX + 18, y: spotY }];
    a.meetingPartnerId = null;
    b.meetingPartnerId = null;
    a.meetingCooldownUntil = 0;
    b.meetingCooldownUntil = 0;
    a.stunTimer = 0;
    b.stunTimer = 0;
    a.activityLabel = `Meeting ${NPC_PROFILES[summonMeeting.npcBId].shortName.split(' ')[0]}`;
    b.activityLabel = `Meeting ${NPC_PROFILES[summonMeeting.npcAId].shortName.split(' ')[0]}`;

    playerRef.current.inVehicleId = null;
    onVehicleChangeRef.current?.(null);
    playerRef.current.x = spotX;
    playerRef.current.y = spotY + 95;
    playerRef.current.angle = -Math.PI / 2;
    waypointRef.current = null;
  }, [summonMeeting]);

  // Execute Zoya's real-world 3D companion commands ("do what player want")
  useEffect(() => {
    if (!zoyaCommandSignal) return;
    const zoya = npcAgentsRef.current.zoya;
    const now = Date.now();
    zoya.mode = 'roaming';
    zoya.meetingPartnerId = null;
    zoya.meetingUntil = 0;
    zoya.pathQueue = [];
    zoya.visitNpcId = null;
    zoya.stunTimer = 0;

    if (zoyaCommandSignal.action === 'zoya_follow') {
      zoya.activityLabel = 'Following You · Ride-or-Die';
      zoya.barkText = 'Say less jaanu! Right behind you—let’s own Hack City!';
      zoya.barkUntil = now + 5200;
      zoya.lastBarkAt = now;
    } else if (zoyaCommandSignal.action === 'zoya_stay') {
      zoya.activityLabel = 'Chilling & Waiting Here';
      zoya.barkText = 'Aight chill scenes—I’ll vibe right here, don’t get busted!';
      zoya.barkUntil = now + 5000;
      zoya.lastBarkAt = now;
    } else if (zoyaCommandSignal.action === 'zoya_dance') {
      zoyaDanceUntilRef.current = now + 7500;
      zoya.activityLabel = 'Neon Street Dance!';
      zoya.barkText = 'DJ drop the beat!! Full main character energy!!';
      zoya.barkUntil = now + 5500;
      zoya.lastBarkAt = now;
    } else if (zoyaCommandSignal.action === 'zoya_chai_heal') {
      zoya.activityLabel = 'Serving Hot Cutting Chai';
      zoya.barkText = 'Hot cutting chai + snacks delivery, babe! Drink up, no cap!';
      zoya.barkUntil = now + 5500;
      zoya.lastBarkAt = now;
    } else if (zoyaCommandSignal.action === 'zoya_distract_cops') {
      zoyaDistractUntilRef.current = now + 5500;
      arrestProgressRef.current = 0;
      zoya.activityLabel = 'Distracting VCPD!';
      zoya.barkText = 'OYE OFFICER!! Someone stole my scooter down Palm Ave—chase THEM!';
      zoya.barkUntil = now + 6000;
      zoya.lastBarkAt = now;
    }
  }, [zoyaCommandSignal]);

  const toggleVehicleAction = () => {
    if (playerStateRef.current.lockupUntil > Date.now()) return;
    const p = playerRef.current;
    const isCheckpoint =
      worldRef.current.cityEvent === 'Police Checkpoint Lockdown';

    if (p.inVehicleId) {
      const car = vehiclesRef.current.find((v) => v.id === p.inVehicleId);
      if (car) {
        car.speed = 0;
        const exitAngles = [
          car.angle - Math.PI / 2,
          car.angle + Math.PI / 2,
          car.angle + Math.PI,
          car.angle,
        ];
        for (const a of exitAngles) {
          const ex = car.x + Math.cos(a) * 44;
          const ey = car.y + Math.sin(a) * 44;
          const hitsOtherParked = vehiclesRef.current.some((other) => {
            if (other.id === car.id) return false;
            const dx = ex - other.x;
            const dy = ey - other.y;
            const c = Math.cos(other.angle);
            const s = Math.sin(other.angle);
            const lf = dx * c + dy * s;
            const ls = -dx * s + dy * c;
            const cf = Math.max(-24, Math.min(24, lf));
            const cs = Math.max(-11.5, Math.min(11.5, ls));
            return (lf - cf) * (lf - cf) + (ls - cs) * (ls - cs) < 100;
          });
          if (!isPositionBlocked(ex, ey, 14, isCheckpoint, true) && !hitsOtherParked) {
            p.x = ex;
            p.y = ey;
            break;
          }
        }
      }
      p.inVehicleId = null;
      onVehicleChangeRef.current?.(null);
      waypointRef.current = null;
      return;
    }

    let best: ParkedVehicle | null = null;
    let bestDist = 72;
    for (const v of vehiclesRef.current) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (best) {
      p.inVehicleId = best.id;
      p.x = best.x;
      p.y = best.y;
      p.angle = best.angle;
      onVehicleChangeRef.current?.(best.name);
      waypointRef.current = null;
    }
  };

  const triggerTalkAction = () => {
    const p = playerRef.current;
    // Check Harbor Pier 9 Sting intercept first
    if (
      worldEffectsRef.current.pier9StingActive &&
      !worldEffectsRef.current.pier9Arrested
    ) {
      const pierDist = Math.hypot(
        PIER9_INTERCEPT_POS.x - p.x,
        PIER9_INTERCEPT_POS.y - p.y
      );
      if (pierDist < 145) {
        onCompletePier9Ref.current?.();
        return;
      }
    }

    // Check active dynamic side-quest beacon arrival
    const q = activeQuestRef.current;
    if (q && q.status === 'active') {
      const qDist = Math.hypot(q.targetX - p.x, q.targetY - p.y);
      if (qDist < 125) {
        onCompleteQuestRef.current?.(q.id);
        return;
      }
    }

    let nearest: NpcId | null = null;
    let bestDist = 125;
    for (const id of NPC_ORDER) {
      const agent = npcAgentsRef.current[id];
      const d = Math.hypot(agent.x - p.x, agent.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = id;
      }
    }
    if (nearest) {
      const targetAgent = npcAgentsRef.current[nearest];
      const nowInteract = Date.now();
      if (targetAgent.meetingPartnerId && targetAgent.meetingUntil > nowInteract) {
        const partnerId = targetAgent.meetingPartnerId;
        const partner = npcAgentsRef.current[partnerId];
        targetAgent.meetingPartnerId = null;
        targetAgent.meetingUntil = 0;
        targetAgent.mode = 'roaming';
        if (partner) {
          partner.meetingPartnerId = null;
          partner.meetingUntil = 0;
          partner.mode = 'roaming';
          partner.barkText = 'Whoa—speak of the devil! We were just talking about you.';
          partner.barkUntil = nowInteract + 5200;
          partner.lastBarkAt = nowInteract;
        }
        onNpcInterruptMeetingRef.current?.({
          talkedNpcId: nearest,
          partnerNpcId: partnerId,
        });
      }
      onTalkRef.current(nearest);
    }
  };

  const toggleCameraMode = () => {
    cameraCtrlRef.current.mode =
      cameraCtrlRef.current.mode === 'chase' ? 'aerial' : 'chase';
    setHud((prev) => ({
      ...prev,
      cameraMode: cameraCtrlRef.current.mode,
    }));
  };

  // Keyboard listener (ignores inputs/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (
        [
          'w',
          'a',
          's',
          'd',
          'q',
          'r',
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
          'shift',
        ].includes(key)
      ) {
        keysRef.current.add(key);
        if (key !== 'q' && key !== 'r') waypointRef.current = null;
      } else if (key === 'e') {
        e.preventDefault();
        triggerTalkAction();
      } else if (key === 'f') {
        e.preventDefault();
        toggleVehicleAction();
      } else if (key === 'c') {
        e.preventDefault();
        toggleCameraMode();
      } else if (key === 'h') {
        e.preventDefault();
        onUseMedkitRef.current?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main Three.js WebGL 3D Scene Initialization & Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const initialTheme = computeDayNightTheme(
      worldRef.current.clockMinutes,
      worldRef.current.weather
    );
    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = new THREE.FogExp2(initialTheme.fogHex, 0.0052);

    // Mandatory studio environment map for metallic cars & neon glass
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(56, 1, 0.3, 720);
    const initX = playerRef.current.x / SCALE;
    const initZ = playerRef.current.y / SCALE;
    camera.position.set(initX + 12, 9.5, initZ + 12);
    camera.lookAt(initX, 1.5, initZ);

    // Balanced 3-Point Warm/Cool Vice City Night Lighting
    const hemiLight = new THREE.HemisphereLight(0x6366f1, 0x1e1b4b, 0.95);
    scene.add(hemiLight);

    const moonKey = new THREE.DirectionalLight(0xe0e7ff, 1.35);
    moonKey.position.set(initX + 90, 95, initZ - 45);
    moonKey.target.position.set(initX, 0, initZ);
    moonKey.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      moonKey.shadow.mapSize.set(1024, 1024);
      moonKey.shadow.camera.near = 20;
      moonKey.shadow.camera.far = 280;
      moonKey.shadow.camera.left = -95;
      moonKey.shadow.camera.right = 95;
      moonKey.shadow.camera.top = 95;
      moonKey.shadow.camera.bottom = -95;
      moonKey.shadow.bias = -0.0005;
      moonKey.shadow.normalBias = 0.04;
    }
    scene.add(moonKey);
    scene.add(moonKey.target);

    const neonRimLight = new THREE.DirectionalLight(0xf43f8e, 0.55);
    neonRimLight.position.set(-80, 45, 160);
    scene.add(neonRimLight);

    // Dynamic landmark point lights (limited count for fast shaders)
    const bankStrobeLight = new THREE.PointLight(0xef4444, 0, 45, 1.5);
    bankStrobeLight.position.set(26, 7.5, 22);
    scene.add(bankStrobeLight);

    const cafeGlow = new THREE.PointLight(0xf59e0b, 14, 34, 1.6);
    cafeGlow.position.set(152.5, 5.5, 73.5);
    scene.add(cafeGlow);

    const garageGlow = new THREE.PointLight(0x22d3ee, 14, 34, 1.6);
    garageGlow.position.set(45.5, 5.5, 108.5);
    scene.add(garageGlow);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();

    // ==================== GROUND, ROADS & EXPANSIVE OCEAN ====================
    // Infinite-feeling coastal ocean extending far into horizon fog (no floating box!)
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x061326,
      roughness: 0.16,
      metalness: 0.65,
    });
    const oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2800, 2800),
      oceanMat
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(WORLD_WIDTH / (2 * SCALE), -0.45, WORLD_HEIGHT / (2 * SCALE));
    scene.add(oceanMesh);

    // City landmass sidewalk slab
    const sidewalkMesh = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_WIDTH / SCALE, 0.6, WATER_RECT.y / SCALE),
      new THREE.MeshStandardMaterial({
        color: 0x171428,
        roughness: 0.85,
        metalness: 0.08,
      })
    );
    sidewalkMesh.position.set(
      WORLD_WIDTH / (2 * SCALE),
      -0.3,
      WATER_RECT.y / (2 * SCALE)
    );
    sidewalkMesh.receiveShadow = true;
    scene.add(sidewalkMesh);

    // Harbor Pier 9 & East Bay Boardwalk Wooden Decks extending into the ocean
    const pierDeckMat = new THREE.MeshStandardMaterial({
      color: 0x2a233d,
      roughness: 0.88,
      metalness: 0.05,
    });
    for (const pr of [PIER_RECT, EAST_PIER_RECT]) {
      const pierMesh = new THREE.Mesh(
        new THREE.BoxGeometry(pr.w / SCALE, 0.5, pr.h / SCALE),
        pierDeckMat
      );
      pierMesh.position.set(
        (pr.x + pr.w / 2) / SCALE,
        -0.24,
        (pr.y + pr.h / 2) / SCALE
      );
      pierMesh.receiveShadow = true;
      scene.add(pierMesh);
    }

    // Asphalt Road Strips (elevated +0.025 above sidewalk to prevent Z-fighting)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x0c0f1d,
      roughness: 0.25,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (const r of ROAD_RECTS) {
      const roadMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(r.w / SCALE, r.h / SCALE),
        roadMat
      );
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.position.set(
        (r.x + r.w / 2) / SCALE,
        0.025,
        (r.y + r.h / 2) / SCALE
      );
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
    }

    // Glowing Amber Road Center Dash Lines across all 9 boulevards & avenues
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const hDashGeo = new THREE.PlaneGeometry(2.2, 0.22);
    hDashGeo.rotateX(-Math.PI / 2);
    const vDashGeo = new THREE.PlaneGeometry(0.22, 2.2);
    vDashGeo.rotateX(-Math.PI / 2);
    for (const r of ROAD_RECTS) {
      if (r.w > r.h) {
        const roadZ = (r.y + r.h / 2) / SCALE;
        for (let x = 4; x < WORLD_WIDTH / SCALE - 4; x += 6) {
          const dash = new THREE.Mesh(hDashGeo, dashMat);
          dash.position.set(x, 0.04, roadZ);
          scene.add(dash);
        }
      } else {
        const roadX = (r.x + r.w / 2) / SCALE;
        for (let z = 4; z < WATER_RECT.y / SCALE - 4; z += 6) {
          const dash = new THREE.Mesh(vDashGeo, dashMat);
          dash.position.set(roadX, 0.04, z);
          scene.add(dash);
        }
      }
    }

    // ==================== 3D BUILDINGS, PALMS & LAMPS ====================
    const winTexCyan = createWindowTexture('#22D3EE', maxAniso);
    const winTexPink = createWindowTexture('#F43F8E', maxAniso);
    const winTexAmber = createWindowTexture('#F59E0B', maxAniso);

    for (const b of BUILDINGS) {
      const tex =
        b.neonColor === '#F59E0B'
          ? winTexAmber
          : b.neonColor === '#22D3EE' || b.neonColor === '#38BDF8'
            ? winTexCyan
            : winTexPink;
      const bGroup = createBuilding3D(b, SCALE, tex, maxAniso);
      scene.add(bGroup);
    }

    // Distant Perimeter Skyline Silhouette Towers framing the Big City horizon
    const silhouetteMat = new THREE.MeshStandardMaterial({
      color: 0x0e0b1f,
      roughness: 0.9,
      metalness: 0.1,
    });
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 1.2 - Math.PI * 1.1;
      const dist = 250 + (i % 4) * 28;
      const h = 30 + (i % 6) * 16;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(18 + (i % 4) * 5, h, 18 + (i % 3) * 5),
        silhouetteMat
      );
      tower.position.set(
        WORLD_WIDTH / (2 * SCALE) + Math.cos(angle) * dist,
        h / 2 - 1,
        WORLD_HEIGHT / (2 * SCALE) + Math.sin(angle) * dist - 30
      );
      scene.add(tower);
    }

    // 3D Swaying Palm Trees
    const palmGroups: Array<{ group: THREE.Group; phase: number }> = [];
    for (const pt of PALM_TREES) {
      const palm = createPalmTree3D();
      palm.position.set(pt.x / SCALE, 0, pt.y / SCALE);
      palm.rotation.y = pt.phase * 2.1;
      const s = 0.88 + (pt.radius - 21) * 0.08;
      palm.scale.setScalar(s);
      scene.add(palm);
      palmGroups.push({ group: palm, phase: pt.phase });
    }

    // 3D Street Lamps
    for (const sl of STREET_LIGHTS) {
      const lamp = createStreetLamp3D(sl.color);
      lamp.position.set(sl.x / SCALE, 0, sl.y / SCALE);
      scene.add(lamp);
    }

    // 3D Police Checkpoint Barricades (toggled dynamically by cityEvent)
    const checkpointGroup = new THREE.Group();
    const barBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
    });
    const barHazardMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
    });
    for (const bar of CHECKPOINT_BARRICADES) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(bar.w / SCALE, 1.15, bar.h / SCALE),
        barBaseMat
      );
      body.position.y = 0.58;
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(bar.w / SCALE, 0.25, bar.h / SCALE + 0.08),
        barHazardMat
      );
      topBar.position.y = 1.05;
      g.add(body, topBar);
      g.position.set(
        (bar.x + bar.w / 2) / SCALE,
        0,
        (bar.y + bar.h / 2) / SCALE
      );
      checkpointGroup.add(g);
    }
    scene.add(checkpointGroup);

    // ==================== 3D PLAYABLE CHARACTER & 3 NPCs ====================
    const playerRig = createCharacterModel('player', shadowTex);
    playerRig.group.position.set(initX, 0, initZ);
    scene.add(playerRig.group);

    const npcRigs: Record<NpcId, CharacterRig> = {
      zoya: createCharacterModel('zoya', shadowTex),
      marco: createCharacterModel('marco', shadowTex),
      elena: createCharacterModel('elena', shadowTex),
      marcus: createCharacterModel('marcus', shadowTex),
      meera: createCharacterModel('meera', shadowTex),
      aarav: createCharacterModel('aarav', shadowTex),
    };
    for (const id of NPC_ORDER) {
      const spot = NPC_PLACEMENTS[id];
      npcRigs[id].group.position.set(spot.x / SCALE, 0, spot.y / SCALE);
      npcRigs[id].group.rotation.y = Math.atan2(
        Math.cos(spot.facing),
        Math.sin(spot.facing)
      );
      scene.add(npcRigs[id].group);
    }

    // Click-to-Walk 3D Waypoint Ring
    const waypointMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    waypointMesh.rotation.x = -Math.PI / 2;
    waypointMesh.position.y = 0.06;
    waypointMesh.visible = false;
    scene.add(waypointMesh);

    // ==================== DRIVABLE 3D CARS & TRAFFIC ====================
    const drivableRigs = new Map<string, VehicleRig>();
    for (const v of vehiclesRef.current) {
      const rig = createVehicleModel({
        bodyHex: v.bodyColor,
        accentHex: v.stripeColor,
        isSports: true,
        shadowTex,
      });
      rig.group.position.set(v.x / SCALE, 0, v.y / SCALE);
      rig.group.rotation.y = Math.atan2(Math.cos(v.angle), Math.sin(v.angle));
      scene.add(rig.group);
      drivableRigs.set(v.id, rig);
    }

    const trafficDefs = [
      // 4 East-West Boulevards
      { x: 240, y: 285, vx: 120, vy: 0, angle: 0, color: '#38BDF8', isPolice: false },
      { x: 2650, y: 365, vx: -130, vy: 0, angle: Math.PI, color: '#F472B6', isPolice: false },
      { x: 450, y: 830, vx: 138, vy: 0, angle: 0, color: '#F59E0B', isPolice: false },
      { x: 2920, y: 915, vx: -118, vy: 0, angle: Math.PI, color: '#818CF8', isPolice: false },
      { x: 820, y: 1345, vx: 132, vy: 0, angle: 0, color: '#22D3EE', isPolice: false },
      { x: 3180, y: 1425, vx: -126, vy: 0, angle: Math.PI, color: '#FB7185', isPolice: false },
      { x: 1100, y: 1875, vx: 125, vy: 0, angle: 0, color: '#10B981', isPolice: false },
      { x: 2800, y: 1945, vx: -120, vy: 0, angle: Math.PI, color: '#A855F7', isPolice: false },
      // 5 North-South Avenues (including patrolling VCPD cruisers!)
      { x: 1165, y: 140, vx: 0, vy: 128, angle: Math.PI / 2, color: '#0F172A', isPolice: true },
      { x: 625, y: 1650, vx: 0, vy: -122, angle: -Math.PI / 2, color: '#0F172A', isPolice: true },
      { x: 2470, y: 420, vx: 0, vy: 135, angle: Math.PI / 2, color: '#0F172A', isPolice: true },
      { x: 3155, y: 1480, vx: 0, vy: -130, angle: -Math.PI / 2, color: '#F59E0B', isPolice: false },
    ];
    const trafficList: AmbientTraffic[] = trafficDefs.map((d) => {
      const rig = createVehicleModel({
        bodyHex: d.color,
        accentHex: d.isPolice ? '#38BDF8' : '#E2E8F0',
        isPolice: d.isPolice,
        shadowTex,
      });
      rig.group.position.set(d.x / SCALE, 0, d.y / SCALE);
      rig.group.rotation.y = Math.atan2(Math.cos(d.angle), Math.sin(d.angle));
      scene.add(rig.group);
      return { ...d, brakeTimer: 0, rig };
    });

    // 14 Ambient Sidewalk & Crosswalk Citizens walking across the Big City
    const citizenList: AmbientCitizen[] = CITIZEN_DEFS.map((def, idx) => {
      const rig = createCharacterModel('citizen', shadowTex, def.palette);
      const startPt = def.route[0];
      rig.group.position.set(startPt.x / SCALE, 0, startPt.y / SCALE);
      scene.add(rig.group);
      return {
        id: def.id,
        name: def.name,
        x: startPt.x,
        y: startPt.y,
        route: def.route,
        waypointIdx: 1 % def.route.length,
        speed: def.speed,
        walkCycle: idx * 1.1,
        knockVx: 0,
        knockVy: 0,
        airY: 0,
        velY: 0,
        stunTimer: 0,
        panicTimer: 0,
        tumbleDir: 1,
        hitCooldownUntil: 0,
        barkText: null,
        barkUntil: 0,
        rig,
      };
    });

    // 3D VCPD Precinct Lockup Holding Cell (East Waterfront Precinct Lot)
    const policeLockup = createPoliceLockupCell3D(maxAniso);
    policeLockup.group.position.set(LOCKUP_POS.x / SCALE, 0, LOCKUP_POS.y / SCALE);
    scene.add(policeLockup.group);

    // 4 Dedicated 3D VCPD Police Pursuit Cruisers (scale dynamically across 1-5 Wanted Stars!)
    const pursuitList: PolicePursuitUnit[] = [0, 1, 2, 3].map((idx) => {
      const rig = createVehicleModel({
        bodyHex: '#090F1E',
        accentHex: '#38BDF8',
        isPolice: true,
        shadowTex,
      });
      rig.group.visible = false;
      scene.add(rig.group);
      return {
        id: `vcpd-pursuit-${idx}`,
        active: false,
        x: idx % 2 === 0 ? 585 : 1210,
        y: idx < 2 ? 325 : 870,
        angle: 0,
        speed: 0,
        stuckTimer: 0,
        rig,
      };
    });

    // 5 Subtle 3D Alley Hideout Stealth Rings (only visible when player has Police Heat)
    const alleyRingMeshes: THREE.Mesh[] = ALLEY_HIDEOUTS.map((alley) => {
      const geo = new THREE.RingGeometry(2.6, 3.2, 28);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(alley.x / SCALE, 0.09, alley.y / SCALE);
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });

    const POLICE_SPAWN_NODES = [
      { x: 585, y: 325 },
      { x: 1210, y: 325 },
      { x: 1840, y: 325 },
      { x: 2505, y: 325 },
      { x: 3120, y: 325 },
      { x: 585, y: 870 },
      { x: 1210, y: 870 },
      { x: 1840, y: 870 },
      { x: 2505, y: 870 },
      { x: 3120, y: 870 },
      { x: 585, y: 1385 },
      { x: 1210, y: 1385 },
      { x: 1840, y: 1385 },
      { x: 2505, y: 1385 },
      { x: 3120, y: 1385 },
      { x: 585, y: 1910 },
      { x: 1210, y: 1910 },
      { x: 1840, y: 1910 },
      { x: 2505, y: 1910 },
      { x: 3120, y: 1910 },
    ];

    const spawnPursuitUnitNearPlayer = (unit: PolicePursuitUnit, unitIdx: number) => {
      const px = playerRef.current.x;
      const py = playerRef.current.y;
      let bestNode = POLICE_SPAWN_NODES[unitIdx % POLICE_SPAWN_NODES.length];
      let bestScore = Infinity;
      for (let i = 0; i < POLICE_SPAWN_NODES.length; i++) {
        const node = POLICE_SPAWN_NODES[i];
        const d = Math.hypot(node.x - px, node.y - py);
        if (d < 220) continue;
        const score = Math.abs(d - (360 + unitIdx * 115));
        if (score < bestScore) {
          bestScore = score;
          bestNode = node;
        }
      }
      unit.active = true;
      unit.x = bestNode.x + (unitIdx % 2 === 1 ? 26 : -26);
      unit.y = bestNode.y + (unitIdx >= 2 ? 22 : 0);
      unit.angle = Math.atan2(py - unit.y, px - unit.x);
      unit.speed = 115;
      unit.stuckTimer = 0;
      unit.rig.group.visible = true;
      unit.rig.group.position.set(unit.x / SCALE, 0, unit.y / SCALE);
    };

    // Pooled 3D Collision Impact Bursts (zero GC in render loop)
    const impactBursts: Array<{
      rig: ImpactBurstRig;
      age: number;
      active: boolean;
    }> = [0, 1, 2].map(() => {
      const rig = createImpactBurst3D();
      scene.add(rig.group);
      return { rig, age: 0, active: false };
    });
    let nextBurstIdx = 0;

    const triggerImpactBurst = (wx: number, wy: number, severe: boolean) => {
      const slot = impactBursts[nextBurstIdx % impactBursts.length];
      nextBurstIdx += 1;
      slot.active = true;
      slot.age = 0;
      slot.rig.group.visible = true;
      slot.rig.group.position.set(wx / SCALE, 0.05, wy / SCALE);
      slot.rig.ringMat.color.setHex(severe ? 0xf43f5e : 0xf59e0b);
      slot.rig.ringMat.opacity = 0.92;
      slot.rig.sparkMat.opacity = 0.96;
      slot.rig.ring.scale.setScalar(0.55);
    };

    // 3D Police Helicopter for Downtown Bank Heist
    const chopper = createPoliceChopper3D();
    chopper.group.position.set(58, 28, 48);
    scene.add(chopper.group);

    // 3D Harbor Pier 9 Getaway Speedboat & Sting Beacon
    const getawayBoat = createGetawayBoat3D();
    getawayBoat.group.position.set(
      PIER9_INTERCEPT_POS.x / SCALE,
      -0.35,
      (PIER9_INTERCEPT_POS.y + 42) / SCALE
    );
    getawayBoat.group.rotation.y = Math.PI * 0.15;
    getawayBoat.group.visible = false;
    scene.add(getawayBoat.group);

    // 3D Dynamic Side-Quest Beacon
    const questBeacon = createQuestBeacon3D();
    questBeacon.group.visible = false;
    scene.add(questBeacon.group);

    // 3D Directional Waypoint Indicator orbiting cleanly around the player
    const waypointArrow = createWaypointArrow3D();
    waypointArrow.group.visible = false;
    scene.add(waypointArrow.group);

    // 3D Glowing Gossip & Fact-Check Beam between meeting NPCs
    const gossipBeamMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gossipBeamGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 8, 1, true);
    gossipBeamGeo.rotateX(Math.PI / 2);
    const gossipBeamMesh = new THREE.Mesh(gossipBeamGeo, gossipBeamMat);
    gossipBeamMesh.visible = false;
    scene.add(gossipBeamMesh);

    const gossipOrbMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gossipOrbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      gossipOrbMat
    );
    gossipOrbMesh.visible = false;
    scene.add(gossipOrbMesh);

    // 3D Falling Neon Rain Streaks around camera
    const RAIN_COUNT = 420;
    const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 70;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 70;
      rainPositions[i * 6] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.25;
      rainPositions[i * 6 + 4] = ry - 1.45;
      rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.42,
      })
    );
    scene.add(rainLines);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ==================== POINTER INTERACTION (RAYCAST + ORBIT) ====================
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (e.button === 2 || e.altKey) {
        cameraCtrlRef.current.dragging = true;
        cameraCtrlRef.current.lastMouseX = e.clientX;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!cameraCtrlRef.current.dragging) return;
      const dx = e.clientX - cameraCtrlRef.current.lastMouseX;
      cameraCtrlRef.current.lastMouseX = e.clientX;
      cameraCtrlRef.current.yawOffset -= dx * 0.007;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (cameraCtrlRef.current.dragging) {
        cameraCtrlRef.current.dragging = false;
        return;
      }
      if (e.button !== 0) return;
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (moved > 8) return;

      const rect = canvas.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);

      if (raycaster.ray.intersectPlane(_groundPlane, _rayHit)) {
        const wx = _rayHit.x * SCALE;
        const wy = _rayHit.z * SCALE;

        // Check if clicked near an NPC in 3D space
        for (const id of NPC_ORDER) {
          const agent = npcAgentsRef.current[id];
          if (Math.hypot(wx - agent.x, wy - agent.y) < 46) {
            if (
              Math.hypot(
                playerRef.current.x - agent.x,
                playerRef.current.y - agent.y
              ) < 130
            ) {
              onTalkRef.current(id);
              return;
            }
            waypointRef.current = { x: agent.x + 28, y: agent.y + 28 };
            return;
          }
        }

        if (!playerRef.current.inVehicleId) {
          waypointRef.current = { x: wx, y: wy };
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraCtrlRef.current.distance = THREE.MathUtils.clamp(
        cameraCtrlRef.current.distance + e.deltaY * 0.012,
        8.5,
        28
      );
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);

    // ResizeObserver for crisp viewport sizing
    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // ==================== MAIN ANIMATION LOOP ====================
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let hudTimer = 0;
    let lastNearbyNpcId: NpcId | null = null;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    // ==================== SOLID VEHICLE OBB COLLISION HELPERS ====================
    const CAR_HALF_LEN = 24;
    const CAR_HALF_WID = 11.5;

    const circleHitsCarOBB = (
      px: number,
      py: number,
      radius: number,
      cx: number,
      cy: number,
      cAngle: number,
      halfLen = CAR_HALF_LEN,
      halfWid = CAR_HALF_WID
    ): boolean => {
      const dx = px - cx;
      const dy = py - cy;
      if (dx * dx + dy * dy > (halfLen + radius + 4) * (halfLen + radius + 4)) {
        return false;
      }
      const c = Math.cos(cAngle);
      const s = Math.sin(cAngle);
      const localFwd = dx * c + dy * s;
      const localSide = -dx * s + dy * c;
      const clampedFwd = Math.max(-halfLen, Math.min(halfLen, localFwd));
      const clampedSide = Math.max(-halfWid, Math.min(halfWid, localSide));
      const df = localFwd - clampedFwd;
      const ds = localSide - clampedSide;
      return df * df + ds * ds < radius * radius;
    };

    const carsOverlapOBB = (
      ax: number,
      ay: number,
      aAngle: number,
      bx: number,
      by: number,
      bAngle: number,
      pad = 1
    ): boolean => {
      const dx = bx - ax;
      const dy = by - ay;
      const maxReach = (CAR_HALF_LEN + pad) * 2 + 4;
      if (dx * dx + dy * dy > maxReach * maxReach) return false;

      const aHL = CAR_HALF_LEN + pad;
      const aHW = CAR_HALF_WID + pad;
      const bHL = CAR_HALF_LEN + pad;
      const bHW = CAR_HALF_WID + pad;

      const ac = Math.cos(aAngle);
      const as = Math.sin(aAngle);
      const bc = Math.cos(bAngle);
      const bs = Math.sin(bAngle);

      const axes: Array<[number, number]> = [
        [ac, as],
        [-as, ac],
        [bc, bs],
        [-bs, bc],
      ];

      for (let i = 0; i < 4; i++) {
        const ux = axes[i][0];
        const uy = axes[i][1];
        const centerDist = Math.abs(dx * ux + dy * uy);
        const projA =
          aHL * Math.abs(ac * ux + as * uy) +
          aHW * Math.abs(-as * ux + ac * uy);
        const projB =
          bHL * Math.abs(bc * ux + bs * uy) +
          bHW * Math.abs(-bs * ux + bc * uy);
        if (centerDist >= projA + projB) return false;
      }
      return true;
    };

    const isCircleBlockedByAnyCar = (
      nx: number,
      ny: number,
      radius: number,
      currX: number,
      currY: number
    ): boolean => {
      for (const v of vehiclesRef.current) {
        if (circleHitsCarOBB(nx, ny, radius, v.x, v.y, v.angle)) {
          const alreadyInside = circleHitsCarOBB(currX, currY, radius, v.x, v.y, v.angle);
          if (!alreadyInside) return true;
          const currD2 = (currX - v.x) ** 2 + (currY - v.y) ** 2;
          const nextD2 = (nx - v.x) ** 2 + (ny - v.y) ** 2;
          if (nextD2 <= currD2) return true;
        }
      }
      for (const tc of trafficList) {
        const tAngle = Math.atan2(tc.vy, tc.vx);
        if (circleHitsCarOBB(nx, ny, radius, tc.x, tc.y, tAngle)) {
          const alreadyInside = circleHitsCarOBB(currX, currY, radius, tc.x, tc.y, tAngle);
          if (!alreadyInside) return true;
          const currD2 = (currX - tc.x) ** 2 + (currY - tc.y) ** 2;
          const nextD2 = (nx - tc.x) ** 2 + (ny - tc.y) ** 2;
          if (nextD2 <= currD2) return true;
        }
      }
      for (const cop of pursuitList) {
        if (!cop.active) continue;
        if (circleHitsCarOBB(nx, ny, radius, cop.x, cop.y, cop.angle)) {
          const alreadyInside = circleHitsCarOBB(currX, currY, radius, cop.x, cop.y, cop.angle);
          if (!alreadyInside) return true;
          const currD2 = (currX - cop.x) ** 2 + (currY - cop.y) ** 2;
          const nextD2 = (nx - cop.x) ** 2 + (ny - cop.y) ** 2;
          if (nextD2 <= currD2) return true;
        }
      }
      return false;
    };

    const findBlockingVehicleForCar = (
      nx: number,
      ny: number,
      angle: number,
      currX: number,
      currY: number,
      opts: {
        ignoreParkedId?: string | null;
        ignoreTraffic?: (typeof trafficList)[number] | null;
        ignoreCop?: (typeof pursuitList)[number] | null;
        pad?: number;
      } = {}
    ): { blocked: boolean; hitTraffic: (typeof trafficList)[number] | null } => {
      const pad = opts.pad ?? 1;

      for (const v of vehiclesRef.current) {
        if (opts.ignoreParkedId && v.id === opts.ignoreParkedId) continue;
        if (carsOverlapOBB(nx, ny, angle, v.x, v.y, v.angle, pad)) {
          const already = carsOverlapOBB(currX, currY, angle, v.x, v.y, v.angle, pad);
          if (!already) return { blocked: true, hitTraffic: null };
          const currD2 = (currX - v.x) ** 2 + (currY - v.y) ** 2;
          const nextD2 = (nx - v.x) ** 2 + (ny - v.y) ** 2;
          if (nextD2 <= currD2) return { blocked: true, hitTraffic: null };
        }
      }
      for (const tc of trafficList) {
        if (opts.ignoreTraffic && tc === opts.ignoreTraffic) continue;
        const tAngle = Math.atan2(tc.vy, tc.vx);
        if (carsOverlapOBB(nx, ny, angle, tc.x, tc.y, tAngle, pad)) {
          const already = carsOverlapOBB(currX, currY, angle, tc.x, tc.y, tAngle, pad);
          if (!already) return { blocked: true, hitTraffic: tc };
          const currD2 = (currX - tc.x) ** 2 + (currY - tc.y) ** 2;
          const nextD2 = (nx - tc.x) ** 2 + (ny - tc.y) ** 2;
          if (nextD2 <= currD2) return { blocked: true, hitTraffic: tc };
        }
      }
      for (const cop of pursuitList) {
        if (!cop.active) continue;
        if (opts.ignoreCop && cop === opts.ignoreCop) continue;
        if (carsOverlapOBB(nx, ny, angle, cop.x, cop.y, cop.angle, pad)) {
          const already = carsOverlapOBB(currX, currY, angle, cop.x, cop.y, cop.angle, pad);
          if (!already) return { blocked: true, hitTraffic: null };
          const currD2 = (currX - cop.x) ** 2 + (currY - cop.y) ** 2;
          const nextD2 = (nx - cop.x) ** 2 + (ny - cop.y) ** 2;
          if (nextD2 <= currD2) return { blocked: true, hitTraffic: null };
        }
      }
      return { blocked: false, hitTraffic: null };
    };

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      const wState = worldRef.current;
      const isRain = wState.weather === 'Heavy Neon Rain';
      const isHeat = wState.weather === 'Heatwave';
      const isHeist = wState.cityEvent === 'Downtown Bank Heist in Progress';
      const isCheckpoint = wState.cityEvent === 'Police Checkpoint Lockdown';

      // Dynamic Day/Night (Neon Sunset <-> Deep Midnight) & Weather Lighting
      const dayNight = computeDayNightTheme(wState.clockMinutes, wState.weather);
      const blendRate = Math.min(1, dt * 2.6);

      _targetFogColor.setHex(dayNight.fogHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_targetFogColor, blendRate);
        const baseFogDensity = isRain ? 0.0072 : isHeat ? 0.0062 : 0.0044;
        scene.fog.density = THREE.MathUtils.damp(
          scene.fog.density,
          baseFogDensity * dayNight.fogDensityMult,
          2.6,
          dt
        );
      }

      _targetHemiSky.setHex(dayNight.hemiSkyHex);
      _targetHemiGround.setHex(dayNight.hemiGroundHex);
      hemiLight.color.lerp(_targetHemiSky, blendRate);
      hemiLight.groundColor.lerp(_targetHemiGround, blendRate);
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        dayNight.hemiIntensity,
        2.6,
        dt
      );

      _targetKeyColor.setHex(dayNight.keyLightHex);
      moonKey.color.lerp(_targetKeyColor, blendRate);
      moonKey.intensity = THREE.MathUtils.damp(
        moonKey.intensity,
        dayNight.keyLightIntensity,
        2.6,
        dt
      );
      // Track player position with directional shadow frustum so crisp shadows cover the entire 360m x 240m Big City!
      const playerWorldX = playerRef.current.x / SCALE;
      const playerWorldZ = playerRef.current.y / SCALE;
      const sunOffsetX = dayNight.keyLightPos[0] - 110;
      const sunOffsetZ = dayNight.keyLightPos[2] - 75;
      moonKey.target.position.set(playerWorldX, 0, playerWorldZ);
      moonKey.position.x = THREE.MathUtils.damp(
        moonKey.position.x,
        playerWorldX + sunOffsetX,
        3.2,
        dt
      );
      moonKey.position.y = THREE.MathUtils.damp(
        moonKey.position.y,
        dayNight.keyLightPos[1],
        2.2,
        dt
      );
      moonKey.position.z = THREE.MathUtils.damp(
        moonKey.position.z,
        playerWorldZ + sunOffsetZ,
        3.2,
        dt
      );

      _targetRimColor.setHex(dayNight.rimLightHex);
      neonRimLight.color.lerp(_targetRimColor, blendRate);
      neonRimLight.intensity = THREE.MathUtils.damp(
        neonRimLight.intensity,
        dayNight.rimLightIntensity,
        2.6,
        dt
      );

      _targetOceanColor.setHex(dayNight.oceanHex);
      oceanMat.color.lerp(_targetOceanColor, blendRate);

      cafeGlow.intensity = THREE.MathUtils.damp(
        cafeGlow.intensity,
        14 * dayNight.neonGlowMult,
        2.6,
        dt
      );
      garageGlow.intensity = THREE.MathUtils.damp(
        garageGlow.intensity,
        14 * dayNight.neonGlowMult,
        2.6,
        dt
      );

      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        dayNight.exposure,
        2.6,
        dt
      );

      roadMat.roughness = THREE.MathUtils.damp(
        roadMat.roughness,
        isRain ? 0.14 : 0.65,
        3,
        dt
      );

      checkpointGroup.visible = isCheckpoint;

      const effects = worldEffectsRef.current;
      const nowMs = Date.now();
      const espressoActive = effects.espressoBoostUntil > nowMs;
      const staminaSurgeActive = playerStateRef.current.staminaSurgeUntil > nowMs;

      // Update Harbor Pier 9 Getaway Boat & Sting Beacon
      const showStingBoat = effects.pier9StingActive && !effects.pier9Arrested;
      getawayBoat.group.visible = showStingBoat;
      if (showStingBoat) {
        getawayBoat.boatHull.position.y = Math.sin(elapsed * 2.5) * 0.14;
        getawayBoat.boatHull.rotation.z = Math.sin(elapsed * 1.9) * 0.045;
        const bPulse = 1 + Math.sin(elapsed * 5.5) * 0.16;
        getawayBoat.beaconRing.scale.set(bPulse, bPulse, 1);
      }

      const wantedLevel = playerStateRef.current.wantedLevel ?? 0;
      const isLockedUp = (playerStateRef.current.lockupUntil ?? 0) > nowMs;

      // Handle Release from VCPD Lockup when sentence finishes or bail is paid!
      if (wasLockedUpRef.current && !isLockedUp) {
        wasLockedUpRef.current = false;
        playerRef.current.x = LOCKUP_RELEASE_POS.x;
        playerRef.current.y = LOCKUP_RELEASE_POS.y;
        playerRef.current.angle = Math.PI;
        waypointRef.current = null;
        onReleaseFromLockupRef.current?.();
      } else if (isLockedUp) {
        wasLockedUpRef.current = true;
        if (playerRef.current.inVehicleId) {
          playerRef.current.inVehicleId = null;
          onVehicleChangeRef.current?.(null);
        }
        // Keep player inside the iron bars of the VCPD Lockup Cell
        const distFromCell = Math.hypot(
          playerRef.current.x - LOCKUP_POS.x,
          playerRef.current.y - LOCKUP_POS.y
        );
        if (distFromCell > 30) {
          playerRef.current.x = LOCKUP_POS.x;
          playerRef.current.y = LOCKUP_POS.y;
          playerRef.current.angle = Math.PI;
          waypointRef.current = null;
        }
      }

      // Flash VCPD Lockup Precinct Roof Beacons
      {
        const lockFlash = Math.floor(elapsed * (isLockedUp || wantedLevel > 0 ? 8 : 2.5)) % 2 === 0;
        (policeLockup.redBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
          lockFlash ? 3.2 : 0.4;
        (policeLockup.blueBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
          lockFlash ? 0.4 : 3.2;
      }

      // Bank Heist Emergency Strobes & Helicopter (tracks player at Wanted 3, or Pier 9 during Sting!)
      const chopperChasingPlayer = wantedLevel >= 3 && !isLockedUp;
      chopper.group.visible = isHeist || showStingBoat || chopperChasingPlayer;
      if (isHeist || showStingBoat || chopperChasingPlayer) {
        const flashRed = Math.floor(elapsed * 8) % 2 === 0;
        bankStrobeLight.color.setHex(flashRed ? 0xef4444 : 0x3b82f6);
        bankStrobeLight.intensity = 28;

        const orbitCenterX = chopperChasingPlayer
          ? playerRef.current.x / SCALE
          : showStingBoat
            ? PIER9_INTERCEPT_POS.x / SCALE
            : 62;
        const orbitCenterZ = chopperChasingPlayer
          ? playerRef.current.y / SCALE
          : showStingBoat
            ? PIER9_INTERCEPT_POS.y / SCALE
            : 54;
        const orbitRadius = chopperChasingPlayer ? 15 : showStingBoat ? 18 : 38;
        const cx = orbitCenterX + Math.cos(elapsed * 0.55) * orbitRadius;
        const cz = orbitCenterZ + Math.sin(elapsed * 0.48) * (orbitRadius * 0.75);
        const nextCx = orbitCenterX + Math.cos((elapsed + 0.1) * 0.55) * orbitRadius;
        const nextCz = orbitCenterZ + Math.sin((elapsed + 0.1) * 0.48) * (orbitRadius * 0.75);
        chopper.group.position.set(cx, 27 + Math.sin(elapsed * 2) * 0.6, cz);
        chopper.group.rotation.y = Math.atan2(nextCx - cx, nextCz - cz);
        chopper.rotor.rotation.y += dt * 26;
        chopper.beam.rotation.x = Math.sin(elapsed * 1.1) * 0.22;
      } else {
        bankStrobeLight.intensity = 0;
      }

      // Update Marco's Tuned Turbo Banshee glow visuals
      const bansheeRig = drivableRigs.get('banshee');
      if (bansheeRig) {
        bansheeRig.underglowMat.color.setHex(
          effects.bansheeTuned ? 0x00ffff : 0x22d3ee
        );
        bansheeRig.underglowMat.emissive.setHex(
          effects.bansheeTuned ? 0x00ffff : 0x22d3ee
        );
        bansheeRig.underglowMat.emissiveIntensity = effects.bansheeTuned
          ? 2.8 + Math.sin(elapsed * 8) * 0.6
          : 1.4;
      }

      // Keyboard Camera Orbit Q / R
      const keys = keysRef.current;
      if (keys.has('q')) cameraCtrlRef.current.yawOffset += dt * 1.8;
      if (keys.has('r')) cameraCtrlRef.current.yawOffset -= dt * 1.8;

      const dpad = dpadRef.current;
      const up = keys.has('w') || keys.has('arrowup') || dpad.up;
      const down = keys.has('s') || keys.has('arrowdown') || dpad.down;
      const left = keys.has('a') || keys.has('arrowleft') || dpad.left;
      const right = keys.has('d') || keys.has('arrowright') || dpad.right;
      const boost = keys.has('shift');

      const p = playerRef.current;

      // 1. Update Player or Driven 3D Vehicle
      if (p.inVehicleId) {
        playerRig.group.visible = false;
        const car = vehiclesRef.current.find((v) => v.id === p.inVehicleId);
        if (car) {
          const isNitroArmoredBanshee =
            car.id === 'banshee' && Boolean(effects.bansheeNitroArmor);
          const isTunedBanshee = car.id === 'banshee' && effects.bansheeTuned;
          const speedBonus = isNitroArmoredBanshee
            ? 1.5
            : isTunedBanshee
              ? 1.35
              : 1;
          const accel = (boost ? 600 : 415) * speedBonus;
          const topSpeed = (boost ? car.maxSpeed * 1.28 : car.maxSpeed) * speedBonus;
          if (up) {
            car.speed = Math.min(topSpeed, car.speed + accel * dt);
            if (
              boost &&
              car.speed > 75 &&
              nowMs - lastNitroSfxAtRef.current > 680
            ) {
              lastNitroSfxAtRef.current = nowMs;
              playNitroBoostSound(isNitroArmoredBanshee || isTunedBanshee);
            }
          } else if (down) {
            car.speed = Math.max(-160, car.speed - 480 * dt);
          } else {
            car.speed *= Math.pow(0.18, dt);
            if (Math.abs(car.speed) < 5) car.speed = 0;
          }

          if (Math.abs(car.speed) > 12) {
            const steerDir = car.speed >= 0 ? 1 : -1;
            const turnRate = 2.6 * Math.min(1, Math.abs(car.speed) / 140);
            if (left) car.angle -= turnRate * steerDir * dt;
            if (right) car.angle += turnRate * steerDir * dt;
          }

          const nx = car.x + Math.cos(car.angle) * car.speed * dt;
          const ny = car.y + Math.sin(car.angle) * car.speed * dt;
          const preImpactSpeed = Math.abs(car.speed);
          let crashed = false;

          const hitCarX = findBlockingVehicleForCar(nx, car.y, car.angle, car.x, car.y, {
            ignoreParkedId: car.id,
          });
          if (!isPositionBlocked(nx, car.y, 20, isCheckpoint, false) && !hitCarX.blocked) {
            car.x = nx;
          } else {
            if (preImpactSpeed > 95) crashed = true;
            if (hitCarX.hitTraffic) {
              hitCarX.hitTraffic.brakeTimer = Math.max(hitCarX.hitTraffic.brakeTimer, 1.2);
            }
            car.speed *= -0.25;
          }

          const hitCarY = findBlockingVehicleForCar(car.x, ny, car.angle, car.x, car.y, {
            ignoreParkedId: car.id,
          });
          if (!isPositionBlocked(car.x, ny, 20, isCheckpoint, false) && !hitCarY.blocked) {
            car.y = ny;
          } else {
            if (preImpactSpeed > 95) crashed = true;
            if (hitCarY.hitTraffic) {
              hitCarY.hitTraffic.brakeTimer = Math.max(hitCarY.hitTraffic.brakeTimer, 1.2);
            }
            car.speed *= -0.25;
          }

          if (crashed && nowMs - lastCrashDamageAtRef.current > 3500) {
            lastCrashDamageAtRef.current = nowMs;
            const rawImpactDmg = Math.min(
              22,
              Math.max(12, Math.round(preImpactSpeed * 0.08))
            );
            const impactDmg = isNitroArmoredBanshee
              ? Math.max(4, Math.round(rawImpactDmg * 0.4))
              : rawImpactDmg;
            onPlayerDamageRef.current?.(impactDmg, 'crash');
          }

          // Only the Player's car can hit Named NPCs!
          const obsNow = Date.now();
          const travelSign = car.speed >= 0 ? 1 : -1;
          const fwdX = Math.cos(car.angle) * travelSign;
          const fwdY = Math.sin(car.angle) * travelSign;
          const absCarSpeed = Math.abs(car.speed);

          for (const id of NPC_ORDER) {
            if (companionInCarRef.current === id) continue;
            const agent = npcAgentsRef.current[id];
            const npcDist = Math.hypot(agent.x - car.x, agent.y - car.y);

            if (
              npcDist < 36 &&
              absCarSpeed > 18 &&
              obsNow > agent.hitCooldownUntil
            ) {
              agent.hitCooldownUntil = obsNow + 2400;
              const sideX = agent.x - car.x;
              const sideY = agent.y - car.y;
              const sideLen = Math.max(1, Math.hypot(sideX, sideY));
              const pushX = fwdX * 0.72 + (sideX / sideLen) * 0.68;
              const pushY = fwdY * 0.72 + (sideY / sideLen) * 0.68;
              const pushNorm = Math.max(0.01, Math.hypot(pushX, pushY));
              const isKid = id === 'aarav';
              const knockForce = isKid
                ? Math.min(230, Math.max(145, absCarSpeed * 0.75))
                : Math.min(350, Math.max(185, absCarSpeed * 1.05));

              agent.knockVx = (pushX / pushNorm) * knockForce;
              agent.knockVy = (pushY / pushNorm) * knockForce;
              agent.velY = isKid
                ? Math.min(5.8, Math.max(3.8, absCarSpeed * 0.018))
                : Math.min(9.2, Math.max(5.2, absCarSpeed * 0.028));
              agent.airY = Math.max(agent.airY, 0.08);
              agent.stunTimer = isKid ? 1.45 : 2.15;
              agent.tumbleDir = sideX * fwdY - sideY * fwdX >= 0 ? 1 : -1;

              car.speed *= 0.48;
              cameraShakeRef.current = Math.max(
                cameraShakeRef.current,
                Math.min(0.85, 0.35 + absCarSpeed / 480)
              );
              triggerImpactBurst(agent.x, agent.y, true);
              playCarHitSound(Math.min(1.1, 0.45 + absCarSpeed / 360), false);

              agent.barkText =
                id === 'zoya'
                  ? 'BROOO!! You just bumped YOUR OWN GIRLFRIEND?! Couch for you tonight!'
                  : id === 'marco'
                    ? 'Arey!! You just hit me with a car! Watch that bumper!'
                    : id === 'elena'
                      ? 'Ow!! Hey, are you crazy?! You hit me!'
                      : id === 'meera'
                        ? 'Ahh! Watch out! You just hit a doctor outside her own ER!'
                        : id === 'aarav'
                          ? 'Whoa!! Ouch! Careful Bhaiya, you bumped into me!'
                          : 'Assault with a vehicle! Step out of that car RIGHT NOW!';
              agent.barkUntil = obsNow + 6500;
              agent.lastBarkAt = obsNow;

              onSpatialObsRef.current?.({
                type: 'car_hit_npc',
                npcId: id,
                summary: `Player struck ${NPC_PROFILES[id].shortName} with their ${car.name} near ${getNearestLandmarkLabel(agent.x, agent.y)}!`,
              });

              // Emergency AI Dispatch: Dr. Meera rushes to treat injured NPC, Inspector Arjun investigates!
              if (id !== 'meera') {
                const meeraAgent = npcAgentsRef.current.meera;
                if (meeraAgent.stunTimer <= 0) {
                  meeraAgent.mode = 'emergency';
                  meeraAgent.emergencyKind = 'treat';
                  meeraAgent.emergencyCitizenId = null;
                  meeraAgent.emergencyX = agent.x;
                  meeraAgent.emergencyY = agent.y;
                  meeraAgent.emergencyTreatTimer = 0;
                  meeraAgent.meetingPartnerId = null;
                  meeraAgent.meetingUntil = 0;
                  meeraAgent.pathQueue = computeCityPath(
                    meeraAgent.x,
                    meeraAgent.y,
                    agent.x,
                    agent.y
                  );
                  meeraAgent.activityLabel = `Rushing to treat ${NPC_PROFILES[id].shortName.split(' ')[0]}`;
                  meeraAgent.barkText = `Hold on ${NPC_PROFILES[id].shortName.split(' ')[0]}—I'm coming with my trauma kit!`;
                  meeraAgent.barkUntil = obsNow + 5200;
                  meeraAgent.lastBarkAt = obsNow;
                }
              }
              if (id !== 'marcus') {
                const arjunAgent = npcAgentsRef.current.marcus;
                if (arjunAgent.stunTimer <= 0) {
                  arjunAgent.mode = 'emergency';
                  arjunAgent.emergencyKind = 'investigate';
                  arjunAgent.emergencyCitizenId = null;
                  arjunAgent.emergencyX = agent.x;
                  arjunAgent.emergencyY = agent.y;
                  arjunAgent.emergencyTreatTimer = 0;
                  arjunAgent.meetingPartnerId = null;
                  arjunAgent.meetingUntil = 0;
                  arjunAgent.pathQueue = computeCityPath(
                    arjunAgent.x,
                    arjunAgent.y,
                    agent.x,
                    agent.y
                  );
                  arjunAgent.activityLabel = 'Investigating hit-and-run';
                  arjunAgent.barkText = 'Hit-and-run reported! Moving to secure the scene!';
                  arjunAgent.barkUntil = obsNow + 5200;
                  arjunAgent.lastBarkAt = obsNow;
                }
              }
              continue;
            }

            if (crashed && npcDist < 210) {
              const cdKey = `crash-${id}`;
              if (obsNow - (spatialCooldownRef.current[cdKey] ?? 0) > 15000) {
                spatialCooldownRef.current[cdKey] = obsNow;
                agent.barkText =
                  id === 'zoya'
                    ? 'Oye Vin Diesel!! Almost scratched my shoes—drive straight yaar!'
                    : id === 'marco'
                      ? 'Arey! Watch the bodywork near my garage!'
                      : id === 'elena'
                        ? 'Whoa! You almost smashed my café window!'
                        : id === 'meera'
                          ? 'Stop! Are you hurt?! Do NOT crash outside my ER!'
                          : id === 'aarav'
                            ? 'WHOA!! That was way too close, Bhaiya!!'
                            : 'Reckless driving right in front of an officer!';
                agent.barkUntil = obsNow + 5500;
                agent.lastBarkAt = obsNow;
                onSpatialObsRef.current?.({
                  type: 'crash',
                  npcId: id,
                  summary: `Player crashed the ${car.name} loudly right outside ${NPC_PROFILES[id].location}.`,
                });
              }
            } else if (Math.abs(car.speed) > 175 && npcDist < 175) {
              const cdKey = `speed-${id}`;
              if (obsNow - (spatialCooldownRef.current[cdKey] ?? 0) > 16000) {
                spatialCooldownRef.current[cdKey] = obsNow;
                agent.barkText =
                  id === 'zoya'
                    ? 'WHOA slow down babe!! You tryna launch us to Mars?!'
                    : id === 'marco'
                      ? 'Whoa—easy on the turbo through the docks!'
                      : id === 'elena'
                        ? 'Slow down! That road is slick!'
                        : id === 'meera'
                          ? 'Slow down! You will send someone to my ER!'
                          : id === 'aarav'
                            ? 'WHOA!! So fast!! Careful near the arcade!'
                            : 'Speeding past my overlook—you running from someone?';
                agent.barkUntil = obsNow + 5000;
                agent.lastBarkAt = obsNow;
                onSpatialObsRef.current?.({
                  type: 'speeding',
                  npcId: id,
                  summary: `Player tore past ${NPC_PROFILES[id].location} at high speed in a ${car.name}.`,
                });
              }
            } else if (Math.abs(car.speed) < 20 && npcDist < 130) {
              const cdKey = `arrive-${id}-${car.id}`;
              if (obsNow - (spatialCooldownRef.current[cdKey] ?? 0) > 45000) {
                spatialCooldownRef.current[cdKey] = obsNow;
                onSpatialObsRef.current?.({
                  type: 'vehicle_arrival',
                  npcId: id,
                  summary: `Player pulled up to ${NPC_PROFILES[id].location} driving a ${car.name}.`,
                });
              }
            }
          }

          // Only the Player's car can hit Ambient Street Citizens!
          if (absCarSpeed > 15) {
            for (const cit of citizenList) {
              if (obsNow <= cit.hitCooldownUntil) continue;
              const citDist = Math.hypot(cit.x - car.x, cit.y - car.y);
              if (citDist < 34) {
                cit.hitCooldownUntil = obsNow + 2200;
                const sideX = cit.x - car.x;
                const sideY = cit.y - car.y;
                const sideLen = Math.max(1, Math.hypot(sideX, sideY));
                const pushX = fwdX * 0.72 + (sideX / sideLen) * 0.68;
                const pushY = fwdY * 0.72 + (sideY / sideLen) * 0.68;
                const pushNorm = Math.max(0.01, Math.hypot(pushX, pushY));
                const knockForce = Math.min(360, Math.max(185, absCarSpeed * 1.1));

                cit.knockVx = (pushX / pushNorm) * knockForce;
                cit.knockVy = (pushY / pushNorm) * knockForce;
                cit.velY = Math.min(9.5, Math.max(5.0, absCarSpeed * 0.03));
                cit.airY = Math.max(cit.airY, 0.08);
                cit.stunTimer = 2.0;
                cit.panicTimer = 4.5;
                cit.tumbleDir = sideX * fwdY - sideY * fwdX >= 0 ? 1 : -1;
                cit.barkText =
                  CITIZEN_BARKS[
                    Math.floor(Math.random() * CITIZEN_BARKS.length)
                  ];
                cit.barkUntil = obsNow + 4200;

                car.speed *= 0.64;
                cameraShakeRef.current = Math.max(
                  cameraShakeRef.current,
                  Math.min(0.65, 0.25 + absCarSpeed / 520)
                );
                triggerImpactBurst(cit.x, cit.y, false);
                playCarHitSound(Math.min(1.0, 0.4 + absCarSpeed / 380), false);
                onCitizenHitRef.current?.(cit.name, car.name);

                // Emergency AI Dispatch: Dr. Meera sprints to treat injured pedestrian & Inspector Arjun investigates
                const meeraAgent = npcAgentsRef.current.meera;
                if (meeraAgent.stunTimer <= 0 && meeraAgent.mode !== 'emergency') {
                  meeraAgent.mode = 'emergency';
                  meeraAgent.emergencyKind = 'treat';
                  meeraAgent.emergencyCitizenId = cit.id;
                  meeraAgent.emergencyX = cit.x;
                  meeraAgent.emergencyY = cit.y;
                  meeraAgent.emergencyTreatTimer = 0;
                  meeraAgent.meetingPartnerId = null;
                  meeraAgent.meetingUntil = 0;
                  meeraAgent.pathQueue = computeCityPath(
                    meeraAgent.x,
                    meeraAgent.y,
                    cit.x,
                    cit.y
                  );
                  meeraAgent.activityLabel = `Rushing to treat ${cit.name}`;
                  meeraAgent.barkText = `Someone's down! Hold on ${cit.name}, I'm a doctor!`;
                  meeraAgent.barkUntil = obsNow + 5200;
                  meeraAgent.lastBarkAt = obsNow;
                }
                const arjunAgent = npcAgentsRef.current.marcus;
                if (arjunAgent.stunTimer <= 0 && arjunAgent.mode !== 'emergency') {
                  arjunAgent.mode = 'emergency';
                  arjunAgent.emergencyKind = 'investigate';
                  arjunAgent.emergencyCitizenId = cit.id;
                  arjunAgent.emergencyX = cit.x;
                  arjunAgent.emergencyY = cit.y;
                  arjunAgent.emergencyTreatTimer = 0;
                  arjunAgent.meetingPartnerId = null;
                  arjunAgent.meetingUntil = 0;
                  arjunAgent.pathQueue = computeCityPath(
                    arjunAgent.x,
                    arjunAgent.y,
                    cit.x,
                    cit.y
                  );
                  arjunAgent.activityLabel = 'Investigating crash scene';
                  arjunAgent.barkText = 'Civilian struck! Heading to inspect the crash site!';
                  arjunAgent.barkUntil = obsNow + 5200;
                  arjunAgent.lastBarkAt = obsNow;
                }
              }
            }
          }

          p.x = car.x;
          p.y = car.y;
          p.angle = car.angle;

          const rig = drivableRigs.get(car.id);
          if (rig) {
            rig.group.position.set(car.x / SCALE, 0, car.y / SCALE);
            rig.group.rotation.y = Math.atan2(
              Math.cos(car.angle),
              Math.sin(car.angle)
            );
            for (const wheel of rig.wheels) {
              wheel.rotation.x += (car.speed / SCALE) * dt * 2.2;
            }
          }
        }
      } else {
        playerRig.group.visible = true;
        if (playerRig.ringMesh) {
          (playerRig.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(
            staminaSurgeActive ? 0x10b981 : espressoActive ? 0xf59e0b : 0x22d3ee
          );
        }

        // Handle Player Knockback & Tumble when hit by an oncoming traffic car
        if (p.stunTimer > 0 || p.airY > 0.01) {
          p.stunTimer = Math.max(0, p.stunTimer - dt);
          const drag = p.airY > 0.02 ? Math.pow(0.45, dt) : Math.pow(0.05, dt);
          p.knockVx *= drag;
          p.knockVy *= drag;
          const stepX = p.knockVx * dt;
          const stepY = p.knockVy * dt;
          if (
            !isPositionBlocked(p.x + stepX, p.y, 13, isCheckpoint, true) &&
            !isCircleBlockedByAnyCar(p.x + stepX, p.y, 10, p.x, p.y)
          ) {
            p.x += stepX;
          } else {
            p.knockVx *= -0.3;
          }
          if (
            !isPositionBlocked(p.x, p.y + stepY, 13, isCheckpoint, true) &&
            !isCircleBlockedByAnyCar(p.x, p.y + stepY, 10, p.x, p.y)
          ) {
            p.y += stepY;
          } else {
            p.knockVy *= -0.3;
          }

          p.velY -= 25 * dt;
          p.airY += p.velY * dt;
          if (p.airY <= 0) {
            p.airY = 0;
            if (Math.abs(p.velY) > 2.2) {
              p.velY = -p.velY * 0.28;
            } else {
              p.velY = 0;
            }
          }

          const recovering = p.stunTimer < 0.5 && p.airY < 0.05;
          const targetTiltX = recovering ? 0 : -Math.PI * 0.46;
          const targetTiltZ = recovering ? 0 : p.tumbleDir * 0.35;
          playerRig.group.rotation.x = THREE.MathUtils.damp(
            playerRig.group.rotation.x,
            targetTiltX,
            recovering ? 8 : 13,
            dt
          );
          playerRig.group.rotation.z = THREE.MathUtils.damp(
            playerRig.group.rotation.z,
            targetTiltZ,
            recovering ? 8 : 13,
            dt
          );
          playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
            playerRig.leftArm.rotation.x,
            recovering ? 0 : -2.1 + Math.sin(elapsed * 18) * 0.45,
            12,
            dt
          );
          playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
            playerRig.rightArm.rotation.x,
            recovering ? 0 : -1.8 - Math.sin(elapsed * 18) * 0.45,
            12,
            dt
          );
          playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
            playerRig.leftLeg.rotation.x,
            recovering ? 0 : 0.65,
            12,
            dt
          );
          playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
            playerRig.rightLeg.rotation.x,
            recovering ? 0 : -0.45,
            12,
            dt
          );
          const groundLieOffset = recovering ? 0 : 0.28;
          playerRig.group.position.set(
            p.x / SCALE,
            p.airY + groundLieOffset,
            p.y / SCALE
          );
        } else {
          // Camera-relative movement on foot!
          const camForwardX = Math.sin(cameraCtrlRef.current.yawOffset);
          const camForwardZ = Math.cos(cameraCtrlRef.current.yawOffset);
          const camRightX = Math.cos(cameraCtrlRef.current.yawOffset);
          const camRightZ = -Math.sin(cameraCtrlRef.current.yawOffset);

          let vx = 0;
          let vy = 0;
          if (up) {
            vx -= camForwardX;
            vy -= camForwardZ;
          }
          if (down) {
            vx += camForwardX;
            vy += camForwardZ;
          }
          if (right) {
            vx += camRightX;
            vy += camRightZ;
          }
          if (left) {
            vx -= camRightX;
            vy -= camRightZ;
          }

          if (vx === 0 && vy === 0 && waypointRef.current) {
            const dx = waypointRef.current.x - p.x;
            const dy = waypointRef.current.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 10) {
              vx = dx / dist;
              vy = dy / dist;
            } else {
              waypointRef.current = null;
            }
          }

          const mag = Math.hypot(vx, vy);
          const canSprint = boost && (staminaSurgeActive || staminaLocalRef.current > 2);
          if (mag > 0.01 && canSprint) {
            if (!staminaSurgeActive) {
              staminaLocalRef.current = Math.max(0, staminaLocalRef.current - 18 * dt);
            } else {
              staminaLocalRef.current = 100;
            }
          } else {
            staminaLocalRef.current = Math.min(100, staminaLocalRef.current + 9.5 * dt);
          }

          if (mag > 0.01) {
            const boostMult = staminaSurgeActive
              ? 1.4
              : espressoActive
                ? 1.45
                : 1;
            const moveSpeed = (canSprint ? 265 : 185) * boostMult;
            const dx = (vx / mag) * moveSpeed * dt;
            const dy = (vy / mag) * moveSpeed * dt;

            if (isLockedUp) {
              // Allow pacing inside the iron-barred VCPD Lockup cell only
              p.x = THREE.MathUtils.clamp(p.x + dx, LOCKUP_POS.x - 22, LOCKUP_POS.x + 18);
              p.y = THREE.MathUtils.clamp(p.y + dy, LOCKUP_POS.y - 22, LOCKUP_POS.y + 22);
            } else {
              if (
                !isPositionBlocked(p.x + dx, p.y, 13, isCheckpoint, true) &&
                !isCircleBlockedByAnyCar(p.x + dx, p.y, 10, p.x, p.y)
              ) {
                p.x += dx;
              }
              if (
                !isPositionBlocked(p.x, p.y + dy, 13, isCheckpoint, true) &&
                !isCircleBlockedByAnyCar(p.x, p.y + dy, 10, p.x, p.y)
              ) {
                p.y += dy;
              }
            }
            p.angle = Math.atan2(vy, vx);
            p.walkCycle += dt * (canSprint || espressoActive || staminaSurgeActive ? 13.5 : 9.5);

            // Articulated 3D Walk Stride
            const swing = Math.sin(p.walkCycle) * 0.65;
            playerRig.leftLeg.rotation.x = swing;
            playerRig.rightLeg.rotation.x = -swing;
            playerRig.leftArm.rotation.x = -swing * 0.75;
            playerRig.rightArm.rotation.x = swing * 0.75;
            playerRig.torso.position.y = 0.84 + Math.abs(Math.cos(p.walkCycle)) * 0.06;
          } else {
            // Smooth return to idle breathing stance
            playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(playerRig.leftLeg.rotation.x, 0, 10, dt);
            playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(playerRig.rightLeg.rotation.x, 0, 10, dt);
            playerRig.leftArm.rotation.x = THREE.MathUtils.damp(playerRig.leftArm.rotation.x, 0, 10, dt);
            playerRig.rightArm.rotation.x = THREE.MathUtils.damp(playerRig.rightArm.rotation.x, 0, 10, dt);
            playerRig.torso.position.y = 0.84 + Math.sin(elapsed * 2.4) * 0.025;
          }

          playerRig.group.rotation.x = THREE.MathUtils.damp(playerRig.group.rotation.x, 0, 10, dt);
          playerRig.group.rotation.z = THREE.MathUtils.damp(playerRig.group.rotation.z, 0, 10, dt);
          playerRig.group.position.set(p.x / SCALE, 0, p.y / SCALE);
          const targetRotY = Math.atan2(Math.cos(p.angle), Math.sin(p.angle));
          let diff = targetRotY - playerRig.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRig.group.rotation.y += diff * Math.min(1, dt * 12);
        }
      }

      // Waypoint ring pulse
      if (waypointRef.current && !p.inVehicleId) {
        waypointMesh.visible = true;
        waypointMesh.position.set(
          waypointRef.current.x / SCALE,
          0.06,
          waypointRef.current.y / SCALE
        );
        const pulse = 1 + Math.sin(elapsed * 7) * 0.16;
        waypointMesh.scale.set(pulse, pulse, 1);
      } else {
        waypointMesh.visible = false;
      }

      // 2. Animate 3D NPCs: City-Wide Autonomous Roaming + Live Face-to-Face Encounters + Emergency AI + Body Language
      const currentCarName = p.inVehicleId
        ? vehiclesRef.current.find((v) => v.id === p.inVehicleId)?.name ?? null
        : null;
      const activeWantedLevel = playerStateRef.current.wantedLevel;

      // Sync live NPC map coordinates to shared ref for proximity banter checks
      if (npcPositionsOutRef.current) {
        for (const id of NPC_ORDER) {
          const ag = npcAgentsRef.current[id];
          npcPositionsOutRef.current.current[id] = { x: ag.x, y: ag.y };
        }
      }

      // 2a. Check for Live Face-to-Face Encounters & Proximity Autonomous Banter (60s cooldown)
      for (let i = 0; i < NPC_ORDER.length; i++) {
        const idA = NPC_ORDER[i];
        const agentA = npcAgentsRef.current[idA];
        if (
          activeCompanionRef.current === idA ||
          agentA.stunTimer > 0 ||
          agentA.mode === 'meeting' ||
          agentA.mode === 'emergency' ||
          nowMs < agentA.meetingCooldownUntil
        ) {
          continue;
        }
        for (let j = i + 1; j < NPC_ORDER.length; j++) {
          const idB = NPC_ORDER[j];
          const agentB = npcAgentsRef.current[idB];
          if (
            activeCompanionRef.current === idB ||
            agentB.stunTimer > 0 ||
            agentB.mode === 'meeting' ||
            agentB.mode === 'emergency' ||
            nowMs < agentB.meetingCooldownUntil
          ) {
            continue;
          }
          const pairDist = Math.hypot(agentA.x - agentB.x, agentA.y - agentB.y);
          if (pairDist < 78) {
            const meetDurationMs = 13500;
            agentA.mode = 'meeting';
            agentB.mode = 'meeting';
            agentA.meetingPartnerId = idB;
            agentB.meetingPartnerId = idA;
            agentA.meetingUntil = nowMs + meetDurationMs;
            agentB.meetingUntil = nowMs + meetDurationMs;
            agentA.meetingCooldownUntil = nowMs + 60_000;
            agentB.meetingCooldownUntil = nowMs + 60_000;
            agentA.pathQueue = [];
            agentB.pathQueue = [];
            agentA.visitNpcId = null;
            agentB.visitNpcId = null;
            const nameA = NPC_PROFILES[idA].shortName.split(' ')[0];
            const nameB = NPC_PROFILES[idB].shortName.split(' ')[0];
            agentA.activityLabel = `Talking with ${nameB}`;
            agentB.activityLabel = `Talking with ${nameA}`;

            const midX = (agentA.x + agentB.x) / 2;
            const midY = (agentA.y + agentB.y) / 2;
            const locLabel = getNearestLandmarkLabel(midX, midY);
            const playerNearMeeting = Math.hypot(midX - p.x, midY - p.y) < 200;

            onNpcFaceToFaceMeetRef.current?.({
              npcAId: idA,
              npcBId: idB,
              locationLabel: locLabel,
              playerNearby: playerNearMeeting,
            });
            break;
          } else if (
            pairDist <= 280 &&
            nowMs - lastProximityBanterAtRef.current >= 60_000
          ) {
            lastProximityBanterAtRef.current = nowMs;
            onProximityBanterRef.current?.({
              fromNpcId: idA,
              toNpcId: idB,
              distance: pairDist,
            });
            break;
          }
        }
      }

      const npcPosSnapshot = {
        zoya: { x: npcAgentsRef.current.zoya.x, y: npcAgentsRef.current.zoya.y },
        marco: { x: npcAgentsRef.current.marco.x, y: npcAgentsRef.current.marco.y },
        elena: { x: npcAgentsRef.current.elena.x, y: npcAgentsRef.current.elena.y },
        marcus: { x: npcAgentsRef.current.marcus.x, y: npcAgentsRef.current.marcus.y },
        meera: { x: npcAgentsRef.current.meera.x, y: npcAgentsRef.current.meera.y },
        aarav: { x: npcAgentsRef.current.aarav.x, y: npcAgentsRef.current.aarav.y },
      };

      for (const id of NPC_ORDER) {
        const agent = npcAgentsRef.current[id];
        const rig = npcRigs[id];
        const rt = npcsRef.current[id];
        const emotion = rt.emotion;
        const route = NPC_PATROL_ROUTES[id];
        const dist = Math.hypot(agent.x - p.x, agent.y - p.y);
        const isFollowingCompanion =
          activeCompanionRef.current === id && !isLockedUp;
        const isZoyaDancing = id === 'zoya' && zoyaDanceUntilRef.current > nowMs;
        const isZoyaDistracting = id === 'zoya' && zoyaDistractUntilRef.current > nowMs;
        const playerClose = dist < 120 && agent.mode !== 'meeting' && agent.mode !== 'emergency';
        const isSpeakingNow = Boolean(
          speechBubblesRef.current[id] && speechBubblesRef.current[id]!.expiresAt > nowMs
        );

        // Universal Companion Car Passenger Ride-Along for any recruited NPC
        if (isFollowingCompanion && p.inVehicleId) {
          if (companionInCarRef.current !== id) {
            companionInCarRef.current = id;
            agent.barkText =
              id === 'zoya'
                ? 'Shotgun called!! Play some bangers & please don’t crash yaar!'
                : id === 'marco'
                  ? 'Engine sounds tight—step on it, I got the turbo map!'
                  : id === 'marcus'
                    ? 'Keep it below felony speed or I’m citing you myself.'
                    : id === 'meera'
                      ? 'Seatbelt on—I’m not stitching both of us up tonight.'
                      : id === 'elena'
                        ? 'Eyes on the strip. Let’s move before the heat locks in.'
                        : 'WOO! Fast car! Take the Neon Strip shortcut!';
            agent.barkUntil = nowMs + 4800;
            agent.lastBarkAt = nowMs;
          }
          agent.x = p.x;
          agent.y = p.y;
          agent.activityLabel = 'Riding Shotgun with You';
          rig.group.visible = false;
          rig.group.position.set(agent.x / SCALE, 0, agent.y / SCALE);
          continue;
        } else if (companionInCarRef.current === id) {
          companionInCarRef.current = null;
          rig.group.visible = true;
          const exitX = p.x + Math.cos(p.angle + Math.PI / 2) * 38;
          const exitY = p.y + Math.sin(p.angle + Math.PI / 2) * 38;
          if (!isPositionBlocked(exitX, exitY, 12, isCheckpoint, false)) {
            agent.x = exitX;
            agent.y = exitY;
          } else {
            agent.x = p.x;
            agent.y = p.y;
          }
          agent.barkText =
            id === 'zoya'
              ? 'Okay we survived your driving—10/10 thriller movie, babe!'
              : 'Alright, I’m out. Lead the way!';
          agent.barkUntil = nowMs + 4500;
          agent.lastBarkAt = nowMs;
        } else if (!rig.group.visible) {
          rig.group.visible = true;
        }

        // End finished meetings cleanly
        if (agent.mode === 'meeting' && nowMs >= agent.meetingUntil) {
          agent.mode = 'roaming';
          agent.meetingPartnerId = null;
          agent.routineTimer = 4.5 + Math.random() * 5;
          agent.activityLabel = `Walking near ${getNearestLandmarkLabel(agent.x, agent.y)}`;
        }

        // Dynamic Police Chase Reactions when VCPD sirens scream past
        const chaseNearby = activeWantedLevel > 0 && dist < 245 && id !== 'marcus';
        if (
          chaseNearby &&
          agent.stunTimer <= 0 &&
          nowMs - agent.lastBarkAt > 8500 &&
          !isSpeakingNow
        ) {
          agent.barkText =
            id === 'zoya'
              ? 'Babe VCPD is on us!! Tap Distract Cops & I’ll handle them!'
              : id === 'aarav'
                ? 'WHOA!! VCPD police chase right here!! Look at those sirens!'
                : id === 'meera'
                  ? 'Watch out—police chase! Everybody clear the sidewalk!'
                  : id === 'elena'
                    ? 'Oh no—VCPD is right behind you! Stay away from the café!'
                    : 'Too much VCPD heat! Get that chase away from my garage!';
          agent.barkUntil = nowMs + 4800;
          agent.lastBarkAt = nowMs;
        } else if (
          dist < 115 &&
          agent.mode !== 'meeting' &&
          agent.mode !== 'emergency' &&
          nowMs - agent.lastBarkAt > 14000 &&
          !isSpeakingNow
        ) {
          agent.barkText = getAmbientBark(
            id,
            emotion,
            wState.weather,
            wState.cityEvent,
            currentCarName,
            showStingBoat
          );
          agent.barkUntil = nowMs + 5500;
          agent.lastBarkAt = nowMs;
        }

        // Handle NPC Car-Hit Knockback, Airborne Tumble & Recovery Physics
        if (agent.stunTimer > 0 || agent.airY > 0.01) {
          agent.stunTimer = Math.max(0, agent.stunTimer - dt);
          const drag = agent.airY > 0.02 ? Math.pow(0.45, dt) : Math.pow(0.06, dt);
          agent.knockVx *= drag;
          agent.knockVy *= drag;
          const stepX = agent.knockVx * dt;
          const stepY = agent.knockVy * dt;
          if (!isPositionBlocked(agent.x + stepX, agent.y, 14, isCheckpoint, false)) {
            agent.x += stepX;
          } else {
            agent.knockVx *= -0.35;
          }
          if (!isPositionBlocked(agent.x, agent.y + stepY, 14, isCheckpoint, false)) {
            agent.y += stepY;
          } else {
            agent.knockVy *= -0.35;
          }

          agent.velY -= 25 * dt;
          agent.airY += agent.velY * dt;
          if (agent.airY <= 0) {
            agent.airY = 0;
            if (Math.abs(agent.velY) > 2.2) {
              agent.velY = -agent.velY * 0.28;
            } else {
              agent.velY = 0;
            }
          }

          const recovering = agent.stunTimer < 0.6 && agent.airY < 0.05;
          const targetTiltX = recovering ? 0 : -Math.PI * 0.45;
          const targetTiltZ = recovering ? 0 : agent.tumbleDir * 0.34;
          rig.group.rotation.x = THREE.MathUtils.damp(
            rig.group.rotation.x,
            targetTiltX,
            recovering ? 7.5 : 12,
            dt
          );
          rig.group.rotation.z = THREE.MathUtils.damp(
            rig.group.rotation.z,
            targetTiltZ,
            recovering ? 7.5 : 12,
            dt
          );
          rig.leftArm.rotation.x = THREE.MathUtils.damp(
            rig.leftArm.rotation.x,
            recovering ? 0 : -2.1 + Math.sin(elapsed * 16) * 0.45,
            11,
            dt
          );
          rig.rightArm.rotation.x = THREE.MathUtils.damp(
            rig.rightArm.rotation.x,
            recovering ? 0 : -1.85 - Math.sin(elapsed * 16) * 0.45,
            11,
            dt
          );
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(
            rig.leftLeg.rotation.x,
            recovering ? 0 : 0.6,
            11,
            dt
          );
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(
            rig.rightLeg.rotation.x,
            recovering ? 0 : -0.45,
            11,
            dt
          );
          const groundLieOffset = recovering ? 0 : id === 'aarav' ? 0.2 : 0.28;
          rig.group.position.set(
            agent.x / SCALE,
            agent.airY + groundLieOffset,
            agent.y / SCALE
          );
          if (rig.ringMesh) {
            (rig.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
          }
          continue;
        }

        rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 9, dt);
        rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 9, dt);

        let isMoving = false;
        let isTreatingNow = false;

        if (isFollowingCompanion) {
          // Universal Crew Companion Follow AI: sticks right beside the player across Hack City
          const targetX =
            p.x - Math.cos(p.angle) * 42 + Math.cos(p.angle + Math.PI / 2) * 24;
          const targetY =
            p.y - Math.sin(p.angle) * 42 + Math.sin(p.angle + Math.PI / 2) * 24;
          const dx = targetX - agent.x;
          const dy = targetY - agent.y;
          const dFollow = Math.hypot(dx, dy);

          if (dFollow > 320) {
            // Instant catch-up if player teleported or sprinted far away
            agent.x = !isPositionBlocked(targetX, targetY, 12, false, false) ? targetX : p.x;
            agent.y = !isPositionBlocked(targetX, targetY, 12, false, false) ? targetY : p.y;
          } else if (dFollow > 22 && !isZoyaDancing) {
            isMoving = true;
            const followSpeed = dFollow > 125 ? 128 : 88;
            const step = Math.min(dFollow, followSpeed * dt);
            const nx = agent.x + (dx / dFollow) * step;
            const ny = agent.y + (dy / dFollow) * step;
            if (
              !isPositionBlocked(nx, ny, 10, false, false) &&
              !isCircleBlockedByAnyCar(nx, ny, 9, agent.x, agent.y)
            ) {
              agent.x = nx;
              agent.y = ny;
            } else {
              // Slide gently along X or Y around buildings and parked cars
              if (
                !isPositionBlocked(nx, agent.y, 10, false, false) &&
                !isCircleBlockedByAnyCar(nx, agent.y, 9, agent.x, agent.y)
              ) {
                agent.x = nx;
              }
              if (
                !isPositionBlocked(agent.x, ny, 10, false, false) &&
                !isCircleBlockedByAnyCar(agent.x, ny, 9, agent.x, agent.y)
              ) {
                agent.y = ny;
              }
            }
            agent.walkCycle += dt * (dFollow > 125 ? 10.5 : 8.2);
            const moveYaw = Math.atan2(dx, dy);
            let dRot = moveYaw - rig.group.rotation.y;
            while (dRot > Math.PI) dRot -= Math.PI * 2;
            while (dRot < -Math.PI) dRot += Math.PI * 2;
            rig.group.rotation.y += dRot * Math.min(1, dt * 8.5);
          } else {
            const lookAngle = Math.atan2(p.x - agent.x, p.y - agent.y);
            let dRot = lookAngle - rig.group.rotation.y;
            while (dRot > Math.PI) dRot -= Math.PI * 2;
            while (dRot < -Math.PI) dRot += Math.PI * 2;
            rig.group.rotation.y += dRot * Math.min(1, dt * 7);
          }
          if (!isZoyaDancing && !isZoyaDistracting) {
            agent.activityLabel =
              id === 'zoya'
                ? 'Following You · Ride-or-Die'
                : `Crew Companion · ${COMPANION_SKILLS[id].skillName}`;
          }
        } else if (agent.mode === 'meeting' && agent.meetingPartnerId) {
          // Face-to-Face Meeting Choreography: maintain ~42-unit spacing & face partner smoothly
          const partner = npcAgentsRef.current[agent.meetingPartnerId];
          const dx = partner.x - agent.x;
          const dy = partner.y - agent.y;
          const dPartner = Math.max(0.01, Math.hypot(dx, dy));

          if (dPartner < 34) {
            const backX = agent.x - (dx / dPartner) * 18 * dt;
            const backY = agent.y - (dy / dPartner) * 18 * dt;
            if (!isPositionBlocked(backX, backY, 13, isCheckpoint, false)) {
              agent.x = backX;
              agent.y = backY;
            }
          }
          const faceYaw = Math.atan2(dx, dy);
          let dRot = faceYaw - rig.group.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          rig.group.rotation.y += dRot * Math.min(1, dt * 7);
        } else if (agent.mode === 'emergency') {
          // Emergency AI: Dr. Meera treats injured victim; Inspector Arjun investigates crash site
          const distGoal = Math.hypot(agent.emergencyX - agent.x, agent.emergencyY - agent.y);
          if (distGoal > 46 && agent.pathQueue.length > 0) {
            const wp = agent.pathQueue[0];
            const dx = wp.x - agent.x;
            const dy = wp.y - agent.y;
            const dWp = Math.hypot(dx, dy);
            if (dWp < 18) {
              agent.pathQueue.shift();
            } else {
              isMoving = true;
              const emergSpeed = id === 'meera' ? 76 : 64;
              const step = Math.min(dWp, emergSpeed * dt);
              const nx = agent.x + (dx / dWp) * step;
              const ny = agent.y + (dy / dWp) * step;
              if (
                !isPositionBlocked(nx, ny, 12, false, false) &&
                !isCircleBlockedByAnyCar(nx, ny, 9, agent.x, agent.y)
              ) {
                agent.x = nx;
                agent.y = ny;
              } else if (
                !isPositionBlocked(nx, agent.y, 12, false, false) &&
                !isCircleBlockedByAnyCar(nx, agent.y, 9, agent.x, agent.y)
              ) {
                agent.x = nx;
              } else if (
                !isPositionBlocked(agent.x, ny, 12, false, false) &&
                !isCircleBlockedByAnyCar(agent.x, ny, 9, agent.x, agent.y)
              ) {
                agent.y = ny;
              } else {
                agent.pathQueue.shift();
              }
              agent.walkCycle += dt * 9.5;
              const moveYaw = Math.atan2(dx, dy);
              let dRot = moveYaw - rig.group.rotation.y;
              while (dRot > Math.PI) dRot -= Math.PI * 2;
              while (dRot < -Math.PI) dRot += Math.PI * 2;
              rig.group.rotation.y += dRot * Math.min(1, dt * 8);
            }
          } else {
            // Arrived at emergency site: treat or inspect for 2.6 seconds
            isTreatingNow = true;
            const lookYaw = Math.atan2(agent.emergencyX - agent.x, agent.emergencyY - agent.y);
            let dRot = lookYaw - rig.group.rotation.y;
            while (dRot > Math.PI) dRot -= Math.PI * 2;
            while (dRot < -Math.PI) dRot += Math.PI * 2;
            rig.group.rotation.y += dRot * Math.min(1, dt * 7);

            agent.emergencyTreatTimer += dt;
            if (agent.emergencyTreatTimer >= 2.6) {
              if (agent.emergencyKind === 'treat') {
                // Heal stunned citizen early if applicable
                if (agent.emergencyCitizenId) {
                  const victim = citizenList.find((c) => c.id === agent.emergencyCitizenId);
                  if (victim) {
                    victim.stunTimer = 0;
                    victim.panicTimer = 0;
                    victim.barkText = 'Thank you, Dr. Meera!! I feel much better!';
                    victim.barkUntil = nowMs + 4200;
                  }
                }
                triggerImpactBurst(agent.emergencyX, agent.emergencyY, false);
                agent.barkText = 'Vitals stabilized—you are going to be alright!';
                agent.barkUntil = nowMs + 4800;
                agent.lastBarkAt = nowMs;
                onNpcEmergencyActionRef.current?.({
                  npcId: 'meera',
                  kind: 'treat_victim',
                  summary: `Dr. Meera Nair rushed to ${getNearestLandmarkLabel(agent.emergencyX, agent.emergencyY)} and treated an accident victim.`,
                });
              } else {
                agent.barkText = 'Tire marks logged—dispatching evidence to VCPD.';
                agent.barkUntil = nowMs + 4800;
                agent.lastBarkAt = nowMs;
                onNpcEmergencyActionRef.current?.({
                  npcId: 'marcus',
                  kind: 'investigate_scene',
                  summary: `Inspector Arjun inspected the hit-and-run scene near ${getNearestLandmarkLabel(agent.emergencyX, agent.emergencyY)}.`,
                });
              }
              agent.mode = 'roaming';
              agent.emergencyKind = null;
              agent.emergencyCitizenId = null;
              agent.emergencyTreatTimer = 0;
              agent.pathQueue = [];
              agent.routineTimer = 5.0;
              agent.activityLabel = `Patrolling ${getNearestLandmarkLabel(agent.x, agent.y)}`;
            }
          }
        } else if (!playerClose) {
          // Autonomous City-Wide Sidewalk Roaming & Goal-Driven Social Visits
          if (agent.pathQueue.length > 0) {
            // If heading to meet another NPC, refresh final point softly if they moved
            if (agent.visitNpcId && agent.pathQueue.length === 1) {
              const targetNpc = npcAgentsRef.current[agent.visitNpcId];
              if (targetNpc) {
                agent.pathQueue[0] = { x: targetNpc.x, y: targetNpc.y };
              }
            }
            const wp = agent.pathQueue[0];
            const dx = wp.x - agent.x;
            const dy = wp.y - agent.y;
            const dWp = Math.hypot(dx, dy);

            if (dWp < 16) {
              agent.pathQueue.shift();
              if (agent.pathQueue.length === 0) {
                agent.visitNpcId = null;
                agent.routineTimer = 7.5 + Math.random() * 8;
                agent.activityLabel = `At ${agent.destinationLabel}`;
              }
            } else {
              isMoving = true;
              const npcSpeed =
                emotion === 'Panicked'
                  ? 62
                  : id === 'aarav'
                    ? 54
                    : isRain
                      ? 48
                      : 42;
              const step = Math.min(dWp, npcSpeed * dt);
              const nx = agent.x + (dx / dWp) * step;
              const ny = agent.y + (dy / dWp) * step;
              if (
                !isPositionBlocked(nx, ny, 12, false, false) &&
                !isCircleBlockedByAnyCar(nx, ny, 9, agent.x, agent.y)
              ) {
                agent.x = nx;
                agent.y = ny;
              } else if (
                !isPositionBlocked(nx, agent.y, 12, false, false) &&
                !isCircleBlockedByAnyCar(nx, agent.y, 9, agent.x, agent.y)
              ) {
                agent.x = nx;
              } else if (
                !isPositionBlocked(agent.x, ny, 12, false, false) &&
                !isCircleBlockedByAnyCar(agent.x, ny, 9, agent.x, agent.y)
              ) {
                agent.y = ny;
              } else {
                // Skip blocked node gracefully
                agent.pathQueue.shift();
              }
              agent.walkCycle += dt * (emotion === 'Panicked' ? 9.5 : 6.4);

              const moveYaw = Math.atan2(dx, dy);
              let dRot = moveYaw - rig.group.rotation.y;
              while (dRot > Math.PI) dRot -= Math.PI * 2;
              while (dRot < -Math.PI) dRot += Math.PI * 2;
              rig.group.rotation.y += dRot * Math.min(1, dt * 6.5);
            }
          } else {
            // Brief idle/local stroll until next autonomous city routine fires
            agent.routineTimer -= dt;
            if (agent.routineTimer <= 0) {
              const choice = pickAutonomousRoutine(
                id,
                wState.clockMinutes,
                wState.weather,
                wState.cityEvent,
                npcPosSnapshot,
                Math.random()
              );
              const computed = computeCityPath(
                agent.x,
                agent.y,
                choice.targetX,
                choice.targetY
              );
              agent.pathQueue = computed;
              agent.destinationLabel = choice.destinationLabel;
              agent.activityLabel = choice.activityLabel;
              agent.visitNpcId = choice.visitNpcId ?? null;
              agent.routineTimer = 14 + Math.random() * 10;
            } else if (Math.hypot(route.patrol[0].x - agent.x, route.patrol[0].y - agent.y) < 120) {
              // Gentle local patrol when hanging out near home landmark
              const targetPt = route.patrol[agent.waypointIdx % route.patrol.length];
              const dx = targetPt.x - agent.x;
              const dy = targetPt.y - agent.y;
              const dTarget = Math.hypot(dx, dy);
              if (dTarget > 6) {
                isMoving = true;
                const step = Math.min(dTarget, 28 * dt);
                agent.x += (dx / dTarget) * step;
                agent.y += (dy / dTarget) * step;
                agent.walkCycle += dt * 5.2;
                const moveYaw = Math.atan2(dx, dy);
                let dRot = moveYaw - rig.group.rotation.y;
                while (dRot > Math.PI) dRot -= Math.PI * 2;
                while (dRot < -Math.PI) dRot += Math.PI * 2;
                rig.group.rotation.y += dRot * Math.min(1, dt * 6);
              } else {
                agent.waitTimer -= dt;
                if (agent.waitTimer <= 0) {
                  agent.waypointIdx = (agent.waypointIdx + 1) % route.patrol.length;
                  agent.waitTimer = 3.0;
                }
              }
            }
          }
        } else {
          // Turn body smoothly to face nearby player
          const lookAngle = Math.atan2(p.x - agent.x, p.y - agent.y);
          let dRot = lookAngle - rig.group.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          rig.group.rotation.y += dRot * Math.min(1, dt * 6.5);
        }

        rig.group.position.set(agent.x / SCALE, 0, agent.y / SCALE);

        // Articulated Legs
        if (isMoving) {
          const swing = Math.sin(agent.walkCycle) * 0.45;
          rig.leftLeg.rotation.x = swing;
          rig.rightLeg.rotation.x = -swing;
          rig.torso.position.y = 0.84 + Math.abs(Math.cos(agent.walkCycle)) * 0.04;
        } else {
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 8, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 8, dt);
          const breathSpeed = emotion === 'Panicked' ? 6.5 : emotion === 'Angry' ? 4.2 : 2.2;
          rig.torso.position.y = 0.84 + Math.sin(elapsed * breathSpeed + agent.x) * 0.028;
        }

        // Expressive Emotion, Conversation, Emergency & Weather Body Language
        let targetLeftArmX = isMoving ? -Math.sin(agent.walkCycle) * 0.35 : 0;
        let targetLeftArmZ = 0;
        let targetRightArmX = isMoving ? Math.sin(agent.walkCycle) * 0.35 : 0;
        let targetRightArmZ = 0;
        let targetTorsoX = 0;
        let targetHeadX = 0;
        let targetHeadY = 0;
        let targetHeadZ = 0;

        const isWeatherReactingNow = weatherReactUntilRef.current > nowMs;

        if (isZoyaDancing) {
          // Lively 3D Neon Street Dance animation
          const beat = elapsed * 10.5;
          rig.torso.position.y = 0.84 + Math.abs(Math.sin(beat)) * 0.14;
          rig.torso.rotation.y = Math.sin(beat * 0.5) * 0.34;
          targetLeftArmX = -2.15 + Math.sin(beat) * 0.65;
          targetLeftArmZ = 0.45 + Math.cos(beat) * 0.25;
          targetRightArmX = -2.15 - Math.sin(beat) * 0.65;
          targetRightArmZ = -0.45 - Math.cos(beat) * 0.25;
          rig.leftLeg.rotation.x = Math.sin(beat) * 0.32;
          rig.rightLeg.rotation.x = -Math.sin(beat) * 0.32;
          targetHeadZ = Math.sin(beat * 0.5) * 0.22;
          targetHeadX = Math.abs(Math.sin(beat)) * 0.14;
        } else if (isZoyaDistracting) {
          // Dramatic overhead waving to pull VCPD off the player's tail
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 8, dt);
          targetLeftArmX = -2.65 + Math.sin(elapsed * 12) * 0.38;
          targetRightArmX = -2.65 - Math.sin(elapsed * 12) * 0.38;
          targetLeftArmZ = 0.35;
          targetRightArmZ = -0.35;
          targetHeadY = Math.sin(elapsed * 7) * 0.4;
        } else if (isTreatingNow) {
          // Leaning forward administering medical care or examining scene
          targetTorsoX = 0.32;
          targetLeftArmX = -0.95 + Math.sin(elapsed * 5.2) * 0.14;
          targetRightArmX = -1.05 - Math.sin(elapsed * 5.2) * 0.14;
          targetHeadX = 0.25;
        } else if (agent.mode === 'meeting') {
          // Animated face-to-face conversation gestures (active speaker vs attentive listener)
          if (isSpeakingNow) {
            targetRightArmX = -0.88 + Math.sin(elapsed * 6.5 + agent.x) * 0.28;
            targetRightArmZ = -0.18;
            targetLeftArmX = -0.46 + Math.cos(elapsed * 5.2) * 0.16;
            targetHeadX = Math.sin(elapsed * 4.5) * 0.12;
            targetHeadY = Math.sin(elapsed * 2.8) * 0.14;
          } else {
            targetRightArmX = -0.25;
            targetLeftArmX = -0.28;
            targetHeadX = Math.sin(elapsed * 3.1) * 0.11; // attentive nodding
            targetHeadZ = 0.08;
          }
        } else if (chaseNearby) {
          // Reacting to nearby VCPD police chase
          targetRightArmX = id === 'aarav' ? -1.9 + Math.sin(elapsed * 9) * 0.25 : -1.2;
          targetLeftArmX = -1.1;
          targetHeadY = Math.sin(elapsed * 6) * 0.38;
        } else if (emotion === 'Friendly') {
          if (playerClose) {
            targetRightArmX = -2.35;
            targetRightArmZ = -0.35 + Math.sin(elapsed * 7.5) * 0.25;
            targetHeadX = Math.sin(elapsed * 4.0) * 0.14;
          } else {
            targetHeadX = Math.sin(elapsed * 1.8) * 0.05;
          }
        } else if (emotion === 'Suspicious') {
          targetLeftArmX = -0.82;
          targetLeftArmZ = 0.45;
          targetRightArmX = -0.82;
          targetRightArmZ = -0.45;
          targetHeadZ = 0.16;
          targetHeadY = Math.sin(elapsed * 1.6) * 0.22;
        } else if (emotion === 'Angry') {
          targetTorsoX = 0.12;
          targetRightArmX = -1.35 + Math.sin(elapsed * 9.5) * 0.35;
          targetLeftArmX = -0.45;
          targetHeadY = Math.sin(elapsed * 8.0) * 0.26;
        } else if (emotion === 'Panicked') {
          targetLeftArmX = -1.15 + Math.sin(elapsed * 8) * 0.1;
          targetRightArmX = -1.15 - Math.sin(elapsed * 8) * 0.1;
          targetLeftArmZ = -0.22;
          targetRightArmZ = 0.22;
          targetHeadY = Math.sin(elapsed * 6.5) * 0.52;
        } else {
          if (id === 'marco') {
            targetRightArmX = -0.42 + Math.sin(elapsed * 2.6) * 0.14;
          } else if (id === 'elena') {
            targetRightArmX = -0.58 + Math.sin(elapsed * 1.8) * 0.06;
          } else if (id === 'marcus') {
            targetLeftArmX = -0.25;
            targetHeadY = Math.sin(elapsed * 1.2) * 0.28;
          } else if (id === 'meera') {
            targetRightArmX = -0.34 + Math.sin(elapsed * 1.6) * 0.08;
            targetHeadY = Math.sin(elapsed * 1.1) * 0.16;
          } else if (id === 'aarav') {
            targetRightArmX = -0.78 + Math.sin(elapsed * 4.2) * 0.12;
            targetLeftArmX = -0.72 - Math.sin(elapsed * 4.2) * 0.1;
            targetHeadY = Math.sin(elapsed * 2.6) * 0.36;
          }
          if (isWeatherReactingNow) {
            if (isRain) {
              // Look up at the sudden storm and shield head with arm
              targetLeftArmX = -2.15;
              targetLeftArmZ = 0.25;
              targetHeadX = -0.34;
              targetHeadY = Math.sin(elapsed * 3.5 + agent.x) * 0.24;
            } else if (isHeat) {
              // Fan face / wipe brow reacting to sudden heatwave
              targetRightArmX = -1.75 + Math.sin(elapsed * 9.5) * 0.35;
              targetRightArmZ = -0.25;
              targetHeadX = 0.12;
            } else {
              // Glance up in relief at the newly cleared night sky
              targetHeadX = -0.32;
              targetHeadY = Math.sin(elapsed * 2.2 + agent.x) * 0.3;
              targetRightArmX = -0.35;
            }
          } else if (isRain && !playerClose && !isMoving) {
            targetLeftArmX = -1.85;
            targetHeadX = 0.12;
          } else if (isHeat && !playerClose && !isMoving) {
            targetRightArmX = -1.45 + Math.sin(elapsed * 6.5 + agent.x) * 0.22;
            targetRightArmZ = -0.18;
          }
        }

        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetLeftArmX, 8, dt);
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetLeftArmZ, 8, dt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRightArmX, 8, dt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, 8, dt);
        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targetTorsoX, 8, dt);
        if (!isZoyaDancing) {
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 8, dt);
        }
        rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, targetHeadX, 9, dt);
        rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, targetHeadY, 9, dt);
        rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, targetHeadZ, 9, dt);

        if (rig.ringMesh) {
          const ringMat = rig.ringMesh.material as THREE.MeshBasicMaterial;
          if (isZoyaDancing || isFollowingCompanion) {
            ringMat.color.setHex(id === 'zoya' ? 0xfb7185 : 0x34d399);
          } else if (agent.mode === 'meeting') {
            ringMat.color.setHex(0xe879f9);
          } else if (agent.mode === 'emergency') {
            ringMat.color.setHex(id === 'meera' ? 0x10b981 : 0x3b82f6);
          } else {
            ringMat.color.setHex(EMOTION_RING_HEX[emotion]);
          }
          const pulseRate =
            agent.mode === 'meeting' || emotion === 'Panicked' || emotion === 'Angry'
              ? 8.5
              : 5.5;
          const s =
            dist < 120 || agent.mode === 'meeting' || agent.mode === 'emergency'
              ? 1.26 + Math.sin(elapsed * pulseRate) * 0.1
              : 1;
          rig.ringMesh.scale.set(s, s, 1);
        }
      }

      // 2a-ii. Render glowing 3D Gossip & Fact-Check Beam between any actively meeting NPCs
      let beamActive = false;
      for (const id of NPC_ORDER) {
        const a = npcAgentsRef.current[id];
        if (a.mode === 'meeting' && a.meetingPartnerId) {
          const b = npcAgentsRef.current[a.meetingPartnerId];
          const ax = a.x / SCALE;
          const az = a.y / SCALE;
          const bx = b.x / SCALE;
          const bz = b.y / SCALE;
          const beamLen = Math.max(0.2, Math.hypot(bx - ax, bz - az));
          const midX = (ax + bx) / 2;
          const midZ = (az + bz) / 2;
          const beamY = 1.65 + Math.sin(elapsed * 4.2) * 0.08;
          gossipBeamMesh.visible = true;
          gossipBeamMesh.position.set(midX, beamY, midZ);
          gossipBeamMesh.scale.set(1, 1, beamLen);
          gossipBeamMesh.lookAt(bx, beamY, bz);
          gossipBeamMat.opacity = 0.45 + Math.sin(elapsed * 7.5) * 0.25;

          const orbT = 0.5 + Math.sin(elapsed * 3.8) * 0.36;
          gossipOrbMesh.visible = true;
          gossipOrbMesh.position.set(
            ax + (bx - ax) * orbT,
            beamY,
            az + (bz - az) * orbT
          );
          gossipOrbMesh.scale.setScalar(0.85 + Math.sin(elapsed * 8) * 0.2);
          beamActive = true;
          break;
        }
      }
      if (!beamActive) {
        gossipBeamMesh.visible = false;
        gossipOrbMesh.visible = false;
      }

      // 2b. Animate 8 Ambient Hack City Sidewalk/Crosswalk Citizens (Patrol + Car-Hit Tumble & Panic)
      for (const cit of citizenList) {
        if (cit.stunTimer > 0 || cit.airY > 0.01) {
          cit.stunTimer = Math.max(0, cit.stunTimer - dt);
          const drag = cit.airY > 0.02 ? Math.pow(0.45, dt) : Math.pow(0.06, dt);
          cit.knockVx *= drag;
          cit.knockVy *= drag;
          const stepX = cit.knockVx * dt;
          const stepY = cit.knockVy * dt;
          if (!isPositionBlocked(cit.x + stepX, cit.y, 13, isCheckpoint, false)) {
            cit.x += stepX;
          } else {
            cit.knockVx *= -0.35;
          }
          if (!isPositionBlocked(cit.x, cit.y + stepY, 13, isCheckpoint, false)) {
            cit.y += stepY;
          } else {
            cit.knockVy *= -0.35;
          }

          cit.velY -= 25 * dt;
          cit.airY += cit.velY * dt;
          if (cit.airY <= 0) {
            cit.airY = 0;
            if (Math.abs(cit.velY) > 2.2) {
              cit.velY = -cit.velY * 0.28;
            } else {
              cit.velY = 0;
            }
          }

          const recovering = cit.stunTimer < 0.55 && cit.airY < 0.05;
          cit.rig.group.rotation.x = THREE.MathUtils.damp(
            cit.rig.group.rotation.x,
            recovering ? 0 : -Math.PI * 0.45,
            recovering ? 8 : 13,
            dt
          );
          cit.rig.group.rotation.z = THREE.MathUtils.damp(
            cit.rig.group.rotation.z,
            recovering ? 0 : cit.tumbleDir * 0.36,
            recovering ? 8 : 13,
            dt
          );
          cit.rig.leftArm.rotation.x = THREE.MathUtils.damp(
            cit.rig.leftArm.rotation.x,
            recovering ? 0 : -2.1 + Math.sin(elapsed * 18) * 0.45,
            12,
            dt
          );
          cit.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            cit.rig.rightArm.rotation.x,
            recovering ? 0 : -1.85 - Math.sin(elapsed * 18) * 0.45,
            12,
            dt
          );
          cit.rig.leftLeg.rotation.x = THREE.MathUtils.damp(
            cit.rig.leftLeg.rotation.x,
            recovering ? 0 : 0.65,
            12,
            dt
          );
          cit.rig.rightLeg.rotation.x = THREE.MathUtils.damp(
            cit.rig.rightLeg.rotation.x,
            recovering ? 0 : -0.45,
            12,
            dt
          );
          cit.rig.group.position.set(
            cit.x / SCALE,
            cit.airY + (recovering ? 0 : 0.28),
            cit.y / SCALE
          );
          continue;
        }

        cit.rig.group.rotation.x = THREE.MathUtils.damp(cit.rig.group.rotation.x, 0, 10, dt);
        cit.rig.group.rotation.z = THREE.MathUtils.damp(cit.rig.group.rotation.z, 0, 10, dt);
        if (cit.panicTimer > 0) cit.panicTimer = Math.max(0, cit.panicTimer - dt);

        const targetPt = cit.route[cit.waypointIdx % cit.route.length];
        const dx = targetPt.x - cit.x;
        const dy = targetPt.y - cit.y;
        const dTarget = Math.hypot(dx, dy);

        if (dTarget > 8) {
          const moveSpd = cit.panicTimer > 0 ? cit.speed * 2.2 : cit.speed;
          const step = Math.min(dTarget, moveSpd * dt);
          const nx = cit.x + (dx / dTarget) * step;
          const ny = cit.y + (dy / dTarget) * step;
          if (
            !isPositionBlocked(nx, ny, 12, isCheckpoint, false) &&
            !isCircleBlockedByAnyCar(nx, ny, 9, cit.x, cit.y)
          ) {
            cit.x = nx;
            cit.y = ny;
          } else if (
            !isPositionBlocked(nx, cit.y, 12, isCheckpoint, false) &&
            !isCircleBlockedByAnyCar(nx, cit.y, 9, cit.x, cit.y)
          ) {
            cit.x = nx;
          } else if (
            !isPositionBlocked(cit.x, ny, 12, isCheckpoint, false) &&
            !isCircleBlockedByAnyCar(cit.x, ny, 9, cit.x, cit.y)
          ) {
            cit.y = ny;
          } else {
            cit.waypointIdx = (cit.waypointIdx + 1) % cit.route.length;
          }
          cit.walkCycle += dt * (cit.panicTimer > 0 ? 11.5 : 6.2);

          const moveYaw = Math.atan2(dx, dy);
          let dRot = moveYaw - cit.rig.group.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          cit.rig.group.rotation.y += dRot * Math.min(1, dt * 7);

          const swing = Math.sin(cit.walkCycle) * (cit.panicTimer > 0 ? 0.65 : 0.45);
          cit.rig.leftLeg.rotation.x = swing;
          cit.rig.rightLeg.rotation.x = -swing;
          cit.rig.leftArm.rotation.x = cit.panicTimer > 0 ? -1.4 : -swing * 0.7;
          cit.rig.rightArm.rotation.x = cit.panicTimer > 0 ? -1.4 : swing * 0.7;
          cit.rig.torso.position.y = 0.84 + Math.abs(Math.cos(cit.walkCycle)) * 0.04;
        } else {
          cit.waypointIdx = (cit.waypointIdx + 1) % cit.route.length;
        }

        cit.rig.group.position.set(cit.x / SCALE, 0, cit.y / SCALE);
      }

      // 3. Animate Ambient 3D Traffic & Police Cruisers (Safely yield to player & characters)
      for (const car of trafficList) {
        const speedMult = car.isPolice && (isHeist || isCheckpoint) ? 1.55 : 1;
        if (car.brakeTimer > 0) {
          car.brakeTimer = Math.max(0, car.brakeTimer - dt);
        }

        const dirLen = Math.max(1, Math.hypot(car.vx, car.vy));
        const dirX = car.vx / dirLen;
        const dirY = car.vy / dirLen;

        const toPlayerX = p.x - car.x;
        const toPlayerY = p.y - car.y;
        const distToPlayer = Math.hypot(toPlayerX, toPlayerY);
        const playerAheadDot = toPlayerX * dirX + toPlayerY * dirY;
        const playerLateralDist = Math.abs(toPlayerX * -dirY + toPlayerY * dirX);

        // Brake cleanly for the player (whether on foot or driving) so traffic never hits them
        let blockedByPersonOrCar =
          distToPlayer < 46 ||
          (distToPlayer < 84 && playerAheadDot > 0 && playerLateralDist < 36);

        // Also yield for any named NPC or street citizen directly ahead in the lane
        if (!blockedByPersonOrCar) {
          for (const id of NPC_ORDER) {
            if (companionInCarRef.current === id) continue;
            const agent = npcAgentsRef.current[id];
            const dx = agent.x - car.x;
            const dy = agent.y - car.y;
            const d = Math.hypot(dx, dy);
            if (
              d < 40 ||
              (d < 68 && dx * dirX + dy * dirY > 0 && Math.abs(dx * -dirY + dy * dirX) < 30)
            ) {
              blockedByPersonOrCar = true;
              break;
            }
          }
        }
        if (!blockedByPersonOrCar) {
          for (const cit of citizenList) {
            const dx = cit.x - car.x;
            const dy = cit.y - car.y;
            const d = Math.hypot(dx, dy);
            if (
              d < 38 ||
              (d < 64 && dx * dirX + dy * dirY > 0 && Math.abs(dx * -dirY + dy * dirX) < 28)
            ) {
              blockedByPersonOrCar = true;
              break;
            }
          }
        }
        // Intelligent AI traffic drivers also yield for any parked car, police cruiser, or other traffic car ahead
        if (!blockedByPersonOrCar) {
          const trafficAngle = Math.atan2(car.vy, car.vx);
          const probeX = car.x + dirX * 14;
          const probeY = car.y + dirY * 14;
          const vehCheck = findBlockingVehicleForCar(
            probeX,
            probeY,
            trafficAngle,
            car.x,
            car.y,
            { ignoreTraffic: car, pad: 3 }
          );
          if (vehCheck.blocked) {
            blockedByPersonOrCar = true;
          }
        }

        if (car.brakeTimer <= 0 && !blockedByPersonOrCar) {
          const nextTx = car.x + car.vx * speedMult * dt;
          const nextTy = car.y + car.vy * speedMult * dt;
          const trafficAngle = Math.atan2(car.vy, car.vx);
          const stepCheck = findBlockingVehicleForCar(
            nextTx,
            nextTy,
            trafficAngle,
            car.x,
            car.y,
            { ignoreTraffic: car, pad: 1 }
          );
          if (!stepCheck.blocked) {
            car.x = nextTx;
            car.y = nextTy;
            for (const wheel of car.rig.wheels) {
              wheel.rotation.x += 12 * speedMult * dt;
            }
          }
        }

        if (car.x > WORLD_WIDTH + 80) car.x = -80;
        if (car.x < -80) car.x = WORLD_WIDTH + 80;
        if (car.y > WATER_RECT.y - 20) car.y = -60;
        if (car.y < -80) car.y = WATER_RECT.y - 30;

        car.rig.group.position.set(car.x / SCALE, 0, car.y / SCALE);

        if (car.isPolice && car.rig.sirenRed && car.rig.sirenBlue) {
          const active = isHeist || isCheckpoint;
          const flash = Math.floor(elapsed * 10) % 2 === 0;
          (car.rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity =
            active ? (flash ? 3.5 : 0.2) : 0.15;
          (car.rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity =
            active ? (flash ? 0.2 : 3.5) : 0.15;
        }
      }

      // 3b. Animate Active 3D Impact Bursts
      for (const b of impactBursts) {
        if (!b.active) continue;
        b.age += dt;
        const t = b.age / 0.48;
        if (t >= 1) {
          b.active = false;
          b.rig.group.visible = false;
          continue;
        }
        const easeOut = 1 - (1 - t) * (1 - t);
        b.rig.ring.scale.setScalar(0.55 + easeOut * 3.1);
        b.rig.ringMat.opacity = (1 - t) * 0.9;
        b.rig.sparkMat.opacity = (1 - t) * 0.96;
        for (const sp of b.rig.sparks) {
          const dist = easeOut * 2.6;
          const yArc = Math.max(0.1, 0.9 + sp.dirY * dist * 1.4 - t * t * 2.3);
          sp.mesh.position.set(sp.dirX * dist, yArc, sp.dirZ * dist);
          sp.mesh.rotation.x += dt * 12;
          sp.mesh.rotation.y += dt * 10;
        }
      }

      // 3c. VCPD Police Pursuit Cruisers (2-5 Stars): Active Chase, Alley Stealth, Arrest & Evasion
      const targetPoliceCount = isLockedUp
        ? 0
        : wantedLevel >= 4
          ? 4
          : wantedLevel === 3
            ? 3
            : wantedLevel === 2
              ? 2
              : 0;

      // Toggle glowing teal alley hideout rings when player has Police Heat
      for (let i = 0; i < alleyRingMeshes.length; i++) {
        const ring = alleyRingMeshes[i];
        ring.visible = wantedLevel > 0 && !isLockedUp;
        if (ring.visible) {
          const pulse = 1 + Math.sin(elapsed * 3.2 + i) * 0.09;
          ring.scale.set(pulse, pulse, 1);
        }
      }

      let minCopDist = Infinity;
      for (let i = 0; i < pursuitList.length; i++) {
        const cop = pursuitList[i];
        const shouldBeActive = i < targetPoliceCount;
        if (shouldBeActive && !cop.active) {
          spawnPursuitUnitNearPlayer(cop, i);
        } else if (!shouldBeActive && cop.active) {
          cop.active = false;
          cop.speed = 0;
          cop.rig.group.visible = false;
        }
        if (!cop.active) continue;

        const dx = p.x - cop.x;
        const dy = p.y - cop.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minCopDist) minCopDist = dist;

        // Steer aggressively toward player (with spread flanking across up to 4 cruisers)
        const flankSign = i === 0 ? 0 : i % 2 === 1 ? 1 : -1;
        const flankAngle = dist > 95 ? flankSign * (0.2 + Math.floor(i / 2) * 0.14) : 0;
        const desiredAngle = Math.atan2(dy, dx) + flankAngle;
        let aDiff = desiredAngle - cop.angle;
        while (aDiff > Math.PI) aDiff -= Math.PI * 2;
        while (aDiff < -Math.PI) aDiff += Math.PI * 2;
        cop.angle += Math.sign(aDiff) * Math.min(Math.abs(aDiff), 3.25 * dt);

        const maxCopSpeed =
          wantedLevel >= 5
            ? 375
            : wantedLevel === 4
              ? 345
              : wantedLevel === 3
                ? 315
                : wantedLevel === 2
                  ? 280
                  : 245;
        const desiredSpeed = dist < 54 ? 0 : maxCopSpeed;
        cop.speed = THREE.MathUtils.damp(cop.speed, desiredSpeed, 3.8, dt);

        const stepX = Math.cos(cop.angle) * cop.speed * dt;
        const stepY = Math.sin(cop.angle) * cop.speed * dt;
        let movedAny = false;

        // Intelligent VCPD AI cruisers steer clear of NPCs and civilians so only the player can hit NPCs
        const isCopNearNpcOrCitizen = (tx: number, ty: number): boolean => {
          for (const id of NPC_ORDER) {
            if (companionInCarRef.current === id) continue;
            const agent = npcAgentsRef.current[id];
            const currD = Math.hypot(agent.x - cop.x, agent.y - cop.y);
            const nextD = Math.hypot(agent.x - tx, agent.y - ty);
            if (nextD < 40 && nextD < currD) return true;
          }
          for (const cit of citizenList) {
            const currD = Math.hypot(cit.x - cop.x, cit.y - cop.y);
            const nextD = Math.hypot(cit.x - tx, cit.y - ty);
            if (nextD < 38 && nextD < currD) return true;
          }
          return false;
        };

        if (
          !isPositionBlocked(cop.x + stepX, cop.y, 20, false, false) &&
          !isCopNearNpcOrCitizen(cop.x + stepX, cop.y) &&
          !findBlockingVehicleForCar(cop.x + stepX, cop.y, cop.angle, cop.x, cop.y, {
            ignoreCop: cop,
          }).blocked
        ) {
          cop.x += stepX;
          movedAny = true;
        }
        if (
          !isPositionBlocked(cop.x, cop.y + stepY, 20, false, false) &&
          !isCopNearNpcOrCitizen(cop.x, cop.y + stepY) &&
          !findBlockingVehicleForCar(cop.x, cop.y + stepY, cop.angle, cop.x, cop.y, {
            ignoreCop: cop,
          }).blocked
        ) {
          cop.y += stepY;
          movedAny = true;
        }

        if (!movedAny && dist > 60) {
          cop.stuckTimer += dt;
          // Slide perpendicular around corners/buildings/vehicles so police never get permanently wedged
          const sideA = cop.angle + (i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
          const sx = Math.cos(sideA) * 145 * dt;
          const sy = Math.sin(sideA) * 145 * dt;
          if (
            !isPositionBlocked(cop.x + sx, cop.y + sy, 20, false, false) &&
            !isCopNearNpcOrCitizen(cop.x + sx, cop.y + sy) &&
            !findBlockingVehicleForCar(cop.x + sx, cop.y + sy, cop.angle, cop.x, cop.y, {
              ignoreCop: cop,
            }).blocked
          ) {
            cop.x += sx;
            cop.y += sy;
          }
          if (cop.stuckTimer > 2.4 && dist > 260) {
            spawnPursuitUnitNearPlayer(cop, i);
          }
        } else {
          cop.stuckTimer = 0;
        }

        cop.rig.group.position.set(cop.x / SCALE, 0, cop.y / SCALE);
        cop.rig.group.rotation.y = Math.atan2(
          Math.cos(cop.angle),
          Math.sin(cop.angle)
        );
        for (const wheel of cop.rig.wheels) {
          wheel.rotation.x += (cop.speed / SCALE) * dt * 2.2;
        }
        if (cop.rig.sirenRed && cop.rig.sirenBlue) {
          const flash = Math.floor(elapsed * 12 + i) % 2 === 0;
          (cop.rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity =
            flash ? 4.2 : 0.2;
          (cop.rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity =
            flash ? 0.2 : 4.2;
        }
      }

      const activeCarForArrest = p.inVehicleId
        ? vehiclesRef.current.find((v) => v.id === p.inVehicleId) || null
        : null;
      const playerSpeedAbs = activeCarForArrest
        ? Math.abs(activeCarForArrest.speed)
        : 0;

      // Check if player is currently tucked inside one of the 5 Shadow Alley Hideouts
      let insideAlleyLabel: string | null = null;
      for (let i = 0; i < ALLEY_HIDEOUTS.length; i++) {
        const alley = ALLEY_HIDEOUTS[i];
        if (Math.hypot(alley.x - p.x, alley.y - p.y) < 88) {
          insideAlleyLabel = alley.label;
          break;
        }
      }

      // Procedural VCPD Police Siren pulse only when pursuit cruisers are actively chasing nearby
      if (targetPoliceCount > 0 && !isLockedUp && minCopDist < 540) {
        const sirenIntervalMs = wantedLevel >= 3 ? 780 : 920;
        if (nowMs - lastSirenAtRef.current > sirenIntervalMs) {
          lastSirenAtRef.current = nowMs;
          const proxBoost = minCopDist < 320 ? 1.15 : 0.85;
          playPoliceSirenPulse(
            sirenToneFlipRef.current,
            proxBoost * (0.7 + wantedLevel * 0.08)
          );
          sirenToneFlipRef.current = !sirenToneFlipRef.current;
        }
      }

      if (wantedLevel === 1 && !isLockedUp) {
        // 1-Star warning heat cools down smoothly without spawning chase cruisers
        arrestProgressRef.current = 0;
        evadeTimerRef.current += dt;
        if (evadeTimerRef.current >= 12) {
          evadeTimerRef.current = 0;
          onEvadePoliceRef.current?.();
        }
      } else if (targetPoliceCount > 0 && !isLockedUp) {

        const canBustHere =
          minCopDist < 66 && (!activeCarForArrest || playerSpeedAbs < 85);

        if (canBustHere) {
          evadeTimerRef.current = 0;
          alleyHideTimerRef.current = 0;
          alleyHideLabelRef.current = null;
          const fillRate = activeCarForArrest ? 1 / 1.75 : 1 / 1.35;
          arrestProgressRef.current = Math.min(
            1,
            arrestProgressRef.current + dt * fillRate
          );
          if (arrestProgressRef.current >= 1) {
            // BUSTED! Lock player in VCPD Lockup Cell!
            arrestProgressRef.current = 0;
            evadeTimerRef.current = 0;
            alleyHideTimerRef.current = 0;
            alleyHideLabelRef.current = null;
            playLockupSlamSound();
            cameraShakeRef.current = 0.75;
            hitFlashUntilRef.current = nowMs + 480;

            if (activeCarForArrest) activeCarForArrest.speed = 0;
            p.inVehicleId = null;
            onVehicleChangeRef.current?.(null);
            p.x = LOCKUP_POS.x;
            p.y = LOCKUP_POS.y;
            p.angle = Math.PI;
            p.knockVx = 0;
            p.knockVy = 0;
            p.airY = 0;
            p.velY = 0;
            p.stunTimer = 0;
            waypointRef.current = null;
            wasLockedUpRef.current = true;

            for (const cop of pursuitList) {
              cop.active = false;
              cop.speed = 0;
              cop.rig.group.visible = false;
            }
            onPlayerArrestedRef.current?.();
          }
        } else {
          arrestProgressRef.current = Math.max(
            0,
            arrestProgressRef.current - dt * 0.85
          );

          // Alley Hideout 20-second stealth cooldown clears ALL Wanted Stars!
          if (insideAlleyLabel && minCopDist > 145 && playerSpeedAbs < 85) {
            alleyHideLabelRef.current = insideAlleyLabel;
            alleyHideTimerRef.current += dt;
            if (alleyHideTimerRef.current >= ALLEY_HIDE_SECONDS) {
              alleyHideTimerRef.current = 0;
              alleyHideLabelRef.current = null;
              evadeTimerRef.current = 0;
              for (const cop of pursuitList) {
                cop.active = false;
                cop.speed = 0;
                cop.rig.group.visible = false;
              }
              onClearHeatRef.current?.('alley');
            }
          } else {
            alleyHideTimerRef.current = Math.max(
              0,
              alleyHideTimerRef.current - dt * 1.5
            );
            if (alleyHideTimerRef.current <= 0.05) {
              alleyHideLabelRef.current = null;
            }
          }

          if (minCopDist > 265) {
            evadeTimerRef.current += dt;
            if (evadeTimerRef.current >= 16) {
              evadeTimerRef.current = 0;
              onEvadePoliceRef.current?.();
            }
          } else {
            evadeTimerRef.current = 0;
          }
        }
      } else {
        arrestProgressRef.current = 0;
        evadeTimerRef.current = 0;
        alleyHideTimerRef.current = 0;
        alleyHideLabelRef.current = null;
      }

      // 4. Gentle 3D Palm Sway
      for (const pt of palmGroups) {
        pt.group.rotation.z = Math.sin(elapsed * 1.4 + pt.phase) * 0.035;
      }

      // 5. Smooth Third-Person GTA Chase Camera / Aerial Camera / Lockup Cell Camera
      const px3 = p.x / SCALE;
      const pz3 = p.y / SCALE;
      const activeCar = activeCarForArrest;

      // Dynamic FOV widening on boost/speed
      const speedRatio = activeCar
        ? Math.min(1, Math.abs(activeCar.speed) / activeCar.maxSpeed)
        : 0;
      const targetFov = 54 + speedRatio * 10;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
        camera.updateProjectionMatrix();
      }

      if (isLockedUp) {
        // Dramatic slow orbit outside the iron jail bars framing the detained player!
        const cellX = LOCKUP_POS.x / SCALE;
        const cellZ = LOCKUP_POS.y / SCALE;
        const orbitA = Math.PI + Math.sin(elapsed * 0.45) * 0.42;
        _camDesired.set(
          cellX + Math.cos(orbitA) * 11.2,
          4.9,
          cellZ + Math.sin(orbitA) * 11.2
        );
        _camTarget.set(cellX, 1.85, cellZ);
      } else if (cameraCtrlRef.current.mode === 'aerial') {
        const d = cameraCtrlRef.current.distance * 1.65;
        _camDesired.set(
          px3 + Math.sin(cameraCtrlRef.current.yawOffset) * d * 0.65,
          d * 1.25,
          pz3 + Math.cos(cameraCtrlRef.current.yawOffset) * d * 0.65
        );
        _camTarget.set(px3, 0.8, pz3);
      } else {
        // Chase cam behind vehicle when driving, or smoothly orbiting behind player on foot
        const baseYaw = activeCar
          ? Math.atan2(-Math.cos(activeCar.angle), -Math.sin(activeCar.angle))
          : cameraCtrlRef.current.yawOffset;
        const dist =
          cameraCtrlRef.current.distance + (activeCar ? 2.5 + speedRatio * 2.2 : 0);
        const height = activeCar ? 6.4 : 7.6;

        _camDesired.set(
          px3 + Math.sin(baseYaw) * dist,
          height,
          pz3 + Math.cos(baseYaw) * dist
        );
        _camTarget.set(px3, activeCar ? 1.2 : 1.7, pz3);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 6.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 6.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 6.5, dt);

      if (cameraShakeRef.current > 0.01) {
        const s = cameraShakeRef.current * 0.55;
        camera.position.x += Math.sin(elapsed * 62) * s;
        camera.position.y += Math.cos(elapsed * 74) * s * 0.7;
        cameraShakeRef.current = Math.max(0, cameraShakeRef.current - dt * 2.4);
      }

      camera.lookAt(_camTarget);

      // 6. Animate 3D Falling Neon Rain Volume around Player
      rainLines.visible = isRain;
      if (isRain) {
        rainLines.position.set(px3, 0, pz3);
        const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const fall = dt * 36;
        for (let i = 0; i < RAIN_COUNT; i++) {
          let yTop = arr[i * 6 + 1] - fall;
          if (yTop < 0) yTop = 26 + Math.random() * 4;
          arr[i * 6 + 1] = yTop;
          arr[i * 6 + 4] = yTop - 1.45;
        }
        posAttr.needsUpdate = true;
      }

      // Animate 3D Active Side-Quest Beacon & Glowing Directional Waypoint Arrow around Player
      const liveQuest = activeQuestRef.current;
      if (liveQuest && liveQuest.status === 'active') {
        questBeacon.group.visible = true;
        questBeacon.group.position.set(
          liveQuest.targetX / SCALE,
          0,
          liveQuest.targetY / SCALE
        );
        questBeacon.crystal.rotation.y = elapsed * 2.4;
        questBeacon.crystal.position.y = 2.6 + Math.sin(elapsed * 3.2) * 0.35;
        const qPulse = 1 + Math.sin(elapsed * 5) * 0.14;
        questBeacon.ring.scale.set(qPulse, qPulse, 1);

        const qdx = liveQuest.targetX - p.x;
        const qdy = liveQuest.targetY - p.y;
        const qDist = Math.hypot(qdx, qdy);
        if (!isLockedUp && qDist > 68) {
          waypointArrow.group.visible = true;
          waypointArrow.group.position.set(px3, 0, pz3);
          const arrowScale = activeCar ? 1.24 : 0.84;
          waypointArrow.group.scale.set(arrowScale, 1, arrowScale);
          waypointArrow.pointerPivot.rotation.y = Math.atan2(qdx, qdy);
          const arrowHex =
            liveQuest.questType === 'finale'
              ? 0xfbbf24
              : liveQuest.questType === 'street_race' ||
                  liveQuest.questType === 'getaway'
                ? 0xf59e0b
                : 0x22d3ee;
          waypointArrow.setColor(arrowHex);
          waypointArrow.arrowMat.emissiveIntensity =
            1.7 + Math.sin(elapsed * 5.6) * 0.55;
          waypointArrow.glowMat.opacity =
            0.26 + Math.sin(elapsed * 5.6) * 0.1;
        } else {
          waypointArrow.group.visible = false;
        }
      } else {
        questBeacon.group.visible = false;
        waypointArrow.group.visible = false;
      }

      renderer.render(scene, camera);

      // Update Corner Radar Minimap
      if (radarRef.current) {
        drawRadarOverlay(
          radarRef.current,
          p.x,
          p.y,
          p.angle,
          isHeist,
          showStingBoat,
          liveQuest && liveQuest.status === 'active'
            ? { x: liveQuest.targetX, y: liveQuest.targetY }
            : null,
          vehiclesRef.current,
          npcAgentsRef.current,
          pursuitList,
          wantedLevel > 0 && !isLockedUp,
          Math.floor(elapsed * 8) % 2 === 0
        );
      }

      // Update React HUD & Projected 3D NPC Nameplates + Floating Speech Bubbles at ~15 Hz
      hudTimer += dt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;

        const rect = canvas.getBoundingClientRect();
        const labels = {} as Record<NpcId, ProjectedNpcLabel>;
        for (const id of NPC_ORDER) {
          const agent = npcAgentsRef.current[id];
          _projVec.set(agent.x / SCALE, id === 'aarav' ? 2.15 : 2.62, agent.y / SCALE);
          _projVec.project(camera);
          const inFront = _projVec.z < 1;
          const sx = (_projVec.x * 0.5 + 0.5) * rect.width;
          const sy = (-_projVec.y * 0.5 + 0.5) * rect.height;
          const onScreen =
            inFront &&
            sx > -40 &&
            sx < rect.width + 40 &&
            sy > 10 &&
            sy < rect.height - 20;

          const activeSpeech = speechBubblesRef.current[id];
          const bubbleText =
            activeSpeech && activeSpeech.expiresAt > nowMs
              ? activeSpeech.text
              : agent.barkText && agent.barkUntil > nowMs
                ? agent.barkText
                : null;

          labels[id] = {
            id,
            x: sx,
            y: sy,
            visible: onScreen,
            bubbleText,
            activityLabel: agent.activityLabel || null,
            inMeeting: agent.mode === 'meeting',
          };
        }

        const citizenBarks: ProjectedCitizenBark[] = [];
        for (const cit of citizenList) {
          if (cit.barkText && cit.barkUntil > nowMs) {
            _projVec.set(cit.x / SCALE, 2.35 + cit.airY, cit.y / SCALE);
            _projVec.project(camera);
            const inFront = _projVec.z < 1;
            const sx = (_projVec.x * 0.5 + 0.5) * rect.width;
            const sy = (-_projVec.y * 0.5 + 0.5) * rect.height;
            if (
              inFront &&
              sx > 0 &&
              sx < rect.width &&
              sy > 20 &&
              sy < rect.height - 20
            ) {
              citizenBarks.push({
                id: cit.id,
                name: cit.name,
                x: sx,
                y: sy,
                text: cit.barkText,
              });
            }
          }
        }

        let nearbyNpcId: NpcId | null = null;
        let bestNpcDist = 125;
        for (const id of NPC_ORDER) {
          const agent = npcAgentsRef.current[id];
          const d = Math.hypot(agent.x - p.x, agent.y - p.y);
          if (d < bestNpcDist) {
            bestNpcDist = d;
            nearbyNpcId = id;
          }
        }

        const nearPier9Sting =
          showStingBoat &&
          Math.hypot(
            PIER9_INTERCEPT_POS.x - p.x,
            PIER9_INTERCEPT_POS.y - p.y
          ) < 145;

        const nearActiveQuest = Boolean(
          liveQuest &&
            liveQuest.status === 'active' &&
            Math.hypot(liveQuest.targetX - p.x, liveQuest.targetY - p.y) < 125
        );

        const nearVikramGarage =
          wantedLevel > 0 &&
          !isLockedUp &&
          Math.hypot(
            VIKRAM_GARAGE_RESPRAY_POS.x - p.x,
            VIKRAM_GARAGE_RESPRAY_POS.y - p.y
          ) < 195;

        let questSecondsLeft = 0;
        if (liveQuest && liveQuest.status === 'active' && liveQuest.expiresAt) {
          const remainingMs = liveQuest.expiresAt - nowMs;
          if (remainingMs <= 0) {
            questSecondsLeft = 0;
            if (expiredQuestIdRef.current !== liveQuest.id) {
              expiredQuestIdRef.current = liveQuest.id;
              onQuestExpiredRef.current?.(liveQuest.id);
            }
          } else {
            questSecondsLeft = Math.ceil(remainingMs / 1000);
          }
        }

        let nearbyVehicleName: string | null = null;
        if (!p.inVehicleId) {
          for (const v of vehiclesRef.current) {
            if (Math.hypot(v.x - p.x, v.y - p.y) < 72) {
              nearbyVehicleName = v.name;
              break;
            }
          }
        }

        const nextDistrict = getDistrictLabel(p.x, p.y);
        const speedMph = activeCar
          ? Math.round(Math.abs(activeCar.speed) * 0.24)
          : 0;
        const espressoSecondsLeft = espressoActive
          ? Math.max(0, Math.ceil((effects.espressoBoostUntil - nowMs) / 1000))
          : 0;
        const staminaSurgeSecondsLeft = staminaSurgeActive
          ? Math.max(
              0,
              Math.ceil((playerStateRef.current.staminaSurgeUntil - nowMs) / 1000)
            )
          : 0;

        if (
          Math.abs(
            Math.round(staminaLocalRef.current) - playerStateRef.current.stamina
          ) >= 2 ||
          (Math.round(staminaLocalRef.current) === 100 &&
            playerStateRef.current.stamina < 100) ||
          (Math.round(staminaLocalRef.current) === 0 &&
            playerStateRef.current.stamina > 0)
        ) {
          onSyncStaminaRef.current?.(staminaLocalRef.current);
        }

        if (nearbyNpcId && nearbyNpcId !== lastNearbyNpcId) {
          onFocusRef.current(nearbyNpcId);
        }
        lastNearbyNpcId = nearbyNpcId;

        const lockupSecondsLeft = isLockedUp
          ? Math.max(
              0,
              Math.ceil((playerStateRef.current.lockupUntil - nowMs) / 1000)
            )
          : 0;
        const evadeSecondsLeft =
          wantedLevel === 1 && !isLockedUp
            ? Math.max(1, Math.ceil(12 - evadeTimerRef.current))
            : evadeTimerRef.current > 0.25 && targetPoliceCount > 0
              ? Math.max(0, Math.ceil(16 - evadeTimerRef.current))
              : 0;
        const alleyHideSecondsLeft =
          alleyHideTimerRef.current > 0.15 && targetPoliceCount > 0
            ? Math.max(0, Math.ceil(ALLEY_HIDE_SECONDS - alleyHideTimerRef.current))
            : 0;

        const nearbyMeetingPartnerId =
          !isLockedUp &&
          nearbyNpcId &&
          npcAgentsRef.current[nearbyNpcId].mode === 'meeting'
            ? npcAgentsRef.current[nearbyNpcId].meetingPartnerId
            : null;

        setHud({
          nearbyNpcId: isLockedUp ? null : nearbyNpcId,
          nearbyMeetingPartnerId,
          nearbyVehicleName: isLockedUp ? null : nearbyVehicleName,
          inVehicleName: activeCar?.name ?? null,
          nearPier9Sting: isLockedUp ? false : nearPier9Sting,
          nearActiveQuest: isLockedUp ? false : nearActiveQuest,
          nearVikramGarage,
          espressoSecondsLeft,
          staminaSurgeSecondsLeft,
          districtName: isLockedUp ? 'VCPD Precinct Lockup' : nextDistrict,
          speedMph,
          cameraMode: cameraCtrlRef.current.mode,
          hitFlashActive: hitFlashUntilRef.current > nowMs,
          arrestPercent: Math.round(arrestProgressRef.current * 100),
          evadeSecondsLeft,
          alleyHideSecondsLeft,
          alleyHideLabel: alleyHideLabelRef.current,
          questSecondsLeft,
          activeQuestDistanceM:
            liveQuest && liveQuest.status === 'active'
              ? Math.max(
                  0,
                  Math.round(
                    Math.hypot(liveQuest.targetX - p.x, liveQuest.targetY - p.y) /
                      8
                  )
                )
              : 0,
          lockupSecondsLeft,
          activePoliceCount: targetPoliceCount,
          labels,
          citizenBarks,
        });
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      envTex.dispose();
      shadowTex.dispose();
      winTexCyan.dispose();
      winTexPink.dispose();
      winTexAmber.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const nearbyNpc = hud.nearbyNpcId ? NPC_PROFILES[hud.nearbyNpcId] : null;
  const nearbyRuntime = hud.nearbyNpcId ? npcs[hud.nearbyNpcId] : null;
  const nearbyEmotionStyle = nearbyRuntime
    ? EMOTION_STYLES[nearbyRuntime.emotion]
    : null;

  const dayNight = computeDayNightTheme(world.clockMinutes, world.weather);
  const isSunsetWindow =
    dayNight.phaseKey === 'sunset' || dayNight.phaseKey === 'dusk';

  const containerThemeVars = {
    '--hc-sky-top': dayNight.skyTop,
    '--hc-sky-mid': dayNight.skyMid,
    '--hc-sky-low': dayNight.skyLow,
    '--hc-sky-horizon': dayNight.skyHorizon,
    '--hc-horizon-glow': dayNight.horizonGlow,
    '--hc-veil-top': dayNight.lightingVeilTop,
    '--hc-veil-bottom': dayNight.lightingVeilBottom,
  } as CSSProperties;

  return (
    <main
      data-time-phase={dayNight.phaseKey}
      style={containerThemeVars}
      className="flex-1 min-w-0 h-full relative hack-city-sky overflow-hidden select-none"
    >
      {/* Dedicated Transparent WebGL Mount Container */}
      <div ref={mountRef} className="relative z-[1] w-full h-full cursor-crosshair" />

      {/* Atmospheric Theme Lighting Overlay (Neon Sunset <-> Deep Midnight) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] hack-city-lighting-veil"
      />

      {/* Brief Crimson Impact Vignette when Player is Hit by Oncoming Traffic */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[15] transition-opacity duration-300 ${
          hud.hitFlashActive ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          boxShadow: 'inset 0 0 110px 28px rgba(244, 63, 94, 0.52)',
        }}
      />

      {/* Graceful WebGL Fallback */}
      {webglLost && (
        <div className="absolute inset-0 z-30 hack-city-sky flex flex-col items-center justify-center p-6 text-center">
          <p className="font-display text-lg font-semibold text-white">
            3D WebGL Context Unavailable
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            Your browser temporarily paused WebGL. You can still talk to every
            NPC using the compact Chat panel on the right.
          </p>
        </div>
      )}

      {/* Projected 3D Floating NPC Nameplates & Comic Speech Bubbles (Semantic DOM) */}
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden z-10 ${
          dockOpen ? 'hidden lg:block' : ''
        }`}
      >
        {NPC_ORDER.map((id) => {
          const lbl = hud.labels[id];
          if (!lbl || !lbl.visible) return null;
          const prof = NPC_PROFILES[id];
          const rt = npcs[id];
          const emStyle = EMOTION_STYLES[rt.emotion];
          return (
            <div
              key={id}
              style={{
                transform: `translate(-50%, -100%) translate3d(${lbl.x}px, ${lbl.y}px, 0)`,
              }}
              className="absolute top-0 left-0 flex flex-col items-center gap-1 sm:gap-1.5"
            >
              {thinkingNpcId === id ? (
                <div className="px-2.5 py-1.5 rounded-xl bg-[#100D20]/96 border border-cyan-400/75 text-[10px] sm:text-[11px] font-medium text-cyan-200 shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                  <span>Thinking</span>
                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                    <span className="w-1 h-1 rounded-full bg-cyan-300 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1 h-1 rounded-full bg-cyan-300 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1 h-1 rounded-full bg-cyan-300 animate-bounce [animation-delay:300ms]" />
                  </span>
                </div>
              ) : (
                lbl.bubbleText && (
                  <div
                    className={`max-w-[156px] sm:max-w-[235px] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-[#100D20]/95 text-[10px] sm:text-[11px] leading-snug text-slate-100 shadow-lg text-center line-clamp-2 ${
                      lbl.inMeeting
                        ? 'border border-fuchsia-400/65'
                        : 'border border-cyan-400/50'
                    }`}
                  >
                    &ldquo;{lbl.bubbleText}&rdquo;
                  </div>
                )
              )}
              <button
                type="button"
                onClick={() => {
                  const targetAgent = npcAgentsRef.current[id];
                  const nowClick = Date.now();
                  if (targetAgent.meetingPartnerId && targetAgent.meetingUntil > nowClick) {
                    const partnerId = targetAgent.meetingPartnerId;
                    const partner = npcAgentsRef.current[partnerId];
                    targetAgent.meetingPartnerId = null;
                    targetAgent.meetingUntil = 0;
                    targetAgent.mode = 'roaming';
                    if (partner) {
                      partner.meetingPartnerId = null;
                      partner.meetingUntil = 0;
                      partner.mode = 'roaming';
                      partner.barkText = 'Whoa—speak of the devil! We were just talking about you.';
                      partner.barkUntil = nowClick + 5200;
                      partner.lastBarkAt = nowClick;
                    }
                    onNpcInterruptMeetingRef.current?.({
                      talkedNpcId: id,
                      partnerNpcId: partnerId,
                    });
                  }
                  onTalkToNpc(id);
                }}
                className={`pointer-events-auto px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-[#0B0917]/92 border transition-colors text-left ${
                  lbl.inMeeting
                    ? 'border-fuchsia-400/60 hover:border-fuchsia-300'
                    : 'border-slate-400/30 hover:border-cyan-400/70'
                }`}
              >
                <div className="font-display text-[10px] sm:text-[11px] font-semibold text-white whitespace-nowrap leading-tight">
                  {prof.shortName}
                </div>
                <div className="text-[9px] sm:text-[10px] font-mono tabular-nums whitespace-nowrap flex items-center gap-1 sm:gap-1.5">
                  <span className={emStyle.textClass}>{rt.emotion}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300">{rt.trust}%</span>
                </div>
                {lbl.activityLabel && (
                  <div
                    className={`hidden sm:block text-[10px] whitespace-nowrap truncate max-w-[165px] leading-tight mt-0.5 ${
                      lbl.inMeeting ? 'text-fuchsia-300' : 'text-slate-400'
                    }`}
                  >
                    {lbl.activityLabel}
                  </div>
                )}
              </button>
            </div>
          );
        })}

        {hud.citizenBarks.map((cb) => (
          <div
            key={cb.id}
            style={{
              transform: `translate(-50%, -100%) translate3d(${cb.x}px, ${cb.y}px, 0)`,
            }}
            className="absolute top-0 left-0 flex flex-col items-center"
          >
            <div className="max-w-[165px] sm:max-w-[200px] px-2 py-1 sm:px-2.5 rounded-xl bg-[#1A0D18]/95 border border-rose-400/60 text-[10px] sm:text-[11px] leading-snug text-rose-100 shadow-lg text-center">
              <span className="font-semibold text-amber-300 mr-1">{cb.name}:</span>
              &ldquo;{cb.text}&rdquo;
            </div>
          </div>
        ))}
      </div>

      {/* Top-Left District, Speed & Active World Buffs Readout */}
      <div
        className={`pointer-events-none absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 sm:gap-2 max-w-[calc(100%-94px)] sm:max-w-none ${
          dockOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <div className="bg-[#0B0917]/92 border border-slate-400/20 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-2 sm:gap-2.5 max-w-full">
          <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400 shrink-0" />
          <div className="leading-tight min-w-0">
            <div className="font-display text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5 sm:gap-2">
              <span className="truncate">{hud.districtName}</span>
              <span
                className="text-[9px] sm:text-[10px] font-mono font-medium uppercase tracking-wider px-1 sm:px-1.5 py-0.5 rounded bg-white/10 shrink-0"
                style={{ color: dayNight.hudAccentHex }}
              >
                {dayNight.phaseLabel}
              </span>
            </div>
            <div
              className={`text-[10px] sm:text-[11px] text-slate-400 font-mono tabular-nums truncate ${
                hud.inVehicleName ? 'block' : 'hidden sm:block'
              }`}
            >
              {hud.inVehicleName
                ? `${hud.inVehicleName} · ${hud.speedMph} MPH`
                : '3D Free Roam · WASD or Click'}
            </div>
          </div>
        </div>

        {/* Compact Player Vitals & Medical Kit Quick-Use Bar */}
        <div className="pointer-events-auto bg-[#0B0917]/92 border border-slate-400/20 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 sm:gap-3 shadow-lg max-w-full">
          <div className="flex flex-col gap-0.5 sm:gap-1 min-w-[70px] sm:min-w-[104px]">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Heart className="w-2.5 h-2.5 fill-emerald-400/40" />
                HP
              </span>
              <span className="text-slate-200">{player.health}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  player.health <= 35
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-300'
                }`}
                style={{ width: `${player.health}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono tabular-nums mt-0.5">
              <span className="inline-flex items-center gap-1 text-cyan-300">
                <Zap className="w-2.5 h-2.5" />
                STA
              </span>
              <span className="text-slate-200">{player.stamina}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  hud.staminaSurgeSecondsLeft > 0
                    ? 'bg-gradient-to-r from-emerald-400 to-cyan-300'
                    : 'bg-gradient-to-r from-cyan-500 to-sky-300'
                }`}
                style={{ width: `${player.stamina}%` }}
              />
            </div>
          </div>

          <div className="h-7 sm:h-8 w-px bg-slate-400/20 shrink-0" />

          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-mono font-semibold text-amber-300 tabular-nums">
              <Coins className="w-3 h-3 text-amber-400" />
              <span>{player.credits}₡</span>
            </div>
            {player.medicalKits > 0 ? (
              <button
                type="button"
                onClick={() => onUseMedkitRef.current?.()}
                title="Use Trauma Medical Kit [H] — Instant 100% Heal + 60s Stamina Surge"
                className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/55 text-[10px] sm:text-[11px] font-semibold text-emerald-200 transition-colors whitespace-nowrap"
              >
                <BriefcaseMedical className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-300" />
                <span>Kit ×{player.medicalKits}</span>
                <span className="hidden sm:inline font-mono text-[10px] px-1 rounded bg-emerald-500/30 text-emerald-100">
                  H
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const spot = NPC_PLACEMENTS.meera;
                  playerRef.current.inVehicleId = null;
                  onVehicleChangeRef.current?.(null);
                  waypointRef.current = {
                    x: spot.spawnPlayerX,
                    y: spot.spawnPlayerY,
                  };
                  onFocusNpc('meera');
                }}
                title="Walk to Dr. Meera Nair at Neon Mercy Clinic to buy Trauma Medical Kits"
                className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg bg-[#17132B] hover:bg-emerald-500/20 border border-slate-400/25 hover:border-emerald-400/45 text-[10px] sm:text-[11px] font-medium text-slate-300 hover:text-emerald-200 transition-colors whitespace-nowrap"
              >
                <BriefcaseMedical className="w-3 h-3 text-emerald-400" />
                <span className="sm:hidden">0 · Buy</span>
                <span className="hidden sm:inline">Medkit 0 · Buy</span>
              </button>
            )}
          </div>
        </div>

        {(worldEffects.bansheeTuned ||
          worldEffects.bansheeNitroArmor ||
          hud.espressoSecondsLeft > 0 ||
          hud.staminaSurgeSecondsLeft > 0 ||
          worldEffects.pier9StingActive ||
          worldEffects.pier9Arrested ||
          (finaleUnlocked && !finaleCompleted) ||
          (activeQuest && activeQuest.status === 'active')) && (
          <div
            className={`flex-wrap items-center gap-1 sm:gap-1.5 max-w-[230px] sm:max-w-[380px] ${
              player.wantedLevel > 0 ? 'hidden sm:flex' : 'flex'
            }`}
          >
            {activeQuest && activeQuest.status === 'active' && (
              <span
                className={`inline-flex items-center gap-1.5 px-1.5 sm:px-2 py-0.5 rounded-md border text-[10px] sm:text-[11px] font-semibold truncate max-w-full ${
                  activeQuest.questType === 'finale'
                    ? 'bg-amber-400/30 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                    : activeQuest.questType === 'getaway' ||
                        activeQuest.questType === 'street_race'
                      ? hud.questSecondsLeft > 0 && hud.questSecondsLeft <= 15
                        ? 'bg-rose-500/30 border-rose-400/75 text-rose-100'
                        : 'bg-amber-500/25 border-amber-300/70 text-amber-100'
                      : 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
                }`}
              >
                {hud.questSecondsLeft > 0 && (
                  <span className="inline-flex items-center gap-0.5 font-mono font-bold tabular-nums shrink-0">
                    <Timer className="w-3 h-3" />
                    {Math.floor(hud.questSecondsLeft / 60)}:
                    {String(hud.questSecondsLeft % 60).padStart(2, '0')}
                  </span>
                )}
                <span className="truncate">
                  {activeQuest.questType === 'finale'
                    ? 'FINALE: '
                    : activeQuest.questType === 'street_race'
                      ? 'RACE: '
                      : activeQuest.questType === 'getaway'
                        ? 'GETAWAY: '
                        : 'Quest: '}
                  {activeQuest.title} ({activeQuest.targetLabel})
                </span>
                {hud.activeQuestDistanceM > 0 && (
                  <span className="font-mono text-[10px] opacity-90 tabular-nums shrink-0">
                    · {hud.activeQuestDistanceM}m
                  </span>
                )}
              </span>
            )}
            {finaleUnlocked &&
              !finaleCompleted &&
              activeQuest?.questType !== 'finale' &&
              onLaunchFinale && (
                <button
                  type="button"
                  onClick={onLaunchFinale}
                  className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[10px] sm:text-[11px] transition-colors shadow whitespace-nowrap"
                >
                  <Star className="w-3 h-3 fill-slate-950" />
                  <span>Start Downtown Vault Finale</span>
                </button>
              )}
            {worldEffects.bansheeNitroArmor ? (
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-fuchsia-500/25 border border-fuchsia-400/55 text-[10px] sm:text-[11px] font-semibold text-fuchsia-100">
                <Flame className="w-3 h-3 text-amber-300" />
                Nitro &amp; Armor (+50%)
              </span>
            ) : (
              worldEffects.bansheeTuned && (
                <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/45 text-[10px] sm:text-[11px] font-medium text-cyan-200">
                  Turbo Banshee (+35%)
                </span>
              )
            )}
            {hud.staminaSurgeSecondsLeft > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/55 text-[10px] sm:text-[11px] font-semibold text-emerald-200 font-mono tabular-nums">
                Surge {hud.staminaSurgeSecondsLeft}s
              </span>
            )}
            {hud.espressoSecondsLeft > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-[10px] sm:text-[11px] font-medium text-amber-200 font-mono tabular-nums">
                Espresso {hud.espressoSecondsLeft}s
              </span>
            )}
            {worldEffects.pier9StingActive && !worldEffects.pier9Arrested && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-fuchsia-500/25 border border-fuchsia-400/60 text-[10px] sm:text-[11px] font-semibold text-fuchsia-100">
                Pier 9 Sting Active
              </span>
            )}
            {worldEffects.pier9Arrested && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/55 text-[10px] sm:text-[11px] font-semibold text-emerald-200">
                Case Closed
              </span>
            )}
          </div>
        )}
      </div>

      {/* Top-Right Time Theme Toggle, Camera Angle & Quick Walk Waypoints */}
      <div
        className={`absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 items-center gap-1 sm:gap-1.5 ${
          dockOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        {onSetClockMinutes && (
          <button
            type="button"
            onClick={() => onSetClockMinutes(isSunsetWindow ? 105 : 1110)}
            title={
              isSunsetWindow
                ? 'Shift city to Deep Midnight (01:45 AM)'
                : 'Shift city to Neon Sunset (06:30 PM)'
            }
            aria-label={
              isSunsetWindow
                ? 'Shift city to Deep Midnight'
                : 'Shift city to Neon Sunset'
            }
            className={`p-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#0B0917]/92 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isSunsetWindow
                ? 'border-amber-400/55 text-amber-200 hover:border-indigo-400/60'
                : 'border-indigo-400/40 text-slate-200 hover:border-amber-400/60'
            }`}
          >
            {isSunsetWindow ? (
              <Sunset className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-indigo-300" />
            )}
            <span className="hidden sm:inline">
              {isSunsetWindow ? 'Deep Midnight' : 'Neon Sunset'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => toggleSfxMuted()}
          title={sfxMuted ? 'Unmute game sound effects' : 'Mute game sound effects'}
          aria-label={sfxMuted ? 'Unmute game sound effects' : 'Mute game sound effects'}
          aria-pressed={sfxMuted}
          className={`p-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#0B0917]/92 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            sfxMuted
              ? 'border-rose-400/45 text-rose-200 hover:border-rose-300/70'
              : 'border-slate-400/20 text-slate-200 hover:border-cyan-400/50'
          }`}
        >
          {sfxMuted ? (
            <VolumeX className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-cyan-400" />
          )}
          <span className="hidden sm:inline">{sfxMuted ? 'Muted' : 'SFX'}</span>
        </button>

        <button
          type="button"
          onClick={toggleCameraMode}
          title="Switch 3D camera angle (C)"
          aria-label="Switch 3D camera angle"
          className="p-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#0B0917]/92 border border-slate-400/20 hover:border-cyan-400/50 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Camera className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-cyan-400" />
          <span className="hidden sm:inline">
            {hud.cameraMode === 'chase' ? 'Chase Cam' : 'Aerial Cam'}
          </span>
        </button>

        {onOpenBurnerPhone && (
          <button
            type="button"
            onClick={onOpenBurnerPhone}
            title="Open NPC Burner Phone"
            aria-label="Open NPC Burner Phone"
            className={`relative p-2 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              unreadPhoneCount > 0
                ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100 shadow-lg shadow-cyan-500/15'
                : 'bg-[#0B0917]/92 border-slate-400/20 hover:border-cyan-400/50 text-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Phone</span>
            {unreadPhoneCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-rose-500 text-white font-mono text-[10px] font-bold leading-tight">
                {unreadPhoneCount}
              </span>
            )}
          </button>
        )}

        <div className="hidden lg:flex items-center gap-1 bg-[#0B0917]/92 border border-slate-400/20 rounded-lg p-1">
          <span className="text-[11px] text-slate-400 px-1.5 inline-flex items-center gap-1">
            <Navigation className="w-3 h-3 text-cyan-400" />
            Go:
          </span>
          {NPC_ORDER.map((id) => {
            const prof = NPC_PROFILES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  const liveAgent = npcAgentsRef.current[id];
                  playerRef.current.inVehicleId = null;
                  onVehicleChangeRef.current?.(null);
                  waypointRef.current = {
                    x: liveAgent.x,
                    y: liveAgent.y + 42,
                  };
                  onFocusNpc(id);
                }}
                className="px-2 py-1 rounded text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                {prof.id === 'meera' ? 'Dr. Meera' : prof.shortName.split(' ')[0]}
              </button>
            );
          })}
          {activeQuest && activeQuest.status === 'active' && (
            <button
              type="button"
              onClick={() => {
                playerRef.current.inVehicleId = null;
                onVehicleChangeRef.current?.(null);
                waypointRef.current = {
                  x: activeQuest.targetX,
                  y: activeQuest.targetY,
                };
              }}
              className="px-2 py-1 rounded text-xs font-semibold text-cyan-200 bg-cyan-500/20 hover:bg-cyan-500/35 transition-colors whitespace-nowrap"
            >
              Quest
            </button>
          )}
          {worldEffects.pier9StingActive && !worldEffects.pier9Arrested && (
            <button
              type="button"
              onClick={() => {
                playerRef.current.inVehicleId = null;
                onVehicleChangeRef.current?.(null);
                waypointRef.current = {
                  x: 275,
                  y: 2155,
                };
              }}
              className="px-2 py-1 rounded text-xs font-semibold text-amber-200 bg-amber-500/20 hover:bg-amber-500/35 transition-colors whitespace-nowrap"
            >
              Pier 9
            </button>
          )}
        </div>
      </div>

      {/* Top-Center 5-Star VCPD Wanted Heat Alert */}
      {player.wantedLevel > 0 && hud.lockupSecondsLeft === 0 && (
        <div
          className={`pointer-events-none absolute top-[104px] md:top-4 left-1/2 -translate-x-1/2 z-20 flex-col items-center gap-1.5 w-[calc(100%-20px)] max-w-[290px] sm:w-auto sm:max-w-none ${
            dockOpen ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <div className="pointer-events-auto w-full sm:w-auto bg-[#0B0917]/95 border border-rose-500/75 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 shadow-2xl flex flex-col items-center gap-1 sm:min-w-[260px]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400 shrink-0" />
              <span className="font-display text-[11px] sm:text-xs font-bold uppercase tracking-wider text-rose-200">
                Police Heat
              </span>
              <div className="flex items-center gap-0.5 ml-0.5">
                {Array.from({ length: MAX_WANTED_STARS }, (_, i) => i + 1).map(
                  (starIdx) => (
                    <Star
                      key={starIdx}
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                        starIdx <= player.wantedLevel
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  )
                )}
              </div>
            </div>
            {player.wantedReason && (
              <div className="text-[10px] sm:text-[11px] font-medium text-slate-300 text-center truncate max-w-full">
                {player.wantedReason}
              </div>
            )}
            {hud.arrestPercent > 0 ? (
              <div className="w-full mt-0.5">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-rose-300 mb-0.5">
                  <span>BUSTING! ESCAPE NOW</span>
                  <span>{hud.arrestPercent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-rose-500/40">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-75"
                    style={{ width: `${hud.arrestPercent}%` }}
                  />
                </div>
              </div>
            ) : hud.alleyHideSecondsLeft > 0 ? (
              <div className="w-full mt-0.5">
                <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-teal-300 mb-0.5">
                  <span className="inline-flex items-center gap-1 truncate">
                    <EyeOff className="w-3 h-3 shrink-0" />
                    {hud.alleyHideLabel || 'Alley Hideout'}
                  </span>
                  <span className="tabular-nums shrink-0 ml-2">
                    Clear in {hud.alleyHideSecondsLeft}s
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden border border-teal-400/40">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-cyan-300 transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((ALLEY_HIDE_SECONDS - hud.alleyHideSecondsLeft) /
                            ALLEY_HIDE_SECONDS) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : hud.evadeSecondsLeft > 0 ? (
              <div className="text-[10px] sm:text-[11px] font-mono text-sky-300">
                {player.wantedLevel === 1
                  ? `Low Heat Warning · Clears in ${hud.evadeSecondsLeft}s`
                  : `Out of sight · Dropping 1★ in ${hud.evadeSecondsLeft}s`}
              </div>
            ) : (
              <div className="text-[10px] sm:text-[11px] font-mono text-rose-300/90 text-center">
                {hud.activePoliceCount} Unit
                {hud.activePoliceCount > 1 ? 's' : ''} Chasing
                {player.wantedLevel >= 3 ? ' + Chopper' : ''} · Duck into Teal Alley or Respray
              </div>
            )}

            {(player.policeBribePasses ?? 0) > 0 && onUseBribePass && (
              <button
                type="button"
                onClick={onUseBribePass}
                className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[10px] sm:text-[11px] transition-colors shadow"
              >
                <Shield className="w-3 h-3" />
                <span>
                  Use Bribe Pass (-2★) · ×{player.policeBribePasses}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Left Corner Radar Minimap (scaled compact on mobile to stay well clear of D-Pad & prompts) */}
      <div
        className={`pointer-events-none absolute bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 z-20 rounded-xl overflow-hidden border border-cyan-400/35 bg-[#0B0917]/92 ${
          dockOpen ? 'hidden lg:block' : 'block'
        }`}
      >
        <canvas
          ref={radarRef}
          width={164}
          height={112}
          className="block w-[108px] h-[74px] sm:w-[164px] sm:h-[112px]"
        />
      </div>

      {/* Bottom-Center Interaction Prompts (lifted cleanly above mobile Radar & D-Pad on < sm) */}
      <div
        className={`absolute bottom-[112px] sm:bottom-5 left-2.5 right-2.5 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 flex-col items-center gap-1.5 sm:gap-2 z-20 sm:max-w-[90%] ${
          dockOpen ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {hud.lockupSecondsLeft > 0 && (
          <div className="bg-[#120A18]/96 border border-rose-500/75 rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3.5 shadow-2xl flex flex-col sm:flex-row items-center gap-2.5 sm:gap-4 w-full sm:w-auto sm:min-w-[300px]">
            <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-rose-300" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display text-xs sm:text-sm font-bold text-rose-200 uppercase tracking-wide">
                  Locked in VCPD Lockup
                </div>
                <div className="text-[11px] sm:text-xs text-slate-300 truncate">
                  {player.wantedReason || 'Traffic & Street Offenses'}
                </div>
                <div className="text-[10px] sm:text-[11px] font-mono text-amber-300 mt-0.5 tabular-nums">
                  Sentence Release in {hud.lockupSecondsLeft}s
                </div>
              </div>
            </div>

            {onPayBail && (
              <button
                type="button"
                disabled={player.credits < player.bailCost}
                onClick={onPayBail}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
              >
                {player.credits >= player.bailCost
                  ? `Pay Bail (${player.bailCost}₡)`
                  : `Need ${player.bailCost}₡`}
              </button>
            )}
          </div>
        )}
        {hud.nearPier9Sting && (
          <button
            type="button"
            onClick={() => onCompletePier9Ref.current?.()}
            className="flex items-center gap-2.5 sm:gap-3 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-left transition-colors shadow-xl max-w-full"
          >
            <span className="hidden sm:inline font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-950 text-amber-300 shrink-0">
              E
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-display font-bold truncate">
                Intercept Getaway Crew
              </div>
              <div className="text-[11px] sm:text-xs text-slate-900/80 truncate">
                Spring Inspector Arjun&apos;s Harbor Pier 9 Sting
              </div>
            </div>
          </button>
        )}

        {hud.nearVikramGarage &&
          player.wantedLevel > 0 &&
          hud.lockupSecondsLeft === 0 &&
          onResprayCoolDown && (
            <button
              type="button"
              disabled={player.credits < RESPRAY_COOLDOWN_COST}
              onClick={onResprayCoolDown}
              className="flex items-center gap-2.5 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-left transition-colors shadow-xl max-w-full"
            >
              <Paintbrush className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-display font-bold truncate">
                  Respray &amp; Cool Down ({RESPRAY_COOLDOWN_COST}₡)
                </div>
                <div className="text-[11px] sm:text-xs text-slate-900/80 truncate">
                  Vikram&apos;s Garage · Instantly clears all {player.wantedLevel}★ Heat
                </div>
              </div>
            </button>
          )}

        {hud.nearActiveQuest && activeQuest && !hud.nearPier9Sting && (
          <button
            type="button"
            onClick={() => onCompleteQuestRef.current?.(activeQuest.id)}
            className={`flex items-center gap-2.5 sm:gap-3 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-semibold text-left transition-colors shadow-xl max-w-full ${
              activeQuest.questType === 'finale'
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
            }`}
          >
            <span
              className={`hidden sm:inline font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-950 shrink-0 ${
                activeQuest.questType === 'finale'
                  ? 'text-amber-300'
                  : 'text-cyan-300'
              }`}
            >
              E
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-display font-bold truncate">
                {activeQuest.questType === 'finale'
                  ? 'Execute: Downtown Vault Finale'
                  : `Complete: ${activeQuest.title}`}
                {activeQuest.bonusCredits ? ` (+${activeQuest.bonusCredits}₡)` : ''}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-900/80 truncate max-w-[240px] sm:max-w-[260px]">
                {activeQuest.objectiveText}
              </div>
            </div>
          </button>
        )}

        {nearbyNpc &&
          nearbyRuntime &&
          nearbyEmotionStyle &&
          !hud.nearPier9Sting &&
          !hud.nearActiveQuest && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-full">
            <button
              type="button"
              onClick={() => {
                if (hud.nearbyMeetingPartnerId) {
                  const targetAgent = npcAgentsRef.current[nearbyNpc.id];
                  const partner = npcAgentsRef.current[hud.nearbyMeetingPartnerId];
                  const nowBtn = Date.now();
                  targetAgent.meetingPartnerId = null;
                  targetAgent.meetingUntil = 0;
                  targetAgent.mode = 'roaming';
                  if (partner) {
                    partner.meetingPartnerId = null;
                    partner.meetingUntil = 0;
                    partner.mode = 'roaming';
                    partner.barkText = 'Whoa—speak of the devil! We were just talking about you.';
                    partner.barkUntil = nowBtn + 5200;
                    partner.lastBarkAt = nowBtn;
                  }
                  onNpcInterruptMeetingRef.current?.({
                    talkedNpcId: nearbyNpc.id,
                    partnerNpcId: hud.nearbyMeetingPartnerId,
                  });
                }
                onTalkToNpc(nearbyNpc.id);
              }}
              className={`flex items-center gap-2 sm:gap-3 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#100D20]/95 hover:bg-[#1B1636] border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 max-w-full ${
                hud.nearbyMeetingPartnerId
                  ? 'border-fuchsia-400/65'
                  : 'border-cyan-400/55'
              }`}
            >
              <span
                className={`hidden sm:inline font-mono text-xs font-semibold px-2 py-0.5 rounded text-slate-950 shrink-0 ${
                  hud.nearbyMeetingPartnerId ? 'bg-fuchsia-400' : 'bg-cyan-500'
                }`}
              >
                E
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-display font-semibold text-white flex items-center gap-1.5 sm:gap-2 truncate">
                  <span className="truncate">
                    {hud.nearbyMeetingPartnerId
                      ? `Interrupt ${nearbyNpc.shortName.split(' ')[0]} & ${NPC_PROFILES[hud.nearbyMeetingPartnerId].shortName.split(' ')[0]}`
                      : `Talk to ${nearbyNpc.shortName}`}
                  </span>
                  <span className={`text-[11px] sm:text-xs font-sans font-medium shrink-0 ${nearbyEmotionStyle.textClass}`}>
                    {nearbyRuntime.emotion}
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs text-slate-400 truncate">
                  {hud.nearbyMeetingPartnerId
                    ? 'Tap to step into live conversation'
                    : `${nearbyNpc.role} · Trust ${nearbyRuntime.trust}%`}
                </div>
              </div>
              <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0 ml-0.5 sm:ml-1" />
            </button>

            {nearbyNpc.id === 'meera' && onBuyMedicalKit && (
              <button
                type="button"
                disabled={
                  player.medicalKits >= MAX_MEDICAL_KITS ||
                  player.credits < getMedicalKitPrice(meeraTrust)
                }
                onClick={onBuyMedicalKit}
                className="flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-xs transition-colors shadow-xl whitespace-nowrap"
              >
                <BriefcaseMedical className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  Buy Medkit ({getMedicalKitPrice(meeraTrust)}₡)
                </span>
              </button>
            )}
          </div>
        )}

        {(nearbyNpc?.id === 'zoya' || zoyaFollowing) &&
          onZoyaCommand &&
          hud.lockupSecondsLeft <= 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 bg-[#100D20]/95 border border-rose-400/45 rounded-xl px-2 py-1.5 sm:px-2.5 shadow-xl max-w-full">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-rose-300 pr-0.5 sm:pr-1 whitespace-nowrap">
                <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-400" />
                <span>Zoya</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onZoyaCommand(zoyaFollowing ? 'zoya_stay' : 'zoya_follow')
                }
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  zoyaFollowing
                    ? 'bg-rose-500 text-slate-950 hover:bg-rose-400'
                    : 'bg-[#1B1633] text-rose-200 border border-rose-400/35 hover:bg-rose-500/20'
                }`}
              >
                <Navigation className="w-3 h-3" />
                <span>{zoyaFollowing ? 'Stay' : 'Follow'}</span>
              </button>
              <button
                type="button"
                onClick={() => onZoyaCommand('zoya_dance')}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#1B1633] hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-[10px] sm:text-[11px] font-medium text-fuchsia-200 transition-colors whitespace-nowrap"
              >
                <Music className="w-3 h-3" />
                <span>Dance</span>
              </button>
              <button
                type="button"
                onClick={() => onZoyaCommand('zoya_chai_heal')}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#1B1633] hover:bg-emerald-500/25 border border-emerald-400/35 text-[10px] sm:text-[11px] font-medium text-emerald-200 transition-colors whitespace-nowrap"
              >
                <Coffee className="w-3 h-3" />
                <span>Chai</span>
              </button>
              <button
                type="button"
                onClick={() => onZoyaCommand('zoya_distract_cops')}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  player.wantedLevel > 0
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-[#1B1633] text-amber-200 border border-amber-400/35 hover:bg-amber-500/20'
                }`}
              >
                <ShieldAlert className="w-3 h-3" />
                <span className="sm:hidden">Cops</span>
                <span className="hidden sm:inline">Distract Cops</span>
              </button>
            </div>
          )}

        {activeCompanionId &&
          activeCompanionId !== 'zoya' &&
          onTriggerCompanionSkill &&
          hud.lockupSecondsLeft <= 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 bg-[#100D20]/95 border border-emerald-400/45 rounded-xl px-2.5 py-1.5 shadow-xl max-w-full">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 whitespace-nowrap">
                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{NPC_PROFILES[activeCompanionId].shortName}</span>
              </span>
              <button
                type="button"
                disabled={companionSkillCooldownSec > 0}
                onClick={() => onTriggerCompanionSkill(activeCompanionId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 text-[11px] font-semibold transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {COMPANION_SKILLS[activeCompanionId].activeLabel}
                  {companionSkillCooldownSec > 0
                    ? ` (${companionSkillCooldownSec}s)`
                    : ''}
                </span>
              </button>
              {onDismissCompanion && (
                <button
                  type="button"
                  onClick={onDismissCompanion}
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-slate-400/25 text-[11px] text-slate-300 hover:text-rose-200 transition-colors whitespace-nowrap"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

        {(hud.nearbyVehicleName || hud.inVehicleName) && (
          <button
            type="button"
            onClick={toggleVehicleAction}
            className="flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#100D20]/95 hover:bg-[#1B1636] border border-fuchsia-400/50 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
          >
            <span className="hidden sm:inline font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-fuchsia-500 text-white">
              F
            </span>
            <Car className="w-3.5 h-3.5 text-fuchsia-300" />
            <span>
              {hud.inVehicleName
                ? `Exit ${hud.inVehicleName}`
                : `Drive ${hud.nearbyVehicleName}`}
            </span>
          </button>
        )}
      </div>

      {/* Bottom-Left Desktop Controls Legend (beside Radar, keeps bottom-right clear for floating chat) */}
      <div className="hidden xl:flex absolute bottom-4 left-[188px] z-20 items-center gap-2 bg-[#0B0917]/92 border border-slate-400/20 rounded-lg px-3 py-1.5 text-[11px] text-slate-400 font-mono">
        <span>WASD Move</span>
        <span aria-hidden="true">·</span>
        <span>R-Drag Orbit</span>
        <span aria-hidden="true">·</span>
        <span>F Car</span>
        <span aria-hidden="true">·</span>
        <span>E Talk</span>
        <span aria-hidden="true">·</span>
        <span>H Medkit</span>
        <span aria-hidden="true">·</span>
        <span>C Cam</span>
      </div>

      {/* Mobile Touch D-Pad (auto-hides when Chat/Live/Brain dock is open) */}
      <div
        className={`absolute bottom-2.5 right-2.5 z-20 flex-col items-end gap-2 sm:hidden ${
          dockOpen ? 'hidden' : 'flex'
        }`}
      >
        <div className="grid grid-cols-3 gap-1 bg-[#0B0917]/92 p-1.5 rounded-xl border border-slate-400/25 touch-none select-none">
          <div />
          <button
            type="button"
            onPointerDown={() => (dpadRef.current.up = true)}
            onPointerUp={() => (dpadRef.current.up = false)}
            onPointerLeave={() => (dpadRef.current.up = false)}
            onPointerCancel={() => (dpadRef.current.up = false)}
            aria-label="Move Forward"
            className="w-9.5 h-9.5 rounded-lg bg-[#17132B] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950 touch-none"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (dpadRef.current.left = true)}
            onPointerUp={() => (dpadRef.current.left = false)}
            onPointerLeave={() => (dpadRef.current.left = false)}
            onPointerCancel={() => (dpadRef.current.left = false)}
            aria-label="Move Left"
            className="w-9.5 h-9.5 rounded-lg bg-[#17132B] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950 touch-none"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => (dpadRef.current.down = true)}
            onPointerUp={() => (dpadRef.current.down = false)}
            onPointerLeave={() => (dpadRef.current.down = false)}
            onPointerCancel={() => (dpadRef.current.down = false)}
            aria-label="Move Back"
            className="w-9.5 h-9.5 rounded-lg bg-[#17132B] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950 touch-none"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => (dpadRef.current.right = true)}
            onPointerUp={() => (dpadRef.current.right = false)}
            onPointerLeave={() => (dpadRef.current.right = false)}
            onPointerCancel={() => (dpadRef.current.right = false)}
            aria-label="Move Right"
            className="w-9.5 h-9.5 rounded-lg bg-[#17132B] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950 touch-none"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </main>
  );
}

function drawRadarOverlay(
  canvas: HTMLCanvasElement,
  px: number,
  py: number,
  pAngle: number,
  isHeist: boolean,
  pier9StingActive: boolean,
  activeQuestPos: { x: number; y: number } | null,
  vehicles: ParkedVehicle[],
  npcAgents: Record<
    NpcId,
    { x: number; y: number; meetingPartnerId?: NpcId | null; mode?: string }
  >,
  pursuitUnits: PolicePursuitUnit[],
  showAlleyHideouts: boolean,
  sirenFlashRed: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0B0917';
  ctx.fillRect(0, 0, w, h);

  // Water & Piers
  ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
  ctx.fillRect(0, WATER_RECT.y * sy, w, WATER_RECT.h * sy);
  ctx.fillStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.fillRect(PIER_RECT.x * sx, PIER_RECT.y * sy, PIER_RECT.w * sx, PIER_RECT.h * sy);
  ctx.fillRect(
    EAST_PIER_RECT.x * sx,
    EAST_PIER_RECT.y * sy,
    EAST_PIER_RECT.w * sx,
    EAST_PIER_RECT.h * sy
  );

  // City Block Building Footprints
  ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
  for (const b of BUILDINGS) {
    ctx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
  }

  // Roads
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  for (const r of ROAD_RECTS) {
    ctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
  }

  // Shadow Alley Hideouts (glowing teal rings when player has Police Heat)
  if (showAlleyHideouts) {
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 1.4;
    for (const alley of ALLEY_HIDEOUTS) {
      ctx.beginPath();
      ctx.arc(alley.x * sx, alley.y * sy, 3.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // VCPD Lockup Cell Marker
  ctx.fillStyle = 'rgba(239, 68, 68, 0.75)';
  ctx.fillRect(LOCKUP_POS.x * sx - 3, LOCKUP_POS.y * sy - 3, 6, 6);

  // Bank heist alert dot
  if (isHeist) {
    ctx.fillStyle = 'rgba(244, 63, 142, 0.85)';
    ctx.beginPath();
    ctx.arc(260 * sx, 125 * sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pier 9 Sting Objective Target Blip
  if (pier9StingActive) {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(
      PIER9_INTERCEPT_POS.x * sx,
      PIER9_INTERCEPT_POS.y * sy,
      5.2,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Active Dynamic Side-Quest Beacon Blip
  if (activeQuestPos) {
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(activeQuestPos.x * sx, activeQuestPos.y * sy, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drivable cars
  ctx.fillStyle = '#94A3B8';
  for (const v of vehicles) {
    ctx.fillRect(v.x * sx - 2, v.y * sy - 2, 4, 4);
  }

  // Live Face-to-Face Meeting Links between conversing NPCs
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 1.6;
  for (const id of NPC_ORDER) {
    const a = npcAgents[id];
    if (a.mode === 'meeting' && a.meetingPartnerId && id < a.meetingPartnerId) {
      const b = npcAgents[a.meetingPartnerId];
      ctx.beginPath();
      ctx.moveTo(a.x * sx, a.y * sy);
      ctx.lineTo(b.x * sx, b.y * sy);
      ctx.stroke();
    }
  }

  // Named NPC blips
  for (const id of NPC_ORDER) {
    const spot = NPC_PLACEMENTS[id];
    const agent = npcAgents[id];
    ctx.fillStyle = agent.mode === 'meeting' ? '#E879F9' : spot.accentHex;
    ctx.beginPath();
    ctx.arc(agent.x * sx, agent.y * sy, agent.mode === 'meeting' ? 4.4 : 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active VCPD Pursuit Cruiser blips (flashing Red / Blue)
  for (const cop of pursuitUnits) {
    if (!cop.active) continue;
    ctx.fillStyle = sirenFlashRed ? '#EF4444' : '#3B82F6';
    ctx.beginPath();
    ctx.arc(cop.x * sx, cop.y * sy, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player directional arrow
  ctx.save();
  ctx.translate(px * sx, py * sy);
  ctx.rotate(pAngle);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(5.5, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
