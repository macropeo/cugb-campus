import {specimens} from './specimens.js'
import {stories,courses,landmarks,dayName,seasons} from './catalog.js'
const key='cugb.journal.1'
const whole=(n,max=99999999)=>Number.isFinite(n)?Math.min(max,Math.max(0,Math.floor(n))):0
const finite=(n,max)=>Number.isFinite(n)?Math.min(max,Math.max(0,n)):0
const unique=(items,allowed)=>[...new Set((Array.isArray(items)?items:[]).filter(i=>allowed.includes(i)))]
const validDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)?d:''
const task=id=>stories.find(q=>q.id===id)
const fresh=day=>({day,meters:0,photo:false,learn:false,talk:false,win:false,signed:false})
function clean(data={}){
 const value=data&&typeof data==='object'?data:{}
 const d=value.daily,day=dayName(),same=d?.day===day
 const flags=Object.fromEntries(['photo','learn','talk','win','signed'].map(k=>[k,same&&!!d[k]]))
 let race={}
 for(const course of courses){
  const rec=value.race?.[course.id]
  if(!rec||!finite(rec.time,86400))continue
  const splits=[]
  for(const t of Array.isArray(rec.splits)?rec.splits.slice(0,course.pts.length-1):[])splits.push(finite(t,86400))
  race[course.id]={time:finite(rec.time,86400),stars:whole(rec.stars,3),splits,runs:whole(rec.runs)}
 }
 const chapters=Object.fromEntries(stories.map(q=>[q.id,whole(value.chapters?.[q.id],q.steps.length)]))
 const active=task(value.active)
 return {version:1,active:active&&chapters[active.id]<active.steps.length?active.id:null,chapters,
  stones:unique(value.stones,specimens.map(v=>v.n)),met:unique(value.met,Array.from({length:1200},(_,i)=>i)),
  routes:unique(value.routes,landmarks.map(v=>v[0])),
  walk:finite(value.walk,1e9),ride:finite(value.ride,1e9),shots:whole(value.shots),
  seasons:unique(value.seasons,Object.keys(seasons)),race,dates:unique(value.dates,Array.isArray(value.dates)?value.dates.filter(validDay):[]).slice(-900),
  daily:{...fresh(day),...flags,meters:same?finite(d.meters,100000):0}}
}
export function journalSave(){
 let value,local=true,dirty=false
 try{value=clean(JSON.parse(localStorage.getItem(key)))}catch{value=clean();local=false}
 function save(){
  dirty=false
  try{localStorage.setItem(key,JSON.stringify(value));local=true}catch{local=false}
  return local
 }
 function touch(){
  if(value.daily.day!==dayName())value.daily=fresh(dayName())
  dirty=true;return value.daily
 }
 const auto=()=>{if(dirty)save()}
 document.addEventListener('visibilitychange',auto)
 addEventListener('pagehide',auto)
 const getStory=()=>task(value.active)
 const current=()=>getStory()?.steps[value.chapters[value.active]]
 function checkStep(hit){
  const item=current()
  if(!item||item.type!==hit.type)return null
  if(item.id&&item.id!==hit.id||item.n&&item.n!==hit.n)return null
  const q=getStory()
  const n=++value.chapters[q.id],finished=n===q.steps.length
  if(finished)value.active=null
  save();return {q,n,finished}
 }
 function update(type,info={}){
  const day=touch()
  if(type==='stone'){
   if(!value.stones.includes(info.n))value.stones.push(info.n)
   day.learn=true
  }
  if(type==='photo'){
   value.shots++
   if(!value.seasons.includes(info.season))value.seasons.push(info.season)
   day.photo=true
  }
  if(type==='talk'){
   if(Number.isInteger(info.person)&&!value.met.includes(info.person))value.met.push(info.person)
   day.talk=true
  }
  if(type==='sport'||type==='race')day.win=true
  const event=info.noProgress?null:checkStep({type,...info})
  save()
  return event
 }
 function accept(id){
  if(id&&(!task(id)||value.chapters[id]>=task(id).steps.length))return
  value.active=id||null;save()
 }
 function mark(name){
  if(!value.routes.includes(name)){
   value.routes.push(name);save();return true
  }
  return false
 }
 function distance(mode,meters){
  if(!['walk','ride'].includes(mode)||!(meters>0)||meters>1.55)return
  value[mode]+=meters;touch().meters+=meters
 }
 function race(course,seconds,splits){
  const old=value.race[course.id],best=!old||seconds<old.time
  const stars=course.time.filter(x=>seconds<=x).length
  value.race[course.id]={...(best?{time:seconds,stars,splits:[...splits]}:old),runs:(old?.runs||0)+1}
  update('race');return {best,old,stars}
 }
 function sign(){
  const d=touch()
  if(d.signed||dailyGoals(d).some(g=>!g.ok))return false
  d.signed=true
  if(!value.dates.includes(d.day))value.dates.push(d.day)
  save();return true
 }
 function importData(raw){
  if(raw?.version!==1||!raw.chapters||!Array.isArray(raw.stones))throw Error('文件不属于本版北地手记')
  const d=clean(raw)
  // Import only valid accomplishments, merging into the current browser's progress.
  for(const q of stories)value.chapters[q.id]=Math.max(d.chapters[q.id],value.chapters[q.id])
  for(const k of ['stones','met','routes','seasons','dates'])value[k]=[...new Set([...value[k],...d[k]])]
  for(const k of ['walk','ride','shots'])value[k]=Math.max(d[k],value[k])
  for(const [k,r]of Object.entries(d.race))if(!value.race[k]||r.time<value.race[k].time)value.race[k]=r
  value=clean(value);save()
 }
 return {save,touch,update,getStory,current,checkStep,accept,mark,distance,race,importData,sign,auto,
  get book(){return value},get local(){return local}}
}
export function dailyGoals(d){
 return [{label:'步行或骑行 300 米',ok:d.meters>=300,progress:Math.min(300,Math.floor(d.meters))+' m'},
  {label:'留下一张校园照片',ok:d.photo},{label:'和一位同学聊聊',ok:d.talk},
  {label:'观察标本或参加比赛',ok:d.learn||d.win}]
}
export function stats(b,sports){
 const chapters=stories.filter(q=>b.chapters[q.id]===q.steps.length).length
 const steps=Object.values(b.chapters).reduce((a,n)=>a+n,0)
 const stars=Object.values(b.race).reduce((a,r)=>a+r.stars,0)
 const medals=Object.values(sports.records||{}).reduce((a,r)=>a+whole(r.stars,3),0)
 const played=Object.values(sports.records||{}).filter(x=>x.games>0).length
 const xp=steps*35+b.stones.length*45+b.routes.length*12+b.seasons.length*30+medals*18+stars*24+Math.min(20,b.met.length)*8+Object.keys(b.race).length*30+b.dates.length*120
 const levels=[['新到同学',0],['校园向导',100],['城市行者',320],['标本记录员',660],['北地探索家',1150],['校园收藏家',1800],['北地见证者',2700],['荣誉领航员',3600]]
 const lv=levels.filter(x=>x[1]<=xp).length-1
 const [title,start]=levels[lv],end=levels[lv+1]?.[1]
 return {chapters,steps,stars,medals,played,xp,level:lv+1,title,end,progress:end?(xp-start)/(end-start):1}
}

