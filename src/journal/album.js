import {seasons,skies,clock,dayName,closestLandmark,dist,here} from './catalog.js'
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const ratioValues=[0,1.5,1,.75]
const masks=['none','saturate(.78) contrast(1.09) sepia(.23) brightness(1.07)','saturate(.88) contrast(1.05) hue-rotate(8deg) brightness(1.08)','grayscale(1) contrast(1.16)']
const $=id=>document.getElementById(id)
export const pictureTime=o=>[seasons[o.season]+'季',skies[o.weather],clock(o.hour)].filter(Boolean).join(' · ')
export function albumStore(){
 // Metadata and full photographs are separate. Opening the album never decodes all originals.
 let database,offline=false,ready=false
 const urls=new Map(),mem=new Map(),rows=[]
 function db(){
  if(!database)database=new Promise((resolve,reject)=>{
   const req=indexedDB.open('cugb.field.album',1)
   req.onupgradeneeded=()=>{
    for(const table of ['cards','pictures'])req.result.createObjectStore(table,{keyPath:'id'})
   }
   req.onsuccess=()=>resolve(req.result)
   req.onerror=req.onblocked=()=>reject(req.error||Error('相册正在使用'))
  })
  return database
 }
 async function run(stores,mode,doIt){
  const base=await db()
  return new Promise((accept,reject)=>{
   const tx=base.transaction(stores,mode)
   const r=doIt(tx)
   tx.oncomplete=()=>accept(r?.result)
   tx.onabort=tx.onerror=()=>reject(tx.error||Error('当前无法写入相册'))
  })
 }
 async function init(){
  try{const result=await run(['cards'],'readonly',tx=>tx.objectStore('cards').getAll())
   rows.push(...result.filter(r=>typeof r?.id==='string'&&/^[a-z0-9-]{1,40}$/.test(r.id)&&r.thumb instanceof Blob));rows.sort((a,b)=>b.time-a.time)
  }catch{offline=true}
  ready=true
 }
 const loaded=init()
 async function put(item,img){
  await loaded
  let local=false
  if(!offline)try{
   await run(['cards','pictures'],'readwrite',tx=>{
    tx.objectStore('cards').put(item);tx.objectStore('pictures').put({id:item.id,img})
   });local=true
  }catch{}
  if(!local){item.temporary=true;mem.set(item.id,img)}
  rows.unshift(item);return local
 }
 async function full(id){
  if(mem.has(id))return mem.get(id)
  const result=await run(['pictures'],'readonly',tx=>tx.objectStore('pictures').get(id))
  if(!result?.img)throw Error('本机相册中未找到这张照片')
  return result.img
 }
 async function remove(id){
  const i=rows.findIndex(r=>r.id===id)
  if(i<0)return
  if(!mem.delete(id))await run(['cards','pictures'],'readwrite',tx=>{
   tx.objectStore('cards').delete(id);tx.objectStore('pictures').delete(id)
  })
  if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}
  rows.splice(i,1)
 }
 function thumb(item){
  if(!urls.has(item.id))urls.set(item.id,URL.createObjectURL(item.thumb))
  return urls.get(item.id)
 }
 return {rows,thumb,full,remove,put,loaded,get offline(){return offline},get ready(){return ready}}
}
export function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.download=name;a.href=url;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
const toBlob=(el,q)=>new Promise((ok,bad)=>el.toBlob(b=>b?ok(b):bad(Error('照片编码失败')),'image/jpeg',q))
export function lens(core,album,container,options){
 const {s,cam,world,nav,people,refresh,sound,stream}=core
 let filter=0,ratio=0,shoot=false,busy=false,drag=null,frame,grid=true,active=true,flashTime=0
 const {step,icon,stored,fail}=options
 const pose={yaw:s.yaw,pitch:s.pitch,follow:s.followDistance,fov:cam.fov,third:s.third,heading:people.heading}
 const frameOpen=step?.type==='photo'&&s.mode!=='fly'&&dist(step.p,here(s))<=13
 const labels=['原片','暖调','清透','黑白']
 const pad=container.querySelector('.cam-surface')
 const ctrl=container.querySelector('.cam-options'),msg=container.querySelector('.cam-line')
 const shutter=container.querySelector('.cam-shoot'),fov=ctrl.querySelector('input')
 const gap=container.querySelector('.cam-crop')
 function resize(){
  const w=world.clientWidth,h=world.clientHeight
  const a=ratioValues[ratio]||w/h
  const fw=Math.min(w,h*a),fh=fw/a
  frame=[(w-fw)/2,(h-fh)/2,fw,fh]
  Object.assign(gap.style,{left:frame[0]+'px',top:frame[1]+'px',width:fw+'px',height:fh+'px'})
  gap.classList.toggle('grid',grid)
 }
 function paint(){
  cam.updateProjectionMatrix();nav.sync();refresh()
  world.style.filter=masks[filter]
  fov.value=String(Math.round(cam.fov));$('lensValue').textContent=Math.round(cam.fov)+'°'
  $('filterLabel').textContent=labels[filter]
  $('ratioLabel').textContent=['全屏','3∶2','1∶1','3∶4'][ratio]
  $('gridLabel').setAttribute('aria-pressed',String(grid))
  $('camSelf').hidden=s.mode==='fly'
  $('camSelf').setAttribute('aria-pressed',String(s.third))
  resize()
 }
 function align(){
  if(!frameOpen)return
  const [x,y,z]=step.subject
  s.third=false;s.yaw=Math.atan2(x-s.x,y-s.y);s.pitch=Math.atan2(z-s.z,Math.hypot(x-s.x,y-s.y))
  cam.fov=step.name.includes('雕像')?51:54
  people.resetHero();paint()
 }
 function qualifies(){
  if(!frameOpen)return false
  const [x,y,z]=step.subject
  const u=cam.position.clone().set(x,z,-y).project(cam)
  return u.z>=-1&&u.z<1&&Math.abs(u.x)<.71*frame[2]/world.clientWidth&&Math.abs(u.y)<.72*frame[3]/world.clientHeight
 }
 function update(){
  if(!active)return
  const valid=qualifies()
  const str=busy?'正在保存照片…':!stream.stable?'正在载入景物…':frameOpen?(valid?'已对准 · '+step.name:'把目标放进画面中央'):pictureTime(s)+'　'+(closestLandmark(s)||$('where').textContent)
  if(msg.textContent!==str)msg.textContent=str
  msg.classList.toggle('on',valid)
 }
 function expose(){
  if(!active||busy)return
  if(!stream.stable&&stream.progress<.96){msg.textContent='等待模型载入';return}
  shoot=busy=true;shutter.disabled=true
  refresh()
 }
 async function afterRender(){
  if(!shoot||!active)return
  shoot=false
  const hit=qualifies(),c=document.createElement('canvas'),small=document.createElement('canvas')
  const [x,y,w,h]=frame,kx=world.width/world.clientWidth,ky=world.height/world.clientHeight
  const scale=Math.min(kx,ky,2560/Math.max(w,h))
  c.width=Math.round(w*scale);c.height=Math.round(h*scale)
  try{
   // Copy in the same animation frame, after the game's contact and lighting passes.
   const ctx=c.getContext('2d',{alpha:false})
   ctx.filter=masks[filter];ctx.drawImage(world,x*kx,y*ky,w*kx,h*ky,0,0,c.width,c.height)
   small.width=Math.min(392,c.width);small.height=Math.round(c.height*small.width/c.width)
   small.getContext('2d').drawImage(c,0,0,small.width,small.height)
   sound.sport('tick');container.classList.add('exposing')
   flashTime=setTimeout(()=>container.classList.remove('exposing'),195)
   const time=Date.now(),id=time.toString(36)+'-'+Math.random().toString(36).slice(2,9)
   const item={time,id,day:dayName(),hour:s.hour,season:s.season,weather:s.weather,filter:labels[filter],
    w:c.width,h:c.height,p:[s.x,s.y],place:hit?step.name:closestLandmark(s)||$('where').textContent||'校园漫游'}
   const [img,thumb]=await Promise.all([toBlob(c,.96),toBlob(small,.84)])
   item.thumb=thumb
   const saved=await album.put(item,img)
   busy=false;shutter.disabled=false
   stored(item,hit,saved)
  }catch{busy=false;shutter.disabled=false;fail('照片未能保存，请重新取景')}
 }
 function angle(dx,dy){
  const k=cam.fov*Math.PI/180/window.innerHeight
  s.yaw-=dx*k;s.pitch=clamp(s.pitch+dy*k,-1.28,s.third?.4:1.36);nav.sync();refresh()
 }
 pad.onpointerdown=e=>{if(drag)return;e.preventDefault();pad.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]}
 pad.onpointermove=e=>{if(drag&&e.pointerId===drag[0]){angle(e.clientX-drag[1],e.clientY-drag[2]);drag=[e.pointerId,e.clientX,e.clientY]}}
 pad.onlostpointercapture=()=>drag=null
 pad.onwheel=e=>{e.preventDefault();cam.fov=clamp(cam.fov+Math.sign(e.deltaY)*3,26,85);paint()}
 fov.oninput=e=>{cam.fov=+e.target.value;paint()}
 shutter.onclick=expose
 $('filterLabel').onclick=()=>{filter=(filter+1)%masks.length;paint()}
 $('ratioLabel').onclick=()=>{ratio=(ratio+1)%ratioValues.length;paint()}
 $('gridLabel').onclick=()=>{grid=!grid;paint()}
 $('camAlign').hidden=!frameOpen;$('camAlign').onclick=align
 $('camSelf').onclick=()=>{
  s.third=!s.third
  s.yaw=pose.heading+(s.third?Math.PI:0);s.pitch=s.third?-.114:.002
  s.followDistance=2.46
  people.resetHero();people.setFacing(pose.heading);paint()
 }
 addEventListener('resize',resize)
 if(frameOpen)align()
 else paint()
 update()
 return {update,afterRender,expose,qualifies,align,angle,get busy(){return busy},dispose(){
  active=false;clearTimeout(flashTime);removeEventListener('resize',resize)
  world.style.filter=''
  s.third=pose.third;s.yaw=pose.yaw;s.pitch=pose.pitch;s.followDistance=pose.follow;cam.fov=pose.fov
  cam.updateProjectionMatrix();nav.sync();people.resetHero();people.setFacing(pose.heading);refresh()
 }}
}

export async function exportCard({o,img},message){
 try{
  const image=await createImageBitmap(img)
  const canvas=document.createElement('canvas'),p=canvas.getContext('2d'),w=canvas.width=1640,h=Math.round(Math.min(1900,1536*image.height/image.width))
  canvas.height=h+228
  p.fillStyle='#f8f5ec';p.fillRect(0,0,w,canvas.height)
  const scale=Math.min(1536/image.width,h/image.height)
  p.drawImage(image,(w-image.width*scale)/2,48,image.width*scale,image.height*scale)
  image.close()
  p.font='bold 46px Microsoft YaHei, sans-serif';p.fillStyle='#143552';p.fillText(o.place,55,h+127,845)
  p.font='29px Microsoft YaHei, sans-serif';p.fillStyle='#46627b';p.fillText(o.day+'   /   '+pictureTime(o),56,h+178)
  p.textAlign='right';p.fillStyle='#114472';p.font='bold 38px Microsoft YaHei, sans-serif';p.fillText('中国地质大学（北京）',1590,h+132)
  p.font='22px Arial';p.fillText('CHINA UNIVERSITY OF GEOSCIENCES, BEIJING',1570,h+177)
  canvas.toBlob(blob=>blob?download(blob,'北地明信片_'+o.id+'.jpg'):message('无法生成明信片'),'image/jpeg',.96)
 }catch{message('当前浏览器无法制卡，请保存原图')}
}
