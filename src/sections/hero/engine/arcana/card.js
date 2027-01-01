import * as T from 'three';
import { engrave, sampleLayers, travelerShape } from './relief';
import { WORLD_ANCHORS } from '@/world/world-spline';
import { clock, hands, illuminate, gildRim } from './living';
import { localHands, solar, eclipse } from './scenery';
import { createSculptedFaceGeometry } from '../card-geometry';
import { smoothstep } from '@/engine/shared/canvas-utils';

function reliefTexture({ rgba, w, h }) {
  const map = new T.DataTexture(new Uint8Array(rgba.buffer), w, h);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Four artwork units per vertex. Keep broad forms on the mesh and let
// the shader carry the moving edges, engraved lines and paper grain.
function sculptFace(width, height, radius, plate, clouds, traveler, back, scale, depth) {
  const cols = 150, rows = 230, stride = cols + 1;
  const canvas = document.createElement('canvas');
  canvas.width = stride;
  canvas.height = rows + 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  function sample(texture, x, y, w, h) {
    ctx.clearRect(0, 0, stride, rows + 1);
    ctx.drawImage(texture.image, .5 + x / 4, .5 + y / 4, w / 4, h / 4);
    return ctx.getImageData(0, 0, stride, rows + 1).data;
  }
  const print = sample(plate, 0, 0, 600, 920);
  const forms = sample(depth, 0, 0, 600, 920);
  const sky = sample(clouds, 0, 0, 600, 440);
  const figure = sample(traveler, 300 - 60 * scale, 766 - 80 * scale, 110 * scale, 90 * scale);
  const disk = back ? eclipse : solar;
  const depths = new Float32Array(stride * (rows + 1));
  for (let i = 0; i < depths.length; i++) {
    const x = (i % stride) * 4, y = Math.floor(i / stride) * 4;
    const k = i * 4;
    const d = Math.hypot(x - disk.x, y - disk.y) - disk.radius;
    const rim = Math.exp(-d * d / 42);
    const edge = Math.min(x, 600 - x, y, 920 - y);
    const border = Math.exp(-((edge - 9) ** 2) / 24);
    const cover = sky[k + 1] / 255;
    const cloud = cover * (.18 + .84 * sky[k] / 255) * (back ? .36 : 1);
    const land = smoothstep(310, 450, y) * (back ? 1 : print[k + 3] / 255);
    const stone = land * (.09 + .86 * print[k] / 255);
    const form = forms[k] / 255 * (back ? 1 : print[k+3] / 255);
    const relief = .55 * rim + .32 * border + cloud + stone + .76 * form;
    const coverage = figure[k + 3] / 255;
    if (coverage) {
      const u = (x-300)/scale, v = (y-766)/scale;
      // Keep the free end shallow where the animated cloak sweeps past the mesh.
      const fixed = smoothstep(-46,-8,u);
      const body = .65 + .19*fixed + (.24+.44*fixed)*travelerShape(u,v);
      depths[i] = T.MathUtils.lerp(relief, body, coverage);
    } else depths[i] = relief;
  }

  // Round off isolated peaks so the foil rolls over each ridge on tilt.
  const rounded = depths.slice();
  for (let i = stride + 1; i < depths.length - stride - 1; i++) {
    rounded[i] = .5 * depths[i] + .125 * (depths[i-1] + depths[i+1] +
      depths[i-stride] + depths[i+stride]);
  }
  return createSculptedFaceGeometry(width, height, radius, rounded, stride, rows + 1, .064, cols, rows);
}

export function buildCardStation(disposables, reduceMotion) {
  const root = new T.Group();
  const tiltGroup = new T.Group();
  const flipGroup = new T.Group();
  const card = new T.Group();
  root.position.copy(WORLD_ANCHORS.card);
  root.add(tiltGroup);
  tiltGroup.add(flipGroup);
  flipGroup.add(card);

  const height=4.7,width=height*600/920;
  const shape=new T.Shape();
  const r=.093,x=width/2,y=height/2;
  shape.moveTo(-x+r,-y);
  shape.lineTo(x-r,-y);shape.absarc(x-r,-y+r,r,-Math.PI/2,0);
  shape.lineTo(x,y-r);shape.absarc(x-r,y-r,r,0,Math.PI/2);
  shape.lineTo(-x+r,y);shape.absarc(-x+r,y-r,r,Math.PI/2,Math.PI);
  shape.lineTo(-x,-y+r);shape.absarc(-x+r,-y+r,r,Math.PI,1.5*Math.PI);
  const figureScale = 1.92;
  const halfThickness=.029;
  // Sweep a folded foil edge around the same rounded path as the two prints.
  // Each pair is [outward offset, height]. The middle is recessed between
  // two rounded shoulders. No overlapping caps beneath the engraved faces.
  function boundEdge(){
   const lip=[[.008,.008],[.008,.011],[.012,.014],[.014,.017],
     [.014,.020],[.012,.024],[.008,.027],[.004,.0285],[0,halfThickness]];
   const profile=[...lip.map(([d,z])=>[d,-z]).reverse(),...lip];
   const loop=shape.getPoints(24);
   if(loop.at(-1).distanceTo(loop[0])>1e-7)loop.push(loop[0]);
   const vertices=[],normals=[],coords=[],indices=[];
   const stride=profile.length;
   let distance=0;
   loop.forEach((pt,i)=>{
    if(i)distance+=pt.distanceTo(loop[i-1]);
    const nx=pt.x-T.MathUtils.clamp(pt.x,r-x,x-r);
    const ny=pt.y-T.MathUtils.clamp(pt.y,r-y,y-r);
    profile.forEach(([d,z],j)=>{
     const [d0,z0]=profile[Math.max(0,j-1)];
     const [d1,z1]=profile[Math.min(stride-1,j+1)];
     const len=Math.hypot(z1-z0,d1-d0);
     vertices.push(pt.x+d*nx/r,pt.y+d*ny/r,z);
     normals.push(nx/r*(z1-z0)/len,ny/r*(z1-z0)/len,(d0-d1)/len);
     coords.push(distance*920/height,z/halfThickness);
     if(i&&j){
      const a=(i-1)*stride+j-1,b=a+stride;
      indices.push(a,b,b+1,a,b+1,a+1);
     }
    });
   });
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
   geo.setIndex(indices);
   return geo;
  }
  card.add(new T.Mesh(boundEdge(),gildRim(new T.MeshStandardMaterial({toneMapped:false,fog:false,color:0xe6b668,roughness:.33,metalness:.76}))));
  // With the 36° camera at z=6.45, the resting card fills about 93% of the height.
  // Scale the whole binding so the relief, hit plane and fog mask stay aligned.
  card.scale.setScalar(2.53 / width);
  const rim = card.children[0];
  const hit = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({
    transparent: true, opacity: 0, depthWrite: false, colorWrite: false, side: T.DoubleSide,
  }));
  hit.userData.station = 'card';
  card.add(hit);
  let disposed = false;
  let cancelEngraving;
  disposables.push(rim.geometry, rim.material, hit.geometry, hit.material,
    { dispose() { disposed = true; cancelEngraving?.(); } });

  const loader = new T.TextureLoader();
  const fades = [];
  const wallTime = new Date();
  function texture(name) {
    return new Promise((resolve, reject) => {
      const map = loader.load('/assets/arcana-v4/' + name + '.webp', resolve, undefined, reject);
      disposables.push(map);
    });
  }

  // Only one face is prepared at a time. A worker failure (e.g. a strict
  // content policy) falls back to the exact same relief calculation locally.
  async function makeRelief(name, images) {
    const sample = () => sampleLayers(name, images, () => document.createElement('canvas'));
    let worker, bitmaps;
    try {
      const offscreen = typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';
      if (offscreen) {
        // Transfer independent bitmaps. The original images stay available
        // for the material, vertex displacement and the main-thread fallback.
        bitmaps = await Promise.all(images.map(image => createImageBitmap(image)));
        if (disposed) return null;
      }
      worker = new Worker(new URL('./relief.worker.js', import.meta.url), { type: 'module' });
      return await new Promise((resolve, reject) => {
        cancelEngraving = () => resolve(null);
        worker.onmessage = event => resolve(event.data);
        worker.onerror = worker.onmessageerror = reject;
        if (bitmaps) {
          worker.postMessage({ name, bitmaps }, bitmaps);
        } else {
          const layers = sample();
          worker.postMessage({ layers }, layers.flatMap(({ rgba, forms }) =>
            forms ? [rgba.buffer, forms.buffer] : [rgba.buffer]));
        }
      });
    } catch {
      return disposed ? null : sample().map(engrave);
    } finally {
      bitmaps?.forEach(bitmap => bitmap.close());
      cancelEngraving = undefined;
      worker?.terminate();
    }
  }

  async function loadFace(name, back, renderer) {
    const [plate, clouds, traveler, depth] = await Promise.all([
      texture(name), texture(name + '-clouds'), texture(name + '-traveler'), texture(name + '-depth'),
    ]);
    if (disposed) return;
    // Let the browser finish WebP decoding before the synchronous pixel
    // reads. Otherwise the first draw of the reverse interrupts the reveal.
    const images = [plate.image, clouds.image, traveler.image, depth.image];
    await Promise.all(images.map(image => image.decode?.()));
    if (disposed) return;
    // These are linear data maps. The animated layers use top-down plate coordinates.
    clouds.flipY = traveler.flipY = false;
    plate.anisotropy = 4;
    const baking = makeRelief(name, images);
    const face = sculptFace(width, height, r, plate, clouds, traveler, back, figureScale, depth);
    disposables.push(face);
    const maps = await baking;
    if (disposed) return;
    const [print, cloud, figure] = maps.map(reliefTexture);
    const relief = { plate: print, cloud, figure };
    disposables.push(print, cloud, figure);
    // Three uploads maps even on a back-facing mesh. Stage the reverse
    // one texture per frame before attaching it to the live scene.
    if (back) {
      for (const map of [plate, clouds, traveler, print, cloud, figure]) {
        await new Promise(requestAnimationFrame);
        if (disposed) return;
        renderer.initTexture(map);
      }
    }
    const foil = new T.MeshPhysicalMaterial({
      map: plate, normalMap: relief.plate, clearcoat: .16, clearcoatRoughness: .38, fog: false, toneMapped: false,
      emissive: back ? 0xd2e1ff : 0xffbd66, emissiveIntensity: .11,
    });
    fades.push(illuminate(foil, back, clouds, traveler, relief, figureScale, reduceMotion));
    disposables.push(foil);
    const mesh = new T.Mesh(face, foil);
    mesh.position.z = back ? -halfThickness : halfThickness;
    if (back) mesh.rotation.y = Math.PI;
    card.add(mesh);
  }

  // The fog canvas sits above WebGL. Feather a clearing just inside the
  // projected edge, so the dark print stays black even during a flip.
  const point = new T.Vector3();
  const corners = [[-1,-1], [1,-1], [1,1], [-1,1]];
  function clearFaceFog(ctx, camera) {
    card.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    for (let pass = 0; pass < 8; pass++) {
      const inset = .014 + pass * .019;
      ctx.globalAlpha = 1 / (8 - pass);
      ctx.beginPath();
      for (const [sx, sy] of corners) {
        point.set(sx * (x - inset), sy * (y - inset), 0)
          .applyMatrix4(card.matrixWorld).project(camera);
        ctx.lineTo((1 + point.x) * ctx.canvas.width * .5, (1 - point.y) * ctx.canvas.height * .5);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  function tick(time, fade) {
    clock.value = reduceMotion ? 0 : time;
    wallTime.setTime(Date.now());
    localHands(wallTime, reduceMotion, hands.value);
    for (const uniform of fades) uniform.value = fade;
  }
  return {
    root, tiltGroup, flipGroup, tick, clearFaceFog, getHitTargets: () => [hit],
    loadFront: () => loadFace('fool', false),
    loadBack: renderer => loadFace('seer', true, renderer),
  };
}
