import assert from 'node:assert/strict';
import express from 'express';
import {CATEGORIES,DIFFICULTIES,LANDMARK_IDS,parseIncident,parseMissionRequest,normalizeDecision,normalizeMission,fallbackDecision,fallbackMission,activeObjective,objectivePosition,objectiveReady,progressMission,policeUnits,requiredActions} from '../../src/game/hackathon.ts';
import {createCollisionWorld,circle,vehicleShape,PLAYER_RADIUS,planWalk} from '../../src/game/collision.ts';
import {registerDirectorRoutes} from '../../src/game/directorApi.ts';
const context={wantedLevel:0,reputation:20,weather:'Clear Night',event:'Quiet Night',history:[]};
const input={...context,kind:'officer_collision',description:'Officer collision in a game',position:{x:600,y:325,driving:true}};
assert.equal(parseIncident({...input,kind:'invalid'}),null);
assert.equal(parseIncident({...input,position:{x:NaN,y:30}}),null);
assert.equal(parseMissionRequest({...context,category:'Racing',difficulty:'Extreme'}),null);
assert.equal(fallbackDecision(input).wantedLevel,4);
assert.equal(normalizeDecision({severity:-99,wantedLevel:-99,strategy:'observe',reason:'test',radio:['Unit 1'],cityEvent:null,eventDescription:''},input).wantedLevel,4);
assert.equal(normalizeDecision({strategy:'unknown'},input),null);
assert.ok(policeUnits(4,'checkpoint')>policeUnits(4,'patrol'));
assert.equal(policeUnits(0,'air_support'),0);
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
  for(const choice of [0,1]){
    let run={...draft,id:'m',status:'active',step:0,acceptedAt:1000,choice};
    assert.equal(progressMission(run,{x:-1000,y:-1000,driving:false},true,2000),run);
    while(run.status==='active'){
      const objective=activeObjective(run),target=objectivePosition(objective);
      if(objective.action==='drive')assert.equal(objectiveReady(run,{...target,driving:false}),false);
      if(['collect','deliver'].includes(objective.action))assert.equal(progressMission(run,{...target,driving:false},false,2000),run);
      run=progressMission(run,{...target,driving:objective.action==='drive'},true,2000);
    }
    assert.equal(run.status,'completed');
    assert.equal(progressMission(run,{x:0,y:0,driving:false},true,3000),run);
    assert.equal(progressMission({...draft,id:'m',status:'active',step:0,acceptedAt:1000,choice},{x:0,y:0,driving:false},false,1000+draft.timeLimit*1000).status,'failed');
    cases++;
  }
}
// Exercise actual Express endpoints: offline provider and mocked valid AI responses.
const original=process.env.GEMINI_API_KEY;
delete process.env.GEMINI_API_KEY;
const app=express();app.use(express.json());let mockCalls=0;
registerDirectorRoutes(app,()=>({models:{generateContent:async({contents})=>{
  mockCalls++;const req=JSON.parse(contents);return {text:JSON.stringify(req.kind?{...fallbackDecision(req),reason:'Mock model analysis'}:{...fallbackMission(req),title:'Mock generated original mission'})};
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
  res=await post('/api/director/mission',{...context,category:'Racing',difficulty:'Easy'});const mission=await res.json();assert.equal(mission.source,'gemini');assert.equal(mission.title,'Mock generated original mission');
  assert.equal(mockCalls,2);
}finally{if(original===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=original;server.close()}
console.log(`PASS: ${cases} category/difficulty/choice mission flows, all ${LANDMARK_IDS.length} reachable locations, police bounds, invalid inputs, offline and mocked AI HTTP endpoints.`);
