import * as T from 'three'
import {outfit,sample,clean,labels,parts,palette,options,seasons} from './wardrobe.js'
import {human} from './human.js'
import {strideLength} from './motion.js'
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search)
if(q.has('clean'))document.body.classList.add('clean')
const canvas=$('figure'),r=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
r.setPixelRatio(Math.min(2,window.devicePixelRatio))
r.shadowMap.enabled=true
r.shadowMap.type=T.PCFSoftShadowMap
const camera=new T.OrthographicCamera(-1,1,1,-1,.03,55),scene=new T.Scene()
const fill=new T.HemisphereLight(0xe6f2ff,0xf5dcbf,1.88),sun=new T.DirectionalLight(0xffeedc,2.17)
sun.position.set(4,7,4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-4,right:4,top:3,bottom:-3,near:.25,far:22})
sun.shadow.normalBias=.002;sun.shadow.bias=-.00008;sun.shadow.radius=4
const rim=new T.DirectionalLight(0xdcf4ff,2.15);rim.position.set(-2,3,-3)
scene.add(fill,sun,rim)
const shade=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.18,color:0x26424c}))
shade.rotation.x=-Math.PI/2;shade.position.y=-.007;shade.receiveShadow=true;scene.add(shade)
const ctx=document.createElement('canvas').getContext('2d')
ctx.canvas.width=128;ctx.canvas.height=128
const grad=ctx.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'#263a4499');grad.addColorStop(.52,'#30475244');grad.addColorStop(1,'#30475200')
ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
const blob=new T.MeshBasicMaterial({map:new T.CanvasTexture(ctx.canvas),transparent:true,depthWrite:false,opacity:.65})
const oval=new T.PlaneGeometry(1,1)
let number=Math.max(0,Math.min((Number(q.get('n'))|0),sample.length-1)),config={...sample[number]}
try{if(q.has('saved'))config=clean(JSON.parse(localStorage.getItem('cugb.outfit')||JSON.stringify(config)))}catch{}
const locked=new Set(),models=[],shadows=[]
let action=q.get('action')||'walk',group=q.has('group'),zoom=1,az=.5,el=.114
function view(){
 const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
 const size=group?Math.max(2.61,6.61/aspect):Math.max(2.37,(action==='ride'?2.22:1.14)/aspect)
 const height=size/(2*zoom),portrait=!group&&zoom>3.12
 const focus=group?0:T.MathUtils.clamp((1-1/zoom)*1.319,0,1)
 const bodyHeight=models[0]?.height||1
 const centre=action==='stand'?1.594:action==='walk'?1.543:action==='ride'?1.636:1.513
 const goal=T.MathUtils.lerp(.874,centre*bodyHeight,focus)
 const aim=focus*bodyHeight*(action==='ride'?.091:action==='run'?.087:action==='walk'?.024:0)
 $('portrait').setAttribute('aria-pressed',portrait)
 $('portrait').querySelector('span').textContent=portrait?'全身':'近看'
 Object.assign(camera,{left:-height*aspect,right:height*aspect,top:height,bottom:-height})
 camera.position.set(10*Math.sin(az)*Math.cos(el),goal+10*Math.sin(el),aim+10*Math.cos(az)*Math.cos(el))
 camera.lookAt(0,goal,aim);camera.updateProjectionMatrix()
}
function reset(){zoom=1;az=group?0:action==='ride'?1.01:action==='run'?1.18:.45;el=group?.122:.106;view()}
const draw=(cfg,x,yaw,ride=false,z=0)=>{
 const a=human(cfg,ride)
 a.root.position.set(x,0,z);a.root.rotation.y=yaw
 scene.add(a.root);models.push(a)
 const sh=new T.Mesh(oval,blob);sh.rotation.x=-Math.PI/2
 sh.position.set(x,-.003,z);sh.rotation.z=yaw;sh.scale.set(.71,ride?2.32:.96,1)
 scene.add(sh);shadows.push(sh)
}
function build(){
 models.forEach(m=>m.dispose());models.length=0
 shadows.forEach(o=>o.removeFromParent());shadows.length=0
 if(group){
  draw(sample[3],-2.62,.45,false,-.15)
  draw(sample[4],-1.78,-.25,false,.09)
  draw(sample[0],-.92,Math.PI-.33,false,.25)
  draw(sample[1],-.04,.21,false,.11)
  draw(sample[5],.79,-.37,false,-.08)
  draw(sample[2],2.13,-1.12,true,.08)
 }else draw(config,0,0,action==='ride')
 document.querySelectorAll('[data-action]').forEach(b=>b.classList.toggle('on',!group&&b.dataset.action===action))
 $('many').classList.toggle('on',group);$('many').textContent=group?'返回单人':'查看合影'
 $('num').textContent=String(number+1).padStart(2,'0')+' / '+sample.length
 for(const k of parts){
  $('v-'+k).textContent=options[k][config[k]];$('l-'+k).classList.toggle('on',locked.has(k))
  $('l-'+k).setAttribute('aria-pressed',locked.has(k))
 }
 for(const b of $('dyes').children)b.classList.toggle('on',+b.dataset.i===config.color)
 view()
}
function single(){if(group){group=false;reset()}}
function change(k,v){single();config[k]=(v+options[k].length)%options[k].length;build()}
function pick(n){
 single();number=(n+sample.length)%sample.length
 for(const k of parts)if(!locked.has(k))config[k]=sample[number][k]
 build()
}
for(const k of parts){
 const row=document.createElement('div')
 row.className='part'
 row.innerHTML='<span>'+labels[k]+'</span><button aria-label="上一款'+labels[k]+'"><svg class="prev"><use href="#arrow"/></svg></button><button class="val" id="v-'+k+'"></button><button aria-label="下一款'+labels[k]+'"><svg><use href="#arrow"/></svg></button><button class="lock" title="锁定'+labels[k]+'" id="l-'+k+'"><svg><use href="#lock"/></svg></button>'
 $('rows').append(row)
 const b=row.querySelectorAll('button')
 b[0].onclick=()=>change(k,config[k]-1);b[1].onclick=b[2].onclick=()=>change(k,config[k]+1)
 b[3].onclick=()=>{locked.has(k)?locked.delete(k):locked.add(k);b[3].classList.toggle('on',locked.has(k));b[3].setAttribute('aria-pressed',locked.has(k));b[3].title=(locked.has(k)?'解锁':'锁定')+labels[k]}
}
palette.top.forEach((color,i)=>{
 const b=document.createElement('button');b.style.background=color;b.title=options.color[i];b.setAttribute('aria-label',b.title);b.dataset.i=i;b.onclick=()=>change('color',i);$('dyes').append(b)
})
$('next').onclick=()=>pick(number+1);$('prev').onclick=()=>pick(number-1)
$('random').onclick=()=>{
 single()
 const cfg=outfit(Math.floor(Math.random()*65536),seasons[Math.floor(Math.random()*4)],action==='ride')
 for(const k of parts)if(!locked.has(k))config[k]=cfg[k]
 build()
}
$('many').onclick=()=>{group=!group;reset();build()}
$('reset').onclick=reset
function portrait(){
 if(zoom>3.12&&!group){reset();return}
 if(group){group=false;build()}
 az=.226;el=.017;zoom=action==='ride'?4.53:4.86;view()
}
$('portrait').onclick=portrait
canvas.ondblclick=portrait
const save=()=>{try{localStorage.setItem('cugb.outfit',JSON.stringify(config));$('tip').textContent='本机已保存，校园里可以按 V 切换视角'}catch{$('tip').textContent='浏览器未开启本地保存'}}
$('export').onclick=save
$('apply').onclick=()=>{
 save()
 const target=new URL('./',location.href);target.searchParams.set('place',q.get('place')||'2')
 target.searchParams.set('third','1');target.searchParams.set('mode',action==='ride'?'ride':'walk')
 target.searchParams.set('look',parts.map(k=>config[k]).join(''))
 location.href=target.href
}
for(const b of document.querySelectorAll('[data-action]'))b.onclick=()=>{action=b.dataset.action;group=false;reset();build()}
let drag
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,az,el];canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(drag){az=drag[2]-(e.clientX-drag[0])*.008;el=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.006,-.02,1.04);view()}}
canvas.onlostpointercapture=()=>drag=null
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0012),.76,group?2:6.25);view()}
new ResizeObserver(()=>{r.setSize(canvas.clientWidth,canvas.clientHeight,false);view()}).observe(canvas)
reset();build()
if(!group&&q.has('portrait'))portrait()
function frame(ms){
 const t=q.has('still')?(Number(q.get('t'))||.811):ms*.001
 const run=Number(!group&&action==='run')
 const rate=(run?4.07:1.38)/strideLength(run)
 models.forEach((m,i)=>m.pose(t,t*(m.ride?.83:rate/m.height)+i*.362,group||action!=='stand'?1:0,run))
 r.render(scene,camera)
}
r.setAnimationLoop(frame)
window.wardrobe={models,get config(){return config},pick,view,renderer:r,scene,camera,frame}

