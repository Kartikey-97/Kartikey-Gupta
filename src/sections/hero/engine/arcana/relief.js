// Match the seeded relief of the V4 print before its lower edge fades to black.
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
const fade=(a,b,t)=>smooth(sat((t-a)/(b-a)));
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const rand=random(353);
const lut=Float32Array.from({length:65536},()=>rand()-.5);
function noise(x,y){
 const a=Math.floor(x),b=Math.floor(y),i=(a+b*251)&65535;
 const u=smooth(x-a),v=smooth(y-b);
 return (lut[i]*(1-u)+lut[(i+1)&65535]*u)*(1-v)+(lut[(i+251)&65535]*(1-u)+lut[(i+252)&65535]*u)*v;
}
function mist(x,y,octaves=7){
 let f=0,w=1;
 for(let i=0;i<octaves;i++){
   f+=w*noise(x,y);
   const t=x*1.67+y*1.28;
   y=y*1.67-x*1.28+17;x=t;w*=.56;
 }
 return f;
}

function ledgeHeight(x,y) {
  const d=Math.abs(x-302);
  const broken=fade(18,78,d);
  const rim=762+Math.max(0,d-39)*(x<302?.39:.51)+
    (1.3+broken*25)*mist(x/34,18)+mist(x/5,22)*(2+broken*4);
  const amount=fade(-1,4,y-rim)*fade(903,808,y)*fade(246,164,d);
  if (!amount) return 0;
  const warp=mist(x/26,y/22,4);
  const seam=Math.abs(mist((x+y*.35)/17,y/68+warp*.18,5));
  const layers=mist(x/22,(y+.24*x)/6+warp*.6,5);
  return amount*(warp*.52+layers*.37+.36*Math.sqrt(seam)+
    .12*mist(x/3,y/2,4)-.17*Math.exp(-seam*44));
}

// Coordinates follow the traveler's SVG, with the origin between the heels.
// The creases follow etchTraveler's curved grain and fan out toward the hem.
export function travelerShape(x, y) {
  const bell = t => Math.exp(-t*t);
  const back = bell((x+2)/10) * bell((y+37)/17);
  const head = bell(x/5) * bell((y+62)/7);
  const collar = bell((y+49+.046*(x+2)**2)/2.6) * bell((x+2)/10);
  const cloth = fade(-54,-45,y)*fade(-12,-20,y)*fade(10,3,x);
  const spread = 1 + .012*Math.max(0,-x);
  const fold = (y+50+.62*x+.009*x*x)/spread;
  const pleats = .72*bell((fold-2)/1.65) + bell((fold-8)/2.15)
    + .88*bell((fold-15)/2.25) + .68*bell((fold-22)/2.6);
  return .48*back + .44*head + .42*collar + .46*cloth*pleats;
}

// Bake in artwork coordinates so the cuts stay attached to each layer
// at grazing angles. All three maps use top-down image coordinates.
export function engrave({ rgba, forms, w, h, layer }) {
  const height = new Float32Array(w * h);
  const cloud = layer === 'cloud';
  const figure = layer === 'figure';
  const grain = random(814);
  for (let i = 0; i < height.length; i++) {
    const k = i * 4;
    const ink = rgba[k] / 255;
    const mask = rgba[k + (cloud ? 1 : 3)] / 255;
    const paper = (grain() - .5) * .026;
    height[i] = (cloud || figure ? mask * (ink + .18) : ink) + paper;
    if (figure && mask > 0) {
      const x = (i%w+.5)*110/w-60, y = (Math.floor(i/w)+.5)*90/h-80;
      // Slightly soften printed hatching so the larger cloth folds read first.
      height[i] = mask*(.18 + .65*ink + travelerShape(x,y)) + paper;
    }
    if (forms) {
      const form = forms[k] / 255 * (layer === 'fool' ? mask : 1);
      height[i] += form * (.42 + .32 * ink);
    }
    if (layer === 'fool' && i >= w * h * .80) {
      height[i] += .36 * ledgeHeight((i % w) * 600 / w, Math.floor(i / w) * 920 / h);
    }
  }

  // Two separable tent passes give broad bevels under the fine Sobel cuts.
  const row = new Float32Array(height.length);
  const soft = new Float32Array(height.length);
  for (let i = 1; i < height.length - 1; i++) {
    row[i] = (height[i-1] + 2*height[i] + height[i+1]) * .25;
  }
  for (let i = w; i < height.length - w; i++) {
    soft[i] = (row[i-w] + 2*row[i] + row[i+w]) * .25;
  }
  const strength = figure ? 3.1 : cloud ? 2.8 : 2.35;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y*w + x, k = i*4;
      const j = Math.max(3, Math.min(h-4, y))*w + Math.max(3, Math.min(w-4, x));
      const l = j-1, r = j+1;
      const dx = height[l-w] + 2*height[l] + height[l+w]
               - height[r-w] - 2*height[r] - height[r+w];
      const dy = 4*(row[j+w] - row[j-w]);
      const nx = strength*dx + 2.8*(soft[j-2] - soft[j+2]);
      const ny = strength*dy + 2.8*(soft[j+2*w] - soft[j-2*w]);
      const s = 127 / Math.sqrt(1 + nx*nx + ny*ny);
      rgba[k] = 128 + nx*s;
      rgba[k+1] = 128 + ny*s;
      rgba[k+2] = 128 + s;
      rgba[k+3] = 210 + 480*(height[i] - soft[j]);
    }
  }
  return { rgba, w, h };
}

// Share the same resampling, depth alignment and alpha handling between
// the OffscreenCanvas worker and browsers that require a DOM canvas.
export function sampleLayers(name, [plate, clouds, traveler, depth], makeCanvas) {
  function sample(image, layer, depthImage) {
    const canvas = makeCanvas();
    const w = canvas.width = Math.min(900, image.width);
    const h = canvas.height = Math.round(w * image.height / image.width);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, w, h);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    if (depthImage) ctx.drawImage(depthImage, 0, 0, w, h);
    const forms = depthImage && ctx.getImageData(0, 0, w, h).data;
    return { rgba, forms, w, h, layer };
  }
  return [sample(plate, name, depth), sample(clouds, 'cloud'), sample(traveler, 'figure')];
}
