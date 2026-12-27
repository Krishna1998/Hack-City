import type { NpcId } from '../types/simulation';

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CityBuilding extends Rect {
  id: string;
  label?: string;
  neonColor: string;
  roofColor: string;
  wallColor: string;
  heightOffset: number;
  isLandmark?: boolean;
  landmarkType?: 'garage' | 'cafe' | 'rooftop' | 'bank' | 'clinic' | 'arcade' | 'office';
}

/** Dedicated walk-in outdoor Office Plaza & Workspace carved beside Apex Corp Office for Sid Sharma */
export const SID_OFFICE_PLAZA = {
  x: 3238,
  y: 40,
  w: 122,
  h: 170,
  pavilionX: 3300,
  pavilionY: 72,
  pavilionHalfW: 40,
  pavilionHalfD: 22,
  chaiStationX: 3336,
  chaiStationY: 112,
} as const;

/** Walk-in Apex Corp Office Building interior (replaces solid box for apex-tower) */
export const APEX_OFFICE_INTERIOR = {
  x: 3365,
  y: 40,
  w: 185,
  h: 165,
  centerX: 3457.5,
  centerY: 122.5,
  /** South grand sliding glass entrance (x: 3434..3482) */
  southDoorX: 3458,
  southDoorY: 201,
  /** West sliding glass patio entrance connecting to Sid's Plaza (y: 124..166) */
  westDoorX: 3369,
  westDoorY: 145,
  /** Interactive 10 Gbps Fiber Internet Terminal station inside the East Wing */
  internetHubX: 3480,
  internetHubY: 131,
  /** Perimeter walls (with open doorways) + interior furniture colliders */
  colliders: [
    // Perimeter walls
    { id: 'apex-wall-n', x: 3365, y: 40, w: 185, h: 7 },
    { id: 'apex-wall-e', x: 3543, y: 40, w: 7, h: 165 },
    { id: 'apex-wall-s-left', x: 3365, y: 198, w: 69, h: 7 },
    { id: 'apex-wall-s-right', x: 3482, y: 198, w: 68, h: 7 },
    { id: 'apex-wall-w-north', x: 3365, y: 40, w: 7, h: 84 },
    { id: 'apex-wall-w-south', x: 3365, y: 166, w: 7, h: 39 },
    // Interior furniture & redesigned 10G Fiber Internet Zone
    { id: 'apex-reception-desk', x: 3386, y: 169, w: 36, h: 15 },
    { id: 'apex-workstation-pod', x: 3392, y: 109, w: 42, h: 22 },
    { id: 'apex-exec-desk', x: 3390, y: 58, w: 42, h: 18 },
    { id: 'apex-fiber-racks', x: 3490, y: 49, w: 46, h: 15 },
    { id: 'apex-internet-bar', x: 3496, y: 108, w: 32, h: 46 },
    { id: 'apex-lounge-table', x: 3504, y: 176, w: 26, h: 14 },
  ] as ReadonlyArray<{ id: string; x: number; y: number; w: number; h: number }>,
} as const;

/** Walk-in Palm Grand Hotel interior (replaces solid box for ocean-motel) */
export const PALM_GRAND_INTERIOR = {
  x: 1975,
  y: 460,
  w: 375,
  h: 265,
  centerX: 2162.5,
  centerY: 592.5,
  /** South grand red-carpet brass-glass entrance (x: 2062..2118) — clear of sidewalk flowerbeds */
  southDoorX: 2090,
  southDoorY: 721,
  /** North garden patio sliding doors (x: 2186..2234) */
  northDoorX: 2210,
  northDoorY: 464,
  /** Interactive Candlelit Dinner & Mocktails spot */
  dinnerX: 2088,
  dinnerY: 522,
  /** Interactive Neon Lounge Dance Floor center */
  danceX: 2202,
  danceY: 536,
  /** Interactive Luxury Rest & Recovery Suite spot */
  restX: 2266,
  restY: 662,
  colliders: [
    // Perimeter walls (leaving South Main Entrance x: 2062..2118 & North Patio Door x: 2186..2234 open)
    { id: 'palm-wall-w', x: 1975, y: 460, w: 8, h: 265 },
    { id: 'palm-wall-e', x: 2342, y: 460, w: 8, h: 265 },
    { id: 'palm-wall-s-left', x: 1975, y: 717, w: 87, h: 8 },
    { id: 'palm-wall-s-right', x: 2118, y: 717, w: 232, h: 8 },
    { id: 'palm-wall-n-left', x: 1975, y: 460, w: 211, h: 8 },
    { id: 'palm-wall-n-right', x: 2234, y: 460, w: 116, h: 8 },
    // Interior luxury furniture & lounge zones
    { id: 'palm-concierge-desk', x: 2000, y: 642, w: 46, h: 18 },
    { id: 'palm-atrium-fountain', x: 2118, y: 584, w: 32, h: 32 },
    { id: 'palm-mocktail-bar', x: 1998, y: 476, w: 54, h: 16 },
    { id: 'palm-dining-tables', x: 2004, y: 514, w: 62, h: 34 },
    { id: 'palm-dj-booth', x: 2268, y: 486, w: 28, h: 48 },
    { id: 'palm-suite-divider-s', x: 2246, y: 676, w: 8, h: 41 },
    { id: 'palm-suite-bed', x: 2292, y: 636, w: 42, h: 52 },
  ] as ReadonlyArray<{ id: string; x: number; y: number; w: number; h: number }>,
} as const;

export interface NpcWorldPlacement {
  id: NpcId;
  x: number;
  y: number;
  facing: number;
  spawnPlayerX: number;
  spawnPlayerY: number;
  zoneLabel: string;
  accentHex: string;
}

export interface ParkedVehicle {
  id: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  bodyColor: string;
  stripeColor: string;
  glowColor: string;
  speed: number;
  maxSpeed: number;
  kind?: 'car' | 'bike';
  bikeStyle?: 'sportbike' | 'cruiser' | 'dirtbike' | 'scooter' | 'caferacer';
}

export interface PalmTree {
  x: number;
  y: number;
  radius: number;
  phase: number;
}

export interface StreetLight {
  x: number;
  y: number;
  color: string;
}

/** Expansive coastal ocean along the entire southern waterfront */
export const WATER_RECT: Rect = {
  x: 0,
  y: 2060,
  w: 3600,
  h: 340,
};

/** Harbor Pier 9 extending over the water at the southwest docks */
export const PIER_RECT: Rect = {
  x: 190,
  y: 2030,
  w: 170,
  h: 250,
};

/** East Bay Boardwalk Pier extending over the ocean near East Bay Resort */
export const EAST_PIER_RECT: Rect = {
  x: 2720,
  y: 2030,
  w: 170,
  h: 240,
};

/** Main drivable multi-lane asphalt boulevards & avenues */
export const ROAD_RECTS: Rect[] = [
  // 4 East-West Boulevards
  { x: 0, y: 240, w: 3600, h: 170 }, // Neon Boulevard (North)
  { x: 0, y: 780, w: 3600, h: 180 }, // Vice Strip (Mid-North)
  { x: 0, y: 1300, w: 3600, h: 170 }, // Sunset Expressway (Mid-South)
  { x: 0, y: 1830, w: 3600, h: 160 }, // Oceanfront Promenade Drive (South Coast)
  // 5 North-South Avenues
  { x: 500, y: 0, w: 170, h: 2060 }, // Harbor Avenue (West)
  { x: 1120, y: 0, w: 180, h: 2060 }, // Palm Avenue (Central)
  { x: 1760, y: 0, w: 160, h: 2060 }, // Ocean Drive (Mid-East)
  { x: 2420, y: 0, w: 170, h: 2060 }, // Cybertech Parkway (East)
  { x: 3040, y: 0, w: 160, h: 2060 }, // Skyline Boulevard (Far East)
];

/** 24 Metropolis City Blocks across 6 columns x 4 rows */
export const BUILDINGS: CityBuilding[] = [
  // ==================== ROW 0: NORTH SKYLINE & DOWNTOWN ====================
  {
    id: 'downtown-bank',
    label: 'VICE CITY BANK',
    x: 90,
    y: 40,
    w: 340,
    h: 165,
    neonColor: '#F28470',
    roofColor: '#1E1A36',
    wallColor: '#120F24',
    heightOffset: 24,
    isLandmark: true,
    landmarkType: 'bank',
  },
  {
    id: 'rooftop-tower',
    label: 'ROOFTOP OVERLOOK',
    x: 730,
    y: 45,
    w: 330,
    h: 155,
    neonColor: '#DD9A86',
    roofColor: '#231B3F',
    wallColor: '#141029',
    heightOffset: 28,
    isLandmark: true,
    landmarkType: 'rooftop',
  },
  {
    id: 'neon-arcade',
    label: 'PALM ARCADE CORNER',
    x: 1360,
    y: 45,
    w: 330,
    h: 160,
    neonColor: '#6DBDB0',
    roofColor: '#1B1833',
    wallColor: '#100E22',
    heightOffset: 20,
    isLandmark: true,
    landmarkType: 'arcade',
  },
  {
    id: 'club-mirage',
    label: 'CLUB MIRAGE',
    x: 1975,
    y: 45,
    w: 375,
    h: 160,
    neonColor: '#F28470',
    roofColor: '#201634',
    wallColor: '#120D22',
    heightOffset: 26,
  },
  {
    id: 'cybertech-spire',
    label: 'CYBERTECH HQ',
    x: 2650,
    y: 40,
    w: 325,
    h: 165,
    neonColor: '#56B9A6',
    roofColor: '#132238',
    wallColor: '#0B1424',
    heightOffset: 48,
  },
  // Leaves x: 3218..3360 clear for Sid Sharma's dedicated Apex Corp Office Courtyard & Walk-In Workspace!
  {
    id: 'apex-tower',
    label: 'APEX CORP OFFICE',
    x: 3365,
    y: 40,
    w: 185,
    h: 165,
    neonColor: '#6DBDB0',
    roofColor: '#192638',
    wallColor: '#0E1726',
    heightOffset: 48,
    isLandmark: true,
    landmarkType: 'office',
  },

  // ==================== ROW 1: MIDTOWN STRIP & CASINO ROW ====================
  {
    id: 'dock-warehouse',
    label: 'HARBOR STORAGE',
    x: 80,
    y: 460,
    w: 350,
    h: 255,
    neonColor: '#6DBDB0',
    roofColor: '#181A2E',
    wallColor: '#0E101E',
    heightOffset: 18,
  },
  {
    id: 'cyber-hotel',
    label: 'NEON MERCY CLINIC',
    x: 730,
    y: 455,
    w: 325,
    h: 265,
    neonColor: '#60A77C',
    roofColor: '#16282B',
    wallColor: '#0E1A1E',
    heightOffset: 22,
    isLandmark: true,
    landmarkType: 'clinic',
  },
  {
    id: 'midnight-cafe',
    label: 'MIDNIGHT SYNTH CAFÉ',
    x: 1365,
    y: 460,
    w: 325,
    h: 250,
    neonColor: '#F6BB74',
    roofColor: '#241B30',
    wallColor: '#151021',
    heightOffset: 16,
    isLandmark: true,
    landmarkType: 'cafe',
  },
  {
    id: 'ocean-motel',
    label: 'PALM GRAND HOTEL',
    x: 1975,
    y: 460,
    w: 375,
    h: 265,
    neonColor: '#56B9A6',
    roofColor: '#1A1733',
    wallColor: '#100E22',
    heightOffset: 30,
  },
  {
    id: 'starlight-casino',
    label: 'STARLIGHT CASINO',
    x: 2650,
    y: 460,
    w: 325,
    h: 260,
    neonColor: '#F28470',
    roofColor: '#2B1536',
    wallColor: '#170C24',
    heightOffset: 38,
  },
  {
    id: 'obsidian-spire',
    label: 'OBSIDIAN TOWER',
    x: 3260,
    y: 455,
    w: 270,
    h: 265,
    neonColor: '#CE947B',
    roofColor: '#1D1433',
    wallColor: '#0F0B20',
    heightOffset: 54,
  },

  // ==================== ROW 2: DOCKS, PRECINCT & NIGHT MARKET ====================
  {
    id: 'neon-garage',
    label: 'NEON DOCKS GARAGE',
    x: 85,
    y: 1005,
    w: 345,
    h: 175,
    neonColor: '#56B9A6',
    roofColor: '#161F30',
    wallColor: '#0D1320',
    heightOffset: 16,
    isLandmark: true,
    landmarkType: 'garage',
  },
  {
    id: 'marina-lounge',
    label: 'MARINA LOUNGE',
    x: 735,
    y: 1010,
    w: 320,
    h: 170,
    neonColor: '#CE947B',
    roofColor: '#1E1734',
    wallColor: '#110D22',
    heightOffset: 18,
  },
  {
    id: 'synth-records',
    label: 'VICE VINYL',
    x: 1370,
    y: 1010,
    w: 325,
    h: 170,
    neonColor: '#F28470',
    roofColor: '#1F1630',
    wallColor: '#120D20',
    heightOffset: 18,
  },
  // Leaves x: 1960..2155 completely clear for the HCPD Lockup Cell & Precinct Courtyard!
  {
    id: 'hcpd-hq',
    label: 'HCPD CENTRAL HQ',
    x: 2165,
    y: 1010,
    w: 195,
    h: 215,
    neonColor: '#6DBDB0',
    roofColor: '#141E38',
    wallColor: '#0C1224',
    heightOffset: 34,
  },
  {
    id: 'neon-night-market',
    label: 'NEON NIGHT MARKET',
    x: 2650,
    y: 1010,
    w: 325,
    h: 210,
    neonColor: '#F6BB74',
    roofColor: '#281C26',
    wallColor: '#16101B',
    heightOffset: 20,
  },
  {
    id: 'helios-plaza',
    label: 'HELIOS SKYLINE',
    x: 3260,
    y: 1005,
    w: 270,
    h: 220,
    neonColor: '#56B9A6',
    roofColor: '#152236',
    wallColor: '#0C1424',
    heightOffset: 46,
  },

  // ==================== ROW 3: SUNSET STRIP & OCEANFRONT RESORT ====================
  {
    id: 'harbor-customs',
    label: 'PIER 9 CUSTOMS',
    x: 85,
    y: 1525,
    w: 345,
    h: 240,
    neonColor: '#6DBDB0',
    roofColor: '#171E32',
    wallColor: '#0D1220',
    heightOffset: 20,
  },
  {
    id: 'sunset-cinema',
    label: 'SUNSET CINEMA',
    x: 735,
    y: 1525,
    w: 325,
    h: 240,
    neonColor: '#F28470',
    roofColor: '#241432',
    wallColor: '#140C20',
    heightOffset: 24,
  },
  {
    id: 'vice-mall',
    label: 'MEGA SYNTH MALL',
    x: 1365,
    y: 1525,
    w: 330,
    h: 240,
    neonColor: '#CE947B',
    roofColor: '#1E1636',
    wallColor: '#110C24',
    heightOffset: 28,
  },
  {
    id: 'bayview-condos',
    label: 'BAYVIEW TOWERS',
    x: 1975,
    y: 1525,
    w: 375,
    h: 240,
    neonColor: '#60A77C',
    roofColor: '#14292B',
    wallColor: '#0C191E',
    heightOffset: 38,
  },
  {
    id: 'oceanfront-resort',
    label: 'EAST BAY RESORT',
    x: 2650,
    y: 1525,
    w: 325,
    h: 240,
    neonColor: '#F6BB74',
    roofColor: '#281E2B',
    wallColor: '#16111E',
    heightOffset: 42,
  },
  {
    id: 'lighthouse-club',
    label: 'SKYLINE MARINA CLUB',
    x: 3260,
    y: 1525,
    w: 270,
    h: 240,
    neonColor: '#F28470',
    roofColor: '#221536',
    wallColor: '#120C22',
    heightOffset: 36,
  },
];

/** Exact outdoor positions where each of the 6 named NPCs starts */
export const NPC_PLACEMENTS: Record<NpcId, NpcWorldPlacement> = {
  marco: {
    id: 'marco',
    x: 455,
    y: 1085,
    facing: 0,
    spawnPlayerX: 525,
    spawnPlayerY: 1085,
    zoneLabel: 'Neon Docks Garage',
    accentHex: '#22D3EE',
  },
  elena: {
    id: 'elena',
    x: 1525,
    y: 745,
    facing: Math.PI / 2,
    spawnPlayerX: 1525,
    spawnPlayerY: 825,
    zoneLabel: 'Midnight Synth Café',
    accentHex: '#F59E0B',
  },
  marcus: {
    id: 'marcus',
    x: 895,
    y: 222,
    facing: Math.PI / 2,
    spawnPlayerX: 895,
    spawnPlayerY: 295,
    zoneLabel: 'Rooftop Overlook',
    accentHex: '#F43F8E',
  },
  meera: {
    id: 'meera',
    x: 895,
    y: 745,
    facing: Math.PI / 2,
    spawnPlayerX: 895,
    spawnPlayerY: 820,
    zoneLabel: 'Neon Mercy Clinic',
    accentHex: '#10B981',
  },
  aarav: {
    id: 'aarav',
    x: 1525,
    y: 222,
    facing: Math.PI / 2,
    spawnPlayerX: 1525,
    spawnPlayerY: 295,
    zoneLabel: 'Palm Arcade Corner',
    accentHex: '#38BDF8',
  },
  zoya: {
    id: 'zoya',
    x: 895,
    y: 1202,
    facing: -Math.PI / 2,
    spawnPlayerX: 895,
    spawnPlayerY: 1244,
    zoneLabel: 'Marina Lounge Promenade',
    accentHex: '#FB7185',
  },
  rohan: {
    id: 'rohan',
    x: 2810,
    y: 745,
    facing: Math.PI / 2,
    spawnPlayerX: 2810,
    spawnPlayerY: 820,
    zoneLabel: 'Starlight Casino',
    accentHex: '#10B981',
  },
  nisha: {
    id: 'nisha',
    x: 2810,
    y: 222,
    facing: Math.PI / 2,
    spawnPlayerX: 2810,
    spawnPlayerY: 295,
    zoneLabel: 'Cybertech HQ',
    accentHex: '#22D3EE',
  },
  kabir: {
    id: 'kabir',
    x: 2810,
    y: 1256,
    facing: Math.PI / 2,
    spawnPlayerX: 2810,
    spawnPlayerY: 1330,
    zoneLabel: 'Neon Night Market',
    accentHex: '#F59E0B',
  },
  maya: {
    id: 'maya',
    x: 895,
    y: 1796,
    facing: Math.PI / 2,
    spawnPlayerX: 895,
    spawnPlayerY: 1868,
    zoneLabel: 'Sunset Cinema',
    accentHex: '#E879F9',
  },
  devika: {
    id: 'devika',
    x: 2810,
    y: 2012,
    facing: -Math.PI / 2,
    spawnPlayerX: 2740,
    spawnPlayerY: 2012,
    zoneLabel: 'East Bay Resort',
    accentHex: '#F43F8E',
  },
  tariq: {
    id: 'tariq',
    x: 275,
    y: 2010,
    facing: -Math.PI / 2,
    spawnPlayerX: 345,
    spawnPlayerY: 2010,
    zoneLabel: 'Harbor Pier 9',
    accentHex: '#38BDF8',
  },
  sid: {
    id: 'sid',
    x: 3295,
    y: 148,
    facing: Math.PI / 2,
    spawnPlayerX: 3295,
    spawnPlayerY: 206,
    zoneLabel: 'Apex Corp Office Plaza',
    accentHex: '#38BDF8',
  },
};

export const INITIAL_VEHICLES: ParkedVehicle[] = [
  {
    id: 'turbo-banshee',
    name: "'86 Turbo Banshee",
    x: 565,
    y: 1030,
    angle: -Math.PI / 2,
    bodyColor: '#181826',
    stripeColor: '#22D3EE',
    glowColor: '#22D3EE',
    speed: 0,
    maxSpeed: 465,
  },
  {
    id: 'vice-coupe',
    name: 'Synthline GT',
    x: 1670,
    y: 820,
    angle: Math.PI,
    bodyColor: '#3B0F3D',
    stripeColor: '#F43F8E',
    glowColor: '#F43F8E',
    speed: 0,
    maxSpeed: 440,
  },
  {
    id: 'cyber-drift',
    name: 'Cyber Drift RX',
    x: 2475,
    y: 640,
    angle: -Math.PI / 2,
    bodyColor: '#0F2942',
    stripeColor: '#38BDF8',
    glowColor: '#38BDF8',
    speed: 0,
    maxSpeed: 475,
  },
  {
    id: 'apex-skyline',
    name: 'Apex Skyline V12',
    x: 3095,
    y: 365,
    angle: Math.PI,
    bodyColor: '#3D2B08',
    stripeColor: '#F59E0B',
    glowColor: '#F59E0B',
    speed: 0,
    maxSpeed: 495,
  },
  {
    id: 'sunset-roadster',
    name: 'Sunset Roadster',
    x: 1170,
    y: 1885,
    angle: 0,
    bodyColor: '#4C0519',
    stripeColor: '#FB7185',
    glowColor: '#FB7185',
    speed: 0,
    maxSpeed: 455,
  },
  {
    id: 'viper-interceptor',
    name: 'Viper Interceptor',
    x: 2475,
    y: 1885,
    angle: Math.PI,
    bodyColor: '#064E3B',
    stripeColor: '#10B981',
    glowColor: '#10B981',
    speed: 0,
    maxSpeed: 470,
  },
  // Motorcycles & Scooters (parked across the city)
  {
    id: 'bike-ninja-cyan',
    name: 'Kestrel RR 1000',
    x: 490,
    y: 1030,
    angle: -Math.PI / 2,
    bodyColor: '#0A192F',
    stripeColor: '#00F5FF',
    glowColor: '#00F5FF',
    speed: 0,
    maxSpeed: 535,
    kind: 'bike',
    bikeStyle: 'sportbike',
  },
  {
    id: 'bike-crimson-blade',
    name: 'Crimson Blade R',
    x: 1565,
    y: 770,
    angle: Math.PI,
    bodyColor: '#7F1D1D',
    stripeColor: '#FF4D6D',
    glowColor: '#FF4D6D',
    speed: 0,
    maxSpeed: 545,
    kind: 'bike',
    bikeStyle: 'sportbike',
  },
  {
    id: 'bike-iron-cruiser',
    name: 'Ironhawk V-Twin',
    x: 940,
    y: 420,
    angle: 0,
    bodyColor: '#1F1B18',
    stripeColor: '#F59E0B',
    glowColor: '#F59E0B',
    speed: 0,
    maxSpeed: 455,
    kind: 'bike',
    bikeStyle: 'cruiser',
  },
  {
    id: 'bike-cobalt-cruiser',
    name: 'Midnight Cruiser',
    x: 2410,
    y: 640,
    angle: -Math.PI / 2,
    bodyColor: '#1E3A8A',
    stripeColor: '#60A5FA',
    glowColor: '#60A5FA',
    speed: 0,
    maxSpeed: 450,
    kind: 'bike',
    bikeStyle: 'cruiser',
  },
  {
    id: 'bike-dune-dirt',
    name: 'Apex Enduro 450',
    x: 1345,
    y: 1820,
    angle: 0,
    bodyColor: '#14532D',
    stripeColor: '#84CC16',
    glowColor: '#84CC16',
    speed: 0,
    maxSpeed: 465,
    kind: 'bike',
    bikeStyle: 'dirtbike',
  },
  {
    id: 'bike-coral-scooter',
    name: 'Paloma E-Scooter',
    x: 1685,
    y: 1480,
    angle: Math.PI,
    bodyColor: '#FFF1F2',
    stripeColor: '#FB7185',
    glowColor: '#FB7185',
    speed: 0,
    maxSpeed: 345,
    kind: 'bike',
    bikeStyle: 'scooter',
  },
  {
    id: 'bike-mint-scooter',
    name: 'Coastal Vespa',
    x: 2925,
    y: 420,
    angle: Math.PI,
    bodyColor: '#0D9488',
    stripeColor: '#99F6E4',
    glowColor: '#2DD4BF',
    speed: 0,
    maxSpeed: 350,
    kind: 'bike',
    bikeStyle: 'scooter',
  },
  {
    id: 'bike-amber-cafe',
    name: 'Monza Café 750',
    x: 2375,
    y: 1820,
    angle: Math.PI,
    bodyColor: '#92400E',
    stripeColor: '#FDE68A',
    glowColor: '#FBBF24',
    speed: 0,
    maxSpeed: 490,
    kind: 'bike',
    bikeStyle: 'caferacer',
  },
];

export const PALM_TREES: PalmTree[] = [
  // Original Downtown & Mid-West Avenues
  { x: 470, y: 440, radius: 22, phase: 0.2 },
  { x: 470, y: 745, radius: 24, phase: 1.1 },
  { x: 700, y: 440, radius: 21, phase: 2.3 },
  { x: 700, y: 745, radius: 23, phase: 0.7 },
  { x: 1090, y: 440, radius: 22, phase: 1.9 },
  { x: 1090, y: 745, radius: 24, phase: 3.1 },
  { x: 1335, y: 440, radius: 22, phase: 0.5 },
  { x: 1335, y: 745, radius: 21, phase: 2.8 },
  { x: 1725, y: 440, radius: 24, phase: 1.4 },
  { x: 1725, y: 745, radius: 22, phase: 0.9 },
  { x: 700, y: 995, radius: 23, phase: 1.6 },
  { x: 1090, y: 995, radius: 22, phase: 2.4 },
  { x: 1335, y: 995, radius: 23, phase: 0.3 },
  { x: 1725, y: 995, radius: 21, phase: 2.1 },
  { x: 465, y: 210, radius: 22, phase: 1.2 },
  { x: 1335, y: 210, radius: 23, phase: 2.6 },
  // New East Cybertech & Skyline Boulevards
  { x: 2390, y: 215, radius: 23, phase: 0.8 },
  { x: 2620, y: 435, radius: 24, phase: 1.7 },
  { x: 2390, y: 745, radius: 22, phase: 2.9 },
  { x: 2620, y: 985, radius: 23, phase: 0.4 },
  { x: 3010, y: 435, radius: 24, phase: 1.5 },
  { x: 3228, y: 745, radius: 22, phase: 2.2 },
  { x: 3010, y: 1265, radius: 23, phase: 3.0 },
  { x: 3228, y: 1495, radius: 22, phase: 0.9 },
  // New Southern Sunset Strip & Oceanfront Promenade Palms
  { x: 465, y: 1495, radius: 23, phase: 1.3 },
  { x: 700, y: 1800, radius: 24, phase: 2.5 },
  { x: 1090, y: 1800, radius: 22, phase: 0.6 },
  { x: 1335, y: 1800, radius: 24, phase: 1.8 },
  { x: 1725, y: 1800, radius: 22, phase: 2.7 },
  { x: 1945, y: 2020, radius: 24, phase: 0.3 },
  { x: 2390, y: 2020, radius: 23, phase: 1.4 },
  { x: 2620, y: 2020, radius: 24, phase: 2.1 },
  { x: 3010, y: 2020, radius: 23, phase: 0.8 },
  { x: 3228, y: 2020, radius: 24, phase: 1.9 },
  { x: 895, y: 2020, radius: 23, phase: 2.8 },
  { x: 1525, y: 2020, radius: 22, phase: 1.1 },
];

export const STREET_LIGHTS: StreetLight[] = [
  // North & Mid-North
  { x: 488, y: 225, color: '#22D3EE' },
  { x: 682, y: 425, color: '#F43F8E' },
  { x: 1108, y: 225, color: '#22D3EE' },
  { x: 1312, y: 425, color: '#F59E0B' },
  { x: 1748, y: 225, color: '#22D3EE' },
  { x: 2405, y: 225, color: '#22D3EE' },
  { x: 2605, y: 425, color: '#F43F8E' },
  { x: 3025, y: 225, color: '#F59E0B' },
  { x: 3215, y: 425, color: '#A855F7' },
  // Mid-South
  { x: 488, y: 768, color: '#22D3EE' },
  { x: 682, y: 972, color: '#F43F8E' },
  { x: 1108, y: 768, color: '#F59E0B' },
  { x: 1312, y: 972, color: '#22D3EE' },
  { x: 1748, y: 768, color: '#F43F8E' },
  { x: 2405, y: 768, color: '#22D3EE' },
  { x: 2605, y: 972, color: '#F59E0B' },
  { x: 3025, y: 768, color: '#A855F7' },
  // Sunset Expressway & Oceanfront Promenade
  { x: 488, y: 1285, color: '#38BDF8' },
  { x: 1108, y: 1285, color: '#F43F8E' },
  { x: 1748, y: 1285, color: '#22D3EE' },
  { x: 2405, y: 1285, color: '#F59E0B' },
  { x: 3025, y: 1285, color: '#22D3EE' },
  { x: 682, y: 1815, color: '#F43F8E' },
  { x: 1312, y: 1815, color: '#A855F7' },
  { x: 1935, y: 1815, color: '#10B981' },
  { x: 2605, y: 1815, color: '#F59E0B' },
  { x: 3215, y: 1815, color: '#F43F8E' },
];

/** Barricade obstacles placed only during Police Checkpoint Lockdown */
export const CHECKPOINT_BARRICADES: Rect[] = [
  { x: 1135, y: 775, w: 62, h: 18 },
  { x: 1225, y: 775, w: 62, h: 18 },
  { x: 515, y: 410, w: 58, h: 18 },
  { x: 2435, y: 775, w: 62, h: 18 },
  { x: 2515, y: 775, w: 62, h: 18 },
  { x: 1775, y: 1295, w: 62, h: 18 },
];

export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect
): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

export function isPositionBlocked(
  x: number,
  y: number,
  radius: number,
  isCheckpointActive: boolean,
  allowPier: boolean
): boolean {
  if (
    x - radius < 18 ||
    x + radius > WORLD_WIDTH - 18 ||
    y - radius < 18 ||
    y + radius > WORLD_HEIGHT - 18
  ) {
    return true;
  }

  // Southern ocean check (except Harbor Pier 9 & East Bay Boardwalk Pier when on foot)
  if (y + radius > WATER_RECT.y) {
    const onWestPier =
      allowPier &&
      x - radius >= PIER_RECT.x + 6 &&
      x + radius <= PIER_RECT.x + PIER_RECT.w - 6 &&
      y + radius <= PIER_RECT.y + PIER_RECT.h - 6;
    const onEastPier =
      allowPier &&
      x - radius >= EAST_PIER_RECT.x + 6 &&
      x + radius <= EAST_PIER_RECT.x + EAST_PIER_RECT.w - 6 &&
      y + radius <= EAST_PIER_RECT.y + EAST_PIER_RECT.h - 6;
    if (!onWestPier && !onEastPier) return true;
  }

  for (const b of BUILDINGS) {
    if (circleIntersectsRect(x, y, radius, b)) return true;
  }

  if (isCheckpointActive) {
    for (const bar of CHECKPOINT_BARRICADES) {
      if (circleIntersectsRect(x, y, radius, bar)) return true;
    }
  }

  return false;
}
