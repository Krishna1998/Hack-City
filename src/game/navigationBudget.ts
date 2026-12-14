import type { Point, planWalkSteps } from './collision';

export type PendingRoute = {
  goal:Point;
  points:Point[]|null;
  retryAt:number;
  planner?:ReturnType<typeof planWalkSteps>;
};

/** Run a few bounded search slices per frame, round-robin. No synchronous A* in gameplay. */
export function createNavigationBudget(clock:()=>number=()=>performance.now()){
  let cursor=0;
  return {
    advance(routes:Map<string,PendingRoute>,now:number,budgetMs=2.5,maxSlices=64) {
      const end=clock()+budgetMs;
      const pending=[...routes.entries()].filter(([,route])=>route.planner);
      if(!pending.length)return 0;
      let slices=0;
      const step=(entry:[string,PendingRoute])=>{
        const [id,route]=entry;
        if(!route.planner)return;
        const result=route.planner.next();slices++;
        if(result.done){
          route.planner=undefined;
          route.points=result.value;
          route.retryAt=now+(id==='player'?900:700);
        }
      };
      // Responsive click-to-walk, while the round-robin still serves all autonomous actors.
      const player=pending.find(([id])=>id==='player');
      if(player)step(player);
      while(slices<maxSlices&&clock()<end){
        let found=false;
        for(let i=0;i<pending.length;i++){
          const entry=pending[cursor++%pending.length];
          if(entry[1].planner){step(entry);found=true;break;}
        }
        if(!found)break;
      }
      return slices;
    },
  };
}
