import { ShaderChunk } from './three.module.min.js';

// A single clock drives both faces. No per-frame canvas or texture uploads.
export const clock={value:0};

const atmosphere=`
uniform float seconds;
uniform float lunar;
uniform sampler2D cloudMap;
uniform sampler2D figureMap;
uniform float figureScale;
uniform float motion;
float specks(vec2 p,float scale,float speed){
 vec2 grid=(p+vec2(10.*sin(seconds*.83+p.y*.019),seconds*speed))/scale;
 vec2 cell=floor(grid);
 vec2 jitter=fract(sin(vec2(dot(cell,vec2(17.3,49.1)),dot(cell,vec2(71.6,13.7))))*2457.);
 vec2 delta=(fract(grid)-.15-.7*jitter)*scale;
 float r2=dot(delta,delta);
 return (.38+.62*jitter.x)*(.68+.32*sin(seconds*1.8+23.*jitter.y))*
   (1.8*exp(-r2*.72)+.15*exp(-r2*.047));
}
`;

const register=`
 vec2 p=vec2(vMapUv.x,1.-vMapUv.y)*vec2(600.,920.);
 float radius=length(p-vec2(300.,189.));
 float safeEdge=smoothstep(32.,85.,min(p.x,600.-p.x));
 float clouds=smoothstep(94.,198.,p.y)*(1.-smoothstep(329.,411.,p.y))*
   smoothstep(78.,134.,radius)*safeEdge;
 // Offset the banks in plate units. The disk and outer frame stay anchored.
 float phase=.49*seconds+.012*p.y;
 vec2 wind=vec2(13.*sin(phase)+3.*sin(.76*seconds+.021*p.y),
                3.6*cos(phase+p.x*.014)+1.2*sin(.83*seconds+p.x*.026));
 const vec2 extent=vec2(600.,440.);
 // Sample every engraved feature at its original coordinates. Only
 // the separate cloud ink (red) and coverage (green) travel with the wind.
 vec4 pigment=texture2D(map,vMapUv);
 vec2 bank=texture2D(cloudMap,(p+clouds*wind)/extent).rg;

 // Work in local units measured from the heels. Keep the hand and lamp
 // together while the shoulders rise and fall above the stationary legs.
 vec2 local=(p-vec2(300.,766.))/figureScale;
 vec2 breath=motion*vec2(.53*sin(seconds*1.37),.8*sin(seconds*1.94));
 vec2 lampCenter=vec2(300.,766.)+figureScale*(vec2(27.,-29.)+breath);
 vec2 cloth=local-breath*smoothstep(12.,37.,-local.y+max(0.,local.x-12.));
 // Two travelling waves trail away from the clasp. The free ends lag
 // behind each other and the fabric catches occasional stronger gusts.
 float loose=motion*smoothstep(8.,51.,-cloth.x);
 float wave=seconds*3.15+cloth.x*.149+cloth.y*.058;
 float gust=.81+.19*sin(seconds*1.17);
 float ripple=sin(wave)+.32*sin(wave*1.72+seconds*.61);
 cloth-=loose*gust*vec2(1.35*cos(wave)+.5*sin(seconds*2.),4.4*ripple);
 vec4 figure=texture2D(figureMap,(cloth+vec2(60.,80.))/vec2(110.,90.));
 float ink=max(0.,(figure.r*255.-8.)/247.);
 ink*=1.+loose*.22*cos(wave);
 float cloudCover=bank.g;
 bank=vec2(figure.a>0.?ink:bank.r,max(figure.a,cloudCover));
 pigment.a=mix(pigment.a,1.,figure.a);
 float f=bank.r;
 vec3 tint=mix(vec3(14.,13.,14.),vec3(8.,15.,25.),lunar);
 tint+=f*mix(vec3(223.,172.,103.),vec3(223.,199.,156.),lunar)+f*f*vec3(0.,17.,23.);
 pigment.rgb=mix(pigment.rgb,pow(tint/255.,vec3(2.2)),bank.g);
 diffuseColor.rgb*=pigment.rgb;
 vec2 bankSlope=vec2(dFdx(f),dFdy(f))*.78;
`;

const finish=`
 vec3 gold=mix(vec3(1.,.58,.19),vec3(1.,.83,.56),lunar);
 float lightField=exp(-abs(radius-71.)*.061);
 float pulse=.5+.5*sin(seconds*1.33);
 float lit=smoothstep(.05,.54,pigment.r);
 outgoingLight+=gold*lightField*(.05+.30*pulse)*lit;
 // Catch light along the upper limb, confined to the bright crescent on the reverse.
 float arc=mix(1.46,2.86,lunar)+sin(seconds*.53)*mix(1.27,.68,lunar);
 vec2 glint=p-vec2(300.,189.)-72.*vec2(cos(arc),-sin(arc));
 float halo=exp(-length(glint)*.067);
 outgoingLight+=gold*(.12+.60*lit)*halo+
   vec3(1.,.89,.62)*1.65*exp(-dot(glint,glint)*.09);
 outgoingLight+=gold*clouds*cloudCover*lit*.085*(.5+.5*sin(p.x*.029+seconds*1.32+p.y*.018));
 float lamp=length(p-lampCenter);
 float flame=.96+.29*sin(seconds*4.4)+.19*sin(seconds*7.6)+.11*sin(seconds*12.1);
 outgoingLight+=vec3(1.,.49,.105)*flame*(1.6*exp(-lamp*lamp*.085)+.55*exp(-lamp*.066));
 // The map alpha carries the lit lancet windows, independent of stone wear.
 outgoingLight+=vec3(1.,.54,.18)*(1.-pigment.a)*(1.12+.84*sin(seconds*1.27+p.x*.11+p.y*.047));
 float valley=smoothstep(488.,615.,p.y)*(1.-smoothstep(751.,788.,p.y))*safeEdge;
 if(valley>0.){
   float motes=specks(p,68.-11.*lunar,24.-lunar*40.)+.48*specks(p,52.-9.*lunar,14.-lunar*23.);
   outgoingLight+=mix(vec3(1.,.49,.10),vec3(.72,.85,1.),lunar)*motes*valley*(1.-figure.a);
 }
 // Grazing reflection from a long studio strip restricted to the gilding.
 vec3 eye=normalize(vViewPosition);
 float strip=dot(normalize(vNormal),vec3(.84,.36,0.))*2.9+
   dot(eye,vec3(.8,.4,0.))*1.7+(p.x+.42*p.y-493.)*.002;
 outgoingLight+=gold*metalnessFactor*.32*exp(-strip*strip*24.);
`;

export function illuminate(foil,back,cloudMap,figureMap,scale,reduce){
 const base=foil.onBeforeCompile;
 foil.customProgramCacheKey=()=> 'intaglio-light';
 foil.onBeforeCompile=shader=>{
  base(shader);
  shader.uniforms.cloudMap={value:cloudMap};
  shader.uniforms.figureMap={value:figureMap};
  shader.uniforms.figureScale={value:scale};
  shader.uniforms.motion={value:reduce?0:1};
  shader.uniforms.seconds=clock;
  shader.uniforms.lunar={value:back?1:0};
  shader.fragmentShader=atmosphere+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',ShaderChunk.normal_fragment_maps.replace('dHdxy_fwd()', 'mix(dHdxy_fwd(),bankSlope*bumpScale,bank.g)'))
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,(234.-171.*f)/255.,bank.g);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,.878*pow(f,1.55),bank.g);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=pigment.rgb;')
    .replace('#include <map_fragment>',register)
    .replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
 };
}

export function gildRim(material){
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float score=fract(sin(dot(vUv,vec2(1289.,473.)))*912.8);
   diffuseColor.rgb*=.84+.28*score;
  `);
 };
 material.defines={USE_UV:''};
 return material;
}

// Incise hairlines into the height and roughness channels once at startup.
export function stipple(m,w,h){
 let seed=123;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let j=0;j<3600;j++){
  const x=random()*w,y=random()*h,angle=random()*Math.PI;
  const dx=Math.cos(angle),dy=Math.sin(angle),length=5+random()*64;
  for(let i=0;i<length;i++){
   const u=Math.floor(x+i*dx),v=Math.floor(y+i*dy);
   if(u<0||u>=w||v>=h)break;
   const p=(v*w+u)*4;
   if(m[p+2]<28)continue;
   m[p]-=24;m[p+1]+=48;
  }
 }
}
