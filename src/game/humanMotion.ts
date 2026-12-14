import type { CharacterRig } from './models3d';
const TAU=Math.PI*2;
const damp=(a:number,b:number,rate:number,dt:number)=>a+(b-a)*(1-Math.exp(-rate*dt));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

/** Animation-only cadence. No changes to collision, walking speed, mission timers or AI. */
export function advanceHumanStride(phase:number,ratio:number,running:boolean,dt:number) {
  const speed=clamp(ratio,0,1.2);
  return (phase+dt*(running?12.8:8.1)*speed)%TAU;
}

function legPose(hip:CharacterRig['leftLeg'],knee:CharacterRig['leftKnee'],ankle:CharacterRig['leftAnkle'],phase:number,weight:number,running:boolean,dt:number) {
  // Forward swing, bent knee during swing/recovery, heel-to-toe stance.
  const swing=Math.sin(phase);
  const lift=Math.max(0,Math.sin(phase+.65));
  const amplitude=running?.72:.41;
  const targetHip=-swing*amplitude*weight+(running?-.08*weight:0);
  const targetKnee=(running?.10:.035)*weight+Math.pow(lift,1.5)*(running?1.24:.65)*weight;
  const targetAnkle=(swing*.17-targetKnee*.31)*weight;
  hip.rotation.x=damp(hip.rotation.x,targetHip,16,dt);
  knee.rotation.x=damp(knee.rotation.x,targetKnee,19,dt);
  ankle.rotation.x=damp(ankle.rotation.x,targetAnkle,19,dt);
}
export function animateHumanLegs(rig:CharacterRig,phase:number,motionRatio:number,running:boolean,dt:number,elapsed:number) {
  const weight=clamp(motionRatio,0,1);
  legPose(rig.leftLeg,rig.leftKnee,rig.leftAnkle,phase,weight,running,dt);
  legPose(rig.rightLeg,rig.rightKnee,rig.rightAnkle,phase+Math.PI,weight,running,dt);
  const bob=(running?.043:.017)*weight*(1-Math.cos(phase*2))*.5;
  const idle=(1-weight)*Math.sin(elapsed*2.2)*.006;
  rig.torso.position.y=damp(rig.torso.position.y,.84+bob+idle,13,dt);
}
export function humanArmSwing(phase:number,running:boolean,motionRatio:number) {
  return Math.sin(phase)*(running?.61:.29)*clamp(motionRatio,0,1);
}
export function animateHumanElbows(rig:CharacterRig,phase:number,weight:number,running:boolean,dt:number,gesture=false) {
  weight=clamp(weight,0,1);
  const neutral=gesture?.4:.10;
  const bend=running?.89:.25;
  // Elbows flex towards positive local Z (negative X rotation).
  rig.leftElbow.rotation.x=damp(rig.leftElbow.rotation.x,-(neutral+weight*(bend+.13*Math.sin(phase))),17,dt);
  rig.rightElbow.rotation.x=damp(rig.rightElbow.rotation.x,-(neutral+weight*(bend-.13*Math.sin(phase))),17,dt);
}
export function resetHumanJoints(rig:CharacterRig,dt:number) {
  rig.leftKnee.rotation.x=damp(rig.leftKnee.rotation.x,0,14,dt);
  rig.rightKnee.rotation.x=damp(rig.rightKnee.rotation.x,0,14,dt);
  rig.leftAnkle.rotation.x=damp(rig.leftAnkle.rotation.x,0,14,dt);
  rig.rightAnkle.rotation.x=damp(rig.rightAnkle.rotation.x,0,14,dt);
  rig.leftElbow.rotation.x=damp(rig.leftElbow.rotation.x,0,14,dt);
  rig.rightElbow.rotation.x=damp(rig.rightElbow.rotation.x,0,14,dt);
}
/** Player/citizen motion with torso counterrotation, head stabilization and arm swing. */
export function animateHumanLocomotion(rig:CharacterRig,phase:number,ratio:number,running:boolean,dt:number,elapsed:number) {
  const weight=clamp(ratio,0,1),swing=humanArmSwing(phase,running,weight);
  animateHumanLegs(rig,phase,weight,running,dt,elapsed);
  animateHumanElbows(rig,phase,weight,running,dt);
  rig.leftArm.rotation.x=damp(rig.leftArm.rotation.x,swing-(running?.16*weight:0),12,dt);
  rig.rightArm.rotation.x=damp(rig.rightArm.rotation.x,-swing-(running?.16*weight:0),12,dt);
  rig.leftArm.rotation.z=damp(rig.leftArm.rotation.z,-.045*weight,10,dt);
  rig.rightArm.rotation.z=damp(rig.rightArm.rotation.z,.045*weight,10,dt);
  rig.torso.rotation.x=damp(rig.torso.rotation.x,(running?.14:.035)*weight,11,dt);
  rig.torso.rotation.y=damp(rig.torso.rotation.y,.07*Math.sin(phase)*weight,12,dt);
  rig.head.rotation.x=damp(rig.head.rotation.x,-(running?.09:.02)*weight,11,dt);
  rig.head.rotation.y=damp(rig.head.rotation.y,-.05*Math.sin(phase)*weight,11,dt);
}
