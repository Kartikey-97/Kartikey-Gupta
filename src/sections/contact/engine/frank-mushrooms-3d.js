import * as THREE from 'three';
import { clamp, lerp, smoothstep, createRNG, loadFirstImage } from '@/engine/shared/canvas-utils';
import { makeSoftGlowTexture } from '@/world/world-textures';

/**
 * FRANK LEE — "KING OF MUSHROOMS" TRUE 3D PBR BOTANICAL FUNGI
 * Sprouts 22 sculpted 3D textured mushrooms (organic ruffled caps + macro radial
 * gill lamellae + curved gnarled stems + creeping mycelial pads + 3D drifting
 * spores) rooted directly into the ornate baroque silver rim of the 3D mirror,
 * rotating in full 3D with the mirror without blocking the glass reply text!
 */

function createOrganicCapGeometry(radius, height, seed) {
  const radSegs = 26;
  const ringSegs = 9;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= ringSegs; r++) {
    const t = r / ringSegs; // 0 = crown apex, 1 = outer ruffled edge
    for (let a = 0; a <= radSegs; a++) {
      const theta = (a / radSegs) * Math.PI * 2;
      // Organic ruffled bell/parasol rim asymmetry
      const ruffle =
        Math.sin(theta * 3 + seed * 1.7) * 0.085 +
        Math.sin(theta * 5 - seed * 2.3) * 0.045 +
        Math.cos(theta * 2 + seed * 0.9) * 0.055;
      const radScale = 1 + ruffle * smoothstep(0.25, 1.0, t);
      const rr = radius * Math.pow(t, 0.88) * radScale;

      // Natural slightly umbonate woodland dome curving down at skirt, tiny flared lip at edge
      const dome = Math.cos(t * Math.PI * 0.5);
      const umbo = Math.exp(-t * t * 14) * 0.14;
      const lipWave = Math.sin(theta * 4 + seed * 3.1) * 0.065 * smoothstep(0.55, 1.0, t);
      const y = height * (Math.pow(Math.max(0, dome), 0.78) + umbo) + radius * lipWave;

      const x = Math.cos(theta) * rr;
      const z = Math.sin(theta) * rr;
      positions.push(x, y, z);

      // Planar radial UVs centered at (0.5, 0.5) so radial cap skin texture maps seamlessly!
      const u = clamp(0.5 + (x / (radius * 2.25)), 0.02, 0.98);
      const v = clamp(0.5 + (z / (radius * 2.25)), 0.02, 0.98);
      uvs.push(u, v);
    }
  }

  const stride = radSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let a = 0; a < radSegs; a++) {
      const i0 = r * stride + a;
      const i1 = i0 + 1;
      const i2 = (r + 1) * stride + a;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createGillUndersideGeometry(radius, height, seed) {
  const radSegs = 26;
  const ringSegs = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= ringSegs; r++) {
    const t = r / ringSegs; // 0 = stalk collar, 1 = outer cap rim
    for (let a = 0; a <= radSegs; a++) {
      const theta = (a / radSegs) * Math.PI * 2;
      const ruffle =
        Math.sin(theta * 3 + seed * 1.7) * 0.085 +
        Math.sin(theta * 5 - seed * 2.3) * 0.045 +
        Math.cos(theta * 2 + seed * 0.9) * 0.055;
      const radScale = 1 + ruffle * smoothstep(0.25, 1.0, t);
      const rr = radius * (0.10 + 0.89 * t) * radScale;

      // Concave slightly arched gill cavity meeting the outer cap lip cleanly
      const lipWave = Math.sin(theta * 4 + seed * 3.1) * 0.065 * smoothstep(0.55, 1.0, t);
      const y = height * 0.24 * (1 - t * t) + radius * lipWave - 0.004;

      const x = Math.cos(theta) * rr;
      const z = Math.sin(theta) * rr;
      positions.push(x, y, z);

      // Exact centered radial UVs for our macro radial gill lamellae texture!
      const u = clamp(0.5 + (x / (radius * 2.15)), 0.02, 0.98);
      const v = clamp(0.5 + (z / (radius * 2.15)), 0.02, 0.98);
      uvs.push(u, v);
    }
  }

  const stride = radSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let a = 0; a < radSegs; a++) {
      const i0 = r * stride + a;
      const i1 = i0 + 1;
      const i2 = (r + 1) * stride + a;
      const i3 = i2 + 1;
      // Reverse winding so normals face cleanly downward out of the gill cavity!
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedStemGeometry(stemH, baseR, topR, bendX, bendZ) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0),
    new THREE.Vector3(bendX * 0.55, stemH * 0.34, bendZ * 0.45),
    new THREE.Vector3(bendX * 0.95, stemH * 0.72, bendZ * 0.85),
    new THREE.Vector3(bendX * 0.65, stemH + 0.04, bendZ * 0.70),
  ]);
  const tubSegs = 12;
  const radSegs = 10;
  const frames = curve.computeFrenetFrames(tubSegs, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubSegs; i++) {
    const t = i / tubSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Natural swollen mycelial base bulb tapering into slender neck + tiny collar flare
    const bulb = Math.exp(-t * t * 18) * 0.34;
    const collar = Math.exp(-Math.pow((t - 0.78) / 0.07, 2)) * 0.16;
    const r = lerp(baseR, topR, Math.pow(t, 0.7)) * (1 + bulb + collar);

    for (let j = 0; j <= radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const vx = p.x + r * (ca * N.x + sa * B.x);
      const vy = p.y + r * (ca * N.y + sa * B.y);
      const vz = p.z + r * (ca * N.z + sa * B.z);
      positions.push(vx, vy, vz);
      uvs.push(j / radSegs, t * 2.0);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < tubSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const i0 = i * stride + j;
      const i1 = i0 + 1;
      const i2 = (i + 1) * stride + j;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return {
    geo,
    tipPos: new THREE.Vector3(bendX * 0.65, stemH, bendZ * 0.70),
  };
}

export function create3DFrankMushrooms(renderer, disposables, mirrorW = 3.55, mirrorH = 4.72) {
  const group = new THREE.Group();
  group.visible = false;

  const rxRim = mirrorW * 0.396; // ~1.406m — right along the outer carved baroque silver filigree rim!
  const ryRim = mirrorH * 0.408; // ~1.926m

  // Photorealistic botanical PBR materials (upgraded asynchronously with real macro WebP textures!)
  const capVariants = {
    umber: new THREE.MeshStandardMaterial({
      color: 0xdccab4, roughness: 0.74, metalness: 0.04, bumpScale: 0.022,
    }),
    jade: new THREE.MeshStandardMaterial({
      color: 0x8ccba6, emissive: new THREE.Color(0x16442d), emissiveIntensity: 0.44,
      roughness: 0.68, metalness: 0.05, bumpScale: 0.020,
    }),
    plum: new THREE.MeshStandardMaterial({
      color: 0xb67e8b, emissive: new THREE.Color(0x281018), emissiveIntensity: 0.24,
      roughness: 0.72, metalness: 0.04, bumpScale: 0.022,
    }),
    ochre: new THREE.MeshStandardMaterial({
      color: 0xe6d2ab, emissive: new THREE.Color(0x2c200c), emissiveIntensity: 0.16,
      roughness: 0.70, metalness: 0.04, bumpScale: 0.018,
    }),
  };

  const gillMat = new THREE.MeshStandardMaterial({
    color: 0xe8dec8, roughness: 0.86, metalness: 0.02, bumpScale: 0.028,
    emissive: new THREE.Color(0x1c3a28), emissiveIntensity: 0.16,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0xd4c8b0, roughness: 0.84, metalness: 0.02, bumpScale: 0.016,
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x263826, roughness: 0.94, metalness: 0.02,
  });

  Object.values(capVariants).forEach((m) => disposables.push(m));
  disposables.push(gillMat, stemMat, mossMat);

  // 6 lush organic clusters growing AROUND the outside of the 3D ornate silver mirror frame!
  // Zero overlap with center glass reply text; full 3D parallax when spinning the mirror!
  const clusterDefs = [
    // 1. Lower-left baroque scrollwork hero cluster
    {
      deg: 214, zOff: 0.01, outTilt: 0.62, fwdTilt: 0.36, delay: 0.00,
      mushrooms: [
        { dx:  0.00, dy:  0.00, dz:  0.02, r: 0.30, ch: 0.20, sh: 0.48, bx: -0.10, bz:  0.08, hue: 'umber', d: 0.00 },
        { dx: -0.14, dy:  0.16, dz: -0.03, r: 0.22, ch: 0.16, sh: 0.36, bx: -0.14, bz:  0.04, hue: 'jade',  d: 0.14 },
        { dx:  0.10, dy: -0.15, dz:  0.04, r: 0.19, ch: 0.15, sh: 0.30, bx: -0.06, bz:  0.10, hue: 'plum',  d: 0.22 },
        { dx: -0.06, dy: -0.08, dz:  0.06, r: 0.11, ch: 0.10, sh: 0.18, bx: -0.04, bz:  0.05, hue: 'ochre', d: 0.34 },
      ],
    },
    // 2. Lower-right baroque scrollwork hero cluster
    {
      deg: -34, zOff: 0.01, outTilt: 0.64, fwdTilt: 0.34, delay: 0.08,
      mushrooms: [
        { dx:  0.00, dy:  0.00, dz:  0.02, r: 0.31, ch: 0.21, sh: 0.50, bx:  0.12, bz:  0.08, hue: 'jade',  d: 0.04 },
        { dx:  0.12, dy:  0.16, dz: -0.03, r: 0.23, ch: 0.16, sh: 0.38, bx:  0.14, bz:  0.02, hue: 'umber', d: 0.18 },
        { dx: -0.08, dy: -0.16, dz:  0.04, r: 0.18, ch: 0.14, sh: 0.28, bx:  0.05, bz:  0.09, hue: 'ochre', d: 0.26 },
        { dx:  0.06, dy: -0.07, dz:  0.06, r: 0.11, ch: 0.09, sh: 0.17, bx:  0.04, bz:  0.04, hue: 'plum',  d: 0.36 },
      ],
    },
    // 3. Mid-left silver edge shelf & stalked cluster
    {
      deg: 174, zOff: -0.02, outTilt: 0.84, fwdTilt: 0.24, delay: 0.16,
      mushrooms: [
        { dx:  0.00, dy:  0.02, dz:  0.02, r: 0.27, ch: 0.17, sh: 0.42, bx: -0.12, bz:  0.06, hue: 'plum',  d: 0.08 },
        { dx:  0.02, dy: -0.18, dz:  0.04, r: 0.21, ch: 0.14, sh: 0.32, bx: -0.09, bz:  0.09, hue: 'ochre', d: 0.20 },
        { dx: -0.04, dy:  0.20, dz: -0.04, r: 0.16, ch: 0.12, sh: 0.26, bx: -0.08, bz: -0.02, hue: 'jade',  d: 0.30 },
        { dx:  0.03, dy: -0.04, dz: -0.07, r: 0.14, ch: 0.11, sh: 0.22, bx: -0.06, bz: -0.08, hue: 'umber', d: 0.38 },
      ],
    },
    // 4. Mid-right silver edge shelf & stalked cluster
    {
      deg: 6, zOff: -0.02, outTilt: 0.84, fwdTilt: 0.24, delay: 0.12,
      mushrooms: [
        { dx:  0.00, dy:  0.02, dz:  0.02, r: 0.28, ch: 0.18, sh: 0.44, bx:  0.12, bz:  0.06, hue: 'umber', d: 0.06 },
        { dx: -0.02, dy: -0.18, dz:  0.04, r: 0.20, ch: 0.14, sh: 0.32, bx:  0.08, bz:  0.09, hue: 'jade',  d: 0.18 },
        { dx:  0.04, dy:  0.21, dz: -0.04, r: 0.17, ch: 0.13, sh: 0.26, bx:  0.09, bz: -0.02, hue: 'plum',  d: 0.28 },
        { dx: -0.03, dy: -0.05, dz: -0.08, r: 0.13, ch: 0.10, sh: 0.20, bx:  0.06, bz: -0.07, hue: 'ochre', d: 0.36 },
      ],
    },
    // 5. Upper-left shoulder sprout
    {
      deg: 132, zOff: 0.00, outTilt: 0.56, fwdTilt: 0.28, delay: 0.24,
      mushrooms: [
        { dx:  0.00, dy:  0.00, dz:  0.01, r: 0.21, ch: 0.15, sh: 0.34, bx: -0.08, bz:  0.06, hue: 'ochre', d: 0.10 },
        { dx: -0.10, dy: -0.10, dz: -0.03, r: 0.15, ch: 0.12, sh: 0.24, bx: -0.07, bz:  0.02, hue: 'jade',  d: 0.24 },
        { dx:  0.08, dy:  0.06, dz:  0.04, r: 0.11, ch: 0.09, sh: 0.16, bx: -0.04, bz:  0.04, hue: 'umber', d: 0.34 },
      ],
    },
    // 6. Upper-right shoulder sprout
    {
      deg: 48, zOff: 0.00, outTilt: 0.56, fwdTilt: 0.28, delay: 0.28,
      mushrooms: [
        { dx:  0.00, dy:  0.00, dz:  0.01, r: 0.20, ch: 0.14, sh: 0.32, bx:  0.08, bz:  0.05, hue: 'jade',  d: 0.12 },
        { dx:  0.10, dy: -0.10, dz: -0.03, r: 0.15, ch: 0.11, sh: 0.23, bx:  0.06, bz:  0.02, hue: 'plum',  d: 0.24 },
        { dx: -0.07, dy:  0.07, dz:  0.04, r: 0.10, ch: 0.08, sh: 0.15, bx:  0.04, bz:  0.04, hue: 'ochre', d: 0.36 },
      ],
    },
  ];

  const entries = [];
  const mossPadGeo = new THREE.SphereGeometry(0.095, 10, 8);
  mossPadGeo.scale(1.25, 0.55, 0.95);
  disposables.push(mossPadGeo);

  let seedCounter = 1;
  for (const cl of clusterDefs) {
    const rad = (cl.deg * Math.PI) / 180;
    const cx = Math.cos(rad) * rxRim;
    const cy = -0.01 + Math.sin(rad) * ryRim;
    const clusterGrp = new THREE.Group();
    clusterGrp.position.set(cx, cy, cl.zOff);

    // Orient cluster outward along ellipse normal + slightly forward toward viewer
    const nx = Math.cos(rad) / rxRim;
    const ny = Math.sin(rad) / ryRim;
    const nLen = Math.hypot(nx, ny);
    const outX = nx / nLen;
    const outY = ny / nLen;
    const outAngle = Math.atan2(outY, outX);

    // Subtle organic mycelial moss pad rooted into the baroque silver scroll
    const moss = new THREE.Mesh(mossPadGeo, mossMat);
    moss.rotation.z = outAngle - Math.PI / 2;
    moss.position.set(outX * 0.02, outY * 0.02, 0.01);
    clusterGrp.add(moss);
    entries.push({ mesh: moss, delay: cl.delay, phase: seedCounter * 0.9, isMoss: true, baseRotZ: moss.rotation.z, baseRotX: 0 });

    for (const m of cl.mushrooms) {
      seedCounter++;
      const mPivot = new THREE.Group();
      mPivot.position.set(m.dx, m.dy, m.dz);

      // Point local +Y strictly OUTWARD from the baroque silver rim with gentle upward curve (NEVER inward over the glass!)
      const sideSign = outX < 0 ? 1 : -1; // +Z rotates +Y to the left (-X); -Z rotates +Y to the right (+X)
      const outwardBase = sideSign * (0.72 + (1 - Math.abs(outY)) * 0.42);
      const baseRotZ = outwardBase + (m.bx * 0.55);
      const baseRotX = cl.fwdTilt * 0.85 + m.bz * 1.1;
      mPivot.rotation.set(baseRotX, 0, baseRotZ);

      const stem = createCurvedStemGeometry(m.sh, m.r * 0.24, m.r * 0.13, m.bx, m.bz);
      const stemMesh = new THREE.Mesh(stem.geo, stemMat);
      mPivot.add(stemMesh);

      const capGeo = createOrganicCapGeometry(m.r, m.ch, seedCounter * 1.37);
      const gillGeo = createGillUndersideGeometry(m.r, m.ch, seedCounter * 1.37);
      const capHead = new THREE.Group();
      capHead.position.copy(stem.tipPos);
      // Slight graceful cap tilt relative to stem tip
      capHead.rotation.set(m.bz * 0.7, seedCounter * 0.8, -m.bx * 0.9);
      capHead.add(new THREE.Mesh(capGeo, capVariants[m.hue] || capVariants.umber));
      capHead.add(new THREE.Mesh(gillGeo, gillMat));
      mPivot.add(capHead);

      disposables.push(stem.geo, capGeo, gillGeo);
      clusterGrp.add(mPivot);

      entries.push({
        mesh: mPivot,
        delay: cl.delay + m.d,
        phase: seedCounter * 1.13,
        isMoss: false,
        baseRotZ,
        baseRotX,
      });
    }

    group.add(clusterGrp);
  }

  // 72 true 3D floating bioluminescent spores orbiting the mirror frame (analytic DataTexture -> zero Safari green dots!)
  const sporeCount = 72;
  const sporeBase = [];
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeCol = new Float32Array(sporeCount * 3);
  const sRng = createRNG(4919);
  for (let i = 0; i < sporeCount; i++) {
    const ang = sRng() * Math.PI * 2;
    const radSpread = 0.96 + sRng() * 0.34;
    const sx = Math.cos(ang) * rxRim * radSpread;
    const sy = -0.01 + Math.sin(ang) * ryRim * radSpread;
    const sz = -0.25 + sRng() * 0.85;
    sporeBase.push({ x: sx, y: sy, z: sz, speed: 0.22 + sRng() * 0.42, phase: sRng() * Math.PI * 2 });
    sporePos[i * 3] = sx; sporePos[i * 3 + 1] = sy; sporePos[i * 3 + 2] = sz;
    const isJade = sRng() > 0.32;
    sporeCol[i * 3] = isJade ? 0.42 : 0.94;
    sporeCol[i * 3 + 1] = isJade ? 0.92 : 0.80;
    sporeCol[i * 3 + 2] = isJade ? 0.62 : 0.44;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeCol, 3));
  const sporeTex = makeSoftGlowTexture(255, 255, 255, 31);
  const sporeMat = new THREE.PointsMaterial({
    map: sporeTex,
    size: 0.14,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  group.add(sporePoints);
  disposables.push(sporeGeo, sporeTex, sporeMat);

  let active = false;
  let elapsed = 0;
  const DURATION = 7.4;

  function trigger() {
    active = true;
    elapsed = 0;
    group.visible = true;
  }

  function update(timeSec, dt) {
    if (!active) return;
    elapsed += dt;
    if (elapsed >= DURATION) {
      active = false;
      group.visible = false;
      return;
    }

    const wilt = elapsed > 5.8 ? 1 - smoothstep(5.8, DURATION, elapsed) : 1.0;

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const grow = smoothstep(e.delay, e.delay + 0.85, elapsed);
      // Subtle organic elastic swell when sprouting out of the silver
      const elastic = grow < 1 ? grow + Math.sin(grow * Math.PI) * 0.10 : 1.0;
      const sc = Math.max(0.0001, elastic * wilt);
      e.mesh.scale.setScalar(sc);
      if (!e.isMoss && sc > 0.02) {
        e.mesh.rotation.z = e.baseRotZ + Math.sin(timeSec * 2.1 + e.phase) * 0.045 * sc;
        e.mesh.rotation.x = e.baseRotX + Math.cos(timeSec * 1.7 + e.phase) * 0.032 * sc;
      }
    }

    // Animate 3D drifting bioluminescent spores rising from the fungal clusters
    const spFade = smoothstep(0.15, 0.9, elapsed) * wilt;
    sporeMat.opacity = spFade * 0.78;
    const posArr = sporeGeo.attributes.position.array;
    for (let i = 0; i < sporeCount; i++) {
      const b = sporeBase[i];
      const cyc = ((elapsed * b.speed + b.phase) % 2.4) / 2.4;
      posArr[i * 3] = b.x + Math.sin(timeSec * 1.8 + b.phase) * 0.16;
      posArr[i * 3 + 1] = b.y + cyc * 1.15;
      posArr[i * 3 + 2] = b.z + Math.cos(timeSec * 1.5 + b.phase) * 0.12;
    }
    sporeGeo.attributes.position.needsUpdate = true;
  }

  async function loadTextures() {
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    const [capRes, gillRes] = await Promise.all([
      loadFirstImage(['/assets/world/mushroom-cap.webp']),
      loadFirstImage(['/assets/world/mushroom-gills.webp']),
    ]);

    if (capRes?.img) {
      const capTex = new THREE.Texture(capRes.img);
      capTex.colorSpace = THREE.SRGBColorSpace;
      capTex.anisotropy = maxAniso;
      capTex.wrapS = capTex.wrapT = THREE.RepeatWrapping;
      capTex.needsUpdate = true;
      Object.values(capVariants).forEach((m) => {
        m.map = capTex;
        m.bumpMap = capTex;
        m.needsUpdate = true;
      });
      mossMat.map = capTex;
      mossMat.bumpMap = capTex;
      mossMat.needsUpdate = true;
      disposables.push(capTex);
    }

    if (gillRes?.img) {
      const gillTex = new THREE.Texture(gillRes.img);
      gillTex.colorSpace = THREE.SRGBColorSpace;
      gillTex.anisotropy = maxAniso;
      gillTex.needsUpdate = true;
      gillMat.map = gillTex;
      gillMat.bumpMap = gillTex;
      gillMat.needsUpdate = true;
      stemMat.map = gillTex;
      stemMat.bumpMap = gillTex;
      stemMat.needsUpdate = true;
      disposables.push(gillTex);
    }
  }

  return { group, trigger, update, loadTextures, isActive: () => active };
}
