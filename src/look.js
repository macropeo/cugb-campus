// Desktop mouse look. A browser gesture is needed for an unbounded pointer lock.
// A pen or touch continues to use one-finger pan independently of the joystick.
export function installLook({world,s,move}) {
 const hint=document.getElementById('cursorHint')
 const panel=()=>!!document.querySelector('dialog[open]')
 const locked=()=>document.pointerLockElement===world
 let free=matchMedia('(pointer: coarse)').matches, pending=false, fallback=false
 let pressed=null,restore=false,hot=false
 function paint(){
  world.dataset.cursor=free?'free':locked()||fallback?'look':'ready'
  if(hint)hint.textContent=free?'恢复环视':'呼出鼠标'
 }
 function release(){
  free=true;fallback=false;pressed=null
  if(locked())document.exitPointerLock()
  paint()
 }
 function failed(){
  if(!pending)return
  pending=false
  if(!free&&!panel())fallback=true
  paint()
 }
 function lock(){
  if(panel()||s.welcoming||!s.ready||document.hidden)return
  free=false;fallback=false
  if(locked()||pending){paint();return}
  world.focus({preventScroll:true})
  pending=true
  try{
   if(!world.requestPointerLock){failed();return}
   const p=world.requestPointerLock()
   if(p?.catch)p.catch(failed)
  }catch{failed()}
  paint()
 }
 document.addEventListener('pointerlockerror',failed)
 document.addEventListener('pointerlockchange',()=>{
  if(locked()){
   pending=false;fallback=false
   if(free||panel()||document.hidden)release()
  }else if(!pending&&!fallback){
   const manual=!free
   free=true
   if(manual)world.dispatchEvent(new Event('campus-release'))
  }
  paint()
 })
 function openPanel(){
  if(!panel())restore=locked()||pending||fallback
  release()
 }
 function closePanel(){
  if(panel())return
  if(restore&&!document.hidden&&document.hasFocus()){
   if(navigator.userActivation?.isActive)lock()
   else{free=false;paint()}
  }
  restore=false
 }
 addEventListener('blur',()=>{
  hot=false
  if(locked()||pending||fallback)release()
  pressed=null
 })
 addEventListener('keydown',e=>{
  if(!s.ready||s.welcoming||panel()||e.altKey||e.metaKey||e.isComposing)return
  if(e.code==='ControlLeft'||e.code==='ControlRight'){
   if(!e.repeat)hot=true
   return
  }
  hot=false
  if(e.ctrlKey||e.repeat||e.target.closest?.('input,select,[contenteditable]'))return
  if(!free&&!locked()&&!fallback&&/^(Key[WASD]|Arrow)/.test(e.code))lock()
  if(e.code==='Escape'&&fallback)release()
 })
 addEventListener('keyup',e=>{
  if(!hot||e.key!=='Control')return
  hot=false
  if(!s.ready||s.welcoming||panel()||e.altKey||e.metaKey||e.isComposing)return
  if(free)lock();else release()
 })
 addEventListener('pointerdown',()=>{hot=false},true)
 world.addEventListener('pointerdown',e=>{
  if(!s.ready||s.welcoming||panel())return
  if(e.pointerType==='mouse'){
   if(e.button===0&&!locked())lock()
   return
  }
  if(pressed)return
  world.focus({preventScroll:true})
  pressed={x:e.clientX,y:e.clientY,id:e.pointerId}
  world.setPointerCapture(e.pointerId)
 })
 world.addEventListener('pointermove',e=>{
  if(s.welcoming||!pressed||pressed.id!==e.pointerId||panel())return
  move(e.clientX-pressed.x,e.clientY-pressed.y)
  pressed.x=e.clientX;pressed.y=e.clientY
 })
 world.onlostpointercapture=e=>{if(pressed?.id===e.pointerId)pressed=null}
 world.addEventListener('mousemove',e=>{
  if(!s.ready||s.welcoming||free||panel()||document.hidden||e.sourceCapabilities?.firesTouchEvents)return
  // Keep movement working before the first click and in browsers without lock.
  if(locked()||fallback||document.hasFocus())move(e.movementX*(s.sensitivity??1),e.movementY*(s.sensitivity??1))
 })
 paint()
 return {openPanel,closePanel,release,lock}
}
