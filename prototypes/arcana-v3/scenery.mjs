// Signed coastal relief, positive on the water side. The blue channel of the
// cloud texture carries this field so breaking waves follow the printed rocks.
export function inlet({mist,fade,sat},width,height,atlas){
 const pixels=Buffer.alloc(width*height*4);
 // Each shelf has a center, a half span, a height and a slope.
 const rocks=[
  [177,646,60,10,.22],[131,676,56,15,.34],[164,689,20,6,.16],
  [78,718,61,22,.31],[123,735,25,10,.16],[57,772,63,24,.21],
  [430,650,52,11,-.12],[482,688,66,22,-.32],[443,701,19,7,-.15],
  [530,731,63,20,-.22],[494,742,26,10,-.07],[552,775,62,25,-.28]
 ];
 for(let i=0;i<width;i++){
  const x=i/3,d=Math.abs(x-300);
  const edge=626+Math.pow(Math.max(0,d-66)/192,1.58)*150;
  const shore=edge+fade(55,160,d)*(32*mist(x/49,6)+10*mist(x/15,7));
  for(let j=0;j<height;j++){
   const y=600+j/3,z=Math.max(0,y-626);
   const wave=mist(x/(9+.08*z),Math.log(1+z/72)*94,4);
   const grain=mist(x/3,y*1.6,3);
   const near=fade(65,152,d);
   let h=(y-shore)*.78;
   for(const [cx,cy,span,rise,slope] of rocks){
    const u=x-cx,v=y-cy-u*slope;
    const profile=Math.sqrt((u/span)**2+(v/rise)**2);
    h=Math.min(h,(profile-1)*rise+Math.max(0,Math.abs(u)-span)*.62);
   }
   const crags=mist(x/11,y/6,5);
   h+=near*(crags*9+grain*3+mist(x/30,y/17,3)*10);
   h=Math.min(y-626,h);
   // Sample columns 0 and 2 of each three-pixel group for the 2x atlas.
   if(i%3!==1&&j%3!==1){
    const index=Math.floor(j*2/3)*1200+Math.floor(i*2/3);
    atlas[index*3+2]=Math.round(255*sat(.5+h/84));
   }
   if(h<-36)continue;
   const material=fade(-.8,1.3,h);
   const shadow=near*Math.exp(-Math.max(h,0)/18)*(1+.36*mist(x/14,y/4,4));
   const specular=Math.exp(-Math.abs(x-309)/(34+.27*z));
   const ridge=fade(.08,.38,wave+.12*grain);
   const water=(.46+.32*Math.exp(-z/37)+.19*specular+.18*wave+ridge*(.22+.44*specular))*
    (1-.85*sat(shadow))*fade(228,54,z);
   const rake=mist((x+(x<300?1:-1)*y*.58)/5,y/11,4);
   const stone=.085+.14*crags+.09*grain+.19*sat(rake+.23)+.13*Math.exp(-Math.abs(h+3)/2);
   const foam=Math.exp(-Math.abs(h)/1.7)*(.24+.33*wave+.14*grain);
   const light=sat((1-material)*stone+material*water+foam+.04*grain);
   const p=4*(j*width+i);
   pixels[p]=Math.round(8+247*light);
   pixels[p+1]=pixels[p]-Math.round(20*material*light);
   pixels[p+2]=pixels[p]-Math.round(66*material*light);
   pixels[p+3]=Math.round(255*fade(-34,-3,h)*fade(270,235,d)*fade(848,770,y)*fade(618,628,y));
  }
 }
 return pixels;
}

// Centers, half widths and heights shared by the stone surrounds and hinged leaves.
export const openings=[
 [120,753,8.5,36],[486,753,8,36],
 [39,662,5,32],[122,638,5,31],[561,603,6,34],[484,705,3.8,21]
];
export function portals(){
 return openings.map(([x,y,w,h],i)=>{
  const door=i<2;
  const arch=r=>`M${-r} ${h/2}V${-h/2+w*1.5}Q${-r} ${-h/2+w*1.5-r} 0 ${-h/2+w*1.5-r*1.5}Q${r} ${-h/2+w*1.5-r} ${r} ${-h/2+w*1.5}V${h/2}`;
  const rings=door?[7,5,3,1,0]:[1,0];
  const trim=rings.map((a,j)=>`<path d="${arch(w+a)}" fill="${j===1&&door?'url(#blocks)':'#121212'}" stroke="${['#333','#999','#393939','#bbb','#161616'][j]}" stroke-width="1"/>`).join('');
  const stairs=door?Array.from({length:4},(_,j)=>`<path d="M${-w-3-j*2} ${h/2+j*2.4}h${2*w+6+j*4}v2.5H${-w-3-j*2}Z" fill="#191919" stroke="#777" stroke-width=".55"/>`).join(''):'';
  return `<g transform="translate(${x} ${y})">${trim}${stairs}</g>`;
 }).join('');
}
