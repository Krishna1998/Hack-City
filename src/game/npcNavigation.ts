import type { CityEventOption, NpcId, WeatherOption } from '../types/simulation';
import { isPositionBlocked } from './cityLayout';

export interface NavPoint {
  x: number;
  y: number;
}

interface NavNode {
  id: string;
  x: number;
  y: number;
  neighbors: string[];
}

// Guaranteed obstacle-free 10x8 sidewalk grid aligned between all 24 BUILDINGS and north of WATER_RECT
const GRID_XS = [465, 700, 1090, 1330, 1728, 1945, 2390, 2620, 3010, 3228] as const;
const GRID_YS = [222, 432, 746, 982, 1268, 1498, 1802, 2022] as const;

export interface LandmarkDestination {
  id: string;
  label: string;
  x: number;
  y: number;
  connectTo: string[];
}

export const CITY_DESTINATIONS: LandmarkDestination[] = [
  {
    id: 'neon_garage',
    label: 'Neon Docks Garage',
    x: 455,
    y: 1085,
    connectTo: ['g_0_3', 'g_0_4'],
  },
  {
    id: 'midnight_cafe',
    label: 'Midnight Synth Café',
    x: 1525,
    y: 746,
    connectTo: ['g_3_2', 'g_4_2'],
  },
  {
    id: 'rooftop_overlook',
    label: 'Rooftop Overlook',
    x: 895,
    y: 222,
    connectTo: ['g_1_0', 'g_2_0'],
  },
  {
    id: 'mercy_clinic',
    label: 'Neon Mercy Clinic',
    x: 895,
    y: 746,
    connectTo: ['g_1_2', 'g_2_2'],
  },
  {
    id: 'palm_arcade',
    label: 'Palm Arcade Corner',
    x: 1525,
    y: 222,
    connectTo: ['g_3_0', 'g_4_0'],
  },
  {
    id: 'downtown_bank',
    label: 'Downtown Bank Plaza',
    x: 345,
    y: 222,
    connectTo: ['g_0_0'],
  },
  {
    id: 'marina_lounge',
    label: 'Marina Lounge',
    x: 895,
    y: 1205,
    connectTo: ['g_1_4', 'g_2_4'],
  },
  {
    id: 'vice_vinyl',
    label: 'Vice Vinyl Strip',
    x: 1525,
    y: 982,
    connectTo: ['g_3_3', 'g_4_3'],
  },
  // New Big City Districts & Landmarks
  {
    id: 'starlight_casino',
    label: 'Starlight Casino',
    x: 2810,
    y: 746,
    connectTo: ['g_7_2', 'g_8_2'],
  },
  {
    id: 'cybertech_hq',
    label: 'Cybertech Plaza',
    x: 2810,
    y: 222,
    connectTo: ['g_7_0', 'g_8_0'],
  },
  {
    id: 'night_market',
    label: 'Neon Night Market',
    x: 2810,
    y: 1268,
    connectTo: ['g_7_4', 'g_8_4'],
  },
  {
    id: 'vcpd_hq',
    label: 'VCPD Central HQ',
    x: 2150,
    y: 1268,
    connectTo: ['g_5_4', 'g_6_4'],
  },
  {
    id: 'sunset_cinema',
    label: 'Sunset Cinema',
    x: 895,
    y: 1802,
    connectTo: ['g_1_6', 'g_2_6'],
  },
  {
    id: 'mega_mall',
    label: 'Mega Synth Mall',
    x: 1525,
    y: 1802,
    connectTo: ['g_3_6', 'g_4_6'],
  },
  {
    id: 'east_bay_resort',
    label: 'East Bay Resort',
    x: 2810,
    y: 2022,
    connectTo: ['g_7_7', 'g_8_7'],
  },
  {
    id: 'skyline_heights',
    label: 'Skyline Financial Heights',
    x: 3228,
    y: 746,
    connectTo: ['g_9_2', 'g_9_1'],
  },
];

const NAV_NODES: Record<string, NavNode> = {};

function buildNavGraph() {
  for (let xi = 0; xi < GRID_XS.length; xi++) {
    for (let yi = 0; yi < GRID_YS.length; yi++) {
      const id = `g_${xi}_${yi}`;
      const neighbors: string[] = [];
      if (xi > 0) neighbors.push(`g_${xi - 1}_${yi}`);
      if (xi < GRID_XS.length - 1) neighbors.push(`g_${xi + 1}_${yi}`);
      if (yi > 0) neighbors.push(`g_${xi}_${yi - 1}`);
      if (yi < GRID_YS.length - 1) neighbors.push(`g_${xi}_${yi + 1}`);
      NAV_NODES[id] = {
        id,
        x: GRID_XS[xi],
        y: GRID_YS[yi],
        neighbors,
      };
    }
  }

  for (const dest of CITY_DESTINATIONS) {
    NAV_NODES[dest.id] = {
      id: dest.id,
      x: dest.x,
      y: dest.y,
      neighbors: [...dest.connectTo],
    };
    for (const cId of dest.connectTo) {
      if (NAV_NODES[cId] && !NAV_NODES[cId].neighbors.includes(dest.id)) {
        NAV_NODES[cId].neighbors.push(dest.id);
      }
    }
  }
}

buildNavGraph();

const ALL_NAV_NODES = Object.values(NAV_NODES);

function findNearestNavNodeId(x: number, y: number): string {
  let bestId = 'g_2_2';
  let bestDist = Infinity;
  for (const n of ALL_NAV_NODES) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestDist) {
      bestDist = d;
      bestId = n.id;
    }
  }
  return bestId;
}

/** Check if a straight line segment is obstacle-free */
function hasClearLine(ax: number, ay: number, bx: number, by: number): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(2, Math.ceil(dist / 24));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    if (isPositionBlocked(px, py, 10, false, false)) {
      return false;
    }
  }
  return true;
}

/** Compute an obstacle-free sidewalk path between any two coordinates in Hack City */
export function computeCityPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): NavPoint[] {
  const directDist = Math.hypot(toX - fromX, toY - fromY);
  if (directDist < 190 && hasClearLine(fromX, fromY, toX, toY)) {
    return [{ x: toX, y: toY }];
  }

  const startId = findNearestNavNodeId(fromX, fromY);
  const endId = findNearestNavNodeId(toX, toY);

  if (startId === endId) {
    return [{ x: toX, y: toY }];
  }

  // Fast Dijkstra over 96 sidewalk nodes
  const dist: Record<string, number> = { [startId]: 0 };
  const prev: Record<string, string | null> = { [startId]: null };
  const unvisited = new Set<string>(Object.keys(NAV_NODES));

  while (unvisited.size > 0) {
    let currId: string | null = null;
    let currBest = Infinity;
    for (const id of unvisited) {
      const d = dist[id] ?? Infinity;
      if (d < currBest) {
        currBest = d;
        currId = id;
      }
    }
    if (!currId || currBest === Infinity) break;
    if (currId === endId) break;
    unvisited.delete(currId);

    const curr = NAV_NODES[currId];
    for (const nbId of curr.neighbors) {
      if (!unvisited.has(nbId)) continue;
      const nb = NAV_NODES[nbId];
      const alt = currBest + Math.hypot(nb.x - curr.x, nb.y - curr.y);
      if (alt < (dist[nbId] ?? Infinity)) {
        dist[nbId] = alt;
        prev[nbId] = currId;
      }
    }
  }

  const path: NavPoint[] = [];
  let cursor: string | null = endId;
  while (cursor) {
    const n = NAV_NODES[cursor];
    path.unshift({ x: n.x, y: n.y });
    cursor = prev[cursor] ?? null;
  }

  // Drop the first node if we're already right next to it
  if (path.length > 1 && Math.hypot(path[0].x - fromX, path[0].y - fromY) < 40) {
    path.shift();
  }

  // Append exact final destination if distinct
  const last = path[path.length - 1];
  if (!last || Math.hypot(last.x - toX, last.y - toY) > 16) {
    path.push({ x: toX, y: toY });
  }

  return path;
}

export function getNearestLandmarkLabel(x: number, y: number): string {
  let best = CITY_DESTINATIONS[0];
  let bestD = Infinity;
  for (const d of CITY_DESTINATIONS) {
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  return bestD < 320 ? best.label : 'Hack City Boulevard';
}

export interface RoutineChoice {
  targetX: number;
  targetY: number;
  destinationLabel: string;
  activityLabel: string;
  visitNpcId?: NpcId;
}

/**
 * Picks a goal- & time-driven autonomous destination for an NPC:
 * either visiting another NPC to talk face-to-face, or visiting a landmark on their schedule.
 */
export function pickAutonomousRoutine(
  npcId: NpcId,
  clockMinutes: number,
  weather: WeatherOption,
  cityEvent: CityEventOption,
  npcPositions: Record<NpcId, { x: number; y: number }>,
  rng: number
): RoutineChoice {
  const hour = Math.floor((((clockMinutes % 1440) + 1440) % 1440) / 60);
  const byId = Object.fromEntries(CITY_DESTINATIONS.map((d) => [d.id, d]));

  // Heavy rain makes NPCs prefer nearby indoor overhangs or quick visits to Clinic / Café
  if (weather === 'Heavy Neon Rain' && rng < 0.42) {
    const rainSpot =
      npcId === 'marco'
        ? byId.neon_garage
        : npcId === 'elena'
          ? byId.midnight_cafe
          : npcId === 'meera'
            ? byId.mercy_clinic
            : npcId === 'aarav'
              ? byId.midnight_cafe
              : npcId === 'zoya'
                ? byId.marina_lounge
                : byId.mercy_clinic;
    return {
      targetX: rainSpot.x + (rng - 0.2) * 32,
      targetY: rainSpot.y,
      destinationLabel: rainSpot.label,
      activityLabel: `Sheltering near ${rainSpot.label}`,
    };
  }

  // ~52% chance to purposefully walk over and meet another NPC face-to-face!
  const socialTargetsByNpc: Record<NpcId, Array<{ id: NpcId; reason: string }>> = {
    marco: [
      { id: 'elena', reason: 'Grabbing espresso from Ananya' },
      { id: 'meera', reason: 'Checking in with Dr. Meera' },
      { id: 'aarav', reason: 'Showing Aarav engine parts' },
      { id: 'zoya', reason: 'Bantering with Zoya about cars' },
    ],
    elena: [
      { id: 'zoya', reason: 'Spilling midnight tea with Zoya' },
      { id: 'meera', reason: 'Bringing coffee to Dr. Meera' },
      { id: 'aarav', reason: 'Checking on Aarav' },
      { id: 'marcus', reason: 'Sharing street gossip with Arjun' },
      { id: 'marco', reason: 'Stopping by Vikram’s garage' },
    ],
    marcus: [
      { id: 'elena', reason: 'Questioning Ananya at Café' },
      { id: 'meera', reason: 'Checking ER records with Meera' },
      { id: 'marco', reason: 'Pressing Vikram for leads' },
      { id: 'aarav', reason: 'Asking Aarav about drone sightings' },
      { id: 'zoya', reason: 'Warning Zoya about curfew heat' },
    ],
    meera: [
      { id: 'aarav', reason: 'Checking on little Aarav' },
      { id: 'elena', reason: 'Coffee break with Ananya' },
      { id: 'zoya', reason: 'Catching up with Zoya' },
      { id: 'marcus', reason: 'Updating Inspector Arjun' },
      { id: 'marco', reason: 'Checking on Vikram at the docks' },
    ],
    aarav: [
      { id: 'zoya', reason: 'Showing Zoya Didi drone tricks' },
      { id: 'elena', reason: 'Running to Ananya Didi for cocoa' },
      { id: 'marco', reason: 'Checking out Vikram’s turbo cars' },
      { id: 'meera', reason: 'Saying hi to Meera Aunty' },
      { id: 'marcus', reason: 'Showing Arjun his drone shots' },
    ],
    zoya: [
      { id: 'elena', reason: 'Grabbing iced latte with Ananya' },
      { id: 'aarav', reason: 'Hyping up Aarav’s drone' },
      { id: 'meera', reason: 'Dropping snacks for Dr. Meera' },
      { id: 'marco', reason: 'Roasting Vikram’s exhaust pipes' },
    ],
  };

  if (rng < 0.52) {
    const candidates = socialTargetsByNpc[npcId];
    const pick = candidates[Math.floor((rng / 0.52) * candidates.length) % candidates.length];
    const otherPos = npcPositions[pick.id];
    if (otherPos) {
      return {
        targetX: otherPos.x,
        targetY: otherPos.y,
        destinationLabel: getNearestLandmarkLabel(otherPos.x, otherPos.y),
        activityLabel: pick.reason,
        visitNpcId: pick.id,
      };
    }
  }

  // Otherwise pick a time-of-day / event-aware landmark routine across the expanded metropolis
  if (npcId === 'marcus' && cityEvent === 'Downtown Bank Heist in Progress') {
    const bank = byId.downtown_bank;
    return {
      targetX: bank.x,
      targetY: bank.y,
      destinationLabel: bank.label,
      activityLabel: 'Investigating Bank Heist',
    };
  }

  const scheduleByNpc: Record<NpcId, LandmarkDestination[]> = {
    marco: [byId.neon_garage, byId.midnight_cafe, byId.marina_lounge, byId.night_market, byId.sunset_cinema],
    elena: [byId.midnight_cafe, byId.mercy_clinic, byId.vice_vinyl, byId.mega_mall, byId.night_market],
    marcus: [byId.rooftop_overlook, byId.downtown_bank, byId.vcpd_hq, byId.starlight_casino, byId.neon_garage],
    meera: [byId.mercy_clinic, byId.midnight_cafe, byId.mega_mall, byId.neon_garage, byId.vcpd_hq],
    aarav: [byId.palm_arcade, byId.midnight_cafe, byId.sunset_cinema, byId.cybertech_hq, byId.mega_mall],
    zoya: [byId.marina_lounge, byId.sunset_cinema, byId.starlight_casino, byId.east_bay_resort, byId.night_market],
  };

  const stops = scheduleByNpc[npcId];
  const timeBias = (hour + Math.floor(rng * 10)) % stops.length;
  const chosen = stops[timeBias];

  return {
    targetX: chosen.x + (rng - 0.5) * 26,
    targetY: chosen.y,
    destinationLabel: chosen.label,
    activityLabel: `Heading to ${chosen.label}`,
  };
}
