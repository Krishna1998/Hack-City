import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Original, low-poly human forms. All opaque surfaces share a single vertex-colour
 * material. A compact skeleton deforms the continuous limbs in one body draw.
 * No external model service, heavy shader or per-frame geometry allocation. */
export type HumanVariant = 'player'|'marco'|'elena'|'marcus'|'meera'|'aarav'|'zoya'|'rohan'|'nisha'|'kabir'|'maya'|'devika'|'tariq'|'sid'|'citizen';
export interface CitizenAppearance {
  jacket:number; accent:number; pants:number; skin:number; hair:number;
  style?:'casual'|'athletic'|'business'|'service'|'delivery'|'creative';
  feminine?:boolean;
}
type Outfit='shirt'|'jacket'|'mechanic'|'apron'|'police'|'doctor'|'hoodie'|'suit'|'tech'|'chef'|'dj'|'elegant'|'captain'|'sport'|'delivery';
type Hair='swept'|'short'|'bun'|'long'|'bob'|'crop'|'cap'|'chef'|'pony';
interface Look {skin:number; hair:number; top:number; inner:number; pants:number; accent:number; outfit:Outfit; hairStyle:Hair; body:number; height:number; feminine?:boolean; beard?:boolean; ring:number}
const looks:Record<Exclude<HumanVariant,'citizen'>,Look> = {
  player:{skin:0xc99573,hair:0x211b19,top:0x163951,inner:0xffebd1,pants:0x252b38,accent:0xff704c,outfit:'jacket',hairStyle:'swept',body:1,height:1,beard:true,ring:0x52d9bf},
  marco:{skin:0xbd8969,hair:0x292322,top:0x46525b,inner:0x48504b,pants:0x343d44,accent:0x925844,outfit:'mechanic',hairStyle:'short',body:1.07,height:1.02,beard:true,ring:0x22d3ee},
  elena:{skin:0xe0b495,hair:0x2b1e1a,top:0xe4d9c9,inner:0x574538,pants:0x343b42,accent:0x765849,outfit:'apron',hairStyle:'bun',body:.91,height:.96,feminine:true,ring:0xf59e0b},
  marcus:{skin:0xb98b65,hair:0x201d1a,top:0x9c8b64,inner:0xa99a75,pants:0x8c7e5f,accent:0x554638,outfit:'police',hairStyle:'short',body:1.08,height:1.04,beard:true,ring:0xf43f8e},
  meera:{skin:0xd1a07e,hair:0x221e1e,top:0xf0f1e9,inner:0x357a78,pants:0x345e65,accent:0x505a5c,outfit:'doctor',hairStyle:'bun',body:.96,height:.96,feminine:true,ring:0x10b981},
  aarav:{skin:0xd5a178,hair:0x28201b,top:0x4785b4,inner:0xe8dfc8,pants:0x546172,accent:0xc77f43,outfit:'hoodie',hairStyle:'crop',body:.91,height:.72,ring:0x38bdf8},
  zoya:{skin:0xd7a784,hair:0x231b1a,top:0x284e50,inner:0x363636,pants:0x3c4b59,accent:0x935d61,outfit:'jacket',hairStyle:'long',body:.91,height:.96,feminine:true,ring:0xfb7185},
  rohan:{skin:0xc49371,hair:0x201b19,top:0x3f3342,inner:0xe7e5da,pants:0x34313a,accent:0x9a7b50,outfit:'suit',hairStyle:'swept',body:1,height:1.02,ring:0x10b981},
  nisha:{skin:0xc99b79,hair:0x252129,top:0x313b4a,inner:0x58666d,pants:0x313943,accent:0x557e81,outfit:'tech',hairStyle:'bob',body:.93,height:.97,feminine:true,ring:0x22d3ee},
  kabir:{skin:0xb9845f,hair:0x2c241e,top:0xe2ded2,inner:0xd3cbb8,pants:0x3b4143,accent:0x7a5140,outfit:'chef',hairStyle:'chef',body:1.11,height:1,beard:true,ring:0xf59e0b},
  maya:{skin:0xe2b79b,hair:0x2d232c,top:0x5c456a,inner:0xd9d3cc,pants:0x384048,accent:0x865e79,outfit:'dj',hairStyle:'bob',body:.94,height:.98,feminine:true,ring:0xe879f9},
  devika:{skin:0xd3a27e,hair:0x2b1d21,top:0x633744,inner:0xe4ceac,pants:0x4a333c,accent:0xb3945a,outfit:'elegant',hairStyle:'bun',body:.95,height:.98,feminine:true,ring:0xf43f8e},
  tariq:{skin:0xb98762,hair:0x69615c,top:0x394957,inner:0xd1caba,pants:0x46515c,accent:0xa38c58,outfit:'captain',hairStyle:'cap',body:1.1,height:1.02,beard:true,ring:0x38bdf8},
  sid:{skin:0xb98966,hair:0x252120,top:0xd3e2e5,inner:0xe4e5df,pants:0x3d4a57,accent:0x3c5672,outfit:'shirt',hairStyle:'short',body:.98,height:1,ring:0x38bdf8}
};
function citizenLook(p?:CitizenAppearance):Look {
  const style=p?.style??'casual',feminine=p?.feminine??false;
  const outfit:Outfit=style==='business'?'suit':style==='service'?'apron':style==='athletic'?'sport':style==='delivery'?'delivery':style==='creative'?'jacket':'shirt';
  return { skin:p?.skin??0xc99875,hair:p?.hair??0x2a2320,top:p?.jacket??0x52646c,
    inner:style==='business'?0xe2e1dc:0xd8d7cd,pants:p?.pants??0x414953,accent:p?.accent??0x77665a,
    outfit,hairStyle:feminine?(style==='business'?'bun':'pony'):'short',body:feminine?.92:1,height:feminine?.96:1,feminine,ring:0x38bdf8};
}

type C = THREE.Color;
type Ring = [y:number,rx:number,rz:number,zc?:number];
const tau=Math.PI*2;
const gaussian=(v:number,s:number)=>Math.exp(-(v*v)/(s*s));
const colour=(v:number)=>new THREE.Color(v);
const mix=(a:C,b:C,t:number)=>a.clone().lerp(b,THREE.MathUtils.clamp(t,0,1));
const faceBase=[0xb6896d,0xab7c5f,0x926951,0xbb8d6f,0xbb8a6d,0xb38569];
const facesByVariant:Record<Exclude<HumanVariant,'citizen'>,number>={player:0,marco:1,elena:3,marcus:1,meera:4,aarav:5,zoya:3,rohan:0,nisha:3,kabir:1,maya:3,devika:4,tariq:2,sid:0};
const faceMaterials=new WeakMap<THREE.Texture,THREE.MeshStandardMaterial>();
function faceMaterial(sceneKey:THREE.Texture) {
  let mat=faceMaterials.get(sceneKey);
  if(!mat){
    // Tests run without a DOM; browsers load the tiny bundled asset, not a remote service.
    const texture=typeof window!=='undefined'&&typeof document?.createElementNS==='function'
      ?new THREE.TextureLoader().load(new URL('../assets/human-faces.webp',import.meta.url).href)
      :new THREE.Texture();
    texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;
    mat=new THREE.MeshStandardMaterial({map:texture,vertexColors:true,roughness:.86,metalness:0});
    // Approximate skin scattering with a warm, wrapped diffuse lobe near the terminator.
    mat.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
         float ndl=dot(normal,directionalLights[0].direction);
         float wrap=smoothstep(-.58,.25,ndl)*(1.-smoothstep(.1,.76,ndl));
         outgoingLight+=directionalLights[0].color*diffuseColor.rgb*vec3(.115,.048,.028)*wrap;
        #endif
        #include <opaque_fragment>`);
    };
    mat.userData.humanFaceAtlas=true;
    faceMaterials.set(sceneKey,mat);
  }
  return mat;
}
// One tiny original fabric weave shared across clothing, footwear and hair.
const weaveData=new Uint8Array(32*32*4);
for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4,v=244+Math.round(5*Math.sin(x*Math.PI/2)*Math.cos(y*Math.PI/2)+3*Math.sin(x*17+y*13));
  weaveData[i]=weaveData[i+1]=weaveData[i+2]=v;weaveData[i+3]=255;
}
const weave=new THREE.DataTexture(weaveData,32,32);
weave.wrapS=weave.wrapT=THREE.RepeatWrapping;weave.repeat.set(3,3);
weave.magFilter=THREE.LinearFilter;weave.minFilter=THREE.LinearMipmapLinearFilter;
weave.generateMipmaps=true;weave.needsUpdate=true;
const material=new THREE.MeshStandardMaterial({vertexColors:true,map:weave,roughness:.86,metalness:0});
const pos=(obj:THREE.Object3D,x:number,y:number,z:number)=>{obj.position.set(x,y,z);return obj;};

/** Indexed rings create an unbroken silhouette, with smooth normals across the seam.
 * Shading and garment wrinkles are baked into vertices, not shader passes. */
function surface(parent:THREE.Object3D, rows:Ring[], segments:number, base:C,
  shape?:(x:number,y:number,z:number,a:number,row:number)=>[number,number,number],
  tint?:(x:number,y:number,z:number,a:number,row:number)=>C, seamAtBack=false) {
  const vertices:number[]=[],colours:number[]=[],indices:number[]=[],uv:number[]=[];
  const stride=segments+(seamAtBack?1:0);
  for(let j=0;j<rows.length;j++){
    const [y,rx,rz,zc=0]=rows[j];
    for(let k=0;k<stride;k++){
      const a=k*tau/segments-(seamAtBack?Math.PI:0);let x=rx*Math.sin(a),z=rz*Math.cos(a)+zc;
      let yy=y;
      if(shape)[x,yy,z]=shape(x,y,z,a,j);
      vertices.push(x,yy,z);const c=tint?tint(x,yy,z,a,j):base;
      colours.push(c.r,c.g,c.b);uv.push(k/segments,j/(rows.length-1));
    }
  }
  for(let j=0;j<rows.length-1;j++)for(let k=0;k<segments;k++){
    const a=j*stride+k,b=j*stride+(seamAtBack?k+1:(k+1)%segments),c=a+stride,d=b+stride;
    // theta increases from the front towards the right; tangent × up points outward.
    indices.push(a,b,c,b,d,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  const m=new THREE.Mesh(g,material);m.castShadow=true;parent.add(m);return m;
}
function piece(parent:THREE.Object3D,g:THREE.BufferGeometry,c:C,x:number,y:number,z:number,rx=0,ry=0,rz=0) {
  const n=g.getAttribute('position').count, colors=new Float32Array(n*3);
  for(let i=0;i<n;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const m=new THREE.Mesh(g,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;parent.add(m);return m;
}
function oval(p:THREE.Object3D,c:C,x:number,y:number,z:number,w:number,h:number,d:number,seg=10,rows=7,rot=0){
  return piece(p,new THREE.SphereGeometry(1,seg,rows).scale(w,h,d),c,x,y,z,0,0,rot);
}
function box(p:THREE.Object3D,c:C,x:number,y:number,z:number,w:number,h:number,d:number,rot=0){
  return piece(p,new THREE.BoxGeometry(w,h,d),c,x,y,z,0,0,rot);
}
/** Thin flat fabric panels follow the front curvature, no floating box accessories. */
function panel(p:THREE.Object3D,c:C,rows:Array<[y:number,left:number,right:number,z:number]>,depth=.012) {
  const vs:number[]=[],idx:number[]=[],colors:number[]=[],uv:number[]=[];
  for(let j=0;j<rows.length;j++){
    const [y,l,r,z]=rows[j];
    for(let k=0;k<5;k++){
      const t=k/4,x=THREE.MathUtils.lerp(l,r,t);
      vs.push(x,y,z-depth*(Math.abs(t-.5)*2)**2);uv.push(t,j/(rows.length-1));
      const shade=c.clone().multiplyScalar(.96+.04*Math.sin(t*Math.PI));colors.push(shade.r,shade.g,shade.b);
    }
  }
  for(let j=0;j<rows.length-1;j++)for(let k=0;k<4;k++){
    const a=j*5+k,b=a+1,c=a+5,d=c+1;idx.push(a,b,c,b,d,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,material);m.castShadow=true;p.add(m);return m;
}
function line(p:THREE.Object3D,c:C,points:[number,number,number][],r=.008){
  const curve=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)));
  return piece(p,new THREE.TubeGeometry(curve,Math.max(4,points.length*2),r,5,false),c,0,0,0);
}

/** No bump/PBR map fetch or alpha hair cards. Hair volumes and skin details are solid geometry. */
function makeHead(p:THREE.Object3D,l:Look,s:C,h:C,accent:C,small:boolean,face:number,sceneKey:THREE.Texture) {
  const segments=small?18:28;
  const rows:Ring[]=[
    [-.146,.006,.016,.023],[-.139,.042,.045,.022],[-.122,.071,.066,.013],[-.098,.095,.089,.004],
    [-.069,.109,.102,0],[-.04,.117,.109,-.003],[-.012,.119,.11,-.005],[.016,.12,.111,-.008],
    [.042,.121,.113,-.009],[.068,.119,.113,-.011],[.093,.115,.108,-.011],[.12,.098,.092,-.012],
    [.145,.072,.07,-.014],[.163,.033,.036,-.014],[.168,.002,.002,-.014]
  ];
  const shade=colour(faceBase[face]);
  const tint=new THREE.Color(Math.min(1.15,s.r/shade.r),Math.min(1.15,s.g/shade.g),Math.min(1.15,s.b/shade.b));
  const headMesh=surface(p,rows,segments,tint,(x,y,z,a)=>{
    const front=Math.max(0,Math.cos(a))**7,ax=Math.abs(x);
    const nose=.041*gaussian(x,.024)*gaussian(y+.012,.051)+.021*gaussian(x,.027)*gaussian(y+.035,.014);
    const sockets=-.013*gaussian(ax-.053,.034)*gaussian(y-.026,.018);
    const cheeks=.011*gaussian(ax-.069,.035)*gaussian(y+.023,.028);
    const mouth=.010*gaussian(x,.046)*gaussian(y+.082,.018);
    return [x,y,z+front*(nose+sockets+cheeks+mouth)];
  },undefined,true);
  const uv=headMesh.geometry.getAttribute('uv'),positions=headMesh.geometry.getAttribute('position');
  const tileX=(face%3)*256,tileY=Math.floor(face/3)*256;
  for(let i=0;i<uv.count;i++){
    const u=(tileX+2+uv.getX(i)*251)/768;
    const v=1-(tileY+2+((.168-positions.getY(i))/.314)*251)/512;
    uv.setXY(i,u,v);
  }
  uv.needsUpdate=true;
  headMesh.material=faceMaterial(sceneKey);
  if(l.feminine)headMesh.scale.x=.96;
  // The photographed eyes, lips, brows and facial hair are baked into the albedo.
  // Ears and nose contours remain genuine 3-D geometry; no floating eye spheres.
  for(const sign of [-1,1]){
    oval(p,s,sign*.117,-.018,-.004,.021,.038,.019,8,6);
    oval(p,mix(s,shade,.28),sign*.128,-.019,.007,.010,.023,.008,8,5);
  }
  // Scalp with a non-flat hairline, curved temples and baked strands.
  const hairRows:Ring[]=[[-.052,.118,.111,-.017],[-.008,.127,.122,-.018],[.044,.13,.125,-.017],
    [.089,.124,.12,-.014],[.13,.11,.104,-.012],[.166,.076,.079,-.012],[.186,.037,.043,-.014],[.189,.002,.002,-.014]];
  surface(p,hairRows,segments,h,(x,y,z,a,j)=>{
    const front=Math.max(0,Math.cos(a));
    const lift=(.140*front**.8)*(1-j/(hairRows.length-1))**1.4;
    const wave=(l.hairStyle==='swept'?.021:.008)*Math.sin(a*5+.9)*(j>1?1:.4);
    return [x,y+lift+wave,z];
  },(_x,_y,_z,a,j)=>h.clone().multiplyScalar(.83+.17*(.5+.5*Math.sin(a*8+j*.7))));
  if(l.hairStyle==='long'||l.hairStyle==='bob'||l.hairStyle==='pony'){
    const y=l.hairStyle==='long'?-.115:-.082;
    oval(p,h,0,y,-.10,.113,l.hairStyle==='long'?.19:.12,.078,12,9);
    for(const sign of [-1,1])oval(p,h,sign*.105,-.035,-.025,.032,l.hairStyle==='long'?.12:.075,.06,10,7,sign*.10);
  }
  if(l.hairStyle==='bun')oval(p,h,0,.087,-.136,.068,.072,.063,12,8);
  if(l.hairStyle==='swept'||l.hairStyle==='crop'){
    for(const [i,x] of [-.070,-.029,.015,.054].entries())oval(p,mix(h,colour(0x615147),.08+i*.014),x,.146+.013*Math.sin(i*1.15),.041-i*.009,.045,.038,.063,10,6,-.48+i*.13);
  }
  if(l.hairStyle==='cap'||l.hairStyle==='chef'){
    const cap=l.hairStyle==='chef'?colour(0xe3ddd0):colour(0x2d3b46);
    surface(p,[[.106,.119,.113],[.122,.129,.12],[.17,.13,.116],[.194,.103,.09],[.198,.003,.003]],16,cap);
    if(l.hairStyle==='cap')oval(p,colour(0x252c32),0,.116,.127,.104,.013,.066,12,5);
  }
  if(l.outfit==='dj'){
    const headphone=colour(0x343239);
    for(const sign of [-1,1])oval(p,headphone,sign*.138,-.012,-.002,.022,.046,.033,10,6);
    line(p,headphone,[[-.135,.025,-.004],[-.105,.165,-.008],[0,.20,-.015],[.105,.165,-.008],[.135,.025,-.004]],.010);
  }
  if(l.outfit==='tech'){
    // Practical earbud rather than an emissive visor.
    oval(p,accent,.135,-.013,.012,.012,.018,.012,8,5);
  }
}

export function createHumanCharacter(variant:HumanVariant,shadowTex:THREE.Texture,palette?:CitizenAppearance){
  const l=variant==='citizen'?citizenLook(palette):looks[variant];
  const group=new THREE.Group(),torso=new THREE.Bone(),head=new THREE.Group();
  const leftLeg=new THREE.Bone(),rightLeg=new THREE.Bone(),leftArm=new THREE.Bone(),rightArm=new THREE.Bone();
  const face=variant==='citizen'?(l.feminine?3:0):facesByVariant[variant];
  // Blend skin tone towards the face albedo to avoid a visible face/neck seam.
  const s=mix(colour(l.skin),colour(faceBase[face]),.77),hair=colour(l.hair),top=colour(l.top),inner=colour(l.inner),pants=colour(l.pants),accent=colour(l.accent);
  const shoes=colour(l.outfit==='sport'||l.outfit==='hoodie'||variant==='player'||variant==='zoya'?0xc8c8bd:0x383638);
  const sole=colour(0x383b3d),belt=colour(0x443d37),stitch=mix(top,colour(0x2d3438),.30);
  const bw=l.body,small=variant==='citizen';
  const child=variant==='aarav';
  const isOpen=['jacket','suit','doctor','tech','dj','elegant','captain'].includes(l.outfit);
  const shortSleeve=['apron','chef','sport'].includes(l.outfit)||l.outfit==='police';
  // Keep the original world-space gameplay pivots; only geometry and visual height differ.
  torso.position.y=.84;head.position.set(0,.833,0);
  head.scale.set(child?.98:(l.feminine?.83:.87)*(l.body*.22+.78),child?.98:.86,child?.98:.89);
  group.add(leftLeg,rightLeg,torso);torso.add(leftArm,rightArm,head);
  // Ground shadow and existing mutable emotion locator.
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.55,1.55),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.03;group.add(shadow);
  let ringMesh:THREE.Mesh|undefined;
  if(variant!=='citizen'){
    ringMesh=new THREE.Mesh(new THREE.RingGeometry(.72,.88,32),new THREE.MeshBasicMaterial({color:l.ring,transparent:true,opacity:variant==='player'?.45:.75,side:THREE.DoubleSide,depthWrite:false}));
    ringMesh.rotation.x=-Math.PI/2;ringMesh.position.y=.04;group.add(ringMesh);
  }
  // Natural rounded torso: pelvis, waist, ribcage, shoulder slope and collar.
  const hip=l.feminine?.215:.195;
  const shoulder=l.feminine?.208:.235;
  const hem=l.outfit==='doctor'?-.13:l.outfit==='apron'||l.outfit==='chef'?-.07:isOpen?-.075:.025;
  // Pelvis follows the thighs, so the garment does not hang through the groin.
  surface(torso,[[-.10,.051*bw,.060,-.02],[-.078,.145*bw,.085,-.014],[-.015,hip*bw,.109],[.06,(hip-.006)*bw,.12],[.085,.167*bw,.108]],16,pants);
  const clothRows:Ring[]=[
    [hem,hip*bw,.124],[hem+.012,hip*bw,.126],[Math.max(.04,hem+.023),hip*bw,.127],
    [.095,(hip-.007)*bw,.124],[.13,.175*bw,.116],[.23,(l.feminine?.152:.183)*bw,.111],
    [.34,(l.feminine?.174:.20)*bw,.125],[.45,shoulder*bw,.142],
    [.53,shoulder*bw,.136],[.573,(shoulder-.015)*bw,.117],[.62,.163*bw,.094],
    [.67,.072,.068],[.688,.052,.052]
  ];
  surface(torso,clothRows,small?14:24,top,(x,y,z,a,j)=>{
    const wr=.006*Math.sin(j*1.8+a*4)+.004*Math.sin(j*2.4-a*6);
    return [x*(1+wr*4),y,z+wr*Math.cos(a)];
  },(x,y,_z,a,j)=>{
    const fold=.90+.095*Math.sin(a*5+j*2.5)+.055*Math.cos(9*a-j);
    let c=top.clone().multiplyScalar(fold*(.69+.32*Math.abs(Math.cos(a))));
    if(j<=1||j===12)c=mix(c,stitch,.74);
    if(variant==='player'&&j>=8&&j<11)c=colour(0xf1d9ad).multiplyScalar(fold);
    if(variant==='player'&&j===7)c=accent.clone();
    const front=Math.cos(a)>.58;
    if(front&&isOpen){
      const opening=.035+Math.max(0,y-.24)*.18;
      if(Math.abs(x)<opening)c=inner.clone();
    }
    return c;
  });
  // Curved embroidered sunset on the jacket back, sewn into the same skin.
  if(variant==='player'){
    for(let row=0;row<9;row++){
      const y=.196+row*.021,r=.099*Math.sqrt(1-((row-4)/4.6)**2);
      const z=-.124-(y-.19)*.084;
      const badge=panel(torso,mix(accent,colour(0xffcf77),row/9),[[y,-r,r,z],[y+.015,-r,r,z-.001]],-.014);
      badge.geometry.scale(-1,1,1);
    }
    for(const side of [-1,1])box(torso,stitch,side*.144,.108,-.083,.024,.078,.028);
  }
  // Neck joins face at anatomical level; simple collar opening.
  surface(torso,[[.625,.058,.057],[.66,.061,.056],[.733,.054,.052],[.765,.046,.045],[.78,.035,.035]],12,s);
  if(l.outfit==='apron'||l.outfit==='chef'){
    panel(torso,accent,[[-.105,-.19,.19,.145],[.10,-.18,.18,.151],[.33,-.126,.126,.156],[.51,-.102,.102,.154]],.020);
    for(const side of [-1,1])line(torso,accent,[[side*.09,.46,.156],[side*.115,.57,.121],[side*.12,.62,.081]],.014);
    panel(torso,mix(accent,stitch,.15),[[.03,-.10,.10,.157],[.14,-.103,.103,.160]],.008);
  } else if(l.outfit==='hoodie'){
    oval(torso,top,0,.57,-.103,.128,.132,.086,12,8);
    panel(torso,mix(top,stitch,.13),[[.085,-.11,.11,.132],[.18,-.151,.151,.124]],.01);
    for(const side of [-1,1])line(torso,inner,[[side*.026,.62,.105],[side*.042,.50,.147],[side*.04,.41,.148]],.007);
    box(torso,accent,0,.30,-.202,.28,.34,.15);
  } else if(isOpen){
    for(const side of [-1,1]){
      // Folded lapels, chest pocket, seams for a real jacket/coat silhouette.
      const a=side<0?-1:1;
      panel(torso,mix(top,colour(0xe9e5da),.025),[[.37,a<0?-.046:.022,a<0?-.022:.046,.151],[.50,a<0?-.094:.044,a<0?-.044:.094,.153],[.612,a<0?-.058:.027,a<0?-.027:.058,.117]],.004);
      line(torso,stitch,[[side*.073,.48,.148],[side*.045,.31,.14],[side*.018,.06,.133]],.004);
    }
    if(l.outfit==='suit'||l.outfit==='elegant'){
      panel(torso,accent,[[.19,-.022,.022,.134],[.51,-.018,.018,.155],[.56,-.027,.027,.145]],.002);
      panel(torso,inner,[[.44,.119,.179,.123],[.47,.115,.179,.127]],.001);
    }
    if(l.outfit==='doctor'){
      panel(torso,mix(top,stitch,.08),[[.26,.105,.18,.137],[.36,.105,.18,.142]],.008);
      line(torso,colour(0x4d5557),[[-.055,.65,.093],[-.10,.51,.146],[-.075,.39,.162],[0,.345,.162],[.071,.45,.155],[.055,.65,.093]],.008);
      oval(torso,colour(0x81888b),0,.345,.164,.024,.024,.009,9,5);
    }
    if(l.outfit==='tech'||l.outfit==='dj'){
      line(torso,accent,[[-.151,.37,.13],[-.102,.39,.151],[-.062,.39,.154]],.006);
    }
  } else {
    // Overlapping button placket, folded shirt collar (no neon costume details).
    line(torso,stitch,[[0,.10,.134],[0,.34,.14],[0,.53,.149]],.004);
    for(const side of [-1,1]){
      panel(torso,mix(top,colour(0xffffff),.07),[[.56,side<0?-.07:.022,side<0?-.022:.07,.141],[.638,side<0?-.055:.012,side<0?-.012:.055,.106]],.003);
    }
    for(const y of [.19,.31,.43])oval(torso,mix(top,stitch,.55),0,y,.144,.010,.010,.004,7,4);
    if(l.outfit==='mechanic'||l.outfit==='police'||l.outfit==='delivery'){
      for(const side of [-1,1])panel(torso,mix(top,stitch,.17),[[.31,side*.115-.047,side*.115+.047,.145],[.405,side*.115-.05,side*.115+.05,.147]],.006);
      panel(torso,accent,[[.415,.07,.165,.147],[.44,.07,.165,.147]],.002);
      if(l.outfit==='police')for(const side of [-1,1])box(torso,accent,side*.165,.603,.005,.105,.019,.059);
    }
    if(variant==='sid'){
      panel(torso,accent,[[.19,-.019,.019,.145],[.51,-.016,.016,.151],[.56,-.028,.028,.14]],.002);
      line(torso,accent,[[-.061,.62,.117],[.09,.394,.156],[.061,.62,.117]],.005);
      box(torso,inner,.09,.34,.168,.056,.082,.008);
    }
  }
  if(l.outfit==='shirt'||l.outfit==='police'||l.outfit==='mechanic'){
    surface(torso,[[-.012,hip*bw,.124],[.021,hip*bw,.126]],18,belt);
    box(torso,colour(0x89837b),0,.004,.13,.054,.035,.012);
  }

  for(const [i,leg] of [leftLeg,rightLeg].entries()){
    const sign=i===0?-1:1;leg.position.set(sign*.109*bw,.84,0);
    const rows:Ring[]=[[-.746,.055,.063,.003],[-.715,.066,.068,0],[-.64,.064,.067,-.012],
      [-.54,.074,.081,-.018],[-.45,.077,.086,-.009],[-.36,.081,.088,.008],
      [-.27,.088,.094,.008],[-.16,.097*bw,.105,-.002],[-.05,.105*bw,.108,0],[.025,.101*bw,.102]];
    surface(leg,rows,small?12:16,pants,(x,y,z,a,j)=>{
      const fold=.008*Math.sin(j*2.1+a*2)*Math.max(.15,gaussian(y+.43,.26));
      return [x+fold*Math.sin(a),y,z+fold*Math.cos(a)];
    },(_x,_y,_z,a,j)=>pants.clone().multiplyScalar((.87+.13*Math.sin(a*3+j*1.6))*(j===1?.62:1)));
    // Shoes have toe box, heel and shaped outsole, not cuboids.
    surface(leg,[[-.828,.058,.103,.046],[-.81,.073,.145,.05],[-.79,.074,.148,.05]],14,sole);
    surface(leg,[[-.789,.073,.145,.05],[-.758,.071,.139,.049],[-.728,.063,.098,.02],[-.704,.054,.063,.002]],14,shoes);
    if(variant==='player'){
      box(leg,accent,0,-.766,-.09,.081,.026,.013);
      box(leg,top,sign*.075,-.213,.004,.051,.147,.142);
      box(leg,stitch,sign*.092,-.161,.005,.038,.04,.15);
    }
    if(!small&&variant!=='marcus'&&variant!=='tariq'){
      for(const y of [-.742,-.755])line(leg,mix(shoes,colour(0xffffff),.22),[[-.028,y,.116],[0,y+.003,.126],[.028,y,.116]],.0035);
    }
  }
  for(const [i,arm] of [leftArm,rightArm].entries()){
    const sign=i===0?-1:1;arm.position.set(sign*(shoulder-.036)*bw,.552,0);
    const armRows:Ring[]=[[-.492,.034,.036],[-.445,.039,.041],[-.37,.045,.049],[-.284,.049,.056],
      [-.23,.052,.055],[-.135,.060,.066],[-.047,.073,.076],[.018,.065,.070],[.035,.049,.055],[.048,.031,.036],[.052,.001,.002]];
    surface(arm,armRows,small?10:14,top,(x,y,z,a,j)=>[x*(1+.035*Math.sin(j*2+a)),y,z],(_x,y,_z,a,j)=>{
      if(shortSleeve&&y<-.23)return s.clone().multiplyScalar(.89+.1*Math.cos(a));
      if(variant==='player'&&j===5)return accent;
      if(variant==='player'&&j>=6)return colour(0xe8d6b5);
      if(j===0||j===1)return stitch;
      return top.clone().multiplyScalar(.95+.05*Math.cos(a*3+j));
    });
    if(shortSleeve){
      surface(arm,[[-.24,.057,.058],[-.216,.058,.059]],12,mix(top,stitch,.14));
    }else{
      surface(arm,[[-.50,.038,.040],[-.466,.041,.043]],12,mix(top,stitch,.12));
    }
    // Thin wrist, palm and thumb, joined organic silhouette.
    oval(arm,s,0,-.53,.006,.039,.052,.029,10,7);
    for(let finger=0;finger<4;finger++){
      const length=[.032,.038,.036,.028][finger];
      oval(arm,s,sign*(finger-1.5)*.016,-.554-length*.74,.015+finger*.002,.009,length,.013,6,4);
    }
    oval(arm,s,-sign*.034,-.534,.024,.013,.028,.014,8,6,sign*.34);
    if(i===0&&!small)surface(arm,[[-.492,.044,.045],[-.475,.044,.045]],10,belt);
  }
  // Compact profession accessories (geometry baked with the same material).
  if(l.outfit==='mechanic'){
    line(rightArm,colour(0x9da4aa),[[0,-.55,.02],[0,-.55,.13],[0,-.55,.24]],.014);
    oval(rightArm,colour(0x9da4aa),0,-.55,.25,.035,.015,.027,8,5);
  }else if(l.outfit==='apron'){
    surface(rightArm,[[-.59,.031,.031,.075],[-.52,.041,.041,.075]],10,colour(0xe4dacf));
  }else if(l.outfit==='doctor'){
    box(rightArm,colour(0xe9e8dc),.025,-.64,.036,.09,.17,.075);
    box(rightArm,colour(0x9e5652),.025,-.64,.077,.038,.012,.004);
    box(rightArm,colour(0x9e5652),.025,-.64,.078,.012,.038,.004);
  }else if(l.outfit==='chef'){
    line(rightArm,colour(0x949b9a),[[0,-.55,.02],[0,-.55,.16],[0,-.55,.23]],.009);
    oval(rightArm,colour(0x949b9a),0,-.55,.24,.04,.014,.041,10,6);
  }else if(l.outfit==='delivery'){
    box(torso,accent,0,.34,-.175,.29,.30,.16);
  }else if(l.outfit==='tech'||variant==='zoya'||variant==='aarav'){
    box(rightArm,colour(0x373b40),0,-.56,.068,.065,.105,.016);
  }else if(variant==='sid'){
    box(rightArm,colour(0x47403a),.02,-.65,.06,.08,.16,.21);
  }
  // Compact GPU skin: bend the existing continuous meshes around real joints.
  // The head and ground markers stay separate for facial texture and emotion animation.
  const leftKnee=new THREE.Bone(),rightKnee=new THREE.Bone(),leftElbow=new THREE.Bone(),rightElbow=new THREE.Bone();
  const leftAnkle=new THREE.Bone(),rightAnkle=new THREE.Bone();
  leftKnee.position.y=rightKnee.position.y=-.38;
  leftElbow.position.y=rightElbow.position.y=-.25;
  leftAnkle.position.y=rightAnkle.position.y=-.34;
  leftLeg.add(leftKnee);rightLeg.add(rightKnee);leftKnee.add(leftAnkle);rightKnee.add(rightAnkle);
  leftArm.add(leftElbow);rightArm.add(rightElbow);
  const leftWrist=new THREE.Bone(),rightWrist=new THREE.Bone();
  leftWrist.position.y=rightWrist.position.y=-.244;
  leftElbow.add(leftWrist);rightElbow.add(rightWrist);
  const bones=[torso,leftLeg,rightLeg,leftArm,rightArm,leftKnee,rightKnee,leftElbow,rightElbow,leftAnkle,rightAnkle,leftWrist,rightWrist];
  group.updateMatrixWorld(true);
  const parts:THREE.BufferGeometry[]=[];
  const v=new THREE.Vector3();
  const blend=(y:number,center:number,width:number)=>1-THREE.MathUtils.smoothstep(y,center-width,center+width);
  for(const [parent,primary,kneeOrElbow,ankle] of [
    [torso,0,-1,-1],[leftLeg,1,5,9],[rightLeg,2,6,10],[leftArm,3,7,11],[rightArm,4,8,12],
  ] as [THREE.Bone,number,number,number][]){
    for(const obj of [...parent.children]){
      if(!(obj instanceof THREE.Mesh)||obj.material!==material)continue;
      const geo=obj.geometry.clone(),positions=geo.getAttribute('position');
      const skinIndex=new Uint16Array(positions.count*4),skinWeight=new Float32Array(positions.count*4);
      obj.updateMatrix();
      for(let i=0;i<positions.count;i++){
        v.fromBufferAttribute(positions,i).applyMatrix4(obj.matrix);
        const wrist=ankle>=11;
        const b=kneeOrElbow<0?0:blend(v.y,wrist?-.25:-.38,wrist?.065:.075);
        const c=ankle<0?0:wrist?blend(v.y,-.49,.024):blend(v.y,-.72,.05);
        skinIndex.set([primary,Math.max(primary,kneeOrElbow),Math.max(primary,ankle),0],i*4);
        skinWeight.set([1-b,b*(1-c),b*c,0],i*4);
      }
      geo.setAttribute('skinIndex',new THREE.BufferAttribute(skinIndex,4));
      geo.setAttribute('skinWeight',new THREE.BufferAttribute(skinWeight,4));
      geo.applyMatrix4(obj.matrixWorld);
      parts.push(geo);parent.remove(obj);obj.geometry.dispose();
    }
  }
  const combined=mergeGeometries(parts,false);
  parts.forEach(g=>g.dispose());
  if(!combined)throw new Error('Unable to merge human skin geometry');
  const body=new THREE.SkinnedMesh(combined,material);
  body.castShadow=true;body.frustumCulled=false; // root visibility is already managed by the city culler
  group.add(body);group.updateMatrixWorld(true);body.bind(new THREE.Skeleton(bones));
  makeHead(head,l,s,hair,accent,small,face,shadowTex);
  // A child gets an age-appropriate body height; no changes to movement/collision values.
  group.scale.set(child?.74:1,l.height,child?.74:1);
  return {group,leftLeg,rightLeg,leftArm,rightArm,torso,head,leftKnee,rightKnee,leftElbow,rightElbow,leftAnkle,rightAnkle,leftWrist,rightWrist,ringMesh};
}

/** Ambient pedestrians and indoor staff use the same efficient human renderer.
 * Roles already defined by the game's own data determine their clothing. */
const feminineCitizens = new Set(['cit-priya','cit-neha','cit-anjali','cit-zoya','cit-tanya','cit-simran','cit-diya','cit-pooja','staff-ananya','staff-sneha','hotel-meghna']);
export function citizenAppearanceForRole(palette:CitizenAppearance,id:string,role:string):CitizenAppearance {
  const style:CitizenAppearance['style']=
    /jogger/i.test(role)?'athletic':
    /delivery/i.test(role)?'delivery':
    /receptionist|analyst|clerk|manager|coordinator|commuter|concierge/i.test(role)?'business':
    /mixologist/i.test(role)?'service':
    /designer|musician|photographer|artist|DJ/i.test(role)?'creative':'casual';
  return {...palette,style,feminine:feminineCitizens.has(id)};
}
