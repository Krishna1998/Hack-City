import assert from 'node:assert/strict';
import * as THREE from 'three';
import {batchRigidMeshes,rigControls,createFastMaterialPipeline,createDistanceCar} from '../../src/game/renderOptimizations.ts';
import {planWalk,planWalkSteps,clearSegment} from '../../src/game/collision.ts';
import {createNavigationBudget} from '../../src/game/navigationBudget.ts';

const scene=new THREE.Scene(),rig=new THREE.Group(),material=new THREE.MeshStandardMaterial({color:0x388e82});
scene.add(rig);
for(let i=0;i<60;i++){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);mesh.position.set(i%10,0,Math.floor(i/10));rig.add(mesh);
}
const control=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);
control.position.set(0,4,0);rig.add(control);
const expectedBefore=new THREE.Box3().setFromObject(rig);
const retired=new Set();
assert.equal(batchRigidMeshes(rig,rigControls({group:rig,control}),retired),59);
assert.equal(rig.children.length,2);
assert(rig.children.includes(control),'animation control must remain');
assert.deepEqual(new THREE.Box3().setFromObject(rig),expectedBefore,'baked positions and boundaries must remain unchanged');
const fast=createFastMaterialPipeline(scene,new Set([control]));
fast.setActive(true);
const merged=rig.children.find(m=>m!==control);
assert(merged.material instanceof THREE.MeshLambertMaterial||merged.material instanceof THREE.MeshPhongMaterial);
assert.equal(control.material,material);
material.color.setHex(0x2211ee);material.emissiveIntensity=1.7;fast.sync();
assert.equal(merged.material.color.getHex(),material.color.getHex());
assert.equal(merged.material.emissiveIntensity,1.7);
fast.setActive(false);assert.equal(merged.material,material);
fast.setActive(true);fast.dispose();assert.equal(merged.material,material);
const proxy=createDistanceCar('#334466','#ffffff',true,new THREE.Texture(),false);
assert.equal(proxy.children.length,2,'far car is only two drawable pieces');
assert(proxy.children[0].geometry.getAttribute('color'));
const proxyTri=proxy.children[0].geometry.getAttribute('position').count/3;
assert(proxyTri<=1100,'distance proxy triangle budget: '+proxyTri);
console.log('Distance vehicle: two drawables, '+proxyTri+' opaque triangles.');
console.log('Rigid mesh batching: 61 to 2 drawables; identical bounds, live rig controls and material switching passed.');
const blocked=p=>p.x>135&&p.x<195&&p.y>55&&p.y<145;
const start={x:100,y:100},goal={x:250,y:100};
const planner=planWalkSteps(start,goal,blocked);
let result=planner.next(),yields=0;
while(!result.done){yields++;result=planner.next();}
assert(yields>0);assert.deepEqual(result.value,planWalk(start,goal,blocked));
assert(result.value?.length);
let cursor=start;for(const point of result.value){assert(clearSegment(cursor,point,blocked));cursor=point;}
let fakeTime=0;
const queue=createNavigationBudget(()=>{fakeTime+=.2;return fakeTime;});
const route=(x)=>({goal,points:null,retryAt:0,planner:(function*(){for(let i=0;i<8;i++)yield;return [{x,y:100}];})()});
const routes=new Map([['player',route(250)],['npc:test',route(230)]]);
for(let i=0;i<20;i++){const slices=queue.advance(routes,i*16,1.5,4);assert(slices<=4);}
assert(routes.get('player').points&&routes.get('npc:test').points);
console.log(`Incremental navigation: ${yields} search yields, matching collision-safe route, bounded round-robin scheduling passed.`);

// Use the project's real car and character meshes. Canvas drawing is mocked because only geometry is inspected.
import {steerVehicleWheels} from '../../src/game/vehicleVisuals.ts';
import {createVehicleModel,createCharacterModel} from '../../src/game/models3d.ts';
const priorDocument=globalThis.document;
const ctx=new Proxy({}, {get:(_obj,key)=>key==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
const shadow=new THREE.Texture();
const count=(group)=>{
  let calls=0,triangles=0;
  group.traverse(obj=>{if(obj instanceof THREE.Mesh&&obj.visible){
    calls++;triangles+=(obj.geometry.index?.count??obj.geometry.getAttribute('position').count)/3*(obj instanceof THREE.InstancedMesh?obj.count:1);
  }});
  return {calls,triangles};
};
for(const [name,model] of [
  ['sports car',createVehicleModel({bodyHex:'#4e2688',accentHex:'#e0d9f5',isSports:true,shadowTex:shadow})],
  ['player',createCharacterModel('player',shadow)],
  ['Zoya',createCharacterModel('zoya',shadow)]
]){
  const controls=rigControls(model),before=count(model.group);
  const saved=batchRigidMeshes(model.group,controls,new Set());
  const after=count(model.group);
  assert(saved>0,name+' should benefit from batching');
  assert.equal(before.triangles,after.triangles,name+' must retain original geometry detail');
  assert.equal(before.calls-after.calls,saved);
  for(const obj of controls)if(obj!==model.group)assert(obj.parent,name+' rig control must remain parented');
  console.log(`${name}: ${before.calls} → ${after.calls} mesh draws; ${after.triangles} unchanged triangles.`);
}

const steeringRig=createVehicleModel({bodyHex:'#224466',accentHex:'#eeeeee',isSports:true,shadowTex:shadow});
assert.equal(steeringRig.frontSteering.length,2);
assert.equal(steeringRig.wheels.length,4);
const front=steeringRig.frontSteering.flatMap(p=>p.children);
assert(front.every(w=>steeringRig.wheels.includes(w)));
const rear=steeringRig.wheels.filter(w=>!front.includes(w));assert.equal(rear.length,2);
const beforeSteer=count(steeringRig.group);
for(let i=0;i<60;i++)steerVehicleWheels(steeringRig,1,1/60);
for(const pivot of steeringRig.frontSteering)assert(pivot.rotation.y<-.5);
for(const w of steeringRig.wheels)w.rotation.x+=2;
assert(front.every(w=>w.rotation.x===2&&w.parent.rotation.y<-.5),'Tyre spin independent of steering');
assert(rear.every(w=>w.rotation.y===0));
for(let i=0;i<60;i++)steerVehicleWheels(steeringRig,-1,1/60);
assert(steeringRig.frontSteering.every(p=>p.rotation.y>.5));
for(let i=0;i<60;i++)steerVehicleWheels(steeringRig,0,1/60);
assert(steeringRig.frontSteering.every(p=>Math.abs(p.rotation.y)<.002));
assert.deepEqual(count(steeringRig.group),beforeSteer,'No extra geometry or draw calls from steering');
console.log('PASS: both front tyres steer and spin independently; rear tyres stay straight, no extra draw calls.');

if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
