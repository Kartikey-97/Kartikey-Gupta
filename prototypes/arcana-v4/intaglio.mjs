import {portals, solar, eclipse, belfry} from "./scenery.mjs";


// Thin ribbons of chimney smoke and river fog cross the city at different heights.
// Keep the crescent on the stationary plate so smoke can pass in front of it.
function nightSky({mist,fade,sat}){
 const width=1200,height=880,ink=new Float32Array(width*height);
 const veil=ink.slice(),coverage=ink.slice();
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const p=j*width+i,x=i/2,y=j/2,dx=x-eclipse.x,dy=y-eclipse.y;
  const r=Math.hypot(dx,dy),edge=r-eclipse.radius;
  const limb=Math.hypot(dx-11,dy+7)-eclipse.radius;
  const air=mist(x/96,y/73),grain=mist(x/10,y/10,4);
  // A narrow exposed crescent. The outer corona follows the sun, while
  // the much thinner silver rim traces the occulting disk.
  const turbulence=mist(x/29,y/27)+.38*grain;
  const heat=1-.35*dx/Math.max(1,r)+.38*turbulence;
  let tone=.036+.08*air+heat*(.29*Math.exp(-Math.abs(edge)/52)+
    .53*Math.exp(-Math.abs(edge)/9));
  if(edge<0)tone=.95+.15*turbulence;
  if(limb<0)tone=.04+.032*grain+.025*air+.11*Math.exp(limb/5);
  tone+=(.58+.24*turbulence)*Math.exp(-Math.abs(limb)/1.3);
  ink[p]=tone+(.23+.18*air)*fade(415,260,y)*fade(185,310,y);
  const roll=mist(x/119,y/24,5),wisp=mist(x/41,y/6,4);
  const h=y+roll*23+wisp*5+grain*2;
  const silk=Math.exp(-Math.abs(h-219+12*Math.sin(x/90))/9);
  const smoke=Math.exp(-Math.abs(h-238-23*Math.sin(x/85))/23);
  const fog=fade(266,320,h)*fade(385,320,h);
  const alpha=sat(silk*.56+smoke*.86+fog*.93);
  coverage[p]=alpha;
  veil[p]=alpha*sat(.23+.17*roll+.16*wisp+.11*grain+
    .31*Math.exp(-Math.abs(dx)/120)+.16*silk-.12*fog);
 }
 return {width,height,ink,coverage,veil};
}

// Each bank has its own erosion, rolling surface and horizon shadow.
export function sky({mist,noise,fade,sat},moon){
 if(moon)return nightSky({mist,fade,sat});
 const {x:cx,y:cy}=solar;
 const W=1200,H=880,field=new Float32Array(W*H),ink=field.slice();
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=i/2-cx,y=j/2-cy,r=Math.hypot(x,y),d=r-solar.radius;
  const f=mist(x/23,y/23),haze=mist(x/65,y/50);
  const limbLight=.72-.28*x/Math.max(1,r)+.33*f;
  let l=.04+.052*f+.06*haze+
    (.29+.2*haze)*Math.exp(-Math.abs(d)/69)+
    limbLight*Math.exp(-Math.abs(d)/10);
  if(d<0)l=.034+.036*f+.13*Math.exp(d/6);
  l+=.84*limbLight*Math.exp(-Math.abs(d)/1.65);

  ink[j*W+i]=l;
 }
 // Accumulate premultiplied cloud ink independently of the fixed sky.
 const veil=field.slice(),coverage=field.slice();
 for(let k=0;k<4;k++){
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=i/2,y=j/2,t=x+527*k;
   const edge=89+.42*x+45*k+26*Math.sin(x/74+k*2);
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
   const dx=Math.round((cx*2-i)/74);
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
 const west=[[171,494,1.32],[88,358,1.66],[33,565,1.02]];
 const east=[[178,582,.46],[114,546,.69],[19,484,1.04]];
 return (x,y,base)=>{
  const ridges=x<300?west:east;
  x=Math.min(x,600-x);
  if(x>256||y<280||y>831)return base;
  let tone=base;
  for(const [peak,top,slope] of ridges){
   const dx=x-peak;
   const edge=top+Math.abs(dx)*slope+mist(x/31,peak)*32+mist(x/5,top)*6;
   const h=y-edge;
   const depth=y-top;
   const haze=fade(280,340,y)*fade(256,164,x)*fade(831,756,y);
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

// Staggered courses, with the moonlit facet on the left of the printed
// tower (the tower's local x axis points left).
function spire(){
 const courses=29;
 const tiles=many(courses,row=>{
  const v=(row+1)/courses,u=row/courses;
  return many(2,side=>{
   const start=side?6:-18,end=side?18:6;
   const count=Math.ceil((end-start)*v/3.2);
   const project=(t,h)=>(16+(start+(end-start)*t)*h)+' '+(-78+78*h);
   return many(count+1,i=>{
    const a=Math.max(0,(i-.5*(row%2))/count);
    const b=Math.min(1,(i+1-.5*(row%2))/count);
    if(a>=b)return '';
    const chip=Math.sin(row*49+i*37+side*5);
    const d='M'+project(a,u)+'L'+project(b,u)+'L'+project(b,v)+'L'+
      project((a+b)/2,v+.004*chip)+'L'+project(a,v)+'Z';
    return path(d,(side?95:36)+chip*(side?33:15),.22,16)+
      line('M'+project(a,v)+'L'+project(b,v),side?148+chip*34:67+chip*26,.32);
   });
  });
 });
 return tiles+line('M-2 0L16 -78L34 0M16 -78L22 0',133,.65)+
   path('M15 -76L16 -88L17 -76Z',175);
}

export function citadel(seer,rng,water,recordTower){
 const masonry=many(14,j=>many(6,i=>{
   const x=i*12-(j%2)*6,y=j*5,v=56+rng()*108;
   return box(x,y,11.3,4.45,v)+line(`M${x} ${y+4}v-4h${5+rng()*6}`,v+78,.76);
 }));
 const rose=group('translate(16 24)',path('M-14 0A14 14 0 1 1 14 0A14 14 0 1 1 -14 0',8,1.6,126)+
   many(12,i=>group('rotate('+i*30+')',path('M0 -2Q-5 -8 0 -12Q5 -8 0 -2Z',36,.68,143)))+
   '<circle r="3" fill="#bbb" stroke="#444"/>');
 const defs=`<defs><pattern id="blocks" width="60" height="70" patternUnits="userSpaceOnUse">${masonry}</pattern></defs>`;
 function tower(x,y,s,dir,roof,entry=false,animatedBay=false){
  recordTower?.({x,y,s,dir,roof});
  const floors=Math.max(5,Math.ceil((900-y)/(52*s)));
  const height=floors*52+10;
  const lancet=path('M0 27V9Q0 4 4 0Q8 4 8 9V27Z',9,1,155)+
    line('M2 25V9L4 4L6 9V25M4 11V27',66)+box(5,14,1.6,9,rng()>.6?'#d18b47':65);
  const crown=roof==='clock'?spire():path('M-2 1L16 -78L22 0Z',30,.9,115)+path('M16 -78L34 0H22Z',113,.85,188)+
   many(14,i=>line(`M${16-i*1.22} ${-78+i*5.6}h${i*2.4}`,72,.7))+
   path('M15 -76L16 -88L17 -76Z',175);
  const clock=group(`translate(${belfry.dialX} ${belfry.dialY})`,
   '<circle r="14" fill="#191919" stroke="#acacac" stroke-width=".85"/>'+
   '<circle r="12" fill="#ddd" stroke="#555" stroke-width=".9"/>'+
   many(12,i=>group('rotate('+i*30+')',line('M0 -11V-8',12,1.1)))+
   '<g id="dial-hands"/>');
  const slate=path('M-2 0L5 -17H36L46 0Z',24,.7,107)+
    path('M32 0L29 -17H36L46 0Z',71)+box(7,-25,5,13,36)+box(6,-26,7,2,121)+
    many(2,i=>group('translate('+(7+i*14)+' 0)',path('M0 0V-8L4 -13L8 -8V0Z',14,.65,126)+box(3,-7,2,5,91)));
  const buttress=path('M-6 '+height+'V207L-4 198V92L-2 85V0H3V89L5 94V200L8 210V'+height+'Z','url(#blocks)',.6,22)+
    path('M-6 '+height+'V207L-4 198V92L-2 85V0H1V'+height+'Z',13)+
    many(floors,i=>box(-4,38+i*52,9,2,89))+
    (roof?path('M-3 0L0 -32L3 0Z',20,.55,128):box(-3,-3,7,3,132));
  // Keep neighbouring floors in the same architectural family. Choosing
  // by position leaves the seeded lighting and street layout unchanged.
  const style=Math.floor(x*.73+y*.31)%4;
  const sash=box(0,0,8,17,11)+box(1,1,6,15,45)+
    line('M0 17V0H8V17M4 0V17M0 7H8',109,.7)+box(-1,17,10,1.4,142);
  const louver=box(0,0,7,19,8)+many(7,k=>line('M1 '+(2+k*2.4)+'l5 1',98,.8));
  function windows(j){
   if(j===0 && roof==='clock')return clock;
   if(j===0 && roof && s>1)return rose;
   // Animated windows have their own frames in portals().
   if(j===1 && animatedBay)return '';
   if(!roof && style!==2)
    return many(2,i=>group('translate('+(5+i*12)+' 14)',sash));
   if(style===1 && j%2===0)
    return many(2,i=>group('translate('+(6+i*11)+' 12)',louver));
   if(style===3||j%3===2)
    return group('translate(11 6) scale(1.2)',lancet);
   return many(2,i=>group('translate('+(5+i*12)+' 9)',lancet));
  }
  const pier=box(0,0,32,height,'url(#blocks)')+box(32,0,13,height,'url(#blocks)')+
    '<g opacity=".56">'+box(0,0,32,height,4)+'</g>'+
    // End the regular window grid above the entry. Its lancet and
    // double doors are drawn once by portals(), between the buttresses.
    many(entry?(dir===1?1:0):floors,j=>group('translate(0 '+j*52+')',
      windows(j)+
      group('translate(35 12) scale(.75 1)',roof?louver:sash)+
      box(-2,0,49,6,9)+box(-2,0,49,1.5,170)+box(-1,3,47,1,84)+
      (roof?many(11,i=>box(1+i*4,39,2,8,18)):box(0,39,44,1,90))))+
    (entry?box(-2,dir===1?52:0,49,5,14)+box(-2,dir===1?52:0,49,1,167)+
      many(2,i=>group('translate('+(i?22:4)+' '+(dir===1?61:11)+') scale(.55 .91)',lancet))+
      group('translate(35 '+(dir===1?62:12)+') scale(.72 1)',lancet):'')+
    many(3,i=>group('translate('+[0,29,43][i]+' 0)',
      buttress));
  return group(`translate(${x} ${y}) scale(${dir*s} ${s})`,(roof?crown:slate)+pier);
 }
 const bastion=path('M0 0H62V315H0Z','url(#blocks)')+
  path('M0 0H22V315H0Z',17)+many(3,i=>group('translate('+(25+i*12)+' 19)',
   path('M0 86V12L4 0L8 12V86Z',10,.8,169)+line('M4 16V86',63)))+
  many(5,i=>box(1+i*13,-7,9,8,'url(#blocks)'))+box(-3,0,68,7,14)+box(-3,0,68,2,168)+
  many(4,i=>group('translate('+(20+i*14)+' 128)',path('M0 0L4 -22L9 0V120H0Z',21,1,97)));
 let city=defs+'<ellipse cx="300" cy="730" rx="180" ry="130" fill="url(#beyond)" stroke="none"/>';
 if(!seer){
  city+=forest(rng)+group('translate(600 0) scale(-1 1)',forest(rng,true));
 }else{
  // A continuous district of staggered rooftops dissolves into street fog.
  city+='<defs><filter id="far"><feGaussianBlur stdDeviation=".86"/></filter><filter id="mid"><feGaussianBlur stdDeviation=".42"/></filter><linearGradient id="distance" x2="0" gradientUnits="userSpaceOnUse" y1="330" y2="679">'+
    '<stop stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>'+
    '<mask id="haze"><rect width="600" height="920" fill="url(#distance)"/></mask></defs>';
  city+='<g mask="url(#haze)"><g opacity=".32" filter="url(#far)">'+many(15,i=>{
   const x=8+i*40;
   const top=394+Math.sin(i*.76)*42-rng()*70;
   return tower(x,top,.92+rng()*.22,1,i===2||i===9);
  })+'</g>';
  city+=tower(462,347,1.08,-1,false)+tower(568,315,1.04,-1,false)+
    tower(belfry.x,belfry.y,belfry.scale,-1,'clock')+'</g>';
 }
 if(seer)for(const dir of [-1,1]){
  const left=dir===1,base=left?0:600;
  city+='<g opacity=".37" filter="url(#mid)">'+many(7,i=>tower(base+dir*(30+i*29),514+i*21+rng()*61,.65+rng()*.16,dir,i===3))+'</g>';
  city+=tower(base+dir*110,595+rng()*32,.89,dir,false)+tower(base+dir*65,535+rng()*38,1.18,dir,!left);
  // Openings cut through the viaduct. Recessed archivolts follow the stones.
  const arch='M0 870V729Q0 675 39 646Q78 675 78 729V870';
  city+=group(`translate(${base} 0) scale(${dir} 1)`,
    path('M0 586L229 700V842H0Z',18)+
    many(3,i=>group(`translate(${i*74} ${i*116}) scale(${1-i*.15} ${1-i*.14})`,
     path(arch,7,10,62)+line(arch,148,1.5)+
     many(16,j=>group(`rotate(${(j-8)*6} 39 720)`,line('M39 646V637',110,1)))))+
    line('M0 586L229 700M0 592L229 705',136,2));
  city+=tower(base+dir*15,left?551:495,left?1.34:1.52,dir,!left,false,true)+
    group('translate('+(base+dir*41)+' '+(left?657:598)+') scale('+dir+' 1)',bastion)+
    tower(base+dir*100,left?610:685,left?1.22:.86,dir,left,true)+
    tower(base+dir*166,left?708:659,left?.62:.79,dir,false);
 }
 if(!seer)return city+water;
 // Confine masonry to the inside of the foil. The sky still bleeds to the edge.
 return '<defs><clipPath id="street"><rect x="7.5" y="0" width="585" height="920"/></clipPath></defs>'+
   '<g clip-path="url(#street)">'+city+portals()+causeway(rng)+'</g>';
}

// One continuous rule. The four gussets grow out of the rule and taper
// into long, fine cuts, like the corner tools on a leather binding.
export function frame(){
 const corner=path('M22 135V34A12 12 0 0 1 34 22H135C47 23 23 47 22 135Z',10)+
   path('M22 135C23 47 47 23 135 22C50 25 25 50 22 135Z',205)+
   path('M22 79V34A12 12 0 0 1 34 22H79Q26 26 22 79Z',67)+
   line('M25 63Q30 30 63 25',145,.85)+
   path('M24 24Q32 32 37 27Q32 32 40 40Q32 32 27 37Q32 32 24 24Z',233);
 const tool=group('translate(-16 -16)',corner);
 const corners=many(4,i=>group(`translate(${i%2?600:0} ${i>1?920:0}) scale(${i%2?-1:1} ${i>1?-1:1})`,tool));
 return corners+'<rect x="6" y="6" width="588" height="908" rx="12" stroke="#bababa" stroke-width="1.3"/>';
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

