import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Linear HDR panorama. Sub-pixel lights stay bright through PMREM filtering.
export function bayEnvironment(renderer: T.WebGLRenderer) {
  const w = 512,
    h = 256,
    data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h;
      const tower = Math.floor(x / 9);
      const roof = 0.495 + 0.097 * (0.5 + 0.5 * Math.sin(tower * 32.33));
      const sky = v > roof;
      const lamp = !sky && v > 0.5 && x % 3 === 1 && y % 3 === 1 && Math.sin(x * 7 + y * 21) > 0.1;
      const sun = 35 * Math.exp(-2200 * ((u - 0.32) ** 2 + (v - 0.642) ** 2));
      const band = Math.exp(-16 * Math.abs(v - 0.54));
      const light = sky ? 0.38 + 0.95 * band : lamp ? 3.8 : v < 0.49 ? 0.125 : 0.055;
      data.set(
        [
          light * (sky ? 0.68 + band * 0.6 : 1) + sun,
          light * 0.91 + sun * 0.77,
          light * (sky ? 1.25 : lamp ? 0.52 : 1.1) + sun * 0.42,
          1,
        ],
        4 * (x + w * y),
      );
    }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  const filter = new T.PMREMGenerator(renderer);
  const target = filter.fromEquirectangular(map);
  map.dispose();
  filter.dispose();
  return target;
}

export function oceanLight(
  mesh: T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial>,
  scene: T.Scene,
  renderer: T.WebGLRenderer,
) {
  const mirror = new Reflector(mesh.geometry, {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    clipBias: 0.002,
  });
  mirror.position.copy(mesh.position);
  mirror.rotation.copy(mesh.rotation);
  mirror.updateMatrixWorld();
  const uniforms = (mirror.material as T.ShaderMaterial).uniforms;
  const clock = { value: 0 },
    weight = { value: 0 };
  mesh.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      tide: clock,
      reflection: uniforms.tDiffuse,
      projectSea: uniforms.textureMatrix,
      mirrorAmount: weight,
    });
    s.vertexShader =
      'uniform float tide;uniform mat4 projectSea;varying vec4 seaUV; varying vec2 waves;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    vec2 a=position.xy;
    vec3 phase=vec3(dot(a,vec2(.54,.32))-tide*2.49,dot(a,vec2(-.21,.88))-tide*2.98,dot(a,vec2(.17,.19))-tide*1.58);
    transformed.z+=dot(sin(phase),vec3(.095,.048,.12));
    waves=vec2(dot(cos(phase),vec3(.051,-.01,.02)),dot(cos(phase),vec3(.03,.042,.023)));
    seaUV=projectSea*vec4(transformed,1.);
   `,
      );
    s.fragmentShader =
      'uniform sampler2D reflection;uniform float mirrorAmount;varying vec4 seaUV;varying vec2 waves;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
      normal=normalize(normal-mat3(viewMatrix)*vec3(waves.x,0.,-waves.y));`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec2 uvSea=seaUV.xy/max(.001,seaUV.w)+waves*.096;
      vec4 reflected=texture2D(reflection,clamp(uvSea,.002,.998));
      float edge=smoothstep(0.,.09,min(min(uvSea.x,uvSea.y),min(1.-uvSea.x,1.-uvSea.y)));
      float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      outgoingLight=mix(outgoingLight,reflected.rgb,edge*reflected.a*mirrorAmount*(.12+.54*fresnel));
      #include <opaque_fragment>`,
        );
  };
  let last = -1;
  return {
    update(camera: T.PerspectiveCamera, t: number, high: boolean) {
      clock.value = t;
      const { x, z } = camera.position;
      weight.value = high ? 1 - T.MathUtils.smoothstep(Math.min(x, 360 - x, z, 206 - z), 22, 56) : 0;
      if (weight.value > 0 && t - last > 0.067) {
        last = t;
        camera.updateMatrixWorld();
        mesh.visible = false;
        try {
          mirror.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh.material, new T.Group());
        } finally {
          mesh.visible = true;
        }
      }
    },
    dispose: () => mirror.dispose(),
  };
}

// Height-dependent extinction integrated along the eye ray in four intervals.
export function warmMist(scene: T.Scene) {
  const amount = { value: 0 };
  const visited = new Set<T.Material>();
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (!(mat instanceof T.MeshStandardMaterial) || visited.has(mat) || !mat.fog) continue;
      visited.add(mat);
      const original = mat.onBeforeCompile.bind(mat),
        key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + '-bay-mist';
      mat.onBeforeCompile = (s, r) => {
        original(s, r);
        s.uniforms.goldMist = amount;
        s.fragmentShader =
          'uniform float goldMist;\n' +
          s.fragmentShader.replace(
            '#include <fog_fragment>',
            `
      #ifdef USE_FOG
      if(goldMist>.01){
       vec3 ray=-vViewPosition*mat3(viewMatrix);
       float density=0.;
       for(int i=0;i<4;i++){
         float h=cameraPosition.y+ray.y*(float(i)+.5)*.25;
         density+=exp(-max(0.,h)*.1);
       }
       float haze=(1.-exp(-.00068*length(ray)*density))*goldMist;
       gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,vec3(1.,.55,.26),.42),haze);
      }
      #endif
      #include <fog_fragment>`,
          );
      };
    }
  });
  return amount;
}

export function filmPass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, rush: { value: 0 }, warmth: { value: 0 } },
    vertexShader:
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float rush,warmth;varying vec2 vUv;
 void main(){
 vec2 d=vUv-vec2(.5,.53);
 vec4 color=texture2D(tDiffuse,vUv);
 if(rush>.01){
  vec2 delta=d*(rush*.008*smoothstep(.17,.54,length(d)));
  for(int i=1;i<=4;i++)color+=texture2D(tDiffuse,vUv-delta*float(i));
  color*=.2;
 }
 float l=dot(color.rgb,vec3(.2126,.7152,.0722));
 color.rgb=mix(vec3(l),color.rgb,1.045);
 color.rgb*=mix(vec3(.97,1.,1.045),vec3(1.04,1.,.955),smoothstep(.04,.83,l)+warmth*.25);
 gl_FragColor=vec4(max(color.rgb,vec3(0.)),color.a);
 }`,
  });
}

// Northern headland. Ridged octaves decay towards the shoreline.
export function headland(scene: T.Scene) {
  const geo = new T.PlaneGeometry(650, 130, 196, 42);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position,
    colors = [];
  const rock = new T.Color(0x4e5958),
    pine = new T.Color(0x29463e),
    stone = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    let a = 1,
      f = 0.033,
      ridge = 0;
    for (let j = 0; j < 6; j++) {
      const n = Math.sin(x * f + Math.cos(z * f)) * 0.57 + Math.cos(z * f * 1.3 + x * f * 0.43) * 0.43;
      ridge += a * (1 - Math.abs(n)) ** 2;
      f *= 2.05;
      a *= 0.49;
    }
    const h = -2 + (12 + ridge * 31) * (1 - T.MathUtils.smoothstep(z, -37, 65));
    p.setY(i, h);
    stone
      .copy(pine)
      .lerp(rock, T.MathUtils.smoothstep(h, 9, 35))
      .multiplyScalar(0.83 + 0.17 * ridge);
    colors.push(stone.r, stone.g, stone.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const hills = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 }));
  hills.position.set(180, 0, -71);
  scene.add(hills);
  // An instanced outer district beyond the playable street grid.
  const district = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.52, metalness: 0.28 }),
    64,
  );
  const transform = new T.Object3D();
  for (let i = 0; i < 64; i++) {
    const h = 6 + Math.pow(0.5 + 0.5 * Math.sin(723 * i), 3) * 26;
    transform.scale.set(4 + 3 * Math.abs(Math.cos(i * 7)), h, 6);
    transform.position.set(-80 + 8 * i, h * 0.5 - 1, -22 - 8 * Math.cos(i * 35));
    transform.updateMatrix();
    district.setMatrixAt(i, transform.matrix);
    district.setColorAt(i, new T.Color().setHSL(0.58, 0.14, 0.32 + 0.11 * Math.sin(i * 3)));
  }
  scene.add(district);
}
