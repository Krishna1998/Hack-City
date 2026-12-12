import { NPC_PROFILES, QUEST_LANDMARKS } from '../data/npcs';
import type {
  CityEventOption,
  NpcId,
  QuestLandmarkId,
  SideQuest,
  WeatherOption,
} from '../types/simulation';

interface AutoQuestTemplate {
  key: string;
  giverNpcId: NpcId;
  title: string;
  objectiveText: string;
  targetLandmark: QuestLandmarkId;
  rewardSummary: string;
  speechLine: string;
  questType?: 'errand' | 'street_race' | 'getaway';
  timeLimitSeconds?: number;
  heatOnStart?: number;
  bonusCredits?: number;
}

const AUTO_QUEST_POOL: AutoQuestTemplate[] = [
  // TIMED STREET RACES & HIGH-HEAT GETAWAYS (60-90s Countdown Action Runs)
  {
    key: 'race-harbor-turbo',
    giverNpcId: 'marco',
    title: 'Midnight Turbo Street Race',
    objectiveText: 'Floor it to East Bay Resort before the 75s clock expires! Beat the neon street record.',
    targetLandmark: 'east_bay_resort',
    rewardSummary: '+220₡ Bonus, +12 Vikram Trust & Rep',
    speechLine: 'Engine is hot! Blast over to East Bay Resort in under 75 seconds for a 220₡ street race purse!',
    questType: 'street_race',
    timeLimitSeconds: 75,
    bonusCredits: 220,
  },
  {
    key: 'getaway-cyber-chip',
    giverNpcId: 'marco',
    title: 'Hot ECU Getaway Run',
    objectiveText: 'VCPD spotted our parts drop! Evade police heat and reach Harbor Pier 9 within 70 seconds.',
    targetLandmark: 'pier9',
    rewardSummary: '+260₡ Getaway Bonus & +12 Vikram Trust',
    speechLine: 'Cops are sniffing around the garage! Burn rubber to Harbor Pier 9 in 70s and lose the heat!',
    questType: 'getaway',
    timeLimitSeconds: 70,
    heatOnStart: 2,
    bonusCredits: 260,
  },
  {
    key: 'race-skyline-dash',
    giverNpcId: 'zoya',
    title: 'Skyline Neon Drift Challenge',
    objectiveText: 'Hit Skyline Financial Heights in under 80 seconds—full throttle, zero brakes!',
    targetLandmark: 'skyline_heights',
    rewardSummary: '+200₡ Race Bonus & +12 Zoya Trust',
    speechLine: 'Oye hero, bet you 200₡ you can’t make it to Skyline Financial Heights in 80 seconds—go!!',
    questType: 'street_race',
    timeLimitSeconds: 80,
    bonusCredits: 200,
  },
  {
    key: 'getaway-casino-escape',
    giverNpcId: 'elena',
    title: 'Starlight Casino Getaway',
    objectiveText: 'High-heat courier dash! Evade VCPD patrols and reach Starlight Casino within 85 seconds.',
    targetLandmark: 'starlight_casino',
    rewardSummary: '+240₡ Bonus & +12 Ananya Trust',
    speechLine: 'Patrols just flagged a delivery van—race the express package to Starlight Casino in 85s!',
    questType: 'getaway',
    timeLimitSeconds: 85,
    heatOnStart: 1,
    bonusCredits: 240,
  },
  {
    key: 'race-cybertech-blitz',
    giverNpcId: 'aarav',
    title: 'Drone-Tracked Hyper Blitz',
    objectiveText: 'My mini-drone is filming your run! Reach Cybertech HQ in under 65 seconds for viral glory!',
    targetLandmark: 'cybertech_hq',
    rewardSummary: '+210₡ Bonus & +12 Aarav Trust',
    speechLine: 'Bhaiya!! Drone camera is rolling—zoom to Cybertech HQ in 65 seconds flat!!',
    questType: 'street_race',
    timeLimitSeconds: 65,
    bonusCredits: 210,
  },
  {
    key: 'getaway-bank-extraction',
    giverNpcId: 'marcus',
    title: 'Black-Box Evidence Dash',
    objectiveText: 'Rush the bank heist telemetry to VCPD Central HQ in under 70 seconds while dodging hostile patrols!',
    targetLandmark: 'vcpd_hq',
    rewardSummary: '+250₡ Tactical Bonus & +12 Arjun Trust',
    speechLine: 'Dirty insiders are closing in—get this telemetry to VCPD Central HQ within 70 seconds!',
    questType: 'getaway',
    timeLimitSeconds: 70,
    heatOnStart: 2,
    bonusCredits: 250,
  },
  // Zoya (Girlfriend)
  {
    key: 'zoya-sunset-tickets',
    giverNpcId: 'zoya',
    title: 'Midnight Movie VIP Pass',
    objectiveText: 'Swing by Sunset Cinema and grab two VIP late-night passes before they sell out!',
    targetLandmark: 'sunset_cinema',
    rewardSummary: '+120 CR, +12 Zoya Trust & City Rep',
    speechLine: 'Oye hero! Grab our midnight VIP tickets at Sunset Cinema before the line blows up!',
  },
  {
    key: 'zoya-resort-selfie',
    giverNpcId: 'zoya',
    title: 'East Bay Oceanfront Run',
    objectiveText: 'Cruise out to East Bay Resort boardwalk and lock in our VIP oceanfront table.',
    targetLandmark: 'east_bay_resort',
    rewardSummary: '+120 CR, +12 Zoya Trust & City Rep',
    speechLine: 'Babe, let’s flex at East Bay Resort tonight—head over to the boardwalk and claim our booth!',
  },
  {
    key: 'zoya-market-snacks',
    giverNpcId: 'zoya',
    title: 'Neon Market Street Feast',
    objectiveText: 'Pick up spicy street momos and cutting chai from Neon Night Market.',
    targetLandmark: 'night_market',
    rewardSummary: '+120 CR, +12 Zoya Trust & City Rep',
    speechLine: 'Jaanu I’m starving—dash to Neon Night Market and grab hot momos + chai for us!',
  },

  // Vikram (Mechanic)
  {
    key: 'marco-cyber-ecu',
    giverNpcId: 'marco',
    title: 'Custom Twin-Turbo ECU',
    objectiveText: 'Pick up an unlocked twin-turbo tuning chip from the courier outside Cybertech HQ.',
    targetLandmark: 'cybertech_hq',
    rewardSummary: '+120 CR, +12 Vikram Trust & City Rep',
    speechLine: 'Got a hot twin-turbo ECU waiting outside Cybertech HQ—fetch it before VCPD sniffs it out!',
  },
  {
    key: 'marco-casino-rims',
    giverNpcId: 'marco',
    title: 'High-Roller Alloy Delivery',
    objectiveText: 'Deliver custom forged chrome rims to the valet stand at Starlight Casino.',
    targetLandmark: 'starlight_casino',
    rewardSummary: '+120 CR, +12 Vikram Trust & City Rep',
    speechLine: 'Some VIP at Starlight Casino paid upfront for chrome rims—run them over fast!',
  },
  {
    key: 'marco-pier9-crates',
    giverNpcId: 'marco',
    title: 'Harbor Pier 9 Parts Check',
    objectiveText: 'Inspect the midnight shipping crate at Harbor Pier 9 for genuine JDM parts.',
    targetLandmark: 'pier9',
    rewardSummary: '+120 CR, +12 Vikram Trust & City Rep',
    speechLine: 'A fresh parts crate just hit Harbor Pier 9—head down to the dock and check the manifest!',
  },

  // Ananya (Café Owner)
  {
    key: 'elena-skyline-espresso',
    giverNpcId: 'elena',
    title: 'Skyline Espresso Express',
    objectiveText: 'Deliver a hot midnight espresso tray to the night traders at Skyline Financial Heights.',
    targetLandmark: 'skyline_heights',
    rewardSummary: '+120 CR, +12 Ananya Trust & City Rep',
    speechLine: 'Night-shift traders at Skyline Financial ordered six double espressos—can you drop them off?',
  },
  {
    key: 'elena-mall-beans',
    giverNpcId: 'elena',
    title: 'Rare Synth Roast Beans',
    objectiveText: 'Collect a sealed bag of Ethiopian midnight roast from Mega Synth Mall.',
    targetLandmark: 'mega_mall',
    rewardSummary: '+120 CR, +12 Ananya Trust & City Rep',
    speechLine: 'My special roast shipment is waiting at Mega Synth Mall—mind picking it up for the café?',
  },
  {
    key: 'elena-marina-order',
    giverNpcId: 'elena',
    title: 'Marina Lounge Late Brew',
    objectiveText: 'Drop off spiced cold brew bottles to the DJ booth outside Marina Lounge.',
    targetLandmark: 'marina_lounge',
    rewardSummary: '+120 CR, +12 Ananya Trust & City Rep',
    speechLine: 'The DJ at Marina Lounge is running on fumes—can you run these cold brews down there?',
  },

  // Inspector Arjun (Undercover Cop)
  {
    key: 'marcus-vcpd-briefcase',
    giverNpcId: 'marcus',
    title: 'Encrypted Case File Drop',
    objectiveText: 'Drop off an encrypted heist evidence drive at the VCPD Central HQ dead-drop.',
    targetLandmark: 'vcpd_hq',
    rewardSummary: '+120 CR, +12 Arjun Trust & City Rep',
    speechLine: 'I cannot blow my cover—deliver this encrypted case drive to VCPD Central HQ quietly.',
  },
  {
    key: 'marcus-casino-plate',
    giverNpcId: 'marcus',
    title: 'Casino Valet Plate Sweep',
    objectiveText: 'Scan parked getaway plates outside Starlight Casino for Viper Rohan’s crew.',
    targetLandmark: 'starlight_casino',
    rewardSummary: '+120 CR, +12 Arjun Trust & City Rep',
    speechLine: 'Word is heist runners are laundering chips at Starlight Casino—go sweep the valet lot.',
  },
  {
    key: 'marcus-bank-perimeter',
    giverNpcId: 'marcus',
    title: 'Bank Alley Evidence Sweep',
    objectiveText: 'Check the security camera blind spot outside Downtown Bank Plaza for dropped gear.',
    targetLandmark: 'downtown_bank',
    rewardSummary: '+120 CR, +12 Arjun Trust & City Rep',
    speechLine: 'Forensics missed a blind spot at Downtown Bank Plaza—check the plaza and report back.',
  },

  // Dr. Meera (Clinic Doctor)
  {
    key: 'meera-market-medkit',
    giverNpcId: 'meera',
    title: 'Night Market First-Aid Run',
    objectiveText: 'Deliver sterile bandages and electrolytes to a vendor near Neon Night Market.',
    targetLandmark: 'night_market',
    rewardSummary: '+120 CR, +12 Dr. Meera Trust & City Rep',
    speechLine: 'A food vendor at Neon Night Market burned his hand—please rush this first-aid pack over!',
  },
  {
    key: 'meera-resort-asthma',
    giverNpcId: 'meera',
    title: 'Oceanfront Inhaler Delivery',
    objectiveText: 'Bring an emergency prescription pack to a guest waiting at East Bay Resort.',
    targetLandmark: 'east_bay_resort',
    rewardSummary: '+120 CR, +12 Dr. Meera Trust & City Rep',
    speechLine: 'A guest at East Bay Resort urgently needs their spare inhaler—please drive it there fast!',
  },
  {
    key: 'meera-cybertech-supplies',
    giverNpcId: 'meera',
    title: 'Biotech Vaccine Pickup',
    objectiveText: 'Pick up chilled clinic trauma supplies from the courier desk at Cybertech HQ.',
    targetLandmark: 'cybertech_hq',
    rewardSummary: '+120 CR, +12 Dr. Meera Trust & City Rep',
    speechLine: 'My cold-chain medical pack arrived at Cybertech HQ—could you bring it back before it warms?',
  },

  // Aarav "Chintu" (Kid / Drone Spotter)
  {
    key: 'aarav-mall-battery',
    giverNpcId: 'aarav',
    title: 'Lost Mini-Drone Battery',
    objectiveText: 'Recover Aarav’s super-charged LiPo drone battery outside Mega Synth Mall.',
    targetLandmark: 'mega_mall',
    rewardSummary: '+120 CR, +12 Aarav Trust & City Rep',
    speechLine: 'Bhaiya!! My spare drone battery fell near Mega Synth Mall—please grab it before someone takes it!',
  },
  {
    key: 'aarav-skyline-signal',
    giverNpcId: 'aarav',
    title: 'Skyline Drone Relay Ping',
    objectiveText: 'Head to Skyline Financial Heights to bounce Aarav’s mini-drone telemetry signal.',
    targetLandmark: 'skyline_heights',
    rewardSummary: '+120 CR, +12 Aarav Trust & City Rep',
    speechLine: 'My drone lost signal near the tall skyscrapers at Skyline Financial—can you check that street?!',
  },
  {
    key: 'aarav-cinema-poster',
    giverNpcId: 'aarav',
    title: 'Neon Sci-Fi Poster Hunt',
    objectiveText: 'Snag a limited-edition arcade sci-fi poster from the booth at Sunset Cinema.',
    targetLandmark: 'sunset_cinema',
    rewardSummary: '+120 CR, +12 Aarav Trust & City Rep',
    speechLine: 'Whoa Bhaiya! Sunset Cinema is giving away glowing mecha posters—grab one for me please!!',
  },
];

/**
 * Generates a fresh, non-repeating automatic side quest tailored to the expanded Big City.
 */
export function generateAutomaticSideQuest(params: {
  existingQuests: SideQuest[];
  cityTime: string;
  weather: WeatherOption;
  cityEvent: CityEventOption;
  preferredGiverId?: NpcId;
  forceTimedAction?: boolean;
}): { quest: SideQuest; speechLine: string } {
  const recentTitles = new Set(
    params.existingQuests.slice(-6).map((q) => q.title)
  );
  const recentGivers = new Set(
    params.existingQuests.slice(-2).map((q) => q.giverNpcId)
  );

  let candidates = AUTO_QUEST_POOL.filter((t) => !recentTitles.has(t.title));
  if (candidates.length === 0) {
    candidates = [...AUTO_QUEST_POOL];
  }

  if (params.forceTimedAction) {
    const timedOnly = candidates.filter(
      (t) => t.questType === 'street_race' || t.questType === 'getaway'
    );
    if (timedOnly.length > 0) {
      candidates = timedOnly;
    }
  } else {
    // Background auto-quests should never force high-heat police getaways unprompted
    const noHeatAuto = candidates.filter(
      (t) => t.questType !== 'getaway' && !t.heatOnStart
    );
    if (noHeatAuto.length > 0) {
      candidates = noHeatAuto;
    }
    if (params.preferredGiverId) {
      const byPreferred = candidates.filter(
        (t) => t.giverNpcId === params.preferredGiverId
      );
      if (byPreferred.length > 0) {
        candidates = byPreferred;
      }
    } else {
      const freshGivers = candidates.filter(
        (t) => !recentGivers.has(t.giverNpcId)
      );
      if (freshGivers.length > 0) {
        candidates = freshGivers;
      }
    }
  }

  // Slight bias toward clean Timed Street Races (35%) without triggering police heat
  if (!params.forceTimedAction && Math.random() < 0.35) {
    const racePool = candidates.filter((t) => t.questType === 'street_race');
    if (racePool.length > 0) {
      candidates = racePool;
    }
  }

  // Slight bias toward Bank/VCPD errands during Bank Heist or Checkpoint Lockdown
  if (
    !params.forceTimedAction &&
    params.cityEvent === 'Downtown Bank Heist in Progress' &&
    Math.random() < 0.35
  ) {
    const heistMatches = candidates.filter(
      (t) =>
        t.targetLandmark === 'downtown_bank' ||
        t.targetLandmark === 'vcpd_hq' ||
        t.targetLandmark === 'starlight_casino'
    );
    if (heistMatches.length > 0) candidates = heistMatches;
  }

  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const landmark = QUEST_LANDMARKS[picked.targetLandmark];
  const giverProfile = NPC_PROFILES[picked.giverNpcId];
  const now = Date.now();
  const timeLimitSeconds = picked.timeLimitSeconds;

  const weatherFlavor =
    params.weather === 'Heavy Neon Rain'
      ? ' Watch the slick neon streets in this rain!'
      : params.weather === 'Heatwave'
        ? ' Beat the midnight heat in a fast ride!'
        : '';

  const quest: SideQuest = {
    id: `auto-quest-${picked.key}-${now}`,
    giverNpcId: picked.giverNpcId,
    giverNpcName: giverProfile.shortName,
    title: picked.title,
    objectiveText: `${picked.objectiveText}${weatherFlavor}`,
    targetLandmark: picked.targetLandmark,
    targetX: landmark.x,
    targetY: landmark.y,
    targetLabel: landmark.label,
    rewardSummary: picked.rewardSummary.replace(/\bCR\b/g, '₡'),
    status: 'active',
    questType: picked.questType ?? 'errand',
    timeLimitSeconds,
    expiresAt: timeLimitSeconds ? now + timeLimitSeconds * 1000 : undefined,
    heatOnStart: picked.heatOnStart,
    bonusCredits: picked.bonusCredits ?? 120,
    cityTime: params.cityTime,
    createdAt: now,
  };

  return {
    quest,
    speechLine: picked.speechLine,
  };
}
