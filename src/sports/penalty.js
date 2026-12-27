import {court,sat,mix,ease,smooth,reach,V,xyz,sin,cos,PI,hypot,abs,G,flight} from './court.js'
import {ball,ring,trail} from './equipment.js'

export function penalty(g){
 const c=court(g,-293.898,28.39,.095),a=c.athlete(),b=ball(c,'goal')
 const goalie=c.athlete({frame:1,skin:2,hair:0,color:1,top:2,pants:5,shoes:0})
 const reticle=ring(c,.202,0xffe379,true,false,.024),guide=trail(c,14)
 const start=[0,-11,.115],goalZ=2.44,post=3.66
 let state='set',t=0,age=0,aim=-.9,power=0,p=[...start],v,goals=0,index=0,perfect=0,blocked=0,lastAim=0
 let saved=false,decided=false,dive=0,guess=0,keeperX=0,wind=0
 const sec=()=>.795-power*.414
 const end=()=>[aim,0,.16+2.88*power**1.7]
 function press(k){
  if(k==='act'&&state==='set'){state='charge';age=0;g.sound('grip')}
 }
 function release(k){
  if(k!=='act'||state!=='charge')return
  state='approach';age=0
  // The keeper commits before contact. Repeated corners become easier to read.
  const read=sin((index+2)*32.341+lastAim*.73+wind*2.3)
  guess=sat(.39*aim+.44*lastAim+1.72*read,-2.88,2.88)
  lastAim=aim
 }
 function strike(){
  const flightTime=sec()
  v=end().map((value,i)=>(value-start[i])/flightTime+(i===2?G*flightTime*.5:0))
  state='flight';age=0;g.sound('kick')
 }
 function outcome(found,word){
  if(decided)return
  decided=true
  if(found){goals++;perfect+=+(abs(p[0])>2.6);g.sound('swish')}else g.sound('miss')
  g.say(word,1.15)
 }
 function keeper(dt){
  const air=state==='flight',amount=air?smooth(.025,.50,age):0
  const drop=air?smooth(.48,.84,age):0
  dive=sat((abs(guess)-.52)/1.44)*Math.sign(guess)*amount
  const z=(.28*sin(PI*amount)+.07*amount)*(1-drop)
  keeperX=mix(.46*sin(t*2.6+index),guess*.48,amount)
  if(!air)wind=t
  goalie.land=.36-.18*amount;goalie.stand(keeperX,-.53,z,PI,t,t*.95,(1-amount)*.24,0)
  goalie.root.rotateZ(dive*(.93+.51*drop))
  const j=goalie.joints;j.Spine.rotation.x=.25*(1-amount)
  for(const side of [-1,1]){
   const name=side>0?'L':'R'
   reach(goalie,name,V(side*(.621-.25*amount)+dive*.196,1.1+amount*(.27+end()[2]*.24),.224))
   reach(goalie,name,V(.271*side,.096,.01),true,V(side*.55,-.05,1))
  }
 }
 function physics(dt){
  const n=Math.max(1,Math.ceil(dt*240)),h=dt/n
  for(let i=0;i<n;i++){
   v[2]-=G*h
   for(let k=0;k<3;k++)p[k]+=v[k]*h
   if(!decided&&p[1]>-.97&&p[1]<-.22){
    for(const name of ['LHand','RHand','LElbow','RElbow','Chest','Head','Hips','LKnee','RKnee','LAnkle','RAnkle']){
     const [x,y,z]=goalie.point(name),limit=name==='Chest'||name==='Hips'?.39:.295
     if(hypot(p[0]-x,p[1]-y,p[2]-z)<limit){
      saved=true;blocked++;v=[(p[0]-x)*13,-4.24,1.69];outcome(false,'被门将扑出');break
     }
    }
   }
   if(!decided&&p[1]>-.16&&p[1]<.17){
    const upright=hypot(abs(p[0])-post,p[1])<.17&&p[2]<goalZ+.1
    const bar=hypot(p[2]-goalZ,p[1])<.171&&abs(p[0])<post+.12
    if(upright||bar){v[1]*=-.52;v[0]*=-.6;v[2]*=-.65;g.sound('rim');outcome(false,bar?'击中横梁':'击中立柱')}
   }
   if(!decided&&p[1]>=.111){
    const ok=abs(p[0])<post&&p[2]<goalZ
    outcome(ok,ok?(abs(p[0])>2.6?'直挂边角！':'进球！'):p[2]>goalZ?'高出横梁':'偏出门框')
   }
   if(p[1]>1.12&&p[2]<goalZ&&abs(p[0])<post&&v[1]>0){v[1]*=-.073;v[0]*=.19;v[2]*=.14}
   if(p[2]<b.r){p[2]=b.r;v[2]=abs(v[2])*.44;v[0]*=.92;v[1]*=.79}
  }
 }
 function step(dt){
  t+=dt;age+=dt
  const pending=state==='set'||state==='charge'
  if(pending)aim=sat(aim+g.axis()*dt*3.85,-4,4)
  if(state==='charge'){
   power=1-abs((age*1.07)%2-1)
   if(age>3.58)release('act')
  }
  const run=state==='approach'?sat(age/.661):state==='flight'?1:0
  const follow=state==='flight'?ease(age/.36):0
  const kick=state==='flight'?1-smooth(.12,.51,age):smooth(.66,1,run)
  const foot=sin(run*PI)
  a.stand(-.851+.684*run+.218*follow,-13.11+1.83*run+.497*follow,0,.312-.18*run,t,run*1.06,foot>.08?sat(foot*3.4):0,.48)
  const j=a.joints
  j.Spine.rotation.x+=kick*.27;j.Chest.rotation.y+=kick*.4
  j.LArm.rotation.z+=.86*kick;j.RArm.rotation.z-=.45*kick
  if(run>.66){
   const z=state==='flight'?.166+.43*kick*smooth(0,.16,age):.111+.25*sin(kick*PI)
   reach(a,'R',V(-.137,z,.017+kick*(.265+.38*follow)-sin(kick*PI)*.596),true)
  }
  if(state==='approach'&&run>=1)strike()
  keeper(dt)
  if(state==='flight'){
   physics(dt)
   if(age>sec()+1.21){
    index++
    if(index===5){
     g.finish({stars:goals===5?3:goals>=3?2:goals>0?1:0,score:goals*100+perfect*12,headline:goals===5?'五球全进':'点球挑战结束',value:goals+' / 5 球',details:['边角破门 '+perfect+' 球','门将扑救 '+blocked+' 次']});return
    }
    p=[...start];power=0;saved=decided=false;age=0;state='set';aim=sin(index*3.6)*.95;return step(0)
   }
  }
  b.set(p,state==='flight'?age*16:0)
  const cameraPush=state==='flight'?smooth(.05,.89,age):0
  const back=g.cam.aspect<.7?2.1:0
  c.frame([-.54+cameraPush*aim*.29,-17.31-back+5.17*cameraPush,2.01+.65*cameraPush],[-.26+aim*.15,-1,.50],40,10.1)
  reticle.visible=pending;reticle.position.copy(xyz(aim,-.18,state==='set'?1.09:end()[2]))
  const inBounds=abs(aim)<3.5&&power<.843
  reticle.material.color.set(inBounds?0x93ffce:0xff785d)
  guide(state==='charge'?u=>flight(start,end(),u,sec()):null,.038)
  g.stats(goals+' 球','第 '+(index+1)+' / 5 轮',blocked+' 次扑救')
  g.meter(power,state==='set'?'左右瞄准，按住蓄力':state==='charge'?'松开射门  ·  力度控制高度':'',inBounds?'normal':'danger',.625,.18)
  g.light(pending?(abs(aim)<1.4?aim>=0?'right':'left':'act'):null)
 }
 return {step,press,release,dispose:c.dispose,inspect:()=>({state,aim,power,index,p,goals,blocked,keeperX})}
}
