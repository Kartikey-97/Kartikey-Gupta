import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '@/engine/shared/canvas-utils';
import { disposeThreeStage } from '@/engine/shared/stage-lifecycle';
import { buildMysticEnvironment } from '@/sections/hero/engine/card-geometry';
import { createSpringPuffFog } from '@/sections/hero/engine/fog-sim';
import { MIRROR_API_ENDPOINT } from '@/content/mirror-knowledge';
import { evaluateClientLayer0, evaluateLocalRAG, resetLayer0State } from '@/sections/contact/engine/layer0-router';
import { createScreenBoltEngine, createMirrorFxEngine } from '@/sections/contact/engine/effects-2d';
import { soundscape } from '@/engine/shared/soundscape';
import { STATIONS, WORLD_ANCHORS, sampleWorldAt } from './world-spline';
import { buildWorldSky } from './world-sky';
import { buildWorldArchitecture } from './world-architecture';
import {
  buildCardStation,
  buildDeskStation,
  buildQuarryStation,
  buildArchiveStation,
  buildParlorStation,
} from './world-stations';

export function mountUnifiedWorld({
  scrollPort,
  canvas,
  fogCanvas,
  boltCanvas,
  mirrorFxCanvas,
  mirrorOverlay,
  mirrorTextPlane,
  mirrorMaskedWrap,
  mirrorForm,
  mirrorInput,
  mirrorSubmit,
  callbacks,
}) {
  resetLayer0State();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  // Adaptive Safari-friendly pixel ratio cap (crisp text + huge fragment speedup on Retina!)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0a0c12');
  scene.fog = new THREE.FogExp2('#0a0c12', 0.028);

  // Far clip 260m comfortably encompasses our 170m GLSL nocturnal Backlund sky dome!
  const camera = new THREE.PerspectiveCamera(36, 1, 0.2, 260);

  const envRT = buildMysticEnvironment(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.48;

  // STRICT 4-LIGHT GPU RIG (1 Ambient + 1 Directional + 2 roving PointLights -> 4-6x faster Safari Metal shaders!)
  const ambientLight = new THREE.AmbientLight(0xd7cab6, 0.44);
  scene.add(ambientLight);

  const sunRake = new THREE.DirectionalLight(0xffebd0, 1.25);
  sunRake.position.set(-4.5, 6.2, 5.0);
  scene.add(sunRake);
  scene.add(sunRake.target);

  const rovingKey = new THREE.PointLight(0xffe6ba, 32.0, 28, 1.45);
  rovingKey.position.set(1.8, 22.0, 4.2);
  scene.add(rovingKey);

  const rovingRim = new THREE.PointLight(0x9fb2cc, 12.0, 28, 1.5);
  rovingRim.position.set(-4.6, 23.0, 2.2);
  scene.add(rovingRim);

  const disposables = [];
  const cardSt = buildCardStation(disposables, reduceMotion);
  const front = cardSt.loadFront();
  const worldSky = buildWorldSky(disposables);
  scene.add(worldSky.root, cardSt.root);
  const stations = { card: cardSt };
  let frontReady = false, revealed = false, backReady = false, backLoading = false;

  // Real interactive spring-physics parting gray fog over Station 0 — thick billowing sides, razor-clear Tarot Card!
  const fogEngine = fogCanvas ? createSpringPuffFog(fogCanvas, reduceMotion) : null;
  const fogTuning = { outerFog: 2.72, cardFog: 0.38, nameFog: 0.12 };
  const fogLantern = { x: 0.5, y: 0.5, vx: 0, vy: 0, active: false };
  if (fogEngine) {
    fogEngine.setZones(
      { cx: 0.5, cy: 0.50, hw: 0.185, hh: 0.42 },
      { cx: 0.5, cy: 0.50, hw: 0.16, hh: 0.16 }
    );
  }

  // Shader compilation doesn't upload textures. Spread the first uploads over
  // earlier frames so looking down the shaft or opening the doors doesn't
  // synchronously transfer a whole room of maps in one draw.
  const pendingMaps = [];
  const pendingRooms = [];
  function queueRoomMaps(groups) {
    const maps = new Set();
    for (const group of groups) {
      group.traverse(object => {
        if (!object.material) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (value?.isTexture && value.image && !value.isRenderTargetTexture) maps.add(value);
          }
        }
      });
    }
    pendingMaps.push(...maps);
  }

  front.then(() => {
    if (disposed) return;
    frontReady = true;
  }, error => {
    if (disposed) return;
    console.error('Unable to load card artwork', error);
    callbacks.onUnavailable?.();
  });

  async function prepareBack() {
    if (backReady || backLoading || !frontReady) return;
    backLoading = true;
    try {
      await cardSt.loadBack(renderer);
      if (disposed) return;
      backReady = true;
      if (reduceMotion) spin.card.angle = spin.card.target;
    } catch (error) {
      // Keep the front usable. A subsequent turn retries the reverse.
      spin.card.target = 0;
      console.warn('Unable to load reverse artwork', error);
    } finally {
      backLoading = false;
    }
  }

  // Prepare the study while the front engraving is running in the worker.
  // Later rooms are expensive, even when invisible. Only build them on a
  // journey beyond the desk, ahead of the window, shaft and bookcase.
  const builders = [
    { key: 'arch', neededAt: 0, build: () => buildWorldArchitecture(renderer, disposables) },
    { key: 'desk', neededAt: 0, build: () => buildDeskStation(renderer, disposables) },
    { key: 'quarry', neededAt: .35, build: () => buildQuarryStation(renderer, disposables) },
    { key: 'archive', neededAt: .55, build: () => buildArchiveStation(renderer, disposables) },
    { key: 'parlor', neededAt: .78, build: () => buildParlorStation(renderer, disposables, reduceMotion) },
  ];
  const roomLoads = new AbortController();
  function prepareRoom() {
    const { key, build } = builders.shift();
    const room = build();
    stations[key] = room;
    scene.add(room.root);
    const signal = roomLoads.signal;
    if (key === 'arch') {
      room.loadStudyWindow(signal).catch(error => {
        if (!disposed) console.warn('Unable to load study window', error);
      });
      return;
    }
    if (key === 'desk') {
      // Start linking while the card worker is busy.
      renderer.compile(room.root, camera, scene);
      renderer.compile(stations.arch.studyGrp, camera, scene);
      return;
    }
    if (key === 'quarry') {
      const { arch } = stations;
      arch.loadPortals(signal).then(() => {
        if (!disposed) queueRoomMaps(arch.root.children.filter(group => group !== arch.studyGrp));
      }).catch(error => {
        if (!disposed) console.warn('Unable to load portal artwork', error);
      });
    }
    // Build fallback meshes only on failure, never while real art is in flight.
    room.loadArt(signal).catch(error => {
      if (!disposed) console.warn('Unable to load room artwork', error);
    }).then(() => {
      if (disposed) return;
      room.ensureVisibleArt();
      queueRoomMaps([room.root]);
      pendingRooms.push(room.root);
    });
  }

  const screenBolt = boltCanvas ? createScreenBoltEngine(boltCanvas, reduceMotion) : { strikeFrom() {}, strikeLeodero() {}, render() {} };
  const mirrorFx = mirrorFxCanvas
    ? createMirrorFxEngine(mirrorFxCanvas, mirrorMaskedWrap, mirrorForm, mirrorInput, mirrorSubmit, reduceMotion)
    : { trigger() {}, triggerMushrooms() {}, render() {}, isActive: () => false };

  let targetU = 0;
  let smoothU = 0;
  let flight = null;
  let readAllDiary = reduceMotion;
  let diaryPlayback = null;
  let activeStation = 'card';
  let hoveredToolId = null;
  let hoveredTyrant = false;
  let selectedToolId = null;
  let rayHoveredArtifactIdx = -1;
  let hudHoveredArtifactIdx = -1;
  let lastProjectHover = -1;
  let activeModalIdx = -1;
  let parlorSpinAccum = 0;
  let parlorNauseaTime = 0;
  let parlorNauseaCooldownAt = 0;
  let parlorNauseaClearTimer = 0;

  const spin = {
    card: { angle: 0, target: 0, vel: 0, pitchOffset: 0, lift: 0 },
    quarry: { angle: 0, target: 0, vel: 0, pitchOffset: 0, lift: 0 },
    archive: { angle: 0, target: 0, vel: 0, pitchOffset: 0, lift: 0 },
    parlor: { angle: 0, target: 0, vel: 0, pitchOffset: 0, lift: 0 },
  };
  let drag = {
    active: false,
    pending: false,
    station: null,
    pid: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastMoveTime: 0,
    moved: 0,
    angularVel: 0,
    downIdx: -1,
    downQuarryZone: null,
  };
  const pointer = { nx: 0.5, ny: 0.5, sx: 0.5, sy: 0.5, prevPx: -1, prevPy: -1 };
  let mirrorShiver = 0;
  let monocleActive = false;
  let monocleT = 0;
  let monocleTimer = 0;
  let stormPulse = 0;
  let quarryTremble = 0;
  const sessionApiCache = new Map();
  let lastApiCallAt = 0;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const projVec = new THREE.Vector3();
  const sapphire = new THREE.Color(0x5292ff);
  const velvetDarkCol = new THREE.Color('#0b0807');
  const windowLamp = new THREE.Vector3(5.1, 3.9, -1.25);
  const windowMoon = new THREE.Vector3(11.2, 4.6, -4.9);
  const lamplight = new THREE.Color('#ffd29a');
  const moonlight = new THREE.Color('#adc9eb');

  let baseFov = 36;
  let parlorFov = 36;
  let mirrorFormDrop = 0;
  let lastAppliedFov = 36;

  const viewport = window.visualViewport;
  function syncZoom() {
    // Let native pinch and pan inspect the current chapter without scrolling through it.
    scrollPort.classList.toggle('zoomed', (viewport?.scale ?? 1) > 1.001);
  }
  syncZoom();
  viewport?.addEventListener('resize', syncZoom);

  const scrollRange = () => Math.max(1, scrollPort.scrollHeight - scrollPort.clientHeight);
  let range = scrollRange();
  function resize() {
    // Page zoom changes the CSS height of the track. Keep the chapter fraction.
    const nextRange = scrollRange();
    if (nextRange !== range) {
      range = nextRange;
      scrollPort.scrollTop = targetU * range;
    }
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Frame the central props by height. The offset mirror also needs space
    // for the contact column, so keep at least 8.6 world units across its plane.
    baseFov = w / h < 1.35 ? Math.min(52, 36 + (1.35 - w / h) * 18) : 36;
    parlorFov = Math.max(baseFov, THREE.MathUtils.radToDeg(2 * Math.atan(.5 / camera.aspect)));
    const parlorHeight = 2 * 8.6 * Math.tan(THREE.MathUtils.degToRad(parlorFov / 2));
    mirrorFormDrop = h * 2.25 / parlorHeight + 58;
    camera.fov = baseFov;
    lastAppliedFov = baseFov;
    camera.updateProjectionMatrix();
    if (fogEngine) fogEngine.rebuild(w, h);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  function updateScrollTarget() {
    if (activeModalIdx >= 0) return;
    if (scrollRange() !== range) return; // Resize may clamp scrollTop before the resize event.
    const position = clamp(scrollPort.scrollTop / range, 0, 1);
    // Native scroll positions round to device pixels. Only user movement cancels travel.
    if (flight && Math.abs(position - targetU) * range <= 1) return;
    if (diaryPlayback && Math.abs(position - targetU) * range > 1) diaryPlayback.playing = false;
    flight = null;
    targetU = position;
  }
  updateScrollTarget();
  scrollPort.addEventListener('scroll', updateScrollTarget, { passive: true });

  function pickActiveStation(clientX, clientY) {
    ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const targets = stations[activeStation]?.getHitTargets();
    return targets && targets.length ? raycaster.intersectObjects(targets, false) : [];
  }

  function findQuarryHitZone(uv) {
    if (!uv || Math.cos(spin.quarry.angle) <= 0.35) return null;
    const zones = stations.quarry.getHitZones();
    for (let i = 0; i < zones.length; i++) {
      const hz = zones[i];
      if (uv.x >= hz.uMin && uv.x <= hz.uMax && uv.y >= hz.vMin && uv.y <= hz.vMax) {
        return hz;
      }
    }
    return null;
  }

  let cursorMode;
  function setCanvasCursor(mode) {
    if (cursorMode === mode) return;
    cursorMode = mode;
    canvas.classList.toggle('can-grab', mode === 'grab');
    canvas.classList.toggle('can-click', mode === 'click');
    canvas.classList.toggle('can-inspect', mode === 'inspect');
    canvas.classList.toggle('is-grabbing', mode === 'grabbing');
    if (mode === 'click' || mode === 'inspect') {
      document.body.style.cursor = 'pointer';
      document.body.dataset.cursor = 'interactive';
    } else if (mode === 'grab') {
      document.body.style.cursor = 'grab';
      delete document.body.dataset.cursor;
    } else if (mode === 'grabbing') {
      document.body.style.cursor = 'grabbing';
      delete document.body.dataset.cursor;
    } else {
      document.body.style.cursor = '';
      delete document.body.dataset.cursor;
    }
  }

  function onPointerDown(e) {
    if (e.target !== canvas && e.target !== fogCanvas) return;
    if (activeStation === 'card') prepareBack();
    if (activeStation === 'desk') {
      const hits = pickActiveStation(e.clientX, e.clientY);
      if (hits.length && hits[0].uv) {
        const u = hits[0].uv.x, v = 1 - hits[0].uv.y;
        if (stations.desk.isEmperorUV(u, v) && stations.desk.triggerBlackEmperor(performance.now() * 0.001)) {
          soundscape.playMirrorChime(true);
        }
      }
      return;
    }
    if (!spin[activeStation]) return;
    const hits = pickActiveStation(e.clientX, e.clientY);
    if (!hits.length) return;
    drag.pending = true;
    drag.active = false;
    drag.station = activeStation;
    drag.pid = e.pointerId;
    drag.startX = drag.lastX = e.clientX;
    drag.startY = drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.moved = 0;
    drag.angularVel = 0;
    drag.downIdx = typeof hits[0].object.userData.artifactIdx === 'number' ? hits[0].object.userData.artifactIdx : -1;
    drag.downQuarryZone = activeStation === 'quarry' ? findQuarryHitZone(hits[0].uv) : null;
    if (activeStation === 'card' || activeStation === 'archive' || activeStation === 'quarry' || activeStation === 'parlor') {
      spin[activeStation].vel = 0;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  }

  function onPointerMove(e) {
    if (activeModalIdx >= 0) return;
    const vx = pointer.prevPx >= 0 ? e.clientX - pointer.prevPx : 0;
    const vy = pointer.prevPy >= 0 ? e.clientY - pointer.prevPy : 0;
    pointer.prevPx = e.clientX;
    pointer.prevPy = e.clientY;
    const iw = Math.max(1, window.innerWidth);
    const ih = Math.max(1, window.innerHeight);
    pointer.nx = clamp(e.clientX / iw, 0, 1);
    pointer.ny = clamp(e.clientY / ih, 0, 1);

    fogLantern.x = pointer.nx;
    fogLantern.y = pointer.ny;
    fogLantern.vx = vx;
    fogLantern.vy = vy;
    fogLantern.active = true;
    if (fogEngine) fogEngine.setLantern(e.clientX, e.clientY, !(drag.active && drag.station === 'card'));

    if ((drag.pending || drag.active) && drag.station) {
      const dxFromStart = e.clientX - drag.startX;
      const dyFromStart = e.clientY - drag.startY;
      drag.moved = Math.hypot(dxFromStart, dyFromStart);

      if (drag.pending && drag.moved >= 4) {
        drag.pending = false;
        drag.active = true;
        rayHoveredArtifactIdx = -1;
        setCanvasCursor('grabbing');
      }

      if (drag.active) {
        const now = performance.now();
        const dtDrag = Math.max((now - drag.lastMoveTime) * 0.001, 0.004);
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.lastMoveTime = now;

        if (drag.station === 'card') {
          const turnSpan = Math.max(iw * 0.34, 180);
          const dAngle = (dx / turnSpan) * Math.PI;
          spin.card.angle += dAngle;
          if (!backReady) spin.card.angle = clamp(spin.card.angle, -1.05, 1.05);
          spin.card.target = spin.card.angle;
          const instVel = clamp(dAngle / dtDrag, -18, 18);
          drag.angularVel = lerp(drag.angularVel, instVel, 0.38);
          spin.card.pitchOffset = clamp(spin.card.pitchOffset + dy * 0.0032, -0.38, 0.38);
        } else if (drag.station === 'archive') {
          const turnSpan = Math.max(iw * 0.36, 200);
          const dAngle = (dx / turnSpan) * Math.PI;
          spin.archive.angle += dAngle;
          spin.archive.target = spin.archive.angle;
          const instVel = clamp(dAngle / dtDrag, -18, 18);
          drag.angularVel = lerp(drag.angularVel, instVel, 0.38);
          spin.archive.pitchOffset = clamp(spin.archive.pitchOffset + dy * 0.003, -0.34, 0.34);
        } else if (drag.station === 'quarry') {
          // Exact Classical mount-stack.js grab-and-turn sensitivity + flick momentum + vertical pitch!
          const turnSpan = Math.max(iw * 0.44, 240);
          const dAngle = (dx / turnSpan) * Math.PI;
          spin.quarry.angle += dAngle;
          spin.quarry.target = spin.quarry.angle;
          const instVel = clamp(dAngle / dtDrag, -14, 14);
          drag.angularVel = lerp(drag.angularVel, instVel, 0.30);
          spin.quarry.pitchOffset = clamp(spin.quarry.pitchOffset + dy * 0.0024, -0.28, 0.28);
        } else if (drag.station === 'parlor') {
          // Matching Projects-folio spring drag + vertical pitch tilt (keeps nausea spin Easter egg!)
          const turnSpan = Math.max(iw * 0.36, 200);
          const dAngle = (dx / turnSpan) * Math.PI;
          spin.parlor.angle += dAngle;
          spin.parlor.target = spin.parlor.angle;
          const instVel = clamp(dAngle / dtDrag, -18, 18);
          drag.angularVel = lerp(drag.angularVel, instVel, 0.38);
          spin.parlor.pitchOffset = clamp(spin.parlor.pitchOffset + dy * 0.003, -0.32, 0.32);
          parlorSpinAccum += Math.abs(dAngle);
        }
      }
      return;
    }

    if (activeStation === 'card') {
      const hits = pickActiveStation(e.clientX, e.clientY);
      // Engraving the reverse competes with the reveal. Start on approach,
      // with pointer-down as the fallback for touch and stationary clicks.
      if (hits.length && revealed && !backReady && !backLoading) prepareBack();
      setCanvasCursor(hits.length ? 'grab' : '');
    } else if (activeStation === 'desk') {
      const hits = pickActiveStation(e.clientX, e.clientY);
      let emp = false;
      if (hits.length && hits[0].uv) {
        emp = stations.desk.isEmperorUV(hits[0].uv.x, 1 - hits[0].uv.y);
      }
      stations.desk.setEmperorHover(emp);
      setCanvasCursor(emp ? 'click' : '');
    } else if (activeStation === 'archive') {
      const hits = e.target === canvas ? pickActiveStation(e.clientX, e.clientY) : [];
      if (!hits.length) {
        rayHoveredArtifactIdx = -1;
        setCanvasCursor('');
      } else {
        // Occluded by whichever leather cover faces the camera (works cleanly from both front AND back!)
        const topObj = hits[0].object;
        const nextIdx = typeof topObj.userData.artifactIdx === 'number' ? topObj.userData.artifactIdx : -1;
        rayHoveredArtifactIdx = nextIdx;
        setCanvasCursor(nextIdx >= 0 ? 'click' : 'grab');
      }
    } else if (activeStation === 'quarry') {
      const hits = e.target === canvas ? pickActiveStation(e.clientX, e.clientY) : [];
      if (!hits.length) {
        setCanvasCursor('');
        if (hoveredToolId || hoveredTyrant) {
          hoveredToolId = null;
          hoveredTyrant = false;
          if (callbacks.onToolHover) callbacks.onToolHover(selectedToolId, false);
        }
      } else {
        const zone = findQuarryHitZone(hits[0].uv);
        if (zone && zone.type === 'tool') {
          setCanvasCursor('inspect');
          if (hoveredToolId !== zone.tool.id || hoveredTyrant) {
            hoveredToolId = zone.tool.id;
            hoveredTyrant = false;
            if (callbacks.onToolHover) callbacks.onToolHover(hoveredToolId, false);
          }
        } else if (zone && zone.type === 'tyrant') {
          setCanvasCursor('inspect');
          if (!hoveredTyrant || hoveredToolId) {
            hoveredToolId = null;
            hoveredTyrant = true;
            if (callbacks.onToolHover) callbacks.onToolHover(null, true);
          }
        } else {
          setCanvasCursor('grab');
          if (hoveredToolId || hoveredTyrant) {
            hoveredToolId = null;
            hoveredTyrant = false;
            if (callbacks.onToolHover) callbacks.onToolHover(selectedToolId, false);
          }
        }
      }
    } else if (activeStation === 'parlor') {
      const hits = pickActiveStation(e.clientX, e.clientY);
      setCanvasCursor(hits.length ? 'grab' : '');
    } else {
      setCanvasCursor('');
    }
  }

  function flipCard() {
    if (drag.active || activeStation !== 'card') return;
    soundscape.playParchment();
    spin.card.target = Math.round(spin.card.target / Math.PI) * Math.PI + Math.PI;
    spin.card.vel = reduceMotion ? 0 : spin.card.vel + 2.2;
    if (reduceMotion && backReady) spin.card.angle = spin.card.target;
  }

  function onPointerUp(e) {
    if (!drag.pending && !drag.active) return;
    const wasClick = drag.moved < 8;
    const wasDragging = drag.active;
    const st = drag.station;
    const downIdx = drag.downIdx;
    const downQuarryZone = drag.downQuarryZone;
    const pid = drag.pid;
    const idleMs = performance.now() - drag.lastMoveTime;
    const releaseVel = idleMs > 95 ? 0 : drag.angularVel;

    drag.pending = false;
    drag.active = false;
    drag.station = null;
    drag.pid = null;
    drag.angularVel = 0;
    drag.downQuarryZone = null;
    setCanvasCursor('');
    if (pid != null) { try { canvas.releasePointerCapture(pid); } catch {} }

    if (wasClick) {
      if (st === 'card') {
        flipCard();
      } else if (st === 'archive' && downIdx >= 0) {
        soundscape.playParchment();
        if (callbacks.onOpenProject) callbacks.onOpenProject(downIdx);
      } else if (st === 'quarry' && downQuarryZone) {
        if (downQuarryZone.type === 'tool') {
          selectedToolId = selectedToolId === downQuarryZone.tool.id ? null : downQuarryZone.tool.id;
          if (callbacks.onToolHover) callbacks.onToolHover(hoveredToolId || selectedToolId, false);
        } else if (downQuarryZone.type === 'tyrant') {
          soundscape.playThunder(true);
          stormPulse = 1.0;
          quarryTremble = 1.0;
          stations.quarry.triggerStrikeDust?.();
          stations.arch.triggerCourtyardBolt(true);
        }
      }
    } else if (wasDragging && (st === 'card' || st === 'archive' || st === 'parlor')) {
      const projected = spin[st].angle + releaseVel * 0.16;
      spin[st].target = Math.round(projected / Math.PI) * Math.PI;
      spin[st].vel = releaseVel * 0.42;
    } else if (wasDragging && st === 'quarry') {
      const projected = spin.quarry.angle + releaseVel * 0.14;
      spin.quarry.target = Math.round(projected / Math.PI) * Math.PI;
      spin.quarry.vel = releaseVel * 0.34;
    }
    void e;
  }

  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  async function askMirror(rawQuestion) {
    const parlorSt = stations.parlor;
    const cleaned = rawQuestion.trim();
    if (!cleaned || !parlorSt) return;
    const layer0 = evaluateClientLayer0(cleaned, pointer.nx < 0.5 ? 'left' : 'right');
    if (layer0) { applyMirrorResponse(layer0); return; }

    const cacheKey = cleaned.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (sessionApiCache.has(cacheKey)) { applyMirrorResponse(sessionApiCache.get(cacheKey)); return; }

    const nowMs = Date.now();
    if (MIRROR_API_ENDPOINT && nowMs - lastApiCallAt >= 1200) {
      lastApiCallAt = nowMs;
      if (parlorSt.glassEngine.state.mood !== 'normal') parlorSt.glassEngine.state.mood = 'normal';
      parlorSt.glassEngine.state.divining = true;
      if (callbacks.onMirrorPending) callbacks.onMirrorPending(true);
      try {
        const res = await fetch(MIRROR_API_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: cleaned }) });
        if (res.ok) {
          const data = await res.json();
          sessionApiCache.set(cacheKey, data);
          parlorSt.glassEngine.state.divining = false;
          if (callbacks.onMirrorPending) callbacks.onMirrorPending(false);
          applyMirrorResponse(data);
          return;
        }
      } catch { /* fallback below */ } finally {
        parlorSt.glassEngine.state.divining = false;
        if (callbacks.onMirrorPending) callbacks.onMirrorPending(false);
      }
    }
    const local = evaluateLocalRAG(cleaned);
    sessionApiCache.set(cacheKey, local);
    applyMirrorResponse(local);
  }

  function applyMirrorResponse(res) {
    const parlorSt = stations.parlor;
    spin.parlor.target = Math.round(spin.parlor.angle / (Math.PI * 2)) * Math.PI * 2;
    clearTimeout(parlorNauseaClearTimer);
    parlorNauseaTime = 0;
    monocleActive = false;
    monocleTimer = 0;
    let tone = res.lore ? 'lore' : 'normal';
    let shift = 'none';

    if (res.effect === 'amon') {
      parlorSt.glassEngine.state.mood = 'amon';
      monocleActive = true;
      monocleTimer = 6.5;
      mirrorShiver = 1.1;
      tone = 'lore';
      shift = 'amon';
    } else if (res.effect === 'adam_1') {
      parlorSt.glassEngine.state.mood = 'adam_1';
      mirrorShiver = 0.85;
      tone = 'adam';
      shift = 'adam';
    } else if (res.effect === 'adam_2') {
      parlorSt.glassEngine.state.mood = 'adam_2';
      mirrorShiver = 1.1;
      tone = 'adam';
      shift = 'adam';
      if (callbacks.onMirrorEffect) callbacks.onMirrorEffect('adam_2');
    } else if (res.effect === 'adam_3') {
      parlorSt.glassEngine.state.mood = 'adam_3';
      mirrorShiver = 1.2;
      tone = 'adam';
      shift = 'none';
      if (callbacks.onMirrorEffect) callbacks.onMirrorEffect('adam_3');
    } else if (res.effect === 'evernight') {
      parlorSt.glassEngine.state.mood = 'dread';
      mirrorFx.trigger(() => {
        parlorSt.glassEngine.state.mood = 'normal';
        parlorSt.glassEngine.state.replyText = '...What were you asking? The mirror recalls nothing.';
        parlorSt.glassEngine.state.replyTone = 'lore';
        parlorSt.glassEngine.state.replyShift = 'none';
        if (callbacks.onMirrorReply) callbacks.onMirrorReply('...What were you asking? The mirror recalls nothing.', 'lore', 'none');
      });
      return;
    } else if (res.effect === 'frank') {
      parlorSt.glassEngine.state.mood = 'terrified';
      parlorSt.mushrooms3D.trigger();
      mirrorShiver = 2.4;
      tone = 'lore';
      parlorNauseaClearTimer = setTimeout(() => { if (parlorSt.glassEngine.state.mood === 'terrified') parlorSt.glassEngine.state.mood = 'normal'; }, 7400);
    } else if (res.effect === 'leodero') {
      parlorSt.glassEngine.state.mood = 'dread';
      soundscape.playThunder(true);
      screenBolt.strikeLeodero(window.innerWidth * 0.68, window.innerHeight * 0.44);
      mirrorShiver = 1.6;
      tone = 'lore';
    } else if (res.effect === 'zap_screen') {
      parlorSt.glassEngine.state.mood = 'dread';
      screenBolt.strikeFrom(window.innerWidth * 0.68, window.innerHeight * 0.46);
      mirrorShiver = 0.8;
      tone = 'lore';
    } else if (res.effect === 'shiver') {
      parlorSt.glassEngine.state.mood = 'dread';
      mirrorShiver = 0.9;
      tone = 'lore';
    } else if (res.effect === 'klein' || res.effect === 'identity') {
      parlorSt.glassEngine.state.mood = 'golden';
      tone = 'golden';
    } else {
      parlorSt.glassEngine.state.mood = 'normal';
    }
    parlorSt.glassEngine.state.replyText = res.reply;
    parlorSt.glassEngine.state.replyTone = tone;
    parlorSt.glassEngine.state.replyShift = shift;
    if (callbacks.onMirrorReply) callbacks.onMirrorReply(res.reply, tone, shift);
  }

  let rafId = 0, disposed = false, prevNow = performance.now();
  let lastBroadcastStation = '', lastBroadcastProg = -1, lastMirrorTick = 0, lastFogTick = 0;
  let lastOverlayX = -9999, lastOverlayY = -9999, lastOverlayOp = -1;
  let studyPrimed = false, firstDraw = true;
  let frameCount = 0, frameSumMs = 0, avgFrameMs = 16.6;

  function animate(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    // The opaque paper and blurred backdrop cover the archive. Keep the last
    // WebGL frame while the reader scrolls through a dossier or runs its demo.
    if (document.hidden || activeModalIdx >= 0) { prevNow = now; return; }

    const rawDtMs = now - prevNow;
    prevNow = now;
    const dt = clamp(rawDtMs * 0.001, 0.001, 0.05);
    frameSumMs += rawDtMs;
    frameCount += 1;
    if (frameCount >= 20) {
      avgFrameMs = frameSumMs / frameCount;
      frameSumMs = 0; frameCount = 0;
      window.__worldPerf = { avgFrameMs: Number(avgFrameMs.toFixed(2)), fps: Math.round(1000 / Math.max(avgFrameMs, 1)), station: activeStation };
    }

    const t = now * 0.001;
    const ease = reduceMotion ? 1 : 1 - Math.exp(-dt * 6.5);
    if (flight) {
      const progress = clamp((now - flight.start) / flight.duration, 0, 1);
      smoothU = lerp(flight.from, targetU, progress * progress * (3 - 2 * progress));
      if (progress >= 1) flight = null;
    } else {
      smoothU += (targetU - smoothU) * ease;
    }
    // Keep the original 60 Hz tilt response even when frames arrive less often.
    const pointerEase = 1 - Math.pow(0.92, dt * 60);
    pointer.sx += (pointer.nx - pointer.sx) * pointerEase;
    pointer.sy += (pointer.ny - pointer.sy) * pointerEase;

    if (!stations.desk) {
      prepareRoom();
      return;
    }
    if (!frontReady) return;
    if (!studyPrimed) {
      // Linking alone leaves the first draw and buffer uploads on the
      // camera flight. Prime both views behind the still-opaque mist.
      const viewport = renderer.getViewport(new THREE.Vector4());
      renderer.setViewport(0, 0, 2, 2);
      stations.desk.update(t, dt, 0);
      for (const position of [.134, STATIONS[1].dwellCenter]) {
        const view = sampleWorldAt(position);
        camera.position.copy(view.position);
        camera.lookAt(view.lookAt);
        stations.arch.update(t, 0, camera.position);
        renderer.render(scene, camera);
      }
      renderer.setViewport(viewport);
      studyPrimed = true;
      return;
    }
    const destination = Math.max(smoothU, targetU);
    while (builders.length && destination > builders[0].neededAt) prepareRoom();
    const { arch, desk: deskSt, quarry: quarrySt, archive: archiveSt, parlor: parlorSt } = stations;
    const sample = sampleWorldAt(smoothU);
    if (activeStation === 'archive' && sample.activeStation !== 'archive') {
      rayHoveredArtifactIdx = hudHoveredArtifactIdx = -1;
    }
    activeStation = sample.activeStation;

    // Text is painted into the scene. Keep it at display density while reading,
    // with a pixel budget for large external displays. Travel uses the lighter buffer.
    const reading = !flight && sample.isDwelling && activeStation !== 'card';
    const density = Math.min(window.devicePixelRatio || 1, reading ? 2 : 1.25);
    const ratio = Math.min(density, Math.max(1, Math.sqrt(5_500_000 / (innerWidth * innerHeight))));
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);

    const amp = reduceMotion ? 0 : sample.isDwelling ? 1 : 0.30;
    // ZERO wobble on the Study Desk so handwritten diary prose is 100% rock-steady while reading!
    const swayScale = activeStation === 'desk' ? 0.0 : activeStation === 'card' ? 0.10 : 0.70;
    camera.position.set(
      sample.position.x + (pointer.sx - 0.5) * 0.40 * amp * swayScale,
      sample.position.y + (0.5 - pointer.sy) * 0.24 * amp * swayScale,
      sample.position.z
    );
    camera.lookAt(sample.lookAt);

    // Smooth cinematic FOV rush during Steadicam flights (gives tactile speed & world presence!)
    const framing = lerp(baseFov, parlorFov, smoothstep(.865, .92, smoothU));
    const targetFov = framing + (reduceMotion ? 0 : sample.fovDelta);
    if (Math.abs(targetFov - lastAppliedFov) > 0.04) {
      lastAppliedFov = targetFov;
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    // Subtle physical first-person banking when turning out the Study Window or sweeping past the Folio!
    if (!reduceMotion) {
      const winTurn = Math.sin(clamp((smoothU - 0.36) / 0.14, 0, 1) * Math.PI);
      const bookTurn = Math.sin(clamp((smoothU - 0.80) / 0.11, 0, 1) * Math.PI);
      camera.rotateZ((winTurn * -0.026) + (bookTurn * 0.024));
    }

    // Classic-style velvet #0b0807 obsidian chiaroscuro dip between Card sinking (0.056..0.124) and Desk rising (0.124..0.190)!
    const cardSinkP = smoothstep(0.056, 0.124, smoothU);
    const cardDarkFade = smoothU < 0.124 ? (1 - smoothstep(0.072, 0.120, smoothU)) : 1.0;
    const deskLightBloom = smoothU >= 0.124 && smoothU < 0.192 ? smoothstep(0.126, 0.180, smoothU) : 1.0;
    const handoffLightMult = smoothU < 0.124 ? cardDarkFade : deskLightBloom;
    const velvetPin = smoothstep(0.075, 0.118, smoothU) * (1 - smoothstep(0.132, 0.178, smoothU));

    scene.fog.color.copy(sample.fogColor).lerp(velvetDarkCol, velvetPin);
    scene.fog.density = sample.fogDensity + velvetPin * 0.065;
    scene.background.copy(scene.fog.color);
    ambientLight.color.copy(sample.ambientColor);
    ambientLight.intensity = sample.ambientInt * lerp(0.06, 1.0, handoffLightMult);

    // Deep obsidian-and-gold chiaroscuro studio contrast on the Hero Card (low IBL fill + raking point key!)
    const cardW = sample.stationWeights.card;
    scene.environmentIntensity = lerp(1.48, 0.96, cardW) * lerp(0.04, 1.0, handoffLightMult);
    sunRake.intensity = lerp(1.25, 0.04, cardW) * handoffLightMult;

    // Drive our strict 4-light GPU rig seamlessly across all 5 estate rooms & facing directions!
    sunRake.position.set(
      camera.position.x + sample.sunDir.x,
      camera.position.y + sample.sunDir.y,
      camera.position.z + sample.sunDir.z
    );
    sunRake.target.position.copy(sample.lookAt);
    sunRake.target.updateMatrixWorld();

    rovingKey.position.copy(sample.keyPos);
    rovingKey.color.copy(sample.keyColor);
    let keyFlickerMult = 1.0;
    // Black Emperor Easter Egg chills Study desk lighting into eerie sapphire-blue + organic lantern draft flicker!
    if (activeStation === 'desk') {
      if (deskSt.getCorruption() > 0.01) {
        rovingKey.color.lerp(sapphire, deskSt.getCorruption() * 0.85);
      }
      keyFlickerMult = lerp(0.84, 1.12, clamp((deskSt.getLanternFlicker() - 0.20) / 1.10, 0, 1));
    }
    rovingKey.intensity = sample.keyInt * handoffLightMult * keyFlickerMult;
    rovingRim.position.copy(sample.rimPos);
    rovingRim.color.copy(sample.rimColor);
    rovingRim.intensity = sample.rimInt * handoffLightMult;

    // Keep the warm key in the study as the camera approaches the window.
    // The cool rim picks up the outside bevels as each leaf swings past.
    const windowLight = smoothstep(.356, .39, smoothU) * (1 - smoothstep(.426, .464, smoothU));
    if (windowLight > 0) {
      rovingKey.position.lerp(windowLamp, windowLight);
      rovingKey.color.lerp(lamplight, windowLight);
      rovingKey.intensity = lerp(rovingKey.intensity, 17, windowLight);
      rovingRim.position.lerp(windowMoon, windowLight);
      rovingRim.color.lerp(moonlight, windowLight);
      rovingRim.intensity = lerp(rovingRim.intensity, 9, windowLight);
    }

    const boltFlash = arch?.getBoltFlash() ?? 0;
    worldSky.update(smoothU, t, camera.position, Math.max(stormPulse, boltFlash));
    arch?.update(t, dt, camera.position, sample.windowSwing, sample.vaultOpen, sample.bookcaseOpen, sample.fogRush);

    // All 4 inspectable stations (Card, Quarry, Archive, Parlor) use damped flick-momentum springs!

    // Exact 1:1 Classic / damped spring-inertia + lift + cursor-raking key light for THE FOOL card!
    const isDraggingCard = drag.active && drag.station === 'card';
    if (!isDraggingCard) {
      const force = (spin.card.target - spin.card.angle) * 68;
      spin.card.vel += (force - spin.card.vel * 13.5) * dt;
      spin.card.angle += spin.card.vel * dt;
      // Hold a queued turn near the edge until the reverse can actually draw.
      if (!backReady && Math.abs(spin.card.angle) > 1.05) {
        spin.card.angle = Math.sign(spin.card.angle) * 1.05;
        spin.card.vel = 0;
      }
      spin.card.pitchOffset *= Math.exp(-dt * 9.5);
    }
    const targetLift = isDraggingCard ? 0.38 : 0.0;
    spin.card.lift += (targetLift - spin.card.lift) * (1 - Math.exp(-dt * 12));

    const dCard = camera.position.distanceTo(WORLD_ANCHORS.card);
    cardSt.root.visible = dCard < 34 && smoothU < 0.124;
    if (cardSt.root.visible) {
      cardSt.tick(t, cardDarkFade);
      // Classic-inspired 3D descent: as you scroll down (u: 0.056 -> 0.124), THE FOOL tilts back & sinks smoothly downward into dark obsidian shadow!
      const zoomCalm = 1 - clamp((smoothU - 0.056) / 0.032, 0, 1);
      const sinkEase = cardSinkP * cardSinkP;
      cardSt.root.position.set(
        WORLD_ANCHORS.card.x,
        WORLD_ANCHORS.card.y - sinkEase * 3.9,
        WORLD_ANCHORS.card.z - cardSinkP * 1.45
      );

      const midFlipSin = Math.abs(Math.sin(spin.card.angle));
      cardSt.flipGroup.rotation.y = spin.card.angle;
      cardSt.flipGroup.position.z = (midFlipSin * 0.32 + spin.card.lift) * zoomCalm;

      const grabCalm = 1 - (spin.card.lift / 0.38) * 0.72;
      const hoverScale = (reduceMotion ? 0 : 1) * grabCalm * zoomCalm;

      cardSt.tiltGroup.position.y = Math.sin(t * 0.72) * 0.047 * hoverScale;
      cardSt.tiltGroup.rotation.set(
        ((pointer.sy - 0.5) * 0.52 + Math.cos(t * 0.34) * 0.022) * hoverScale + spin.card.pitchOffset * zoomCalm - cardSinkP * 0.72,
        ((pointer.sx - 0.5) * 0.76 + Math.sin(t * 0.42) * 0.042) * hoverScale,
        (-0.04 + Math.sin(t * 0.30) * 0.015) * hoverScale
      );

      // Dynamic cursor-raking gold relief key light on Act 0 just like Classic /!
      if (sample.stationWeights.card > 0.2 || smoothU < 0.124) {
        rovingKey.position.set(
          lerp(0.85, (pointer.sx - 0.5) * 7.8, zoomCalm),
          WORLD_ANCHORS.card.y + lerp(0.35, (0.5 - pointer.sy) * 6.4 + 0.5, zoomCalm),
          2.8
        );
      }
    }

    // Real interactive parting Gray Fog over Act 0 -> fades gracefully into velvet obsidian shadow as the Card sinks!
    if (fogEngine && fogCanvas) {
      const fogVis = clamp(1 - smoothstep(0.052, 0.114, smoothU), 0, 1);
      fogCanvas.style.opacity = fogVis.toFixed(3);
      if (fogVis > 0.01 && (now - lastFogTick >= 24)) {
        lastFogTick = now;
        fogEngine.render(t, fogTuning, clamp((smoothU - 0.04) / 0.09, 0, 0.65));
        if (cardSt.root.visible) cardSt.clearFaceFog(fogCanvas.getContext('2d'), camera);
      }
    }

    // The center of the study corresponds to half a page on the scroll
    // track. A button jump used to cram that entire half into the flight.
    // Start writing on arrival and let manual scrubbing take over in place.
    let diaryProgress = sample.diaryProgress;
    if (diaryPlayback) {
      if (diaryPlayback.playing && !flight && revealed) {
        diaryPlayback.progress = Math.min(1, diaryPlayback.progress + dt / 6);
      }
      const mid = diaryPlayback.progress;
      diaryProgress = diaryProgress < .5
        ? diaryProgress * 2 * mid
        : lerp(mid, 1, diaryProgress * 2 - 1);
      const study = STATIONS[1];
      if (!flight && (smoothU < study.dwellStart || smoothU > study.dwellEnd)) diaryPlayback = null;
    }
    if (readAllDiary) diaryProgress = 1;
    const dDesk = camera.position.distanceTo(WORLD_ANCHORS.desk);
    deskSt.root.visible = dDesk < 28 && camera.position.y < 28;
    if (deskSt.root.visible) {
      deskSt.update(t, dt, diaryProgress);
    } else if (cardSt.root.visible) {
      deskSt.preparePaper();
    }

    const dQuarry = camera.position.distanceTo(WORLD_ANCHORS.quarry);
    if (quarrySt) quarrySt.root.visible = smoothU > .35 && dQuarry < 42 && camera.position.y < 14 && camera.position.y > -20;
    if (quarrySt?.root.visible) {
      const isDraggingQuarry = drag.active && drag.station === 'quarry';
      if (!isDraggingQuarry) {
        const force = (spin.quarry.target - spin.quarry.angle) * 34;
        spin.quarry.vel += (force - spin.quarry.vel * 10.5) * dt;
        spin.quarry.angle += spin.quarry.vel * dt;
        spin.quarry.pitchOffset *= Math.exp(-dt * 7.5);
      }
      const targetQLift = isDraggingQuarry ? 0.18 : 0.0;
      spin.quarry.lift += (targetQLift - spin.quarry.lift) * (1 - Math.exp(-dt * 9.0));
      const midQSin = Math.abs(Math.sin(spin.quarry.angle));
      const qGrabCalm = 1 - (spin.quarry.lift / 0.18) * 0.72;
      const qAmp = reduceMotion ? 0 : 1;

      // Subtle weighted stone tremble + side-pebble shockwave rattle on Tyrant lightning strike
      if (quarryTremble > 0) {
        quarryTremble = Math.max(0, quarryTremble - dt * 1.48);
      }
      const trembleEnv = quarryTremble > 0 ? quarryTremble * quarryTremble * qAmp : 0;
      const trX = trembleEnv > 0 ? (Math.sin(t * 64.0) * 0.65 + Math.sin(t * 107.0) * 0.35) * 0.038 * trembleEnv : 0;
      const trY = trembleEnv > 0 ? (Math.cos(t * 73.0) * 0.65 + Math.sin(t * 119.0) * 0.35) * 0.026 * trembleEnv : 0;
      const trZ = trembleEnv > 0 ? Math.sin(t * 51.0) * 0.022 * trembleEnv : 0;
      const trRotX = trembleEnv > 0 ? Math.sin(t * 59.0) * 0.011 * trembleEnv : 0;
      const trRotZ = trembleEnv > 0 ? Math.cos(t * 67.0) * 0.013 * trembleEnv : 0;

      // Chanis Gate reveal: Monolith smoothly levitates upward as the subterranean stone vault opens beneath it!
      quarrySt.root.position.y = WORLD_ANCHORS.quarry.y + sample.vaultOpen * 6.4;
      quarrySt.turnGroup.position.set(trX, Math.sin(t * 0.55) * 0.025 * qAmp + trY, midQSin * 0.50 + spin.quarry.lift + trZ);
      quarrySt.turnGroup.rotation.set(
        ((pointer.sy - 0.5) * 0.10) * qAmp * qGrabCalm + spin.quarry.pitchOffset + trRotX,
        spin.quarry.angle + ((pointer.sx - 0.5) * 0.16) * qAmp * qGrabCalm,
        trRotZ
      );
      quarrySt.setActiveTool(hoveredToolId || selectedToolId, hoveredTyrant);
      stormPulse = Math.max(0, stormPulse - dt * 1.6);
      quarrySt.setStormPulse(stormPulse);
      quarrySt.updateAtmosphere(t, stormPulse, qAmp, quarryTremble, dt, sample.vaultOpen);
    }

    const dArchive = camera.position.distanceTo(WORLD_ANCHORS.archive);
    // Pre-warm Archive once vault doors start opening so the well dive never stalls at y = -6.0!
    if (archiveSt) archiveSt.root.visible = (sample.vaultOpen > 0.02 || (dArchive < 34 && camera.position.y < -5.2)) && camera.position.z > -21.5;
    if (archiveSt?.root.visible) {
      const isDraggingArchive = drag.active && drag.station === 'archive';
      if (!isDraggingArchive) {
        const force = (spin.archive.target - spin.archive.angle) * 62;
        spin.archive.vel += (force - spin.archive.vel * 12.8) * dt;
        spin.archive.angle += spin.archive.vel * dt;
        spin.archive.pitchOffset *= Math.exp(-dt * 9.0);
      }
      const targetArchiveLift = isDraggingArchive ? 0.10 : 0.0;
      spin.archive.lift += (targetArchiveLift - spin.archive.lift) * (1 - Math.exp(-dt * 12));
      const midArchSin = Math.abs(Math.sin(spin.archive.angle));
      const archGrabCalm = 1 - (spin.archive.lift / 0.10) * 0.72;
      const archAmp = reduceMotion ? 0 : 1;

      archiveSt.turnGroup.rotation.y = spin.archive.angle;
      archiveSt.turnGroup.position.z = spin.archive.lift * 0.35 - midArchSin * 0.55;
      archiveSt.tiltGroup.rotation.y = ((pointer.sx - 0.5) * 0.16) * archAmp * archGrabCalm;
      archiveSt.tiltGroup.rotation.x = ((pointer.sy - 0.5) * 0.09) * archAmp * archGrabCalm + spin.archive.pitchOffset;

      const effectiveHover = !isDraggingArchive
        ? (hudHoveredArtifactIdx >= 0 ? hudHoveredArtifactIdx : (rayHoveredArtifactIdx >= 0 ? rayHoveredArtifactIdx : activeModalIdx))
        : -1;
      if (lastProjectHover !== effectiveHover) {
        lastProjectHover = effectiveHover;
        callbacks.onProjectHover?.(effectiveHover);
      }
      archiveSt.update(dt, effectiveHover, spin.archive.angle);
    }

    const dParlor = camera.position.distanceTo(WORLD_ANCHORS.parlor);
    if (parlorSt) parlorSt.root.visible = dParlor < 36 && camera.position.y < -14 && (sample.bookcaseOpen > 0.02 || camera.position.z < -16);
    if (parlorSt?.root.visible) {
      const isDraggingParlor = drag.active && drag.station === 'parlor';
      if (!isDraggingParlor) {
        parlorSpinAccum = Math.max(0, parlorSpinAccum - dt * 1.9);
        const pForce = (spin.parlor.target - spin.parlor.angle) * 62;
        spin.parlor.vel += (pForce - spin.parlor.vel * 12.8) * dt;
        spin.parlor.angle += spin.parlor.vel * dt;
        spin.parlor.pitchOffset *= Math.exp(-dt * 9.0);
      }
      const targetParlorLift = isDraggingParlor ? 0.26 : 0.0;
      spin.parlor.lift += (targetParlorLift - spin.parlor.lift) * (1 - Math.exp(-dt * 12));
      const midPSin = Math.abs(Math.sin(spin.parlor.angle));
      const pGrabCalm = 1 - (spin.parlor.lift / 0.26) * 0.72;
      const pAmp = reduceMotion ? 0 : 1;

      if (parlorSpinAccum > 15.0 && t >= parlorNauseaCooldownAt && !mirrorFx.isActive()) {
        parlorSpinAccum = 0;
        parlorNauseaCooldownAt = t + 5.0;
        parlorNauseaTime = 4.6;
        monocleActive = false;
        monocleTimer = 0;
        clearTimeout(parlorNauseaClearTimer);
        spin.parlor.target = Math.round(spin.parlor.angle / (Math.PI * 2)) * Math.PI * 2;
        parlorSt.glassEngine.state.mood = 'nauseous';
        parlorNauseaClearTimer = setTimeout(() => {
          if (parlorSt.glassEngine.state.mood === 'nauseous') parlorSt.glassEngine.state.mood = 'normal';
        }, 4600);
      }

      parlorSt.turnGroup.rotation.y = spin.parlor.angle;
      parlorSt.turnGroup.position.z = spin.parlor.lift + midPSin * 0.48;
      let sx = 0, sy = 0, szRot = 0;
      if (mirrorShiver > 0) {
        mirrorShiver = Math.max(0, mirrorShiver - dt);
        sx = Math.sin(t * 58) * 0.048 * Math.min(1, mirrorShiver);
        sy = Math.cos(t * 49) * 0.03 * Math.min(1, mirrorShiver);
        szRot = Math.sin(t * 48) * 0.022 * Math.min(1, mirrorShiver);
      }
      let sickRoll = 0, sickPitch = 0, sickY = 0;
      if (parlorNauseaTime > 0) {
        parlorNauseaTime = Math.max(0, parlorNauseaTime - dt);
        const nFade = clamp(parlorNauseaTime / 1.2, 0, 1);
        sickRoll = Math.sin(t * 4.2) * 0.075 * nFade;
        sickPitch = Math.cos(t * 3.1) * 0.055 * nFade;
        sickY = Math.sin(t * 5.4) * 0.036 * nFade;
      }
      parlorSt.tiltGroup.position.set(sx, sy + sickY, 0);
      parlorSt.tiltGroup.rotation.set(
        ((pointer.sy - 0.5) * 0.09) * pAmp * pGrabCalm + spin.parlor.pitchOffset + sickPitch,
        ((pointer.sx - 0.5) * 0.16) * pAmp * pGrabCalm,
        szRot + sickRoll
      );

      // True 3D PBR-textured Frank Lee botanical mushrooms sprouting around the ornate mirror frame!
      parlorSt.mushrooms3D.update(t, dt);

      // Exact Classic / 3-Phase Collision-Free 3D Amon Monocle Swing + Hinged Backplate Chain Clasp!
      const frontFaceCos = Math.cos(spin.parlor.angle);
      if (monocleActive && !(drag.active && drag.station === 'parlor') && frontFaceCos > 0.85) {
        monocleTimer = Math.max(0, monocleTimer - dt);
        if (monocleTimer <= 0) {
          monocleActive = false;
          parlorSt.glassEngine.state.replyShift = 'none';
          if (callbacks.onMirrorEffect) callbacks.onMirrorEffect('clear_shift');
        }
      }
      monocleT = clamp(monocleT + (monocleActive ? 0.88 : -1.05) * dt, 0, 1);
      parlorSt.monocle3D.visible = monocleT > 0.004;
      if (parlorSt.monocle3D.visible) {
        const mt = monocleT;
        let mx, my, mz, mRotY, mRotX, mRotZ;
        if (mt < 0.34) {
          const uM = smoothstep(0, 0.34, mt);
          mx = lerp(0.85, 1.92, uM); my = lerp(0.72, 0.82, uM); mz = -0.44;
          mRotY = -1.52; mRotX = 0.04; mRotZ = -0.10;
        } else if (mt < 0.64) {
          const uM = smoothstep(0.34, 0.64, mt);
          mx = 1.92 + Math.sin(uM * Math.PI) * 0.12; my = lerp(0.82, 0.86, uM); mz = lerp(-0.44, 0.36, uM);
          mRotY = lerp(-1.52, -1.05, uM); mRotX = Math.sin(uM * Math.PI) * 0.14; mRotZ = lerp(-0.10, -0.05, uM);
        } else {
          const uM = smoothstep(0.64, 1.00, mt);
          mx = lerp(1.92, 0.44, uM); my = lerp(0.86, 0.80, uM); mz = lerp(0.36, 0.128, uM);
          mRotY = lerp(-1.05, -0.04, uM); mRotX = lerp(0.06, 0.02, uM); mRotZ = lerp(-0.05, -0.02, uM);
        }
        const wrapLatch = smoothstep(0.74, 0.98, mt);
        if (parlorSt.backWrapHinge) {
          parlorSt.backWrapHinge.visible = mt > 0.68;
          parlorSt.backWrapHinge.rotation.y = lerp(1.35, 0.0, wrapLatch);
          parlorSt.backWrapHinge.scale.setScalar(lerp(0.55, 1.0, wrapLatch));
        }
        const settled = smoothstep(0.94, 1.0, mt);
        parlorSt.monocle3D.position.set(mx, my + Math.sin(t * 2.0) * 0.005 * settled, mz);
        parlorSt.monocle3D.rotation.set(mRotX + Math.sin(t * 1.5) * 0.014 * settled, mRotY, mRotZ);
        parlorSt.monocle3D.scale.setScalar(lerp(0.86, 0.94, mt));
      }

      const mirrorMood = parlorSt.glassEngine.state.mood;
      const mirrorDivining = parlorSt.glassEngine.state.divining || parlorSt.glassEngine.state.diviningFade > 0.02;
      const mirrorInterval = (mirrorDivining || mirrorMood === 'nauseous' || mirrorMood === 'adam_1' || mirrorMood === 'adam_2') ? 30 : 55;
      if (now - lastMirrorTick > mirrorInterval) {
        const mDt = Math.min(0.1, (now - lastMirrorTick) * 0.001);
        lastMirrorTick = now;
        parlorSt.glassEngine.state.cursorNx = pointer.nx;
        parlorSt.glassEngine.state.cursorNy = pointer.ny;
        parlorSt.glassEngine.state.mirrorYaw = spin.parlor.angle;
        parlorSt.glassEngine.state.replyErasing = mirrorFx.isActive();
        parlorSt.glassEngine.update(t, mDt);
      }
      // Keep the 3D GLSL liquid-mercury ripple silky 60fps during waiting (3 float uniforms, hidden when idle!)
      if (typeof parlorSt.glassEngine.syncDiviningOverlay === 'function') {
        parlorSt.glassEngine.syncDiviningOverlay(t);
      }
      if (typeof parlorSt.updateLighting === 'function') {
        parlorSt.updateLighting(t, pointer.nx, pointer.ny, spin.parlor.angle);
      }

      if (mirrorOverlay) {
        parlorSt.textAnchor.updateWorldMatrix(true, false);
        parlorSt.textAnchor.getWorldPosition(projVec);
        projVec.project(camera);
        const mx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
        const my = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
        const op = sample.stationWeights.parlor;
        if (Math.abs(mx - lastOverlayX) > 0.25 || Math.abs(my - lastOverlayY) > 0.25) {
          lastOverlayX = mx;
          lastOverlayY = my;
          mirrorOverlay.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0) translate(-50%, -50%)`;
          if (mirrorForm) {
            const bottom = Math.min(my + mirrorFormDrop, window.innerHeight - 16);
            mirrorForm.style.transform = `translate3d(${mx.toFixed(1)}px, ${bottom.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
        if (Math.abs(op - lastOverlayOp) > 0.004) {
          lastOverlayOp = op;
          mirrorOverlay.style.opacity = op.toFixed(3);
        }
      }
    } else if (mirrorOverlay && lastOverlayOp !== 0) {
      lastOverlayOp = 0;
      mirrorOverlay.style.opacity = '0';
    }

    renderer.render(scene, camera);
    // Let the first WebGL frame reach the compositor behind the mist.
    if (firstDraw) {
      firstDraw = false;
    } else if (!revealed) {
      revealed = true;
      callbacks.onReady?.();
    }
    // Leave the remaining chapters alone during the reveal and the diary.
    const warmingPaused = smoothU <= .35 || drag.active;
    if (!warmingPaused && pendingRooms.length) {
      const room = pendingRooms.shift();
      // Start compilation without compileAsync's readiness timer, which
      // can outlive the renderer on hot reload or a switch to mobile.
      try { renderer.compile(room, camera, scene); } catch { /* retry on first draw */ }
    } else if (!warmingPaused && pendingMaps.length) {
      // Uploads can be asynchronous. Bound the pixel count as well as CPU
      // time so a fast driver can't enqueue dozens of large maps at once.
      const start = performance.now();
      let pixels = 0;
      do {
        const map = pendingMaps.shift();
        renderer.initTexture(map);
        pixels += map.image.width * map.image.height;
      } while (pendingMaps.length && pixels < 1_000_000 && performance.now() - start < 2);
    }
    screenBolt.render(t, dt);
    mirrorFx.render(t);

    const roundedProg = Math.round(smoothU * 200);
    if (sample.activeStation !== lastBroadcastStation || roundedProg !== lastBroadcastProg) {
      lastBroadcastStation = sample.activeStation;
      lastBroadcastProg = roundedProg;
      if (callbacks.onState) {
        callbacks.onState({ activeStation: sample.activeStation, weights: sample.stationWeights, u: smoothU, diaryProgress });
      }
    }
  }

  rafId = requestAnimationFrame(animate);

  return {
    jumpToStation(id, instant = false) {
      const st = STATIONS.find((s) => s.id === id);
      if (!st) return;
      // One clock for chapter travel. Native smooth scroll plus camera damping
      // previously left the camera chasing a moving scroll target.
      range = scrollRange();
      targetU = st.dwellCenter;
      if (id === 'desk' && !reduceMotion && !readAllDiary) {
        const progress = smoothU < st.dwellStart ? 0 : smoothU > st.dwellEnd ? 1
          : diaryPlayback?.progress ?? (smoothU - st.dwellStart) / (st.dwellEnd - st.dwellStart);
        diaryPlayback = { progress, playing: true };
      } else if (diaryPlayback) {
        diaryPlayback.playing = false;
      }
      const distance = Math.abs(smoothU - targetU);
      flight = instant || reduceMotion || distance < .001 ? null : {
        start: performance.now(), from: smoothU, duration: 430 + 660 * distance,
      };
      if (!flight) smoothU = targetU;
      scrollPort.scrollTo({ top: targetU * range, behavior: 'instant' });
    },
    setReadAllDiary(flag) {
      diaryPlayback = null;
      readAllDiary = flag;
      stations.desk?.forceRedraw();
    },
    selectTool(id) {
      selectedToolId = id;
      hoveredToolId = null;
      hoveredTyrant = false;
      callbacks.onToolHover?.(id, false);
    },
    hoverProject(idx) { hudHoveredArtifactIdx = idx; },
    setActiveProject(idx) {
      // Browsers can scroll the sticky stage when focusing the dialog or its controls.
      // Preserve the chapter even if that happens, including across viewport changes.
      if (activeModalIdx >= 0 && idx < 0) {
        range = scrollRange();
        scrollPort.scrollTo({ top: targetU * range, behavior: 'instant' });
      }
      activeModalIdx = idx;
      rayHoveredArtifactIdx = -1;
      hudHoveredArtifactIdx = -1;
      setCanvasCursor('');
    },
    askMirror,
    dispose() {
      disposed = true;
      roomLoads.abort();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      scrollPort.removeEventListener('scroll', updateScrollTarget);
      viewport?.removeEventListener('resize', syncZoom);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      setCanvasCursor('');
      disposables.forEach((d) => d && typeof d.dispose === 'function' && d.dispose());
      if (envRT) envRT.dispose();
      disposeThreeStage(renderer, scene);
    },
  };
}
