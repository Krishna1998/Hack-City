import * as THREE from 'three';
import type { CityBuilding } from './cityLayout';
import { sculptedPositions } from './sculptedMeshes.generated';

type Style = 'deco' | 'glass' | 'warehouse' | 'hotel' | 'cafe' | 'garage' | 'entertainment' | 'motel' | 'retail';
interface Design { style: Style; floors: number; floor: number; ground: number; stone: number; trim: number; glass: number; roof: number; }
const designs: Record<string, Design> = {
  'downtown-bank': {style:'deco',floors:5,floor:3.0,ground:4.1,stone:0xe0cdb0,trim:0xa4856f,glass:0x315b61,roof:0xab8d75},
  'rooftop-tower': {style:'glass',floors:8,floor:3.0,ground:4,stone:0xc4b7a2,trim:0x507c7a,glass:0x356c76,roof:0x807f79},
  'neon-arcade': {style:'entertainment',floors:3,floor:3.1,ground:3.8,stone:0xdfa58d,trim:0x386b67,glass:0x26585e,roof:0x986957},
  'club-mirage': {style:'entertainment',floors:2,floor:3.4,ground:4.0,stone:0xe5d2b8,trim:0xa86251,glass:0x435f63,roof:0xa48770},
  'dock-warehouse': {style:'warehouse',floors:1,floor:3.3,ground:4.9,stone:0x9da69c,trim:0x466e6a,glass:0x33575a,roof:0x6a7873},
  'cyber-hotel': {style:'hotel',floors:6,floor:3.0,ground:4.3,stone:0xf2d9b5,trim:0x437971,glass:0x3a6668,roof:0xc1a58a},
  'midnight-cafe': {style:'cafe',floors:1,floor:3.2,ground:3.7,stone:0xf0d0ac,trim:0x377568,glass:0x315f62,roof:0xb99172},
  'ocean-motel': {style:'motel',floors:3,floor:2.8,ground:3.2,stone:0xf3d5ac,trim:0x388e82,glass:0x35767e,roof:0xb29b79},
  'neon-garage': {style:'garage',floors:1,floor:2.8,ground:4.6,stone:0xc5ad94,trim:0x497d73,glass:0x35666c,roof:0x8c8875},
  'marina-lounge': {style:'retail',floors:2,floor:3.2,ground:3.8,stone:0xf1dab9,trim:0x397e75,glass:0x286c72,roof:0xba9a7c},
  'synth-records': {style:'retail',floors:1,floor:3.0,ground:3.7,stone:0xe3c5a8,trim:0xb66f5b,glass:0x3b6565,roof:0xb1977c},
  'apex-tower': {style:'glass',floors:6,floor:3.1,ground:4.2,stone:0xbec5b8,trim:0x6e9690,glass:0x34727e,roof:0x82908a},
};
type Box = [x:number,y:number,z:number,w:number,h:number,d:number];
function batch(group:THREE.Group, material:THREE.Material, boxes:Box[], shadow=false) {
  if(!boxes.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,boxes.length);
  const matrix=new THREE.Matrix4();
  for(let i=0;i<boxes.length;i++) {
    const [x,y,z,w,h,d]=boxes[i];
    mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.castShadow=shadow; mesh.receiveShadow=true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}
function material(color:number,roughness=.7,metalness=.1) {
  return new THREE.MeshStandardMaterial({color,roughness,metalness});
}

function surfaceTexture(maxAniso:number) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!,image=ctx.createImageData(256,256);
  let seed=6621;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const fine=(seed/4294967296-.5)*20;
    // Architectural precast concrete / cut-stone panel courses + subtle weathering
    const hJoint = y % 64 < 2 ? -22 : y % 64 === 2 ? 7 : 0;
    const vJoint = (x + (Math.floor(y / 64) % 2) * 64) % 128 < 2 ? -15 : 0;
    const subtleStreak = Math.sin(x * 0.14) * 3.5 + Math.cos(y * 0.08) * 3;
    const tone=Math.max(150, Math.min(252, 224 + fine + hJoint + vJoint + subtleStreak));
    const index=(y*256+x)*4;
    image.data[index]=tone;image.data[index+1]=tone-5;image.data[index+2]=tone-12;image.data[index+3]=255;
  }
  ctx.putImageData(image,0,0);
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,maxAniso);
  return tex;
}

/** Procedural warm interior window texture simulating rooms, ceiling fixtures, and Venetian blinds */
function interiorWindowTexture(maxAniso:number) {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  const grad=ctx.createLinearGradient(0,0,0,128);
  grad.addColorStop(0,'#fff3d6');
  grad.addColorStop(0.28,'#e8c68e');
  grad.addColorStop(0.72,'#8f6b47');
  grad.addColorStop(1,'#3a2b22');
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,128,128);
  // Subtle recessed ceiling light bar + warm desk lamp glow
  ctx.fillStyle='rgba(255,250,235,0.68)';
  ctx.fillRect(18,8,92,10);
  // Subtle vertical interior curtain / office partition shadow
  ctx.fillStyle='rgba(20,16,28,0.28)';
  ctx.fillRect(0,0,22,128);
  ctx.fillRect(108,0,20,128);
  // Faint horizontal Venetian blind slats across upper half
  ctx.fillStyle='rgba(30,22,20,0.16)';
  for(let y=16;y<58;y+=7) ctx.fillRect(0,y,128,2);
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=Math.min(4,maxAniso);
  return tex;
}
function tiledBuildingGeometry(w:number,h:number,d:number) {
  const geo=new THREE.BoxGeometry(w,h,d);
  const uv=geo.getAttribute('uv');
  for(let i=0;i<uv.count;i++){
    const side=Math.floor(i/4);
    const sx=side<2?d:w,sy=side===2||side===3?d:h;
    uv.setXY(i,uv.getX(i)*sx/3.5,uv.getY(i)*sy/3.5);
  }
  return geo;
}
function signTexture(label:string, accent:string, aniso:number) {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=80;
  const c=canvas.getContext('2d')!;
  const bg=c.createLinearGradient(0,0,0,80);
  bg.addColorStop(0,'#305b57');
  bg.addColorStop(1,'#263e38');
  c.fillStyle=bg;c.fillRect(0,0,512,80);
  c.fillStyle='#ba9472';c.fillRect(0,0,512,3);
  c.fillStyle='#1f342e';c.fillRect(0,76,512,4);
  c.fillStyle=accent;c.fillRect(14,64,484,3);
  c.shadowColor=accent;c.shadowBlur=3;
  c.fillStyle='#f8f6e8';
  c.font='600 35px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.fillText(label,256,35,472);
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;
  return t;
}
let canopyGeometry: THREE.BufferGeometry | undefined;
function canopyMesh(mat:THREE.Material,width:number) {
  if(!canopyGeometry) {
    canopyGeometry=new THREE.BufferGeometry();
    canopyGeometry.setAttribute('position',new THREE.Float32BufferAttribute(sculptedPositions.awning,3));
    canopyGeometry.computeVertexNormals();canopyGeometry.computeBoundingSphere();
  }
  const mesh=new THREE.Mesh(canopyGeometry,mat);
  mesh.scale.set(width,.38,1.4);mesh.castShadow=true;return mesh;
}

// Conservative height for camera occlusion (including roof details).
export function cityBuildingHeight(b: CityBuilding) {
  const profile = designs[b.id] ?? designs['synth-records'];
  return profile.ground + profile.floors * profile.floor +
    (profile.style === 'glass' ? 4.7 : 2.7);
}

/** Each landmark has a distinct architectural language, floor heights and real 3D fenestration.
 * Batched glass, mullions, stonework and roof details keep draw calls bounded by material. */
export function createCityBuilding(b:CityBuilding, scale:number, maxAniso:number) {
  const profile=designs[b.id]??designs['synth-records'];
  const w=b.w/scale,d=b.h/scale;
  const h=profile.ground+profile.floors*profile.floor;
  const group=new THREE.Group();
  group.name=b.id;
  group.position.set((b.x+b.w/2)/scale,0,(b.y+b.h/2)/scale);
  const facadeTex=surfaceTexture(maxAniso);
  const wall=material(profile.stone,.86,.04);
  wall.map=facadeTex;wall.bumpMap=facadeTex;wall.bumpScale=.055;
  const trim=material(profile.trim,.42,.52);
  const roof=material(profile.roof,.88,.14);
  roof.bumpMap=facadeTex;roof.bumpScale=.03;
  // Architectural curtain-wall tinted glass with true sky/horizon reflections
  const glass=new THREE.MeshPhysicalMaterial({
    color:profile.glass,
    roughness:.09,
    metalness:.26,
    clearcoat:.95,
    clearcoatRoughness:.08,
    envMapIntensity:1.25,
  });
  const roomTex=interiorWindowTexture(maxAniso);
  const lit=new THREE.MeshStandardMaterial({
    color:0xfff1d6,
    map:roomTex,
    emissive:0xffcc80,
    emissiveMap:roomTex,
    emissiveIntensity:.32,
    roughness:.24,
    metalness:.14,
  });
  const inset=material(0x39423d,.82,.08);
  const neon=new THREE.MeshStandardMaterial({color:b.neonColor,emissive:b.neonColor,emissiveIntensity:.38,roughness:.55});
  const body=new THREE.Mesh(tiledBuildingGeometry(w,h,d),wall);
  body.position.y=h/2;body.castShadow=true;body.receiveShadow=true;group.add(body);
  const frame:Box[]=[],panes:Box[]=[],occupied:Box[]=[],recess:Box[]=[],roofParts:Box[]=[],lights:Box[]=[],stoneParts:Box[]=[];
  const industrial=profile.style==='garage'||profile.style==='warehouse';
  const low=industrial||profile.style==='cafe'||profile.style==='retail';
  const tower=profile.style==='glass';
  const hospitality=profile.style==='hotel'||profile.style==='motel';
  const facade=(side:number,u:number,y:number,span:number,height:number,depth:number,offset:number):Box=>{
    if(side===0||side===2) return [u,y,(side===0?1:-1)*(d/2+offset),span,height,depth];
    return [(side===1?1:-1)*(w/2+offset),y,u,depth,height,span];
  };
  // Ground plinth and narrow roof parapet. All main solids remain within original footprint.
  for(let side=0;side<4;side++) {
    const width=side%2===0?w:d;
    const p=(arr:Box[],u:number,y:number,span:number,ht:number,depth=.12,offset=.04)=>arr.push(facade(side,u,y,span,ht,depth,offset));
    p(stoneParts,0,.16,width,.32,.14,.045);
    p(frame,0,profile.ground-.12,width,.22,.18,.06);
    p(frame,0,h-.13,width,.27,.20,.06);
    p(roofParts,0,h+.24,width,.48,.21,.02);

    // Upper storeys use glass panes rather than a repetitive painted window texture.
    const target=industrial?3.4:tower?1.8:profile.style==='deco'?2.6:2.7;
    const columns=Math.max(3,Math.floor((width-1)/target));
    const pitch=(width-1.0)/columns;
    for(let f=0;f<profile.floors;f++) {
      const cy=profile.ground+(f+.5)*profile.floor;
      if(!industrial) {
        p(stoneParts,0,profile.ground+f*profile.floor+.12,width,.16,.16,.065);
      }
      for(let c=0;c<columns;c++) {
        const u=(c-(columns-1)/2)*pitch;
        const tall=tower||profile.style==='deco';
        const ph=industrial?.92:profile.floor*(tall?.78:.64);
        const pw=pitch*(tower?.88:industrial?.82:hospitality?.66:.69);
        p(recess,u,cy,pw+.13,ph+.16,.10,.045);
        const litWindow=((c*17+f*23+side*13+b.id.length*7)%19)<(industrial?2:5);
        p(litWindow?occupied:panes,u,cy,pw,ph,.08,.115);
        p(frame,u,cy,.06,ph,.10,.165);
        if(!industrial) p(frame,u,cy-ph/2-.06,pw+.17,.10,.22,.13);
        if(hospitality && (side===0||side===2) && f>0) {
          p(stoneParts,u,cy-ph/2-.23,pw+.24,.18,.62,.31);
          p(frame,u,cy-ph/2+.13,pw+.24,.055,.055,.61);
          p(frame,u-pw*.47,cy-ph/2-.02,.045,.32,.055,.61);
          p(frame,u+pw*.47,cy-ph/2-.02,.045,.32,.055,.61);
        }
      }
      if(tower) p(frame,0,profile.ground+f*profile.floor,width,.105,.22,.04);
    }
    // Vertical corner and structural pilasters give facades depth.
    if(!industrial) {
      const pilasters=profile.style==='deco'?Math.max(4,Math.floor(width/4.5)):tower?columns+1:Math.max(3,Math.floor(width/6));
      for(let i=0;i<pilasters;i++) {
        const u=(i/(pilasters-1)-.5)*(width-.46);
        p(frame,u,(h+profile.ground)/2,profile.style==='deco'?.38:.14,h-profile.ground,.17,.11);
      }
    } else {
      // Corrugated metal cladding and loading bays distinguish industrial buildings.
      for(let u=-width*.5+.28;u<width*.5;u+=.71) p(frame,u,profile.ground*.54,.045,profile.ground*.80,.07,.055);
    }

    const mainFace = side===0 || (side===1 && industrial);
    if(industrial && mainFace) {
      const bays=Math.max(2,Math.min(5,Math.floor(width/5.5)));
      const pitch=(width-1.8)/bays;
      for(let i=0;i<bays;i++) {
        const u=(i-(bays-1)/2)*pitch,bw=pitch*.76;
        p(recess,u,1.82,bw,3.35,.13,.10);
        for(let row=0;row<10;row++) p(frame,u,.35+row*.30,bw-.15,.21,.09,.19);
        p(stoneParts,u,3.58,bw+.28,.18,.28,.14);
        p(lights,u,3.78,bw*.50,.065,.11,.20);
      }
    } else {
      // Storefront windows and recessed doors on street-level retail / office bases.
      const cols=Math.max(3,Math.floor((width-1.4)/3.2));
      const pitch=(width-1.2)/cols;
      for(let i=0;i<cols;i++) {
        const u=(i-(cols-1)/2)*pitch;
        const entrance=mainFace&&i===Math.floor(cols/2);
        const gh=entrance?2.80:profile.ground*.58;
        const yy=entrance?gh*.5+.13:gh*.5+.54;
        const span=pitch*.77;
        p(recess,u,yy,span+.14,gh+.16,.11,.045);
        p((profile.style==='cafe'&&mainFace&&!entrance)?occupied:panes,u,yy,span,gh,.09,.125);
        p(frame,u,yy,.075,gh,.10,.18);
        p(frame,u,yy+.35,span,.065,.10,.18);
        if(entrance) {
          p(frame,u-span*.10,1.18,.045,.38,.12,.21);
          p(frame,u+span*.10,1.18,.045,.38,.12,.21);
        }
      }
      if(profile.style==='deco'&&mainFace) {
        for(let i=-3;i<=3;i++) p(stoneParts,i*width*.13,profile.ground*.5,.52,profile.ground,.46,.20);
      }
      if(mainFace) p(stoneParts,0,profile.ground-.33,width*.92,.27,.46,.18);
    }
  }
  // Rooftops: layered crowns, roof equipment, and thin accent lines, not neon boxes.
  roofParts.push([0,h+.29,0,w*.76,.58,d*.72]);
  if(tower||profile.style==='deco'||profile.style==='hotel') {
    roofParts.push([0,h+1.24,0,w*.58,1.40,d*.60],[w*.06,h+2.28,-d*.05,w*.35,.68,d*.39]);
    if(tower) {
      roofParts.push([w*.07,h+3.3,-d*.05,.18,2.45,.18]);
      lights.push([w*.07,h+4.54,-d*.05,.28,.19,.28]);
    }
  } else {
    const count=Math.max(2,Math.floor(w/7));
    for(let i=0;i<count;i++) {
      const x=(i-(count-1)/2)*3.1;
      roofParts.push([x,h+.85,-d*.18,1.8,1.05,1.65]);
      for(let j=0;j<4;j++) frame.push([x,h+.85,-d*.18-.84+j*.09,1.5,.10,.05]);
    }
  }
  if(low||profile.style==='entertainment'||hospitality) {
    const canopy=canopyMesh(trim,Math.min(w*.62,12));
    canopy.position.set(0,profile.ground-.58,d/2+.54);group.add(canopy);
    lights.push([0,profile.ground-.67,d/2+1.13,Math.min(w*.59,11.5),.055,.07]);
  }
  // Refined sign mounted over entrance, not oversized lettering across the windows.
  if(b.label) {
    const sw=Math.min(w*.64,Math.max(5.4,b.label.length*.36));
    const sh=sw*80/512;
    const signMat=new THREE.MeshBasicMaterial({map:signTexture(b.label,b.neonColor,maxAniso)});
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(sw,sh),signMat);
    const y=profile.ground+.26;
    sign.position.set(0,y,d/2+.24);group.add(sign);
    if(industrial) {
      const sideSign=sign.clone();sideSign.rotation.y=Math.PI/2;
      sideSign.position.set(w/2+.24,y,0);group.add(sideSign);
    }
  }
  batch(group,trim,frame);
  batch(group,glass,panes);
  batch(group,lit,occupied);
  batch(group,inset,recess);
  batch(group,roof,roofParts,true);
  batch(group,wall,stoneParts);
  batch(group,neon,lights);
  return group;
}
