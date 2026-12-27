// China University of Geosciences (Beijing) · location-aware campus audio
import {clips,steps} from './sound-bank.js'
import {streets,courts} from './sound-map.js'
const $=id=>document.getElementById(id), sat=x=>Math.max(0,Math.min(1,x))
const ramp=(x,a,b)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const power=v=>Math.pow(v*.01,1.38)
const key='cugb.audio.1'
const defaults={volume:68,environment:66,actions:82,muted:false}
function preferences(){
 const out={...defaults}
 try{
  const v=JSON.parse(localStorage.getItem(key))
  for(const p of ['volume','environment','actions'])if(Number.isFinite(v?.[p]))out[p]=Math.round(100*sat(v[p]/100))
  out.muted=v?.muted===true
 }catch{}
 return out
}
// The map uses metres east/north. Right is (cos(yaw), -sin(yaw)).
function strongest(points,x,y,rightX,rightY,radius){
 let gain=0,pan=0,range=Infinity
 for(let k=0;k<points.length;k++){
  const line=points[k],a=line[0]-x,b=line[1]-y,u=line[2]-x,v=line[3]-y
  if(Math.max(a,u)<-radius||Math.min(a,u)>radius||Math.max(b,v)<-radius||Math.min(b,v)>radius)continue
  const dx=u-a,dy=v-b,t=sat(-(a*dx+b*dy)/(dx*dx+dy*dy||1))
  const px=a+t*dx,py=b+t*dy,d=Math.sqrt(px*px+py*py)
  const vol=(line[4]??1)*ramp(d,radius,3)/(1+d*d/(.135*radius*radius))
  if(vol>gain){gain=vol;range=d;pan=(px*rightX+py*rightY)/(d+3)}
 }
 return {gain,pan,range}
}
export function campusSound(s,walk,people,u,params,notice){
 const prefs=preferences(),blocked=params.get('sound')==='off'
 const Ctx=window.AudioContext||window.webkitAudioContext
 const clipsReady=new Map(),pending=new Map(),errors=new Set(),voices=new Map()
 const tracks=new Set(),lastCue={},nearby=new WeakMap(),events=Object.create(null)
 const audit=params.has('audioTest'),history=[]
 let ctx,limiter,master,ambient,foley,shelter,ui,windBuf,failed=false
 let lastX,lastY,lastZ,previousMode,wasAir=false,walkDir=0,lastStrike=-1,lastBell=-10
 let firstStride=0,walkTime=-5,lastEnv=-10,lastEngine=-1,flySpeed=0,lastClick=-5
 let roof=false,ground='stone',roadMix=0,courtMix=0,openSky=1
 const quiet=()=>blocked||prefs.muted||prefs.volume===0
 function save(){
  try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
 }
 function record(name,info=''){
  if(!audit)return
  events[name]=(events[name]||0)+1
  history.push([Math.round(ctx.currentTime*1000),name,info])
  if(history.length>100)history.shift()
 }
 function meter(param,target,decay=.07){
  if(!Number.isFinite(target))return
  param.setTargetAtTime(target,ctx.currentTime,decay)
 }
 function controls(){
  for(const p of ['volume','environment','actions']){
   $('mix-'+p).value=prefs[p]
   $('mix-'+p).setAttribute('aria-valuetext',prefs[p]+'%')
   $('mix-'+p).style.setProperty('--vol',prefs[p]+'%')
   $('mix-'+p+'-out').value=prefs[p]+'%'
  }
  const btn=$('muteSound')
  btn.setAttribute('aria-pressed',String(quiet()))
  btn.setAttribute('aria-label',quiet()?'开启声音':'静音')
  btn.title=quiet()?'开启声音 · J':'静音 · J'
  $('soundState').textContent=!Ctx||failed?'当前设备暂不支持声音':blocked?'本次预览已静音':quiet()?'静音':'已开启'
  if(!master)return
  // One smooth master envelope. Submix choices remain intact after mute.
  meter(master.gain,quiet()?0:power(prefs.volume),.012)
  meter(ambient.gain,power(prefs.environment),.04)
  meter(foley.gain,power(prefs.actions),.04)
  meter(ui.gain,power(prefs.actions)*.69,.04)
 }
 function mixNode(dst,gain=1){
  const g=ctx.createGain();g.gain.value=gain;g.connect(dst);return g
 }
 function lowpass(dst,freq){
  const f=ctx.createBiquadFilter()
  f.type='lowpass';f.frequency.value=freq;f.Q.value=-2.4;f.connect(dst)
  return f
 }
 function stereo(dst,value){
  if(!ctx.createStereoPanner)return null
  const b=ctx.createStereoPanner()
  b.pan.value=Math.min(1,Math.max(-1,value));b.connect(dst)
  return b
 }
 function fetchSound(k){
  if(clipsReady.has(k))return Promise.resolve(clipsReady.get(k))
  if(pending.has(k))return pending.get(k)
  const clip=clips[k]
  if(errors.has(k)||!clip||!ctx)return Promise.resolve(null)
  const job=(async()=>{
   try{
    const r=await fetch(new URL('../assets/sfx/'+k+'.mp3?v='+clip.hash,import.meta.url))
    if(!r.ok)throw Error(r.status+' '+k)
    const decoded=await ctx.decodeAudioData(await r.arrayBuffer())
    if(decoded.duration+.03<clip.seconds)throw Error('音频不完整')
    // Most decoders already remove the LAME delay. Trim padded WebKit decodes only.
    let buf=decoded
    if(decoded.duration-clip.seconds>.013){
     const length=Math.round(clip.seconds*decoded.sampleRate)
     const start=Math.min(decoded.length-length,Math.round(1105*decoded.sampleRate/clip.rate))
     buf=ctx.createBuffer(decoded.numberOfChannels,length,decoded.sampleRate)
     for(let ch=0;ch<decoded.numberOfChannels;ch++)buf.copyToChannel(decoded.getChannelData(ch).subarray(start,start+length),ch)
    }
    clipsReady.set(k,buf);return buf
   }catch(e){errors.add(k);console.warn('跳过未能加载的音效',k,e.message);return null}
   finally{pending.delete(k)}
  })()
  pending.set(k,job)
  return job
 }
 function begin(){
  if(!Ctx||blocked||failed||document.hidden||quiet())return
  if(!ctx){
   try{
    ctx=new Ctx({latencyHint:'interactive'})
    limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-10;limiter.knee.value=8;limiter.ratio.value=7
    limiter.attack.value=.003;limiter.release.value=.19
    limiter.connect(ctx.destination)
    master=mixNode(limiter,0)
    shelter=lowpass(master,15800)
    ambient=mixNode(shelter,0);foley=mixNode(master,0);ui=mixNode(master,0)
    windBuf=windNoise()
    controls()
   }catch(e){failed=true;controls();console.warn('音效初始化失败，继续无声漫游',e.message);return}
  }
  if(ctx.state!=='running'){
   ctx.resume().catch(()=>{})
  }
  if(prefs.actions>0){fetchSound('steps');fetchSound('wheel');fetchSound('bell')}
 }
 function unlock(e){if(e.isTrusted&&(!ctx||ctx.state!=='running'))begin()}
 for(const type of ['pointerdown','keydown','touchend','click'])addEventListener(type,unlock,{capture:true,passive:true})
 function halt(){
  if(!ctx)return
  lastX=undefined
  if(ctx.state==='running')ctx.suspend().catch(()=>{})
 }
 function wake(){if(ctx&&!document.hidden&&!quiet())begin()}
 document.addEventListener('visibilitychange',()=>document.hidden?halt():wake())
 addEventListener('pagehide',halt)
 addEventListener('pageshow',wake)
 addEventListener('online',()=>{errors.clear();wake()})
 function toggle(){
  if(blocked||!Ctx||failed)return
  prefs.muted=!quiet()
  if(!prefs.muted&&!prefs.volume)prefs.volume=defaults.volume
  controls();save()
  if(!prefs.muted)begin()
  else {
   // Finish the short master fade before stopping the audio clock.
   for(const t of tracks)try{t.stop(ctx.currentTime+.07)}catch{}
   setTimeout(()=>{if(quiet())halt()},115)
  }
  notice(prefs.muted?'声音已关闭':'声音已开启',980)
 }
 $('muteSound').onclick=toggle
 for(const p of ['volume','environment','actions']){
  const el=$('mix-'+p)
  el.addEventListener('input',()=>{
   prefs[p]=+el.value
   if(p==='volume'&&prefs.volume>0)prefs.muted=false
   controls()
   if(!quiet())begin()
  })
  el.addEventListener('change',save)
 }
 controls()
 // Wind is filtered, correlated noise. Vary its pitch with gusts and forward airspeed.
 function windNoise(){
  const n=Math.floor(ctx.sampleRate*4.75),buf=ctx.createBuffer(1,n,ctx.sampleRate)
  let last=0,seed=43
  const a=buf.getChannelData(0)
  for(let i=0;i<n;i++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0
   last=.962*last+.064*(seed/2147483648-1)
   a[i]=last
  }
  for(let i=0;i<720;i++)a[i]+=(a[n-1]-a[0])*(1-i/720)
  return buf
 }
 function bed(id,k,target,pan=0,pitch=1,cutoff=14900,fade=.32,group=ambient){
  let v=voices.get(id)
  const buf=k==='wind'?windBuf:clipsReady.get(k)
  if(!v){
   if(target<.0015)return
   if(!buf){fetchSound(k);return}
   const volume=mixNode(group,0),balance=stereo(volume,pan),filter=lowpass(balance||volume,cutoff)
   const src=ctx.createBufferSource()
   src.buffer=buf;src.loop=true;src.playbackRate.value=pitch
   src.loopEnd=Math.min(buf.duration,clips[k]?.seconds??buf.duration)
   src.connect(filter);src.start(0,Math.random()*src.loopEnd)
   v={volume,balance,filter,src,silent:0};voices.set(id,v)
  }
  v.target=target
  if(target<.0005){
   if(!v.silent)v.silent=ctx.currentTime
   if(ctx.currentTime-v.silent>Math.max(1.1,fade*7)){
    v.src.stop();for(const n of [v.src,v.filter,v.balance,v.volume])n?.disconnect()
    voices.delete(id);return
   }
  }else v.silent=0
  meter(v.volume.gain,target,fade)
  if(v.balance)meter(v.balance.pan,pan,.125)
  meter(v.src.playbackRate,pitch,.13)
  meter(v.filter.frequency,cutoff,.19)
 }
 function shot(k,gain,pan=0,pitch=1,hit,group=foley){
  const buf=clipsReady.get(k)
  if(!buf||!gain||tracks.size>18||quiet()||document.hidden||ctx.state!=='running')return false
  const src=ctx.createBufferSource(),vol=mixNode(group,gain),balance=stereo(vol,pan)
  src.buffer=buf;src.playbackRate.value=pitch;src.connect(balance||vol)
  tracks.add(src)
  src.onended=()=>{tracks.delete(src);src.disconnect();balance?.disconnect();vol.disconnect()}
  if(hit)src.start(ctx.currentTime,hit[0],hit[1])
  else src.start(ctx.currentTime)
  return true
 }
 function foot(material,gain,pan,pitch,kind='walk',group=foley){
  const list=steps[material]
  if(!list||gain<.003)return
  let next=Math.floor(Math.random()*list.length)
  if(next===lastCue[material])next=(next+1)%list.length
  lastCue[material]=next
  if(shot('steps',gain*(.91+.14*Math.random()),pan,pitch*(.944+.105*Math.random()),list[next],group))record(kind,material)
 }
 function syntheticClick(e){
  if(!e.isTrusted||!ctx||ctx.state!=='running'||quiet()||!prefs.actions||ctx.currentTime-lastClick<.055)return
  if(!e.target.closest?.('#hud button,#settings button,#atlas button')||e.target.closest('#bikeRing,#muteSound,#up,#down'))return
  lastClick=ctx.currentTime
  const src=ctx.createBufferSource(),v=mixNode(ui,.088),f=lowpass(v,1450)
  src.buffer=windBuf;src.playbackRate.value=1.72;src.connect(f)
  f.type='bandpass';f.Q.value=1.21
  v.gain.exponentialRampToValueAtTime(.00012,lastClick+.046)
  src.onended=()=>{src.disconnect();v.disconnect();f.disconnect()}
  src.start(lastClick,.815,.104)
  record('click')
 }
 document.addEventListener('click',syntheticClick,true)
 async function ring(){
  if(s.mode!=='ride'||document.hidden||s.sport)return
  people.bell()
  if(quiet()||!prefs.actions)return
  begin()
  if(!ctx||ctx.currentTime-lastBell<.63)return
  lastBell=ctx.currentTime
  const buf=await fetchSound('bell')
  if(!buf||ctx.currentTime-lastBell>.75||s.mode!=='ride')return
  if(shot('bell',.44,.14,.977+Math.random()*.035))record('bell')
 }
 $('bikeRing').onclick=ring


 function covered(x,y,z){
  const c=walk.ceiling(x,y)
  return c!==255&&(c&127)*.5>z+.17
 }
 function underfoot(x,y,under){
  if(!under&&s.weather==='snow')return 'snow'
  if(!under&&(s.weather==='shower'||s.weather==='rain'||u.moisture.value.x>.45))return 'wet'
  return (walk.value(x,y)&16384)?'grass':'stone'
 }
 function environment(t,dx,dy,h){
  const air=s.mode==='fly',snow=s.weather==='snow',intensity=s.weather==='shower'?1:s.weather==='rain'?.58:0
  const cold=s.season==='winter',warm=s.season==='summer',sun=u.sunDir.value.y
  const day=ramp(sun,-.1,.14)
  const close=1/(1+((h-1.6)/50)**2),calm=1-.75*intensity
  const timeOfDay=s.hour
  const traffic=ramp(timeOfDay,4.8,7.7)*ramp(timeOfDay,24,21.3)
  const quietHours=ramp(timeOfDay,5.4,7.6)*ramp(timeOfDay,21.9,20.5)
  const road=strongest(streets,s.x,s.y,dx,dy,128)
  const court=strongest(courts,s.x,s.y,dx,dy,54)
  const under=covered(s.x,s.y,s.z)
  openSky=under?.43:1
  const mix=prefs.environment>0?openSky:0,overhead=.29+close*.71
  const active=s.crowd?(s.crowd===2?1:.82):0
  meter(shelter.frequency,under?2700:snow?8400:15500,.24)
  const spring=s.season==='spring'
  const leaf=(spring?.53:cold?.19:.39)*calm*(snow?.25:1)*day
  const dusk=(warm?.43:spring?.14:cold?0:.23)*(1-day)*calm*(snow?0:1)
  roadMix=road.gain*(.256+.615*traffic)*(.49+.51*close)*mix*(snow?.69:1)
  courtMix=court.gain*close*active*quietHours*mix*(snow||intensity?0:.83)
  bed('leaf','willows',mix*leaf*overhead,.08*Math.sin(t*.19),cold?.91:spring?1.061:1,12600,.72)
  bed('evening','dusk',mix*dusk*overhead,-.09*Math.sin(t*.16),.986,10900,.92)
  bed('rain','shower',mix*intensity*.87,.02,intensity===1?1.009:.912,intensity===1?13500:9500,.33)
  bed('traffic','chengfu',roadMix,road.pan*.66,.95+.018*traffic,1050+10500*ramp(road.range,108,4),.27)
  bed('court','court',courtMix,court.pan*.89,1.036,990+9200*ramp(court.range,49,4),.21)
  const breezy=u.gust.value*.14+(snow?.124:0)
  const speed=air?.109+.37*ramp(flySpeed,1,40):.039*ramp(s.gait.speed,3,10)
  const gust=1+.18*Math.sin(t*.78)+.14*Math.cos(t*.56)
  bed('wind','wind',mix*(.08+breezy+speed)*gust,.17*Math.sin(t*.47),1+.28*speed,810+1090*speed,.26)
 }
 function passers(t,rx,ry,h){
  let strength=0,pan=0,rate=.96
  if(s.crowd&&h<11&&!params.has('still')&&prefs.environment){
   // Use the actors already selected by the game, so a possessed NPC never doubles the player.
   for(const r of people.active){
    if(!r.model?.root.visible)continue
    const dx=r.x-s.x,dy=r.y-s.y,d=Math.hypot(dx,dy,h-1.15)
    if(d>(r.ride?11:6.6))continue
    const p=(dx*rx+dy*ry)/(d+.45),power=ramp(d,r.ride?11:6.6,.2)/(1+d*.32)
    if(r.ride){
     if(power>strength){
      strength=power;pan=p*.9;rate=.78+Math.min(r.speed,9)*.048
     }
    }else{
     const old=nearby.get(r),k=r.footfall
     if(old!=null&&Number.isFinite(k)&&old!==k&&Math.abs(k-old)===1){
      const floor=underfoot(r.x,r.y,covered(r.x,r.y,walk.z(r.x,r.y)+1.55))
      foot(floor,.33*power,p,.92+(r.seed%33)/200,'other',ambient)
     }
     nearby.set(r,k)
    }
   }
  }
  bed('otherBike','wheel',.34*strength,pan,rate,6600,.088)
 }
 function frame(dt){
  if(!ctx||ctx.state!=='running'||document.hidden||!s.ready||quiet()||failed)return
  const t=ctx.currentTime,g=s.gait,air=s.mode==='fly',ride=s.mode==='ride'
  const dx=s.x-lastX,dy=s.y-lastY,dz=s.z-lastZ,travel=Math.hypot(dx,dy)
  const jump=g.air>.0015
  const displaced=lastX===undefined||previousMode!==s.mode||(!air&&travel>1.45)||travel>12
  const menu=$('settings').open||$('atlas').open
  const speed=menu||displaced||air?0:g.speed
  const rx=Math.cos(s.yaw),ry=-Math.sin(s.yaw),h=Math.max(1,s.z-walk.z(s.x,s.y))
  const delta=Math.max(.004,dt)
  flySpeed+=((!displaced&&air?Math.hypot(travel,dz)/delta:0)-flySpeed)*(1-Math.exp(-dt*6))
  lastX=s.x;lastY=s.y;lastZ=s.z;previousMode=s.mode
  roof=covered(s.x,s.y,s.z);ground=underfoot(s.x,s.y,roof)
  if(t-lastEnv>.108||displaced){
   lastEnv=t
   environment(t,rx,ry,h)
  }
  if(t-lastEngine>.035||displaced){
   lastEngine=t
   passers(t,rx,ry,h)
   const roll=ride&&!jump&&prefs.actions?ramp(speed,.17,3.13)*(.19+.154*ramp(speed,2,9)):0
   const rough=ground==='grass'||ground==='snow',water=ground==='wet'
   bed('rolling','wheel',roll*(rough?.7:1),.06,.68+.56*ramp(speed,.57,9),rough?2980:6890,.059,foley)
   bed('spray','shower',water?roll*.63:0,-.08,1.38,5060,.084,foley)
   bed('air','wind',.45*roll,0,1.3,1460,.14,foley)
  }
  if(menu||air||displaced||!prefs.actions){
   lastStrike=-1;wasAir=jump;firstStride=0
   return
  }
  if(!wasAir&&jump){
   foot(ground,ride?.21:.39,-.085,ride?.9:1.05,'takeoff')
   wasAir=true;return
  }
  if(wasAir&&!jump){
   foot(ground,ride?.69:.87,-.03,ride?.77:.835,'landing')
   wasAir=false;lastStrike=-1;walkTime=t;return
  }
  if(ride||jump)return
  if(speed<.11||travel<.00018){
   if(t-walkTime>.36){firstStride=0;lastStrike=-1}
   return
  }
  // Third-person poses give exact support transitions. First-person footsteps use actual ground distance.
  firstStride+=travel/(.88+.52*ramp(speed,2.2,5.7))
  const stamp=s.third&&Number.isFinite(g.footfall)?g.footfall:Math.floor(firstStride)
  if(lastStrike===-1)lastStrike=stamp
  if(stamp!==lastStrike){
   if(stamp>lastStrike&&t-walkTime>.148){
    const run=ramp(speed,2,4.5)
    walkDir=-walkDir||1
    const k=ground==='grass'?.82:ground==='snow'?.91:ground==='wet'?.84:1
    foot(ground,(.58+.19*run)*k,walkDir*.103,1+.087*run)
    walkTime=t
   }
   lastStrike=stamp
  }
 }
 function tick(dt){
  try{frame(dt)}catch(e){
   if(!failed)console.warn('暂时关闭音效，漫游继续',e)
   failed=true;halt();controls()
  }
 }
 function inspect(){
  return {state:ctx?.state||'locked',prefs:{...prefs},ready:[...clipsReady.keys()],failed:[...errors],ground,roof,roadMix,courtMix,
   channels:Object.fromEntries([...voices].map(([k,v])=>[k,+v.target.toFixed(3)])),events:{...events},history:[...history],active:tracks.size}
 }
 const cues={
  grip:[560,.068,.058,0],step:[328,.082,.1,101],miss:[480,.14,.055,145],throw:[1085,.177,.037,0],
  racket:[1370,.11,.117,272],tennis:[954,.092,.113,257],bird:[2670,.075,.106,451],kick:[494,.175,.176,125],
  bounce:[472,.122,.162,138],swish:[2900,.22,.091,0],rim:[1620,.17,.084,662],whistle:[3070,.242,.092,2890],tick:[980,.043,.062,712]
 }
 function sport(kind){
  if(!ctx||!foley||quiet()||!prefs.actions||ctx.state!=='running')return
  const [hz,dur,vol,res]=cues[kind]||cues.grip,now=ctx.currentTime
  const v=mixNode(foley,vol),src=ctx.createBufferSource(),f=lowpass(v,hz)
  f.type='bandpass';f.Q.value=kind==='whistle'?3.1:.73
  src.buffer=windBuf;src.connect(f);src.start(now,.9+Math.random()*.31,dur)
  v.gain.exponentialRampToValueAtTime(.0001,now+dur)
  let osc
  if(res){
   osc=ctx.createOscillator();osc.frequency.value=res*1.15
   osc.frequency.exponentialRampToValueAtTime(res*(kind==='whistle'?.96:.54),now+dur*.71)
   osc.connect(v);osc.start(now);osc.stop(now+dur)
  }
  src.onended=()=>{src.disconnect();v.disconnect();f.disconnect();osc?.disconnect()}
  record('sport',kind)
 }
 return {sport,tick,toggle,ring,inspect}
}

