import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, getResolvedFont } from '@/engine/shared/canvas-utils';

/* =========================================================================
   4. HIGH-CRAFT PBR TEXTURE COMPILERS FOR VICTORIAN FOUNTAIN PEN
   ========================================================================= */
function buildNormalFromHeight(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const hc = heightCanvas.getContext('2d', { willReadFrequently: true });
  const hd = hc.getImageData(0, 0, w, h).data;
  const normCv = makeCanvas(w, h);
  const nc = normCv.getContext('2d');
  const normImg = nc.createImageData(w, h);
  const nd = normImg.data;
  const lum = (x, y) => hd[(y * w + x) * 4] / 255;

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0, yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w, xp = (x + 1) % w;
      const tl = lum(xm, ym), t = lum(x, ym), tr = lum(xp, ym);
      const l  = lum(xm, y),                  r  = lum(xp, y);
      const bl = lum(xm, yp), b = lum(x, yp), br = lum(xp, yp);
      const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -gx * strength, ny = +gy * strength, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const k = (y * w + x) * 4;
      nd[k]     = ((nx * 0.5 + 0.5) * 255) | 0;
      nd[k + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      nd[k + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      nd[k + 3] = 255;
    }
  }
  nc.putImageData(normImg, 0, 0);
  return normCv;
}

function createVictorianBarrelPBR(renderer) {
  const W = 1024, H = 1024;
  const alb = makeCanvas(W, H), hgt = makeCanvas(W, H), rgh = makeCanvas(W, H), mtl = makeCanvas(W, H);
  const ac = alb.getContext('2d'), hc = hgt.getContext('2d'), rc = rgh.getContext('2d'), mc = mtl.getContext('2d');

  const baseG = ac.createLinearGradient(0, 0, 0, H);
  baseG.addColorStop(0, '#18110c');
  baseG.addColorStop(0.5, '#251a12');
  baseG.addColorStop(1, '#140e0a');
  ac.fillStyle = baseG; ac.fillRect(0, 0, W, H);
  hc.fillStyle = 'rgb(122,122,122)'; hc.fillRect(0, 0, W, H);
  rc.fillStyle = 'rgb(74,74,74)'; rc.fillRect(0, 0, W, H);
  mc.fillStyle = 'rgb(12,12,12)'; mc.fillRect(0, 0, W, H);

  const flutes = 24, fluteW = W / flutes;
  for (let i = 0; i < flutes; i++) {
    const x0 = i * fluteW;
    const fg = ac.createLinearGradient(x0, 0, x0 + fluteW, 0);
    fg.addColorStop(0, 'rgba(7, 4, 2, 0.55)');
    fg.addColorStop(0.28, 'rgba(66, 44, 26, 0.24)');
    fg.addColorStop(0.50, 'rgba(94, 65, 39, 0.28)');
    fg.addColorStop(0.76, 'rgba(42, 27, 16, 0.20)');
    fg.addColorStop(1, 'rgba(7, 4, 2, 0.55)');
    ac.fillStyle = fg; ac.fillRect(x0, 96, fluteW, H - 192);

    const hg = hc.createLinearGradient(x0, 0, x0 + fluteW, 0);
    hg.addColorStop(0, 'rgb(74,74,74)');
    hg.addColorStop(0.5, 'rgb(164,164,164)');
    hg.addColorStop(1, 'rgb(74,74,74)');
    hc.fillStyle = hg; hc.fillRect(x0, 96, fluteW, H - 192);

    hc.strokeStyle = 'rgba(205, 205, 205, 0.28)';
    hc.lineWidth = 1.6;
    for (let y = 110; y < H - 110; y += 22) {
      hc.beginPath();
      hc.moveTo(x0 + 4, y);
      hc.lineTo(x0 + fluteW * 0.5, y + 9);
      hc.lineTo(x0 + fluteW - 4, y);
      hc.stroke();
    }
  }

  const drawInlaidBand = (yCenter, bandH) => {
    const y0 = yCenter - bandH / 2;
    const bg = ac.createLinearGradient(0, y0, 0, y0 + bandH);
    bg.addColorStop(0, '#8C682F');
    bg.addColorStop(0.35, '#DFBF7D');
    bg.addColorStop(0.55, '#F5DFA9');
    bg.addColorStop(0.85, '#B68E49');
    bg.addColorStop(1, '#6A4C1F');
    ac.fillStyle = bg; ac.fillRect(0, y0, W, bandH);
    hc.fillStyle = 'rgb(218,218,218)'; hc.fillRect(0, y0, W, bandH);
    rc.fillStyle = 'rgb(56,56,56)'; rc.fillRect(0, y0, W, bandH);
    mc.fillStyle = 'rgb(238,238,238)'; mc.fillRect(0, y0, W, bandH);

    ac.strokeStyle = 'rgba(28, 18, 8, 0.72)';
    hc.strokeStyle = 'rgb(48,48,48)';
    ac.lineWidth = 2.6; hc.lineWidth = 3.2;
    for (let x = 0; x < W; x += 64) {
      ac.beginPath(); hc.beginPath();
      ac.moveTo(x, yCenter);
      ac.bezierCurveTo(x + 16, yCenter - bandH * 0.34, x + 48, yCenter + bandH * 0.34, x + 64, yCenter);
      hc.moveTo(x, yCenter);
      hc.bezierCurveTo(x + 16, yCenter - bandH * 0.34, x + 48, yCenter + bandH * 0.34, x + 64, yCenter);
      ac.stroke(); hc.stroke();

      ac.fillStyle = 'rgba(28, 18, 8, 0.8)';
      ac.beginPath(); ac.arc(x + 32, yCenter, 3.2, 0, Math.PI * 2); ac.fill();
      hc.fillStyle = 'rgb(30,30,30)';
      hc.beginPath(); hc.arc(x + 32, yCenter, 4, 0, Math.PI * 2); hc.fill();
    }
  };

  drawInlaidBand(74, 46);
  drawInlaidBand(H - 74, 42);

  [210, 224, H - 224, H - 210].forEach((yy) => {
    ac.fillStyle = '#D9B874'; ac.fillRect(0, yy, W, 5);
    hc.fillStyle = 'rgb(235,235,235)'; hc.fillRect(0, yy, W, 5);
    rc.fillStyle = 'rgb(52,52,52)'; rc.fillRect(0, yy, W, 5);
    mc.fillStyle = 'rgb(242,242,242)'; mc.fillRect(0, yy, W, 5);
  });

  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const toTex = (cv, isColor) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = aniso;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return {
    map: toTex(alb, true),
    normalMap: toTex(buildNormalFromHeight(hgt, 2.8), false),
    roughnessMap: toTex(rgh, false),
    metalnessMap: toTex(mtl, false)
  };
}

function createEngravedNibTextures(renderer) {
  const w = 512, h = 512;
  const alb = makeCanvas(w, h), bmp = makeCanvas(w, h);
  const ac = alb.getContext('2d'), bc = bmp.getContext('2d');

  const gg = ac.createLinearGradient(0, 0, w, 0);
  gg.addColorStop(0, '#9B7634');
  gg.addColorStop(0.28, '#DFBE78');
  gg.addColorStop(0.5, '#F9E6B8');
  gg.addColorStop(0.72, '#DFBE78');
  gg.addColorStop(1, '#936E2E');
  ac.fillStyle = gg; ac.fillRect(0, 0, w, h);
  bc.fillStyle = '#a0a0a0'; bc.fillRect(0, 0, w, h);

  const drawEngraving = (ctx, inkCol, lwScale) => {
    ctx.strokeStyle = inkCol; ctx.fillStyle = inkCol; ctx.lineCap = 'round';
    ctx.lineWidth = 6 * lwScale;
    ctx.beginPath(); ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.5, h * 0.43); ctx.stroke();
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.44, 16, 0, Math.PI * 2); ctx.fill();

    ctx.lineWidth = 4.5 * lwScale;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + dir * 24, h * 0.16);
      ctx.bezierCurveTo(w * 0.5 + dir * 92, h * 0.34, w * 0.5 + dir * 135, h * 0.56, w * 0.5 + dir * 108, h * 0.88);
      ctx.moveTo(w * 0.5 + dir * 36, h * 0.54);
      ctx.quadraticCurveTo(w * 0.5 + dir * 88, h * 0.62, w * 0.5 + dir * 68, h * 0.84);
      ctx.stroke();
    });
    ctx.font = `600 42px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('14K', w * 0.5, h * 0.72);
  };
  drawEngraving(ac, 'rgba(34, 22, 8, 0.86)', 1.0);
  drawEngraving(bc, '#141414', 1.25);

  const map = new THREE.CanvasTexture(alb);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return { map, bumpMap: new THREE.CanvasTexture(bmp) };
}

function createCurvedNibGeometry() {
  const segU = 22, segV = 28, nibLen = 0.88;
  const positions = [], uvs = [], indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV, y = v * nibLen;
    let halfW = v < 0.52
      ? 0.010 + Math.pow(v / 0.52, 1.15) * 0.148
      : lerp(0.158, 0.118, Math.pow((v - 0.52) / 0.48, 2));
    const archDepth = lerp(0.008, 0.095, Math.pow(v, 0.85));
    const ridgeCurveZ = Math.sin(v * Math.PI * 0.85) * 0.024 + v * 0.036;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU, s = u * 2 - 1;
      positions.push(s * halfW, y, ridgeCurveZ - (s * s) * archDepth);
      uvs.push(u, v);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu, b = a + 1, c = a + (segU + 1), d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* =========================================================================
   5. 3D VICTORIAN DESK LANTERN WITH BLACK-HEARTED SAPPHIRE-BLUE FLAME
   ========================================================================= */
function create3DDeskLantern() {
  const group = new THREE.Group();

  const agedBrassMat = new THREE.MeshStandardMaterial({ color: 0xd4ae64, metalness: 0.90, roughness: 0.26 });
  const darkBronzeMat = new THREE.MeshStandardMaterial({ color: 0x382918, metalness: 0.78, roughness: 0.42 });
  const warmGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe8ba,
    emissive: new THREE.Color(0xff9b28),
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const baseGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.00), new THREE.Vector2(0.66, 0.00),
    new THREE.Vector2(0.64, 0.09),  new THREE.Vector2(0.54, 0.15),
    new THREE.Vector2(0.57, 0.23),  new THREE.Vector2(0.49, 0.33),
    new THREE.Vector2(0.43, 0.38)
  ], 8);
  baseGeo.rotateX(Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, darkBronzeMat);
  baseMesh.castShadow = true;
  group.add(baseMesh);

  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 12, 8), agedBrassMat);
  baseRim.position.z = 0.37;
  baseRim.castShadow = true;
  group.add(baseRim);

  const footBead = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.022, 10, 8), agedBrassMat);
  footBead.position.z = 0.11;
  group.add(footBead);

  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf7d082,
    emissive: new THREE.Color(0xff9822),
    emissiveIntensity: 0.65,
    metalness: 0.85,
    roughness: 0.25
  });
  const reflector = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.04, 24), reflectorMat);
  reflector.rotation.x = Math.PI / 2;
  reflector.position.z = 0.37;
  group.add(reflector);

  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.15, 18), agedBrassMat);
  burner.rotation.x = Math.PI / 2;
  burner.position.z = 0.43;
  group.add(burner);

  const glassGeo = new THREE.CylinderGeometry(0.39, 0.44, 1.24, 8, 1, true);
  glassGeo.rotateX(Math.PI / 2);
  const glassMesh = new THREE.Mesh(glassGeo, warmGlassMat);
  glassMesh.position.z = 0.98;
  group.add(glassMesh);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.025, 1.28, 8), agedBrassMat);
    strut.rotation.x = Math.PI / 2;
    strut.position.set(Math.cos(a) * 0.435, Math.sin(a) * 0.435, 0.98);
    strut.castShadow = true;
    group.add(strut);
  }

  // Dual filigree brass guard rings wrapping the octagonal glass cage
  [0.74, 1.20].forEach((rz) => {
    const wire = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.013, 8, 8), agedBrassMat);
    wire.position.z = rz;
    wire.rotation.z = Math.PI / 8;
    wire.castShadow = true;
    group.add(wire);
  });

  // Two-tier pagoda Victorian chimney cap with louver dome
  const capGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.48, 1.56), new THREE.Vector2(0.50, 1.61),
    new THREE.Vector2(0.38, 1.68), new THREE.Vector2(0.30, 1.79),
    new THREE.Vector2(0.32, 1.84), new THREE.Vector2(0.22, 1.92),
    new THREE.Vector2(0.16, 2.02), new THREE.Vector2(0.19, 2.07),
    new THREE.Vector2(0.09, 2.15), new THREE.Vector2(0.001, 2.19)
  ], 8);
  capGeo.rotateX(Math.PI / 2);
  const capMesh = new THREE.Mesh(capGeo, darkBronzeMat);
  capMesh.castShadow = true;
  group.add(capMesh);

  const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.028, 10, 8), agedBrassMat);
  capRim.position.z = 1.59;
  capRim.castShadow = true;
  group.add(capRim);

  // Properly anchored curved brass carry bail pivoting cleanly out of twin brass lugs on the octagonal cap rim!
  [-1, 1].forEach((side) => {
    const lug = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), agedBrassMat);
    lug.position.set(side * 0.485, 0, 1.59);
    group.add(lug);
  });
  const bailGeo = new THREE.TorusGeometry(0.49, 0.022, 10, 28, Math.PI);
  const bail = new THREE.Mesh(bailGeo, agedBrassMat);
  bail.position.set(0, 0, 1.59);
  // Folded cleanly back at 52° around the X axis so BOTH ends stay physically locked inside the twin cap lugs!
  bail.rotation.set(0.92, 0, 0);
  bail.castShadow = true;
  group.add(bail);

  const ventGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const vent = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), ventGlowMat);
    vent.scale.set(1.2, 0.65, 1.3);
    vent.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 1.74);
    group.add(vent);
  }

  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.020, 10, 24), agedBrassMat);
  topRing.position.z = 2.26;
  topRing.rotation.x = Math.PI / 2;
  group.add(topRing);

  // Subtle glowing floating ember motes drifting inside the warm chimney glass
  const emberCount = 10;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = [];
  for (let i = 0; i < emberCount; i++) {
    emberSeeds.push({ a: i * 1.9, r: 0.05 + (i % 3) * 0.06, spd: 0.55 + (i % 4) * 0.16, off: i * 0.1 });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffd27a,
    size: 0.048,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  group.add(emberPoints);

  // NormalBlending Volumetric GLSL Flame: allows a TRUE pitch-black void core rimmed with eerie blue fire!
  const flameUniforms = {
    uTime: { value: 0 },
    uFlicker: { value: 1.0 },
    uDraftLean: { value: 0.0 },
    uCorruption: { value: 0.0 }
  };

  const flameMat = new THREE.ShaderMaterial({
    uniforms: flameUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uFlicker;
      uniform float uDraftLean;
      uniform float uCorruption;
      void main() {
        vUv = uv;
        vec3 p = position;
        float jitter = sin(uTime * 30.0 + p.y * 14.0) * 0.055 * uCorruption;
        float sway = sin(uTime * 6.2 + p.y * 5.0) * 0.05 + sin(uTime * 12.8 + p.y * 8.0) * 0.022 + uDraftLean * 0.14 + jitter;
        p.x += sway * uv.y * uv.y;
        p.z *= (0.86 + uFlicker * 0.18 + uCorruption * 0.08);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uFlicker;
      uniform float uCorruption;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec2 uv = vUv;
        float speed = 7.8 + uCorruption * 9.5;
        float n = noise(vec2(uv.x * 4.5, uv.y * 5.0 - uTime * speed)) * 0.65
                + noise(vec2(uv.x * 9.5, uv.y * 9.0 - uTime * (speed * 1.65))) * 0.35;

        float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * (0.28 + uCorruption * 0.24) * uv.y;
        float width = sin(clamp(uv.y, 0.0, 1.0) * 3.14159) * (1.0 - uv.y * 0.34);
        float dist = abs(x) / max(0.001, width);
        float shape = smoothstep(1.0, 0.18, dist) * smoothstep(0.0, 0.10, uv.y) * smoothstep(1.0, 0.66, uv.y);

        // 1. Ordinary warm golden oil flame
        vec3 wickBlue = vec3(0.32, 0.52, 0.96);
        vec3 hotCore  = vec3(1.00, 0.98, 0.88);
        vec3 warmBody = vec3(1.00, 0.66, 0.16);
        vec3 tipEmber = vec3(0.92, 0.30, 0.04);

        vec3 warmCol = mix(warmBody, tipEmber, smoothstep(0.45, 0.96, uv.y));
        float coreMask = smoothstep(0.62, 0.08, dist) * smoothstep(0.08, 0.26, uv.y) * smoothstep(0.76, 0.28, uv.y);
        warmCol = mix(warmCol, hotCore, coreMask);
        float blueBase = smoothstep(0.22, 0.04, uv.y) * smoothstep(0.65, 0.15, dist);
        warmCol = mix(warmCol, wickBlue, blueBase * 0.50);

        // 2. Black Emperor Presence: Pitch-Black Obsidian Flame Core + Electric Sapphire-Blue Aura!
        vec3 voidBlack = vec3(0.015, 0.018, 0.035);
        vec3 royalBlue = vec3(0.14, 0.44, 1.00);
        vec3 paleCyan  = vec3(0.56, 0.86, 1.00);

        // Outer electric blue edge rim around pitch-black inner fire
        float rimBand = smoothstep(0.25, 0.68, dist) * smoothstep(1.0, 0.62, dist);
        vec3 darkCol = mix(royalBlue, paleCyan, rimBand * 0.65);
        darkCol = mix(darkCol, voidBlack, smoothstep(0.56, 0.14, dist) * smoothstep(0.08, 0.24, uv.y));
        darkCol = mix(darkCol, vec3(0.03, 0.05, 0.14), smoothstep(0.62, 0.96, uv.y));

        vec3 finalCol = mix(warmCol, darkCol, uCorruption);
        float alpha = clamp(shape * (0.92 + n * 0.18) * mix(clamp(uFlicker, 0.45, 1.15), 0.96, uCorruption), 0.0, 0.98);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `
  });

  const fGeo = new THREE.PlaneGeometry(0.40, 0.74, 6, 12);
  fGeo.rotateX(Math.PI / 2);
  const f1 = new THREE.Mesh(fGeo, flameMat); f1.position.z = 0.84; f1.renderOrder = 3; group.add(f1);
  const f2 = new THREE.Mesh(fGeo, flameMat); f2.position.z = 0.84; f2.rotation.z = Math.PI / 2; f2.renderOrder = 3; group.add(f2);
  const f3 = new THREE.Mesh(fGeo, flameMat); f3.position.z = 0.84; f3.rotation.z = Math.PI / 4; f3.renderOrder = 3; group.add(f3);

  const haloCv = makeCanvas(128, 128);
  const hc = haloCv.getContext('2d');
  const hg = hc.createRadialGradient(64, 64, 4, 64, 64, 64);
  hg.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  hg.addColorStop(0.42, 'rgba(255, 255, 255, 0.36)');
  hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  hc.fillStyle = hg; hc.fillRect(0, 0, 128, 128);

  const haloMat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCv),
    color: new THREE.Color(0xffcf7a),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(1.28, 1.28, 1);
  haloSprite.position.z = 0.86;
  haloSprite.renderOrder = 2;
  group.add(haloSprite);

  return {
    group,
    flameUniforms,
    haloSprite,
    haloMat,
    reflectorMat,
    warmGlassMat,
    ventGlowMat,
    emberPoints,
    emberMat,
    emberSeeds,
  };
}

function buildCandleStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0a09);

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

  addPanel(0xffe7b8, 3.2, 12, 3.6, [-1.4, 5.6, 5.2], [0.75, 0.15, 0]);
  addPanel(0xe6be78, 2.2, 5.2, 9.0, [6.4, 1.5, 4.2], [0, -1.05, 0]);
  addPanel(0x9fb2cc, 1.5, 5.0, 9.0, [-6.8, 1.8, 3.4], [0, 1.12, 0]);
  addPanel(0x6b4e27, 1.0, 9.0, 4.5, [0, -5.2, 3.4], [-1.0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((o) => {
    if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
  });
  return rt;
}


export { buildNormalFromHeight, createVictorianBarrelPBR, createEngravedNibTextures, createCurvedNibGeometry, create3DDeskLantern, buildCandleStudioEnv };
