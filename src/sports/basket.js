import {court,sat,ease,mix,sin,cos,abs,sqrt,hypot,PI,V,xyz,reach,G,flight,smooth} from './court.js'
import {ball,ring,trail} from './equipment.js'
import hoops from './hoops.js'

export function basket(g){
 const [x0,y0,q,board]=g.venue||hoops[0]
 const c=court(g,x0,y0,.095,q*PI*.5),a=c.athlete(),b=ball(c),arc=trail(c,13)
 const rim=3.064,rad=.229,goal=ring(c,.147,0x95ffbd,false,false,.011)
 const stations=[[0,3.8],[-1.68,4.12],[2.63,4.25],[-3.9,4.8],[0,6.75]]
 let t=0,index=0,score=0,made=0,swish=0,streak=0,phase='set',age=0,aim=0,power=0,ideal=0
 let x=0,y=0,theta=0,length=0,position,v,success=false,contact=false,call=false
 const setStation=()=>{
  const [sx,d]=stations[index];x=sx;y=-d;theta=Math.atan2(-sx,d);length=hypot(sx,d)
  ideal=.51+.076*(length-3.8);age=0;power=0;success=contact=call=false
  aim=[0,-.3,.37,-.27,.16][index];phase='set'
 }
 setStation()
 function press(k){if(k==='act'&&phase==='set'){phase='charge';age=0;g.sound('grip')}}
 function release(k){if(k==='act'&&phase==='charge'){phase='release';age=0}}
 function point(u,v,h){return [x+cos(theta)*u+sin(theta)*v,y-sin(theta)*u+cos(theta)*v,h]}
 const endpoint=()=>{
  const miss=power-ideal
  const error=Math.sign(miss)*Math.max(0,abs(miss)-.032)*(2.37+length*.22)
  const side=Math.sign(aim)*Math.max(0,abs(aim)-.04)*.92
  return point(side,length+error,rim)
 }
 const seconds=()=>.794+length*.059
 function fire(){
  const end=endpoint(),sec=seconds()
  v=end.map((w,i)=>(w-position[i])/sec+(i===2?sec*G*.5:0))
  phase='air';age=0;g.sound('throw')
 }
 function result(){
  if(call)return
  call=true
  if(success){
   made++;streak++;if(!contact)swish++
   const add=(index>=3?3:2)
   score+=add;g.say((contact?'弹入篮筐':'空心入网')+'  +'+add,1.06);g.sound('swish')
  }else{
   streak=0;g.sound('miss')
   g.say(abs(aim)>.19?(aim>0?'偏右，向左调':'偏左，向右调'):power>ideal?'出手稍重':'力量不足',1.04)
  }
 }
 function physics(dt){
  const n=Math.max(1,Math.ceil(dt*240)),h=dt/n
  for(let i=0;i<n;i++){
   const z=position[2]
   v[2]-=G*h
   for(let j=0;j<3;j++)position[j]+=v[j]*h
   const [X,Y,Z]=position,rr=hypot(X,Y)
   if(Y>board-.127&&Y<board+.09&&abs(X)<.956&&Z>2.87&&Z<4.17&&v[1]>0&&!success){
    position[1]=board-.127;v[1]*=-.53;v[2]*=.9;contact=true;g.sound('bounce')
   }
   const dr=rr-rad,dz=Z-rim,dist=hypot(dr,dz)
   if(!success&&dist<.127&&rr>.0001){
    const norm=[dr*X/rr,dr*Y/rr,dz].map(k=>k/(dist||1))
    const speed=norm.reduce((p,q,j)=>p+q*v[j],0)
    if(speed<0){
     for(let j=0;j<3;j++){v[j]-=1.66*speed*norm[j];position[j]+=(.127-dist)*norm[j]}
     contact=true;if(speed<-.55)g.sound('rim')
    }
   }
   if(!call&&z>rim&&Z<=rim&&rr<.123&&v[2]<0){success=true;v[0]*=.13;v[1]*=.14;v[2]*=.74;result()}
   if(!call&&(Z<rim-.32&&v[2]<0||age>2.42))result()
   if(Z<b.r){position[2]=b.r;if(v[2]<-.6)g.sound('bounce');v[2]=abs(v[2])*.6;v[1]*=.78;v[0]*=.78}
  }
 }
 function step(dt){
  t+=dt;age+=dt
  if(phase==='charge'){
   power=1-abs((age*1.02)%2-1)
   if(age>3.92)release('act')
  }
  const pending=phase==='set'||phase==='charge'
  if(pending)aim=sat(aim+g.axis()*dt*.87,-1,1)
  const pull=phase==='charge'?smooth(0,.45,age):phase==='release'?1-smooth(.02,.182,age):0
  const lift=phase==='release'?ease(age/.182):phase==='air'?1-smooth(.18,.66,age):0
  const jump=phase==='release'?.092*lift:phase==='air'?.111*(1-smooth(.012,.202,age)):0
  a.land=.246*pull;a.air=jump*1.72
  a.stand(x,y,jump,theta,t);a.joints.Head.rotation.x=-.165-.12*lift
  const wrist=1.21+.22*pull+.673*lift,forward=.381+.05*pull-.074*lift
  for(const side of [-1,1]){
   const key=side>0?'R':'L',guide=side===-1
   const down=guide?.195*lift:.014
   reach(a,key,V(-(side*.112+.045),wrist-down,forward-.114),false,V(-side*.61,-1,.28))
   a.joints[key+'Hand'].rotation.x=-.34+lift*.78
  }
  if(phase!=='air'){
   position=point(.046,forward+.048,jump+a.height*(wrist+.096))
   if(phase==='release'&&age>=.182)fire()
  }else{
   physics(dt)
   if(age>seconds()+1.25&&call){
    index++
    if(index===stations.length){
     g.finish({score:score*100+swish*12,stars:made>=5?3:made>=3?2:made?1:0,headline:made===5?'五投全中':'定点投篮结束',value:score+' 分',details:['命中 '+made+' / 5 球','空心 '+swish+' 球','三分线外 2 轮']});return
    }
    setStation();return step(0)
   }
  }
  b.set(position,phase==='air'?age*14:-pull*.4)
  const zoom=phase==='air'?smooth(.16,.96,age)*.95:0
  const back=g.cam.aspect<.73?5.3:4.76
  c.frame(point(-1.02,-back+zoom,1.735+.57*zoom),point(0,length*.68,1.53+.39*zoom),55,3.74)
  const end=endpoint(),proj=point(aim*.92,length,rim+.035)
  goal.position.copy(xyz(...proj));goal.visible=pending
  const good=abs(aim)<.148
  goal.material.color.set(good?0x91ffc7:0xffcd55)
  arc(phase==='charge'?u=>flight(position,end,u,seconds()):null)
  g.stats(score+' 分','第 '+(index+1)+' / 5 球',length.toFixed(1)+' m')
  g.meter(power,phase==='set'?(good?'已对准，按住蓄力':aim<0?'向右调整准星  →':'←  向左调整准星'):phase==='charge'?'到绿色区域松开':'',good?'normal':'warm',ideal,.065)
  g.light(!pending?null:good?'act':aim>0?'left':'right')
 }
 return {step,press,release,dispose:c.dispose,inspect:()=>({phase,aim,ideal,power,made,index,score,position})}
}
