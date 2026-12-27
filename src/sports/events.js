import {climb} from './climb.js'
import {basket} from './basket.js'
import {penalty} from './penalty.js'
import {rally} from './rally.js'
import {sprint} from './sprint.js'
import hoops from './hoops.js'

export const events={
 climb:{name:'攀岩挑战',place:'西操场 · 攀岩墙',theme:'#ffbd66',setup:climb,
  info:'跟随亮起的抓点，交替发力。连续抓对更省体力，体力不足时可以休整。',goal:'登顶 13 米岩壁',labels:['左手','休整','右手'],
  path:'M4 22l5-7 4 2 2 5M9 15l1-6 5-1 2-5M11 9l-4-1-2-4M17 22h4V2h-2M15 17h5M8 4a1.7 1.7 0 1 0 3.4 0A1.7 1.7 0 1 0 8 4'},
 basket:{name:'定点投篮',place:'篮球场 · 五点投篮',theme:'#ff965e',setup:basket,
  info:'左右调整准星到篮筐中央。按住投篮蓄力，指针到达绿色区时松手。最后两球各计三分。',goal:'五个投篮点，满分 12 分',labels:['左移','投篮','右移'],
  path:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M5 5l14 14M5 19 19 5M10 2a11 11 0 0 1-8 8M14 22a11 11 0 0 1 8-8'},
 penalty:{name:'点球对决',place:'西操场 · 足球场',theme:'#91edac',setup:penalty,
  info:'左右瞄准空当。按住射门可以提高球速和高度，松手起脚。门将会预判你惯用的方向。',goal:'五球挑战守门员',labels:['左移','射门','右移'],
  path:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 7l5 4-2 5H9l-2-5zM12 7V3M7 11 3 9M17 11l4-2M9 16l-3 4M15 16l3 4'},
 sprint:{name:'60 米短跑',place:'西操场 · 直道',theme:'#ffb490',setup:sprint,
  info:'听到哨声后左右交替踏步，保持均匀节奏。抢跑会延迟起步，重复同一只脚会减速。',goal:'和四名同学同场竞速',labels:['左脚',null,'右脚'],
  path:'M16 4a1.8 1.8 0 1 1 3.6 0a1.8 1.8 0 0 1-3.6 0M4 10l4-4 6 2 3 4 5-1M14 8l-5 6 6 2 2 6M10 14l-4 5H2M1 13h4'},
 tennis:{name:'网球单打',place:'南侧网球场',theme:'#c7ee70',setup:rally,
  info:'自动跑位。左右控制回球落点，按挥拍发球。等对方的球弹地，在绿色区再次挥拍。',goal:'先得 5 分获胜',labels:['左线','挥拍','右线'],
  path:'M11 5c-3 3-3 6-1 8s6 2 9-1 4-7 2-9-7-1-10 2M9 10l-3 7 7-3M7 16l-5 6M5 7a2 2 0 1 1 0-4 2 2 0 1 1 0 4M13 6l4 4M17 5l-5 6'},
 badminton:{name:'羽球交锋',place:'南侧羽毛球场',theme:'#73e0cd',setup:rally,
  info:'自动跑位。左右选择落点，按挥拍发球。羽球不能落地，靠近时精准击回可以打出扣杀。',goal:'先得 5 分获胜',labels:['左线','挥拍','右线'],
  path:'M4 13 9 2l4 3 4-1 2 4 3 3-11 9M4 13l7 7C5 26-2 19 4 13zM6 15l7-10M9 18l10-10M5 11l8 8'}
}
export const cup='M6 3h12v5c0 4-2 7-6 7s-6-3-6-7zM6 5H2c0 5 2 7 6 7M18 5h4c0 5-2 7-6 7M12 15v6m-5 0h10'
export const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
export function nearby(s){
 if(s.mode==='fly')return null
 const x=s.x,y=s.y
 const match=hoops.map(p=>[Math.hypot(p[0]-x,p[1]-y),p]).sort((a,b)=>a[0]-b[0])[0]
 if(match[0]<14)return ['basket',match[1]]
 if(x>=-322&&x<-284&&y>=-139&&y<-98)return ['climb']
 if(x>=-346&&x<-327&&y>-78&&y<32)return ['sprint']
 if(x>=-327&&x<-258&&y>-84&&y<31)return ['penalty']
 if(x>=-244&&x<-193&&y>=-139&&y<-91)return ['tennis']
 if(x>=-240&&x<-212&&y>=-88&&y<-7)return ['badminton']
 return null
}
