let job=null,proposal=null,previousArray=null
function clearProposal(){
 if(job)job.terminate()
 job=null;proposal=null
 $('proposal').hidden=true
 $('progressOpt').hidden=$('stopOpt').hidden=true
 $('startOpt').disabled=false
 $('optStatus').textContent=''
}
function openOptimizer(){
 clearProposal()
 $('fixed').textContent='Fixed from your array · '+o.blocks+' blocks per ring · '+o.rad+' mm radius · '+o.br+' T remanence · '+(o.fitBlocks?'auto-fit width':o.blockWidth+' mm width')
 $('opt').showModal()
 $('opt').scrollTop=0
}
$('settings').oninput=clearProposal
$('settings').onreset=clearProposal
$('opt').onclose=clearProposal
$('stopOpt').onclick=()=>{clearProposal();$('optStatus').textContent='Search cancelled. Your array is unchanged.'}
function failure(message){clearProposal();$('optStatus').textContent=message}
$('settings').onsubmit=e=>{
 e.preventDefault()
 clearProposal()
 try{
   validate(o)
   const p={}
   for(let [k,v] of new FormData(e.target))p[k]=k==='metric'?v:Number(v)
   p.rotate=e.target.elements.namedItem('rotate').checked
   check(o.br>0,'Set a positive remanence on the Halbach panel.')
   check(p.target>0&&p.tol>0&&p.tol<100,'Use a positive target and a tolerance between 0 and 100%.')
   check(p.x>0&&p.y>0&&p.z>0&&Math.hypot(p.x,p.y)<2*o.rad-o.depth,'The centred diamond must fit inside the current bore.')
   check(p.d0>0&&p.l0>0&&p.g0>=0&&p.d0<=p.d1&&p.l0<=p.l1&&p.g0<=p.g1,'Check the minimum and maximum sizes. Depth and length must be positive.')
   check(o.blocks*p.count<=360,'Reduce the ring count to stay within 360 blocks.')
   $('startOpt').disabled=true;$('stopOpt').hidden=$('progressOpt').hidden=false
   $('progressOpt').value=0
   $('optStatus').textContent='Searching block sizes and ring positions…'
   job=new Worker('search-worker.js')
   job.onerror=()=>failure('The background search could not run. Reload the page and retry.')
   job.onmessage=({data})=>{
     if(data.error)return failure(data.error)
     if(data.progress){
       $('progressOpt').value=data.progress
       if(data.progress>=85)$('optStatus').textContent='Verifying both arrays on 1,331 points each…'
       return
     }
     clearProposal();proposal=data.result;renderProposal()
   }
   job.postMessage({model:o,settings:p})
 }catch(err){failure(err.message)}
}
function renderProposal(){
 const {model:a,stats:b,base:c,settings:p,count,error}=proposal
 const row=(name,v,w)=>'<tr><td>'+name+'</td><td>'+fmt(v)+'</td><td>'+fmt(w)+'</td></tr>'
 const better=b[p.metric]<c[p.metric]
 $('optStatus').textContent=count+' layouts evaluated · 11 × 11 × 11 verification grid'
 $('proposal').innerHTML='<h2>Best candidate found</h2><table><tr><th>Quantity</th><th>Current</th><th>Proposed</th></tr>'+
 row('Centre (mT)',c.centre[3]/1000,b.centre[3]/1000)+row('Peak vector (ppm)',c.vector,b.vector)+row('Peak magnitude (ppm)',c.mag,b.mag)+
 row('Rings',o.rings,a.rings)+row('Depth (mm)',o.depth,a.depth)+row('Width (mm)',halWidth(o),halWidth(a))+row('Length (mm)',o.blockZ,a.blockZ)+row('Gap (mm)',o.clearance,a.clearance)+row('Stagger (°)',o.stagger,a.stagger)+row('Magnetization offset (°)',o.phase,a.phase)+
 '</table><p>Centre vector (mT) · '+b.centre.slice(0,3).map(x=>fmt(Math.abs(x)<1e-8?0:x/1000)).join(', ')+' · Target error '+fmt(100*error)+'%</p>'+
 (!better?'<p>The proposed design meets the centre target. Its sampled uniformity did not improve on the current design.</p>':'')+
 '<div class="row actions"><button class="primary" onclick="applyProposal()">Apply &amp; view volume</button><button onclick="saveProposal()">Save report</button></div>'
 $('proposal').hidden=false
 $('proposal').scrollIntoView({block:'nearest'})
}
function proposedModel(){
 const {model,settings:p}=proposal
 return {...model,vX:p.x,vY:p.y,vZ:p.z,nX:11,nY:11,nZ:11,component:3}
}
function saveProposal(){
 download('Halbach-search.json',JSON.stringify({o:proposedModel(),map:2,search:proposal,original:o},null,2))
}
function applyProposal(){
 previousArray={o,map}
 o=proposedModel()
 $('opt').close()
 $('notice').textContent='Optimizer result · 1,331 diamond samples. Dimensions are in mm.'
 mode(2);view(.68,.55)
}
function restoreArray(){
 if(!previousArray)return
 o=previousArray.o
 let oldMap=previousArray.map
 previousArray=null
 $('notice').textContent='Restored the original array.'
 mode(oldMap)
}
if(location.hash==='#optimizer'){
 choose('Halbach')
 openOptimizer()
}
