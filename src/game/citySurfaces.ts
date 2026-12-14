import * as THREE from 'three';
import { ROAD_RECTS, type Rect } from './cityLayout';

type Surface = 'asphalt' | 'paving' | 'wood' | 'water';
/** Small, deterministic, mipmapped, tileable materials. No external downloads. */
export function createSurfaceTexture(kind: Surface, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const size=kind==='asphalt'?512:256;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size,size);
  let seed = 14937;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  // Periodic, coarse noise fields keep the aggregates seamless at tile edges.
  const layers=[8,32,128].map(n=>({n,values:Float32Array.from({length:n*n},random)}));
  const sample=(layer:typeof layers[number],x:number,y:number)=>{
    const {n,values}=layer, fx=x*n/size,fy=y*n/size;
    const ix=Math.floor(fx),iy=Math.floor(fy),u=fx-ix,v=fy-iy;
    const a=u*u*(3-2*u),b=v*v*(3-2*v);
    const at=(i:number,j:number)=>values[(j%n)*n+i%n];
    return (at(ix,iy)*(1-a)+at(ix+1,iy)*a)*(1-b)+(at(ix,iy+1)*(1-a)+at(ix+1,iy+1)*a)*b;
  };
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let base:number[], noise = (random()-.5)*17;
    if(kind==='asphalt') {
      // Neutral charcoal aggregate, with compacted binder and flecks of stone.
      base = [112,112,112];
      const patch=sample(layers[0],x,y),aggregate=sample(layers[1],x,y),grain=sample(layers[2],x,y);
      noise=(patch-.5)*12+(aggregate-.5)*14+(grain-.5)*40+(random()-.5)*14;
      if(grain>.78)noise+=8;
      if(grain<.18)noise-=8;
    } else if(kind==='paving') {
      const seam = x%64<2 || (y+(Math.floor(x/64)%2)*32)%64<2;
      base = seam ? [115,109,102] : [185,178,167];
    } else if(kind==='wood') {
      const seam = x%32<2 || (y+Math.floor(x/32)*64)%256<2;
      noise += Math.sin(x*.46 + 2*Math.sin(y*Math.PI/128))*12;
      base = seam ? [75,53,39] : [160,120,80];
    } else {
      const ripple = Math.sin(y*Math.PI/16+Math.sin(x*Math.PI/64)*1.8)
        + Math.sin(y*Math.PI/32-x*Math.PI/32)*.5;
      base = [112,166,163];
      noise = ripple*12;
    }
    const i=(y*size+x)*4;
    for(let c=0;c<3;c++) image.data[i+c]=Math.min(255,Math.max(0,base[c]+noise));
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8,anisotropy);
  return texture;
}

/** Top face of a BoxGeometry gets metre-scaled UVs instead of stretching one tile. */
export function tileTop(geo: THREE.BoxGeometry, width: number, depth: number, tile: number) {
  const uv=geo.getAttribute('uv');
  for(let i=8;i<12;i++) uv.setXY(i,uv.getX(i)*width/tile,uv.getY(i)*depth/tile);
  uv.needsUpdate=true;
  return geo;
}

/** Old road paint has small chips and patchy pigment, without extra geometry. */
function wornPaintTexture():THREE.CanvasTexture {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d')!,image=ctx.createImageData(64,64);
  let seed=28112;
  for(let i=0;i<64*64;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const r=seed/4294967296, shade=Math.round(185+r*70);
    image.data[i*4]=image.data[i*4+1]=image.data[i*4+2]=shade;
    image.data[i*4+3]=r<.065?0:255;
  }
  ctx.putImageData(image,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

type Mark = [number,number,number,number];
function roadMarkBatch(marks: Mark[], mat: THREE.Material, height:number) {
  const geo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const mesh=new THREE.InstancedMesh(geo,mat,marks.length);
  const m = new THREE.Matrix4();
  marks.forEach(([x,z,w,d],i)=>{
    m.makeScale(w,1,d).setPosition(x,height,z);
    mesh.setMatrixAt(i,m);
  });
  mesh.instanceMatrix.needsUpdate=true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** Render the existing collision map, with no changes to drivable footprints. */
export function createRoadNetwork(scale:number, asphalt:THREE.Texture) {
  const group=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({
    color:0xc9cacc,map:asphalt,bumpMap:asphalt,bumpScale:.009,
    roughness:.98,metalness:0,envMapIntensity:.04,
  });
  const horizontal=ROAD_RECTS.filter(r=>r.w>r.h);
  const vertical=ROAD_RECTS.filter(r=>r.w<r.h);
  function strip(r:Rect) {
    if(r.w<=0 || r.h<=0) return;
    const w=r.w/scale,d=r.h/scale;
    const geo=new THREE.PlaneGeometry(w,d);
    const uv=geo.getAttribute('uv');
    for(let i=0;i<uv.count;i++) uv.setXY(i,(r.x/scale+uv.getX(i)*w)/4,(r.y/scale+(1-uv.getY(i))*d)/4);
    geo.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geo,material);
    mesh.position.set((r.x+r.w/2)/scale,.025,(r.y+r.h/2)/scale);
    mesh.receiveShadow=true; group.add(mesh);
  }
  // Remove coplanar overlaps at junctions, eliminating intersection z-fighting.
  horizontal.forEach(strip);
  for(const r of vertical) {
    let y=r.y;
    for(const h of [...horizontal].sort((a,b)=>a.y-b.y)) {
      if(h.y>y) strip({...r,y,h:Math.min(h.y,r.y+r.h)-y});
      y=Math.max(y,h.y+h.h);
    }
    strip({...r,y,h:r.y+r.h-y});
  }

  const amber:Mark[]=[], white:Mark[]=[], curbs:Mark[]=[];
  for(const r of ROAD_RECTS) {
    const alongX=r.w>r.h;
    const start=(alongX?r.x:r.y)/scale;
    const end=start+(alongX?r.w:r.h)/scale;
    const across=(alongX?r.y:r.x)/scale;
    const width=(alongX?r.h:r.w)/scale;
    const cross=alongX? vertical:horizontal;
    const blocked=(p:number,pad=0)=>cross.some(c=>{
      const a=(alongX?c.x:c.y)/scale;
      const b=a+(alongX?c.w:c.h)/scale;
      return p>=a-pad&&p<=b+pad;
    });
    const add=(arr:Mark[],p:number,q:number,len:number,thickness:number)=>{
      arr.push(alongX?[p,q,len,thickness]:[q,p,thickness,len]);
    };
    // Dash lines and continuous-looking, segmented edge paint/curbs.
    for(let p=start+2.5;p<end-2.5;p+=5) {
      if(blocked(p,3)) continue;
      // Double yellow centerline and dashed white lane dividers on both sides.
      for(const offset of [-.18,.18])add(amber,p,across+width*.5+offset,4.98,.105);
      for(const side of [0,1]) {
        add(white,p,across+width*(side===0?.25:.75),2.65,.115);
        add(white,p,across+(side===0?.63:width-.63),4.98,.11);
        add(curbs,p,across+(side===0?-.15:width+.15),4.98,.3);
      }
    }
    // Zebra crossings on each approach, leaving the central junction clear.
    for(const c of cross) {
      const a=(alongX?c.x:c.y)/scale;
      const b=a+(alongX?c.w:c.h)/scale;
      for(const p of [a-1.45,b+1.45]) {
        if(p<start+1.1 || p>end-1.1) continue;
        for(let q=across+1.15;q<across+width-.8;q+=1.30) add(white,p,q,1.7,.65);
      }
    }
  }
  const paint=wornPaintTexture();
  const paintMaterial=(color:number)=>new THREE.MeshStandardMaterial({color,map:paint,alphaTest:.5,roughness:1,metalness:0,envMapIntensity:0});
  const markings=[
    roadMarkBatch(amber,paintMaterial(0xc9ac57),.041),
    roadMarkBatch(white,paintMaterial(0xe1ddd1),.043),
    roadMarkBatch(curbs,new THREE.MeshStandardMaterial({color:0xb99e83,roughness:1,metalness:0,envMapIntensity:.03}),.012),
  ];
  for(const mesh of markings)mesh.receiveShadow=true;
  group.add(...markings);
  return {group,material};
}
