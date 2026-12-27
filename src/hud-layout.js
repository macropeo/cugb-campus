// The game HUD remains the preview. Only the transparent dialog receives gestures.
export function installHudLayout({nav,notice,settings,clockDetails}){
 const $=id=>document.getElementById(id)
 const layer=document.createElement('dialog')
 layer.id='hudEditor';layer.setAttribute('aria-labelledby','hudEditTitle')
 layer.innerHTML='<div class="hudSafe"></div><div class="hudDragTargets"></div>'+
  '<section class="hudEditBar"><header id="editGrip"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="3" r="1.3"/><circle cx="11" cy="3" r="1.3"/><circle cx="5" cy="8" r="1.3"/><circle cx="11" cy="8" r="1.3"/><circle cx="5" cy="13" r="1.3"/><circle cx="11" cy="13" r="1.3"/></svg><strong id="hudEditTitle">调整界面布局</strong><small id="layoutScope"></small></header>'+
  '<div class="hudChoice"><select id="hudPart" aria-label="选择要调整的控件"></select><button type="button" id="partReset">还原此项</button></div>'+
  '<label class="hudRange" for="partScale">大小<input id="partScale" type="range" min="70" max="160" step="5"><output id="scalePercent" for="partScale"></output></label>'+
  '<label class="hudRange" for="partFade"><span id="fadeTitle">透明度</span><input id="partFade" type="range" min="0" max="90" step="5"><output id="fadePercent" for="partFade"></output></label>'+
  '<div id="layoutTip" aria-live="polite"></div>'+
  '<footer><button type="button" id="layoutReset">恢复默认</button><button type="button" id="layoutCancel">取消</button><button type="button" id="layoutSave">保存</button></footer></section>'
 document.body.append(layer)
 const targets=layer.querySelector('.hudDragTargets'),bar=layer.querySelector('.hudEditBar')
 const guard=layer.querySelector('.hudSafe'),tip=$('layoutTip'),coarse=matchMedia('(pointer:coarse)')
 const groups=[
  ['pad','移动摇杆','#pad'],['jump','跳跃 / 上升','#up'],['aux','车铃 / 下降','#bikeRing,#down'],
  ['map','小地图','.mapDock'],['clock','时间','#clock'],['season','季节','#quickOptions label:first-child'],
  ['weather','天气','#quickOptions label:last-child'],['brand','校名与位置','#brand'],
  ['tools','顶部工具栏','#hud .toolbar'],['hints','按键说明','#hints'],['stats','性能显示','#stats'],
  ['task','手记任务','#fieldTask'],['route','导航指引','#guide']
 ].map(([id,name,sel])=>({id,name,sel,nodes:[]}))
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
 const valid=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>=0&&n<=1)
 const scope=()=> (coarse.matches?'touch':'pc')+(innerWidth>innerHeight?'-wide':'-tall')
 const prefix='beidi.hud.v1.'
 const part=$('hudPart'),size=$('partScale'),fade=$('partFade')
 const tinted=new Set(['season','weather','clock'])
 const appearance=(data,g)=>data[g.id+'Style']||[100,tinted.has(g.id)?50:0]
 const validStyle=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&v[0]>=70&&v[0]<=160&&v[1]>=0&&v[1]<=90
 let selected=null
 function choose(g){
  if(!g||!opened)return
  selected=g;part.value=g.id
  for(const k of groups)k.handle?.setAttribute('aria-pressed',String(k===g))
  const [pct,alpha]=appearance(draft,g)
  size.value=pct;fade.value=alpha
  $('scalePercent').value=pct+'%';$('fadePercent').value=alpha+'%'
  $('fadeTitle').textContent=tinted.has(g.id)?'底色透明度':'透明度'
 }
 part.onchange=()=>{choose(groups.find(k=>k.id===part.value));helper()}
 $('partReset').onclick=()=>{
  if(!selected)return
  delete draft[selected.id];delete draft[selected.id+'Style']
  measure();helper(selected.name+'已还原')
 }
 for(const control of [size,fade]){
  control.oninput=()=>{
   if(!selected)return
   const pct=Number(size.value),alpha=Number(fade.value)
   const def=appearance({},selected)
   if(pct===def[0]&&alpha===def[1])delete draft[selected.id+'Style']
   else draft[selected.id+'Style']=[pct,alpha]
   measure()
   helper('拖动虚线框调整位置，标题栏也可拖动')
  }
  control.onpointerdown=()=>layer.classList.add('adjusting')
  for(const k of ['pointerup','pointercancel','lostpointercapture','blur'])control.addEventListener(k,()=>layer.classList.remove('adjusting'))
 }
 const read=k=>{
  try{
   const raw=JSON.parse(localStorage.getItem(prefix+k)||'{}')
   const data={}
   for(const g of groups){
    const key=g.id+'Style'
    if(valid(raw?.[g.id]))data[g.id]=raw[g.id]
    if(validStyle(raw?.[key]))data[key]=raw[key]
   }
   return data
  }catch{return {}}
 }
 let state=scope(),saved=read(state),draft=null,drag=null,raf=0,opened=false
 const memo=new Map()
 const minGap=7
 function limits(w,h){
  const width=innerWidth,height=innerHeight
  const edge=getComputedStyle(guard)
  const left=parseFloat(edge.paddingLeft)||minGap,top=parseFloat(edge.paddingTop)||minGap
  const maxX=width-(parseFloat(edge.paddingRight)||minGap)-w,maxY=height-(parseFloat(edge.paddingBottom)||minGap)-h
  return {left,top,dx:Math.max(0,maxX-left),dy:Math.max(0,maxY-top)}
 }
 const setShift=(node,x,y)=>{
  const value=Math.abs(x)+Math.abs(y)<.05?'':x.toFixed(2)+'px '+y.toFixed(2)+'px'
  if(node.style.translate!==value)node.style.translate=value
 }
 function shift(g,pos){
  const {box,area,el,handle}=g
  if(!box||!el)return
  const x=pos?area.left+area.dx*pos[0]:box.x,y=pos?area.top+area.dy*pos[1]:box.y
  setShift(el,x-box.x,y-box.y)
  g.rect={x,y,width:box.width,height:box.height}
  if(handle)Object.assign(handle.style,{left:x+'px',top:y+'px',width:box.width+'px',height:box.height+'px'})
 }
 function helper(text){
  tip.textContent=text||'拖动虚线框调整位置，标题栏也可拖动'
 }
 function measure(){
  raf=0
  if(drag)return
  const next=scope()
  if(next!==state){
   if(opened)memo.set(state,draft)
   state=next;saved=read(state)
   if(opened){draft=memo.get(state)||{...saved};helper();bar.style.translate=''}
  }
  if(opened)$('layoutScope').textContent=(coarse.matches?'触屏':'电脑')+(innerWidth>innerHeight?'横屏':'竖屏')
  if(opened){
   const box=bar.getBoundingClientRect()
   if(box.left<0||box.top<0||box.right>innerWidth||box.bottom>innerHeight)bar.style.translate=''
  }
  const data=draft||saved
  for(const g of groups){
   g.nodes=[...document.querySelectorAll(g.sel)]
   g.nodes.forEach(n=>{if(n.style.translate)n.style.translate='';if(n.style.scale)n.style.scale=''})
  }
  for(const g of groups){
   g.el=g.nodes.find(n=>n.offsetWidth&&n.offsetHeight&&(!opened||getComputedStyle(n).visibility!=='hidden'))
   if(!g.el){g.box=g.rect=null;if(g.handle)g.handle.hidden=true;continue}
   g.base=g.el.getBoundingClientRect()
   if(g.handle)g.handle.hidden=false
  }
  const visible=groups.filter(g=>g.el)
  const room=limits(0,0)
  for(const g of visible){
   const [pct,alpha]=appearance(data,g),{el,base}=g
   // Apply scale independently of the CSS transform that centers the toolbar.
   const factor=Math.min(pct/100,room.dx/base.width,room.dy/base.height)
   if(Math.abs(factor-1)>.001)el.style.scale=String(factor)
   if(tinted.has(g.id))el.style.setProperty('--hud-ink',(100-alpha)+'%')
   else el.style.opacity=alpha?String(1-alpha/100):''
   if(g.id==='jump'||g.id==='aux')el.style.setProperty('--hit-pad',Math.min(0,(base.width-44/factor)*.5)+'px')
  }
  for(const g of visible){
   g.box=g.el.getBoundingClientRect()
   g.area=limits(g.box.width,g.box.height)
  }
  // Custom positions have precedence. If the screen shrinks, tuck nearby controls
  // beside them without overwriting coordinates saved on the larger screen.
  const placed=[]
  const priority=g=>data[g.id]?0:data[g.id+'Style']&&appearance(data,g)[0]!==100?1:2
  for(const g of [...visible].sort((a,b)=>priority(a)-priority(b))){
   const {base,box,area}=g
   const preferred=data[g.id]
   const fitX=x=>clamp(x,area.left,area.left+area.dx),fitY=y=>clamp(y,area.top,area.top+area.dy)
   const x=preferred?area.left+area.dx*preferred[0]:fitX(base.x+(base.width-box.width)/2)
   const y=preferred?area.top+area.dy*preferred[1]:fitY(base.y+(base.height-box.height)/2)
   g.rect={x,y,width:box.width,height:box.height}
   const conflict=()=>placed.some(k=>overlaps(g,k))
   if(conflict()){
    const xs=[x],ys=[y]
    for(const {rect:r}of placed){
     xs.push(fitX(r.x+r.width+5),fitX(r.x-box.width-5))
     ys.push(fitY(r.y+r.height+5),fitY(r.y-box.height-5))
    }
    let best=Infinity,bx=x,by=y
    for(const cx of xs)for(const cy of ys){
     const dist=(cx-x)**2+(cy-y)**2
     if(dist>=best)continue
     g.rect.x=cx;g.rect.y=cy
     if(!conflict()){best=dist;bx=cx;by=cy}
    }
    g.rect.x=bx;g.rect.y=by
   }
   shift(g,[(g.rect.x-area.left)/(area.dx||1),(g.rect.y-area.top)/(area.dy||1)])
   placed.push(g)
  }
  if(opened){
   if(part.length!==visible.length||visible.some((g,i)=>part.options[i]?.value!==g.id)){
    part.replaceChildren(...visible.map(g=>new Option(g.name,g.id)))
   }
   choose(visible.includes(selected)?selected:visible[0])
  }
 }
 function refresh(){if(!raf)raf=requestAnimationFrame(measure)}
 const circular=new Set(['map','pad','jump','aux'])
 function overlaps(g,k){
  const a=g.rect,b=k.rect
  const ax=a.x+a.width/2,ay=a.y+a.height/2,bx=b.x+b.width/2,by=b.y+b.height/2
  const dx=Math.abs(ax-bx),dy=Math.abs(ay-by)
  if(circular.has(g.id)&&circular.has(k.id))return Math.hypot(dx,dy)<(a.width+b.width)/2
  if(circular.has(g.id)||circular.has(k.id)){
   const [round,square]=circular.has(g.id)?[a,b]:[b,a]
   return Math.hypot(Math.max(0,dx-square.width/2),Math.max(0,dy-square.height/2))<round.width/2
  }
  return dx<(a.width+b.width)/2-.5&&dy<(a.height+b.height)/2-.5
 }
 function blocked(g){
  return groups.some(k=>k!==g&&k.rect&&overlaps(g,k))
 }
 function put(g,x,y){
  const {left,top,dx,dy}=g.area
  const at=[clamp((x-left)/(dx||1),0,1),clamp((y-top)/(dy||1),0,1)]
  draft[g.id]=at;shift(g,at)
  g.handle.classList.toggle('conflict',blocked(g))
 }
 function finish(abort=false){
  if(!drag)return
  const {g,prior,btn,id,dragged}=drag
  drag=null;layer.classList.remove('dragging')
  btn.classList.remove('dragging','conflict')
  if(btn.hasPointerCapture(id))btn.releasePointerCapture(id)
  if(!g||!dragged){helper();refresh();return}
  if(abort||blocked(g)){
   if(prior)draft[g.id]=prior
   else delete draft[g.id]
   shift(g,prior);helper(abort?'已取消此次移动':'两个控件重叠了，已回到原位')
  }else helper(g.name+'位置已调整')
  refresh()
 }
 function start(e,g){
  if(drag||e.button!==0||!opened)return
  const btn=e.currentTarget
  e.preventDefault();btn.setPointerCapture(e.pointerId)
  const a=(g?g.rect:bar.getBoundingClientRect())
  drag={g,btn,id:e.pointerId,startX:e.clientX,startY:e.clientY,x:a.x,y:a.y,w:a.width,h:a.height,prior:g&&draft[g.id]}
  btn.classList.add('dragging')
  if(g){choose(g);helper(g.name)}
 }
 layer.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const {g,x,y,startX,startY,w,h}=drag
  const nx=x+e.clientX-startX,ny=y+e.clientY-startY
  if(!drag.dragged&&Math.hypot(nx-x,ny-y)<3)return
  drag.dragged=true
  if(g){layer.classList.add('dragging');put(g,nx,ny)}
  else{
   const a=limits(w,h)
   setShift(bar,clamp(nx,a.left,a.left+a.dx)-(innerWidth-w)*.5,clamp(ny,a.top,a.top+a.dy)-(innerHeight-h)*.5)
  }
 })
 layer.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)finish()})
 for(const k of ['pointercancel','lostpointercapture'])layer.addEventListener(k,e=>{if(drag?.id===e.pointerId)finish(true)})
 $('editGrip').onpointerdown=e=>start(e,null)
 function open(){
  if(opened)return
  clockDetails(false);nav.cancel();nav.look.openPanel()
  if($('hud').hidden)$('bringBack').click()
  memo.clear();state=scope();saved=read(state);draft={...saved}
  opened=true
  document.body.classList.add('arranging')
  // Include the alternate button even while on foot.
  if(coarse.matches&&$('bikeRing').hidden&&$('down').hidden)$('bikeRing').classList.add('layoutSample')
  for(const g of groups){
   const h=g.handle=document.createElement('button')
   h.type='button';h.className='hudDragHandle';h.dataset.part=g.id;h.setAttribute('aria-label','移动'+g.name);h.title=g.name
   h.onpointerdown=e=>start(e,g)
   h.onfocus=()=>{choose(g);helper(g.name+' · 可用方向键微调')}
   h.onkeydown=e=>{
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(!dir||!g.rect)return
    e.preventDefault()
    const prev=draft[g.id],delta=e.shiftKey?10:2
    put(g,g.rect.x+delta*dir[0],g.rect.y+delta*dir[1])
    if(blocked(g)){
     if(prev)draft[g.id]=prev;else delete draft[g.id]
     shift(g,prev);h.classList.remove('conflict')
    }
   }
   targets.append(h)
  }
  helper();bar.style.translate='';settings.close();layer.showModal()
  $('layoutSave').focus({preventScroll:true});helper();measure()
 }
 function close(save){
  if(!opened)return
  finish(true);let ok=true
  if(save){
   memo.set(state,draft)
   try{for(const [k,val]of memo)Object.keys(val).length?localStorage.setItem(prefix+k,JSON.stringify(val)):localStorage.removeItem(prefix+k)}
   catch{ok=false}
   saved=draft
  }
  opened=false;draft=null;memo.clear()
  for(const g of groups)g.handle=null
  targets.replaceChildren();part.replaceChildren();selected=null;layer.classList.remove('adjusting')
  $('bikeRing').classList.remove('layoutSample')
  document.body.classList.remove('arranging')
  layer.close();nav.cancel();measure()
  if(save)notice(ok?'界面布局已保存':'当前布局已应用，浏览器未允许保存',1900)
 }
 $('editHudLayout').onclick=open
 $('layoutCancel').onclick=()=>close(false)
 $('layoutSave').onclick=()=>close(true)
 $('layoutReset').onclick=()=>{
  finish(true);draft={};bar.style.translate='';measure()
  helper('当前方向已恢复默认，点保存生效')
 }
 layer.addEventListener('cancel',e=>{e.preventDefault();close(false)})
 layer.addEventListener('close',()=>{
  if(opened)close(false)
  if(!document.querySelector('dialog[open]')){
   $('world').focus({preventScroll:true});nav.look.closePanel()
  }
 })
 window.addEventListener('keydown',e=>{
  if(!opened)return
  if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close(false);return}
  if(e.target.matches('input,select'))return
  if(['Tab','Enter',' ','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.key))return
  if(!e.metaKey&&!e.ctrlKey)e.preventDefault()
  e.stopImmediatePropagation()
 },true)
 layer.addEventListener('keydown',e=>e.stopPropagation())
 const onResize=()=>{finish(true);refresh()}
 window.addEventListener('resize',onResize);coarse.addEventListener?.('change',onResize)
 window.addEventListener('blur',()=>finish(true))
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(true)})
 const observer=new ResizeObserver(refresh)
 for(const g of groups)for(const el of document.querySelectorAll(g.sel))observer.observe(el)
 observer.observe($('hud'))
 refresh()
 return layer
}
