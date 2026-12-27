// Original wardrobe for students on the Beijing campus. All colours are sRGB.
export const options = {
  frame:['匀称','修长','健壮','小个子'],
  skin:['暖瓷','杏仁','浅麦','小麦','栗棕','深棕'],
  hair:['清爽短发','上梳短发','波波头','马尾','编发','蓬松短发'],
  hat:['无帽','绒球帽','翻边帽','棒球帽','骑行头盔'],
  top:['短袖 T 恤','长袖衬衫','拉链夹克','连帽衫','绗缝羽绒服','翻领棉衣','风衣'],
  color:['朱红','琥珀','松绿','晴蓝','雾白','藏青','藕粉','薰衣草','碳灰','薄荷'],
  pants:['直筒牛仔裤','深蓝长裤','工装裤','灰色运动裤','黑色窄腿裤','运动短裤'],
  shoes:['白色板鞋','棕色皮鞋','蓝白跑鞋','黑色运动鞋'],
  bag:['无背包','双肩书包','帆布双肩包','户外包'],
  accent:['无配饰','圆框眼镜','针织围巾','围巾和眼镜'],
  face:['自然搭配','清俊','方颌','长脸','柔和','圆脸','鹅蛋脸']
}
export const labels={frame:'体型',skin:'肤色',hair:'发型',hat:'帽子',top:'上装',color:'配色',pants:'下装',shoes:'鞋子',bag:'背包',accent:'配饰',face:'脸型'}
export const parts=Object.keys(options)
export const seasons=['spring','summer','autumn','winter']
const tops=[[2,2,3,3,6,0],[0,0,0,1,1,2],[3,3,6,6,2,2],[4,4,4,5,5,6]]
export function rng(s=381){
 let v=(s>>>0)||1
 return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296}
}
export function clean(input={}){
 return Object.fromEntries(parts.map(k=>[k,Math.max(0,Math.min(options[k].length-1,Math.trunc(Number(input[k]))||0))]))
}
export function outfit(seed=1,season='winter',ride=false){
 const random=rng(13981+Math.imul(seed|0,123892351)),pick=a=>a[Math.floor(random()*a.length)],idx=Math.max(0,seasons.indexOf(season))
 const temp=idx===3,cool=idx===2,hot=idx===1
 const hair=pick([0,1,2,3,4,5]),cap=random(),hat=ride?4:temp?[1,1,2,0,2,0][Math.floor(cap*6)]:cap<.85?0:3
 const face=pick(hair>=2&&hair<=4?[4,5,6]:[1,2,3])
 return clean({face,frame:pick([0,1,2,3,0]),skin:pick([0,1,1,2,1,3,2,4,0,5]),hair,hat,top:pick(tops[idx]),color:pick([0,1,2,3,4,5,6,7,8,9,5,4]),pants:hot?pick([0,1,4,5,5,3]):pick([0,1,1,2,3,4]),shoes:pick(temp?[1,1,2,3]:[0,2,0,3]),bag:pick([0,0,1,1,1,2,2,3]),accent:pick(temp?[2,2,0,3,1,0]:cool?[0,0,0,1,2]:[0,1,0,0,0])})
}
export const sample=[
 clean({top:5,hat:1,hair:1,pants:1,skin:1,shoes:1,bag:1}),
 clean({top:4,hat:2,color:1,hair:0,pants:1,skin:2,shoes:3,accent:2,frame:2}),
 clean({top:2,hat:4,color:2,hair:3,pants:2,skin:1,shoes:0,bag:2,frame:1}),
 clean({top:6,color:4,hair:2,pants:0,shoes:1,bag:2,frame:3,accent:1}),
 clean({top:3,color:7,hair:4,pants:4,shoes:2,bag:1,frame:1}),
 clean({top:1,color:3,hair:0,hat:3,skin:3,pants:5,shoes:2,bag:3}),
 clean({top:4,color:6,hair:3,hat:1,pants:3,shoes:0,bag:3,frame:3,accent:3}),
 clean({top:0,color:5,hair:5,pants:2,skin:4,shoes:0,bag:2,frame:2}),
 ...Array.from({length:24},(_,i)=>outfit((i+2)*37,seasons[i%4]))
]
export const palette={skin:['#ffdbbd','#efbc9c','#dfa179','#c98760','#a76a51','#784832'],top:['#d54029','#e29a37','#2b776f','#437aba','#f0e8d6','#253857','#d88e85','#9789c5','#414855','#89c3b6'],hair:['#211f29','#242024','#49342b','#241d23','#3d2924','#282128'],pants:['#436184','#24314b','#7d8060','#929599','#2d2c37','#244573'],shoes:['#eee6d6','#a56035','#254d83','#252735'],bag:['#262833','#1c395e','#bf966b','#3c5547']}

