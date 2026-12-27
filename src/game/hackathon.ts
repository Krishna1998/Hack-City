import { collisionWantedLevel } from './drivingRules.ts';
/** Shared, validated contracts for the fictional game directors. AI proposes; the game engine enforces. */
import { NPC_ORDER, NPC_PROFILES, QUEST_LANDMARKS } from '../data/npcs.ts';
import { ROAD_RECTS, WORLD_WIDTH, WORLD_HEIGHT } from './cityLayout.ts';
import { createCollisionWorld, nearestClear, circle, PLAYER_RADIUS } from './collision.ts';
import type { CityEventOption, NpcId, QuestLandmarkId } from '../types/simulation.ts';
export const CATEGORIES = [
  'Racing',
  'Delivery',
  'Exploration',
  'Rescue',
  'Treasure Hunt',
  'Undercover Intel',
  'Emergency Intercept',
] as const;
export const DIFFICULTIES = ['Easy','Medium','Hard'] as const;
export type Category = typeof CATEGORIES[number];
export type Difficulty = typeof DIFFICULTIES[number];
export const INCIDENT_KINDS = ['civilian_collision','npc_collision','officer_collision','speeding','crash','dialogue','city_event'] as const;
export type IncidentKind = typeof INCIDENT_KINDS[number];
export const STRATEGIES = ['observe','warning','patrol','pursuit','checkpoint','air_support'] as const;
export type Strategy = typeof STRATEGIES[number];
export const CITY_EVENTS: CityEventOption[] = ['Quiet Night','Police Checkpoint Lockdown','Downtown Bank Heist in Progress'];
export type Origin = 'gemini'|'offline';
export const MISSION_MODIFIER_IDS = ['no_crash','zero_heat','rain_sprint','speed_demon'] as const;
export type MissionModifierId = typeof MISSION_MODIFIER_IDS[number];
export interface MissionModifierDef {
  id:MissionModifierId;
  label:string;
  shortDesc:string;
  creditMult:number;
  xpMult:number;
}
export const MISSION_MODIFIERS: Record<MissionModifierId, MissionModifierDef> = {
  no_crash:{id:'no_crash',label:'Clean Chassis',shortDesc:'Zero car crashes during the run',creditMult:.35,xpMult:.25},
  zero_heat:{id:'zero_heat',label:'Ghost Protocol',shortDesc:'Finish with 0 Wanted Stars',creditMult:.4,xpMult:.35},
  rain_sprint:{id:'rain_sprint',label:'Storm Sprint',shortDesc:'Complete during Heavy Neon Rain',creditMult:.3,xpMult:.3},
  speed_demon:{id:'speed_demon',label:'Speed Demon',shortDesc:'Finish with >40% timer remaining',creditMult:.3,xpMult:.4},
};
export interface CompanionSynergy {
  npcId:NpcId;
  npcName:string;
  title:string;
  summary:string;
  bonusRadius:number;
  bonusTimeSeconds:number;
  creditMult:number;
  xpMult:number;
}
export interface ArcContext {
  arcId:string;
  arcTitle:string;
  nextPart:2|3;
  sponsorNpcId:NpcId;
  previousTitle:string;
  previousOutcome:string;
}
export interface Position { x:number; y:number; driving:boolean }
export interface DirectorContext {
  wantedLevel:number; reputation:number; weather:string; event:string; history:string[];
}
export interface IncidentInput extends DirectorContext {kind:IncidentKind; description:string; position:Position}
export interface PoliceDecision {
  severity:number; wantedLevel:number; strategy:Strategy; reason:string; radio:string[]; cityEvent:CityEventOption|null; eventDescription:string;
}
export interface Incident extends IncidentInput, PoliceDecision {id:string;createdAt:number;source:Origin;model?:string}
export interface MissionRequest extends DirectorContext {
  category:Category;
  difficulty:Difficulty;
  preference:string;
  arcContext?:ArcContext;
}
export interface Objective {roadside?:boolean;landmark:QuestLandmarkId; action:'reach'|'drive'|'collect'|'deliver'; description:string}
export interface MissionChoice {
  label:string;
  consequence:string;
  destination:QuestLandmarkId;
  trustDelta?:number;
  goalProgressDelta?:number;
  rivalAffinityDelta?:number;
  creditBonus?:number;
}
export interface MissionTwist {
  fromNpcId:NpcId;
  alertText:string;
  rerouteLabel:string;
  rerouteConsequence:string;
  rerouteDestination:QuestLandmarkId;
  rerouteCreditBonus:number;
  pushThroughLabel:string;
  pushThroughXpBonus:number;
}
export interface MissionDraft {
  title:string;
  storyline:string;
  objectives:Objective[];
  choices:MissionChoice[];
  category:Category;
  difficulty:Difficulty;
  timeLimit:number;
  credits:number;
  xp:number;
  source:Origin;
  model?:string;
  sponsorNpcId:NpcId;
  rivalNpcId:NpcId;
  twist:MissionTwist;
  arcId:string;
  arcTitle:string;
  arcPart:1|2|3;
  arcPriorOutcome?:string;
}
export interface MissionRun extends MissionDraft {
  id:string;
  status:'offered'|'active'|'completed'|'failed'|'rejected';
  step:number;
  acceptedAt?:number;
  finishedAt?:number;
  choice?:number;
  modifiers?:MissionModifierId[];
  violatedModifiers?:MissionModifierId[];
  companionIdAtStart?:NpcId|null;
  twistState?:'idle'|'pending'|'rerouted'|'pushed';
  earnedCredits?:number;
  earnedXp?:number;
  outcomeSummary?:string;
}
export interface MissionSettlement {
  credits:number;
  xp:number;
  reputationDelta:number;
  sponsorNpcId:NpcId;
  rivalNpcId:NpcId;
  trustDelta:number;
  goalProgressDelta:number;
  rivalAffinityDelta:number;
  synergy:CompanionSynergy|null;
  earnedModifiers:MissionModifierId[];
  failedModifiers:MissionModifierId[];
  arcFinaleBonus:boolean;
  twistBonusLabel:string|null;
  outcomeSummary:string;
}
export interface WorldCommand {id:number; action:'navigate'|'stop'|'vehicle'|'interact'|'camera'|'medkit'; target?:{x:number;y:number}}
export const LANDMARK_IDS = Object.keys(QUEST_LANDMARKS) as QuestLandmarkId[];
const allowed = <T extends string>(values:readonly T[],v:unknown):v is T => typeof v==='string' && values.includes(v as T);
const record=(v:unknown):Record<string,unknown> => v && typeof v==='object' && !Array.isArray(v)?v as Record<string,unknown>:{};
const clean=(v:unknown,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
const clamp=(n:unknown,min:number,max:number,fallback=min)=>typeof n==='number'&&Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;
const CATEGORY_SPONSOR:Record<Category,{sponsor:NpcId;rival:NpcId}>={
  Racing:{sponsor:'marco',rival:'marcus'},
  Delivery:{sponsor:'elena',rival:'marco'},
  Exploration:{sponsor:'zoya',rival:'marcus'},
  Rescue:{sponsor:'meera',rival:'marcus'},
  'Treasure Hunt':{sponsor:'aarav',rival:'elena'},
  'Undercover Intel':{sponsor:'marcus',rival:'marco'},
  'Emergency Intercept':{sponsor:'marco',rival:'marcus'},
};
export function getCompanionSynergy(category:Category,companionId:NpcId|null|undefined):CompanionSynergy|null{
  if(!companionId||!allowed(NPC_ORDER,companionId))return null;
  const npcName=NPC_PROFILES[companionId].shortName;
  if(companionId==='marco'&&(category==='Racing'||category==='Emergency Intercept')){
    return {npcId:companionId,npcName,title:'Turbo Gate Magnet',summary:'+35px road gate capture & +25% Credits',bonusRadius:35,bonusTimeSeconds:0,creditMult:.25,xpMult:0};
  }
  if(companionId==='meera'&&category==='Rescue'){
    return {npcId:companionId,npcName,title:'Trauma Surge',summary:'+60s rescue timer & +25% Credits',bonusRadius:10,bonusTimeSeconds:60,creditMult:.25,xpMult:.1};
  }
  if(companionId==='aarav'&&(category==='Treasure Hunt'||category==='Exploration')){
    return {npcId:companionId,npcName,title:'Drone Scanner',summary:'+45px scan range & +25% XP',bonusRadius:45,bonusTimeSeconds:0,creditMult:0,xpMult:.25};
  }
  if(companionId==='marcus'&&category==='Undercover Intel'){
    return {npcId:companionId,npcName,title:'Badge Cover',summary:'+30s intel timer & +30% XP',bonusRadius:15,bonusTimeSeconds:30,creditMult:.1,xpMult:.3};
  }
  if(companionId==='elena'&&category==='Delivery'){
    return {npcId:companionId,npcName,title:'Midnight Express',summary:'+45s courier timer & +25% Credits',bonusRadius:15,bonusTimeSeconds:45,creditMult:.25,xpMult:.1};
  }
  if(companionId==='zoya'){
    return {npcId:companionId,npcName,title:'Ride-or-Die Hype',summary:'+15% Credits & +15% XP on any contract',bonusRadius:15,bonusTimeSeconds:15,creditMult:.15,xpMult:.15};
  }
  if(companionId==='rohan'&&(category==='Delivery'||category==='Treasure Hunt'||category==='Racing')){
    return {npcId:companionId,npcName,title:'High-Roller Odds',summary:'+15px capture & +30% Credits payout',bonusRadius:15,bonusTimeSeconds:0,creditMult:.3,xpMult:.1};
  }
  if(companionId==='nisha'&&(category==='Undercover Intel'||category==='Emergency Intercept')){
    return {npcId:companionId,npcName,title:'Signal Spoof',summary:'+45s grid timer & +30% XP',bonusRadius:20,bonusTimeSeconds:45,creditMult:.1,xpMult:.3};
  }
  if(companionId==='kabir'&&(category==='Rescue'||category==='Delivery')){
    return {npcId:companionId,npcName,title:'Midnight Wok Fuel',summary:'+35s stamina timer & +25% Credits',bonusRadius:15,bonusTimeSeconds:35,creditMult:.25,xpMult:.1};
  }
  if(companionId==='maya'&&(category==='Exploration'||category==='Racing')){
    return {npcId:companionId,npcName,title:'Neon Director’s Cut',summary:'+25px frame range & +35% XP',bonusRadius:25,bonusTimeSeconds:15,creditMult:.1,xpMult:.35};
  }
  if(companionId==='devika'&&(category==='Undercover Intel'||category==='Treasure Hunt')){
    return {npcId:companionId,npcName,title:'Velvet Leverage',summary:'+20s broker timer & +35% Credits',bonusRadius:15,bonusTimeSeconds:20,creditMult:.35,xpMult:.1};
  }
  if(companionId==='tariq'&&(category==='Emergency Intercept'||category==='Exploration'||category==='Delivery')){
    return {npcId:companionId,npcName,title:'Smuggler’s Wake',summary:'+40px dock capture & +25% Credits',bonusRadius:40,bonusTimeSeconds:15,creditMult:.25,xpMult:.1};
  }
  if(companionId==='sid'&&(category==='Delivery'||category==='Undercover Intel'||category==='Exploration')){
    return {npcId:companionId,npcName,title:'Corporate Expense Pass',summary:'+30s audit timer & +30% Credits',bonusRadius:20,bonusTimeSeconds:30,creditMult:.3,xpMult:.15};
  }
  return null;
}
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
  let arcContext:ArcContext|undefined;
  const rawArc=record(x.arcContext);
  if(clean(rawArc.arcId,60)&&clean(rawArc.arcTitle,80)&&(rawArc.nextPart===2||rawArc.nextPart===3)&&allowed(NPC_ORDER,rawArc.sponsorNpcId)){
    arcContext={
      arcId:clean(rawArc.arcId,60),
      arcTitle:clean(rawArc.arcTitle,80),
      nextPart:rawArc.nextPart,
      sponsorNpcId:rawArc.sponsorNpcId,
      previousTitle:clean(rawArc.previousTitle,80)||'Earlier Contract',
      previousOutcome:clean(rawArc.previousOutcome,200)||'Completed the earlier contract.',
    };
  }
  return {...parseContext(x),category:x.category,difficulty:x.difficulty,preference:clean(x.preference,200),...(arcContext?{arcContext}:{})};
}
const minimumSeverity:Record<IncidentKind,number>={city_event:0,speeding:1,crash:0,dialogue:1,civilian_collision:1,npc_collision:1,officer_collision:1};
/** A context-sensitive but bounded response, never letting generated text invent executable instructions. */
export function normalizeDecision(v:unknown,input:IncidentInput):PoliceDecision|null {
  const x=record(v);
  if(typeof x.severity!=='number'||typeof x.wantedLevel!=='number'||!allowed(STRATEGIES,x.strategy)||!clean(x.reason)||!Array.isArray(x.radio))return null;
  const severity=clamp(x.severity,minimumSeverity[input.kind],5);
  const wantedLevel=collisionWantedLevel(input.wantedLevel,input.kind);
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
  const wantedLevel=collisionWantedLevel(input.wantedLevel,input.kind);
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
  Racing:['drive','drive','drive'],
  Delivery:['collect','deliver','deliver'],
  Exploration:['reach','reach','reach'],
  Rescue:['collect','deliver','deliver'],
  'Treasure Hunt':['collect','collect','collect'],
  'Undercover Intel':['reach','collect','deliver'],
  'Emergency Intercept':['drive','collect','deliver'],
};
export function requiredActions(category:Category,difficulty:Difficulty):Objective['action'][]{
  const a=actionsByCategory[category];return difficulty==='Easy'?[...a.slice(0,2)]:difficulty==='Medium'?[...a]:[...a,a[a.length-1]];
}
/** Recommend a city-context-matched mission category, difficulty, and hook for 1-click dynamic quests. */
export function recommendMissionSpec(ctx:DirectorContext):{category:Category;difficulty:Difficulty;preference:string}{
  const recent=ctx.history.join(' ').toLowerCase();
  const difficulty:Difficulty=ctx.wantedLevel>=3||ctx.reputation>=45?'Hard':ctx.reputation>=10||ctx.wantedLevel>=1?'Medium':'Easy';
  if(ctx.event==='Downtown Bank Heist in Progress'){
    return {category:recent.includes('emergency intercept')?'Undercover Intel':'Emergency Intercept',difficulty,preference:`Tie into the Downtown Bank Heist chaos during ${ctx.weather||'tonight'}.`};
  }
  if(ctx.event==='Police Checkpoint Lockdown'){
    return {category:recent.includes('undercover intel')?'Delivery':'Undercover Intel',difficulty,preference:`Weave around HCPD checkpoints under ${ctx.weather||'city lights'}.`};
  }
  if(ctx.weather==='Heavy Neon Rain'){
    return {category:recent.includes('rescue')?'Delivery':'Rescue',difficulty,preference:'Storm-drenched neon streets with urgent street-level stakes.'};
  }
  if(ctx.weather==='Heatwave'){
    return {category:recent.includes('treasure hunt')?'Exploration':'Treasure Hunt',difficulty,preference:'Late-night heatwave secrets across Hack City rooftops and plazas.'};
  }
  const pool:Category[]=['Racing','Undercover Intel','Delivery','Treasure Hunt','Exploration','Emergency Intercept','Rescue'];
  const pick=pool.find(c=>!recent.includes(c.toLowerCase()))??'Racing';
  return {category:pick,difficulty,preference:`Fresh Hack City contract matched to ${ctx.weather||'Clear Night'}.`};
}
/** Road objectives use nearby drivable points, not building interiors or water. */
const missionCollisionWorld=createCollisionWorld();
const walkingTargets=new Map<QuestLandmarkId,{x:number;y:number}>();
export function objectivePosition(o:Objective):{x:number;y:number} {
  const p=QUEST_LANDMARKS[o.landmark];
  if(o.action!=='drive'&&!o.roadside){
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
function defaultObjectiveDesc(action:Objective['action'],landmark:QuestLandmarkId):string{
  const label=QUEST_LANDMARKS[landmark].label;
  if(action==='drive')return `Drive through the neon checkpoint near ${label}`;
  if(action==='collect')return `Collect the mission drop at ${label}`;
  if(action==='deliver')return `Deliver the payload safely to ${label}`;
  return `Scout the contact point at ${label}`;
}
function pickUnusedLandmark(used:Set<QuestLandmarkId>,preferred?:unknown):QuestLandmarkId{
  if(allowed(LANDMARK_IDS,preferred)&&!used.has(preferred))return preferred;
  if(typeof preferred==='string'){
    const needle=preferred.toLowerCase().trim();
    const byLabel=LANDMARK_IDS.find(id=>!used.has(id)&&(id.includes(needle)||QUEST_LANDMARKS[id].label.toLowerCase().includes(needle)));
    if(byLabel)return byLabel;
  }
  return LANDMARK_IDS.find(id=>!used.has(id))??LANDMARK_IDS[0];
}
function buildTwist(rawTwist:unknown,sponsorNpcId:NpcId,objectives:Objective[],choices:MissionChoice[],difficultyIdx:number):MissionTwist{
  const t=record(rawTwist);
  const blocked=new Set<QuestLandmarkId>([...objectives.slice(0,-1).map(o=>o.landmark),...choices.map(c=>c.destination)]);
  const fallbackBlocked=new Set<QuestLandmarkId>(objectives.slice(0,-1).map(o=>o.landmark));
  const preferred=t.rerouteDestination;
  const rerouteDestination=allowed(LANDMARK_IDS,preferred)&&!fallbackBlocked.has(preferred)
    ?preferred
    :pickUnusedLandmark(blocked,preferred);
  const fromNpcId=allowed(NPC_ORDER,t.fromNpcId)?t.fromNpcId:sponsorNpcId;
  const label=QUEST_LANDMARKS[rerouteDestination].label;
  const rerouteCreditBonus=[75,115,165][difficultyIdx]??115;
  const pushThroughXpBonus=[40,65,95][difficultyIdx]??65;
  return {
    fromNpcId,
    alertText:clean(t.alertText,200)||`Heads up! HCPD scanners just pinged your drop zone—divert to ${label} for +${rerouteCreditBonus} CR or push through for bonus street cred!`,
    rerouteLabel:clean(t.rerouteLabel,44)||`Reroute to ${label.split(' ')[0]}`,
    rerouteConsequence:clean(t.rerouteConsequence,160)||`Divert the final step to ${label} for +${rerouteCreditBonus} bonus credits.`,
    rerouteDestination,
    rerouteCreditBonus,
    pushThroughLabel:clean(t.pushThroughLabel,44)||'Push Through Heat',
    pushThroughXpBonus,
  };
}
function slugArcId(title:string):string{
  const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24);
  return `arc-${slug||'hack-city'}-${Date.now().toString(36).slice(-4)}`;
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
  for(let idx=0;idx<x.choices.length;idx++){
    const c=record(x.choices[idx]);
    if(!clean(c.label)||!clean(c.consequence)||!allowed(LANDMARK_IDS,c.destination)||objectives.slice(0,-1).some(o=>o.landmark===c.destination)||choices.some(o=>o.destination===c.destination))return null;
    choices.push({
      label:clean(c.label,50),
      consequence:clean(c.consequence,180),
      destination:c.destination,
      trustDelta:typeof c.trustDelta==='number'?clamp(c.trustDelta,-12,18,idx===0?12:5):(idx===0?12:5),
      goalProgressDelta:typeof c.goalProgressDelta==='number'?clamp(c.goalProgressDelta,5,35,idx===0?25:15):(idx===0?25:15),
      rivalAffinityDelta:typeof c.rivalAffinityDelta==='number'?clamp(c.rivalAffinityDelta,-15,15,idx===0?6:-10):(idx===0?6:-10),
      creditBonus:typeof c.creditBonus==='number'?clamp(c.creditBonus,0,120,idx===0?0:45):(idx===0?0:45),
    });
  }
  const difficultyIdx=DIFFICULTIES.indexOf(input.difficulty);
  const defaults=CATEGORY_SPONSOR[input.category];
  const sponsorNpcId:NpcId=input.arcContext?.sponsorNpcId??(allowed(NPC_ORDER,x.sponsorNpcId)?x.sponsorNpcId:defaults.sponsor);
  const rivalCandidate=allowed(NPC_ORDER,x.rivalNpcId)&&x.rivalNpcId!==sponsorNpcId?x.rivalNpcId:defaults.rival;
  const rivalNpcId:NpcId=rivalCandidate===sponsorNpcId?(NPC_ORDER.find(id=>id!==sponsorNpcId)??'marcus'):rivalCandidate;
  const title=clean(x.title,80);
  const arcPart:1|2|3=input.arcContext?input.arcContext.nextPart:(x.arcPart===2||x.arcPart===3?x.arcPart:1);
  const arcTitle=input.arcContext?.arcTitle||clean(x.arcTitle,80)||title;
  const arcId=input.arcContext?.arcId||clean(x.arcId,60)||slugArcId(arcTitle);
  const twist=buildTwist(x.twist,sponsorNpcId,objectives,choices,difficultyIdx);
  // Limits and rewards are game-balanced rather than trusted to generated text.
  return {
    category:input.category,
    difficulty:input.difficulty,
    title,
    storyline:clean(x.storyline,420),
    objectives,
    choices,
    timeLimit:[240,330,420][difficultyIdx],
    credits:[100,180,280][difficultyIdx],
    xp:[50,90,150][difficultyIdx],
    source,
    model,
    sponsorNpcId,
    rivalNpcId,
    twist,
    arcId,
    arcTitle,
    arcPart,
    ...(input.arcContext?{arcPriorOutcome:input.arcContext.previousOutcome}:{}),
  };
}
/**
 * Preserves genuine AI creative output (title, storyline, descriptions, choices, twist) when the model
 * has minor schema drift (e.g., duplicate landmark or mismatched action verb) instead of dropping
 * straight to a generic offline fallback. Always validates through strict normalizeMission.
 */
export function repairMissionDraft(v:unknown,input:MissionRequest,source:Origin,model?:string):MissionDraft|null {
  const direct=normalizeMission(v,input,source,model);
  if(direct)return direct;
  const x=record(v);
  const title=clean(x.title,80),storyline=clean(x.storyline,420);
  if(!title||!storyline||!Array.isArray(x.objectives)||x.objectives.length===0)return null;
  const rawObjectives=x.objectives;
  const actions=requiredActions(input.category,input.difficulty);
  const used=new Set<QuestLandmarkId>();
  const objectives:Objective[]=actions.map((action,i)=>{
    const raw=record(rawObjectives[i]);
    const landmark=pickUnusedLandmark(used,raw.landmark);
    used.add(landmark);
    const rawDesc=clean(raw.description,160);
    const landmarkMatches=allowed(LANDMARK_IDS,raw.landmark)&&raw.landmark===landmark;
    return {action,landmark,description:rawDesc&&landmarkMatches?rawDesc:defaultObjectiveDesc(action,landmark)};
  });
  const lockedEarlier=new Set<QuestLandmarkId>(objectives.slice(0,-1).map(o=>o.landmark));
  const rawChoices=Array.isArray(x.choices)?x.choices:[];
  const chosenDests=new Set<QuestLandmarkId>();
  const choices:MissionChoice[]=[0,1].map(idx=>{
    const c=record(rawChoices[idx]);
    const forbidden=new Set<QuestLandmarkId>([...lockedEarlier,...chosenDests]);
    const preferred=idx===0?c.destination??objectives[objectives.length-1].landmark:c.destination;
    const destination=pickUnusedLandmark(forbidden,preferred);
    chosenDests.add(destination);
    return {
      label:clean(c.label,50)||(idx===0?'Loyal handoff':'Shadow detour'),
      consequence:clean(c.consequence,180)||(idx===0?`Close the contract cleanly at ${QUEST_LANDMARKS[destination].label}.`:`Reroute through ${QUEST_LANDMARKS[destination].label} for higher pay and hotter stakes.`),
      destination,
      trustDelta:idx===0?12:5,
      goalProgressDelta:idx===0?25:15,
      rivalAffinityDelta:idx===0?6:-10,
      creditBonus:idx===0?0:45,
    };
  });
  return normalizeMission({
    title,
    storyline,
    objectives,
    choices,
    sponsorNpcId:x.sponsorNpcId,
    rivalNpcId:x.rivalNpcId,
    twist:x.twist,
    arcId:x.arcId,
    arcTitle:x.arcTitle,
    arcPart:x.arcPart,
  },input,source,model);
}
export function fallbackMission(input:MissionRequest,random=Math.random):MissionDraft {
  const historyText=input.history.join(' ').toLowerCase();
  const freshIds=LANDMARK_IDS.filter(id=>!historyText.includes(QUEST_LANDMARKS[id].label.toLowerCase()));
  const pool=freshIds.length>=7?freshIds:[...LANDMARK_IDS];
  const ids=[...pool];
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  for(const id of LANDMARK_IDS)if(!ids.includes(id))ids.push(id);
  const places=requiredActions(input.category,input.difficulty);
  const sponsor=input.arcContext?.sponsorNpcId??CATEGORY_SPONSOR[input.category].sponsor;
  const sponsorName=NPC_PROFILES[sponsor].shortName;
  const weatherHook=input.weather==='Heavy Neon Rain'?'through slick rain-soaked neon corridors':input.weather==='Heatwave'?'under the sweltering Hack City heat haze':'beneath crisp midnight neon';
  const templates:Record<Category,Array<{title:(l:string)=>string;plot:string}>>={
    Racing:[
      {title:l=>`Midnight Apex: ${l} Circuit`,plot:`${sponsorName} backed an underground sprint ${weatherHook}. Hit every road gate before the timer hits zero.`},
      {title:l=>`Turbo Drift: ${l} Run`,plot:`${sponsorName} bet big on a clean high-speed sweep ${weatherHook}. Keep your wheels on asphalt through each gate.`},
    ],
    Delivery:[
      {title:l=>`Black-Box Courier: ${l}`,plot:`${sponsorName} needs a sealed parcel moved silently ${weatherHook} before rival runners intercept it.`},
      {title:l=>`Neon Express: ${l} Drop`,plot:`${sponsorName} lined up an urgent courier chain ${weatherHook}. Pick up the package and close every drop.`},
    ],
    Exploration:[
      {title:l=>`Night Lens: ${l} Trail`,plot:`${sponsorName} mapped neon vantage points ${weatherHook}. Reach each landmark to capture the city pulse.`},
      {title:l=>`District Pulse: ${l} Recon`,plot:`${sponsorName} picked up street rumors across Hack City ${weatherHook}. Sweep each landmark in order.`},
    ],
    Rescue:[
      {title:l=>`Code Blue: ${l} Relief`,plot:`${sponsorName} flagged stranded locals ${weatherHook}. Pick up the emergency med-pack and deliver relief fast.`},
      {title:l=>`Safe Harbor: ${l} Extraction`,plot:`${sponsorName} needs an emergency supply token moved ${weatherHook} to safe pickup stations.`},
    ],
    'Treasure Hunt':[
      {title:l=>`Cipher Cache: ${l} Clues`,plot:`${sponsorName} spotted glowing dead-drop shards ${weatherHook}. Gather every encrypted fragment to unlock the stash.`},
      {title:l=>`Phantom Vault: ${l} Trail`,plot:`${sponsorName} decoded old coordinates on the burner network ${weatherHook}. Collect each signal shard before rivals arrive.`},
    ],
    'Undercover Intel':[
      {title:l=>`Ghost Wire: ${l} Dossier`,plot:`${sponsorName} caught a cold informant trail ${weatherHook}. Scout the meet point, pull the encrypted drive, and hand it off.`},
      {title:l=>`Silent Signal: ${l} Sweep`,plot:`${sponsorName} suspects leaked patrol routes ${weatherHook}. Recon the hotspot, grab the burner log, and deliver it safely.`},
    ],
    'Emergency Intercept':[
      {title:l=>`Redline Intercept: ${l}`,plot:`${sponsorName} spotted a rogue runner bolting downtown ${weatherHook}. Race to the road intercept, recover the case, and secure the drop.`},
      {title:l=>`Flashpoint Chase: ${l}`,plot:`${sponsorName} flagged a transit breach ${weatherHook}. Burn rubber to intercept, seize the package, and deliver it.`},
    ],
  };
  const variantList=templates[input.category];
  const variant=variantList[Math.floor(random()*variantList.length)]??variantList[0];
  const baseTitle=variant.title(QUEST_LANDMARKS[ids[0]].label);
  const title=input.arcContext
    ?`${input.arcContext.arcTitle} — Part ${input.arcContext.nextPart}${input.arcContext.nextPart===3?' Finale':''}`
    :baseTitle;
  const arcLead=input.arcContext
    ?`Continuing "${input.arcContext.arcTitle}" after "${input.arcContext.previousOutcome.slice(0,95)}": `
    :'';
  const eventNote=input.event&&input.event!=='Quiet Night'?`${input.event} keeps the streets on edge.`:'Quiet streets give you room to pick your angle.';
  const prefNote=input.preference?` Focus: ${input.preference.slice(0,90)}.`:'';
  const twistDest=ids[places.length+1]??ids[ids.length-1];
  const result=normalizeMission({
    title,
    storyline:`${arcLead}${variant.plot} ${eventNote}${prefNote} Choose your final destination.`,
    objectives:places.map((action,i)=>({action,landmark:ids[i],description:defaultObjectiveDesc(action,ids[i])})),
    choices:[
      {label:`Back ${sponsorName} directly`,consequence:`Boost ${sponsorName}'s trust & secret goal at ${QUEST_LANDMARKS[ids[places.length-1]].label}.`,destination:ids[places.length-1],trustDelta:12,goalProgressDelta:25,rivalAffinityDelta:6,creditBonus:0},
      {label:'Shadow detour (+45 CR)',consequence:`Take the riskier payoff at ${QUEST_LANDMARKS[ids[places.length]].label} for extra credits.`,destination:ids[places.length],trustDelta:5,goalProgressDelta:15,rivalAffinityDelta:-10,creditBonus:45},
    ],
    sponsorNpcId:sponsor,
    rivalNpcId:CATEGORY_SPONSOR[input.category].rival,
    twist:{
      fromNpcId:sponsor,
      alertText:`Burner Alert from ${sponsorName}: Patrol sweep near your target! Reroute to ${QUEST_LANDMARKS[twistDest].label} for bonus cash or push through for XP!`,
      rerouteLabel:`Divert to ${QUEST_LANDMARKS[twistDest].label.split(' ')[0]}`,
      rerouteConsequence:`Swap final landmark to ${QUEST_LANDMARKS[twistDest].label} and pocket the ambush bonus.`,
      rerouteDestination:twistDest,
      pushThroughLabel:'Push Through',
    },
    arcId:input.arcContext?.arcId,
    arcTitle:input.arcContext?.arcTitle??baseTitle,
    arcPart:input.arcContext?.nextPart??1,
  },input,'offline');
  if(!result)throw Error('Invalid local mission');return result;
}
export function activeObjective(run:MissionRun):Objective|undefined {
  const step=run.objectives[run.step];
  if(!step)return undefined;
  const o=run.category==='Delivery'?{...step,roadside:true}:step;
  if(run.step===run.objectives.length-1){
    if(run.twistState==='rerouted'&&run.twist){
      const dest=run.twist.rerouteDestination;
      return {...o,landmark:dest,description:`[TWIST REROUTE] ${o.action==='drive'?'Drive through':o.action==='collect'?'Collect at':o.action==='deliver'?'Deliver to':'Reach'} ${QUEST_LANDMARKS[dest].label}. ${run.twist.rerouteConsequence}`};
    }
    if(run.choice!==undefined){
      const choice=run.choices[run.choice];
      if(choice)return {...o,landmark:choice.destination,description:`${o.action==='drive'?'Drive through':o.action==='collect'?'Collect at':o.action==='deliver'?'Deliver to':'Reach'} ${QUEST_LANDMARKS[choice.destination].label}. ${choice.consequence}`};
    }
  }
  return o;
}
export function objectiveDistance(run:MissionRun,pos:Position):number|null{
  const o=activeObjective(run);if(run.status!=='active'||!o)return null;
  const target=objectivePosition(o);
  return Math.hypot(target.x-pos.x,target.y-pos.y);
}
export function objectiveReady(run:MissionRun,pos:Position,companionId?:NpcId|null):boolean{
  const o=activeObjective(run);if(run.status!=='active'||!o)return false;
  const target=objectivePosition(o);
  const syn=getCompanionSynergy(run.category,companionId??run.companionIdAtStart);
  const radius=(o.action==='drive'?135:115)+(syn?.bonusRadius??0);
  return Math.hypot(target.x-pos.x,target.y-pos.y)<=radius && ((o.action!=='drive'&&!o.roadside)||pos.driving);
}
export function progressMission(run:MissionRun,pos:Position,interact:boolean,now:number,companionId?:NpcId|null):MissionRun {
  if(run.status!=='active')return run;
  if(!run.acceptedAt||now>=run.acceptedAt+run.timeLimit*1000)return {...run,status:'failed',finishedAt:now};
  const o=activeObjective(run);
  if(!o||!objectiveReady(run,pos,companionId)||((o.action==='collect'||o.action==='deliver')&&!interact))return run;
  const step=run.step+1;
  if(step>=run.objectives.length){
    return {...run,step,status:'completed',finishedAt:now};
  }
  const shouldTriggerTwist=(!run.twistState||run.twistState==='idle')&&step===Math.max(1,Math.floor(run.objectives.length/2))&&Boolean(run.twist);
  return {...run,step,...(shouldTriggerTwist?{twistState:'pending' as const}:{})};
}
export function computeMissionSettlement(
  run:MissionRun,
  ctx:{companionId?:NpcId|null;weather:string;wantedLevel:number;now:number}
):MissionSettlement {
  const chosen=run.choices[run.choice??0]??run.choices[0];
  const syn=getCompanionSynergy(run.category,ctx.companionId??run.companionIdAtStart);
  const activeMods=run.modifiers??[];
  const violated=new Set<MissionModifierId>(run.violatedModifiers??[]);
  if(activeMods.includes('zero_heat')&&ctx.wantedLevel>0)violated.add('zero_heat');
  if(activeMods.includes('rain_sprint')&&ctx.weather!=='Heavy Neon Rain')violated.add('rain_sprint');
  const elapsedSec=run.acceptedAt?(ctx.now-run.acceptedAt)/1000:run.timeLimit;
  if(activeMods.includes('speed_demon')&&elapsedSec>run.timeLimit*.6)violated.add('speed_demon');
  const earnedModifiers=activeMods.filter(m=>!violated.has(m));
  const failedModifiers=activeMods.filter(m=>violated.has(m));

  let creditMult=1+(syn?.creditMult??0);
  let xpMult=1+(syn?.xpMult??0);
  for(const m of earnedModifiers){
    creditMult+=MISSION_MODIFIERS[m].creditMult;
    xpMult+=MISSION_MODIFIERS[m].xpMult;
  }
  const choiceCreditBonus=chosen?.creditBonus??0;
  const twistCreditBonus=run.twistState==='rerouted'?run.twist.rerouteCreditBonus:0;
  const twistXpBonus=run.twistState==='pushed'?run.twist.pushThroughXpBonus:0;
  const arcFinaleBonus=run.arcPart===3;
  const credits=Math.round(run.credits*creditMult)+choiceCreditBonus+twistCreditBonus+(arcFinaleBonus?150:0);
  const xp=Math.round(run.xp*xpMult)+twistXpBonus+(arcFinaleBonus?120:0);
  const reputationDelta=6+(earnedModifiers.length*2)+(arcFinaleBonus?10:0);
  const twistBonusLabel=run.twistState==='rerouted'
    ?`Twist Reroute (+${twistCreditBonus} CR)`
    :run.twistState==='pushed'
      ?`Pushed Through (+${twistXpBonus} XP)`
      :null;
  const outcomeSummary=`Chose "${chosen?.label??'Direct route'}"${run.twistState==='rerouted'?' and took the Burner Phone reroute':run.twistState==='pushed'?' and pushed through the ambush':''} for ${NPC_PROFILES[run.sponsorNpcId].shortName}.`;
  return {
    credits,
    xp,
    reputationDelta,
    sponsorNpcId:run.sponsorNpcId,
    rivalNpcId:run.rivalNpcId,
    trustDelta:chosen?.trustDelta??10,
    goalProgressDelta:chosen?.goalProgressDelta??20,
    rivalAffinityDelta:chosen?.rivalAffinityDelta??0,
    synergy:syn,
    earnedModifiers,
    failedModifiers,
    arcFinaleBonus,
    twistBonusLabel,
    outcomeSummary,
  };
}
