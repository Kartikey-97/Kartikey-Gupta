import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, createRNG } from '@/engine/shared/canvas-utils';

/* =========================================================================
   6. DEEP SMOKED-OBSIDIAN MERCURY GLASS VISUAL ENGINE
      Includes Atmospheric Queasy Nauseous Face (NO Weird Rings / NO Text!)
   ========================================================================= */
function createLiveMirrorGlassCanvas(renderer, reduceMotion, options = {}) {
  const drawTextInGlass = Boolean(options.drawTextInGlass);
  const W = 720, H = 1050;
  // Fast 360x525 living mercury glass (16x fewer pixels + zero per-frame mipmap rebuilds!)
  const scale = 0.5;
  const cv = makeCanvas(Math.round(W * scale), Math.round(H * scale));
  const ctx = cv.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  // Separate dirty-flagged high-res 3D in-glass typography layer (ZERO per-frame uploads/mipmaps when idle!)
  let textCv = null;
  let tctx = null;
  let textTex = null;
  let lastTextSig = '';
  let fontsReadyDirty = false;
  if (drawTextInGlass) {
    const tScale = 1.5; // 1080x1575 retina serif typography with 16x anisotropy
    textCv = makeCanvas(Math.round(W * tScale), Math.round(H * tScale));
    tctx = textCv.getContext('2d');
    tctx.setTransform(tScale, 0, 0, tScale, 0, 0);
    textTex = new THREE.CanvasTexture(textCv);
    textTex.colorSpace = THREE.SRGBColorSpace;
    textTex.generateMipmaps = true;
    textTex.minFilter = THREE.LinearMipmapLinearFilter;
    textTex.magFilter = THREE.LinearFilter;
    textTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { fontsReadyDirty = true; });
    }
  }

  // Pre-baked soft radial mist wisp sprite (avoids 10x createRadialGradient allocations per tick!)
  const wispSprite = makeCanvas(64, 64);
  {
    const wc = wispSprite.getContext('2d');
    const wg = wc.createRadialGradient(32, 32, 2, 32, 32, 32);
    wg.addColorStop(0, 'rgba(255, 255, 255, 1)');
    wg.addColorStop(0.55, 'rgba(255, 255, 255, 0.32)');
    wg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    wc.fillStyle = wg;
    wc.fillRect(0, 0, 64, 64);
  }
  const wispTintCv = makeCanvas(64, 64);
  const wispTintCtx = wispTintCv.getContext('2d');
  let lastWispTint = '';
  function getTintedWisp(r, g, b) {
    const key = `${r},${g},${b}`;
    if (key !== lastWispTint) {
      lastWispTint = key;
      wispTintCtx.clearRect(0, 0, 64, 64);
      wispTintCtx.globalCompositeOperation = 'source-over';
      wispTintCtx.drawImage(wispSprite, 0, 0);
      wispTintCtx.globalCompositeOperation = 'source-in';
      wispTintCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      wispTintCtx.fillRect(0, 0, 64, 64);
      wispTintCtx.globalCompositeOperation = 'source-over';
    }
    return wispTintCv;
  }

  const irisRng = createRNG(4099);
  const irisFibers = Array.from({ length: 84 }, (_, i) => ({
    angle: (i / 84) * Math.PI * 2 + (irisRng() - 0.5) * 0.06,
    innerR: 0.36 + irisRng() * 0.14,
    outerR: 0.80 + irisRng() * 0.16,
    bright: irisRng() > 0.42,
    alpha: 0.14 + irisRng() * 0.24,
    width: 1.0 + irisRng() * 1.4
  }));

  const wisps = Array.from({ length: 10 }, (_, i) => ({
    x: Math.random(), y: Math.random(),
    r: 0.25 + Math.random() * 0.28,
    vx: (0.015 + Math.random() * 0.020) * (i % 2 ? 1 : -1),
    vy: (0.012 + Math.random() * 0.018) * (i % 3 ? -1 : 1),
    phase: Math.random() * Math.PI * 2
  }));

  const motesRng = createRNG(9917);
  const motes = Array.from({ length: 24 }, () => ({
    x: motesRng(),
    y: motesRng(),
    r: 1.4 + motesRng() * 2.4,
    vy: 0.012 + motesRng() * 0.018,
    drift: (motesRng() - 0.5) * 0.014,
    phase: motesRng() * Math.PI * 2,
    alpha: 0.16 + motesRng() * 0.24,
  }));

  const state = {
    mood: 'normal', // normal | golden | dread | terrified | amon | adam_1 | adam_2 | adam_3 | nauseous
    adamEyeOpen: 0,
    nauseaLevel: 0,
    nextBlinkAt: 3.5,
    blinkStart: -10,
    cursorNx: 0.5, cursorNy: 0.5,
    mirrorYaw: 0, mirrorPitch: 0,
    replyText: "Ask what you wish to know about Kartikey's projects, stack, or background.",
    replyTone: 'normal', // normal | lore | golden | adam
    replyShift: 'none',  // none | adam | amon
    replyShiftLerp: 0,
    replyErasing: false,
    divining: false,
    diviningFade: 0,
    diviningVisualIdx: 0,
    diviningPrevIdx: -1,
    diviningSwapT: 1,
    diviningNextSwapAt: 0,
    diviningSeed: 0,
  };

  let wasDivining = false;

  const constellationRng = createRNG(7723);
  const constellationNodes = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2 + constellationRng() * 0.4;
    const rad = 38 + constellationRng() * 145;
    return {
      bx: Math.cos(a) * rad,
      by: Math.sin(a) * rad,
      px: constellationRng() * Math.PI * 2,
      py: constellationRng() * Math.PI * 2,
      sx: 0.65 + constellationRng() * 0.7,
      sy: 0.55 + constellationRng() * 0.7,
      amp: 14 + constellationRng() * 18,
      r: 2.0 + constellationRng() * 2.8,
      bright: i % 3 === 0,
    };
  });

  function pickNextDiviningVisual(excludeIdx) {
    const count = 8;
    let next = Math.floor(Math.random() * (count - 1));
    if (next >= excludeIdx) next += 1;
    return next;
  }

  /**
   * 8 Distinct Victorian / LOTM Procedural Silver-and-Gold Waiting Visuals
   * Rendered directly inside the smoked mercury mirror glass while awaiting /api/arrodes
   * (zero text, zero shadowBlur, silky 30+ fps even on MacBook Air / Safari!)
   */
  function drawDiviningVisual(idx, t, alpha) {
    if (alpha <= 0.01) return;
    const cx = W * 0.5;
    const cy = H * 0.485;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Subtle atmospheric depth behind every visual so it emerges organically from the glass
    const backHalo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 225);
    backHalo.addColorStop(0.0, 'rgba(214, 224, 240, 0.11)');
    backHalo.addColorStop(0.45, 'rgba(198, 172, 118, 0.055)');
    backHalo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = backHalo;
    ctx.beginPath();
    ctx.arc(cx, cy, 225, 0, Math.PI * 2);
    ctx.fill();

    if (idx === 0) {
      // 0: Liquid Mercury Ripples — undulating concentric quicksilver waves
      ctx.translate(cx, cy);
      for (let w = 0; w < 5; w++) {
        const p = (t * 0.48 + w / 5) % 1;
        const rad = 22 + p * 186;
        const waveA = Math.sin(p * Math.PI) * 0.78;
        ctx.beginPath();
        const steps = 60;
        for (let s = 0; s <= steps; s++) {
          const ang = (s / steps) * Math.PI * 2;
          const wobble = Math.sin(ang * 5 + t * 2.8 + w * 1.4) * (4.5 * p) + Math.cos(ang * 3 - t * 2.1) * (3.2 * p);
          const rx = Math.cos(ang) * (rad + wobble);
          const ry = Math.sin(ang) * (rad + wobble);
          if (s === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(176, 196, 224, ${(waveA * 0.24).toFixed(3)})`;
        ctx.lineWidth = 8.5;
        ctx.stroke();
        ctx.strokeStyle = w % 2 === 0
          ? `rgba(232, 240, 250, ${(waveA * 0.85).toFixed(3)})`
          : `rgba(236, 206, 142, ${(waveA * 0.75).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      // Gleaming central quicksilver drop
      const dropR = 12 + Math.sin(t * 4.2) * 3.5;
      const dropG = ctx.createRadialGradient(-3, -3, 1, 0, 0, dropR);
      dropG.addColorStop(0, '#ffffff');
      dropG.addColorStop(0.5, '#cdd9ea');
      dropG.addColorStop(1, 'rgba(130, 150, 180, 0)');
      ctx.fillStyle = dropG;
      ctx.beginPath();
      ctx.arc(0, 0, dropR, 0, Math.PI * 2);
      ctx.fill();
    } else if (idx === 1) {
      // 1: Seer's Celestial Astrolabe — counter-rotating antique brass & silver graduated rings
      ctx.translate(cx, cy);
      // Outer graduated ring
      ctx.save();
      ctx.rotate(t * 0.34);
      ctx.strokeStyle = 'rgba(222, 192, 130, 0.58)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 178, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const major = i % 3 === 0;
        const r0 = major ? 164 : 170;
        ctx.strokeStyle = major ? 'rgba(244, 218, 156, 0.78)' : 'rgba(202, 214, 230, 0.36)';
        ctx.lineWidth = major ? 2.1 : 1.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * 178, Math.sin(a) * 178);
        ctx.stroke();
      }
      ctx.restore();

      // Middle counter-rotating silver ecliptic ring + orbiting moon bead
      ctx.save();
      ctx.rotate(-t * 0.62);
      ctx.strokeStyle = 'rgba(218, 228, 242, 0.66)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 134, 118, 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(228, 198, 138, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 96, 0, Math.PI * 2);
      ctx.stroke();
      // Orbiting silver moon bead
      const mAng = t * 1.4;
      const mx = Math.cos(mAng) * 134;
      const my = Math.sin(mAng) * 118;
      ctx.fillStyle = '#f8efd6';
      ctx.beginPath();
      ctx.arc(mx, my, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner 8-point compass star
      ctx.save();
      ctx.rotate(t * 0.85);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const len = i % 2 === 0 ? 74 : 44;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 218, 158, 0.85)' : 'rgba(208, 222, 240, 0.56)';
        ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (idx === 2) {
      // 2: Astral Constellation Web — drifting star nodes connecting with luminous silver filaments
      ctx.translate(cx, cy);
      const pts = constellationNodes.map((n) => ({
        x: n.bx + Math.cos(t * n.sx + n.px) * n.amp,
        y: n.by + Math.sin(t * n.sy + n.py) * n.amp,
        r: n.r,
        bright: n.bright,
      }));
      // Connect nearby stars
      const maxDist = 148;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d = Math.hypot(dx, dy);
          if (d < maxDist) {
            const fa = (1 - d / maxDist) * 0.62;
            ctx.strokeStyle = (i + j) % 3 === 0
              ? `rgba(238, 208, 146, ${fa.toFixed(3)})`
              : `rgba(212, 226, 246, ${fa.toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }
      // Draw stars + 4-point glints
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const pulse = 0.72 + 0.28 * Math.sin(t * 3.4 + i * 1.1);
        const sg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 4.5);
        sg.addColorStop(0, p.bright ? 'rgba(255, 238, 192, 0.92)' : 'rgba(226, 238, 255, 0.85)');
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (p.bright) {
          const sp = 11 * pulse;
          ctx.strokeStyle = 'rgba(255, 244, 212, 0.82)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.x - sp, p.y); ctx.lineTo(p.x + sp, p.y);
          ctx.moveTo(p.x, p.y - sp); ctx.lineTo(p.x, p.y + sp);
          ctx.stroke();
        }
      }
    } else if (idx === 3) {
      // 3: Lunar Eclipse Halo — velvet obsidian moon with rotating molten-gold & silver corona
      ctx.translate(cx, cy);
      const moonR = 78;
      // Rotating subtle corona filaments
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 + t * 0.28;
        const flare = 32 + Math.sin(i * 3.1 + t * 2.6) * 24 + Math.cos(i * 5.0 - t * 1.9) * 14;
        const g = ctx.createLinearGradient(
          Math.cos(a) * moonR, Math.sin(a) * moonR,
          Math.cos(a) * (moonR + flare), Math.sin(a) * (moonR + flare)
        );
        g.addColorStop(0, i % 2 === 0 ? 'rgba(248, 218, 146, 0.52)' : 'rgba(212, 226, 246, 0.44)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (moonR - 2), Math.sin(a) * (moonR - 2));
        ctx.lineTo(Math.cos(a) * (moonR + flare), Math.sin(a) * (moonR + flare));
        ctx.stroke();
      }
      // Soft corona ring
      const corG = ctx.createRadialGradient(0, 0, moonR * 0.92, 0, 0, moonR + 68);
      corG.addColorStop(0.0, 'rgba(255, 232, 174, 0.88)');
      corG.addColorStop(0.22, 'rgba(232, 192, 114, 0.40)');
      corG.addColorStop(0.60, 'rgba(182, 200, 224, 0.12)');
      corG.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = corG;
      ctx.beginPath();
      ctx.arc(0, 0, moonR + 68, 0, Math.PI * 2);
      ctx.fill();
      // Deep obsidian eclipse body
      ctx.fillStyle = '#070709';
      ctx.beginPath();
      ctx.arc(0, 0, moonR, 0, Math.PI * 2);
      ctx.fill();
      // Orbiting diamond-ring glint along the rim
      const dAng = t * 1.25 - 0.8;
      const dx = Math.cos(dAng) * (moonR + 1);
      const dy = Math.sin(dAng) * (moonR + 1);
      const diaG = ctx.createRadialGradient(dx, dy, 1, dx, dy, 34);
      diaG.addColorStop(0, '#fffdf4');
      diaG.addColorStop(0.3, 'rgba(255, 228, 158, 0.72)');
      diaG.addColorStop(1, 'rgba(255, 228, 158, 0)');
      ctx.fillStyle = diaG;
      ctx.beginPath();
      ctx.arc(dx, dy, 34, 0, Math.PI * 2);
      ctx.fill();
    } else if (idx === 4) {
      // 4: Spirit Pendulum Divination — antique silver/gold crystal pendulum sweeping across mist arc
      const pivX = cx;
      const pivY = H * 0.27;
      const rodLen = 285;
      const swing = Math.sin(t * 2.85) * 0.44;

      // Graduated arcane divination arc below
      ctx.strokeStyle = 'rgba(224, 198, 140, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pivX, pivY, rodLen + 26, Math.PI * 0.5 - 0.56, Math.PI * 0.5 + 0.56);
      ctx.stroke();
      for (let i = -4; i <= 4; i++) {
        const a = Math.PI * 0.5 + i * 0.125;
        ctx.strokeStyle = i === 0 ? 'rgba(248, 222, 162, 0.72)' : 'rgba(208, 220, 236, 0.36)';
        ctx.lineWidth = i === 0 ? 2.0 : 1.2;
        ctx.beginPath();
        ctx.moveTo(pivX + Math.cos(a) * (rodLen + 18), pivY + Math.sin(a) * (rodLen + 18));
        ctx.lineTo(pivX + Math.cos(a) * (rodLen + 34), pivY + Math.sin(a) * (rodLen + 34));
        ctx.stroke();
      }

      // Luminous vapor echo trail behind the swinging bob
      for (let tr = 4; tr >= 1; tr--) {
        const pastSw = Math.sin((t - tr * 0.045) * 2.85) * 0.44;
        const tx = pivX + Math.sin(pastSw) * rodLen;
        const ty = pivY + Math.cos(pastSw) * rodLen;
        ctx.fillStyle = `rgba(226, 204, 152, ${(0.18 - tr * 0.036).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(tx, ty, 14 - tr * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delicate chain & top ring
      const bobX = pivX + Math.sin(swing) * rodLen;
      const bobY = pivY + Math.cos(swing) * rodLen;
      ctx.strokeStyle = 'rgba(232, 222, 198, 0.68)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pivX, pivY);
      ctx.lineTo(bobX - Math.sin(swing) * 22, bobY - Math.cos(swing) * 22);
      ctx.stroke();
      ctx.fillStyle = '#e8cc90';
      ctx.beginPath();
      ctx.arc(pivX, pivY, 5, 0, Math.PI * 2);
      ctx.fill();

      // Faceted Victorian silver-gold crystal plumb bob
      ctx.save();
      ctx.translate(bobX, bobY);
      ctx.rotate(-swing);
      const bobGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
      bobGlow.addColorStop(0, 'rgba(255, 236, 186, 0.45)');
      bobGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bobGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e7eef8';
      ctx.strokeStyle = '#e8c47a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(13, -4);
      ctx.lineTo(0, 28);
      ctx.lineTo(-13, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (idx === 5) {
      // 5: Quicksilver Vortex — 3 logarithmic spiral arms of luminous mercury pearls curling inward
      ctx.translate(cx, cy);
      for (let arm = 0; arm < 3; arm++) {
        const baseA = (arm / 3) * Math.PI * 2 - t * 1.15;
        ctx.beginPath();
        for (let s = 0; s <= 32; s++) {
          const frac = s / 32;
          const r = 16 + frac * 185;
          const ang = baseA + frac * 3.1;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = arm === 0 ? 'rgba(238, 206, 138, 0.34)' : 'rgba(202, 218, 240, 0.30)';
        ctx.lineWidth = 3.0;
        ctx.stroke();

        // Swirling mercury droplets flowing inward along each arm
        for (let k = 0; k < 12; k++) {
          const u = ((k / 12) - (t * 0.42 % 1) + 1) % 1;
          const r = 14 + u * 185;
          const ang = baseA + u * 3.1;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          const da = Math.sin(u * Math.PI) * 0.90;
          const dr = 2.2 + (1 - u) * 3.8;
          ctx.fillStyle = k % 3 === 0
            ? `rgba(250, 224, 162, ${da.toFixed(3)})`
            : `rgba(228, 238, 252, ${da.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, dr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const coreG = ctx.createRadialGradient(0, 0, 1, 0, 0, 28);
      coreG.addColorStop(0, '#ffffff');
      coreG.addColorStop(0.45, 'rgba(244, 218, 160, 0.65)');
      coreG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
    } else if (idx === 6) {
      // 6: Crystalline Frost Filigree — 6-fold Victorian frost & gold dendrites crystallizing outward
      ctx.translate(cx, cy);
      const grow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.1 - Math.PI * 0.5));
      ctx.rotate(t * 0.18);
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i / 6) * Math.PI * 2);
        const len = 175 * grow;
        ctx.strokeStyle = 'rgba(222, 234, 248, 0.72)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();

        // Symmetrical secondary filigree branches
        for (let b = 1; b <= 3; b++) {
          const pos = len * (b * 0.27);
          const bLen = (48 - b * 9) * smoothstep(b * 0.22, 0.95, grow);
          if (bLen > 1) {
            ctx.strokeStyle = b === 2 ? 'rgba(240, 210, 144, 0.70)' : 'rgba(206, 222, 242, 0.56)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos + bLen * 0.62, -bLen * 0.76);
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos + bLen * 0.62, bLen * 0.76);
            ctx.stroke();
          }
        }
        // Tip diamond glint
        ctx.fillStyle = 'rgba(248, 242, 224, 0.84)';
        ctx.beginPath();
        ctx.arc(len, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Subtle hexagonal core frame
      ctx.strokeStyle = 'rgba(238, 208, 146, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 34 * grow + 8;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    } else {
      // 7: Door of Light Portals — infinite breathing nested silver-gold diamond & octagram gates
      ctx.translate(cx, cy);
      for (let p = 0; p < 5; p++) {
        const phase = (t * 0.52 + p / 5) % 1;
        const size = 24 + Math.pow(phase, 1.35) * 195;
        const pa = Math.sin(phase * Math.PI) * 0.82;
        ctx.save();
        ctx.rotate((p % 2 === 0 ? 1 : -1) * (0.18 * phase) + (p % 2 === 0 ? 0 : Math.PI * 0.25));
        ctx.strokeStyle = p % 2 === 0
          ? `rgba(244, 218, 158, ${pa.toFixed(3)})`
          : `rgba(216, 230, 248, ${(pa * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2.0 + (1 - phase) * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -size * 1.15);
        ctx.lineTo(size * 0.86, 0);
        ctx.lineTo(0, size * 1.15);
        ctx.lineTo(-size * 0.86, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      const centerG = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
      centerG.addColorStop(0, 'rgba(255, 246, 218, 0.72)');
      centerG.addColorStop(0.5, 'rgba(222, 194, 134, 0.24)');
      centerG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = centerG;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawGlassReplyText(dt) {
    if (!drawTextInGlass || !tctx || !textTex) return;
    const targetShift = state.replyShift === 'amon' ? 1.0 : state.replyShift === 'adam' ? 0.85 : 0.0;
    state.replyShiftLerp += (targetShift - state.replyShiftLerp) * (1 - Math.exp(-dt * 7.5));
    if (Math.abs(targetShift - state.replyShiftLerp) < 0.004) state.replyShiftLerp = targetShift;

    const nauseaHide = 1 - smoothstep(0.05, 0.42, state.nauseaLevel);
    const diviningHide = 1 - smoothstep(0.04, 0.44, state.diviningFade);
    const eraseDim = state.replyErasing ? 0.10 : 1.0;
    const alpha = nauseaHide * diviningHide * eraseDim;

    const text = (state.replyText || '').trim();
    const sig = `${text}|${state.replyTone}|${Math.round(state.replyShiftLerp * 60)}|${Math.round(alpha * 50)}|${fontsReadyDirty ? 'f' : ''}`;
    if (sig === lastTextSig) return;
    lastTextSig = sig;
    fontsReadyDirty = false;

    tctx.clearRect(0, 0, W, H);
    if (!text || alpha <= 0.01) {
      textTex.needsUpdate = true;
      return;
    }

    const len = text.length;
    const isLore = state.replyTone === 'lore' || state.replyTone === 'golden' || state.replyTone === 'adam';
    const fontSize = len > 300 ? 28 : len > 220 ? 32 : len > 155 ? 36 : len > 105 ? 40 : (isLore ? 48 : 44);
    const lineHeight = Math.round(fontSize * 1.34);
    const maxW = 540;

    tctx.save();
    tctx.globalAlpha = alpha;
    tctx.font = `${state.replyTone === 'lore' || state.replyTone === 'golden' ? 'italic ' : ''}500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';

    // Word-wrap cleanly inside the smoked silver oval width
    const words = text.split(/\s+/);
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? `${cur} ${words[i]}` : words[i];
      if (tctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);

    const totalH = (lines.length - 1) * lineHeight;
    const baseY = lerp(H * 0.50, H * 0.64, state.replyShiftLerp);
    const startY = baseY - totalH * 0.5;

    // Crisp luminous ink recessed cleanly inside the smoked mercury mirror (tight shadow -> zero fuzzy blur!)
    if (state.replyTone === 'golden') {
      tctx.fillStyle = '#ffe9ae';
      tctx.shadowColor = 'rgba(242, 200, 108, 0.45)';
      tctx.shadowBlur = 7;
    } else if (state.replyTone === 'adam') {
      tctx.fillStyle = '#f8d88a';
      tctx.shadowColor = 'rgba(232, 184, 88, 0.36)';
      tctx.shadowBlur = 6;
    } else if (state.replyTone === 'divining') {
      tctx.fillStyle = '#d7e2f2';
      tctx.shadowColor = 'rgba(148, 184, 232, 0.42)';
      tctx.shadowBlur = 8;
    } else if (state.replyTone === 'lore') {
      tctx.fillStyle = '#f3e1b2';
      tctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      tctx.shadowBlur = 5;
    } else {
      tctx.fillStyle = '#f6f3ec';
      tctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
      tctx.shadowBlur = 5;
    }
    tctx.shadowOffsetY = 2;

    for (let i = 0; i < lines.length; i++) {
      tctx.fillText(lines[i], W * 0.5, startY + i * lineHeight);
    }
    tctx.restore();
    textTex.needsUpdate = true;
  }

  /**
   * Photorealistic Visionary's Golden Eye emerging organically from smoked mercury mist
   * (zero harsh cartoon outline; soft socket shadow, scleral depth, cathedral reflection & golden crypts!)
   */
  function drawAdamSingleEye(cx, cy, scale, openFrac, lookX, lookY, lockedOnYou) {
    if (openFrac <= 0.02) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // 1. Wide featherless atmospheric shadow melting seamlessly into the mirror mist (no oval rim!)
    const socket = ctx.createRadialGradient(0, 2, 16, 0, 2, 220);
    socket.addColorStop(0.00, 'rgba(6, 5, 4, 0.72)');
    socket.addColorStop(0.32, 'rgba(10, 8, 6, 0.36)');
    socket.addColorStop(0.68, 'rgba(10, 8, 6, 0.10)');
    socket.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = socket;
    ctx.beginPath(); ctx.arc(0, 2, 220, 0, Math.PI * 2); ctx.fill();

    // Subtle warm golden aura seeping out from the Visionary's gaze
    const haze = ctx.createRadialGradient(lookX * 0.4, lookY * 0.3, 10, 0, 0, 152);
    haze.addColorStop(0.00, lockedOnYou ? 'rgba(244, 196, 98, 0.30)' : 'rgba(218, 174, 96, 0.18)');
    haze.addColorStop(0.55, 'rgba(104, 72, 34, 0.09)');
    haze.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = haze;
    ctx.beginPath(); ctx.arc(0, 0, 152, 0, Math.PI * 2); ctx.fill();

    // Soft sculpted upper brow/lid crease emerging softly out of mist
    const hUp = 44 * openFrac;
    const hDn = 31 * openFrac;
    const creaseG = ctx.createLinearGradient(0, -hUp - 38, 0, -hUp + 6);
    creaseG.addColorStop(0.0, 'rgba(162, 134, 98, 0)');
    creaseG.addColorStop(0.55, `rgba(178, 150, 112, ${(0.18 * openFrac).toFixed(3)})`);
    creaseG.addColorStop(1.0, 'rgba(8, 6, 5, 0)');
    ctx.strokeStyle = creaseG;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-98, -8);
    ctx.bezierCurveTo(-48, -hUp * 1.48 - 10, 48, -hUp * 1.48 - 10, 98, -8);
    ctx.stroke();

    // 2. Eye aperture clip (gently asymmetrical inner tear duct at left)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-84, 3);
    ctx.bezierCurveTo(-44, -hUp * 1.18, 42, -hUp * 1.24, 82, 0);
    ctx.bezierCurveTo(44, hDn * 1.18, -42, hDn * 1.14, -84, 3);
    ctx.closePath();
    ctx.clip();

    // Curved warm ivory-parchment sclera shadowed realistically toward the corners
    const scleraG = ctx.createRadialGradient(lookX * 0.25, -4, 8, 0, 2, 86);
    scleraG.addColorStop(0.00, '#c2b9a8');
    scleraG.addColorStop(0.45, '#8c8376');
    scleraG.addColorStop(0.78, '#3d342c');
    scleraG.addColorStop(1.00, '#0d0b09');
    ctx.fillStyle = scleraG;
    ctx.fillRect(-95, -62, 190, 124);

    // Subtle rosy inner caruncle (tear duct) shadow giving real organic anatomy
    const ductG = ctx.createRadialGradient(-78, 3, 2, -74, 3, 20);
    ductG.addColorStop(0, 'rgba(136, 74, 62, 0.52)');
    ductG.addColorStop(1, 'rgba(136, 74, 62, 0)');
    ctx.fillStyle = ductG;
    ctx.beginPath(); ctx.arc(-74, 3, 20, 0, Math.PI * 2); ctx.fill();

    // Faint organic scleral micro-veins at outer edges
    ctx.strokeStyle = 'rgba(116, 56, 48, 0.26)';
    ctx.lineWidth = 0.85;
    [[-72, 6, -46, 2], [-66, -8, -44, -2], [72, 4, 48, 6], [68, -6, 46, -1]].forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 3, x1, y1);
      ctx.stroke();
    });

    // 3. Intricate multi-layered molten-gold & honey-amber iris
    const ix = lookX;
    const iy = lookY;
    const irisR = 35;

    // Dark smoky limbal outer ring
    const irisBase = ctx.createRadialGradient(ix, iy, irisR * 0.16, ix, iy, irisR);
    irisBase.addColorStop(0.00, '#fae49c');
    irisBase.addColorStop(0.28, '#e3ae48');
    irisBase.addColorStop(0.58, '#a86e1c');
    irisBase.addColorStop(0.84, '#42280c');
    irisBase.addColorStop(0.96, '#140c05');
    irisBase.addColorStop(1.00, 'rgba(12, 8, 4, 0.92)');
    ctx.fillStyle = irisBase;
    ctx.beginPath(); ctx.arc(ix, iy, irisR, 0, Math.PI * 2); ctx.fill();

    // Fine radiating crypt fibers
    for (let i = 0; i < irisFibers.length; i++) {
      const f = irisFibers[i];
      ctx.strokeStyle = f.bright
        ? `rgba(255, 234, 168, ${(f.alpha * 1.15).toFixed(2)})`
        : `rgba(54, 28, 6, ${(f.alpha * 0.98).toFixed(2)})`;
      ctx.lineWidth = f.width * 0.95;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(f.angle) * irisR * f.innerR, iy + Math.sin(f.angle) * irisR * f.innerR);
      ctx.lineTo(ix + Math.cos(f.angle) * irisR * f.outerR, iy + Math.sin(f.angle) * irisR * f.outerR);
      ctx.stroke();
    }

    // Subtle luminous golden collarette ring encircling the pupil
    ctx.strokeStyle = 'rgba(255, 230, 152, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ix, iy, irisR * 0.48, 0, Math.PI * 2); ctx.stroke();

    // Sharp deep abyssal pupil (constricts chillingly when locked onto the visitor!)
    const pupilR = irisR * (lockedOnYou ? 0.27 : 0.37);
    const pupG = ctx.createRadialGradient(ix, iy, 2, ix, iy, pupilR);
    pupG.addColorStop(0.0, '#020202');
    pupG.addColorStop(0.82, '#050404');
    pupG.addColorStop(1.0, 'rgba(30, 18, 6, 0.72)');
    ctx.fillStyle = pupG;
    ctx.beginPath(); ctx.arc(ix, iy, pupilR, 0, Math.PI * 2); ctx.fill();

    // Realistic heavy upper eyelid shadow falling smoothly across top of iris & sclera
    const lidShadow = ctx.createLinearGradient(0, -hUp - 6, 0, -hUp + 42);
    lidShadow.addColorStop(0.00, 'rgba(4, 3, 3, 0.98)');
    lidShadow.addColorStop(0.45, 'rgba(8, 6, 5, 0.58)');
    lidShadow.addColorStop(1.00, 'rgba(8, 6, 5, 0)');
    ctx.fillStyle = lidShadow;
    ctx.fillRect(-95, -62, 190, 124);

    // Subtle misty feather around outer eye perimeter so it melts seamlessly into smoked glass!
    const rimFeath = ctx.createRadialGradient(0, 0, 42, 0, 0, 88);
    rimFeath.addColorStop(0, 'rgba(10, 9, 8, 0)');
    rimFeath.addColorStop(0.75, 'rgba(10, 9, 8, 0.42)');
    rimFeath.addColorStop(1, 'rgba(10, 9, 8, 0.95)');
    ctx.fillStyle = rimFeath;
    ctx.fillRect(-95, -62, 190, 124);

    // Wet cornea arched cathedral-window specular catchlight (far eerier than a flat dot!)
    ctx.save();
    ctx.translate(ix - 11, iy - 11);
    ctx.rotate(-0.42);
    ctx.fillStyle = 'rgba(255, 250, 236, 0.86)';
    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.lineTo(-6, -1);
    ctx.quadraticCurveTo(0, -7, 6, -1);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Subtle lower-right rim reflection on wet lower tear line
    ctx.fillStyle = 'rgba(246, 214, 146, 0.44)';
    ctx.beginPath(); ctx.ellipse(ix + 12, iy + 12, 4.5, 1.8, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Soft feathered lash shadow ribbon (NOT a harsh solid black marker stroke!)
    ctx.strokeStyle = 'rgba(4, 3, 3, 0.65)';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-84, 3);
    ctx.bezierCurveTo(-44, -hUp * 1.18, 42, -hUp * 1.24, 82, 0);
    ctx.stroke();

    // Delicate faint golden specular highlight along wet lower lid rim
    ctx.strokeStyle = `rgba(218, 192, 142, ${(0.22 * openFrac).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-60, hDn * 0.68);
    ctx.bezierCurveTo(-24, hDn * 1.06, 24, hDn * 1.08, 60, hDn * 0.64);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Atmospheric Mercury-Mist Nauseous Face (Replaces Circular Lines & Text When Spun Rapidly!):
   * Tightly wincing pinched eyes, worried furrowed brows, puffed queasy green cheeks,
   * wobbling mouth holding back a barf, and a glistening sliding sweat drop!
   */
  function drawNauseousFace(t, alpha) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = alpha;

    const heaveX = Math.sin(t * 4.4) * 10;
    const heaveY = Math.sin(t * 6.2) * 12;
    const tilt = Math.sin(t * 3.2) * 0.065;
    const gulp = 1 + Math.sin(t * 5.8) * 0.045; // Subtle puffed-cheek swallow/gag rhythm

    ctx.translate(W * 0.50 + heaveX, H * 0.48 + heaveY);
    ctx.rotate(tilt);

    // 1. Soft ghostly pale-sage face glow emerging from the dark green-tinted mercury
    const faceGlow = ctx.createRadialGradient(0, -10, 24, 0, 0, 250);
    faceGlow.addColorStop(0.00, 'rgba(154, 214, 132, 0.24)');
    faceGlow.addColorStop(0.52, 'rgba(92, 148, 78, 0.12)');
    faceGlow.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = faceGlow;
    ctx.beginPath(); ctx.arc(0, 0, 250, 0, Math.PI * 2); ctx.fill();

    // 2. Sickly Puffed Queasy Cheek Swells (Pulsing slightly as it holds back a gag)
    [-112, 112].forEach((cx) => {
      const chG = ctx.createRadialGradient(cx, 56, 6, cx, 56, 64 * gulp);
      chG.addColorStop(0.0, 'rgba(156, 218, 126, 0.36)');
      chG.addColorStop(0.55, 'rgba(104, 166, 86, 0.16)');
      chG.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = chG;
      ctx.beginPath(); ctx.arc(cx, 56, 64 * gulp, 0, Math.PI * 2); ctx.fill();
    });

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Helper for luminous misty silver-green strokes with soft halo (no shadowBlur!)
    const drawMistStroke = (pathFn, mainW, mainCol) => {
      ctx.strokeStyle = 'rgba(136, 206, 112, 0.26)';
      ctx.lineWidth = mainW + 10;
      pathFn(); ctx.stroke();
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = mainW;
      pathFn(); ctx.stroke();
    };

    // 3. Worried Slanted Queasy Eyebrows
    drawMistStroke(() => {
      ctx.beginPath();
      ctx.moveTo(-148, -68); ctx.quadraticCurveTo(-98, -82, -52, -104);
      ctx.moveTo( 148, -68); ctx.quadraticCurveTo( 98, -82,  52, -104);
    }, 6.5, '#D4ECC6');

    // 4. Tightly Wincing Pinched Eyes ( >   < ) with subtle tremor
    const squint = Math.sin(t * 14) * 2.0;
    drawMistStroke(() => {
      ctx.beginPath();
      // Left eye '>'
      ctx.moveTo(-140, -48 + squint);
      ctx.quadraticCurveTo(-96, -28, -56, -20);
      ctx.quadraticCurveTo(-98, -6, -142, 14 - squint);
      // Right eye '<'
      ctx.moveTo(140, -48 - squint);
      ctx.quadraticCurveTo(96, -28, 56, -20);
      ctx.quadraticCurveTo(98, -6, 142, 14 + squint);
    }, 8.0, '#E6F5DC');

    // Subtle dark dizzy under-eye shadows
    ctx.strokeStyle = 'rgba(14, 28, 12, 0.55)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-96, 10, 34, 0.25 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(96, 10, 34, 0.22 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();

    // 5. Tense Puffed-Cheek Mouth Holding Back a Barf (Wobbling Wavy Line + Puffed Cheek Dimples!)
    const mouthWobble = Math.sin(t * 8.5) * 7.5;
    drawMistStroke(() => {
      ctx.beginPath();
      ctx.moveTo(-88, 72);
      ctx.bezierCurveTo(-48, 48 + mouthWobble, -24, 96 - mouthWobble, 0, 72 + mouthWobble * 0.5);
      ctx.bezierCurveTo( 24, 48 - mouthWobble,  48, 96 + mouthWobble, 88, 72);
    }, 7.8, '#E4F4D8');

    // Curved tense puffed-cheek parenthesis brackets framing the closed mouth
    drawMistStroke(() => {
      ctx.beginPath();
      ctx.arc(-96, 72, 24 * gulp, 0.65 * Math.PI, 1.35 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc( 96, 72, 24 * gulp, -0.35 * Math.PI, 0.35 * Math.PI);
    }, 5.4, '#C2E0B4');

    // 6. Glistening Silver-Green Sweat Drop Sliding Down the Upper-Right Temple!
    const dropPhase = (t * 0.55) % 1;
    const dropY = lerp(-140, -56, smoothstep(0, 1, dropPhase));
    const dropA = Math.sin(dropPhase * Math.PI) * 0.85;
    if (dropA > 0.02) {
      ctx.save();
      ctx.translate(158, dropY);
      ctx.fillStyle = `rgba(210, 240, 212, ${dropA.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.bezierCurveTo(14, -4, 15, 14, 0, 18);
      ctx.bezierCurveTo(-15, 14, -14, -4, 0, -24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${(dropA * 0.85).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(-4, 4, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function update(nowSec, dt) {
    const eyeShouldOpen = !state.divining && (state.mood === 'adam_1' || state.mood === 'adam_2');
    state.adamEyeOpen += ((eyeShouldOpen ? 1 : 0) - state.adamEyeOpen) * (1 - Math.exp(-dt * 4.0));
    state.nauseaLevel += ((state.mood === 'nauseous' ? 1 : 0) - state.nauseaLevel) * (1 - Math.exp(-dt * 4.2));

    // Rotating 8-visual procedural divination state machine while awaiting /api/arrodes
    if (state.divining && !wasDivining) {
      state.diviningVisualIdx = pickNextDiviningVisual(state.diviningVisualIdx);
      state.diviningPrevIdx = -1;
      state.diviningSwapT = 1;
      state.diviningNextSwapAt = nowSec + 0.92 + Math.random() * 0.25;
      state.diviningSeed += 1;
    }
    wasDivining = state.divining;
    const divTarget = state.divining ? 1 : 0;
    state.diviningFade += (divTarget - state.diviningFade) * (1 - Math.exp(-dt * (state.divining ? 9.0 : 7.0)));
    if (Math.abs(divTarget - state.diviningFade) < 0.005) state.diviningFade = divTarget;

    if (state.divining && !reduceMotion && nowSec >= state.diviningNextSwapAt) {
      state.diviningPrevIdx = state.diviningVisualIdx;
      state.diviningVisualIdx = pickNextDiviningVisual(state.diviningVisualIdx);
      state.diviningSwapT = 0;
      state.diviningNextSwapAt = nowSec + 0.92 + Math.random() * 0.30;
    }
    if (state.diviningSwapT < 1) {
      state.diviningSwapT = clamp(state.diviningSwapT + dt * 2.8, 0, 1);
    }

    if (state.mood === 'adam_1' && nowSec >= state.nextBlinkAt) {
      state.blinkStart = nowSec;
      state.nextBlinkAt = nowSec + 3.6 + Math.random() * 3.2;
    }
    let blinkMult = 1.0;
    const blinkAge = nowSec - state.blinkStart;
    if (state.mood === 'adam_1' && blinkAge >= 0 && blinkAge < 0.22) {
      blinkMult = 1.0 - Math.sin((blinkAge / 0.22) * Math.PI) * 0.92;
    }

    const isCold = (state.mood === 'amon' || state.mood === 'dread');
    const isTerrified = state.mood === 'terrified';
    const isSick = state.nauseaLevel > 0.04;
    const bg = ctx.createRadialGradient(W * 0.50, H * 0.46, 20, W * 0.5, H * 0.5, H * 0.54);
    if (isSick) {
      bg.addColorStop(0, '#132212');
      bg.addColorStop(0.58, '#091109');
      bg.addColorStop(1, '#030503');
    } else if (isTerrified) {
      bg.addColorStop(0, '#0f2318');
      bg.addColorStop(0.58, '#07120c');
      bg.addColorStop(1, '#020503');
    } else if (isCold) {
      bg.addColorStop(0, '#131822');
      bg.addColorStop(0.58, '#080b12');
      bg.addColorStop(1, '#030406');
    } else {
      bg.addColorStop(0, '#181719');
      bg.addColorStop(0.58, '#0c0c0e');
      bg.addColorStop(1, '#040405');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const isAdam = state.mood === 'adam_1' || state.mood === 'adam_2' || state.mood === 'adam_3';
    let mr = 188, mg = 184, mb = 176;
    if (isSick) { mr = 122; mg = 186; mb = 98; }
    else if (isTerrified) { mr = 104; mg = 216; mb = 146; }
    else if (state.mood === 'golden') { mr = 242; mg = 200; mb = 110; }
    else if (isCold) { mr = 94; mg = 132; mb = 196; }
    else if (isAdam) { mr = 216; mg = 176; mb = 104; }

    const tintedWisp = getTintedWisp(mr, mg, mb);
    for (const w of wisps) {
      if (!reduceMotion) {
        const speedMult = (isSick || isTerrified) ? 2.1 : 0.85;
        w.x = (w.x + w.vx * dt * speedMult + 1) % 1;
        w.y = (w.y + w.vy * dt * speedMult + 1) % 1;
      }
      const cx = w.x * W, cy = w.y * H, rad = w.r * H;
      const a = ((isSick || isTerrified) ? 0.068 : 0.044) + Math.sin(nowSec * ((isSick || isTerrified) ? 2.8 : 1.1) + w.phase) * 0.018;
      ctx.globalAlpha = a;
      ctx.drawImage(tintedWisp, cx - rad, cy - rad, rad * 2, rad * 2);
    }
    ctx.globalAlpha = 1;

    // Subtle drifting mercury-silver dust motes suspended behind the smoked glass
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      if (!reduceMotion) {
        m.y = (m.y - m.vy * dt + 1) % 1;
        m.x = (m.x + Math.sin(nowSec * 0.5 + m.phase) * m.drift * dt + 1) % 1;
      }
      const ma = m.alpha * (0.55 + 0.45 * Math.sin(nowSec * 1.4 + m.phase));
      const mx = m.x * W;
      const my = m.y * H;
      ctx.fillStyle = `rgba(${mr}, ${mg}, ${mb}, ${ma.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Curved diagonal antique-glass specular gleam reacting subtly to cursor & mirror turn angle
    if (!isSick) {
      const gleamX = W * (0.34 + (state.cursorNx - 0.5) * 0.30 - Math.sin(state.mirrorYaw) * 0.42);
      ctx.save();
      ctx.translate(gleamX, H * 0.46);
      ctx.rotate(-0.42);
      const gleamG = ctx.createLinearGradient(-110, 0, 110, 0);
      gleamG.addColorStop(0.0, 'rgba(255, 248, 232, 0)');
      gleamG.addColorStop(0.45, state.mood === 'golden' ? 'rgba(255, 230, 170, 0.055)' : 'rgba(232, 238, 248, 0.045)');
      gleamG.addColorStop(0.55, state.mood === 'golden' ? 'rgba(255, 238, 196, 0.08)' : 'rgba(244, 248, 255, 0.068)');
      gleamG.addColorStop(1.0, 'rgba(255, 248, 232, 0)');
      ctx.fillStyle = gleamG;
      ctx.fillRect(-110, -H * 0.72, 220, H * 1.44);
      ctx.restore();
    }

    // Expressive Queasy Face inside Green-Tinted Mercury Mist (ZERO Circular Lines!)
    if (state.nauseaLevel > 0.02) {
      drawNauseousFace(nowSec, state.nauseaLevel);
    }

    // Adam's Eye cleanly positioned at H * 0.255
    if (state.adamEyeOpen > 0.01) {
      const lockedOnYou = state.mood === 'adam_2';
      let lx, ly;
      if (lockedOnYou) {
        lx = clamp(-Math.sin(state.mirrorYaw) * 52, -32, 32);
        ly = clamp(-Math.sin(state.mirrorPitch) * 38, -18, 18);
      } else {
        lx = clamp((state.cursorNx - 0.65) * 46 - Math.sin(state.mirrorYaw) * 28, -30, 30);
        ly = clamp((state.cursorNy - 0.45) * 28 - Math.sin(state.mirrorPitch) * 20, -16, 16);
      }
      drawAdamSingleEye(W * 0.5, H * 0.255, lockedOnYou ? 1.12 : 1.04, state.adamEyeOpen * blinkMult, lx, ly, lockedOnYou);
    }

    // 8 Rotating Procedural Waiting Visuals inside Smoked Mercury Glass (while awaiting /api/arrodes!)
    if (state.diviningFade > 0.01 && state.nauseaLevel < 0.2) {
      const swapEase = smoothstep(0, 1, state.diviningSwapT);
      if (state.diviningPrevIdx >= 0 && swapEase < 0.99) {
        drawDiviningVisual(state.diviningPrevIdx, nowSec, state.diviningFade * (1 - swapEase));
      }
      drawDiviningVisual(state.diviningVisualIdx, nowSec, state.diviningFade * swapEase);
    }

    // Dirty-flagged 3D in-glass typography layer (separate texture -> zero per-frame mipmap cost!)
    drawGlassReplyText(dt);

    // Deep recessed oval bezel shadow so glass sits physically behind the heavy sculpted baroque frame
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.54);
    vig.addColorStop(0.0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.68, 'rgba(0,0,0,0.22)');
    vig.addColorStop(0.88, 'rgba(0,0,0,0.68)');
    vig.addColorStop(1.0, 'rgba(0,0,0,0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    tex.needsUpdate = true;
  }

  return { tex, textTex, state, update };
}


export { createLiveMirrorGlassCanvas };
