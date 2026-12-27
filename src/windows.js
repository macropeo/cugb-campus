// A single source of truth for every opening. In the shader the entire room is one lookup.
import * as T from 'three'
const frac=x=>x-Math.floor(x)
const noise=(i,n)=>frac(Math.sin(i*33.731+n*12.313+137.1)*17389.7183)
const saturate=f=>Math.max(0,Math.min(1,f))
export const fixed=[
 [114,'图书馆',22],
 [115,'餐饮中心一、二楼',19],
 [116,'餐饮中心三、四楼',22],
 [117,'综合科研楼一楼',23]
]
const offAt=Object.fromEntries(fixed.map(([i,,stop])=>[i,stop]))
export function table(){
 const tex=new T.DataTexture(new Float32Array(128*4),128,1,T.RGBAFormat,T.FloatType)
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.needsUpdate=true;return tex
}
export function program(id,hour,sunset,midnight=0){
 const h=hour<10?hour+24:hour
 const set=offAt[id]!=null
 const research=id>=80&&id<112
 const idx=(id+midnight*13)%128
 const a=noise(idx,1),b=noise(idx,2),c=noise(idx,3),f=noise(idx,4)
 // The library, dining hall and research lobby switch on as daylight fades.
 // Sunset here denotes the lighting threshold, not solar disc contact with the horizon.
 if(set)return [+(hour>=sunset&&hour<offAt[id]),1,.787,.58]
 const active=research?(id%13!==0):(a>.125)
 let stop=research?(id%8===0?25.1+c*2.1:21.2+c*3.76):(a<.19?27.7+c*1.39:20.18+3.92*c)
 const start=sunset+(research?b*.7:b*1.35)
 const on=active?saturate((h-start)*19)*saturate((stop-h)*32):0
 const warmth=f<.1?[.7,.85,1]:[1,.58+.28*b,.31+.44*b]
 const bright=.45+.46*f
 return [on,...warmth.map(v=>v*bright)]
}
export function updateRooms(tex,hour,sunset){
 const minute=Math.floor(hour*60+1e-7)
 if(tex.userData.minute===minute&&tex.userData.dusk===sunset)return
 const values=tex.image.data
 for(let i=32;i<128;i++){
  const [on,r,g,b]=program(i,minute/60,sunset)
  values[i*4]=on*r;values[i*4+1]=on*g;values[i*4+2]=on*b;values[i*4+3]=on
 }
 tex.userData.minute=minute;tex.userData.dusk=sunset;tex.needsUpdate=true
}

