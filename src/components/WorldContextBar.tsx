import { useState } from 'react';
import {
  Brain,
  Clock,
  CloudRain,
  FastForward,
  Flame,
  Menu,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Radio,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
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
import type { RightDockTab } from './RightSideDock';

interface WorldContextBarProps {
  world: WorldState;
  dockOpen: boolean;
  dockTab: RightDockTab;
  totalMemories: number;
  totalClues: number;
  onSelectDockTab: (tab: RightDockTab) => void;
  onToggleClock: () => void;
  onStepClock: () => void;
  onChangeWeather: (weather: WeatherOption) => void;
  onToggleAutoWeather?: () => void;
  onChangeCityEvent: (event: CityEventOption) => void;
  onToggleMobileSidebar: () => void;
}

export function WorldContextBar({
  world,
  dockOpen,
  dockTab,
  totalMemories,
  totalClues,
  onSelectDockTab,
  onToggleClock,
  onStepClock,
  onChangeWeather,
  onToggleAutoWeather,
  onChangeCityEvent,
  onToggleMobileSidebar,
}: WorldContextBarProps) {
  const [mobileWorldBarOpen, setMobileWorldBarOpen] = useState(false);
  const formattedTime = formatCityTime(world.clockMinutes);
  const autoWeatherEnabled = world.autoWeather ?? true;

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

  return (
    <header className="shrink-0 bg-[#100D20] border-b border-slate-400/15 z-30 flex flex-col">
      <div className="h-14 sm:h-16 px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Zone 1: Brand Wordmark + Mobile Menu Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            aria-label="Open city locations sidebar"
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0">
            <h1 className="font-display text-base sm:text-xl font-bold tracking-tight bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent">
              Hack City
            </h1>
            <span className="hidden md:inline text-xs text-slate-400 font-normal">
              AI-Powered NPC System
            </span>
          </div>
        </div>

        {/* Zone 2: Live Global World Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {/* Live City Clock */}
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#17132B] border border-slate-400/15 rounded-lg px-2 sm:px-2.5 py-1.5 shrink-0">
            <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0 hidden sm:block" />
            <span className="font-mono text-[11px] sm:text-sm font-medium text-slate-100 tabular-nums whitespace-nowrap">
              {formattedTime}
            </span>
            <div className="h-3.5 w-px bg-slate-400/20 mx-0.5" />
            <button
              type="button"
              onClick={onToggleClock}
              title={world.clockRunning ? 'Pause world clock' : 'Resume world clock'}
              aria-label={world.clockRunning ? 'Pause world clock' : 'Resume world clock'}
              className="p-0.5 sm:p-1 rounded text-slate-300 hover:text-cyan-300 hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {world.clockRunning ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onStepClock}
              title="Advance time by 15 minutes"
              aria-label="Advance time by 15 minutes"
              className="hidden sm:inline-flex p-1 rounded text-slate-300 hover:text-cyan-300 hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <FastForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile Weather & Event Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileWorldBarOpen((prev) => !prev)}
            aria-expanded={mobileWorldBarOpen}
            aria-label="Toggle weather and city event controls"
            title="Weather & City Event"
            className={`md:hidden p-2 rounded-lg border transition-colors shrink-0 ${
              mobileWorldBarOpen
                ? 'bg-cyan-400/15 border-cyan-400/50 text-cyan-200'
                : 'bg-[#17132B] border-slate-400/20 text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {/* Desktop Inline Weather Dropdown + Automatic Weather Toggle */}
          <div className="hidden md:flex items-center gap-1.5 bg-[#17132B] border border-slate-400/15 hover:border-cyan-400/40 rounded-lg px-2.5 py-1.5 transition-colors shrink-0">
            <label className="flex items-center gap-2">
              <WeatherIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="sr-only">City Weather</span>
              <select
                value={world.weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherOption)}
                aria-label="City Weather"
                className="bg-transparent text-xs sm:text-sm text-slate-100 font-medium focus:outline-none cursor-pointer pr-1"
              >
                {WEATHER_OPTIONS.map((option) => (
                  <option
                    key={option}
                    value={option}
                    className="bg-[#17132B] text-slate-100"
                  >
                    {option}
                  </option>
                ))}
              </select>
            </label>
            {onToggleAutoWeather && (
              <>
                <div className="h-3.5 w-px bg-slate-400/20" />
                <button
                  type="button"
                  onClick={onToggleAutoWeather}
                  title={
                    autoWeatherEnabled
                      ? 'Automatic weather cycling ON (click to pause)'
                      : 'Automatic weather cycling OFF (click to enable)'
                  }
                  aria-pressed={autoWeatherEnabled}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold transition-colors ${
                    autoWeatherEnabled
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  AUTO
                </button>
              </>
            )}
          </div>

          {/* Desktop Inline Active City Event Dropdown */}
          <label
            className={`hidden md:flex items-center gap-2 bg-[#17132B] border rounded-lg px-2.5 py-1.5 transition-colors shrink-0 ${
              world.cityEvent === 'Downtown Bank Heist in Progress'
                ? 'border-fuchsia-500/45 hover:border-fuchsia-400/70'
                : world.cityEvent === 'Police Checkpoint Lockdown'
                  ? 'border-amber-500/45 hover:border-amber-400/70'
                  : 'border-slate-400/15 hover:border-cyan-400/40'
            }`}
          >
            <EventIcon
              className={`w-3.5 h-3.5 shrink-0 ${
                world.cityEvent === 'Downtown Bank Heist in Progress'
                  ? 'text-fuchsia-400'
                  : world.cityEvent === 'Police Checkpoint Lockdown'
                    ? 'text-amber-400'
                    : 'text-slate-400'
              }`}
            />
            <span className="sr-only">Active City Event</span>
            <select
              value={world.cityEvent}
              onChange={(e) => onChangeCityEvent(e.target.value as CityEventOption)}
              aria-label="Active City Event"
              className="bg-transparent text-xs sm:text-sm text-slate-100 font-medium focus:outline-none cursor-pointer pr-1 max-w-[165px] lg:max-w-[240px] truncate"
            >
              {CITY_EVENT_OPTIONS.map((option) => (
                <option
                  key={option}
                  value={option}
                  className="bg-[#17132B] text-slate-100"
                >
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Zone 3: Compact Right Panel Toggles */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectDockTab('chat')}
            aria-pressed={dockOpen && dockTab === 'chat'}
            aria-label="Open Chat panel"
            className={`flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              dockOpen && dockTab === 'chat'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'bg-[#17132B] text-slate-200 border border-slate-400/20 hover:border-cyan-400/40 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDockTab('live')}
            aria-pressed={dockOpen && dockTab === 'live'}
            aria-label="Open Live Voice panel"
            className={`flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
              dockOpen && dockTab === 'live'
                ? 'bg-fuchsia-500 text-slate-950 font-semibold'
                : 'bg-[#17132B] text-slate-200 border border-slate-400/20 hover:border-fuchsia-400/50 hover:text-white'
            }`}
          >
            <Radio className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Live Voice</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDockTab('memory')}
            aria-pressed={dockOpen && (dockTab === 'memory' || dockTab === 'clues')}
            aria-label="Open Memory and Clues panel"
            className={`flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              dockOpen && (dockTab === 'memory' || dockTab === 'clues')
                ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/45'
                : 'bg-[#17132B] text-slate-200 border border-slate-400/20 hover:border-cyan-400/40 hover:text-white'
            }`}
          >
            <Brain className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="hidden xl:inline">Brain</span>
            <span className="hidden sm:inline font-mono text-xs text-slate-300 tabular-nums">
              {totalMemories}/{totalClues}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Mobile Sub-Bar for Weather, City Event & +15m Clock Step */}
      {mobileWorldBarOpen && (
        <div className="md:hidden px-2.5 py-2 border-t border-slate-400/15 bg-[#0D0A1B] flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[148px] flex items-center gap-1.5 bg-[#17132B] border border-slate-400/20 rounded-lg px-2 py-1.5">
            <label className="flex-1 min-w-0 flex items-center gap-1.5">
              <WeatherIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="sr-only">City Weather</span>
              <select
                value={world.weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherOption)}
                aria-label="City Weather"
                className="w-full bg-transparent text-xs text-slate-100 font-medium focus:outline-none truncate"
              >
                {WEATHER_OPTIONS.map((option) => (
                  <option
                    key={option}
                    value={option}
                    className="bg-[#17132B] text-slate-100"
                  >
                    {option}
                  </option>
                ))}
              </select>
            </label>
            {onToggleAutoWeather && (
              <button
                type="button"
                onClick={onToggleAutoWeather}
                aria-pressed={autoWeatherEnabled}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                  autoWeatherEnabled
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'text-slate-400 border border-slate-500/30'
                }`}
              >
                AUTO
              </button>
            )}
          </div>

          <label
            className={`flex-[1.3] min-w-[156px] flex items-center gap-1.5 bg-[#17132B] border rounded-lg px-2 py-1.5 ${
              world.cityEvent === 'Downtown Bank Heist in Progress'
                ? 'border-fuchsia-500/45'
                : world.cityEvent === 'Police Checkpoint Lockdown'
                  ? 'border-amber-500/45'
                  : 'border-slate-400/20'
            }`}
          >
            <EventIcon
              className={`w-3.5 h-3.5 shrink-0 ${
                world.cityEvent === 'Downtown Bank Heist in Progress'
                  ? 'text-fuchsia-400'
                  : world.cityEvent === 'Police Checkpoint Lockdown'
                    ? 'text-amber-400'
                    : 'text-slate-400'
              }`}
            />
            <span className="sr-only">Active City Event</span>
            <select
              value={world.cityEvent}
              onChange={(e) => onChangeCityEvent(e.target.value as CityEventOption)}
              aria-label="Active City Event"
              className="w-full bg-transparent text-xs text-slate-100 font-medium focus:outline-none truncate"
            >
              {CITY_EVENT_OPTIONS.map((option) => (
                <option
                  key={option}
                  value={option}
                  className="bg-[#17132B] text-slate-100"
                >
                  {option}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={onStepClock}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#17132B] border border-slate-400/20 text-xs font-mono text-cyan-300 hover:border-cyan-400/50 shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+15m</span>
          </button>
        </div>
      )}
    </header>
  );
}
