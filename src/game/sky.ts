import * as T from 'three';

// World-oriented cylinder, locked only to the camera's position. UVs do not
// depend on the screen aspect or the frame clock. Mirror repeats join the edges.
export function createCloudSky(scene:T.Scene) {
  const sky=new T.TextureLoader().load(new URL('../assets/cloud-bank.webp',import.meta.url).href);
  sky.colorSpace=T.SRGBColorSpace;
  sky.wrapS=T.MirroredRepeatWrapping;
  sky.repeat.set(4,1);
  sky.offset.x=.34;
  const mat=new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false,transparent:true,toneMapped:false});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n gl_Position.z=gl_Position.w;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
       diffuseColor.a*=smoothstep(0.0,.14,vMapUv.y)*(1.-smoothstep(.76,1.,vMapUv.y));`);
  };
  const dome=new T.Mesh(new T.CylinderGeometry(80,80,52,96,1,true),mat);
  dome.frustumCulled=false; dome.renderOrder=-90;
  scene.add(dome);
  return (camera:T.Camera,cloud:number,sunset:number,night:number,rain:boolean)=>{
    dome.position.copy(camera.position);
    dome.position.y+=22;
    mat.opacity=Math.min(1,cloud*1.15)*(1-.71*sunset)*(1-.62*night);
    mat.color.setRGB(1,.97-.31*sunset,1-.22*sunset).multiplyScalar(rain?.72:1);
    dome.visible=!!sky.image&&mat.opacity>.008;
  };
}
