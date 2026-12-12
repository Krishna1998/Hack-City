import { useMemo } from 'react';
import { Radio } from 'lucide-react';
import type {
  CityNewsItem,
  SideQuest,
  StreetRumor,
  WorldEffectsState,
  WorldState,
} from '../types/simulation';

interface RadioTickerBarProps {
  world: WorldState;
  worldEffects: WorldEffectsState;
  cityReputation: number;
  wantedLevel: number;
  sideQuests: SideQuest[];
  rumors: StreetRumor[];
  newsFeed: CityNewsItem[];
}

interface TickerEntry {
  id: string;
  tag: string;
  tagClass: string;
  text: string;
}

export function RadioTickerBar({
  world,
  worldEffects,
  cityReputation,
  wantedLevel,
  sideQuests,
  rumors,
  newsFeed,
}: RadioTickerBarProps) {
  const entries = useMemo<TickerEntry[]>(() => {
    const list: TickerEntry[] = [];

    // 1. Live logged headlines from recent world actions, bribes, confrontations & quests
    for (const item of [...newsFeed].reverse().slice(0, 6)) {
      const tagClass =
        item.category === 'BREAKING'
          ? 'text-rose-300'
          : item.category === 'QUEST'
            ? 'text-emerald-300'
            : item.category === 'ACTION'
              ? 'text-cyan-300'
              : item.category === 'REPUTATION'
                ? 'text-amber-300'
                : 'text-fuchsia-300';
      list.push({
        id: item.id,
        tag: item.category,
        tagClass,
        text: item.headline,
      });
    }

    // 2. Dynamic City Reputation headline
    if (cityReputation <= -50) {
      list.push({
        id: 'rep-hostile',
        tag: 'ALERT',
        tagClass: 'text-rose-400',
        text: `Citywide hostility advisory (Rep ${cityReputation}): Hack City informants and shopkeepers refuse to cooperate with a notorious outlaw.`,
      });
    } else if (cityReputation <= -15) {
      list.push({
        id: 'rep-notorious',
        tag: 'CRIME DESK',
        tagClass: 'text-amber-300',
        text: `Streets on edge (Rep ${cityReputation}): VCPD flags reckless activity across Vice Strip and the Harbor sector.`,
      });
    } else if (cityReputation >= 45) {
      list.push({
        id: 'rep-legend',
        tag: 'CITY PULSE',
        tagClass: 'text-emerald-300',
        text: `Special report (Rep +${cityReputation}): Citizens hail a rising Hack City Legend helping keep the neon districts safe.`,
      });
    } else if (cityReputation >= 15) {
      list.push({
        id: 'rep-respected',
        tag: 'CITY PULSE',
        tagClass: 'text-cyan-300',
        text: `Word on the Strip (Rep +${cityReputation}): Local contacts praise a reliable newcomer making moves across the metropolis.`,
      });
    }

    // 3. Active wanted pursuit & world effects
    if (wantedLevel > 0) {
      list.push({
        id: 'wanted-live',
        tag: 'VCPD SCANNER',
        tagClass: 'text-rose-400',
        text: `Active ${wantedLevel}★ VCPD pursuit underway — patrol cruisers converging downtown.`,
      });
    }

    if (worldEffects.pier9Arrested) {
      list.push({
        id: 'eff-arrested',
        tag: 'BREAKING',
        tagClass: 'text-emerald-300',
        text: 'Harbor Pier 9 sting succeeds! VCPD intercepts the Downtown Bank Heist getaway speedboat.',
      });
    } else if (worldEffects.pier9StingActive) {
      list.push({
        id: 'eff-sting',
        tag: 'BREAKING',
        tagClass: 'text-fuchsia-300',
        text: 'Tactical alert: Undercover units mobilizing toward Harbor Pier 9 ahead of the 02:30 AM extraction window.',
      });
    }

    if (worldEffects.bansheeTuned) {
      list.push({
        id: 'eff-banshee',
        tag: 'STREET WATCH',
        tagClass: 'text-cyan-300',
        text: 'Witnesses report a glowing cyan-underglow ’86 Turbo Banshee roaring out of Neon Docks Garage.',
      });
    }

    // 4. Completed quests broadcast
    const completedQuests = sideQuests.filter((q) => q.status === 'completed');
    if (completedQuests.length > 0) {
      const latestDone = completedQuests[completedQuests.length - 1];
      list.push({
        id: `q-done-${latestDone.id}`,
        tag: 'DISPATCH',
        tagClass: 'text-emerald-300',
        text: `Contract closed: "${latestDone.title}" wrapped at ${latestDone.targetLabel} (${completedQuests.length} city errands completed tonight).`,
      });
    }

    // 5. Latest street rumor
    if (rumors.length > 0) {
      const latestRumor = rumors[rumors.length - 1];
      list.push({
        id: `rumor-${latestRumor.id}`,
        tag: 'STREET WIRE',
        tagClass:
          latestRumor.sentiment === 'hostile'
            ? 'text-rose-300'
            : 'text-amber-300',
        text: latestRumor.summary,
      });
    }

    // 6. Ambient city weather & event broadcast
    list.push({
      id: 'ambient-event',
      tag: 'HACK CITY FM',
      tagClass: 'text-cyan-300',
      text: `${world.cityEvent} · Current weather: ${world.weather} across Downtown, Marina Waterfront, and East Bay.`,
    });

    // Deduplicate by text while keeping priority order
    const seen = new Set<string>();
    return list.filter((entry) => {
      const key = entry.text.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [
    world.cityEvent,
    world.weather,
    worldEffects.pier9Arrested,
    worldEffects.pier9StingActive,
    worldEffects.bansheeTuned,
    cityReputation,
    wantedLevel,
    sideQuests,
    rumors,
    newsFeed,
  ]);

  return (
    <div
      className="shrink-0 h-7 bg-[#080612] border-b border-cyan-500/20 flex items-center overflow-hidden select-none z-20"
      role="region"
      aria-label="Hack City Live Radio Ticker"
    >
      {/* Subtle Live Broadcast Badge */}
      <div className="shrink-0 h-full px-2.5 sm:px-3 bg-[#120D24] border-r border-cyan-500/25 flex items-center gap-1.5 z-10">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
        </span>
        <Radio className="w-3 h-3 text-cyan-400 shrink-0 hidden sm:block" />
        <span className="font-mono text-[10px] font-semibold tracking-wider text-cyan-200 uppercase whitespace-nowrap">
          <span className="hidden sm:inline">HACK CITY FM 99.7</span>
          <span className="sm:hidden">FM 99.7</span>
        </span>
      </div>

      {/* Seamless Marquee News Strip */}
      <div className="flex-1 min-w-0 overflow-hidden relative">
        <div className="hc-radio-marquee flex items-center whitespace-nowrap">
          {[0, 1].map((dupIdx) => (
            <div
              key={dupIdx}
              aria-hidden={dupIdx === 1}
              className="flex items-center gap-6 pr-6 shrink-0"
            >
              {entries.map((entry) => (
                <span
                  key={`${dupIdx}-${entry.id}`}
                  className="inline-flex items-center gap-1.5 text-[11px] text-slate-300/90"
                >
                  <span
                    className={`font-mono text-[10px] font-semibold uppercase tracking-wide ${entry.tagClass}`}
                  >
                    [{entry.tag}]
                  </span>
                  <span>{entry.text}</span>
                  <span className="text-slate-600 pl-3" aria-hidden="true">
                    •
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
