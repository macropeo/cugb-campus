import {stories,courses,landmarks,num,courseLength,here,dist,dayName,seasons,skies,clock} from './catalog.js'
import {specimens} from './specimens.js'
import {pictureTime} from './album.js'
import {dailyGoals} from './logbook.js'
const paths={
 book:'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14M5 9h4m-4 4h4m7-4h3',
 gem:'M2 9l5-6h10l5 6-10 12zm0 0h20M12 3 8 9l4 12 4-12-4-6',
 race:'M5 21V4c5 3 8-3 15 0v10c-6-3-11 3-15 0m5-9v5m5-6v5m-9 1c6 2 8-3 14-1',
 camera:'M3 7h4l2-3h6l2 3h4c1 0 1 1 1 2v9c0 1-1 2-2 2H4c-1 0-2-1-2-2V9c0-1 0-2 1-2Zm13 6a4 4 0 1 0-8 0 4 4 0 1 0 8 0Z',
 album:'M3 4h18v16H3zm1 13 5-5 3 3 4-5 5 6M9 9a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0Z',
 pass:'M5 15a9 9 0 1 1 14 0L16 22l-4-3-4 3Zm7-10 1.6 3.3 3.6.5-2.6 2.6.6 3.6-3.2-1.7L8.8 15l.6-3.6-2.6-2.6 3.6-.5Z',
 pin:'M12 22C9 18 4 13 4 9a8 8 0 1 1 16 0c0 4-5 9-8 13zm3-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 forward:'M4 12h16m-7-7 7 7-7 7',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',
 close:'m6 6 12 12M6 18 18 6',done:'m4 12 5 5L20 6',lock:'M5 10h14v11H5zm3 0V7a4 4 0 1 1 8 0v3m-4 4v3',
 exit:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',target:'M2 3 22 11l-8 3-3 8Zm0 0 12 11',
 grid:'M3 3h18v18H3zm6 0v18m6 0v18M3 9h18M3 15h18',
 person:'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm4 14a9 8 0 0 0-18 0',
 chat:'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V18a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2ZM7 11h.3m4.5 0h.3m4.5 0h.3',
 save:'M12 2v13m-6-6 6 6 6-6M3 15v6h18v-6',upload:'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6',
 time:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 2h6m-3 6v5l3 2',
 trash:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-5-5-3 7-7 3 3-7z'
}
export const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>'
export const escape=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
export const button=(key,label,symbol='',cls='')=>'<button class="field-button '+cls+'" data-act="'+key+'">'+(symbol?icon(symbol):'')+label+'</button>'
export const closeBtn='<button class="field-x" aria-label="关闭" title="关闭 Esc" data-act="close">'+icon('close')+'</button>'
export const stars=n=>'<span class="trial-stars" aria-label="'+n+' 星">'+[0,1,2].map(i=>'<i class="'+(i<n?'on':'')+'">★</i>').join('')+'</span>'
const photo=k=>'style="--shot:url(./assets/journal/'+k+'.jpg)"'
const thumb=n=>'./assets/journal/stone'+num(n)+'.webp'
const amount=(a,b)=>'<div class="ink-bar"><i style="width:'+Math.min(100,100*a/b)+'%"></i></div>'
const sections=[['stories','book','故事'],['rocks','gem','标本'],['race','race','竞速'],['album','album','相册'],['passport','pass','足迹']]
export function panel(section,body,status,local=true){
 return '<section class="field-paper"><header class="field-header"><div class="field-brand">'+icon('compass')+'<b>北地手记</b></div>'+
 '<nav aria-label="手记目录">'+sections.map(([id,g,label])=>'<button data-act="tab:'+id+'" aria-current="'+(section===id?'page':'false')+'">'+icon(g)+'<span>'+label+'</span></button>').join('')+'</nav>'+
 '<button class="field-lv" data-act="tab:passport" title="探索足迹">Lv. '+status.level+'</button>'+closeBtn+'</header>'+
 '<div class="field-scroll" tabindex="-1">'+(local?'':'<div class="field-alert">浏览器未能保存进度。本次记录暂存于页面，请及时导出手记。</div>')+body+'</div></section>'
}
const sub=(title,detail,side='')=>'<div class="field-sub"><div><h2>'+title+'</h2><p>'+detail+'</p></div>'+side+'</div>'
const back=(key,title)=>'<button class="field-back" data-act="'+key+'">'+icon('left')+title+'</button>'
export function chapters(b,s){
 const complete=q=>b.chapters[q.id]>=q.steps.length
 const first=stories.find(q=>q.id===b.active)??(s.y>250&&s.x<-280&&!complete(stories[2])?stories[2]:stories.find(q=>!complete(q)))??stories[0]
 const current=first.steps[b.chapters[first.id]]
 const begin=current?(b.chapters[first.id]?'继续故事':'查看故事'):'查看纪念章'
 const list=[...stories.filter(q=>q!==first)]
 const day=dailyGoals(b.daily)
 return '<div class="journey-front"><section class="journey-main" '+photo(first.cover)+'><div>'+
  '<small>'+(current?b.active?'正在进行':'今日推荐':'纪念章已集齐')+'　 /　'+first.type+'</small><h2>'+first.name+'</h2><p>'+first.lead+'</p>'+
  '<button class="field-cream" data-act="story:'+first.id+'">'+begin+icon('forward')+'</button></div></section>'+
  '<aside class="journey-day"><div><h3>今日约定</h3><b>'+day.filter(k=>k.ok).length+' / '+day.length+'</b></div>'+
  day.map(x=>'<p class="'+(x.ok?'checked':'')+'"><i>'+(x.ok?icon('done'):'')+'</i><span>'+x.label+'</span></p>').join('')+
  (day.every(x=>x.ok)?button('sign',b.daily.signed?'今日已盖章':'盖章领取 120 分','pass','primary'):button('tab:passport','查看今日进度','right','link'))+'</aside></div>'+
  sub('校园故事','', '<small>完成 '+stories.filter(complete).length+' / '+stories.length+'</small>')+
  '<div class="journey-list">'+list.map(q=>'<button class="journey-tile" data-act="story:'+q.id+'" '+photo(q.cover)+'><span class="journey-shot"><small>'+q.type+'</small></span>'+
  '<div><b>'+q.name+'</b><small>'+(complete(q)?'已收录　'+q.stamp:'完成 '+b.chapters[q.id]+' / '+q.steps.length)+icon(complete(q)?'done':'right')+'</small></div></button>').join('')+'</div>'
}
export function chapter(b,q,near){
 const i=b.chapters[q.id],step=q.steps[i]
 return back('tab:stories','全部故事')+'<section class="story-open"><div class="story-cover" '+photo(q.cover)+'><div><small>'+q.type+'　/　'+q.steps.length+' 站</small><h2>'+q.name+'</h2><p>'+q.lead+'</p></div></div>'+
 '<div class="story-steps"><h3>'+(step?'故事路线':'已收录 · '+q.stamp)+'</h3><div>'+
 q.steps.map((k,j)=>'<div class="step-item '+(i===j?'current':j<i?'checked':'')+'"><i>'+(j<i?icon('done'):num(j+1))+'</i><div><b>'+k.name+'</b><small>'+(j===i?k.help:k.label)+'</small></div></div>').join('')+'</div>'+
 (step?'<div class="field-actions">'+button('follow:'+q.id,near?'开始互动':step.type==='sport'?'开始比赛':i?'继续追踪':'追踪路线',near?'chat':'target','primary')+
 (!near&&step.type!=='sport'?button('move:'+q.id,'直接前往','pin'):'')+'</div>'+
 (b.active===q.id?button('abandon','暂停追踪，保留进度','','link'):'<small>可随时换故事，已完成的步骤会保留。</small>'):
 '<p>'+q.end+'</p>'+button('tab:passport','查看我的纪念章','pass','primary'))+'</div></section>'
}
export function cabinet(b){
 return sub('摇篮路标本册','在路南展台前按 I，转动三维标本，记录两个观察面。','<strong>'+b.stones.length+' / '+specimens.length+'</strong>')+
 '<div class="rock-list">'+specimens.map(a=>{
 const has=b.stones.includes(a.n)
 return '<button class="stone-tile '+(has?'acquired':'')+'" data-act="specimen:'+a.n+'"><small>'+num(a.n)+'</small>'+icon(has?'done':'pin')+
 '<img src="'+thumb(a.n)+'" alt=""><b>'+a.name+'</b><em>'+(has?'已收录':'前往展台')+'</em></button>'}).join('')+
 '<p class="field-footnote">标本按校内模型展示。14 至 16 号题牌文字待核实，暂用简写或外形描述。</p>'
}
export function specimenPage(item,has,near,inspect){
 const n=item.n,viewer=has||inspect
 return back('tab:rocks','标本册')+'<section class="stone-open"><div class="rock-box">'+
 (viewer?'<div class="rock-turn"><div class="rock-point" hidden></div></div><div class="rock-row">'+
 ['left','up','down','right'].map((k,i)=>'<button aria-label="向'+['左','上','下','右'][i]+'转" data-turn="'+k+'">'+icon(k)+'</button>').join('')+
 '<input class="rock-zoom" type="range" min="72" max="158" value="100" aria-label="标本缩放"></div>':'<img src="'+thumb(n)+'" alt="'+item.name+'">')+
 '</div><div class="rock-details"><small>摇篮路南侧　 /　展台 '+num(n)+'</small><h2>'+item.name+'</h2>'+
 '<p>模型尺寸，单位为米</p><div class="rock-size">'+item.size.map((v,i)=>'<div><span>'+['宽度','进深','高度'][i]+'</span><b>'+v.toFixed(2)+'</b></div>').join('')+'</div>'+
 (viewer?'<div class="rock-instructions"><strong class="rock-stage">'+(inspect?'观察面  1 / 2':'已收录')+'</strong>'+
 '<p class="rock-msg">'+(inspect?'寻找亮点':'拖动模型，查看不同角度。')+'</p>'+(inspect?'<div class="ink-bar"><i class="rock-fill"></i></div>':'')+'</div>'+
 '<p>拖动或按方向键转动，滚轮或滑杆可缩放。'+(inspect?'按提示把亮点移到中央并保持一秒。':'')+'</p>':'<p>这块标本还没收录。到达展台，完成观察后即可随时查看三维模型。</p>')+
 '<div class="field-actions rock-actions">'+(inspect?'':
 (near?button('observe:'+n,'开始观察','gem','primary'):button('locate:'+n,'追踪展台','target','primary')+button('jump:'+n,'直接前往','pin')))+
 (has&&!inspect?button('next:'+n,'下一块','right'):'')+'</div></div></section>'
}
export function trialsList(b){
 return sub('校园计时赛','实地穿过每道拱门，挑战自己的最佳分段。',button('sports','运动会','forward'))+
 '<div class="trial-list">'+courses.map(q=>{
 const r=b.race[q.id]
 return '<button class="trial-tile" data-act="course:'+q.id+'" '+photo(q.image)+'><div><small>'+(q.mode==='ride'?'骑行':'跑步')+'　/　'+courseLength(q)+' 米</small>'+stars(r?.stars||0)+'</div>'+
 '<strong>'+q.name+'</strong><p>'+(r?'最佳 '+r.time.toFixed(2)+' 秒　·　已跑 '+r.runs+' 场':q.pts.length-1+' 个检查点')+icon('right')+'</p></button>'
 }).join('')+'</div>'
}
export function coursePage(b,c){
 const record=b.race[c.id]
 return back('tab:race','计时赛')+'<section class="story-open"><div class="story-cover" '+photo(c.image)+'><div><small>'+(c.mode==='ride'?'骑行':'跑步')+'　/　'+courseLength(c)+' 米</small><h2>'+c.name+'</h2><p>'+c.info+'</p></div></div><div class="story-steps"><h3>目标时间</h3>'+
 c.time.map((t,i)=>'<div class="time-row">'+stars(3-i)+'<strong>'+t+' 秒内</strong></div>').join('')+
 '<p>穿过所有拱门。按住 Shift 或将摇杆推到底加速。按 Esc 暂停比赛，成绩按实际用时记录。</p>'+
 (record?'<p>个人最佳　'+record.time.toFixed(2)+' 秒</p>':'')+button('race:'+c.id,'前往起点并开赛','race','primary')+
 '<small>结束后可回到出发前的位置。</small></div></section>'
}
export function raceLayer(state){
 const {course:c,finish:f,phase,clock,splits}=state,result=phase==='result'
 return '<article class="run-card"><small>'+c.name+'　 /　'+courseLength(c)+' 米</small>'+
 (result?'<div>'+stars(f.stars)+'</div><h2>'+(f.best?'新的个人最佳':'抵达终点')+'</h2>':'<h2>比赛暂停</h2>')+
 '<strong>'+Math.max(0,clock).toFixed(2)+' s</strong>'+
 (result?'<div class="race-splits">'+splits.map((v,i)=>'<span><small>第 '+(i+1)+' 段</small><b>'+(v-(splits[i-1]||0)).toFixed(2)+'</b></span>').join('')+'</div>':'<p>已通过 '+splits.length+' / '+(c.pts.length-1)+' 站</p>')+
 (result?button('retry','再跑一次','race','primary'):button('resume','继续比赛','forward','primary'))+
 '<div class="field-actions">'+button('leave','返回原位','exit')+button(result?'stay':'retry',result?'留在终点':'重新开始',result?'pin':'race')+'</div></article>'
}


export function albumPage(album){
 const rows=album.rows
 return sub('校园相册',album.offline?'本次相片仅暂存于页面，请下载后再离开。':'照片仅保存在本机的当前浏览器中。',button('photo','去拍照','camera','primary'))+
 (!rows.length?'<div class="album-empty" '+photo('postcard')+'><div><h2>第一张明信片</h2><p>按 O 打开取景器，按空格拍下此刻的校园。</p>'+button('photo','打开相机','camera')+'</div></div>':
 '<div class="album-grid">'+rows.map(row=>'<button data-act="picture:'+escape(row.id)+'"><img loading="lazy" src="'+album.thumb(row)+'" alt="校园照片"><b>'+escape(row.place)+'</b><small>'+escape(pictureTime(row))+(row.temporary?' · 临时':'')+'</small></button>').join('')+'</div>')
}
export function printPage(o,url,confirm,fromLens){
 return back('tab:album','相册')+'<div class="photo-print"><img src="'+url+'" alt="'+escape(o.place)+'"><div><small>'+escape(o.day)+'　 /　'+escape(pictureTime(o))+'</small><h3>'+escape(o.place)+'</h3>'+
 '<p>'+o.w+' × '+o.h+'　·　'+escape(o.filter)+(o.temporary?'　·　临时照片，请先下载':'')+'</p></div></div>'+
 '<div class="field-actions photo-actions">'+(confirm?'<b>从本机相册删除这张照片？</b>'+button('forget:'+o.id,'确认删除','','danger')+button('picture:'+o.id,'保留'):
 button('save:'+o.id,'保存原图','save','primary')+button('post:'+o.id,'制成明信片','album')+button('photo','再拍一张','camera')+button('ask:'+o.id,'删除','trash','link'))+'</div>'
}
export function cameraScreen(){
 return '<div class="cam-surface"></div><div class="cam-crop"><i></i><b></b></div>'+
 '<div class="cam-line"></div><div class="cam-options"><button id="filterLabel"></button><button id="ratioLabel"></button>'+
 '<button id="gridLabel" title="取景辅助线" aria-label="取景辅助线">'+icon('grid')+'</button><button id="camSelf" title="自拍或风景" aria-label="自拍或风景">'+icon('person')+'</button><button id="camAlign" title="对准拍摄任务">对准</button>'+
 '<label><input type="range" min="26" max="85" aria-label="视场角" value="58"><span id="lensValue"></span></label></div>'+
 '<div class="cam-bottom"><button data-act="close" title="收起相机 Esc" aria-label="收起相机">'+icon('close')+'</button><button class="cam-shoot" title="拍照 空格" aria-label="拍照"></button><button data-act="tab:album" title="相册" aria-label="相册">'+icon('album')+'</button></div>'
}
export function passport(b,st){
 const today=dailyGoals(b.daily),daily=today.every(k=>k.ok)
 const goals=[['初识北地',st.chapters,1,'book'],['校园百事通',b.routes.length,landmarks.length,'compass'],['路上遇见你',b.met.length,6,'chat'],['标本收藏家',b.stones.length,specimens.length,'gem'],
 ['四季同框',b.seasons.length,4,'camera'],['骑行五公里',Math.floor(b.ride),5000,'race'],['走遍校园',Math.floor(b.walk),3000,'pin'],['全能选手',st.played,6,'pass'],
 ['三条赛道',Object.keys(b.race).length,3,'time'],['故事收集者',st.chapters,stories.length,'book'],['金牌时刻',st.medals,18,'pass'],['三日之约',b.dates.length,3,'race']]
 return '<section class="field-pass"><div class="passport-crest"><img src="./cugb-crest.png" alt="校徽"><div><small>中国地质大学（北京）</small><h2>'+st.title+'　<em>Lv. '+st.level+'</em></h2></div></div>'+
 '<p>'+(st.end?'距离下一级还需 '+(st.end-st.xp)+' 分':'已达最高级')+'<b>'+st.xp+' 探索分</b></p>'+amount(st.progress,1)+
 '<div class="pass-numbers">'+[['步行 km',(b.walk/1000).toFixed(2)],['骑行 km',(b.ride/1000).toFixed(2)],['结识同学',b.met.length],['打卡点',b.routes.length],['已拍照片',b.shots]].map(([l,v])=>'<span><b>'+v+'</b>'+l+'</span>').join('')+'</div></section>'+
 sub('今日约定',dayName()+'　·　每天按本机日期更新',b.daily.signed?'<strong>已盖章</strong>':daily?button('sign','领取 120 分','pass','primary'):'')+
 '<div class="pass-goals">'+today.map(k=>'<span class="'+(k.ok?'checked':'')+'">'+icon(k.ok?'done':'time')+k.label+' '+(!k.ok&&k.progress?k.progress:'')+'</span>').join('')+'</div>'+
 sub('我的纪念章','完成故事即可收集专属纪念章。')+
 '<div class="pass-stamps">'+stories.map(q=>'<button class="'+(b.chapters[q.id]===q.steps.length?'earned':'')+'" data-act="story:'+q.id+'">'+icon(b.chapters[q.id]===q.steps.length?'pass':'lock')+q.stamp+'</button>').join('')+'</div>'+
 sub('探索成就','完成故事、收集标本、首次到访地标和赢得星星都能累积探索分。')+
 '<div class="pass-badges">'+goals.map(([name,value,threshold,key])=>'<div class="'+(value>=threshold?'earned':'')+'">'+icon(key)+'<div><b>'+name+'</b><small>'+Math.min(value,threshold)+' / '+threshold+'</small>'+amount(value,threshold)+'</div></div>').join('')+'</div>'+
 sub('校园足迹','走到这些地点即可记录到访。')+'<div class="pass-stamps">'+landmarks.map(([name],i)=>'<button class="'+(b.routes.includes(name)?'earned':'')+'" data-act="land:'+i+'">'+icon(b.routes.includes(name)?'done':'pin')+name+'</button>').join('')+'</div>'+
 sub('手记备份','可导出任务、标本、足迹与计时成绩。导入只合并进度，照片、运动会和衣柜另存。')+
 '<div class="field-actions">'+button('backup','导出手记','save')+button('restore','合并存档','upload')+'<input id="fieldFile" type="file" accept="application/json,.json" hidden></div>'
}
export function episodeEnd(q){
 return '<section class="field-end"><div class="ink-stamp">'+icon('pass')+'<b>'+q.stamp+'</b></div><small>校园故事　 /　完成</small><h2>'+q.name+'</h2><p>'+q.end+'</p>'+
 button('tab:stories','下一段故事','book','primary')+button('close','回到校园','exit','link')+'</section>'
}

