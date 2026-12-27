import * as T from 'three'
import {here,dist,courseLength} from './catalog.js'
const $=q=>document.getElementById(q)
const time=t=>Math.max(0,t).toFixed(2)+' s'
export function trials(core,save,onScreen){
 const {s,scene,nav,cam,map,sound,viewUI,people,refresh,notice}=core
 const panel=document.createElement('div')
 panel.id='trailHUD';panel.hidden=true
 panel.innerHTML='<div class="run-clock"><span id="runProgress"></span><b id="runTime"></b><span id="runSplit"></span><button id="runPause" aria-label="暂停计时赛">Ⅱ</button></div><div id="runCountdown"></div><div id="runWaypoint"></div><div id="runHint"></div>'
 $('hud').append(panel)
 let course,phase='idle',clock=0,splits=[],next=1,finish=null,home=null,lastP,prev,hint=0,delta='',tick=0,warm=0
 const waypoint=$('runWaypoint'),counter=$('runCountdown'),vec=new T.Vector3()
 const goal=new T.Group()
 const mat=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,toneMapped:false})
 const field=mat(0x22dfc1,.64),accent=mat(0xe5fff8,.91),stripe=mat(0x12d7ff,.4)
 const ring=new T.Mesh(new T.RingGeometry(2.77,2.96,64),field)
 ring.rotation.x=-Math.PI*.5;goal.add(ring)
 const arch=new T.Mesh(new T.TorusGeometry(2.86,.072,8,64,Math.PI),field)
 arch.position.y=.04;goal.add(arch)
 const halo=new T.Mesh(new T.TorusGeometry(3.04,.024,6,64,Math.PI),accent)
 halo.position.y=.04;goal.add(halo)
 const post=new T.Mesh(new T.CylinderGeometry(.22,.23,6.6,16,1,true),stripe)
 post.position.y=6.45;goal.add(post)
 const tickBox=new T.BoxGeometry(.32,.02,.18)
 for(let i=-7;i<=7;i++){
  const q=new T.Mesh(tickBox,(i%2)?field:accent)
  q.position.set(.334*i,.018,.02);goal.add(q)
 }
 goal.visible=false;scene.add(goal)
 function target(){
  const p=course.pts[next],last=next===course.pts.length-1,a=course.pts[next-1]
  goal.position.set(p[0],core.walk.z(...p)+.032,-p[1])
  goal.rotation.y=-Math.atan2(p[0]-a[0],p[1]-a[1])
  goal.visible=true;field.color.set(last?0xffbf48:0x22dac1);stripe.color.set(last?0xffd453:0x34dfff)
  map.mark(course.pts.slice(next));map.track(p,last?'终点':'第 '+next+' 站','race')
  $('runProgress').textContent=next+' / '+(course.pts.length-1)
 }
 function lineUp(){
  const [p,q]=course.pts
  const dz=course.mode==='ride'?1.82:1.68
  s.third=true;s.poi=null;s.followDistance=3.48
  nav.pose([...p,core.walk.z(...p)+dz],[...q,core.walk.z(...q)+dz],course.mode)
  s.pitch=-.13;people.resetHero();nav.sync();viewUI();refresh()
  lastP=p;prev=save.book.race[course.id];tick=0;next=1;splits=[];finish=null;delta=''
  clock=-3;warm=0;phase='count';s.fieldRace=course.mode;s.raceHold=true
  panel.hidden=false;target()
  $('runSplit').textContent=prev?'最佳 '+time(prev.time):courseLength(course)+' m'
  $('runTime').textContent=time(0)
  $('runHint').textContent=matchMedia('(pointer:coarse)').matches?'推满摇杆加速 · 依次穿过拱门':'按住 Shift 加速，依次穿过拱门'
  hint=4;counter.textContent='3';counter.hidden=false;waypoint.hidden=true
  document.body.classList.add('field-racing')
 }
 function enter(value){
  if(!home)home={state:Object.fromEntries(['x','y','z','yaw','pitch','poi','mode','third','followDistance'].map(k=>[k,s[k]])),goal:map.destination,owner:map.owner,title:map.destinationName,hud:$('hud').hidden}
  course=value
  $('hud').hidden=false
  nav.cancel();lineUp()
 }
 function leave(stay=false){
  if(!home)return
  nav.cancel();goal.visible=false;panel.hidden=true
  s.fieldRace=null;s.raceHold=false;phase='idle';document.body.classList.remove('field-racing')
  map.mark([]);map.clear(true)
  if(!stay){
   Object.assign(s,home.state)
   nav.setMode(s.mode,true);nav.sync();people.resetHero();viewUI()
  }
  if(home.goal)map.track(home.goal,home.title,home.owner)
  $('hud').hidden=home.hud
  if(home.hud)$('bringBack').hidden=false
  home=null;refresh()
 }
 function pause(){
  if(phase!=='play'&&phase!=='count')return
  phase='paused';s.raceHold=true;nav.cancel();onScreen('pause')
 }
 function resume(){
  if(phase!=='paused')return
  phase=clock<0?'count':'play';s.raceHold=clock<0
  lastP=here(s)
 }
 function pass(){
  splits.push(clock);const old=prev?.splits?.[next-1]
  const diff=old?clock-old:0
  delta=old?(diff<=0?'快 ':'慢 ')+time(Math.abs(diff)):'分段 '+time(clock-(splits.at(-2)||0))
  $('runSplit').textContent=delta
  if(++next<course.pts.length){sound.sport('tick');target();return}
  phase='result';s.raceHold=true;goal.visible=false;panel.hidden=true
  nav.cancel();map.clear(true);map.mark([])
  finish={...save.race(course,clock,splits),course,clock,splits}
  sound.sport('whistle');onScreen('result')
 }
 function update(dt){
  if(phase!=='play'&&phase!=='count')return
  if(s.mode!==course.mode||dist(lastP,here(s))>Math.max(2,dt*17)){
   leave();notice('位置或模式改变，已退出计时赛');return
  }
  lastP=here(s)
  if(!document.hidden&&!s.welcoming)clock+=Math.min(dt,.25)
  if(phase==='count'){
   if(!core.stream.stable&&clock<0&&warm<9){warm+=dt;clock=-3;counter.textContent='准备场地';return}
   if(clock>=0){s.raceHold=false;phase='play';sound.sport('whistle')}
   else{
    const n=Math.ceil(-clock)
    if(n!==tick){tick=n;counter.textContent=String(n);sound.sport('tick')}
   }
  }
  const p=course.pts[next],d=dist(here(s),p)
  if(clock>=0){
   counter.textContent='出发';counter.hidden=clock>.72
   $('runTime').textContent=time(clock)
   if(clock>hint)$('runHint').textContent=''
   if(d<=2.85){pass();return}
  }
  stripe.opacity=.23+.1*Math.sin(clock*4)
  vec.set(p[0],goal.position.y+3.8,-p[1]).project(cam)
  const off=vec.z<0||vec.z>1||Math.abs(vec.x)>.78||Math.abs(vec.y)>.73
  waypoint.hidden=d<4.55||clock<-.25
  if(!waypoint.hidden){
   const bearing=Math.atan2(p[0]-s.x,p[1]-s.y)-s.yaw
   const angle=Math.atan2(Math.sin(bearing),Math.cos(bearing))
   const dir=Math.abs(angle)>2.6?'掉头':angle>0?'向右':'向左'
   const label=next===course.pts.length-1?'终点':'第 '+next+' 站'
   const name=off?(Math.abs(angle)>.22?dir:'前方'):label
   const caption=name+'　'+Math.ceil(d)+' m'
   waypoint.style.left=(off?.5:(.5+vec.x*.5))*100+'%'
   waypoint.style.top=(off?.31:Math.max(.24,.5-vec.y*.5))*100+'%'
   waypoint.classList.toggle('offcourse',off)
   if(waypoint.textContent!==caption)waypoint.textContent=caption
  }
 }
 $('runPause').onclick=pause
 addEventListener('blur',pause)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 return {enter,leave,update,pause,resume,retry:lineUp,get active(){return phase!=='idle'},get paused(){return phase==='paused'},get state(){return {course,phase,clock,next,finish,splits}}}
}

