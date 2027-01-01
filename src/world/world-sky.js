import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '@/engine/shared/canvas-utils';

/**
 * Tasteful Nocturnal Backlund Sky Dome (1 single BackSide sphere draw call!)
 * - Above the Gray Fog (Act 0): pure deep obsidian-slate void so ONLY the Card & Fog command attention!
 * - Study / Courtyard (Acts I–II): moody Backlund night sky with swirling indigo storm clouds,
 *   a subtle veiled moon (never a harsh blown-out ball!), twinkling pinpoint stars & distant sheet lightning!
 * - Archive & Parlor (Acts III–IV): quiet dark interior night backing.
 */

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vWorldDir;

  uniform float uTime;
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uMoonDir;
  uniform vec3 uMoonColor;
  uniform float uMoonStrength;
  uniform float uCloudStrength;
  uniform float uStarStrength;
  uniform float uLightning;
  uniform float uHeroMist;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec2(13.7, 7.3);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    vec3 col = mix(uHorizon, uMid, smoothstep(-0.20, 0.22, h));
    col = mix(col, uZenith, smoothstep(0.18, 0.78, h));

    // Act 0 Hero deep obsidian-charcoal sky in TRUE linear color space (matches Classic / 1:1 after ACES+sRGB!)
    if (uHeroMist > 0.005) {
      vec3 fwd = vec3(0.0, 0.04, -1.0);
      float radial = max(0.0, dot(dir, normalize(fwd)));
      float centerGlow = pow(radial, 5.2) * 0.65 + pow(radial, 2.4) * 0.18;
      float vig = smoothstep(0.58, 0.96, radial);
      float m1 = noise(dir.xy * 3.4 + vec2(uTime * 0.014, -uTime * 0.008));
      float m2 = noise(dir.xy * 6.2 - vec2(uTime * 0.018, uTime * 0.010) + m1 * 0.55);
      float wisp = smoothstep(0.32, 0.88, m1 * 0.6 + m2 * 0.4);
      vec3 baseMist = mix(vec3(0.0020, 0.0024, 0.0036), vec3(0.0052, 0.0068, 0.0110), smoothstep(-0.45, 0.55, h));
      vec3 glowMist = vec3(0.022, 0.028, 0.044) * centerGlow + vec3(0.0075, 0.0095, 0.0145) * (wisp * 0.55);
      col = mix(col, (baseMist + glowMist) * mix(0.22, 1.0, vig), uHeroMist);
    }

    // The entrance has its own interactive fog. Skip the two storm noise
    // fields while every feature that uses them is invisible.
    if (uCloudStrength + uMoonStrength + uStarStrength + uLightning == 0.0) {
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // Swirling nocturnal Backlund clouds
    vec2 skyUv = dir.xz / (abs(h) + 0.44);
    float c1 = fbm(skyUv * 1.15 + vec2(uTime * 0.016, -uTime * 0.010));
    float c2 = fbm(skyUv * 2.35 - vec2(uTime * 0.022, uTime * 0.012) + c1 * 0.65);
    float cloudMask = smoothstep(0.32, 0.84, c1 * 0.6 + c2 * 0.4) * smoothstep(-0.16, 0.20, h + 0.22);

    // Subtle veiled silver-pale Moon (softly diffused behind drifting Backlund storm clouds!)
    float moonDot = max(0.0, dot(dir, normalize(uMoonDir)));
    float moonDisc = smoothstep(0.9978, 0.9995, moonDot) * (1.0 - cloudMask * 0.62);
    float moonHalo = pow(moonDot, 18.0) * 0.30 + pow(moonDot, 4.5) * 0.09;
    col += uMoonColor * (moonHalo * uMoonStrength);
    col += (uMoonColor * 1.05 + vec3(0.08)) * (moonDisc * uMoonStrength * 0.68);

    vec3 cloudTint = mix(uMid * 1.38, uMoonColor * 0.72, pow(moonDot, 3.0) * 0.50);
    col = mix(col, cloudTint, cloudMask * uCloudStrength * 0.52);

    if (uLightning > 0.005) {
      float boltCloud = smoothstep(0.45, 0.82, c2) * smoothstep(-0.05, 0.45, h);
      col += vec3(0.55, 0.74, 1.0) * (boltCloud * uLightning * 0.92 + uLightning * 0.12);
    }

    // Distant Backlund Victorian Gothic city roofline silhouette far on courtyard horizon
    if (uCloudStrength > 0.5 && h > -0.14 && h < 0.14) {
      float az = atan(dir.x, -dir.z);
      float block = floor(az * 24.0);
      float r1 = hash(vec2(block, 3.7));
      float r2 = hash(vec2(floor(az * 58.0), 9.1));
      float roofH = -0.02 + r1 * 0.055 + (r2 > 0.84 ? 0.048 : 0.0);
      float sil = smoothstep(roofH + 0.006, roofH - 0.004, h);
      col = mix(col, vec3(0.035, 0.048, 0.072), sil * 0.85);
    }

    // Crisp circular pinpoint stars (zero square quads!)
    if (uStarStrength > 0.01 && h > -0.10) {
      vec2 starUv = dir.xz / (h + 0.58) * 72.0;
      vec2 starCell = floor(starUv);
      vec2 starF = fract(starUv) - 0.5;
      float sr = hash(starCell);
      if (sr > 0.988) {
        vec2 jitter = vec2(fract(sr * 17.3) - 0.5, fract(sr * 43.1) - 0.5) * 0.46;
        float dotGlow = smoothstep(0.14, 0.015, length(starF - jitter));
        float tw = 0.52 + 0.48 * sin(uTime * (2.0 + fract(sr * 91.0) * 3.0) + sr * 60.0);
        float clearSky = 1.0 - cloudMask * uCloudStrength * 0.75;
        col += vec3(0.90, 0.93, 1.0) * dotGlow * tw * clearSky * uStarStrength * smoothstep(-0.04, 0.24, h) * 0.85;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SKY_REALMS = [
  // 0: Above the Gray Fog (PURE dark misty slate -> melts into #0b0807 velvet desk shadow!)
  {
    zenith: new THREE.Color('#0b0807'),
    mid: new THREE.Color('#0b0807'),
    horizon: new THREE.Color('#0b0807'),
    moonDir: new THREE.Vector3(0.0, 0.4, -0.9).normalize(),
    moonColor: new THREE.Color('#b8b0a0'),
    moonStrength: 0.0,
    cloudStrength: 0.0,
    starStrength: 0.0,
  },
  // 1: Study + Looking Out Window into the Rainy Night!
  {
    zenith: new THREE.Color('#080d18'),
    mid: new THREE.Color('#121d2e'),
    horizon: new THREE.Color('#1a283d'),
    moonDir: new THREE.Vector3(0.46, 0.24, -0.85).normalize(),
    moonColor: new THREE.Color('#d8d6e4'),
    moonStrength: 0.65,
    cloudStrength: 0.92,
    starStrength: 0.42,
  },
  // 2: Rain-Soaked Gothic Courtyard (Moon veiled gracefully upper-right!)
  {
    zenith: new THREE.Color('#070c16'),
    mid: new THREE.Color('#132033'),
    horizon: new THREE.Color('#1d2d44'),
    moonDir: new THREE.Vector3(0.32, 0.26, -0.91).normalize(),
    moonColor: new THREE.Color('#e2d6d4'),
    moonStrength: 0.50,
    cloudStrength: 0.96,
    starStrength: 0.52,
  },
  // 3: Grand Archive Library (enclosed interior)
  {
    zenith: new THREE.Color('#0d0806'),
    mid: new THREE.Color('#140d08'),
    horizon: new THREE.Color('#1b110a'),
    moonDir: new THREE.Vector3(0.0, 0.5, -0.86).normalize(),
    moonColor: new THREE.Color('#d8b070'),
    moonStrength: 0.0,
    cloudStrength: 0.0,
    starStrength: 0.0,
  },
  // 4: Private Victorian Parlor (enclosed interior)
  {
    zenith: new THREE.Color('#0a0a0f'),
    mid: new THREE.Color('#0d0d13'),
    horizon: new THREE.Color('#111118'),
    moonDir: new THREE.Vector3(-0.8, 0.3, -0.4).normalize(),
    moonColor: new THREE.Color('#dcd8e8'),
    moonStrength: 0.0,
    cloudStrength: 0.0,
    starStrength: 0.0,
  },
];

const REALM_ANCHORS_U = [0.18, 0.36, 0.55, 0.76, 0.96];

export function buildWorldSky(disposables) {
  const root = new THREE.Group();

  const uniforms = {
    uTime: { value: 0 },
    uZenith: { value: SKY_REALMS[0].zenith.clone() },
    uMid: { value: SKY_REALMS[0].mid.clone() },
    uHorizon: { value: SKY_REALMS[0].horizon.clone() },
    uMoonDir: { value: SKY_REALMS[0].moonDir.clone() },
    uMoonColor: { value: SKY_REALMS[0].moonColor.clone() },
    uMoonStrength: { value: 0 },
    uCloudStrength: { value: 0 },
    uStarStrength: { value: 0 },
    uLightning: { value: 0 },
    uHeroMist: { value: 1 },
  };

  const domeGeo = new THREE.SphereGeometry(170, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  // Draw behind opaque surfaces using their depth, before transparent effects.
  // This avoids shading a full sky behind the stone shaft and the bookcases.
  domeMesh.renderOrder = 100;
  root.add(domeMesh);

  disposables.push(domeGeo, domeMat);

  function update(uRaw, timeSec, camPos, extraLightning = 0) {
    const u = clamp(uRaw, 0, 1);
    domeMesh.position.copy(camPos);
    uniforms.uTime.value = timeSec;

    let i0 = 0, i1 = 0, t = 0;
    for (let i = 0; i < REALM_ANCHORS_U.length - 1; i++) {
      if (u >= REALM_ANCHORS_U[i] && u <= REALM_ANCHORS_U[i + 1]) {
        i0 = i; i1 = i + 1;
        t = smoothstep(REALM_ANCHORS_U[i], REALM_ANCHORS_U[i + 1], u);
        break;
      } else if (u > REALM_ANCHORS_U[REALM_ANCHORS_U.length - 1]) {
        i0 = i1 = REALM_ANCHORS_U.length - 1; t = 0;
      }
    }
    const r0 = SKY_REALMS[i0];
    const r1 = SKY_REALMS[i1];

    uniforms.uZenith.value.copy(r0.zenith).lerp(r1.zenith, t);
    uniforms.uMid.value.copy(r0.mid).lerp(r1.mid, t);
    uniforms.uHorizon.value.copy(r0.horizon).lerp(r1.horizon, t);
    uniforms.uMoonDir.value.copy(r0.moonDir).lerp(r1.moonDir, t).normalize();
    uniforms.uMoonColor.value.copy(r0.moonColor).lerp(r1.moonColor, t);
    uniforms.uMoonStrength.value = lerp(r0.moonStrength, r1.moonStrength, t);
    uniforms.uCloudStrength.value = lerp(r0.cloudStrength, r1.cloudStrength, t);
    uniforms.uStarStrength.value = lerp(r0.starStrength, r1.starStrength, t);

    const inCourtyard = smoothstep(0.38, 0.48, u) * (1 - smoothstep(0.64, 0.72, u));
    const ambientFlash = inCourtyard * Math.pow(Math.max(0, Math.sin(timeSec * 0.72) * Math.sin(timeSec * 2.13 + 1.1)), 16) * 0.65;
    uniforms.uLightning.value = clamp(ambientFlash + extraLightning * 0.85, 0, 1.15);
    uniforms.uHeroMist.value = 1 - smoothstep(0.056, 0.118, u);
  }

  return { root, update };
}
