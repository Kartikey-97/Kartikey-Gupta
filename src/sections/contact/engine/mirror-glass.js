import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, createRNG, getResolvedFont } from '@/engine/shared/canvas-utils';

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
      // Bake the greeting before the doors open. Redraw once if a fallback
      // font was used, without changing the cache key again on the next tick.
      document.fonts.ready.then(() => {
        lastTextSig = '';
        drawGlassReplyText(0);
      });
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
    diviningVisualIdx: -1,
    diviningStartSec: 0,
  };

  let wasDivining = false;
  let diviningBag = [];
  let diviningOverlayMesh = null;
  let diviningUniforms = null;

  // Shuffled-bag picker across 4 realistic antique smoked-glass optical phenomena (zero repeats back-to-back!)
  function pickNextDiviningVisual(lastIdx) {
    if (diviningBag.length === 0) {
      diviningBag = [0, 1, 2, 3];
      for (let i = diviningBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = diviningBag[i];
        diviningBag[i] = diviningBag[j];
        diviningBag[j] = tmp;
      }
      if (diviningBag[diviningBag.length - 1] === lastIdx) {
        const tmp = diviningBag[0];
        diviningBag[0] = diviningBag[diviningBag.length - 1];
        diviningBag[diviningBag.length - 1] = tmp;
      }
    }
    return diviningBag.pop();
  }

  /**
   * Realistic 3D GLSL Antique Silver-Glass Waiting Overlay (1 tiny draw call; hidden when idle!)
   *  Mode 0: 3D normal-mapped Liquid Mercury Ripples (candlelight specular + Fresnel rim)
   *  Mode 1: Domain-warped Silver Vapor Plume drifting beneath smoked glass
   *  Mode 2: Moving Parlor Candlelight Caustic & Liquid-Glass Sheen Sweep
   *  Mode 3: Soft Condensing Silver Breath Fog & Gentle Rim Thaw
   */
  function mountDiviningOverlay(geometry) {
    diviningUniforms = {
      uTime: { value: 0 },
      uFade: { value: 0 },
      uMode: { value: 0 },
      uLightDir: { value: new THREE.Vector3(-0.38, 0.56, 0.74).normalize() },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: diviningUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uFade;
        uniform float uMode;
        uniform vec3 uLightDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.04 + vec2(7.3, 13.1);
            a *= 0.48;
          }
          return v;
        }

        // Physical damped concentric height-field for 3D liquid mercury ripples
        float rippleHeight(vec2 p, float t) {
          float h = 0.0;
          vec2 c0 = vec2(0.0, 0.02);
          float r0 = length(p - c0);
          float wave0 = sin(r0 * 24.0 - t * 6.2) * exp(-r0 * 1.95);
          float env0 = smoothstep(0.0, 0.14, r0);
          h += wave0 * env0 * 0.85;

          // Repeating second gentle mercury drop offset slightly for natural interference
          float cycle = mod(t * 0.52, 1.0);
          float front = cycle * 1.25;
          float ringD = (r0 - front) * 9.0;
          float ring = exp(-(ringD * ringD)) * (1.0 - cycle * 0.65);
          h += sin((r0 - front) * 38.0) * ring * 0.72;

          // Subtle asymmetric capillary wave from an upper-left harmonic perturbation
          float r1 = length(p - vec2(-0.22, 0.28));
          h += sin(r1 * 20.0 - t * 4.4) * exp(-r1 * 2.8) * 0.26;
          // Delicate fine liquid wobble from underlying surface tension
          h += (noise(p * 4.8 + vec2(t * 0.28, -t * 0.22)) - 0.5) * 0.08;
          return h;
        }

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          vec2 pa = vec2(p.x * 0.84, p.y); // account for oval aspect ratio
          float r = length(p);
          float ovalMask = smoothstep(0.99, 0.64, r);
          if (ovalMask <= 0.002 || uFade <= 0.002) discard;

          float t = uTime;
          vec3 col = vec3(0.0);
          float alpha = 0.0;

          if (uMode < 0.5) {
            // MODE 0: TRUE 3D NORMAL-MAPPED LIQUID MERCURY RIPPLES
            float eps = 0.012;
            float hc = rippleHeight(pa, t);
            float hx = rippleHeight(pa + vec2(eps, 0.0), t);
            float hy = rippleHeight(pa + vec2(0.0, eps), t);
            vec3 n = normalize(vec3((hc - hx) * 1.75, (hc - hy) * 1.75, 0.14));
            vec3 v = vec3(0.0, 0.0, 1.0);
            vec3 hVec = normalize(uLightDir + v);
            vec3 rimL = normalize(vec3(0.62, -0.42, 0.66));
            vec3 hRim = normalize(rimL + v);

            float specWarm = pow(max(0.0, dot(n, hVec)), 42.0);
            float specBroad = pow(max(0.0, dot(n, hVec)), 8.0);
            float specCool = pow(max(0.0, dot(n, hRim)), 28.0);
            float fresnel = pow(max(0.0, 1.0 - max(0.0, dot(n, v))), 2.6);
            float slope = length(n.xy);

            // Darken wave troughs slightly and glint molten silver/warm candle on crests!
            vec3 silverCol = vec3(0.82, 0.86, 0.92);
            vec3 candleCol = vec3(1.0, 0.89, 0.68);
            float trough = clamp(-hc * 0.85, 0.0, 1.0);
            col = mix(vec3(0.05, 0.055, 0.068), silverCol, slope * 0.72 + fresnel * 0.46);
            col += candleCol * (specWarm * 1.25 + specBroad * 0.24);
            col += vec3(0.76, 0.84, 0.96) * specCool * 0.62;
            col *= (1.0 - trough * 0.35);
            alpha = clamp(slope * 0.56 + specWarm * 0.92 + specCool * 0.52 + fresnel * 0.28 + trough * 0.24, 0.0, 0.92);
          } else if (uMode < 1.5) {
            // MODE 1: VOLUMETRIC SILVER VAPOR / INK-IN-GLASS PLUME
            vec2 q = pa * 2.15;
            float w1 = fbm(q + vec2(t * 0.18, -t * 0.34));
            float w2 = fbm(q * 1.35 + vec2(-w1 * 1.4 - t * 0.12, w1 * 1.1 - t * 0.42));
            float plume = smoothstep(0.32, 0.86, w2);
            float centerPull = exp(-dot(pa, pa) * 2.2);
            float mist = plume * (0.38 + 0.62 * centerPull);
            vec3 base = mix(vec3(0.56, 0.62, 0.72), vec3(0.95, 0.89, 0.76), smoothstep(0.42, 0.90, w1 * 0.6 + w2 * 0.5));
            col = base * (0.78 + centerPull * 0.45);
            alpha = mist * 0.72;
          } else if (uMode < 2.5) {
            // MODE 2: WARM PARLOR CANDLELIGHT CAUSTICS & GLASS SHEEN SWEEP
            vec2 uv1 = pa * 2.8 + vec2(t * 0.24, -t * 0.16);
            vec2 uv2 = pa * 3.4 + vec2(-t * 0.20, t * 0.22);
            float n1 = fbm(uv1);
            float n2 = fbm(uv2 + n1 * 0.9);
            float caustic = pow(max(0.0, 1.0 - abs(n1 - n2) * 3.2), 3.4);
            // Slow sweeping warm candle reflection across dark beveled glass
            float sweepPos = sin(t * 0.85) * 0.65;
            float sweepD = (p.x + p.y * 0.42 - sweepPos) * 2.4;
            float sweep = exp(-(sweepD * sweepD));
            vec3 warm = vec3(0.98, 0.84, 0.58);
            vec3 silver = vec3(0.76, 0.82, 0.92);
            col = mix(silver * 0.68, warm, sweep * 0.62 + caustic * 0.35);
            alpha = (caustic * 0.52 + sweep * 0.22) * (0.55 + 0.45 * exp(-r * r * 1.4));
          } else {
            // MODE 3: CONDENSING SILVER BREATH & SLOW THAW
            float pulse = 0.72 + 0.28 * sin(t * 1.55);
            float radial = exp(-dot(pa, pa) * (1.85 - pulse * 0.45));
            float grain = fbm(pa * 5.2 + vec2(t * 0.08, -t * 0.06));
            float fine = noise(pa * 18.0 + vec2(0.0, -t * 0.14));
            float breath = radial * (0.52 + 0.48 * grain) * (0.86 + 0.14 * fine);
            vec3 fogCol = mix(vec3(0.70, 0.75, 0.83), vec3(0.92, 0.89, 0.82), radial * 0.65);
            col = fogCol * (0.75 + 0.25 * grain);
            alpha = breath * 0.68;
          }

          gl_FragColor = vec4(col, clamp(alpha * ovalMask * uFade, 0.0, 0.94));
        }
      `,
    });

    diviningOverlayMesh = new THREE.Mesh(geometry, mat);
    diviningOverlayMesh.visible = false;
    return diviningOverlayMesh;
  }

  function syncDiviningOverlay(nowSec) {
    if (!diviningOverlayMesh || !diviningUniforms) return;
    const active = state.diviningFade > 0.008 && state.nauseaLevel < 0.2;
    diviningOverlayMesh.visible = active;
    if (!active) return;
    diviningUniforms.uTime.value = Math.max(0, nowSec - state.diviningStartSec);
    diviningUniforms.uFade.value = smoothstep(0, 1, state.diviningFade);
    diviningUniforms.uMode.value = Math.max(0, state.diviningVisualIdx);
    diviningUniforms.uLightDir.value.set(
      lerp(-0.55, 0.55, state.cursorNx),
      lerp(0.68, 0.18, state.cursorNy),
      0.74
    ).normalize();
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
    const sig = `${text}|${state.replyTone}|${Math.round(state.replyShiftLerp * 60)}|${Math.round(alpha * 50)}`;
    if (sig === lastTextSig) return;
    lastTextSig = sig;

    tctx.clearRect(0, 0, W, H);
    if (!text || alpha <= 0.01) {
      textTex.needsUpdate = true;
      return;
    }

    const isItalic = state.replyTone === 'lore' || state.replyTone === 'golden';
    const isShifted = state.replyShiftLerp > 0.15;
    // Dynamic auto-fit picks the LARGEST crisp Cormorant Garamond size (56px -> 30px) that fits comfortably inside the smoked oval!
    const maxW = 556;
    const maxTotalH = lerp(610, 340, state.replyShiftLerp);
    let fontSize = isShifted ? 46 : 56;
    let lineHeight = Math.round(fontSize * 1.26);
    let lines = [];

    const cormorantFam = getResolvedFont('--font-cormorant-garamond', '"Cormorant Garamond", Georgia, serif');
    const words = text.split(/\s+/);
    while (fontSize >= 30) {
      tctx.font = `${isItalic ? 'italic ' : ''}600 ${fontSize}px ${cormorantFam}`;
      lineHeight = Math.round(fontSize * 1.26);
      const trial = [];
      let cur = '';
      for (let i = 0; i < words.length; i++) {
        const test = cur ? `${cur} ${words[i]}` : words[i];
        if (tctx.measureText(test).width > maxW && cur) {
          trial.push(cur);
          cur = words[i];
        } else {
          cur = test;
        }
      }
      if (cur) trial.push(cur);
      lines = trial;
      if (lines.length * lineHeight <= maxTotalH) break;
      fontSize -= 2;
    }

    tctx.save();
    tctx.globalAlpha = alpha;
    tctx.font = `${isItalic ? 'italic ' : ''}600 ${fontSize}px ${cormorantFam}`;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';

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

    // Single serene procedural visual per query (picks a fresh one on the next question; zero mid-wait swapping!)
    if (state.divining && !wasDivining) {
      state.diviningVisualIdx = pickNextDiviningVisual(state.diviningVisualIdx);
      state.diviningStartSec = nowSec;
    }
    wasDivining = state.divining;
    const divTarget = state.divining ? 1 : 0;
    state.diviningFade += (divTarget - state.diviningFade) * (1 - Math.exp(-dt * (state.divining ? 6.8 : 5.6)));
    if (Math.abs(divTarget - state.diviningFade) < 0.005) state.diviningFade = divTarget;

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

    // Realistic 3D GLSL waiting overlay updates smoothly every frame via syncDiviningOverlay(nowSec)
    syncDiviningOverlay(nowSec);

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

  return { tex, textTex, state, update, mountDiviningOverlay, syncDiviningOverlay };
}


export { createLiveMirrorGlassCanvas };
