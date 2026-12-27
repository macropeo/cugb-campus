import * as T from 'three'
import {specimens} from './specimens.js'
import {stories,guides,courses,landmarks,here,dist,dayName,num} from './catalog.js'
import {journalSave,stats} from './logbook.js'
import {albumStore,download,lens,exportCard} from './album.js'
import * as ui from './layout.js'
import {trials} from './trials.js'
import {social} from './dialogue.js'
import {clearLine} from './paths.js'
const $=id=>document.getElementById(id)
const {icon,button}=ui
const stone=n=>specimens.find(o=>o.n===+n)
const story=id=>stories.find(q=>q.id===id)
const course=id=>courses.find(c=>c.id===id)
const sections=['stories','rocks','race','album','passport']
const isGround=s=>s.mode!=='fly'&&s.z<10
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()}

export function fieldJournal(core){
 const {s,nav,cam,people,sports,world,map,notice,sound,walk,refresh}=core
 const log=journalSave(),photos=albumStore(),npc=social(s,people,walk)
 const dialog=document.createElement('dialog')
 dialog.id='journal';dialog.setAttribute('aria-label','北地手记')
 document.body.append(dialog)
 const task=document.createElement('button'),hint=document.createElement('button'),ping=document.createElement('div')
 task.id='fieldTask';hint.id='fieldInteract';ping.id='fieldPing'
 task.hidden=hint.hidden=ping.hidden=true
 $('hud').append(task,hint,ping)
 $('openJournal').innerHTML=icon('compass')+'<span>手记</span>'
 $('shutter').innerHTML=icon('camera')
 $('openJournal').onclick=()=>open()
 $('shutter').onclick=camera
 let activeTab='stories',page='',token=0,modalTimer,viewer=null,lensMode=null,person=null,doing=null,prevFrame=null
 let currentUrl=null,currentImage=null,nearby=null,lastText='',trackText='',lastPos=null,timeSave=0,wait=0
 let inCampus=false,suspended=null,finishPending=null
 const trial=trials(core,log,showRace)
 const current=()=>log.current()
 const near=(p,r=5.6)=>isGround(s)&&dist(p,here(s))<=r
 const canReach=q=>!!q&&near(q.p,q.type==='photo'?12:q.type==='sport'?12:q.type==='talk'?5.5:q.type==='stone'?4.7:6.5)
 const canUse=()=>s.ready&&!s.welcoming&&!sports.opened&&!$('atlas').open&&!$('settings').open&&!trial.active
 const storyProgress=()=>stats(log.book,sports.inspect())
 function hudMessage(msg,duration=2100){
  if(!dialog.open){notice(msg,duration);return}
  const t=$('bookToast')
  if(!t)return
  t.textContent=msg;t.hidden=false;clearTimeout(modalTimer)
  modalTimer=setTimeout(()=>t.hidden=true,duration)
 }
 function dispose(){
  token++
  clearTimeout(modalTimer)
  viewer?.dispose();viewer=null
  lensMode?.dispose();lensMode=null
  if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=null;currentImage=null}
  if(prevFrame){
   s.chatId=null
   const f=prevFrame;prevFrame=null
   s.third=f.third;s.yaw=f.yaw;s.pitch=f.pitch
   cam.fov=f.fov;cam.updateProjectionMatrix();nav.sync();people.resetHero();people.setFacing(f.heading);refresh()
  }
  dialog.classList.remove('exposing')
 }
 function show(kind,html){
  if(lensMode?.busy)return false
  if(!dialog.open){
   nav.look.openPanel();nav.cancel()
   $('notice').hidden=true
   dialog.showModal()
  }
  dispose()
  page=kind;dialog.dataset.page=kind;dialog.innerHTML=html+'<div id="bookToast" role="status" hidden></div>'
  dialog.scrollTop=0
  const focus=dialog.querySelector('.field-scroll,.cam-shoot,.primary')||dialog
  focus.focus({preventScroll:true})
  return true
 }
 function frame(kind,section,body){
  activeTab=section
  return show(kind,ui.panel(section,body,storyProgress(),log.local))
 }
 function close(restore=true){
  if(!dialog.open||lensMode?.busy)return
  dispose()
  dialog.close();dialog.replaceChildren();page=''
  nav.cancel();wait=0
  if(restore){world.focus({preventScroll:true});nav.look.closePanel()}
 }
 function open(section='stories'){
  if(!canUse()||lensMode?.busy)return
  if(!sections.includes(section))section='stories'
  if(section==='album'&&!photos.ready){
   frame('album','album','<p>正在翻开相册…</p>')
   const stamp=token
   photos.loaded.then(()=>{if(token===stamp)open('album')})
   return
  }
  const b=log.book
  log.touch()
  const content={stories:()=>ui.chapters(b,s),rocks:()=>ui.cabinet(b),album:()=>ui.albumPage(photos),race:()=>ui.trialsList(b),passport:()=>ui.passport(b,storyProgress())}
  frame(section,section,content[section]())
  if(section==='passport')$('fieldFile').onchange=loadBackup
 }
 function changeStory(q){
  if(!q)return
  const step=q.steps[log.book.chapters[q.id]]
  frame('chapter','stories',ui.chapter(log.book,q,canReach(step)))
 }
 function track(q=current(),say=true){
  if(!q)return
  s.host=q.type==='talk'?q.id:null
  if(s.mode==='fly')core.mode('walk')
  if(!canReach(q))map.track(q.p,q.name,'story')
  else if(map.owner==='story')map.clear(true)
  if(say)notice(q.help,3100)
  wait=0
 }
 function arrive(p,target){
  if(trial.active)return
  const chosen=walk.closest(...p,4)
  if(!chosen)return notice('未找到落脚点，请沿地图路线接近')
  const height=walk.z(...chosen)+1.68
  const a=target||[p[0],p[1]+4,1.53]
  s.poi=null;s.third=true;s.followDistance=3.34
  nav.pose([...chosen,height],a,'walk')
  s.pitch=Math.min(.12,Math.max(-.18,s.pitch));nav.sync();people.resetHero();core.viewUI();refresh()
 }
 function jumpTo(q){
  const target=q.subject??(q.type==='talk'?[...guides.find(g=>g.id===q.id).p,1.35]:q.type==='stone'?[...stone(q.n).at,stone(q.n).z]:null)
  arrive(q.p,target)
  if(q.type==='talk'){
   // Offset the view a little so the player's backpack never hides the guide.
   s.yaw+=Math.min(.23,.29*cam.aspect);s.pitch=-.17;nav.sync()
  }
  wait=0
 }
 function begin(id,direct){
  const q=story(id)
  if(!q)return
  log.accept(id)
  const step=current()
  if(!step)return
  suspended=null
  close(false)
  if(step.type==='sport'){runSport(step.id);return}
  if(direct)jumpTo(step)
  track(step,false)
  if(canReach(step)&&step.type!=='visit'&&!direct)interact({kind:'quest',step})
  else{nav.look.closePanel();notice(step.help,3000)}
 }
 function nextStep(result,launch=true){
  if(!result)return
  sound.sport('tick')
  if(map.owner==='story')map.clear(true)
  s.host=null;wait=0
  if(result.finished){
   if(!canUse()||!launch||dialog.open)finishPending=result.q
   else show('end',ui.episodeEnd(result.q))
  }else{
   suspended=current()
   if(canUse()&&!dialog.open&&launch){track(suspended,false);notice('已完成 '+result.n+' / '+result.q.steps.length+'　下一站 · '+suspended.name,2800);suspended=null}
  }
 }
 function runSport(id){
  close(false)
  if(id)sports.select(id);else sports.open()
 }
 world.addEventListener('campus-result',e=>{
  nextStep(log.update('sport',{id:e.detail.id}),false)
 })
 function specimen(item,inspect=false){
  if(!item)return
  const had=log.book.stones.includes(item.n),closeBy=near(item.p,4.8)
  inspect=inspect&&closeBy
  frame('specimen','rocks',ui.specimenPage(item,had,closeBy,inspect))
  if(!had&&!inspect)return
  const stamp=token
  const fail=()=>{
   if(token!==stamp)return
   const status=dialog.querySelector('.rock-instructions')
   if(status)status.innerHTML='<p>模型载入未完成，请检查本地服务。</p>'+button((inspect?'observe:':'specimen:')+item.n,'重新载入','gem')
  }
  import('./viewer.js').then(({openViewer})=>{
   if(token!==stamp)return
   viewer=openViewer(dialog,item,inspect,{cue:sound.sport,fail,complete(){
    if(token!==stamp)return
    const progress=log.update('stone',{n:item.n})
    if(map.owner==='stone')map.clear(true)
    sound.sport('grip')
    nextStep(progress,false)
    const area=dialog.querySelector('.rock-actions')
    area.innerHTML=progress?button('close',progress.finished?'领取纪念章':'前往下一站','forward','primary'):
     button('next:'+item.n,'寻找下一块','target','primary')+button('tab:rocks','返回标本册','book')
    hudMessage((had?'观察完成':'收录成功')+'　'+log.book.stones.length+' / '+specimens.length)
   }})
  }).catch(fail)
 }
 function targetStone(item,direct=false){
  if(!item)return
  close()
  if(direct)jumpTo({type:'stone',n:item.n,p:item.p})
  if(s.mode==='fly')core.mode('walk')
  map.track(item.p,num(item.n)+' 号展台','stone');notice('到达展台后按 I 或轻触提示观察标本',2200)
 }
 function another(n){
  const ordered=specimens.filter(o=>o.n>n).concat(specimens.filter(o=>o.n<=n))
  const todo=ordered.find(o=>!log.book.stones.includes(o.n))
  if(todo)targetStone(todo)
  else specimen(ordered[0])
 }
 function camera(){
  if(!canUse())return
  if(!show('camera',ui.cameraScreen()))return
  lensMode=lens(core,photos,dialog,{step:current(),icon,fail:hudMessage,
   stored(item,hit,ok){
    const progress=log.update('photo',{season:item.season,noProgress:!hit})
    if(progress)nextStep(progress,false)
    const msg=ok?(hit?'取景完成，照片已收入相册':'照片已收入相册'):'照片暂存在本页，建议下载'
    if(progress){close();notice(msg,1800)}
    else hudMessage(msg)
   }})
 }
 async function picture(id,confirm=false){
  const o=photos.rows.find(row=>row.id===id)
  if(!o)return
  const seq=token
  try{
   const img=await photos.full(id)
   if(token!==seq)return
   const url=URL.createObjectURL(img)
   frame('picture','album',ui.printPage(o,url,confirm))
   currentUrl=url;currentImage={o,img}
  }catch{hudMessage('这张照片尚未载入')}
 }
 function postcard(){if(currentImage)exportCard(currentImage,hudMessage)}
 async function loadBackup(e){
  const file=e.target.files?.[0]
  if(!file)return
  try{
   if(file.size>1024*1024)throw Error()
   log.importData(JSON.parse(await file.text()))
   if(map.owner==='story')map.clear(true)
   suspended=current()
   open('passport');hudMessage('已合并探索进度，原来的成绩仍保留')
  }catch{hudMessage('请选用本游戏导出的手记 JSON 文件')}
 }
 function talk(r,asQuest=false,mode='home'){
  if(mode==='home'){
   person=npc.info(r)
   doing=asQuest?{returning:log.book.chapters[person.q.id]>0,label:person.q.id==='sports'?'走，去投篮':'好，我来试试'}:null
  }
  const text=npc.conversation(person,mode,log,doing)
  show('conversation',text)
  if(mode==='home')log.update('talk',{person:r.id,noProgress:true})
  if(r.model?.root.visible){
   const d=dist(here(s),[r.x,r.y])
   if(d>1.1&&d<7){
    prevFrame={yaw:s.yaw,pitch:s.pitch,third:s.third,heading:people.heading,fov:cam.fov}
    s.third=false;s.yaw=Math.atan2(r.x-s.x,r.y-s.y);s.pitch=Math.atan2(1.0-s.z+walk.z(r.x,r.y),d)
    s.chatId=r.id;cam.fov=Math.max(28,Math.min(72,118/d));cam.updateProjectionMatrix();nav.sync();refresh()
   }
  }
 }
 function showRace(){show('run',ui.raceLayer(trial.state))}
 world.addEventListener('campus-race-pause',trial.pause)
 function finishRace(stay){trial.leave(stay);close();wait=0}
 function interact(v){
  if(!v||!canUse())return
  if(v.kind==='quest'){
   const q=v.step
   if(!canReach(q))return track()
   if(q.type==='talk')talk(npc.host(q.id)||npc.fallback(q.id),true)
   if(q.type==='photo')camera()
   if(q.type==='stone')specimen(stone(q.n),true)
   if(q.type==='sport')runSport(q.id)
  }else if(v.kind==='person')talk(v.r)
  else if(v.kind==='stone')specimen(v.item,true)
 }
 function nearest(){
  if(!isGround(s))return null
  const q=current()
  if(q&&q.type!=='visit'&&canReach(q)){
   const type=q.type==='talk'?'chat':q.type==='photo'?'camera':q.type==='sport'?'race':'gem'
   return {kind:'quest',step:q,icon:type,label:q.name}
  }
  for(const item of specimens)if(near(item.p,4.7)&&clearLine(walk,here(s),item.p)){
   return {kind:'stone',item,icon:'gem',label:'观察 '+num(item.n)+' 号标本'}
  }
  const r=npc.nearby()
  if(r){
   if(!r.guide&&!log.book.active&&sports.nearby())return null
   return {kind:'person',r,icon:'chat',label:'和'+npc.info(r).name+'聊聊'}
  }
  return null
 }

 async function invoke(key){
  if(lensMode?.busy)return
  const [action,id]=key.split(':')
  switch(action){
   case 'close':return close()
   case 'tab':return open(id)
   case 'story':return changeStory(story(id))
   case 'follow':case 'move':return begin(id,action==='move')
   case 'abandon':
    log.accept(null);if(map.owner==='story')map.clear(true)
    s.host=null;suspended=null
    return open('stories')
   case 'sign':{
    const claimed=log.sign();open('passport')
    return hudMessage(claimed?'今日约定已完成，获得 120 探索分':'今天的纪念章已盖好')
   }
   case 'specimen':case 'observe':return specimen(stone(id),action==='observe')
   case 'locate':case 'jump':return targetStone(stone(id),action==='jump')
   case 'next':return another(+id)
   case 'sports':return runSport()
   case 'course':return frame('course','race',ui.coursePage(log.book,course(id)))
   case 'race':close();return trial.enter(course(id))
   case 'resume':close();return trial.resume()
   case 'retry':close();return trial.retry()
   case 'leave':case 'stay':return finishRace(action==='stay')
   case 'photo':return camera()
   case 'picture':case 'ask':return picture(id,action==='ask')
   case 'save':return download(currentImage.img,'北地_'+id+'.jpg')
   case 'post':return postcard()
   case 'forget':{
    const stamp=token
    try{await photos.remove(id);if(token===stamp)open('album')}
    catch{hudMessage('删除未成功，请稍后重试')}
    return
   }
   case 'backup':return download(new Blob([JSON.stringify(log.book,null,2)],{type:'application/json'}),'北地手记_'+dayName()+'.json')
   case 'restore':return $('fieldFile').click()
   case 'land':{
    const [name,x,y]=landmarks[+id]
    close()
    if(s.mode==='fly')core.mode('walk')
    return map.track([x,y],name,'place')
   }
   case 'talkhome':case 'askway':case 'recommend':
    return talk(person.r,false,action==='talkhome'?'back':action==='askway'?'route':'recommend')
   case 'reply':{
    const who=person.r
    close()
    nextStep(log.update('talk',{id:who.guide.id,person:who.id}))
    return
   }
  }
 }
 const backToGame=()=>{
  if(page==='run')return invoke(trial.state.phase==='result'?'leave':'resume')
  close()
 }
 dialog.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]')
  if(b)invoke(b.dataset.act)
  else if(e.target===dialog&&page!=='run'&&page!=='end')close()
 })
 dialog.addEventListener('cancel',e=>{e.preventDefault();backToGame()})
 task.onclick=()=>{if(canUse()&&log.getStory())changeStory(log.getStory())}
 hint.onclick=()=>interact(nearest())
 addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||!s.ready||s.welcoming)return
  const key=e.code
  if(dialog.open){
   if(key==='Escape'||key==='KeyL'){
    stop(e)
    if(!e.repeat)backToGame()
   }else if(lensMode){
    if(key==='KeyO'||key==='Space'||key==='Enter'&&e.target.tagName!=='BUTTON'){
     stop(e)
     if(!e.repeat)lensMode.expose()
    }else if(e.target.tagName!=='INPUT'&&key.startsWith('Arrow')){
     stop(e)
     const d=e.shiftKey?12:4
     lensMode.angle(key==='ArrowRight'?-d:key==='ArrowLeft'?d:0,key==='ArrowDown'?-d:key==='ArrowUp'?d:0)
    }
   }
   return
  }
  if(trial.active){
   if(['Escape','KeyL','KeyX','KeyK'].includes(key)){stop(e);if(!e.repeat)trial.pause()}
   return
  }
  if(!canUse()||e.defaultPrevented||e.target.closest?.('input,select,textarea,[contenteditable]'))return
  if(!['KeyI','KeyL','KeyO'].includes(key))return
  stop(e)
  if(e.repeat)return
  if(key==='KeyL')open()
  else if(key==='KeyO')camera()
  else{
   const prompt=nearest()
   if(prompt)interact(prompt)
   else if(current())track()
   else notice('靠近同学或摇篮路标本，按 I 互动。按 L 翻开手记。',2300)
  }
 },true)
 const vector=new T.Vector3()
 function refreshPin(){
  const r=nearby?.r??(nearby?.step?.type==='talk'?npc.host(nearby.step.id):null)
  if(!r?.model?.root.visible){ping.hidden=true;return}
  vector.set(r.x,walk.z(r.x,r.y)+2.14,-r.y).project(cam)
  ping.hidden=vector.z<0||vector.z>1||Math.abs(vector.x)>.94||Math.abs(vector.y)>.8
  if(!ping.hidden){
   if(!ping.firstChild)ping.innerHTML=icon('chat')
   ping.style.left=(.5+vector.x*.5)*100+'%'
   ping.style.top=(.5-vector.y*.5)*100+'%'
  }
 }
 function refreshHint(){
  const q=log.getStory(),step=current()
  task.hidden=!step
  if(step){
   const txt=q.name+'　'+(log.book.chapters[q.id]+1)+' / '+q.steps.length
   const html=icon('book')+'<span><small>'+txt+'</small><b>'+step.name+'</b></span>'+icon('right')
   if(html!==trackText){task.innerHTML=html;trackText=html}
  }
  nearby=nearest();hint.hidden=!nearby
  if(nearby){
   const html=icon(nearby.icon)+'<span>'+ui.escape(nearby.label)+'</span><kbd>I</kbd>'
   if(lastText!==html){hint.innerHTML=html;lastText=html}
  }
 }
 function update(dt){
  timeSave+=dt
  if(timeSave>=4){timeSave=0;log.auto()}
  if(trial.active){lastPos=null;trial.update(dt);return}
  if(dialog.open||!canUse()){
   if(!dialog.open){task.hidden=hint.hidden=ping.hidden=true}
   lastPos=null;wait=0;lensMode?.update()
   return
  }
  const step=current()
  s.host=step?.type==='talk'?step.id:null
  if(finishPending){
   show('end',ui.episodeEnd(finishPending));finishPending=null;return
  }
  if(!inCampus&&isGround(s)){
   inCampus=true
   if(step&&!suspended&&!map.destination)track(step,false)
  }
  if(suspended){
   if(step===suspended){track(step,false);notice('下一站 · '+step.name,2400)}
   suspended=null
  }
  if(isGround(s)){
   if(lastPos&&s.mode===lastPos.mode)log.distance(s.mode,Math.hypot(s.x-lastPos.x,s.y-lastPos.y))
   lastPos={x:s.x,y:s.y,mode:s.mode}
  }else lastPos=null
  wait-=dt
  if(wait<=0){
   wait=.14
   if(step?.type==='visit'&&canReach(step))nextStep(log.update('visit'))
   if(isGround(s))for(const [name,x,y] of landmarks)if(Math.hypot(s.x-x,s.y-y)<15)log.mark(name)
   refreshHint()
  }
  refreshPin()
 }
 return {open,close,update,afterRender:()=>lensMode?.afterRender(),get opened(){return dialog.open},get shooting(){return !!lensMode},
  inspect:()=>({page,tab:activeTab,book:log.book,status:storyProgress(),current:current(),near:nearby?.label,trial:trial.state,viewer:viewer?.state,photos:photos.rows.length,aligned:lensMode?.qualifies()})}
}
