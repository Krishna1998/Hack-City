import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  CloudRain,
  FastForward,
  Flame,
  HelpCircle,
  Home,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Radio,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  Sunset,
  Target,
  Users,
} from 'lucide-react';
import {
  CITY_EVENT_OPTIONS,
  WEATHER_OPTIONS,
  formatCityTime,
} from '../data/npcs';
import type {
  CityEventOption,
  WeatherOption,
  WorldState,
} from '../types/simulation';
import { RENDER_TIERS, type GraphicsMode, type RenderStats } from '../game/renderQuality';
import type { CityLightingMode } from '../game/dayNightTheme';
import type { RightDockTab } from './RightSideDock';

interface WorldContextBarProps {
  world: WorldState;
  cityLightingMode: CityLightingMode;
  onChangeCityLightingMode: (mode: CityLightingMode) => void;
  graphicsMode:GraphicsMode;
  onChangeGraphicsMode:(mode:GraphicsMode)=>void;
  renderStats:RenderStats|null;
  dockOpen: boolean;
  dockTab: RightDockTab;
  totalMemories: number;
  totalClues: number;
  unreadPhoneCount?: number;
  hasActiveMission?: boolean;
  hasMissionOffer?: boolean;
  sidebarOpen?: boolean;
  playerCredits?: number;
  wantedLevel?: number;
  onSelectDockTab: (tab: RightDockTab) => void;
  onToggleClock: () => void;
  onStepClock: () => void;
  onSetClockMinutes?: (minutes: number) => void;
  onChangeWeather: (weather: WeatherOption) => void;
  onToggleAutoWeather?: () => void;
  onChangeCityEvent: (event: CityEventOption) => void;
  onToggleMobileSidebar: () => void;
  onOpenMissions?: () => void;
  onOpenBurnerPhone?: () => void;
  onOpenShowcase?: () => void;
  onOpenControls?: () => void;
}

export function WorldContextBar({
  world,
  cityLightingMode,
  onChangeCityLightingMode,
  graphicsMode,onChangeGraphicsMode,renderStats,
  dockOpen,
  unreadPhoneCount = 0,
  hasActiveMission = false,
  hasMissionOffer = false,
  sidebarOpen = false,
  playerCredits,
  wantedLevel = 0,
  onSelectDockTab,
  onToggleClock,
  onStepClock,
  onSetClockMinutes,
  onChangeWeather,
  onToggleAutoWeather,
  onChangeCityEvent,
  onToggleMobileSidebar,
  onOpenMissions,
  onOpenBurnerPhone,
  onOpenShowcase,
  onOpenControls,
}: WorldContextBarProps) {
  const [worldMenuOpen, setWorldMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const formattedTime = formatCityTime(world.clockMinutes);
  const autoWeatherEnabled = world.autoWeather ?? true;

  useEffect(() => {
    if (!worldMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setWorldMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWorldMenuOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [worldMenuOpen]);

  const WeatherIcon =
    world.weather === 'Heavy Neon Rain'
      ? CloudRain
      : world.weather === 'Heatwave'
        ? Flame
        : Moon;

  const EventIcon =
    world.cityEvent === 'Downtown Bank Heist in Progress'
      ? ShieldAlert
      : world.cityEvent === 'Police Checkpoint Lockdown'
        ? Radio
        : Sparkles;

  const hasSpecialEvent =
    world.cityEvent === 'Downtown Bank Heist in Progress' ||
    world.cityEvent === 'Police Checkpoint Lockdown';
  const normalizedMin = ((world.clockMinutes % 1440) + 1440) % 1440;
  const isNight = normalizedMin >= 1320 || normalizedMin < 300;
  const isSunset = normalizedMin >= 1050 && normalizedMin < 1230;
  const isDay = normalizedMin >= 420 && normalizedMin < 1050;

  return (
    <header className="shrink-0 h-12 px-2 sm:px-4 bg-[#231B18]/95 backdrop-blur-md border-b border-cyan-400/20 shadow-[0_2px_20px_rgba(82,217,191,0.08)] z-30 flex items-center justify-between gap-1.5 sm:gap-2">
      {/* Left: Contacts Drawer Trigger + Clean Brand Wordmark + Showcase */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          aria-pressed={sidebarOpen}
          aria-label="Open city contacts"
          className={`inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg text-xs font-medium transition-colors ${
            sidebarOpen
              ? 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-100'
              : 'text-slate-300 hover:text-white hover:bg-white/8'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Contacts</span>
        </button>

        <h1 className="font-display text-sm sm:text-base font-extrabold italic tracking-tight text-slate-100 whitespace-nowrap">
          Hack <span className="text-fuchsia-400">City</span>
        </h1>

        {onOpenShowcase && (
          <button
            type="button"
            onClick={onOpenShowcase}
            title="View Project Showcase"
            aria-label="View Project Showcase"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-cyan-200 hover:bg-white/8 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
        )}

        {typeof playerCredits === 'number' && (
          <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/12 border border-amber-400/30 font-mono text-[11px] font-semibold text-amber-200 tabular-nums">
            {playerCredits}₡
          </span>
        )}

        {wantedLevel > 0 && (
          <span
            title={`Wanted Level: ${wantedLevel} stars`}
            className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/45 font-mono text-[11px] font-bold text-rose-200 tabular-nums"
          >
            <ShieldAlert className="w-3 h-3 text-rose-300" />
            <span>{wantedLevel}★</span>
          </span>
        )}
      </div>

      {/* Center: Compact Time & Environment Popover Trigger */}
      <div ref={menuRef} className="relative flex items-center">
        <button
          type="button"
          onClick={() => setWorldMenuOpen((prev) => !prev)}
          aria-expanded={worldMenuOpen}
          aria-label="World time, graphics, lighting, weather, and city event settings"
          className={`inline-flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-lg border text-xs transition-colors ${
            worldMenuOpen
              ? 'bg-[#3C2D28] border-cyan-400/45 text-white'
              : hasSpecialEvent
                ? 'bg-[#312520] border-amber-400/35 text-slate-100 hover:border-amber-300/55'
                : 'bg-[#312520] border-white/10 text-slate-200 hover:border-white/25'
          }`}
        >
          <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0 hidden sm:block" />
          <span className="font-mono font-medium tabular-nums whitespace-nowrap">
            {formattedTime}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <WeatherIcon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          {hasSpecialEvent && (
            <EventIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              worldMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {worldMenuOpen && (
          <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[280px] sm:w-[310px] max-h-[calc(100dvh-70px)] overflow-y-auto rounded-xl bg-[#302420] border border-white/15 shadow-2xl p-3.5 z-50 flex flex-col gap-3">
            <fieldset className="flex flex-col gap-1.5 min-w-0">
              <legend className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">Graphics & performance</legend>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{renderStats?RENDER_TIERS[renderStats.tier].label:'Starting renderer…'}</span>
                <span className="font-mono tabular-nums text-cyan-300">{renderStats?renderStats.fps+' FPS':'— FPS'}</span>
              </div>
              {renderStats&&<div className="flex justify-between text-[10px] text-slate-400">
                <span>{renderStats.width} × {renderStats.height} render</span>
                <span>{renderStats.antialias?'Anti-aliasing on':'Anti-aliasing off'}</span>
              </div>}
              {renderStats&&<details className="text-[10px] text-slate-400 border border-white/10 rounded-lg p-2">
                <summary className="cursor-pointer text-slate-300">Renderer diagnostics</summary>
                <div className="mt-1.5 break-words">{renderStats.gpu}</div>
                <div>{renderStats.fast?'Fast HD renderer':'Full PBR renderer'} · {renderStats.drawCalls} draw calls</div>
                <div>{renderStats.triangles.toLocaleString()} triangles · {renderStats.batched} merged draws</div>
                <div>CPU simulation {renderStats.simMs} ms · render submission {renderStats.renderMs} ms</div>
              </details>}
              <div className="grid grid-cols-3 gap-1">
                {(['auto','smooth','high'] as const).map(mode=>(
                  <button key={mode} type="button" aria-pressed={graphicsMode===mode}
                    onClick={()=>onChangeGraphicsMode(mode)}
                    className={`capitalize py-2 rounded-lg text-xs font-semibold border ${graphicsMode===mode?'bg-cyan-500/20 border-cyan-400/55 text-cyan-100':'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'}`}>{mode}</button>
                ))}
              </div>
              <p className="text-[10px] leading-snug text-slate-400">{renderStats?.software?'Software renderer detected. Enable browser graphics acceleration; FPS depends on the hardware GPU.':'Fast HD v3: Auto and Smooth use an optimized lighting engine at sharp resolution. High uses full reflections and shadows.'}</p>
            </fieldset>
            <div className="h-px bg-white/10" />
            {/* Art direction is separate from the simulation clock. */}
            <fieldset className="flex flex-col gap-1.5 min-w-0">
              <legend className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">City lighting</legend>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" aria-pressed={cityLightingMode === 'golden'}
                  onClick={() => onChangeCityLightingMode('golden')}
                  className={`flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold border ${cityLightingMode === 'golden' ? 'bg-fuchsia-500/20 border-fuchsia-400/55 text-fuchsia-100' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'}`}>
                  <Sunset className="w-4 h-4" /> Golden hour
                </button>
                <button type="button" aria-pressed={cityLightingMode === 'clock'}
                  onClick={() => onChangeCityLightingMode('clock')}
                  className={`flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold border ${cityLightingMode === 'clock' ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-100' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'}`}>
                  <Clock className="w-4 h-4" /> Follow clock
                </button>
              </div>
              <p className="text-[10px] leading-snug text-slate-400">Lighting changes visuals only. The story clock and missions keep their own time.</p>
            </fieldset>
            <div className="h-px bg-white/10" />
            {/* Clock & Time of Day */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  City Clock
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onToggleClock}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/8 hover:bg-white/15 text-xs text-slate-200 transition-colors"
                  >
                    {world.clockRunning ? (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onStepClock}
                    title="Advance time by 15 minutes"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/8 hover:bg-white/15 text-xs font-mono text-cyan-300 transition-colors"
                  >
                    <FastForward className="w-3 h-3" />
                    <span>+15m</span>
                  </button>
                </div>
              </div>

              {onSetClockMinutes && (
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSetClockMinutes(720)}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isDay
                        ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Day</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetClockMinutes(1110)}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isSunset
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Sunset className="w-3.5 h-3.5" />
                    <span>Sunset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetClockMinutes(105)}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isNight
                        ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Night</span>
                  </button>
                </div>
              )}
            </div>

            <div className="h-px bg-white/10" />

            {/* Weather Selector + Auto Toggle */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Weather
                </span>
                {onToggleAutoWeather && (
                  <button
                    type="button"
                    onClick={onToggleAutoWeather}
                    aria-pressed={autoWeatherEnabled}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold transition-colors ${
                      autoWeatherEnabled
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                        : 'text-slate-400 hover:text-slate-200 border border-white/10'
                    }`}
                  >
                    AUTO {autoWeatherEnabled ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>
              <select
                value={world.weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherOption)}
                aria-label="City Weather"
                className="w-full h-8 px-2.5 rounded-lg bg-[#3A2D27] border border-white/12 text-xs text-slate-100 focus:outline-none focus:border-cyan-400/50"
              >
                {WEATHER_OPTIONS.map((option) => (
                  <option
                    key={option}
                    value={option}
                    className="bg-[#392B26] text-slate-100"
                  >
                    {option}
                  </option>
                ))}
              </select>
            </div>

            {/* Active City Event */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                City Event
              </span>
              <select
                value={world.cityEvent}
                onChange={(e) => onChangeCityEvent(e.target.value as CityEventOption)}
                aria-label="Active City Event"
                className="w-full h-8 px-2.5 rounded-lg bg-[#3A2D27] border border-white/12 text-xs text-slate-100 focus:outline-none focus:border-cyan-400/50"
              >
                {CITY_EVENT_OPTIONS.map((option) => (
                  <option
                    key={option}
                    value={option}
                    className="bg-[#392B26] text-slate-100"
                  >
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Right: Primary Actions (Controls, Missions, Phone, Chat Panel) */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {onOpenControls && (
          <button
            type="button"
            onClick={onOpenControls}
            aria-label="Controls and City Intel"
            title="Controls & Intel (?)"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-300 hover:text-cyan-200 hover:bg-white/8 transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        )}
        {onOpenMissions && (
          <button
            type="button"
            onClick={onOpenMissions}
            aria-label="Open Missions and Police Console"
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              hasActiveMission || hasMissionOffer
                ? 'bg-violet-500/20 border border-violet-400/45 text-violet-200 hover:bg-violet-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/8'
            }`}
          >
            <Target className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Missions</span>
          </button>
        )}

        {onOpenBurnerPhone && (
          <button
            type="button"
            onClick={onOpenBurnerPhone}
            aria-label="Open Burner Phone"
            title="Burner Phone"
            className={`relative inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              unreadPhoneCount > 0
                ? 'bg-cyan-500/18 border border-cyan-400/45 text-cyan-200'
                : 'text-slate-300 hover:text-white hover:bg-white/8'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Phone</span>
            {unreadPhoneCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-rose-500 text-white font-mono text-[10px] font-bold leading-tight">
                {unreadPhoneCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelectDockTab('chat')}
          aria-pressed={dockOpen}
          aria-label="Toggle NPC Comms Panel"
          className={`inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            dockOpen
              ? 'bg-cyan-500 text-slate-950 font-semibold'
              : 'bg-white/10 text-slate-100 hover:bg-white/16'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Comms</span>
        </button>
      </div>
    </header>
  );
}
