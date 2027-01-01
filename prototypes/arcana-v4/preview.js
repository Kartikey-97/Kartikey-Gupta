import {localHands} from './scenery.mjs';
import {clock,hands,illuminate,gildRim,stipple} from './living.js';
import {createSpringPuffFog} from './fog-sim.js';
import * as T from './three.module.min.js';
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fog=createSpringPuffFog($('fog'),reduce);
const small=new URLSearchParams(location.search).get('traveler')==='small';
const sizeQuery=small?'?traveler=small':'';
const tuning={outerFog:1.84,cardFog:.02,nameFog:.01};
$('mist').onclick=()=>{
 $('fog').hidden=!$('fog').hidden;
 $('mist').setAttribute('aria-pressed',!$('fog').hidden);
};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,100);
camera.position.z=10;
const card=new T.Group();
scene.add(card);
const height=4.7,width=height*600/920;
const shape=new T.Shape();
const r=.093,x=width/2,y=height/2;
shape.moveTo(-x+r,-y);
shape.lineTo(x-r,-y);shape.absarc(x-r,-y+r,r,-Math.PI/2,0);
shape.lineTo(x,y-r);shape.absarc(x-r,y-r,r,0,Math.PI/2);
shape.lineTo(-x+r,y);shape.absarc(-x+r,y-r,r,Math.PI/2,Math.PI);
shape.lineTo(-x,-y+r);shape.absarc(-x+r,-y+r,r,Math.PI,1.5*Math.PI);
const face=new T.ShapeGeometry(shape,24);
const {position,uv}=face.attributes;
for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/width+.5,position.getY(i)/height+.5);
const halfThickness=.029;
// Sweep a folded foil edge around the same rounded path as the two prints.
// Each pair is [outward offset, height]. The middle is recessed between
// two rounded shoulders. No overlapping caps beneath the engraved faces.
function boundEdge(){
 const lip=[[.008,.008],[.008,.011],[.012,.014],[.014,.017],
   [.014,.020],[.012,.024],[.008,.027],[.004,.0285],[0,halfThickness]];
 const profile=[...lip.map(([d,z])=>[d,-z]).reverse(),...lip];
 const loop=shape.getPoints(24);
 if(loop.at(-1).distanceTo(loop[0])>1e-7)loop.push(loop[0]);
 const vertices=[],normals=[],coords=[],indices=[];
 const stride=profile.length;
 let distance=0;
 loop.forEach((pt,i)=>{
  if(i)distance+=pt.distanceTo(loop[i-1]);
  const nx=pt.x-T.MathUtils.clamp(pt.x,r-x,x-r);
  const ny=pt.y-T.MathUtils.clamp(pt.y,r-y,y-r);
  profile.forEach(([d,z],j)=>{
   const [d0,z0]=profile[Math.max(0,j-1)];
   const [d1,z1]=profile[Math.min(stride-1,j+1)];
   const len=Math.hypot(z1-z0,d1-d0);
   vertices.push(pt.x+d*nx/r,pt.y+d*ny/r,z);
   normals.push(nx/r*(z1-z0)/len,ny/r*(z1-z0)/len,(d0-d1)/len);
   coords.push(distance*920/height,z/halfThickness);
   if(i&&j){
    const a=(i-1)*stride+j-1,b=a+stride;
    indices.push(a,b,b+1,a,b+1,a+1);
   }
  });
 });
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 geo.setIndex(indices);
 return geo;
}
card.add(new T.Mesh(boundEdge(),gildRim(new T.MeshStandardMaterial({color:0xe6b668,roughness:.33,metalness:.76}))));
const W=1800,H=2760;
function sheet(w=W,h=H){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
}
function texture(ctx,color=true){
 const tex=new T.CanvasTexture(ctx.canvas);
 if(color)tex.colorSpace=T.SRGBColorSpace;
 tex.anisotropy=4;return tex;
}
// Cut into the printed skyline before deriving the foil and height masks.
// Keep the lettering, frame, and small traveler untouched.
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
async function material(src,back,old){
 const img=new Image();img.src=src;await img.decode();
 const ctx=sheet();ctx.drawImage(img,0,0,W,H);
 if(old)return new T.MeshStandardMaterial({map:texture(ctx),roughness:.69});
 const base=ctx.getImageData(0,0,W,H),d=base.data;
 const packed=sheet(),maps=packed.createImageData(W,H),m=maps.data;
 const carved=src.includes("intaglio");
 if(carved){
   // Encode water and lit windows in the corresponding face’s alpha channel.
   for(let i=0;i<d.length;i+=4){
     const hue=Math.max(0,d[i]-d[i+2]);
     d[i+3]=255-(back?hue:Math.min(170,hue*4));
   }
   weatherStone(d);
 }
 const tone=carved||src.includes('nocturne')||src.includes('threshold');
 const paper=tone?(back?[8,15,25]:[14,13,14]):back?[11,23,40]:[19,17,18];
 let seed=67;
 for(let i=0;i<d.length;i+=4){
   const f=Math.max(0,(d[i]-8)/247);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const grain=(seed/4294967296-.5);
   const noise=grain*21;
   if(tone){
     const shine=f*f;
     if(carved){
       d[i]=paper[0]+noise*.7+f*223;
       d[i+1]=paper[1]+noise*.7+f*(back?199:172)+shine*17;
       d[i+2]=paper[2]+noise*.7+f*(back?156:103)+shine*23;
       m[i]=27+grain*24+f*199;
       m[i+1]=234+grain*16-f*171;
       m[i+2]=Math.pow(f,1.55)*224;
       m[i+3]=255;
       continue;
     }
     d[i]=paper[0]+noise*.6+f*223;
     d[i+1]=paper[1]+noise*.6+f*177+shine*18;
     d[i+2]=paper[2]+noise*.6+f*116+shine*19;
     m[i]=45+grain*20+shine*117;m[i+1]=231+grain*15-shine*150;m[i+2]=shine*211;m[i+3]=255;
     continue;
   }
   d[i]=paper[0]+noise+f*(239-paper[0]);
   d[i+1]=paper[1]+noise+f*(188-paper[1]);
   d[i+2]=paper[2]+noise+f*(107-paper[2]);
   // Height, roughness, metallic coverage. The engraving has a raised edge.
   m[i]=55+grain*24+f*155;m[i+1]=223+grain*18-f*152;m[i+2]=f*235;m[i+3]=255;
 }
 if(carved)stipple(m,W,H);
 ctx.putImageData(base,0,0);packed.putImageData(maps,0,0);
 const mask=texture(packed,false);
 const albedo=texture(ctx);
 const foil=new T.MeshStandardMaterial({map:albedo,metalness:1,metalnessMap:mask,emissive:carved&&back?0xd2e1ff:0xffbd66,emissiveMap:albedo,emissiveIntensity:.19,roughnessMap:mask,bumpMap:mask,bumpScale:carved?.56:.005});
 // Porous uncoated stock scatters the softboxes. Preserve the full reflection on gold.
 foil.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
     outgoingLight -= totalSpecular * (1.0 - metalnessFactor) * 0.94;
     #include <opaque_fragment>
   `);
 };
 if(src.includes('threshold-sky')){
   foil.userData.shift=new T.Vector2();
   const baseCompile=foil.onBeforeCompile;
   foil.customProgramCacheKey=()=> 'recessed-landscape';
   foil.onBeforeCompile=shader=>{
     baseCompile(shader);
     shader.uniforms.shift={value:foil.userData.shift};
     shader.fragmentShader='uniform vec2 shift;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
       vec2 inset=vec2(0.04,0.026);
       vec2 delta=shift*(1.-smoothstep(.2,.62,vMapUv.y));
       vec2 sampleUV=clamp(vMapUv+delta,inset,1.-inset);
       diffuseColor *= texture2D(map,sampleUV);
       #define vEmissiveMapUv sampleUV
       #define vMetalnessMapUv sampleUV
       #define vRoughnessMapUv sampleUV
     `);
   };
 }
 if(carved){
   const loader=new T.TextureLoader(), side=back?'seer':'fool';
   const [clouds,figure]=await Promise.all([
     loader.loadAsync('/clouds-'+side+'.png'),
     loader.loadAsync('/traveler-'+side+'.svg')
   ]);
   clouds.flipY=figure.flipY=false;
   illuminate(foil,back,clouds,figure,small?1.62:1.92,reduce);
 }
 return foil;
}
const identity=$('identity');
const reliefs=[],faces=[],sets=[];
let edition=6,side=0,angle=0,drag=null,tx=0,ty=0,renderer;
function turn(n){
 side=n;angle=n*Math.PI;
 $('svg').href=edition===1?(n%2?'/seer-front.webp':'/fool-back.webp'):'/'+(edition===6?'intaglio-':edition===5?'threshold-':edition===4?'nocturne-':edition===2?'first-':edition===3?'second-':'')+(n%2?'seer.svg':'fool.svg')+(edition===6?sizeQuery:'');
 $('svg').textContent=edition===1?'Art ↗':'SVG ↗';
 document.querySelector('header small').textContent=n%2?'✧  Arcana V4 / 02':'✧  Arcana V4 / 01';
}
const editions=['new','old','first','second','nocturne','threshold','intaglio'];
const artwork=['fool','seer'];
let thresholdLoad;
async function loadThreshold(){
 const skies=await Promise.all(artwork.map((name,i)=>material('/threshold-sky-'+name+'.svg',!!i)));
 const overlays=await Promise.all(artwork.map((name,i)=>material('/threshold-face-'+name+'.svg',!!i)));

 for(let i=0;i<2;i++){
  const detail=new T.Mesh(face,overlays[i]);
  detail.visible=false;detail.material.transparent=true;
  detail.rotation.y=i*Math.PI;
  detail.position.z=i?-.0305:.0305;
  detail.renderOrder=1;
  reliefs.push(detail);card.add(detail);

 }
 sets[5]=skies;
}
async function choose(index){
 edition=index;
 if(index===5){
   await (thresholdLoad??=loadThreshold());
   if(edition!==index)return;
 }
 if(!sets[index]){
   const sources=index===4?['/nocturne-fool.svg','/nocturne-seer.svg']:index===0?['/fool.svg','/seer.svg']:index===1?['/fool-back.webp','/seer-front.webp']:index===3?['/second-fool.svg','/second-seer.svg']:['/first-fool.svg','/first-seer.svg'];
   sets[index]=Promise.all(sources.map((src,i)=>material(src,i===1,index===1)));
 }
 const materials=await sets[index];
 if(edition!==index)return;
 faces.forEach((mesh,i)=>mesh.material=materials[i]);
 reliefs.forEach(layer=>layer.visible=index===5);
 editions.forEach((id,i)=>$(id).setAttribute('aria-pressed',i===index));
 turn(side);
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.updateProjectionMatrix();
 card.position.y=(w<840?0:.095);card.scale.setScalar(Math.min((h-(w<840?185:192))/h/.82,w*.85/h/.535));
 // Fit the stationary heading to the projected card at rest.
 identity.style.setProperty('--plate',card.scale.x*.535*h+'px');
 fog.rebuild(w,h);
 const hw=card.scale.x*.27*h/w;
 fog.setZones({cx:.5,cy:.49,hw,hh:.42*card.scale.x},{cx:.5,cy:.5,hw,hh:.16});

}
async function start(){
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 const studio=new T.Scene();studio.background=new T.Color(.11,.10,.095);
 for(const [px,py,w,h,intensity] of [[-4,4,4,12,2.1],[2,1,1.4,12,2.2],[0,-5,11,1.6,2.4],[0,6,9,2,2.8]]){
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(intensity,intensity,intensity),side:T.DoubleSide}));
  panel.position.set(px,py,6);panel.rotation.z=.32;studio.add(panel);
 }
 const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(studio,.025).texture;pm.dispose();
 const key=new T.DirectionalLight(0xfff2d6,1.65);key.position.set(-4,5,6);scene.add(key,new T.AmbientLight(0xffffff,.54));
 await document.fonts.load('122px Instrument');

 sets[6]=await Promise.all(artwork.map((name,i)=>material('/intaglio-base-'+name+'.svg'+sizeQuery,!!i)));
 for(let i=0;i<2;i++){
  const plate=new T.Mesh(face,sets[6][i]);
  plate.rotation.y=i*Math.PI;
  plate.position.z=i?-halfThickness:halfThickness;
  faces.push(plate);card.add(plate);
 }
 resize();window.addEventListener('resize',resize);
 $('status').remove();
 $('flip').onclick=()=>turn(side+1);
 identity.hidden=false;
 $('name').onclick=()=>{
  identity.hidden=!identity.hidden;
  $('name').textContent=identity.hidden?'Show name':'Hide name';
 };
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,start:side*Math.PI};};
 canvas.onpointermove=e=>{
  if(drag){angle=drag.start+(e.clientX-drag.x)*Math.PI/Math.min(innerWidth*.62,330);return}
  tx=(e.clientY/innerHeight-.5)*.36;ty=(e.clientX/innerWidth-.5)*.72;
 };
 canvas.onpointerup=e=>{if(drag)turn(Math.abs(e.clientX-drag.x)<6?side+1:Math.round(angle/Math.PI));drag=null};
 canvas.onpointercancel=()=>{drag=null;turn(side)};
 canvas.onpointerleave=()=>{tx=ty=0};
 let lastFog=-Infinity;
 canvas.addEventListener('pointermove',e=>fog.setLantern(e.clientX,e.clientY,true));
 canvas.addEventListener('pointerleave',()=>fog.setLantern(0,0,false));
 const wallTime=new Date();
 let last=0;
 renderer.setAnimationLoop(time=>{
  const k=reduce?1:1-Math.exp(-Math.min(70,time-last)*.011);last=time;
  card.rotation.y+=(angle+ty+(reduce?0:.07*Math.sin(time*.00065))-card.rotation.y)*k;
  card.rotation.x+=(tx+(reduce?0:.042*Math.sin(time*.0009))-card.rotation.x)*k;
  // Keep the eclipse registered to its foil rings; only the valley recedes.
  if(edition===5 && sets[5] && !reduce){
   sets[5].forEach((mat,i)=>mat.userData.shift.set(
    Math.sin(card.rotation.y+i*Math.PI)*.039,Math.sin(card.rotation.x)*.025));
  }
  clock.value=reduce?0:time*.001;
  // Read wall time directly so sleeping tabs catch up on their first frame.
  wallTime.setTime(Date.now());
  localHands(wallTime,reduce,hands.value);
  renderer.render(scene,camera);
  if(!$('fog').hidden && time-lastFog>=24){
   fog.render(time*.001,tuning,0);
   lastFog=time;
  }
 });
 editions.forEach((id,index)=>$(id).onclick=()=>choose(index));

}
start().catch(err=>{console.error(err);if($('status'))$('status').textContent='3D preview unavailable. Open the SVG below to inspect the artwork.'});
