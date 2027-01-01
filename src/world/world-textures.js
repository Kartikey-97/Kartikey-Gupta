import * as THREE from 'three';
import { clamp, createRNG, lerp, makeCanvas, smoothstep } from '@/engine/shared/canvas-utils';

/* =========================================================================
   BACKLUND ESTATE ARCHITECTURAL TEXTURE COMPILERS
   High-craft Victorian oak wall paneling, weathered ashlar stone facades,
   wet cobblestone courtyard, leaded window glass, carved mahogany double
   doors, library bookcases, coffered ceiling beams, and parlor damask!
   ========================================================================= */

/**
 * Pure analytic RGBA DataTexture radial glow (ZERO 2D Canvas createRadialGradient!).
 * Avoids macOS Safari CoreGraphics premultiplied-alpha radial gradient dithering,
 * which otherwise injects neon-green noise dots into WebGL AdditiveBlending halos!
 */
export function makeSoftGlowTexture(r, g, b, seed = 1) {
  const S = 128;
  const data = new Uint8Array(S * S * 4);
  const half = (S - 1) * 0.5;
  for (let y = 0; y < S; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < S; x++) {
      const dx = (x - half) / half;
      const dist = Math.hypot(dx, dy);
      const k = (y * S + x) * 4;
      if (dist >= 1.0) {
        data[k] = 0;
        data[k + 1] = 0;
        data[k + 2] = 0;
        data[k + 3] = 0;
        continue;
      }
      // Smooth hot-core -> warm-halo analytic falloff with zero banding or dithering!
      const core = Math.pow(clamp(1.0 - dist * 2.2, 0, 1), 2.0);
      const alpha = Math.pow(clamp(1.0 - dist, 0, 1), 2.35);
      data[k]     = clamp(Math.round(r + (255 - r) * core), 0, 255);
      data[k + 1] = clamp(Math.round(g + (248 - g) * core), 0, 255);
      data[k + 2] = clamp(Math.round(b + (224 - b) * core), 0, 255);
      data[k + 3] = clamp(Math.round(alpha * 255), 0, 255);
    }
  }
  void seed;
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Flood-fill alpha cutout compiler turning `study-window.webp` or `parlor-arch.webp`
 * into crisp alpha-cutout photorealistic Victorian-Gothic architectural portals!
 * Starts BFS strictly inside the centered pure-black opening so dark outer wood/curtains stay 100% opaque!
 */
export function compilePortalTexture(img, variant, renderer) {
  const W = 1280;
  const H = Math.round((img.naturalHeight || 720) * (W / (img.naturalWidth || 1280)));
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);

  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;

  const seen = new Uint8Array(W * H);
  const q = new Int32Array(W * H);
  let head = 0, tail = 0;
  const seedX = W >> 1;
  const seedY = variant === 'window' ? Math.floor(H * 0.52) : Math.floor(H * 0.72);
  const thresh = variant === 'window' ? 20 : 24;
  const sIdx = seedY * W + seedX;
  seen[sIdx] = 1;
  q[tail++] = sIdx;

  while (head < tail) {
    const idx = q[head++];
    const x = idx % W;
    const y = (idx - x) / W;
    if (x > 0 && !seen[idx - 1]) {
      const k = (idx - 1) * 4;
      if (d[k] <= thresh && d[k + 1] <= thresh && d[k + 2] <= thresh) { seen[idx - 1] = 1; q[tail++] = idx - 1; }
    }
    if (x < W - 1 && !seen[idx + 1]) {
      const k = (idx + 1) * 4;
      if (d[k] <= thresh && d[k + 1] <= thresh && d[k + 2] <= thresh) { seen[idx + 1] = 1; q[tail++] = idx + 1; }
    }
    if (y > 0 && !seen[idx - W]) {
      const k = (idx - W) * 4;
      if (d[k] <= thresh && d[k + 1] <= thresh && d[k + 2] <= thresh) { seen[idx - W] = 1; q[tail++] = idx - W; }
    }
    if (y < H - 1 && !seen[idx + W]) {
      const k = (idx + W) * 4;
      if (d[k] <= thresh && d[k + 1] <= thresh && d[k + 2] <= thresh) { seen[idx + W] = 1; q[tail++] = idx + W; }
    }
  }

  for (let i = 0; i < W * H; i++) {
    const k = i * 4;
    if (seen[i]) { d[k + 3] = 0; continue; }
    const x = i % W;
    const y = (i - x) / W;
    const rim = (x > 0 && seen[i - 1]) || (x < W - 1 && seen[i + 1]) || (y > 0 && seen[i - W]) || (y < H - 1 && seen[i + W]);
    d[k + 3] = rim ? 128 : 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Slice a horizontal UV region [u0..u1] of `secret-bookcase.webp` into a standalone 3D panel texture */
export function sliceBookcasePanelTexture(img, u0, u1, renderer) {
  const sw = Math.round((img.naturalWidth || 1280) * (u1 - u0));
  const sx = Math.round((img.naturalWidth || 1280) * u0);
  const sh = img.naturalHeight || 720;
  const cv = makeCanvas(Math.max(64, sw), sh);
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, sx, 0, sw, sh, 0, 0, cv.width, sh);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/**
 * Converts `gothic-stone.webp` strictly to pure monochromatic weathered charcoal-slate
 * basalt masonry — mathematically guarantees ZERO green moss dots anywhere in the shaft!
 */
export function cleanBasaltStoneTexture(img, repX, repY, renderer) {
  const W = Math.min(1024, img.naturalWidth || 1024);
  const H = Math.round((img.naturalHeight || 720) * (W / (img.naturalWidth || 1280)));
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] * 0.30 + d[i + 1] * 0.56 + d[i + 2] * 0.14;
    d[i]     = clamp(Math.round(lum * 0.90), 0, 255);
    d[i + 1] = clamp(Math.round(lum * 0.93), 0, 255);
    d[i + 2] = clamp(Math.round(lum * 1.02), 0, 255);
  }
  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/**
 * Compiles a horizontal bay [u0..u1] of `secret-bookcase.webp` into a TRUE 3D sculpted
 * mahogany bookcase face (color map + Sobel PBR normalMap + physically displaced 3D mesh
 * with protruding Corinthian pilasters, shelf ledges, and recessed book spine relief!).
 */
export function compileSculptedBookcaseBay(img, u0, u1, bayW, bayH, renderer) {
  const iw = img.naturalWidth || 1280;
  const ih = img.naturalHeight || 720;
  const sx = Math.round(iw * u0);
  const sw = Math.max(64, Math.round(iw * (u1 - u0)));
  const W = 384;
  const H = 640;

  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, 0, sw, ih, 0, 0, W, H);

  const src = ctx.getImageData(0, 0, W, H).data;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const k = i * 4;
    lum[i] = (src[k] * 0.299 + src[k + 1] * 0.587 + src[k + 2] * 0.114) / 255;
  }

  // Sobel normal map carving every antique gold-tooled leather spine & mahogany fluting!
  const nCv = makeCanvas(W, H);
  const nCtx = nCv.getContext('2d');
  const nImg = nCtx.createImageData(W, H);
  const nd = nImg.data;
  const strength = 2.6;
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - 1), y1 = Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - 1), x1 = Math.min(W - 1, x + 1);
      const dx = (lum[y * W + x1] - lum[y * W + x0]) * strength;
      const dy = (lum[y1 * W + x] - lum[y0 * W + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const k = (y * W + x) * 4;
      nd[k] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      nd[k + 1] = Math.round((dy / len * 0.5 + 0.5) * 255);
      nd[k + 2] = Math.round((1.0 / len * 0.5 + 0.5) * 255);
      nd[k + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  const normalMap = new THREE.CanvasTexture(nCv);
  normalMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  // Displaced 3D bookcase geometry: pilasters + cornice + 7 shelf ledges protrude, books sit recessed in relief!
  const segX = 48, segY = 68;
  const geo = new THREE.PlaneGeometry(bayW, bayH, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const shelfVs = [0.145, 0.270, 0.392, 0.515, 0.638, 0.768, 0.905];

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const vImg = 1.0 - uv.getY(i);
    const px = clamp(Math.floor(u * (W - 1)), 0, W - 1);
    const py = clamp(Math.floor(vImg * (H - 1)), 0, H - 1);
    const l = lum[py * W + px];

    let z = -0.09 + l * 0.085; // Recessed book rows with individual leather spine relief!
    // Crown cornice & lower plinth protrude cleanly forward
    if (vImg < 0.135) z = Math.max(z, 0.13 + (0.135 - vImg) * 0.35);
    if (vImg > 0.905) z = Math.max(z, 0.11);
    // Fluted Corinthian pilasters along outer bay columns protrude forward
    if (u < 0.085 || u > 0.915) z = Math.max(z, 0.15 + l * 0.04);
    // Horizontal mahogany shelf ledges protrude forward cleanly at each exact shelf row!
    for (let s = 0; s < shelfVs.length; s++) {
      const dist = Math.abs(vImg - shelfVs[s]);
      if (dist < 0.017) {
        z = Math.max(z, 0.11 * (1.0 - dist / 0.017) + 0.03);
      }
    }
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return { map, normalMap, geo };
}

/** Rich carved Victorian oak wall paneling with recessed wainscot rectangles & gilt bead trim */
export function createOakPanelWallTex(renderer, repX = 2, repY = 1) {
  const W = 512, H = 512;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const rng = createRNG(2044);

  c.fillStyle = '#24170f';
  c.fillRect(0, 0, W, H);

  // Subtle vertical wood grain
  for (let i = 0; i < 180; i++) {
    c.strokeStyle = rng() > 0.5 ? 'rgba(66, 42, 24, 0.22)' : 'rgba(10, 6, 4, 0.26)';
    c.lineWidth = 1 + rng() * 1.6;
    const x = rng() * W;
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (rng() - 0.5) * 4, H); c.stroke();
  }

  // Upper cornice + chair rail + baseboard
  c.fillStyle = '#180f0a';
  c.fillRect(0, 0, W, 32);
  c.fillRect(0, 320, W, 18);
  c.fillRect(0, H - 36, W, 36);
  c.fillStyle = 'rgba(204, 166, 98, 0.22)';
  c.fillRect(0, 32, W, 2.5);
  c.fillRect(0, 320, W, 2);

  // Recessed carved Victorian oak panels (2 tall upper panels + 2 lower wainscot panels)
  const drawPanel = (x, y, w, h) => {
    c.fillStyle = '#160e09';
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(130, 92, 54, 0.36)';
    c.lineWidth = 3;
    c.strokeRect(x + 4, y + 4, w - 8, h - 8);
    c.strokeStyle = 'rgba(6, 4, 2, 0.72)';
    c.lineWidth = 2;
    c.strokeRect(x + 12, y + 12, w - 24, h - 24);
    const pg = c.createLinearGradient(x, y, x + w, y + h);
    pg.addColorStop(0, 'rgba(64, 42, 24, 0.24)');
    pg.addColorStop(1, 'rgba(10, 6, 4, 0.34)');
    c.fillStyle = pg;
    c.fillRect(x + 14, y + 14, w - 28, h - 28);
  };
  drawPanel(22, 54, 212, 246);
  drawPanel(278, 54, 212, 246);
  drawPanel(22, 356, 212, 102);
  drawPanel(278, 356, 212, 102);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Weathered Victorian Backlund ashlar stone masonry wall texture (courtyard walls & estate facades) */
export function createAshlarStoneTex(renderer, repX = 3, repY = 2) {
  const W = 512, H = 512;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const rng = createRNG(8129);

  c.fillStyle = '#10151e';
  c.fillRect(0, 0, W, H);

  const rows = 8;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 64;
    for (let x = -64; x < W; x += 128) {
      const base = 24 + Math.floor(rng() * 18);
      const bx = x + off + 3;
      const by = r * rh + 3;
      const bw = 122;
      const bh = rh - 6;
      const g = c.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0, `rgb(${base + 8}, ${base + 12}, ${base + 20})`);
      g.addColorStop(1, `rgb(${base - 4}, ${base}, ${base + 6})`);
      c.fillStyle = g;
      c.fillRect(bx, by, bw, bh);

      // Subtle rain streaks & damp moss along joints
      if (rng() > 0.62) {
        c.fillStyle = 'rgba(42, 62, 52, 0.14)';
        c.fillRect(bx + 4, by, bw - 8, 8);
      }
      if (rng() > 0.55) {
        c.fillStyle = 'rgba(130, 165, 210, 0.05)';
        c.fillRect(bx + rng() * bw * 0.6, by, 4, bh);
      }
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Realistic dark wet Victorian courtyard cobblestone / flagstone floor texture */
export function createWetCourtyardCobbleTex(renderer, repX = 6, repY = 6) {
  const S = 512;
  const cv = makeCanvas(S, S);
  const c = cv.getContext('2d');
  const rng = createRNG(6019);

  c.fillStyle = '#0c1018';
  c.fillRect(0, 0, S, S);

  const rows = 8;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 38;
    for (let x = -48; x < S + 48; x += 76) {
      const shade = 20 + Math.floor(rng() * 19);
      const bx = x + off + 3;
      const by = r * rh + 3;
      c.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 13})`;
      c.fillRect(bx, by, 70, rh - 6);
      // Rain sheen highlight on top edge of wet stone
      c.fillStyle = `rgba(144, 182, 228, ${(0.05 + rng() * 0.08).toFixed(3)})`;
      c.fillRect(bx + 2, by + 2, 64, 5);
    }
  }

  // Subtle puddle reflections
  for (let i = 0; i < 14; i++) {
    const px = rng() * S, py = rng() * S, pr = 22 + rng() * 52;
    const pg = c.createRadialGradient(px, py, 2, px, py, pr);
    pg.addColorStop(0, 'rgba(130, 174, 225, 0.11)');
    pg.addColorStop(1, 'rgba(130, 174, 225, 0)');
    c.fillStyle = pg;
    c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Realistic carved dark oak paneled Archive door leaf texture */
export function createCarvedDoorTex(renderer) {
  const W = 256, H = 512;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  c.fillStyle = '#24160e';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(204, 166, 98, 0.28)';
  c.lineWidth = 3;
  c.strokeRect(14, 14, W - 28, H - 28);
  [[28, 34, W - 56, 188], [28, 250, W - 56, 224]].forEach(([x, y, w, h]) => {
    c.fillStyle = '#180f09';
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(148, 108, 64, 0.36)';
    c.lineWidth = 3;
    c.strokeRect(x + 6, y + 6, w - 12, h - 12);
    c.strokeStyle = 'rgba(208, 170, 102, 0.16)';
    c.lineWidth = 1.5;
    c.strokeRect(x + 16, y + 16, w - 32, h - 32);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Paint a rich row of aged leather-bound Victorian book spines with gilt ribs onto a canvas region */
function drawBookshelfBay(ctx, x0, y0, w, h, rng) {
  ctx.fillStyle = '#090706';
  ctx.fillRect(x0, y0, w, h);

  const shelves = 6;
  const sh = h / shelves;
  const palette = ['#2d1512', '#1d1814', '#162219', '#161b28', '#332316', '#251918', '#3a281b'];

  for (let s = 0; s < shelves; s++) {
    const sy = y0 + s * sh;
    let bx = x0 + 6;
    while (bx < x0 + w - 12) {
      const bw = 10 + Math.floor(rng() * 14);
      if (bx + bw > x0 + w - 6) break;
      const bh = sh * (0.64 + rng() * 0.22);
      const by = sy + sh - bh - 6;
      const col = palette[Math.floor(rng() * palette.length)];

      const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bg.addColorStop(0, 'rgba(0,0,0,0.58)');
      bg.addColorStop(0.45, col);
      bg.addColorStop(1, 'rgba(0,0,0,0.64)');
      ctx.fillStyle = col;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = bg;
      ctx.fillRect(bx, by, bw, bh);

      ctx.fillStyle = `rgba(216, 178, 104, ${(0.20 + rng() * 0.30).toFixed(2)})`;
      ctx.fillRect(bx + 1.5, by + bh * 0.18, bw - 3, 2);
      if (rng() > 0.35) ctx.fillRect(bx + 1.5, by + bh * 0.78, bw - 3, 1.5);
      if (rng() > 0.65) ctx.fillRect(bx + 2, by + bh * 0.32, bw - 4, 4);

      bx += bw + (rng() > 0.84 ? 6 : 1);
    }
    ctx.fillStyle = '#221710';
    ctx.fillRect(x0, sy + sh - 8, w, 8);
    ctx.fillStyle = 'rgba(226, 186, 122, 0.14)';
    ctx.fillRect(x0, sy + sh - 8, w, 1.8);
  }
}

/** Rich floor-to-ceiling Mahogany Library Bookcase Wall texture */
export function createLibraryBookcaseWallTex(renderer, bays = 5, seed = 5123) {
  const W = 1536, H = 768;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const rng = createRNG(seed);

  c.fillStyle = '#0d0907';
  c.fillRect(0, 0, W, H);

  // Carved oak crown cornice + lower wainscoting base
  c.fillStyle = '#24170f';
  c.fillRect(0, 0, W, 44);
  c.fillRect(0, H - 56, W, 56);
  c.fillStyle = 'rgba(216, 176, 102, 0.24)';
  c.fillRect(0, 42, W, 3);
  c.fillRect(0, H - 56, W, 2.5);

  const pilW = 28;
  const bayW = (W - (bays + 1) * pilW) / bays;
  for (let b = 0; b < bays; b++) {
    drawBookshelfBay(c, pilW + b * (bayW + pilW), 52, bayW, H - 114, rng);
  }
  for (let p = 0; p <= bays; p++) {
    const px = p * (bayW + pilW);
    const pg = c.createLinearGradient(px, 0, px + pilW, 0);
    pg.addColorStop(0, '#0a0604');
    pg.addColorStop(0.45, '#301e13');
    pg.addColorStop(0.75, '#1e130c');
    pg.addColorStop(1, '#080504');
    c.fillStyle = pg;
    c.fillRect(px, 0, pilW, H);
    c.fillStyle = 'rgba(212, 172, 98, 0.20)';
    c.fillRect(px + 3, 44, 2, H - 100);
    c.fillRect(px + pilW - 5, 44, 2, H - 100);
  }

  const warm = c.createRadialGradient(W * 0.5, H * 0.48, 50, W * 0.5, H * 0.5, W * 0.52);
  warm.addColorStop(0.0, 'rgba(232, 172, 86, 0.18)');
  warm.addColorStop(0.65, 'rgba(20, 12, 8, 0.20)');
  warm.addColorStop(1.0, 'rgba(8, 5, 4, 0.62)');
  c.fillStyle = warm;
  c.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Moody Victorian charcoal-velvet silk damask wallpaper + walnut wainscoting for the Parlor & Gallery */
export function createParlorDamaskWallTex(renderer, repX = 2) {
  const W = 1024, H = 768;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');

  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, '#0e0e13');
  bg.addColorStop(0.42, '#1b1a20');
  bg.addColorStop(0.78, '#141319');
  bg.addColorStop(1.0, '#0e0b0a');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // Embossed Victorian damask ogee motif
  c.strokeStyle = 'rgba(202, 178, 128, 0.055)';
  c.lineWidth = 1.6;
  const tile = 96;
  for (let y = 0; y < H * 0.80 + tile; y += tile) {
    for (let x = 0; x < W + tile; x += tile) {
      const ox = ((y / tile) % 2) * (tile * 0.5);
      const cx = x + ox - tile * 0.5;
      c.beginPath();
      c.moveTo(cx, y - tile * 0.46);
      c.bezierCurveTo(cx + tile * 0.36, y - tile * 0.16, cx + tile * 0.36, y + tile * 0.16, cx, y + tile * 0.46);
      c.bezierCurveTo(cx - tile * 0.36, y + tile * 0.16, cx - tile * 0.36, y - tile * 0.16, cx, y - tile * 0.46);
      c.stroke();

      c.fillStyle = 'rgba(210, 184, 134, 0.036)';
      c.beginPath();
      c.moveTo(cx, y - 14); c.lineTo(cx + 9, y); c.lineTo(cx, y + 14); c.lineTo(cx - 9, y); c.closePath();
      c.fill();
    }
  }

  // Dark carved walnut wainscoting along lower 18% (sits naturally below eye level!)
  const wainY = H * 0.82;
  c.fillStyle = '#140e0a';
  c.fillRect(0, wainY, W, H - wainY);
  c.fillStyle = 'rgba(196, 158, 92, 0.22)';
  c.fillRect(0, wainY, W, 3);
  for (let x = 24; x < W - 24; x += 200) {
    c.strokeStyle = 'rgba(176, 138, 82, 0.12)';
    c.lineWidth = 2;
    c.strokeRect(x, wainY + 20, 160, H - wainY - 36);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(repX, 1);
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Rich dark antique hardwood plank floor texture */
export function createAntiqueFloorTex(baseHex = '#17100b', repeat = 4) {
  const S = 512;
  const cv = makeCanvas(S, S);
  const c = cv.getContext('2d');
  const rng = createRNG(331);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, S, S);
  const ph = S / 8;
  for (let i = 0; i < 8; i++) {
    const y0 = i * ph;
    c.fillStyle = i % 2 ? 'rgba(255,232,196,0.03)' : 'rgba(0,0,0,0.08)';
    c.fillRect(0, y0, S, ph);
    for (let g = 0; g < 16; g++) {
      c.strokeStyle = 'rgba(72, 46, 26, 0.14)';
      c.lineWidth = 1 + rng();
      const gy = y0 + rng() * ph;
      c.beginPath(); c.moveTo(0, gy); c.lineTo(S, gy + (rng() - 0.5) * 4); c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.52)';
    c.fillRect(0, y0, S, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

/** Ornate antique crimson-and-gold woven Victorian hallway runner rug for the Parlor Gallery */
export function createVictorianRunnerTex(renderer) {
  const W = 1024, H = 384;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');

  // Deep burgundy-crimson pile base
  c.fillStyle = '#2c0f12';
  c.fillRect(0, 0, W, H);

  // Subtle dark woven herringbone grain
  const rng = createRNG(4812);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = rng() > 0.5 ? 'rgba(92, 28, 32, 0.20)' : 'rgba(12, 4, 5, 0.24)';
    c.fillRect(rng() * W, rng() * H, 10 + rng() * 34, 2);
  }

  // Ornate triple-banded antique gold & obsidian outer border
  c.strokeStyle = 'rgba(206, 168, 96, 0.52)';
  c.lineWidth = 6;
  c.strokeRect(18, 18, W - 36, H - 36);
  c.strokeStyle = 'rgba(14, 10, 10, 0.72)';
  c.lineWidth = 10;
  c.strokeRect(32, 32, W - 64, H - 64);
  c.strokeStyle = 'rgba(206, 168, 96, 0.36)';
  c.lineWidth = 2.5;
  c.strokeRect(46, 46, W - 92, H - 92);

  // Repeating Victorian diamond medallions running down the center
  c.strokeStyle = 'rgba(210, 174, 104, 0.28)';
  c.fillStyle = 'rgba(184, 144, 78, 0.10)';
  c.lineWidth = 2;
  for (let cx = 112; cx < W - 80; cx += 160) {
    c.beginPath();
    c.moveTo(cx, H * 0.5 - 64);
    c.lineTo(cx + 58, H * 0.5);
    c.lineTo(cx, H * 0.5 + 64);
    c.lineTo(cx - 58, H * 0.5);
    c.closePath();
    c.fill();
    c.stroke();

    c.beginPath();
    c.arc(cx, H * 0.5, 16, 0, Math.PI * 2);
    c.stroke();
  }

  // Soft edge shadow so rug settles naturally into parquet floor
  const vig = c.createLinearGradient(0, 0, 0, H);
  vig.addColorStop(0.0, 'rgba(0,0,0,0.52)');
  vig.addColorStop(0.14, 'rgba(0,0,0,0)');
  vig.addColorStop(0.86, 'rgba(0,0,0,0)');
  vig.addColorStop(1.0, 'rgba(0,0,0,0.52)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return tex;
}

/** Procedural oiled antique English walnut / mahogany wood grain + normal map (0 extra KB!) */
export function createWalnutGrainPBR(renderer, repeatX = 2, repeatY = 1) {
  const W = 512, H = 512;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const normCv = makeCanvas(W, H);
  const nc = normCv.getContext('2d');
  const img = c.createImageData(W, H);
  const nImg = nc.createImageData(W, H);
  const d = img.data;
  const nd = nImg.data;
  const rng = createRNG(3317);

  // Subtle plank seams + organic cathedral wave rings
  const plankCount = 4;
  const plankH = H / plankCount;
  const plankOffsets = Array.from({ length: plankCount }, () => rng() * 14.0);
  const plankTints = Array.from({ length: plankCount }, () => 0.88 + rng() * 0.24);
  const hBuf = new Float32Array(W * H);
  // Vary the spacing of the fibres within each board. The long curves
  // follow the wood grain, with shorter streaks breaking up the reflection.
  const fibres = Float32Array.from({ length: 512 }, () => rng() - .5);
  function streak(v) {
    const i = Math.floor(v);
    return lerp(fibres[i & 511], fibres[(i + 1) & 511], v - i);
  }

  for (let y = 0; y < H; y++) {
    const pIdx = Math.min(plankCount - 1, Math.floor(y / plankH));
    const localY = (y % plankH) / plankH;
    const seam = Math.min(localY, 1 - localY) < 0.018 ? 0.0 : 1.0;
    const pOff = plankOffsets[pIdx];
    const pTint = plankTints[pIdx];

    for (let x = 0; x < W; x++) {
      const u = x * Math.PI * 2 / W;
      const bend = Math.sin(u + pOff + localY * 3) * 4.5 + Math.sin(3 * u + pOff) * 1.1;
      const v = y + bend + .32 * Math.sin(7 * u + localY * 14);
      const streaks = .48 * streak(v * .087) + .39 * streak(v * .37) + .33 * streak(v * 1.28);
      const grain = clamp(.37 + streaks + (rng() - .5) * .19, 0, 1);
      const height = grain * (0.5 + 0.5 * seam);
      hBuf[y * W + x] = height;

      const shade = (0.58 + grain * 0.42) * pTint * (0.42 + 0.58 * seam);
      const k = (y * W + x) * 4;
      d[k] = Math.round(clamp(92 * shade + 12, 0, 255));
      d[k + 1] = Math.round(clamp(58 * shade + 7, 0, 255));
      d[k + 2] = Math.round(clamp(35 * shade + 4, 0, 255));
      d[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);

  // Sobel-lite tangent-space normal map from wood pores & plank grooves
  for (let y = 0; y < H; y++) {
    const ym = (y - 1 + H) % H;
    const yp = (y + 1) % H;
    for (let x = 0; x < W; x++) {
      const xm = (x - 1 + W) % W;
      const xp = (x + 1) % W;
      const dx = (hBuf[y * W + xp] - hBuf[y * W + xm]) * 2.2;
      const dy = (hBuf[yp * W + x] - hBuf[ym * W + x]) * 3.2;
      const len = Math.hypot(dx, dy, 1.0);
      const k = (y * W + x) * 4;
      nd[k] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      nd[k + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      nd[k + 2] = Math.round((1.0 / len * 0.5 + 0.5) * 255);
      nd[k + 3] = 255;
    }
  }
  nc.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  const normalMap = new THREE.CanvasTexture(normCv);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  return { map, normalMap };
}

/** Procedural antique espresso full-grain calfskin desk blotter + subtle gold-tooled perimeter border */
export function createLeatherBlotterPBR(renderer) {
  const W = 1024, H = 640;
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const normCv = makeCanvas(W, H);
  const nc = normCv.getContext('2d');
  const img = c.createImageData(W, H);
  const nImg = nc.createImageData(W, H);
  const d = img.data;
  const nd = nImg.data;
  const hBuf = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const ny = (y / (H - 1)) * 2 - 1;
    for (let x = 0; x < W; x++) {
      const nx = (x / (W - 1)) * 2 - 1;
      // Fine pebbled calfskin cellular micro-grain
      const p1 = Math.sin(x * 0.42 + Math.sin(y * 0.31) * 1.4) * Math.cos(y * 0.44 + Math.cos(x * 0.29) * 1.2);
      const p2 = Math.sin((x + y) * 0.78) * Math.sin((x - y) * 0.74) * 0.35;
      const macro = Math.sin(nx * 3.1 + Math.cos(ny * 2.4)) * 0.14;
      const speck = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const h = clamp(0.5 + p1 * 0.24 + p2 * 0.18 + macro * 0.22 + (speck - 0.5) * 0.12, 0, 1);
      hBuf[y * W + x] = h;

      // Subtle warm center wear patina + darker antique border
      const dist = Math.hypot(nx * 0.85, ny * 0.95);
      const wear = smoothstep(0.98, 0.20, dist);
      const shade = 0.74 + wear * 0.28 + (h - 0.5) * 0.22;
      const k = (y * W + x) * 4;
      d[k] = Math.round(clamp(34 * shade + 5, 0, 255));
      d[k + 1] = Math.round(clamp(25 * shade + 4, 0, 255));
      d[k + 2] = Math.round(clamp(19 * shade + 3, 0, 255));
      d[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);

  // Delicate blind-embossed & muted antique-gold double hairline border inset along the blotter rim
  c.strokeStyle = 'rgba(182, 146, 86, 0.30)';
  c.lineWidth = 2.0;
  c.strokeRect(20, 20, W - 40, H - 40);
  c.strokeStyle = 'rgba(182, 146, 86, 0.16)';
  c.lineWidth = 1.2;
  c.strokeRect(28, 28, W - 56, H - 56);
  // Subtle perimeter stitch ticks
  c.strokeStyle = 'rgba(154, 122, 72, 0.26)';
  c.lineWidth = 1.2;
  c.setLineDash([7, 6]);
  c.strokeRect(12, 12, W - 24, H - 24);
  c.setLineDash([]);

  for (let y = 0; y < H; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(W - 1, x + 1);
      const dx = (hBuf[y * W + xp] - hBuf[y * W + xm]) * 2.4;
      const dy = (hBuf[yp * W + x] - hBuf[ym * W + x]) * 2.4;
      const len = Math.hypot(dx, dy, 1.0);
      const k = (y * W + x) * 4;
      nd[k] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      nd[k + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      nd[k + 2] = Math.round((1.0 / len * 0.5 + 0.5) * 255);
      nd[k + 3] = 255;
    }
  }
  nc.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  const normalMap = new THREE.CanvasTexture(normCv);
  normalMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  return { map, normalMap };
}
