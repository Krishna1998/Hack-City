import {planJob, type Job} from './game/fieldJobs';
import { coastDemo } from './game/coast';
import { normalizePoliceBranding, normalizePoliceBrandingText } from './utils/policeBranding';
import { collisionWantedLevel } from './game/drivingRules';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DirectorConsole, DirectorToolbar, type ConsoleTab } from './components/DirectorConsole';
import { useHackathonDirector } from './hooks/useHackathonDirector';
import { BurnerPhoneModal } from './components/BurnerPhoneModal';
import { ChronicleEndingModal } from './components/ChronicleEndingModal';
import { ControlsIntelModal } from './components/ControlsIntelModal';
import { HackCityWorld } from './components/HackCityWorld';
import { LandingShowcase } from './components/LandingShowcase';
import { NpcSidebar } from './components/NpcSidebar';
import { RightSideDock, type RightDockTab } from './components/RightSideDock';
import { WorldContextBar } from './components/WorldContextBar';
import {
  COMPANION_SKILLS,
  DEFAULT_NPC_GOALS,
  ESPRESSO_BOOST_COST,
  INITIAL_NPC_RELATIONSHIPS,
  INITIAL_PERSONAL_GOALS,
  INITIAL_PLAYER_STATE,
  MAX_MEDICAL_KITS,
  MAX_POLICE_BRIBE_PASSES,
  MAX_WANTED_STARS,
  NITRO_ARMOR_COST,
  NPC_ORDER,
  NPC_PROFILES,
  POLICE_BRIBE_PASS_COST,
  QUEST_LANDMARKS,
  RESPRAY_COOLDOWN_COST,
  STARTER_INVENTORY_ITEMS,
  WEATHER_OPTIONS,
  createInitialPhoneMessages,
  createInitialSimulationState,
  formatCityTime,
  getDynamicNpcMoodShift,
  getMedicalKitPrice,
  getNpcPairKey,
  getRelationshipLabel,
  getWeatherChangeReaction,
} from './data/npcs';
import { generateAutomaticSideQuest } from './game/autoSideQuests';
import { NPC_PLACEMENTS } from './game/cityLayout';
import { parseGraphicsMode, type GraphicsMode, type RenderStats } from './game/renderQuality';
import { computeDayNightTheme } from './game/dayNightTheme';
import {
  playCashEarnedSound,
  playFinaleUnlockSound,
  playMissionCompleteSound,
} from './game/impactAudio';
import { useSpeech } from './hooks/useSpeech';
import { buildApiUrl, isStaticHostWithoutBackend } from './utils/backendUrl';
import { buildOfflineNpcReply, buildOfflineGroupReply } from './utils/localNpcFallback';
import type {
  AutonomousBanterRequest,
  AutonomousBanterResponse,
  ChatMessage,
  ChronicleEdition,
  ChronicleOutcome,
  ChronicleRequest,
  CityEventOption,
  CityNewsItem,
  GroupChatRequest,
  GroupChatResponse,
  InventoryItem,
  MemoryFact,
  NpcBanterEvent,
  NpcChatRequest,
  NpcChatResponse,
  NpcId,
  NpcLiveEncounterRequest,
  NpcLiveEncounterResponse,
  NpcRelationshipEntry,
  NpcRuntimeState,
  NpcWorldAction,
  PhoneMessage,
  PhoneQuickReply,
  PlayerClaim,
  PlayerSpecialAction,
  PlayerState,
  SharedClue,
  SideQuest,
  SimulationState,
  SpatialObservationType,
  SpeechInputLang,
  SpeechLang,
  StreetRumor,
  VoiceMemoryExtractResponse,
  WeatherOption,
  WorldEffectsState,
  WorldObservationEvent,
  ZoyaCompanionAction,
} from './types/simulation';

const STORAGE_KEY = coastDemo ? 'devx_coast_preview' : 'hack_city_npc_sim_v1';
const AUTOSPEAK_STORAGE_KEY = 'hack_city_autospeak_v1';
const SKIP_LANDING_STORAGE_KEY = 'hack_city_skip_landing_v1';
const MAX_MESSAGES_PER_NPC = 40;
const MEMORY_COMPACT_THRESHOLD = 8;
const MEMORY_KEEP_KEY_FACTS = 6;
const BANTER_PROXIMITY_RANGE = 280;
const BANTER_COOLDOWN_MS = 60_000;

function scoreMemoryKeyImportance(mem: MemoryFact, idx: number, total: number): number {
  const lower = mem.fact.toLowerCase();
  let score = (idx / Math.max(1, total)) * 2.5; // slight recency bias
  if (
    /heist|pier 9|banshee|viper|rohan|154\.82|clue|secret|escape|boat/.test(lower)
  ) {
    score += 5;
  }
  if (/contradict|lied|lie|caught|betray|hostile|arrest|struck|hit/.test(lower)) {
    score += 4.5;
  }
  if (/quest|errand|promise|trust|saved|helped|distract|medical/.test(lower)) {
    score += 3;
  }
  if (mem.emotionAtTime === 'Angry' || mem.emotionAtTime === 'Panicked') {
    score += 1.5;
  }
  return score;
}

function mergeMemorySummary(
  existingSummary: string | undefined,
  olderFacts: MemoryFact[]
): string | undefined {
  const parts = [
    existingSummary?.trim() || '',
    ...olderFacts.map((m) => m.fact.trim()).filter(Boolean),
  ].filter(Boolean);
  if (parts.length === 0) return undefined;
  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(part.replace(/\.+$/, ''));
    }
  }
  const joined = deduped.join('; ');
  return joined.length > 420 ? `${joined.slice(0, 417).trim()}...` : joined;
}

function compactNpcMemories(
  memories: MemoryFact[],
  existingSummary?: string,
  aiSummaryOverride?: string | null
): { memories: MemoryFact[]; longTermSummary?: string } {
  const cleanedSummary =
    typeof aiSummaryOverride === 'string' && aiSummaryOverride.trim().length > 0
      ? aiSummaryOverride.trim().slice(0, 420)
      : existingSummary?.trim() || undefined;

  if (memories.length > MEMORY_COMPACT_THRESHOLD) {
    // Keep top key facts (scored by importance + recency) in chronological order, fold rest into longTermSummary
    const scored = memories.map((mem, idx) => ({
      mem,
      idx,
      score: scoreMemoryKeyImportance(mem, idx, memories.length),
    }));
    const keptSet = new Set(
      [...scored]
        .sort((a, b) => b.score - a.score)
        .slice(0, MEMORY_KEEP_KEY_FACTS)
        .map((s) => s.idx)
    );
    const overflow: MemoryFact[] = [];
    const kept: MemoryFact[] = [];
    for (let i = 0; i < memories.length; i++) {
      if (keptSet.has(i)) kept.push(memories[i]);
      else overflow.push(memories[i]);
    }
    return {
      memories: kept,
      longTermSummary: aiSummaryOverride?.trim()
        ? cleanedSummary
        : mergeMemorySummary(cleanedSummary, overflow),
    };
  }
  return {
    memories,
    longTermSummary: cleanedSummary,
  };
}

function applyLowReputationHostility(
  npcs: Record<NpcId, NpcRuntimeState>,
  reputation: number
): Record<NpcId, NpcRuntimeState> {
  if (reputation >= -50) return npcs;
  const updated = { ...npcs };
  for (const id of NPC_ORDER) {
    const npc = updated[id];
    const hostileEmotion = id === 'aarav' ? 'Panicked' : 'Angry';
    if (npc.emotion !== hostileEmotion) {
      updated[id] = {
        ...npc,
        emotion: hostileEmotion,
      };
    }
  }
  return updated;
}

function sanitizeNpcForStorage(
  npc: NpcRuntimeState,
  maxMessages = MAX_MESSAGES_PER_NPC
): NpcRuntimeState {
  const compacted = compactNpcMemories(npc.memories ?? [], npc.longTermSummary);
  return {
    ...npc,
    memories: compacted.memories,
    longTermSummary: compacted.longTermSummary,
    messages: Array.isArray(npc.messages)
      ? npc.messages.slice(-maxMessages)
      : [],
  };
}

function sanitizeStateForStorage(
  state: SimulationState,
  maxMessages = MAX_MESSAGES_PER_NPC
): SimulationState {
  const npcs = {} as Record<NpcId, NpcRuntimeState>;
  const fresh = createInitialSimulationState();
  for (const id of NPC_ORDER) {
    npcs[id] = sanitizeNpcForStorage(state.npcs[id] ?? fresh.npcs[id], maxMessages);
  }
  return {
    ...state,
    npcs,
    rumors: (state.rumors ?? []).slice(-12),
    playerClaims: (state.playerClaims ?? []).slice(-18),
    sideQuests: (state.sideQuests ?? []).slice(-10),
    observations: (state.observations ?? []).slice(-12),
    banterLog: (state.banterLog ?? []).slice(-12),
    newsFeed: (state.newsFeed ?? []).slice(-12),
    phoneMessages: (state.phoneMessages ?? []).slice(-30),
  };
}

const DEFAULT_WORLD_EFFECTS: WorldEffectsState = {
  bansheeTuned: false,
  espressoBoostUntil: 0,
  pier9StingActive: false,
  pier9Arrested: false,
};

function createFreshState(): SimulationState {
  const base = createInitialSimulationState();
  const npcs = {} as Record<NpcId, NpcRuntimeState>;
  for (const id of NPC_ORDER) {
    npcs[id] = {
      ...base.npcs[id],
      activeGoal: DEFAULT_NPC_GOALS[id],
      personalGoal: { ...INITIAL_PERSONAL_GOALS[id] },
    };
  }
  return {
    ...base,
    npcs,
    rumors: [],
    worldEffects: { ...DEFAULT_WORLD_EFFECTS },
    playerClaims: [],
    observations: [],
    sideQuests: [],
    banterLog: [],
    npcRelationships: { ...INITIAL_NPC_RELATIONSHIPS },
    cityReputation: 0,
    player: {
      ...INITIAL_PLAYER_STATE,
      inventory: STARTER_INVENTORY_ITEMS.map((item) => ({ ...item })),
    },
    newsFeed: [],
    totalQuestsCompleted: 0,
    finaleUnlocked: false,
    finaleCompleted: false,
    phoneMessages: base.phoneMessages ?? createInitialPhoneMessages('01:45 AM', Date.now()),
    activeCompanionId: null,
  };
}

const FINALE_CREDITS_THRESHOLD = 2000;
const FINALE_QUESTS_THRESHOLD = 3;

function createDowntownVaultFinaleQuest(cityTime: string): SideQuest {
  const bank = QUEST_LANDMARKS.downtown_bank;
  const now = Date.now();
  return {
    id: `finale-downtown-vault-${now}`,
    giverNpcId: 'marco',
    giverNpcName: 'Vikram "Vicks" Rao',
    title: 'Downtown Vault Finale',
    objectiveText:
      'Race to Vice City Bank Vault at Downtown Bank Plaza and execute the ultimate midnight score!',
    targetLandmark: 'downtown_bank',
    targetX: bank.x,
    targetY: bank.y,
    targetLabel: bank.label,
    rewardSummary: '+500₡ Vault Score & Hack City Chronicle Finale',
    status: 'active',
    questType: 'finale',
    bonusCredits: 500,
    cityTime,
    createdAt: now,
  };
}

function loadPersistedState(): SimulationState {
  if (typeof window === 'undefined') {
    return createFreshState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createFreshState();
    }
    const parsed = JSON.parse(normalizePoliceBrandingText(raw)) as Partial<SimulationState>;
    if (
      !parsed ||
      !parsed.world ||
      !parsed.npcs ||
      !parsed.npcs.marco ||
      !parsed.npcs.elena ||
      !parsed.npcs.marcus
    ) {
      return createFreshState();
    }
    const freshDefaults = createFreshState();
    const oldReason = parsed.player?.wantedReason ?? '';
    const staleNonCollisionHeat = /^(Player (tore past|crashed|vehicle crash)|Speeding|Over.?speeding|Threatening|Attempted Bribery|Timed Getaway Run:)/i.test(oldReason);
    return sanitizeStateForStorage({
      world: {
        clockMinutes:
          typeof parsed.world.clockMinutes === 'number'
            ? parsed.world.clockMinutes
            : 105,
        clockRunning:
          typeof parsed.world.clockRunning === 'boolean'
            ? parsed.world.clockRunning
            : true,
        weather: parsed.world.weather || 'Heavy Neon Rain',
        autoWeather:
          typeof parsed.world.autoWeather === 'boolean'
            ? parsed.world.autoWeather
            : true,
        lastWeatherChange: parsed.world.lastWeatherChange ?? null,
        cityEvent: parsed.world.cityEvent || 'Downtown Bank Heist in Progress',
      },
      activeNpcId:
        parsed.activeNpcId && parsed.activeNpcId in NPC_PROFILES
          ? parsed.activeNpcId
          : 'marco',
      npcs: Object.fromEntries(
        NPC_ORDER.map((id) => {
          const savedNpc = parsed.npcs?.[id];
          return [
            id,
            savedNpc
              ? {
                  ...savedNpc,
                  activeGoal: savedNpc.activeGoal || DEFAULT_NPC_GOALS[id],
                  personalGoal:
                    savedNpc.personalGoal ?? { ...INITIAL_PERSONAL_GOALS[id] },
                }
              : freshDefaults.npcs[id],
          ];
        })
      ) as Record<NpcId, NpcRuntimeState>,
      clues: Array.isArray(parsed.clues) ? parsed.clues : [],
      rumors: Array.isArray(parsed.rumors) ? parsed.rumors : [],
      worldEffects: {
        ...DEFAULT_WORLD_EFFECTS,
        ...(parsed.worldEffects ?? {}),
      },
      playerClaims: Array.isArray(parsed.playerClaims)
        ? parsed.playerClaims
        : [],
      observations: Array.isArray(parsed.observations)
        ? parsed.observations
        : [],
      sideQuests: Array.isArray(parsed.sideQuests) ? parsed.sideQuests : [],
      banterLog: Array.isArray(parsed.banterLog) ? parsed.banterLog : [],
      npcRelationships: {
        ...INITIAL_NPC_RELATIONSHIPS,
        ...(parsed.npcRelationships ?? {}),
      },
      cityReputation:
        typeof parsed.cityReputation === 'number' ? parsed.cityReputation : 0,
      player: {
        ...INITIAL_PLAYER_STATE,
        ...(parsed.player ?? {}),
        ...(staleNonCollisionHeat ? { wantedLevel: 0, wantedReason: null, lockupUntil: 0, bailCost: 0 } : {}),
        inventory: Array.isArray(parsed.player?.inventory)
          ? parsed.player.inventory
          : STARTER_INVENTORY_ITEMS.map((item) => ({ ...item })),
      },
      newsFeed: Array.isArray(parsed.newsFeed) ? parsed.newsFeed : [],
      totalQuestsCompleted:
        typeof parsed.totalQuestsCompleted === 'number'
          ? parsed.totalQuestsCompleted
          : Array.isArray(parsed.sideQuests)
            ? parsed.sideQuests.filter((q) => q.status === 'completed').length
            : 0,
      finaleUnlocked: Boolean(parsed.finaleUnlocked),
      finaleCompleted: Boolean(parsed.finaleCompleted),
      phoneMessages:
        Array.isArray(parsed.phoneMessages) && parsed.phoneMessages.length > 0
          ? parsed.phoneMessages
          : freshDefaults.phoneMessages,
      activeCompanionId:
        parsed.activeCompanionId && parsed.activeCompanionId in NPC_PROFILES
          ? parsed.activeCompanionId
          : null,
    });
  } catch {
    return createFreshState();
  }
}

function loadAutoSpeakPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(AUTOSPEAK_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
}

export default function App() {
  const [sim, setSim] = useState<SimulationState>(() => {
    const initial=loadPersistedState();
    if(coastDemo) {
      const sunset=new URLSearchParams(window.location.search).has('sunset');
      initial.world.clockMinutes=sunset ? 1150 : 720;
      if(!sunset) initial.world.weather='Clear Night'; // The existing clear-weather preset follows the clock.
    }
    return initial;
  });
  const [graphicsMode,setGraphicsMode]=useState<GraphicsMode>(()=> {
    try{return parseGraphicsMode(window.localStorage.getItem('hack_city_graphics_v1'));}catch{return 'auto';}
  });
  const [renderStats,setRenderStats]=useState<RenderStats|null>(null);
  const handleGraphicsMode=(mode:GraphicsMode)=>{
    setGraphicsMode(mode);
    try{window.localStorage.setItem('hack_city_graphics_v1',mode);}catch{/* optional */}
  };
  const [dockOpen, setDockOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? !coastDemo && window.innerWidth >= 1024 : true
  );
  const [dockTab, setDockTab] = useState<RightDockTab>('chat');
  const [teleportTarget, setTeleportTarget] = useState<{
    npcId: NpcId;
    nonce: number;
  } | null>(null);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(loadAutoSpeakPref);
  const [speechLang, setSpeechLang] = useState<SpeechInputLang>('auto');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [lastFailedTurn, setLastFailedTurn] = useState<{
    npcId: NpcId;
    text: string;
  } | null>(null);
  const [playerVehicleName, setPlayerVehicleName] = useState<string | null>(null);
  const [npcSpeechBubbles, setNpcSpeechBubbles] = useState<
    Partial<Record<NpcId, { text: string; expiresAt: number }>>
  >({});
  const [worldToast, setWorldToast] = useState<string | null>(null);
  const [isFetchingBanter, setIsFetchingBanter] = useState<boolean>(false);
  const [thinkingNpcId, setThinkingNpcId] = useState<NpcId | null>(null);
  const [summonMeeting, setSummonMeeting] = useState<{
    npcAId: NpcId;
    npcBId: NpcId;
    nonce: number;
  } | null>(null);
  const [zoyaFollowing, setZoyaFollowing] = useState<boolean>(false);
  const [zoyaCommandSignal, setZoyaCommandSignal] = useState<{
    action: ZoyaCompanionAction;
    nonce: number;
  } | null>(null);
  const [phoneOpen, setPhoneOpen] = useState<boolean>(false);
  const [controlsOpen, setControlsOpen] = useState<boolean>(false);
  const [skipLanding, setSkipLanding] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SKIP_LANDING_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    if(coastDemo)return false;
    try {
      return window.localStorage.getItem(SKIP_LANDING_STORAGE_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const handleToggleSkipLanding = useCallback((skip: boolean) => {
    setSkipLanding(skip);
    try {
      window.localStorage.setItem(SKIP_LANDING_STORAGE_KEY, String(skip));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (showLanding) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setControlsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLanding]);
  const [groupPartnerId, setGroupPartnerId] = useState<NpcId | null>(null);
  const [companionSkillCooldownUntil, setCompanionSkillCooldownUntil] =
    useState<number>(0);
  const [companionSkillCooldownSec, setCompanionSkillCooldownSec] =
    useState<number>(0);
  const lastProactiveTextAtRef = useRef<number>(Date.now());
  const phoneOpenRef = useRef<boolean>(false);
  phoneOpenRef.current = phoneOpen;

  const banterPairIndexRef = useRef<number>(0);
  const banterBusyRef = useRef<boolean>(false);
  const lastAutonomousBanterAtRef = useRef<number>(0);
  const liveEncounterBusyRef = useRef<boolean>(false);
  const lastLiveEncounterAtRef = useRef<number>(0);
  const liveNpcPositionsRef = useRef<Record<NpcId, { x: number; y: number }>>(
    Object.fromEntries(
      NPC_ORDER.map((id) => [
        id,
        { x: NPC_PLACEMENTS[id].x, y: NPC_PLACEMENTS[id].y },
      ])
    ) as Record<NpcId, { x: number; y: number }>
  );
  const activeEncounterRef = useRef<{
    npcAId: NpcId;
    npcBId: NpcId;
    topic: string;
    lastLines: string;
    createdAt: number;
  } | null>(null);
  const interruptedContextRef = useRef<{
    talkedNpcId: NpcId;
    partnerNpcId: NpcId;
    topic: string;
    lastLines: string;
    createdAt: number;
  } | null>(null);

  const simRef = useRef(sim);
  simRef.current = sim;

  const [directorTab,setDirectorTab]=useState<ConsoleTab|null>(null);
  const director=useHackathonDirector({
    context:()=>{
      const current=simRef.current;
      return {wantedLevel:current.player?.wantedLevel??0,reputation:current.cityReputation??0,weather:current.world.weather,event:current.world.cityEvent,
        history:[...(current.observations??[]).slice(-3).map(o=>o.summary),...(current.sideQuests??[]).filter(q=>q.status==='completed').slice(-3).map(q=>`Completed ${q.title}`)]};
    },
    wantedLevel:sim.player?.wantedLevel??0,
    activeCompanionId:sim.activeCompanionId??null,
    locked:(sim.player?.lockupUntil??0)>Date.now(),
    applyDecision:(incident)=>{
      setSim(prev=>{
        const p=prev.player??INITIAL_PLAYER_STATE;
        if(p.lockupUntil>Date.now())return prev;
        // Collision handlers already apply the one-star penalty synchronously. AI only advises and logs.
        const event=incident.cityEvent && (incident.kind==='city_event'||incident.strategy==='checkpoint') ? incident.cityEvent:prev.world.cityEvent;
        return {...prev,world:{...prev.world,cityEvent:event},player:p,
          newsFeed:[...(prev.newsFeed??[]),{id:'director-'+incident.id,category:'BREAKING' as const,headline:incident.radio[0]??incident.eventDescription,cityTime:formatCityTime(prev.world.clockMinutes),createdAt:Date.now()}].slice(-20)};
      });
      if(incident.kind==='city_event')showToast(incident.eventDescription||incident.reason);
    },
    onCompleteMission:(run,settlement)=>{
      const now=Date.now();
      const sponsorProfile=NPC_PROFILES[settlement.sponsorNpcId];
      const rivalProfile=NPC_PROFILES[settlement.rivalNpcId];
      setSim(prev=>{
        const cityTime=formatCityTime(prev.world.clockMinutes);
        const p=prev.player??INITIAL_PLAYER_STATE;
        const sponsorRt=prev.npcs[settlement.sponsorNpcId];
        const nextTrust=Math.max(0,Math.min(100,sponsorRt.trust+settlement.trustDelta));
        const prevGoal=sponsorRt.personalGoal;
        const nextGoal=prevGoal?{
          ...prevGoal,
          progress:Math.min(100,prevGoal.progress+settlement.goalProgressDelta),
          status:prevGoal.progress+settlement.goalProgressDelta>=100?('helped' as const):prevGoal.status,
        }:undefined;
        const memFact={
          id:`quest-mem-${now}`,
          fact:`Completed "${run.title}" (Part ${run.arcPart}/3): ${settlement.outcomeSummary}`,
          cityTime,
          emotionAtTime:nextTrust>=60?('Friendly' as const):sponsorRt.emotion,
          createdAt:now,
        };
        const pairKey=getNpcPairKey(settlement.sponsorNpcId,settlement.rivalNpcId);
        const prevRels=prev.npcRelationships??INITIAL_NPC_RELATIONSHIPS;
        const prevPair=prevRels[pairKey]??{affinity:0};
        const nextRels={
          ...prevRels,
          [pairKey]:{
            affinity:Math.max(-100,Math.min(100,prevPair.affinity+settlement.rivalAffinityDelta)),
            lastMetAt:now,
            lastTopic:`Fallout from "${run.title}"`,
          },
        };
        return {
          ...prev,
          cityReputation:Math.min(100,(prev.cityReputation??0)+settlement.reputationDelta),
          totalQuestsCompleted:(prev.totalQuestsCompleted??0)+1,
          npcs:{
            ...prev.npcs,
            [settlement.sponsorNpcId]:{
              ...sponsorRt,
              trust:nextTrust,
              lastTrustDelta:settlement.trustDelta,
              personalGoal:nextGoal,
              memories:[...sponsorRt.memories,memFact].slice(-20),
            },
          },
          npcRelationships:nextRels,
          player:{...p,credits:p.credits+settlement.credits},
          newsFeed:[
            ...(prev.newsFeed??[]),
            {
              id:'mission-'+now,
              category:'QUEST' as const,
              headline:`${sponsorProfile.shortName} contract "${run.title}" cleared (+${settlement.credits} CR, +${settlement.trustDelta} Trust, ${rivalProfile.shortName} ${settlement.rivalAffinityDelta>=0?'+':''}${settlement.rivalAffinityDelta} Rel)`,
              cityTime,
              createdAt:now,
            },
          ].slice(-20),
        };
      });
      pushPhoneMessage({
        fromNpcId:settlement.sponsorNpcId,
        fromNpcName:sponsorProfile.shortName,
        category:'goal',
        text:run.arcPart<3
          ?`Solid work on "${run.title}"! Trust +${settlement.trustDelta}, goal +${settlement.goalProgressDelta}%. Part ${run.arcPart+1} of "${run.arcTitle}" is ready whenever you want the sequel.`
          :`LEGENDARY finish on the "${run.arcTitle}" Finale! +${settlement.credits} CR locked in—the whole district knows we pulled it off.`,
        silent:true,
      });
    },
    onTwistAlert:(run)=>{
      const sender=NPC_PROFILES[run.twist.fromNpcId];
      pushPhoneMessage({
        fromNpcId:run.twist.fromNpcId,
        fromNpcName:sender.shortName,
        category:'warning',
        text:`[MISSION TWIST] ${run.twist.alertText}`,
      });
      triggerNpcBubble(run.twist.fromNpcId,run.twist.alertText);
    },
    notify:message=>showToast(message),
  });
  const isSendingRef = useRef<boolean>(false);

  const vehicleRef = useRef<string | null>(playerVehicleName);
  vehicleRef.current = playerVehicleName;

  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;

  const showToast = useCallback((text: string) => {
    setWorldToast(text);
    window.setTimeout(() => {
      setWorldToast((curr) => (curr === text ? null : curr));
    }, 5200);
  }, []);

  const triggerNpcBubble = useCallback((npcId: NpcId, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setNpcSpeechBubbles((prev) => ({
      ...prev,
      [npcId]: {
        text: clean.length > 120 ? `${clean.slice(0, 117)}…` : clean,
        expiresAt: Date.now() + 8500,
      },
    }));
  }, []);

  const applyWorldAction = useCallback(
    (
      action: NpcWorldAction | undefined,
      prevEffects: WorldEffectsState
    ): { nextEffects: WorldEffectsState; toast: string | null } => {
      if (!action) return { nextEffects: prevEffects, toast: null };
      if (action === 'tune_banshee' && !prevEffects.bansheeTuned) {
        return {
          nextEffects: { ...prevEffects, bansheeTuned: true },
          toast:
            'Vikram tuned the ’86 Turbo Banshee — blazing cyan underglow & +35% speed!',
        };
      }
      if (action === 'espresso_boost') {
        return {
          nextEffects: {
            ...prevEffects,
            espressoBoostUntil: Date.now() + 90_000,
          },
          toast:
            'Ananya handed you a Midnight Espresso — +45% on-foot sprint speed for 90s!',
        };
      }
      if (
        action === 'pier9_sting' &&
        !prevEffects.pier9StingActive &&
        !prevEffects.pier9Arrested
      ) {
        return {
          nextEffects: { ...prevEffects, pier9StingActive: true },
          toast:
            'Inspector Arjun launched the Harbor Pier 9 Sting! Head to Pier 9 to bust the getaway boat.',
        };
      }
      if (action === 'medkit_boost') {
        return {
          nextEffects: {
            ...prevEffects,
            espressoBoostUntil: Date.now() + 90_000,
          },
          toast:
            'Dr. Meera Nair patched you up with an Emergency Stamina Tonic — +45% sprint speed for 90s!',
        };
      }
      if (action === 'drone_scan') {
        return {
          nextEffects: !prevEffects.pier9Arrested
            ? { ...prevEffects, pier9StingActive: true }
            : prevEffects,
          toast:
            'Aarav flew his mini-drone over Harbor Pier 9 and pinged the getaway boat on your radar!',
        };
      }
      if (action === 'casino_lucky_payout') {
        return {
          nextEffects: prevEffects,
          toast:
            'Rohan "Ace" Kapoor slipped you a Starlight VIP chip cut (+120₡)!',
        };
      }
      if (action === 'netrunner_jam_cops') {
        return {
          nextEffects: prevEffects,
          toast:
            'Nisha Rao spoofed HCPD traffic scanners — -1★ Wanted Heat & +4 City Rep!',
        };
      }
      if (action === 'wok_feast_heal') {
        return {
          nextEffects: {
            ...prevEffects,
            espressoBoostUntil: Date.now() + 75_000,
          },
          toast:
            'Kabir "Wok" Verma served a sizzling midnight noodle feast (+45 HP, +60 Stamina)!',
        };
      }
      if (action === 'cinema_hype_reel') {
        return {
          nextEffects: prevEffects,
          toast:
            'Maya Lin blasted a viral Sunset Cinema neon reel (+8 City Rep & +35 Stamina)!',
        };
      }
      if (action === 'vip_heist_dossier') {
        return {
          nextEffects: prevEffects,
          toast:
            'Devika Malhotra wired an East Bay VIP retainer & dossier (+100₡ & +6 City Rep)!',
        };
      }
      if (action === 'harbor_smuggler_flare') {
        return {
          nextEffects: !prevEffects.pier9Arrested
            ? { ...prevEffects, pier9StingActive: true }
            : prevEffects,
          toast:
            'Captain Tariq fired a coastal decoy flare — -1★ Heat & Harbor Pier 9 illuminated!',
        };
      }
      if (action === 'office_tax_refund') {
        return {
          nextEffects: prevEffects,
          toast:
            'Sid Sharma approved an Apex Corp tax refund & filter-chai break (+140₡, +25 HP, +35 Stamina, +5 Rep)!',
        };
      }
      return { nextEffects: prevEffects, toast: null };
    },
    []
  );

  const executeZoyaCommand = useCallback(
    (action: ZoyaCompanionAction, showCompanionToast = true) => {
      const now = Date.now();
      setZoyaCommandSignal({ action, nonce: now });

      if (action === 'zoya_follow') {
        setZoyaFollowing(true);
        setSim((prev) => ({ ...prev, activeCompanionId: 'zoya' }));
        if (showCompanionToast) {
          showToast(
            'Zoya Kapoor is following you! Hop in any car and she rides shotgun.'
          );
        }
        return;
      }

      if (action === 'zoya_stay') {
        setZoyaFollowing(false);
        setSim((prev) => ({
          ...prev,
          activeCompanionId:
            prev.activeCompanionId === 'zoya' ? null : prev.activeCompanionId,
        }));
        if (showCompanionToast) {
          showToast('Zoya is chilling right here waiting for you.');
        }
        return;
      }

      if (action === 'zoya_dance') {
        setSim((prev) => ({
          ...prev,
          npcs: {
            ...prev.npcs,
            zoya: {
              ...prev.npcs.zoya,
              trust: Math.min(100, prev.npcs.zoya.trust + 2),
              emotion: 'Friendly',
            },
          },
        }));
        if (showCompanionToast) {
          showToast(
            'Zoya broke into a neon street dance — full main character energy!'
          );
        }
        return;
      }

      if (action === 'zoya_chai_heal') {
        setSim((prev) => {
          const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
          return {
            ...prev,
            player: {
              ...currPlayer,
              health: Math.min(100, currPlayer.health + 45),
              stamina: Math.min(100, currPlayer.stamina + 65),
              staminaSurgeUntil: Math.max(
                currPlayer.staminaSurgeUntil,
                now + 45_000
              ),
            },
          };
        });
        if (showCompanionToast) {
          showToast(
            'Zoya hooked you up with hot cutting chai & snacks! (+45 HP, +65 Stamina)'
          );
        }
        return;
      }

      if (action === 'zoya_distract_cops') {
        const hadStars = (simRef.current.player?.wantedLevel ?? 0) > 0;
        const nextStars = Math.max(
          0,
          (simRef.current.player?.wantedLevel ?? 0) - 1
        );
        setSim((prev) => {
          const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const reduced = Math.max(0, (currPlayer.wantedLevel ?? 0) - 1);
          return {
            ...prev,
            player: {
              ...currPlayer,
              wantedLevel: reduced,
              wantedReason: reduced === 0 ? null : currPlayer.wantedReason,
            },
          };
        });
        if (showCompanionToast) {
          showToast(
            hadStars
              ? nextStars === 0
                ? 'Zoya bamboozled HCPD with a fake scooter-theft drama — Wanted level cleared!'
                : `Zoya distracted HCPD patrol units — Wanted level dropped to ${nextStars}★!`
              : 'Zoya yelled at a fake scooter thief just to keep HCPD on their toes!'
          );
        }
      }
    },
    [showToast]
  );

  // Persist simulation state to localStorage (debounced so sprinting never stalls the main thread)
  useEffect(() => {
    const flush = () => {
      const current = simRef.current;
      try {
        const compactState = sanitizeStateForStorage(current, MAX_MESSAGES_PER_NPC);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compactState));
      } catch {
        try {
          const trimmedState = sanitizeStateForStorage(current, 20);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmedState));
        } catch {
          // Ignore unrecoverable storage quota errors
        }
      }
    };
    const timer = window.setTimeout(flush, 1200);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', flush);
    };
  }, [sim]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AUTOSPEAK_STORAGE_KEY, String(autoSpeak));
    } catch {
      // Ignore quota errors
    }
  }, [autoSpeak]);

  // Live world clock: advances +1 in-game minute every 15 real seconds
  useEffect(() => {
    if (!sim.world.clockRunning) return;
    const timer = window.setInterval(() => {
      setSim((prev) => ({
        ...prev,
        world: {
          ...prev.world,
          clockMinutes: (prev.world.clockMinutes + 1) % 1440,
        },
      }));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [sim.world.clockRunning]);

  // Keep group chat partner distinct from active NPC
  useEffect(() => {
    if (groupPartnerId && groupPartnerId === sim.activeNpcId) {
      setGroupPartnerId(null);
    }
  }, [sim.activeNpcId, groupPartnerId]);

  // Companion skill cooldown countdown ticker
  useEffect(() => {
    if (companionSkillCooldownUntil <= Date.now()) {
      setCompanionSkillCooldownSec(0);
      return;
    }
    const updateSec = () => {
      const left = Math.max(
        0,
        Math.ceil((companionSkillCooldownUntil - Date.now()) / 1000)
      );
      setCompanionSkillCooldownSec(left);
    };
    updateSec();
    const timer = window.setInterval(updateSec, 500);
    return () => window.clearInterval(timer);
  }, [companionSkillCooldownUntil]);

  // Passive Companion Aura: Dr. Meera heals +3 HP every 5s while recruited
  useEffect(() => {
    if (sim.activeCompanionId !== 'meera') return;
    const timer = window.setInterval(() => {
      setSim((prev) => {
        if (prev.activeCompanionId !== 'meera') return prev;
        const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        if (currPlayer.health >= 100) return prev;
        return {
          ...prev,
          player: {
            ...currPlayer,
            health: Math.min(100, currPlayer.health + 3),
          },
        };
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [sim.activeCompanionId]);

  const pushPhoneMessage = useCallback(
    (
      msg: Omit<PhoneMessage, 'id' | 'cityTime' | 'createdAt' | 'read'> & {
        silent?: boolean;
      }
    ) => {
      const now = Date.now();
      const snap = simRef.current;
      const cityTime = formatCityTime(snap.world.clockMinutes);
      const existing = snap.phoneMessages ?? [];
      if (
        existing.some(
          (m) =>
            m.fromNpcId === msg.fromNpcId &&
            m.text === msg.text &&
            now - m.createdAt < 120_000
        )
      ) {
        return;
      }
      const nextMsg: PhoneMessage = {
        id: `phone-${now}-${Math.random().toString(36).slice(2, 6)}`,
        fromNpcId: msg.fromNpcId,
        fromNpcName: msg.fromNpcName,
        category: msg.category,
        text: msg.text,
        cityTime,
        createdAt: now,
        read: phoneOpenRef.current,
        quickReplies: msg.quickReplies,
      };
      lastProactiveTextAtRef.current = now;
      setSim((prev) => ({
        ...prev,
        phoneMessages: [...(prev.phoneMessages ?? []), nextMsg].slice(-30),
      }));
      if (!msg.silent && !phoneOpenRef.current) {
        showToast(`Burner Phone: New text from ${msg.fromNpcName}`);
      }
    },
    [showToast]
  );

  // Periodic ambient NPC Burner Phone texts based on live city state
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (now - lastProactiveTextAtRef.current < 85_000) return;
      const snap = simRef.current;
      const p = snap.player ?? INITIAL_PLAYER_STATE;
      if ((p.lockupUntil ?? 0) > now) return;

      if ((p.wantedLevel ?? 0) >= 2) {
        pushPhoneMessage({
          fromNpcId: 'marco',
          fromNpcName: NPC_PROFILES.marco.shortName,
          category: 'warning',
          text: `HCPD scanners are lit up—you have ${p.wantedLevel}★ heat on your tail! Swing by Neon Docks Garage for a quick Respray or duck into a back-alley.`,
          quickReplies: [
            {
              label: 'On my way to garage',
              prompt: 'I am heading to Neon Docks Garage with HCPD on me—get the respray bay ready!',
              trustEffect: 2,
            },
            {
              label: 'I can outrun them',
              prompt: 'Relax Vikram, I can shake HCPD on the Neon Strip myself.',
              trustEffect: 0,
            },
          ],
        });
        return;
      }

      const templates: Array<
        Omit<PhoneMessage, 'id' | 'cityTime' | 'createdAt' | 'read'>
      > = [
        {
          fromNpcId: 'elena',
          fromNpcName: NPC_PROFILES.elena.shortName,
          category: 'gossip',
          text:
            snap.world.weather === 'Heavy Neon Rain'
              ? 'Rain has everyone ducking into Café Neon tonight. Heard a whisper about someone changing plates near Harbor Pier 9.'
              : 'Quiet shift at Café Neon, which usually means trouble is brewing. Watch who you trust with the heist story.',
          quickReplies: [
            {
              label: 'Tell me who was talking',
              prompt: 'Who did you overhear at Café Neon talking about Harbor Pier 9?',
              trustEffect: 2,
            },
            {
              label: 'Save me an espresso',
              prompt: 'Hold a Midnight Espresso for me Ananya, I am coming by soon.',
              trustEffect: 3,
            },
          ],
        },
        {
          fromNpcId: 'aarav',
          fromNpcName: NPC_PROFILES.aarav.shortName,
          category: 'tip',
          text: 'My mini-drone just swept past the Downtown Bank roof! If you want to team up or help me replace my burned flight controller, swing by!',
          quickReplies: [
            {
              label: 'Show me the drone feed',
              prompt: 'Aarav, show me what your mini-drone spotted near Downtown Bank!',
              trustEffect: 3,
            },
            {
              label: 'Stay out of HCPD way',
              prompt: 'Keep your head down Aarav, HCPD is sweeping the streets tonight.',
              trustEffect: 2,
            },
          ],
        },
        {
          fromNpcId: 'meera',
          fromNpcName: NPC_PROFILES.meera.shortName,
          category: 'goal',
          text: 'Long shift at Neon Mercy Clinic. If HCPD or street racers leave you bruised, drop by—or recruit me and I will keep you patched up on the move.',
          quickReplies: [
            {
              label: 'How is the heist witness?',
              prompt: 'Dr. Meera, how is the mystery heist witness doing at your clinic?',
              trustEffect: 2,
            },
            {
              label: 'Appreciate you Doc',
              prompt: 'Thanks Dr. Meera, I will drop by Neon Mercy Clinic soon.',
              trustEffect: 3,
            },
          ],
        },
      ];
      const pick = templates[Math.floor(Math.random() * templates.length)];
      pushPhoneMessage(pick);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [pushPhoneMessage]);

  const onVoiceRef = useRef<(transcript: string) => void>(() => {});
  const handleVoiceTranscript = useCallback((transcript: string) => {
    onVoiceRef.current(transcript);
  }, []);
  const speech = useSpeech(handleVoiceTranscript, speechLang);

  const sendMessageToNpc = useCallback(
    async (
      rawText: string,
      options?: {
        isRetry?: boolean;
        targetNpcId?: NpcId;
        specialAction?: PlayerSpecialAction | null;
        playerActionTag?: ChatMessage['actionTag'];
      }
    ) => {
      const text = rawText.trim();
      if (!text || isSendingRef.current) return;

      isSendingRef.current = true;
      const currentSim = simRef.current;
      const npcId = options?.targetNpcId ?? currentSim.activeNpcId;
      const activePartner =
        !options?.targetNpcId &&
        !options?.specialAction &&
        groupPartnerId &&
        groupPartnerId !== npcId
          ? groupPartnerId
          : null;
      const npcState = currentSim.npcs[npcId];
      const profile = NPC_PROFILES[npcId];
      const cityTime = formatCityTime(currentSim.world.clockMinutes);
      const specialAction = options?.specialAction ?? null;

      setApiError(null);
      setLastFailedTurn(null);
      setIsSending(true);
      speech.stopSpeaking();
      setThinkingNpcId(npcId);

      if (!options?.isRetry) {
        const playerMsg: ChatMessage = {
          id: `player-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          sender: 'player',
          text,
          cityTime,
          createdAt: Date.now(),
          actionTag: options?.playerActionTag ?? null,
        };
        setSim((prev) => ({
          ...prev,
          npcs: {
            ...prev.npcs,
            [npcId]: {
              ...prev.npcs[npcId],
              messages: [...prev.npcs[npcId].messages, playerMsg].slice(
                -MAX_MESSAGES_PER_NPC
              ),
            },
          },
        }));
      }

      // MULTI-NPC 3-WAY GROUP CHAT BRANCH
      if (activePartner) {
        const partnerState = currentSim.npcs[activePartner];
        const partnerProfile = NPC_PROFILES[activePartner];
        const dayNightPhase = computeDayNightTheme(
          currentSim.world.clockMinutes,
          currentSim.world.weather
        ).phaseLabel;
        const pairKey = getNpcPairKey(npcId, activePartner);
        const relEntry = (currentSim.npcRelationships ??
          INITIAL_NPC_RELATIONSHIPS)[pairKey] ?? { affinity: 20 };

        const lastW = currentSim.world.lastWeatherChange;
        const recentWeatherChange =
          lastW && Date.now() - lastW.changedAt < 180_000
            ? `Weather ${lastW.automatic ? 'automatically ' : ''}changed from ${lastW.from} to ${lastW.to} at ${lastW.cityTime}`
            : null;

        const groupPayload: GroupChatRequest = {
          primaryNpcId: npcId,
          partnerNpcId: activePartner,
          playerMessage: text,
          world: {
            formattedTime: cityTime,
            weather: currentSim.world.weather,
            cityEvent: currentSim.world.cityEvent,
            dayNightPhase,
            recentWeatherChange,
          },
          pairAffinity: relEntry.affinity,
          cityReputation: currentSim.cityReputation ?? 0,
          primaryState: {
            trust: npcState.trust,
            emotion: npcState.emotion,
            memories: npcState.memories.slice(-6).map((m) => m.fact),
            claimsTold: (currentSim.playerClaims ?? [])
              .filter((c) => c.toldToNpcId === npcId)
              .slice(-5)
              .map((c) => c.claim),
            personalGoalTitle: npcState.personalGoal?.title,
          },
          partnerState: {
            trust: partnerState.trust,
            emotion: partnerState.emotion,
            memories: partnerState.memories.slice(-6).map((m) => m.fact),
            claimsTold: (currentSim.playerClaims ?? [])
              .filter((c) => c.toldToNpcId === activePartner)
              .slice(-5)
              .map((c) => c.claim),
            personalGoalTitle: partnerState.personalGoal?.title,
          },
          recentHistory: npcState.messages
            .filter((m) => m.sender === 'player' || m.sender === 'npc')
            .slice(-8)
            .map((m) => ({
              sender:
                m.sender === 'player'
                  ? 'Player'
                  : NPC_PROFILES[m.speakerNpcId ?? npcId].shortName,
              text: m.text,
            })),
          knownClues: currentSim.clues.map((c) => ({
            sourceNpcName: c.sourceNpcName,
            title: c.title,
            detail: c.detail,
          })),
        };

        try {
          const offlineGroup = () => buildOfflineGroupReply({
            primary: npcState, partner: partnerState, userMessage: text, world: currentSim.world,
          });
          let data: GroupChatResponse;
          if (isStaticHostWithoutBackend()) {
            data = offlineGroup();
          } else {
            try {
              const res = await fetch(buildApiUrl('/api/npc/group-chat'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(groupPayload),
              });
              const response = normalizePoliceBranding(await res.json()) as GroupChatResponse & { error?: string };
              if (!res.ok) throw new Error(response.error || `Group chat failed with status ${res.status}`);
              data = response;
            } catch {
              data = offlineGroup();
            }
          }

          const now = Date.now();
          const replyTime = formatCityTime(simRef.current.world.clockMinutes);
          const msgAId = `grp-a-${now}`;
          const msgBId = `grp-b-${now + 1}`;

          setThinkingNpcId(null);
          triggerNpcBubble(npcId, data.replyA);
          window.setTimeout(() => {
            triggerNpcBubble(activePartner, data.replyB);
          }, 3000);

          setSim((prev) => {
            const targetA = prev.npcs[npcId];
            const targetB = prev.npcs[activePartner];
            const nextRep = Math.max(
              -100,
              Math.min(100, (prev.cityReputation ?? 0) + data.reputationDelta)
            );
            const nextMemA = [...targetA.memories];
            if (data.newMemoryForA) {
              nextMemA.push({
                id: `gmem-a-${now}`,
                fact: data.newMemoryForA,
                cityTime: replyTime,
                emotionAtTime: data.emotionA,
                createdAt: now,
              });
            }
            const nextMemB = [...targetB.memories];
            if (data.newMemoryForB) {
              nextMemB.push({
                id: `gmem-b-${now}`,
                fact: data.newMemoryForB,
                cityTime: replyTime,
                emotionAtTime: data.emotionB,
                createdAt: now,
              });
            }
            const compA = compactNpcMemories(nextMemA, targetA.longTermSummary);
            const compB = compactNpcMemories(nextMemB, targetB.longTermSummary);

            const msgA: ChatMessage = {
              id: msgAId,
              sender: 'npc',
              speakerNpcId: npcId,
              text: data.replyA,
              cityTime: replyTime,
              createdAt: now,
              lang: data.replyLang,
              emotion: data.emotionA,
              trustDelta: data.trustChangeA,
              memoryAdded: data.newMemoryForA,
              contradictionCaught: data.lieExposed,
              actionTag: {
                kind: 'group_chat',
                label: `3-Way with ${partnerProfile.shortName.split(' ')[0]}`,
              },
            };
            const msgB: ChatMessage = {
              id: msgBId,
              sender: 'npc',
              speakerNpcId: activePartner,
              text: data.replyB,
              cityTime: replyTime,
              createdAt: now + 1,
              lang: data.replyLang,
              emotion: data.emotionB,
              trustDelta: data.trustChangeB,
              memoryAdded: data.newMemoryForB,
              contradictionCaught: data.lieExposed,
              actionTag: {
                kind: 'group_chat',
                label: `${partnerProfile.shortName.split(' ')[0]} Chimed In`,
              },
            };

            const prevRels = prev.npcRelationships ?? INITIAL_NPC_RELATIONSHIPS;
            const prevPair = prevRels[pairKey] ?? { affinity: 20 };
            const nextRumors = [...(prev.rumors ?? [])];
            if (data.lieExposed) {
              nextRumors.push({
                id: `rumor-grp-${now}`,
                fromNpcId: npcId,
                fromNpcName: profile.shortName,
                summary: `Caught lying face-to-face in front of ${profile.shortName} & ${partnerProfile.shortName}: ${data.lieExposed}`,
                sentiment: 'hostile',
                cityTime: replyTime,
                createdAt: now,
              });
            }

            return {
              ...prev,
              cityReputation: nextRep,
              rumors: nextRumors.slice(-12),
              npcRelationships: {
                ...prevRels,
                [pairKey]: {
                  affinity: Math.max(
                    -100,
                    Math.min(100, prevPair.affinity + data.pairAffinityDelta)
                  ),
                  lastMetAt: now,
                  lastTopic: '3-Way Confrontation',
                },
              },
              npcs: applyLowReputationHostility(
                {
                  ...prev.npcs,
                  [npcId]: {
                    ...targetA,
                    trust: Math.max(0, Math.min(100, targetA.trust + data.trustChangeA)),
                    emotion: data.emotionA,
                    lastTrustDelta: data.trustChangeA,
                    contradictionsCaught:
                      (targetA.contradictionsCaught ?? 0) +
                      (data.lieExposed ? 1 : 0),
                    memories: compA.memories,
                    longTermSummary: compA.longTermSummary,
                    messages: [...targetA.messages, msgA, msgB].slice(
                      -MAX_MESSAGES_PER_NPC
                    ),
                  },
                  [activePartner]: {
                    ...targetB,
                    trust: Math.max(
                      0,
                      Math.min(100, targetB.trust + data.trustChangeB)
                    ),
                    emotion: data.emotionB,
                    lastTrustDelta: data.trustChangeB,
                    contradictionsCaught:
                      (targetB.contradictionsCaught ?? 0) +
                      (data.lieExposed ? 1 : 0),
                    memories: compB.memories,
                    longTermSummary: compB.longTermSummary,
                  },
                },
                nextRep
              ),
            };
          });

          if (data.lieExposed) {
            showToast(
              `CAUGHT IN 3-WAY LIE! ${profile.shortName} & ${partnerProfile.shortName}: ${data.lieExposed}`
            );
            pushPhoneMessage({
              fromNpcId: activePartner,
              fromNpcName: partnerProfile.shortName,
              category: 'lie_caught',
              text: `Caught lying face-to-face! You tried playing both me and ${profile.shortName} at once: "${data.lieExposed}" — trust just took a hit.`,
              quickReplies: [
                {
                  label: 'I can explain!',
                  prompt: 'Wait—let me explain what I told both of you, it was a misunderstanding!',
                  trustEffect: 1,
                },
              ],
            });
          }

          if (autoSpeakRef.current) {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
              window.speechSynthesis.cancel();
            }
            speech.speak(data.replyA, profile.voice, msgAId, data.replyLang);
          }
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to run 3-way group chat.';
          setApiError(message);
          setLastFailedTurn({ npcId, text });
        } finally {
          isSendingRef.current = false;
          setIsSending(false);
          setThinkingNpcId(null);
        }
        return;
      }

      const recentHistory = npcState.messages
        .filter(
          (m): m is ChatMessage & { sender: 'player' | 'npc' } =>
            m.sender === 'player' || m.sender === 'npc'
        )
        .slice(-10)
        .map((m) => ({ sender: m.sender, text: m.text }));

      const otherRumors = (currentSim.rumors ?? [])
        .filter((r) => r.fromNpcId !== npcId)
        .slice(-4)
        .map((r) => `From ${r.fromNpcName}: ${r.summary}`);

      const dayNightPhase = computeDayNightTheme(
        currentSim.world.clockMinutes,
        currentSim.world.weather
      ).phaseLabel;

      const playerClaimsAcrossCity = (currentSim.playerClaims ?? [])
        .filter((c) => c.toldToNpcId !== npcId)
        .slice(-6)
        .map((c) => ({
          toldToNpcName: c.toldToNpcName,
          claim: c.claim,
          cityTime: c.cityTime,
        }));

      const recentObservations = (currentSim.observations ?? [])
        .filter((o) => o.npcId === npcId || Date.now() - o.createdAt < 180_000)
        .slice(-5)
        .map((o) => `[${o.cityTime}] ${o.summary}`);

      const recentBanter = (currentSim.banterLog ?? [])
        .slice(-3)
        .map(
          (b) =>
            `${b.fromNpcName} to ${b.toNpcName} (${b.topic}): "${b.lineA}" / "${b.lineB}"`
        );

      const activeSideQuests = (currentSim.sideQuests ?? []).map((q) => ({
        giverNpcName: q.giverNpcName,
        title: q.title,
        status: q.status,
      }));

      const relMap = currentSim.npcRelationships ?? INITIAL_NPC_RELATIONSHIPS;
      const npcRelationships = NPC_ORDER.filter((otherId) => otherId !== npcId).map(
        (otherId) => {
          const entry = relMap[getNpcPairKey(npcId, otherId)] ?? { affinity: 20 };
          return {
            otherNpcName: NPC_PROFILES[otherId].shortName,
            affinity: entry.affinity,
            status: getRelationshipLabel(entry.affinity),
          };
        }
      );

      let nearbyNpcContext: NpcChatRequest['nearbyNpcContext'] = null;
      const nowCtx = Date.now();
      const interrupted = interruptedContextRef.current;
      if (
        interrupted &&
        interrupted.talkedNpcId === npcId &&
        nowCtx - interrupted.createdAt < 40_000
      ) {
        nearbyNpcContext = {
          otherNpcName: NPC_PROFILES[interrupted.partnerNpcId].shortName,
          recentTopic: interrupted.topic,
          lastLines: interrupted.lastLines,
          wasInterrupted: true,
        };
        interruptedContextRef.current = null;
      } else {
        const recentEnc = activeEncounterRef.current;
        if (
          recentEnc &&
          (recentEnc.npcAId === npcId || recentEnc.npcBId === npcId) &&
          nowCtx - recentEnc.createdAt < 45_000
        ) {
          const partnerId =
            recentEnc.npcAId === npcId ? recentEnc.npcBId : recentEnc.npcAId;
          nearbyNpcContext = {
            otherNpcName: NPC_PROFILES[partnerId].shortName,
            recentTopic: recentEnc.topic,
            lastLines: recentEnc.lastLines,
            wasInterrupted: false,
          };
        }
      }

      const memoryFactsForApi =
        npcState.memories.length > MEMORY_COMPACT_THRESHOLD
          ? npcState.memories.slice(-12).map((m) => m.fact)
          : npcState.memories.slice(-MEMORY_KEEP_KEY_FACTS).map((m) => m.fact);

      const lastWeatherShift = currentSim.world.lastWeatherChange;
      const recentWeatherChange =
        lastWeatherShift && Date.now() - lastWeatherShift.changedAt < 180_000
          ? `Weather ${lastWeatherShift.automatic ? 'automatically ' : ''}changed from ${lastWeatherShift.from} to ${lastWeatherShift.to} at ${lastWeatherShift.cityTime}`
          : null;

      const payload: NpcChatRequest = {
        npcId,
        playerMessage: text,
        world: {
          formattedTime: cityTime,
          weather: currentSim.world.weather,
          cityEvent: currentSim.world.cityEvent,
          dayNightPhase,
          recentWeatherChange,
        },
        currentTrust: npcState.trust,
        currentEmotion: npcState.emotion,
        secretUnlocked: npcState.secretUnlocked,
        contradictionsCaught: npcState.contradictionsCaught ?? 0,
        memories: memoryFactsForApi,
        longTermSummary: npcState.longTermSummary,
        recentHistory,
        knownClues: currentSim.clues.map((c) => ({
          sourceNpcName: c.sourceNpcName,
          title: c.title,
          detail: c.detail,
        })),
        streetRumors: otherRumors,
        playerVehicleName: vehicleRef.current,
        worldEffects: currentSim.worldEffects ?? DEFAULT_WORLD_EFFECTS,
        activeGoal: npcState.activeGoal || DEFAULT_NPC_GOALS[npcId],
        cityReputation: currentSim.cityReputation ?? 0,
        playerClaimsAcrossCity,
        recentObservations,
        recentBanter,
        activeSideQuests,
        npcRelationships,
        nearbyNpcContext,
        specialAction,
        personalGoal: npcState.personalGoal ?? INITIAL_PERSONAL_GOALS[npcId],
        dynamicMoodNote: getDynamicNpcMoodShift(
          npcId,
          currentSim.world.clockMinutes,
          currentSim.world.weather
        ).detail,
      };

      try {
        let data: NpcChatResponse & { error?: string };
        if (isStaticHostWithoutBackend()) {
          data = buildOfflineNpcReply({
            npcId,
            userMessage: text,
            runtime: npcState,
            world: currentSim.world,
          });
        } else {
          try {
            const res = await fetch(buildApiUrl('/api/npc/chat'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });

            data = normalizePoliceBranding(await res.json()) as NpcChatResponse & { error?: string };
            if (!res.ok) {
              throw new Error(
                data?.error || `Server returned status ${res.status}`
              );
            }
          } catch {
            data = buildOfflineNpcReply({
              npcId,
              userMessage: text,
              runtime: npcState,
              world: currentSim.world,
            });
          }
        }

        const now = Date.now();
        const replyTime = formatCityTime(simRef.current.world.clockMinutes);
        const npcMsgId = `npc-${now}-${Math.random().toString(36).slice(2, 7)}`;

        setThinkingNpcId(null);
        triggerNpcBubble(npcId, data.reply);

        let toastMessage: string | null = null;
        setSim((prev) => {
          const target = prev.npcs[npcId];
          const prevRep = prev.cityReputation ?? 0;
          let nextReputation = Math.max(
            -100,
            Math.min(100, prevRep + (data.reputationDelta ?? 0))
          );
          const nextContradictions =
            (target.contradictionsCaught ?? 0) +
            (data.contradictionDetected ? 1 : 0);
          const isContradictionLocked = nextContradictions >= 2;
          const isCityHostile = nextReputation < -50;

          const effectiveTrustDelta =
            isContradictionLocked || isCityHostile
              ? Math.min(0, data.trustChange)
              : data.trustChange;
          const nextTrust = Math.max(
            0,
            Math.min(100, target.trust + effectiveTrustDelta)
          );
          const effectiveEmotion = isCityHostile
            ? npcId === 'elena' || npcId === 'aarav'
              ? 'Panicked'
              : 'Angry'
            : isContradictionLocked &&
                (data.emotion === 'Friendly' || data.emotion === 'Neutral')
              ? 'Angry'
              : data.emotion;

          let addedMemoryText: string | null = null;
          const nextMemories = [...target.memories];
          if (data.newMemoryFact) {
            const normalized = data.newMemoryFact.toLowerCase().trim();
            const alreadyExists = target.memories.some(
              (m) => m.fact.toLowerCase().trim() === normalized
            );
            if (!alreadyExists) {
              addedMemoryText = data.newMemoryFact;
              nextMemories.push({
                id: `mem-${now}-${Math.random().toString(36).slice(2, 6)}`,
                fact: data.newMemoryFact,
                cityTime: replyTime,
                emotionAtTime: effectiveEmotion,
                createdAt: now,
              });
            }
          }

          let unlockedClueTitle: string | null = null;
          const nextClues = [...prev.clues];
          if (data.discoveredClue && !isContradictionLocked && !isCityHostile) {
            const alreadyHasClue = prev.clues.some(
              (c) =>
                c.sourceNpcId === npcId ||
                c.title.toLowerCase() ===
                  data.discoveredClue!.title.toLowerCase()
            );
            if (!alreadyHasClue) {
              unlockedClueTitle = data.discoveredClue.title;
              nextClues.push({
                id: `clue-${now}-${Math.random().toString(36).slice(2, 6)}`,
                sourceNpcId: npcId,
                sourceNpcName: profile.shortName,
                title: data.discoveredClue.title,
                detail: data.discoveredClue.detail,
                cityTime: replyTime,
                discoveredAt: now,
              });
            }
          }

          const prevEffects = prev.worldEffects ?? DEFAULT_WORLD_EFFECTS;
          const { nextEffects, toast } = applyWorldAction(
            isCityHostile ? undefined : data.worldAction,
            prevEffects
          );
          if (toast) toastMessage = toast;

          const nextRumors: StreetRumor[] = [...(prev.rumors ?? [])];
          let hostileRumorAdded = false;
          if (data.rumorSpread) {
            const norm = data.rumorSpread.toLowerCase().trim();
            if (!nextRumors.some((r) => r.summary.toLowerCase().trim() === norm)) {
              const sentiment: 'positive' | 'hostile' =
                isContradictionLocked ||
                isCityHostile ||
                effectiveTrustDelta < 0
                  ? 'hostile'
                  : 'positive';
              if (sentiment === 'hostile') hostileRumorAdded = true;
              nextRumors.push({
                id: `rumor-${now}-${Math.random().toString(36).slice(2, 6)}`,
                fromNpcId: npcId,
                fromNpcName: profile.shortName,
                summary: data.rumorSpread,
                sentiment,
                cityTime: replyTime,
                createdAt: now,
              });
              if (!toastMessage) {
                toastMessage = `Street Rumor spread from ${profile.shortName}`;
              }
            }
          }

          // Consequence: 2+ contradictions caught → refuse secrets & spread a hostile rumor
          if (isContradictionLocked && !hostileRumorAdded) {
            const alreadySpreadContradictionRumor = nextRumors.some(
              (r) =>
                r.fromNpcId === npcId &&
                r.sentiment === 'hostile' &&
                r.summary.toLowerCase().includes('contradict')
            );
            if (data.contradictionDetected || !alreadySpreadContradictionRumor) {
              const fallbackHostileRumor = `${profile.shortName} is warning Hack City that the player got caught contradicting their own story (${nextContradictions} lies) and cannot be trusted.`;
              nextRumors.push({
                id: `rumor-lie-${now}-${Math.random().toString(36).slice(2, 6)}`,
                fromNpcId: npcId,
                fromNpcName: profile.shortName,
                summary: fallbackHostileRumor,
                sentiment: 'hostile',
                cityTime: replyTime,
                createdAt: now,
              });
            }
          }

          const nextClaims: PlayerClaim[] = [...(prev.playerClaims ?? [])];
          if (data.playerClaimExtracted) {
            const normClaim = data.playerClaimExtracted.toLowerCase().trim();
            if (
              !nextClaims.some(
                (c) =>
                  c.toldToNpcId === npcId &&
                  c.claim.toLowerCase().trim() === normClaim
              )
            ) {
              nextClaims.push({
                id: `claim-${now}-${Math.random().toString(36).slice(2, 6)}`,
                toldToNpcId: npcId,
                toldToNpcName: profile.shortName,
                claim: data.playerClaimExtracted,
                cityTime: replyTime,
                createdAt: now,
              });
            }
          }

          let questOfferedTitle: string | null = null;
          const nextSideQuests: SideQuest[] = [...(prev.sideQuests ?? [])];
          if (
            !isCityHostile &&
            !isContradictionLocked &&
            data.sideQuestOffer &&
            data.sideQuestOffer.targetLandmark in QUEST_LANDMARKS
          ) {
            const offer = data.sideQuestOffer;
            const hasActiveFromGiver = nextSideQuests.some(
              (q) => q.status === 'active' && q.giverNpcId === npcId
            );
            const hasDuplicateTitle = nextSideQuests.some(
              (q) => q.title.toLowerCase() === offer.title.toLowerCase()
            );
            if (!hasActiveFromGiver && !hasDuplicateTitle) {
              const landmark = QUEST_LANDMARKS[offer.targetLandmark];
              const brief=offer.title+' '+offer.objectiveText;
              const key=/\b(chase|intercept|detain|apprehend|catch)\b/i.test(brief)
                ? (/\b(sedan|car|vehicle|van)\b/i.test(brief)?'chase-sedan':/\b(thief|runner|smuggler|suspect|criminal)\b/i.test(brief)?'chase-runner':'')
                : /\b(parcel|package|courier)\b/i.test(brief)&&/\b(deliver|delivery|transport|drop)\b/i.test(brief)?'delivery-package':'';
              const job=planJob(key,landmark);
              questOfferedTitle = offer.title;
              nextSideQuests.push({
                id: `quest-${now}-${Math.random().toString(36).slice(2, 6)}`,
                giverNpcId: npcId,
                giverNpcName: profile.shortName,
                title: offer.title,
                job,
                objectiveText: job?.kind==='cargo' ? `Load at ${job.stops[0].label} by car or bike. ${offer.objectiveText}` : offer.objectiveText,
                targetLandmark: offer.targetLandmark,
                rewardSummary: offer.rewardSummary,
                targetX: landmark.x,
                targetY: landmark.y,
                targetLabel: landmark.label,
                status: 'active',
                cityTime: replyTime,
                createdAt: now,
              });
              toastMessage = `New Quest from ${profile.shortName}: ${offer.title} (${landmark.label})`;
            }
          }

          if (data.contradictionDetected) {
            toastMessage = isContradictionLocked
              ? `${profile.shortName} caught ${nextContradictions} contradictions — refuses secrets & spread a hostile rumor!`
              : `${profile.shortName} caught a contradiction: ${data.contradictionDetected}`;
          } else if (isCityHostile && prevRep >= -50) {
            toastMessage = `CITY HOSTILE (Rep ${nextReputation}): Hack City NPCs have turned hostile toward you!`;
          }

          const nextNewsFeed: CityNewsItem[] = [...(prev.newsFeed ?? [])];
          const pushNews = (
            category: CityNewsItem['category'],
            headline: string
          ) => {
            nextNewsFeed.push({
              id: `news-${now}-${Math.random().toString(36).slice(2, 6)}`,
              category,
              headline,
              cityTime: replyTime,
              createdAt: now,
            });
          };

          let npcActionTag: ChatMessage['actionTag'] = null;
          const prevPlayer = prev.player ?? {
            ...INITIAL_PLAYER_STATE,
            inventory: STARTER_INVENTORY_ITEMS.map((i) => ({ ...i })),
          };
          let adjustedCredits = prevPlayer.credits;
          let adjustedMedkits = prevPlayer.medicalKits;
          let adjustedInventory = (
            prevPlayer.inventory ??
            STARTER_INVENTORY_ITEMS.map((i) => ({ ...i }))
          ).map((item) => ({ ...item }));

          if (specialAction?.type === 'bribe_credits') {
            if (data.bribeAccepted === false) {
              npcActionTag = {
                kind: 'bribe_rejected',
                label: `Bribe Rejected (${specialAction.creditsOffered}₡)`,
              };
              if (npcId === 'marcus') {
                toastMessage = `Inspector Arjun rejected your ${specialAction.creditsOffered}₡ bribe! (-10 Trust, -10 City Rep)`;
                pushNews(
                  'BREAKING',
                  `HCPD Internal Affairs logs attempted ${specialAction.creditsOffered}₡ bribery against undercover officer downtown.`
                );
              } else {
                toastMessage = `${profile.shortName} refused your ${specialAction.creditsOffered}₡ bribe!`;
              }
            } else {
              adjustedCredits = Math.max(
                0,
                adjustedCredits - specialAction.creditsOffered
              );
              npcActionTag = {
                kind: 'bribe_accepted',
                label: `Bribe Accepted (-${specialAction.creditsOffered}₡)`,
              };
              toastMessage = `${profile.shortName} accepted ${specialAction.creditsOffered}₡${unlockedClueTitle ? ` and leaked "${unlockedClueTitle}"!` : '!'}`;
              if (unlockedClueTitle) {
                pushNews(
                  'STREET',
                  `Midnight hush-money changes hands near ${profile.location} — fresh heist intel hits the streets.`
                );
              }
            }
          } else if (specialAction?.type === 'gift_item') {
            if (data.bribeAccepted === false) {
              npcActionTag = {
                kind: 'bribe_rejected',
                label: `Gift Declined: ${specialAction.itemName}`,
              };
              toastMessage = `${profile.shortName} refused your ${specialAction.itemName}!`;
            } else {
              if (specialAction.itemId === 'trauma_medkit') {
                adjustedMedkits = Math.max(0, adjustedMedkits - 1);
              } else {
                adjustedInventory = adjustedInventory.map((inv) =>
                  inv.id === specialAction.itemId
                    ? { ...inv, quantity: Math.max(0, inv.quantity - 1) }
                    : inv
                );
              }
              npcActionTag = {
                kind: 'bribe_accepted',
                label: `Gift Accepted: ${specialAction.itemName}`,
              };
              toastMessage = `${profile.shortName} loved your ${specialAction.itemName}${unlockedClueTitle ? ` and shared "${unlockedClueTitle}"!` : '!'}`;
            }
          } else if (specialAction?.type === 'present_clue') {
            npcActionTag = {
              kind: 'confrontation',
              label:
                effectiveEmotion === 'Panicked'
                  ? 'Rattled / Panicked!'
                  : unlockedClueTitle
                    ? 'Confession Forced!'
                    : 'Evidence Confronted',
            };
            if (unlockedClueTitle || effectiveEmotion === 'Panicked') {
              pushNews(
                'BREAKING',
                `Heist standoff at ${profile.location}: ${profile.shortName} confronted with evidence ("${specialAction.clueTitle}").`
              );
            }
          }

          if (!isCityHostile && data.worldAction) {
            if (data.worldAction === 'tune_banshee') {
              pushNews(
                'ACTION',
                'Neon Docks Garage lights up as Vikram Malhotra supercharges an ’86 Turbo Banshee with hyper-underglow.'
              );
            } else if (data.worldAction === 'pier9_sting') {
              pushNews(
                'BREAKING',
                'HCPD tactical units converge on Harbor Pier 9 after Inspector Arjun launches a midnight heist sting!'
              );
            } else if (data.worldAction === 'drone_scan') {
              pushNews(
                'ACTION',
                'A glowing mini-drone buzzes over Harbor Pier 9 boathouses, pinging suspect movement along the docks.'
              );
            } else if (data.worldAction === 'zoya_distract_cops') {
              pushNews(
                'STREET',
                'Wild scooter-theft decoy near Vice Strip sends HCPD patrol units chasing shadows.'
              );
            }
          }

          if (isCityHostile && prevRep >= -50) {
            pushNews(
              'REPUTATION',
              `Public Warning: City reputation plunges to ${nextReputation} — Hack City contacts turn openly hostile.`
            );
          } else if (nextReputation >= 45 && prevRep < 45) {
            pushNews(
              'REPUTATION',
              `Street acclaim! City reputation climbs to +${nextReputation} as locals hail a rising Hack City Legend.`
            );
          }

          const npcReplyMsg: ChatMessage = {
            id: npcMsgId,
            sender: 'npc',
            text: data.reply,
            cityTime: replyTime,
            createdAt: now,
            lang: data.replyLang,
            emotion: effectiveEmotion,
            trustDelta: effectiveTrustDelta,
            memoryAdded: addedMemoryText,
            clueUnlocked: unlockedClueTitle,
            contradictionCaught: data.contradictionDetected ?? null,
            questOffered: questOfferedTitle,
            actionTag: npcActionTag,
          };

          let nextWantedLevel = prevPlayer.wantedLevel ?? 0;
          let nextWantedReason = prevPlayer.wantedReason ?? null;

          // Dialogue affects relationships, not police heat. Only vehicle-person or
          // vehicle-police contacts create wanted stars.
          let adjustedBribePasses = prevPlayer.policeBribePasses ?? 0;
          let nextEffectsWithUpgrades = nextEffects;
          let upgradedStamina = prevPlayer.stamina;
          let upgradedStaminaSurgeUntil = prevPlayer.staminaSurgeUntil;

          let upgradedHealth = prevPlayer.health;
          if (!isCityHostile && data.worldAction === 'buy_nitro_armor') {
            if (
              !nextEffectsWithUpgrades.bansheeNitroArmor &&
              adjustedCredits >= NITRO_ARMOR_COST
            ) {
              adjustedCredits -= NITRO_ARMOR_COST;
              nextEffectsWithUpgrades = {
                ...nextEffectsWithUpgrades,
                bansheeTuned: true,
                bansheeNitroArmor: true,
              };
              toastMessage = `Vikram installed Nitro & Armor on the Turbo Banshee (-${NITRO_ARMOR_COST}₡ · +50% speed, -60% damage)!`;
              pushNews(
                'ACTION',
                'Neon Docks Garage bolts armored plates & twin nitro onto a matte-black ’86 Turbo Banshee.'
              );
            }
          } else if (!isCityHostile && data.worldAction === 'buy_bribe_pass') {
            if (
              adjustedBribePasses < MAX_POLICE_BRIBE_PASSES &&
              adjustedCredits >= POLICE_BRIBE_PASS_COST
            ) {
              adjustedCredits -= POLICE_BRIBE_PASS_COST;
              adjustedBribePasses += 1;
              toastMessage = `Bought Police Bribe Pass (-${POLICE_BRIBE_PASS_COST}₡) · Use anytime to clear 2 Wanted Stars!`;
            }
          } else if (!isCityHostile && data.worldAction === 'respray_cooldown') {
            if (nextWantedLevel > 0 && adjustedCredits >= RESPRAY_COOLDOWN_COST) {
              adjustedCredits -= RESPRAY_COOLDOWN_COST;
              nextWantedLevel = 0;
              nextWantedReason = null;
              toastMessage = `Respray & Cool Down complete (-${RESPRAY_COOLDOWN_COST}₡) — all HCPD Police Heat wiped!`;
              pushNews(
                'STREET',
                'HCPD dispatch loses suspect plates near Neon Docks after a rapid midnight respray.'
              );
            }
          } else if (!isCityHostile && data.worldAction === 'espresso_boost') {
            upgradedStamina = 100;
            upgradedStaminaSurgeUntil = Math.max(
              upgradedStaminaSurgeUntil,
              now + 90_000
            );
          } else if (!isCityHostile && data.worldAction === 'casino_lucky_payout') {
            adjustedCredits += 120;
          } else if (!isCityHostile && data.worldAction === 'netrunner_jam_cops') {
            nextWantedLevel = Math.max(0, nextWantedLevel - 1);
            if (nextWantedLevel === 0) nextWantedReason = null;
            nextReputation = Math.min(100, nextReputation + 4);
          } else if (!isCityHostile && data.worldAction === 'wok_feast_heal') {
            upgradedHealth = Math.min(100, upgradedHealth + 45);
            upgradedStamina = Math.min(100, upgradedStamina + 60);
            upgradedStaminaSurgeUntil = Math.max(upgradedStaminaSurgeUntil, now + 75_000);
          } else if (!isCityHostile && data.worldAction === 'cinema_hype_reel') {
            nextReputation = Math.min(100, nextReputation + 8);
            upgradedStamina = Math.min(100, upgradedStamina + 35);
          } else if (!isCityHostile && data.worldAction === 'vip_heist_dossier') {
            adjustedCredits += 100;
            nextReputation = Math.min(100, nextReputation + 6);
          } else if (!isCityHostile && data.worldAction === 'harbor_smuggler_flare') {
            nextWantedLevel = Math.max(0, nextWantedLevel - 1);
            if (nextWantedLevel === 0) nextWantedReason = null;
          } else if (!isCityHostile && data.worldAction === 'office_tax_refund') {
            adjustedCredits += 140;
            nextReputation = Math.min(100, nextReputation + 5);
            upgradedHealth = Math.min(100, upgradedHealth + 25);
            upgradedStamina = Math.min(100, upgradedStamina + 35);
          }

          const clueBonusCredits = unlockedClueTitle ? 50 : 0;
          const nextPlayer: PlayerState =
            !isCityHostile && data.worldAction === 'medkit_boost'
              ? {
                  ...prevPlayer,
                  health: 100,
                  stamina: 100,
                  staminaSurgeUntil: Math.max(
                    prevPlayer.staminaSurgeUntil,
                    now + 60_000
                  ),
                  credits: adjustedCredits + clueBonusCredits,
                  medicalKits: adjustedMedkits,
                  policeBribePasses: adjustedBribePasses,
                  wantedLevel: nextWantedLevel,
                  wantedReason: nextWantedReason,
                  inventory: adjustedInventory,
                }
              : {
                  ...prevPlayer,
                  health: upgradedHealth,
                  stamina: upgradedStamina,
                  staminaSurgeUntil: upgradedStaminaSurgeUntil,
                  credits: adjustedCredits + clueBonusCredits,
                  medicalKits: adjustedMedkits,
                  policeBribePasses: adjustedBribePasses,
                  wantedLevel: nextWantedLevel,
                  wantedReason: nextWantedReason,
                  inventory: adjustedInventory,
                };

          const compactedMemoryState = compactNpcMemories(
            nextMemories,
            target.longTermSummary,
            data.updatedLongTermSummary
          );

          // Update Personal Secret Goal progress & status from Gemini evaluation
          const prevGoal = target.personalGoal ?? { ...INITIAL_PERSONAL_GOALS[npcId] };
          let nextPersonalGoal = prevGoal;
          let goalCreditsBonus = 0;
          if (
            prevGoal.status === 'active' &&
            ((data.goalProgressDelta && data.goalProgressDelta !== 0) ||
              (data.goalVerdict && data.goalVerdict !== 'none'))
          ) {
            const rawProgress = Math.max(
              0,
              Math.min(100, prevGoal.progress + (data.goalProgressDelta ?? 0))
            );
            if (data.goalVerdict === 'helped' || rawProgress >= 100) {
              nextPersonalGoal = { ...prevGoal, progress: 100, status: 'helped' };
              goalCreditsBonus = 150;
              toastMessage = `Personal Agenda Helped! ${profile.shortName}: "${prevGoal.title}" (+150₡)`;
            } else if (data.goalVerdict === 'sabotaged' || rawProgress <= 0) {
              nextPersonalGoal = { ...prevGoal, progress: 0, status: 'sabotaged' };
              toastMessage = `Personal Agenda Sabotaged! ${profile.shortName} is furious about "${prevGoal.title}"!`;
            } else {
              nextPersonalGoal = { ...prevGoal, progress: rawProgress };
            }
          }

          const finalNextPlayer: PlayerState =
            goalCreditsBonus > 0
              ? { ...nextPlayer, credits: nextPlayer.credits + goalCreditsBonus }
              : nextPlayer;

          const updatedNpcs = applyLowReputationHostility(
            {
              ...prev.npcs,
              [npcId]: {
                ...target,
                trust: nextTrust,
                emotion: effectiveEmotion,
                memories: compactedMemoryState.memories,
                longTermSummary: compactedMemoryState.longTermSummary,
                secretUnlocked:
                  target.secretUnlocked ||
                  (!isContradictionLocked &&
                    !isCityHostile &&
                    data.secretRevealed),
                lastTrustDelta: effectiveTrustDelta,
                activeGoal:
                  data.updatedGoal ||
                  target.activeGoal ||
                  DEFAULT_NPC_GOALS[npcId],
                personalGoal: nextPersonalGoal,
                isBluffing: Boolean(data.isBluffing),
                contradictionsCaught: nextContradictions,
                messages: [...target.messages, npcReplyMsg].slice(
                  -MAX_MESSAGES_PER_NPC
                ),
              },
            },
            nextReputation
          );

          return {
            ...prev,
            clues: nextClues,
            rumors: nextRumors.slice(-12),
            worldEffects: nextEffectsWithUpgrades,
            playerClaims: nextClaims.slice(-18),
            sideQuests: nextSideQuests.slice(-10),
            cityReputation: nextReputation,
            player: finalNextPlayer,
            npcs: updatedNpcs,
            newsFeed: nextNewsFeed.slice(-12),
          };
        });

        if (data.discoveredClue) {
          const followUpSender: NpcId =
            npcId === 'marco' ? 'elena' : npcId === 'elena' ? 'marcus' : 'zoya';
          pushPhoneMessage({
            fromNpcId: followUpSender,
            fromNpcName: NPC_PROFILES[followUpSender].shortName,
            category: 'tip',
            text: `Heard about "${data.discoveredClue.title}"! Word moves fast in Hack City—sounds like ${profile.shortName} just gave you a piece of the heist puzzle. Come talk to me before HCPD locks the block!`,
            quickReplies: [
              {
                label: 'What do you know?',
                prompt: `I just uncovered "${data.discoveredClue.title}" from ${profile.shortName}. What else can you tell me?`,
                trustEffect: 2,
              },
            ],
            silent: true,
          });
        }

        if (
          data.worldAction === 'zoya_follow' ||
          data.worldAction === 'zoya_stay' ||
          data.worldAction === 'zoya_distract_cops' ||
          data.worldAction === 'zoya_chai_heal' ||
          data.worldAction === 'zoya_dance'
        ) {
          executeZoyaCommand(data.worldAction, true);
        } else if (toastMessage) {
          showToast(toastMessage);
        }

        if (autoSpeakRef.current) {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          speech.speak(data.reply, profile.voice, npcMsgId, data.replyLang);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to connect to Gemini NPC engine.';
        setApiError(message);
        setLastFailedTurn({ npcId, text });
      } finally {
        isSendingRef.current = false;
        setIsSending(false);
        setThinkingNpcId(null);
      }
    },
    [
      applyWorldAction,
      executeZoyaCommand,
      groupPartnerId,
      pushPhoneMessage,
      showToast,
      speech,
      triggerNpcBubble,
    ]
  );

  onVoiceRef.current = (transcript: string) => {
    void sendMessageToNpc(transcript);
  };

  const activeProfile = NPC_PROFILES[sim.activeNpcId];
  const activeRuntime = sim.npcs[sim.activeNpcId];

  const totalMemories = useMemo(
    () =>
      NPC_ORDER.reduce((sum, id) => sum + sim.npcs[id].memories.length, 0),
    [sim.npcs]
  );

  const appendWorldSystemNote = useCallback((note: string) => {
    setSim((prev) => {
      const npcId = prev.activeNpcId;
      const cityTime = formatCityTime(prev.world.clockMinutes);
      const sysMsg: ChatMessage = {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'system',
        text: note,
        cityTime,
        createdAt: Date.now(),
      };
      return {
        ...prev,
        npcs: {
          ...prev.npcs,
          [npcId]: {
            ...prev.npcs[npcId],
            messages: [...prev.npcs[npcId].messages, sysMsg].slice(
              -MAX_MESSAGES_PER_NPC
            ),
          },
        },
      };
    });
  }, []);

  const applyWeatherTransition = useCallback(
    (nextWeather: WeatherOption, automatic: boolean) => {
      const snap = simRef.current;
      const prevWeather = snap.world.weather;
      if (nextWeather === prevWeather) return;

      const now = Date.now();
      const cityTime = formatCityTime(snap.world.clockMinutes);
      const activeId = snap.activeNpcId;
      const companionId = snap.activeCompanionId ?? null;

      const bulletinHeadline =
        nextWeather === 'Heavy Neon Rain'
          ? `Weather Alert (${cityTime}): Sudden neon storm breaks over Hack City — rain slicks Downtown & Harbor Pier 9!`
          : nextWeather === 'Heatwave'
            ? `Weather Alert (${cityTime}): Sudden midnight Heatwave rolls across Hack City — humid haze rises off the Neon Strip!`
            : `Weather Update (${cityTime}): Skies clear over Hack City — cool Clear Night breeze restores skyline visibility.`;

      setSim((prev) => {
        const currNpcId = prev.activeNpcId;
        const sysMsg: ChatMessage = {
          id: `sys-weather-${now}`,
          sender: 'system',
          text: automatic
            ? `Weather automatically shifted from ${prevWeather} to ${nextWeather}`
            : `Weather shifted from ${prevWeather} to ${nextWeather}`,
          cityTime,
          createdAt: now,
        };
        return {
          ...prev,
          world: {
            ...prev.world,
            weather: nextWeather,
            lastWeatherChange: {
              from: prevWeather,
              to: nextWeather,
              cityTime,
              changedAt: now,
              automatic,
            },
          },
          newsFeed: [
            ...(prev.newsFeed ?? []),
            {
              id: `news-weather-${now}`,
              category: 'STREET' as const,
              headline: bulletinHeadline,
              cityTime,
              createdAt: now,
            },
          ].slice(-12),
          npcs: {
            ...prev.npcs,
            [currNpcId]: {
              ...prev.npcs[currNpcId],
              messages: [...prev.npcs[currNpcId].messages, sysMsg].slice(
                -MAX_MESSAGES_PER_NPC
              ),
            },
          },
        };
      });

      // Immediate 3D in-character reactions so NPCs visibly recognize the weather change!
      triggerNpcBubble(
        activeId,
        getWeatherChangeReaction(activeId, prevWeather, nextWeather)
      );
      if (companionId && companionId !== activeId) {
        window.setTimeout(() => {
          triggerNpcBubble(
            companionId,
            getWeatherChangeReaction(companionId, prevWeather, nextWeather)
          );
        }, 1800);
      }

      showToast(
        automatic
          ? `Weather Shift: ${prevWeather} → ${nextWeather} · NPCs across Hack City are reacting!`
          : `Weather set to ${nextWeather} · NPCs noticed the shift!`
      );

      // Proactive Burner Phone weather text on dramatic automatic shifts (if phone isn't spammed)
      if (automatic && now - lastProactiveTextAtRef.current > 40_000) {
        const senderId: NpcId =
          nextWeather === 'Heavy Neon Rain'
            ? 'elena'
            : nextWeather === 'Heatwave'
              ? 'meera'
              : 'aarav';
        pushPhoneMessage({
          fromNpcId: senderId,
          fromNpcName: NPC_PROFILES[senderId].shortName,
          category: 'tip',
          text: getWeatherChangeReaction(senderId, prevWeather, nextWeather),
          quickReplies: [
            {
              label: 'Noticed the weather!',
              prompt: `Crazy how the weather just flipped from ${prevWeather} to ${nextWeather}—how is it affecting things on your end?`,
              trustEffect: 2,
            },
          ],
          silent: true,
        });
      }
    },
    [pushPhoneMessage, showToast, triggerNpcBubble]
  );

  // Automatic Dynamic Weather Cycle: naturally shifts city weather every 75s when clock & autoWeather are active
  useEffect(() => {
    if (!sim.world.clockRunning || !(sim.world.autoWeather ?? true)) return;
    const timer = window.setInterval(() => {
      const snap = simRef.current;
      if ((snap.player?.lockupUntil ?? 0) > Date.now()) return;
      const idx = WEATHER_OPTIONS.indexOf(snap.world.weather);
      const nextWeather =
        WEATHER_OPTIONS[(idx + 1 + (Math.random() < 0.25 ? 1 : 0)) % WEATHER_OPTIONS.length];
      applyWeatherTransition(nextWeather, true);
    }, 75_000);
    return () => window.clearInterval(timer);
  }, [sim.world.clockRunning, sim.world.autoWeather, applyWeatherTransition]);

  const handleChangeWeather = (weather: WeatherOption) => {
    applyWeatherTransition(weather, false);
  };

  const handleToggleAutoWeather = () => {
    setSim((prev) => {
      const nextAuto = !(prev.world.autoWeather ?? true);
      showToast(
        nextAuto
          ? 'Automatic Weather ON — Hack City skies will shift dynamically.'
          : 'Automatic Weather PAUSED — using manual weather.'
      );
      return {
        ...prev,
        world: { ...prev.world, autoWeather: nextAuto },
      };
    });
  };

  const handleChangeCityEvent = (cityEvent: CityEventOption) => {
    if (cityEvent === sim.world.cityEvent) return;
    setSim((prev) => ({
      ...prev,
      world: { ...prev.world, cityEvent },
    }));
    appendWorldSystemNote(`City event updated: ${cityEvent}`);
  };

  const handleToggleClock = () => {
    setSim((prev) => ({
      ...prev,
      world: { ...prev.world, clockRunning: !prev.world.clockRunning },
    }));
  };

  const handleStepClock = () => {
    setSim((prev) => ({
      ...prev,
      world: {
        ...prev.world,
        clockMinutes: (prev.world.clockMinutes + 15) % 1440,
      },
    }));
  };

  const handleSetClockMinutes = useCallback((minutes: number) => {
    const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
    setSim((prev) => ({
      ...prev,
      world: {
        ...prev.world,
        clockMinutes: normalized,
      },
    }));
  }, []);

  const handleSelectNpc = (id: NpcId) => {
    const currPlayer = simRef.current.player ?? INITIAL_PLAYER_STATE;
    if ((currPlayer.lockupUntil ?? 0) > Date.now()) {
      showToast(
        'You are locked in HCPD Lockup! Wait for your sentence to finish or pay bail.'
      );
      return;
    }
    speech.stopSpeaking();
    setApiError(null);
    setLastFailedTurn(null);
    setSim((prev) => ({ ...prev, activeNpcId: id }));
    setTeleportTarget({ npcId: id, nonce: Date.now() });
    setDockOpen(true);
  };

  const handleFocusNpcInWorld = useCallback((id: NpcId) => {
    setSim((prev) =>
      prev.activeNpcId === id ? prev : { ...prev, activeNpcId: id }
    );
  }, []);

  const handleTalkToNpcFromWorld = useCallback((id: NpcId) => {
    setSim((prev) => ({ ...prev, activeNpcId: id }));
    setDockTab('chat');
    setDockOpen(true);
  }, []);

  const handleSelectDockTabFromBar = (tab: RightDockTab) => {
    if (dockOpen) {
      setDockOpen(false);
    } else {
      setDockTab(tab);
      setDockOpen(true);
    }
  };

  const [chronicleState, setChronicleState] = useState<{
    open: boolean;
    outcome: ChronicleOutcome;
    edition: ChronicleEdition | null;
    loading: boolean;
    error: string | null;
    snapshot: {
      credits: number;
      cityReputation: number;
      questsCompleted: number;
      cluesCount: number;
      cityTime: string;
      weather: WeatherOption;
    };
  }>({
    open: false,
    outcome: 'vault_victory',
    edition: null,
    loading: false,
    error: null,
    snapshot: {
      credits: 500,
      cityReputation: 0,
      questsCompleted: 0,
      cluesCount: 0,
      cityTime: '01:45 AM',
      weather: 'Heavy Neon Rain',
    },
  });

  const generateChronicleEdition = useCallback(
    async (
      outcome: ChronicleOutcome,
      overrides?: { credits?: number; questsCompleted?: number; wantedLevelAtEnd?: number }
    ) => {
      const snap = simRef.current;
      const p = snap.player ?? INITIAL_PLAYER_STATE;
      const credits = overrides?.credits ?? p.credits;
      const questsCompleted =
        overrides?.questsCompleted ??
        Math.max(
          snap.totalQuestsCompleted ?? 0,
          (snap.sideQuests ?? []).filter((q) => q.status === 'completed').length
        );
      const wantedLevelAtEnd = overrides?.wantedLevelAtEnd ?? p.wantedLevel;
      const cityTime = formatCityTime(snap.world.clockMinutes);
      const cityReputation = snap.cityReputation ?? 0;

      setDockOpen(false);
      setChronicleState({
        open: true,
        outcome,
        edition: null,
        loading: true,
        error: null,
        snapshot: {
          credits,
          cityReputation,
          questsCompleted,
          cluesCount: snap.clues.length,
          cityTime,
          weather: snap.world.weather,
        },
      });

      const payload: ChronicleRequest = {
        outcome,
        credits,
        cityReputation,
        questsCompleted,
        completedQuestTitles: (snap.sideQuests ?? [])
          .filter((q) => q.status === 'completed')
          .map((q) => q.title),
        cluesUncovered: snap.clues.map((c) => `${c.title}: ${c.detail}`),
        pier9Arrested: Boolean(snap.worldEffects?.pier9Arrested),
        wantedLevelAtEnd,
        cityTime,
        weather: snap.world.weather,
        npcStandings: NPC_ORDER.map((id) => {
          const prof = NPC_PROFILES[id];
          const rt = snap.npcs[id];
          return {
            id,
            name: prof.name,
            role: prof.role,
            trust: rt.trust,
            emotion: rt.emotion,
            secretUnlocked: rt.secretUnlocked,
            topMemory:
              rt.memories.length > 0
                ? rt.memories[rt.memories.length - 1].fact
                : null,
          };
        }),
        recentRumors: (snap.rumors ?? []).slice(-4).map((r) => r.summary),
      };

      try {
        const res = await fetch(buildApiUrl('/api/chronicle/generate'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = normalizePoliceBranding(await res.json()) as ChronicleEdition & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not print the Hack City Chronicle.');
        }
        setChronicleState((prev) => ({
          ...prev,
          loading: false,
          edition: data,
          error: null,
        }));
      } catch (err) {
        setChronicleState((prev) => ({
          ...prev,
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : 'Network error while contacting the Hack City Chronicle desk.',
        }));
      }
    },
    []
  );

  const handleResetAll = () => {
    director.reset();
    setDirectorTab(null);
    speech.stopSpeaking();
    setApiError(null);
    setLastFailedTurn(null);
    setNpcSpeechBubbles({});
    setWorldToast(null);
    setZoyaFollowing(false);
    setGroupPartnerId(null);
    setPhoneOpen(false);
    setCompanionSkillCooldownUntil(0);
    setChronicleState((prev) => ({ ...prev, open: false, edition: null, error: null }));
    const fresh = createFreshState();
    setSim(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors
    }
  };

  const handleRetryLast = () => {
    if (!lastFailedTurn) return;
    void sendMessageToNpc(lastFailedTurn.text, {
      isRetry: true,
      targetNpcId: lastFailedTurn.npcId,
    });
  };

  const handleSendTranscriptToNpc = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setDockTab('chat');
      setDockOpen(true);
      void sendMessageToNpc(clean);
    },
    [sendMessageToNpc]
  );

  const handleCompletePier9Sting = useCallback(() => {
    const now = Date.now();
    setSim((prev) => {
      const prevEffects = prev.worldEffects ?? DEFAULT_WORLD_EFFECTS;
      if (prevEffects.pier9Arrested) return prev;
      const cityTime = formatCityTime(prev.world.clockMinutes);
      const prevPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      return {
        ...prev,
        world: {
          ...prev.world,
          cityEvent: 'Quiet Night',
        },
        worldEffects: {
          ...prevEffects,
          pier9StingActive: false,
          pier9Arrested: true,
        },
        player: {
          ...prevPlayer,
          credits: prevPlayer.credits + 250,
        },
        newsFeed: [
          ...(prev.newsFeed ?? []),
          {
            id: `news-pier9-${now}`,
            category: 'BREAKING' as const,
            headline:
              'HEIST BUSTED! Civilian ally & Inspector Arjun intercept the getaway boat at Harbor Pier 9 (+250₡ reward).',
            cityTime,
            createdAt: now,
          },
        ].slice(-12),
        npcs: {
          ...prev.npcs,
          marcus: (() => {
            const compacted = compactNpcMemories(
              [
                ...prev.npcs.marcus.memories,
                {
                  id: `mem-pier9-${now}`,
                  fact: 'Player intercepted the getaway boat at Harbor Pier 9 and helped arrest the heist crew.',
                  cityTime,
                  emotionAtTime: 'Friendly',
                  createdAt: now,
                },
              ],
              prev.npcs.marcus.longTermSummary
            );
            return {
              ...prev.npcs.marcus,
              trust: Math.min(100, prev.npcs.marcus.trust + 15),
              emotion: 'Friendly' as const,
              memories: compacted.memories,
              longTermSummary: compacted.longTermSummary,
            };
          })(),
        },
      };
    });
    playMissionCompleteSound(false);
    playCashEarnedSound();
    showToast(
      'CASE CLOSED! HCPD busted the Downtown Bank Heist crew at Harbor Pier 9 (+250₡)!'
    );
  }, [showToast]);

  const handleLogLiveExchange = useCallback(
    (npcId: NpcId, playerText: string | null, npcText: string | null) => {
      if (!playerText && !npcText) return;
      const now = Date.now();
      if (npcText) {
        triggerNpcBubble(npcId, npcText);
      }

      setSim((prev) => {
        const cityTime = formatCityTime(prev.world.clockMinutes);
        const added: ChatMessage[] = [];
        if (playerText) {
          added.push({
            id: `live-p-${now}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'player',
            text: playerText,
            cityTime,
            createdAt: now,
          });
        }
        if (npcText) {
          added.push({
            id: `live-n-${now}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'npc',
            text: npcText,
            cityTime,
            createdAt: now + 1,
            lang: /[\u0900-\u097F]/.test(npcText) ? 'hi-IN' : 'en-US',
          });
        }
        return {
          ...prev,
          npcs: {
            ...prev.npcs,
            [npcId]: {
              ...prev.npcs[npcId],
              messages: [...prev.npcs[npcId].messages, ...added].slice(
                -MAX_MESSAGES_PER_NPC
              ),
            },
          },
        };
      });

      // Extract trust, emotion, memories, clues, rumors & world actions from the Live Voice turn
      const snap = simRef.current;
      const targetNpc = snap.npcs[npcId];
      const profile = NPC_PROFILES[npcId];
      void fetch(buildApiUrl('/api/npc/extract-voice-memory'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcId,
          playerText: playerText || '',
          npcText: npcText || '',
          world: {
            formattedTime: formatCityTime(snap.world.clockMinutes),
            weather: snap.world.weather,
            cityEvent: snap.world.cityEvent,
          },
          currentTrust: targetNpc.trust,
          currentEmotion: targetNpc.emotion,
          secretUnlocked: targetNpc.secretUnlocked,
          memories: targetNpc.memories
            .slice(-MEMORY_KEEP_KEY_FACTS)
            .map((m) => m.fact),
          longTermSummary: targetNpc.longTermSummary,
        }),
      })
        .then(async (res) => res.ok ? normalizePoliceBranding(await res.json()) : null)
        .then((extracted: VoiceMemoryExtractResponse | null) => {
          if (!extracted) return;
          const ts = Date.now();
          let toastMsg: string | null = null;

          setSim((prev) => {
            const target = prev.npcs[npcId];
            const replyTime = formatCityTime(prev.world.clockMinutes);
            const nextTrust = Math.max(
              0,
              Math.min(100, target.trust + extracted.trustChange)
            );
            const nextMemories = [...target.memories];
            if (extracted.newMemoryFact) {
              const norm = extracted.newMemoryFact.toLowerCase().trim();
              if (!nextMemories.some((m) => m.fact.toLowerCase().trim() === norm)) {
                nextMemories.push({
                  id: `vmem-${ts}-${Math.random().toString(36).slice(2, 6)}`,
                  fact: extracted.newMemoryFact,
                  cityTime: replyTime,
                  emotionAtTime: extracted.emotion,
                  createdAt: ts,
                });
              }
            }

            const isBlockedFromSecrets =
              (target.contradictionsCaught ?? 0) >= 2 ||
              (prev.cityReputation ?? 0) < -50;
            const nextClues = [...prev.clues];
            if (extracted.discoveredClue && !isBlockedFromSecrets) {
              const exists = nextClues.some(
                (c) =>
                  c.sourceNpcId === npcId ||
                  c.title.toLowerCase() ===
                    extracted.discoveredClue!.title.toLowerCase()
              );
              if (!exists) {
                nextClues.push({
                  id: `vclue-${ts}-${Math.random().toString(36).slice(2, 6)}`,
                  sourceNpcId: npcId,
                  sourceNpcName: profile.shortName,
                  title: extracted.discoveredClue.title,
                  detail: extracted.discoveredClue.detail,
                  cityTime: replyTime,
                  discoveredAt: ts,
                });
              }
            }

            const prevEffects = prev.worldEffects ?? DEFAULT_WORLD_EFFECTS;
            const { nextEffects, toast } = applyWorldAction(
              extracted.worldAction,
              prevEffects
            );
            if (toast) toastMsg = toast;

            const nextRumors: StreetRumor[] = [...(prev.rumors ?? [])];
            if (extracted.rumorSpread) {
              const norm = extracted.rumorSpread.toLowerCase().trim();
              if (!nextRumors.some((r) => r.summary.toLowerCase().trim() === norm)) {
                nextRumors.push({
                  id: `vrumor-${ts}-${Math.random().toString(36).slice(2, 6)}`,
                  fromNpcId: npcId,
                  fromNpcName: profile.shortName,
                  summary: extracted.rumorSpread,
                  sentiment: extracted.trustChange < 0 ? 'hostile' : 'positive',
                  cityTime: replyTime,
                  createdAt: ts,
                });
              }
            }

            const compactedVoice = compactNpcMemories(
              nextMemories,
              target.longTermSummary
            );

            const updatedVoiceNpcs = applyLowReputationHostility(
              {
                ...prev.npcs,
                [npcId]: {
                  ...target,
                  trust: nextTrust,
                  emotion: extracted.emotion,
                  memories: compactedVoice.memories,
                  longTermSummary: compactedVoice.longTermSummary,
                  secretUnlocked:
                    target.secretUnlocked ||
                    (!isBlockedFromSecrets && extracted.secretRevealed),
                  lastTrustDelta: extracted.trustChange,
                },
              },
              prev.cityReputation ?? 0
            );

            return {
              ...prev,
              clues: nextClues,
              rumors: nextRumors.slice(-12),
              worldEffects: nextEffects,
              npcs: updatedVoiceNpcs,
            };
          });

          if (
            extracted.worldAction === 'zoya_follow' ||
            extracted.worldAction === 'zoya_stay' ||
            extracted.worldAction === 'zoya_distract_cops' ||
            extracted.worldAction === 'zoya_chai_heal' ||
            extracted.worldAction === 'zoya_dance'
          ) {
            executeZoyaCommand(extracted.worldAction, true);
          } else if (toastMsg) {
            showToast(toastMsg);
          }
        })
        .catch(() => {
          // Non-blocking background sync
        });
    },
    [applyWorldAction, executeZoyaCommand, showToast, triggerNpcBubble]
  );

  const handleSpatialObservation = useCallback(
    (obs: {
      type: SpatialObservationType;
      npcId: NpcId;
      summary: string;
    }) => {
      if (obs.type === 'speeding') return;
      const now = Date.now();
      const repDelta =
        obs.type === 'car_hit_npc'
          ? -10
          : obs.type === 'crash'
            ? -4
            : 0;
      const trustPenalty =
        obs.type === 'car_hit_npc'
          ? obs.npcId === 'marcus'
            ? 15
            : 12
          : obs.type === 'crash'
            ? 3
            : 0;

      setSim((prev) => {
        const cityTime = formatCityTime(prev.world.clockMinutes);
        const event: WorldObservationEvent = {
          id: `obs-${now}-${Math.random().toString(36).slice(2, 6)}`,
          type: obs.type,
          npcId: obs.npcId,
          summary: obs.summary,
          cityTime,
          createdAt: now,
        };
        const target = prev.npcs[obs.npcId];
        const nextTrust = Math.max(0, target.trust - trustPenalty);
        const nextEmotion =
          obs.type === 'car_hit_npc'
            ? obs.npcId === 'elena' || obs.npcId === 'aarav'
              ? 'Panicked'
              : 'Angry'
            : obs.type === 'crash'
              ? 'Angry'
              : target.emotion;

        const nextMemories = [...target.memories];
        const nextRumors = [...(prev.rumors ?? [])];
        if (obs.type === 'car_hit_npc') {
          const alreadyLoggedRecently = target.memories.some(
            (m) =>
              m.fact.toLowerCase().includes('struck') &&
              now - m.createdAt < 45_000
          );
          if (!alreadyLoggedRecently) {
            nextMemories.push({
              id: `mem-hit-${now}-${Math.random().toString(36).slice(2, 6)}`,
              fact: obs.summary,
              cityTime,
              emotionAtTime: nextEmotion,
              createdAt: now,
            });
          }
          nextRumors.push({
            id: `rumor-hit-${now}-${Math.random().toString(36).slice(2, 6)}`,
            fromNpcId: obs.npcId,
            fromNpcName: NPC_PROFILES[obs.npcId].shortName,
            summary: `Word on the street: player recklessly hit ${NPC_PROFILES[obs.npcId].shortName} with a car!`,
            sentiment: 'hostile',
            cityTime,
            createdAt: now,
          });
        }

        const prevPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        let nextWanted = prevPlayer.wantedLevel ?? 0;
        let nextWantedReason = prevPlayer.wantedReason ?? null;
        if (obs.type === 'car_hit_npc') {
          if (obs.npcId === 'marcus') {
            nextWanted = collisionWantedLevel(nextWanted,'officer_collision',MAX_WANTED_STARS);
            nextWantedReason = 'Assault on HCPD Officer';
          } else {
            nextWanted = collisionWantedLevel(nextWanted,'npc_collision',MAX_WANTED_STARS);
            nextWantedReason = `Vehicular Assault on ${NPC_PROFILES[obs.npcId].shortName}`;
          }
        }

        const compactedObs = compactNpcMemories(
          nextMemories,
          target.longTermSummary
        );
        const nextReputation = Math.max(
          -100,
          Math.min(100, (prev.cityReputation ?? 0) + repDelta)
        );
        const updatedNpcs = applyLowReputationHostility(
          {
            ...prev.npcs,
            [obs.npcId]: {
              ...target,
              trust: nextTrust,
              emotion: nextEmotion,
              lastTrustDelta:
                trustPenalty > 0 ? -trustPenalty : target.lastTrustDelta,
              memories: compactedObs.memories,
              longTermSummary: compactedObs.longTermSummary,
            },
          },
          nextReputation
        );

        return {
          ...prev,
          observations: [...(prev.observations ?? []), event].slice(-12),
          rumors: nextRumors.slice(-12),
          cityReputation: nextReputation,
          player: {
            ...prevPlayer,
            wantedLevel: nextWanted,
            wantedReason: nextWantedReason,
          },
          npcs: updatedNpcs,
        };
      });

      const npcName = NPC_PROFILES[obs.npcId].shortName;
      if (obs.type === 'car_hit_npc') {
        const stars = 1;
        showToast(
          `CRIME! You hit ${npcName} with your car — HCPD wanted level +${stars}★! (-${trustPenalty} trust)`
        );
      } else if (obs.type === 'crash') {
        showToast(`${npcName} saw your wreck nearby! (-3 trust, -4 rep)`);
      }
    },
    [showToast]
  );

  const handleCitizenHit = useCallback(
    (citizenName: string, vehicleName: string) => {
      const currPlayer = simRef.current.player ?? INITIAL_PLAYER_STATE;
      const nextStars = collisionWantedLevel(currPlayer.wantedLevel ?? 0,'civilian_collision',MAX_WANTED_STARS);
      setSim((prev) => {
        const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
        const nextReputation = Math.max(
          -100,
          Math.min(100, (prev.cityReputation ?? 0) - 3)
        );
        return {
          ...prev,
          cityReputation: nextReputation,
          player: {
            ...p,
            wantedLevel: collisionWantedLevel(p.wantedLevel ?? 0,'civilian_collision',MAX_WANTED_STARS),
            wantedReason: `Hit-and-Run on ${citizenName}`,
          },
          npcs: applyLowReputationHostility(prev.npcs, nextReputation),
        };
      });
      showToast(
        `CRIME! Hit ${citizenName} with the ${vehicleName} — HCPD Pursuit (${nextStars}★) chasing you!`
      );
    },
    [showToast]
  );

  const handlePoliceCarHit = useCallback((vehicleName: string) => {
    setSim(prev => {
      const p = prev.player ?? INITIAL_PLAYER_STATE;
      return {...prev, player: {...p,
        wantedLevel: collisionWantedLevel(p.wantedLevel ?? 0,'officer_collision',MAX_WANTED_STARS),
        wantedReason: 'Collision with HCPD Police Vehicle',
      }};
    });
    showToast(`CRIME! Hit a HCPD police car with the ${vehicleName} — HCPD wanted level +1★.`);
  }, [showToast]);

  const handlePlayerArrested = useCallback(() => {
    const snap = simRef.current;
    const p = snap.player ?? INITIAL_PLAYER_STATE;
    const stars = Math.max(1, p.wantedLevel ?? 1);
    const sentenceSec =
      stars >= 5 ? 36 : stars === 4 ? 32 : stars === 3 ? 28 : stars === 2 ? 22 : 16;
    const bail =
      stars >= 5 ? 320 : stars === 4 ? 260 : stars === 3 ? 200 : stars === 2 ? 140 : 80;
    const reason = p.wantedReason || 'Hit-and-Run & Reckless Driving';
    const now = Date.now();

    setDockOpen(false);
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      const cityTime = formatCityTime(prev.world.clockMinutes);
      const compactedArrest = compactNpcMemories(
        [
          ...prev.npcs.marcus.memories,
          {
            id: `mem-arrest-${now}`,
            fact: `HCPD patrol units busted the player and locked them in HCPD Lockup for: ${reason}.`,
            cityTime,
            emotionAtTime: 'Suspicious',
            createdAt: now,
          },
        ],
        prev.npcs.marcus.longTermSummary
      );
      return {
        ...prev,
        player: {
          ...currPlayer,
          wantedLevel: 0,
          wantedReason: reason,
          lockupUntil: now + sentenceSec * 1000,
          bailCost: bail,
        },
        npcs: {
          ...prev.npcs,
          marcus: {
            ...prev.npcs.marcus,
            trust: Math.max(0, prev.npcs.marcus.trust - 5),
            emotion: 'Suspicious',
            memories: compactedArrest.memories,
            longTermSummary: compactedArrest.longTermSummary,
          },
        },
      };
    });

    if (stars >= 5) {
      showToast(
        'BUSTED AT 5 STARS! HCPD maximum-security takedown — printing the Hack City Chronicle!'
      );
      void generateChronicleEdition('busted_five_stars', {
        wantedLevelAtEnd: stars,
      });
    } else {
      showToast(
        `BUSTED! Locked in HCPD Lockup for ${sentenceSec}s (${reason}) — serve time or pay ${bail}₡ bail!`
      );
    }
  }, [showToast, generateChronicleEdition]);

  const handleEvadePolice = useCallback(() => {
    const curr = simRef.current.player ?? INITIAL_PLAYER_STATE;
    const nextStars = Math.max(0, (curr.wantedLevel ?? 0) - 1);
    setSim((prev) => {
      const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
      const reduced = Math.max(0, (p.wantedLevel ?? 0) - 1);
      return {
        ...prev,
        player: {
          ...p,
          wantedLevel: reduced,
          wantedReason: reduced === 0 ? null : p.wantedReason,
        },
      };
    });
    showToast(
      nextStars === 0
        ? 'Escaped HCPD! Wanted status cleared.'
        : `HCPD losing your trail — Wanted level dropped to ${nextStars}★!`
    );
  }, [showToast]);

  const handlePayBail = useCallback(() => {
    const snap = simRef.current;
    const p = snap.player ?? INITIAL_PLAYER_STATE;
    const bail = p.bailCost || 80;
    if (p.credits < bail) {
      showToast(`Not enough credits for bail (need ${bail} CR). Wait out your sentence.`);
      return;
    }
    setSim((prev) => {
      const curr = prev.player ?? { ...INITIAL_PLAYER_STATE };
      return {
        ...prev,
        player: {
          ...curr,
          credits: Math.max(0, curr.credits - bail),
          lockupUntil: 0,
          bailCost: 0,
          wantedLevel: 0,
          wantedReason: null,
        },
      };
    });
    showToast(`Bail paid (-${bail} CR)! Released from HCPD Lockup — drive safely!`);
  }, [showToast]);

  const handleReleaseFromLockup = useCallback(() => {
    const snap = simRef.current;
    const hadSentence = (snap.player?.lockupUntil ?? 0) > 0;
    setSim((prev) => {
      const curr = prev.player ?? { ...INITIAL_PLAYER_STATE };
      if (curr.lockupUntil === 0 && !curr.wantedReason) return prev;
      return {
        ...prev,
        player: {
          ...curr,
          lockupUntil: 0,
          bailCost: 0,
          wantedLevel: 0,
          wantedReason: null,
        },
      };
    });
    if (hadSentence) {
      showToast('Sentence served! Released outside HCPD Lockup.');
    }
  }, [showToast]);

  const handleCompleteSideQuest = useCallback(
    (questId: string) => {
      const current = simRef.current;
      const quest = (current.sideQuests ?? []).find(
        (q) => q.id === questId && q.status === 'active'
      );
      if (!quest) return;

      const now = Date.now();
      const basePayout = quest.bonusCredits ?? 120;
      const speedBonus =
        quest.expiresAt && quest.expiresAt - now > 15_000 ? 40 : 0;
      const totalCredits = basePayout + speedBonus;

      const isFinaleQuest = quest.questType === 'finale';
      const nextCreditsTotal = (current.player?.credits ?? 500) + totalCredits;
      const nextCompletedCount =
        Math.max(
          current.totalQuestsCompleted ?? 0,
          (current.sideQuests ?? []).filter((q) => q.status === 'completed').length
        ) + 1;

      setSim((prev) => {
        if(!prev.sideQuests?.some(q=>q.id===questId&&q.status==='active'))return prev;
        const cityTime = formatCityTime(prev.world.clockMinutes);
        const target = prev.npcs[quest.giverNpcId];
        const prevPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        const prevCompleted = Math.max(
          prev.totalQuestsCompleted ?? 0,
          (prev.sideQuests ?? []).filter((q) => q.status === 'completed').length
        );
        const compactedQuest = compactNpcMemories(
          [
            ...target.memories,
            {
              id: `mem-quest-${now}`,
              fact: isFinaleQuest
                ? `Player pulled off the legendary Downtown Vault Finale at Vice City Bank Plaza (+${totalCredits}₡)!`
                : `Player completed "${quest.title}" at ${quest.targetLabel} (+${totalCredits}₡).`,
              cityTime,
              emotionAtTime: 'Friendly',
              createdAt: now,
            },
          ],
          target.longTermSummary
        );
        return {
          ...prev,
          cityReputation: Math.max(
            -100,
            Math.min(100, (prev.cityReputation ?? 0) + (isFinaleQuest ? 20 : 12))
          ),
          totalQuestsCompleted: prevCompleted + 1,
          finaleCompleted: prev.finaleCompleted || isFinaleQuest,
          player: {
            ...prevPlayer,
            credits: prevPlayer.credits + totalCredits,
            wantedLevel: isFinaleQuest ? 0 : prevPlayer.wantedLevel,
            wantedReason: isFinaleQuest ? null : prevPlayer.wantedReason,
          },
          sideQuests: (prev.sideQuests ?? []).map((q) =>
            q.id === questId ? { ...q, status: 'completed' } : q
          ),
          newsFeed: [
            ...(prev.newsFeed ?? []),
            {
              id: `news-quest-${now}`,
              category: isFinaleQuest ? ('BREAKING' as const) : ('QUEST' as const),
              headline: isFinaleQuest
                ? `DOWNTOWN VAULT FINALE! Midnight legend clears Vice City Bank Vault for +${totalCredits}₡ as HCPD scrambles!`
                : quest.questType === 'street_race' || quest.questType === 'getaway'
                  ? `Midnight speed run! "${quest.title}" cleared at ${quest.targetLabel} before the clock ran out (+${totalCredits}₡).`
                  : `City contract completed: "${quest.title}" wrapped at ${quest.targetLabel} for ${quest.giverNpcName} (+${totalCredits}₡).`,
              cityTime,
              createdAt: now,
            },
          ].slice(-12),
          npcs: {
            ...prev.npcs,
            [quest.giverNpcId]: {
              ...target,
              trust: Math.min(100, target.trust + 12),
              emotion: 'Friendly',
              lastTrustDelta: 12,
              memories: compactedQuest.memories,
              longTermSummary: compactedQuest.longTermSummary,
            },
          },
        };
      });

      playMissionCompleteSound(isFinaleQuest);
      playCashEarnedSound();

      if (isFinaleQuest) {
        triggerNpcBubble(
          'marco',
          'You actually cracked the Downtown Vault!! The whole city is going to read about tonight!'
        );
        showToast(
          `DOWNTOWN VAULT FINALE COMPLETE (+${totalCredits}₡)! Printing your Hack City Chronicle...`
        );
        void generateChronicleEdition('vault_victory', {
          credits: nextCreditsTotal,
          questsCompleted: nextCompletedCount,
          wantedLevelAtEnd: current.player?.wantedLevel ?? 0,
        });
      } else {
        triggerNpcBubble(
          quest.giverNpcId,
          `Solid work on "${quest.title}" — ${totalCredits}₡ wired straight to your wallet!`
        );
        showToast(
          `Quest Complete: ${quest.title}! (+${totalCredits}₡${speedBonus > 0 ? ' incl. Speed Bonus' : ''}, +12 Trust)`
        );
      }
    },
    [showToast, triggerNpcBubble, generateChronicleEdition]
  );

  const handleQuestExpired = useCallback(
    (questId: string) => {
      const current = simRef.current;
      const quest = (current.sideQuests ?? []).find(
        (q) => q.id === questId && q.status === 'active'
      );
      if (!quest) return;

      const now = Date.now();
      setSim((prev) => {
        const cityTime = formatCityTime(prev.world.clockMinutes);
        return {
          ...prev,
          sideQuests: (prev.sideQuests ?? []).map((q) =>
            q.id === questId ? { ...q, status: 'failed' } : q
          ),
          newsFeed: [
            ...(prev.newsFeed ?? []),
            {
              id: `news-qfail-${now}`,
              category: 'STREET' as const,
              headline: `Timed run "${quest.title}" expired before reaching ${quest.targetLabel}.`,
              cityTime,
              createdAt: now,
            },
          ].slice(-12),
        };
      });

      showToast(`TIME UP! "${quest.title}" expired!`);
    },
    [showToast]
  );

  const handleBuyNitroArmor = useCallback(() => {
    const snap = simRef.current;
    const prevEffects = snap.worldEffects ?? DEFAULT_WORLD_EFFECTS;
    const player = snap.player ?? INITIAL_PLAYER_STATE;
    if (prevEffects.bansheeNitroArmor) {
      showToast('Turbo Banshee already has Nitro & Armor equipped!');
      return;
    }
    if (player.credits < NITRO_ARMOR_COST) {
      showToast(`Need ${NITRO_ARMOR_COST}₡ for Nitro & Armor (you have ${player.credits}₡).`);
      return;
    }
    const now = Date.now();
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      const cityTime = formatCityTime(prev.world.clockMinutes);
      return {
        ...prev,
        worldEffects: {
          ...(prev.worldEffects ?? DEFAULT_WORLD_EFFECTS),
          bansheeTuned: true,
          bansheeNitroArmor: true,
        },
        player: {
          ...currPlayer,
          credits: Math.max(0, currPlayer.credits - NITRO_ARMOR_COST),
        },
        newsFeed: [
          ...(prev.newsFeed ?? []),
          {
            id: `news-nitro-${now}`,
            category: 'ACTION' as const,
            headline:
              'Neon Docks Garage bolts armored plates & twin nitro onto a matte-black ’86 Turbo Banshee.',
            cityTime,
            createdAt: now,
          },
        ].slice(-12),
      };
    });
    triggerNpcBubble(
      'marco',
      'Twin nitro & reinforced steel plates bolted onto the Banshee — go tear up the strip!'
    );
    showToast(
      `Nitro & Armor equipped (-${NITRO_ARMOR_COST}₡)! Turbo Banshee gets +50% speed & -60% crash damage!`
    );
  }, [showToast, triggerNpcBubble]);

  const handleBuyEspressoBoost = useCallback(() => {
    const snap = simRef.current;
    const player = snap.player ?? INITIAL_PLAYER_STATE;
    if (player.credits < ESPRESSO_BOOST_COST) {
      showToast(
        `Need ${ESPRESSO_BOOST_COST}₡ for an Espresso Stamina Boost (you have ${player.credits}₡).`
      );
      return;
    }
    const now = Date.now();
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      return {
        ...prev,
        worldEffects: {
          ...(prev.worldEffects ?? DEFAULT_WORLD_EFFECTS),
          espressoBoostUntil: now + 90_000,
        },
        player: {
          ...currPlayer,
          credits: Math.max(0, currPlayer.credits - ESPRESSO_BOOST_COST),
          stamina: 100,
          staminaSurgeUntil: Math.max(currPlayer.staminaSurgeUntil, now + 90_000),
        },
      };
    });
    triggerNpcBubble(
      'elena',
      'Triple-shot midnight oat espresso — full stamina & turbo sprint for 90 seconds!'
    );
    showToast(
      `Espresso Stamina Boost (-${ESPRESSO_BOOST_COST}₡)! 100% Stamina + 90s Sprint Surge active!`
    );
  }, [showToast, triggerNpcBubble]);

  const handleBuyBribePass = useCallback(() => {
    const snap = simRef.current;
    const player = snap.player ?? INITIAL_PLAYER_STATE;
    const owned = player.policeBribePasses ?? 0;
    if (owned >= MAX_POLICE_BRIBE_PASSES) {
      showToast(`Already carrying max ${MAX_POLICE_BRIBE_PASSES} Police Bribe Passes.`);
      return;
    }
    if (player.credits < POLICE_BRIBE_PASS_COST) {
      showToast(
        `Need ${POLICE_BRIBE_PASS_COST}₡ for a Police Bribe Pass (you have ${player.credits}₡).`
      );
      return;
    }
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      return {
        ...prev,
        player: {
          ...currPlayer,
          credits: Math.max(0, currPlayer.credits - POLICE_BRIBE_PASS_COST),
          policeBribePasses: Math.min(
            MAX_POLICE_BRIBE_PASSES,
            (currPlayer.policeBribePasses ?? 0) + 1
          ),
        },
      };
    });
    triggerNpcBubble(
      'marco',
      'Keep that HCPD dispatch pass tucked away—flashes it on the radio and drops 2 stars fast.'
    );
    showToast(
      `Bought Police Bribe Pass (-${POLICE_BRIBE_PASS_COST}₡)! Use from Wanted HUD or Inventory to clear 2★!`
    );
  }, [showToast, triggerNpcBubble]);

  const handleUseBribePass = useCallback(() => {
    const snap = simRef.current;
    const player = snap.player ?? INITIAL_PLAYER_STATE;
    if ((player.policeBribePasses ?? 0) <= 0) {
      showToast("No Police Bribe Passes left — buy one from Vikram's Garage.");
      return;
    }
    if ((player.wantedLevel ?? 0) <= 0) {
      showToast('No active Police Heat right now — save your Bribe Pass!');
      return;
    }
    const nextStars = Math.max(0, player.wantedLevel - 2);
    const now = Date.now();
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      const reduced = Math.max(0, (currPlayer.wantedLevel ?? 0) - 2);
      const cityTime = formatCityTime(prev.world.clockMinutes);
      return {
        ...prev,
        player: {
          ...currPlayer,
          policeBribePasses: Math.max(0, (currPlayer.policeBribePasses ?? 1) - 1),
          wantedLevel: reduced,
          wantedReason: reduced === 0 ? null : currPlayer.wantedReason,
        },
        newsFeed: [
          ...(prev.newsFeed ?? []),
          {
            id: `news-bribe-pass-${now}`,
            category: 'STREET' as const,
            headline:
              'Mysterious HCPD channel override pulls pursuit cruisers off a midnight chase (-2★ Heat).',
            cityTime,
            createdAt: now,
          },
        ].slice(-12),
      };
    });
    showToast(
      nextStars === 0
        ? 'Police Bribe Pass used! All Wanted Stars cleared!'
        : `Police Bribe Pass used! Heat dropped by 2★ to ${nextStars}★!`
    );
  }, [showToast]);

  const handleResprayCoolDown = useCallback(() => {
    const snap = simRef.current;
    const player = snap.player ?? INITIAL_PLAYER_STATE;
    if ((player.wantedLevel ?? 0) <= 0) {
      showToast('Your ride is clean — no active Police Heat to respray!');
      return;
    }
    if (player.credits < RESPRAY_COOLDOWN_COST) {
      showToast(
        `Need ${RESPRAY_COOLDOWN_COST}₡ for Respray & Cool Down (you have ${player.credits}₡). Hide in a teal Alley for 20s instead!`
      );
      return;
    }
    const now = Date.now();
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      const cityTime = formatCityTime(prev.world.clockMinutes);
      return {
        ...prev,
        player: {
          ...currPlayer,
          credits: Math.max(0, currPlayer.credits - RESPRAY_COOLDOWN_COST),
          wantedLevel: 0,
          wantedReason: null,
        },
        newsFeed: [
          ...(prev.newsFeed ?? []),
          {
            id: `news-respray-${now}`,
            category: 'STREET' as const,
            headline:
              'Fresh midnight paint & swapped plates at Vikram’s Neon Docks Garage wipe a HCPD pursuit cold.',
            cityTime,
            createdAt: now,
          },
        ].slice(-12),
      };
    });
    triggerNpcBubble(
      'marco',
      'Fresh coat of midnight paint & clean plates — HCPD scanners won’t recognize a bolt!'
    );
    showToast(
      `Respray & Cool Down (-${RESPRAY_COOLDOWN_COST}₡)! All Police Heat cleared!`
    );
  }, [showToast, triggerNpcBubble]);

  const handleClearHeat = useCallback(
    (source: 'alley' | 'respray') => {
      const now = Date.now();
      setSim((prev) => {
        const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        const cityTime = formatCityTime(prev.world.clockMinutes);
        return {
          ...prev,
          player: {
            ...currPlayer,
            wantedLevel: 0,
            wantedReason: null,
          },
          newsFeed: [
            ...(prev.newsFeed ?? []),
            {
              id: `news-heatclear-${now}`,
              category: 'STREET' as const,
              headline:
                source === 'alley'
                  ? 'Suspect vanishes into Hack City’s back-alleys — HCPD calls off the midnight pursuit.'
                  : 'HCPD pursuit aborted after suspect vanishes near Neon Docks Garage.',
              cityTime,
              createdAt: now,
            },
          ].slice(-12),
        };
      });
      showToast(
        source === 'alley'
          ? 'Hidden in shadows for 20s — HCPD called off the search! All Police Heat cleared!'
          : 'Police Heat cleared!'
      );
    },
    [showToast]
  );

  const handleBribeCredits = useCallback(
    (amount: number) => {
      const snap = simRef.current;
      const p = snap.player ?? INITIAL_PLAYER_STATE;
      if (p.credits < amount) {
        showToast(`Not enough credits — you have ${p.credits}₡.`);
        return;
      }
      const npcName = NPC_PROFILES[snap.activeNpcId].shortName.split(' ')[0];
      void sendMessageToNpc(
        `Slides ${amount}₡ across to ${npcName}: "Take this ${amount}₡ and tell me what you really know about tonight."`,
        {
          specialAction: {
            type: 'bribe_credits',
            creditsOffered: amount,
          },
          playerActionTag: {
            kind: 'bribe',
            label: `Offered ${amount}₡ Bribe`,
          },
        }
      );
    },
    [sendMessageToNpc, showToast]
  );

  const handleGiftItem = useCallback(
    (item: InventoryItem) => {
      const snap = simRef.current;
      const p = snap.player ?? INITIAL_PLAYER_STATE;
      const ownedQty =
        item.id === 'trauma_medkit'
          ? p.medicalKits
          : (p.inventory ?? []).find((i) => i.id === item.id)?.quantity ?? 0;
      if (ownedQty <= 0) {
        showToast(`You don't have any ${item.name} left.`);
        return;
      }
      void sendMessageToNpc(
        `Hands over ${item.name}: "Brought this for you—figured you could use it on tonight's shift."`,
        {
          specialAction: {
            type: 'gift_item',
            itemId: item.id,
            itemName: item.name,
            itemDescription: item.description,
          },
          playerActionTag: {
            kind: 'gift',
            label: `Gifted ${item.name}`,
          },
        }
      );
    },
    [sendMessageToNpc, showToast]
  );

  const handlePresentClue = useCallback(
    (clue: SharedClue) => {
      void sendMessageToNpc(
        `Confronts you with evidence [${clue.title}]: "${clue.detail}" (from ${clue.sourceNpcName}). Don't lie to me—what do you have to say about this?`,
        {
          specialAction: {
            type: 'present_clue',
            clueId: clue.id,
            clueTitle: clue.title,
            clueDetail: clue.detail,
            clueSourceNpcName: clue.sourceNpcName,
          },
          playerActionTag: {
            kind: 'clue',
            label: `Presented Clue: ${clue.title}`,
          },
        }
      );
    },
    [sendMessageToNpc]
  );

  const handleGenerateAutoSideQuest = useCallback(
    (forceReplaceActive = false, forceTimedAction = false, jobKind?:Job['kind']) => {
      const current = simRef.current;
      const now = Date.now();
      const prevPlayer = current.player ?? INITIAL_PLAYER_STATE;
      if (!forceReplaceActive && (prevPlayer.lockupUntil ?? 0) > now) return;

      const existing = current.sideQuests ?? [];
      if (!forceReplaceActive && existing.some((q) => q.status === 'active')) {
        return;
      }

      const cityTime = formatCityTime(current.world.clockMinutes);
      const { quest, speechLine } = generateAutomaticSideQuest({
        existingQuests: existing,
        cityTime,
        weather: current.world.weather,
        cityEvent: current.world.cityEvent,
        forceTimedAction,jobKind,
      });

      setSim((prev) => {
        const list = prev.sideQuests ?? [];
        const baseList = forceReplaceActive
          ? list.filter((q) => q.status !== 'active')
          : list;
        if (!forceReplaceActive && baseList.some((q) => q.status === 'active')) {
          return prev;
        }
        const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        return {
          ...prev,
          sideQuests: [...baseList, quest].slice(-10),
          player: currPlayer,
        };
      });

      triggerNpcBubble(quest.giverNpcId, speechLine);
      showToast(
        quest.job ? `${quest.title} · ${quest.timeLimitSeconds}s · ${quest.job.kind==='cargo'?'Load at '+quest.job.stops[0].label+' → '+quest.targetLabel:quest.objectiveText}` : quest.timeLimitSeconds
          ? `TIMED ${quest.questType === 'getaway' ? 'GETAWAY' : 'STREET RACE'}: "${quest.title}" (${quest.timeLimitSeconds}s) → ${quest.targetLabel} (+${quest.bonusCredits ?? 200}₡)!`
          : `New Side Quest from ${quest.giverNpcName}: "${quest.title}" → ${quest.targetLabel}!`
      );
    },
    [showToast, triggerNpcBubble]
  );

  const handleTriggerAutonomousBanter = useCallback(
    async (opts?: {
      fromNpcId?: NpcId;
      toNpcId?: NpcId;
      isAuto?: boolean;
    }) => {
      if (banterBusyRef.current) return;

      const nowCheck = Date.now();
      const elapsed = nowCheck - lastAutonomousBanterAtRef.current;
      if (elapsed < BANTER_COOLDOWN_MS) {
        if (!opts?.isAuto) {
          const secsLeft = Math.ceil((BANTER_COOLDOWN_MS - elapsed) / 1000);
          showToast(
            `Autonomous NPC banter on cooldown — ${secsLeft}s remaining.`
          );
        }
        return;
      }

      const positions = liveNpcPositionsRef.current;
      let fromNpcId: NpcId | null = null;
      let toNpcId: NpcId | null = null;

      if (opts?.fromNpcId && opts?.toNpcId && opts.fromNpcId !== opts.toNpcId) {
        const posA = positions[opts.fromNpcId];
        const posB = positions[opts.toNpcId];
        if (
          posA &&
          posB &&
          Math.hypot(posA.x - posB.x, posA.y - posB.y) <= BANTER_PROXIMITY_RANGE
        ) {
          fromNpcId = opts.fromNpcId;
          toNpcId = opts.toNpcId;
        }
      } else {
        let bestDist = Infinity;
        for (let i = 0; i < NPC_ORDER.length; i += 1) {
          for (let j = i + 1; j < NPC_ORDER.length; j += 1) {
            const idA = NPC_ORDER[i];
            const idB = NPC_ORDER[j];
            const posA = positions[idA];
            const posB = positions[idB];
            if (!posA || !posB) continue;
            const d = Math.hypot(posA.x - posB.x, posA.y - posB.y);
            if (d <= BANTER_PROXIMITY_RANGE && d < bestDist) {
              bestDist = d;
              fromNpcId = idA;
              toNpcId = idB;
            }
          }
        }
      }

      if (!fromNpcId || !toNpcId) {
        if (!opts?.isAuto) {
          showToast(
            'No two NPCs are within proximity range right now — wait for roaming NPCs to cross paths or tap Summon Meet.'
          );
        }
        return;
      }

      banterBusyRef.current = true;
      lastAutonomousBanterAtRef.current = nowCheck;
      setIsFetchingBanter(true);
      try {
        const snap = simRef.current;
        const cityTime = formatCityTime(snap.world.clockMinutes);
        const dayNightPhase = computeDayNightTheme(
          snap.world.clockMinutes,
          snap.world.weather
        ).phaseLabel;

        const payload: AutonomousBanterRequest = {
          fromNpcId,
          toNpcId,
          world: {
            formattedTime: cityTime,
            weather: snap.world.weather,
            cityEvent: snap.world.cityEvent,
            dayNightPhase,
          },
          cityReputation: snap.cityReputation ?? 0,
          fromTrust: snap.npcs[fromNpcId].trust,
          toTrust: snap.npcs[toNpcId].trust,
          recentRumors: (snap.rumors ?? [])
            .slice(-4)
            .map((r) => `${r.fromNpcName}: ${r.summary}`),
          recentObservations: (snap.observations ?? [])
            .slice(-4)
            .map((o) => o.summary),
          knownClues: snap.clues.map((c) => `${c.title} (${c.sourceNpcName})`),
        };

        const res = await fetch(buildApiUrl('/api/npc/autonomous-banter'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = normalizePoliceBranding(await res.json()) as AutonomousBanterResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data?.error || `Banter error (${res.status})`);
        }

        const now = Date.now();
        const fromName = NPC_PROFILES[fromNpcId].shortName;
        const toName = NPC_PROFILES[toNpcId].shortName;
        const entry: NpcBanterEvent = {
          id: `banter-${now}-${Math.random().toString(36).slice(2, 6)}`,
          fromNpcId,
          fromNpcName: fromName,
          toNpcId,
          toNpcName: toName,
          topic: data.topic,
          lineA: data.lineA,
          lineB: data.lineB,
          cityTime,
          createdAt: now,
        };

        setSim((prev) => ({
          ...prev,
          banterLog: [...(prev.banterLog ?? []), entry].slice(-10),
        }));

        triggerNpcBubble(fromNpcId, data.lineA);
        const replyToId = toNpcId;
        window.setTimeout(() => {
          triggerNpcBubble(replyToId, data.lineB);
        }, 2400);

        showToast(`Proximity Banter: ${fromName} ↔ ${toName} (${data.topic})`);
      } catch (err) {
        if (!opts?.isAuto) {
          showToast(
            err instanceof Error
              ? err.message
              : 'Unable to intercept NPC comms right now.'
          );
        }
      } finally {
        banterBusyRef.current = false;
        setIsFetchingBanter(false);
      }
    },
    [showToast, triggerNpcBubble]
  );

  const handleBuyMedicalKit = useCallback(() => {
    const snap = simRef.current;
    const player = snap.player ?? { ...INITIAL_PLAYER_STATE };
    const price = getMedicalKitPrice(snap.npcs.meera.trust);

    if (player.medicalKits >= MAX_MEDICAL_KITS) {
      showToast(`Medical Kit pouch is full (${MAX_MEDICAL_KITS}/${MAX_MEDICAL_KITS}).`);
      return;
    }
    if (player.credits < price) {
      showToast(
        `Need ${price} CR for a Medical Kit (you have ${player.credits} CR). Complete quests or uncover clues to earn credits!`
      );
      return;
    }

    const now = Date.now();
    const replyLine =
      snap.npcs.meera.trust >= 60
        ? `Here is a sealed Trauma Medical Kit (${price} CR ally rate). Press [H] anytime in the city to heal up or surge your stamina—stay safe out there.`
        : `Here is a sealed Trauma Medical Kit (${price} CR). Press [H] during your investigation for instant healing and a stamina boost.`;

    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      const meera = prev.npcs.meera;
      const cityTime = formatCityTime(prev.world.clockMinutes);
      return {
        ...prev,
        player: {
          ...currPlayer,
          credits: currPlayer.credits - price,
          medicalKits: Math.min(MAX_MEDICAL_KITS, currPlayer.medicalKits + 1),
        },
        npcs: {
          ...prev.npcs,
          meera: {
            ...meera,
            trust: Math.min(100, meera.trust + 2),
            lastTrustDelta: 2,
            messages: [
              ...meera.messages,
              {
                id: `medkit-buy-${now}`,
                sender: 'npc' as const,
                text: replyLine,
                cityTime,
                createdAt: now,
                emotion: 'Friendly' as const,
                trustDelta: 2,
              },
            ].slice(-MAX_MESSAGES_PER_NPC),
          },
        },
      };
    });

    triggerNpcBubble(
      'meera',
      'Sealed Trauma Medical Kit ready — press [H] anytime!'
    );
    showToast(
      `Purchased Trauma Medical Kit (-${price} CR) · Now carrying ${player.medicalKits + 1}/${MAX_MEDICAL_KITS}`
    );
  }, [showToast, triggerNpcBubble]);

  const handleUseMedicalKit = useCallback(() => {
    const snap = simRef.current;
    const player = snap.player ?? { ...INITIAL_PLAYER_STATE };
    if (player.medicalKits <= 0) {
      showToast(
        'No Medical Kits left! Visit Dr. Meera Nair at Neon Mercy Clinic to restock.'
      );
      return;
    }

    const now = Date.now();
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      if (currPlayer.medicalKits <= 0) return prev;
      return {
        ...prev,
        player: {
          ...currPlayer,
          medicalKits: currPlayer.medicalKits - 1,
          health: 100,
          stamina: 100,
          staminaSurgeUntil: now + 60_000,
        },
      };
    });

    showToast(
      'Trauma Medical Kit used! 100% Health restored + 60s Stamina Surge (+40% sprint speed)!'
    );
  }, [showToast]);

  const handlePlayerDamage = useCallback(
    (
      amount: number,
      source: 'crash' | 'traffic_hit' = 'crash'
    ) => {
      const vikramBracing =
        source === 'crash' && simRef.current.activeCompanionId === 'marco';
      const dmg = Math.max(
        1,
        Math.round(vikramBracing ? amount * 0.5 : amount)
      );
      setSim((prev) => {
        const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        return {
          ...prev,
          player: {
            ...currPlayer,
            health: Math.max(15, currPlayer.health - dmg),
          },
        };
      });
      showToast(
        source === 'traffic_hit'
          ? `Hit by oncoming traffic (-${dmg} HP)! Press [H] to use a Medical Kit or visit Dr. Meera Nair.`
          : vikramBracing
            ? `Crash impact (-${dmg} HP · Vikram's Chassis Brace cut damage 50%)!`
            : `Crash impact (-${dmg} HP)! Press [H] to use a Medical Kit or visit Dr. Meera Nair.`
      );
    },
    [showToast]
  );

  const handleSyncStamina = useCallback((nextStamina: number) => {
    const rounded = Math.max(0, Math.min(100, Math.round(nextStamina)));
    setSim((prev) => {
      const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
      if (currPlayer.stamina === rounded) return prev;
      return {
        ...prev,
        player: {
          ...currPlayer,
          stamina: rounded,
        },
      };
    });
  }, []);

  const handleNpcFaceToFaceMeet = useCallback(
    async ({
      npcAId,
      npcBId,
      locationLabel,
      playerNearby,
    }: {
      npcAId: NpcId;
      npcBId: NpcId;
      locationLabel: string;
      playerNearby: boolean;
    }) => {
      const now = Date.now();
      if (liveEncounterBusyRef.current) return;
      if (now - lastLiveEncounterAtRef.current < BANTER_COOLDOWN_MS) return;

      liveEncounterBusyRef.current = true;
      lastLiveEncounterAtRef.current = now;
      lastAutonomousBanterAtRef.current = now;

      try {
        const snap = simRef.current;
        const cityTime = formatCityTime(snap.world.clockMinutes);
        const dayNightPhase = computeDayNightTheme(
          snap.world.clockMinutes,
          snap.world.weather
        ).phaseLabel;
        const pairKey = getNpcPairKey(npcAId, npcBId);
        const relEntry = (snap.npcRelationships ?? INITIAL_NPC_RELATIONSHIPS)[
          pairKey
        ] ?? { affinity: 20 };

        // Match the player's latest conversation language if they've been speaking Hindi
        const preferredLang: SpeechLang =
          speechLang === 'hi-IN' ? 'hi-IN' : 'en-US';

        const payload: NpcLiveEncounterRequest = {
          npcAId,
          npcBId,
          locationLabel,
          playerNearby,
          preferredLang,
          world: {
            formattedTime: cityTime,
            weather: snap.world.weather,
            cityEvent: snap.world.cityEvent,
            dayNightPhase,
          },
          pairAffinity: relEntry.affinity,
          cityReputation: snap.cityReputation ?? 0,
          playerWantedLevel: snap.player?.wantedLevel ?? 0,
          npcAState: {
            trust: snap.npcs[npcAId].trust,
            emotion: snap.npcs[npcAId].emotion,
            memories: snap.npcs[npcAId].memories.slice(-5).map((m) => m.fact),
            activeGoal:
              snap.npcs[npcAId].activeGoal || DEFAULT_NPC_GOALS[npcAId],
            claimsToldByPlayer: (snap.playerClaims ?? [])
              .filter((c) => c.toldToNpcId === npcAId)
              .slice(-5)
              .map((c) => c.claim),
          },
          npcBState: {
            trust: snap.npcs[npcBId].trust,
            emotion: snap.npcs[npcBId].emotion,
            memories: snap.npcs[npcBId].memories.slice(-5).map((m) => m.fact),
            activeGoal:
              snap.npcs[npcBId].activeGoal || DEFAULT_NPC_GOALS[npcBId],
            claimsToldByPlayer: (snap.playerClaims ?? [])
              .filter((c) => c.toldToNpcId === npcBId)
              .slice(-5)
              .map((c) => c.claim),
          },
          recentRumors: (snap.rumors ?? [])
            .slice(-4)
            .map((r) => `${r.fromNpcName}: ${r.summary}`),
          recentObservations: (snap.observations ?? [])
            .slice(-4)
            .map((o) => o.summary),
          knownClues: snap.clues.map((c) => `${c.title} (${c.sourceNpcName})`),
        };

        const res = await fetch(buildApiUrl('/api/npc/live-encounter'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return;
        const data = normalizePoliceBranding(await res.json()) as NpcLiveEncounterResponse;

        const nameA = NPC_PROFILES[npcAId].shortName;
        const nameB = NPC_PROFILES[npcBId].shortName;
        const ts = Date.now();

        activeEncounterRef.current = {
          npcAId,
          npcBId,
          topic: data.topic,
          lastLines: `${nameA}: "${data.lineA}" / ${nameB}: "${data.lineB}"`,
          createdAt: ts,
        };

        // Sequence all 3 live spoken turns as floating 3D speech bubbles above each speaker!
        triggerNpcBubble(npcAId, data.lineA);
        window.setTimeout(() => {
          triggerNpcBubble(npcBId, data.lineB);
        }, 3600);
        window.setTimeout(() => {
          triggerNpcBubble(npcAId, data.lineC);
        }, 7200);

        const transferredMemory =
          data.sharedMemoryForB
            ? `${nameB.split(' ')[0]} learned: ${data.sharedMemoryForB}`
            : data.sharedMemoryForA
              ? `${nameA.split(' ')[0]} learned: ${data.sharedMemoryForA}`
              : null;

        setSim((prev) => {
          const prevA = prev.npcs[npcAId];
          const prevB = prev.npcs[npcBId];
          const nextMemoriesA = [...prevA.memories];
          const nextMemoriesB = [...prevB.memories];

          if (
            data.sharedMemoryForA &&
            !nextMemoriesA.some(
              (m) =>
                m.fact.toLowerCase() === data.sharedMemoryForA!.toLowerCase()
            )
          ) {
            nextMemoriesA.push({
              id: `share-${ts}-a`,
              fact: `[Heard from ${nameB.split(' ')[0]}] ${data.sharedMemoryForA}`,
              cityTime,
              emotionAtTime: data.emotionA,
              createdAt: ts,
            });
          }
          if (
            data.sharedMemoryForB &&
            !nextMemoriesB.some(
              (m) =>
                m.fact.toLowerCase() === data.sharedMemoryForB!.toLowerCase()
            )
          ) {
            nextMemoriesB.push({
              id: `share-${ts}-b`,
              fact: `[Heard from ${nameA.split(' ')[0]}] ${data.sharedMemoryForB}`,
              cityTime,
              emotionAtTime: data.emotionB,
              createdAt: ts,
            });
          }

          const prevRels = prev.npcRelationships ?? INITIAL_NPC_RELATIONSHIPS;
          const prevPair = prevRels[pairKey] ?? { affinity: 20 };
          const nextAffinity = Math.max(
            -100,
            Math.min(100, prevPair.affinity + data.affinityDelta)
          );

          const entry: NpcBanterEvent = {
            id: `meet-${ts}-${Math.random().toString(36).slice(2, 6)}`,
            fromNpcId: npcAId,
            fromNpcName: nameA,
            toNpcId: npcBId,
            toNpcName: nameB,
            topic: data.topic,
            lineA: data.lineA,
            lineB: data.lineB,
            lineC: data.lineC,
            kind: 'face_to_face',
            locationLabel,
            transferredMemory,
            contradictionExposed: data.contradictionExposed ?? null,
            cityTime,
            createdAt: ts,
          };

          const compactedA = compactNpcMemories(
            nextMemoriesA,
            prevA.longTermSummary
          );
          const compactedB = compactNpcMemories(
            nextMemoriesB,
            prevB.longTermSummary
          );

          const liePenalty = data.contradictionExposed ? -8 : 0;
          const nextRumors = [...(prev.rumors ?? [])];
          const nextNews = [...(prev.newsFeed ?? [])];
          if (data.contradictionExposed) {
            nextRumors.push({
              id: `rumor-factcheck-${ts}`,
              fromNpcId: npcAId,
              fromNpcName: nameA,
              summary: `Cross-NPC Fact-Check! ${nameA} & ${nameB} compared notes and caught a lie: ${data.contradictionExposed}`,
              sentiment: 'hostile',
              cityTime,
              createdAt: ts,
            });
            nextNews.push({
              id: `news-factcheck-${ts}`,
              category: 'STREET' as const,
              headline: `Word on the strip: ${nameA} & ${nameB} compared stories at ${locationLabel} and caught someone playing both sides!`,
              cityTime,
              createdAt: ts,
            });
          }

          return {
            ...prev,
            rumors: nextRumors.slice(-12),
            newsFeed: nextNews.slice(-12),
            npcs: {
              ...prev.npcs,
              [npcAId]: {
                ...prevA,
                emotion: data.contradictionExposed ? 'Angry' : data.emotionA,
                trust: Math.max(
                  0,
                  Math.min(100, prevA.trust + data.trustShiftForA + liePenalty)
                ),
                contradictionsCaught:
                  (prevA.contradictionsCaught ?? 0) +
                  (data.contradictionExposed ? 1 : 0),
                memories: compactedA.memories,
                longTermSummary: compactedA.longTermSummary,
              },
              [npcBId]: {
                ...prevB,
                emotion: data.contradictionExposed ? 'Angry' : data.emotionB,
                trust: Math.max(
                  0,
                  Math.min(100, prevB.trust + data.trustShiftForB + liePenalty)
                ),
                contradictionsCaught:
                  (prevB.contradictionsCaught ?? 0) +
                  (data.contradictionExposed ? 1 : 0),
                memories: compactedB.memories,
                longTermSummary: compactedB.longTermSummary,
              },
            },
            npcRelationships: {
              ...prevRels,
              [pairKey]: {
                affinity: nextAffinity,
                lastMetAt: ts,
                lastTopic: data.topic,
              },
            },
            banterLog: [...(prev.banterLog ?? []), entry].slice(-12),
          };
        });

        if (data.contradictionExposed) {
          showToast(
            `EXPOSED BY GOSSIP! ${nameA.split(' ')[0]} & ${nameB.split(' ')[0]} compared notes: ${data.contradictionExposed}`
          );
          pushPhoneMessage({
            fromNpcId: npcAId,
            fromNpcName: nameA,
            category: 'lie_caught',
            text: `Just ran into ${nameB} at ${locationLabel} and compared notes. Your stories don't match: ${data.contradictionExposed}. Better come explain yourself.`,
            quickReplies: [
              {
                label: 'Let me explain!',
                prompt: `I heard you and ${nameB} compared notes at ${locationLabel}—let me explain the truth!`,
                trustEffect: 2,
              },
              {
                label: 'Believe what you want',
                prompt: 'Think whatever you want, I had my reasons for keeping quiet.',
                trustEffect: -3,
              },
            ],
          });
        } else if (playerNearby || transferredMemory) {
          showToast(
            transferredMemory
              ? `Live Street Meeting (${nameA.split(' ')[0]} & ${nameB.split(' ')[0]}): ${transferredMemory}`
              : `${nameA.split(' ')[0]} & ${nameB.split(' ')[0]} met at ${locationLabel} — walk closer to eavesdrop!`
          );
        }
      } catch {
        // Non-blocking background street encounter
      } finally {
        liveEncounterBusyRef.current = false;
      }
    },
    [pushPhoneMessage, showToast, speechLang, triggerNpcBubble]
  );

  const handleNpcInterruptMeeting = useCallback(
    ({
      talkedNpcId,
      partnerNpcId,
    }: {
      talkedNpcId: NpcId;
      partnerNpcId: NpcId;
    }) => {
      const recent = activeEncounterRef.current;
      const matchesRecent =
        recent &&
        ((recent.npcAId === talkedNpcId && recent.npcBId === partnerNpcId) ||
          (recent.npcBId === talkedNpcId && recent.npcAId === partnerNpcId));

      interruptedContextRef.current = {
        talkedNpcId,
        partnerNpcId,
        topic: matchesRecent ? recent.topic : 'recent street events',
        lastLines: matchesRecent
          ? recent.lastLines
          : `${NPC_PROFILES[talkedNpcId].shortName} and ${NPC_PROFILES[partnerNpcId].shortName} were talking quietly`,
        createdAt: Date.now(),
      };

      setGroupPartnerId(partnerNpcId);
      showToast(
        `You joined ${NPC_PROFILES[talkedNpcId].shortName.split(' ')[0]} & ${NPC_PROFILES[partnerNpcId].shortName.split(' ')[0]} in a 3-Way Group Chat!`
      );
    },
    [showToast]
  );

  // Recruitable Crew Companions & Active Skills
  const handleRecruitCompanion = useCallback(
    (npcId: NpcId | null) => {
      if (!npcId) {
        const prevComp = simRef.current.activeCompanionId;
        setZoyaFollowing(false);
        setSim((prev) => ({ ...prev, activeCompanionId: null }));
        if (prevComp) {
          showToast(`${NPC_PROFILES[prevComp].shortName} left your crew and returned to roaming Hack City.`);
        }
        return;
      }
      const snap = simRef.current;
      const skill = COMPANION_SKILLS[npcId];
      const trust = snap.npcs[npcId].trust;
      if (trust < skill.requiredTrust) {
        showToast(
          `Build Trust to ${skill.requiredTrust}+ with ${NPC_PROFILES[npcId].shortName} to recruit them (currently ${trust}).`
        );
        return;
      }
      setZoyaFollowing(npcId === 'zoya');
      setSim((prev) => ({ ...prev, activeCompanionId: npcId }));
      triggerNpcBubble(
        npcId,
        npcId === 'zoya'
          ? 'Ride-or-die mode ON! Lead the way yaar!'
          : `I'm with you—${skill.skillName} active! Let's roll.`
      );
      showToast(
        `Recruited ${NPC_PROFILES[npcId].shortName}! Passive: ${skill.skillName} · Active: ${skill.activeLabel}`
      );
    },
    [showToast, triggerNpcBubble]
  );

  const handleTriggerCompanionSkill = useCallback(
    (npcId: NpcId) => {
      const now = Date.now();
      if (companionSkillCooldownUntil > now) {
        const left = Math.ceil((companionSkillCooldownUntil - now) / 1000);
        showToast(`Companion skill recharging (${left}s left).`);
        return;
      }
      const skill = COMPANION_SKILLS[npcId];
      setCompanionSkillCooldownUntil(now + skill.cooldownSeconds * 1000);

      if (npcId === 'zoya') {
        executeZoyaCommand('zoya_distract_cops', true);
        setSim((prev) => ({
          ...prev,
          player: {
            ...(prev.player ?? INITIAL_PLAYER_STATE),
            stamina: Math.min(100, (prev.player?.stamina ?? 100) + 25),
          },
        }));
        return;
      }

      if (npcId === 'marco') {
        setSim((prev) => ({
          ...prev,
          worldEffects: {
            ...(prev.worldEffects ?? DEFAULT_WORLD_EFFECTS),
            bansheeTuned: true,
          },
          player: {
            ...(prev.player ?? INITIAL_PLAYER_STATE),
            stamina: Math.min(100, (prev.player?.stamina ?? 100) + 30),
          },
        }));
        triggerNpcBubble(
          'marco',
          'Overclocked your turbo map on the fly—floor it!'
        );
        showToast(
          `Vikram's ${skill.activeLabel}: Turbo Banshee overclocked + 30 Stamina!`
        );
        return;
      }

      if (npcId === 'elena') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const nextStars = Math.max(0, (p.wantedLevel ?? 0) - 1);
          const boosted = { ...prev.npcs };
          for (const id of NPC_ORDER) {
            boosted[id] = {
              ...boosted[id],
              trust: Math.min(100, boosted[id].trust + 4),
            };
          }
          return {
            ...prev,
            player: {
              ...p,
              wantedLevel: nextStars,
              wantedReason: nextStars === 0 ? null : p.wantedReason,
            },
            npcs: boosted,
          };
        });
        triggerNpcBubble(
          'elena',
          'Just sent a clean whisper through Café Neon—cops backed off and the whole strip respects you more.'
        );
        showToast(
          `Ananya's ${skill.activeLabel}: -1★ Heat & +4 Trust across all Hack City NPCs!`
        );
        return;
      }

      if (npcId === 'marcus') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const nextStars = Math.max(0, (p.wantedLevel ?? 0) - 2);
          return {
            ...prev,
            player: {
              ...p,
              wantedLevel: nextStars,
              wantedReason: nextStars === 0 ? null : p.wantedReason,
            },
          };
        });
        triggerNpcBubble(
          'marcus',
          'Dispatch, this is Inspector Arjun—stand down pursuit units, suspect is assisting my sting.'
        );
        showToast(
          `Inspector Arjun's ${skill.activeLabel}: HCPD pursuit dropped by 2★!`
        );
        return;
      }

      if (npcId === 'meera') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          return {
            ...prev,
            player: {
              ...p,
              health: Math.min(100, p.health + 35),
              stamina: Math.min(100, p.stamina + 35),
            },
          };
        });
        triggerNpcBubble(
          'meera',
          'Adrenaline patch applied—your vitals are back up!'
        );
        showToast(`Dr. Meera's ${skill.activeLabel}: +35 HP & +35 Stamina!`);
        return;
      }

      if (npcId === 'aarav') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          return {
            ...prev,
            cityReputation: Math.min(100, (prev.cityReputation ?? 0) + 4),
            player: {
              ...p,
              credits: p.credits + 75,
            },
          };
        });
        playCashEarnedSound();
        triggerNpcBubble(
          'aarav',
          'My mini-drone spotted a hidden street stash behind the alley—75₡ straight to you!'
        );
        showToast(
          `Aarav's ${skill.activeLabel}: Found +75₡ hidden stash & +4 City Rep!`
        );
        return;
      }

      if (npcId === 'rohan') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          return {
            ...prev,
            cityReputation: Math.min(100, (prev.cityReputation ?? 0) + 3),
            player: { ...p, credits: p.credits + 110 },
          };
        });
        playCashEarnedSound();
        triggerNpcBubble(
          'rohan',
          'Flipped a Starlight VIP chip on the side market—110₡ straight to your pocket, high roller.'
        );
        showToast(`Rohan's ${skill.activeLabel}: +110₡ & +3 City Rep!`);
        return;
      }

      if (npcId === 'nisha') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const nextStars = Math.max(0, (p.wantedLevel ?? 0) - 2);
          return {
            ...prev,
            player: {
              ...p,
              wantedLevel: nextStars,
              wantedReason: nextStars === 0 ? null : p.wantedReason,
            },
          };
        });
        triggerNpcBubble(
          'nisha',
          'Injected 40 ghost license plates into HCPD’s traffic grid—you’re invisible.'
        );
        showToast(`Nisha's ${skill.activeLabel}: HCPD heat dropped by 2★!`);
        return;
      }

      if (npcId === 'kabir') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          return {
            ...prev,
            player: {
              ...p,
              health: Math.min(100, p.health + 40),
              stamina: Math.min(100, p.stamina + 55),
              staminaSurgeUntil: Math.max(p.staminaSurgeUntil, now + 45_000),
            },
          };
        });
        triggerNpcBubble(
          'kabir',
          'Eat up, dost—sizzling chili-garlic street noodles right out of the thermos!'
        );
        showToast(`Kabir's ${skill.activeLabel}: +40 HP & +55 Stamina!`);
        return;
      }

      if (npcId === 'maya') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          return {
            ...prev,
            cityReputation: Math.min(100, (prev.cityReputation ?? 0) + 8),
            player: {
              ...p,
              stamina: Math.min(100, p.stamina + 40),
              staminaSurgeUntil: Math.max(p.staminaSurgeUntil, now + 45_000),
            },
          };
        });
        triggerNpcBubble(
          'maya',
          'Just dropped our neon chase cut live across Hack City—your street legend is trending!'
        );
        showToast(`Maya's ${skill.activeLabel}: +8 City Rep & +40 Stamina surge!`);
        return;
      }

      if (npcId === 'devika') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const nextStars = Math.max(0, (p.wantedLevel ?? 0) - 1);
          return {
            ...prev,
            player: {
              ...p,
              credits: p.credits + 95,
              wantedLevel: nextStars,
              wantedReason: nextStars === 0 ? null : p.wantedReason,
            },
          };
        });
        playCashEarnedSound();
        triggerNpcBubble(
          'devika',
          'One phone call to East Bay—patrols backed off and your retainer is wired, darling.'
        );
        showToast(`Devika's ${skill.activeLabel}: +95₡ & -1★ Heat!`);
        return;
      }

      if (npcId === 'tariq') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const nextStars = Math.max(0, (p.wantedLevel ?? 0) - 1);
          return {
            ...prev,
            player: {
              ...p,
              credits: p.credits + 60,
              wantedLevel: nextStars,
              wantedReason: nextStars === 0 ? null : p.wantedReason,
            },
          };
        });
        playCashEarnedSound();
        triggerNpcBubble(
          'tariq',
          'Coastal fog flare launched—eyes are off your wake and here’s a 60₡ harbor cut.'
        );
        showToast(`Captain Tariq's ${skill.activeLabel}: -1★ Heat & +60₡!`);
      } else if (npcId === 'sid') {
        setSim((prev) => {
          const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
          const nextStars = Math.max(0, (p.wantedLevel ?? 0) - 1);
          return {
            ...prev,
            cityReputation: Math.min(100, (prev.cityReputation ?? 0) + 4),
            player: {
              ...p,
              credits: p.credits + 140,
              health: Math.min(100, p.health + 25),
              stamina: Math.min(100, p.stamina + 35),
              wantedLevel: nextStars,
              wantedReason: nextStars === 0 ? null : p.wantedReason,
            },
          };
        });
        playCashEarnedSound();
        triggerNpcBubble(
          'sid',
          'Stamped your Apex Corp consultant alibi—-1★ Heat, +140₡ expense refund & hot filter chai!'
        );
        showToast(`Sid Sharma's ${skill.activeLabel}: -1★ Heat, +140₡ & +25 HP!`);
      }
    },
    [
      companionSkillCooldownUntil,
      executeZoyaCommand,
      showToast,
      triggerNpcBubble,
    ]
  );

  // Personal Secret Goals: Help or Sabotage directly from Memory & Brain tab
  const handleResolvePersonalGoal = useCallback(
    (npcId: NpcId, action: 'help' | 'sabotage') => {
      const snap = simRef.current;
      const target = snap.npcs[npcId];
      const goal = target.personalGoal ?? { ...INITIAL_PERSONAL_GOALS[npcId] };
      if (goal.status !== 'active') return;

      const now = Date.now();
      const cityTime = formatCityTime(snap.world.clockMinutes);
      const profile = NPC_PROFILES[npcId];
      const helped = action === 'help';

      setSim((prev) => {
        const curr = prev.npcs[npcId];
        const currPlayer = prev.player ?? { ...INITIAL_PLAYER_STATE };
        const nextRep = Math.max(
          -100,
          Math.min(100, (prev.cityReputation ?? 0) + (helped ? 8 : -10))
        );
        const trustDelta = helped ? 18 : -22;
        const creditGain = helped ? 150 : 200;
        const nextGoal = {
          ...goal,
          progress: helped ? 100 : 0,
          status: helped ? ('helped' as const) : ('sabotaged' as const),
        };
        const memFact = helped
          ? `Player helped complete my personal secret agenda: "${goal.title}".`
          : `Player sabotaged my personal secret agenda: "${goal.title}"!`;
        const compacted = compactNpcMemories(
          [
            ...curr.memories,
            {
              id: `mem-pgoal-${now}`,
              fact: memFact,
              cityTime,
              emotionAtTime: helped ? 'Friendly' : 'Angry',
              createdAt: now,
            },
          ],
          curr.longTermSummary
        );
        const sysMsg: ChatMessage = {
          id: `pgoal-msg-${now}`,
          sender: 'npc',
          text: helped
            ? `You actually came through on "${goal.title}"! I won't forget this—here's ${creditGain}₡ and my full backing in Hack City.`
            : `You sabotaged "${goal.title}"?! I trusted you—stay out of my sight before I make the whole strip turn on you!`,
          cityTime,
          createdAt: now,
          emotion: helped ? 'Friendly' : 'Angry',
          trustDelta,
          actionTag: {
            kind: helped ? 'goal_helped' : 'goal_sabotaged',
            label: helped ? 'Secret Agenda Helped' : 'Secret Agenda Sabotaged',
          },
        };
        const nextRumors = [...(prev.rumors ?? [])];
        nextRumors.push({
          id: `rumor-pgoal-${now}`,
          fromNpcId: npcId,
          fromNpcName: profile.shortName,
          summary: helped
            ? `${profile.shortName} is telling everyone you came through big on "${goal.title}".`
            : `${profile.shortName} is furious—claiming you sabotaged "${goal.title}" for a quick payout!`,
          sentiment: helped ? 'positive' : 'hostile',
          cityTime,
          createdAt: now,
        });

        return {
          ...prev,
          cityReputation: nextRep,
          rumors: nextRumors.slice(-12),
          player: {
            ...currPlayer,
            credits: currPlayer.credits + creditGain,
          },
          newsFeed: [
            ...(prev.newsFeed ?? []),
            {
              id: `news-pgoal-${now}`,
              category: helped ? ('QUEST' as const) : ('BREAKING' as const),
              headline: helped
                ? `Street loyalty pays off: ${profile.shortName} celebrates breakthrough on "${goal.title}".`
                : `Backstab on the strip! ${profile.shortName}'s secret plan ("${goal.title}") was sabotaged overnight.`,
              cityTime,
              createdAt: now,
            },
          ].slice(-12),
          npcs: applyLowReputationHostility(
            {
              ...prev.npcs,
              [npcId]: {
                ...curr,
                trust: Math.max(0, Math.min(100, curr.trust + trustDelta)),
                emotion: helped ? 'Friendly' : 'Angry',
                lastTrustDelta: trustDelta,
                personalGoal: nextGoal,
                memories: compacted.memories,
                longTermSummary: compacted.longTermSummary,
                messages: [...curr.messages, sysMsg].slice(
                  -MAX_MESSAGES_PER_NPC
                ),
              },
            },
            nextRep
          ),
        };
      });

      playCashEarnedSound();
      triggerNpcBubble(
        npcId,
        helped
          ? `You came through on "${goal.title}"! Real legend!`
          : `You sabotaged "${goal.title}"?! You're dead to me!`
      );
      showToast(
        helped
          ? `Helped ${profile.shortName}'s Secret Agenda ("${goal.title}")! +150₡, +18 Trust, +8 Rep`
          : `Sabotaged ${profile.shortName}'s Secret Agenda! +200₡ Black-Market Payoff, -22 Trust, -10 Rep`
      );
      pushPhoneMessage({
        fromNpcId: npcId,
        fromNpcName: profile.shortName,
        category: 'goal',
        text: helped
          ? `Owe you one for "${goal.title}"! Reward wired (+150₡)—call on me anytime as your crew companion.`
          : `I know you sabotaged "${goal.title}" for a payout. Watch your back on the Neon Strip.`,
        silent: true,
      });
    },
    [pushPhoneMessage, showToast, triggerNpcBubble]
  );

  const handleMarkAllPhoneRead = useCallback(() => {
    setSim((prev) => ({
      ...prev,
      phoneMessages: (prev.phoneMessages ?? []).map((m) =>
        m.read ? m : { ...m, read: true }
      ),
    }));
  }, []);

  const handlePhoneQuickReply = useCallback(
    (msg: PhoneMessage, reply: PhoneQuickReply) => {
      setSim((prev) => {
        const target = prev.npcs[msg.fromNpcId];
        return {
          ...prev,
          activeNpcId: msg.fromNpcId,
          phoneMessages: (prev.phoneMessages ?? []).map((m) =>
            m.id === msg.id
              ? { ...m, read: true, repliedWith: reply.label }
              : m
          ),
          npcs: {
            ...prev.npcs,
            [msg.fromNpcId]: {
              ...target,
              trust: Math.max(
                0,
                Math.min(100, target.trust + (reply.trustEffect ?? 0))
              ),
            },
          },
        };
      });
      setPhoneOpen(false);
      setDockTab('chat');
      setDockOpen(true);
      void sendMessageToNpc(reply.prompt, { targetNpcId: msg.fromNpcId });
    },
    [sendMessageToNpc]
  );

  const handleNpcEmergencyAction = useCallback(
    ({
      npcId,
      summary,
    }: {
      npcId: NpcId;
      kind: 'treat_victim' | 'investigate_scene';
      summary: string;
    }) => {
      const now = Date.now();
      const cityTime = formatCityTime(simRef.current.world.clockMinutes);
      setSim((prev) => ({
        ...prev,
        observations: [
          ...(prev.observations ?? []),
          {
            id: `emerg-${now}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'crash' as SpatialObservationType,
            npcId,
            summary,
            cityTime,
            createdAt: now,
          },
        ].slice(-12),
      }));
      showToast(summary);
    },
    [showToast]
  );

  const handleSummonLiveMeeting = useCallback(() => {
    const snap = simRef.current;
    if ((snap.player?.lockupUntil ?? 0) > Date.now()) {
      showToast('You are locked inside HCPD Lockup — serve your sentence or pay bail first.');
      return;
    }
    const pairs: Array<[NpcId, NpcId]> = [
      ['zoya', 'elena'],
      ['elena', 'marcus'],
      ['meera', 'aarav'],
      ['marco', 'elena'],
      ['zoya', 'meera'],
      ['marco', 'marcus'],
      ['meera', 'elena'],
      ['aarav', 'marco'],
    ];
    const [npcAId, npcBId] =
      pairs[banterPairIndexRef.current % pairs.length];
    banterPairIndexRef.current += 1;
    // Allow immediate encounter trigger when explicitly summoned
    lastLiveEncounterAtRef.current = 0;
    setDockOpen(false);
    setSummonMeeting({ npcAId, npcBId, nonce: Date.now() });
    showToast(
      `Heading to Vice Strip — watch ${NPC_PROFILES[npcAId].shortName.split(' ')[0]} & ${NPC_PROFILES[npcBId].shortName.split(' ')[0]} meet face-to-face!`
    );
  }, [showToast]);

  const lastOfficeChaiAtRef = useRef<number>(0);
  const lastInternetTerminalAtRef = useRef<number>(0);
  const lastHotelActivityAtRef = useRef<number>(0);
  const greetedCitizensRef = useRef<Set<string>>(new Set());

  const handleOfficeChaiBreak = useCallback(() => {
    const now = Date.now();
    const cooldownLeft = Math.ceil((lastOfficeChaiAtRef.current + 15_000 - now) / 1000);
    if (cooldownLeft > 0) {
      showToast(`Fresh filter chai is still brewing at Apex Corp Plaza (${cooldownLeft}s).`);
      return;
    }
    lastOfficeChaiAtRef.current = now;
    setSim((prev) => {
      const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
      return {
        ...prev,
        player: {
          ...p,
          health: Math.min(100, p.health + 25),
          stamina: Math.min(100, p.stamina + 40),
        },
      };
    });
    playCashEarnedSound();
    showToast('Grabbed hot Filter Chai at Apex Corp Office Plaza (+25 HP & +40 Stamina)!');
  }, [showToast]);

  const handleInternetTerminalUse = useCallback(() => {
    const now = Date.now();
    const cooldownLeft = Math.ceil(
      (lastInternetTerminalAtRef.current + 20_000 - now) / 1000
    );
    if (cooldownLeft > 0) {
      showToast(`10G Fiber Terminal syncing next packet batch (${cooldownLeft}s).`);
      return;
    }
    lastInternetTerminalAtRef.current = now;
    setSim((prev) => {
      const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
      return {
        ...prev,
        cityReputation: Math.min(100, (prev.cityReputation ?? 0) + 2),
        player: {
          ...p,
          credits: p.credits + 15,
          stamina: Math.min(100, p.stamina + 25),
        },
      };
    });
    playCashEarnedSound();
    showToast(
      'Apex 10G Fiber Hub · 9.84 Gbps / 1ms Ping! City audit synced (+15₡, +25 Stamina, +2 Rep)!'
    );
  }, [showToast]);

  const handlePalmHotelActivity = useCallback(
    (kind: 'dinner' | 'dance' | 'rest') => {
      const now = Date.now();
      const cooldownMs = kind === 'rest' ? 20_000 : 15_000;
      const cooldownLeft = Math.ceil(
        (lastHotelActivityAtRef.current + cooldownMs - now) / 1000
      );
      if (cooldownLeft > 0) {
        showToast(
          kind === 'dinner'
            ? `Rishi is shaking fresh Sunset Mocktails (${cooldownLeft}s).`
            : kind === 'dance'
              ? `DJ Ayaan is cueing the next sunset track (${cooldownLeft}s).`
              : `Luxury Suite refresh ready again in ${cooldownLeft}s.`
        );
        return;
      }
      lastHotelActivityAtRef.current = now;
      const withZoya = zoyaFollowing || simRef.current.activeCompanionId === 'zoya';

      setSim((prev) => {
        const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
        const zoyaNpc = prev.npcs.zoya;
        const trustGain =
          kind === 'dinner' ? 4 : kind === 'dance' ? 3 : withZoya ? 3 : 0;
        const repGain = kind === 'rest' ? 1 : 2;
        const nextHealth =
          kind === 'rest'
            ? 100
            : kind === 'dinner'
              ? Math.min(100, p.health + 30)
              : p.health;
        const nextStamina =
          kind === 'rest'
            ? 100
            : kind === 'dance'
              ? Math.min(100, p.stamina + 50)
              : Math.min(100, p.stamina + 40);

        return {
          ...prev,
          cityReputation: Math.min(100, (prev.cityReputation ?? 0) + repGain),
          player: {
            ...p,
            health: nextHealth,
            stamina: nextStamina,
          },
          npcs:
            trustGain > 0
              ? {
                  ...prev.npcs,
                  zoya: {
                    ...zoyaNpc,
                    trust: Math.min(100, zoyaNpc.trust + trustGain),
                    emotion: 'Friendly',
                  },
                }
              : prev.npcs,
        };
      });

      playCashEarnedSound();
      if (kind === 'dinner') {
        if (withZoya) {
          triggerNpcBubble(
            'zoya',
            'Sunset mocktails & candlelight at Palm Grand—you really know how to plan a date night!'
          );
        }
        showToast(
          withZoya
            ? 'Candlelit Dinner & Mocktails with Zoya at Palm Grand (+30 HP, +40 STA, +4 Zoya Trust, +2 Rep)!'
            : 'Enjoyed Candlelit Dinner & Sunset Mocktails at Palm Grand (+30 HP, +40 STA, +2 Rep)!'
        );
      } else if (kind === 'dance') {
        if (withZoya) {
          setZoyaCommandSignal({ action: 'zoya_dance', nonce: now });
          triggerNpcBubble(
            'zoya',
            'DJ Ayaan dropped our favorite track—come on, show Hack City your best moves!'
          );
        }
        showToast(
          withZoya
            ? 'Danced together with Zoya in the Sunset Lounge (+50 STA, +3 Zoya Trust, +2 Rep)!'
            : 'Grooved on the Palm Grand Neon Dance Floor (+50 STA, +2 Rep)!'
        );
      } else {
        if (withZoya) {
          triggerNpcBubble(
            'zoya',
            'What a peaceful evening overlooking the Strip—we are completely recharged!'
          );
        }
        showToast(
          withZoya
            ? 'Peaceful rest break with Zoya in the Palm Grand Luxury Suite (100% HP & Stamina, +3 Zoya Trust)!'
            : 'Recharged in the Palm Grand Luxury Suite (100% HP & 100% Stamina restored)!'
        );
      }
    },
    [showToast, triggerNpcBubble, zoyaFollowing]
  );

  const handleCitizenInteract = useCallback(
    ({
      citizenId,
      citizenName,
      role,
      line,
    }: {
      citizenId: string;
      citizenName: string;
      role: string;
      line: string;
    }) => {
      const isFirstMeet = !greetedCitizensRef.current.has(citizenId);
      if (isFirstMeet) {
        greetedCitizensRef.current.add(citizenId);
      }
      setSim((prev) => {
        const p = prev.player ?? { ...INITIAL_PLAYER_STATE };
        return {
          ...prev,
          cityReputation: isFirstMeet
            ? Math.min(100, (prev.cityReputation ?? 0) + 1)
            : prev.cityReputation ?? 0,
          player: {
            ...p,
            stamina: Math.min(100, p.stamina + 8),
          },
        };
      });
      showToast(
        `${citizenName} (${role}): "${line}"${isFirstMeet ? ' · +1 City Rep, +8 STA' : ' · +8 STA'}`
      );
    },
    [showToast]
  );

  const worldEffects = sim.worldEffects ?? DEFAULT_WORLD_EFFECTS;
  const streetRumors = sim.rumors ?? [];
  const sideQuests = sim.sideQuests ?? [];
  const banterLog = sim.banterLog ?? [];
  const npcRelationships: Record<string, NpcRelationshipEntry> =
    sim.npcRelationships ?? INITIAL_NPC_RELATIONSHIPS;
  const observations = sim.observations ?? [];
  const cityReputation = sim.cityReputation ?? 0;
  const playerState = sim.player ?? INITIAL_PLAYER_STATE;
  const activeQuest = useMemo(
    () => sideQuests.find((q) => q.status === 'active') ?? null,
    [sideQuests]
  );
  const completedQuestsCount = Math.max(
    sim.totalQuestsCompleted ?? 0,
    sideQuests.filter((q) => q.status === 'completed').length
  );
  const finaleUnlocked = Boolean(sim.finaleUnlocked);
  const finaleCompleted = Boolean(sim.finaleCompleted);
  const phoneMessages = sim.phoneMessages ?? [];
  const unreadPhoneCount = useMemo(
    () => phoneMessages.filter((m) => !m.read).length,
    [phoneMessages]
  );
  const activeCompanionId: NpcId | null =
    sim.activeCompanionId ?? (zoyaFollowing ? 'zoya' : null);

  const handleLaunchDowntownFinale = useCallback(
    (isAutoUnlock = false) => {
      const current = simRef.current;
      if (current.finaleCompleted) return;
      const alreadyActive = (current.sideQuests ?? []).some(
        (q) => q.status === 'active' && q.questType === 'finale'
      );
      if (alreadyActive) return;

      const now = Date.now();
      const cityTime = formatCityTime(current.world.clockMinutes);
      const finaleQuest = createDowntownVaultFinaleQuest(cityTime);

      setSim((prev) => {
        const clearedList = (prev.sideQuests ?? []).filter(
          (q) => q.status !== 'active'
        );
        return {
          ...prev,
          finaleUnlocked: true,
          sideQuests: [...clearedList, finaleQuest].slice(-10),
          newsFeed: [
            ...(prev.newsFeed ?? []),
            {
              id: `news-finale-unlock-${now}`,
              category: 'BREAKING' as const,
              headline:
                'FINAL SHOWDOWN! Downtown Vault Finale unlocked at Vice City Bank Plaza!',
              cityTime,
              createdAt: now,
            },
          ].slice(-12),
        };
      });

      playFinaleUnlockSound();
      triggerNpcBubble(
        'marco',
        'You made it to the big leagues! Downtown Vault Finale is live at Vice City Bank — follow the golden arrow!'
      );
      showToast(
        isAutoUnlock
          ? 'FINAL SHOWDOWN UNLOCKED! Downtown Vault Finale is active — follow the golden arrow to Vice City Bank!'
          : 'Downtown Vault Finale active! Follow the golden arrow to Vice City Bank Plaza!'
      );
    },
    [showToast, triggerNpcBubble]
  );

  // Unlock Downtown Vault Finale once player reaches 2000₡ OR completes 3 quests
  const isLockedUpNow = (playerState.lockupUntil ?? 0) > Date.now();
  useEffect(() => {
    if (finaleUnlocked || finaleCompleted || isLockedUpNow) return;
    if (
      playerState.credits >= FINALE_CREDITS_THRESHOLD ||
      completedQuestsCount >= FINALE_QUESTS_THRESHOLD
    ) {
      handleLaunchDowntownFinale(true);
    }
  }, [
    finaleUnlocked,
    finaleCompleted,
    isLockedUpNow,
    playerState.credits,
    completedQuestsCount,
    handleLaunchDowntownFinale,
  ]);

  // Automatically create a fresh Big City side quest whenever no quest is active
  useEffect(() => {
    if (activeQuest || director.active || isLockedUpNow || chronicleState.open) return;
    const delayMs = sideQuests.length === 0 ? 4500 : 12000;
    const timer = window.setTimeout(() => {
      handleGenerateAutoSideQuest(false);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    activeQuest,
    director.active,
    isLockedUpNow,
    chronicleState.open,
    sideQuests.length,
    handleGenerateAutoSideQuest,
  ]);

  if (showLanding) {
    return (
      <LandingShowcase
        skipOnNextVisit={skipLanding}
        onToggleSkipOnNextVisit={handleToggleSkipLanding}
        onEnterWorld={() => setShowLanding(false)}
        onEnterWithNpc={(npcId) => {
          setShowLanding(false);
          setSim((prev) => ({ ...prev, activeNpcId: npcId }));
          setDockTab('chat');
          setDockOpen(true);
        }}
        onEnterWithMissions={() => {
          setShowLanding(false);
          setDirectorTab('missions');
        }}
        totalMemories={totalMemories}
        totalClues={sim.clues.length}
        credits={playerState.credits}
        completedQuests={completedQuestsCount}
      />
    );
  }

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#1E1917] text-slate-100">
      <WorldContextBar
        world={sim.world}
        graphicsMode={graphicsMode} onChangeGraphicsMode={handleGraphicsMode} renderStats={renderStats}
        dockOpen={dockOpen}
        dockTab={dockTab}
        totalMemories={totalMemories}
        totalClues={sim.clues.length}
        unreadPhoneCount={unreadPhoneCount}
        hasActiveMission={Boolean(director.active)}
        hasMissionOffer={Boolean(director.offer)}
        sidebarOpen={mobileSidebarOpen}
        playerCredits={playerState.credits}
        wantedLevel={playerState.wantedLevel}
        onSelectDockTab={handleSelectDockTabFromBar}
        onToggleClock={handleToggleClock}
        onStepClock={handleStepClock}
        onSetClockMinutes={handleSetClockMinutes}
        onChangeWeather={handleChangeWeather}
        onToggleAutoWeather={handleToggleAutoWeather}
        onChangeCityEvent={handleChangeCityEvent}
        onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        onOpenMissions={() => setDirectorTab('missions')}
        onOpenBurnerPhone={() => {
          setPhoneOpen(true);
          handleMarkAllPhoneRead();
        }}
        onOpenShowcase={() => setShowLanding(true)}
        onOpenControls={() => setControlsOpen(true)}
      />

      <DirectorToolbar director={director} player={playerState} onOpen={setDirectorTab}/>
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {worldToast && (
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-[#2B221F]/96 border border-amber-400/60 text-[11px] sm:text-xs font-semibold text-amber-100 shadow-2xl w-[calc(100vw-24px)] sm:w-auto sm:max-w-[90%] text-center transition-all ${
              dockOpen
                ? 'top-2 sm:top-4'
                : playerState.wantedLevel > 0
                  ? 'top-[196px] sm:top-[108px]'
                  : 'top-[156px] sm:top-4'
            }`}
          >
            {worldToast}
          </div>
        )}

        <NpcSidebar
          activeNpcId={sim.activeNpcId}
          npcs={sim.npcs}
          mobileOpen={mobileSidebarOpen}
          onSelectNpc={handleSelectNpc}
          onResetAll={handleResetAll}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <HackCityWorld
          world={sim.world}
          graphicsMode={graphicsMode} onRenderStats={setRenderStats}
          directorTarget={director.target}
          deliveryStep={director.active?.category==='Delivery'?director.active.step:undefined}
          directorStrategy={playerState.wantedLevel>0?director.activeStrategy:undefined}
          directorCommand={director.command}
          directorOpen={directorTab!==null}
          onDirectorPosition={director.onPosition}
          onDirectorInteract={()=>director.advance(true)}
          activeNpcId={sim.activeNpcId}
          npcs={sim.npcs}
          worldEffects={worldEffects}
          player={playerState}
          meeraTrust={sim.npcs.meera.trust}
          dockOpen={dockOpen}
          npcSpeechBubbles={npcSpeechBubbles}
          thinkingNpcId={thinkingNpcId}
          npcPositionsRef={liveNpcPositionsRef}
          onProximityBanter={({ fromNpcId, toNpcId }) =>
            void handleTriggerAutonomousBanter({
              fromNpcId,
              toNpcId,
              isAuto: true,
            })
          }
          activeQuest={activeQuest}
          teleportTarget={teleportTarget}
          onTalkToNpc={handleTalkToNpcFromWorld}
          onFocusNpc={handleFocusNpcInWorld}
          onVehicleChange={setPlayerVehicleName}
          onCompletePier9Sting={handleCompletePier9Sting}
          onCompleteSideQuest={handleCompleteSideQuest}
          onSpatialObservation={obs=>{
            handleSpatialObservation(obs);
            if(obs.type==='car_hit_npc')void director.report(obs.npcId==='marcus'?'officer_collision':'npc_collision',obs.summary);
            else if(obs.type==='crash')void director.report('crash',obs.summary);
          }}
          onUseMedicalKit={handleUseMedicalKit}
          onBuyMedicalKit={handleBuyMedicalKit}
          onPlayerDamage={(amount,source)=>{handlePlayerDamage(amount,source);if(source==='crash')void director.report('crash',`Player vehicle crash: ${amount} damage.`);}}
          onCitizenHit={(name,vehicle)=>{handleCitizenHit(name,vehicle);void director.report('civilian_collision',`Player collided with a simulated citizen ${name} while driving ${vehicle}.`);}}
          onPoliceCarHit={vehicle=>{handlePoliceCarHit(vehicle);void director.report('officer_collision',`Player collided with a HCPD police vehicle while driving ${vehicle}.`);}}
          onPlayerArrested={handlePlayerArrested}
          onEvadePolice={handleEvadePolice}
          onPayBail={handlePayBail}
          onReleaseFromLockup={handleReleaseFromLockup}
          onResprayCoolDown={handleResprayCoolDown}
          onClearHeat={handleClearHeat}
          onUseBribePass={handleUseBribePass}
          onQuestExpired={handleQuestExpired}
          onSyncStamina={handleSyncStamina}
          onSetClockMinutes={handleSetClockMinutes}
          onNpcFaceToFaceMeet={(info) => void handleNpcFaceToFaceMeet(info)}
          onNpcInterruptMeeting={handleNpcInterruptMeeting}
          onNpcEmergencyAction={handleNpcEmergencyAction}
          summonMeeting={summonMeeting}
          zoyaFollowing={zoyaFollowing || activeCompanionId === 'zoya'}
          zoyaCommandSignal={zoyaCommandSignal}
          onZoyaCommand={(action) => executeZoyaCommand(action, true)}
          activeCompanionId={activeCompanionId}
          companionSkillCooldownSec={companionSkillCooldownSec}
          onTriggerCompanionSkill={handleTriggerCompanionSkill}
          onDismissCompanion={() => handleRecruitCompanion(null)}
          unreadPhoneCount={unreadPhoneCount}
          onOpenBurnerPhone={() => {
            setPhoneOpen(true);
            handleMarkAllPhoneRead();
          }}
          finaleUnlocked={finaleUnlocked}
          finaleCompleted={finaleCompleted}
          onLaunchFinale={() => handleLaunchDowntownFinale(false)}
          onOfficeChaiBreak={handleOfficeChaiBreak}
          onInternetTerminalUse={handleInternetTerminalUse}
          onPalmHotelActivity={handlePalmHotelActivity}
          onCitizenInteract={handleCitizenInteract}
        />

        <RightSideDock
          open={dockOpen}
          activeTab={dockTab}
          profile={activeProfile}
          runtime={activeRuntime}
          world={sim.world}
          clues={sim.clues}
          rumors={streetRumors}
          player={playerState}
          worldEffects={worldEffects}
          meeraTrust={sim.npcs.meera.trust}
          cityReputation={cityReputation}
          sideQuests={sideQuests}
          banterLog={banterLog}
          npcRelationships={npcRelationships}
          observations={observations}
          isFetchingBanter={isFetchingBanter}
          isSending={isSending}
          apiError={apiError}
          autoSpeak={autoSpeak}
          speechLang={speechLang}
          isListening={speech.isListening}
          interimTranscript={speech.interimTranscript}
          speechError={speech.speechError}
          speakingMessageId={speech.speakingMessageId}
          zoyaFollowing={zoyaFollowing || activeCompanionId === 'zoya'}
          onZoyaCommand={(action) => executeZoyaCommand(action, true)}
          activeCompanionId={activeCompanionId}
          companionSkillCooldownSec={companionSkillCooldownSec}
          groupPartnerId={groupPartnerId}
          onSetGroupPartner={setGroupPartnerId}
          onRecruitCompanion={handleRecruitCompanion}
          onTriggerCompanionSkill={handleTriggerCompanionSkill}
          onResolvePersonalGoal={handleResolvePersonalGoal}
          onBuyMedicalKit={handleBuyMedicalKit}
          onUseMedicalKit={handleUseMedicalKit}
          onBuyNitroArmor={handleBuyNitroArmor}
          onBuyEspressoBoost={handleBuyEspressoBoost}
          onBuyBribePass={handleBuyBribePass}
          onUseBribePass={handleUseBribePass}
          onResprayCoolDown={handleResprayCoolDown}
          onBribeCredits={handleBribeCredits}
          onGiftItem={handleGiftItem}
          onPresentClue={handlePresentClue}
          onTriggerBanter={() => void handleTriggerAutonomousBanter()}
          onSummonMeeting={handleSummonLiveMeeting}
          onGenerateAutoQuest={kind => handleGenerateAutoSideQuest(true, false,kind)}
          onStartTimedRace={() => handleGenerateAutoSideQuest(true, true)}
          onChangeTab={setDockTab}
          onClose={() => {
            speech.stopSpeaking();
            setDockOpen(false);
          }}
          onSendMessage={(text) => void sendMessageToNpc(text)}
          onSendTranscriptToNpc={handleSendTranscriptToNpc}
          onLogLiveExchange={handleLogLiveExchange}
          onRetryLast={handleRetryLast}
          onDismissError={() => {
            setApiError(null);
            speech.clearSpeechError();
          }}
          onToggleAutoSpeak={() => {
            setAutoSpeak((prev) => {
              if (prev) speech.stopSpeaking();
              return !prev;
            });
          }}
          onToggleSpeechLang={() => {
            setSpeechLang((prev) =>
              prev === 'auto' ? 'hi-IN' : prev === 'hi-IN' ? 'en-US' : 'auto'
            );
          }}
          onToggleListening={speech.toggleListening}
          onSpeakMessage={(messageId, text, lang) =>
            speech.speak(text, activeProfile.voice, messageId, lang)
          }
          onStopSpeaking={speech.stopSpeaking}
        />
      </div>

      {directorTab&&<DirectorConsole director={director} player={playerState} tab={directorTab} onTab={setDirectorTab} onClose={()=>setDirectorTab(null)}/>}
      <BurnerPhoneModal
        open={phoneOpen}
        messages={phoneMessages}
        onClose={() => setPhoneOpen(false)}
        onMarkAllRead={handleMarkAllPhoneRead}
        onQuickReply={handlePhoneQuickReply}
        onOpenNpcChat={(id) => {
          setPhoneOpen(false);
          setSim((prev) => ({ ...prev, activeNpcId: id }));
          setDockTab('chat');
          setDockOpen(true);
        }}
      />

      <ChronicleEndingModal
        open={chronicleState.open}
        outcome={chronicleState.outcome}
        edition={chronicleState.edition}
        loading={chronicleState.loading}
        error={chronicleState.error}
        stats={chronicleState.snapshot}
        onPlayAgain={handleResetAll}
        onRetry={() =>
          void generateChronicleEdition(chronicleState.outcome, {
            credits: chronicleState.snapshot.credits,
            questsCompleted: chronicleState.snapshot.questsCompleted,
          })
        }
        onContinueRoam={() =>
          setChronicleState((prev) => ({ ...prev, open: false }))
        }
      />
      <ControlsIntelModal
        open={controlsOpen}
        player={playerState}
        totalMemories={totalMemories}
        totalClues={sim.clues.length}
        activeCompanionId={activeCompanionId}
        onClose={() => setControlsOpen(false)}
        onOpenMissions={() => setDirectorTab('missions')}
        onOpenPolice={() => setDirectorTab('police')}
        onOpenBurnerPhone={() => {
          setPhoneOpen(true);
          handleMarkAllPhoneRead();
        }}
        onOpenShowcase={() => {
          setControlsOpen(false);
          setShowLanding(true);
        }}
      />
    </div>
  );
}
