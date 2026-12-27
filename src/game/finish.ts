import * as T from 'three';

// Shared by batched vehicle meshes. Object-space grain stays glued to the paint.
export function enamel() {
  const mat = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.51,
    clearcoat: 0.96,
    clearcoatRoughness: 0.115,
    envMapIntensity: 1.13,
  });
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 finishPoint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfinishPoint=position;');
    s.fragmentShader =
      'varying vec3 finishPoint;\n' +
      s.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
    float peak=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
    float rubber=1.-smoothstep(.012,.029,peak);
    float chrome=smoothstep(.32,.62,peak)*(1.-smoothstep(.04,.24,peak-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))));
    roughnessFactor=mix(mix(.24,.165,chrome),.81,rubber);
    metalnessFactor=mix(mix(.53,.91,chrome),.025,rubber);
    vec3 cell=fract(floor(finishPoint*380.)*vec3(.1031,.11369,.13787));
    cell+=dot(cell,cell.yzx+19.19);
    float fleck=smoothstep(.85,1.,fract((cell.x+cell.y)*cell.z))*(1.-rubber)*(1.-smoothstep(1.,6.,length(vViewPosition)));
    roughnessFactor-=.086*fleck;
    diffuseColor.rgb+=fleck*.036;
    totalEmissiveRadiance+=max(diffuseColor.rgb-vec3(1.),vec3(0.));
   `,
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
    material.clearcoat*=1.-.97*rubber;`,
        );
  };
  return mat;
}
