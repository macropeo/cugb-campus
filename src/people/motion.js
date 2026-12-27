// Distances in metres. The phase runs from mid-stance to the same foot's next mid-stance.
const PI=Math.PI,TAU=2*PI,{cos,sin,atan2,hypot,min,max,sqrt}=Math
const arc=x=>Math.acos(max(-1,min(1,x)))
const mix=(a,b,t)=>a+(b-a)*t
function smooth(a,b,x){
 const u=max(0,min(1,(x-a)/(b-a)))
 return u*u*(3-2*u)
}
function curve(t,a,b,z0,z1,d0,d1){
 const u=(t-a)/(b-a),v=1-u
 return z0+u*u*(1+2*v)*(z1-z0)+(b-a)*u*v*(v*d0-u*d1)
}
const support=run=>mix(.59,.314,run)
export const strideLength=run=>mix(.8024,.84152,run)/support(run)
export const wheelTravel=TAU*.332*1.35
function solve(a,b,c,len1,len2,down,dz,bend,offset,pitch,spread=0){
 const d=min(len1+len2-.00002,max(.045,hypot(down,dz)))
 const t=atan2(-dz,down)-bend*arc((len1*len1+d*d-len2*len2)/(2*len1*d))
 const knee=bend*arc((d*d-len1*len1-len2*len2)/(2*len1*len2))
 a.rotation.set(t-offset,0,spread,'ZXY')
 b.rotation.x=knee;c.rotation.x=pitch-t-knee
}
// Modelled outsole ends at -80 and +168 mm relative to the ankle.
// Rotate about the supporting end to keep the heel / toe fixed on the ground.
function pivot(angle){return .082*sin(angle)+(angle<0?-.080:.168)*(1-cos(angle))}
function step(phase,move,run){
 const stance=support(run),p=(phase+stance*.5)%1
 const stride=strideLength(run),reach=.36-.086*run
 const land=-.202+.126*run,push=.59+.361*run
 let pitch,z,lift=0
 if(p<stance){
   const r=p/stance
   pitch=move*(land*(1-smooth(0,.184,r))+push*smooth(.565,1,r))
   z=move*(reach-stride*p)+pivot(pitch)
 }else{
   // Heel recovery, knee drive, lower-leg extension, then matching ground velocity.
   const r=(p-stance)/(1-stance),velocity=-stride*(1-stance)*move
   const start=(reach-stride*stance)*move+pivot(push*move)
   const finish=reach*move+pivot(land*move)
   const back=start-(.04+.034*run)*move,front=finish+(.04+.067*run)*move
   z=r<.124?curve(r,0,.124,start,back,velocity,0):
     r<.475?curve(r,.124,.475,back,.018*move,0,(1.52+.45*run)*move):
     r<.87?curve(r,.475,.87,.018*move,front,(1.52+.45*run)*move,0):
     curve(r,.87,1,front,finish,0,velocity)
   pitch=move*(push+(.106+.139*run)*smooth(0,.18,r)
       -(push+.106+.139*run-land+.069)*smooth(.19,.81,r)+.069*smooth(.81,1,r))
   lift=move*((.053+.193*run)*smooth(0,.265,r)*(1-smooth(.265,.78,r))
               +(.025+.071*run)*smooth(.43,.7,r)*(1-smooth(.74,1,r)))
 }
 const y=.082*cos(pitch)+max(.168*sin(pitch),-.08*sin(pitch))+lift
 return {z,y,pitch,free:p<stance?0:smooth(0,.096,(p-stance)/(1-stance))*(1-smooth(.9,1,(p-stance)/(1-stance)))}
}
function softLimit(a,b,w=.019){
 const x=max(0,w-Math.abs(a-b))
 return min(a,b)-x*x/(4*w)
}
export function animate(actor,t,pace,move,run){
 const {joints:j,ride}=actor
 const air=actor.air||0,landing=actor.land||0,curveTurn=actor.turn||0
 const crouch=landing*(1.-landing)*4
 const idle=ride?0:(1-move)*(1-air)
 const inhale=sin(t*1.93+(actor.seed||0)*TAU)
 const cycle=pace-Math.floor(pace),a=TAU*cycle
 const shift=ride?0:cos(a+.07)*move*(.027-.013*run)+idle*.008*sin(t*1.04)
 const lean=ride?.48+.058*air:.008+move*(.053+.133*run+.011*run*sin(2*a))+.099*crouch+.066*air
 const back=ride?-.172:0
 const left=ride?null:step(cycle,move,run),right=ride?null:step(cycle+.5,move,run)
 let hips
 if(ride){
  hips=.989+.004*cos(2*a)
  j.WheelB.rotation.x=j.WheelF.rotation.x=pace*TAU*1.35
  j.Crank.rotation.x=a
  j.PedalR.rotation.x=j.PedalL.rotation.x=-a
 }else{
  // Walking crests on the support leg. Running compresses on it and crests in flight.
  hips=mix(.899,mix(.847+.031*cos(2*a),.836-.040*cos(2*a),run),move)
  for(const f of [left,right]){
   // Recover the knee instead of pulling the pelvis down with a swinging foot.
   const span=.8165-.013*f.free
   const reach=sqrt(span*span-f.z*f.z)
   f.y+=f.free*(hips-softLimit(hips,f.y+reach,.027))
   hips=softLimit(hips,reach+f.y,.014)
  }
 }
 if(!ride){
  hips-=.102*crouch+.021*air+.0025*idle*(1+inhale)
  for(const [sign,foot] of [[1,left],[-1,right]]){
    const level=sign>0?actor.leftStep:actor.rightStep
    if(level)foot.y+=level*(1-foot.free*.67)
    if(air>0){
     const lead=actor.takeoff===sign
     foot.y=mix(foot.y,lead?.294:.337,air)
     foot.z=mix(foot.z,lead?.208:-.178,air)
     foot.pitch=mix(foot.pitch,lead?.113:.827,air)
    }
  }
  if(actor.leftStep||actor.rightStep)hips=Math.min(hips,left.y+sqrt(max(.0,.816**2-left.z**2)),right.y+sqrt(max(.0,.816**2-right.z**2)))
 }
 j.Hips.position.set(shift,hips,back)
 const twist=ride?0:-sin(a-.18)*move*(.112+.068*run)
 j.Spine.rotation.set(lean+.007*cos(2.65*t)*(1-move),twist*.43,-.021*move*cos(a)*Number(!ride)+curveTurn*(ride?.052:.022)+idle*.009*sin(t*.77))
 j.Chest.rotation.set(ride?.074:.006*inhale*(1-move),twist*.57-.017*curveTurn,0)
 j.Head.rotation.set(-lean*.88+.01*sin(a*2)*move,.049*sin(.86*t+(actor.seed||0)*TAU)-twist*.81+(actor.look||0)-.029*curveTurn,-j.Spine.rotation.z*.72)
 if(j.Lids){
   // Two light ocular bones. Blink and gaze use a stable per-character offset.
   const q=actor.seed??.5,period=3.27+2.34*q,k=(t+.51+2.1*q)%period
   const lid=(actor.blink??(smooth(.09,.16,k)*(1-smooth(.18,.293,k))))
   if(j.Smile){
    const smile=actor.smile??(.093+.056*sin(t*1.45+q*3.8))
    j.Smile.position.set(0,.00365*smile,-.0018*smile)
   }
   j.Lids.position.set(0,-.0097*lid,.001*lid)
   const u=Math.tanh(sin(t*1.59+q*16)*6),w=sin(.538*t+q*12)
   j.Focus.position.set((.00084*u+.00054*w)*(1-lid),.00061*w,-.00068*lid)
 }
 const tilt=j.Spine.rotation.x+j.Chest.rotation.x
 for(let s=-1;s<=1;s+=2){
  const h=s<0?'R':'L',arm=j[h+'Arm'],elbow=j[h+'Elbow'],hand=j[h+'Hand']
  let footY,footZ,pitch,spread
  if(ride){
   pitch=.08-.115*s*cos(a)
   footY=.303-s*.16*sin(a)+.096+.073*sin(pitch)
   footZ=s*.16*cos(a)-.078+.083*sin(pitch)
   const shY=hips+.17+.25*cos(j.Spine.rotation.x)+.066*cos(tilt)
   const shZ=back+.25*sin(j.Spine.rotation.x)+.066*sin(tilt)
   solve(arm,elbow,hand,.291,.259,shY-1.087,.317-shZ,-1,tilt,-.98,s*.118)
   spread=.014*s
  }else{
   const f=s<0?right:left
   footZ=f.z;footY=f.y;pitch=f.pitch
   const swing=-s*sin(a-.121)
   const lead=actor.takeoff===s
   const folded=run*move
   const swingAngle=.142+move*(.076+.18*run+swing*(.392+.317*run))-tilt
   arm.rotation.set(mix(swingAngle+(s*.033+.018*inhale)*idle-.37*crouch,lead?.537:-.931,air),
      -s*(.074+.213*folded),s*(.113+.052*folded+.34*air+.093*crouch),'ZXY')
   elbow.rotation.x=mix(-.263-move*(.20+.943*run-.154*swing+.065*s*cos(a))-.045*idle*inhale,lead?-.592:-1.17,air)
   if(j[h+'Grip']){
    const curl=.083+.051*inhale*idle+.051*move+.69*folded+.24*air
    j[h+'Grip'].rotation.z=-s*curl
    j[h+'Tips'].rotation.z=-s*(curl*1.287+.107)
   }
   hand.rotation.x=-.022+.093*folded
   hand.rotation.z=s*(.084*folded+.049*idle)
   // Solve the shoulder and elbow before moving the prop to the actual grip.
   // Keep the unoccupied arm in the current walk/run or jump cycle.
   if(s<0&&actor.cover){
    const k=smooth(0,.66,actor.cover),old=arm.rotation.clone()
    const b0=elbow.rotation.x,c0=hand.rotation.x
    const dz=.238-.018*move*run+.006*inhale
    solve(arm,elbow,hand,.291,.259,.145+.014*move*cos(a),dz,-1,tilt,-1.37,-.155)
    arm.rotation.set(mix(old.x,arm.rotation.x,k),mix(old.y,.093+twist*.78,k),mix(old.z,arm.rotation.z,k),'ZXY')
    elbow.rotation.x=mix(b0,elbow.rotation.x,k)
    hand.rotation.x=mix(c0,hand.rotation.x,k)
    hand.rotation.z=mix(hand.rotation.z,-.094,k)
    if(j.RGrip){
     j.RGrip.rotation.z=mix(j.RGrip.rotation.z,.951,k)
     j.RTips.rotation.z=mix(j.RTips.rotation.z,1.109,k)
    }
   }
   // Shift weight over each planted foot while keeping the ankle close to its track.
   spread=atan2(-shift-s*.024*run*move,hips-footY)
  }
  solve(j[h+'Thigh'],j[h+'Knee'],j[h+'Ankle'],.42,.4,(hips-footY)/cos(spread),footZ-back,1,0,pitch,spread)
 }
}
