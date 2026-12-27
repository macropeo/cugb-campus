import * as T from 'three'
import {court,sat,mix,ease,smooth,reach,V,xyz,sin,PI,lerp3} from './court.js'
import {ring} from './equipment.js'

export function climb(g){
 const c=court(g,-296.937,-133.2,.095,-PI/2)
 const actor=c.athlete({hat:0}),h=actor.height
 // Inclination of the eastern panel, surveyed in the source mesh.
 const face=(x,z)=>.00475*x+.00345*z
 const route=[0,-1,1,-1,-1,1,-1,1,1,1,-1,1,-1,-1,-1,1,-1,1,1,-1,1,-1,1,-1,1]
 const n=route.length-1,rows=[],resin=new T.DodecahedronGeometry(.1,0)
 const bolt=new T.CylinderGeometry(.011,.011,.023,9).rotateX(PI/2)
 let current=0,transition=0,energy=100,t=0,retry=0,mistakes=0,combo=0,best=0,rest=0,wait=0,peak=0
 function hold(x,z,size,color,angle){
  const o=c.mesh(resin,color)
  o.scale.set(size*1.29,size*.87,size*.93)
  o.position.copy(xyz(x,face(x,z)-.024,z));o.rotation.z=angle
  const b=c.mesh(bolt,0x39343a)
  b.position.copy(o.position);b.position.z+=size*.09
  return o
 }
 for(let i=0;i<=n;i++){
  const z=1.565+i*.477,base=.83*sin(i*.44)-.046*i/24,delta=.31+.075*sin(4.2*i)
  const row={base,z,points:[],dir:route[i]}
  for(const side of [-1,1]){
   const x=base+side*delta,y=z+side*.066*sin(2.5*i)
   const color=i===0?0x71d8ca:i===n?0xffbf13:side===route[i]?0xe85a23:0x3f718a
   hold(x,y,side===route[i]?1.03:.82,color,sin(i*2.3)*.43)
   row.points.push([x,face(x,y)-.143,y])
   hold(base+side*.255,y-1.295,.56,0x4b7368,sin(i*.77)*.34)
  }
  rows.push(row)
 }
 const line=c.rod(V(),V(0,1,0),0xee7334,.013)
 const anchor=xyz(0,-.15,14.35)
 const harness=c.mesh(new T.TorusGeometry(.148,.026,7,30),0xe67a32)
 harness.rotation.x=-PI/2;harness.scale.x=1.12
 const target=ring(c,.179,0xffed85,true,false,.015)
 const inner=ring(c,.15,0xffa82f,true,false,.009)
 const terminal=ring(c,.135,0x1b2331,true,true,.021)
 terminal.position.copy(anchor)
 const checkpoints=[6,12,18,24]
 const hint=()=>rows[Math.min(n,current+1)].dir
 function press(key){
  if(transition||retry>0||peak>0||current>=n)return
  if(key==='act'){
   if(rest>0)return
   energy=Math.min(100,energy+29);rest=4.4;retry=.69;combo=0
   g.say('调整呼吸  +29',.68);g.sound('step');return
  }
  if(!['left','right'].includes(key))return
  if((key==='right'?1:-1)!==hint()){
   retry=.39;mistakes++;combo=0;energy=Math.max(0,energy-10)
   g.say('手滑了，换另一侧',.55);g.sound('miss');return
  }
  combo=wait<1.64?combo+1:1;best=Math.max(best,combo)
  energy=Math.max(0,energy-(combo>3?3.3:4.1));transition=.00001
  g.sound('grip')
 }
 function finish(ok){
  const stars=ok?(t<=23&&mistakes<=1?3:t<=36?2:1):0
  g.finish({stars,score:ok?Math.max(100,Math.round(2600-25*t-47*mistakes+12*best)):current*4,
   value:ok?t.toFixed(2)+' 秒':(current*.477+1.565).toFixed(1)+' 米',headline:ok?'成功登顶':'体力用尽',
   details:['通过 '+current+' / '+n+' 个抓点','最长连抓 '+best+' 次','失手 '+mistakes+' 次']})
 }
 function step(dt){
  t+=dt;retry=Math.max(0,retry-dt);rest=Math.max(0,rest-dt)
  if(current===n){peak+=dt;if(peak>.72)return finish(true)}
  else if(transition){
   transition+=dt/.465
   if(transition>=1){
    current++;transition=0;wait=0
    if(checkpoints.includes(current)&&current<n){energy=Math.min(100,energy+13);g.say('到达保护点  +13',.69)}
    else if(combo>2&&combo%4===0)g.say('连续 '+combo+' 次',.55)
   }
  }else{
   wait+=dt;energy=Math.max(0,energy-dt*(wait>2?4:1.65))
   if(energy<=0&&dt)return finish(false)
  }
  const a=rows[current],b=rows[Math.min(n,current+1)],u=ease(transition),lift=sin(transition*PI)
  const x=mix(a.base,b.base,u)+.086*b.dir*lift
  const z=mix(a.z,b.z,u)-h*1.48+.012*sin(t*3)-.104*retry
  const y=face(x,z)-.36-.06*lift
  actor.stand(x,y,z,0,t)
  const j=actor.joints
  j.Spine.rotation.x=.12+.042*lift;j.Chest.rotation.z=.081*b.dir*lift
  j.Head.rotation.set(-.36,-.13*b.dir,0)
  for(const sign of [-1,1]){
   const name=sign<0?'L':'R',lead=sign===b.dir,idx=sign<0?0:1
   const p=lerp3(a.points[idx],b.points[idx],lead?smooth(0,.65,transition):smooth(.39,1,transition))
   reach(actor,name,actor.local(...p),false,V(-sign*.62,-.82,-.6))
   const legT=lead?smooth(.35,1,transition):smooth(.02,.7,transition)
   const footX=mix(a.base,b.base,legT)+sign*.255,footZ=mix(a.points[idx][2],b.points[idx][2],legT)-1.195
   reach(actor,name,actor.local(footX,face(footX,footZ)-.20,footZ),true,V(-sign,.08,.24))
  }
  harness.position.copy(xyz(x,y,z+.918*h))
  line.connect(xyz(x,y-.14,z+.95*h),anchor)
  const next=transition?Math.min(n,current+2):Math.min(n,current+1),mark=rows[next],p=mark.points[mark.dir<0?0:1]
  const d=Math.max(3.43,2.35/g.cam.aspect)
  c.frame([x*.69,-d,z+1.36],[x*.69,0,z+1.226],49,2.3)
  target.visible=inner.visible=current!==n
  target.position.copy(xyz(...p));target.position.z+=.025
  target.scale.setScalar(1.09+.091*sin(t*6));inner.position.copy(target.position)
  g.marker(current!==n?c.screen(...p):null,mark.dir<0?'A':'D',mark.dir<0?'left':'right')
  g.stats((a.z+u*.477).toFixed(1)+' m',current+' / '+n+' 点',t.toFixed(1)+' s')
  g.meter(energy*.01,'体力 '+Math.ceil(energy)+'%'+(rest>0?'　休整 '+rest.toFixed(1)+' s':''),energy<25?'danger':'normal')
  g.light(next<=n&&current!==n?(mark.dir<0?'left':'right'):null)
 }
 return {step,press,dispose:c.dispose,inspect:()=>({current,next:hint(),transition,energy,mistakes})}
}
