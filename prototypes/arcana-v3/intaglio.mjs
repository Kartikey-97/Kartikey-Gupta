import {portals} from "./scenery.mjs";


// Each bank has its own erosion, rolling surface and horizon shadow.
export function sky({mist,noise,fade,sat},moon){
 const W=1200,H=880,field=new Float32Array(W*H),ink=field.slice();
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=i/2-300,y=j/2-189,r=Math.hypot(x,y),a=Math.atan2(y,x);
  const u=Math.cos(a),v=Math.sin(a),d=r-71;
  const f=mist(x/23,y/23),stream=mist(12*u+r*.013,12*v,6);
  const flare=Math.exp(-((u+.55)**2+(v+.84)**2)*44);
  let l=.048+.07*f+.04*mist(x/70,y/70)+
    (.29+.35*stream)*Math.exp(-Math.abs(d)/65)+
    (.56+.5*f+.32*stream-.2*u)*Math.exp(-Math.abs(d)/9);
  if(d<0)l=.038+.042*f+.13*Math.exp(d/6);
  l+=(.73+.64*flare+.35*stream)*Math.exp(-Math.abs(d)/1.7)+flare*Math.exp(-Math.abs(d)/15);
  if(moon){
   const limb=Math.hypot(x-27,y+19)-70;
   if(d<0)l=.92+.22*f-.24*Math.abs(mist(x/7,y/7));
   if(limb<0)l=.044+.06*f+.14*Math.exp(limb/4);
   l+=.24*Math.exp(-Math.abs(limb)/1.6)*fade(9,-2,d);
  }
  ink[j*W+i]=l;
 }
 // Accumulate premultiplied cloud ink independently of the fixed sky.
 const veil=field.slice(),coverage=field.slice();
 for(let k=0;k<4;k++){
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=i/2,y=j/2,t=x+527*k+(moon?184:0);
   const edge=267+39*k-Math.abs(x-300)*(.47+.03*k)+22*Math.sin(x/86+k*3);
   const warp=mist(t/76,y/60,4);
   const a=(t+warp*15)/23,b=(y+warp*11)/18;
   let folds=0;
   for(let s=1;s<45;s*=2.12)
    folds+=(.24-Math.abs(noise(a*s,b*s+31)))*38/s**.78;
   field[j*W+i]=(y-edge)+warp*54+folds+mist(t/7,y/7,4)*5;
  }
  for(let j=42;j<H;j++)for(let i=24;i<W-24;i++){
   const p=j*W+i,h=field[p];
   if(h<-5)continue;
   const dx=Math.round((600-i)/74);
   const near=field[p-3*W+Math.round(dx*.38)],far=field[p-9*W+dx];
   const slope=(h-near)*.16+(h-far)*.047;
   const occlusion=fade(-12,7,h-field[p-21*W+dx*2]);
   const rim=Math.exp(-Math.abs(h)/3);
   const light=(.21+.52*sat(slope)+.52*rim)*(.46+.54*occlusion);
   const tone=(.055+light*Math.exp(-Math.max(0,h)/32))*(1-.115*k);
   const alpha=fade(-5,1,h);
   veil[p]+=alpha*(tone-veil[p]);
   coverage[p]+=alpha*(1-coverage[p]);
  }
 }
 return {ink,veil,coverage,width:W,height:H};
}

const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const gray=v=>'rgb('+Array(3).fill(Math.round(v)).join(',')+')';
const path=(d,v,w=0,s=195)=>`<path d="${d}" fill="${typeof v==='number'?gray(v):v}" stroke="${gray(s)}" stroke-width="${w}"/>`;
const group=(t,body)=>`<g transform="${t}">${body}</g>`;
const line=(d,v,w=.65)=>path(d,'none',w,v);
const box=(x,y,w,h,v)=>path(`M${x} ${y}h${w}v${h}h-${w}Z`,v);
// Two different ridgelines, both lit from the pass.
export function mountains({mist,fade,sat}){
 const west=[[117,508,1.25],[76,423,1.78],[33,567,1.06]];
 const east=[[125,536,1.45],[49,392,1.63],[91,499,1.42],[24,588,.89]];
 return (x,y,base)=>{
  const ridges=x<300?west:east;
  x=Math.min(x,600-x);
  if(x>256||y<375||y>831)return base;
  let tone=base;
  for(const [peak,top,slope] of ridges){
   const dx=x-peak;
   const edge=top+Math.abs(dx)*slope+mist(x/31,peak)*32+mist(x/5,top)*6;
   const h=y-edge;
   const depth=y-top;
   const haze=fade(256,164,x)*fade(831,756,y);
   if(h<0){
    tone+=haze*.38*Math.exp(h/23);
    continue;
   }
   // Striations fan out from each summit. A broken crest divides sun and shade.
   const u=dx/(1+depth/128);
   const seam=dx+.12*depth+mist(y/20,peak)*12;
   const cuts=mist(u/5+mist(x/25,y/35)*.5,y/65);
   const stone=mist(x/6,y/12);
   const lit=fade(-6,6,seam+cuts*14);
   const snow=sat(.71-depth/170+cuts*.65+stone*.26);
   const rock=.075+(.19+snow*.57+cuts*.34)*lit+cuts*.13+stone*.12+.44*Math.exp(-h/3);
   tone+=haze*(rock+.2*fade(80,220,depth)-tone);
  }
  return tone;
 };
}

function forest(rng,east=false){
 // Successively darker, larger firs on three overlapping slopes.
 return many(3,k=>{
  const ground=x=>east
   ? 600+k*55+x*(.73-k*.12)+Math.sin(x/29+k+2)*17
   : 643+k*50+x*(.58-k*.12)+Math.sin(x/24+k)*12;
  const shade=[64,35,14][k];
  const hill=path('M0 880'+many(51,i=>'L'+i*5+' '+ground(i*5))+'V880Z',shade);
  return hill+many(58,i=>{
   const x=i*4.25,h=(12+rng()*37)*(1+k*.65)*(1-x/300);
   const tree='M0 0'+many(2,j=>many(18,n=>{
    const t=(j?18-n:n+1)/18;
    const w=(j?1:-1)*t*(.07+rng()*.15);
    return 'L'+w+' '+t+'L'+w*.35+' '+(t-.045);
   }))+'Z';
   return group('translate('+x+' '+(ground(x)-h*.88)+') scale('+h+')',path(tree,shade+rng()*12));
  });
 });
}

export function citadel(seer,rng,water){
 const masonry=many(14,j=>many(6,i=>{
   const x=i*12-(j%2)*6,y=j*5,v=56+rng()*108;
   return box(x,y,11.3,4.45,v)+line(`M${x} ${y+4}v-4h${5+rng()*6}`,v+78,.76);
 }));
 const rose=group('translate(16 24)',path('M-14 0A14 14 0 1 1 14 0A14 14 0 1 1 -14 0',8,1.6,126)+
   many(12,i=>group('rotate('+i*30+')',path('M0 -2Q-5 -8 0 -12Q5 -8 0 -2Z',36,.68,143)))+
   '<circle r="3" fill="#bbb" stroke="#444"/>');
 const defs=`<defs><pattern id="blocks" width="60" height="70" patternUnits="userSpaceOnUse">${masonry}</pattern></defs>`;
 function tower(x,y,s,dir,roof){
  const lancet=path('M0 27V9Q0 4 4 0Q8 4 8 9V27Z',9,1,155)+
    line('M2 25V9L4 4L6 9V25M4 11V27',66)+box(5,14,1.6,9,rng()>.6?'#d18b47':65);
  const crown=path('M-2 1L16 -78L22 0Z',30,.9,115)+path('M16 -78L34 0H22Z',113,.85,188)+
   many(14,i=>line(`M${16-i*1.22} ${-78+i*5.6}h${i*2.4}`,72,.7))+
   line('M16 -89V-72M13 -83H19',209,1);
  const buttress=path('M-6 331V207L-4 198V92L-2 85V0H3V89L5 94V200L8 210V331Z','url(#blocks)',.6,22)+
    path('M-6 331V207L-4 198V92L-2 85V0H1V331Z',13)+
    many(4,i=>box(-4,38+i*52,9,2,89))+
    path('M-3 0L0 -32L3 0Z',20,.55,128);
  const pier=box(0,0,32,338,'url(#blocks)')+box(32,0,13,338,'url(#blocks)')+
    '<g opacity=".56">'+box(0,0,32,338,4)+'</g>'+
    many(6,j=>group('translate(0 '+j*52+')',
      (j===0&&s>1?rose:j%3===2?
        group('translate(11 6) scale(1.2)',lancet):
        many(3,i=>group('translate('+(2+10*i)+' 10)',lancet)))+
      group('translate(35 10) scale(.75 1)',lancet)+
      box(-2,0,49,6,9)+box(-2,0,49,1.5,170)+box(-1,3,47,1,84)+
      many(11,i=>box(1+i*4,39,2,8,18))))+
    many(3,i=>group('translate('+[0,29,43][i]+' 0)',
      buttress));
  return group(`translate(${x} ${y}) scale(${dir*s} ${s})`,(roof?crown:'')+pier);
 }
 const bastion=path('M0 0H62V315H0Z','url(#blocks)')+
  path('M0 0H22V315H0Z',17)+many(3,i=>group('translate('+(25+i*12)+' 19)',
   path('M0 86V12L4 0L8 12V86Z',10,.8,169)+line('M4 16V86',63)))+
  many(5,i=>box(1+i*13,-7,9,8,'url(#blocks)'))+box(-3,0,68,7,14)+box(-3,0,68,2,168)+
  many(4,i=>group('translate('+(20+i*14)+' 128)',path('M0 0L4 -22L9 0V120H0Z',21,1,97)));
 let city=defs+'<ellipse cx="300" cy="730" rx="180" ry="130" fill="url(#beyond)" stroke="none"/>';
 if(!seer){
  city+=forest(rng)+group('translate(600 0) scale(-1 1)',forest(rng,true));
 }else for(const dir of [-1,1]){
  const left=dir===1,base=left?0:600;
  city+='<g opacity=".42">'+many(10,i=>tower(base+dir*(35+i*20),530+i*19+rng()*65,.36+rng()*.32,dir,true))+'</g>';
  city+=tower(base+dir*110,595+rng()*32,.89,dir,true)+tower(base+dir*65,535+rng()*38,1.18,dir,true);
  // Openings cut through the viaduct. Recessed archivolts follow the stones.
  const arch='M0 870V729Q0 675 39 646Q78 675 78 729V870';
  city+=group(`translate(${base} 0) scale(${dir} 1)`,
    path('M0 586L229 700V842H0Z',18)+
    many(3,i=>group(`translate(${i*74} ${i*116}) scale(${1-i*.15} ${1-i*.14})`,
     path(arch,7,10,62)+line(arch,148,1.5)+
     many(16,j=>group(`rotate(${(j-8)*6} 39 720)`,line('M39 646V637',110,1)))))+
    line('M0 586L229 700M0 592L229 705',136,2));
  city+=tower(base+dir*15,left?551:495,left?1.34:1.52,dir,true)+
    group('translate('+(base+dir*41)+' '+(left?657:598)+') scale('+dir+' 1)',bastion)+
    tower(base+dir*100,left?610:685,left?1.22:.86,dir,left)+
    tower(base+dir*166,left?708:659,left?.62:.79,dir,true);
 }
 city+=seer?portals()+causeway(rng):water+outcrop(rng);
 return city+'<g opacity=".76">'+path('M287 766L246 840H321L314 766Z',9)+'</g>';
}

// A vaulted inner border. Each corner is cut from the same die.
export function frame(seer){
 const arch=path('M22 208V22H232C108 29 28 104 22 208Z',14,.85,136)+
   line('M23 201C38 91 106 33 225 23M28 170Q61 53 191 28',212,1.1)+
   line('M31 128Q62 59 128 31M37 110Q61 63 110 37',102,.72);
 const rays=many(27,i=>{
   const a=(i-13)*.047,r=48+17*Math.cos(2*a);
   return line(`M${25+r*Math.cos(.785+a)} ${25+r*Math.sin(.785+a)}l${(i%3?5:10)*Math.cos(.785+a)} ${(i%3?5:10)*Math.sin(.785+a)}`,i%3?104:184,.62);
 });
 const star=group('translate(51 51)',
   '<circle r="19" stroke="#a8a8a8" stroke-width=".7"/>'+
   many(8,i=>group('rotate('+i*45+') scale('+(i%2?.52:1)+')',
    path('M0 -27L3 -4L0 0L-3 -4Z',91,.6,196)+path('M0 -27V0L-3 -4Z',234)))+
   '<circle r="2.6" fill="#111" stroke="#eee"/>');
 const filigree=path('M71 40Q91 24 148 29Q108 30 71 40Z',121)+
   line('M69 48Q95 28 164 26M87 32L97 28H122',180,.8)+
   many(7,i=>path(`M${81+9*i} ${44-i*2}l6 -4l-1 2Z`,183));
 const corner=arch+rays+filigree+group('matrix(0 1 1 0 0 0)',filigree)+star;
 const corners=many(4,i=>group(`translate(${i%2?600:0} ${i>1?920:0}) scale(${i%2?-1:1} ${i>1?-1:1})`,corner));
 const rules=[9,14,22].map((v,i)=>`<rect x="${v}" y="${v}" width="${600-v*2}" height="${920-v*2}" rx="${16-i*5}" stroke="${gray([128,214,163][i])}" stroke-width="${i===1?1.6:.84}"/>`).join('');
 const edge=many(2,i=>group(`translate(${i?600:0} 460) scale(${i?-1:1} 1)`,
   many(2,j=>group('scale(1 '+(j?-1:1)+')',
     path('M18 1L25 42L18 191L11 42Z',17,.75,162)+
     path('M18 12L20 42L18 100L16 42Z',169)+
     many(9,k=>line(`M16 ${207+k*6}h4`,122,.85))))));
 const crest=path('M249 22Q275 22 281 36Q300 69 319 36Q325 22 351 22Z',13,1,183)+
   line('M272 23Q300 70 328 23',114,.75);
 return rules+corners+edge+crest+
   '<text x="300" y="40" text-anchor="middle" font-family="Georgia,serif" fill="white" stroke="none" font-size="15">'+(seer?'IX':'0')+'</text>';
}

// Back view, head turned towards the light. Measurements are relative to the heels.
export function traveler(seer){
 const boots=path('M-7 -27L-8 -16L-7 -14L-8 -12L-9 -4L-12 -2Q-13 0 -11 0H-5L-4 -4L-2 -13L0 -22L3 -13L4 -11L4 -3L3 -1L4 0H12Q13 -1 11 -2L8 -4L8 -11L7 -13L8 -15L7 -27Z',9,.4,135)+
   line('M-8 -13L-3 -12M-7 -11L-6 -6L-5 -10M-9 -4L-6 -3M-12 -1H-6M4 -12L8 -13M7 -11L7 -5L5 -4M6 -2L9 -3M5 -1H11',107,.55);
 const hair=path('M-3 -54L-4 -58L-6 -59L-4 -60Q-7 -60 -8 -63L-5 -62L-6 -65L-3 -64Q-3 -67 1 -66Q6 -66 5 -62L4 -61L5 -59H4L3 -57L3 -54Z',9,.35,127)+
   line('M-6 -63Q-3 -62 0 -65L3 -65M-4 -61Q0 -64 4 -63M3 -61L2 -58M-4 -59L-2 -57',112,.46);
 const hat=seer?group('rotate(4 0 -61)',
   path('M-6 -62L-7 -72Q0 -74 6 -72L5 -62Q11 -63 11 -62Q4 -59 -10 -61L-11 -62Z',8,.5,164)+
   path('M1 -72H5L4 -64H3Z',63)+line('M-6 -64Q0 -63 5 -64M-7 -62H7',156,.55)):'';
 const arm=path('M6 -52Q11 -51 12 -47L15 -40L16 -39L22 -42L24 -38L16 -33Q13 -32 11 -36L7 -40Z',11,.46,169)+
   path('M22 -42L25 -43L28 -42L28 -40L26 -39L24 -40L23 -38Z',34,.45,188)+
   path('M10 -48L15 -38L11 -41L14 -36L10 -39Z',78)+
   line('M12 -37L15 -34L19 -37M17 -38L21 -41M21 -41L23 -37M24 -42L26 -41L27 -40',142,.54);
 const coat=path('M-8 -49L7 -52L9 -33L13 -17L5 -15L1 -22L1 -16L-10 -14L-14 -23Z',12,.48,157)+
   path('M4 -37Q7 -23 10 -18L6 -17L3 -26Z',61)+
   line('M8 -33L11 -20L10 -18M4 -25L7 -17M-9 -16L-1 -18',125,.56);
 const mantle=path('M-4 -55Q-9 -54 -12 -49C-20 -38 -27 -48 -39 -38Q-46 -33 -51 -35Q-49 -31 -41 -32C-45 -28 -42 -24 -49 -22Q-40 -21 -36 -25C-33 -19 -40 -15 -43 -15Q-34 -11 -26 -18Q-23 -16 -26 -12C-14 -12 -7 -20 0 -19L-1 -24Q9 -37 9 -51L3 -55Z',10,.43,166)+
   path('M-47 -33C-33 -35 -32 -45 -15 -42Q-30 -39 -33 -35L-29 -39Q-37 -33 -47 -33M-41 -24C-35 -36 -23 -27 -13 -38Q-22 -25 -33 -28L-29 -30Q-38 -29 -41 -24M-40 -15C-24 -17 -26 -29 -8 -32Q-17 -29 -22 -22L-18 -26Q-28 -14 -40 -15',57)+
   path('M-22 -13C-17 -19 -9 -19 -3 -31L-7 -27Q-2 -37 6 -43Q3 -34 -6 -24L-4 -25Q-9 -19 -22 -13',41)+
   line('M-40 -33Q-29 -41 -19 -41M-34 -27Q-24 -31 -19 -30M-32 -18Q-23 -20 -18 -27M-18 -16Q-5 -21 -3 -29M-4 -39Q-1 -44 6 -47M5 -39L1 -30',118,.46)+
   many(12,i=>line(`M${-36+i*2} ${-36-i*.48}q4 -3 8 -3`,64+i*3,.32))+
   many(10,i=>line(`M${-24+i*2} ${-13-i*.81}l4 -3`,106,.32));
 const collar=path('M-4 -57Q1 -55 5 -57L7 -53L10 -51Q6 -42 -7 -44L-15 -47L-10 -52L-6 -53Z',17,.5,138)+
   path('M-9 -51Q-4 -47 7 -52Q2 -46 -6 -48Z',70)+
   line('M-6 -55Q-2 -52 5 -55M-13 -48Q-2 -42 6 -49M8 -51L6 -48',144,.53);
 const lantern=group('translate(27 -29)',
   '<circle r="18" fill="url(#lamp)" stroke="none"/>'+
   line('M0 -11Q-3 -10 -2 -7M0 -11Q3 -10 2 -7',43,.8)+
   path('M-2 -7H2L4 -4L3 -3L2 4L4 5L1 6L0 7L-1 6L-4 5L-2 4L-3 -3L-4 -4Z',12,.5,135)+
   path('M-2 -3H2L1.4 3H-1.4Z',252)+line('M-3 -4H3M-2 4H2M0 -3V3',129,.5));
 return boots+hair+hat+coat+arm+mantle+collar+lantern;
}

function causeway(rng){
 let city='';
 // Foreshortened flagstones and a broken edge to the causeway.
 city+=path('M244 766H356L534 858H66Z',11);
 let prev=766;
 for(let j=1;j<=10;j++){
   const y=766+.72*j*j,w=56+1.9*(prev-766),next=56+1.9*(y-766);
   for(let i=-4;i<4;i++){
    const off=j%2?.5:0,a=(i+(i===-4?0:off))/4,b=(i+1+(i===3?0:off))/4,v=(195-j*17)*(.58+rng()*.42);
    city+=path(`M${300+w*a} ${prev}L${300+w*b} ${prev}L${300+next*b} ${y}L${300+next*a} ${y}Z`,v,.65,12);
   }
   city+=line(`M${300-next} ${y}h${next*2}`,212-j*15,.85);
   prev=y;
 }
 return city;
}

function outcrop(rng){
 const edge=[ [75,836],[138,808],[153,797],[191,794],[214,778],[233,776],[251,765],[277,762],[304,765],[339,760],[356,769],[360,785],[391,788],[406,805],[462,826] ];
 let cliff=path('M75 864L'+edge.map(v=>v.join(' ')).join('L')+'V864Z',10,.85,145);
 for(let j=1;j<edge.length;j++){
  const [x,y]=edge[j-1],[u,v]=edge[j];
  const depth=8+rng()*26;
  const ridge='M'+x+' '+y+'L'+u+' '+v;
  cliff+=path(ridge+'l-8 '+depth+'L'+x+' '+(y+depth*.53)+'Z',20+rng()*47)+line(ridge,181,1);
  for(let k=0;k<32;k++){
   const t=rng(),h=rng()**2;
   cliff+=line('M'+(x+(u-x)*t-h*7)+' '+(y+(v-y)*t+h*depth)+'l'+(-rng()*9)+' '+(rng()*5),25+(1-h)*rng()*132,.4+rng()*.7);
  }
 }
 return cliff;
}
