import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCharacterModel } from '../../src/game/models3d.ts';
import { advanceHumanStride, animateHumanLocomotion } from '../../src/game/humanMotion.ts';
import { citizenAppearanceForRole } from '../../src/game/humanCharacters.ts';
import { batchRigidMeshes, rigControls, createFastMaterialPipeline } from '../../src/game/renderOptimizations.ts';
import { NPC_ORDER } from '../../src/data/npcs.ts';

const shadow=new THREE.Texture();
const scene=new THREE.Scene();
const player=createCharacterModel('player',shadow);
const actors=[player,...NPC_ORDER.map(id=>createCharacterModel(id,shadow))];
const ambientPalette={jacket:0x3b526b,accent:0x875a32,pants:0x334253,skin:0xca9b7b,hair:0x262220};
for(const [id,role,style] of [
  ['cit-priya','Graphic Designer','creative'],['cit-rohan','Evening Jogger','athletic'],
  ['cit-kabir','Delivery Rider','delivery'],['staff-ananya','Front Desk Receptionist','business'],
  ['hotel-rishi','Lounge Mixologist','service'],['staff-raghav','Network & Fiber Admin','casual'],
]){
  const palette=citizenAppearanceForRole(ambientPalette,id,role);
  assert.equal(palette.style,style);
  actors.push(createCharacterModel('citizen',shadow,palette));
}
assert.equal(NPC_ORDER.length,13);
let triangles=0,calls=0;
const faceMaps=new Set();
for(const [index,rig] of actors.entries()){
  const controls=rigControls(rig);
  const before=new THREE.Box3().setFromObject(rig.group,true);
  assert(batchRigidMeshes(rig.group,controls,new Set())>0,'rig must batch');
  const after=new THREE.Box3().setFromObject(rig.group,true);
  assert(before.min.distanceTo(after.min)<1e-5&&before.max.distanceTo(after.max)<1e-5);
  let tri=0,draws=0,faceMeshes=0;
  rig.group.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    draws++;tri+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;
    if(o.material.vertexColors){
      assert(o.geometry.hasAttribute('color')&&o.geometry.hasAttribute('normal'));
      assert(o.geometry.getAttribute('position').array.every(Number.isFinite));
      assert(o.geometry.getAttribute('normal').array.every(Number.isFinite));
    }
    if(o.material.userData.humanFaceAtlas&&o.material.map){
      faceMeshes++;faceMaps.add(o.material.map);
      const uv=o.geometry.getAttribute('uv');
      assert(uv.array.every(n=>n>=0&&n<=1));
    }
  });
  assert.equal(faceMeshes,1);
  // One articulated body plus head, face atlas, contact shadow and optional ring.
  assert(draws<=5,'too many character draw calls: '+draws);
  assert(tri<=5900,'character exceeds triangle budget: '+tri);
  assert.equal(rig.torso.position.y,.84);
  for(const pivot of [rig.leftArm,rig.rightArm,rig.leftLeg,rig.rightLeg,rig.head])assert(pivot.parent);
  let body;rig.group.traverse(o=>{if(o instanceof THREE.SkinnedMesh)body=o;});
  assert(body,'articulated skin required');
  assert(body.skeleton.bones.includes(rig.leftKnee)&&body.skeleton.bones.includes(rig.leftElbow));
  const weights=body.geometry.getAttribute('skinWeight'),indices=body.geometry.getAttribute('skinIndex');
  const kneeIndex=body.skeleton.bones.indexOf(rig.leftKnee);
  let kneeVertex=-1;
  for(let i=0;i<weights.count;i++){
    assert(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-5);
    if((indices.getX(i)===kneeIndex && weights.getX(i)>.65)||(indices.getY(i)===kneeIndex && weights.getY(i)>.65))kneeVertex=i;
  }
  assert(kneeVertex>=0);
  rig.group.updateMatrixWorld(true);body.skeleton.update();
  const atRest=body.getVertexPosition(kneeVertex,new THREE.Vector3());
  rig.leftKnee.rotation.x=.65;rig.group.updateMatrixWorld(true);body.skeleton.update();
  assert(atRest.distanceTo(body.getVertexPosition(kneeVertex,new THREE.Vector3()))>.025,'knee must deform actual mesh');
  rig.leftKnee.rotation.x=0;
  let phase=0,maxKnee=0;
  for(let frame=0;frame<120;frame++){
    phase=advanceHumanStride(phase,1,true,1/60);
    animateHumanLocomotion(rig,phase,1,true,1/60,frame/60);
    maxKnee=Math.max(maxKnee,rig.leftKnee.rotation.x);
  }
  assert(maxKnee>.6,'running must bend knees');
  for(let frame=0;frame<60;frame++)animateHumanLocomotion(rig,phase,0,false,1/60,frame/60);
  assert(Math.abs(rig.leftKnee.rotation.x)<.01,'smoothly returns to idle');
  const beforeAnim=rig.leftArm.matrixWorld.clone();rig.leftArm.rotation.x=.6;rig.group.updateMatrixWorld(true);
  assert.notDeepEqual(rig.leftArm.matrixWorld,beforeAnim,'articulation must still move');
  assert.equal(Boolean(rig.ringMesh),index<14,'player and named NPC emotion rings preserved');
  if(index===NPC_ORDER.indexOf('aarav')+1)assert(rig.group.scale.y<.8,'child scale remains appropriate');
  triangles+=tri;calls+=draws;scene.add(rig.group);
}
assert.equal(faceMaps.size,1,'one shared small face atlas, not one texture per NPC');
const pipeline=createFastMaterialPipeline(scene,new Set());
pipeline.setActive(true);
scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.material.vertexColors)assert(o.material instanceof THREE.MeshLambertMaterial||o.material instanceof THREE.MeshPhongMaterial);});
pipeline.setActive(false);pipeline.dispose();
console.log(`PASS: ${actors.length} human rigs, ${calls} batched draws, ${triangles} triangles, one face atlas, role-specific uniforms and animated pivots, Smooth material conversion.`);
