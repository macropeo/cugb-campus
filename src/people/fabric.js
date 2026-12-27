import * as T from 'three'
import {bytes} from '../transfer.js?v=mobile3'

// A single draw per actor. Bind-space fibres follow the joint transforms rather than swimming in screen space.
const code={trousers:1,shoes:2,outerwear:3,head:4,hands:4,forearm:4,eyebrows:5,hair:5,headwear:6,accessories:7,backpack:8}
const {abs,max,min,sqrt,exp}=Math,gauss=x=>exp(-x*x)
export function textile(g,regions,style,gear){
 const p=g.getAttribute('position'),c=g.getAttribute('color'),index=g.index.array,tag=new Uint8Array(p.count)
 for(const {name,start,count}of regions)tagVertex(tag,index,start,count,code[name]||0)
 g.setAttribute('textile',new T.BufferAttribute(tag,1))
 for(let i=0;i<p.count;i++){
  const k=tag[i],Y=p.getY(i),X=abs(p.getX(i)),Z=p.getZ(i)
  let v=1
  if(k===3){
   const shoulder=gauss((Y-1.323)/.118)
   if(Y>1.305&&X<.173)v-=.187*gauss(X/.126)*gauss((Y-1.439)/.057)
   if(Y<1.42&&Y>.941&&X>.133)v-=.143*gauss((X-.155)/.041)*gauss(Z/.092)*gauss((Y-1.203)/.149)
   if(gear.bag&&Y>1.17&&Z>-.092)v-=.141*gauss((X-.122)/.026)*shoulder
   // Variations across the cut panels, never across the material IDs in the export.
   v-=.044*gauss((Y-.898)/.04)
  }else if(k===4){
    v-=.194*gauss((Y-1.468)/.046)
    if(gear.hat)v-=.156*gauss((Y-1.659)/.031)*min(1,max(0,Z/.089))
  }else if(k===1){
    v-=.25*gauss((Y-.875)/.094)*gauss(X/.17)
  }else if(k===2){
    v-=.139*gauss((Y-.123)/.036)
  }else if(k===8){
    v-=.178*gauss((Z+.247)/.032)*gauss((Y-1.101)/.105)
    v-=.176*gauss((Z+.118)/.056)*gauss((Y-1.197)/.131)
  }else if(!k)continue
  c.setXYZ(i,min(4,c.getX(i)*v),min(4,c.getY(i)*v),min(4,c.getZ(i)*v))
 }
}
function tagVertex(tag,index,start,count,k){
 for(let i=start;i<start+count;i++)tag[index[i]]=k
}
function avatarMap(url){
 const texture=new T.Texture()
 bytes(url).then(async data=>{
  const ref=URL.createObjectURL(new Blob([data],{type:'image/webp'}))
  try{
   texture.image=await new T.ImageLoader().loadAsync(ref)
   texture.needsUpdate=true
  }finally{URL.revokeObjectURL(ref)}
 }).catch(()=>{
  new T.ImageLoader().load(url,image=>{texture.image=image;texture.needsUpdate=true})
 })
 return texture
}
let atlas,cloth,detail
export function getAtlas(){
 if(!atlas){
   cloth=avatarMap(new URL('../../actors/cloth-v2.webp',import.meta.url).href)
   cloth.colorSpace=T.SRGBColorSpace
   detail=avatarMap(new URL('../../actors/weave-v2.webp',import.meta.url).href)
   for(const m of [cloth,detail]){
     m.flipY=false;m.anisotropy=4;m.wrapS=m.wrapT=T.ClampToEdgeWrapping
   }
   atlas=avatarMap(new URL('../../actors/features-v2.webp',import.meta.url).href)
   atlas.colorSpace=T.SRGBColorSpace;atlas.flipY=false;atlas.anisotropy=4
   atlas.name='CUGB · makeup, hair and shoes'
   atlas.wrapS=atlas.wrapT=T.ClampToEdgeWrapping
 }
 return atlas
}
export function actorTextures(){
 return {face:getAtlas(),cloth,detail}
}
export function threadMaterial(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:.003,side:T.DoubleSide,map:getAtlas(),normalMap:detail,normalScale:new T.Vector2(.659,-.659),alphaTest:.29})
 m.onBeforeCompile=weave
 return m
}
export function weave(shader){
 shader.uniforms.drapery={value:cloth}
 shader.vertexShader='attribute float textile; varying vec4 weavePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n weavePoint=vec4(position,textile);')
 shader.fragmentShader='uniform sampler2D drapery; varying vec4 weavePoint;\n'+shader.fragmentShader.replace('#include <common>',`#include <common>
 vec3 texTileDye(vec4 p,vec2 texcoord,float regionIndex){
   float amount=dot(p.rgb,vec3(.27,.61,.12));
   float level;
   if(regionIndex<1.5)level=clamp(amount*6.1,.012,2.35);
   else if(texcoord.y<.5&&texcoord.x<.5)level=clamp(amount*1.31,.023,1.37);
   else if(texcoord.y<.5)level=clamp(pow(amount,.72)*5.84,.044,2.);
   else if(texcoord.x<.5)level=clamp(pow(amount,.821)*4.46,.025,1.88);
   else level=clamp(pow(amount,.713)*6.62,.013,2.14);
   return vec3(level);
 }
 `).replace('#include <map_fragment>',`
  #ifdef USE_MAP
   if(vMapUv.x>1.){
    vec2 sampleUV=vec2(vMapUv.x-1.,vMapUv.y);
    vec4 textileColor=texture2D(drapery,sampleUV);
    vec3 natural=texTileDye(textileColor,sampleUV,weavePoint.w);
    diffuseColor.rgb*=natural;
   }else if(vMapUv.x>.00001){
    vec4 patchColor=texture2D(map,vMapUv);
    if(weavePoint.w==5.&&vMapUv.y>.749)patchColor.rgb+=vec3(.028,.017,.012);
    diffuseColor*=patchColor;
   }
  #endif
 `).replace('#include <normal_fragment_maps>',`
  #if defined(USE_NORMALMAP_TANGENTSPACE)
   if(vMapUv.x>1.){
    vec3 relief=texture2D(normalMap,vMapUv-vec2(1.,0.)).xyz*2.-1.;
    relief.xy*=normalScale;
    normal=normalize(tbn*relief);
   }
  #endif
 `).replace('#include <color_fragment>',`#include <color_fragment>
  vec3 origin=weavePoint.xyz;
  float region=floor(weavePoint.w+.5);
  float dTex=max(length(dFdx(origin)),length(dFdy(origin)));
  bool hair=region==5.;
  bool face=region==4.;
  float fabric=1.;
  if(dTex<.026&&region>0.){
   vec2 coord=vec2(origin.x-.68*origin.z,origin.y+.24*origin.z);
   float angle=origin.y*3.2+sin(origin.z*13.)*.48;
   float sc=(region==6.?92.:region==1.?161.:region==8.?184.:145.);
   vec2 weave=vec2(1.38*coord.x+.264*coord.y,coord.y-.271*coord.x)*sc*6.2832;
   float fleck=sin(147.36*coord.x+14.9*coord.y)*sin(120.49*coord.y-31.96*coord.x);
   float small=1.-smoothstep(.001,.005,dTex);
   float medium=1.-smoothstep(.003,.022,dTex);
   if(hair){
     float u=atan(origin.x,origin.z+.004);
     float strand=sin(141.*u+angle*4.+.67*sin(35.*u)+origin.y*23.);
     fabric+=.16*strand*small+.099*fleck*medium;
   }else if(!face){
     fabric+=.064*(sin(weave.x)+cos(weave.y))*small+.036*fleck*medium;
     fabric+=.044*sin(coord.x*53.+sin(coord.y*45.))*cos(coord.y*37.+coord.x*41.)*medium;
   }else{
     fabric+=.012*fleck*small;
   }
   diffuseColor.rgb*=fabric;
  }
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  if(hair)roughnessFactor=.693;
  else if(face)roughnessFactor=.718;
  else if(region==2.)roughnessFactor=.62;
  else roughnessFactor=clamp(roughnessFactor+.32*(fabric-1.),.38,1.);
 `)
}
