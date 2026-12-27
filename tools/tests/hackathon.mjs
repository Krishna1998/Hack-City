import assert from 'node:assert/strict';
import express from 'express';
import {CATEGORIES,DIFFICULTIES,LANDMARK_IDS,parseIncident,parseMissionRequest,normalizeDecision,normalizeMission,repairMissionDraft,recommendMissionSpec,getCompanionSynergy,computeMissionSettlement,fallbackDecision,fallbackMission,activeObjective,objectivePosition,objectiveReady,progressMission,policeUnits,requiredActions} from '../../src/game/hackathon.ts';
import {createCollisionWorld,circle,vehicleShape,PLAYER_RADIUS,planWalk} from '../../src/game/collision.ts';
import {registerDirectorRoutes} from '../../src/game/directorApi.ts';
const context={wantedLevel:0,reputation:20,weather:'Clear Night',event:'Quiet Night',history:[]};
const input={...context,kind:'officer_collision',description:'Officer collision in a game',position:{x:600,y:325,driving:true}};
assert.equal(parseIncident({...input,kind:'invalid'}),null);
assert.equal(parseIncident({...input,position:{x:NaN,y:30}}),null);
assert.equal(parseMissionRequest({...context,category:'Racing',difficulty:'Extreme'}),null);
assert.equal(fallbackDecision(input).wantedLevel,1);
assert.equal(normalizeDecision({severity:-99,wantedLevel:-99,strategy:'observe',reason:'test',radio:['Unit 1'],cityEvent:null,eventDescription:''},input).wantedLevel,1);
assert.equal(normalizeDecision({strategy:'unknown'},input),null);
for (const kind of ['civilian_collision','npc_collision','officer_collision','speeding','crash','dialogue','city_event']) {
  for(let current=0;current<=5;current++){
    const req={...input,kind,wantedLevel:current,history:[kind,kind,kind]};
    const expected=['civilian_collision','npc_collision','officer_collision'].includes(kind)?Math.min(5,current+1):current;
    assert.equal(fallbackDecision(req).wantedLevel,expected);
    for(const predicted of [-10,0,3,5,999]) {
      const result=normalizeDecision({severity:5,wantedLevel:predicted,strategy:'air_support',reason:'mock',radio:['radio'],cityEvent:null,eventDescription:''},req);
      assert.equal(result.wantedLevel,expected);
      if(expected===1)assert(['observe','warning','patrol'].includes(result.strategy));
    }
  }
}

assert.ok(policeUnits(4,'checkpoint')>policeUnits(4,'patrol'));
assert.equal(policeUnits(0,'air_support'),0);
// Context-matched dynamic quest recommendations always parse cleanly.
for(const weather of ['Heavy Neon Rain','Clear Night','Heatwave']){
  for(const event of ['Quiet Night','Police Checkpoint Lockdown','Downtown Bank Heist in Progress']){
    const spec=recommendMissionSpec({...context,weather,event});
    assert.ok(parseMissionRequest({...context,weather,event,...spec}));
  }
}
// Companion synergies & risk/reward settlement calculations.
assert.ok(getCompanionSynergy('Racing','marco')?.bonusRadius===35);
assert.ok(getCompanionSynergy('Rescue','meera')?.bonusTimeSeconds===60);
assert.ok(getCompanionSynergy('Delivery','zoya')?.creditMult===0.15);
const world=createCollisionWorld();
for(const location of LANDMARK_IDS){
  const p=objectivePosition({landmark:location,description:'',action:'reach'});
  assert.equal(world.blocked(circle(p.x,p.y,PLAYER_RADIUS),{allowPier:true}),false,location+' is walk-blocked');
  const car=objectivePosition({landmark:location,description:'',action:'drive'});
  assert.equal(world.blocked(vehicleShape({...car,angle:0})),false,location+' is drive-blocked');
  assert.ok(planWalk({x:585,y:325},p,q=>world.blocked(circle(q.x,q.y,PLAYER_RADIUS),{allowPier:true})),location+' unreachable');
}
let cases=0;
for(const category of CATEGORIES)for(const difficulty of DIFFICULTIES){
  const req={...context,category,difficulty,preference:'Nighttime'};
  const draft=fallbackMission(req);
  assert.ok(normalizeMission(draft,req,'offline'));
  assert.equal(draft.objectives.length,requiredActions(category,difficulty).length);
  assert.equal(normalizeMission({...draft,objectives:[{landmark:'nowhere'}]},req,'gemini'),null);
  const draftInvalid={...draft,choices:[draft.choices[0],draft.choices[0]]};
  assert.equal(normalizeMission(draftInvalid,req,'gemini'),null);
  const repaired=repairMissionDraft(draftInvalid,req,'gemini','mock-model');
  assert.ok(repaired&&repaired.title===draft.title&&repaired.choices[0].destination!==repaired.choices[1].destination);
  for(const choice of [0,1]){
    let run={...draft,id:'m',status:'active',step:0,acceptedAt:1000,choice,modifiers:['no_crash','zero_heat'],violatedModifiers:[],twistState:'idle'};
    assert.equal(progressMission(run,{x:-1000,y:-1000,driving:false},true,2000),run);
    let sawTwist=false;
    while(run.status==='active'){
      const objective=activeObjective(run),target=objectivePosition(objective);
      if(objective.action==='drive'||run.category==='Delivery')assert.equal(objectiveReady(run,{...target,driving:false}),false);
      if(['collect','deliver'].includes(objective.action))assert.equal(progressMission(run,{...target,driving:false},false,2000),run);
      run=progressMission(run,{...target,driving:objective.action==='drive'||run.category==='Delivery'},true,2000);
      if(run.twistState==='pending'){sawTwist=true;run={...run,twistState:'rerouted'};}
    }
    assert.equal(run.status,'completed');
    assert.ok(sawTwist,'Mid-mission twist must trigger during active mission');
    const settled=computeMissionSettlement(run,{companionId:'zoya',weather:'Clear Night',wantedLevel:0,now:5000});
    assert.ok(settled.credits>draft.credits&&settled.earnedModifiers.length===2&&settled.trustDelta>0);
    assert.equal(progressMission(run,{x:0,y:0,driving:false},true,3000),run);
    assert.equal(progressMission({...draft,id:'m',status:'active',step:0,acceptedAt:1000,choice},{x:0,y:0,driving:false},false,1000+draft.timeLimit*1000).status,'failed');
    cases++;
  }
}
// Story Arc Part 2 & Part 3 sequel generation + finale bonus.
const part1=fallbackMission({...context,category:'Undercover Intel',difficulty:'Easy',preference:''});
const part3Req=parseMissionRequest({...context,category:'Undercover Intel',difficulty:'Hard',preference:'',arcContext:{arcId:part1.arcId,arcTitle:part1.arcTitle,nextPart:3,sponsorNpcId:part1.sponsorNpcId,previousTitle:part1.title,previousOutcome:'Backed Arjun cleanly'}});
assert.ok(part3Req?.arcContext?.nextPart===3);
const part3=fallbackMission(part3Req);
assert.equal(part3.arcPart,3);
assert.equal(part3.arcId,part1.arcId);
const finaleSettle=computeMissionSettlement({...part3,id:'p3',status:'completed',step:part3.objectives.length,acceptedAt:1000,choice:0},{companionId:'marcus',weather:'Clear Night',wantedLevel:0,now:5000});
assert.ok(finaleSettle.arcFinaleBonus&&finaleSettle.credits>=part3.credits+150);

// Exercise actual Express endpoints: offline provider and mocked valid AI responses (including minor schema drift repair).
const original=process.env.GEMINI_API_KEY;
delete process.env.GEMINI_API_KEY;
const app=express();app.use(express.json());let mockCalls=0;
registerDirectorRoutes(app,()=>({models:{generateContent:async({contents})=>{
  mockCalls++;const req=JSON.parse(contents);
  if(req.kind)return {text:JSON.stringify({...fallbackDecision(req),reason:'Mock model analysis'})};
  const m=fallbackMission(req);
  return {text:'```json\n'+JSON.stringify({...m,title:'Mock generated original mission',choices:[m.choices[0],m.choices[0]]})+'\n```'};
}}}),()=>['mock-model']);
const server=app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port;
const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
try{
  let res=await post('/api/director/incident',input);assert.equal(res.status,200);assert.equal((await res.json()).source,'offline');
  res=await post('/api/director/mission',{...context,category:'Racing',difficulty:'Easy'});assert.equal((await res.json()).source,'offline');
  res=await post('/api/director/mission',{category:'Invalid'});assert.equal(res.status,400);
  process.env.GEMINI_API_KEY='mock-only';
  res=await post('/api/director/incident',input);const police=await res.json();assert.equal(police.source,'gemini');assert.equal(police.reason,'Mock model analysis');
  res=await post('/api/director/mission',{...context,category:'Undercover Intel',difficulty:'Medium',arcContext:{arcId:'arc-1',arcTitle:'Neon Wire',nextPart:2,sponsorNpcId:'marcus',previousTitle:'Part 1',previousOutcome:'Backed Arjun'}});
  const mission=await res.json();assert.equal(mission.source,'gemini');assert.equal(mission.title,'Mock generated original mission');assert.equal(mission.arcPart,2);assert.notEqual(mission.choices[0].destination,mission.choices[1].destination);
  assert.equal(mockCalls,2);
}finally{if(original===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=original;server.close()}
console.log(`PASS: ${cases} category/difficulty/choice mission flows, all ${LANDMARK_IDS.length} reachable locations, twists, companion synergies, modifiers, story arcs, AI repair, police bounds, offline and mocked AI HTTP endpoints.`);
