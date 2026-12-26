import * as THREE from 'three';
import { clamp, lerp, smoothstep, loadFirstImage } from '@/engine/shared/canvas-utils';
import { attachStageVisibility, disposeThreeStage } from '@/engine/shared/stage-lifecycle';
import { soundscape } from '@/engine/shared/soundscape';
import { MIRROR_API_ENDPOINT } from '@/content/mirror-knowledge';
import { evaluateClientLayer0, evaluateLocalRAG, getAdamCount, resetLayer0State } from './layer0-router';
import { createScreenBoltEngine, createMirrorFxEngine } from './effects-2d';
import {
  createOrnateMirrorBackPBR,
  createFallbackMirrorFrameCanvas,
  compileMirrorFramePBR,
  createTrue3DMonocle,
  buildBalancedStudioEnv,
} from './mirror-pbr';
import { createLiveMirrorGlassCanvas } from './mirror-glass';

const FRAME_CANDIDATES = ['/assets/mirror-frame.webp'];

export function mountContactEngine(sectionEl) {
  let disposed = false;
  resetLayer0State();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const contactFooter = document.getElementById('contactFooter');
  const footerHeading = document.getElementById('footerHeading');
  const mirrorStage = document.getElementById('mirrorStage');
  const mirrorMaskedWrap = document.getElementById('mirrorMaskedWrap');
  const mirror3DCanvas = document.getElementById('mirror3DCanvas');
  const mirrorTextOverlay = document.getElementById('mirrorTextOverlay');
  const mirrorReplyEl = document.getElementById('mirrorReply');
  const screenBoltCanvas = document.getElementById('screenBoltCanvas');
  const mirrorForm = document.getElementById('mirrorForm');
  const mirrorInput = document.getElementById('mirrorInput');
  const mirrorSubmit = document.getElementById('mirrorSubmit');
  
  const quickPills = Array.from(document.querySelectorAll('.quick-pill'));

  const mirrorFxCanvas = document.getElementById('mirrorFxCanvas');
  const screenBolt = createScreenBoltEngine(screenBoltCanvas, reduceMotion);
  const concealEraser = createMirrorFxEngine(mirrorFxCanvas, mirrorMaskedWrap, mirrorForm, mirrorInput, mirrorSubmit, reduceMotion);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: mirror3DCanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.warn('WebGL unavailable:', err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 600 / 640, 0.1, 40);
  camera.position.set(0, 0, 8.7);

  let envRT = null;
  try {
    envRT = buildBalancedStudioEnv(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 1.42;
  } catch {}

  scene.add(new THREE.AmbientLight(0xeae0cf, 0.56));

  const keyLight = new THREE.PointLight(0xffeed2, 20.5, 24, 1.42);
  keyLight.position.set(-1.6, 2.2, 4.4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xe4e0d8, 1.38);
  rimLight.position.set(4.5, 4.2, 3.8);
  scene.add(rimLight);

  const warmBounce = new THREE.PointLight(0xdcb87e, 6.8, 20, 1.45);
  warmBounce.position.set(-4.2, -2.0, 2.6);
  scene.add(warmBounce);

  const tiltGroup = new THREE.Group();
  const turnGroup = new THREE.Group();
  tiltGroup.add(turnGroup);
  scene.add(tiltGroup);

  const MIRROR_W = 3.45;
  const MIRROR_H = 4.60;
  const GLASS_RX = MIRROR_W * 0.312;
  const GLASS_RY = MIRROR_H * 0.342;

  const glassEngine = createLiveMirrorGlassCanvas(renderer, reduceMotion);

  // 1. Thick Beveled Antique Pewter Body
  const ovalShape = new THREE.Shape();
  ovalShape.absellipse(0, -0.01, MIRROR_W * 0.372, MIRROR_H * 0.392, 0, Math.PI * 2, false, 0);
  const bodyGeo = new THREE.ExtrudeGeometry(ovalShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 64
  });
  bodyGeo.translate(0, 0, -0.23);
  turnGroup.add(new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: 0x2b2b2f, metalness: 0.86, roughness: 0.38 })));

  // 2. Engraved Tarnished-Silver Backplate
  const backPBR = createOrnateMirrorBackPBR(renderer);
  const backPlateGeo = new THREE.CircleGeometry(1, 72);
  backPlateGeo.scale(MIRROR_W * 0.366, MIRROR_H * 0.386, 1);
  const backPlateMat = new THREE.MeshStandardMaterial({
    map: backPBR.map,
    normalMap: backPBR.normalMap,
    normalScale: new THREE.Vector2(1.55, 1.55),
    roughnessMap: backPBR.roughnessMap,
    roughness: 1.0,
    metalnessMap: backPBR.metalnessMap,
    metalness: 1.0
  });
  const backPlateMesh = new THREE.Mesh(backPlateGeo, backPlateMat);
  backPlateMesh.position.set(0, -0.01, -0.258);
  backPlateMesh.rotation.y = Math.PI;
  turnGroup.add(backPlateMesh);

  const backBezel = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.026, 14, 72),
    new THREE.MeshStandardMaterial({ color: 0xa6a39c, metalness: 0.90, roughness: 0.30 })
  );
  backBezel.scale.set(MIRROR_W * 0.364, MIRROR_H * 0.384, 1);
  backBezel.position.set(0, -0.01, -0.256);
  turnGroup.add(backBezel);

  // 3. Glare-Free Smoked Obsidian Glass Mesh
  const glassGeo = new THREE.CircleGeometry(1, 72);
  glassGeo.scale(MIRROR_W * 0.318, MIRROR_H * 0.348, 1);
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassEngine.tex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: glassEngine.tex,
    emissiveIntensity: 0.98,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.08
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.set(0, -0.01, -0.012);
  turnGroup.add(glassMesh);

  // Realistic 3D GLSL liquid-mercury ripple / vapor / caustic / breath waiting overlay (hidden when idle!)
  if (typeof glassEngine.mountDiviningOverlay === 'function') {
    const divMesh = glassEngine.mountDiviningOverlay(glassGeo);
    divMesh.position.set(0, -0.01, -0.010);
    divMesh.renderOrder = 1;
    turnGroup.add(divMesh);
  }

  const textAnchor = new THREE.Object3D();
  textAnchor.position.set(0, -0.01, 0.004);
  turnGroup.add(textAnchor);

  // 4. Sculpted 3D Ornate Tarnished-Silver Frame
  let frameMesh = null;
  let frameDisposables = [];

  function mountFrameSource(source) {
    if (frameMesh) {
      turnGroup.remove(frameMesh);
      frameDisposables.forEach((d) => d && typeof d.dispose === 'function' && d.dispose());
      frameDisposables = [];
    }

    const pbr = compileMirrorFramePBR(source, renderer);
    const fGeo = new THREE.PlaneGeometry(MIRROR_W, MIRROR_H, 72, 96);
    const pos = fGeo.attributes.position;
    const uv = fGeo.attributes.uv;

    for (let i = 0; i < pos.count; i++) {
      const tx = clamp(Math.round(uv.getX(i) * (pbr.W - 1)), 0, pbr.W - 1);
      const ty = clamp(Math.round((1 - uv.getY(i)) * (pbr.H - 1)), 0, pbr.H - 1);
      pos.setZ(i, pbr.lum[ty * pbr.W + tx] * 0.085);
    }
    pos.needsUpdate = true;
    fGeo.computeVertexNormals();

    const fMat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      color: 0xebe6dc,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(1.65, 1.65),
      metalness: 0.85,
      roughness: 0.34,
      transparent: true,
      alphaTest: 0.18,
      side: THREE.DoubleSide
    });

    frameMesh = new THREE.Mesh(fGeo, fMat);
    frameMesh.position.z = 0.018;
    turnGroup.add(frameMesh);
    frameDisposables.push(fGeo, fMat, pbr.map, pbr.normalMap);
  }

  mountFrameSource(createFallbackMirrorFrameCanvas());

  // 5. True 3D Amon Monocle With Hinged Backplate Chain Clasp & Dangling Tassel!
  const { group: monocle3D, backWrapHinge } = createTrue3DMonocle();
  monocle3D.visible = false;
  turnGroup.add(monocle3D);
  const monocleState = { active: false, t: 0, remainingSec: 0 };

  function loadBlobAsFrame(blob) {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); mountFrameSource(img); };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  (async () => {
    for (const p of FRAME_CANDIDATES) {
      try {
        const res = await fetch(encodeURI(p));
        if (!res.ok) continue;
        const ct = res.headers.get('content-type') || '';
        if (ct && !ct.startsWith('image/')) continue;
        loadBlobAsFrame(await res.blob());
        return;
      } catch { /* fallback stays active */ }
    }
  })();

  

  /* --- 3D GRAB-TO-INSPECT + SPIN-SICKNESS DETECTOR --- */
  const motion = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  const turn = { angle: 0, targetAngle: 0, vel: 0 };
  const drag = { active: false, pid: null, lastX: 0, lastY: 0, lastTime: 0, angVel: 0, pitch: 0 };
  let worldToPx = 110;
  let lastCursorSide = 'left';
  let shiverTime = 0;
  let shiverStrength = 0;
  let pillRewriteTimer = 0;
  let authorTypeTimer = 0;
  let authorUnlockTimer = 0;
  let keystrokeRewriteTimer = 0;

  let spinAccum = 0;
  let nauseaTime = 0;
  let nauseaCooldownAt = 0;
  let nauseaClearTimer = 0;

  const sessionApiCache = new Map();
  let lastApiCallAt = 0;

  mirror3DCanvas.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    drag.active = true;
    drag.pid = e.pointerId;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastTime = performance.now();
    drag.angVel = 0;
    turn.vel = 0;
    document.body.classList.add('mirror-grabbing');
    mirror3DCanvas.classList.add('is-grabbing');
    try { mirror3DCanvas.setPointerCapture(e.pointerId); } catch {}
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    const nx = clamp(e.clientX / Math.max(1, window.innerWidth), 0, 1);
    const ny = clamp(e.clientY / Math.max(1, window.innerHeight), 0, 1);
    glassEngine.state.cursorNx = nx;
    glassEngine.state.cursorNy = ny;
    if (nx < 0.48) lastCursorSide = 'left';
    else if (nx > 0.56) lastCursorSide = 'right';

    const r = mirror3DCanvas.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (inside || drag.active) {
      motion.tx = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      motion.ty = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
    }

    if (drag.active && e.pointerId === drag.pid) {
      const now = performance.now();
      const dt = Math.max((now - drag.lastTime) * 0.001, 0.004);
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;

      const dAngle = (dx / Math.max(r.width * 0.52, 180)) * Math.PI;
      turn.angle += dAngle;
      turn.targetAngle = turn.angle;
      spinAccum += Math.abs(dAngle);

      drag.angVel = lerp(drag.angVel, clamp(dAngle / dt, -16, 16), 0.32);
      drag.pitch = clamp(drag.pitch + dy * 0.003, -0.30, 0.30);

      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastTime = now;
    }
  }, { passive: true });

  function endDrag() {
    if (!drag.active) return;
    const pid = drag.pid;
    drag.active = false;
    drag.pid = null;
    document.body.classList.remove('mirror-grabbing');
    mirror3DCanvas.classList.remove('is-grabbing');
    if (pid != null) { try { mirror3DCanvas.releasePointerCapture(pid); } catch {} }

    const idleMs = performance.now() - drag.lastTime;
    const relVel = idleMs > 100 ? 0 : drag.angVel;
    turn.targetAngle = Math.round((turn.angle + relVel * 0.16) / Math.PI) * Math.PI;
    turn.vel = relVel * 0.42;
  }
  window.addEventListener('pointerup', endDrag, { passive: true });
  window.addEventListener('pointercancel', endDrag, { passive: true });

  mirror3DCanvas.addEventListener('pointerleave', () => {
    if (drag.active) return;
    motion.tx = 0.5;
    motion.ty = 0.5;
  });

  function resize() {
    const w = mirrorStage.clientWidth || 600;
    const h = mirrorStage.clientHeight || 640;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const fovRad = (camera.fov * Math.PI) / 180;
    const focalPx = (h * 0.5) / Math.tan(fovRad * 0.5);
    mirrorMaskedWrap.style.perspective = `${focalPx.toFixed(2)}px`;
    worldToPx = focalPx / camera.position.z;

    const vh = 2 * Math.tan(fovRad * 0.5) * camera.position.z;
    const vw = vh * camera.aspect;
    const fit = Math.min((vw * 0.94) / (MIRROR_W + 0.10), (vh * 0.98) / (MIRROR_H + 0.04));
    tiltGroup.scale.setScalar(fit);

    const ovW = GLASS_RX * 2 * worldToPx;
    const ovH = GLASS_RY * 2 * worldToPx;
    mirrorTextOverlay.style.width = `${ovW.toFixed(2)}px`;
    mirrorTextOverlay.style.height = `${ovH.toFixed(2)}px`;
    mirrorTextOverlay.style.marginLeft = `${(-ovW * 0.5).toFixed(2)}px`;
    mirrorTextOverlay.style.marginTop = `${(-ovH * 0.5).toFixed(2)}px`;

    // Exact pixel vertical offsets derived from true oval height (fixes Adam bottom-drop!)
    mirrorTextOverlay.style.setProperty('--side-pad', `${(ovW * 0.12).toFixed(1)}px`);
    mirrorTextOverlay.style.setProperty('--adam-pad-top', `${(ovH * 0.39).toFixed(1)}px`);
    mirrorTextOverlay.style.setProperty('--amon-pad-top', `${(ovH * 0.44).toFixed(1)}px`);
  }
  window.addEventListener('resize', resize);
  resize();

  /* --- SPIN-SICKNESS: SHOW ONLY QUEASY FACE (NO TEXT, NO CIRCULAR RINGS!) --- */
  function triggerMirrorNausea(nowSec) {
    if (concealEraser.isActive() || mirrorInput.disabled) return;
    spinAccum = 0;
    nauseaCooldownAt = nowSec + 5.0;
    nauseaTime = 4.6;

    monocleState.active = false;
    monocleState.remainingSec = 0;
    clearTimeout(nauseaClearTimer);

    turn.targetAngle = Math.round(turn.angle / (Math.PI * 2)) * Math.PI * 2;
    glassEngine.state.mood = 'nauseous';

    nauseaClearTimer = setTimeout(() => {
      if (glassEngine.state.mood === 'nauseous') {
        glassEngine.state.mood = 'normal';
      }
    }, 4600);
  }

  /* --- ADAM ESCALATION HELPERS (IDEAS A + B + D) --- */
  function triggerQuietPillRewrite() {
    clearTimeout(pillRewriteTimer);
    const warnings = ['Do not ask.', 'Stop.', 'He hears.', 'Leave it.'];
    quickPills.forEach((btn, i) => {
      btn.textContent = warnings[i % warnings.length];
      btn.classList.add('adam-warn');
    });
    pillRewriteTimer = setTimeout(() => {
      quickPills.forEach((btn) => {
        btn.textContent = btn.dataset.orig || btn.textContent;
        btn.classList.remove('adam-warn');
      });
    }, 3800);
  }

  mirrorInput.addEventListener('input', () => {
    if (getAdamCount() < 3 || mirrorInput.disabled) return;
    if (/\badam\b/i.test(mirrorInput.value)) {
      mirrorInput.value = mirrorInput.value.replace(/\badam\b/gi, 'Kartikey');
      mirrorInput.classList.add('author-hijack');
      clearTimeout(keystrokeRewriteTimer);
      keystrokeRewriteTimer = setTimeout(() => mirrorInput.classList.remove('author-hijack'), 750);
    }
  });

  function updateMirrorDOMText(text, opts = {}) {
    const { lore = false, tone = 'normal', shift = 'none' } = opts;
    mirrorReplyEl.classList.add('fading');

    setTimeout(() => {
      mirrorReplyEl.textContent = text;
      mirrorReplyEl.classList.toggle('lore', lore);
      mirrorReplyEl.classList.toggle('golden', tone === 'golden');
      mirrorReplyEl.classList.toggle('adam', tone === 'adam');
      mirrorTextOverlay.classList.toggle('shift-adam', shift === 'adam');
      mirrorTextOverlay.classList.toggle('shift-amon', shift === 'amon');
      mirrorReplyEl.classList.remove('fading');
    }, 180);
  }

  function startAuthorHijack() {
    clearInterval(authorTypeTimer);
    clearTimeout(authorUnlockTimer);
    contactFooter.classList.add('adam-hush');
    footerHeading.textContent = 'He is already here.';
    footerHeading.classList.add('adam-written');

    mirrorInput.disabled = true;
    mirrorSubmit.disabled = true;
    mirrorInput.classList.add('author-hijack');
    mirrorInput.value = '';

    const scriptLine = "I will ask about Kartikey's work instead.";
    let idx = 0;
    authorTypeTimer = setInterval(() => {
      idx += 1;
      mirrorInput.value = scriptLine.slice(0, idx);
      if (idx >= scriptLine.length) {
        clearInterval(authorTypeTimer);
        authorUnlockTimer = setTimeout(() => {
          contactFooter.classList.remove('adam-hush');
          footerHeading.textContent = 'Get in touch';
          footerHeading.classList.remove('adam-written');
          mirrorInput.classList.remove('author-hijack');
          mirrorInput.value = '';
          mirrorInput.disabled = false;
          mirrorSubmit.disabled = false;
          handleQuestion('Tell me about Kartikey projects');
        }, 1650);
      }
    }, 52);
  }

  function showReply(res) {
    turn.targetAngle = Math.round(turn.angle / (Math.PI * 2)) * Math.PI * 2;

    clearTimeout(nauseaClearTimer);
    monocleState.active = false;
    monocleState.remainingSec = 0;
    nauseaTime = 0;
    contactFooter.classList.remove('adam-hush');

    switch (res.effect) {
      case 'amon':
        glassEngine.state.mood = 'amon';
        monocleState.active = true;
        monocleState.remainingSec = 6.5; // Pauses while user spins/inspects the 3D monocle!
        updateMirrorDOMText(res.reply, { lore: true, tone: 'normal', shift: 'amon' });
        shiverTime = 1.10;
        shiverStrength = 0.85;
        break;

      case 'adam_1':
        glassEngine.state.mood = 'adam_1';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'adam', shift: 'adam' });
        shiverTime = 0.90;
        shiverStrength = 0.50;
        break;

      case 'adam_2':
        glassEngine.state.mood = 'adam_2';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'adam', shift: 'adam' });
        triggerQuietPillRewrite();
        shiverTime = 1.15;
        shiverStrength = 0.85;
        break;

      case 'adam_3':
        glassEngine.state.mood = 'adam_3';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'adam', shift: 'none' });
        shiverTime = 1.15;
        shiverStrength = 0.85;
        startAuthorHijack();
        break;

      case 'evernight':
        glassEngine.state.mood = 'dread';
        concealEraser.trigger(() => {
          glassEngine.state.mood = 'normal';
          mirrorReplyEl.textContent = '...What were you asking? The mirror recalls nothing.';
          mirrorReplyEl.classList.remove('golden', 'adam');
          mirrorReplyEl.classList.add('lore');
          mirrorTextOverlay.classList.remove('shift-adam', 'shift-amon');
        });
        break;

      case 'klein':
      case 'identity':
        glassEngine.state.mood = 'golden';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'golden', shift: 'none' });
        break;

      case 'shiver':
        glassEngine.state.mood = 'dread';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'normal', shift: 'none' });
        shiverTime = 0.9;
        shiverStrength = 0.65;
        break;

      case 'frank':
        // Use 'terrified' (NOT 'nauseous') so the scared King of Mushrooms reply stays 100% readable!
        glassEngine.state.mood = 'terrified';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'normal', shift: 'none' });
        concealEraser.triggerMushrooms();
        shiverTime = 2.6;
        shiverStrength = 1.15;
        nauseaClearTimer = setTimeout(() => {
          if (glassEngine.state.mood === 'terrified') glassEngine.state.mood = 'normal';
        }, 5600);
        break;

      case 'leodero': {
        glassEngine.state.mood = 'dread';
        soundscape.playThunder(true);
        updateMirrorDOMText(res.reply, { lore: true, tone: 'normal', shift: 'none' });
        const r = mirrorStage.getBoundingClientRect();
        screenBolt.strikeLeodero(r.left + r.width * 0.5, r.top + r.height * 0.44);
        shiverTime = 1.5;
        shiverStrength = 1.35;
        break;
      }

      case 'zap_screen': {
        glassEngine.state.mood = 'dread';
        updateMirrorDOMText(res.reply, { lore: true, tone: 'normal', shift: 'none' });
        const r = mirrorStage.getBoundingClientRect();
        screenBolt.strikeFrom(r.left + r.width * 0.5, r.top + r.height * 0.48);
        shiverTime = 0.45;
        shiverStrength = 0.85;
        break;
      }

      default:
        glassEngine.state.mood = 'normal';
        updateMirrorDOMText(res.reply, { lore: Boolean(res.lore), tone: 'normal', shift: 'none' });
        break;
    }
  }

  async function handleQuestion(q) {
    const cleaned = q.trim();
    if (!cleaned || mirrorInput.disabled) return;

    const layer0 = evaluateClientLayer0(cleaned, lastCursorSide);
    if (layer0) {
      showReply(layer0);
      return;
    }

    const cacheKey = cleaned.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    if (sessionApiCache.has(cacheKey)) {
      showReply(sessionApiCache.get(cacheKey));
      return;
    }

    const nowMs = Date.now();
    if (MIRROR_API_ENDPOINT && (nowMs - lastApiCallAt) >= 1200) {
      lastApiCallAt = nowMs;
      mirrorInput.disabled = true;
      mirrorSubmit.disabled = true;
      mirrorSubmit.textContent = '…';
      if (glassEngine.state.mood !== 'normal') glassEngine.state.mood = 'normal';
      glassEngine.state.divining = true;
      try {
        const res = await fetch(MIRROR_API_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: cleaned })
        });
        if (res.ok) {
          const data = await res.json();
          sessionApiCache.set(cacheKey, data);
          glassEngine.state.divining = false;
          mirrorInput.disabled = false;
          mirrorSubmit.disabled = false;
          mirrorSubmit.textContent = 'Ask';
          showReply(data);
          return;
        }
      } catch { /* seamless fallback to frozen local RAG */ } finally {
        glassEngine.state.divining = false;
        mirrorInput.disabled = false;
        mirrorSubmit.disabled = false;
        mirrorSubmit.textContent = 'Ask';
      }
    }

    const localRagRes = evaluateLocalRAG(cleaned);
    sessionApiCache.set(cacheKey, localRagRes);
    showReply(localRagRes);
  }

  mirrorForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = mirrorInput.value.trim();
    if (!q) return;
    mirrorInput.value = '';
    handleQuestion(q);
  });

  quickPills.forEach((btn) => {
    btn.addEventListener('click', () => handleQuestion(btn.dataset.q || ''));
  });

  const copyBtn = document.getElementById('copyEmailBtn');
  copyBtn.addEventListener('click', async () => {
    const email = document.getElementById('emailVal').textContent.trim();
    try { await navigator.clipboard.writeText(email); } catch {}
    copyBtn.textContent = 'Copied ✓';
    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1800);
  });

  /* --- MAIN 60FPS ANIMATION LOOP --- */
  let prevNow = performance.now();
  let mirrorRaf = 0;
  let mirrorActive = false;
  let glassFrameToggle = 0;
  let lastOverlayOpacity = '';
  let lastOverlayTransform = '';
  function animate(now) {
    if (!mirrorActive || disposed) return;
    const dt = clamp((now - prevNow) * 0.001, 0.001, 0.05);
    prevNow = now;
    const t = now * 0.001;
    const amp = reduceMotion ? 0 : 1;

    motion.x += (motion.tx - motion.x) * 0.06;
    motion.y += (motion.ty - motion.y) * 0.06;

    if (!drag.active) {
      const force = (turn.targetAngle - turn.angle) * 38;
      turn.vel += (force - turn.vel * 10.5) * dt;
      turn.angle += turn.vel * dt;
      drag.pitch *= Math.exp(-dt * 8.0);
      spinAccum += Math.abs(turn.vel) * dt * 0.55;
      spinAccum = Math.max(0, spinAccum - dt * 1.9);
    }

    if (spinAccum > 15.0 && t >= nauseaCooldownAt) {
      triggerMirrorNausea(t);
    }

    turnGroup.rotation.y = turn.angle;

    let sx = 0, sy = 0, szRot = 0;
    if (shiverTime > 0) {
      shiverTime = Math.max(0, shiverTime - dt);
      const decay = clamp(shiverTime * 1.4, 0, 1) * shiverStrength * amp;
      sx = Math.sin(t * 62) * 0.055 * decay;
      sy = Math.cos(t * 53) * 0.032 * decay;
      szRot = Math.sin(t * 48) * 0.025 * decay;
    }

    // Unsteady queasy sway while spin-sick
    let sickRoll = 0, sickPitch = 0, sickY = 0;
    if (nauseaTime > 0) {
      nauseaTime = Math.max(0, nauseaTime - dt);
      const nFade = clamp(nauseaTime / 1.2, 0, 1) * amp;
      sickRoll = Math.sin(t * 4.2) * 0.075 * nFade;
      sickPitch = Math.cos(t * 3.1) * 0.055 * nFade;
      sickY = Math.sin(t * 5.4) * 0.036 * nFade;
    }

    const tiltY = ((motion.x - 0.5) * 0.22) * amp;
    const tiltX = ((motion.y - 0.5) * 0.14) * amp + drag.pitch + sickPitch;
    const bobY = Math.sin(t * 0.75) * 0.022 * amp + sickY;

    tiltGroup.position.set(sx, bobY + sy, 0);
    tiltGroup.rotation.set(tiltX, tiltY, szRot + sickRoll);

    glassEngine.state.mirrorYaw = turn.angle + tiltY;
    glassEngine.state.mirrorPitch = tiltX;
    const hiRate = (
      glassEngine.state.divining ||
      glassEngine.state.diviningFade > 0.02 ||
      glassEngine.state.adamEyeOpen > 0.02 ||
      glassEngine.state.nauseaLevel > 0.02 ||
      glassEngine.state.mood === 'terrified' ||
      glassEngine.state.mood === 'dread' ||
      concealEraser.isActive()
    );
    glassFrameToggle = (glassFrameToggle + 1) % 3;
    if (hiRate ? (glassFrameToggle & 1) === 0 : glassFrameToggle === 0) {
      glassEngine.update(t, hiRate ? dt * 2 : dt * 3);
    }
    if (typeof glassEngine.syncDiviningOverlay === 'function') {
      glassEngine.syncDiviningOverlay(t);
    }

    // Pause monocle auto-hide countdown while the user is dragging or inspecting the side/back!
    const frontFaceCos = Math.cos(turn.angle);
    if (monocleState.active && !drag.active && frontFaceCos > 0.85) {
      monocleState.remainingSec = Math.max(0, monocleState.remainingSec - dt);
      if (monocleState.remainingSec <= 0) {
        monocleState.active = false;
        mirrorTextOverlay.classList.remove('shift-amon');
      }
    }

    // Collision-Free 3-Phase 3D Monocle Swing + Hinged Backplate Chain Clasp!
    const mSpeed = monocleState.active ? 0.88 : -1.05;
    monocleState.t = clamp(monocleState.t + mSpeed * dt, 0, 1);
    monocle3D.visible = monocleState.t > 0.004;

    if (monocle3D.visible) {
      const mt = monocleState.t;
      let mx, my, mz, mRotY, mRotX, mRotZ;

      if (mt < 0.34) {
        const u = smoothstep(0, 0.34, mt);
        mx = lerp(0.85, 1.92, u);
        my = lerp(0.72, 0.82, u);
        mz = -0.44;
        mRotY = -1.52;
        mRotX = 0.04;
        mRotZ = -0.10;
      } else if (mt < 0.64) {
        const u = smoothstep(0.34, 0.64, mt);
        mx = 1.92 + Math.sin(u * Math.PI) * 0.12;
        my = lerp(0.82, 0.86, u);
        mz = lerp(-0.44, 0.36, u);
        mRotY = lerp(-1.52, -1.05, u);
        mRotX = Math.sin(u * Math.PI) * 0.14;
        mRotZ = lerp(-0.10, -0.05, u);
      } else {
        const u = smoothstep(0.64, 1.00, mt);
        mx = lerp(1.92, 0.44, u);
        my = lerp(0.86, 0.80, u);
        mz = lerp(0.36, 0.128, u);
        mRotY = lerp(-1.05, -0.04, u);
        mRotX = lerp(0.06, 0.02, u);
        mRotZ = lerp(-0.05, -0.02, u);
      }

      // Hinged back-wrap chain & brass clasp curl cleanly around the right rim onto the engraved backplate once seated!
      const wrapLatch = smoothstep(0.74, 0.98, mt);
      backWrapHinge.visible = mt > 0.68;
      backWrapHinge.rotation.y = lerp(1.35, 0.0, wrapLatch);
      backWrapHinge.scale.setScalar(lerp(0.55, 1.0, wrapLatch));

      const settled = smoothstep(0.94, 1.0, mt);
      monocle3D.position.set(mx, my + Math.sin(t * 2.0) * 0.005 * settled * amp, mz);
      monocle3D.rotation.set(mRotX + Math.sin(t * 1.5) * 0.014 * settled * amp, mRotY, mRotZ);
      monocle3D.scale.setScalar(lerp(0.86, 0.94, mt));
    }

    // Exact 3D World Matrix -> CSS matrix3d() projection (Cleanly hidden while nauseous face or waiting visual is showing!)
    scene.updateMatrixWorld();
    const faceHide = 1 - smoothstep(0.05, 0.45, glassEngine.state.nauseaLevel);
    const diviningHide = 1 - smoothstep(0.04, 0.44, glassEngine.state.diviningFade);
    const textOpacity = smoothstep(0.50, 0.88, frontFaceCos) * faceHide * diviningHide;
    const opacityStr = textOpacity.toFixed(3);
    if (opacityStr !== lastOverlayOpacity) {
      lastOverlayOpacity = opacityStr;
      mirrorTextOverlay.style.opacity = opacityStr;
    }

    if (textOpacity > 0.005) {
      const e = textAnchor.matrixWorld.elements;
      const m = [
         e[0], -e[1],  e[2], 0,
        -e[4],  e[5], -e[6], 0,
         e[8], -e[9],  e[10], 0,
         e[12] * worldToPx, -e[13] * worldToPx, e[14] * worldToPx, 1
      ];
      const transformStr = `matrix3d(${m.map((v) => v.toFixed(4)).join(',')})`;
      if (transformStr !== lastOverlayTransform) {
        lastOverlayTransform = transformStr;
        mirrorTextOverlay.style.transform = transformStr;
      }
    }

    keyLight.position.set((motion.x - 0.5) * 5.4, (0.5 - motion.y) * 4.2 + 1.2, 4.4);
    renderer.render(scene, camera);

    screenBolt.render(t, dt);
    concealEraser.render(t);

    mirrorRaf = requestAnimationFrame(animate);
  }

  const detachVis = attachStageVisibility(sectionEl, {
    resume() {
      if (mirrorActive || disposed) return;
      mirrorActive = true;
      prevNow = performance.now();
      mirrorRaf = requestAnimationFrame(animate);
    },
    pause() {
      mirrorActive = false;
      cancelAnimationFrame(mirrorRaf);
    },
  });

  return () => {
    disposed = true;
    mirrorActive = false;
    cancelAnimationFrame(mirrorRaf);
    detachVis();
    window.removeEventListener('resize', resize);
    document.body.classList.remove('mirror-grabbing');
    if (envRT) envRT.dispose();
    disposeThreeStage(renderer, scene);
  };
}

