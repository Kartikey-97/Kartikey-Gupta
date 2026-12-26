import * as THREE from 'three';
import { clamp, lerp, createRNG, loadFirstImage, makeCanvas } from '@/engine/shared/canvas-utils';
import { WORLD_ANCHORS } from './world-spline';
import {
  cleanBasaltStoneTexture,
  compilePortalTexture,
  compileSculptedBookcaseBay,
  createAntiqueFloorTex,
  createLeatherBlotterPBR,
  createWalnutGrainPBR,
  makeSoftGlowTexture,
  sliceBookcasePanelTexture,
} from './world-textures';

/**
 * THE BACKLUND MYSTERY — Unified Photorealistic + Sculpted 3D World Architecture
 *  - Roofed Victorian Study + SINGLE True 3D Gothic Arched Swinging Leaded Casement Window (Zero double shutters!)
 *  - Rain-Soaked Wet Cobblestone Courtyard + Mechanical Splitting Stone Chanis Gate Vault Doors
 *  - Pure Charcoal-Slate Basalt Shaft (zero green dots!) + Sculpted Wrought-Iron Wall Torches with GLSL Flames
 *  - 100% Unified Sculpted 3D PBR Relief Swinging Mahogany Bookcases (normal-mapped antique books + 0.54m cabinet depth!)
 *  - Baroque LatheGeometry Brass Candlesticks + Live GLSL Teardrop Flames + Carved Wainscot Parlor Mantel
 */

/**
 * Builds ONE heavy 3D semicircular stone vault door (solid top cobblestone lid +
 * bottom + curved rim via CylinderGeometry, plus solid vertical split-face stone beam).
 * Planar UVs match courtFloor's exact 6.2m cobblestone tile scale so closed ground is seamless!
 */
function createHalfDiscGeo(radius, thetaStart, depth) {
  const geo = new THREE.CylinderGeometry(radius, radius, depth, 36, 1, false, thetaStart, Math.PI);
  // Shift so bottom is at y = 0 and top cobblestone face is cleanly at y = depth
  geo.translate(0, depth * 0.5, 0);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + 14.5) / 6.2, (pos.getZ(i) + 14.5) / 6.2);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Procedural translucent Victorian diamond-leaded rain-streaked glass pane texture */
function createLeadedGlassTex(renderer) {
  const W = 512, H = 768;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(130, 155, 185, 0.20)');
  g.addColorStop(0.5, 'rgba(72, 92, 118, 0.12)');
  g.addColorStop(1, 'rgba(160, 145, 120, 0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const rng = createRNG(411);
  ctx.strokeStyle = 'rgba(210, 228, 250, 0.18)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 42; i++) {
    const rx = rng() * W, ry = rng() * H, len = 24 + rng() * 58;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.12, ry + len);
    ctx.stroke();
  }

  // Authentic diamond lead caming lattice
  ctx.strokeStyle = 'rgba(24, 20, 16, 0.90)';
  ctx.lineWidth = 4.2;
  const stepX = 64, stepY = 96;
  for (let x = -H; x <= W + H; x += stepX) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H * (stepX / stepY), H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - H * (stepX / stepY), H); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(175, 185, 200, 0.26)';
  ctx.lineWidth = 1.1;
  for (let x = -H; x <= W + H; x += stepX) {
    ctx.beginPath(); ctx.moveTo(x + 1.5, 0); ctx.lineTo(x + 1.5 + H * (stepX / stepY), H); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.38, 0.20);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/**
 * Builds ONE sculpted pointed-Gothic-arch 3D mahogany & leaded-glass casement door leaf!
 * Matches the EXACT pointed Gothic arch curve of `study-window-arch.webp` (`doorW = 2.41m`,
 * vertical outer jamb `3.66m`, graceful Gothic arch curve rising to apex `5.55m` at the center seam!).
 * Local origin `(0, 0, 0)` is at the bottom-outer hinge pivot!
 */
function buildGothicArchedCasement(isLeft, doorW, straightH, totalH, woodMat, ironMat, glassMat, disposables) {
  const hingeGrp = new THREE.Group();
  const dir = isLeft ? 1 : -1;
  const frameT = 0.16;
  const depth = 0.10;

  // Outer pointed-arch silhouette (always CCW via canonical +X then mirrored cleanly!)
  const makeArchPoints = (inset) => {
    const x0 = inset;
    const x1 = doorW - inset;
    const y0 = inset;
    const ySpring = straightH - inset * 0.2;
    const yTop = totalH - inset * 1.15;
    return { x0, x1, y0, ySpring, yTop };
  };

  const o = makeArchPoints(0);
  const outer = new THREE.Shape();
  outer.moveTo(o.x0, o.y0);
  outer.lineTo(o.x1, o.y0);
  outer.lineTo(o.x1, o.yTop);
  outer.quadraticCurveTo(o.x0 + (o.x1 - o.x0) * 0.18, o.yTop - (o.yTop - o.ySpring) * 0.22, o.x0, o.ySpring);
  outer.closePath();

  const inn = makeArchPoints(frameT);
  const hole = new THREE.Path();
  hole.moveTo(inn.x0, inn.y0);
  hole.lineTo(inn.x0, inn.ySpring);
  hole.quadraticCurveTo(inn.x0 + (inn.x1 - inn.x0) * 0.18, inn.yTop - (inn.yTop - inn.ySpring) * 0.22, inn.x1, inn.yTop);
  hole.lineTo(inn.x1, inn.y0);
  hole.closePath();
  outer.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 20,
  });
  frameGeo.translate(0, 0, -depth * 0.5);
  // Normalize UVs smoothly across the carved walnut wood grain!
  {
    const p = frameGeo.attributes.position, u = frameGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 0.35, p.getY(i) * 0.22);
    u.needsUpdate = true;
  }

  // Exact pointed-arch glass pane filling the inner hole!
  const paneShape = new THREE.Shape();
  paneShape.moveTo(inn.x0 - 0.02, inn.y0 - 0.02);
  paneShape.lineTo(inn.x1 + 0.02, inn.y0 - 0.02);
  paneShape.lineTo(inn.x1 + 0.02, inn.yTop + 0.02);
  paneShape.quadraticCurveTo(
    inn.x0 + (inn.x1 - inn.x0) * 0.18,
    inn.yTop - (inn.yTop - inn.ySpring) * 0.22,
    inn.x0 - 0.02,
    inn.ySpring
  );
  paneShape.closePath();
  const paneGeo = new THREE.ShapeGeometry(paneShape, 20);

  // Subtle carved inner wooden mullion & transom ribs matching classic Gothic lancets
  const mullX = doorW * 0.52;
  const mullTop = straightH + (totalH - straightH) * 0.72;
  const mullGeo = new THREE.BoxGeometry(0.075, mullTop - frameT, depth * 0.85);
  const transGeo = new THREE.BoxGeometry(doorW - frameT * 1.9, 0.075, depth * 0.85);
  const strapGeo = new THREE.BoxGeometry(0.46, 0.09, depth + 0.035);
  const latchGeo = new THREE.BoxGeometry(0.07, 0.26, 0.20);

  const leaf = new THREE.Group();
  const frameMesh = new THREE.Mesh(frameGeo, woodMat);
  const paneMesh = new THREE.Mesh(paneGeo, glassMat);
  const mull = new THREE.Mesh(mullGeo, woodMat); mull.position.set(mullX, frameT + (mullTop - frameT) * 0.5, 0);
  const t1 = new THREE.Mesh(transGeo, woodMat); t1.position.set(doorW * 0.5, straightH * 0.38, 0);
  const t2 = new THREE.Mesh(transGeo, woodMat); t2.position.set(doorW * 0.5, straightH * 0.76, 0);
  const s1 = new THREE.Mesh(strapGeo, ironMat); s1.position.set(0.24, straightH * 0.22, 0);
  const s2 = new THREE.Mesh(strapGeo, ironMat); s2.position.set(0.24, straightH * 0.84, 0);
  const latch = new THREE.Mesh(latchGeo, ironMat); latch.position.set(doorW - 0.10, straightH * 0.44, 0.07);

  leaf.add(frameMesh, paneMesh, mull, t1, t2, s1, s2, latch);
  // Mirror cleanly for the Right casement leaf!
  if (dir < 0) leaf.scale.x = -1;
  hingeGrp.add(leaf);

  disposables.push(frameGeo, paneGeo, mullGeo, transGeo, strapGeo, latchGeo);
  return hingeGrp;
}

/** Animated 3D GLSL teardrop flame ShaderMaterial (highp precision matching Three.js vertex shader!) */
function createCandleFlameShader(disposables) {
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float tip = uv.y * uv.y;
        p.x += (sin(uTime * 7.5 + position.y * 8.0) * 0.024 + sin(uTime * 15.2) * 0.010) * tip;
        p.z += cos(uTime * 6.3 + position.y * 6.0) * 0.016 * tip;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;
        float taper = sin(clamp(y, 0.0, 1.0) * 3.14159) * pow(max(0.0, 1.0 - y * 0.62), 0.72);
        float d = abs(x) / max(0.001, taper * 0.92);
        float body = smoothstep(1.05, 0.12, d) * smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.80, y);
        float core = smoothstep(0.60, 0.0, length(vec2(x * 1.45, (y - 0.30) * 1.75)));
        float blueBase = smoothstep(0.32, 0.04, y) * smoothstep(0.75, 0.1, d);

        vec3 outerCol = vec3(1.0, 0.44, 0.06);
        vec3 midCol = vec3(1.0, 0.82, 0.34);
        vec3 coreCol = vec3(1.0, 0.98, 0.88);
        vec3 col = mix(outerCol, midCol, smoothstep(0.95, 0.25, d));
        col = mix(col, coreCol, core);
        col = mix(col, vec3(0.28, 0.56, 1.0), blueBase * 0.65);

        float flick = 0.92 + 0.08 * sin(uTime * 13.0);
        gl_FragColor = vec4(col * 1.35 * flick, body * 0.96);
      }
    `,
  });
  disposables.push(mat);
  return { mat, uniforms };
}

/** Sculpted 3D Wrought-Iron Medieval Wall Sconce Torch + Live GLSL Flame for the Chanis Gate Shaft! */
function buildWroughtIronTorch(ironMat, woodMat, flameMat, warmGlowTex, disposables) {
  const grp = new THREE.Group();

  // Iron backplate & angled forged arm mounted flush on the circular stone shaft wall
  const plateGeo = new THREE.BoxGeometry(0.14, 0.52, 0.05);
  const plate = new THREE.Mesh(plateGeo, ironMat);
  plate.position.set(0, 0, -0.02);

  const armGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.34, 8);
  const arm = new THREE.Mesh(armGeo, ironMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, -0.06, 0.15);

  // Tapered wrought-iron torch basket & charred wooden handle angled slightly outward
  const torchPivot = new THREE.Group();
  torchPivot.position.set(0, -0.02, 0.30);
  torchPivot.rotation.x = 0.22;

  const handleGeo = new THREE.CylinderGeometry(0.048, 0.028, 0.58, 10);
  const handle = new THREE.Mesh(handleGeo, woodMat);
  handle.position.set(0, 0.04, 0);

  const cupGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.052, 0.28),
    new THREE.Vector2(0.085, 0.34),
    new THREE.Vector2(0.115, 0.44),
    new THREE.Vector2(0.125, 0.48),
    new THREE.Vector2(0.095, 0.48),
    new THREE.Vector2(0.065, 0.35),
  ], 10);
  const cup = new THREE.Mesh(cupGeo, ironMat);

  // Live crossed-plane 3D GLSL torch flame (sized leanly to prevent overdraw inside the narrow well!)
  const flameGeo = new THREE.PlaneGeometry(0.28, 0.54, 1, 4);
  flameGeo.translate(0, 0.27, 0);
  const f1 = new THREE.Mesh(flameGeo, flameMat); f1.position.set(0, 0.42, 0);
  const f2 = new THREE.Mesh(flameGeo, flameMat); f2.position.set(0, 0.42, 0); f2.rotation.y = Math.PI / 2;

  const haloMat = new THREE.SpriteMaterial({
    map: warmGlowTex, color: 0xffb858, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 0.66, 0);
  halo.scale.set(1.45, 1.45, 1);

  torchPivot.add(handle, cup, f1, f2, halo);
  grp.add(plate, arm, torchPivot);
  disposables.push(plateGeo, armGeo, handleGeo, cupGeo, flameGeo, haloMat);
  return { grp, halo };
}

/** Sculpted Baroque Victorian Brass Candlestick + Melted Wax Pillar + Live GLSL Teardrop Flame */
function buildBaroqueCandlestick(brassMat, waxMat, flameMat, warmGlowTex, disposables) {
  const grp = new THREE.Group();

  const standGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.00),
    new THREE.Vector2(0.27, 0.00),
    new THREE.Vector2(0.26, 0.035),
    new THREE.Vector2(0.22, 0.065),
    new THREE.Vector2(0.19, 0.11),
    new THREE.Vector2(0.11, 0.17),
    new THREE.Vector2(0.068, 0.22),
    new THREE.Vector2(0.095, 0.30),
    new THREE.Vector2(0.055, 0.40),
    new THREE.Vector2(0.088, 0.49),
    new THREE.Vector2(0.052, 0.58),
    new THREE.Vector2(0.155, 0.65),
    new THREE.Vector2(0.165, 0.68),
    new THREE.Vector2(0.092, 0.69),
    new THREE.Vector2(0.082, 0.78),
    new THREE.Vector2(0.098, 0.80),
    new THREE.Vector2(0.072, 0.80),
  ], 22);
  const stand = new THREE.Mesh(standGeo, brassMat);
  grp.add(stand);

  const waxGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.066, 0.78),
    new THREE.Vector2(0.068, 0.96),
    new THREE.Vector2(0.065, 1.15),
    new THREE.Vector2(0.067, 1.32),
    new THREE.Vector2(0.058, 1.38),
    new THREE.Vector2(0.025, 1.35),
    new THREE.Vector2(0.001, 1.34),
  ], 18);
  const wax = new THREE.Mesh(waxGeo, waxMat);
  grp.add(wax);

  const dripGeo = new THREE.CapsuleGeometry(0.011, 0.14, 4, 8);
  const d1 = new THREE.Mesh(dripGeo, waxMat); d1.position.set(0.062, 1.24, 0.02);
  const d2 = new THREE.Mesh(dripGeo, waxMat); d2.position.set(-0.048, 1.28, 0.042); d2.scale.set(0.85, 0.65, 0.85);
  grp.add(d1, d2);

  const wickMat = new THREE.MeshBasicMaterial({ color: 0x161210 });
  const wickGeo = new THREE.CylinderGeometry(0.004, 0.005, 0.065, 6);
  const wick = new THREE.Mesh(wickGeo, wickMat);
  wick.position.set(0, 1.385, 0);
  grp.add(wick);

  const flameGeo = new THREE.PlaneGeometry(0.14, 0.28, 1, 6);
  flameGeo.translate(0, 0.14, 0);
  const f1 = new THREE.Mesh(flameGeo, flameMat); f1.position.set(0, 1.39, 0);
  const f2 = new THREE.Mesh(flameGeo, flameMat); f2.position.set(0, 1.39, 0); f2.rotation.y = Math.PI / 2;
  grp.add(f1, f2);

  const haloMat = new THREE.SpriteMaterial({
    map: warmGlowTex, color: 0xffc66e, transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 1.50, 0);
  halo.scale.set(1.15, 1.15, 1);
  grp.add(halo);

  disposables.push(standGeo, waxGeo, dripGeo, wickMat, wickGeo, flameGeo, haloMat);
  return { grp, halo };
}

export function buildWorldArchitecture(renderer, disposables) {
  const root = new THREE.Group();
  const candleHalos = [];

  const warmGlowTex = makeSoftGlowTexture(255, 202, 110, 1);
  const oakFloorTex = createAntiqueFloorTex('#17100b', 5);
  const parlorFloorTex = createAntiqueFloorTex('#110c09', 5);
  const leadedGlassTex = createLeadedGlassTex(renderer);
  const candleFlame = createCandleFlameShader(disposables);
  disposables.push(warmGlowTex, oakFloorTex, parlorFloorTex, leadedGlassTex);

  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x26170e, map: oakFloorTex, roughness: 0.68, metalness: 0.06 });
  const richMahoganyMat = new THREE.MeshStandardMaterial({ color: 0x4a2c1b, map: oakFloorTex, roughness: 0.62, metalness: 0.08 });
  const agedBronzeMat = new THREE.MeshStandardMaterial({ color: 0x8d713f, metalness: 0.72, roughness: 0.48 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4ae62, metalness: 0.90, roughness: 0.24 });
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xeae0cc, emissive: new THREE.Color(0xffb858), emissiveIntensity: 0.14, roughness: 0.58, metalness: 0.02,
  });
  const ceilingMat = new THREE.MeshBasicMaterial({ color: 0x0c0806, fog: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, metalness: 0.82, roughness: 0.42 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    map: leadedGlassTex, transparent: true, opacity: 0.88, roughness: 0.16, metalness: 0.15,
    side: THREE.DoubleSide, depthWrite: false,
  });
  disposables.push(darkWoodMat, richMahoganyMat, agedBronzeMat, brassMat, waxMat, ceilingMat, ironMat, glassMat);

  // =========================================================================
  // 1. ACT I — ROOFED CASTLE STUDY + SINGLE TRUE 3D ARCHED SWINGING WINDOW!
  // =========================================================================
  const studyGrp = new THREE.Group();
  studyGrp.position.copy(WORLD_ANCHORS.desk);

  const walnutPBR = createWalnutGrainPBR(renderer, 2, 1);
  const blotterPBR = createLeatherBlotterPBR(renderer);
  disposables.push(walnutPBR.map, walnutPBR.normalMap, blotterPBR.map, blotterPBR.normalMap);

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0xc29e7e,
    map: walnutPBR.map,
    normalMap: walnutPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.62,
    metalness: 0.06,
  });
  const blotterSideMat = new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 0.88, metalness: 0.04 });
  const blotterMat = new THREE.MeshStandardMaterial({
    color: 0xd8c8b6,
    map: blotterPBR.map,
    normalMap: blotterPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.80,
    metalness: 0.05,
  });
  disposables.push(blotterSideMat);
  const studyWallMat = new THREE.MeshBasicMaterial({ color: 0x2a1c14, fog: true });
  const studyRugMat = new THREE.MeshBasicMaterial({ color: 0x4a201b, fog: true });
  const stoneRevealMat = new THREE.MeshBasicMaterial({ color: 0x38424f, side: THREE.DoubleSide, fog: true });

  const studyFloorGeo = new THREE.PlaneGeometry(21.4, 17.6);
  const studyFloorMat = new THREE.MeshBasicMaterial({ map: oakFloorTex, color: 0x8e6e52, fog: true });
  const studyFloor = new THREE.Mesh(studyFloorGeo, studyFloorMat);
  studyFloor.rotation.x = -Math.PI / 2;
  studyFloor.position.set(-1.2, -2.35, 0.0);
  const studyCeil = new THREE.Mesh(studyFloorGeo, ceilingMat);
  studyCeil.rotation.x = Math.PI / 2;
  studyCeil.position.set(-1.2, 11.6, 0.0);
  studyGrp.add(studyFloor, studyCeil);

  const studyRugGeo = new THREE.PlaneGeometry(15.2, 9.6);
  const studyRug = new THREE.Mesh(studyRugGeo, studyRugMat);
  studyRug.rotation.x = -Math.PI / 2;
  studyRug.position.set(-0.2, -2.31, 0.0);
  studyGrp.add(studyRug);

  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.34, 8.0), walnutMat);
  tabletop.position.set(0, -0.17, 0);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.36, 7.4), darkWoodMat);
  apron.position.set(0, -0.46, 0);
  const legGeo = new THREE.BoxGeometry(0.68, 2.15, 0.68);
  [[-5.6, -3.1], [5.6, -3.1], [-5.6, 3.1], [5.6, 3.1]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, darkWoodMat);
    leg.position.set(lx, -1.26, lz);
    studyGrp.add(leg);
  });
  studyGrp.add(tabletop, apron);

  const blotter = new THREE.Mesh(
    new THREE.BoxGeometry(9.4, 0.034, 5.85),
    [blotterSideMat, blotterSideMat, blotterMat, blotterSideMat, blotterSideMat, blotterSideMat]
  );
  blotter.position.set(0, 0.017, 0);
  studyGrp.add(blotter);

  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: warmGlowTex, color: 0xffb852, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const lampPool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), lampPoolMat);
  lampPool.rotation.x = -Math.PI / 2;
  lampPool.position.set(-4.15, 0.042, -1.32);
  studyGrp.add(lampPool);

  // Subtle floating candlelit dust motes hovering gently in the Study air!
  const sMoteCount = 36;
  const sMotePos = new Float32Array(sMoteCount * 3);
  const smRng = createRNG(303);
  for (let i = 0; i < sMoteCount; i++) {
    sMotePos[i * 3] = (smRng() - 0.5) * 11.5;
    sMotePos[i * 3 + 1] = 0.4 + smRng() * 5.2;
    sMotePos[i * 3 + 2] = (smRng() - 0.5) * 6.5;
  }
  const sMoteGeo = new THREE.BufferGeometry();
  sMoteGeo.setAttribute('position', new THREE.BufferAttribute(sMotePos, 3));
  const sMoteMat = new THREE.PointsMaterial({
    map: warmGlowTex, size: 0.14, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const studyMotes = new THREE.Points(sMoteGeo, sMoteMat);
  studyGrp.add(studyMotes);

  const studyWallBackGeo = new THREE.PlaneGeometry(21.4, 14.2);
  const studyWallBack = new THREE.Mesh(studyWallBackGeo, studyWallMat);
  studyWallBack.position.set(-1.2, 4.65, -8.4);
  const studyWallFront = new THREE.Mesh(studyWallBackGeo, studyWallMat);
  studyWallFront.rotation.y = Math.PI;
  studyWallFront.position.set(-1.2, 4.65, 8.4);
  const studyWallLeftGeo = new THREE.PlaneGeometry(17.6, 14.2);
  const studyWallLeft = new THREE.Mesh(studyWallLeftGeo, studyWallMat);
  studyWallLeft.rotation.y = Math.PI / 2;
  studyWallLeft.position.set(-11.4, 4.65, 0.0);
  studyGrp.add(studyWallBack, studyWallFront, studyWallLeft);

  // --- SINGLE TRUE 3D GOTHIC ARCHED WINDOW (SHUTTERLESS ARCH PLATE + 2 MATCHED 3D ARCHED CASEMENTS!) ---
  const windowWallGrp = new THREE.Group();
  windowWallGrp.position.copy(WORLD_ANCHORS.windowPos); // (9.4, 1.95, -2.6)
  windowWallGrp.rotation.y = -Math.PI / 2;

  const studyWindowMat = new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, alphaTest: 0.08, side: THREE.DoubleSide, fog: true,
  });
  const studyWindowMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 7.65), studyWindowMat);
  studyWindowMesh.renderOrder = 2;
  windowWallGrp.add(studyWindowMesh);

  const winSideGeo = new THREE.PlaneGeometry(10.0, 14.2);
  const winFlankL = new THREE.Mesh(winSideGeo, studyWallMat); winFlankL.position.set(-11.72, 2.7, -0.04);
  const winFlankR = new THREE.Mesh(winSideGeo, studyWallMat); winFlankR.position.set(11.72, 2.7, -0.04);
  const winTopGeo = new THREE.PlaneGeometry(14.2, 6.2);
  const winFlankT = new THREE.Mesh(winTopGeo, studyWallMat); winFlankT.position.set(0, 6.88, -0.04);
  const winBotGeo = new THREE.PlaneGeometry(14.2, 3.2);
  const winFlankB = new THREE.Mesh(winBotGeo, studyWallMat); winFlankB.position.set(0, -5.38, -0.04);
  windowWallGrp.add(winFlankL, winFlankR, winFlankT, winFlankB);

  // Thick 1.15m recessed outer weathered stone bay reveal aligned cleanly beneath the carved oak windowsill
  const bayDepth = 1.15;
  const baySillGeo = new THREE.BoxGeometry(5.2, 0.18, bayDepth);
  const baySill = new THREE.Mesh(baySillGeo, stoneRevealMat);
  baySill.position.set(0, -3.36, -(bayDepth * 0.5 + 0.04));
  const baySideGeo = new THREE.PlaneGeometry(bayDepth, 5.6);
  const bayRevealL = new THREE.Mesh(baySideGeo, stoneRevealMat);
  bayRevealL.rotation.y = Math.PI / 2; bayRevealL.position.set(-2.45, -0.32, -(bayDepth * 0.5 + 0.04));
  const bayRevealR = new THREE.Mesh(baySideGeo, stoneRevealMat);
  bayRevealR.rotation.y = -Math.PI / 2; bayRevealR.position.set(2.45, -0.32, -(bayDepth * 0.5 + 0.04));
  windowWallGrp.add(baySill, bayRevealL, bayRevealR);

  // EXACT-FITTING 3D POINTED-GOTHIC-ARCH MAHOGANY & DIAMOND-LEADED GLASS CASEMENTS (ZERO DOUBLE WINDOWS!)
  const casementL = buildGothicArchedCasement(true, 2.41, 3.66, 5.55, richMahoganyMat, ironMat, glassMat, disposables);
  casementL.position.set(-2.41, -3.11, 0.06);
  const casementR = buildGothicArchedCasement(false, 2.41, 3.66, 5.55, richMahoganyMat, ironMat, glassMat, disposables);
  casementR.position.set(2.41, -3.11, 0.06);
  windowWallGrp.add(casementL, casementR);

  studyGrp.add(windowWallGrp);
  root.add(studyGrp);

  disposables.push(
    walnutMat, blotterMat, studyWallMat, studyRugMat, stoneRevealMat, studyFloorGeo, studyFloorMat,
    studyRugGeo, tabletop.geometry, apron.geometry, legGeo, blotter.geometry,
    lampPoolMat, lampPool.geometry, sMoteGeo, sMoteMat, studyWallBackGeo, studyWallLeftGeo,
    studyWindowMat, studyWindowMesh.geometry, winSideGeo, winTopGeo, winBotGeo, baySillGeo, baySideGeo
  );

  // =========================================================================
  // 2. ACT II — RAIN-DRENCHED COURTYARD + CHANIS GATE VAULT (ZERO GREEN DOTS!)
  // =========================================================================
  const courtyardGrp = new THREE.Group();

  const stoneWallMat = new THREE.MeshBasicMaterial({ color: 0x2a3545, fog: true });
  const shaftWallMat = new THREE.MeshBasicMaterial({ color: 0x3b485a, side: THREE.BackSide, fog: true });
  const courtCobbleMat = new THREE.MeshBasicMaterial({ color: 0x25303d, side: THREE.DoubleSide, fog: true });
  const vaultDoorTopMat = new THREE.MeshBasicMaterial({ color: 0x283444, fog: true });
  const stoneCurbMat = new THREE.MeshBasicMaterial({
    color: 0x45505e, side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  const courtRingGeo = new THREE.RingGeometry(4.86, 14.5, 48);
  {
    const rPos = courtRingGeo.attributes.position;
    const rUv = courtRingGeo.attributes.uv;
    for (let i = 0; i < rPos.count; i++) {
      rUv.setXY(i, (rPos.getX(i) + 14.5) / 6.2, (rPos.getY(i) + 14.5) / 6.2);
    }
    rUv.needsUpdate = true;
  }
  const courtFloor = new THREE.Mesh(courtRingGeo, courtCobbleMat);
  courtFloor.rotation.x = -Math.PI / 2;
  courtFloor.position.set(24.0, -5.85, -5.8);
  courtyardGrp.add(courtFloor);

  // Mechanical Splitting Semicircular Solid Stone Vault Doors (flush cobblestones when closed, drop cleanly beneath courtFloor as they split!)
  const vaultDoorH = 0.28;
  // CylinderGeometry angle 0 is +Z, PI is -Z: left half (-X) = [PI, 2*PI], right half (+X) = [0, PI]
  const halfGeoL = createHalfDiscGeo(4.86, Math.PI, vaultDoorH);
  const halfGeoR = createHalfDiscGeo(4.86, 0, vaultDoorH);
  const vaultDoorL = new THREE.Mesh(halfGeoL, [stoneCurbMat, vaultDoorTopMat, stoneCurbMat]);
  const vaultDoorR = new THREE.Mesh(halfGeoR, [stoneCurbMat, vaultDoorTopMat, stoneCurbMat]);
  vaultDoorL.position.set(24.0, -5.85 - vaultDoorH, -5.8);
  vaultDoorR.position.set(24.0, -5.85 - vaultDoorH, -5.8);

  // Heavy solid vertical stone split-face slab + aged bronze interlocking seam rail on each half-door!
  const splitFaceGeo = new THREE.BoxGeometry(0.14, vaultDoorH, 9.64);
  const splitFaceL = new THREE.Mesh(splitFaceGeo, stoneCurbMat); splitFaceL.position.set(-0.07, vaultDoorH * 0.5, 0);
  const splitFaceR = new THREE.Mesh(splitFaceGeo, stoneCurbMat); splitFaceR.position.set(0.07, vaultDoorH * 0.5, 0);
  const seamGeo = new THREE.BoxGeometry(0.08, 0.04, 9.52);
  const seamL = new THREE.Mesh(seamGeo, agedBronzeMat); seamL.position.set(-0.04, vaultDoorH + 0.015, 0);
  const seamR = new THREE.Mesh(seamGeo, agedBronzeMat); seamR.position.set(0.04, vaultDoorH + 0.015, 0);
  vaultDoorL.add(splitFaceL, seamL);
  vaultDoorR.add(splitFaceR, seamR);
  courtyardGrp.add(vaultDoorL, vaultDoorR);

  const curbTopGeo = new THREE.RingGeometry(4.84, 5.42, 48);
  const curbRimMesh = new THREE.Mesh(curbTopGeo, stoneCurbMat);
  curbRimMesh.rotation.x = -Math.PI / 2;
  curbRimMesh.position.set(24.0, -5.81, -5.8);
  const curbInnerGeo = new THREE.CylinderGeometry(4.86, 4.92, 0.28, 48, 1, true);
  const curbInnerMesh = new THREE.Mesh(curbInnerGeo, stoneCurbMat);
  curbInnerMesh.position.set(24.0, -5.92, -5.8);
  courtyardGrp.add(curbRimMesh, curbInnerMesh);

  // Subtle perimeter rim glow ring (leaves the well center crystal-clear -> zero fullscreen additive overdraw!)
  const vaultGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffb84a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
  });
  const vaultMouthGlow = new THREE.Mesh(new THREE.RingGeometry(4.35, 5.05, 32), vaultGlowMat);
  vaultMouthGlow.rotation.x = -Math.PI / 2;
  vaultMouthGlow.position.set(24.0, -5.96, -5.8);
  courtyardGrp.add(vaultMouthGlow);

  const farStoneWall = new THREE.Mesh(new THREE.PlaneGeometry(36.0, 4.4), stoneWallMat);
  farStoneWall.position.set(24.0, -3.65, -18.5);
  const rightStoneWall = new THREE.Mesh(new THREE.PlaneGeometry(32.0, 4.4), stoneWallMat);
  rightStoneWall.rotation.y = -Math.PI / 2;
  rightStoneWall.position.set(39.5, -3.65, -5.8);
  const copingGeo = new THREE.BoxGeometry(36.2, 0.24, 0.45);
  const farCoping = new THREE.Mesh(copingGeo, ironMat);
  farCoping.position.set(24.0, -1.42, -18.5);
  courtyardGrp.add(farStoneWall, rightStoneWall, farCoping);

  const postGeo = new THREE.CylinderGeometry(0.04, 0.05, 1.35, 6);
  const barGeo = new THREE.BoxGeometry(36.0, 0.08, 0.08);
  const fenceBar = new THREE.Mesh(barGeo, ironMat);
  fenceBar.position.set(24.0, -0.22, -18.5);
  courtyardGrp.add(fenceBar);
  for (let px = 10; px <= 38; px += 2.6) {
    const p = new THREE.Mesh(postGeo, ironMat);
    p.position.set(px, -0.78, -18.5);
    courtyardGrp.add(p);
  }

  // --- SUBTERRANEAN CHANIS GATE BASALT SHAFT WITH SCULPTED WROUGHT-IRON TORCHES & LIVE GLSL FLAMES! ---
  const shaftGrp = new THREE.Group();
  shaftGrp.position.set(24.0, -12.3, -5.8);

  const shaftGeo = new THREE.CylinderGeometry(5.05, 5.25, 13.0, 36, 1, true);
  const shaftMesh = new THREE.Mesh(shaftGeo, shaftWallMat);
  shaftGrp.add(shaftMesh);

  for (let i = 0; i < 6; i++) {
    const ry = 4.4 - i * 1.90;
    const ang = i * 1.25 + 0.45;
    const tx = Math.cos(ang) * 4.98;
    const tz = Math.sin(ang) * 4.98;
    const torch = buildWroughtIronTorch(ironMat, darkWoodMat, candleFlame.mat, warmGlowTex, disposables);
    torch.grp.position.set(tx, ry, tz);
    // Point forged torch bracket cleanly inward toward the center of the stone well!
    torch.grp.lookAt(0, ry, 0);
    shaftGrp.add(torch.grp);
    candleHalos.push({ sp: torch.halo, phase: i * 1.45, baseOpacity: 0.50 });
  }
  courtyardGrp.add(shaftGrp);

  const rainCount = 260;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSpeeds = new Float32Array(rainCount);
  const rRng = createRNG(909);
  for (let i = 0; i < rainCount; i++) {
    const rx = 11.2 + rRng() * 26.0;
    const ry = -5.5 + rRng() * 14.0;
    const rz = -17.5 + rRng() * 26.0;
    const len = 0.62 + rRng() * 0.50;
    const k = i * 6;
    rainPositions[k] = rx; rainPositions[k + 1] = ry; rainPositions[k + 2] = rz;
    rainPositions[k + 3] = rx - 0.10 * len; rainPositions[k + 4] = ry - len; rainPositions[k + 5] = rz;
    rainSpeeds[i] = 12.5 + rRng() * 7.0;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xb8d4f4, transparent: true, opacity: 0.34 });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  courtyardGrp.add(rainLines);

  // Subtle drifting low storm mist hugging the rain-soaked basalt cobblestones around the Monolith!
  const courtMistTex = makeSoftGlowTexture(138, 166, 204, 7);
  const courtMistMat = new THREE.MeshBasicMaterial({
    map: courtMistTex, color: 0x98b4d8, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide,
  });
  const courtMistGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const courtMists = [];
  [
    [19.5, -5.65, -2.8, 0.0],
    [28.5, -5.62, -4.5, 1.4],
    [23.5, -5.60, -10.5, 2.7],
    [25.5, -5.64, -1.2, 4.1],
  ].forEach(([mx, my, mz, ph]) => {
    const m = new THREE.Mesh(courtMistGeo, courtMistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(mx, my, mz);
    courtyardGrp.add(m);
    courtMists.push({ mesh: m, baseX: mx, baseZ: mz, ph });
  });

  // --- PHOTOREALISTIC GAUSSIAN-CORONA 3D STORM LIGHTNING BOLTS IN THE COURTYARD SKY! ---
  // Uses a feathered cross-section ShaderMaterial (razor-sharp white plasma core + soft exponential blue halo -> ZERO boxy quads!)
  const MAX_BOLT_SEGS = 140;
  const boltPos = new Float32Array(MAX_BOLT_SEGS * 18); // 6 verts * 3 floats per segment
  const boltUv = new Float32Array(MAX_BOLT_SEGS * 12);  // 6 verts * 2 floats (u = cross-width 0..1, v = brightness taper)
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
  boltGeo.setAttribute('uv', new THREE.BufferAttribute(boltUv, 2));
  boltGeo.setDrawRange(0, 0);

  const boltUniforms = { uAlpha: { value: 0 } };
  const boltMat = new THREE.ShaderMaterial({
    uniforms: boltUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uAlpha;
      void main() {
        float d = abs(vUv.x - 0.5) * 2.0;
        float core = exp(-d * d * 36.0);
        float halo = exp(-d * 4.4) * smoothstep(1.0, 0.72, d);
        float intensity = (core * 1.45 + halo * 0.65) * vUv.y * uAlpha;
        vec3 col = mix(vec3(0.42, 0.70, 1.0), vec3(1.0, 1.0, 1.0), clamp(core * 1.35, 0.0, 1.0));
        gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const boltMesh = new THREE.Mesh(boltGeo, boltMat);
  boltMesh.frustumCulled = false;
  courtyardGrp.add(boltMesh);

  let boltLife = 0;
  let boltDur = 0.44;
  let nextAutoBolt = 3.2;

  function triggerCourtyardBolt(closeStrike = false) {
    let segIdx = 0;
    const pushSeg = (x0, y0, z0, x1, y1, z1, halfW, bright = 1.0) => {
      if (segIdx >= MAX_BOLT_SEGS) return;
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.max(0.001, Math.hypot(dx, dy));
      const px = (-dy / len) * halfW;
      const py = (dx / len) * halfW;
      const k = segIdx * 18;
      // Tri 1
      boltPos[k] = x0 - px; boltPos[k + 1] = y0 - py; boltPos[k + 2] = z0;
      boltPos[k + 3] = x0 + px; boltPos[k + 4] = y0 + py; boltPos[k + 5] = z0;
      boltPos[k + 6] = x1 + px; boltPos[k + 7] = y1 + py; boltPos[k + 8] = z1;
      // Tri 2
      boltPos[k + 9] = x0 - px; boltPos[k + 10] = y0 - py; boltPos[k + 11] = z0;
      boltPos[k + 12] = x1 + px; boltPos[k + 13] = y1 + py; boltPos[k + 14] = z1;
      boltPos[k + 15] = x1 - px; boltPos[k + 16] = y1 - py; boltPos[k + 17] = z1;

      const u = segIdx * 12;
      boltUv[u] = 0; boltUv[u + 1] = bright;
      boltUv[u + 2] = 1; boltUv[u + 3] = bright;
      boltUv[u + 4] = 1; boltUv[u + 5] = bright;
      boltUv[u + 6] = 0; boltUv[u + 7] = bright;
      boltUv[u + 8] = 1; boltUv[u + 9] = bright;
      boltUv[u + 10] = 0; boltUv[u + 11] = bright;
      segIdx++;
    };
    // Strike organically across the left or right storm sky behind the Monolith!
    const side = Math.random() > 0.5 ? 1 : -1;
    const startX = closeStrike
      ? 24.0 + side * (2.2 + Math.random() * 4.5)
      : 15.0 + Math.random() * 18.0;
    const startZ = closeStrike ? -12.6 - Math.random() * 2.5 : -14.8 - Math.random() * 3.5;
    let cx = startX, cy = 11.2, cz = startZ;
    const steps = 26;
    for (let i = 0; i < steps; i++) {
      const frac = i / steps;
      const nx = cx + (Math.random() - 0.5) * 0.96 - side * 0.08;
      const ny = cy - (13.6 / steps);
      const nz = cz + (Math.random() - 0.5) * 0.25;
      const wMain = lerp(0.24, 0.10, frac) * (closeStrike ? 1.15 : 0.92);
      pushSeg(cx, cy, cz, nx, ny, nz, wMain, lerp(1.0, 0.65, frac));
      // Delicate jagged capillary forks branching outward in the storm sky
      if (i > 2 && i < 19 && Math.random() > 0.66) {
        let bx = nx, by = ny, bz = nz;
        const bDir = Math.random() > 0.5 ? 1 : -1;
        const bSteps = 4 + Math.floor(Math.random() * 4);
        for (let b = 0; b < bSteps; b++) {
          const bFrac = b / bSteps;
          const bnx = bx + bDir * (0.28 + Math.random() * 0.52);
          const bny = by - (0.38 + Math.random() * 0.42);
          const bnz = bz + (Math.random() - 0.5) * 0.22;
          pushSeg(bx, by, bz, bnx, bny, bnz, lerp(0.11, 0.04, bFrac), lerp(0.72, 0.25, bFrac));
          bx = bnx; by = bny; bz = bnz;
        }
      }
      cx = nx; cy = ny; cz = nz;
    }
    boltGeo.attributes.position.needsUpdate = true;
    boltGeo.attributes.uv.needsUpdate = true;
    boltGeo.setDrawRange(0, segIdx * 6);
    boltDur = closeStrike ? 0.54 : 0.40;
    boltLife = boltDur;
  }

  root.add(courtyardGrp);
  disposables.push(
    stoneWallMat, shaftWallMat, courtCobbleMat, vaultDoorTopMat, stoneCurbMat,
    courtRingGeo, halfGeoL, halfGeoR, seamGeo, curbTopGeo, curbInnerGeo, vaultGlowMat,
    vaultMouthGlow.geometry, farStoneWall.geometry, rightStoneWall.geometry, copingGeo,
    postGeo, barGeo, shaftGeo, rainGeo, rainMat, courtMistTex, courtMistMat, courtMistGeo,
    boltGeo, boltMat
  );

  // =========================================================================
  // 3. ACT III — UNDERGROUND ARCHIVE + 100% UNIFIED SCULPTED 3D BOOKCASE DOORS!
  //    Every bay shares the EXACT same antique gold-tooled `secret-bookcase.webp`
  //    artwork, while BOTH swinging doors have real 3D relief displacement, PBR
  //    normal maps, protruding mahogany shelf lips, and 0.54m thick cabinets!
  // =========================================================================
  const archiveGrp = new THREE.Group();
  archiveGrp.position.copy(WORLD_ANCHORS.archive); // (24, -24, -11.8)

  const bookFullMat = new THREE.MeshBasicMaterial({ color: 0x2e1c12, fog: true });
  const bookOuterLMat = new THREE.MeshBasicMaterial({ color: 0x2e1c12, fog: true });
  const bookOuterRMat = new THREE.MeshBasicMaterial({ color: 0x2e1c12, fog: true });

  const libFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(21.0, 22.0),
    new THREE.MeshBasicMaterial({ map: oakFloorTex, color: 0xa68364 })
  );
  libFloor.rotation.x = -Math.PI / 2;
  libFloor.position.set(0, -3.45, 2.5);
  archiveGrp.add(libFloor);

  const libFloorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(16.0, 16.0),
    new THREE.MeshBasicMaterial({
      map: warmGlowTex, color: 0xffbe68, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  libFloorGlow.rotation.x = -Math.PI / 2;
  libFloorGlow.position.set(0, -3.41, 1.4);
  archiveGrp.add(libFloorGlow);

  // Ornate Persian Archive Carpet centered on the vault floor (visible right when looking down the Chanis Gate shaft!)
  const archRugGeo = new THREE.PlaneGeometry(11.4, 7.6);
  const archRugMat = new THREE.MeshBasicMaterial({ color: 0x4a201b, fog: true });
  const archRug = new THREE.Mesh(archRugGeo, archRugMat);
  archRug.rotation.x = -Math.PI / 2;
  archRug.position.set(0, -3.42, 2.2);
  archiveGrp.add(archRug);
  disposables.push(archRugGeo, archRugMat);

  // Carved mahogany secret doorway lintel & jamb casing right behind the swinging bookcases (warmed for crisp contrast beside gold tabs!)
  const passJambMat = new THREE.MeshStandardMaterial({
    color: 0x8f6242,
    map: walnutPBR.map,
    normalMap: walnutPBR.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.60,
    metalness: 0.08,
  });
  const passLintelGeo = new THREE.BoxGeometry(10.8, 1.4, 0.72);
  const passLintel = new THREE.Mesh(passLintelGeo, passJambMat);
  passLintel.position.set(0, 5.45, -7.05);
  const passJambGeo = new THREE.BoxGeometry(0.45, 9.6, 0.72);
  const passJambL = new THREE.Mesh(passJambGeo, passJambMat); passJambL.position.set(-5.05, 1.35, -7.05);
  const passJambR = new THREE.Mesh(passJambGeo, passJambMat); passJambR.position.set(5.05, 1.35, -7.05);
  archiveGrp.add(passLintel, passJambL, passJambR);
  disposables.push(passJambMat, passLintelGeo, passJambGeo);

  const libCeilBack = new THREE.Mesh(new THREE.PlaneGeometry(21.0, 10.0), ceilingMat);
  libCeilBack.rotation.x = Math.PI / 2;
  libCeilBack.position.set(0, 5.2, -3.2);
  archiveGrp.add(libCeilBack);

  const sideBookGeo = new THREE.PlaneGeometry(21.0, 9.6);
  const libLeft = new THREE.Mesh(sideBookGeo, bookFullMat);
  libLeft.rotation.y = Math.PI / 2; libLeft.position.set(-9.8, 1.35, 2.5);
  const libRight = new THREE.Mesh(sideBookGeo, bookFullMat);
  libRight.rotation.y = -Math.PI / 2; libRight.position.set(9.8, 1.35, 2.5);
  archiveGrp.add(libLeft, libRight);

  const bayW = 4.9;
  const bayH = 9.6;
  const bayGeo = new THREE.PlaneGeometry(bayW, bayH);

  const fixedBayL = new THREE.Mesh(bayGeo, bookOuterLMat);
  fixedBayL.position.set(-bayW * 1.5, 1.35, -6.7);
  const fixedBayR = new THREE.Mesh(bayGeo, bookOuterRMat);
  fixedBayR.position.set(bayW * 1.5, 1.35, -6.7);
  archiveGrp.add(fixedBayL, fixedBayR);

  // Heavy 0.54m-thick carved mahogany swinging door cabinets (sculpted 3D relief front added upon texture load!)
  const cabDepth = 0.54;
  const cabGeo = new THREE.BoxGeometry(bayW - 0.06, bayH - 0.04, cabDepth);
  const lipGeo = new THREE.BoxGeometry(bayW - 0.55, 0.085, 0.14);
  const shelfVs = [0.145, 0.270, 0.392, 0.515, 0.638, 0.768, 0.905];

  const secretDoorL = new THREE.Group();
  secretDoorL.position.set(-bayW, 1.35, -6.7);
  const cabL = new THREE.Mesh(cabGeo, darkWoodMat);
  cabL.position.set(bayW * 0.5, 0, -cabDepth * 0.5 - 0.12);
  secretDoorL.add(cabL);
  shelfVs.forEach((sv) => {
    const lip = new THREE.Mesh(lipGeo, richMahoganyMat);
    lip.position.set(bayW * 0.5, (0.5 - sv) * bayH, 0.06);
    secretDoorL.add(lip);
  });
  archiveGrp.add(secretDoorL);

  const secretDoorR = new THREE.Group();
  secretDoorR.position.set(bayW, 1.35, -6.7);
  const cabR = new THREE.Mesh(cabGeo, darkWoodMat);
  cabR.position.set(-bayW * 0.5, 0, -cabDepth * 0.5 - 0.12);
  secretDoorR.add(cabR);
  shelfVs.forEach((sv) => {
    const lip = new THREE.Mesh(lipGeo, richMahoganyMat);
    lip.position.set(-bayW * 0.5, (0.5 - sv) * bayH, 0.06);
    secretDoorR.add(lip);
  });
  archiveGrp.add(secretDoorR);

  const tableGeo = new THREE.BoxGeometry(11.2, 0.36, 4.8);
  const tableMat = new THREE.MeshStandardMaterial({
    color: 0x7b563c,
    map: walnutPBR.map,
    normalMap: walnutPBR.normalMap,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughness: 0.60,
    metalness: 0.06,
  });
  const archiveTable = new THREE.Mesh(tableGeo, tableMat);
  archiveTable.position.set(0, -2.55, 0.2);
  const archLegGeo = new THREE.BoxGeometry(0.46, 0.9, 4.0);
  const aLegL = new THREE.Mesh(archLegGeo, tableMat); aLegL.position.set(-4.5, -3.05, 0.2);
  const aLegR = new THREE.Mesh(archLegGeo, tableMat); aLegR.position.set(4.5, -3.05, 0.2);
  // Subtle warm candlelit wood catch-light beneath the folio's brass purse feet (grounds the folio onto the mahogany table!)
  const archTableGlowGeo = new THREE.PlaneGeometry(9.2, 4.2);
  const archTableGlowMat = new THREE.MeshBasicMaterial({
    map: warmGlowTex, color: 0xdca058, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const archTableGlow = new THREE.Mesh(archTableGlowGeo, archTableGlowMat);
  archTableGlow.rotation.x = -Math.PI / 2;
  archTableGlow.position.set(0, -2.365, 0.25);
  archiveGrp.add(archiveTable, aLegL, aLegR, archTableGlow);
  disposables.push(archTableGlowGeo, archTableGlowMat);

  const moteCount = 56;
  const motePos = new Float32Array(moteCount * 3);
  const mRng = createRNG(612);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (mRng() - 0.5) * 11;
    motePos[i * 3 + 1] = (mRng() - 0.5) * 5.2 + 0.6;
    motePos[i * 3 + 2] = (mRng() - 0.5) * 6.5 + 1.2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: warmGlowTex, size: 0.20, transparent: true, opacity: 0.54, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const archiveMotes = new THREE.Points(moteGeo, moteMat);
  archiveGrp.add(archiveMotes);

  root.add(archiveGrp);
  disposables.push(
    bookFullMat, bookOuterLMat, bookOuterRMat,
    libFloor.geometry, libFloor.material, libFloorGlow.geometry, libFloorGlow.material,
    libCeilBack.geometry, sideBookGeo, bayGeo, cabGeo, lipGeo, tableGeo, tableMat, archLegGeo, moteGeo, moteMat
  );

  // =========================================================================
  // 4. ACT IV — SECRET VICTORIAN PARLOR WITH BAROQUE CANDLESTICKS & GLSL FLAMES!
  // =========================================================================
  const parlorGrp = new THREE.Group();
  parlorGrp.position.set(24.0, -24.0, -27.2);

  const parlorWallMat = new THREE.MeshBasicMaterial({ color: 0x262028, fog: true });
  const parlorSideMat = new THREE.MeshBasicMaterial({ color: 0x201b22, fog: true });
  const mantelFrontMat = new THREE.MeshBasicMaterial({ color: 0x301e14, fog: true });
  const runnerMat = new THREE.MeshBasicMaterial({ color: 0x481a18, fog: true });

  const pBackWall = new THREE.Mesh(new THREE.PlaneGeometry(20.0, 11.4), parlorWallMat);
  pBackWall.position.set(0.0, 1.75, -8.6);
  parlorGrp.add(pBackWall);

  // Subtle golden candlelit dust motes floating in the Secret Parlor air!
  const pMoteCount = 34;
  const pMotePos = new Float32Array(pMoteCount * 3);
  const pmRng = createRNG(919);
  for (let i = 0; i < pMoteCount; i++) {
    pMotePos[i * 3] = (pmRng() - 0.5) * 11.5;
    pMotePos[i * 3 + 1] = -2.0 + pmRng() * 5.2;
    pMotePos[i * 3 + 2] = -6.8 + pmRng() * 8.5;
  }
  const pMoteGeo = new THREE.BufferGeometry();
  pMoteGeo.setAttribute('position', new THREE.BufferAttribute(pMotePos, 3));
  const pMoteMat = new THREE.PointsMaterial({
    map: warmGlowTex, size: 0.14, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const parlorMotes = new THREE.Points(pMoteGeo, pMoteMat);
  parlorGrp.add(parlorMotes);
  disposables.push(pMoteGeo, pMoteMat);

  const pSideL = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 10.6), parlorSideMat);
  pSideL.rotation.y = Math.PI / 2; pSideL.position.set(-9.6, 1.55, 0.2);
  const pSideR = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 10.6), parlorSideMat);
  pSideR.rotation.y = -Math.PI / 2; pSideR.position.set(9.6, 1.55, 0.2);
  parlorGrp.add(pSideL, pSideR);

  const pCeil = new THREE.Mesh(new THREE.PlaneGeometry(20.0, 18.0), ceilingMat);
  pCeil.rotation.x = Math.PI / 2; pCeil.position.set(0.0, 5.6, 0.2);
  const pFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(20.0, 18.0),
    new THREE.MeshBasicMaterial({ map: parlorFloorTex, color: 0x867468 })
  );
  pFloor.rotation.x = -Math.PI / 2; pFloor.position.set(0.0, -3.72, 0.2);
  parlorGrp.add(pCeil, pFloor);

  const runnerGeo = new THREE.PlaneGeometry(15.2, 5.6);
  const runnerMesh = new THREE.Mesh(runnerGeo, runnerMat);
  runnerMesh.rotation.x = -Math.PI / 2;
  runnerMesh.rotation.z = Math.PI / 2;
  runnerMesh.position.set(0.0, -3.69, 0.4);
  parlorGrp.add(runnerMesh);

  const consoleGrp = new THREE.Group();
  consoleGrp.position.set(1.85, -3.72, -7.55);
  const consoleTopGeo = new THREE.BoxGeometry(5.75, 0.22, 1.55);
  const consoleCrownGeo = new THREE.BoxGeometry(5.55, 0.12, 1.42);
  const consoleBodyGeo = new THREE.BoxGeometry(5.2, 1.24, 1.24);
  const consolePlinthGeo = new THREE.BoxGeometry(5.5, 0.16, 1.38);
  const consolePilGeo = new THREE.BoxGeometry(0.32, 1.26, 1.34);

  const consoleTop = new THREE.Mesh(consoleTopGeo, walnutMat); consoleTop.position.set(0, 1.44, 0);
  const consoleCrown = new THREE.Mesh(consoleCrownGeo, richMahoganyMat); consoleCrown.position.set(0, 1.28, 0);
  const consoleBody = new THREE.Mesh(consoleBodyGeo, [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, mantelFrontMat, darkWoodMat]);
  consoleBody.position.set(0, 0.68, 0);
  const consolePlinth = new THREE.Mesh(consolePlinthGeo, darkWoodMat); consolePlinth.position.set(0, 0.08, 0);
  const consolePilL = new THREE.Mesh(consolePilGeo, richMahoganyMat); consolePilL.position.set(-2.42, 0.68, 0.04);
  const consolePilR = new THREE.Mesh(consolePilGeo, richMahoganyMat); consolePilR.position.set(2.42, 0.68, 0.04);
  consoleGrp.add(consoleTop, consoleCrown, consoleBody, consolePlinth, consolePilL, consolePilR);

  [-2.32, 2.32].forEach((cx, idx) => {
    const cs = buildBaroqueCandlestick(brassMat, waxMat, candleFlame.mat, warmGlowTex, disposables);
    cs.grp.position.set(cx, 1.55, 0.22);
    cs.grp.rotation.y = idx === 0 ? 0.4 : -0.7;
    consoleGrp.add(cs.grp);
    candleHalos.push({ sp: cs.halo, phase: idx * 2.4 + 0.9, baseOpacity: 0.46 });
  });
  parlorGrp.add(consoleGrp);

  const pilGeo = new THREE.BoxGeometry(0.18, 10.2, 0.28);
  const sconceBackGeo = new THREE.BoxGeometry(0.10, 0.48, 0.18);
  [3.6, -2.8].forEach((pz, idx) => {
    [-9.45, 9.45].forEach((px, sIdx) => {
      const pil = new THREE.Mesh(pilGeo, darkWoodMat); pil.position.set(px, 1.2, pz);
      const bp = new THREE.Mesh(sconceBackGeo, agedBronzeMat); bp.position.set(px + (px < 0 ? 0.10 : -0.10), 0.75, pz);
      const spMat = new THREE.SpriteMaterial({
        map: warmGlowTex, color: 0xffd28a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const flame = new THREE.Sprite(spMat);
      flame.position.set(px + (px < 0 ? 0.28 : -0.28), 1.08, pz);
      flame.scale.set(1.85, 1.85, 1);
      parlorGrp.add(pil, bp, flame);
      candleHalos.push({ sp: flame, phase: idx * 2.0 + sIdx * 1.4 });
      disposables.push(spMat);
    });
  });

  root.add(parlorGrp);
  disposables.push(
    parlorWallMat, parlorSideMat, mantelFrontMat, runnerMat, pBackWall.geometry, pSideL.geometry, pSideR.geometry,
    pCeil.geometry, pFloor.geometry, pFloor.material, runnerGeo,
    consoleTopGeo, consoleCrownGeo, consoleBodyGeo, consolePlinthGeo, consolePilGeo, pilGeo, sconceBackGeo
  );

  // =========================================================================
  // ASYNC PHOTOREALISTIC TEXTURE LOADER
  // =========================================================================
  async function loadPortals() {
    const [walnutRes, winRes, stoneRes, cobbleRes, bookRes, parlorWallRes, rugRes] = await Promise.all([
      loadFirstImage(['/assets/walnut-desk.webp']),
      loadFirstImage(['/assets/world/study-window-arch.webp', '/assets/world/study-window.webp']),
      loadFirstImage(['/assets/world/gothic-stone.webp']),
      loadFirstImage(['/assets/world/wet-cobbles.webp']),
      loadFirstImage(['/assets/world/secret-bookcase.webp']),
      loadFirstImage(['/assets/world/parlor-wall.webp']),
      loadFirstImage(['/assets/world/persian-runner.webp']),
    ]);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    void walnutRes; // Study tabletop & Archive furniture now use dedicated seamless walnutPBR + blotterPBR!

    if (winRes?.img) {
      const tWin = compilePortalTexture(winRes.img, 'window', renderer);
      studyWindowMat.map = tWin;
      studyWindowMat.opacity = 1;
      studyWindowMat.needsUpdate = true;
      disposables.push(tWin);
    }

    if (stoneRes?.img) {
      // Strip every bright green moss speck cleanly into weathered charcoal-basalt stone!
      const tCourt = cleanBasaltStoneTexture(stoneRes.img, 4, 1, renderer);
      stoneWallMat.map = tCourt;
      stoneWallMat.color.setHex(0x9cb0c9);
      stoneWallMat.needsUpdate = true;

      const tShaft = cleanBasaltStoneTexture(stoneRes.img, 3, 2, renderer);
      shaftWallMat.map = tShaft;
      shaftWallMat.color.setHex(0xa8b6c8);
      shaftWallMat.needsUpdate = true;

      const tCurb = cleanBasaltStoneTexture(stoneRes.img, 5, 1, renderer);
      stoneCurbMat.map = tCurb;
      stoneCurbMat.color.setHex(0x8899ad);
      stoneCurbMat.needsUpdate = true;

      stoneRevealMat.map = tCurb;
      stoneRevealMat.color.setHex(0x6c7a8c);
      stoneRevealMat.needsUpdate = true;

      disposables.push(tCourt, tShaft, tCurb);
    }

    if (cobbleRes?.img) {
      const tCobble = new THREE.Texture(cobbleRes.img);
      tCobble.colorSpace = THREE.SRGBColorSpace;
      tCobble.wrapS = tCobble.wrapT = THREE.RepeatWrapping;
      tCobble.anisotropy = maxAniso;
      tCobble.needsUpdate = true;
      courtCobbleMat.map = tCobble;
      courtCobbleMat.color.setHex(0x92a4ba);
      courtCobbleMat.needsUpdate = true;

      vaultDoorTopMat.map = tCobble;
      vaultDoorTopMat.color.setHex(0x889ab0);
      vaultDoorTopMat.needsUpdate = true;
      disposables.push(tCobble);
    }

    if (bookRes?.img) {
      const tFull = new THREE.Texture(bookRes.img);
      tFull.colorSpace = THREE.SRGBColorSpace;
      tFull.anisotropy = maxAniso;
      tFull.needsUpdate = true;
      bookFullMat.map = tFull;
      bookFullMat.color.setHex(0x8c7864);
      bookFullMat.needsUpdate = true;

      const tL0 = sliceBookcasePanelTexture(bookRes.img, 0.00, 0.25, renderer);
      const tR0 = sliceBookcasePanelTexture(bookRes.img, 0.75, 1.00, renderer);
      bookOuterLMat.map = tL0; bookOuterLMat.color.setHex(0x96806b); bookOuterLMat.needsUpdate = true;
      bookOuterRMat.map = tR0; bookOuterRMat.color.setHex(0x96806b); bookOuterRMat.needsUpdate = true;

      // Sculpted 3D Relief PBR Swinging Center Bookcase Doors matching the outer bays 100% seamlessly!
      const sculptL = compileSculptedBookcaseBay(bookRes.img, 0.25, 0.50, bayW, bayH, renderer);
      const sculptR = compileSculptedBookcaseBay(bookRes.img, 0.50, 0.75, bayW, bayH, renderer);

      const matL = new THREE.MeshStandardMaterial({
        map: sculptL.map,
        normalMap: sculptL.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        color: 0xdac8b4,
        emissive: new THREE.Color(0x301b0c),
        emissiveMap: sculptL.map,
        emissiveIntensity: 0.44,
        roughness: 0.72,
        metalness: 0.10,
      });
      const matR = new THREE.MeshStandardMaterial({
        map: sculptR.map,
        normalMap: sculptR.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        color: 0xdac8b4,
        emissive: new THREE.Color(0x301b0c),
        emissiveMap: sculptR.map,
        emissiveIntensity: 0.44,
        roughness: 0.72,
        metalness: 0.10,
      });

      const faceL = new THREE.Mesh(sculptL.geo, matL);
      faceL.position.set(bayW * 0.5, 0, 0.0);
      secretDoorL.add(faceL);

      const faceR = new THREE.Mesh(sculptR.geo, matR);
      faceR.position.set(-bayW * 0.5, 0, 0.0);
      secretDoorR.add(faceR);

      disposables.push(tFull, tL0, tR0, sculptL.map, sculptL.normalMap, sculptL.geo, matL, sculptR.map, sculptR.normalMap, sculptR.geo, matR);
    }

    if (parlorWallRes?.img) {
      const tParlor = new THREE.Texture(parlorWallRes.img);
      tParlor.colorSpace = THREE.SRGBColorSpace;
      tParlor.wrapS = tParlor.wrapT = THREE.RepeatWrapping;
      tParlor.repeat.set(2, 1);
      tParlor.anisotropy = maxAniso;
      tParlor.needsUpdate = true;

      parlorWallMat.map = tParlor;
      parlorWallMat.color.setHex(0xc8becc);
      parlorWallMat.needsUpdate = true;

      parlorSideMat.map = tParlor;
      parlorSideMat.color.setHex(0x9a909e);
      parlorSideMat.needsUpdate = true;

      const tStudyWall = new THREE.Texture(parlorWallRes.img);
      tStudyWall.colorSpace = THREE.SRGBColorSpace;
      tStudyWall.wrapS = tStudyWall.wrapT = THREE.RepeatWrapping;
      tStudyWall.repeat.set(2, 1);
      tStudyWall.anisotropy = maxAniso;
      tStudyWall.needsUpdate = true;
      studyWallMat.map = tStudyWall;
      studyWallMat.color.setHex(0xc4a27d);
      studyWallMat.needsUpdate = true;

      const mw = 512, mh = 256;
      const mCv = makeCanvas(mw, mh);
      const mCtx = mCv.getContext('2d');
      const iw = parlorWallRes.img.naturalWidth || parlorWallRes.img.width;
      const ih = parlorWallRes.img.naturalHeight || parlorWallRes.img.height;
      mCtx.drawImage(parlorWallRes.img, 0, Math.round(ih * 0.67), iw, Math.round(ih * 0.30), 0, 0, mw, mh);
      const tMantel = new THREE.CanvasTexture(mCv);
      tMantel.colorSpace = THREE.SRGBColorSpace;
      tMantel.anisotropy = maxAniso;
      tMantel.needsUpdate = true;
      mantelFrontMat.map = tMantel;
      mantelFrontMat.color.setHex(0xdcc2aa);
      mantelFrontMat.needsUpdate = true;

      disposables.push(tParlor, tStudyWall, tMantel);
    }

    if (rugRes?.img) {
      const tRug = new THREE.Texture(rugRes.img);
      tRug.colorSpace = THREE.SRGBColorSpace;
      tRug.anisotropy = maxAniso;
      tRug.needsUpdate = true;

      runnerMat.map = tRug;
      runnerMat.color.setHex(0xd4c0b2);
      runnerMat.needsUpdate = true;

      studyRugMat.map = tRug;
      studyRugMat.color.setHex(0xc0a48c);
      studyRugMat.needsUpdate = true;

      archRugMat.map = tRug;
      archRugMat.color.setHex(0xb89a84);
      archRugMat.needsUpdate = true;

      disposables.push(tRug);
    }
  }

  function update(timeSec, dt, camPos, windowSwing = 0, vaultOpen = 0, bookcaseOpen = 0) {
    candleFlame.uniforms.uTime.value = timeSec;

    // 1. Roofed Study Room & Single True 3D Gothic Arched Swinging Window!
    // Cull early once outside in the Courtyard / diving into the well so Study doesn't overlap well frames.
    studyGrp.visible = camPos.y < 14 && camPos.y > -5.5 && camPos.x < 18.5;
    windowWallGrp.visible = studyGrp.visible && camPos.x < 18.0;
    if (studyGrp.visible) {
      lampPoolMat.opacity = 0.25 + Math.sin(timeSec * 8.2) * 0.03 + Math.sin(timeSec * 17.0) * 0.015;
      // 3D Gothic arched casements swing gracefully inward into the Study (+Z local = -X world)!
      const openRad = 0.34 + windowSwing * 1.14; // 19° ajar -> 85° wide open inward!
      casementL.rotation.y = -openRad;
      casementR.rotation.y = openRad;

      const sp = sMoteGeo.attributes.position.array;
      for (let i = 0; i < sMoteCount; i++) {
        sp[i * 3 + 1] += dt * 0.09;
        sp[i * 3] += Math.sin(timeSec * 0.4 + i) * dt * 0.04;
        if (sp[i * 3 + 1] > 5.8) sp[i * 3 + 1] = 0.35;
      }
      sMoteGeo.attributes.position.needsUpdate = true;
    }

    // 2. Courtyard + Mechanical Splitting Stone Vault Doors + Low Drifting Storm Mist!
    courtyardGrp.visible = camPos.y < 14 && camPos.y > -25 && camPos.x > -4;
    shaftGrp.visible = courtyardGrp.visible && camPos.y > -20.4 && (vaultOpen > 0.02 || camPos.y < -4.5);
    const inCourtyardTop = courtyardGrp.visible && camPos.y > -5.4;
    for (let i = 0; i < courtMists.length; i++) {
      const cm = courtMists[i];
      cm.mesh.visible = inCourtyardTop && vaultOpen < 0.35;
      if (cm.mesh.visible) {
        cm.mesh.position.x = cm.baseX + Math.sin(timeSec * 0.24 + cm.ph) * 1.4;
        cm.mesh.position.z = cm.baseZ + Math.cos(timeSec * 0.19 + cm.ph) * 1.1;
      }
    }

    const slide = clamp((vaultOpen - 0.06) / 0.86, 0, 1);
    const easeSlide = slide * slide * (3 - 2 * slide);
    // Top face sits flush at -5.86 when closed, drops cleanly beneath courtFloor (-6.06) as the solid cobblestone slabs split open!
    const dropY = -6.14 - Math.min(1, easeSlide * 3.5) * 0.20;
    vaultDoorL.position.set(24.0 - easeSlide * 5.25, dropY, -5.8);
    vaultDoorR.position.set(24.0 + easeSlide * 5.25, dropY, -5.8);
    vaultDoorL.visible = easeSlide < 0.96;
    vaultDoorR.visible = easeSlide < 0.96;

    // Periodic ambient Courtyard lightning bolts + instant strike playback!
    if (courtyardGrp.visible && camPos.y > -7.2 && camPos.x > 12) {
      nextAutoBolt -= dt;
      if (nextAutoBolt <= 0) {
        triggerCourtyardBolt(false);
        nextAutoBolt = 4.6 + Math.random() * 4.4;
      }
    }
    if (boltLife > 0) {
      boltLife = Math.max(0, boltLife - dt);
      const frac = boltLife / boltDur;
      // Classic realistic double-flash lightning envelope!
      const flick = frac > 0.72 ? 1.0 : frac > 0.52 ? 0.28 : frac > 0.30 ? 0.92 : frac / 0.30;
      boltUniforms.uAlpha.value = clamp(flick, 0, 1);
      boltMesh.visible = true;
    } else {
      boltUniforms.uAlpha.value = 0;
      boltMesh.visible = false;
    }

    vaultMouthGlow.visible = vaultOpen > 0.04;
    vaultGlowMat.opacity = clamp((vaultOpen - 0.04) * 0.28, 0, 0.24) * (0.9 + Math.sin(timeSec * 4.5) * 0.10);

    // 3. Underground Archive Vault + Unified Sculpted 3D Swinging Bookcase Doors!
    // Pre-warm Archive as soon as the stone vault doors begin parting so diving into the well never hitches at y = -6.0!
    archiveGrp.visible = (vaultOpen > 0.01 || camPos.y < -5.2) && camPos.z > -24.2;
    const swingAngle = bookcaseOpen * 1.66;
    secretDoorL.rotation.y = swingAngle;
    secretDoorR.rotation.y = -swingAngle;

    // 4. Secret Victorian Parlor directly behind the swinging bookcase!
    parlorGrp.visible = camPos.y < -14.0 && (bookcaseOpen > 0.01 || camPos.z < -16.0);
    if (parlorGrp.visible) {
      const pp = pMoteGeo.attributes.position.array;
      for (let i = 0; i < pMoteCount; i++) {
        pp[i * 3 + 1] += dt * 0.10;
        pp[i * 3] += Math.sin(timeSec * 0.45 + i) * dt * 0.04;
        if (pp[i * 3 + 1] > 3.6) pp[i * 3 + 1] = -2.2;
      }
      pMoteGeo.attributes.position.needsUpdate = true;
    }

    for (let i = 0; i < candleHalos.length; i++) {
      const h = candleHalos[i];
      if (!h.sp.parent?.visible) continue;
      const base = h.baseOpacity ?? 0.68;
      h.sp.material.opacity = base + Math.sin(timeSec * 6.8 + h.phase) * 0.09 + Math.sin(timeSec * 14.3 + h.phase) * 0.04;
    }

    rainLines.visible = inCourtyardTop;
    if (rainLines.visible) {
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        const k = i * 6;
        const spd = rainSpeeds[i] * dt;
        arr[k] -= spd * 0.10; arr[k + 1] -= spd;
        arr[k + 3] -= spd * 0.10; arr[k + 4] -= spd;
        if (arr[k + 1] < -5.8) {
          const resetY = 8.2 + (i % 7) * 0.45;
          const len = arr[k + 1] - arr[k + 4];
          arr[k] = 11.2 + ((i * 37) % 26); arr[k + 1] = resetY;
          arr[k + 3] = arr[k] - 0.10 * len; arr[k + 4] = resetY - len;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    archiveMotes.visible = archiveGrp.visible && camPos.y < -14.0 && camPos.z > -22.0;
    if (archiveMotes.visible) {
      const mp = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        mp[i * 3 + 1] += dt * 0.14;
        mp[i * 3] += Math.sin(timeSec * 0.5 + i) * dt * 0.06;
        if (mp[i * 3 + 1] > 3.6) mp[i * 3 + 1] = -2.2;
      }
      moteGeo.attributes.position.needsUpdate = true;
    }
  }

  return { root, update, loadPortals, triggerCourtyardBolt, getBoltFlash: () => boltUniforms.uAlpha.value };
}
