import { makeCanvas } from '@/engine/shared/canvas-utils';

/* =========================================================================
   3. UNIFIED PHYSICAL PAPER TEXTURE
   ========================================================================= */
function createFallbackPaperUrl() {
  const w = 768, h = 1024;
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(w * 0.48, h * 0.45, 50, w * 0.5, h * 0.5, h * 0.66);
  g.addColorStop(0, '#ddd0b7');
  g.addColorStop(0.62, '#c8b798');
  g.addColorStop(1, '#9b8768');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  let s = 9091;
  const rng = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  c.strokeStyle = 'rgba(72, 54, 32, 0.045)';
  for (let y = 0; y < h; y += 5) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
  }
  for (let i = 0; i < 3800; i++) {
    const x = rng() * w, y = rng() * h, len = 3 + rng() * 9, a = rng() * Math.PI * 2;
    c.strokeStyle = rng() > 0.45 ? 'rgba(84, 62, 36, 0.14)' : 'rgba(255, 248, 232, 0.16)';
    c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke();
  }
  return cv.toDataURL('image/jpeg', 0.9);
}

function buildCroppedPaperUrl(img) {
  const cv = makeCanvas(960, 1280);
  const c = cv.getContext('2d');
  const sw0 = img.naturalWidth || img.width;
  const sh0 = img.naturalHeight || img.height;
  const sx = Math.round(sw0 * 0.075);
  const sy = Math.round(sh0 * 0.075);
  c.drawImage(img, sx, sy, Math.max(16, sw0 - sx * 2), Math.max(16, sh0 - sy * 2), 0, 0, 960, 1280);
  return cv.toDataURL('image/jpeg', 0.92);
}

function loadPaperFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      document.documentElement.style.setProperty('--paper-url', `url("${buildCroppedPaperUrl(img)}")`);
      resolve(img);
    };
    img.onerror = (err) => { URL.revokeObjectURL(url); reject(err); };
    img.src = url;
  });
}

function autoLoadPaper(folioStamp) {
  document.documentElement.style.setProperty('--paper-url', `url("${createFallbackPaperUrl()}")`);
  const stampEl = document.getElementById('folioDateCode');
  if (stampEl && folioStamp) stampEl.textContent = folioStamp;

  (async () => {
    try {
      const res = await fetch('/assets/archival-paper.webp');
      if (!res.ok) return;
      const ct = res.headers.get('content-type') || '';
      if (ct && !ct.startsWith('image/')) return;
      await loadPaperFromBlob(await res.blob());
    } catch {
      /* fallback cotton-rag paper remains active */
    }
  })();
}

export { createFallbackPaperUrl, buildCroppedPaperUrl, autoLoadPaper };
