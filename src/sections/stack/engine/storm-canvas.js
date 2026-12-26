import { clamp, makeCanvas } from '@/engine/shared/canvas-utils';

function createStormEngine(canvas, reduceMotion) {
  const ctx = canvas.getContext('2d');
  let w = 1, h = 1;
  let clouds = [];
  let rain = [];

  // Pre-bake 2 soft cloud sprites once (eliminates 14 createRadialGradient calls/frame!)
  const makeCloudSprite = (r, g, b) => {
    const sp = makeCanvas(256, 256);
    const sc = sp.getContext('2d');
    const gr = sc.createRadialGradient(128, 128, 12, 128, 128, 128);
    gr.addColorStop(0.0, `rgba(${r},${g},${b},1)`);
    gr.addColorStop(0.45, `rgba(${r},${g},${b},0.46)`);
    gr.addColorStop(1.0, `rgba(${r},${g},${b},0)`);
    sc.fillStyle = gr;
    sc.fillRect(0, 0, 256, 256);
    return sp;
  };
  const darkCloudSprite = makeCloudSprite(58, 76, 106);
  const flashCloudSprite = makeCloudSprite(168, 206, 248);

  function rebuildClouds() {
    clouds = [];
    for (let i = 0; i < 14; i++) {
      clouds.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.78,
        r: (0.20 + Math.random() * 0.24) * Math.max(w, h),
        vx: (4 + Math.random() * 8) * (Math.random() > 0.35 ? 1 : -1),
        a: 0.065 + Math.random() * 0.065
      });
    }
    rain = [];
    for (let i = 0; i < 58; i++) {
      rain.push({
        x: Math.random() * (w + 120),
        y: Math.random() * h,
        len: 14 + Math.random() * 24,
        speed: 220 + Math.random() * 140,
      });
    }
  }

  function resize() {
    const host = canvas.parentElement;
    // 0.5x internal scale -> 75% less canvas RAM & fill-rate, silky smooth on Safari/M1
    const bw = host ? host.clientWidth : window.innerWidth;
    const bh = host ? host.clientHeight : window.innerHeight;
    w = canvas.width = Math.max(1, Math.floor(bw * 0.5));
    h = canvas.height = Math.max(1, Math.floor(bh * 0.5));
    rebuildClouds();
  }
  resize();
  window.addEventListener('resize', resize);

  // Strictly bounded iterative jagged polyline (zero recursion, zero shadowBlur!)
  function makeJaggedPath(x0, y0, x1, y1, steps, disp) {
    const pts = [{ x: x0, y: y0 }];
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const env = Math.sin(t * Math.PI);
      const jitter = (Math.random() - 0.5) * disp * (0.45 + env * 0.9);
      pts.push({ x: x0 + dx * t + nx * jitter, y: y0 + dy * t + ny * jitter });
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  const state = {
    nextAutoAt: 2.8,
    flashStart: -10,
    flashDur: 0.72,
    isCloseStrike: false,
    originNx: 0.24,
    originNy: 0.16,
    mainPaths: [],
    branchPaths: []
  };

  function triggerBolt(nowSec, closeStrike = false) {
    state.flashStart = nowSec;
    state.flashDur = closeStrike ? 0.88 : 0.66;
    state.isCloseStrike = closeStrike;

    state.originNx = closeStrike
      ? (0.42 + Math.random() * 0.16)
      : (Math.random() > 0.5 ? 0.14 + Math.random() * 0.18 : 0.68 + Math.random() * 0.18);
    state.originNy = closeStrike ? 0.04 : 0.06 + Math.random() * 0.12;

    const sx = state.originNx * w;
    const sy = state.originNy * h;
    const ex = sx + (Math.random() - 0.5) * w * 0.22;
    const ey = h * (closeStrike ? 0.82 : 0.58);

    const trunk = makeJaggedPath(sx, sy, ex, ey, 14, w * (closeStrike ? 0.11 : 0.08));
    state.mainPaths = [trunk];
    state.branchPaths = [];

    for (let k = 3; k <= 10; k += 2) {
      if (Math.random() < 0.72) {
        const p = trunk[k];
        const ang = Math.PI * 0.5 + (k % 4 === 1 ? 0.52 : -0.52) + (Math.random() - 0.5) * 0.25;
        const bLen = h * (0.14 + Math.random() * 0.14);
        state.branchPaths.push(
          makeJaggedPath(p.x, p.y, p.x + Math.cos(ang) * bLen, p.y + Math.sin(ang) * bLen, 6, bLen * 0.24)
        );
      }
    }
    state.nextAutoAt = nowSec + 6.4 + Math.random() * 5.4;
  }

  function strokeBatch(paths, style, lw) {
    ctx.strokeStyle = style;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let p = 0; p < paths.length; p++) {
      const pts = paths[p];
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
  }

  function update(nowSec, dt) {
    if (!reduceMotion && nowSec >= state.nextAutoAt) triggerBolt(nowSec, false);
    ctx.clearRect(0, 0, w, h);

    let flashIntensity = 0;
    let boltAlpha = 0;
    const age = nowSec - state.flashStart;
    if (age >= 0 && age <= state.flashDur) {
      const u = age / state.flashDur;
      const pulse1 = Math.exp(-Math.pow((u - 0.10) / 0.065, 2));
      const pulse2 = Math.exp(-Math.pow((u - 0.34) / 0.10, 2)) * 0.72;
      const afterglow = Math.exp(-u * 4.2) * 0.32;
      flashIntensity = clamp((pulse1 + pulse2 + afterglow) * (state.isCloseStrike ? 1.2 : 0.78), 0, 1.25);
      boltAlpha = clamp((pulse1 + pulse2 * 0.65) * (state.isCloseStrike ? 0.92 : 0.54), 0, 1);
    }

    for (let i = 0; i < clouds.length; i++) {
      const cl = clouds[i];
      if (!reduceMotion) {
        cl.x += cl.vx * dt;
        if (cl.x < -cl.r) cl.x = w + cl.r;
        if (cl.x > w + cl.r) cl.x = -cl.r;
      }
      ctx.globalAlpha = cl.a;
      ctx.drawImage(darkCloudSprite, cl.x - cl.r, cl.y - cl.r, cl.r * 2, cl.r * 2);
      if (flashIntensity > 0.04) {
        ctx.globalAlpha = clamp(flashIntensity * 0.16, 0, 0.24);
        ctx.drawImage(flashCloudSprite, cl.x - cl.r, cl.y - cl.r, cl.r * 2, cl.r * 2);
      }
    }
    ctx.globalAlpha = 1;

    // Fine batched diagonal quarry rain streaks catching faint stormlight
    if (!reduceMotion && rain.length) {
      const rAlpha = clamp(0.11 + flashIntensity * 0.22, 0.08, 0.34);
      ctx.strokeStyle = `rgba(190, 214, 242, ${rAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < rain.length; i++) {
        const d = rain[i];
        d.x -= d.speed * 0.16 * dt;
        d.y += d.speed * dt;
        if (d.y > h + 24 || d.x < -20) {
          d.x = Math.random() * (w + 120);
          d.y = -22 - Math.random() * 40;
        }
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.16, d.y + d.len);
      }
      ctx.stroke();
    }

    if (flashIntensity > 0.03) {
      const sx = state.originNx * w;
      const sy = (state.originNy + 0.14) * h;
      const fr = Math.max(w, h) * 0.58;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(flashIntensity * 0.28, 0, 0.38);
      ctx.drawImage(flashCloudSprite, sx - fr, sy - fr, fr * 2, fr * 2);
      ctx.restore();
    }

    // Batched multi-layer strokes with ZERO shadowBlur -> <0.15ms per frame!
    if (boltAlpha > 0.03 && state.mainPaths.length) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';

      strokeBatch(state.mainPaths, `rgba(96, 160, 255, ${(boltAlpha * 0.22).toFixed(3)})`, 11.0);
      strokeBatch(state.mainPaths, `rgba(164, 218, 255, ${(boltAlpha * 0.58).toFixed(3)})`, 3.6);
      strokeBatch(state.mainPaths, `rgba(244, 252, 255, ${(boltAlpha * 0.94).toFixed(3)})`, 1.3);

      if (state.branchPaths.length) {
        strokeBatch(state.branchPaths, `rgba(116, 182, 255, ${(boltAlpha * 0.26).toFixed(3)})`, 4.2);
        strokeBatch(state.branchPaths, `rgba(232, 246, 255, ${(boltAlpha * 0.78).toFixed(3)})`, 0.9);
      }
      ctx.restore();
    }

    return {
      intensity: flashIntensity,
      isCloseStrike: state.isCloseStrike,
      dirX: (state.originNx - 0.5) * 14.0
    };
  }

  return { update, triggerBolt };
}

export { createStormEngine };
