// Bake the V4 relief independently of ink brightness and atmospheric haze.
import sharp from 'sharp';
import { citadel } from '../prototypes/arcana-v4/intaglio.mjs';
import { random, mist, fade } from '../prototypes/arcana-v4/sublime.mjs';

const west = [[171,494,1.32],[88,358,1.66],[33,565,1.02]];
const east = [[178,582,.46],[114,546,.69],[19,484,1.04]];

function mountain(x,y) {
  const ranges = x < 300 ? west : east;
  x = Math.min(x,600-x);
  if (x > 256 || y < 280 || y > 790) return 0;
  let height = 0;
  for (const [peak,top,slope] of ranges) {
    const dx = x-peak, depth = y-top;
    const h = depth-Math.abs(dx)*slope-mist(x/31,peak)*32-mist(x/5,top)*6;
    if (h < -3) continue;
    const u = dx/(1+depth/128);
    const cuts = mist(u/5+mist(x/25,y/35)*.5,y/65);
    const seam = dx+.12*depth+mist(y/20,peak)*12+cuts*14;
    const crest = Math.exp(-Math.abs(seam)/(12+.12*depth));
    const face = .32+.35*crest+.24*cuts+.07*mist(x/6,y/12);
    height += fade(-3,5,h)*(face+.18*Math.exp(-Math.abs(h)/5)-.78*height);
  }
  return height*fade(256,164,x)*fade(790,665,y)*fade(8,22,x);
}

const towers = [];
citadel(true,random(649),'',tower=>towers.push(tower));

function skyline(x,y) {
  const edge = Math.min(x,600-x);
  if (y<128 || y>845 || edge<8) return 0;
  let height = 0;
  for (const [i,tower] of towers.entries()) {
    const {s,dir,roof} = tower;
    const u = (x-tower.x)*dir/s, v = (y-tower.y)/s;
    if (u < -4 || u > 47 || v < -78) continue;
    const weight = i<15 ? .17 : i<18 ? .52 : (i-18)%12<7 ? .25 : .63;
    const limit = i<18 ? fade(666,438,y) : fade(845,755,y);
    let block;
    if (v<0) {
      const t = 1+v/(roof ? 78 : 17);
      const center = roof ? 16+6*t : 29+3*t;
      const width = center-u > 0 ? (roof ? 24*t : 24+10*t) : (roof ? 12*t : 7+7*t);
      if (t<=0 || Math.abs(center-u)>width) continue;
      block = .46+.48*(1-Math.abs(center-u)/width);
    } else {
      const pier = Math.min(Math.abs(u),Math.abs(u-29),Math.abs(u-43));
      block = .86-.32*fade(29,45,u)+.22*fade(4,1,pier)+.12*fade(5,1,v%52);
    }
    height = weight*limit*block;
  }
  return height*fade(8,14,edge);
}

for (const [name,field] of [['fool',mountain],['seer',skyline]]) {
  const pixels = new Uint8ClampedArray(600*920);
  for (let i=0;i<pixels.length;i++) pixels[i]=255*field(i%600,Math.floor(i/600));
  await sharp(Buffer.from(pixels),{raw:{width:600,height:920,channels:1}})
    .blur(.85).webp({lossless:true}).toFile('public/assets/arcana-v4/'+name+'-depth.webp');
}
