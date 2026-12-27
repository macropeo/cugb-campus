import {tone} from './mesh.js'

// Bend the crown around the head. Recesses and their bevels follow the curvature of the shell.
export function helmet(g,color){
 const b='Head',dark='#242b33',l=g.lod,steps=l===2?12:l?32:64,fore=l===2?10:l?32:58
 const base=tone(color,1),edge=tone(color,.66),well=tone(dark,.65)
 const {cos,sin,abs,min,max,PI}=Math
 g.loft(b,dark,[[1.612,.103,.122,0,-.004],[1.62,.115,.136,0,-.011],[1.641,.116,.14,0,-.013],[1.68,.094,.112,0,-.012],[1.702,.062,.089,0,-.009]],l===2?10:27)
 const cols=steps+1
 for(let i=0;i<=fore;i++){
  const theta=(i/fore-.037)*PI*1.085
  for(let j=0;j<=steps;j++){
    const phi=(j/steps-.5)*PI*.995
    let channel=0
    if(l<2){
      const k=abs(j/steps*32-16)
      // Wide central spine, paired inlets at the front and longer exhausts to the back.
      for(const [lateral,from,to] of [[2,4,13],[2,17,27],[6,5,14],[6,17,25],[10,10,22]]){
        const d=(k-lateral)/1.362,h=(i/fore*32-(from+to)*.5)/((to-from)*.5)
        channel=max(channel,min(1,(1.12-d*d-h*h)*1.76))
      }
    }
    const rim=i===0||i===fore
    const col=channel>.83?well:channel>.2?edge:rim?edge:base
    const e=channel*.0083
    const X=(.121-e)*sin(phi)
    const Y=1.64+(.114-e)*cos(phi)*sin(theta)-.0031*cos(theta)
    const Z=-.015+(.144-e)*cos(phi)*cos(theta)
    const idx=g.point(X,Y,Z,col,b)
    if(j&&i)g.tr.push(idx-cols-1,idx-cols,idx,idx-cols-1,idx,idx-1)
  }
 }
 if(l===2)return
 for(const s of [-1,1]){
  g.tube(b,dark,.0041,[[s*.099,1.63,.051],[s*.091,1.556,.022],[s*.076,1.511,.039],[s*.054,1.486,.048],[0,1.478,.055]],5)
  g.tube(b,dark,.0036,[[s*.093,1.631,-.072],[s*.091,1.556,.022]],5)
  g.block(b,'#4b4f54',[s*.089,1.554,.021],[.005,.008,.009],.41,6)
 }
}

