import type {
  CityEventOption,
  CompanionSkillProfile,
  NpcEmotion,
  NpcId,
  NpcPersonalGoal,
  NpcProfile,
  PhoneMessage,
  SharedClue,
  SimulationState,
  WeatherOption,
  WorldState,
} from '../types/simulation';

export const WEATHER_OPTIONS: WeatherOption[] = [
  'Heavy Neon Rain',
  'Clear Night',
  'Heatwave',
];

export const CITY_EVENT_OPTIONS: CityEventOption[] = [
  'Downtown Bank Heist in Progress',
  'Police Checkpoint Lockdown',
  'Quiet Night',
];

export const MEDICAL_KIT_PRICE = 120;
export const MEDICAL_KIT_DISCOUNT_PRICE = 90;
export const MAX_MEDICAL_KITS = 5;
export const MAX_WANTED_STARS = 5;
export const RESPRAY_COOLDOWN_COST = 150;
export const NITRO_ARMOR_COST = 180;
export const ESPRESSO_BOOST_COST = 60;
export const POLICE_BRIBE_PASS_COST = 140;
export const MAX_POLICE_BRIBE_PASSES = 3;
export const ALLEY_HIDE_SECONDS = 20;

export function getMedicalKitPrice(meeraTrust: number): number {
  return meeraTrust >= 60 ? MEDICAL_KIT_DISCOUNT_PRICE : MEDICAL_KIT_PRICE;
}

export const LOCKUP_POS = { x: 2045, y: 1090 };
export const LOCKUP_RELEASE_POS = { x: 1938, y: 1090 };
export const VIKRAM_GARAGE_RESPRAY_POS = { x: 465, y: 1110 };

export const STARTER_INVENTORY_ITEMS: import('../types/simulation').InventoryItem[] = [
  {
    id: 'neon_espresso',
    name: 'Midnight Espresso Pack',
    description: 'Rare double-roast café beans loved by night owls.',
    quantity: 2,
    category: 'drink',
  },
  {
    id: 'turbo_spark_plug',
    name: 'Titanium Turbo Plug',
    description: 'High-spec twin-turbo ignition part prized by street mechanics.',
    quantity: 1,
    category: 'part',
  },
  {
    id: 'arcade_vip_pass',
    name: 'Neon Arcade VIP Pass',
    description: 'Unlimited midnight arcade & drone-charging pass.',
    quantity: 1,
    category: 'pass',
  },
  {
    id: 'encrypted_scanner',
    name: 'Encrypted Radio Chip',
    description: 'Black-market frequency decryptor chip.',
    quantity: 1,
    category: 'tech',
  },
];

export const INITIAL_PLAYER_STATE = {
  health: 82,
  stamina: 76,
  credits: 500,
  medicalKits: 0,
  policeBribePasses: 0,
  inventory: STARTER_INVENTORY_ITEMS.map((item) => ({ ...item })),
  staminaSurgeUntil: 0,
  wantedLevel: 0,
  wantedReason: null as string | null,
  lockupUntil: 0,
  bailCost: 0,
};

export const NPC_PROFILES: Record<NpcId, NpcProfile> = {
  marco: {
    id: 'marco',
    name: 'Vikram "Wrench" Malhotra',
    shortName: 'Vikram Malhotra',
    role: 'Street Mechanic',
    location: 'Neon Docks Garage',
    districtTag: 'Harbor Sector 4',
    portraitUrl: '/src/assets/images/npc_marco_vance_1796629071526.jpg',
    sceneUrl: '/src/assets/images/scene_neon_docks_garage_1796629075148.jpg',
    accent: 'cyan',
    initialTrust: 25,
    initialEmotion: 'Suspicious',
    secretTitle: 'Getaway Vehicle & Supplier',
    secretHint: 'Reach 70%+ Trust or speak respectfully about cars & keep cops out of it.',
    voice: {
      pitch: 0.72,
      rate: 0.94,
      label: 'Low / Gruff',
      preferredGender: 'male',
    },
    openingLine:
      "Garage is closed, pal. Unless you're dragging a blown twin-turbo through that rain, keep walking—I don't talk to strangers when sirens are screaming downtown.",
    traits: ['Cynical', 'Car slang', 'Hates cops'],
  },
  elena: {
    id: 'elena',
    name: 'Ananya Sharma',
    shortName: 'Ananya Sharma',
    role: 'Night-Shift Barista',
    location: 'Midnight Synth Café',
    districtTag: 'Palm Strip East',
    portraitUrl: '/src/assets/images/npc_elena_rostova_1796629073072.jpg',
    sceneUrl: '/src/assets/images/scene_midnight_synth_cafe_1796629075305.jpg',
    accent: 'amber',
    initialTrust: 50,
    initialEmotion: 'Friendly',
    secretTitle: 'Café Stakeout & Radio Frequency',
    secretHint: 'Be warm and friendly—Ananya noticed an undercover cop and overheard a frequency.',
    voice: {
      pitch: 1.18,
      rate: 1.03,
      label: 'Clear / High',
      preferredGender: 'female',
    },
    openingLine:
      "Hey—come in out of the night, espresso machine's still hot. Wild evening out there, right? You wouldn't believe who was sitting in my corner booth twenty minutes ago.",
    traits: ['Observant', 'Warm', 'Gossipy'],
  },
  marcus: {
    id: 'marcus',
    name: 'Inspector Arjun Deshmukh',
    shortName: 'Arjun Deshmukh',
    role: 'Undercover Officer',
    location: 'Rooftop Overlook',
    districtTag: 'Downtown Financial',
    portraitUrl: '/src/assets/images/npc_marcus_cole_1796629074598.jpg',
    sceneUrl: '/src/assets/images/scene_rooftop_overlook_1796629077165.jpg',
    accent: 'magenta',
    initialTrust: 30,
    initialEmotion: 'Suspicious',
    secretTitle: 'Heist Driver Extraction Lead',
    secretHint: 'Bring verifiable clues from Vikram or Ananya to earn credibility.',
    voice: {
      pitch: 0.92,
      rate: 0.96,
      label: 'Steady / Noir',
      preferredGender: 'male',
    },
    openingLine:
      "Few people climb twelve flights to a wet rooftop at this hour unless they're running from something—or selling something. Let's hear which one you are.",
    traits: ['Analytical', 'Paranoid', 'Noir tone'],
  },
  meera: {
    id: 'meera',
    name: 'Dr. Meera Nair',
    shortName: 'Dr. Meera Nair',
    role: 'Medical Doctor & Health Advisor',
    location: 'Neon Mercy Clinic',
    districtTag: 'Downtown Medical Plaza',
    portraitUrl: '/src/assets/images/npc_meera_nair_1796823767563.jpg',
    sceneUrl: '/src/assets/images/scene_neon_mercy_clinic_1796823768854.jpg',
    accent: 'emerald',
    initialTrust: 45,
    initialEmotion: 'Neutral',
    secretTitle: 'Wounded Runner & Pier 9 Slip',
    secretHint: 'Show genuine care for innocent lives and earn 60%+ Trust to learn who stumbled into her ER.',
    voice: {
      pitch: 1.04,
      rate: 0.96,
      label: 'Calm / Caring',
      preferredGender: 'female',
    },
    openingLine:
      "Welcome to Neon Mercy Clinic—step in out of the rain. Whether you need private, judgment-free medical advice on general health, sexual & reproductive health, stress, or first aid—or you're checking on tonight's ER cases—you can ask me anything confidentially.",
    traits: ['All-round MD', 'Sexual & General Health', 'Non-judgmental'],
  },
  aarav: {
    id: 'aarav',
    name: 'Aarav "Chintu" Joshi',
    shortName: 'Aarav (Chintu)',
    role: '9-Year-Old Drone Spotter',
    location: 'Palm Arcade Corner',
    districtTag: 'Neon Boardwalk East',
    portraitUrl: '/src/assets/images/npc_aarav_joshi_1796823770156.jpg',
    sceneUrl: '/src/assets/images/scene_palm_arcade_park_1796823768204.jpg',
    accent: 'sky',
    initialTrust: 55,
    initialEmotion: 'Friendly',
    secretTitle: 'Mini-Drone Boathouse Footage',
    secretHint: 'Be kind and fun—reassure Chintu he will not get grounded and ask what his drone recorded!',
    voice: {
      pitch: 1.42,
      rate: 1.12,
      label: 'Youthful / Lively',
      preferredGender: 'female',
    },
    openingLine:
      "Whoa, hi Bhaiya! Did you see that super loud black sports car zoom past?! I was flying my mini-drone right over the arcade when all the police sirens started going crazy!",
    traits: ['Playful', 'Curious', 'Eagle-eyed'],
  },
  zoya: {
    id: 'zoya',
    name: 'Zoya Kapoor',
    shortName: 'Zoya Kapoor',
    role: 'Your Ride-or-Die Girlfriend',
    location: 'Marina Lounge Promenade',
    districtTag: 'Waterfront Marina',
    portraitUrl: '/src/assets/images/npc_zoya_kapoor_1796843804759.jpg',
    sceneUrl: '/src/assets/images/scene_marina_promenade_1796843805010.jpg',
    accent: 'rose',
    initialTrust: 85,
    initialEmotion: 'Friendly',
    secretTitle: 'VIP Marina Yacht Pass & VIP Gossip',
    secretHint: 'Zoya already adores you—tease her back or ask her to spill Marina VIP tea!',
    voice: {
      pitch: 1.16,
      rate: 1.07,
      label: 'Playful / Witty',
      preferredGender: 'female',
    },
    openingLine:
      "Oye hero, look who finally showed up—main character entry much? No cap, I was literally about to order masala fries without you. Tell me what's the vibe tonight, babe—say less and I'm in!",
    traits: ['Witty slang', 'Loyal ride-or-die', 'Does what you ask'],
  },
};

export const NPC_ORDER: NpcId[] = ['zoya', 'marco', 'elena', 'marcus', 'meera', 'aarav'];

export const DEFAULT_NPC_GOALS: Record<NpcId, string> = {
  marco:
    'Keep VCPD heat away from Neon Docks Garage while protecting street-racing clients.',
  elena:
    'Keep Midnight Synth Café regulars safe while quietly piecing together late-night gossip.',
  marcus:
    'Identify the dirty insider leaking patrol routes and bust the Pier 9 getaway crew.',
  meera:
    'Keep Neon Mercy Clinic patients safe from armed criminals while deciding whether to report the wounded heist runner.',
  aarav:
    'Catch the coolest neon sports car on his mini-drone camera without getting caught out late by his mom.',
  zoya:
    'Have your back across Hack City, roast bad drivers, and jump into whatever wild plan you ask her to do.',
};

export const INITIAL_PERSONAL_GOALS: Record<NpcId, NpcPersonalGoal> = {
  marco: {
    title: 'Clear Syndicate Garage Debt',
    secretAgenda:
      'Vikram secretly owes Harbor Syndicate loan sharks 400₡ and is debating whether to sell out Viper Rohan’s getaway specs to pay them off.',
    helpReward: 'Free Resprays forever + 150₡ Mechanic Bonus + +20 Trust',
    sabotageConsequence: 'Vikram turns hostile rival, hikes prices, and warns street racers against you.',
    progress: 20,
    status: 'active',
  },
  elena: {
    title: 'Expose the Café Wiretapper',
    secretAgenda:
      'Someone planted a listening bug under Ananya’s corner booth; she wants proof of who is spying on her regulars.',
    helpReward: 'Free Espresso Surge + Exclusive Street Intel Texts + +20 Trust',
    sabotageConsequence: 'Ananya cuts off gossip leads and tells Dr. Meera & Zoya you cannot be trusted.',
    progress: 25,
    status: 'active',
  },
  marcus: {
    title: 'Unmask the VCPD Patrol Mole',
    secretAgenda:
      'Inspector Arjun suspects a precinct insider leaked tonight’s Downtown Bank patrol rotation and needs street evidence to close the trap.',
    helpReward: 'Permanent Badge Cover (-2★ Clearance) + +25 City Rep + 180₡',
    sabotageConsequence: 'Arjun flags your license plate citywide and raises patrol suspicion.',
    progress: 15,
    status: 'active',
  },
  meera: {
    title: 'Shield the Wounded ER Witness',
    secretAgenda:
      'Dr. Meera is quietly hiding a terrified heist lookout in Trauma Bay 2 who wants to flip before Syndicate enforcers find him.',
    helpReward: 'Free Trauma Care + +25 City Rep + +20 Trust',
    sabotageConsequence: 'Meera revokes clinic discounts and alerts Ananya & Aarav to stay clear of you.',
    progress: 20,
    status: 'active',
  },
  aarav: {
    title: 'Land Viral Drone Footage Before Curfew',
    secretAgenda:
      'Chintu wants one legendary aerial clip of the getaway coupe at Pier 9 before his mom checks his bedroom at 3 AM.',
    helpReward: 'Pier 9 Aerial Intel + 120₡ + +20 Trust',
    sabotageConsequence: 'Aarav gets grounded, loses trust, and stops feeding you drone sightings.',
    progress: 30,
    status: 'active',
  },
  zoya: {
    title: 'Own the Marina VIP Afterparty',
    secretAgenda:
      'Zoya wants you two to crash the Marina VIP yacht deck, outshine the rich syndicate brats, and walk out as Hack City legends.',
    helpReward: '200₡ VIP Bonus + Unstoppable Ride-or-Die Boost + +15 City Rep',
    sabotageConsequence: 'Zoya roasts you on the city feed and refuses to ride shotgun until you win her back.',
    progress: 35,
    status: 'active',
  },
};

export const COMPANION_SKILLS: Record<NpcId, CompanionSkillProfile> = {
  zoya: {
    npcId: 'zoya',
    skillName: 'Ride-or-Die Decoy',
    passiveDesc: 'Rides shotgun, hypes stamina recovery, and roasts pursuers.',
    activeLabel: 'Distract Cops (-1★)',
    activeDesc: 'Zoya pulls a flashy street decoy, dropping 1 Wanted Star & boosting stamina.',
    cooldownSeconds: 30,
    requiredTrust: 50,
  },
  marco: {
    npcId: 'marco',
    skillName: 'Turbo Wrench Overdrive',
    passiveDesc: 'Reinforces chassis while riding shotgun so crashes deal minimal damage.',
    activeLabel: 'Field Tune & Nitro (+Speed)',
    activeDesc: 'Vikram tunes your engine on the fly, unlocking Turbo tune & restoring +25 Stamina.',
    cooldownSeconds: 35,
    requiredTrust: 60,
  },
  elena: {
    npcId: 'elena',
    skillName: 'Midnight Charm',
    passiveDesc: 'Calms street tension and keeps nearby witnesses friendly.',
    activeLabel: 'De-escalate (-1★ & +Trust)',
    activeDesc: 'Ananya smooth-talks patrol officers (-1★ Heat) and warms up all NPCs (+4 Trust).',
    cooldownSeconds: 40,
    requiredTrust: 60,
  },
  marcus: {
    npcId: 'marcus',
    skillName: 'Undercover Badge Cover',
    passiveDesc: 'VCPD units hesitate around Arjun, slowing arrest pressure.',
    activeLabel: 'Call Off Patrol (-2★)',
    activeDesc: 'Inspector Arjun flashes precinct clearance on radio, wiping up to 2 Wanted Stars.',
    cooldownSeconds: 45,
    requiredTrust: 60,
  },
  meera: {
    npcId: 'meera',
    skillName: 'Field Trauma Medic',
    passiveDesc: 'Automatically patches +3 HP every 5 seconds while following you.',
    activeLabel: 'Emergency Triage (+35 HP)',
    activeDesc: 'Dr. Meera administers an instant field med-shot (+35 HP & +30 Stamina).',
    cooldownSeconds: 35,
    requiredTrust: 60,
  },
  aarav: {
    npcId: 'aarav',
    skillName: 'Sky-Eye Mini-Drone',
    passiveDesc: 'Spots shortcuts and keeps an aerial eye on street traffic.',
    activeLabel: 'Drone Sweep (+75₡ & Intel)',
    activeDesc: 'Aarav launches a high-altitude sweep, spotting hidden stash credits (+75₡) & clues.',
    cooldownSeconds: 40,
    requiredTrust: 60,
  },
};

export function getDynamicNpcMoodShift(
  npcId: NpcId,
  clockMinutes: number,
  weather: WeatherOption
): { label: string; detail: string } {
  const hour = Math.floor((((clockMinutes % 1440) + 1440) % 1440) / 60);
  const isLateNight = hour >= 2 && hour < 5;
  const isDawn = hour >= 5 && hour < 8;
  const isEvening = hour >= 18 && hour < 22;

  if (npcId === 'marco') {
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Slick Asphalt Alert',
        detail: 'Vikram is irritable about wet brakes but eager to talk turbo builds.',
      };
    }
    if (isLateNight) {
      return {
        label: 'Midnight Drift Peak',
        detail: 'Peak illegal-race hour—Vikram is wired and more open to street deals.',
      };
    }
    return {
      label: 'Garage Watch',
      detail: 'Vikram is wrenching under the neon lift and eyeing patrol lanes.',
    };
  }
  if (npcId === 'elena') {
    if (isLateNight) {
      return {
        label: '3 AM Confessional',
        detail: 'Café is quiet—Ananya is more candid and likely to spill deep gossip.',
      };
    }
    if (isEvening) {
      return {
        label: 'Espresso Rush',
        detail: 'Busy counter energy—Ananya is upbeat and hearing tons of street chatter.',
      };
    }
    return {
      label: 'Night-Shift Glow',
      detail: 'Warm synth playlists and observant eyes on every booth.',
    };
  }
  if (npcId === 'marcus') {
    if (isLateNight || weather === 'Heavy Neon Rain') {
      return {
        label: 'Noir Stakeout',
        detail: 'Sharp, paranoid focus—Arjun cross-checks every alibi ruthlessly.',
      };
    }
    return {
      label: 'Precinct Briefing',
      detail: 'Calculated and analytical—responds best to hard clues.',
    };
  }
  if (npcId === 'meera') {
    if (isLateNight) {
      return {
        label: 'Overnight ER Shift',
        detail: 'Exhausted yet deeply compassionate—protective of vulnerable patients.',
      };
    }
    return {
      label: 'Clinic Rounds',
      detail: 'Calm, focused, and ready to help anyone in need.',
    };
  }
  if (npcId === 'aarav') {
    if (isLateNight) {
      return {
        label: 'Past Curfew Jitters',
        detail: 'Nervous about his mom catching him awake, but thrilled by the neon chases!',
      };
    }
    if (isDawn) {
      return {
        label: 'Early Bird Scout',
        detail: 'Charging drone batteries and scanning the skyline.',
      };
    }
    return {
      label: 'Arcade Hype',
      detail: 'Super energetic, playful, and spotting every fast car on the strip.',
    };
  }
  // Zoya
  if (weather === 'Heatwave' || isEvening) {
    return {
      label: 'Marina Party Mode',
      detail: 'Zoya is hyped for neon cruises, masala fries, and chaotic adventures.',
    };
  }
  return {
    label: 'Ride-or-Die Energy',
    detail: 'Zoya is locked in, teasing you nonstop, and ready for any stunt.',
  };
}

export function createInitialPhoneMessages(cityTime: string, now: number): PhoneMessage[] {
  return [
    {
      id: `phone-init-zoya-${now}`,
      fromNpcId: 'zoya',
      fromNpcName: 'Zoya Kapoor',
      text: 'Oye hero, just synced your burner phone! Walk over to Marina Lounge or recruit me from chat—I can distract VCPD whenever things get spicy.',
      category: 'companion',
      cityTime,
      createdAt: now - 12000,
      read: false,
      quickReplies: [
        {
          label: 'On my way, babe!',
          prompt: "Heading to Marina Lounge now, Zoya—ready to cruise Hack City?",
          trustEffect: 3,
        },
        {
          label: 'Keep an eye on VCPD',
          prompt: 'Watch the Marina patrol lanes for me while I check out the docks.',
          trustEffect: 2,
        },
      ],
    },
    {
      id: `phone-init-elena-${now}`,
      fromNpcId: 'elena',
      fromNpcName: 'Ananya Sharma',
      text: "Psst—don't mention I texted, but an undercover inspector just left my café muttering about Neon Docks. Swing by if you want the full tea.",
      category: 'tip',
      cityTime,
      createdAt: now - 4000,
      read: false,
      quickReplies: [
        {
          label: 'Thanks, saving me!',
          prompt: 'Thanks for the tip, Ananya! Tell me everything about that inspector.',
          trustEffect: 3,
        },
        {
          label: 'Who else knows?',
          prompt: 'Did you tell Vikram or anyone else about the inspector at your café?',
          trustEffect: 1,
        },
      ],
    },
  ];
}

export function getNpcPairKey(a: NpcId, b: NpcId): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function getRelationshipLabel(affinity: number): string {
  if (affinity >= 65) return 'Close Allies';
  if (affinity >= 30) return 'Friendly';
  if (affinity >= -10) return 'Cautious';
  if (affinity >= -45) return 'Suspicious';
  return 'Tense Rivals';
}

export const INITIAL_NPC_RELATIONSHIPS: Record<
  string,
  import('../types/simulation').NpcRelationshipEntry
> = {
  [getNpcPairKey('marco', 'elena')]: { affinity: 48, lastTopic: 'Late-night espresso deliveries' },
  [getNpcPairKey('marco', 'marcus')]: { affinity: -42, lastTopic: 'Garage plate inspections' },
  [getNpcPairKey('marco', 'meera')]: { affinity: 36, lastTopic: 'Street-race trauma cases' },
  [getNpcPairKey('marco', 'aarav')]: { affinity: 68, lastTopic: 'Turbo Banshee engine mods' },
  [getNpcPairKey('elena', 'marcus')]: { affinity: 22, lastTopic: 'Corner booth stakeout' },
  [getNpcPairKey('elena', 'meera')]: { affinity: 74, lastTopic: 'Midnight shift check-ins' },
  [getNpcPairKey('elena', 'aarav')]: { affinity: 72, lastTopic: 'Warm cocoa & arcade stories' },
  [getNpcPairKey('marcus', 'meera')]: { affinity: 40, lastTopic: 'ER gunshot & heist reports' },
  [getNpcPairKey('marcus', 'aarav')]: { affinity: 18, lastTopic: 'Curfew warnings & drone tips' },
  [getNpcPairKey('meera', 'aarav')]: { affinity: 80, lastTopic: 'Keeping Chintu safe at night' },
  [getNpcPairKey('zoya', 'elena')]: { affinity: 78, lastTopic: 'Midnight iced latte gossip' },
  [getNpcPairKey('zoya', 'marco')]: { affinity: 52, lastTopic: 'Roasting loud exhaust tunes' },
  [getNpcPairKey('zoya', 'marcus')]: { affinity: -18, lastTopic: 'Teasing VCPD patrol stops' },
  [getNpcPairKey('zoya', 'meera')]: { affinity: 66, lastTopic: 'Late-night checkups & snacks' },
  [getNpcPairKey('zoya', 'aarav')]: { affinity: 74, lastTopic: 'Rating Aarav’s drone stunts' },
};

export const QUEST_LANDMARKS: Record<
  import('../types/simulation').QuestLandmarkId,
  { label: string; x: number; y: number }
> = {
  downtown_bank: { label: 'Downtown Bank Plaza', x: 350, y: 245 },
  neon_garage: { label: 'Neon Docks Garage', x: 465, y: 1110 },
  midnight_cafe: { label: 'Midnight Synth Café', x: 1525, y: 748 },
  rooftop_overlook: { label: 'Rooftop Overlook', x: 1070, y: 270 },
  pier9: { label: 'Harbor Pier 9', x: 275, y: 2155 },
  marina_lounge: { label: 'Marina Lounge', x: 895, y: 1195 },
  mercy_clinic: { label: 'Neon Mercy Clinic', x: 895, y: 745 },
  palm_arcade: { label: 'Palm Arcade Corner', x: 1525, y: 222 },
  starlight_casino: { label: 'Starlight Casino', x: 2810, y: 746 },
  cybertech_hq: { label: 'Cybertech HQ', x: 2810, y: 222 },
  night_market: { label: 'Neon Night Market', x: 2810, y: 1268 },
  sunset_cinema: { label: 'Sunset Cinema', x: 895, y: 1802 },
  mega_mall: { label: 'Mega Synth Mall', x: 1525, y: 1802 },
  east_bay_resort: { label: 'East Bay Resort', x: 2810, y: 2022 },
  vcpd_hq: { label: 'VCPD Central HQ', x: 2150, y: 1268 },
  skyline_heights: { label: 'Skyline Financial Heights', x: 3228, y: 746 },
};

export const EMOTION_STYLES: Record<
  NpcEmotion,
  {
    textClass: string;
    bgClass: string;
    borderClass: string;
    symbol: string;
  }
> = {
  Neutral: {
    textClass: 'text-slate-300',
    bgClass: 'bg-slate-800/80',
    borderClass: 'border-slate-600/50',
    symbol: '—',
  },
  Friendly: {
    textClass: 'text-emerald-300',
    bgClass: 'bg-emerald-950/70',
    borderClass: 'border-emerald-500/40',
    symbol: '✦',
  },
  Suspicious: {
    textClass: 'text-amber-300',
    bgClass: 'bg-amber-950/70',
    borderClass: 'border-amber-500/40',
    symbol: '▲',
  },
  Angry: {
    textClass: 'text-rose-300',
    bgClass: 'bg-rose-950/75',
    borderClass: 'border-rose-500/45',
    symbol: '!',
  },
  Panicked: {
    textClass: 'text-fuchsia-300',
    bgClass: 'bg-fuchsia-950/75',
    borderClass: 'border-fuchsia-500/45',
    symbol: '⚡',
  },
};

export function formatCityTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export function getWeatherChangeReaction(
  npcId: NpcId,
  fromWeather: WeatherOption,
  toWeather: WeatherOption
): string {
  if (toWeather === 'Heavy Neon Rain') {
    if (npcId === 'zoya') {
      return fromWeather === 'Heatwave'
        ? 'FINALLY baarish!! That heatwave was frying my eyeliner—let’s dance in the neon rain!'
        : 'Whoa, sudden downpour! Grab my hand hero, neon rain = instant movie scene!';
    }
    if (npcId === 'marco') {
      return 'Damn, storm just rolled in! Get the Turbo Banshee under the garage bay before acid rain eats the chrome.';
    }
    if (npcId === 'elena') {
      return 'Hear that rain hammering the awning? Looks like everyone’s heading into Café Neon for hot espresso.';
    }
    if (npcId === 'marcus') {
      return 'Sudden downpour across the strip—slick roads and zero visibility. Perfect cover for the heist crew.';
    }
    if (npcId === 'meera') {
      return 'Heavy rain just hit—wet asphalt means more crash casualties. Step inside the clinic awning!';
    }
    return 'Aw man, rain started pouring! Gotta land my mini-drone before the motors short out!';
  }

  if (toWeather === 'Heatwave') {
    if (npcId === 'zoya') {
      return 'Uff, it just got SO hot out of nowhere! Need iced cutting chai right now, no cap!';
    }
    if (npcId === 'marco') {
      return 'Phew—sudden heatwave! Radiators are gonna boil over on the Neon Strip tonight.';
    }
    if (npcId === 'elena') {
      return 'Whoa, feel that heat wave rolling off the pavement? Switching the Café Neon machine to iced espresso!';
    }
    if (npcId === 'marcus') {
      return 'Humidity just spiked—tempers boil fast in a Hack City heatwave. Stay sharp.';
    }
    if (npcId === 'meera') {
      return 'A sudden heatwave just hit the city—stay hydrated and don’t overexert yourself sprinting!';
    }
    return 'Whoa, it’s super hot all of a sudden! At least the thermal updrafts make my drone fly higher!';
  }

  // Clear Night
  if (npcId === 'zoya') {
    return fromWeather === 'Heavy Neon Rain'
      ? 'Yasss the rain finally stopped! Look at those neon skyline stars—perfect night for a drive!'
      : 'Ooh, the heat broke and the sky cleared up! Vibe check: 100/10 tonight!';
  }
  if (npcId === 'marco') {
    return fromWeather === 'Heavy Neon Rain'
      ? 'Rain finally let up—dry asphalt means maximum tire grip for a midnight street run!'
      : 'Cool clear air at last—engines breathe way better when that heatwave breaks.';
  }
  if (npcId === 'elena') {
    return fromWeather === 'Heavy Neon Rain'
      ? 'The storm just cleared out! Come grab a patio seat at Café Neon while the breeze is fresh.'
      : 'That cool night breeze finally cooled the strip down—feels like Hack City can breathe again.';
  }
  if (npcId === 'marcus') {
    return fromWeather === 'Heavy Neon Rain'
      ? 'Storm cleared—skyline visibility is back to 100%. No more hiding in the rain for suspects.'
      : 'Heatwave broke into a clear night. VCPD choppers have clean sightlines across every district.';
  }
  if (npcId === 'meera') {
    return 'Clear skies and cool air—thank goodness, ER traffic should finally calm down a bit.';
  }
  return fromWeather === 'Heavy Neon Rain'
    ? 'YES!! Rain stopped! Launching my mini-drone right now—clear skies all the way to Pier 9!'
    : 'Awesome, it cooled down and the sky is super clear! Best drone-flying weather ever!';
}

export function createInitialSimulationState(): SimulationState {
  const initialWorld: WorldState = {
    clockMinutes: 105, // 01:45 AM
    clockRunning: true,
    weather: 'Heavy Neon Rain',
    autoWeather: true,
    lastWeatherChange: null,
    cityEvent: 'Downtown Bank Heist in Progress',
  };
  const cityTime = formatCityTime(initialWorld.clockMinutes);
  const now = Date.now();

  return {
    world: initialWorld,
    activeNpcId: 'marco',
    clues: [],
    phoneMessages: createInitialPhoneMessages(cityTime, now),
    activeCompanionId: null,
    npcs: {
      marco: {
        id: 'marco',
        trust: NPC_PROFILES.marco.initialTrust,
        emotion: NPC_PROFILES.marco.initialEmotion,
        memories: [],
        secretUnlocked: false,
        lastTrustDelta: null,
        personalGoal: { ...INITIAL_PERSONAL_GOALS.marco },
        messages: [
          {
            id: 'init-marco',
            sender: 'npc',
            text: NPC_PROFILES.marco.openingLine,
            cityTime,
            createdAt: now,
            emotion: NPC_PROFILES.marco.initialEmotion,
          },
        ],
      },
      elena: {
        id: 'elena',
        trust: NPC_PROFILES.elena.initialTrust,
        emotion: NPC_PROFILES.elena.initialEmotion,
        memories: [],
        secretUnlocked: false,
        lastTrustDelta: null,
        personalGoal: { ...INITIAL_PERSONAL_GOALS.elena },
        messages: [
          {
            id: 'init-elena',
            sender: 'npc',
            text: NPC_PROFILES.elena.openingLine,
            cityTime,
            createdAt: now,
            emotion: NPC_PROFILES.elena.initialEmotion,
          },
        ],
      },
      marcus: {
        id: 'marcus',
        trust: NPC_PROFILES.marcus.initialTrust,
        emotion: NPC_PROFILES.marcus.initialEmotion,
        memories: [],
        secretUnlocked: false,
        lastTrustDelta: null,
        personalGoal: { ...INITIAL_PERSONAL_GOALS.marcus },
        messages: [
          {
            id: 'init-marcus',
            sender: 'npc',
            text: NPC_PROFILES.marcus.openingLine,
            cityTime,
            createdAt: now,
            emotion: NPC_PROFILES.marcus.initialEmotion,
          },
        ],
      },
      meera: {
        id: 'meera',
        trust: NPC_PROFILES.meera.initialTrust,
        emotion: NPC_PROFILES.meera.initialEmotion,
        memories: [],
        secretUnlocked: false,
        lastTrustDelta: null,
        personalGoal: { ...INITIAL_PERSONAL_GOALS.meera },
        messages: [
          {
            id: 'init-meera',
            sender: 'npc',
            text: NPC_PROFILES.meera.openingLine,
            cityTime,
            createdAt: now,
            emotion: NPC_PROFILES.meera.initialEmotion,
          },
        ],
      },
      aarav: {
        id: 'aarav',
        trust: NPC_PROFILES.aarav.initialTrust,
        emotion: NPC_PROFILES.aarav.initialEmotion,
        memories: [],
        secretUnlocked: false,
        lastTrustDelta: null,
        personalGoal: { ...INITIAL_PERSONAL_GOALS.aarav },
        messages: [
          {
            id: 'init-aarav',
            sender: 'npc',
            text: NPC_PROFILES.aarav.openingLine,
            cityTime,
            createdAt: now,
            emotion: NPC_PROFILES.aarav.initialEmotion,
          },
        ],
      },
      zoya: {
        id: 'zoya',
        trust: NPC_PROFILES.zoya.initialTrust,
        emotion: NPC_PROFILES.zoya.initialEmotion,
        memories: [],
        secretUnlocked: false,
        lastTrustDelta: null,
        personalGoal: { ...INITIAL_PERSONAL_GOALS.zoya },
        messages: [
          {
            id: 'init-zoya',
            sender: 'npc',
            text: NPC_PROFILES.zoya.openingLine,
            cityTime,
            createdAt: now,
            emotion: NPC_PROFILES.zoya.initialEmotion,
          },
        ],
      },
    },
  };
}

export function getContextualQuickPrompts(
  npcId: NpcId,
  trust: number,
  secretUnlocked: boolean,
  clues: SharedClue[]
): string[] {
  const hasMarcoClue = clues.some((c) => c.sourceNpcId === 'marco');
  const hasElenaClue = clues.some((c) => c.sourceNpcId === 'elena');

  if (npcId === 'marco') {
    const prompts: string[] = [];
    if (hasElenaClue) {
      prompts.push(
        "Heads up—an undercover cop at Ananya's café is scanning 154.82 MHz for a coupe headed to the docks."
      );
    }
    if (trust < 70 && !secretUnlocked) {
      prompts.push(
        "Clean build on that '86 muscle coupe—no badges here, I just respect real wrench work."
      );
      prompts.push(
        "I'm not with VCPD. Heard a heavy-horsepower getaway rig rolled out of the docks tonight—who paid for the tune?"
      );
    } else {
      prompts.push(
        'Where did Viper Rohan say the driver was taking the Turbo Banshee after the bank hit?'
      );
    }
    prompts.push("Rough night with the weather—are the harbor roads still clear?");
    return prompts.slice(0, 3);
  }

  if (npcId === 'elena') {
    const prompts: string[] = [];
    if (!secretUnlocked) {
      prompts.push(
        "Double espresso, please—you look like you've had a long shift. Who was in that corner booth?"
      );
      prompts.push(
        "I'm just a friendly night owl trying to stay out of trouble. Did that stranger leave a clue or radio chatter?"
      );
    } else {
      prompts.push(
        'Did that trench-coat inspector mention which pier or street the getaway car was heading for?'
      );
    }
    if (hasMarcoClue) {
      prompts.push(
        'Have you seen a guy called Viper Rohan Khanna come through here tonight?'
      );
    } else {
      prompts.push(
        'Does Vikram from the Neon Docks Garage stop by here late at night?'
      );
    }
    return prompts.slice(0, 3);
  }

  if (npcId === 'meera') {
    const prompts: string[] = [
      'Doctor, I need private, honest advice on safe sex, contraception, and sexual health.',
      'I have been feeling stressed with poor sleep and low energy lately—what medical advice do you recommend?',
    ];
    if (!secretUnlocked) {
      prompts.push(
        "I'm not looking for trouble, Doctor—I just want to keep people safe. Did anyone injured from the heist come through?"
      );
    } else {
      prompts.push(
        'Did that wounded runner say what time Viper Rohan is meeting him at Harbor Pier 9?'
      );
    }
    return prompts.slice(0, 3);
  }

  if (npcId === 'zoya') {
    return [
      'Come with me babe—follow me around Hack City and ride shotgun!',
      'Babe, drop a quick street dance right here and hype me up!',
      'If VCPD cops chase us, can you distract them—and got any hot chai to heal me?',
    ];
  }

  if (npcId === 'aarav') {
    const prompts: string[] = [];
    if (!secretUnlocked) {
      prompts.push(
        "Whoa, awesome mini-drone, Chintu! Don't worry, I won't tell your mom—what did your camera catch tonight?"
      );
      prompts.push(
        'Hey little buddy, which way did that fast matte-black sports car go?'
      );
    } else {
      prompts.push(
        'Can you fly your mini-drone over Harbor Pier 9 and scan the boathouse for me?'
      );
    }
    prompts.push(
      'You know Dr. Meera at the clinic or Ananya Didi at the café? Stay safe out here!'
    );
    return prompts.slice(0, 3);
  }

  // Inspector Arjun Deshmukh
  const prompts: string[] = [];
  if (hasMarcoClue) {
    prompts.push(
      'I got a solid lead from the docks: "Viper" Rohan Khanna tuned a matte-black 1986 Turbo Banshee heading for Harbor Pier 9.'
    );
  }
  if (hasElenaClue) {
    prompts.push(
      'I know you staked out the Midnight Synth Café on tactical frequency 154.82 MHz—I am here to share intel, not burn your cover.'
    );
  }
  if (!hasMarcoClue && !hasElenaClue) {
    prompts.push(
      "Relax, Inspector—I'm not on the heist crew. Tell me what you're tracking tonight and maybe I can check the docks."
    );
    prompts.push(
      'Police sirens are all over downtown. You waiting on the getaway driver from up here?'
    );
  }
  if (prompts.length < 3) {
    prompts.push(
      'If I help track down the getaway driver, what happens at Harbor Pier 9?'
    );
  }
  return prompts.slice(0, 3);
}
