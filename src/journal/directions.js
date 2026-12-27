import {route} from './graph.js'
self.onmessage=async({data:{id,a,b}})=>{
 try{self.postMessage({id,path:await route(a,b)})}
 catch{self.postMessage({id,path:[],failed:true})}
}

