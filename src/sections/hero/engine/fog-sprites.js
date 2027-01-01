import { clamp, createRNG, makeCanvas, smoothstep } from '@/engine/shared/canvas-utils';

function makeNoise2D(seed) {
  const rng = createRNG(seed);
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

  const hash = (ix, iy) => perm[(perm[ix & 255] + (iy & 255)) & 255] / 255;
  const val = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  return (x, y) =>
    val(x, y) * 0.52 +
    val(x * 2.03 + 17.1, y * 2.03 + 9.4) * 0.27 +
    val(x * 4.11 + 4.7, y * 4.11 + 21.3) * 0.14 +
    val(x * 8.23 + 31.2, y * 8.23 + 6.8) * 0.07;
}

function makeBillowSprite(seed, rBase, gBase, bBase, size = 192) {
  const sp = makeCanvas(size, size);
  const sc = sp.getContext('2d');
  const img = sc.createImageData(size, size);
  const d = img.data;
  const fbm = makeNoise2D(seed);
  const fbmWarp = makeNoise2D(seed + 137);

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      // Soft slightly elongated billowing bank silhouette
      const dist = Math.hypot(nx * 0.92, ny * 1.18);
      if (dist >= 1.0) continue;

      const u = x / size, v = y / size;
      // Domain-warped FBM yields curling, organic vapor tendrils!
      const wx = fbmWarp(u * 2.6 + 1.4, v * 2.4 + 0.8) - 0.5;
      const wy = fbmWarp(u * 2.5 + 5.2, v * 2.6 + 3.1) - 0.5;
      const n = fbm(u * 3.4 + wx * 1.25, v * 3.2 + wy * 1.25);

      const radial = Math.pow(clamp(1 - dist, 0, 1), 1.65);
      const wispy = smoothstep(0.24, 0.86, n);
      const density = clamp(radial * (0.28 + wispy * 1.08), 0, 1);

      // Subtle top-lit volumetric rim shading inside each cloud bank
      const shade = 0.78 + wispy * 0.28 - ny * 0.08;
      const k = (y * size + x) * 4;
      d[k]     = clamp(Math.round(rBase * shade), 0, 255);
      d[k + 1] = clamp(Math.round(gBase * shade), 0, 255);
      d[k + 2] = clamp(Math.round(bBase * shade), 0, 255);
      d[k + 3] = clamp(Math.round(density * 255), 0, 255);
    }
  }
  sc.putImageData(img, 0, 0);
  return sp;
}

// Cache the interactive banks across desktop resizes. The opening uses a
// pre-rendered field made with the same sprites and palette.
let banks;
export function getFogSprites() {
  banks ??= [
    makeBillowSprite(101, 134, 146, 166), // Cool steel-blue astral mist
    makeBillowSprite(211, 162, 164, 168), // Silver-gray rolling vapor
    makeBillowSprite(337, 178, 164, 142), // Faint eclipse-gold backlit cloud
    makeBillowSprite(463, 118, 128, 146), // Deep shadowed quarry fog bank
  ];

  return banks;
}
