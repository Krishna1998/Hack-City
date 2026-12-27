import { APEX_OFFICE_INTERIOR, BUILDINGS, CHECKPOINT_BARRICADES, PALM_GRAND_INTERIOR, PALM_TREES, SID_OFFICE_PLAZA, STREET_LIGHTS, WATER_RECT, EAST_PIER_RECT, WORLD_WIDTH, WORLD_HEIGHT, PIER_RECT, type Rect } from './cityLayout.ts';
import { getStreetDecorations } from './landscaping.ts';

export interface Point { x:number; y:number }
export interface Circle extends Point { kind:'circle'; radius:number }
export interface OrientedBox extends Point { kind:'box'; halfLength:number; halfWidth:number; angle:number; bodyWidth?:number; bodyLength?:number }
export type Collider = Circle | OrientedBox;
export interface Body { id:string; shape:Collider }
export interface VehiclePose extends Point { angle:number }
export interface TrafficVehicle extends VehiclePose {
  id:string; vx:number; vy:number; color:string; isPolice:boolean; active?:boolean;
  kind?:'car'|'bike';
  bikeStyle?:'sportbike'|'cruiser'|'dirtbike'|'scooter'|'caferacer';
  accentColor?:string;
}

// All collision measurements use layout pixels (10 px = 1 world metre).
export const PLAYER_RADIUS=2.8;
export const NPC_RADIUS=7;
export const SPORTS_CAR={halfLength:25.5,halfWidth:12.4};
export const AMBIENT_CAR={halfLength:23.5,halfWidth:11.8};
export const BIKE_FOOTPRINT={halfLength:14.5,halfWidth:5.8};
const STEP=2.5;
const EPS=1e-6;
export const circle=(x:number,y:number,radius:number):Circle=>({kind:'circle',x,y,radius});
export const box=(x:number,y:number,halfLength:number,halfWidth:number,angle=0):OrientedBox=>({kind:'box',x,y,halfLength,halfWidth,angle});
export const vehicleShape=(pose:VehiclePose,ambient=false,kind?:'car'|'bike'):OrientedBox=>{
  const size=kind==='bike'?BIKE_FOOTPRINT:ambient?AMBIENT_CAR:SPORTS_CAR;
  // Road traffic needs a safety buffer. A person can walk right up to the bodywork.
  const shape=box(pose.x,pose.y,size.halfLength,size.halfWidth,pose.angle);
  shape.bodyWidth=kind==='bike'?3.2:ambient?10.1:10.8;
  shape.bodyLength=kind==='bike'?12.2:ambient?23:25;
  return shape;
};
export function bounds(s:Collider):Rect {
  if(s.kind==='circle')return {x:s.x-s.radius,y:s.y-s.radius,w:2*s.radius,h:2*s.radius};
  const c=Math.abs(Math.cos(s.angle)),q=Math.abs(Math.sin(s.angle));
  const hx=s.halfLength*c+s.halfWidth*q,hy=s.halfLength*q+s.halfWidth*c;
  return {x:s.x-hx,y:s.y-hy,w:2*hx,h:2*hy};
}
const rectsOverlap=(a:Rect,b:Rect)=>a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
function circleBox(c:Circle,b:OrientedBox) {
  const dx=c.x-b.x,dy=c.y-b.y,co=Math.cos(b.angle),si=Math.sin(b.angle);
  const u=dx*co+dy*si,v=-dx*si+dy*co;
  const walking=c.radius===PLAYER_RADIUS;
  const du=Math.max(Math.abs(u)-(walking?b.bodyLength??b.halfLength:b.halfLength),0);
  const dv=Math.max(Math.abs(v)-(walking?b.bodyWidth??b.halfWidth:b.halfWidth),0);
  return du*du+dv*dv<c.radius*c.radius-EPS;
}
/** SAT on the two cars' real oriented footprints, with exact circle/box contacts for walkers. */
export function overlaps(a:Collider,b:Collider):boolean {
  if(a.kind==='circle'&&b.kind==='circle') {
    const dx=a.x-b.x,dy=a.y-b.y,r=a.radius+b.radius;
    return dx*dx+dy*dy<r*r-EPS;
  }
  if(!rectsOverlap(bounds(a),bounds(b)))return false;
  if(a.kind==='circle'&&b.kind==='box')return circleBox(a,b);
  if(a.kind==='box'&&b.kind==='circle')return circleBox(b,a);
  if(a.kind!=='box'||b.kind!=='box')return false;
  const ca=Math.cos(a.angle),sa=Math.sin(a.angle),cb=Math.cos(b.angle),sb=Math.sin(b.angle);
  const dx=b.x-a.x,dy=b.y-a.y;
  // Unrolled 4-axis SAT (zero temporary array allocations)
  const cc=Math.abs(ca*cb+sa*sb), cs=Math.abs(ca*sb-sa*cb);
  if(Math.abs(dx*ca+dy*sa)>=a.halfLength+b.halfLength*cc+b.halfWidth*cs-EPS)return false;
  if(Math.abs(-dx*sa+dy*ca)>=a.halfWidth+b.halfLength*cs+b.halfWidth*cc-EPS)return false;
  if(Math.abs(dx*cb+dy*sb)>=b.halfLength+a.halfLength*cc+a.halfWidth*cs-EPS)return false;
  if(Math.abs(-dx*sb+dy*cb)>=b.halfWidth+a.halfLength*cs+a.halfWidth*cc-EPS)return false;
  return true;
}
const rectBox=(r:Rect)=>box(r.x+r.w/2,r.y+r.h/2,r.w/2,r.h/2);
interface StaticBody extends Body { checkpointOnly?:boolean }
export function createStaticColliders(scale=10):StaticBody[] {
  const staticBodies:StaticBody[]=[
    ...BUILDINGS.filter(b=>b.id!=='apex-tower'&&b.id!=='ocean-motel').map(b=>({id:b.id,shape:rectBox(b)})),
    ...APEX_OFFICE_INTERIOR.colliders.map(c=>({id:c.id,shape:rectBox(c)})),
    ...PALM_GRAND_INTERIOR.colliders.map(c=>({id:c.id,shape:rectBox(c)})),
    {id:'sid-office-pavilion',shape:box(SID_OFFICE_PLAZA.pavilionX,SID_OFFICE_PLAZA.pavilionY,SID_OFFICE_PLAZA.pavilionHalfW,SID_OFFICE_PLAZA.pavilionHalfD)},
    ...CHECKPOINT_BARRICADES.map((r,i)=>({id:'checkpoint-'+i,shape:rectBox(r),checkpointOnly:true})),
    ...PALM_TREES.map((p,i)=>{
      const factor=.88+(p.radius-21)*.08;
      return {id:'tree-'+i,shape:circle(p.x,p.y,.39*scale*factor)};
    }),
    ...STREET_LIGHTS.map((p,i)=>({id:'streetlight-'+i,shape:circle(p.x,p.y,.39*scale)})),
    ...getStreetDecorations(scale).map((p,i)=>({
      id:p.kind+'-'+i,
      shape:box(p.x*scale,p.z*scale,(p.kind==='flowers'?1.36:1.08)*scale,(p.kind==='flowers'?.59:.43)*scale,-p.yaw),
    })),
  ];
  return staticBodies;
}
export type DynamicCollisionIndex = ((shape:Collider,rect?:Rect,ignoreId?:string,ignoreId2?:string)=>boolean) & {
  update:(id:string,shape:Collider)=>void;
};
/** Fresh actor snapshot per frame with O(1) in-place updates & ignoreId filtering.
 * Caches AABB bounds once rather than rebuilding the index for every moving actor. */
export function createDynamicCollisionIndex(bodies:readonly Body[]):DynamicCollisionIndex {
  const entries=bodies.map(body=>({id:body.id,shape:body.shape,rect:bounds(body.shape)}));
  const byId=new Map<string,(typeof entries)[number]>();
  for(const e of entries)byId.set(e.id,e);
  const query=((shape:Collider,rect=bounds(shape),ignoreId?:string,ignoreId2?:string)=>{
    for(let i=0;i<entries.length;i++) {
      const entry=entries[i];
      if(entry.id===ignoreId||entry.id===ignoreId2)continue;
      if(rectsOverlap(rect,entry.rect)&&overlaps(shape,entry.shape))return true;
    }
    return false;
  }) as DynamicCollisionIndex;
  query.update=(id:string,shape:Collider)=>{
    const entry=byId.get(id);
    if(entry){entry.shape=shape;entry.rect=bounds(shape);}
  };
  return query;
}

/** Static grid built once; broad-phase queries use integer keys (zero string GC). */
export function createCollisionWorld(scale=10) {
  const colliders=createStaticColliders(scale),cellSize=100;
  const cells=new Map<number,{body:StaticBody;rect:Rect}[]>();
  const cellKey=(i:number,j:number)=>(i+512)*1024+(j+512);
  const eachCell=(r:Rect,visit:(list:{body:StaticBody;rect:Rect}[])=>boolean)=>{
    const minI=Math.floor(r.x/cellSize), maxI=Math.floor((r.x+r.w)/cellSize);
    const minJ=Math.floor(r.y/cellSize), maxJ=Math.floor((r.y+r.h)/cellSize);
    for(let i=minI;i<=maxI;i++)
      for(let j=minJ;j<=maxJ;j++) {
        const list=cells.get(cellKey(i,j));
        if(list&&visit(list))return true;
      }
    return false;
  };
  for(const body of colliders){
    const entry={body,rect:bounds(body.shape)};
    const r=entry.rect;
    for(let i=Math.floor(r.x/cellSize);i<=Math.floor((r.x+r.w)/cellSize);i++)
      for(let j=Math.floor(r.y/cellSize);j<=Math.floor((r.y+r.h)/cellSize);j++) {
        const k=cellKey(i,j);
        let list=cells.get(k);
        if(!list){list=[];cells.set(k,list);}
        list.push(entry);
      }
  }
  function blocked(shape:Collider, options:{checkpoint?:boolean;allowPier?:boolean;ambient?:boolean;dynamic?:readonly Body[];dynamicIndex?:DynamicCollisionIndex;ignoreId?:string;ignoreId2?:string}={}):boolean {
    const r=bounds(shape);
    if(!options.ambient&&(r.x<18||r.x+r.w>WORLD_WIDTH-18||r.y<18||r.y+r.h>WORLD_HEIGHT-18))return true;
    if(r.y+r.h>WATER_RECT.y) {
      const onPier=options.allowPier&&[PIER_RECT,EAST_PIER_RECT].some(p=>r.x>=p.x+6&&r.x+r.w<=p.x+p.w-6&&r.y+r.h<=p.y+p.h-6);
      if(!onPier)return true;
    }
    if(eachCell(r,list=>{
      for(let i=0;i<list.length;i++) {
        const b=list[i];
        if((!b.body.checkpointOnly||options.checkpoint)&&rectsOverlap(r,b.rect)&&overlaps(shape,b.body.shape))return true;
      }
      return false;
    }))return true;
    return options.dynamicIndex ? options.dynamicIndex(shape,r,options.ignoreId,options.ignoreId2) : (options.dynamic??[]).some(b=>b.id!==options.ignoreId&&b.id!==options.ignoreId2&&overlaps(shape,b.shape));
  }
  return {colliders,blocked};
}
export type CollisionWorld=ReturnType<typeof createCollisionWorld>;

/** Continuous-ish swept movement, sliced into tiny safe increments to avoid tunnelling.
 * Walkers slide along solid edges instead of stopping their entire diagonal motion. */
export function moveWalker(start:Point,dx:number,dy:number,blocked:(p:Point)=>boolean) {
  let x=start.x,y=start.y,hit=false;
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/STEP));
  const sx=dx/count,sy=dy/count;
  for(let i=0;i<count;i++) {
    if(!blocked({x:x+sx,y:y+sy})){x+=sx;y+=sy;continue;}
    hit=true;
    // Use the clear fraction of a blocked step. Don't leave a full movement
    // increment of empty space at a wall, especially while sprinting.
    const slide=(dx:number,dy:number)=>{
      if(!blocked({x:x+dx,y:y+dy})){x+=dx;y+=dy;return;}
      let lo=0,hi=1;
      for(let j=0;j<5;j++){
        const mid=(lo+hi)/2;
        if(blocked({x:x+dx*mid,y:y+dy*mid}))hi=mid;else lo=mid;
      }
      x+=dx*lo;y+=dy*lo;
    };
    if(sx)slide(sx,0);
    if(sy)slide(0,sy);
  }
  return {x,y,hit,distance:Math.hypot(x-start.x,y-start.y)};
}
/** Substep translation AND steering, testing the whole rotated chassis at each step. */
export function moveVehicle(start:VehiclePose,distance:number,turn:number,blocked:(p:VehiclePose)=>boolean) {
  let x=start.x,y=start.y,angle=start.angle,hit=false,travel=0;
  const count=Math.max(1,Math.ceil((Math.abs(distance)+Math.abs(turn)*Math.hypot(SPORTS_CAR.halfLength,SPORTS_CAR.halfWidth))/STEP));
  const advance=distance/count,rotate=turn/count;
  for(let i=0;i<count;i++) {
    const a=angle+rotate,nx=x+Math.cos(a)*advance,ny=y+Math.sin(a)*advance;
    if(blocked({x:nx,y:ny,angle:a})){
      hit=true;
      // Steering alone can still be possible when a bumper is touching something.
      if(rotate!==0&&!blocked({x,y,angle:a}))angle=a;
      break;
    }
    x=nx;y=ny;angle=a;travel+=Math.abs(advance);
  }
  return {x,y,angle,hit,distance:travel};
}
export function nearestClear(origin:Point,blocked:(p:Point)=>boolean,maxRadius=100):Point|null {
  if(!blocked(origin))return {x:origin.x,y:origin.y};
  for(let r=5;r<=maxRadius;r+=5) {
    const count=Math.max(8,Math.ceil(2*Math.PI*r/7));
    for(let i=0;i<count;i++){
      const angle=i/count*2*Math.PI,p={x:origin.x+Math.cos(angle)*r,y:origin.y+Math.sin(angle)*r};
      if(!blocked(p))return p;
    }
  }
  return null;
}

export function createAmbientTraffic():TrafficVehicle[] {
  return [
    {id:'traffic-0',x:200,y:285,vx:115,vy:0,angle:0,color:'#38BDF8',isPolice:false},
    {id:'traffic-1',x:2650,y:393,vx:-125,vy:0,angle:Math.PI,color:'#F472B6',isPolice:false},
    // Shift the eastbound lane slightly away from the parked Synthline GT.
    {id:'traffic-2',x:450,y:854,vx:135,vy:0,angle:0,color:'#F59E0B',isPolice:false},
    {id:'traffic-3',x:2920,y:915,vx:-110,vy:0,angle:Math.PI,color:'#818CF8',isPolice:false},
    {id:'traffic-4',x:1255,y:120,vx:0,vy:125,angle:Math.PI/2,color:'#0F172A',isPolice:true},
    {id:'traffic-5',x:625,y:1650,vx:0,vy:-120,angle:-Math.PI/2,color:'#0F172A',isPolice:true},
    {id:'traffic-6',x:820,y:1345,vx:132,vy:0,angle:0,color:'#22D3EE',isPolice:false},
    {id:'traffic-7',x:3180,y:1425,vx:-126,vy:0,angle:Math.PI,color:'#FB7185',isPolice:false},
    {id:'traffic-8',x:1100,y:1848,vx:125,vy:0,angle:0,color:'#10B981',isPolice:false},
    {id:'traffic-9',x:2800,y:1945,vx:-120,vy:0,angle:Math.PI,color:'#A855F7',isPolice:false},
    {id:'traffic-10',x:2550,y:420,vx:0,vy:135,angle:Math.PI/2,color:'#0F172A',isPolice:true},
    {id:'traffic-11',x:3155,y:1480,vx:0,vy:-130,angle:-Math.PI/2,color:'#F59E0B',isPolice:false},
    // Ambient NPC bikes in varied models & colors (paced to their lane so traffic flows smoothly)
    {id:'traffic-bike-0',x:1600,y:285,vx:115,vy:0,angle:0,color:'#EF4444',accentColor:'#FCA5A5',isPolice:false,kind:'bike',bikeStyle:'sportbike'},
    {id:'traffic-bike-1',x:900,y:393,vx:-125,vy:0,angle:Math.PI,color:'#06B6D4',accentColor:'#A5F3FC',isPolice:false,kind:'bike',bikeStyle:'sportbike'},
    {id:'traffic-bike-2',x:2050,y:854,vx:135,vy:0,angle:0,color:'#1F2937',accentColor:'#F59E0B',isPolice:false,kind:'bike',bikeStyle:'cruiser'},
    {id:'traffic-bike-3',x:1100,y:915,vx:-110,vy:0,angle:Math.PI,color:'#F472B6',accentColor:'#FDF2F8',isPolice:false,kind:'bike',bikeStyle:'scooter'},
    {id:'traffic-bike-4',x:2400,y:1345,vx:132,vy:0,angle:0,color:'#16A34A',accentColor:'#BBF7D0',isPolice:false,kind:'bike',bikeStyle:'dirtbike'},
    {id:'traffic-bike-5',x:1400,y:1425,vx:-126,vy:0,angle:Math.PI,color:'#7C2D12',accentColor:'#FDE68A',isPolice:false,kind:'bike',bikeStyle:'caferacer'},
  ];
}
/** Priority indices so low night traffic stays balanced across civilian lanes, bikes, and HCPD patrol routes. */
export const AMBIENT_TRAFFIC_PRIORITY: readonly number[] = [0, 4, 12, 2, 5, 13, 1, 6, 14, 10, 3, 15, 7, 8, 16, 9, 11, 17];

/** Lower ambient road traffic during late-night hours (22:00–05:00) and ease in/out at dusk & dawn. */
export function getAmbientTrafficLimit(clockMinutes: number, totalCount = 18): number {
  const m = ((clockMinutes % 1440) + 1440) % 1440;
  // Deep night (10:00 PM – 5:00 AM): quiet low traffic (~33% of daytime volume)
  if (m >= 1320 || m < 300) return Math.min(totalCount, Math.max(2, Math.round(totalCount * 0.33)));
  // Late evening / early dawn (8:30 PM – 10:00 PM & 5:00 AM – 6:30 AM): moderate-low (~58%)
  if (m >= 1230 || m < 390) return Math.min(totalCount, Math.max(4, Math.round(totalCount * 0.58)));
  return totalCount;
}
/** Ambient traffic shares the same collision checks as player cars.
 * Re-enter the route only if the spawn footprint is free; never teleport into another vehicle. */
export function advanceTraffic(car:TrafficVehicle,dt:number,multiplier:number,blocked:(p:VehiclePose)=>boolean) {
  const horizontal=car.vx!==0,dir=Math.sign(horizontal?car.vx:car.vy);
  const limitLow=-65,limitHigh=horizontal?WORLD_WIDTH+65:WATER_RECT.y-AMBIENT_CAR.halfLength-5;
  const coord=horizontal?car.x:car.y,remaining=Math.max(0,dir>0?limitHigh-coord:coord-limitLow);
  const distance=Math.min(remaining,Math.hypot(car.vx,car.vy)*multiplier*dt);
  const next=moveVehicle(car,distance,0,blocked);
  car.x=next.x;car.y=next.y;
  if(!next.hit&&remaining-distance<EPS) {
    const spawn=horizontal?{x:dir>0?limitLow:limitHigh,y:car.y,angle:car.angle}:{x:car.x,y:dir>0?limitLow:limitHigh,angle:car.angle};
    if(!blocked(spawn)){car.x=spawn.x;car.y=spawn.y;}
  }
  return next.distance;
}

/** Check a segment, including narrow obstacles between grid nodes. */
export function clearSegment(from:Point,to:Point,blocked:(p:Point)=>boolean):boolean {
  const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/4));
  for(let i=1;i<=n;i++){
    const t=i/n;
    if(blocked({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t}))return false;
  }
  return true;
}

/** On-demand A* for click-to-walk and NPC patrols. Direct clear paths cost no grid search. */
/** Incremental A*: callers can pause between small search batches without changing collision rules. */
export function* planWalkSteps(from:Point,requested:Point,blocked:(p:Point)=>boolean):Generator<void,Point[]|null,unknown> {
  // Yield during the nearest-clear search too (blocked destination inside a building).
  let goal:Point|null=!blocked(requested)?{...requested}:null;
  let probes=0;
  for(let r=5;r<=95&&!goal;r+=5){
    const count=Math.max(8,Math.ceil(2*Math.PI*r/7));
    for(let i=0;i<count;i++){
      const angle=i/count*2*Math.PI,p={x:requested.x+Math.cos(angle)*r,y:requested.y+Math.sin(angle)*r};
      if(!blocked(p)){goal=p;break;}
      if(++probes%24===0)yield;
    }
  }
  if(!goal)return null;
  if(clearSegment(from,goal,blocked))return [goal];
  yield;
  const step=12,cols=Math.ceil(WORLD_WIDTH/step)+1,rows=Math.ceil(WORLD_HEIGHT/step)+1;
  const size=cols*rows,g=new Float64Array(size);g.fill(Infinity);
  const previous=new Int32Array(size);previous.fill(-1);
  const closed=new Uint8Array(size),clear=new Int8Array(size);
  const point=(i:number):Point=>({x:i%cols*step,y:Math.floor(i/cols)*step});
  const valid=(i:number)=>{
    if(clear[i]===0)clear[i]=blocked(point(i))?-1:1;
    return clear[i]===1;
  };
  type Entry={id:number;score:number};
  const heap:Entry[]=[];
  const push=(e:Entry)=>{
    let i=heap.length;heap.push(e);
    while(i>0){const p=(i-1)>>1;if(heap[p].score<=e.score)break;heap[i]=heap[p];i=p;}heap[i]=e;
  };
  const pop=()=>{
    const first=heap[0],last=heap.pop()!;
    if(heap.length){let i=0;while(i*2+1<heap.length){let n=i*2+1;if(n+1<heap.length&&heap[n+1].score<heap[n].score)n++;if(heap[n].score>=last.score)break;heap[i]=heap[n];i=n;}heap[i]=last;}
    return first;
  };
  const heuristic=(p:Point)=>Math.hypot(p.x-goal.x,p.y-goal.y);
  const sx=Math.round(from.x/step),sy=Math.round(from.y/step);
  // A current character need not be standing exactly on the navigation grid.
  for(let y=Math.max(0,sy-2);y<=Math.min(rows-1,sy+2);y++)for(let x=Math.max(0,sx-2);x<=Math.min(cols-1,sx+2);x++){
    if(++probes%16===0)yield;
    const id=y*cols+x,p=point(id);
    if(!valid(id)||!clearSegment(from,p,blocked))continue;
    g[id]=Math.hypot(p.x-from.x,p.y-from.y);push({id,score:g[id]+heuristic(p)});
  }
  let end=-1,visits=0;
  while(heap.length&&visits<20000){
    const {id}=pop();if(closed[id])continue;closed[id]=1;visits++;
    if(visits%12===0)yield;
    const p=point(id);
    if(heuristic(p)<step*2.2&&clearSegment(p,goal,blocked)){end=id;break;}
    const x=id%cols,y=Math.floor(id/cols);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!(dx||dy)||x+dx<0||x+dx>=cols||y+dy<0||y+dy>=rows)continue;
      const next=(y+dy)*cols+x+dx;
      if(closed[next]||!valid(next))continue;
      if(dx&&dy&&(!valid(y*cols+x+dx)||!valid((y+dy)*cols+x)))continue;
      const nextG=g[id]+(dx&&dy?Math.SQRT2:1)*step;
      if(nextG>=g[next]||!clearSegment(p,point(next),blocked))continue;
      g[next]=nextG;previous[next]=id;push({id:next,score:nextG+heuristic(point(next))});
    }
  }
  if(end<0)return null;
  const points:Point[]=[goal];
  for(let i=end;i>=0;i=previous[i])points.push(point(i));
  points.reverse();
  // Smooth navigational stair-steps without cutting through solid corners.
  const result:Point[]=[];
  let pos=from,index=0;
  while(index<points.length) {
    let next=index;
    while(next+1<points.length&&clearSegment(pos,points[next+1],blocked)){next++;if(++probes%12===0)yield;}
    result.push(points[next]);pos=points[next];index=next+1;
    if(++probes%12===0)yield;
  }
  return result;
}

/** Synchronous compatibility API for non-frame-loop callers and regression tests. */
export function planWalk(from:Point,requested:Point,blocked:(p:Point)=>boolean):Point[]|null {
  const planner=planWalkSteps(from,requested,blocked);
  let result=planner.next();
  while(!result.done)result=planner.next();
  return result.value;
}

export function findVehicleExit(car:VehiclePose,blocked:(p:Point)=>boolean,corridorBlocked?:(p:Point)=>boolean):Point|null {
  const safe=(p:Point)=>!blocked(p)&&(!corridorBlocked||clearSegment(car,p,corridorBlocked));
  for(const distance of [SPORTS_CAR.halfWidth+PLAYER_RADIUS+3,SPORTS_CAR.halfWidth+PLAYER_RADIUS+8]) {
    for(const side of [-1,1]){
      const angle=car.angle+side*Math.PI/2,p={x:car.x+Math.cos(angle)*distance,y:car.y+Math.sin(angle)*distance};
      if(safe(p))return p;
    }
  }
  for(const angle of [car.angle+Math.PI,car.angle]){
    const distance=SPORTS_CAR.halfLength+PLAYER_RADIUS+3,p={x:car.x+Math.cos(angle)*distance,y:car.y+Math.sin(angle)*distance};
    if(safe(p))return p;
  }
  return null;
}
