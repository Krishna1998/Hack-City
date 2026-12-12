import { useCallback, useEffect, useRef, useState } from 'react';
import { activeObjective, fallbackDecision, fallbackMission, normalizeDecision, normalizeMission, objectivePosition, objectiveReady, progressMission, type Category, type Difficulty, type DirectorContext, type Incident, type IncidentKind, type MissionRun, type Position, type PoliceDecision, type Strategy, type WorldCommand } from '../game/hackathon';

const KEY='hack_city_hackathon_director_v1';
type Board={incidents:Incident[];missions:MissionRun[];xp:number;scoreRecords:{score:number;completed:number;date:number}[]};
const fresh=():Board=>({incidents:[],missions:[],xp:0,scoreRecords:[]});
function load():Board{
  try{
    const v=JSON.parse(localStorage.getItem(KEY)||'null') as Board|null;
    if(v&&Array.isArray(v.incidents)&&Array.isArray(v.missions)&&Number.isFinite(v.xp)&&Array.isArray(v.scoreRecords))return {...v,incidents:v.incidents.slice(-40),missions:v.missions.slice(-40),scoreRecords:v.scoreRecords.slice(-10)};
  }catch{/* no local storage */}
  return fresh();
}
async function post(path:string,body:unknown){
  const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),30000);
  try{
    const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctrl.signal});
    if(!response.ok)throw new Error('Director unavailable');
    return await response.json();
  }finally{clearTimeout(t)}
}
const id=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function useHackathonDirector(options:{
  context:()=>DirectorContext;
  applyDecision:(incident:Incident,heatEpoch:number)=>void;
  award:(credits:number,title:string)=>void;
  notify:(text:string)=>void;
  wantedLevel:number;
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
  const lastAppliedTime=useRef(0);
  const missionBusy=useRef(false),lastIncident=useRef(new Map<string,number>());
  const update=useCallback((fn:(s:Board)=>Board)=>{
    const next=fn(boardRef.current);if(next===boardRef.current)return;
    boardRef.current=next;setBoard(next);
    try{localStorage.setItem(KEY,JSON.stringify(next))}catch{/* storage quota; in-session state remains */}
  },[]);
  useEffect(()=>{
    if(options.wantedLevel<previousHeat.current||options.locked)heatEpoch.current++;
    if(options.wantedLevel===0||options.locked)setActiveStrategy(undefined);
    previousHeat.current=options.wantedLevel;
  },[options.wantedLevel,options.locked]);
  const context=useCallback(()=>{
    const s=boardRef.current,base=opt.current.context();
    return {...base,history:[...base.history,...s.incidents.slice(-4).map(i=>`${i.kind}: ${i.description} (${i.severity})`),...s.missions.filter(m=>m.status==='completed'||m.status==='failed').slice(-4).map(m=>`${m.status}: ${m.category} / ${m.title}`)].slice(-8)};
  },[]);
  const report=useCallback(async(kind:IncidentKind,description:string)=>{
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
      decision=normalizeDecision(result,input)??fallbackDecision(input);
      if(normalizeDecision(result,input)&&result.source==='gemini'){source='gemini';model=typeof result.model==='string'?result.model:undefined}
    }catch{decision=fallbackDecision(input)}
    if(token!==session.current)return;
    const incident:Incident={...input,...decision,id:id(),createdAt:now,source,model};
    update(s=>({...s,incidents:[...s.incidents,incident].sort((a,b)=>a.createdAt-b.createdAt).slice(-40)}));
    if(epoch===heatEpoch.current&&!opt.current.locked&&now>=lastAppliedTime.current){lastAppliedTime.current=now;if(kind!=='city_event')setActiveStrategy(incident.strategy);opt.current.applyDecision(incident,epoch);}
    setPending(n=>Math.max(0,n-1));
  },[context,update]);
  const generate=useCallback(async(category:Category,difficulty:Difficulty,preference:string)=>{
    if(missionBusy.current||boardRef.current.missions.some(m=>m.status==='active'))return;
    missionBusy.current=true;setBusy(true);const token=session.current;
    const input={...context(),category,difficulty,preference:preference.slice(0,200)};
    let draft;
    try{const raw=await post('/api/director/mission',input);draft=normalizeMission(raw,input,raw.source==='gemini'?'gemini':'offline',raw.model)??fallbackMission(input)}
    catch{draft=fallbackMission(input)}
    if(token!==session.current)return;
    const mission:MissionRun={...draft,id:id(),status:'offered',step:0};
    update(s=>({...s,missions:[...s.missions.map(m=>m.status==='offered'?{...m,status:'rejected' as const,finishedAt:Date.now()}:m),mission].slice(-40)}));
    missionBusy.current=false;setBusy(false);
  },[context,update]);
  const accept=useCallback((id:string,choice:number)=>{
    if(opt.current.locked||boardRef.current.missions.some(m=>m.status==='active')||![0,1].includes(choice))return;
    update(s=>({...s,missions:s.missions.map(m=>m.id===id&&m.status==='offered'?{...m,chosenAt:Date.now(),acceptedAt:Date.now(),choice,status:'active'}:m)}));
  },[update]);
  const reject=useCallback((id:string)=>update(s=>({...s,missions:s.missions.map(m=>m.id===id&&m.status==='offered'?{...m,status:'rejected',finishedAt:Date.now()}:m)})),[update]);
  const abandon=useCallback(()=>update(s=>({...s,missions:s.missions.map(m=>m.status==='active'?{...m,status:'failed',finishedAt:Date.now()}:m)})),[update]);
  const advance=useCallback((interact=false)=>{
    const p=posRef.current;if(!p||opt.current.locked)return false;
    const run=boardRef.current.missions.find(m=>m.status==='active');if(!run)return false;
    const next=progressMission(run,p,interact,Date.now());if(next===run)return false;
    update(s=>({...s,missions:s.missions.map(m=>m.id===next.id?next:m),xp:s.xp+(next.status==='completed'?next.xp:0)}));
    if(next.status==='completed'){opt.current.award(next.credits,next.title);opt.current.notify(`AI mission completed: ${next.title} · +${next.xp} XP`)}
    else if(next.status==='failed')opt.current.notify('AI mission expired.');
    else opt.current.notify(`Objective ${next.step}/${next.objectives.length} completed.`);
    return true;
  },[update]);
  const onPosition=useCallback((pos:Position)=>{
    posRef.current=pos;const now=Date.now();
    if(now-lastPositionPublish.current>=500){lastPositionPublish.current=now;setPosition(old=>old&&old.driving===pos.driving&&Math.hypot(old.x-pos.x,old.y-pos.y)<1?old:pos);advance(false)}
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
    if(objective.action==='drive'){opt.current.notify('Drive to the marked checkpoint using the road.');return}
    issue('navigate',objectivePosition(objective));
  },[issue]);
  const reset=useCallback(()=>{
    session.current++;setActiveStrategy(undefined);missionBusy.current=false;setBusy(false);setPending(0);lastIncident.current.clear();lastAppliedTime.current=0;heatEpoch.current++;
    update(s=>({ ...fresh(),scoreRecords:[...s.scoreRecords,{score:s.xp,completed:s.missions.filter(m=>m.status==='completed').length,date:Date.now()}].filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,10)}));
  },[update]);
  const active=board.missions.find(m=>m.status==='active'),offer=[...board.missions].reverse().find(m=>m.status==='offered');
  const objective=active&&activeObjective(active);
  const target=objective&&objectivePosition(objective);
  const latest=[...board.incidents].reverse().find(i=>i.kind!=='city_event');
  return {board,position,onPosition,command,issue,report,generate,accept,reject,abandon,advance,navigate,reset,active,offer,objective,target,latest,activeStrategy,busy,pending,ready:Boolean(active&&position&&objectiveReady(active,position)),autoEvents,setAutoEvents};
}
