import * as T from 'three'
import {get} from './stream.js'

// Shared per-building transform with no extra attributes on the 46.6M-triangle campus.
const absent=[new T.Vector4(), new T.Vector4(1,1,1,0), new T.Vector4(), new T.Vector4()]
export async function loadWalls(small){
 const lookup=new Map()
 let tex
 if(!small){
  const bytes=await get('wall-light.bin','arrayBuffer')
  const n=new DataView(bytes).getUint32(0,true)
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n)))
  const {w,h,density,pad,objects}=meta
  if (w!==4096||h<=0||h>4096||Object.keys(objects).length!==36)throw Error('建筑遮光图幅错误')
  const planes=new Uint8Array(await new Response(new Blob([new Uint8Array(bytes,4+n)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  const count=w*h
  if(planes.length!==count*2)throw Error('建筑遮光图数据不完整')
  const rg=new Uint8Array(count*2)
  for(let i=0;i<count;i++){rg[2*i]=planes[i];rg[2*i+1]=planes[count+i]}
  tex=new T.DataTexture(rg,w,h,T.RGFormat)
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.name='建筑光照 · 36 栋实测深度及遮蔽'
  tex.generateMipmaps=true
  for(const [key,{box,xy}] of Object.entries(objects)){
   const [x,y,z,x1,y1,z1]=box
   lookup.set(key,[new T.Vector4(x,y,z,density),new T.Vector4(x1-x,y1-y,z1-z,pad),
   new T.Vector4(...xy[0],...xy[1]),new T.Vector4(...xy[2],...xy[3])])
  }
 }else tex=new T.DataTexture(new Uint8Array([0,0]),1,1,T.RGFormat)
 tex.needsUpdate=true
 let current=null
 function bind(mesh,group){
  const data=lookup.get(group)||absent
  mesh.onBeforeRender=(_renderer,_scene,_camera,_geometry,material)=>{
   if(!material.uniforms?.wallInfo||!material.isShaderMaterial||!material.colorWrite)return
   if(current===data&&material.uniforms.wallInfo.value===data)return
   current=data
   material.uniforms.wallInfo.value=data
   material.uniformsNeedUpdate=true
  }
 }
 return {tex,bind,absent,lookup}
}
export const bakedWall=/*glsl*/`
uniform highp sampler2D wallShade;
uniform vec4 wallInfo[4];
float wallContact(vec3 face,float dist,inout vec3 base,int kind,bool glass){
 if(wallInfo[0].w<.5||abs(face.y)>.77||dist>=178.||kind==5||kind==6||kind==7||kind==12||kind==19)return 0.;
 vec3 relative=vec3(pos.x,-pos.z,pos.y)-wallInfo[0].xyz;
 vec3 extent=wallInfo[1].xyz;
 if(any(lessThan(relative,vec3(0.)))||any(greaterThan(relative,extent)))return 0.;
 bool alongX=abs(face.z)>abs(face.x);
 vec2 coord=vec2(alongX?relative.x:relative.y,relative.z);
 vec2 offset=alongX?(face.z>0.?wallInfo[2].xy:wallInfo[2].zw):(face.x<0.?wallInfo[3].xy:wallInfo[3].zw);
 vec2 normPt=(offset+wallInfo[1].w+coord*wallInfo[0].w)/vec2(textureSize(wallShade,0));
 float depthRange=alongX?extent.y:extent.x;
 float depth=alongX?relative.y:relative.x;
 float lod=clamp(log2(max(.007,dist*.0138)),0.,1.75);
 vec2 baked=textureLod(wallShade,normPt,lod).rg;
 float err=abs((baked.g*255.-1.)*depthRange/254.-depth);
 float match=1.-smoothstep(.34+.0014*depthRange,1.51+.0089*depthRange,err);
 float contribution=match*(1.-smoothstep(96.,178.,dist));
 float dark=baked.r*contribution;
 if(!glass && kind!=3 && kind!=30 && dist<105.){
  // Subtle mineral runoff in sheltered recesses. World-unit noise stays on the wall when walking.
  float streak=relief(coord*vec2(6.3,.57)+wallInfo[0].xy);
  float fleckWall=relief(coord*vec2(.78,.64)+wallInfo[0].xy);
  float weathering=(streak-.5)*.031+(fleckWall-.5)*.063;
  float dirt=dark*(.18+.29*streak)+.154*(1.-smoothstep(.1,.94,pos.y))*(.25+fleckWall);
  dirt*=1.+moisture.x*.37;
  base*=1.+weathering*(1.-smoothstep(50.,105.,dist))-vec3(.87,.94,1.)*dirt;
 }
 return dark;
}
`
