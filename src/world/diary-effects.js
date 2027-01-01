import * as THREE from 'three';
import { makeCanvas, getResolvedFont } from '@/engine/shared/canvas-utils';

// Animate the two sapphire washes independently of the diary bitmap.
export function bindDiaryWash(materials) {
  const amount = { value: 0 };
  const applyWash = shader => {
    shader.uniforms.diaryWash = amount;
    shader.fragmentShader = 'uniform float diaryWash;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', `
      #include <map_fragment>
      if (diaryWash > .03) {
        vec2 page = vec2(vUv.x, 1. - vUv.y) * vec2(1536., 960.);
        float d = clamp((distance(page, vec2(1290.24,806.4))-18.)/627.12,0.,1.);
        float a = min(d/.55,1.);
        float b = max((d-.55)/.45,0.);
        vec3 blue = mix(mix(vec3(24.,46.,120.),vec3(14.,24.,62.),a),vec3(255.),b);
        float opacity = mix(.56,.28,a)*(1.-b);
        vec3 tint = mix(vec3(1.),blue/255.,diaryWash*.85*opacity);
        float corner = clamp((distance(page,vec2(92.,134.))-16.)/537.,0.,1.);
        tint *= mix(vec3(1.),vec3(34.,86.,218.)/255.,diaryWash*.85*.52*(1.-corner)*(1.-corner));
        diffuseColor.rgb *= pow(tint,vec3(2.2));
      }`);
  };
  for (const material of materials) {
    material.defines.USE_UV = '';
    material.onBeforeCompile = applyWash;
  }
  return amount;
}

// Keep three slices per character. Draw all slices from one atlas and all
// contact shadows from a second batch, reusing both on subsequent clicks.
export function createFlyingInk(root, shadowPlane, shadowMap, renderer, disposables) {
  const capacity = 22;
  const atlas = makeCanvas(8*128, 4*128);
  const ctx = atlas.getContext('2d');
  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const ink = new THREE.MeshStandardMaterial({
    map: texture, alphaTest: .30, roughness: .28, metalness: .22,
    emissive: 0x16327a, emissiveIntensity: .32, side: THREE.DoubleSide,
    transparent: true, opacity: .98,
  });
  ink.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      int slot = gl_InstanceID / 3;
      vMapUv = (vMapUv + vec2(float(slot % 8), float(3 - slot / 8))) / vec2(8.,4.);
    `);
  };
  const shade = new THREE.MeshBasicMaterial({map: shadowMap, transparent: true, depthWrite: false});
  const opacity = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
  const geometry = shadowPlane.clone();
  geometry.setAttribute('shadowOpacity', opacity);
  shade.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float shadowOpacity; varying float strength;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n strength = shadowOpacity;');
    shader.fragmentShader = 'varying float strength;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= strength;');
  };
  const letters = new THREE.InstancedMesh(shadowPlane, ink, capacity*3);
  const shadows = new THREE.InstancedMesh(geometry, shade, capacity);
  for (const batch of [letters, shadows]) {
    batch.count = 0;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(batch);
  }
  disposables.push(texture, ink, shade, geometry, letters, shadows);
  const pose = new THREE.Object3D();
  const slice = new THREE.Matrix4();
  const offset = new THREE.Matrix4();
  function prepare(glyphs) {
    ctx.clearRect(0,0,atlas.width,atlas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#140e0a';
    const font = getResolvedFont('--font-charm', '"Charm", Georgia, serif');
    glyphs.forEach((g,i) => {
      ctx.font = g.weight + ' 72px ' + font;
      ctx.fillText(g.ch, (i%8)*128+64, Math.floor(i/8)*128+66);
    });
    texture.needsUpdate = true;
    letters.count = glyphs.length*3;
    shadows.count = glyphs.length;
  }
  function place(i,e,x,z,env,alpha) {
    pose.position.set(x,.055+e.peakY*env,z);
    pose.rotation.set(e.rotX*env,e.rotY*env,e.rotZ*env);
    pose.scale.setScalar(e.planeSize);
    pose.updateMatrix();
    for (let j=0;j<3;j++) {
      slice.multiplyMatrices(pose.matrix,offset.makeTranslation(0,j*.012,0));
      letters.setMatrixAt(i*3+j,slice);
    }
    const size = e.planeSize*(.55+env*.65);
    shadows.setMatrixAt(i,slice.makeScale(size,1,size).setPosition(x+.06*env,.0465,z+.08*env));
    opacity.setX(i,alpha);
  }
  function hide(i) {
    slice.makeTranslation(0,-1000,0);
    for (let j=0;j<3;j++) letters.setMatrixAt(i*3+j,slice);
    shadows.setMatrixAt(i,slice);
    opacity.setX(i,0);
  }
  function flush() {
    letters.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = opacity.needsUpdate = true;
  }
  return { capacity, prepare, place, hide, flush, clear() { letters.count = shadows.count = 0; } };
}
