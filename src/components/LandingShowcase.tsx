import { useState } from 'react';
import {
  ArrowRight,
  Brain,
  Compass,
  Cpu,
  Globe,
  Mic,
  Play,
  Radio,
  ShieldAlert,
  Sparkles,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import { NPC_ORDER, NPC_PROFILES } from '../data/npcs';
import type { NpcId } from '../types/simulation';

interface LandingShowcaseProps {
  skipOnNextVisit: boolean;
  onToggleSkipOnNextVisit: (skip: boolean) => void;
  onEnterWorld: () => void;
  onEnterWithNpc: (npcId: NpcId) => void;
  onEnterWithMissions: () => void;
  totalMemories: number;
  totalClues: number;
  credits: number;
  completedQuests: number;
}

function ShowcasePortrait({
  src,
  name,
  accent,
}: {
  src: string;
  name: string;
  accent: 'cyan' | 'amber' | 'magenta' | 'emerald' | 'sky' | 'rose';
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .filter((w) => !w.startsWith('"'))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

  const fallbackBg =
    accent === 'cyan'
      ? 'from-cyan-950 to-slate-900 text-cyan-300'
      : accent === 'amber'
        ? 'from-amber-950 to-slate-900 text-amber-300'
        : accent === 'emerald'
          ? 'from-emerald-950 to-slate-900 text-emerald-300'
          : accent === 'sky'
            ? 'from-sky-950 to-slate-900 text-sky-300'
            : accent === 'rose'
              ? 'from-rose-950 to-slate-900 text-rose-300'
              : 'from-fuchsia-950 to-slate-900 text-fuchsia-300';

  if (failed) {
    return (
      <div
        className={`w-14 h-14 rounded-xl bg-gradient-to-br ${fallbackBg} border border-white/15 flex items-center justify-center font-display font-bold text-base shrink-0`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-14 h-14 rounded-xl object-cover border border-white/20 shrink-0"
    />
  );
}

const AI_PILLARS = [
  {
    id: 'npcs',
    icon: Brain,
    eyebrow: 'AUTONOMOUS AGENTS',
    title: 'Living NPCs & Persistent Memory',
    description:
      'Every citizen remembers past interrogations, your reputation, and city events. Voice I/O lets you speak directly to suspects and hear dynamic responses.',
    accent: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/10',
  },
  {
    id: 'police',
    icon: ShieldAlert,
    eyebrow: 'REAL-TIME DISPATCH',
    title: 'AI Police Director',
    description:
      'Player incidents feed server-side Gemini classification with 1–5 star severity, contextual radio chatter, pursuit strategies, and live incident markers.',
    accent: 'text-rose-300 border-rose-400/35 bg-rose-500/10',
  },
  {
    id: 'missions',
    icon: Target,
    eyebrow: 'BRANCHING OPS',
    title: 'Dynamic Mission Control',
    description:
      'Generate Racing, Delivery, Exploration, Rescue, or Undercover Intel runs. Pick narrative branches, react to mid-mission twists, and earn credits & XP.',
    accent: 'text-fuchsia-300 border-fuchsia-400/35 bg-fuchsia-500/10',
  },
] as const;

const TECH_HIGHLIGHTS = [
  {
    icon: Globe,
    label: '3D Neon Vice City',
    detail: 'Three.js Sculta-Pipe architecture, dynamic day/night sky & wet-weather shaders',
  },
  {
    icon: Mic,
    label: 'Voice Input & Audio',
    detail: 'Hands-free microphone interrogation + synthesized NPC speech & radio dispatch',
  },
  {
    icon: Radio,
    label: 'Live WebSocket State',
    detail: 'Real-time Express + WebSocket sync across city events, rumors & police heat',
  },
  {
    icon: Cpu,
    label: 'Gemini 2.5 Flash',
    detail: 'Structured server-side AI reasoning with resilient offline fallback mode',
  },
] as const;

export function LandingShowcase({
  skipOnNextVisit,
  onToggleSkipOnNextVisit,
  onEnterWorld,
  onEnterWithNpc,
  onEnterWithMissions,
  totalMemories,
  totalClues,
  credits,
  completedQuests,
}: LandingShowcaseProps) {
  const featuredNpcs = NPC_ORDER.slice(0, 6).map((id) => NPC_PROFILES[id]);

  return (
    <div className="min-h-dvh w-full bg-[#0B0917] text-slate-100 overflow-y-auto relative selection:bg-cyan-400/30 selection:text-cyan-100">
      {/* Ambient Neon Cyberpunk Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute inset-0 hc-cyber-grid hc-cyber-grid-animated opacity-45" />
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-cyan-500/12 blur-[130px]" />
        <div className="absolute top-1/3 -right-32 w-[480px] h-[480px] rounded-full bg-fuchsia-500/14 blur-[140px]" />
        <div className="absolute bottom-0 left-1/3 w-[420px] h-[420px] rounded-full bg-amber-500/8 blur-[130px]" />
      </div>

      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0917]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 via-fuchsia-500 to-amber-400 p-[1.5px] shrink-0 shadow-[0_0_20px_rgba(34,211,238,0.35)]">
              <div className="w-full h-full rounded-[10px] bg-[#0B0917] flex items-center justify-center">
                <Zap className="w-4 h-4 text-cyan-300" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent">
                  HACK CITY
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
                  v2.5 Neon
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                AI-Powered Neon Vice City Simulation
              </p>
            </div>
          </div>

          <nav
            aria-label="Showcase sections"
            className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300"
          >
            <a href="#systems" className="hover:text-cyan-300 transition-colors">
              AI Systems
            </a>
            <a href="#cast" className="hover:text-cyan-300 transition-colors">
              City Cast
            </a>
            <a href="#architecture" className="hover:text-cyan-300 transition-colors">
              3D & Tech
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEnterWithMissions}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-xs font-semibold text-fuchsia-100 transition-colors focus-visible:outline-2 focus-visible:outline-fuchsia-400"
            >
              <Target className="w-3.5 h-3.5" />
              <span>AI Missions</span>
            </button>
            <button
              type="button"
              onClick={onEnterWorld}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 hover:brightness-110 text-slate-950 font-display font-bold text-xs sm:text-sm shadow-[0_0_24px_rgba(34,211,238,0.35)] transition-all focus-visible:outline-2 focus-visible:outline-cyan-300"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Enter 3D City</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17132B]/90 border border-cyan-400/35 text-[11px] font-mono text-cyan-200 mb-6 shadow-[0_0_20px_rgba(34,211,238,0.15)]">
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
              <span>GEMINI 2.5 FLASH • THREE.JS • REAL-TIME WEBSOCKETS</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight leading-[1.06] text-white">
              Living AI Citizens in a{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-fuchsia-400 to-amber-300 bg-clip-text text-transparent">
                Neon Vice City
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Step into an interactive 3D metropolis where every NPC has persistent memory,
              evolving trust, and voice interaction—backed by a live AI Police Director and
              branching Dynamic Mission Control.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onEnterWorld}
                className="inline-flex items-center gap-2.5 h-12 px-6 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-fuchsia-500 hover:brightness-110 text-slate-950 font-display font-bold text-sm sm:text-base shadow-[0_0_32px_rgba(34,211,238,0.4)] transition-all focus-visible:outline-2 focus-visible:outline-cyan-300"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Launch Hack City 3D</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#cast"
                className="inline-flex items-center gap-2 h-12 px-5 rounded-xl hc-glass-panel hover:border-cyan-400/45 text-sm font-semibold text-slate-100 transition-colors"
              >
                <Users className="w-4 h-4 text-cyan-300" />
                <span>Meet the {NPC_ORDER.length} Citizens</span>
              </a>
            </div>

            {/* Live Save / World Telemetry Strip */}
            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="hc-glass-panel rounded-xl p-3.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  AI Citizens
                </div>
                <div className="mt-1 font-display text-2xl font-bold text-cyan-300 tabular-nums">
                  {NPC_ORDER.length}
                </div>
              </div>
              <div className="hc-glass-panel rounded-xl p-3.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Saved Memories
                </div>
                <div className="mt-1 font-display text-2xl font-bold text-fuchsia-300 tabular-nums">
                  {totalMemories}
                </div>
              </div>
              <div className="hc-glass-panel rounded-xl p-3.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Heist Clues
                </div>
                <div className="mt-1 font-display text-2xl font-bold text-amber-300 tabular-nums">
                  {totalClues}
                </div>
              </div>
              <div className="hc-glass-panel rounded-xl p-3.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Your Credits
                </div>
                <div className="mt-1 font-display text-2xl font-bold text-emerald-300 tabular-nums">
                  {credits}₡
                  {completedQuests > 0 && (
                    <span className="ml-1.5 text-xs font-mono text-slate-400">
                      ({completedQuests} ops)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="hc-neon-divider max-w-7xl mx-auto" />

        {/* 3 AI Systems Section */}
        <section id="systems" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-cyan-300">
                Core Simulation
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-white">
                Three AI Systems, One Living City
              </h2>
            </div>
            <p className="text-sm text-slate-400 max-w-md">
              Built around structured Gemini outputs with instant offline fallbacks so the
              city stays responsive even without an API key.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {AI_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.id}
                  className="hc-glass-panel rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-cyan-400/40 transition-colors"
                >
                  <div>
                    <div
                      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${pillar.accent}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{pillar.eyebrow}</span>
                    </div>
                    <h3 className="mt-4 font-display text-xl font-bold text-white">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <div className="hc-neon-divider max-w-7xl mx-auto" />

        {/* Interactive Cast & Districts Section */}
        <section id="cast" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-fuchsia-300">
                Suspects, Allies & Informants
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-white">
                Jump Straight Into Any Interrogation
              </h2>
            </div>
            <button
              type="button"
              onClick={onEnterWorld}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 transition-colors self-start sm:self-auto"
            >
              <span>View all {NPC_ORDER.length} contacts in-game</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredNpcs.map((npc) => (
              <div
                key={npc.id}
                className="hc-glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-fuchsia-400/45 transition-all group"
              >
                <div className="flex items-start gap-3.5">
                  <ShowcasePortrait
                    src={npc.portraitUrl}
                    name={npc.name}
                    accent={npc.accent}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display font-bold text-base text-white truncate">
                      {npc.shortName}
                    </h3>
                    <p className="text-xs font-medium text-cyan-300 truncate">
                      {npc.role}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-slate-400">
                      <Compass className="w-3 h-3 text-fuchsia-400 shrink-0" />
                      <span className="truncate">{npc.location}</span>
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                  {npc.personality}
                </p>

                <button
                  type="button"
                  onClick={() => onEnterWithNpc(npc.id)}
                  className="w-full inline-flex items-center justify-center gap-2 h-9 rounded-xl bg-white/8 hover:bg-cyan-500 hover:text-slate-950 border border-white/10 hover:border-cyan-400 text-xs font-semibold text-slate-100 transition-colors"
                >
                  <span>Talk to {npc.shortName.split(' ')[0]} in 3D</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="hc-neon-divider max-w-7xl mx-auto" />

        {/* 3D & Tech Highlights */}
        <section id="architecture" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TECH_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-[#120F24]/90 p-5"
                >
                  <Icon className="w-5 h-5 text-cyan-300 mb-3" />
                  <h3 className="font-display font-semibold text-sm text-white">
                    {item.label}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#080612]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-slate-200">HACK CITY</span>
            <span>•</span>
            <span>Neon Vice City AI Simulation</span>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-300 hover:text-white">
            <input
              type="checkbox"
              checked={skipOnNextVisit}
              onChange={(e) => onToggleSkipOnNextVisit(e.target.checked)}
              className="rounded border-slate-600 bg-[#17132B] text-cyan-400 focus:ring-cyan-400"
            />
            <span>Skip showcase and launch 3D city directly next time</span>
          </label>
        </div>
      </footer>
    </div>
  );
}
