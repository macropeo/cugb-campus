import * as T from 'three'

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const tau=2*Math.PI
const arc=a=>Math.atan2(Math.sin(a),Math.cos(a))
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
// One object is resident at a time. Coordinates come from the campus mesh,
// not a photographic stand-in. Sample positions stay on the rotating surface.
export async function sampleGeometry(n,signal){
 const response=await fetch('./assets/journal/stone'+String(n).padStart(2,'0')+'.gz',{signal})
 if(!response.ok)throw Error('标本未载入')
 let data=await response.arrayBuffer()
 if(new Uint8Array(data)[0]===31)data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const [nverts,nfaces]=new Uint32Array(data,0,2)
 if(nverts>65535||data.byteLength!==8+nverts*9+nfaces*6)throw Error('标本数据不完整')
 const vertices=Float32Array.from(new Int16Array(data,8,3*nverts),v=>v/16000)
 const rgb=Float32Array.from(new Uint8Array(data,8+nverts*6+nfaces*6),v=>(v/255)**2)
 const g=new T.BufferGeometry()
 g.setIndex(new T.BufferAttribute(new Uint16Array(data,8+nverts*6,3*nfaces),1))
 g.setAttribute('position',new T.BufferAttribute(vertices,3))
 g.setAttribute('color',new T.BufferAttribute(rgb,3))
 g.computeVertexNormals();g.computeBoundingSphere()
 return g
}
let renderer
function context(){
 if(!renderer||renderer.getContext().isContextLost()){
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.domElement.setAttribute('aria-hidden','true')
 }
 return renderer
}
function exhibit(geometry){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,18)
 const radial=geometry.boundingSphere.radius
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.06}))
 const sky=new T.HemisphereLight(0xc8e9ff,0xb7aa9f,1.23)
 const sun=new T.DirectionalLight(0xffebcf,3.3),rim=new T.DirectionalLight(0xb9dcff,3.5),bounce=new T.DirectionalLight(0xffe8c9,.7)
 sun.position.set(-2.5,3.05,2);rim.position.set(3,2,-3);bounce.position.set(1,-1,1.3)
 scene.add(mesh,sky,sun,rim,bounce)
 cam.position.z=4
 mesh.scale.setScalar(.92/radial)
 const r=context()
 function paint(w,h,yaw,pitch,zoom=1){
  const scale=Math.min(w,h)*zoom
  cam.top=h/scale;cam.bottom=-cam.top;cam.right=w/scale;cam.left=-cam.right
  cam.updateProjectionMatrix()
  mesh.rotation.set(pitch,yaw,0,'XYZ')
  if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false)
  r.render(scene,cam)
 }
 return {mesh,cam,paint,r,dispose(){mesh.material.dispose();geometry.dispose();r.renderLists.dispose()}}
}
export async function renderIcon(n){
 const ex=exhibit(await sampleGeometry(n))
 ex.paint(336,294,-.44,.26,1.05)
 const url=ex.r.domElement.toDataURL('image/webp',.93)
 ex.dispose()
 return url
}
export function openViewer(container,item,inspect,{complete,cue,fail}){
 const ac=new AbortController(),signal=ac.signal,pad=container.querySelector('.rock-turn')
 const message=container.querySelector('.rock-msg'),track=container.querySelector('.rock-fill')
 const spot=container.querySelector('.rock-point'),step=container.querySelector('.rock-stage')
 let ex,yaw=-.42,pitch=.18,zoom=1,spin=!inspect&&!reduced,round=0,done=false
 let busy=false,display=0,last=0,drag=null,raf=0,vr=null,range=0
 const angles=[[.97+item.n%4*.36,item.n%2?.42:-.24],[-1.62-(item.n%3)*.36,item.n%2?-.29:.34]]
 const input=new Set()
 function press(code){input.add(code);spin=false}
 function dragBy(x,y){
  yaw+=x;pitch=clamp(pitch+y,-1.2,1.2);spin=false
 }
 function setZoom(x){
  zoom=clamp(x,.72,1.58)
  container.querySelector('.rock-zoom').value=String(Math.round(zoom*100))
 }
 function position(){
  const [a,b]=angles[round]
  const m=ex.mesh
  m.rotation.set(b,a,0,'XYZ');m.updateMatrixWorld(true)
  const ray=new T.Raycaster(new T.Vector3(0,0,4),new T.Vector3(0,0,-1))
  const hit=ray.intersectObject(m)[0]
  vr=m.worldToLocal(hit?.point.clone()??new T.Vector3(0,0,.55))
 }
 const vec=new T.Vector3()
 function tick(t){
  if(signal.aborted||!ex)return
  const dt=last?Math.min(.075,(t-last)/1000):0;last=t
  if(!document.hidden){
   if(input.size)dragBy((input.has('right')-input.has('left'))*1.58*dt,(input.has('down')-input.has('up'))*1.13*dt)
   else if(spin)yaw+=dt*.305
   const w=pad.clientWidth,h=pad.clientHeight
   if(!w||!h){raf=requestAnimationFrame(tick);return}
   const d=Math.min(devicePixelRatio,1.8,1130/Math.max(w,h))
   ex.paint(Math.round(w*d),Math.round(h*d),yaw,pitch,zoom)
   if(inspect&&!done){
    const [a,b]=angles[round],dyaw=arc(a-yaw),dp=b-pitch
    const off=Math.hypot(dyaw,dp)
    const aligned=off<.27
    range=aligned?range+dt:Math.max(0,range-dt*1.3)
    const v=vec.copy(vr).applyMatrix4(ex.mesh.matrixWorld).project(ex.cam)
    spot.hidden=off>1.15
    spot.style.left=(.5+v.x*.5)*100+'%';spot.style.top=(.5-v.y*.5)*100+'%'
    spot.classList.toggle('aligned',aligned)
    display+=(clamp(1-off/Math.PI,0,1)-display)*.16
    track.style.transform='scaleX('+(aligned?1:display)+')'
    const str=aligned?'保持角度，正在记录 '+Math.min(100,Math.floor(range*100))+'%':Math.abs(dyaw)>.22?(dyaw>0?'向右转动 →':'← 向左转动'):(dp>0?'向下转动 ↓':'向上转动 ↑')
    if(message.textContent!==str)message.textContent=str
    if(range>=1){
     if(round===0){
      round=1;range=display=0;position();cue('grip');step.textContent='观察面  2 / 2'
     }else{
      done=true;spot.hidden=true;step.textContent='完成观察'
      message.textContent='两个观察面均已记录';complete()
     }
    }
   }
  }
  raf=requestAnimationFrame(tick)
 }
 pad.onpointerdown=e=>{e.preventDefault();if(drag)return;pad.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY];spin=false}
 pad.onpointermove=e=>{
  if(!drag||e.pointerId!==drag[0])return
  const k=4.4/Math.max(200,Math.min(pad.clientWidth,pad.clientHeight))
  dragBy((e.clientX-drag[1])*k,(e.clientY-drag[2])*k)
  drag[1]=e.clientX;drag[2]=e.clientY
 }
 pad.onlostpointercapture=()=>drag=null
 pad.onwheel=e=>{e.preventDefault();setZoom(zoom*Math.exp(-.001*e.deltaY))}
 container.querySelector('.rock-zoom').oninput=e=>setZoom(+e.target.value/100)
 for(const b of container.querySelectorAll('[data-turn]')){
  const k=b.dataset.turn
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k)}
  b.onlostpointercapture=()=>input.delete(k)
  b.onclick=e=>{if(!e.detail)dragBy(k==='left'?-.18:k==='right'?.18:0,k==='down'?.14:k==='up'?-.14:0)}
 }
 const directions={KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',ArrowRight:'right',ArrowLeft:'left',ArrowUp:'up',ArrowDown:'down'}
 function key(e){
  const k=directions[e.code]
  if(!k||e.target.matches('input')&&e.code.startsWith('Arrow'))return
  e.preventDefault()
  if(e.type==='keydown')press(k)
  else input.delete(k)
 }
 for(const type of ['keydown','keyup'])addEventListener(type,key,{signal})
 addEventListener('blur',()=>input.clear(),{signal})
 sampleGeometry(item.n,signal).then(g=>{
  if(signal.aborted){g.dispose();return}
  ex=exhibit(g);pad.prepend(ex.r.domElement);pad.classList.add('loaded')
  if(inspect)position()
  busy=true;raf=requestAnimationFrame(tick)
 }).catch(err=>{if(!signal.aborted)fail(err)})
 return {get state(){return {busy,round,done,yaw,pitch,zoom}},dispose(){ac.abort();cancelAnimationFrame(raf);if(ex){ex.r.domElement.remove();ex.dispose()}}}
}

