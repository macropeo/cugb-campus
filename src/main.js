import {installHudLayout} from './hud-layout.js?v=z1-layout1'
import {fieldJournal} from './journal/index.js?v=1'
import {sportsHub} from './sports/games.js?v=field1'
import {entrance} from './entry.js?v=mobile3'
import {setupMenu} from './menu.js?v=field1'
import * as T from 'three'
import {Stream,get} from './stream.js?v=map4'
import {lighting} from './surfaces.js?v=map4'
import {updateClock,clockShadow,hhmm,readTime,clamp,period,civilTime,day,daylight} from './sun.js'
import {loadWalk,controller} from './navigation.js?v=mobile3'
import {environment,seasonOf,seasons,weather,dates} from './climate.js'
import {contactPass} from './contact.js'
import {wetGround} from './rain.js'
import {facadeView} from './facades.js'
import {onTime} from './sun.js'
import {campusSound} from './sound.js'
import {characters} from './people/world.js?v=field1'
import {mapPanel} from './atlas.js?v=mobile3'
const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search),world=$('world')
const captureFrame=params.get('capture')==='1'&&params.get('play')==='0'
if(!captureFrame&&params.has('still')){
 params.delete('still')
 const liveURL=new URL(location.href)
 liveURL.searchParams.delete('still')
 if(history.replaceState)history.replaceState(history.state,'',liveURL)
}
const touch=matchMedia('(pointer:coarse)').matches
const small=touch||navigator.deviceMemory<6||(/Android|iPhone|iPod|iPad/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const quality=()=>[0,1,2].includes(+params.get('quality'))&&params.has('quality')?+params.get('quality'):small?0:1
const time=readTime(params.get('time'))
const s={ready:false,mode:'fly',quality:quality(),hour:Number.isFinite(time)?time:15.7,rate:params.get('time')==='now'?0:120,playing:params.get('play')!=='0',wind:!params.has('still'),fps:0,draws:0,tri:0,method:'mesh',poi:null,x:0,y:0,z:150,yaw:0,pitch:0}
let noticeTimer,interfaceTimer,stalled,loadMark=-1,interrupted=false
const download=globalThis.campusDownload
function notice(msg,delay=3000){
 const el=$('notice')
 clearTimeout(noticeTimer);el.hidden=false;el.textContent=msg
 noticeTimer=setTimeout(()=>el.hidden=true,delay)
}
function progress(t,label){
 if(interrupted)return
 if(download){download.render(t,label);return}
 const pct=Math.max(loadMark,Math.floor(t*100))
 if(pct!==loadMark){
  loadMark=pct;clearTimeout(stalled)
  if(pct<100)stalled=setTimeout(()=>{
   if(!s.ready&&!interrupted){
    $('stage').textContent=navigator.onLine===false?'网络已断开，联网后可重试':'网络较慢，仍在加载…'
    $('retry').hidden=false
   }
  },14000)
  $('retry').hidden=true
 }
 $('loadline').firstChild.style.width=pct+'%';$('pct').textContent=pct+'%';$('stage').textContent=label
}
function failed(e){
 interrupted=true;clearTimeout(stalled)
 console.error(e)
 $('loading').classList.remove('done')
 if(download){download.fail(e.message||'加载未完成，请重新载入');return}
 $('stage').textContent=e.message||'加载未完成，请重新载入'
 $('pct').textContent='';$('retry').hidden=false
}
if(!download)$('retry').onclick=()=>location.reload()
function setHud(on){
 $('hud').hidden=!on
 $('bringBack').hidden=on||params.has('clean')
 if(!on&&!params.has('clean')){clearTimeout(interfaceTimer);interfaceTimer=setTimeout(()=>$('bringBack').classList.add('dim'),2500)}
 else $('bringBack').classList.remove('dim')
}
function clockUI(){
 $('toggleClock').querySelector('use').setAttribute('href',s.playing?'#pause':'#play')
 $('toggleClock').setAttribute('aria-label',s.playing?'暂停时间':'播放时间')
 $('digits').textContent=hhmm(s.hour);$('timeline').value=Math.floor(s.hour*60+.000002)
 $('timeline').setAttribute('aria-valuetext',hhmm(s.hour))
 $('phase').textContent=period(s.hour);$('rate').value=s.rate
}
function setTime(t,play=false){
 if(typeof t==='string')t=readTime(t)
 if(!Number.isFinite(t))return
 s.hour=(t%24+24)%24;s.playing=play
 if(!play&&s.rate===0)s.rate=1
 clockUI()
}
function toggleTime(){s.playing=!s.playing;clockUI()}
async function boot(){
 window.clearTimeout(window.campusBootTimer)
 progress(.02,'读取校园数据')
 if(typeof DecompressionStream==='undefined')throw Error('请用支持地图解压的新版系统浏览器打开')
 let climate
 const symbols={clear:'sun',clouds:'cloud',overcast:'cloud',mist:'mist',rain:'rainCloud',shower:'rainCloud',snow:'snowflake'}
 // The compact controls and the settings dialog read the same simulation state.
 $('quickWeather').replaceChildren(...Array.from($('weather').options,o=>o.cloneNode(true)))
 function quickClimate(){
  $('quickSeason').value=s.season
  $('quickWeather').value=s.weather||'clear'
  $('weatherSymbol').setAttribute('href','#'+(symbols[s.weather]||'sun'))
 }
 function setDate(date){
  const d=day(date)
  $('date').value=d.date
  s.season=seasonOf(d.date);$('season').value=s.season
  if(climate)climate.apply(s.season,s.weather)
  quickClimate()
  $('dayInfo').textContent='北京日落约 '+hhmm(d.sunset)+'　公共建筑约 '+hhmm(onTime(climate?.uniforms.climate.value.x||0))+' 开灯'
  const presets=document.querySelectorAll('[data-hr]')
  for(const [i,hr,label] of [[0,d.sunrise+.11,'日出'],[2,d.sunset-.15,'日落']]){
   presets[i].dataset.hr=hr;presets[i].title=label+' '+hhmm(hr)
  }
 }
 const selectedSeason=Object.hasOwn(dates,params.get('season'))?params.get('season'):params.get('weather')==='snow'?'winter':'summer'
 setDate(params.get('date')||'2026-'+dates[selectedSeason])
 $('date').onchange=()=>{setDate($('date').value);force=true}
 const renderer=new T.WebGLRenderer({canvas:world,antialias:!small,logarithmicDepthBuffer:!params.has("linearDepth"),powerPreference:'high-performance',alpha:false})
 const cam=new T.PerspectiveCamera(58,1,.065,2050),scene=new T.Scene()
 renderer.outputColorSpace=T.SRGBColorSpace
 const resize=()=>{
  const w=innerWidth,h=innerHeight
  const cap=[1.3e6,3.85e6,8.32e6][s.quality]
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(cap/(w*h)),small?1.4:2))
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 resize();addEventListener('resize',resize)
 // A blind automatic reload after a GPU reset can send Safari into a crash loop.
 world.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  failed(Error('图形资源已被浏览器回收，请关闭其他页面后重试'))
 })
 let received=0
 const track=(v,label)=>{received+=v;progress(.02+.28*received,label)}
 let materials=0
 // Published builds stream the original actor arrays separately and in parallel.
 let profiles=0
 const profileTask=globalThis.campusProfiles?.load(v=>{
  const n=Math.max(profiles,Math.min(1,v))
  track((n-profiles)*.07,'准备人物与服装');profiles=n
 })||Promise.resolve()
 if(!globalThis.campusProfiles)track(.07,'准备人物与服装')
 const [desc,places,walk,{u,mat,depth},routes]=await Promise.all([
  get('scene.json').then(d=>{track(.05,'读取校园布局');return d}),
  get('places.json').then(d=>{track(.025,'定位校门');return d}),
  loadWalk(small).then(w=>{track(.085,'准备道路与地形');return w}),
  lighting(scene,small,v=>{
   const next=Math.min(1,Math.max(v,materials))
   const step=next-materials;materials=next
   track(.75*step,'准备天空和建筑材质')
  }),
  get('routes.json').then(r=>{track(.02,'准备校园路线');return r}),
  profileTask
 ])
 progress(.31,'准备校园场景')
 const stream=new Stream(desc,scene,mat,small)
 stream.mainPass=true
 addEventListener('online',()=>{
  for(const j of stream.failed.splice(0))if(j.state==='failed'){j.state='off';j.attempts=0;j.recoveries=0}
  stream.stamp=-1000
 })
 climate=environment(scene,walk,s,u,small,params.has('still'))
 climate.apply(s.season,params.get('weather'))
 $('weather').value=s.weather;setDate(daylight.date)
 function setSeason(key){
  if(!Object.hasOwn(dates,key))return
  if(key!=='winter'&&s.weather==='snow')s.weather=$('weather').value='clear'
  setDate(daylight.date.slice(0,5)+dates[key]);force=true
 }
 function setWeather(key){
  if(!Object.hasOwn(weather,key))return
  s.weather=key;$('weather').value=key
  setDate(daylight.date);force=true
 }
 $('quickSeason').onchange=$('season').onchange=e=>setSeason((e?.target||$('season')).value)
 $('quickWeather').onchange=$('weather').onchange=e=>setWeather((e?.target||$('weather')).value)
 function cycle(id){
  const e=$(id);e.selectedIndex=(e.selectedIndex+1)%e.length;e.onchange()
  notice(e.options[e.selectedIndex].textContent,1100)
 }
 const people=characters(scene,cam,s,walk,u,params,routes,small,notice)
 const sound=campusSound(s,walk,people,u,params,notice)
 const reflection=wetGround(renderer,scene,cam,s,walk,stream,u,small)
 const facade=await facadeView(renderer,scene,cam,s,stream,u,small)
 const contact=contactPass(renderer,cam,u,small,params.get('contact')!=='0')
 $('crowd').value=s.crowd
 $('crowd').onchange=()=>{s.crowd=Number($('crowd').value)}
 addEventListener('storage',e=>{if(e.key==='cugb.outfit'&&e.newValue){
   try{people.setPlayer(JSON.parse(e.newValue));viewUI();notice('角色搭配已更新')}catch{}
 }})
 function viewUI(){
  $('bikeRing').hidden=$('ringHint').hidden=s.mode!=='ride'
  const active=s.third&&s.mode!=='fly'
  $('third').setAttribute('aria-pressed',String(active))
  $('toggleView').textContent=active?'切回第一人称 V':'第三人称 V'
  $('viewHint').textContent=active?'第一人称':'第三人称'
  if($('roleHint'))$('roleHint').textContent=s.controlledNPC!=null?'切回自己':'切换同学'
  $('third').title=active?'切回第一人称 V':'第三人称 V'
 }
 function setThird(on){
  if(on&&s.mode==='fly') {
   if(!nav.setMode('walk')){go('2');notice('已到图书馆前广场')}
   s.poi=null
  }
  s.third=!!on
  if(on)s.pitch=-.095
  people.resetHero();viewUI();force=true
 }
 $('third').onclick=$('toggleView').onclick=()=>{
  if($('settings').open)$('settings').close()
  setThird(!s.third||s.mode==='fly')
 }
 let shadow=clockShadow(renderer,scene,u,depth,s.quality),force=true,lib=null,rev=0,libPromise
 const by=new Map(places.map(o=>[o.id,o]))
 const nav=controller(cam,world,walk,s,()=>{
  viewUI()
  if(s.third&&s.mode!=='fly')s.pitch=-.095
  people.resetHero()
  for(const [id,mode] of [['walking','walk'],['riding','ride'],['flying','fly']])$(id).setAttribute('aria-pressed',String(mode===s.mode))
  $('modeHint').innerHTML=s.mode==='fly'?'<span><kbd data-key="KeyQ">Q</kbd><kbd data-key="KeyE">E</kbd></span>降低 / 升高':'<span><kbd data-key="Space">空格</kbd></span>'+(s.mode==='ride'?'跃起':'跳跃')
  $('down').hidden=s.mode!=='fly';$('up').innerText=s.mode==='fly'?'↑':'跃';force=true
 })
 function mode(m){
  if(!nav.setMode(m))return notice('请先飞到道路或广场上方，再降落')
  s.poi=null
 }
 function switchStudent(){
  const next=people.switchRole()
  if(!next){notice('附近没有可切换的同学，走到路人身边再按 N');return}
  if(!next.back){
   s.x=next.x;s.y=next.y;s.yaw=next.yaw
  }
  s.third=true;s.followDistance=3.34;mode(next.mode)
  notice(next.back?'已切回自己的角色':(next.mode==='ride'?'正在操控骑行同学':'正在操控步行同学')+' · N 切回自己')
 }
 function go(id){
  const p=typeof id==='object'?id:by.get(String(id)==='library'?'2':String(id))
  if(!p)return false
  s.poi=p;nav.pose(s.third&&p.id==='2'?[-259.5,111.5,1.705]:p.p,p.t,p.fly?'fly':'walk')
  $('where').textContent=p.name
  force=true;return true
 }
 function movePoint(x,y,fly,name){
  const pt=fly?[x,y]:walk.closest(x,y)
  if(!pt)return notice('这里没有可落脚的地面')
  let [a,b]=pt
  return go({p:[a,b,fly?70:walk.z(a,b)+1.68],t:[a,b+6,fly?-6:walk.z(a,b)+1.8],name:name||'地图选点',fly})
 }
 const map=mapPanel({places,s,go,movePoint,walk,notice})
 const open=()=>{nav.look.openPanel();nav.cancel();map.open()}
 const settings=$('settings')
 $('smallMap').onclick=open
 setupMenu(s,nav,world,map)
 for(const el of document.querySelectorAll('dialog')){
  el.addEventListener('click',e=>{if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()}})
  el.onclose=()=>{if(document.querySelector('dialog[open]')||s.welcoming)return;world.focus({preventScroll:true});nav.look.closePanel()}
 }
 for(const el of document.querySelectorAll('[data-dismiss]'))el.onclick=()=>$(el.dataset.dismiss).close()
 $('home').onclick=()=>{settings.close();go('home')}
 $('hideUI').onclick=()=>{settings.close();setHud(false)}
 $('resume').onclick=()=>settings.close()
 $('bringBack').onclick=()=>setHud(true)
 $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('当前浏览器未开启全屏，请使用浏览器菜单')}}
 $('walking').onclick=()=>mode('walk');$('riding').onclick=()=>mode('ride');$('flying').onclick=()=>mode('fly')
 function setQuality(q){
  s.quality=q;$('quality').value=q
  resize();shadow.dispose();shadow=clockShadow(renderer,scene,u,depth,s.quality);force=true
 }
 $('quality').value=s.quality;$('quality').onchange=e=>setQuality(+e.target.value)
 $('fov').oninput=e=>{cam.fov=+e.target.value;cam.updateProjectionMatrix();force=true}
 $('breeze').checked=s.wind;$('breeze').onchange=e=>s.wind=e.target.checked
 $('showPerf').onchange=e=>$('stats').hidden=!e.target.checked
 if(params.has('stats')){$('showPerf').checked=true;$('stats').hidden=false}
 $('toggleClock').onclick=toggleTime
 const clock=$('clock'),more=$('clockMore')
 function clockDetails(open){
  clock.classList.toggle('expanded',open)
  more.setAttribute('aria-expanded',String(open))
  more.setAttribute('aria-label',open?'收起时间控制':'展开时间控制')
 }
 const hudEditor=installHudLayout({nav,notice,settings,clockDetails})
 more.onclick=()=>clockDetails(!clock.classList.contains('expanded'))
 document.addEventListener('pointerdown',e=>{
  if(clock.classList.contains('expanded')&&!clock.contains(e.target)&&!$('quickOptions').contains(e.target))clockDetails(false)
 },true)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&clock.classList.contains('expanded')){
   e.preventDefault();e.stopImmediatePropagation();clockDetails(false);more.focus({preventScroll:true})
  }
 },true)
 window.addEventListener('resize',()=>clockDetails(false))

 $('rate').onchange=e=>{s.rate=+e.target.value;setTime(s.rate===0?civilTime():s.hour,true)}
 $('timeline').oninput=e=>setTime(+e.target.value/60)
 for(const el of document.querySelectorAll('[data-hr]'))el.onclick=()=>setTime(+el.dataset.hr)
 const clearHeld=()=>document.querySelectorAll('#hints .held').forEach(k=>k.classList.remove('held'))
 function showKey(e,pressed){
  const name=e.code.startsWith('Shift')?'Shift':e.code
  for(const k of $('hints').querySelectorAll('kbd'))if(k.dataset.key===name)k.classList.toggle('held',pressed)
 }
 addEventListener('keydown',e=>{
  if(!s.welcoming&&!e.repeat&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!$('atlas').open&&!settings.open)showKey(e,true)
 })
 addEventListener('keyup',e=>showKey(e,false))
 addEventListener('blur',clearHeld)
 let mapShortcutHeld=false
 addEventListener('keyup',e=>{if(e.code==='KeyM')mapShortcutHeld=false})
 addEventListener('blur',()=>{mapShortcutHeld=false})
 addEventListener('keydown',e=>{
  if(s.fieldRace&&!/^(Key[WASD]|Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Space|KeyH|KeyV|KeyJ|F3)$/.test(e.code))return
  if(journal.opened||$('sports')?.open||s.welcoming||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  // Opening the map focuses its search input synchronously. Consume the
  // physical shortcut and its repeats before text can be inserted there.
  if(e.code==='KeyM'&&e.repeat&&mapShortcutHeld){e.preventDefault();return}
  if($('atlas').open||settings.open){
   if(e.code==='KeyM'&&$('atlas').open&&e.target.tagName!=='INPUT'&&!e.repeat){e.preventDefault();$('atlas').close()}
   return
  }
  if(e.target.matches('select, input')&&e.code.startsWith('Arrow'))return
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Space','ShiftLeft','ShiftRight'].includes(e.code)){
   if(e.code==='Space'&&e.target.matches('button')&&e.target.matches(':focus-visible'))return
   e.preventDefault();nav.keys.add(e.code)
   if(!e.repeat&&e.code==='Space')nav.jump()
   return
  }
  if(e.repeat)return
  switch(e.code){
   case 'KeyU':people.gear.toggle();break
   case 'KeyX':map.clear();break
   case 'KeyJ':sound.toggle();break
   case 'KeyH':if(s.mode==='ride')sound.ring();break
   case 'KeyC':cycle('season');break
   case 'KeyG':cycle('weather');break
   case 'KeyV':setThird(!s.third||s.mode==='fly');break
   case 'KeyF':mode(s.mode==='fly'?'walk':'fly');break
   case 'KeyB':mode(s.mode==='ride'?'walk':'ride');break
   case 'KeyN':switchStudent();break
   case 'KeyT':toggleTime();break
   case 'KeyP':setHud($('hud').hidden);break
   case 'KeyM':e.preventDefault();mapShortcutHeld=true;open();break
   case 'KeyR':go('home');break
   case 'Escape':break
   case 'F3':e.preventDefault();$('stats').hidden=!$('stats').hidden;$('showPerf').checked=!$('stats').hidden;break
  }
 })
 async function method(code){
  if(code===true||code==='code'){
   libPromise??=import('./library.js?v=parts2').then(({makeLibrary})=>makeLibrary(mat))
   try{lib=await libPromise}catch(e){libPromise=null;throw e}
   if(!lib.parent)scene.add(lib)
   lib.visible=true;stream.libraryMode=true;s.method='code'
  }else{
   stream.libraryMode=false;s.method='mesh'
   if(lib)lib.visible=stream.byId.get('library_s0')?.state!=='on'
  }
  rev++;force=true;stream.refresh(cam,s.quality,true)
  if($('libToggle'))for(const el of document.querySelectorAll('[data-method]'))el.setAttribute('aria-pressed',String(el.dataset.method===s.method))
 }
 $('compareLibrary').onclick=()=>{settings.close();go('2')}
 for(const el of document.querySelectorAll('[data-method]')){
  el.onclick=async()=>{
   if(el.dataset.method===s.method)return
   const buttons=document.querySelectorAll('[data-method]')
   for(const btn of buttons)btn.disabled=true
   try{
    await method(el.dataset.method)
    const url=new URL(location.href)
    url.searchParams.set('place','2');url.searchParams.set('method',s.method);history.replaceState(null,'',url)
   }catch(e){console.error(e);notice('切换失败，当前模型已保留')}
   finally{for(const btn of buttons)btn.disabled=false}
  }
 }
 const trial=params.get('trial')==='1'
 // Fixed inspection bookmarks use the same ground and camera controller as normal walking.
 const bookmark=new Map([
   ['teach5',  ['10',-85.95,-7.24,-2.453,-.02]],
   ['teach5-n',['10',-91.5,32.91,-1.975,-.13]],
   ['teach5-s',['10',-133.5,-75.96,1.11,-.13]],
   ['teach5-side',['10',-87.69,-14.56,-1.07,-.222]],
   ['qiuzhen',['qiuzhen',-265.7,247.35,-1.59,-.208]],
   ['white',   ['16',-267.71,248.27,.077,-.146]],
   ['research',['4',-219.4,246.54,0,-.004]],
   ['research-e',['4',-215.28,248.39,.196,-.246]],
   ['research-w',['4',-223.16,248.25,-.19,-.233]],
   ['research-deck',['4',-215.50,264.965,1.588,-.254]],
   ['east-plaza',['east',-48.48,-21.42,-1.566,.098]],
   ['east-inside',['east',-33.87,-21.68,1.571,.056]],
   ['east-north',['east',-35.16,-20.36,.289,.067]],
   ['east-south',['east',-35.2,-22.96,2.921,.064]],
   ['east-turnstiles',['east',-13.22,-38.31,1.571,-.102]],
   ['east-entry',['east',-1.94,-38.31,-1.571,-.138]],
   ['east-booth',['east',-17.39,-38.81,1.662,.049]],
   ['east-letters',['east',-5.72,-22.62,-2.4895,-.025]],
   ['east-lettering',['east',-4.76,-30.92,-2.2056,-.077]],
   ['east-north-letters',['east',-5.72,-20.74,-.6521,-.025]],
   ['east-guo',['east',-9.67,-33.52,-3.1241,-.24]],
   ['east-statue',['DX',-58.08,-21.68,-1.571,.355]],
   ['east-stone',['DX',-62.8,-25.32,-1.169,.114]],
   ['yifu-garden',['1',-45.25,60.87,.855,-.102]],
   ['yifu-path',['1',-24.615,22.01,-1.0876,-.462]],
   ['yifu-close',['1',-25.31,22.352,-1.0763445497049031,-.7330382858376184]],
   ['yifu-pebbles',['1',-25.05,22.39,-1.099,-.816]],
   ['yifu-main',['1',-24.47,21.64,.267,-.333]],
   ['library-east-walk',['2',-252.05,112.59,1.161,-.130]],
   ['library-east-junction',['2',-232.02,115.92,1.340,-.185]],
   ['yaolan-south',['2',-237.59,95.78,1.605,-.131]],
   ['yaolan-west',['2',-321.6,95.79,1.613,-.109]],
   ['summer-square',['24',-535.2,149.89,.024,-.079]],
   ['summer-east',['24',-521.67,162.64,.102,-.103]],
   ['gym-hedge',['5',-489.25,56.75,-.428,-.208]],
   ['north-bikeway',['2',-384.49,160.24,-.019,-.107]],
   ['dorm-walk',['24',-400.49,245.7,-1.451,-.125]],
   ['library-bin',['2',-292.255,117.434,-3.136,-.407]],
   ['yifu-south',['1',-43.8,50.95,.82,-.082]],
   ['yao-garden',['1',-86.87,46.42,.593,-.086]],
   ['jing-garden',['10',-107.94,77.452,-2.478,-.087]],
   ['library-roses',['2',-220.,141.12,-.716,-.094]],
   ['sen-garden',['2',-203.05,141.17,.279,-.087]],
   ['miao-garden',['6',-102.01,211.67,.82,.017]],
   ['lei-garden',['5',-474.24,93.835,2.11,-.148]],
   ['campus-sign',['24',-558.,224.2,-.14,-.087]],
   ['east-pass-n',['east',-25.5,-4.79,1.57,.024]],
   ['east-pass-s',['east',-27.33,-38.62,1.57,.033]],
   ['east-ring',['east',-2.05,-21.68,-1.571,-.116]],
   ['east-avenue',['east',-23.25,-4.82,.026,.015]],
   ['east-return',['DX',-87.62,-21.68,1.58,.044]],
   ['garage-w',['4',-221.3,252.8,-1.49,-.138]],
   ['garage-e',['4',-217.7,252,1.447,-.133]],
   ['teach13', ['3',-211.76,239.38,2.995,-.262]],
   // begin panorama viewpoints M744_Z
   ['pano-062', ['east',-4.76,-21.58,1.274090,-0.052360]],
   ['pano-061', ['east',-32.363,-21.587,1.492815,-0.087266]],
   ['pano-060', ['DX',-47.34,-21.015,-1.563082,-0.087266]],
   ['pano-033', ['east',-27.715,-39.0,-2.759366,-0.087266]],
   ['pano-031', ['DX',-49.69,-37.94,1.997180,-0.087266]],
   ['pano-063', ['DX',-87.15,-21.72,1.928938,-0.087266]],
   ['pano-027', ['1',-22.011,42.142,2.460914,-0.104720]],
   ['pano-026', ['1',-56.676,60.599,-0.233001,-0.087266]],
   ['pano-029', ['east',-40.03,-5.22,2.383247,-0.087266]],
   ['pano-028', ['east',-24.75,21.94,1.378810,-0.139626]],
   ['pano-025', ['1',-82.33,61.32,0.292168,-0.087266]],
   ['pano-024', ['1',-88.71,48.85,0.726057,-0.087266]],
   ['pano-023', ['10',-118.38,53.17,2.989749,-0.087266]],
   ['pano-022', ['9',-135.13,78.01,2.958333,-0.087266]],
   ['pano-021', ['9',-122.45,78.4,-1.410401,-0.087266]],
   ['pano-020', ['1',-108.2,83.55,2.839651,-0.087266]],
   ['pano-019', ['8',-56.67,101.46,0.537561,-0.087266]],
   ['pano-018', ['9',-118.387,99.681,1.989675,-0.349066]],
   ['pano-017', ['8',-99.72,107.58,-0.017453,-0.575959]],
   ['pano-016', ['8',-57.13,142.18,1.221730,0.000000]],
   ['pano-015', ['7',-88.054,145.498,0.953142,-0.087266]],
   ['pano-014', ['7',-116.273,138.009,-0.132907,-0.087266]],
   ['pano-013', ['9',-183.801,139.84,0.143361,-0.087266]],
   ['pano-012', ['9',-203.221,140.128,0.034575,-0.087266]],
   ['pano-011', ['eaststatue',-221.268,141.316,0.729583,-0.087266]],
   ['pano-010', ['eaststatue',-221.434,126.965,-0.973876,-0.087266]],
   ['pano-009', ['eaststatue',-220.65,101.76,-1.815142,-0.087266]],
   ['pano-008', ['weststatue',-259.106,129.632,-0.004782,-0.087266]],
   ['pano-007', ['weststatue',-260.13,110.089,-0.016633,-0.087266]],
   ['pano-006', ['weststatue',-261.6,101.64,0.073304,-0.087266]],
   ['pano-005', ['yaolan',-298.7,101.6,-0.947714,-0.087266]],
   ['pano-004', ['weststatue',-292.45,133.99,2.062490,-0.087266]],
   ['pano-003', ['14',-298.684,179.861,-1.105422,-0.087266]],
   ['pano-002', ['14',-294.141,199.026,0.820305,-0.157080]],
   ['pano-001', ['15',-296.526,224.403,-1.117098,-0.087266]],
   ['pano-035', ['17',-86.44,-86.97,-2.275909,-0.087266]],
   ['pano-036', ['17',-89.71,-90.83,2.742785,-0.087266]],
   ['pano-037', ['17',-101.45,-108.96,-2.921681,-0.087266]],
   ['pano-038', ['17',-74.44,-93.76,-3.106686,-0.069813]],
   ['pano-040', ['9',-140.47,106.8,1.308997,-0.087266]],
   ['pano-041', ['9',-125.88,106.81,-2.129302,-0.139626]],
   ['pano-042', ['9',-145.01,96.507,1.396263,-0.296706]],
   ['pano-056', ['rock',-362.02,107.48,-1.151917,-0.087266]],
   ['pano-057', ['18',-341.929,152.519,-2.456691,-0.087266]],
   ['pano-058', ['18',-338.152,179.925,-3.090716,-0.087266]],
   ['pano-059', ['14',-336.526,213.757,3.030101,-0.087266]],
   ['pano-064', ['3',-166.65,220.26,1.361357,-0.383972]],
   ['pano-065', ['3',-159.33,216.65,-1.413717,-0.209440]],
   ['pano-066', ['MY',-128.23,215.25,-0.162316,-0.087266]],
   ['pano-067', ['MY',-92.711,197.036,0.610865,-0.244346]],
   ['pano-068', ['MY',-130.218,196.583,2.499259,-0.087266]],
   ['pano-069', ['MY',-118.41,229.24,0.645772,-0.087266]],
   ['pano-070', ['6',-108.9,244.63,-0.200713,-0.087266]],
   ['pano-071', ['3',-170.373,247.891,2.332720,-0.087266]],
   ['pano-072', ['3',-190.552,248.735,-0.462757,-0.087266]],
   ['pano-073', ['plane',-219.172,249.976,-0.157080,-0.157080]],
   ['pano-074', ['qiuzhen',-263.8,250.324,0.562258,-0.087266]],
   ['pano-075', ['15',-304.8,248.6,-1.211259,-0.087266]],
   ['pano-076', ['36',-320.802,257.164,-0.473071,-0.087266]],
   ['pano-077', ['bridge',-365.495,245.862,-1.383854,-0.087266]],
   ['pano-078', ['bridge',-383.973,249.378,-0.715882,-0.087266]],
   ['pano-s62', ['yaolan',-324.425,97.485,-2.954598,-0.128456]],
   ['pano-s63', ['yaolan',-311.615,97.236,-3.105464,-0.198043]],
   ['pano-s64', ['yaolan',-297.511,97.543,-2.937895,-0.146346]],
   ['pano-s65', ['yaolan',-285.472,97.335,3.027640,-0.203418]],
   ['pano-s66', ['yaolan',-272.142,97.518,3.033417,-0.150203]],
   ['pano-s67', ['yaolan',-258.886,97.101,3.019071,-0.229912]],
   ['pano-s68', ['eaststatue',-245.359,97.077,3.112044,-0.182544]],
   ['pano-s69', ['eaststatue',-231.001,96.631,-2.883424,-0.245236]],
   ['pano-s70', ['eaststatue',-217.854,96.768,-3.005684,-0.251816]],
   ['pano-s71', ['9',-204.777,97.01,3.130876,-0.266442]],
   ['pano-s72', ['9',-184.744,96.991,3.121818,-0.189229]],
   ['pano-s73', ['9',-171.612,96.959,3.126618,-0.192929]],
   ['pano-s74', ['9',-158.224,97.264,-3.063542,-0.224327]],
   ['pano-079', ['20',-384.54,228.4,-3.124139,-0.279253]],
   ['pano-080', ['20',-377.6,221.47,2.007129,-0.104720]],
   ['pano-081', ['zhongbei',-384.58,182.23,3.106686,-0.436332]],
   ['pano-082', ['zhongbei',-384.56,177.05,0.052360,-0.453786]],
   ['pano-083', ['zhongbei',-384.62,168.32,0.069813,-0.279253]],
   ['pano-084', ['rock',-384.55,135.9,-3.124139,-0.226893]],
   ['pano-085', ['rock',-384.61,101.74,-2.268928,-0.244346]],
   ['pano-086', ['rock',-393.67,108.39,2.338741,-0.261799]],
   ['pano-087', ['rock',-393.25,95.45,0.959931,-0.244346]],
   ['pano-088', ['north',-384.59,290.5,0.069290,-0.087266]],
   ['pano-089', ['north',-384.38,324.65,1.134464,-0.069813]],
   ['pano-090', ['lions',-405.11,306.664,-0.401426,-0.139626]],
   ['pano-091', ['34',-441.5,308.53,-0.122173,-0.209440]],
   ['pano-092', ['28',-423.222,242.739,-1.452376,-0.087266]],
   ['pano-093', ['28',-453.062,242.787,-0.420153,-0.087266]],
   ['pano-094', ['26',-476.682,243.904,-0.453786,-0.087266]],
   ['pano-095', ['25',-476.816,261.36,0.027925,-0.401426]],
   ['pano-096', ['26',-487.451,221.044,0.471989,-0.087266]],
   ['pano-097', ['26',-500.834,220.684,1.617711,-0.087266]],
   ['pano-098', ['26',-528.815,225.35,0.244346,-0.087266]],
   ['pano-099', ['22',-549.442,224.593,-0.069813,-0.052360]],
   ['pano-100', ['22',-587.469,224.2,0.453786,-0.052360]],
   ['pano-101', ['22',-600.546,223.57,1.134464,0.000000]],
   ['pano-102', ['22',-613,224,-1.989675,-0.523599]],
   ['pano-103', ['SX',-538.8,184.75,-2.652900,-0.087266]],
   ['pano-104', ['SX',-516.841,179.449,-1.346923,-0.087266]],
   ['pano-105', ['30',-542.466,146.512,0.520824,-0.087266]],
   ['pano-106', ['30',-568.316,144.93,-0.163223,-0.087266]],
   ['pano-107', ['23',-612.15,148.4,-1.064651,-0.296706]],
   ['pano-108', ['west',-621.241,102.497,2.083208,-0.087266]],
   ['pano-109', ['west',-675,101.65,-1.448623,-0.139626]],
   ['pano-110', ['23',-676,134.2,-1.570796,-0.157080]],
   ['pano-111', ['30',-568.555,101.699,-2.835706,-0.087266]],
   ['pano-112', ['5',-488.603,60.203,1.518908,-0.087266]],
   ['pano-113', ['29',-462.87,101.6,1.361357,-0.191986]],
   ['pano-114', ['31',-476.27,142.014,-3.021968,-0.087266]],
   ['pano-115', ['29',-472.4,94.13,1.780236,-0.174533]],
   ['pano-116', ['29',-472.05,82.755,-2.635447,-0.174533]],
   ['pano-117', ['33',-456.35,53.3,0.663225,-0.139626]],
   ['pano-118', ['33',-432.5,55.1,-2.460914,-0.139626]],
   ['pano-119', ['29',-437.2,101.71,-1.518436,-0.174533]],
   ['pano-s116', ['21',-654.239,246.489,1.871935,-0.087266]],
   ['pano-s117', ['5',-491.448,27.212,-2.074551,-0.087266]],
   ['pano-s118', ['9',-198.71,103.21,2.635447,-0.383972]],
   ['pano-s119', ['BL',-211.4,56.4,-0.591667,-0.087266]],
   ['pano-s120', ['33',-382.875,63.703,-0.981835,-0.087266]],
   ['pano-s121', ['south',-351,62.36,-1.268854,-0.087266]],
   ['pano-s122', ['south',-325.04,28.25,-0.593412,-1.029744]],
   ['pano-s123', ['WT',-325.04,-22.8,-1.924226,-0.087266]],
   ['pano-s124', ['climb',-325.04,-73.79,-2.583087,-1.029744]],
   ['pano-s125', ['south',-371.7,-21.47,-2.775074,-0.139626]],
   ['ore-03', ['yaolan',-324.425,97.485,-2.954598,-0.128456]],
   ['ore-04', ['yaolan',-311.615,97.236,-3.105464,-0.198043]],
   ['ore-05', ['yaolan',-297.511,97.543,-2.937895,-0.146346]],
   ['ore-06', ['yaolan',-285.472,97.335,3.027640,-0.203418]],
   ['ore-07', ['yaolan',-272.142,97.518,3.033417,-0.150203]],
   ['ore-08', ['yaolan',-258.886,97.101,3.019071,-0.229912]],
   ['ore-09', ['eaststatue',-245.359,97.077,3.112044,-0.182544]],
   ['ore-10', ['eaststatue',-231.001,96.631,-2.883424,-0.245236]],
   ['ore-11', ['eaststatue',-217.854,96.768,-3.005684,-0.251816]],
   ['ore-12', ['9',-204.777,97.01,3.130876,-0.266442]],
   ['ore-13', ['9',-184.744,96.991,3.121818,-0.189229]],
   ['ore-14', ['9',-171.612,96.959,3.126618,-0.192929]],
   ['ore-15', ['9',-158.224,97.264,-3.063542,-0.224327]],
   ['ore-16', ['9',-145.01,96.507,-2.846894,-0.193906]],
   // end panorama viewpoints M744_Z
   // M744_Z1 · 已核对的步行视角
   ['z1-057', ['18',-341.92900,152.51900,-1.1170107,-0.1221730]],
   ['z1-057a', ['18',-342.22000,148.20000,0.8377580,-0.0349066]],
   ['z1-058', ['18',-338.15200,179.92500,-2.3212879,-0.1396263]],
   ['z1-058a', ['18',-338.15200,179.92500,2.7052603,0.1047198]],
   ['z1-020', ['1',-109.53000,83.19000,2.7576202,-0.2268928]],
   ['z1-024', ['1',-88.71000,48.85000,-1.0297443,-0.2094395]],
   ['z1-024a', ['1',-89.51000,48.85000,0.1919862,-0.1396263]],
   ['z1-025', ['1',-82.33000,61.32000,1.3613568,-0.3316126]],
   ['z1-025a', ['1',-82.33000,61.32000,1.3613568,-0.5061455]],
   ['z1-021', ['9',-122.45000,78.40000,3.5953783,-0.2792527]],
   ['z1-022', ['9',-135.13000,78.01000,2.0943951,0.1047198]],
   ['z1-022a', ['9',-135.78000,78.29000,3.3335789,0.1396263]],
   ['z1-023', ['10',-118.38000,53.17000,3.2463124,-0.4188790]],
   ['z1-020a', ['1',-109.64000,84.27000,2.1467550,-0.6108652]],
   ['z1-063', ['DX',-87.15000,-21.72000,-1.5707963,-0.1745329]],
   ['z1-026', ['1',-56.67600,60.59900,3.7699112,-0.2792527]],
   ['z1-014', ['7',-116.27300,138.00900,-1.9198622,-0.0872665]],
   ['z1-013', ['9',-183.80100,139.84000,0.0000000,-1.1519173]],
   ['z1-011', ['eaststatue',-221.26800,141.31600,2.5132741,-0.3141593]],
   ['z1-010', ['eaststatue',-221.43400,126.96500,1.0995574,-0.0872665]],
   ['z1-009', ['eaststatue',-220.65000,101.76000,0.4188790,-0.0523599]],
   ['z1-004', ['weststatue',-292.45000,133.99000,-1.0821041,-0.9948377]],
   ['z1-041', ['9',-125.88000,106.81000,-0.0872665,0.0174533]],
   ['z1-075', ['15',-304.80000,248.60000,-0.9250245,-0.2617994]],
   ['z1-076', ['36',-320.80200,257.16400,0.4886922,-0.2967060]],
   ['z1-096', ['26',-487.45100,221.04400,1.3439035,-0.2268928]],
   ['z1-097', ['26',-500.83400,220.68400,2.0943951,-0.1745329]],
   ['z1-004a', ['weststatue',-292.45000,133.99000,-0.9948377,-0.4363323]],
   ['z1-010a', ['eaststatue',-221.43400,126.96500,2.1991149,-0.1570796]],
   ['z1-011a', ['eaststatue',-221.26800,141.31600,-0.5061455,-0.1570796]],
   ['z1-013a', ['9',-183.80100,139.84000,-2.1293017,-0.2443461]],
   ['z1-014a', ['7',-116.27300,138.00900,-1.5533430,-0.1221730]],
   ['z1-063a', ['DX',-87.15000,-21.72000,-1.5009832,0.0349066]],
   ['z1-057b', ['18',-341.92900,152.51900,-1.6755161,-0.1570796]],
   ['z1-024b', ['1',-88.71000,48.85000,-1.1170107,-0.2792527]],
   ['z1-020b', ['1',-108.20000,83.55000,0.6283185,-0.8377580]],
   ['z1-025b', ['1',-82.33000,61.32000,1.2915436,-0.3665191]],
   ['z1-010b', ['eaststatue',-219.67500,114.56000,0.3316126,0.0174533]],
   ['z1-014b', ['7',-122.51000,134.69000,-2.1467550,-0.1047198]],
   ['z1-063b', ['DX',-85.22000,-21.67900,-1.5707963,-0.0349066]],
   ['z1-063c', ['DX',-85.81000,-26.68600,-1.0995574,-0.0872665]],
   ['z1-057c', ['18',-342.12000,145.43000,-0.6457718,-0.1221730]],
   ['z1-024c', ['1',-89.26000,46.10000,-0.6806784,-0.1919862]],
   ['z1-058d', ['18',-339.24000,173.50000,2.6354472,-0.0698132]],
   ['z1-075a', ['15',-304.80000,248.60000,-1.1693706,-0.2094395]],
   ['z1-076a', ['36',-320.80200,257.16400,-0.6283185,-0.1396263]],
   ['z1-096a', ['26',-487.45100,221.04400,2.0594885,-0.2094395]],
   ['z1-096b', ['26',-487.45100,221.04400,4.2586034,-0.2792527]],
   ['z1-097a', ['26',-500.83400,220.68400,1.0821041,-0.2094395]],
   ['z1-076b', ['36',-320.80300,253.12000,3.2637657,-0.4712389]],
   ['z1-076c', ['36',-318.71200,254.42000,3.5779250,-0.3839724]],
   ['z1-076d', ['36',-338.33000,252.38000,0.5061455,-0.1221730]],
   ['z1-096c', ['26',-488.78000,219.86000,1.0471976,-0.1221730]],
   ['z1-096d', ['26',-487.94000,218.19000,1.8151424,-0.1396263]],
   ['z1-097b', ['26',-503.50000,221.60000,1.9373155,-0.1221730]],
   ['z1-097c', ['26',-491.26500,224.52000,3.6826447,-0.3316126]],
   ['teach14', ['14',-293.2,198.7,.92,-.451]]
 ]).get(params.get('view'))
 const initial=bookmark?.[0]||params.get('place')||(params.has('book')?'east':'home')
 stream.distance=params.get('reach')==='1'?1:params.get('reach')==='1.5'?1.5:2
 $('reach').value=stream.distance
 $('reach').onchange=()=>{stream.distance=Number($('reach').value);force=true}
 const disc=$('disc')
 function resizeDiscs(n){u.disc.value=+n;disc.value=n;$('discOut').innerText=(+n).toFixed(1)+' ×'}
 disc.oninput=()=>resizeDiscs(disc.value)
 resizeDiscs(clamp(+params.get('disc')||1.6,1,3))
 if(!go(initial))go('home')
 if(params.get('third')==='1'||params.has('book')&&params.get('third')!=='0')setThird(true)
 if(params.get('mode')==='ride')mode('ride')
 if(params.get('view')==='portrait'){
    setThird(true)
    s.followDistance=clamp(+params.get('distance')||1.44,.58,6.85)
    s.pitch=-.041;people.resetHero();people.setFacing(s.yaw+Math.PI+.22)
 }
 if(params.get('view')==='lawn'){
   const x=-285.48,y=109.92,h=walk.z(x,y)+1.68,yaw=-1.54,pitch=-.72
   nav.pose([x,y,h],[x+Math.sin(yaw),y+Math.cos(yaw),h+Math.tan(pitch)],'walk')
   s.pitch=pitch;people.resetHero()
 }
 if(bookmark){
   const [,x,y,yaw,pitch]=bookmark, ride=s.mode==='ride'
   const close=params.get('view')==='yifu-close'&&!ride
   const h=walk.z(x,y)+(close?1.50:ride?1.82:1.68)
   nav.pose([x,y,h],[x+Math.sin(yaw),y+Math.cos(yaw),h+Math.tan(pitch)],close?'fly':ride?'ride':'walk')
   s.pitch=pitch;people.resetHero()
 }
 // Z focus set · x east, y north, z relative to the campus datum
 const districtCameras={"court": [-198.86, 101, 3.77, -195.3, 96.5, 0.1], "ore42": [-151.4, 95.23, 1.65, -135, 94.33, 0.18, 49], "yao-a": [-98, 106.95, 2.5, -112, 108.75, 1.16, 55], "yao-f": [-113.47, 95.99, 2.34, -104.68, 91.8, 1.44, 55], "sw85": [-388.13, 98.2, 3.94, -392.63, 93.74, 0.47, 46], "nw85": [-389.6, 105.28, 4.61, -394.18, 109.3, 0.2], "ne85": [-380, 105.59, 3.95, -376.12, 109, 0.2], "se85": [-379.53, 97.63, 4.24, -375.72, 93.3, 0.26], "westlane": [-638.5, 101.7, 4, -637.9, 94.3, 0.2], "stadium-mid": [-381.8, 39, 3.17, -376.3, 48.4, 0.16, 53], "history": [-351.18, 103.87, 2.68, -349.28, 108.4, 0.07], "west-212": [-388.39, 209.18, 3.6, -392.78, 211.87, 0.2, 52], "west-239": [-388.39, 236.44, 3.6, -392.78, 239.13, 0.2, 52], "west-249": [-388.39, 246.04, 3.6, -392.78, 248.73, 0.2, 52], "near-sky": [-180, 4, 1.72, -303, -126, 24.0, 58], "far-west": [-100, -40, 73, -328, -15, 22.0, 58], "south-wall": [-157, -137, 73, -337, -138, 4.0, 57], "south-walk": [-244, -142.8, 1.86, -299, -143, 1.35, 61], "south-west": [-394.0, -158.0, 18.0, -365.0, -137.0, 0.66, 58], "south-east": [2.0, -163.0, 15.0, -10.0, -139.0, 0.0, 61], "south-flank": [-321.0, -163.2, 9.0, -360.0, -133.0, 3.0, 60], "pitch-n": [-180.0, 4.0, 1.72, -180.0, 120.0, 34.0, 58], "pitch-e": [-180.0, 4.0, 1.72, -40.0, 4.0, 34.0, 58], "pitch-s": [-180.0, 4.0, 1.72, -180.0, -106.0, 34.0, 58], "pitch-w": [-180.0, 4.0, 1.72, -292.0, 4.0, 34.0, 58], "dorm17": [-475.5, 315.12, 10.7, -458.76, 301.35, 1.07, 43], "dorm17-top": [-456.21, 300.28, 24.0, -456.2, 299.48, 0.105, 55], "dorm17-west": [-466.5, 301, 2.38, -456, 302, 0.41, 51], "dorm17-steps": [-455.35, 312.68, 4.21, -450.37, 304.55, 0.22, 48], "dorm17-east": [-389.0, 313.0, 10.3, -397.0, 299.0, 1.05, 44], "blcu": [-384.19, 330.94, 2.18, -383.64, 357.88, 4.85, 40], "blcu-road": [-402.63, 333.3, 2.32, -384.15, 357.94, 4.85, 42], "blcu-street": [-400.43, 319.16, 6.86, -373.59, 356.0, 5.71, 58], "blcu-above": [-354.32, 324.46, 34.88, -384.81, 371.27, 2.11, 55], "blcu-inside": [-384.73, 383.98, 3.69, -384.27, 359.03, 3.67, 58], "blcu-east": [-371.56, 329.41, 3.84, -335.91, 392, 0.7, 62], "blcu-complex": [-431.75, 333.79, 9.72, -466.0, 392.0, 16.0, 60], "prom-north": [-341.0, 317.33, 1.76, -363.0, 314.56, 1.17, 58], "prom-east": [0.9, 25.5, 2.34, -2.0, 4.2, 1.25, 57], "prom-south": [-210.0, -150.0, 2.53, -231, -146.0, 1.51, 55], "prom-gym": [-471.0, 19.57, 2.26, -444.0, 21.5, 1.67, 56], "city-east": [-33, -82, 73, 57, 29, 5, 64], "city-north": [-455, 243, 112, -349, 399, 1, 59], "city-south": [-146, -199, 115, 41, -389, 3, 59], "city-west": [-598, 112, 78, -783, 99, 2, 61], "city-all": [-255, -421, 481, -340, 178, 4, 63], "city-ne": [143, 418, 147, -22, 295, 4, 67], "city-glance": [-331, 100, 254, 28, 133, 4, 71], "gate-east": [-4.7, -21.58, 2.01, 62, -8, 5.55, 58], "gate-north": [-382, 322.5, 2.88, -418, 343, 4.46, 60], "gate-west": [-675.2, 101.7, 2.58, -702, 94, 1.27, 55], "wall-east": [-0.27, 34, 2.6, -5.65, 41, 1.04, 57], "wall-north": [-422, 317, 1.91, -412, 314, 1.2, 57], "willow": [-677.3, 138, 4.48, -695.37, 132, 2.13, 56], "rails": [-453, 101.9, 2.42, -427.54, 102.9, 1.04, 60], "road-east": [63.0, -61.0, 9.58, 25.0, 55.0, 4.03, 60], "road-north": [-385.0, 326.0, 9.0, -266.0, 339.7, 6.0, 62], "road-west": [-719.0, 103.0, 26.0, -662.0, 97.7, 3.0, 55], "road-south": [-105.0, -161.0, 21.0, -170.0, -150.0, 3.0, 58], "road-bridge": [106.0, -513.0, 85.0, -3.0, -358.0, 4.8, 63], "west-site": [-726, 64, 79, -893, 199, 5, 59], "road-chengfu": [-514.0, 319.0, 34.0, -332.0, 336.0, 0.6, 58], "road-zhixin": [94, 293, 72, 243, 345, 1, 56], "road-wangzhuang": [-1002, 304, 85, -1074, 421, 1, 62], "road-westpark": [-993.0, 19.0, 66.0, -1053.0, 176.0, 2.0, 61], "road-north4": [-345.0, -287.0, 78.0, -506.0, -393.0, 3.0, 60], "road-west4": [-1197.0, -469.0, 68.0, -1057.0, -396.0, 4.0, 63], "road-south2": [-466.0, -94.0, 78.0, -570.0, -145.0, 3.0, 53], "road-west-ext": [-691.0, 70.0, 46.0, -798.0, 104.0, 1.0, 59], "road-south-east": [280.0, -477.0, 109.0, 68.0, -312.0, 2.0, 60], "city-run-east": [12, 142, 92, 169, 39, 3, 62], "city-run-north": [-413, 391, 142, -502, 574, 4, 65], "city-run-west": [-554, 97, 101, -721, 101, 3, 61], "bus-0": [26.49, 41.3, 2.59, 16.69, 45.3, 1.5, 51.0], "bus-4": [-198.91, 332.59, 2.59, -202.91, 322.79, 1.5, 51.0], "bus-6": [-627.8, 331.32, 2.59, -631.8, 321.52, 1.5, 51.0], "lawn-garden": [-547, 216, 38, -547, 250, 0.1, 49], "lawn-top": [-547, 249.4, 71, -547, 249.42, 0, 46], "lawn-sign": [-549.44, 224.59, 1.725, -550, 232, 1.2, 51], "lawn-log": [-528.94, 227.02, 1.68, -526.48, 235.19, 0.9, 37], "lawn-geologist": [-574.46, 229, 1.85, -578.38, 235.62, 1.35, 36], "lawn-path": [-587.469, 224.2, 1.725, -583.4, 235, 1.14, 47], "lawn-rock": [-534, 225, 2.9, -528, 234, 1, 45]}
 const approach=districtCameras[params.get('view')]
 if(Array.isArray(approach)){
   s.poi=null
   nav.pose(approach.slice(0,3),approach.slice(3,6),'fly')
   cam.fov=approach[6]||58;$('fov').value=cam.fov;cam.updateProjectionMatrix()
   viewUI();people.resetHero()
 }
 if(params.has('clean'))setHud(false)
 if(trial&&params.get('method')==='code'){
  try{await method('code')}catch{notice('代码模型暂时无法载入，已切回原模型',7500)}
 }
 const entry=entrance({s,params,world,cam,nav,people,by,map,viewUI,refresh(){force=true},stream})
 const sports=sportsHub({world,scene,people,nav,s,cam,sound,stream,viewUI,map,refresh(){force=true}})
 const journal=fieldJournal({world,scene,people,nav,s,cam,sound,stream,viewUI,map,notice,go,mode,movePoint,walk,places,renderer,setTime,setWeather,setSeason,sports,setThird,refresh(){force=true}})
 const frameInfo={now:performance.now(),frames:0,ui:0,reveal:0}
 window.campus={journal,sports,s,state:s,sound,reflection,facade,contact,people,setThird,climate,setWeather,setSeason,go,nav,daylight,setDate,stream,renderer,scene,camera:cam,places,walk,setTime,mode,method,map,setQuality,movePoint,lights:u,get library(){return lib}}
 function ui(now){
  clockUI()
  const dist=p=>Math.hypot(p[0]-s.x,p[1]-s.y)
  if(s.poi&&dist(s.poi.p)>13)s.poi=null
  let best=null,min=Infinity
  for(const o of places){if(o.fly)continue;const d=dist(o.xy);if(d<min){min=d;best=o}}
  $('where').textContent=s.poi?.name||map.streetName()||(s.z>95?'校园全景':min>67?'校园漫游':best.name+'附近')
  $('height').textContent=s.mode==='fly'?Math.round(s.z)+' m':s.mode==='walk'?'步行':'骑行'
  if($('libToggle'))$('libToggle').hidden=!trial||dist(by.get('2').xy)>103||s.z>98
  $('streaming').hidden=!s.ready||(!stream.active&&!stream.queue?.length)||stream.progress<.999||now-frameInfo.reveal<1150
  if(!$('stats').hidden){
   $('fpsValue').textContent=s.fps.toFixed(0)+' FPS'
   const line=(s.tri/1e4).toFixed(1)+' 万三角面  ·  '+s.draws+' 次绘制  ·  '+stream.loaded+'/'+stream.data.length+' 分块  ·  '+(stream.memory/1048576).toFixed(0)+' MiB'
   $('statsInfo').textContent=line;$('stats').title=line
  }
  if(!s.welcoming&&!$('hud').hidden&&!sports.opened&&!journal.opened)map.radar()
 }
 let last=performance.now(),lastPrint=-1,err=false,prepared=false
 clockUI()
 function loop(now){
  const dt=Math.max(0,(now-last)*.001);last=now
  if(interrupted)return
  if(document.hidden){requestAnimationFrame(loop);return}
  if((settings.open||hudEditor.open||journal.opened&&!journal.shooting||$('atlas').open)&&!force&&stream.stable&&now-lastPrint<85){requestAnimationFrame(loop);return}
  lastPrint=now
  if(s.ready&&s.playing&&!s.sport&&!journal.opened&&!s.welcoming)s.hour=s.rate===0?civilTime():(s.hour+Math.min(dt,.5)*s.rate/3600)%24
  updateClock(u,s.hour)
  if(s.wind)u.windTime.value+=Math.min(dt,.075)
  if(!s.welcoming&&!journal.opened&&!settings.open&&!$('atlas').open&&!sports.opened&&!hudEditor.open)nav.step(Math.min(dt,.065))
  sports.update(dt)
  journal.update(dt)
  people.update(journal.opened&&!journal.shooting?0:Math.min(.065,dt))
  sound.tick(Math.min(.065,dt))
  stream.refresh(cam,s.quality,force)
  if(stream.failed.length&&s.ready&&!err){
   err=true;notice('部分模型未载入，恢复网络后将重试',5000)
  }
  if(stream.errors.length&&(!err||!s.ready)){
   err=true
   if(!s.ready){
    if(download&&stream.retryMissing()){
     err=false;requestAnimationFrame(loop);return
    }
    throw Error('部分校园数据未载入，请检查网络后重试')
   }
   notice('有部分模型未载入，重新载入可重试',7000)
  }
  if(!s.ready&&stream.progress<.99999){
   progress(.31+.6*stream.progress,'铺设道路、建筑和绿地');requestAnimationFrame(loop);return
  }
  if(!s.ready&&!prepared){
   prepared=true
   progress(.93,'准备光影和人物')
   requestAnimationFrame(loop);return
  }
  if(lib&&lib.visible&&s.method==='mesh'&&stream.byId.get('library_s0')?.state==='on'){lib.visible=false;rev++}
  climate.update(Math.min(dt,.08))
  shadow.redraw(cam,now,stream.revision+rev,force)
  people.drawShadows(renderer)
  facade.capture(now,force)
  reflection.capture(now,force)
  force=false
  stream.clipMain(cam)
  contact.begin(s.quality)
  renderer.render(scene,cam)
  s.tri=renderer.info.render.triangles;s.draws=renderer.info.render.calls
  contact.end()
  journal.afterRender()
  if(!s.ready){
   progress(.98,'进入校园')
   if(small||stream.stable||now-frameInfo.now>8000){
    progress(1,'');s.ready=true;stream.opened=true;frameInfo.now=frameInfo.reveal=now;frameInfo.frames=0
    $('loading').classList.add('done');if(s.welcoming)$('welcome').querySelector('[aria-pressed=true]').focus({preventScroll:true});else world.focus({preventScroll:true})
    if(params.has('sport')&&!s.welcoming)sports.select(params.get('sport'))
    else if(params.has('map')&&!s.welcoming)open()
    else if(params.has('book')&&!s.welcoming)journal.open(params.get('book'))
   }
  }
  entry.update(performance.now())
  frameInfo.frames++
  if(now-frameInfo.now>600){
   s.fps=1000*frameInfo.frames/(now-frameInfo.now)
   frameInfo.now=now;frameInfo.frames=0
  }
  if(now-frameInfo.ui>110){ui(now);frameInfo.ui=now}
  requestAnimationFrame(loop)
 }
 addEventListener('error',e=>{if(!s.ready&&e.error)failed(e.error)})
 requestAnimationFrame(loop)
}
boot().catch(failed)

