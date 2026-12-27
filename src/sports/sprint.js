import * as T from 'three'
import {court,sin,PI,abs,mix,sat,smooth,V,xyz,reach} from './court.js'
import {strideLength} from '../people/motion.js'
export function sprint(g){
 const c=court(g,-335.88,-55,.095)
 const roster=[{}, {frame:0,color:0,skin:2,hair:1},{frame:3,color:2,skin:1,hair:4},{frame:1,color:1,skin:2,hair:2},{frame:0,color:7,skin:1,hair:3}]
 const lanes=[0,-1,1,-2,2]
 const runners=roster.map((outfit,i)=>({id:i,a:c.athlete(outfit,i===0?0:1),x:lanes[i]*1.22,s:0,v:0,pace:0,time:null,delay:[0,.26,.21,.31,.17][i],cruise:[0,7.79,8.43,7.12,8.9][i]}))
 const me=runners[0]
 const line=new T.BoxGeometry(9.76,.009,.062),flag=new T.BoxGeometry(.23,.25,.02)
 for(const d of [0,60]){
  const o=c.mesh(line,0xfffcf2);o.position.set(.61,.009,-d)
  for(const n of [-1,1]){
   const x=n*5.04+.61;c.rod(xyz(x,d,0),xyz(x,d,1.97),0xf6f6f0,.024)
   const f=c.mesh(flag,0xea592e);f.position.set(x+n*.116,1.79,-d)
  }
 }
 let t=0,clock=-2.65,signal='',last='',reaction=null,miss=0,drive=0,chain=0,perfect=0,gap=1,falseStart=0,rank=1
 function press(k){
  if(!['left','right'].includes(k)||me.time)return
  if(clock<0){
   if(!falseStart){falseStart=.48;g.say('抢跑，起步延迟',.78);g.sound('miss')}
   return
  }
  if(clock<falseStart||gap<.098)return
  if(last===k){drive*=.67;chain=0;miss++;g.say(k==='left'?'换右脚  D':'换左脚  A',.51);return}
  if(reaction===null)reaction=clock
  last=k
  const skill=1-sat((abs(gap-.234)-.041)/.21)
  if(skill>.76){chain++;perfect++}else chain=0
  drive=sat(drive*.7+1.19+.99*skill+.062*Math.min(chain,6),0,6.9)
  if(chain>1&&chain%6===0)g.say('节奏稳定  × '+chain,.42)
  gap=0;g.sound('step')
 }
 function step(dt){
  clock+=dt;t+=dt;gap+=dt
  const cue=clock<-1.39?'各就位':clock<0?'预备':clock<.53?'跑！':''
  if(dt&&signal!==cue){signal=cue;if(cue){g.say(cue,clock<0?1.17:.52);g.sound(clock>=0?'whistle':'tick')}}
  drive*=Math.exp(-dt*1.98)
  for(const r of runners){
   if(clock>0){
    const target=r.time?Math.max(0,8-(clock-r.time)*6.5):r.id===0?
     (reaction===null?0:Math.min(10.41,2.94+1.61*drive)):
     clock>r.delay?r.cruise*(1+.025*sin(clock*2.81+r.id*2))*(1-.047*smooth(5.2,9,clock)):0
    r.v+=(target-r.v)*(1-Math.exp(-dt*(r.v<target?1.92:1.39)))
    r.s+=r.v*dt
    if(!r.time&&r.s>=60)r.time=clock-(r.s-60)/r.v
   }
   const move=sat(r.v/1.46),run=sat((r.v-1.68)/2.13)
   r.pace+=r.v*dt/(strideLength(run)*r.a.height*Math.max(1,r.v/6.82))
   r.a.stand(r.x,r.s-.155,0,0,t+r.id,r.pace,move,run)
   const prep=(1-smooth(0,2.35,r.v))*(clock<1?1:1-smooth(1,1.4,clock))
   if(prep>0){
    const j=r.a.joints
    j.Spine.rotation.x+=prep*(clock<-1.39?.38:.78)
    j.Head.rotation.x-=.38*prep;j.Hips.position.y-=.142*prep
    j.LArm.rotation.x+=prep*.62;j.RArm.rotation.x-=.88*prep
    reach(r.a,'L',V(.122,.082,.091*prep),true);reach(r.a,'R',V(-.109,.12,-.334*prep),true)
   }
  }
  rank=1+runners.slice(1).filter(r=>me.time?r.time&&r.time<me.time:r.s>me.s+.001).length
  const offset=smooth(7,51,me.s),dist=Math.max(4.36,3.55/g.cam.aspect)
  const zoom=me.time?smooth(0,.86,clock-me.time):0
  c.frame([.31+1.14*offset+3.41*zoom,me.s-dist+dist*.76*zoom,1.68+.081*me.v+.21*offset],[0,me.s+1.61,.94],51,6.65)
  const marker=c.screen(me.x,me.s,1.99)
  g.marker(marker,'你')
  g.stats(Math.min(60,me.s).toFixed(1)+' m','第 '+rank+' / 5 名',Math.max(0,me.time||clock).toFixed(2)+' s')
  g.meter(sat(me.v/10.4),clock<0?'听到哨声再起跑':(me.v*3.6).toFixed(1)+' km/h　'+(chain>=2?'连击 '+chain:'左右交替加速'),'normal')
  g.light(clock<0?null:last==='left'?'right':'left')
  if(me.time&&clock>me.time+.87||clock>27){
   const stars=me.time?rank===1?3:rank<=3?2:1:0
   g.finish({score:me.time?Math.max(1,Math.round(30000-1000*me.time)):0,stars,headline:me.time?'第 '+rank+' 名冲线':'超出时限',
    value:me.time?me.time.toFixed(2)+' 秒':Math.min(60,me.s).toFixed(1)+' m',
    details:[reaction!==null?'起跑反应 '+Math.round(reaction*1000)+' ms':'未起跑','精准踏步 '+perfect+' 次',falseStart?'抢跑 1 次':'同脚连按 '+miss+' 次']})
  }
 }
 return {step,press,dispose:c.dispose,inspect:()=>({clock,dist:me.s,speed:me.v,rank,reaction,perfect,last})}
}
