import {stories,guides,landmarks,here,dist} from './catalog.js'
import {escape,button,icon} from './layout.js'
import {clearLine} from './paths.js'
const names=['小周','小许','小唐','小陈','小赵','小孟','小杨','小黄','小宋','小吴','小郭','小林','小邓','小程','小谢','小冯','小马','小何','小徐','小苏']
const clues=[
 ['散步','从摇篮路往东走，路南侧的展台能近看，还能转动标本。','rocks'],
 ['课间','图书馆门前两侧各有一座石像。读书会的许墨正在做校园小志，去问问看吧。','reading'],
 ['用餐','教职工餐厅西边有片草地。找红心标志，顾禾经常在旁边选照片。','garden'],
 ['运动','球场边的陈越在等人一起投篮。比完还可以去西操场跑一场。','sports'],
 ['摄影','从中北路抬头看，校门适合做照片里的画框。摄影社的赵言就在那里。','frames'],
 ['迎新','东门里面有位叫林溪的志愿者。你可以找她一起熟悉校园。','arrival']
]
export function social(s,people,walk){
 function nearby(){
  if(!s.crowd||s.mode==='fly'||s.gait.speed>4)return null
  let winner=null,min=99
  for(const r of people.active){
   if(!r.model?.root?.visible||r.ride||r.id===s.controlledNPC)continue
   const dx=r.x-s.x,dy=r.y-s.y,d=Math.hypot(dx,dy),fwd=(Math.sin(s.yaw)*dx+Math.cos(s.yaw)*dy)/(d||1)
   if(d<(r.guide?.28:.58)||d>(r.guide?5.3:3.6)||(!r.guide&&fwd<.48))continue
   if(!clearLine(walk,here(s),[r.x,r.y]))continue
   const v=d-fwd-(r.guide?4:0)
   if(v<min){min=v;winner=r}
  }
  return winner
 }
 function info(r){
  const host=r.guide
  const clue=clues.find(([kind])=>kind===r.task?.kind)||clues[r.seed%clues.length]
  const t=s.hour,wet=s.weather==='rain'||s.weather==='shower'
  const greeting=wet?'雨有点大，记得撑伞。':s.weather==='snow'?'雪落在树梢上了，真好看。':t<5||t>22?'这么晚还在外面呀。':t<10?'早呀！':t<14?'中午好。':t<18?'下午好。':'晚上好。'
  const name=host?.name??names[r.seed%names.length]
  const pair=r.task?.pair?'我和同学':'我'
  const now=r.activity==='看手机'?'我刚停下来回消息。':r.activity==='观察路口'?'我在看有没有车过来。':r.activity==='到达'?'我刚到这儿。':r.goal?pair+'正要去'+r.goal+'。':pair+'在附近走走。'
  return {r,name,role:host?.role??(r.goal?'去'+r.goal:'路过的同学'),intro:greeting+(host?.hello??now),clue:host?.hello??clue[1],q:stories.find(q=>q.id===(host?.story??clue[2]))}
 }
 function conversation(person,mode,save,doing){
  const {r,q,name,role,intro,clue}=person
  const known=save.book.met.includes(r.id)
  let text=intro,controls=''
  if(mode==='route'){
   text='你想去哪里？我帮你在地图上指条路。'
   controls=[3,10,9,5].map(i=>button('land:'+i,landmarks[i][0],'pin')).join('')+button('talkhome','再聊聊','','link')
  }else if(mode==='recommend'){
   text=clue
   controls=button('story:'+q.id,'查看「'+q.name+'」','book','primary')+button('talkhome','再聊聊','','link')
  }else if(doing){
   text=r.guide?.hello??clue
   if(doing.returning)text='照片收到了，谢谢你！东、西两侧的石像都找到了，这张藏书票送给你。'
   controls=button('reply',doing.returning?'收下纪念章':doing.label,'done','primary')+button('close','待会儿再来')
  }else{
   if(known)text='又见面啦！'+(r.guide?clue:nowText(r))
   if(r.guide&&q&&save.book.chapters[q.id]<q.steps.length)controls+=button('story:'+q.id,'听听你的故事','book','primary')
   else controls+=button('recommend','附近有什么好玩的？','chat','primary')
   controls+=button('askway','帮我指路','pin')+button('close','回见')
  }
  return '<div class="dialogue-panel"><div class="dialogue-person">'+icon('chat')+'<b>'+escape(name)+'</b><small>'+escape(role)+'</small></div><p>'+escape(text)+'</p><div class="field-actions">'+controls+'</div></div>'
 }
 const nowText=r=>r.goal?'我今天要去'+r.goal+'，你也顺路吗？':'这条路换个季节走，风景就完全不同了。'
 return {nearby,info,conversation,host:id=>people.hosts.find(r=>r.guide.id===id),fallback:id=>({id:800+guides.findIndex(q=>q.id===id),guide:guides.find(q=>q.id===id)})}
}

