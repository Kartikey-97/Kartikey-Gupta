import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, createRNG } from '@/engine/shared/canvas-utils';
import { toTexture, buildNormalFromFloatHeight } from './stele-pbr';

const MUSHROOM_COLONIES = [
  { x:  1.62, y: -0.96, scale: 1.15, kind: 'hero' },      // Lush hero colony rising from damp broken bottom-left edge!
  { x: -1.78, y:  0.14, scale: 0.96, kind: 'secondary' }  // Secondary woodland colony in upper-right mossy crevice!
];

/* =========================================================================
   6. PHOTOREALISTIC 3D WOODLAND MUSHROOMS (2.4x LARGER!) + VELVET 3D MOSS
      Grows out of stone crevices and curves gracefully UPWARD so you see
      full iconic curved stalks, organic mottled caps, gills & mossy roots!
   ========================================================================= */
function createMushroomAndMossPBR(renderer) {
  const S = 256;
  const rng = createRNG(9931);

  /* A) Photorealistic Woodland Mushroom Cap PBR (Fixed Orientation: y=0 = Umber Crown, y=S = Pale Ruffled Rim!) */
  const buildCapVariant = (crownCol, midCol, rimCol, seedOffset) => {
    const r2 = createRNG(7700 + seedOffset);
    const alb = makeCanvas(S, S), hgt = makeCanvas(S, S);
    const ca = alb.getContext('2d'), ch = hgt.getContext('2d', { willReadFrequently: true });

    // Canvas y=0 maps to LatheGeometry v=1 (Crown peak); y=S maps to v=0 (Outer margin rim)
    const g = ca.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0.00, crownCol);
    g.addColorStop(0.38, midCol);
    g.addColorStop(0.82, rimCol);
    g.addColorStop(1.00, '#dfd4be');
    ca.fillStyle = g; ca.fillRect(0, 0, S, S);
    ch.fillStyle = 'rgb(128,128,128)'; ch.fillRect(0, 0, S, S);

    // Organic mottled moisture blotches & subtle earthy scales across cap surface
    for (let i = 0; i < 950; i++) {
      const x = r2() * S, y = r2() * S, rx = 2 + r2() * 9, ry = 1.5 + r2() * 6;
      const dark = r2() > 0.45;
      ca.fillStyle = dark ? `rgba(34, 22, 12, ${(0.06 + r2() * 0.14).toFixed(3)})` : `rgba(246, 238, 220, ${(0.05 + r2() * 0.12).toFixed(3)})`;
      ca.beginPath(); ca.ellipse(x, y, rx, ry, r2() * Math.PI, 0, Math.PI * 2); ca.fill();

      ch.fillStyle = dark ? 'rgb(112,112,112)' : 'rgb(144,144,144)';
      ch.beginPath(); ch.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2); ch.fill();
    }

    // Delicate translucent margin striations ONLY near the outer rim (y = 0.62*S .. S)
    for (let i = 0; i < 84; i++) {
      const x = (i / 84) * S;
      ca.strokeStyle = i % 2 === 0 ? 'rgba(38, 24, 14, 0.16)' : 'rgba(250, 242, 226, 0.14)';
      ca.lineWidth = 2.0;
      ca.beginPath(); ca.moveTo(x, S * 0.64); ca.lineTo(x + (r2() - 0.5) * 5, S); ca.stroke();
      ch.strokeStyle = i % 2 === 0 ? 'rgb(104,104,104)' : 'rgb(152,152,152)';
      ch.lineWidth = 2.2;
      ch.beginPath(); ch.moveTo(x, S * 0.66); ch.lineTo(x, S); ch.stroke();
    }

    const d = ch.getImageData(0, 0, S, S).data;
    const arr = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) arr[i] = d[i * 4] / 255;

    const map = toTexture(alb, renderer, true); map.wrapS = THREE.RepeatWrapping;
    const normalMap = toTexture(buildNormalFromFloatHeight(arr, S, S, 1.9), renderer, false);
    normalMap.wrapS = THREE.RepeatWrapping;

    return {
      mat: new THREE.MeshStandardMaterial({
        map, normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.56, // Slight damp woodland cuticle sheen
        metalness: 0.02
      }),
      texs: [map, normalMap]
    };
  };

  // Two complementary natural woodland mushroom species tones (warm honey-chestnut & weathered pale-ochre)
  const capA = buildCapVariant('#4e321d', '#8c5e35', '#cbb18b', 1);
  const capB = buildCapVariant('#654930', '#a68762', '#d7cab0', 2);

  /* B) Deeply Pleated Botanical Underside Gills (Lamellae) */
  const gillAlb = makeCanvas(S, S), gillHgt = makeCanvas(S, S);
  const ga = gillAlb.getContext('2d'), gh = gillHgt.getContext('2d', { willReadFrequently: true });
  const gg = ga.createLinearGradient(0, 0, 0, S);
  gg.addColorStop(0.0, '#8d7b64'); // deeper shadow near stem
  gg.addColorStop(0.6, '#c8baa2');
  gg.addColorStop(1.0, '#dfd4be');
  ga.fillStyle = gg; ga.fillRect(0, 0, S, S);
  gh.fillStyle = 'rgb(128,128,128)'; gh.fillRect(0, 0, S, S);

  const gillCount = 88;
  for (let i = 0; i < gillCount; i++) {
    const x = (i / gillCount) * S;
    const yStart = (i % 2 === 1) ? S * 0.42 : 0;
    ga.strokeStyle = 'rgba(42, 30, 18, 0.56)'; ga.lineWidth = 2.0;
    ga.beginPath(); ga.moveTo(x, yStart); ga.lineTo(x, S); ga.stroke();
    ga.strokeStyle = 'rgba(250, 244, 232, 0.45)'; ga.lineWidth = 1.0;
    ga.beginPath(); ga.moveTo(x + 2, yStart); ga.lineTo(x + 2, S); ga.stroke();

    gh.strokeStyle = 'rgb(28,28,28)'; gh.lineWidth = 2.4;
    gh.beginPath(); gh.moveTo(x, yStart); gh.lineTo(x, S); gh.stroke();
    gh.strokeStyle = 'rgb(220,220,220)'; gh.lineWidth = 1.6;
    gh.beginPath(); gh.moveTo(x + 2.5, yStart); gh.lineTo(x + 2.5, S); gh.stroke();
  }
  const gd = gh.getImageData(0, 0, S, S).data;
  const gArr = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) gArr[i] = gd[i * 4] / 255;
  const gillMap = toTexture(gillAlb, renderer, true); gillMap.wrapS = THREE.RepeatWrapping;
  const gillNorm = toTexture(buildNormalFromFloatHeight(gArr, S, S, 2.8), renderer, false); gillNorm.wrapS = THREE.RepeatWrapping;

  const gillMat = new THREE.MeshStandardMaterial({
    map: gillMap, normalMap: gillNorm,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.84, metalness: 0.01,
    emissive: new THREE.Color(0x6fb2dc),
    emissiveIntensity: 0.0,
    side: THREE.DoubleSide
  });

  /* C) Fibrous Cream-to-Umber Woodland Stalk Texture */
  const stemAlb = makeCanvas(256, 256), stemHgt = makeCanvas(256, 256);
  const sa = stemAlb.getContext('2d'), sh = stemHgt.getContext('2d', { willReadFrequently: true });
  const sg = sa.createLinearGradient(0, 0, 0, 256);
  sg.addColorStop(0.0, '#e6dcc8'); // pale cream under gills (v=1)
  sg.addColorStop(0.58, '#c5b79d');
  sg.addColorStop(1.0, '#5a4a34'); // earthy moss-stained base (v=0)
  sa.fillStyle = sg; sa.fillRect(0, 0, 256, 256);
  sh.fillStyle = 'rgb(128,128,128)'; sh.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 72; i++) {
    const x = (i / 72) * 256;
    sa.strokeStyle = i % 2 ? 'rgba(54, 42, 28, 0.16)' : 'rgba(252, 246, 234, 0.18)';
    sa.lineWidth = 1.6;
    sa.beginPath(); sa.moveTo(x, 0); sa.lineTo(x + (rng() - 0.5) * 4, 256); sa.stroke();
    sh.strokeStyle = i % 2 ? 'rgb(98,98,98)' : 'rgb(158,158,158)';
    sh.lineWidth = 2.0;
    sh.beginPath(); sh.moveTo(x, 0); sh.lineTo(x, 256); sh.stroke();
  }
  const sd = sh.getImageData(0, 0, 256, 256).data;
  const sArr = new Float32Array(256 * 256);
  for (let i = 0; i < 256 * 256; i++) sArr[i] = sd[i * 4] / 255;
  const stemMap = toTexture(stemAlb, renderer, true); stemMap.wrapS = THREE.RepeatWrapping;
  const stemNorm = toTexture(buildNormalFromFloatHeight(sArr, 256, 256, 1.8), renderer, false); stemNorm.wrapS = THREE.RepeatWrapping;

  const stemMat = new THREE.MeshStandardMaterial({
    map: stemMap, normalMap: stemNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82, metalness: 0.01
  });

  /* D) High-Detail Velvet Forest Moss PBR (Granular Multi-Tone Forest Olive/Emerald/Ochre) */
  const mossAlb = makeCanvas(S, S), mossHgt = makeCanvas(S, S);
  const ma = mossAlb.getContext('2d'), mh = mossHgt.getContext('2d', { willReadFrequently: true });
  ma.fillStyle = '#25311a'; ma.fillRect(0, 0, S, S);
  mh.fillStyle = 'rgb(64,64,64)'; mh.fillRect(0, 0, S, S);

  for (let i = 0; i < 9500; i++) {
    const x = rng() * S, y = rng() * S, r = 1.2 + rng() * 3.6;
    const t = rng();
    if (t < 0.30) ma.fillStyle = '#1b2613';
    else if (t < 0.65) ma.fillStyle = '#364a22';
    else if (t < 0.88) ma.fillStyle = '#4f682f';
    else ma.fillStyle = '#75823d'; // warm sunlit dry moss tips!
    ma.beginPath(); ma.arc(x, y, r, 0, Math.PI * 2); ma.fill();

    const hv = Math.round(90 + t * 155);
    mh.fillStyle = `rgb(${hv},${hv},${hv})`;
    mh.beginPath(); mh.arc(x, y, r * 0.85, 0, Math.PI * 2); mh.fill();
  }
  const md = mh.getImageData(0, 0, S, S).data;
  const mArr = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) mArr[i] = md[i * 4] / 255;
  const mossMap = toTexture(mossAlb, renderer, true); mossMap.wrapS = mossMap.wrapT = THREE.RepeatWrapping;
  const mossNorm = toTexture(buildNormalFromFloatHeight(mArr, S, S, 3.8), renderer, false); mossNorm.wrapS = mossNorm.wrapT = THREE.RepeatWrapping;

  const mossMat = new THREE.MeshStandardMaterial({
    map: mossMap, normalMap: mossNorm,
    normalScale: new THREE.Vector2(2.0, 2.0),
    roughness: 0.96, metalness: 0.0
  });

  return {
    capMats: [capA.mat, capB.mat],
    gillMat, stemMat, mossMat,
    disposables: [
      ...capA.texs, capA.mat, ...capB.texs, capB.mat,
      gillMap, gillNorm, gillMat,
      stemMap, stemNorm, stemMat,
      mossMap, mossNorm, mossMat
    ]
  };
}

/**
 * Build a Large, Realistic Gravity-Curved 3D Woodland Mushroom Growing Out of a Vertical Stone Wall:
 * Coordinates in colGrp (rotated Y=PI): +Z = outward from rear stone, +Y = UP, +X = right!
 */
function buildWallWoodlandMushroom(mats, spec, rng, disposables) {
  const grp = new THREE.Group();
  const {
    stemH, outZ, leanX, stemR,
    capR, capH, capMatIdx, capTiltForward, capRollZ, waveAmp, hasRing
  } = spec;

  // 1. Natural Vertical-Wall Arching Stalk (emerges from mossy crack -> curves gracefully UPWARD!)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -0.025),
    new THREE.Vector3(leanX * 0.25, stemH * 0.14, outZ * 0.62),
    new THREE.Vector3(leanX * 0.72, stemH * 0.56, outZ * 0.98),
    new THREE.Vector3(leanX, stemH, outZ * 0.88)
  ]);

  const stemSegs = 20, radSegs = 14;
  const stemGeo = new THREE.TubeGeometry(curve, stemSegs, stemR, radSegs, false);
  const sp = stemGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const ringIdx = Math.floor(i / (radSegs + 1));
    const t = ringIdx / stemSegs;
    const center = curve.getPointAt(clamp(t, 0, 1));
    // Natural bulbous rooted base -> graceful slender mid-stalk -> slight flare under gills
    const taper = lerp(1.52, 0.72, smoothstep(0, 0.72, t)) + smoothstep(0.78, 1.0, t) * 0.28;
    sp.setXYZ(
      i,
      center.x + (sp.getX(i) - center.x) * taper,
      center.y + (sp.getY(i) - center.y) * taper,
      center.z + (sp.getZ(i) - center.z) * taper
    );
  }
  sp.needsUpdate = true;
  stemGeo.computeVertexNormals();
  const stemMesh = new THREE.Mesh(stemGeo, mats.stemMat);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  grp.add(stemMesh);
  disposables.push(stemGeo);

  // Subtle botanical stem skirt / collar ring (annulus) on larger mature mushrooms
  if (hasRing) {
    const rPos = curve.getPointAt(0.76);
    const rTan = curve.getTangentAt(0.76);
    const ringGeo = new THREE.CylinderGeometry(stemR * 0.88, stemR * 1.65, stemR * 1.4, 16, 1, true);
    const ringMesh = new THREE.Mesh(ringGeo, mats.stemMat);
    ringMesh.position.copy(rPos);
    ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rTan);
    grp.add(ringMesh);
    disposables.push(ringGeo);
  }

  // 2. Organic Ruffled Woodland Cap Tilted Gracefully Forward so Both Cap Dome & Shaded Gills Read Clearly!
  const tipPos = curve.getPointAt(1);
  const capGroup = new THREE.Group();
  capGroup.position.copy(tipPos);
  capGroup.rotation.set(capTiltForward, rng() * Math.PI * 2, capRollZ);

  // Graceful broad convex/campanulate cap with soft turned margin lip & subtle central umbo
  const capPts = [
    new THREE.Vector2(capR * 0.96, -capH * 0.14), // softly curled under-margin
    new THREE.Vector2(capR * 1.01, -capH * 0.02), // rim edge
    new THREE.Vector2(capR * 0.92,  capH * 0.24),
    new THREE.Vector2(capR * 0.70,  capH * 0.56),
    new THREE.Vector2(capR * 0.42,  capH * 0.84),
    new THREE.Vector2(capR * 0.16,  capH * 0.99),
    new THREE.Vector2(0.001,        capH * 1.04)  // gentle woodland crown umbo
  ];
  const capGeo = new THREE.LatheGeometry(capPts, 34);
  const cp = capGeo.attributes.position;
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < cp.count; i++) {
    const vx = cp.getX(i), vy = cp.getY(i), vz = cp.getZ(i);
    const rad = Math.hypot(vx, vz);
    const rimFrac = clamp(rad / Math.max(0.001, capR), 0, 1);
    const ang = Math.atan2(vz, vx);
    const ripple = (Math.sin(ang * 3 + phase) * 0.55 + Math.cos(ang * 5 - phase * 1.3) * 0.35) * waveAmp * rimFrac * rimFrac;
    const radialWobble = 1 + Math.sin(ang * 2 + phase * 0.8) * 0.09 * rimFrac + Math.cos(ang * 4 - phase) * 0.04 * rimFrac;
    cp.setXYZ(i, vx * radialWobble, vy + ripple, vz * radialWobble);
  }
  cp.needsUpdate = true;
  capGeo.computeVertexNormals();
  const capMesh = new THREE.Mesh(capGeo, mats.capMats[capMatIdx % mats.capMats.length]);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  capGroup.add(capMesh);
  disposables.push(capGeo);

  // 3. Concave Pleated Underside Gill Sheet
  const gillPts = [
    new THREE.Vector2(capR * 0.95, -capH * 0.12),
    new THREE.Vector2(capR * 0.52,  capH * 0.10),
    new THREE.Vector2(stemR * 0.85, -capH * 0.08)
  ];
  const gillGeo = new THREE.LatheGeometry(gillPts, 34);
  const gp = gillGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const vx = gp.getX(i), vy = gp.getY(i), vz = gp.getZ(i);
    const rad = Math.hypot(vx, vz);
    const rimFrac = clamp(rad / Math.max(0.001, capR), 0, 1);
    const ang = Math.atan2(vz, vx);
    const ripple = (Math.sin(ang * 3 + phase) * 0.55 + Math.cos(ang * 5 - phase * 1.3) * 0.35) * waveAmp * rimFrac * rimFrac;
    const radialWobble = 1 + Math.sin(ang * 2 + phase * 0.8) * 0.09 * rimFrac + Math.cos(ang * 4 - phase) * 0.04 * rimFrac;
    gp.setXYZ(i, vx * radialWobble, vy + ripple, vz * radialWobble);
  }
  gp.needsUpdate = true;
  gillGeo.computeVertexNormals();
  const gillMesh = new THREE.Mesh(gillGeo, mats.gillMat);
  capGroup.add(gillMesh);
  disposables.push(gillGeo);

  grp.add(capGroup);
  return grp;
}

/** Build Lush 3D Organic Velvet Moss Cushions & Creeping Moss Clumps Hugging the Stone Beneath the Stalks */
function buildMossBed(mossMat, scale, rng, disposables) {
  const bed = new THREE.Group();
  const tuftCount = 24;

  for (let i = 0; i < tuftCount; i++) {
    const isCore = i < 9;
    const r = (isCore ? (0.14 + rng() * 0.11) : (0.055 + rng() * 0.075)) * scale;
    const geo = new THREE.IcosahedronGeometry(r, 2);
    const p = geo.attributes.position;
    const ph = rng() * Math.PI * 2;
    for (let v = 0; v < p.count; v++) {
      const vx = p.getX(v), vy = p.getY(v), vz = p.getZ(v);
      const lump = 0.78 + 0.38 * (Math.sin(vx * 22 + ph) * Math.cos(vy * 24 - ph) * 0.5 + 0.5);
      // Flatten softly against the stone wall (Z thin, X/Y organic spreading moss hummock)
      p.setXYZ(v, vx * 1.35 * lump, vy * 0.92 * lump, vz * 0.34 * lump);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mossMat);
    const ang = rng() * Math.PI * 2;
    const dist = (isCore ? rng() * 0.24 : 0.16 + rng() * 0.36) * scale;
    mesh.position.set(
      Math.cos(ang) * dist * 1.25,
      Math.sin(ang) * dist * 0.65 - 0.03 * scale,
      0.008 + (isCore ? 0.022 : 0.006) * scale
    );
    mesh.rotation.set((rng() - 0.5) * 0.3, (rng() - 0.5) * 0.3, rng() * Math.PI);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bed.add(mesh);
    disposables.push(geo);
  }

  return bed;
}

/** Assemble Frank Lee's Enlarged Realistic 3D Mushroom Colonies + Moss Beds on the Back of the Slate */
function createFrankMushroomColonies(zBackFace, renderer, disposables) {
  const root = new THREE.Group();
  const mats = createMushroomAndMossPBR(renderer);
  disposables.push(...mats.disposables);
  const rng = createRNG(31415);

  MUSHROOM_COLONIES.forEach((cl) => {
    const colGrp = new THREE.Group();
    // Local +Z points OUTWARD from rear stone face toward viewer when flipped 180°; +Y points UP!
    colGrp.position.set(cl.x, cl.y, -zBackFace);
    colGrp.rotation.y = Math.PI;

    // 1. Lush Velvet 3D Moss Cushion Bed at the Base of the Mushrooms
    colGrp.add(buildMossBed(mats.mossMat, cl.scale, rng, disposables));

    // 2. Tiered Realistic Woodland Mushrooms (2.4x Larger — Hero Caps, Mid Stalks & Baby Pins!)
    const layout = cl.kind === 'hero'
      ? [
          // Hero tall arching pair + fanning companions + mossy baby pins
          { ox:  0.04, oy:  0.02, stemH: 0.94, outZ: 0.44, leanX:  0.22, stemR: 0.056, capR: 0.35, capH: 0.19, tilt: 0.44, roll: -0.22, mat: 0, ring: true  },
          { ox: -0.18, oy:  0.00, stemH: 0.72, outZ: 0.38, leanX: -0.24, stemR: 0.046, capR: 0.28, capH: 0.16, tilt: 0.50, roll:  0.26, mat: 1, ring: true  },
          { ox:  0.26, oy: -0.04, stemH: 0.54, outZ: 0.34, leanX:  0.34, stemR: 0.038, capR: 0.23, capH: 0.13, tilt: 0.54, roll: -0.34, mat: 0, ring: false },
          { ox: -0.04, oy: -0.08, stemH: 0.42, outZ: 0.46, leanX:  0.02, stemR: 0.032, capR: 0.20, capH: 0.12, tilt: 0.36, roll:  0.08, mat: 1, ring: false },
          { ox: -0.32, oy: -0.06, stemH: 0.36, outZ: 0.26, leanX: -0.22, stemR: 0.028, capR: 0.15, capH: 0.10, tilt: 0.56, roll:  0.38, mat: 0, ring: false },
          { ox:  0.16, oy: -0.10, stemH: 0.24, outZ: 0.26, leanX:  0.14, stemR: 0.022, capR: 0.11, capH: 0.08, tilt: 0.46, roll: -0.20, mat: 1, ring: false },
          { ox: -0.15, oy: -0.12, stemH: 0.18, outZ: 0.22, leanX: -0.10, stemR: 0.018, capR: 0.08, capH: 0.06, tilt: 0.48, roll:  0.16, mat: 0, ring: false }
        ]
      : [
          { ox:  0.02, oy:  0.00, stemH: 0.80, outZ: 0.40, leanX: -0.18, stemR: 0.048, capR: 0.31, capH: 0.17, tilt: 0.46, roll:  0.22, mat: 1, ring: true  },
          { ox:  0.20, oy: -0.03, stemH: 0.58, outZ: 0.34, leanX:  0.22, stemR: 0.038, capR: 0.23, capH: 0.14, tilt: 0.52, roll: -0.26, mat: 0, ring: true  },
          { ox: -0.18, oy: -0.06, stemH: 0.44, outZ: 0.36, leanX: -0.24, stemR: 0.032, capR: 0.19, capH: 0.11, tilt: 0.48, roll:  0.30, mat: 0, ring: false },
          { ox:  0.04, oy: -0.09, stemH: 0.30, outZ: 0.30, leanX:  0.08, stemR: 0.024, capR: 0.13, capH: 0.09, tilt: 0.40, roll: -0.12, mat: 1, ring: false },
          { ox: -0.10, oy: -0.11, stemH: 0.20, outZ: 0.22, leanX: -0.08, stemR: 0.018, capR: 0.085, capH: 0.065, tilt: 0.45, roll: 0.14, mat: 0, ring: false }
        ];

    const s = cl.scale;
    layout.forEach((item) => {
      const m = buildWallWoodlandMushroom(mats, {
        stemH: item.stemH * s,
        outZ: item.outZ * s,
        leanX: item.leanX * s,
        stemR: item.stemR * s,
        capR: item.capR * s,
        capH: item.capH * s,
        capMatIdx: item.mat,
        capTiltForward: item.tilt,
        capRollZ: item.roll,
        waveAmp: 0.036 * (item.capR / 0.30) * s,
        hasRing: item.ring
      }, rng, disposables);
      m.position.set(item.ox * s, item.oy * s, 0);
      colGrp.add(m);
    });

    root.add(colGrp);
  });

  return { group: root, gillMat: mats.gillMat };
}

/* =========================================================================
   7. CRUMBLING CORNER ROCK SHARDS + STUDIO ENVIRONMENT
   ========================================================================= */
function createCrumblingCornerShards(w, h, mat) {
  const rng = createRNG(4419);
  const shards = [];
  const specs = [
    { x: 0.395, y: -0.435, z:  0.07, r: 0.135, sx: 1.4, sy: 0.82, sz: 0.72 },
    { x: 0.448, y: -0.352, z: -0.02, r: 0.118, sx: 1.2, sy: 0.92, sz: 0.68 },
    { x: 0.335, y: -0.468, z:  0.03, r: 0.095, sx: 1.3, sy: 0.72, sz: 0.65 },
    { x: 0.474, y: -0.285, z:  0.08, r: 0.082, sx: 0.9, sy: 1.25, sz: 0.62 },
    { x: 0.430, y: -0.442, z:  0.12, r: 0.062, sx: 1.2, sy: 0.85, sz: 0.80 },
    { x: 0.372, y: -0.492, z: -0.05, r: 0.056, sx: 1.1, sy: 0.80, sz: 0.70 },
    { x: 0.486, y: -0.395, z:  0.02, r: 0.050, sx: 1.0, sy: 0.90, sz: 0.75 },
    { x: 0.456, y: -0.462, z:  0.06, r: 0.038, sx: 1.0, sy: 1.00, sz: 0.85 }
  ];

  specs.forEach((sp, idx) => {
    const geo = new THREE.DodecahedronGeometry(sp.r, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = 0.78 + 0.36 * (Math.sin(vx * 18 + idx) * Math.cos(vy * 21 - idx) * 0.5 + 0.5);
      p.setXYZ(i, vx * sp.sx * n, vy * sp.sy * n, vz * sp.sz * n);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    const bx = sp.x * w, by = sp.y * h;
    mesh.position.set(bx, by, sp.z);
    mesh.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    shards.push({
      mesh, geo,
      baseX: bx, baseY: by, baseZ: sp.z,
      baseRotX: mesh.rotation.x, baseRotY: mesh.rotation.y, baseRotZ: mesh.rotation.z,
      phase: rng() * Math.PI * 2,
      speed: 0.38 + rng() * 0.32,
      amp: 0.012 + rng() * 0.012
    });
  });

  return shards;
}

function buildStormStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x07080b);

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

  addPanel(0xf0f6ff, 1.9, 12, 3.8, [-1.8, 5.8, 4.2], [0.74, 0, 0]);
  addPanel(0x9ec4ec, 1.8, 5.5, 9.0, [-6.8, 2.0, 3.2], [0, 1.12, 0]);
  addPanel(0xd4ba88, 1.1, 5.0, 8.2, [6.4, 1.2, 3.4], [0, -1.1, 0]);
  addPanel(0x1f2838, 0.7, 9.0, 4.5, [0, -5.6, 3.2], [-1.0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.045);
  pmrem.dispose();
  envScene.traverse((o) => {
    if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
  });
  return rt;
}


export {
  MUSHROOM_COLONIES,
  createFrankMushroomColonies,
  createCrumblingCornerShards,
  buildStormStudioEnv,
};
