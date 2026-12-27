import * as T from 'three'
import {component,cuts,trainers,brows} from './accents.js'
import {anatomy,surface} from './anatomy.js'
import {TAU,tone} from './mesh.js'

const H='Head',sides=[-1,1],{sin,cos,sqrt,abs,exp,max,min,pow}=Math
const clamp=v=>min(1,max(0,v)),lerp=(a,b,t)=>a+(b-a)*t,gauss=x=>exp(-x*x)
function faceMix(x){
 const f=x.face?x.face>3:x.hair>=2&&x.hair<=4
 return clamp((x.face?[0,.145,.011,.034,.772,.867,.983][x.face]:f?.902:.065)+[.02,.049,-.047,.083][x.frame])
}
function stitch(g,indices,start,flip){
 for(let i=0;i<indices.length;i+=3)g.tr.push(start+indices[i],start+indices[i+(flip?2:1)],start+indices[i+(flip?1:2)])
}
const faceSwatches=[0xd7a88f,0xe9b99a,0xeab690,0xe7bda2,0x603e2e,0x704934]
function baseTone(x,skin,mix){
 const layer=(x.skin>=4?4:x.face===3||x.face===6?2:0)+(mix>.5?1:0)
 const mid=new T.Color(faceSwatches[layer]),c=new T.Color(skin)
 if(!x.skin)c.multiplyScalar(.915)
 c.setRGB(c.r/mid.r,c.g/mid.g,c.b/mid.b)
 return [layer/6,c]
}
function fittedPart(g,name,bind,c,hat=0){
 const [a,b,t,uv]=component(name),offset=g.p.length/3,mix=faceMix(g.cut)
 for(let i=0,j=0;i<a.length;i+=3,j+=2){
   let X=lerp(a[i],b[i],mix)/60000,Y=(bind?1.5:0)+lerp(a[i+1],b[i+1],mix)/60000,Z=lerp(a[i+2],b[i+2],mix)/60000
   let bone=bind||(X<0?'RAnkle':'LAnkle')
   if(name==='bob02'||name==='braid01'){
     // Sweep the fringe past the temple instead of hanging across the pupil.
     const band=clamp((1.661-Y)/.055)*clamp((Y-1.477)/.108)*clamp((Z+.027)/.1)
     const theta=(name==='bob02'?.74*clamp((.055-X)/.032):.20)*band
     const dx=X*cos(theta)-Z*sin(theta)
     Z=Z*cos(theta)+X*sin(theta)
     X=dx
     Y+=.017*band*clamp((Z+.03)/.11)
   }
   if(hat){
     // Ease the crown under a helmet and retain the hair below the rim at the temples.
     const v=clamp((Y-1.625-.147*Z)/.051)
     X*=1.044-.218*v
     Y-=.029*v
     Z*=1.036-.241*v
   }
   if(bind&&Y<1.485){
     bone=[H,'Chest',.92*clamp((1.485-Y)*7.6)]
     if(g.cut.bag&&name==='braid01'){const m=clamp((1.521-Y)*3.25);X-=.161*m*m*(3-2*m);Z+=.045*m}
   }
   g.point(X,Y,Z,c,bone,uv[j]/65535,uv[j+1]/65535)
 }
 stitch(g,t,offset,false)
}
export function fittedShoes(g,x){
 if(g.lod!==0)return false
 g.cut=x
 fittedPart(g,trainers[x.shoes],null,new T.Color(1,1,1).multiplyScalar([1.24,1.19,1.15,.92][x.shoes]))
 return true
}
// Colour at anatomical landmarks is attached to the mesh, so it moves with the skin.
function sculpt(g,x,skin,mix){
 const [a,b,t,uv]=anatomy(0,g.lod),offset=g.p.length/3
 const [col,tissue]=uv?baseTone(x,skin,mix):[0,new T.Color(skin)],paint=new T.Color()
 const lower=1.5275+mix*.0065
 const width=[1,.985,1.013,.997][x.frame]*[1,.957,1.111,.925,.966,1.075,.948][x.face]
 for(let i=0;i<a.length;i+=3){
   let X=lerp(a[i],b[i],mix)/60000,Y=1.6+lerp(a[i+1],b[i+1],mix)/60000,Z=lerp(a[i+2],b[i+2],mix)/60000
   const r=abs(X)
   const low=clamp((1.597-Y)/.073)
   X*=1+(width-1)*low
   if(x.face){
     const near=clamp((Z-.046)*29),jaw=gauss((Y-1.495)/.037)
     Y+=near*jaw*[0,-.003,.004,-.009,.001,.006,-.004][x.face]
     const mixNose=gauss((Y-1.569)/.028)*gauss(r/.016)*clamp((Z-.087)/.025)
     Z+=mixNose*[0,.0029,-.0021,.0043,-.0014,-.0029,.0017][x.face]
     X*=1+near*gauss((Y-1.535)/.019)*gauss(r/.033)*[0,.075,-.056,.04,-.056,.067,.012][x.face]
   }
   const yLip=lower-.0019*gauss(r/.006)+.0013*gauss((r-.011)/.006)+.0022*pow(r/.023,2.)
   const mouth=clamp((Z-.087)*90)*gauss(pow(r/.024,2.8))*gauss((Y-yLip)/.0105)
   const crease=mouth*gauss((Y-yLip)/.0028)
   const ear=clamp((r-.071)*113)*(1-clamp(abs(Z)/.061))
   const cheeks=gauss((r-.045)/.024)*gauss((Y-1.572)/.019)*clamp(Z/.06)
   const eye=gauss((r-.031)/.022)*gauss((Y-1.605)/.013)*clamp((Z-.044)*19)
   const nose=gauss((r-.0097)/.0046)*gauss((Y-1.558-mix*.002)/.0041)*clamp((Z-.09)*58)
   const shade=clamp((Y-1.456)/.071)
   const collar=clamp((1.536-Y)/.063)*clamp((.094-Z)/.051)
   const occlusion=clamp((Y-1.597)/.072)*clamp(Z/.061)
   const face=.74+.26*shade-.18*collar-.17*occlusion-.095*ear-.237*eye-.29*nose-.42*crease
   const warm=.08*cheeks+.056*ear
   paint.copy(tissue).multiplyScalar(max(.125,face))
   paint.r*=1.+warm-.085*mouth
   paint.g*=1.-warm-(uv?.183:.458)*mouth-.08*nose
   paint.b*=1.-.48*warm-(uv?.126:.311)*mouth
   if(Z>.074&&Y<1.544)Y+=.0027*gauss((Y-lower)/.018)*gauss((r-.022)/.007)
   // Taper the cropped ring into the collar, including the vertices below the ears.
   const bridge=clamp((1.501-Y)/.048)*(1-clamp((Z-.05)/.023))
   if(bridge>0){
    const l=sqrt(X*X+(Z+.009)*(Z+.009))||.001
    X=lerp(X,.0463*X/l,bridge)
    Z=lerp(Z,.048*(Z+.009)/l-.008,bridge)
    Y-=.068*bridge*bridge
   }
   const corner=gauss((r-.022)/.014)*gauss((Y-lower)/.016)*clamp((Z-.07)*55)
   const ease=[.0005,.0013,.00022,-.00067,.001,.00142,.00083][x.face]
   Y+=corner*(ease+.00046*X/.023)
   Y+=(lower-Y)*.206*mouth
   let neck=Y<1.493?['Chest',H,clamp((Y-1.414)/.079)]:H
   if(!g.lod&&corner>.012){
      const d=corner*(X>0?.98:.81)
      neck=[H,'Smile',d]
   }
   if(!g.lod&&r>.015&&r<.049&&Y>1.601&&Y<1.62&&Z>.078){
     const u=(r-.031)/.015
     const d=clamp((1.619-Y)/.0118)*clamp(1.034-u*u)
     if(d>.001)neck=[H,'Lids',d]
   }
   const j=i/3*2
   g.point(X,Y,Z,paint,neck,uv?col+uv[j]/65535:0,uv?uv[j+1]/65535:0)
 }
 stitch(g,t,offset,false)
 g.oval(H,'#521f21',[0,lower,.092],[.022,.007,.005],10,5)
}
function eyes(g,x,hair,mix){
 const far=g.lod,ink=tone(hair,.47),size=mix>.5?1:.95
 const path=(i,k,N)=>Array.from({length:N},(_,j)=>{
  const coords=surface.map(spec=>spec[k])
  const points=coords.map(arr=>{
   const r=j*(arr.length-1)/(N-1),a=Math.floor(r),b=Math.min(a+1,arr.length-1)
   return arr[a].map((v,u)=>lerp(v,arr[b][u],r-a))
  })
  const [dx,dy,dz]=points[0].map((v,u)=>lerp(v,points[1][u],mix))
  return [i*dx,dy,dz]
 })
 for(const i of sides){
  const X=i*.0307,Y=1.6014+.0016*mix,Z=.0783-.0017*mix
  const radius=.01656
  if(!far){
    g.oval(H,'#c4b7a9',[X,Y,Z],[radius,radius*.945,radius],18,10)
    g.oval('Focus','#3a2d22',[X,Y+.0002,Z+.01544],[.00594,.00594,.00179],16,7)
    g.oval('Focus','#1d1715',[X,Y+.0004,Z+.01712],[.00321,.00321,.00039],12,5)
    g.oval('Focus','#ffffee',[X+.0019,Y+.00185,Z+.01749],[.00072,.00065,.00033],7,4)
    const liner=g.p.length/3
    g.tube(H,ink,Array.from({length:11},(_,k)=>.00016+.00066*sin(k*Math.PI/10)*size),path(i,1,11),5)
    for(let k=liner;k<g.p.length/3;k++){
      const u=(abs(g.p[k*3])-.031)/.015,d=clamp(1.034-u*u)
      g.ids[4*k+1]=g.info.Lids.i;g.w[4*k]=1-d;g.w[4*k+1]=d
    }
  }else{
    g.oval(H,'#655247',[X,Y,Z+.01],[.0121,.0052,.0067],9,4)
  }
  const brows=path(i,0,9)
  for(const pt of brows){pt[1]-=.0011;pt[2]+=.00018}
  if(far)g.tube(H,tone(hair,1.58),[.0006,.00165,.00208,.00215,.00221,.00199,.00165,.00114,.00026].map(n=>n*(1.1-.21*mix)),brows,far?4:7)
  if(!far&&mix>.45)g.oval(H,'#dfb473',[i*.079,1.552,.006],[.00285,.0038,.0038],8,5)
 }
}
function spectacles(g,x){
 if(x.accent!==1&&x.accent!==3)return
 const c=x.frame===3?'#685647':'#252734',Y=1.599
 if(g.lod===2)return
 const n=g.lod?13:32,w=.0246,h=x.accent===3?.0175:.020
 const powS=a=>Math.sign(a)*pow(abs(a),x.accent===3?.68:.91)
 for(const s of sides){
  const ring=Array.from({length:n},(_,i)=>{
    const a=TAU*i/n,dx=w*powS(cos(a))
    return [s*(.033+dx),Y+h*powS(sin(a)),.1084-.126*dx+.00115*sin(a)]
  })
  g.tube(H,c,.00142,ring,g.lod?4:6,true)
  g.tube(H,c,.00152,[[s*.0571,1.605,.105],[s*.067,1.606,.093],[s*.075,1.606,.031],[s*.08,1.604,.004],[s*.083,1.592,-.011]],5)
  if(!g.lod)g.block(H,'#b49972',[s*.058,1.605,.105],[.0024,.001,.0015],.49,6)
 }
 g.tube(H,c,.00153,[[-.009,1.604,.111],[0,1.607,.113],[.009,1.604,.111]],6)
}
export function naturalFace(g,x,skin,hair){
 const mix=faceMix(x)
 g.region('head')
 if(g.lod===2)g.loft('Chest',tone(skin,.74),[[1.37,.051,.055,0,-.014],[1.452,.048,.054,0,-.011,['Chest',H,.34]],[1.505,.045,.047,0,-.009,H]],g.n)
 if(g.lod<2){
   sculpt(g,x,skin,mix);eyes(g,x,hair,mix);spectacles(g,x)
   if(!g.lod){
     g.cut=x
     const id=(x.face?[0,2,2,3,3,0,0][x.face]:[2,2,0,0,0,3][x.hair])
     g.region('eyebrows')
     fittedPart(g,brows[id],H,new T.Color(1,1,1))
   }
 }
 else{
  g.loft(H,skin,[[1.485,.024,.033,0,.047,H,.66],[1.513,.053,.081,0,.021,H,.86],[1.562,.075,.099,0,.006],[1.63,.074,.103,0,.002],[1.69,.059,.08],[1.716,.024,.043]],8)
  for(const s of sides)g.oval(H,tone(skin,.19),[s*.031,1.605,.094],[.011,.0046,.0039],6,3)
 }
}
export function naturalHand(g,x,s,X,paint,bone,ride){
 const [a,b,t,uv]=anatomy(1,g.lod),start=g.p.length/3,mix=faceMix(x)
 const c=new T.Color(paint),textured=uv&&x.top!==4&&x.top!==5,[col,base]=textured?baseTone(x,paint,mix):[0,c.clone()]
 for(let i=0;i<a.length;i+=3){
  let r=lerp(a[i],b[i],mix)/60000,y=lerp(a[i+1],b[i+1],mix)/60000,z=lerp(a[i+2],b[i+2],mix)/60000
  const along=-y, k=clamp((along-.067)/.101),angle=ride?3.53:1.09
  const length=angle>2?.031:.0915
  const turn=k*angle
  const thumb=clamp((z-.026)/.017)*clamp((-y-.018)/.059)
  const ax=r*cos(turn)-length*(1-cos(turn))
  const ay=-.067-(length+r)*sin(turn)
  if(k>0){
    r=lerp(ax,r*.82,thumb*.65)
    y=lerp(ay,y,thumb*.68)
  }
  if(ride){
    const twist=1.446*clamp(-y/.057)
    const side=r*cos(twist)-z*sin(twist)
    z=r*sin(twist)+z*cos(twist)
    r=side
  }
  c.copy(base).multiplyScalar(.87+.12*k+.045*cos(z*203))
  const j=i/3*2
  let bind=bone
  if(!ride&&!g.lod){
    const side=s<0?'R':'L'
    // The thumb stays against the side of the palm when the fingers close.
    const grip=clamp((along-.062)/.027)*(1-thumb*.86)
    const tips=clamp((along-.102)/.026)*(1-thumb)
    if(grip>.001)bind=grip<.999?[bone,side+'Grip',grip]:[side+'Grip',side+'Tips',tips]
    z*=1-.127*k
  }
  g.point(X+s*r,.841+y,z,c,bind,textured?col+uv[j]/65535:0,textured?uv[j+1]/65535:0)
 }
 stitch(g,t,start,s<0)
}

// The hairline follows the actual temples, with the bulk above and behind the skull.
// Long sections, the ponytail and the chignon are distinct silhouettes at all three LODs.
export function hairStyle(g,x,toneHair){
 const style=x.hair,l=g.lod,hat=x.hat,flow=style===0?1:style===1?.14:style===5?.19:.46
 if(l<2){
    g.cut=x;g.region('hair')
    const col=new T.Color([0xd8ccc3,0xede4de,0x5d4742,0x846d66,0xffe7d4,0x928275][style])
    fittedPart(g,cuts[style],H,col,hat)
    return
 }
 const N=[56,22,12][l],K=[15,8,5][l],start=g.p.length/3,mix=faceMix(x)
 const c=new T.Color(toneHair)
 const loose=style===2,bun=style===4,ponytail=style===3
 const ringlets=style===5
 const smooth=v=>clamp(v)**2*(3-2*clamp(v))
 const line=a=>{
  const f=sin(a),side=cos(a)
  const forehead=smooth((f-.315)/.48),back=smooth((.04-f)/.79)
  let y=-.083-.89*back+(.446+.084*mix)*forehead
  if(hat)y=lerp(y,.386,smooth((f-.31)/.36))
  else if(style===0)y+=.178*side*forehead-.127*gauss((side+.518)/.29)
  else if(style===1)y-=(.109+.051*sin(23*a+.71))*forehead
  else if(ringlets)y-=.083+.037*sin(23*a)
  if(loose)y-=.33*gauss((f-.424)/.14)
  return y+.016*sin(15*a+.39)+.014*cos(27*a)
 }
 function strand(a,t,extra=0){
  const phi=lerp(line(a),1.567,t),p=max(.0001,cos(phi))
  const f=sin(a)
  const comb=.00142*sin(25*a+flow*5*t)+.0008*cos(41*a+7*t)
  const w=hat?-.002:ringlets?.008*(1.+.37*sin(19*a+phi*4.)*sin(phi*22.-.4)):.0054
  const r=pow(p,.746)
  const shift=hat?0:flow*-.012*sin(phi+.055)
  const pointX=shift+(.0782+comb+w+extra)*r*cos(a)
  const pointY=1.6115+(.1126+w+extra)*sin(phi)+.00155*cos(12*a)*r
  const pointZ=-.005+.008*mix+(.1153+comb+w+extra-.006*mix)*r*f
  return [pointX,pointY,pointZ]
 }
 g.region('hair')
 for(let i=0;i<=K;i++){
  const u=i/K
  for(let j=0;j<N;j++){
   const a=TAU*j/N
   const tint=.97+.148*cos(a*21.+flow*u*6)+.328*u+.116*sin(16*a-5*u)
   g.point(...strand(a,u),c.clone().multiplyScalar(tint),H)
  }
  if(i)g.strip(start+(i-1)*N,start+i*N,N)
 }
 for(let j=1;j<N-1;j++)g.tr.push(start+K*N,start+K*N+j+1,start+K*N+j)
 if(l!==2&&!hat){
   const count=l?14:ringlets?48:48
   for(let j=0;j<count;j++){
    const a=TAU*j/count+.031*sin(11.47*j),f=sin(a),path=[],width=[]
    const fore=smooth((f-.26)/.67)
    const long=style===0&&fore>.32,depth=ringlets?.0068:style===1?.0048:.0027
    const M=l?4:11
    for(let k=0;k<M;k++){
     const u=k/(M-1)
     const wave=sin(u*Math.PI)
     const dx=(long?.615:.23*flow)*u+.046*wave*sin(j*33.81)+(ringlets?.103*sin(12.*u+a*5.):0.)
     const t=(style===1?-.022:0.)+u*(.69+.244*cos(j*11.97))
     const pos=strand(a+dx,t,depth*(.26+.5*wave)+(ringlets?.002:0))
     if(!ringlets)pos[1]-=(long?.008:style===1?.011:.0031)*fore*(1-u)*(1-u)
     path.push(pos)
     width.push(.00027+depth*pow(max(0.,wave),.47))
    }
    g.tube(H,tone(c,.83+.52*(.5+.5*cos(j*13.1))),width,path,l?4:5)
   }
   if(!l&&style===0)for(let i=0;i<11;i++){
     const f=i/10
     const path=Array.from({length:15},(_,k)=>{
       const u=k/14,a=.752+1.86*u+.02*cos(i*.43)
       const t=.044+f*.114+.147*sin(u*3.14)+.066*(1-u)
       const v=strand(a,t,.003+f*.00045)
       v[1]-=.0095*sin(u*3.14)
       return v
     })
     g.tube(H,tone(c,.82+.35*sin(i*3.79)),path.map((p,k)=>.00017+.002*sin(k*Math.PI/14)),path,5)
   }
 }
 if(loose){
  const M=l===0?31:l===1?15:9
  for(let j=0;j<M;j++){
   const t=(j/(M-1)-.5)*4.31,dx=sin(t),dz=-cos(t)
   const sway=.015*sin(t*3.12)+.007*cos(j*34)
   const radius=(l===0?.0165:l===1?.023:.038)*(1+.071*sin(28*t))
   const base=1.398+.031*abs(dx)+sway
   const path=[[dx*.057,1.681,.082*dz],[dx*.076,1.626,.101*dz],[dx*.082,1.566,.099*dz-.004],[dx*.083,1.506,.094*dz-.018],[dx*.083,1.474,.111*dz-.025],[dx*(.091+sway),base+.014,.122*dz-.04],[dx*(.087+sway),base,.132*dz-.032]]
   g.tube(H,tone(c,.89+.17*cos(35*t)),[.005,radius*.82,radius,radius*1.08,radius*1.23,radius*.64,.0011],path,l===0?7:5)
  }
 }
 if(bun&&!hat){
  g.oval(H,c,[0,1.715,-.068],[.057,.058,.063],g.n+2,8)
  if(!l)for(let j=0;j<7;j++){
    const path=Array.from({length:16},(_,i)=>{
     const a=TAU*i/15,f=j*.133-.403
     return [.059*sin(a)*cos(f),1.715+.057*cos(a)*cos(f),-.068+.057*sin(f)+.015*sin(a)]
    })
    g.tube(H,tone(c,.71+.12*j),.0043,path,5)
  }
 }
 if(ponytail||bun&&hat){
  const Y=hat?1.583:1.66
  const pts=[[0,Y-.006,-.079],[0,Y,-.118],[0,Y-.003,-.152],[.006,Y-.036,-.183],[.014,Y-.099,-.207],[.025,Y-.158,-.214],[.019,Y-.241,-.223]]
  g.tube(H,c,[.037,.027,.041,.037,.031,.023,.004],pts,g.n)
  g.oval(H,'#705046',[0,Y,-.12],[.031,.033,.018],g.n,5)
  if(!l)for(const i of sides)for(let j=1;j<=4;j++){
   const path=pts.map(([x,y,z],k)=>[x+i*(.013+.005*j)*sin(k*.455),y+.018*cos(j*1.31)-.009*j*Number(k===6),z+.022*sin(j*2.)])
   g.tube(H,tone(c,.94+.122*j),[.001,.004,.007,.007,.008,.005,.001],path,5)
  }
 }
}
