import {table} from './windows.js'
import {loadWalls,bakedWall} from './wall-light.js'
import {glazing} from './glazing.js'
import {lawnTone} from './lawn.js'
import * as T from 'three'
import {get,textureArray} from './stream.js?v=map4'
import {bytes} from './transfer.js?v=mobile3'
import {updateClock} from './sun.js'
const vert=`
bool isPerspectiveMatrix(mat4 m){return m[2][3]==-1.0;}
 #include <logdepthbuf_pars_vertex>
attribute vec4 surface;
#ifndef USE_INSTANCING
 attribute float cellCode;
#endif
attribute vec4 pigment;
#ifdef LIBRARY_BOXES
 attribute vec4 lowUV;
 attribute vec4 highUV;
 attribute float boxKind;
#endif
uniform float windTime,gust;
varying vec3 pos;
varying vec3 norm;
varying vec2 texcoord;
varying vec3 albedo;
flat varying int channel;
flat varying int finish;
flat varying int plantKind;
void main(){
 finish=int(surface.w*127.+.5);channel=int(pigment.w*255.+.5);
 plantKind=finish>=23&&finish<=29?finish:0;
 if(plantKind>0)finish=5;
 pos=position;
 #ifndef USE_INSTANCING
  if(cellCode>0.){
   int high=int(cellCode)-1;
   vec3 upper=vec3(float(high&63),float((high>>6)&15),float(high>>10));
   pos=modelMatrix[3].xyz+upper*4.+position*(1./16384.);
  }
 #endif
 norm=surface.xyz;
 #ifdef USE_INSTANCING
  pos=(instanceMatrix*vec4(position,1.)).xyz;
  mat3 a=mat3(instanceMatrix);
  norm=normalize(a*(norm/max(vec3(1.e-8),vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2])))));
 #endif
 if(finish==5){
  float b=windTime*.73+pos.x*.43+pos.z*.17;
  float c=gust*(.021+.045*smoothstep(1.,9.,pos.y));
  pos.x+=c*(sin(b)+.36*sin(b*1.86+pos.y));
  pos.z+=c*.63*cos(.41+b*1.22);
 }
 albedo=4.*pigment.rgb*pigment.rgb;
 #ifdef LIBRARY_BOXES
  finish=int(boxKind+.5);
  vec4 sampleUV=mix(lowUV,highUV,vec4(position.x,1.-position.z,1.-position.z,position.y));
  texcoord=channel==0?vec2(0.,1.):vec2(abs(norm.x)>.5?sampleUV.y:sampleUV.x,1.-(abs(norm.y)>.5?sampleUV.z:sampleUV.w));
 #else
  texcoord=vec2(uv.x,1.-uv.y);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 #include <logdepthbuf_vertex>
}
`
const common=`
precision highp sampler2DArray;
precision highp sampler2DShadow;
uniform highp sampler2DArray maps;
uniform highp sampler2DArray normalTiles;
uniform sampler2D skyPhoto,ambience,lawn,lightPools;
uniform highp sampler2DShadow shadeMap;
uniform mat4 shadowMatrix;
uniform vec2 shadowSize;
uniform float hour,light,dusk,lamps,windTime,shadePower,disc,season;
uniform vec4 climate;
uniform vec3 sunDir,sunCol,skyFill,air,blue;
uniform vec3 averages[18];
float sat(float n){return clamp(n,0.,1.);}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec2 latlong(vec3 d){return vec2(.5+atan(d.z,d.x)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989);}
// Heights in sine of elevation. Match the aerial-perspective terminus at h=0.
// Low-angle sky pixels in the panorama are a constant band of retouched colour.
// Take only cloud detail, from further up on the sphere; use optical air mass
// for the blue continuum, including the untextured horizon across all azimuths.
vec3 sky(vec3 d){
 float h=sat(d.y);
 float lobe=dot(d,sunDir);
 float fair=light*(1.-.83*dusk);
 float bent=h+.114*(1.-h)*exp(-2.1*h);
 vec2 uv=vec2(.531+atan(d.z,d.x)*.159154943,.5+asin(min(.999999,bent))*.318309886);
 vec3 photo=textureLod(skyPhoto,uv,.22+1.25*exp(-h*9.)).rgb;
 // Red-to-blue ratio estimates cloud optical depth without carrying over
 // the bright matte and the dark blue undersides of the source panorama.
 float ratio=photo.r/max(.036,photo.b);
 float baseRatio=.124+.373*exp(-12.7*max(bent-.274,0.));
 float cloud=1.-exp(-3.37*max(0.,ratio-baseRatio));
 float energy=dot(photo,vec3(.23,.68,.09));
 float glow=sat(.5+.5*lobe);
 float brightSide=glow*glow*glow;
 vec3 low=exp(-vec3(6.62,4.57,2.67)*h/(1.+.28*h));
 vec3 zenith=vec3(.033,.116,.368);
 vec3 clear=zenith+(air-zenith)*low;
 clear+=vec3(.055,.084,.088)*brightSide*(1.-low);
 // Preserve the original night palette and warm sunrise/sunset rays.
 vec3 twilight=mix(air,blue,1.-exp(-4.8*h));
 vec3 col=mix(twilight,clear,fair);
 float presence=smoothstep(.072,.464,h);
 float detail=.37+.63*presence;
 float density=cloud*presence;
 vec3 white=mix(vec3(.25,.39,.614),vec3(2.89,2.72,2.62),energy*energy);
 white*=.775+.25*brightSide;
 vec3 sunset=mix(vec3(.028,.045,.084),vec3(.83,.41,.213),.24+.57*brightSide);
 vec3 cloudCol=mix(sunset,white,fair);
 col=mix(col,cloudCol,density*detail*(.792*light+.15*dusk));
 col+=vec3(.99,.31,.085)*dusk*pow(sat(lobe*.56+.44),5.)*exp(-h*5.)*.9;
 col+=vec3(.74,.55,.32)*pow(sat(lobe),75.)*(.47+.85*dusk)*smoothstep(-.12,.035,sunDir.y);
 if(climate.x>.001){
  float blanket=(.025+.975*smoothstep(.0,.35,h))*(.75+.25*light);
  vec3 cover=mix(air,blue,1.-exp(-2.61*h));
  cover*=1.+blanket*((energy-.416)*.43+.077*(cloud-.4));
  cover+=vec3(.07,.062,.057)*pow(sat(lobe),31.)*light;
  col=mix(col,cover,climate.x);
 }
 return col;
}
float shadowAt(vec3 p,vec3 n){
 if(shadePower<.002)return 1.;
 float m=shadowSize.y;
 vec3 at=p+n*(.007+.54*m);
 vec3 s=(shadowMatrix*vec4(at,1.)).xyz*.5+.5;
 float d=max(abs(s.x-.5),abs(s.y-.5));
 if(d>=.498)return 1.;
 s.z-=(.004+m*.34)/1749.;
 float b=shadowSize.x*.77;
 float c=texture(shadeMap,s)*.28;
 c+=.18*texture(shadeMap,s+vec3(b,b*.54,0.));
 c+=.18*texture(shadeMap,s+vec3(-b,-b*.54,0.));
 c+=.18*texture(shadeMap,s+vec3(-b*.54,b,0.));
 c+=.18*texture(shadeMap,s+vec3(b*.54,-b,0.));
 return mix(1.,c,shadePower*(1.-smoothstep(.423,.495,d)));
}
vec2 planUV(vec3 p){return vec2((p.x+712.)/744.,(-p.z+174.)/528.);}
float ambient(vec3 p){vec2 a=planUV(p);if(any(lessThan(a,vec2(0.)))||any(greaterThan(a,vec2(1.))))return 1.;return texture2D(ambience,a).r;}
vec3 lightPool(vec3 p){
 if(lamps<.002 || p.y>6.)return vec3(0.);
 vec2 uv=planUV(p);if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec3(0.);
 return texture2D(lightPools,uv).r*vec3(.99,.635,.275)*lamps*(.38+.77*smoothstep(4.9,.5,p.y));
}
vec3 haze(vec3 outCol,float dist,float surfaceY){
 float amount=1.-exp(-.00029*max(0.,dist-28.)*(1.-.61*smoothstep(45.,305.,cameraPosition.y)));
 if(climate.w>.0)amount=1.-(1.-amount)*exp(-climate.w*max(0.,dist-2.)*(1.-.76*smoothstep(10.,145.,cameraPosition.y)));
 // Aerial perspective grows with horizontal travel; a vertical look down should
 // never make the pavement or the overhead map disappear. The outermost
 // streets join the sky even on the wide, high-altitude camera.
 float k=1.-.88*smoothstep(.29,.90,abs(surfaceY-cameraPosition.y)/max(.01,dist));
 float skyline=smoothstep(375.,1290.,dist)*k;
 amount+= (1.-amount)*skyline*.774;
 return mix(outCol,air,min(.988,amount));
}
vec3 displayColor(vec3 c){
 vec3 t=max(vec3(0),c);
 // Soft roll-off with a neutral midtone response.
 return (t*(1.54*t+.084))/(t*(1.46*t+.596)+.128);
}
`
const frag=common+`
#include <logdepthbuf_pars_fragment>
uniform sampler2D wallCrest,cover,pondMap,horizon;
uniform vec4 pond;
uniform vec3 moisture;
uniform mat4 pondMatrix,actorMatrix;
uniform highp sampler2DShadow actorDepth;
uniform float actorShade;
uniform vec2 crestLayer;
uniform vec4 crestWest,crestEast;
varying vec3 pos;
varying vec3 norm;
varying vec2 texcoord;
varying vec3 albedo;
flat varying int channel;
flat varying int finish;
flat varying int plantKind;
vec3 detailNormal(vec3 n,vec2 p,vec3 normal){
 vec3 a=dFdx(pos),b=dFdy(pos);vec2 da=dFdx(p),db=dFdy(p);
 vec3 e=cross(b,n),f=cross(n,a);
 vec3 t=e*da.x+f*db.x;vec3 u=e*da.y+f*db.y;
 float s=inversesqrt(max(1.e-20,max(dot(t,t),dot(u,u))));
 return normalize(n*normal.z+(t*normal.x+u*normal.y)*s);
}
// Physical paving joints. The colour and normal maps are both seamless
// aggregate, so there is exactly one joint pattern, in world metres.
float pavingZ1(vec2 uv,vec2 size,float seam,bool stagger){
 vec2 g=uv/size;
 vec2 footprint=max(fwidth(g)*size,vec2(.0001));
 if(stagger)g.x+=.5*mod(floor(g.y),2.);
 vec2 d=(.5-abs(fract(g)-.5))*size;
 vec2 aa=max(vec2(.00012),footprint*.54);
 vec2 coverage=1.-smoothstep(vec2(seam)-aa,vec2(seam)+aa,d);
 coverage*=min(vec2(1.),vec2(2.*seam)/footprint);
 float joint=max(coverage.x,coverage.y);
 float variability=(hash(floor(g))-.5)*.092;
 float fade=1.-smoothstep(.03,.115,max(footprint.x,footprint.y));
 return 1.+(variability-.34*joint)*fade;
}
float paving(vec2 uv,vec2 size,float seam){
 return pavingZ1(uv,size,seam,true);
}
// The bands follow real stone courses. A screen-space footprint also filters distant oblique seams.
float bandZ1(float d,float radius,float aa){
 return 1.-smoothstep(radius-aa,radius+aa,abs(d));
}
// Puddle relief is stationary in campus coordinates. Smooth interpolation avoids a tiled grid.
float relief(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
// Impacts live in offset cells. Time only drives the expanding wave, never the pavement.
// Interpolated 3D noise, evaluated only for the near-field geology layer.
float oreNoise(vec3 v){
 float k=floor(v.z),t=fract(v.z);
 vec2 stride=vec2(23.73,-18.17);
 return mix(relief(v.xy+k*stride),relief(v.xy+(k+1.)*stride),t*t*(3.-2.*t));
}
vec3 rainRing(vec2 p,float now,float amount,float width){
 vec2 cell=floor(p);
 float seed=hash(cell);
 float clock=now*(1.51+.89*seed)+seed*31.;
 float t=fract(clock);
 vec2 id=cell+floor(clock)*vec2(.31,9.1);
 vec2 v=fract(p)-.5-.55*(vec2(hash(id+5.69),hash(id+6.39))-.5);
 float d=length(v);
 float r=.014+.199*t;
 float delta=d-r;
 float band=.013+width;
 float amplitude=(1.-smoothstep(.28,1.,t))*smoothstep(.0,.055,t)*step(hash(id+18.32),amount);
 float wave=exp(-pow(abs(delta)/band,2.))-.48*exp(-pow(abs(delta+.032)/band,2.));
 float impact=(1.-smoothstep(.015,.06,d))*(1.-smoothstep(0.,.29,t));
 return vec3(v/max(d,.001)*(wave+impact),.55*wave+impact)*amplitude;
}
float rainCover(vec3 p){
 float y=mod(texture2D(cover,planUV(p)).r*255.+.01,128.)*.5;
 return smoothstep(.6,1.86,y-p.y);
}
// Trace the reflected direction through roof and canopy envelopes sampled in 0.5 m cells.
// This keeps an entire row of panes in the same scene, independent of room lighting.
vec3 campusReflection(vec3 d,float dist){
 vec3 skyCol=sky(normalize(vec3(d.x,max(.001,d.y),d.z)));
 if(d.y>.75||dist>176.)return skyCol;
 vec3 incident=skyCol;
 float remain=1.;
 float travel=2.1;
 float lod=clamp(log2(max(1.,dist*.031)),0.,3.);
 vec3 indirect=skyFill+.31*sunCol;
 vec3 green=season>2.5?vec3(.216,.179,.128):
   season>1.5?vec3(.284,.143,.041):vec3(.071,.146,.056);
 for(int i=0;i<12;i++){
  vec3 pt=pos+d*travel;
  vec4 zone=textureLod(horizon,planUV(pt),max(lod,log2(max(1.,.071*travel))));
  vec3 cap=zone.rgb*63.75;
  float spread=.48+travel*.033;
  float solid=smoothstep(-spread,spread,cap.r-pt.y)*smoothstep(.1,.8,cap.r);
  float canopy=smoothstep(-spread,spread,cap.g-pt.y)*smoothstep(-spread,spread,pt.y-cap.b)*smoothstep(.12,.96,cap.g);
  float ground=1.-smoothstep(-.1,.36,pt.y);
  float blocked=max(max(solid,ground),canopy*(season>2.5?.37:.887));
  if(blocked>.008){
   vec3 wall=mix(vec3(.216,.209,.196),vec3(.347,.361,.37),sat(pt.y/23.));
   vec3 pigment=mix(wall,mix(vec3(.196,.185,.175),green,zone.a),ground);
   pigment=mix(pigment,green,canopy);
   vec3 col=mix(indirect*pigment,skyCol,.016+.132*sat(travel/106.));
   incident+=remain*blocked*(col-skyCol);
   remain*=1.-blocked;
   if(remain<.04)break;
  }
  travel=travel*1.328+1.45;
 }
 return max(vec3(0.),mix(incident,skyCol,smoothstep(115.,176.,dist)));
}
float personShadow(vec3 p){
 if(actorShade<=0.)return 1.;
 vec3 at=(actorMatrix*vec4(p,1.)).xyz*.5+.5;
 float edge=max(abs(at.x-.5),abs(at.y-.5));
 if(edge>.494||at.z<=0.||at.z>=1.)return 1.;
 at.z-=.00006;
 vec3 d=vec3(actorShade,actorShade*.37,0.);
 float oc=.25*(texture(actorDepth,at+d)+texture(actorDepth,at-d)+texture(actorDepth,at+vec3(-d.y,d.x,0.))+texture(actorDepth,at+vec3(d.y,-d.x,0.)));
 return mix(1.,oc,(1.-smoothstep(.405,.494,edge))*shadePower);
}
uniform highp sampler2D roomLight;
vec3 windowLight(int f,vec3 tint){
 return texelFetch(roomLight,ivec2(f,0),0).rgb;
}
${glazing}
${lawnTone}
${bakedWall}
void main(){
 if(facadePass.y>.5&&dot(vec4(pos,1.),facadePlane)<.078)discard;
 if(pond.z>.5&&pos.y<pond.y+.027)discard;
 int kind=finish;
 if(kind==31&&season>2.5)discard;
 vec3 n=normalize(norm);
 vec3 toEye=cameraPosition-pos;
 float dist=length(toEye);
 vec3 eye=toEye/max(.0001,dist);
 if(dot(n,eye)<0.)n=-n;
 float rough=.775;
 float metal=0.;
 vec3 base=albedo;
 vec2 xy=vec2(pos.x,-pos.z);
 vec2 uv=texcoord;
 bool outerStoneZ1=kind==1&&channel==29;
 bool facultyZ1=outerStoneZ1&&xy.x>=-513.8102&&xy.x<-469.42&&xy.y>=210.0698&&xy.y<229.9856&&pos.y>.101&&pos.y<.112;
 int layer=outerStoneZ1?7:(kind==1?0:channel);
 bool nameGold=kind==1&&channel==0;
 bool facingStone=kind==1&&channel>0&&channel<4;
 bool gardenPaving=kind==1&&channel>=4&&channel<=9;
 bool leaf=kind==5;
 bool evergreen=plantKind==23||plantKind==26||plantKind==27;
 if(leaf&&season>2.5&&!evergreen)discard;
 bool glass=kind>=32;
 bool road=kind==7;
 bool pavingMat=facultyZ1||kind==8||kind==10||kind==11||kind==15;
 if(road||pavingMat){
  layer=road?3:8;
  uv=xy*(road?.198:.47);
 }
 if(layer>0){
  vec4 col=texture(maps,vec3(uv,float(layer-1)));
  if(leaf||kind==12){
   if(col.a<(leaf?mix(.31,.112,smoothstep(10.,120.,dist)):.34))discard;
  }
  vec3 diffuse=col.rgb*col.rgb*(.801+.199*col.rgb);
  if((kind==21||outerStoneZ1||pavingMat||road)&&layer<=18)diffuse/=max(averages[layer-1],vec3(.045));
  base*=diffuse;
  if(layer==int(crestLayer.x)||layer==int(crestLayer.y)){
   vec4 layoutUV=layer==int(crestLayer.x)?crestWest:crestEast;
   vec2 badgeUV=vec2(uv.x,1.-uv.y)*layoutUV.xy+layoutUV.zw;
   vec4 seal=texture2D(wallCrest,badgeUV);
   if(all(greaterThanEqual(badgeUV,vec2(0.)))&&all(lessThanEqual(badgeUV,vec2(1.))))base=mix(base,seal.rgb,seal.a);
  }
  if(layer<=18&&dist<110.){
   vec3 nt=texture(normalTiles,vec3(uv,float(layer-1))).rgb;
   rough=clamp(nt.b,.37,.95);
   vec2 nn=nt.rg*2.-1.;
   n=detailNormal(n,uv,normalize(vec3(nn*vec2(.54,-.54),1.)));
  }
 }
 // B004's tiny grooves repeat every 37 mm. Blend face and edge response toward
 // the measured mean of the stone underneath as the pixel footprint broadens.
 if(kind==22){
  float px=dist*max(length(dFdx(eye)),length(dFdy(eye)));
  float integrated=smoothstep(.004,.028,px);
  vec3 plane=vec3(0.,0.,eye.z<0.?-1.:1.);
  n=normalize(mix(n,plane,integrated));
  base=mix(base,averages[6]*vec3(1.104,.99,.83),integrated);
  rough=mix(rough,.79,integrated);
 }
 if(facingStone){
  // Stable local surface projection, tonal mottling and fine mineral flecks fade below a pixel.
  vec3 axis=abs(n);
  vec2 plane=axis.y>.7?xy:axis.x>axis.z?pos.zy:pos.xy;
  float band=max(length(dFdx(plane)),length(dFdy(plane)));
  float micro=1.-smoothstep(.0011,.008,band);
  float grain=1.-smoothstep(.005,.032,band);
  float v0=relief(plane*8.3+pos.xz*.7)-.5;
  float v1=relief(plane*41.7+2.37)-.5;
  float v2=relief(plane*174.2+18.87)-.5;
  float v3=relief(plane*310.5+23.92)-.5;
  float pattern=v0*.153+v1*grain*.245+micro*(v2*.505+v3*.525);
  if(channel==1){
    base*=vec3(1.174,1.095,1.211)*(1.+pattern);
    base+=vec3(.038,.036,.032)*smoothstep(.255,.471,v2)*micro;
  }else if(channel==2){
    base*=1.+pattern*1.23;
    base+=vec3(.066,.047,.034)*smoothstep(.216,.42,v2)*micro;
  }else{
    base*=1.+pattern*.366;
    base*=1.-.156*micro*smoothstep(.256,.427,v3);
  }
  rough=channel==3?.717:.356;
 }
 if(gardenPaving){
  // These meshes use world-space mineral grain only. Never mix a generic tile grid
  // into the individual flagstones. Channel 7 is the separate banded main walk.
  float foot=max(length(dFdx(xy)),length(dFdy(xy)));
  float micro=1.-smoothstep(.0012,.007,foot);
  float fleck=1.-smoothstep(.005,.026,foot);
  float large=relief(xy*6.72)-.5;
  float mid=relief(xy*67.82+11.32)-.5;
  float small=relief(xy*265.5+8.552)-.5;
  float crystal=relief(xy*448.34-23.8)-.5;
  float variation=large*.112+mid*fleck*.235+(small*.56+crystal*.535)*micro;
  if(channel==5){
   base*=1.+variation*.36;
   rough=.568;
  }else if(channel==6){
   // Very small dark cobbles disappear smoothly into the average colour of
   // their bedding, also when the near layer has streamed out.
   base*=mix(1.,.552,smoothstep(10.,34.,dist))*(1.+variation*.8);
   rough=.855;
  }else{
   base*=1.+variation;
   base+=vec3(.038,.036,.034)*smoothstep(.232,.426,crystal)*micro;
   rough=channel==8?.651:.741;
   if(channel==7){
    vec2 size=vec2(.502,.51);
    vec2 q=(vec2(texcoord.x,1.-texcoord.y)+vec2(1.255,-5.63))/size;
    vec2 span=max(vec2(.0001),fwidth(q)*size);
    vec2 d=(.5-abs(fract(q)-.5))*size;
    vec2 aa=span*.53;
    vec2 joint=(1.-smoothstep(.0016-aa,.0016+aa,d))*min(vec2(1.),.0032/span);
    base*=1.+((hash(floor(q))-.5)*.088-.485*max(joint.x,joint.y))*(1.-smoothstep(.024,.085,foot));
   }
  }
 }
 if(nameGold){metal=.965;rough=.217;}
 if(kind==3||kind==30){rough=.36;metal=.56;}
 if(kind==4)base=mix(base,vec3(.58,.575,.53)+base*.14,.96*(1.-smoothstep(1.07,1.14,pos.y+.012*sin(pos.x*14.+pos.z*17.))));
 bool rootBedZ1=kind==1&&channel==28;
 if(kind==6||rootBedZ1){
   float texel=max(length(dFdx(xy)),length(dFdy(xy)))*548.;
   float grassMip=clamp(log2(max(1.,texel))-.25,.0,8.);
   base=lawnColor(lawn,xy,season,grassMip);
   if(rootBedZ1){
     // The UV domain follows the surveyed root spread. The rim exactly matches the adjacent live grass.
     float radius=length(texcoord*2.-1.);
     float nearDetail=1.-smoothstep(6.,31.,dist);
     float wave=relief(xy*5.7)-.5;
     float dust=relief(xy*22.31+vec2(31.51,4.731))-.5;
     float grains=(relief(xy*183.8+vec2(7.53,9.81))-.5)*nearDetail;
     float fade=1.-smoothstep(.71,.975,radius);
     float patchiness=1.-smoothstep(.16,.859,radius-wave*.64-dust*.55-grains*.34);
     vec3 loam=albedo*max(.45,.952+wave*.344+dust*.377+grains*.64);
     vec3 dry=mix(base*vec3(1.24,.89,.67),loam,.39);
     base=mix(base,mix(dry,loam,patchiness),fade*clamp(.22+patchiness*.87+dust*.32,.0,1.));
     rough=.93;
   }
 }

 // M744_Z · the same whole bays and floor coordinates as the editable Blender UVs.
 bool district=kind==1&&channel>=14&&channel<=23;
 float urbanPane=0.,roomKey=0.;
 if(district){
  vec2 sizeBay=vec2(.3,.28);
  vec3 glassTone=vec3(.08,.13,.19),trimTone=vec3(.59);
  if(channel==14){sizeBay=vec2(0.2950,0.2740);glassTone=vec3(0.05448,0.11697,0.18782);trimTone=vec3(0.39676,0.29614,0.22323);}
  else if(channel==15){sizeBay=vec2(0.3000,0.2995);glassTone=vec3(0.06125,0.11444,0.17465);trimTone=vec3(0.70838,0.58408,0.48515);}
  else if(channel==16){sizeBay=vec2(0.3200,0.2780);glassTone=vec3(0.05286,0.10946,0.16827);trimTone=vec3(0.52100,0.48515,0.40724);}
  else if(channel==17){sizeBay=vec2(0.4450,0.3210);glassTone=vec3(0.06301,0.13843,0.20864);trimTone=vec3(0.67244,0.67244,0.61721);}
  else if(channel==18){sizeBay=vec2(0.3750,0.3420);glassTone=vec3(0.04817,0.10462,0.16203);trimTone=vec3(0.64448,0.55201,0.41254);}
  else if(channel==19){sizeBay=vec2(0.2600,0.2880);glassTone=vec3(0.05286,0.09990,0.13563);trimTone=vec3(0.83077,0.73046,0.61050);}
  else if(channel==20){sizeBay=vec2(0.4810,0.4125);glassTone=vec3(0.08228,0.17789,0.28315);trimTone=vec3(0.50289,0.55834,0.59062);}
  else if(channel==21){sizeBay=vec2(0.3815,0.3575);glassTone=vec3(0.05951,0.10946,0.16203);trimTone=vec3(0.69387,0.60383,0.50888);}
  else if(channel==22){sizeBay=vec2(0.3450,0.1630);glassTone=vec3(0.08650,0.14126,0.16827);trimTone=vec3(0.27468,0.28744,0.27468);}
  else if(channel==23){sizeBay=vec2(0.2295,0.3940);glassTone=vec3(0.03955,0.08438,0.14126);trimTone=vec3(0.66539,0.52712,0.35153);}
  vec2 grid=vec2(texcoord.x,1.-texcoord.y);
  vec2 aa=clamp(.65*fwidth(grid),vec2(.001),vec2(.49));
  vec2 center=abs(fract(grid)-vec2(.5,.538));
  vec2 cut=1.-smoothstep(sizeBay-aa,sizeBay+aa,center);
  vec2 edge=1.-smoothstep(sizeBay+.021-aa,sizeBay+.021+aa,center);
  float clear=1.-smoothstep(.124,.619,max(aa.x,aa.y));
  float opening=mix(4.*sizeBay.x*sizeBay.y,cut.x*cut.y,clear);
  float trim=max(0.,edge.x*edge.y-cut.x*cut.y)*clear;
  float m1=1.-smoothstep(.012-aa.x,.012+aa.x,center.x);
  float m2=1.-smoothstep(.010-aa.y,.010+aa.y,abs(fract(grid.y)-.538-sizeBay.y*.44));
  float transom=max(m1,m2)*(1.-smoothstep(.002,.05,max(aa.x,aa.y)));
  float bandY=(channel==17||channel==18||channel==20)?.118:.048;
  float ledge=(1.-smoothstep(bandY-aa.y,bandY+aa.y,fract(grid.y)))*clear;
  vec2 across=vec2(n.z,-n.x);
  roomKey=hash(floor(grid)+vec2(floor(dot(xy,vec2(n.x,-n.z))*.76),float(channel)*5.119));
  float roll=relief(xy*.033);
  float occl=mix(.69,1.,smoothstep(.1,3.4,pos.y));
  base=mix(base,trimTone,ledge);
  base=mix(base,vec3(.526,.535,.534),sat(trim));
  float horizon=.66+.36*smoothstep(2.,26.,pos.y)+.087*roll;
  vec3 tint=glassTone*horizon*mix(1.,.76+roomKey*.49,clear);
  tint*=mix(1.,.72+.42*fract(grid.y),clear);
  tint+=air*.047*pow(1.-sat(dot(n,eye)),3.);
  tint=mix(tint,vec3(.31,.34,.35),transom*.81);
  base=mix(base,tint,opening)*occl;
  urbanPane=opening*(1.-transom);
  rough=mix(.77,.38,urbanPane);
 }
 bool crown=kind==1&&channel==24;
 if(crown){
  float l=relief(xy*1.57+pos.y*.6);
  float r=relief(xy*5.13+pos.y*2.3);
  float value=l*.57+r*.43;
  base*=.54+value*.84+.095*n.y;
  if(season<.5)base*=vec3(1.06,1.18,.86);
  if(season>1.5&&season<2.5)base=mix(base,vec3(.39,.164,.043),.49*relief(xy*.124));
  if(season>2.5){
   if(value<.57&&dist<510.)discard;
   base=mix(vec3(.124,.107,.084),base,.22);
  }
 }
 if(kind==1&&channel==25){
   vec3 lawnZ=lawnColor(lawn,xy,season,clamp(log2(max(1.,max(length(dFdx(xy)),length(dFdy(xy)))*548.))-.25,.0,8.));
   base=mix(lawnZ*.92,base,.28+.28*smoothstep(45.,250.,dist))*(.845+.248*relief(xy*.14));
 }
 if(kind==1&&channel==26){
   base*=paving(xy,vec2(.4,.2),.0028)*(.884+.152*relief(xy*.85));
 }
 if(kind==1&&channel==27)base=mix(base,air,.39);

 if(kind==16)base*=.91+.09*sin(xy.y*.72)+.03*sin(xy.x*9.);
 // Y: courses cut in Blender, grain only.
 if(kind==1&&channel>=10&&channel<=13){
   float footprint=max(length(dFdx(pos)),length(dFdy(pos)));
   float crystal=1.-smoothstep(.0014,.009,footprint);
   float speckle=1.-smoothstep(.007,.041,footprint);
   float grain=1.-smoothstep(.026,.119,footprint);
   if(channel==12){
     float tint=(relief(xy*6.33)-.5)*.087;
     tint+=speckle*(relief(xy*54.6+2.63)-.5)*.173;
     tint+=crystal*(relief(xy*292.7-18.8)-.5)*.485;
     base*=1.+tint;
     rough=.784;
   }else if(channel==11){
     vec3 an=abs(n);
     vec2 tile=an.y>.7?xy:an.x>an.z?pos.zy:pos.xy;
     float pepper=(relief(tile*91.72)-.5)*speckle;
     float fine=(relief(tile*236.3)-.5)*crystal;
     base*=1.+(relief(tile*6.478)-.5)*.103+pepper*.452+fine*.87;
     base+=vec3(.068,.057,.055)*smoothstep(.21,.41,pepper+.101*fine);
     rough=.389;
   }else if(grain>.001){
     vec3 p=pos+vec3(305.,-1.,-12.);
     float m0=oreNoise(p*5.35)-.5;
     float m1=oreNoise(p*27.6+vec3(5.,8.,7.))-.5;
     float m2=oreNoise(p*123.4)-.5;
     float m3=oreNoise(p*311.8+8.22)-.5;
     float veins=m0*.19+(m1*.34+m2*.54)*speckle+m3*.74*crystal;
     if(channel==13){
       float riff=oreNoise(p*vec3(4.,24.,4.)-m0*3.);
       veins+=.16*(riff-.5);
     }
     float bump=grain*.0032*m0+speckle*.0015*m1+crystal*.00063*m2;
     vec3 dp1=dFdx(pos),dp2=dFdy(pos);
     vec3 r1=cross(dp2,n),r2=cross(n,dp1);
     float det=dot(dp1,r1);
     vec3 grad=(dFdx(bump)*r1+dFdy(bump)*r2)*sign(det)/max(1.e-8,abs(det));
     n=normalize(n-clamp(grad,vec3(-.17),vec3(.17)));
     base*=1.+veins*grain;
     base+=vec3(.045,.043,.038)*smoothstep(.262,.441,m2)*speckle;
     rough=clamp(.803+.12*m1,.688,.894);
   }
 }
 if(kind==13){
  float g=texture(maps,vec3((pos.xy+pos.zy)*1.39,5.)).g;
  base*=.51+.83*g;
 }
 if(kind==18)base*=vec3(1.04,.965,.86)*(.95+.07*sin(pos.y*379.+sin(xy.x*8.3)*1.8));
 if(pavingMat){
  if(kind==15){
   // Geometry / Position, ABS(PINGPONG) thresholds and extents from the two Blender brick nodes.
   vec2 site=xy-vec2(-329.36,251.22);
   vec2 radius=vec2(4.44,3.33);
   vec2 d=abs(mod(site+radius,radius*2.)-radius);
   vec2 aa=clamp(fwidth(xy)*.56,vec2(.00035),vec2(.6));
   float band=max(bandZ1(d.x,.222,aa.x),bandZ1(d.y,.222,aa.y));
   band*=float(abs(site.x)<18.72&&site.y<21.85);
   vec3 average=mix(vec3(.596,.552,.43),vec3(.205,.328,.424),band);
   base*=average/max(albedo,vec3(.04));
   base*=pavingZ1(site,vec2(.222),.0029,false);
  }else if(facultyZ1){
   vec2 uvLocal=xy-vec2(-513.81,210.07);
   vec2 aa=clamp(fwidth(xy)*.56,vec2(.0004),vec2(.54));
   float band=0.;
   band=max(band,bandZ1(uvLocal.x-6.20,.20,aa.x)*bandZ1(uvLocal.y-9.20,7.20,aa.y));
   band=max(band,bandZ1(uvLocal.x-15.00,.20,aa.x)*bandZ1(uvLocal.y-5.20,2.00,aa.y));
   band=max(band,bandZ1(uvLocal.x-15.00,.20,aa.x)*bandZ1(uvLocal.y-14.80,2.00,aa.y));
   band=max(band,bandZ1(uvLocal.x-23.80,.20,aa.x)*bandZ1(uvLocal.y-12.00,4.80,aa.y));
   band=max(band,bandZ1(uvLocal.x-32.60,.20,aa.x)*bandZ1(uvLocal.y-7.20,3.20,aa.y));
   band=max(band,bandZ1(uvLocal.x-41.40,.20,aa.x)*bandZ1(uvLocal.y-7.20,3.20,aa.y));
   base*=mix(vec3(.414,.411,.388),vec3(.144,.147,.139),band)/max(albedo,vec3(.04));
   base*=paving(uvLocal.yx,vec2(.8,.4),.0023);
  }else{
   vec2 dims=kind==10?vec2(.20,.10):vec2(.60,.30);
   base*=paving(kind==11?xy.yx:xy,dims,kind==10?.0017:.0029);
  }
 }
 if(leaf){
  base*=vec3(.937,.91,.902);
  base+=dot(base,vec3(.26,.66,.08))*vec3(.057,.014,.072);
  float v=dot(base,vec3(.26,.66,.08));
  float fleck=sin(pos.x*.92+pos.y*1.1)*cos(pos.z*.89+pos.y*.53);
  if(season<.5){
    base*=vec3(1.17,1.19,.96);
    if((plantKind==29||plantKind==28)&&fleck>-.28)base=mix(base,vec3(1.0,.566,.651)*(.32+v*2.2),.86);
    if(plantKind==24)base=mix(base,v*vec3(.77,1.5,.32),.68);
  }else if(season>1.5&&season<2.5){
    if(!evergreen){
     vec3 copper=mix(vec3(2.13,.48,.082),vec3(1.12,.91,.22),smoothstep(-.48,.5,fleck));
     if(plantKind==24)copper=vec3(2.8,1.76,.083)*(.95+.19*fleck);
     if(plantKind==25)copper=vec3(2.37,.192,.063);
     base=mix(base,copper*(.026+v*1.15),.925);
    }else base*=vec3(1.23,.91,.853);
  }else if(season>2.5)base*=vec3(1.,.75,1.08);
 }
 float rain=climate.y,winter=climate.z;
 float upFace=max(0.,n.y);
 float snow=0.;
 if(winter>.001&&!glass&&kind!=14&&kind!=2){
  float variation=texture2D(lawn,xy*.093+pos.y*.02).r;
  float deposit=smoothstep(.42,.91,upFace);
  if(leaf)deposit=mix(deposit,.85,.43*smoothstep(.32,.52,variation));
  float amount=road?.32:(pavingMat||gardenPaving)?.61:(kind==6||rootBedZ1)?.97:.89;
  snow=deposit*winter*clamp(amount+variation*.72-.17,0.,1.);
  base=mix(base,vec3(.835,.893,.97)*(.87+.3*variation),snow);
 }
 float film=moisture.x;
 float ground=0.;
 float pool=0.;
 vec3 wave=vec3(0.);
 vec2 waviness=vec2(0.);
 bool hardscape=road||pavingMat||(pos.y<.37&&!leaf&&!glass&&kind!=6&&kind!=14&&kind!=4);
 if(film>.001&&pond.z<.5&&facadePass.y<.5&&hardscape&&upFace>.78){
  float exposed=1.-rainCover(pos);
  float footprint=max(length(dFdx(pos)),length(dFdy(pos)));
  float drainage=.545*relief(xy*.46)+.296*relief(mat2(.88,.47,-.47,.88)*xy*1.21)+.159*relief(xy*4.28);
  ground=exposed*smoothstep(.78,.94,upFace)*film;
  float level=moisture.y*(road?1.:pavingMat?.94:.88);
  float puddle=smoothstep(.814-level*.337,.879-level*.337,drainage);
  pool=exposed*puddle*smoothstep(.04,.64,level)*(1.-smoothstep(26.,85.,dist));
  if(rain>.04&&dist<17.){
   float close=1.-smoothstep(.009,.037,footprint);
   vec2 a=xy*2.05;
   wave=rainRing(a,moisture.z,.75*rain,footprint*.95);
   wave+=rainRing(mat2(.82,-.572,.572,.82)*a*1.38+12.288,moisture.z*1.09,rain*rain*.59,1.14*footprint);
   wave+=rainRing(a*2.177-92.1,moisture.z*1.52,rain*.43,footprint*1.83)*.47;
   wave*=close*exposed*(.227+.773*pool);
  }
  waviness=(n.xz*(road?.29:.207)+wave.xy*.085)*(.96-.51*pool);
  base*=mix(1.,mix(.55,.29,pool),ground);
  rough=mix(rough,mix(.33,.147,pool),ground);
 }else if(film>.001&&!glass){
  float wet=leaf?.81:(kind==6||rootBedZ1)?.666:mix(.897,.68,upFace);
  base*=mix(1.,wet,film);
  rough=mix(rough,.38,upFace*film);
 }
 float ndl=dot(n,sunDir),ndv=max(dot(n,eye),.001);
 float shadow=min(shadowAt(pos,n),personShadow(pos));
 float so=wallContact(normalize(norm)*sign(dot(norm,eye)),dist,base,kind,glass);
 float ao=mix(ambient(pos),1.,smoothstep(0.,7.6,pos.y))*(1.-.778*so);
 float rim=smoothstep(.06,.84,pos.y);
 float openSky=.76+.24*n.y;
 vec3 bounce=skyFill*mix(vec3(.84,.79,.69),vec3(1.),.5+.5*n.y)*openSky;
 float lambert=max(ndl,0.);
 if(leaf){lambert=.18+.80*abs(ndl);bounce+=skyFill*.29;}
 vec3 indirect=mix(vec3(1.065,1.02,.973),vec3(.95,.986,1.036),.5+.5*n.y);
 vec3 illuminate=bounce*ao*indirect+sunCol*lambert*(.039+.961*shadow);
 illuminate+=sunCol*(.059*rim*max(0.,.7-.65*n.y))*vec3(1.,.81,.59)*ao;
 if(leaf)illuminate+=sunCol*vec3(.21,.296,.079)*pow(sat(-dot(sunDir,eye)),3.)*shadow;
 if(pos.y<5.5)illuminate+=lightPool(pos);
 vec3 result=base*illuminate;
 vec3 ref=reflect(-eye,n);

 if(glass){
   result=windowFinish(base,n,eye,dist,lambert,shadow,ao);
 }else if(kind==14){
   vec3 reflected=campusReflection(ref,dist);
   float r=pow(1.-ndv,4.);
   float pane=.903+.116*hash(vec2(float(kind),9.2));
   vec3 interior=base*(.45*skyFill+sunCol*.091*lambert*shadow)*vec3(.86,.95,1.01);
   result=(interior+reflected*vec3(.305,.355,.386)*(.48+1.25*r))*pane;
   result=mix(result,vec3(.052,.162,.127)*light,.27+.06*sin(pos.x*9.+windTime));
 }else{
  vec3 h=normalize(eye+sunDir);
  float ndh=max(0.,dot(n,h));
  float f0=.028+.23*metal;
  float hl=pow(ndh,mix(106.,7.,rough))*f0*(1.-.5*snow);
  result+=sunCol*(hl*lambert*shadow);
  if(metal>.1)result+=skyFill*.23*mix(.52,1.,n.y+.5);
  if(nameGold){
   // Gold is a conductor. The rolled edges pick up the sky and the lower rim reflects paving.
   vec3 env=campusReflection(ref,dist);
   vec3 f=vec3(.985,.642,.234);
   vec3 fr=mix(f,vec3(1.,.954,.786),pow(1.-ndv,4.25));
   float v=smoothstep(-.41,.38,ref.y);
   vec3 broad=mix((skyFill+sunCol*.38)*vec3(.522,.49,.426),skyFill*1.49+sunCol*.13,v);
   vec3 luminance=mix(broad,env,.53);
   float highlight=pow(max(0.,dot(sunDir,ref)),106.)*4.1+.49*pow(max(0.,dot(sunDir,ref)),22.);
   vec3 direct=sunCol*(lambert*.286+highlight)*shadow;
   vec3 metalLight=fr*(luminance*mix(.66,1.,ao)+.337*illuminate+direct);
   result=mix(metalLight,result,snow);
  }else if(facingStone&&channel<3){
   float fresnel=.04+.17*pow(1.-ndv,4.);
   vec3 skySpec=skyFill*(.32+smoothstep(-.1,.67,ref.y));
   result+=fresnel*(skySpec+.775*sunCol*pow(ndh,34.)*shadow)*(1.-snow);
  }
  if(kind==2)result+=vec3(3.2,1.87,.78)*lamps;
  if(kind==19){
    vec2 bay=floor(texcoord*vec2(27.,4.));
    float lum=smoothstep(.14,.28,base.b-base.r+.097)*sat(1.-base.r*2.);
    result+=lum*windowLight(32+int(48.*hash(bay)),base);
  }
 }
 #include <logdepthbuf_fragment>
 if(district){
  vec3 lamp=windowLight(32+int(48.*roomKey),base);
  result+=urbanPane*mix(lamp,vec3(.42,.305,.183)*lamps,smoothstep(200.,590.,dist))*.52;
  result=mix(result,air,.52*smoothstep(96.,975.,dist));
 }
 if(crown)result=mix(result,air,.44*smoothstep(130.,950.,dist));
 if(kind==1&&channel==27)result=mix(result,air,.86*smoothstep(470.,1330.,dist));
 vec3 surfaceColor=displayColor(haze(result,dist,pos.y));
 if(ground>.001){
   float up=sat(eye.y);
   float facing=pow(1.-up,3.);
   float sheen=(road?.029:.038)+facing*(road?.185:.206);
   float fresnel=mix(sheen,.145+.661*facing,pool);
   vec3 wetSky=displayColor(sky(normalize(vec3(-eye.x,up,-eye.z))));
   vec3 reflected=wetSky*(.41+.43*shadow);
   if(pond.x>.5){
    vec4 h=pondMatrix*vec4(pos.x,pond.y,pos.z,1.);
    vec2 coord=h.xy/max(h.w,.001)*.5+.5;
    vec2 d=abs(coord-.5);
    float edge=1.-smoothstep(.43,.497,max(d.x,d.y));
    float plane=1.-smoothstep(.19,.47,abs(pos.y-pond.y));
    vec2 uv=coord+waviness*min(1.,6.6/max(1.,dist))*vec2(.34,.67);
    float lod=max(.18,mix(road?3.55:2.96,road?.91:.57,pool)+log2(pond.w/800.));
    vec3 actual=textureLod(pondMap,clamp(uv,.001,.999),lod).rgb;
    reflected=mix(reflected,actual,edge*plane);
   }
   float strength=clamp(ground*fresnel+.084*wave.z,.0,.91)*(1.-smoothstep(80.,211.,dist));
   surfaceColor=mix(surfaceColor,reflected,strength);
   surfaceColor+=(.206*max(0.,wave.z)*(.31+.69*light)+max(vec3(0.),lightPool(pos))*.21*ground*pool)*vec3(.82,.923,1.);
 }
 gl_FragColor=vec4(surfaceColor,1.);
 #include <colorspace_fragment>
}
`
const depthFrag=`
precision highp sampler2DArray;
uniform highp sampler2DArray maps;
flat varying int channel;
flat varying int finish;
flat varying int plantKind;
varying vec2 texcoord;
uniform float season;
void main(){
 if(season>2.5&&finish==31)discard;
 if(season>2.5&&finish==5&&plantKind!=23&&plantKind!=26&&plantKind!=27)discard;
 if((finish==5||finish==12)&&channel>0&&texture(maps,vec3(texcoord,float(channel-1))).a<.25)discard;
 gl_FragColor=vec4(1.);
}
`
// Only the nine recessed lamps on the east entrance stone ring.
function eastInset(x,y,z){return z<.4&&Math.hypot(x+8.67,y+21.676)<1.4}
function pools(lights){
 const w=1488,h=1056,raw=new Uint8Array(w*h)
 for(const [x,y,z] of lights){
  const a=Math.round((x+712)*2),b=Math.round((y+174)*2)
  for(let j=-22;j<=22;j++)for(let i=-22;i<=22;i++){
   const k=(b+j)*w+a+i
   raw[k]=Math.min(255,(raw[k]||0)+(eastInset(x,y,z) ? 69 : z<.83 ? 42 : z>5.9 ? 217 : 275)*Math.exp(-.27*(i*i+j*j)/(z*z+.6)))
  }
 }
 const data=new T.DataTexture(raw,w,h,T.RedFormat)
 data.minFilter=data.magFilter=T.LinearFilter;data.needsUpdate=true
 return data
}
function skyDome(u){
 const m=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,
 vertexShader:`varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
 fragmentShader:common+`varying vec3 ray;
 void main(){
  vec3 d=normalize(ray);vec3 col=sky(d);
  vec3 moon=normalize(vec3(-.54,.49,-.67));
  float glow=pow(sat(dot(d,moon)),110.);
  vec2 st=latlong(d)*vec2(1700.,850.);
  float s=hash(floor(st));
  float star=smoothstep(.9978,1.,s)*(1.-smoothstep(.16,.49,length(fract(st)-.5)));
  float md=length(d-moon)/(.00897*disc),sd=length(d-sunDir)/(.00925*disc);
  float moonA=1.-smoothstep(.94,1.06,md);
  vec3 side=normalize(cross(moon,vec3(0.,1.,0.)));
  vec2 localMoon=vec2(dot(d,side),dot(d,cross(side,moon)))/(.00897*disc);
  float mare=.92-.23*exp(-8.*dot(localMoon-vec2(-.22,.25),localMoon-vec2(-.22,.25)))-.16*exp(-18.*dot(localMoon-vec2(.38,.11),localMoon-vec2(.38,.11)));
  mare*=.85+.15*sqrt(max(0.,1.-md*md))+.04*sin(localMoon.y*19.+2.*sin(localMoon.x*18.));
  col+=(1.-climate.x)*vec3(.74,.85,1.)*(1.-smoothstep(-.19,-.065,sunDir.y))*(.066*glow+.21*star*smoothstep(.03,.35,d.y)+moonA*mare);
  col+=pow(1.-climate.x,2.)*vec3(3.,1.81,.85)*(1.-smoothstep(.92,1.08,sd))*smoothstep(-.028,.04,sunDir.y);
  col=mix(air,col,smoothstep(-.068,.006,d.y));
  float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(displayColor(col)+dither*(.0009+.0049*light),1.);
  #include <colorspace_fragment>
 }`})
 const sphere=new T.Mesh(new T.SphereGeometry(20,36,18),m)
 sphere.layers.enable(2);sphere.frustumCulled=false;sphere.renderOrder=-999;sphere.name='北京 · 天空'
 return sphere
}
function glow(lights,u){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(lights.flatMap(l=>[l[0],l[2]-(eastInset(...l) ? .057 : 0),-l[1]]),3))
 g.setAttribute('haloScale',new T.Float32BufferAttribute(lights.map(l=>eastInset(...l) ? .56 : l[2]<.83 ? .4 : 1),1))
 const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute float haloScale;varying float v;
 bool isPerspectiveMatrix(mat4 m){return m[2][3]==-1.0;}
 #include <logdepthbuf_pars_vertex>
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
 #include <logdepthbuf_vertex>
 gl_PointSize=haloScale*clamp(1500./max(.1,-p.z),8.,155.);v=haloScale*(1.-smoothstep(10.,320.,-p.z));}`,
 fragmentShader:`
 #include <logdepthbuf_pars_fragment>
 uniform float lamps;varying float v;void main(){
 #include <logdepthbuf_fragment>
 float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.733,.412,(.27*exp(-r*9.)+.97*exp(-r*r*600.))*v*lamps);}`})
 const points=new T.Points(g,mat);points.layers.enable(2)
 return points
}
async function envelopes(){
 const bytes=new Uint8Array(await get('horizon.bin','arrayBuffer'))
 const raw=bytes[0]===31&&bytes[1]===139?new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):bytes
 if(raw.byteLength!==1488*1056*4)throw Error('建筑和树冠高度数据损坏')
 const map=new T.DataTexture(raw,1488,1056,T.RGBAFormat)
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
export async function lighting(scene,small,progress){
 const loader=new T.TextureLoader()
 async function texture(path){
  const data=await bytes(path,{essential:true})
  const url=URL.createObjectURL(new Blob([data],{type:path.endsWith('.png')?'image/png':'image/webp'}))
  try{
   const result=await loader.loadAsync(url)
   if(path.endsWith('wall-crest.png')){
    await Promise.all(Array.from(document.querySelectorAll('[data-campus-crest]'),image=>{
     image.src=url;return image.decode?.().catch(()=>{})
    }))
   }
   return result
  }finally{URL.revokeObjectURL(url)}
 }
 const [images,lights,overlays]=await Promise.all([get('textures.json'),get('lights.json'),get('crest.json')])
 const normals=images.filter(i=>i.normal)
 const compatible=()=>import('./maps-mobile.js?v=map4').then(m=>m.mobileLayers(images,normals,progress,small))
 const atlas=small||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'
  ?compatible()
  :Promise.all([textureArray(images,768,false,progress),textureArray(normals,512,true)]).catch(compatible)
 const [[maps,normalTiles],skyPhoto,ambience,lawn,wallCrest,horizon,walls]=await Promise.all([
 atlas,
 texture('./assets/maps/daylight.webp'),texture('./assets/occlusion.webp'),texture('./assets/maps/lawn.webp'),texture('./assets/maps/wall-crest.png'),envelopes(),loadWalls(small)])
 wallCrest.colorSpace=T.SRGBColorSpace;wallCrest.anisotropy=8
 skyPhoto.colorSpace=T.SRGBColorSpace
 skyPhoto.wrapS=T.RepeatWrapping
 lawn.wrapS=lawn.wrapT=T.RepeatWrapping;lawn.anisotropy=4
 const actorDepth=new T.DepthTexture(1,1,T.UnsignedIntType)
 actorDepth.compareFunction=T.LessEqualCompare;actorDepth.needsUpdate=true
 const u={wallInfo:walls.absent,wallShade:walls.tex,facadePlane:new T.Vector4(),facadePass:new T.Vector4(0,0,0,0),facadeMatrix:new T.Matrix4(),facadeMap:null,season:1,gust:1,horizon,actorShade:0,actorDepth,actorMatrix:new T.Matrix4(),cover:null,pondMap:null,pondMatrix:new T.Matrix4(),pond:new T.Vector4(0,0,0,0),moisture:new T.Vector3(),climate:new T.Vector4(0,0,0,0),disc:1.6,roomLight:table(),wallCrest,crestLayer:new T.Vector2(overlays[0][0],overlays[1][0]),crestWest:new T.Vector4(...overlays[0].slice(1)),crestEast:new T.Vector4(...overlays[1].slice(1)),maps,normalTiles,skyPhoto,ambience,lawn,lightPools:pools(lights),shadeMap:null,shadowMatrix:new T.Matrix4(),shadowSize:new T.Vector2(1/2048,.045),shadePower:0,windTime:0,hour:12,light:1,dusk:0,lamps:0,averages:normals.map(n=>new T.Vector3(...n.mean))}
 for(const name of ['sunDir','sunCol','skyFill','air','blue'])u[name]=new T.Vector3()
 for(const k of ['sunCol','skyFill','air','blue'])u[k]=new T.Color()
 for(const k of Object.keys(u))u[k]={value:u[k]}
 updateClock(u,12)
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide})
 const depth=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:depthFrag,side:T.DoubleSide,colorWrite:false})
 mat.defaultAttributeValues.cellCode=[0]
 depth.defaultAttributeValues.cellCode=[0]
 mat.bindWall=walls.bind
 scene.add(skyDome(u),glow(lights,u))
 return {mat,depth,u}
}
export {common}

