import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeCanvas, loadFirstImage } from '@/engine/shared/canvas-utils';
import { attachStageVisibility, disposeThreeStage } from '@/engine/shared/stage-lifecycle';
import { soundscape } from '@/engine/shared/soundscape';
import { PROJECT_ARTIFACTS as ARTIFACTS } from '@/content/projects';
import {
  drawCleanCropped,
  toTexture,
  buildCroppedPaperUrl,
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
} from './folio-pbr';
import {
  createRoundedRectShape,
  createPocketShape,
  createNormalizedShapeFace,
  createCurvedPaperGeometry,
  createBrassCornerMesh,
  createErrorPathwayMedallion,
  buildCandleEnvironment,
} from './folio-geometry';

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

export function mountProjectsEngine(sectionEl) {
  let disposed = false;
  let cleanupFn = null;
  (async () => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stageWrap = document.getElementById('folioStageWrap');
  const canvas = document.getElementById('folioCanvas');
  const quickIndex = document.getElementById('quickIndex');

  const backdrop = document.getElementById('dialogBackdrop');
  const closeBtn = document.getElementById('closeDossier');
  const prevBtn = document.getElementById('prevDossier');
  const nextBtn = document.getElementById('nextDossier');

  const exhibitLabel = document.getElementById('exhibitLabel');
  const exhibitControls = document.getElementById('exhibitControls');
  const exhibitViewport = document.getElementById('exhibitViewport');
  const exhibitCaption = document.getElementById('exhibitCaption');
  const exhibitNote = document.getElementById('exhibitNote');
  const exhibitImagePicker = document.getElementById('exhibitImagePicker');

  const urlBar = document.getElementById('urlBar');
  const urlInput = document.getElementById('urlInput');
  const urlCancel = document.getElementById('urlCancel');
  const urlErr = document.getElementById('urlErr');

    const texStatus = document.getElementById('texStatus');
    const leatherInput = document.getElementById('leatherInput');
  
  const fields = {
    code: document.getElementById('dossierCode'),
    title: document.getElementById('dossierTitle'),
    subtitle: document.getElementById('dossierSubtitle'),
    metric: document.getElementById('dossierMetric'),
    stamp: document.getElementById('dossierStamp'),
    problem: document.getElementById('dossierProblem'),
    arch: document.getElementById('dossierArch'),
    outcome: document.getElementById('dossierOutcome'),
    stack: document.getElementById('dossierStack'),
    actions: document.getElementById('dossierActions')
  };

  let hoveredIdx = -1;
  let activeModalIdx = -1;
  let lastTriggerEl = null;

  const exhibitRuntime = ARTIFACTS.map((a) => ({
    imageUrl: a.media.image || '',
    imageEl: null,
    embedUrl: a.media.embedUrl || '',
    mode: a.media.image ? 'image' : (a.media.embedUrl ? 'embed' : 'placeholder'),
    embedActive: false
  }));

  // Streamlined Editorial Selector Strip — hovering lifts the matching 3D sheet cleanly
  quickIndex.innerHTML = '';
  const quickButtons = ARTIFACTS.map((item, idx) => {
    const row = document.createElement('article');
    row.className = 'quick-row';
    row.setAttribute('role', 'listitem');
    const linksHtml = (item.links || [])
      .slice(0, 2)
      .map((l) => `<a href="${l.href}" ${l.href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${l.label.replace('Inspect Repository', 'Repo')}</a>`)
      .join('');
    const tagsHtml = (item.stack || [])
      .slice(0, 3)
      .map((s) => `<span class="quick-row-tag">${s}</span>`)
      .join('');
    const num = String(idx + 1).padStart(2, '0');
    row.innerHTML = `
      <div class="qr-num">${num}</div>
      <div class="qr-main">
        <div class="qr-head">
          <span class="qr-title">${item.title}</span>
          <span class="qr-sub">${item.subtitle}</span>
        </div>
        <p class="qr-summary">${item.cardSummary || ''}</p>
        <p class="qr-metric">${item.impactMetric || ''}</p>
      </div>
      <div class="qr-tags">${tagsHtml}</div>
      <div class="qr-actions">
        <div class="quick-direct-links">${linksHtml}</div>
        <button type="button" class="quick-unseal-btn">Unseal ↗</button>
      </div>
    `;
    const unsealBtn = row.querySelector('.quick-unseal-btn');
    row.addEventListener('pointerenter', () => { hoveredIdx = idx; });
    row.addEventListener('pointerleave', () => { if (hoveredIdx === idx) hoveredIdx = -1; });
    unsealBtn.addEventListener('click', () => openDossier(idx, unsealBtn));
    quickIndex.appendChild(row);
    return row;
  });

  function openUrlComposer() {
    if (activeModalIdx < 0) return;
    const rt = exhibitRuntime[activeModalIdx];
    urlInput.value = rt.embedUrl || '';
    urlErr.classList.remove('show');
    urlBar.classList.add('open');
    urlInput.focus();
  }
  function closeUrlComposer() {
    urlBar.classList.remove('open');
    urlErr.classList.remove('show');
  }

  urlCancel.addEventListener('click', closeUrlComposer);
  urlBar.addEventListener('submit', (e) => {
    e.preventDefault();
    if (activeModalIdx < 0) return;
    let raw = urlInput.value.trim();
    if (!raw) {
      urlErr.textContent = 'Enter a valid http:// or https:// URL.';
      urlErr.classList.add('show');
      return;
    }
    if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Invalid scheme');
      const rt = exhibitRuntime[activeModalIdx];
      rt.embedUrl = parsed.href;
      rt.mode = 'embed';
      rt.embedActive = true;
      closeUrlComposer();
      renderExhibit(activeModalIdx);
    } catch {
      urlErr.textContent = 'Invalid URL format. Example: https://example.com';
      urlErr.classList.add('show');
    }
  });

  function renderExhibit(idx) {
    const item = ARTIFACTS[idx];
    const rt = exhibitRuntime[idx];
    exhibitControls.innerHTML = '';
    exhibitViewport.innerHTML = '';
    exhibitCaption.textContent = item.media.caption;
    exhibitNote.textContent = '';

    const addTab = (label, isActive, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `exhibit-tab${isActive ? ' active' : ''}`;
      b.textContent = label;
      b.addEventListener('click', onClick);
      exhibitControls.appendChild(b);
    };

    if (rt.imageUrl) {
      addTab('Capture', rt.mode === 'image', () => {
        rt.mode = 'image';
        rt.embedActive = false;
        closeUrlComposer();
        renderExhibit(idx);
      });
    }
    if (rt.embedUrl) {
      addTab('Interactive Site', rt.mode === 'embed', () => {
        rt.mode = 'embed';
        closeUrlComposer();
        renderExhibit(idx);
      });
    }
    addTab(rt.imageUrl ? 'Swap Image' : '+ Attach Image', false, () => {
      closeUrlComposer();
      exhibitImagePicker.value = '';
      exhibitImagePicker.click();
    });
    addTab(rt.embedUrl ? 'Edit URL' : '+ Live URL', false, openUrlComposer);

    if (rt.mode === 'image' && rt.imageUrl) {
      exhibitLabel.textContent = 'EXHIBIT A · MOUNTED VISUAL CAPTURE';
      const img = document.createElement('img');
      img.className = 'exhibit-img';
      img.src = rt.imageUrl;
      img.alt = `${item.title} preview`;
      exhibitViewport.appendChild(img);
    } else if (rt.mode === 'embed' && rt.embedUrl) {
      exhibitLabel.textContent = 'EXHIBIT A · INTERACTIVE WEBSITE EMBED';
      exhibitNote.textContent = 'Note: Some external sites block iframes via X-Frame-Options.';
      if (rt.embedActive) {
        const frame = document.createElement('iframe');
        frame.className = 'exhibit-iframe';
        frame.src = rt.embedUrl;
        frame.title = `${item.title} live preview`;
        frame.loading = 'lazy';
        frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
        exhibitViewport.appendChild(frame);
      } else {
        const gate = document.createElement('div');
        gate.className = 'embed-gate';
        gate.innerHTML = `
          <div class="embed-gate-title">Interactive Exhibit Ready</div>
          <div class="embed-gate-sub">${rt.embedUrl}</div>
          <div class="embed-actions">
            <button type="button" class="embed-action-btn" id="launchEmbedBtn">Launch Live Preview ▶</button>
          </div>
        `;
        exhibitViewport.appendChild(gate);
        gate.querySelector('#launchEmbedBtn').addEventListener('click', () => {
          rt.embedActive = true;
          renderExhibit(idx);
        });
      }
    } else {
      exhibitLabel.textContent = 'EXHIBIT A · VISUAL RECORD SLOT';
      const gate = document.createElement('div');
      gate.className = 'embed-gate';
      gate.innerHTML = `
        <div class="embed-gate-title">Mounted Exhibit Plate — ${item.title}</div>
        <div class="embed-gate-sub">
          Reserved 16:9 slot for a project screenshot or live interactive website.<br>
          Attach an image or mount a live URL right here to preview it:
        </div>
        <div class="embed-actions">
          <button type="button" class="embed-action-btn" id="pickImgNow">Attach Screenshot</button>
          <button type="button" class="embed-action-btn" id="setUrlNow">Embed Website URL</button>
        </div>
      `;
      exhibitViewport.appendChild(gate);
      gate.querySelector('#pickImgNow').addEventListener('click', () => {
        closeUrlComposer();
        exhibitImagePicker.value = '';
        exhibitImagePicker.click();
      });
      gate.querySelector('#setUrlNow').addEventListener('click', openUrlComposer);
    }
  }

  exhibitImagePicker.addEventListener('change', async () => {
    const f = exhibitImagePicker.files[0];
    if (!f || activeModalIdx < 0) return;
    const { img, url } = await loadImageFromBlob(f);
    const rt = exhibitRuntime[activeModalIdx];
    rt.imageUrl = url;
    rt.imageEl = img;
    rt.mode = 'image';
    renderExhibit(activeModalIdx);
    buildFolioScene();
  });

  function renderDossier(idx) {
    const item = ARTIFACTS[idx];
    if (!item) return;
    activeModalIdx = idx;
    closeUrlComposer();

    fields.code.textContent = `${item.tab} · ${item.code}`;
    fields.title.textContent = item.title;
    fields.subtitle.textContent = item.subtitle;
    if (fields.metric) {
      fields.metric.textContent = item.impactMetric || '';
      fields.metric.style.display = item.impactMetric ? '' : 'none';
    }
    fields.stamp.innerHTML = `${item.gradeFull}<small>RECORDED ${item.year}</small>`;
    fields.problem.textContent = item.problem;
    fields.arch.textContent = item.architecture;
    fields.outcome.textContent = item.outcome;

    fields.stack.innerHTML = '';
    item.stack.forEach((tag) => {
      const span = document.createElement('span');
      span.textContent = tag;
      fields.stack.appendChild(span);
    });

    fields.actions.innerHTML = '';
    item.links.forEach((link) => {
      const a = document.createElement('a');
      a.className = 'dossier-link';
      a.href = link.href;
      a.textContent = link.label;
      if (link.href !== '#') { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      fields.actions.appendChild(a);
    });

    renderExhibit(idx);
  }

  function openDossier(idx, triggerEl) {
    soundscape.playParchment();
    document.body.classList.add('dossier-open');
    lastTriggerEl = triggerEl || document.activeElement;
    renderDossier(idx);
    backdrop.scrollTop = 0;
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus({ preventScroll: true });
  }

  function closeDossier() {
    soundscape.playBrassClick();
    document.body.classList.remove('dossier-open');
    if (!backdrop.classList.contains('open')) return;
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    closeUrlComposer();
    if (activeModalIdx >= 0) exhibitRuntime[activeModalIdx].embedActive = false;
    activeModalIdx = -1;
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus({ preventScroll: true });
    }
  }

  closeBtn.addEventListener('click', closeDossier);
  prevBtn.addEventListener('click', () => {
    if (activeModalIdx < 0) return;
    renderDossier((activeModalIdx - 1 + ARTIFACTS.length) % ARTIFACTS.length);
    backdrop.scrollTop = 0;
  });
  nextBtn.addEventListener('click', () => {
    if (activeModalIdx < 0) return;
    renderDossier((activeModalIdx + 1) % ARTIFACTS.length);
    backdrop.scrollTop = 0;
  });
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeDossier(); });
  window.addEventListener('keydown', (e) => {
    if (!backdrop.classList.contains('open')) return;
    if (e.target && e.target.tagName === 'INPUT') {
      if (e.key === 'Escape') closeUrlComposer();
      return;
    }
    if (e.key === 'Escape') closeDossier();
    if (e.key === 'ArrowLeft') prevBtn.click();
    if (e.key === 'ArrowRight') nextBtn.click();
  });

  /* -----------------------------------------------------------------------
     THREE.JS RENDERER & CRISP SHADOW LIGHTING RIG
     ----------------------------------------------------------------------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.error('WebGL unavailable:', err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 45);
  camera.position.set(0, -0.06, 10.2);

  const envRT = buildCandleEnvironment(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.55;

  scene.add(new THREE.AmbientLight(0xd9ccb6, 0.28));

  // Upper-left desk lamp casts true soft physical shadows onto actual 3D paper & leather surfaces ONLY
  const lampLight = new THREE.DirectionalLight(0xffe7c2, 1.82);
  lampLight.position.set(-2.9, 4.6, 6.2);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.radius = 5;
  lampLight.shadow.camera.near = 1;
  lampLight.shadow.camera.far = 16;
  lampLight.shadow.camera.left = -3.8;
  lampLight.shadow.camera.right = 3.8;
  lampLight.shadow.camera.top = 3.0;
  lampLight.shadow.camera.bottom = -2.6;
  lampLight.shadow.bias = -0.00025;
  lampLight.shadow.normalBias = 0.012;
  scene.add(lampLight);

  const cursorLight = new THREE.PointLight(0xffe4b0, 14.5, 20, 1.5);
  cursorLight.position.set(0.5, 1.2, 3.3);
  scene.add(cursorLight);

  const rimLight = new THREE.PointLight(0x9fb2cc, 5.5, 20, 1.6);
  rimLight.position.set(4.8, 3.2, 2.4);
  scene.add(rimLight);

  // Soft warm flank fills so inspecting 90° sideways lights supple matte calfskin & stacked pages without glare
  const leftFlankLight = new THREE.PointLight(0xffd99e, 5.4, 18, 1.5);
  leftFlankLight.position.set(-6.4, 0.8, 0.4);
  scene.add(leftFlankLight);
  const rightFlankLight = new THREE.PointLight(0xffd99e, 5.4, 18, 1.5);
  rightFlankLight.position.set(6.4, 0.8, 0.4);
  scene.add(rightFlankLight);

  const deskShadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.ShadowMaterial({ opacity: 0.22 })
  );
  deskShadowPlane.position.set(0, -0.35, -1.65);
  deskShadowPlane.receiveShadow = true;
  scene.add(deskShadowPlane);

  /* -----------------------------------------------------------------------
     NESTED 3D FOLIO GROUPS + DEEP CAVITY FOR CLEAR LAYERED FILE SEPARATION
     ----------------------------------------------------------------------- */
  const folioTiltGroup = new THREE.Group();
  const folioTurnGroup = new THREE.Group();
  folioTiltGroup.add(folioTurnGroup);
  scene.add(folioTiltGroup);

  let ornateLeatherSource = null;
  let plainLeatherSource = createFallbackLeatherCanvas();
  let paperSource = createFallbackPaperCanvas();
  let ornateLoaded = false;
  let plainLoaded = false;
  let paperLoaded = false;
  document.documentElement.style.setProperty('--paper-url', `url("${buildCroppedPaperUrl(paperSource)}")`);

  const FW = 6.2;
  const FH = 3.55;
  const POCKET_H = 1.94;
  const POCKET_W = FW + 0.08;

  // Deep physical leather folio cavity accommodating THREE thick multi-page dossier packets!
  // Back Board at -0.44 -> File 2 (Right) at -0.22 -> File 1 (Mid) at -0.02 -> File 0 (Left) at +0.18 -> Front Pocket at +0.36
  const BACK_Z = -0.44;
  const POCKET_Z = 0.36;

  let fileEntries = [];
  let grabbableMeshes = [];
  let disposableBag = [];

  function clearFolio() {
    while (folioTurnGroup.children.length > 0) folioTurnGroup.remove(folioTurnGroup.children[0]);
    disposableBag.forEach((d) => d && typeof d.dispose === 'function' && d.dispose());
    disposableBag = [];
    fileEntries = [];
    grabbableMeshes = [];
  }

  function buildFolioScene() {
    clearFolio();

    const interiorMaps = compileInteriorBoardMaps(plainLeatherSource, renderer);
    const rearCoverMaps = compileRearCoverMaps(plainLeatherSource, renderer);
    const pocketMaps = compilePocketMaps(ornateLeatherSource, plainLeatherSource, ornateLoaded, renderer);

    const brassHardwareMat = new THREE.MeshStandardMaterial({
      color: 0xd4b068,
      metalness: 0.88,
      roughness: 0.28
    });
    const gussetPBR = createLeatherGussetPBR(renderer);
    const leatherEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x5c3d2d,
      map: gussetPBR.map,
      normalMap: gussetPBR.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.82,
      metalness: 0.03
    });
    const leatherGussetMat = new THREE.MeshStandardMaterial({
      color: 0xdccbc0,
      map: gussetPBR.map,
      normalMap: gussetPBR.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughness: 0.80,
      metalness: 0.04
    });
    const oxbloodDividerMat = new THREE.MeshStandardMaterial({
      color: 0x4c1d18,
      roughness: 0.72,
      metalness: 0.04
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0x7c1f1b,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide
    });

    /* 1. BACK LEATHER BOARD + NIGHTHAWKS REAR COVER + 3D ERROR PATHWAY MEDALLION */
    const backShape = createRoundedRectShape(FW, FH, 0.16);
    const backExtrude = new THREE.ExtrudeGeometry(backShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 16
    });
    backExtrude.translate(0, 0, -0.034);
    const backBody = new THREE.Mesh(backExtrude, leatherEdgeMat);
    backBody.position.set(0, -0.22, BACK_Z);
    backBody.castShadow = true;
    backBody.receiveShadow = true;
    folioTurnGroup.add(backBody);
    grabbableMeshes.push(backBody);

    const backFaceGeo = createNormalizedShapeFace(backShape, FW, FH);
    const backFaceMat = new THREE.MeshStandardMaterial({
      map: interiorMaps.map,
      normalMap: interiorMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.92,
      metalness: 0.02
    });
    const backFace = new THREE.Mesh(backFaceGeo, backFaceMat);
    backFace.position.set(0, -0.22, BACK_Z + 0.034 + 0.023);
    backFace.receiveShadow = true;
    folioTurnGroup.add(backFace);
    grabbableMeshes.push(backFace);

    const rearCoverMat = new THREE.MeshStandardMaterial({
      map: rearCoverMaps.map,
      normalMap: rearCoverMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: rearCoverMaps.roughnessMap,
      roughness: 1.0,
      metalnessMap: rearCoverMaps.metalnessMap,
      metalness: 1.0,
      emissive: new THREE.Color(0xffe7b3),
      emissiveMap: rearCoverMaps.emissiveMap,
      emissiveIntensity: 0.55
    });
    const rearCoverMesh = new THREE.Mesh(backFaceGeo, rearCoverMat);
    rearCoverMesh.position.set(0, -0.22, BACK_Z - 0.034 - 0.023);
    rearCoverMesh.rotation.y = Math.PI;
    rearCoverMesh.receiveShadow = true;
    folioTurnGroup.add(rearCoverMesh);
    grabbableMeshes.push(rearCoverMesh);

    // Centered 3D Sculpted Antique-Brass ERROR PATHWAY Medallion on Rear Cover!
    const rearErrorMedallion = createErrorPathwayMedallion();
    rearErrorMedallion.scale.setScalar(1.48);
    rearErrorMedallion.position.set(0, -0.22 + FH * 0.07, BACK_Z - 0.062);
    rearErrorMedallion.rotation.y = Math.PI;
    folioTurnGroup.add(rearErrorMedallion);

    const topLeftBrass = createBrassCornerMesh(0.36, 0.114, brassHardwareMat);
    topLeftBrass.position.set(-FW / 2 - 0.015, -0.22 + FH / 2 + 0.015, BACK_Z);
    topLeftBrass.rotation.z = -Math.PI / 2;
    folioTurnGroup.add(topLeftBrass);

    const topRightBrass = createBrassCornerMesh(0.36, 0.114, brassHardwareMat);
    topRightBrass.position.set(FW / 2 + 0.015, -0.22 + FH / 2 + 0.015, BACK_Z);
    topRightBrass.rotation.z = Math.PI;
    folioTurnGroup.add(topRightBrass);

    /* 2. SCULPTED 3-PLEAT ACCORDION LEATHER GUSSETS, SADDLE STITCHING, BRASS RIVETS & SIDE BUCKLE STRAPS */
    const pocketY = -0.22 - FH / 2 + POCKET_H / 2 - 0.02;
    const gussetDepth = POCKET_Z - BACK_Z;
    const gussetMidZ = (POCKET_Z + BACK_Z) * 0.5;
    const gussetH = POCKET_H - 0.10;

    // Bottom stitched leather rail + 4 protective antique-brass purse studs
    const botGussetGeo = new THREE.BoxGeometry(FW - 0.06, 0.075, gussetDepth + 0.02);
    const botGusset = new THREE.Mesh(botGussetGeo, leatherGussetMat);
    botGusset.position.set(0, pocketY - POCKET_H / 2 + 0.015, gussetMidZ);
    folioTurnGroup.add(botGusset);

    const footGeo = new THREE.CylinderGeometry(0.055, 0.072, 0.05, 16);
    [-FW * 0.36, -FW * 0.12, FW * 0.12, FW * 0.36].forEach((fx) => {
      const foot = new THREE.Mesh(footGeo, brassHardwareMat);
      foot.position.set(fx, pocketY - POCKET_H / 2 - 0.032, gussetMidZ);
      folioTurnGroup.add(foot);
    });

    // Helper: sculpted 3-pleat accordion bellows wing extruded vertically along Y
    const buildAccordionSide = (sign) => {
      const sideGrp = new THREE.Group();
      // 2D bellows profile in (x = outward thickness, y = depth along Z)
      const pleatShape = new THREE.Shape();
      const d = gussetDepth * 0.5;
      const wall = 0.048;
      const inD = 0.085;
      pleatShape.moveTo(0, -d);
      pleatShape.lineTo(wall, -d);
      pleatShape.lineTo(wall - inD * 0.7, -d * 0.48);
      pleatShape.lineTo(wall + 0.018, 0);
      pleatShape.lineTo(wall - inD * 0.7, d * 0.48);
      pleatShape.lineTo(wall, d);
      pleatShape.lineTo(0, d);
      pleatShape.lineTo(-0.042, d * 0.48);
      pleatShape.lineTo(-0.018, 0);
      pleatShape.lineTo(-0.042, -d * 0.48);
      pleatShape.closePath();

      const pleatGeo = new THREE.ExtrudeGeometry(pleatShape, {
        depth: gussetH,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2
      });
      // Map extrusion axis (Z) to vertical Y, and shape Y to world Z!
      pleatGeo.rotateX(-Math.PI / 2);

      const pleatMesh = new THREE.Mesh(pleatGeo, leatherGussetMat);
      if (sign < 0) pleatMesh.rotation.y = Math.PI;
      pleatMesh.position.set(sign * (FW * 0.5 - 0.018), pocketY - gussetH * 0.5, gussetMidZ);
      pleatMesh.castShadow = true;
      pleatMesh.receiveShadow = true;
      sideGrp.add(pleatMesh);

      // Vertical dome-headed antique-brass seam rivets pinned neatly down both front & rear leather margins
      const rivetGeo = new THREE.SphereGeometry(0.022, 12, 10);
      for (let r = 0; r < 5; r++) {
        const ry = pocketY - gussetH * 0.40 + (r / 4) * (gussetH * 0.80);
        [-d + 0.045, d - 0.045].forEach((rz) => {
          const rv = new THREE.Mesh(rivetGeo, brassHardwareMat);
          rv.scale.set(0.65, 1.0, 1.0);
          rv.position.set(sign * (FW * 0.5 + 0.036), ry, gussetMidZ + rz);
          sideGrp.add(rv);
        });
      }

      // Sculpted leather cinch strap + antique-brass rectangular side buckle spanning across the bellows!
      const strapGeo = new THREE.BoxGeometry(0.032, 0.22, gussetDepth + 0.05);
      const strap = new THREE.Mesh(strapGeo, leatherEdgeMat);
      strap.position.set(sign * (FW * 0.5 + 0.040), pocketY + 0.24, gussetMidZ);
      sideGrp.add(strap);

      const buckleGeo = new THREE.TorusGeometry(0.115, 0.018, 10, 4);
      buckleGeo.rotateY(Math.PI / 2);
      buckleGeo.rotateX(Math.PI / 4);
      const buckle = new THREE.Mesh(buckleGeo, brassHardwareMat);
      buckle.scale.set(1.0, 1.25, 0.92);
      buckle.position.set(sign * (FW * 0.5 + 0.056), pocketY + 0.24, gussetMidZ);
      sideGrp.add(buckle);

      const pinGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.14, 8);
      pinGeo.rotateX(Math.PI / 2);
      const pin = new THREE.Mesh(pinGeo, brassHardwareMat);
      pin.position.set(sign * (FW * 0.5 + 0.062), pocketY + 0.24, gussetMidZ);
      sideGrp.add(pin);

      // Upper brass corner lip wrapping cleanly along the front top edge of the side pocket
      const rimCapGeo = new THREE.BoxGeometry(0.072, 0.042, gussetDepth + 0.04);
      const rimCap = new THREE.Mesh(rimCapGeo, brassHardwareMat);
      rimCap.position.set(sign * (FW * 0.5 + 0.008), pocketY + gussetH * 0.5 + 0.012, gussetMidZ);
      sideGrp.add(rimCap);

      disposableBag.push(pleatGeo, rivetGeo, strapGeo, buckleGeo, pinGeo, rimCapGeo);
      return sideGrp;
    };

    const leftGusset = buildAccordionSide(-1);
    const rightGusset = buildAccordionSide(1);
    folioTurnGroup.add(leftGusset, rightGusset);

    // Two sculpted oxblood leather internal dividers: low center trough tucked safely below the front pocket U-notch
    // so every dossier engraving stays 100% unobstructed from the front, sweeping up into tall side retention cheeks
    // with fine brass rim caps that neatly separate all three packets from the side view!
    const divHalfW = (FW - 0.12) * 0.5;
    const divBotY = -1.95;
    const divMidY = -0.44;
    const divWingY = 0.80;
    const divShape = new THREE.Shape();
    divShape.moveTo(-divHalfW, divBotY);
    divShape.lineTo(divHalfW, divBotY);
    divShape.lineTo(divHalfW, divWingY - 0.04);
    divShape.quadraticCurveTo(divHalfW, divWingY, divHalfW - 0.04, divWingY);
    divShape.lineTo(divHalfW - 0.17, divWingY);
    divShape.bezierCurveTo(divHalfW - 0.25, divWingY, divHalfW - 0.22, divMidY, divHalfW - 0.36, divMidY);
    divShape.lineTo(-(divHalfW - 0.36), divMidY);
    divShape.bezierCurveTo(-(divHalfW - 0.22), divMidY, -(divHalfW - 0.25), divWingY, -(divHalfW - 0.17), divWingY);
    divShape.lineTo(-(divHalfW - 0.04), divWingY);
    divShape.quadraticCurveTo(-divHalfW, divWingY, -divHalfW, divWingY - 0.04);
    divShape.closePath();

    const divGeo = new THREE.ExtrudeGeometry(divShape, {
      depth: 0.022,
      bevelEnabled: false,
      curveSegments: 16
    });
    divGeo.translate(0, 0, -0.011);

    const divTrimGeo = new THREE.BoxGeometry(0.18, 0.018, 0.026);
    [-0.135, 0.095].forEach((dz) => {
      const div = new THREE.Mesh(divGeo, oxbloodDividerMat);
      div.position.set(0, 0, dz);
      div.castShadow = true;
      div.receiveShadow = true;
      folioTurnGroup.add(div);
      [-1, 1].forEach((sx) => {
        const trim = new THREE.Mesh(divTrimGeo, brassHardwareMat);
        trim.position.set(sx * (divHalfW - 0.11), divWingY + 0.005, dz);
        folioTurnGroup.add(trim);
      });
    });
    disposableBag.push(divTrimGeo);

    disposableBag.push(
      backExtrude, backFaceGeo, backFaceMat, rearCoverMat,
      interiorMaps.map, interiorMaps.normalMap,
      rearCoverMaps.map, rearCoverMaps.normalMap, rearCoverMaps.roughnessMap, rearCoverMaps.metalnessMap, rearCoverMaps.emissiveMap,
      botGussetGeo, footGeo, divGeo,
      gussetPBR.map, gussetPBR.normalMap, leatherGussetMat, oxbloodDividerMat, ribbonMat,
      brassHardwareMat, leatherEdgeMat
    );

    /* 3. THREE THICK, STUFFED MULTI-PAGE DOSSIER PACKETS
          Each artifact is now a rich 0.132-thick bound brief with striated left/right/top sheet edges,
          3 fanned loose inner leaves, and crimson silk bookmark ribbon tails peeking from the top! */
    const paperW = 1.98;
    const paperH = 2.74;
    const PACKET_D = 0.132;
    const layoutSpecs = [
      { x: -1.78, y: 0.22, z:  0.200, rotZ:  0.095, hoverRotZ:  0.045, curlSeed: 0.4, restTint: 1.00, shadowBase: 0.48 },
      { x:  0.00, y: 0.34, z: -0.020, rotZ: -0.012, hoverRotZ:  0.000, curlSeed: 1.9, restTint: 0.92, shadowBase: 0.45 },
      { x:  1.78, y: 0.26, z: -0.245, rotZ: -0.095, hoverRotZ: -0.045, curlSeed: 3.4, restTint: 0.85, shadowBase: 0.38 }
    ];

    const pageEdgesTex = createStackedPagesEdgeTexture(renderer, false);
    const pageEdgesTopTex = createStackedPagesEdgeTexture(renderer, true);
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      map: pageEdgesTex,
      roughness: 0.92,
      metalness: 0.01,
    });
    const pageEdgeTopMat = new THREE.MeshStandardMaterial({
      map: pageEdgesTopTex,
      roughness: 0.92,
      metalness: 0.01,
    });
    const packetFrontBackMat = new THREE.MeshStandardMaterial({
      color: 0xd8cab0,
      roughness: 0.94,
      metalness: 0.01,
    });

    const subCv = makeCanvas(512, 682);
    drawCleanCropped(subCv.getContext('2d'), paperSource, 512, 682, 0.075);
    const subSheetTex = toTexture(subCv, renderer, true);
    const subSheetMat = new THREE.MeshStandardMaterial({
      map: subSheetTex,
      color: 0xcdbfa3,
      roughness: 0.95,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    disposableBag.push(pageEdgesTex, pageEdgesTopTex, pageEdgeMat, pageEdgeTopMat, packetFrontBackMat, subSheetTex, subSheetMat);

    ARTIFACTS.forEach((artifact, idx) => {
      const spec = layoutSpecs[idx];
      const fileGroup = new THREE.Group();
      fileGroup.position.set(spec.x, spec.y, spec.z);
      fileGroup.rotation.z = spec.rotZ;

      const pMaps = compilePaperDossierMaps(paperSource, artifact, exhibitRuntime[idx].imageEl, renderer);
      const backPaperTex = compilePaperBackTexture(paperSource, artifact, renderer);
      const tabFrontTex = compileTabTexture(paperSource, artifact.tab, renderer, false);
      const tabBackTex = compileTabTexture(paperSource, artifact.tab, renderer, true);

      // Solid multi-page stacked-paper core block (striated on left, right, top & bottom edges!)
      const stackGeo = new THREE.BoxGeometry(paperW - 0.01, paperH - 0.01, PACKET_D);
      const stackMats = [pageEdgeMat, pageEdgeMat, pageEdgeTopMat, pageEdgeTopMat, packetFrontBackMat, packetFrontBackMat];
      const stackBlock = new THREE.Mesh(stackGeo, stackMats);
      stackBlock.castShadow = true;
      stackBlock.receiveShadow = true;
      stackBlock.userData.artifactIdx = idx;
      fileGroup.add(stackBlock);
      grabbableMeshes.push(stackBlock);

      const mainGeo = createCurvedPaperGeometry(paperW, paperH, spec.curlSeed);

      // Front printed cover sheet sitting flush on the front of the thick stack
      const mainMat = new THREE.MeshStandardMaterial({
        map: pMaps.map,
        normalMap: pMaps.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        color: new THREE.Color().setScalar(spec.restTint),
        roughness: 0.92,
        metalness: 0.01,
        side: THREE.FrontSide
      });
      const mainMesh = new THREE.Mesh(mainGeo, mainMat);
      mainMesh.position.z = PACKET_D * 0.5 + 0.008;
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;
      mainMesh.userData.artifactIdx = idx;
      fileGroup.add(mainMesh);
      grabbableMeshes.push(mainMesh);

      // Proper non-mirrored rear paper face sitting flush on the back of the thick stack
      const backPaperMat = new THREE.MeshStandardMaterial({
        map: backPaperTex,
        color: new THREE.Color().setScalar(spec.restTint),
        roughness: 0.94,
        metalness: 0.01,
        side: THREE.BackSide
      });
      const backPaperMesh = new THREE.Mesh(mainGeo, backPaperMat);
      backPaperMesh.position.z = -(PACKET_D * 0.5 + 0.008);
      backPaperMesh.userData.artifactIdx = idx;
      fileGroup.add(backPaperMesh);
      grabbableMeshes.push(backPaperMesh);

      // Solid Extruded File Tab (Front + Right-Reading Rear + thickness!)
      const tabW = paperW * 0.56;
      const tabH = 0.21;
      const tabShape = createRoundedRectShape(tabW, tabH, 0.045);
      const tabGeo = createNormalizedShapeFace(tabShape, tabW, tabH);
      const tabBodyGeo = new THREE.ExtrudeGeometry(tabShape, { depth: 0.018, bevelEnabled: false });
      tabBodyGeo.translate(0, 0, -0.009);
      const tabBody = new THREE.Mesh(tabBodyGeo, pageEdgeMat);
      tabBody.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25));
      tabBody.castShadow = true;
      tabBody.userData.artifactIdx = idx;
      fileGroup.add(tabBody);
      grabbableMeshes.push(tabBody);

      const tabFrontMat = new THREE.MeshStandardMaterial({
        map: tabFrontTex,
        color: new THREE.Color().setScalar(spec.restTint),
        roughness: 0.92,
        metalness: 0.01,
        side: THREE.FrontSide
      });
      const tabFrontMesh = new THREE.Mesh(tabGeo, tabFrontMat);
      tabFrontMesh.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25) + 0.011);
      tabFrontMesh.castShadow = true;
      tabFrontMesh.receiveShadow = true;
      tabFrontMesh.userData.artifactIdx = idx;
      fileGroup.add(tabFrontMesh);
      grabbableMeshes.push(tabFrontMesh);

      const tabBackMat = new THREE.MeshStandardMaterial({
        map: tabBackTex,
        color: new THREE.Color().setScalar(spec.restTint),
        roughness: 0.94,
        metalness: 0.01,
        side: THREE.BackSide
      });
      const tabBackMesh = new THREE.Mesh(tabGeo, tabBackMat);
      tabBackMesh.position.set(-paperW * 0.17, paperH * 0.5 + tabH * 0.42, -(PACKET_D * 0.25) - 0.011);
      tabBackMesh.userData.artifactIdx = idx;
      fileGroup.add(tabBackMesh);
      grabbableMeshes.push(tabBackMesh);

      // Three subtly fanned peeking inner parchment sheets + crimson bookmark ribbon tail!
      const underGeoA = createCurvedPaperGeometry(paperW * 0.99, paperH * 0.99, spec.curlSeed + 0.7);
      const underMeshA = new THREE.Mesh(underGeoA, subSheetMat);
      underMeshA.position.set(0.042, 0.026, 0.032);
      underMeshA.rotation.z = -0.018;
      underMeshA.castShadow = true;
      underMeshA.receiveShadow = true;
      fileGroup.add(underMeshA);

      const underGeoB = createCurvedPaperGeometry(paperW * 0.985, paperH * 0.985, spec.curlSeed + 1.4);
      const underMeshB = new THREE.Mesh(underGeoB, subSheetMat);
      underMeshB.position.set(-0.036, 0.038, -0.032);
      underMeshB.rotation.z = 0.020;
      underMeshB.castShadow = true;
      underMeshB.receiveShadow = true;
      fileGroup.add(underMeshB);

      const underGeoC = createCurvedPaperGeometry(paperW * 0.995, paperH * 0.995, spec.curlSeed + 2.2);
      const underMeshC = new THREE.Mesh(underGeoC, subSheetMat);
      underMeshC.position.set(0.016, 0.048, -0.004);
      underMeshC.rotation.z = 0.008;
      fileGroup.add(underMeshC);

      // Crimson satin silk bookmark ribbon tail tucked clear of the left-aligned index tab
      if (idx !== 1) {
        const ribH = idx === 0 ? 0.24 : 0.21;
        const ribGeo = new THREE.BoxGeometry(0.072, ribH, 0.008);
        const rib = new THREE.Mesh(ribGeo, ribbonMat);
        rib.position.set(idx === 0 ? 0.54 : 0.46, paperH * 0.5 + 0.055, 0.004);
        rib.rotation.z = idx === 0 ? -0.14 : 0.08;
        fileGroup.add(rib);
        disposableBag.push(ribGeo);
      }

      disposableBag.push(underGeoC);

      // Real PCFSoftShadowMap handles all physical packet-to-packet shadows (no fake floating shadow planes in empty air!)
      folioTurnGroup.add(fileGroup);

      fileEntries.push({
        group: fileGroup,
        spec,
        mats: [mainMat, backPaperMat, tabFrontMat, tabBackMat],
        lift: 0,
        shiftX: 0,
        shiftZ: 0,
        rotZ: spec.rotZ,
        tint: spec.restTint
      });

      disposableBag.push(
        stackGeo, mainGeo, mainMat, backPaperMat, pMaps.map, pMaps.normalMap, backPaperTex,
        tabGeo, tabBodyGeo, tabFrontMat, tabBackMat, tabFrontTex, tabBackTex,
        underGeoA, underGeoB
      );
    });

    /* 4. FRONT ORNATE VICTORIAN-GOTHIC LEATHER POCKET + FRONT ERROR MEDALLION */
    const pocketShape = createPocketShape(POCKET_W, POCKET_H, 0.17);
    const pocketExtrude = new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.024,
      bevelSegments: 4,
      curveSegments: 24
    });
    pocketExtrude.translate(0, 0, -0.024);

    const pocketBody = new THREE.Mesh(pocketExtrude, leatherEdgeMat);
    pocketBody.position.set(0, pocketY, POCKET_Z);
    pocketBody.castShadow = true;
    pocketBody.receiveShadow = true;
    folioTurnGroup.add(pocketBody);
    grabbableMeshes.push(pocketBody);

    const pocketFaceGeo = createNormalizedShapeFace(pocketShape, POCKET_W, POCKET_H);
    const pocketFaceMat = new THREE.MeshStandardMaterial({
      map: pocketMaps.map,
      normalMap: pocketMaps.normalMap,
      normalScale: new THREE.Vector2(1.18, 1.18),
      roughnessMap: pocketMaps.roughnessMap,
      roughness: 1.0,
      metalnessMap: pocketMaps.metalnessMap,
      metalness: 1.0,
      emissive: new THREE.Color(0xffe7b3),
      emissiveMap: pocketMaps.emissiveMap,
      emissiveIntensity: 0.62
    });
    const pocketFace = new THREE.Mesh(pocketFaceGeo, pocketFaceMat);
    pocketFace.position.set(0, pocketY, POCKET_Z + 0.024 + 0.025);
    pocketFace.receiveShadow = true;
    folioTurnGroup.add(pocketFace);
    grabbableMeshes.push(pocketFace);

    const botLeftBrass = createBrassCornerMesh(0.42, 0.12, brassHardwareMat);
    botLeftBrass.position.set(-POCKET_W / 2 - 0.02, pocketY - POCKET_H / 2 - 0.02, POCKET_Z);
    folioTurnGroup.add(botLeftBrass);

    const botRightBrass = createBrassCornerMesh(0.42, 0.12, brassHardwareMat);
    botRightBrass.position.set(POCKET_W / 2 + 0.02, pocketY - POCKET_H / 2 - 0.02, POCKET_Z);
    botRightBrass.rotation.z = Math.PI / 2;
    folioTurnGroup.add(botRightBrass);

    const errorMedallion = createErrorPathwayMedallion();
    errorMedallion.position.set(POCKET_W * 0.37, pocketY - POCKET_H * 0.18, POCKET_Z + 0.056);
    folioTurnGroup.add(errorMedallion);

    disposableBag.push(
      pocketExtrude, pocketFaceGeo, pocketFaceMat,
      pocketMaps.map, pocketMaps.normalMap, pocketMaps.roughnessMap, pocketMaps.metalnessMap, pocketMaps.emissiveMap
    );

    canvas.classList.add('ready');
    renderer.shadowMap.needsUpdate = true;
  }

  /* -----------------------------------------------------------------------
     PHYSICAL GRAB-AND-TURN + TWO-SIDED FILE PICKING + MOMENTUM SNAP
     ----------------------------------------------------------------------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const motion = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  let lastHoverCheck = 0;

  const turnState = { angle: 0, targetAngle: 0, vel: 0 };

  const drag = {
    mode: 'idle',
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
    lift: 0,
    clickedPaperIdx: -1
  };

  function raycastCanvas(clientX, clientY, targets) {
    if (!targets.length) return [];
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    ndc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(targets, false);
  }

  // Works cleanly from BOTH front and back (occluded by whichever leather cover faces the camera!)
  function hitTestPaper(clientX, clientY) {
    if (drag.mode === 'dragging') return -1;
    const hits = raycastCanvas(clientX, clientY, grabbableMeshes);
    if (!hits.length) return -1;
    const topObj = hits[0].object;
    return typeof topObj.userData.artifactIdx === 'number' ? topObj.userData.artifactIdx : -1;
  }

  function hitTestFolio(clientX, clientY) {
    return raycastCanvas(clientX, clientY, grabbableMeshes).length > 0;
  }

  function beginDrag(e) {
    drag.mode = 'dragging';
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.angularVel = 0;
    turnState.vel = 0;
    hoveredIdx = -1;
    quickButtons.forEach((b) => b.classList.remove('is-hover'));
    document.body.classList.add('folio-grabbing');
    canvas.classList.add('is-grabbing');
    canvas.classList.remove('can-click', 'can-grab');
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  }

  function finishDrag() {
    if (drag.mode === 'idle') return;
    const wasDragging = drag.mode === 'dragging';
    const clickedIdx = drag.clickedPaperIdx;
    const totalDist = drag.totalDist;
    const pid = drag.pointerId;

    drag.mode = 'idle';
    drag.pointerId = null;
    drag.clickedPaperIdx = -1;
    document.body.classList.remove('folio-grabbing', 'dossier-open');
    canvas.classList.remove('is-grabbing');
    if (pid != null) {
      try { canvas.releasePointerCapture(pid); } catch {}
    }

    if (wasDragging) {
      const idleMs = performance.now() - drag.lastMoveTime;
      const releaseVel = idleMs > 95 ? 0 : drag.angularVel;
      const projected = turnState.angle + releaseVel * 0.16;
      turnState.targetAngle = Math.round(projected / Math.PI) * Math.PI;
      turnState.vel = releaseVel * 0.42;
      drag.angularVel = 0;
    } else if (totalDist < 6 && clickedIdx >= 0) {
      openDossier(clickedIdx, quickButtons[clickedIdx]);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    if (!hitTestFolio(e.clientX, e.clientY)) return;

    drag.mode = 'pending';
    drag.pointerId = e.pointerId;
    drag.isTouch = e.pointerType === 'touch';
    drag.startX = drag.lastX = e.clientX;
    drag.startY = drag.lastY = e.clientY;
    drag.lastMoveTime = performance.now();
    drag.totalDist = 0;
    drag.angularVel = 0;
    drag.clickedPaperIdx = hitTestPaper(e.clientX, e.clientY);
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const insideCanvas =
      e.clientX >= rect.left && e.clientX <= rect.right &&
      e.clientY >= rect.top && e.clientY <= rect.bottom;

    if (insideCanvas || drag.mode === 'dragging') {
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

        const turnSpan = Math.max(rect.width * 0.36, 200);
        const dAngle = (dx / turnSpan) * Math.PI;
        turnState.angle += dAngle;
        turnState.targetAngle = turnState.angle;

        const instVel = clamp(dAngle / dt, -18, 18);
        drag.angularVel = lerp(drag.angularVel, instVel, 0.38);
        drag.pitchOffset = clamp(drag.pitchOffset + dy * 0.003, -0.34, 0.34);

        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.lastMoveTime = now;
      }
      return;
    }

    if (!insideCanvas) return;

    const nowMs = performance.now();
    if (nowMs - lastHoverCheck < 32) return;
    lastHoverCheck = nowMs;

    const paperHit = hitTestPaper(e.clientX, e.clientY);
    hoveredIdx = paperHit;
    quickButtons.forEach((b, i) => b.classList.toggle('is-hover', i === paperHit));

    if (paperHit >= 0) {
      canvas.classList.add('can-click');
      canvas.classList.remove('can-grab');
    } else if (hitTestFolio(e.clientX, e.clientY)) {
      canvas.classList.add('can-grab');
      canvas.classList.remove('can-click');
    } else {
      canvas.classList.remove('can-click', 'can-grab');
    }
  }, { passive: true });

  window.addEventListener('pointerup', finishDrag, { passive: true });
  window.addEventListener('pointercancel', finishDrag, { passive: true });

  canvas.addEventListener('pointerleave', () => {
    if (drag.mode === 'dragging') return;
    motion.tx = 0.5;
    motion.ty = 0.5;
    hoveredIdx = -1;
    canvas.classList.remove('can-click', 'can-grab');
    quickButtons.forEach((b) => b.classList.remove('is-hover'));
  });

  function resize() {
    const w = stageWrap.clientWidth || window.innerWidth;
    const h = stageWrap.clientHeight || 520;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const vw = vh * camera.aspect;
    const fitScale = Math.min((vw * 0.94) / 6.45, (vh * 0.88) / 4.25);
    folioTiltGroup.scale.setScalar(fitScale);
  }
  window.addEventListener('resize', resize);
  resize();

  /* -----------------------------------------------------------------------
     TEXTURE LOADER
     ----------------------------------------------------------------------- */
  function updateTexStatus() {}

  

  await Promise.race([
    Promise.all([
      document.fonts.load('600 44px "Cinzel"'),
      document.fonts.load('400 98px "Instrument Serif"'),
      document.fonts.load('600 28px "Cormorant Garamond"'),
      document.fonts.load('600 25px "JetBrains Mono"')
    ]),
    new Promise((r) => setTimeout(r, 1200))
  ]);

  const [fetchedOrnate, fetchedPlain, fetchedPaper] = await Promise.all([
    loadFirstImage(['/assets/folder-ornate-leather.webp']),
    loadFirstImage(['/assets/folder-leather.webp']),
    loadFirstImage(['/assets/archival-paper.webp'])
  ]);

  let needsRebuild = false;
  if (fetchedOrnate) { ornateLeatherSource = fetchedOrnate.img; ornateLoaded = true; needsRebuild = true; }
  if (fetchedPlain) { plainLeatherSource = fetchedPlain.img; plainLoaded = true; needsRebuild = true; }
  if (fetchedPaper) {
    paperSource = fetchedPaper.img;
    paperLoaded = true;
    document.documentElement.style.setProperty('--paper-url', `url("${buildCroppedPaperUrl(fetchedPaper.img)}")`);
    needsRebuild = true;
  }

  await Promise.all(ARTIFACTS.map(async (a, idx) => {
    const coverSrc = a.media.coverImage || a.media.image;
    if (!coverSrc) return;
    const loaded = await loadFirstImage([coverSrc]);
    if (loaded) {
      exhibitRuntime[idx].imageEl = loaded.img;
      needsRebuild = true;
    }
  }));

  if (disposed) return;
  buildFolioScene();

  /* -----------------------------------------------------------------------
     ANIMATION LOOP (WORKS ON BOTH SIDES + DYNAMIC DEPTH SHADOWS ON HOVER!)
     ----------------------------------------------------------------------- */
  let prevNow = performance.now();
  let folioRaf = 0;
  let folioActive = false;
  function animate(now) {
    if (!folioActive || disposed) return;
    const dt = clamp((now - prevNow) * 0.001, 0.001, 0.05);
    prevNow = now;
    const amp = reduceMotion ? 0 : 1;
    const isDragging = drag.mode === 'dragging';

    motion.x += (motion.tx - motion.x) * 0.07;
    motion.y += (motion.ty - motion.y) * 0.07;

    if (!isDragging) {
      const stiffness = 62;
      const damping = 12.8;
      const force = (turnState.targetAngle - turnState.angle) * stiffness;
      turnState.vel += (force - turnState.vel * damping) * dt;
      turnState.angle += turnState.vel * dt;
      drag.pitchOffset *= Math.exp(-dt * 9.0);
    }

    const targetLift = isDragging ? 0.10 : 0.0;
    drag.lift += (targetLift - drag.lift) * (1 - Math.exp(-dt * 12));
    const midTurnSin = Math.abs(Math.sin(turnState.angle));
    folioTurnGroup.rotation.y = turnState.angle;
    // Gently pull back while rotated sideways so bottom brass purse feet stay fully unclipped in-frame
    folioTurnGroup.position.z = drag.lift * 0.35 - midTurnSin * 0.55;

    const grabCalm = 1 - (drag.lift / 0.10) * 0.72;
    folioTiltGroup.rotation.y = ((motion.x - 0.5) * 0.18) * amp * grabCalm;
    folioTiltGroup.rotation.x = (0.065 + (motion.y - 0.5) * 0.11) * amp * grabCalm + drag.pitchOffset;

    cursorLight.position.set(
      (motion.x - 0.5) * 7.4,
      (0.5 - motion.y) * 4.5 + 0.85,
      3.35
    );

    // Allow drawing files up on BOTH front AND back sides!
    const activeIdx = !isDragging ? (hoveredIdx >= 0 ? hoveredIdx : activeModalIdx) : -1;
    const ease = 1 - Math.exp(-dt * 9.5);
    let anySheetMoving = false;

    fileEntries.forEach((entry, idx) => {
      const isFocused = idx === activeIdx;
      const targetPaperLift = isFocused ? 0.72 : 0.0;
      if (Math.abs(targetPaperLift - entry.lift) > 0.002) anySheetMoving = true;
      const targetRot = isFocused ? entry.spec.hoverRotZ : entry.spec.rotZ;
      // Subtle forward pop within safe Z stratum (+0.022) keeps clear of internal dividers!
      const targetShiftZ = isFocused ? 0.022 : 0.0;

      // Gently nudge non-focused neighbors outward & slightly dim them so the hovered sheet pops clearly
      let targetShiftX = 0;
      let targetTint = entry.spec.restTint;
      if (activeIdx >= 0) {
        if (isFocused) {
          targetTint = 1.03;
        } else {
          targetShiftX = idx < activeIdx ? -0.09 : 0.09;
          targetTint = entry.spec.restTint * 0.88;
        }
      }

      entry.lift += (targetPaperLift - entry.lift) * ease;
      entry.shiftX += (targetShiftX - entry.shiftX) * ease;
      entry.shiftZ += (targetShiftZ - entry.shiftZ) * ease;
      entry.rotZ += (targetRot - entry.rotZ) * ease;
      entry.tint += (targetTint - entry.tint) * ease;

      entry.group.position.x = entry.spec.x + entry.shiftX;
      entry.group.position.y = entry.spec.y + entry.lift;
      entry.group.position.z = entry.spec.z + entry.shiftZ;
      entry.group.rotation.z = entry.rotZ;
      entry.group.rotation.x = 0;

      // Update depth-based paper tinting cleanly
      for (let m = 0; m < entry.mats.length; m++) {
        entry.mats[m].color.setScalar(entry.tint);
      }
    });

    if (
      isDragging ||
      Math.abs(turnState.vel) > 0.004 ||
      Math.abs(turnState.angle - turnState.targetAngle) > 0.002 ||
      anySheetMoving
    ) {
      renderer.shadowMap.needsUpdate = true;
    }

    renderer.render(scene, camera);
    folioRaf = requestAnimationFrame(animate);
  }

  const detachVis = attachStageVisibility(sectionEl, {
    resume() {
      if (folioActive || disposed) return;
      folioActive = true;
      prevNow = performance.now();
      folioRaf = requestAnimationFrame(animate);
    },
    pause() {
      folioActive = false;
      cancelAnimationFrame(folioRaf);
    },
  });

  cleanupFn = () => {
    disposed = true;
    folioActive = false;
    cancelAnimationFrame(folioRaf);
    detachVis();
    window.removeEventListener('resize', resize);
    document.body.classList.remove('folio-grabbing', 'dossier-open');
    clearFolio();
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

