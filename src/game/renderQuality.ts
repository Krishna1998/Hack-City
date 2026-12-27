/** Visual quality budgets only. Gameplay, collision and missions are independent. */
export const RENDER_TIERS = [
  {label:'High', dpr:1.3, pixels:4_200_000, far:385, shadowMs:72, rain:420, palmDistance:180},
  {label:'Balanced', dpr:1.1, pixels:2_600_000, far:310, shadowMs:155, rain:300, palmDistance:100},
  {label:'Smooth HD', dpr:1.05, pixels:2_350_000, far:260, shadowMs:Infinity, rain:200, palmDistance:65},
  {label:'Adaptive HD', dpr:1, pixels:2_100_000, far:215, shadowMs:Infinity, rain:120, palmDistance:35},
  // Reserved for software WebGL: never silently fall into this tier on a hardware GPU.
  {label:'Software fallback', dpr:.85, pixels:1_000_000, far:160, shadowMs:Infinity, rain:65, palmDistance:0},
] as const;
export type GraphicsMode = 'auto' | 'smooth' | 'high';
export type RenderStats = {fps:number; tier:number; software:boolean; width:number; height:number; antialias:boolean;fast:boolean;drawCalls:number;triangles:number;simMs:number;renderMs:number;gpu:string;batched:number};
export function parseGraphicsMode(value:string|null):GraphicsMode {
  return value==='smooth'||value==='high'?value:'auto';
}
export function renderPixelRatio(tier:number,width:number,height:number,deviceRatio:number) {
  const profile=RENDER_TIERS[tier];
  return Math.min(deviceRatio || 1,profile.dpr,Math.sqrt(profile.pixels/Math.max(1,width*height)));
}

/** Distance haze starts well beyond sidewalks and near buildings. Never use dense fog to hide low FPS. */
export function renderFogRange(tier:number,weatherDensity:number) {
  const far=RENDER_TIERS[tier].far;
  const density=Math.max(.85,Math.min(1.45,weatherDensity));
  return {near:far*.64/density,far:far*.98};
}

/** Brief frame spikes must not visibly degrade the image; lower render costs only after sustained lag. */
export function createRenderQuality(mobile:boolean,software:boolean,initial:GraphicsMode='auto') {
  let mode=initial,good=0,bad=0,lastChange=-Infinity,lastDowngrade=-Infinity;
  const startTier=()=>software?4:mode==='high'?0:mobile||mode==='smooth'?2:1;
  let tier=startTier();
  return {
    get tier(){return tier;},
    setMode(next:GraphicsMode,now:number) {
      if(next===mode)return false;
      mode=next;good=0;bad=0;lastChange=now;lastDowngrade=-Infinity;
      const previous=tier;tier=startTier();return previous!==tier;
    },
    sample(fps:number,now:number) {
      if(software||mode==='high')return false;
      bad=fps<44?bad+1:0;
      if(bad>=3&&tier<3&&now-lastChange>=3000) {
        tier++;good=0;bad=0;lastChange=now;lastDowngrade=now;return true;
      }
      // Leave sufficient headroom to avoid oscillation, while restoring detail after recovery.
      good=fps>=57?good+1:0;
      const ceiling=mode==='smooth'||mobile?2:1;
      if(good>=15&&tier>ceiling&&now-lastChange>=15000&&now-lastDowngrade>=30000) {
        tier--;good=0;bad=0;lastChange=now;return true;
      }
      return false;
    },
    reset(){good=0;bad=0;},
  };
}

/** Deadline-based pacing avoids skipping frames on a normal 60Hz screen. */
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
