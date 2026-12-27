import * as T from 'three'
import {lawnTone} from './lawn.js'
import {seasons,rng} from './people/wardrobe.js'
export {seasons}
export const dates={spring:'04-14',summer:'06-01',autumn:'10-22',winter:'01-12'}
export const weather={
 clear:[0,0,0,0,1],clouds:[.45,0,0,.00039,1.14],overcast:[.93,0,0,.00152,1.25],
 rain:[.925,.78,0,.0038,1.49],shower:[.985,1,0,.0071,1.9],mist:[.928,.04,0,.0163,.49],
 snow:[.91,.025,1,.0066,.88]
}
export function seasonOf(date){
 const month=Number(date.substring(5,7))
 return seasons[Math.floor(((month+9)%12)/3)]
}
const vertStart=`
bool isPerspectiveMatrix(mat4 m){return m[2][3]==-1.0;}
#include <logdepthbuf_pars_vertex>
uniform float light,windTime,season,gust;
uniform vec4 climate;
uniform vec4 zone;
attribute vec4 seed;
vec2 planUV(vec2 p){return (p*vec2(1.,-1.)-zone.xy)*zone.zw;}
`
const fragStart=`
#include <logdepthbuf_pars_fragment>
uniform float light;
uniform vec4 climate;
`
function batch(scene,name,n,vertices,index,U,body,frag,transparent=false){
 const rnd=rng(6108)
 const data=new Float32Array(n*4)
 for(let i=0;i<data.length;i++)data[i]=rnd()
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('seed',new T.InstancedBufferAttribute(data,4))
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setIndex(index);geo.instanceCount=n
 const m=new T.ShaderMaterial({uniforms:U,transparent,side:T.DoubleSide,depthWrite:!transparent,vertexShader:vertStart+body,fragmentShader:fragStart+frag})
 m.forceSinglePass=true
 const obj=new T.Mesh(geo,m)
 obj.name=name;obj.frustumCulled=false;obj.renderOrder=transparent?22:2
 scene.add(obj);return obj
}
function precipitation(scene,uniforms,mobile){
 return batch(scene,'北京 · 降水',mobile?4100:13000,[-1,-1,0,1,-1,0,1,1,0,-1,1,0],[0,1,2,0,2,3],uniforms,
 `uniform sampler2D cover;
  uniform float elapsed;
  uniform vec4 rainCover;
  varying vec2 corner;varying float opacity;
 void main(){
  bool flake=climate.z>.5;
  float fall=flake?1.37+seed.w*.72:9.2+seed.w*4.4;
  float clock=elapsed;
  vec3 volume=vec3(36.,19.,36.);
  float f=seed.w*183.;
  vec3 wind=vec3(.57*gust*clock,-fall*clock,.243*clock);
  if(flake)wind.xz+=vec2(sin(f+clock*.87),cos(f+clock*.53))*.33;
  vec3 relative=mod(seed.xyz*volume+wind-cameraPosition+.5*volume,volume)-.5*volume;
  vec3 pos=cameraPosition+relative;
  vec2 uv=planUV(pos.xz);
  float roof=mod(texture2D(cover,uv).r*255.+.001,128.)*.5;
  float distanceTo=length(relative);
  if(rainCover.w>.01&&!flake&&pos.y<rainCover.y&&pos.y>rainCover.y-2.65){
   vec2 d=pos.xz-rainCover.xz;
   if(dot(d,d)<rainCover.w*rainCover.w){gl_Position=vec4(2.,2.,2.,1.);return;}
  }
  if(pos.y<max(.12,roof)||distanceTo<.71||distanceTo>18.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 eye=viewMatrix*vec4(pos,1.);
  float r=flake?mix(.009,.031,seed.w):mix(.0027,.0055,seed.w);
  if(flake)eye.xy+=r*position.xy;
  else{
   eye.xyz+=mat3(viewMatrix)*vec3(-.008*gust,.11+.072*seed.w,-.005)*position.y;
   eye.x+=r*position.x;
  }
  corner=position.xy;
  opacity=(1.-smoothstep(10.,18.,distanceTo))*smoothstep(.7,1.46,distanceTo)*(flake?.96:.54)*(.54+.46*seed.w);
  gl_Position=projectionMatrix*eye;
  #include <logdepthbuf_vertex>
 }`,
 `varying vec2 corner;varying float opacity;
 void main(){
  #include <logdepthbuf_fragment>
  bool flake=climate.z>.5;
  float fade=flake?1.-smoothstep(.28,1.,length(corner)):(1.-abs(corner.x))*(.85-.15*corner.y);
  vec3 tint=mix(vec3(.38,.54,.79),vec3(.913,.959,1.),.5+.5*light);
  gl_FragColor=vec4(tint,fade*opacity);
  #include <colorspace_fragment>
 }`,true)
}
function turf(scene,uniforms,mobile){
 // Three slim, independently bent blades grow out of each clump. The background
 // material uses the same reflectance as their roots. The width tapers at the tip.
 const vertices=[],index=[]
 for(let i=0;i<3;i++){
  const k=vertices.length/3
  vertices.push(-.5,0,i,.5,0,i,-.306,.555,i,.306,.555,i,0,1,i)
  index.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
 }
 return batch(scene,'草坪 · 修剪后的细叶',mobile?8500:39200,vertices,index,uniforms,
 `uniform sampler2D surfaceGrid,ambience,lawn,lightPools;
 uniform float lamps,actorShade;
 uniform highp sampler2DShadow actorDepth;
 uniform mat4 actorMatrix;
 uniform vec3 skyFill,sunCol,sunDir;
 uniform mat4 shadowMatrix;
 uniform highp sampler2DShadow shadeMap;
 uniform float shadePower;
 uniform vec3 moisture;
 varying vec3 tint;
 ${lawnTone}
 void main(){
  float width=${mobile?'8.':'12.'};
  vec2 nearby=mod(seed.xy*width-cameraPosition.xz+.5*width,width)-.5*width;
  vec2 root=cameraPosition.xz+nearby;
  float range=length(nearby);
  vec2 uv=planUV(root);
  float surface=texture2D(surfaceGrid,uv+.5/vec2(textureSize(surfaceGrid,0))).r;
  if(surface<.001||range>width*.489||cameraPosition.y>7.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  float fade=(1.-smoothstep(.217,.488,range/width))*(1.-smoothstep(3.8,7.5,cameraPosition.y));
  float a=position.z;
  float q=fract(seed.w+.381966*a+seed.z*a*.561);
  float level=position.y;
  float angle=seed.z*6.2831853+a*2.39996+q*.61;
  vec2 side=vec2(cos(angle),sin(angle));
  vec2 dir=vec2(side.y,-side.x);
  vec2 wind=vec2(.18,-.091)*sin(root.x*3.17+root.y*1.53+windTime*1.67+q*.428)*gust;
  float cut=textureLod(lawn,root*.187,3.).g;
  float size=(.026+.032*seed.w+.012*q)*(.77+.64*cut)*fade;
  if(season>2.5)size*=.64;
  vec2 bend=dir*(.22+.74*q)+wind;
  vec2 spread=dir*(.006+.016*q)+side*(.014*seed.w-.007);
  float slender=(.0024+.0035*fract(8.61*seed.z+a*.312))*(.26+.74*fade);
  vec3 at=vec3(root.x,surface-.0031,root.y);
  at.y+=size*level*(1.-.18*q*level);
  at.xz+=spread+position.x*side*slender+level*(.18+.82*level)*bend*size;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  #include <logdepthbuf_vertex>
  vec2 site=(root*vec2(1.,-1.)+vec2(712.,174.))/vec2(744.,528.);
  float ao=texture2D(ambience,site).r;
  vec3 coord=(shadowMatrix*vec4(at+vec3(0.,.024,0.),1.)).xyz*.5+.5;
  float shade=1.;
  if(shadePower>.001&&max(abs(coord.x-.5),abs(coord.y-.5))<.48){
    coord.z-=.000017;
    shade=mix(1.,texture(shadeMap,coord),shadePower);
  }
  if(actorShade>0.&&shadePower>.001){
    vec3 proj=(actorMatrix*vec4(at,1.)).xyz*.5+.5;
    float edge=max(abs(proj.x-.5),abs(proj.y-.5));
    if(edge<.49&&proj.z>0.&&proj.z<1.){
      proj.z-=.00006;
      shade=min(shade,mix(1.,texture(actorDepth,proj),shadePower*(1.-smoothstep(.405,.494,edge))));
    }
  }
  vec3 pigment=lawnColor(lawn,root*vec2(1.,-1.),season,2.);
  float tip=level*(.1+q*.29);
  pigment*=vec3(1.+tip,.992+.64*tip,.954+.035*tip);
  vec3 day=skyFill*ao*vec3(.95,.986,1.036)+sunCol*max(0.,sunDir.y)*(.039+.961*shade);
  if(lamps>.002)day+=texture2D(lightPools,site).r*vec3(.99,.635,.275)*lamps*1.15;
  tint=pigment*day*(.91+.08*level)*(.89+.247*q)*(1.-.334*moisture.x);
 }`,
 `varying vec3 tint;
 void main(){
  #include <logdepthbuf_fragment>
  vec3 c=max(vec3(.0),tint);
  gl_FragColor=vec4((c*(1.54*c+.084))/(c*(1.46*c+.596)+.128),.17);
  #include <colorspace_fragment>
 }`)
}
function texture(data,w,h){
 const tex=new T.DataTexture(data,w,h,T.RedFormat)
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.needsUpdate=true
 return tex
}
export function environment(scene,walk,s,u,small,still){
 const {x,y,w,h,s:scale}=walk.grid
 s.umbra=new T.Vector4(0,0,0,0)
 const uniforms={...u,rainCover:{value:s.umbra},zone:{value:new T.Vector4(x,y,scale/w,scale/h)},elapsed:{value:0},
  surfaceGrid:{value:null}}
 u.cover.value=texture(walk.cover,w/2,h/2)
 const particle=precipitation(scene,uniforms,small)
 const surface=new Uint8Array(w*h/4)
 for(let i=0,k=0;i<h;i+=2){
  for(let j=0;j<w;j+=2,k++){
   const code=walk.value(x+j/scale,y+i/scale)
   // A blade can drift past the sample centre. Reject mixed edge cells along kerbs.
   if((code&49152)!==16384)continue
   const cx=x+j/scale,cy=y+i/scale,m=1.49/scale
   if((walk.value(cx-m,cy-m)&49152)!==16384||(walk.value(cx+m,cy-m)&49152)!==16384||
      (walk.value(cx-m,cy+m)&49152)!==16384||(walk.value(cx+m,cy+m)&49152)!==16384)continue
   surface[k]=Math.min(255,Math.max(2,Math.round((code&8191)*.255)))
  }
 }
 uniforms.surfaceGrid.value=texture(surface,w/2,h/2)
 const grass=turf(scene,uniforms,small)
 // x is the surface film, y is standing water and z is the independent rain clock.
 const water=u.moisture.value
 function apply(season,mode){
  s.season=Object.hasOwn(dates,season)?season:'summer'
  s.weather=Object.hasOwn(weather,mode)?mode:'clear'
  const spec=weather[s.weather]
  u.climate.value.fromArray(spec);u.gust.value=spec[4]
  if(!s.ready||still||spec[2]>.5){
   water.x=spec[1]>.1?Math.sqrt(spec[1]):0
   water.y=spec[1]>.1?spec[1]:0
  }else if(spec[1]>.1)water.x=Math.max(.245,water.x)
  u.season.value=seasons.indexOf(s.season)
  particle.visible=['snow','rain','shower'].includes(s.weather)
  particle.geometry.instanceCount=Math.floor((small?4000:12800)*(mode==='rain'?.57:mode==='snow'?.71:1))
 }
 function update(dt){
  if(!still&&s.ready){
   uniforms.elapsed.value+=dt
   water.z=uniforms.elapsed.value
   const rain=u.climate.value.y
   if(rain>.1){
    water.x+=(Math.sqrt(rain)-water.x)*(1-Math.exp(-dt*1.16))
    const target=rain*Math.min(1,Math.max(0,(water.x-.29)/.49))
    water.y+=(target-water.y)*(1-Math.exp(-dt*.51))
   }else{
    // Warm sun clears thin films first. Use elapsed time even if the day clock is paused.
    const dry=.55+.42*u.light.value+.29*Math.max(0,u.sunDir.value.y)-.19*u.climate.value.x
    water.x=Math.max(0,water.x-dt*dry*.039)
    water.y=Math.max(0,water.y-dt*dry*.025)
    water.x=Math.max(water.x,water.y*.475)
   }
  }
  grass.visible=s.z<7.4&&u.climate.value.z<.85
  grass.geometry.instanceCount=small?8500:[12100,26200,39200][s.quality]
 }
 return {apply,update,grass,particle,uniforms}
}
