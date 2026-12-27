import { normalizePoliceBranding, normalizePoliceBrandingText } from '../utils/policeBranding';
import { isPoliceCollisionIncident } from '../game/drivingRules';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  activeObjective,
  computeMissionSettlement,
  fallbackDecision,
  fallbackMission,
  getCompanionSynergy,
  normalizeDecision,
  objectiveDistance,
  objectivePosition,
  objectiveReady,
  progressMission,
  recommendMissionSpec,
  repairMissionDraft,
  type ArcContext,
  type Category,
  type Difficulty,
  type DirectorContext,
  type Incident,
  type IncidentKind,
  type MissionModifierId,
  type MissionRun,
  type MissionSettlement,
  type Position,
  type PoliceDecision,
  type Strategy,
  type WorldCommand,
} from '../game/hackathon';
import { QUEST_LANDMARKS } from '../data/npcs';
import { buildApiUrl } from '../utils/backendUrl';
import type { NpcId } from '../types/simulation';

const KEY='hack_city_hackathon_director_v1';
type Board={incidents:Incident[];missions:MissionRun[];xp:number;scoreRecords:{score:number;completed:number;date:number}[]};
const fresh=():Board=>({incidents:[],missions:[],xp:0,scoreRecords:[]});
function load():Board{
  try{
    const v=JSON.parse(normalizePoliceBrandingText(localStorage.getItem(KEY)||'null')) as Board|null;
    if(v&&Array.isArray(v.incidents)&&Array.isArray(v.missions)&&Number.isFinite(v.xp)&&Array.isArray(v.scoreRecords)){
      const now=Date.now();
      const missions=v.missions.slice(-40).map(m=>
        m.status==='active'&&(!m.acceptedAt||now>=m.acceptedAt+m.timeLimit*1000)
          ?{...m,status:'failed' as const,finishedAt:now}
          :m
      );
      return {...v,incidents:v.incidents.filter(i=>isPoliceCollisionIncident(i.kind)).slice(-40),missions,scoreRecords:v.scoreRecords.slice(-10)};
    }
  }catch{/* no local storage */}
  return fresh();
}
async function post(path:string,body:unknown){
  const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),25000);
  try{
    const response=await fetch(buildApiUrl(path),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctrl.signal});
    if(!response.ok)throw new Error('Director unavailable');
    return normalizePoliceBranding(await response.json());
  }finally{clearTimeout(t)}
}
const id=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function useHackathonDirector(options:{
  context:()=>DirectorContext;
  applyDecision:(incident:Incident,heatEpoch:number)=>void;
  onCompleteMission:(run:MissionRun,settlement:MissionSettlement)=>void;
  onTwistAlert?:(run:MissionRun)=>void;
  notify:(text:string)=>void;
  wantedLevel:number;
  activeCompanionId:NpcId|null;
  locked:boolean;
}){
  const opt=useRef(options);opt.current=options;
  const [board,setBoard]=useState(load);const boardRef=useRef(board);
  const [position,setPosition]=useState<Position|null>(null);const posRef=useRef<Position|null>(null);
  const [command,setCommand]=useState<WorldCommand|null>(null);const commandId=useRef(0);
  const [busy,setBusy]=useState(false),[pending,setPending]=useState(0);
  const [autoEvents,setAutoEvents]=useState(true);
  const [activeStrategy,setActiveStrategy]=useState<Strategy>();
  const lastPositionPublish=useRef(0),session=useRef(0),heatEpoch=useRef(0),previousHeat=useRef(options.wantedLevel);
  const lastAppliedTime=useRef(0),lastReadyHintKey=useRef('');
  const missionBusy=useRef(false),lastIncident=useRef(new Map<string,number>());
  const update=useCallback((fn:(s:Board)=>Board)=>{
    const next=fn(boardRef.current);if(next===boardRef.current)return;
    boardRef.current=next;setBoard(next);
    try{localStorage.setItem(KEY,JSON.stringify(next))}catch{/* storage quota; in-session state remains */}
  },[]);
  const violateModifier=useCallback((mod:MissionModifierId,reason:string)=>{
    const run=boardRef.current.missions.find(m=>m.status==='active');
    if(!run||!run.modifiers?.includes(mod)||run.violatedModifiers?.includes(mod))return;
    update(s=>({
      ...s,
      missions:s.missions.map(m=>m.id===run.id?{...m,violatedModifiers:[...(m.violatedModifiers??[]),mod]}:m),
    }));
    opt.current.notify(`Modifier broken: ${reason}`);
  },[update]);
  useEffect(()=>{
    if(options.wantedLevel<previousHeat.current||options.locked)heatEpoch.current++;
    if(options.wantedLevel===0||options.locked)setActiveStrategy(undefined);
    if(options.wantedLevel>0){
      violateModifier('zero_heat','Ghost Protocol (Wanted Star gained)');
    }
    previousHeat.current=options.wantedLevel;
  },[options.wantedLevel,options.locked,violateModifier]);
  const context=useCallback(()=>{
    const s=boardRef.current,base=opt.current.context();
    return {...base,history:[...base.history,...s.incidents.slice(-4).map(i=>`${i.kind}: ${i.description} (${i.severity})`),...s.missions.filter(m=>m.status==='completed'||m.status==='failed').slice(-4).map(m=>`${m.status}: ${m.category} / ${m.title}`)].slice(-8)};
  },[]);
  const report=useCallback(async(kind:IncidentKind,description:string)=>{
    if(kind==='crash'){
      violateModifier('no_crash','Clean Chassis (Vehicle crash detected)');
      return; // Vehicle damage is not a police case.
    }
    if (kind !== 'city_event' && !isPoliceCollisionIncident(kind)) return;
    const position=posRef.current;if(!position)return;
    const now=Date.now(),previous=lastIncident.current.get(kind)||0;
    if(now-previous<(kind==='city_event'?20000:kind==='speeding'?18000:2500))return;
    lastIncident.current.set(kind,now);
    const token=session.current,epoch=heatEpoch.current;
    const input={...context(),kind,description:description.slice(0,240),position:{...position}};
    setPending(n=>n+1);
    let decision:PoliceDecision,source:Incident['source']='offline',model:string|undefined;
    try{
      const result=await post('/api/director/incident',input);
      const valid=normalizeDecision(result,input);
      decision=valid??fallbackDecision(input);
      if(valid&&result.source==='gemini'){source='gemini';model=typeof result.model==='string'?result.model:undefined}
    }catch{decision=fallbackDecision(input)}
    if(token!==session.current)return;
    const incident:Incident={...input,...decision,id:id(),createdAt:now,source,model};
    if (isPoliceCollisionIncident(kind)) update(s=>({...s,incidents:[...s.incidents,incident].sort((a,b)=>a.createdAt-b.createdAt).slice(-40)}));
    if(epoch===heatEpoch.current&&!opt.current.locked&&now>=lastAppliedTime.current){lastAppliedTime.current=now;if(kind!=='city_event')setActiveStrategy(incident.strategy);opt.current.applyDecision(incident,epoch);}
    setPending(n=>Math.max(0,n-1));
  },[context,update,violateModifier]);
  const generate=useCallback(async(category:Category,difficulty:Difficulty,preference:string,arcContext?:ArcContext)=>{
    if(missionBusy.current||boardRef.current.missions.some(m=>m.status==='active'))return null;
    missionBusy.current=true;setBusy(true);const token=session.current;
    const input={...context(),category,difficulty,preference:preference.slice(0,200),...(arcContext?{arcContext}:{})};
    let draft;
    try{
      const raw=await post('/api/director/mission',input);
      draft=repairMissionDraft(raw,input,raw.source==='gemini'?'gemini':'offline',raw.model)??fallbackMission(input);
    }catch{
      draft=fallbackMission(input);
    }
    if(token!==session.current){missionBusy.current=false;setBusy(false);return null;}
    const mission:MissionRun={...draft,id:id(),status:'offered',step:0,twistState:'idle'};
    update(s=>({...s,missions:[...s.missions.map(m=>m.status==='offered'?{...m,status:'rejected' as const,finishedAt:Date.now()}:m),mission].slice(-40)}));
    missionBusy.current=false;setBusy(false);
    return mission;
  },[context,update]);
  const generateSmart=useCallback(async()=>{
    const spec=recommendMissionSpec(context());
    const created=await generate(spec.category,spec.difficulty,spec.preference);
    if(created){
      opt.current.notify(`New ${created.category} contract ready: "${created.title}"`);
    }
    return created;
  },[context,generate]);
  const continuableArc=(() => {
    const completed=board.missions.filter(m=>m.status==='completed'&&m.arcId&&(m.arcPart===1||m.arcPart===2));
    for(let i=completed.length-1;i>=0;i--){
      const m=completed[i];
      const nextPart=(m.arcPart+1) as 2|3;
      const alreadyExists=board.missions.some(other=>other.arcId===m.arcId&&other.arcPart>=nextPart&&(other.status==='completed'||other.status==='active'||other.status==='offered'));
      if(!alreadyExists){
        return {
          arcId:m.arcId,
          arcTitle:m.arcTitle||m.title,
          nextPart,
          sponsorNpcId:m.sponsorNpcId,
          category:m.category,
          difficulty:(nextPart===3?'Hard':m.difficulty==='Easy'?'Medium':'Hard') as Difficulty,
          previousTitle:m.title,
          previousOutcome:m.outcomeSummary||`Completed "${m.title}".`,
        };
      }
    }
    return null;
  })();
  const generateArcSequel=useCallback(async()=>{
    if(!continuableArc)return null;
    const arcContext:ArcContext={
      arcId:continuableArc.arcId,
      arcTitle:continuableArc.arcTitle,
      nextPart:continuableArc.nextPart,
      sponsorNpcId:continuableArc.sponsorNpcId,
      previousTitle:continuableArc.previousTitle,
      previousOutcome:continuableArc.previousOutcome,
    };
    const created=await generate(continuableArc.category,continuableArc.difficulty,`Sequel Part ${continuableArc.nextPart} of "${continuableArc.arcTitle}"`,arcContext);
    if(created){
      opt.current.notify(`Story Arc Part ${created.arcPart}/3 ready: "${created.title}"`);
    }
    return created;
  },[continuableArc,generate]);
  const accept=useCallback((missionId:string,choice:number,modifiers:MissionModifierId[]=[])=>{
    if(opt.current.locked||boardRef.current.missions.some(m=>m.status==='active')||![0,1].includes(choice))return;
    lastReadyHintKey.current='';
    const comp=opt.current.activeCompanionId;
    const initialViolated:MissionModifierId[]=[];
    if(modifiers.includes('zero_heat')&&opt.current.wantedLevel>0)initialViolated.push('zero_heat');
    update(s=>({
      ...s,
      missions:s.missions.map(m=>{
        if(m.id!==missionId||m.status!=='offered')return m;
        const syn=getCompanionSynergy(m.category,comp);
        return {
          ...m,
          acceptedAt:Date.now(),
          choice,
          status:'active',
          timeLimit:m.timeLimit+(syn?.bonusTimeSeconds??0),
          modifiers,
          violatedModifiers:initialViolated,
          companionIdAtStart:comp,
          twistState:'idle',
        };
      }),
    }));
  },[update]);
  const resolveTwist=useCallback((decision:'reroute'|'push')=>{
    const run=boardRef.current.missions.find(m=>m.status==='active'&&m.twistState==='pending');
    if(!run||!run.twist)return;
    const nextState=decision==='reroute'?'rerouted':'pushed';
    update(s=>({
      ...s,
      missions:s.missions.map(m=>m.id===run.id?{...m,twistState:nextState}:m),
    }));
    if(decision==='reroute'){
      const destLabel=QUEST_LANDMARKS[run.twist.rerouteDestination].label;
      opt.current.notify(`Rerouted! Final target moved to ${destLabel} (+${run.twist.rerouteCreditBonus} CR bonus).`);
    }else{
      opt.current.notify(`Pushing through! Original drop locked (+${run.twist.pushThroughXpBonus} XP bonus).`);
    }
  },[update]);
  const reject=useCallback((missionId:string)=>update(s=>({...s,missions:s.missions.map(m=>m.id===missionId&&m.status==='offered'?{...m,status:'rejected',finishedAt:Date.now()}:m)})),[update]);
  const abandon=useCallback(()=>update(s=>({...s,missions:s.missions.map(m=>m.status==='active'?{...m,status:'failed',finishedAt:Date.now()}:m)})),[update]);
  const advance=useCallback((interact=false)=>{
    const p=posRef.current;if(!p||opt.current.locked)return false;
    const run=boardRef.current.missions.find(m=>m.status==='active');if(!run)return false;
    const comp=opt.current.activeCompanionId;
    const now=Date.now();
    const next=progressMission(run,p,interact,now,comp);
    if(next===run){
      if(!interact){
        const o=activeObjective(run);
        if(o&&(o.action==='collect'||o.action==='deliver')&&objectiveReady(run,p,comp)){
          const key=`${run.id}:${run.step}`;
          if(lastReadyHintKey.current!==key){
            lastReadyHintKey.current=key;
            opt.current.notify(`In range! Press E or click ${o.action==='collect'?'Collect':'Deliver'}.`);
          }
        }
      }
      return false;
    }
    lastReadyHintKey.current='';
    if(next.status==='completed'){
      const ctx=opt.current.context();
      const settlement=computeMissionSettlement(next,{
        companionId:comp,
        weather:ctx.weather,
        wantedLevel:opt.current.wantedLevel,
        now,
      });
      const settledRun:MissionRun={
        ...next,
        earnedCredits:settlement.credits,
        earnedXp:settlement.xp,
        outcomeSummary:settlement.outcomeSummary,
      };
      update(s=>({...s,missions:s.missions.map(m=>m.id===next.id?settledRun:m),xp:s.xp+settlement.xp}));
      opt.current.onCompleteMission(settledRun,settlement);
      const extras=[
        settlement.synergy?settlement.synergy.title:null,
        settlement.earnedModifiers.length?`${settlement.earnedModifiers.length} modifier${settlement.earnedModifiers.length>1?'s':''}`:null,
        settlement.twistBonusLabel,
        settlement.arcFinaleBonus?'Arc Finale Bonus':null,
      ].filter(Boolean).join(' · ');
      opt.current.notify(`Mission Complete: ${next.title} · +${settlement.credits} CR · +${settlement.xp} XP${extras?` (${extras})`:''}`);
      return true;
    }
    update(s=>({...s,missions:s.missions.map(m=>m.id===next.id?next:m)}));
    if(next.status==='failed'){
      opt.current.notify('AI mission expired.');
    }else if(next.twistState==='pending'&&run.twistState!=='pending'){
      opt.current.onTwistAlert?.(next);
      opt.current.notify(`Burner Alert! Mid-mission twist received—choose Reroute or Push Through!`);
    }else{
      opt.current.notify(`Objective ${next.step}/${next.objectives.length} completed!`);
    }
    return true;
  },[update]);
  const onPosition=useCallback((pos:Position)=>{
    posRef.current=pos;
    // Check mission progress on EVERY position sample so fast driving never tunnels past a road checkpoint.
    if(boardRef.current.missions.some(m=>m.status==='active'))advance(false);
    const now=Date.now();
    if(now-lastPositionPublish.current>=350){lastPositionPublish.current=now;setPosition(old=>old&&old.driving===pos.driving&&Math.hypot(old.x-pos.x,old.y-pos.y)<1?old:pos)}
  },[advance]);
  useEffect(()=>{
    const timer=setInterval(()=>advance(false),1000);return()=>clearInterval(timer);
  },[advance]);
  useEffect(()=>{
    if(!autoEvents)return;
    const timer=setInterval(()=>{if(!opt.current.locked)void report('city_event','A new city event unfolds based on recent player activity.')},150000);
    return()=>clearInterval(timer);
  },[autoEvents,report]);
  const issue=useCallback((action:WorldCommand['action'],target?:WorldCommand['target'])=>setCommand({action,target,id:++commandId.current}),[]);
  const navigate=useCallback(()=>{
    const run=boardRef.current.missions.find(m=>m.status==='active');const objective=run&&activeObjective(run);
    if(!objective)return;
    if(objective.action==='drive'||objective.roadside){opt.current.notify('Follow the violet 3D beacon by car or bike to pass the checkpoint.');return}
    issue('navigate',objectivePosition(objective));
  },[issue]);
  const reset=useCallback(()=>{
    session.current++;setActiveStrategy(undefined);missionBusy.current=false;setBusy(false);setPending(0);lastIncident.current.clear();lastAppliedTime.current=0;lastReadyHintKey.current='';heatEpoch.current++;
    update(s=>({ ...fresh(),scoreRecords:[...s.scoreRecords,{score:s.xp,completed:s.missions.filter(m=>m.status==='completed').length,date:Date.now()}].filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,10)}));
  },[update]);
  const active=board.missions.find(m=>m.status==='active'),offer=[...board.missions].reverse().find(m=>m.status==='offered');
  const objective=active&&activeObjective(active);
  const target=objective&&objectivePosition(objective);
  const distanceMeters=active&&position?(() => {const d=objectiveDistance(active,position);return d===null?null:Math.round(d/10);})():null;
  const latest=[...board.incidents].reverse().find(i=>i.kind!=='city_event');
  const activeSynergy=(active||offer)?getCompanionSynergy((active??offer)!.category,options.activeCompanionId):null;
  const pendingTwist=active?.twistState==='pending'?active:null;
  return {
    board,
    position,
    onPosition,
    command,
    issue,
    report,
    generate,
    generateSmart,
    generateArcSequel,
    continuableArc,
    accept,
    resolveTwist,
    pendingTwist,
    activeSynergy,
    reject,
    abandon,
    advance,
    navigate,
    reset,
    active,
    offer,
    objective,
    target,
    distanceMeters,
    latest,
    activeStrategy,
    busy,
    pending,
    ready:Boolean(active&&position&&objectiveReady(active,position,options.activeCompanionId)),
    autoEvents,
    setAutoEvents,
  };
}
