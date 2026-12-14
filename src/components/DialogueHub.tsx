import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BriefcaseMedical,
  Coffee,
  Coins,
  FileSearch,
  Flame,
  Gift,
  Heart,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Music,
  Navigation,
  Package,
  Paintbrush,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isStaticHostWithoutBackend } from '../utils/backendUrl';
import {
  COMPANION_SKILLS,
  EMOTION_STYLES,
  ESPRESSO_BOOST_COST,
  MAX_MEDICAL_KITS,
  MAX_POLICE_BRIBE_PASSES,
  NITRO_ARMOR_COST,
  NPC_ORDER,
  NPC_PROFILES,
  POLICE_BRIBE_PASS_COST,
  RESPRAY_COOLDOWN_COST,
  getContextualQuickPrompts,
  getMedicalKitPrice,
} from '../data/npcs';
import type {
  InventoryItem,
  NpcId,
  NpcProfile,
  NpcRuntimeState,
  PlayerState,
  SharedClue,
  SpeechInputLang,
  SpeechLang,
  WorldEffectsState,
  ZoyaCompanionAction,
} from '../types/simulation';

interface DialogueHubProps {
  profile: NpcProfile;
  runtime: NpcRuntimeState;
  clues: SharedClue[];
  player: PlayerState;
  worldEffects?: WorldEffectsState;
  meeraTrust: number;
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
  onZoyaCommand?: (action: ZoyaCompanionAction) => void;
  onBuyMedicalKit: () => void;
  onUseMedicalKit: () => void;
  onBuyNitroArmor?: () => void;
  onBuyEspressoBoost?: () => void;
  onBuyBribePass?: () => void;
  onUseBribePass?: () => void;
  onResprayCoolDown?: () => void;
  onBribeCredits: (amount: number) => void;
  onGiftItem: (item: InventoryItem) => void;
  onPresentClue: (clue: SharedClue) => void;
  onSendMessage: (text: string) => void;
  onRetryLast: () => void;
  onDismissError: () => void;
  onToggleAutoSpeak: () => void;
  onToggleSpeechLang: () => void;
  onToggleListening: () => void;
  onSpeakMessage: (messageId: string, text: string, lang?: SpeechLang) => void;
  onStopSpeaking: () => void;
}

export function DialogueHub({
  profile,
  runtime,
  clues,
  player,
  worldEffects,
  meeraTrust,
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
  onSendMessage,
  onRetryLast,
  onDismissError,
  onToggleAutoSpeak,
  onToggleSpeechLang,
  onToggleListening,
  onSpeakMessage,
  onStopSpeaking,
}: DialogueHubProps) {
  const [input, setInput] = useState('');
  const [activeActionTray, setActiveActionTray] = useState<'gift' | 'clue' | null>(null);
  const [showGroupPicker, setShowGroupPicker] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSceneFailed(false);
    setPortraitFailed(false);
    setActiveActionTray(null);
    setShowGroupPicker(false);
  }, [profile.id]);

  const giftableItems: InventoryItem[] = [
    ...(player.inventory ?? []).filter((item) => item.quantity > 0),
    ...(player.medicalKits > 0
      ? [
          {
            id: 'trauma_medkit' as const,
            name: 'Trauma Medical Kit',
            description: 'Sealed clinic-grade emergency medkit.',
            quantity: player.medicalKits,
            category: 'medical' as const,
          },
        ]
      : []),
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [runtime.messages.length, isSending, profile.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const quickPrompts = getContextualQuickPrompts(
    profile.id,
    runtime.trust,
    runtime.secretUnlocked,
    clues
  );

  const emotionStyle = EMOTION_STYLES[runtime.emotion];

  const trustBarGradient =
    profile.accent === 'cyan'
      ? 'from-cyan-500 to-teal-300'
      : profile.accent === 'amber'
        ? 'from-amber-500 to-yellow-300'
        : profile.accent === 'emerald'
          ? 'from-emerald-500 to-teal-300'
          : profile.accent === 'sky'
            ? 'from-sky-500 to-cyan-300'
            : profile.accent === 'rose'
              ? 'from-rose-500 to-pink-300'
              : 'from-fuchsia-500 to-pink-300';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#1E1917] overflow-hidden">
      {isStaticHostWithoutBackend() && (
        <p role="status" className="shrink-0 px-3 py-1.5 bg-amber-950/40 border-b border-amber-400/20 text-[10px] text-amber-100">
          Offline NPC chat · Live AI backend not connected
        </p>
      )}
      {/* Compact Active NPC Header Banner */}
      <section className="relative shrink-0 border-b border-slate-400/15 overflow-hidden">
        {!sceneFailed ? (
          <img
            src={profile.sceneUrl}
            alt={profile.location}
            referrerPolicy="no-referrer"
            onError={() => setSceneFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-40"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[#392B26] via-[#422F2A] to-[#2E2420]" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#1E1917]/80 via-[#1E1917]/88 to-[#1E1917]/95"
          aria-hidden="true"
        />

        <div className="relative z-10 p-3.5 space-y-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {!portraitFailed ? (
              <img
                src={profile.portraitUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                onError={() => setPortraitFailed(true)}
                className="w-11 h-11 rounded-lg object-cover border border-white/20 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-[#392B26] border border-white/20 flex items-center justify-center font-display font-bold text-xs text-slate-200 shrink-0">
                {profile.shortName.slice(0, 2)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-white truncate">
                  {profile.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border shrink-0 ${emotionStyle.bgClass} ${emotionStyle.borderClass} ${emotionStyle.textClass}`}
                >
                  <span aria-hidden="true">{emotionStyle.symbol}</span>
                  <span>{runtime.emotion}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-300 mt-0.5 truncate">
                <span className="truncate">{profile.role}</span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-slate-300 truncate">
                  <MapPin className="w-3 h-3 text-cyan-400 shrink-0" />
                  <span className="truncate">{profile.location}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Compact Trust Meter */}
          <div className="bg-[#2B221F]/85 border border-slate-400/15 rounded-lg px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Trust Meter</span>
              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                {runtime.lastTrustDelta !== null && runtime.lastTrustDelta !== 0 && (
                  <span
                    className={`font-semibold ${
                      runtime.lastTrustDelta > 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {runtime.lastTrustDelta > 0
                      ? `+${runtime.lastTrustDelta}`
                      : runtime.lastTrustDelta}
                  </span>
                )}
                <span className="font-semibold text-white">
                  {runtime.trust}%
                </span>
              </div>
            </div>
            <div
              className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden"
              role="progressbar"
              aria-valuenow={runtime.trust}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${profile.name} trust level`}
            >
              <div
                className={`h-full rounded-full bg-gradient-to-r ${trustBarGradient} transition-all duration-300`}
                style={{ width: `${runtime.trust}%` }}
              />
            </div>
          </div>

          {/* Multi-NPC 3-Way Group Chat & Universal Companion Recruitment Row */}
          {(() => {
            const skill = COMPANION_SKILLS[profile.id];
            const isThisCompanion = activeCompanionId === profile.id;
            const canRecruit = runtime.trust >= skill.requiredTrust || isThisCompanion;
            const partnerProfile =
              groupPartnerId && groupPartnerId !== profile.id
                ? NPC_PROFILES[groupPartnerId]
                : null;
            return (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  {onSetGroupPartner && (
                    <button
                      type="button"
                      onClick={() => {
                        if (partnerProfile) {
                          onSetGroupPartner(null);
                          setShowGroupPicker(false);
                        } else {
                          setShowGroupPicker((v) => !v);
                        }
                      }}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                        partnerProfile
                          ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200 hover:bg-fuchsia-500/30'
                          : 'bg-[#2B221F]/90 border-slate-400/20 text-slate-200 hover:border-cyan-400/45 hover:text-cyan-200'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {partnerProfile
                          ? `3-Way: +${partnerProfile.shortName.split(' ')[0]} ×`
                          : 'Add 2nd NPC'}
                      </span>
                    </button>
                  )}

                  {onRecruitCompanion && (
                    <button
                      type="button"
                      disabled={!canRecruit}
                      onClick={() =>
                        onRecruitCompanion(isThisCompanion ? null : profile.id)
                      }
                      title={
                        canRecruit
                          ? `${skill.skillName}: ${skill.passiveDesc}`
                          : `Reach ${skill.requiredTrust}% Trust to recruit ${profile.shortName}`
                      }
                      className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                        isThisCompanion
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400'
                          : canRecruit
                            ? 'bg-[#2B221F]/90 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/20'
                            : 'bg-[#2B221F]/60 border-slate-600/30 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {isThisCompanion
                          ? 'Dismiss Crew'
                          : canRecruit
                            ? 'Recruit Crew'
                            : `Crew (${skill.requiredTrust}%)`}
                      </span>
                    </button>
                  )}
                </div>

                {/* Group Chat Partner Picker */}
                {showGroupPicker && onSetGroupPartner && !partnerProfile && (
                  <div className="bg-[#2B221F]/95 border border-fuchsia-400/35 rounded-lg p-2 space-y-1.5">
                    <div className="text-[10px] text-fuchsia-200 font-medium">
                      Bring a 2nd NPC into this conversation to confront or cross-check:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {NPC_ORDER.filter((id) => id !== profile.id).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            onSetGroupPartner(id);
                            setShowGroupPicker(false);
                          }}
                          className="px-2 py-1 rounded-md bg-[#40302B] hover:bg-fuchsia-500/25 border border-slate-400/20 text-[10px] font-medium text-slate-200 transition-colors"
                        >
                          + {NPC_PROFILES[id].shortName.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Active Companion Unique Skill Bar (for non-Zoya companions; Zoya has her dedicated bar below) */}
                {isThisCompanion && profile.id !== 'zoya' && onTriggerCompanionSkill && (
                  <div className="bg-emerald-950/50 border border-emerald-400/35 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-200 truncate">
                        {skill.skillName}
                      </div>
                      <div className="text-[10px] text-slate-300 truncate">
                        {skill.passiveDesc}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={companionSkillCooldownSec > 0}
                      onClick={() => onTriggerCompanionSkill(profile.id)}
                      className="px-2.5 py-1 rounded-md bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-[10px] transition-colors shrink-0 whitespace-nowrap font-mono tabular-nums"
                    >
                      {companionSkillCooldownSec > 0
                        ? `${companionSkillCooldownSec}s`
                        : skill.activeLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Zoya Kapoor Ride-or-Die Companion Quick Actions */}
          {profile.id === 'zoya' && onZoyaCommand && (
            <div className="bg-rose-950/55 border border-rose-400/35 rounded-lg px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-rose-200 inline-flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  <span>Ride-or-Die Commands</span>
                </span>
                <span className="font-mono text-[10px] text-rose-300/90">
                  {zoyaFollowing ? 'Following You' : 'At Marina'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onZoyaCommand(zoyaFollowing ? 'zoya_stay' : 'zoya_follow')
                  }
                  className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    zoyaFollowing
                      ? 'bg-rose-500 text-slate-950 hover:bg-rose-400'
                      : 'bg-[#2B221F] text-rose-200 border border-rose-400/35 hover:bg-rose-500/20'
                  }`}
                >
                  <Navigation className="w-3 h-3 shrink-0" />
                  <span>{zoyaFollowing ? 'Stay' : 'Follow'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onZoyaCommand('zoya_dance')}
                  className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md bg-[#2B221F] hover:bg-fuchsia-500/20 border border-fuchsia-400/35 text-[10px] font-semibold text-fuchsia-200 transition-colors whitespace-nowrap"
                >
                  <Music className="w-3 h-3 shrink-0" />
                  <span>Dance</span>
                </button>
                <button
                  type="button"
                  onClick={() => onZoyaCommand('zoya_chai_heal')}
                  className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md bg-[#2B221F] hover:bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-semibold text-emerald-200 transition-colors whitespace-nowrap"
                >
                  <Coffee className="w-3 h-3 shrink-0" />
                  <span>Chai</span>
                </button>
                <button
                  type="button"
                  onClick={() => onZoyaCommand('zoya_distract_cops')}
                  className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    player.wantedLevel > 0
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'bg-[#2B221F] text-amber-200 border border-amber-400/35 hover:bg-amber-500/20'
                  }`}
                >
                  <ShieldAlert className="w-3 h-3 shrink-0" />
                  <span>Cops</span>
                </button>
              </div>
            </div>
          )}

          {/* Vikram / Marco Garage Upgrades & Heat Counter */}
          {profile.id === 'marco' && (
            <div className="bg-cyan-950/55 border border-cyan-400/35 rounded-lg px-2.5 py-2 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-cyan-200 inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Garage Upgrades &amp; Heat Bay</span>
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-amber-300 tabular-nums">
                  <Coins className="w-2.5 h-2.5" />
                  {player.credits}₡
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {onBuyNitroArmor && (
                  <div className="flex items-center justify-between gap-2 bg-[#2B221F]/80 border border-slate-400/15 rounded-md px-2 py-1.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-fuchsia-200 flex items-center gap-1 truncate">
                        <Flame className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>Nitro &amp; Armor (Banshee)</span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        +50% top speed &amp; -60% crash damage
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        Boolean(worldEffects?.bansheeNitroArmor) ||
                        player.credits < NITRO_ARMOR_COST
                      }
                      onClick={onBuyNitroArmor}
                      className="px-2 py-1 rounded-md bg-fuchsia-500 hover:bg-fuchsia-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-[10px] transition-colors shrink-0 whitespace-nowrap"
                    >
                      {worldEffects?.bansheeNitroArmor
                        ? 'Equipped'
                        : `${NITRO_ARMOR_COST}₡`}
                    </button>
                  </div>
                )}

                {onBuyBribePass && (
                  <div className="flex items-center justify-between gap-2 bg-[#2B221F]/80 border border-slate-400/15 rounded-md px-2 py-1.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-amber-200 flex items-center gap-1 truncate">
                        <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>
                          Police Bribe Pass ({player.policeBribePasses ?? 0}/
                          {MAX_POLICE_BRIBE_PASSES})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        Instantly clears 2 Wanted Stars anytime
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {player.wantedLevel > 0 &&
                        (player.policeBribePasses ?? 0) > 0 &&
                        onUseBribePass && (
                          <button
                            type="button"
                            onClick={onUseBribePass}
                            className="px-2 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[10px] transition-colors whitespace-nowrap"
                          >
                            Use -2★
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={
                          (player.policeBribePasses ?? 0) >=
                            MAX_POLICE_BRIBE_PASSES ||
                          player.credits < POLICE_BRIBE_PASS_COST
                        }
                        onClick={onBuyBribePass}
                        className="px-2 py-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-[10px] transition-colors whitespace-nowrap"
                      >
                        {(player.policeBribePasses ?? 0) >=
                        MAX_POLICE_BRIBE_PASSES
                          ? 'Full'
                          : `${POLICE_BRIBE_PASS_COST}₡`}
                      </button>
                    </div>
                  </div>
                )}

                {onResprayCoolDown && (
                  <div className="flex items-center justify-between gap-2 bg-[#2B221F]/80 border border-slate-400/15 rounded-md px-2 py-1.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-teal-200 flex items-center gap-1 truncate">
                        <Paintbrush className="w-3 h-3 text-teal-400 shrink-0" />
                        <span>Respray &amp; Cool Down</span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {player.wantedLevel > 0
                          ? `Wipe all ${player.wantedLevel}★ Police Heat immediately`
                          : 'No active Police Heat right now'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        player.wantedLevel <= 0 ||
                        player.credits < RESPRAY_COOLDOWN_COST
                      }
                      onClick={onResprayCoolDown}
                      className="px-2 py-1 rounded-md bg-teal-400 hover:bg-teal-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-[10px] transition-colors shrink-0 whitespace-nowrap"
                    >
                      {RESPRAY_COOLDOWN_COST}₡
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ananya Midnight Synth Café Stamina Boost Counter */}
          {profile.id === 'elena' && onBuyEspressoBoost && (
            <div className="bg-amber-950/55 border border-amber-400/35 rounded-lg px-2.5 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">Espresso Stamina Boost</span>
                </div>
                <div className="text-[10px] text-slate-300 flex items-center gap-1.5 mt-0.5">
                  <span>100% Stamina + 90s Sprint Surge</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 font-mono text-amber-300">
                    <Coins className="w-2.5 h-2.5" />
                    {player.credits}₡
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={player.credits < ESPRESSO_BOOST_COST}
                onClick={onBuyEspressoBoost}
                className="px-2.5 py-1 rounded-md bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-[11px] transition-colors shrink-0 whitespace-nowrap"
              >
                Buy {ESPRESSO_BOOST_COST}₡
              </button>
            </div>
          )}

          {/* Neon Mercy Clinic Pharmacy Counter (Dr. Meera Nair only) */}
          {profile.id === 'meera' && (() => {
            const kitPrice = getMedicalKitPrice(meeraTrust);
            const isFull = player.medicalKits >= MAX_MEDICAL_KITS;
            const canAfford = player.credits >= kitPrice;
            return (
              <div className="bg-emerald-950/60 border border-emerald-400/35 rounded-lg px-2.5 py-2 space-y-1.5">
                <div className="text-[10px] text-emerald-200/90 leading-snug border-b border-emerald-400/20 pb-1.5">
                  Private Doctor Consult · General Medicine · Sexual &amp; Reproductive Health · Mental Wellness · First Aid
                </div>
                <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1.5">
                    <BriefcaseMedical className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">Trauma Medical Kit</span>
                    <span className="font-mono text-[10px] text-emerald-300/90">
                      ({player.medicalKits}/{MAX_MEDICAL_KITS})
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 flex items-center gap-1.5 mt-0.5">
                    <span>100% Heal + 60s Surge</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono text-amber-300">
                      <Coins className="w-2.5 h-2.5" />
                      {player.credits}₡
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {player.medicalKits > 0 && (
                    <button
                      type="button"
                      onClick={onUseMedicalKit}
                      title="Use Medical Kit now [H]"
                      className="px-2 py-1 rounded-md bg-[#2B221F] hover:bg-emerald-500/20 border border-emerald-400/45 text-[11px] font-semibold text-emerald-200 transition-colors"
                    >
                      Use
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isFull || !canAfford}
                    onClick={onBuyMedicalKit}
                    title={
                      isFull
                        ? 'Medical Kit pouch is full'
                        : !canAfford
                          ? `Need ${kitPrice}₡`
                          : meeraTrust >= 60
                            ? 'Ally trust discount applied!'
                            : 'Buy Trauma Medical Kit'
                    }
                    className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-[11px] transition-colors whitespace-nowrap"
                  >
                    {isFull ? 'Full' : `Buy ${kitPrice}₡`}
                  </button>
                </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Auto-sized Scrollable Chat Transcript */}
      <div className="min-h-0 overflow-y-auto px-3.5 py-3 space-y-3">
        {runtime.messages.map((msg) => {
          if (msg.sender === 'system') {
            return (
              <div
                key={msg.id}
                className="flex items-center justify-center py-0.5"
              >
                <span className="text-[11px] text-slate-400 font-mono tabular-nums text-center">
                  {msg.cityTime} · {msg.text}
                </span>
              </div>
            );
          }

          const isPlayer = msg.sender === 'player';
          const isSpeaking = speakingMessageId === msg.id;
          const speakerProfile =
            !isPlayer && msg.speakerNpcId && msg.speakerNpcId !== profile.id
              ? NPC_PROFILES[msg.speakerNpcId]
              : profile;
          const isCoSpeaker = !isPlayer && msg.speakerNpcId && msg.speakerNpcId !== profile.id;

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className={`flex ${isPlayer ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-3 py-2.5 ${
                  isPlayer
                    ? 'bg-cyan-500/15 border border-cyan-400/35 text-slate-100 rounded-br-xs'
                    : isCoSpeaker
                      ? 'bg-fuchsia-950/45 border border-fuchsia-400/35 text-slate-100 rounded-bl-xs'
                      : 'bg-[#392B26] border border-slate-400/15 text-slate-100 rounded-bl-xs'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
                  <span
                    className={`font-medium inline-flex items-center gap-1.5 ${
                      isPlayer
                        ? 'text-cyan-300'
                        : isCoSpeaker
                          ? 'text-fuchsia-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {isCoSpeaker && (
                      <img
                        src={speakerProfile.portraitUrl}
                        alt={speakerProfile.shortName}
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 rounded-sm object-cover border border-fuchsia-400/40"
                      />
                    )}
                    <span>{isPlayer ? 'You' : speakerProfile.shortName}</span>
                  </span>
                  <div className="flex items-center gap-1.5 text-slate-400 font-mono text-[10px] tabular-nums">
                    {!isPlayer && msg.trustDelta !== undefined && msg.trustDelta !== 0 && (
                      <span
                        className={
                          msg.trustDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        {msg.trustDelta > 0
                          ? `+${msg.trustDelta}`
                          : msg.trustDelta}
                      </span>
                    )}
                    <span>{msg.cityTime}</span>
                    {!isPlayer && (
                      <button
                        type="button"
                        onClick={() =>
                          isSpeaking
                            ? onStopSpeaking()
                            : onSpeakMessage(msg.id, msg.text, msg.lang)
                        }
                        title={isSpeaking ? 'Stop speech' : 'Play NPC voice'}
                        aria-label={
                          isSpeaking ? 'Stop speech' : 'Play NPC voice'
                        }
                        className={`p-0.5 rounded transition-colors ${
                          isSpeaking
                            ? 'text-cyan-300 bg-cyan-400/15'
                            : 'text-slate-400 hover:text-cyan-300'
                        }`}
                      >
                        {isSpeaking ? (
                          <VolumeX className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {msg.actionTag && (
                  <div
                    className={`mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wide border ${
                      msg.actionTag.kind === 'bribe_rejected'
                        ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                        : msg.actionTag.kind === 'bribe_accepted'
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          : msg.actionTag.kind === 'clue' ||
                              msg.actionTag.kind === 'confrontation'
                            ? 'bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-200'
                            : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                    }`}
                  >
                    <span>{msg.actionTag.label}</span>
                  </div>
                )}

                <p className="text-[13px] leading-relaxed text-slate-100 whitespace-pre-wrap">
                  {msg.text}
                </p>

                {(msg.memoryAdded ||
                  msg.clueUnlocked ||
                  msg.contradictionCaught ||
                  msg.questOffered) && (
                  <div className="mt-2 pt-1.5 border-t border-slate-400/10 flex flex-col gap-1 text-[11px]">
                    {msg.contradictionCaught && (
                      <div className="text-rose-300 font-medium">
                        <span className="text-rose-400/80 mr-1">
                          Contradiction Caught:
                        </span>
                        {msg.contradictionCaught}
                      </div>
                    )}
                    {msg.questOffered && (
                      <div className="text-cyan-200 font-medium">
                        <span className="text-cyan-400/80 mr-1">
                          Quest Offered:
                        </span>
                        {msg.questOffered}
                      </div>
                    )}
                    {msg.memoryAdded && (
                      <div className="text-cyan-300/90">
                        <span className="text-slate-400 mr-1">Memory:</span>
                        {msg.memoryAdded}
                      </div>
                    )}
                    {msg.clueUnlocked && (
                      <div className="text-amber-300 font-medium">
                        <span className="text-amber-400/80 mr-1">Clue:</span>
                        {msg.clueUnlocked}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {isSending && (
          <div className="flex justify-start">
            <div className="bg-[#392B26] border border-slate-400/15 rounded-xl rounded-bl-xs px-3 py-2 flex items-center gap-2 text-xs text-slate-300">
              <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
              <span>{profile.shortName} is replying…</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Inline Error Banner */}
      {(apiError || speechError) && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 flex items-center justify-between gap-2 text-[11px] text-rose-200">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="truncate">{apiError || speechError}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {apiError && (
              <button
                type="button"
                onClick={onRetryLast}
                className="px-2 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 font-medium"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={onDismissError}
              className="text-rose-300 hover:text-white"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Compact Quick Prompts, Interactive Mechanics & Composer */}
      <div className="shrink-0 border-t border-slate-400/15 bg-[#2B221F] p-3 space-y-2">
        {/* Gift / Bribe & Present Clue Action Triggers */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              setActiveActionTray((prev) => (prev === 'gift' ? null : 'gift'))
            }
            className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
              activeActionTray === 'gift'
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-[#392B26] border-slate-400/20 text-amber-200/90 hover:border-amber-400/45 hover:bg-amber-500/10'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>Gift / Bribe</span>
            <span className="font-mono text-[10px] text-amber-300/90 tabular-nums">
              ({player.credits}₡)
            </span>
          </button>

          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              setActiveActionTray((prev) => (prev === 'clue' ? null : 'clue'))
            }
            className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
              activeActionTray === 'clue'
                ? 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-200'
                : 'bg-[#392B26] border-slate-400/20 text-fuchsia-200/90 hover:border-fuchsia-400/45 hover:bg-fuchsia-500/10'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5 shrink-0 text-fuchsia-400" />
            <span>Present Clue</span>
            <span className="font-mono text-[10px] text-fuchsia-300/90 tabular-nums">
              ({clues.length})
            </span>
          </button>
        </div>

        {/* Inline Gift / Bribe Drawer */}
        {activeActionTray === 'gift' && (
          <div className="rounded-xl bg-[#312520] border border-amber-400/35 p-2.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Offer Credits to {profile.shortName.split(' ')[0]}</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveActionTray(null)}
                aria-label="Close Gift or Bribe tray"
                className="text-slate-400 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[50, 100, 200].map((amount) => {
                const canAfford = player.credits >= amount;
                return (
                  <button
                    key={amount}
                    type="button"
                    disabled={isSending || !canAfford}
                    onClick={() => {
                      setActiveActionTray(null);
                      onBribeCredits(amount);
                    }}
                    className="py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 disabled:bg-slate-800/70 disabled:text-slate-500 border border-amber-400/40 disabled:border-slate-700 text-xs font-mono font-semibold text-amber-200 transition-colors tabular-nums"
                  >
                    {amount}₡
                  </button>
                );
              })}
            </div>

            <div className="pt-1.5 border-t border-slate-400/15 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Package className="w-3 h-3 text-cyan-400" />
                <span>Or Gift Inventory Item</span>
              </div>
              {giftableItems.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Your item pouch is empty. Complete quests or visit Dr. Meera&apos;s clinic to stock up.
                </p>
              ) : (
                <div className="max-h-28 overflow-y-auto space-y-1 pr-0.5">
                  {giftableItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isSending}
                      onClick={() => {
                        setActiveActionTray(null);
                        onGiftItem(item);
                      }}
                      className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#241D1A] hover:bg-cyan-500/15 border border-slate-400/15 hover:border-cyan-400/45 transition-colors disabled:opacity-50"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-slate-100 truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {item.description}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-cyan-300 shrink-0 tabular-nums">
                        ×{item.quantity}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Inline Present Clue Confrontation Drawer */}
        {activeActionTray === 'clue' && (
          <div className="rounded-xl bg-[#312520] border border-fuchsia-400/35 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-fuchsia-200 flex items-center gap-1.5">
                <FileSearch className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Confront {profile.shortName.split(' ')[0]} with Evidence</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveActionTray(null)}
                aria-label="Close Present Clue tray"
                className="text-slate-400 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {clues.length === 0 ? (
              <p className="text-[11px] text-slate-400 leading-snug">
                No clues collected yet. Talk to contacts or offer bribes/gifts to uncover heist leads, then present them here to force confessions!
              </p>
            ) : (
              <div className="max-h-32 overflow-y-auto space-y-1.5 pr-0.5">
                {clues.map((clue) => (
                  <button
                    key={clue.id}
                    type="button"
                    disabled={isSending}
                    onClick={() => {
                      setActiveActionTray(null);
                      onPresentClue(clue);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg bg-[#241D1A] hover:bg-fuchsia-500/15 border border-fuchsia-400/25 hover:border-fuchsia-400/60 transition-colors disabled:opacity-50 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-fuchsia-200 truncate">
                        {clue.title}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {clue.sourceNpcName.split(' ')[0]}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 line-clamp-2 leading-snug">
                      {clue.detail}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
          {quickPrompts.map((promptText, idx) => (
            <button
              key={`${profile.id}-${idx}`}
              type="button"
              disabled={isSending}
              onClick={() => onSendMessage(promptText)}
              className="text-left text-[11px] text-slate-200 bg-[#392B26] hover:bg-[#46342E] border border-slate-400/15 hover:border-cyan-400/45 rounded-md px-2.5 py-1 transition-colors whitespace-nowrap shrink-0 max-w-[215px] truncate disabled:opacity-50"
              title={promptText}
            >
              {promptText}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleListening}
            disabled={isSending}
            title={isListening ? 'Stop voice capture' : 'Speak using microphone'}
            aria-label={isListening ? 'Stop voice capture' : 'Speak using microphone'}
            className={`h-9 w-9 rounded-lg flex items-center justify-center border transition-colors shrink-0 ${
              isListening
                ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200'
                : 'bg-[#392B26] border-slate-400/20 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/40'
            }`}
          >
            {isListening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            value={isListening && interimTranscript ? interimTranscript : input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isSending}
            placeholder={
              isListening
                ? speechLang === 'auto'
                  ? 'Listening (Auto EN / हिंदी)…'
                  : 'Listening…'
                : `Message ${profile.shortName} in English or हिंदी…`
            }
            aria-label={`Message ${profile.name}`}
            className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#392B26] border border-slate-400/20 focus:border-cyan-400/60 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
          />

          <button
            type="submit"
            disabled={isSending || (!input.trim() && !interimTranscript.trim())}
            aria-label="Send message"
            className="h-9 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <button
            type="button"
            onClick={onToggleAutoSpeak}
            aria-pressed={autoSpeak}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${
              autoSpeak
                ? 'bg-cyan-400/10 border-cyan-400/40 text-cyan-200'
                : 'bg-transparent border-slate-400/15 text-slate-400 hover:text-slate-200'
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-3 h-3 text-cyan-400" />
            ) : (
              <VolumeX className="w-3 h-3" />
            )}
            <span>Auto-Speak: {autoSpeak ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSpeechLang}
            title="Switch microphone language mode (Auto EN/Hindi, Hindi only, or English only)"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border transition-colors whitespace-nowrap font-medium ${
              speechLang === 'auto'
                ? 'bg-cyan-400/10 border-cyan-400/40 text-cyan-200'
                : speechLang === 'hi-IN'
                  ? 'bg-amber-400/15 border-amber-400/45 text-amber-200'
                  : 'bg-transparent border-slate-400/15 text-slate-300 hover:text-white'
            }`}
          >
            <span>
              Mic:{' '}
              {speechLang === 'auto'
                ? 'Auto EN/हिंदी'
                : speechLang === 'hi-IN'
                  ? 'हिंदी'
                  : 'EN'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
