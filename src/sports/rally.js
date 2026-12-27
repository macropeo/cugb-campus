import {court,mix,ease,sat,smooth,reach,V,xyz,PI,abs,sin,cos,hypot,lerp3,flight,G} from './court.js'
import {ball,racket,ring} from './equipment.js'

export function rally(g){
 const bird=g.id==='badminton'
 const c=bird?court(g,-227.7,-51.12,.095,-PI/2):court(g,-217.99,-114.149,.095)
 const a=c.athlete(),b=c.athlete({color:0,frame:3,skin:1,hair:4,face:1})
 const tools=[racket(c,bird),racket(c,bird,true)],o=ball(c,bird?'bird':'tennis')
 const depth=bird?4.51:11.16,base=bird?6.7:11.885,radius=bird?2.48:3.96
 const h=bird?1.63:1.02
 const aimMark=ring(c,bird?.257:.412,0xffd368,false,false,bird?.027:.04)
 const landing=ring(c,bird?.285:.346,0xb9f6ff,false,false,.024)
 const net=bird?1.58:1.047
 let state='serve',score=0,theirs=0,strokes=0,best=0,aim=0,t=0,age=0,perfect=0
 let from,to,p=[.77,-depth,h],bounce,dur=0,first,second,can=false,bounced=false,shotQuality=0,serveCount=0,smash=false
 let playerX=0,rivalX=0,meStrike=-9,rivalStrike=-9,side=1,aiSide=-1,reachAI=true,netMiss=false,lock=0,strikeQ=0
 function point(won,reason){
  state='point';age=0;can=false
  if(won){score++;g.sound('swish')}else{theirs++;g.sound('miss')}
  g.say(reason+'　'+score+' : '+theirs,1.39)
 }
 function send(mine,quality=0){
  const sign=mine?1:-1
  state=mine?'forward':'back';age=0;bounced=false;can=false
  strokes++;best=Math.max(strokes,best)
  from=p.slice()
  const spread=mine?aim:radius*(.44+.31*abs(sin(t*1.27)))*Math.sign(sin(serveCount*2.31+strokes*1.12))
  const pos=spread+(mine?1-quality:0)*sin(t*3.51)*(bird?.43:.77)
  const outside=abs(pos)>radius+.04
  smash=bird&&quality>.75&&strokes>1
  const height=bird?(smash?1.28:1.8):h
  to=[pos,sign*depth,height]
  shotQuality=quality
  if(bird){
   // Horizontal drag brings a shuttle down steeply. The overhead return has no bounce.
   dur=(smash?.825:1.31)-.13*quality+(mine?0:.09)
   bounce=[pos*1.032,sign*(depth+.82),.018]
   netMiss=quality<.12&&strokes>1
  }else{
   // Ballistic pre-bounce arc, then a slower, lower bounce at the singles baseline.
   bounce=[mix(from[0],pos,.78),sign*(depth-4.28),o.r]
   first=1.36-.399*quality;second=.424-.063*quality;dur=first+second
   netMiss=quality<.106&&strokes>1
  }
  if(mine){
   meStrike=t
   aiSide=pos>rivalX?1:-1
   const required=abs(pos-rivalX)
   reachAI=required<((bird?3.58:4.59)*(dur-.32)+.42-.21*strokes)&&!(strokes>=5&&quality>.52)&&!(quality>.8&&abs(pos)>.77*radius&&strokes>1)
  }else{
   rivalStrike=t;side=pos>=playerX?1:-1
  }
  strikeQ=outside?0:quality
  g.sound(bird?'bird':'racket')
 }
 function press(k){
  if(k!=='act'||lock>0)return
  if(state==='serve'){
   serveCount++;send(true,.43);return
  }
  if(state!=='back')return
  const gap=dur-age
  if(gap>(bird?.335:.37)){meStrike=t;lock=.245;g.say('早了，等球靠近',.38);g.sound('throw');return}
  if(gap<-.134)return
  const quality=sat(1-abs(gap-.094)/(bird?.241:.275))
  // Anticipate the input by the preparation time of the swing.
  state='swing';strikeQ=quality
  if(quality>.81){perfect++;g.say(bird?'扣杀！':'精准回球',.386)}
 }
 function position(){
  if(bird){
   const u=age/dur,drag=1.19
   const d=(1-Math.exp(-drag*u))/(1-Math.exp(-drag))
   const q=lerp3(from,to,d)
   q[2]=mix(from[2],to[2],u)+G*.5*dur*dur*u*(1-u)
   return q
  }
  if(age<=first)return flight(from,bounce,age/first,first)
  if(!bounced){bounced=true;g.sound('tennis')}
  return flight(bounce,to,(age-first)/second,second)
 }
 function athlete(actor,other,x,speed,stroke,arm){
  const sign=other?-1:1
  const travel=sat(speed*.55),swing=smooth(-.01,.135,stroke)*(1-smooth(.16,.52,stroke))
  actor.land=.124*(1-travel)
  actor.stand(x,-sign*(depth+.327),.054*swing*Number(bird),other?PI:0,t,t*1.36,travel*.61,travel*.59)
  const j=actor.joints
  j.Spine.rotation.x=.123-.17*swing*(bird?1:-.34)
  j.Chest.rotation.y=-arm*sign*(.31-.76*swing);j.Head.rotation.y=-j.Chest.rotation.y*.68
  const key=arm*sign>0?'R':'L',otherArm=key==='R'?'L':'R'
  const dir=arm*sign
  const handZ=bird?1.4+.305*swing:1.046+.152*swing
  reach(actor,key,V(-dir*(.36-.27*swing),handZ,.311+.123*swing))
  reach(actor,otherArm,V(dir*(.32+.172*swing),1.13+.05*swing,.235))
  const hand=actor.point(key+'Hand')
  const aim=[hand[0]+arm*(.37-.625*swing),hand[1]+sign*(.185+.22*swing),hand[2]+(bird?.376:.089)+swing*.14]
  tools[+other](hand,aim)
  return hand
 }
 function step(dt){
  t+=dt;age+=dt;lock=Math.max(0,lock-dt)
  if(state!=='point')aim=sat(aim+g.axis()*dt*radius*1.81,-radius*1.11,radius*1.11)
  let old=playerX,oldR=rivalX
  const chase=state==='back'||state==='swing',attack=state==='forward'
  const move=(a,b,s)=>a+sat(b-a,-dt*s,dt*s)
  if(chase)playerX=move(playerX,to[0]-.677*side,bird?5.33:6.04)
  else if(t-meStrike>.37)playerX=move(playerX,0,2.58)
  if(attack&&age>.14)rivalX=move(rivalX,to[0]-.657*aiSide,(bird?3.88:4.71)*(reachAI?1.17:.644))
  else if(t-rivalStrike>.37)rivalX=move(rivalX,0,2.72)
  if(chase||attack){
   p=position()
   if(netMiss&&abs(p[1])<.79)p[2]=Math.min(p[2],net-.085)
   if(abs(p[1])<.645&&p[2]<net+.02)point(!attack,'触网')
   else if(attack&&age>=dur){
    if(abs(to[0])>radius+.04)point(false,'回球出界')
    else if(!reachAI||abs(rivalX-to[0])>1.27){rivalStrike=t;point(true,smash?'扣杀得分':'落点制胜')}
    else send(false,sat(.47+sin(strokes*1.71+serveCount)*.256+.047*theirs,.24,.9))
   }else if(state==='swing'&&age>=dur)send(true,strikeQ)
   else if(chase&&age>=dur+.154)point(false,'没能接住')
  }else if(state==='point'){
   p[2]=Math.max(o.r,p[2]-dt*(2.31+age*5))
   p[1]+=dt*(p[1]>0?1:-1)*Math.max(0,2-age*2)
   if(age>1.56){
    if(Math.max(score,theirs)>=5){
     g.finish({stars:score===5?(theirs<=1?3:2):score>0?1:0,score:score*100+perfect*5+best*2,value:score+' : '+theirs,
      headline:score>theirs?'拿下比赛':'再来一局',details:['最长回合 '+best+' 拍','精准回球 '+perfect+' 次']});return
    }
    state='serve';age=0;strokes=0;aim=0;side=1;aiSide=-1
   }
  }
  const hand=athlete(a,false,playerX,abs(old-playerX)/(dt||1),t-meStrike,side)
  athlete(b,true,rivalX,abs(oldR-rivalX)/(dt||1),t-rivalStrike,aiSide)
  if(state==='serve')p=[hand[0]+.31,hand[1]+.20,hand[2]+(bird?.303:.061)+sin(t*3)*.038]
  o.set(p,t*15)
  if(bird&&from&&state!=='point')o.body.quaternion.setFromUnitVectors(V(0,1,0),V(0,(age/dur-.5)*1.4,attack?1:-1).normalize())
  const gap=dur-age
  can=state==='back'&&gap<(bird?.335:.37)&&gap>-.134
  aimMark.position.copy(xyz(aim,bird?depth+.68:depth-4.28,.024))
  aimMark.material.color.set(abs(aim)>radius?0xff6856:0xffd853)
  aimMark.visible=state!=='point'
  landing.visible=chase&&state!=='point'
  if(landing.visible){
   landing.position.copy(xyz(to[0],-depth,.023))
   landing.material.color.set(can?0x99ff9a:0xa8dcff)
  }
  const back=(bird?5.45:7.49)+sat(1.05-g.cam.aspect)*3.08
  c.frame([playerX*.48,-depth-back,bird?3.08:3.795],[playerX*.19,0,bird?.41:-.84],bird?49:46,bird?7:11)
  g.marker(state==='back'||attack?c.screen(...p):null,'•')
  g.stats(score+' : '+theirs,strokes+' 拍','先得 5 分')
  const cue=state==='serve'?'选择落点，按下发球':state==='back'?(can?'现在挥拍！':'准备回球'):state==='swing'?'挥拍':attack?'对手接球中':''
  g.meter(state==='back'?sat(1-gap/dur):state==='serve'?0:1,cue,abs(aim)>radius?'danger':'normal',state==='back'?1-.119/dur:null,.185/(dur||1))
  g.light(can||state==='serve'?'act':null)
 }
 return {step,press,dispose:c.dispose,inspect:()=>({state,aim,radius,can,gap:dur-age,strokes,score,theirs,perfect,best,p})}
}
