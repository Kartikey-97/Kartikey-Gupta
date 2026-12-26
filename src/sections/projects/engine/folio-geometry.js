import * as THREE from 'three';
import { clamp, lerp } from '@/engine/shared/canvas-utils';

/* =========================================================================
   4. 3D GEOMETRY + CENTERED ERROR PATHWAY MEDALLION
   ========================================================================= */
function createRoundedRectShape(w, h, r) {
  const x = -w / 2, y = -h / 2;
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

function createPocketShape(w, h, r) {
  const hw = w / 2, hh = h / 2;
  const notchHalfW = w * 0.125;
  const notchDepth = h * 0.165;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r * 0.7);
  s.quadraticCurveTo(hw, hh, hw - r * 0.7, hh);
  s.lineTo(notchHalfW, hh);
  s.bezierCurveTo(notchHalfW * 0.55, hh, notchHalfW * 0.52, hh - notchDepth, 0, hh - notchDepth);
  s.bezierCurveTo(-notchHalfW * 0.52, hh - notchDepth, -notchHalfW * 0.55, hh, -notchHalfW, hh);
  s.lineTo(-hw + r * 0.7, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r * 0.7);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createNormalizedShapeFace(shape, w, h) {
  const geo = new THREE.ShapeGeometry(shape, 28);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = clamp((pos.getX(i) + w / 2) / w, 0, 1);
    uvs[i * 2 + 1] = clamp((pos.getY(i) + h / 2) / h, 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createCurvedPaperGeometry(w, h, curlSeed) {
  const geo = new THREE.PlaneGeometry(w, h, 24, 34);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const nx = x / (w * 0.5);
    const ny = (y + h * 0.5) / h;
    const topFree = ny * ny;
    const cornerLift = (nx * nx) * topFree * 0.015;
    const gentleWave = Math.sin(nx * 2.0 + curlSeed) * topFree * 0.006;
    pos.setZ(i, cornerLift + gentleWave);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createBrassCornerMesh(size, depth, mat) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(size, 0);
  s.lineTo(size, size * 0.24);
  s.quadraticCurveTo(size * 0.34, size * 0.34, size * 0.24, size);
  s.lineTo(0, size);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/** 3D Sculpted Antique-Brass ERROR PATHWAY Medallion (Used on Both Front Corner & Centered Rear Cover!) */
function createErrorPathwayMedallion() {
  const group = new THREE.Group();

  const bronzePlateMat = new THREE.MeshStandardMaterial({
    color: 0x15110d,
    roughness: 0.72,
    metalness: 0.30
  });
  const brassReliefMat = new THREE.MeshStandardMaterial({
    color: 0xd8b776,
    roughness: 0.30,
    metalness: 0.86,
    emissive: new THREE.Color(0x3a2a12),
    emissiveIntensity: 0.32
  });

  const backDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.328, 0.342, 0.024, 48), bronzePlateMat);
  backDisc.rotation.x = Math.PI / 2;
  backDisc.castShadow = true;
  group.add(backDisc);

  const outerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.318, 0.011, 12, 48), brassReliefMat);
  outerBezel.position.z = 0.012;
  group.add(outerBezel);

  const mainR = 0.222;
  const connectRing = new THREE.Mesh(new THREE.TorusGeometry(mainR, 0.0115, 12, 56), brassReliefMat);
  connectRing.position.z = 0.016;
  group.add(connectRing);

  const nodeAnglesDeg = [29, 61, 119, 151, 209, 241, 299, 331];
  const nodeGeo = new THREE.TorusGeometry(0.023, 0.008, 10, 24);
  const pinGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.016, 16);
  nodeAnglesDeg.forEach((deg) => {
    const a = (deg * Math.PI) / 180;
    const nx = Math.cos(a) * mainR, ny = Math.sin(a) * mainR;
    const pin = new THREE.Mesh(pinGeo, bronzePlateMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(nx, ny, 0.015);
    group.add(pin);
    const ring = new THREE.Mesh(nodeGeo, brassReliefMat);
    ring.position.set(nx, ny, 0.020);
    group.add(ring);
  });

  const clockSpecs = [
    { a:  Math.PI * 0.5, h1: -2.75, h2: -1.35 },
    { a:  0.0,           h1: -2.20, h2: -0.65 },
    { a: -Math.PI * 0.5, h1:  1.65, h2: -0.95 },
    { a:  Math.PI,       h1:  2.05, h2: -0.78 }
  ];
  const clockFaceGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.018, 28);
  const clockRimGeo = new THREE.TorusGeometry(0.058, 0.010, 12, 32);
  const clockInnerRimGeo = new THREE.TorusGeometry(0.043, 0.004, 8, 28);

  clockSpecs.forEach((ck) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(Math.cos(ck.a) * mainR, Math.sin(ck.a) * mainR, 0.019);

    const face = new THREE.Mesh(clockFaceGeo, bronzePlateMat);
    face.rotation.x = Math.PI / 2;
    cGroup.add(face);

    const rim = new THREE.Mesh(clockRimGeo, brassReliefMat);
    rim.position.z = 0.006;
    cGroup.add(rim);

    const innerRim = new THREE.Mesh(clockInnerRimGeo, brassReliefMat);
    innerRim.position.z = 0.005;
    cGroup.add(innerRim);

    const addHand = (angle, len) => {
      const hMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.010, 0.010), brassReliefMat);
      hMesh.position.set(Math.cos(angle) * (len * 0.45), Math.sin(angle) * (len * 0.45), 0.011);
      hMesh.rotation.z = angle;
      cGroup.add(hMesh);
    };
    addHand(ck.h1, 0.036);
    addHand(ck.h2, 0.028);
    group.add(cGroup);
  });

  const steps = 72;
  const outerPts = [], innerPts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = lerp(-0.24 * Math.PI, -2.92 * Math.PI, t);
    const radius = lerp(0.116, 0.010, Math.pow(t, 0.90));
    const halfW = lerp(0.023, 0.007, Math.pow(t, 1.25)) * (0.86 + 0.22 * Math.sin(t * Math.PI));
    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    outerPts.push(new THREE.Vector2(cosT * (radius + halfW), sinT * (radius + halfW)));
    innerPts.push(new THREE.Vector2(cosT * Math.max(0.001, radius - halfW), sinT * Math.max(0.001, radius - halfW)));
  }

  const spiralShape = new THREE.Shape();
  spiralShape.moveTo(outerPts[0].x, outerPts[0].y);
  for (let i = 1; i < outerPts.length; i++) spiralShape.lineTo(outerPts[i].x, outerPts[i].y);
  for (let i = innerPts.length - 1; i >= 0; i--) spiralShape.lineTo(innerPts[i].x, innerPts[i].y);
  spiralShape.closePath();

  const spiralGeo = new THREE.ExtrudeGeometry(spiralShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2
  });
  spiralGeo.computeBoundingBox();
  const bb = spiralGeo.boundingBox;
  spiralGeo.translate(-(bb.min.x + bb.max.x) * 0.5, -(bb.min.y + bb.max.y) * 0.5, 0);

  const spiralMesh = new THREE.Mesh(spiralGeo, brassReliefMat);
  spiralMesh.position.z = 0.013;
  spiralMesh.castShadow = true;
  group.add(spiralMesh);

  return group;
}

function buildCandleEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090807);

  const addPanel = (color, intensity, w, h, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    envScene.add(m);
  };

  addPanel(0xffe5b0, 2.5, 12, 3.8, [0, 5.4, 4.4], [0.72, 0, 0]);
  addPanel(0xd8a862, 1.8, 5, 8, [6.4, 1.2, 3.6], [0, -1.1, 0]);
  addPanel(0x9fb2cc, 1.2, 5, 8.5, [-6.8, 1.8, 3.0], [0, 1.15, 0]);
  addPanel(0x4c361d, 0.8, 9, 4.5, [0, -5.4, 3.2], [-1.0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.045);
  pmrem.dispose();
  envScene.traverse((o) => {
    if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
  });
  return rt;
}


export {
  createRoundedRectShape,
  createPocketShape,
  createNormalizedShapeFace,
  createCurvedPaperGeometry,
  createBrassCornerMesh,
  createErrorPathwayMedallion,
  buildCandleEnvironment,
};
