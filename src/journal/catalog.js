import {specimens} from './specimens.js'
export const guides=[
 {id:'east',name:'林溪',role:'迎新志愿者',p:[-34.2,-23.95],yaw:1.15,seed:364,theme:'square',
  hello:'我刚入学时也迷过路。先看冬旭广场，再去图书馆，路上的石头比路牌还好记。',story:'arrival'},
 {id:'north',name:'赵言',role:'校园摄影社',p:[-381,294],yaw:-.6,seed:677,theme:'north',
  hello:'校门的横梁像个取景框。从里面往外拍，刚好能把校训和路过的同学放在一起。',story:'frames'},
 {id:'library',name:'许墨',role:'读书会',p:[-265.35,112],yaw:2.9,seed:293,theme:'library',
  hello:'我们在做一本校园小志，缺一张图书馆主立面的照片。站远一点，两边的树也能入镜。',story:'reading'},
 {id:'ore',name:'唐砾',role:'地质兴趣小组',p:[-335,97.7],yaw:1.45,seed:428,theme:'ore',
  hello:'摇篮路南侧的标本就在身后。试试转动模型，从两个方向看看它们的起伏，找到发亮的观察点。',story:'rocks'},
 {id:'lawn',name:'顾禾',role:'校园编辑部',p:[-552.6,224.3],yaw:1.85,seed:215,theme:'postcard',
  hello:'想把这片草地做成明信片。能帮我拍下红心校名牌，再去西边的小径找一找那尊白色雕像吗？',story:'garden'},
 {id:'court',name:'陈越',role:'球场搭子',p:[-225,87.2],yaw:2.8,seed:1102,theme:'track',
  hello:'投篮和冲刺，你喜欢哪一个？我准备先投一轮，再去西操场跑个六十米。',story:'sports'}
]
const talk=id=>{
 const a=guides.find(x=>x.id===id)
 return {type:'talk',id,p:[a.p[0]+Math.sin(a.yaw)*2.35,a.p[1]+Math.cos(a.yaw)*2.35],name:'和'+a.name+'聊聊',label:a.role,help:'靠近同学，按 I 或点屏幕上的对话按钮。'}
}
const visit=(name,p,label,help)=>({type:'visit',name,p,label,help})
const photo=(name,p,subject,help)=>({type:'photo',name,p,subject,help,label:'对准地标拍照'})
const specimen=n=>{
 const a=specimens.find(o=>o.n===n)
 return {type:'stone',n,p:a.p,name:'观察 '+String(n).padStart(2,'0')+' 号标本',label:a.name,help:'到摇篮路南侧展台，按 I 观察标本。转动到提示角度后保持一秒。'}
}
const match=(id,name,p)=>({type:'sport',id,p,name,label:'完成一局',help:'到场地后按 I，或在手记里直接开始比赛。坚持到结算，无论胜负都算完成。'})
const postcard=photo('拍下红心校名牌',[-549.44,224.59],[-550,232,1.25],'站在教职工餐厅西侧的步道上，朝北取景。')
const library=photo('拍下图书馆',[-257,104],[-257,144,11.8],'在台阶南侧回望图书馆，把玻璃门厅留在正中。')
const rock=visit('找摇篮石',[-393,106.8],'摇篮路与中北路交会处','沿摇篮路往西走，路口西北角有一块刻着红字的大石头。')
const intro=photo('冬旭广场留影',[-46.6,-21.6],[-72,-21.6,6.2],'在雕像东边，面向西。按 I 可帮你把镜头转向雕像。')
export const stories=[
 {id:'arrival',name:'第一张学生照',type:'迎新',cover:'square',lead:'在东门认识林溪，带着相机穿过冬旭广场。',end:'欢迎来到北地。翻到相册，第一张校园照片已经夹在里面。',stamp:'初见北地',steps:[
  talk('east'),intro,visit('走进逸夫楼前花园',[-45.25,60.87],'从东门沿小路向北','穿过草坪间的不规则石板路，到逸夫实验楼前。')]},
 {id:'rocks',name:'石头会说话',type:'地质',cover:'ore',lead:'沿摇篮路向东，找出金、铜和铅锌矿石的不同轮廓。',end:'走过校道就能读到地质故事。还可以在标本册追踪其他展台。',stamp:'寻石人',steps:[
  talk('ore'),specimen(3),specimen(5),specimen(10),specimen(13)]},
 {id:'frames',name:'镜头里的中北路',type:'摄影',cover:'north',lead:'从校门到摇篮石，用一条路上的两张照片讲故事。',end:'校门、树影和路口。熟悉一条路，有时只要多回一次头。',stamp:'街角取景',steps:[
  talk('north'),photo('留住校门上的八个字',[-384.56,302.4],[-384.56,324,4.6],'从校内向北拍，把校门横梁放在画面中。'),
  visit('途经校史馆',[-384.56,155],'中北路东侧','沿中北路继续向南。'),photo('记录摇篮石',[-389,105.3],[-395.1,110.7,1.83],'从交叉口向西北看，找到石上的红字。')]},
 {id:'reading',name:'借一本校园',type:'寻访',cover:'library',lead:'帮读书会补齐图书馆的封面，再去寻找两座石像。',end:'小志的封面有着落了。你也认识了图书馆前的一对老朋友。',stamp:'藏书票',steps:[
  talk('library'),library,visit('探访东侧石像',[-238.73,114.6],'图书馆前东侧','朝着图书馆，沿石阶向右走。'),
  visit('探访西侧石像',[-279.37,114.6],'图书馆前西侧','从台阶前面穿过，到另一侧的小广场。'),talk('library')]},
 {id:'garden',name:'寄往银杏小径',type:'生活',cover:'postcard',lead:'替校园编辑部跑一趟，在北区草坪留下两张明信片。',end:'春天、秋天或雪天，这条小径都值得再拍一张。',stamp:'银杏来信',steps:[
  talk('lawn'),postcard,photo('小径旁的地质人',[-574.46,229],[-578.38,235.62,1.35],'站在白色雕像东南侧，向西北看。'),visit('抵达夏日广场',[-534,149],'生活区中心','沿步道去夏日广场，把照片收进相册。')]},
 {id:'sports',name:'球场边的约定',type:'运动',cover:'track',lead:'和陈越约一场投篮，再去西操场冲刺。',end:'从篮球场到跑道，今天的两场挑战都已经计入运动会纪录。',stamp:'一起上场',steps:[
  talk('court'),match('basket','完成定点投篮',[-226,79]),match('sprint','跑完 60 米',[-334,15])]},
 {id:'cross',name:'从西门到东门',type:'远行',cover:'lane',lead:'从会议中心出发，串起校园两端的花园、标本和地标。',end:'你把熟悉的地标连成了一条路。下一次，试试骑行计时。',stamp:'穿越校园',steps:[
  visit('国际会议中心前',[-609,151],'西区出发','先到会议中心东侧，再往东走。'),visit('穿过磊园',[-472.4,94.13],'体育馆东侧','去找入口附近的小径。'),rock,
  specimen(4),library,specimen(9),specimen(16),intro,visit('走到东门',[-26,-21.48],'校门内侧','沿广场中轴线向东出发。')]}
]
export const courses=[
 {id:'sprint',name:'中北路冲刺',mode:'walk',image:'race',info:'从中北门内出发，沿中北路一路向南。',time:[48,56,85],pts:[[-384.56,291],[-384.56,248],[-384.56,191],[-384.56,145],[-384.56,104]]},
 {id:'shade',name:'林荫骑行',mode:'ride',image:'lane',info:'由东向西直穿摇篮路，沿路经过图书馆和摇篮石。',time:[48,57,82],pts:[[-130,101.75],[-191,101.75],[-257,101.75],[-321,101.75],[-384.56,101.75],[-462.87,101.75],[-493.5,101.75]]},
 {id:'turn',name:'折向图书馆',mode:'ride',image:'sun',info:'南下中北路，在摇篮石左转。最后一段注意收车。',time:[41,53,86],pts:[[-384.56,291],[-384.56,227],[-384.56,160],[-384.56,101.75],[-321,101.75],[-258,101.75]]},
 {id:'relay',name:'北地折返跑',mode:'walk',image:'night',info:'从图书馆门前出发，在路口转向北方，再沿原路折返。',time:[100,128,188],pts:[[-267,101.75],[-328,101.75],[-384.56,101.75],[-384.56,178],[-384.56,101.75],[-327,101.75],[-267,101.75]]}
]
export const landmarks=[
 ['东门',-23,-21.54],['冬旭广场',-51,-27],['逸夫实验楼',-69,63],['图书馆',-258,109],['摇篮石',-395,109],['磊园',-472,87],['中北门',-384.56,310],['校史馆',-383,156],['夏日广场',-534,149],['银杏小径',-574,229],['西操场',-291,-58],['东操场',-163,-76],['攀岩墙',-296,-98],['北区草坪',-549.44,224.6],['综合科研楼',-218,247],['淼园',-102,209],['教五楼',-78,-4],['地大体育馆',-477,60],['摇篮路矿石带',-218,96.7],['国际会议中心',-609,151]
]
export const seasons={spring:'春',summer:'夏',autumn:'秋',winter:'冬'}
export const skies={clear:'晴朗',clouds:'多云',overcast:'阴天',mist:'薄雾',rain:'降雨',shower:'阵雨',snow:'降雪'}
export const dayName=()=>{const t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}
export const clock=h=>String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor(h*60)%60).padStart(2,'0')
export const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
export const here=s=>[s.x,s.y]
export const courseLength=c=>Math.round(c.pts.slice(1).reduce((v,p,i)=>v+dist(c.pts[i],p),0))
export const num=n=>String(n).padStart(2,'0')
export function closestLandmark(s){
 let best=null,near=Infinity
 for(const [name,x,y]of landmarks){
  const d=Math.hypot(x-s.x,y-s.y)
  if(d<near){best=name;near=d}
 }
 return near<28?best:null
}

