import * as T from 'three'
import {get} from './stream.js'

// Choose a visible bank of co-planar windows from the measured bounds of the model.
// The reflected view has its own clipping plane. A passerby and the trees in front
// of the entrance are therefore reflected, while the room behind the window is not.
export async function facadeView(renderer,scene,cam,s,stream,u,small){
 const planes=await get('facades.json')
 const view=new T.PerspectiveCamera()
 const dir=new T.Vector3(),savedDir=dir.clone(),last=new T.Vector3(),target=last.clone()
 const size=new T.Vector2(),normal=new T.Vector3(),restored=[]
 const clip=u.facadePlane.value,state=u.facadePass.value
 const clamp=T.MathUtils.clamp
 let lastPlane=null,currentSide=1,rt=null,stamp=-Infinity,revision=-1,day=-1,updates=0,tri=0
 view.layers.set(2)
 function choose(){
  const eye=cam.position
  let index=null,score=0,side=1
  if(Math.abs(dir.y)>.87||eye.y>62)return null
  const slope=Math.tan(cam.fov*Math.PI/360)
  for(const p of planes){
   const [building,axis,d,u0,u1,y0,y1,area]=p
   if(s.method==='code'&&building===2)continue
   // axis is the horizontal direction of the facade in Blender's plan.
   const gap=axis?eye.x-d:eye.z+d
   const depth=Math.abs(gap)
   if(depth<.27||depth>95.)continue
   const facing=(axis?dir.x:dir.z)*(gap>0?-1:1)
   if(facing<.085)continue
   const a=axis?-eye.z:eye.x
   const du=axis?-dir.z:dir.x
   const t=depth/facing
   const cx=a+du*t,cy=eye.y+dir.y*t
   const qx=Math.max(0,u0-cx,cx-u1)*facing
   const qy=Math.max(0,y0-cy,cy-y1)
   const rx=t*slope*cam.aspect,ry=t*slope
   if(qx>rx*1.19||qy>ry*1.16)continue
   const nearU=clamp(a,u0,u1)-a,nearV=clamp(eye.y,y0,y1)-eye.y
   const range=Math.hypot(depth,nearU,nearV)
   if(range>98)continue
   const coverage=Math.min(1,area/((u1-u0+.2)*(y1-y0+.1)))
   const size=Math.min(1.1,area/(3.8+range*range*.16))
   const centre=1/(1+3.7*(qx*qx/(rx*rx)+qy*qy/(ry*ry)))
   let w=size*centre*(.28+.72*coverage)*(.22+.78*facing)*Math.min(1,26/range)
   if(p===lastPlane)w*=1.28
   if(w>score){score=w;index=p;side=gap>0?1:-1}
  }
  if(score<.024)return null
  return [index,side]
 }
 function dispose(){
  if(rt)rt.dispose()
  rt=null;lastPlane=null;u.facadeMap.value=null;state.set(0,0,0,0)
 }
 function capture(now,force){
  tri=0
  if(s.quality===0||!s.ready&&!stream.stable){if(rt)dispose();return}
  cam.getWorldDirection(dir)
  const selected=choose()
  if(!selected){
   if(now-stamp>3600&&rt)dispose()
   state.x=0;lastPlane=null
   return
  }
  const [plane,side]=selected
  const moved=cam.position.distanceToSquared(last)>.0004||dir.dot(savedDir)<.999986
  const changed=lastPlane!==plane||side!==currentSide
  const active=moved||Math.abs(day-s.hour)>.022||revision!==stream.revision
  const interval=small?94:s.quality===2?32:55
  if(rt&&!changed&&!force&&now-stamp<(active?interval:148))return
  last.copy(cam.position);savedDir.copy(dir);lastPlane=plane;currentSide=side
  revision=stream.revision;day=s.hour;stamp=now
  renderer.getDrawingBufferSize(size)
  const width=Math.round(Math.min(small?400:s.quality===2?1184:880,Math.max(180,size.x*.79)))
  const height=Math.max(90,Math.round(width/cam.aspect))
  if(!rt){
   rt=new T.WebGLRenderTarget(width,height,{minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false})
   rt.texture.generateMipmaps=true;rt.texture.name='立面 · 实景反射'
  }else if(rt.width!==width||rt.height!==height)rt.setSize(width,height)
  const [,axis,d]=plane
  if(axis)normal.set(side,0,0)
  else normal.set(0,0,side)
  clip.set(normal.x,0,normal.z,(axis?-d:d)*side)
  const gap=normal.dot(cam.position)+clip.w
  view.position.copy(cam.position).addScaledVector(normal,-2*gap)
  view.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal)
  target.copy(dir).reflect(normal).add(view.position);view.lookAt(target)
  view.fov=Math.min(140,cam.fov*1.135);view.near=Math.max(.06,.52*gap);view.far=412;view.aspect=cam.aspect
  view.updateProjectionMatrix();view.updateMatrixWorld(true)
  u.facadeMatrix.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
  const saved=renderer.getRenderTarget()
  for(const part of stream.data)if(part.kind==='v0'&&part.range<237){
   for(const mesh of part.meshes)if(!mesh.visible){restored.push(mesh);mesh.visible=true}
  }
  u.facadeMap.value=null
  state.set(0,1,width,gap)
  try{
   renderer.setRenderTarget(rt)
   renderer.render(scene,view)
   tri=renderer.info.render.triangles;updates++
  }finally{
   renderer.setRenderTarget(saved)
   for(const mesh of restored)mesh.visible=false
   restored.length=0
   u.facadeMap.value=rt.texture
   state.set(1,0,width,gap)
  }
 }
 return {capture,dispose,get plane(){return lastPlane},get updates(){return updates},get triangles(){return tri}}
}
