import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, createRNG } from '@/engine/shared/canvas-utils';

/* =========================================================================
   5. 3D ANTIQUE SILVER MIRROR PBR COMPILERS + WRAP-AROUND 3D MONOCLE
   ========================================================================= */
function buildNormalFromLum(lum, w, h, strength = 2.8) {
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0, yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0, xp = x < w - 1 ? x + 1 : w - 1;
      const tl = lum[ym * w + xm], t = lum[ym * w + x], tr = lum[ym * w + xp];
      const l  = lum[y * w + xm],                       r  = lum[y * w + xp];
      const bl = lum[yp * w + xm], b = lum[yp * w + x], br = lum[yp * w + xp];
      const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -gx * strength, ny = +gy * strength, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const k = (y * w + x) * 4;
      d[k]     = ((nx * 0.5 + 0.5) * 255) | 0;
      d[k + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      d[k + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      d[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}

function createOrnateMirrorBackPBR(renderer) {
  const W = 1024, H = 1024;
  const alb = makeCanvas(W, H), hgt = makeCanvas(W, H), rgh = makeCanvas(W, H), mtl = makeCanvas(W, H);
  const ac = alb.getContext('2d'), hc = hgt.getContext('2d', { willReadFrequently: true });
  const rc = rgh.getContext('2d'), mc = mtl.getContext('2d');
  const rng = createRNG(8123);
  const cx = W * 0.5, cy = H * 0.5;

  const bg = ac.createRadialGradient(cx, cy - 40, 40, cx, cy, W * 0.52);
  bg.addColorStop(0.00, '#3e3e41');
  bg.addColorStop(0.45, '#2b2b2e');
  bg.addColorStop(0.80, '#1a1a1d');
  bg.addColorStop(1.00, '#0f0f11');
  ac.fillStyle = bg; ac.fillRect(0, 0, W, H);
  hc.fillStyle = 'rgb(124,124,124)'; hc.fillRect(0, 0, W, H);
  rc.fillStyle = 'rgb(118,118,118)'; rc.fillRect(0, 0, W, H);
  mc.fillStyle = 'rgb(212,212,212)'; mc.fillRect(0, 0, W, H);

  for (let r = 30; r < W * 0.52; r += 3.5) {
    ac.strokeStyle = rng() > 0.5 ? 'rgba(218, 214, 206, 0.032)' : 'rgba(6, 6, 8, 0.055)';
    ac.lineWidth = 1.2;
    ac.beginPath(); ac.arc(cx, cy, r, 0, Math.PI * 2); ac.stroke();
  }
  for (let i = 0; i < 420; i++) {
    const x = rng() * W, y = rng() * H, len = 8 + rng() * 34, a = rng() * Math.PI * 2;
    ac.strokeStyle = rng() > 0.5 ? 'rgba(222, 218, 210, 0.05)' : 'rgba(8, 8, 10, 0.085)';
    ac.lineWidth = 0.8;
    ac.beginPath(); ac.moveTo(x, y); ac.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ac.stroke();
  }

  const emboss = (drawFn, lw, col = '#c2beb4', heightByte = 228) => {
    ac.save(); ac.lineCap = 'round'; ac.lineJoin = 'round';
    ac.strokeStyle = 'rgba(6, 6, 8, 0.74)'; ac.lineWidth = lw + 3.5; drawFn(ac);
    ac.strokeStyle = col; ac.lineWidth = lw; drawFn(ac);
    ac.restore();

    hc.save(); hc.lineCap = 'round'; hc.lineJoin = 'round';
    hc.strokeStyle = 'rgb(42,42,42)'; hc.lineWidth = lw + 4.0; drawFn(hc);
    hc.strokeStyle = `rgb(${heightByte},${heightByte},${heightByte})`; hc.lineWidth = lw; drawFn(hc);
    hc.restore();

    rc.save(); rc.strokeStyle = 'rgb(74,74,74)'; rc.lineWidth = lw; drawFn(rc); rc.restore();
    mc.save(); mc.strokeStyle = 'rgb(242,242,242)'; mc.lineWidth = lw; drawFn(mc); mc.restore();
  };

  emboss((c) => { c.beginPath(); c.arc(cx, cy, 456, 0, Math.PI * 2); c.stroke(); }, 9.0, '#ccc8be', 238);
  emboss((c) => { c.beginPath(); c.arc(cx, cy, 424, 0, Math.PI * 2); c.stroke(); }, 3.8, '#9f9b93', 208);
  emboss((c) => { c.beginPath(); c.arc(cx, cy, 386, 0, Math.PI * 2); c.stroke(); }, 2.6, '#8d8982', 194);

  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const bx = cx + Math.cos(a) * 440, by = cy + Math.sin(a) * 440;
    ac.fillStyle = '#cfcbc2'; ac.beginPath(); ac.arc(bx, by, 4.6, 0, Math.PI * 2); ac.fill();
    hc.fillStyle = 'rgb(245,245,245)'; hc.beginPath(); hc.arc(bx, by, 5.2, 0, Math.PI * 2); hc.fill();
  }

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const rx = cx + Math.cos(a) * 405, ry = cy + Math.sin(a) * 405;
    const rg = ac.createRadialGradient(rx - 3, ry - 3, 1, rx, ry, 11);
    rg.addColorStop(0, '#f2eee6'); rg.addColorStop(0.55, '#9d988e'); rg.addColorStop(1, '#18181b');
    ac.fillStyle = rg; ac.beginPath(); ac.arc(rx, ry, 10, 0, Math.PI * 2); ac.fill();
    hc.fillStyle = 'rgb(252,252,252)'; hc.beginPath(); hc.arc(rx, ry, 9, 0, Math.PI * 2); hc.fill();
  }

  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((rot) => {
    emboss((c) => {
      c.save(); c.translate(cx, cy); c.rotate(rot);
      [-1, 1].forEach((dir) => {
        c.beginPath();
        c.moveTo(0, -356);
        c.bezierCurveTo(dir * 48, -352, dir * 82, -310, dir * 54, -276);
        c.bezierCurveTo(dir * 32, -252, dir * 10, -280, dir * 28, -296);
        c.moveTo(dir * 52, -334);
        c.quadraticCurveTo(dir * 116, -328, dir * 124, -264);
        c.stroke();
      });
      c.beginPath();
      c.moveTo(0, -372); c.lineTo(10, -354); c.lineTo(0, -336); c.lineTo(-10, -354); c.closePath();
      c.stroke();
      c.restore();
    }, 3.6, '#beb9af', 224);
  });

  emboss((c) => { c.beginPath(); c.arc(cx, cy, 198, 0, Math.PI * 2); c.stroke(); }, 4.6, '#cac5ba', 230);
  emboss((c) => { c.beginPath(); c.arc(cx, cy, 174, 0, Math.PI * 2); c.stroke(); }, 2.2, '#969289', 198);
  emboss((c) => { c.beginPath(); c.arc(cx, cy, 94, 0, Math.PI * 2); c.stroke(); }, 3.2, '#c0bbb1', 222);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const r0 = 98, r1 = isMajor ? 168 : 140;
    emboss((c) => {
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      c.stroke();
    }, isMajor ? 3.4 : 2.0, isMajor ? '#ccc7bc' : '#969289', isMajor ? 228 : 196);
  }

  emboss((c) => {
    c.beginPath();
    c.arc(cx, cy - 16, 44, 0.18 * Math.PI, 0.82 * Math.PI, false);
    c.quadraticCurveTo(cx, cy + 44, cx + 38, cy + 8);
    c.stroke();
    c.beginPath();
    c.moveTo(cx - 48, cy - 12);
    c.quadraticCurveTo(cx, cy - 48, cx + 48, cy - 12);
    c.quadraticCurveTo(cx, cy + 24, cx - 48, cy - 12);
    c.stroke();
    c.beginPath(); c.arc(cx, cy - 12, 13, 0, Math.PI * 2); c.stroke();
  }, 3.6, '#dad5ca', 238);

  [[-264, -140], [264, -140], [-264, 140], [264, 140]].forEach(([ox, oy]) => {
    emboss((c) => {
      const sx = cx + ox, sy = cy + oy;
      c.beginPath();
      c.moveTo(sx, sy - 18); c.lineTo(sx, sy + 18);
      c.moveTo(sx - 18, sy); c.lineTo(sx + 18, sy);
      c.stroke();
    }, 2.4, '#b6b1a7', 214);
  });

  const hd = hc.getImageData(0, 0, W, H).data;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = hd[i * 4] / 255;

  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  const toTex = (cv, isColor) => {
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = aniso;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return {
    map: toTex(alb, true),
    normalMap: toTex(buildNormalFromLum(lum, W, H, 3.4), false),
    roughnessMap: toTex(rgh, false),
    metalnessMap: toTex(mtl, false)
  };
}

function createFallbackMirrorFrameCanvas() {
  const W = 768, H = 1024;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  c.fillStyle = '#000000'; c.fillRect(0, 0, W, H);
  const cx = W * 0.5, cy = H * 0.502, rx = W * 0.39, ry = H * 0.42;

  c.save();
  c.strokeStyle = '#9ea1a6'; c.lineWidth = 64;
  c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#dcdad4'; c.lineWidth = 10;
  c.beginPath(); c.ellipse(cx, cy, rx - 18, ry - 18, 0, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#343538'; c.lineWidth = 8;
  c.beginPath(); c.ellipse(cx, cy, rx + 20, ry + 20, 0, 0, Math.PI * 2); c.stroke();

  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    c.fillStyle = i % 2 ? '#cecbc4' : '#7b7d82';
    c.beginPath(); c.arc(cx + Math.cos(a) * (rx + 18), cy + Math.sin(a) * (ry + 18), 12, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  return cv;
}

function compileMirrorFramePBR(imgSource, renderer) {
  const W = 768, H = 1024;
  const alb = makeCanvas(W, H);
  const ac = alb.getContext('2d', { willReadFrequently: true });
  ac.drawImage(imgSource, 0, 0, W, H);

  const imgData = ac.getImageData(0, 0, W, H);
  const d = imgData.data;

  for (let y = Math.floor(H * 0.82); y < H; y++) {
    for (let x = Math.floor(W * 0.78); x < W; x++) {
      const k = (y * W + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = 0;
    }
  }

  const bg = new Uint8Array(W * H);
  const q = new Int32Array(W * H);
  let head = 0, tail = 0;
  const trySeed = (x, y) => {
    const idx = y * W + x;
    if (bg[idx]) return;
    const k = idx * 4;
    if ((d[k] + d[k + 1] + d[k + 2]) / 765 < 0.085) { bg[idx] = 1; q[tail++] = idx; }
  };
  for (let x = 0; x < W; x++) { trySeed(x, 0); trySeed(x, H - 1); }
  for (let y = 0; y < H; y++) { trySeed(0, y); trySeed(W - 1, y); }

  while (head < tail) {
    const idx = q[head++];
    const x = idx % W, y = (idx / W) | 0;
    const check = (ni) => {
      if (bg[ni]) return;
      const k = ni * 4;
      if ((d[k] + d[k + 1] + d[k + 2]) / 765 < 0.085) { bg[ni] = 1; q[tail++] = ni; }
    };
    if (x > 0) check(idx - 1);
    if (x < W - 1) check(idx + 1);
    if (y > 0) check(idx - W);
    if (y < H - 1) check(idx + W);
  }

  const lum = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;
      const k = idx * 4;
      const L = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
      const ovalR = Math.hypot((u - 0.500) / 0.304, (v - 0.502) / 0.336);

      if (bg[idx]) {
        d[k + 3] = 0;
        lum[idx] = 0;
      } else if (ovalR < 1.0) {
        const rimAlpha = smoothstep(0.955, 1.0, ovalR);
        d[k + 3] = Math.round(rimAlpha * 255);
        lum[idx] = L * rimAlpha;
      } else {
        const cutout = smoothstep(0.035, 0.11, L);
        d[k + 3] = Math.round(cutout * 255);
        lum[idx] = L;
      }
    }
  }
  ac.putImageData(imgData, 0, 0);

  const normCv = buildNormalFromLum(lum, W, H, 3.4);
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const map = new THREE.CanvasTexture(alb);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;

  const normalMap = new THREE.CanvasTexture(normCv);
  normalMap.anisotropy = aniso;
  return { map, normalMap, lum, W, H };
}

/**
 * GENUINE 3D VICTORIAN MONOCLE WITH WRAP-AROUND BACKPLATE CLASP & TASSEL:
 * - Visible in true 3D from front, side, AND 180° backside!
 * - Hinged `backWrapHinge` curls cleanly around the right filigree edge to clamp
 *   onto the engraved backplate once seated (zero clipping during entry/exit!).
 */
function createTrue3DMonocle() {
  const grp = new THREE.Group();
  const R = 0.38;

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xcba65e,
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.85
  });
  const darkGoldMat = new THREE.MeshStandardMaterial({
    color: 0x7c602a,
    metalness: 0.92,
    roughness: 0.32,
    envMapIntensity: 1.5
  });

  // 1. Deep Machined Antique-Brass Gallery Barrel (LatheGeometry, real Z-thickness)
  const barrelProfile = [
    new THREE.Vector2(R - 0.018, -0.052),
    new THREE.Vector2(R + 0.018, -0.054),
    new THREE.Vector2(R + 0.026, -0.034),
    new THREE.Vector2(R + 0.024,  0.000),
    new THREE.Vector2(R + 0.028,  0.032),
    new THREE.Vector2(R + 0.018,  0.052),
    new THREE.Vector2(R - 0.014,  0.048),
    new THREE.Vector2(R - 0.018,  0.022),
    new THREE.Vector2(R - 0.018, -0.052)
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelProfile, 64);
  barrelGeo.rotateX(Math.PI * 0.5);
  grp.add(new THREE.Mesh(barrelGeo, goldMat));

  // Physical 3D knurling ribs around the outer gallery
  const ribGeo = new THREE.BoxGeometry(0.006, 0.008, 0.064);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, darkGoldMat);
    rib.position.set(Math.cos(a) * (R + 0.025), Math.sin(a) * (R + 0.025), 0);
    rib.rotation.z = a;
    grp.add(rib);
  }

  // Sculpted 3D Upper & Lower Eyebrow Gallery Wires
  const makeGalleryWire = (startAng, endAng, zOff) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = lerp(startAng, endAng, t);
      const lift = Math.sin(t * Math.PI) * 0.036;
      pts.push(new THREE.Vector3(Math.cos(a) * (R + 0.022 + lift), Math.sin(a) * (R + 0.022 + lift), zOff - lift * 0.45));
    }
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.006, 8, false), goldMat);
  };
  grp.add(makeGalleryWire(Math.PI * 0.22, Math.PI * 0.78, -0.026));
  grp.add(makeGalleryWire(-Math.PI * 0.74, -Math.PI * 0.28, -0.026));

  // 2. Real 3D Convex Optical Crystal Dome (Pure MeshPhysicalMaterial — Zero 2D PNG!)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf4ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.02,
    metalness: 0.04,
    ior: 1.54,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.6,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const domeR = R / Math.sin(0.42);
  const frontDomeGeo = new THREE.SphereGeometry(domeR, 48, 20, 0, Math.PI * 2, 0, 0.42);
  frontDomeGeo.rotateX(Math.PI * 0.5);
  frontDomeGeo.translate(0, 0, -domeR * Math.cos(0.42) + 0.014);
  grp.add(new THREE.Mesh(frontDomeGeo, glassMat));

  const crystalRim = new THREE.Mesh(
    new THREE.TorusGeometry(R - 0.016, 0.006, 12, 64),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff, transparent: true, opacity: 0.44,
      roughness: 0.05, metalness: 0.10, clearcoat: 1.0, envMapIntensity: 2.4, depthWrite: false
    })
  );
  crystalRim.position.z = 0.020;
  grp.add(crystalRim);

  // 3. Right-Side Swivel Post & Front Chain Span Reaching the Outer Right Filigree Rim
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.056, 14), goldMat);
  post.rotation.z = Math.PI * 0.5;
  post.position.set(R + 0.042, -0.01, 0);
  grp.add(post);

  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0085, 10, 24), goldMat);
  bail.position.set(R + 0.072, -0.01, 0);
  grp.add(bail);

  const linkGeo = new THREE.TorusGeometry(0.020, 0.0056, 8, 16);
  linkGeo.scale(1.45, 0.82, 1.0);

  const addChainAlongCurve = (parent, curve, count) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const link = new THREE.Mesh(linkGeo, i % 2 === 0 ? goldMat : darkGoldMat);
      link.position.copy(pt);
      link.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);
      if (i % 2 === 1) link.rotateX(Math.PI * 0.5);
      parent.add(link);
    }
  };

  // Front span drapes from monocle bail -> right filigree edge at local (1.16, -0.26, 0.01)
  const frontSpan = new THREE.CatmullRomCurve3([
    new THREE.Vector3(R + 0.09, -0.02, 0.00),
    new THREE.Vector3(0.76,     -0.18, 0.02),
    new THREE.Vector3(1.16,     -0.26, 0.01)
  ]);
  addChainAlongCurve(grp, frontSpan, 18);

  // 4. HINGED 3D BACK-WRAP CHAIN, BRASS CLASP & DANGLING TASSEL (Clearly Visible When Turned 180°!)
  //    Pivot sits right outside the right silver filigree edge (local x=1.16, y=-0.26, z=0.01).
  //    Opens outward during entry/exit swing -> smoothly wraps onto engraved backplate when worn!
  const backWrapHinge = new THREE.Group();
  backWrapHinge.position.set(1.16, -0.26, 0.01);
  grp.add(backWrapHinge);

  // Wraps around outer edge (+X -> -Z past solid pewter body -> onto engraved backplate at z_local ≈ -0.45)
  const wrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3( 0.00,  0.00,  0.00),
    new THREE.Vector3( 0.14, -0.02, -0.14),
    new THREE.Vector3( 0.10, -0.04, -0.36),
    new THREE.Vector3(-0.08, -0.05, -0.44),
    new THREE.Vector3(-0.34, -0.06, -0.445)
  ]);
  addChainAlongCurve(backWrapHinge, wrapCurve, 22);

  // Sculpted 3D Antique-Brass Backplate Anchor Clasp (Visible on the Rear Silver Trim!)
  const claspPos = wrapCurve.getPointAt(1);
  const claspGroup = new THREE.Group();
  claspGroup.position.copy(claspPos);

  const claspPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.042), goldMat);
  claspGroup.add(claspPlate);
  const claspStud = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 14), darkGoldMat);
  claspStud.position.z = -0.024;
  claspGroup.add(claspStud);
  backWrapHinge.add(claspGroup);

  // Dangling 3D Gold Chain Tassel & Finial Weight Hanging Down the Backplate!
  const tasselCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(claspPos.x,        claspPos.y - 0.07, claspPos.z - 0.012),
    new THREE.Vector3(claspPos.x + 0.03, claspPos.y - 0.34, claspPos.z - 0.020),
    new THREE.Vector3(claspPos.x - 0.01, claspPos.y - 0.62, claspPos.z - 0.018)
  ]);
  addChainAlongCurve(backWrapHinge, tasselCurve, 14);

  const finialPos = tasselCurve.getPointAt(1);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 1), goldMat);
  finial.scale.set(0.75, 1.55, 0.75);
  finial.position.set(finialPos.x, finialPos.y - 0.04, finialPos.z);
  backWrapHinge.add(finial);

  return { group: grp, backWrapHinge };
}

function buildBalancedStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x08080a);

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

  addPanel(0xfff4e0, 2.7, 10, 3.6, [-1.5, 5.4, 4.8], [0.76, 0.1, 0]);
  addPanel(0xd4d9e4, 2.0, 5.2, 8.6, [6.2, 1.4, 3.8], [0, -1.08, 0]);
  addPanel(0xd8c49e, 1.4, 4.8, 8.0, [-6.4, 1.2, 3.4], [0, 1.12, 0]);
  addPanel(0x282624, 0.8, 8.5, 4.2, [0, -5.2, 3.0], [-1.0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}


export {
  buildNormalFromLum,
  createOrnateMirrorBackPBR,
  createFallbackMirrorFrameCanvas,
  compileMirrorFramePBR,
  createTrue3DMonocle,
  buildBalancedStudioEnv,
};
