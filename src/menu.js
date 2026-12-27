const $=id=>document.getElementById(id)
export function setupMenu(s,nav,world,map){
 const menu=$('settings'),tabs=Array.from($('menuTabs').querySelectorAll('[role=tab]'))
 const speed=$('sensitivity'),key='cugb.mouseSpeed'
 function updateSpeed(value,store=false){
  const n=Number(value)
  const pct=Number.isFinite(n)&&n>=10&&n<=300?Math.round(n/5)*5:100
  s.sensitivity=pct/100
  speed.value=pct
  $('sensitivityValue').textContent=pct+'%'
  speed.setAttribute('aria-valuetext',pct+'%')
  if(store)try{localStorage.setItem(key,String(pct))}catch{}
 }
 try{updateSpeed(localStorage.getItem(key))}catch{updateSpeed(100)}
 speed.oninput=()=>updateSpeed(speed.value,true)
 $('resetSensitivity').onclick=()=>updateSpeed(100,true)
 addEventListener('storage',e=>{if(e.key===key)updateSpeed(e.newValue)})
 function tab(btn){
  for(const t of tabs){
   const active=t===btn
   t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1
   $(t.getAttribute('aria-controls')).hidden=!active
  }
  $('menuTitle').textContent=btn.textContent.trim()
  $('menuPages').scrollTop=0
 }
 tabs.forEach((t,i)=>{
  t.onclick=()=>tab(t)
  t.onkeydown=e=>{
   const dir={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key]
   if(!dir)return
   e.preventDefault()
   const next=tabs[(i+dir+tabs.length)%tabs.length]
   tab(next);next.focus()
  }
 })
 tab(tabs[0])
 let opened=0
 function show(){
  if(!s.ready||menu.open||document.querySelector('dialog[open]')||s.welcoming||document.hidden)return
  opened=performance.now()
  nav.look.openPanel();nav.cancel()
  $('menuLocation').textContent=$('where').textContent||'中国地质大学（北京）'
  $('menuTime').textContent=$('digits').textContent
  menu.showModal()
  $(tabs.find(q=>q.tabIndex===0).getAttribute('aria-controls')).scrollTop=0
 }
 $('options').onclick=show
 $('menuMap').onclick=()=>{menu.close();map.open()}
 $('menuView').onclick=()=>$('fullscreen').click()
 // A native pointer-lock release may deliver only pointerlockchange, or both
 // pointerlockchange and Escape. Do not immediately close a freshly opened menu.
 menu.addEventListener('cancel',e=>{
  if(performance.now()-opened<180)e.preventDefault()
 })
 world.addEventListener('campus-release',()=>{
  if(s.fieldRace){world.dispatchEvent(new Event('campus-race-pause'));return}
  requestAnimationFrame(()=>{if(document.hasFocus()&&!document.hidden)show()})
 })
 addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.repeat||s.welcoming||!s.ready)return
  if($('atlas').open||s.fieldRace||document.getElementById('journal')?.open)return
  e.preventDefault()
  if(menu.open){if(performance.now()-opened>180)menu.close()}
  else show()
 })
 return show
}
