const assert=require('node:assert/strict')
const code=require('fs').readFileSync('./physics.js','utf8')
const {solver,defaults}=new Function(code+';return {solver,defaults}')()
let o=defaults('Loop')
o.rows=[[10,0,1]]
assert(Math.abs(solver(o)(0,0,0)[2]-20*Math.PI)<1e-10)
for(let type of ['Loop','Solenoid','Racetrack']){
 let model=defaults(type),p=solver(model)(2,4,9)
 model.current=-1
 let q=solver(model)(2,4,9)
 assert(p.every((v,i)=>Math.abs(v-(i===3?1:-1)*q[i])<1e-9))
}
let s=Object.assign(defaults(),{inner:3000,outer:4000,length:2000,turns:1})
assert(Math.abs(solver(s)(0,0,0)[2]/.1735831025176-1)<.00025)
const m=defaults('Magnet')
assert(Math.abs(solver(m)(0,0,0)[2]-2e6/3)<1e-7)
assert(Number.isNaN(solver(m)(0,0,.5)[2]))
for(const z of [.6,1,3,7]){
 const f=d=>Math.atan(.25/(d*Math.sqrt(.5+d*d)))
 assert(Math.abs(solver(m)(0,0,z)[2]-1e6/Math.PI*(f(z-.5)-f(z+.5)))<1e-7)
}
const oblique=solver({...m,mx:1,my:2,mz:3})(0,0,0)
for(let i=0;i<3;i++)assert(Math.abs(oblique[i]-2e6/3*(i+1)/Math.sqrt(14))<1e-7)
const {helmGap}=new Function(code+';return {helmGap}')()
const h=defaults('Helmholtz')
assert(Math.abs(solver(h)(0,0,0)[2]-3596.705142292851)<1e-8)
assert(Math.abs(helmGap({...h.pairs[2],shape:'Square'})/100-.544505643)<1e-9)
for(let i=0;i<3;i++)for(let shape of ['Circular','Square','Rectangular']){
 const model=defaults('Helmholtz')
 model.pairs.forEach((p,k)=>{p.enabled=k===i;p.shape=shape})
 let p=model.pairs[i],F=solver(model),q=[0,0,0],B=F(...q)
 assert(B[i]>0&&Math.abs(B[3]-B[i])<1e-8)
 q[i]=.05
 assert(Math.abs(F(...q)[i]/B[i]-1)<1e-10)
 p.auto=false;p.separation=30
 let a=p.width/2,b=shape==='Square'?a:p.height/2
 let theory=shape==='Circular'?400*Math.PI*p.turns*p.radius**2/(p.radius**2+225)**1.5:800*p.turns*a*b*(1/(a*a+225)+1/(b*b+225))/Math.sqrt(a*a+b*b+225)
 assert(Math.abs(solver(model)(0,0,0)[i]-theory)<1e-8)
 p.reverse=true
 assert(solver(model)(0,0,0)[3]<1e-8)
 assert(solver(model)(...q)[i]>0)
}
let sample=[4,5,6],total=solver(h)(...sample),sum=[0,0,0]
for(let i=0;i<3;i++){
 h.pairs.forEach((p,k)=>p.enabled=k===i)
 let part=solver(h)(...sample)
 sum=sum.map((v,k)=>v+part[k])
}
assert(sum.every((v,k)=>Math.abs(v-total[k])<1e-8))
const {fieldTraces}=new Function(code+';return {fieldTraces}')()
for(const sign of [-1,1]){
 const model=defaults('Helmholtz')
 model.pairs.forEach((p,i)=>{p.enabled=i===2;p.current=sign})
 const lines=fieldTraces(solver(model),56,3)
 assert(lines.length===9)
 const axial=lines[4]
 assert(axial.every((v,i)=>!i||sign*(v[2]-axial[i-1][2])>0))
}
assert(!fieldTraces(()=>[0,0,0,0],50,5).length)
const {halLayout,cylindricalPaths}=new Function(code+';return {halLayout,cylindricalPaths}')()
const ringModel=defaults('Halbach')
for(const blocks of [12,18,36,72]){
 const a={...ringModel,blocks}
 const layout=halLayout(a)
 assert(Math.abs(layout[1].alpha-4*Math.PI/blocks)<1e-12)
 const b=solver(a)(0,0,0)
 assert(b[0]>0 && Math.hypot(b[1],b[2])<1e-7)
 const alt=solver({...a,law:'Custom',angleStep:720/blocks})(1,2,3)
 assert(alt.every((v,i)=>Math.abs(v-solver(a)(1,2,3)[i])<1e-7))
 const inverse=solver({...a,phase:180})(0,0,0)
 assert(Math.abs(inverse[0]+b[0])<1e-7)
}
for(const type of ['CosPhi','Birdcage']){
 const model=defaults(type),paths=cylindricalPaths(model)
 if(type==='Birdcage'){
  for(let i=0;i<model.rungs;i++){
   const prev=(i+model.rungs-1)%model.rungs
   assert(Math.abs(paths[3*i+1].I-paths[3*prev+1].I-paths[3*i].I)<1e-10)
  }
 }else{
   assert(paths.length===model.saddles*2)
   for(const p of paths)assert.deepEqual(p.points[0],p.points.at(-1))
 }
 const b=solver(model)(0,0,0)
 assert(b[1]<0&&Math.hypot(b[0],b[2])<1e-8)
 assert(Math.abs(solver({...model,phase:90})(0,0,0)[0]+b[1])<1e-7)
 assert(Math.abs(solver({...model,chords:360})(0,0,0)[3]/b[3]-1)<.001)
}
const {dipoleCentre,optimize,gridStats}=new Function(code+require('fs').readFileSync('./optimize.js','utf8')+';return {dipoleCentre,optimize,gridStats}')()
for(const blocks of [4,7,18,24]){
 const array={...ringModel,blocks,rings:3,stagger:6.5,phase:-35}
 const prediction=dipoleCentre(array),actual=solver(array)(0,0,0)
 assert(Math.abs(prediction-actual[3])<1e-6)
 assert(Math.abs(Math.atan2(actual[1],actual[0])-35*Math.PI/180)<1e-10)
}
const opts={target:8,angle:0,tol:.1,x:1.45,y:1.45,z:.5,count:2,d0:.5,d1:14,l0:4,l1:40,g0:0,g1:40,rotate:true,metric:'vector'}
const answer=optimize(ringModel,opts)
assert(answer.count>150&&answer.stats.vector<1&&answer.error<1e-6)
assert.throws(()=>optimize(ringModel,{...opts,target:9000}),/No sampled/)
const dense=gridStats(answer.model,[opts.x,opts.y,opts.z],15)
console.log('15 cubed verification',dense)
assert(dense.vector<1)
const wireApi=new Function(code+require('fs').readFileSync('./wires.js','utf8')+';return {defaults,solver,wirePreset,wireStats,parsePoints,tensor,importWires}')()
const wire=wireApi.defaults('Wire')
const centreOf=a=>wireApi.solver(a)(0,0,0)
assert(Math.abs(centreOf(wire)[2]-20*Math.SQRT2)<1e-10)
wire.wires[0].points.reverse()
assert(Math.abs(centreOf(wire)[2]+20*Math.SQRT2)<1e-10)
wire.wires.push(wireApi.wirePreset())
assert(centreOf(wire)[3]<1e-10)
wire.wires=[{...wireApi.wirePreset(),points:[[0,0,-10],[0,0,10]],closed:false}]
assert(Math.abs(wireApi.solver(wire)(10,0,0)[1]-10*Math.SQRT2)<1e-10)
assert.deepEqual(wireApi.parsePoints('X,Y,Z\n1,2,3\n4 5 6'),[[1,2,3],[4,5,6]])
assert.throws(()=>wireApi.parsePoints('1,2,3\n4,5'))
const circular=defaults('Loop')
circular.rows=[[10,0,1]]
const loopField=solver(circular),z0=4
const axialG=wireApi.tensor(loopField,[0,0,z0],.001,loopField(0,0,z0))
const exact=-600*Math.PI*100*z0/(100+z0*z0)**2.5
assert(Math.abs(axialG[8]/exact-1)<1e-7)
assert(Math.abs(axialG[0]+axialG[4]+axialG[8])<1e-6)
const affine=(x,y,z)=>[x+2*y+3*z,4*x+5*y+6*z,7*x+8*y+9*z,0]
wireApi.tensor(affine,[1,2,3],.01,[1,2,3,4]).forEach((v,i)=>assert(Math.abs(v-i-1)<1e-10))
const saddle=wireApi.defaults('Wire')
saddle.wires=[wireApi.wirePreset('Saddle')]
const field3d=wireApi.solver(saddle),point=[5,7,3]
const g=wireApi.tensor(field3d,point,.001,field3d(...point))
assert(Math.abs(g[0]+g[4]+g[8])<1e-6)
for(const [a,b] of [[1,3],[2,6],[5,7]])assert(Math.abs(g[a]-g[b])<1e-6)
const exampleWire=wireApi.importWires(`Current {
supplies {
 { {coil} {2} }
}
}
Wire {
name {test}
currentSupply coil
currentScale -1
winding 3
eulerPhi 90
path {start 0 0 0 cm
goto 1 0 0 cm
goto 1 0 0 cm
}
}`)
assert.equal(exampleWire.wires[0].points[1][1],10)
assert.equal(wireApi.wireStats(exampleWire.wires[0]).repeats,1)
assert.equal(exampleWire.wires[0].current,2)
assert.equal(exampleWire.wires[0].scale,-1)
