const $=id=>document.getElementById(id),axes='XYZ',names=['Bx','By','Bz','|B|'],colors=['#d15a24','#8644cb','#1269c7','#009481']
let cube=[],ny=0,sliceIndex=0
let o=defaults(),map=false,data=[],yaw=.68,tilt=.42,zoom=1,hover=-1,nx,valid=false
const fmt=x=>Number.isFinite(x)?Number(x.toPrecision(5)):'—'
function choose(t){pathIndex=0;pairIndex=2;o=defaults(t);$('notice').textContent='';mode(false);view(t==='Helmholtz'?-.63:.68,t==='Halbach'?1.18:.42)}
function mode(m){map=m;hover=-1;form();run()}
function form(){
 $('types').innerHTML=['Solenoid','Loop','Racetrack','Magnet','Helmholtz','Halbach','CosPhi','Birdcage','Wire'].map((t,i)=>'<button class="'+(o.type===t?'on':'')+'" onclick="choose(\''+t+'\')"><svg width="48" height="32" fill="none" stroke="currentColor" stroke-width="1.5">'+[
 [6,11,16,21,26].map(y=>'<ellipse cx="24" cy="'+y+'" rx="15" ry="5"/>').join(''),
 '<ellipse cx="24" cy="12" rx="18" ry="7"/><ellipse cx="24" cy="21" rx="18" ry="7"/>',
 '<rect x="3" y="6" width="42" height="21" rx="11"/><rect x="7" y="10" width="34" height="13" rx="7"/>',
 '<path d="M7 9L25 3L41 9V24L24 30L7 24Z M7 9L24 16L41 9M24 16V30" fill="#51c5bf44"/>',
 '<g transform="rotate(-23 24 16)"><ellipse cx="16" cy="16" rx="8" ry="13"/><ellipse cx="32" cy="16" rx="8" ry="13"/><path stroke-dasharray="3 2" d="M2 16H46"/></g>',
 '<circle cx="24" cy="16" r="12" stroke-width="7" stroke-dasharray="7 2.425"/>',
 '<path d="M6 22V10Q24 -2 42 10V22Q24 34 6 22ZM12 20V12Q24 4 36 12V20Q24 28 12 20Z"/>',
 '<ellipse cx="24" cy="6" rx="17" ry="4"/><ellipse cx="24" cy="26" rx="17" ry="4"/><path d="M7 6V26M15 9V29M24 10V30M33 9V29M41 6V26"/>',
 '<path d="M4 23L12 6H37L43 25H19L21 14H30M27 10L32 14L27 18"/>'
 ][i]+'</svg>'+(t==='Helmholtz'?'3D Helmholtz':t==='CosPhi'?'Cos φ':t==='Wire'?'Custom wire':t)+'</button>').join('')
 const input=(k,name,v=o[k])=>'<label>'+name+'<input type="number" step="any" data-key="'+k+'" value="'+Number(v)+'"></label>'
 const select=(k,name,opts)=>'<label>'+name+'<select data-key="'+k+'">'+opts.map(x=>'<option '+(o[k]===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'
 const fields=s=>'<div class="fields">'+s+'</div>'
 const dims={inner:'Inner R',outer:'Outer R',length:'Length',span:'Span',width:'Width',height:'Height'}
 let s=fields(input('current','Current (A)')+(o.type==='Loop'?'':input('turns','Turns')))
 const triple=(keys,labels)=>'<div class="fields triple">'+keys.map((k,i)=>input(k,labels[i])).join('')+'</div>'
 if(o.type==='Wire')s=wireForm(input,fields)
 else if(o.type==='Halbach')s=halForm(input,fields,select)
 else if(isCylinder(o))s=cylinderForm(input,fields)
 else if(o.type==='Helmholtz')s=helmForm()
 else if(o.type==='Magnet'){
 s='<h3>Cuboid · mm</h3>'+triple(['dx','dy','dz'],['Size X','Size Y','Size Z'])+input('br','Remanence Br (T)')+'<h3>Magnetization direction</h3>'+triple(['mx','my','mz'],['X','Y','Z'])+'<small>Direction is normalized. Surface samples are blank.</small>'
 }
 else if(o.type==='Loop')s+=o.rows.map((r,i)=>'<div class="trio">'+r.map((v,j)=>input(i+','+j,['R (mm)','Z (mm)','Turns'][j],v)).join('')+'<button aria-label="Remove loop" '+(o.rows.length===1?'disabled':'')+' onclick="o.rows.splice('+i+',1);mode(map)">×</button></div>').join('')+'<button onclick="o.rows.push([15,0,1]);mode(map)">+ Add loop</button>'
 else s+=fields((o.type==='Solenoid'?['inner','outer','length']:['length','span','width','height']).map(k=>input(k,dims[k]+' (mm)')).join('')+input('mesh','Samples / side')+(o.type==='Racetrack'?input('arcs','Segments / bend'):''))
 const volumeFields=triple(['vX','vY','vZ'],['X (mm)','Y (mm)','Z (mm)'])+triple(['nX','nY','nZ'],['X points','Y points','Z points'])+(o.type==='Magnet'?'<button onclick="nearField()">Fit volume to magnet</button>':'')
 $('form').innerHTML=map===2?s+'<hr><h2>Volume probe</h2>'+volumeFields:s+'<hr><h2>'+(map?'Planar':'Linear')+' probe</h2>'+fields(map?select('plane','Plane',['XY','XZ','YZ'])+input('offset','Offset (mm)')+input('size','Side (mm)')+input('pitch','Step (mm)'):select('axis','Axis',[...axes])+input('step','Step (mm)')+input('start','Start (mm)')+input('end','End (mm)'))+'<small>Results update on Enter or when you leave a field.</small>'
 $('linear').className=map?'':'on';$('volume').className=map===2?'on':'';$('sliceBox').hidden=map!==2;$('planar').className=map===true?'on':''
}
$('form').onchange=e=>{
 if(o.type==='Wire'&&wireChange(e)!==false)return
 if(o.type==='Halbach')$('notice').textContent=''
 if(e.target.dataset.pair){editPair(e.target);return}
 let k=e.target.dataset.key,v=e.target.tagName==='SELECT'?e.target.value:e.target.valueAsNumber
 if(k==='law'){o.law=v;mode(map);return}
 if(k==='fitBlocks'){o.fitBlocks=e.target.checked;mode(map);return}
 if(k.includes(',')){let [i,j]=k.split(',');o.rows[i][j]=v}else o[k]=v
 hover=-1;run()
}
function check(a,msg){if(!a)throw Error(msg)}
function validate(a){
 if(a.type==='Wire')validWires(a)
 check(typeof a.grad==='boolean'&&Number.isInteger(a.gradIndex)&&a.gradIndex>=0&&a.gradIndex<12&&Number.isFinite(a.diffStep)&&a.diffStep>0,'Choose a positive gradient step h in mm.')
 if(a.type==='Halbach'){
 check(Number.isInteger(a.blocks)&&a.blocks>=4&&a.blocks<=120&&Number.isInteger(a.rings)&&a.rings>=1&&a.rings<=10&&a.blocks*a.rings<=360,'Use 4–120 blocks per ring, 1–10 rings, up to 360 blocks total.')
 check(['Dipole','Custom'].includes(a.law)&&typeof a.fitBlocks==='boolean'&&a.rad>a.depth/2&&a.depth>0&&a.blockZ>0&&a.clearance>=0&&halWidth(a)>0,'Check positive dimensions and non-negative ring gap. Radius must exceed half the block depth.')
 check(halWidth(a)<=(2*a.rad-a.depth)*Math.tan(Math.PI/a.blocks)+1e-10,'Block edges overlap. Reduce width, increase radius or enable automatic width.')
 }
 if(isCylinder(a)){
 check(a.diameter>0&&a.axial>0&&Number.isInteger(a.chords)&&a.chords>=24&&a.chords<=360,'Use positive dimensions and 24–360 chords per circle.')
 if(a.type==='CosPhi')check(Number.isInteger(a.saddles)&&a.saddles>=1&&a.saddles<=20&&a.endPitch>0&&a.axial>2*(a.saddles-1)*a.endPitch,'Choose 1–20 turns per half and a positive pitch that leaves a positive inner length.')
 else check(Number.isInteger(a.rungs)&&a.rungs>=4&&a.rungs<=128&&a.rungs%2===0,'Choose an even rung count from 4 to 128.')
 }
 if(a.type==='Helmholtz'){
 check(Array.isArray(a.pairs)&&a.pairs.length===3&&a.pairs.every(p=>p&&['Circular','Square','Rectangular'].includes(p.shape)&&['enabled','reverse','auto'].every(k=>typeof p[k]==='boolean')&&['radius','width','height','separation','current','turns'].every(k=>Number.isFinite(p[k]))&&Math.min(p.radius,p.width,p.height,p.separation,p.turns)>0&&Number.isInteger(p.turns)),'Enter positive coil dimensions, separation and whole turns. Current can be signed.')
 check(a.pairs.some(p=>p.enabled),'Enable at least one pair.')
 }
 check(Math.min(a.dx,a.dy,a.dz)>0&&a.br>=0&&Math.hypot(a.mx,a.my,a.mz)>0,'Use positive magnet dimensions, non-negative remanence and a nonzero direction.')
 check(Math.min(a.vX,a.vY,a.vZ)>0&&[a.nX,a.nY,a.nZ].every(n=>Number.isInteger(n)&&n>=2),'Use positive volume sizes and at least two points per axis.')
 check(['Loop','Solenoid','Racetrack','Magnet','Helmholtz','Halbach','CosPhi','Birdcage','Wire'].includes(a.type)&&[...axes].includes(a.axis)&&['XY','XZ','YZ'].includes(a.plane)&&[0,1,2,3].includes(a.component),'Invalid model')
 for(let [k,v] of Object.entries(defaults()))if(typeof v==='number')check(Number.isFinite(a[k]),'Enter a number for '+k)
 check(Array.isArray(a.rows)&&a.rows.length&&a.rows.length<=100&&a.rows.every(r=>Array.isArray(r)&&r.length===3&&r.every(Number.isFinite)&&r[0]>0),'Use 1–100 loop rows with positive radii.')
 check(a.inner>0&&a.outer>a.inner&&a.length>0&&a.span>a.width&&a.width>0&&a.height>0,'Check positive dimensions, outer > inner and span > width.')
 check(Number.isInteger(a.mesh)&&a.mesh>=1&&a.mesh<=32&&Number.isInteger(a.arcs)&&a.arcs>=2&&a.arcs<=256,'Use 1–32 samples per side and 2–256 segments per bend.')
 check(a.step>0&&a.pitch>0&&a.size>0&&a.end!==a.start,'Use positive steps and side length, and distinct endpoints.')
}
function probe(u,v=0){
 let p=[0,0,0]
 if(!map)p[axes.indexOf(o.axis)]=u
 else p=[...axes].map(k=>k===o.plane[0]?u:k===o.plane[1]?v:o.offset)
 return p
}
function nearField(){
 let size=6*Math.max(o.dx,o.dy,o.dz)
 Object.assign(o,{vX:size,vY:size,vZ:size,nX:31,nY:31,nZ:31});mode(2)
}
function showSlice(k){
 sliceIndex=k;hover=-1
 $('slice').max=o.nZ-1;$('slice').value=k
 data=cube.slice(k*nx*ny,(k+1)*nx*ny)
 $('sliceLabel').textContent='XY slice '+(k+1)+' / '+o.nZ+'   ·   Z = '+fmt(data[0][2])+' mm'
 if(valid){draw();plot()}
}
function run(){
 if(map&&o.gradIndex>=9)o.gradIndex=(o.gradIndex-9)*3
 gradientControls()
 $('comparison').hidden=true;valid=false;$('pairSummary').hidden=true;$('exporter').disabled=true;$('error').hidden=true
 try{
 validate(o)
 let count=(map?o.size/o.pitch:Math.abs(o.end-o.start)/o.step)
 nx=Math.ceil(count-1e-10)+1;nx=Math.max(2,nx)
 ny=nx
 if(map===2){nx=o.nX;ny=o.nY}
 let total=map===2?nx*ny*o.nZ:map?nx*nx:nx,cost=o.type==='Wire'?o.wires.reduce((s,w)=>s+w.points.length,0)+o.extraLoops.length*4:o.type==='Halbach'?o.blocks*o.rings*55:isCylinder(o)?cylindricalPaths(o).reduce((n,p)=>n+p.points.length-1,0):o.type==='Magnet'?10:o.type==='Loop'?o.rows.length:o.mesh**2*(o.type==='Racetrack'?2*(o.arcs+1):4)
 check(total<=100000&&total*cost*(o.grad?7:1)<=70000000,'Too many samples. Reduce grid counts or increase the step.')
 let B=solver(o);data=[]
 for(let i=0;i<total;i++){
 let u=i%nx/(nx-1),v=Math.floor(i/nx)/(nx-1)
 let p=map===2?[(u-.5)*o.vX,((Math.floor(i/nx)%ny)/(ny-1)-.5)*o.vY,(Math.floor(i/(nx*ny))/(o.nZ-1)-.5)*o.vZ]:map?probe((u-.5)*o.size,(v-.5)*o.size):probe(o.start+(o.end-o.start)*u)
 let base=B(...p);data.push([...p,...base,...(o.grad?tensor(B,p,o.diffStep,base):[])])
 }
 if(map===2){cube=data;showSlice(Math.floor(o.nZ/2))}
 if(o.type==='Wire')wireInfo()
 const B0=B(0,0,0)
 if(o.type==='Halbach'||isCylinder(o))arraySummary(B0)
 else if(o.type==='Helmholtz')helmSummary(B0)
 let origin=B0[3]
 $('center').textContent=origin>=1e5?fmt(origin/1e6)+' T':fmt(origin)+' µT'
 $('legend').innerHTML=legendHTML()
 valid=true;$('exporter').disabled=false;refreshLines(B);plot()
 }catch(e){$('error').hidden=false;$('error').textContent=e.message;for(let id of ['scene','chart'])$(id).width=$(id).width;$('center').textContent='—';$('readout').textContent='';$('legend').innerHTML=''}
}
function canvas(id){
 let el=$(id),d=devicePixelRatio,w=el.clientWidth,h=el.clientHeight
 el.width=w*d;el.height=h*d;let c=el.getContext('2d');c.scale(d,d);return [c,w,h]
}
function view(a,b){yaw=a;tilt=b;zoom=1;draw()}
function draw(){
 if(!valid)return
 let [c,w,h]=canvas('scene'),r=extent(o),s=zoom*Math.min(w*.32,h*.29)/($('showLines').checked?r*1.33:o.type==='Magnet'?r*1.35:r)
 let ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(tilt),sb=Math.sin(tilt)
 function P([x,y,z]){let t=sa*x+ca*y;return [w/2+s*(ca*x-sa*y),h*.51+s*(sb*t-cb*z),cb*t+sb*z]}
 function path(p,color,b=1){c.beginPath();for(let v of p)c.lineTo(v[0],v[1]);c.lineWidth=b;c.strokeStyle=color;c.stroke()}
 for(let i=-16;i<=16;i++)for(let j of [0,1])path([-16,16].map(k=>P([(j?i:k)*r/3,(j?k:i)*r/3,-r*1.14])),'#86a8c21c')
 let lines=[]
 function wire(p,d,hue=24){
 let a=p.map(P)
 a.forEach((v,i)=>{let b=a[(i+1)%a.length];lines.push([(v[2]+b[2])/2,v,b,d,hue])})
 }
 function circ(a,z,d){wire(Array.from({length:120},(_,i)=>[a*Math.cos(i*tau/120),a*Math.sin(i*tau/120),z]),d)}
 let markers=[]
 if(o.type==='Wire'){
   markers=drawWirePaths(P,lines)
   for(let [a,z] of o.extraLoops)circ(a,z,3)
 }
 else if(o.type==='Halbach')drawHalbach(c,P)
 else if(isCylinder(o)){
   for(const {points,I,leg} of cylindricalPaths(o)){
     const hue=Math.abs(I)<1e-12?205:I>0?24:194
     for(let j=1;j<points.length;j++){
       let a=P(points[j-1]),b=P(points[j])
       lines.push([(a[2]+b[2])/2,a,b,Math.abs(I)<1e-12?1:leg?4:3,hue])
     }
   }
 }
 else if(o.type==='Helmholtz'){
   o.pairs.forEach((p,i)=>{
     if(!p.enabled)return
     const gap=pairGap(p)
     for(const z of [-gap/2,gap/2]){
       let points=pairPath(p,z)
       if(points.length===4)points=points.flatMap((v,k)=>Array.from({length:48},(_,j)=>v.map((x,l)=>x+(points[(k+1)%4][l]-x)*j/48)))
       wire(points.map(([u,v,t])=>i===0?[t,u,v]:i===1?[v,t,u]:[u,v,t]),5.5,[17,156,213][i])
     }
   })
 }
 else if(o.type==='Magnet')drawMagnet(c,P,r)
 else if(o.type==='Loop')for(let [a,z] of o.rows)circ(a,z,6)
 else{
 let sol=o.type==='Solenoid',L=sol?o.length:o.height,D=sol?o.outer-o.inner:o.width
 let nz=Math.min(32,Math.max(2,Math.round(s*L/7))),nr=Math.min(10,Math.max(2,Math.round(D*s/7)))
 for(let i=0;i<=nz;i++)for(let j=0;j<=nr;j++){
 if(i&&i<nz&&j&&j<nr)continue
 let z=L*(i/nz-.5),d=Math.max(3,Math.min(11,s*L/nz*.95))
 if(sol)circ(o.inner+D*j/nr,z,d);else wire(track(o,o.span/2+D*(j/nr-.5),z,o.arcs),d)
 }}
 c.lineCap='round'
 for(let [z,a,b,d,hue] of lines.sort((a,b)=>a[0]-b[0])){
 let l=51+13*z/r
 path([a,b],'hsl('+hue+' 55% 22%)',d+1);path([a,b],'hsl('+hue+' 84% '+l+'%)',d)
 path([a,b].map(([x,y])=>[x,y-d*.22]),'#ffdeb480',d*.22)
 }
 arrows(c,markers)
 if($('showLines').checked)drawLines(c,P)
 c.setLineDash([6,5])
 if(map===2)drawBox(c,P,[o.vX/2,o.vY/2,o.vZ/2],false)
 let p=map?[0,nx-1,data.length-1,data.length-nx,0].map(i=>P(data[i])):[P(data[0]),P(data.at(-1))]
 if(map){c.beginPath();p.forEach(v=>c.lineTo(...v.slice(0,2)));c.fillStyle='#39ead625';c.fill()}
 path(p,'#49efd7',2);c.setLineDash([])
 for(let v of hover>=0?[P(data[hover])]:p){c.fillStyle='#7dffec';c.beginPath();c.arc(v[0],v[1],4,0,tau);c.fill()}
 for(let i=0;i<3;i++){let q=[0,0,0];q[i]=26/s;let [x,y]=P(q);x+=51-w/2;y+=106-h*.51;let col=['#ff977f','#69e7c7','#8ac6ff'][i];path([[51,106],[x,y]],col,2);c.fillStyle=col;c.font='12px system-ui';c.fillText(axes[i],x+3,y-3)}
}
let drag
$('scene').onpointerdown=e=>{drag=e;$('scene').setPointerCapture(e.pointerId)}
$('scene').onpointermove=e=>{if(drag){yaw+=(e.clientX-drag.clientX)/120;tilt=Math.max(-pi/2,Math.min(pi/2,tilt+(e.clientY-drag.clientY)/120));drag=e;draw()}}
$('scene').onlostpointercapture=()=>drag=null
$('scene').onwheel=e=>{e.preventDefault();zoom=Math.min(5,Math.max(.0001,zoom*Math.exp(-e.deltaY*.001)));draw()}
let hit
function plot(){
 if(!valid)return
 let [c,w,h]=canvas('chart'),l=70,t=18,H=h-62,W=w-l-30
 let lo=Infinity,hi=-Infinity
 const selected=series()
 for(let row of data)for(let v of selected.map(j=>row[3+j]))if(isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
 if(!isFinite(lo)){lo=0;hi=1}
 if(hi===lo){lo-=.5;hi+=.5}
 function label(text,x,y,align='center'){c.textAlign=align;c.font='11px system-ui';c.fillStyle='#51667b';c.fillText(text,x,y)}
 if(!map){
 let X=i=>l+W*i/(nx-1),Y=v=>t+H*(hi-v)/(hi-lo)
 for(let i=0;i<=4;i++){
 let y=t+H*i/4;c.fillStyle='#e3eaf0';c.fillRect(l,y,W,1)
 label(fmt(hi-(hi-lo)*i/4),l-8,y+4,'right')
 label(fmt(o.start+(o.end-o.start)*i/4),l+W*i/4,t+H+17)
 }
 label(o.axis+' (mm)',l+W/2,h-6)
 for(let j of selected){
 c.beginPath();let gap=true;data.forEach((v,i)=>{if(isFinite(v[j+3])){c[gap?'moveTo':'lineTo'](X(i),Y(v[j+3]));gap=false}else gap=true})
 c.strokeStyle=ink(j);c.lineWidth=j===3?4:2;c.stroke()
 }
 hit=(x,y)=>Math.round((x-l)/W*(nx-1))
 if(hover>=0){c.fillStyle='#577087';c.fillRect(X(hover),t,1,H)}
 }else{
 H=Math.min(H,w-155);l=w/2-H/2-14
 let volume=map===2,plane=volume?'XY':o.plane,sx=volume?o.vX:o.size,sy=volume?o.vY:o.size
 let Wp=Math.min(w-155,H*sx/sy);H=Math.min(H,Wp*sy/sx);l=w/2-Wp/2-14
 let d=Wp/nx,dy=H/ny
 function color(v){return 'hsl('+(233-208*v)+' 79% '+(24+41*v)+'%)'}
 data.forEach((a,i)=>{let v=a[3+selected[0]];c.fillStyle=isFinite(v)?color((v-lo)/(hi-lo)):'#ddd';c.fillRect(l+i%nx*d,t+H-(Math.floor(i/nx)+1)*dy,d+.5,dy+.5)})
 for(let i=0;i<H;i++){c.fillStyle=color(1-i/H);c.fillRect(l+Wp+12,t+i,10,1)}
 for(let i of [0,.5,1]){
 label(fmt(sx*(i-.5)),l+i*Wp,t+H+15);label(fmt(sy*(i-.5)),l-6,t+H*(1-i)+4,'right');label(fmt(lo+i*(hi-lo)),l+Wp+27,t+H*(1-i)+4,'left')
 }
 label(plane[0]+' horizontal · '+plane[1]+' vertical (mm)',l+Wp/2,t+H+33)
 hit=(x,y)=>x<l||x>=l+Wp||y<=t||y>t+H?-1:Math.floor((x-l)/d)+nx*Math.floor((t+H-y)/dy)
 }
 $('readout').textContent=hover<0?'Move over the plot to inspect a sample':readSample(data[hover])
}
$('chart').onmousemove=e=>{if(valid){let i=hit(e.offsetX,e.offsetY);hover=i>=0&&i<data.length?i:-1;plot();draw()}}
$('chart').onmouseleave=()=>{hover=-1;plot();draw()}
function download(n,s){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'application/octet-stream'}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function csv(){download(o.grad?'gradients.csv':'field.csv',['x_mm,y_mm,z_mm,Bx_uT,By_uT,Bz_uT,Babs_uT'+(o.grad?','+dirs.flatMap(i=>dirs.map(j=>'dB'+i+'_d'+j+'_uT_per_mm')).join(','):''),...(map===2?cube:data).map(r=>r.map(v=>isFinite(v)?v:'').join(','))].join('\n'))}
$('file').onchange=async e=>{
 let f=e.target.files[0];if(!f)return
 try{
 let t=await f.text(),b=/\.biot$/i.test(f.name),a=b?{o:biot(t),map:false}:JSON.parse(t)
 a.o={...defaults(),...a.o};validate(a.o);pathIndex=0;o=a.o;$('notice').textContent=f.name+(o.assumed?' · Empty material assignment. Using the only hard material in this file.':'')+(b?o.type==='Wire'?' · Independent path currents in A. Coordinates in mm. Probe settings reset.':' · Dimensions converted to mm. New planar settings.':'');mode(a.map===2||(b&&o.type==='Magnet'&&/^Volumetric /m.test(t))?2:!!a.map);view(.68,.42)
 }catch(err){alert('Cannot import this model. '+err.message)}
 e.target.value=''
}
window.onresize=()=>{draw();plot()}

function drawBox(c,P,a,solid,polar=null){
 const faces=[]
 for(let i=0;i<3;i++)for(let sign of [-1,1]){
   const j=(i+1)%3,k=(i+2)%3
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
     let p=[];p[i]=a[i]*sign;p[j]=a[j]*u;p[k]=a[k]*v;return P(p)
   })
   faces.push({corners,z:corners.reduce((z,p)=>z+p[2],0),i,sign})
 }
 c.save()
 for(let {corners,z,i,sign} of faces.sort((a,b)=>a.z-b.z)){
   if(solid&&z<0)continue
   c.beginPath();for(let [x,y] of corners)c.lineTo(x,y);c.closePath()
   if(solid){
     let m=sign*(polar?polar[i]:[o.mx,o.my,o.mz][i]/Math.hypot(o.mx,o.my,o.mz))
     c.fillStyle=Math.abs(m)<1e-8||!o.br?['#72869d','#9fb4ca','#d8e6f4'][i]:m>0?'#eb694e':'#337fe8'
     c.fill()
   }
   c.strokeStyle=solid?'#f4fafed0':'#6fffe366';c.stroke()
 }
 c.restore()
}
function drawMagnet(c,P,r){
 drawBox(c,P,[o.dx/2,o.dy/2,o.dz/2],true)
 if(!o.br)return
 let [x,y]=P([0,0,0]),[u,v]=P([o.mx,o.my,o.mz].map(t=>1.48*r*t/Math.hypot(o.mx,o.my,o.mz)))
 c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
 let d=Math.hypot(u-x,v-y)
 c.fillStyle='#ffda65';c.strokeStyle='#ffda65';c.lineWidth=3;c.shadowColor='#17283f';c.shadowBlur=5
 c.beginPath();c.arc(0,0,4,0,tau);c.fill()
 if(d>10){
 c.beginPath();c.moveTo(0,0);c.lineTo(d-9,0);c.stroke()
 c.beginPath();c.moveTo(d,0);c.lineTo(d-13,6);c.lineTo(d-13,-6);c.fill()
 }
 c.restore()
}

let pairIndex=2
const pairColors=['#ed7137','#129a76','#3383db']
function helmForm(){
 const p=o.pairs[pairIndex],i=pairIndex
 const field=(k,label)=>'<label>'+label+'<input type="number" step="'+(k==='turns'?1:'any')+'" data-pair="'+k+'" value="'+Number(p[k])+'"></label>'
 const toggle=(k,label)=>'<label class="toggle"><input type="checkbox" data-pair="'+k+'" '+(p[k]?'checked':'')+'>'+label+'</label>'
 const buttons=o.pairs.map((a,j)=>'<button style="--ink:'+pairColors[j]+'" class="'+(j===i?'on':'')+'" onclick="pairIndex='+j+';form()">'+axes[j]+' pair<small>'+(a.enabled?fmt(a.current)+' A':'Off')+'</small></button>').join('')
 const shape='<label>Geometry<select data-pair="shape">'+['Circular','Square','Rectangular'].map(x=>'<option '+(p.shape===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'
 const dim=p.shape==='Circular'?field('radius','Radius (mm)'):p.shape==='Square'?field('width','Side (mm)'):field('width',axes[(i+1)%3]+' width (mm)')+field('height',axes[(i+2)%3]+' height (mm)')
 return '<div id="pairTabs">'+buttons+'</div><div class="row"><button onclick="enablePairs(false)">Only '+axes[i]+'</button><button onclick="enablePairs(true)">All axes</button><button onclick="nvPair()">NV preset</button></div>'+
 toggle('enabled','Enable '+axes[i]+' pair')+shape+'<div class="fields">'+dim+field('turns','Turns / coil')+field('current','Current (A)')+'</div>'+
 toggle('auto','Automatic Helmholtz spacing')+(p.auto?'':field('separation','Centre separation (mm)'))+
 '<small id="gapHint">Coil centres at '+axes[i]+' = ±'+fmt(pairGap(p)/2)+' mm<br>Separation '+fmt(pairGap(p))+' mm</small>'+
 toggle('reverse','Anti-Helmholtz · oppose currents')+
 '<small>Each tab edits one pair. Enabled pairs contribute to the total field.</small>'
}
function editPair(el){
 $('notice').textContent=''
 let p=o.pairs[pairIndex],k=el.dataset.pair
 if(k==='auto'&&!el.checked)p.separation=Number(helmGap(p).toPrecision(10))
 p[k]=el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value:el.valueAsNumber
 if(el.type==='number'){
   hover=-1;run()
   $('gapHint').innerHTML='Coil centres at '+axes[pairIndex]+' = ±'+fmt(pairGap(p)/2)+' mm<br>Separation '+fmt(pairGap(p))+' mm'
   $('pairTabs').children[pairIndex].querySelector('small').textContent=p.enabled?fmt(p.current)+' A':'Off'
 }else mode(map)
}
function enablePairs(all){
 $('notice').textContent=''
 o.pairs.forEach((p,j)=>p.enabled=all||j===pairIndex)
 if(!all)o.axis=axes[pairIndex]
 mode(map)
}
function nvPair(){
 choose('Helmholtz')
 o.start=-62.5;o.end=62.5;o.step=1
 enablePairs(false)
 $('notice').textContent='NV preset · Z pair, 50 mm radius and separation, 200 turns per coil at 1 A.'
}
function helmSummary(b){
 const box=$('pairSummary')
 box.hidden=false
 box.innerHTML=o.pairs.map((p,i)=>'<div style="--ink:'+pairColors[i]+'"><small>B'+axes[i].toLowerCase()+' at origin</small><b>'+fmt(Math.abs(b[i])<1e-10?0:b[i])+' µT</b><small>'+(p.enabled?p.shape+' · '+fmt(pairGap(p))+' mm gap':'Pair off')+'</small></div>').join('')
 const points=map===2?cube:data
 let delta=0,used=0
 for(const a of points)if(Number.isFinite(a[6])){delta=Math.max(delta,Math.abs(a[6]-b[3]));used++}
 box.innerHTML+='<small>Peak |B| change from centre over '+used+' finite samples: '+fmt(delta)+' µT'+(b[3]>1e-10?' ('+fmt(1e6*delta/b[3])+' ppm)':'')+'</small>'
}
let traces=[]
function refreshLines(B){
 if(!valid)return
 traces=[]
 if($('showLines').checked){
   let axis=o.type==='Helmholtz'?o.pairs.findIndex(p=>p.enabled&&p.current):2
   let density=Number($('density').value)
   let radius=extent(o)
   if(o.type==='Halbach'){radius=Math.min(radius,1.3*(o.rad-o.depth/2));if(o.blocks*o.rings>64)density=3}
   if(isCylinder(o))radius=Math.min(radius,o.diameter*.7)
   traces=fieldTraces(B||solver(o),radius,density,Math.max(0,axis))
   $('traceHint').textContent=traces.length?('Gold arrows follow B'+(density<Number($('density').value)?' · Low density for large arrays':' · spacing is illustrative')):'No field at seed points'
 }else $('traceHint').textContent='Arrows show the direction of B'
 draw()
}
function drawLines(c,P){
 c.save();c.lineJoin='round'
 for(let path of traces){
   let points=path.map(P)
   c.strokeStyle='#ffdc78aa';c.lineWidth=1.25;c.beginPath()
   for(let [x,y] of points)c.lineTo(x,y)
   c.stroke()
   let length=0
   for(let i=1;i<points.length;i++){
     let [x,y]=points[i],dx=x-points[i-1][0],dy=y-points[i-1][1]
     length+=Math.hypot(dx,dy)
     if(length<38||Math.hypot(dx,dy)<.6)continue
     length=-45
     c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));c.fillStyle='#ffe394'
     c.beginPath();c.moveTo(4,0);c.lineTo(-4,-3);c.lineTo(-2,0);c.lineTo(-4,3);c.fill();c.restore()
   }
 }
 c.restore()
}
mode(false)
if(location.hash==='#wire')choose('Wire')

function isCylinder(a){return a.type==='CosPhi'||a.type==='Birdcage'}
function halForm(input,fields,select){
 return '<button id="optOpen" onclick="openOptimizer()">Optimize for NV diamond</button>'+(previousArray?'<button onclick="restoreArray()">Undo optimization</button>':'')+'<h3>Halbach · block positions</h3><div class="row">'+[30,20,10,5].map(a=>'<button onclick="spacingPreset('+a+')">'+a+'°</button>').join('')+'</div>'+
 fields(input('blocks','Blocks / ring')+input('rad','Radius (mm)')+input('depth','Radial size (mm)')+input('blockZ','Axial size (mm)'))+
 '<label class="toggle"><input type="checkbox" data-key="fitBlocks" '+(o.fitBlocks?'checked':'')+'>Auto-fit tangential width</label>'+
 (o.fitBlocks?'':input('blockWidth','Tangential width (mm)'))+
 '<h3>Magnetization</h3>'+select('law','Rotation law',['Dipole','Custom'])+
 fields(input('br','Remanence (T)')+input('phase','Offset (°)')+(o.law==='Custom'?input('angleStep','Step / block (°)'):''))+
 '<div id="spacing"></div><button onclick="compareGaps()">Compare 30°, 20°, 10° and 5°</button>'+
 '<h3>Axial stack</h3>'+fields(input('rings','Rings')+input('clearance','Ring gap (mm)')+input('stagger','Stagger (° / ring)'))+
 '<button onclick="stackExample()">Try two rings · 10 mm cube</button><p></p><small>Radius reaches the block centres. Gold arrows show magnetization. Use Top to see the rotation.</small>'
}
function stackExample(){
 o=defaults('Halbach');o.rings=2;o.clearance=6.5
 $('notice').textContent='Two-ring example · 18 blocks per ring, 6.5 mm gap, 1 mm sample spacing.'
 mode(2);view(.68,.46)
}
function spacingPreset(a){
 $('notice').textContent=''
 o.blocks=360/a;o.fitBlocks=true;o.law='Dipole';mode(map)
}
function cylinderForm(input,fields){
 let saddle=o.type==='CosPhi'
 return '<h3>'+(saddle?'Cos φ · saddle winding':'Birdcage · sinusoidal mode')+'</h3>'+
 fields(input('diameter','Diameter (mm)')+input('axial','Length (mm)')+
 (saddle?input('saddles','Turns / half')+input('endPitch','End pitch (mm)'):input('rungs','Rungs'))+
 input('current',saddle?'Current (A)':'Peak current (A)')+input('phase',saddle?'Rotation (°)':'Mode angle (°)')+input('chords','Chords / circle'))+
 '<small>'+(saddle?'MagLab saddle layout with closed filament paths. Copper and blue distinguish opposite halves.':'Rung current = I₀ cos(φ − α). Copper and blue mark opposite current signs. Ideal field snapshot only. RF tuning and loading are excluded.')+'</small>'
}
function arraySummary(b){
 if(o.type==='Halbach'){
  let inc=o.law==='Dipole'?720/o.blocks:o.angleStep
  $('spacing').textContent='Position step '+fmt(360/o.blocks)+'° · Magnetization step '+fmt(inc)+'° · Width '+fmt(halWidth(o))+' mm'+(Math.abs(Math.sin(inc*o.blocks*radians/2))>1e-8?' · Unequal final step at seam':'')
 }
 const box=$('pairSummary'),points=map===2?cube:data
 let max=0,vec=0,n=0
 for(let r of points)if(Number.isFinite(r[6])){
   max=Math.max(max,Math.abs(r[6]-b[3]))
   vec=Math.max(vec,Math.hypot(r[3]-b[0],r[4]-b[1],r[5]-b[2]));n++
 }
 box.hidden=false
 box.innerHTML=Array.from(axes,(a,i)=>'<div style="--ink:'+pairColors[i]+'"><small>B'+a.toLowerCase()+' at origin</small><b>'+fmt(Math.abs(b[i])<1e-8?0:b[i])+' µT</b></div>').join('')+
 '<small>'+n+' / '+points.length+' finite probe samples · '+(b[3]>1e-8&&n?'Peak deviation from centre · magnitude '+fmt(max*1e6/b[3])+' ppm · vector '+fmt(vec*1e6/b[3])+' ppm':'Relative uniformity unavailable')+'</small>'
}
function compareGaps(){
 if(!valid)return
 const box=$('comparison')
 let rows=''
 const side=Math.min(10,o.rad-o.depth/2)
 for(let a of [30,20,10,5]){
   const m={...o,blocks:360/a,law:'Dipole',fitBlocks:true}
   if(m.blocks*m.rings>360)continue
   const B=solver(m),b=B(0,0,0)[3]
   let peak=0
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)
     peak=Math.max(peak,Math.abs(B(i*side/4,j*side/4,k*side/4)[3]-b))
   rows+='<tr><td><button onclick="spacingPreset('+a+')">'+a+'°</button></td><td>'+2*a+'°</td><td>'+m.blocks+'</td><td>'+fmt(b/1000)+'</td><td>'+(b>1e-8?fmt(peak*1e6/b):'—')+'</td></tr>'
 }
 box.hidden=false
 box.innerHTML='<b>Dipole ring comparison</b><table><tr><th>Position</th><th>Rotation</th><th>Blocks / ring</th><th>Centre mT</th><th>Peak ppm</th></tr>'+rows+'</table><small>Largest change in |B| relative to the centre at 125 points in a centred '+fmt(side)+' mm cube. Width auto-fits each layout, so magnet volume varies. Select a position to apply it. Limit of 360 total blocks.</small>'
}
function drawHalbach(c,P){
 const list=halLayout(o)
 for(const m of list){
   m.project=([x,y,z])=>P([(o.rad+x)*m.c-y*m.s,(o.rad+x)*m.s+y*m.c,z+m.z])
   m.order=m.project([0,0,0])[2]
 }
 for(const m of list.sort((a,b)=>a.order-b.order)){
   const t=m.alpha-m.phi,u=Math.cos(t),v=Math.sin(t)
   drawBox(c,m.project,[o.depth/2,m.width/2,o.blockZ/2],true,[u,v,0])
   if(!o.br)continue
   let z=m.project([0,0,o.blockZ/2])[2]>=m.order?o.blockZ/2:-o.blockZ/2
   const length=.41*Math.min(o.depth,m.width)
   let [x,y]=m.project([-u*length,-v*length,z]),[X,Y]=m.project([u*length,v*length,z])
   const d=Math.hypot(X-x,Y-y),h=Math.min(5,d*.45)
   c.save();c.translate(x,y);c.rotate(Math.atan2(Y-y,X-x))
   c.strokeStyle=c.fillStyle='#ffdc61';c.shadowColor='#182941';c.shadowBlur=3;c.lineWidth=2
   c.beginPath();c.moveTo(0,0);c.lineTo(d-h/2,0);c.stroke()
   c.beginPath();c.moveTo(d,0);c.lineTo(d-h,-h*.7);c.lineTo(d-h,h*.7);c.fill();c.restore()
 }
}
