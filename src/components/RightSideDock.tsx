import {
  AlertTriangle,
  AudioWaveform,
  Brain,
  BriefcaseMedical,
  CheckCircle2,
  Coins,
  Compass,
  Eye,
  FileSearch,
  Flame,
  Heart,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  MessageSquare,
  Radio,
  Shield,
  ShieldAlert,
  Target,
  Timer,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  DEFAULT_NPC_GOALS,
  EMOTION_STYLES,
  INITIAL_PERSONAL_GOALS,
  MAX_MEDICAL_KITS,
  MAX_POLICE_BRIBE_PASSES,
  NPC_ORDER,
  NPC_PROFILES,
  formatCityTime,
  getDynamicNpcMoodShift,
  getMedicalKitPrice,
  getNpcPairKey,
  getRelationshipLabel,
} from '../data/npcs';
import type {
  InventoryItem,
  NpcBanterEvent,
  NpcId,
  NpcProfile,
  NpcRelationshipEntry,
  NpcRuntimeState,
  PlayerState,
  SharedClue,
  SideQuest,
  SpeechInputLang,
  SpeechLang,
  StreetRumor,
  WorldEffectsState,
  WorldObservationEvent,
  WorldState,
  ZoyaCompanionAction,
} from '../types/simulation';
import { DialogueHub } from './DialogueHub';
import { LiveCommsPanel } from './LiveCommsPanel';

export type RightDockTab = 'chat' | 'live' | 'memory' | 'clues';

interface RightSideDockProps {
  open: boolean;
  activeTab: RightDockTab;
  profile: NpcProfile;
  runtime: NpcRuntimeState;
  world: WorldState;
  clues: SharedClue[];
  rumors: StreetRumor[];
  player: PlayerState;
  worldEffects: WorldEffectsState;
  meeraTrust: number;
  cityReputation: number;
  sideQuests: SideQuest[];
  banterLog: NpcBanterEvent[];
  npcRelationships: Record<string, NpcRelationshipEntry>;
  observations: WorldObservationEvent[];
  isFetchingBanter: boolean;
  isSending: boolean;
  apiError: string | null;
  autoSpeak: boolean;
  speechLang: SpeechInputLang;
  isListening: boolean;
  interimTranscript: string;
  speechError: string | null;
  speakingMessageId: string | null;
  zoyaFollowing?: boolean;
  activeCompanionId?: NpcId | null;
  companionSkillCooldownSec?: number;
  groupPartnerId?: NpcId | null;
  onSetGroupPartner?: (partnerId: NpcId | null) => void;
  onRecruitCompanion?: (npcId: NpcId | null) => void;
  onTriggerCompanionSkill?: (npcId: NpcId) => void;
  onResolvePersonalGoal?: (npcId: NpcId, choice: 'help' | 'sabotage') => void;
  onZoyaCommand?: (action: ZoyaCompanionAction) => void;
  onBuyMedicalKit: () => void;
  onUseMedicalKit: () => void;
  onBuyNitroArmor: () => void;
  onBuyEspressoBoost: () => void;
  onBuyBribePass: () => void;
  onUseBribePass: () => void;
  onResprayCoolDown: () => void;
  onBribeCredits: (amount: number) => void;
  onGiftItem: (item: InventoryItem) => void;
  onPresentClue: (clue: SharedClue) => void;
  onTriggerBanter: () => void;
  onSummonMeeting: () => void;
  onGenerateAutoQuest?: (kind?:NonNullable<SideQuest['job']>['kind']) => void;
  onStartTimedRace?: () => void;
  onChangeTab: (tab: RightDockTab) => void;
  onClose: () => void;
  onSendMessage: (text: string) => void;
  onSendTranscriptToNpc: (text: string) => void;
  onLogLiveExchange: (
    npcId: NpcId,
    playerText: string | null,
    npcText: string | null
  ) => void;
  onRetryLast: () => void;
  onDismissError: () => void;
  onToggleAutoSpeak: () => void;
  onToggleSpeechLang: () => void;
  onToggleListening: () => void;
  onSpeakMessage: (messageId: string, text: string, lang?: SpeechLang) => void;
  onStopSpeaking: () => void;
}

export function RightSideDock({
  open,
  activeTab,
  profile,
  runtime,
  world,
  clues,
  rumors,
  player,
  worldEffects,
  meeraTrust,
  cityReputation,
  sideQuests,
  banterLog,
  npcRelationships,
  observations,
  isFetchingBanter,
  isSending,
  apiError,
  autoSpeak,
  speechLang,
  isListening,
  interimTranscript,
  speechError,
  speakingMessageId,
  zoyaFollowing = false,
  activeCompanionId = null,
  companionSkillCooldownSec = 0,
  groupPartnerId = null,
  onSetGroupPartner,
  onRecruitCompanion,
  onTriggerCompanionSkill,
  onResolvePersonalGoal,
  onZoyaCommand,
  onBuyMedicalKit,
  onUseMedicalKit,
  onBuyNitroArmor,
  onBuyEspressoBoost,
  onBuyBribePass,
  onUseBribePass,
  onResprayCoolDown,
  onBribeCredits,
  onGiftItem,
  onPresentClue,
  onTriggerBanter,
  onSummonMeeting,
  onGenerateAutoQuest,
  onStartTimedRace,
  onChangeTab,
  onClose,
  onSendMessage,
  onSendTranscriptToNpc,
  onLogLiveExchange,
  onRetryLast,
  onDismissError,
  onToggleAutoSpeak,
  onToggleSpeechLang,
  onToggleListening,
  onSpeakMessage,
  onStopSpeaking,
}: RightSideDockProps) {
  if (!open) return null;

  const repPercent = Math.round(((cityReputation + 100) / 200) * 100);
  const repLabel =
    cityReputation >= 45
      ? 'Hack City Legend'
      : cityReputation >= 15
        ? 'Respected'
        : cityReputation <= -45
          ? 'Infamous'
          : cityReputation <= -15
            ? 'Notorious'
            : 'Neutral';
  const repColorClass =
    cityReputation >= 15
      ? 'text-emerald-300'
      : cityReputation <= -15
        ? 'text-rose-300'
        : 'text-slate-300';
  const activeGoalText = runtime.activeGoal || DEFAULT_NPC_GOALS[profile.id];

  const panelContent = (
    <aside className="w-full sm:w-[400px] h-full sm:h-[min(70dvh,calc(100dvh-116px))] sm:max-h-[calc(100dvh-116px)] rounded-2xl bg-[#172029] border border-white/15 flex flex-col shrink-0 shadow-2xl overflow-hidden">
      {/* Compact Dock Top Tabs + Close */}
      <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-1.5 shrink-0 bg-[#172029]">
        <div className="flex-1 grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#111922]">
          <button
            type="button"
            onClick={() => onChangeTab('chat')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'chat'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('live')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'live'
                ? 'bg-fuchsia-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <AudioWaveform className="w-3.5 h-3.5 shrink-0" />
            <span>Live</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('memory')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'memory'
                ? 'bg-[#493630] text-cyan-200'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Brain className="w-3.5 h-3.5 shrink-0" />
            <span>{runtime.memories.length}</span>
          </button>
          <button
            type="button"
            title="Jobs and clues" onClick={() => onChangeTab('clues')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'clues'
                ? 'bg-[#493630] text-amber-200'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5 shrink-0" />
            <span>Jobs · {clues.length}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Collapse panel"
          aria-label="Collapse right panel"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'chat' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <DialogueHub
            profile={profile}
            runtime={runtime}
            clues={clues}
            player={player}
            worldEffects={worldEffects}
            meeraTrust={meeraTrust}
            isSending={isSending}
            apiError={apiError}
            autoSpeak={autoSpeak}
            speechLang={speechLang}
            isListening={isListening}
            interimTranscript={interimTranscript}
            speechError={speechError}
            speakingMessageId={speakingMessageId}
            zoyaFollowing={zoyaFollowing}
            activeCompanionId={activeCompanionId}
            companionSkillCooldownSec={companionSkillCooldownSec}
            groupPartnerId={groupPartnerId}
            onSetGroupPartner={onSetGroupPartner}
            onRecruitCompanion={onRecruitCompanion}
            onTriggerCompanionSkill={onTriggerCompanionSkill}
            onZoyaCommand={onZoyaCommand}
            onBuyMedicalKit={onBuyMedicalKit}
            onUseMedicalKit={onUseMedicalKit}
            onBuyNitroArmor={onBuyNitroArmor}
            onBuyEspressoBoost={onBuyEspressoBoost}
            onBuyBribePass={onBuyBribePass}
            onUseBribePass={onUseBribePass}
            onResprayCoolDown={onResprayCoolDown}
            onBribeCredits={onBribeCredits}
            onGiftItem={onGiftItem}
            onPresentClue={onPresentClue}
            onSendMessage={onSendMessage}
            onRetryLast={onRetryLast}
            onDismissError={onDismissError}
            onToggleAutoSpeak={onToggleAutoSpeak}
            onToggleSpeechLang={onToggleSpeechLang}
            onToggleListening={onToggleListening}
            onSpeakMessage={onSpeakMessage}
            onStopSpeaking={onStopSpeaking}
          />
        </div>
      ) : activeTab === 'live' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
          <LiveCommsPanel
            profile={profile}
            runtime={runtime}
            world={world}
            onSendTranscriptToNpc={onSendTranscriptToNpc}
            onLogLiveExchange={onLogLiveExchange}
          />
        </div>
      ) : activeTab === 'memory' ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          {/* Field Inventory & Vitals */}
          <section className="rounded-xl bg-[#392B26] border border-emerald-400/25 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <BriefcaseMedical className="w-3.5 h-3.5 text-emerald-400" />
                <span>Field Inventory</span>
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-amber-300 tabular-nums">
                <Coins className="w-3 h-3 text-amber-400" />
                {player.credits}₡
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
              <div className="rounded-lg bg-[#241D1A] border border-slate-400/15 px-2.5 py-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Heart className="w-3 h-3" />
                  HP
                </span>
                <span className="text-slate-100">{player.health}%</span>
              </div>
              <div className="rounded-lg bg-[#241D1A] border border-slate-400/15 px-2.5 py-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-cyan-300">
                  <Zap className="w-3 h-3" />
                  STA
                </span>
                <span className="text-slate-100">{player.stamina}%</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-100">
                  Trauma Medical Kit{' '}
                  <span className="font-mono text-emerald-300">
                    ×{player.medicalKits}/{MAX_MEDICAL_KITS}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Instant 100% Heal + 60s Stamina Surge [H]
                </div>
              </div>
              <button
                type="button"
                disabled={player.medicalKits <= 0}
                onClick={onUseMedicalKit}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-[11px] transition-colors shrink-0 whitespace-nowrap"
              >
                Use Kit
              </button>
            </div>

            {player.medicalKits === 0 && (
              <p className="text-[11px] text-slate-400 leading-snug">
                Purchase kits from Dr. Meera Nair at Neon Mercy Clinic (
                {getMedicalKitPrice(meeraTrust)}₡).
              </p>
            )}

            {/* Police Bribe Passes & Vehicle Upgrade Status */}
            <div className="pt-2 border-t border-slate-400/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-amber-200 flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      Police Bribe Pass{' '}
                      <span className="font-mono text-amber-300">
                        ×{player.policeBribePasses ?? 0}/{MAX_POLICE_BRIBE_PASSES}
                      </span>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Instantly clears 2 Wanted Stars (Buy at Vikram&apos;s Garage)
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    (player.policeBribePasses ?? 0) <= 0 ||
                    player.wantedLevel <= 0
                  }
                  onClick={onUseBribePass}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-[11px] transition-colors shrink-0 whitespace-nowrap"
                >
                  Use -2★
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#241D1A] border border-slate-400/15 px-2.5 py-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-slate-200">
                  <Flame className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                  <span>Turbo Banshee Nitro &amp; Armor</span>
                </span>
                <span
                  className={`font-mono font-semibold ${
                    worldEffects.bansheeNitroArmor
                      ? 'text-fuchsia-300'
                      : 'text-slate-500'
                  }`}
                >
                  {worldEffects.bansheeNitroArmor ? 'Equipped' : 'Stock'}
                </span>
              </div>
            </div>

            {/* Carried Gift / Trade Items */}
            {(player.inventory ?? []).filter((i) => i.quantity > 0).length > 0 && (
              <div className="pt-2 border-t border-slate-400/15 space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Carried Items (Gift via Chat)
                </div>
                <ul className="space-y-1">
                  {(player.inventory ?? [])
                    .filter((item) => item.quantity > 0)
                    .map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-[11px] rounded-lg bg-[#241D1A] border border-slate-400/15 px-2.5 py-1.5"
                      >
                        <span className="text-slate-200 truncate">
                          {item.name}
                        </span>
                        <span className="font-mono text-cyan-300 shrink-0 tabular-nums">
                          ×{item.quantity}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </section>
          {/* City-Wide Reputation */}
          <section className="rounded-xl bg-[#392B26] border border-slate-400/15 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200">
                City-Wide Reputation
              </h3>
              <span
                className={`text-xs font-mono font-semibold tabular-nums ${repColorClass}`}
              >
                {cityReputation > 0 ? `+${cityReputation}` : cityReputation} ·{' '}
                {repLabel}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden relative">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  cityReputation >= 15
                    ? 'bg-gradient-to-r from-cyan-500 to-emerald-400'
                    : cityReputation <= -15
                      ? 'bg-gradient-to-r from-rose-600 to-amber-500'
                      : 'bg-gradient-to-r from-slate-500 to-cyan-400'
                }`}
                style={{ width: `${repPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>-100 Infamous</span>
              <span>0 Neutral</span>
              <span>+100 Legend</span>
            </div>
          </section>

          {/* NPC Personal Secret Agenda & Dynamic Mood */}
          {(() => {
            const pGoal = runtime.personalGoal ?? INITIAL_PERSONAL_GOALS[profile.id];
            const dynamicMood = getDynamicNpcMoodShift(
              profile.id,
              world.clockMinutes,
              world.weather
            );
            return (
              <section className="rounded-xl bg-[#392B26] border border-slate-400/15 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 min-w-0">
                    <Target className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                    <span className="truncate">{pGoal.title}</span>
                  </h3>
                  <span
                    className={`text-[10px] font-mono font-semibold shrink-0 ${
                      pGoal.status === 'helped'
                        ? 'text-emerald-300'
                        : pGoal.status === 'sabotaged'
                          ? 'text-rose-400'
                          : 'text-fuchsia-300'
                    }`}
                  >
                    {pGoal.status === 'helped'
                      ? 'Helped'
                      : pGoal.status === 'sabotaged'
                        ? 'Sabotaged'
                        : `${pGoal.progress}%`}
                  </span>
                </div>

                {/* Personal Agenda Progress Bar */}
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pGoal.status === 'helped'
                        ? 'bg-emerald-400'
                        : pGoal.status === 'sabotaged'
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-fuchsia-500 to-cyan-400'
                    }`}
                    style={{ width: `${Math.max(4, Math.min(100, pGoal.progress))}%` }}
                  />
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {pGoal.secretAgenda}
                </p>

                <div className="text-[11px] text-slate-400 leading-snug pt-1 border-t border-slate-400/10">
                  <span className="text-cyan-300 font-medium">Current Mood · {dynamicMood.label}:</span>{' '}
                  {dynamicMood.detail}
                </div>

                {pGoal.status === 'active' && onResolvePersonalGoal ? (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => onResolvePersonalGoal(profile.id, 'help')}
                      title={pGoal.helpReward}
                      className="px-2 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-[11px] font-semibold text-emerald-200 transition-colors disabled:opacity-50"
                    >
                      Help Agenda
                    </button>
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => onResolvePersonalGoal(profile.id, 'sabotage')}
                      title={pGoal.sabotageConsequence}
                      className="px-2 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-[11px] font-semibold text-rose-200 transition-colors disabled:opacity-50"
                    >
                      Sabotage
                    </button>
                  </div>
                ) : (
                  <div
                    className={`text-[11px] pt-1 ${
                      pGoal.status === 'helped' ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {pGoal.status === 'helped'
                      ? `Reward unlocked: ${pGoal.helpReward}`
                      : `Fallout: ${pGoal.sabotageConsequence}`}
                  </div>
                )}

                {runtime.isBluffing && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>Currently guarded / bluffing in conversation.</span>
                  </div>
                )}
                {(runtime.contradictionsCaught ?? 0) > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px] text-rose-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Caught you in {runtime.contradictionsCaught} conflicting{' '}
                      {runtime.contradictionsCaught === 1 ? 'story' : 'stories'}.
                    </span>
                  </div>
                )}
                <div className="text-[11px] text-slate-400 leading-snug pt-1 border-t border-slate-400/10">
                  Focus: {activeGoalText}
                </div>
              </section>
            );
          })()}

          {/* Active Memory List */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold text-slate-200">
                What {profile.shortName} Remembers
              </h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {runtime.memories.length} stored
              </span>
            </div>

            {runtime.longTermSummary && (
              <div className="mb-2.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/25 p-3 text-xs leading-relaxed text-slate-200">
                <div className="text-[10px] font-mono uppercase tracking-wider text-fuchsia-300 mb-1">
                  Long-Term Summary (Earlier Facts)
                </div>
                <p>{runtime.longTermSummary}</p>
              </div>
            )}

            {runtime.memories.length === 0 && !runtime.longTermSummary ? (
              <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#392B26]/40 p-4 text-xs text-slate-400 leading-relaxed">
                No facts extracted yet. Speak with {profile.shortName} in the
                Chat tab—new player details, motives, and cross-character leads
                will appear here live.
              </div>
            ) : (
              <ul className="space-y-2">
                {[...runtime.memories].reverse().map((item, idx) => {
                  const style = EMOTION_STYLES[item.emotionAtTime];
                  return (
                    <motion.li
                      key={item.id}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`rounded-xl p-3 border text-xs leading-relaxed ${
                        idx === 0
                          ? 'bg-cyan-500/10 border-cyan-400/35 text-slate-100'
                          : 'bg-[#392B26] border-slate-400/15 text-slate-200'
                      }`}
                    >
                      <p>{item.fact}</p>
                      <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-400 font-mono tabular-nums">
                        <span>{item.cityTime}</span>
                        <span aria-hidden="true">·</span>
                        <span className={style.textClass}>
                          {item.emotionAtTime}
                        </span>
                        {idx === 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-cyan-300 font-sans">
                              Latest
                            </span>
                          </>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Live 3D Face-to-Face Encounters & NPC-to-NPC Comms */}
          <section className="pt-4 border-t border-slate-400/15">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Live NPC Encounters</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onSummonMeeting}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-medium text-cyan-200 transition-colors whitespace-nowrap"
                >
                  <Users className="w-3 h-3" />
                  <span>Watch 3D Meet</span>
                </button>
                <button
                  type="button"
                  disabled={isFetchingBanter}
                  onClick={onTriggerBanter}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/40 text-[11px] font-medium text-fuchsia-200 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {isFetchingBanter ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Radio className="w-3 h-3" />
                  )}
                  <span>Radio</span>
                </button>
              </div>
            </div>
            {banterLog.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                NPCs roam Hack City on their own and stop to talk face-to-face
                when they cross paths. Tap Watch 3D Meet to observe two
                characters talking live on the street.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {[...banterLog].reverse().slice(0, 4).map((b) => (
                  <li
                    key={b.id}
                    className="rounded-xl p-3 bg-[#392B26] border border-fuchsia-400/25 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-fuchsia-300">
                      <span className="truncate">
                        {b.fromNpcName.split(' ')[0]} ↔{' '}
                        {b.toNpcName.split(' ')[0]}
                        {b.kind === 'face_to_face' && b.locationLabel
                          ? ` · ${b.locationLabel}`
                          : ' · Radio'}
                      </span>
                      <span className="text-slate-400 shrink-0 tabular-nums">
                        {b.cityTime}
                      </span>
                    </div>
                    <p className="text-slate-200 leading-relaxed">
                      <span className="text-cyan-300 font-medium">
                        {b.fromNpcName.split(' ')[0]}:
                      </span>{' '}
                      &ldquo;{b.lineA}&rdquo;
                    </p>
                    <p className="text-slate-300 leading-relaxed">
                      <span className="text-amber-300 font-medium">
                        {b.toNpcName.split(' ')[0]}:
                      </span>{' '}
                      &ldquo;{b.lineB}&rdquo;
                    </p>
                    {b.lineC && (
                      <p className="text-slate-300 leading-relaxed">
                        <span className="text-cyan-300 font-medium">
                          {b.fromNpcName.split(' ')[0]}:
                        </span>{' '}
                        &ldquo;{b.lineC}&rdquo;
                      </p>
                    )}
                    {b.transferredMemory && (
                      <div className="pt-1.5 border-t border-slate-400/15 text-[11px] text-emerald-300 leading-snug">
                        Intel shared: {b.transferredMemory}
                      </div>
                    )}
                    {b.contradictionExposed && (
                      <div className="pt-1.5 border-t border-rose-400/25 text-[11px] text-rose-300 font-medium leading-snug flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                        <span>Fact-check caught lie: {b.contradictionExposed}</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* NPC-to-NPC Relationship Bonds for Active Character */}
            <div className="mt-4 pt-3 border-t border-slate-400/15">
              <div className="text-[11px] font-semibold text-slate-300 mb-2">
                {profile.shortName.split(' ')[0]}&apos;s Bonds Across Hack City
              </div>
              <ul className="space-y-1.5">
                {NPC_ORDER.filter((otherId) => otherId !== profile.id).map(
                  (otherId) => {
                    const entry = npcRelationships[
                      getNpcPairKey(profile.id, otherId)
                    ] ?? { affinity: 20 };
                    const statusText = getRelationshipLabel(entry.affinity);
                    const toneClass =
                      entry.affinity >= 50
                        ? 'text-emerald-300'
                        : entry.affinity >= 15
                          ? 'text-cyan-300'
                          : entry.affinity >= -15
                            ? 'text-slate-300'
                            : 'text-rose-300';
                    return (
                      <li
                        key={otherId}
                        className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-400/10 last:border-b-0"
                      >
                        <span className="text-slate-200 truncate">
                          {NPC_PROFILES[otherId].shortName}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 flex items-center gap-1.5">
                          <span className={toneClass}>{statusText}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-400">
                            {entry.affinity >= 0 ? `+${entry.affinity}` : entry.affinity}
                          </span>
                        </span>
                      </li>
                    );
                  }
                )}
              </ul>
            </div>
          </section>

          {/* 3D Street Sightings */}
          <section className="pt-4 border-t border-slate-400/15">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-amber-400" />
                <span>3D Street Sightings</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {observations.length} logged
              </span>
            </div>
            {observations.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                Drive fast past NPCs, arrive in a ride, or crash near landmarks
                — NPCs notice and bring it up in conversation.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {[...observations].reverse().slice(0, 5).map((obs) => (
                  <li
                    key={obs.id}
                    className="rounded-lg px-2.5 py-2 bg-[#392B26] border border-slate-400/15 text-[11px] text-slate-300 leading-snug"
                  >
                    <span>{obs.summary}</span>
                    <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                      {obs.cityTime}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Guarded Secret Status */}
          <section className="pt-4 border-t border-slate-400/15">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Guarded Secret</span>
              </h3>
              <span
                className={`text-xs font-medium inline-flex items-center gap-1 ${
                  runtime.secretUnlocked ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {runtime.secretUnlocked ? (
                  <>
                    <LockOpen className="w-3 h-3" />
                    Revealed
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3" />
                    Guarded
                  </>
                )}
              </span>
            </div>

            <div className="rounded-xl bg-[#392B26] border border-slate-400/15 p-3.5 space-y-1.5">
              <p className="text-xs font-medium text-slate-100">
                {profile.secretTitle}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {runtime.secretUnlocked
                  ? `${profile.shortName} disclosed this intel. Mention it to other contacts across Hack City to trigger dynamic reactions.`
                  : profile.secretHint}
              </p>
            </div>
          </section>

          {/* Street Rumor Network */}
          <section className="pt-4 border-t border-slate-400/15">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-200">
                Street Rumor Network
              </h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {rumors.length} circulating
              </span>
            </div>
            {rumors.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                No word on the streets yet. Impress or anger any NPC and word
                will spread to the other contacts across Hack City.
              </p>
            ) : (
              <ul className="space-y-2">
                {[...rumors].reverse().slice(0, 5).map((r) => (
                  <li
                    key={r.id}
                    className={`rounded-xl p-2.5 border text-xs leading-relaxed ${
                      r.sentiment === 'hostile'
                        ? 'bg-rose-500/10 border-rose-400/30 text-rose-100'
                        : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100'
                    }`}
                  >
                    <p>{r.summary}</p>
                    <div className="text-[10px] font-mono text-slate-400 mt-1">
                      Spread by {r.fromNpcName} · {r.cityTime}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Active World Context */}
          <section className="pt-4 border-t border-slate-400/15">
            <h3 className="text-xs font-semibold text-slate-200 mb-2.5">
              Live Prompt Context
            </h3>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">City Time</dt>
                <dd className="font-mono text-slate-200 tabular-nums">
                  {formatCityTime(world.clockMinutes)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Weather</dt>
                <dd className="text-slate-200">{world.weather}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Active Event</dt>
                <dd className="text-slate-200 text-right truncate max-w-[190px]">
                  {world.cityEvent}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Personality</dt>
                <dd className="text-slate-300 text-right">
                  {profile.traits.join(' · ')}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
          {/* Dynamic Side-Quests & Timed Street Runs */}
          <section className="pb-4 border-b border-slate-400/15">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-cyan-400" />
                <span>Side-Quests &amp; Runs</span>
              </h3>
              <div className="flex items-center gap-1.5">
                {onStartTimedRace && (
                  <button
                    type="button"
                    onClick={onStartTimedRace}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-semibold text-amber-200 transition-colors whitespace-nowrap"
                  >
                    <Timer className="w-3 h-3" />
                    <span>Timed Run</span>
                  </button>
                )}
                {onGenerateAutoQuest && (
                  <button
                    type="button"
                    onClick={()=>onGenerateAutoQuest()}
                    className="px-2 py-0.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-[10px] font-semibold text-cyan-200 transition-colors whitespace-nowrap"
                  >
                    New Quest
                  </button>
                )}
              </div>
            </div>
            {onGenerateAutoQuest && <div className="space-y-1.5">
              <p className="text-[11px] text-slate-300">Start a job · replaces the current side quest</p>
              <div className="grid grid-cols-2 gap-1.5">
                {([['cargo','Parcel run'],['runner','Foot pursuit'],['sedan','Car chase'],['relay','Radio relay']] as const).map(([kind,label])=>
                  <button key={kind} type="button" onClick={()=>onGenerateAutoQuest(kind)}
                    className="text-xs rounded-lg border border-cyan-300/25 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-100 py-2">{label}</button>)}
              </div>
            </div>}
            {sideQuests.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                Auto-dispatching a fresh Big City run shortly — or tap Timed Run
                for a high-payout Street Race / Police Getaway.
              </p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {[...sideQuests].reverse().map((q) => (
                  <li
                    key={q.id}
                    className={`rounded-xl p-3 border text-xs space-y-1 ${
                      q.status === 'active'
                        ? q.questType === 'getaway' ||
                          q.questType === 'street_race'
                          ? 'bg-amber-500/10 border-amber-400/45 text-slate-100'
                          : 'bg-cyan-500/10 border-cyan-400/35 text-slate-100'
                        : q.status === 'failed'
                          ? 'bg-rose-950/35 border-rose-500/30 text-slate-400'
                          : 'bg-[#392B26]/70 border-emerald-400/25 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100 flex items-center gap-1.5 min-w-0">
                        {(q.questType === 'street_race' ||
                          q.questType === 'getaway') && (
                          <span className="px-1 py-0.5 rounded bg-amber-500/20 text-[9px] font-mono uppercase text-amber-300 shrink-0">
                            {q.job?.kind ?? (q.questType === 'street_race' ? 'Race' : 'Getaway')}
                          </span>
                        )}
                        <span className="truncate">{q.title}</span>
                      </span>
                      <span
                        className={`text-[10px] font-mono inline-flex items-center gap-1 shrink-0 ${
                          q.status === 'completed'
                            ? 'text-emerald-300'
                            : q.status === 'failed'
                              ? 'text-rose-400'
                              : 'text-cyan-300'
                        }`}
                      >
                        {q.status === 'completed' && (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {q.status === 'completed'
                          ? 'Done'
                          : q.status === 'failed'
                            ? 'Expired'
                            : q.timeLimitSeconds
                              ? `${q.timeLimitSeconds}s`
                              : 'Active'}
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {q.objectiveText}
                    </p>
                    <div className="text-[10px] font-mono text-slate-400 pt-0.5">
                      {q.giverNpcName} → {q.targetLabel} · {q.rewardSummary}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <FileSearch className="w-3.5 h-3.5 text-amber-400" />
                <span>Downtown Heist Investigation</span>
              </h3>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                {Math.min(clues.length, 6)} / 6
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-fuchsia-400 transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((clues.length / 6) * 100))}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Clues unlocked from Zoya, Vikram, Ananya, Inspector Arjun, Dr.
              Meera, and Aarav appear here. Share one NPC&apos;s intel with
              another to shift their trust.
            </p>
          </div>

          {clues.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#392B26]/40 p-4 text-xs text-slate-400 leading-relaxed">
              No heist leads uncovered yet. Visit Ananya at Midnight Synth Café,
              Dr. Meera at Neon Mercy Clinic, or Aarav at Palm Arcade Corner.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {clues.map((clue) => (
                <li
                  key={clue.id}
                  className="rounded-xl bg-[#392B26] border border-amber-400/30 p-3.5 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-amber-200">
                    {clue.title}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {clue.detail}
                  </p>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums pt-1">
                    Source: {clue.sourceNpcName} · {clue.cityTime}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );

  return (
    <>
      <div
        className="sm:hidden absolute inset-0 bg-black/55 z-30"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-x-2 bottom-2 top-2 sm:top-auto sm:inset-x-auto sm:bottom-4 sm:right-4 z-30 flex items-end justify-end">
        <div className="pointer-events-auto w-full h-full sm:w-auto sm:h-auto flex">
          {panelContent}
        </div>
      </div>
    </>
  );
}
