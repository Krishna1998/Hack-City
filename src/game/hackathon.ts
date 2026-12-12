/** Shared, validated contracts for the fictional game directors. AI proposes; the game engine enforces. */
import { QUEST_LANDMARKS } from '../data/npcs';
import { ROAD_RECTS, WORLD_WIDTH, WORLD_HEIGHT } from './cityLayout';
import { createCollisionWorld, nearestClear, circle, PLAYER_RADIUS } from './collision';
import type { CityEventOption, QuestLandmarkId } from '../types/simulation';
export const CATEGORIES = ['Racing','Delivery','Exploration','Rescue','Treasure Hunt'] as const;
export const DIFFICULTIES = ['Easy','Medium','Hard'] as const;
export type Category = typeof CATEGORIES[number];
export type Difficulty = typeof DIFFICULTIES[number];
export const INCIDENT_KINDS = ['civilian_collision','npc_collision','officer_collision','speeding','crash','dialogue','city_event'] as const;
export type IncidentKind = typeof INCIDENT_KINDS[number];
export const STRATEGIES = ['observe','warning','patrol','pursuit','checkpoint','air_support'] as const;
export type Strategy = typeof STRATEGIES[number];
export const CITY_EVENTS: CityEventOption[] = ['Quiet Night','Police Checkpoint Lockdown','Downtown Bank Heist in Progress'];
export type Origin = 'gemini'|'offline';
export interface Position { x:number; y:number; driving:boolean }
export interface DirectorContext {
  wantedLevel:number; reputation:number; weather:string; event:string; history:string[];
}
export interface IncidentInput extends DirectorContext {kind:IncidentKind; description:string; position:Position}
export interface PoliceDecision {
  severity:number; wantedLevel:number; strategy:Strategy; reason:string; radio:string[]; cityEvent:CityEventOption|null; eventDescription:string;
}
export interface Incident extends IncidentInput, PoliceDecision {id:string;createdAt:number;source:Origin;model?:string}
export interface MissionRequest extends DirectorContext {category:Category; difficulty:Difficulty; preference:string}
export interface Objective {landmark:QuestLandmarkId; action:'reach'|'drive'|'collect'|'deliver'; description:string}
export interface MissionChoice {label:string; consequence:string; destination:QuestLandmarkId}
export interface MissionDraft {title:string; storyline:string; objectives:Objective[]; choices:MissionChoice[]; category:Category; difficulty:Difficulty; timeLimit:number; credits:number; xp:number; source:Origin; model?:string}
export interface MissionRun extends MissionDraft {id:string; status:'offered'|'active'|'completed'|'failed'|'rejected'; step:number; acceptedAt?:number; finishedAt?:number; choice?:number}
export interface WorldCommand {id:number; action:'navigate'|'stop'|'vehicle'|'interact'|'camera'|'medkit'; target?:{x:number;y:number}}
export const LANDMARK_IDS = Object.keys(QUEST_LANDMARKS) as QuestLandmarkId[];
const allowed = <T extends string>(values:readonly T[],v:unknown):v is T => typeof v==='string' && values.includes(v as T);
const record=(v:unknown):Record<string,unknown> => v && typeof v==='object' && !Array.isArray(v)?v as Record<string,unknown>:{};
const clean=(v:unknown,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
const clamp=(n:unknown,min:number,max:number,fallback=min)=>typeof n==='number'&&Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;
export function parseContext(v:unknown):DirectorContext {
  const x=record(v);
  return {wantedLevel:clamp(x.wantedLevel,0,5),reputation:clamp(x.reputation,-100,100,0),weather:clean(x.weather,60),event:clean(x.event,80),history:Array.isArray(x.history)?x.history.slice(-8).map(s=>clean(s,180)).filter(Boolean):[]};
}
export function parseIncident(v:unknown):IncidentInput|null {
  const x=record(v),pos=record(x.position);
  if(!allowed(INCIDENT_KINDS,x.kind)||!clean(x.description)||!Number.isFinite(pos.x)||!Number.isFinite(pos.y))return null;
  return {...parseContext(x),kind:x.kind,description:clean(x.description,240),position:{x:clamp(pos.x,0,WORLD_WIDTH),y:clamp(pos.y,0,WORLD_HEIGHT),driving:pos.driving===true}};
}
export function parseMissionRequest(v:unknown):MissionRequest|null {
  const x=record(v);if(!allowed(CATEGORIES,x.category)||!allowed(DIFFICULTIES,x.difficulty))return null;
  return {...parseContext(x),category:x.category,difficulty:x.difficulty,preference:clean(x.preference,200)};
}
const minimumSeverity:Record<IncidentKind,number>={city_event:0,speeding:1,crash:0,dialogue:1,civilian_collision:1,npc_collision:2,officer_collision:4};
/** A context-sensitive but bounded response, never letting generated text invent executable instructions. */
export function normalizeDecision(v:unknown,input:IncidentInput):PoliceDecision|null {
  const x=record(v);
  if(typeof x.severity!=='number'||typeof x.wantedLevel!=='number'||!allowed(STRATEGIES,x.strategy)||!clean(x.reason)||!Array.isArray(x.radio))return null;
  const severity=clamp(x.severity,minimumSeverity[input.kind],5);
  const wantedLevel=input.kind==='city_event'?input.wantedLevel:Math.max(input.wantedLevel,minimumSeverity[input.kind],clamp(x.wantedLevel,0,5));
  let strategy:Strategy=x.strategy;
  if(wantedLevel===0)strategy='observe';
  else if(wantedLevel===1&&!['observe','warning','patrol'].includes(strategy))strategy='warning';
  else if(wantedLevel>=2&&['observe','warning'].includes(strategy))strategy='patrol';
  if(strategy==='air_support'&&wantedLevel<3)strategy='pursuit';
  const radio=x.radio.map(s=>clean(s,160)).filter(Boolean).slice(0,3);
  if(!radio.length)return null;
  return {severity,wantedLevel,strategy,reason:clean(x.reason,220),radio,cityEvent:allowed(CITY_EVENTS,x.cityEvent)?x.cityEvent:null,eventDescription:clean(x.eventDescription,240)};
}
export function fallbackDecision(input:IncidentInput):PoliceDecision {
  const repeated=input.history.filter(s=>s.includes(input.kind)).length;
  const severity=Math.min(5,minimumSeverity[input.kind]+(repeated>=2?1:0));
  const wantedLevel=input.kind==='city_event'?input.wantedLevel:Math.max(input.wantedLevel,severity);
  const strategy:Strategy=wantedLevel>=4?'air_support':wantedLevel===3?'checkpoint':wantedLevel===2?'pursuit':wantedLevel===1?'warning':'observe';
  const cityEvent=input.kind==='city_event'?(input.wantedLevel>=2?'Police Checkpoint Lockdown':input.event==='Quiet Night'?'Downtown Bank Heist in Progress':'Quiet Night'):strategy==='checkpoint'?'Police Checkpoint Lockdown':null;
  return {severity,wantedLevel,strategy,reason:'Local rules assessed the incident and recent history; AI service unavailable.',radio:[`Dispatch: ${input.description.slice(0,100)}.`,`Unit 01: ${strategy.replaceAll('_',' ')} authorized at ${wantedLevel} stars.`],cityEvent,eventDescription:cityEvent?`City conditions changed: ${cityEvent}.`:''};
}
export function policeUnits(stars:number,strategy?:Strategy):number {
  if(stars<2)return 0;
  if(strategy==='patrol')return Math.max(1,Math.min(3,stars-1));
  if(strategy==='checkpoint')return Math.min(4,stars+1);
  return Math.min(4,stars);
}
const actionsByCategory:Record<Category,readonly Objective['action'][]>={
  Racing:['drive','drive','drive'],Delivery:['collect','deliver','deliver'],Exploration:['reach','reach','reach'],Rescue:['collect','deliver','deliver'],'Treasure Hunt':['collect','collect','collect']
};
export function requiredActions(category:Category,difficulty:Difficulty):Objective['action'][]{
  const a=actionsByCategory[category];return difficulty==='Easy'?[...a.slice(0,2)]:difficulty==='Medium'?[...a]:[...a,a[a.length-1]];
}
/** Road objectives use nearby drivable points, not building interiors or water. */
const missionCollisionWorld=createCollisionWorld();
const walkingTargets=new Map<QuestLandmarkId,{x:number;y:number}>();
export function objectivePosition(o:Objective):{x:number;y:number} {
  const p=QUEST_LANDMARKS[o.landmark];
  if(o.action!=='drive'){
    const cached=walkingTargets.get(o.landmark);if(cached)return cached;
    const target=nearestClear(p,q=>missionCollisionWorld.blocked(circle(q.x,q.y,PLAYER_RADIUS),{allowPier:true}),150)??{x:p.x,y:p.y};
    walkingTargets.set(o.landmark,target);return target;
  }
  let best={x:0,y:0},d=Infinity;
  for(const r of ROAD_RECTS){
    const alongX=r.w>r.h;
    const x=alongX?Math.max(r.x+40,Math.min(r.x+r.w-40,p.x)):r.x+r.w/2;
    const y=alongX?r.y+r.h/2:Math.max(r.y+40,Math.min(r.y+r.h-40,p.y));
    const dist=Math.hypot(x-p.x,y-p.y);if(dist<d){d=dist;best={x,y};}
  }
  return best;
}
export function normalizeMission(v:unknown,input:MissionRequest,source:Origin,model?:string):MissionDraft|null {
  const x=record(v),actions=requiredActions(input.category,input.difficulty);
  if(!clean(x.title)||!clean(x.storyline)||!Array.isArray(x.objectives)||x.objectives.length!==actions.length||!Array.isArray(x.choices)||x.choices.length!==2)return null;
  const objectives:Objective[]=[];
  for(let i=0;i<actions.length;i++){
    const o=record(x.objectives[i]);if(o.action!==actions[i]||!allowed(LANDMARK_IDS,o.landmark)||!clean(o.description)||objectives.some(p=>p.landmark===o.landmark))return null;
    objectives.push({action:actions[i],landmark:o.landmark,description:clean(o.description,160)});
  }
  const choices:MissionChoice[]=[];
  for(const v of x.choices){
    const c=record(v);
    if(!clean(c.label)||!clean(c.consequence)||!allowed(LANDMARK_IDS,c.destination)||objectives.slice(0,-1).some(o=>o.landmark===c.destination)||choices.some(o=>o.destination===c.destination))return null;
    choices.push({label:clean(c.label,50),consequence:clean(c.consequence,180),destination:c.destination});
  }
  const difficulty=DIFFICULTIES.indexOf(input.difficulty);
  // Limits and rewards are game-balanced rather than trusted to generated text.
  return {category:input.category,difficulty:input.difficulty,title:clean(x.title,80),storyline:clean(x.storyline,420),objectives,choices,timeLimit:[240,330,420][difficulty],credits:[100,180,280][difficulty],xp:[50,90,150][difficulty],source,model};
}
export function fallbackMission(input:MissionRequest,random=Math.random):MissionDraft {
  const ids=[...LANDMARK_IDS];
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  const places=requiredActions(input.category,input.difficulty);
  const title=`${input.category}: ${QUEST_LANDMARKS[ids[0]].label} Circuit`;
  const plot:Record<Category,string>={Racing:'Night league time trial: collect every driving checkpoint before the clock expires.',Delivery:'A courier needs a sealed fictional package picked up and delivered to local contacts.',Exploration:'A city photographer challenges you to visit neon landmarks.',Rescue:'A rescue crew needs a supply token collected and delivered to safety stations.', 'Treasure Hunt':'Follow the scattered clue fragments to uncover the final cache.'};
  const result=normalizeMission({title,storyline:`${plot[input.category]} ${input.event||'Quiet streets'} sets the scene. Choose your final destination.`,
    objectives:places.map((action,i)=>({action,landmark:ids[i],description:`${action==='drive'?'Drive through':action==='collect'?'Collect the fictional mission item at':action==='deliver'?'Deliver the mission item to':'Explore'} ${QUEST_LANDMARKS[ids[i]].label}`})),
    choices:[{label:'Fast route',consequence:'Finish the contract at the primary destination.',destination:ids[places.length-1]},{label:'Alternate route',consequence:'Deliver the outcome to a different district.',destination:ids[places.length]}]},input,'offline');
  if(!result)throw Error('Invalid local mission');return result;
}
export function activeObjective(run:MissionRun):Objective|undefined {
  const o=run.objectives[run.step];
  if(!o)return undefined;
  if(run.step===run.objectives.length-1 && run.choice!==undefined){
    const choice=run.choices[run.choice];
    if(choice)return {...o,landmark:choice.destination,description:`${o.action==='drive'?'Drive through':o.action==='collect'?'Collect at':o.action==='deliver'?'Deliver to':'Reach'} ${QUEST_LANDMARKS[choice.destination].label}. ${choice.consequence}`};
  }
  return o;
}
export function objectiveReady(run:MissionRun,pos:Position):boolean{
  const o=activeObjective(run);if(run.status!=='active'||!o)return false;
  const target=objectivePosition(o);
  return Math.hypot(target.x-pos.x,target.y-pos.y)<=110 && (o.action!=='drive'||pos.driving);
}
export function progressMission(run:MissionRun,pos:Position,interact:boolean,now:number):MissionRun {
  if(run.status!=='active')return run;
  if(!run.acceptedAt||now>=run.acceptedAt+run.timeLimit*1000)return {...run,status:'failed',finishedAt:now};
  const o=activeObjective(run);
  if(!o||!objectiveReady(run,pos)||((o.action==='collect'||o.action==='deliver')&&!interact))return run;
  const step=run.step+1;
  return step>=run.objectives.length?{...run,step,status:'completed',finishedAt:now}:{...run,step};
}
