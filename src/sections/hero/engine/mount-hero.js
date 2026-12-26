import * as THREE from 'three';
import { clamp, lerp, smoothstep, loadFirstImage } from '@/engine/shared/canvas-utils';
import { signalHeroReady, disposeThreeStage } from '@/engine/shared/stage-lifecycle';
import { soundscape } from '@/engine/shared/soundscape';
import { compileArtworkPBR } from './tarot-pbr';
import { createSpringPuffFog } from './fog-sim';
import {
  createRoundedRectShape,
  createSculptedFaceGeometry,
  updateSculptedDisplacement,
  buildMysticEnvironment,
} from './card-geometry';

const ACTIVE_FRONT_PRESET = 'illustrated';
const FRONT_PRESETS = {
  illustrated: {
    label: 'Illustrated Seer',
    maskType: 'illustrated-seer',
    cropInset: 0.0,
    candidates: ['/assets/seer-front.webp'],
  },
};
const BACK_FOOL_CANDIDATES = ['/assets/fool-back.webp'];

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

async function resolveFirstImage(candidates) {
  const res = await loadFirstImage(candidates);
  return res ? res.img : null;
}

export function mountHeroEngine({ isDev = false } = {}) {
  let disposed = false;
  let cleanupFn = null;
  (async () => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = matchMedia('(pointer: fine) and (hover: hover)').matches;

  const cardCanvas = document.getElementById('card');
  const fogCanvas = document.getElementById('fog');
  const heroRunway = document.getElementById('heroRunway');
  const heroCopy = document.getElementById('heroCopy');
  const titleEl = document.getElementById('heroTitle');
  const subEl = document.getElementById('heroSub');
  const hintEl = document.getElementById('hint');
  const enterBtn = document.getElementById('enterBtn');
  const lanternEl = { classList: { add() {}, remove() {}, toggle() {} }, style: {} };
  const dropOverlay = document.getElementById('dropOverlay');
  const dropStatus = document.getElementById('dropStatus');
  const closeDropBtn = document.getElementById('closeDropBtn');
  const frontFileInput = document.getElementById('frontFileInput');
  const backFileInput = document.getElementById('backFileInput');
  const tunerEl = document.getElementById('tuner');
  const presetSelect = document.getElementById('presetSelect');

  if (presetSelect) presetSelect.value = ACTIVE_FRONT_PRESET;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: cardCanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.error('WebGL initialization failed:', err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 45);
  camera.position.z = 11.4;

  const envRT = buildMysticEnvironment(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 2.0;

  scene.add(new THREE.AmbientLight(0xd8cbb8, 0.24));

  const keyLight = new THREE.PointLight(0xffe6ba, 32.0, 22, 1.55);
  keyLight.position.set(1.5, 1.8, 2.75);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x9fb2cc, 9.2, 24, 1.6);
  rimLight.position.set(-4.8, 3.4, 2.2);
  scene.add(rimLight);

  const edgeLight = new THREE.PointLight(0xd4a962, 5.8, 20, 1.7);
  edgeLight.position.set(4.4, -3.2, 1.7);
  scene.add(edgeLight);

  const cardTiltGroup = new THREE.Group();
  const cardFlipGroup = new THREE.Group();
  cardTiltGroup.add(cardFlipGroup);
  scene.add(cardTiltGroup);

  const fogEngine = createSpringPuffFog(fogCanvas, reduceMotion);

  // Baked-in optimal relief & metallic foil settings
  const tuning = {
    preset: ACTIVE_FRONT_PRESET,
    normalScale: 1.20,
    dispScale: 0.015,
    keyIntensity: 32.0,
    envIntensity: 2.0,
    outerFog: 1.25,
    cardFog: 0.32,
    nameFog: 0.07
  };

  let activeCardW = 2.4;
  let activeCardH = 3.6;
  let baseCardScale = 1.0;
  let frontImg = null;
  let backImg = null;

  let frontMesh = null;
  let backMesh = null;
  let hitPlaneMesh = null;
  let frontMat = null;
  let backMat = null;
  let frontGeo = null;
  let backGeo = null;
  let activeDisposables = [];

  let rafId = 0;
  let prevNow = performance.now();
  let scrollProgress = 0;
  let stageActive = true;
  let fogFrameToggle = 0;

  function clearCardMeshes() {
    while (cardFlipGroup.children.length > 0) cardFlipGroup.remove(cardFlipGroup.children[0]);
    activeDisposables.forEach((d) => d && typeof d.dispose === 'function' && d.dispose());
    activeDisposables = [];
    frontMesh = backMesh = hitPlaneMesh = frontMat = backMat = frontGeo = backGeo = null;
  }

  function makeFaceMaterial(maps) {
    return new THREE.MeshPhysicalMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(tuning.normalScale, tuning.normalScale),
      roughnessMap: maps.roughnessMap,
      roughness: 1.0,
      metalnessMap: maps.metalnessMap,
      metalness: 1.0,
      emissive: new THREE.Color(0xfff0cf),
      emissiveMap: maps.emissiveMap,
      emissiveIntensity: 0.45,
      clearcoat: 0.12,
      clearcoatRoughness: 0.46
    });
  }

  function rebuildCardMeshes() {
    if (!frontImg && !backImg) return;
    try {
      clearCardMeshes();

      const presetCfg = FRONT_PRESETS[tuning.preset] || FRONT_PRESETS.illustrated;
      const fImg = frontImg || backImg;
      const bImg = backImg || frontImg;

      const frontMaps = compileArtworkPBR(fImg, renderer, presetCfg.maskType, presetCfg.cropInset);
      const backMaps = compileArtworkPBR(bImg, renderer, 'fool-reverse', 0.0);

      const cardW = 2.4;
      const cardH = cardW / backMaps.aspect;
      const cardR = 0.078;
      const cardDepth = 0.048;
      const bevelT = 0.012;

      activeCardW = cardW;
      activeCardH = cardH;

      const bodyShape = createRoundedRectShape(cardW, cardH, cardR);
      const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
        depth: cardDepth,
        bevelEnabled: true,
        bevelThickness: bevelT,
        bevelSize: 0.012,
        bevelSegments: 3,
        curveSegments: 16
      });
      bodyGeo.translate(0, 0, -cardDepth / 2);

      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0xb99352,
        metalness: 0.88,
        roughness: 0.25
      });
      cardFlipGroup.add(new THREE.Mesh(bodyGeo, edgeMat));

      const zOffset = cardDepth / 2 + bevelT + 0.0016;

      frontGeo = createSculptedFaceGeometry(
        cardW, cardH, cardR,
        frontMaps.macroHeight, frontMaps.w, frontMaps.h,
        tuning.dispScale
      );
      frontMat = makeFaceMaterial(frontMaps);
      frontMesh = new THREE.Mesh(frontGeo, frontMat);
      frontMesh.position.z = zOffset;
      cardFlipGroup.add(frontMesh);

      backGeo = createSculptedFaceGeometry(
        cardW, cardH, cardR,
        backMaps.macroHeight, backMaps.w, backMaps.h,
        tuning.dispScale
      );
      backMat = makeFaceMaterial(backMaps);
      backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.position.z = -zOffset;
      backMesh.rotation.y = Math.PI;
      cardFlipGroup.add(backMesh);

      const hitGeo = new THREE.PlaneGeometry(cardW, cardH, 1, 1);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
        side: THREE.DoubleSide
      });
      hitPlaneMesh = new THREE.Mesh(hitGeo, hitMat);
      cardFlipGroup.add(hitPlaneMesh);

      activeDisposables.push(
        bodyGeo, edgeMat, frontGeo, frontMat, backGeo, backMat, hitGeo, hitMat,
        frontMaps.map, frontMaps.normalMap, frontMaps.roughnessMap, frontMaps.metalnessMap, frontMaps.emissiveMap,
        backMaps.map, backMaps.normalMap, backMaps.roughnessMap, backMaps.metalnessMap, backMaps.emissiveMap
      );

      resize();
      requestAnimationFrame(() => { cardCanvas.classList.add('on'); signalHeroReady(false); });
    } catch (err) {
      console.error('Failed to compile 3D card relief:', err);
    }
  }

  /* -----------------------------------------------------------------------
     PHYSICAL GRAB-AND-TURN + MOMENTUM SNAP + DOUBLE-CLICK FLIP
     ----------------------------------------------------------------------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, [role="button"], .artifact-card, .tuner, .drop-box, .archive-section';

  // Start facing THE FOOL (backMesh at rotation.y = Math.PI); dragging/double-click reveals THE SEER!
  const flipState = {
    angle: Math.PI,
    targetAngle: Math.PI,
    vel: 0,
    hasTurnedOnce: false
  };

  const drag = {
    mode: 'idle', // 'idle' | 'pending' | 'dragging'
    pointerId: null,
    isTouch: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastMoveTime: 0,
    totalDist: 0,
    angularVel: 0,
    pitchOffset: 0,
    lift: 0
  };

  function isPointerOverCard(clientX, clientY) {
    if (hitPlaneMesh) {
      ndc.x = (clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      ndc.y = -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObject(hitPlaneMesh, false).length > 0;
    }
    if (!frontMesh || !backMesh) return false;
    ndc.x = (clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    ndc.y = -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects([frontMesh, backMesh], false).length > 0;
  }

  function triggerStepFlip() {
    soundscape.playParchment();
    flipState.targetAngle = Math.round(flipState.targetAngle / Math.PI) * Math.PI + Math.PI;
    flipState.vel += 2.2;
    flipState.hasTurnedOnce = true;
    hintEl.classList.add('off');
  }

  function beginDrag(e) {
    drag.mode = 'dragging';
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.angularVel = 0;
    flipState.vel = 0;
    flipState.hasTurnedOnce = true;
    hintEl.classList.add('off');
    document.body.classList.add('card-grabbing');
    lanternEl.classList.add('hidden');
    try { cardCanvas.setPointerCapture(e.pointerId); } catch {}
  }

  function finishDrag(e) {
    if (drag.mode === 'idle') return;
    const wasDragging = drag.mode === 'dragging';
    const pid = drag.pointerId;

    drag.mode = 'idle';
    drag.pointerId = null;
    document.body.classList.remove('card-grabbing');
    if (isFinePointer && lanternState.active && !lanternState.overControl) {
      lanternEl.classList.remove('hidden');
    }
    if (pid != null) {
      try { cardCanvas.releasePointerCapture(pid); } catch {}
    }

    if (wasDragging) {
      // Zero out stale flick velocity if user paused while holding the card
      const idleMs = performance.now() - drag.lastMoveTime;
      const releaseVel = idleMs > 95 ? 0 : drag.angularVel;
      const projected = flipState.angle + releaseVel * 0.16;
      flipState.targetAngle = Math.round(projected / Math.PI) * Math.PI;
      flipState.vel = releaseVel * 0.42;
      drag.angularVel = 0;
    }
  }

  function onPointerDown(e) {
    if (e.button && e.button !== 0) return;
    if (scrollProgress > 0.45) return;
    if (e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR)) return;
    if (!isPointerOverCard(e.clientX, e.clientY)) return;

    drag.pointerId = e.pointerId;
    drag.isTouch = e.pointerType === 'touch';
    drag.startX = drag.lastX = e.clientX;
    drag.startY = drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.totalDist = 0;
    drag.angularVel = 0;

    // Wait for directional deadzone on touch (preserves native vertical scrolling);
    // on desktop enter pending until 3px move so double-click still fires crisply.
    drag.mode = 'pending';
  }

  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', finishDrag, { passive: true });
  window.addEventListener('pointercancel', finishDrag, { passive: true });

  window.addEventListener('dblclick', (e) => {
    if (scrollProgress > 0.45 || drag.totalDist > 8) return;
    if (e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR)) return;
    if (isPointerOverCard(e.clientX, e.clientY)) triggerStepFlip();
  });

  /* -----------------------------------------------------------------------
     ANTIQUE PENDULUM LANTERN CURSOR + POINTER MOVE HANDLER
     ----------------------------------------------------------------------- */
  const lanternState = {
    tx: window.innerWidth * 0.5,
    ty: window.innerHeight * 0.5,
    x: window.innerWidth * 0.5,
    y: window.innerHeight * 0.5,
    swing: 0,
    swingVel: 0,
    active: false,
    overControl: false
  };

  const motion = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  let hasMovedPointer = false;
  let flipHintTimer = 0;
  let lastHoverCheck = 0;

  function onPointerMove(e) {
    const iw = Math.max(window.innerWidth, 1);
    const ih = Math.max(window.innerHeight, 1);
    motion.tx = clamp(e.clientX / iw, 0, 1);
    motion.ty = clamp(e.clientY / ih, 0, 1);

    // 1. Handle active or pending card grab-and-turn
    if (drag.mode !== 'idle' && e.pointerId === drag.pointerId) {
      const dxFromStart = e.clientX - drag.startX;
      const dyFromStart = e.clientY - drag.startY;
      drag.totalDist = Math.hypot(dxFromStart, dyFromStart);

      if (drag.mode === 'pending') {
        const threshold = drag.isTouch ? 8 : 3;
        if (drag.totalDist >= threshold) {
          if (drag.isTouch && Math.abs(dyFromStart) > Math.abs(dxFromStart) * 1.1) {
            // Vertical swipe on touch -> abort grab so native scroll stays silky
            drag.mode = 'idle';
            drag.pointerId = null;
          } else {
            beginDrag(e);
          }
        }
      }

      if (drag.mode === 'dragging') {
        const now = performance.now();
        const dt = Math.max((now - drag.lastMoveTime) * 0.001, 0.004);
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;

        const turnSpan = Math.max(iw * 0.34, 180);
        const dAngle = (dx / turnSpan) * Math.PI;
        flipState.angle += dAngle;
        flipState.targetAngle = flipState.angle;

        const instVel = clamp(dAngle / dt, -18, 18);
        drag.angularVel = lerp(drag.angularVel, instVel, 0.38);
        drag.pitchOffset = clamp(drag.pitchOffset + dy * 0.0032, -0.38, 0.38);

        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.lastMoveTime = now;
      }
    }

    if (!hasMovedPointer) {
      hasMovedPointer = true;
      hintEl.classList.add('off');
      if (!flipState.hasTurnedOnce) {
        flipHintTimer = setTimeout(() => {
          if (!flipState.hasTurnedOnce && scrollProgress < 0.2) {
            hintEl.textContent = isFinePointer ? 'grab & drag card to turn' : 'drag card sideways to turn';
            hintEl.classList.remove('off');
          }
        }, 1500);
      }
    }

    // 2. Desktop hover affordance (`grab` cursor over card) & antique lantern tracking
    if (isFinePointer && e.pointerType !== 'touch') {
      if (!lanternState.active) {
        lanternState.x = e.clientX;
        lanternState.y = e.clientY;
        const lx = e.clientX + 14;
        const ly = e.clientY + 16;
        lanternEl.style.transform = `translate3d(${(lx - 15).toFixed(1)}px, ${(ly - 4).toFixed(1)}px, 0)`;
      }
      lanternState.tx = e.clientX;
      lanternState.ty = e.clientY;
      lanternState.active = true;
      lanternEl.classList.add('visible');

      const overUI = Boolean(e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR));
      lanternState.overControl = overUI;
      lanternEl.classList.toggle('hidden', overUI || drag.mode === 'dragging');

      if (overUI || scrollProgress > 0.45 || drag.mode === 'dragging') {
        document.body.classList.remove('card-hoverable');
      } else {
        const nowMs = performance.now();
        if (nowMs - lastHoverCheck >= 32) {
          lastHoverCheck = nowMs;
          const canGrab = isPointerOverCard(e.clientX, e.clientY);
          document.body.classList.toggle('card-hoverable', canGrab);
        }
      }
    } else if (drag.mode !== 'dragging') {
      fogEngine.setLantern(e.clientX, e.clientY, true);
    }
  }

  function onPointerLeave() {
    if (drag.mode !== 'dragging') {
      motion.tx = 0.5;
      motion.ty = 0.5;
      document.body.classList.remove('card-hoverable');
    }
    lanternState.active = false;
    lanternEl.classList.remove('visible');
    fogEngine.setLantern(-9999, -9999, false);
  }

  /* Native Scroll Transition */
  function readScrollProgress() {
    const runwayH = Math.max(1, heroRunway.offsetHeight - window.innerHeight * 0.45);
    scrollProgress = clamp(window.scrollY / runwayH, 0, 1.35);

    const copyFade = 1 - smoothstep(0.04, 0.42, scrollProgress);
    const copyLift = -smoothstep(0.0, 0.48, scrollProgress) * 58;
    heroCopy.style.opacity = copyFade.toFixed(3);
    heroCopy.style.transform = `translate3d(0, ${copyLift.toFixed(1)}px, 0)`;

    const enterFade = 1 - smoothstep(0.02, 0.22, scrollProgress);
    enterBtn.style.opacity = (enterFade * 0.84).toFixed(3);
    enterBtn.style.pointerEvents = enterFade > 0.15 ? 'auto' : 'none';

    if (scrollProgress > 0.12) hintEl.classList.add('off');
    if (scrollProgress > 0.45) document.body.classList.remove('card-hoverable');

    const stageFade = 1 - smoothstep(0.45, 1.02, scrollProgress);
    if (cardCanvas.classList.contains('on')) {
      cardCanvas.style.opacity = scrollProgress <= 0.01 ? '' : stageFade.toFixed(3);
    }
    fogCanvas.style.opacity = (1 - smoothstep(0.55, 1.08, scrollProgress)).toFixed(3);

    const heroPast = scrollProgress > 0.72;
    cardCanvas.style.pointerEvents = heroPast ? 'none' : 'auto';
    if (heroPast) {
      document.body.classList.remove('card-hoverable');
    }

    const shouldRun = !disposed && window.scrollY < heroRunway.offsetHeight + window.innerHeight * 0.15;
    cardCanvas.style.visibility = shouldRun ? 'visible' : 'hidden';
    fogCanvas.style.visibility = shouldRun ? 'visible' : 'hidden';
    if (shouldRun && !stageActive) {
      stageActive = true;
      prevNow = performance.now();
      rafId = requestAnimationFrame(animate);
    } else if (!shouldRun) {
      stageActive = false;
      cancelAnimationFrame(rafId);
    }
  }

  function updateSpatialMasks(iw, ih, vh, vw, cardScale) {
    const cZone = {
      cx: 0.5,
      cy: 0.5,
      hw: (activeCardW * cardScale) / (2 * vw),
      hh: (activeCardH * cardScale) / (2 * vh)
    };
    const r1 = titleEl.getBoundingClientRect();
    const r2 = subEl.getBoundingClientRect();
    const left = Math.min(r1.left, r2.left);
    const right = Math.max(r1.right, r2.right);
    const top = Math.min(r1.top, r2.top);
    const bottom = Math.max(r1.bottom, r2.bottom);
    const nZone = {
      cx: ((left + right) * 0.5) / Math.max(iw, 1),
      cy: ((top + bottom) * 0.5) / Math.max(ih, 1),
      hw: ((right - left) * 0.5) / Math.max(iw, 1) + 0.015,
      hh: ((bottom - top) * 0.5) / Math.max(ih, 1) + 0.015
    };
    fogEngine.setZones(cZone, nZone);
  }

  function resize() {
    const iw = window.innerWidth;
    const ih = window.innerHeight;
    renderer.setSize(iw, ih, false);
    camera.aspect = iw / ih;
    camera.updateProjectionMatrix();
    const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const vw = vh * camera.aspect;
    baseCardScale = Math.min((0.92 * vh) / activeCardH, (0.86 * vw) / activeCardW);
    cardTiltGroup.scale.setScalar(baseCardScale);

    updateSpatialMasks(iw, ih, vh, vw, baseCardScale);
    fogEngine.rebuild(iw, ih);
    readScrollProgress();
  }

  /* Live Preset Switcher & Tuner */
  async function loadPresetFront(presetKey) {
    tuning.preset = presetKey;
    presetSelect.value = presetKey;
    const cfg = FRONT_PRESETS[presetKey] || FRONT_PRESETS.illustrated;
    const fetched = await resolveFirstImage(cfg.candidates);
    if (fetched) {
      frontImg = fetched;
      rebuildCardMeshes();
    } else if (frontImg) {
      rebuildCardMeshes();
    }
  }

  if (presetSelect) presetSelect.addEventListener('change', () => loadPresetFront(presetSelect.value));
  const tFlipBtn = document.getElementById('tFlipBtn');
  if (tFlipBtn) tFlipBtn.addEventListener('click', triggerStepFlip);
  const tLoadBtn = document.getElementById('tLoadBtn');
  if (tLoadBtn) tLoadBtn.addEventListener('click', () => {
    if (closeDropBtn) closeDropBtn.style.display = 'inline-block';
    if (dropOverlay) dropOverlay.classList.add('show');
    signalHeroReady(true);
  });
  if (closeDropBtn && dropOverlay) closeDropBtn.addEventListener('click', () => dropOverlay.classList.remove('show'));

  const bindSlider = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', (e) => fn(parseFloat(e.target.value)));
  };
  bindSlider('tNormal', (v) => {
    tuning.normalScale = v;
    if (frontMat) frontMat.normalScale.set(v, v);
    if (backMat) backMat.normalScale.set(v, v);
  });
  bindSlider('tDisp', (v) => {
    tuning.dispScale = v;
    updateSculptedDisplacement(frontGeo, v);
    updateSculptedDisplacement(backGeo, v);
  });
  bindSlider('tLight', (v) => { tuning.keyIntensity = v; keyLight.intensity = v; });
  bindSlider('tEnv', (v) => { tuning.envIntensity = v; scene.environmentIntensity = v; });
  bindSlider('tOuterFog', (v) => { tuning.outerFog = v; });
  bindSlider('tCardFog', (v) => { tuning.cardFog = v; });
  bindSlider('tNameFog', (v) => { tuning.nameFog = v; });

  const onKeyDown = () => {
    // Tarot Tuner shortcut (T) intentionally disabled per user preference
  };

  function refreshDropStatus() {
    if (!dropStatus) return;
    dropStatus.textContent = `Front (Seer): ${frontImg ? 'Loaded ✓' : 'Not loaded'} · Back (Fool): ${backImg ? 'Loaded ✓' : 'Not loaded'}`;
    if ((frontImg || backImg) && closeDropBtn) closeDropBtn.style.display = 'inline-block';
    if (frontImg && backImg && dropOverlay) dropOverlay.classList.remove('show');
  }

  if (frontFileInput) frontFileInput.addEventListener('change', async () => {
    const f = frontFileInput.files[0];
    if (!f) return;
    frontImg = await loadImageFromBlob(f);
    rebuildCardMeshes();
    refreshDropStatus();
  });

  if (backFileInput) backFileInput.addEventListener('change', async () => {
    const f = backFileInput.files[0];
    if (!f) return;
    backImg = await loadImageFromBlob(f);
    rebuildCardMeshes();
    refreshDropStatus();
  });

  ['dragover', 'dragenter'].forEach((ev) => window.addEventListener(ev, (e) => e.preventDefault()));
  const onDrop = async (e) => {
    if (!isDev) return;
    if (!dropOverlay || (!dropOverlay.classList.contains('show') && window.scrollY > heroRunway.offsetHeight * 0.75)) return;
    e.preventDefault();
    const files = e.dataTransfer && e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    for (const file of files) {
      const img = await loadImageFromBlob(file);
      const name = file.name.toLowerCase();
      if (name.includes('fool') || name.includes('reverse') || name.includes('mountain')) {
        backImg = img;
      } else {
        frontImg = img;
      }
    }
    if (files.length) {
      rebuildCardMeshes();
      refreshDropStatus();
    }
  };
  if (isDev) window.addEventListener('drop', onDrop);

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('scroll', readScrollProgress, { passive: true });
  window.addEventListener('resize', resize);
  cardCanvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resize);
  }
  resize();

  /* Main Animation Loop */
  function animate(now) {
    if (!stageActive) return;

    const dt = clamp((now - prevNow) * 0.001, 0.001, 0.05);
    prevNow = now;
    const t = now * 0.001;
    const amp = reduceMotion ? 0 : 1;
    const sp = clamp(scrollProgress, 0, 1);
    const spEase = smoothstep(0, 1, sp);
    const isDragging = drag.mode === 'dragging';

    motion.x += (motion.tx - motion.x) * 0.065;
    motion.y += (motion.ty - motion.y) * 0.065;

    // 1. Update Antique Pendulum Lantern Cursor
    if (isFinePointer && lanternState.active) {
      const follow = 1 - Math.exp(-dt * 14);
      const prevX = lanternState.x;
      lanternState.x += (lanternState.tx - lanternState.x) * follow;
      lanternState.y += (lanternState.ty - lanternState.y) * follow;
      const vx = (lanternState.x - prevX) / dt;

      const targetSwing = clamp(-vx * 0.018, -22, 22);
      lanternState.swingVel += (targetSwing - lanternState.swing) * 42 * dt;
      lanternState.swingVel *= Math.exp(-dt * 7.5);
      lanternState.swing += lanternState.swingVel * dt;

      const lx = lanternState.x + 14;
      const ly = lanternState.y + 16;
      lanternEl.style.transform = `translate3d(${(lx - 15).toFixed(1)}px, ${(ly - 4).toFixed(1)}px, 0) rotate(${(lanternState.swing * amp).toFixed(2)}deg)`;

      fogEngine.setLantern(lanternState.x, lanternState.y + 22, !isDragging);
    }

    // 2. Damped Spring-Inertia for Grab-and-Turn / Snap-to-Face
    if (!isDragging) {
      const stiffness = 68;
      const damping = 13.5;
      const force = (flipState.targetAngle - flipState.angle) * stiffness;
      flipState.vel += (force - flipState.vel * damping) * dt;
      flipState.angle += flipState.vel * dt;

      // Smoothly return grabbed vertical pitch back to zero on release
      drag.pitchOffset *= Math.exp(-dt * 9.5);
    }

    // Smooth physical pick-up lift while grabbing + mid-turn Z clearance
    const targetLift = isDragging ? 0.36 : 0.0;
    drag.lift += (targetLift - drag.lift) * (1 - Math.exp(-dt * 12));
    const midFlipSin = Math.abs(Math.sin(flipState.angle));
    cardFlipGroup.rotation.y = flipState.angle;
    cardFlipGroup.position.z = midFlipSin * 0.58 + drag.lift;

    // 3. Scroll-Driven Rise & Recede + Hover Tilt (calmed gently while actively grabbed)
    const grabCalm = 1 - (drag.lift / 0.36) * 0.72;
    const hoverScale = (1 - spEase * 0.65) * amp * grabCalm;

    const scrollRiseY = spEase * 1.65;
    const scrollRecedeZ = -spEase * 5.8;
    const scrollShrink = lerp(1.0, 0.84, spEase);
    const idleFloatY = Math.sin(t * 0.72) * 0.075 * hoverScale;

    cardTiltGroup.scale.setScalar(baseCardScale * scrollShrink);
    cardTiltGroup.position.set(0, idleFloatY + scrollRiseY, scrollRecedeZ);
    cardTiltGroup.rotation.y = ((motion.x - 0.5) * 0.76 + Math.sin(t * 0.42) * 0.042) * hoverScale;
    cardTiltGroup.rotation.x = ((motion.y - 0.5) * 0.52 + Math.cos(t * 0.34) * 0.022) * hoverScale + drag.pitchOffset - spEase * 0.14;
    cardTiltGroup.rotation.z = (-0.05 + Math.sin(t * 0.30) * 0.016) * hoverScale;

    // 4. Raking Cursor Key Light
    keyLight.position.set(
      (motion.x - 0.5) * 8.4,
      (0.5 - motion.y) * 7.2 + 0.5 + scrollRiseY * 0.35,
      2.65 + scrollRecedeZ * 0.3
    );

    renderer.render(scene, camera);
    fogEngine.render(t, tuning, sp);
    rafId = requestAnimationFrame(animate);
  }
  rafId = requestAnimationFrame(animate);

  const initialCfg = FRONT_PRESETS[tuning.preset];
  const [autoFront, autoBack] = await Promise.all([
    resolveFirstImage(initialCfg.candidates),
    resolveFirstImage(BACK_FOOL_CANDIDATES)
  ]);
  frontImg = autoFront;
  backImg = autoBack;

  if (frontImg || backImg) {
    rebuildCardMeshes();
    refreshDropStatus();
  } else {
    if (dropOverlay) dropOverlay.classList.add('show');
    signalHeroReady(true);
  }

  // Tuner keyboard shortcut disabled
  cleanupFn = () => {
    disposed = true;
    stageActive = false;
    clearTimeout(flipHintTimer);
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('drop', onDrop);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('scroll', readScrollProgress);
    window.removeEventListener('resize', resize);
    document.body.classList.remove('card-hoverable', 'card-grabbing');
    clearCardMeshes();
    envRT.dispose();
    disposeThreeStage(renderer, scene);
  };
  if (disposed) cleanupFn();
  })();

  return () => {
    disposed = true;
    if (cleanupFn) cleanupFn();
  };
}
