/** Quality changes affect only rendering, never collision or mission simulation. */
export const RENDER_TIERS = [
  {dpr:1.25, pixels:2_100_000, far:360, shadowMs:100, fog:0.0044},
  {dpr:1, pixels:1_500_000, far:260, shadowMs:150, fog:0.0065},
  {dpr:.78, pixels:950_000, far:190, shadowMs:250, fog:0.009},
  {dpr:.60, pixels:550_000, far:135, shadowMs:Infinity, fog:0.013},
] as const;

export function renderPixelRatio(tier:number,width:number,height:number,deviceRatio:number) {
  const profile=RENDER_TIERS[tier];
  return Math.min(deviceRatio || 1,profile.dpr,Math.sqrt(profile.pixels/Math.max(1,width*height)));
}

/** Fast downgrade, deliberately slow upgrade to avoid repeated shader/resize stalls. */
export function createRenderQuality(mobile:boolean,software:boolean) {
  let tier=software?3:mobile?2:1, good=0, lastChange=-Infinity;
  return {
    get tier(){return tier;},
    sample(fps:number,now:number) {
      if(software)return false;
      if(fps<48&&tier<3&&now-lastChange>=1500) {
        tier++;good=0;lastChange=now;return true;
      }
      good=fps>=59?good+1:0;
      if(good>=6&&tier>(mobile?1:0)&&now-lastChange>=9000) {
        tier--;good=0;lastChange=now;return true;
      }
      return false;
    },
    reset(){good=0;},
  };
}
