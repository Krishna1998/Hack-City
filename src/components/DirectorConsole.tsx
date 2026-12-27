import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, ChevronRight, Flame, GitBranch, Mic, Radio, ShieldAlert, Smartphone, Sparkles, Target, Trophy, Users, Volume2, X, Zap } from 'lucide-react';
import { BUILDINGS, ROAD_RECTS, WORLD_WIDTH, WORLD_HEIGHT, WATER_RECT, PIER_RECT, EAST_PIER_RECT } from '../game/cityLayout';
import { NPC_PROFILES, QUEST_LANDMARKS } from '../data/npcs';
import {
  CATEGORIES,
  DIFFICULTIES,
  MISSION_MODIFIERS,
  MISSION_MODIFIER_IDS,
  activeObjective,
  objectivePosition,
  type Category,
  type Difficulty,
  type Incident,
  type MissionModifierId,
  type MissionRun,
} from '../game/hackathon';
import type { useHackathonDirector } from '../hooks/useHackathonDirector';
import type { PlayerState } from '../types/simulation';
type Director=ReturnType<typeof useHackathonDirector>;
export type ConsoleTab='police'|'missions'|'records';
const btn='rounded-lg border border-slate-600/65 px-3 py-2 text-sm font-semibold hover:bg-slate-700/50 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed';
const accent=btn+' border-cyan-400/50 bg-cyan-500/15 text-cyan-100';
const panel='rounded-xl border border-slate-700/65 bg-[#2C2421] p-3 sm:p-4';
const source=(s:'gemini'|'offline')=>s==='gemini'?'Gemini AI':'Offline fallback';
const time=(seconds:number)=>`${Math.floor(Math.max(0,seconds)/60)}:${String(Math.max(0,seconds)%60).padStart(2,'0')}`;
function SourceBadge({origin,model}:{origin:'gemini'|'offline';model?:string}){
  return <span title={model} className={'text-[10px] font-semibold px-2 py-0.5 rounded-full border '+(origin==='gemini'?'border-emerald-400/50 text-emerald-200':'border-amber-400/50 text-amber-200')}>{source(origin)}</span>;
}
function CityMap({director,run,selected,onSelect}:{director:Director;run?:MissionRun;selected?:string;onSelect?:(id:string)=>void}){
  const points=run?.objectives.map((o,i)=>{
    if(i===run.objectives.length-1){
      if(run.twistState==='rerouted'&&run.twist)return objectivePosition({...o,landmark:run.twist.rerouteDestination});
      if(run.choice!==undefined&&run.choices[run.choice])return objectivePosition({...o,landmark:run.choices[run.choice].destination});
    }
    return objectivePosition(o);
  })??[];
  return <div className="rounded-xl border border-slate-700 bg-[#1A1815] overflow-hidden">
    <svg role="img" aria-label="City map with player, incident markers and ordered mission checkpoints" viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} className="w-full max-h-[360px]">
      <rect width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="#13172a"/>
      <rect x={0} y={WATER_RECT.y} width={WORLD_WIDTH} height={WATER_RECT.h} fill="#0d343f"/>
      {[PIER_RECT,EAST_PIER_RECT].map((p,i)=><rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill="#53616c"/>)}
      {ROAD_RECTS.map((p,i)=><rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill="#31394d"/>)}
      {BUILDINGS.map(b=><rect key={b.id} x={b.x} y={b.y} width={b.w} height={b.h} fill="#252444" stroke="#595578" strokeWidth={9}/>)}
      {points.length>1&&<polyline points={points.map(p=>`${p.x},${p.y}`).join(' ')} stroke="#a78bfa" strokeWidth={14} fill="none" strokeDasharray="35 20"/>}
      {points.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r={56} fill={i<(run?.step??0)?'#10b981':i===(run?.step??0)?'#8b5cf6':'#3a345f'} stroke="#ddd6fe" strokeWidth={8}/><text x={p.x} y={p.y+21} textAnchor="middle" fill="white" fontSize={63} fontWeight="700">{i+1}</text></g>)}
      {!run&&director.board.incidents.slice(-15).map(i=><g key={i.id} role="button" tabIndex={0} aria-label={i.description} onClick={()=>onSelect?.(i.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect?.(i.id)}}}><circle cx={i.position.x} cy={i.position.y} r={selected===i.id?82:47} fill={i.severity>=3?'#f43f5e':'#f59e0b'} fillOpacity={.85} stroke="white" strokeWidth={selected===i.id?13:5}/><title>{i.description}</title></g>)}
      {director.position&&<g><circle cx={director.position.x} cy={director.position.y} r={44} fill="#22d3ee" stroke="white" strokeWidth={10}/><title>Player</title></g>}
    </svg>
    <div className="flex flex-wrap gap-3 px-3 py-2 text-[11px] text-slate-300 border-t border-slate-700"><span className="text-cyan-300">● Player</span>{run?<span className="text-violet-300">● Numbered objective sequence (not a road route)</span>:<><span className="text-amber-300">● Incident</span><span className="text-rose-300">● High severity</span></>}</div>
  </div>;
}
function speakRadio(i:Incident){
  if(typeof window==='undefined'||!('speechSynthesis' in window))return;
  const msg=new SpeechSynthesisUtterance(i.radio.join(' ... '));msg.rate=.94;msg.pitch=.88;window.speechSynthesis.cancel();window.speechSynthesis.speak(msg);
}
export function DirectorToolbar({director,onOpen,player}:{director:Director;onOpen:(tab:ConsoleTab)=>void;player:PlayerState}){
  const mission=director.active, o=director.objective, twistRun=director.pendingTwist;
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{
    if(!mission)return;
    const t=setInterval(()=>setNow(Date.now()),1000);
    return()=>clearInterval(t);
  },[mission?.id]);
  if(!mission&&!twistRun)return null;
  const remaining=mission?.acceptedAt?Math.max(0,Math.ceil((mission.acceptedAt+mission.timeLimit*1000-now)/1000)):0;
  const needsCar=(o?.action==='drive'||o?.roadside)&&!director.position?.driving;
  return <div className="shrink-0 bg-[#2B221F] border-b border-white/10 text-xs">
    {mission&&o&&<div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5">
      <div className="flex items-center gap-2 min-w-0 text-slate-100">
        <Target size={13} className="text-violet-300 shrink-0"/>
        {mission.arcPart>1&&<span className="text-amber-300 text-[11px] font-mono shrink-0">Pt {mission.arcPart}/3</span>}
        <button onClick={()=>onOpen('missions')} className="hover:text-cyan-300 font-medium truncate">
          {o.roadside&&(mission.step?'Parcel on board · ':'Load parcel · ')}{mission.step+1}/{mission.objectives.length} · {QUEST_LANDMARKS[o.landmark].label}
          {director.distanceMeters!==null&&<span className="text-cyan-300 ml-1 tabular-nums">({director.distanceMeters}m)</span>}
        </button>
        {director.activeSynergy&&<span className="hidden sm:inline-flex items-center gap-1 text-emerald-300 text-[11px]"><Zap size={11}/> {director.activeSynergy.title}</span>}
        {needsCar&&<span className="text-amber-300 font-medium shrink-0">· Car or bike required</span>}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span className={'tabular-nums font-mono px-1.5 py-0.5 rounded bg-white/5 '+(remaining<=45?'text-rose-300':'text-slate-300')}>{time(remaining)}</span>
        {o.action!=='drive'&&!o.roadside&&<button onClick={director.navigate} className="rounded-md bg-white/8 hover:bg-white/15 px-2 py-0.5 text-xs text-slate-200 transition-colors">Navigate</button>}
        {(o.action==='collect'||o.action==='deliver')&&<button onClick={()=>director.advance(true)} disabled={!director.ready||player.lockupUntil>Date.now()} className={(director.ready?'rounded-md bg-emerald-500 text-slate-950 font-semibold':'rounded-md bg-cyan-500/20 text-cyan-200 font-medium disabled:opacity-40')+' py-0.5 px-2.5 text-xs transition-colors'}>{o.action==='collect'?'Collect':'Deliver'}</button>}
      </div>
    </div>}
    {twistRun&&twistRun.twist&&<div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 bg-amber-950/60 border-t border-amber-400/35 text-amber-100">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Smartphone size={13} className="text-amber-300 shrink-0"/>
        <span className="font-semibold text-amber-200 shrink-0">{NPC_PROFILES[twistRun.twist.fromNpcId].shortName}:</span>
        <span className="truncate sm:whitespace-normal text-amber-100/90">{twistRun.twist.alertText}</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button onClick={()=>director.resolveTwist('reroute')} className="rounded-md bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/50 px-2 py-0.5 text-[11px] font-semibold text-amber-100">{twistRun.twist.rerouteLabel} (+{twistRun.twist.rerouteCreditBonus} CR)</button>
        <button onClick={()=>director.resolveTwist('push')} className="rounded-md bg-white/10 hover:bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-slate-100">{twistRun.twist.pushThroughLabel} (+{twistRun.twist.pushThroughXpBonus} XP)</button>
      </div>
    </div>}
  </div>;
}
const QUEST_PRESETS=['Harbor smuggling ring','Midnight neon drift','HCPD signal tap','Storm relief run'];
export function DirectorConsole({director,tab,onTab,onClose,player}:{director:Director;tab:ConsoleTab;onTab:(tab:ConsoleTab)=>void;onClose:()=>void;player:PlayerState}){
  const [category,setCategory]=useState<Category>('Racing'),[difficulty,setDifficulty]=useState<Difficulty>('Medium'),[preference,setPreference]=useState('');
  const [choice,setChoice]=useState(0),[modifiers,setModifiers]=useState<MissionModifierId[]>([]),[selected,setSelected]=useState<string>(),[clock,setClock]=useState(Date.now());
  const [voiceText,setVoiceText]=useState(''),[voiceStatus,setVoiceStatus]=useState(''),[listening,setListening]=useState(false);const mic=useRef<{abort?:()=>void}|null>(null);
  const run=director.active??director.offer,incident=director.board.incidents.find(i=>i.id===selected)??director.board.incidents[director.board.incidents.length-1];
  useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),1000);return()=>{clearInterval(t);mic.current?.abort?.()}},[]);
  useEffect(()=>{setChoice(0);setModifiers([])},[director.offer?.id]);
  const toggleModifier=(id:MissionModifierId)=>setModifiers(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const doCommand=(raw:string)=>{
    const text=raw.toLowerCase().trim();setVoiceText(raw);
    if(/^(go|navigate|waypoint|objective|चलो|मिशन|jao)/.test(text)){director.navigate();setVoiceStatus('Navigation requested');onClose()}
    else if(/^(stop|रुको|ruko)/.test(text)){director.issue('stop');setVoiceStatus('Stopped');onClose()}
    else if(/^(enter|exit|vehicle|car|drive|गाड़ी|gaadi)/.test(text)){director.issue('vehicle');onClose()}
    else if(/^(interact|talk|collect|deliver|बात|baat)/.test(text)){if(director.active&&director.ready)director.advance(true);else director.issue('interact');onClose()}
    else if(/^(camera|कैमरा)/.test(text)){director.issue('camera');onClose()}
    else if(/^(heal|medkit|medical|दवा)/.test(text)){director.issue('medkit');onClose()}
    else if(/^generate/.test(text)){onTab('missions');void director.generate(category,difficulty,preference)}
    else if(/^accept/.test(text)&&director.offer){director.accept(director.offer.id,choice,modifiers);onTab('missions')}
    else setVoiceStatus('Try: navigate, stop, vehicle, interact, camera, medkit, generate mission, accept mission.');
  };
  const listen=()=>{
    type Recognition={lang:string;interimResults:boolean;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
    const w=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
    const C=w.SpeechRecognition??w.webkitSpeechRecognition;if(!C){setVoiceStatus('Speech recognition is unavailable in this browser. Type a command below.');return}
    try{const r=new C();mic.current=r;r.lang='en-IN';r.interimResults=false;r.onresult=e=>doCommand(e.results[0][0].transcript);r.onerror=e=>setVoiceStatus('Microphone: '+e.error);r.onend=()=>setListening(false);r.start();setListening(true);setVoiceStatus('Listening…')}catch{setVoiceStatus('Unable to start microphone.')}
  };
  const remaining=director.active?.acceptedAt?Math.ceil((director.active.acceptedAt+director.active.timeLimit*1000-clock)/1000):0;
  const completed=director.board.missions.filter(m=>m.status==='completed');
  const sponsorProfile=run?.sponsorNpcId?NPC_PROFILES[run.sponsorNpcId]:null;
  const rivalProfile=run?.rivalNpcId?NPC_PROFILES[run.rivalNpcId]:null;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-2 sm:p-6" onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')onClose()}}>
    <section role="dialog" aria-modal="true" aria-label="Hack City AI Control Center" className="w-full max-w-5xl max-h-[94dvh] flex flex-col bg-[#201A17] text-slate-100 border border-violet-400/40 rounded-2xl shadow-2xl overflow-hidden">
      <header className="shrink-0 flex items-center gap-3 p-3 sm:p-5 border-b border-slate-700">
        <BrainCircuit className="text-violet-400 shrink-0" size={29}/><div className="flex-1"><h2 className="text-lg sm:text-2xl font-bold">City Intelligence Center</h2><p className="text-xs text-slate-400">Player-driven simulation · validated Gemini decisions</p></div>
        <button autoFocus onClick={onClose} aria-label="Close control center" className={btn}><X size={20}/></button>
      </header>
      <nav className="shrink-0 flex flex-wrap gap-1 p-2 border-b border-slate-700">
        {(['police','missions','records'] as const).map(t=><button key={t} className={(tab===t?accent:btn)+' flex-1'} onClick={()=>onTab(t)}>{t==='police'?'Police Director':t==='missions'?'Mission Generator':'History & XP'}</button>)}
      </nav>
      <main className="overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-4">
        {tab==='police'&&<>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[['Wanted',`${player.wantedLevel}/5 ★`],['Health',`${player.health}%`],['Incidents',director.board.incidents.length],['Strategy',player.wantedLevel>0?director.latest?.strategy.replaceAll('_',' ')??'standard patrol':'clear']].map(([k,v])=><div key={k} className={panel}><p className="text-xs text-slate-400">{k}</p><p className="font-bold text-lg capitalize">{v}</p></div>)}</div>
          <div className="flex flex-wrap items-center gap-2"><button className={accent} disabled={director.pending>0||!director.position||player.lockupUntil>Date.now()} onClick={()=>void director.report('city_event','Request a dynamic city event based on recent player history.')}>{director.pending?'Classifying…':'Generate city event'}</button><label className="text-sm flex gap-2 items-center"><input type="checkbox" checked={director.autoEvents} onChange={e=>director.setAutoEvents(e.target.checked)}/> Automatic AI events</label></div>
          <div className="grid md:grid-cols-2 gap-3">
            <CityMap director={director} selected={incident?.id} onSelect={setSelected}/>
            <div className={panel}>
              <h3 className="font-semibold flex gap-2 items-center"><Radio size={17} className="text-cyan-400"/> Dispatch intelligence</h3>
              {incident?<div className="space-y-2 mt-3"><div className="flex justify-between gap-2"><span className="text-sm capitalize">{incident.kind.replaceAll('_',' ')}</span><SourceBadge origin={incident.source} model={incident.model}/></div><p className="text-sm">{incident.description}</p><p className="text-xs text-slate-400">Severity {incident.severity}/5 · recommended {incident.wantedLevel}★ · {incident.strategy.replaceAll('_',' ')}</p><p className="text-sm text-violet-200">{incident.reason}</p>{incident.eventDescription&&<p className="text-sm text-emerald-300">{incident.eventDescription}</p>}<div className="text-xs font-mono space-y-2 border-l-2 border-cyan-400 pl-2">{incident.radio.map((line,i)=><p key={i}>{line}</p>)}</div><button onClick={()=>speakRadio(incident)} className={btn+' flex items-center gap-2'}><Volume2 size={16}/> Play dispatch audio</button></div>:<p className="text-sm text-slate-400 mt-3">Drive, interact with NPCs, or generate a city event to populate the live incident feed.</p>}
            </div>
          </div>
          <div className={panel}><h3 className="font-semibold">Incident log</h3><div className="max-h-52 overflow-y-auto divide-y divide-slate-700 mt-2">{director.board.incidents.slice().reverse().map(i=><button key={i.id} className="w-full text-left py-2 flex items-center gap-2 hover:bg-slate-800/50" onClick={()=>setSelected(i.id)}><span className="text-amber-300">{i.severity}/5</span><span className="flex-1 text-xs">{i.description}</span><SourceBadge origin={i.source}/><ChevronRight size={16}/></button>)}{!director.board.incidents.length&&<p className="text-sm text-slate-400">No incidents yet.</p>}</div></div>
        </>}
        {tab==='missions'&&<>
          {!director.active&&director.continuableArc&&<div className="rounded-xl border border-amber-400/50 bg-amber-950/30 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5"><GitBranch size={14}/> STORY ARC SEQUEL AVAILABLE · PART {director.continuableArc.nextPart}/3</p>
              <p className="text-sm font-bold text-amber-50">{director.continuableArc.arcTitle}</p>
              <p className="text-xs text-amber-100/80">Sponsored by {NPC_PROFILES[director.continuableArc.sponsorNpcId].shortName} · Follows "{director.continuableArc.previousTitle}" {director.continuableArc.nextPart===3?'(+150 CR / +120 XP Finale Bonus)':''}</p>
            </div>
            <button disabled={director.busy} onClick={()=>void director.generateArcSequel()} className="rounded-lg border border-amber-300/70 bg-amber-500/25 hover:bg-amber-500/35 px-3 py-2 text-xs font-semibold text-amber-50 disabled:opacity-40">{director.busy?'Generating sequel…':`Launch Part ${director.continuableArc.nextPart}`}</button>
          </div>}
          <div className={panel+' space-y-3'}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Generate a dynamic mission</h3>
              <button className="rounded-lg border border-violet-400/50 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40" disabled={director.busy||!!director.active} onClick={()=>void director.generateSmart()}><Sparkles size={14}/> Match live city conditions</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">Category<select className="block mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg p-2" value={category} onChange={e=>setCategory(e.target.value as Category)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label><label className="text-sm">Difficulty<select className="block mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg p-2" value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}>{DIFFICULTIES.map(d=><option key={d}>{d}</option>)}</select></label></div>
            <label className="text-sm block">Player preference (optional)<input className="block mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg p-2" value={preference} onChange={e=>setPreference(e.target.value)} maxLength={200} placeholder="e.g. A nighttime mystery near the harbor"/></label>
            <div className="flex flex-wrap gap-1.5">{QUEST_PRESETS.map(p=><button key={p} type="button" onClick={()=>setPreference(p)} className="text-[11px] px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900/80 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200">{p}</button>)}</div>
            <button className={accent} disabled={director.busy||!!director.active} onClick={()=>void director.generate(category,difficulty,preference)}>{director.busy?'Generating mission…':director.offer?'Regenerate mission':'Generate mission'}</button>
          </div>
          {run&&<div className="grid md:grid-cols-2 gap-3">
            <div className={panel+' space-y-3'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-violet-300 font-semibold">{run.category} · {run.difficulty}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-200 font-semibold">Arc Pt {run.arcPart??1}/3</span>
                </div>
                <SourceBadge origin={run.source} model={run.model}/>
              </div>
              <div>
                <h3 className="text-xl font-bold">{run.title}</h3>
                {sponsorProfile&&<p className="text-xs text-cyan-200/90 mt-0.5 flex items-center gap-1.5"><Users size={13}/> Sponsor: <strong>{sponsorProfile.shortName}</strong>{rivalProfile?<> · Rival: <span className="text-rose-300">{rivalProfile.shortName}</span></>:null}</p>}
              </div>
              <p className="text-sm text-slate-300">{run.storyline}</p>
              <p className="text-sm font-semibold text-emerald-300">+{run.credits} credits · +{run.xp} XP · {run.status==='active'?time(remaining):time(run.timeLimit)}</p>
              {director.activeSynergy
                ?<div className="rounded-lg border border-emerald-400/45 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2"><Zap size={14} className="text-emerald-300 shrink-0"/><span><strong>Companion Synergy ({director.activeSynergy.npcName}):</strong> {director.activeSynergy.title} — {director.activeSynergy.summary}</span></div>
                :<div className="rounded-lg border border-slate-700/80 bg-slate-900/50 px-3 py-1.5 text-[11px] text-slate-400">Tip: Recruit a matching NPC companion (e.g. Vikram for Racing, Dr. Meera for Rescue, Aarav for Treasure Hunt, or Zoya for any contract) for bonus range, time & payout.</div>
              }
              <ol className="space-y-2 list-decimal pl-5">{run.objectives.map((o,i)=>{const display=i===run.step?activeObjective(run)??o:o;return <li key={i} className={'text-sm '+(i<run.step?'text-emerald-300 line-through':i===run.step?'text-violet-200':'text-slate-300')}>{display.description}<br/><span className="text-[11px] text-slate-400">{display.action} · {QUEST_LANDMARKS[display.landmark].label}</span></li>})}</ol>
              {run.status==='active'&&run.twistState==='pending'&&run.twist&&<div className="rounded-xl border border-amber-400/60 bg-amber-950/45 p-3 space-y-2">
                <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5"><Smartphone size={14}/> MID-MISSION TWIST FROM {NPC_PROFILES[run.twist.fromNpcId].shortName.toUpperCase()}</p>
                <p className="text-xs text-amber-100">{run.twist.alertText}</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={()=>director.resolveTwist('reroute')} className="rounded-lg border border-amber-300/70 bg-amber-500/25 hover:bg-amber-500/35 px-3 py-1.5 text-xs font-semibold text-amber-50">{run.twist.rerouteLabel} (+{run.twist.rerouteCreditBonus} CR)</button>
                  <button onClick={()=>director.resolveTwist('push')} className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 hover:bg-cyan-500/30 px-3 py-1.5 text-xs font-semibold text-cyan-100">{run.twist.pushThroughLabel} (+{run.twist.pushThroughXpBonus} XP)</button>
                </div>
              </div>}
              {run.status==='offered'?<>
                <div className="space-y-1.5">
                  <p className="font-semibold text-xs text-amber-200 flex items-center gap-1.5"><Flame size={13}/> Optional Risk/Reward Modifiers (stack payouts)</p>
                  <div className="grid sm:grid-cols-2 gap-1.5">
                    {MISSION_MODIFIER_IDS.map(mid=>{
                      const def=MISSION_MODIFIERS[mid],on=modifiers.includes(mid);
                      return <button key={mid} type="button" onClick={()=>toggleModifier(mid)} className={'text-left p-2 rounded-lg border text-xs transition '+(on?'border-amber-400 bg-amber-500/20 text-amber-50':'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500')}>
                        <div className="flex justify-between gap-1 font-semibold"><span>{def.label}</span><span className="text-emerald-300">+{Math.round(def.creditMult*100)}% CR</span></div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{def.shortDesc}</p>
                      </button>;
                    })}
                  </div>
                </div>
                <p className="font-semibold text-sm">Choose your ending & NPC impact</p>
                {run.choices.map((c,i)=><label key={i} className="flex gap-2 items-start p-2 border border-violet-400/30 rounded-lg cursor-pointer hover:bg-violet-500/10">
                  <input type="radio" checked={choice===i} onChange={()=>setChoice(i)} name="mission-choice"/>
                  <span className="text-sm flex-1">
                    {c.label}<br/>
                    <span className="text-xs text-slate-400">{c.consequence} · {QUEST_LANDMARKS[c.destination].label}</span>
                    <span className="block text-[11px] text-cyan-300/90 mt-0.5">
                      {sponsorProfile?`${sponsorProfile.shortName} ${(c.trustDelta??0)>=0?'+':''}${c.trustDelta??10} Trust · +${c.goalProgressDelta??20}% Goal`:''}
                      {rivalProfile?` · ${rivalProfile.shortName} ${(c.rivalAffinityDelta??0)>=0?'+':''}${c.rivalAffinityDelta??0} Rel`:''}
                      {(c.creditBonus??0)>0?` · +${c.creditBonus} CR`:''}
                    </span>
                  </span>
                </label>)}
                <div className="flex flex-wrap gap-2"><button className={accent} disabled={player.lockupUntil>Date.now()} onClick={()=>{director.accept(run.id,choice,modifiers);onClose()}}>Accept mission</button><button className={btn} onClick={()=>director.reject(run.id)}>Reject</button></div>
              </>:<>
                {(run.modifiers?.length??0)>0&&<div className="flex flex-wrap gap-1.5">
                  {run.modifiers!.map(mid=>{
                    const broken=run.violatedModifiers?.includes(mid);
                    return <span key={mid} className={'text-[11px] px-2 py-0.5 rounded-full border font-semibold '+(broken?'border-rose-500/50 bg-rose-950/40 text-rose-300 line-through':'border-amber-400/50 bg-amber-500/15 text-amber-200')}>{MISSION_MODIFIERS[mid].label}{broken?' (broken)':''}</span>;
                  })}
                </div>}
                <p className="text-sm">Progress: {run.step}/{run.objectives.length}{director.distanceMeters!==null?` · ${director.distanceMeters}m to target`:''}</p>
                <div className="h-2 rounded bg-slate-700 overflow-hidden"><div className="h-full bg-violet-500" style={{width:`${run.step/run.objectives.length*100}%`}}/></div>
                <div className="flex flex-wrap gap-2"><button className={accent} disabled={(director.objective?.action==='drive'||director.objective?.roadside)} onClick={()=>{director.navigate();onClose()}}>Navigate objective</button>{director.objective&&['collect','deliver'].includes(director.objective.action)&&<button disabled={!director.ready||player.lockupUntil>Date.now()} className={accent} onClick={()=>director.advance(true)}>Complete objective</button>}<button className={btn} onClick={director.abandon}>Abandon</button></div>
                {(director.objective?.action==='drive'||director.objective?.roadside)&&<p className="text-xs text-amber-200">Take a car or bike to the marked violet checkpoint.</p>}
              </>}
            </div><CityMap director={director} run={run.status==='offered'?{...run,choice}:run}/>
          </div>}
        </>}
        {tab==='records'&&<>
          <div className="grid grid-cols-3 gap-2">{[['XP',director.board.xp],['Completed',completed.length],['Credits',player.credits]].map(([k,v])=><div key={k} className={panel}><p className="text-xs text-slate-400">{k}</p><p className="text-xl font-bold">{v}</p></div>)}</div>
          <div className={panel}><h3 className="font-bold">Mission history</h3>{director.board.missions.slice().reverse().map(m=><div key={m.id} className="border-b border-slate-700 py-2 flex gap-2 items-center"><div className="flex-1"><p className="text-sm font-medium">{m.title} <span className="text-[11px] text-amber-300">Pt {m.arcPart??1}/3</span></p><p className="text-xs text-slate-400">{m.difficulty} · {m.step}/{m.objectives.length} · {m.status}{m.earnedCredits?` · +${m.earnedCredits} CR / +${m.earnedXp??m.xp} XP`:''}</p></div><SourceBadge origin={m.source}/></div>)}{!director.board.missions.length&&<p className="text-sm text-slate-400">No mission history yet.</p>}</div>
          <div className={panel}><h3 className="font-bold">Local leaderboard · this browser</h3><p className="text-xs text-slate-400 mb-2">Records from previous game runs; no online ranking.</p>{[{score:director.board.xp,completed:completed.length,date:0},...director.board.scoreRecords].sort((a,b)=>b.score-a.score).slice(0,10).map((r,i)=><div key={i} className="flex justify-between py-2 border-b border-slate-700"><span>#{i+1} {r.date?'Previous run':'Current run'}</span><span>{r.score} XP · {r.completed} missions</span></div>)}</div>
        </>}
        <div className={panel+' space-y-2'}><h3 className="font-semibold flex gap-2 items-center"><Mic size={16}/> Voice controls</h3><p className="text-xs text-slate-400">Navigate, stop, vehicle, interact, camera, medkit, generate mission, accept mission.</p><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();doCommand(voiceText)}}><input value={voiceText} onChange={e=>setVoiceText(e.target.value)} placeholder="Type a command" aria-label="Game command" className="flex-1 min-w-[120px] bg-slate-900 rounded-lg border border-slate-600 p-2 text-sm"/><button className={btn} type="submit">Run</button><button className={accent} type="button" onClick={listening?()=>mic.current?.abort?.():listen}>{listening?'Stop listening':'Speak'}</button></form>{voiceStatus&&<p className="text-xs text-cyan-200" role="status">{voiceStatus}</p>}</div>
      </main>
    </section>
  </div>;
}
