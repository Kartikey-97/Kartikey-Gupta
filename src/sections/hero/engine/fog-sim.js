import { clamp, lerp, smoothstep, createRNG } from '@/engine/shared/canvas-utils';
import { getFogSprites } from './fog-sprites';
import { sdBox } from './tarot-pbr';

function createSpringPuffFog(canvas, reduceMotion) {
  const fc = canvas.getContext('2d');
  const fogScale = 0.48;
  let fw = 0;
  let fh = 0;
  let wisps = [];

  // 4 distinct atmospheric vapor palettes: cool slate depth + neutral silver mist + warm backlit eclipse glow
  const sprites = getFogSprites();

  let cardZone = { cx: 0.5, cy: 0.5, hw: 0.20, hh: 0.44 };
  let nameZone = { cx: 0.5, cy: 0.5, hw: 0.22, hh: 0.14 };
  const lantern = { x: -9999, y: -9999, prevX: -9999, prevY: -9999, vx: 0, vy: 0, active: false };

  function setZones(cZone, nZone) {
    if (cZone) cardZone = cZone;
    if (nZone) nameZone = nZone;
  }

  function setLantern(x, y, active) {
    if (active && lantern.active) {
      lantern.vx = clamp(x - lantern.x, -45, 45);
      lantern.vy = clamp(y - lantern.y, -45, 45);
    } else {
      lantern.vx = lantern.vy = 0;
    }
    lantern.prevX = lantern.x;
    lantern.prevY = lantern.y;
    lantern.x = x;
    lantern.y = y;
    lantern.active = active;
  }

  function rebuild(iw, ih) {
    fw = canvas.width = Math.max(1, Math.ceil(iw * fogScale));
    fh = canvas.height = Math.max(1, Math.ceil(ih * fogScale));
    const small = iw < 768;
    const total = small ? 38 : 68;
    const outerCount = Math.round(total * 0.74);
    wisps = [];
    const rng = createRNG(9001);

    for (let i = 0; i < total; i++) {
      const layer = i < total * 0.34 ? 0 : i < total * 0.72 ? 1 : 2; // 0=deep, 1=mid, 2=front curling
      let x = rng() * fw;
      let y = rng() * fh;
      const isOuter = i < outerCount;

      if (isOuter) {
        const band = rng();
        if (band < 0.44) {
          x = rng() * fw * Math.max(0.24, cardZone.cx - cardZone.hw + 0.08);
        } else if (band < 0.88) {
          const startX = Math.min(0.76, cardZone.cx + cardZone.hw - 0.08);
          x = (startX + rng() * (1 - startX)) * fw;
        } else if (band < 0.94) {
          y = (0.82 + rng() * 0.24) * fh;
        } else {
          y = (-0.08 + rng() * 0.26) * fh;
        }
      }

      const scaleBase = layer === 0 ? 1.38 : layer === 1 ? 1.05 : 0.84;
      const rx = (isOuter ? 140 + rng() * 140 : 108 + rng() * 98) * scaleBase * (small ? 0.7 : 1);
      const ry = rx * (0.58 + rng() * 0.24);
      const spIdx = layer === 0 ? (i % 2 === 0 ? 3 : 0) : (!isOuter && i % 3 === 0 ? 2 : (i % 4));

      wisps.push({
        x, y, rx, ry,
        layer,
        driftSpeed: (layer === 0 ? 5.5 : layer === 1 ? 11.5 : 18.0) * (rng() > 0.22 ? 1 : -0.7),
        swayAmp: 12 + rng() * 22,
        rot: (rng() - 0.5) * 0.45,
        rotSpeed: (rng() - 0.5) * 0.04,
        a: (isOuter ? 0.19 + rng() * 0.16 : 0.11 + rng() * 0.12) * (layer === 0 ? 1.1 : layer === 2 ? 0.88 : 1.0),
        p: rng() * Math.PI * 2,
        s: 0.09 + rng() * 0.12,
        sp: sprites[spIdx],
        ox: 0, oy: 0, vx: 0, vy: 0, curl: 0,
      });
    }
  }

  function render(t, tuning, scrollProgress) {
    fc.clearRect(0, 0, fw, fh);
    const lx = lantern.x * fogScale;
    const ly = lantern.y * fogScale;
    const lvx = lantern.vx * fogScale;
    const lvy = lantern.vy * fogScale;
    const amp = reduceMotion ? 0 : 1;
    const repelR = 165;
    const pocketR = 135;

    const invW = 1 / Math.max(fw, 1);
    const invH = 1 / Math.max(fh, 1);
    const asp = fw / Math.max(fh, 1);

    const scrollShiftY = -scrollProgress * fh * 0.24;
    const scrollAtten = 1 - smoothstep(0.28, 1.0, scrollProgress) * 0.62;

    // Gentle backlit volumetric golden-slate veil directly behind the Fool's eclipse
    const bgGlowA = clamp(0.08 * scrollAtten, 0, 0.12);
    if (bgGlowA > 0.005) {
      const gr = fc.createRadialGradient(fw * 0.5, fh * 0.34 + scrollShiftY * 0.3, 8, fw * 0.5, fh * 0.44 + scrollShiftY * 0.3, Math.max(fw, fh) * 0.48);
      gr.addColorStop(0, `rgba(196, 174, 134, ${bgGlowA.toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(92, 108, 134, ${(bgGlowA * 0.52).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      fc.globalAlpha = 1;
      fc.fillStyle = gr;
      fc.fillRect(0, 0, fw, fh);
    }

    // Decay pointer wake velocity smoothly
    lantern.vx *= 0.85;
    lantern.vy *= 0.85;

    for (let i = 0; i < wisps.length; i++) {
      const b = wisps[i];
      // Continuous organic wind advection wrapping smoothly across the frame
      const margin = b.rx * 1.15;
      const wrapW = fw + margin * 2;
      const advectedX = ((b.x + t * b.driftSpeed * amp + margin) % wrapW + wrapW) % wrapW - margin;
      const cx = advectedX + Math.cos(t * b.s + b.p) * b.swayAmp * amp + b.ox;
      const cy = b.y + Math.sin(t * b.s * 0.72 + b.p) * (b.swayAmp * 0.65) * amp + b.oy + scrollShiftY * (0.55 + b.layer * 0.35);

      const dx = cx - lx;
      const dy = cy - ly;
      const d = Math.hypot(dx, dy) || 1;

      if (amp && lantern.active && d < repelR) {
        const fall = Math.pow(1 - d / repelR, 1.85);
        // Radial parting + fluid curl swirl orthogonal to cursor direction
        const push = fall * (b.layer === 2 ? 3.8 : 2.2);
        const nx = dx / d, ny = dy / d;
        b.vx += nx * push + (-ny * 0.65 + lvx * 0.08) * fall;
        b.vy += ny * push + (nx * 0.65 + lvy * 0.08) * fall;
        b.curl += (nx * lvy - ny * lvx) * 0.0005 * fall;
      }

      // Silky overdamped spring recovery so parted fog gracefully drifts back together
      b.vx += -b.ox * 0.0065;
      b.vy += -b.oy * 0.0065;
      b.vx *= 0.89;
      b.vy *= 0.89;
      b.ox += b.vx;
      b.oy += b.vy;
      b.curl *= 0.94;

      const nx = cx * invW;
      const ny = cy * invH;

      const dCard = sdBox(nx * asp, ny, cardZone.cx * asp, cardZone.cy, cardZone.hw * asp, cardZone.hh);
      const outsideCard = smoothstep(-0.03, 0.16, dCard);
      let zoneWeight = lerp(tuning.cardFog, tuning.outerFog, outsideCard);

      const nameInfluence = 1 - smoothstep(0.05, 0.42, scrollProgress);
      if (nameInfluence > 0.01) {
        const dName = sdBox(nx * asp, ny, nameZone.cx * asp, nameZone.cy, nameZone.hw * asp, nameZone.hh);
        const outsideName = smoothstep(-0.03, 0.16, dName);
        const carved = lerp(Math.min(zoneWeight, tuning.nameFog), zoneWeight, outsideName);
        zoneWeight = lerp(zoneWeight, carved, nameInfluence);
      }

      let lanternPocket = 1.0;
      if (lantern.active && d < pocketR) {
        lanternPocket = lerp(0.18, 1.0, smoothstep(14, pocketR, d));
      }

      // Gently thin the lower-center band so THE FOOL cartouche & Enter link read before moving cursor
      const bottomCenter = (1 - smoothstep(0.0, 0.28, Math.abs(nx - 0.5))) * smoothstep(0.68, 0.96, ny);
      const bottomAtten = 1 - bottomCenter * 0.42;

      const finalAlpha = clamp(b.a * zoneWeight * lanternPocket * scrollAtten * bottomAtten, 0, 0.68);
      if (finalAlpha > 0.004) {
        fc.save();
        fc.translate(cx, cy);
        fc.rotate(b.rot + Math.sin(t * b.rotSpeed + b.p) * 0.18 * amp + b.curl);
        fc.globalAlpha = finalAlpha;
        fc.drawImage(b.sp, -b.rx, -b.ry, b.rx * 2, b.ry * 2);
        fc.restore();
      }
    }
  }

  return { rebuild, setZones, setLantern, render };
}

export { createSpringPuffFog };
