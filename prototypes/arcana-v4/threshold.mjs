// Foreground relief, in the same 600 x 920 coordinates as the landscape.
const n=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const path=(d,fill='none',w=.8,o=1)=>`<path d="${d}" fill="${fill}" stroke-width="${w}" opacity="${o}"/>`;
const mirrored=s=>s+`<g transform="translate(600 0) scale(-1 1)">${s}</g>`;
const ink='#080808';
export const finishes=`
<linearGradient id="stone"><stop stop-color="#0a0a0a"/><stop offset=".53" stop-color="#353535"/><stop offset=".57" stop-color="#0b0b0b"/><stop offset="1" stop-color="#8a8a8a"/></linearGradient>
<linearGradient id="landing" x2="0" y2="1"><stop stop-color="#c7c7c7"/><stop offset=".15" stop-color="#565656"/><stop offset="1" stop-color="#080808"/></linearGradient>
<radialGradient id="lamp"><stop stop-color="white"/><stop offset=".16" stop-color="#eee" stop-opacity=".8"/><stop offset="1" stop-color="#ccc" stop-opacity="0"/></radialGradient>
<radialGradient id="beyond"><stop stop-color="white"/><stop offset=".56" stop-color="#fff" stop-opacity=".48"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;

function portal(){
 const rib=(x,y)=>`M${300-x} 770V697Q${300-x} ${y+40} 300 ${y}Q${300+x} ${y+40} ${300+x} 697V770`;
 const vault=path('M211 768V683Q211 650 300 598Q389 650 389 683V768H358V698Q358 662 300 625Q242 662 242 698V768Z',ink,1.45)+
  n(9,i=>path(rib(59+i*3.2,625-i*3.3),'none',i%4===0?1.7:.65,i%3===0?.84:.46))+
  mirrored(n(12,i=>{
    const t=i/12;
    return path(`M${299-57*(2*t-t*t)} ${625+74*t}L${299-88*(2*t-t*t)} ${600+85*t}`,'none',.72,.55);
  }));
 const pillar=path('M180 778V754H185V680L190 676V625L194 637L202 621L207 601L212 621L221 637L226 615V672L237 682V745H244V778Z','url(#stone)',1.1)+
  path('M184 672H234L240 682H180Z M182 747H237L244 758H175Z',ink,1)+
  n(6,i=>path(`M${187+i*8} 686v57h-5v-55Z`,'url(#stone)',.55,.85))+
  n(3,i=>path(`M${194+i*10} 669v-21l3 -14 3 14v21Z`,ink,.85))+
  path('M207 606V632 M201 625H213 M183 746H236 M180 687H238 M176 761H242')+
  n(5,i=>path(`M${206-i*.54} ${611+i*3}h${2+i}`,'none',.54,.65));
 const wings=mirrored(n(3,i=>{
   const x=175-i*58,y=688-i*20;
   return path(`M${x} 809V${y}l-56 -22V810h9V${y+38}q0 -28 15 -38q23 17 23 44V810Z`,ink,.8,.63)+
     path(`M${x-59} ${y-20}l5 -55 5 58Z`,ink,.7,.7);
 }));
 const steps=path('M202 765H398L530 852H70Z','url(#landing)',0)+
  n(23,i=>{const t=i/23,w=98+130*t*t;return path(`M${300-w} ${766+86*t*t}h${2*w}`,'none',.6+t*1.8,.98-t*.75)})+
  mirrored(path('M200 765L46 832H87L215 765Z','url(#stone)',.8)+
  n(5,i=>{const k=i*i;return path(`M${198-k*8} ${765+k*3.6}v-${11+k*1.25}h${5+k*.53}v${11+k*1.25}Z`,'url(#stone)',.76)}));
 return wings+vault+mirrored(pillar)+steps;
}

export function traveler(seer){
 // Back-lit silhouette, coat tails blowing left.
 return `<g transform="translate(300 766)" stroke-linejoin="round">`+
 path('M-6 -23L-5 -12L-7 -3L-10 -1V0H-3L1 -16L4 -1H11L8 -4L7 -12L6 -25Z',ink,.62)+
 path('M-5 -52Q-10 -62 -3 -65Q4 -68 6 -61L5 -53L9 -51Q13 -50 13 -45L17 -38L25 -42L28 -39L17 -32L10 -37Q10 -27 15 -14L6 -14L2 -19L1 -14L-12 -13Q-22 -20 -36 -14Q-31 -19 -26 -20Q-36 -20 -42 -17Q-35 -26 -24 -27Q-16 -29 -13 -44Q-12 -50 -5 -52Z',ink,.93)+
 path('M-10 -46Q-13 -28 -32 -24 M-6 -42Q-8 -22 -27 -21 M-9 -50Q2 -43 8 -50 M6 -34L11 -16 M-2 -34Q-4 -20 -11 -17 M1 -48L-4 -38 M-4 -58L-1 -62L4 -60','none',.72,.55)+
 (seer?path('M-7 -61L-9 -73H7L6 -61Z M-12 -60H12',ink,1):'')+
 '<circle cx="27" cy="-29" r="21" fill="url(#lamp)" stroke="none"/>'+
 path('M27 -40V-37L23 -33L24 -25H30L31 -33L27 -37 M23 -33H31',ink,.9)+
 path('M25 -32H29V-26H25Z','white',1.2)+'</g>';
}
export function relief(seer,city){
 return '<ellipse cx="300" cy="729" rx="91" ry="110" stroke="none" fill="url(#beyond)"/>'+
 (seer?'<g opacity=".88">'+city+'</g>':portal())+
 path('M295 766L286 797L283 803L299 799L304 803L306 766Z',ink,0,.45)+traveler(seer);
}
