import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCharacterModel} from '../../src/game/models3d.ts';
import {createCollisionWorld,circle,PLAYER_RADIUS} from '../../src/game/collision.ts';
import {advanceHumanStride,animateHumanLocomotion} from '../../src/game/humanMotion.ts';
import {NPC_ORDER} from '../../src/data/npcs.ts';
const w=createCollisionWorld();
assert.equal(w.blocked(circle(1098,1825,PLAYER_RADIUS),{allowPier:true}),false);
const shadow=new THREE.Texture();
for(const name of ['player',...NPC_ORDER]){
 const rig=createCharacterModel(name,shadow);
 for(const fps of [30,60,120]){
  let phase=0;
  for(let i=0;i<fps*5;i++){
    const moving=i<fps*4,run=i>=fps*2&&moving;
    phase=advanceHumanStride(phase,+moving,run,1/fps);
    animateHumanLocomotion(rig,phase,+moving,run,1/fps,i/fps);
    for(const leg of [rig.leftLeg,rig.rightLeg]){
      assert(Number.isFinite(leg.rotation.x));
      assert(leg.position.y>.70 && leg.position.y<.94);
    }
  }
  assert(Math.abs(rig.leftKnee.rotation.x)<.002);
  assert(Math.abs(rig.rightKnee.rotation.x)<.002);
 }
}
console.log('PASS: clear coastal spawn and walk/run/idle transitions for 14 characters at 3 simulated frame intervals.');
