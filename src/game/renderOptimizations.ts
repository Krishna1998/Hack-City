import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Merge rigid, opaque sibling pieces without moving a pivot, changing a material or removing a rig control. */
export function batchRigidMeshes(root:THREE.Object3D, preserved:Set<THREE.Object3D>, retired:Set<THREE.BufferGeometry>) {
  let saved=0;
  const visit=(parent:THREE.Object3D)=>{
    for(const child of [...parent.children])if(child.children.length)visit(child);
    const buckets=new Map<string,THREE.Mesh[]>();
    for(const obj of parent.children){
      if(!(obj instanceof THREE.Mesh)||obj instanceof THREE.InstancedMesh||obj instanceof THREE.SkinnedMesh||
         preserved.has(obj)||obj.children.length||!obj.visible||Array.isArray(obj.material)||
         obj.material.transparent||!obj.geometry.getAttribute('position')||obj.geometry.morphAttributes.position?.length)continue;
      const geometry=obj.geometry;
      if(geometry.drawRange.start!==0||geometry.drawRange.count<(geometry.index?.count??geometry.getAttribute('position').count))continue;
      if(Object.values(geometry.attributes).some(a=>a instanceof THREE.InterleavedBufferAttribute))continue;
      const attributes=Object.entries(geometry.attributes).map(([key,a])=>key+':'+a.itemSize+':'+a.normalized+':'+a.array.constructor.name).sort().join(',');
      const key=[obj.material.uuid,!!geometry.index,attributes,obj.castShadow,obj.receiveShadow,obj.renderOrder,obj.layers.mask,obj.frustumCulled].join('|');
      const group=buckets.get(key)??[];group.push(obj);buckets.set(key,group);
    }
    for(const parts of buckets.values()){
      if(parts.length<2)continue;
      const copies=parts.map(part=>{
        if(part.matrixAutoUpdate)part.updateMatrix();
        return part.geometry.clone().applyMatrix4(part.matrix);
      });
      const merged=mergeGeometries(copies,false);
      copies.forEach(g=>g.dispose());
      if(!merged)continue;
      merged.computeBoundingSphere();
      const first=parts[0],combined=new THREE.Mesh(merged,first.material);
      combined.castShadow=first.castShadow;combined.receiveShadow=first.receiveShadow;
      combined.renderOrder=first.renderOrder;combined.layers.mask=first.layers.mask;
      combined.frustumCulled=first.frustumCulled;
      parent.add(combined);
      for(const part of parts){retired.add(part.geometry);parent.remove(part);}
      saved+=parts.length-1;
    }
  };
  visit(root);return saved;
}

/** Rig properties referenced by animation code must remain the exact same objects. */
export function rigControls(rig:object):Set<THREE.Object3D> {
  const result=new Set<THREE.Object3D>();
  for(const value of Object.values(rig)){
    if(value instanceof THREE.Object3D)result.add(value);
    else if(Array.isArray(value))for(const item of value)if(item instanceof THREE.Object3D)result.add(item);
  }
  return result;
}

/** Lightweight real lighting and material colors: no costly PBR, IBL, normal/bump or clearcoat evaluation. */
export function createFastMaterialPipeline(scene:THREE.Scene,preserve:Set<THREE.Object3D>) {
  type Lite=THREE.MeshLambertMaterial|THREE.MeshPhongMaterial;
  const sourceToLite=new Map<THREE.MeshStandardMaterial,Lite>();
  const swaps:{mesh:THREE.Mesh;original:THREE.Material|THREE.Material[];lite:THREE.Material|THREE.Material[]}[]=[];
  const simplify=(source:THREE.Material):THREE.Material=>{
    if(!(source instanceof THREE.MeshStandardMaterial))return source;
    const existing=sourceToLite.get(source);if(existing)return existing;
    const gloss=source instanceof THREE.MeshPhysicalMaterial||source.metalness>.34||source.roughness<.42;
    const params={
      color:source.color,emissive:source.emissive,emissiveIntensity:source.emissiveIntensity,
      map:source.map,alphaMap:source.alphaMap,emissiveMap:source.emissiveMap,
      fog:source.fog,opacity:source.opacity,transparent:source.transparent,side:source.side,
      vertexColors:source.vertexColors,alphaTest:source.alphaTest,depthWrite:source.depthWrite,
      depthTest:source.depthTest,colorWrite:source.colorWrite,blending:source.blending,
      polygonOffset:source.polygonOffset,polygonOffsetFactor:source.polygonOffsetFactor,
      polygonOffsetUnits:source.polygonOffsetUnits,toneMapped:source.toneMapped,flatShading:source.flatShading,
      premultipliedAlpha:source.premultipliedAlpha,visible:source.visible,wireframe:source.wireframe,
    };
    const lite:Lite=gloss
      ?new THREE.MeshPhongMaterial({...params,shininess:Math.max(8,85*(1-source.roughness)),specular:new THREE.Color(0x888888).multiplyScalar(.3+source.metalness*.6)})
      :new THREE.MeshLambertMaterial(params);
    // Link animated source colors without having to update thousands of color objects every frame.
    lite.color=source.color;lite.emissive=source.emissive;
    sourceToLite.set(source,lite);return lite;
  };
  scene.traverse(obj=>{
    if(!(obj instanceof THREE.Mesh)||preserve.has(obj))return;
    const original=obj.material;
    const lite=Array.isArray(original)?original.map(simplify):simplify(original);
    if(Array.isArray(original)?(lite as THREE.Material[]).some((m,i)=>m!==original[i]):lite!==original)swaps.push({mesh:obj,original,lite});
  });
  let active=false;
  return {
    get active(){return active;},
    get count(){return swaps.length;},
    setActive(next:boolean){
      if(next===active)return;
      active=next;
      for(const {mesh,original,lite} of swaps)mesh.material=next?lite:original;
    },
    sync(){
      if(!active)return;
      for(const [source,lite] of sourceToLite){
        lite.emissiveIntensity=source.emissiveIntensity;lite.opacity=source.opacity;
      }
    },
    dispose(){
      if(active)for(const {mesh,original} of swaps)mesh.material=original;
      sourceToLite.forEach(lite=>lite.dispose());sourceToLite.clear();
      swaps.length=0;active=false;
    },
  };
}

/** Distant traffic gets a small, colored silhouette; the near/player car keeps its original model. */
export function createDistanceCar(bodyColor:string,accentColor:string,isSports:boolean,shadowTex:THREE.Texture,isPolice=false){
  const group=new THREE.Group();
  const length=isSports?4.8:4.4,width=isSports?2.15:2;
  const parts:THREE.BufferGeometry[]=[];
  const add=(geometry:THREE.BufferGeometry,color:string|number,x:number,y:number,z:number,rotateWheel=false)=>{
    const clone=geometry.index?geometry.toNonIndexed():geometry.clone();
    if(rotateWheel)clone.rotateZ(Math.PI/2);
    clone.translate(x,y,z);
    const col=new THREE.Color(color),vertices=clone.getAttribute('position').count;
    const colors=new Float32Array(vertices*3);
    for(let i=0;i<vertices;i++)col.toArray(colors,i*3);
    clone.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(clone);geometry.dispose();
  };
  add(new THREE.BoxGeometry(width*.96,.55,length*.96),bodyColor,0,.63,0);
  add(new THREE.BoxGeometry(width*.78,.54,length*.46),0x263642,0,1.13,-length*.055);
  add(new THREE.BoxGeometry(width*.68,.10,length*.30),bodyColor,0,1.45,-length*.085);
  add(new THREE.BoxGeometry(width*.97,.18,.16),0x20242b,0,.35,length*.48);
  add(new THREE.BoxGeometry(width*.97,.18,.16),0x20242b,0,.35,-length*.48);
  add(new THREE.BoxGeometry(width*.92,.075,.045),0xffe4b1,0,.73,length*.483);
  add(new THREE.BoxGeometry(width*.88,.075,.045),0xe94858,0,.73,-length*.483);
  for(const x of [-1,1])for(const z of [-1,1]){
    add(new THREE.CylinderGeometry(.385,.385,.31,12),0x14171c,x*(width*.48),.385,z*length*.31,true);
    add(new THREE.CylinderGeometry(.22,.22,.32,12),0x9aa6ac,x*(width*.48),.385,z*length*.31,true);
  }
  if(isPolice){
    add(new THREE.BoxGeometry(.45,.12,.2),0xe84848,-.29,1.56,0);
    add(new THREE.BoxGeometry(.45,.12,.2),0x3f8bff,.29,1.56,0);
  }else{
    add(new THREE.BoxGeometry(width*.97,.055,length*.58),accentColor,0,.69,0);
  }
  const merged=mergeGeometries(parts,false);
  parts.forEach(g=>g.dispose());
  if(merged){merged.computeBoundingSphere();group.add(new THREE.Mesh(merged,new THREE.MeshLambertMaterial({vertexColors:true})));}
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(width*1.38,length*1.18),
    new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=.031;group.add(contact);
  return group;
}
