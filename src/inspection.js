import * as T from 'three'
import {Stream,get} from './stream.js'
import {lighting} from './surfaces.js'
import {updateClock,clockShadow} from './sun.js'
const $=id=>document.getElementById(id)
const opts=new URLSearchParams(location.search),capture=opts.has('capture')
if(capture)document.body.classList.add('capture')
const canvas=$('orbit'),load=$('load'),side=$('sidebar'),rad=Math.PI/180
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi)),wrap=x=>((x%360)+360)%360
const group=id=>+id===2?'library':'B'+('00'+id).slice(-3)
function fail(e){console.error(e);load.hidden=false;load.textContent='加载遇到问题，请刷新重试。 '+(e.message||String(e))}
async function main(){
 const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:capture,logarithmicDepthBuffer:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.065,2050)
 const [desc,places,{mat,depth,u}]=await Promise.all([get('scene.json'),get('places.json'),lighting(new T.Scene(),false,p=>{load.textContent='准备建筑材质　'+Math.round(p*100)+'%'})])
 const options=places.filter(a=>/^\d+$/.test(a.id)&&desc.tiles.some(t=>t.id.split('_')[0]===group(a.id))).sort((a,b)=>+a.id-Number(b.id))
 const shadow=clockShadow(r,scene,u,depth,1)
 const s={ready:false,id:0,angle:0,tilt:12,zoom:1,auto:false,night:false,panX:0,panY:0}
 const mid=new T.Vector3(),d=new T.Vector3(),bb=new T.Box3(),target=mid.clone()
 const anchor=new T.PerspectiveCamera(),items=new Map()
 let stream=null,dirty=true,radius=0,stamp=0,token=0
 const wait=()=>new Promise(f=>requestAnimationFrame(f))
 $('edition').textContent=desc.revision
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  r.setPixelRatio(Math.min(devicePixelRatio||1,2));r.setSize(w,h,false)
  cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true
 }
 resize();new ResizeObserver(resize).observe(canvas)
 function draw(){
   if(!stream)return
   const a=s.angle*rad,v=s.tilt*rad,cv=Math.cos(v),sv=Math.sin(v),sa=Math.sin(a),ca=Math.cos(a)
   // Constant framing throughout a turn. Accommodate the whole bounding box even while the long side rotates.
   const padding=capture?.91:canvas.clientHeight<480?.54:.66
   const f=Math.tan(cam.fov*rad*.5)
   const diagonal=Math.hypot(d.x,d.z)*.5
   const viewW=diagonal*Math.hypot(1/(f*cam.aspect*(capture?.94:.90)),cv)+d.y*.5*Math.abs(sv)
   const viewH=(d.y*.5*cv+diagonal*Math.abs(sv))/(f*padding)+diagonal*cv+d.y*.5*Math.abs(sv)
   radius=Math.max(5,viewW,viewH)*s.zoom
   target.copy(mid)
   cam.position.set(mid.x+radius*sa*cv,mid.y+radius*sv,mid.z+radius*ca*cv)
   cam.lookAt(target)
   cam.translateX(s.panX*radius*f*2);cam.translateY(s.panY*radius*f*2)
   cam.updateMatrixWorld()
   r.render(scene,cam)
   const angle=wrap(Math.round(s.angle))
   $('angle').value=angle
   $('direction').textContent=['南','东南','东','东北','北','西北','西','西南'][Math.round(angle/45)%8]+'　'+String(angle).padStart(3,'0')+'°'
   $('dial').setAttribute('transform','rotate('+s.angle+' 30 30)')
   dirty=false
 }
 function illumination(){
   document.body.classList.toggle('night',s.night)
   $('day').setAttribute('aria-pressed',!s.night);$('night').setAttribute('aria-pressed',s.night)
   updateClock(u,s.night?20.5:13.75)
   if(stream){
     anchor.position.set(mid.x,Math.max(18,Math.hypot(d.x,d.z)*.42),mid.z+1)
     anchor.lookAt(mid.x,0,mid.z);anchor.updateMatrixWorld()
     shadow.redraw(anchor,performance.now(),token,true)
   }
   dirty=true
 }
 function position(a=s.angle,t=s.tilt,z=s.zoom){
   s.angle=wrap(a);s.tilt=clamp(t,-12,82);s.zoom=clamp(z,.077,2.2);dirty=true
   $('level').setAttribute('aria-pressed',s.tilt===0)
   $('roof').setAttribute('aria-pressed',s.tilt===39)
 }
 function play(on){
   s.auto=!!on
   $('play').innerHTML=on?'<span>Ⅱ</span> 暂停环视':'<span>▶</span> 自动环视'
   $('play').setAttribute('aria-label',on?'暂停环视':'自动环视')
 }
 function reset(a=0,t=12){s.panX=s.panY=0;position(a,t,1);play(false)}
 function clear(){
  if(!stream)return
  for(const w of stream.workers)w.terminate()
  for(const job of stream.data)if(job.meshes.length)stream.evict(job)
  stream=null
 }
 async function select(id,angle=0,tilt=12){
  const info=options.find(p=>+p.id===+id)
  if(!info)throw Error('找不到这栋楼')
  const serial=++token
  clear();r.clear()
  s.id=+id;s.ready=false;load.hidden=false;load.textContent='载入'+info.name
  reset(angle,tilt)
  side.classList.remove('open')
  $('serial').textContent='CUGB　 /　B'+String(s.id).padStart(3,'0')
  $('title').textContent=info.name;$('detail').textContent=''
  $('live').href='./?place='+s.id+'&time='+(s.night?'20:30':'14:00')
  for(const [i,btn] of items)btn.setAttribute('aria-current',i===s.id)
  if(!capture){
    const link=new URL(location.href)
    link.searchParams.set('b',s.id);link.searchParams.delete('a')
    history.replaceState(null,'',link)
    items.get(s.id).scrollIntoView({block:'nearest'})
  }
  const tiles=desc.tiles.filter(t=>t.id.split('_')[0]===group(id))
  stream=new Stream({tiles},scene,mat,true);stream.distance=500
  bb.makeEmpty()
  for(const job of stream.data)bb.union(job.bb)
  bb.getSize(d);bb.getCenter(mid)
  const deadline=performance.now()+70000
  cam.position.set(mid.x,mid.y,mid.z+Math.max(9,d.length()));cam.lookAt(mid);cam.updateMatrixWorld()
  while(serial===token){
    stream.refresh(cam,2,true)
    if(stream.errors.length||performance.now()>deadline)throw Error('请检查建筑分块文件')
    if(stream.stable)break
    await wait()
  }
  if(serial!==token)return false
  if(stream.data.some(t=>!t.meshes.length))throw Error('建筑数据不完整')
  for(const j of stream.data)for(const mesh of j.meshes)mesh.visible=true
  s.parts=tiles.length;s.triangles=stream.tri
  $('detail').textContent=tiles.length+' 个分块　·　'+(s.triangles/1e4).toFixed(1)+' 万三角面'
  illumination();draw();load.hidden=true;s.ready=true
  return true
 }
 function seek(a,t=12,z=1){position(a,t,z);draw()}
 for(const p of options){
    const btn=document.createElement('button')
    const n=document.createElement('span');n.textContent='B'+p.id.padStart(3,'0')
    btn.append(n,document.createTextNode(p.name))
    btn.onclick=()=>select(+p.id).catch(fail)
    btn.dataset.q=[n.textContent,p.name,p.q].join(' ').toLowerCase()
    items.set(+p.id,btn);$('items').appendChild(btn)
 }
 function filter(){
   const term=$('search').value.toLowerCase().replace(/\s/g,'')
   let count=0
   for(const btn of items.values()){
     btn.hidden=!btn.dataset.q.replace(/\s/g,'').includes(term)
     count+=btn.hidden?0:1
   }
   $('sum').textContent=count===options.length?count+' 栋':count+' / '+options.length
 }
 $('search').oninput=filter;filter()
 $('search').onkeydown=e=>{if(e.key==='Enter')$('items').querySelector('button:not([hidden])')?.click()}
 $('openList').onclick=()=>side.classList.toggle('open')
 $('angle').oninput=e=>{play(false);position(+e.target.value)}
 $('play').onclick=()=>play(!s.auto)
 $('prev').onclick=()=>{play(false);position(Math.round(s.angle)-1)}
 $('next').onclick=()=>{play(false);position(Math.round(s.angle)+1)}
 $('level').onclick=()=>position(s.angle,0)
 $('roof').onclick=()=>position(s.angle,39)
 $('reset').onclick=()=>reset()
 for(const name of ['day','night'])$(name).onclick=()=>{
   s.night=name==='night';illumination();$('live').href='./?place='+s.id+'&time='+(s.night?'20:30':'14:00')
 }
 const fingers=new Map()
 const spread=()=>{let [a,b]=[...fingers.values()];return a&&b?Math.hypot(b.x-a.x,b.y-a.y):0}
 canvas.onpointerdown=e=>{
   side.classList.remove('open');canvas.setPointerCapture(e.pointerId)
   fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});play(false)
 }
 canvas.onpointermove=e=>{
   const pt=fingers.get(e.pointerId);if(!pt)return
   const dx=e.clientX-pt.x,dy=e.clientY-pt.y,prior=spread()
   pt.x=e.clientX;pt.y=e.clientY
   if(fingers.size>1){const zoom=spread();if(zoom>3&&prior>3)position(s.angle,s.tilt,s.zoom*prior/zoom)}
   else if(e.shiftKey||e.buttons===2){s.panX-=dx/canvas.clientHeight;s.panY+=dy/canvas.clientHeight;dirty=true}
   else position(s.angle-dx*.36,s.tilt+dy*.28)
 }
 canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>fingers.delete(e.pointerId)
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.addEventListener('wheel',e=>{e.preventDefault();position(s.angle,s.tilt,s.zoom*Math.exp(clamp(e.deltaY,-160,160)*.0016))},{passive:false})
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape')side.classList.remove('open')
   if(e.target.tagName==='INPUT'||e.altKey||e.ctrlKey)return
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();$(e.key==='ArrowRight'?'next':'prev').click()}
   if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play(!s.auto)}
   if(e.key==='Home')reset()
 })
 function loop(t){
   if(s.ready&&s.auto)position(s.angle+Math.min(45,t-stamp)*.013)
   if(dirty&&s.ready)draw()
   stamp=t;requestAnimationFrame(loop)
 }
 window.orbitReview={s,select,seek,play,reset,desc,revision:desc.revision,renderer:r,camera:cam,options,get stream(){return stream}}
 s.night=opts.get('light')==='night'
 await select(items.has(+opts.get('b'))?+opts.get('b'):7,+opts.get('a')||0,opts.has('e')?+opts.get('e'):12)
 if(!capture)requestAnimationFrame(loop)
 if(opts.has('auto'))play(true)
}
main().catch(fail)
