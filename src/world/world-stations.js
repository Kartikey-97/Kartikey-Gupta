import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, loadFirstImage } from '@/engine/shared/canvas-utils';
import { DIARY_MARGIN_NOTES, DIARY_PARAGRAPHS, buildLiveDiaryDate } from '@/content/diary';
import { PROJECT_ARTIFACTS } from '@/content/projects';
import { compileArtworkPBR } from '@/sections/hero/engine/tarot-pbr';
import { createRoundedRectShape, createSculptedFaceGeometry } from '@/sections/hero/engine/card-geometry';
import { getStrokeForChar, sampleGlyphStroke } from '@/sections/about/engine/glyph-strokes';
import {
  createVictorianBarrelPBR,
  createEngravedNibTextures,
  createCurvedNibGeometry,
  create3DDeskLantern,
} from '@/sections/about/engine/pen-and-lantern';
import { create3DDeskClutter } from '@/sections/about/engine/desk-clutter';
import { createFallbackPaperUrl } from '@/sections/about/engine/paper-textures';
import {
  THEMES,
  createFallbackStoneCanvas,
  createSeamlessEdgeStonePBR,
  extractSteleContour,
  createSculptedSteleGeometries,
  compileSteleFrontPBR,
  compileSteleBackPBR,
} from '@/sections/stack/engine/stele-pbr';
import {
  createFrankMushroomColonies,
  createCrumblingCornerShards,
} from '@/sections/stack/engine/mushrooms';
import {
  drawCleanCropped,
  createFallbackLeatherCanvas,
  createFallbackPaperCanvas,
  createStackedPagesEdgeTexture,
  createLeatherGussetPBR,
  compilePocketMaps,
  compileRearCoverMaps,
  compileInteriorBoardMaps,
  compilePaperDossierMaps,
  compilePaperBackTexture,
  compileTabTexture,
} from '@/sections/projects/engine/folio-pbr';
import {
  createRoundedRectShape as createFolioRectShape,
  createPocketShape,
  createNormalizedShapeFace,
  createCurvedPaperGeometry,
  createBrassCornerMesh,
  createErrorPathwayMedallion,
} from '@/sections/projects/engine/folio-geometry';
import {
  createOrnateMirrorBackPBR,
  createFallbackMirrorFrameCanvas,
  compileMirrorFramePBR,
  createTrue3DMonocle,
} from '@/sections/contact/engine/mirror-pbr';
import { createLiveMirrorGlassCanvas } from '@/sections/contact/engine/mirror-glass';
import { create3DFrankMushrooms } from '@/sections/contact/engine/frank-mushrooms-3d';
import { WORLD_ANCHORS } from './world-spline';

/* =========================================================================
   STATION 0 — MONUMENTAL SCULPTED 3D TAROT CARD (Matches Classic / Scale!)
   ========================================================================= */
export function buildCardStation(renderer, disposables) {
  const root = new THREE.Group();
  root.position.copy(WORLD_ANCHORS.card);
  const tiltGroup = new THREE.Group();
  const flipGroup = new THREE.Group();
  tiltGroup.add(flipGroup);
  root.add(tiltGroup);

  let hitMesh = null;

  async function loadArt() {
    const [frontRes, backRes] = await Promise.all([
      loadFirstImage(['/assets/seer-front.webp']),
      loadFirstImage(['/assets/fool-back.webp']),
    ]);
    const fImg = frontRes?.img || backRes?.img;
    const bImg = backRes?.img || frontRes?.img;
    if (!fImg || !bImg) return;

    const frontMaps = compileArtworkPBR(fImg, renderer, 'illustrated-seer', 0.0);
    const backMaps = compileArtworkPBR(bImg, renderer, 'fool-reverse', 0.0);

    const cardW = 2.65;
    const cardH = cardW / backMaps.aspect;
    const cardR = 0.086;
    const cardDepth = 0.054;
    const bevelT = 0.013;

    const bodyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(cardW, cardH, cardR), {
      depth: cardDepth, bevelEnabled: true, bevelThickness: bevelT, bevelSize: 0.013, bevelSegments: 3, curveSegments: 16,
    });
    bodyGeo.translate(0, 0, -cardDepth / 2);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xb99352, metalness: 0.88, roughness: 0.25, fog: false });
    flipGroup.add(new THREE.Mesh(bodyGeo, edgeMat));

    const makeFaceMat = (maps) =>
      new THREE.MeshPhysicalMaterial({
        map: maps.map, normalMap: maps.normalMap, normalScale: new THREE.Vector2(1.20, 1.20),
        roughnessMap: maps.roughnessMap, roughness: 1.0, metalnessMap: maps.metalnessMap, metalness: 1.0,
        emissive: new THREE.Color(0xfff0cf), emissiveMap: maps.emissiveMap, emissiveIntensity: 0.45,
        clearcoat: 0.12, clearcoatRoughness: 0.46, fog: false,
      });

    const zOff = cardDepth / 2 + bevelT + 0.002;
    const foolGeo = createSculptedFaceGeometry(cardW, cardH, cardR, backMaps.macroHeight, backMaps.w, backMaps.h, 0.016);
    const foolMat = makeFaceMat(backMaps);
    const foolMesh = new THREE.Mesh(foolGeo, foolMat);
    foolMesh.position.z = zOff;
    flipGroup.add(foolMesh);

    const seerGeo = createSculptedFaceGeometry(cardW, cardH, cardR, frontMaps.macroHeight, frontMaps.w, frontMaps.h, 0.016);
    const seerMat = makeFaceMat(frontMaps);
    const seerMesh = new THREE.Mesh(seerGeo, seerMat);
    seerMesh.position.z = -zOff;
    seerMesh.rotation.y = Math.PI;
    flipGroup.add(seerMesh);

    const hGeo = new THREE.PlaneGeometry(cardW, cardH);
    const hMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false, side: THREE.DoubleSide });
    hitMesh = new THREE.Mesh(hGeo, hMat);
    hitMesh.userData.station = 'card';
    flipGroup.add(hitMesh);

    disposables.push(
      bodyGeo, edgeMat, foolGeo, foolMat, seerGeo, seerMat, hGeo, hMat,
      frontMaps.map, frontMaps.normalMap, frontMaps.roughnessMap, frontMaps.metalnessMap, frontMaps.emissiveMap,
      backMaps.map, backMaps.normalMap, backMaps.roughnessMap, backMaps.metalnessMap, backMaps.emissiveMap
    );
  }

  return { root, tiltGroup, flipGroup, getHitTargets: () => (hitMesh ? [hitMesh] : []), loadArt };
}

/* =========================================================================
   STATION 1 — FULL-CRAFT STUDY DESK (UPRIGHT LANTERN, REAL FOUNTAIN PEN,
   SMOOTH PIXEL-BY-PIXEL CALLIGRAPHIC INK REVEAL & ZERO SIGNATURE OVERLAP!)
   ========================================================================= */
function wrapText(ctx, text, maxW) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function buildDeskStation(renderer, disposables) {
  const root = new THREE.Group();
  root.position.copy(WORLD_ANCHORS.desk);

  // Larger lush archival parchment sheet filling our ~77° drafting overhead view!
  const SHEET_W = 7.6;
  const SHEET_H = 4.75;

  const PW = 1536;
  const PH = 960;
  const baseCv = makeCanvas(PW, PH);
  const bctx = baseCv.getContext('2d');
  const inkCv = makeCanvas(PW, PH);
  const ictx = inkCv.getContext('2d');
  const paperCv = makeCanvas(PW, PH);
  const pctx = paperCv.getContext('2d');

  const paperTex = new THREE.CanvasTexture(paperCv);
  paperTex.colorSpace = THREE.SRGBColorSpace;
  paperTex.generateMipmaps = false;
  paperTex.minFilter = THREE.LinearFilter;
  paperTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  disposables.push(paperTex);

  const paperGeo = new THREE.PlaneGeometry(SHEET_W, SHEET_H);
  paperGeo.rotateX(-Math.PI / 2);
  const paperMesh = new THREE.Mesh(paperGeo, new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.90, metalness: 0.02 }));
  paperMesh.position.set(0, 0.044, 0);
  paperMesh.userData.station = 'desk';
  root.add(paperMesh);

  // 3D Escaping Ink Letters Group for the Black Emperor Easter Egg!
  const escapingGroup = new THREE.Group();
  root.add(escapingGroup);
  const sharedLetterGeo = new THREE.PlaneGeometry(0.28, 0.28);
  sharedLetterGeo.rotateX(-Math.PI / 2);
  let activeEscapers = [];
  let emperorHover = false;
  let emperorDistortEnd = 0;
  let corruptionLevel = 0;
  let lastDiaryProg = 0;
  disposables.push(sharedLetterGeo);

  function spawnEscapingLetters(nowSec) {
    activeEscapers.forEach((e) => { escapingGroup.remove(e.mesh); e.mat.dispose(); e.tex.dispose(); });
    activeEscapers = [];
    const chars = ['D', 'i', 's', 't', 'o', 'r', 't', 'B', 'l', 'a', 'c', 'k', 'L', 'a', 'w'];
    for (let i = 0; i < 14; i++) {
      const ch = chars[i % chars.length];
      const cv = makeCanvas(96, 96);
      const c = cv.getContext('2d');
      c.clearRect(0, 0, 96, 96);
      c.font = '600 58px "Charm", "Cormorant Garamond", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#120d0a';
      c.fillText(ch, 48, 50);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.28, roughness: 0.3, metalness: 0.2,
        emissive: new THREE.Color(0x2856c8), emissiveIntensity: 0.45,
        side: THREE.DoubleSide, transparent: true,
      });
      const mesh = new THREE.Mesh(sharedLetterGeo, mat);
      const bx = -2.4 + (i % 7) * 0.68 + ((i * 19) % 10 - 5) * 0.04;
      const bz = -1.15 + Math.floor(i / 7) * 1.15 + ((i * 13) % 10 - 5) * 0.06;
      mesh.position.set(bx, 0.06, bz);
      escapingGroup.add(mesh);
      activeEscapers.push({
        mesh, mat, tex, bx, bz,
        startSec: nowSec + i * 0.045,
        dur: 2.85,
        dx: (Math.sin(i * 2.3) * 0.85),
        dz: (Math.cos(i * 1.7) * 0.72),
        peakY: 0.65 + (i % 4) * 0.24,
        rotY: (i % 2 ? 1 : -1) * (1.2 + (i % 3) * 0.5),
        tiltX: (i % 2 ? 0.65 : -0.55),
      });
    }
  }

  const underGeo = new THREE.PlaneGeometry(SHEET_W, SHEET_H);
  underGeo.rotateX(-Math.PI / 2);
  const underMesh = new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ color: 0xae9c7e, roughness: 0.96 }));
  underMesh.position.set(0.07, 0.038, 0.05);
  underMesh.rotation.y = -0.016;
  root.add(underMesh);
  disposables.push(paperGeo, paperMesh.material, underGeo, underMesh.material);

  const liveDate = buildLiveDiaryDate(new Date());
  let paperBgImg = null;
  let baseDirty = true;
  let lineLayout = [];
  let totalSpanPx = 1;
  let sigInfo = { x0: 760, x1: 1030, y: PH - 84, text: '— Kartikey' };
  let lastBucket = -1;
  let lastUploadMs = 0;

  // Rebuild both static aged paper (baseCv) AND pre-baked crisp calligraphy (inkCv) ONCE!
  function rebuildPaperAndInk() {
    if (paperBgImg && paperBgImg.complete) {
      drawCleanCropped(bctx, paperBgImg, PW, PH, 0.07);
    } else {
      bctx.fillStyle = '#d4c5a8';
      bctx.fillRect(0, 0, PW, PH);
    }
    const vig = bctx.createRadialGradient(PW * 0.42, PH * 0.42, 120, PW * 0.5, PH * 0.5, PW * 0.64);
    vig.addColorStop(0, 'rgba(255,248,232,0.14)');
    vig.addColorStop(1, 'rgba(24,15,8,0.34)');
    bctx.fillStyle = vig;
    bctx.fillRect(0, 0, PW, PH);

    // Ruled ledger lines
    bctx.strokeStyle = 'rgba(72, 52, 28, 0.14)';
    bctx.lineWidth = 1.4;
    for (let y = 156; y < PH - 54; y += 48) {
      bctx.beginPath(); bctx.moveTo(84, y); bctx.lineTo(PW - 74, y); bctx.stroke();
    }
    bctx.strokeStyle = 'rgba(58,42,24,0.30)';
    bctx.lineWidth = 1.8;
    bctx.strokeRect(32, 32, PW - 64, PH - 64);
    bctx.strokeStyle = 'rgba(123,38,30,0.28)';
    bctx.beginPath(); bctx.moveTo(1096, 140); bctx.lineTo(1096, PH - 60); bctx.stroke();

    bctx.font = '500 18px "JetBrains Mono", monospace';
    bctx.fillStyle = 'rgba(74, 56, 36, 0.72)';
    bctx.textAlign = 'left';
    bctx.fillText(liveDate.folioStamp, 240, 102);
    bctx.textAlign = 'right';
    bctx.fillText('DESK LEDGER · IRON-GALL INK', PW - 180, 102);
    bctx.strokeStyle = 'rgba(58,42,24,0.32)';
    bctx.beginPath(); bctx.moveTo(84, 124); bctx.lineTo(PW - 84, 124); bctx.stroke();

    // Bake complete calligraphy onto transparent inkCv & measure exact per-line pixel spans
    ictx.clearRect(0, 0, PW, PH);
    ictx.textAlign = 'left';
    ictx.textBaseline = 'alphabetic';

    const allBlocks = [
      { text: liveDate.handwritten, isDate: true },
      ...DIARY_PARAGRAPHS.map((p) => ({ text: p, isDate: false })),
    ];

    lineLayout = [];
    const LEFT_X = 112;
    const MAX_LINE_W = 940;
    let cy = 192;
    let cumSpan = 0;

    for (const blk of allBlocks) {
      const fontSpec = blk.isDate ? '700 46px "Charm", Georgia, serif' : '400 32px "Charm", Georgia, serif';
      const lineStep = blk.isDate ? 54 : 43;
      ictx.font = fontSpec;
      ictx.fillStyle = '#1d140c';
      const wrapped = wrapText(ictx, blk.text, MAX_LINE_W);
      for (const ln of wrapped) {
        const w = Math.max(12, ictx.measureText(ln).width);
        ictx.fillText(ln, LEFT_X, cy);
        const yTop = cy - (blk.isDate ? 42 : 31);
        const yBot = cy + (blk.isDate ? 18 : 15);
        lineLayout.push({
          text: ln,
          x0: LEFT_X,
          x1: LEFT_X + w,
          w,
          y: cy,
          yTop,
          yBot,
          spanStart: cumSpan,
          spanEnd: cumSpan + w,
          isDate: blk.isDate,
        });
        cumSpan += w;
        cy += lineStep;
      }
      cy += blk.isDate ? 16 : 18;
    }

    // Dynamically place "— Kartikey" CLEANLY BELOW the final measured line (guaranteed ZERO collision in Safari!)
    const lastLineY = lineLayout.length ? lineLayout[lineLayout.length - 1].y : PH - 140;
    const sigY = clamp(lastLineY + 62, 680, PH - 56);
    ictx.font = 'italic 700 54px "Charm", Georgia, serif';
    ictx.fillStyle = '#181009';
    const sigText = '— Kartikey';
    const sigW = ictx.measureText(sigText).width;
    const sigX0 = Math.min(1044 - sigW, 748);
    ictx.fillText(sigText, sigX0, sigY);
    sigInfo = {
      text: sigText,
      x0: sigX0,
      x1: sigX0 + sigW,
      w: sigW,
      y: sigY,
      yTop: sigY - 50,
      yBot: sigY + 22,
    };

    totalSpanPx = Math.max(1, cumSpan);
    baseDirty = false;
    lastBucket = -1;
  }

  // Re-bake as soon as Charm webfont finishes loading so Safari metrics are 100% exact!
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { baseDirty = true; });
  }

  const fallbackImg = new Image();
  fallbackImg.onload = () => { if (!paperBgImg) { paperBgImg = fallbackImg; baseDirty = true; } };
  fallbackImg.src = createFallbackPaperUrl();

  const realImg = new Image();
  realImg.onload = () => { paperBgImg = realImg; baseDirty = true; };
  realImg.src = '/assets/archival-paper.webp';

  // --- UPRIGHT 3D VICTORIAN DESK LANTERN (Stands 100% upright ON desk, clear of top-left HUD text!) ---
  const lantern = create3DDeskLantern();
  lantern.group.rotation.order = 'YXZ';
  lantern.group.rotation.set(-Math.PI / 2, 0.28, 0);
  lantern.group.scale.setScalar(0.86);
  lantern.group.position.set(-SHEET_W * 0.555, 0.044, -SHEET_H * 0.28);
  root.add(lantern.group);

  // --- FULL-SCALE 3D DESK CLUTTER (Compass, Coins, Memo, Inkwell, Monocle, Key, Stamp, Wax Seal) ---
  const clutter = create3DDeskClutter(renderer);
  clutter.group.rotation.x = -Math.PI / 2;
  clutter.group.position.set(0, 0.050, 0);
  root.add(clutter.group);

  // --- REAL FULL-DETAIL VICTORIAN FOUNTAIN PEN (Matches Classic / LatheGeometry Craft!) ---
  const penPivot = new THREE.Group();
  const barrelPBR = createVictorianBarrelPBR(renderer);
  const nibTex = createEngravedNibTextures(renderer);

  const barrelMat = new THREE.MeshPhysicalMaterial({
    map: barrelPBR.map, normalMap: barrelPBR.normalMap, normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: barrelPBR.roughnessMap, roughness: 1.0, metalnessMap: barrelPBR.metalnessMap, metalness: 1.0,
    clearcoat: 0.65, clearcoatRoughness: 0.18,
  });
  const gripMat = new THREE.MeshPhysicalMaterial({ color: 0x1b130e, roughness: 0.34, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.24 });
  const feedMat = new THREE.MeshStandardMaterial({ color: 0x0e0c0a, roughness: 0.78, metalness: 0.08 });
  const nibMat = new THREE.MeshStandardMaterial({
    map: nibTex.map, bumpMap: nibTex.bumpMap, bumpScale: 0.009,
    color: 0xf4d692, metalness: 0.94, roughness: 0.20, side: THREE.DoubleSide,
  });
  const brassTrimMat = new THREE.MeshStandardMaterial({ color: 0xdab66c, metalness: 0.94, roughness: 0.22 });
  const iridiumMat = new THREE.MeshStandardMaterial({ color: 0x2d2722, metalness: 0.92, roughness: 0.16 });

  const tipBead = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 12), iridiumMat);
  tipBead.position.set(0, 0.013, 0);
  const nibMesh = new THREE.Mesh(createCurvedNibGeometry(), nibMat);
  const feedMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.12), new THREE.Vector2(0.048, 0.22),
    new THREE.Vector2(0.095, 0.56), new THREE.Vector2(0.114, 0.88),
  ], 16), feedMat);
  feedMesh.scale.set(0.95, 1, 0.65); feedMesh.position.z = -0.025;

  const gripMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.120, 0.84), new THREE.Vector2(0.132, 0.90),
    new THREE.Vector2(0.118, 1.18), new THREE.Vector2(0.138, 1.46),
    new THREE.Vector2(0.168, 1.64), new THREE.Vector2(0.178, 1.66),
  ], 24), gripMat);
  const frontCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.126, 0.06, 24), brassTrimMat);
  frontCollar.position.y = 0.885;
  const centerBand = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.178, 1.64), new THREE.Vector2(0.198, 1.68),
    new THREE.Vector2(0.186, 1.72), new THREE.Vector2(0.205, 1.76),
    new THREE.Vector2(0.205, 1.90), new THREE.Vector2(0.186, 1.94),
    new THREE.Vector2(0.198, 1.98), new THREE.Vector2(0.186, 2.02),
  ], 28), brassTrimMat);
  const barrelMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.186, 2.01), new THREE.Vector2(0.204, 2.40),
    new THREE.Vector2(0.210, 3.22), new THREE.Vector2(0.200, 4.26),
    new THREE.Vector2(0.178, 5.16), new THREE.Vector2(0.154, 5.72),
  ], 32), barrelMat);
  const finialMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.155, 5.70), new THREE.Vector2(0.168, 5.76),
    new THREE.Vector2(0.156, 5.83), new THREE.Vector2(0.146, 5.95),
    new THREE.Vector2(0.105, 6.08), new THREE.Vector2(0.042, 6.16),
    new THREE.Vector2(0.001, 6.19),
  ], 24), brassTrimMat);
  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 5.76, 0.15), new THREE.Vector3(0, 5.65, 0.24),
    new THREE.Vector3(0, 4.85, 0.26), new THREE.Vector3(0, 4.10, 0.245),
    new THREE.Vector3(0, 3.92, 0.218),
  ]);
  const clipMesh = new THREE.Mesh(new THREE.TubeGeometry(clipCurve, 20, 0.025, 8, false), brassTrimMat);
  clipMesh.scale.set(1.45, 1, 0.65);

  penPivot.add(tipBead, nibMesh, feedMesh, gripMesh, frontCollar, centerBand, barrelMesh, finialMesh, clipMesh);
  penPivot.scale.setScalar(0.76);
  root.add(penPivot);

  disposables.push(
    barrelMat, gripMat, feedMat, nibMat, brassTrimMat, iridiumMat,
    tipBead.geometry, nibMesh.geometry, feedMesh.geometry, gripMesh.geometry,
    frontCollar.geometry, centerBand.geometry, barrelMesh.geometry, finialMesh.geometry, clipMesh.geometry,
    barrelPBR.map, barrelPBR.normalMap, barrelPBR.roughnessMap, barrelPBR.metalnessMap, nibTex.map, nibTex.bumpMap
  );

  // Reusable math scratch vectors (ZERO per-frame GC allocations!)
  const _penPos = new THREE.Vector3();
  const _axis = new THREE.Vector3();
  const _hint = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _top = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  let nibWorldX = 2.6;
  let nibWorldZ = -1.6;
  let nibLift = 0.06;
  let activeStrokeDx = 0;
  let activeStrokeDz = 0;

  function paintDiary(progress, nowMs, force = false) {
    if (baseDirty) rebuildPaperAndInk();
    const p = clamp(progress, 0, 1);

    // Update exact nib target EVERY frame (so 3D fountain pen motion is silky 60fps!)
    const bodyProg = clamp(p / 0.90, 0, 1);
    const sigProg = smoothstep(0.90, 1.0, p);
    const cursorSpan = bodyProg * totalSpanPx;

    let tipPxX = PW - 210;
    let tipPxY = 128;
    let curChar = 'a';
    let charFrac = 0;
    let isWriting = false;

    if (p <= 0.01) {
      // Resting poised beside the glass inkwell in upper-right corner
      tipPxX = PW - 205;
      tipPxY = 148;
      nibLift = 0.14;
    } else if (bodyProg < 1.0) {
      isWriting = true;
      nibLift = 0.0;
      for (let i = 0; i < lineLayout.length; i++) {
        const ln = lineLayout[i];
        if (cursorSpan <= ln.spanEnd || i === lineLayout.length - 1) {
          const localPx = clamp(cursorSpan - ln.spanStart, 0, ln.w);
          const frac = localPx / Math.max(1, ln.w);
          const cFloat = frac * ln.text.length;
          const cIdx = clamp(Math.floor(cFloat), 0, Math.max(0, ln.text.length - 1));
          curChar = ln.text[cIdx] || 'e';
          charFrac = cFloat - Math.floor(cFloat);
          tipPxX = ln.x0 + localPx;
          tipPxY = ln.y - (ln.isDate ? 8 : 5);
          break;
        }
      }
    } else if (sigProg < 0.995) {
      isWriting = true;
      nibLift = 0.0;
      const localPx = sigProg * sigInfo.w;
      tipPxX = sigInfo.x0 + localPx;
      tipPxY = sigInfo.y - 10;
      const cIdx = clamp(Math.floor(sigProg * sigInfo.text.length), 0, sigInfo.text.length - 1);
      curChar = sigInfo.text[cIdx] || 'k';
      charFrac = (sigProg * sigInfo.text.length) % 1;
    } else {
      // Finished! Rest pen gracefully right beside the completed signature
      tipPxX = sigInfo.x1 + 52;
      tipPxY = sigInfo.y + 8;
      nibLift = 0.08;
    }

    // Authentic organic glyph stroke calligraphy micro-wiggle (including hop lifts for i/j/t)!
    if (isWriting && curChar !== ' ') {
      const pt = sampleGlyphStroke({ stroke: getStrokeForChar(curChar), x: 0, y: 0, w: 1, h: 1 }, charFrac);
      activeStrokeDx = (pt.x - 0.5) * 0.07;
      activeStrokeDz = (pt.y - 0.55) * 0.085;
      nibLift = pt.lift * 0.14;
    } else {
      activeStrokeDx = 0;
      activeStrokeDz = 0;
    }

    nibWorldX = (tipPxX / PW - 0.5) * SHEET_W + activeStrokeDx;
    nibWorldZ = (tipPxY / PH - 0.5) * SHEET_H + activeStrokeDz;

    // Smooth ~30Hz pixel-by-pixel ink texture blit (pure drawImage -> ~0.3ms on Safari!)
    const bucket = Math.round(p * 420);
    if (!force && bucket === lastBucket) return;
    if (!force && p > 0.005 && p < 0.998 && nowMs - lastUploadMs < 32) return;

    lastBucket = bucket;
    lastUploadMs = nowMs;

    // 1. Instant static aged paper blit
    pctx.drawImage(baseCv, 0, 0);

    // 2. Smooth pixel-by-pixel line reveal from pre-baked inkCv!
    for (let i = 0; i < lineLayout.length; i++) {
      const ln = lineLayout[i];
      if (cursorSpan <= ln.spanStart) break;
      const revealW = Math.min(ln.w + 8, Math.ceil(cursorSpan - ln.spanStart) + 2);
      if (revealW > 0) {
        const sy = Math.max(0, Math.floor(ln.yTop));
        const sh = Math.min(PH - sy, Math.ceil(ln.yBot - sy));
        const sx = Math.max(0, Math.floor(ln.x0 - 4));
        const sw = Math.min(PW - sx, revealW + 6);
        pctx.drawImage(inkCv, sx, sy, sw, sh, sx, sy, sw, sh);
      }
    }

    // 3. Smooth margin notes fading in beside the main text
    DIARY_MARGIN_NOTES.forEach((note, idx) => {
      const alpha = smoothstep(note.start, note.end, p);
      if (alpha < 0.03) return;
      pctx.save();
      pctx.translate(1134, 224 + idx * 176);
      pctx.rotate(note.alt ? 0.025 : -0.028);
      pctx.globalAlpha = 0.86 * alpha;
      pctx.font = 'italic 500 25px "Cormorant Garamond", Georgia, serif';
      pctx.fillStyle = '#3b2919';
      wrapText(pctx, note.text, 300).forEach((ml, i) => pctx.fillText(ml, 0, i * 31));
      pctx.strokeStyle = 'rgba(123, 38, 30, 0.72)';
      pctx.lineWidth = 2.2;
      pctx.beginPath(); pctx.moveTo(0, 72); pctx.quadraticCurveTo(124, 78, 248 * alpha, 70); pctx.stroke();
      pctx.restore();
    });

    // 4. Smooth signature stroke reveal cleanly below the last measured line!
    if (sigProg > 0.01) {
      const sw = Math.min(PW - sigInfo.x0 + 8, Math.ceil(sigProg * (sigInfo.w + 14)));
      const sy = Math.max(0, Math.floor(sigInfo.yTop));
      const sh = Math.min(PH - sy, Math.ceil(sigInfo.yBot - sy));
      const sx = Math.max(0, Math.floor(sigInfo.x0 - 6));
      if (sw > 0 && sh > 0) {
        pctx.drawImage(inkCv, sx, sy, sw, sh, sx, sy, sw, sh);
      }
    }

    // 4.5 Silent Click-Only Black Emperor Emblem in the lower-right margin (revealed at p > 0.70!)
    const empAlpha = smoothstep(0.70, 0.96, p);
    if (empAlpha > 0.02) {
      pctx.save();
      pctx.translate(1280, 808);
      pctx.scale(0.56, 0.56);
      pctx.translate(-100, -105);
      pctx.globalAlpha = (emperorHover || corruptionLevel > 0.15 ? 0.88 : 0.42) * empAlpha;
      pctx.fillStyle = corruptionLevel > 0.2 ? '#16284c' : '#261a11';
      const paths = [
        'M100 10 L108 26 L100 42 L92 26 Z',
        'M90 30 L72 19 L76 34 L66 36 L78 46 L74 52 L88 47 L93 40 Z',
        'M110 30 L128 19 L124 34 L134 36 L122 46 L126 52 L112 47 L107 40 Z',
        'M100 45 L103 53 L111 56 L103 59 L100 67 L97 59 L89 56 L97 53 Z',
        'M74 82 C62 66, 52 46, 48 26 C57 42, 66 56, 72 64 L76 54 C79 65, 81 74, 83 80 Z',
        'M126 82 C138 66, 148 46, 152 26 C143 42, 134 56, 128 64 L124 54 C121 65, 119 74, 117 80 Z',
        'M68 92 C48 82, 30 70, 14 54 C20 74, 28 92, 42 104 L30 104 C40 116, 50 124, 62 128 L52 132 C60 136, 67 136, 74 134 C65 120, 64 106, 68 92 Z',
        'M132 92 C152 82, 170 70, 186 54 C180 74, 172 92, 158 104 L170 104 C160 116, 150 124, 138 128 L148 132 C140 136, 133 136, 126 134 C135 120, 136 106, 132 92 Z',
        'M100 69 C78 69, 62 85, 62 106 C62 123, 72 136, 86 141 C77 132, 74 118, 78 104 C82 90, 95 82, 108 84 C122 86, 130 98, 127 112 C125 122, 118 130, 108 134 C126 132, 138 119, 138 104 C138 84, 122 69, 100 69 Z',
        'M104 92 C94 92, 86 100, 88 111 C90 121, 101 127, 112 123 C119 120, 122 113, 120 106 C117 114, 110 117, 103 115 C97 113, 95 106, 98 101 C100 97, 105 96, 109 98 C108 94, 106 92, 104 92 Z',
        'M69 138 L52 174 L74 162 L85 186 L92 150 C83 148, 75 144, 69 138 Z',
        'M131 138 L148 174 L126 162 L104 198 L108 150 C117 148, 125 144, 131 138 Z',
      ];
      paths.forEach((d) => pctx.fill(new Path2D(d)));
      pctx.restore();
    }

    // 5. Subtle wet iron-gall ink bead directly beneath the moving nib tip!
    if (isWriting) {
      pctx.fillStyle = 'rgba(12, 8, 5, 0.55)';
      pctx.beginPath();
      pctx.arc(tipPxX, tipPxY + 4, 3.2, 0, Math.PI * 2);
      pctx.fill();
    }

    paperTex.needsUpdate = true;
  }

  function update(timeSec, diaryProg, nowMs) {
    lastDiaryProg = diaryProg;
    paintDiary(diaryProg, nowMs);

    // Smooth Black Emperor sapphire corruption transition on hover or click distortion!
    const distortActive = timeSec < emperorDistortEnd;
    const targetCorr = (emperorHover || distortActive) ? 1.0 : 0.0;
    corruptionLevel += (targetCorr - corruptionLevel) * 0.12;
    lantern.flameUniforms.uCorruption.value = corruptionLevel;

    if (activeEscapers.length > 0) {
      let anyAlive = false;
      for (const e of activeEscapers) {
        const u = clamp((timeSec - e.startSec) / e.dur, 0, 1);
        if (u < 1) anyAlive = true;
        const env = Math.pow(Math.sin(u * Math.PI), 1.25);
        e.mesh.position.set(e.bx + e.dx * env, 0.06 + e.peakY * env, e.bz + e.dz * env);
        e.mesh.rotation.set(e.tiltX * env, e.rotY * env, Math.sin(u * Math.PI * 2) * 0.25 * env);
        e.mat.opacity = u > 0.01 && u < 0.99 ? 0.95 : 0;
      }
      if (!anyAlive) {
        activeEscapers.forEach((e) => { escapingGroup.remove(e.mesh); e.mat.dispose(); e.tex.dispose(); });
        activeEscapers = [];
      }
    }

    // Living candle lantern flicker + warm/corrupt halo + rising internal sparks!
    const flicker = 0.90 + Math.sin(timeSec * 8.4) * 0.06 + Math.sin(timeSec * 17.2) * 0.035;
    lantern.flameUniforms.uTime.value = timeSec;
    lantern.flameUniforms.uFlicker.value = flicker;
    lantern.flameUniforms.uDraftLean.value = Math.sin(timeSec * 2.1) * 0.14;
    if (lantern.haloSprite) {
      lantern.haloSprite.scale.setScalar(1.32 * (0.84 + flicker * 0.22));
      lantern.haloSprite.material.opacity = clamp(0.72 * flicker, 0.28, 1.0);
      lantern.haloSprite.material.color.setHex(0xffc872).lerp(new THREE.Color(0x4b8cff), corruptionLevel);
    }
    if (lantern.emberPoints && lantern.emberSeeds) {
      const attr = lantern.emberPoints.geometry.attributes.position;
      for (let i = 0; i < lantern.emberSeeds.length; i++) {
        const s = lantern.emberSeeds[i];
        const cy = (timeSec * s.spd + s.off) % 1.0;
        attr.setXYZ(
          i,
          Math.cos(timeSec * 1.4 + s.a) * s.r * (0.4 + cy * 0.9),
          Math.sin(timeSec * 1.2 + s.a) * s.r * (0.4 + cy * 0.9),
          0.55 + cy * 0.92
        );
      }
      attr.needsUpdate = true;
    }

    // Full-scale weighty desk clutter arranged cleanly around our larger 7.6 × 4.75 parchment!
    clutter.update(timeSec, 940, 600, 170, 165, 1280, 930, 10.6, 7.6, 0.72, 875, 42);

    // Authentic 3D right-handed writing posture oriented over the horizontal XZ desk!
    const resting = diaryProg <= 0.01 || diaryProg >= 0.995;
    _penPos.set(nibWorldX, 0.052 + nibLift, nibWorldZ);
    penPivot.position.lerp(_penPos, 0.34);

    // Shaft points up-right & slightly toward viewer (+X, +Y, +Z) just like a real hand holding a fountain pen!
    const dirX = resting ? 0.62 : 0.56 + activeStrokeDx * 1.4;
    const dirY = resting ? 0.26 : 0.62 + Math.sin(timeSec * 12) * 0.015;
    const dirZ = resting ? 0.74 : 0.54 + activeStrokeDz * 1.2;
    _axis.set(dirX, dirY, dirZ).normalize();
    _hint.set(-0.22, 1.0, 0.28).normalize();
    _side.crossVectors(_axis, _hint).normalize();
    _top.crossVectors(_side, _axis).normalize();
    _mat4.makeBasis(_side, _axis, _top);
    penPivot.quaternion.setFromRotationMatrix(_mat4);
  }

  rebuildPaperAndInk();
  paintDiary(0.18, 0, true);

  return {
    root,
    update,
    getHitTargets: () => [paperMesh],
    isEmperorUV: (u, v) => lastDiaryProg > 0.72 && u >= 0.76 && u <= 0.91 && v >= 0.72 && v <= 0.94,
    setEmperorHover: (flag) => {
      if (emperorHover !== flag) {
        emperorHover = flag;
        lastBucket = -1;
      }
    },
    triggerBlackEmperor: (nowSec) => {
      if (lastDiaryProg <= 0.72) return false;
      emperorDistortEnd = nowSec + 3.1;
      lastBucket = -1;
      spawnEscapingLetters(nowSec);
      return true;
    },
    getCorruption: () => corruptionLevel,
    forceRedraw: () => { lastBucket = -1; lastUploadMs = 0; },
  };
}

/* =========================================================================
   STATION 2 — 3D BASALT & GOLD MONOLITH (Bolted to Stone Riser on Storm Peak!)
   ========================================================================= */
export function buildQuarryStation(renderer, disposables) {
  const root = new THREE.Group();
  root.position.copy(WORLD_ANCHORS.quarry);
  const tiltGroup = new THREE.Group();
  const turnGroup = new THREE.Group();
  tiltGroup.add(turnGroup);
  root.add(tiltGroup);

  const SLATE_W = 6.96, SLATE_H = 3.915, SLATE_DEPTH = 0.36, DISP_SCALE = 0.145;
  let hitMesh = null, currentHitZones = [], paintEmissiveFn = null, stormOverlayMat = null;

  function buildFromSource(stoneSource, isStelePhoto) {
    while (turnGroup.children.length > 0) turnGroup.remove(turnGroup.children[0]);
    const theme = THEMES.pale;
    const contourRads = extractSteleContour(stoneSource, isStelePhoto, SLATE_W, SLATE_H, 160);
    const frontPBR = compileSteleFrontPBR(stoneSource, isStelePhoto, theme, renderer);
    const backPBR = compileSteleBackPBR(stoneSource, isStelePhoto, theme, SLATE_W, SLATE_H, renderer);
    const edgePBR = createSeamlessEdgeStonePBR(stoneSource, isStelePhoto, theme, renderer);

    currentHitZones = frontPBR.hitZones;
    paintEmissiveFn = frontPBR.paintEmissive;

    const { frontGeo, backGeo, bodyGeo, zFace } = createSculptedSteleGeometries(
      SLATE_W, SLATE_H, SLATE_DEPTH, contourRads, frontPBR.dispHeight, frontPBR.W, frontPBR.H, DISP_SCALE
    );

    turnGroup.add(new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({
      map: edgePBR.map, normalMap: edgePBR.normalMap, normalScale: new THREE.Vector2(1.8, 1.8), color: theme.edgeColor, roughness: 0.92, metalness: 0.04,
    })));

    const front = new THREE.Mesh(frontGeo, new THREE.MeshStandardMaterial({
      map: frontPBR.map, normalMap: frontPBR.normalMap, normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: frontPBR.roughnessMap, roughness: 1.0, metalnessMap: frontPBR.metalnessMap, metalness: 1.0,
      emissive: new THREE.Color(0xffffff), emissiveMap: frontPBR.emissiveMap, emissiveIntensity: 1.0,
    }));
    front.position.z = zFace;
    turnGroup.add(front);

    if (frontPBR.stormGlowTex) {
      stormOverlayMat = new THREE.MeshBasicMaterial({ map: frontPBR.stormGlowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const so = new THREE.Mesh(frontGeo, stormOverlayMat); so.position.z = zFace + 0.004; turnGroup.add(so);
      disposables.push(stormOverlayMat, frontPBR.stormGlowTex);
    }

    const back = new THREE.Mesh(backGeo, new THREE.MeshStandardMaterial({
      map: backPBR.map, normalMap: backPBR.normalMap, normalScale: new THREE.Vector2(1.45, 1.45), roughness: 0.92, metalness: 0.05,
    }));
    back.position.z = -zFace; back.rotation.y = Math.PI; turnGroup.add(back);

    const hGeo = new THREE.PlaneGeometry(SLATE_W, SLATE_H);
    hitMesh = new THREE.Mesh(hGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false, side: THREE.DoubleSide }));
    hitMesh.position.z = zFace + 0.006; hitMesh.userData.station = 'quarry'; turnGroup.add(hitMesh);

    const fungi = createFrankMushroomColonies(zFace, renderer, disposables);
    turnGroup.add(fungi.group);

    const shardMat = new THREE.MeshStandardMaterial({ map: edgePBR.map, normalMap: edgePBR.normalMap, normalScale: new THREE.Vector2(1.9, 1.9), color: theme.shardColor, roughness: 0.94 });
    createCrumblingCornerShards(SLATE_W, SLATE_H, shardMat).forEach((s) => { turnGroup.add(s.mesh); disposables.push(s.geo); });

    if (!tiltGroup.userData.hasPedestal) {
      const pedMat = new THREE.MeshStandardMaterial({
        map: edgePBR.map, normalMap: edgePBR.normalMap, normalScale: new THREE.Vector2(1.4, 1.4),
        color: 0x5c6674, roughness: 0.88, metalness: 0.08,
      });
      const riserMat = new THREE.MeshStandardMaterial({
        map: edgePBR.map, normalMap: edgePBR.normalMap, normalScale: new THREE.Vector2(1.6, 1.6),
        color: 0x707b8a, roughness: 0.90, metalness: 0.06,
      });
      const pedTrimMat = new THREE.MeshStandardMaterial({ color: 0xb08b49, roughness: 0.42, metalness: 0.84 });
      const riser = new THREE.Mesh(new THREE.BoxGeometry(SLATE_W * 0.72, 0.34, 1.05), riserMat); riser.position.set(0, -SLATE_H * 0.5 - 0.15, -0.05);
      const top = new THREE.Mesh(new THREE.BoxGeometry(SLATE_W * 0.82, 0.14, 1.4), pedMat); top.position.set(0, -SLATE_H * 0.5 - 0.36, -0.05);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(SLATE_W * 0.83, 0.028, 1.42), pedTrimMat); trim.position.set(0, -SLATE_H * 0.5 - 0.43, -0.05);
      const base = new THREE.Mesh(new THREE.BoxGeometry(SLATE_W * 0.98, 0.24, 1.9), pedMat); base.position.set(0, -SLATE_H * 0.5 - 0.56, -0.05);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(SLATE_W * 1.06, 0.56, 2.25), pedMat); plinth.position.set(0, -SLATE_H * 0.5 - 0.94, -0.05);
      tiltGroup.add(riser, top, trim, base, plinth);
      tiltGroup.userData.hasPedestal = true;
      tiltGroup.userData.pedMat = pedMat;
      tiltGroup.userData.riserMat = riserMat;
      disposables.push(pedMat, riserMat, pedTrimMat, riser.geometry, top.geometry, trim.geometry, base.geometry, plinth.geometry);
    } else if (tiltGroup.userData.pedMat && tiltGroup.userData.riserMat) {
      tiltGroup.userData.pedMat.map = edgePBR.map;
      tiltGroup.userData.pedMat.normalMap = edgePBR.normalMap;
      tiltGroup.userData.pedMat.needsUpdate = true;
      tiltGroup.userData.riserMat.map = edgePBR.map;
      tiltGroup.userData.riserMat.normalMap = edgePBR.normalMap;
      tiltGroup.userData.riserMat.needsUpdate = true;
    }

    disposables.push(
      frontGeo, backGeo, bodyGeo, hGeo, shardMat,
      frontPBR.map, frontPBR.normalMap, frontPBR.roughnessMap, frontPBR.metalnessMap, frontPBR.emissiveMap,
      backPBR.map, backPBR.normalMap, edgePBR.map, edgePBR.normalMap
    );
  }

  buildFromSource(createFallbackStoneCanvas(true), false);

  return {
    root, tiltGroup, turnGroup,
    getHitTargets: () => (hitMesh ? [hitMesh] : []),
    getHitZones: () => currentHitZones,
    setActiveTool: (id) => { if (paintEmissiveFn) paintEmissiveFn(id, false); },
    setStormPulse: (v) => { if (stormOverlayMat) stormOverlayMat.opacity = clamp(v, 0, 1); },
    loadArt: async () => { const res = await loadFirstImage(['/assets/slate-stele-pale.webp']); if (res?.img) buildFromSource(res.img, true); },
  };
}

/* =========================================================================
   STATION 3 — 3D LEATHER FOLIO (Grand Archive Rotunda)
   ========================================================================= */
export function buildArchiveStation(renderer, disposables) {
  const root = new THREE.Group();
  root.position.copy(WORLD_ANCHORS.archive);
  const tiltGroup = new THREE.Group();
  const turnGroup = new THREE.Group();
  tiltGroup.add(turnGroup);
  root.add(tiltGroup);

  let ornateSrc = null, plainSrc = createFallbackLeatherCanvas(), paperSrc = createFallbackPaperCanvas();
  let coverEls = PROJECT_ARTIFACTS.map(() => null);
  let grabbableMeshes = [], fileEntries = [];
  const FW = 6.2, FH = 3.55, POCKET_H = 1.94, POCKET_W = FW + 0.08, BACK_Z = -0.44, POCKET_Z = 0.36;

  function buildFolio() {
    while (turnGroup.children.length > 0) turnGroup.remove(turnGroup.children[0]);
    grabbableMeshes = []; fileEntries = [];

    const interiorMaps = compileInteriorBoardMaps(plainSrc, renderer);
    const rearCoverMaps = compileRearCoverMaps(plainSrc, renderer);
    const pocketMaps = compilePocketMaps(ornateSrc, plainSrc, Boolean(ornateSrc), renderer);
    const gussetPBR = createLeatherGussetPBR(renderer);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4b068, metalness: 0.88, roughness: 0.28 });
    const leatherEdgeMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2d, map: gussetPBR.map, normalMap: gussetPBR.normalMap, normalScale: new THREE.Vector2(0.28, 0.28), roughness: 0.82, metalness: 0.03 });
    const leatherGussetMat = new THREE.MeshStandardMaterial({ color: 0xdccbc0, map: gussetPBR.map, normalMap: gussetPBR.normalMap, normalScale: new THREE.Vector2(0.36, 0.36), roughness: 0.80, metalness: 0.04 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x7c1f1b, roughness: 0.65, metalness: 0.05, side: THREE.DoubleSide });

    const backShape = createFolioRectShape(FW, FH, 0.16);
    const backGeo = new THREE.ExtrudeGeometry(backShape, { depth: 0.068, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 3, curveSegments: 16 });
    backGeo.translate(0, 0, -0.034);
    const backBody = new THREE.Mesh(backGeo, leatherEdgeMat); backBody.position.set(0, -0.22, BACK_Z);
    turnGroup.add(backBody); grabbableMeshes.push(backBody);

    const backFaceGeo = createNormalizedShapeFace(backShape, FW, FH);
    const backFace = new THREE.Mesh(backFaceGeo, new THREE.MeshStandardMaterial({ map: interiorMaps.map, normalMap: interiorMaps.normalMap, roughness: 0.92 }));
    backFace.position.set(0, -0.22, BACK_Z + 0.057); turnGroup.add(backFace);

    const rearCover = new THREE.Mesh(backFaceGeo, new THREE.MeshStandardMaterial({
      map: rearCoverMaps.map, normalMap: rearCoverMaps.normalMap, roughnessMap: rearCoverMaps.roughnessMap, roughness: 1.0,
      metalnessMap: rearCoverMaps.metalnessMap, metalness: 1.0, emissive: new THREE.Color(0xffe7b3), emissiveMap: rearCoverMaps.emissiveMap, emissiveIntensity: 0.55,
    }));
    rearCover.position.set(0, -0.22, BACK_Z - 0.057); rearCover.rotation.y = Math.PI;
    turnGroup.add(rearCover); grabbableMeshes.push(rearCover);

    const med = createErrorPathwayMedallion(); med.scale.setScalar(1.48); med.position.set(0, -0.22 + FH * 0.07, BACK_Z - 0.062); med.rotation.y = Math.PI; turnGroup.add(med);

    const pocketY = -0.22 - FH / 2 + POCKET_H / 2 - 0.02;
    const gussetDepth = POCKET_Z - BACK_Z, gussetMidZ = (POCKET_Z + BACK_Z) * 0.5, gussetH = POCKET_H - 0.10;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(FW - 0.06, 0.075, gussetDepth + 0.02), leatherGussetMat);
    bot.position.set(0, pocketY - POCKET_H / 2 + 0.015, gussetMidZ); turnGroup.add(bot);

    [-1, 1].forEach((sign) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, gussetH, gussetDepth + 0.02), leatherGussetMat); side.position.set(sign * (FW * 0.5 - 0.02), pocketY, gussetMidZ); turnGroup.add(side);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, gussetDepth + 0.06), leatherEdgeMat); strap.position.set(sign * (FW * 0.5 + 0.035), pocketY + 0.24, gussetMidZ); turnGroup.add(strap);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.24), brassMat); buckle.position.set(sign * (FW * 0.5 + 0.048), pocketY + 0.24, gussetMidZ); turnGroup.add(buckle);
    });

    const paperW = 1.98, paperH = 2.74, PACKET_D = 0.132;
    const specs = [
      { x: -1.78, y: 0.22, z:  0.200, rotZ:  0.095, restTint: 1.00, curlSeed: 0.4 },
      { x:  0.00, y: 0.34, z: -0.020, rotZ: -0.012, restTint: 0.92, curlSeed: 1.9 },
      { x:  1.78, y: 0.26, z: -0.245, rotZ: -0.095, restTint: 0.85, curlSeed: 3.4 },
    ];
    const edgeTex = createStackedPagesEdgeTexture(renderer, false);
    const edgeTopTex = createStackedPagesEdgeTexture(renderer, true);
    const edgeMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.92 });
    const edgeTopMat = new THREE.MeshStandardMaterial({ map: edgeTopTex, roughness: 0.92 });
    const pktFaceMat = new THREE.MeshStandardMaterial({ color: 0xd8cab0, roughness: 0.94 });

    PROJECT_ARTIFACTS.forEach((art, idx) => {
      const sp = specs[idx];
      const fGrp = new THREE.Group(); fGrp.position.set(sp.x, sp.y, sp.z); fGrp.rotation.z = sp.rotZ;
      const pMaps = compilePaperDossierMaps(paperSrc, art, coverEls[idx], renderer);
      const backPaperTex = compilePaperBackTexture(paperSrc, art, renderer);
      const tabFrontTex = compileTabTexture(paperSrc, art.tab, renderer, false);

      const block = new THREE.Mesh(new THREE.BoxGeometry(paperW - 0.01, paperH - 0.01, PACKET_D), [edgeMat, edgeMat, edgeTopMat, edgeTopMat, pktFaceMat, pktFaceMat]);
      block.userData.station = 'archive'; block.userData.artifactIdx = idx; fGrp.add(block); grabbableMeshes.push(block);

      const mainGeo = createCurvedPaperGeometry(paperW, paperH, sp.curlSeed);
      const frontMesh = new THREE.Mesh(mainGeo, new THREE.MeshStandardMaterial({ map: pMaps.map, normalMap: pMaps.normalMap, normalScale: new THREE.Vector2(0.16, 0.16), color: new THREE.Color().setScalar(sp.restTint), roughness: 0.92, side: THREE.FrontSide }));
      frontMesh.position.z = PACKET_D * 0.5 + 0.008; frontMesh.userData.station = 'archive'; frontMesh.userData.artifactIdx = idx;
      fGrp.add(frontMesh); grabbableMeshes.push(frontMesh);

      const backMesh = new THREE.Mesh(mainGeo, new THREE.MeshStandardMaterial({ map: backPaperTex, roughness: 0.94, side: THREE.BackSide }));
      backMesh.position.z = -(PACKET_D * 0.5 + 0.008); fGrp.add(backMesh);

      const tabW = paperW * 0.56, tabH = 0.21;
      const tabShape = createFolioRectShape(tabW, tabH, 0.045);
      const tabGeo = createNormalizedShapeFace(tabShape, tabW, tabH);
      const tabMesh = new THREE.Mesh(tabGeo, new THREE.MeshStandardMaterial({ map: tabFrontTex, roughness: 0.92 }));
      tabMesh.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25) + 0.012);
      tabMesh.userData.station = 'archive'; tabMesh.userData.artifactIdx = idx; fGrp.add(tabMesh); grabbableMeshes.push(tabMesh);

      if (idx !== 1) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.22, 0.008), ribbonMat);
        rib.position.set(idx === 0 ? 0.54 : 0.46, paperH * 0.5 + 0.055, 0.004); rib.rotation.z = idx === 0 ? -0.14 : 0.08; fGrp.add(rib);
      }

      turnGroup.add(fGrp); fileEntries.push({ group: fGrp, spec: sp, lift: 0 });
      disposables.push(mainGeo, tabGeo, pMaps.map, pMaps.normalMap, backPaperTex, tabFrontTex);
    });

    const pocketShape = createPocketShape(POCKET_W, POCKET_H, 0.17);
    const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, { depth: 0.048, bevelEnabled: true, bevelThickness: 0.024, bevelSize: 0.024, bevelSegments: 4, curveSegments: 24 });
    pocketGeo.translate(0, 0, -0.024);
    const pocketBody = new THREE.Mesh(pocketGeo, leatherEdgeMat); pocketBody.position.set(0, pocketY, POCKET_Z);
    turnGroup.add(pocketBody); grabbableMeshes.push(pocketBody);

    const pFaceGeo = createNormalizedShapeFace(pocketShape, POCKET_W, POCKET_H);
    const pFace = new THREE.Mesh(pFaceGeo, new THREE.MeshStandardMaterial({
      map: pocketMaps.map, normalMap: pocketMaps.normalMap, normalScale: new THREE.Vector2(1.18, 1.18),
      roughnessMap: pocketMaps.roughnessMap, roughness: 1.0, metalnessMap: pocketMaps.metalnessMap, metalness: 1.0,
      emissive: new THREE.Color(0xffe7b3), emissiveMap: pocketMaps.emissiveMap, emissiveIntensity: 0.62,
    }));
    pFace.position.set(0, pocketY, POCKET_Z + 0.050); turnGroup.add(pFace); grabbableMeshes.push(pFace);

    const frontMed = createErrorPathwayMedallion();
    frontMed.position.set(POCKET_W * 0.37, pocketY - POCKET_H * 0.18, POCKET_Z + 0.058); turnGroup.add(frontMed);

    const tl = createBrassCornerMesh(0.36, 0.114, brassMat); tl.position.set(-FW / 2 - 0.015, -0.22 + FH / 2 + 0.015, BACK_Z); tl.rotation.z = -Math.PI / 2; turnGroup.add(tl);
    const tr = createBrassCornerMesh(0.36, 0.114, brassMat); tr.position.set(FW / 2 + 0.015, -0.22 + FH / 2 + 0.015, BACK_Z); tr.rotation.z = Math.PI; turnGroup.add(tr);

    disposables.push(
      backGeo, backFaceGeo, pocketGeo, pFaceGeo,
      interiorMaps.map, interiorMaps.normalMap,
      rearCoverMaps.map, rearCoverMaps.normalMap, rearCoverMaps.roughnessMap, rearCoverMaps.metalnessMap, rearCoverMaps.emissiveMap,
      pocketMaps.map, pocketMaps.normalMap, gussetPBR.map, gussetPBR.normalMap,
      edgeTex, edgeTopTex, edgeMat, edgeTopMat, pktFaceMat, brassMat, leatherEdgeMat, leatherGussetMat, ribbonMat
    );
  }

  buildFolio();

  return {
    root, tiltGroup, turnGroup,
    getHitTargets: () => grabbableMeshes,
    update: (dt, hoveredIdx) => {
      for (let i = 0; i < fileEntries.length; i++) {
        const f = fileEntries[i];
        const target = hoveredIdx === i ? 0.62 : 0;
        f.lift += (target - f.lift) * (1 - Math.exp(-dt * 12));
        f.group.position.y = f.spec.y + f.lift;
        f.group.rotation.z = lerp(f.spec.rotZ, f.spec.rotZ * 0.4, f.lift * 1.4);
      }
    },
    loadArt: async () => {
      const [orn, pln, ppr, ...covs] = await Promise.all([
        loadFirstImage(['/assets/folder-ornate-leather.webp']),
        loadFirstImage(['/assets/folder-leather.webp']),
        loadFirstImage(['/assets/archival-paper.webp']),
        ...PROJECT_ARTIFACTS.map((a) => loadFirstImage([a.media.coverImage || a.media.image])),
      ]);
      if (orn?.img) ornateSrc = orn.img;
      if (pln?.img) plainSrc = pln.img;
      if (ppr?.img) paperSrc = ppr.img;
      coverEls = covs.map((c) => c?.img || null);
      buildFolio();
    },
  };
}

/* =========================================================================
   STATION 4 — ANTIQUE SILVER MIRROR (Starlit Astral Parlor)
   ========================================================================= */
export function buildParlorStation(renderer, disposables, reduceMotion) {
  const root = new THREE.Group();
  root.position.copy(WORLD_ANCHORS.parlor);
  const tiltGroup = new THREE.Group();
  const turnGroup = new THREE.Group();
  tiltGroup.add(turnGroup);
  root.add(tiltGroup);

  const MIRROR_W = 3.55, MIRROR_H = 4.72;
  const glassEngine = createLiveMirrorGlassCanvas(renderer, reduceMotion, { drawTextInGlass: true });

  const ovalShape = new THREE.Shape();
  ovalShape.absellipse(0, -0.01, MIRROR_W * 0.372, MIRROR_H * 0.392, 0, Math.PI * 2, false, 0);
  const bodyGeo = new THREE.ExtrudeGeometry(ovalShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.024, bevelSegments: 3, curveSegments: 64 });
  bodyGeo.translate(0, 0, -0.23);
  turnGroup.add(new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: 0x2b2b2f, metalness: 0.86, roughness: 0.38 })));

  const backPBR = createOrnateMirrorBackPBR(renderer);
  const backGeo = new THREE.CircleGeometry(1, 72); backGeo.scale(MIRROR_W * 0.366, MIRROR_H * 0.386, 1);
  const backPlate = new THREE.Mesh(backGeo, new THREE.MeshStandardMaterial({
    map: backPBR.map, normalMap: backPBR.normalMap, normalScale: new THREE.Vector2(1.55, 1.55),
    roughnessMap: backPBR.roughnessMap, roughness: 1.0, metalnessMap: backPBR.metalnessMap, metalness: 1.0,
  }));
  backPlate.position.set(0, -0.01, -0.258); backPlate.rotation.y = Math.PI; turnGroup.add(backPlate);

  const glassGeo = new THREE.CircleGeometry(1, 72); glassGeo.scale(MIRROR_W * 0.318, MIRROR_H * 0.348, 1);
  const glassMesh = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({
    map: glassEngine.tex, emissive: new THREE.Color(0xffffff), emissiveMap: glassEngine.tex, emissiveIntensity: 0.98,
    roughness: 0.94, metalness: 0.02, envMapIntensity: 0.08,
  }));
  glassMesh.position.set(0, -0.01, -0.012); glassMesh.userData.station = 'parlor'; turnGroup.add(glassMesh);

  const textAnchor = new THREE.Object3D();
  textAnchor.position.set(0, -0.01, 0.006);
  turnGroup.add(textAnchor);

  let frameMesh = null;
  function mountFrame(src) {
    if (frameMesh) turnGroup.remove(frameMesh);
    const pbr = compileMirrorFramePBR(src, renderer);
    const fGeo = new THREE.PlaneGeometry(MIRROR_W, MIRROR_H, 56, 76);
    const pos = fGeo.attributes.position, uv = fGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const tx = clamp(Math.round(uv.getX(i) * (pbr.W - 1)), 0, pbr.W - 1);
      const ty = clamp(Math.round((1 - uv.getY(i)) * (pbr.H - 1)), 0, pbr.H - 1);
      pos.setZ(i, pbr.lum[ty * pbr.W + tx] * 0.085);
    }
    pos.needsUpdate = true; fGeo.computeVertexNormals();
    frameMesh = new THREE.Mesh(fGeo, new THREE.MeshStandardMaterial({
      map: pbr.map, color: 0xebe6dc, normalMap: pbr.normalMap, normalScale: new THREE.Vector2(1.65, 1.65),
      metalness: 0.85, roughness: 0.34, transparent: true, alphaTest: 0.18, side: THREE.DoubleSide,
    }));
    frameMesh.position.z = 0.018; frameMesh.userData.station = 'parlor'; turnGroup.add(frameMesh);
    disposables.push(fGeo, frameMesh.material, pbr.map, pbr.normalMap);
  }
  mountFrame(createFallbackMirrorFrameCanvas());

  const { group: monocle3D, backWrapHinge } = createTrue3DMonocle();
  monocle3D.visible = false; turnGroup.add(monocle3D);

  const mushrooms3D = create3DFrankMushrooms(renderer, disposables, MIRROR_W, MIRROR_H);
  turnGroup.add(mushrooms3D.group);

  disposables.push(bodyGeo, backGeo, glassGeo, backPBR.map, backPBR.normalMap, backPBR.roughnessMap, backPBR.metalnessMap);

  return {
    root, tiltGroup, turnGroup, textAnchor, glassEngine, monocle3D, backWrapHinge, mushrooms3D,
    getHitTargets: () => (frameMesh ? [glassMesh, frameMesh] : [glassMesh]),
    loadArt: async () => {
      const [res] = await Promise.all([
        loadFirstImage(['/assets/mirror-frame.webp']),
        mushrooms3D.loadTextures(),
      ]);
      if (res?.img) mountFrame(res.img);
    },
  };
}
