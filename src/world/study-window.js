import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRNG, makeCanvas } from '@/engine/shared/canvas-utils';

// Half of the opening on the 13.6 m wall. Each leaf pivots at its own jamb.
const width = 2.41, spring = 3.46, apex = 5.55;
const stile = 0.17;

function outline(inset) {
  const span = width - 2 * inset;
  const top = apex - 1.31 * inset;
  const rise = top - spring;
  const path = new THREE.Shape();
  path.moveTo(inset, inset);
  path.lineTo(inset, spring);
  path.bezierCurveTo(
    inset + span * .025, spring + rise * .55,
    inset + span * .41, top - rise * .18,
    width - inset, top
  );
  path.lineTo(width - inset, inset);
  path.closePath();
  return path;
}

function leadedGlass(renderer) {
  const w = 512, h = 1024;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const rand = createRNG(411);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(138,157,180,.20)');
  shade.addColorStop(.55, 'rgba(85,110,135,.09)');
  shade.addColorStop(1, 'rgba(156,125,84,.21)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // The outer pane catches rain. Fine dark undersides keep the beads visible
  // against both the moonlit stone and the warm study.
  for (let i = 0; i < 1150; i++) {
    const x = rand() * w, y = rand() * h, r = .45 + rand() ** 4 * 2.3;
    if (r > 2) {
      ctx.strokeStyle = 'rgba(180,204,230,.11)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand() * 4, y - rand() * 65);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(8,14,21,.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210,226,243,.45)';
    ctx.fillRect(x - r * .6, y - r * .75, r, r * .62);
  }

  // Raised lead seams with a narrow worn edge. Anchor the diamonds to the
  // two panes so the pattern never moves when the shutters open.
  const dx = w / 4, dy = h / 4;
  for (const [offset, weight, ink] of [
    [0, 7, '#100d0ae6'], [0, 4, '#41382d'], [1.5, 1.4, '#ad9676bb'],
  ]) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight;
    ctx.beginPath();
    for (let x = -w; x <= w * 2; x += dx) {
      ctx.moveTo(x + offset, 0);
      ctx.lineTo(x + offset + h * dx / dy, h);
      ctx.moveTo(x + offset, 0);
      ctx.lineTo(x + offset - h * dx / dy, h);
    }
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return map;
}

export function buildStudyWindow(renderer, walnut, disposables) {
  const wood = new THREE.MeshStandardMaterial({
    map: walnut.map, normalMap: walnut.normalMap, normalScale: new THREE.Vector2(.24, .24),
    roughness: .57, color: 0xc9ada1, envMapIntensity: .32,
  });
  const trim = wood.clone();
  trim.color.setHex(0xe8d7bf);
  trim.roughness = .43;
  const iron = new THREE.MeshStandardMaterial({ color: 0x442b1c, metalness: .68, roughness: .51 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb8864a, metalness: .76, roughness: .38 });
  const glass = new THREE.MeshPhysicalMaterial({
    map: leadedGlass(renderer), transparent: true, side: THREE.DoubleSide, depthWrite: false,
    roughness: .38, specularIntensity: .18, envMapIntensity: .24,
  });
  disposables.push(wood, trim, iron, bronze, glass, glass.map);

  // Batch all the carving and hardware by finish, then share the finished
  // geometry between the two leaves. Only the hinge transforms animate.
  const parts = new Map();
  function add(mat, geometry, x = 0, y = 0, z = 0) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(geo.translate(x, y, z));
  }

  function moulding(mat, start, end, depth, bevel) {
    const shape = outline(start);
    shape.holes.push(outline(end));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24,
    });
    const { position, uv } = geo.attributes;
    // Follow the upright grain around the arch. Stay inside a single plank
    // of the desk texture so no board seam runs across the frame.
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const bottom = y < stile && Math.abs(geo.attributes.normal.getY(i)) > .7;
      const cross = bottom ? y : Math.min(x, width - x);
      uv.setXY(i, (bottom ? x : y + .27 * x) * .31, .045 + .76 * Math.min(stile, cross) + z * .51);
    }
    add(mat, geo, 0, 0, -depth / 2);
  }
  moulding(wood, .012, .156, .116, .012);
  moulding(trim, .034, .063, .14, .011);
  moulding(iron, .092, .102, .136, .003);
  moulding(trim, .12, .142, .134, .009);
  moulding(bronze, .151, .157, .127, .004);

  // The meeting edges face the viewer once the casements swing inward.
  // A rebated strip and lock plate break up that long, exposed end grain.
  add(iron, new RoundedBoxGeometry(.018, apex - .05, .052, 1, .006), width, apex / 2, 0);
  add(trim, new RoundedBoxGeometry(.022, apex - .06, .026, 1, .008), width + .004, apex / 2, 0);
  add(bronze, new RoundedBoxGeometry(.023, .42, .092, 1, .009), width + .007, 1.73, 0);
  add(iron, new RoundedBoxGeometry(.016, .117, .046, 1, .007), width + .017, 1.73, 0);
  for (const y of [1.57, 1.89]) {
    add(iron, new THREE.SphereGeometry(.011, 8, 6), width + .017, y, 0);
  }

  const pane = new THREE.ShapeGeometry(outline(stile - .025), 24);
  const { position, uv } = pane.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width, position.getY(i) / apex);
  }
  add(glass, pane);

  function rail(x, y, length, upright) {
    for (const [material, breadth, depth] of [[wood, .093, .091], [trim, .047, .117]]) {
      const geo = new RoundedBoxGeometry(length, breadth, depth + (upright ? .003 : 0), 2, .014);
      const { position, uv } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        uv.setXY(i, position.getX(i) * .33, .38 + position.getY(i) * 1.5 + position.getZ(i) * .22);
      }
      if (upright) geo.rotateZ(Math.PI / 2);
      add(material, geo, x, y);
    }
  }
  function boss(x, y, z, radius, material = bronze) {
    add(material, new THREE.SphereGeometry(radius, 12, 8).scale(1, 1, .55), x, y, z);
  }
  const center = width / 2;
  const mullionTop = 5.03;
  rail(center, (mullionTop + .14) / 2, mullionTop - .14, true);
  for (const y of [1.39, 2.78]) {
    rail(center, y, width - .28, false);
    // Four lobes echo the carved quatrefoils in the surrounding panelling.
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      boss(center + .042 * Math.cos(a), y + .042 * Math.sin(a), .062, .037, iron);
    }
    boss(center, y, .079, .033);
  }

  for (const y of [.58, 3.09]) {
    add(iron, new THREE.CylinderGeometry(.045, .045, .31, 12), .012, y, .071);
    for (const sign of [-1, 1]) {
      add(bronze, new THREE.CylinderGeometry(.052, .052, .027, 12), .012, y + sign * .136, .071);
      boss(.012, y + sign * .176, .071, .039);
    }
    const strap = new THREE.Shape();
    strap.moveTo(0, -.065);
    strap.bezierCurveTo(.24, -.062, .28, -.01, .4, -.036);
    strap.lineTo(.47, 0);
    strap.lineTo(.4, .036);
    strap.bezierCurveTo(.28, .01, .24, .062, 0, .065);
    strap.closePath();
    add(iron, new THREE.ExtrudeGeometry(strap, { depth: .019, bevelSize: .005, bevelThickness: .006, bevelSegments: 2 }), 0, y, .081);
    for (const x of [.091, .23, .394]) boss(x, y, .106, .019);
  }

  // Cast pull with a bowed grip and turned mounting plates.
  const handleX = width - stile / 2, handleY = 1.73;
  const grip = new THREE.CatmullRomCurve3([[-.16, .105], [-.116, .202], [0, .221], [.116, .202], [.16, .105]]
    .map(([y, z]) => new THREE.Vector3(handleX, handleY + y, z)));
  add(bronze, new THREE.TubeGeometry(grip, 20, .021, 8, false));
  for (const y of [handleY - .16, handleY + .16]) {
    boss(handleX, y, .085, .071, iron);
    boss(handleX, y, .111, .044);
  }

  const left = new THREE.Group();
  for (const [mat, geometries] of parts) {
    const geometry = mergeGeometries(geometries);
    disposables.push(geometry);
    left.add(new THREE.Mesh(geometry, mat));
  }
  const right = left.clone();
  right.scale.x = -1;
  left.position.set(-width, -3.11, .065);
  right.position.set(width, -3.11, .065);
  return [left, right];
}
