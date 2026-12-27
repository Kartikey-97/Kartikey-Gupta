import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, getResolvedFont } from '@/engine/shared/canvas-utils';
import { attachStageVisibility, disposeThreeStage } from '@/engine/shared/stage-lifecycle';
import { soundscape } from '@/engine/shared/soundscape';
import { DIARY_PARAGRAPHS, buildLiveDiaryDate } from '@/content/diary';
import { getStrokeForChar, sampleGlyphStroke } from './glyph-strokes';
import { autoLoadPaper } from './paper-textures';
import {
  createVictorianBarrelPBR,
  createEngravedNibTextures,
  createCurvedNibGeometry,
  create3DDeskLantern,
  buildCandleStudioEnv,
} from './pen-and-lantern';
import { create3DDeskClutter } from './desk-clutter';

export function mountAboutEngine(sectionEl) {
  let disposed = false;
  const cleanupFns = [];

  const LIVE_DATE = buildLiveDiaryDate(new Date());
  autoLoadPaper(LIVE_DATE.folioStamp);
  const DIARY_ENTRY = {
    date: LIVE_DATE.handwritten,
    paragraphs: DIARY_PARAGRAPHS,
  };

/* =========================================================================
   6. SHEET-LOCKED 3D DESK ENGINE (PEN + LANTERN + 3D ESCAPING INK LETTERS!)
   ========================================================================= */
function create3DDeskEngine(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.warn('WebGL unavailable:', err);
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const CAM_FOV = 34;
  const CAM_Z = 14.8;
  const camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 55);
  camera.position.set(0, 0, CAM_Z);

  const envRT = buildCandleStudioEnv(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.65;

  scene.add(new THREE.AmbientLight(0xe5d6be, 0.34));

  const lampLight = new THREE.DirectionalLight(0xffe6bc, 1.85);
  lampLight.position.set(-4.8, 5.4, 9.4);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.camera.near = 2;
  lampLight.shadow.camera.far = 26;
  lampLight.shadow.camera.left = -9.5;
  lampLight.shadow.camera.right = 9.5;
  lampLight.shadow.camera.top = 7.5;
  lampLight.shadow.camera.bottom = -7.5;
  lampLight.shadow.bias = -0.0003;
  lampLight.shadow.normalBias = 0.01;
  scene.add(lampLight);

  const lanternLight = new THREE.PointLight(0xffbe5c, 22.0, 26, 1.42);
  scene.add(lanternLight);

  const warmFill = new THREE.PointLight(0xffdf9e, 11.5, 26, 1.45);
  warmFill.position.set(4.5, 2.2, 7.5);
  scene.add(warmFill);

  const coolRim = new THREE.PointLight(0xa3b7d2, 5.4, 26, 1.5);
  coolRim.position.set(-5.8, -1.6, 5.4);
  scene.add(coolRim);

  // Dedicated soft bronze desk-edge fills so skeleton key, wax seal, walnut stamp & coins catch crisp rim light
  const rightDeskLight = new THREE.PointLight(0xffd796, 8.2, 22, 1.45);
  rightDeskLight.position.set(7.4, -1.2, 4.6);
  scene.add(rightDeskLight);

  const leftDeskLight = new THREE.PointLight(0xffd292, 5.2, 20, 1.48);
  leftDeskLight.position.set(-7.2, -1.8, 4.8);
  scene.add(leftDeskLight);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 28),
    new THREE.ShadowMaterial({ opacity: 0.44 })
  );
  shadowPlane.position.z = 0;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const lantern = create3DDeskLantern();
  scene.add(lantern.group);

  const clutter = create3DDeskClutter(renderer);
  scene.add(clutter.group);

  // Container for 3D Escaping Ink Letters (Harry Potter / Tom Riddle Diary Effect!)
  const escapingGroup = new THREE.Group();
  scene.add(escapingGroup);

  const penPivot = new THREE.Group();
  scene.add(penPivot);

  const barrelPBR = createVictorianBarrelPBR(renderer);
  const nibTex = createEngravedNibTextures(renderer);

  const barrelMat = new THREE.MeshPhysicalMaterial({
    map: barrelPBR.map,
    normalMap: barrelPBR.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: barrelPBR.roughnessMap,
    roughness: 1.0,
    metalnessMap: barrelPBR.metalnessMap,
    metalness: 1.0,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18
  });

  const gripMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b130e, roughness: 0.34, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.24
  });
  const feedMat = new THREE.MeshStandardMaterial({ color: 0x0e0c0a, roughness: 0.78, metalness: 0.08 });
  const goldNibMat = new THREE.MeshStandardMaterial({
    map: nibTex.map, bumpMap: nibTex.bumpMap, bumpScale: 0.009,
    color: 0xf4d692, metalness: 0.94, roughness: 0.20, side: THREE.DoubleSide
  });
  const brassTrimMat = new THREE.MeshStandardMaterial({ color: 0xdab66c, metalness: 0.94, roughness: 0.22 });
  const iridiumMat = new THREE.MeshStandardMaterial({ color: 0x2d2722, metalness: 0.92, roughness: 0.16 });

  const tipBead = new THREE.Mesh(new THREE.SphereGeometry(0.015, 14, 14), iridiumMat);
  tipBead.position.set(0, 0.013, 0);
  penPivot.add(tipBead);

  const nibMesh = new THREE.Mesh(createCurvedNibGeometry(), goldNibMat);
  nibMesh.castShadow = true;
  penPivot.add(nibMesh);

  const feedMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.12), new THREE.Vector2(0.048, 0.22),
    new THREE.Vector2(0.095, 0.56), new THREE.Vector2(0.114, 0.88)
  ], 18), feedMat);
  feedMesh.scale.set(0.95, 1, 0.65);
  feedMesh.position.z = -0.025;
  feedMesh.castShadow = true;
  penPivot.add(feedMesh);

  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.TorusGeometry(0.072 + i * 0.005, 0.007, 6, 18), feedMat);
    fin.rotation.x = Math.PI / 2;
    fin.scale.set(1, 0.65, 1);
    fin.position.set(0, 0.44 + i * 0.068, -0.024);
    penPivot.add(fin);
  }

  const gripMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.120, 0.84), new THREE.Vector2(0.132, 0.90),
    new THREE.Vector2(0.118, 1.18), new THREE.Vector2(0.138, 1.46),
    new THREE.Vector2(0.168, 1.64), new THREE.Vector2(0.178, 1.66)
  ], 32), gripMat);
  gripMesh.castShadow = true;
  penPivot.add(gripMesh);

  const frontCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.126, 0.06, 32), brassTrimMat);
  frontCollar.position.y = 0.885;
  frontCollar.castShadow = true;
  penPivot.add(frontCollar);

  const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.010, 10, 32), brassTrimMat);
  gripRing.rotation.x = Math.PI / 2;
  gripRing.position.y = 1.02;
  penPivot.add(gripRing);

  const centerBand = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.178, 1.64), new THREE.Vector2(0.198, 1.68),
    new THREE.Vector2(0.186, 1.72), new THREE.Vector2(0.205, 1.76),
    new THREE.Vector2(0.205, 1.90), new THREE.Vector2(0.186, 1.94),
    new THREE.Vector2(0.198, 1.98), new THREE.Vector2(0.186, 2.02)
  ], 40), brassTrimMat);
  centerBand.castShadow = true;
  penPivot.add(centerBand);

  const barrelMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.186, 2.01), new THREE.Vector2(0.204, 2.40),
    new THREE.Vector2(0.210, 3.22), new THREE.Vector2(0.200, 4.26),
    new THREE.Vector2(0.178, 5.16), new THREE.Vector2(0.154, 5.72)
  ], 48), barrelMat);
  barrelMesh.castShadow = true;
  penPivot.add(barrelMesh);

  const finialMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.155, 5.70), new THREE.Vector2(0.168, 5.76),
    new THREE.Vector2(0.156, 5.83), new THREE.Vector2(0.146, 5.95),
    new THREE.Vector2(0.105, 6.08), new THREE.Vector2(0.042, 6.16),
    new THREE.Vector2(0.001, 6.19)
  ], 32), brassTrimMat);
  finialMesh.castShadow = true;
  penPivot.add(finialMesh);

  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 5.76, 0.15), new THREE.Vector3(0, 5.65, 0.24),
    new THREE.Vector3(0, 4.85, 0.26), new THREE.Vector3(0, 4.10, 0.245),
    new THREE.Vector3(0, 3.92, 0.218)
  ]);
  const clipMesh = new THREE.Mesh(new THREE.TubeGeometry(clipCurve, 24, 0.025, 10, false), brassTrimMat);
  clipMesh.scale.set(1.45, 1, 0.65);
  clipMesh.castShadow = true;
  penPivot.add(clipMesh);

  const clipBall = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 14), brassTrimMat);
  clipBall.position.set(0, 3.92, 0.22);
  penPivot.add(clipBall);

  /* --- 3D ESCAPING INK LETTER FACTORY (REAL THICKNESS + LETTER-SHAPED SHADOWS!) --- */
  let activeEscapers = [];
  const sharedLetterPlane = new THREE.PlaneGeometry(1, 1);

  function createGlyphTexture(ch, weight) {
    const cv = makeCanvas(128, 128);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.font = `${weight} 68px ${getResolvedFont('--font-charm', '"Charm", cursive')}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    // Deep wet iron-gall ink with slight obsidian-indigo sheen
    c.fillStyle = '#140E0A';
    c.fillText(ch, 64, 66);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    tex.needsUpdate = true;
    return tex;
  }

  function clearEscapingLetters() {
    for (const item of activeEscapers) {
      if (item.domEl) item.domEl.style.visibility = '';
      escapingGroup.remove(item.group);
      item.mat.dispose();
      item.depthMat.dispose();
      item.tex.dispose();
    }
    activeEscapers = [];
  }

  function spawnEscapingLetters(glyphList, padL, padT, nowSec) {
    clearEscapingLetters();
    const worldPerPx = visH / Math.max(1, cvH);

    glyphList.forEach((info, idx) => {
      const tex = createGlyphTexture(info.ch, info.weight);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.34,
        roughness: 0.26,
        metalness: 0.24,
        emissive: new THREE.Color(0x162b6b),
        emissiveIntensity: 0.28,
        side: THREE.DoubleSide
      });
      // Explicit depth material guarantees true letter-silhouette shadows on the paper!
      const depthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: tex,
        alphaTest: 0.34
      });

      const grp = new THREE.Group();
      // Stack 3 micro-offset slices so each floating letter has genuine 3D ink thickness as it tumbles!
      for (let s = 0; s < 3; s++) {
        const m = new THREE.Mesh(sharedLetterPlane, mat);
        m.position.z = -s * 0.011;
        m.castShadow = (s === 0);
        m.customDepthMaterial = depthMat;
        grp.add(m);
      }

      const planeWorldSize = (128 / 68) * info.fontSize * worldPerPx;
      grp.scale.setScalar(planeWorldSize);

      const startX = ((info.cx + padL) / cvW - 0.5) * visW;
      const startY = (0.5 - (info.cy + padT) / cvH) * visH;
      grp.position.set(startX, startY, 0.012);
      escapingGroup.add(grp);

      const delay = idx * 0.042;
      const dur = 2.45 + Math.random() * 0.45;
      activeEscapers.push({
        group: grp,
        domEl: info.el,
        mat,
        depthMat,
        tex,
        startX,
        startY,
        driftX: (Math.random() - 0.38) * 1.15,
        driftY: 0.25 + (Math.random() - 0.35) * 0.85,
        peakZ: 1.15 + Math.random() * 1.25,
        rotX: (Math.random() - 0.5) * 2.1,
        rotY: (Math.random() - 0.5) * 2.6,
        rotZ: (Math.random() - 0.5) * 1.6,
        swirlPhase: Math.random() * Math.PI * 2,
        startTime: nowSec + delay,
        dur,
        hiddenDom: false
      });
    });
  }

  function updateEscapingLetters(nowSec) {
    if (!activeEscapers.length) return;
    let allDone = true;

    for (const item of activeEscapers) {
      const elapsed = nowSec - item.startTime;
      if (elapsed < 0) {
        allDone = false;
        item.group.visible = false;
        continue;
      }

      const u = clamp(elapsed / item.dur, 0, 1);
      if (u < 1) {
        allDone = false;
        if (!item.hiddenDom) {
          item.domEl.style.visibility = 'hidden';
          item.hiddenDom = true;
        }
        item.group.visible = true;

        // Silky bell curve: peels gently off paper, lingers weightlessly in 3D, settles softly back!
        const liftEnv = Math.pow(Math.sin(u * Math.PI), 1.35);
        const swirl = Math.sin(u * Math.PI * 2.0 + item.swirlPhase) * 0.16 * liftEnv;

        item.group.position.set(
          item.startX + item.driftX * liftEnv + swirl,
          item.startY + item.driftY * liftEnv + Math.cos(u * Math.PI * 2.0 + item.swirlPhase) * 0.12 * liftEnv,
          0.012 + item.peakZ * liftEnv
        );
        item.group.rotation.set(
          item.rotX * liftEnv,
          item.rotY * liftEnv,
          item.rotZ * liftEnv
        );
      } else {
        item.group.visible = false;
        if (item.hiddenDom) {
          item.domEl.style.visibility = '';
          item.hiddenDom = false;
        }
      }
    }

    if (allDone) clearEscapingLetters();
  }

  /* --- INTERMITTENT DRAFT FLICKER + BLACK-HEARTED BLUE FLAME STATE --- */
  const flicker = {
    nextDraftAt: 2.4,
    draftStart: -10,
    draftDur: 0.55,
    draftDir: 1,
    draftDepth: 0.45
  };

  const cWarmLight = new THREE.Color(0xffbe5c);
  const cColdLight = new THREE.Color(0x2864f0);
  const cWarmHalo = new THREE.Color(0xffcf7a);
  const cColdHalo = new THREE.Color(0x2d74ff);
  const cWarmEmis = new THREE.Color(0xff9822);
  const cColdEmis = new THREE.Color(0x1f52d6);
  const cTmp = new THREE.Color();

  function sampleFlameFlicker(t, corruption) {
    if (t >= flicker.nextDraftAt) {
      flicker.draftStart = t;
      flicker.draftDur = 0.38 + Math.random() * 0.42;
      flicker.draftDir = Math.random() > 0.5 ? 1 : -1;
      flicker.draftDepth = 0.34 + Math.random() * 0.24;
      flicker.nextDraftAt = t + 2.4 + Math.random() * 3.8;
    }

    let level = 1.0 + Math.sin(t * 5.2) * 0.045 + Math.sin(t * 11.7 + 1.4) * 0.025;
    let lean = Math.sin(t * 3.1) * 0.12;

    const age = t - flicker.draftStart;
    if (age >= 0 && age <= flicker.draftDur) {
      const u = age / flicker.draftDur;
      const dip1 = Math.exp(-Math.pow((u - 0.24) / 0.14, 2)) * flicker.draftDepth;
      const dip2 = Math.exp(-Math.pow((u - 0.58) / 0.13, 2)) * (flicker.draftDepth * 0.68);
      const flare = Math.exp(-Math.pow((u - 0.82) / 0.14, 2)) * 0.22;
      level = level - dip1 - dip2 + flare;
      lean += Math.sin(u * Math.PI) * flicker.draftDir * 0.85;
    }

    if (corruption > 0.01) {
      const stutter = Math.sin(t * 24.0) * Math.sin(t * 39.0 + 1.1);
      const hardDrop = stutter > 0.30 ? 0.46 * corruption : 0.12 * corruption;
      level = level * (1 - corruption * 0.36) - hardDrop;
      lean += Math.sin(t * 18.0) * 1.1 * corruption;
    }

    return { level: clamp(level, 0.20, 1.32), lean };
  }

  let cvW = 1200, cvH = 1000, visW = 14, visH = 10;
  const _axis = new THREE.Vector3();
  const _hint = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _top = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();

  function resize() {
    cvW = Math.max(100, canvas.clientWidth || 1200);
    cvH = Math.max(100, canvas.clientHeight || 1000);
    renderer.setSize(cvW, cvH, false);
    camera.aspect = cvW / cvH;
    camera.updateProjectionMatrix();
    visH = 2 * Math.tan((CAM_FOV * Math.PI) / 360) * CAM_Z;
    visW = visH * camera.aspect;
  }

  function updateAndRender(state) {
    const {
      timeSec, corruption,
      nibX, nibY, sheetW, sheetH, padL, padT,
      lanternX, lanternY, showLantern,
      lift, dirX, dirY, dirZ, rollBias = 0,
      dirtyShadows = true
    } = state;

    lantern.group.visible = showLantern;
    lanternLight.visible = showLantern;

    const sheetWorldW = (sheetW / cvW) * visW;
    const penScale = clamp(sheetWorldW / 8.2, 0.46, 1.18);

    const worldX = ((nibX + padL) / cvW - 0.5) * visW;
    const worldY = (0.5 - (nibY + padT) / cvH) * visH;

    penPivot.scale.setScalar(penScale);
    penPivot.position.set(worldX, worldY, lift * 0.92 * penScale);

    _axis.set(dirX, dirY, dirZ).normalize();
    _hint.set(-0.18 + rollBias, 0.36, 1.0).normalize();
    _side.crossVectors(_axis, _hint).normalize();
    _top.crossVectors(_side, _axis).normalize();
    _mat4.makeBasis(_side, _axis, _top);
    penPivot.quaternion.setFromRotationMatrix(_mat4);

    let glowOut = 0;
    if (showLantern) {
      const f = sampleFlameFlicker(timeSec, corruption);
      const lx = ((lanternX + padL) / cvW - 0.5) * visW;
      const ly = (0.5 - (lanternY + padT) / cvH) * visH;
      const lanternScale = penScale * 1.56;

      lantern.group.scale.setScalar(lanternScale);
      lantern.group.position.set(lx, ly, 0.01);
      lantern.group.rotation.z = 0.30;

      lantern.flameUniforms.uTime.value = timeSec;
      lantern.flameUniforms.uFlicker.value = f.level;
      lantern.flameUniforms.uDraftLean.value = f.lean;
      lantern.flameUniforms.uCorruption.value = corruption;

      lantern.haloMat.color.copy(cWarmHalo).lerp(cColdHalo, corruption);
      lantern.haloSprite.scale.setScalar(1.22 * (0.76 + f.level * 0.28));
      lantern.haloSprite.material.opacity = clamp(0.72 * f.level, 0.20, 1.0);

      cTmp.copy(cWarmEmis).lerp(cColdEmis, corruption);
      lantern.reflectorMat.emissive.copy(cTmp);
      lantern.reflectorMat.emissiveIntensity = 0.30 + f.level * 0.65;
      lantern.warmGlassMat.emissive.copy(cTmp);
      lantern.warmGlassMat.emissiveIntensity = 0.08 + f.level * 0.18;
      lantern.ventGlowMat.color.copy(cTmp).multiplyScalar(clamp(0.65 + f.level * 0.55, 0.25, 1.3));

      lanternLight.color.copy(cWarmLight).lerp(cColdLight, corruption);
      lanternLight.position.set(lx, ly, 1.15 * lanternScale);
      lanternLight.intensity = 22.0 * f.level;

      // Animate rising warm ember sparks inside the octagonal carriage lantern glass
      if (lantern.emberPoints && lantern.emberSeeds) {
        const attr = lantern.emberPoints.geometry.attributes.position;
        for (let i = 0; i < lantern.emberSeeds.length; i++) {
          const s = lantern.emberSeeds[i];
          const cy = ((timeSec * s.spd + s.off) % 1.0);
          attr.setXYZ(
            i,
            Math.cos(timeSec * 1.4 + s.a) * s.r * (0.4 + cy * 0.9),
            Math.sin(timeSec * 1.2 + s.a) * s.r * (0.4 + cy * 0.9),
            0.55 + cy * 0.92
          );
        }
        attr.needsUpdate = true;
        lantern.emberMat.color.copy(cWarmHalo).lerp(cColdHalo, corruption);
        lantern.emberMat.opacity = clamp(0.45 * f.level, 0.14, 0.86);
      }

      glowOut = clamp(f.level, 0.22, 1.28);
    }

    clutter.update(timeSec, sheetW, sheetH, padL, padT, cvW, cvH, visW, visH, penScale, inkwellPoint.x, inkwellPoint.y);

    updateEscapingLetters(timeSec);

    if (dirtyShadows) {
      renderer.shadowMap.needsUpdate = true;
    }

    warmFill.position.set(worldX + 3.2, worldY + 1.4, 6.2);
    renderer.render(scene, camera);
    return glowOut;
  }

  return {
    updateAndRender,
    resize,
    spawnEscapingLetters,
    clearEscapingLetters,
    dispose() {
      clutter.dispose();
      envRT.dispose();
      disposeThreeStage(renderer, scene);
    },
  };
}

/* =========================================================================
   7. BUILD DOM STRUCTURE (PEN WRITES TODAY'S LIVE DATE + BODY PARAGRAPHS!)
   ========================================================================= */
const diaryRunway = document.getElementById('diaryRunway');
const diarySticky = document.getElementById('diarySticky');
const deskStage = document.getElementById('deskStage');
const sheetStack = document.getElementById('sheetStack');
const diarySheet = document.getElementById('diarySheet');
const diaryDateEl = document.getElementById('diaryDate');
const diaryBodyEl = document.getElementById('diaryBody');
const inkwellRig = document.getElementById('inkwellRig');
const lanternAnchor = document.getElementById('lanternAnchor');
const blackEmperorEgg = document.getElementById('blackEmperorEgg');
const sigSvg = document.getElementById('sigSvg');
const sigPath = document.getElementById('sigPath');
const readAllBtn = document.getElementById('readAllBtn');

const progressRail = document.getElementById('progressRail');
const progressLabel = document.getElementById('progressLabel');
const progressFill = document.getElementById('progressFill');
const progressPct = document.getElementById('progressPct');
const penCanvas = document.getElementById('penCanvas');

// On compact/mobile viewports (<=780px) the diary wraps vertically into an instant-readable letter;
// skipping the giant #penCanvas WebGL engine (6 lights + PCFSoftShadowMap + MSAA) prevents iOS Safari OOM reloads
// and avoids misaligned 3D desk props against wrapped single-column text.
const isMobileDiary = window.innerWidth <= 780;
const desk3D = isMobileDiary ? null : create3DDeskEngine(penCanvas);
const glyphRecords = [];
const bodyWordEls = [];

function populateTextContainer(container, text, paraIdx, isBold = false) {
  const tokens = text.split(/(\s+)/);
  tokens.forEach((tok) => {
    if (!tok) return;
    if (/^\s+$/.test(tok)) {
      const sp = document.createElement('span');
      sp.className = 'space-glyph';
      sp.textContent = ' ';
      container.appendChild(sp);
      glyphRecords.push({ el: sp, ch: ' ', isSpace: true, paraIdx });
    } else {
      const wordWrap = document.createElement('span');
      wordWrap.className = 'word';
      wordWrap.dataset.para = String(paraIdx);
      for (const ch of tok) {
        const g = document.createElement('span');
        g.className = 'glyph';
        g.textContent = ch;
        wordWrap.appendChild(g);
        glyphRecords.push({
          el: g,
          ch,
          isSpace: false,
          paraIdx,
          weight: isBold ? '700' : '400',
          stroke: getStrokeForChar(ch),
          bleedEl: null
        });
      }
      container.appendChild(wordWrap);
      if (paraIdx > 0) bodyWordEls.push(wordWrap);
    }
  });
}

// Clear before populating so remounts / HMR never duplicate paragraphs!
diaryDateEl.innerHTML = '';
diaryBodyEl.innerHTML = '';

// Pen now writes today's live date from scratch again!
populateTextContainer(diaryDateEl, DIARY_ENTRY.date, 0, true);
DIARY_ENTRY.paragraphs.forEach((text, i) => {
  const p = document.createElement('p');
  p.className = 'diary-para';
  populateTextContainer(p, text, i + 1, false);
  diaryBodyEl.appendChild(p);
});

// 8 subtle organic capillary ink-bleed halos across the entry
const nonSpaceGlyphs = glyphRecords.filter((g) => !g.isSpace);
const bleedFractions = [0.05, 0.17, 0.30, 0.44, 0.57, 0.70, 0.83, 0.94];
const bleedConfigs = [
  { w: 18, h: 13, a: -14 }, { w: 15, h: 11, a: 18 },
  { w: 19, h: 14, a: -8 },  { w: 14, h: 11, a: 22 },
  { w: 17, h: 13, a: -19 }, { w: 16, h: 12, a: 11 },
  { w: 18, h: 13, a: -6 },  { w: 16, h: 12, a: 15 }
];

bleedFractions.forEach((frac, i) => {
  const idx = clamp(Math.floor(frac * (nonSpaceGlyphs.length - 1)), 0, nonSpaceGlyphs.length - 1);
  const rec = nonSpaceGlyphs[idx];
  const cfg = bleedConfigs[i];
  const halo = document.createElement('span');
  halo.className = 'bleed-halo';
  halo.style.setProperty('--bw', `${cfg.w}px`);
  halo.style.setProperty('--bh', `${cfg.h}px`);
  halo.style.setProperty('--ba', `${cfg.a}deg`);
  rec.el.appendChild(halo);
  rec.bleedEl = halo;
});

// Margin note words wrapped for silky 2.8s distortion
const marginWordEls = [];
const marginNotes = Array.from(document.querySelectorAll('.margin-note')).map((el) => {
  const textSpan = el.querySelector('.margin-text');
  if (textSpan) {
    const raw = textSpan.textContent;
    textSpan.textContent = '';
    raw.split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        textSpan.appendChild(document.createTextNode(tok));
      } else {
        const wEl = document.createElement('span');
        wEl.className = 'm-word';
        wEl.textContent = tok;
        textSpan.appendChild(wEl);
        marginWordEls.push(wEl);
      }
    });
  }
  const path = el.querySelector('.margin-stroke path');
  const len = path ? path.getTotalLength() : 0;
  if (path) {
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len}`;
  }
  return {
    el, path, len,
    start: parseFloat(el.dataset.start || '0.3'),
    end: parseFloat(el.dataset.end || '0.45')
  };
});

const sigTotalLen = sigPath.getTotalLength();
sigPath.style.strokeDasharray = `${sigTotalLen}`;
sigPath.style.strokeDashoffset = `${sigTotalLen}`;

/* =========================================================================
   8. SMOOTH 2.8s RULE-BENDING DISTORTION + 3D ESCAPING INK LETTERS
   ========================================================================= */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let blackEmperorHovered = false;
let corruptionLevel = 0;

const distortion = {
  active: false,
  startSec: 0,
  durSec: 2.85,
  wordSwaps: [],    // { elA, elB, dx, arcY, tilt }
  marginDrifts: []  // { el, dx, dy, rot, flipX }
};

function clearWordDistortion() {
  distortion.wordSwaps.forEach(({ elA, elB }) => {
    elA.style.transform = '';
    elB.style.transform = '';
  });
  distortion.marginDrifts.forEach(({ el }) => {
    el.style.transform = '';
  });
  distortion.wordSwaps = [];
  distortion.marginDrifts = [];
  distortion.active = false;
}

function updateSmoothDistortion(nowSec) {
  if (!distortion.active) return;
  const u = clamp((nowSec - distortion.startSec) / distortion.durSec, 0, 1);
  if (u >= 1) {
    clearWordDistortion();
    return;
  }

  // Smooth continuous bell curve (glides out gently, holds eerie weightlessness, eases cleanly back!)
  const env = Math.pow(Math.sin(u * Math.PI), 1.35);

  for (const sw of distortion.wordSwaps) {
    const sway = Math.sin(u * Math.PI * 2.0) * 0.25;
    const xA = sw.dx * env;
    const yA = -sw.arcY * env + sway * 2.0;
    const xB = -sw.dx * env;
    const yB = sw.arcY * env - sway * 2.0;
    sw.elA.style.transform = `translate3d(${xA.toFixed(2)}px, ${yA.toFixed(2)}px, 0) rotate(${(sw.tilt * env).toFixed(2)}deg)`;
    sw.elB.style.transform = `translate3d(${xB.toFixed(2)}px, ${yB.toFixed(2)}px, 0) rotate(${(-sw.tilt * env).toFixed(2)}deg)`;
  }

  for (const md of distortion.marginDrifts) {
    const sx = md.flipX ? lerp(1, -1, smoothstep(0.18, 0.50, env)) : 1;
    const driftWave = Math.sin(u * Math.PI * 2.0 + md.phase) * 2.2 * env;
    md.el.style.transform =
      `translate3d(${(md.dx * env + driftWave).toFixed(2)}px, ${(md.dy * env).toFixed(2)}px, 0) ` +
      `rotate(${(md.rot * env).toFixed(2)}deg) scaleX(${sx.toFixed(3)})`;
  }
}

function triggerBlackEmperorDistortion(nowSec) {
  if (reduceMotion || distortion.active) return;

  distortion.active = true;
  distortion.startSec = nowSec;
  distortion.wordSwaps = [];
  distortion.marginDrifts = [];

  // 1. Pick 2–3 smooth same-line adjacent inked word pairs to gracefully swap & glide back
  const inkedWords = bodyWordEls.filter((w) => {
    const g = w.querySelector('.glyph');
    return g && parseFloat(g.style.opacity || '0') > 0.85;
  });
  const usedWords = new Set();
  const candidateSlice = inkedWords.slice(Math.max(0, inkedWords.length - 38));

  for (let attempts = 0; attempts < 24 && distortion.wordSwaps.length < 3; attempts++) {
    if (candidateSlice.length < 2) break;
    const idx = Math.floor(Math.random() * (candidateSlice.length - 1));
    const wA = candidateSlice[idx];
    const wB = candidateSlice[idx + 1];
    if (usedWords.has(wA) || usedWords.has(wB) || wA.parentElement !== wB.parentElement) continue;
    const rA = wA.getBoundingClientRect();
    const rB = wB.getBoundingClientRect();
    if (Math.abs(rA.top - rB.top) < 10) {
      usedWords.add(wA);
      usedWords.add(wB);
      distortion.wordSwaps.push({
        elA: wA,
        elB: wB,
        dx: rB.left - rA.left,
        arcY: 7 + Math.random() * 5,
        tilt: (Math.random() > 0.5 ? 1 : -1) * (3 + Math.random() * 4)
      });
    }
  }

  // 2. Smoothly float, tilt & mirror a curated set of margin note words
  const mPool = marginWordEls.filter((w) => w.textContent.length > 2);
  const pickedM = new Set();
  for (let i = 0; i < Math.min(8, mPool.length); i++) {
    const w = mPool[Math.floor(Math.random() * mPool.length)];
    if (pickedM.has(w)) continue;
    pickedM.add(w);
    distortion.marginDrifts.push({
      el: w,
      dx: (Math.random() - 0.5) * 14,
      dy: (Math.random() - 0.5) * 10,
      rot: (Math.random() - 0.5) * 14,
      flipX: i < 2,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 3. Spawn 12 Real 3D Escaping Ink Letters Lifting Off the Parchment (Tom Riddle Diary Effect!)
  if (desk3D) {
    const inkedGlyphs = glyphRecords.filter((rec) => {
      if (rec.isSpace || !/[a-zA-Z0-9]/.test(rec.ch)) return false;
      if (usedWords.has(rec.el.parentElement)) return false;
      return parseFloat(rec.el.style.opacity || '0') > 0.85;
    });

    const chosen = [];
    const step = Math.max(1, Math.floor(inkedGlyphs.length / 12));
    for (let i = Math.floor(step * 0.4); i < inkedGlyphs.length && chosen.length < 12; i += step) {
      const jitterIdx = clamp(i + Math.floor((Math.random() - 0.5) * Math.min(4, step)), 0, inkedGlyphs.length - 1);
      const rec = inkedGlyphs[jitterIdx];
      if (!rec || chosen.some((c) => c.el === rec.el)) continue;
      const fs = parseFloat(getComputedStyle(rec.el).fontSize) || 22;
      chosen.push({
        el: rec.el,
        ch: rec.ch,
        weight: rec.weight || '400',
        fontSize: fs,
        cx: rec.x + rec.w * 0.5,
        cy: rec.y + rec.h * 0.52
      });
    }

    if (chosen.length) {
      desk3D.spawnEscapingLetters(chosen, canvasPadL, canvasPadT, nowSec);
    }
  }
}

const onEmperorClick = () => {
  soundscape.playMirrorChime(true);
  triggerBlackEmperorDistortion(performance.now() * 0.001);
};
blackEmperorEgg.addEventListener('click', onEmperorClick);

/* =========================================================================
   9. PURE LOCAL SHEET-SPACE MEASUREMENT & TIMELINE COMPILER
   ========================================================================= */
let segments = [];
let totalTimelineUnits = 1;
let inkwellPoint = { x: 760, y: 24 };
let lanternPoint = { x: 0, y: -14 };
let restEndPoint = { x: 700, y: 580 };
let sigBounds = { left: 0, top: 0, width: 220, height: 62 };
let sheetW = 900;
let sheetH = 700;
let canvasPadL = 200;
let canvasPadT = 210;

function measureAndCompileTimeline() {
  clearWordDistortion();
  if (desk3D) desk3D.clearEscapingLetters();

  const prevStageT = deskStage.style.transform;
  const prevStackT = sheetStack.style.transform;
  deskStage.style.transform = 'none';
  sheetStack.style.transform = 'none';

  const sRect = diarySheet.getBoundingClientRect();
  const cRect = penCanvas.getBoundingClientRect();
  const iRect = inkwellRig.getBoundingClientRect();
  const lRect = lanternAnchor.getBoundingClientRect();
  const sigRect = sigSvg.getBoundingClientRect();

  sheetW = sRect.width;
  sheetH = sRect.height;
  canvasPadL = sRect.left - cRect.left;
  canvasPadT = sRect.top - cRect.top;

  inkwellPoint = {
    x: iRect.left - sRect.left + iRect.width * 0.50,
    y: iRect.top - sRect.top + iRect.height * 0.50
  };
  lanternPoint = {
    x: lRect.left - sRect.left + lRect.width * 0.50,
    y: lRect.top - sRect.top + lRect.height * 0.50
  };
  sigBounds = {
    left: sigRect.left - sRect.left,
    top: sigRect.top - sRect.top,
    width: sigRect.width,
    height: sigRect.height
  };

  for (let i = 0; i < glyphRecords.length; i++) {
    const rec = glyphRecords[i];
    const r = rec.el.getBoundingClientRect();
    rec.x = r.left - sRect.left;
    rec.y = r.top - sRect.top;
    rec.w = Math.max(r.width, 3);
    rec.h = Math.max(r.height, 14);
    rec.by = rec.y + rec.h * 0.70;
  }

  sheetStack.style.transform = prevStackT;
  deskStage.style.transform = prevStageT;

  if (desk3D) desk3D.resize();

  segments = [];
  lastDomU = -1;
  lastSigFrac = -1;
  lastBlackEggRev = false;
  for (let i = 0; i < marginNotes.length; i++) marginNotes[i]._lastMp = -1;
  let cursor = 0;
  const pushSeg = (seg) => {
    seg.t0 = cursor;
    cursor += seg.dur;
    seg.t1 = cursor;
    segments.push(seg);
  };

  const firstGlyph = glyphRecords.find((g) => !g.isSpace);
  if (!firstGlyph) return;

  const firstStart = sampleGlyphStroke(firstGlyph, 0);
  pushSeg({
    type: 'travel', dur: 30,
    x0: inkwellPoint.x, y0: inkwellPoint.y,
    x1: firstStart.x, y1: firstStart.y,
    isInkwellDip: true
  });

  let prevWritten = null;
  for (let i = 0; i < glyphRecords.length; i++) {
    const rec = glyphRecords[i];
    if (rec.isSpace) continue;

    const startPt = sampleGlyphStroke(rec, 0);
    if (prevWritten) {
      const prevEnd = sampleGlyphStroke(prevWritten, 1);
      const dy = rec.by - prevWritten.by;
      const dx = rec.x - (prevWritten.x + prevWritten.w);
      if (dy > prevWritten.h * 0.55) {
        const isNewPara = rec.paraIdx !== prevWritten.paraIdx;
        pushSeg({
          type: 'travel', dur: isNewPara ? 16 : 11,
          x0: prevEnd.x, y0: prevEnd.y,
          x1: startPt.x, y1: startPt.y
        });
      } else if (dx > 4.5) {
        pushSeg({
          type: 'hop', dur: 2.2,
          x0: prevEnd.x, y0: prevEnd.y,
          x1: startPt.x, y1: startPt.y
        });
      }
    }

    const baseDur = rec.paraIdx === 0 ? 1.45 : 1.0;
    const strokeComplexity = clamp(rec.stroke.length / 5.5, 0.72, 1.55);
    pushSeg({ type: 'glyph', dur: baseDur * strokeComplexity, glyphIdx: i, rec });
    prevWritten = rec;
  }

  const sigStart = sigPath.getPointAtLength(0);
  const sigStartX = sigBounds.left + (sigStart.x / 320) * sigBounds.width;
  const sigStartY = sigBounds.top + (sigStart.y / 90) * sigBounds.height;

  if (prevWritten) {
    const lastEnd = sampleGlyphStroke(prevWritten, 1);
    pushSeg({
      type: 'travel', dur: 18,
      x0: lastEnd.x, y0: lastEnd.y,
      x1: sigStartX, y1: sigStartY
    });
  }

  pushSeg({ type: 'signature', dur: 54 });

  const sigEnd = sigPath.getPointAtLength(sigTotalLen);
  const sigEndX = sigBounds.left + (sigEnd.x / 320) * sigBounds.width;
  const sigEndY = sigBounds.top + (sigEnd.y / 90) * sigBounds.height;
  restEndPoint = {
    x: Math.min(sheetW - 64, sigEndX + 86),
    y: Math.min(sheetH - 46, sigEndY + 12)
  };

  pushSeg({
    type: 'travel', dur: 26,
    x0: sigEndX, y0: sigEndY,
    x1: restEndPoint.x, y1: restEndPoint.y,
    isPark: true
  });

  totalTimelineUnits = Math.max(1, cursor);
}

/* =========================================================================
   10. FRAME RENDERER
   ========================================================================= */
let readAllMode = isMobileDiary;
let showLantern = true;
let targetProgress = isMobileDiary ? 1 : 0;
let smoothProgress = isMobileDiary ? 1 : 0;
let stagePanSmooth = 0;
let lastDomU = -1;
let lastSigFrac = -1;
let lastBlackEggRev = false;

let lastLanternGlowCss = '';
let lastLanternColdCss = '';
let lastStagePanPx = -9999;
let prevNibX = -9999;
let prevNibY = -9999;
let prevLift = -1;

const penPose = { dx: 0.44, dy: -0.46, dz: 0.78, roll: 0, lift: 0.25 };

function applyWritingState(p, dt, timeSec, snapPose = false) {
  const u = clamp(p, 0, 1) * totalTimelineUnits;

  let activeSeg = segments[0];
  for (let i = 0; i < segments.length; i++) {
    if (u <= segments[i].t1 || i === segments.length - 1) {
      activeSeg = segments[i];
      break;
    }
  }
  if (!activeSeg) return;

  const segT = clamp((u - activeSeg.t0) / Math.max(0.0001, activeSeg.dur), 0, 1);

  let activeStrokeSample = null;
  if (activeSeg.type === 'glyph') {
    activeStrokeSample = sampleGlyphStroke(activeSeg.rec, segT);
  }

  if (snapPose || Math.abs(u - lastDomU) >= 0.0005) {
    lastDomU = u;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (seg.type !== 'glyph') continue;
      const el = seg.rec.el;
      const bleed = seg.rec.bleedEl;

      if (u >= seg.t1) {
        const age = u - seg.t1;
        const targetVis = p >= 0.995 ? 3 : age >= 15 ? 2 : 1;
        if (!snapPose && targetVis >= 2 && seg._vis === targetVis) continue;
        seg._vis = targetVis;

        el.style.opacity = '1';
        el.style.clipPath = 'none';
        el.classList.toggle('wet', age < 9.5 && p < 0.995);

        if (bleed) {
          const bFrac = smoothstep(0, 14, age);
          bleed.style.setProperty('--bs', (0.35 + bFrac * 0.80).toFixed(3));
          bleed.style.setProperty('--bo', (0.18 + bFrac * 0.72).toFixed(3));
        }
      } else if (u <= seg.t0) {
        if (!snapPose && seg._vis === 0) continue;
        seg._vis = 0;

        el.style.opacity = '0';
        el.style.clipPath = 'inset(-12% 100% -18% 0%)';
        el.classList.remove('wet');

        if (bleed) {
          bleed.style.setProperty('--bs', '0.15');
          bleed.style.setProperty('--bo', '0');
        }
      } else {
        seg._vis = -1;
        const rev = activeStrokeSample ? activeStrokeSample.revealFrac : segT;
        el.style.opacity = '1';
        el.style.clipPath = `inset(-12% ${((1 - rev) * 100).toFixed(1)}% -18% 0%)`;
        el.classList.add('wet');

        if (bleed) {
          bleed.style.setProperty('--bs', (0.15 + segT * 0.20).toFixed(3));
          bleed.style.setProperty('--bo', (segT * 0.18).toFixed(3));
        }
      }
    }

    const sigSeg = segments.find((s) => s.type === 'signature');
    if (sigSeg) {
      const sFrac = clamp((u - sigSeg.t0) / sigSeg.dur, 0, 1);
      if (snapPose || Math.abs(sFrac - lastSigFrac) >= 0.0005) {
        lastSigFrac = sFrac;
        sigPath.style.strokeDashoffset = `${(sigTotalLen * (1 - sFrac)).toFixed(2)}`;
      }
    }

    for (let i = 0; i < marginNotes.length; i++) {
      const m = marginNotes[i];
      const mp = smoothstep(m.start, m.end, p);
      if (snapPose || Math.abs(mp - (m._lastMp ?? -1)) >= 0.001) {
        m._lastMp = mp;
        m.el.classList.toggle('active', mp > 0.12);
        if (m.path) m.path.style.strokeDashoffset = `${(m.len * (1 - mp)).toFixed(2)}`;
      }
    }

    const blackRev = p > 0.84;
    if (snapPose || blackRev !== lastBlackEggRev) {
      lastBlackEggRev = blackRev;
      blackEmperorEgg.classList.toggle('revealed', blackRev);
    }
  }

  // Smooth Black Emperor lantern corruption (stays active while hovered OR while letters are airborne)
  const targetCorruption = (blackEmperorHovered || distortion.active) ? 1.0 : 0.0;
  const corrSpeed = targetCorruption > corruptionLevel ? 8.5 : 2.8;
  corruptionLevel += (targetCorruption - corruptionLevel) * (1 - Math.exp(-dt * corrSpeed));

  updateSmoothDistortion(timeSec);

  let nibX = inkwellPoint.x, nibY = inkwellPoint.y;
  let targetLift = 0;
  let targetDX = 0.56, targetDY = -0.52, targetDZ = 0.64, targetRoll = 0.0;

  if (activeSeg.type === 'glyph' && activeStrokeSample) {
    nibX = activeStrokeSample.x;
    nibY = activeStrokeSample.y;
    targetLift = activeStrokeSample.lift;
    const tY = clamp(activeStrokeSample.tangentY, -0.5, 0.5);
    // Natural hand wrist reach: barrel subtly leans more rightward as nib glides across the page
    const reach = clamp(nibX / Math.max(sheetW, 1), 0, 1);
    const breath = Math.sin(timeSec * 3.4) * 0.012;
    targetDX = 0.50 + reach * 0.14 - tY * 0.075 + breath;
    targetDY = -0.48 - reach * 0.06 + tY * 0.10;
    targetDZ = 0.66 - reach * 0.06 + targetLift * 0.14;
    targetRoll = tY * 0.18 + (reach - 0.5) * 0.08;
  } else if (activeSeg.type === 'hop') {
    const st = smoothstep(0, 1, segT), arc = Math.sin(st * Math.PI);
    nibX = lerp(activeSeg.x0, activeSeg.x1, st);
    nibY = lerp(activeSeg.y0, activeSeg.y1, st) - arc * 5.2;
    targetLift = arc * 0.36;
    targetDX = 0.54 + arc * 0.04;
    targetDZ = 0.64 + arc * 0.12;
  } else if (activeSeg.type === 'travel') {
    const st = smoothstep(0, 1, segT), arc = Math.sin(st * Math.PI);
    nibX = lerp(activeSeg.x0, activeSeg.x1, st);
    nibY = lerp(activeSeg.y0, activeSeg.y1, st);

    if (activeSeg.isInkwellDip) {
      targetLift = (1 - st) * 0.14 + arc * 0.85;
      targetDX = lerp(0.36, 0.56, st);
      targetDY = lerp(-0.34, -0.52, st);
      targetDZ = lerp(0.86, 0.64, st) + arc * 0.14;
      targetRoll = lerp(-0.14, 0, st);
    } else if (activeSeg.isPark) {
      const layFlat = smoothstep(0.42, 1.0, st);
      targetLift = arc * 0.58 * (1 - layFlat) + layFlat * 0.06;
      targetDX = lerp(0.56, 0.72, layFlat);
      targetDY = lerp(-0.52, -0.68, layFlat);
      targetDZ = lerp(0.64, 0.08, layFlat) + arc * 0.12 * (1 - layFlat);
      targetRoll = lerp(0, 0.12, layFlat);
    } else {
      targetLift = arc * 0.72;
      targetDX = 0.56 + arc * 0.08;
      targetDY = -0.52 + arc * 0.06;
      targetDZ = 0.64 + arc * 0.16;
    }
  } else if (activeSeg.type === 'signature') {
    const pt = sigPath.getPointAtLength(segT * sigTotalLen);
    nibX = sigBounds.left + (pt.x / 320) * sigBounds.width;
    nibY = sigBounds.top + (pt.y / 90) * sigBounds.height;
    targetLift = 0.0;
    const flourish = Math.sin(segT * Math.PI * 10);
    targetDX = 0.54 + flourish * 0.06;
    targetDY = -0.50 - flourish * 0.06;
    targetDZ = 0.66;
    targetRoll = flourish * 0.08;
  }

  // Permanent zero-shake policy: NEVER animate deskStage.style.transform inside position: sticky!
  // Safari fights sticky layers when a JS transform updates during scroll. Keep the sheet rock-solid.
  if (lastStagePanPx !== 0) {
    lastStagePanPx = 0;
    deskStage.style.transform = 'none';
  }

  const poseEase = snapPose ? 1 : (1 - Math.exp(-dt * 24));
  penPose.dx += (targetDX - penPose.dx) * poseEase;
  penPose.dy += (targetDY - penPose.dy) * poseEase;
  penPose.dz += (targetDZ - penPose.dz) * poseEase;
  penPose.roll += (targetRoll - penPose.roll) * poseEase;
  penPose.lift += (targetLift - penPose.lift) * poseEase;

  if (desk3D) {
    const penMoved =
      snapPose ||
      Math.abs(nibX - prevNibX) > 0.15 ||
      Math.abs(nibY - prevNibY) > 0.15 ||
      Math.abs(penPose.lift - prevLift) > 0.005 ||
      distortion.active;
    if (penMoved) {
      prevNibX = nibX;
      prevNibY = nibY;
      prevLift = penPose.lift;
    }

    const glowAmt = desk3D.updateAndRender({
      timeSec,
      corruption: corruptionLevel,
      nibX, nibY,
      sheetW,
      sheetH,
      padL: canvasPadL,
      padT: canvasPadT,
      lanternX: lanternPoint.x,
      lanternY: lanternPoint.y,
      showLantern,
      lift: penPose.lift,
      dirX: penPose.dx,
      dirY: penPose.dy,
      dirZ: penPose.dz,
      rollBias: penPose.roll,
      dirtyShadows: penMoved
    });
    // Scope lantern vars to diarySheet (NOT :root!) so changing lantern flicker never recalculates the whole DOM
    const gStr = showLantern ? glowAmt.toFixed(2) : '0';
    if (gStr !== lastLanternGlowCss) {
      lastLanternGlowCss = gStr;
      diarySheet.style.setProperty('--lantern-glow', gStr);
    }
    const cStr = showLantern ? corruptionLevel.toFixed(2) : '0';
    if (cStr !== lastLanternColdCss) {
      lastLanternColdCss = cStr;
      diarySheet.style.setProperty('--lantern-cold', cStr);
    }
  }
}

/* =========================================================================
   11. NATIVE SCROLL + CONTROLS
   ========================================================================= */
function readScroll() {
  const rect = diaryRunway.getBoundingClientRect();
  const inRunway = rect.top < window.innerHeight * 0.62 && rect.bottom > window.innerHeight * 0.34;
  const fab = document.getElementById('readAllFab');

  if (readAllMode || reduceMotion) {
    targetProgress = 1;
    progressRail.style.opacity = '0';
    if (fab) fab.classList.toggle('visible', inRunway && !reduceMotion);
    return;
  }
  const scrollable = Math.max(1, rect.height - window.innerHeight);
  targetProgress = clamp(-rect.top / scrollable, 0, 1);

  const scrubInView = rect.top < window.innerHeight * 0.55 && rect.bottom > window.innerHeight * 0.62;
  progressRail.style.opacity = scrubInView ? '1' : '0';
  if (fab) fab.classList.toggle('visible', scrubInView);
}

const onReadAllClick = () => {
  soundscape.playParchment();
  readAllMode = !readAllMode;
  diaryRunway.classList.toggle('read-all-mode', readAllMode);
  readAllBtn.classList.toggle('active', readAllMode);
  readAllBtn.textContent = readAllMode ? 'Replay on Scroll' : 'Read All';
  const fab = document.getElementById('readAllFab');
  if (fab) {
    fab.classList.toggle('active', readAllMode);
    fab.textContent = readAllMode ? 'Replay on Scroll' : 'Read Full Entry ↓';
  }
  progressRail.style.display = readAllMode ? 'none' : 'flex';

  // Anchor viewport cleanly to the diary sheet (including the tall octagonal lantern overhang above!)
  // Wait one frame after toggling read-all-mode so sticky collapse settles identically in Safari & Chrome.
  if (readAllMode) {
    void diaryRunway.offsetHeight;
    requestAnimationFrame(() => {
      const sRect = diarySheet.getBoundingClientRect();
      // Lantern + 3D inkwell overhang ~78px above diarySheet; floating nav pill is ~54px tall
      const topClear = Math.max(124, (window.innerHeight - sRect.height) * 0.5);
      const targetScrollY = Math.max(0, window.scrollY + sRect.top - topClear);
      window.scrollTo({ top: targetScrollY, behavior: 'instant' });
      measureAndCompileTimeline();
      targetProgress = 1;
      smoothProgress = 1;
      applyWritingState(1, 0.016, performance.now() * 0.001, true);
      readScroll();
    });
  } else {
    void diaryRunway.offsetHeight;
    requestAnimationFrame(() => {
      const rRect = diaryRunway.getBoundingClientRect();
      const startScrollY = Math.max(0, window.scrollY + rRect.top - 4);
      window.scrollTo({ top: startScrollY, behavior: 'instant' });
      measureAndCompileTimeline();
      targetProgress = 0;
      smoothProgress = 0;
      applyWritingState(0, 0.016, performance.now() * 0.001, true);
      readScroll();
    });
  }
};
readAllBtn.addEventListener('click', onReadAllClick);
const readAllFab = document.getElementById('readAllFab');
if (readAllFab) readAllFab.addEventListener('click', onReadAllClick);

window.addEventListener('scroll', readScroll, { passive: true });
cleanupFns.push(() => window.removeEventListener('scroll', readScroll));
penCanvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

let resizeRaf = 0;
let lastObservedW = 0;
let lastObservedH = 0;
const ro = new ResizeObserver((entries) => {
  const cr = entries[0]?.contentRect;
  const nw = cr ? Math.round(cr.width) : 0;
  const nh = cr ? Math.round(cr.height) : 0;
  // Ignore sub-pixel / iOS URL-bar height twitches so diary text never jumps or resets mid-scroll
  if (lastObservedW > 0 && Math.abs(nw - lastObservedW) <= 2 && Math.abs(nh - lastObservedH) <= 8) {
    return;
  }
  lastObservedW = nw;
  lastObservedH = nh;
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    if (isMobileDiary) return;
    measureAndCompileTimeline();
    readScroll();
    applyWritingState(smoothProgress, 0.016, performance.now() * 0.001, true);
  });
});
ro.observe(diarySheet);

// Apply instant readable layout immediately on mobile (zero flash/desync waiting for fonts!)
if (isMobileDiary) {
  diaryRunway.classList.add('mobile-instant', 'read-all-mode');
  if (readAllBtn) readAllBtn.style.display = 'none';
  if (readAllFab) readAllFab.style.display = 'none';
  if (progressRail) progressRail.style.display = 'none';
  sigPath.style.strokeDashoffset = '0';
  glyphRecords.forEach((rec) => {
    if (!rec.isSpace) {
      rec.el.style.opacity = '1';
      rec.el.style.clipPath = 'none';
      rec.el.classList.remove('wet');
    }
  });
  marginNotes.forEach((m) => {
    m.el.classList.add('active');
    if (m.path) m.path.style.strokeDashoffset = '0';
  });
  blackEmperorEgg.classList.add('revealed');
}

Promise.race([
  Promise.all([
    document.fonts.load(`400 22px ${getResolvedFont('--font-charm', '"Charm"')}`).catch(() => {}),
    document.fonts.load(`700 28px ${getResolvedFont('--font-charm', '"Charm"')}`).catch(() => {}),
    document.fonts.load(`italic 500 15px ${getResolvedFont('--font-cormorant-garamond', '"Cormorant Garamond"')}`).catch(() => {})
  ]),
  new Promise((r) => setTimeout(r, 1400))
]).then(() => {
  if (disposed) return;
  if (isMobileDiary) {
    // Pure static DOM on mobile: zero rAF loop, zero WebGL memory, 100% synced & reload-free!
    return;
  }
  measureAndCompileTimeline();
  if (reduceMotion) {
    applyWritingState(1, 0.016, 0, true);
    return;
  }
  readScroll();
  smoothProgress = targetProgress;
  applyWritingState(smoothProgress, 0.016, performance.now() * 0.001, true);

  let prevNow = performance.now();
  let aboutRaf = 0;
  let aboutActive = false;
  function loop(now) {
    if (!aboutActive || disposed) return;
    const dt = clamp((now - prevNow) * 0.001, 0.001, 0.05);
    prevNow = now;
    const diff = targetProgress - smoothProgress;
    if (Math.abs(diff) > 0.00005) {
      smoothProgress += diff * (1 - Math.exp(-dt * 22));
    } else {
      smoothProgress = targetProgress;
    }
    applyWritingState(smoothProgress, dt, now * 0.001, false);
    aboutRaf = requestAnimationFrame(loop);
  }

  const detachVis = attachStageVisibility(sectionEl, {
    resume() {
      if (aboutActive || disposed) return;
      aboutActive = true;
      prevNow = performance.now();
      readScroll();
      aboutRaf = requestAnimationFrame(loop);
    },
    pause() {
      aboutActive = false;
      cancelAnimationFrame(aboutRaf);
      if (progressRail) progressRail.style.opacity = '0';
      const fab = document.getElementById('readAllFab');
      if (fab) fab.classList.remove('visible');
    },
  });

  cleanupFns.push(() => {
    detachVis();
    cancelAnimationFrame(aboutRaf);
  });
});

  cleanupFns.push(() => {
    disposed = true;
    ro.disconnect();
    cancelAnimationFrame(resizeRaf);
    blackEmperorEgg.removeEventListener('click', onEmperorClick);
    readAllBtn.removeEventListener('click', onReadAllClick);
    if (readAllFab) readAllFab.removeEventListener('click', onReadAllClick);
    if (desk3D && desk3D.dispose) desk3D.dispose();
  });

  return () => {
    disposed = true;
    for (const fn of cleanupFns) {
      try { fn(); } catch {}
    }
  };
}
