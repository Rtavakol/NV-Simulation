let pathIndex=0
const dirs=['x','y','z']
const gradNames=dirs.flatMap(i=>dirs.map(j=>'∂B'+i+'/∂'+j))
function safeText(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
function wireForm(input,fields){
 pathIndex=Math.min(pathIndex,o.wires.length-1)
 const w=o.wires[pathIndex]
 return '<h3>Custom coil · XYZ in mm</h3><div class="row">'+['Square','Saddle','Helix'].map(k=>'<button onclick="replacePath(\''+k+'\')">'+k+'</button>').join('')+'</div>'+
 '<small>Examples replace the selected path.</small><select aria-label="Active path" data-key="activePath">'+o.wires.map((a,i)=>'<option value="'+i+'" '+(i===pathIndex?'selected':'')+'>'+(i+1)+' · '+safeText(a.name)+'</option>').join('')+'</select>'+
 '<div class="row pathActions"><button onclick="addPath()">+ Path</button><button onclick="reversePath()">Reverse</button><button '+(o.wires.length===1?'disabled':'')+' onclick="removePath()">Remove</button></div>'+
 fields(input('amp','Current (A)',w.current)+input('wind','Turns',w.turns)+input('factor','Current scale',w.scale))+
 '<label>One vertex per row · X, Y, Z<textarea id="vertices" spellcheck="false" rows="7">'+w.points.map(p=>p.join(', ')).join('\n')+'</textarea></label>'+
 '<label class="toggle"><input type="checkbox" data-key="closed" '+(w.closed?'checked':'')+'>Connect last point to first</label>'+
 '<div class="row"><button class="primary" onclick="applyVertices()">Apply XYZ</button><button onclick="loadCoords()">Load CSV</button></div>'+
 '<div id="wireInfo"></div><details open><summary>How to define a current path</summary><p>Enter X, Y, Z in millimetres. Use commas, tabs or spaces. Each row connects to the next by a straight segment. A CSV may start with X,Y,Z.</p><p>Try Square at 1 A and 1 turn. The four corners at ±20 mm produce +28.28 µT along Z at the origin. Reverse the path to flip the sign. Use more points for curved wires.</p><p>Positive current follows the row order. Effective current is amperes × turns × scale. Add paths for return leads or separate coils. Their fields add. An open path omits the return current. The ideal wire has no thickness.</p></details>'+
 (o.extraLoops.length?'<h3>Imported circular loops</h3><small>Radius and Z offset are fixed. Each row has an independent current.</small>'+o.extraLoops.map(([r,z,n,I],i)=>input('loop'+i,r+' mm · Z '+z+' mm · '+n+' turns (A)',I)).join(''):'')
}
function wireChange(e){
 const el=e.target,k=el.dataset.key,w=o.wires[pathIndex]
 if(el.id==='vertices'){applyVertices();return}
 if(k==='activePath'){pathIndex=+el.value;mode(map);return}
 if(k==='closed')w.closed=el.checked
 else if(k?.startsWith('loop'))o.extraLoops[+k.slice(4)][3]=el.valueAsNumber
 else if(['amp','wind','factor'].includes(k))w[{amp:'current',wind:'turns',factor:'scale'}[k]]=el.valueAsNumber
 else return false
 hover=-1;run()
}
function applyVertices(){
 try{
   const points=parsePoints($('vertices').value)
   wireStats({points});o.wires[pathIndex].points=points
   $('vertices').setCustomValidity('');hover=-1;run()
 }catch(err){
   $('vertices').setCustomValidity(err.message);$('vertices').reportValidity()
   $('wireInfo').textContent=err.message+' Plot retains the last valid coordinates.'
 }
}
function loadCoords(){
 const pick=document.createElement('input');pick.type='file';pick.accept='.csv,.txt,.tsv'
 pick.onchange=async()=>{if(pick.files[0]){$('vertices').value=await pick.files[0].text();applyVertices()}}
 pick.click()
}
function replacePath(k){o.wires[pathIndex]=wirePreset(k);mode(map)}
function addPath(){
 if(o.wires.length>=200)return
 const w=wirePreset();w.name='Path '+(o.wires.length+1);w.current=0
 pathIndex=o.wires.push(w)-1;mode(map)
}
function reversePath(){o.wires[pathIndex].points.reverse();mode(map)}
function removePath(){if(o.wires.length>1){o.wires.splice(pathIndex,1);mode(map)}}
function wireInfo(){
 const list=o.wires.map(wireStats),s=list[pathIndex],w=o.wires[pathIndex]
 const count=list.filter(a=>!a.closed).length,dup=list.reduce((n,a)=>n+a.repeats,0)
 $('wireInfo').textContent=(s.pts.length-1)+' segments · '+fmt(w.current*w.turns*w.scale)+' A·turns · '+(s.closed?'closed':'open')+'. '+(count?count+' open path(s) in model. ':'')+(dup?dup+' consecutive duplicates skipped.':'')
}
function drawWirePaths(P,lines){
 const markers=[]
 o.wires.forEach((w,i)=>{
   let pts=wireStats(w).pts.map(P),I=w.current*w.scale*w.turns
   for(let j=1;j<pts.length;j++){
     let a=pts[j-1],b=pts[j]
     lines.push([(a[2]+b[2])/2,a,b,i===pathIndex?4:2,i===pathIndex?24:205])
     if(i===pathIndex&&I&&Math.hypot(a[0]-b[0],a[1]-b[1])>22)markers.push(I>0?[a,b]:[b,a])
   }
 })
 return markers
}
function arrows(c,markers){
 for(let [a,b] of markers){
   c.save();c.translate((a[0]+b[0])/2,(a[1]+b[1])/2);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]))
   c.fillStyle='#ffedaa';c.beginPath();c.moveTo(7,0);c.lineTo(-5,-5);c.lineTo(-5,5);c.fill();c.restore()
 }
}
function series(){
 if(!o.grad)return map?[o.component]:[3,0,1,2]
 const i=o.gradIndex
 return !map&&i>=9?[4+3*(i-9),5+3*(i-9),6+3*(i-9)]:[4+i]
}
function gradientControls(){
 $('quantity').value=o.grad?'Gradient':'Field'
 $('gradTools').hidden=!o.grad
 $('gradH').value=o.diffStep
 const choices=map?gradNames:gradNames.concat(dirs.map(a=>'All derivatives of B'+a))
 $('gradSelect').innerHTML=choices.map((n,i)=>'<option value="'+i+'" '+(o.gradIndex===i?'selected':'')+'>'+n+'</option>').join('')
 $('plotTitle').textContent=o.grad?'Field gradient':'Magnetic field'
}
function selectGradient(){
 o.grad=$('quantity').value==='Gradient';o.gradIndex=+$('gradSelect').value;o.diffStep=o.grad?$('gradH').valueAsNumber:(o.diffStep>0?o.diffStep:.01)
 hover=-1;run()
}
function seriesLabel(j){return j<4?names[j]:gradNames[j-4]}
function ink(j){return j<4?colors[j]:colors[(j-4)%3]}
function legendHTML(){
 const key=map&&!o.grad?'<select aria-label="Field component" onchange="o.component=+this.value;plot()">'+names.map((n,i)=>'<option value="'+i+'" '+(o.component===i?'selected':'')+'>'+n+'</option>').join('')+'</select>':series().map(j=>'<span style="color:'+ink(j)+'">━ '+seriesLabel(j)+'</span>').join('')
 return key+'<small>'+(o.grad?'µT/mm':'µT')+'</small><small class="push">'+(map===2?nx+' × '+ny+' × '+o.nZ+' · CSV includes all slices':(map?nx+' × ':'')+nx+' points · '+fmt((map?o.size:Math.abs(o.end-o.start))/(nx-1))+' mm spacing')+'</small>'
}
function readSample(row){
 return row.slice(0,3).map((v,i)=>axes[i]+' '+fmt(v)+' mm').concat(series().map(j=>seriesLabel(j)+' '+fmt(row[j+3])+(o.grad?' µT/mm':' µT'))).join(' · ')
}
