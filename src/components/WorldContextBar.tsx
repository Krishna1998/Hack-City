import { Brain, Clock, MessageSquare, Radio } from 'lucide-react';
import { CITY_EVENT_OPTIONS, WEATHER_OPTIONS, formatCityTime } from '../data/npcs';
import type { CityEventOption, WeatherOption, WorldState } from '../types/simulation';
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
}
const control = 'rounded-lg border border-slate-400/25 bg-[#17132B] px-3 py-2 text-sm text-slate-100 hover:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400';

export function WorldContextBar({world, dockOpen, dockTab, totalMemories, totalClues, onSelectDockTab, onToggleClock, onStepClock, onChangeWeather, onToggleAutoWeather, onChangeCityEvent}: WorldContextBarProps) {
  return <div className="space-y-4">
    <section className="rounded-xl border border-white/10 p-3 space-y-3" aria-label="World controls">
      <h3 className="text-sm font-semibold">City environment</h3>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-2 text-sm font-mono"><Clock size={16} className="text-cyan-400"/>{formatCityTime(world.clockMinutes)}</span>
        <button className={control} type="button" onClick={onToggleClock}>{world.clockRunning ? 'Pause clock' : 'Resume clock'}</button>
        <button className={control} type="button" onClick={onStepClock}>+15 min</button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-2 min-w-0">
          <label className="block text-xs text-slate-400" htmlFor="settings-weather">Weather</label>
          <select id="settings-weather" className={control+' w-full'} value={world.weather} onChange={e=>onChangeWeather(e.target.value as WeatherOption)}>
            {WEATHER_OPTIONS.map(option=><option key={option}>{option}</option>)}
          </select>
          {onToggleAutoWeather && <button className={control} type="button" aria-pressed={world.autoWeather ?? true} onClick={onToggleAutoWeather}>Auto weather: {(world.autoWeather ?? true) ? 'On' : 'Off'}</button>}
        </div>
        <div className="space-y-2 min-w-0">
          <label className="block text-xs text-slate-400" htmlFor="settings-event">City event</label>
          <select id="settings-event" className={control+' w-full'} value={world.cityEvent} onChange={e=>onChangeCityEvent(e.target.value as CityEventOption)}>
            {CITY_EVENT_OPTIONS.map(option=><option key={option}>{option}</option>)}
          </select>
        </div>
      </div>
    </section>
    <section className="rounded-xl border border-white/10 p-3 space-y-2" aria-label="NPC tools">
      <h3 className="text-sm font-semibold">NPC communication & intelligence</h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={control+' flex items-center gap-2'} aria-pressed={dockOpen&&dockTab==='chat'} onClick={()=>onSelectDockTab('chat')}><MessageSquare size={16}/> Chat</button>
        <button type="button" className={control+' flex items-center gap-2'} aria-pressed={dockOpen&&dockTab==='live'} onClick={()=>onSelectDockTab('live')}><Radio size={16}/> Live Voice</button>
        <button type="button" className={control+' flex items-center gap-2'} aria-pressed={dockOpen&&(dockTab==='memory'||dockTab==='clues')} onClick={()=>onSelectDockTab('memory')}><Brain size={16}/> Memories / Clues ({totalMemories}/{totalClues})</button>
      </div>
    </section>
  </div>;
}
