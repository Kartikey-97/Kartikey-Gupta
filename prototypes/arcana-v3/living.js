import {openings} from './scenery.mjs';

const weather=`
float hash21(vec2 uv){
 vec3 a=fract(uv.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float swell(vec2 uv){
 vec2 i=floor(uv),t=fract(uv);
 t=t*t*(3.-2.*t);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),t.x),
            mix(hash21(i+vec2(0,1)),hash21(i+1.),t.x),t.y);
}
vec3 opening(vec3 surface,vec2 p,vec4 bounds,float seed){
 vec2 q=p-bounds.xy;
 float w=bounds.z,h=bounds.w*.5;
 if(abs(q.x)>w+10.||abs(q.y)>h+10.)return surface;
 float cycle=fract(seconds/(11.+seed*.74)+seed*.37);
 float swing=smoothstep(.07,.24,cycle)*(1.-smoothstep(.52,.69,cycle));
 if(seed<2.){
   // A fixed tracery fanlight above two recessed oak leaves.
   float x=abs(q.x),spring=-h+1.5*w;
   float arch=spring-1.5*w*sqrt(max(0.,1.-x/w));
   vec3 brass=vec3(.42,.28,.13);
   vec3 amber=vec3(1.,.55,.19);
   if(q.y>h){
     float spill=exp(-(q.y-h)*.23)*max(0.,1.-x/(w+q.y-h));
     return surface+amber*.24*spill*swing;
   }
   if(x>w-.4||q.y<arch)return surface;
   if(q.y<spring){
     float rib=abs(x-.46*(spring-q.y));
     float glass=smoothstep(.3,1.,min(rib,x))*smoothstep(0.,2.,q.y-arch);
     return mix(vec3(.018),amber*.29,glass);
   }
   float gap=w*.48*swing;
   float u=(x-gap)/(w-gap);
   float v=(q.y-spring)/(h-spring);
   float inset=smoothstep(.01,.22,v)*(1.-smoothstep(.85,1.,v));
   vec3 inside=amber*(.08+.55*inset)*(.55+.45*smoothstep(0.,1.,v));
   vec3 leaf=vec3(.022,.014,.01)+brass*.06*cos(19.*u);
   float panel=max(abs(u-.5)*2.,abs(fract(v*2.)-.5)*2.);
   leaf+=brass*(.31*exp(-abs(panel-.71)*18.)+.54*exp(-abs(x-gap)*2.5));
   leaf+=brass*.83*exp(-length(vec2((u-.21)*w,(v-.53)*22.))*1.7);
   return mix(leaf,inside,1.-smoothstep(-.32,.32,x-gap));
 }
 float gap=w*swing*.85;
 float arch=-h+w*(1.-sqrt(max(0.,1.-q.x*q.x/(w*w))));
 vec3 fire=vec3(1.,.54,.17);
 float halo=exp(-abs(q.x)*.15-abs(q.y)*.053);
 surface+=fire*.28*swing*halo;
 if(q.y<arch||q.y>h||abs(q.x)>w-.55)return surface;
 // Hinged leaves turn edge-on, exposing a recessed amber-lit interior.
 float edge=abs(q.x)-gap;
 float pane=1.-smoothstep(-.42,.42,edge);
 vec3 inside=fire*(.48+.53*smoothstep(-h,h,q.y));
 if(w<8. && (abs(q.y)<.7||abs(q.x)<.55))inside*=.16;
 float u=edge/max(.1,w-gap);
 vec3 door=vec3(.032,.026,.021)*(.74+.23*sin(17.*u));
 door+=vec3(.18,.12,.055)*(1.-smoothstep(.12,.75,abs(edge)));
 if(abs(abs(q.y)-h*.54)<.7)door*=.27;
 return mix(door,inside,pane);
}
`;

const scenery=`
 // One train of swells crosses the inlet. Perspective compresses the spacing
 // towards the horizon. A slight angle lets the left shore lead the right.
 float travel=clamp((p.y-626.)/150.,0.,1.); // horizon to foreground
 float delay=travel*(5.8-1.65*travel)+.00065*(p.x-300.);
 float swellTime=seconds-delay;
 float t=mod(swellTime+1.7,5.6)-1.7;
 float strength=.91+.09*sin(swellTime*1.54);

 if(lunar<.5 && pigment.a<.99 && p.y>625.){
   float depth=clamp((p.y-626.)/232.,0.,1.);
   vec2 uv=vec2(p.x/(9.+depth*17.),log(1.+depth*5.)*46.);
   float wave=swell(uv+vec2(seconds*.51,-seconds*1.22));
   float chop=swell(uv*vec2(1.75,1.27)+vec2(-seconds*.42,-seconds*.7));
   float reflection=exp(-abs(p.x-310.)/(43.+depth*72.));
   float sparkle=smoothstep(.57,.86,wave*.63+chop*.37);
   vec3 sea=outgoingLight*vec3(1.04,.96,.77)*(.64+wave*.57);
   sea+= (1.-smoothstep(742.,835.,p.y))*vec3(1.,.66,.22)*(.016+sparkle*(.10+reflection*1.07));
   // A low crest on open water leads into the breaking edge.
   float ridge=t+.22*(wave-.5)+.09*(chop-.5);
   float rise=exp(-ridge*ridge*31.)-.38*exp(-pow(abs(ridge-.24),2.)*20.);
   sea*=1.+rise*strength*(.12+.26*wave);
   sea*=1.-smoothstep(776.,840.,p.y);
   outgoingLight=mix(outgoingLight,sea,clamp((1.-pigment.a)*2.,0.,1.));
 }
 // Positive distance points into the water. The blue channel uses plate
 // coordinates with a 600-unit vertical offset, independent of the sky.
 if(lunar<.5 && p.y>628. && p.y<793. && abs(p.x-300.)>77.){
   vec2 coastUV=(p-vec2(0.,600.))/vec2(600.,440.);
   float dist=(texture2D(cloudMap,coastUV).b-.5)*84.;
   float side=sign(p.x-300.);
   float band=smoothstep(80.,125.,abs(p.x-300.))*smoothstep(629.,661.,p.y)*(1.-smoothstep(754.,792.,p.y))*safeEdge;
   float turbulence=swell(p*vec2(.25,.45)+vec2(seconds*.67,-seconds*1.4));
   float detail=swell(p*vec2(.81,.95)+vec2(.3,-1.9)*seconds);
   float curl=dist+2.8*(turbulence-.5)+1.5*(detail-.5);
   float lace=smoothstep(.26,.84,turbulence*.54+detail*.46);
   float suds=.32*exp(-abs(curl)*.33)*lace;
   // Exposure changes the force at the rocks without resetting the wave.
   float reach=strength*(.54+.46*smoothstep(.14,.8,swell(p*.033)));
   float impact=smoothstep(-.55,.03,t)*(1.-smoothstep(.05,1.65,t));
   float retreat=smoothstep(0.,2.3,t);
   float crest=max(-t,0.)*14.-4.*impact+retreat*8.;
   float roll=smoothstep(-1.7,-.5,t)*(1.-smoothstep(.28,2.4,t));
   float front=exp(-abs(curl-crest)/(1.1+1.35*impact));
   float froth=exp(-abs(curl-2.)/(2.+4.*impact));
   suds+=reach*roll*(front*(.22+.85*lace)+froth*lace*(.42+impact));
   // Lift spray off the actual contact line and let it fall under gravity.
   float age=clamp(t+.12,0.,1.25);
   float lift=age*(48.-38.*age);
   vec2 drift=vec2(-side*age*6.,lift*(.5+.95*turbulence));
   float origin=(texture2D(cloudMap,coastUV+drift/vec2(600.,440.)).b-.5)*84.;
   float plume=exp(-abs(origin)*.29)*smoothstep(.29,.78,detail);
   suds+=reach*impact*plume*(.36+.78*lace);
   outgoingLight+=vec3(.54,.38,.18)*(1.-exp(-suds))*band*(1.-figure.a);
 }
 if(lunar>.5 && p.y>410. && p.y<814.){
   vec3 street=outgoingLight;
   ${openings.map((o,i)=>'street=opening(street,p,vec4('+o.join(',')+'),'+i+'.);').join('\n')}
   vec2 drift=p*vec2(.011,.032)+vec2(seconds*.105,seconds*.013);
   float vapor=.58*swell(drift)+.28*swell(drift*2.22-vec2(seconds*.26,0.))+.14*swell(drift*4.8);
   float heightMask=smoothstep(418.,615.,p.y)*(1.-smoothstep(746.,812.,p.y));
   float density=heightMask*smoothstep(0.,.94,vapor)*.76*smoothstep(24.,58.,min(p.x,600.-p.x));
   vec3 fogColor=vec3(.32,.31,.29)+vec3(.21,.17,.105)*(1.-smoothstep(0.,225.,abs(p.x-300.)));
   float threshold=length(vec2((abs(p.x-303.)-183.)*.9,(p.y-753.)*.68));
   street=mix(street,fogColor,density*mix(.32,1.,smoothstep(13.,34.,threshold))); 
   outgoingLight=mix(outgoingLight,street,1.-figure.a);
 }
`;
import { ShaderChunk } from './three.module.min.js';

// A single clock drives both faces. No per-frame canvas or texture uploads.
export const clock={value:0};

const atmosphere=`
uniform float seconds;
${weather}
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
 ${scenery}
 float lamp=length(p-lampCenter);
 float flame=.96+.29*sin(seconds*4.4)+.19*sin(seconds*7.6)+.11*sin(seconds*12.1);
 outgoingLight+=vec3(1.,.49,.105)*flame*(1.6*exp(-lamp*lamp*.085)+.55*exp(-lamp*.066));
 // The map alpha carries the lit lancet windows, independent of stone wear.
 outgoingLight+=lunar*vec3(1.,.54,.18)*(1.-pigment.a)*(1.12+.84*sin(seconds*1.27+p.x*.11+p.y*.047));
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
