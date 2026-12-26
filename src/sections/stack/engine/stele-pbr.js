import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, createRNG, getResolvedFont } from '@/engine/shared/canvas-utils';
import { STACK_PILLARS } from '@/content/stack';
import { MUSHROOM_COLONIES } from './mushrooms';

const THEMES = {
  pale: {
    key: 'pale',
    isPale: false,
    stoneDarken: 0.34,
    stoneGrade: 'rgba(18, 22, 30, 0.50)',
    headerPlaqueTint: 'rgba(10, 12, 17, 0.78)',
    pillarPlaqueTint: 'rgba(10, 12, 17, 0.84)',
    plaqueTint: 'rgba(11, 13, 18, 0.82)',
    plaqueRimTop: 'rgba(232, 202, 138, 0.58)',
    plaqueShadowBot: 'rgba(0, 0, 0, 0.86)',
    subtleRim: 'rgba(255, 240, 200, 0.22)',
    headerText: '#F8E7BE',
    pillarText: '#F2D69A',
    toolText: '#FAF0D8',
    subText: '#D6C296',
    lineColor: 'rgba(222, 190, 120, 0.80)',
    sublineColor: 'rgba(216, 182, 112, 0.54)',
    glowCss: '#FFE196',
    stormGlowCss: '#A8DCFF',
    edgeColor: 0x3f454e,
    shardColor: 0x4f5662,
    roughBase: 204,
    roughHoned: 218,
    roughGroove: 124,
    metalGroove: 118,
    ambientCol: 0xcbd5e4,
    ambientInt: 0.44,
    sunCol: 0xffe8c2,
    sunInt: 1.48,
    keyCol: 0xffecc9,
    keyInt: 16.5,
    envInt: 1.25,
    lightningCol: 0xb8dcff
  },
  obsidian: {
    key: 'obsidian',
    isPale: false,
    stoneDarken: 0.18,
    headerPlaqueTint: 'rgba(24, 27, 34, 0.54)',
    pillarPlaqueTint: 'rgba(28, 31, 38, 0.74)',
    plaqueTint: 'rgba(26, 29, 36, 0.62)',
    plaqueRimTop: 'rgba(220, 194, 134, 0.32)',
    plaqueShadowBot: 'rgba(0, 0, 0, 0.78)',
    subtleRim: 'rgba(0, 0, 0, 0.45)',
    headerText: '#F6E3B8',
    pillarText: '#EED397',
    toolText: '#F4E5C5',
    subText: '#BDA87E',
    lineColor: 'rgba(216, 184, 118, 0.84)',
    sublineColor: 'rgba(204, 173, 108, 0.48)',
    glowCss: '#F8DC96',
    stormGlowCss: '#8ED0FF',
    edgeColor: 0x22252b,
    shardColor: 0x2c3038,
    roughBase: 224,
    roughHoned: 196,
    roughGroove: 112,
    metalGroove: 170,
    ambientCol: 0xc4bcb0,
    ambientInt: 0.32,
    sunCol: 0xffe9c4,
    sunInt: 1.42,
    keyCol: 0xffe4b8,
    keyInt: 17.5,
    envInt: 1.20,
    lightningCol: 0x9ecaff
  }
};

// Rear-face mushroom & moss colony anchors (local slateTurnGroup coords).
// When flipped 180° around Y: local +X = screen LEFT (near broken edge), local -X = screen RIGHT,
// local +Y = UP, local -Z = OUTWARD toward camera.

/* =========================================================================
   2. PROCEDURAL STONE FALLBACKS & SEAMLESS SIDE-WALL TEXTURE
   ========================================================================= */
function createFallbackStoneCanvas(isPale) {
  const w = 1280, h = 720;
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d');
  const rng = createRNG(isPale ? 7721 : 3319);

  const g = c.createRadialGradient(w * 0.5, h * 0.45, 70, w * 0.5, h * 0.5, w * 0.68);
  if (isPale) {
    g.addColorStop(0, '#c6cacd');
    g.addColorStop(0.55, '#a8aeb4');
    g.addColorStop(1, '#7a8088');
  } else {
    g.addColorStop(0, '#262930');
    g.addColorStop(0.55, '#17191e');
    g.addColorStop(1, '#0c0d11');
  }
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < 14000; i++) {
    const x = rng() * w, y = rng() * h, r = 0.8 + rng() * 2.2;
    const bright = rng() > 0.52;
    c.fillStyle = isPale
      ? (bright ? 'rgba(242,245,248,0.16)' : 'rgba(38,44,52,0.20)')
      : (bright ? 'rgba(90,96,110,0.18)' : 'rgba(3,4,6,0.34)');
    c.beginPath();
    c.ellipse(x, y, r, r * (0.55 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  return cv;
}

function createSeamlessEdgeStonePBR(stoneSource, isStelePhoto, theme, renderer) {
  const S = 512;
  const alb = makeCanvas(S, S);
  const ac = alb.getContext('2d', { willReadFrequently: true });

  const sw = stoneSource.naturalWidth || stoneSource.width;
  const sh = stoneSource.naturalHeight || stoneSource.height;
  const sx = isStelePhoto ? sw * 0.14 : sw * 0.12;
  const sy = isStelePhoto ? sh * 0.34 : sh * 0.12;
  const pw = isStelePhoto ? sw * 0.18 : sw * 0.45;
  const ph = isStelePhoto ? sh * 0.38 : sh * 0.45;

  const half = S / 2;
  ac.drawImage(stoneSource, sx, sy, pw, ph, 0, 0, half, half);
  ac.save(); ac.translate(S, 0); ac.scale(-1, 1);
  ac.drawImage(stoneSource, sx, sy, pw, ph, 0, 0, half, half); ac.restore();
  ac.save(); ac.translate(0, S); ac.scale(1, -1);
  ac.drawImage(stoneSource, sx, sy, pw, ph, 0, 0, half, half); ac.restore();
  ac.save(); ac.translate(S, S); ac.scale(-1, -1);
  ac.drawImage(stoneSource, sx, sy, pw, ph, 0, 0, half, half); ac.restore();

  if (theme.stoneDarken > 0) {
    ac.save();
    ac.globalCompositeOperation = 'multiply';
    ac.fillStyle = '#5d6370';
    ac.fillRect(0, 0, S, S);
    ac.restore();
    ac.fillStyle = 'rgba(10, 12, 16, 0.30)';
    ac.fillRect(0, 0, S, S);
  }

  const d = ac.getImageData(0, 0, S, S).data;
  const lum = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const k = i * 4;
    lum[i] = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
  }
  const normCv = buildNormalFromFloatHeight(lum, S, S, 3.2);

  const map = new THREE.CanvasTexture(alb);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.55, 0.55);
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);

  const normalMap = new THREE.CanvasTexture(normCv);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(0.55, 0.55);
  normalMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);

  return { map, normalMap };
}


/* =========================================================================
   4. AUTO-CONTOUR SILHOUETTE EXTRACTOR & 3D SCULPTED STELE GEOMETRIES
   ========================================================================= */
function extractSteleContour(source, isStelePhoto, wWorld, hWorld, numRays = 180) {
  const rads = new Float32Array(numRays);

  if (isStelePhoto) {
    const mw = 320, mh = 180;
    const cv = makeCanvas(mw, mh);
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(source, 0, 0, mw, mh);
    const d = c.getImageData(0, 0, mw, mh).data;

    const solid = new Uint8Array(mw * mh);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const u = x / mw, v = y / mh;
        if (u > 0.90 && v > 0.82) continue;
        const k = (y * mw + x) * 4;
        const lum = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
        if (lum > 0.11) solid[y * mw + x] = 1;
      }
    }

    const main = new Uint8Array(mw * mh);
    const q = new Int32Array(mw * mh);
    let head = 0, tail = 0;
    const startIdx = Math.floor(mh * 0.5) * mw + Math.floor(mw * 0.5);
    if (solid[startIdx]) { main[startIdx] = 1; q[tail++] = startIdx; }
    while (head < tail) {
      const idx = q[head++];
      const x = idx % mw, y = (idx / mw) | 0;
      if (x > 0 && solid[idx - 1] && !main[idx - 1]) { main[idx - 1] = 1; q[tail++] = idx - 1; }
      if (x < mw - 1 && solid[idx + 1] && !main[idx + 1]) { main[idx + 1] = 1; q[tail++] = idx + 1; }
      if (y > 0 && solid[idx - mw] && !main[idx - mw]) { main[idx - mw] = 1; q[tail++] = idx - mw; }
      if (y < mh - 1 && solid[idx + mw] && !main[idx + mw]) { main[idx + mw] = 1; q[tail++] = idx + mw; }
    }

    if (tail > mw * mh * 0.40) {
      const hw = wWorld * 0.5, hh = hWorld * 0.5;
      const maxSteps = 220;

      for (let i = 0; i < numRays; i++) {
        const ang = (i / numRays) * Math.PI * 2;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        let bestS = 0.2;
        for (let st = 1; st <= maxSteps; st++) {
          const frac = st / maxSteps;
          const wx = dx * frac * Math.hypot(hw, hh);
          const wy = dy * frac * Math.hypot(hw, hh);
          const px = Math.round(((wx / wWorld) + 0.5) * (mw - 1));
          const py = Math.round((0.5 - (wy / hWorld)) * (mh - 1));
          if (px < 0 || px >= mw || py < 0 || py >= mh) break;
          if (main[py * mw + px]) bestS = Math.hypot(wx, wy);
        }
        rads[i] = bestS * 0.992;
      }

      const smooth = new Float32Array(numRays);
      for (let i = 0; i < numRays; i++) {
        const im = (i - 1 + numRays) % numRays;
        const ip = (i + 1) % numRays;
        smooth[i] = rads[im] * 0.22 + rads[i] * 0.56 + rads[ip] * 0.22;
      }
      return smooth;
    }
  }

  const hw = wWorld * 0.5, hh = hWorld * 0.5;
  for (let i = 0; i < numRays; i++) {
    const ang = (i / numRays) * Math.PI * 2;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const rx = Math.abs(dx) > 1e-5 ? hw / Math.abs(dx) : 1e6;
    const ry = Math.abs(dy) > 1e-5 ? hh / Math.abs(dy) : 1e6;
    let r = Math.min(rx, ry);
    const nx = (dx * r) / hw, ny = (dy * r) / hh;

    if (nx > 0 && ny < 0) {
      const jag = Math.sin(ang * 24) * 0.032 + Math.cos(ang * 39) * 0.018;
      const d = nx - ny;
      if (d > 1.38 + jag) r *= (1.38 + jag) / d;
    } else {
      r *= 0.985 + Math.sin(ang * 13) * 0.008 + Math.cos(ang * 27) * 0.004;
    }
    rads[i] = r;
  }
  return rads;
}

function sampleContourXY(contourRads, nx, ny) {
  const scale = Math.max(Math.abs(nx), Math.abs(ny));
  if (scale < 1e-6) return [0, 0];
  let ang = Math.atan2(ny, nx);
  if (ang < 0) ang += Math.PI * 2;
  const n = contourRads.length;
  const f = (ang / (Math.PI * 2)) * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const r = lerp(contourRads[i0], contourRads[i1], f - Math.floor(f));
  return [Math.cos(ang) * r * scale, Math.sin(ang) * r * scale];
}

function createSculptedSteleGeometries(w, h, depth, contourRads, dispHeight, texW, texH, dispScale) {
  const segX = 84;
  const segY = 52;

  const frontGeo = new THREE.PlaneGeometry(w, h, segX, segY);
  const pos = frontGeo.attributes.position;
  const uv = frontGeo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const ix = i % (segX + 1);
    const iy = Math.floor(i / (segX + 1));
    const u = ix / segX;
    const v = 1 - iy / segY;
    const [x, y] = sampleContourXY(contourRads, u * 2 - 1, v * 2 - 1);

    const trueU = clamp((x + w * 0.5) / w, 0, 1);
    const trueV = clamp((y + h * 0.5) / h, 0, 1);
    uv.setXY(i, trueU, trueV);

    const tx = clamp(Math.round(trueU * (texW - 1)), 0, texW - 1);
    const ty = clamp(Math.round((1 - trueV) * (texH - 1)), 0, texH - 1);

    const edgeDist = Math.min(u, 1 - u, v, 1 - v);
    const edgeSeal = smoothstep(0.0, 0.020, edgeDist);
    const zRelief = dispHeight[ty * texW + tx] * dispScale * edgeSeal;

    pos.setXYZ(i, x, y, zRelief);
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  frontGeo.computeVertexNormals();

  const bSegX = 96, bSegY = 58;
  const backGeo = new THREE.PlaneGeometry(w, h, bSegX, bSegY);
  const bPos = backGeo.attributes.position;
  const bUv = backGeo.attributes.uv;
  for (let i = 0; i < bPos.count; i++) {
    const ix = i % (bSegX + 1);
    const iy = Math.floor(i / (bSegX + 1));
    const nx = (ix / bSegX) * 2 - 1;
    const ny = (1 - iy / bSegY) * 2 - 1;
    const [wx, wy] = sampleContourXY(contourRads, -nx, ny);
    const lx = -wx;
    const ly = wy;
    bPos.setXYZ(i, lx, ly, 0);
    bUv.setXY(i, clamp((lx + w * 0.5) / w, 0, 1), clamp((ly + h * 0.5) / h, 0, 1));
  }
  bPos.needsUpdate = true;
  bUv.needsUpdate = true;
  backGeo.computeVertexNormals();

  const bodyShape = new THREE.Shape();
  for (let i = 0; i < contourRads.length; i++) {
    const ang = (i / contourRads.length) * Math.PI * 2;
    const x = Math.cos(ang) * contourRads[i];
    const y = Math.sin(ang) * contourRads[i];
    if (i === 0) bodyShape.moveTo(x, y); else bodyShape.lineTo(x, y);
  }
  bodyShape.closePath();

  const bevelT = 0.036;
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: 0.022,
    bevelSegments: 2
  });
  bodyGeo.translate(0, 0, -depth * 0.5);

  const ePos = bodyGeo.attributes.position;
  for (let i = 0; i < ePos.count; i++) {
    const ez = ePos.getZ(i);
    if (Math.abs(ez) < depth * 0.44) {
      const ex = ePos.getX(i), ey = ePos.getY(i);
      const rough = Math.sin(ex * 9.0 + ez * 14.0) * 0.015 + Math.cos(ey * 11.0 - ez * 12.0) * 0.013;
      ePos.setXY(i, ex + Math.sign(ex) * rough, ey + Math.sign(ey) * rough);
    }
  }
  ePos.needsUpdate = true;
  bodyGeo.computeVertexNormals();

  return { frontGeo, backGeo, bodyGeo, zFace: depth * 0.5 + bevelT + 0.004 };
}

/* =========================================================================
   5. HIGH-RES 2560x1440 PBR COMPILER (RAZOR-SHARP, EYE-FRIENDLY CARVED TEXT)
   ========================================================================= */
function boxBlurFloat(src, w, h, radius) {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const win = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -radius; k <= radius; k++) acc += src[row + clamp(k, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / win;
      acc += src[row + clamp(x + radius + 1, 0, w - 1)] - src[row + clamp(x - radius, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -radius; k <= radius; k++) acc += tmp[clamp(k, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = acc / win;
      acc += tmp[clamp(y + radius + 1, 0, h - 1) * w + x] - tmp[clamp(y - radius, 0, h - 1) * w + x];
    }
  }
  return dst;
}

function buildNormalFromFloatHeight(arr, w, h, strength = 2.8) {
  const normCv = makeCanvas(w, h);
  const nc = normCv.getContext('2d');
  const normImg = nc.createImageData(w, h);
  const nd = normImg.data;

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0, yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0, xp = x < w - 1 ? x + 1 : w - 1;
      const tl = arr[ym * w + xm], t = arr[ym * w + x], tr = arr[ym * w + xp];
      const l  = arr[y * w + xm],                       r  = arr[y * w + xp];
      const bl = arr[yp * w + xm], b = arr[yp * w + x], br = arr[yp * w + xp];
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

function drawTrackedText(ctx, text, cx, cy, tracking, maxWidth = 0) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  let tr = tracking;
  let totalW = widths.reduce((a, b) => a + b, 0) + tr * (chars.length - 1);

  ctx.save();
  let scaleX = 1;
  if (maxWidth > 0 && totalW > maxWidth) {
    tr = Math.max(0.5, tr * (maxWidth / totalW));
    totalW = widths.reduce((a, b) => a + b, 0) + tr * (chars.length - 1);
    if (totalW > maxWidth) scaleX = maxWidth / totalW;
  }

  ctx.translate(cx, cy);
  if (scaleX < 1) ctx.scale(scaleX, 1);
  let x = -totalW / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, x, 0);
    x += widths[idx] + tr;
  });
  ctx.restore();
}

function drawTyrantEmblem(ctx, cx, cy, scale, filled = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const commit = () => { if (filled) ctx.fill(); ctx.stroke(); };

  ctx.beginPath(); ctx.arc(0, 1, 18.5, 0, Math.PI * 2); ctx.stroke();
  [-52, 0, 52, 128, 180, 232].forEach((deg) => {
    const a = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 18.5, 1 + Math.sin(a) * 18.5);
    ctx.lineTo(Math.cos(a) * 26.5, 1 + Math.sin(a) * 26.5);
    ctx.stroke();
  });

  ctx.beginPath();
  ctx.moveTo(-11.5, -5.5); ctx.lineTo(11.5, -5.5);
  ctx.moveTo(0, -5.5); ctx.lineTo(0, 38);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-22, 16);
  ctx.quadraticCurveTo(-18, 30, 0, 39);
  ctx.quadraticCurveTo(18, 30, 22, 16);
  ctx.lineTo(14, 23);
  ctx.quadraticCurveTo(8, 28, 0, 31);
  ctx.quadraticCurveTo(-8, 28, -14, 23);
  ctx.closePath();
  commit();

  ctx.beginPath();
  ctx.moveTo(0, -39); ctx.lineTo(8, -22); ctx.lineTo(0, -13); ctx.lineTo(-8, -22);
  ctx.closePath(); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(6.5, -5.5); ctx.lineTo(-6.5, -5.5);
  ctx.closePath(); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -31); ctx.lineTo(3, -22); ctx.lineTo(0, -17); ctx.lineTo(-3, -22);
  ctx.closePath(); commit();

  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 7, -34);
    ctx.quadraticCurveTo(dir * 24, -33, dir * 22, -16);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dir * 38, -27);
    ctx.lineTo(dir * 26, -6);
    ctx.lineTo(dir * 32, -7);
    ctx.lineTo(dir * 21, 5);
    ctx.lineTo(dir * 25, -13);
    ctx.closePath(); commit();

    ctx.beginPath();
    ctx.moveTo(dir * 42, -2);
    ctx.quadraticCurveTo(dir * 34, 26, dir * 10, 37);
    ctx.quadraticCurveTo(dir * 24, 22, dir * 32, 4);
    ctx.closePath(); commit();
  });

  ctx.restore();
}

function toTexture(cv, renderer, isColor) {
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Super-Sampled 2560×1440 Front Carved Slab Compiler:
 * Eliminates double-vision text blur by removing noisy triple-offset halos and dialing
 * normal-map embossing on small text down to a delicate, crisp micro-incision!
 */
function compileSteleFrontPBR(stoneSource, isStelePhoto, theme, renderer) {
  const W = 2048, H = 1152;
  const K = W / 1920; // True super-sampled Retina sharpness!
  const alb = makeCanvas(W, H), macroCv = makeCanvas(W, H), chiselCv = makeCanvas(W, H);
  const rgh = makeCanvas(W, H), mtl = makeCanvas(W, H), ems = makeCanvas(W, H);

  const ac = alb.getContext('2d', { willReadFrequently: true });
  const mcH = macroCv.getContext('2d', { willReadFrequently: true });
  const cc = chiselCv.getContext('2d', { willReadFrequently: true });
  const rc = rgh.getContext('2d'), mtc = mtl.getContext('2d'), ec = ems.getContext('2d');

  if (isStelePhoto) {
    ac.drawImage(stoneSource, 0, 0, W, H);
  } else {
    const sw0 = stoneSource.naturalWidth || stoneSource.width;
    const sh0 = stoneSource.naturalHeight || stoneSource.height;
    const sx = Math.round(sw0 * 0.065), sy = Math.round(sh0 * 0.065);
    ac.drawImage(stoneSource, sx, sy, Math.max(16, sw0 - sx * 2), Math.max(16, sh0 - sy * 2), 0, 0, W, H);
  }

  if (theme.stoneDarken > 0) {
    // Balanced wet-basalt multiply grade so Column III reads just as crisply as Columns I & II!
    ac.save();
    ac.globalCompositeOperation = 'multiply';
    const stoneG = ac.createLinearGradient(0, 0, W, H);
    stoneG.addColorStop(0, '#7c8494');
    stoneG.addColorStop(0.5, '#6b7280');
    stoneG.addColorStop(1, '#5e6573');
    ac.fillStyle = stoneG;
    ac.fillRect(0, 0, W, H);
    ac.restore();

    ac.fillStyle = `rgba(10, 12, 17, ${(theme.stoneDarken * 0.50).toFixed(3)})`;
    ac.fillRect(0, 0, W, H);

    // Subtle burnished antique-gold patina trace across the top fluted rim & crevices
    const rimG = ac.createRadialGradient(W * 0.5, H * 0.08, 40, W * 0.5, H * 0.25, W * 0.62);
    rimG.addColorStop(0, 'rgba(218, 178, 108, 0.14)');
    rimG.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ac.fillStyle = rimG;
    ac.fillRect(0, 0, W, H);
  }

  const rawImg = ac.getImageData(0, 0, W, H);
  const rawData = rawImg.data;
  const stoneLum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const k = i * 4;
    stoneLum[i] = (0.299 * rawData[k] + 0.587 * rawData[k + 1] + 0.114 * rawData[k + 2]) / 255;
  }

  mcH.fillStyle = 'rgb(225,225,225)'; mcH.fillRect(0, 0, W, H);
  cc.fillStyle = 'rgb(128,128,128)'; cc.fillRect(0, 0, W, H);
  rc.fillStyle = `rgb(${theme.roughBase},${theme.roughBase},${theme.roughBase})`; rc.fillRect(0, 0, W, H);
  mtc.fillStyle = 'rgb(10,10,10)'; mtc.fillRect(0, 0, W, H);

  const hdrX = W * 0.118, hdrY = H * 0.114, hdrW = W * 0.764, hdrH = H * 0.118;
  mcH.fillStyle = 'rgb(108,108,108)';
  mcH.fillRect(hdrX, hdrY, hdrW, hdrH);

  ac.fillStyle = theme.headerPlaqueTint;
  ac.fillRect(hdrX + 14, hdrY + 10, hdrW - 28, hdrH - 20);
  // Crisp burnished antique-gold double inlay framing the carved header
  ac.save();
  ac.strokeStyle = theme.lineColor;
  ac.lineWidth = 2.2;
  ac.strokeRect(hdrX + 12, hdrY + 8, hdrW - 24, hdrH - 16);
  ac.strokeStyle = theme.sublineColor;
  ac.lineWidth = 1.2;
  ac.strokeRect(hdrX + 18, hdrY + 14, hdrW - 36, hdrH - 28);
  ac.restore();
  mtc.save();
  mtc.strokeStyle = 'rgb(232,232,232)';
  mtc.lineWidth = 3.2;
  mtc.strokeRect(hdrX + 12, hdrY + 8, hdrW - 24, hdrH - 16);
  mtc.restore();
  rc.save();
  rc.strokeStyle = 'rgb(62,62,62)';
  rc.lineWidth = 3.2;
  rc.strokeRect(hdrX + 12, hdrY + 8, hdrW - 24, hdrH - 16);
  rc.restore();
  if (!isStelePhoto) {
    ac.strokeStyle = theme.lineColor;
    ac.lineWidth = 3.0;
    ac.strokeRect(hdrX, hdrY, hdrW, hdrH);
  }

  const bays = [
    { x: W * 0.116, w: W * 0.232 },
    { x: W * 0.384, w: W * 0.232 },
    { x: W * 0.652, w: W * 0.224 }
  ];
  const bayY = H * 0.282;
  const bayH = H * 0.514;

  /**
   * Razor-Sharp Carved Text:
   * - Single clean pass in albedo (plus optional 1px hairline sunlit bottom lip on big headers ONLY)
   * - Subtle micro-incision into chisel heightfield (NO jagged double-vision emboss!)
   */
  const chiselText = (text, font, cx, cy, tracking, color, isDisplay = false, maxW = 0) => {
    // Subtle single-pass micro-incision into heightfield (prevents blurry normal ringing!)
    cc.save();
    cc.font = font;
    cc.fillStyle = isDisplay ? 'rgb(88,88,88)' : 'rgb(106,106,106)';
    drawTrackedText(cc, text, cx, cy, tracking, maxW);
    cc.restore();

    ac.save();
    ac.font = font;
    if (isDisplay) {
      // Hairline 1px sunlit lower edge ONLY on large display lettering
      ac.fillStyle = theme.subtleRim;
      drawTrackedText(ac, text, cx + 1.0, cy + 1.3, tracking, maxW);
    }
    ac.fillStyle = color;
    drawTrackedText(ac, text, cx, cy, tracking, maxW);
    ac.restore();

    rc.save(); rc.font = font; rc.fillStyle = `rgb(${theme.roughGroove},${theme.roughGroove},${theme.roughGroove})`;
    drawTrackedText(rc, text, cx, cy, tracking, maxW); rc.restore();
    mtc.save(); mtc.font = font; mtc.fillStyle = `rgb(${theme.metalGroove},${theme.metalGroove},${theme.metalGroove})`;
    drawTrackedText(mtc, text, cx, cy, tracking, maxW); mtc.restore();
  };

  const chiselLine = (drawFn, lw = 2.4, color = theme.sublineColor) => {
    cc.save();
    cc.lineCap = 'round'; cc.lineJoin = 'round';
    cc.strokeStyle = 'rgb(74,74,74)'; cc.lineWidth = lw + 1.2; drawFn(cc);
    cc.restore();

    ac.save();
    ac.lineCap = 'round'; ac.lineJoin = 'round';
    ac.strokeStyle = color; ac.lineWidth = lw; drawFn(ac);
    ac.restore();
  };

  const paintHonedSlab = (x, y, w, h, fillCss, heightByte) => {
    mcH.fillStyle = `rgb(${heightByte},${heightByte},${heightByte})`;
    mcH.fillRect(x, y, w, h);

    rc.fillStyle = `rgb(${theme.roughHoned},${theme.roughHoned},${theme.roughHoned})`;
    rc.fillRect(x, y, w, h);

    ac.save();
    ac.shadowColor = theme.plaqueShadowBot;
    ac.shadowBlur = 18;
    ac.shadowOffsetX = 4;
    ac.shadowOffsetY = 6;
    ac.fillStyle = fillCss;
    ac.fillRect(x, y, w, h);
    ac.restore();

    ac.fillStyle = theme.plaqueRimTop;
    ac.fillRect(x, y, w, 3.0);
    ac.fillRect(x, y, 3.0, h);
    ac.fillStyle = theme.plaqueShadowBot;
    ac.fillRect(x, y + h - 3.6, w, 3.6);
    ac.fillRect(x + w - 3.6, y, 3.6, h);
  };

  chiselText('TOOLS & STACK', `700 ${Math.round(62 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`, W * 0.5, H * 0.153, 18 * K, theme.headerText, true, hdrW - 96);
  chiselText('CARVED INSTRUMENTS OF BACKEND & AI SYSTEMS', `600 ${Math.round(20 * K)}px ${getResolvedFont('--font-dm-sans', '"DM Sans", sans-serif')}`, W * 0.5, H * 0.205, 5.2 * K, theme.subText, false, hdrW - 96);

  const hitZones = [];
  const honedRects = [{ x: hdrX, y: hdrY, w: hdrW, h: hdrH }];

  STACK_PILLARS.forEach((pillar, pIdx) => {
    const bay = bays[pIdx];
    const cx = bay.x + bay.w * 0.5;

    mcH.fillStyle = 'rgb(62,62,62)';
    mcH.fillRect(bay.x, bayY, bay.w, bayH);

    if (!isStelePhoto) {
      ac.fillStyle = theme.isPale ? 'rgba(18,24,32,0.22)' : 'rgba(2,3,5,0.44)';
      ac.fillRect(bay.x, bayY, bay.w, bayH);
      ac.strokeStyle = theme.lineColor;
      ac.lineWidth = 2.6;
      ac.strokeRect(bay.x, bayY, bay.w, bayH);
    }

    const pHeadW = bay.w - 30 * K;
    const pHeadH = 76 * K;
    const pHeadX = cx - pHeadW * 0.5;
    const pHeadY = bayY + 22 * K;
    paintHonedSlab(pHeadX, pHeadY, pHeadW, pHeadH, theme.pillarPlaqueTint, 154);
    honedRects.push({ x: pHeadX, y: pHeadY, w: pHeadW, h: pHeadH });

    chiselText(`${pillar.roman} · ${pillar.title}`, `700 ${Math.round(24 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`, cx, pHeadY + 26 * K, 2.0 * K, theme.pillarText, true, pHeadW - 40);
    chiselText(pillar.subtitle.toUpperCase(), `600 ${Math.round(15.5 * K)}px ${getResolvedFont('--font-dm-sans', '"DM Sans", sans-serif')}`, cx, pHeadY + 56 * K, 2.6 * K, theme.subText, false, pHeadW - 40);

    const plaqueW = bay.w - 32 * K;
    const plaqueH = 84 * K;
    const rowStart = bayY + 116 * K;
    const rowStep = 104 * K;

    pillar.tools.forEach((tool, tIdx) => {
      const px = cx - plaqueW * 0.5;
      const py = rowStart + tIdx * rowStep;
      const cy = py + plaqueH * 0.5;

      paintHonedSlab(px, py, plaqueW, plaqueH, theme.plaqueTint, 138);
      honedRects.push({ x: px, y: py, w: plaqueW, h: plaqueH });

      chiselLine((c) => {
        const pad = 10 * K, arm = 16 * K;
        c.beginPath();
        c.moveTo(px + arm, py + pad); c.lineTo(px + pad, py + pad); c.lineTo(px + pad, py + arm);
        c.moveTo(px + plaqueW - arm, py + pad); c.lineTo(px + plaqueW - pad, py + pad); c.lineTo(px + plaqueW - pad, py + arm);
        c.moveTo(px + arm, py + plaqueH - pad); c.lineTo(px + pad, py + plaqueH - pad); c.lineTo(px + pad, py + plaqueH - arm);
        c.moveTo(px + plaqueW - arm, py + plaqueH - pad); c.lineTo(px + plaqueW - pad, py + plaqueH - pad); c.lineTo(px + plaqueW - pad, py + plaqueH - arm);
        c.stroke();
      }, 1.6, theme.sublineColor);

      chiselText(tool.name.toUpperCase(), `700 ${Math.round(30 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`, cx, cy - 10 * K, 2.2 * K, theme.toolText, true, plaqueW - 40);
      chiselText(tool.code, `600 ${Math.round(16 * K)}px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`, cx, cy + 23 * K, 2.2 * K, theme.subText, false, plaqueW - 40);

      hitZones.push({
        type: 'tool',
        tool,
        pillarTitle: `${pillar.roman} · ${pillar.title}`,
        cx, cy, bx: px, by: py, boxW: plaqueW, boxH: plaqueH,
        uMin: px / W,
        uMax: (px + plaqueW) / W,
        vMin: 1 - (py + plaqueH) / H,
        vMax: 1 - py / H
      });
    });
  });

  const tyrX = W * 0.50;
  const tyrY = H * 0.896;
  const tyrRad = H * 0.058;

  if (!isStelePhoto) {
    chiselLine((c) => {
      c.beginPath();
      c.moveTo(W * 0.14, tyrY); c.lineTo(tyrX - 80 * K, tyrY);
      c.moveTo(tyrX + 80 * K, tyrY); c.lineTo(W * 0.70, tyrY);
      c.stroke();
    }, 2.2, theme.sublineColor);
    chiselLine((c) => drawTyrantEmblem(c, tyrX, tyrY, 1.18 * K, false), 2.8, theme.headerText);
  }

  hitZones.push({
    type: 'tyrant',
    cx: tyrX, cy: tyrY, rad: tyrRad,
    uMin: (tyrX - tyrRad) / W,
    uMax: (tyrX + tyrRad) / W,
    vMin: 1 - (tyrY + tyrRad) / H,
    vMax: 1 - (tyrY - tyrRad) / H
  });

  const macroRawData = mcH.getImageData(0, 0, W, H).data;
  const chiselRawData = cc.getImageData(0, 0, W, H).data;

  // Attenuate raw stone normal noise inside honed text plaques to ~16% so typography reads crystal-clear!
  const honedMaskCv = makeCanvas(W, H);
  const hmc = honedMaskCv.getContext('2d', { willReadFrequently: true });
  hmc.fillStyle = '#ffffff';
  hmc.fillRect(0, 0, W, H);
  hmc.fillStyle = '#2a2a2a';
  for (const hr of honedRects) hmc.fillRect(hr.x + 5, hr.y + 5, hr.w - 10, hr.h - 10);
  const honedMaskData = hmc.getImageData(0, 0, W, H).data;

  const combinedHeight = new Float32Array(W * H);
  const macroOnlyFloat = new Float32Array(W * H);

  for (let i = 0; i < W * H; i++) {
    const k = i * 4;
    const mH = macroRawData[k] / 255;
    const cH = (chiselRawData[k] - 128) / 255;
    const grainWeight = honedMaskData[k] / 255;
    const rawGrain = (stoneLum[i] - 0.5) * 0.54 * grainWeight;

    macroOnlyFloat[i] = clamp(mH * 0.80 + stoneLum[i] * 0.20, 0.02, 1.0);
    // Gentle 0.36 chisel height weight keeps text crisp & readable without vibrating normal halos!
    combinedHeight[i] = clamp(mH * 0.48 + rawGrain + cH * 0.36, 0, 1);
  }

  // Downsample macro heightfield for fast smooth 3D vertex displacement (640x360)
  const dW = 640, dH = 360;
  const dispSmall = new Float32Array(dW * dH);
  for (let y = 0; y < dH; y++) {
    const sy = Math.min(H - 1, Math.round((y / (dH - 1)) * (H - 1)));
    for (let x = 0; x < dW; x++) {
      const sx = Math.min(W - 1, Math.round((x / (dW - 1)) * (W - 1)));
      dispSmall[y * dW + x] = macroOnlyFloat[sy * W + sx];
    }
  }
  macroCv.width = macroCv.height = 0; chiselCv.width = chiselCv.height = 0; honedMaskCv.width = honedMaskCv.height = 0;
  const dispHeight = boxBlurFloat(boxBlurFloat(dispSmall, dW, dH, 3), dW, dH, 2);
  const normCv = buildNormalFromFloatHeight(combinedHeight, W, H, 2.9);

  const EW = W >> 1, EH = H >> 1;
  ems.width = EW; ems.height = EH;
  const ecLow = ems.getContext('2d');

  // Pre-bake static all-rune lightning glow ONCE at build time (zero redraws during lightning!)
  const stormGlowCv = makeCanvas(EW, EH);
  const sgc = stormGlowCv.getContext('2d');
  sgc.save();
  sgc.scale(0.5, 0.5);
  sgc.strokeStyle = theme.stormGlowCss;
  sgc.fillStyle = theme.stormGlowCss;
  sgc.shadowColor = theme.stormGlowCss;
  sgc.shadowBlur = 14;
  sgc.lineWidth = 3.2;
  sgc.font = `700 ${Math.round(62 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  drawTrackedText(sgc, 'TOOLS & STACK', W * 0.5, H * 0.155, 18 * K, hdrW - 96);
  for (const hz of hitZones) {
    if (hz.type === 'tool') {
      sgc.font = `700 ${Math.round(30 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
      drawTrackedText(sgc, hz.tool.name.toUpperCase(), hz.cx, hz.cy - 10 * K, 2.2 * K, hz.boxW - 40);
    } else {
      drawTyrantEmblem(sgc, hz.cx, hz.cy, 1.18 * K, true);
    }
  }
  sgc.restore();

  const stormGlowTex = renderer ? new THREE.CanvasTexture(stormGlowCv) : null;
  if (stormGlowTex) {
    stormGlowTex.colorSpace = THREE.SRGBColorSpace;
    stormGlowTex.generateMipmaps = false;
    stormGlowTex.minFilter = THREE.LinearFilter;
  }

  const emissiveTex = renderer ? new THREE.CanvasTexture(ems) : null;
  if (emissiveTex) {
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.generateMipmaps = false;
    emissiveTex.minFilter = THREE.LinearFilter;
  }

  let lastGlowSignature = '';
  function paintEmissive(activeToolId, tyrantHovered) {
    const sig = `${activeToolId || ''}|${tyrantHovered ? 1 : 0}`;
    if (sig === lastGlowSignature) return;
    lastGlowSignature = sig;

    ecLow.fillStyle = '#000000';
    ecLow.fillRect(0, 0, EW, EH);

    ecLow.save();
    ecLow.scale(0.5, 0.5);

    // Subtle steady satin gold-leaf inlay luminance so EVERY column & subtitle reads clearly
    // even inside dark storm shadow without blowing out highlights!
    ecLow.shadowBlur = 0;
    ecLow.fillStyle = 'rgba(248, 224, 168, 0.34)';
    ecLow.font = `700 ${Math.round(62 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
    drawTrackedText(ecLow, 'TOOLS & STACK', W * 0.5, H * 0.153, 18 * K, hdrW - 96);
    ecLow.fillStyle = 'rgba(220, 198, 152, 0.30)';
    ecLow.font = `600 ${Math.round(20 * K)}px ${getResolvedFont('--font-dm-sans', '"DM Sans", sans-serif')}`;
    drawTrackedText(ecLow, 'CARVED INSTRUMENTS OF BACKEND & AI SYSTEMS', W * 0.5, H * 0.205, 5.2 * K, hdrW - 96);

    STACK_PILLARS.forEach((pillar, pIdx) => {
      const bay = bays[pIdx];
      const cx = bay.x + bay.w * 0.5;
      const pHeadW = bay.w - 30 * K;
      const pHeadY = bayY + 22 * K;
      ecLow.fillStyle = 'rgba(240, 212, 154, 0.32)';
      ecLow.font = `700 ${Math.round(24 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
      drawTrackedText(ecLow, `${pillar.roman} · ${pillar.title}`, cx, pHeadY + 26 * K, 2.0 * K, pHeadW - 40);
      ecLow.fillStyle = 'rgba(218, 196, 150, 0.28)';
      ecLow.font = `600 ${Math.round(15.5 * K)}px ${getResolvedFont('--font-dm-sans', '"DM Sans", sans-serif')}`;
      drawTrackedText(ecLow, pillar.subtitle.toUpperCase(), cx, pHeadY + 56 * K, 2.6 * K, pHeadW - 40);
    });

    for (const hz of hitZones) {
      if (hz.type === 'tool') {
        ecLow.fillStyle = 'rgba(248, 232, 192, 0.36)';
        ecLow.font = `700 ${Math.round(30 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
        drawTrackedText(ecLow, hz.tool.name.toUpperCase(), hz.cx, hz.cy - 10 * K, 2.2 * K, hz.boxW - 40);
        ecLow.fillStyle = 'rgba(218, 198, 152, 0.30)';
        ecLow.font = `600 ${Math.round(16 * K)}px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
        drawTrackedText(ecLow, hz.tool.code, hz.cx, hz.cy + 23 * K, 2.2 * K, hz.boxW - 40);
      }
    }

    if (activeToolId) {
      const hz = hitZones.find((z) => z.type === 'tool' && z.tool.id === activeToolId);
      if (hz) {
        const col = theme.glowCss;
        ecLow.strokeStyle = col;
        ecLow.fillStyle = col;
        ecLow.shadowColor = col;
        ecLow.shadowBlur = 16;
        ecLow.lineWidth = 3.8;
        ecLow.strokeRect(hz.bx + 4, hz.by + 4, hz.boxW - 8, hz.boxH - 8);
        ecLow.font = `700 ${Math.round(30 * K)}px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
        drawTrackedText(ecLow, hz.tool.name.toUpperCase(), hz.cx, hz.cy - 10 * K, 2.2 * K, hz.boxW - 40);
        ecLow.shadowBlur = 6;
        ecLow.font = `600 ${Math.round(16 * K)}px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
        drawTrackedText(ecLow, hz.tool.code, hz.cx, hz.cy + 23 * K, 2.2 * K, hz.boxW - 40);
      }
    }

    if (tyrantHovered) {
      ecLow.strokeStyle = theme.stormGlowCss;
      ecLow.fillStyle = theme.stormGlowCss;
      ecLow.shadowColor = theme.stormGlowCss;
      ecLow.shadowBlur = 18;
      ecLow.lineWidth = 3.4;
      drawTyrantEmblem(ecLow, tyrX, tyrY, 1.18 * K, true);
    }

    ecLow.restore();

    if (emissiveTex) emissiveTex.needsUpdate = true;
  }

  paintEmissive(null, false);

  if (!renderer) return { albedoCanvas: alb, hitZones, paintEmissive };

  return {
    albedoCanvas: alb,
    W: dW, H: dH,
    dispHeight,
    map: toTexture(alb, renderer, true),
    normalMap: toTexture(normCv, renderer, false),
    roughnessMap: toTexture(rgh, renderer, false),
    metalnessMap: toTexture(mtl, renderer, false),
    emissiveMap: emissiveTex,
    stormGlowTex,
    hitZones,
    paintEmissive
  };
}

/** Organic Weathered Rear Stone Face (ZERO Spider Lines / ZERO Marker Cracks — Soft Moss & Damp Stone Staining Only!) */
function compileSteleBackPBR(stoneSource, isStelePhoto, theme, wWorld, hWorld, renderer) {
  const W = 1024, H = 576;
  const alb = makeCanvas(W, H), hgt = makeCanvas(W, H);
  const ac = alb.getContext('2d'), hc = hgt.getContext('2d', { willReadFrequently: true });
  const rng = createRNG(5521);

  const sw = stoneSource.naturalWidth || stoneSource.width;
  const sh = stoneSource.naturalHeight || stoneSource.height;

  if (isStelePhoto) {
    ac.drawImage(stoneSource, sw * 0.13, sh * 0.31, sw * 0.20, sh * 0.46, 0, 0, W, H);
    ac.save();
    ac.globalAlpha = 0.48;
    ac.drawImage(stoneSource, sw * 0.40, sh * 0.30, sw * 0.20, sh * 0.47, 0, 0, W, H);
    ac.restore();
  } else {
    ac.drawImage(stoneSource, sw * 0.08, sh * 0.08, sw * 0.84, sh * 0.84, 0, 0, W, H);
  }

  if (theme.stoneDarken > 0) {
    ac.save();
    ac.globalCompositeOperation = 'multiply';
    ac.fillStyle = '#5f6572';
    ac.fillRect(0, 0, W, H);
    ac.restore();
    ac.fillStyle = 'rgba(10, 12, 16, 0.34)';
    ac.fillRect(0, 0, W, H);
  }

  const vig = ac.createRadialGradient(W * 0.48, H * 0.48, W * 0.22, W * 0.5, H * 0.5, W * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.75, 'rgba(0,0,0,0.16)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ac.fillStyle = vig;
  ac.fillRect(0, 0, W, H);

  hc.fillStyle = 'rgb(142,142,142)'; hc.fillRect(0, 0, W, H);
  hc.save(); hc.globalAlpha = 0.58; hc.drawImage(alb, 0, 0); hc.restore();

  // Natural damp limestone weathering + mottled velvet moss patches directly beneath each 3D mushroom colony!
  MUSHROOM_COLONIES.forEach((cl) => {
    const cx = (0.5 - cl.x / wWorld) * W;
    const cy = (0.5 - cl.y / hWorld) * H;
    const rad = 165 * cl.scale;

    // Soft damp water-seepage ring on stone
    const dampG = ac.createRadialGradient(cx, cy + 12, 14, cx, cy + 8, rad);
    dampG.addColorStop(0, 'rgba(22, 30, 18, 0.58)');
    dampG.addColorStop(0.45, 'rgba(38, 49, 28, 0.34)');
    dampG.addColorStop(0.78, 'rgba(46, 54, 34, 0.12)');
    dampG.addColorStop(1, 'rgba(30, 38, 22, 0)');
    ac.fillStyle = dampG;
    ac.beginPath(); ac.arc(cx, cy + 8, rad, 0, Math.PI * 2); ac.fill();

    // Granular organic moss & lichen dapple creeping around the roots (NO lines!)
    for (let i = 0; i < 420; i++) {
      const a = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.72) * rad * 0.85;
      const mx = cx + Math.cos(a) * dist * 1.15;
      const my = cy + Math.sin(a) * dist * 0.75;
      const r = 1.6 + rng() * 5.2;
      const tone = rng();
      if (tone < 0.45) ac.fillStyle = `rgba(38, 52, 26, ${(0.22 + rng() * 0.35).toFixed(2)})`;
      else if (tone < 0.80) ac.fillStyle = `rgba(62, 78, 38, ${(0.18 + rng() * 0.32).toFixed(2)})`;
      else ac.fillStyle = `rgba(94, 102, 54, ${(0.16 + rng() * 0.24).toFixed(2)})`;
      ac.beginPath(); ac.arc(mx, my, r, 0, Math.PI * 2); ac.fill();

      hc.fillStyle = 'rgb(176,176,176)';
      hc.beginPath(); hc.arc(mx, my, r * 0.8, 0, Math.PI * 2); hc.fill();
    }
  });

  ac.strokeStyle = theme.sublineColor; ac.lineWidth = 1.8;
  ac.strokeRect(42, 34, W - 84, H - 68);
  hc.strokeStyle = 'rgb(28,28,28)'; hc.lineWidth = 3.2;
  hc.strokeRect(42, 34, W - 84, H - 68);

  const hd = hc.getImageData(0, 0, W, H).data;
  const arr = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) arr[i] = hd[i * 4] / 255;

  return {
    map: toTexture(alb, renderer, true),
    normalMap: toTexture(buildNormalFromFloatHeight(arr, W, H, 2.7), renderer, false)
  };
}


export {
  THEMES,
  createFallbackStoneCanvas,
  createSeamlessEdgeStonePBR,
  extractSteleContour,
  createSculptedSteleGeometries,
  compileSteleFrontPBR,
  compileSteleBackPBR,
  toTexture,
  buildNormalFromFloatHeight,
};
