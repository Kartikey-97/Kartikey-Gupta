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
  const paperMesh = new THREE.Mesh(paperGeo, new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.92, metalness: 0.02 }));
  paperMesh.position.set(0, 0.044, 0);
  paperMesh.userData.station = 'desk';
  root.add(paperMesh);

  // Soft deep drop shadow grounding the parchment sheets & brass lantern heavily onto the leather blotter!
  const sheetShadowCv = makeCanvas(512, 320);
  {
    const sc = sheetShadowCv.getContext('2d');
    sc.clearRect(0, 0, 512, 320);
    sc.shadowColor = 'rgba(0, 0, 0, 0.88)';
    sc.shadowBlur = 32;
    sc.shadowOffsetX = 4;
    sc.shadowOffsetY = 8;
    sc.fillStyle = 'rgba(0, 0, 0, 0.78)';
    sc.fillRect(46, 36, 420, 248);
  }
  const sheetShadowTex = new THREE.CanvasTexture(sheetShadowCv);
  const sheetShadowMat = new THREE.MeshBasicMaterial({ map: sheetShadowTex, transparent: true, opacity: 0.90, depthWrite: false });
  const sheetShadowGeo = new THREE.PlaneGeometry(SHEET_W * 1.18, SHEET_H * 1.22);
  sheetShadowGeo.rotateX(-Math.PI / 2);
  const sheetShadowMesh = new THREE.Mesh(sheetShadowGeo, sheetShadowMat);
  sheetShadowMesh.position.set(0.08, 0.0365, 0.08);
  root.add(sheetShadowMesh);

  // Feathered radial shadow disc reusable for lantern base + floating lifted ink letters + pen shadow!
  const aoDiscCv = makeCanvas(128, 128);
  {
    const ac = aoDiscCv.getContext('2d');
    const g = ac.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
    g.addColorStop(0.5, 'rgba(0, 0, 0, 0.42)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ac.fillStyle = g;
    ac.fillRect(0, 0, 128, 128);
  }
  const aoDiscTex = new THREE.CanvasTexture(aoDiscCv);
  const aoDiscGeo = new THREE.PlaneGeometry(1, 1);
  aoDiscGeo.rotateX(-Math.PI / 2);
  const lanternShadowMat = new THREE.MeshBasicMaterial({ map: aoDiscTex, transparent: true, opacity: 0.82, depthWrite: false });
  const lanternShadowMesh = new THREE.Mesh(aoDiscGeo, lanternShadowMat);
  lanternShadowMesh.scale.set(1.95, 1, 1.95);
  lanternShadowMesh.position.set(-SHEET_W * 0.555 + 0.06, 0.0375, -SHEET_H * 0.28 + 0.06);
  root.add(lanternShadowMesh);

  const penShadowMat = new THREE.MeshBasicMaterial({ map: aoDiscTex, transparent: true, opacity: 0.36, depthWrite: false });
  const penShadowMesh = new THREE.Mesh(aoDiscGeo, penShadowMat);
  penShadowMesh.scale.set(0.55, 1, 0.32);
  penShadowMesh.position.set(2.5, 0.0455, -1.2);
  root.add(penShadowMesh);
  disposables.push(sheetShadowTex, sheetShadowMat, sheetShadowGeo, aoDiscTex, aoDiscGeo, lanternShadowMat, penShadowMat);

  // Classic-Grade 3D Escaping Ink Letters Group (peels REAL letters directly off the written diary sentences!)
  const escapingGroup = new THREE.Group();
  root.add(escapingGroup);
  const sharedLetterGeo = new THREE.PlaneGeometry(1, 1);
  sharedLetterGeo.rotateX(-Math.PI / 2);
  let activeEscapers = [];
  let emperorHover = false;
  let emperorDistortEnd = 0;
  let corruptionLevel = 0;
  let lastDiaryProg = 0;
  disposables.push(sharedLetterGeo);

  function clearEscapingLetters() {
    for (const e of activeEscapers) {
      escapingGroup.remove(e.group);
      escapingGroup.remove(e.shadow);
      e.mat.dispose();
      e.shadowMat.dispose();
      e.tex.dispose();
    }
    activeEscapers = [];
  }

  function spawnEscapingLetters(nowSec) {
    clearEscapingLetters();
    // Collect ALL currently written, non-space real glyphs on the parchment & Fisher-Yates shuffle randomly!
    const curU = clamp(lastDiaryProg, 0, 1) * totalTimelineUnits;
    const pool = [];
    for (let i = 0; i < glyphList.length; i++) {
      const g = glyphList[i];
      if (!g.isSpace && g.t1 > 0 && curU >= g.t1 && /[A-Za-z0-9]/.test(g.ch)) pool.push(i);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const count = Math.min(22, pool.length);
    const picked = pool.slice(0, count);

    picked.forEach((glyphIdx, i) => {
      const info = glyphList[glyphIdx];
      const cv = makeCanvas(128, 128);
      const c = cv.getContext('2d');
      c.clearRect(0, 0, 128, 128);
      c.font = `${info.weight} 72px "Charm", "Cormorant Garamond", Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#140e0a';
      c.fillText(info.ch, 64, 66);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.30,
        roughness: 0.28,
        metalness: 0.22,
        emissive: new THREE.Color(0x16327a),
        emissiveIntensity: 0.32,
        side: THREE.DoubleSide,
        transparent: true,
      });

      // Stack 3 micro-offset slices so every lifted ink glyph has real physical 3D thickness as it tumbles!
      const grp = new THREE.Group();
      for (let s = 0; s < 3; s++) {
        const m = new THREE.Mesh(sharedLetterGeo, mat);
        m.position.y = s * 0.012;
        grp.add(m);
      }
      const worldPerPx = SHEET_H / PH;
      const planeSize = (128 / 72) * info.fontSize * worldPerPx * 1.12;
      grp.scale.setScalar(planeSize);

      const px = info.x + info.w * 0.5;
      const py = info.y - info.h * 0.32;
      const bx = (px / PW - 0.5) * SHEET_W;
      const bz = (py / PH - 0.5) * SHEET_H;
      grp.position.set(bx, 0.055, bz);
      grp.visible = false;
      escapingGroup.add(grp);

      const shadowMat = new THREE.MeshBasicMaterial({ map: aoDiscTex, transparent: true, opacity: 0, depthWrite: false });
      const shadow = new THREE.Mesh(aoDiscGeo, shadowMat);
      shadow.position.set(bx, 0.0465, bz);
      shadow.scale.setScalar(planeSize * 0.65);
      escapingGroup.add(shadow);

      activeEscapers.push({
        glyphIdx,
        group: grp,
        shadow,
        mat,
        shadowMat,
        tex,
        bx,
        bz,
        planeSize,
        startSec: nowSec + i * 0.046,
        dur: 2.55 + Math.random() * 0.48,
        dx: (Math.random() - 0.42) * 0.95,
        dz: (Math.random() - 0.55) * 0.72,
        peakY: 1.55 + Math.random() * 1.35,
        rotX: (Math.random() - 0.5) * 2.2,
        rotY: (Math.random() - 0.5) * 2.8,
        rotZ: (Math.random() - 0.5) * 1.6,
        phase: Math.random() * Math.PI * 2,
        airborne: false,
      });
    });
  }

  const underGeo = new THREE.PlaneGeometry(SHEET_W, SHEET_H);
  underGeo.rotateX(-Math.PI / 2);
  const underMesh = new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ color: 0xaa9675, roughness: 0.96 }));
  underMesh.position.set(0.09, 0.039, 0.06);
  underMesh.rotation.y = -0.018;
  root.add(underMesh);
  disposables.push(paperGeo, paperMesh.material, underGeo, underMesh.material);

  const liveDate = buildLiveDiaryDate(new Date());
  let paperBgImg = null;
  let baseDirty = true;
  let glyphList = [];
  let sigGlyphs = [];
  let segments = [];
  let totalTimelineUnits = 1;
  let sigInfo = { x0: 760, x1: 1030, y: PH - 84, text: '— Kartikey' };
  let lastBucket = -1;
  let lastUploadMs = 0;

  // Pre-baked soft capillary sepia ink-bleed sprite (20x faster than allocating radial gradients per letter!)
  const bleedSprite = makeCanvas(48, 48);
  {
    const bc = bleedSprite.getContext('2d');
    const bg = bc.createRadialGradient(24, 24, 1, 24, 24, 24);
    bg.addColorStop(0.00, 'rgba(26, 16, 8, 1)');
    bg.addColorStop(0.48, 'rgba(42, 26, 14, 0.56)');
    bg.addColorStop(1.00, 'rgba(62, 42, 22, 0)');
    bc.fillStyle = bg;
    bc.fillRect(0, 0, 48, 48);
  }

  // Exact paper-canvas pixel center of our 3D cut-glass inkwell open ink pool (world x=+3.687, y_pool=0.525, z=-2.200)
  const INKWELL_PX = { x: 1513.2, y: 35.4 };

  // Rebuild static aged paper (baseCv), exact per-letter glyph geometry table, AND Classic-grade calligraphic timeline!
  function rebuildPaperAndInk() {
    if (paperBgImg && paperBgImg.complete) {
      drawCleanCropped(bctx, paperBgImg, PW, PH, 0.07);
    } else {
      bctx.fillStyle = '#cfc0a3';
      bctx.fillRect(0, 0, PW, PH);
    }

    // 1. Rich aged parchment radial patina + warm cotton-rag mottling (matches Classic .diary-sheet!)
    const vig = bctx.createRadialGradient(PW * 0.44, PH * 0.38, 100, PW * 0.5, PH * 0.5, PW * 0.64);
    vig.addColorStop(0.00, 'rgba(255, 248, 232, 0.16)');
    vig.addColorStop(0.58, 'rgba(44, 32, 18, 0.14)');
    vig.addColorStop(1.00, 'rgba(18, 12, 6, 0.48)');
    bctx.fillStyle = vig;
    bctx.fillRect(0, 0, PW, PH);

    // Subtle organic tea/age corner foxing patina (clean, zero artificial circles or random dots!)
    const stainSpots = [
      [148, 860, 140, 0.12], [1395, 152, 125, 0.11], [1420, 880, 150, 0.14], [96, 120, 120, 0.12],
    ];
    for (const [sx, sy, sr, sa] of stainSpots) {
      const sg = bctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
      sg.addColorStop(0, `rgba(68, 44, 20, ${sa})`);
      sg.addColorStop(0.6, `rgba(82, 54, 24, ${(sa * 0.45).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(68, 44, 20, 0)');
      bctx.fillStyle = sg;
      bctx.beginPath(); bctx.arc(sx, sy, sr, 0, Math.PI * 2); bctx.fill();
    }

    // Authentic Victorian horizontal center fold crease (dark fold shadow + bright paper ridge!)
    const fold = bctx.createLinearGradient(0, PH * 0.476, 0, PH * 0.522);
    fold.addColorStop(0.00, 'rgba(0,0,0,0)');
    fold.addColorStop(0.36, 'rgba(28, 19, 10, 0.14)');
    fold.addColorStop(0.52, 'rgba(255, 249, 234, 0.22)');
    fold.addColorStop(1.00, 'rgba(0,0,0,0)');
    bctx.fillStyle = fold;
    bctx.fillRect(0, PH * 0.476, PW, PH * 0.046);

    // Soft warm candlelight bloom from the upper-left brass lantern onto the cotton paper!
    const lampWash = bctx.createRadialGradient(PW * 0.04, PH * 0.14, 16, PW * 0.08, PH * 0.18, PW * 0.42);
    lampWash.addColorStop(0.00, 'rgba(255, 224, 152, 0.24)');
    lampWash.addColorStop(0.45, 'rgba(242, 178, 86, 0.09)');
    lampWash.addColorStop(1.00, 'rgba(242, 178, 86, 0)');
    bctx.fillStyle = lampWash;
    bctx.fillRect(0, 0, PW, PH);

    // Ruled ledger lines + double antique hairline inset border (clean — NO "DESK LEDGER" or circle!)
    bctx.strokeStyle = 'rgba(72, 52, 28, 0.11)';
    bctx.lineWidth = 1.3;
    for (let y = 156; y < PH - 54; y += 44) {
      bctx.beginPath(); bctx.moveTo(76, y); bctx.lineTo(PW - 72, y); bctx.stroke();
    }
    bctx.strokeStyle = 'rgba(58, 42, 24, 0.34)';
    bctx.lineWidth = 1.8;
    bctx.strokeRect(26, 26, PW - 52, PH - 52);
    bctx.strokeStyle = 'rgba(58, 42, 24, 0.16)';
    bctx.lineWidth = 1.2;
    bctx.strokeRect(36, 36, PW - 72, PH - 72);
    bctx.strokeStyle = 'rgba(123, 38, 30, 0.22)';
    bctx.beginPath(); bctx.moveTo(1096, 136); bctx.lineTo(1096, PH - 54); bctx.stroke();

    bctx.font = '500 17px "JetBrains Mono", monospace';
    bctx.fillStyle = 'rgba(74, 56, 36, 0.66)';
    bctx.textAlign = 'left';
    bctx.fillText(liveDate.folioStamp, 112, 98);
    bctx.strokeStyle = 'rgba(58, 42, 24, 0.30)';
    bctx.beginPath(); bctx.moveTo(76, 120); bctx.lineTo(PW - 76, 120); bctx.stroke();

    // Measure EVERY SINGLE CHARACTER with exact cursive advance, stroke box, and organic fountain-pen capillary bleed!
    ictx.clearRect(0, 0, PW, PH);
    ictx.textAlign = 'left';
    ictx.textBaseline = 'alphabetic';

    const allBlocks = [
      { text: liveDate.handwritten, isDate: true, paraIdx: 0 },
      ...DIARY_PARAGRAPHS.map((p, idx) => ({ text: p, isDate: false, paraIdx: idx + 1 })),
    ];

    glyphList = [];
    const LEFT_X = 112;
    const MAX_LINE_W = 940;
    let cy = 192;
    let seed = 7919;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (const blk of allBlocks) {
      const fontSize = blk.isDate ? 46 : 32;
      const weight = blk.isDate ? 700 : 400;
      const fontSpec = `${weight} ${fontSize}px "Charm", Georgia, serif`;
      const lineStep = blk.isDate ? 54 : 43;
      ictx.font = fontSpec;
      const wrapped = wrapText(ictx, blk.text, MAX_LINE_W);
      for (const ln of wrapped) {
        let prevX = 0;
        for (let ci = 0; ci < ln.length; ci++) {
          const ch = ln[ci];
          const nextX = ictx.measureText(ln.slice(0, ci + 1)).width;
          const cw = Math.max(4, nextX - prevX);
          const isSpace = ch === ' ';
          const rBleed = nextRand();
          // Authentic fountain-pen capillary ink bleed on ~17% of characters (heavier on pauses, punctuation & capitals!)
          const heavyChar = !isSpace && (/[A-Z.,—:;?!]/.test(ch) || ci === 0);
          const hasBleed = !isSpace && (heavyChar ? rBleed < 0.30 : rBleed < 0.14);
          const gx = LEFT_X + prevX;
          glyphList.push({
            ch,
            isSpace,
            isDate: blk.isDate,
            paraIdx: blk.paraIdx,
            x: gx,
            y: cy,
            w: cw,
            h: fontSize,
            fontSize,
            weight,
            fontSpec,
            stroke: getStrokeForChar(ch),
            // Pre-computed stroke bounding box matching sampleGlyphStroke(rec, t)
            strokeRec: {
              stroke: getStrokeForChar(ch),
              x: gx,
              y: cy - fontSize * 0.78,
              w: cw,
              h: fontSize * 0.92,
            },
            t0: 0,
            t1: 0,
            bleed: hasBleed
              ? {
                  rx: cw * (0.58 + nextRand() * 0.42),
                  ry: fontSize * (0.24 + nextRand() * 0.16),
                  rot: (nextRand() - 0.5) * 0.55,
                  ox: (nextRand() - 0.5) * 4,
                  oy: -fontSize * (0.14 + nextRand() * 0.16),
                  alpha: 0.22 + nextRand() * 0.18,
                }
              : null,
          });
          prevX = nextX;
        }
        cy += lineStep;
      }
      cy += blk.isDate ? 16 : 18;
    }

    // Dynamically measure every character of "— Kartikey" cleanly below the final written line!
    const lastLineY = glyphList.length ? glyphList[glyphList.length - 1].y : PH - 140;
    const sigY = clamp(lastLineY + 62, 680, PH - 56);
    const sigFont = 'italic 700 54px "Charm", Georgia, serif';
    ictx.font = sigFont;
    const sigText = '— Kartikey';
    const sigW = ictx.measureText(sigText).width;
    const sigX0 = Math.min(1044 - sigW, 748);
    sigInfo = { text: sigText, x0: sigX0, x1: sigX0 + sigW, w: sigW, y: sigY };
    sigGlyphs = [];
    let sPrev = 0;
    for (let ci = 0; ci < sigText.length; ci++) {
      const ch = sigText[ci];
      const sNext = ictx.measureText(sigText.slice(0, ci + 1)).width;
      const cw = Math.max(6, sNext - sPrev);
      const sx = sigX0 + sPrev;
      sigGlyphs.push({
        ch,
        isSpace: ch === ' ',
        x: sx,
        y: sigY,
        w: cw,
        h: 54,
        fontSpec: sigFont,
        stroke: getStrokeForChar(ch),
        strokeRec: {
          stroke: getStrokeForChar(ch),
          x: sx,
          y: sigY - 54 * 0.76,
          w: cw,
          h: 54 * 0.90,
        },
        t0: 0,
        t1: 0,
        bleed: !/ /.test(ch) && (ci === 2 || ci === sigText.length - 1)
          ? { rx: cw * 0.72, ry: 18, rot: -0.18, ox: 0, oy: -12, alpha: 0.28 }
          : null,
      });
      sPrev = sNext;
    }

    // COMPILE EXACT CLASSIC-GRADE CALLIGRAPHY TIMELINE:
    // 1) Inkwell dip -> smooth 3D flight to "D" (ZERO ink until nib touches down!)
    // 2) Complexity-weighted glyph strokes + word hops + carriage-return / paragraph sweeps!
    // 3) Sweep to signature -> flourish strokes -> graceful lay-down park beside signature!
    segments = [];
    let cursor = 0;
    const pushSeg = (seg) => {
      seg.t0 = cursor;
      cursor += seg.dur;
      seg.t1 = cursor;
      segments.push(seg);
      return seg;
    };

    const firstGlyph = glyphList.find((g) => !g.isSpace);
    if (firstGlyph) {
      const firstPt = sampleGlyphStroke(firstGlyph.strokeRec, 0);
      pushSeg({
        type: 'travel',
        dur: 30,
        x0: INKWELL_PX.x,
        y0: INKWELL_PX.y,
        x1: firstPt.x,
        y1: firstPt.y,
        isInkwellDip: true,
      });

      let prevG = null;
      for (let i = 0; i < glyphList.length; i++) {
        const g = glyphList[i];
        if (g.isSpace) continue;
        const startPt = sampleGlyphStroke(g.strokeRec, 0);
        if (prevG) {
          const prevEnd = sampleGlyphStroke(prevG.strokeRec, 1);
          const dy = g.y - prevG.y;
          const dx = g.x - (prevG.x + prevG.w);
          if (dy > prevG.h * 0.55) {
            const isNewPara = g.paraIdx !== prevG.paraIdx;
            pushSeg({
              type: 'travel',
              dur: isNewPara ? 16 : 11,
              x0: prevEnd.x,
              y0: prevEnd.y,
              x1: startPt.x,
              y1: startPt.y,
            });
          } else if (dx > 5.0) {
            pushSeg({
              type: 'hop',
              dur: 2.2,
              x0: prevEnd.x,
              y0: prevEnd.y,
              x1: startPt.x,
              y1: startPt.y,
            });
          }
        }
        const baseDur = g.isDate ? 1.45 : 1.0;
        const complexity = clamp(g.stroke.length / 5.5, 0.72, 1.55);
        const seg = pushSeg({ type: 'glyph', dur: baseDur * complexity, glyphIdx: i, g });
        g.t0 = seg.t0;
        g.t1 = seg.t1;
        prevG = g;
      }

      const firstSig = sigGlyphs.find((s) => !s.isSpace);
      if (firstSig && prevG) {
        const prevEnd = sampleGlyphStroke(prevG.strokeRec, 1);
        const sigStart = sampleGlyphStroke(firstSig.strokeRec, 0);
        pushSeg({
          type: 'travel',
          dur: 18,
          x0: prevEnd.x,
          y0: prevEnd.y,
          x1: sigStart.x,
          y1: sigStart.y,
        });
      }

      let prevS = null;
      for (let i = 0; i < sigGlyphs.length; i++) {
        const sg = sigGlyphs[i];
        if (sg.isSpace) continue;
        const startPt = sampleGlyphStroke(sg.strokeRec, 0);
        if (prevS) {
          const prevEnd = sampleGlyphStroke(prevS.strokeRec, 1);
          if (sg.x - (prevS.x + prevS.w) > 5.0) {
            pushSeg({
              type: 'hop',
              dur: 2.8,
              x0: prevEnd.x,
              y0: prevEnd.y,
              x1: startPt.x,
              y1: startPt.y,
            });
          }
        }
        const seg = pushSeg({ type: 'sigGlyph', dur: 3.4, sigIdx: i, g: sg });
        sg.t0 = seg.t0;
        sg.t1 = seg.t1;
        prevS = sg;
      }

      if (prevS) {
        const sigEnd = sampleGlyphStroke(prevS.strokeRec, 1);
        pushSeg({
          type: 'travel',
          dur: 24,
          x0: sigEnd.x,
          y0: sigEnd.y,
          x1: Math.min(PW - 110, sigInfo.x1 + 78),
          y1: Math.min(PH - 58, sigInfo.y + 12),
          isPark: true,
        });
      }
    }

    totalTimelineUnits = Math.max(1, cursor);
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

  // --- FULL-SCALE 3D DESK CLUTTER (Seated 100% flush onto the dark leather blotter with grounded contact shadows!) ---
  const clutter = create3DDeskClutter(renderer);
  clutter.group.rotation.x = -Math.PI / 2;
  clutter.group.position.set(0, 0.0385, 0);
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

  // Reusable math scratch vectors + Classic wrist kinematics & draft flicker (ZERO per-frame GC allocations!)
  const _axis = new THREE.Vector3();
  const _hint = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _top = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const cWarmHalo = new THREE.Color(0xffcf7a);
  const cColdHalo = new THREE.Color(0x2d74ff);
  const cWarmEmis = new THREE.Color(0xff9822);
  const cColdEmis = new THREE.Color(0x1f52d6);
  const cTmp = new THREE.Color();

  const flickerState = {
    nextDraftAt: 2.2,
    draftStart: -10,
    draftDur: 0.55,
    draftDir: 1,
    draftDepth: 0.42,
    level: 1.0,
  };
  function sampleFlameFlicker(t, corr) {
    if (t >= flickerState.nextDraftAt) {
      flickerState.draftStart = t;
      flickerState.draftDur = 0.38 + Math.random() * 0.42;
      flickerState.draftDir = Math.random() > 0.5 ? 1 : -1;
      flickerState.draftDepth = 0.30 + Math.random() * 0.22;
      flickerState.nextDraftAt = t + 2.4 + Math.random() * 3.6;
    }
    let level = 1.0 + Math.sin(t * 5.2) * 0.045 + Math.sin(t * 11.7 + 1.4) * 0.025;
    let lean = Math.sin(t * 3.1) * 0.12;
    const age = t - flickerState.draftStart;
    if (age >= 0 && age <= flickerState.draftDur) {
      const u = age / flickerState.draftDur;
      const dip1 = Math.exp(-Math.pow((u - 0.24) / 0.14, 2)) * flickerState.draftDepth;
      const dip2 = Math.exp(-Math.pow((u - 0.58) / 0.13, 2)) * (flickerState.draftDepth * 0.68);
      const flare = Math.exp(-Math.pow((u - 0.82) / 0.14, 2)) * 0.20;
      level = level - dip1 - dip2 + flare;
      lean += Math.sin(u * Math.PI) * flickerState.draftDir * 0.85;
    }
    if (corr > 0.01) {
      const stutter = Math.sin(t * 24.0) * Math.sin(t * 39.0 + 1.1);
      const hardDrop = stutter > 0.30 ? 0.44 * corr : 0.12 * corr;
      level = level * (1 - corr * 0.34) - hardDrop;
      lean += Math.sin(t * 18.0) * 1.05 * corr;
    }
    flickerState.level = clamp(level, 0.22, 1.30);
    return { level: flickerState.level, lean };
  }

  let nibWorldX = (INKWELL_PX.x / PW - 0.5) * SHEET_W;
  let nibWorldZ = (INKWELL_PX.y / PH - 0.5) * SHEET_H;
  const penPose = { dx: 0.20, dy: 0.96, dz: 0.18, roll: -0.10, lift: 0.39 };
  let targetPose = { dx: 0.20, dy: 0.96, dz: 0.18, roll: -0.10, lift: 0.39 };
  let isDippingInWell = true;

  function paintDiary(progress, nowMs, timeSec = 0, force = false) {
    if (baseDirty) rebuildPaperAndInk();
    const p = clamp(progress, 0, 1);
    const u = p * totalTimelineUnits;

    // Locate active timeline segment (inkwell dip -> glyph strokes -> hops -> line sweeps -> signature -> park!)
    let activeSeg = segments[0];
    for (let i = 0; i < segments.length; i++) {
      if (u <= segments[i].t1 || i === segments.length - 1) {
        activeSeg = segments[i];
        break;
      }
    }

    let tipPxX = INKWELL_PX.x;
    let tipPxY = INKWELL_PX.y;
    let isWriting = false;
    isDippingInWell = false;
    let activeStroke = null;
    let tDX = 0.56, tDY = 0.64, tDZ = 0.52, tRoll = 0, tLift = 0;

    if (activeSeg) {
      const segT = clamp((u - activeSeg.t0) / Math.max(0.0001, activeSeg.dur), 0, 1);

      if (activeSeg.type === 'glyph' || activeSeg.type === 'sigGlyph') {
        isWriting = true;
        activeStroke = sampleGlyphStroke(activeSeg.g.strokeRec, segT);
        tipPxX = activeStroke.x;
        tipPxY = activeStroke.y;
        const tY = clamp(activeStroke.tangentY || 0, -0.5, 0.5);
        const reach = clamp(tipPxX / PW, 0, 1);
        const breath = Math.sin(timeSec * 3.4) * 0.012;
        tLift = activeStroke.lift * 0.24;
        tDX = 0.50 + reach * 0.14 - tY * 0.075 + breath;
        tDY = 0.66 - reach * 0.06 + tLift * 0.45;
        tDZ = 0.48 + reach * 0.06 - tY * 0.10;
        tRoll = tY * 0.18 + (reach - 0.5) * 0.08;
      } else if (activeSeg.type === 'hop') {
        const st = smoothstep(0, 1, segT);
        const arc = Math.sin(st * Math.PI);
        tipPxX = lerp(activeSeg.x0, activeSeg.x1, st);
        tipPxY = lerp(activeSeg.y0, activeSeg.y1, st) - arc * 5.2;
        tLift = arc * 0.22;
        tDX = 0.54 + arc * 0.04;
        tDY = 0.64 + arc * 0.14;
        tDZ = 0.52;
      } else if (activeSeg.type === 'travel') {
        const st = smoothstep(0, 1, segT);
        const arc = Math.sin(st * Math.PI);

        if (activeSeg.isInkwellDip) {
          // Two-phase physical inkwell draw:
          // Phase A (segT 0..0.32): nib submerged dead-center inside glossy black pool (y=0.44 < meniscus 0.525) lifts STRAIGHT UP out of the open brass mouth (zero rim clipping!)
          // Phase B (segT 0.32..1.0): graceful 3D arc sweeping across the parchment down onto "D" BEFORE ink begins!
          isDippingInWell = segT < 0.36;
          const pullUp = smoothstep(0.0, 0.32, segT);
          const glide = smoothstep(0.28, 1.0, segT);
          const glideArc = Math.sin(glide * Math.PI);
          tipPxX = lerp(activeSeg.x0, activeSeg.x1, glide);
          tipPxY = lerp(activeSeg.y0, activeSeg.y1, glide);
          // At segT=0: lift=0.39 -> nib y=0.438 (dipped 8.7cm into pool, collar rim at 0.567); clears rim cleanly at lift=0.88!
          const rimLift = lerp(0.39, 0.86, pullUp);
          tLift = lerp(rimLift, 0.0, glide) + glideArc * 0.36;
          tDX = lerp(0.20, 0.54, glide);
          tDY = lerp(0.96, 0.66, glide) + glideArc * 0.10;
          tDZ = lerp(0.18, 0.50, glide);
          tRoll = lerp(-0.10, 0.0, glide);
        } else if (activeSeg.isPark) {
          // Gracefully lowers barrel to rest beside the completed signature!
          tipPxX = lerp(activeSeg.x0, activeSeg.x1, st);
          tipPxY = lerp(activeSeg.y0, activeSeg.y1, st);
          const layFlat = smoothstep(0.40, 1.0, st);
          tLift = arc * 0.40 * (1 - layFlat) + layFlat * 0.05;
          tDX = lerp(0.56, 0.72, layFlat);
          tDY = lerp(0.64, 0.14, layFlat) + arc * 0.10 * (1 - layFlat);
          tDZ = lerp(0.52, 0.68, layFlat);
          tRoll = lerp(0, 0.12, layFlat);
        } else {
          // Carriage-return / paragraph sweep: smooth 3D lift & glide back to left margin!
          tipPxX = lerp(activeSeg.x0, activeSeg.x1, st);
          tipPxY = lerp(activeSeg.y0, activeSeg.y1, st);
          tLift = arc * 0.52;
          tDX = 0.56 + arc * 0.08;
          tDY = 0.64 + arc * 0.18;
          tDZ = 0.52 - arc * 0.06;
        }
      }
    }

    nibWorldX = (tipPxX / PW - 0.5) * SHEET_W;
    nibWorldZ = (tipPxY / PH - 0.5) * SHEET_H;
    targetPose.dx = tDX;
    targetPose.dy = tDY;
    targetPose.dz = tDZ;
    targetPose.roll = tRoll;
    targetPose.lift = tLift;

    // Full 60fps ink flow synchronized 1:1 with the pen nib (pre-baked bleed sprite makes redraw <1.2ms!)
    const bucket = Math.round(u * 4);
    if (!force && bucket === lastBucket) return;
    if (!force && p > 0.002 && p < 0.998 && nowMs - lastUploadMs < 14) return;

    lastBucket = bucket;
    lastUploadMs = nowMs;

    // 1. Instant static aged paper blit
    pctx.drawImage(baseCv, 0, 0);

    // Build exact set of currently airborne Black Emperor glyph indices (skips ONLY the exact lifted letter!)
    const liftedSet = activeEscapers.length > 0 ? new Set() : null;
    if (liftedSet) {
      for (const e of activeEscapers) {
        if (e.airborne) liftedSet.add(e.glyphIdx);
      }
    }

    // 2. Per-glyph directional stroke calligraphy reveal + fast pre-baked capillary ink bleed!
    pctx.textAlign = 'left';
    pctx.textBaseline = 'alphabetic';
    let curFont = '';
    for (let i = 0; i < glyphList.length; i++) {
      const g = glyphList[i];
      if (g.isSpace || u <= g.t0) continue;
      if (liftedSet && liftedSet.has(i)) continue;

      const isActive = activeSeg && activeSeg.type === 'glyph' && activeSeg.glyphIdx === i && u < g.t1;
      const ageUnits = Math.max(0, u - g.t1);

      // Authentic capillary ink bleed halo blooming organically as wet ink soaks into cotton fibers!
      if (g.bleed && !isActive && ageUnits > 0.35) {
        const dryGrow = smoothstep(0.35, 14.0, ageUnits);
        if (dryGrow > 0.02) {
          pctx.save();
          pctx.translate(g.x + g.w * 0.5 + g.bleed.ox, g.y + g.bleed.oy);
          pctx.rotate(g.bleed.rot);
          const rx = Math.max(4, g.bleed.rx * (0.42 + 0.58 * dryGrow));
          const ry = Math.max(3, g.bleed.ry * (0.42 + 0.58 * dryGrow));
          pctx.globalAlpha = g.bleed.alpha * dryGrow;
          pctx.drawImage(bleedSprite, -rx, -ry, rx * 2, ry * 2);
          pctx.restore();
        }
      }

      if (curFont !== g.fontSpec) {
        pctx.font = g.fontSpec;
        curFont = g.fontSpec;
      }

      if (isActive) {
        // True progressive directional clip following the moving gold nib tip!
        const rev = activeStroke ? clamp(activeStroke.revealFrac, 0.04, 1.0) : clamp((u - g.t0) / Math.max(0.01, g.t1 - g.t0), 0.04, 1.0);
        pctx.save();
        pctx.beginPath();
        pctx.rect(g.x - 6, g.y - g.h * 1.25, (g.w + 12) * rev, g.h * 1.75);
        pctx.clip();
        pctx.fillStyle = '#090604';
        pctx.globalAlpha = 1;
        pctx.fillText(g.ch, g.x, g.y);
        pctx.restore();
      } else {
        // Freshly laid strokes gleam darker wet iron-gall (#0B0805) and dry into warm antique ink (#221810)!
        const isWet = ageUnits < 11.0 && p < 0.995;
        pctx.fillStyle = isWet ? '#0b0805' : '#221810';
        pctx.globalAlpha = 1;
        pctx.fillText(g.ch, g.x, g.y);
      }
    }
    pctx.globalAlpha = 1;

    // 2.6 Cold sapphire Black Emperor corruption wash across the parchment (matches Classic .lantern-cold-wash!)
    if (corruptionLevel > 0.03) {
      pctx.save();
      pctx.globalCompositeOperation = 'multiply';
      pctx.globalAlpha = clamp(corruptionLevel * 0.85, 0, 0.88);
      const cw1 = pctx.createRadialGradient(PW * 0.84, PH * 0.84, 18, PW * 0.84, PH * 0.84, PW * 0.42);
      cw1.addColorStop(0, 'rgba(24, 46, 120, 0.56)');
      cw1.addColorStop(0.55, 'rgba(14, 24, 62, 0.28)');
      cw1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pctx.fillStyle = cw1;
      pctx.fillRect(0, 0, PW, PH);
      const cw2 = pctx.createRadialGradient(PW * 0.04, PH * 0.12, 16, PW * 0.06, PH * 0.14, PW * 0.36);
      cw2.addColorStop(0, 'rgba(34, 86, 218, 0.52)');
      cw2.addColorStop(0.55, 'rgba(14, 24, 60, 0.24)');
      cw2.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pctx.fillStyle = cw2;
      pctx.fillRect(0, 0, PW, PH);
      pctx.restore();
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

    // 4. Per-glyph directional signature stroke reveal cleanly below the last measured line!
    if (sigGlyphs.length > 0 && u > sigGlyphs[0].t0) {
      pctx.font = sigGlyphs[0].fontSpec;
      for (let i = 0; i < sigGlyphs.length; i++) {
        const sg = sigGlyphs[i];
        if (sg.isSpace || u <= sg.t0) continue;
        const isActiveS = activeSeg && activeSeg.type === 'sigGlyph' && activeSeg.sigIdx === i && u < sg.t1;
        const ageS = Math.max(0, u - sg.t1);

        if (sg.bleed && !isActiveS && ageS > 0.4) {
          const dg = smoothstep(0.4, 10.0, ageS);
          pctx.save();
          pctx.translate(sg.x + sg.w * 0.5, sg.y + sg.bleed.oy);
          pctx.globalAlpha = sg.bleed.alpha * dg;
          pctx.drawImage(bleedSprite, -sg.bleed.rx, -sg.bleed.ry, sg.bleed.rx * 2, sg.bleed.ry * 2);
          pctx.restore();
        }

        if (isActiveS) {
          const rev = activeStroke ? clamp(activeStroke.revealFrac, 0.04, 1.0) : clamp((u - sg.t0) / Math.max(0.01, sg.t1 - sg.t0), 0.04, 1.0);
          pctx.save();
          pctx.beginPath();
          pctx.rect(sg.x - 8, sg.y - sg.h * 1.25, (sg.w + 16) * rev, sg.h * 1.75);
          pctx.clip();
          pctx.fillStyle = '#090604';
          pctx.globalAlpha = 1;
          pctx.fillText(sg.ch, sg.x, sg.y);
          pctx.restore();
        } else {
          pctx.fillStyle = (ageS < 8.0 && p < 0.995) ? '#0b0805' : '#181009';
          pctx.globalAlpha = 1;
          pctx.fillText(sg.ch, sg.x, sg.y);
        }
      }
      pctx.globalAlpha = 1;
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

    // 5. Subtle glossy wet iron-gall ink meniscus bead directly beneath the moving nib tip!
    if (isWriting && tLift < 0.08) {
      pctx.fillStyle = 'rgba(10, 7, 4, 0.42)';
      pctx.beginPath();
      pctx.arc(tipPxX, tipPxY + 2, 2.6, 0, Math.PI * 2);
      pctx.fill();
    }

    paperTex.needsUpdate = true;
  }

  function update(timeSec, dt, diaryProg, nowMs) {
    lastDiaryProg = diaryProg;
    paintDiary(diaryProg, nowMs, timeSec);

    // Smooth Black Emperor sapphire corruption transition on hover or click distortion!
    const distortActive = timeSec < emperorDistortEnd;
    const targetCorr = (emperorHover || distortActive) ? 1.0 : 0.0;
    const corrSpeed = targetCorr > corruptionLevel ? 8.5 : 2.8;
    corruptionLevel += (targetCorr - corruptionLevel) * (1 - Math.exp(-dt * corrSpeed));
    lantern.flameUniforms.uCorruption.value = corruptionLevel;

    if (activeEscapers.length > 0) {
      let anyAlive = false;
      let airborneChanged = false;
      for (const e of activeEscapers) {
        const elapsed = timeSec - e.startSec;
        if (elapsed < 0) {
          anyAlive = true;
          e.group.visible = false;
          e.shadowMat.opacity = 0;
          continue;
        }
        const u = clamp(elapsed / e.dur, 0, 1);
        const nowAir = u > 0.03 && u < 0.96;
        if (nowAir !== e.airborne) {
          e.airborne = nowAir;
          airborneChanged = true;
        }
        if (u < 1) {
          anyAlive = true;
          e.group.visible = true;
          const env = Math.pow(Math.sin(u * Math.PI), 1.32);
          const swirlX = Math.sin(u * Math.PI * 2 + e.phase) * 0.14 * env;
          const swirlZ = Math.cos(u * Math.PI * 2 + e.phase) * 0.11 * env;
          const curX = e.bx + e.dx * env + swirlX;
          const curZ = e.bz + e.dz * env + swirlZ;
          e.group.position.set(curX, 0.055 + e.peakY * env, curZ);
          e.group.rotation.set(e.rotX * env, e.rotY * env, e.rotZ * env);
          e.mat.opacity = 0.98;
          e.shadow.position.set(curX + 0.06 * env, 0.0465, curZ + 0.08 * env);
          e.shadow.scale.setScalar(e.planeSize * (0.55 + env * 0.65));
          e.shadowMat.opacity = clamp(0.46 * (1 - env * 0.48) * Math.min(1, env * 5), 0, 0.45);
        } else {
          e.group.visible = false;
          e.shadowMat.opacity = 0;
        }
      }
      if (airborneChanged || corruptionLevel > 0.04) {
        lastBucket = -1;
      }
      if (!anyAlive) {
        clearEscapingLetters();
        lastBucket = -1;
      }
    } else if (corruptionLevel > 0.03) {
      lastBucket = -1;
    }

    // Classic-grade intermittent draft flicker + warm/corrupt lantern glow + rising internal sparks!
    const flk = sampleFlameFlicker(timeSec, corruptionLevel);
    lantern.flameUniforms.uTime.value = timeSec;
    lantern.flameUniforms.uFlicker.value = flk.level;
    lantern.flameUniforms.uDraftLean.value = flk.lean;
    if (lantern.haloSprite) {
      lantern.haloSprite.scale.setScalar(1.32 * (0.78 + flk.level * 0.28));
      lantern.haloSprite.material.opacity = clamp(0.72 * flk.level, 0.22, 1.0);
      lantern.haloSprite.material.color.copy(cWarmHalo).lerp(cColdHalo, corruptionLevel);
    }
    if (lantern.reflectorMat && lantern.warmGlassMat && lantern.ventGlowMat) {
      cTmp.copy(cWarmEmis).lerp(cColdEmis, corruptionLevel);
      lantern.reflectorMat.emissive.copy(cTmp);
      lantern.reflectorMat.emissiveIntensity = 0.30 + flk.level * 0.65;
      lantern.warmGlassMat.emissive.copy(cTmp);
      lantern.warmGlassMat.emissiveIntensity = 0.08 + flk.level * 0.18;
      lantern.ventGlowMat.color.copy(cTmp).multiplyScalar(clamp(0.65 + flk.level * 0.55, 0.25, 1.3));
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
      if (lantern.emberMat) {
        lantern.emberMat.color.copy(cWarmHalo).lerp(cColdHalo, corruptionLevel);
        lantern.emberMat.opacity = clamp(0.45 * flk.level, 0.14, 0.86);
      }
    }

    // Harmonized museum-grade clutter framing tightly anchored to our 7.6 x 4.75 parchment (inkwell cleanly on upper-right corner!)
    clutter.update(timeSec, 940, 600, 170, 165, 1280, 930, 10.35, 7.36, 0.78, 926, 22);

    // ZERO position lag: lock nib physically to the exact calligraphy timeline tip while smoothing wrist tilt/roll!
    const poseEase = 1 - Math.exp(-dt * 24);
    penPose.dx += (targetPose.dx - penPose.dx) * poseEase;
    penPose.dy += (targetPose.dy - penPose.dy) * poseEase;
    penPose.dz += (targetPose.dz - penPose.dz) * poseEase;
    penPose.roll += (targetPose.roll - penPose.roll) * poseEase;
    penPose.lift += (targetPose.lift - penPose.lift) * poseEase;

    penPivot.position.set(nibWorldX, 0.048 + penPose.lift, nibWorldZ);

    // Dynamic lifted pen shadow separates & softens smoothly whenever the pen rises off the cotton sheet!
    const liftSoft = clamp(penPose.lift * 1.4, 0, 1);
    penShadowMesh.position.set(
      nibWorldX + 0.32 + liftSoft * 0.28,
      0.0455,
      nibWorldZ + 0.18 + liftSoft * 0.22
    );
    penShadowMesh.scale.set(0.62 + liftSoft * 0.42, 1, 0.34 + liftSoft * 0.26);
    penShadowMat.opacity = isDippingInWell ? 0 : lerp(0.38, 0.14, liftSoft);

    // Right-handed fountain-pen wrist orientation pointing up-right (+X, +Y, +Z) across the horizontal desk
    _axis.set(penPose.dx, penPose.dy, penPose.dz).normalize();
    _hint.set(-0.22 + penPose.roll, 1.0, 0.28).normalize();
    _side.crossVectors(_axis, _hint).normalize();
    _top.crossVectors(_side, _axis).normalize();
    _mat4.makeBasis(_side, _axis, _top);
    penPivot.quaternion.setFromRotationMatrix(_mat4);
  }

  rebuildPaperAndInk();
  // Start 100% blank with pen poised in the cut-glass inkwell (zero premature text before pen arrives!)
  paintDiary(0, 0, 0, true);
  penPivot.position.set(nibWorldX, 0.048 + targetPose.lift, nibWorldZ);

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
    getLanternFlicker: () => flickerState.level,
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
      { x: -1.78, y: 0.22, z:  0.200, rotZ:  0.095, hoverRotZ:  0.045, restTint: 1.00, curlSeed: 0.4 },
      { x:  0.00, y: 0.34, z: -0.020, rotZ: -0.012, hoverRotZ:  0.000, restTint: 0.92, curlSeed: 1.9 },
      { x:  1.78, y: 0.26, z: -0.245, rotZ: -0.095, hoverRotZ: -0.045, restTint: 0.85, curlSeed: 3.4 },
    ];
    const edgeTex = createStackedPagesEdgeTexture(renderer, false);
    const edgeTopTex = createStackedPagesEdgeTexture(renderer, true);
    const edgeMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.92 });
    const edgeTopMat = new THREE.MeshStandardMaterial({ map: edgeTopTex, roughness: 0.92 });
    const pktFaceMat = new THREE.MeshStandardMaterial({ color: 0xd8cab0, roughness: 0.94 });

    // Classic-grade fanned peeking inner parchment sheets + soft packet-to-packet & pocket-lip shadows!
    const subCv = makeCanvas(512, 682);
    drawCleanCropped(subCv.getContext('2d'), paperSrc, 512, 682, 0.075);
    const subSheetTex = new THREE.CanvasTexture(subCv);
    subSheetTex.colorSpace = THREE.SRGBColorSpace;
    const subSheetMat = new THREE.MeshStandardMaterial({
      map: subSheetTex, color: 0xcdbfa3, roughness: 0.95, metalness: 0.01, side: THREE.DoubleSide,
    });

    // Physically bounded cast-shadow texture applied ONLY onto overlapping dossier faces (ZERO spill in empty air!)
    const overlapShadowCv = makeCanvas(256, 256);
    {
      const oc = overlapShadowCv.getContext('2d');
      oc.clearRect(0, 0, 256, 256);
      // Soft dark cast shadow hugging the left overlap edge + bottom leather pocket lip
      const gx = oc.createLinearGradient(0, 0, 125, 0);
      gx.addColorStop(0.00, 'rgba(14, 9, 5, 0.56)');
      gx.addColorStop(0.32, 'rgba(18, 12, 7, 0.34)');
      gx.addColorStop(0.72, 'rgba(20, 13, 8, 0.10)');
      gx.addColorStop(1.00, 'rgba(20, 13, 8, 0)');
      oc.fillStyle = gx;
      oc.fillRect(0, 0, 130, 256);
    }
    const overlapShadowTex = new THREE.CanvasTexture(overlapShadowCv);

    const pocketLipShadowCv = makeCanvas(256, 256);
    {
      const pc = pocketLipShadowCv.getContext('2d');
      pc.clearRect(0, 0, 256, 256);
      // Soft ambient occlusion darkening the lower portion of each dossier tucked inside the leather pocket
      const gy = pc.createLinearGradient(0, 118, 0, 256);
      gy.addColorStop(0.00, 'rgba(12, 8, 5, 0)');
      gy.addColorStop(0.30, 'rgba(14, 9, 5, 0.24)');
      gy.addColorStop(0.68, 'rgba(10, 6, 3, 0.52)');
      gy.addColorStop(1.00, 'rgba(8, 5, 3, 0.72)');
      pc.fillStyle = gy;
      pc.fillRect(0, 118, 256, 138);
    }
    const pocketLipShadowTex = new THREE.CanvasTexture(pocketLipShadowCv);

    // Backboard ambient occlusion behind the 3 tucked dossiers onto the interior leather board
    const backAOcv = makeCanvas(512, 256);
    {
      const bc = backAOcv.getContext('2d');
      const bg = bc.createRadialGradient(256, 148, 40, 256, 148, 238);
      bg.addColorStop(0.0, 'rgba(8, 5, 3, 0.52)');
      bg.addColorStop(0.65, 'rgba(10, 6, 3, 0.24)');
      bg.addColorStop(1.0, 'rgba(10, 6, 3, 0)');
      bc.fillStyle = bg;
      bc.fillRect(0, 0, 512, 256);
    }
    const backAOTex = new THREE.CanvasTexture(backAOcv);
    const backAOGeo = new THREE.PlaneGeometry(FW * 0.92, FH * 0.84);
    const backAOMat = new THREE.MeshBasicMaterial({ map: backAOTex, transparent: true, depthWrite: false });
    const backAOMesh = new THREE.Mesh(backAOGeo, backAOMat);
    backAOMesh.position.set(0, -0.14, BACK_Z + 0.062);
    turnGroup.add(backAOMesh);
    disposables.push(subSheetTex, subSheetMat, overlapShadowTex, pocketLipShadowTex, backAOTex, backAOGeo, backAOMat);

    PROJECT_ARTIFACTS.forEach((art, idx) => {
      const sp = specs[idx];
      const fGrp = new THREE.Group(); fGrp.position.set(sp.x, sp.y, sp.z); fGrp.rotation.z = sp.rotZ;
      const pMaps = compilePaperDossierMaps(paperSrc, art, coverEls[idx], renderer);
      const backPaperTex = compilePaperBackTexture(paperSrc, art, renderer);
      const tabFrontTex = compileTabTexture(paperSrc, art.tab, renderer, false);
      const tabBackTex = compileTabTexture(paperSrc, art.tab, renderer, true);

      const block = new THREE.Mesh(new THREE.BoxGeometry(paperW - 0.01, paperH - 0.01, PACKET_D), [edgeMat, edgeMat, edgeTopMat, edgeTopMat, pktFaceMat, pktFaceMat]);
      block.userData.station = 'archive'; block.userData.artifactIdx = idx; fGrp.add(block); grabbableMeshes.push(block);

      const mainGeo = createCurvedPaperGeometry(paperW, paperH, sp.curlSeed);
      const frontMat = new THREE.MeshStandardMaterial({
        map: pMaps.map, normalMap: pMaps.normalMap, normalScale: new THREE.Vector2(0.16, 0.16),
        color: new THREE.Color().setScalar(sp.restTint), roughness: 0.92, side: THREE.FrontSide,
      });
      const frontMesh = new THREE.Mesh(mainGeo, frontMat);
      frontMesh.position.z = PACKET_D * 0.5 + 0.008; frontMesh.userData.station = 'archive'; frontMesh.userData.artifactIdx = idx;
      fGrp.add(frontMesh); grabbableMeshes.push(frontMesh);

      const backMat = new THREE.MeshStandardMaterial({
        map: backPaperTex, color: new THREE.Color().setScalar(sp.restTint), roughness: 0.94, side: THREE.BackSide,
      });
      const backMesh = new THREE.Mesh(mainGeo, backMat);
      backMesh.position.z = -(PACKET_D * 0.5 + 0.008); backMesh.userData.station = 'archive'; backMesh.userData.artifactIdx = idx;
      fGrp.add(backMesh); grabbableMeshes.push(backMesh);

      // Physically exact pocket-lip recess shadow hugging the curved front face of this dossier (ZERO air spill!)
      const lipShadowMat = new THREE.MeshBasicMaterial({
        map: pocketLipShadowTex, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      });
      const lipShadowMesh = new THREE.Mesh(mainGeo, lipShadowMat);
      lipShadowMesh.position.z = PACKET_D * 0.5 + 0.012;
      fGrp.add(lipShadowMesh);

      // Physically exact cast shadow from the overlapping front dossier (File 0 -> File 1, File 1 -> File 2)!
      let overlapShadowMat = null;
      if (idx > 0) {
        overlapShadowMat = new THREE.MeshBasicMaterial({
          map: overlapShadowTex, transparent: true, opacity: idx === 1 ? 0.86 : 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
        });
        const ovMesh = new THREE.Mesh(mainGeo, overlapShadowMat);
        ovMesh.position.z = PACKET_D * 0.5 + 0.014;
        fGrp.add(ovMesh);
        disposables.push(overlapShadowMat);
      }

      // Solid Extruded File Tab (Front + Right-Reading Rear + thickness matching Classic!)
      const tabW = paperW * 0.56, tabH = 0.21;
      const tabShape = createFolioRectShape(tabW, tabH, 0.045);
      const tabGeo = createNormalizedShapeFace(tabShape, tabW, tabH);
      const tabBodyGeo = new THREE.ExtrudeGeometry(tabShape, { depth: 0.018, bevelEnabled: false });
      tabBodyGeo.translate(0, 0, -0.009);
      const tabBody = new THREE.Mesh(tabBodyGeo, edgeMat);
      tabBody.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25));
      tabBody.userData.station = 'archive'; tabBody.userData.artifactIdx = idx; fGrp.add(tabBody); grabbableMeshes.push(tabBody);

      const tabFrontMat = new THREE.MeshStandardMaterial({
        map: tabFrontTex, color: new THREE.Color().setScalar(sp.restTint), roughness: 0.92, side: THREE.FrontSide,
      });
      const tabMesh = new THREE.Mesh(tabGeo, tabFrontMat);
      tabMesh.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25) + 0.011);
      tabMesh.userData.station = 'archive'; tabMesh.userData.artifactIdx = idx; fGrp.add(tabMesh); grabbableMeshes.push(tabMesh);

      const tabBackMat = new THREE.MeshStandardMaterial({
        map: tabBackTex, color: new THREE.Color().setScalar(sp.restTint), roughness: 0.94, side: THREE.BackSide,
      });
      const tabBackMesh = new THREE.Mesh(tabGeo, tabBackMat);
      tabBackMesh.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25) - 0.011);
      tabBackMesh.userData.station = 'archive'; tabBackMesh.userData.artifactIdx = idx; fGrp.add(tabBackMesh); grabbableMeshes.push(tabBackMesh);

      // Three subtly fanned peeking inner parchment sheets matching Classic's tactile multi-page stack!
      const underGeoA = createCurvedPaperGeometry(paperW * 0.99, paperH * 0.99, sp.curlSeed + 0.7);
      const underMeshA = new THREE.Mesh(underGeoA, subSheetMat);
      underMeshA.position.set(0.042, 0.026, 0.032); underMeshA.rotation.z = -0.018; fGrp.add(underMeshA);

      const underGeoB = createCurvedPaperGeometry(paperW * 0.985, paperH * 0.985, sp.curlSeed + 1.4);
      const underMeshB = new THREE.Mesh(underGeoB, subSheetMat);
      underMeshB.position.set(-0.036, 0.038, -0.032); underMeshB.rotation.z = 0.020; fGrp.add(underMeshB);

      const underGeoC = createCurvedPaperGeometry(paperW * 0.995, paperH * 0.995, sp.curlSeed + 2.2);
      const underMeshC = new THREE.Mesh(underGeoC, subSheetMat);
      underMeshC.position.set(0.016, 0.048, -0.004); underMeshC.rotation.z = 0.008; fGrp.add(underMeshC);

      if (idx !== 1) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.22, 0.008), ribbonMat);
        rib.position.set(idx === 0 ? 0.54 : 0.46, paperH * 0.5 + 0.055, 0.004); rib.rotation.z = idx === 0 ? -0.14 : 0.08; fGrp.add(rib);
      }

      turnGroup.add(fGrp);
      fileEntries.push({
        group: fGrp,
        spec: sp,
        mats: [frontMat, backMat, tabFrontMat, tabBackMat],
        lipShadowMat,
        overlapShadowMat,
        lift: 0,
        tint: sp.restTint,
      });
      disposables.push(
        mainGeo, frontMat, backMat, lipShadowMat, tabGeo, tabBodyGeo, tabFrontMat, tabBackMat,
        underGeoA, underGeoB, underGeoC, pMaps.map, pMaps.normalMap, backPaperTex, tabFrontTex, tabBackTex
      );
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
    const bl = createBrassCornerMesh(0.42, 0.12, brassMat); bl.position.set(-POCKET_W / 2 - 0.02, pocketY - POCKET_H / 2 - 0.02, POCKET_Z); turnGroup.add(bl);
    const br = createBrassCornerMesh(0.42, 0.12, brassMat); br.position.set(POCKET_W / 2 + 0.02, pocketY - POCKET_H / 2 - 0.02, POCKET_Z); br.rotation.z = Math.PI / 2; turnGroup.add(br);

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
      const k = 1 - Math.exp(-dt * 12);
      for (let i = 0; i < fileEntries.length; i++) {
        const f = fileEntries[i];
        const isHov = hoveredIdx === i;
        const targetLift = isHov ? 0.64 : 0;
        const targetTint = isHov ? 1.04 : f.spec.restTint;
        f.lift += (targetLift - f.lift) * k;
        f.tint += (targetTint - f.tint) * k;
        const liftFrac = clamp(f.lift / 0.64, 0, 1);

        f.group.position.set(
          f.spec.x + (i === 0 ? -0.06 : i === 2 ? 0.06 : 0) * liftFrac,
          f.spec.y + f.lift,
          f.spec.z + 0.05 * liftFrac
        );
        f.group.rotation.z = lerp(f.spec.rotZ, f.spec.hoverRotZ, liftFrac);
        for (let m = 0; m < f.mats.length; m++) {
          f.mats[m].color.setScalar(f.tint);
        }
        // As a dossier rises out of the leather pocket, its pocket-lip occlusion softens naturally!
        f.lipShadowMat.opacity = lerp(0.88, 0.24, liftFrac);
        // And when the front overlapping file lifts up, its cast shadow on the next file softens!
        if (f.overlapShadowMat && i > 0) {
          const prevLift = clamp(fileEntries[i - 1].lift / 0.64, 0, 1);
          f.overlapShadowMat.opacity = (i === 1 ? 0.86 : 0.78) * (1 - prevLift * 0.62) * (1 - liftFrac * 0.45);
        }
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

  // Sculpted antique silver rear bezel ring matching Classic's 360-degree Mirror inspection!
  const backBezelGeo = new THREE.TorusGeometry(1.0, 0.026, 14, 72);
  const backBezelMat = new THREE.MeshStandardMaterial({ color: 0xa6a39c, metalness: 0.90, roughness: 0.30 });
  const backBezel = new THREE.Mesh(backBezelGeo, backBezelMat);
  backBezel.scale.set(MIRROR_W * 0.364, MIRROR_H * 0.384, 1);
  backBezel.position.set(0, -0.01, -0.256);
  turnGroup.add(backBezel);
  disposables.push(backBezelGeo, backBezelMat);

  const glassGeo = new THREE.CircleGeometry(1, 72); glassGeo.scale(MIRROR_W * 0.318, MIRROR_H * 0.348, 1);
  const glassMesh = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({
    map: glassEngine.tex, emissive: new THREE.Color(0xffffff), emissiveMap: glassEngine.tex, emissiveIntensity: 0.98,
    roughness: 0.94, metalness: 0.02, envMapIntensity: 0.08,
  }));
  glassMesh.position.set(0, -0.01, -0.012); glassMesh.userData.station = 'parlor'; turnGroup.add(glassMesh);

  // Separate dirty-flagged retina typography plane recessed right inside the silver oval bezel (ZERO per-frame mipmap lag!)
  let textMat = null;
  if (glassEngine.textTex) {
    textMat = new THREE.MeshBasicMaterial({
      map: glassEngine.textTex,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    const textMesh = new THREE.Mesh(glassGeo, textMat);
    textMesh.position.set(0, -0.01, -0.008);
    textMesh.renderOrder = 2;
    turnGroup.add(textMesh);
    disposables.push(textMat, glassEngine.textTex);
  }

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
