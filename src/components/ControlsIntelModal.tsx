import { useEffect } from 'react';
import {
  Brain,
  Coins,
  FileSearch,
  Heart,
  Home,
  Keyboard,
  ShieldAlert,
  Smartphone,
  Target,
  X,
} from 'lucide-react';
import { MAX_WANTED_STARS, NPC_PROFILES } from '../data/npcs';
import type { NpcId, PlayerState } from '../types/simulation';

interface ControlsIntelModalProps {
  open: boolean;
  player: PlayerState;
  totalMemories: number;
  totalClues: number;
  activeCompanionId: NpcId | null;
  onClose: () => void;
  onOpenMissions: () => void;
  onOpenPolice: () => void;
  onOpenBurnerPhone: () => void;
  onOpenShowcase: () => void;
}

const DESKTOP_CONTROLS = [
  { keys: 'W A S D / Arrows', action: 'Walk, sprint, or drive vehicles' },
  { keys: 'E', action: 'Talk to nearby NPC / Collect or Deliver mission item' },
  { keys: 'F', action: 'Enter or exit nearest vehicle' },
  { keys: 'C', action: 'Cycle chase / aerial camera mode' },
  { keys: 'Left / Right Mouse Drag', action: 'Orbit and tilt camera; scroll to zoom' },
  { keys: '?', action: 'Toggle this Tactical Controls & Intel overlay' },
];

export function ControlsIntelModal({
  open,
  player,
  totalMemories,
  totalClues,
  activeCompanionId,
  onClose,
  onOpenMissions,
  onOpenPolice,
  onOpenBurnerPhone,
  onOpenShowcase,
}: ControlsIntelModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const companionName = activeCompanionId
    ? NPC_PROFILES[activeCompanionId].shortName
    : 'None';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="controls-intel-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl hc-glass-panel p-5 sm:p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
              Tactical Overlay
            </span>
            <h2
              id="controls-intel-title"
              className="font-display text-xl font-bold text-white mt-0.5"
            >
              Controls & City Intel
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close controls and intel modal"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Status Snapshot */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-[#2B221F] border border-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>Credits</span>
            </div>
            <div className="mt-1 font-mono font-bold text-base text-amber-200 tabular-nums">
              {player.credits}₡
            </div>
          </div>

          <div className="rounded-xl bg-[#2B221F] border border-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              <span>Health</span>
            </div>
            <div className="mt-1 font-mono font-bold text-base text-rose-200 tabular-nums">
              {Math.round(player.health)}%
            </div>
          </div>

          <div className="rounded-xl bg-[#2B221F] border border-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldAlert className="w-3.5 h-3.5 text-cyan-300" />
              <span>Wanted</span>
            </div>
            <div className="mt-1 font-mono font-bold text-base text-cyan-200 tabular-nums">
              {player.wantedLevel}/{MAX_WANTED_STARS} ★
            </div>
          </div>

          <div className="rounded-xl bg-[#2B221F] border border-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <FileSearch className="w-3.5 h-3.5 text-fuchsia-300" />
              <span>Clues / Mem</span>
            </div>
            <div className="mt-1 font-mono font-bold text-base text-fuchsia-200 tabular-nums">
              {totalClues} / {totalMemories}
            </div>
          </div>
        </div>

        <div className="mt-3 px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-between text-xs">
          <span className="text-slate-300 flex items-center gap-1.5">
            <Brain className="w-3.5 h-3.5 text-cyan-300" />
            Active Companion:
          </span>
          <span className="font-semibold text-cyan-200">{companionName}</span>
        </div>

        {/* Keyboard Controls */}
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400 mb-2.5">
            <Keyboard className="w-3.5 h-3.5 text-cyan-300" />
            <span>Desktop & Mobile Controls</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DESKTOP_CONTROLS.map((item) => (
              <div
                key={item.keys}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#2B221F]/90 border border-white/8 px-3 py-2 text-xs"
              >
                <span className="text-slate-300">{item.action}</span>
                <kbd className="shrink-0 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 font-mono text-[11px] font-semibold text-cyan-200">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            On touch devices, use the on-screen virtual joystick and action buttons in the
            3D viewport.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMissions();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/40 text-xs font-semibold text-fuchsia-100 transition-colors"
          >
            <Target className="w-3.5 h-3.5" />
            <span>AI Missions</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPolice();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-100 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>AI Police</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBurnerPhone();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-semibold text-cyan-100 transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Burner Phone</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShowcase();
            }}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Project Showcase</span>
          </button>
        </div>
      </div>
    </div>
  );
}
