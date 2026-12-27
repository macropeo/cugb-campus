import {unpack} from './transfer.js?v=mobile2'
import {installLook} from './look.js'
import {get} from './stream.js'
import {clamp} from './sun.js'
// 25 cm outside, 12.5 cm on campus. Each row stores exclusive right ends.
async function decodeDistrict(data){
 const raw=new Uint8Array(data)
 const buf=raw[0]===31&&raw[1]===139?await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():data
 const [magic,x0,y0,scale,w,h,n]=new Int32Array(buf,0,7)
 if(magic!==0x5a4d4150||w<1||w>65535||h<1||n<h||buf.byteLength!==4*(8+h+n))throw Error('周边地面数据不匹配')
 const index=new Uint32Array(buf,28,h+1),runs=new Uint16Array(buf,32+h*4)
 if(index[h]!==n)throw Error('周边道路索引不匹配')
 return (x,y)=>{
  const u=(x-x0)*scale,v=(y-y0)*scale
  // At a seam the two resolutions round differently. Sample outward there.
  const i=x<-712?Math.floor(u):Math.round(u),j=y<-174?Math.floor(v):Math.round(v)
  if(i<0||i>=w||j<0||j>=h)return 32768
  let a=index[j],b=index[j+1]
  while(a<b){
   const k=(a+b)>>>1
   if(i<runs[k*2])b=k
   else a=k+1
  }
  return runs[2*a+1]
 }
}
// Identical 12.5 cm samples, decoded only once per distinct 8×8 pattern.
async function blocks(grid){
 const data=await unpack(await get('mobile/ground-1.gz','arrayBuffer'))
 const [magic,w,h,count]=new Uint32Array(data,0,4)
 const cols=w/8,n=w*h/64
 if(magic!==0x38425543||w!==grid.w||h!==grid.h||count<1||count>65536||
    data.byteLength!==16+2*n+128*count)throw Error('地表索引不匹配')
 const ids=new Uint16Array(data,16,n),cells=new Uint16Array(data,16+2*n)
 for(let i=0;i<n;i++)if(ids[i]>=count)throw Error('地表块越界')
 return (i,j)=>cells[(ids[(j>>3)*cols+(i>>3)]<<6)+((j&7)<<3)+(i&7)]
}
async function ground(grid,mobile){
 if(mobile){
  try{return await blocks(grid)}catch(e){console.warn('切回原始地表',e.message)}
 }
 const buf=await unpack(await get('walk.gz','arrayBuffer'))
 if(buf.byteLength!==grid.w*grid.h*2)throw Error('地表数据不匹配')
 const cells=new Uint16Array(buf)
 return (i,j)=>cells[j*grid.w+i]
}
export async function loadWalk(mobile=false){
 const gridPromise=get('walk.json')
 const [grid,sample,extra,district]=await Promise.all([gridPromise,gridPromise.then(g=>ground(g,mobile)),get('cover.gz','arrayBuffer'),get('district-walk.gz','arrayBuffer').then(decodeDistrict)])
 const ext=new Uint8Array(extra)
 const cover=new Uint8Array(ext[0]===31&&ext[1]===139?await new Response(new Blob([extra]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():extra)
 if(cover.length!==grid.w*grid.h/4)throw Error('遮挡数据不匹配')
 function ceiling(x,y){
  const i=Math.round((x-grid.x)*grid.s*.5),j=Math.round((y-grid.y)*grid.s*.5)
  return i<0||j<0||i>=grid.w/2||j>=grid.h/2?255:cover[j*grid.w/2+i]
 }
 function value(x,y){
  const i=Math.round((x-grid.x)*grid.s),j=Math.round((y-grid.y)*grid.s)
  return i<0||i>=grid.w||j<0||j>=grid.h?district(x,y):sample(i,j)
 }
 function closest(x,y,limit=46){
  if(!(value(x,y)&32768))return [x,y]
  for(let r=.25;r<limit;r+=.25){
   const n=Math.ceil(16*r)
   for(let j=0;j<n;j++){
    const angle=j*2*Math.PI/n,a=x+r*Math.sin(angle),b=y-r*Math.cos(angle)
    if(!(value(a,b)&32768))return [a,b]
   }
  }
 }
 return {value,closest,cover,ceiling,z:(x,y)=>(value(x,y)&8191)*.001,grid}
}
export function controller(cam,world,walk,s,changed){
 const $=id=>document.getElementById(id)
 const keys=new Set(),touch={x:0,y:0,up:0,boost:false}
 let vx=0,vz=0,vy=0,offset=0,stick=null,ground=0,eye=1.68
 const gait=s.gait={vx:0,vy:0,speed:0,vertical:0,air:0,land:0,age:0,turn:0}
 const moving=()=>!!(keys.size||touch.x||touch.y||touch.up||offset||vx||vz||gait.land>.01)
 const cancel=()=>{keys.clear();vx=vz=gait.speed=gait.turn=gait.vx=gait.vy=0;touch.up=0;releaseStick()}
 const height=()=>s.mode==='ride'?1.82:1.68
 function sync(){
  cam.position.set(s.x,s.z,-s.y)
  cam.rotation.set(s.pitch,-s.yaw,0,'YXZ');cam.updateMatrixWorld()
 }
 function setMode(mode,just=false){
  if(!just&&mode!=='fly'){
   const dest=walk.closest(s.x,s.y)
   if(!dest)return false
   ;[s.x,s.y]=dest
  }
  s.mode=mode;cancel();vy=offset=0;eye=height()
  ground=walk.z(s.x,s.y)
  gait.vertical=gait.air=gait.age=gait.land=0
  if(mode!=='fly'){eye+=ground;s.z=eye;if(!just)s.pitch=clamp(s.pitch,-.23,.36)}
  else if(!just)s.z=Math.max(ground+6,s.z)
  sync();changed();return true
 }
 function pose(p,t,mode){
  const dx=t[0]-p[0],dy=t[1]-p[1]
  ;[s.x,s.y,s.z]=p;s.yaw=Math.atan2(dx,dy);s.pitch=clamp(Math.atan2(t[2]-p[2],Math.hypot(dx,dy)),-1.57079,1.47)
  setMode(mode,true);sync()
 }
 function jump(){
  if(s.raceHold)return
  if(s.mode!=='fly'&&offset<=.001){vy=s.mode==='ride'?1.35:3.92;offset=.002;gait.age=0;gait.land=0}
 }
 function move(dx,dy){
  const x=s.x+dx,y=s.y+dy,v=walk.value(x,y)
  if(v&32768)return false
  const level=(v&8191)*.001
  if(level-ground>.285+offset)return false
  ground=level;s.x=x;s.y=y;return true
 }
 function step(dt){
  if(s.raceHold){sync();return}
  const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+touch.x,
  y=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+touch.y,
  z=Number(keys.has('KeyE')||keys.has('Space'))-Number(keys.has('KeyQ'))+touch.up
  const running=keys.has('ShiftLeft')||keys.has('ShiftRight')||touch.boost
  const speed=s.fieldRace?(s.mode==='ride'?4.72*(running?1.72:1):1.66*(running?2.59:1)):(s.mode==='fly'?clamp(10+s.z*.22,9,58):s.mode==='ride'?(s.third?4.72:6.55):(s.third?1.66:2.7))*(running?(s.third&&s.mode==='ride'?1.72:s.third&&s.mode==='walk'?2.59:2.2):1)
  const scale=dt*speed/Math.max(1,Math.hypot(x,y))
  const a=Math.sin(s.yaw),b=Math.cos(s.yaw)
  let dx=(x*b+y*a)*scale,dy=(y*b-x*a)*scale
  if(s.mode==='fly'){
   s.x=clamp(s.x+dx,-1313,631);s.y=clamp(s.y+dy,-683,878)
   s.z=clamp(s.z+z*speed*dt,walk.z(s.x,s.y)+1.5,660)
  }else{
   const ox=s.x,oy=s.y
   if(s.third&&dt>0){
     const ride=s.mode==='ride'
     const ux=dx/dt,uy=dy/dt,requested=Math.hypot(ux,uy)
     const accelerating=!!requested&&vx*ux+vz*uy>=0
     const rate=ride?(accelerating?12.2:15.8):accelerating?16.2:22.8
     const impulse=(offset>.04&&!ride?.34:1)*rate*dt
     const delta=Math.hypot(ux-vx,uy-vz)
     const k=delta<=impulse?1:impulse/delta
     // Integrate over the acceleration ramp. Braking has no dependence on render frequency.
     let ax=(ux-vx)*k,ay=(uy-vz)*k
     const ramp=delta<=impulse?delta/Math.max(impulse,.0001):1
     dx=(vx+ax*(1-.5*ramp))*dt;dy=(vz+ay*(1-.5*ramp))*dt
     vx+=ax;vz+=ay
     if(!requested&&Math.hypot(vx,vz)<.001)vx=vz=0
   }else vx=vz=0
   if(dx||dy){
    const n=Math.ceil(Math.hypot(dx,dy)/.077)
    dx/=n;dy/=n
    for(let i=0;i<n;i++)if(!move(dx,dy)){if(dx)move(dx,0);if(dy)move(0,dy)}
   }
   if(dt>0){
    const a=(s.x-ox)/dt,b=(s.y-oy)/dt
    if(Math.abs(a)<.0001)vx=0
    if(Math.abs(b)<.0001)vz=0
    const size=Math.hypot(a,b)
    const rate=size>.13&&gait.speed>.13?Math.atan2(a*gait.vy-b*gait.vx,a*gait.vx+b*gait.vy)/dt:0
    gait.turn+=(clamp(rate,-4.,4.)-gait.turn)*(1-Math.exp(-dt*11.5))
    gait.vx=a;gait.vy=b;gait.speed=size
   }
   const prev=offset
   offset=Math.max(0,offset+vy*dt-5.5*dt*dt);vy=offset>0?vy-11*dt:0
   gait.age=offset>0?gait.age+dt:0
   gait.land=prev>0&&!offset?1:gait.land*Math.exp(-dt*12.7)
   gait.vertical=vy;gait.air=offset
   eye+=(ground+height()-eye)*(1-Math.exp(-23*dt))
   s.z=eye+offset
  }
  sync()
 }
 const look=installLook({world,s,move(dx,dy){
   const f=cam.fov*Math.PI/180/Math.max(300,innerHeight)*1.26
   s.yaw+=dx*f;s.pitch=clamp(s.pitch-dy*f,-1.57079,1.515);sync()
 }})
 world.oncontextmenu=e=>e.preventDefault()
 world.addEventListener('wheel',e=>{
  e.preventDefault()
  if(s.third&&s.mode!=='fly'&&!e.ctrlKey){
    s.followDistance=clamp((s.followDistance??3.34)*Math.exp(clamp(e.deltaY*.00175,-.27,.27)),.58,6.85)
    return
  }
  $('fov').value=cam.fov=clamp(cam.fov+Math.sign(e.deltaY)*3,35,82);cam.updateProjectionMatrix()
 },{passive:false})
 addEventListener('blur',cancel)
 addEventListener('keyup',e=>keys.delete(e.code))
 const pad=$('pad')
 // Keep the movement finger separate from camera and jump gestures.
 function releaseStick(e){
  if(e&&e.pointerId!==stick)return
  const pointer=stick
  stick=null;touch.x=touch.y=0;touch.boost=false
  pad.firstElementChild.style.transform='';delete pad.dataset.boost
  if(pointer!==null&&pad.hasPointerCapture(pointer))pad.releasePointerCapture(pointer)
 }
 function handleStick(e){
  if(stick!==e.pointerId)return
  const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
  const distance=Math.hypot(dx,dy)
  // Preserve the original timed course's stick response and flight sensitivity.
  const radius=r.width*(s.fieldRace||s.mode==='fly' ? .34 : .43)
  const tilt=Math.min(1,distance/Math.max(1,radius))
  const amount=tilt<.065?0:tilt
  const gain=amount/Math.max(distance,.001)
  touch.x=dx*gain;touch.y=-dy*gain
  // Hysteresis keeps a thumb resting on the run boundary from flickering.
  const boost=s.mode!=='fly'&&amount>(s.fieldRace ? .82 : touch.boost ? .72 : .86)
  if(boost!==touch.boost){
   touch.boost=boost
   if(boost)pad.dataset.boost=s.mode==='ride'?'骑':'跑'
   else delete pad.dataset.boost
  }
  pad.firstElementChild.style.transform='translate('+touch.x*29+'px,'+(-touch.y*29)+'px)'
 }
 pad.onpointerdown=e=>{
  if(stick!==null||e.button!==0)return
  stick=e.pointerId;pad.setPointerCapture(stick);handleStick(e)
 }
 pad.onpointermove=handleStick
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=releaseStick
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 for(const id of ['up','down']){
  const el=$(id)
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);if(s.mode!=='fly')jump();else touch.up=id==='up'?1:-1}
  el.onlostpointercapture=()=>touch.up=0
 }
 return {look,keys,step,pose,setMode,jump,sync,cancel,moving}
}

