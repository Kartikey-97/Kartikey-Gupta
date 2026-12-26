import type * as THREE from 'three';

type HeroReadyListener = (immediate: boolean) => void;

const heroListeners = new Set<HeroReadyListener>();
let heroReadySignaled = false;
let heroReadyImmediate = false;

export function onHeroReady(listener: HeroReadyListener): () => void {
  if (heroReadySignaled) {
    listener(heroReadyImmediate);
    return () => {};
  }
  heroListeners.add(listener);
  return () => {
    heroListeners.delete(listener);
  };
}

export function signalHeroReady(immediate = false): void {
  if (heroReadySignaled) return;
  heroReadySignaled = true;
  heroReadyImmediate = immediate;
  heroListeners.forEach((fn) => fn(immediate));
  heroListeners.clear();
}

export interface VisibilityHooks {
  resume: () => void;
  pause: () => void;
}

/**
 * Observes a section element and pauses/resumes its WebGL or Canvas2D rAF loop
 * whenever it leaves the viewport or the browser tab is hidden.
 */
export function attachStageVisibility(
  el: HTMLElement,
  hooks: VisibilityHooks,
  rootMargin = '0px'
): () => void {
  let isVisible = false;

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          isVisible = true;
          if (!document.hidden) hooks.resume();
        } else {
          isVisible = false;
          hooks.pause();
        }
      }
    },
    { rootMargin, threshold: 0.01 }
  );
  io.observe(el);

  const onVisChange = () => {
    if (document.hidden) {
      hooks.pause();
    } else if (isVisible) {
      hooks.resume();
    }
  };
  document.addEventListener('visibilitychange', onVisChange);

  return () => {
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisChange);
    hooks.pause();
  };
}

/**
 * Safely disposes all geometries, materials, textures, and the WebGL context
 * so tab RAM stays well under the 500-600 MB budget during navigation/HMR.
 */
export function disposeThreeStage(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): void {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        for (const value of Object.values(m)) {
          if (value && typeof value === 'object' && 'isTexture' in value) {
            (value as THREE.Texture).dispose();
          }
        }
        m.dispose();
      }
    }
  });
  renderer.dispose();
}
