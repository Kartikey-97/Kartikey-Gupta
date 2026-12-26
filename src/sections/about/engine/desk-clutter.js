import * as THREE from 'three';
import { makeCanvas, createRNG, getResolvedFont } from '@/engine/shared/canvas-utils';

/* -------------------------------------------------------------------------
   Shared Procedural PBR Helpers (matched to pen-and-lantern.js craft bar)
   ------------------------------------------------------------------------- */
function buildNormalFromHeight(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hc = heightCanvas.getContext('2d', { willReadFrequently: true });
  const hd = hc.getImageData(0, 0, w, h).data;
  const normCv = makeCanvas(w, h);
  const nc = normCv.getContext('2d');
  const normImg = nc.createImageData(w, h);
  const nd = normImg.data;
  const lum = (x, y) => hd[(y * w + x) * 4] / 255;

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const tl = lum(xm, ym), t = lum(x, ym), tr = lum(xp, ym);
      const l = lum(xm, y), r = lum(xp, y);
      const bl = lum(xm, yp), b = lum(x, yp), br = lum(xp, yp);
      const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -gx * strength;
      let ny = gy * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const k = (y * w + x) * 4;
      nd[k] = ((nx * 0.5 + 0.5) * 255) | 0;
      nd[k + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      nd[k + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      nd[k + 3] = 255;
    }
  }
  nc.putImageData(normImg, 0, 0);
  return normCv;
}

function toTex(cv, renderer, isColor = true) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  return tex;
}

/** Soft feathered radial AO disc placed just above z=0 so props feel heavy and grounded */
function makeContactShadowTexture(renderer) {
  const S = 128;
  const cv = makeCanvas(S, S);
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.86)');
  g.addColorStop(0.45, 'rgba(0, 0, 0, 0.48)');
  g.addColorStop(0.8, 'rgba(0, 0, 0, 0.14)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  return toTex(cv, renderer, true);
}

/** Curved white crescent reflection decal for dome glass crystals */
function makeGlassGlintTexture(renderer) {
  const S = 128;
  const cv = makeCanvas(S, S);
  const c = cv.getContext('2d');
  c.clearRect(0, 0, S, S);

  c.save();
  c.translate(S / 2, S / 2);
  c.rotate(-0.62);
  const g = c.createLinearGradient(0, -S * 0.46, 0, -S * 0.14);
  g.addColorStop(0, 'rgba(255, 248, 226, 0.52)');
  g.addColorStop(0.45, 'rgba(255, 244, 214, 0.18)');
  g.addColorStop(1, 'rgba(255, 244, 214, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, -S * 0.25, S * 0.30, S * 0.16, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Subtle pinpoint lantern reflection
  const p = c.createRadialGradient(S * 0.34, S * 0.30, 1, S * 0.34, S * 0.30, 12);
  p.addColorStop(0, 'rgba(255, 236, 188, 0.78)');
  p.addColorStop(0.4, 'rgba(255, 220, 150, 0.22)');
  p.addColorStop(1, 'rgba(255, 220, 150, 0)');
  c.fillStyle = p;
  c.fillRect(0, 0, S, S);

  return toTex(cv, renderer, true);
}

/** Hammered antique bronze/brass patina PBR for skeleton key & aged fittings */
function createAgedBrassPBR(renderer) {
  const S = 256;
  const alb = makeCanvas(S, S);
  const hgt = makeCanvas(S, S);
  const rgh = makeCanvas(S, S);
  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const rc = rgh.getContext('2d');
  const rng = createRNG(4129);

  ac.fillStyle = '#9e7a3c';
  ac.fillRect(0, 0, S, S);
  hc.fillStyle = 'rgb(128,128,128)';
  hc.fillRect(0, 0, S, S);
  rc.fillStyle = 'rgb(92,92,92)';
  rc.fillRect(0, 0, S, S);

  // Fine brushed scratches
  for (let i = 0; i < 240; i++) {
    const y = rng() * S;
    const bright = rng() > 0.45;
    ac.strokeStyle = bright ? 'rgba(232, 198, 120, 0.14)' : 'rgba(42, 28, 12, 0.18)';
    ac.lineWidth = 0.8 + rng() * 1.4;
    ac.beginPath();
    ac.moveTo(0, y);
    ac.lineTo(S, y + (rng() - 0.5) * 6);
    ac.stroke();
    hc.strokeStyle = bright ? 'rgba(175,175,175,0.22)' : 'rgba(92,92,92,0.24)';
    hc.beginPath();
    hc.moveTo(0, y);
    hc.lineTo(S, y + (rng() - 0.5) * 6);
    hc.stroke();
  }

  // Soft tarnished oxidation mottles
  for (let i = 0; i < 70; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 8 + rng() * 28;
    const ag = ac.createRadialGradient(x, y, 1, x, y, r);
    if (rng() > 0.35) {
      ag.addColorStop(0, 'rgba(46, 33, 14, 0.28)');
      ag.addColorStop(1, 'rgba(46, 33, 14, 0)');
    } else {
      ag.addColorStop(0, 'rgba(224, 192, 118, 0.20)');
      ag.addColorStop(1, 'rgba(224, 192, 118, 0)');
    }
    ac.fillStyle = ag;
    ac.fillRect(x - r, y - r, r * 2, r * 2);

    const rg = rc.createRadialGradient(x, y, 1, x, y, r);
    rg.addColorStop(0, 'rgba(165,165,165,0.28)');
    rg.addColorStop(1, 'rgba(90,90,90,0)');
    rc.fillStyle = rg;
    rc.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const map = toTex(alb, renderer, true);
  const normalMap = toTex(buildNormalFromHeight(hgt, 1.8), renderer, false);
  const roughnessMap = toTex(rgh, renderer, false);
  [map, normalMap, roughnessMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  });
  return { map, normalMap, roughnessMap };
}

/** Rich turned-walnut woodgrain PBR for the wax seal handle */
function createWalnutPBR(renderer) {
  const S = 256;
  const alb = makeCanvas(S, S);
  const hgt = makeCanvas(S, S);
  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const rng = createRNG(9931);

  ac.fillStyle = '#3f2213';
  ac.fillRect(0, 0, S, S);
  hc.fillStyle = 'rgb(128,128,128)';
  hc.fillRect(0, 0, S, S);

  for (let i = 0; i < 95; i++) {
    const x0 = rng() * S;
    const warm = rng() > 0.42;
    ac.strokeStyle = warm
      ? `rgba(132, 82, 42, ${0.14 + rng() * 0.24})`
      : `rgba(22, 10, 5, ${0.22 + rng() * 0.26})`;
    ac.lineWidth = 1.0 + rng() * 3.2;
    hc.strokeStyle = warm ? 'rgba(155,155,155,0.25)' : 'rgba(96,96,96,0.28)';
    hc.lineWidth = ac.lineWidth;
    ac.beginPath();
    hc.beginPath();
    for (let y = 0; y <= S; y += 16) {
      const wave = Math.sin(y * 0.032 + i * 0.7) * 10 + Math.cos(y * 0.015 + i * 0.3) * 6;
      if (y === 0) { ac.moveTo(x0 + wave, y); hc.moveTo(x0 + wave, y); }
      else { ac.lineTo(x0 + wave, y); hc.lineTo(x0 + wave, y); }
    }
    ac.stroke();
    hc.stroke();
  }

  const map = toTex(alb, renderer, true);
  const normalMap = toTex(buildNormalFromHeight(hgt, 1.4), renderer, false);
  [map, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  });
  return { map, normalMap };
}

/** High-resolution 512x512 Victorian mariner's pocket compass dial with fine patina */
function makeCompassDialPBR(renderer) {
  const S = 512;
  const cv = makeCanvas(S, S);
  const hgt = makeCanvas(S, S);
  const c = cv.getContext('2d');
  const hc = hgt.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  const rng = createRNG(1894);

  const g = c.createRadialGradient(cx, cy - 16, 18, cx, cy, S * 0.49);
  g.addColorStop(0, '#ebe0c4');
  g.addColorStop(0.58, '#cfc09b');
  g.addColorStop(0.86, '#9c865d');
  g.addColorStop(1, '#5d4a2c');
  c.fillStyle = g;
  c.beginPath(); c.arc(cx, cy, S * 0.49, 0, Math.PI * 2); c.fill();

  hc.fillStyle = 'rgb(138,138,138)';
  hc.fillRect(0, 0, S, S);

  // Subtle parchment foxing spots & radial hairline sheen
  for (let i = 0; i < 65; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * S * 0.44;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    const sr = 2 + rng() * 11;
    const fg = c.createRadialGradient(x, y, 0.5, x, y, sr);
    fg.addColorStop(0, 'rgba(96, 68, 34, 0.14)');
    fg.addColorStop(1, 'rgba(96, 68, 34, 0)');
    c.fillStyle = fg;
    c.fillRect(x - sr, y - sr, sr * 2, sr * 2);
  }

  // Concentric engraved brass rings
  const rings = [
    { r: S * 0.46, w: 4.5, col: 'rgba(34, 22, 10, 0.78)' },
    { r: S * 0.42, w: 1.6, col: 'rgba(54, 36, 16, 0.56)' },
    { r: S * 0.365, w: 2.2, col: 'rgba(34, 22, 10, 0.72)' },
    { r: S * 0.285, w: 1.2, col: 'rgba(84, 58, 28, 0.45)' },
    { r: S * 0.14, w: 1.0, col: 'rgba(84, 58, 28, 0.35)' },
  ];
  rings.forEach((rg) => {
    c.strokeStyle = rg.col;
    c.lineWidth = rg.w;
    c.beginPath(); c.arc(cx, cy, rg.r, 0, Math.PI * 2); c.stroke();
    hc.strokeStyle = 'rgb(96,96,96)';
    hc.lineWidth = rg.w + 1;
    hc.beginPath(); hc.arc(cx, cy, rg.r, 0, Math.PI * 2); hc.stroke();
  });

  // 72 fine 5-degree graduations
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
    const isCard = i % 18 === 0;
    const isMajor = i % 6 === 0;
    const r0 = isCard ? S * 0.368 : isMajor ? S * 0.382 : S * 0.398;
    const r1 = S * 0.42;
    c.strokeStyle = isCard ? '#6b1912' : 'rgba(30, 20, 10, 0.74)';
    c.lineWidth = isCard ? 3.8 : isMajor ? 2.2 : 1.1;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.stroke();
  }

  // Fine outer degree numerals (30, 60, 120...)
  c.font = `600 13px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(42, 28, 14, 0.76)';
  [30, 60, 120, 150, 210, 240, 300, 330].forEach((deg) => {
    const a = (deg * Math.PI) / 180 - Math.PI / 2;
    const rx = cx + Math.cos(a) * S * 0.442;
    const ry = cy + Math.sin(a) * S * 0.442;
    c.save();
    c.translate(rx, ry);
    c.rotate(a + Math.PI / 2);
    c.fillText(String(deg), 0, 0);
    c.restore();
  });

  // Ornate 16-point split-shaded mariner's compass rose
  const drawRosePoint = (angle, len, halfW, colDark, colLight) => {
    c.save();
    c.translate(cx, cy);
    c.rotate(angle);
    c.fillStyle = colLight;
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(halfW, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.fillStyle = colDark;
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(-halfW, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.restore();
  };

  for (let i = 0; i < 8; i++) {
    drawRosePoint((i * Math.PI) / 4 + Math.PI / 8, S * 0.16, 8, '#3b2b18', '#8d7247');
  }
  for (let i = 0; i < 8; i++) {
    const isCard = i % 2 === 0;
    const len = isCard ? S * 0.255 : S * 0.195;
    const hw = isCard ? 16 : 11;
    if (i === 0) drawRosePoint(0, len, hw, '#5d140e', '#9e2e24');
    else drawRosePoint((i * Math.PI) / 4, len, hw, '#1f160d', '#a58a58');
  }

  // Subtle etched city mark
  c.font = `600 12px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  c.fillStyle = 'rgba(54, 38, 20, 0.56)';
  c.fillText('LONDON', cx, cy + S * 0.175);
  c.font = `500 10px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono", monospace')}`;
  c.fillText('1894', cx, cy + S * 0.205);

  // Cardinal serif marks
  c.font = `700 32px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  c.fillStyle = '#751c14'; c.fillText('N', cx, cy - S * 0.315);
  c.fillStyle = '#20160b';
  c.fillText('S', cx, cy + S * 0.315);
  c.fillText('E', cx + S * 0.318, cy + 2);
  c.fillText('W', cx - S * 0.318, cy + 2);

  return {
    map: toTex(cv, renderer, true),
    normalMap: toTex(buildNormalFromHeight(hgt, 1.4), renderer, false),
  };
}

/** Paired 256x256 embossed antique sovereign coin (albedo + normal + roughness) */
function makeCoinPBR(renderer) {
  const S = 256;
  const alb = makeCanvas(S, S);
  const hgt = makeCanvas(S, S);
  const rgh = makeCanvas(S, S);
  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const rc = rgh.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;

  // Recessed dark tarnished bronze field
  const bg = ac.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, S * 0.5);
  bg.addColorStop(0, '#c69d4f');
  bg.addColorStop(0.55, '#86632a');
  bg.addColorStop(1, '#3d2a0f');
  ac.fillStyle = bg;
  ac.beginPath(); ac.arc(cx, cy, S * 0.495, 0, Math.PI * 2); ac.fill();
  hc.fillStyle = 'rgb(76,76,76)';
  hc.fillRect(0, 0, S, S);
  rc.fillStyle = 'rgb(138,138,138)';
  rc.fillRect(0, 0, S, S);

  // Raised outer bevel rim + denticle beaded border
  ac.strokeStyle = '#efd189';
  ac.lineWidth = 10;
  ac.beginPath(); ac.arc(cx, cy, S * 0.46, 0, Math.PI * 2); ac.stroke();
  hc.strokeStyle = 'rgb(235,235,235)';
  hc.lineWidth = 10;
  hc.beginPath(); hc.arc(cx, cy, S * 0.46, 0, Math.PI * 2); hc.stroke();
  rc.strokeStyle = 'rgb(52,52,52)';
  rc.lineWidth = 10;
  rc.beginPath(); rc.arc(cx, cy, S * 0.46, 0, Math.PI * 2); rc.stroke();

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const bx = cx + Math.cos(a) * S * 0.415;
    const by = cy + Math.sin(a) * S * 0.415;
    ac.fillStyle = '#e5c172';
    ac.beginPath(); ac.arc(bx, by, 2.7, 0, Math.PI * 2); ac.fill();
    hc.fillStyle = 'rgb(220,220,220)';
    hc.beginPath(); hc.arc(bx, by, 3.0, 0, Math.PI * 2); hc.fill();
  }

  // Subtle curved legend ring
  const legend = '· VERITAS · FORTUNA · REGNUM · 1889 ';
  ac.font = `600 13px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  hc.font = `600 13px ${getResolvedFont('--font-cinzel', '"Cinzel", Georgia, serif')}`;
  ac.textAlign = 'center'; hc.textAlign = 'center';
  ac.textBaseline = 'middle'; hc.textBaseline = 'middle';
  ac.fillStyle = '#e5c47a';
  hc.fillStyle = 'rgb(212,212,212)';
  for (let i = 0; i < legend.length; i++) {
    const a = (i / legend.length) * Math.PI * 2 - Math.PI / 2;
    const lx = cx + Math.cos(a) * S * 0.345;
    const ly = cy + Math.sin(a) * S * 0.345;
    ac.save(); ac.translate(lx, ly); ac.rotate(a + Math.PI / 2); ac.fillText(legend[i], 0, 0); ac.restore();
    hc.save(); hc.translate(lx, ly); hc.rotate(a + Math.PI / 2); hc.fillText(legend[i], 0, 0); hc.restore();
  }

  // Inner embossed ring
  ac.strokeStyle = '#d7b266';
  ac.lineWidth = 3;
  ac.beginPath(); ac.arc(cx, cy, S * 0.275, 0, Math.PI * 2); ac.stroke();
  hc.strokeStyle = 'rgb(208,208,208)';
  hc.lineWidth = 3.5;
  hc.beginPath(); hc.arc(cx, cy, S * 0.275, 0, Math.PI * 2); hc.stroke();

  // Deeply sculpted sovereign emblem: subtle crescent moon + four-pointed star
  const drawCrescent = (ctx, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx - 4, cy + 4, 38, 0.35 * Math.PI, 1.85 * Math.PI, false);
    ctx.arc(cx + 10, cy - 6, 30, 1.78 * Math.PI, 0.42 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
  };
  drawCrescent(ac, '#eed088');
  drawCrescent(hc, 'rgb(238,238,238)');
  drawCrescent(rc, 'rgb(48,48,48)');

  const drawStar = (ctx, sx, sy, rOut, rIn, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      if (i === 0) ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      else ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawStar(ac, cx + 16, cy - 14, 24, 6, '#f6e0a4');
  drawStar(hc, cx + 16, cy - 14, 24, 6, 'rgb(248,248,248)');
  drawStar(rc, cx + 16, cy - 14, 24, 6, 'rgb(44,44,44)');

  // Reeded coin edge normal strip
  const eHgt = makeCanvas(256, 32);
  const ehc = eHgt.getContext('2d');
  for (let x = 0; x < 256; x += 4) {
    ehc.fillStyle = x % 8 === 0 ? 'rgb(230,230,230)' : 'rgb(64,64,64)';
    ehc.fillRect(x, 0, 2, 32);
  }
  const edgeNormal = toTex(buildNormalFromHeight(eHgt, 2.2), renderer, false);
  edgeNormal.wrapS = THREE.RepeatWrapping;

  return {
    map: toTex(alb, renderer, true),
    normalMap: toTex(buildNormalFromHeight(hgt, 2.8), renderer, false),
    roughnessMap: toTex(rgh, renderer, false),
    edgeNormal,
  };
}

/** Ultra-crisp 1024x640 aged deckled cotton-rag memo slip with high-contrast readable ink */
function makeSlipPBR(renderer) {
  const W = 1024;
  const H = 640;
  const alb = makeCanvas(W, H);
  const hgt = makeCanvas(W, H);
  const alpha = makeCanvas(W, H);
  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const lc = alpha.getContext('2d');
  const rng = createRNG(2026);

  // Deckled fibrous tear perimeter mask
  lc.fillStyle = '#000';
  lc.fillRect(0, 0, W, H);
  lc.fillStyle = '#fff';
  lc.beginPath();
  const pad = 28;
  for (let x = pad; x <= W - pad; x += 14) {
    const y = pad + (rng() - 0.5) * 11;
    if (x === pad) lc.moveTo(x, y); else lc.lineTo(x, y);
  }
  for (let y = pad; y <= H - pad; y += 14) lc.lineTo(W - pad + (rng() - 0.5) * 11, y);
  for (let x = W - pad; x >= pad; x -= 14) lc.lineTo(x, H - pad + (rng() - 0.5) * 11);
  for (let y = H - pad; y >= pad; y -= 14) lc.lineTo(pad + (rng() - 0.5) * 11, y);
  lc.closePath();
  lc.fill();

  // Slightly brighter warm rag base for effortless legibility against dark leather
  ac.fillStyle = '#dcd0b4';
  ac.fillRect(0, 0, W, H);
  hc.fillStyle = 'rgb(128,128,128)';
  hc.fillRect(0, 0, W, H);

  const vg = ac.createRadialGradient(W * 0.48, H * 0.42, 48, W * 0.5, H * 0.5, W * 0.58);
  vg.addColorStop(0, 'rgba(255, 250, 236, 0.34)');
  vg.addColorStop(0.72, 'rgba(130, 96, 56, 0.10)');
  vg.addColorStop(1, 'rgba(46, 28, 12, 0.40)');
  ac.fillStyle = vg;
  ac.fillRect(0, 0, W, H);

  // Subtle laid paper fiber grain
  for (let i = 0; i < 620; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 8 + rng() * 24;
    ac.strokeStyle = rng() > 0.5 ? 'rgba(255,248,228,0.07)' : 'rgba(62,42,20,0.06)';
    ac.lineWidth = 1.4;
    ac.beginPath(); ac.moveTo(x, y); ac.lineTo(x + len, y + (rng() - 0.5) * 5); ac.stroke();
    hc.strokeStyle = rng() > 0.5 ? 'rgba(148,148,148,0.16)' : 'rgba(110,110,110,0.16)';
    hc.beginPath(); hc.moveTo(x, y); hc.lineTo(x + len, y + (rng() - 0.5) * 5); hc.stroke();
  }

  // Clean ruled ledger lines (no distracting ring stain or title header!)
  ac.strokeStyle = 'rgba(122, 32, 24, 0.22)';
  ac.lineWidth = 2.6;
  ac.beginPath(); ac.moveTo(64, 108); ac.lineTo(W - 64, 108); ac.stroke();
  ac.strokeStyle = 'rgba(72, 50, 28, 0.18)';
  ac.lineWidth = 2.0;
  for (let y = 236; y < H - 72; y += 110) {
    ac.beginPath(); ac.moveTo(64, y); ac.lineTo(W - 64, y); ac.stroke();
  }

  // Crisp, high-contrast dark iron-gall handwriting sized for effortless legibility on desktop & laptop!
  ac.fillStyle = '#120b05';
  ac.font = `italic 700 88px ${getResolvedFont('--font-cormorant-garamond', '"Cormorant Garamond", Georgia, serif')}`;
  ac.fillText('Beware the', 68, 222);
  ac.fillText('unobserved cache.', 68, 332);
  ac.fillText('Measure p99 first.', 68, 442);

  // Crisp crimson underline beneath "p99 first"
  ac.strokeStyle = '#8b1f18';
  ac.lineWidth = 5.5;
  ac.beginPath();
  ac.moveTo(356, 460);
  ac.quadraticCurveTo(494, 468, 634, 458);
  ac.stroke();

  ac.fillStyle = 'rgba(36, 22, 10, 0.86)';
  ac.font = `italic 700 46px ${getResolvedFont('--font-cormorant-garamond', '"Cormorant Garamond", Georgia, serif')}`;
  ac.fillText('— K.G.', W - 210, H - 64);

  return {
    map: toTex(alb, renderer, true),
    normalMap: toTex(buildNormalFromHeight(hgt, 1.0), renderer, false),
    alphaMap: toTex(alpha, renderer, false),
  };
}

/** 512x512 deeply-embossed crimson wax seal face PBR (velvet sunken basin + glossy rim + sigil) */
function makeWaxSealPBR(renderer) {
  const S = 512;
  const alb = makeCanvas(S, S);
  const hgt = makeCanvas(S, S);
  const rgh = makeCanvas(S, S);
  const ac = alb.getContext('2d');
  const hc = hgt.getContext('2d');
  const rc = rgh.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;

  // Glossy raised outer molten rim
  const og = ac.createRadialGradient(cx, cy, S * 0.22, cx, cy, S * 0.5);
  og.addColorStop(0, '#490c0a');
  og.addColorStop(0.62, '#621310');
  og.addColorStop(0.76, '#8f241f');
  og.addColorStop(0.92, '#731814');
  og.addColorStop(1, '#3b0908');
  ac.fillStyle = og;
  ac.fillRect(0, 0, S, S);

  // Height map: sunken center stamp basin, high swollen molten lip
  const hg = hc.createRadialGradient(cx, cy, S * 0.24, cx, cy, S * 0.5);
  hg.addColorStop(0, 'rgb(88,88,88)');
  hg.addColorStop(0.60, 'rgb(86,86,86)');
  hg.addColorStop(0.74, 'rgb(232,232,232)');
  hg.addColorStop(0.94, 'rgb(208,208,208)');
  hg.addColorStop(1, 'rgb(120,120,120)');
  hc.fillStyle = hg;
  hc.fillRect(0, 0, S, S);

  // Roughness map: matte velvet recessed basin vs glassy outer lip
  const rg = rc.createRadialGradient(cx, cy, S * 0.2, cx, cy, S * 0.5);
  rg.addColorStop(0, 'rgb(112,112,112)');
  rg.addColorStop(0.64, 'rgb(108,108,108)');
  rg.addColorStop(0.76, 'rgb(42,42,42)');
  rg.addColorStop(1, 'rgb(64,64,64)');
  rc.fillStyle = rg;
  rc.fillRect(0, 0, S, S);

  // Crisp raised inner beaded stamp ring
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const x = cx + Math.cos(a) * S * 0.295;
    const y = cy + Math.sin(a) * S * 0.295;
    ac.fillStyle = '#9b2d26';
    ac.beginPath(); ac.arc(x, y, 5.2, 0, Math.PI * 2); ac.fill();
    hc.fillStyle = 'rgb(225,225,225)';
    hc.beginPath(); hc.arc(x, y, 6.2, 0, Math.PI * 2); hc.fill();
    rc.fillStyle = 'rgb(48,48,48)';
    rc.beginPath(); rc.arc(x, y, 5.6, 0, Math.PI * 2); rc.fill();
  }

  // Inner embossed rim circle
  [ac, hc, rc].forEach((ctx, idx) => {
    ctx.strokeStyle = idx === 0 ? '#a3322a' : idx === 1 ? 'rgb(226,226,226)' : 'rgb(46,46,46)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.245, 0, Math.PI * 2); ctx.stroke();
  });

  // Raised embossed astrolabe 4-point star + central ring sigil
  const drawSigil = (ctx, fill, stroke) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? S * 0.195 : S * 0.048;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.11, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.028, 0, Math.PI * 2); ctx.fill();
  };
  drawSigil(ac, '#a8362d', '#9e2e26');
  drawSigil(hc, 'rgb(245,245,245)', 'rgb(220,220,220)');
  drawSigil(rc, 'rgb(42,42,42)', 'rgb(52,52,52)');

  return {
    map: toTex(alb, renderer, true),
    normalMap: toTex(buildNormalFromHeight(hgt, 3.6), renderer, false),
    roughnessMap: toTex(rgh, renderer, false),
  };
}

/** Build a fine draped antique-brass link chain along a 3D curve */
function buildDrapedChain(points, linkCount, linkRadius, tubeRadius, mat, disposables) {
  const curve = new THREE.CatmullRomCurve3(points);
  const linkGeo = new THREE.TorusGeometry(linkRadius, tubeRadius, 6, 12);
  const mesh = new THREE.InstancedMesh(linkGeo, mat, linkCount);
  mesh.castShadow = true;
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < linkCount; i++) {
    const t = i / Math.max(1, linkCount - 1);
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t);
    dummy.position.copy(pt);
    dummy.position.z += 0.015;
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);
    // Alternate link orientation slightly for authentic linked look
    if (i % 2 === 1) dummy.rotateX(0.95);
    else dummy.rotateX(0.18);
    // Ensure link lies naturally flush over the desk
    if (Math.abs(up.dot(tan)) > 0.9) dummy.rotateY(0.2);
    dummy.scale.set(1.25, 0.85, 1.0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  disposables.push(linkGeo);
  return mesh;
}

/** Helper to place a soft grounded AO disc right underneath a prop */
function makeShadowDisc(w, h, z, shadowGeo, shadowMat) {
  const m = new THREE.Mesh(shadowGeo, shadowMat);
  m.scale.set(w, h, 1);
  m.position.z = z;
  return m;
}

/**
 * Heirloom Victorian 3D desk clutter resting around the diary margins:
 * 1. Pocket compass with curved dome crystal, knurled crown, hinge & draped brass chain
 * 2. Three tarnished embossed gold sovereign coins (paired PBR relief + reeded edge)
 * 3. Deckled, corner-curled MEMO · IV rag slip pinned with an antique brass wire clip
 * 4. Brass-rimmed crystal monocle / loupe on a draped fine brass chain (upper-right)
 * 5. Ornate quatrefoil-bow skeleton key with lathe baluster stem & notched cruciform bit
 * 6. Turned-walnut wax seal stamp (laid on its side to show grain & brass ferrule)
 * 7. Deeply-embossed crimson wax seal + 3 cooled wax drops + hexagonal wax stick with charred tip
 */
export function create3DDeskClutter(renderer) {
  const group = new THREE.Group();
  const disposables = [];

  // Shared PBR material library
  const agedBrassPBR = createAgedBrassPBR(renderer);
  const walnutPBR = createWalnutPBR(renderer);
  const contactTex = makeContactShadowTexture(renderer);
  const glintTex = makeGlassGlintTexture(renderer);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe3c278,
    map: agedBrassPBR.map,
    normalMap: agedBrassPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: agedBrassPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.92,
  });
  const oldBrassMat = new THREE.MeshStandardMaterial({
    color: 0xb28f4e,
    map: agedBrassPBR.map,
    normalMap: agedBrassPBR.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: agedBrassPBR.roughnessMap,
    roughness: 0.88,
    metalness: 0.88,
  });
  const walnutMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8a48a,
    map: walnutPBR.map,
    normalMap: walnutPBR.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.52,
    clearcoatRoughness: 0.22,
  });
  const crimsonStickMat = new THREE.MeshPhysicalMaterial({
    color: 0x731814,
    roughness: 0.30,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });
  const waxDropMat = new THREE.MeshPhysicalMaterial({
    color: 0x7d1c17,
    roughness: 0.16,
    metalness: 0.03,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
  });
  const charredMat = new THREE.MeshStandardMaterial({
    color: 0x190b08,
    roughness: 0.72,
    metalness: 0.06,
  });
  const domeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f2e6,
    transparent: true,
    opacity: 0.11,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });
  const glintMat = new THREE.MeshBasicMaterial({
    map: glintTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const aoMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const aoPlaneGeo = new THREE.PlaneGeometry(1, 1);

  disposables.push(
    agedBrassPBR.map, agedBrassPBR.normalMap, agedBrassPBR.roughnessMap,
    walnutPBR.map, walnutPBR.normalMap, contactTex, glintTex,
    brassMat, oldBrassMat, walnutMat, crimsonStickMat, waxDropMat, charredMat,
    domeGlassMat, glintMat, aoMat, aoPlaneGeo
  );

  /* =====================================================================
     1. ANTIQUE VICTORIAN POCKET COMPASS (Left Margin + Draped Brass Chain)
     ===================================================================== */
  const compass = new THREE.Group();
  const dialPBR = makeCompassDialPBR(renderer);
  const dialMat = new THREE.MeshStandardMaterial({
    map: dialPBR.map,
    normalMap: dialPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.76,
    metalness: 0.08,
  });
  disposables.push(dialPBR.map, dialPBR.normalMap, dialMat);

  compass.add(makeShadowDisc(1.95, 2.05, 0.002, aoPlaneGeo, aoMat));

  // Stepped lathe-turned pocket watch compass case
  const caseGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.58, 0.0),
    new THREE.Vector2(0.66, 0.03),
    new THREE.Vector2(0.69, 0.09),
    new THREE.Vector2(0.67, 0.16),
    new THREE.Vector2(0.64, 0.21),
    new THREE.Vector2(0.57, 0.23),
    new THREE.Vector2(0.55, 0.18),
  ], 48);
  caseGeo.rotateX(Math.PI / 2);
  const caseMesh = new THREE.Mesh(caseGeo, brassMat);
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  compass.add(caseMesh);

  // Subtle brass bezel rim ring
  const bezelGeo = new THREE.TorusGeometry(0.59, 0.045, 14, 48);
  const bezel = new THREE.Mesh(bezelGeo, brassMat);
  bezel.position.z = 0.215;
  bezel.castShadow = true;
  compass.add(bezel);

  // Side hinged cover knuckle at 9 o'clock
  const hingeGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.28, 12);
  const hinge = new THREE.Mesh(hingeGeo, oldBrassMat);
  hinge.position.set(-0.68, 0.0, 0.11);
  hinge.castShadow = true;
  compass.add(hinge);

  // Aged cartographic dial face
  const cDialGeo = new THREE.CircleGeometry(0.555, 48);
  const cDial = new THREE.Mesh(cDialGeo, dialMat);
  cDial.position.z = 0.182;
  compass.add(cDial);

  // Sculpted diamond-section blued-steel compass needle
  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.205;
  const nNorthGeo = new THREE.ConeGeometry(0.056, 0.40, 4);
  nNorthGeo.scale(1.0, 1.0, 0.35);
  const nNorthMat = new THREE.MeshStandardMaterial({ color: 0x1a315a, metalness: 0.90, roughness: 0.20 });
  const nNorth = new THREE.Mesh(nNorthGeo, nNorthMat);
  nNorth.position.y = 0.185;
  needlePivot.add(nNorth);

  const nSouthGeo = new THREE.ConeGeometry(0.048, 0.34, 4);
  nSouthGeo.scale(1.0, 1.0, 0.35);
  nSouthGeo.rotateZ(Math.PI);
  const nSouth = new THREE.Mesh(nSouthGeo, brassMat);
  nSouth.position.y = -0.155;
  needlePivot.add(nSouth);

  const capGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.048),
    new THREE.Vector2(0.036, 0.040),
    new THREE.Vector2(0.068, 0.015),
    new THREE.Vector2(0.072, 0.0),
  ], 18);
  capGeo.rotateX(Math.PI / 2);
  needlePivot.add(new THREE.Mesh(capGeo, brassMat));
  compass.add(needlePivot);

  // Curved dome crystal glass lens + crisp crescent specular reflection
  const domeGeo = new THREE.SphereGeometry(0.56, 32, 16, 0, Math.PI * 2, 0, 0.42);
  domeGeo.rotateX(Math.PI / 2);
  domeGeo.scale(1.0, 1.0, 0.28);
  const dome = new THREE.Mesh(domeGeo, domeGlassMat);
  dome.position.z = 0.11;
  compass.add(dome);

  const cGlintGeo = new THREE.PlaneGeometry(0.98, 0.98);
  const cGlint = new THREE.Mesh(cGlintGeo, glintMat);
  cGlint.position.z = 0.268;
  compass.add(cGlint);

  // Fluted/knurled winding crown + bow loop
  const neckGeo = new THREE.CylinderGeometry(0.088, 0.095, 0.16, 20);
  const neck = new THREE.Mesh(neckGeo, brassMat);
  neck.position.set(0, 0.72, 0.11);
  neck.castShadow = true;
  compass.add(neck);

  const crownGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.07, 16);
  const crown = new THREE.Mesh(crownGeo, oldBrassMat);
  crown.position.set(0, 0.80, 0.11);
  compass.add(crown);

  const bowGeo = new THREE.TorusGeometry(0.20, 0.030, 10, 28);
  const bow = new THREE.Mesh(bowGeo, brassMat);
  bow.position.set(0, 0.96, 0.11);
  bow.castShadow = true;
  compass.add(bow);

  // Graceful draped watch chain sweeping upward-left off compass bow
  const compassChain = buildDrapedChain(
    [
      new THREE.Vector3(-0.18, 1.02, 0.06),
      new THREE.Vector3(-0.46, 1.38, 0.02),
      new THREE.Vector3(-0.74, 1.92, 0.02),
      new THREE.Vector3(-0.62, 2.52, 0.02),
    ],
    22, 0.055, 0.015, oldBrassMat, disposables
  );
  compass.add(compassChain);
  group.add(compass);
  disposables.push(caseGeo, bezelGeo, hingeGeo, cDialGeo, nNorthGeo, nNorthMat, nSouthGeo, capGeo, domeGeo, cGlintGeo, neckGeo, crownGeo, bowGeo);

  /* =====================================================================
     2. THREE TARNISHED EMBOSSED SOVEREIGN COINS (Reeded + Relief PBR)
     ===================================================================== */
  const coinPBR = makeCoinPBR(renderer);
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinPBR.map,
    normalMap: coinPBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: coinPBR.roughnessMap,
    roughness: 0.9,
    metalness: 0.88,
  });
  const coinEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xa4803b,
    normalMap: coinPBR.edgeNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    metalness: 0.92,
    roughness: 0.36,
  });
  const coinGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.044, 36);
  coinGeo.rotateX(Math.PI / 2);
  const coinMats = [coinEdgeMat, coinFaceMat, coinFaceMat];
  const makeCoin = (rotZ, tiltX = 0, tiltY = 0) => {
    const cg = new THREE.Group();
    cg.add(makeShadowDisc(0.72, 0.72, -0.018, aoPlaneGeo, aoMat));
    const cm = new THREE.Mesh(coinGeo, coinMats);
    cm.castShadow = true;
    cm.receiveShadow = true;
    cm.rotation.set(tiltX, tiltY, rotZ);
    cg.add(cm);
    return cg;
  };
  const coinA = makeCoin(0.45);
  const coinB = makeCoin(-0.82, 0.08, -0.10);
  const coinC = makeCoin(1.25);
  group.add(coinA, coinB, coinC);
  disposables.push(coinPBR.map, coinPBR.normalMap, coinPBR.roughnessMap, coinPBR.edgeNormal, coinFaceMat, coinEdgeMat, coinGeo);

  /* =====================================================================
     3. DECKLED, CORNER-CURLED MEMO · IV SLIP + BRASS PAPERCLIP
     ===================================================================== */
  const slipGrp = new THREE.Group();
  const slipPBR = makeSlipPBR(renderer);
  const slipMat = new THREE.MeshStandardMaterial({
    map: slipPBR.map,
    normalMap: slipPBR.normalMap,
    normalScale: new THREE.Vector2(0.14, 0.14),
    alphaMap: slipPBR.alphaMap,
    alphaTest: 0.5,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const slipGeo = new THREE.PlaneGeometry(1.74, 1.10, 14, 10);
  const spos = slipGeo.attributes.position;
  for (let i = 0; i < spos.count; i++) {
    const x = spos.getX(i);
    const y = spos.getY(i);
    const nx = (x + 0.87) / 1.74;
    const ny = (y + 0.55) / 1.10;
    // Gently curl bottom-left corner upward off the desk blotter
    const curl = Math.pow(Math.max(0, 1 - nx) * Math.max(0, 1 - ny), 1.8) * 0.14;
    const ripple = Math.sin(nx * Math.PI) * Math.cos(ny * Math.PI) * 0.014;
    spos.setZ(i, 0.016 + curl + ripple);
  }
  spos.needsUpdate = true;
  slipGeo.computeVertexNormals();

  slipGrp.add(makeShadowDisc(2.05, 1.38, 0.002, aoPlaneGeo, aoMat));
  const slipMesh = new THREE.Mesh(slipGeo, slipMat);
  slipMesh.castShadow = true;
  slipMesh.receiveShadow = true;
  slipGrp.add(slipMesh);

  // Bent antique brass wire paperclip pinning the clean top-center rag margin (clear of MEMO · IV and body text)
  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.38, 0.040),
    new THREE.Vector3(-0.04, 0.56, 0.044),
    new THREE.Vector3(0.05, 0.57, 0.044),
    new THREE.Vector3(0.06, 0.35, 0.036),
    new THREE.Vector3(-0.02, 0.34, 0.036),
    new THREE.Vector3(-0.03, 0.48, 0.039),
  ]);
  const clipGeo = new THREE.TubeGeometry(clipCurve, 28, 0.014, 7, false);
  const paperClip = new THREE.Mesh(clipGeo, brassMat);
  paperClip.castShadow = true;
  slipGrp.add(paperClip);

  slipGrp.rotation.z = -0.15;
  group.add(slipGrp);
  disposables.push(slipPBR.map, slipPBR.normalMap, slipPBR.alphaMap, slipMat, slipGeo, clipGeo);

  /* =====================================================================
     4. BRASS-RIMMED CRYSTAL MONOCLE + DRAPED CHAIN (Upper-Right Desk)
     ===================================================================== */
  const monocle = new THREE.Group();
  monocle.add(makeShadowDisc(1.38, 1.38, 0.002, aoPlaneGeo, aoMat));

  const mRimGeo = new THREE.TorusGeometry(0.46, 0.036, 12, 40);
  const mRim = new THREE.Mesh(mRimGeo, brassMat);
  mRim.position.z = 0.06;
  mRim.castShadow = true;
  monocle.add(mRim);

  const mInnerGeo = new THREE.TorusGeometry(0.42, 0.016, 8, 36);
  const mInner = new THREE.Mesh(mInnerGeo, oldBrassMat);
  mInner.position.z = 0.065;
  monocle.add(mInner);

  // Subtle curved monocle lens + glint
  const mLensGeo = new THREE.SphereGeometry(0.44, 28, 14, 0, Math.PI * 2, 0, 0.36);
  mLensGeo.rotateX(Math.PI / 2);
  mLensGeo.scale(1.0, 1.0, 0.24);
  const mLens = new THREE.Mesh(mLensGeo, domeGlassMat);
  mLens.position.z = 0.012;
  monocle.add(mLens);

  const mGlintGeo = new THREE.PlaneGeometry(0.76, 0.76);
  const mGlint = new THREE.Mesh(mGlintGeo, glintMat);
  mGlint.position.z = 0.095;
  monocle.add(mGlint);

  // Tiny mounting eye-lug at top of monocle rim
  const mLugGeo = new THREE.TorusGeometry(0.065, 0.018, 8, 16);
  const mLug = new THREE.Mesh(mLugGeo, brassMat);
  mLug.position.set(0.36, 0.34, 0.055);
  monocle.add(mLug);

  // Delicate looped chain drifting down-right off monocle rim
  const monocleChain = buildDrapedChain(
    [
      new THREE.Vector3(0.40, 0.36, 0.04),
      new THREE.Vector3(0.68, 0.14, 0.02),
      new THREE.Vector3(0.74, -0.34, 0.02),
      new THREE.Vector3(0.48, -0.78, 0.02),
    ],
    20, 0.046, 0.013, brassMat, disposables
  );
  monocle.add(monocleChain);
  group.add(monocle);
  disposables.push(mRimGeo, mInnerGeo, mLensGeo, mGlintGeo, mLugGeo);

  /* =====================================================================
     5. ORNATE VICTORIAN QUATREFOIL SKELETON KEY (Right Mid Margin)
     ===================================================================== */
  const keyGrp = new THREE.Group();
  keyGrp.add(makeShadowDisc(0.95, 2.25, 0.002, aoPlaneGeo, aoMat));

  // Decorative quatrefoil Gothic bow (outer ring + 4 interlocking filigree lobes)
  const bowOuterGeo = new THREE.TorusGeometry(0.24, 0.032, 10, 28);
  const bowOuter = new THREE.Mesh(bowOuterGeo, oldBrassMat);
  bowOuter.position.set(0, 0.78, 0.07);
  bowOuter.castShadow = true;
  keyGrp.add(bowOuter);

  const lobeGeo = new THREE.TorusGeometry(0.11, 0.022, 8, 18);
  [[0, 0.90], [0, 0.66], [-0.12, 0.78], [0.12, 0.78]].forEach(([lx, ly]) => {
    const lobe = new THREE.Mesh(lobeGeo, brassMat);
    lobe.position.set(lx, ly, 0.072);
    lobe.castShadow = true;
    keyGrp.add(lobe);
  });

  // Lathe-turned baluster barrel with collars & decorative mid knop
  const shaftGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.056, -0.76),
    new THREE.Vector2(0.068, -0.68),
    new THREE.Vector2(0.044, -0.58),
    new THREE.Vector2(0.044, -0.10),
    new THREE.Vector2(0.074, -0.02),
    new THREE.Vector2(0.050, 0.06),
    new THREE.Vector2(0.046, 0.34),
    new THREE.Vector2(0.088, 0.42),
    new THREE.Vector2(0.095, 0.48),
    new THREE.Vector2(0.066, 0.54),
  ], 18);
  const shaft = new THREE.Mesh(shaftGeo, oldBrassMat);
  shaft.position.z = 0.07;
  shaft.castShadow = true;
  keyGrp.add(shaft);

  // Brass neck accent collar ring
  const collarRingGeo = new THREE.TorusGeometry(0.084, 0.018, 8, 18);
  collarRingGeo.rotateX(Math.PI / 2);
  const collarRing = new THREE.Mesh(collarRingGeo, brassMat);
  collarRing.position.set(0, 0.46, 0.07);
  keyGrp.add(collarRing);

  // Extruded beveled skeleton-key bit with cruciform notched ward teeth
  const bitShape = new THREE.Shape();
  bitShape.moveTo(0.03, -0.44);
  bitShape.lineTo(0.29, -0.44);
  bitShape.lineTo(0.29, -0.52);
  bitShape.lineTo(0.22, -0.52);
  bitShape.lineTo(0.22, -0.59);
  bitShape.lineTo(0.29, -0.59);
  bitShape.lineTo(0.29, -0.69);
  bitShape.lineTo(0.18, -0.69);
  bitShape.lineTo(0.18, -0.61);
  bitShape.lineTo(0.12, -0.61);
  bitShape.lineTo(0.12, -0.69);
  bitShape.lineTo(0.03, -0.69);
  bitShape.closePath();

  const bitHole = new THREE.Path();
  bitHole.moveTo(0.09, -0.50);
  bitHole.lineTo(0.16, -0.50);
  bitHole.lineTo(0.16, -0.56);
  bitHole.lineTo(0.09, -0.56);
  bitHole.closePath();
  bitShape.holes.push(bitHole);

  const bitGeo = new THREE.ExtrudeGeometry(bitShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  bitGeo.translate(0, 0, -0.022);
  const keyBit = new THREE.Mesh(bitGeo, oldBrassMat);
  keyBit.position.z = 0.07;
  keyBit.castShadow = true;
  keyGrp.add(keyBit);

  keyGrp.rotation.z = 0.50;
  group.add(keyGrp);
  disposables.push(bowOuterGeo, lobeGeo, shaftGeo, collarRingGeo, bitGeo);

  /* =====================================================================
     6. TURNED-WALNUT WAX SEAL STAMP (Laid Angled On Side!)
     ===================================================================== */
  const stamp = new THREE.Group();
  stamp.add(makeShadowDisc(1.55, 0.95, 0.002, aoPlaneGeo, aoMat));

  const stampBody = new THREE.Group();
  const dieGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.30, 0.0),
    new THREE.Vector2(0.31, 0.07),
    new THREE.Vector2(0.20, 0.20),
    new THREE.Vector2(0.15, 0.34),
    new THREE.Vector2(0.19, 0.39),
    new THREE.Vector2(0.16, 0.44),
  ], 28);
  const dieMesh = new THREE.Mesh(dieGeo, brassMat);
  dieMesh.castShadow = true;
  stampBody.add(dieMesh);

  // Brass collar ferrule ring joining handle to die
  const ferruleGeo = new THREE.TorusGeometry(0.165, 0.022, 10, 24);
  ferruleGeo.rotateX(Math.PI / 2);
  const ferrule = new THREE.Mesh(ferruleGeo, oldBrassMat);
  ferrule.position.y = 0.42;
  stampBody.add(ferrule);

  // Sculpted walnut handle (catching rich woodgrain sheen from the side!)
  const handleGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.145, 0.43),
    new THREE.Vector2(0.20, 0.56),
    new THREE.Vector2(0.14, 0.78),
    new THREE.Vector2(0.245, 1.06),
    new THREE.Vector2(0.22, 1.26),
    new THREE.Vector2(0.12, 1.38),
    new THREE.Vector2(0.001, 1.42),
  ], 28);
  const handleMesh = new THREE.Mesh(handleGeo, walnutMat);
  handleMesh.castShadow = true;
  stampBody.add(handleMesh);

  // Lay the stamp gently on its side at an inviting 3/4 diagonal so the full turned silhouette reads!
  stampBody.rotation.set(0.14, 0.0, 1.18);
  stampBody.position.set(0.55, -0.18, 0.26);
  stamp.add(stampBody);
  group.add(stamp);
  disposables.push(dieGeo, ferruleGeo, handleGeo);

  /* =====================================================================
     7. DEEPLY-EMBOSSED CRIMSON WAX SEAL + COOLED DROPS + WAX STICK
     ===================================================================== */
  const waxGrp = new THREE.Group();
  const waxPBR = makeWaxSealPBR(renderer);
  const waxFaceMat = new THREE.MeshPhysicalMaterial({
    map: waxPBR.map,
    normalMap: waxPBR.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: waxPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
    clearcoat: 0.76,
    clearcoatRoughness: 0.16,
  });
  disposables.push(waxPBR.map, waxPBR.normalMap, waxPBR.roughnessMap, waxFaceMat);

  waxGrp.add(makeShadowDisc(1.22, 1.22, 0.002, aoPlaneGeo, aoMat));

  // Organic thick poured wax rim
  const waxShape = new THREE.Shape();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rad = 0.42 + Math.sin(a * 5 + 0.3) * 0.048 + Math.cos(a * 3 - 0.5) * 0.036 + Math.sin(a * 8) * 0.015;
    if (i === 0) waxShape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else waxShape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  const waxPuddleGeo = new THREE.ExtrudeGeometry(waxShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.032,
    bevelSegments: 3,
  });
  const waxPuddle = new THREE.Mesh(waxPuddleGeo, waxDropMat);
  waxPuddle.castShadow = true;
  waxGrp.add(waxPuddle);

  // Embossed stamped inner disc
  const sealFaceGeo = new THREE.CircleGeometry(0.39, 44);
  const sealFace = new THREE.Mesh(sealFaceGeo, waxFaceMat);
  sealFace.position.z = 0.097;
  waxGrp.add(sealFace);

  // Three tiny cooled crimson wax drips beside the seal
  const dropGeo = new THREE.SphereGeometry(0.065, 14, 10);
  [
    { x: -0.52, y: 0.24, s: [1.0, 0.85, 0.42] },
    { x: -0.38, y: -0.44, s: [0.75, 0.65, 0.38] },
    { x: 0.50, y: 0.34, s: [0.62, 0.72, 0.36] },
  ].forEach((d) => {
    const drop = new THREE.Mesh(dropGeo, waxDropMat);
    drop.position.set(d.x, d.y, 0.018);
    drop.scale.set(d.s[0], d.s[1], d.s[2]);
    drop.castShadow = true;
    waxGrp.add(drop);
  });
  group.add(waxGrp);
  disposables.push(waxPuddleGeo, sealFaceGeo, dropGeo);

  // Angled hexagonal crimson sealing-wax stick with gold band wrapper & melted charred tip
  const stickGrp = new THREE.Group();
  const stickBodyGeo = new THREE.CylinderGeometry(0.072, 0.072, 1.38, 6);
  const stickBody = new THREE.Mesh(stickBodyGeo, crimsonStickMat);
  stickBody.castShadow = true;
  stickGrp.add(stickBody);

  const stickBandGeo = new THREE.CylinderGeometry(0.076, 0.076, 0.26, 6);
  const stickBand = new THREE.Mesh(stickBandGeo, brassMat);
  stickBand.position.y = -0.14;
  stickGrp.add(stickBand);

  const tipGeo = new THREE.CylinderGeometry(0.056, 0.072, 0.14, 8);
  const tipMesh = new THREE.Mesh(tipGeo, charredMat);
  tipMesh.position.y = 0.74;
  stickGrp.add(tipMesh);

  stickGrp.position.z = 0.07;
  stickGrp.rotation.set(0.0, 0.0, 1.24);
  group.add(stickGrp);
  disposables.push(stickBodyGeo, stickBandGeo, tipGeo);

  /* =====================================================================
     8. REAL 3D OCTAGONAL FACETED CUT-GLASS & BRASS INKWELL (Always visible!)
        Replaces the flat SVG sticker on #diarySheet's top-right corner.
     ===================================================================== */
  const inkwellGrp = new THREE.Group();
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x161412,
    roughness: 0.09,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.92,
  });
  const glassEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x6f6454,
    roughness: 0.18,
    metalness: 0.55,
  });
  const wetInkMat = new THREE.MeshPhysicalMaterial({
    color: 0x050406,
    roughness: 0.03,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const inkCapInnerMat = new THREE.MeshStandardMaterial({
    color: 0x6e5328,
    roughness: 0.42,
    metalness: 0.85,
    side: THREE.DoubleSide,
  });
  disposables.push(smokedGlassMat, glassEdgeMat, wetInkMat, inkCapInnerMat);

  // Soft seated AO shadow directly onto the parchment paper corner
  inkwellGrp.add(makeShadowDisc(1.58, 1.58, 0.008, aoPlaneGeo, aoMat));

  // Brass base foot trim ring
  const iwFootGeo = new THREE.CylinderGeometry(0.49, 0.52, 0.045, 8);
  iwFootGeo.rotateX(Math.PI / 2);
  iwFootGeo.rotateZ(Math.PI / 8);
  const iwFoot = new THREE.Mesh(iwFootGeo, oldBrassMat);
  iwFoot.position.z = 0.025;
  iwFoot.castShadow = true;
  inkwellGrp.add(iwFoot);

  // Thick fluted 8-sided smoked cut-glass faceted bottle body
  const iwBodyGeo = new THREE.CylinderGeometry(0.44, 0.50, 0.42, 8);
  iwBodyGeo.rotateX(Math.PI / 2);
  iwBodyGeo.rotateZ(Math.PI / 8);
  const iwBody = new THREE.Mesh(iwBodyGeo, smokedGlassMat);
  iwBody.position.z = 0.24;
  iwBody.castShadow = true;
  inkwellGrp.add(iwBody);

  // Beveled cut-glass shoulder taper catching warm golden lantern specular highlights
  const iwShoulderGeo = new THREE.CylinderGeometry(0.32, 0.44, 0.14, 8);
  iwShoulderGeo.rotateX(Math.PI / 2);
  iwShoulderGeo.rotateZ(Math.PI / 8);
  const iwShoulder = new THREE.Mesh(iwShoulderGeo, smokedGlassMat);
  iwShoulder.position.z = 0.51;
  iwShoulder.castShadow = true;
  inkwellGrp.add(iwShoulder);

  // Subtle metallic highlight facet wire bevels along the octagonal crown
  const iwRimWireGeo = new THREE.TorusGeometry(0.435, 0.009, 6, 8);
  iwRimWireGeo.rotateZ(Math.PI / 8);
  const iwRimWire = new THREE.Mesh(iwRimWireGeo, glassEdgeMat);
  iwRimWire.position.z = 0.448;
  inkwellGrp.add(iwRimWire);

  // Stepped lathe-turned antique-brass screw collar & flared lip
  const iwCollarGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.24, 0.54),
    new THREE.Vector2(0.33, 0.54),
    new THREE.Vector2(0.34, 0.59),
    new THREE.Vector2(0.31, 0.62),
    new THREE.Vector2(0.345, 0.66),
    new THREE.Vector2(0.33, 0.72),
    new THREE.Vector2(0.24, 0.72),
    new THREE.Vector2(0.215, 0.67),
    new THREE.Vector2(0.215, 0.58),
  ], 32);
  iwCollarGeo.rotateX(Math.PI / 2);
  const iwCollar = new THREE.Mesh(iwCollarGeo, brassMat);
  iwCollar.castShadow = true;
  inkwellGrp.add(iwCollar);

  // Glossy black obsidian liquid ink meniscus inside the open mouth
  const iwPoolGeo = new THREE.CircleGeometry(0.218, 28);
  const iwPool = new THREE.Mesh(iwPoolGeo, wetInkMat);
  iwPool.position.z = 0.662;
  inkwellGrp.add(iwPool);

  // Tiny curved crescent lantern reflection gleaming across the wet ink surface
  const iwGlintGeo = new THREE.PlaneGeometry(0.40, 0.40);
  const iwGlint = new THREE.Mesh(iwGlintGeo, glintMat);
  iwGlint.position.set(-0.02, 0.02, 0.672);
  inkwellGrp.add(iwGlint);

  // Brass hinge knuckle barrel at upper-right rim + open hinged dome cap tilted back!
  const iwHingeGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.16, 12);
  iwHingeGeo.rotateZ(Math.PI / 4);
  const iwHinge = new THREE.Mesh(iwHingeGeo, oldBrassMat);
  iwHinge.position.set(0.245, 0.245, 0.685);
  iwHinge.castShadow = true;
  inkwellGrp.add(iwHinge);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0.245, 0.245, 0.685);
  lidPivot.rotation.set(-0.62, 0.92, -0.35);

  const lidGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.145),
    new THREE.Vector2(0.065, 0.140),
    new THREE.Vector2(0.18, 0.10),
    new THREE.Vector2(0.285, 0.035),
    new THREE.Vector2(0.305, 0.0),
    new THREE.Vector2(0.255, 0.0),
  ], 28);
  lidGeo.rotateX(Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidGeo, brassMat);
  lidMesh.position.set(0.18, 0.18, 0.02);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);

  const lidInnerGeo = new THREE.CircleGeometry(0.25, 24);
  const lidInner = new THREE.Mesh(lidInnerGeo, inkCapInnerMat);
  lidInner.position.set(0.18, 0.18, 0.015);
  lidInner.rotation.y = Math.PI;
  lidPivot.add(lidInner);

  const lidKnobGeo = new THREE.SphereGeometry(0.052, 14, 12);
  const lidKnob = new THREE.Mesh(lidKnobGeo, brassMat);
  lidKnob.position.set(0.18, 0.18, 0.165);
  lidPivot.add(lidKnob);

  inkwellGrp.add(lidPivot);
  disposables.push(iwFootGeo, iwBodyGeo, iwShoulderGeo, iwRimWireGeo, iwCollarGeo, iwPoolGeo, iwGlintGeo, iwHingeGeo, lidGeo, lidInnerGeo, lidKnobGeo);

  const rootGroup = new THREE.Group();
  rootGroup.add(group);
  rootGroup.add(inkwellGrp);

  /* =====================================================================
     RESPONSIVE LAYOUT & SUBTLE COMPASS NEEDLE DRIFT
     ===================================================================== */
  function update(timeSec, sheetW, sheetH, padL, padT, cvW, cvH, visW, visH, penScale, inkwellX = sheetW - 60, inkwellY = 20) {
    const toWX = (sx) => ((sx + padL) / cvW - 0.5) * visW;
    const toWY = (sy) => (0.5 - (sy + padT) / cvH) * visH;

    // Position the real 3D cut-glass inkwell at ALL viewport sizes directly under the pen dip point!
    inkwellGrp.visible = true;
    inkwellGrp.scale.setScalar(penScale * 0.92);
    inkwellGrp.position.set(toWX(inkwellX), toWY(inkwellY), 0.012);

    const vw = window.innerWidth || 1440;
    const show = vw >= 1160;
    group.visible = show;
    if (!show) return;

    const s = penScale * 0.84;

    // Gentle living magnetic drift on blued-steel compass needle
    needlePivot.rotation.z = -0.34 + Math.sin(timeSec * 0.62) * 0.05 + Math.sin(timeSec * 1.85) * 0.014;

    // Left desk margin props (comfortably framed on the dark leather blotter!)
    compass.scale.setScalar(s);
    compass.position.set(toWX(-102), toWY(sheetH * 0.58), 0.0);
    compass.rotation.z = 0.16;

    // All three tarnished sovereign coins clearly fanned out above compass
    coinA.scale.setScalar(s);
    coinA.position.set(toWX(-68), toWY(sheetH * 0.415), 0.022);
    coinB.scale.setScalar(s);
    coinB.position.set(toWX(-104), toWY(sheetH * 0.365), 0.044);
    coinC.scale.setScalar(s);
    coinC.position.set(toWX(-142), toWY(sheetH * 0.315), 0.022);

    // Larger, razor-sharp corner-curled deckled memo slip with brass wire clip
    slipGrp.scale.setScalar(s * 1.16);
    slipGrp.position.set(toWX(-106), toWY(sheetH * 0.81), 0.0);

    // Right desk margin props (clear of the right-hand chapter spine!)
    monocle.scale.setScalar(s * 0.88);
    monocle.position.set(toWX(sheetW + 86), toWY(sheetH * 0.19), 0.0);

    keyGrp.scale.setScalar(s * 0.90);
    keyGrp.position.set(toWX(sheetW + 102), toWY(sheetH * 0.46), 0.0);

    stamp.scale.setScalar(s * 0.90);
    stamp.position.set(toWX(sheetW + 106), toWY(sheetH * 0.70), 0.0);

    waxGrp.scale.setScalar(s * 0.92);
    waxGrp.position.set(toWX(sheetW + 76), toWY(sheetH * 0.83), 0.0);

    stickGrp.scale.setScalar(s * 0.78);
    stickGrp.position.set(toWX(sheetW + 106), toWY(sheetH * 0.945), 0.07);
  }

  function dispose() {
    disposables.forEach((d) => d && typeof d.dispose === 'function' && d.dispose());
  }

  return { group: rootGroup, update, dispose };
}
