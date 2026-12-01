import * as THREE from 'three';

const defaults = {
  visitor: ['#435b4a', '#3b4652'],
  customer: ['#745c61', '#51424a'],
  reader: ['#496574', '#3c434e'],
  agent: ['#314e4a', '#414649'],
  neighbor: ['#555c50', '#3f4852'],
  browser: ['#654b44', '#3f454a'],
  hawker: ['#475a65', '#3d444b'],
  diner: ['#5e616a', '#41434c'],
  ama: ['#5f5757', '#47454d'],
};

export function coverBaseWardrobe(body, model) {
  const skin = body.getObjectByName('Body');
  const hips = body.getObjectByName('Hips');
  const upperSpine = body.getObjectByName('Spine1');
  if (!skin?.isMesh || !hips || !upperSpine) return;
  const [top, bottom] = defaults[model] ?? defaults.visitor;
  const layers = { top: new THREE.Color(top), bottom: new THREE.Color(bottom), undershirtCoverage: { value: 1 }, hiddenLegs: { value: 0 } };
  const collar = body.worldToLocal(upperSpine.getWorldPosition(new THREE.Vector3())).y + .126;
  const hem = hips.position.y;
  const material = skin.material.clone();
  skin.material = material;
  skin.userData.modestLayers = layers;
  material.customProgramCacheKey = () => 'tradecity-base-wardrobe';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      undershirt: { value: layers.top }, leggings: { value: layers.bottom },
      undershirtCoverage: layers.undershirtCoverage, hiddenLegs: layers.hiddenLegs, collarLine: { value: collar }, hipLine: { value: hem },
    });
    shader.vertexShader = 'varying vec3 wardrobeLocal;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwardrobeLocal=position;');
    shader.fragmentShader = `varying vec3 wardrobeLocal;
      uniform vec3 undershirt, leggings;
      uniform float collarLine, hipLine, undershirtCoverage, hiddenLegs;
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float x = abs(wardrobeLocal.x), y = wardrobeLocal.y;
      if (hiddenLegs > 0. && y > hiddenLegs && y < hipLine && x < .30) discard;
      float ankle = .148 + .03 * smoothstep(.05,.20,x);
      float lower = step(ankle,y) * step(y,hipLine) * step(x,.294);
      float collar = collarLine + .07 * smoothstep(.025,.13,x);
      float upper = step(hipLine,y) * step(y,collar) * step(x,.137);
      float twill = .96 + .04 * sin(wardrobeLocal.x * 950. + y * 680.);
      float sideSeam = 1. - .18 * (1. - smoothstep(.003,.007,abs(x-.155)));
      diffuseColor.rgb = mix(diffuseColor.rgb,leggings*twill*sideSeam,lower);
      diffuseColor.rgb = mix(diffuseColor.rgb,undershirt*twill,upper*undershirtCoverage);
    `);
  };
}

export function dyeBaseLayers(body, top, bottom = top) {
  const layers = body.getObjectByName('Body')?.userData.modestLayers;
  if (layers && top) {
    layers.top.set(top);
    layers.bottom.set(bottom);
  }
}
