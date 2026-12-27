import * as T from 'three'

// A second, reflected camera captures real facades, canopies, lamps and people.
// Sample its last view-projection matrix in world metres, even between refreshes.
export function wetGround(renderer,scene,cam,s,walk,stream,u,small){
 const view=new T.PerspectiveCamera()
 const normal=new T.Vector3(0,1,0),dir=new T.Vector3(),target=new T.Vector3()
 const savedEye=new T.Vector3(),savedRay=new T.Vector3()
 const size=new T.Vector2(),restored=[]
 let rt=null,oldQuality=-1,stamp=-Infinity,hour=-1,revision=-1,level=0
 let updates=0,draws=0,cost=0
 view.layers.set(2)
 function dispose(){
  if(rt){rt.dispose();rt=null}
  u.pondMap.value=null
  u.pond.value.set(0,0,0,0);stamp=-Infinity
 }
 function capture(now,force){
  cost=0;draws=0
  const film=u.moisture.value.x
  if(film<.015||cam.position.y>53||!s.ready&&!stream.stable){
    u.pond.value.x=0
    if(rt&&(now-stamp>3200||cam.position.y>72))dispose()
    return
  }
  cam.getWorldDirection(dir)
  const floor=walk.z(s.x,s.y)
  // Typical campus walks are nearly flat. Fade out at raised decks, never tilt the reflected skyline.
  const h=(floor<.45&&floor>-.2)?floor:.04
  if(dir.y>.654){u.pond.value.x=0;return}
  const moving=cam.position.distanceToSquared(savedEye)>.0004||dir.dot(savedRay)<.99998
  const pause=small?82:s.quality===0?74:s.quality===2?24:35
  const active=moving||stream.revision!==revision||Math.abs(hour-s.hour)>.012
  if(rt&&!force&&s.quality===oldQuality&&u.pond.value.x>.01&&now-stamp<(active?pause:86))return
  renderer.getDrawingBufferSize(size)
  const w=Math.max(120,Math.round(Math.min(size.x*(small?.36:.53),small?432:[496,800,1152][s.quality])))
  const height=Math.max(90,Math.round(w/cam.aspect))
  if(!rt){
   rt=new T.WebGLRenderTarget(w,height,{depthBuffer:true,stencilBuffer:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true})
   rt.texture.name='校园 · 雨后倒影'
   rt.texture.generateMipmaps=true
  }else if(rt.width!==w||rt.height!==height)rt.setSize(w,height)
  if(!Number.isFinite(stamp)||Math.abs(level-h)>.4)level=h
  else level+=(h-level)*Math.min(1,(now-stamp)/210)
  stamp=now;oldQuality=s.quality;hour=s.hour;revision=stream.revision
  savedRay.copy(dir);savedEye.copy(cam.position)
  view.position.copy(cam.position);view.position.y=2*level-view.position.y
  view.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal)
  target.copy(dir).reflect(normal).add(view.position);view.lookAt(target)
  view.fov=Math.min(137,cam.fov*1.11);view.aspect=cam.aspect;view.near=.055;view.far=342
  view.updateProjectionMatrix();view.updateMatrixWorld(true)
  u.pondMatrix.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
  const previous=renderer.getRenderTarget()
  // Static layer 2 omits fine fittings. Vegetation uses its lightweight, already loaded canopy.
  for(const block of stream.data)if(block.kind==='v0'&&block.range<250){
   for(const mesh of block.meshes)if(!mesh.visible){restored.push(mesh);mesh.visible=true}
  }
  u.pondMap.value=null;u.pond.value.set(0,level,1,w)
  try{
   renderer.setRenderTarget(rt);renderer.render(scene,view)
   cost=renderer.info.render.triangles;draws=renderer.info.render.calls;updates++
  }finally{
   for(const o of restored)o.visible=false
   restored.length=0
   renderer.setRenderTarget(previous)
   u.pondMap.value=rt.texture;u.pond.value.set(1,level,0,w)
  }
 }
 return {capture,dispose,get updates(){return updates},get draws(){return draws},get triangles(){return cost}}
}
