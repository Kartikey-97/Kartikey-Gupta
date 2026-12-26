import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '@/engine/shared/canvas-utils';

/**
 * THE BACKLUND MYSTERY — Continuous Centripetal CatmullRomCurve3 Cinema Camera
 * Zero mid-flight stops, zero sharp waypoint kinks, dynamic FOV rush,
 * thick accelerating Gray Fog plunge directly into a roofed Study Room,
 * 3D swinging Gothic casement windows, mechanical splitting stone vault doors,
 * and 3D shelf/book-filled swinging mahogany secret bookcases.
 */

export const STATION_IDS = ['card', 'desk', 'quarry', 'archive', 'parlor'] as const;
export type StationId = (typeof STATION_IDS)[number];

export interface StationMeta {
  id: StationId;
  label: string;
  roman: string;
  dwellStart: number;
  dwellEnd: number;
  dwellCenter: number;
  camPos: [number, number, number];
  lookAt: [number, number, number];
  fogColor: string;
  fogDensity: number;
  ambientColor: string;
  ambientInt: number;
  sunDir: [number, number, number];
  keyPos: [number, number, number];
  keyColor: string;
  keyInt: number;
  rimPos: [number, number, number];
  rimColor: string;
  rimInt: number;
}

export const WORLD_ANCHORS = {
  card:       new THREE.Vector3(0.0,    38.0,   0.0),
  desk:       new THREE.Vector3(0.0,     0.0,   0.0),
  windowPos:  new THREE.Vector3(9.4,     1.95, -2.6),
  quarry:     new THREE.Vector3(24.0,   -2.8,  -5.8),
  vaultShaft: new THREE.Vector3(24.0,  -12.3,  -5.8),
  archive:    new THREE.Vector3(24.0,  -24.0, -11.8),
  bookDoor:   new THREE.Vector3(24.0,  -22.0, -18.5),
  parlor:     new THREE.Vector3(25.85, -24.0, -34.0),
} as const;

export const STATIONS: StationMeta[] = [
  {
    id: 'card',
    label: 'Card',
    roman: '0',
    dwellStart: 0.00,
    dwellEnd: 0.056,
    dwellCenter: 0.015,
    camPos: [0.0, 38.02, 6.45],
    lookAt: [0.0, 38.0, 0.0],
    fogColor: '#0a0c12',
    fogDensity: 0.004,
    ambientColor: '#d8cbb8',
    ambientInt: 0.06,
    sunDir: [-4.0, 6.0, 6.0],
    keyPos: [1.5, 39.8, 2.75],
    keyColor: '#ffe6ba',
    keyInt: 38.0,
    rimPos: [-4.8, 41.4, 2.2],
    rimColor: '#9fb2cc',
    rimInt: 7.2,
  },
  {
    id: 'desk',
    label: 'About',
    roman: 'I',
    dwellStart: 0.19,
    dwellEnd: 0.35,
    dwellCenter: 0.27,
    // Inside the fully roofed candlelit Victorian Study (ceiling at y = +11.6!)
    // Pulled slightly higher so lower-left note & right-side brass/inkwell props frame cleanly inside view.
    camPos: [0.0, 11.15, 2.76],
    lookAt: [0.0, 0.0, -0.06],
    fogColor: '#120b07',
    fogDensity: 0.014,
    ambientColor: '#ebd7b4',
    ambientInt: 0.56,
    sunDir: [-3.5, 9.0, 4.0],
    keyPos: [-2.6, 2.2, -1.4],
    keyColor: '#ffbe5c',
    keyInt: 34.0,
    rimPos: [3.4, 3.8, 2.0],
    rimColor: '#ffe0aa',
    rimInt: 18.0,
  },
  {
    id: 'quarry',
    label: 'Stack',
    roman: 'II',
    dwellStart: 0.51,
    dwellEnd: 0.58,
    dwellCenter: 0.545,
    camPos: [24.0, -2.55, 4.95],
    lookAt: [24.0, -2.58, -5.8],
    fogColor: '#0b111c',
    fogDensity: 0.015,
    ambientColor: '#c9daf0',
    ambientInt: 0.58,
    sunDir: [-4.0, 7.0, 6.0],
    keyPos: [24.8, -1.0, -1.0],
    keyColor: '#ffeed0',
    keyInt: 28.0,
    rimPos: [29.4, -1.3, -1.4],
    rimColor: '#bcd8f8',
    rimInt: 20.0,
  },
  {
    id: 'archive',
    label: 'Projects',
    roman: 'III',
    dwellStart: 0.72,
    dwellEnd: 0.80,
    dwellCenter: 0.76,
    camPos: [24.0, -23.70, -1.70],
    lookAt: [24.0, -24.48, -11.8],
    fogColor: '#140c07',
    fogDensity: 0.015,
    ambientColor: '#e2c9a2',
    ambientInt: 0.56,
    sunDir: [-3.5, 6.0, 6.0],
    keyPos: [21.8, -21.2, -7.3],
    keyColor: '#ffe4b4',
    keyInt: 34.0,
    rimPos: [28.8, -23.6, -9.2],
    rimColor: '#ffd89a',
    rimInt: 18.0,
  },
  {
    id: 'parlor',
    label: 'Contact',
    roman: 'IV',
    dwellStart: 0.92,
    dwellEnd: 1.00,
    dwellCenter: 0.96,
    camPos: [24.0, -24.0, -25.4],
    lookAt: [24.0, -24.0, -34.0],
    fogColor: '#0c0c11',
    fogDensity: 0.014,
    ambientColor: '#e8e2d8',
    ambientInt: 0.60,
    sunDir: [-3.5, 5.5, 6.0],
    keyPos: [24.8, -22.0, -29.4],
    keyColor: '#ffeed2',
    keyInt: 32.0,
    rimPos: [29.4, -23.2, -31.2],
    rimColor: '#e4dac4',
    rimInt: 16.0,
  },
];

// =========================================================================
// CONTINUOUS CENTRIPETAL CATMULL-ROM STEADICAM FLIGHT CURVES (ZERO KINKS!)
// =========================================================================
// Flight 0a (u: 0.056 -> 0.124): Classic-inspired 3D Card-to-Desk handoff!
// Camera holds steady while THE FOOL card tilts back & sinks smoothly downward into velvety #0b0807 obsidian shadow!
const f0aPos = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0.00, 38.02, 6.45),
    new THREE.Vector3(0.00, 38.02, 6.45),
    new THREE.Vector3(0.00, 38.02, 6.45),
  ],
  false,
  'centripetal',
  0.5
);
const f0aLook = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0.00, 38.00, 0.00),
    new THREE.Vector3(0.00, 37.85, 0.00),
    new THREE.Vector3(0.00, 37.70, 0.00),
  ],
  false,
  'centripetal',
  0.5
);

// Flight 0b (u: 0.124 -> 0.19): From that exact #0b0807 velvet shadow, camera pitches smoothly down onto the Study desk
// so the ENTIRE candlelit walnut desk (lantern, diary, inkwell, pen) physically RISES UP smoothly from the bottom of the screen!
const f0bPos = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0.0, 11.15, 2.76),
    new THREE.Vector3(0.0, 11.15, 2.76),
    new THREE.Vector3(0.0, 11.15, 2.76),
  ],
  false,
  'centripetal',
  0.5
);
const f0bLook = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0.0, 9.60, -5.60),
    new THREE.Vector3(0.0, 4.40, -2.90),
    new THREE.Vector3(0.0, 0.00, -0.06),
  ],
  false,
  'centripetal',
  0.5
);

// Flight 1 -> 2 (u: 0.35 -> 0.51): Single sweeping Steadicam arc off desk -> through 3D swinging casement window -> storm!
const f12Pos = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3( 0.0, 11.15,  2.76),
    new THREE.Vector3(-0.9,  5.60,  0.80),
    new THREE.Vector3(-0.6,  3.75, -0.55),
    new THREE.Vector3( 5.8,  2.05, -2.05),
    new THREE.Vector3(12.2,  0.35, -3.35),
    new THREE.Vector3(19.6, -2.20,  0.90),
    new THREE.Vector3(24.0, -2.55,  4.95),
  ],
  false,
  'centripetal',
  0.5
);
const f12Look = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3( 0.0,  0.00, -0.06),
    new THREE.Vector3( 7.5,  1.20, -2.20),
    new THREE.Vector3(19.0, -1.60, -4.80),
    new THREE.Vector3(24.0, -2.65, -5.80),
    new THREE.Vector3(24.0, -2.60, -5.80),
    new THREE.Vector3(24.0, -2.58, -5.80),
    new THREE.Vector3(24.0, -2.58, -5.80),
  ],
  false,
  'centripetal',
  0.5
);

// Flight 2 -> 3 (u: 0.58 -> 0.72): Watch Monolith levitate & stone slabs split -> seamless vertical dive down basalt shaft!
const f23Pos = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(24.0,  -2.55,  4.95),
    new THREE.Vector3(24.0,  -2.35,  1.25),
    new THREE.Vector3(24.0,  -4.40, -4.40),
    new THREE.Vector3(24.0, -10.80, -5.55),
    new THREE.Vector3(24.0, -18.60, -4.10),
    new THREE.Vector3(24.0, -22.50, -1.75),
    new THREE.Vector3(24.0, -23.70, -1.70),
  ],
  false,
  'centripetal',
  0.5
);
const f23Look = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(24.0,  -2.58,  -5.80),
    new THREE.Vector3(24.0,  -4.80,  -5.80),
    new THREE.Vector3(24.0, -14.80,  -6.00),
    new THREE.Vector3(24.0, -22.20,  -6.80),
    new THREE.Vector3(24.0, -24.05, -10.40),
    new THREE.Vector3(24.0, -24.42, -11.80),
    new THREE.Vector3(24.0, -24.48, -11.80),
  ],
  false,
  'centripetal',
  0.5
);

// Flight 3 -> 4 (u: 0.80 -> 0.92): Smooth Steadicam sweep past Folio & straight between 3D swinging bookcases!
const f34Pos = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(24.0, -23.70,  -1.70),
    new THREE.Vector3(28.1, -22.75,  -6.20),
    new THREE.Vector3(27.7, -22.60, -11.40),
    new THREE.Vector3(24.5, -23.35, -16.80),
    new THREE.Vector3(24.0, -23.85, -21.60),
    new THREE.Vector3(24.0, -24.00, -25.40),
  ],
  false,
  'centripetal',
  0.5
);
const f34Look = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(24.0, -24.48, -11.80),
    new THREE.Vector3(24.2, -23.40, -19.50),
    new THREE.Vector3(24.2, -23.60, -26.00),
    new THREE.Vector3(24.4, -23.90, -32.00),
    new THREE.Vector3(24.1, -24.00, -34.00),
    new THREE.Vector3(24.0, -24.00, -34.00),
  ],
  false,
  'centripetal',
  0.5
);

const _tmpPos = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _keyPos = new THREE.Vector3();
const _rimPos = new THREE.Vector3();
const _fogColor = new THREE.Color();
const _ambColor = new THREE.Color();
const _keyColor = new THREE.Color();
const _rimColor = new THREE.Color();
const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();

export interface SampledCameraState {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fogColor: THREE.Color;
  fogDensity: number;
  ambientColor: THREE.Color;
  ambientInt: number;
  sunDir: THREE.Vector3;
  keyPos: THREE.Vector3;
  keyColor: THREE.Color;
  keyInt: number;
  rimPos: THREE.Vector3;
  rimColor: THREE.Color;
  rimInt: number;
  activeStation: StationId;
  stationWeights: Record<StationId, number>;
  diaryProgress: number;
  fogRush: number;
  windowSwing: number;
  vaultOpen: number;
  bookcaseOpen: number;
  fovDelta: number;
  isDwelling: boolean;
}

export function sampleWorldAt(uRaw: number): SampledCameraState {
  const u = clamp(uRaw, 0, 1);

  let fovDelta = 0;

  if (u <= 0.056) {
    _tmpPos.set(...STATIONS[0].camPos);
    _tmpLook.set(...STATIONS[0].lookAt);
  } else if (u < 0.124) {
    const t = smoothstep(0.056, 0.124, u);
    f0aPos.getPoint(t, _tmpPos);
    f0aLook.getPoint(t, _tmpLook);
    fovDelta = 0;
  } else if (u < 0.19) {
    const t = smoothstep(0.124, 0.19, u);
    f0bPos.getPoint(t, _tmpPos);
    f0bLook.getPoint(t, _tmpLook);
    fovDelta = 0;
  } else if (u <= 0.35) {
    _tmpPos.set(...STATIONS[1].camPos);
    _tmpLook.set(...STATIONS[1].lookAt);
  } else if (u < 0.51) {
    const t = smoothstep(0.35, 0.51, u);
    f12Pos.getPoint(t, _tmpPos);
    f12Look.getPoint(t, _tmpLook);
    fovDelta = Math.sin(t * Math.PI) * 5.0;
  } else if (u <= 0.58) {
    _tmpPos.set(...STATIONS[2].camPos);
    _tmpLook.set(...STATIONS[2].lookAt);
  } else if (u < 0.72) {
    const t = smoothstep(0.58, 0.72, u);
    f23Pos.getPoint(t, _tmpPos);
    f23Look.getPoint(t, _tmpLook);
    fovDelta = Math.sin(t * Math.PI) * 5.2;
  } else if (u <= 0.80) {
    _tmpPos.set(...STATIONS[3].camPos);
    _tmpLook.set(...STATIONS[3].lookAt);
  } else if (u < 0.92) {
    const t = smoothstep(0.80, 0.92, u);
    f34Pos.getPoint(t, _tmpPos);
    f34Look.getPoint(t, _tmpLook);
    fovDelta = Math.sin(t * Math.PI) * 4.2;
  } else {
    _tmpPos.set(...STATIONS[4].camPos);
    _tmpLook.set(...STATIONS[4].lookAt);
  }

  let sA = STATIONS[0];
  let sB = STATIONS[0];
  let blend = 0;
  for (let i = 0; i < STATIONS.length; i++) {
    const cur = STATIONS[i];
    if (u <= cur.dwellEnd) { sA = sB = cur; blend = 0; break; }
    const nxt = STATIONS[i + 1];
    if (nxt && u < nxt.dwellStart) { sA = cur; sB = nxt; blend = smoothstep(cur.dwellEnd, nxt.dwellStart, u); break; }
    if (!nxt) { sA = sB = cur; blend = 0; }
  }

  _tmpColA.set(sA.fogColor); _tmpColB.set(sB.fogColor); _fogColor.copy(_tmpColA).lerp(_tmpColB, blend);
  _tmpColA.set(sA.ambientColor); _tmpColB.set(sB.ambientColor); _ambColor.copy(_tmpColA).lerp(_tmpColB, blend);
  _tmpColA.set(sA.keyColor); _tmpColB.set(sB.keyColor); _keyColor.copy(_tmpColA).lerp(_tmpColB, blend);
  _tmpColA.set(sA.rimColor); _tmpColB.set(sB.rimColor); _rimColor.copy(_tmpColA).lerp(_tmpColB, blend);

  _sunDir.set(lerp(sA.sunDir[0], sB.sunDir[0], blend), lerp(sA.sunDir[1], sB.sunDir[1], blend), lerp(sA.sunDir[2], sB.sunDir[2], blend));
  _keyPos.set(lerp(sA.keyPos[0], sB.keyPos[0], blend), lerp(sA.keyPos[1], sB.keyPos[1], blend), lerp(sA.keyPos[2], sB.keyPos[2], blend));
  _rimPos.set(lerp(sA.rimPos[0], sB.rimPos[0], blend), lerp(sA.rimPos[1], sB.rimPos[1], blend), lerp(sA.rimPos[2], sB.rimPos[2], blend));

  const fogDensity = lerp(sA.fogDensity, sB.fogDensity, blend);
  const ambientInt = lerp(sA.ambientInt, sB.ambientInt, blend);
  const keyInt = lerp(sA.keyInt, sB.keyInt, blend);
  const rimInt = lerp(sA.rimInt, sB.rimInt, blend);

  const weights: Record<StationId, number> = { card: 0, desk: 0, quarry: 0, archive: 0, parlor: 0 };
  let activeStation: StationId = blend < 0.5 ? sA.id : sB.id;
  let bestW = 0.001;
  for (const st of STATIONS) {
    let w = 0;
    const enterMargin = st.id === 'card' ? 0.022 : st.id === 'parlor' ? 0.024 : 0.034;
    const exitMargin = st.id === 'card' ? 0.014 : st.id === 'quarry' ? 0.016 : st.id === 'parlor' ? 0.024 : 0.032;
    if (u >= st.dwellStart && u <= st.dwellEnd) w = 1;
    else if (u < st.dwellStart) w = smoothstep(st.dwellStart - enterMargin, st.dwellStart, u);
    else w = 1 - smoothstep(st.dwellEnd, st.dwellEnd + exitMargin, u);
    weights[st.id] = clamp(w, 0, 1);
    if (w > bestW) { bestW = w; activeStation = st.id; }
  }

  const desk = STATIONS[1];
  const diaryProgress = clamp((u - desk.dwellStart) / Math.max(0.01, desk.dwellEnd - desk.dwellStart), 0, 1);

  // Classic velvet obsidian handoff (no muddy gray fog wall!)
  const fogRush = 0;

  // Mechanical story triggers driven smoothly forward & backward by scroll progress!
  const windowSwing = smoothstep(0.352, 0.432, u);
  const vaultOpen = smoothstep(0.582, 0.642, u);
  const bookcaseOpen = smoothstep(0.802, 0.862, u);
  const isDwelling = weights[activeStation] > 0.72;

  return {
    position: _tmpPos,
    lookAt: _tmpLook,
    fogColor: _fogColor,
    fogDensity,
    ambientColor: _ambColor,
    ambientInt,
    sunDir: _sunDir,
    keyPos: _keyPos,
    keyColor: _keyColor,
    keyInt,
    rimPos: _rimPos,
    rimColor: _rimColor,
    rimInt,
    activeStation,
    stationWeights: weights,
    diaryProgress,
    fogRush,
    windowSwing,
    vaultOpen,
    bookcaseOpen,
    fovDelta,
    isDwelling,
  };
}
