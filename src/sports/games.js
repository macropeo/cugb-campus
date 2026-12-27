import {events,icon,nearby,cup} from './events.js'
const $=id=>document.getElementById(id)
const keymap={KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',Space:'act'}
const keyText={left:'A',right:'D',act:'空格'}
const keys=['left','act','right']
const text=(el,s)=>{if(el.textContent!==s)el.textContent=s}
const saveKey='cugb.sports.personal.v1'
const stars=k=>[0,1,2].map(i=>'<i class="'+(i<k?'earned':'')+'">★</i>').join('')
const safe=value=>String(value??'').replace(/[<>&"']/g,'')
const glyphs={
 exit:'M6 6l12 12M6 18 18 6',back:'m14 6-6 6 6 6',more:'M5 12h14m-6-6 6 6-6 6',
 pause:'M8 5v14M16 5v14',play:'m7 4 12 8-12 8z',retry:'M4 9a8 8 0 1 1 .3 7M4 3v6h6'
}
const action=(name,label,symbol='',primary=false)=>'<button data-do="'+name+'" class="sp-button'+(primary?' primary':'')+'">'+(symbol?icon(glyphs[symbol]):'')+label+'</button>'
function recordBook(){
 try{
  const value=JSON.parse(localStorage.getItem(saveKey)||'{}')
  return value&&typeof value==='object'&&!Array.isArray(value)?value:{}
 }catch{return {}}
}
export function sportsHub(core){
 const {world,nav,s,cam,people,refresh,viewUI,sound,stream}=core
 const dialog=document.createElement('dialog'),hold=new Set(),pointer=new Map()
 let state='closed',game=null,id=null,last=null,fromMap=false,venue=null,home=null,records=recordBook()
 let toastTime=0,lastNearby=null,markAction=null,schoolClock=0,needLoad=false
 const coarse=matchMedia('(pointer:coarse)').matches
 dialog.id='sports';dialog.setAttribute('aria-label','校园运动会')
 dialog.innerHTML='<div class="sp-board" id="spBoard"></div><div class="sp-stage" id="spStage" hidden>'+
  '<header class="sp-top"><button id="spBack" data-do="hall" title="返回项目" aria-label="返回项目">'+icon(glyphs.back)+'</button><b id="spName"></b><div class="sp-score"><strong id="spA"></strong><span id="spB"></span><span id="spC"></span></div>'+
  '<button id="spPause" data-do="pause" title="暂停比赛 Esc" aria-label="暂停比赛">'+icon(glyphs.pause)+'</button></header>'+
  '<button id="spMarker" tabindex="-1" hidden></button><div id="spToast" role="status" hidden></div>'+
  '<div id="spBottom"><div class="sp-meter"><div class="sp-bar"><i></i><b></b><em></em></div><div id="spCaption"></div></div><div id="spKeys"></div></div>'+
  '<div id="spLayer"></div></div>'
 document.body.append(dialog)
 const stage=$('spStage'),board=$('spBoard'),layer=$('spLayer'),marker=$('spMarker'),toast=$('spToast'),bottom=$('spBottom')
 const spKeys=$('spKeys'),bar=dialog.querySelector('.sp-bar'),[fill,zone,needle]=bar.children
 const near=document.createElement('button');near.id='spNearby';near.hidden=true
 $('hud').append(near)
 const trophy=icon(cup)
 const open=$('openSports')
 open.innerHTML=trophy+'<span>运动</span>'
 $('mapSports').innerHTML=trophy+'<span>运动</span>'
 const ui={
  ...core,
  axis:()=>Number(hold.has('right'))-Number(hold.has('left')),
  stats(a,b,c){text($('spA'),a);text($('spB'),b);text($('spC'),c)},
  meter(p,caption,kind='normal',ideal=null,tolerance=0){
   const v=Math.min(1,Math.max(0,p))*100
   fill.style.width=v+'%';needle.style.left=v+'%'
   bar.dataset.kind=kind;zone.hidden=ideal==null
   if(ideal!=null){const lo=Math.max(0,ideal-tolerance);zone.style.left=lo*100+'%';zone.style.width=(Math.min(1,ideal+tolerance)-lo)*100+'%'}
   text($('spCaption'),caption)
  },
  light(name){for(const b of spKeys.children)b.classList.toggle('lit',b.dataset.key===name)},
  sound(k){sound.sport(k)},
  marker(pos,label='',key=null){
   marker.hidden=!pos||pos[2]>1||pos[2]<-1
   if(marker.hidden)return
   marker.style.left=pos[0]*100+'%';marker.style.top=pos[1]*100+'%'
   marker.className=key?'hold':label==='•'?'orb':'tag'
   text(marker,label);markAction=key
  },
  say(message,duration=.8){toastTime=duration;toast.hidden=false;text(toast,message)},
  finish(result){
   if(state!=='play')return
   const prev=records[id],pb=result.score>0&&(!prev||result.score>prev.score)
   const total=Math.max(prev?.stars||0,result.stars)
   records[id]={score:pb?result.score:prev?.score||0,stars:total,games:(prev?.games||0)+1,value:pb?result.value:prev?.value||''}
   let persisted=true
   try{localStorage.setItem(saveKey,JSON.stringify(records))}catch{persisted=false}
   last={...result,pb,persisted}
   setState('result');world.dispatchEvent(new CustomEvent('campus-result',{detail:{id,stars:result.stars}}))
  }
 }
 function setState(next){
  state=next;dialog.dataset.state=next
  hold.clear();pointer.clear()
  if(next!=='play'){toast.hidden=true;toastTime=0}
  stage.hidden=next==='hall';board.hidden=next!=='hall'
  if(next==='hall')return
  const event=events[id]
  bottom.hidden=next!=='play';layer.hidden=next==='play';$('spPause').hidden=next!=='play'
  const best=records[id]
  const saved=best?.value?'个人最佳　'+safe(best.value):'尚未挑战'
  const menu=action('hall','换项目')+action('quit','返回校园')
  if(next==='play'){
   dialog.focus({preventScroll:true})
   return
  }
  if(next==='ready'){
   layer.innerHTML='<div class="sp-start"><div class="sp-instructions"><h3>'+event.goal+'</h3><p>'+event.info+'</p><div class="sp-tips">'+
    event.labels.map((label,i)=>label?(coarse?'':'<kbd>'+keyText[keys[i]]+'</kbd>')+'<span>'+label+'</span>':'').join('')+'</div></div>'+
    action('play','开始挑战','play',true)+'</div>'
  }else if(next==='pause'){
   layer.innerHTML='<article class="sp-result"><div class="sp-kicker">'+event.place+'</div><h2>比赛暂停</h2><p>'+event.info+'</p>'+
    action('play','继续比赛','play',true)+action('restart','重新开始','retry')+'<footer>'+menu+'</footer></article>'
  }else if(next==='result'){
   layer.innerHTML='<article class="sp-result"><div class="sp-stars">'+stars(last.stars)+'</div>'+
    '<h2>'+last.headline+'</h2><strong>'+last.value+'</strong><p>'+last.details.join('　·　')+'</p><div class="sp-best">'+
    (!last.persisted?'本次纪录仅在当前页面保留':last.pb?'刷新个人最佳':saved)+'</div>'+
    action('restart','再来一次','retry',true)+'<footer>'+menu+'</footer></article>'
  }
  layer.querySelector('.primary')?.focus({preventScroll:true})
 }
 function begin(){
  if(dialog.open)return
  fromMap=$('atlas').open
  nav.look.openPanel();nav.cancel();if(fromMap)$('atlas').close()
  dialog.showModal()
 }
 function teardown(){
  game?.dispose();game=null
  if(home){
   cam.fov=home.fov;cam.updateProjectionMatrix()
   Object.assign(s,home.state);s.sport=null
   nav.setMode(s.mode,true);nav.sync();people.resetHero();viewUI();refresh()
   home=null
  }
 }
 function hall(){
  begin();teardown();id=null;last=null;delete dialog.dataset.event;setState('hall')
  const count=Object.values(records).reduce((a,b)=>a+(Number(b?.stars)||0),0)
  board.innerHTML='<section class="sp-hall"><header><div><div class="sp-kicker">中国地质大学（北京）</div><h2>校园运动会</h2></div>'+
   '<div class="sp-total">'+trophy+'<div><small>累计星数</small><b>'+count+' <em>/ 18</em></b></div></div><button data-do="quit" aria-label="关闭运动会" class="sp-dismiss">'+icon(glyphs.exit)+'</button></header>'+
   '<div class="sp-grid">'+Object.entries(events).map(([key,o],i)=>{
    const best=records[key]
    return '<button class="sp-event" data-event="'+key+'" style="--accent:'+o.theme+';--shot:url(./assets/sports/'+key+'.jpg)">'+
     '<span class="sp-photo"></span><span class="sp-number">0'+(i+1)+'</span>'+
     '<span class="sp-stars" aria-label="已获 '+(best?.stars||0)+' 星">'+stars(best?.stars||0)+'</span>'+
     '<span class="sp-event-title">'+icon(o.path)+'<span><b>'+o.name+'</b><small>'+(best?.value?'最佳　'+safe(best.value):o.place)+'</small></span>'+icon(glyphs.more)+'</span></button>'
   }).join('')+'</div><footer><span>选一个项目，即可前往场地</span><span>成绩保存在当前浏览器</span></footer></section>'
  board.querySelector('.sp-event').focus({preventScroll:true})
 }
 function select(key,where=null,replay=false){
  if(!Object.hasOwn(events,key))return hall()
  begin()
  if(!home){
   const state=Object.fromEntries(['x','y','z','yaw','pitch','poi','mode','third','hour'].map(k=>[k,s[k]]))
   home={state,fov:cam.fov}
  }
  game?.dispose();id=key;venue=where;last=null
  s.sport=id;s.mode='fly';s.poi=null
  // A daytime match is easier to read. Restore the campus clock on exit.
  if(s.hour<6.2||s.hour>18.3)s.hour=16.2
  const event=events[id]
  $('spName').innerHTML=icon(event.path)+'<span>'+event.name+'</span>'
  spKeys.innerHTML=event.labels.map((label,i)=>label?'<button data-key="'+keys[i]+'"><kbd>'+keyText[keys[i]]+'</kbd><span>'+label+'</span></button>':'').join('')
  ui.marker(null);dialog.dataset.event=key
  game=event.setup({...ui,id,venue})
  setState(replay?'play':'ready');game.step(0)
  needLoad=!replay;schoolClock=0;refresh()
 }
 function quit(){
  if(!dialog.open)return
  teardown();s.sport=null;state='closed';id=null
  hold.clear();pointer.clear();nav.cancel()
  dialog.close()
  if(fromMap)core.map.open()
  else{world.focus({preventScroll:true});nav.look.closePanel()}
 }
 function pause(){
  if(state==='play')setState('pause')
  else if(state==='pause')setState('play')
  else if(state==='hall')quit()
  else hall()
 }
 function start(){
  if(state!=='ready'&&state!=='pause')return
  if(needLoad&&stream.progress<.93&&schoolClock<1.8){
   text(layer.querySelector('.primary'),'正在载入场地…');needLoad='pending';return
  }
  needLoad=false;setState('play')
 }
 function down(k){if(state!=='play'||hold.has(k))return;hold.add(k);game?.press?.(k)}
 function up(k){if(hold.delete(k)&&state==='play')game?.release?.(k)}
 function invoke(cmd){
  if(cmd==='hall')hall()
  else if(cmd==='quit')quit()
  else if(cmd==='play')start()
  else if(cmd==='restart')select(id,venue,true)
  else if(cmd==='pause')pause()
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();pause()})
 dialog.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.event)select(b.dataset.event)
  if(b.dataset.do)invoke(b.dataset.do)
  if(e.detail===0&&b.dataset.key){down(b.dataset.key);up(b.dataset.key)}
 })
 dialog.addEventListener('contextmenu',e=>e.preventDefault())
 dialog.addEventListener('pointerdown',e=>{
  if(state!=='play'||e.button!==0)return
  const b=e.target.closest('button'),k=b===marker?markAction:b?.dataset.key
  if(!k)return
  e.preventDefault();b.setPointerCapture(e.pointerId)
  pointer.set(e.pointerId,k);down(k)
 })
 for(const name of ['pointerup','pointercancel','lostpointercapture'])dialog.addEventListener(name,e=>{
  const k=pointer.get(e.pointerId)
  if(k){pointer.delete(e.pointerId);up(k)}
 })
 $('mapSports').onclick=open.onclick=hall
 near.onclick=()=>{const entry=nearby(s);if(entry)select(...entry)}
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||s.welcoming||!s.ready||s.fieldRace)return
  if(!dialog.open){
   if(document.querySelector('dialog[open]')||e.target.matches?.('input,select,textarea')||e.repeat)return
   if(e.code==='KeyK'){e.preventDefault();e.stopImmediatePropagation();hall()}
   else if(e.code==='KeyE'&&nearby(s)){e.preventDefault();e.stopImmediatePropagation();near.click()}
   return
  }
  if(e.key==='Tab')return
  const k=keymap[e.code]
  if(e.key==='Escape'||e.code==='KeyK'){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)pause();return
  }
  if(state==='play'&&k){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)down(k);return
  }
  if(state==='ready'&&(e.key==='Enter'||e.code==='Space')&&!e.target.closest?.('#spBack')){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)start();return
  }
  if(e.code==='KeyR'&&(state==='pause'||state==='result')){
   e.preventDefault();if(!e.repeat)select(id,venue,true)
  }
 },true)
 addEventListener('keyup',e=>{
  if(!dialog.open)return
  const k=keymap[e.code]
  if(k&&state==='play'){e.preventDefault();e.stopImmediatePropagation();up(k)}
 },true)
 const takeBreak=()=>{if(state==='play')setState('pause')}
 addEventListener('blur',takeBreak)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)takeBreak()})
 let proximity=0
 function update(dt){
  if(!dialog.open){
   proximity-=dt;if(proximity>0)return
   proximity=.19
   const local=s.ready&&!s.welcoming&&!s.fieldRace&&nearby(s)?.[0]
   if(lastNearby!==local){
    near.hidden=!local;lastNearby=local
    if(local)near.innerHTML=icon(events[local].path)+'<span>'+events[local].name+'</span><kbd>E</kbd>'
   }
   return
  }
  if(!game)return
  if(state==='ready'){
   schoolClock+=dt
   if(needLoad==='pending'&&(stream.progress>=.93||schoolClock>=1.8))start()
  }
  if(state==='play'){
   if(toastTime>0&&(toastTime-=dt)<=0)toast.hidden=true
   game.step(Math.min(.08,dt))
  }else if(state==='ready')game.step(0)
 }
 return {update,get opened(){return dialog.open},get state(){return state},get id(){return id},open:hall,select,quit,nearby:()=>nearby(s),inspect:()=>({...game?.inspect?.(),match:game?.inspect?.().state,state,id,last,records})}
}
