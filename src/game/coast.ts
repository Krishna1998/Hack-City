import * as T from 'three';
import {BUILDINGS} from './cityLayout';

export const coastDemo=typeof window!=='undefined' && (new URLSearchParams(window.location.search).get('coast')==='1'||['file:', 'content:'].includes(window.location.protocol));

// Day-to-night promenade dressing. Batch solid details globally and cull shop signs locally.
export function addPromenade(scene:T.Scene){
 const root=new T.Group();root.name='Oceanfront • Night market';scene.add(root);
 const steel=new T.MeshLambertMaterial();
 const light=new T.MeshBasicMaterial({toneMapped:false});
 const flare=new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 const dummy=new T.Object3D();
 type Part=[number,number,number,number,number,number,string,number?];
 const frame:Part[]=[],neon:Part[]=[],bulbs:Part[]=[],halos:Part[]=[];
 function batch(parts:Part[],geo:T.BufferGeometry,material:T.Material){
   const mesh=new T.InstancedMesh(geo,material,parts.length);
   parts.forEach(([x,y,z,w,h,d,color,rot],i)=>{
     dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,rot||0);dummy.updateMatrix();
     mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(color));
   });mesh.computeBoundingSphere();root.add(mesh);
 }
 const glow=document.createElement('canvas');glow.width=glow.height=96;
 const ctx=glow.getContext('2d')!,g=ctx.createRadialGradient(48,48,0,48,48,48);
 for(const [s,a] of [[0,1],[.1,.64],[.3,.21],[.6,.05],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);flare.map=new T.CanvasTexture(glow);
 const colors=['#55f6ff','#ff526f','#fa67ca','#58eecc','#ffad54','#92aaff'];
 const names=['PIER 09','CINEMA','ARCADE','BAYVIEW','RESORT','MARINA'];
 const signs:T.Mesh[]=[];
 const wire='#202034',gold='#ffbd73';
 const fronts=BUILDINGS.filter(b=>b.y===1525);
 fronts.forEach((b,i)=>{
   const x=(b.x+b.w/2)/10,z=(b.y+b.h)/10,span=b.w/10-2,c=colors[i];
   const canvas=document.createElement('canvas');canvas.width=192;canvas.height=1024;
   const pen=canvas.getContext('2d')!;pen.fillStyle='#101025';pen.fillRect(0,0,192,1024);
   pen.shadowColor=c;pen.shadowBlur=26;pen.lineWidth=6;pen.strokeStyle=c;pen.strokeRect(9,9,174,1006);
   pen.font='900 122px sans-serif';pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle='#fff4eb';
   [...names[i]].forEach((ch,j)=>pen.fillText(ch,96,512+(j-(names[i].length-1)/2)*132));
   const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   const sign=new T.Mesh(new T.PlaneGeometry(1.12,2.55),new T.MeshBasicMaterial({map:tex,side:T.FrontSide,toneMapped:false}));
   const sx=x+span/2-.6;
   sign.position.set(sx,5.25,z+1.86);sign.rotation.y=-Math.PI/2;root.add(sign);signs.push(sign);
   const reverse=sign.clone();reverse.rotation.y=Math.PI/2;root.add(reverse);signs.push(reverse);
   // A single texture per block keeps the shop interiors behind the walkable pavement.
   const shop=document.createElement('canvas');shop.width=2048;shop.height=256;
   const a=shop.getContext('2d')!;
   a.fillStyle='#19152b';a.fillRect(0,0,2048,256);
   for(let bay=0;bay<5;bay++){
     const u=bay*410;
     const windowLight=a.createLinearGradient(0,0,0,256);
     windowLight.addColorStop(0,'#ffc58b');windowLight.addColorStop(.4,bay%2?'#603139':'#283247');windowLight.addColorStop(1,'#100f20');
     a.fillStyle=windowLight;a.fillRect(u+9,8,390,230);
     for(let m=0;m<3;m++){
       const px=u+70+m*135;
       a.fillStyle='#302636';a.fillRect(px,5,3,54);
       a.shadowColor='#ffad48';a.shadowBlur=24;a.fillStyle='#fff4b9';a.fillRect(px-20,55,42,9);a.shadowBlur=0;
       for(let row=0;row<3;row++){
         a.fillStyle='#c4835d';a.fillRect(px-52,118+row*28,103,3);
         for(let n=0;n<9;n++){
           const h=6+(n*17+bay*9+row*7)%16;
           a.fillStyle=['#f99161','#6c9999','#ffda9b','#523237'][(row+n+m)%4];
           a.fillRect(px-47+n*11,118+row*28-h,7,h);
         }
       }
     }
     a.fillStyle='#201521';a.fillRect(u,187,410,69);a.fillRect(u+201,0,6,256);
     a.fillStyle=c;a.fillRect(u+12,183,386,3);
     if(bay===2){
       a.fillStyle='#151528';a.fillRect(u+90,34,230,220);
       a.strokeStyle=gold;a.lineWidth=4;a.strokeRect(u+101,40,208,211);
       a.fillStyle=c;a.font='bold 32px sans-serif';a.textAlign='center';a.fillText(names[i],u+205,105);
       a.fillStyle=gold;a.fillRect(u+199,135,5,34);
     }
   }
   const display=new T.CanvasTexture(shop);display.colorSpace=T.SRGBColorSpace;display.anisotropy=4;
   const glass=new T.Mesh(new T.PlaneGeometry(span,2.92),new T.MeshBasicMaterial({map:display,toneMapped:false}));
   glass.position.set(x,1.5,z+.67);root.add(glass);signs.push(glass);
   for(const y of [4.12,6.38])frame.push([sx,y,z+1.02,.15,.12,2,wire]);
   for(const off of [-.57,.57])neon.push([sx,5.25,z+1.86+off,.055,2.55,.08,c]);
   for(const y of [3.5,3.75])neon.push([x,y,z+1.34,span,.065,.12,c]);
   frame.push([x,3.61,z+.73,span,.31,1.49,wire]);
   for(let k=-2;k<=2;k++){
     const px=x+k*span/5,w=span/5-.32;
     // Recessed light boxes, fabric canopy ribs.
     frame.push([px,3.14,z+1.51,w,.13,2.25,k%2?'#193951':'#94344a'],[px,3,z+2.55,w,.26,.1,wire]);
     neon.push([px,2.85,z+2.57,w,.055,.08,gold],[px,3.07,z+1,w*.8,.08,.18,gold]);
     halos.push([px,2.74,z+2.65,w,2.9,1,gold]);
   }
   // String lights run along the pavement, clear of pedestrians and cars.
   for(let j=0;j<=3;j++){
     const px=x+span*(j/3-.5),az=181.7;
     frame.push([px,3.18,az,.105,6.36,.105,wire],[px,6.23,az+1.2,.105,.105,2.5,wire]);
     bulbs.push([px,6.09,az+2.42,.22,.13,.22,'#fff3cf']);
     halos.push([px,6.09,az+2.44,3.6,3.6,1,gold]);
     if(j===3)continue;
     const step=span/36;
     for(let n=0;n<12;n++){
       const y=6.12-.87*Math.sin(n*Math.PI/12),dy=6.12-.87*Math.sin((n+1)*Math.PI/12)-y;
       frame.push([px+step*(n+.5),y+dy/2,az,Math.hypot(step,dy)+.01,.033,.033,wire,Math.atan2(dy,step)]);
       bulbs.push([px+step*n,y-.13,az,.085,.13,.085,'#fff6c9']);
       halos.push([px+step*n,y-.13,az+.04,.94,.94,1,gold]);
     }
   }
 });
 batch(frame,new T.BoxGeometry(),steel);batch(neon,new T.BoxGeometry(),light);
 batch(bulbs,new T.SphereGeometry(1,7,5),light);batch(halos,new T.PlaneGeometry(),flare);
 // Screen-independent wet asphalt highlights. No second scene render or readback.
 const wet=new T.ShaderMaterial({depthWrite:false,transparent:true,uniforms:{uNight:{value:1},uRain:{value:0}},
 vertexShader:`varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
 fragmentShader:`varying vec3 v;uniform float uNight,uRain;
 float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
 void main(){
 vec2 p=v.xz;float grain=noise(p*vec2(9.,32.));float rip=noise(p*vec2(1.3,8.));
 float patches=smoothstep(.29,.75,noise(p*.68)*.64+noise(p*2.2)*.26+.17*grain);
 float dist=length(cameraPosition-v);vec3 eye=normalize(cameraPosition-v);
 float t=p.x+eye.x*min(16.,abs(p.y-183.)/max(.25,abs(eye.z)))+(rip-.5)*2.;
 float key=floor(t/11.+.5);float dx=abs(t-11.*key);
 float w=exp(-dx*dx*.92)*(.12+grain*.88)*patches*exp(-.095*abs(p.y-184.));
 vec3 hue=mix(vec3(1.,.28,.47),vec3(.18,.78,1.),step(.54,hash(vec2(key,1.))));
 vec3 col=mix(vec3(.08,.064,.13),vec3(.23,.13,.26),1.-abs(eye.y))+hue*w;
 float a=(.28+.47*patches+.20*w)*(.67+.33*uRain)*uNight*(1.-smoothstep(38.,80.,dist));
 gl_FragColor=vec4(col,a);
 }`});
 const surface=new T.Mesh(new T.PlaneGeometry(360,15.92).rotateX(-Math.PI/2),wet);
 surface.position.set(180,.032,191);root.add(surface);
 // Paint a distant bay once. Place it at sky depth so that it never covers playable geometry.
 const bay=document.createElement('canvas');bay.width=4096;bay.height=512;
 const sky=bay.getContext('2d')!;
 let seed=72;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const horizon=sky.createLinearGradient(0,0,0,490);
 horizon.addColorStop(0,'rgba(84,15,89,0)');horizon.addColorStop(.64,'rgba(190,40,109,.58)');horizon.addColorStop(1,'#ff8968');
 sky.fillStyle=horizon;sky.fillRect(0,0,4096,512);
 const halo=sky.createRadialGradient(935,409,4,935,409,225);
 halo.addColorStop(0,'#fff0be');halo.addColorStop(.27,'rgba(255,142,56,.64)');halo.addColorStop(1,'rgba(255,94,33,0)');
 sky.fillStyle=halo;sky.fillRect(700,180,470,332);
 sky.fillStyle='#ffe6ad';sky.beginPath();sky.arc(935,409,42,0,Math.PI*2);sky.fill();
 for(let j=0;j<2;j++){
   for(let u=0;u<4096;){
     const b=9+Math.floor(rand()*21),top=481-Math.floor((j?45:91)*rand()**2);
     sky.fillStyle=j?'#4c2951':'#a64d69';sky.fillRect(u,top,b,512-top);
     if(rand()>.78){sky.fillRect(u+2,top-5,b-5,6);sky.fillRect(u+b/2,top-17,1,14);}
     sky.fillStyle=j?'#ffb777':'#ffad83';
     for(let n=u+3;n<u+b-2;n+=5)for(let y=top+5;y<497;y+=7)if(rand()>.66)sky.fillRect(n,y,2,2);
     u+=b+Math.floor(rand()*5);
   }
 }
 const skylineTex=new T.CanvasTexture(bay);skylineTex.colorSpace=T.SRGBColorSpace;
 const skylineMat=new T.MeshBasicMaterial({side:T.BackSide,map:skylineTex,depthWrite:false,transparent:true,toneMapped:false,fog:false});
 skylineMat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n gl_Position.z=gl_Position.w*.999999;');};
 const skyline=new T.Mesh(new T.CylinderGeometry(100,100,78,96,1,true),skylineMat);
 skyline.renderOrder=-50;skyline.frustumCulled=false;root.add(skyline);
 return (cam:T.Camera,night:number,sunset:number,rain:boolean,tier:number)=>{
    const d=Math.abs(cam.position.z-187);root.visible=d<104;if(!root.visible)return;
    const dusk=Math.min(1,night+T.MathUtils.smoothstep(sunset,.29,.85));
    skyline.position.copy(cam.position);skyline.position.y+=35;
    skylineMat.opacity=T.MathUtils.smoothstep(sunset,.35,.83)*Math.min(1,(104-d)/28);
    skyline.visible=skylineMat.opacity>.01;
    light.color.setScalar(.44+.56*dusk);flare.opacity=.17+.73*dusk;
    wet.uniforms.uNight.value=dusk;wet.uniforms.uRain.value=rain?1:0;
    surface.visible=dusk>.06&&d<(tier>1?48:78);
    for(const sign of signs)sign.visible=sign.position.distanceToSquared(cam.position)<8100;
 };
}
