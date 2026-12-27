import {guides} from '../journal/catalog.js?v=1'
import {enrol,intentions,locate,advance,act} from './routine.js'
import {shelter} from './canopy.js'
import * as T from 'three'
import {threadMaterial,weave} from './fabric.js'
import {human} from './human.js'
import {strideLength,wheelTravel} from './motion.js'
import {outfit,parts,clean,rng,seasons} from './wardrobe.js'
const {cos,sin,atan2,hypot,PI}=Math
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const approach=(a,b,v)=>a+atan2(sin(b-a),cos(b-a))*v
function shadowKit(scene){
 const c=document.createElement('canvas');c.width=c.height=96
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
 g.addColorStop(0,'#FFFFFFbb');g.addColorStop(.45,'#FFFFFF67');g.addColorStop(1,'#FFFFFF00')
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
 const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,color:0x172431,depthWrite:false})
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI*.5),mat,165)
 mesh.frustumCulled=false;mesh.count=0;scene.add(mesh)
 const obj=new T.Object3D()
 return {
  start(){mesh.count=0},
  add(x,h,z,yaw,wide,deep){
   if(mesh.count>=165)return
   obj.scale.set(wide,1,deep);obj.rotation.y=yaw;obj.position.set(x,h+.009,z)
   obj.updateMatrix();mesh.setMatrixAt(mesh.count++,obj.matrix)
  },
  finish(opacity){mesh.visible=!!mesh.count;mat.opacity=opacity;mesh.instanceMatrix.needsUpdate=true}
 }
}
// Animate the sun shadow of nearby skinned meshes every frame, independently of the static campus atlas.
function shadowActors(scene,cam,s,u,small,material){
 const actors=new T.Scene(),width=small?512:1024,range=small?15:23
 actors.name='校园 · 人物投影'
 scene.add(actors)
 const ortho=new T.OrthographicCamera(-range/2,range/2,range/2,-range/2,.15,79)
 const depth=new T.DepthTexture(width,width,T.UnsignedIntType)
 depth.compareFunction=T.LessEqualCompare
 depth.magFilter=depth.minFilter=T.LinearFilter
 const rt=new T.WebGLRenderTarget(width,width,{depthTexture:depth,generateMipmaps:false,stencilBuffer:false})
 const matte=new T.MeshDepthMaterial({colorWrite:false,side:T.DoubleSide})
 const centre=new T.Vector3()
 material.onBeforeCompile=shader=>{
  weave(shader)
  for(const name of ['shadePower','shadowMatrix','shadeMap','ambience'])shader.uniforms[name]=u[name]
  shader.vertexShader=`uniform mat4 shadowMatrix;
uniform highp sampler2DShadow shadeMap;
uniform highp sampler2D ambience;
uniform float shadePower;
varying vec2 sunlightAtRig;
`+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vec3 worldPoint=(modelMatrix*vec4(transformed,1.)).xyz;
 vec3 lightPoint=(shadowMatrix*vec4(worldPoint,1.)).xyz*.5+.5;
 lightPoint.z-=.000019;
 float direct=1.;
 if(shadePower>.001&&max(abs(lightPoint.x-.5),abs(lightPoint.y-.5))<.48)
  direct=mix(1.,texture(shadeMap,lightPoint),shadePower);
 sunlightAtRig=vec2(direct,texture2D(ambience,vec2((worldPoint.x+712.)/744.,(-worldPoint.z+174.)/528.)).r);
 `)
  shader.fragmentShader='varying vec2 sunlightAtRig;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 reflectedLight.directDiffuse*=mix(.05,1.,sunlightAtRig.x);
 reflectedLight.directSpecular*=sunlightAtRig.x;
 reflectedLight.indirectDiffuse*=mix(.59,1.,sunlightAtRig.y);
 `)
 }
 function add(model){
  actors.add(model.root)
  model.shape.layers.enable(2)
 }
 function draw(renderer){
  u.actorShade.value=0
  if(u.shadePower.value<.02||u.climate.value.x>.89||cam.position.y>14)return
  if(!actors.children.some(a=>a.visible&&(a.position.x-s.x)**2+(a.position.z+s.y)**2<225))return
  centre.set(s.x,s.z-.96,-s.y)
  ortho.position.copy(centre).addScaledVector(u.sunDir.value,35)
  ortho.lookAt(centre);ortho.updateMatrixWorld()
  u.actorMatrix.value.multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse)
  const prev=renderer.getRenderTarget()
  actors.overrideMaterial=matte
  try{renderer.setRenderTarget(rt);renderer.render(actors,ortho)}
  finally{actors.overrideMaterial=null;renderer.setRenderTarget(prev)}
  u.actorDepth.value=depth;u.actorShade.value=1/width
 }
 return {add,draw}
}
function route(n,r){
 const [x,y,axis,len,rad]=r.path,arc=PI*rad
 let f,d,a
 n=(n+r.loop)%r.loop
 if(n<len){f=n;d=rad;a=0}
 else if(n<len+arc){a=(n-len)/rad;f=len+sin(a)*rad;d=cos(a)*rad}
 else if(n<len*2+arc){f=2*len+arc-n;d=-rad;a=PI}
 else{a=PI+(n-2*len-arc)/rad;f=sin(a)*rad;d=cos(a)*rad}
 r.x=x+(axis?-d:f);r.y=y+(axis?f:d)
 r.heading=PI*.5+a-(axis?PI*.5:0)
}
function playerConfig(q,season){
 const a=q.get('look')
 if(a&&(a.length===parts.length||a.length===parts.length-1)&&/^\d+$/.test(a))return clean(Object.fromEntries(parts.map((k,i)=>[k,+a[i]])))
 try{const v=localStorage.getItem('cugb.outfit');if(v)return clean(JSON.parse(v))}catch{}
 const seasons={
  spring:[2,2,0,0,1],summer:[0,4,0,0,1],autumn:[5,8,1,0,1],winter:[5,5,1,2,3]
 }
 const [top,color,pants,hat,accent]=seasons[season]||seasons.summer
 return clean({frame:0,skin:1,hair:1,face:1,top,color,pants,hat,accent,bag:1,shoes:0})
}
export function characters(scene,cam,s,walk,u,params,paths,small,notice=()=>{}){
 const gear=shelter(s,scene,walk,notice)
 let actorDelta=0
 const lights=new T.Group(),sky=new T.HemisphereLight(0xe4f1ff,0xeac7a4,1.78),sun=new T.DirectionalLight(0xfff7db,1.92)
 lights.add(sky,sun);scene.add(lights)
 sun.layers.enable(2);sky.layers.enable(2)
 const shared=threadMaterial()
 const shade=shadowActors(scene,cam,s,u,small,shared)
 const shadow=shadowKit(scene),direction=new T.Vector3()
 const people=[],candidates=[],active=new Set()
 let time=0,season=s.season||'summer',far=3.34,hero=null,user=playerConfig(params,season)
 let homeOutfit=user,localOverride=false,control=null,originalMode='walk',facing=null
 s.followDistance=clamp(+params.get('distance')||3.34,.58,6.85)
 s.controlledNPC=null
 let px=s.x,py=s.y,heading=0,move=0,run=0,pace=0,busy=0,changed=0
 s.third=params.get('third')==='1'
 s.crowd=params.has('crowd')?clamp(parseInt(params.get('crowd'),10)||0,0,2):1
 let id=0
 const gen=rng(249)
 for(const path of paths){
  const [, , ,len,rad,ride,n,off]=path
  const loop=2*len+2*PI*rad, rate=ride?3.4+gen()*1.42:1.11+gen()*.39
  for(let i=0;i<n;i++){
   const r={id:id++,seed:Math.floor(gen()*999999),path,ride:!!ride,speed:rate,loop,start:(off+i/n)*loop,phase:gen(),x:0,y:0,heading:0,dist:0,dodge:0,swerve:0,passDir:0,model:null}
   route(r.start,r);people.push(r)
  }
 }
 const live=!params.has('still'),trips=live?enrol(people,gen,s):[]
 for(const r of people){r.walked=r.walked??r.start;r.move=1;r.speedFactor=1;r.brake=1}
 // Story students use the same mesh, weather equipment and lighting as the crowd.
 const hosts=guides.map((guide,i)=>({id:800+i,guide,seed:guide.seed,x:guide.p[0],y:guide.p[1],
  heading:guide.yaw,move:0,walked:0,start:0,speed:0,ride:false,swerve:0,phase:.19,activity:guide.role}))
 const bell=()=>{s.bellUntil=time+2.36}
 function clear(r){if(!r.model)return;r.model.dispose();r.model=null;active.delete(r)}
 function resetHero(){if(hero){hero.dispose();hero=null}move=run=pace=0;heading=s.yaw;px=s.x;py=s.y;far=s.followDistance}
 let studentOutfit=null
 function setPlayer(value,profile=null){
  studentOutfit=profile
  control=s.controlledNPC=null;localOverride=true;homeOutfit=user=clean(value);resetHero()
 }
 function wetRoad(){return s.weather==='rain'||s.weather==='shower'}
 function switchRole(){
  if(control){
    control=null;s.controlledNPC=null;user=homeOutfit
    resetHero()
    return {mode:originalMode,back:true}
  }
  cam.getWorldDirection(direction)
  const choose=[...active].filter(r=>{
    if(r.guide||!r.model?.root.visible||r.ride&&wetRoad()||walk.value(r.x,r.y)&32768)return false
    const dx=r.x-s.x,dy=r.y-s.y,d=hypot(dx,dy)
    if(d>17||s.mode==='fly'&&s.z>17)return false
    const vx=r.x-cam.position.x,vy=r.y+cam.position.z
    if(vx*direction.x-vy*direction.z<.46*hypot(vx,vy))return false
    for(let i=.25;i<d-.2;i+=.2)if(walk.value(s.x+dx*i/d,s.y+dy*i/d)&32768)return false
    r.controlScore=d+.38*(hypot(vx,vy)-vx*direction.x+vy*direction.z)
    return true
  })
  choose.sort((a,b)=>a.controlScore-b.controlScore)
  const r=choose[0]
  if(!r)return null
  originalMode=s.mode==='fly'?'walk':s.mode
  control=r;s.controlledNPC=r.id
  user=clean(r.model.outfit)
  clear(r)
  return {mode:r.ride?'ride':'walk',x:r.x,y:r.y,yaw:r.heading,back:false}
 }
 function onSeason(value){
  if(season===value||!seasons.includes(value))return
  season=value
  if(studentOutfit)homeOutfit=studentOutfit(season)
  else if(!localOverride)homeOutfit=playerConfig(params,season)
  user=control?outfit(control.seed,season,control.ride):homeOutfit
  resetHero()
  for(const r of active)clear(r)
 }
 function placeActor(model,x,y,z,angle,phase,blend=1,run=0,withGround=true){
  const obj=model.root
  obj.visible=true;obj.position.set(x,z,-y);obj.rotation.y=PI-angle
  gear.prepare(model,model===hero,actorDelta)
  model.pose(time,phase,blend,run)
  gear.bind(model,model===hero,time)
  if(!withGround)return
  const ride=model.ride
  shadow.add(x,z,-y,PI-angle,ride?.59:.65,ride?2.08:.81)
  if(ride){
   const dx=sin(angle),dy=cos(angle)
   for(const off of [-.49,.575])shadow.add(x+dx*off,z,-y-dy*off,PI-angle,.21,.48)
  }else if(model.lod===0){
   // Contact footprints under the supporting foot, with no dark spot on a lifted foot.
   obj.updateMatrixWorld(true)
   for(const foot of [model.joints.LAnkle,model.joints.RAnkle]){
    const m=foot.matrixWorld.elements
    const fx=m[12]+m[8]*.045,fy=m[14]+m[10]*.045
    const h=walk.z(fx,-fy),v=clamp(1.45-6.9*(m[13]-h),0,1)
    if(v>.09&&Math.abs(h-z)<.245)shadow.add(fx,h,fy,PI-angle,.225*v,.458*v)
   }
  }
 }
 function updateHero(dt){
  if(s.sport){if(hero)hero.root.visible=false;return}
  if(s.mode==='fly'||!s.third){if(hero)hero.root.visible=false;px=s.x;py=s.y;heading=s.yaw;gear.pov();return}
  const ride=s.mode==='ride'
  if(!hero||hero.ride!==ride){
   resetHero();hero=human(user,ride,0,shared);shade.add(hero)
   if(facing!==null){heading=facing;facing=null}
  }
  const base=walk.z(s.x,s.y),gait=s.gait||{},air=gait.air||0
  const z=base+air,dx=s.x-px,dy=s.y-py,d=hypot(dx,dy)
  px=s.x;py=s.y
  if(d>1.5){heading=s.yaw;move=run=pace=0}
  else if(dt>0){
   const speed=d/dt
   move+=(clamp(speed*.82,0,1)-move)*(1-Math.exp(-dt*15))
   run+=((ride?0:clamp((speed-2.25)/1.65,0,1))-run)*(1-Math.exp(-dt*13))
   if(d>.0002){
    const target=atan2(dx,dy)
    heading=approach(heading,target,1-Math.exp(-dt*(ride?12:17)))
    if(ride||air<.078)pace+=d/(hero.height*(ride?wheelTravel:strideLength(run)))
   }
  }
  if(air>0&&!hero.air)hero.takeoff=sin(2*PI*pace)<0?1:-1
  hero.air=ride?clamp(air/.08,0,1):clamp(air/.43,0,1)
  hero.land=gait.land||0
  hero.turn=(gait.turn||0)*move
  hero.look=move*clamp(atan2(sin(heading-s.yaw),cos(heading-s.yaw))*.22,-.31,.31)
  hero.leftStep=hero.rightStep=0
  if(!ride&&air<.045&&move>.12){
   const step=(sign)=>{
     const phase=(pace+(sign<0?.5:0))%1
     const stance=.59-.276*run
     const u=(phase+.5*stance)%1
     const depth=clamp(.36-.086*run-strideLength(run)*u,-.51,.43)*move*hero.height
     const x=s.x+sin(heading)*depth-sign*.092*cos(heading)
     const y=s.y+cos(heading)*depth+sign*.092*sin(heading)
     const ground=walk.z(x,y)
     return Math.abs(ground-base)<.275&&!(walk.value(x,y)&32768)?clamp((ground-base)/hero.height,-.15,.201)*move:0
   }
   hero.leftStep=step(1);hero.rightStep=step(-1)
  }
  gait.footfall=Math.floor(pace*2+.59-.276*run)
  placeActor(hero,s.x,s.y,z,heading,pace,move,run,air<.08)
  if(s.welcoming){
   const phone=innerWidth<=670&&innerWidth<=innerHeight
   const t=Math.tan(cam.fov*Math.PI/360)
   const dressing=phone&&document.getElementById('welcome').classList.contains('fitting')
   const range=phone?(dressing?5.34:4.98):2.91
   const offset=phone?0:-Math.min(2.2,.365*cam.aspect*range*t)
   const eye=phone?1.26:1.15
   const target=phone?1.04-(dressing?(innerHeight<=730?.305:.282):innerHeight<680?.224:.193)*2*range*t:1.00
   const tx=s.x+cos(s.yaw)*offset,ty=s.y-sin(s.yaw)*offset
   cam.position.set(tx-sin(s.yaw)*range,base+eye,-ty+cos(s.yaw)*range)
   cam.lookAt(tx,base+target,-ty)
   cam.updateMatrixWorld()
   return
  }
  // Trace a small capsule back from the shoulder, including both sides of the camera.
  const yaw=s.yaw,pitch=clamp(s.pitch,-1.30,.41)
  const hx=sin(yaw),hy=cos(yaw),cp=cos(pitch),up=-sin(pitch)
  const focus=clamp((2.72-s.followDistance)/2.08,0,1)
  const near=focus*focus*(3.-2.*focus)
  const h0=(s.z-(ride?1.82:1.68))+(ride?1.11+.54*near:1.094+.491*near)*hero.height
  const range=(s.followDistance+(ride?.59-.37*near:0))*clamp(Math.tan(.506)/Math.tan(cam.fov*.5*PI/180),.81,1.6)
  const lateral=(.204+.052*near+(hero.cover||0)*.165)*(1.-near*clamp(-cos(yaw-heading),0,1))*clamp(cam.aspect,.4,1.)
  let end=range
  for(let p=.14;p<range+.094;p+=.094){
   let blocked=false
   for(let i=-1;i<=1;i++){
    const side=i*.116+lateral*clamp(p/range,0,1)
    const tx=s.x-hx*p*cp+side*hy,ty=s.y-hy*p*cp-side*hx,v=walk.value(tx,ty)
    if(((v&32768)&&walk.ceiling(tx,ty)>0)||(v&8191)*.001>h0+p*up-.145){blocked=true;break}
   }
   if(blocked){end=Math.max(.07,p-.147);break}
  }
  far=end<range&&end<far?end:far+(end-far)*(1-Math.exp(-dt*(end<far?15:8)))
  if(far<.392){
   hero.root.visible=false;gear.pov();cam.position.set(s.x,s.z,-s.y)
   cam.rotation.set(s.pitch,-s.yaw,0,'YXZ')
  }else{
   const side=lateral*clamp(far/range,.08,1.)
   const tx=s.x+hy*side,ty=s.y-hx*side
   const x=tx-hx*far*cp,y=ty-hy*far*cp
   cam.position.set(x,Math.max(walk.z(x,y)+.19,h0+up*far),-y)
   cam.lookAt(tx,h0,-ty)
  }
  cam.updateMatrixWorld()
 }
 function steer(r,dt){
  const right=cos(r.heading),forward=sin(r.heading)
  const bellNear=s.mode==='ride'&&time<s.bellUntil&&hypot(r.x-s.x,r.y-s.y)<11.2
   const lead=bellNear?8.7:r.ride?6.42:wetRoad()?3.05:2.73,space=(r.ride?1.31:wetRoad()?1.36:.93)+(bellNear?.47:0)
   let brake=1
  let want=0
  const project=(x,y,margin,person)=>{
    const a=x-r.x,b=y-r.y
    const along=a*forward+b*right,side=a*right-b*forward
    if(along<-.74*lead||along>lead||Math.abs(side)>margin)return
     if(along>0&&Math.abs(side)<margin*.82&&((person&&(r.ride||bellNear||s.mode==='ride'))||along<1.49)){
      brake=Math.min(brake,clamp((along-(r.ride?1.22:.61))/(r.ride?3.27:1.45),.055,1))
     }
    const t=clamp(1.31-Math.abs(along)/(along<0?.58*lead:lead)*1.30,0,1)
    const strength=t*t*(3-2*t)
    let sign=side>.09?-1:1
    if(person){
     if(!r.passDir)r.passDir=sign
     sign=r.passDir
    }
    const shift=sign*Math.min(margin,Math.max(.0,margin-sign*(-side)))*strength
    if(Math.abs(shift)>Math.abs(want))want=shift
  }
  if(s.mode!=='fly'&&Math.abs(walk.z(r.x,r.y)-s.z)<2.6){
    project(s.x,s.y,space+(s.mode==='ride'?.24:0),true)
    if(!want)r.passDir=0
  }
  // Yield to approaching actors. Compare route centres, so two passing lanes never oscillate.
  if(r.dist<31)for(const other of candidates){
    if(other===r||r.task&&r.task===other.task||Math.abs(other.rx-r.x)>lead||Math.abs(other.ry-r.y)>lead)continue
    if(other.id<r.id||cos(other.bearing-r.heading)<-.45)project(other.rx,other.ry,(r.ride||other.ride)?.98:wetRoad()?1.18:.714,false)
  }
  const ground=walk.z(r.x,r.y)
  const valid=v=>{
    const x=r.x+right*v,y=r.y-forward*v
    return !(walk.value(x,y)&49152)&&Math.abs(walk.z(x,y)-ground)<.205
  }
  if(!valid(want)){
    if(valid(-want)){want=-want;r.passDir=-r.passDir}
    else want=0
  }
  if(r.task&&r.task.pause>0&&!bellNear&&brake>.92)want=0
   if(r.task)r.task.brake=Math.min(r.task.brake,brake)
   else r.brake=brake
   if(brake<.56||bellNear&&Math.abs(want)>.2)r.activity='让行'
   const k=clamp(dt,.0001,.067),dist=(r.ride?2.4:bellNear?1.88:1.28)*k
  const delta=clamp((want-r.dodge)*(1-Math.exp(-k*9.6)),-dist,dist)
  if(valid(r.dodge+delta))r.dodge+=delta
  else r.dodge=0
  r.swerve+=(atan2(delta/k,r.speed)-r.swerve)*(1-Math.exp(-k*9.2))
  r.x+=right*r.dodge;r.y-=forward*r.dodge
  r.heading+=r.swerve
 }
 function update(dt){
  if(!params.has('still')&&s.ready)time+=dt
  onSeason(s.season)
  actorDelta=dt;gear.frame(dt)
  shadow.start();updateHero(dt)
  const day=u.light.value
  sky.intensity=.48+day*1.34;sun.color.copy(u.sunCol.value);sun.intensity=2.55
  sun.position.copy(u.sunDir.value).multiplyScalar(10)
  const radius=small?38:s.quality===0?47:s.quality===2?100:76
  const limit=(small?10:s.quality===0?14:s.quality===2?40:24)*(s.crowd===2?1.32:1)
  const t=s.hour,evening=t<6||t>23,night=t>=1&&t<5.4
  const k=(s.crowd===2?1:.78)*(night?.055:evening?.225:1)
  cam.getWorldDirection(direction)
  const fov=Math.cos(Math.atan(cam.aspect*Math.tan(cam.fov*PI/360))+.21)
  candidates.length=0
  const rainy=wetRoad(),plans=intentions(s.hour,rainy)
  if(live&&s.ready&&s.crowd)advance(trips,dt,rainy,time,s)
  const flow=evening?.36:1
  if(s.crowd&&s.z<radius)for(const r of people){
   if(r===control||r.ride&&rainy)continue
   const recent=r.model&&time-r.last<.46&&r.dist<20
   if(!recent&&(r.task?r.phase>plans[r.task.kind]*k*flow:r.phase>k*(live&&!r.ride?.84:1)))continue
   if(r.task){
    if(!r.task.where)continue
    locate(r,walk,rainy,dt)
   }else if(live){
    const dtime=clamp(time-(r.stamp??0),0,1.3)
    r.stamp=time
    const [, , ,len,rad]=r.path
    const phase=(r.walked%r.loop)%(len+PI*rad),edge=phase>=len?0:Math.min(phase,len-phase)
    const corner=r.ride?.49+.51*clamp(edge/3.4,0,1):.77+.23*clamp(edge/1.5,0,1)
    const speed=corner*r.brake*(rainy?1.09:1)
    r.speedFactor+=(speed-r.speedFactor)*(1-Math.exp(-dt*(speed<r.speedFactor?7.4:2.23)))
    r.move=clamp(r.speedFactor*1.16,0,1);r.brake=1
    r.walked+=dtime*r.speed*r.speedFactor
    route(r.walked,r)
    r.activity=r.ride?(edge<.9?'弯道减速':'骑行'):rainy?'撑伞赶路':'步行'
   }else route(r.start,r)
   const dx=r.x-cam.position.x,dy=r.y+cam.position.z
   const d2=dx*dx+dy*dy
   if(d2>radius*radius||s.welcoming&&d2<9*9||s.sport&&d2<18*18)continue
   const d=Math.sqrt(d2)
   if(d>7&&s.mode!=='fly'&&dx*direction.x-dy*direction.z<d*fov)continue
   r.rx=r.x;r.ry=r.y;r.bearing=r.heading
   r.dist=Math.hypot(d,cam.position.y-1.02)
   candidates.push(r)
  }
  if(s.crowd&&s.z<radius&&!s.welcoming&&!s.sport&&!s.fieldRace&&live)for(const r of hosts){
   const dx=s.x-r.x,dy=s.y-r.y,d=hypot(dx,dy),invited=s.host===r.guide.id
   if(d>Math.min(radius,42)||!invited&&(night||t<6.3||t>22||rainy&&d>16))continue
   const facing=d<5.5&&s.mode!=='fly'?atan2(dx,dy):r.guide.yaw+sin(time*.71+r.seed)*.12
   r.heading=approach(r.heading,facing,1-Math.exp(-dt*4.4))
   r.rx=r.x;r.ry=r.y;r.bearing=r.heading;r.dist=hypot(r.x-cam.position.x,r.y+cam.position.z,cam.position.y-1.02)
   candidates.push(r)
  }
  candidates.sort((a,b)=>(a.dist-(a.guide?4:0))-(b.dist-(b.guide?4:0)))
  const budget=small?1:3
  let visible=0,created=0;changed++
  for(const r of candidates){
   if(visible>=limit)break
   if(!r.guide&&s.chatId!==r.id&&!params.has('still'))steer(r,dt)
   if(hypot(r.x-cam.position.x,r.y+cam.position.z)<.265&&cam.position.y<2.2)continue
   let conflict=false
   for(const other of active){
    if(other.tick!==changed)continue
    const dx=other.x-r.x,dy=other.y-r.y
    if(dx*dx+dy*dy<(r.ride||other.ride?.389:.112)){conflict=true;break}
   }
   if(conflict)continue
   const lod=r.dist<(r.model?.lod===0?15:12)?0:r.dist<(r.model?.lod===1?36:30)?1:2
   if(!r.model||r.model.lod!==lod){
    if(created<budget){
     clear(r)
     r.model=human(outfit(r.seed,season,r.ride),r.ride,lod,shared)
     shade.add(r.model);created++;active.add(r)
    }else if(!r.model)continue
   }
   r.tick=changed;r.last=time;visible++
   const ground=walk.z(r.x,r.y)
   const cycle=(live?r.walked:r.start)/(r.ride?wheelTravel:strideLength(r.run||0))/r.model.height
   const dx=s.x-r.x,dy=s.y-r.y,dist=hypot(dx,dy)
   const glance=!r.ride&&s.mode!=='fly'?clamp(atan2(sin(r.heading-atan2(dx,dy)),cos(r.heading-atan2(dx,dy))),-.35,.35)*clamp((6.-dist)/3.,0,1):0
   r.model.look=(r.model.look||0)+(glance-(r.model.look||0))*(1-Math.exp(-dt*4.1))
   const greets=!r.ride&&s.mode!=='fly'&&r.phase<.477&&cos(r.heading-atan2(dx,dy))>.35
   const smile=.078+(greets?.681*clamp((4.85-dist)/2.21,0,1):0)
   r.model.smile=(r.model.smile||.078)+(smile-(r.model.smile||.078))*(1-Math.exp(-dt*3.83))
   r.model.turn=(r.ride?.78:.51)*r.swerve
   r.footfall=Math.floor(cycle*2+.59)
   const chatting=s.chatId===r.id
   if(chatting){r.model.look=0;r.model.smile=.55;r.model.turn=0}
   placeActor(r.model,r.x,r.y,ground,chatting?atan2(dx,dy):r.heading,cycle,chatting?0:r.move,r.run||0)
   if(live)act(r,time,rainy)
   if(r.guide&&s.chatId!==r.id&&!rainy&&r.dist<11&&s.mode!=='fly'){
    const j=r.model.joints
    const greet=clamp((5.8-dist)/1.4,0,1)*clamp((dist-1.4)*.65,0,1)*clamp(1.6*sin(time*.92+r.seed)-.4,0,1)
    j.RArm.rotation.x-=.71*greet;j.RElbow.rotation.x-=1.42*greet
    j.RHand.rotation.z+=greet*.36*sin(time*8)
    j.Head.rotation.x+=.045*sin(time*3)
   }
  }
  for(const r of active)if(r.tick!==changed){
   r.model.root.visible=false
   if(!s.crowd||r.ride&&wetRoad()||time-r.last>4||active.size>68||changed-r.tick>400)clear(r)
  }
  busy=visible;shadow.finish(.36+day*.34)
 }
 function createAthlete(extra={},lod=0){
  const model=human({...user,bag:0,accent:0,hat:0,pants:5,shoes:2,top:0,...extra},false,lod,shared)
  shade.add(model);return model
 }
 return {hosts,trips,bell,createAthlete,update,people,gear,drawShadows:shade.draw,switchRole,setFacing(a){heading=a;facing=hero?null:a},get heading(){return heading},get distance(){return far},resetHero,onSeason,setPlayer,get user(){return user},get hero(){return hero},get active(){return active},get visible(){return busy}}
}
