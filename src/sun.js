import * as T from 'three'
import {updateRooms} from './windows.js'
export const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
export function smooth(lo,hi,x){const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t)}
export function civilTime(){const d=new Date(Date.now()+8*3600000);return d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600}
export function hhmm(t){const m=Math.floor((((t%24)+24)%24)*60+.000002)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
export function readTime(t){
 if(t==='now')return civilTime()
 if(t&&t.includes(':')){const [h,m]=t.split(':').map(Number);return (h+m/60)%24}
 return t!=null&&t!==''&&Number.isFinite(+t)?(+t%24+24)%24:15.7
}
export function period(t){
 return t<4.6?'深夜':t<6.3?'日出':t<10.3?'清晨':t<13.7?'正午':t<17.9?'午后':t<19.1?'傍晚':t<20.1?'日落':t<22.9?'夜晚':'深夜'
}
const phi=39.99*Math.PI/180
export const daylight={date:'',dec:0,noon:12.2,dusk:18,sunrise:5.5,sunset:19}
export function day(date='2026-06-01'){
 let ms=Date.parse(date+'T12:00:00Z')
 if(!Number.isFinite(ms))return day('2026-06-01')
 const n=(ms-Date.UTC(new Date(ms).getUTCFullYear(),0,0,12))/86400000
 const a=(n-81)*2*Math.PI/365
 const dec=23.44*Math.PI/180*Math.sin(a)
 const eq=9.87*Math.sin(2*a)-7.53*Math.cos(a)-1.5*Math.sin(a)
 const noon=12+(4*(120-116.35)-eq)/60
 const half=deg=>Math.acos(clamp((Math.sin(deg*Math.PI/180)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec)),-1,1))*12/Math.PI
 // A low sun is screened by nearby buildings before the sun reaches the horizon.
 const dusk=Math.ceil(60*(noon+half(10)))/60
 Object.assign(daylight,{date,dec,noon,dusk,sunrise:noon-half(-.83),sunset:noon+half(-.83)})
 return daylight
}
day()
export function solar(time){
 const {dec,noon}=daylight,h=(time-noon)*Math.PI/12
 const up=Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(h)
 const east=-Math.cos(dec)*Math.sin(h)
 const south=Math.sin(phi)*Math.cos(dec)*Math.cos(h)-Math.cos(phi)*Math.sin(dec)
 const dir=new T.Vector3(east,up,south).normalize()
 const day=smooth(-.149,.166,up)
 const warm=(1-smooth(.005,.43,up))*smooth(-.21,-.026,up)
 return {dir,up,day,warm}
}
export function onTime(clouds=0){return Math.round((daylight.dusk-.58*clouds)*60)/60}
const overcast=new T.Color(),greyBlue=new T.Color()
export function updateClock(u,t){
 t=(t+24)%24
 const {dir,up,day,warm}=solar(t)
 u.hour.value=t;u.sunDir.value.copy(dir);u.light.value=day;u.dusk.value=warm
 u.lamps.value=1-smooth(.005,.163,up)
 const clouds=u.climate?.value.x||0
 if(u.roomLight)updateRooms(u.roomLight.value,t,onTime(clouds))
 u.sunCol.value.setRGB(1,.945,.84).lerp(new T.Color(1,.438,.168),warm*.94)
 u.sunCol.value.multiplyScalar((.75+.16*day)*smooth(-.035,.143,up))
 u.skyFill.value.setRGB(.044,.065,.112).lerp(new T.Color(.302,.359,.436),day)
 u.skyFill.value.lerp(new T.Color(.213,.2,.236),warm*.72)
 u.air.value.setRGB(.022,.045,.088).lerp(new T.Color(.685,.936,1.345),day)
 u.air.value.lerp(new T.Color(.872,.462,.252),warm*.65)
 u.blue.value.setRGB(.0016,.0047,.017).lerp(new T.Color(.078,.245,.532),day)
 u.blue.value.lerp(new T.Color(.035,.055,.126),warm*.78)
 if(clouds>.001){
  const c=u.climate.value,wet=c.y
  const lev=day*(1-.36*wet)
  overcast.setRGB(.029+.566*lev,.043+.612*lev,.074+.655*lev)
  greyBlue.setRGB(.011+.267*lev,.018+.316*lev,.033+.395*lev)
  if(c.w>.01)greyBlue.lerp(overcast,.825)
  u.air.value.lerp(overcast,clouds)
  u.blue.value.lerp(greyBlue,clouds)
  u.sunCol.value.multiplyScalar(1.-.97*clouds)
  u.skyFill.value.lerp(overcast.multiplyScalar(.92),clouds*.82)
  u.lamps.value=1-smooth(.005,.163+clouds*.114,up)
 }
}
export function clockShadow(renderer,world,u,shadowMat,quality=1){
 const size=quality===2?4096:quality===1?3072:2048
 const depth=new T.DepthTexture(size,size,T.UnsignedIntType)
 depth.compareFunction=T.LessEqualCompare;depth.magFilter=depth.minFilter=T.LinearFilter
 const rt=new T.WebGLRenderTarget(size,size,{depthTexture:depth,generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter,stencilBuffer:false})
 const ortho=new T.OrthographicCamera(-1,1,1,-1,.1,1600)
 ortho.layers.set(1)
 let prev=-Infinity,stamp=-1,rev=-1,lastSize=0,lastT=-100,lastX=Infinity,lastZ=Infinity
 const view=new T.Vector3(),target=new T.Vector3(),aim=new T.Vector3(),inverse=new T.Quaternion()
 function redraw(cam,now,revision,force=false){
  const cs=u.sunDir.value,night=cs.y<.002
  const dt=Math.abs(lastT-u.hour.value)
  if(night&&stamp>=0){u.shadePower.value=0;return}
  const a=cam.position.y,range=Math.min(565,Math.max(81,65+a*1.28))
  cam.getWorldDirection(view)
  const forward=Math.min(a/Math.max(-view.y,.16),range*.58)
  const look=a<14?34:forward
  target.set(cam.position.x+view.x*look,4,cam.position.z+view.z*look)
  if(range>=435)target.set(-344,2,-84)
  const delta=Math.hypot(target.x-lastX,target.z-lastZ)
  const dirty=dt>.013||delta>range*.135||Math.abs(range-lastSize)>Math.max(8,range*.073)||revision!==rev||!u.shadePower.value
  if(!force&&(!dirty||now-prev<(dt>.17?49:180)))return
  lastX=target.x;lastZ=target.z;lastSize=range;lastT=u.hour.value;rev=revision
  prev=now;stamp=1
  // Align the light-space raster with the world as the camera and tile coverage move.
  // In particular a sideways step on the ground should not resample every shadow edge.
  ortho.left=ortho.bottom=-range;ortho.right=ortho.top=range
  ortho.near=1;ortho.far=1750
  aim.copy(cs);aim.y=Math.max(.032,aim.y);aim.normalize()
  ortho.position.copy(aim);ortho.lookAt(0,0,0)
  // Choose the nearest whole texel in the light plane, preserving the vertical range.
  const pitch=2*range/size
  target.applyQuaternion(inverse.copy(ortho.quaternion).invert())
  target.x=Math.round(target.x/pitch)*pitch
  target.y=Math.round(target.y/pitch)*pitch
  target.z=Math.round(target.z/8)*8
  target.applyQuaternion(ortho.quaternion)
  ortho.position.copy(target).addScaledVector(aim,850)
  ortho.updateProjectionMatrix();ortho.updateMatrixWorld()
  u.shadowMatrix.value.multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse)
  u.shadowSize.value.set(1/size,range/size)
  const before=renderer.getRenderTarget()
  renderer.setRenderTarget(rt);world.overrideMaterial=shadowMat
  renderer.render(world,ortho)
  world.overrideMaterial=null;renderer.setRenderTarget(before)
  u.shadeMap.value=depth;u.shadePower.value=night?0:smooth(0,.07,cs.y)
 }
 return {redraw,dispose(){rt.dispose();depth.dispose()}}
}
