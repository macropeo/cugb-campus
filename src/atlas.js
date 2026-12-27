import {stops,fields} from './arrivals.js'
import {wayfinder,trail} from './journal/paths.js?v=1'
import {clamp} from './sun.js'
export function mapPanel({places,s,go,movePoint,walk,notice}){
 const $=id=>document.getElementById(id)
 const dialog=$('atlas'),mini=$('radar'),m=mini.getContext('2d'),el=$('largeMap'),c=el.getContext('2d')
 const small=new Image(),big=new Image(),town=new Image(),overview=new Image()
 const handheld=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1
 // Only decode the 23 and 28 megapixel plan views while a visible zoom level uses them.
 function prepareCampus(){
  if(!big.src)big.src='./assets/atlas-Z.webp'
 }
 if(handheld)dialog.addEventListener('close',()=>{
  big.removeAttribute('src');town.removeAttribute('src')
  el.width=el.height=1
 })
 const districtPins=[{"id":"blcu","name":"北京语言大学南门","xy":[-383.64,357.87],"cat":7,"q":"北语 北语南门 成府路 089 BLCU 周边 校外","p":[-384.19,330.94,2.18],"t":[-383.64,357.88,4.85],"district":true,"fly":true},{"id":"road-east","name":"学院路","xy":[34,157],"cat":7,"q":"东门 主路 辅路 东侧 周边 校外","p":[63.0,-61.0,9.58],"t":[25.0,55.0,4.03],"district":true,"fly":true},{"id":"road-chengfu","name":"成府路","xy":[-473,333],"cat":7,"q":"中北门 北侧 周边 校外","p":[-514.0,319.0,34.0],"t":[-332.0,336.0,0.6],"district":true,"fly":true},{"id":"road-south2","name":"地大南路","xy":[-517,-145],"cat":7,"q":"南侧 周边 校外","p":[-466.0,-94.0,78.0],"t":[-570.0,-145.0,3.0],"district":true,"fly":true},{"id":"road-west-ext","name":"摇篮路西段","xy":[-780,104],"cat":7,"q":"西侧 109 西门 国际会议中心 周边 校外","p":[-691.0,70.0,46.0],"t":[-798.0,104.0,1.0],"district":true,"fly":true},{"id":"road-westpark","name":"展春园西路","xy":[-1054,118],"cat":7,"q":"西侧 周边 校外","p":[-993.0,19.0,66.0],"t":[-1053.0,176.0,2.0],"district":true,"fly":true},{"id":"road-north4","name":"北四环中路","xy":[-443,-381],"cat":7,"q":"四环路 周边 校外","p":[-345.0,-287.0,78.0],"t":[-506.0,-393.0,3.0],"district":true,"fly":true},{"id":"road-bridge","name":"学院桥","xy":[37,-378],"cat":7,"q":"四环 立交 学院路 周边 校外","p":[106.0,-513.0,85.0],"t":[-3.0,-358.0,4.8],"district":true,"fly":true},{"id":"road-zhixin","name":"志新路","xy":[328,348],"cat":7,"q":"北门外 周边 校外","p":[94,293,72],"t":[243,345,1],"district":true,"fly":true},{"id":"road-west4","name":"北四环西路","xy":[-1118,-398],"cat":7,"q":"四环路 周边 校外","p":[-1197.0,-469.0,68.0],"t":[-1057.0,-396.0,4.0],"district":true,"fly":true},{"id":"road-wangzhuang","name":"王庄路","xy":[-1067,551],"cat":7,"q":"西北 周边 校外","p":[-1002,304,85],"t":[-1074,421,1],"district":true,"fly":true},{"id":"bus-0","name":"成府路口南站","xy":[16.69,45.3],"cat":7,"q":"学院路 公交 站台 候车亭 周边 校外","p":[26.49,41.3,2.59],"t":[16.69,45.3,1.5],"district":true,"fly":true},{"id":"bus-4","name":"中国地质大学站","xy":[-202.91,322.79],"cat":7,"q":"成府路 公交 站台 候车亭 周边 校外","p":[-198.91,332.59,2.59],"t":[-202.91,322.79,1.5],"district":true,"fly":true},{"id":"bus-6","name":"北京语言大学站","xy":[-631.8,321.52],"cat":7,"q":"成府路 公交 站台 候车亭 周边 校外","p":[-627.8,331.32,2.59],"t":[-631.8,321.52,1.5],"district":true,"fly":true},{"id":"west-site","name":"西区危改地块","xy":[-915,224],"cat":7,"q":"西区 住宅 工地 周边 校外","p":[-726,64,79],"t":[-893,199,5],"district":true,"fly":true},{"id":"city-run-north","name":"北侧街区","xy":[-518,578],"cat":7,"q":"建筑 远景 周边 校外","p":[-413,391,142],"t":[-502,574,4],"district":true,"fly":true},{"id":"city-run-east","name":"东侧街区","xy":[305,6],"cat":7,"q":"建筑 远景 周边 校外","p":[12,142,92],"t":[169,39,3],"district":true,"fly":true},{"id":"road-south-east","name":"东南街区","xy":[334,-535],"cat":7,"q":"建筑 远景 周边 校外","p":[280.0,-477.0,109.0],"t":[68.0,-312.0,2.0],"district":true,"fly":true}]
 const inside=(u,v)=>u>=-704&&u<=16&&v>=-165&&v<=333
 const bounds=(u,v)=>u>=-1313&&u<=631&&v>=-683&&v<=878
 function prepareTown(detail=false){
  if(!overview.src)overview.src='./assets/district-Z-sm.jpg'
  if(detail&&!town.src)town.src='./assets/district-Z.webp'
 }
 small.src='./assets/atlas-Z-sm.jpg'
 const cats=['教学科研','校务服务','宿舍','餐饮','运动','景观','交通','航拍']
 const colors=['#004E98','#40567a','#884530','#885008','#006581','#316345','#163153','#254c75']
 const priority=['2','1','5','36','east','north','west','SX','4','3','24','MY','rock','WT','ET','zhongbei','yaolan','qiuzhen']
 // Extra survey points appear only for a search. The original camera records
 // are shared with story and capture modes, so never replace those objects.
 const walkStart=p=>stops[p.id]?{...p,...stops[p.id]}:p
 const pins=places.filter(p=>!p.fly).sort((a,b)=>rank(a)-rank(b))
 function rank(p){const n=priority.indexOf(p.id);return n<0?40+(+p.id||70):n}
 let W=0,H=0,z=1,base=1,x=-344,y=84,hitboxes=[],point=null,goal=null
 const mapX=a=>W/2+(a-x)*z,mapY=b=>H/2+(y-b)*z
 const geo=(px,py)=>[x+(px-W/2)/z,y-(py-H/2)/z]
 const toScreen=(a,b)=>[mapX(a),mapY(b)]
 let owner='',title='',marks=[]
 const guide=$('guide')
 const finder=wayfinder(s,walk,()=>{if(dialog.open)draw();else if(goal)radar()})
 function track(p,name='',tag=''){
  goal=p?.slice(0,2)??null;owner=goal?tag:'';title=goal?name:''
  finder.set(goal)
  guide.hidden=$('clearGoal').hidden=!goal
  if(goal)radar()
  if(dialog.open)draw()
 }
 function clear(silent=false){
  if(!goal)return
  track(null);show(null);draw()
  if(silent!==true)notice('已取消目标',1400)
 }
 function showTrail(ctx,project,mini){
  if(!goal)return
  if(s.mode!=='fly')trail(ctx,finder.path,project,mini)
  if(!marks.length||owner!=='race')return
  for(let i=marks.length-1;i>0;i--){
   const [x,y]=project(...marks[i])
   dot(ctx,x,y,mini?7:4)
  }
 }
 function arrow(ctx,x,y,yaw,r){
  ctx.save();ctx.translate(x,y);ctx.rotate(yaw)
  ctx.fillStyle='rgba(58,168,255,.34)';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r*4,-2.14,-1);ctx.fill()
  ctx.beginPath();ctx.moveTo(0,-r*1.33);ctx.lineTo(r*.85,r);ctx.lineTo(0,r*.62);ctx.lineTo(-r*.85,r);ctx.closePath()
  ctx.shadowBlur=7;ctx.shadowColor='#0b2a2b';ctx.lineJoin='round';ctx.lineWidth=r*.28;ctx.strokeStyle='#fff';ctx.fillStyle='#0062ce';ctx.stroke();ctx.fill();ctx.restore()
 }
 function dot(ctx,X,Y,r=8){
  ctx.fillStyle='#e86328';ctx.beginPath();ctx.arc(X,Y,r,0,2*Math.PI);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=r*.33;ctx.stroke()
 }
 function radar(){
  let scale=s.mode==='fly'?clamp(330/(s.z*1.3),.53,2.56):3.65
  const k=mini.width/2,a=k-s.x*scale,b=k+s.y*scale
  m.fillStyle='#364f68';m.fillRect(0,0,k*2,k*2)
  if(!inside(s.x-k/scale,s.y-k/scale)||!inside(s.x+k/scale,s.y+k/scale)){
   prepareTown()
   if(overview.naturalWidth)m.drawImage(overview,a-1324*scale,b-889*scale,1966*scale,1583*scale)
  }
  if(small.naturalWidth)m.drawImage(small,a-704*scale,b-333*scale,720*scale,498*scale)
  m.fillStyle='rgba(5,35,62,.095)';m.fillRect(0,0,k*2,k*2)
  if(goal){
   const route=finder.update(),d=Math.hypot(goal[0]-s.x,goal[1]-s.y),r=Math.min(scale,160/Math.max(d,.01))
   showTrail(m,(x,y)=>[a+x*scale,b-y*scale],true)
   if(!route)return
   const dx=route.towards[0]-s.x,dy=route.towards[1]-s.y
   const theta=Math.atan2(dx,dy)-s.yaw
   if(d*scale<161||!route.line.length)dot(m,k+r*(goal[0]-s.x),k-r*(goal[1]-s.y),13)
   const arrowKey=['↑','↗','→','↘','↓','↙','←','↖'][((Math.round(theta*4/Math.PI)%8)+8)%8]
   const label=route.type==='bearing'?'直线 ':route.type==='entrance'?'至附近 ':route.type==='search'?'规划中 ':''
   const cancel=matchMedia('(pointer:coarse)').matches?'×':title?'×  X':'取消目标 X'
   const titleLine=title&&window.innerWidth<680&&title.length>7?title.slice(0,6)+'…':title
   const str=arrowKey+'  '+(titleLine?titleLine+'  ·  ':'')+label+Math.round(route.meters)+' m　'+cancel
   if(guide.textContent!==str)guide.textContent=str
   if(d<1.7&&owner!=='race'){
    if(!owner)notice('已到达'+(title||'目标')+'附近',1600)
    track(null)
   }else if(!owner&&route.type==='entrance'&&route.meters<1.8){
    notice('已到可通行的最近位置',1800);track(null)
   }
  }
  arrow(m,k,k,s.yaw,22)
 }
 $('guide').onclick=$('clearGoal').onclick=clear
 function fit(){x=-341;y=97.5;z=base;show(null);draw()}
 function size(){
  if(!dialog.open)return
  const r=el.getBoundingClientRect(),d=Math.min(2,devicePixelRatio)
  W=r.width;H=r.height;el.width=Math.round(W*d);el.height=Math.round(H*d);c.setTransform(d,0,0,d,0,0)
  const old=base
  base=Math.min(W/1966,H/1583)
  if(!(base>0)){base=old;return}
  z=clamp(z*base/old,base,Math.max(25,base*32));draw()
 }
 function draw(){
  if(!dialog.open||!W)return
  if(z>=2.4)prepareCampus()
  const img=big.naturalWidth&&z>=2.4?big:small
  x=clamp(x,-1324,642);y=clamp(y,-694,889)
  c.fillStyle='#e5edf6';c.fillRect(0,0,W,H)
  prepareTown(z>.9)
  const imgTown=town.naturalWidth&&z>.9?town:overview
  if(imgTown.naturalWidth)c.drawImage(imgTown,mapX(-1324),mapY(889),1966*z,1583*z)
  if(img.naturalWidth&&z>=1.24)c.drawImage(img,mapX(-704),mapY(333),720*z,498*z)
  showTrail(c,toScreen,false)
  hitboxes=[]
  const pending=[],rect=el.getBoundingClientRect()
  const occupied=['mapTools','mapTip','target','mapSearch','mapRights','clearGoal'].map(id=>$(id).getBoundingClientRect()).filter(r=>r.width&&r.height)
    .map(r=>[r.left-rect.left,r.top-rect.top,r.right-rect.left,r.bottom-rect.top])
  occupied.push([10,H-52,144,H-16])
  if(goal){const [gx,gy]=toScreen(...goal);occupied.push([gx-9,gy-9,gx+9,gy+9])}
  const intersects=(x0,y0,x1,y1,r)=>x0<r[2]+3&&x1>r[0]-3&&y0<r[3]+3&&y1>r[1]-3
  c.font='600 '+(z>2.1?14:12)+'px "Microsoft YaHei",sans-serif'
  c.textBaseline='middle';c.textAlign='center'
  const q=$('query').value.trim().toLowerCase()
  const pointAt=toScreen(s.x,s.y)
  function label(p,retry){
   const [px,py]=toScreen(...p.xy)
   const width=Math.ceil(c.measureText(p.name).width)+14,h=z>2?24:22
   const moves=retry?[[0,-h-6],[0,h+6],[width*.55+9,0],[-width*.55-9,0]]:[[0,0]]
   if(q&&retry)moves.push([0,-2*h-9],[0,2*h+9],[width*.62,h+6],[-width*.62,-h-6])
   for(const [dx,dy] of moves){
    const cx=Math.round(px+dx),cy=Math.round(py+dy)
    const a=Math.floor(cx-width/2),b=cy-h/2
    if(a+width<0||b+h<0||a>W||b>H)continue
    if(a<1||b<1||a+width>W||b+h>H)continue
    if(Math.abs(pointAt[0]-cx)<width*.5+10&&Math.abs(pointAt[1]-cy)<h*.5+10)continue
    if(occupied.some(r=>intersects(a,b,a+width,b+h,r))||hitboxes.some(r=>intersects(a,b,a+width,b+h,r)))continue
    hitboxes.push([a,b,a+width,b+h,p])
    if((dx||dy)&&!hitboxes.some(r=>r[4]!==p&&intersects(Math.min(px,cx),Math.min(py,cy),Math.max(px,cx),Math.max(py,cy),r))){
     c.beginPath();c.moveTo(px,py);c.lineTo(cx,cy);c.lineWidth=2;c.strokeStyle='white';c.stroke()
     c.beginPath();c.arc(px,py,3,0,Math.PI*2);c.fillStyle=colors[p.cat];c.fill();c.lineWidth=1;c.stroke()
    }
    c.beginPath();c.roundRect(a,b,width,h,5);c.shadowBlur=4;c.shadowColor='#09234068';c.shadowOffsetY=1
    c.fillStyle=colors[p.cat];c.fill();c.shadowBlur=0;c.shadowOffsetY=0;c.lineWidth=1;c.strokeStyle='#fff';c.stroke()
    c.fillStyle='#fff';c.fillText(p.name,cx,cy+.5)
    return true
   }
   return false
  }
  // Reserve every direct label first. Only displaced ones need a leader.
  const layer=q?results(q):[...districtPins,...(z>base*1.52?pins:places.filter(p=>p.id==='home'))]
  for(const p of layer){
   if(!label(p,false))pending.push(p)
  }
  for(const p of pending)label(p,true)
  if(goal)dot(c,...toScreen(...goal));if(point)dot(c,...toScreen(...point))
  arrow(c,mapX(s.x),mapY(s.y),s.yaw,10)
  const length=[1,2,5,10,20,50,100,200].filter(i=>i*z<115).pop()||1
  c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(18,H-28);c.lineTo(18,H-22);c.lineTo(18+length*z,H-22);c.lineTo(18+length*z,H-28);c.stroke()
  c.strokeStyle='#20353a';c.lineWidth=2;c.stroke()
  c.textAlign='left';c.lineWidth=3;c.strokeStyle='#fff';c.strokeText(length+' m',20,H-36);c.fillStyle='#20353a';c.fillText(length+' m',20,H-36)
 }
 function show(p){
  point=p;$('target').hidden=!point;$('mapTip').hidden=!!point
  if(point){
   const [u,v]=point
   const ok=(walk.value(u,v)&32768)===0
   $('walkPoint').hidden=!ok&&!inside(u,v)
  }
  if(point)$('targetLabel').textContent='距当前位置 '+Math.round(Math.hypot(s.x-p[0],s.y-p[1]))+' m'
 }
 function zoom(f,a=W/2,b=H/2){
  const pt=geo(a,b);z=clamp(z*f,base,Math.max(25,base*24))
  x=pt[0]-(a-W/2)/z;y=pt[1]+(b-H/2)/z;draw()
 }
 function fold(t){
  return String(t||'').normalize('NFKC').toLowerCase().replace(/[\s_·—–\-❤️❤]/gu,'')
 }
 function results(q){
  const word=fold(q)
  if(!word)return []
  const code=/^(?:全景|站点|第|#)?(\d{1,3})站?$/.exec(word)
  if(code&&(code[1].length===3||code[1]!==word)){
   return fields.filter(p=>p.station===code[1].padStart(3,'0'))
  }
  function score(p){
   const name=fold(p.name)
   if(name===word)return 0
   const nick=(p.q||'').split(/\s+/)
   if(nick.some(x=>fold(x)===word))return 1
   if(name.startsWith(word))return 2
   if(name.includes(word))return 3
   if(fold(p.q).includes(word))return 4
   if(String(+p.id)===p.id&&('b'+p.id.padStart(3,'0'))===word)return 1
   if(cats[p.cat]?.includes(word))return 5
   return -1
  }
  return [...places,...fields,...districtPins].map(p=>[p,score(p)])
    .filter(([,rank])=>rank!==-1).sort((a,b)=>a[1]-b[1]).map(([p])=>p)
 }
 function jump(p){
  dialog.close();show(null);track(null);go(walkStart(p))
 }
 function guideTo(p){
  const [gx,gy]=walkStart(p).p
  if(Math.hypot(s.x-gx,s.y-gy)<1.7){
   notice('已在'+p.name+'附近',1700)
   dialog.close();show(null);track(null);return
  }
  dialog.close();show(null);track([gx,gy],p.name)
  notice(s.mode==='fly'?'已标记，切换到步行或骑行可看路线':'跟随蓝线前往，点击目标条取消',2100)
 }
 function list(){
  const q=$('query').value.trim().toLowerCase(),hits=$('hits')
  hits.replaceChildren()
  const items=results(q)
  for(const p of items){
   const row=document.createElement('div');row.className='map-result'
   const button=document.createElement('button')
   button.type='button';button.className='spot';button.dataset.place=p.id
   button.title='前往'+p.name;button.setAttribute('aria-label',button.title)
   const label=document.createElement('span');label.textContent=p.name
   const note=document.createElement('small')
   const dest=walkStart(p)
   note.textContent=p.fly?'航拍':Math.round(Math.hypot(s.x-dest.p[0],s.y-dest.p[1]))+' m'
   if(p.station){
    const code=document.createElement('b');code.textContent=p.station
    button.append(code)
   }
   button.append(label,note);button.style.setProperty('--c',colors[p.cat]);button.onclick=()=>jump(p);row.append(button)
   if(!p.fly){
    const route=document.createElement('button');route.type='button'
    route.className='route-to';route.textContent='导航';route.dataset.route=p.id
    route.title='导航到'+p.name;route.setAttribute('aria-label',route.title)
    route.onclick=()=>guideTo(p);row.append(route)
   }
   hits.append(row)
  }
  $('placeCount').textContent=items.length+' 处'
  $('mapResults').hidden=!q
  if(q&&!items.length)hits.textContent='没找到此地点，可试试楼名或三位站号'
  hits.scrollTop=0;draw()
 }
 function open(){
  if(dialog.open)return
  $('query').value='';$('mapResults').hidden=true;$('hits').replaceChildren()
  pointers.clear();show(null)
  prepareTown();dialog.showModal();size();fit()
  if(goal&&(owner||title)){
   const dx=Math.abs(goal[0]-s.x),dy=Math.abs(goal[1]-s.y)
   x=(goal[0]+s.x)/2;y=(goal[1]+s.y)/2
   z=clamp(Math.min(W/(dx+128),H/(dy+128)),base,5);draw()
  }
  if(!handheld)prepareCampus()
  el.focus({preventScroll:true})
 }
 $('query').oninput=()=>{
  const v=$('query').value.trim().toLowerCase()
  const found=results(v)
  show(null)
  if(found.length){
   // Keep a clear map area alongside the results. A portrait phone uses the area below them.
   const portrait=W<580&&H>=W
   const shift=portrait?0:Math.min(W*.24,($('mapSearch').offsetWidth+8)*.5)
   const down=portrait?Math.min(H*.20,(50+Math.min(found.length*45+28,H*.33+26))*.50):0
   const px=found.map(p=>p.xy[0]),py=found.map(p=>p.xy[1])
   const xl=Math.min(...px),xr=Math.max(...px),yb=Math.min(...py),yt=Math.max(...py)
   const w=Math.max(60,W-2*shift-132),h=Math.max(60,H-down*2-112)
   z=found.length===1?clamp(5.6,base,8):clamp(Math.min(w/(xr-xl+18),h/(yt-yb+9)),base,7.2)
   x=(xl+xr)*.5-shift/z;y=(yb+yt)*.5+down/z
  }else if(!v)fit()
  list()
 }
 $('query').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&e.keyCode!==229)$('hits').querySelector('.spot')?.click()}
 $('plusMap').onclick=()=>zoom(1.58);$('minusMap').onclick=()=>zoom(.63)
 $('fitMap').onclick=()=>{$('query').value='';list();fit()}
 $('locateMap').onclick=()=>{$('query').value='';list();x=s.x;y=s.y;z=Math.max(z,5);draw()}
 $('clearPoint').onclick=()=>{show(null);draw()}
 $('flyPoint').onclick=()=>{dialog.close();movePoint(...point,true)}
 $('walkPoint').onclick=()=>{dialog.close();movePoint(...point,false)}
 $('markPoint').onclick=()=>{if(!point)return;track(point);show(null);if(!goal)return;dialog.close();notice('已设为目标，可在地图中取消') }
 const pointers=new Map()
 let start,dragged=false,prevLen=0
 const mouse=e=>{const r=el.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 const len=()=>{let [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 el.onpointerdown=e=>{
  if(!$("mapResults").hidden){$("mapResults").hidden=true;draw()}
  el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,mouse(e))
  if(pointers.size===1){start=mouse(e);dragged=false}
  else if(pointers.size===2){prevLen=len();dragged=true}
 }
 el.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return
  const [a,b]=mouse(e),prev=pointers.get(e.pointerId);pointers.set(e.pointerId,[a,b])
  if(pointers.size>1){
   const k=len(),[u,v]=pointers.values()
   zoom(k/Math.max(1,prevLen),(u[0]+v[0])/2,(u[1]+v[1])/2);prevLen=k;return
  }
  if(!dragged&&Math.hypot(a-start[0],b-start[1])<4)return
  dragged=true;x-=(a-prev[0])/z;y+=(b-prev[1])/z;draw()
 }
 el.onlostpointercapture=e=>pointers.delete(e.pointerId)
 el.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(dragged)return
  const [a,b]=mouse(e),hit=hitboxes.find(q=>a>=q[0]&&a<=q[2]&&b>=q[1]&&b<=q[3])
  if(hit)return jump(hit[4])
  const p=geo(a,b)
  if(!bounds(...p))return
  show(p);draw()
 }
 el.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?.8:1.25,...mouse(e))},{passive:false})
 new ResizeObserver(size).observe(el)
 big.onload=small.onload=town.onload=overview.onload=draw
 function streetName(){
  if(s.x>-8&&s.x<68&&s.y<-309&&s.y>-430)return '学院桥附近'
  if(s.y>321&&s.y<350&&s.x>-1100&&s.x<635){
   if(Math.abs(s.x+217)<26)return '中国地质大学站附近'
   if(Math.abs(s.x+630)<25||Math.abs(s.x+692)<25)return '北京语言大学站附近'
   return s.x>62?'志新路附近':'成府路附近'
  }
  if(s.x>1&&s.x<68&&s.y>-340&&s.y<878)return s.y>33&&s.y<83?'成府路口南站附近':'学院路附近'
  if(s.y>-160&&s.y<-136&&s.x>-683&&s.x<3)return '地大南路附近'
  if(s.y>88&&s.y<117&&s.x<-674&&s.x>-1058)return '摇篮路西段附近'
  if(s.x<-1035&&s.x>-1072&&s.y>-340&&s.y<332)return '展春园西路附近'
  if(s.y>-419&&s.y<-327)return s.x<-975?'北四环西路附近':'北四环中路附近'
  return !inside(s.x,s.y)?'校园周边':''
 }
 return {open,radar,streetName,clear,fit,draw,track,get destinationName(){return title},get owner(){return owner},get path(){return finder.path},get planning(){return finder.pending},mark(list){marks=list||[]},get destination(){return goal?.slice()??null}}
}

