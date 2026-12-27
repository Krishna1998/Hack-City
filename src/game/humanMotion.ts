import type { CharacterRig } from './models3d';
const TAU=Math.PI*2;
const damp=(a:number,b:number,rate:number,dt:number)=>a+(b-a)*(1-Math.exp(-rate*dt));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

/** One full stride per 1.56 m on foot, 2.8 m at a run. */
export function advanceHumanStride(phase:number,ratio:number,running:boolean,dt:number) {
  const speed=clamp(ratio,0,1.2);
  return (phase+dt*(running?11.0:7.25)*speed)%TAU;
}

function legPose(hip:CharacterRig['leftLeg'],knee:CharacterRig['leftKnee'],ankle:CharacterRig['leftAnkle'],phase:number,weight:number,running:boolean,dt:number) {
  // Forward swing, bent knee during swing/recovery, heel-to-toe stance.
  // On the stance half of the stride the planted heel rolls onto the toe.
  const swing=Math.sin(phase),recovery=Math.max(0,Math.cos(phase+.24));
  const contact=Math.max(0,-Math.cos(phase));
  const drive=Math.pow(recovery,1.55);
  const targetKnee=weight*((running?.18:.065)+(running?1.15:.72)*drive+.09*contact);
  const targetHip=-weight*(running?.73:.46)*swing-targetKnee*.47;
  const targetAnkle=-(targetHip+targetKnee)*(.89-.39*recovery)+weight*(.17*recovery-.09*swing);
  hip.rotation.x=damp(hip.rotation.x,targetHip,28,dt);
  knee.rotation.x=damp(knee.rotation.x,targetKnee,30,dt);
  ankle.rotation.x=damp(ankle.rotation.x,targetAnkle,30,dt);
}
export function animateHumanLegs(rig:CharacterRig,phase:number,motionRatio:number,running:boolean,dt:number,elapsed:number) {
  const weight=clamp(motionRatio,0,1);
  legPose(rig.leftLeg,rig.leftKnee,rig.leftAnkle,phase,weight,running,dt);
  legPose(rig.rightLeg,rig.rightKnee,rig.rightAnkle,phase+Math.PI,weight,running,dt);
  const bob=(running?.032:.018)*weight*Math.cos(phase*2-.28);
  const shift=.023*weight*Math.cos(phase)+.005*(1-weight)*Math.sin(elapsed*1.54);
  rig.torso.position.x=damp(rig.torso.position.x,shift,16,dt);
  rig.torso.rotation.z=damp(rig.torso.rotation.z,-shift*1.36,13,dt);
  rig.head.rotation.z=damp(rig.head.rotation.z,shift*.9,12,dt);
  // Estimate the support foot's reach from the two shin pivots and shoe sole.
  // Keep the pelvis on that support throughout stance, allowing flight at a run.
  const reach=(a:number,b:number,c:number)=>{
    const foot=a+b+c;
    return .38*Math.cos(a)+.34*Math.cos(a+b)+.108*Math.cos(foot)+Math.max(.15*Math.sin(foot),-.057*Math.sin(foot));
  };
  const support=Math.max(
    reach(rig.leftLeg.rotation.x,rig.leftKnee.rotation.x,rig.leftAnkle.rotation.x),
    reach(rig.rightLeg.rotation.x,rig.rightKnee.rotation.x,rig.rightAnkle.rotation.x));
  const hips=Math.max(running?.765:.754,support+.021)+(running?.043*weight*Math.sin(phase)**2:0);
  rig.leftLeg.position.y=rig.rightLeg.position.y=damp(rig.leftLeg.position.y,hips,38,dt);
  const idle=(1-weight)*Math.sin(elapsed*2.2)*.006;
  rig.torso.position.y=damp(rig.torso.position.y,hips+.26*bob+idle,13,dt);
}
export function humanArmSwing(phase:number,running:boolean,motionRatio:number) {
  return Math.sin(phase-.13)*(running?.65:.32)*clamp(motionRatio,0,1);
}
export function animateHumanElbows(rig:CharacterRig,phase:number,weight:number,running:boolean,dt:number,gesture=false,elapsed=0) {
  weight=clamp(weight,0,1);
  // Offset the two sides and the actors; the forearm follows the shoulder,
  // and the wrist relaxes a fraction of a stride after the forearm.
  const time=elapsed+rig.group.id*.173;
  for(const side of [-1,1]){
    const left=side<0,arm=left?rig.leftArm:rig.rightArm;
    const elbow=left?rig.leftElbow:rig.rightElbow,wrist=left?rig.leftWrist:rig.rightWrist;
    const wave=Math.sin(phase-.32)*side;
    const breath=Math.sin(time*1.72+side*.45);
    const beat=Math.sin(time*3.6+side)*.68+Math.sin(time*5.24+side*.5)*.32;
    const resting=.155+.036*breath+clamp(-arm.rotation.x*.35,0,.49);
    const talking=(left?.53:.76)+.23*beat;
    const bend=(gesture?talking:resting)*(1-weight)+weight*((running?1.01:.33)+wave*(running?.21:.14));
    elbow.rotation.x=damp(elbow.rotation.x,-bend,16,dt);
    elbow.rotation.z=damp(elbow.rotation.z,-side*(gesture?.14+.09*beat:.055),11,dt);
    arm.rotation.y=damp(arm.rotation.y,-side*(gesture?.25+.1*beat:.07+.025*breath),9,dt);
    wrist.rotation.x=damp(wrist.rotation.x,.069*breath+weight*.15*side*Math.sin(phase-.78)+(gesture?.19*beat:0),12,dt);
    wrist.rotation.y=damp(wrist.rotation.y,side*(gesture?.38+.18*beat:.1+.07*breath),10,dt);
    wrist.rotation.z=damp(wrist.rotation.z,side*(.035+.07*wave*weight+(gesture?.12*beat:0)),10,dt);
  }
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
  animateHumanElbows(rig,phase,weight,running,dt,false,elapsed);
  rig.leftArm.rotation.x=damp(rig.leftArm.rotation.x,swing+(running?.34:.1)*weight,12,dt);
  rig.rightArm.rotation.x=damp(rig.rightArm.rotation.x,-swing+(running?.34:.1)*weight,12,dt);
  rig.leftArm.rotation.z=damp(rig.leftArm.rotation.z,-.145-.045*weight,10,dt);
  rig.rightArm.rotation.z=damp(rig.rightArm.rotation.z,.145+.045*weight,10,dt);
  rig.torso.rotation.x=damp(rig.torso.rotation.x,(running?.14:.035)*weight,11,dt);
  rig.torso.rotation.y=damp(rig.torso.rotation.y,.115*Math.sin(phase)*weight+.021*(1-weight)*Math.sin(elapsed*1.17),12,dt);
  rig.head.rotation.x=damp(rig.head.rotation.x,-(running?.09:.02)*weight,11,dt);
  rig.head.rotation.y=damp(rig.head.rotation.y,-.089*Math.sin(phase)*weight+.09*(1-weight)*Math.sin(elapsed*.82),11,dt);
}
