importScripts('physics.js','optimize.js')
onmessage=({data})=>{
 try{
  const result=optimize(data.model,data.settings,progress=>postMessage({progress}))
  postMessage({result})
 }catch(e){postMessage({error:e.message})}
}
