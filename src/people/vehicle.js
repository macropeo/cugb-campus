import {TAU,tone} from './mesh.js'
const graphite='#20313a',grey='#94a1a6',foil='#c4d1cf',tire='#212328',white='#f5e3b7'
export function bicycle(g,o){
 const colors=['#255577','#df842c','#36a495','#dd6542','#336b6e','#a34d41','#426892','#719c77','#e5ae26','#325f73']
 const body=colors[o.color],b='Root',l=g.lod,low=l===2
 g.region('bicycle')
 const tube=(col,r,p,n=low?5:7)=>g.tube(b,col,r,p,n)
 const seat=[0,.751,-.154],stem=[0,.76,.387],hub=[0,.303,0],fork=[0,.617,.421]
 tube(body,.0225,[seat,hub]);tube(body,.021,[seat,stem,fork])
 tube(body,.029,[hub,[0,.592,.374],fork]);tube(graphite,.0155,[seat,[0,.851,-.19]])
 tube(graphite,.014,[[0,.754,.39],[0,.97,.356],[0,.994,.422]])
 g.loft(b,'#382f2c',[[.839,.062,.086,0,-.18],[.87,.085,.125,0,-.171],[.898,.083,.124,0,-.17],[.909,.065,.105,0,-.189]],g.n,.83,true,([x,y,z])=>[x*(z>-.15?.57:1),y,z])
 const handle=[[0,.996,.423],[.14,1.017,.424],[.207,1.041,.384],[.279,1.042,.369]]
 for(const s of [-1,1]){
  const bar=handle.map(([x,y,z])=>[s*x,y,z])
  tube(grey,.011,bar);tube(graphite,.019,bar.slice(-2))
  tube(body,.014,[seat,[s*.056,.332,-.49],[s*.053,.305,0]])
  tube(body,.017,[fork,[s*.045,.558,.465],[s*.048,.352,.546],[s*.048,.332,.575]])
  if(!low){
   tube(grey,.006,[[s*.201,1.045,.384],[s*.196,1.027,.431],[s*.27,1.021,.414]])
   tube(graphite,.0027,[[s*.208,1.03,.413],[s*.16,.893,.466],[s*.054,.793,.474],[s*.024,.705,.432]])
  }
  if(!l)tube(grey,.006,[[s*.088,.721,-.615],[s*.053,.332,-.49],[s*.09,.731,-.339]])
 }
 tube(graphite,.018,[[-.046,.303,0],[.046,.303,0]])
 if(!low){
  tube(grey,.012,[[-.084,.734,-.657],[-.084,.734,-.322],[.084,.734,-.322],[.084,.734,-.657],[-.084,.734,-.657]])
  g.block(b,'#d63c2e',[0,.712,-.667],[.046,.016,.011],.2,7)
  g.oval(b,'#ffe6a8',[0,.77,.454],[.037,.035,.031],8,4)
  g.tube(b,graphite,.007,[[.065,.39,0],[.058,.373,-.486],[.058,.291,-.522],[.058,.282,-.485],[.065,.218,0]],5)
 }
 g.circle('Crank',graphite,[.061,.303,0],.084,.012,low?11:22,'x',5)
 for(const s of [-1,1]){
  g.tube('Crank',grey,.014,[[s*.07,.303,0],[s*.074,.303,s*.16],[s*.107,.303,s*.16]],6)
  g.block(s===1?'PedalL':'PedalR',graphite,[s*.103,.303,s*.16],[.054,.013,.042],.32,7)
 }
 for(const front of [false,true]){
  const id=front?'WheelF':'WheelB',z=front?.575:-.49,mid=[0,.332,z]
  g.circle(id,tire,mid,.313,.019,[38,25,16][l],'x',low?5:8)
  if(!low)g.circle(id,foil,mid,.289,.009,l?21:34,'x',5)
  g.tube(id,grey,.028,[[-.062,.332,z],[.062,.332,z]],7)
  let cnt=[18,10,5][l]
  for(let j=0;j<cnt;j++){
   const a=TAU*j/cnt
   g.tube(id,grey,low?.0031:.0019,[[j%2?.024:-.024,.332,z],[0,.332+.295*Math.cos(a),z+.295*Math.sin(a)]],3)
  }
  if(!low){
   g.oval(id,'#ecaa35',[0,.466,z+.133],[.009,.016,.031],6,4)
   const arcs=Array.from({length:14},(_,i)=>{
    const a=-1.62+(front?2.14:2.47)*i/13
    return [0,.332+.355*Math.cos(a),z+.355*Math.sin(a)]
   })
   tube(tone(body,.7),.015,arcs,6)
  }
 }
}
