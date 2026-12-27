import {planJob} from './fieldJobs';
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
  ...([
    ['delivery-ice','meera','Parcel: Cold-chain vaccine','mercy_clinic'],
    ['delivery-optics','maya','Parcel: Anamorphic lens','sunset_cinema'],
    ['delivery-ecu','marco','Parcel: Racing ECU','neon_garage'],
    ['delivery-spice','kabir','Parcel: Saffron order','night_market'],
    ['chase-coupe','marcus','Pursuit: Casino wheelman','starlight_casino'],
    ['chase-pickpocket','zoya','Manhunt: Arcade pickpocket','palm_arcade'],
    ['chase-forger','devika','Manhunt: Bond forger','downtown_bank'],
    ['relay-signal','aarav','Triangulate the pirate signal','cybertech_hq'],
    ['relay-docks','tariq','Coast radio calibration','marina_lounge'],
    ['relay-patrol','marcus','Night patrol check-in','hcpd_hq'],
  ] as const).map(([key,giverNpcId,title,targetLandmark]):AutoQuestTemplate=>({
    key,giverNpcId,title,targetLandmark,objectiveText:title,speechLine:title,
    rewardSummary:'+260₡ Dispatch',bonusCredits:260,timeLimitSeconds:110,questType:'street_race'
  })),
  // ENHANCED PARCEL DELIVERIES (Bike/Car recommended — clearly states parcel & destination)
  {
    key: 'delivery-medical-serum',
    giverNpcId: 'elena',
    title: 'Parcel: Cryo Medical Serum Box',
    objectiveText: 'Take a fast bike or car! Deliver the sealed Cryo Medical Serum parcel safely to Cybertech HQ within 70s.',
    targetLandmark: 'cybertech_hq',
    rewardSummary: '+230₡ Courier Bonus & +12 Ananya Trust',
    speechLine: 'Urgent parcel! Grab a bike or car and rush this Cryo Medical Serum box straight to Cybertech HQ in 70 seconds!',
    questType: 'street_race',
    timeLimitSeconds: 70,
    bonusCredits: 230,
  },
  {
    key: 'delivery-encrypted-ssd',
    giverNpcId: 'marco',
    title: 'Parcel: Encrypted SSD Pelican Case',
    objectiveText: 'Hop on a bike or car! Deliver the armored Encrypted SSD parcel to Starlight Casino before the 75s timer ends.',
    targetLandmark: 'starlight_casino',
    rewardSummary: '+245₡ Delivery Bonus & +12 Vikram Trust',
    speechLine: 'Got a hot hardware parcel—deliver this armored SSD case by bike or car to Starlight Casino in 75 seconds!',
    questType: 'street_race',
    timeLimitSeconds: 75,
    bonusCredits: 245,
  },
  {
    key: 'delivery-hot-food-express',
    giverNpcId: 'zoya',
    title: 'Parcel: Late-Night Biryani Tiffin',
    objectiveText: 'Use a nimble bike! Rush the insulated hot Biryani parcel to Skyline Financial Heights within 65s.',
    targetLandmark: 'skyline_heights',
    rewardSummary: '+190₡ Express Tip & +12 Zoya Trust',
    speechLine: 'Babe, urgent food delivery! Zip this hot Biryani parcel to Skyline Financial Heights on a bike in 65s!',
    questType: 'street_race',
    timeLimitSeconds: 65,
    bonusCredits: 190,
  },
  {
    key: 'delivery-drone-battery',
    giverNpcId: 'aarav',
    title: 'Parcel: Prototype Drone Battery Crate',
    objectiveText: 'Grab a bike or car! Deliver the glowing Prototype Drone Battery parcel to Sunset Cinema within 60s.',
    targetLandmark: 'sunset_cinema',
    rewardSummary: '+205₡ Courier Bonus & +12 Aarav Trust',
    speechLine: 'Bhaiya, my drone battery parcel needs express drop-off at Sunset Cinema—take a fast bike, 60 seconds!',
    questType: 'street_race',
    timeLimitSeconds: 60,
    bonusCredits: 205,
  },
  // CRIMINAL CHASES, PICKPOCKETS & HIGH-SPEED CAR PURSUITS
  {
    key: 'chase-getaway-sedan',
    giverNpcId: 'marcus',
    title: 'Pursuit: Intercept Getaway Sedan',
    objectiveText: 'Car chase active! Track the fleeing suspect vehicle toward Harbor Pier 9 and cut them off within 75s.',
    targetLandmark: 'pier9',
    rewardSummary: '+280₡ Capture Bounty & +14 Arjun Trust',
    speechLine: 'Suspect bolted in a dark sedan! Get in a fast car or bike and intercept them at Harbor Pier 9 within 75s!',
    questType: 'getaway',
    timeLimitSeconds: 75,
    heatOnStart: 1,
    bonusCredits: 280,
  },
  {
    key: 'chase-black-market-runner',
    giverNpcId: 'marcus',
    title: 'Manhunt: Catch Street Smuggler',
    objectiveText: 'High-speed pursuit! Chase down the fleeing smuggler heading to East Bay Resort before the 80s clock expires.',
    targetLandmark: 'east_bay_resort',
    rewardSummary: '+295₡ Bounty Bonus & +14 Arjun Trust',
    speechLine: 'Smuggler spotted running contraband! Hunt them down toward East Bay Resort in under 80 seconds!',
    questType: 'getaway',
    timeLimitSeconds: 80,
    heatOnStart: 2,
    bonusCredits: 295,
  },
  {
    key: 'chase-stolen-blueprint',
    giverNpcId: 'elena',
    title: 'Chase: Recover Stolen Blueprint Case',
    objectiveText: 'A rival courier snatched the blueprints! Race to HCPD Central HQ in under 70s to intercept the drop.',
    targetLandmark: 'hcpd_hq',
    rewardSummary: '+265₡ Recovery Bonus & +12 Ananya Trust',
    speechLine: 'Someone stole the blueprint briefcase! Take a bike or car and intercept them at HCPD Central HQ in 70s!',
    questType: 'getaway',
    timeLimitSeconds: 70,
    heatOnStart: 1,
    bonusCredits: 265,
  },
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
    objectiveText: 'HCPD spotted our parts drop! Evade police heat and reach Harbor Pier 9 within 70 seconds.',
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
    objectiveText: 'High-heat courier dash! Evade HCPD patrols and reach Starlight Casino within 85 seconds.',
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
    objectiveText: 'Rush the bank heist telemetry to HCPD Central HQ in under 70 seconds while dodging hostile patrols!',
    targetLandmark: 'hcpd_hq',
    rewardSummary: '+250₡ Tactical Bonus & +12 Arjun Trust',
    speechLine: 'Dirty insiders are closing in—get this telemetry to HCPD Central HQ within 70 seconds!',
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
    speechLine: 'Got a hot twin-turbo ECU waiting outside Cybertech HQ—fetch it before HCPD sniffs it out!',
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
    key: 'marcus-hcpd-briefcase',
    giverNpcId: 'marcus',
    title: 'Encrypted Case File Drop',
    objectiveText: 'Drop off an encrypted heist evidence drive at the HCPD Central HQ dead-drop.',
    targetLandmark: 'hcpd_hq',
    rewardSummary: '+120 CR, +12 Arjun Trust & City Rep',
    speechLine: 'I cannot blow my cover—deliver this encrypted case drive to HCPD Central HQ quietly.',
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
  // Rohan "Ace" Kapoor (Starlight Casino Pit Boss)
  {
    key: 'rohan-vip-chips',
    giverNpcId: 'rohan',
    title: 'Starlight High-Roller Chip Run',
    objectiveText: 'Deliver sealed emerald VIP chips to a private suite contact at Skyline Financial Heights.',
    targetLandmark: 'skyline_heights',
    rewardSummary: '+160 CR, +12 Rohan Trust & City Rep',
    speechLine: 'High roller—run these sealed Starlight emerald chips up to Skyline Financial before the table cools!',
    bonusCredits: 160,
  },
  {
    key: 'rohan-resort-ledger',
    giverNpcId: 'rohan',
    title: 'Casino Row Timed Bluff Dash',
    objectiveText: 'Beat the 75s house clock to East Bay Resort before Devika’s courier beats our odds!',
    targetLandmark: 'east_bay_resort',
    rewardSummary: '+230 CR Race Bonus & +12 Rohan Trust',
    speechLine: 'House bet: reach East Bay Resort in 75 seconds flat and I’ll cut you in for 230₡!',
    questType: 'street_race',
    timeLimitSeconds: 75,
    bonusCredits: 230,
  },
  // Nisha Rao (Rogue Netrunner)
  {
    key: 'nisha-signal-relay',
    giverNpcId: 'nisha',
    title: 'Dark-Fiber Relay Bounce',
    objectiveText: 'Plant Nisha’s pocket signal booster near Rooftop Overlook to blind CyberTech drones.',
    targetLandmark: 'rooftop_overlook',
    rewardSummary: '+140 CR, +12 Nisha Trust & City Rep',
    speechLine: 'Need an air-gapped hand—drop my signal booster at Rooftop Overlook before CyberTech rotates keys.',
    bonusCredits: 140,
  },
  {
    key: 'nisha-zero-day-sprint',
    giverNpcId: 'nisha',
    title: 'Zero-Day Packet Sprint',
    objectiveText: 'Race to Palm Arcade Corner in 70 seconds to sync Nisha’s encrypted jump-drive with Aarav’s rig!',
    targetLandmark: 'palm_arcade',
    rewardSummary: '+220 CR Sprint Bonus & +12 Nisha Trust',
    speechLine: 'Firewall window opens for 70 seconds—burn over to Palm Arcade Corner and sync that packet!',
    questType: 'street_race',
    timeLimitSeconds: 70,
    bonusCredits: 220,
  },
  // Kabir "Wok" Verma (Night Market Chef-Fixer)
  {
    key: 'kabir-clinic-broth',
    giverNpcId: 'kabir',
    title: 'Midnight ER Broth Express',
    objectiveText: 'Deliver Kabir’s steaming spiced noodle bowls to Dr. Meera’s night-shift crew at Neon Mercy Clinic.',
    targetLandmark: 'mercy_clinic',
    rewardSummary: '+130 CR, +12 Kabir Trust & City Rep',
    speechLine: 'Dost, Dr. Meera’s nurses haven’t eaten since sundown—rush these hot bowls to Neon Mercy Clinic!',
    bonusCredits: 130,
  },
  {
    key: 'kabir-pier-spices',
    giverNpcId: 'kabir',
    title: 'Harbor Saffron Crate Pickup',
    objectiveText: 'Collect Captain Tariq’s sealed saffron & star-anise crate down at Harbor Pier 9.',
    targetLandmark: 'pier9',
    rewardSummary: '+140 CR, +12 Kabir Trust & City Rep',
    speechLine: 'Captain Tariq held back a crate of rare saffron at Harbor Pier 9—bring it before the rain soaks it!',
    bonusCredits: 140,
  },
  // Maya Lin (Neon Film Director & DJ)
  {
    key: 'maya-neon-tracking',
    giverNpcId: 'maya',
    title: '35mm Neon Stunt Tracking Shot',
    objectiveText: 'Tear across the strip to Marina Lounge in under 75s while Maya captures your neon trail!',
    targetLandmark: 'marina_lounge',
    rewardSummary: '+220 CR Director’s Bonus & +12 Maya Trust',
    speechLine: 'Cameras rolling!! Hit Marina Lounge in 75 seconds—give me pure synthwave cinema gold!',
    questType: 'street_race',
    timeLimitSeconds: 75,
    bonusCredits: 220,
  },
  {
    key: 'maya-vinyl-master',
    giverNpcId: 'maya',
    title: 'Midnight Master Tape Recovery',
    objectiveText: 'Pick up Maya’s analog synth soundtrack reel waiting at Mega Synth Mall.',
    targetLandmark: 'mega_mall',
    rewardSummary: '+135 CR, +12 Maya Trust & City Rep',
    speechLine: 'My midnight DJ master reel is sitting at Mega Synth Mall—snag it before my rooftop set starts!',
    bonusCredits: 135,
  },
  // Devika Malhotra (Resort VIP & Heist Broker)
  {
    key: 'devika-garage-envelopes',
    giverNpcId: 'devika',
    title: 'Discreet Debt Ledger Drop',
    objectiveText: 'Leave Devika’s unsigned debt-clearance envelope at Neon Docks Garage without telling Vikram who paid.',
    targetLandmark: 'neon_garage',
    rewardSummary: '+170 CR Retainer, +12 Devika Trust & Rep',
    speechLine: 'Darling, slip this sealed envelope onto Vikram’s bench at Neon Docks Garage—not a word that it came from me.',
    bonusCredits: 170,
  },
  {
    key: 'devika-bank-vault-recon',
    giverNpcId: 'devika',
    title: 'Champagne Recon at Downtown Bank',
    objectiveText: 'Observe security sightlines around Downtown Bank Plaza for Devika’s offshore syndicate audit.',
    targetLandmark: 'downtown_bank',
    rewardSummary: '+165 CR Retainer & +12 Devika Trust',
    speechLine: 'Take a poised stroll past Downtown Bank Plaza and note how thin HCPD’s perimeter really is.',
    bonusCredits: 165,
  },
  // Captain Tariq Siddiqui (Harbor Smuggler)
  {
    key: 'tariq-lantern-parts',
    giverNpcId: 'tariq',
    title: 'Marine Twin-Turbo Valve Run',
    objectiveText: 'Pick up waterproof marine gaskets Vikram set aside at Neon Docks Garage.',
    targetLandmark: 'neon_garage',
    rewardSummary: '+145 CR, +12 Captain Tariq Trust & Rep',
    speechLine: 'Vikram forged brass marine valves for my hull—fetch them from Neon Docks Garage before the swell rises.',
    bonusCredits: 145,
  },
  {
    key: 'tariq-coastal-smuggler-run',
    giverNpcId: 'tariq',
    title: 'Foghorn Tide-Clock Run',
    objectiveText: 'Beat the 80s coastal tide clock from the docks to East Bay Resort boardwalk!',
    targetLandmark: 'east_bay_resort',
    rewardSummary: '+240 CR Harbor Cut & +12 Tariq Trust',
    speechLine: 'The tide waits for no landlubber—make East Bay Resort in 80 seconds and earn a clean harbor cut!',
    questType: 'street_race',
    timeLimitSeconds: 80,
    bonusCredits: 240,
  },
  // Siddharth "Sid" Sharma (Everyday 9-to-5 Accounts Analyst at Apex Corp Office)
  {
    key: 'sid-filter-chai-run',
    giverNpcId: 'sid',
    title: '4 PM Office Filter-Chai Rescue',
    objectiveText: 'Pick up Sid’s double-shot iced filter coffee & masala chai from Midnight Synth Café before his client call.',
    targetLandmark: 'midnight_cafe',
    rewardSummary: '+140 CR Expense Voucher & +12 Sid Trust',
    speechLine: 'Arre yaar, my boss booked a surprise 4 PM call—could you please grab my filter coffee from Midnight Synth Café?!',
    bonusCredits: 140,
  },
  {
    key: 'sid-audit-binder-pickup',
    giverNpcId: 'sid',
    title: 'Missing Q4 Audit Binder Drop',
    objectiveText: 'Collect Sid’s stamped quarterly ledger from Mega Synth Mall print shop and clear his desk deadline.',
    targetLandmark: 'mega_mall',
    rewardSummary: '+155 CR Consulting Stipend & +12 Sid Trust',
    speechLine: 'Lifesaver! I left my printed Q4 audit folder at Mega Synth Mall copy desk—grab it before HR notices!',
    bonusCredits: 155,
  },
  {
    key: 'sid-commuter-rush-sprint',
    giverNpcId: 'sid',
    title: 'Beat the 5:30 PM Commuter Clock',
    objectiveText: 'Race from the downtown strip back to Apex Corp Office Plaza in 75 seconds to punch Sid’s timecard!',
    targetLandmark: 'apex_office',
    rewardSummary: '+230 CR Overtime Bonus & +12 Sid Trust',
    speechLine: 'Boss says if I punch in one minute late at Apex Corp Office my beach leave gets cancelled—floor it, dost!',
    questType: 'street_race',
    timeLimitSeconds: 75,
    bonusCredits: 230,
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
  jobKind?: NonNullable<SideQuest['job']>['kind'];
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

  // Slight bias toward Bank/HCPD errands during Bank Heist or Checkpoint Lockdown
  if (
    !params.forceTimedAction &&
    params.cityEvent === 'Downtown Bank Heist in Progress' &&
    Math.random() < 0.35
  ) {
    const heistMatches = candidates.filter(
      (t) =>
        t.targetLandmark === 'downtown_bank' ||
        t.targetLandmark === 'hcpd_hq' ||
        t.targetLandmark === 'starlight_casino'
    );
    if (heistMatches.length > 0) candidates = heistMatches;
  }

  if(!params.preferredGiverId && Math.random()<.58){
    const field=candidates.filter(t=>/^(delivery|relay|chase)-/.test(t.key));
    if(field.length)candidates=field;
  }
  if(params.jobKind){
    const pool=AUTO_QUEST_POOL.filter(t=>planJob(t.key,QUEST_LANDMARKS[t.targetLandmark])?.kind===params.jobKind);
    const fresh=pool.filter(t=>!recentTitles.has(t.title));
    candidates=fresh.length?fresh:pool;
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const landmark = QUEST_LANDMARKS[picked.targetLandmark];
  const giverProfile = NPC_PROFILES[picked.giverNpcId];
  const now = Date.now();
  const job=planJob(picked.key,landmark);
  const timeLimitSeconds = job && (job.kind==='cargo'||job.kind==='relay') ? 110 : picked.timeLimitSeconds;
  const objective = job?.kind==='cargo' ? `${picked.title.slice(8)} · Load at ${job.stops[0].label} by car or bike. Stop at ${landmark.label} in the same vehicle to deliver.`
    : job?.kind==='relay' ? `Drive to ${job.stops[0].label}, then ${job.stops[1].label}. Stop and scan each beacon. Finish at ${landmark.label}.`
    : job?.kind==='runner' ? 'Follow the moving beacon. Get within 4 m on foot and detain the runner.'
    : job?.kind==='sedan' ? 'Chase the dark sedan by car or bike. Intercept within 8 m of the moving beacon.'
    : picked.objectiveText;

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
    job,
    objectiveText: `${objective}${weatherFlavor}`,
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
    speechLine: job ? objective : picked.speechLine,
  };
}
