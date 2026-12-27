import * as T from 'three'
import {Tailor,tone,V,TAU} from './mesh.js'
import {clean,palette} from './wardrobe.js'
import {bicycle} from './vehicle.js'
import {textile,threadMaterial} from './fabric.js'
import {straps,cargo as pockets,cuff} from './fitting.js'
import {tailored} from './clothes.js'
import {drape} from './garment.js'
import {naturalFace,naturalHand,hairStyle,fittedShoes} from './features.js'
import {animate} from './motion.js'
import {helmet} from './equipment.js'
const navy='#192437',ivory='#fff3d9',ink='#23212b',dark='#202331',rubber='#232934',brass='#d7ab65'
const sides=[-1,1]
function rig(g,ride){
 g.joint('Root',0,0,0).joint('Hips',0,.905,0,'Root').joint('Spine',0,1.075,0,'Hips')
  .joint('Chest',0,1.325,0,'Spine').joint('Head',0,1.51,0,'Chest')
 if(!g.lod)g.joint('Lids',0,1.51,0,'Head').joint('Focus',0,1.51,0,'Head').joint('Smile',0,1.51,0,'Head')
 for(const s of sides){
  const h=s<0?'R':'L'
  g.joint(h+'Arm',s*.19,1.391,0,'Chest')
   .joint(h+'Elbow',s*.19,1.1,0,h+'Arm')
   .joint(h+'Hand',s*.19,.841,0,h+'Elbow')
   .joint(h+'Thigh',s*.092,.905,0,'Hips')
   .joint(h+'Knee',s*.092,.485,0,h+'Thigh')
   .joint(h+'Ankle',s*.092,.085,0,h+'Knee')
  if(!ride&&!g.lod)g.joint(h+'Grip',s*.187,.765,0,h+'Hand').joint(h+'Tips',s*.177,.726,0,h+'Grip')
 }
 if(ride){
  g.joint('WheelB',0,.332,-.49,'Root').joint('WheelF',0,.332,.575,'Root')
   .joint('Crank',0,.303,0,'Root').joint('PedalL',.103,.303,.16,'Crank').joint('PedalR',-.103,.303,-.16,'Crank')
 }
}
function face(g,x,skin,hair){
 const b='Head',hat=x.hat,l=g.lod
 naturalFace(g,x,skin,hair)
 hairStyle(g,x,hair)
 if(!hat)return
 const start=g.p.length
 g.region('headwear')
 const nr=l?g.n:32
 const wool=hat===1?ivory:hat===2?navy:hat===4?'#f2e9d2':palette.top[x.color]
 if(hat<=2){
  g.loft(b,wool,[[1.615,.101,.113,0,-.004],[1.683,.105,.119,0,-.004],[1.744,.082,.089,0,-.004],[1.778,.04,.046,0,-.005],[1.784,.015,.02]],nr)
  g.loft(b,tone(wool,.94),[[1.609,.104,.119,0,-.005,b,.72],[1.613,.114,.127,0,-.005],[1.658,.114,.126,0,-.005],[1.664,.105,.12,0,-.005]],nr)
  if(!l)for(let j=0;j<46;j++){
   const a=TAU*j/46
   g.tube(b,tone(wool,.86),.0015,[[.114*Math.cos(a),1.617,-.005+.127*Math.sin(a)],[.114*Math.cos(a),1.658,-.005+.127*Math.sin(a)]],4)
  }
  if(hat===1)g.oval(b,wool,[0,1.793,-.009],[.035,.034,.034],g.n,6)
  g.block(b,hat===1?'#bd8856':ivory,[.034,1.634,.115],[.018,.014,.004],.22,8)
 }else if(hat===3){
  g.loft(b,wool,[[1.62,.107,.118,0,-.004,b,.76],[1.627,.111,.123,0,-.006],[1.662,.112,.123,0,-.006],[1.701,.105,.114,0,-.005],[1.725,.079,.091,0,-.005],[1.743,.042,.049,0,-.003],[1.748,.011,.014]],nr)
  const trim=tone(wool,.79)
  g.loft(b,trim,[[1.619,.111,.12,0,-.004],[1.629,.1114,.122,0,-.004]],nr)
  g.loft(b,wool,[[1.619,.109,.068,0,.111],[1.624,.109,.068,0,.111],[1.626,.104,.065,0,.113]],nr,.781,true,([x,y,z])=>[x,y+.009-.015*(x/.109)**2-.187*(z-.099),z])
  if(l<2){
    for(let a=0;a<6;a++){
      const ca=Math.cos(a*TAU/6),sa=Math.sin(a*TAU/6)
      g.tube(b,tone(wool,.84),.00136,[[.111*ca,1.626,.123*sa-.006],[.112*ca,1.662,.123*sa-.006],[.105*ca,1.701,.114*sa-.005],[.079*ca,1.725,.091*sa-.005],[.042*ca,1.743,.049*sa-.003],[0,1.749,.001]],4)
    }
    g.oval(b,trim,[0,1.747,0],[.011,.006,.011],10,4)
    g.block(b,ivory,[0,1.668,.117],[.019,.009,.003],.31,9)
  }
 }else helmet(g,wool)
 // Keep the hat rim above the eyebrows and follow the skull at the nape.
 for(let j=start;j<g.p.length;j+=3){
  const y=g.p[j+1],z=g.p[j+2]
  g.p[j]*=hat===4?.854:.826
  g.p[j+2]=z*(hat===3&&z>.117?.993:.931)
  g.p[j+1]=y+(hat<=2?.01:.005)+z*(hat<=2?.119:.098)-Math.max(0,y-1.62)*.166
 }
}

function lower(g,x,skin,ride){
 const pants=palette.pants[x.pants],shoe=palette.shoes[x.shoes],short=x.pants===5,cargo=x.pants===2,slim=x.pants===4
 const k=slim?.86:cargo?1.09:1
 const l=g.lod
 g.region('trousers')
 if(short||x.pants===3||!tailored(g,x,'leg',ride)){
 g.loft('Hips',pants,[[.847,.14,.077],[.879,.16,.097],[.929,.162,.108,0,-.005],[.992,.134,.09]],g.n,.79)
 for(const s of sides){
  const h=s<0?'R':'L',th=h+'Thigh',shin=h+'Knee',X=.092*s
  const knee=[shin,th,.48],base=[th,'Hips',.35],hem=short?.556:.087
  const rows=[[hem,(short?.093:.06)*k,(short?.094:.069)*k,X,0,short?th:shin,.87]]
  if(!short)rows.push([.104,.063*k,.067*k,X,0,shin],[.162,.063*k,.069*k,X,0,shin],[.202,.058*k,.067*k,X,0,shin],[.359,.066*k,.077*k,X,-.008,shin],[.453,.068*k,.077*k,X,.002,[shin,th,.14]],[.49,.068*k,.079*k,X,.005,knee],[.536,.071*k,.078*k,X,0,[th,shin,.09]])
  rows.push([.616,.079*k,.091*k,X,0,th],[.77,.086,.101,X,0,th],[.871,.09,.108,X,-.004,[th,'Hips',.1]],[.919,.082,.102,X,-.001,base],[.944,.069,.086,X,0,base])
  drape(g,'pants',th,pants,rows,cargo?.78:.93,s,x)
  if(short){
   // Keep a rounded patella over a bent knee. The belly of the calf sits toward the back.
   g.loft(shin,skin,[
    [.158,.034,.04,X],[.24,.036,.043,X,-.004],[.271,.039,.048,X,-.006],
    [.314,.046,.056,X-.002*s,-.011],[.366,.052,.061,X-.004*s,-.014],[.391,.052,.059,X-.003*s,-.012],
    [.429,.047,.052,X,-.005],[.45,.046,.049,X,.001,[shin,th,.095]],
    [.469,.047,.052,X,.006,[shin,th,.24]],[.484,.05,.057,X,.01,knee],
    [.498,.051,.058,X,.008,[th,shin,.28]],[.513,.052,.058,X,.004,[th,shin,.11]],
    [.53,.054,.061,X,.002,th],[.556,.058,.066,X,.001,th],[.592,.068,.073,X,0,th]
   ],l?9:18,.946,true,([x,y,z])=>[x,y,z+.0046*Math.exp(-(((y-.482)/.024)**2))*Math.max(0,z/.067)])
   g.loft(shin,ivory,[[.077,.04,.044,X],[.132,.038,.043,X],[.152,.037,.044,X],[.161,.038,.044,X],[.218,.039,.046,X,-.003],[.24,.041,.047,X,-.004],[.245,.041,.048,X,-.004],[.247,.04,.046,X,-.004]],g.n)
   if(l<2)g.loft(shin,navy,[[.219,.04,.0467,X,-.003],[.229,.041,.048,X,-.004]],g.n)
  }
  if(cargo&&l<2){
   g.block(th,tone(pants,.91),[s*.176,.657,.008],[.016,.068,.061],.4,8)
   g.block(th,tone(pants,1.12),[s*.191,.698,.008],[.008,.02,.065],.36,8)
  }
  if((x.pants===3||short)&&!l){
   g.tube(th,ivory,.0058,[[X+s*.088,.835,-.008],[X+s*.085,.75,-.004],[X+s*.085,.65,0],[X+s*(short?.092:.077),short?.561:.547,0]],5)
  }
 }
 }else if(cargo)pockets(g,x)
 g.region('shoes')
 if(fittedShoes(g,x)){cuff(g,x);return}
 for(const s of sides){
  const a=s<0?'RAnkle':'LAnkle',X=.092*s,boot=x.shoes===1,sole=boot?'#4e362e':'#ebe5d8'
  g.loft(a,sole,[[.003,.053,.124,X,.044,a,.65],[.012,.058,.132,X,.047],[.034,.058,.134,X,.046],[.039,.055,.132,X,.048]],g.n,.72)
  g.loft(a,shoe,[[.032,.055,.13,X,.047],[.058,.057,.13,X,.046],[.076,.054,.122,X,.039],[.090,.052,.081,X,.005],[.118,.049,.065,X,-.004],[boot?.181:.137,.051,.061,X,-.006]],g.n,.75)
  if(l===0){
   for(let j=0;j<3;j++)g.tube(a,boot?'#d2ac72':ivory,.0037,[[X-.033,.079+.011*j,.1-.019*j],[X,.086+.011*j,.106-.019*j],[X+.033,.079+.011*j,.1-.019*j]],5)
   g.block(a,boot?dark:palette.top[x.color],[X,.078,-.082],[.019,.021,.004],.2,7)
   if(x.shoes>=2)g.tube(a,ivory,.006,[[X+s*.053,.075,-.012],[X+s*.055,.052,.025],[X+s*.056,.058,.089]],5)
  }
 }
}
function torso(g,x,skin,ride){
 const b='Chest',a='Spine',hips='Hips',l=g.lod
 const col=palette.top[x.color],j=x.top,quilt=j===4,thick=j>=4,hood=j===3||j===5,long=j===6,tee=j<=1
 const darkTrim=tone(col,.7),warmTrim=tone(col,1.2)
 const X=thick?.195:tee?.173:.183,D=thick?.144:tee?.112:.129,Y=ride?(thick?.902:.932):long?.795:thick?.869:j===3?.913:.926
 const mixed=y=>y<.97?hips:y<1.06?[hips,a,(y-.97)/.09]:y<1.19?a:y<1.34?[a,b,(y-1.19)/.15]:b
 const row=(y,w,d,k=1)=>[y,w*X,d*D,0,0,mixed(y),k]
 g.region('outerwear')
 if(tailored(g,x,'top',ride)){
   if(j===2||j===5){
     const shirt=x.color===4?'#566172':'#d9d5c9'
     g.loft(b,shirt,[[1.276,.068,.043,0,.016],[1.393,.064,.06,0,.009],[1.438,.061,.056,0,.008],[1.456,.054,.052,0,.003]],g.n)
   }
   if(!j){
     // A ribbed jersey band joins the neckline to the skin, including at the back.
     const neck=tone(col,.884)
     g.loft(b,neck,[[1.417,.078,.082,0,-.004],[1.438,.074,.073,0,-.004],[1.459,.064,.06,0,-.005],[1.464,.051,.053,0,-.006]],l?14:32,.992,true,([a,y,z])=>[a,y-.23*z+.0045*Math.cos(a*38),z])
     g.region('forearm');tailored(g,x,'arm',ride)
   }
 }else{
 let rows=long&&!ride?[row(Y,1.027,1.374,.88),row(Y+.014,1.048,1.386),row(Y+.065,1.02,1.253),row(.914,.981,1.11)]:[row(Y,.9,.93,.76),row(Y+.018,.947,.97),row(Y+.052,.946,.992)]
 if(quilt){
  for(let v=0;v<5;v++){
   let y=Y+.056+v*(ride?.089:.093)
   rows.push(row(y,.933,.968,.8),row(y+.013,.971,1),row(y+.047,.986,1.03,1.06),row(y+.079,.965,.995),row(y+.087,.934,.972,.87))
  }
 }else rows.push(row(long&&!ride?.962:1.027,.94,1),row(1.110,.89,.939),row(1.194,.935,.97),row(1.30,1,1.035),row(1.379,1,1))
 rows.push(row(1.407,.976,.92),row(1.433,.817,.821),row(1.452,.461,.652),row(1.456,.334,.492))
 drape(g,'shirt',b,col,rows,.82,0,x)
 if(!quilt&&j!==6&&l<2)g.loft(hips,darkTrim,[row(Y-.004,.9,.938),row(Y+.006,.947,.98),row(Y+.027,.95,.985)],g.n,.82)
 if(l<2&&j!==0&&j!==3){
  const start=j===1?1.312:Y+.012
  const line=rows.filter(q=>q[0]>=start)
  if(line.length>1)g.loft(a,long?warmTrim:darkTrim,line.map(r=>[r[0],long?.012:.005,.005,0,r[2]+.001,r[5]]),6,.65)
  if(!l)for(const s of sides){
   if(long)for(let k=0;k<4;k++){
    const y=1.277-k*(ride?.099:.118)
    g.oval(y<1.035?hips:a,dark,[s*.075,y,D*.925],[.009,.009,.006],6,4)
   }
   if(!tee)g.tube(a,darkTrim,.005,[[s*.107,1.118,D*.856],[s*.142,1.026,D*.705]],5)
  }
 }
 if(j===0||j===1){
  g.loft(b,j===0?darkTrim:ivory,[[1.434,.082,.082],[1.453,.076,.074],[1.46,.061,.061]],g.n)
  if(j===1&&l<2)for(const s of sides)g.tube(b,ivory,[.024,.023,.006],[[s*.052,1.449,.046],[s*.054,1.426,.084],[s*.039,1.386,.114]],6)
 }else if(hood){
  g.loft(b,tone(col,.86),[[1.269,.045,.039,0,-.128],[1.324,.148,.085,0,-.123],[1.391,.169,.123,0,-.11],[1.448,.154,.16,0,-.084],[1.481,.11,.137,0,-.069]],g.n,.81)
  if(!l)for(const s of sides)g.tube(b,ivory,.004,[[s*.045,1.436,.078],[s*.041,1.421,.118],[s*.041,1.356,D+.007],[s*.047,1.297,D*1.13]],5)
 }else{
  g.loft(b,darkTrim,[[1.412,.098,.1],[1.451,.09,.089],[1.472,.079,.078],[1.474,.057,.063]],l?g.n:26,1,true,([x,y,z])=>[x,y-.124*z+.002*Math.sin(61*x),z])
  if(long&&l<2)for(const s of sides)g.tube(b,warmTrim,[.038,.027,.006],[[s*.091,1.447,.079],[s*.056,1.385,.14],[0,1.27,.162]],6)
 }
 if(j!==6&&l<2){
  const label=x.color===4?navy:ivory
  g.block(b,label,[.091,1.363,D*.929],[.022,.012,.003],.3,7)
  if(!l)g.tube(b,navy,.002,[[.081,1.361,D*.954],[.086,1.369,D*.954],[.092,1.361,D*.954],[.1,1.365,D*.954]],4)
 }
 if(j===3&&l<2)g.loft(a,tone(col,.91),[[.979,.137,.03,0,.111],[1.047,.131,.035,0,.11],[1.118,.083,.017,0,.128]],g.n,.69)
 for(const s of sides){
  const h=s<0?'R':'L',arm=h+'Arm',elbow=h+'Elbow',X=s*.19
  const w=thick?.067:tee?.052:.059
  const ar=(y,k,bn=arm,shade=1)=>[y,k*w,k*w*1.07,X,0,bn,shade]
  const joint=[arm,elbow,.5]
  let rows=tee?[ar(1.192,.94,arm,.86),ar(1.216,.946),ar(1.3,.954)]:[ar(.834,.62,elbow,.73),ar(.869,.72,elbow),ar(.885,.841,elbow),ar(1.033,.935,elbow),ar(1.088,.87,[elbow,arm,.27],.87),ar(1.119,.903,joint),ar(1.174,.914),ar(1.28,.966)]
  if(quilt&&l<2)rows.push(ar(1.293,.93,arm,.74),ar(1.337,.99))
  rows.push(ar(1.369,.977),ar(1.396,.91,[arm,b,.165]),ar(1.42,.75,[arm,b,.38]),ar(1.432,.43,[arm,b,.51]),ar(1.435,.176,[arm,b,.65]))
  drape(g,'sleeve',arm,col,rows,.951,s,x)
  if(tee)g.loft(elbow,skin,[ar(.828,.531,elbow),ar(.87,.554,elbow),ar(.994,.722,elbow),ar(1.039,.731,elbow),ar(1.101,.691,joint),ar(1.146,.748),ar(1.213,.795)],g.n)
  if(j===2&&l<2)g.loft(arm,ivory,[ar(1.284,1.063),ar(1.304,1.055)],g.n)
  if(!tee)g.loft(elbow,darkTrim,[ar(.826,.627,elbow),ar(.855,.72,elbow)],g.n)
 }
 }
 g.region('hands')
 for(const s of sides){
  const hand=(s<0?'R':'L')+'Hand',X=s*.19
  const paint=thick&&!long?navy:skin
  if(l<2){naturalHand(g,x,s,X,paint,hand,ride);continue}
  g.loft(hand,paint,[[.701,.019,.025,X,.003],[.725,.03,.04,X,.006],[.769,.035,.047,X,.007],[.811,.031,.034,X,0],[.849,.03,.03,X,0]],g.n,.85)

 }
}

function accessories(g,x){
 const l=g.lod,b='Chest',skin=palette.skin[x.skin],j=x.top,thick=j>=4
 const seam='#dfccb0',strap=x.bag===2?'#695041':'#232f42',bg=palette.bag[x.bag]
 g.region('accessories')
 if(x.accent>=2){
  const c=x.color===5?'#c78a4f':'#27476c'
  g.loft(b,c,[[1.394,.1,.112,0,.01,b,.73],[1.412,.117,.122,0,.005],[1.423,.114,.127,0,.006],[1.431,.11,.129,0,.011,b,.74],[1.438,.112,.13,0,.013],[1.454,.124,.129,0,.003],[1.464,.119,.121,0,.003],[1.469,.108,.11,0,-.002,b,.79],[1.477,.108,.109,0,-.003],[1.486,.105,.106,0,-.006],[1.498,.086,.09,0,-.007],[1.498,.061,.064,0,-.008]],l?g.n:29,.9,true,([a,y,z],k,d)=>[a,y+.013*Math.sin(d+1.13)+.005*Math.cos(3*d+8*y)-.088*z,z+.003*Math.sin(d*4+k*.17)])
  g.loft(b,tone(c,.86),[[1.179,.039,.012,-.031,.166,b,.83],[1.388,.042,.02,-.037,.165],[1.469,.043,.023,-.029,.136]],g.n,.45)
  if(l<2)g.block(b,seam,[-.03,1.219,.18],[.039,.006,.003],.16,8)
 }
 if(!x.bag)return
 g.region('backpack')
 const y=x.bag===3?1.192:1.17,Z=thick?-.217:j===3?-.211:-.189
 const w=x.bag===3?.161:.147
 const a='Spine'
 g.loft(a,bg,[[y-.189,w*.78,.053,0,Z,a,.66],[y-.17,w,.083,0,Z,a,.96],[y+.093,w,.081,0,Z],[y+.144,w*.92,.073,0,Z],[y+.18,w*.69,.056,0,Z],[y+.186,w*.48,.043,0,Z]],g.n,.54)
 g.block(a,tone(bg,1.31),[0,y-.082,Z-.079],[w*.87,.079,.039],.49,g.n)
 g.block(a,x.bag===1?seam:'#ae6b43',[0,y-.105,Z-.12],[.034,.017,.004],.5,8)
 g.block(a,tone(bg,.73),[0,y+.053,Z-.082],[.042,.022,.004],.79,12)
 if(l<2){
  g.tube(a,strap,.011,[[-.047,y+.159,Z],[-.038,y+.215,Z],[.037,y+.215,Z],[.049,y+.157,Z]],6)
  g.tube(a,strap,.004,[[-w*.7,y-.047,Z-.117],[w*.7,y-.047,Z-.117]],5)
  if(!l){
   const thread=x.bag===2?'#ffefd8':'#e0e7e3',edge=tone(bg,.47)
   // Embroidered mountain patch. Two zippers and welt seams follow the pocket profile.
   g.tube(a,thread,.0024,[[-.031,y+.046,Z-.088],[-.014,y+.061,Z-.088],[-.006,y+.055,Z-.088],[.004,y+.069,Z-.088],[.03,y+.046,Z-.088]],5)
   g.tube(a,thread,.0016,[[-.021,y+.041,Z-.088],[.021,y+.041,Z-.088]],5)
   for(const sign of sides){
     const X=w*sign
     g.tube(a,edge,.0037,[[X*.988,y-.154,Z-.018],[X*.985,y+.087,Z-.018],[X*.903,y+.144,Z-.019],[X*.671,y+.18,Z-.019],[X*.46,y+.185,Z-.018],[0,y+.187,Z-.017]],6)
     g.tube(a,tone(bg,1.59),.00268,[[X*.947,y-.149,Z-.047],[X*.941,y+.089,Z-.044],[X*.893,y+.124,Z-.039],[X*.785,y+.151,Z-.041],[X*.59,y+.18,Z-.035],[0,y+.184,Z-.032]],5)
     g.tube(a,edge,.003,[[X*.847,y-.145,Z-.103],[X*.846,y-.036,Z-.102],[X*.762,y-.013,Z-.105],[X*.672,y-.006,Z-.111],[0,y-.004,Z-.112]],5)
     for(let i=0;i<8;i++){
      const u=i*.011
      g.tube(a,tone(bg,1.80),.00083,[[sign*(.004+u),y-.052,Z-.118],[sign*(.01+u),y-.052,Z-.118]],4)
     }
   }
   if(x.bag!==2){
     const p=-w-.013
     g.loft(a,x.bag===3?'#344657':'#9eaaae',[[y-.097,.027,.028,p,Z],[y+.004,.03,.027,p,Z],[y+.025,.019,.019,p,Z],[y+.036,.018,.019,p,Z]],10)
     g.loft(a,'#263642',[[y+.031,.021,.02,p,Z],[y+.044,.021,.02,p,Z],[y+.046,.018,.019,p,Z]],10)
     g.loft(a,tone(bg,.88),[[y-.162,.021,.034,p,Z],[y-.127,.038,.044,p,Z],[y-.043,.037,.041,p,Z]],10,.78)
     g.loft(a,edge,[[y-.047,.039,.043,p,Z],[y-.036,.037,.045,p,Z]],10,.81)
   }
   g.tube(a,brass,.003,[[w*.6,y-.044,Z-.121],[w*.57,y-.077,Z-.127]],5)
  }
 }
 straps(g,x,Z,w)
}
export function human(input,ride=false,lod=0,material){
 const x=clean(input),g=new Tailor(lod)
 rig(g,ride)
 const skin=palette.skin[x.skin],hair=palette.hair[x.hair]
 lower(g,x,skin,ride);torso(g,x,skin,ride);const from=g.p.length
 face(g,x,skin,hair)
 for(let j=from+1;j<g.p.length;j+=3)g.p[j]+=.0085
 accessories(g,x)
 if(ride)bicycle(g,x)
 const defaultMat=material||threadMaterial()
 const shape=g.finish(defaultMat),root=new T.Group()
 root.name='Campus · '+(ride?'Rider':'Student');root.add(shape)
 textile(shape.geometry,shape.geometry.userData.regions,lod,x)
 const height=[1,1.04,1.027,.937][x.frame],width=[1,.941,1.097,.951][x.frame]
 root.scale.set(width,height,ride?height:1)
 const joints=Object.fromEntries(Object.entries(g.info).map(([k,v])=>[k,v.b]))
 const actor={root,shape,joints,ride,outfit:x,height,lod,seed:((7*x.skin+91*x.hair+317*x.face+13*x.frame)%89)/89,triangles:g.tr.length/3,dispose(){
   root.removeFromParent();shape.geometry.dispose();shape.skeleton.dispose();if(!material)defaultMat.dispose()
  }}
 actor.pose=(t,pace=0,move=1,run=0)=>animate(actor,t,pace,move,run)
 actor.pose(0,0,0)
 return actor
}
