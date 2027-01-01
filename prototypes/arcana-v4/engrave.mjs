// All coordinates are in a 600 × 920 printing plate. Red intensity encodes foil coverage.
const gold='#ffcf79', ink='#080a10';
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const path=(d,w=1,a=1,fill='none')=>`<path d="${d}" stroke-width="${w}" opacity="${a}" fill="${fill}"/>`;
const circle=(x,y,r,w=1,a=1,fill='none')=>`<circle cx="${x}" cy="${y}" r="${r}" stroke-width="${w}" opacity="${a}" fill="${fill}"/>`;
const group=(t,s)=>`<g transform="${t}">${s}</g>`;
const star=(x,y,r)=>group(`translate(${x} ${y}) scale(${r/10})`,path('M0 -11 Q1 -1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 -1 0 -11',0,1,gold));
const around=(x,y,n,f)=>repeat(n,i=>group(`rotate(${360*i/n} ${x} ${y})`,f(i)));
function frame(){
 const corner=path('M29 148V29H148 M29 116Q35 46 116 29 M29 98Q42 43 98 29 M40 30Q84 30 96 79Q55 72 40 30Z',1.4)+
 path('M30 40Q30 84 79 96Q72 55 30 40Z M36 36L114 114 M30 164l6 15-6 15-6-15Z',1)+
 circle(58,58,18,1.4,1,ink)+circle(58,58,15,.7)+star(58,58,12)+star(94,94,5)+
 repeat(6,i=>circle(109+6*i,35,1,0,1,gold));
 return repeat(3,i=>`<rect x="${11+6*i}" y="${11+6*i}" width="${578-i*12}" height="${898-i*12}" rx="${14-i*4}" stroke-width="${[2,.7,1][i]}" opacity=".85"/>`)+
 repeat(4,i=>group(`translate(${i%2*600} ${i>1?920:0}) scale(${i%2?-1:1} ${i>1?-1:1})`,corner))+
 repeat(2,i=>group(`translate(${600*i} 0) scale(${i?-1:1} 1)`,
 path('M30 200V720 M36 350V570 M30 371Q37 435 59 460Q37 485 30 549',1,.7)+star(44,460,10)+circle(30,335,3)+circle(30,585,3)));
}
function sky(seer,rand){
 const rays=around(300,203,168,i=>{
 const length=i%7===0?74:24+rand()*46;
 return path(`M300 136v-${length}`,i%7===0?1.75:.85,.43+rand()*.55);
 });
 const eclipse=circle(300,203,66,1.2,1,ink)+circle(300,203,60,3)+
 path('M249 173A60 60 0 0 1 353 230Q311 146 249 173',.6,1,gold)+
 circle(300,203,51,.7,.45)+star(300,142,10)+star(300,203,5);
 const eye=path('M179 203 Q300 85 421 203 Q300 321 179 203Z',2,1,ink)+
 path('M186 203Q300 101 414 203Q300 305 186 203Z',.9)+
 circle(300,203,50,1.6)+around(300,203,88,i=>path('M300 156v'+(i%3?11:16),1,.76))+
 circle(300,203,31,1)+path('M306 177 A26 26 0 1 0 324 213 Q288 216 306 177',1,1,gold)+star(308,198,11)+
 repeat(2,i=>group(`translate(${i*600} 0) scale(${i?-1:1} 1)`,repeat(12,k=>path(`M${199+k*3.7} 203 l${k*.4} -${3+k*2.5}m-${k*.4} ${3+k*2.5}l${k*.4} ${3+k*2.5}`,.8,.65))));
 return repeat(150,()=>{const x=45+510*rand(),y=33+rand()*318;return Math.hypot(x-300,y-203)>150?circle(x,y,.45+rand()*.9,0,.75,gold):''})+
 circle(300,203,145,1,.56)+circle(300,203,139,.8,.55)+circle(300,203,104,.8,.55)+
 around(300,203,84,i=>path(`M300 64v${i%7?4:10}`,1,.68))+rays+
 around(300,203,7,()=>circle(300,62,9,1,1,ink)+star(300,62,6))+
 (seer?eye:eclipse)+
 repeat(2,i=>group(`translate(${600*i} 0) scale(${i?-1:1} 1)`,
 path('M69 212L109 159L150 182L127 240L69 212M109 159L137 112',.85,.58)+
 star(69,212,8)+star(109,159,6)+star(150,182,4)+star(127,240,5)+star(137,112,4)+
 repeat(15,j=>path(`M32 ${251+j*4} C98 ${228+j*7} 95 ${319+j*2} 150 ${308+j*3} Q178 ${299+j*4} ${218+j*2} ${349+j*.8}`,.9,.72))))+
 star(300,348,8);
}
function peaks(rand){
 // Ridgelines and their descending hatch strokes
 return repeat(2,side=>group(`translate(${side*600} 0) scale(${side?-1:1} 1)`,
 repeat(3,j=>{
 const points=[[29,681+j*49],[94+j*18,623+j*54+side*21],[175,700+j*38],[203,674+j*43],[302,765+j*32]];
 let d='',h='';
 for(let x=29;x<=302;x+=2){
 const i=points.findIndex(([px])=>px>x);
 if(i<1)break;
 const [a,b]=points[i-1], [c,e]=points[i];
 const y=b+(e-b)*(x-a)/(c-a)+Math.sin(x*.27)*3+rand()*6;
 d+=(d?'L':'M')+x+' '+y;
 const l=rand()*48+14;
 h+=`M${x} ${y}l${-l*.6} ${l}`;
 }
 return path(d+'L302 850H29Z',1,1,ink)+path(h,.9,.6);
 })));
}
function city(rand){
 return repeat(2,side=>group(`translate(${side*600} 0) scale(${side?-1:1} 1)`,
 repeat(10,i=>{
 const x=32+i*23,y=715-65*rand()+i*6,h=20+rand()*50;
 return group(`translate(${x} ${y})`,path(`M0 125V0L12 -${h}L24 0V125Z M-2 0H26 M0 5H24 M12 0v-${h+12}`,1,1,ink)+
 repeat(6,k=>path(`M4 ${12+13*k}v7m5 -7v7m6 -7v7m5 -7v7`,1.6,.75)));
 })+path('M29 762L265 742V841H29Z M30 769L265 749',1.3,1,ink)+
 repeat(5,i=>path(`M${36+i*46} 840v-36q0 -19 18 -28q18 9 18 28v36`,2))));
}
export function plate(seer){
 let seed=seer?39:73;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const landscape=seer?city(rand):peaks(rand);
 const steps=repeat(19,i=>{const t=i/18,w=12+72*t*t;return path(`M${300-w} ${742+t*t*94}h${2*w}`,1+t*1.2,.9)});
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="2760" viewBox="0 0 600 920">
 <rect width="600" height="920" fill="${ink}"/>
 <g stroke="${gold}" fill="none" stroke-linejoin="round">
 ${sky(seer,rand)}
 ${path('M185 615H280 M320 615H415',1,.65)+star(300,615,7)}
 <clipPath id="horizon"><path d="M30 610H570V808L524 839H76L30 808Z"/></clipPath>
 <g clip-path="url(#horizon)">${landscape}</g>
 ${path('M214 839L288 741V710Q288 693 300 685Q312 693 312 710V741L386 839Z',1.3,1,ink)+steps}
 ${path('M274 744V710Q274 684 300 673Q326 684 326 710V744 M280 744V710Q280 689 300 680Q320 689 320 710V744',1.3)+star(300,714,9)}
 ${seer?path('M300 622V658l-5 7 5 8 5-8-5-7',1.35):star(300,659,6)}
 ${frame()}
 ${path('M130 860L158 841H442L470 860L442 881H158Z',1.3,1,ink)+star(165,861,6)+star(435,861,6)}
 <g fill="${gold}" stroke="none" font-family="Georgia,serif" text-anchor="middle">
 <text x="300" y="869" font-size="23" letter-spacing="6">${seer?'THE SEER':'THE FOOL'}</text>
 <text x="300" y="45" font-size="19">${seer?'IX':'0'}</text></g>
 </g></svg>`;
}
