import * as T from 'three'
import paths from './journeys.js'
const {min,max,sin,cos,PI,hypot,atan2}=Math
const clip=(v,a=0,b=1)=>max(a,min(b,v))
const angle=(a,b)=>atan2(sin(b-a),cos(b-a))
const lerp=(a,b,k)=>a+(b-a)*k
const focus=(t,c,r)=>clip(1-Math.abs(c-t)/r)
const meal=t=>max(focus(t,7.45,1.4),focus(t,12.03,1.9),focus(t,18.07,1.67))
const classes=t=>max(focus(t,7.87,1.65),focus(t,9.88,1.5),focus(t,13.81,1.35),focus(t,15.9,1.47),focus(t,18.82,1.14))
const fitness=t=>max(focus(t,7.13,1.72),focus(t,17.6,3.2),focus(t,20.1,1.87))
export function intentions(hour,rain){
 const m=meal(hour),exercise=fitness(hour),lesson=classes(hour)
 return {'用餐':.24+.755*m,'课间':.44+.54*lesson,'运动':rain?.065:.23+exercise*.77,'散步':rain?.05:.35+.53*max(exercise,m)}
}
function lengthTable(row){
 const lengths=[0],p=row.p
 for(let i=1;i<p.length;i++)lengths.push(lengths[i-1]+hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]))
 return {...row,lengths,total:lengths.at(-1)}
}
function point(path,d){
 const {lengths,p}=path
 let i=1
 while(i<lengths.length-1&&lengths[i]<d)i++
 const u=clip((d-lengths[i-1])/(lengths[i]-lengths[i-1]))
 return [lerp(p[i-1][0],p[i][0],u),lerp(p[i-1][1],p[i][1],u)]
}
function tangent(path,d,dir){
 const a=point(path,d-dir*.58),b=point(path,d+dir*.58)
 return atan2(b[0]-a[0],b[1]-a[1])
}
export function enrol(people,rng,s){
 const groups=[]
 for(const [i,line]of paths.entries()){
  const path=lengthTable(line),t=s.hour
  // Canteen walks have their first waypoint on the dining side.
  const inbound=(path.kind==='用餐'?(t%1<.55?.805:.51):.5)
  const dir=rng()<inbound?-1:1
  const pair=(i%4===0||i%11===1)&&path.total>30
  const x={path,dir,d:path.total*(.073+.855*rng()),speed:(pair?1.124:1.22)+.291*rng(),rate:1,
   group:groups.length,elapsed:0,pause:0,kind:path.kind,phase:rng(),pair,trip:0,brake:1,
   progress:0,look:0,stop:null,move:1,queue:0,near:0,seed:rng(),timeToThink:0}
  x.progress=x.d
  x.heading=tangent(path,x.d,dir);x.members=[]
  for(let j=0;j<(pair?2:1);j++){
   const r={id:people.length,seed:Math.floor(rng()*999999),ride:false,speed:x.speed,phase:x.phase,dist:0,dodge:0,swerve:0,
    passDir:0,model:null,x:0,y:0,heading:x.heading,walked:x.d,task:x,side:pair?(j===0?-1:1):0,lane:0,move:1}
   people.push(r);x.members.push(r)
  }
  groups.push(x)
 }
 return groups
}
function planStop(x,rain){
 const {path,d,dir}=x
 const upcoming=arr=>arr.map(i=>path.lengths[i]).filter(l=>(l-d)*dir>.04).sort((a,b)=>(a-b)*dir)
 let choices=upcoming(path.rests)
 const stopBy=choices.filter(v=>Math.abs(v-d)>8)
 const site=stopBy.length?stopBy[Math.min(stopBy.length-1,Math.floor(x.seed*stopBy.length))]:null
 const body=[]
 if(!rain&&site!=null&&(x.pair||x.seed<.68))body.push({at:site,type:x.pair?'交谈':'看手机',delay:x.pair?4.56+x.seed*4:2.66+x.seed*2.72})
 for(const corner of upcoming(path.cross))body.push({at:corner,type:'观察路口',delay:.67+x.seed*.54})
 body.push({at:dir===1?path.total:0,type:'到达',delay:rain?1.1:2.1+x.seed*5.31})
 x.inOrder=body.sort((a,b)=>(a.at-b.at)*dir)
}
export function advance(groups,dt,rain,time,s){
 for(const x of groups){
  const {dir,path}=x
  if(!x.inOrder)planStop(x,rain)
  x.elapsed+=dt
  if(x.pause>0){
   if(rain&&x.stop!=='观察路口')x.pause=Math.min(x.pause,.47)
   x.pause-=dt
   if(x.pause<=0){
    if(x.stop==='到达'){x.dir*=-1;x.trip++;x.inOrder=null}
    x.stop=null
   }
  }
  const slow=1-Math.exp(-dt*5.6)
  const target=tangent(path,x.d,x.dir)
  x.heading+=angle(x.heading,target)*Math.min(1,dt*7.3)
  const entry=x.inOrder?.[0]
  const rem=entry?Math.max(0,(entry.at-x.d)*x.dir):0
  const turn=angle(x.heading,tangent(path,x.d+dir*.84,dir))
  const jog=x.kind==='运动'&&!x.pair&&!rain&&x.seed<.44
  x.run=jog?clip((x.speed-.83)*2):0
  const walking=rain?1.092:jog?1.8:1
  const pace=x.pause>0||!entry?0:Math.min(1,.19+rem*2.3)*Math.max(.26,1-.33*Math.abs(turn))*walking*x.brake
  x.rate=lerp(x.rate,pace,slow);x.brake=1
  const step=x.pause>0?0:Math.min(rem,dt*x.speed*x.rate)
  x.d+=step*x.dir;x.progress+=step
  x.move=lerp(x.move,clip(step/Math.max(1e-6,dt*x.speed*.84)),Math.min(1,dt*12))
  if(x.pause<=0&&entry&&rem<step+.018&&dt){
   const q=x.inOrder.shift();x.stop=q.type;x.pause=q.delay;x.elapsed=0;x.d=q.at
  }
  x.where=point(path,x.d)
  x.target=x.dir>0?path.b:path.a
  x.activity=x.pause>0?x.stop:rain?'赶路避雨':x.brake<.6?'让行':jog?'慢跑':x.pair?'结伴同行':x.kind
  for(const m of x.members){
   m.walked=x.progress;m.move=x.move;m.run=x.run
   m.goal=x.target;m.activity=x.activity
  }
 }
}
export function locate(r,walk,rain,dt){
 const q=r.task,[x,y]=q.where
 const d=rain?.724:.459
 const a=tangent(q.path,q.d,q.dir),base=walk.z(x,y)
 let side=d*r.side
 const free=v=>{
  const xx=x+cos(a)*v,yy=y-sin(a)*v
  return !(walk.value(xx,yy)&49152)&&Math.abs(walk.z(xx,yy)-base)<.149
 }
 if(!free(side))side=0
 r.lane=lerp(r.lane,side,Math.min(1,dt*6.94))
 if(!free(r.lane))r.lane=0
 const single=q.pair&&Math.abs(r.lane)<.243&&r.side===1
 const p=single?point(q.path,q.d-q.dir*1.02):q.where
 r.x=p[0]+cos(a)*r.lane;r.y=p[1]-sin(a)*r.lane
 if(walk.value(r.x,r.y)&49152){r.x=p[0];r.y=p[1]}
 const chatting=q.stop==='交谈'||q.pair&&q.stop==='到达'
 const desired=q.heading-(chatting?r.side*1.36:0)
 r.facing=r.facing==null?desired:r.facing+angle(r.facing,desired)*Math.min(1,dt*6.46)
 r.heading=r.facing
}
// One small prop is shared by all phone users. No texture or draw work for distant walkers.
const phoneBody=new T.BoxGeometry(.077,.15,.012),glass=new T.PlaneGeometry(.067,.131)
const black=new T.MeshStandardMaterial({color:0x182738,roughness:.42}),screen=new T.MeshBasicMaterial({color:0x99d9fd})
function phone(model){
 const body=new T.Mesh(phoneBody,black),face=new T.Mesh(glass,screen)
 face.position.z=-.0065;face.rotation.y=PI;body.add(face)
 body.rotation.x=-.42;model.root.add(body);model.phone=body
 return body
}
export function act(r,t,rain){
 const m=r.model,j=m.joints,task=r.task,mode=r.activity
 const still=1-clip(r.move??1),idle=!!task&&!(task.pause>0)?0:still
 if(m.phone)m.phone.visible=false
 if(r.ride)return
 if(mode==='观察路口'||mode==='让行'){
  j.Head.rotation.y+=sin((task?.elapsed||t)*5)*.55*idle
  return
 }
 if(rain)return
 if(mode==='看手机'&&idle>.07&&r.dist<29){
  j.Head.rotation.x+=.423*idle
  j.RArm.rotation.set(-.366*idle,.073,-.05)
  j.RElbow.rotation.set(-1.875*idle,-.042,.402*idle)
  j.RHand.rotation.x=.66*idle
  const prop=m.phone||phone(m)
  prop.visible=idle>.5
  const p=j.RHand.getWorldPosition(new T.Vector3())
  m.root.worldToLocal(p)
  prop.position.set(p.x+.008,p.y+.069,p.z+.053)
  prop.rotation.set(-.46,-.255,-.05)
 }else if(task?.pair){
  const talk=mode==='交谈'||mode==='到达',phase=t+task.seed*38
  const attention=talk?.38:clip((sin(phase*.95)-.49)*2)
  j.Head.rotation.y+=r.side*.51*attention
  j.Head.rotation.x+=.043*attention*sin(t*6)
  if(talk&&idle>.03){
   const k=(.64+.32*sin(phase*4.62))*idle*clip(.31+r.side*sin(phase*1.51))
   const h=r.side<0?'R':'L'
   j[h+'Arm'].rotation.x-=.32*k;j[h+'Elbow'].rotation.x-=1.53*k
   j[h+'Hand'].rotation.z+=.42*sin(phase*7)*k
  }
 }
}

