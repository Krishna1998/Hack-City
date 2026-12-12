import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, ChevronRight, MapPin, Mic, Radio, ShieldAlert, Target, X, Volume2, Trophy } from 'lucide-react';
import { BUILDINGS, ROAD_RECTS, WORLD_WIDTH, WORLD_HEIGHT, WATER_RECT, PIER_RECT, EAST_PIER_RECT } from '../game/cityLayout';
import { QUEST_LANDMARKS } from '../data/npcs';
import { CATEGORIES, DIFFICULTIES, activeObjective, objectivePosition, type Category, type Difficulty, type Incident, type MissionRun } from '../game/hackathon';
import type { useHackathonDirector } from '../hooks/useHackathonDirector';
import type { PlayerState } from '../types/simulation';
type Director=ReturnType<typeof useHackathonDirector>;
export type ConsoleTab='police'|'missions'|'records';
const btn='rounded-lg border border-slate-600/65 px-3 py-2 text-sm font-semibold hover:bg-slate-700/50 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed';
const accent=btn+' border-cyan-400/50 bg-cyan-500/15 text-cyan-100';
const panel='rounded-xl border border-slate-700/65 bg-[#111126] p-3 sm:p-4';
const source=(s:'gemini'|'offline')=>s==='gemini'?'Gemini AI':'Offline fallback';
const time=(seconds:number)=>`${Math.floor(Math.max(0,seconds)/60)}:${String(Math.max(0,seconds)%60).padStart(2,'0')}`;
function SourceBadge({origin,model}:{origin:'gemini'|'offline';model?:string}){
  return <span title={model} className={'text-[10px] font-semibold px-2 py-0.5 rounded-full border '+(origin==='gemini'?'border-emerald-400/50 text-emerald-200':'border-amber-400/50 text-amber-200')}>{source(origin)}</span>;
}
function CityMap({director,run,selected,onSelect}:{director:Director;run?:MissionRun;selected?:string;onSelect?:(id:string)=>void}){
  const points=run?.objectives.map((o,i)=>objectivePosition(i===run.objectives.length-1&&run.choice!==undefined?{...o,landmark:run.choices[run.choice].destination}:o))??[];
  return <div className="rounded-xl border border-slate-700 bg-[#090b18] overflow-hidden">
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
  const mission=director.active, o=director.objective;
  return <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 px-2 sm:px-4 py-1.5 bg-[#141125] border-b border-violet-400/20 text-xs">
    <div className="flex items-center gap-1.5">
      <button className={accent+' !px-2 !py-1 !text-xs inline-flex items-center gap-1'} onClick={()=>onOpen('police')}><ShieldAlert size={14}/> AI Police</button>
      <button className={accent+' !px-2 !py-1 !text-xs inline-flex items-center gap-1'} onClick={()=>onOpen('missions')}><Target size={14}/> AI Missions</button>
      <button className={btn+' !px-2 !py-1 !text-xs inline-flex items-center gap-1'} onClick={()=>onOpen('records')}><Trophy size={14}/> {director.board.xp} XP</button>
    </div>
    {mission&&o?<div className="flex items-center gap-2 flex-wrap text-violet-200"><span>{mission.step+1}/{mission.objectives.length} · {QUEST_LANDMARKS[o.landmark].label}</span><button onClick={director.navigate} className={btn+' !py-0.5 !px-2 !text-xs'} disabled={o.action==='drive'}>Navigate</button>{(o.action==='collect'||o.action==='deliver')&&<button onClick={()=>director.advance(true)} disabled={!director.ready||player.lockupUntil>Date.now()} className={accent+' !py-0.5 !px-2 !text-xs'}>{o.action==='collect'?'Collect':'Deliver'}</button>}</div>:<span className="text-slate-400">{director.pending?'AI classifying incident…':'City intelligence online'}</span>}
  </div>;
}
export function DirectorConsole({director,tab,onTab,onClose,player}:{director:Director;tab:ConsoleTab;onTab:(tab:ConsoleTab)=>void;onClose:()=>void;player:PlayerState}){
  const [category,setCategory]=useState<Category>('Racing'),[difficulty,setDifficulty]=useState<Difficulty>('Medium'),[preference,setPreference]=useState('');
  const [choice,setChoice]=useState(0),[selected,setSelected]=useState<string>(),[clock,setClock]=useState(Date.now());
  const [voiceText,setVoiceText]=useState(''),[voiceStatus,setVoiceStatus]=useState(''),[listening,setListening]=useState(false);const mic=useRef<{abort?:()=>void}|null>(null);
  const run=director.active??director.offer,incident=director.board.incidents.find(i=>i.id===selected)??director.board.incidents[director.board.incidents.length-1];
  useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),1000);return()=>{clearInterval(t);mic.current?.abort?.()}},[]);
  useEffect(()=>setChoice(0),[director.offer?.id]);
  const doCommand=(raw:string)=>{
    const text=raw.toLowerCase().trim();setVoiceText(raw);
    if(/^(go|navigate|waypoint|objective|चलो|मिशन|jao)/.test(text)){director.navigate();setVoiceStatus('Navigation requested');onClose()}
    else if(/^(stop|रुको|ruko)/.test(text)){director.issue('stop');setVoiceStatus('Stopped');onClose()}
    else if(/^(enter|exit|vehicle|car|drive|गाड़ी|gaadi)/.test(text)){director.issue('vehicle');onClose()}
    else if(/^(interact|talk|collect|deliver|बात|baat)/.test(text)){if(director.active&&director.ready)director.advance(true);else director.issue('interact');onClose()}
    else if(/^(camera|कैमरा)/.test(text)){director.issue('camera');onClose()}
    else if(/^(heal|medkit|medical|दवा)/.test(text)){director.issue('medkit');onClose()}
    else if(/^generate/.test(text)){onTab('missions');void director.generate(category,difficulty,preference)}
    else if(/^accept/.test(text)&&director.offer){director.accept(director.offer.id,choice);onTab('missions')}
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
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-2 sm:p-6 backdrop-blur-sm" onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')onClose()}}>
    <section role="dialog" aria-modal="true" aria-label="Hack City AI Control Center" className="w-full max-w-5xl max-h-[94dvh] flex flex-col bg-[#0c0c1e] text-slate-100 border border-violet-400/40 rounded-2xl shadow-2xl overflow-hidden">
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
          <div className={panel+' space-y-3'}>
            <h3 className="font-semibold">Generate a unique mission</h3><div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">Category<select className="block mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg p-2" value={category} onChange={e=>setCategory(e.target.value as Category)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label><label className="text-sm">Difficulty<select className="block mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg p-2" value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}>{DIFFICULTIES.map(d=><option key={d}>{d}</option>)}</select></label></div>
            <label className="text-sm block">Player preference (optional)<input className="block mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg p-2" value={preference} onChange={e=>setPreference(e.target.value)} maxLength={200} placeholder="e.g. A nighttime mystery near the harbor"/></label>
            <button className={accent} disabled={director.busy||!!director.active} onClick={()=>void director.generate(category,difficulty,preference)}>{director.busy?'Generating mission…':director.offer?'Regenerate mission':'Generate mission'}</button>
          </div>
          {run&&<div className="grid md:grid-cols-2 gap-3">
            <div className={panel+' space-y-3'}>
              <div className="flex justify-between gap-2"><span className="text-xs text-violet-300">{run.category} · {run.difficulty}</span><SourceBadge origin={run.source} model={run.model}/></div><h3 className="text-xl font-bold">{run.title}</h3><p className="text-sm text-slate-300">{run.storyline}</p><p className="text-sm font-semibold text-emerald-300">+{run.credits} credits · +{run.xp} XP · {run.status==='active'?time(remaining):time(run.timeLimit)}</p>
              <ol className="space-y-2 list-decimal pl-5">{run.objectives.map((o,i)=>{const display=i===run.step?activeObjective(run)??o:o;return <li key={i} className={'text-sm '+(i<run.step?'text-emerald-300 line-through':i===run.step?'text-violet-200':'text-slate-300')}>{display.description}<br/><span className="text-[11px] text-slate-400">{display.action} · {QUEST_LANDMARKS[display.landmark].label}</span></li>})}</ol>
              {run.status==='offered'?<><p className="font-semibold text-sm">Choose the ending</p>{run.choices.map((c,i)=><label key={i} className="flex gap-2 items-start p-2 border border-violet-400/30 rounded-lg cursor-pointer"><input type="radio" checked={choice===i} onChange={()=>setChoice(i)} name="mission-choice"/><span className="text-sm">{c.label}<br/><span className="text-xs text-slate-400">{c.consequence} · {QUEST_LANDMARKS[c.destination].label}</span></span></label>)}<div className="flex flex-wrap gap-2"><button className={accent} disabled={player.lockupUntil>Date.now()} onClick={()=>{director.accept(run.id,choice);onClose()}}>Accept mission</button><button className={btn} onClick={()=>director.reject(run.id)}>Reject</button></div></>:<><p className="text-sm">Progress: {run.step}/{run.objectives.length}</p><div className="h-2 rounded bg-slate-700 overflow-hidden"><div className="h-full bg-violet-500" style={{width:`${run.step/run.objectives.length*100}%`}}/></div><div className="flex flex-wrap gap-2"><button className={accent} disabled={director.objective?.action==='drive'} onClick={()=>{director.navigate();onClose()}}>Navigate objective</button>{director.objective&&['collect','deliver'].includes(director.objective.action)&&<button disabled={!director.ready||player.lockupUntil>Date.now()} className={accent} onClick={()=>director.advance(true)}>Complete objective</button>}<button className={btn} onClick={director.abandon}>Abandon</button></div>{director.objective?.action==='drive'&&<p className="text-xs text-amber-200">Enter a car and drive to the marked checkpoint.</p>}</>}
            </div><CityMap director={director} run={run.status==='offered'?{...run,choice}:run}/>
          </div>}
        </>}
        {tab==='records'&&<>
          <div className="grid grid-cols-3 gap-2">{[['XP',director.board.xp],['Completed',completed.length],['Credits',player.credits]].map(([k,v])=><div key={k} className={panel}><p className="text-xs text-slate-400">{k}</p><p className="text-xl font-bold">{v}</p></div>)}</div>
          <div className={panel}><h3 className="font-bold">Mission history</h3>{director.board.missions.slice().reverse().map(m=><div key={m.id} className="border-b border-slate-700 py-2 flex gap-2 items-center"><div className="flex-1"><p className="text-sm">{m.title}</p><p className="text-xs text-slate-400">{m.difficulty} · {m.step}/{m.objectives.length} · {m.status}</p></div><SourceBadge origin={m.source}/></div>)}{!director.board.missions.length&&<p className="text-sm text-slate-400">No mission history yet.</p>}</div>
          <div className={panel}><h3 className="font-bold">Local leaderboard · this browser</h3><p className="text-xs text-slate-400 mb-2">Records from previous game runs; no online ranking.</p>{[{score:director.board.xp,completed:completed.length,date:0},...director.board.scoreRecords].sort((a,b)=>b.score-a.score).slice(0,10).map((r,i)=><div key={i} className="flex justify-between py-2 border-b border-slate-700"><span>#{i+1} {r.date?'Previous run':'Current run'}</span><span>{r.score} XP · {r.completed} missions</span></div>)}</div>
        </>}
        <div className={panel+' space-y-2'}><h3 className="font-semibold flex gap-2 items-center"><Mic size={16}/> Voice controls</h3><p className="text-xs text-slate-400">Navigate, stop, vehicle, interact, camera, medkit, generate mission, accept mission.</p><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();doCommand(voiceText)}}><input value={voiceText} onChange={e=>setVoiceText(e.target.value)} placeholder="Type a command" aria-label="Game command" className="flex-1 min-w-[120px] bg-slate-900 rounded-lg border border-slate-600 p-2 text-sm"/><button className={btn} type="submit">Run</button><button className={accent} type="button" onClick={listening?()=>mic.current?.abort?.():listen}>{listening?'Stop listening':'Speak'}</button></form>{voiceStatus&&<p className="text-xs text-cyan-200" role="status">{voiceStatus}</p>}</div>
      </main>
    </section>
  </div>;
}
