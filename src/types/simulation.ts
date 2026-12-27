export type NpcId =
  | 'marco'
  | 'elena'
  | 'marcus'
  | 'meera'
  | 'aarav'
  | 'zoya'
  | 'rohan'
  | 'nisha'
  | 'kabir'
  | 'maya'
  | 'devika'
  | 'tariq'
  | 'sid';

export type WeatherOption = 'Heavy Neon Rain' | 'Clear Night' | 'Heatwave';

export type CityEventOption =
  | 'Downtown Bank Heist in Progress'
  | 'Police Checkpoint Lockdown'
  | 'Quiet Night';

export type NpcEmotion = 'Neutral' | 'Friendly' | 'Suspicious' | 'Angry' | 'Panicked';

export interface WorldState {
  /** Minutes elapsed since midnight (0 - 1439). Default 105 -> 01:45 AM */
  clockMinutes: number;
  clockRunning: boolean;
  weather: WeatherOption;
  autoWeather?: boolean;
  lastWeatherChange?: {
    from: WeatherOption;
    to: WeatherOption;
    cityTime: string;
    changedAt: number;
    automatic: boolean;
  } | null;
  cityEvent: CityEventOption;
}

export interface MemoryFact {
  id: string;
  fact: string;
  cityTime: string;
  emotionAtTime: NpcEmotion;
  createdAt: number;
}

export type SpeechLang = 'en-US' | 'hi-IN';

export type SpeechInputLang = 'auto' | SpeechLang;

export interface ChatMessage {
  id: string;
  sender: 'player' | 'npc' | 'system';
  speakerNpcId?: NpcId;
  text: string;
  cityTime: string;
  createdAt: number;
  lang?: SpeechLang;
  emotion?: NpcEmotion;
  trustDelta?: number;
  memoryAdded?: string | null;
  clueUnlocked?: string | null;
  contradictionCaught?: string | null;
  questOffered?: string | null;
  actionTag?: {
    kind:
      | 'bribe'
      | 'gift'
      | 'clue'
      | 'bribe_accepted'
      | 'bribe_rejected'
      | 'confrontation'
      | 'group_chat'
      | 'goal_helped'
      | 'goal_sabotaged';
    label: string;
  } | null;
}

export interface SharedClue {
  id: string;
  sourceNpcId: NpcId;
  sourceNpcName: string;
  title: string;
  detail: string;
  cityTime: string;
  discoveredAt: number;
}

export type PersonalGoalStatus = 'active' | 'helped' | 'sabotaged';

export interface NpcPersonalGoal {
  title: string;
  secretAgenda: string;
  helpReward: string;
  sabotageConsequence: string;
  progress: number; // 0-100
  status: PersonalGoalStatus;
}

export interface CompanionSkillProfile {
  npcId: NpcId;
  skillName: string;
  passiveDesc: string;
  activeLabel: string;
  activeDesc: string;
  cooldownSeconds: number;
  requiredTrust: number;
}

export interface PhoneQuickReply {
  label: string;
  prompt: string;
  trustEffect?: number;
}

export interface PhoneMessage {
  id: string;
  fromNpcId: NpcId;
  fromNpcName: string;
  text: string;
  category: 'tip' | 'warning' | 'gossip' | 'lie_caught' | 'goal' | 'companion';
  cityTime: string;
  createdAt: number;
  read: boolean;
  quickReplies?: PhoneQuickReply[];
  repliedWith?: string | null;
}

export interface NpcRuntimeState {
  id: NpcId;
  trust: number;
  emotion: NpcEmotion;
  memories: MemoryFact[];
  longTermSummary?: string;
  messages: ChatMessage[];
  secretUnlocked: boolean;
  lastTrustDelta: number | null;
  activeGoal?: string;
  personalGoal?: NpcPersonalGoal;
  isBluffing?: boolean;
  contradictionsCaught?: number;
}

export interface NpcVoiceProfile {
  pitch: number;
  rate: number;
  label: string;
  preferredGender: 'male' | 'female';
}

export interface NpcProfile {
  id: NpcId;
  name: string;
  shortName: string;
  role: string;
  location: string;
  districtTag: string;
  portraitUrl: string;
  sceneUrl: string;
  accent: 'cyan' | 'amber' | 'magenta' | 'emerald' | 'sky' | 'rose';
  initialTrust: number;
  initialEmotion: NpcEmotion;
  secretTitle: string;
  secretHint: string;
  voice: NpcVoiceProfile;
  openingLine: string;
  traits: string[];
}

export type ZoyaCompanionAction =
  | 'zoya_follow'
  | 'zoya_stay'
  | 'zoya_distract_cops'
  | 'zoya_chai_heal'
  | 'zoya_dance';

export type NpcWorldAction =
  | 'tune_banshee'
  | 'espresso_boost'
  | 'pier9_sting'
  | 'medkit_boost'
  | 'drone_scan'
  | 'buy_nitro_armor'
  | 'buy_bribe_pass'
  | 'respray_cooldown'
  | 'casino_lucky_payout'
  | 'netrunner_jam_cops'
  | 'wok_feast_heal'
  | 'cinema_hype_reel'
  | 'vip_heist_dossier'
  | 'harbor_smuggler_flare'
  | 'office_tax_refund'
  | ZoyaCompanionAction
  | null;

export interface WorldEffectsState {
  bansheeTuned: boolean;
  bansheeNitroArmor?: boolean;
  espressoBoostUntil: number;
  pier9StingActive: boolean;
  pier9Arrested: boolean;
}

export interface StreetRumor {
  id: string;
  fromNpcId: NpcId;
  fromNpcName: string;
  summary: string;
  sentiment: 'positive' | 'hostile';
  cityTime: string;
  createdAt: number;
}

export interface PlayerClaim {
  id: string;
  toldToNpcId: NpcId;
  toldToNpcName: string;
  claim: string;
  cityTime: string;
  createdAt: number;
}

export type SpatialObservationType =
  | 'speeding'
  | 'crash'
  | 'car_hit_npc'
  | 'vehicle_arrival'
  | 'sunset_visit'
  | 'midnight_visit';

export interface WorldObservationEvent {
  id: string;
  type: SpatialObservationType;
  npcId: NpcId;
  summary: string;
  cityTime: string;
  createdAt: number;
}

export type QuestLandmarkId =
  | 'downtown_bank'
  | 'neon_garage'
  | 'midnight_cafe'
  | 'rooftop_overlook'
  | 'pier9'
  | 'marina_lounge'
  | 'mercy_clinic'
  | 'palm_arcade'
  | 'starlight_casino'
  | 'cybertech_hq'
  | 'night_market'
  | 'sunset_cinema'
  | 'mega_mall'
  | 'east_bay_resort'
  | 'hcpd_hq'
  | 'skyline_heights'
  | 'apex_office';

export interface SideQuestOffer {
  title: string;
  objectiveText: string;
  targetLandmark: QuestLandmarkId;
  rewardSummary: string;
}

export interface SideQuest extends SideQuestOffer {
  job?: {kind:'cargo'|'relay'|'runner'|'sedan'; stops:{x:number;y:number;label:string}[]};
  id: string;
  giverNpcId: NpcId;
  giverNpcName: string;
  targetX: number;
  targetY: number;
  targetLabel: string;
  status: 'active' | 'completed' | 'failed';
  questType?: 'errand' | 'street_race' | 'getaway' | 'finale';
  timeLimitSeconds?: number;
  expiresAt?: number;
  heatOnStart?: number;
  bonusCredits?: number;
  cityTime: string;
  createdAt: number;
}

export interface NpcBanterEvent {
  id: string;
  fromNpcId: NpcId;
  fromNpcName: string;
  toNpcId: NpcId;
  toNpcName: string;
  topic: string;
  lineA: string;
  lineB: string;
  lineC?: string;
  kind?: 'radio' | 'face_to_face';
  locationLabel?: string;
  transferredMemory?: string | null;
  contradictionExposed?: string | null;
  cityTime: string;
  createdAt: number;
}

export interface NpcRelationshipEntry {
  affinity: number; // -100 (hostile) to +100 (deep ally)
  lastMetAt?: number;
  lastTopic?: string;
}

export type InventoryItemId =
  | 'neon_espresso'
  | 'turbo_spark_plug'
  | 'arcade_vip_pass'
  | 'encrypted_scanner'
  | 'trauma_medkit';

export interface InventoryItem {
  id: InventoryItemId;
  name: string;
  description: string;
  quantity: number;
  category: 'drink' | 'tech' | 'part' | 'pass' | 'medical';
}

export interface CityNewsItem {
  id: string;
  category: 'BREAKING' | 'QUEST' | 'REPUTATION' | 'ACTION' | 'STREET';
  headline: string;
  cityTime: string;
  createdAt: number;
}

export type PlayerSpecialAction =
  | {
      type: 'bribe_credits';
      creditsOffered: number;
    }
  | {
      type: 'gift_item';
      itemId: InventoryItemId;
      itemName: string;
      itemDescription: string;
    }
  | {
      type: 'present_clue';
      clueId: string;
      clueTitle: string;
      clueDetail: string;
      clueSourceNpcName: string;
    };

export interface PlayerState {
  health: number;
  stamina: number;
  credits: number;
  medicalKits: number;
  policeBribePasses?: number;
  inventory?: InventoryItem[];
  staminaSurgeUntil: number;
  wantedLevel: number;
  wantedReason: string | null;
  lockupUntil: number;
  bailCost: number;
}

export interface SimulationState {
  world: WorldState;
  activeNpcId: NpcId;
  npcs: Record<NpcId, NpcRuntimeState>;
  clues: SharedClue[];
  rumors?: StreetRumor[];
  worldEffects?: WorldEffectsState;
  playerClaims?: PlayerClaim[];
  observations?: WorldObservationEvent[];
  sideQuests?: SideQuest[];
  banterLog?: NpcBanterEvent[];
  npcRelationships?: Record<string, NpcRelationshipEntry>;
  cityReputation?: number;
  player?: PlayerState;
  newsFeed?: CityNewsItem[];
  phoneMessages?: PhoneMessage[];
  activeCompanionId?: NpcId | null;
  totalQuestsCompleted?: number;
  finaleUnlocked?: boolean;
  finaleCompleted?: boolean;
}

export interface NpcChatRequest {
  npcId: NpcId;
  playerMessage: string;
  world: {
    formattedTime: string;
    weather: WeatherOption;
    cityEvent: CityEventOption;
    dayNightPhase?: string;
    recentWeatherChange?: string | null;
  };
  currentTrust: number;
  currentEmotion: NpcEmotion;
  secretUnlocked: boolean;
  contradictionsCaught?: number;
  memories: string[];
  longTermSummary?: string;
  recentHistory: Array<{ sender: 'player' | 'npc'; text: string }>;
  knownClues: Array<{ sourceNpcName: string; title: string; detail: string }>;
  streetRumors?: string[];
  playerVehicleName?: string | null;
  worldEffects?: WorldEffectsState;
  activeGoal?: string;
  cityReputation?: number;
  playerClaimsAcrossCity?: Array<{
    toldToNpcName: string;
    claim: string;
    cityTime: string;
  }>;
  recentObservations?: string[];
  recentBanter?: string[];
  activeSideQuests?: Array<{
    giverNpcName: string;
    title: string;
    status: 'active' | 'completed' | 'failed';
  }>;
  npcRelationships?: Array<{
    otherNpcName: string;
    affinity: number;
    status: string;
  }>;
  nearbyNpcContext?: {
    otherNpcName: string;
    recentTopic: string;
    lastLines: string;
    wasInterrupted: boolean;
  } | null;
  personalGoal?: NpcPersonalGoal;
  dynamicMoodNote?: string;
  specialAction?: PlayerSpecialAction | null;
}

export interface NpcChatResponse {
  reply: string;
  replyLang: SpeechLang;
  emotion: NpcEmotion;
  trustChange: number;
  newMemoryFact: string | null;
  discoveredClue: {
    title: string;
    detail: string;
  } | null;
  secretRevealed: boolean;
  worldAction?: NpcWorldAction;
  rumorSpread?: string | null;
  isBluffing?: boolean;
  contradictionDetected?: string | null;
  playerClaimExtracted?: string | null;
  updatedGoal?: string | null;
  goalProgressDelta?: number;
  goalVerdict?: 'none' | 'helped' | 'sabotaged';
  reputationDelta?: number;
  sideQuestOffer?: SideQuestOffer | null;
  updatedLongTermSummary?: string | null;
  bribeAccepted?: boolean;
}

export interface GroupChatRequest {
  primaryNpcId: NpcId;
  partnerNpcId: NpcId;
  playerMessage: string;
  world: {
    formattedTime: string;
    weather: WeatherOption;
    cityEvent: CityEventOption;
    dayNightPhase?: string;
    recentWeatherChange?: string | null;
  };
  cityReputation: number;
  pairAffinity: number;
  primaryState: {
    trust: number;
    emotion: NpcEmotion;
    memories: string[];
    claimsTold: string[];
    personalGoalTitle?: string;
  };
  partnerState: {
    trust: number;
    emotion: NpcEmotion;
    memories: string[];
    claimsTold: string[];
    personalGoalTitle?: string;
  };
  recentHistory: Array<{ sender: string; text: string }>;
  knownClues: Array<{ sourceNpcName: string; title: string; detail: string }>;
}

export interface GroupChatResponse {
  replyA: string;
  replyB: string;
  replyLang: SpeechLang;
  emotionA: NpcEmotion;
  emotionB: NpcEmotion;
  trustChangeA: number;
  trustChangeB: number;
  pairAffinityDelta: number;
  lieExposed: string | null;
  newMemoryForA: string | null;
  newMemoryForB: string | null;
  reputationDelta: number;
}

export interface AutonomousBanterRequest {
  fromNpcId: NpcId;
  toNpcId: NpcId;
  world: {
    formattedTime: string;
    weather: WeatherOption;
    cityEvent: CityEventOption;
    dayNightPhase?: string;
  };
  cityReputation: number;
  fromTrust: number;
  toTrust: number;
  recentRumors: string[];
  recentObservations: string[];
  knownClues: string[];
}

export interface AutonomousBanterResponse {
  topic: string;
  lineA: string;
  lineB: string;
}

export interface NpcLiveEncounterRequest {
  npcAId: NpcId;
  npcBId: NpcId;
  locationLabel: string;
  playerNearby: boolean;
  preferredLang?: SpeechLang;
  world: {
    formattedTime: string;
    weather: WeatherOption;
    cityEvent: CityEventOption;
    dayNightPhase?: string;
  };
  pairAffinity: number;
  cityReputation: number;
  playerWantedLevel: number;
  npcAState: {
    trust: number;
    emotion: NpcEmotion;
    memories: string[];
    activeGoal: string;
    claimsToldByPlayer?: string[];
  };
  npcBState: {
    trust: number;
    emotion: NpcEmotion;
    memories: string[];
    activeGoal: string;
    claimsToldByPlayer?: string[];
  };
  recentRumors: string[];
  recentObservations: string[];
  knownClues: string[];
}

export interface NpcLiveEncounterResponse {
  topic: string;
  lineA: string;
  lineB: string;
  lineC: string;
  sharedMemoryForA: string | null;
  sharedMemoryForB: string | null;
  contradictionExposed: string | null;
  emotionA: NpcEmotion;
  emotionB: NpcEmotion;
  trustShiftForA: number;
  trustShiftForB: number;
  affinityDelta: number;
}

export interface VoiceMemoryExtractRequest {
  npcId: NpcId;
  playerText: string;
  npcText: string;
  world: {
    formattedTime: string;
    weather: WeatherOption;
    cityEvent: CityEventOption;
  };
  currentTrust: number;
  currentEmotion: NpcEmotion;
  secretUnlocked: boolean;
  memories: string[];
  longTermSummary?: string;
}

export interface VoiceMemoryExtractResponse {
  emotion: NpcEmotion;
  trustChange: number;
  newMemoryFact: string | null;
  discoveredClue: {
    title: string;
    detail: string;
  } | null;
  secretRevealed: boolean;
  worldAction: NpcWorldAction;
  rumorSpread: string | null;
}

export type ChronicleOutcome = 'vault_victory' | 'busted_five_stars';

export interface ChronicleRequest {
  outcome: ChronicleOutcome;
  credits: number;
  cityReputation: number;
  questsCompleted: number;
  completedQuestTitles: string[];
  cluesUncovered: string[];
  pier9Arrested: boolean;
  wantedLevelAtEnd: number;
  cityTime: string;
  weather: WeatherOption;
  npcStandings: Array<{
    id: NpcId;
    name: string;
    role: string;
    trust: number;
    emotion: NpcEmotion;
    secretUnlocked: boolean;
    topMemory: string | null;
  }>;
  recentRumors: string[];
}

export interface ChronicleEdition {
  editionTag: string;
  headline: string;
  subheadline: string;
  cityVerdictTitle: string;
  leadStory: string[];
  epilogueQuote: string;
  quoteSpeaker: string;
  quoteRole: string;
  npcFates: Array<{
    npcName: string;
    role: string;
    verdict: string;
  }>;
}
