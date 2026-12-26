import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface VehicleVisualOptions{
  bodyHex:string;accentHex:string;isPolice?:boolean;isSports?:boolean;style?:string;shadowTex:THREE.Texture;
  kind?:'car'|'bike';
  bikeStyle?:'sportbike'|'cruiser'|'dirtbike'|'scooter'|'caferacer';
}
const paint=(hex:string|number)=>new THREE.Color(hex);
const carMat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.18,metalness:.48,clearcoat:1.0,clearcoatRoughness:.10,iridescence:.22,iridescenceIOR:1.35,envMapIntensity:1.55});
const rubber=paint(0x15191e),chrome=paint(0xa8b2bd),glass=paint(0x163249),black=paint(0x182029);
type V3=[number,number,number];
function tint(geo:THREE.BufferGeometry,color:THREE.Color) {
  const n=geo.getAttribute('position').count,c=new Float32Array(n*3);
  for(let i=0;i<n;i++)color.toArray(c,i*3);
  geo.setAttribute('color',new THREE.BufferAttribute(c,3));return geo;
}
function mesh(group:THREE.Group,geo:THREE.BufferGeometry,color:THREE.Color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const m=new THREE.Mesh(tint(geo,color),carMat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;group.add(m);return m;
}
function box(group:THREE.Group,c:THREE.Color,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
  return mesh(group,new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
}
/** A continuous, rounded sculpted surface. Every profile is a cross section perpendicular to +Z. */
function loft(sections:{z:number;points:V3[];colors:THREE.Color[]}[]) {
  const pos:number[]=[],col:number[]=[],uv:number[]=[],idx:number[]=[];
  const stride=sections[0].points.length;
  for(let j=0;j<sections.length;j++){
    const section=sections[j];
    for(let k=0;k<stride;k++){
      const [x,y]=section.points[k];pos.push(x,y,section.z);
      section.colors[k].toArray(col,col.length);uv.push(k/stride,j/(sections.length-1));
    }
  }
  for(let j=0;j<sections.length-1;j++)for(let k=0;k<stride;k++){
    const a=j*stride+k,b=j*stride+(k+1)%stride,c=a+stride,d=b+stride;idx.push(a,b,c,b,d,c);
  }
  // Fully closed front and rear, rather than separate flat bumper boxes.
  for(const j of [0,sections.length-1]){
    const ring=sections[j],center=pos.length/3;
    pos.push(0,ring.points.reduce((a,p)=>a+p[1],0)/stride,ring.z);
    ring.colors[0].toArray(col,col.length);uv.push(.5,j===0?0:1);
    for(let k=0;k<stride;k++){
      const a=j*stride+k,b=j*stride+(k+1)%stride;
      if(j===0)idx.push(center,b,a);else idx.push(center,a,b);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function addLoft(group:THREE.Group,sections:Parameters<typeof loft>[0]) {
  const m=new THREE.Mesh(loft(sections),carMat);m.castShadow=true;group.add(m);return m;
}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
function interp(z:number,rows:number[][],column:number){
  for(let i=1;i<rows.length;i++)if(z<=rows[i][0])return lerp(rows[i-1][column],rows[i][column],(z-rows[i-1][0])/(rows[i][0]-rows[i-1][0]));
  return rows[rows.length-1][column];
}
/** Sculpted continuous hood/trunk, rounded fenders and cut-out wheel arches. */
function bodyShell(group:THREE.Group,len:number,wid:number,color:THREE.Color,sport:boolean,retro:boolean,far=false){
  const h=wid/2;
  const profiles=[[-.5,.69,.69],[-.47,.88,.77],[-.39,.98,.88],[-.28,1,.91],[-.15,.98,.91],
    [0,.965,.92],[.17,.99,.91],[.30,1,.90],[.39,.96,sport?.84:.89],[.47,.86,.77],[.5,.71,.68]];
  const zSet=new Set(profiles.map(row=>row[0]*len));
  for(const wheel of [-len*.31,len*.31])for(const delta of (far?[-.44,0,.44]:[-.44,-.31,0,.31,.44]))zSet.add(wheel+delta);
  const rows=[...zSet].sort((a,b)=>a-b);
  const shade=(m:number)=>color.clone().multiplyScalar(m);
  const sections=rows.map(z=>{
    const u=z/len,hw=h*interp(u,profiles,1),top=interp(u,profiles,2)+(retro?.015:0);
    const distance=Math.min(Math.abs(z-len*.31),Math.abs(z+len*.31));
    const arch=distance<.44?.39+Math.sqrt(Math.max(0,.44*.44-distance*distance)):.30;
    const sideBottom=Math.max(.30,arch);
    const mid=Math.max(sideBottom+.012,top-.15);
    const pts:V3[]=[[0,.25,0],[hw*.70,.25,0],[hw*.91,sideBottom,0],[hw,Math.min(top-.045,mid),0],
      [hw*.92,top-.012,0],[hw*.70,top+.018,0],[0,top+.034,0],[-hw*.70,top+.018,0],
      [-hw*.92,top-.012,0],[-hw,Math.min(top-.045,mid),0],[-hw*.91,sideBottom,0],[-hw*.70,.25,0]];
    const colors=[shade(.34),shade(.39),shade(.52),shade(.92),shade(1.30),shade(1.08),shade(1.02),shade(1.08),shade(1.30),shade(.92),shade(.52),shade(.39)];
    return {z,points:pts,colors};
  });
  addLoft(group,sections);
}
function cabin(group:THREE.Group,len:number,wid:number,body:THREE.Color,sport:boolean,style:string,far=false){
  const retro=style==='turbo-banshee',luxury=style==='apex-skyline',roadster=style==='sunset-roadster';
  const roof=sport?(retro?1.38:roadster?1.27:luxury?1.50:style==='cyber-drift'?1.42:style==='viper-interceptor'?1.31:1.37):1.52;
  const rear=retro?-.27:style==='cyber-drift'?-.26:-.30,front=roadster?.17:style==='viper-interceptor'?.20:.24;
  const profile=[[rear,.68,.90,0],[-.21,.78,roof-.13,.38],[-.125,.77,roof,.54],[.025,.76,roof,.56],[.095,.75,roof-.08,.49],[front,.80,.90,0]];
  const sections=profile.map(([z,width,y,topWidth])=>{
    const h=wid/2,base=.90;
    const pts:V3[]=[[h*width,base,0],[h*(width*.97),lerp(base,y,.21),0],[h*(topWidth||width*.85),y-.017,0],
      [h*(topWidth||width*.85)*.68,y+.005,0],[0,y+.015,0],[-h*(topWidth||width*.85)*.68,y+.005,0],
      [-h*(topWidth||width*.85),y-.017,0],[-h*(width*.97),lerp(base,y,.21),0],[-h*width,base,0],[0,base-.025,0]];
    const isRoof=z>-.20&&z<.10;
    const cols=[glass.clone().multiplyScalar(.75),glass,glass.clone().lerp(paint(0x93c9e0),.30),isRoof?body:glass.clone().multiplyScalar(1.3),
      isRoof?body:glass.clone().multiplyScalar(1.45),isRoof?body:glass.clone().multiplyScalar(1.3),
      glass.clone().lerp(paint(0x93c9e0),.30),glass,glass.clone().multiplyScalar(.75),black];
    return {z:z*len,points:pts,colors:cols};
  });
  addLoft(group,sections);
  // Realistic pillar/door outlines on both sides; no transparent layers.
  if(!far)for(const sign of [-1,1]){
    box(group,body,sign*wid*.333,1.07,-len*.037,.032,Math.max(.29,roof-.98),.065,0,0,sign*.22);
    box(group,black,sign*wid*.476,.58,-len*.015,.012,.39,.015);
    if(!sport||luxury)box(group,black,sign*wid*.475,.61,-len*.18,.012,.36,.015);
    box(group,chrome,sign*wid*.483,.76,-len*.09,.022,.035,.17);
    const mirror=new THREE.SphereGeometry(1,9,6).scale(.13,.065,.115);
    mesh(group,mirror,body,sign*wid*.52,1.02,len*.135);
    box(group,black,sign*wid*.475,.995,len*.135,.12,.04,.07);
  }
  return roof;
}
function wheelGeometry(side:number){
  const parts:THREE.BufferGeometry[]=[];
  const add=(g:THREE.BufferGeometry,c:THREE.Color)=>parts.push(tint(g,c));
  // Lathed rounded rubber tyre and split-spoke inset metal rim, all one mesh.
  const lathe=new THREE.LatheGeometry([
    new THREE.Vector2(.245,-.136),new THREE.Vector2(.329,-.155),new THREE.Vector2(.367,-.128),
    new THREE.Vector2(.385,-.071),new THREE.Vector2(.385,.071),new THREE.Vector2(.367,.128),
    new THREE.Vector2(.329,.155),new THREE.Vector2(.245,.136)
  ],24).rotateZ(Math.PI/2);
  add(lathe,rubber);
  add(new THREE.CylinderGeometry(.241,.241,.278,12).rotateZ(Math.PI/2),paint(0x323d46));
  const ring=new THREE.TorusGeometry(.218,.014,5,24).rotateY(Math.PI/2).translate(side*.153,0,0);
  add(ring,chrome);
  for(let k=0;k<5;k++){
    const t=k*Math.PI*2/5;
    for(const branch of [-1,1]){
      add(new THREE.BoxGeometry(.024,.020,.174).rotateX(branch*.18).translate(side*.155,0,.129).rotateX(t),chrome);
    }
    add(new THREE.BoxGeometry(.015,.023,.023).translate(side*.17,0,.043).rotateX(t),black);
  }
  add(new THREE.CylinderGeometry(.054,.054,.322,8).rotateZ(Math.PI/2),chrome);
  const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());
  if(!g)throw new Error('Vehicle wheel geometry merge failed');return g;
}
const wheelCache=new Map<number,THREE.BufferGeometry>();
function getWheelGeo(side:number){let g=wheelCache.get(side);if(!g){g=wheelGeometry(side);wheelCache.set(side,g);}return g;}

export function buildVehicleVisual(options:VehicleVisualOptions,falloff?:THREE.Texture,far=false){
  const group=new THREE.Group(),sport=!!options.isSports,police=!!options.isPolice,style=options.style??'';
  const len=sport?4.8:4.4,wid=sport?2.15:2,body=paint(options.bodyHex),accent=paint(options.accentHex);
  bodyShell(group,len,wid,body,sport,style==='turbo-banshee',far);
  const roof=cabin(group,len,wid,body,sport,style,far);
  const bumper=paint(0x20262e);
  // Front fascia shaped and set into the body rather than bright cube lamps.
  box(group,black,0,.53,len*.497,wid*.53,.18,.06);
  if(!far)box(group,chrome,0,.55,len*.506,wid*.48,.025,.028);
  box(group,bumper,0,.31,len*.475,wid*.91,.09,.13);
  box(group,bumper,0,.37,-len*.477,wid*.86,.12,.12);
  for(const sign of [-1,1]){
    if(!far)box(group,black,sign*wid*.31,.69,len*.489,wid*.28,.13,.07,0,sign*.12,sign*.035);
    box(group,paint(0xf2f6ff),sign*wid*.31,.70,len*.509,wid*.23,.065,.025,0,sign*.12,sign*.035);
    if(!far)box(group,paint(0xe9a952),sign*wid*.44,.682,len*.48,.07,.06,.04,0,sign*.2);
    if(!far)box(group,black,sign*wid*.31,.71,-len*.491,wid*.29,.15,.075,0,sign*-.12);
    box(group,paint(0xd83143),sign*wid*.31,.73,-len*.51,wid*.24,.075,.032,0,sign*-.12);
    if(!far)box(group,paint(0x55212a),sign*wid*.30,.66,-len*.509,wid*.22,.025,.025);
    if(!far)box(group,paint(0x272c31),sign*wid*.456,.324,0,.07,.055,len*.40);
    if(!far&&!police) box(group,accent,sign*wid*.483,.56,0,.017,.022,len*.38);
  }
  if(!far)box(group,paint(0xd7dad5),0,.55,-len*.515,.39,.122,.035);
  if(!far)box(group,black,0,.55,-len*.524,.22,.035,.008);
  if(!far&&sport&&style!=='apex-skyline'&&style!=='sunset-roadster'){
    box(group,body,0,1.10,-len*.43,wid*.85,.045,.24,.04);
    for(const sign of [-1,1])box(group,black,sign*wid*.30,.97,-len*.43,.055,.225,.115);
  }
  if(!far){
    // Integrated grille, rear diffuser and paired exhausts share the body batch.
    for(const y of [.461,.503,.545,.587])box(group,paint(0x5a6c70),0,y,len*.508,wid*.45,.013,.019);
    for(const x of [-.31,-.16,0,.16,.31])box(group,black,x,.318,-len*.483,.03,.13,.25);
    for(const side of [-1,1]){
      const X=side*wid;
      mesh(group,new THREE.CylinderGeometry(.071,.068,.16,12).rotateX(Math.PI/2),chrome,X*.31,.342,-len*.493);
      mesh(group,new THREE.CircleGeometry(.055,12).rotateY(Math.PI),rubber,X*.31,.342,-len*.493-.081);
      box(group,paint(0xff3442).multiplyScalar(2.5),X*.31,.735,-len*.515,.412,.021,.024);
      box(group,paint(0xdaf5ff).multiplyScalar(2.2),X*.309,.706,len*.514,.373,.023,.022);
      box(group,chrome,X*.403,.91,-len*.025,.023,.021,len*.428);
      box(group,paint(0x222833),X*.50,1.022,len*.135-.093,.143,.067,.023);
      box(group,chrome,X*.50,1.023,len*.135-.109,.122,.052,.013);
      if(sport){
        box(group,black,X*.24,.925,len*.318,.16,.019,.34,.09);
        box(group,accent,X*.458,.342,0,.046,.025,len*.393);
      }
    }
  }
  if(!far){
    const rear=style==='turbo-banshee'?-.27:style==='cyber-drift'?-.26:-.30;
    // Tapered rear glass with heated-glass lines and painted C-pillars.
    const glassBase=rear*len;
    for(let j=1;j<6;j++){
      const t=j/6;
      box(group,paint(0x557084),0,.907+t*(roof-1.03),glassBase+( -.21*len-glassBase)*t-.007,
        wid*(.53-.16*t),.009,.012);
    }
    const rail=(a:V3,b:V3,r:number,c:THREE.Color)=>{
      const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
      const mid=start.clone().lerp(end,.5),dir=end.sub(start);
      const tube=mesh(group,new THREE.CylinderGeometry(r,r,dir.length(),7),c,mid.x,mid.y,mid.z);
      tube.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    };
    for(const side of [-1,1]){
      const x=wid*side;
      rail([x*.322,.91,glassBase],[x*.192,roof-.115,-.21*len],.044,body);
      rail([x*.192,roof-.115,-.21*len],[x*.271,roof,-.125*len],.041,body);
      rail([x*.271,roof,-.125*len],[x*.28,roof,.025*len],.028,body);
      rail([x*.28,roof,.025*len],[x*.245,roof-.08,.095*len],.025,body);
      const front=style==='sunset-roadster'?.17:style==='viper-interceptor'?.20:.24;
      rail([x*.245,roof-.08,.095*len],[x*.34,.90,front*len],.028,body);
    }
    box(group,paint(0xff2836),0,.945,glassBase-.009,.36,.025,.04);
    box(group,paint(0x14171e),0,.699,-len*.505,wid*.38,.091,.045);
    box(group,chrome,0,.707,-len*.513,.12,.043,.012);
    for(let n=0;n<6;n++)box(group,black,(n-2.5)*.048,.549,-len*.522,.025,.06,.012);
  }
  const wheels:THREE.Mesh[]=[];
  const frontSteering:THREE.Group[]=[];
  for(const sign of [-1,1])for(const zSign of [-1,1]){
    if(far){
      mesh(group,new THREE.CylinderGeometry(.385,.385,.30,10).rotateZ(Math.PI/2),rubber,sign*wid*.45,.385,zSign*len*.31);
      mesh(group,new THREE.CylinderGeometry(.235,.235,.025,10).rotateZ(Math.PI/2),chrome,sign*(wid*.45+.155),.385,zSign*len*.31);
    }else{
      const wheel=new THREE.Mesh(getWheelGeo(sign),carMat);wheel.castShadow=true;
      if(zSign===1){
        // Separate yaw pivot: tyre continues rolling around its own axle while steering.
        const pivot=new THREE.Group();
        pivot.position.set(sign*wid*.45,.385,zSign*len*.31);
        pivot.add(wheel);group.add(pivot);frontSteering.push(pivot);
      }else{
        wheel.position.set(sign*wid*.45,.385,zSign*len*.31);group.add(wheel);
      }
      wheels.push(wheel);
    }
  }
  let sirenRed:THREE.Mesh|undefined,sirenBlue:THREE.Mesh|undefined;
  if(police){
    for(const side of [-1,1])box(group,paint(0xe6e9e8),side*wid*.488,.66,-len*.05,.019,.27,len*.31);
    box(group,black,0,roof+.03,-.08,1.18,.06,.25);
    if(far){
      box(group,paint(0xef4444),-.29,roof+.10,-.08,.45,.10,.22);
      box(group,paint(0x3b82f6),.29,roof+.10,-.08,.45,.10,.22);
    }else{
      sirenRed=new THREE.Mesh(new THREE.BoxGeometry(.45,.10,.22),new THREE.MeshStandardMaterial({color:0xef4444,emissive:0xef4444,emissiveIntensity:2.6,roughness:.2}));
      sirenBlue=new THREE.Mesh(new THREE.BoxGeometry(.45,.10,.22),new THREE.MeshStandardMaterial({color:0x3b82f6,emissive:0x3b82f6,emissiveIntensity:2.6,roughness:.2}));
      sirenRed.position.set(-.29,roof+.10,-.08);sirenBlue.position.set(.29,roof+.10,-.08);
      group.add(sirenRed,sirenBlue);
    }
  }
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(wid*1.46,len*1.26),new THREE.MeshBasicMaterial({map:options.shadowTex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.03;
  const underglowMat=new THREE.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:.55,roughness:.3});
  let headlightGlow:THREE.Mesh|undefined;
  if(!far){
    group.add(shadow);
    const glow=new THREE.Mesh(new THREE.BoxGeometry(wid*.85,.025,len*.62),underglowMat);glow.position.y=.24;group.add(glow);
    if(falloff){
      headlightGlow=new THREE.Mesh(new THREE.PlaneGeometry(wid*1.95,7.4),new THREE.MeshBasicMaterial({color:0xe0f2fe,transparent:true,opacity:.27,depthWrite:false,side:THREE.DoubleSide,map:falloff,blending:THREE.AdditiveBlending}));
      headlightGlow.rotation.x=-Math.PI/2;headlightGlow.position.set(0,.056,len/2+3.0);group.add(headlightGlow);
    }
  }else{
    // Low draw-call far proxy: one opaque merged geometry plus contact shadow.
    const parts:THREE.BufferGeometry[]=[];
    group.updateMatrixWorld(true);
    group.traverse(o=>{if(o instanceof THREE.Mesh&&o.material===carMat){
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      parts.push(g.applyMatrix4(o.matrixWorld));o.geometry.dispose();
    }});
    const proxy=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());
    group.clear();
    if(proxy)group.add(new THREE.Mesh(proxy,new THREE.MeshLambertMaterial({vertexColors:true})));
    group.add(shadow);
  }
  return {group,wheels,frontSteering,sirenRed,sirenBlue,headlightGlow,underglowMat};
}

/** Positive input is right (world heading increases, local Three.js yaw decreases). */
export function steerVehicleWheels(rig:{frontSteering:THREE.Group[]},input:number,dt:number) {
  const target=-THREE.MathUtils.clamp(input,-1,1)*.55;
  const blend=1-Math.exp(-15*Math.max(0,dt));
  for(const pivot of rig.frontSteering){
    const delta=target-pivot.rotation.y;
    pivot.rotation.y=Math.abs(delta)<.001?target:pivot.rotation.y+delta*blend;
  }
}
