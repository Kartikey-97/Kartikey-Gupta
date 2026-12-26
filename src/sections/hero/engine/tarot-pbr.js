import * as THREE from 'three';

const TEX_MAX_W = 768;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}
function sdBox(px, py, cx, cy, hw, hh) {
  const dx = Math.abs(px - cx) - hw;
  const dy = Math.abs(py - cy) - hh;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
}
function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/* =========================================================================
   1. FAST SEPARABLE FLOAT BOX BLUR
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

/* =========================================================================
   2. DEDICATED PER-FACE 3D SCULPTURAL DEPTH & BRASS FOIL MASKS
   ========================================================================= */
function createMaskCanvases(w, h) {
  const depthCv = makeCanvas(w, h);
  const foilCv = makeCanvas(w, h);
  const glowCv = makeCanvas(w, h);
  const dc = depthCv.getContext('2d', { willReadFrequently: true });
  const fc = foilCv.getContext('2d', { willReadFrequently: true });
  const gc = glowCv.getContext('2d', { willReadFrequently: true });

  const softRadial = (ctx, cx, cy, rx, ry, val, alpha = 1) => {
    const rad = Math.max(1, rx * w);
    const scaleY = (ry * h) / rad;
    ctx.save();
    ctx.translate(cx * w, cy * h);
    ctx.scale(1, scaleY);
    const g = ctx.createRadialGradient(0, 0, rad * 0.12, 0, 0, rad);
    g.addColorStop(0, `rgba(${val},${val},${val},${alpha})`);
    g.addColorStop(1, `rgba(${val},${val},${val},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const paintSharedFrame = (hasBottomCartouche) => {
    dc.strokeStyle = 'rgb(242,242,242)';
    dc.lineWidth = w * 0.032;
    dc.strokeRect(0.02 * w, 0.015 * h, 0.96 * w, 0.97 * h);

    fc.strokeStyle = '#fff';
    fc.lineWidth = w * 0.048;
    fc.strokeRect(0.022 * w, 0.016 * h, 0.956 * w, 0.968 * h);

    fc.fillStyle = '#fff';
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(([cx, cy]) => {
      fc.beginPath();
      fc.moveTo(cx, cy);
      fc.lineTo(cx === 0 ? 0.145 * w : 0.855 * w, cy);
      fc.lineTo(cx, cy === 0 ? 0.105 * h : 0.895 * h);
      fc.closePath();
      fc.fill();
    });

    // Top circular 8-point compass star medallion
    fc.beginPath();
    fc.arc(0.50 * w, 0.028 * h, 0.068 * w, 0, Math.PI * 2);
    fc.fill();

    if (hasBottomCartouche) {
      dc.fillStyle = 'rgb(234,234,234)';
      drawRoundedRectPath(dc, 0.275 * w, 0.922 * h, 0.45 * w, 0.048 * h, 14);
      dc.fill();

      fc.fillRect(0.24 * w, 0.912 * h, 0.52 * w, 0.072 * h);
      fc.beginPath();
      fc.arc(0.50 * w, 0.935 * h, 0.125 * w, 0, Math.PI * 2);
      fc.fill();
    } else {
      fc.beginPath();
      fc.arc(0.50 * w, 0.945 * h, 0.095 * w, 0, Math.PI * 2);
      fc.fill();
    }
  };

  const finish = () => ({
    depth: dc.getImageData(0, 0, w, h).data,
    foil: fc.getImageData(0, 0, w, h).data,
    glow: gc.getImageData(0, 0, w, h).data
  });

  return { dc, fc, gc, softRadial, paintSharedFrame, finish };
}

/** Mask A: Matching Sepia Illustrated Seer (aligned to 6c3b47fe.png) */
function buildIllustratedSeerMasks(w, h) {
  const { dc, fc, gc, softRadial, paintSharedFrame, finish } = createMaskCanvases(w, h);

  dc.fillStyle = 'rgb(28,28,28)';
  dc.fillRect(0, 0, w, h);

  // Gothic pointed stone archway framing the centered crescent moon
  dc.strokeStyle = 'rgb(118,118,118)';
  dc.lineWidth = w * 0.075;
  dc.beginPath();
  dc.moveTo(0.16 * w, 0.68 * h);
  dc.lineTo(0.16 * w, 0.30 * h);
  dc.quadraticCurveTo(0.22 * w, 0.08 * h, 0.50 * w, 0.05 * h);
  dc.quadraticCurveTo(0.78 * w, 0.08 * h, 0.84 * w, 0.30 * h);
  dc.lineTo(0.84 * w, 0.68 * h);
  dc.stroke();

  // Foreground carved wooden divination table & open grimoire
  dc.fillStyle = 'rgb(194,194,194)';
  dc.beginPath();
  dc.moveTo(0.04 * w, 0.71 * h);
  dc.lineTo(0.74 * w, 0.74 * h);
  dc.lineTo(0.70 * w, 0.90 * h);
  dc.lineTo(0.06 * w, 0.90 * h);
  dc.closePath();
  dc.fill();

  // Victorian Seer silhouette (top hat, face, high-collared frock coat, pendulum arm)
  dc.fillStyle = 'rgb(236,236,236)';
  dc.beginPath();
  dc.moveTo(0.46 * w, 0.25 * h);
  dc.lineTo(0.65 * w, 0.23 * h);
  dc.lineTo(0.71 * w, 0.34 * h);
  dc.quadraticCurveTo(0.86 * w, 0.44 * h, 0.87 * w, 0.84 * h);
  dc.lineTo(0.56 * w, 0.84 * h);
  dc.lineTo(0.50 * w, 0.64 * h);
  dc.lineTo(0.28 * w, 0.56 * h);
  dc.lineTo(0.29 * w, 0.46 * h);
  dc.lineTo(0.49 * w, 0.44 * h);
  dc.closePath();
  dc.fill();

  // Sculpted crystal orb sphere & head/top-hat relief
  softRadial(dc, 0.29, 0.665, 0.095, 0.066, 255, 0.98);
  softRadial(dc, 0.58, 0.34, 0.12, 0.09, 252, 0.95);

  // Brass foil: frame + centered crescent moon astrolabe rings + pendulum + cartouche
  fc.fillStyle = '#000';
  fc.fillRect(0, 0, w, h);
  paintSharedFrame(true);

  softRadial(fc, 0.50, 0.145, 0.28, 0.17, 245, 0.95); // crescent moon & concentric orbital rings
  softRadial(fc, 0.29, 0.55, 0.055, 0.07, 232, 0.9);  // suspended brass spirit pendulum

  // Warm emissive glow: crystal orb, centered crescent moon, wax candles & title
  gc.fillStyle = '#000';
  gc.fillRect(0, 0, w, h);
  softRadial(gc, 0.29, 0.665, 0.11, 0.075, 255, 0.96);  // glowing crystal orb
  softRadial(gc, 0.495, 0.14, 0.115, 0.078, 235, 0.88); // glowing crescent moon
  softRadial(gc, 0.13, 0.685, 0.048, 0.045, 210, 0.78); // left candle
  softRadial(gc, 0.185, 0.715, 0.045, 0.042, 200, 0.74);// middle candle
  softRadial(gc, 0.315, 0.74, 0.045, 0.042, 215, 0.8);  // front candle
  gc.fillStyle = 'rgba(255,255,255,0.44)';
  gc.fillRect(0.25 * w, 0.916 * h, 0.50 * w, 0.062 * h);

  return finish();
}

/** Mask B: Celestial Seer or Textless Celestial Back */
function buildCelestialMasks(w, h, hasTitle) {
  const { dc, fc, gc, softRadial, paintSharedFrame, finish } = createMaskCanvases(w, h);

  dc.fillStyle = 'rgb(34,34,34)';
  dc.fillRect(0, 0, w, h);

  softRadial(dc, 0.5, 0.49, 0.36, 0.26, 132, 0.9);
  softRadial(dc, 0.5, 0.485, 0.20, 0.145, 232, 0.95);
  softRadial(dc, 0.5, 0.485, 0.082, 0.058, 255, 1.0);
  softRadial(dc, 0.5, 0.25, 0.09, 0.11, 185, 0.85);
  softRadial(dc, 0.5, 0.70, 0.09, 0.11, 185, 0.85);
  softRadial(dc, 0.13, 0.49, 0.09, 0.08, 210, 0.9);
  softRadial(dc, 0.87, 0.49, 0.09, 0.08, 210, 0.9);

  fc.fillStyle = 'rgb(218,218,218)';
  fc.fillRect(0, 0, w, h);
  paintSharedFrame(hasTitle);

  gc.fillStyle = '#000';
  gc.fillRect(0, 0, w, h);
  softRadial(gc, 0.485, 0.485, 0.14, 0.11, 220, 0.82);
  softRadial(gc, 0.5, 0.04, 0.075, 0.05, 180, 0.65);
  if (hasTitle) {
    gc.fillStyle = 'rgba(255,255,255,0.44)';
    gc.fillRect(0.25 * w, 0.916 * h, 0.50 * w, 0.062 * h);
  }

  return finish();
}

/** Mask C: The Fool Reverse Face */
function buildFoolMasks(w, h) {
  const { dc, fc, gc, softRadial, paintSharedFrame, finish } = createMaskCanvases(w, h);

  dc.fillStyle = 'rgb(28,28,28)';
  dc.fillRect(0, 0, w, h);

  softRadial(dc, 0.16, 0.21, 0.24, 0.13, 86, 0.8);
  softRadial(dc, 0.84, 0.20, 0.24, 0.13, 86, 0.8);

  dc.fillStyle = 'rgb(96,96,96)';
  dc.beginPath();
  dc.moveTo(0.02 * w, 0.44 * h);
  dc.lineTo(0.14 * w, 0.25 * h);
  dc.lineTo(0.25 * w, 0.22 * h);
  dc.lineTo(0.39 * w, 0.29 * h);
  dc.lineTo(0.49 * w, 0.40 * h);
  dc.lineTo(0.49 * w, 0.56 * h);
  dc.lineTo(0.02 * w, 0.56 * h);
  dc.closePath();
  dc.fill();

  dc.fillStyle = 'rgb(104,104,104)';
  dc.beginPath();
  dc.moveTo(0.64 * w, 0.54 * h);
  dc.lineTo(0.75 * w, 0.42 * h);
  dc.lineTo(0.89 * w, 0.34 * h);
  dc.lineTo(0.97 * w, 0.44 * h);
  dc.lineTo(0.97 * w, 0.72 * h);
  dc.lineTo(0.68 * w, 0.74 * h);
  dc.closePath();
  dc.fill();

  dc.fillStyle = 'rgb(186,186,186)';
  dc.beginPath();
  dc.moveTo(0.02 * w, 0.99 * h);
  dc.lineTo(0.02 * w, 0.82 * h);
  dc.lineTo(0.16 * w, 0.76 * h);
  dc.lineTo(0.44 * w, 0.77 * h);
  dc.lineTo(0.74 * w, 0.795 * h);
  dc.lineTo(0.79 * w, 0.83 * h);
  dc.lineTo(0.84 * w, 0.99 * h);
  dc.closePath();
  dc.fill();

  dc.fillStyle = 'rgb(232,232,232)';
  dc.beginPath();
  dc.moveTo(0.49 * w, 0.30 * h);
  dc.quadraticCurveTo(0.56 * w, 0.32 * h, 0.58 * w, 0.40 * h);
  dc.lineTo(0.64 * w, 0.48 * h);
  dc.lineTo(0.61 * w, 0.52 * h);
  dc.lineTo(0.58 * w, 0.62 * h);
  dc.lineTo(0.53 * w, 0.69 * h);
  dc.lineTo(0.41 * w, 0.71 * h);
  dc.bezierCurveTo(0.31 * w, 0.73 * h, 0.14 * w, 0.66 * h, 0.12 * w, 0.58 * h);
  dc.bezierCurveTo(0.04 * w, 0.54 * h, 0.06 * w, 0.49 * h, 0.15 * w, 0.47 * h);
  dc.bezierCurveTo(0.29 * w, 0.43 * h, 0.41 * w, 0.36 * h, 0.45 * w, 0.32 * h);
  dc.closePath();
  dc.fill();

  dc.fillStyle = 'rgb(220,220,220)';
  dc.beginPath();
  dc.moveTo(0.412 * w, 0.695 * h);
  dc.lineTo(0.452 * w, 0.695 * h);
  dc.lineTo(0.438 * w, 0.778 * h);
  dc.lineTo(0.388 * w, 0.776 * h);
  dc.lineTo(0.402 * w, 0.752 * h);
  dc.closePath();
  dc.fill();

  dc.fillStyle = 'rgb(236,236,236)';
  dc.beginPath();
  dc.moveTo(0.466 * w, 0.675 * h);
  dc.lineTo(0.526 * w, 0.678 * h);
  dc.lineTo(0.514 * w, 0.766 * h);
  dc.lineTo(0.548 * w, 0.790 * h);
  dc.lineTo(0.460 * w, 0.792 * h);
  dc.lineTo(0.468 * w, 0.742 * h);
  dc.closePath();
  dc.fill();

  softRadial(dc, 0.495, 0.505, 0.08, 0.055, 255, 0.95);
  softRadial(dc, 0.505, 0.328, 0.055, 0.042, 248, 0.9);

  dc.strokeStyle = 'rgb(225,225,225)';
  dc.lineWidth = w * 0.022;
  dc.lineCap = 'round';
  dc.beginPath();
  dc.moveTo(0.652 * w, 0.398 * h);
  dc.lineTo(0.556 * w, 0.788 * h);
  dc.stroke();

  dc.fillStyle = 'rgb(228,228,228)';
  dc.beginPath();
  dc.moveTo(0.64 * w, 0.61 * h);
  dc.lineTo(0.695 * w, 0.61 * h);
  dc.quadraticCurveTo(0.715 * w, 0.68 * h, 0.69 * w, 0.795 * h);
  dc.lineTo(0.555 * w, 0.795 * h);
  dc.quadraticCurveTo(0.565 * w, 0.70 * h, 0.63 * w, 0.64 * h);
  dc.closePath();
  dc.fill();

  fc.fillStyle = '#000';
  fc.fillRect(0, 0, w, h);
  paintSharedFrame(true);

  softRadial(fc, 0.525, 0.142, 0.34, 0.22, 235, 0.9);
  softRadial(fc, 0.42, 0.54, 0.28, 0.20, 120, 0.65);

  gc.fillStyle = '#000';
  gc.fillRect(0, 0, w, h);
  const eGlow = gc.createRadialGradient(0.532 * w, 0.138 * h, 0.075 * w, 0.532 * w, 0.138 * h, 0.175 * w);
  eGlow.addColorStop(0, 'rgba(255,255,255,0)');
  eGlow.addColorStop(0.26, 'rgba(255,255,255,1)');
  eGlow.addColorStop(0.62, 'rgba(255,255,255,0.45)');
  eGlow.addColorStop(1, 'rgba(255,255,255,0)');
  gc.fillStyle = eGlow;
  gc.beginPath();
  gc.arc(0.532 * w, 0.138 * h, 0.18 * w, 0, Math.PI * 2);
  gc.fill();
  gc.fillStyle = 'rgba(255,255,255,0.44)';
  gc.fillRect(0.25 * w, 0.916 * h, 0.50 * w, 0.062 * h);

  return finish();
}

/* =========================================================================
   3. IMAGE-TO-PBR COMPILER
   ========================================================================= */
function compileArtworkPBR(img, renderer, maskType, cropInset = 0) {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const sx = Math.round(srcW * cropInset);
  const sy = Math.round(srcH * cropInset * 0.72);
  const sw = Math.max(16, srcW - sx * 2);
  const sh = Math.max(16, srcH - sy * 2);

  const aspect = sw / sh;
  const w = Math.min(TEX_MAX_W, sw);
  const h = Math.round(w / aspect);

  const albCv = makeCanvas(w, h);
  const normCv = makeCanvas(w, h);
  const roughCv = makeCanvas(w, h);
  const metalCv = makeCanvas(w, h);
  const emsCv = makeCanvas(w, h);

  const ac = albCv.getContext('2d', { willReadFrequently: true });
  const nc = normCv.getContext('2d');
  const rc = roughCv.getContext('2d');
  const mc = metalCv.getContext('2d');
  const ec = emsCv.getContext('2d');

  ac.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const albData = ac.getImageData(0, 0, w, h);
  const ad = albData.data;

  let masks;
  if (maskType === 'illustrated-seer') {
    masks = buildIllustratedSeerMasks(w, h);
  } else if (maskType === 'celestial-seer') {
    masks = buildCelestialMasks(w, h, true);
  } else if (maskType === 'celestial-back') {
    masks = buildCelestialMasks(w, h, false);
  } else {
    masks = buildFoolMasks(w, h);
  }

  const nPx = w * h;
  const lum = new Float32Array(nPx);
  const rawDepth = new Float32Array(nPx);

  for (let i = 0; i < nPx; i++) {
    const k = i * 4;
    const l = (0.299 * ad[k] + 0.587 * ad[k + 1] + 0.114 * ad[k + 2]) / 255;
    lum[i] = l;
    const sem = masks.depth[k] / 255;
    rawDepth[i] = clamp(sem * 0.76 + l * 0.24 * (0.35 + sem * 0.65), 0, 1);
  }

  const lumMed = boxBlurFloat(lum, w, h, 3);
  const macroHeight = boxBlurFloat(boxBlurFloat(rawDepth, w, h, 9), w, h, 6);

  const normImg = nc.createImageData(w, h);
  const roughImg = rc.createImageData(w, h);
  const metalImg = mc.createImageData(w, h);
  const emsImg = ec.createImageData(w, h);

  const nd = normImg.data;
  const rd = roughImg.data;
  const md = metalImg.data;
  const ed = emsImg.data;

  const sFine = 3.85;
  const sMed = 2.55;
  const sMacro = 2.15;

  for (let y = 0; y < h; y++) {
    const ym1 = y > 0 ? y - 1 : 0;
    const yp1 = y < h - 1 ? y + 1 : h - 1;
    const ym3 = y > 2 ? y - 3 : 0;
    const yp3 = y < h - 3 ? y + 3 : h - 1;

    for (let x = 0; x < w; x++) {
      const xm1 = x > 0 ? x - 1 : 0;
      const xp1 = x < w - 1 ? x + 1 : w - 1;
      const xm3 = x > 2 ? x - 3 : 0;
      const xp3 = x < w - 3 ? x + 3 : w - 1;

      const idx = y * w + x;
      const k = idx * 4;

      const foilMask = masks.foil[k] / 255;
      const glowMask = masks.glow[k] / 255;
      const lC = lum[idx];

      const tl = lum[ym1 * w + xm1];
      const t  = lum[ym1 * w + x];
      const tr = lum[ym1 * w + xp1];
      const l  = lum[y * w + xm1];
      const r  = lum[y * w + xp1];
      const bl = lum[yp1 * w + xm1];
      const b  = lum[yp1 * w + x];
      const br = lum[yp1 * w + xp1];

      const foilBoost = 1.0 + foilMask * 0.72;
      const gxFine = ((tr + 2 * r + br) - (tl + 2 * l + bl)) * foilBoost;
      const gyFine = ((bl + 2 * b + br) - (tl + 2 * t + tr)) * foilBoost;

      const gxMed = lumMed[y * w + xp3] - lumMed[y * w + xm3];
      const gyMed = lumMed[yp3 * w + x] - lumMed[ym3 * w + x];

      const gxMac = macroHeight[y * w + xp3] - macroHeight[y * w + xm3];
      const gyMac = macroHeight[yp3 * w + x] - macroHeight[ym3 * w + x];

      let nx = -(gxFine * sFine + gxMed * sMed + gxMac * sMacro);
      let ny = +(gyFine * sFine + gyMed * sMed + gyMac * sMacro);
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;

      nd[k]     = ((nx * 0.5 + 0.5) * 255) | 0;
      nd[k + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      nd[k + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      nd[k + 3] = 255;

      const highPass = lC - lumMed[idx];
      const cavityAO = clamp(1.0 + highPass * 0.62, 0.70, 1.16);
      // Archival chiaroscuro S-curve: deepens dark ink skies/cloaks to rich obsidian while keeping gilded ridges bright!
      const shadowToe = lerp(0.42, 1.0, smoothstep(0.10, 0.52, lC));
      const goldPop = 1.0 + smoothstep(0.48, 0.88, lC) * 0.14;
      const contrastMul = cavityAO * shadowToe * goldPop;

      const isFoilInk = smoothstep(0.28, 0.66, lC) * foilMask;
      const metalVal = clamp(0.05 + isFoilInk * 0.89 + smoothstep(0.72, 0.94, lC) * 0.14, 0, 0.96);
      const roughVal = clamp(0.86 - isFoilInk * 0.65 - smoothstep(0.45, 0.90, lC) * 0.14, 0.18, 0.92);

      ad[k]     = clamp(Math.round(ad[k] * contrastMul * (1.0 + isFoilInk * 0.14)), 0, 255);
      ad[k + 1] = clamp(Math.round(ad[k + 1] * contrastMul * (1.0 + isFoilInk * 0.06)), 0, 255);
      ad[k + 2] = clamp(Math.round(ad[k + 2] * contrastMul * (1.0 - isFoilInk * 0.08)), 0, 255);

      const rv = (roughVal * 255) | 0;
      rd[k] = rd[k + 1] = rd[k + 2] = rv;
      rd[k + 3] = 255;

      const mv = (metalVal * 255) | 0;
      md[k] = md[k + 1] = md[k + 2] = mv;
      md[k + 3] = 255;

      const emsAmt = smoothstep(0.42, 0.88, lC) * glowMask;
      ed[k]     = clamp(Math.round(ad[k] * emsAmt * 0.82), 0, 255);
      ed[k + 1] = clamp(Math.round(ad[k + 1] * emsAmt * 0.70), 0, 255);
      ed[k + 2] = clamp(Math.round(ad[k + 2] * emsAmt * 0.44), 0, 255);
      ed[k + 3] = 255;
    }
  }

  ac.putImageData(albData, 0, 0);
  nc.putImageData(normImg, 0, 0);
  rc.putImageData(roughImg, 0, 0);
  mc.putImageData(metalImg, 0, 0);
  ec.putImageData(emsImg, 0, 0);

  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const toTex = (cv, isColor) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = aniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    w, h, aspect, macroHeight,
    map: toTex(albCv, true),
    normalMap: toTex(normCv, false),
    roughnessMap: toTex(roughCv, false),
    metalnessMap: toTex(metalCv, false),
    emissiveMap: toTex(emsCv, true)
  };
}


export { compileArtworkPBR, boxBlurFloat, sdBox };
