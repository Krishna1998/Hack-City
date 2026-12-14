import assert from 'node:assert/strict';
import { steerWalkInput, isPoliceCollisionIncident, collisionWantedLevel } from '../../src/game/drivingRules.ts';
import { createCollisionWorld, circle, vehicleShape, moveWalker, moveVehicle, PLAYER_RADIUS } from '../../src/game/collision.ts';
import { PIER_RECT, EAST_PIER_RECT, WATER_RECT } from '../../src/game/cityLayout.ts';

// Held inputs should rotate every tick, not merely once per keydown. Rotation
// stays consistent across frame rates and releasing the key stops rotation.
for (const hz of [30,60,120]) {
  for (const right of [false,true]) {
    let heading=0, total=0, x=0, y=0;
    for (let i=0;i<hz*3;i++) {
      const next=steerWalkInput(heading,true,false,!right,right,1/hz);
      total+=Math.atan2(Math.sin(next.angle-heading),Math.cos(next.angle-heading));
      heading=next.angle;
      x+=next.vx/hz; y+=next.vy/hz;
    }
    assert.ok(Math.abs(total-(right?1:-1)*7.8)<1e-9, 'Held key must continuously steer through full revolutions');
    assert.ok(Math.hypot(x,y)<1, 'Walking and turning must curve instead of moving straight');
    const released=steerWalkInput(heading,true,false,false,false,1/hz);
    assert.ok(Math.abs(released.angle-heading)<1e-9);
  }
}
const pivot=steerWalkInput(0,false,false,true,false,1/60);
assert.ok(pivot.angle<0 && pivot.vx===0 && pivot.vy===0,'Turn in place');
const reverse=steerWalkInput(0,false,true,false,false,1/60);
assert.equal(reverse.vx,-1);
for (const kind of ['speeding','crash','dialogue','city_event','property_collision','ordinary_vehicle_collision']) {
  assert.equal(isPoliceCollisionIncident(kind),false,kind+' cannot create a police case');
  assert.equal(collisionWantedLevel(0,kind),0);
}
for (const kind of ['civilian_collision','npc_collision','officer_collision']) {
  assert.equal(isPoliceCollisionIncident(kind),true,kind+' must create a police case');
}

// Both visible pier entrances are accessible from the boulevard to their tips.
// Park, exit or walk back to shore, but never cross open water.
const world=createCollisionWorld();
const walkBlocked=p=>world.blocked(circle(p.x,p.y,PLAYER_RADIUS),{allowPier:true});
const driveBlocked=p=>world.blocked(vehicleShape(p),{allowPier:true});
for(const pier of [PIER_RECT,EAST_PIER_RECT]){
  const x=pier.x+pier.w/2, start={x,y:pier.y-80}, target={x,y:pier.y+pier.h-45};
  const foot=moveWalker(start,0,target.y-start.y,walkBlocked);
  assert.ok(!foot.hit && Math.abs(foot.y-target.y)<.01,'Walk onto '+x+' pier');
  const car=moveVehicle({...start,angle:Math.PI/2},target.y-start.y,0,driveBlocked);
  assert.ok(!car.hit && Math.abs(car.y-target.y)<.01,'Drive onto '+x+' pier');
  const reverseToStreet=moveVehicle(car,start.y-target.y,0,driveBlocked);
  assert.ok(!reverseToStreet.hit&&Math.abs(reverseToStreet.y-start.y)<.01,'Reverse off the pier');
  const footBack=moveWalker(foot,0,start.y-target.y,walkBlocked);
  assert.ok(!footBack.hit&&Math.abs(footBack.y-start.y)<.01,'Walk off the pier');
  const beyond=moveVehicle(car,100,0,driveBlocked);
  assert.ok(beyond.hit && !driveBlocked(beyond),'Vehicle must stop before ocean');
  assert.ok(walkBlocked({x:pier.x-15,y:WATER_RECT.y+50}),'Foot cannot walk into sea beside pier');
  assert.ok(driveBlocked({x:pier.x-40,y:WATER_RECT.y+70,angle:Math.PI/2}),'Car cannot drive into sea beside pier');
}
console.log('PASS: 30/60/120Hz held turning, police collision-only rules, and both walkable/drivable pier corridors.');

for(const kind of ['npc_collision','officer_collision','civilian_collision']){
  for(let heat=0;heat<=5;heat++)assert.equal(collisionWantedLevel(heat,kind),Math.min(5,heat+1));
}
