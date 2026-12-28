import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, createRNG, getResolvedFont } from '@/engine/shared/canvas-utils';

function drawCleanCropped(ctx, source, destW, destH, cropFrac = 0.055) {
  const sw0 = source.naturalWidth || source.width;
  const sh0 = source.naturalHeight || source.height;
  const sx = Math.round(sw0 * cropFrac);
  const sy = Math.round(sh0 * cropFrac);
  const sw = Math.max(16, sw0 - sx * 2);
  const sh = Math.max(16, sh0 - sy * 2);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, destW, destH);
}

function buildCroppedPaperUrl(paperSource) {
  const cv = makeCanvas(960, 1280);
  const c = cv.getContext('2d');
  drawCleanCropped(c, paperSource, cv.width, cv.height, 0.075);
  return cv.toDataURL('image/jpeg', 0.92);
}

/* =========================================================================
   1. PROCEDURAL FALLBACKS & SOFT FEATHERED CAST-SHADOW TEXTURE
   ========================================================================= */
function createFallbackLeatherCanvas() {
  const w = 1024, h = 682;
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d');
  const rng = createRNG(4041);

  const g = c.createRadialGradient(w * 0.5, h * 0.4, 40, w * 0.5, h * 0.5, w * 0.65);
  g.addColorStop(0, '#221a14');
  g.addColorStop(0.55, '#15110d');
  g.addColorStop(1, '#0b0907');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < 14000; i++) {
    const x = rng() * w, y = rng() * h, r = 1.1 + rng() * 2.2;
    c.fillStyle = rng() > 0.5 ? 'rgba(58, 45, 34, 0.22)' : 'rgba(6, 4, 3, 0.30)';
    c.beginPath();
    c.ellipse(x, y, r, r * (0.65 + rng() * 0.4), rng() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  return cv;
}

function createFallbackPaperCanvas() {
  const w = 768, h = 1024;
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d');
  const rng = createRNG(9091);

  const g = c.createRadialGradient(w * 0.48, h * 0.45, 50, w * 0.5, h * 0.5, h * 0.66);
  g.addColorStop(0, '#ddd0b7');
  g.addColorStop(0.62, '#c8b798');
  g.addColorStop(1, '#9b8768');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  c.strokeStyle = 'rgba(72, 54, 32, 0.045)';
  c.lineWidth = 1;
  for (let y = 0; y < h; y += 5) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
  }
  for (let i = 0; i < 4200; i++) {
    const x = rng() * w, y = rng() * h, len = 3 + rng() * 9, a = rng() * Math.PI * 2;
    c.strokeStyle = rng() > 0.45 ? 'rgba(84, 62, 36, 0.14)' : 'rgba(255, 248, 232, 0.16)';
    c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke();
  }
  return cv;
}

/** Soft feathered drop-shadow card texture cast by each paper sheet onto the sheet behind it */
function createPaperShadowTexture(renderer) {
  const w = 256, h = 340;
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d');
  c.clearRect(0, 0, w, h);
  c.save();
  c.filter = 'blur(16px)';
  c.fillStyle = 'rgba(18, 11, 5, 0.88)';
  c.fillRect(34, 34, w - 68, h - 68);
  c.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

/* =========================================================================
   2. SOBEL NORMAL MAP COMPILER
   ========================================================================= */
function buildNormalFromHeight(heightCanvas, strength = 2.0, smoothPasses = 1) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const hc = heightCanvas.getContext('2d', { willReadFrequently: true });
  const hd = hc.getImageData(0, 0, w, h).data;

  let arr = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const k = i * 4;
    arr[i] = (0.299 * hd[k] + 0.587 * hd[k + 1] + 0.114 * hd[k + 2]) / 255;
  }

  for (let pass = 0; pass < smoothPasses; pass++) {
    const next = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const ym = y > 0 ? y - 1 : 0, yp = y < h - 1 ? y + 1 : h - 1;
      for (let x = 0; x < w; x++) {
        const xm = x > 0 ? x - 1 : 0, xp = x < w - 1 ? x + 1 : w - 1;
        next[y * w + x] = (
          arr[ym * w + xm] + arr[ym * w + x] * 2 + arr[ym * w + xp] +
          arr[y * w + xm] * 2 + arr[y * w + x] * 4 + arr[y * w + xp] * 2 +
          arr[yp * w + xm] + arr[yp * w + x] * 2 + arr[yp * w + xp]
        ) / 16;
      }
    }
    arr = next;
  }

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

/* =========================================================================
   3. FRONT POCKET, NIGHTHAWKS REAR COVER & PAPER DOSSIER COMPILERS
   ========================================================================= */
function drawTrackedText(ctx, text, cx, cy, tracking) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
  let x = cx - totalW / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, x, cy);
    x += widths[idx] + tracking;
  });
}

function drawCompassStarPath(ctx, cx, cy, rOuter, rInner, rDiag) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 1 ? rInner : (i % 4 === 0 ? rOuter : rDiag);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function paintProceduralOrnateFiligree(ac, hc, rc, mc, ec, W, H) {
  const drawFoil = (fn, lw, alpha = 1) => {
    ac.save(); ac.globalAlpha = 0.7 * alpha; ac.translate(1.2, 1.8);
    ac.beginPath(); fn(ac); ac.strokeStyle = '#040302'; ac.lineWidth = lw + 2; ac.stroke();
    ac.restore();

    [
      [ac, '#DFC285', lw],
      [hc, 'rgb(245,245,245)', lw + 0.6],
      [rc, 'rgb(84,84,84)', lw + 1],
      [mc, 'rgb(205,205,205)', lw + 1],
      [ec, 'rgba(155, 122, 62, 0.34)', lw]
    ].forEach(([ctx, col, w]) => {
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.beginPath(); fn(ctx); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
      ctx.restore();
    });
  };

  const cx = W * 0.5, cy = H * 0.50;
  [215, 295, 395, 485].forEach((r, i) => {
    drawFoil((c) => c.arc(cx, cy, r, 0, Math.PI * 2), i % 2 ? 1.1 : 1.7, 0.52);
  });
  drawFoil((c) => c.ellipse(cx, cy, 560, 210, 0.08, 0, Math.PI * 2), 1.2, 0.45);
  drawFoil((c) => c.ellipse(cx, cy, 560, 210, -0.08, 0, Math.PI * 2), 1.2, 0.45);

  [
    [68, 74, 1, 1], [W - 68, 74, -1, 1],
    [68, H - 64, 1, -1], [W - 68, H - 64, -1, -1]
  ].forEach(([x, y, sx, sy]) => {
    const tr = (fn) => (c) => { c.save(); c.translate(x, y); c.scale(sx, sy); fn(c); c.restore(); };
    drawFoil(tr((c) => {
      c.moveTo(0, 125); c.bezierCurveTo(22, 72, 72, 22, 140, 0);
      c.moveTo(14, 98); c.bezierCurveTo(45, 84, 84, 45, 108, 14);
      c.moveTo(24, 14); c.bezierCurveTo(64, 34, 42, 76, 86, 62);
      c.moveTo(14, 24); c.bezierCurveTo(34, 64, 76, 42, 62, 86);
    }), 1.9, 0.88);
  });
}

function compilePocketMaps(ornateSource, plainLeatherSource, hasOrnateImage, renderer) {
  const W = 1536, H = 640;
  const alb = makeCanvas(W, H), hgt = makeCanvas(W, H);
  const rgh = makeCanvas(W, H), mtl = makeCanvas(W, H), ems = makeCanvas(W, H);

  const ac = alb.getContext('2d', { willReadFrequently: true });
  const hc = hgt.getContext('2d', { willReadFrequently: true });
  const rc = rgh.getContext('2d', { willReadFrequently: true });
  const mc = mtl.getContext('2d', { willReadFrequently: true });
  const ec = ems.getContext('2d', { willReadFrequently: true });

  if (hasOrnateImage && ornateSource) {
    drawCleanCropped(ac, ornateSource, W, H, 0.032);

    const albData = ac.getImageData(0, 0, W, H);
    const ad = albData.data;
    const hImg = hc.createImageData(W, H);
    const rImg = rc.createImageData(W, H);
    const mImg = mc.createImageData(W, H);
    const eImg = ec.createImageData(W, H);
    const hd = hImg.data, rd = rImg.data, md = mImg.data, ed = eImg.data;

    for (let i = 0; i < W * H; i++) {
      const k = i * 4;
      const r = ad[k] / 255, g = ad[k + 1] / 255, b = ad[k + 2] / 255;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const warmth = clamp((r - b) * 2.2, 0, 1);
      const isFoil = smoothstep(0.24, 0.58, l) * (0.45 + warmth * 0.55);

      const hVal = clamp(Math.round(92 + l * 62 + isFoil * 105), 24, 255);
      const rVal = clamp(Math.round(234 - isFoil * 158), 66, 240);
      const mVal = clamp(Math.round(5 + isFoil * 206), 4, 224);

      const darkBoost = lerp(0.76, 1.12, isFoil);
      ad[k]     = clamp(Math.round(ad[k] * darkBoost * (1 + isFoil * 0.08)), 0, 255);
      ad[k + 1] = clamp(Math.round(ad[k + 1] * darkBoost * (1 + isFoil * 0.04)), 0, 255);
      ad[k + 2] = clamp(Math.round(ad[k + 2] * darkBoost * (1 - isFoil * 0.06)), 0, 255);

      hd[k] = hd[k + 1] = hd[k + 2] = hVal; hd[k + 3] = 255;
      rd[k] = rd[k + 1] = rd[k + 2] = rVal; rd[k + 3] = 255;
      md[k] = md[k + 1] = md[k + 2] = mVal; md[k + 3] = 255;

      ed[k]     = clamp(Math.round(ad[k] * isFoil * 0.34), 0, 255);
      ed[k + 1] = clamp(Math.round(ad[k + 1] * isFoil * 0.28), 0, 255);
      ed[k + 2] = clamp(Math.round(ad[k + 2] * isFoil * 0.16), 0, 255);
      ed[k + 3] = 255;
    }

    ac.putImageData(albData, 0, 0);
    hc.putImageData(hImg, 0, 0);
    rc.putImageData(rImg, 0, 0);
    mc.putImageData(mImg, 0, 0);
    ec.putImageData(eImg, 0, 0);
  } else {
    drawCleanCropped(ac, plainLeatherSource, W, H, 0.075);
    ac.fillStyle = 'rgba(8, 6, 5, 0.34)';
    ac.fillRect(0, 0, W, H);

    hc.fillStyle = 'rgb(118,118,118)'; hc.fillRect(0, 0, W, H);
    hc.save(); hc.globalAlpha = 0.38; drawCleanCropped(hc, plainLeatherSource, W, H, 0.075); hc.restore();
    rc.fillStyle = 'rgb(232,232,232)'; rc.fillRect(0, 0, W, H);
    mc.fillStyle = 'rgb(4,4,4)'; mc.fillRect(0, 0, W, H);
    ec.fillStyle = '#000'; ec.fillRect(0, 0, W, H);

    paintProceduralOrnateFiligree(ac, hc, rc, mc, ec, W, H);
  }

  const medX = W * 0.87, medY = H * 0.68;
  const seatG = ac.createRadialGradient(medX, medY, 46, medX, medY, 102);
  seatG.addColorStop(0, 'rgba(6, 5, 4, 0.94)');
  seatG.addColorStop(0.68, 'rgba(7, 5, 4, 0.62)');
  seatG.addColorStop(1, 'rgba(7, 5, 4, 0)');
  ac.fillStyle = seatG;
  ac.beginPath(); ac.arc(medX, medY, 102, 0, Math.PI * 2); ac.fill();

  const cx = W * 0.500, cy = H * 0.502;
  ac.save();
  ac.translate(cx, cy);
  ac.scale(1, 0.34);
  const softPlaque = ac.createRadialGradient(0, 0, 90, 0, 0, 310);
  softPlaque.addColorStop(0, 'rgba(9, 7, 6, 0.52)');
  softPlaque.addColorStop(0.65, 'rgba(9, 7, 6, 0.24)');
  softPlaque.addColorStop(1, 'rgba(9, 7, 6, 0)');
  ac.fillStyle = softPlaque;
  ac.beginPath(); ac.arc(0, 0, 310, 0, Math.PI * 2); ac.fill();
  ac.restore();

  const titleFont = `600 44px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  const subFont = `500 18.5px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;

  ac.save(); ac.font = titleFont; ac.fillStyle = 'rgba(3, 2, 2, 0.96)';
  drawTrackedText(ac, 'SEALED ARTIFACTS', cx + 2, cy - 12, 12);
  ac.restore();

  const goldGrad = ac.createLinearGradient(0, cy - 40, 0, cy + 16);
  goldGrad.addColorStop(0, '#F9E8C2');
  goldGrad.addColorStop(0.5, '#E2C282');
  goldGrad.addColorStop(1, '#BC9754');

  [
    [ac, goldGrad, '#D7BA80'],
    [hc, 'rgb(255,255,255)', 'rgb(232,232,232)'],
    [rc, 'rgb(82,82,82)', 'rgb(104,104,104)'],
    [mc, 'rgb(188,188,188)', 'rgb(162,162,162)'],
    [ec, 'rgba(178, 142, 74, 0.52)', 'rgba(148, 116, 60, 0.38)']
  ].forEach(([ctx, tStyle, sStyle]) => {
    ctx.save();
    ctx.font = titleFont; ctx.fillStyle = tStyle;
    drawTrackedText(ctx, 'SEALED ARTIFACTS', cx, cy - 14, 12);
    ctx.font = subFont; ctx.fillStyle = sStyle;
    drawTrackedText(ctx, 'FOLIO 01 · BACKEND & AI SYSTEMS', cx, cy + 36, 6);
    ctx.restore();
  });

  const sIn = 28;
  const drawStitch = (x0, y0, x1, y1) => {
    const steps = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 16);
    for (let i = 0; i < steps; i++) {
      const t0 = (i + 0.16) / steps, t1 = (i + 0.72) / steps;
      const sx0 = lerp(x0, x1, t0), sy0 = lerp(y0, y1, t0);
      const sx1 = lerp(x0, x1, t1), sy1 = lerp(y0, y1, t1);
      ac.strokeStyle = 'rgba(182, 152, 100, 0.56)';
      ac.lineWidth = 1.9;
      ac.beginPath(); ac.moveTo(sx0, sy0); ac.lineTo(sx1, sy1); ac.stroke();
      hc.strokeStyle = 'rgb(212,212,212)';
      hc.lineWidth = 2.2;
      hc.beginPath(); ac.moveTo(sx0, sy0); ac.lineTo(sx1, sy1); hc.stroke();
    }
  };
  drawStitch(sIn, H - sIn, W - sIn, H - sIn);
  drawStitch(sIn, 34, sIn, H - sIn);
  drawStitch(W - sIn, 34, W - sIn, H - sIn);
  drawStitch(sIn, 34, W * 0.37, 34);
  drawStitch(W * 0.63, 34, W - sIn, 34);

  const normCv = buildNormalFromHeight(hgt, 2.35, 1);
  return {
    map: toTexture(alb, renderer, true),
    normalMap: toTexture(normCv, renderer, false),
    roughnessMap: toTexture(rgh, renderer, false),
    metalnessMap: toTexture(mtl, renderer, false),
    emissiveMap: toTexture(ems, renderer, true)
  };
}

/** Embossed Matte Leather Exterior Back Cover — "PROPERTY OF THE NIGHTHAWKS" + Recessed Seat for 3D Error Symbol */
function compileRearCoverMaps(leatherSource, renderer) {
  const W = 1280, H = 768;
  const alb = makeCanvas(W, H), hgt = makeCanvas(W, H);
  const rgh = makeCanvas(W, H), mtl = makeCanvas(W, H), ems = makeCanvas(W, H);

  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const rc = rgh.getContext('2d');
  const mc = mtl.getContext('2d');
  const ec = ems.getContext('2d');

  drawCleanCropped(ac, leatherSource, W, H, 0.075);
  ac.fillStyle = 'rgba(8, 6, 5, 0.42)';
  ac.fillRect(0, 0, W, H);

  hc.fillStyle = 'rgb(120,120,120)'; hc.fillRect(0, 0, W, H);
  hc.save(); hc.globalAlpha = 0.38; drawCleanCropped(hc, leatherSource, W, H, 0.075); hc.restore();
  rc.fillStyle = 'rgb(232,232,232)'; rc.fillRect(0, 0, W, H);
  mc.fillStyle = 'rgb(5,5,5)'; mc.fillRect(0, 0, W, H);
  ec.fillStyle = '#000'; ec.fillRect(0, 0, W, H);

  const stamp = (fn, lw, alpha = 1) => {
    [
      [ac, '#D6B778', lw],
      [hc, 'rgb(245,245,245)', lw + 0.8],
      [rc, 'rgb(86,86,86)', lw + 1],
      [mc, 'rgb(185,185,185)', lw + 1],
      [ec, 'rgba(145, 114, 58, 0.32)', lw]
    ].forEach(([ctx, col, w]) => {
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.beginPath(); fn(ctx); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
      ctx.restore();
    });
  };

  // Double antique-brass hairline perimeter border
  stamp((c) => c.rect(42, 42, W - 84, H - 84), 2.4, 0.85);
  stamp((c) => c.rect(58, 58, W - 116, H - 116), 1.2, 0.48);

  // Subtle recessed dark leather seat + delicate double ring framing the 3D Error Pathway Medallion
  const cx = W / 2, medY = H * 0.43;
  const seatG = ac.createRadialGradient(cx, medY, 76, cx, medY, 152);
  seatG.addColorStop(0, 'rgba(4, 3, 2, 0.86)');
  seatG.addColorStop(0.68, 'rgba(6, 4, 3, 0.44)');
  seatG.addColorStop(1, 'rgba(6, 4, 3, 0)');
  ac.fillStyle = seatG;
  ac.beginPath(); ac.arc(cx, medY, 152, 0, Math.PI * 2); ac.fill();

  stamp((c) => c.arc(cx, medY, 126, 0, Math.PI * 2), 1.2, 0.45);
  stamp((c) => c.arc(cx, medY, 140, 0, Math.PI * 2), 0.9, 0.28);

  // Back Registry Inscription: "PROPERTY OF THE NIGHTHAWKS" / "KARTIKEY GUPTA"
  const f1 = `500 24px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  const f2 = `400 14.5px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  [
    [ac, '#DEC082', 'rgba(216, 188, 134, 0.74)'],
    [hc, 'rgb(248,248,248)', 'rgb(225,225,225)'],
    [rc, 'rgb(90,90,90)', 'rgb(112,112,112)'],
    [mc, 'rgb(180,180,180)', 'rgb(156,156,156)'],
    [ec, 'rgba(165, 132, 68, 0.42)', 'rgba(135, 106, 54, 0.30)']
  ].forEach(([ctx, c1, c2]) => {
    ctx.save();
    ctx.font = f1; ctx.fillStyle = c1;
    drawTrackedText(ctx, 'PROPERTY OF THE NIGHTHAWKS', cx, H * 0.765, 8);
    ctx.font = f2; ctx.fillStyle = c2;
    drawTrackedText(ctx, 'KARTIKEY GUPTA', cx, H * 0.832, 6);
    ctx.restore();
  });

  const normCv = buildNormalFromHeight(hgt, 1.85, 1);
  return {
    map: toTexture(alb, renderer, true),
    normalMap: toTexture(normCv, renderer, false),
    roughnessMap: toTexture(rgh, renderer, false),
    metalnessMap: toTexture(mtl, renderer, false),
    emissiveMap: toTexture(ems, renderer, true)
  };
}

function compileInteriorBoardMaps(leatherSource, renderer) {
  const W = 1280, H = 768;
  const alb = makeCanvas(W, H), hgt = makeCanvas(W, H);
  const ac = alb.getContext('2d'), hc = hgt.getContext('2d');

  drawCleanCropped(ac, leatherSource, W, H, 0.075);
  ac.fillStyle = 'rgba(7, 5, 4, 0.58)';
  ac.fillRect(0, 0, W, H);

  hc.fillStyle = 'rgb(120,120,120)'; hc.fillRect(0, 0, W, H);
  hc.save(); hc.globalAlpha = 0.36; drawCleanCropped(hc, leatherSource, W, H, 0.075); hc.restore();

  ac.strokeStyle = 'rgba(200, 169, 106, 0.30)';
  ac.lineWidth = 2;
  ac.strokeRect(32, 32, W - 64, H - 64);

  const normCv = buildNormalFromHeight(hgt, 1.4, 1);
  return {
    map: toTexture(alb, renderer, true),
    normalMap: toTexture(normCv, renderer, false)
  };
}

/** Add crisp physical aged deckle-edge burn around paper boundaries so overlapping sheets clearly separate */
function paintPaperEdgeDefinition(ctx, W, H) {
  ctx.save();
  // Soft inner edge shading (darkens paper perimeter naturally)
  const topG = ctx.createLinearGradient(0, 0, 0, 26);
  topG.addColorStop(0, 'rgba(46, 32, 16, 0.34)'); topG.addColorStop(1, 'rgba(46, 32, 16, 0)');
  ctx.fillStyle = topG; ctx.fillRect(0, 0, W, 26);

  const leftG = ctx.createLinearGradient(0, 0, 26, 0);
  leftG.addColorStop(0, 'rgba(46, 32, 16, 0.34)'); leftG.addColorStop(1, 'rgba(46, 32, 16, 0)');
  ctx.fillStyle = leftG; ctx.fillRect(0, 0, 26, H);

  const rightG = ctx.createLinearGradient(W, 0, W - 26, 0);
  rightG.addColorStop(0, 'rgba(46, 32, 16, 0.38)'); rightG.addColorStop(1, 'rgba(46, 32, 16, 0)');
  ctx.fillStyle = rightG; ctx.fillRect(W - 26, 0, 26, H);

  // Crisp cut-paper outer rim highlight + dark hairline edge
  ctx.strokeStyle = 'rgba(54, 38, 20, 0.62)';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.restore();
}

function compilePaperDossierMaps(paperSource, artifact, previewImgEl, renderer) {
  const W = 896, H = 1228;
  const S = 2.0;
  const hW = 512, hH = 700;
  const alb = makeCanvas(Math.round(W * S), Math.round(H * S));
  const hgt = makeCanvas(hW, hH);
  const ac = alb.getContext('2d'), hc = hgt.getContext('2d');
  ac.setTransform(S, 0, 0, S, 0, 0);

  drawCleanCropped(ac, paperSource, W, H, 0.075);
  drawCleanCropped(hc, paperSource, hW, hH, 0.075);

  const creaseY = H * 0.595;
  const cg = ac.createLinearGradient(0, creaseY - 12, 0, creaseY + 12);
  cg.addColorStop(0, 'rgba(0,0,0,0)');
  cg.addColorStop(0.45, 'rgba(32, 22, 12, 0.11)');
  cg.addColorStop(0.55, 'rgba(255, 248, 232, 0.20)');
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  ac.fillStyle = cg;
  ac.fillRect(0, creaseY - 12, W, 24);

  // Outer double archival rule
  ac.save();
  ac.strokeStyle = 'rgba(66, 48, 28, 0.48)';
  ac.lineWidth = 2.4;
  ac.strokeRect(36, 36, W - 72, H - 72);
  ac.strokeStyle = 'rgba(66, 48, 28, 0.24)';
  ac.lineWidth = 1.2;
  ac.strokeRect(46, 46, W - 92, H - 92);

  // Header metadata: FILE NO. + crisp crimson GRADE stamp
  ac.font = `600 29px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  ac.fillStyle = '#3B2B18';
  ac.textAlign = 'left';
  ac.textBaseline = 'middle';
  ac.fillText(artifact.code, 72, 86);

  ac.save();
  ac.translate(W - 154, 86);
  ac.rotate(-0.06);
  ac.strokeStyle = 'rgba(134, 32, 24, 0.88)';
  ac.lineWidth = 3.0;
  ac.strokeRect(-76, -21, 152, 42);
  ac.font = `700 25px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  ac.fillStyle = 'rgba(134, 32, 24, 0.92)';
  ac.textAlign = 'center';
  ac.fillText(artifact.gradeShort, 0, 1);
  ac.restore();

  ac.strokeStyle = 'rgba(56, 40, 22, 0.52)';
  ac.lineWidth = 2.2;
  ac.beginPath(); ac.moveTo(68, 122); ac.lineTo(W - 68, 122); ac.stroke();

  // High-impact razor-sharp title & tracked mono subtitle (sized specifically for ~300px viewport legibility)
  ac.font = `400 98px ${getResolvedFont('--font-instrument-serif', '"Instrument Serif", Georgia, serif')}`;
  ac.fillStyle = '#140D06';
  ac.textAlign = 'center';
  ac.textBaseline = 'middle';
  ac.fillText(artifact.title, W / 2, 198, W - 118);

  ac.font = `600 28px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  ac.fillStyle = '#26190E';
  drawTrackedText(ac, artifact.subtitle, W / 2, 260, 4.2);

  // Prominent 16:9 Patent Engraving Plate directly in the upper visible half above the leather pocket
  const px = 68, py = 300, pw = W - 136, ph = 408;

  if (previewImgEl) {
    ac.save();
    ac.fillStyle = '#EFE5D0';
    ac.fillRect(px, py, pw, ph);
    ac.beginPath();
    ac.rect(px + 6, py + 6, pw - 12, ph - 12);
    ac.clip();
    const iw = previewImgEl.naturalWidth || previewImgEl.width;
    const ih = previewImgEl.naturalHeight || previewImgEl.height;
    // Slight crop trims outer plate margin so the mechanical drawing fills boldly
    const crop = 0.032;
    const sx = iw * crop;
    const sy = ih * crop;
    const sw = iw - sx * 2;
    const sh = ih - sy * 2;
    const scale = Math.max((pw - 12) / sw, (ph - 12) / sh);
    const dw = sw * scale, dh = sh * scale;
    ac.globalCompositeOperation = 'source-over';
    ac.globalAlpha = 0.96;
    ac.filter = 'contrast(1.06)';
    ac.drawImage(previewImgEl, sx, sy, sw, sh, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    ac.filter = 'none';
    ac.restore();

    // Subtle dark-sepia frame + corner photo-mount ticks
    ac.strokeStyle = 'rgba(54, 38, 22, 0.72)';
    ac.lineWidth = 2.6;
    ac.strokeRect(px, py, pw, ph);
  } else {
    ac.save();
    ac.setLineDash([6, 6]);
    ac.strokeStyle = 'rgba(74, 54, 30, 0.34)';
    ac.strokeRect(px + 12, py + 12, pw - 24, ph - 24);
    ac.restore();

    const gx = W / 2, gy = py + ph * 0.5;
    ac.strokeStyle = 'rgba(74, 54, 30, 0.55)';
    ac.lineWidth = 2.2;
    ac.beginPath(); ac.arc(gx, gy, 94, 0, Math.PI * 2); ac.stroke();
    ac.lineWidth = 1.4;
    ac.beginPath(); ac.arc(gx, gy, 74, 0, Math.PI * 2); ac.stroke();
    if (artifact.glyphType === 'diamond') {
      ac.beginPath();
      ac.moveTo(gx, gy - 72); ac.lineTo(gx, gy + 72);
      ac.moveTo(gx - 72, gy); ac.lineTo(gx + 72, gy);
      ac.moveTo(gx, gy - 46); ac.lineTo(gx + 38, gy); ac.lineTo(gx, gy + 46); ac.lineTo(gx - 38, gy); ac.closePath();
      ac.stroke();
    } else if (artifact.glyphType === 'triad') {
      ac.beginPath(); ac.arc(gx, gy, 26, 0, Math.PI * 2); ac.stroke();
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        ac.beginPath();
        ac.moveTo(gx + Math.cos(a) * 26, gy + Math.sin(a) * 26);
        ac.lineTo(gx + Math.cos(a) * 74, gy + Math.sin(a) * 74);
        ac.stroke();
      }
    } else {
      drawCompassStarPath(ac, gx, gy, 66, 16, 40);
      ac.stroke();
    }
  }

  // Brass corner photo-ticks anchoring the engraving plate
  ac.strokeStyle = '#332212';
  ac.lineWidth = 4.5;
  const tL = 22;
  [[px, py, 1, 1], [px + pw, py, -1, 1], [px, py + ph, 1, -1], [px + pw, py + ph, -1, -1]].forEach(([cx, cy, dx, dy]) => {
    ac.beginPath();
    ac.moveTo(cx + dx * tL, cy);
    ac.lineTo(cx, cy);
    ac.lineTo(cx, cy + dy * tL);
    ac.stroke();
  });

  // Concise metric hook tucked completely behind the curved center thumb notch at rest, gliding up on hover
  const metricText = artifact.impactMetric || artifact.problem;
  ac.font = `600 28px ${getResolvedFont('--font-cormorant-garamond', '"Cormorant Garamond", Georgia, serif')}`;
  ac.fillStyle = '#1D140B';
  ac.textAlign = 'center';
  const words = metricText.split(' ');
  let line = '', ly = 964;
  for (let i = 0; i < words.length; i++) {
    const test = line + words[i] + ' ';
    if (ac.measureText(test).width > W - 156 && line) {
      ac.fillText(line.trim(), W / 2, ly);
      line = words[i] + ' ';
      ly += 38;
      if (ly > 1012) break;
    } else {
      line = test;
    }
  }
  if (line && ly <= 1012) ac.fillText(line.trim(), W / 2, ly);

  // Clean archival ledger lines filling the lower sheet inside the leather pocket
  ac.strokeStyle = 'rgba(66, 48, 28, 0.24)';
  ac.lineWidth = 1.5;
  for (let y = 1042; y < H - 108; y += 34) {
    ac.beginPath(); ac.moveTo(76, y); ac.lineTo(W - 76, y); ac.stroke();
  }
  ac.font = `500 18px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  ac.fillStyle = 'rgba(72, 52, 30, 0.62)';
  drawTrackedText(ac, `${artifact.tab} · ARCHIVAL RECORD`, W / 2, H - 72, 4);
  ac.restore();

  const bottomDark = ac.createLinearGradient(0, H * 0.66, 0, H);
  bottomDark.addColorStop(0, 'rgba(18, 12, 7, 0)');
  bottomDark.addColorStop(1, 'rgba(12, 8, 5, 0.30)');
  ac.fillStyle = bottomDark;
  ac.fillRect(0, H * 0.66, W, H * 0.34);

  paintPaperEdgeDefinition(ac, W, H);

  const normCv = buildNormalFromHeight(hgt, 1.0, 1);
  return {
    map: toTexture(alb, renderer, true),
    normalMap: toTexture(normCv, renderer, false)
  };
}

/** Right-reading back side of paper sheet (no mirrored text when viewing folder from behind!) */
function compilePaperBackTexture(paperSource, artifact, renderer) {
  const W = 512, H = 700;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  drawCleanCropped(c, paperSource, W, H, 0.075);
  c.fillStyle = 'rgba(28, 19, 10, 0.08)';
  c.fillRect(0, 0, W, H);

  // Flip X so when rendered via BackSide it reads properly left-to-right from the rear!
  c.save();
  c.translate(W, 0);
  c.scale(-1, 1);
  c.globalCompositeOperation = 'multiply';
  c.strokeStyle = 'rgba(66, 48, 28, 0.25)';
  c.lineWidth = 1.6;
  c.strokeRect(24, 24, W - 48, H - 48);
  c.font = `500 16px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  c.fillStyle = 'rgba(72, 54, 34, 0.56)';
  drawTrackedText(c, `${artifact.tab} · ${artifact.title.toUpperCase()}`, W / 2, 74, 3);
  c.restore();

  paintPaperEdgeDefinition(c, W, H);
  return toTexture(cv, renderer, true);
}

function compileTabTexture(paperSource, tabText, renderer, flipForBack = false) {
  const W = 512, H = 128;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  drawCleanCropped(c, paperSource, W, H, 0.075);
  c.save();
  if (flipForBack) {
    c.translate(W, 0);
    c.scale(-1, 1);
  }
  c.globalCompositeOperation = 'multiply';
  c.strokeStyle = 'rgba(58, 42, 24, 0.58)';
  c.lineWidth = 5;
  c.strokeRect(4, 4, W - 8, H);
  c.font = `600 37px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  c.fillStyle = '#3B2C1B';
  drawTrackedText(c, tabText, W / 2, H * 0.54, 5);
  c.restore();
  return toTexture(cv, renderer, true);
}


/** Striated multi-page stacked edge texture so turning the folio sideways reveals dozens of tightly packed sheets! */
function createStackedPagesEdgeTexture(renderer, rotatedTop = false) {
  const W = 128, H = 256;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const rng = createRNG(rotatedTop ? 6197 : 6123);

  c.fillStyle = '#CCB998';
  c.fillRect(0, 0, W, H);

  // Darker aged deckle edge bands alternating with crisp ivory/cream sheet edges
  for (let x = 0; x < W; x += 2) {
    const shade = 152 + Math.round((rng() - 0.5) * 62);
    const warmR = clamp(shade + 36, 86, 238);
    const warmG = clamp(shade + 18, 72, 218);
    const warmB = clamp(shade - 10, 50, 182);
    c.fillStyle = `rgb(${warmR},${warmG},${warmB})`;
    c.fillRect(x, 0, 1.35, H);
    c.fillStyle = rng() > 0.72 ? 'rgba(54, 34, 16, 0.56)' : 'rgba(42, 28, 14, 0.34)';
    c.fillRect(x + 1.35, 0, 0.7, H);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (rotatedTop) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI * 0.5;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  tex.needsUpdate = true;
  return tex;
}

/** Pebbled warm espresso-mahogany calfskin + gold saddle-stitching PBR maps for accordion side gussets & spines! */
function createLeatherGussetPBR(renderer) {
  const W = 256, H = 512;
  const alb = makeCanvas(W, H);
  const hgt = makeCanvas(W, H);
  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const rng = createRNG(4421);

  // Rich warm espresso-oxblood base (reads warmly in rim light, never pitch black!)
  const bg = ac.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0.0, '#2a1810');
  bg.addColorStop(0.22, '#472a1c');
  bg.addColorStop(0.50, '#3a2217');
  bg.addColorStop(0.78, '#4a2c1d');
  bg.addColorStop(1.0, '#26160f');
  ac.fillStyle = bg;
  ac.fillRect(0, 0, W, H);
  hc.fillStyle = 'rgb(128,128,128)';
  hc.fillRect(0, 0, W, H);

  // Fine pebbled calfskin grain across leather surface
  for (let i = 0; i < 4800; i++) {
    const x = rng() * W, y = rng() * H;
    const r = 1.1 + rng() * 2.1;
    const bright = rng() > 0.46;
    ac.fillStyle = bright ? 'rgba(116, 74, 48, 0.22)' : 'rgba(18, 9, 5, 0.28)';
    ac.beginPath(); ac.ellipse(x, y, r, r * 0.78, rng() * Math.PI, 0, Math.PI * 2); ac.fill();
    hc.fillStyle = bright ? 'rgb(165,165,165)' : 'rgb(90,90,90)';
    hc.beginPath(); hc.arc(x, y, r * 0.8, 0, Math.PI * 2); hc.fill();
  }

  // Subtle embossed pleat fold crease shading along X (matches 3D accordion geometry!)
  [0.25, 0.50, 0.75].forEach((u, idx) => {
    const x = u * W;
    const cg = ac.createLinearGradient(x - 16, 0, x + 16, 0);
    const dark = idx % 2 === 0;
    cg.addColorStop(0, 'rgba(0,0,0,0)');
    cg.addColorStop(0.5, dark ? 'rgba(10, 5, 3, 0.48)' : 'rgba(140, 88, 56, 0.20)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ac.fillStyle = cg;
    ac.fillRect(x - 16, 0, 32, H);
  });

  // Fine antique-gold saddle-stitching running neatly along both vertical seam margins
  [18, W - 18].forEach((sx) => {
    ac.strokeStyle = 'rgba(208, 168, 92, 0.82)';
    ac.lineWidth = 2.6;
    hc.strokeStyle = 'rgb(218,218,218)';
    hc.lineWidth = 3.0;
    for (let y = 10; y < H - 10; y += 16) {
      ac.beginPath(); ac.moveTo(sx, y); ac.lineTo(sx, y + 8); ac.stroke();
      hc.beginPath(); hc.moveTo(sx, y); hc.lineTo(sx, y + 8); hc.stroke();
    }
  });

  const normCv = buildNormalFromHeight(hgt, 2.2, 1);
  const map = toTexture(alb, renderer, true);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const normalMap = toTexture(normCv, renderer, false);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap };
}

export {
  drawCleanCropped,
  buildCroppedPaperUrl,
  createFallbackLeatherCanvas,
  createFallbackPaperCanvas,
  createPaperShadowTexture,
  createStackedPagesEdgeTexture,
  createLeatherGussetPBR,
  compilePocketMaps,
  compileRearCoverMaps,
  compileInteriorBoardMaps,
  compilePaperDossierMaps,
  compilePaperBackTexture,
  compileTabTexture,
  toTexture,
};
