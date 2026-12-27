import * as THREE from 'three';
import { clamp, lerp, smoothstep, loadFirstImage, getResolvedFont } from '@/engine/shared/canvas-utils';
import { attachStageVisibility, disposeThreeStage } from '@/engine/shared/stage-lifecycle';
import { soundscape } from '@/engine/shared/soundscape';
import { STACK_PILLARS } from '@/content/stack';
import { createStormEngine } from './storm-canvas';
import {
  THEMES,
  createFallbackStoneCanvas,
  createSeamlessEdgeStonePBR,
  extractSteleContour,
  createSculptedSteleGeometries,
  compileSteleFrontPBR,
  compileSteleBackPBR,
} from './stele-pbr';
import {
  createFrankMushroomColonies,
  createCrumblingCornerShards,
  buildStormStudioEnv,
} from './mushrooms';

export function mountStackEngine(sectionEl, callbacks = {}) {
  let disposed = false;
  let cleanupFn = null;
  (async () => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stormCanvas = document.getElementById('stormCanvas');
  const stageWrap = document.getElementById('slateStageWrap');
  const canvas = document.getElementById('slateCanvas');
  const fallbackBanner = document.getElementById('fallbackBanner');
  const fallbackImg = document.getElementById('fallbackImg');
  const fallbackMsg = document.getElementById('fallbackMsg');

  const proofCode = document.getElementById('proofCode');
  const proofTitle = document.getElementById('proofTitle');
  const proofLine = document.getElementById('proofLine');
  const proofPillar = document.getElementById('proofPillar');
  const runeChipsEl = document.getElementById('runeChips');

  const storm = stormCanvas ? createStormEngine(stormCanvas, reduceMotion) : { update() {}, triggerBolt() {}, resize() {}, dispose() {} };

  let activeThemeKey = 'pale';
  let paleSource = createFallbackStoneCanvas(true);
  let obsidianSource = createFallbackStoneCanvas(false);
  let paleLoaded = false;
  let paleIsSteleArtwork = false;
  let obsidianLoaded = false;

  let hoveredToolId = null;
  let selectedToolId = null;
  let hoveredTyrant = false;
  let stormSurge = 0;

  if (runeChipsEl) runeChipsEl.innerHTML = '';
  const chipMap = new Map();
  const allTools = [];
  STACK_PILLARS.forEach((p) => {
    p.tools.forEach((t) => {
      allTools.push({ tool: t, pillarTitle: `${p.roman} · ${p.title}` });
      if (runeChipsEl) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'rune-chip';
        chip.setAttribute('role', 'listitem');
        chip.textContent = t.name;
        chip.addEventListener('pointerenter', () => { hoveredToolId = t.id; syncProofBar(); });
        chip.addEventListener('pointerleave', () => { if (hoveredToolId === t.id) hoveredToolId = null; syncProofBar(); });
        chip.addEventListener('click', () => { selectedToolId = selectedToolId === t.id ? null : t.id; syncProofBar(); });
        runeChipsEl.appendChild(chip);
        chipMap.set(t.id, chip);
      }
    });
  });

  function syncProofBar() {
    const activeId = hoveredToolId || selectedToolId;
    chipMap.forEach((el, id) => el.classList.toggle('active', id === activeId));
    if (callbacks.onFocusChange) callbacks.onFocusChange(activeId, hoveredTyrant);
    if (!proofCode || !proofTitle || !proofLine || !proofPillar) return;

    if (hoveredTyrant) {
      proofCode.textContent = 'STORM EMBLEM';
      proofTitle.textContent = 'Call Lightning';
      proofLine.textContent = 'Click the carved tempest sigil to summon a close bolt across the stone.';
      proofPillar.textContent = '';
      return;
    }

    if (!activeId) {
      proofCode.textContent = 'STACK INDEX';
      proofTitle.textContent = 'Hover or select any carved tool';
      proofLine.textContent = 'Every tool etched into the stone maps to real systems work — inference engines, backend pipelines, and deep learning experiments.';
      proofPillar.textContent = '';
      return;
    }

    const found = allTools.find((x) => x.tool.id === activeId);
    if (found) {
      proofCode.textContent = found.tool.code;
      proofTitle.textContent = found.tool.name;
      proofLine.textContent = found.tool.proof;
      proofPillar.textContent = found.pillarTitle;
    }
  }

  let renderer = null;
  let envRT = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.warn('WebGL unavailable:', err);
  }

  function show2DFallback(reason) {
    const theme = THEMES[activeThemeKey];
    const stoneSource = activeThemeKey === 'pale' ? paleSource : obsidianSource;
    const isStele = activeThemeKey === 'pale' && paleIsSteleArtwork;
    const preview = compileSteleFrontPBR(stoneSource, isStele, theme, null);
    fallbackImg.src = preview.albedoCanvas.toDataURL('image/png');
    fallbackMsg.textContent = reason;
    fallbackBanner.classList.add('show');
    canvas.style.display = 'none';
  }

  if (!renderer) {
    show2DFallback('WebGL context limit reached — close extra 3D preview tabs or open in Chrome/Safari.');
    let prevNowF = performance.now();
    const stormLoop = (now) => {
      storm.update(now * 0.001, clamp((now - prevNowF) * 0.001, 0.001, 0.05));
      prevNowF = now;
      requestAnimationFrame(stormLoop);
    };
    requestAnimationFrame(stormLoop);
    return;
  }

  // Crisp Retina pixel ratio cap (lighter on narrow phones to keep iOS Safari VRAM safe)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 780 ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 45);
  camera.position.set(0, 0, 8.15);

  try {
    envRT = buildStormStudioEnv(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = THEMES.pale.envInt;
  } catch (err) {
    console.warn('PMREM skipped:', err);
  }

  const ambientLight = new THREE.AmbientLight(THEMES.pale.ambientCol, THEMES.pale.ambientInt);
  scene.add(ambientLight);

  const sunRake = new THREE.DirectionalLight(THEMES.pale.sunCol, THEMES.pale.sunInt);
  sunRake.position.set(-6.8, 5.8, 4.2);
  sunRake.castShadow = true;
  sunRake.shadow.mapSize.set(512, 512);
  sunRake.shadow.camera.near = 2;
  sunRake.shadow.camera.far = 20;
  sunRake.shadow.camera.left = -5.2;
  sunRake.shadow.camera.right = 5.2;
  sunRake.shadow.camera.top = 3.8;
  sunRake.shadow.camera.bottom = -3.8;
  sunRake.shadow.bias = -0.0006;
  sunRake.shadow.normalBias = 0.012;
  scene.add(sunRake);

  const keyLight = new THREE.PointLight(THEMES.pale.keyCol, THEMES.pale.keyInt, 24, 1.48);
  keyLight.position.set(0.6, 1.2, 3.4);
  scene.add(keyLight);

  const lightningLight = new THREE.DirectionalLight(0xc2e4ff, 0);
  lightningLight.position.set(-7.5, 5.2, 4.2);
  scene.add(lightningLight);

  const rimLight = new THREE.PointLight(0x7ca2cc, 6.2, 24, 1.6);
  rimLight.position.set(5.4, -2.6, 2.2);
  scene.add(rimLight);

  // Soft balanced right-side fill so Column III reads just as crisply as Columns I & II
  const rightFill = new THREE.PointLight(0xdce6f5, 12.0, 22, 1.5);
  rightFill.position.set(5.8, 1.2, 4.4);
  scene.add(rightFill);

  const slateTiltGroup = new THREE.Group();
  const slateTurnGroup = new THREE.Group();
  slateTiltGroup.add(slateTurnGroup);
  scene.add(slateTiltGroup);

  const SLATE_W = 6.96;
  const SLATE_H = 3.915;
  const SLATE_DEPTH = 0.36;
  const DISP_SCALE = 0.145;

  let frontMesh = null;
  let backMesh = null;
  let bodyMesh = null;
  let hitPlaneMesh = null;
  let crumblingShards = [];
  let mushroomGillMat = null;
  let stormOverlayMat = null;
  let currentHitZones = [];
  let paintEmissiveFn = null;
  let disposableBag = [];

  function clearSlateMeshes() {
    while (slateTurnGroup.children.length > 0) slateTurnGroup.remove(slateTurnGroup.children[0]);
    if (slateTiltGroup.userData.pedestalObjs) {
      slateTiltGroup.userData.pedestalObjs.forEach((o) => slateTiltGroup.remove(o));
      slateTiltGroup.userData.pedestalObjs = null;
    }
    disposableBag.forEach((d) => d && typeof d.dispose === 'function' && d.dispose());
    disposableBag = [];
    frontMesh = backMesh = bodyMesh = hitPlaneMesh = null;
    crumblingShards = [];
    mushroomGillMat = null;
    stormOverlayMat = null;
    currentHitZones = [];
    paintEmissiveFn = null;
  }

  function buildSlate() {
    try {
      clearSlateMeshes();
      const theme = THEMES[activeThemeKey];
      const stoneSource = activeThemeKey === 'pale' ? paleSource : obsidianSource;
      const isStelePhoto = activeThemeKey === 'pale' && paleIsSteleArtwork;

      

      ambientLight.color.setHex(theme.ambientCol);
      ambientLight.intensity = theme.ambientInt;
      sunRake.color.setHex(theme.sunCol);
      sunRake.intensity = theme.sunInt;
      keyLight.color.setHex(theme.keyCol);
      keyLight.intensity = theme.keyInt;
      if (scene.environment) scene.environmentIntensity = theme.envInt;
      lightningLight.color.setHex(theme.lightningCol);

      const contourRads = extractSteleContour(stoneSource, isStelePhoto, SLATE_W, SLATE_H, 180);
      const frontPBR = compileSteleFrontPBR(stoneSource, isStelePhoto, theme, renderer);
      const backPBR = compileSteleBackPBR(stoneSource, isStelePhoto, theme, SLATE_W, SLATE_H, renderer);
      const edgePBR = createSeamlessEdgeStonePBR(stoneSource, isStelePhoto, theme, renderer);

      currentHitZones = frontPBR.hitZones;
      paintEmissiveFn = frontPBR.paintEmissive;

      const { frontGeo, backGeo, bodyGeo, zFace } = createSculptedSteleGeometries(
        SLATE_W, SLATE_H, SLATE_DEPTH,
        contourRads,
        frontPBR.dispHeight, frontPBR.W, frontPBR.H,
        DISP_SCALE
      );

      const edgeMat = new THREE.MeshStandardMaterial({
        map: edgePBR.map,
        normalMap: edgePBR.normalMap,
        normalScale: new THREE.Vector2(1.8, 1.8),
        color: theme.edgeColor,
        roughness: 0.92,
        metalness: 0.04
      });
      bodyMesh = new THREE.Mesh(bodyGeo, edgeMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      slateTurnGroup.add(bodyMesh);

      const frontMat = new THREE.MeshStandardMaterial({
        map: frontPBR.map,
        normalMap: frontPBR.normalMap,
        normalScale: new THREE.Vector2(0.88, 0.88),
        roughnessMap: frontPBR.roughnessMap,
        roughness: 1.0,
        metalnessMap: frontPBR.metalnessMap,
        metalness: 1.0,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: frontPBR.emissiveMap,
        emissiveIntensity: 1.0
      });
      frontMesh = new THREE.Mesh(frontGeo, frontMat);
      frontMesh.position.z = zFace;
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;
      slateTurnGroup.add(frontMesh);

      if (frontPBR.stormGlowTex) {
        stormOverlayMat = new THREE.MeshBasicMaterial({
          map: frontPBR.stormGlowTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const stormOverlayMesh = new THREE.Mesh(frontGeo, stormOverlayMat);
        stormOverlayMesh.position.z = zFace + 0.004;
        slateTurnGroup.add(stormOverlayMesh);
        disposableBag.push(stormOverlayMat, frontPBR.stormGlowTex);
      }

      const backMat = new THREE.MeshStandardMaterial({
        map: backPBR.map,
        normalMap: backPBR.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughness: 0.92,
        metalness: 0.05
      });
      backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.position.z = -zFace;
      backMesh.rotation.y = Math.PI;
      backMesh.receiveShadow = true;
      slateTurnGroup.add(backMesh);

      const hitGeo = new THREE.PlaneGeometry(SLATE_W, SLATE_H, 1, 1);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
        side: THREE.DoubleSide
      });
      hitPlaneMesh = new THREE.Mesh(hitGeo, hitMat);
      hitPlaneMesh.position.z = zFace + 0.006;
      slateTurnGroup.add(hitPlaneMesh);
      disposableBag.push(hitGeo, hitMat);

      // Frank Lee's Enlarged Realistic 3D Woodland Mushrooms + Lush Moss Beds on Rear Face!
      const fungi = createFrankMushroomColonies(zFace, renderer, disposableBag);
      mushroomGillMat = fungi.gillMat;
      slateTurnGroup.add(fungi.group);

      const shardMat = new THREE.MeshStandardMaterial({
        map: edgePBR.map,
        normalMap: edgePBR.normalMap,
        normalScale: new THREE.Vector2(1.9, 1.9),
        color: theme.shardColor,
        roughness: 0.94,
        metalness: 0.04
      });
      crumblingShards = createCrumblingCornerShards(SLATE_W, SLATE_H, shardMat);
      crumblingShards.forEach((s) => {
        slateTurnGroup.add(s.mesh);
        disposableBag.push(s.geo);
      });

      // Sculpted Stepped Dark-Basalt Altar Pedestal + Subtle Burnished Bronze Rim Lip!
      const pedMat = new THREE.MeshStandardMaterial({
        color: 0x1e232b,
        roughness: 0.84,
        metalness: 0.14,
      });
      const pedTrimMat = new THREE.MeshStandardMaterial({
        color: 0xb08b49,
        roughness: 0.42,
        metalness: 0.84,
      });
      const pedTopGeo = new THREE.BoxGeometry(SLATE_W * 0.82, 0.11, 1.35);
      const pedTop = new THREE.Mesh(pedTopGeo, pedMat);
      pedTop.position.set(0, -SLATE_H * 0.5 - 0.38, -0.05);
      pedTop.receiveShadow = true;
      slateTiltGroup.add(pedTop);
      const pedTrimGeo = new THREE.BoxGeometry(SLATE_W * 0.83, 0.024, 1.37);
      const pedTrim = new THREE.Mesh(pedTrimGeo, pedTrimMat);
      pedTrim.position.set(0, -SLATE_H * 0.5 - 0.43, -0.05);
      slateTiltGroup.add(pedTrim);
      const pedBaseGeo = new THREE.BoxGeometry(SLATE_W * 0.96, 0.16, 1.72);
      const pedBase = new THREE.Mesh(pedBaseGeo, pedMat);
      pedBase.position.set(0, -SLATE_H * 0.5 - 0.52, -0.05);
      slateTiltGroup.add(pedBase);
      // Warm soft under-monolith sanctuary uplight tracing the carved bronze lip
      const altarGlow = new THREE.PointLight(0xcfa054, 3.6, 10, 1.7);
      altarGlow.position.set(0, -SLATE_H * 0.5 - 0.28, 1.55);
      slateTiltGroup.add(altarGlow);
      disposableBag.push(pedMat, pedTrimMat, pedTopGeo, pedTrimGeo, pedBaseGeo);
      slateTiltGroup.userData.pedestalObjs = [pedTop, pedTrim, pedBase, altarGlow];

      disposableBag.push(
        frontGeo, backGeo, bodyGeo, edgeMat, frontMat, backMat, shardMat,
        frontPBR.map, frontPBR.normalMap, frontPBR.roughnessMap, frontPBR.metalnessMap, frontPBR.emissiveMap,
        backPBR.map, backPBR.normalMap, edgePBR.map, edgePBR.normalMap
      );
      renderer.shadowMap.needsUpdate = true;
    } catch (err) {
      console.error('Failed to build 3D Tools & Stack monolith:', err);
      show2DFallback(`3D render fallback active (${err.message || 'WebGL error'}).`);
    }
  }

  /* Heavy Stone 3D Grab-and-Turn + UV Rune Raycasting */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const motion = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  let lastHoverRaycast = 0;

  const turnState = { angle: 0, targetAngle: 0, vel: 0 };
  const drag = {
    mode: 'idle',
    pointerId: null,
    isTouch: false,
    startX: 0, startY: 0, lastX: 0, lastY: 0,
    lastMoveTime: 0,
    totalDist: 0,
    angularVel: 0,
    pitchOffset: 0,
    lift: 0,
    downHitZone: null
  };

  function isFrontFacing() {
    return Math.cos(turnState.angle) > 0.35;
  }

  function raycastSlate(clientX, clientY) {
    if (!frontMesh || !backMesh || !bodyMesh) return null;
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    ndc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    if (hitPlaneMesh) {
      const hits = raycaster.intersectObject(hitPlaneMesh, false);
      if (!hits.length) return null;
      return { ...hits[0], object: isFrontFacing() ? frontMesh : backMesh };
    }
    const hits = raycaster.intersectObjects([frontMesh, backMesh, bodyMesh], false);
    return hits.length ? hits[0] : null;
  }

  function findHitZoneFromUV(uv) {
    if (!uv) return null;
    for (let i = 0; i < currentHitZones.length; i++) {
      const hz = currentHitZones[i];
      if (uv.x >= hz.uMin && uv.x <= hz.uMax && uv.y >= hz.vMin && uv.y <= hz.vMax) {
        return hz;
      }
    }
    return null;
  }

  function summonTyrantBolt() {
    soundscape.playThunder(true);
    storm.triggerBolt(performance.now() * 0.001, true);
    stormSurge = 1.0;
  }

  function beginDrag(e) {
    drag.mode = 'dragging';
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.angularVel = 0;
    turnState.vel = 0;
    document.body.classList.add('slate-grabbing');
    canvas.classList.add('is-grabbing');
    canvas.classList.remove('can-grab', 'can-inspect');
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  }

  function finishDrag() {
    if (drag.mode === 'idle') return;
    const wasDragging = drag.mode === 'dragging';
    const downZone = drag.downHitZone;
    const dist = drag.totalDist;
    const pid = drag.pointerId;

    drag.mode = 'idle';
    drag.pointerId = null;
    drag.downHitZone = null;
    document.body.classList.remove('slate-grabbing');
    canvas.classList.remove('is-grabbing');
    if (pid != null) { try { canvas.releasePointerCapture(pid); } catch {} }

    if (wasDragging) {
      const idleMs = performance.now() - drag.lastMoveTime;
      const releaseVel = idleMs > 100 ? 0 : drag.angularVel;
      const projected = turnState.angle + releaseVel * 0.14;
      turnState.targetAngle = Math.round(projected / Math.PI) * Math.PI;
      turnState.vel = releaseVel * 0.34;
      drag.angularVel = 0;
    } else if (dist < 6 && downZone) {
      if (downZone.type === 'tool') {
        selectedToolId = selectedToolId === downZone.tool.id ? null : downZone.tool.id;
        syncProofBar();
      } else if (downZone.type === 'tyrant') {
        summonTyrantBolt();
      }
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    const hit = raycastSlate(e.clientX, e.clientY);
    if (!hit) return;

    drag.mode = 'pending';
    drag.pointerId = e.pointerId;
    drag.isTouch = e.pointerType === 'touch';
    drag.startX = drag.lastX = e.clientX;
    drag.startY = drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.totalDist = 0;
    drag.angularVel = 0;
    drag.downHitZone = (hit.object === frontMesh && isFrontFacing()) ? findHitZoneFromUV(hit.uv) : null;
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left && e.clientX <= rect.right &&
      e.clientY >= rect.top && e.clientY <= rect.bottom;

    if (inside || drag.mode === 'dragging') {
      motion.tx = clamp((e.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      motion.ty = clamp((e.clientY - rect.top) / Math.max(rect.height, 1), 0, 1);
    }

    if (drag.mode !== 'idle' && e.pointerId === drag.pointerId) {
      const dxStart = e.clientX - drag.startX;
      const dyStart = e.clientY - drag.startY;
      drag.totalDist = Math.hypot(dxStart, dyStart);

      if (drag.mode === 'pending') {
        const threshold = drag.isTouch ? 8 : 5;
        if (drag.totalDist >= threshold) {
          if (drag.isTouch && Math.abs(dyStart) > Math.abs(dxStart) * 1.1) {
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

        const turnSpan = Math.max(rect.width * 0.44, 240);
        const dAngle = (dx / turnSpan) * Math.PI;
        turnState.angle += dAngle;
        turnState.targetAngle = turnState.angle;

        const instVel = clamp(dAngle / dt, -14, 14);
        drag.angularVel = lerp(drag.angularVel, instVel, 0.30);
        drag.pitchOffset = clamp(drag.pitchOffset + dy * 0.0024, -0.28, 0.28);

        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.lastMoveTime = now;
      }
      return;
    }

    if (!inside) return;

    const nowMs = performance.now();
    if (nowMs - lastHoverRaycast < 32) return;
    lastHoverRaycast = nowMs;

    const hit = raycastSlate(e.clientX, e.clientY);
    if (!hit) {
      if (hoveredToolId || hoveredTyrant) {
        hoveredToolId = null;
        hoveredTyrant = false;
        syncProofBar();
      }
      canvas.classList.remove('can-grab', 'can-inspect');
      return;
    }

    const zone = (hit.object === frontMesh && isFrontFacing()) ? findHitZoneFromUV(hit.uv) : null;
    if (zone) {
      canvas.classList.add('can-inspect');
      canvas.classList.remove('can-grab');
      if (zone.type === 'tool') {
        if (hoveredToolId !== zone.tool.id || hoveredTyrant) {
          hoveredToolId = zone.tool.id;
          hoveredTyrant = false;
          syncProofBar();
        }
      } else if (zone.type === 'tyrant') {
        if (!hoveredTyrant) {
          hoveredToolId = null;
          hoveredTyrant = true;
          syncProofBar();
        }
      }
    } else {
      canvas.classList.add('can-grab');
      canvas.classList.remove('can-inspect');
      if (hoveredToolId || hoveredTyrant) {
        hoveredToolId = null;
        hoveredTyrant = false;
        syncProofBar();
      }
    }
  }, { passive: true });

  window.addEventListener('pointerup', finishDrag, { passive: true });
  window.addEventListener('pointercancel', finishDrag, { passive: true });

  canvas.addEventListener('pointerleave', () => {
    if (drag.mode === 'dragging') return;
    motion.tx = 0.5;
    motion.ty = 0.5;
    hoveredToolId = null;
    hoveredTyrant = false;
    syncProofBar();
    canvas.classList.remove('can-grab', 'can-inspect');
  });

  function resize() {
    const w = stageWrap.clientWidth || window.innerWidth;
    const h = stageWrap.clientHeight || 540;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const vw = vh * camera.aspect;
    const fitScale = Math.min((vw * 0.96) / (SLATE_W + 0.16), (vh * 0.95) / (SLATE_H + 0.64));
    slateTiltGroup.scale.setScalar(fitScale);
  }
  window.addEventListener('resize', resize);
  resize();

  

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    show2DFallback('WebGL context lost — close extra 3D preview tabs and reload.');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    fallbackBanner.classList.remove('show');
    canvas.style.display = 'block';
    buildSlate();
  });

  const [fetchedPale] = await Promise.all([
    loadFirstImage(['/assets/slate-stele-pale.webp']),
    (document.fonts && typeof document.fonts.load === 'function')
      ? Promise.race([
          Promise.all([
            document.fonts.load(`700 62px ${getResolvedFont('--font-cinzel', '"Cinzel"')}`).catch(() => {}),
            document.fonts.load(`600 18px ${getResolvedFont('--font-dm-sans', '"DM Sans"')}`).catch(() => {}),
            document.fonts.load(`600 16px ${getResolvedFont('--font-jetbrains-mono', '"JetBrains Mono"')}`).catch(() => {})
          ]),
          new Promise((r) => setTimeout(r, 900))
        ])
      : Promise.resolve()
  ]);
  if (disposed) return;
  if (fetchedPale) {
    paleSource = fetchedPale.img;
    paleLoaded = true;
    paleIsSteleArtwork = true;
  }
  buildSlate();
  paleSource = null;
  obsidianSource = null;

  let prevNow = performance.now();
  let toolsRaf = 0;
  let toolsActive = false;
  let stormFrameToggle = 0;
  let lastStorm = { intensity: 0, isCloseStrike: false, dirX: 0 };
  function animate(now) {
    if (!toolsActive || disposed) return;
    const dt = clamp((now - prevNow) * 0.001, 0.001, 0.05);
    prevNow = now;
    const t = now * 0.001;
    const amp = reduceMotion ? 0 : 1;
    const isDragging = drag.mode === 'dragging';

    motion.x += (motion.tx - motion.x) * 0.055;
    motion.y += (motion.ty - motion.y) * 0.055;

    stormFrameToggle = (stormFrameToggle + 1) & 1;
    if (stormSurge >= 0.02 || stormFrameToggle === 0) {
      lastStorm = storm.update(t, stormSurge >= 0.02 ? dt : dt * 2);
    }
    const bolt = lastStorm;
    lightningLight.position.set(bolt.dirX, 5.2, 4.2);
    lightningLight.intensity = bolt.intensity * (bolt.isCloseStrike ? 6.8 : 4.2);

    const targetSurge = Math.max(bolt.intensity * (bolt.isCloseStrike ? 0.95 : 0.42), stormSurge);
    stormSurge = Math.max(0, targetSurge - dt * 1.45);

    if (paintEmissiveFn) {
      paintEmissiveFn(hoveredToolId || selectedToolId, hoveredTyrant);
    }
    if (stormOverlayMat) {
      stormOverlayMat.opacity = clamp(stormSurge * 0.84, 0, 0.92);
    }

    if (mushroomGillMat) {
      mushroomGillMat.emissiveIntensity = stormSurge * 0.36;
    }

    if (!isDragging) {
      const stiffness = 34;
      const damping = 10.5;
      const force = (turnState.targetAngle - turnState.angle) * stiffness;
      turnState.vel += (force - turnState.vel * damping) * dt;
      turnState.angle += turnState.vel * dt;
      drag.pitchOffset *= Math.exp(-dt * 7.5);
    }

    const targetLift = isDragging ? 0.18 : 0.0;
    drag.lift += (targetLift - drag.lift) * (1 - Math.exp(-dt * 9.0));
    const midTurnSin = Math.abs(Math.sin(turnState.angle));

    slateTurnGroup.rotation.y = turnState.angle;
    slateTurnGroup.position.z = midTurnSin * 0.50 + drag.lift;

    const surgeFloat = stormSurge * 0.026 * amp;
    for (let i = 0; i < crumblingShards.length; i++) {
      const sh = crumblingShards[i];
      const wave = Math.sin(t * sh.speed + sh.phase) * sh.amp * amp;
      const wave2 = Math.cos(t * sh.speed * 0.8 + sh.phase) * sh.amp * amp;
      sh.mesh.position.set(
        sh.baseX + wave * 0.55,
        sh.baseY + wave2 * 0.85 + surgeFloat,
        sh.baseZ + wave * 0.65
      );
      sh.mesh.rotation.set(
        sh.baseRotX + wave * 1.4,
        sh.baseRotY + wave2 * 1.6,
        sh.baseRotZ + wave * 0.9
      );
    }

    const grabCalm = 1 - (drag.lift / 0.18) * 0.72;
    slateTiltGroup.position.set(0, 0.24 * slateTiltGroup.scale.x + Math.sin(t * 0.55) * 0.025 * amp, 0);
    slateTiltGroup.rotation.y = ((motion.x - 0.5) * 0.16) * amp * grabCalm;
    slateTiltGroup.rotation.x = (0.045 + (motion.y - 0.5) * 0.10) * amp * grabCalm + drag.pitchOffset;

    keyLight.position.set(
      (motion.x - 0.5) * 7.8,
      (0.5 - motion.y) * 4.8 + 0.9,
      3.45
    );

    if (
      isDragging ||
      Math.abs(turnState.vel) > 0.004 ||
      Math.abs(turnState.angle - turnState.targetAngle) > 0.002 ||
      stormSurge > 0.01
    ) {
      renderer.shadowMap.needsUpdate = true;
    }

    renderer.render(scene, camera);
    toolsRaf = requestAnimationFrame(animate);
  }

  const detachVis = attachStageVisibility(sectionEl, {
    resume() {
      if (toolsActive || disposed) return;
      toolsActive = true;
      prevNow = performance.now();
      toolsRaf = requestAnimationFrame(animate);
    },
    pause() {
      toolsActive = false;
      cancelAnimationFrame(toolsRaf);
    },
  });

  if (callbacks.onReady) {
    callbacks.onReady({
      hover(id) {
        hoveredToolId = id;
        syncProofBar();
      },
      select(id) {
        selectedToolId = selectedToolId === id ? null : id;
        syncProofBar();
      },
    });
  }

  cleanupFn = () => {
    disposed = true;
    toolsActive = false;
    cancelAnimationFrame(toolsRaf);
    detachVis();
    window.removeEventListener('resize', resize);
    document.body.classList.remove('slate-grabbing');
    clearSlateMeshes();
    if (envRT) envRT.dispose();
    disposeThreeStage(renderer, scene);
  };
  if (disposed) cleanupFn();
  })();

  return () => {
    disposed = true;
    if (cleanupFn) cleanupFn();
  };
}

