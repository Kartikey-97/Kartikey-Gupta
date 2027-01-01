// Run from the project root with node scripts/export-arcana.mjs.
// The deployed site uses only the exported maps, never the prototype server.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { sublime } from '../prototypes/arcana-v4/sublime.mjs';

const dir='public/assets/arcana-v4';
await mkdir(dir,{recursive:true});
await import('./arcana-depth.mjs');
const W=1800,H=2760;
function weatherStone(data){
 const start=300*3*W,end=838*3*W;
 const grain=new Float32Array(end-start);
 let seed=71;
 for(let i=0;i<grain.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   grain[i]=seed/4294967296-.5;
 }
 const src=data.slice(start*4,end*4);
 const clamp=t=>Math.min(1,Math.max(0,t));
 for(let p=12*W;p<grain.length-12*W;p++){
   const x=p%W/3,y=300+Math.floor(p/W)/3;
   const edge=Math.min(x,600-x);
   if(edge<26||edge>249&&y<770)continue;
   const amount=clamp((y-322-edge*1.24)/98)*clamp((830-y)/36)*
     (y<770?clamp((245-edge)/40):.72);
   if(!amount)continue;
   const grit=grain[p],pit=grain[p-1]+grain[p+1]+grain[p+W]+grain[p-W];
   const q=4*(p+Math.round(amount*2*pit)+W*Math.round(amount*2*grit));
   const value=src[q],cut=(value-src[q-4*W-4])*.28;
   const rough=(value+18)*(.52*grit+.27*pit);
   const i=4*(p+start);
   data[i]+=amount*(value+rough+cut-data[i]);
 }
}

for(const side of ['fool','seer']){
 const back=side==='seer';
 const art=await sublime(back,true,true);
 const base=await sharp(Buffer.from(art.base)).ensureAlpha().raw().toBuffer();
 // Keep the engraved intensity and the wave / window mask in a single map.
 for(let i=0;i<base.length;i+=4){
   const hue=Math.max(0,base[i]-base[i+2]);
   base[i+3]=255-(back?hue:Math.min(170,hue*4));
 }
 const pixels=new Uint8ClampedArray(base.buffer,base.byteOffset,base.length);
 weatherStone(pixels);
 for(let i=0;i<base.length;i+=4)base[i+1]=base[i+2]=base[i];
 await sharp(base,{raw:{width:W,height:H,channels:4}}).webp({quality:94,alphaQuality:100}).toFile(dir+'/'+side+'.webp');
 await sharp(art.clouds).webp({lossless:true}).toFile(dir+'/'+side+'-clouds.webp');
 await sharp(Buffer.from(art.sprite)).webp({lossless:true}).toFile(dir+'/'+side+'-traveler.webp');
 if(!back){
  const {data,info}=await sharp(Buffer.from(art.flat)).resize(672).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let i=0;i<data.length;i+=4){
    const f=Math.max(0,(data[i]-8)/247);
    data[i]=14+223*f;
    data[i+1]=13+172*f+17*f*f;
    data[i+2]=14+103*f+23*f*f;
  }
  await sharp(data,{raw:info}).webp({quality:91}).toFile(dir+'/share.webp');
 }
}
