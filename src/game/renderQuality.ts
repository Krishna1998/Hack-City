/** Rendering budgets are visual-only: collision, camera controls and missions are unchanged. */
export const RENDER_TIERS = [
  {label:'High', dpr:1.25, pixels:2_100_000, far:360, shadowMs:150, fog:0.0044, rain:420, palmDistance:180},
  {label:'Balanced', dpr:1, pixels:1_300_000, far:245, shadowMs:220, fog:0.0065, rain:300, palmDistance:100},
  {label:'Smooth', dpr:.82, pixels:850_000, far:185, shadowMs:Infinity, fog:0.009, rain:200, palmDistance:65},
  {label:'Low', dpr:.65, pixels:520_000, far:140, shadowMs:Infinity, fog:0.013, rain:120, palmDistance:35},
  {label:'Saver', dpr:.5, pixels:300_000, far:105, shadowMs:Infinity, fog:0.018, rain:65, palmDistance:0},
] as const;
export type GraphicsMode = 'auto' | 'smooth' | 'high';
export type RenderStats = {fps:number; tier:number; software:boolean};
export function parseGraphicsMode(value:string|null):GraphicsMode {
  return value==='smooth'||value==='high'?value:'auto';
}
export function renderPixelRatio(tier:number,width:number,height:number,deviceRatio:number) {
  const profile=RENDER_TIERS[tier];
  return Math.min(deviceRatio || 1,profile.dpr,Math.sqrt(profile.pixels/Math.max(1,width*height)));
}

/** Fast downgrade, slow recovery; never repeatedly climb into a known slow profile. */
export function createRenderQuality(mobile:boolean,software:boolean,initial:GraphicsMode='auto') {
  let mode=initial, good=0, lastChange=-Infinity, lastDowngrade=-Infinity;
  const startTier=()=>software?4:mode==='high'?0:mode==='smooth'?3:mobile?3:2;
  let tier=startTier();
  return {
    get tier(){return tier;},
    setMode(next:GraphicsMode,now:number) {
      if(next===mode)return false;
      mode=next;good=0;lastChange=now;lastDowngrade=-Infinity;
      const previous=tier;tier=startTier();return previous!==tier;
    },
    sample(fps:number,now:number) {
      if(software||mode==='high')return false;
      if(fps<48&&tier<4&&now-lastChange>=1000) {
        tier++;good=0;lastChange=now;lastDowngrade=now;return true;
      }
      // Leave headroom for sustained performance rather than oscillating at 60 fps.
      good=fps>=57?good+1:0;
      const ceiling=mode==='smooth'?3:mobile?2:1;
      if(good>=20&&tier>ceiling&&now-lastChange>=20000&&now-lastDowngrade>=45000) {
        tier--;good=0;lastChange=now;return true;
      }
      return false;
    },
    reset(){good=0;},
  };
}

/** Deadline-based pacing, not a naïve 16.67ms gate (which skips frames on 60Hz screens). */
export function createFramePacer(target=60) {
  const interval=1000/target;
  let deadline:number|null=null;
  return {
    shouldRender(now:number) {
      if(deadline===null||now-deadline>interval*3){deadline=now+interval;return true;}
      if(now+1.2<deadline)return false;
      deadline+=interval;
      if(deadline<now)deadline=now+interval;
      return true;
    },
    reset(){deadline=null;},
  };
}
