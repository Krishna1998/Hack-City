import assert from 'node:assert/strict';
import {nearestVehicle,isStreetCar} from '../../src/game/vehicleAccess.ts';
import {INITIAL_VEHICLES} from '../../src/game/cityLayout.ts';
import {createAmbientTraffic,clearSegment,createDynamicCollisionIndex,vehicleShape,createCollisionWorld,circle,PLAYER_RADIUS,findVehicleExit} from '../../src/game/collision.ts';
const p={x:1098,y:1825};
const patrol=Array.from({length:4},(_,i)=>({id:'hcpd-pursuit-'+i,active:true,x:1100,y:1848,angle:0}));
const world=createCollisionWorld();
for(const item of [...INITIAL_VEHICLES,...createAmbientTraffic(),...patrol]){
  const car={...item,x:1100,y:1848,angle:0};
  const parked='maxSpeed' in car?[car]:[],traffic='vx' in car?[car]:[],police=car.id.startsWith('hcpd-')?[car]:[];
  const ambient=!parked.length;
  const bodyId=ambient?car.id:'vehicle:'+car.id;
  const index=createDynamicCollisionIndex([{id:bodyId,shape:vehicleShape(car,ambient)}]);
  const blocked=(v,id)=>world.blocked(circle(v.x,v.y,PLAYER_RADIUS),{dynamicIndex:index,ignoreId:id});
  const available=()=>nearestVehicle(p,parked,traffic,police,(v,id)=>clearSegment(p,v,q=>blocked(q,id)));
  assert.equal(nearestVehicle(p,parked,traffic,police,()=>false),null);
  const {vehicle,source}=available();
  assert.equal(vehicle.id,car.id);
  assert.equal(isStreetCar(vehicle.id),ambient);
  if(source){
    source.active=false;
    assert.equal(available(),null);
    assert.equal(vehicle.name,car.isPolice||police.length?'HCPD Cruiser':'City Sedan');
    parked.push(vehicle);
  }
  const pos=findVehicleExit(vehicle,q=>blocked(q),q=>blocked(q,bodyId));
  assert.ok(pos);
  assert.equal(nearestVehicle(pos,parked,traffic,police,()=>true).vehicle,vehicle);
}
console.log('PASS 6 parked, 12 traffic and 4 pursuit cars: entry, blocked doors, exit, re-entry.');
