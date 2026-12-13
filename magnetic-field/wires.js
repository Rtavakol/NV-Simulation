// Coordinates in mm. Positive current follows increasing vertex index.
function wirePreset(kind='Square'){
 let p=[[-20,-20,0],[20,-20,0],[20,20,0],[-20,20,0]]
 if(kind==='Saddle')p=[[-18,-12,-15],[18,-12,-15],[18,-12,15],[18,12,15],[-18,12,15],[-18,12,-15]]
 if(kind==='Helix')p=Array.from({length:161},(_,i)=>[20*Math.cos(i*Math.PI/20),20*Math.sin(i*Math.PI/20),i/4-20].map(v=>+v.toFixed(7)))
 return {name:kind,points:p,closed:kind!=='Helix',current:1,turns:1,scale:1}
}
const equalPoint=(a,b)=>a.every((v,i)=>v===b[i])
function parsePoints(text){
 const pts=[]
 for(const [i,line] of text.split(/\r?\n/).entries()){
   const raw=line.trim()
   if(!raw||raw.startsWith('#'))continue
   const cols=raw.split(/[,;\s]+/)
   if(!pts.length&&cols.join('').toLowerCase()==='xyz')continue
   if(cols.length!==3||!cols.map(Number).every(Number.isFinite))throw Error('Row '+(i+1)+' needs three numbers in mm.')
   pts.push(cols.map(Number))
 }
 if(pts.length<2)throw Error('Enter at least two XYZ points.')
 return pts
}
function wireStats(w){
 let pts=w.points.filter((p,i,a)=>i===0||!equalPoint(p,a[i-1]))
 let repeats=w.points.length-pts.length
 if(pts.length<2)throw Error('Each path needs two different points.')
 let loop=equalPoint(pts[0],pts.at(-1))
 if(w.closed&&!loop)pts.push(pts[0])
 return {pts,repeats,closed:w.closed||loop}
}
function validWires(o){
 if(!Array.isArray(o.wires)||!o.wires.length||o.wires.length>200)throw Error('Use 1–200 wire paths.')
 let n=0
 for(const w of o.wires){
   if(typeof w.name!=='string'||typeof w.closed!=='boolean'||!Number.isFinite(w.current)||!Number.isFinite(w.scale)||!Number.isInteger(w.turns)||!w.turns||!Array.isArray(w.points)||!w.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('Check coordinates, current and nonzero integer turns.')
   n+=wireStats(w).pts.length
 }
 if(n>20000)throw Error('Limit the model to 20,000 vertices.')
 if(!Array.isArray(o.extraLoops)||o.extraLoops.length>200||!o.extraLoops.every(l=>Array.isArray(l)&&l.length===4&&l.every(Number.isFinite)&&l[0]>0))throw Error('Invalid imported loop.')
}
// Exact finite segment integral. Cross product uses a unit tangent.
function wireSegment(a,b,I){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],L=Math.hypot(x,y,z),u=x/L,v=y/L,w=z/L
 return (X,Y,Z,B)=>{
   X-=a[0];Y-=a[1];Z-=a[2]
   const t=X*u+Y*v+Z*w,p=v*Z-w*Y,q=w*X-u*Z,r=u*Y-v*X,m=p*p+q*q+r*r
   if(m<1e-20){if(t>=-1e-10&&t<=L+1e-10)B.fill(NaN);return}
   const f=100*I*(t/Math.sqrt(m+t*t)+(L-t)/Math.sqrt(m+(L-t)**2))/m
   B[0]+=p*f;B[1]+=q*f;B[2]+=r*f
 }
}
function wireSolver(o){
 const parts=[]
 for(const w of o.wires){
   const {pts}=wireStats(w),I=w.current*w.scale*w.turns
   if(I)for(let i=1;i<pts.length;i++)parts.push(wireSegment(pts[i-1],pts[i],I))
 }
 for(const [a,z,n,I] of o.extraLoops)if(I*n)parts.push(ring(a,z,n*I))
 return (x,y,z)=>{let b=[0,0,0];for(let part of parts)part(x,y,z,b);return [...b,Math.hypot(...b)]}
}
function wireExtent(o){
 let r=.01
 for(const w of o.wires)for(const p of w.points)r=Math.max(r,Math.hypot(...p))
 for(const [a,z] of o.extraLoops)r=Math.max(r,Math.hypot(a,z))
 return r
}
function importWires(t){
 const o=defaults('Wire'),supplies=new Map()
 for(const m of t.matchAll(/^\s*\{\s*\{([^}]+)\}\s*\{([^}]+)\}\s*\}\s*$/gm))supplies.set(m[1],Number(m[2]))
 o.wires=[]
 const spec=(block,key)=>block.split(/\r?\n/).find(l=>l.trim().startsWith(key+' '))?.trim().slice(key.length+1).trim()
 if(/^(Solenoid|Racetrack|Revolved|Cuboid|Cylinder|Magnet)\s*\{/m.test(t))throw Error('Mixed source type is unsupported.')
 for(const block of t.split(/(?=^(?:Wire|Loop|Linear|Planar|Volumetric|Tracer)\s*\{)/m)){
   if(!/^(Wire|Loop)\s*\{/.test(block))continue
   if(/^\s*(position[XYZ]|euler(?!Phi)\w+)\s/im.test(block))throw Error('Only lab-frame wires and loops are supported.')
   const supply=spec(block,'currentSupply'),current=supplies.get(supply),scale=Number(spec(block,'currentScale')??1)
   if(!Number.isFinite(current))throw Error('Unknown current supply '+supply)
   if(block.startsWith('Loop')){
     for(const m of block.matchAll(/\{\{([^}]+)\}\s*\{([^}]+)\}\s*\{([^}]+)\}\}/g))o.extraLoops.push([1000*m[1],1000*m[2],+m[3],current*scale])
     continue
   }
   const rows=block.match(/path\s*\{([^}]*)\}/)?.[1]?.trim().split(/\r?\n/)||[],points=[]
   for(const line of rows){
     if(!line.trim())continue
     let [cmd,x,y,z,unit='m',extra]=line.trim().split(/\s+/)
     if(cmd==='resolution')continue
     const f={mm:1,cm:10,m:1000,um:.001,'µm':.001}[unit]
     if(cmd!==(points.length?'goto':'start')||extra||!Number.isFinite(f))throw Error('Unsupported path instruction or length unit.')
     points.push([x*f,y*f,z*f])
   }
   const phi=Number(spec(block,'eulerPhi')??0)*Math.PI/180
   for(const p of points){
     const [x,y]=p
     p[0]=x*Math.cos(phi)-y*Math.sin(phi)
     p[1]=x*Math.sin(phi)+y*Math.cos(phi)
   }
   const w={name:(spec(block,'name')||'Wire').replace(/[{}]/g,'')+' · '+supply,points,current,scale,turns:Number(spec(block,'winding')??1),closed:false}
   if(points.length>2&&equalPoint(points[0],points.at(-1))){points.pop();w.closed=true}
   o.wires.push(w)
 }
 validWires(o);return o
}
// Component-major order: dBx/dx, dBx/dy, dBx/dz, dBy/dx, ...
function tensor(B,p,h,base){
 let g=Array(9).fill(NaN)
 if(!Number.isFinite(base[3]))return g
 for(let k=0;k<3;k++){
   let a=p.slice(),b=p.slice();a[k]+=h;b[k]-=h
   const plus=B(...a),minus=B(...b)
   for(let j=0;j<3;j++)g[3*j+k]=(plus[j]-minus[j])/(2*h)
 }
 return g
}
