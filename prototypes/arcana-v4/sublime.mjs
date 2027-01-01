import {inlet,solar} from './scenery.mjs';
import {sky as carvedSky,citadel,mountains,frame,traveler} from './intaglio.mjs';
// Mezzotint proof. The atmosphere is a procedural ink wash; the gilding is vector.
import {finishes,relief} from './threshold.mjs';
import sharp from 'sharp';
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
const fade=(a,b,t)=>smooth(sat((t-a)/(b-a)));
export { random, mist, fade };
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
function billow(x,y){
 const w=mist(x/93,y/75,4);
 return mist(x/59+w*.65,y/43+w*.82)+.68*w;
}
function heavens(x,y,moon){
 const dx=x-300,dy=y-189,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
 const m=moon?54:71;
 const cloud=billow(x+(moon?195:0),y);
 const edge=r-m,ray=mist(17*Math.cos(a),17*Math.sin(a),5);
 let l=.026+Math.exp(-Math.abs(edge)/49)*(.31+.23*ray)+
    .52*Math.exp(-Math.abs(edge)/7)+.25*Math.exp(-Math.abs(edge)/130)*ray+.14*cloud;
 if(moon) {
   l*=.56;
   if(edge<0)l=.98+.18*cloud;
 }
 if((moon?Math.hypot(dx-24,dy+21):r)<m)l=.005+.023*cloud;
 if(!moon)l+=Math.exp(-Math.abs(edge)/1.35);
 const h=y+Math.abs(dx)*.45-303+cloud*66;
 const light=fade(-35,2,h)*fade(82,-3,h);
 l=l*(1-.88*fade(-11,8,h))+light*(.28+.7*fade(300,40,Math.abs(dx))+.33*cloud)+.12*fade(-15,12,h)*cloud;
 return l*fade(421,268,y)*fade(0,82,y);
}
function valley(x,y,seer){
 const d=Math.abs(x-300),h=y-735;
 const fog=billow(x+413,y*1.46);
 let l=(.95+fog*.48)*Math.exp(-Math.abs(h+fog*24)/97);
 for(let i=0;i<5;i++){
  const u=x+419*i+(seer?370:0);
  const ridge=701+i*39-d*(.55+i*.03)+mist(u/85,4+i)*102+mist(u/22,7)*12;
  const z=y-ridge;
  if(z>0){
    const rock=mist((x+Math.sign(x-300)*z*.48)/13,y/56);
    l=(.54-i*.107)*(.4+fade(0,52,z)*.62)+(.13*rock+.34*fog)*fade(0,95,z)+.17*Math.exp(-z/6);
  }
 }
 return l*fade(565,706,y)*fade(872,777,y);
}
// Mist drifts between the two scenes, thinning behind the central lettering.
function passage(x,y,seer){
 const d=Math.abs(x-300);
 const envelope=fade(294,414,y)*fade(686,536,y);
 if(!envelope)return 0;
 const w=billow(x+(seer?100:0),y*.89);
 const light=fade(72,270,d)*(.34+.42*w)+.077+.09*w;
 return envelope*.80*sat(light)*(.61+.39*fade(-.13,.23,w));
}
// A fractured ledge in the same ink as the peaks. Render once at print
// resolution so the water and foam can move behind its broken silhouette.
async function ledge(){
 const width=1500,height=480,raw={width,height,channels:4};
 const pixels=Buffer.alloc(width*height*4),relief=new Float32Array(width*height);
 const grain=random(814);
 const rim=new Float32Array(width);
 for(let i=0;i<width;i++){
  const x=i/3+50,d=Math.abs(x-302);
  const broken=fade(18,78,d);
  rim[i]=762+Math.max(0,d-39)*(x<302?.39:.51)+
   (1.3+broken*25)*mist(x/34,18)+mist(x/5,22)*(2+broken*4);
  for(let j=0;j<height;j++){
   const y=746+j/3;
   const warp=mist(x/26,y/22,4);
   const seam=Math.abs(mist((x+y*.35)/17,y/68+warp*.18,5));
   const layers=mist(x/22,(y+.24*x)/6+warp*.6,5);
   relief[j*width+i]=warp*.52+layers*.37+.36*Math.sqrt(seam)+
     .12*mist(x/3,y/2,4)-.17*Math.exp(-seam*44);
  }
 }
 for(let j=3;j<height;j++)for(let i=0;i<width-2;i++){
  const x=i/3+50,y=746+j/3,k=j*width+i;
  const d=y-rim[i]+relief[k]*3;
  if(d<-.6)continue;
  const slope=relief[k]-relief[k-3*width+2];
  const light=sat(.19+slope*3.6);
  const shelf=fade(15,5,d+relief[k]*10);
  const backlight=.54+.46*Math.exp(-Math.abs(x-solar.x)/103);
  const tone=.055+.13*relief[k]+(.32+shelf*.29)*light*backlight+
    .57*Math.exp(-Math.abs(d)/1.18)*(.47+.53*light)+.083*(grain()-.5);
  const ink=8+Math.round(247*sat(tone)*fade(894,775,y));
  pixels[k*4]=pixels[k*4+1]=pixels[k*4+2]=ink;
  pixels[k*4+3]=Math.round(255*fade(-.6,.4,d));
 }
 const png=await sharp(pixels,{raw}).png().toBuffer();
 return '<image x="50" y="746" width="500" height="160" href="data:image/png;base64,'+png.toString('base64')+'"/>';
}

async function wash(seer,deep,carved){
 const sky=carved?carvedSky({mist,noise,fade,sat},seer):null;
 const cloudData=sky&&Buffer.alloc(sky.width*sky.height*3);
 const range=carved&&!seer?mountains({mist,fade,sat}):null;
 const width=1200,height=1840,data=Buffer.alloc(width*height);
 const rng=random(55);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const y=j/2,x=i/2;
  let tone=y>565?valley(x,y,seer):0;
  const p=j*width+i;
  const skyFade=fade(430,310,y);
  if(y<425)tone=sky?sky.ink[p]*skyFade:heavens(x,y,seer);
  if(deep)tone+=passage(x,y,seer);
  if(range)tone=range(x,y,tone);
  const grain=rng()-.5;
  const cut=Math.sin(2.64*j+.55*Math.sin(x*.14)+.5*grain);
  tone=tone*(.93+.23*cut)+Math.sqrt(sat(tone))*.35*grain;
  if(sky&&j<sky.height){
    const alpha=sky.coverage[p]*fade(416,350,y)*fade(12,21,Math.min(x,600-x));
    const bank=sky.coverage[p]?sky.veil[p]*skyFade/sky.coverage[p]:0;
    cloudData[p*3]=Math.round(255*sat(bank*(.93+.23*cut)+Math.sqrt(bank)*.35*grain));
    cloudData[p*3+1]=Math.round(255*alpha);
  }
  data[j*width+i]=8+Math.round(247*sat(tone));
 }
 const jpg=await sharp(data,{raw:{width,height,channels:1}}).greyscale().jpeg({quality:94}).toBuffer();
 const base=`<image width="600" height="920" href="data:image/jpeg;base64,${jpg.toString('base64')}"/>`;
 if(!sky)return base;
 let water='';
 if(!seer){
  const raw={width:1800,height:750,channels:4};
  const sea=await sharp(inlet({mist,fade,sat},raw.width,raw.height,cloudData),{raw}).png().toBuffer();
  water='<image y="600" width="600" height="250" href="data:image/png;base64,'+sea.toString('base64')+'"/>';
 }
 if(!seer)water+=await ledge();
 const raw={width:sky.width,height:sky.height,channels:3};
 const clouds=await sharp(cloudData,{raw}).png().toBuffer();
 // Preserve the complete illustration in the standalone SVG export.
 for(let i=0;i<sky.width*sky.height;i++){
   const a=cloudData[i*3+1]/255;
   data[i]=Math.round(data[i]*(1-a)+a*8+247*cloudData[i*3]*a/255);
 }
 const flat=await sharp(data,{raw:{width,height,channels:1}}).greyscale().jpeg({quality:94}).toBuffer();
 return {base,clouds,water,flat:base.replace(jpg.toString('base64'),flat.toString('base64'))};
}
const black='#080808',gold='#ffffff';
const path=(d,w=1,f='none',a=1)=>`<path d="${d}" stroke-width="${w}" fill="${f}" opacity="${a}"/>`;
const group=(t,v)=>`<g transform="${t}">${v}</g>`;
const circle=(x,y,r,w=1,a=1)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke-width="${w}" opacity="${a}"/>`;
const arch=(x,y,h,w)=>`M${x-w} ${y+h}v-${h-w*1.75}q0 -${w} ${w} -${w*1.75}q${w} ${w*.75} ${w} ${w*1.75}V${y+h}`;
function gate(){
 const pillars=repeat(2,k=>group(k?'translate(600 0) scale(-1 1)':'',
  path('M217 804V661H221V631L225 595L229 631V661H235V648L241 612L246 647V799Z',.65,black,.98)+
  repeat(12,i=>path('M'+(218+i*2)+' 667v118',.65,'none',i%2?.35:.15))+
  repeat(3,i=>path(arch(221+i*8,680,62,3),.74,'none',.55))+
  repeat(9,i=>path('M217 '+(676+i*9)+'h28',.48,'none',.4))+
  path('M214 659h35v6h-35Z M216 674h31 M216 751h31',.7,black)));
 return path('M227 786V662L300 579L373 662V786H346V679Q346 642 300 611Q254 642 254 679V786Z',1,black)+
 repeat(7,i=>path(arch(300,610-i*3.5,172+i*3.5,47+i*2.1),.8,'none',.57))+
 pillars+path('M242 768L116 881H484L358 768Z',1,black)+
 repeat(28,i=>{const t=i/28,w=57+136*t*t;return path(`M${300-w} ${768+125*t*t}h${w*2}`,.6+1.2*t,'none',1-t*.73)});
}
function cathedral(){
 const rng=random(77);
 function tower(x,y,s){
  return group(`translate(${x} ${y}) scale(${s})`,
    path('M-20 395V-6H-16V-36L-13 -8L-6 -46L0 -145L7 -47L14 -7L17 -40L20 -5V395Z',.55,black)+
    path('M0 -137V-1 M-21 -4H21 M-22 0H22M-22 4H22M-18 43H18 M-21 48H21',.85,'none',.65)+
    repeat(16,i=>path('M'+(i*2.4-18)+' 0v222',.68,'none',.1+rng()*.25))+
    repeat(19,i=>path('M-'+(.85+i*.28)+' '+(-134+i*5.5)+'h'+(1.7+i*.56),.85,'none',.62))+
    repeat(4,i=>path(arch(i*8-12,8,31,3),.65,'none',.68))+
    repeat(45,i=>path(`M${i%5*7-14} ${52+Math.floor(i/5)*27}v16`,1.6,'none',rng()*.9)));
 }
 return repeat(2,j=>repeat(19,i=>{
   const x=i*34+8*rng();
   if(Math.abs(x-300)<63)return '';
   return tower(x,748-Math.abs(x-300)*.32+rng()*33+j*36,.24+rng()*.43);
 }))+
 tower(66,522,1.17)+tower(119,659,.79)+tower(494,622,1.02)+tower(543,487,1.06)+
 path('M12 765L588 765V902H12Z M22 771H578 M22 776H578',1,black)+
 repeat(7,j=>repeat(5,i=>path(arch(54+82*j,782+3*i,130,37-i*1.7),.8,'none',.74)));
}
function celestial(seer){
 const rng=random(723);
 return repeat(460,()=>{
  const x=24+rng()*552,y=20+rng()*300;
  if(Math.hypot(x-300,y-189)<78)return '';
  return path(`M${x} ${y}h.25`,rng()**4*2+.42,gold,rng()*.95);
 })+group('translate(300 189)',
  [84,89,122,147,151].map((r,i)=>circle(0,0,r,i===3?1.35:.78,.47)).join('')+
  repeat(144,i=>group('rotate('+i*2.5+')',path(`M0 -151v${i%12===0?-13:-2.8}`,.8,'none',.59)))+
  repeat(7,i=>group('rotate('+i*360/7+')',circle(0,-122,4)+path('M0 -137L2 -122L0 -107L-2 -122Z',.5,gold)))+
  path('M0 91V145M0 -90V-144M-272 0H-91M91 0H272',.85,'none',.62)+
  (seer?'':circle(0,0,71,1.85)+path('M0 -82L2 -72L18 -71L2 -70L0 -51L-2 -70L-18 -71L-2 -72Z',0,gold)));
}
function border(){
 const corner=path('M27 168Q27 27 168 27 M27 131Q27 27 131 27 M32 32L78 78',.9)+
  group('translate(53 53)',circle(0,0,18)+circle(0,0,21,.6)+repeat(8,i=>group(`rotate(${i*45})`,path('M0 0L-2 -5L0 -17L2 -5Z',.8))))+
  repeat(14,i=>group(`translate(27 27) rotate(${i*6.9})`,path('M0 0L59 0',.55,'none',.6)));
 return repeat(3,i=>`<rect x="${10+i*6}" y="${10+i*6}" width="${580-i*12}" height="${900-i*12}" rx="10" stroke-width="${i===0?2:.85}"/>`)+
 repeat(4,i=>group(`translate(${600*(i%2)} ${i>1?920:0})scale(${i%2?-1:1} ${i>1?-1:1})`,corner));
}
// Distress the plate once, before animating it. Light breaks across the nap
// of the cloak and catches the silhouette on the side facing the sky.
async function etchTraveler(svg,seer){
 const {data,info}=await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height}=info,src=Buffer.from(data),dir=seer?-1:1;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const p=4*(j*width+i);
   const x=i/6-60,y=j/6-80;
   if(x>21||!src[p+3])continue;
   const grit=mist(i/4,j/4,4);
   const wear=mist(i/18,j/13,4);
   const shade=(dx,dy)=>src[p+4*(dx*dir+dy*width)+3]/255;
   const rim=1-.55*shade(4,-5)-.3*shade(10,-11)-.15*shade(19,-18);
   const fold=y+50+.62*x+.009*x*x+wear*.8;
   const cloth=mist(x/15,fold/3,5);
   const hatch=Math.sin(fold*10+wear*3);
   const relief=fade(-57,-49,y)*fade(-12,-20,y)*fade(13,6,x);
   const ink=src[p]*(.4+.24*wear)+8+grit*24+
     rim*(107+80*wear+68*grit)+relief*Math.max(0,18+cloth*86+hatch*13);
   data[p]=data[p+1]=data[p+2]=Math.round(255*sat(ink/255));
 }
 const png=await sharp(data,{raw:{width,height,channels:4}}).png().toBuffer();
 return '<image x="-60" y="-80" width="110" height="90" href="data:image/png;base64,'+png.toString('base64')+'"/>';
}
export async function sublime(seer,deep=false,carved=false){
 const washData=await wash(seer,deep,carved);
 const layer=carved?washData.base:washData;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="2760" viewBox="0 0 600 920">
 <defs>${deep?finishes:""}<clipPath id="inset">${carved?'<rect width="600" height="920" rx="18.2"/>':'<rect x="23" y="23" width="554" height="874" rx="8"/>'}</clipPath>
 <linearGradient id="shade" x2="0" y2="1"><stop stop-color="#080808" stop-opacity="0"/><stop offset="${carved ? (seer ? .54 : .91) : .49}" stop-color="#080808"/></linearGradient></defs>
 <rect width="600" height="920" fill="${black}"/>
 <g fill="none" stroke="white" stroke-linecap="round">
 <g clip-path="url(#inset)">${layer}${carved?'':celestial(seer)}
 ${carved?citadel(seer,random(seer?649:93),washData.water):deep?relief(seer,seer?cathedral():""):`<g opacity=".81">${seer?cathedral():group('translate(0 132) scale(1 .828125)',gate())}</g>
 <path d="M294 761L297 746L299 743Q295 737 300 737Q305 737 302 743L305 747L306 761H303V768H300L299 759L298 768H295L297 761Z" fill="#080808" stroke="none"/>`}
 <rect y="778" width="600" height="142" fill="url(#shade)" stroke="none"/>
 </g>${carved?frame():`${border()}
 ${path('M244 348H288M312 348H356 M300 336L302 348L300 360L298 348Z',.9,gold)}
 ${path('M130 855H169 M431 855H470 M300 58V80',1)}
 <g text-anchor="middle" font-family="Georgia,serif" fill="white" stroke="none"><text font-size="16" x="300" y="51">${seer?"IX":"0"}</text><text font-size="22" letter-spacing="7" x="303" y="863">${seer?'THE SEER':'THE FOOL'}</text></g>`}
 </g></svg>`;
 if(carved){
   // The live plate is a clean background. Only the standalone print bakes in the figure.
   const start='<svg xmlns="http://www.w3.org/2000/svg" width="660" height="540" viewBox="-60 -80 110 90" stroke-linecap="round"><defs>'+finishes+'</defs>';
   const figure=await etchTraveler(start+traveler(seer)+'</svg>',seer);
   const sprite=start+figure+'</svg>';
   // Only the still print has fixed hands. WebGL draws them in card coordinates.
   const flat=svg.replace('<g id="dial-hands"/>','<path d="M-5 -4L0 0L6 -6" fill="none" stroke="#080808" stroke-width="1.45"/>')
     .replace(layer,washData.flat).replace('<rect y="778"', '<g transform="translate(300 766) scale(1.92)">'+figure+'</g><rect y="778"');
   return {base:svg,clouds:washData.clouds,flat,sprite};
 }
 if(!deep)return svg;
 const stars=celestial(seer);
 // A separate inset wash lets the perspective shift under the gilded plate.
 return {svg,sky:svg.slice(0,svg.indexOf(stars))+'</g></g></svg>',
   face:svg.replace(layer,'').replace('<rect width="600" height="920" fill="#080808"/>','<path d="M0 0H600V920H0Z M23 23V897H577V23Z" fill="#080808" fill-rule="evenodd"/>')};
}
