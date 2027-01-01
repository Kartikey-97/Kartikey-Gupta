// Second proof. A seeded burin stroke is repeatable when the plate is reprinted.
const ink='#080a10', gold='#ffcf79';
const n=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
const g=(t,s)=>`<g transform="${t}">${s}</g>`;
const at=(x,y,s,k=1)=>g(`translate(${x} ${y}) scale(${k})`,s);
const p=(d,w=1,a=1,f='none')=>`<path d="${d}" stroke-width="${w}" opacity="${a}" fill="${f}"/>`;
const c=(x,y,r,w=1,a=1,f='none')=>`<circle cx="${x}" cy="${y}" r="${r}" stroke-width="${w}" opacity="${a}" fill="${f}"/>`;
const rotate=(count,fn)=>n(count,i=>g('rotate('+i*360/count+')',fn(i)));
const both=fn=>fn(0)+g('translate(600 0) scale(-1 1)',fn(1));
const spark=(x,y,k)=>at(x,y,p('M0 -12Q1 -1 8 0Q1 1 0 12Q-1 1 -8 0Q-1 -1 0 -12',0,1,gold),k);

function dial(eye,r,classic){
 const corona=rotate(360,i=>{
   const l=i%15===0?119:i%5===0?91:21+r()**2*83;
   return p(`M0 -70l${r()*2} -${l}l-2 ${l}Z`,.35,.25+.75*r(),gold);
 });
 const rings=[76,80,95,123,127,151,165,195,230].map((a,i)=>c(0,0,a,i%3? .7:1.5,i>5?.38:.72)).join('')+
 rotate(120,i=>p('M0 -128v'+(i%10?4:13),.9,.7))+
 rotate(7,()=>c(0,-127,10,1,1,ink)+spark(0,-127,.7))+
 rotate(24,()=>spark(0,-164,.42));
 const moon=c(0,0,72,2,1,ink)+c(0,0,67,2.5)+c(0,0,61,.8,.6)+
 p('M-62 -24A66 66 0 0 1 60 28A64 64 0 0 0 -62 -24',1,1,gold)+
 rotate(96,i=>p('M0 -60v'+(i%4?2:5),.8,.48))+spark(0,-68,1.6)+spark(0,0,.75);
 const iris=p('M-135 0Q0 -144 135 0Q0 144 -135 0Z',2,1,ink)+
 n(6,i=>p(`M-131 0Q0 -${135-i*5} 131 0Q0 ${135-i*5} -131 0`,.9,.7))+
 n(2,i=>g('scale('+(i?-1:1)+' 1)',n(34,j=>{
 const x=58+j*1.8,h=51*(1-x*x/15129);
 return p(`M${x} -${h}q-9 ${h} 0 ${h*2}`,.75,.5);
 })))+c(0,0,57,2,1,ink)+c(0,0,53,1)+rotate(126,i=>p('M0 -51l2 '+(12+r()*15),1,.55+r()*.45))+
 c(0,0,31,1.5,1,ink)+p('M4 -26A26 26 0 1 0 25 9Q-8 14 4 -26',.8,1,gold)+spark(10,-6,.86)+spark(20,-18,.33);
 return at(300,198,corona+rings+(classic?'':crown())+(eye?iris:moon));
}

// A gilded compass rose behind the eclipse, with a longer east-west axis.
function crown(){
 const needles=rotate(16,i=>{
  const length=i%8===4?246:i%2?156:187;
  const tip=-length;
  return p(`M0 ${tip} L9 -122 0 -97 -9 -122Z`,1,.95,ink)+
   p(`M0 ${tip} L0 -97 -6 -123Z`,0,.82,gold)+
   p(`M2 ${tip+24} L5 -122 2 -114Z`,.6,.78)+
   c(0,-122,3.7,.85,1,ink)+c(0,-122,1.6,0,1,gold);
 });
 const lace=rotate(16,()=>p('M0 -158Q1 -112 23 -114Q45 -117 60.46 -146',.85,.8)+
   p('M0 -149Q6 -105 22 -109Q39 -112 57 -138',.75,.62)+
   g('rotate(11.25)',spark(0,-118,.53)+c(0,-134,1.3,0,1,gold)+c(0,-141,.85,0,1,gold)));
 return c(0,0,188,0,1,'url(#sunlit)')+needles+lace;
}

// Independently drawn cloud silhouettes. Short highlights break at the crests;
// long strokes follow the wind toward the gap between the two banks.
function clouds(){
 const banks=[
  ['M-6 156 C17 135 39 142 41 162 C50 154 73 163 70 185 C93 174 112 194 108 210 C142 206 143 237 166 245 C194 257 209 241 233 262 Q197 254 165 276',
   'M32 177C50 165 64 178 59 191 Q78 190 84 211 C116 202 106 237 149 252 M90 223 Q113 222 123 242'],
  ['M-9 235 C24 234 38 197 78 220 C103 232 87 253 125 247 Q143 247 153 267 C179 254 199 273 214 283 C240 301 251 278 281 300 Q252 294 231 311',
   'M42 240Q66 209 90 242 M68 235C92 244 90 268 123 259 Q142 256 145 276 C181 263 186 291 220 292'],
  ['M-6 298 Q18 309 42 277 C56 257 95 251 104 279 Q126 267 139 290 C158 313 175 277 202 312 C239 335 244 304 294 324 Q264 322 244 345',
   'M27 309C59 302 60 270 96 284 C73 263 57 289 54 286 M97 297 Q127 276 137 307 C164 313 176 296 200 321 M36 328 Q61 316 86 318'],
  ['M-5 360 C30 349 37 309 77 306 C110 303 115 337 144 328 Q173 315 193 339 Q220 352 254 340',
   'M37 357C51 325 88 309 106 337 C126 353 145 326 163 347']
 ];
 return both(side=>banks.map(([rim,fold],j)=>{
   const opacity=[.48,.64,.9,.56][j];
   const transform=side?['translate(0 55) scale(.88 .91)','translate(0 6) scale(1.18 1)','translate(0 -27) scale(.86 1.06)','translate(0 35) scale(1.2 .92)'][j]:'';
   return g(transform,p(rim+' L320 468 H-10Z',0,1,ink)+
    p(rim,1.7,opacity)+p(fold,1.1,opacity)+
    n(9,i=>g(`translate(${-i*1.15} ${3+i*2.25}) skewX(${i*.15})`,
      `<g stroke-dasharray="${9+i*3} ${3+i} ${3+i} 2">${p(i<3?rim:fold,1.12-i*.06,opacity*(.8-i*.075))}</g>`)));
 }).join(''));
}

function mountains(r){
 return n(4,j=>{
   const pts=[];
   let noise=0;
   for(let x=0;x<=600;x+=2){
    noise=noise*.83+(r()-.5)*10;
    const y=588+55*j+138*Math.sin(Math.PI*x/600)**2+30*Math.sin(x*.033+j*4)+9*Math.cos(x*.095+j)+noise;
    pts.push([x,Math.round(y)]);
   }
   const ridge='M'+pts.join('L');
   return p(ridge+'V910H0Z',.9,1,ink)+n(pts.length-1,i=>{
     const [x,y]=pts[i],slope=pts[i+1][1]-y;
     const l=10+r()*56,dx=(x<300?-1:1)*l*(.38+.28*Math.sin(x*.067+j));
     return p(`M${x} ${y}l${dx*.27} ${l*.21}l${dx*.23+3} ${l*.34}l${dx*.5} ${l*.45}`,slope<0?1.35:.7,.26+r()*.65);
   });
 });
}
function tower(x,y,k,clock,r){
 const stone=p('M-18 260V0H18V260Z',1,1,ink)+
 n(10,i=>p(`M${i*3.5-16} 1v247`,.7,.33))+
 p('M-21 0H21V5H-21ZM-21 8H21M-20 46H20V50H-20Z',1,1,ink)+
 n(5,j=>at(0,56+35*j,n(3,i=>at(-10+10*i,0,p('M-3 24V6L0 0L3 6V24Z',.85,.9,r()>.7?gold:ink)))+p('M-17 28H17',1,.72)));
 const roof=p('M-18 0L-8 -23L0 -98L8 -23L18 0Z M0 -110V0 M-5 -101H5',1.4,1,ink)+
 n(17,i=>p(`M-${i*.47} ${-90+i*4}h${i*.94}`,.9,.75))+
 n(2,i=>at(i?-17:17,0,p('M-4 4V-14L0 -39L4 -14V4Z',1,1,ink)+c(0,-40,1.6,1,1,gold)));
 const face=clock?at(0,28,c(0,0,16,1.3,1,ink)+rotate(12,()=>p('M0 -14v3'))+p('M-6 -4L0 0L4 -10',1.6)):
 n(3,i=>at(i*10-10,14,p('M-3 26V6L0 0L3 6V26Z',1,1,ink)));
 return at(x,y,stone+roof+face,k);
}
function spires(r){
 return n(3,j=>n(27,i=>{
  const x=i*24+r()*12;
  const y=602+Math.sin(x/600*Math.PI)*137+j*54+r()*42;
  return tower(x,y,.27+.13*j+r()*.25,false,r);
 }))+tower(102,619,1.22,true,r)+tower(161,693,.87,false,r)+tower(491,659,1.31,true,r)+tower(547,579,.75,false,r)+
 p('M0 774L600 741V900H0Z M0 780L600 747 M0 786L600 753',1.6,1,ink)+
 n(9,i=>at(i*69+24,786-i*3.8,n(5,j=>p(`M-${32-j*2} 100V46Q-${32-j*2} 20 0 ${j*3}Q${32-j*2} 20 ${32-j*2} 46V100`,1,.9))));
}
function pilgrim(seer){
 const coat=p('M-7 -83Q-14 -82 -17 -77C-23 -52 -40 -45 -65 -38Q-48 -36 -40 -40Q-54 -28 -72 -24Q-54 -17 -32 -23L-42 -15Q-17 -13 -10 -23L-5 -5L-10 0H0L4 -28L9 -3L18 -3L14 -8L12 -21L21 -22L15 -60L23 -55L39 -61L38 -66L25 -64L14 -79L5 -83Z',1.35,1,ink)+
 n(9,i=>p(`M-10 -${76-i*2}Q${-16+i*3} -35 ${-57+i*8} -${24+i%3*3}`,.85,.62))+
 p('M-7 -83Q-16 -101 -3 -103Q9 -107 9 -94L6 -90L5 -83Z',1,1,ink)+
 (seer?p('M-12 -97L-14 -117H10L8 -97Z M-20 -97H17 M-11 -101H8',2,1,ink):'');
 return at(302,810,coat+p('M37 -63V-54L32 -49V-37H43V-49L37 -54',1.4,1,ink)+spark(37,-44,.65)+at(37,-44,rotate(16,()=>p('M0 -10v-7',.9,.92))));
}

function frame(){
 const leaf=p('M0 0Q-15 -11 0 -34Q14 -10 0 0Z M0 0V-29',1,1,ink)+
 n(6,i=>p(`M-5 -${5+i*3}l5 -4 5 4`,.7,.76));
 const ornament=p('M30 227Q27 41 214 30Q126 34 100 66C79 94 130 110 133 78C135 54 104 62 112 77Q116 84 122 76M31 33L101 102',1.5)+
 n(10,i=>g(`translate(${35+i*8} ${154-i*10}) rotate(${5+i*6})`,at(0,0,leaf,.67)))+
 n(9,i=>at(154+10*i,31,c(0,0,1.5,0,1,gold)))+
 at(61,61,c(0,0,26,1.5,1,ink)+rotate(16,()=>p('M0 -24L4 -17L0 -14L-4 -17Z',.7))+c(0,0,14)+spark(0,0,1.08));
 const corner=ornament+g('matrix(0 1 1 0 0 0)',ornament);
 const rail=p('M27 193V727M35 330V590 M27 380Q60 460 27 540',1.1)+
 n(14,i=>at(35,337+18*i,g('rotate(32)',at(0,0,leaf,.44))))+at(43,460,c(0,0,14,1.3,1,ink)+spark(0,0,1));
 return n(4,i=>`<rect x="${9+4*i}" y="${9+4*i}" width="${582-8*i}" height="${902-8*i}" rx="14" stroke-width="${i===0||i===3?1.9:.65}"/>`)+
 both(()=>rail+corner+g('translate(0 920) scale(1 -1)',corner));
}

export function etching(seer,classic=false){
 let seed=seer?879:491;
 const r=()=> (seed=seed*16807%2147483647)/2147483647;
 const stars=n(420,()=>{const x=28+r()*544,y=26+r()*665;return r()<.09?spark(x,y,r()*.53+.12):c(x,y,r()*1.05+.3,0,r()*.85+.15,gold)});
 const heavens=stars+dial(seer,r,classic);
 // Advance the same seed for the terrain in both proofs.
 const previous=previousClouds(r);
 const sky=heavens+(classic?previous:clouds());
 const haze=n(98,i=>p(`M${96+r()*120} ${619+i*2}h${200+r()*115}`,1.3,.18+.57*Math.sin(i*Math.PI/98)));
 const view=haze+(seer?spires(r):mountains(r));
 const ledge=p('M71 870L158 838L222 826L248 809L311 803L372 817L407 842L498 876Z',1,1,ink)+
 n(32,i=>p(`M${221+r()*145} ${818+r()*10}l-8 10`,1,.55));
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="2760" viewBox="0 0 600 920">
 <defs><clipPath id="page"><path d="M27 196Q27 27 200 27H400Q573 27 573 196V725Q573 879 420 879H180Q27 879 27 725Z"/></clipPath>
 <radialGradient id="sunlit"><stop offset=".35" stop-color="${gold}" stop-opacity=".58"/><stop offset=".55" stop-color="${gold}" stop-opacity=".13"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></radialGradient>
 <radialGradient id="veil"><stop offset=".57" stop-color="${ink}"/><stop offset=".79" stop-color="${ink}" stop-opacity=".92"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></radialGradient></defs>
 <rect width="600" height="920" fill="${ink}"/>
 <g fill="none" stroke="${gold}" stroke-linejoin="round">
 <g clip-path="url(#page)">${sky+view}
 <ellipse cx="300" cy="477" rx="285" ry="213" fill="url(#veil)" stroke="none"/>
 ${ledge+pilgrim(seer)}
 ${classic?'':at(300,325,p('M0 -25V28M-36 -4Q0 -1 0 22Q0 -1 36 -4',.95,.78)+c(0,0,6,1,1,ink)+spark(0,0,.44)+spark(0,28,.52))}</g>
 ${frame()}
 ${at(300,47,c(0,0,19,1.2,1,ink)+c(0,0,16,.75))}
 ${p('M114 859L153 831H447L486 859L447 887H153Z',1.6,1,ink)+p('M127 859L156 837H444L473 859L444 881H156Z',.85)+spark(163,859,.78)+spark(437,859,.78)}
 <g stroke="none" fill="${gold}" font-family="Georgia,serif" text-anchor="middle"><text x="303" y="867" font-size="23" letter-spacing="6">${seer?'THE SEER':'THE FOOL'}</text><text x="300" y="53" font-size="18">${seer?'IX':'0'}</text></g></g></svg>`.replace(/(\.\d{2})\d+/g,'$1');
}

function previousClouds(r){
 return both(side=>n(4,j=>{
   const row=196+j*43+side*16;
   let line='',x=0;
   while(x<285){
    const width=11+r()*46,h=width*(.42+r()*.62);
    const rise=width*(.9-x/330)+(r()-.5)*21;
    line+=`c${-h*.16} -${h} ${width*.86} ${rise-h} ${width} ${rise} `;
    x+=width;
   }
   const shape='M0 0'+line;
   return at(0,row,p(shape+'L300 278H0Z',0,1,ink)+
    n(25,i=>g(`translate(${-i*.84} ${i*2.24}) scale(${1+i*.004} ${1-i*.008})`,p(shape,1.3-i*.033,.86-i*.032))));
 }));
}
