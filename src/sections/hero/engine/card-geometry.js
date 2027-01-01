import * as THREE from 'three';
import { clamp, smoothstep } from '@/engine/shared/canvas-utils';

/* =========================================================================
   5. SUBDIVIDED 3D BAS-RELIEF GEOMETRY & STUDIO ENVIRONMENT
   ========================================================================= */
function createRoundedRectShape(w, h, r) {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createSculptedFaceGeometry(w, h, r, macroHeight, texW, texH, dispScale, cols = 72, rows = 108) {
  const geo = new THREE.PlaneGeometry(w, h, cols, rows);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cx = hw - r;
  const cy = hh - r;
  const baseZ = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const ax = Math.abs(x);
    const ay = Math.abs(y);

    if (ax > cx && ay > cy) {
      const u = clamp((ax - cx) / r, 0, 1);
      const v = clamp((ay - cy) / r, 0, 1);
      const uM = u * Math.sqrt(Math.max(0, 1 - 0.5 * v * v));
      const vM = v * Math.sqrt(Math.max(0, 1 - 0.5 * u * u));
      x = Math.sign(x) * (cx + uM * r);
      y = Math.sign(y) * (cy + vM * r);
    }

    const uCoord = clamp((x + hw) / w, 0, 1);
    const vCoord = clamp((y + hh) / h, 0, 1);
    uv.setXY(i, uCoord, vCoord);

    const tx = clamp(Math.round(uCoord * (texW - 1)), 0, texW - 1);
    const ty = clamp(Math.round((1 - vCoord) * (texH - 1)), 0, texH - 1);
    const edgeSeal = smoothstep(0.0, 0.022, Math.min(uCoord, 1 - uCoord, vCoord, 1 - vCoord));
    const zWeight = macroHeight[ty * texW + tx] * edgeSeal;
    baseZ[i] = zWeight;

    pos.setXYZ(i, x, y, zWeight * dispScale);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  geo.userData.baseZ = baseZ;
  return geo;
}

function updateSculptedDisplacement(geo, dispScale) {
  if (!geo || !geo.userData.baseZ) return;
  const pos = geo.attributes.position;
  const baseZ = geo.userData.baseZ;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, baseZ[i] * dispScale);
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function buildMysticEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070606);

  const addPanel = (color, intensity, w, h, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  addPanel(0xffe4ad, 3.0, 11, 3.4, [0, 5.4, 4.4], [0.76, 0, 0]);
  addPanel(0xd9aa64, 2.1, 4.6, 8.2, [6.4, 1.3, 3.4], [0, -1.1, 0]);
  addPanel(0x9fb2cc, 1.5, 4.6, 9.0, [-6.8, 1.5, 2.8], [0, 1.15, 0]);
  addPanel(0x5c4222, 1.0, 9.0, 5.0, [0, -5.6, 3.2], [-1.0, 0, 0]);

  // Keep the studio reflections within Three's 20-sample blur kernel.
  const rt = pmrem.fromScene(envScene, 0.041);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.isMesh) { obj.geometry.dispose(); obj.material.dispose(); }
  });
  return rt;
}


export { createRoundedRectShape, createSculptedFaceGeometry, updateSculptedDisplacement, buildMysticEnvironment };
