import {localPoint,chooseDoor,seatPose,timing,curbSpot,bikePose,ease,type Transfer} from '../game/boarding';
import {beginJob, jobFrame, interactJob} from '../game/fieldJobs';
import { nearestVehicle, isStreetCar } from '../game/vehicleAccess';
import { createCloudSky } from '../game/sky';
import { coastDemo, addPromenade } from '../game/coast';
import { steerVehicleWheels } from '../game/vehicleVisuals';
import { steerWalkInput } from '../game/drivingRules';
import { policeUnits, type Position, type Strategy, type WorldCommand } from '../game/hackathon';
import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import * as THREE from 'three';
import {bayEnvironment, oceanLight, filmPass, warmMist, headland} from '../game/bayLight';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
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
  Keyboard,
  Lock,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Music,
  Navigation,
  Paintbrush,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Timer,
  UserCheck,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from 'lucide-react';
import { computeCityVisualTheme } from '../game/dayNightTheme';
import { createRoadNetwork, createSurfaceTexture, tileTop } from '../game/citySurfaces';
import { createCityBuilding, cityBuildingHeight } from '../game/architecture';
import { createFramePacer, createRenderQuality, renderPixelRatio, renderFogRange, RENDER_TIERS, type GraphicsMode, type RenderStats } from '../game/renderQuality';
import { CLOSE_CHASE_DISTANCE, CLOSE_CHASE_HEIGHT, WALK_FOCUS_HEIGHT, createCameraPointerGesture, behindYaw, cameraClearance, cameraElevation, createFollowCamera, orbitCamera, recenterFollowCamera,
  updateCameraClearance, updateFollowCamera, wrapAngle } from '../game/followCamera';
import { batchRigidMeshes, rigControls, createFastMaterialPipeline, createDistanceCar } from '../game/renderOptimizations';
import { createNavigationBudget, type PendingRoute } from '../game/navigationBudget';
import { createPalmTree3D, createStreetLandscaping } from '../game/landscaping';
import {
  AMBIENT_TRAFFIC_PRIORITY, PLAYER_RADIUS, NPC_RADIUS, advanceTraffic, circle, clearSegment, createAmbientTraffic,
  createCollisionWorld, createDynamicCollisionIndex, findVehicleExit, getAmbientTrafficLimit, moveVehicle, moveWalker,
  nearestClear, overlaps, planWalkSteps, vehicleShape,
  type Body, type DynamicCollisionIndex, type Point, type TrafficVehicle, type VehiclePose,
} from '../game/collision';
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
  APEX_OFFICE_INTERIOR,
  BUILDINGS,
  CHECKPOINT_BARRICADES,
  EAST_PIER_RECT,
  INITIAL_VEHICLES,
  NPC_PLACEMENTS,
  PALM_GRAND_INTERIOR,
  PALM_TREES,
  PIER_RECT,
  ROAD_RECTS,
  SID_OFFICE_PLAZA,
  STREET_LIGHTS,
  WATER_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ParkedVehicle,
} from '../game/cityLayout';
import {
  createApexOfficeInterior3D,
  createCharacterModel,
  createContactShadowTexture,
  createGetawayBoat3D,
  createLightFalloff,
  createImpactBurst3D,
  createOfficeWorkspace3D,
  createPalmGrandHotel3D,
  createPoliceChopper3D,
  createPoliceLockupCell3D,
  createQuestBeacon3D,
  createStreetLamp3D,
  createVehicleModel,
  createWaypointArrow3D,
  type CharacterRig,
  type ImpactBurstRig,
  type VehicleRig,
} from '../game/models3d';
import { citizenAppearanceForRole } from '../game/humanCharacters';
import { advanceHumanStride, animateHumanLegs, animateHumanElbows, animateHumanLocomotion, humanArmSwing, resetHumanJoints } from '../game/humanMotion';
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
const PIER9_INTERCEPT_POS = { x: 275, y: 2160 };
const cityPhysics = createCollisionWorld(SCALE);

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
  rohan: {
    patrol: [
      { x: 2810, y: 745 },
      { x: 2850, y: 750 },
      { x: 2770, y: 742 },
    ],
    shelter: { x: 2810, y: 734 },
  },
  nisha: {
    patrol: [
      { x: 2810, y: 222 },
      { x: 2848, y: 228 },
      { x: 2772, y: 224 },
    ],
    shelter: { x: 2810, y: 214 },
  },
  kabir: {
    patrol: [
      { x: 2810, y: 1256 },
      { x: 2846, y: 1262 },
      { x: 2774, y: 1258 },
    ],
    shelter: { x: 2810, y: 1244 },
  },
  maya: {
    patrol: [
      { x: 895, y: 1796 },
      { x: 935, y: 1802 },
      { x: 855, y: 1798 },
    ],
    shelter: { x: 895, y: 1784 },
  },
  devika: {
    patrol: [
      { x: 2810, y: 2012 },
      { x: 2848, y: 2014 },
      { x: 2772, y: 2010 },
    ],
    shelter: { x: 2810, y: 2004 },
  },
  tariq: {
    patrol: [
      { x: 275, y: 2010 },
      { x: 312, y: 2014 },
      { x: 238, y: 2010 },
    ],
    shelter: { x: 275, y: 2002 },
  },
  sid: {
    patrol: [
      { x: 3295, y: 148 },
      { x: 3322, y: 132 },
      { x: 3272, y: 156 },
    ],
    shelter: { x: 3295, y: 118 },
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
    if (id === 'rohan') return `Valet’s right out front, high roller—slick ${inCarName.split(' ').pop()}!`;
    if (id === 'nisha') return 'Nice ride, though your license plate is broadcasting to five CyberTech cameras.';
    if (id === 'kabir') return 'Park that beauty by the lanterns and grab a hot midnight bowl, dost!';
    if (id === 'maya') return `OH YES!! Drift that ${inCarName.split(' ').pop()} under the marquee—pure cinema!`;
    if (id === 'devika') return 'Respectable taste in horsepower, darling—my brother would actually approve.';
    if (id === 'tariq') return 'Fast steel on dry road—just don’t rev it into my harbor pier planks.';
    if (id === 'sid') return `Wah! Fancy ${inCarName.split(' ').pop()}—way better than my 08:15 commuter shuttle!`;
    return 'Nice wheels. Hope those plates are clean tonight.';
  }
  if (pier9Active && (id === 'marcus' || id === 'tariq')) {
    return id === 'tariq'
      ? 'That getaway speedboat just cut its lamps at the tip of Pier 9—move!'
      : 'Getaway boat is at Harbor Pier 9 — move in now!';
  }
  if (emotion === 'Angry') {
    if (id === 'zoya') return 'Excuse me?! Drama mat kar—apologize with hot chai right now!';
    if (id === 'marco') return 'Back off before I swing this wrench.';
    if (id === 'elena') return 'Please leave my café alone!';
    if (id === 'meera') return 'This is a medical sanctuary—step back right now.';
    if (id === 'aarav') return "Hey, that's not fair! Leave me alone!";
    if (id === 'rohan') return 'Security’s watching, pal—you’re banned from Starlight’s velvet.';
    if (id === 'nisha') return 'Keep walking before I brick your burner phone.';
    if (id === 'kabir') return 'My wok feeds friends, not bullies—move along!';
    if (id === 'maya') return 'Cut! That attitude is totally ruining my shot!';
    if (id === 'devika') return 'How dreadfully rude. Step off my promenade immediately.';
    if (id === 'tariq') return 'Cross my pier again and you’ll be swimming back to shore.';
    if (id === 'sid') return 'Yaar, I already survived three HR meetings today—please don’t ruin my shift!';
    return 'Watch yourself. You are one step from cuffs.';
  }
  if (emotion === 'Panicked') {
    if (id === 'zoya') return 'Brooo sirens everywhere—grab my hand, let’s dip fast!';
    if (id === 'elena') return 'Did you hear those sirens? Stay low!';
    if (id === 'marco') return 'Too much heat on the docks tonight…';
    if (id === 'meera') return 'Stay calm—are there more injured people downtown?!';
    if (id === 'aarav') return 'Whoa, those sirens are scary… I hope Mom doesn’t see me!';
    if (id === 'rohan') return 'HCPD scanners near Casino Row—everybody stay cool!';
    if (id === 'nisha') return 'Corporate sweep drones incoming—kill your signal now!';
    if (id === 'kabir') return 'Everyone behind the stalls—keep the market safe!';
    if (id === 'maya') return 'Whoa—okay, this shoot just got WAY too real!';
    if (id === 'devika') return 'Chopper spotlights over East Bay—this is horribly sloppy.';
    if (id === 'tariq') return 'Patrol boats sweeping the harbor mouth—douse the lights!';
    if (id === 'sid') return 'Arre baap re! Sirens outside Apex Corp—I’m just an accountant, yaar!';
    return 'My cover might be blown. Keep moving.';
  }
  if (weather === 'Heavy Neon Rain') {
    if (id === 'zoya') return 'Neon rain + midnight date? Full Bollywood main-character energy, jaanu!';
    if (id === 'marco') return 'Acid rain rusts good chrome. Step under the bay.';
    if (id === 'elena') return 'Brutal downpour — hot oat espresso inside!';
    if (id === 'meera') return 'Come under the clinic awning—you will catch a chill out here.';
    if (id === 'aarav') return 'My mini-drone hates this rain—look at all the neon puddles!';
    if (id === 'rohan') return 'Rain packs Starlight’s baccarat tables—care to test the odds?';
    if (id === 'nisha') return 'Love this storm—rain blinds half of CyberTech’s street optics.';
    if (id === 'kabir') return 'Neon rain calls for steaming garlic broth—pull up a stool, dost!';
    if (id === 'maya') return 'Wet asphalt + neon magenta reflections—this is my favorite shot all year!';
    if (id === 'devika') return 'Rain clears the noisy crowds off East Bay. Quietly civilized.';
    if (id === 'tariq') return 'Heavy squall off the bay—good night for honest sailors to stay sharp.';
    if (id === 'sid') return 'Heavy rain + traffic jam—good thing our office pavilion has fresh filter chai!';
    return 'Rain washes away tracks, not motives.';
  }
  if (weather === 'Heatwave') {
    if (id === 'zoya') return 'Uff this heatwave is wild—need iced cutting chai right now!';
    if (id === 'marco') return 'Engines run hot in this heatwave—watch your coolant gauge.';
    if (id === 'elena') return 'Sweltering night out there—step in for iced midnight espresso!';
    if (id === 'meera') return 'Stay hydrated in this heatwave—dehydration hits fast while sprinting.';
    if (id === 'aarav') return 'This heatwave is crazy, but my mini-drone loves the warm updrafts!';
    if (id === 'rohan') return 'Sweaty players always blink first in a Casino Row heatwave.';
    if (id === 'nisha') return 'CyberTech’s server cooling towers are humming loud in this heat.';
    if (id === 'kabir') return 'Chilled lime-mint coolers on the house for anyone surviving this heat!';
    if (id === 'maya') return 'Look at that neon heat shimmer—feels like a vintage fever dream!';
    if (id === 'devika') return 'Thank goodness for East Bay’s ocean breeze and chilled champagne.';
    if (id === 'tariq') return 'Hot, flat sea before midnight always means trouble’s drifting in.';
    if (id === 'sid') return 'AC in Apex Tower is blasting at 18°C—step into my plaza and grab water!';
    return 'Humid heatwave keeps tempers short across Downtown.';
  }
  if (weather === 'Clear Night' && cityEvent === 'Quiet Night') {
    if (id === 'zoya') return 'Clear neon skies & zero stress—perfect night to cruise the strip!';
    if (id === 'marco') return 'Dry asphalt and cool air—ideal conditions for the Turbo Banshee.';
    if (id === 'elena') return 'Love a clear breeze over Café Neon after all those storms.';
    if (id === 'meera') return 'Calm, clear night—the clinic can finally catch its breath.';
    if (id === 'aarav') return 'Clear skies mean maximum signal range for my mini-drone!';
    if (id === 'rohan') return 'Clear sky, velvet carpet, fresh deck—step up to Starlight!';
    if (id === 'nisha') return 'Clear skies mean crisp surveillance optics—stay sharp.';
    if (id === 'kabir') return 'Cool night market breeze and warm wok smoke—bliss, dost!';
    if (id === 'maya') return 'Perfect clear night for a rooftop screening at Sunset Cinema!';
    if (id === 'devika') return 'A rare peaceful midnight over East Bay—enjoy it while it lasts.';
    if (id === 'tariq') return 'Stars over calm harbor water—this is how Pier 9 ought to be.';
    if (id === 'sid') return 'Peaceful evening at Apex Plaza—spreadsheets finally balanced to the paisa!';
    return 'Clear skyline tonight—every movement on the docks is visible.';
  }
  if (cityEvent === 'Police Checkpoint Lockdown') {
    if (id === 'zoya') return 'Cops locking the strip? Chill scenes babe, I’ll distract them anytime!';
    if (id === 'marco') return 'HCPD locked the bridges. Bad night for loud exhausts.';
    if (id === 'elena') return 'Checkpoint lights everywhere tonight…';
    if (id === 'meera') return 'Ambulances can barely get through these checkpoints…';
    if (id === 'aarav') return 'Police barricades everywhere! Feels like an arcade level!';
    if (id === 'rohan') return 'Checkpoints slow down my high rollers—bad for business.';
    if (id === 'nisha') return 'HCPD plate-scanners at every intersection—I can spoof them if you ask.';
    if (id === 'kabir') return 'Barricades won’t stop hungry folks from finding good street noodles.';
    if (id === 'maya') return 'Flashing blue barricades against pink neon—insane cinematic tension!';
    if (id === 'devika') return 'Checkpoints are terribly inconvenient for private deliveries.';
    if (id === 'tariq') return 'They can lock the roads, but nobody locks the open sea.';
    if (id === 'sid') return 'Roadblocks again?! Half the office is texting "WFH tomorrow?" already!';
    return 'Lockdown holds the rat in the cage.';
  }
  if (emotion === 'Friendly') {
    if (id === 'zoya') return 'Arey jaanu!! Say less—where we causing chaos tonight?';
    if (id === 'marco') return 'Hey, good to see someone who respects real steel.';
    if (id === 'elena') return 'Hey friend! Fresh midnight roast just finished.';
    if (id === 'meera') return 'Good to see you safe! Need a quick checkup or stamina tonic?';
    if (id === 'aarav') return 'Hey Bhaiya!! Wanna see what my mini-drone spotted?';
    if (id === 'rohan') return 'Welcome back, high roller—the house always saves you a seat.';
    if (id === 'nisha') return 'Good timing—I just decrypted something juicy from CyberTech’s grid.';
    if (id === 'kabir') return 'Arre dost! Come sit, your favorite garlic wok bowl is hot!';
    if (id === 'maya') return 'There’s my favorite star!! Ready to shoot tonight’s next scene?';
    if (id === 'devika') return 'Ah, someone with actual poise arrives—care to talk strategy?';
    if (id === 'tariq') return 'Fair winds, friend—glad to see an honest face on Pier 9.';
    if (id === 'sid') return 'Arey dost! Pull up a chair at Apex Plaza—fresh chai is brewing!';
    return 'Good timing. Got fresh intel for the case?';
  }
  if (id === 'zoya') return 'Oye hero, vibe check! Need a ride-or-die partner tonight?';
  if (id === 'marco') return 'You buying parts or wasting my midnight?';
  if (id === 'elena') return 'Late night in Hack City — rough shift out there?';
  if (id === 'meera') return 'Neon Mercy Clinic is open—everything alright?';
  if (id === 'aarav') return 'Psst! Did you see that super fast black car go by?';
  if (id === 'rohan') return 'Evening, high roller. Feeling lucky on Casino Row?';
  if (id === 'nisha') return 'Stay out of CyberTech’s camera cone if you want to talk.';
  if (id === 'kabir') return 'Hungry, dost? Fresh street noodles and hot rumors right here.';
  if (id === 'maya') return 'Ooh—great silhouette! Got a story for my midnight lens?';
  if (id === 'devika') return 'East Bay twilight isn’t free, darling—what’s your pitch?';
  if (id === 'tariq') return 'Tide turns at 02:30 sharp. What brings you down to Pier 9?';
  if (id === 'sid') return 'Long 9-to-5 shift at Apex Corp! Need a chai break or tax tip?';
  return 'Step into the light. Let me see who you are.';
}

// Pre-allocated scratch vectors (zero GC in render loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camAnchor = new THREE.Vector3();
const CAMERA_OBSTACLES = BUILDINGS.filter(b => b.id !== 'apex-tower' && b.id !== 'ocean-motel').map(b => ({
  min: { x: b.x / SCALE - .12, y: 0, z: b.y / SCALE - .12 },
  max: { x: (b.x + b.w) / SCALE + .12, y: cityBuildingHeight(b), z: (b.y + b.h) / SCALE + .12 },
}));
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
  graphicsMode?: GraphicsMode;
  onRenderStats?: (stats:RenderStats)=>void;
  deliveryStep?:number;
  directorTarget?: {x:number;y:number};
  directorStrategy?: Strategy;
  directorCommand?: WorldCommand|null;
  directorOpen?: boolean;
  onDirectorPosition?: (position:Position)=>void;
  onDirectorInteract?: ()=>boolean;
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
  onPoliceCarHit?: (vehicleName: string) => void;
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
  onOfficeChaiBreak?: () => void;
  onInternetTerminalUse?: () => void;
  onPalmHotelActivity?: (kind: 'dinner' | 'dance' | 'rest') => void;
  onCitizenInteract?: (info: {
    citizenId: string;
    citizenName: string;
    role: string;
    line: string;
  }) => void;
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

interface AmbientCitizen {
  id: string;
  name: string;
  role: string;
  isOfficeStaff?: boolean;
  stationaryFacing?: number;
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
  chatPauseUntil: number;
  interactCooldownUntil: number;
  lastAutoGreetAt: number;
  barkText: string | null;
  barkUntil: number;
  barkKind: 'friendly' | 'panic';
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
  role: string;
  x: number;
  y: number;
  text: string;
  kind: 'friendly' | 'panic';
}

interface HudState {
  nearbyNpcId: NpcId | null;
  nearbyMeetingPartnerId: NpcId | null;
  nearbyCitizen: { id: string; name: string; role: string } | null;
  nearOfficeChai: boolean;
  nearInternetHub: boolean;
  nearHotelActivity: 'dinner' | 'dance' | 'rest' | null;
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
  role: string;
  isOfficeStaff?: boolean;
  stationaryFacing?: number;
  chatLines: string[];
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
    role: 'Evening Jogger',
    chatLines: [
      'Hey! Trying to hit 10,000 steps before Café Neon closes!',
      'Great energy tonight—watch out for the speedsters on Vice Strip!',
      'If you need fresh coffee, Elena’s roast down the block never misses.',
    ],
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
    role: 'Graphic Designer',
    chatLines: [
      'Hiya! Finally escaped a 3-hour client call—Hack City looks prettier on foot.',
      'Love the neon signs along Synth Strip! Instant color palette inspo.',
      'Heard Sid over at Apex Corp Plaza makes the best filter chai on this side of town!',
    ],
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
    name: 'Kunal',
    role: 'Delivery Rider',
    chatLines: [
      'Arre bhai! Just dropped off six bowls of Kabir’s noodles—my bag still smells amazing.',
      'Shortcuts through the Neon Docks save five minutes, just don’t scratch Vikram’s cars!',
      'Stay hydrated out here, friend—long night ahead!',
    ],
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
    role: 'College Student',
    chatLines: [
      'Hey! Walking back from the library—Downtown lights look like a movie set tonight.',
      'Aarav showed me his mini-drone near the arcade earlier, that kid is a genius!',
      'Have a safe walk around the plaza!',
    ],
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
    name: 'Suresh',
    role: 'Metro Commuter',
    chatLines: [
      'Namaste! Missed the 7:45 bus by ten seconds, so I’m strolling home.',
      'Dr. Meera’s clinic kept my uncle on his feet last month—best doctor in Hack City.',
      'Nice to meet a polite face on the boulevard!',
    ],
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
    role: 'Bakery Regular',
    chatLines: [
      'Hello there! Just picked up cardamom buns—want to trade city gossip?',
      'Everyone’s talking about Inspector Arjun’s sting down at Pier 9!',
      'Hope your evening is going smoother than rush-hour traffic!',
    ],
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
    role: 'Street Musician',
    chatLines: [
      'Yo! Catching the synth hum off Palm Grand—best acoustic corner in town.',
      'If you bump into Maya Lin at Sunset Cinema, tell her my new track is ready!',
      'Keep grooving, friend!',
    ],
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
    role: 'Bookshop Owner',
    chatLines: [
      'Good evening! Nothing beats a quiet walk under the neon palms.',
      'People rush past all day—always lovely when someone actually stops to say hi!',
      'Drop by the plaza anytime if you’re exploring Midtown.',
    ],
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
    role: 'Software Engineer',
    chatLines: [
      'Hey! Deploying on a Friday night—pray for my production servers, yaar.',
      'Nisha over at CyberTech Plaza fixes bugs faster than our entire backend team.',
      'Heading toward Apex Corp Plaza to grab filter chai with Sid!',
    ],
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
    role: 'Food Blogger',
    chatLines: [
      'Ooh hey! Rating every late-night snack from Casino Row to the Neon Night Market!',
      'Chef Kabir’s midnight garlic wok bowl is an easy 10 out of 10!',
      'Smile—you’re walking through Hack City’s tastiest neighborhood!',
    ],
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
    role: 'Cinema Fan',
    chatLines: [
      'Hey there! Just caught the retro sci-fi double feature at Sunset Cinema!',
      'Zoya’s street style near Marina Lounge has the whole strip talking.',
      'Enjoy the night breeze, dost!',
    ],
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
    role: 'Bayfront Photographer',
    chatLines: [
      'Hi! The ocean reflections off East Bay boardwalk look unreal tonight.',
      'Devika’s penthouse party lights up the whole pier—great bokeh shots!',
      'Take care out along the promenade!',
    ],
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
    role: 'Bank Clerk',
    chatLines: [
      'Hello! Long shift in Skyline Financial Heights—finally stretching my legs.',
      'Sid Sharma up at Apex Corp is literally the only guy who keeps our quarterly audits sane!',
      'Have a great one, neighbor!',
    ],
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
    role: 'Harbor Artist',
    chatLines: [
      'Hey! Sketching the marina skyline before the fog rolls in.',
      'Captain Tariq down at Pier 9 has the wildest stories about Hack City’s docks.',
      'Stay awesome out there!',
    ],
    palette: { jacket: 0x312e81, accent: 0xa855f7, pants: 0x1e1b4b, skin: 0xe6b998, hair: 0x1c1917 },
    speed: 44,
    route: [
      { x: 1330, y: 2022 },
      { x: 1945, y: 2022 },
      { x: 1945, y: 1498 },
      { x: 1330, y: 1498 },
    ],
  },
  {
    id: 'cit-amit',
    name: 'Amit',
    role: 'Apex IT Support',
    chatLines: [
      'Arey! Heading back to Apex Corp Office—Sid’s printer jammed right before Q4 audit!',
      'Have you tried turning it off and on again? Works 90% of the time in Hack City!',
      'Free filter chai at Sid’s outdoor office pavilion—grab a cup anytime!',
    ],
    palette: { jacket: 0x1d4ed8, accent: 0x38bdf8, pants: 0x1e293b, skin: 0xd5a07a, hair: 0x111827 },
    speed: 45,
    route: [
      { x: 3010, y: 222 },
      { x: 3228, y: 222 },
      { x: 3480, y: 222 },
      { x: 3228, y: 222 },
    ],
  },
  {
    id: 'cit-pooja',
    name: 'Pooja',
    role: 'Apex HR Coordinator',
    chatLines: [
      'Hi! Sid won Employee of the Month at Apex Corp again—check his courtyard plaque!',
      'Please tell Sid to take his lunch break on time if you see him at his desk!',
      'Lovely evening walk around Skyline Heights—stay safe!',
    ],
    palette: { jacket: 0x0f766e, accent: 0x5eead4, pants: 0x1f2937, skin: 0xe8be9e, hair: 0x171419 },
    speed: 44,
    route: [
      { x: 3228, y: 222 },
      { x: 3228, y: 746 },
      { x: 3010, y: 746 },
      { x: 3010, y: 222 },
    ],
  },
  // ==================== PROPER INDOOR STAFF INSIDE APEX CORP OFFICE ====================
  {
    id: 'staff-ananya',
    name: 'Ananya Verma',
    role: 'Front Desk Receptionist',
    isOfficeStaff: true,
    stationaryFacing: 0,
    chatLines: [
      'Welcome to Apex Corp Office! Visitor Wi-Fi & 10G Fiber Internet Hub are open on the right wing!',
      'Looking for Sid Sharma? He splits his shift between his Accounts desk and the outdoor Filter-Chai Plaza!',
      'Feel free to walk right into our redesigned Fiber-Net Lounge—our IT team just finished upgrading every terminal!',
    ],
    palette: { jacket: 0x1e3a8a, accent: 0x7dd3fc, pants: 0x0f172a, skin: 0xe8be9e, hair: 0x171419 },
    speed: 32,
    route: [{ x: 3404, y: 158 }],
  },
  {
    id: 'staff-sneha',
    name: 'Sneha Kulkarni',
    role: 'Senior Financial Analyst',
    isOfficeStaff: true,
    stationaryFacing: 0,
    chatLines: [
      'Hey! Reconciling Q4 balance sheets alongside Sid—he’s honestly the only reason we beat every deadline!',
      'This new 10G Fiber link cut our audit upload time from twenty minutes to three seconds!',
      'Grab a free cup of filter chai outside on the west patio if you need a break!',
    ],
    palette: { jacket: 0x334155, accent: 0x38bdf8, pants: 0x111827, skin: 0xe4b592, hair: 0x1a151c },
    speed: 32,
    route: [{ x: 3412, y: 98 }],
  },
  {
    id: 'staff-raghav',
    name: 'Raghav Menon',
    role: 'Network & Fiber Admin',
    isOfficeStaff: true,
    stationaryFacing: Math.PI,
    chatLines: [
      'Check out these three new fiber server racks—9.84 Gbps symmetric with 1ms latency across Hack City!',
      'We redesigned the entire East Wing Internet Area with overhead fiber conduits and Wi-Fi 7!',
      'Step up to the glowing cyan floor ring by the Internet Bar and press E to run a live fiber diagnostic!',
    ],
    palette: { jacket: 0x0f172a, accent: 0x22d3ee, pants: 0x1e293b, skin: 0xcf9b76, hair: 0x111827 },
    speed: 34,
    route: [{ x: 3508, y: 76 }],
  },
  {
    id: 'staff-karanbir',
    name: 'Karanbir Gill',
    role: '10G Internet & IT Lead',
    isOfficeStaff: true,
    stationaryFacing: Math.PI / 2,
    chatLines: [
      'Sat Sri Akal! Welcome to Apex Corp’s redesigned 10G Fiber Internet Bar—fastest screens in Skyline Heights!',
      'Even Nisha from CyberTech Plaza respects our new optical switching stack!',
      'Need a stamina recharge or quick city data sync? Tap E right at the glowing fiber terminal beside me!',
    ],
    palette: { jacket: 0x155e75, accent: 0x38bdf8, pants: 0x0f172a, skin: 0xd9a882, hair: 0x18181b },
    speed: 34,
    route: [{ x: 3484, y: 148 }],
  },
  {
    id: 'staff-rajesh',
    name: 'Rajesh Deshmukh',
    role: 'Apex Branch Manager',
    isOfficeStaff: true,
    chatLines: [
      'Good to see you inside Apex Corp HQ! Walk right through—our glass lobby & Fiber-Net Hub are open to guests!',
      'Sid Sharma earned Employee of the Month three times running—steady, honest, and always first at his desk.',
      'Proud of our team here: Ananya at Reception, Sneha in Finance, and Raghav & Karanbir running the 10G Internet Wing!',
    ],
    palette: { jacket: 0x1e293b, accent: 0xf59e0b, pants: 0x0f172a, skin: 0xd5a07a, hair: 0x334155 },
    speed: 32,
    route: [
      { x: 3456, y: 74 },
      { x: 3456, y: 158 },
    ],
  },
  {
    id: 'hotel-meghna',
    name: 'Meghna Rao',
    role: 'Palm Grand Concierge',
    isOfficeStaff: true,
    stationaryFacing: 0,
    chatLines: [
      'Warm welcome to Palm Grand Hotel! Whether it is date night with Zoya or a peaceful break, our lounge and suite are yours!',
      'Our Sunset Dining Lounge has fresh mocktails and candlelit tables ready—just step up to the dining lounge and press E!',
      'Need to recover after a wild night in Hack City? Our east-wing Luxury Suite restores full energy and health!',
    ],
    palette: { jacket: 0x4c1d95, accent: 0xf59e0b, pants: 0x1e1b4b, skin: 0xdca886, hair: 0x18181b },
    speed: 32,
    route: [{ x: 2022, y: 628 }],
  },
  {
    id: 'hotel-rishi',
    name: 'Rishi Malhotra',
    role: 'Lounge Mixologist',
    isOfficeStaff: true,
    stationaryFacing: 0,
    chatLines: [
      'Evening! Tonight’s signature pour is Sunset Rose & Cardamom Mocktail—Zoya’s absolute favorite in Hack City!',
      'Step right to the candlelit table and press E for dinner and mocktails—great for stamina and great company!',
      'Good music, ocean breeze, zero police drama—Palm Grand is the best date spot on the Strip!',
    ],
    palette: { jacket: 0x1e293b, accent: 0xf472b6, pants: 0x0f172a, skin: 0xd5a07a, hair: 0x111827 },
    speed: 32,
    route: [{ x: 2068, y: 494 }],
  },
  {
    id: 'hotel-ayaan',
    name: 'DJ Ayaan',
    role: 'Resident Lounge DJ',
    isOfficeStaff: true,
    stationaryFacing: -Math.PI / 2,
    chatLines: [
      'Yo! Welcome to Palm Grand Sunset Lounge! Bring Zoya onto the glowing floor and press E to hit a groove together!',
      'Spinning smooth synth-pop and Mumbai midnight grooves all night—zero cover charge for VIP guests!',
      'The neon floor lights up whenever you two dance—best way to unwind after a city run!',
    ],
    palette: { jacket: 0x312e81, accent: 0x38bdf8, pants: 0x0f172a, skin: 0xcf9772, hair: 0x18181b },
    speed: 32,
    route: [{ x: 2246, y: 510 }],
  },
];

function getFriendlyCitizenLine(
  citId: string,
  weather: WorldState['weather'],
  cityEvent: WorldState['cityEvent'],
  inCarName: string | null,
  wantedLevel: number,
  isDirectChat: boolean
): string {
  const def = CITIZEN_DEFS.find((d) => d.id === citId);
  if (wantedLevel >= 2) {
    return isDirectChat
      ? 'Whoa—HCPD sirens are right on you! Stay safe and duck into a side alley!'
      : 'Whoa, police sirens! Keep your head down!';
  }
  if (inCarName && !isDirectChat) {
    return `Whoa, sweet ${inCarName.split(' ').pop()}! Smooth driving, friend!`;
  }
  if (!def?.isOfficeStaff && weather === 'Heavy Neon Rain' && (!isDirectChat || Math.random() < 0.35)) {
    return 'Brutal neon rain tonight—hope you have a dry spot nearby!';
  }
  if (!def?.isOfficeStaff && weather === 'Heatwave' && (!isDirectChat || Math.random() < 0.35)) {
    return 'Phew, this heatwave is wild! Grab cold water or iced chai soon!';
  }
  if (!def?.isOfficeStaff && cityEvent === 'Police Checkpoint Lockdown' && !isDirectChat) {
    return 'Traffic is crazy with these checkpoints—walking is way faster!';
  }
  if (def && def.chatLines.length > 0) {
    return def.chatLines[Math.floor(Math.random() * def.chatLines.length)];
  }
  return 'Hey there! Nice evening for a walk in Hack City!';
}

function getDistrictLabel(x: number, y: number): string {
  if (
    x >= PALM_GRAND_INTERIOR.x &&
    x <= PALM_GRAND_INTERIOR.x + PALM_GRAND_INTERIOR.w &&
    y >= PALM_GRAND_INTERIOR.y &&
    y <= PALM_GRAND_INTERIOR.y + PALM_GRAND_INTERIOR.h
  ) {
    if (x >= 2250 && y >= 585) return 'Palm Grand Hotel · Luxury Suite';
    if (x >= 2150 && y <= 575) return 'Palm Grand Hotel · Sunset Dance Lounge';
    if (x <= 2100 && y <= 575) return 'Palm Grand Hotel · Candlelit Dining';
    return 'Palm Grand Hotel · Grand Lobby';
  }
  if (
    x >= APEX_OFFICE_INTERIOR.x &&
    x <= APEX_OFFICE_INTERIOR.x + APEX_OFFICE_INTERIOR.w &&
    y >= APEX_OFFICE_INTERIOR.y &&
    y <= APEX_OFFICE_INTERIOR.y + APEX_OFFICE_INTERIOR.h
  ) {
    if (x >= 3470 && y <= 172) return 'Apex Corp · 10G Fiber Internet Hub';
    return 'Apex Corp Office · Interior';
  }
  if (x >= 3210 && y < 240) return 'Apex Corp Office Plaza';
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
  if (x >= 1920 && y >= 960) return 'HCPD Central Precinct';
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
    const gl = probe.getContext('webgl2',{powerPreference:'high-performance'}) || probe.getContext('webgl',{powerPreference:'high-performance'});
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
  graphicsMode = 'auto', onRenderStats,
  deliveryStep, directorTarget, directorStrategy, directorCommand, directorOpen, onDirectorPosition, onDirectorInteract,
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
  onPoliceCarHit,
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
  onOfficeChaiBreak,
  onInternetTerminalUse,
  onPalmHotelActivity,
  onCitizenInteract,
}: HackCityWorldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const radarRef = useRef<HTMLCanvasElement | null>(null);

  const directorRef=useRef({deliveryStep,directorTarget,directorStrategy,directorOpen,onDirectorPosition,onDirectorInteract});
  directorRef.current={deliveryStep,directorTarget,directorStrategy,directorOpen,onDirectorPosition,onDirectorInteract};
  const lastDirectorCommand=useRef(0);
  const worldRef = useRef(world);
  worldRef.current = world;
  const graphicsRef=useRef({graphicsMode,onRenderStats});
  graphicsRef.current={graphicsMode,onRenderStats};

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
  const onPoliceCarHitRef = useRef(onPoliceCarHit);
  onPoliceCarHitRef.current = onPoliceCarHit;
  const lastPoliceCarHitAtRef = useRef(0);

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

  const onOfficeChaiBreakRef = useRef(onOfficeChaiBreak);
  onOfficeChaiBreakRef.current = onOfficeChaiBreak;

  const onInternetTerminalUseRef = useRef(onInternetTerminalUse);
  onInternetTerminalUseRef.current = onInternetTerminalUse;

  const onPalmHotelActivityRef = useRef(onPalmHotelActivity);
  onPalmHotelActivityRef.current = onPalmHotelActivity;

  const onCitizenInteractRef = useRef(onCitizenInteract);
  onCitizenInteractRef.current = onCitizenInteract;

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
  const [goMenuOpen, setGoMenuOpen] = useState(false);
  const [controlsHelpOpen, setControlsHelpOpen] = useState(false);
  const [radarExpanded, setRadarExpanded] = useState(false);
  const [radarHoverLabel, setRadarHoverLabel] = useState<string | null>(null);
  const topRightControlsRef = useRef<HTMLDivElement | null>(null);
  const radarExpandedRef = useRef(false);
  radarExpandedRef.current = radarExpanded;
  const activeNpcIdRef = useRef<NpcId>(activeNpcId);
  activeNpcIdRef.current = activeNpcId;

  useEffect(() => subscribeSfxMute(setSfxMutedState), []);

  useEffect(() => {
    if (!goMenuOpen && !controlsHelpOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        topRightControlsRef.current &&
        !topRightControlsRef.current.contains(e.target as Node)
      ) {
        setGoMenuOpen(false);
        setControlsHelpOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGoMenuOpen(false);
        setControlsHelpOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [goMenuOpen, controlsHelpOpen]);

  const keysRef = useRef<Set<string>>(new Set());
  const dpadRef = useRef({ up: false, down: false, left: false, right: false });
  const boostRef = useRef(false);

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
    rohan: {
      x: NPC_PLACEMENTS.rohan.x,
      y: NPC_PLACEMENTS.rohan.y,
      waypointIdx: 0,
      waitTimer: 1.8,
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
      destinationLabel: 'Starlight Casino',
      activityLabel: 'Running High-Roller Floor',
      routineTimer: 4.8,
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
    nisha: {
      x: NPC_PLACEMENTS.nisha.x,
      y: NPC_PLACEMENTS.nisha.y,
      waypointIdx: 0,
      waitTimer: 1.4,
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
      destinationLabel: 'Cybertech HQ',
      activityLabel: 'Sweeping Grid Telemetry',
      routineTimer: 3.9,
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
    kabir: {
      x: NPC_PLACEMENTS.kabir.x,
      y: NPC_PLACEMENTS.kabir.y,
      waypointIdx: 0,
      waitTimer: 2.2,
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
      destinationLabel: 'Neon Night Market',
      activityLabel: 'Firing Up the Night Wok',
      routineTimer: 5.4,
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
    maya: {
      x: NPC_PLACEMENTS.maya.x,
      y: NPC_PLACEMENTS.maya.y,
      waypointIdx: 0,
      waitTimer: 1.6,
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
      destinationLabel: 'Sunset Cinema',
      activityLabel: 'Framing Neon Street Reel',
      routineTimer: 4.2,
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
    devika: {
      x: NPC_PLACEMENTS.devika.x,
      y: NPC_PLACEMENTS.devika.y,
      waypointIdx: 0,
      waitTimer: 2.4,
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
      destinationLabel: 'East Bay Resort',
      activityLabel: 'Hosting VIP Cabana Deck',
      routineTimer: 6.0,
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
    tariq: {
      x: NPC_PLACEMENTS.tariq.x,
      y: NPC_PLACEMENTS.tariq.y,
      waypointIdx: 0,
      waitTimer: 2.1,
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
      destinationLabel: 'Harbor Pier 9',
      activityLabel: 'Checking Harbor Tides',
      routineTimer: 5.8,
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
    sid: {
      x: NPC_PLACEMENTS.sid.x,
      y: NPC_PLACEMENTS.sid.y,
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
      destinationLabel: 'Apex Corp Office Plaza',
      activityLabel: 'Crunching Q4 Spreadsheets',
      routineTimer: 6.4,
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
    x: coastDemo ? 1098 : NPC_PLACEMENTS[activeNpcId].spawnPlayerX,
    y: coastDemo ? 1825 : NPC_PLACEMENTS[activeNpcId].spawnPlayerY,
    angle: coastDemo ? .18 : Math.PI, // 2D heading in radians (0 = +X, PI/2 = +Z)
    walkCycle: 0,
    strideSpeed: 0,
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
    follow: createFollowCamera(playerRef.current.angle),
    distance: CLOSE_CHASE_DISTANCE,
    dragging: false,
  });

  const waypointRef = useRef<{ x: number; y: number } | null>(null);
  const vehiclesRef = useRef<ParkedVehicle[]>(
    INITIAL_VEHICLES.map((v) => ({ ...v }))
  );

  const trafficRef = useRef<TrafficVehicle[]>(createAmbientTraffic());
  const citizensRef = useRef<AmbientCitizen[]>([]);
  const claimedRef = useRef(new Set<string>());
  const streetRigsRef = useRef(new Map<string,VehicleRig>());
  const driveRigsRef = useRef(new Map<string,VehicleRig>());
  const pursuitRef = useRef<PolicePursuitUnit[]>([]);
  // Every moving actor queries the most recent positions of every other actor.
  const transfer=useRef<Transfer|null>(null);
  const chaseBody=useRef<Body|null>(null);
  const dynamicBodies = (ignore:string):Body[] => {
    const bodies:Body[]=[];
    if(chaseBody.current&&ignore!==chaseBody.current.id)bodies.push(chaseBody.current);
    const boarding=transfer.current;
    if(boarding&&!boarding.path.length&&ignore!=='player'){
      bodies.push({id:'door-zone',shape:circle(boarding.stand.x,boarding.stand.y,9)});
      if(boarding.driver)bodies.push({id:'driver-zone',shape:circle(boarding.stepOut.x,boarding.stepOut.y,NPC_RADIUS)});
    }
    for (const v of vehiclesRef.current) {
      const id='vehicle:'+v.id;
      if(id!==ignore)bodies.push({id,shape:vehicleShape(v,isStreetCar(v.id),v.kind)});
    }
    for(const v of trafficRef.current)if(v.active!==false&&v.id!==ignore)bodies.push({id:v.id,shape:vehicleShape(v,true,v.kind)});
    for (const c of citizensRef.current) if (c.id !== ignore) bodies.push({id:c.id,shape:circle(c.x,c.y,NPC_RADIUS)});
    for (const cop of pursuitRef.current) if(cop.active && cop.id !== ignore) bodies.push({id:cop.id,shape:vehicleShape(cop,true)});
    for(const id of NPC_ORDER) {
      const key='npc:'+id,agent=npcAgentsRef.current[id];
      if(key!==ignore && companionInCarRef.current !== id)bodies.push({id:key,shape:circle(agent.x,agent.y,NPC_RADIUS)});
    }
    const p=playerRef.current;
    if(ignore!=='player'&&!p.inVehicleId)bodies.push({id:'player',shape:circle(p.x,p.y,PLAYER_RADIUS)});
    return bodies;
  };
  const frameDynamicIndexRef = useRef<DynamicCollisionIndex | null>(null);
  const checkpointActive=()=>worldRef.current.cityEvent==='Police Checkpoint Lockdown';
  const walkerBlocked=(id:string,radius:number,checkpoint=checkpointActive())=>{
    const shared=frameDynamicIndexRef.current;
    if(shared)return (pos:Point)=>cityPhysics.blocked(circle(pos.x,pos.y,radius),{checkpoint,allowPier:true,dynamicIndex:shared,ignoreId:id});
    const dynamicIndex=createDynamicCollisionIndex(dynamicBodies(id));
    return (pos:Point)=>cityPhysics.blocked(circle(pos.x,pos.y,radius),{checkpoint,allowPier:true,dynamicIndex});
  };
  const carBlocked=(id:string,ambient=false,checkpoint=checkpointActive())=>{
    const shared=frameDynamicIndexRef.current;
    if(shared)return (pos:VehiclePose)=>cityPhysics.blocked(vehicleShape(pos,ambient),{checkpoint,ambient,allowPier:!ambient,dynamicIndex:shared,ignoreId:id});
    const dynamicIndex=createDynamicCollisionIndex(dynamicBodies(id));
    return (pos:VehiclePose)=>cityPhysics.blocked(vehicleShape(pos,ambient),{checkpoint,ambient,allowPier:!ambient,dynamicIndex});
  };
  const doorCorridorBlocked=(carId:string,checkpoint=checkpointActive(),bodyId="vehicle:"+carId)=>{
    const shared=frameDynamicIndexRef.current;
    if(shared)return (pos:Point)=>cityPhysics.blocked(circle(pos.x,pos.y,PLAYER_RADIUS),{checkpoint,allowPier:true,dynamicIndex:shared,ignoreId:'player',ignoreId2:bodyId});
    const dynamicIndex=createDynamicCollisionIndex(dynamicBodies('player').filter(body=>body.id!==bodyId));
    return (pos:Point)=>cityPhysics.blocked(circle(pos.x,pos.y,PLAYER_RADIUS),{checkpoint,allowPier:true,dynamicIndex});
  };
  const reachableCar=(p:Point,checkpoint=checkpointActive())=>
    nearestVehicle(p,vehiclesRef.current,trafficRef.current,pursuitRef.current,
      (car,id)=>clearSegment(p,car,doorCorridorBlocked(car.id,checkpoint,id)));
  // Cached navigation paths are calculated only when a goal changes or a route is obstructed.
  const routesRef=useRef(new Map<string,PendingRoute>());
  const navBudgetRef=useRef(createNavigationBudget());
  const routePoint=(id:string,from:Point,goal:Point,blocked:(p:Point)=>boolean,now:number)=>{
    let route=routesRef.current.get(id);
    const changed=!route||Math.hypot(route.goal.x-goal.x,route.goal.y-goal.y)>12;
    const due=!route||now>=route.retryAt;
    const player=id==='player';
    if((!route?.planner&&(changed&&(player||due)||(!route?.points&&due)))||(player&&changed)){
      // Nearby clear routes are cheap; longer or obstructed routes run in a capped cooperative queue.
      if(Math.hypot(goal.x-from.x,goal.y-from.y)<180&&clearSegment(from,goal,blocked)){
        route={goal:{...goal},points:[{...goal}],retryAt:now+300};
      }else{
        route={goal:{...goal},points:null,retryAt:now+700,planner:planWalkSteps({...from},{...goal},blocked)};
      }
      routesRef.current.set(id,route);
    }
    if(!route||!route.points)return {point:null,done:false};
    while(route.points.length&&Math.hypot(route.points[0].x-from.x,route.points[0].y-from.y)<(player && route.points.length===1 ? .5 : 4))route.points.shift();
    return {point:route.points[0]??null,done:route.points.length===0};
  };
  const replanIfBlocked=(id:string,now:number)=>{
    const route=routesRef.current.get(id);
    if(route&&!route.planner&&now>=route.retryAt){route.points=null;route.retryAt=now;}
  };
  const seatSide=useRef(1);
  const parking=useRef<{car:ParkedVehicle;from:VehiclePose;to:VehiclePose;t:number;duration:number}|null>(null);
  const [boardingHint,setBoardingHint]=useState('');
  const hintUntil=useRef(0);
  const hint=(text:string)=>{setBoardingHint(text);hintUntil.current=Date.now()+2300;};
  const cancelTransfer=()=>{
    const job=transfer.current;
    if(job){
      job.rig.doors?.forEach(door=>door.rotation.y=0);
      if(job.driver)seatPose(job.driver,job.car,1,1);
    }
    transfer.current=null;parking.current=null;
  };
  const bikeBlocked=(id:string)=>{
    const index=createDynamicCollisionIndex(dynamicBodies('vehicle:'+id));
    return (pose:VehiclePose)=>cityPhysics.blocked(vehicleShape(pose,false,'bike'),{allowPier:true,checkpoint:checkpointActive(),dynamicIndex:index});
  };
  const exitDrivenCar=(park=true)=>{
    if(transfer.current||parking.current)return false;
    const p=playerRef.current;
    if(!p.inVehicleId)return true;
    const car=vehiclesRef.current.find(v=>v.id===p.inVehicleId);
    if(!car){p.inVehicleId=null;onVehicleChangeRef.current?.(null);return true;}
    car.speed=0;
    const rig=driveRigsRef.current.get(car.id);
    if(rig?.doors){
      const access=chooseDoor(car,p,true,false,walkerBlocked('player',PLAYER_RADIUS),doorCorridorBlocked(car.id),seatSide.current);
      if(!access){hint('Doors blocked · move the car');return false;}
      transfer.current={...access,car,rig,exit:true,time:0};
      return true;
    }
    if(park&&car.kind==='bike'&&ROAD_RECTS.some(r=>car.x>=r.x&&car.x<=r.x+r.w&&car.y>=r.y&&car.y<=r.y+r.h)){
      const to=curbSpot(car,bikeBlocked(car.id));
      if(!to){hint('No clear parking path · move closer to a curb');return false;}
      const d=Math.hypot(to.x-car.x,to.y-car.y);
      parking.current={car,from:{...car},to,t:0,duration:Math.max(.48,d/65)};
      return true;
    }
    const exit=findVehicleExit(car,walkerBlocked('player',PLAYER_RADIUS),doorCorridorBlocked(car.id));
    // Stay safely seated when all doors are obstructed.
    if(!exit)return false;
    p.x=exit.x;p.y=exit.y;p.inVehicleId=null;
    onVehicleChangeRef.current?.(null);
    waypointRef.current=null;routesRef.current.delete('player');
    return true;
  };
  const startWalkTo=(point:Point)=>{
    if(!exitDrivenCar())return false;
    waypointRef.current=point;routesRef.current.delete('player');return true;
  };

  const [hud, setHud] = useState<HudState>({
    nearbyNpcId: activeNpcId,
    nearbyMeetingPartnerId: null,
    nearbyCitizen: null,
    nearOfficeChai: false,
    nearInternetHub: false,
    nearHotelActivity: null,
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
    labels: Object.fromEntries(
      NPC_ORDER.map((id) => [
        id,
        { id, x: 0, y: 0, visible: false, bubbleText: null, activityLabel: null, inMeeting: false },
      ])
    ) as Record<NpcId, ProjectedNpcLabel>,
    citizenBarks: [],
  });

  // Fast-travel to an NPC's LIVE roaming position when selecting an NPC card in sidebar (disabled while locked in lockup)
  useEffect(() => {
    if (!teleportTarget) return;
    cancelTransfer();
    if (playerStateRef.current.lockupUntil > Date.now()) return;
    const spot = NPC_PLACEMENTS[teleportTarget.npcId];
    const agent = npcAgentsRef.current[teleportTarget.npcId];
    const p=playerRef.current;
    const safe=nearestClear({x:agent.x,y:agent.y+42},walkerBlocked('player',PLAYER_RADIUS),130) ?? nearestClear({x:spot.spawnPlayerX,y:spot.spawnPlayerY},walkerBlocked('player',PLAYER_RADIUS),130);
    if(!safe)return;
    const oldCar=vehiclesRef.current.find(v=>v.id===p.inVehicleId);
    if(oldCar)oldCar.speed=0;
    p.inVehicleId=null;
    onVehicleChangeRef.current?.(null);
    p.x=safe.x;p.y=safe.y;
    p.angle=Math.atan2(agent.y-safe.y,agent.x-safe.x);
    recenterFollowCamera(cameraCtrlRef.current.follow,p.angle);
    waypointRef.current=null;
    routesRef.current.delete('player');
  }, [teleportTarget]);

  // On-demand "Watch Live Meeting": bring two NPCs face-to-face on Vice Strip & position player nearby to watch
  useEffect(() => {
    if (!summonMeeting) return;
    cancelTransfer();
    if (playerStateRef.current.lockupUntil > Date.now()) return;
    const a = npcAgentsRef.current[summonMeeting.npcAId];
    const b = npcAgentsRef.current[summonMeeting.npcBId];
    if (!a || !b) return;

    const spotX = 1210;
    const spotY = 746;
    const safeA=nearestClear({x:spotX-36,y:spotY},walkerBlocked('npc:'+summonMeeting.npcAId,NPC_RADIUS),100);
    if(!safeA)return;
    a.x=safeA.x;a.y=safeA.y;
    const safeB=nearestClear({x:spotX+36,y:spotY},walkerBlocked('npc:'+summonMeeting.npcBId,NPC_RADIUS),100);
    if(!safeB)return;
    b.x=safeB.x;b.y=safeB.y;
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
    const safePlayer=nearestClear({x:spotX,y:spotY+95},walkerBlocked('player',PLAYER_RADIUS),100);
    if(safePlayer){playerRef.current.x=safePlayer.x;playerRef.current.y=safePlayer.y;}
    playerRef.current.angle = -Math.PI / 2;
    recenterFollowCamera(cameraCtrlRef.current.follow,playerRef.current.angle);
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
      zoya.activityLabel = 'Distracting HCPD!';
      zoya.barkText = 'OYE OFFICER!! Someone stole my scooter down Palm Ave—chase THEM!';
      zoya.barkUntil = now + 6000;
      zoya.lastBarkAt = now;
    }
  }, [zoyaCommandSignal]);

  const toggleVehicleAction = () => {
    if(transfer.current||parking.current)return;
    if (playerStateRef.current.lockupUntil > Date.now()) return;
    const p = playerRef.current;
    if (p.inVehicleId) {
      exitDrivenCar();
      return;
    }

    const choice=reachableCar(p);
    if (choice) {
      const {vehicle:best,source}=choice;
      const model=source?streetRigsRef.current.get(best.id):driveRigsRef.current.get(best.id);
      if(!model)return;
      if(model.doors){
        const access=chooseDoor(best,p,false,!!model.occupant,walkerBlocked('player',PLAYER_RADIUS),
          doorCorridorBlocked(best.id,checkpointActive(),source?best.id:'vehicle:'+best.id));
        if(!access){hint('Door blocked · approach the other side');return;}
        transfer.current={...access,car:best,rig:model,exit:false,time:0,driver:model.occupant};
        best.speed=0;
      }
      if(source){
        const rig=streetRigsRef.current.get(best.id);
        if(!rig)return;
        source.active=false;
        claimedRef.current.add(best.id);
        vehiclesRef.current.push(best);
        driveRigsRef.current.set(best.id,rig);
        rig.group.visible=true;
        for(const lamp of [rig.sirenRed,rig.sirenBlue]){
          if(lamp)(lamp.material as THREE.MeshStandardMaterial).emissiveIntensity=.15;
        }
      }
      if(transfer.current){
        waypointRef.current=null;routesRef.current.delete('player');
        return;
      }
      p.inVehicleId = best.id;
      p.x = best.x;
      p.y = best.y;
      p.angle = best.angle;
      onVehicleChangeRef.current?.(best.name);
      waypointRef.current = null;
      routesRef.current.delete('player');
    }
  };

  const progress=useRef(beginJob(''));
  const field=useRef<ReturnType<typeof jobFrame>|null>(null);
  const questPoint=(q:SideQuest)=>q.job && progress.current.id===q.id && field.current
    ? {x:field.current.x,y:field.current.y} : {x:q.targetX,y:q.targetY};
  const resolveQuest=()=>{
    if(transfer.current||parking.current)return false;
    const q=activeQuestRef.current,p=playerRef.current;
    if(!q||q.status!=='active'||playerStateRef.current.lockupUntil>Date.now())return false;
    if(q.job){
      const ride=vehiclesRef.current.find(v=>v.id===p.inVehicleId);
      if(progress.current.id!==q.id||!jobFrame(q,progress.current,p,ride,0).ready)return false;
      if(interactJob(q,progress.current,p,ride))onCompleteQuestRef.current?.(q.id);
      waypointRef.current=null;
      return true;
    }
    if(Math.hypot(q.targetX-p.x,q.targetY-p.y)>=125)return false;
    onCompleteQuestRef.current?.(q.id);
    return true;
  };
  const triggerTalkAction = () => {
    if(transfer.current||parking.current)return;
    if(directorRef.current.onDirectorInteract?.())return;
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
    if(resolveQuest())return;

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
      return;
    }

    // Check Sid's Office Filter-Chai Station interaction
    const chaiDist = Math.hypot(
      SID_OFFICE_PLAZA.chaiStationX - p.x,
      SID_OFFICE_PLAZA.chaiStationY - p.y
    );
    if (chaiDist < 76) {
      onOfficeChaiBreakRef.current?.();
      return;
    }

    // Check Apex Corp 10G Fiber Internet Hub Terminal interaction
    const netDist = Math.hypot(
      APEX_OFFICE_INTERIOR.internetHubX - p.x,
      APEX_OFFICE_INTERIOR.internetHubY - p.y
    );
    if (netDist < 42) {
      onInternetTerminalUseRef.current?.();
      return;
    }

    // Check Palm Grand Hotel Date-Night & Recovery Activities (Dinner, Dance Floor, Luxury Suite Rest)
    const dinnerDist = Math.hypot(
      PALM_GRAND_INTERIOR.dinnerX - p.x,
      PALM_GRAND_INTERIOR.dinnerY - p.y
    );
    if (dinnerDist < 48) {
      onPalmHotelActivityRef.current?.('dinner');
      return;
    }
    const danceDist = Math.hypot(
      PALM_GRAND_INTERIOR.danceX - p.x,
      PALM_GRAND_INTERIOR.danceY - p.y
    );
    if (danceDist < 48) {
      onPalmHotelActivityRef.current?.('dance');
      return;
    }
    const restDist = Math.hypot(
      PALM_GRAND_INTERIOR.restX - p.x,
      PALM_GRAND_INTERIOR.restY - p.y
    );
    if (restDist < 48) {
      onPalmHotelActivityRef.current?.('rest');
      return;
    }

    // Check nearby normal street citizen for friendly everyday interaction
    let nearestCit: AmbientCitizen | null = null;
    let bestCitDist = 96;
    for (const cit of citizensRef.current) {
      if (cit.stunTimer > 0 || cit.panicTimer > 0) continue;
      const d = Math.hypot(cit.x - p.x, cit.y - p.y);
      if (d < bestCitDist) {
        bestCitDist = d;
        nearestCit = cit;
      }
    }
    if (nearestCit) {
      const nowChat = Date.now();
      const line = getFriendlyCitizenLine(
        nearestCit.id,
        worldRef.current.weather,
        worldRef.current.cityEvent,
        null,
        playerStateRef.current.wantedLevel,
        true
      );
      nearestCit.chatPauseUntil = nowChat + 4600;
      nearestCit.interactCooldownUntil = nowChat + 2500;
      nearestCit.lastAutoGreetAt = nowChat;
      nearestCit.barkText = line;
      nearestCit.barkUntil = nowChat + 5600;
      nearestCit.barkKind = 'friendly';
      onCitizenInteractRef.current?.({
        citizenId: nearestCit.id,
        citizenName: nearestCit.name,
        role: nearestCit.role,
        line,
      });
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

  useEffect(()=>{
    const cmd=directorCommand;if(!cmd||cmd.id===lastDirectorCommand.current)return;
    lastDirectorCommand.current=cmd.id;
    if(cmd.action==='stop'){keysRef.current.clear();waypointRef.current=null;routesRef.current.delete('player');const car=vehiclesRef.current.find(v=>v.id===playerRef.current.inVehicleId);if(car)car.speed=0;}
    else if(cmd.action==='navigate'&&cmd.target&&playerStateRef.current.lockupUntil<=Date.now())startWalkTo(cmd.target);
    else if(cmd.action==='vehicle')toggleVehicleAction();
    else if(cmd.action==='interact')triggerTalkAction();
    else if(cmd.action==='camera')toggleCameraMode();
    else if(cmd.action==='medkit')onUseMedkitRef.current?.();
  },[directorCommand]);
  useEffect(()=>{if(directorOpen){keysRef.current.clear();}},[directorOpen]);

  // Keyboard listener (ignores inputs/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if(directorRef.current.directorOpen)return;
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
        e.preventDefault();
        keysRef.current.add(key);
        if (key !== 'q' && key !== 'r') waypointRef.current = null;
      } else if (e.repeat) {
        return;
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

    let isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        // Native hardware edge smoothing: no jagged, pixelated building borders.
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglLost(true);
      return;
    }

    const actualGl=renderer.getContext();
    const gpuExtension=actualGl.getExtension('WEBGL_debug_renderer_info');
    const gpuName=String(actualGl.getParameter(gpuExtension?gpuExtension.UNMASKED_RENDERER_WEBGL:actualGl.RENDERER)||'Unknown GPU');
    const rendererAA=actualGl.getContextAttributes()?.antialias===true;
    isSoftwareGl=/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName)||(!gpuExtension&&isSoftwareGl);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    const mobile = matchMedia('(pointer: coarse)').matches;
    const quality=createRenderQuality(mobile,isSoftwareGl,graphicsRef.current.graphicsMode);
    const pacer=createFramePacer(60);
    let viewportWidth=0, viewportHeight=0;
    renderer.shadowMap.enabled = RENDER_TIERS[quality.tier].shadowMs!==Infinity;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.filter = 'contrast(1.025) saturate(1.045)';
    canvas.style.touchAction = 'none';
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

    const initialTheme = computeCityVisualTheme(
      worldRef.current.clockMinutes,
      worldRef.current.weather
    );
    let lastThemeKey = '';
    let renderTheme = initialTheme;
    const scene = new THREE.Scene();
    scene.background = null;
    const initialFog=renderFogRange(quality.tier,initialTheme.fogDensityMult);
    scene.fog = new THREE.Fog(initialTheme.fogHex,initialFog.near,initialFog.far);

    const envTarget = isSoftwareGl ? null : bayEnvironment(renderer);
    const envTex = envTarget?.texture ?? null;
    scene.environment = envTex;
    headland(scene);

    const camera = new THREE.PerspectiveCamera(56, 1, 0.12, RENDER_TIERS[quality.tier].far);
    // Desktop-only Emissive + Bloom post-processing (mobile keeps native zero-overhead rendering)
    const grade=filmPass();
    let composer: EffectComposer | null = null;
    if (!mobile && !isSoftwareGl) {
      const buffer=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
      buffer.samples=quality.tier===0?Math.min(4,renderer.capabilities.maxSamples):0;
      composer = new EffectComposer(renderer,buffer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight)),
        0.21, // subtle cinematic glow
        0.45, // radius
        1.08  // threshold (only bright neon/headlights/tail-lights bloom)
      );
      composer.addPass(bloomPass);
      composer.addPass(grade);
      composer.addPass(new OutputPass());
    }
    const initX = playerRef.current.x / SCALE;
    const initZ = playerRef.current.y / SCALE;
    const initYaw = behindYaw(playerRef.current.angle);
    camera.position.set(initX + Math.sin(initYaw) * CLOSE_CHASE_DISTANCE, CLOSE_CHASE_HEIGHT, initZ + Math.cos(initYaw) * CLOSE_CHASE_DISTANCE);
    camera.lookAt(initX, WALK_FOCUS_HEIGHT, initZ);

    // Balanced 3-Point Warm/Cool Vice City Night Lighting
    const hemiLight = new THREE.HemisphereLight(initialTheme.hemiSkyHex, initialTheme.hemiGroundHex, initialTheme.hemiIntensity);
    scene.add(hemiLight);

    const moonKey = new THREE.DirectionalLight(initialTheme.keyLightHex, initialTheme.keyLightIntensity);
    moonKey.position.set(initX + 90, 95, initZ - 45);
    moonKey.target.position.set(initX, 0, initZ);
    moonKey.castShadow = renderer.shadowMap.enabled;
    if (!isSoftwareGl) {
      moonKey.shadow.mapSize.setScalar(mobile?1024:2048);
      moonKey.shadow.radius = 2.1;
      moonKey.shadow.bias = -0.0004;
      moonKey.shadow.normalBias = 0.025;
      moonKey.shadow.camera.near = 20;
      moonKey.shadow.camera.far = 260;
      moonKey.shadow.camera.left = -48;
      moonKey.shadow.camera.right = 48;
      moonKey.shadow.camera.top = 48;
      moonKey.shadow.camera.bottom = -48;
      moonKey.shadow.bias = -0.0005;
      moonKey.shadow.normalBias = 0.04;
    }
    scene.add(moonKey, moonKey.target);
    const keyOffset = new THREE.Vector3(...initialTheme.keyLightPos);

    const neonRimLight = new THREE.DirectionalLight(initialTheme.rimLightHex, initialTheme.rimLightIntensity);
    neonRimLight.position.set(-80, 45, 160);
    scene.add(neonRimLight);

    // Dynamic landmark point lights (pooled to just 2 total PointLights for fast PBR fragment shaders)
    const bankStrobeLight = new THREE.PointLight(0xef4444, 0, 45, 1.5);
    bankStrobeLight.position.set(26, 7.5, 22);
    scene.add(bankStrobeLight);

    // Single pooled accent/interior light that smoothly tracks whichever interior or hero landmark is nearest
    const localGlowLight = new THREE.PointLight(0xf59e0b, 14, 38, 1.5);
    localGlowLight.position.set(152.5, 5.5, 73.5);
    scene.add(localGlowLight);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const shadowTex = createContactShadowTexture();
    const asphaltTex = createSurfaceTexture('asphalt',maxAniso);
    const pavingTex = createSurfaceTexture('paving',maxAniso);
    const woodTex = createSurfaceTexture('wood',maxAniso);
    const waterTex = createSurfaceTexture('water',maxAniso);
    waterTex.repeat.set(69,61);

    // ==================== GROUND, ROADS & EXPANSIVE OCEAN ====================
    // Infinite-feeling coastal ocean extending far into horizon fog (no floating box!)
    const oceanMat = new THREE.MeshStandardMaterial({
      color: initialTheme.oceanHex,
      map: waterTex,
      bumpMap: waterTex,
      bumpScale: .064,
      roughness: 0.28,
      metalness: 0.44,
    });
    const oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1180, 1050, isSoftwareGl?1:384, isSoftwareGl?1:352),
      oceanMat
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(WORLD_WIDTH / (2 * SCALE), -0.45, WORLD_HEIGHT / (2 * SCALE));
    scene.add(oceanMesh);
    const tide=isSoftwareGl?null:oceanLight(oceanMesh,scene,renderer);

    // Lightweight GPU-friendly exhaust smoke & tire dust particle system for cars & bikes
    const EXHAUST_COUNT = 96;
    const exhaustPos = new Float32Array(EXHAUST_COUNT * 3);
    const exhaustVel = new Float32Array(EXHAUST_COUNT * 3);
    const exhaustLife = new Float32Array(EXHAUST_COUNT);
    for (let i = 0; i < EXHAUST_COUNT; i++) {
      exhaustPos[i * 3 + 1] = -999;
      exhaustLife[i] = 0;
    }
    const exhaustGeo = new THREE.BufferGeometry();
    exhaustGeo.setAttribute('position', new THREE.BufferAttribute(exhaustPos, 3));
    exhaustGeo.setAttribute('life',new THREE.BufferAttribute(exhaustLife,1));
    const exhaustMat = new THREE.PointsMaterial({
      color: 0xdbe4ee,
      size: 0.68,
      map:shadowTex,
      transparent: true,
      opacity: 0.49,
      depthWrite: false,
    });
    exhaustMat.onBeforeCompile=s=>{
      s.vertexShader='attribute float life; varying float fade;\n'+s.vertexShader.replace('gl_PointSize = size;',`
        fade=smoothstep(0.,.42,life);
        gl_PointSize=size*(1.35-clamp(life,0.,1.));`);
      s.fragmentShader='varying float fade;\n'+s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=fade;\n#include <opaque_fragment>');
    };
    const exhaustPoints = new THREE.Points(exhaustGeo, exhaustMat);
    exhaustPoints.frustumCulled = false;
    scene.add(exhaustPoints);
    let exhaustCursor = 0;
    let exhaustEmitAccum = 0;

    // City landmass sidewalk slab
    const sidewalkMesh = new THREE.Mesh(
      tileTop(new THREE.BoxGeometry(WORLD_WIDTH / SCALE, .6, WATER_RECT.y / SCALE), WORLD_WIDTH/SCALE,WATER_RECT.y/SCALE,4),
      new THREE.MeshStandardMaterial({
        color: 0xd8d3c8,
        map:pavingTex,
        bumpMap:pavingTex,
        bumpScale:.017,
        roughness: 0.86,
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

    // Harbor Pier 9 Wooden Deck extending into the ocean
    for (const pier of [PIER_RECT, EAST_PIER_RECT]) {
    const pierMesh = new THREE.Mesh(
      tileTop(new THREE.BoxGeometry(pier.w / SCALE, .5, pier.h / SCALE),pier.w/SCALE,pier.h/SCALE,4),
      new THREE.MeshStandardMaterial({
        color: 0xbf9471,
        map:woodTex,
        bumpMap:woodTex,
        bumpScale:.034,
        roughness: 0.88,
        metalness: 0.05,
      })
    );
    pierMesh.position.set(
      (pier.x + pier.w / 2) / SCALE,
      -0.24,
      (pier.y + pier.h / 2) / SCALE
    );
    pierMesh.receiveShadow = true;
    scene.add(pierMesh);
    }

    const { group: roadNetwork, material: roadMat } = createRoadNetwork(SCALE,asphaltTex);
    scene.add(roadNetwork);
    // Static meshes never need to recompute transforms or revisit their children each frame.
    const freezeStatic=(root:THREE.Object3D)=>{
      root.updateMatrixWorld(true);
      root.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;});
      root.updateMatrixWorld=()=>{};
    };
    freezeStatic(roadNetwork);

    // Skip whole off-camera visual groups, preserving nearby shadow casters.
    const retiredGeometries=new Set<THREE.BufferGeometry>();
    let batchedDrawCalls=0;
    const batchRig=(rig:{group:THREE.Group})=>{
      batchedDrawCalls+=batchRigidMeshes(rig.group,rigControls(rig),retiredGeometries);
    };
    const skipHiddenMatrices=(object:THREE.Object3D)=>{
      const update=object.updateMatrixWorld.bind(object);
      object.updateMatrixWorld=(force?:boolean)=>{if(object.visible)update(force);};
    };
    const cullables:{root:THREE.Object3D;wrapper:THREE.Group;radius:number;centerY:number;detail?:THREE.Group;proxy?:THREE.Group}[]=[];
    const addCullable=(root:THREE.Object3D,radius:number,centerY=0,stationary=false,proxy?:THREE.Group)=>{
      const wrapper=new THREE.Group();
      let detail:THREE.Group|undefined;
      if(proxy){
        detail=new THREE.Group();detail.add(root);skipHiddenMatrices(detail);
        proxy.visible=false;wrapper.add(detail,proxy);
      }else wrapper.add(root);
      scene.add(wrapper);
      if(stationary) freezeStatic(wrapper);
      else {
        // Three normally visits even invisible descendants during its matrix update.
        // Actor simulation continues unchanged; only off-camera visual matrices are skipped.
        const update=wrapper.updateMatrixWorld.bind(wrapper);
        wrapper.updateMatrixWorld=(force?:boolean)=>{if(wrapper.visible)update(force);};
      }
      cullables.push({root,wrapper,radius,centerY,detail,proxy});
    };
    const visibilityFrustum=new THREE.Frustum(), viewProjection=new THREE.Matrix4();
    const visibilitySphere=new THREE.Sphere();
    for (const b of BUILDINGS) {
      if (b.id === 'apex-tower' || b.id === 'ocean-motel') continue; // Replaced by walkable 3D interiors below
      const building=createCityBuilding(b,SCALE,maxAniso);
      // Tall roofs and exterior decorations are included in the conservative sphere.
      const height=cityBuildingHeight(b);
      addCullable(building,Math.hypot(b.w/SCALE/2,b.h/SCALE/2,height/2)+8,height/2,true);
    }
    const landscaping=createStreetLandscaping(SCALE);
    scene.add(landscaping);freezeStatic(landscaping);

    // Distant Perimeter Skyline Silhouette Towers framing the Big City horizon
    const silhouetteMat = new THREE.MeshStandardMaterial({
      color: 0x959493,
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
      addCullable(tower,Math.hypot(h/2,25),0,true);
    }

    // 3D Swaying Palm Trees
    const palmGroups: Array<{ group: THREE.Group; crown: THREE.Group; phase: number; setLowDetail:(low:boolean)=>void; low:boolean }> = [];
    for (const [index,pt] of PALM_TREES.entries()) {
      const {group:palm,crown,setLowDetail} = createPalmTree3D(index);
      palm.position.set(pt.x / SCALE, 0, pt.y / SCALE);
      palm.rotation.y = pt.phase * 2.1;
      const s = 0.88 + (pt.radius - 21) * 0.08;
      palm.scale.setScalar(s);
      addCullable(palm,15,5);
      palmGroups.push({ group: palm, crown, phase: pt.phase, setLowDetail, low:false });
    }

    // Street lamps with soft baked neon light pools (no extra dynamic point lights).
    const lampGlowGeometry = new THREE.PlaneGeometry(9,9).rotateX(-Math.PI/2);
    const lampGlowMaterials = new Map<string,THREE.MeshBasicMaterial>();
    for (const sl of STREET_LIGHTS) {
      const lamp = createStreetLamp3D('#FFD1A0');
      lamp.position.set(sl.x / SCALE,0,sl.y / SCALE);
      batchedDrawCalls+=batchRigidMeshes(lamp,new Set(),retiredGeometries);
      addCullable(lamp,12,4,true);
      let glowMat=lampGlowMaterials.get('#FFD1A0');
      if(!glowMat) {
        glowMat=new THREE.MeshBasicMaterial({color:'#FFD1A0',map:createLightFalloff(shadowTex),
          transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending});
        lampGlowMaterials.set('#FFD1A0',glowMat);
      }
      const pool=new THREE.Mesh(lampGlowGeometry,glowMat);
      pool.position.set(sl.x/SCALE+1.3,.052,sl.y/SCALE);
      addCullable(pool,8,0,true);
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
    if(coastDemo){
      playerRig.group.rotation.y=Math.PI/2-playerRef.current.angle;
      if(playerRig.ringMesh)playerRig.ringMesh.visible=false;
    }
    batchRig(playerRig);scene.add(playerRig.group);

    const npcRigs = {} as Record<NpcId, CharacterRig>;
    for (const id of NPC_ORDER) {
      npcRigs[id] = createCharacterModel(id, shadowTex);
      const spot = NPC_PLACEMENTS[id];
      npcRigs[id].group.position.set(spot.x / SCALE, 0, spot.y / SCALE);
      npcRigs[id].group.rotation.y = Math.atan2(
        Math.cos(spot.facing),
        Math.sin(spot.facing)
      );
      batchRig(npcRigs[id]);addCullable(npcRigs[id].group,7,1.5);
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
    driveRigsRef.current=drivableRigs;
    streetRigsRef.current.clear();
    for (const v of vehiclesRef.current) {
      if(isStreetCar(v.id))continue;
      const isBike = v.kind === 'bike';
      const rig = createVehicleModel({
        bodyHex: v.bodyColor,
        accentHex: v.stripeColor,
        isSports: !isBike,
        style: v.id,
        shadowTex,
        kind: v.kind,
        bikeStyle: v.bikeStyle,
      });
      if (rig.riderGroup) rig.riderGroup.visible = false;
      rig.group.position.set(v.x / SCALE, 0, v.y / SCALE);
      rig.group.rotation.y = Math.atan2(Math.cos(v.angle), Math.sin(v.angle));
      batchRig(rig);
      addCullable(rig.group,10,2,false,createDistanceCar(v.bodyColor,v.stripeColor,!isBike,shadowTex,false,v.id,v.kind,v.bikeStyle));
      drivableRigs.set(v.id, rig);
    }

    const initialTrafficLimit = getAmbientTrafficLimit(
      worldRef.current.clockMinutes,
      trafficRef.current.length
    );
    const trafficList = trafficRef.current.map((car, idx) => {
      const accentHex = car.accentColor ?? (car.isPolice ? '#38BDF8' : '#E2E8F0');
      const rig = createVehicleModel({
        bodyHex: car.color,
        accentHex,
        isPolice: car.isPolice,
        shadowTex,
        kind: car.kind,
        bikeStyle: car.bikeStyle,
      });
      if (rig.riderGroup) rig.riderGroup.visible = true;
      const rankIdx = AMBIENT_TRAFFIC_PRIORITY.indexOf(idx);
      const trafficRank = rankIdx >= 0 ? rankIdx : idx;
      const startActive = trafficRank < initialTrafficLimit;
      car.active = startActive;
      rig.group.visible = startActive;
      rig.group.position.set(car.x / SCALE, 0, car.y / SCALE);
      rig.group.rotation.y = Math.atan2(Math.cos(car.angle), Math.sin(car.angle));
      batchRig(rig);
      addCullable(rig.group,10,2,false,createDistanceCar(car.color,accentHex,false,shadowTex,car.isPolice,undefined,car.kind,car.bikeStyle));
      return Object.assign(car, { rig, brakeTimer: 0, trafficRank, yielded:false });
    });
    let prevTrafficClockMin = worldRef.current.clockMinutes;

    // Ambient Sidewalk Citizens + Proper Indoor Apex Corp Office Staff
    citizensRef.current = [];
    const citizenList: AmbientCitizen[] = CITIZEN_DEFS.map((def, idx) => {
      const rig = createCharacterModel('citizen', shadowTex, citizenAppearanceForRole(def.palette, def.id, def.role));
      const startPt = def.isOfficeStaff
        ? def.route[0]
        : (nearestClear(def.route[0],walkerBlocked(def.id,NPC_RADIUS),130) ?? def.route[0]);
      rig.group.position.set(startPt.x / SCALE, 0, startPt.y / SCALE);
      if (typeof def.stationaryFacing === 'number') {
        rig.group.rotation.y = def.stationaryFacing;
      }
      batchRig(rig);addCullable(rig.group,10,2);
      const citizen: AmbientCitizen = {
        id: def.id,
        name: def.name,
        role: def.role,
        isOfficeStaff: def.isOfficeStaff,
        stationaryFacing: def.stationaryFacing,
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
        chatPauseUntil: 0,
        interactCooldownUntil: 0,
        lastAutoGreetAt: 0,
        barkText: null,
        barkUntil: 0,
        barkKind: 'friendly',
        rig,
      };
      citizensRef.current.push(citizen);
      return citizen;
    });

    // 3D HCPD Precinct Lockup Holding Cell (East Waterfront Precinct Lot) — frustum-culled
    const policeLockup = createPoliceLockupCell3D(maxAniso);
    policeLockup.group.position.set(LOCKUP_POS.x / SCALE, 0, LOCKUP_POS.y / SCALE);
    batchRig(policeLockup);addCullable(policeLockup.group, 14, 3);

    // 3D Apex Corp Outdoor Office Workspace & Filter-Chai Plaza for Siddharth "Sid" Sharma — frustum-culled
    const officeWorkspace = createOfficeWorkspace3D(maxAniso);
    officeWorkspace.group.position.set(
      SID_OFFICE_PLAZA.pavilionX / SCALE,
      0,
      SID_OFFICE_PLAZA.pavilionY / SCALE
    );
    batchRig(officeWorkspace);addCullable(officeWorkspace.group, 18, 3);

    // 3D Walk-In Apex Corp Office Building Interior + Redesigned 10G Fiber Internet Hub — frustum-culled
    const apexOfficeInterior = createApexOfficeInterior3D(maxAniso);
    apexOfficeInterior.group.position.set(
      APEX_OFFICE_INTERIOR.centerX / SCALE,
      0,
      APEX_OFFICE_INTERIOR.centerY / SCALE
    );
    batchRig(apexOfficeInterior);addCullable(apexOfficeInterior.group, 28, 12);

    // 3D Walk-In Palm Grand Luxury Hotel Interior + Sunset Lounge & Suite — frustum-culled
    const palmGrandHotel = createPalmGrandHotel3D(maxAniso);
    palmGrandHotel.group.position.set(
      PALM_GRAND_INTERIOR.centerX / SCALE,
      0,
      PALM_GRAND_INTERIOR.centerY / SCALE
    );
    batchRig(palmGrandHotel);addCullable(palmGrandHotel.group, 34, 8);
    // Hidden interior floors otherwise still traverse large mesh hierarchies each frame.
    [apexOfficeInterior.interiorGroup,apexOfficeInterior.upperFloorsGroup,palmGrandHotel.interiorGroup,palmGrandHotel.upperFloorsGroup].forEach(skipHiddenMatrices);

    // 4 Dedicated 3D HCPD Police Pursuit Cruisers (scale dynamically across 1-5 Wanted Stars!)
    const pursuitList: PolicePursuitUnit[] = [0, 1, 2, 3].map((idx) => {
      const rig = createVehicleModel({
        bodyHex: '#090F1E',
        accentHex: '#38BDF8',
        isPolice: true,
        shadowTex,
      });
      rig.group.visible = false;
      batchRig(rig);addCullable(rig.group,10,2,false,createDistanceCar('#090F1E','#38BDF8',false,shadowTex,true));
      return {
        id: `hcpd-pursuit-${idx}`,
        active: false,
        x: idx % 2 === 0 ? 585 : 1210,
        y: idx < 2 ? 325 : 870,
        angle: 0,
        speed: 0,
        stuckTimer: 0,
        rig,
      };
    });

    citizensRef.current = citizenList;
    pursuitRef.current = pursuitList;
    for(const unit of [...trafficList,...pursuitList]){
      streetRigsRef.current.set(unit.id,unit.rig);
      if(!claimedRef.current.has(unit.id)){
        if(!unit.rig.isBike){
          const palette=CITIZEN_DEFS[streetRigsRef.current.size%CITIZEN_DEFS.length].palette;
          const driver=createCharacterModel('citizen',shadowTex,citizenAppearanceForRole(palette,unit.id,'Driver'));
          unit.rig.occupant=driver;
          driver.group.visible=false;
          batchRig(driver);addCullable(driver.group,7,1);
        }
        continue;
      }
      const parked=vehiclesRef.current.find(v=>v.id===unit.id)!;
      unit.active=false;
      unit.rig.group.visible=true;
      unit.rig.group.position.set(parked.x/SCALE,0,parked.y/SCALE);
      unit.rig.group.rotation.y=Math.PI/2-parked.angle;
      drivableRigs.set(unit.id,unit.rig);
    }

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
      const preferred={x:bestNode.x+(unitIdx%2===1?26:-26),y:bestNode.y+(unitIdx>=2?22:0)};
      const angle=Math.atan2(py-preferred.y,px-preferred.x);
      const blocked=carBlocked(unit.id,false);
      const safe=nearestClear(preferred,p=>blocked({...p,angle}),130);
      if(!safe)return;
      unit.active=true;unit.x=safe.x;unit.y=safe.y;unit.angle=angle;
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
      addCullable(rig.group,10,2);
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
    batchRig(chopper);scene.add(chopper.group);

    // 3D Harbor Pier 9 Getaway Speedboat & Sting Beacon
    const getawayBoat = createGetawayBoat3D();
    getawayBoat.group.position.set(
      (PIER_RECT.x+PIER_RECT.w+55) / SCALE,
      -0.35,
      (PIER9_INTERCEPT_POS.y + 42) / SCALE
    );
    getawayBoat.group.rotation.y = Math.PI * 0.15;
    getawayBoat.group.visible = false;
    batchRig(getawayBoat);scene.add(getawayBoat.group);

    // A displaced driver joins the regular pedestrian simulation, with the same mesh.
    const releaseDriver=(job:Transfer)=>{
      const driver=job.driver;
      if(!driver)return;
      const {x,y}=job.stepOut;
      const id='driver-'+job.car.id;
      const route=CITIZEN_DEFS.filter(d=>!d.isOfficeStaff&&d.route.length>1)
        .sort((a,b)=>Math.hypot(a.route[0].x-x,a.route[0].y-y)-Math.hypot(b.route[0].x-x,b.route[0].y-y))[0].route;
      driver.torso.scale.y=1;
      citizenList.push({id,x,y,name:'Driver',role:'Commuter',route,waypointIdx:0,speed:46,
        walkCycle:0,knockVx:0,knockVy:0,airY:0,velY:0,stunTimer:0,panicTimer:1.6,
        tumbleDir:1,hitCooldownUntil:0,chatPauseUntil:0,interactCooldownUntil:0,lastAutoGreetAt:Date.now(),
        barkText:null,barkUntil:0,barkKind:'friendly',rig:driver});
      job.rig.occupant=undefined;
      job.driver=undefined;
    };

    // 3D Dynamic Side-Quest Beacon
    const questBeacon = createQuestBeacon3D();
    questBeacon.group.visible = false;
    scene.add(questBeacon.group);
    const fugitive=createCharacterModel('citizen',shadowTex);
    const getaway=createVehicleModel({bodyHex:'#202339',accentHex:'#ff7540',isSports:false,shadowTex});
    batchRig(fugitive);
    batchRig(getaway);
    const cargo=new THREE.Group();
    const casing=new THREE.MeshStandardMaterial({color:0xc98546,roughness:.64});
    const parcel=new THREE.Mesh(new THREE.BoxGeometry(.56,.39,.46),casing);
    parcel.castShadow=true;
    cargo.add(parcel);
    for(const x of [-.17,.17]){
      const strap=new THREE.Mesh(new THREE.BoxGeometry(.055,.403,.472),new THREE.MeshStandardMaterial({color:0x1e2732}));
      strap.position.x=x;cargo.add(strap);
    }
    const sticker=new THREE.Mesh(new THREE.BoxGeometry(.2,.14,.012),new THREE.MeshStandardMaterial({color:0xfff6df}));
    sticker.position.z=-.235;cargo.add(sticker);
    const deliveryCargo=cargo.clone();
    (deliveryCargo.children[0] as THREE.Mesh).material=new THREE.MeshStandardMaterial({color:0x9273ec});
    deliveryCargo.visible=false;
    scene.add(deliveryCargo,cargo,fugitive.group,getaway.group);
    function mountParcel(box:THREE.Group,carrier:VehicleRig){
      const tilt=carrier.leanGroup?.quaternion;
      box.scale.setScalar(carrier.isBike ? .82 : 1);
      box.position.set(0,carrier.isBike?1.03:1.18,carrier.isBike?-.78:-1.6)
        .applyQuaternion(carrier.group.quaternion).add(carrier.group.position);
      box.quaternion.copy(carrier.group.quaternion);
      if(tilt){
        box.quaternion.multiply(tilt);
        box.position.set(0,1.03,-.78).applyQuaternion(box.quaternion).add(carrier.group.position);
      }
    }
    cargo.visible=getaway.group.visible=fugitive.group.visible=false;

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
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3).setUsage(THREE.DynamicDrawUsage));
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
    const cameraGesture = createCameraPointerGesture();
    const onPointerDown = (e: PointerEvent) => {
      if (!cameraGesture.begin(e.pointerId,e.button,e.clientX,e.clientY,e.altKey)) return;
      cameraCtrlRef.current.dragging = cameraGesture.dragging;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* window listeners still handle release */ }
    };

    const onPointerMove = (e: PointerEvent) => {
      const delta=cameraGesture.move(e.pointerId,e.clientX,e.clientY);
      if(!delta)return;
      cameraCtrlRef.current.dragging = true;
      orbitCamera(cameraCtrlRef.current.follow,-delta.dx*.007,performance.now(),delta.dy*.0045);
    };

    const onPointerUp = (e: PointerEvent) => {
      const result=cameraGesture.end(e.pointerId,e.clientX,e.clientY);
      if(!result)return;
      cameraCtrlRef.current.dragging=false;
      if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      if(result==='drag'){
        orbitCamera(cameraCtrlRef.current.follow,0,performance.now());
        return;
      }
      // Only genuine simple clicks on the canvas trigger walk or NPC interaction.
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
            startWalkTo({ x: agent.x + 28, y: agent.y + 28 });
            return;
          }
        }

        if (!playerRef.current.inVehicleId) {
          startWalkTo({ x: wx, y: wy });
        }
      }
    };

    const cancelOrbit = (e?:Event) => {
      const pointerId=e instanceof PointerEvent?e.pointerId:undefined;
      if(cameraGesture.cancel(pointerId)){
        cameraCtrlRef.current.dragging=false;
        orbitCamera(cameraCtrlRef.current.follow,0,performance.now());
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraCtrlRef.current.distance = THREE.MathUtils.clamp(
        cameraCtrlRef.current.distance + e.deltaY * 0.012,
        4.6,
        18
      );
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelOrbit);
    canvas.addEventListener('lostpointercapture', cancelOrbit);
    window.addEventListener('blur', cancelOrbit);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);

    // ResizeObserver for crisp viewport sizing
    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      const ratio=renderPixelRatio(quality.tier,w,h,window.devicePixelRatio);
      if(w===viewportWidth&&h===viewportHeight&&renderer.getPixelRatio()===ratio&&canvas.width>0)return;
      viewportWidth=w;viewportHeight=h;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      composer?.setPixelRatio(ratio);
      composer?.setSize(w,h);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Compile visible materials on demand, avoiding a synchronous full-city shader stall at startup.

    // ==================== MAIN ANIMATION LOOP ====================
    const clock = new THREE.Clock();
    let frameId = 0;
    let softwareTimerId = 0;
    let disposed = false;
    let hudTimer = .1;
    let radarTimer = .2;
    let lastNearbyNpcId: NpcId | null = null;
    let sampleFrames=0, sampleStart=performance.now(), lastShadowAt=-Infinity;
    let elapsed=0;
    let lastFrameAt=performance.now();
    // WebGL2 fence-sync pacing for software WebGL so CPU rendering never starves the main thread
    const scheduleNextFrame = () => {
      if (disposed) return;
      if (!isSoftwareGl) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function'
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (disposed) { gl.deleteSync(sync); return; }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            softwareTimerId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            softwareTimerId = window.setTimeout(tick, 32);
          }
        };
        softwareTimerId = window.setTimeout(poll, 5);
      } else {
        softwareTimerId = window.setTimeout(tick, 34);
      }
    };
    const directEffects=new Set<THREE.Object3D>([policeLockup.redBeacon,policeLockup.blueBeacon]);
    for(const rig of [...drivableRigs.values(),...trafficList.map(c=>c.rig),...pursuitList.map(c=>c.rig)]){
      if(rig.sirenRed)directEffects.add(rig.sirenRed);
      if(rig.sirenBlue)directEffects.add(rig.sirenBlue);
    }
    const fastPipeline=createFastMaterialPipeline(scene,directEffects);
    const updateCoast=addPromenade(scene);
    const mist=isSoftwareGl?null:warmMist(scene);
    const updateSky=createCloudSky(scene);
    let sampleSim=0,sampleRender=0,sampleCount=0;
    const surfaceBumps=new Map<THREE.MeshStandardMaterial,THREE.Texture>();
    scene.traverse(o=>{
      if(o instanceof THREE.Mesh){
        for(const mat of Array.isArray(o.material)?o.material:[o.material]){
          if(mat instanceof THREE.MeshStandardMaterial&&mat.bumpMap)surfaceBumps.set(mat,mat.bumpMap);
        }
      }
    });
    const applyQuality=()=>{
      const tier=RENDER_TIERS[quality.tier];
      const fast=quality.tier>=2;
      fastPipeline.setActive(fast);
      scene.environment=isSoftwareGl?null:envTex;
      neonRimLight.visible=!fast;bankStrobeLight.visible=!fast;localGlowLight.visible=!fast;
      const ratio=renderPixelRatio(quality.tier,viewportWidth,viewportHeight,window.devicePixelRatio);
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(composer){
        const samples=quality.tier===0?Math.min(4,renderer.capabilities.maxSamples):0;
        for(const buffer of [composer.renderTarget1,composer.renderTarget2]){
          if(buffer.samples!==samples){buffer.dispose();buffer.samples=samples;}
        }
        composer.setPixelRatio(ratio);
      }
      camera.far=tier.far;
      camera.updateProjectionMatrix();
      if(scene.fog instanceof THREE.Fog){
        const haze=renderFogRange(quality.tier,renderTheme.fogDensityMult);
        scene.fog.near=haze.near;scene.fog.far=haze.far;
      }
      renderer.shadowMap.enabled=tier.shadowMs!==Infinity;
      moonKey.castShadow=renderer.shadowMap.enabled;
      rainGeo.setDrawRange(0,tier.rain*2);
      for(const [mat,texture] of surfaceBumps){
        const bump=quality.tier<=2?texture:null;
        if(mat.bumpMap!==bump){mat.bumpMap=bump;mat.needsUpdate=true;}
      }
      lastShadowAt=-Infinity;
    };
    applyQuality();
    const updateQuality=(now:number)=>{
      if(quality.setMode(graphicsRef.current.graphicsMode,now)){
        applyQuality();sampleFrames=0;sampleStart=now;sampleSim=0;sampleRender=0;sampleCount=0;
      }
      sampleFrames++;
      const duration=now-sampleStart;
      if(duration<1000)return;
      const fps=sampleFrames*1000/duration;
      sampleFrames=0;sampleStart=now;
      if(quality.sample(fps,now))applyQuality();
      graphicsRef.current.onRenderStats?.({fps:Math.round(fps),tier:quality.tier,software:isSoftwareGl,
        width:canvas.width,height:canvas.height,antialias:rendererAA,fast:fastPipeline.active,
        drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        simMs:Math.round(sampleSim/Math.max(1,sampleCount)*10)/10,
        renderMs:Math.round(sampleRender/Math.max(1,sampleCount)*10)/10,gpu:gpuName,batched:batchedDrawCalls});
      sampleSim=0;sampleRender=0;sampleCount=0;
    };

    let previousCheckpoint=false;
    function resolveNewCheckpoint() {
      const barriers=cityPhysics.colliders.filter(body=>body.checkpointOnly);
      const touches=(shape:Body['shape'])=>barriers.some(body=>overlaps(shape,body.shape));
      for(const car of vehiclesRef.current) {
        if(!touches(vehicleShape(car,isStreetCar(car.id),car.kind)))continue;
        const blocked=carBlocked('vehicle:'+car.id,isStreetCar(car.id),true);
        const safe=nearestClear(car,p=>blocked({...p,angle:car.angle}),180);
        if(!safe)continue;
        car.x=safe.x;car.y=safe.y;car.speed=0;
        const rig=drivableRigs.get(car.id);
        if(rig)rig.group.position.set(car.x/SCALE,0,car.y/SCALE);
      }
      for(const car of trafficRef.current) {
        if(car.active===false||!touches(vehicleShape(car,true,car.kind)))continue;
        const blocked=carBlocked(car.id,true,true);
        // Retreat to a clear point on the same lane, like a car waiting behind the barricade.
        let safe:Point|null=null;
        for(let distance=4;distance<=180&&!safe;distance+=4) {
          for(const direction of [-1,1]) {
            const p={x:car.x+Math.cos(car.angle)*distance*direction,y:car.y+Math.sin(car.angle)*distance*direction};
            if(!blocked({...p,angle:car.angle})){safe=p;break;}
          }
        }
        if(safe){car.x=safe.x;car.y=safe.y;}
      }
      for(const id of NPC_ORDER) {
        const agent=npcAgentsRef.current[id];
        if(touches(circle(agent.x,agent.y,NPC_RADIUS))) {
          const safe=nearestClear(agent,walkerBlocked('npc:'+id,NPC_RADIUS,true),130);
          if(safe){agent.x=safe.x;agent.y=safe.y;}
        }
      }
      const p=playerRef.current;
      if(p.inVehicleId) {
        const car=vehiclesRef.current.find(v=>v.id===p.inVehicleId);
        if(car){p.x=car.x;p.y=car.y;}
      } else if(touches(circle(p.x,p.y,PLAYER_RADIUS))) {
        const safe=nearestClear(p,walkerBlocked('player',PLAYER_RADIUS,true),130);
        if(safe){p.x=safe.x;p.y=safe.y;}
      }
      routesRef.current.clear();
    }
    function tick() {
      if (disposed) return;
      const frameNow=performance.now();
      if(document.hidden) {
        clock.getDelta();
        sampleStart=frameNow;sampleFrames=0;sampleSim=0;sampleRender=0;sampleCount=0;lastFrameAt=frameNow;quality.reset();pacer.reset();
        frameId=requestAnimationFrame(tick);return;
      }
      if(!isSoftwareGl&&!pacer.shouldRender(frameNow)){scheduleNextFrame();return;}
      const dt=Math.min(.05,clock.getDelta());
      elapsed+=dt;
      if(frameNow-lastFrameAt>1500){sampleStart=frameNow;sampleFrames=0;quality.reset();}
      lastFrameAt=frameNow;
      updateQuality(frameNow);

      // Build ONE shared dynamic collision index per frame (43x fewer allocations than per-actor rebuilds)
      const frameDyn = createDynamicCollisionIndex(dynamicBodies(''));
      frameDynamicIndexRef.current = frameDyn;

      const wState = worldRef.current;
      const isRain = wState.weather === 'Heavy Neon Rain';
      const isHeat = wState.weather === 'Heatwave';
      const isHeist = wState.cityEvent === 'Downtown Bank Heist in Progress';
      const isCheckpoint = wState.cityEvent === 'Police Checkpoint Lockdown';
      if(isCheckpoint&&!previousCheckpoint)resolveNewCheckpoint();
      if(isCheckpoint!==previousCheckpoint)routesRef.current.clear();
      previousCheckpoint=isCheckpoint;
      navBudgetRef.current.advance(routesRef.current,Date.now(),2.5);

      // Dynamic Day/Night (Neon Sunset <-> Deep Midnight) & Weather Lighting
      const themeKey = `${wState.clockMinutes}:${wState.weather}`;
      if (themeKey !== lastThemeKey) {
        renderTheme = computeCityVisualTheme(wState.clockMinutes, wState.weather);
        lastThemeKey = themeKey;
      }
      const dayNight = renderTheme;
      const blendRate = Math.min(1, dt * 2.6);

      _targetFogColor.setHex(dayNight.fogHex);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.lerp(_targetFogColor, blendRate);
        const haze=renderFogRange(quality.tier,dayNight.fogDensityMult);
        scene.fog.near=THREE.MathUtils.damp(scene.fog.near,haze.near,2.6,dt);
        scene.fog.far=THREE.MathUtils.damp(scene.fog.far,haze.far,2.6,dt);
      }

      _targetHemiSky.setHex(dayNight.hemiSkyHex);
      _targetHemiGround.setHex(dayNight.hemiGroundHex);
      hemiLight.color.lerp(_targetHemiSky, blendRate);
      hemiLight.groundColor.lerp(_targetHemiGround, blendRate);
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        dayNight.hemiIntensity*.86,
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
      keyOffset.x = THREE.MathUtils.damp(
        keyOffset.x,
        dayNight.keyLightPos[0],
        2.2,
        dt
      );
      keyOffset.y = THREE.MathUtils.damp(
        keyOffset.y,
        dayNight.keyLightPos[1],
        2.2,
        dt
      );
      keyOffset.z = THREE.MathUtils.damp(
        keyOffset.z,
        dayNight.keyLightPos[2],
        2.2,
        dt
      );

      // Follow the player with a snapped shadow volume instead of baking the entire city.
      moonKey.target.position.set(Math.round(playerRef.current.x/(SCALE*2))*2,0,
        Math.round(playerRef.current.y/(SCALE*2))*2);
      moonKey.position.copy(moonKey.target.position).add(keyOffset);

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
      for(const glow of lampGlowMaterials.values()) glow.opacity=.15*dayNight.neonGlowMult;
      waterTex.offset.set(elapsed*.026%1,elapsed*.019%1);

      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        dayNight.exposure*(coastDemo ? .79 : .96),
        2.6,
        dt
      );

      roadMat.roughness = THREE.MathUtils.damp(
        roadMat.roughness,
        isRain ? 0.77 : 0.98,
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
      if(isLockedUp)cancelTransfer();
      if(hintUntil.current&&nowMs>hintUntil.current){setBoardingHint('');hintUntil.current=0;}

      // Handle Release from HCPD Lockup when sentence finishes or bail is paid!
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
        // Keep player inside the iron bars of the HCPD Lockup Cell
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

      // Flash HCPD Lockup Precinct Roof Beacons & pulse Apex Corp Office Plaza monitors + Chai ring
      {
        const lockFlash = Math.floor(elapsed * (isLockedUp || wantedLevel > 0 ? 8 : 2.5)) % 2 === 0;
        (policeLockup.redBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
          lockFlash ? 3.2 : 0.4;
        (policeLockup.blueBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
          lockFlash ? 0.4 : 3.2;

        officeWorkspace.screenMat.emissiveIntensity = 1.05 + Math.sin(elapsed * 2.2) * 0.14;
        officeWorkspace.lampGlowMat.emissiveIntensity = 1.5 + Math.sin(elapsed * 1.4) * 0.12;
        const chaiPulse = 1 + Math.sin(elapsed * 3.4) * 0.08;
        officeWorkspace.chaiRing.scale.set(chaiPulse, chaiPulse, 1);

        // Walk-In Apex Corp Office Building: Distance LOD, Cutaway Upper Floors, Automatic Sliding Glass Doors & 10G Fiber Hub FX
        const pNow = playerRef.current;
        const apexDistSq =
          (pNow.x - APEX_OFFICE_INTERIOR.centerX) ** 2 +
          (pNow.y - APEX_OFFICE_INTERIOR.centerY) ** 2;
        const playerInsideApex =
          pNow.x >= APEX_OFFICE_INTERIOR.x - 10 &&
          pNow.x <= APEX_OFFICE_INTERIOR.x + APEX_OFFICE_INTERIOR.w + 10 &&
          pNow.y >= APEX_OFFICE_INTERIOR.y - 10 &&
          pNow.y <= APEX_OFFICE_INTERIOR.y + APEX_OFFICE_INTERIOR.h + 14;
        const apexNear = playerInsideApex || apexDistSq < 420 * 420;
        apexOfficeInterior.upperFloorsGroup.visible = !playerInsideApex;
        apexOfficeInterior.interiorGroup.visible = apexNear;

        if (apexNear) {
          const southDoorOpen =
            Math.hypot(pNow.x - APEX_OFFICE_INTERIOR.southDoorX, pNow.y - APEX_OFFICE_INTERIOR.southDoorY) < 58 ||
            Math.hypot(npcAgentsRef.current.sid.x - APEX_OFFICE_INTERIOR.southDoorX, npcAgentsRef.current.sid.y - APEX_OFFICE_INTERIOR.southDoorY) < 52;
          apexOfficeInterior.southDoorLeft.position.x = THREE.MathUtils.damp(
            apexOfficeInterior.southDoorLeft.position.x,
            southDoorOpen ? -3.15 : -1.15,
            8,
            dt
          );
          apexOfficeInterior.southDoorRight.position.x = THREE.MathUtils.damp(
            apexOfficeInterior.southDoorRight.position.x,
            southDoorOpen ? 3.25 : 1.25,
            8,
            dt
          );

          const westDoorOpen =
            Math.hypot(pNow.x - APEX_OFFICE_INTERIOR.westDoorX, pNow.y - APEX_OFFICE_INTERIOR.westDoorY) < 58 ||
            Math.hypot(npcAgentsRef.current.sid.x - APEX_OFFICE_INTERIOR.westDoorX, npcAgentsRef.current.sid.y - APEX_OFFICE_INTERIOR.westDoorY) < 52;
          apexOfficeInterior.westDoorNorth.position.z = THREE.MathUtils.damp(
            apexOfficeInterior.westDoorNorth.position.z,
            westDoorOpen ? -0.55 : 1.2,
            8,
            dt
          );
          apexOfficeInterior.westDoorSouth.position.z = THREE.MathUtils.damp(
            apexOfficeInterior.westDoorSouth.position.z,
            westDoorOpen ? 5.05 : 3.3,
            8,
            dt
          );

          apexOfficeInterior.serverLedMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 7.2) * 0.75;
          apexOfficeInterior.fiberCableMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 3.8) * 0.45;
          apexOfficeInterior.wifiHalo.rotation.z = elapsed * 1.4;
          apexOfficeInterior.wifiHalo.position.y = 1.88 + Math.sin(elapsed * 3.0) * 0.06;
          const netRingPulse = 1 + Math.sin(elapsed * 3.6) * 0.1;
          apexOfficeInterior.internetRing.scale.set(netRingPulse, netRingPulse, 1);
        }

        // Walk-In Palm Grand Hotel: Distance LOD, Cutaway Upper Floors, Automatic Brass-and-Glass Doors & Lounge FX
        const palmDistSq =
          (pNow.x - PALM_GRAND_INTERIOR.centerX) ** 2 +
          (pNow.y - PALM_GRAND_INTERIOR.centerY) ** 2;
        const playerInsidePalm =
          pNow.x >= PALM_GRAND_INTERIOR.x - 10 &&
          pNow.x <= PALM_GRAND_INTERIOR.x + PALM_GRAND_INTERIOR.w + 10 &&
          pNow.y >= PALM_GRAND_INTERIOR.y - 10 &&
          pNow.y <= PALM_GRAND_INTERIOR.y + PALM_GRAND_INTERIOR.h + 14;
        const palmNear = playerInsidePalm || palmDistSq < 460 * 460;
        palmGrandHotel.upperFloorsGroup.visible = !playerInsidePalm;
        palmGrandHotel.interiorGroup.visible = palmNear;

        if (palmNear) {
          const zoyaNow = npcAgentsRef.current.zoya;
          const palmSouthOpen =
            Math.hypot(pNow.x - PALM_GRAND_INTERIOR.southDoorX, pNow.y - PALM_GRAND_INTERIOR.southDoorY) < 64 ||
            Math.hypot(zoyaNow.x - PALM_GRAND_INTERIOR.southDoorX, zoyaNow.y - PALM_GRAND_INTERIOR.southDoorY) < 58;
          palmGrandHotel.southDoorLeft.position.x = THREE.MathUtils.damp(
            palmGrandHotel.southDoorLeft.position.x,
            palmSouthOpen ? -10.85 : -8.62,
            8,
            dt
          );
          palmGrandHotel.southDoorRight.position.x = THREE.MathUtils.damp(
            palmGrandHotel.southDoorRight.position.x,
            palmSouthOpen ? -3.65 : -5.88,
            8,
            dt
          );

          const palmNorthOpen =
            Math.hypot(pNow.x - PALM_GRAND_INTERIOR.northDoorX, pNow.y - PALM_GRAND_INTERIOR.northDoorY) < 64 ||
            Math.hypot(zoyaNow.x - PALM_GRAND_INTERIOR.northDoorX, zoyaNow.y - PALM_GRAND_INTERIOR.northDoorY) < 58;
          palmGrandHotel.northDoorLeft.position.x = THREE.MathUtils.damp(
            palmGrandHotel.northDoorLeft.position.x,
            palmNorthOpen ? 1.55 : 3.57,
            8,
            dt
          );
          palmGrandHotel.northDoorRight.position.x = THREE.MathUtils.damp(
            palmGrandHotel.northDoorRight.position.x,
            palmNorthOpen ? 7.95 : 5.93,
            8,
            dt
          );

          palmGrandHotel.danceFloorMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 4.4) * 0.45;
          palmGrandHotel.candleMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 9.5) * 0.35;
          const dinnerPulse = 1 + Math.sin(elapsed * 3.1) * 0.09;
          const dancePulse = 1 + Math.sin(elapsed * 4.2 + 1.0) * 0.11;
          const restPulse = 1 + Math.sin(elapsed * 2.5 + 2.0) * 0.08;
          palmGrandHotel.dinnerRing.scale.set(dinnerPulse, dinnerPulse, 1);
          palmGrandHotel.danceRing.scale.set(dancePulse, dancePulse, 1);
          palmGrandHotel.restRing.scale.set(restPulse, restPulse, 1);
        }

        // Route single pooled localGlowLight to nearest interior or hero landmark (saves 3 full-screen PointLights!)
        const cafeDistSq = (pNow.x - 1525) ** 2 + (pNow.y - 735) ** 2;
        const garageDistSq = (pNow.x - 455) ** 2 + (pNow.y - 1085) ** 2;
        if (playerInsidePalm || (palmDistSq < apexDistSq && palmDistSq < cafeDistSq && palmDistSq < garageDistSq)) {
          localGlowLight.position.set(PALM_GRAND_INTERIOR.centerX / SCALE, 4.4, PALM_GRAND_INTERIOR.centerY / SCALE);
          localGlowLight.color.setHex(0xfde68a);
          localGlowLight.intensity = THREE.MathUtils.damp(localGlowLight.intensity, playerInsidePalm ? 28 : 14, 7, dt);
        } else if (playerInsideApex || (apexDistSq < cafeDistSq && apexDistSq < garageDistSq)) {
          localGlowLight.position.set(APEX_OFFICE_INTERIOR.centerX / SCALE + 0.5, 4.1, APEX_OFFICE_INTERIOR.centerY / SCALE);
          localGlowLight.color.setHex(0xdbeafe);
          localGlowLight.intensity = THREE.MathUtils.damp(localGlowLight.intensity, playerInsideApex ? 26 : 12, 7, dt);
        } else if (garageDistSq < cafeDistSq) {
          localGlowLight.position.set(45.5, 5.5, 108.5);
          localGlowLight.color.setHex(0x22d3ee);
          localGlowLight.intensity = THREE.MathUtils.damp(localGlowLight.intensity, 14 * dayNight.neonGlowMult, 4, dt);
        } else {
          localGlowLight.position.set(152.5, 5.5, 73.5);
          localGlowLight.color.setHex(0xf59e0b);
          localGlowLight.intensity = THREE.MathUtils.damp(localGlowLight.intensity, 14 * dayNight.neonGlowMult, 4, dt);
        }
      }

      // Bank Heist Emergency Strobes & Helicopter (tracks player at Wanted 3, or Pier 9 during Sting!)
      const chopperChasingPlayer = !isLockedUp && (wantedLevel>=5 || (wantedLevel>=3 && (!directorRef.current.directorStrategy || directorRef.current.directorStrategy==='air_support')));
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
      const cameraCtrl = cameraCtrlRef.current;
      const manualOrbit = cameraCtrl.dragging || keys.has('q') || keys.has('r');
      if (keys.has('q')) orbitCamera(cameraCtrl.follow, dt * 1.8, frameNow);
      if (keys.has('r')) orbitCamera(cameraCtrl.follow, -dt * 1.8, frameNow);

      const dpad = dpadRef.current;
      const up = keys.has('w') || keys.has('arrowup') || dpad.up;
      const down = keys.has('s') || keys.has('arrowdown') || dpad.down;
      const left = keys.has('a') || keys.has('arrowleft') || dpad.left;
      const right = keys.has('d') || keys.has('arrowright') || dpad.right;
      const boost = keys.has('shift') || boostRef.current;
      const handbrake = keys.has(' ');

      const p = playerRef.current;
      const frameStartX = p.x, frameStartY = p.y, frameStartAngle = p.angle;

      for(const [id,rig] of drivableRigs){
        if(rig.occupant&&transfer.current?.rig!==rig){
          const parked=vehiclesRef.current.find(v=>v.id===id);
          if(parked)seatPose(rig.occupant,parked,1,1);
        }
        if(id!==p.inVehicleId){
          steerVehicleWheels(rig,0,dt);
          if(rig.riderGroup) rig.riderGroup.visible = false;
          if(rig.leanGroup){
            rig.leanGroup.rotation.z += (0 - rig.leanGroup.rotation.z) * Math.min(1, dt * 8);
            rig.leanGroup.rotation.x += (0 - rig.leanGroup.rotation.x) * Math.min(1, dt * 8);
          }
        }
      }

      // Door transitions own the character until the latch closes.
      const job=transfer.current;
      const park=parking.current;
      if(park){
        park.t=Math.min(1,park.t+dt/park.duration);
        const pose=bikePose(park.from,park.to,ease(park.t));
        if(cityPhysics.blocked(vehicleShape(pose,false,'bike'),{allowPier:true,checkpoint:isCheckpoint,dynamicIndex:frameDyn,ignoreId:'vehicle:'+park.car.id})){
          parking.current=null;hint('Parking path blocked · try again');
        }else{
          Object.assign(park.car,pose);Object.assign(p,pose);
          const rig=drivableRigs.get(park.car.id)!;
          rig.group.position.set(p.x/SCALE,0,p.y/SCALE);
          rig.group.rotation.y=Math.PI/2-p.angle;
          playerRig.group.position.x=p.x/SCALE;playerRig.group.position.z=p.y/SCALE;
          playerRig.group.rotation.y=rig.group.rotation.y;
          frameDyn.update('vehicle:'+park.car.id,vehicleShape(park.car,false,'bike'));
          if(park.t>=1){
            parking.current=null;
            const goal=waypointRef.current;
            if(exitDrivenCar(false))waypointRef.current=goal;
          }
        }
      }else if(job){
        const {car,side,rig}=job;
        const door=rig.doors![side<0?0:1];
        playerRig.group.visible=true;
        if(job.path.length){
          const target=job.path[0],dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy);
          const fraction=Math.min(1,dt*53/Math.max(.001,d));
          const walk=moveWalker(p,dx*fraction,dy*fraction,walkerBlocked('player',PLAYER_RADIUS,isCheckpoint));
          p.x=walk.x;p.y=walk.y;
          p.angle=Math.atan2(dy,dx);
          playerRig.group.position.set(p.x/SCALE,0,p.y/SCALE);
          playerRig.group.rotation.y=Math.PI/2-p.angle;
          p.walkCycle=advanceHumanStride(p.walkCycle,1,true,dt);
          animateHumanLocomotion(playerRig,p.walkCycle,1,true,dt,elapsed);
          if(d<1.5||Math.hypot(target.x-p.x,target.y-p.y)<1)job.path.shift();
          else if(walk.hit&&walk.distance<.01){
            cancelTransfer();hint('Path blocked · try again');
          }
        }else{
          job.time+=dt;
          const t=timing(job.time,job.exit,!!job.driver);
          door.rotation.y=-side*t.open*1.17;
          if(job.driver){
            const driver=job.driver;
            seatPose(driver,car,side,1-t.depart,t.open*(1-t.depart),1);
            if(t.away>0){
              const x=THREE.MathUtils.lerp(job.stand.x,job.stepOut.x,t.away);
              const y=THREE.MathUtils.lerp(job.stand.y,job.stepOut.y,t.away);
              driver.group.position.set(x/SCALE,0,y/SCALE);
              driver.group.rotation.y=Math.PI/2-car.angle-side*Math.PI;
              animateHumanLocomotion(driver,job.time*10,t.away<1?1:0,false,dt,elapsed);
            }
            const approach=ease((job.time-1.23)/.5);
            const wait=localPoint(car,side*29,3);
            p.x=THREE.MathUtils.lerp(wait.x,job.stand.x,approach);
            p.y=THREE.MathUtils.lerp(wait.y,job.stand.y,approach);
            playerRig.group.position.set(p.x/SCALE,0,p.y/SCALE);
            playerRig.group.rotation.y=Math.PI/2-car.angle-side*Math.PI/2;
            animateHumanLocomotion(playerRig,job.time*8,approach*(1-approach)*4,false,dt,elapsed);
          }
          if(!job.driver||t.away>=1){
            const pos=seatPose(playerRig,car,side,t.sit,t.open*(1-t.sit),job.exit?seatSide.current:side);
            if(!job.exit){p.x=pos.x;p.y=pos.y;}
          }
          if(t.done){
            door.rotation.y=0;
            releaseDriver(job);
            transfer.current=null;
            if(job.exit){
              p.inVehicleId=null;p.x=job.stand.x;p.y=job.stand.y;
              p.angle=car.angle-side*Math.PI/2;
              onVehicleChangeRef.current?.(null);
            }else{
              seatSide.current=side;p.inVehicleId=car.id;p.x=car.x;p.y=car.y;p.angle=car.angle;
              onVehicleChangeRef.current?.(car.name);
            }
          }
        }
      }else if (p.inVehicleId) {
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
          if (handbrake) {
            // Spacebar handbrake: preserve momentum for visible skid/drift while dragging
            car.speed *= Math.pow(0.32, dt);
            if (Math.abs(car.speed) < 6) car.speed = 0;
          } else if (up) {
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
            const brakePower = car.speed > 10 ? 820 : 480;
            car.speed = Math.max(-160, car.speed - brakePower * dt);
          } else {
            car.speed *= Math.pow(0.18, dt);
            if (Math.abs(car.speed) < 5) car.speed = 0;
          }

          let turn=0;
          if(Math.abs(car.speed)>1) {
            const steerDir=car.speed>=0?1:-1;
            const driftBoost = handbrake ? 1.65 : 1;
            const turnRate=2.6*driftBoost*Math.min(1,Math.max(.17,Math.abs(car.speed)/140));
            turn=((right?1:0)-(left?1:0))*turnRate*steerDir*dt;
          }
          // Lateral skid/drift slide when handbraking at speed
          if (handbrake && Math.abs(car.speed) > 20 && (left || right)) {
            const skidDir = (right ? -1 : 1) * Math.sign(car.speed);
            const skidAmount = Math.min(200, Math.abs(car.speed) * 0.7) * skidDir * dt;
            car.x += Math.cos(car.angle + Math.PI / 2) * skidAmount;
            car.y += Math.sin(car.angle + Math.PI / 2) * skidAmount;
          }
          const preImpactSpeed=Math.abs(car.speed),direction=Math.sign(car.speed);
          const hitActors=new Set<string>();
          const dynamic=dynamicBodies('vehicle:'+car.id);
          const blocked=(pose:VehiclePose)=>{
            const shape=vehicleShape(pose,isStreetCar(car.id),car.kind);
            for(const body of dynamic)if(overlaps(shape,body.shape))hitActors.add(body.id);
            return cityPhysics.blocked(shape,{checkpoint:isCheckpoint,allowPier:true,dynamic});
          };
          const movement=moveVehicle(car,car.speed*dt,turn,blocked);
          for(const tc of trafficList)if(hitActors.has(tc.id))tc.brakeTimer=Math.max(tc.brakeTimer,1.2);
          car.x=movement.x;car.y=movement.y;car.angle=movement.angle;
          frameDyn.update('vehicle:'+car.id,vehicleShape(car,isStreetCar(car.id),car.kind));
          const crashed=movement.hit&&preImpactSpeed>95;
          // The swept chassis test records only genuine contacts made by the player's car.
          // Hitting scenery or an ordinary empty vehicle is not a police offence.
          if (movement.hit && preImpactSpeed > 12 && nowMs - lastPoliceCarHitAtRef.current > 3500 &&
              (trafficList.some(tc => tc.isPolice && tc.active !== false && hitActors.has(tc.id)) ||
               pursuitList.some(cop => cop.active && hitActors.has(cop.id)))) {
            lastPoliceCarHitAtRef.current = nowMs;
            onPoliceCarHitRef.current?.(car.name);
          }
          if(movement.hit)car.speed=0;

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
          const travelSign = direction || 1;
          const fwdX = Math.cos(car.angle) * travelSign;
          const fwdY = Math.sin(car.angle) * travelSign;
          const absCarSpeed = preImpactSpeed;

          for (const id of NPC_ORDER) {
            if (companionInCarRef.current === id) continue;
            const agent = npcAgentsRef.current[id];
            const npcDist = Math.hypot(agent.x - car.x, agent.y - car.y);

            if (
              hitActors.has('npc:'+id) &&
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
                          : id === 'sid'
                            ? 'Arre yaar!! Watch my laptop bag—I didn’t save my Q4 Excel sheet yet!!'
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
              if (hitActors.has(cit.id)) {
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
                cit.barkKind = 'panic';
                cit.chatPauseUntil = 0;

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
            const steerInput = Number(right) - Number(left);
            steerVehicleWheels(rig, steerInput, dt);
            for (const wheel of rig.wheels) {
              wheel.rotation.x += direction * movement.distance / SCALE * (rig.isBike ? 2.9 : 2.2);
            }
            if (rig.isBike) {
              // Keep the player's own rig & dress visible instead of swapping to a generic NPC rider outfit
              if (rig.riderGroup) rig.riderGroup.visible = false;
              let leanZ = 0;
              let leanX = 0;
              if (rig.leanGroup) {
                const speedNorm = THREE.MathUtils.clamp(Math.abs(car.speed) / Math.max(1, car.maxSpeed), 0, 1);
                const targetLean = -steerInput * speedNorm * 0.42;
                const accelPitch = up ? -0.055 * speedNorm : down ? 0.045 * speedNorm : 0;
                const damp = 1 - Math.exp(-10 * Math.max(0, dt));
                rig.leanGroup.rotation.z += (targetLean - rig.leanGroup.rotation.z) * damp;
                rig.leanGroup.rotation.x += (accelPitch - rig.leanGroup.rotation.x) * damp;
                leanZ = rig.leanGroup.rotation.z;
                leanX = rig.leanGroup.rotation.x;
              }
              if (rig.tailLightMat) {
                rig.tailLightMat.emissiveIntensity = down ? 4.2 : 1.7;
              }
              // Position & pose actual player character SEATED on the bike saddle (same dress, face, hair)
              const isSportPose = car.bikeStyle === 'sportbike' || car.bikeStyle === 'caferacer';
              const isCruiserPose = car.bikeStyle === 'cruiser';
              const isScooterPose = car.bikeStyle === 'scooter';
              const seatBack = isCruiserPose ? 0.34 : isScooterPose ? 0.28 : 0.26;
              // Lower seatHeight so hips (at ~0.85m above rig origin) sit DIRECTLY on the bike saddle
              const seatHeight = isCruiserPose ? -0.24 : car.bikeStyle === 'dirtbike' ? -0.02 : isScooterPose ? -0.10 : -0.12;
              const headingY = rig.group.rotation.y;
              playerRig.group.visible = true;
              playerRig.group.position.set(
                car.x / SCALE - Math.sin(headingY) * seatBack,
                seatHeight,
                car.y / SCALE - Math.cos(headingY) * seatBack
              );
              playerRig.group.rotation.set(leanX, headingY, leanZ);
              if (playerRig.ringMesh) playerRig.ringMesh.visible = false;

              // Seated riding joint pose (aggressive forward tuck on sportbike, relaxed upright on cruiser/scooter)
              const torsoPitch = isSportPose ? 0.68 : isCruiserPose ? -0.08 : isScooterPose ? 0.08 : 0.34;
              playerRig.torso.rotation.set(torsoPitch, 0, 0);
              playerRig.head.rotation.set(-torsoPitch * 0.78, 0, 0);

              // Legs straddling tank, knees bent back onto footpegs
              const hipPitch = isCruiserPose ? -1.25 : isScooterPose ? -1.35 : -1.28;
              const legSpread = isScooterPose ? 0.14 : 0.24;
              const kneeBend = isCruiserPose ? 0.82 : isScooterPose ? 1.42 : 1.38;
              playerRig.leftLeg.rotation.set(hipPitch, 0, legSpread);
              playerRig.rightLeg.rotation.set(hipPitch, 0, -legSpread);
              playerRig.leftKnee.rotation.set(kneeBend, 0, 0);
              playerRig.rightKnee.rotation.set(kneeBend, 0, 0);
              playerRig.leftAnkle.rotation.set(-0.22, 0, 0);
              playerRig.rightAnkle.rotation.set(-0.22, 0, 0);

              // Arms reaching forward to grip handlebars
              const armPitch = isSportPose ? -1.48 : isCruiserPose ? -1.28 : -1.32;
              const armSpread = isCruiserPose ? 0.26 : 0.18;
              playerRig.leftArm.rotation.set(armPitch, 0, -armSpread);
              playerRig.rightArm.rotation.set(armPitch, 0, armSpread);
              playerRig.leftElbow.rotation.set(-0.42, 0, 0);
              playerRig.rightElbow.rotation.set(-0.42, 0, 0);
            }
            if(!rig.isBike)seatPose(playerRig,car,seatSide.current,1);
            // Emit exhaust / tire dust particles behind moving car or bike
            const absSpd = Math.abs(car.speed);
            if (absSpd > 35 || up) {
              exhaustEmitAccum += dt * (up ? 32 : 16);
              const rearDist = rig.isBike ? 1.15 : 2.35;
              const yaw = rig.group.rotation.y;
              while (exhaustEmitAccum >= 1) {
                exhaustEmitAccum -= 1;
                const idx = exhaustCursor * 3;
                const spread = (Math.random() - 0.5) * (rig.isBike ? 0.25 : 0.75);
                exhaustPos[idx] = car.x / SCALE - Math.sin(yaw) * rearDist + Math.cos(yaw) * spread;
                exhaustPos[idx + 1] = rig.isBike ? 0.34 : 0.30;
                exhaustPos[idx + 2] = car.y / SCALE - Math.cos(yaw) * rearDist - Math.sin(yaw) * spread;
                exhaustVel[idx] = -Math.sin(yaw) * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.6;
                exhaustVel[idx + 1] = 0.75 + Math.random() * 0.75;
                exhaustVel[idx + 2] = -Math.cos(yaw) * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.6;
                exhaustLife[exhaustCursor] = 0.55 + Math.random() * 0.35;
                exhaustCursor = (exhaustCursor + 1) % EXHAUST_COUNT;
              }
            }
          }
        }
      } else {
        playerRig.group.visible = true;
        playerRig.torso.scale.y=1;
        playerRig.group.rotation.x = 0;
        playerRig.group.rotation.z = 0;
        playerRig.torso.rotation.set(0, 0, 0);
        playerRig.head.rotation.set(0, 0, 0);
        playerRig.leftLeg.rotation.set(0, 0, 0);
        playerRig.rightLeg.rotation.set(0, 0, 0);
        playerRig.leftKnee.rotation.set(0, 0, 0);
        playerRig.rightKnee.rotation.set(0, 0, 0);
        playerRig.leftAnkle.rotation.set(0, 0, 0);
        playerRig.rightAnkle.rotation.set(0, 0, 0);
        playerRig.leftArm.rotation.set(0, 0, 0);
        playerRig.rightArm.rotation.set(0, 0, 0);
        playerRig.leftElbow.rotation.set(0, 0, 0);
        playerRig.rightElbow.rotation.set(0, 0, 0);
        if (playerRig.ringMesh) playerRig.ringMesh.visible = true;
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
          const knock = moveWalker(p,p.knockVx*dt,p.knockVy*dt,walkerBlocked('player',PLAYER_RADIUS,isCheckpoint));
          p.x=knock.x;p.y=knock.y;
          if(knock.hit){p.knockVx*=-.3;p.knockVy*=-.3;}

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

          resetHumanJoints(playerRig,dt);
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
          const manualMove = up || down || left || right;
          const walk = steerWalkInput(p.angle, up, down, left, right, dt);
          let {vx, vy} = walk;
          if (manualMove) p.angle = walk.angle;
          const blocked = walkerBlocked('player', PLAYER_RADIUS, isCheckpoint);
          let autoDistance = Infinity;
          if (!manualMove && waypointRef.current && !isLockedUp) {
            const route = routePoint('player', p, waypointRef.current, blocked, nowMs);
            if (route.done) { waypointRef.current = null; routesRef.current.delete('player'); }
            else if (route.point) {
              const dx = route.point.x - p.x, dy = route.point.y - p.y;
              autoDistance = Math.hypot(dx, dy);
              if (autoDistance > 0) { vx = dx / autoDistance; vy = dy / autoDistance; }
            }
          } else if (manualMove) {
            waypointRef.current = null; routesRef.current.delete('player');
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

          const pace = canSprint ? 135 : 72;
          p.strideSpeed=mag>.01 ? THREE.MathUtils.damp(p.strideSpeed,pace,11,dt) : 0;
          if (mag > 0.01) {
            const boostMult = staminaSurgeActive
              ? 1.4
              : espressoActive
                ? 1.45
                : 1;
            const moveSpeed = p.strideSpeed * boostMult;
            const step = Math.min(autoDistance, moveSpeed * dt);
            const dx = (vx / mag) * step;
            const dy = (vy / mag) * step;

            if (isLockedUp) {
              // Allow pacing inside the iron-barred HCPD Lockup cell only
              p.x = THREE.MathUtils.clamp(p.x + dx, LOCKUP_POS.x - 22, LOCKUP_POS.x + 18);
              p.y = THREE.MathUtils.clamp(p.y + dy, LOCKUP_POS.y - 22, LOCKUP_POS.y + 22);
            } else {
              const movement = moveWalker(p, dx, dy, blocked);
              p.x = movement.x; p.y = movement.y;
              frameDyn.update('player', circle(p.x, p.y, PLAYER_RADIUS));
              if (movement.hit && movement.distance < step * .45) replanIfBlocked('player', nowMs);
            }
            if (!manualMove && Math.hypot(p.x-frameStartX,p.y-frameStartY) > .01) p.angle = Math.atan2(p.y-frameStartY,p.x-frameStartX);
            // Drive the stride by actual displacement, not held keys (walls stop the feet).
          }
          const actualSpeed = Math.hypot(p.x-frameStartX,p.y-frameStartY)/Math.max(dt,.001);
          const running = actualSpeed > 31; // Use the running gait at the faster travel pace.
          const ratio = Math.min(1.2,actualSpeed/(running?49:18));
          const reverseStride = down && !up && manualMove;
          const strideDt = dt * (running ? 1 : 1.25);
          p.walkCycle = advanceHumanStride(p.walkCycle,ratio,running,reverseStride ? -strideDt : strideDt);
          animateHumanLocomotion(playerRig,p.walkCycle,ratio,running,dt,elapsed);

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

      const npcPosSnapshot = Object.fromEntries(
        NPC_ORDER.map((id) => [
          id,
          { x: npcAgentsRef.current[id].x, y: npcAgentsRef.current[id].y },
        ])
      ) as Record<NpcId, { x: number; y: number }>;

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
          const exitAnchor = isLockedUp
            ? LOCKUP_RELEASE_POS
            : {
                x: p.x + Math.cos(p.angle + Math.PI / 2) * 38,
                y: p.y + Math.sin(p.angle + Math.PI / 2) * 38,
              };
          const safe = nearestClear(
            exitAnchor,
            walkerBlocked('npc:' + id, NPC_RADIUS, isCheckpoint),
            120
          );
          if (!safe) {
            companionInCarRef.current = id;
            rig.group.visible = false;
            continue;
          }
          agent.x = safe.x;
          agent.y = safe.y;
          agent.barkText = isLockedUp
            ? id === 'zoya'
              ? 'HCPD grabbed you?! I’ll wait right outside the precinct, babe!'
              : 'HCPD locked you up—I’ll wait outside the precinct!'
            : id === 'zoya'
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

        // Dynamic Police Chase Reactions when HCPD sirens scream past
        const chaseNearby = activeWantedLevel > 0 && dist < 245 && id !== 'marcus';
        if (
          chaseNearby &&
          agent.stunTimer <= 0 &&
          nowMs - agent.lastBarkAt > 8500 &&
          !isSpeakingNow
        ) {
          agent.barkText =
            id === 'zoya'
              ? 'Babe HCPD is on us!! Tap Distract Cops & I’ll handle them!'
              : id === 'aarav'
                ? 'WHOA!! HCPD police chase right here!! Look at those sirens!'
                : id === 'meera'
                  ? 'Watch out—police chase! Everybody clear the sidewalk!'
                  : id === 'elena'
                    ? 'Oh no—HCPD is right behind you! Stay away from the café!'
                    : id === 'rohan'
                      ? 'Keep those sirens off Starlight’s velvet carpet, high roller!'
                      : id === 'nisha'
                        ? 'HCPD’s pinging your plates—duck into a blind spot!'
                        : id === 'kabir'
                          ? 'Whoa! Watch the spice stalls, dost—shake those cruisers!'
                          : id === 'maya'
                            ? 'HOLD ON—keep rolling, this police chase is insane footage!!'
                            : id === 'devika'
                              ? 'Sirens on East Bay? Dreadfully loud—lose them immediately.'
                              : id === 'tariq'
                                ? 'Don’t drag HCPD heat onto Harbor Pier 9, sailor!'
                                : id === 'sid'
                                  ? 'Arre bhai! Don’t park HCPD sirens outside Apex Corp—HR is watching!'
                                  : 'Too much HCPD heat! Get that chase away from my garage!';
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
          const knock = moveWalker(agent,agent.knockVx*dt,agent.knockVy*dt,walkerBlocked('npc:'+id,NPC_RADIUS,isCheckpoint));
          agent.x=knock.x;agent.y=knock.y;
          if(knock.hit){agent.knockVx*=-.3;agent.knockVy*=-.3;}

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

          resetHumanJoints(rig,dt);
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
        const gaitStartX=agent.x,gaitStartY=agent.y;
        const npcRouteId = 'npc:' + id;
        const npcBlocked = walkerBlocked(npcRouteId, NPC_RADIUS, isCheckpoint);
        const moveNpcToward = (target:Point, speed:number) => {
          const nav = routePoint(npcRouteId, agent, target, npcBlocked, nowMs);
          if (!nav.point) return false;
          const dx=nav.point.x-agent.x,dy=nav.point.y-agent.y,d=Math.hypot(dx,dy);
          if(d<.01)return false;
          const step=Math.min(d,speed*dt);
          const m=moveWalker(agent,dx/d*step,dy/d*step,npcBlocked);
          agent.x=m.x;agent.y=m.y;
          frameDyn.update(npcRouteId,circle(agent.x,agent.y,NPC_RADIUS));
          if(m.hit&&m.distance<step*.45)replanIfBlocked(npcRouteId,nowMs);
          return m.distance>.01;
        };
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
            const safe=nearestClear({x:targetX,y:targetY},npcBlocked,100);
            if(safe){agent.x=safe.x;agent.y=safe.y;}
          } else if (dFollow > 22 && !isZoyaDancing) {
            isMoving = moveNpcToward({x:targetX,y:targetY}, dFollow > 125 ? 62 : 44);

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
            if (!npcBlocked({x:backX,y:backY})) {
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
              const emergSpeed = id === 'meera' ? 56 : 48;
              isMoving = moveNpcToward(wp, emergSpeed);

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
                    victim.barkKind = 'friendly';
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
                agent.barkText = 'Tire marks logged—dispatching evidence to HCPD.';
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
                  ? 48
                  : id === 'aarav'
                    ? 20
                    : isRain
                      ? 21
                      : 16;
              isMoving = moveNpcToward(wp, npcSpeed);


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
                isMoving = moveNpcToward(targetPt, 28);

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

        // Smooth 11-bone gait; distinct walking/running cadence and flexion.
        const gaitSpeed=isMoving?Math.hypot(agent.x-gaitStartX,agent.y-gaitStartY)/Math.max(dt,.001):0;
        const gaitRunning=gaitSpeed>24 || (emotion==='Panicked'&&gaitSpeed>25);
        const gaitRatio=Math.min(1.2,gaitSpeed/(gaitRunning?49:18));
        agent.walkCycle=advanceHumanStride(agent.walkCycle,gaitRatio,gaitRunning,dt);
        animateHumanLegs(rig,agent.walkCycle,gaitRatio,gaitRunning,dt,elapsed+agent.x*.02);
        const armSwing=humanArmSwing(agent.walkCycle,gaitRunning,gaitRatio);

        // Keep emotion, conversation, emergency and weather gesture overrides.
        let targetLeftArmX = armSwing+(gaitRunning?.34:.1)*Math.min(gaitRatio,1);
        let targetLeftArmZ = -.096;
        let targetRightArmX = -armSwing+(gaitRunning?.34:.1)*Math.min(gaitRatio,1);
        let targetRightArmZ = .096;
        let targetTorsoX = (gaitRunning?.14:.035)*Math.min(gaitRatio,1);
        let targetHeadX = -(gaitRunning?.09:.02)*Math.min(gaitRatio,1);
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
          // Dramatic overhead waving to pull HCPD off the player's tail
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
          // Reacting to nearby HCPD police chase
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
          } else if (id === 'rohan') {
            targetRightArmX = -0.62 + Math.sin(elapsed * 3.8) * 0.16;
            targetHeadY = Math.sin(elapsed * 1.4) * 0.22;
          } else if (id === 'nisha') {
            targetRightArmX = -0.84 + Math.sin(elapsed * 5.2) * 0.08;
            targetLeftArmX = -0.68 + Math.cos(elapsed * 5.2) * 0.08;
            targetHeadX = 0.16;
          } else if (id === 'kabir') {
            targetRightArmX = -0.74 + Math.sin(elapsed * 4.6) * 0.22;
            targetHeadY = Math.sin(elapsed * 1.9) * 0.18;
          } else if (id === 'maya') {
            targetRightArmX = -1.15 + Math.sin(elapsed * 2.4) * 0.14;
            targetHeadY = Math.sin(elapsed * 2.2) * 0.32;
          } else if (id === 'devika') {
            targetRightArmX = -0.48;
            targetHeadZ = 0.06;
            targetHeadY = Math.sin(elapsed * 1.1) * 0.2;
          } else if (id === 'tariq') {
            targetRightArmX = -0.52 + Math.sin(elapsed * 1.7) * 0.1;
            targetHeadY = Math.sin(elapsed * 1.0) * 0.3;
          } else if (id === 'sid') {
            // Holding laptop briefcase in right hand while sipping filter-chai mug with left
            targetLeftArmX = -0.92 + Math.sin(elapsed * 2.1) * 0.14;
            targetRightArmX = -0.18;
            targetHeadY = Math.sin(elapsed * 1.3) * 0.22;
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

        animateHumanElbows(rig,agent.walkCycle,gaitRatio,gaitRunning,dt,isSpeakingNow||isZoyaDancing||isTreatingNow,elapsed);
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetLeftArmX, 8, dt);
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetLeftArmZ, 8, dt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRightArmX, 8, dt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, 8, dt);
        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targetTorsoX, 8, dt);
        if (!isZoyaDancing) {
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, .055*Math.sin(agent.walkCycle)*Math.min(gaitRatio,1), 8, dt);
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
          const knock = moveWalker(cit,cit.knockVx*dt,cit.knockVy*dt,walkerBlocked(cit.id,NPC_RADIUS,isCheckpoint));
          cit.x=knock.x;cit.y=knock.y;
          if(knock.hit){cit.knockVx*=-.3;cit.knockVy*=-.3;}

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

          resetHumanJoints(cit.rig,dt);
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

        const distToPlayer = Math.hypot(cit.x - p.x, cit.y - p.y);
        // Friendly everyday street proximity greeting when player walks past a normal citizen
        if (
          cit.panicTimer <= 0 &&
          !isLockedUp &&
          distToPlayer < 82 &&
          nowMs - cit.lastAutoGreetAt > 22000 &&
          (!cit.barkText || cit.barkUntil <= nowMs)
        ) {
          cit.lastAutoGreetAt = nowMs;
          cit.barkText = getFriendlyCitizenLine(
            cit.id,
            wState.weather,
            wState.cityEvent,
            currentCarName,
            activeWantedLevel,
            false
          );
          cit.barkUntil = nowMs + 4400;
          cit.barkKind = 'friendly';
          if (!p.inVehicleId && activeWantedLevel < 2) {
            cit.chatPauseUntil = Math.max(cit.chatPauseUntil, nowMs + 2400);
          }
        }

        const isChattingWithPlayer =
          cit.panicTimer <= 0 && cit.chatPauseUntil > nowMs && distToPlayer < 140;

        if (isChattingWithPlayer) {
          animateHumanLegs(cit.rig,cit.walkCycle,0,false,dt,elapsed);
          animateHumanElbows(cit.rig,cit.walkCycle,0,false,dt,true,elapsed);
          // Stop walking, face the player smoothly, and wave hello warmly
          const lookYaw = Math.atan2(p.x - cit.x, p.y - cit.y);
          let dRot = lookYaw - cit.rig.group.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          cit.rig.group.rotation.y += dRot * Math.min(1, dt * 8.5);

          cit.rig.leftLeg.rotation.x = THREE.MathUtils.damp(cit.rig.leftLeg.rotation.x, 0, 9, dt);
          cit.rig.rightLeg.rotation.x = THREE.MathUtils.damp(cit.rig.rightLeg.rotation.x, 0, 9, dt);
          cit.rig.leftArm.rotation.x = THREE.MathUtils.damp(cit.rig.leftArm.rotation.x, -0.22, 8, dt);
          cit.rig.rightArm.rotation.x = THREE.MathUtils.damp(cit.rig.rightArm.rotation.x, -2.25, 9, dt);
          cit.rig.rightArm.rotation.z = THREE.MathUtils.damp(
            cit.rig.rightArm.rotation.z,
            -0.32 + Math.sin(elapsed * 8.5 + cit.x) * 0.24,
            10,
            dt
          );
          cit.rig.head.rotation.x = THREE.MathUtils.damp(
            cit.rig.head.rotation.x,
            Math.sin(elapsed * 4.2) * 0.1,
            8,
            dt
          );
          cit.rig.torso.position.y = 0.84 + Math.sin(elapsed * 2.4 + cit.x) * 0.024;
        } else if (cit.route.length <= 1) {
          animateHumanLegs(cit.rig,cit.walkCycle,0,false,dt,elapsed);
          animateHumanElbows(cit.rig,cit.walkCycle,0,false,dt,true,elapsed);
          // Desk-bound Apex Corp Office Staff: face workstation & animate natural typing/working hands
          const restYaw = cit.stationaryFacing ?? 0;
          let dRot = restYaw - cit.rig.group.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          cit.rig.group.rotation.y += dRot * Math.min(1, dt * 6);
          cit.rig.leftLeg.rotation.x = THREE.MathUtils.damp(cit.rig.leftLeg.rotation.x, 0, 8, dt);
          cit.rig.rightLeg.rotation.x = THREE.MathUtils.damp(cit.rig.rightLeg.rotation.x, 0, 8, dt);
          cit.rig.leftArm.rotation.x = THREE.MathUtils.damp(
            cit.rig.leftArm.rotation.x,
            -0.78 + Math.sin(elapsed * 5.4 + cit.x) * 0.12,
            8,
            dt
          );
          cit.rig.rightArm.rotation.x = THREE.MathUtils.damp(
            cit.rig.rightArm.rotation.x,
            -0.78 - Math.sin(elapsed * 5.8 + cit.y) * 0.12,
            8,
            dt
          );
          cit.rig.rightArm.rotation.z = THREE.MathUtils.damp(cit.rig.rightArm.rotation.z, 0, 8, dt);
          cit.rig.head.rotation.x = THREE.MathUtils.damp(cit.rig.head.rotation.x, 0.08, 8, dt);
          cit.rig.torso.position.y = 0.84 + Math.sin(elapsed * 2.1 + cit.x) * 0.02;
        } else {
          cit.rig.rightArm.rotation.z = THREE.MathUtils.damp(cit.rig.rightArm.rotation.z, 0, 8, dt);
          cit.rig.head.rotation.x = THREE.MathUtils.damp(cit.rig.head.rotation.x, 0, 8, dt);
          const targetPt = cit.route[cit.waypointIdx % cit.route.length];
          const dx = targetPt.x - cit.x;
          const dy = targetPt.y - cit.y;
          const dTarget = Math.hypot(dx, dy);

          if (dTarget > 8) {
            const gaitX=cit.x,gaitY=cit.y;
            const moveSpd = cit.speed * (cit.panicTimer > 0 ? 1.07 : .36);
            const blocked = walkerBlocked(cit.id, NPC_RADIUS, isCheckpoint);
            const nav = routePoint(cit.id,cit,targetPt,blocked,nowMs);
            if(nav.point) {
              const dx=nav.point.x-cit.x,dy=nav.point.y-cit.y,d=Math.hypot(dx,dy);
              if(d>.01) {
                const step=Math.min(d,moveSpd*dt);
                const m=moveWalker(cit,dx/d*step,dy/d*step,blocked);
                cit.x=m.x;cit.y=m.y;
                frameDyn.update(cit.id,circle(cit.x,cit.y,NPC_RADIUS));
                if(m.hit&&m.distance<step*.45)replanIfBlocked(cit.id,nowMs);
              }
            } else if(nav.done) { cit.waypointIdx=(cit.waypointIdx+1)%cit.route.length; }


            const moveYaw = Math.atan2(dx, dy);
            let dRot = moveYaw - cit.rig.group.rotation.y;
            while (dRot > Math.PI) dRot -= Math.PI * 2;
            while (dRot < -Math.PI) dRot += Math.PI * 2;
            cit.rig.group.rotation.y += dRot * Math.min(1, dt * 7);

            const running=cit.panicTimer>0;
            const ratio=Math.min(1.2,Math.hypot(cit.x-gaitX,cit.y-gaitY)/Math.max(dt*(running?49:18),.001));
            cit.walkCycle=advanceHumanStride(cit.walkCycle,ratio,running,dt);
            animateHumanLocomotion(cit.rig,cit.walkCycle,ratio,running,dt,elapsed);
          } else {
            cit.waypointIdx = (cit.waypointIdx + 1) % cit.route.length;
            animateHumanLocomotion(cit.rig,cit.walkCycle,0,false,dt,elapsed);
          }
        }

        cit.rig.group.position.set(cit.x / SCALE, 0, cit.y / SCALE);
      }

      // 3. Animate Ambient 3D Traffic & Police Cruisers (low traffic volume at night)
      const activeTrafficLimit = getAmbientTrafficLimit(wState.clockMinutes, trafficList.length);
      const clockDelta = Math.abs(wState.clockMinutes - prevTrafficClockMin);
      const jumpedTime = clockDelta > 10 && clockDelta < 1430;
      prevTrafficClockMin = wState.clockMinutes;
      const isNightCalmTraffic = dayNight.nightFactor >= 0.72;

      for(const car of trafficList) {
        if(claimedRef.current.has(car.id))continue;
        const rig = car.rig;
        const shouldBeActive = car.trafficRank < activeTrafficLimit;
        if (!shouldBeActive) {
          if (car.active !== false) {
            const distToPlayer = Math.hypot(car.x - p.x, car.y - p.y);
            const nearRoadEdge =
              car.vx !== 0
                ? car.x < 80 || car.x > WORLD_WIDTH - 80
                : car.y < 80 || car.y > WATER_RECT.y - 100;
            if (jumpedTime || distToPlayer > 360 || nearRoadEdge) {
              car.active = false;
              rig.group.visible = false;
              continue;
            }
          } else {
            rig.group.visible = false;
            continue;
          }
        } else if (car.active === false) {
          const spawnBlocked = carBlocked(car.id, true, isCheckpoint)(car);
          if (!spawnBlocked && (jumpedTime || Math.hypot(car.x - p.x, car.y - p.y) > 220)) {
            car.active = true;
            rig.group.visible = true;
            frameDyn.update(car.id, vehicleShape(car, true,car.kind));
          } else {
            rig.group.visible = false;
            continue;
          }
        }

        // Give a pedestrian beside a passing car time to tap Drive.
        const gap=Math.hypot(car.x-p.x,car.y-p.y);
        if(!p.inVehicleId&&gap<54&&!car.yielded){
          car.brakeTimer=Math.max(car.brakeTimer,1.8);
          car.yielded=true;
        }else if(gap>85)car.yielded=false;
        car.brakeTimer = Math.max(0, car.brakeTimer - dt);
        const speedMult = car.isPolice && (isHeist || isCheckpoint)
          ? 1.55
          : !car.isPolice && isNightCalmTraffic
            ? 0.84
            : 1;
        const distance=car.brakeTimer > 0 ? 0 : advanceTraffic(car,dt,speedMult,carBlocked(car.id,true,isCheckpoint));
        if(rig.updateRider&&Math.hypot(car.x-p.x,car.y-p.y)<310)rig.updateRider(elapsed);
        if(distance>0)frameDyn.update(car.id,vehicleShape(car,true,car.kind));
        for(const wheel of rig.wheels)wheel.rotation.x+=distance/SCALE*2.2;
        rig.group.position.set(car.x/SCALE,0,car.y/SCALE);
        if(car.isPolice&&rig.sirenRed&&rig.sirenBlue) {
          const active=isHeist||isCheckpoint;
          const flash=Math.floor(elapsed*10)%2===0;
          (rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity=active?(flash?3.5:.2):.15;
          (rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity=active?(flash?.2:3.5):.15;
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

      // 3c. HCPD Police Pursuit Cruisers (2-5 Stars): Active Chase, Alley Stealth, Arrest & Evasion
      const targetPoliceCount = isLockedUp ? 0 : policeUnits(wantedLevel,directorRef.current.directorStrategy);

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
      let availableUnit=0;
      for (let i = 0; i < pursuitList.length; i++) {
        const cop = pursuitList[i];
        if(claimedRef.current.has(cop.id))continue;
        const shouldBeActive = availableUnit++ < targetPoliceCount;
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
        const turn = Math.sign(aDiff) * Math.min(Math.abs(aDiff), 3.25 * dt);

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
        const strategy=directorRef.current.directorStrategy;
        const desiredSpeed = dist < 54 ? 0 : maxCopSpeed*(strategy==='patrol'?.72:strategy==='checkpoint'?.85:1);
        cop.speed = THREE.MathUtils.damp(cop.speed, desiredSpeed, 3.8, dt);

        const blocked = carBlocked(cop.id,false,isCheckpoint);
        const movement = moveVehicle(cop,cop.speed*dt,turn,blocked);
        cop.x=movement.x;cop.y=movement.y;cop.angle=movement.angle;
        frameDyn.update(cop.id,vehicleShape(cop,true));
        if(movement.distance<.01 && dist>60){
          cop.stuckTimer+=dt;
          if(cop.stuckTimer>2.4 && dist>260)spawnPursuitUnitNearPlayer(cop,i);
        } else cop.stuckTimer=0;

        cop.rig.group.position.set(cop.x / SCALE, 0, cop.y / SCALE);
        cop.rig.group.rotation.y = Math.atan2(
          Math.cos(cop.angle),
          Math.sin(cop.angle)
        );
        steerVehicleWheels(cop.rig,THREE.MathUtils.clamp(aDiff/.48,-1,1),dt);
        for (const wheel of cop.rig.wheels) {
          wheel.rotation.x += movement.distance / SCALE * 2.2;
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

      // Procedural HCPD Police Siren pulse only when pursuit cruisers are actively chasing nearby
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
            // BUSTED! Lock player in HCPD Lockup Cell!
            arrestProgressRef.current = 0;
            evadeTimerRef.current = 0;
            alleyHideTimerRef.current = 0;
            alleyHideLabelRef.current = null;
            playLockupSlamSound();
            cameraShakeRef.current = 0.75;
            hitFlashUntilRef.current = nowMs + 480;

            if (activeCarForArrest) activeCarForArrest.speed = 0;
            cancelTransfer();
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
              if(claimedRef.current.has(cop.id))continue;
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
                if(claimedRef.current.has(cop.id))continue;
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
        const palmDistance=RENDER_TIERS[quality.tier].palmDistance;
        const dx=pt.group.position.x-p.x/SCALE,dz=pt.group.position.z-p.y/SCALE;
        const distanceSquared=dx*dx+dz*dz;
        const threshold=quality.tier===0?100:quality.tier===1?68:quality.tier===2?48:quality.tier===3?35:14;
        const lodDistance=threshold+(pt.low?-3:3);
        const low=distanceSquared>lodDistance*lodDistance;
        if(low!==pt.low){pt.setLowDetail(low);pt.low=low;}
        if(pt.group.parent?.visible===false||distanceSquared>palmDistance*palmDistance)continue;
        pt.group.rotation.z = Math.sin(elapsed * 1.1 + pt.phase) * .012;
        pt.crown.rotation.z = Math.sin(elapsed * 1.6 + pt.phase) * .045;
      }

      for(const fleet of [trafficList,pursuitList])for(const unit of fleet){
        const driver=unit.rig.occupant;
        if(!driver||claimedRef.current.has(unit.id)||transfer.current?.driver===driver)continue;
        const near=unit.active!==false&&Math.hypot(unit.x-p.x,unit.y-p.y)<245;
        driver.group.visible=near;
        if(near){
          seatPose(driver,unit,1,1);
          const turn=unit.rig.frontSteering[0]?.rotation.y??0;
          driver.leftArm.rotation.x+=turn*.4;
          driver.rightArm.rotation.x-=turn*.4;
          driver.leftWrist.rotation.z=driver.rightWrist.rotation.z=-turn*.7;
          driver.head.rotation.y=turn*.55+.075*Math.sin(elapsed*1.45+driver.group.id);
        }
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
        camera.position.copy(_camDesired);
      } else {
      const dx = p.x - frameStartX, dz = p.y - frameStartY;
      const moved = Math.hypot(dx, dz) > .025;
      const turned = Math.abs(wrapAngle(p.angle - frameStartAngle)) > .0001;
      // Frame the opening from the curb. Follow-camera smoothing, wall
      // clearance and manual orbit remain in control throughout the handover.
      const boardingShot=job && !job.path.length && cameraCtrl.mode==='chase' && !manualOrbit;
      updateFollowCamera(cameraCtrl.follow, {
        heading: boardingShot?job.car.angle+job.side*1.02:p.angle, moved: moved || turned || !!boardingShot,
        subject: boardingShot?'boarding':activeCar ? activeCar.id : 'walk', driving: !!activeCar,
        signedSpeed: !boardingShot && dt > 0 ? (dx * Math.cos(p.angle) + dz * Math.sin(p.angle)) / dt : 0,
        speedRatio, mode: cameraCtrl.mode, zoom: cameraCtrl.distance,
        manualOrbit, now: frameNow, dt,
      });
      const follow = cameraCtrl.follow;
      const sin = Math.sin(follow.yaw), cos = Math.cos(follow.yaw);
      const streetShot=!boardingShot&&coastDemo&&!activeCar&&cameraCtrl.mode==='chase';
      const focusHeight = boardingShot?1:activeCar ? 1.2 : streetShot ? 1.64 : WALK_FOCUS_HEIGHT;
      const shotHeight=follow.height-(streetShot ? .66 : 0);
      const shotDistance=follow.distance*(streetShot ? .80 : 1);
      // Smooth the orbit angle and radius rather than world coordinates; a 180°
      // turn must go around the player, never through them or leave them behind.
      _camAnchor.set(px3, focusHeight, pz3);
      _camDesired.set(px3 + sin * shotDistance, shotHeight, pz3 + cos * shotDistance);
      const clearance = updateCameraClearance(follow,
        cameraClearance(_camAnchor, _camDesired, CAMERA_OBSTACLES), dt);
      camera.position.copy(_camAnchor).lerp(_camDesired, clearance);
      camera.position.y = cameraElevation(focusHeight, shotHeight, clearance);
      // Look slightly ahead in the current view, keeping the actor in frame.
      const lead = (boardingShot?.48:follow.lead) * clearance;
      _camTarget.set(px3 - sin * lead, focusHeight, pz3 - cos * lead);
      }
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
        for (let i = 0; i < RENDER_TIERS[quality.tier].rain; i++) {
          let yTop = arr[i * 6 + 1] - fall;
          if (yTop < 0) yTop = 26 + Math.random() * 4;
          arr[i * 6 + 1] = yTop;
          arr[i * 6 + 4] = yTop - 1.45;
        }
        posAttr.needsUpdate = true;
      }

      // Animate 3D Active Side-Quest Beacon & Glowing Directional Waypoint Arrow around Player
      const originalQuest=activeQuestRef.current;
      let liveQuest=originalQuest;
      cargo.visible=getaway.group.visible=fugitive.group.visible=false;
      field.current=null;
      chaseBody.current=null;
      if(originalQuest?.job&&originalQuest.status==='active'){
        if(progress.current.id!==originalQuest.id)progress.current=beginJob(originalQuest.id);
        const state=progress.current;
        const priorLeg=state.leg,priorDistance=state.distance;
        let f=jobFrame(originalQuest,state,p,activeCar??undefined,dt);
        const mode=originalQuest.job.kind;
        let moving=true;
        if(mode==='runner'||mode==='sedan'){
          const actor='field-pursuit';
          const shape=()=>mode==='runner'?circle(f.x,f.y,NPC_RADIUS):
            vehicleShape({x:f.x,y:f.y,angle:Math.PI/2-f.yaw},true);
          if(cityPhysics.blocked(shape(),{dynamicIndex:frameDyn,ignoreId:actor})){
            state.leg=priorLeg;state.distance=priorDistance;
            f=jobFrame(originalQuest,state,p,activeCar??undefined,0);
            moving=false;
          }
          state.waiting=moving?0:(state.waiting??0)+dt;
          if(state.waiting>1.4){state.reverse=!state.reverse;state.waiting=0;}
          chaseBody.current={id:actor,shape:shape()};
        }
        if(state.loaded&&state.loaded!==p.inVehicleId){
          const parked=vehiclesRef.current.find(v=>v.id===state.loaded);
          if(parked){f.x=parked.x;f.y=parked.y;}
        }
        field.current=f;
        liveQuest={...originalQuest,targetX:f.x,targetY:f.y};
        const kind=originalQuest.job.kind;
        if(kind==='cargo'){
          cargo.visible=true;
          casing.color.setHex(/Serum|vaccine/.test(originalQuest.title)?0x38c7cd:/SSD|ECU/.test(originalQuest.title)?0x626d86:0xe49a43);
          const carrier=state.loaded?drivableRigs.get(state.loaded):null;
          cargo.rotation.set(0,0,0);
          cargo.scale.setScalar(1);
          if(carrier)mountParcel(cargo,carrier);
          else cargo.position.set(f.x/SCALE,.24,f.y/SCALE);
        }else if(kind!=='relay'){
          const rig=kind==='runner'?fugitive:getaway;
          rig.group.visible=true;
          rig.group.position.set(f.x/SCALE,0,f.y/SCALE);
          rig.group.rotation.y=f.yaw;
          if(kind==='runner')animateHumanLocomotion(fugitive,elapsed*13,moving?1:0,moving,dt,elapsed);
          else if(moving)for(const wheel of getaway.wheels)wheel.rotation.x+=dt*38;
        }
      }
      const directorTarget=directorRef.current.directorTarget;
      const step=directorRef.current.deliveryStep;
      deliveryCargo.visible=false;
      if(step!==undefined&&directorTarget){
        const carrier=activeCar&&drivableRigs.get(activeCar.id);
        if(step===0){
          deliveryCargo.visible=true;
          deliveryCargo.rotation.set(0,0,0);
          deliveryCargo.scale.setScalar(1);
          deliveryCargo.position.set(directorTarget.x/SCALE,.24,directorTarget.y/SCALE);
        }else if(carrier){
          deliveryCargo.visible=true;
          mountParcel(deliveryCargo,carrier);
          if(progress.current.loaded===activeCar.id&&cargo.visible)deliveryCargo.position.y+=.41;
        }
      }
      const marker=directorTarget?{targetX:directorTarget.x,targetY:directorTarget.y,questType:undefined}:liveQuest?.status==='active'?liveQuest:null;
      if (marker) {
        questBeacon.group.visible = true;
        questBeacon.group.position.set(
          marker.targetX / SCALE,
          0,
          marker.targetY / SCALE
        );
        questBeacon.crystal.rotation.y = elapsed * 2.4;
        questBeacon.crystal.position.y = 2.6 + Math.sin(elapsed * 3.2) * 0.35;
        const qPulse = 1 + Math.sin(elapsed * 5) * 0.14;
        questBeacon.ring.scale.set(qPulse, qPulse, 1);

        const qdx = marker.targetX - p.x;
        const qdy = marker.targetY - p.y;
        const qDist = Math.hypot(qdx, qdy);
        if (!isLockedUp && qDist > 68) {
          waypointArrow.group.visible = true;
          waypointArrow.group.position.set(px3, 0, pz3);
          const arrowScale = activeCar ? 1.24 : 0.84;
          waypointArrow.group.scale.set(arrowScale, 1, arrowScale);
          waypointArrow.pointerPivot.rotation.y = Math.atan2(qdx, qdy);
          const arrowHex = directorTarget ? 0xa78bfa :
            marker.questType === 'finale'
              ? 0xfbbf24
              : marker.questType === 'street_race' ||
                  marker.questType === 'getaway'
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

      // Broad-phase visual culling avoids traversing hundreds of hidden child meshes.
      // Do not cull nearby offscreen shadow casters; no actor logic is skipped.
      camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      visibilityFrustum.setFromProjectionMatrix(viewProjection);
      const shadowMs=RENDER_TIERS[quality.tier].shadowMs;
      const refreshShadow=renderer.shadowMap.enabled&&frameNow-lastShadowAt>=shadowMs;
      for(const {root,wrapper,radius,centerY,detail,proxy} of cullables) {
        if(!root.visible){wrapper.visible=false;continue;}
        const x=root.position.x,z=root.position.z;
        visibilitySphere.center.set(x,root.position.y+centerY,z);
        visibilitySphere.radius=radius;
        const shadowRange=48+radius;
        const nearShadow=refreshShadow&&(x-px3)**2+(z-pz3)**2<shadowRange**2;
        wrapper.visible=nearShadow||visibilityFrustum.intersectsSphere(visibilitySphere);
        if(detail&&proxy&&wrapper.visible){
          const limit=quality.tier>=3?30:42;
          const distance=(x-px3)**2+(z-pz3)**2;
          const far=fastPipeline.active&&distance>limit*limit;
          detail.visible=!far;proxy.visible=far;
          if(far){proxy.position.copy(root.position);proxy.quaternion.copy(root.quaternion);proxy.scale.copy(root.scale);}
        }
      }
      if(refreshShadow) {
        renderer.shadowMap.needsUpdate=true;lastShadowAt=frameNow;
      }
      frameDynamicIndexRef.current = null;
      // Advance lightweight exhaust / tire dust particles
      let exhaustDirty = false;
      for (let i = 0; i < EXHAUST_COUNT; i++) {
        if (exhaustLife[i] <= 0) continue;
        exhaustLife[i] -= dt;
        const idx = i * 3;
        if (exhaustLife[i] <= 0) {
          exhaustPos[idx + 1] = -999;
        } else {
          exhaustPos[idx] += exhaustVel[idx] * dt;
          exhaustPos[idx + 1] += exhaustVel[idx + 1] * dt;
          exhaustPos[idx + 2] += exhaustVel[idx + 2] * dt;
          exhaustVel[idx] *= 0.96;
          exhaustVel[idx + 2] *= 0.96;
        }
        exhaustDirty = true;
      }
      if (exhaustDirty) {
        exhaustGeo.attributes.position.needsUpdate = true;
        exhaustGeo.attributes.life.needsUpdate = true;
      }
      fastPipeline.sync();
      const submitStart=performance.now();
      sampleSim+=submitStart-frameNow;
      updateSky(camera,dayNight.cloudOpacity,dayNight.sunsetFactor,dayNight.nightFactor,isRain);
      updateCoast(camera,dayNight.nightFactor,dayNight.sunsetFactor);
      if(mist)mist.value=dayNight.sunsetFactor;
      scene.environmentIntensity=.8-.49*dayNight.nightFactor;
      tide?.update(camera,elapsed,quality.tier===0&&!mobile);
      if (composer && quality.tier <= 1) {
        grade.uniforms.rush.value=THREE.MathUtils.smoothstep(speedRatio,.46,1);
        grade.uniforms.warmth.value=dayNight.sunsetFactor;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      sampleRender+=performance.now()-submitStart;sampleCount++;

      // Update Corner Radar Minimap at 10 Hz (using cached HiDPI static city backdrop)
      radarTimer += dt;
      if (radarTimer >= 0.1) {
        radarTimer = 0;
        if (radarRef.current) {
          const radarQuestWaypoint = directorTarget
            ? { x: directorTarget.x, y: directorTarget.y, color: '#A78BFA', label: 'MISSION' }
            : liveQuest && liveQuest.status === 'active'
              ? {
                  x: liveQuest.targetX,
                  y: liveQuest.targetY,
                  color:
                    liveQuest.questType === 'finale'
                      ? '#FBBF24'
                      : liveQuest.questType === 'getaway' || liveQuest.questType === 'street_race'
                        ? '#F59E0B'
                        : '#22D3EE',
                  label: liveQuest.job ? liveQuest.job.kind.toUpperCase() :
                    liveQuest.questType === 'finale'
                      ? 'FINALE'
                      : liveQuest.questType === 'street_race'
                        ? 'RACE'
                        : 'QUEST',
                }
              : null;
          drawRadarOverlay(
            radarRef.current,
            p.x,
            p.y,
            p.angle,
            isHeist,
            showStingBoat,
            radarQuestWaypoint,
            waypointRef.current,
            vehiclesRef.current,
            npcAgentsRef.current,
            activeNpcIdRef.current,
            pursuitList,
            wantedLevel > 0 && !isLockedUp,
            Math.floor(elapsed * 8) % 2 === 0,
            elapsed,
            radarExpandedRef.current
          );
        }
      }

      // Update React HUD & Projected 3D NPC Nameplates + Floating Speech Bubbles at 10 Hz
      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        directorRef.current.onDirectorPosition?.({x:p.x,y:p.y,driving:Boolean(p.inVehicleId)});

        const rect = {width:viewportWidth,height:viewportHeight};
        const labels = {} as Record<NpcId, ProjectedNpcLabel>;
        for (const id of NPC_ORDER) {
          const agent = npcAgentsRef.current[id];
          _projVec.set(agent.x / SCALE, id === 'aarav' ? 2.15 : 2.62, agent.y / SCALE);
          _projVec.project(camera);
          const inFront = _projVec.z < 1;
          const sx = Math.round((_projVec.x * 0.5 + 0.5) * rect.width);
          const sy = Math.round((-_projVec.y * 0.5 + 0.5) * rect.height);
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
                role: cit.role,
                x: sx,
                y: sy,
                text: cit.barkText,
                kind: cit.barkKind,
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

        let nearbyCitizen: { id: string; name: string; role: string } | null = null;
        if (!nearbyNpcId && !isLockedUp) {
          let bestCitDist = 96;
          for (const cit of citizenList) {
            if (cit.stunTimer > 0 || cit.panicTimer > 0) continue;
            const d = Math.hypot(cit.x - p.x, cit.y - p.y);
            if (d < bestCitDist) {
              bestCitDist = d;
              nearbyCitizen = { id: cit.id, name: cit.name, role: cit.role };
            }
          }
        }

        const nearOfficeChai =
          !isLockedUp &&
          Math.hypot(
            SID_OFFICE_PLAZA.chaiStationX - p.x,
            SID_OFFICE_PLAZA.chaiStationY - p.y
          ) < 76;

        const nearInternetHub =
          !isLockedUp &&
          Math.hypot(
            APEX_OFFICE_INTERIOR.internetHubX - p.x,
            APEX_OFFICE_INTERIOR.internetHubY - p.y
          ) < 42;

        const nearHotelActivity: 'dinner' | 'dance' | 'rest' | null = isLockedUp
          ? null
          : Math.hypot(PALM_GRAND_INTERIOR.dinnerX - p.x, PALM_GRAND_INTERIOR.dinnerY - p.y) < 48
            ? 'dinner'
            : Math.hypot(PALM_GRAND_INTERIOR.danceX - p.x, PALM_GRAND_INTERIOR.danceY - p.y) < 48
              ? 'dance'
              : Math.hypot(PALM_GRAND_INTERIOR.restX - p.x, PALM_GRAND_INTERIOR.restY - p.y) < 48
                ? 'rest'
                : null;

        const nearPier9Sting =
          showStingBoat &&
          Math.hypot(
            PIER9_INTERCEPT_POS.x - p.x,
            PIER9_INTERCEPT_POS.y - p.y
          ) < 145;

        const nearActiveQuest = Boolean(
          liveQuest &&
            liveQuest.status === 'active' &&
            (liveQuest.job ? field.current?.ready : Math.hypot(liveQuest.targetX - p.x, liveQuest.targetY - p.y) < 125)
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

        const nearbyVehicleName=p.inVehicleId?null:reachableCar(p,isCheckpoint)?.vehicle.name??null;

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
          ) >= 4 ||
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
          nearbyCitizen: isLockedUp ? null : nearbyCitizen,
          nearOfficeChai,
          nearInternetHub,
          nearHotelActivity,
          nearbyVehicleName: isLockedUp ? null : nearbyVehicleName,
          inVehicleName: activeCar?.name ?? null,
          nearPier9Sting: isLockedUp ? false : nearPier9Sting,
          nearActiveQuest: isLockedUp ? false : nearActiveQuest,
          nearVikramGarage,
          espressoSecondsLeft,
          staminaSurgeSecondsLeft,
          districtName: isLockedUp ? 'HCPD Precinct Lockup' : nextDistrict,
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
                      SCALE
                  )
                )
              : 0,
          lockupSecondsLeft,
          activePoliceCount: pursuitList.filter(unit=>unit.active).length,
          labels,
          citizenBarks,
        });
      }

      scheduleNextFrame();
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(softwareTimerId);
      frameDynamicIndexRef.current = null;
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', cancelOrbit);
      canvas.removeEventListener('lostpointercapture', cancelOrbit);
      window.removeEventListener('blur', cancelOrbit);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      fastPipeline.dispose();
      routesRef.current.clear();
      const geometries = new Set<THREE.BufferGeometry>(retiredGeometries);
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>([shadowTex,asphaltTex,pavingTex,woodTex,waterTex]);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          geometries.add(obj.geometry);
          for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
            materials.add(mat);
            for(const value of Object.values(mat)) if(value instanceof THREE.Texture && value!==envTex) textures.add(value);
          }
        }
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (obj instanceof THREE.SkinnedMesh) obj.skeleton.dispose();
      });
      geometries.forEach(g=>g.dispose());
      materials.forEach(m=>m.dispose());
      textures.forEach(t=>t.dispose());
      tide?.dispose();
      envTarget?.dispose();
      if(composer){
        composer.passes.forEach(pass=>pass.dispose());
        composer.dispose();
      }else grade.dispose();
      moonKey.shadow.dispose();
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

  const dayNight = computeCityVisualTheme(world.clockMinutes, world.weather);

  const twilight=dayNight.sunsetFactor;
  const grade=(base:string,tint:string)=>`color-mix(in srgb, ${base}, ${tint} ${twilight*93}%)`;
  const containerThemeVars = {
    '--hc-sky-top': grade(dayNight.skyTop,'#210f39'),
    '--hc-sky-mid': grade(dayNight.skyMid,'#8b286b'),
    '--hc-sky-low': grade(dayNight.skyLow,'#f96973'),
    '--hc-sky-horizon': grade(dayNight.skyHorizon,'#ffaf72'),
    '--hc-horizon-glow': dayNight.horizonGlow,
    '--hc-cloud-opacity': dayNight.cloudOpacity,
    '--hc-veil-top': dayNight.lightingVeilTop,
    '--hc-veil-bottom': dayNight.lightingVeilBottom,
  } as CSSProperties;

  return (
    <main
      data-time-phase={dayNight.phaseKey}
      data-lighting-mode="clock"
      style={containerThemeVars}
      className="flex-1 min-w-0 h-full relative hack-city-sky overflow-hidden select-none"
    >

      {/* Dedicated Transparent WebGL Mount Container */}
      <div ref={mountRef} className="relative z-[1] w-full h-full cursor-crosshair" />

      {/* Atmospheric Theme Lighting Overlay (Neon Sunset <-> Deep Midnight) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] opacity-50 hack-city-lighting-veil"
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
                <div className="px-2.5 py-1.5 rounded-xl bg-[#2B221F]/96 border border-cyan-400/75 text-[10px] sm:text-[11px] font-medium text-cyan-200 shadow-lg flex items-center gap-1.5 whitespace-nowrap">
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
                    className={`max-w-[156px] sm:max-w-[235px] px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-[#2B221F]/95 text-[10px] sm:text-[11px] leading-snug text-slate-100 shadow-lg text-center line-clamp-2 ${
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
                className={`pointer-events-auto px-2 py-0.5 rounded-md bg-[#1E1917]/82 border transition-colors text-left ${
                  lbl.inMeeting
                    ? 'border-fuchsia-400/55 hover:border-fuchsia-300'
                    : 'border-white/12 hover:border-cyan-400/60'
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap leading-tight">
                  <span className="font-display text-[10px] sm:text-[11px] font-medium text-white/95">
                    {prof.shortName}
                  </span>
                  <span className={`text-[9px] font-mono ${emStyle.textClass}`}>
                    {rt.emotion}
                  </span>
                </div>
                {lbl.inMeeting && lbl.activityLabel && (
                  <div className="hidden sm:block text-[9px] whitespace-nowrap truncate max-w-[140px] leading-tight text-fuchsia-300/90 mt-0.5">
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
            <div
              className={`max-w-[180px] sm:max-w-[230px] px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-[11px] leading-snug shadow-lg text-center ${
                cb.kind === 'friendly'
                  ? 'bg-[#0B1928]/95 border border-sky-400/65 text-sky-50'
                  : 'bg-[#1A0D18]/95 border border-rose-400/60 text-rose-100'
              }`}
            >
              <span
                className={`font-semibold mr-1 ${
                  cb.kind === 'friendly' ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {cb.name}
                {cb.kind === 'friendly' ? ` (${cb.role})` : ''}:
              </span>
              &ldquo;{cb.text}&rdquo;
            </div>
          </div>
        ))}
      </div>

      {/* Top-Left Compact Unified HUD Strip (District, Vitals, Credits, Medkit + Quiet Active Objective) */}
      <div
        className={`pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 max-w-[calc(100%-108px)] sm:max-w-[340px] ${
          dockOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <div className="pointer-events-auto bg-[#1E1917]/84 border border-white/12 rounded-xl px-2.5 py-2 sm:px-3 sm:py-2 flex flex-col gap-1.5 shadow-lg max-w-full">
          {/* Row 1: District or Vehicle Speed */}
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="font-display text-xs font-semibold text-white truncate">
                {hud.inVehicleName ? hud.inVehicleName : hud.districtName}
              </span>
            </div>
            <span className="font-mono text-[11px] text-amber-300 font-semibold tabular-nums shrink-0 inline-flex items-center gap-1">
              {hud.inVehicleName ? (
                <span className="text-cyan-300">{hud.speedMph} MPH</span>
              ) : (
                <>
                  <Coins className="w-3 h-3 text-amber-400" />
                  <span>{player.credits}₡</span>
                </>
              )}
            </span>
          </div>

          {/* Row 2: Slim Vitals + Medkit */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 flex-1 min-w-[128px]">
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        player.health <= 35 ? 'bg-rose-500' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${player.health}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Zap className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
                  <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        hud.staminaSurgeSecondsLeft > 0 ? 'bg-emerald-300' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${player.stamina}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {hud.inVehicleName && (
              <span className="font-mono text-[11px] text-amber-300 font-semibold tabular-nums shrink-0">
                {player.credits}₡
              </span>
            )}

            {player.medicalKits > 0 ? (
              <button
                type="button"
                onClick={() => onUseMedkitRef.current?.()}
                title="Use Medical Kit [H]"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] font-mono font-semibold text-emerald-200 transition-colors whitespace-nowrap shrink-0"
              >
                <BriefcaseMedical className="w-3 h-3 text-emerald-300" />
                <span>×{player.medicalKits}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  cancelTransfer();
                  const spot = NPC_PLACEMENTS.meera;
                  playerRef.current.inVehicleId = null;
                  onVehicleChangeRef.current?.(null);
                  waypointRef.current = {
                    x: spot.spawnPlayerX,
                    y: spot.spawnPlayerY,
                  };
                  onFocusNpc('meera');
                }}
                title="Walk to Dr. Meera's Clinic to buy Medkits"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/6 hover:bg-emerald-500/20 border border-white/10 text-[11px] font-mono text-slate-300 hover:text-emerald-200 transition-colors whitespace-nowrap shrink-0"
              >
                <BriefcaseMedical className="w-3 h-3 text-emerald-400" />
                <span>0</span>
              </button>
            )}
          </div>
        </div>

        {/* Quiet Active Objective & Buffs Line (only rendered when something is live) */}
        {((activeQuest && activeQuest.status === 'active') ||
          (finaleUnlocked && !finaleCompleted) ||
          worldEffects.bansheeNitroArmor ||
          worldEffects.bansheeTuned ||
          hud.staminaSurgeSecondsLeft > 0 ||
          hud.espressoSecondsLeft > 0 ||
          (worldEffects.pier9StingActive && !worldEffects.pier9Arrested)) && (
          <div
            className={`flex-col items-start gap-1 max-w-full ${
              player.wantedLevel > 0 && !activeQuest?.job ? 'hidden sm:flex' : 'flex'
            }`}
          >
            {activeQuest && activeQuest.status === 'active' && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1E1917]/80 border border-white/10 text-[11px] text-slate-100 max-w-full">
                {hud.questSecondsLeft > 0 && (
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono font-semibold tabular-nums shrink-0 ${
                      hud.questSecondsLeft <= 15 ? 'text-rose-300' : 'text-amber-300'
                    }`}
                  >
                    <Timer className="w-3 h-3" />
                    {Math.floor(hud.questSecondsLeft / 60)}:
                    {String(hud.questSecondsLeft % 60).padStart(2, '0')}
                  </span>
                )}
                <span className="truncate font-medium">
                  {activeQuest.title}
                  {activeQuest.job&&<span className="block text-amber-200 text-[11px] whitespace-normal">{field.current?.hint}</span>}
                </span>
                {hud.activeQuestDistanceM > 0 && (
                  <span className="font-mono text-[10px] text-cyan-300 tabular-nums shrink-0">
                    {hud.activeQuestDistanceM}m
                  </span>
                )}
              </div>
            )}

            {finaleUnlocked &&
              !finaleCompleted &&
              activeQuest?.questType !== 'finale' &&
              onLaunchFinale && (
                <button
                  type="button"
                  onClick={onLaunchFinale}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[11px] transition-colors shadow"
                >
                  <Star className="w-3 h-3 fill-slate-950" />
                  <span>Start Vault Finale</span>
                </button>
              )}

            {(worldEffects.bansheeNitroArmor ||
              worldEffects.bansheeTuned ||
              hud.staminaSurgeSecondsLeft > 0 ||
              hud.espressoSecondsLeft > 0 ||
              (worldEffects.pier9StingActive && !worldEffects.pier9Arrested)) && (
              <div className="px-2 py-0.5 rounded-md bg-[#1E1917]/70 text-[10px] font-mono text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {worldEffects.bansheeNitroArmor ? (
                  <span className="text-fuchsia-300 inline-flex items-center gap-1">
                    <Flame className="w-2.5 h-2.5 text-amber-300" />
                    Nitro +50%
                  </span>
                ) : worldEffects.bansheeTuned ? (
                  <span className="text-cyan-300">Turbo +35%</span>
                ) : null}
                {hud.staminaSurgeSecondsLeft > 0 && (
                  <span className="text-emerald-300 tabular-nums">
                    Surge {hud.staminaSurgeSecondsLeft}s
                  </span>
                )}
                {hud.espressoSecondsLeft > 0 && (
                  <span className="text-amber-300 tabular-nums">
                    Espresso {hud.espressoSecondsLeft}s
                  </span>
                )}
                {worldEffects.pier9StingActive && !worldEffects.pier9Arrested && (
                  <span className="text-fuchsia-300">Pier 9 Sting</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top-Right Minimal Controls: Go Menu Popover, Camera, Audio, Keybinds */}
      <div
        ref={topRightControlsRef}
        className={`absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex-col sm:flex-row items-end sm:items-center gap-1.5 ${
          dockOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        {/* Fast Travel / Go Popover Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setGoMenuOpen((prev) => !prev);
              setControlsHelpOpen(false);
            }}
            aria-expanded={goMenuOpen}
            aria-label="Fast walk destinations"
            className={`h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              goMenuOpen
                ? 'bg-[#3C2D28] border-cyan-400/50 text-white'
                : 'bg-[#1E1917]/84 border-white/12 text-slate-100 hover:border-white/30'
            }`}
          >
            <Navigation className="w-3.5 h-3.5 text-cyan-400" />
            <span>Go</span>
            <ChevronDown
              className={`w-3 h-3 text-slate-400 transition-transform ${
                goMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {goMenuOpen && (
            <div className="absolute right-0 top-11 w-[264px] rounded-xl bg-[#302420]/98 border border-white/15 shadow-2xl p-3 z-50 flex flex-col gap-2.5">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Places
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      startWalkTo({ x: PALM_GRAND_INTERIOR.southDoorX, y: 745 });
                      setGoMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-medium text-rose-200 transition-colors"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>Palm Grand Hotel</span>
                  </button>
                  {activeQuest && activeQuest.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => {
                        startWalkTo(questPoint(activeQuest));
                        setGoMenuOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-medium text-cyan-200 transition-colors"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Active Quest</span>
                    </button>
                  )}
                  {worldEffects.pier9StingActive && !worldEffects.pier9Arrested && (
                    <button
                      type="button"
                      onClick={() => {
                        startWalkTo({
                          x: PIER9_INTERCEPT_POS.x,
                          y: PIER9_INTERCEPT_POS.y - 35,
                        });
                        setGoMenuOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs font-medium text-amber-200 transition-colors"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>Pier 9 Sting</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="h-px bg-white/10" />

              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  People
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {NPC_ORDER.map((id) => {
                    const prof = NPC_PROFILES[id];
                    const label =
                      prof.id === 'meera'
                        ? 'Dr. Meera'
                        : prof.id === 'tariq'
                          ? 'Tariq'
                          : prof.id === 'rohan'
                            ? 'Rohan'
                            : prof.id === 'sid'
                              ? 'Sid'
                              : prof.shortName.split(' ')[0];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          if (
                            startWalkTo({
                              x: npcAgentsRef.current[id].x,
                              y: npcAgentsRef.current[id].y + 42,
                            })
                          ) {
                            onFocusNpc(id);
                          }
                          setGoMenuOpen(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-left text-xs text-slate-200 hover:text-white hover:bg-white/10 transition-colors truncate"
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Camera Angle Toggle (Icon-only) */}
        <button
          type="button"
          onClick={toggleCameraMode}
          title={
            hud.cameraMode === 'chase'
              ? 'Switch to Aerial Camera (C)'
              : 'Switch to Close Third-Person (C)'
          }
          aria-label="Switch 3D camera angle"
          className="w-9 h-9 rounded-xl bg-[#1E1917]/84 border border-white/12 hover:border-white/30 text-slate-200 hover:text-white flex items-center justify-center transition-colors"
        >
          <Camera className="w-4 h-4 text-cyan-400" />
        </button>

        {/* Sound Effects Toggle (Icon-only) */}
        <button
          type="button"
          onClick={() => toggleSfxMuted()}
          title={sfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
          aria-label={sfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
          aria-pressed={sfxMuted}
          className={`w-9 h-9 rounded-xl bg-[#1E1917]/84 border flex items-center justify-center transition-colors ${
            sfxMuted
              ? 'border-rose-400/40 text-rose-300 hover:border-rose-300/60'
              : 'border-white/12 text-slate-200 hover:border-white/30'
          }`}
        >
          {sfxMuted ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-cyan-400" />
          )}
        </button>

        {/* Controls Keybind Popover Trigger (Desktop) */}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => {
              setControlsHelpOpen((prev) => !prev);
              setGoMenuOpen(false);
            }}
            title="Keyboard Controls"
            aria-label="Keyboard Controls"
            aria-expanded={controlsHelpOpen}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
              controlsHelpOpen
                ? 'bg-[#3C2D28] border-cyan-400/50 text-white'
                : 'bg-[#1E1917]/84 border-white/12 text-slate-300 hover:text-white hover:border-white/30'
            }`}
          >
            <Keyboard className="w-4 h-4" />
          </button>

          {controlsHelpOpen && (
            <div className="absolute right-0 top-11 w-[210px] rounded-xl bg-[#302420]/98 border border-white/15 shadow-2xl p-3 z-50 text-xs flex flex-col gap-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-0.5">
                Controls
              </div>
              {[
                ['W / S or ↑ / ↓', 'Forward / Back'],
                ['A / D or ← / →', 'Hold to Turn'],
                ['Click', 'Walk to Point'],
                ['Right-Drag', 'Orbit Camera'],
                ['E', 'Talk / Interact'],
                ['F', 'Enter / Exit Car'],
                ['H', 'Use Medkit'],
                ['C', 'Switch Camera'],
              ].map(([key, action]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-cyan-300">{key}</span>
                  <span className="text-slate-300">{action}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {/* GTA 5 Style 3-Segment Health / Armor / Special Bar */}
        <div className="grid grid-cols-3 gap-[2px] bg-[#090c10] p-[2px] h-[9px]">
          <div className="bg-[#5eb367] h-full" title="Health" />
          <div className="bg-[#4fa3d1] h-full" title="Armor" />
          <div className="bg-[#d6b349] h-full" title="Special" />
        </div>
      </div>

      {/* Top-Center 5-Star HCPD Wanted Heat Alert */}
      {player.wantedLevel > 0 && hud.lockupSecondsLeft === 0 && (() => {
        const isHighHeat = player.wantedLevel >= 4;
        const isMaxHeat = player.wantedLevel >= 5;
        return (
        <div
          className={`pointer-events-none absolute top-[140px] md:top-4 left-1/2 -translate-x-1/2 z-20 flex-col items-center gap-1.5 w-[calc(100%-20px)] max-w-[290px] sm:w-auto sm:max-w-none ${
            dockOpen ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <div
            className={`pointer-events-auto relative overflow-hidden w-full sm:w-auto bg-[#1E1917]/95 border rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 shadow-2xl flex flex-col items-center gap-1 sm:min-w-[260px] ${
              isMaxHeat
                ? 'border-rose-500 hc-wanted-siren-5'
                : isHighHeat
                  ? 'border-rose-500 hc-wanted-siren-4'
                  : 'border-rose-500/75'
            }`}
          >
            {isHighHeat && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] flex"
              >
                <span
                  className={`flex-1 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.95)] ${
                    isMaxHeat ? 'hc-siren-bar-red-5' : 'hc-siren-bar-red-4'
                  }`}
                />
                <span
                  className={`flex-1 bg-gradient-to-r from-sky-400 via-blue-500 to-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.95)] ${
                    isMaxHeat ? 'hc-siren-bar-blue-5' : 'hc-siren-bar-blue-4'
                  }`}
                />
              </div>
            )}
            <div className="flex items-center gap-2">
              <ShieldAlert
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                  isMaxHeat
                    ? 'hc-siren-icon-5'
                    : isHighHeat
                      ? 'hc-siren-icon-4'
                      : 'text-rose-400'
                }`}
              />
              <span
                className={`font-display text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                  isMaxHeat
                    ? 'text-white drop-shadow-[0_0_8px_rgba(244,63,94,0.9)]'
                    : isHighHeat
                      ? 'text-rose-100 drop-shadow-[0_0_6px_rgba(244,63,94,0.75)]'
                      : 'text-rose-200'
                }`}
              >
                {isMaxHeat ? 'Max Police Heat' : 'Police Heat'}
              </span>
              <div className="flex items-center gap-0.5 ml-0.5">
                {Array.from({ length: MAX_WANTED_STARS }, (_, i) => i + 1).map(
                  (starIdx) => {
                    const isLit = starIdx <= player.wantedLevel;
                    return (
                      <Star
                        key={starIdx}
                        style={
                          isLit && isHighHeat
                            ? { animationDelay: `${(starIdx - 1) * 70}ms` }
                            : undefined
                        }
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                          isLit
                            ? isMaxHeat
                              ? 'text-amber-300 fill-amber-300 hc-wanted-star-neon-5'
                              : isHighHeat
                                ? 'text-amber-300 fill-amber-300 hc-wanted-star-neon-4'
                                : 'text-amber-400 fill-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    );
                  }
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
                {player.wantedLevel >= 5 || (player.wantedLevel >= 3 && (!directorStrategy || directorStrategy==='air_support')) ? ' + Chopper' : ''} · Duck into Teal Alley or Respray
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
        );
      })()}

      {/* Bottom-Left Interactive GTA 5 Style Radar Minimap */}
      <div
        className={`pointer-events-auto absolute bottom-[134px] left-3 sm:bottom-4 sm:left-4 z-20 rounded-sm overflow-hidden border-[3px] border-[#090c10] bg-[#12161c]/95 shadow-[0_12px_32px_rgba(0,0,0,0.75)] transition-all duration-200 ${
          dockOpen ? 'hidden lg:block' : 'block'
        }`}
      >
        <div className="relative">
          <canvas
            ref={radarRef}
            width={760}
            height={512}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const wx = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
              const wy = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;

              // Check closest moving NPC marker
              let closestNpc: { id: NpcId; dist: number } | null = null;
              for (const id of NPC_ORDER) {
                const ag = npcAgentsRef.current[id];
                const d = Math.hypot(ag.x - wx, ag.y - wy);
                if (d < 155 && (!closestNpc || d < closestNpc.dist)) {
                  closestNpc = { id, dist: d };
                }
              }
              if (closestNpc) {
                const ag = npcAgentsRef.current[closestNpc.id];
                const prof = NPC_PROFILES[closestNpc.id];
                setRadarHoverLabel(
                  ag.mode === 'meeting'
                    ? `${prof.shortName} · In Meeting`
                    : `${prof.shortName} · ${ag.destinationLabel}`
                );
                return;
              }

              // Check active mission or side-quest waypoint
              const qTarget =
                directorTarget ??
                (activeQuest && activeQuest.status === 'active'
                  ? questPoint(activeQuest)
                  : null);
              if (qTarget && Math.hypot(qTarget.x - wx, qTarget.y - wy) < 170) {
                const distM = Math.max(
                  1,
                  Math.round(
                    Math.hypot(
                      qTarget.x - playerRef.current.x,
                      qTarget.y - playerRef.current.y
                    ) / 10
                  )
                );
                setRadarHoverLabel(
                  directorTarget
                    ? `Mission Target · ${distM}m`
                    : `Quest: ${activeQuest?.title ?? 'Waypoint'} · ${distM}m`
                );
                return;
              }

              // Check exact building footprint first for precise area name
              for (const b of BUILDINGS) {
                if (
                  b.label &&
                  wx >= b.x &&
                  wx <= b.x + b.w &&
                  wy >= b.y &&
                  wy <= b.y + b.h
                ) {
                  setRadarHoverLabel(formatRadarAreaTitle(b.label));
                  return;
                }
              }

              // Check Piers & Ocean
              if (
                wx >= PIER_RECT.x &&
                wx <= PIER_RECT.x + PIER_RECT.w &&
                wy >= PIER_RECT.y &&
                wy <= PIER_RECT.y + PIER_RECT.h
              ) {
                setRadarHoverLabel('Harbor Pier 9');
                return;
              }
              if (
                wx >= EAST_PIER_RECT.x &&
                wx <= EAST_PIER_RECT.x + EAST_PIER_RECT.w &&
                wy >= EAST_PIER_RECT.y &&
                wy <= EAST_PIER_RECT.y + EAST_PIER_RECT.h
              ) {
                setRadarHoverLabel('East Bay Boardwalk Pier');
                return;
              }
              if (wy >= WATER_RECT.y) {
                setRadarHoverLabel('Oceanfront Bay');
                return;
              }

              setRadarHoverLabel(getDistrictLabel(wx, wy));
            }}
            onMouseLeave={() => setRadarHoverLabel(null)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const wx = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
              const wy = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;

              let closestNpc: { id: NpcId; dist: number } | null = null;
              for (const id of NPC_ORDER) {
                const ag = npcAgentsRef.current[id];
                const d = Math.hypot(ag.x - wx, ag.y - wy);
                if (d < 140 && (!closestNpc || d < closestNpc.dist)) {
                  closestNpc = { id, dist: d };
                }
              }
              if (closestNpc) {
                const ag = npcAgentsRef.current[closestNpc.id];
                if (startWalkTo({ x: ag.x, y: ag.y + 42 })) {
                  onFocusNpc(closestNpc.id);
                }
                return;
              }

              const qTarget =
                directorTarget ??
                (activeQuest && activeQuest.status === 'active'
                  ? questPoint(activeQuest)
                  : null);
              if (qTarget && Math.hypot(qTarget.x - wx, qTarget.y - wy) < 165) {
                startWalkTo({ x: qTarget.x, y: qTarget.y });
                return;
              }

              startWalkTo({ x: wx, y: wy });
            }}
            title="Click anywhere on map to walk there, or hover to inspect area names"
            className={`block cursor-pointer transition-all duration-200 ${
              radarExpanded
                ? 'w-[288px] h-[194px] sm:w-[380px] sm:h-[256px]'
                : 'w-[152px] h-[102px] sm:w-[232px] sm:h-[156px]'
            }`}
          />

          {/* Compact Expand / Collapse Radar Toggle */}
          <button
            type="button"
            onClick={() => setRadarExpanded((prev) => !prev)}
            aria-label={radarExpanded ? 'Collapse radar minimap' : 'Expand radar minimap'}
            title={radarExpanded ? 'Compact map' : 'Expand map with all area & NPC names'}
            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-[#1A1614]/82 border border-white/15 hover:border-cyan-400/50 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            {radarExpanded ? (
              <Minimize2 className="w-3 h-3" />
            ) : (
              <Maximize2 className="w-3 h-3" />
            )}
          </button>
        </div>

        {/* Single-Line Area Name & Quest Readout */}
        <div className="px-2 py-1 border-t border-white/10 bg-[#1E1917]/95 flex items-center justify-between gap-2 text-[10px] font-mono">
          <span className={`truncate ${radarHoverLabel ? 'text-cyan-300' : 'text-slate-200'}`}>
            {radarHoverLabel ? radarHoverLabel : hud.districtName}
          </span>
          {!radarHoverLabel &&
            (directorTarget ? (
              <span className="text-[9px] text-violet-300 shrink-0">Mission</span>
            ) : activeQuest && activeQuest.status === 'active' ? (
              <span className="text-[9px] text-cyan-300 shrink-0 tabular-nums">
                {hud.activeQuestDistanceM > 0 ? `${hud.activeQuestDistanceM}m` : 'Quest'}
              </span>
            ) : radarExpanded ? (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[9px] text-slate-400 shrink-0">
                <span className="inline-flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white inline-block" />
                  You
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block" />
                  Quest
                </span>
              </span>
            ) : null)}
        </div>
        {/* GTA 5 Style 3-Segment Health / Armor / Special Bar */}
        <div className="grid grid-cols-3 gap-[2px] bg-[#090c10] p-[2px] h-[9px]">
          <div className="bg-[#5eb367] h-full" title="Health" />
          <div className="bg-[#4fa3d1] h-full" title="Armor" />
          <div className="bg-[#d6b349] h-full" title="Special" />
        </div>
      </div>

      {boardingHint&&<div role="status" className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[35%] z-30 rounded-lg bg-black/85 px-3 py-2 text-xs text-amber-200">{boardingHint}</div>}
      {/* Bottom-Center Interaction Prompts (lifted cleanly above mobile Radar & D-Pad on < sm) */}
      <div
        className={`absolute bottom-[134px] sm:bottom-5 left-[178px] right-2.5 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 flex-col items-center gap-1.5 sm:gap-2 z-20 sm:max-w-[90%] max-sm:[&>button]:max-w-full max-sm:[&>button]:overflow-hidden max-sm:[&>button]:whitespace-normal max-sm:[&>button]:text-[11px] ${
          dockOpen ? 'hidden lg:flex' : radarExpanded?'hidden sm:flex':'flex'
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
                  Locked in HCPD Lockup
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
            onClick={resolveQuest}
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
                  : activeQuest.job ? field.current?.action : `Complete: ${activeQuest.title}`}
                {!activeQuest.job && activeQuest.bonusCredits ? ` (+${activeQuest.bonusCredits}₡)` : ''}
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
              className={`flex items-center gap-2 sm:gap-3 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#2B221F]/95 hover:bg-[#42302B] border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 max-w-full ${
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

        {hud.nearOfficeChai &&
          !hud.nearPier9Sting &&
          !hud.nearActiveQuest &&
          hud.lockupSecondsLeft <= 0 && (
            <button
              type="button"
              onClick={() => onOfficeChaiBreakRef.current?.()}
              className="flex items-center gap-2 sm:gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#0D1A2B]/95 hover:bg-[#13263E] border border-sky-400/60 text-left transition-colors shadow-xl max-w-full"
            >
              <span className="hidden sm:inline font-mono text-xs font-semibold px-2 py-0.5 rounded bg-sky-400 text-slate-950 shrink-0">
                E
              </span>
              <Coffee className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-display font-semibold text-white truncate">
                  Grab Office Filter Chai
                </div>
                <div className="text-[11px] sm:text-xs text-sky-200/80 truncate">
                  Apex Corp Break Counter · Free +25 HP &amp; +40 Stamina
                </div>
              </div>
            </button>
          )}

        {hud.nearInternetHub &&
          !hud.nearPier9Sting &&
          !hud.nearActiveQuest &&
          hud.lockupSecondsLeft <= 0 && (
            <button
              type="button"
              onClick={() => onInternetTerminalUseRef.current?.()}
              className="flex items-center gap-2 sm:gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#071A2E]/95 hover:bg-[#0D2845] border border-cyan-400/70 text-left transition-colors shadow-xl max-w-full"
            >
              <span className="hidden sm:inline font-mono text-xs font-semibold px-2 py-0.5 rounded bg-cyan-400 text-slate-950 shrink-0">
                E
              </span>
              <Wifi className="w-4 h-4 text-cyan-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-display font-semibold text-white truncate">
                  Use 10G Fiber Internet Terminal
                </div>
                <div className="text-[11px] sm:text-xs text-cyan-200/85 truncate">
                  Apex Fiber-Net Hub · +15₡ Data Sync, +25 STA &amp; +2 Rep
                </div>
              </div>
            </button>
          )}

        {hud.nearHotelActivity &&
          !hud.nearPier9Sting &&
          !hud.nearActiveQuest &&
          hud.lockupSecondsLeft <= 0 && (
            <button
              type="button"
              onClick={() =>
                hud.nearHotelActivity &&
                onPalmHotelActivityRef.current?.(hud.nearHotelActivity)
              }
              className="flex items-center gap-2 sm:gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#1E0E24]/95 hover:bg-[#2C1435] border border-rose-400/75 text-left transition-colors shadow-xl max-w-full"
            >
              <span className="hidden sm:inline font-mono text-xs font-semibold px-2 py-0.5 rounded bg-rose-400 text-slate-950 shrink-0">
                E
              </span>
              {hud.nearHotelActivity === 'dinner' ? (
                <Heart className="w-4 h-4 text-rose-300 shrink-0" />
              ) : hud.nearHotelActivity === 'dance' ? (
                <Music className="w-4 h-4 text-fuchsia-300 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-display font-semibold text-white truncate">
                  {hud.nearHotelActivity === 'dinner'
                    ? 'Candlelit Dinner & Mocktails'
                    : hud.nearHotelActivity === 'dance'
                      ? 'Dance in Sunset Lounge'
                      : 'Rest & Recharge in Luxury Suite'}
                </div>
                <div className="text-[11px] sm:text-xs text-rose-200/85 truncate">
                  {hud.nearHotelActivity === 'dinner'
                    ? 'Palm Grand Dining · +30 HP, +40 STA, +4 Zoya Trust & +2 Rep'
                    : hud.nearHotelActivity === 'dance'
                      ? 'Palm Grand Lounge · Dance with Zoya (+50 STA, +3 Trust, +2 Rep)'
                      : 'Palm Grand Suite · Full 100% HP & Stamina Recovery'}
                </div>
              </div>
            </button>
          )}

        {hud.nearbyCitizen &&
          !nearbyNpc &&
          !hud.nearOfficeChai &&
          !hud.nearInternetHub &&
          !hud.nearHotelActivity &&
          !hud.nearPier9Sting &&
          !hud.nearActiveQuest &&
          hud.lockupSecondsLeft <= 0 && (
            <button
              type="button"
              onClick={triggerTalkAction}
              className="flex items-center gap-2 sm:gap-3 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#0B1928]/95 hover:bg-[#12263C] border border-sky-400/60 text-left transition-colors shadow-xl max-w-full"
            >
              <span className="hidden sm:inline font-mono text-xs font-semibold px-2 py-0.5 rounded bg-sky-400 text-slate-950 shrink-0">
                E
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-display font-semibold text-white truncate">
                  Chat with {hud.nearbyCitizen.name}
                </div>
                <div className="text-[11px] sm:text-xs text-sky-200/80 truncate">
                  {hud.nearbyCitizen.role} · Interactive Local (+Stamina)
                </div>
              </div>
              <MessageSquare className="w-4 h-4 text-sky-300 shrink-0 ml-0.5" />
            </button>
          )}

        {(nearbyNpc?.id === 'zoya' || zoyaFollowing) &&
          onZoyaCommand &&
          hud.lockupSecondsLeft <= 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 bg-[#2B221F]/95 border border-rose-400/45 rounded-xl px-2 py-1.5 sm:px-2.5 shadow-xl max-w-full">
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
                    : 'bg-[#40302B] text-rose-200 border border-rose-400/35 hover:bg-rose-500/20'
                }`}
              >
                <Navigation className="w-3 h-3" />
                <span>{zoyaFollowing ? 'Stay' : 'Follow'}</span>
              </button>
              <button
                type="button"
                onClick={() => onZoyaCommand('zoya_dance')}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#40302B] hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-[10px] sm:text-[11px] font-medium text-fuchsia-200 transition-colors whitespace-nowrap"
              >
                <Music className="w-3 h-3" />
                <span>Dance</span>
              </button>
              <button
                type="button"
                onClick={() => onZoyaCommand('zoya_chai_heal')}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#40302B] hover:bg-emerald-500/25 border border-emerald-400/35 text-[10px] sm:text-[11px] font-medium text-emerald-200 transition-colors whitespace-nowrap"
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
                    : 'bg-[#40302B] text-amber-200 border border-amber-400/35 hover:bg-amber-500/20'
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
            <div className="flex flex-wrap items-center justify-center gap-1.5 bg-[#2B221F]/95 border border-emerald-400/45 rounded-xl px-2.5 py-1.5 shadow-xl max-w-full">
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

        {!transfer.current&&!parking.current&&(hud.nearbyVehicleName || hud.inVehicleName) && (
          <button
            type="button"
            onClick={toggleVehicleAction}
            className="flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#2B221F]/95 hover:bg-[#42302B] border border-fuchsia-400/50 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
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


      {/* Mobile Left Touch D-Pad (Up / Down / Left / Right buttons) */}
      <div
        className={`absolute bottom-5 left-4 z-20 sm:hidden touch-none select-none ${
          dockOpen ? 'hidden' : 'flex'
        }`}
      >
        <div className="grid grid-cols-3 gap-1 bg-[#1E1917]/92 p-1.5 rounded-xl border border-slate-400/25 touch-none select-none shadow-lg">
          <div />
          <button
            type="button"
            onPointerDown={() => (dpadRef.current.up = true)}
            onPointerUp={() => (dpadRef.current.up = false)}
            onPointerLeave={() => (dpadRef.current.up = false)}
            onPointerCancel={() => (dpadRef.current.up = false)}
            aria-label="Move Forward"
            className="touch-none w-11 h-11 rounded-lg bg-[#392B26] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950"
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
            className="touch-none w-11 h-11 rounded-lg bg-[#392B26] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950"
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
            className="touch-none w-11 h-11 rounded-lg bg-[#392B26] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950"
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
            className="touch-none w-11 h-11 rounded-lg bg-[#392B26] text-slate-200 flex items-center justify-center active:bg-cyan-500 active:text-slate-950"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Right Action Buttons: Sprint/Boost + Car/Bike Entry/Exit */}
      <div
        className={`absolute bottom-5 right-4 z-20 flex-col items-end gap-2.5 sm:hidden touch-none select-none ${
          dockOpen ? 'hidden' : 'flex'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={() => (boostRef.current = true)}
            onPointerUp={() => (boostRef.current = false)}
            onPointerLeave={() => (boostRef.current = false)}
            onPointerCancel={() => (boostRef.current = false)}
            aria-label="Sprint or Boost"
            className="w-14 h-14 rounded-full bg-amber-500/85 border-2 border-amber-200/80 text-slate-950 font-bold text-[11px] tracking-wide flex flex-col items-center justify-center shadow-lg active:scale-95"
          >
            <span>{hud.inVehicleName ? 'BOOST' : 'RUN'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))}
            aria-label="Enter or Exit Vehicle"
            className="w-14 h-14 rounded-full bg-fuchsia-600/90 border-2 border-fuchsia-200/80 text-white font-bold text-[11px] tracking-wide flex flex-col items-center justify-center shadow-lg active:scale-95"
          >
            <Car className="w-4 h-4 mb-0.5" />
            <span>{hud.inVehicleName ? 'EXIT' : 'RIDE'}</span>
          </button>
        </div>
        {/* GTA 5 Style 3-Segment Health / Armor / Special Bar */}
        <div className="grid grid-cols-3 gap-[2px] bg-[#090c10] p-[2px] h-[9px]">
          <div className="bg-[#5eb367] h-full" title="Health" />
          <div className="bg-[#4fa3d1] h-full" title="Armor" />
          <div className="bg-[#d6b349] h-full" title="Special" />
        </div>
      </div>
    </main>
  );
}

function formatRadarAreaTitle(rawLabel: string): string {
  const keepUpper = new Set(['HQ', 'HCPD']);
  return rawLabel
    .split(' ')
    .map((word) =>
      keepUpper.has(word.toUpperCase())
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    )
    .join(' ');
}

interface RadarAreaLabel {
  text: string;
  x: number;
  y: number;
  compact: boolean;
  color?: string;
}

const RADAR_AREA_LABELS: readonly RadarAreaLabel[] = [
  // Row 0: North Skyline & Downtown
  { text: 'BANK', x: 260, y: 122, compact: true },
  { text: 'OVERLOOK', x: 895, y: 122, compact: false },
  { text: 'ARCADE', x: 1525, y: 125, compact: true },
  { text: 'MIRAGE', x: 2162, y: 125, compact: false },
  { text: 'CYBERTECH', x: 2812, y: 122, compact: true },
  { text: 'APEX HQ', x: 3425, y: 122, compact: true, color: '#7DD3FC' },
  // Row 1: Midtown Strip & Casino Row
  { text: 'DOCKS', x: 255, y: 587, compact: false },
  { text: 'CLINIC', x: 892, y: 587, compact: true, color: '#6EE7B7' },
  { text: 'CAFÉ', x: 1527, y: 585, compact: true, color: '#FCD34D' },
  { text: 'HOTEL', x: 2162, y: 592, compact: true, color: '#FDA4AF' },
  { text: 'CASINO', x: 2812, y: 590, compact: true, color: '#F9A8D4' },
  { text: 'OBSIDIAN', x: 3395, y: 587, compact: false },
  // Row 2: Docks, Precinct & Night Market
  { text: 'GARAGE', x: 257, y: 1092, compact: true, color: '#67E8F9' },
  { text: 'MARINA', x: 895, y: 1095, compact: false },
  { text: 'VINYL', x: 1532, y: 1095, compact: false },
  { text: 'HCPD HQ', x: 2210, y: 1117, compact: true, color: '#93C5FD' },
  { text: 'MARKET', x: 2812, y: 1115, compact: true, color: '#FCD34D' },
  { text: 'SKYLINE', x: 3395, y: 1115, compact: true },
  // Row 3: Sunset Strip & Oceanfront Resort
  { text: 'CUSTOMS', x: 257, y: 1645, compact: false },
  { text: 'CINEMA', x: 897, y: 1645, compact: true },
  { text: 'MALL', x: 1530, y: 1645, compact: true },
  { text: 'BAYVIEW', x: 2162, y: 1645, compact: false },
  { text: 'RESORT', x: 2812, y: 1645, compact: true, color: '#FCD34D' },
  { text: 'CLUB', x: 3395, y: 1645, compact: false },
  // Waterfront & Piers
  { text: 'PIER 9', x: 275, y: 2195, compact: true, color: '#67E8F9' },
  { text: 'OCEANFRONT BAY', x: 1540, y: 2235, compact: false, color: 'rgba(125, 211, 252, 0.72)' },
  { text: 'EAST PIER', x: 2805, y: 2195, compact: true, color: '#67E8F9' },
];

let cachedRadarBackdrop: HTMLCanvasElement | null = null;
let cachedRadarW = 0;
let cachedRadarH = 0;
let cachedRadarExpanded = false;

function getRadarBackdrop(w: number, h: number, expanded: boolean): HTMLCanvasElement {
  if (
    cachedRadarBackdrop &&
    cachedRadarW === w &&
    cachedRadarH === h &&
    cachedRadarExpanded === expanded
  ) {
    return cachedRadarBackdrop;
  }
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (octx) {
    const sx = w / WORLD_WIDTH;
    const sy = h / WORLD_HEIGHT;
    octx.fillStyle = '#1a1f26';
    octx.fillRect(0, 0, w, h);

    // Subtle tactical radar coordinate grid
    octx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    octx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const gx = (w / 6) * i;
      octx.beginPath();
      octx.moveTo(gx, 0);
      octx.lineTo(gx, h);
      octx.stroke();
    }
    for (let j = 1; j < 4; j++) {
      const gy = (h / 4) * j;
      octx.beginPath();
      octx.moveTo(0, gy);
      octx.lineTo(w, gy);
      octx.stroke();
    }

    // Water & Piers
    octx.fillStyle = 'rgba(33, 143, 128, 0.42)';
    octx.fillRect(0, WATER_RECT.y * sy, w, WATER_RECT.h * sy);
    octx.strokeStyle = 'rgba(82, 217, 191, 0.30)';
    octx.lineWidth = 1.6;
    octx.beginPath();
    octx.moveTo(0, WATER_RECT.y * sy);
    octx.lineTo(w, WATER_RECT.y * sy);
    octx.stroke();

    octx.fillStyle = 'rgba(169, 143, 118, 0.58)';
    octx.fillRect(PIER_RECT.x * sx, PIER_RECT.y * sy, PIER_RECT.w * sx, PIER_RECT.h * sy);
    octx.fillRect(
      EAST_PIER_RECT.x * sx,
      EAST_PIER_RECT.y * sy,
      EAST_PIER_RECT.w * sx,
      EAST_PIER_RECT.h * sy
    );

    // Roads (drawn beneath blocks for clean intersections)
    octx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    for (const r of ROAD_RECTS) {
      octx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    }

    // City Block Building Footprints
    octx.fillStyle = 'rgba(64, 46, 39, 0.76)';
    octx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
    octx.lineWidth = 1.2;
    for (const b of BUILDINGS) {
      octx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
      octx.strokeRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
    }

    // Highlight Walk-In Palm Grand Hotel & Apex Corp HQ subtly on Radar
    octx.fillStyle = 'rgba(244, 114, 182, 0.34)';
    octx.fillRect(
      PALM_GRAND_INTERIOR.x * sx,
      PALM_GRAND_INTERIOR.y * sy,
      PALM_GRAND_INTERIOR.w * sx,
      PALM_GRAND_INTERIOR.h * sy
    );
    octx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    octx.fillRect(
      APEX_OFFICE_INTERIOR.x * sx,
      APEX_OFFICE_INTERIOR.y * sy,
      APEX_OFFICE_INTERIOR.w * sx,
      APEX_OFFICE_INTERIOR.h * sy
    );

    // Crisp Area & District Names directly over city blocks & piers
    const labelFontSize = Math.round(w * (expanded ? 0.0175 : 0.022));
    octx.font = `700 ${labelFontSize}px system-ui, -apple-system, sans-serif`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.lineJoin = 'round';
    octx.lineWidth = Math.max(2.5, w * 0.0048);
    octx.strokeStyle = 'rgba(32, 24, 21, 0.92)';

    for (const area of RADAR_AREA_LABELS) {
      if (!expanded && !area.compact) continue;
      const ax = area.x * sx;
      const ay = area.y * sy;
      octx.strokeText(area.text, ax, ay);
      octx.fillStyle =
        area.color ?? (area.compact ? 'rgba(226, 232, 240, 0.88)' : 'rgba(148, 163, 184, 0.82)');
      octx.fillText(area.text, ax, ay);
    }

    // Subtle North compass badge at top-center
    octx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    octx.font = `700 ${Math.round(w * 0.026)}px ui-monospace, SFMono-Regular, monospace`;
    octx.textAlign = 'center';
    octx.textBaseline = 'top';
    octx.fillText('N', w * 0.5, 6);
  }
  cachedRadarBackdrop = off;
  cachedRadarW = w;
  cachedRadarH = h;
  cachedRadarExpanded = expanded;
  return off;
}

function drawRadarOverlay(
  canvas: HTMLCanvasElement,
  px: number,
  py: number,
  pAngle: number,
  isHeist: boolean,
  pier9StingActive: boolean,
  activeQuestWaypoint: { x: number; y: number; color: string; label: string } | null,
  walkTarget: { x: number; y: number } | null,
  vehicles: ParkedVehicle[],
  npcAgents: Record<
    NpcId,
    { x: number; y: number; meetingPartnerId?: NpcId | null; mode?: string }
  >,
  focusedNpcId: NpcId,
  pursuitUnits: PolicePursuitUnit[],
  showAlleyHideouts: boolean,
  sirenFlashRed: boolean,
  elapsed: number,
  showLabels: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;
  const uiScale = w / 230;

  // Blit cached static city map + area names in 1 drawImage call
  ctx.drawImage(getRadarBackdrop(w, h, showLabels), 0, 0);

  // Shadow Alley Hideouts (glowing teal rings when player has Police Heat)
  if (showAlleyHideouts) {
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 1.4 * uiScale;
    for (const alley of ALLEY_HIDEOUTS) {
      ctx.beginPath();
      ctx.arc(alley.x * sx, alley.y * sy, 3.8 * uiScale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // HCPD Lockup Cell Marker
  ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
  ctx.fillRect(
    LOCKUP_POS.x * sx - 2.5 * uiScale,
    LOCKUP_POS.y * sy - 2.5 * uiScale,
    5 * uiScale,
    5 * uiScale
  );

  // Apex Corp Office Plaza Marker
  ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.fillRect(
    SID_OFFICE_PLAZA.x * sx,
    SID_OFFICE_PLAZA.y * sy,
    SID_OFFICE_PLAZA.w * sx,
    SID_OFFICE_PLAZA.h * sy
  );

  // Bank heist alert pulse
  if (isHeist) {
    const pulse = (elapsed * 0.9) % 1;
    ctx.strokeStyle = `rgba(255, 130, 109, ${(1 - pulse) * 0.75})`;
    ctx.lineWidth = 1.4 * uiScale;
    ctx.beginPath();
    ctx.arc(260 * sx, 125 * sy, (4 + pulse * 8) * uiScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 130, 109, 0.85)';
    ctx.beginPath();
    ctx.arc(260 * sx, 125 * sy, 3.6 * uiScale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pier 9 Sting Objective Target Blip
  if (pier9StingActive) {
    const pulse = (elapsed * 1.1) % 1;
    ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pulse) * 0.85})`;
    ctx.lineWidth = 1.4 * uiScale;
    ctx.beginPath();
    ctx.arc(
      PIER9_INTERCEPT_POS.x * sx,
      PIER9_INTERCEPT_POS.y * sy,
      (4.5 + pulse * 8.5) * uiScale,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(
      PIER9_INTERCEPT_POS.x * sx,
      PIER9_INTERCEPT_POS.y * sy,
      4.2 * uiScale,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Drivable cars (subtle muted markers)
  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
  for (const v of vehicles) {
    ctx.fillRect(
      v.x * sx - 1.6 * uiScale,
      v.y * sy - 1.6 * uiScale,
      3.2 * uiScale,
      3.2 * uiScale
    );
  }

  // GTA 5 Style Road-Following GPS Route Line to Active Quest Waypoint
  if (activeQuestWaypoint) {
    const qx = activeQuestWaypoint.x * sx;
    const qy = activeQuestWaypoint.y * sy;
    const ppx = px * sx;
    const ppy = py * sy;

    // Snap route along city road grid (Manhattan road-following path)
    const midX = Math.abs(qx - ppx) > Math.abs(qy - ppy) ? qx : ppx;
    const midY = Math.abs(qx - ppx) > Math.abs(qy - ppy) ? ppy : qy;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.lineWidth = 4.5 * uiScale;
    ctx.beginPath();
    ctx.moveTo(ppx, ppy);
    ctx.lineTo(midX, midY);
    ctx.lineTo(qx, qy);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6 * uiScale;
    ctx.beginPath();
    ctx.moveTo(ppx, ppy);
    ctx.lineTo(midX, midY);
    ctx.lineTo(qx, qy);
    ctx.stroke();

    // GTA 5 Distance Readout (bottom-left)
    const meters = Math.round(Math.hypot(activeQuestWaypoint.x - px, activeQuestWaypoint.y - py) / SCALE);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(6 * uiScale, h - 22 * uiScale, 58 * uiScale, 16 * uiScale);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold ${Math.round(9.5 * uiScale)}px sans-serif`;
    ctx.fillText(`↑ ${meters}m`, 10 * uiScale, h - 10 * uiScale);
    ctx.restore();
  }

  // GTA 5 North (N) Badge
  ctx.save();
  ctx.fillStyle = '#090c10';
  ctx.beginPath();
  ctx.arc(w - 14 * uiScale, 14 * uiScale, 8 * uiScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold ${Math.round(8.5 * uiScale)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', w - 14 * uiScale, 14.5 * uiScale);
  ctx.restore();

  // Active Player Walk Destination Marker
  if (walkTarget) {
    const wx = walkTarget.x * sx;
    const wy = walkTarget.y * sy;
    ctx.save();
    ctx.strokeStyle = 'rgba(82, 217, 191, 0.45)';
    ctx.lineWidth = 1 * uiScale;
    ctx.setLineDash([3 * uiScale, 3 * uiScale]);
    ctx.beginPath();
    ctx.moveTo(px * sx, py * sy);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 1.4 * uiScale;
    ctx.beginPath();
    ctx.arc(wx, wy, 4.2 * uiScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Active Quest / Mission Waypoint (Dashed vector line + animated sonar ring + diamond marker)
  if (activeQuestWaypoint) {
    const qx = activeQuestWaypoint.x * sx;
    const qy = activeQuestWaypoint.y * sy;
    const qPulse = (elapsed * 0.85) % 1;

    ctx.save();
    ctx.strokeStyle = activeQuestWaypoint.color;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 1.3 * uiScale;
    ctx.setLineDash([4 * uiScale, 3 * uiScale]);
    ctx.beginPath();
    ctx.moveTo(px * sx, py * sy);
    ctx.lineTo(qx, qy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Expanding sonar ring
    ctx.globalAlpha = (1 - qPulse) * 0.82;
    ctx.lineWidth = 1.6 * uiScale;
    ctx.beginPath();
    ctx.arc(qx, qy, (4.5 + qPulse * 11) * uiScale, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp diamond waypoint
    ctx.globalAlpha = 1;
    const r = 5.4 * uiScale;
    ctx.fillStyle = activeQuestWaypoint.color;
    ctx.strokeStyle = '#201815';
    ctx.lineWidth = 1.6 * uiScale;
    ctx.beginPath();
    ctx.moveTo(qx, qy - r);
    ctx.lineTo(qx + r, qy);
    ctx.lineTo(qx, qy + r);
    ctx.lineTo(qx - r, qy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (showLabels) {
      ctx.font = `700 ${Math.round(8.5 * uiScale)}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#201815';
      ctx.fillText(activeQuestWaypoint.label, qx + 7.5 * uiScale + 1, qy + 1);
      ctx.fillStyle = activeQuestWaypoint.color;
      ctx.fillText(activeQuestWaypoint.label, qx + 7.5 * uiScale, qy);
    }
    ctx.restore();
  }

  // Live Face-to-Face Meeting Links between conversing NPCs
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 1.6 * uiScale;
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

  // Live Moving Named NPC Markers (with dark contrast halo + active focus ring + optional names)
  for (const id of NPC_ORDER) {
    const spot = NPC_PLACEMENTS[id];
    const agent = npcAgents[id];
    const nx = agent.x * sx;
    const ny = agent.y * sy;
    const isFocused = id === focusedNpcId;
    const isMeeting = agent.mode === 'meeting';
    const dotColor = isMeeting ? '#E879F9' : spot.accentHex;
    const radius = (isFocused ? 4.3 : isMeeting ? 4.1 : 3.5) * uiScale;

    if (isFocused) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.3 * uiScale;
      ctx.beginPath();
      ctx.arc(nx, ny, radius + 2.4 * uiScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = dotColor;
    ctx.strokeStyle = '#201815';
    ctx.lineWidth = 1.5 * uiScale;
    ctx.beginPath();
    ctx.arc(nx, ny, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (showLabels) {
      const shortName =
        id === 'meera'
          ? 'Meera'
          : id === 'tariq'
            ? 'Tariq'
            : id === 'rohan'
              ? 'Rohan'
              : id === 'sid'
                ? 'Sid'
                : NPC_PROFILES[id].shortName.split(' ')[0];
      ctx.font = `600 ${Math.round(8 * uiScale)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#201815';
      ctx.fillText(shortName, nx + radius + 3.2 * uiScale, ny + 1);
      ctx.fillStyle = isFocused ? '#FFFFFF' : 'rgba(241, 245, 249, 0.92)';
      ctx.fillText(shortName, nx + radius + 2.4 * uiScale, ny);
    }
  }

  // Active HCPD Pursuit Cruiser blips (flashing Red / Blue with dark outline)
  for (const cop of pursuitUnits) {
    if (!cop.active) continue;
    ctx.fillStyle = sirenFlashRed ? '#EF4444' : '#3B82F6';
    ctx.strokeStyle = '#201815';
    ctx.lineWidth = 1.4 * uiScale;
    ctx.beginPath();
    ctx.arc(cop.x * sx, cop.y * sy, 4.1 * uiScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Player sight cone + crisp directional arrow
  ctx.save();
  ctx.translate(px * sx, py * sy);
  ctx.rotate(pAngle);

  // Translucent heading vision cone
  const coneGrad = ctx.createRadialGradient(0, 0, 1 * uiScale, 0, 0, 16 * uiScale);
  coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  coneGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 16 * uiScale, -0.52, 0.52);
  ctx.closePath();
  ctx.fill();

  // Crisp player directional chevron
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#201815';
  ctx.lineWidth = 1.5 * uiScale;
  ctx.beginPath();
  ctx.moveTo(6.2 * uiScale, 0);
  ctx.lineTo(-4.4 * uiScale, -3.8 * uiScale);
  ctx.lineTo(-2.1 * uiScale, 0);
  ctx.lineTo(-4.4 * uiScale, 3.8 * uiScale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
