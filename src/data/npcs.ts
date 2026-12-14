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
    portraitUrl: './src/assets/images/npc_marco_vance_1796629071526.jpg',
    sceneUrl: './src/assets/images/scene_neon_docks_garage_1796629075148.jpg',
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
    portraitUrl: './src/assets/images/npc_elena_rostova_1796629073072.jpg',
    sceneUrl: './src/assets/images/scene_midnight_synth_cafe_1796629075305.jpg',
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
    portraitUrl: './src/assets/images/npc_marcus_cole_1796629074598.jpg',
    sceneUrl: './src/assets/images/scene_rooftop_overlook_1796629077165.jpg',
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
    portraitUrl: './src/assets/images/npc_meera_nair_1796823767563.jpg',
    sceneUrl: './src/assets/images/scene_neon_mercy_clinic_1796823768854.jpg',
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
    portraitUrl: './src/assets/images/npc_aarav_joshi_1796823770156.jpg',
    sceneUrl: './src/assets/images/scene_palm_arcade_park_1796823768204.jpg',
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
    portraitUrl: './src/assets/images/npc_zoya_kapoor_1796843804759.jpg',
    sceneUrl: './src/assets/images/scene_marina_promenade_1796843805010.jpg',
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
  rohan: {
    id: 'rohan',
    name: 'Rohan "Ace" Kapoor',
    shortName: 'Rohan "Ace"',
    role: 'High-Stakes Casino Pit Boss',
    location: 'Starlight Casino',
    districtTag: 'Casino Row',
    portraitUrl: './src/assets/images/npc_rohan_ace_1797095863806.jpg',
    sceneUrl: './src/assets/images/npc_rohan_ace_1797095863806.jpg',
    accent: 'emerald',
    initialTrust: 40,
    initialEmotion: 'Neutral',
    secretTitle: 'Marked Bank Bills at Table 7',
    secretHint: 'Talk poker, respect the house rules, or mention cousin Zoya to earn 60%+ Trust.',
    voice: {
      pitch: 0.86,
      rate: 0.98,
      label: 'Velvet / Charismatic',
      preferredGender: 'male',
    },
    openingLine:
      "Evening, high roller. House rules at Starlight Casino: never blink first, never mistake me for that cheap street racer 'Viper' Rohan, and never bring sirens onto my velvet carpet. Looking to press your luck?",
    traits: ['Velvet charm', 'Reads tells', 'Zoya’s cousin'],
  },
  nisha: {
    id: 'nisha',
    name: 'Nisha Rao',
    shortName: 'Nisha Rao',
    role: 'Rogue Netrunner & Whistleblower',
    location: 'Cybertech HQ',
    districtTag: 'Cybertech Plaza',
    portraitUrl: './src/assets/images/npc_nisha_rao_1797095865072.jpg',
    sceneUrl: './src/assets/images/npc_nisha_rao_1797095865072.jpg',
    accent: 'cyan',
    initialTrust: 35,
    initialEmotion: 'Suspicious',
    secretTitle: 'VCPD Traffic-Grid Backdoor',
    secretHint: 'Prove you hate corporate surveillance or mention Aarav’s drone to reach 60%+ Trust.',
    voice: {
      pitch: 1.08,
      rate: 1.06,
      label: 'Crisp / Razor-Sharp',
      preferredGender: 'female',
    },
    openingLine:
      "Kill your Bluetooth before stepping into my blind spot—CyberTech’s facial-rec cameras sweep this plaza every twelve seconds. You either brought clean data or you’re about to trigger an alarm.",
    traits: ['Zero-day genius', 'Dry wit', 'Anti-corp rebel'],
  },
  kabir: {
    id: 'kabir',
    name: 'Kabir "Wok" Verma',
    shortName: 'Kabir Verma',
    role: 'Night-Market Chef & Street Fixer',
    location: 'Neon Night Market',
    districtTag: 'East Market Strip',
    portraitUrl: './src/assets/images/npc_kabir_verma_1797095865456.jpg',
    sceneUrl: './src/assets/images/npc_kabir_verma_1797095865456.jpg',
    accent: 'amber',
    initialTrust: 60,
    initialEmotion: 'Friendly',
    secretTitle: 'Midnight Spice-Crate Dead Drop',
    secretHint: 'Be warm, sit for a hot bowl, and ask who ordered the suspicious midnight banquet.',
    voice: {
      pitch: 0.84,
      rate: 0.95,
      label: 'Warm / Soulful',
      preferredGender: 'male',
    },
    openingLine:
      "Arre, come closer to the flame, dost! Smell that charred garlic and smoked chili? Half of Hack City comes to my wok hungry and leaves spilling secrets—sit down, eat first, then tell me what trouble followed you here.",
    traits: ['Warm philosopher', 'Master chef', 'Hears every secret'],
  },
  maya: {
    id: 'maya',
    name: 'Maya Lin',
    shortName: 'Maya Lin',
    role: 'Neon Film Director & Midnight DJ',
    location: 'Sunset Cinema',
    districtTag: 'Sunset Arts District',
    portraitUrl: './src/assets/images/npc_maya_lin_1797095866096.jpg',
    sceneUrl: './src/assets/images/npc_maya_lin_1797095866096.jpg',
    accent: 'magenta',
    initialTrust: 55,
    initialEmotion: 'Friendly',
    secretTitle: '35mm Night-Lens Heist Reel',
    secretHint: 'Vibe with her cinema vision or ask what her midnight street camera caught tonight.',
    voice: {
      pitch: 1.14,
      rate: 1.05,
      label: 'Vibrant / Expressive',
      preferredGender: 'female',
    },
    openingLine:
      "Hold that pose—don't move! The magenta neon hitting your shoulders right now is pure cinema gold. I’m shooting Hack City’s wildest midnight documentary, and trust me, tonight’s script just went completely off the rails.",
    traits: ['Cinematic eye', 'Synthwave DJ', 'Fearless artist'],
  },
  devika: {
    id: 'devika',
    name: 'Devika Malhotra',
    shortName: 'Devika Malhotra',
    role: 'Resort VIP & High-Society Broker',
    location: 'East Bay Resort',
    districtTag: 'Oceanfront Coast',
    portraitUrl: './src/assets/images/npc_devika_malhotra_1797095866309.jpg',
    sceneUrl: './src/assets/images/npc_devika_malhotra_1797095866309.jpg',
    accent: 'rose',
    initialTrust: 38,
    initialEmotion: 'Neutral',
    secretTitle: 'Syndicate Offshore Yacht Manifest',
    secretHint: 'Show poise, talk strategy, or mention her stubborn brother Vikram to earn 60%+ Trust.',
    voice: {
      pitch: 0.98,
      rate: 0.94,
      label: 'Poised / Velvet Noir',
      preferredGender: 'female',
    },
    openingLine:
      "Darling, the ocean breeze out here costs more than most people’s cars—so make your pitch worth my champagne. And if my stubborn brother Vikram sent you from that greasy garage, tell him I’m still not paying his bar tab.",
    traits: ['Velvet strategist', 'Vikram’s sister', 'VIP mastermind'],
  },
  tariq: {
    id: 'tariq',
    name: 'Captain Tariq Siddiqui',
    shortName: 'Captain Tariq',
    role: 'Harbor Smuggler & Sea Captain',
    location: 'Harbor Pier 9',
    districtTag: 'Southwest Docks',
    portraitUrl: './src/assets/images/npc_tariq_siddiqui_1797095867111.jpg',
    sceneUrl: './src/assets/images/npc_tariq_siddiqui_1797095867111.jpg',
    accent: 'sky',
    initialTrust: 42,
    initialEmotion: 'Suspicious',
    secretTitle: '02:30 AM Foghorn Escape Signal',
    secretHint: 'Respect the sea code, keep police heat away from Pier 9, and reach 60%+ Trust.',
    voice: {
      pitch: 0.74,
      rate: 0.9,
      label: 'Deep / Salt-Weathered',
      preferredGender: 'male',
    },
    openingLine:
      "Easy on the planks, stranger—this pier remembers heavier footsteps than yours. The tide turns at 02:30 sharp, and somebody’s bank-heist circus is bringing choppers over my clean water. State your business.",
    traits: ['Old-school honor', 'Maritime wisdom', 'Smuggler king'],
  },
  sid: {
    id: 'sid',
    name: 'Siddharth "Sid" Sharma',
    shortName: 'Sid Sharma',
    role: '9-to-5 Senior Accounts Analyst',
    location: 'Apex Corp Office Plaza',
    districtTag: 'Skyline Business District',
    portraitUrl: './src/assets/images/npc_sid_sharma_1797096605063.jpg',
    sceneUrl: './src/assets/images/npc_sid_sharma_1797096605063.jpg',
    accent: 'sky',
    initialTrust: 56,
    initialEmotion: 'Friendly',
    secretTitle: 'Flagged $4.2M Pier 9 Shell Wire',
    secretHint: 'Chat with Sid over chai at his Apex Office desk and reach 65%+ Trust to see the flagged audit sheet.',
    voice: {
      pitch: 1.0,
      rate: 1.03,
      label: 'Warm / Everyday Relatable',
      preferredGender: 'male',
    },
    openingLine:
      "Arre yaar, thank goodness—a normal face! Five-minute chai break before my manager pings me on Teams again. Pull up a chair at my Apex Plaza desk, my Q4 spreadsheet is acting crazy tonight.",
    traits: ['Chai-powered 9-to-5', 'Excel wizard', 'Accidentally sees too much'],
  },
};

export const NPC_ORDER: NpcId[] = [
  'zoya',
  'marco',
  'elena',
  'marcus',
  'meera',
  'aarav',
  'rohan',
  'nisha',
  'kabir',
  'maya',
  'devika',
  'tariq',
  'sid',
];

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
  rohan:
    'Catch the crew washing marked Downtown Bank bills at Starlight Casino before VCPD freezes his tables.',
  nisha:
    'Leak CyberTech’s illegal citywide surveillance grid while staying invisible to corporate hunters.',
  kabir:
    'Keep the Neon Night Market warm, fed, and safe from Syndicate shakedowns while trading street wisdom.',
  maya:
    'Capture the ultimate raw neon-noir midnight documentary on Hack City’s streets before dawn breaks.',
  devika:
    'Outmaneuver the Harbor Syndicate at East Bay Resort and quietly wipe out her brother Vikram’s garage debt.',
  tariq:
    'Protect Harbor Pier 9’s old-school smuggler code and force Viper Rohan’s bloody heist circus off his docks.',
  sid:
    'Survive the Q4 audit at Apex Corp Office, get his overdue beach leave approved, and figure out why a $4.2M Pier 9 wire showed up in his ledger.',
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
  rohan: {
    title: 'Flush the Rigged VIP Baccarat Table',
    secretAgenda:
      'Rohan discovered Viper Rohan’s crew slipping marked Downtown Bank serial numbers into Starlight Casino’s high-roller cage and wants them busted quietly.',
    helpReward: '250₡ High-Roller Chip Cut + +20 Trust + +12 City Rep',
    sabotageConsequence: 'Rohan blacklists you from Starlight Casino and tells Zoya you play dirty.',
    progress: 25,
    status: 'active',
  },
  nisha: {
    title: 'Crack CyberTech’s Ghost-Grid Server',
    secretAgenda:
      'Nisha stole half an encrypted key proving CyberTech HQ sells live citizen tracking feeds to dirty precinct insiders and needs a street runner to broadcast it.',
    helpReward: 'Permanent Signal Jammer Perks + 180₡ + +22 Trust',
    sabotageConsequence: 'Nisha burns your burner-phone encryption and leaks your license plates to VCPD.',
    progress: 20,
    status: 'active',
  },
  kabir: {
    title: 'Defend Night Market Stalls from Shakedowns',
    secretAgenda:
      'Harbor Syndicate toughs are demanding midnight protection cuts from Kabir’s fellow Night Market vendors; he wants proof of their stash to force them out.',
    helpReward: 'Free Midnight Wok Feasts + 160₡ + +25 City Rep',
    sabotageConsequence: 'Night Market informants go stone-silent whenever you walk down East Market Strip.',
    progress: 30,
    status: 'active',
  },
  maya: {
    title: 'Premiere the Uncut Neon Midnight Reel',
    secretAgenda:
      'Maya filmed explosive 35mm footage of tonight’s heist convoy and wants to project it live across Sunset Cinema’s rooftop before Syndicate fixers steal the reel.',
    helpReward: '+28 City Rep + 170₡ Director’s Cut + +20 Trust',
    sabotageConsequence: 'Maya turns you into the villain of her viral Hack City documentary.',
    progress: 25,
    status: 'active',
  },
  devika: {
    title: 'Buy Out Vikram’s Syndicate Ledger',
    secretAgenda:
      'Despite feuding with her brother Vikram, Devika is secretly negotiating at East Bay Resort to buy out his Harbor Syndicate garage debt without letting him know.',
    helpReward: '240₡ Broker Retainer + +20 Trust + Sibling Truce Bonus',
    sabotageConsequence: 'Devika freezes your resort privileges and tips off Casino Row elites against you.',
    progress: 20,
    status: 'active',
  },
  tariq: {
    title: 'Clear Blood Money Off Harbor Pier 9',
    secretAgenda:
      'Captain Tariq refuses to let Viper Rohan turn Pier 9 into a police warzone and wants his old maritime charter cleared before the 02:30 AM tide.',
    helpReward: '220₡ Harbor Cut + Coastal Flare Cover + +22 Trust',
    sabotageConsequence: 'Captain Tariq shuts down Pier 9 access and warns Vikram never to trust you.',
    progress: 25,
    status: 'active',
  },
  sid: {
    title: 'Close Q4 Audit & Win 3-Day Beach Leave',
    secretAgenda:
      'Sid just wants to wrap his quarterly audit without HR flagging his chai breaks—while quietly handing over a suspicious $4.2M Harbor Syndicate invoice to someone he trusts.',
    helpReward: '260₡ Clean Expense Voucher + +22 Trust + Free Office Chai',
    sabotageConsequence: 'Sid’s manager cancels his leave and locks him into weekend overtime—Sid stops sharing Apex financial logs.',
    progress: 30,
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
  rohan: {
    npcId: 'rohan',
    skillName: 'High-Roller House Edge',
    passiveDesc: 'Sweetens contract odds and talks VIP bouncers into letting you glide past trouble.',
    activeLabel: 'Lucky Chip Cashout (+110₡)',
    activeDesc: 'Rohan flips a marked Starlight VIP chip on the side market for +110₡ & +3 Rep.',
    cooldownSeconds: 45,
    requiredTrust: 55,
  },
  nisha: {
    npcId: 'nisha',
    skillName: 'Zero-Day Signal Jammer',
    passiveDesc: 'Scrambles VCPD license-plate scanners and buys extra seconds on stealth runs.',
    activeLabel: 'Spoof VCPD Grid (-2★ Heat)',
    activeDesc: 'Nisha floods precinct dispatch with ghost pings, dropping up to 2 Wanted Stars.',
    cooldownSeconds: 45,
    requiredTrust: 55,
  },
  kabir: {
    npcId: 'kabir',
    skillName: 'Midnight Wok Alchemy',
    passiveDesc: 'Keeps your stamina topped up with spiced street-broth thermoses on the move.',
    activeLabel: 'Serve Spice Feast (+40 HP/Stam)',
    activeDesc: 'Kabir hands over sizzling chili-garlic street noodles (+40 HP & +55 Stamina).',
    cooldownSeconds: 35,
    requiredTrust: 50,
  },
  maya: {
    npcId: 'maya',
    skillName: 'Neon Main-Character Cut',
    passiveDesc: 'Hypes every street stunt into viral city legend, amplifying XP and reputation.',
    activeLabel: 'Drop Viral Reel (+8 Rep & Speed)',
    activeDesc: 'Maya blasts your run live on Hack City feeds (+8 City Rep & +40 Stamina surge).',
    cooldownSeconds: 40,
    requiredTrust: 50,
  },
  devika: {
    npcId: 'devika',
    skillName: 'Velvet Leverage',
    passiveDesc: 'Opens VIP shortcuts and negotiates premium payouts on high-stakes contracts.',
    activeLabel: 'VIP Retainer (+95₡ & -1★)',
    activeDesc: 'Devika calls a resort fixer to smooth-talk VCPD (-1★ Heat) and wire +95₡.',
    cooldownSeconds: 45,
    requiredTrust: 55,
  },
  tariq: {
    npcId: 'tariq',
    skillName: 'Smuggler’s Tide Sense',
    passiveDesc: 'Knows every storm blind spot and coastal escape lane across the waterfront.',
    activeLabel: 'Coastal Fog Flare (-1★ & +60₡)',
    activeDesc: 'Captain Tariq fires a harbor decoy flare, wiping 1★ Heat & stashing +60₡.',
    cooldownSeconds: 40,
    requiredTrust: 55,
  },
  sid: {
    npcId: 'sid',
    skillName: 'Corporate Alibi & Chai Pass',
    passiveDesc: 'Flashes his Apex Corp visitor badge so patrol heat cools faster and expense payouts stay clean.',
    activeLabel: 'Expense Voucher (+140₡ & -1★)',
    activeDesc: 'Sid flashes a corporate pass (-1★ Heat), wires a +140₡ voucher & pours hot office chai (+25 HP).',
    cooldownSeconds: 40,
    requiredTrust: 50,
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
  if (npcId === 'rohan') {
    if (isLateNight) {
      return {
        label: 'High-Roller Peak',
        detail: 'VIP velvet tables are blazing—Rohan is sharp, charming, and hunting cheaters.',
      };
    }
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Full House Rain',
        detail: 'Rain drove half the city inside Starlight Casino—Rohan loves the packed floor.',
      };
    }
    return {
      label: 'Casino Floor Control',
      detail: 'Spinning an emerald chip between his knuckles and reading every face on Casino Row.',
    };
  }
  if (npcId === 'nisha') {
    if (isLateNight) {
      return {
        label: 'Zero-Day Window',
        detail: 'CyberTech firewalls rotate at 3 AM—Nisha is hyper-focused and wired on cold brew.',
      };
    }
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Rain-Masked Signal',
        detail: 'Storm static scrambles corporate drones—Nisha is bolder and freer to talk.',
      };
    }
    return {
      label: 'Ghost-Grid Watch',
      detail: 'Scanning encrypted packets through her holo-visor in CyberTech’s camera blind spot.',
    };
  }
  if (npcId === 'kabir') {
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Steaming Wok Sanctuary',
        detail: 'Rain makes everyone crave hot garlic broth—Kabir’s stall is glowing with warm chatter.',
      };
    }
    if (weather === 'Heatwave') {
      return {
        label: 'Midnight Spice & Lime',
        detail: 'Serving chilled kokum-mint coolers alongside charred skewers to beat the heat.',
      };
    }
    return {
      label: 'Night Bazaar Rhythm',
      detail: 'Wok flame roaring high—Kabir is in peak philosophical chef-fixer flow.',
    };
  }
  if (npcId === 'maya') {
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Blade-Runner Rain Shoot',
        detail: 'Obsessed with wet asphalt neon reflections—Maya is bursting with directorial hype!',
      };
    }
    if (isEvening || isLateNight) {
      return {
        label: 'Midnight Premiere Mode',
        detail: 'Mixing synthwave tracks and framing street chases like an indie festival winner.',
      };
    }
    return {
      label: 'Golden-Hour Edit',
      detail: 'Scouting locations and hunting the next unforgettable Hack City character.',
    };
  }
  if (npcId === 'devika') {
    if (weather === 'Heatwave') {
      return {
        label: 'Champagne Terrace Breeze',
        detail: 'Unbothered by the humidity—Devika holds court by the ocean breeze with icy poise.',
      };
    }
    if (isLateNight) {
      return {
        label: 'After-Hours Broker',
        detail: 'Quiet oceanfront deals—Devika speaks plainly once the tourist crowd clears out.',
      };
    }
    return {
      label: 'Resort VIP Poise',
      detail: 'Weighing every favor like a chessboard move along East Bay’s neon promenade.',
    };
  }
  if (npcId === 'tariq') {
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Smuggler’s Squall',
        detail: 'Choppy harbor swells hide coastal runs—Captain Tariq is completely in his element.',
      };
    }
    if (isDawn) {
      return {
        label: 'First-Light Tide Check',
        detail: 'Inspecting mooring ropes and brewing strong cardamom tea by the harbor lantern.',
      };
    }
    return {
      label: 'Pier 9 Watch',
      detail: 'Quiet, watchful sea-dog reading every distant boat light on the southern horizon.',
    };
  }
  if (npcId === 'sid') {
    if (isDawn) {
      return {
        label: 'Morning Chai Commute',
        detail: 'Ironed shirt, fresh lanyard, grabbing filter coffee before the 9:00 AM Apex standup.',
      };
    }
    if (isEvening) {
      return {
        label: '5:30 PM Freedom Mode',
        detail: 'Laptop closed, tie loosened—Sid is celebrating surviving another Hack City workday.',
      };
    }
    if (weather === 'Heavy Neon Rain') {
      return {
        label: 'Rainy Overtime Shift',
        detail: 'Stuck under the Apex Courtyard awning waiting for traffic to clear while sipping hot chai.',
      };
    }
    return {
      label: 'Late Audit Sprint',
      detail: 'Crunching Q4 invoices at his dual-monitor desk and praying Excel doesn’t crash.',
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
  // New character web connecting all 12 Hack City residents
  [getNpcPairKey('rohan', 'zoya')]: { affinity: 64, lastTopic: 'Cousin banter & VIP guest lists' },
  [getNpcPairKey('rohan', 'devika')]: { affinity: 44, lastTopic: 'High-roller rivalries & resort tables' },
  [getNpcPairKey('rohan', 'marcus')]: { affinity: -30, lastTopic: 'Unannounced casino floor audits' },
  [getNpcPairKey('rohan', 'kabir')]: { affinity: 68, lastTopic: 'Midnight VIP banquet catering' },
  [getNpcPairKey('rohan', 'maya')]: { affinity: 58, lastTopic: 'Neon lounge DJ bookings' },
  [getNpcPairKey('rohan', 'nisha')]: { affinity: 32, lastTopic: 'Casino table encryption checks' },
  [getNpcPairKey('nisha', 'aarav')]: { affinity: 82, lastTopic: 'Custom mini-drone flight code' },
  [getNpcPairKey('nisha', 'marcus')]: { affinity: 46, lastTopic: 'Anonymous encrypted whistleblower drops' },
  [getNpcPairKey('nisha', 'kabir')]: { affinity: 70, lastTopic: '3 AM garlic noodle fuel bowls' },
  [getNpcPairKey('nisha', 'meera')]: { affinity: 54, lastTopic: 'Lectures on sleep deprivation' },
  [getNpcPairKey('nisha', 'devika')]: { affinity: 28, lastTopic: 'Offshore ledger decryption fees' },
  [getNpcPairKey('nisha', 'maya')]: { affinity: 66, lastTopic: 'Holographic cinema projection rigs' },
  [getNpcPairKey('kabir', 'elena')]: { affinity: 76, lastTopic: 'Trading spice blends for midnight roast' },
  [getNpcPairKey('kabir', 'meera')]: { affinity: 80, lastTopic: 'Hot soup deliveries for ER nurses' },
  [getNpcPairKey('kabir', 'zoya')]: { affinity: 78, lastTopic: 'Extra-spicy midnight street momos' },
  [getNpcPairKey('kabir', 'aarav')]: { affinity: 74, lastTopic: 'Free chili-free noodles for Chintu' },
  [getNpcPairKey('kabir', 'tariq')]: { affinity: 72, lastTopic: 'Fresh pre-dawn harbor catch & spices' },
  [getNpcPairKey('maya', 'zoya')]: { affinity: 84, lastTopic: 'Viral midnight neon street reels' },
  [getNpcPairKey('maya', 'aarav')]: { affinity: 78, lastTopic: 'Drone cinematography lessons' },
  [getNpcPairKey('maya', 'elena')]: { affinity: 64, lastTopic: 'Midnight synth playlists at the café' },
  [getNpcPairKey('maya', 'devika')]: { affinity: 52, lastTopic: 'East Bay sunset gala premiere' },
  [getNpcPairKey('devika', 'marco')]: { affinity: 18, lastTopic: 'Stubborn sibling feud over garage debt' },
  [getNpcPairKey('devika', 'tariq')]: { affinity: 56, lastTopic: 'Discreet oceanfront yacht charters' },
  [getNpcPairKey('devika', 'marcus')]: { affinity: -24, lastTopic: 'Slippery high-society alibis' },
  [getNpcPairKey('devika', 'zoya')]: { affinity: 48, lastTopic: 'Crashing VIP Marina yacht decks' },
  [getNpcPairKey('tariq', 'marco')]: { affinity: 62, lastTopic: 'Twin-turbo marine engines & harbor lore' },
  [getNpcPairKey('tariq', 'marcus')]: { affinity: -35, lastTopic: 'Pier 9 customs inspections' },
  [getNpcPairKey('tariq', 'meera')]: { affinity: 58, lastTopic: 'Patching up injured dockworkers' },
  [getNpcPairKey('tariq', 'aarav')]: { affinity: 60, lastTopic: 'Teaching sea knots & pier signals' },
  [getNpcPairKey('sid', 'kabir')]: { affinity: 76, lastTopic: 'Daily 1 PM spicy garlic-noodle lunch breaks' },
  [getNpcPairKey('sid', 'elena')]: { affinity: 72, lastTopic: 'Morning double-shot iced filter coffee lifeline' },
  [getNpcPairKey('sid', 'meera')]: { affinity: 64, lastTopic: 'Reminding Sid to fix his posture & sleep before 1 AM' },
  [getNpcPairKey('sid', 'nisha')]: { affinity: 52, lastTopic: 'Matching Apex Financial offshore logs with CyberTech' },
  [getNpcPairKey('sid', 'marco')]: { affinity: 58, lastTopic: 'Discount tune-up on Sid’s everyday commuter hatchback' },
  [getNpcPairKey('sid', 'devika')]: { affinity: 38, lastTopic: 'Processing East Bay charity gala VIP invoices' },
  [getNpcPairKey('sid', 'zoya')]: { affinity: 62, lastTopic: 'Zoya teasing Sid about his corporate tie on Friday nights' },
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
  apex_office: { label: "Apex Corp Office (Sid's Desk)", x: 3295, y: 185 },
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
    if (npcId === 'rohan') {
      return 'Storm just broke outside—nothing packs Starlight Casino’s high-roller tables faster than neon rain!';
    }
    if (npcId === 'nisha') {
      return 'Rain interference just knocked CyberTech’s facial-rec drones down 40%—my favorite weather to hack!';
    }
    if (npcId === 'kabir') {
      return 'Arre, baarish! Crank up the wok flame—nothing beats sizzling garlic noodles while neon rain pours!';
    }
    if (npcId === 'maya') {
      return 'OH YES!! Rain on neon asphalt—grab the 35mm lens, Hack City just turned into pure cinema!';
    }
    if (npcId === 'devika') {
      return 'A sudden squall over East Bay—splendid, the gossiping tourists just cleared off my promenade.';
    }
    if (npcId === 'tariq') {
      return 'Squall blowing in off the bay! Check your moorings—rough rain hides a smuggler’s wake better than shadows.';
    }
    if (npcId === 'sid') {
      return 'Arre yaar, heavy rain right before commute time?! Good thing my Apex Courtyard desk has a glass roof—grab a hot chai!';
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
    if (npcId === 'rohan') {
      return 'Heatwave rolling down Casino Row—sweaty players telegraph their bluffs twice as fast at my tables.';
    }
    if (npcId === 'nisha') {
      return 'Ambient heat spike! Server racks are throttling across CyberTech—even my deck fan is screaming.';
    }
    if (npcId === 'kabir') {
      return 'Oho, steamy night! Handing out chilled lime-mint coolers with every skewer—don’t melt on me, dost!';
    }
    if (npcId === 'maya') {
      return 'Heat shimmer over the neon asphalt! That haze gives every streetlight a dreamy retro-film halo!';
    }
    if (npcId === 'devika') {
      return 'Good heavens, this midnight heatwave—thankfully East Bay’s ocean breeze and chilled champagne never fail.';
    }
    if (npcId === 'tariq') {
      return 'Dead calm and stifling heat on the docks—that kind of stillness means trouble’s brewing offshore.';
    }
    if (npcId === 'sid') {
      return 'Uff, this heatwave in a full office shirt and tie—somebody crank the Apex Corp AC to 18 degrees right now!';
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
  if (npcId === 'rohan') {
    return 'Clear velvet sky over Starlight Casino—the rooftop VIP lounge is officially open for high rollers.';
  }
  if (npcId === 'nisha') {
    return 'Skies cleared—bad news, CyberTech’s rooftop optics are back at 100% range. Stay under the awnings.';
  }
  if (npcId === 'kabir') {
    return 'Crisp night breeze over the Night Market! Best weather to sit by the lanterns and share stories.';
  }
  if (npcId === 'maya') {
    return 'Crystal-clear skyline! Launching the rooftop projector at Sunset Cinema—tonight’s vibe is electric!';
  }
  if (npcId === 'devika') {
    return 'Starlight over a calm bay—this is the exact kind of night fortunes quietly change hands.';
  }
  if (npcId === 'tariq') {
    return 'Clear horizon and steady stars—you can spot a patrol cutter three miles off Pier 9 tonight.';
  }
  if (npcId === 'sid') {
    return 'Ahh, clear cool breeze at last! Perfect weather to close Excel, loosen my tie, and take a slow walk past Skyline Boulevard.';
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

  const npcs = {} as Record<NpcId, import('../types/simulation').NpcRuntimeState>;
  for (const id of NPC_ORDER) {
    const profile = NPC_PROFILES[id];
    npcs[id] = {
      id,
      trust: profile.initialTrust,
      emotion: profile.initialEmotion,
      memories: [],
      secretUnlocked: false,
      lastTrustDelta: null,
      activeGoal: DEFAULT_NPC_GOALS[id],
      personalGoal: { ...INITIAL_PERSONAL_GOALS[id] },
      messages: [
        {
          id: `init-${id}`,
          sender: 'npc',
          text: profile.openingLine,
          cityTime,
          createdAt: now,
          emotion: profile.initialEmotion,
        },
      ],
    };
  }

  return {
    world: initialWorld,
    activeNpcId: 'marco',
    clues: [],
    phoneMessages: createInitialPhoneMessages(cityTime, now),
    activeCompanionId: null,
    npcs,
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
      'You know Dr. Meera at the clinic or Nisha Didi at CyberTech HQ? Stay safe out here!'
    );
    return prompts.slice(0, 3);
  }

  if (npcId === 'rohan') {
    return [
      !secretUnlocked
        ? 'Your cousin Zoya says you read every bluff on Casino Row—anyone trying to wash heist bills at Starlight tonight?'
        : 'Give me the table odds—can you slip me a lucky chip cut before I head to the docks?',
      'Respect the house, Ace—what is your real angle with Devika over at East Bay Resort?',
      'Heard someone confused you with Viper Rohan Khanna tonight—how bad is the heat on Casino Row?',
    ];
  }

  if (npcId === 'nisha') {
    return [
      !secretUnlocked
        ? 'No corporate badges here, Nisha—Aarav said you are the best netrunner in Hack City. What did you intercept on VCPD’s grid?'
        : 'Can you jam VCPD’s traffic scanners for me right now so I can slip past patrols?',
      'Tell me honestly—what is CyberTech HQ really hiding behind that shiny glass tower?',
      'Are you still feeding encrypted leaks to Inspector Arjun on the rooftop?',
    ];
  }

  if (npcId === 'kabir') {
    return [
      !secretUnlocked
        ? 'Smells incredible, Kabir! Pour me a hot bowl of your midnight noodles—who ordered that suspicious banquet tonight?'
        : 'Got a sizzling midnight wok feast ready? I need health and stamina before my next run!',
      'How are Dr. Meera and Ananya holding up with all these sirens tearing down the strip?',
      'Word is Harbor Syndicate toughs are pressuring Night Market stalls—need someone to push back?',
    ];
  }

  if (npcId === 'maya') {
    return [
      !secretUnlocked
        ? 'Love your midnight neon aesthetic, Maya! Did your 35mm camera catch tonight’s bank heist getaway car?'
        : 'Drop a viral Sunset Cinema reel of our run tonight—let’s get Hack City talking!',
      'How did you and Zoya team up for these wild midnight street shoots?',
      'Have you seen Aarav’s mini-drone footage over the strip? You two could win a festival.',
    ];
  }

  if (npcId === 'devika') {
    return [
      !secretUnlocked
        ? 'Champagne tastes sharp tonight, Devika. Between strategists—whose yacht is actually docked for the Pier 9 getaway?'
        : 'Share your VIP heist dossier and retainer—I am ready to move on East Bay.',
      'Be honest—do you actually stay mad at your brother Vikram, or are you quietly protecting his garage?',
      'How do you keep Rohan Ace and Captain Tariq both answering your midnight calls?',
    ];
  }

  if (npcId === 'tariq') {
    return [
      !secretUnlocked
        ? 'Respect to the sea code, Captain—I am no cop. What is really pulling into Harbor Pier 9 at 02:30 AM?'
        : 'Fire a coastal harbor flare for me, Captain—I need VCPD eyes off my back!',
      'Vikram at Neon Docks Garage speaks highly of you—how long have you two run these waters?',
      'Rough night out on the bay—how do you stay two steps ahead of Inspector Arjun’s patrols?',
    ];
  }

  if (npcId === 'sid') {
    return [
      !secretUnlocked
        ? 'Take a five-minute chai break, Sid! What is that $4.2M flagged Pier 9 wire on your office monitor?'
        : 'Can you push through a clean Apex Corp expense reimbursement voucher & hot chai for me?',
      'Love your Apex Corp Office Courtyard setup—how do you survive 9-to-5 spreadsheets in Hack City?',
      'Kabir at Night Market says you missed lunch today—want me to help you close out your Q4 audit?',
    ];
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
