import {clean,options,palette,labels} from './people/wardrobe.js'
const $=id=>document.getElementById(id)
const starts={
 east:{x:-.98,y:-21.54,dir:-Math.PI/2,name:'东门'},
 north:{x:-384.56,y:322.02,dir:Math.PI,name:'中北门'}
}
function read(id,fallback){try{return localStorage.getItem('cugb.'+id)||fallback}catch{return fallback}}
function store(id,value){try{localStorage.setItem('cugb.'+id,value)}catch{}}
function preset(role,season){
 const winter=season==='winter',summer=season==='summer',autumn=season==='autumn'
 if(role==='girl')return clean({
  frame:3,skin:1,hair:3,face:6,top:winter?4:summer?0:autumn?6:3,color:winter?6:summer?9:autumn?1:7,
  pants:winter?1:0,hat:0,accent:winter?2:0,shoes:0,bag:2
 })
 return clean({
  frame:0,skin:2,hair:1,face:1,top:winter?5:summer?0:autumn?3:2,color:winter?5:summer?3:autumn?2:5,
  pants:1,hat:0,accent:winter?3:1,shoes:0,bag:1
 })
}
export function welcomeNeeded(params){
 return params.has('welcome')||!['book','view','place','map','sport','mode','third','look','clean','capture','direct','method','inspect'].some(k=>params.has(k))
}
export function entrance({s,params,world,cam,nav,people,by,map,viewUI,refresh,stream}){
 const el=$('welcome'),enter=$('enterCampus'),custom=$('useSaved'),gateKey='lastGate',roleKey='lastStudent'
 let role=read(roleKey,'boy'),gate=read(gateKey,'east'),saved=null
 let previewSince=0,oldFov,opened=false
 if(!Object.hasOwn(starts,gate))gate='east'
 if(!['boy','girl','saved'].includes(role))role='boy'
 function style(){
  for(const b of el.querySelectorAll('[data-student]'))b.setAttribute('aria-pressed',String(b.dataset.student===role))
  for(const b of el.querySelectorAll('[data-gate]'))b.setAttribute('aria-pressed',String(b.dataset.gate===gate))
  el.dataset.gate=gate
  $('gateName').textContent=starts[gate].name
  $('enterName').textContent=starts[gate].name
  enter.firstElementChild.textContent='进入校园'
 }
 function change(){
  const {x,y,dir}=starts[gate]
  const face=dir+Math.PI+.49
  const posZ=by.get(gate).p[2]
  s.third=true;s.poi=by.get(gate)
  nav.pose([x,y,posZ],[x+Math.sin(dir),y+Math.cos(dir),posZ],'walk')
  people.setPlayer(role==='saved'?saved:preset(role,s.season),role==='saved'?null:k=>preset(role,k))
  people.setFacing(face)
  style()
  previewSince=performance.now()
  enter.disabled=true
  refresh()
 }
 function choose(){
  if(opened)return
  opened=true
  try{const raw=JSON.parse(read('outfit','null'));saved=raw&&typeof raw==='object'?clean(raw):null}catch{}
  if(!saved&&role==='saved')role='boy'
  custom.hidden=false
  s.welcoming=true
  nav.look.release();nav.cancel()
  oldFov=cam.fov;cam.fov=46;cam.updateProjectionMatrix()
  el.hidden=false
  document.body.classList.add('choosing')
  change()
  if(s.ready)el.querySelector('[data-student][aria-pressed=true]').focus({preventScroll:true})
 }
 function arrive(e){
  if(!s.ready||!opened||enter.disabled)return
  opened=false;s.welcoming=false;el.hidden=true
  document.body.classList.remove('choosing')
  store(roleKey,role);store(gateKey,gate)
  cam.fov=oldFov;cam.updateProjectionMatrix()
  nav.cancel();s.pitch=-.105;s.yaw=starts[gate].dir;s.followDistance=3.34
  people.resetHero();people.setFacing(s.yaw)
  map.clear();nav.sync();refresh();viewUI()
  $('hud').hidden=false;$('bringBack').hidden=true
  world.focus({preventScroll:true})
  if(!matchMedia('(pointer: coarse)').matches&&e?.isTrusted)nav.look.lock()
 }
 let noteTimeout
 const fitting=fittingRoom(el,people,()=>{
  clearTimeout(noteTimeout);$('dressNote').textContent=''
  custom.setAttribute('aria-expanded','true')
  return {current:people.user,previous:saved}
 },next=>{
  custom.setAttribute('aria-expanded','false')
  if(next){
   saved=clean(next);role='saved'
   const text=JSON.stringify(saved)
   store('outfit',text);store(roleKey,role)
   $('dressNote').textContent=read('outfit','')===text?'搭配已保存':'本次已换装，浏览器未允许保存'
   noteTimeout=setTimeout(()=>{$('dressNote').textContent=''},2800)
  }
  change()
 },()=>starts[gate].dir+Math.PI+.49)
 for(const b of el.querySelectorAll('[data-student]'))b.onclick=()=>{
  if(b===custom){fitting.open();return}
  if(role===b.dataset.student)return
  role=b.dataset.student;change()
 }
 for(const b of el.querySelectorAll('[data-gate]'))b.onclick=()=>{
  if(gate===b.dataset.gate)return
  gate=b.dataset.gate;change()
 }
 $('pickAgain').hidden=false
 $('pickAgain').onclick=()=>{$('settings').close();choose()}
 enter.onclick=arrive
 el.addEventListener('keydown',e=>{
  if(!s.welcoming||fitting.key(e))return
  const node=e.target.closest('button')
  if(!node)return
  if(/^Arrow/.test(e.key)){
   const nodes=Array.from(el.querySelectorAll('.arrival button:not([hidden]):not(:disabled)'))
   const d=e.key==='ArrowDown'||e.key==='ArrowRight'?1:-1
   nodes[(nodes.indexOf(node)+d+nodes.length)%nodes.length].focus();e.preventDefault()
  }
 })
 addEventListener('keydown',e=>{
  if(!s.welcoming||!s.ready||el.classList.contains('fitting')||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Tab'&&!el.contains(e.target)){
   el.querySelector('[data-student][aria-pressed=true]').focus()
   e.preventDefault()
  }else if(e.key==='Enter'&&!e.repeat&&!el.contains(e.target))arrive(e)
 })
 if(welcomeNeeded(params))choose()
 return {
  update(now){
   if(!opened||!s.ready)return
   if(!enter.disabled)return
  // On a slow network a gate switch may still be waiting for its road mesh.
  const canEnter=stream.progress>=.99999||(!stream.small&&now-previewSince>3600)
  if(now-previewSince>220&&canEnter)enter.disabled=false
  if(stream.small&&now-previewSince>1200&&!canEnter){
   enter.firstElementChild.textContent='加载'+starts[gate].name+' '+Math.floor(stream.progress*100)+'%'
  }else if(canEnter)enter.firstElementChild.textContent='进入校园'
  }
 }
}
function fittingRoom(el,people,openDraft,closeDraft,angle){
 const panel=$('dressroom'),parts=$('dressParts'),tabs=panel.querySelectorAll('[data-hanger]')
 const groups={clothes:['top','color','pants','shoes'],accent:['bag','hat','accent'],traits:['face','hair','skin','frame']}
 let initial,draft,previous,turn=0
 function show(){people.setPlayer(draft);people.setFacing(angle()+turn)}
 function select(k,v){
  draft[k]=(v+options[k].length)%options[k].length
  $('dress-'+k).value=String(draft[k])
  if(k==='color'||k==='skin'){
   for(const swatch of parts.querySelectorAll('[data-swatch]'))swatch.setAttribute('aria-pressed',String(Number(swatch.dataset.swatch)===draft[k]))
  }
  show()
 }
 function group(name){
  parts.replaceChildren()
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.hanger===name))
  for(const k of groups[name]){
   const row=document.createElement('div')
   row.className='dressRow'
   const label=document.createElement('label')
   label.htmlFor='dress-'+k;label.textContent=labels[k]
   row.append(label)
   const choice=document.createElement('select')
   choice.id=label.htmlFor
   for(const [i,title] of options[k].entries())choice.add(new Option(title,String(i),false,i===draft[k]))
   choice.onchange=()=>select(k,Number(choice.value))
   const step=dir=>{
    const b=document.createElement('button')
    b.setAttribute('aria-label',(dir>0?'下一款':'上一款')+labels[k])
    b.innerHTML='<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'
    if(dir<0)b.className='dressPrev'
    b.onclick=()=>select(k,draft[k]+dir)
    return b
   }
   row.append(step(-1),choice,step(1));parts.append(row)
   if(k==='color'||k==='skin'){
    const swatches=document.createElement('div')
    swatches.className='dressSwatches'
    ;(k==='skin'?palette.skin:palette.top).forEach((hex,i)=>{
     const b=document.createElement('button')
     b.dataset.swatch=i;b.title=options[k][i];b.setAttribute('aria-label',options[k][i])
     b.setAttribute('aria-pressed',String(draft[k]===i))
     b.style.setProperty('--swatch',hex);b.onclick=()=>select(k,i)
     swatches.append(b)
    })
    parts.append(swatches)
   }
  }
 }
 function reset(value){draft=clean(value);turn=0;group(panel.querySelector('[data-hanger][aria-pressed="true"]').dataset.hanger);show()}
 function close(save){
  if(panel.hidden)return
  el.classList.remove('fitting');panel.hidden=true;el.querySelector('.arrival').hidden=false
  closeDraft(save?draft:null)
  $('useSaved').focus({preventScroll:true})
 }
 $('dressBack').onclick=$('dressCancel').onclick=()=>close(false)
 $('dressSave').onclick=()=>close(true)
 $('dressRotate').onclick=()=>{turn+=Math.PI/2;people.setFacing(angle()+turn)}
 $('dressReset').onclick=()=>reset(initial)
 $('dressRecall').onclick=()=>{if(previous)reset(previous)}
 for(const tab of tabs)tab.onclick=()=>group(tab.dataset.hanger)
 return {
  open(){
   const data=openDraft()
   initial=clean(data.current);draft=clean(initial);previous=data.previous;turn=0
   $('dressRecall').hidden=!previous
   el.querySelector('.arrival').hidden=true;panel.hidden=false;el.classList.add('fitting')
   group('clothes');show();tabs[0].focus({preventScroll:true})
  },
  key(e){
   if(panel.hidden)return false
   if(e.key==='Escape'){e.preventDefault();close(false)}
   if(e.key==='Tab'){
    const targets=Array.from(panel.querySelectorAll('button:not([hidden]),select'))
    if(e.shiftKey&&targets[0]===e.target){targets.at(-1).focus();e.preventDefault()}
    if(!e.shiftKey&&targets.at(-1)===e.target){targets[0].focus();e.preventDefault()}
   }
   return true
  }
 }
}

