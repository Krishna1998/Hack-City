import type { ParkedVehicle } from './cityLayout';
import type { Point, TrafficVehicle, VehiclePose } from './collision';

type Patrol = VehiclePose & {id:string; active:boolean};
type Candidate = ParkedVehicle | TrafficVehicle | Patrol;
export const isStreetCar=(id:string)=>id.startsWith('traffic-')||id.startsWith('hcpd-pursuit-');

// Keep the original rig and pose. The car becomes a normal parked car on exit.
function toDriveable(source:Candidate):ParkedVehicle {
  if ('maxSpeed' in source) return source;
  const police=!('isPolice' in source)||source.isPolice;
  const accent=police?'#38BDF8':'#E2E8F0';
  return {id:source.id, x:source.x, y:source.y, angle:source.angle,
    name:police?'HCPD Cruiser':'City Sedan',bodyColor:'color' in source?source.color:'#090F1E',
    stripeColor:accent, glowColor:accent, speed:0, maxSpeed:police?455:395};
}

export function nearestVehicle(p:Point,parked:ParkedVehicle[],traffic:TrafficVehicle[],patrol:Patrol[],
  clear:(car:Candidate,bodyId:string)=>boolean) {
  let distance=72;
  let selected:Candidate|undefined;
  for(const car of [...parked,...traffic,...patrol]){
    if('active' in car && car.active===false)continue;
    const d=Math.hypot(car.x-p.x,car.y-p.y);
    if(d>=distance)continue;
    const id='maxSpeed' in car?'vehicle:'+car.id:car.id;
    if(!clear(car,id))continue;
    distance=d;selected=car;
  }
  if(!selected)return null;
  const vehicle=toDriveable(selected);
  const source='maxSpeed' in selected?null:selected;
  return {vehicle,source};
}
