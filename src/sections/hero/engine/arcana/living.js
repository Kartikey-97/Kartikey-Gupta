import {openings,solar,eclipse,belfry} from './scenery';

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
vec3 opening(vec3 surface,vec2 p,vec4 bounds,vec2 plane,vec4 motion,float seed){
 vec2 q=p-bounds.xy;
 q.y-=plane.y*q.x;
 q.x/=plane.x;
 float w=bounds.z,h=bounds.w*.5;
 if(abs(q.x)>w+10.||abs(q.y)>h+10.)return surface;
 float phase=seconds/motion.x+motion.y;
 float cycle=fract(phase);
 // Change the stop angle only while closed. Offset the second hinge.
 float angle=radians(motion.z)*(.79+.27*hash21(vec2(floor(phase),seed)));
 float delay=q.x<0.?.0:.046;
 float turn=smoothstep(.05+delay,.22+delay,cycle)*
   (1.-smoothstep(motion.w-delay,motion.w+.17-delay,cycle));
 float swing=1.-cos(angle*turn);
 if(seed<2.){
   // A fixed tracery fanlight above two recessed oak leaves.
   float x=abs(q.x),spring=-h+1.5*w;
   float t=1.-sqrt(min(1.,x/w));
   float arch=spring-w*t*(2.-.5*t);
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
   float secondary=(seed<1. ? q.x>0. : q.x<0.) ? .38 : 1.;
   float gap=w*secondary*swing;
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
 float gap=w*swing;
 float t=1.-sqrt(min(1.,abs(q.x)/w));
 float arch=-h+w*(1.5-t*(2.-.5*t));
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
 if(lunar<.5 && p.y>625. && p.y<858.){
   // One train of swells crosses the inlet. Perspective compresses the spacing
   // towards the horizon. A slight angle lets the left shore lead the right.
   float travel=clamp((p.y-626.)/150.,0.,1.); // horizon to foreground
   float delay=travel*(5.8-1.65*travel)+.00065*(p.x-300.);
   float swellTime=seconds-delay;
   float t=mod(swellTime+1.7,5.6)-1.7;
   float strength=.91+.09*sin(swellTime*1.54);

   if(pigment.a<.99){
     float depth=clamp((p.y-626.)/232.,0.,1.);
     vec2 uv=vec2(p.x/(9.+depth*17.),log(1.+depth*5.)*46.);
     float wave=swell(uv+vec2(seconds*.51,-seconds*1.22));
     float chop=swell(uv*vec2(1.75,1.27)+vec2(-seconds*.42,-seconds*.7));
     // A broken light path widens toward the viewer with the wave spacing.
     float offset=p.x-sun.x+(chop-.5)*(12.+38.*depth);
     float reflection=exp(-abs(offset)/(34.+depth*72.));
     float core=exp(-abs(offset)/(9.+depth*27.));
     float sparkle=smoothstep(.57,.86,wave*.63+chop*.37);
     vec3 sea=outgoingLight*vec3(1.04,.96,.77)*(.64+wave*.57);
     sea+= (1.-smoothstep(742.,835.,p.y))*vec3(1.,.66,.22)*(.016+sparkle*(.10+reflection*1.07));
     sea+=vec3(1.,.79,.42)*core*(.36+.64*pulse)*
          (.075+.98*smoothstep(.43,.76,wave*.75+chop*.25));
     // A low crest on open water leads into the breaking edge.
     float ridge=t+.22*(wave-.5)+.09*(chop-.5);
     float rise=exp(-ridge*ridge*31.)-.38*exp(-pow(abs(ridge-.24),2.)*20.);
     sea*=1.+rise*strength*(.12+.26*wave);
     sea*=1.-smoothstep(776.,840.,p.y);
     outgoingLight=mix(outgoingLight,sea,clamp((1.-pigment.a)*2.,0.,1.));
   }
   // Positive distance points into the water. The blue channel uses plate
   // coordinates with a 600-unit vertical offset, independent of the sky.
   if(p.y>628. && p.y<793. && abs(p.x-300.)>77.){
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
 }
 if(lunar>.5 && p.y>410. && p.y<814.){
   vec3 street=outgoingLight;
   if(p.y>570. && p.y<790. && abs(p.x-300.)>155.){
   ${openings.map(({bounds,scale=1,slope=0,motion},i)=>
     'street=opening(street,p,vec4('+bounds+'),vec2('+scale+','+slope+'),vec4('+motion+'),'+i+'.);').join('\n')}
   }
   vec2 drift=p*vec2(.011,.032)+vec2(seconds*.105,seconds*.013);
   float vapor=.58*swell(drift)+.28*swell(drift*2.22-vec2(seconds*.26,0.))+.14*swell(drift*4.8);
   float heightMask=smoothstep(418.,615.,p.y)*(1.-smoothstep(746.,812.,p.y));
   float density=heightMask*smoothstep(0.,.94,vapor)*.76*smoothstep(24.,58.,min(p.x,600.-p.x));
   vec3 fogColor=vec3(.32,.31,.29)+vec3(.21,.17,.105)*(1.-smoothstep(0.,225.,abs(p.x-300.)));
   float threshold=length(vec2((abs(p.x-303.)-183.)*.9,(p.y-753.)*.68));
   // Pool the mist around the stone sills, leaving the bridge and traveler clear.
   float sill=abs(abs(p.x-303.)-183.);
   float lowFog=(1.-smoothstep(18.,76.,sill))*smoothstep(710.,774.,p.y)*
     (1.-smoothstep(784.,812.,p.y))*(.10+.24*vapor);
   float wallMist=mix(.55,1.,smoothstep(125.,234.,min(p.x,600.-p.x)));
   street=mix(street,fogColor,density*wallMist*mix(.39,1.,smoothstep(13.,34.,threshold)));
   street=mix(street,fogColor*.69,lowFog);
   outgoingLight=mix(outgoingLight,street,1.-figure.a);
 }
`;


// A single clock drives both faces. No per-frame canvas or texture uploads.
export const clock={value:0};
export const hands={value:new Float32Array(2)};

const atmosphere=`
uniform float cardFade;
uniform float seconds;
uniform vec2 dialAngles;
float handMask(vec2 q,float angle,float reach,float width,float aa){
 vec2 axis=vec2(sin(angle),-cos(angle));
 float edge=length(q-axis*clamp(dot(q,axis),0.,reach));
 return 1.-smoothstep(width-aa,width+aa,edge);
}
${weather}
uniform float lunar;
uniform sampler2D cloudMap;
uniform sampler2D figureMap;
uniform sampler2D cloudRelief;
uniform sampler2D figureRelief;
uniform float figureScale;
uniform float motion;
vec2 travelerUV(vec2 local,vec2 breath,float gust,float swing){
 vec2 cloth=local-breath*smoothstep(12.,37.,-local.y+max(0.,local.x-12.));
 // Two travelling waves trail away from the clasp. The free ends lag
 // behind each other and the fabric catches occasional stronger gusts.
 float loose=motion*smoothstep(8.,51.,-cloth.x);
 float wave=seconds*3.15+cloth.x*.149+cloth.y*.058;
 // The lantern hangs eleven units below the grip. Rotate the sampling
 // coordinates back into the print and the glow forward with the flame.
 float cs=cos(swing),sn=sin(swing);
 vec2 grip=vec2(27.,-40.);
 float hanging=smoothstep(16.,22.,cloth.x)*smoothstep(-40.,-37.,cloth.y);
 cloth=mix(cloth,grip+mat2(cs,-sn,sn,cs)*(cloth-grip),hanging);
 float ripple=sin(wave)+.32*sin(wave*1.72+seconds*.61);
 cloth-=loose*gust*vec2(1.35*cos(wave)+.5*sin(seconds*2.),4.4*ripple);
 return (cloth+vec2(60.,80.))/vec2(110.,90.);
}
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
 vec2 sun=mix(vec2(${solar.x}.,${solar.y}.),vec2(${eclipse.x}.,${eclipse.y}.),lunar);
 float radius=length(p-sun);
 float disk=${solar.radius}.;
 float safeEdge=smoothstep(32.,85.,min(p.x,600.-p.x));
 float clouds=smoothstep(94.,198.,p.y)*(1.-smoothstep(329.,411.,p.y))*
   mix(smoothstep(78.,134.,radius),1.,lunar)*safeEdge;
 vec4 pigment=texture2D(map,vMapUv);
 vec4 carved=texture2D(normalMap,vec2(vMapUv.x,1.-vMapUv.y));
 vec2 bank=vec2(0.);
 if(p.y<440.){
   // Offset the banks in plate units. The disk and outer frame stay anchored.
   float phase=.49*seconds+.012*p.y;
   vec2 wind=vec2(13.*sin(phase)+3.*sin(.76*seconds+.021*p.y),
                  3.6*cos(phase+p.x*.014)+1.2*sin(.83*seconds+p.x*.026));
   if(lunar>.5)wind=vec2(22.*sin(.32*seconds+.021*p.y),1.3*sin(phase));
   const vec2 extent=vec2(600.,440.);
   // Sample every engraved feature at its original coordinates. Only
   // the separate cloud ink (red) and coverage (green) travel with the wind.
   vec2 bankUV=(p+clouds*wind)/extent;
   bank=texture2D(cloudMap,bankUV).rg;
   carved=mix(carved,texture2D(cloudRelief,bankUV),bank.g);
 }
 // Work in local units measured from the heels. Keep the hand and lamp
 // together while the shoulders rise and fall above the stationary legs.
 vec2 local=(p-vec2(300.,766.))/figureScale;
 vec2 breath=motion*vec2(.53*sin(seconds*1.37),.8*sin(seconds*1.94));
 float gust=.81+.19*sin(seconds*1.17);
 float swing=motion*gust*(.145*sin(3.15*seconds-2.8)+.046*sin(1.17*seconds-.6));
 vec2 lampCenter=vec2(300.,766.)+figureScale*(vec2(27.,-40.)+breath+11.*vec2(-sin(swing),cos(swing)));
 vec2 clothUV=vec2(0.);
 vec4 figure=vec4(0.);
 float ink=0.;
 if(abs(local.x)<66. && local.y> -90. && local.y<19.){
   float loose=motion*smoothstep(8.,51.,-local.x);
   float wave=seconds*3.15+local.x*.149+local.y*.058;
   clothUV=travelerUV(local,breath,gust,swing);
   figure=texture2D(figureMap,clothUV);
   carved=mix(carved,texture2D(figureRelief,clothUV),figure.a);
   ink=max(0.,(figure.r*255.-8.)/247.);
   ink*=1.+loose*.22*cos(wave);
 }
 float cloudCover=bank.g;
 bank=vec2(figure.a>0.?ink:bank.r,max(figure.a,cloudCover));
 pigment.a=mix(pigment.a,1.,figure.a);
 float f=bank.r;
 float artInk=mix(max(0.,(pigment.r*255.-8.)/247.),f,bank.g);
 vec3 tint=mix(vec3(14.,13.,14.),vec3(8.,15.,25.),lunar);
 tint+=artInk*mix(vec3(223.,172.,103.),vec3(223.,199.,156.),lunar)+artInk*artInk*vec3(0.,17.,23.);
 pigment.rgb=pow(max(tint/255.,vec3(0.)),vec3(2.2));
 diffuseColor.rgb*=pigment.rgb;
 vec3 reliefNormal=carved.rgb*2.-1.;
 reliefNormal.xy*=1.68;
 // Two narrow tooling grooves around the corona. Only the sloped lips
 // catch light. Clouds crossing the engraving conceal it.
 vec2 delta=p-sun;
 vec2 groove=radius-vec2(89.,122.);
 vec2 bevel=groove*exp(-groove*groove*.63);
 float tooling=(bevel.x+.65*bevel.y)*(1.-cloudCover)*safeEdge;
 reliefNormal.xy+=tooling*vec2(delta.x,-delta.y)/max(1.,radius);
 float cavity=clamp(carved.a*1.22,.5,1.15);
 float foilInk=smoothstep(.28,.72,artInk);
`;

const finish=`
 vec3 gold=mix(vec3(1.,.64,.28),vec3(1.,.83,.62),lunar);
 // Keep the steeper facets reflective even in dark ink. At oblique
 // angles they pick up the studio panels across the whole illustration.
 vec3 sheetN=normalize(sheetNormal);
 float grazing=1.-clamp(dot(sheetN,normalize(vViewPosition)),0.,1.);
 float slope=dot(normal-sheetN,vec3(-.78,.59,.20));
 float foreground=smoothstep(575.,823.,p.y);
 float shadowFloor=mix(.22,.58,foreground);
 float inkLight=mix(shadowFloor,1.,smoothstep(.01,.19,artInk));
 vec3 reflected=totalSpecular*(1.-metalnessFactor);
 outgoingLight=(outgoingLight-reflected)*inkLight*cavity;
 outgoingLight+=reflected*mix(.32,1.35,smoothstep(.04,.56,grazing))*cavity;
 // Raking light catches exposed cuts, including the uninked rock seams.
 float ridge=max(0.,slope);
 outgoingLight*=clamp(1.+.72*slope,.35,1.45);
 outgoingLight+=gold*ridge*ridge*(.065+.18*artInk+.17*grazing)*cavity;
 float pulse=.5+.5*sin(seconds*1.33);
 float lit=smoothstep(.05,.54,pigment.r);
 if(p.y<444.){
   float lightField=exp(-abs(radius-disk)*.061);
   outgoingLight+=gold*lightField*(.05+.30*pulse)*lit;
   // Catch light along the upper limb, confined to the bright crescent on the reverse.
   float arc=mix(1.46,3.69,lunar)+sin(seconds*.53)*mix(1.27,.48,lunar);
   vec2 glint=p-sun-(disk+1.)*vec2(cos(arc),-sin(arc));
   float halo=exp(-length(glint)*.067);
   outgoingLight+=mix(1.,.58,lunar)*(gold*(.12+.60*lit)*halo+
     vec3(1.,.89,.62)*1.65*exp(-dot(glint,glint)*.09));
   outgoingLight+=gold*clouds*cloudCover*lit*.085*(.5+.5*sin(p.x*.029+seconds*1.32+p.y*.018));
 }
 ${scenery}
 if(p.y>548. && p.y<867. && abs(p.x-300.)<175.){
   float lamp=length(p-lampCenter);
   float flame=.96+.29*sin(seconds*4.4)+.19*sin(seconds*7.6)+.11*sin(seconds*12.1);
   vec3 firelight=vec3(1.,.49,.105)*flame;
   outgoingLight+=firelight*(1.6*exp(-lamp*lamp*.085)+.55*exp(-lamp*.066));
   // Look toward the moving flame to pick up exposed seams and sleeve edges.
   vec2 toward=(lampCenter-p)/max(lamp,1.);
   float exposed=1.-texture2D(figureMap,clothUV+toward*vec2(.016,.019)).a;
   float fabric=figure.a*(1.-smoothstep(17.,22.,local.x))*smoothstep(-57.,-46.,local.y);
   // The lamp moves in plate space, where down is positive. Light only
   // the side of each fold facing it and keep the troughs dark.
   vec3 lampDir=normalize(vec3(toward.x,-toward.y,.24));
   float facing=max(0.,dot(normalize(reliefNormal),lampDir));
   outgoingLight+=firelight*fabric*exp(-lamp*.036)*
     (.014+.24*ink+.44*exposed+.32*facing*facing);
   // Foreshorten the pool of light on the bridge or rocky ledge.
   vec2 pool=(p-vec2(lampCenter.x,774.+(lampCenter.y-710.)*.09))/vec2(41.,10.);
   float ground=smoothstep(764.,771.,p.y)*(1.-figure.a)*pigment.a;
   outgoingLight+=firelight*ground*exp(-dot(pool,pool))*(.035+.18*lit);
   // Invert the projection from the heels onto the paving. Sample the same
   // moving print as the figure, with a wider penumbra away from the boots.
   if(p.y>=766. && p.y<836. && abs(p.x-300.)<140.){
     float run=p.y-766.;
     float reach=run/figureScale;
     float drift=mix(-.39,.34,lunar);
     vec2 source=vec2(local.x-reach*drift,-reach*2.2);
     vec2 uv=travelerUV(source,breath,gust,swing);
     vec2 blur=vec2(.003+.00037*run,.003+.0006*run);
     float silhouette=texture2D(figureMap,uv).a*.36;
     silhouette+=.16*(texture2D(figureMap,uv+vec2(blur.x,0.)).a+
       texture2D(figureMap,uv-vec2(blur.x,0.)).a+
       texture2D(figureMap,uv+vec2(0.,blur.y)).a+
       texture2D(figureMap,uv-vec2(0.,blur.y)).a);
     float shade=smoothstep(.08,.94,silhouette)*(1.-smoothstep(35.,70.,run));
     float boots=length(vec2(abs(local.x)-7.,local.y*2.));
     float contact=exp(-boots*boots*.045);
     float bounce=flame*exp(-dot(pool,pool))*.34;
     outgoingLight*=1.-max(contact*.77,shade*(.67-bounce))*(1.-figure.a)*pigment.a;
   }
 }
 // The map alpha carries the lit lancet windows, independent of stone wear.
 outgoingLight+=lunar*vec3(1.,.54,.18)*(1.-pigment.a)*(1.12+.84*sin(seconds*1.27+p.x*.11+p.y*.047));
 float valley=smoothstep(488.,615.,p.y)*(1.-smoothstep(751.,788.,p.y))*safeEdge;
 if(valley>0.){
   float motes=specks(p,68.-11.*lunar,24.-lunar*40.)+.48*specks(p,52.-9.*lunar,14.-lunar*23.);
   outgoingLight+=mix(vec3(1.,.49,.10),vec3(.72,.85,1.),lunar)*motes*valley*(1.-figure.a);
 }
 // Use card coordinates so the mirrored tower still reads clockwise.
 vec2 dial=(p-vec2(${belfry.x-belfry.scale*belfry.dialX},${belfry.y+belfry.scale*belfry.dialY}))/${belfry.scale};
 float aa=max(.12,.53*length(fwidth(dial)));
 if(lunar>.5 && dot(dial,dial)<144.){
   // Backlight the glass beneath the dark hands and hour marks.
   outgoingLight+=vec3(.21,.126,.047)*lit*(1.-smoothstep(8.,12.,length(dial)));
   float hour=handMask(dial,dialAngles.x,5.9,.87,aa);
   float minute=handMask(dial,dialAngles.y,9.2,.59,aa);
   outgoingLight=mix(outgoingLight,vec3(.012,.009,.006),max(hour,minute));
   outgoingLight=mix(outgoingLight,vec3(.65,.39,.13),1.-smoothstep(.81-aa,.81+aa,length(dial)));
 }
 // Grazing reflection from a long studio strip restricted to the gilding.
 vec3 eye=normalize(vViewPosition);
 vec3 foilNormal=normalize(mix(normalize(vNormal),normal,.35));
 float strip=dot(foilNormal,vec3(.84,.36,0.))*2.9+
   dot(eye,vec3(.8,.4,0.))*1.7+(p.x+.42*p.y-493.)*.002;
 outgoingLight+=gold*metalnessFactor*.32*exp(-strip*strip*24.);
 // The reverse's occulting disk is offset to expose the crescent.
 // Leave drifting clouds in front of the black silhouette.
 float shadowRadius=length(p-sun-lunar*vec2(11.,-7.));
 outgoingLight*=mix(smoothstep(disk-5.,disk-.6,shadowRadius),1.,cloudCover);
 // Tiny fixed variations in foil transfer along the perimeter.
 vec2 edgeDist=min(p,vec2(600.,920.)-p);
 if(min(edgeDist.x,edgeDist.y)<26.){
   float wear=smoothstep(.57,.88,swell(p*.51));
   outgoingLight*=1.-.28*wear*lit;
 }
`;

export function illuminate(foil,back,cloudMap,figureMap,relief,scale,reduce){
 const fade={value:1};
 foil.customProgramCacheKey=()=> 'intaglio-light';
 foil.onBeforeCompile=shader=>{
  shader.uniforms.cardFade=fade;
  shader.uniforms.cloudMap={value:cloudMap};
  shader.uniforms.figureMap={value:figureMap};
  shader.uniforms.cloudRelief={value:relief.cloud};
  shader.uniforms.figureRelief={value:relief.figure};
  shader.uniforms.figureScale={value:scale};
  shader.uniforms.motion={value:reduce?0:1};
  shader.uniforms.seconds=clock;
  shader.uniforms.dialAngles=hands;
  shader.uniforms.lunar={value:back?1:0};
  const sheet='varying vec3 sheetNormal;\n';
  shader.vertexShader=sheet+shader.vertexShader.replace('#include <beginnormal_vertex>',
    '#include <beginnormal_vertex>\n sheetNormal=normalMatrix*vec3(0.,0.,1.);');
  shader.fragmentShader=sheet+atmosphere+shader.fragmentShader
    .replace('#include <normal_fragment_maps>','normal=normalize(tbn*reliefNormal);')
    .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.78,.26,foilInk);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=.05+.81*foilInk;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=pigment.rgb;')
    .replace('#include <map_fragment>',register)
    .replace('#include <opaque_fragment>',finish+'\noutgoingLight*=cardFade;\n#include <opaque_fragment>');
 };
 return fade;
}

export function gildRim(material){
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   // U follows the length of the binding, V spans its thickness.
   float side=abs(vUv.y);
   float lineAA=max(.015,.45*fwidth(vUv.y));
   float inset=1.-smoothstep(.405-lineAA,.405+lineAA,side);
   float thread=1.-smoothstep(.055-lineAA,.055+lineAA,side);
   float grain=sin(97.*vUv.y+.55*sin(vUv.x*.17));
   grain*=1.-smoothstep(.012,.04,fwidth(vUv.y));
   float patina=.93+.047*sin(vUv.x*.081)+.023*sin(vUv.x*.34)+.05*grain;
   diffuseColor.rgb*=patina*mix(vec3(1.),vec3(.14,.102,.075),inset);
   diffuseColor.rgb+=thread*vec3(.38,.19,.045);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor+=.23*inset-.07*smoothstep(.63,.97,side);
  `);
 };
 material.defines={USE_UV:''};
 return material;
}

