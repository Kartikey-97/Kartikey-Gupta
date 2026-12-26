import { clamp, lerp, smoothstep, createRNG } from '@/engine/shared/canvas-utils';

/* =========================================================================
   3. CRASH-PROOF SCREEN LIGHTNING ENGINE (Normal Zap + Violent LEODERO Barrage!)
   ========================================================================= */
function createScreenBoltEngine(canvas, reduceMotion) {
  const ctx = canvas.getContext('2d');
  let w = 1, h = 1;

  function resize() {
    w = canvas.width = Math.max(1, window.innerWidth);
    h = canvas.height = Math.max(1, window.innerHeight);
  }
  resize();
  window.addEventListener('resize', resize);

  let active = false;
  let startSec = 0;
  let duration = 0.62;
  let isBarrage = false;
  let flashStrength = 0.38;
  let impactX = 0, impactY = 0;
  let primaryPaths = [];
  let secondaryPaths = [];
  let sparks = [];
  let recoilClearTimer = 0;
  let recoilSecondTimer = 0;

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

  function addBranches(bolt, count, spread) {
    for (let i = 0; i < count; i++) {
      const idx = 2 + Math.floor(Math.random() * Math.max(1, bolt.length - 4));
      const p = bolt[idx];
      const ang = Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const bLen = (0.14 + Math.random() * 0.16) * Math.min(w, h) * spread;
      secondaryPaths.push(makeJaggedPath(p.x, p.y, p.x + Math.cos(ang) * bLen, p.y + Math.sin(ang) * bLen, 5, bLen * 0.28));
    }
  }

  function spawnSparks(cx, cy, count, speedMax) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 200 + Math.random() * speedMax;
      sparks.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 90, life: 0.35 + Math.random() * 0.45 });
    }
  }

  function triggerRecoil(heavy = false) {
    if (reduceMotion) return;
    const footer = document.getElementById('contactFooter');
    if (!footer) return;
    clearTimeout(recoilClearTimer);
    const cls = heavy ? 'bolt-recoil-heavy' : 'bolt-recoil';
    footer.classList.remove('bolt-recoil', 'bolt-recoil-heavy');
    void footer.offsetWidth;
    footer.classList.add(cls);
    recoilClearTimer = setTimeout(() => footer.classList.remove(cls), heavy ? 520 : 280);
  }

  function strikeFrom(vpX, vpY) {
    clearTimeout(recoilSecondTimer);
    isBarrage = false;
    duration = 0.62;
    flashStrength = 0.38;
    impactX = w * (0.38 + (Math.random() - 0.5) * 0.14);
    impactY = h * (0.48 + (Math.random() - 0.5) * 0.14);

    const mainBolt = makeJaggedPath(vpX, vpY, impactX, impactY, 12, Math.min(w, h) * 0.18);
    const upperBolt = makeJaggedPath(vpX, vpY, w * 0.18, h * 0.14, 9, Math.min(w, h) * 0.12);
    const lowerBolt = makeJaggedPath(vpX, vpY, w * 0.20, h * 0.86, 9, Math.min(w, h) * 0.12);
    primaryPaths = [mainBolt, upperBolt, lowerBolt];
    secondaryPaths = [];
    addBranches(mainBolt, 5, 1.0);
    sparks = [];
    spawnSparks(impactX, impactY, 22, 520);

    startSec = performance.now() * 0.001;
    active = true;
    triggerRecoil(false);
  }

  /** Catastrophic multi-forked sky barrage for chanting "Leodero" (Lord of Storms!) */
  function strikeLeodero(targetX, targetY) {
    isBarrage = true;
    duration = 1.45;
    flashStrength = 0.88;
    impactX = targetX;
    impactY = targetY;

    const bolt1 = makeJaggedPath(targetX + (Math.random() - 0.5) * 180, -20, targetX, targetY, 16, Math.min(w, h) * 0.22);
    const bolt2 = makeJaggedPath(w * 0.22, -20, w * 0.32, h * 0.96, 15, Math.min(w, h) * 0.20);
    const bolt3 = makeJaggedPath(w * 0.78, -20, w * 0.68, h * 0.96, 15, Math.min(w, h) * 0.20);
    const arcCross = makeJaggedPath(w * 0.26, h * 0.34, targetX, targetY, 11, Math.min(w, h) * 0.16);
    primaryPaths = [bolt1, bolt2, bolt3, arcCross];

    secondaryPaths = [];
    addBranches(bolt1, 7, 1.4);
    addBranches(bolt2, 5, 1.2);
    addBranches(bolt3, 5, 1.2);
    sparks = [];
    spawnSparks(targetX, targetY, 44, 720);
    spawnSparks(w * 0.32, h * 0.72, 22, 520);

    startSec = performance.now() * 0.001;
    active = true;
    clearTimeout(recoilSecondTimer);
    triggerRecoil(true);
    recoilSecondTimer = setTimeout(() => triggerRecoil(true), 420);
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

  function render(nowSec, dt) {
    if (!active) return;
    const age = nowSec - startSec;
    ctx.clearRect(0, 0, w, h);
    if (age > duration) { active = false; return; }

    const u = age / duration;
    let pulse;
    if (isBarrage) {
      // Three thunderous blinding surges across 1.45s
      pulse =
        Math.exp(-Math.pow((u - 0.05) / 0.045, 2)) * 1.35 +
        Math.exp(-Math.pow((u - 0.28) / 0.06, 2)) * 1.15 +
        Math.exp(-Math.pow((u - 0.56) / 0.075, 2)) * 0.85;
    } else {
      pulse = Math.exp(-Math.pow((u - 0.06) / 0.055, 2)) + Math.exp(-Math.pow((u - 0.26) / 0.075, 2)) * 0.72;
    }
    const energy = clamp(pulse, 0, isBarrage ? 1.4 : 1.1);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';

    if (energy > 0.04) {
      if (isBarrage) {
        ctx.fillStyle = `rgba(190, 224, 255, ${clamp(energy * 0.36, 0, 0.52).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      const fg = ctx.createRadialGradient(impactX, impactY, 4, impactX, impactY, Math.max(w, h) * (isBarrage ? 0.72 : 0.55));
      fg.addColorStop(0, `rgba(235, 248, 255, ${(energy * flashStrength).toFixed(3)})`);
      fg.addColorStop(0.32, `rgba(110, 178, 255, ${(energy * 0.24).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(20, 45, 95, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, w, h);

      strokeBatch(primaryPaths, `rgba(82, 152, 255, ${(energy * 0.28).toFixed(3)})`, isBarrage ? 34 : 22);
      strokeBatch(primaryPaths, `rgba(164, 220, 255, ${(energy * 0.70).toFixed(3)})`, isBarrage ? 11 : 7.5);
      strokeBatch(primaryPaths, `rgba(255, 255, 255, ${Math.min(1, energy).toFixed(3)})`, isBarrage ? 3.8 : 2.4);

      strokeBatch(secondaryPaths, `rgba(110, 180, 255, ${(energy * 0.36).toFixed(3)})`, isBarrage ? 9.5 : 7.0);
      strokeBatch(secondaryPaths, `rgba(235, 248, 255, ${(energy * 0.90).toFixed(3)})`, isBarrage ? 2.2 : 1.6);
    }

    ctx.strokeStyle = `rgba(224, 242, 255, ${clamp(1 - u * 1.05, 0, 0.92).toFixed(2)})`;
    ctx.lineWidth = isBarrage ? 2.2 : 1.8;
    ctx.beginPath();
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 640 * dt; s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.024, s.y - s.vy * 0.024);
    }
    ctx.stroke();
    ctx.restore();
  }

  return { strikeFrom, strikeLeodero, render };
}

/* =========================================================================
   4. UNIFIED CANVAS2D MIRROR FX ENGINE:
      - Bulletproof cross-browser EVERNIGHT Concealment starry brush eraser
      - FRANK LEE "King of Mushrooms" sprouting bioluminescent fungi & spores!
   ========================================================================= */
function createMirrorFxEngine(fxCanvas, maskedWrap, mirrorForm, mirrorInput, mirrorSubmit, reduceMotion) {
  const ctx = fxCanvas ? fxCanvas.getContext('2d') : null;
  let w = 700, h = 720;

  function resize() {
    if (!fxCanvas) return;
    w = fxCanvas.width = Math.max(200, fxCanvas.clientWidth || 700);
    h = fxCanvas.height = Math.max(200, fxCanvas.clientHeight || 720);
  }
  resize();
  window.addEventListener('resize', resize);

  // Starfield speckles used during Evernight Concealment wipe
  const starRng = createRNG(1337);
  const stars = Array.from({ length: 110 }, () => ({
    x: starRng(),
    y: starRng(),
    r: 0.7 + starRng() * 1.7,
    crimson: starRng() > 0.78,
    phase: starRng() * Math.PI * 2,
  }));

  // 8 zig-zagging concealment sweep strokes erasing the mirror cleanly top-to-bottom
  const sweepLines = Array.from({ length: 8 }, (_, i) => {
    const y = 0.10 + (i / 7) * 0.80;
    const rev = i % 2 === 1;
    return { x0: rev ? 0.88 : 0.12, x1: rev ? 0.12 : 0.88, y0: y - 0.025, y1: y + 0.025 };
  });

  // Frank Lee's sprouting dark-fantasy Victorian botanical fungi positioned in normalized mirror-glass ellipse space (ox, oy)
  const mushRng = createRNG(2049);
  const mushrooms = [
    { ox: -0.72, oy: 0.83, h: 92,  capR: 36, tilt: -0.32, hue: 'jade',  delay: 0.00 },
    { ox: -0.43, oy: 0.96, h: 74,  capR: 27, tilt: -0.16, hue: 'plum',  delay: 0.14 },
    { ox: -0.10, oy: 1.00, h: 106, capR: 42, tilt: -0.05, hue: 'umber', delay: 0.08 },
    { ox:  0.20, oy: 0.98, h: 80,  capR: 30, tilt:  0.10, hue: 'bone',  delay: 0.18 },
    { ox:  0.49, oy: 0.88, h: 96,  capR: 38, tilt:  0.22, hue: 'jade',  delay: 0.05 },
    { ox:  0.72, oy: 0.76, h: 70,  capR: 26, tilt:  0.34, hue: 'plum',  delay: 0.22 },
    { ox: -0.82, oy: 0.52, h: 56,  capR: 21, tilt: -0.52, hue: 'bone',  delay: 0.28 },
    { ox:  0.79, oy: 0.46, h: 60,  capR: 22, tilt:  0.52, hue: 'umber', delay: 0.24 },
  ];
  const spores = Array.from({ length: 42 }, () => ({
    ox: (mushRng() - 0.5) * 1.55,
    oy: 0.45 + mushRng() * 0.52,
    vx: (mushRng() - 0.5) * 24,
    vy: -28 - mushRng() * 44,
    r: 1.5 + mushRng() * 2.8,
    phase: mushRng() * Math.PI * 2,
    emerald: mushRng() > 0.35,
  }));

  let eraseActive = false;
  let eraseStart = 0;
  let didMidCb = false;
  let onMidCb = null;

  let mushActive = false;
  let mushStart = 0;

  function triggerEvernight(onMidConceal) {
    resize();
    onMidCb = onMidConceal;
    didMidCb = false;
    eraseStart = performance.now() * 0.001;
    eraseActive = true;
    maskedWrap?.classList.add('is-erasing');
    mirrorForm?.classList.add('is-erasing');
    if (mirrorInput) mirrorInput.disabled = true;
    if (mirrorSubmit) mirrorSubmit.disabled = true;
  }

  function triggerMushrooms() {
    mushStart = performance.now() * 0.001;
    mushActive = true;
  }

  function drawMushroom(m, grow, sway, nowSec, gCx, gCy, gRx, gRy) {
    if (grow <= 0.01) return;
    ctx.save();
    const x0 = gCx + m.ox * gRx;
    const y0 = gCy + m.oy * gRy;
    ctx.translate(x0, y0);
    ctx.rotate(m.tilt + sway * 0.045);
    ctx.scale(grow, grow);

    // Creeping dark mycelial root shadow & thin branching filaments clinging to the glass
    const rootMoss = ctx.createRadialGradient(0, 4, 2, 0, 4, m.capR * 0.82);
    rootMoss.addColorStop(0, 'rgba(8, 20, 14, 0.86)');
    rootMoss.addColorStop(0.55, 'rgba(18, 34, 24, 0.34)');
    rootMoss.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rootMoss;
    ctx.beginPath(); ctx.ellipse(0, 4, m.capR * 0.82, m.capR * 0.32, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(130, 152, 128, 0.26)';
    ctx.lineWidth = 1.1;
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(r * 2.5, 2);
      ctx.quadraticCurveTo(r * 9, 8, r * 15, 5 + Math.abs(r) * 2.5);
      ctx.stroke();
    }

    // Gnarled, curved, fibrous Victorian botanical stem (organic taper, subtle dark grain)
    const baseW = Math.max(8, m.capR * 0.24);
    const neckW = Math.max(4.5, m.capR * 0.11);
    const bend = (m.tilt > 0 ? -1 : 1) * m.capR * 0.22 + sway * 4.5;
    const topX = bend * 0.55;
    const stemG = ctx.createLinearGradient(-baseW, 0, baseW, 0);
    stemG.addColorStop(0.00, 'rgba(54, 50, 42, 0.94)');
    stemG.addColorStop(0.38, 'rgba(164, 154, 132, 0.96)');
    stemG.addColorStop(0.72, 'rgba(128, 118, 98, 0.95)');
    stemG.addColorStop(1.00, 'rgba(44, 38, 30, 0.94)');
    ctx.fillStyle = stemG;
    ctx.beginPath();
    ctx.moveTo(-baseW, 6);
    ctx.bezierCurveTo(-baseW * 0.9 + bend * 0.5, -m.h * 0.36, topX - neckW * 1.4, -m.h * 0.72, topX - neckW, -m.h);
    ctx.lineTo(topX + neckW, -m.h);
    ctx.bezierCurveTo(topX + neckW * 1.4, -m.h * 0.72, baseW * 0.9 + bend * 0.5, -m.h * 0.36, baseW, 6);
    ctx.closePath();
    ctx.fill();

    // Fine botanical vertical striations & delicate annulus veil collar on stem
    ctx.strokeStyle = 'rgba(38, 30, 22, 0.36)';
    ctx.lineWidth = 1.0;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(s * baseW * 0.38, -4);
      ctx.quadraticCurveTo(bend * 0.35 + s * neckW * 0.4, -m.h * 0.5, topX + s * neckW * 0.32, -m.h + 4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(182, 170, 146, 0.62)';
    ctx.beginPath();
    ctx.ellipse(topX + bend * 0.08, -m.h * 0.76, neckW * 1.45, neckW * 0.45, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Painterly dark-fantasy LotM fungal palettes (eerie jade, bruised plum, antique umber, moonlit bone — NO Mario cartoons!)
    const palettes = {
      jade:  ['#78b896', '#2b5e4a', '#0c1f19', 'rgba(92, 206, 152, 0.32)', '#a8e4c2'],
      plum:  ['#8c525c', '#4a212a', '#1a0a0e', 'rgba(176, 98, 122, 0.28)', '#cba0aa'],
      umber: ['#a88456', '#5e4224', '#20150a', 'rgba(208, 166, 96, 0.30)', '#d8bc8e'],
      bone:  ['#c6bfa8', '#7c7564', '#2c2820', 'rgba(184, 214, 186, 0.26)', '#e2dcc8'],
    };
    const pal = palettes[m.hue] || palettes.jade;

    ctx.translate(topX, -m.h);
    const pulse = 0.82 + Math.sin(nowSec * 2.6 + m.delay * 9) * 0.18;

    // Subtle eerie bioluminescent gill haze
    const gillGlow = ctx.createRadialGradient(0, 6, 3, 0, 6, m.capR * 1.38);
    gillGlow.addColorStop(0, pal[3]);
    gillGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gillGlow;
    ctx.globalAlpha = grow * pulse;
    ctx.beginPath(); ctx.arc(0, 6, m.capR * 1.38, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // Shaded gill cavity with fine radial lamellae ribs!
    ctx.fillStyle = pal[2];
    ctx.beginPath(); ctx.ellipse(0, 3.5, m.capR * 0.94, m.capR * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal[4];
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 0.85;
    for (let g = 0; g < 14; g++) {
      const ang = (g / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(Math.cos(ang) * m.capR * 0.90, 3 + Math.sin(ang) * m.capR * 0.20);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Organic, slightly asymmetrical ruffled bell-domed botanical cap (no sterile semi-circle!)
    const capG = ctx.createRadialGradient(-m.capR * 0.18, -m.capR * 0.45, 3, 0, -m.capR * 0.08, m.capR * 1.15);
    capG.addColorStop(0.0, pal[0]);
    capG.addColorStop(0.52, pal[1]);
    capG.addColorStop(1.0, pal[2]);
    ctx.fillStyle = capG;
    ctx.beginPath();
    ctx.moveTo(-m.capR, 4);
    ctx.bezierCurveTo(-m.capR * 0.96, -m.capR * 0.42, -m.capR * 0.44, -m.capR * 1.05, 0, -m.capR * 0.96);
    ctx.bezierCurveTo(m.capR * 0.48, -m.capR * 1.04, m.capR * 0.96, -m.capR * 0.38, m.capR, 4);
    ctx.quadraticCurveTo(m.capR * 0.48, -m.capR * 0.05, 0, -m.capR * 0.12);
    ctx.quadraticCurveTo(-m.capR * 0.48, -m.capR * 0.02, -m.capR, 4);
    ctx.closePath();
    ctx.fill();

    // Subtle organic rim highlight & faint botanical veil flecks (tiny, organic — NOT big polka dots!)
    ctx.strokeStyle = pal[4];
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = pal[4];
    ctx.globalAlpha = 0.28;
    [[-0.32, -0.34, 0.045], [0.12, -0.56, 0.04], [0.36, -0.26, 0.038], [-0.08, -0.28, 0.032], [0.22, -0.38, 0.03]].forEach(([sx, sy, sr]) => {
      ctx.beginPath(); ctx.ellipse(sx * m.capR, sy * m.capR, sr * m.capR * 1.3, sr * m.capR * 0.7, sx, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function render(nowSec) {
    if (!ctx) return;
    if (!eraseActive && !mushActive) return;

    ctx.clearRect(0, 0, w, h);

    // 1. Evernight Starry Concealment Eraser — UNCLIPPED sweeping across the ENTIRE mirror, ornate frame & parlor space!
    if (eraseActive) {
      const age = nowSec - eraseStart;
      const wipeDur = reduceMotion ? 0.01 : 1.95;
      const holdDur = 2.60;
      const fadeDur = 1.35;
      const total = wipeDur + holdDur + fadeDur;

      if (age >= total) {
        eraseActive = false;
        maskedWrap?.classList.remove('is-erasing');
        mirrorForm?.classList.remove('is-erasing');
        if (mirrorInput) mirrorInput.disabled = false;
        if (mirrorSubmit) mirrorSubmit.disabled = false;
      } else {
        let veilAlpha = 1.0;
        let prog = 1.0;
        if (age <= wipeDur) {
          prog = clamp(age / wipeDur, 0, 1);
        } else if (age <= wipeDur + holdDur) {
          if (!didMidCb) {
            didMidCb = true;
            if (onMidCb) onMidCb();
          }
        } else {
          veilAlpha = 1 - smoothstep(0, 1, clamp((age - wipeDur - holdDur) / fadeDur, 0, 1));
        }

        ctx.save();
        ctx.globalAlpha = veilAlpha;

        // Wide unclipped organic brush-arc sweep erasing the entire mirror, baroque frame, and surrounding space!
        const totalLines = sweepLines.length;
        const f = prog * totalLines;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < totalLines; i++) {
          const sl = sweepLines[i];
          const tLine = clamp(f - i, 0, 1);
          if (tLine <= 0) continue;
          const rowNorm = Math.abs((i / (totalLines - 1)) - 0.5) * 2;
          const halfSpan = lerp(0.41, 0.27, rowNorm * rowNorm);
          const xStart = sl.x0 < sl.x1 ? 0.5 - halfSpan : 0.5 + halfSpan;
          const xEnd = sl.x0 < sl.x1 ? 0.5 + halfSpan : 0.5 - halfSpan;
          const x0 = xStart * w, y0 = sl.y0 * h;
          const x1 = lerp(x0, xEnd * w, tLine);
          const y1 = lerp(y0, sl.y1 * h, tLine);

          ctx.strokeStyle = 'rgba(34, 14, 24, 0.36)';
          ctx.lineWidth = h * 0.19;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

          ctx.strokeStyle = 'rgba(5, 4, 9, 0.96)';
          ctx.lineWidth = h * 0.14;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }

        // Delicate crimson moon halo + silver starlight speckles inside the brushed night strokes
        const revealStars = smoothstep(0.30, 0.92, prog);
        if (revealStars > 0.02) {
          const moonG = ctx.createRadialGradient(w * 0.5, h * 0.38, 14, w * 0.5, h * 0.38, w * 0.28);
          moonG.addColorStop(0, `rgba(196, 56, 56, ${(0.24 * revealStars).toFixed(3)})`);
          moonG.addColorStop(0.55, `rgba(110, 24, 34, ${(0.11 * revealStars).toFixed(3)})`);
          moonG.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = moonG;
          ctx.fillRect(0, 0, w, h);

          for (let i = 0; i < stars.length; i++) {
            const s = stars[i];
            const dx = (s.x - 0.5) / 0.38;
            const dy = (s.y - 0.5) / 0.43;
            if (dx * dx + dy * dy > 1.0) continue;
            const tw = 0.55 + Math.sin(nowSec * 2.4 + s.phase) * 0.45;
            ctx.fillStyle = s.crimson
              ? `rgba(224, 108, 108, ${(0.72 * tw * revealStars).toFixed(2)})`
              : `rgba(232, 236, 248, ${(0.80 * tw * revealStars).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // 2. Frank Lee's "King of Mushrooms" sprouting fungi + drifting glowing spores (strictly clipped inside the mirror glass oval!)
    if (mushActive) {
      const age = nowSec - mushStart;
      const dur = 6.2;
      if (age >= dur) {
        mushActive = false;
      } else {
        const masterFade = age < 4.6 ? 1.0 : 1 - smoothstep(4.6, dur, age);
        const sway = Math.sin(nowSec * 2.2) * 0.6;
        const gCx = w * 0.50;
        const gCy = h * 0.49;
        const gRx = Math.min(w * 0.205, 152);
        const gRy = Math.min(h * 0.268, 214);

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(gCx, gCy, gRx, gRy, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = masterFade;

        // Rising bioluminescent spores inside the oval glass
        for (let i = 0; i < spores.length; i++) {
          const sp = spores[i];
          const pAge = (age + sp.phase * 0.25) % 2.8;
          const sy = gCy + sp.oy * gRy + sp.vy * pAge * 2.2;
          const sx = gCx + sp.ox * gRx + Math.sin(nowSec * 1.9 + sp.phase) * 18 + sp.vx * pAge * 0.35;
          const sa = Math.sin((pAge / 2.8) * Math.PI) * 0.78;
          ctx.fillStyle = sp.emerald
            ? `rgba(92, 236, 152, ${sa.toFixed(2)})`
            : `rgba(246, 206, 112, ${sa.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(sx, sy, sp.r, 0, Math.PI * 2); ctx.fill();
        }

        // Sprout all 8 botanical mushrooms organically along the lower mirror rim
        for (let i = 0; i < mushrooms.length; i++) {
          const m = mushrooms[i];
          const g = smoothstep(m.delay, m.delay + 0.85, age);
          const bounce = g < 1 ? g + Math.sin(g * Math.PI) * 0.08 : 1;
          drawMushroom(m, bounce * masterFade, sway + i * 0.04, nowSec, gCx, gCy, gRx, gRy);
        }

        // Soft emerald-obsidian glass-depth vignette at base so roots emerge organically from the dark silver depths
        const baseFade = ctx.createLinearGradient(0, gCy + gRy * 0.74, 0, gCy + gRy * 1.02);
        baseFade.addColorStop(0, 'rgba(6, 12, 10, 0)');
        baseFade.addColorStop(1, 'rgba(6, 12, 10, 0.84)');
        ctx.fillStyle = baseFade;
        ctx.fillRect(gCx - gRx, gCy + gRy * 0.70, gRx * 2, gRy * 0.35);

        ctx.restore();
      }
    }
  }

  return {
    trigger: triggerEvernight,
    triggerMushrooms,
    render,
    isActive: () => eraseActive || mushActive,
  };
}

export { createScreenBoltEngine, createMirrorFxEngine };
