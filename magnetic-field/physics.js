// Lengths in mm, current in A, output in microtesla.
const pi=Math.PI, tau=2*pi
function ring(a,h,I){
 return (x,y,z,B)=>{
 let r=Math.hypot(x,y),d=z-h,q=(a-r)**2+d*d,p=(a+r)**2+d*d
 if(q<1e-20){B.fill(NaN);return}
 if(r<1e-8*a){B[2]+=200*pi*I*a*a/(a*a+d*d)**1.5;return}
 // Complete elliptic integrals by arithmetic-geometric mean
 let u=1,v=Math.sqrt(q/p),s=2*a*r/p,w=1
 for(let j=0;j<20&&u-v>1e-15;j++){
 let c=(u-v)/2;s+=w*c*c;w*=2;v=Math.sqrt(u*v);u-=c
 }
 let K=pi/(2*u),E=K*(1-s),f=200*I/Math.sqrt(p)
 let br=f*d/r*(-K+(a*a+r*r+d*d)*E/q)
 B[0]+=br*x/r;B[1]+=br*y/r;B[2]+=f*(K+(a*a-r*r-d*d)*E/q)
 }
}
function segment([a,b,c],[g,h,k],I){
 let u=g-a,v=h-b,L=Math.hypot(u,v);u/=L;v/=L
 return (x,y,z,B)=>{
 x-=a;y-=b;z-=c
 let t=x*u+y*v,l=u*y-v*x,m=l*l+z*z
 if(m<1e-20){if(t>=0&&t<=L)B.fill(NaN);return}
 let f=100*I*(t/Math.sqrt(t*t+m)+(L-t)/Math.sqrt((L-t)**2+m))/m
 B[0]+=v*z*f;B[1]-=u*z*f;B[2]+=l*f
 }
}
function track(o,r,z,n){
 let p=[]
 for(let side of [1,-1])for(let i=0;i<=n;i++){
 let t=pi*(i/n-.5);p.push([side*(o.length/2+r*Math.cos(t)),side*r*Math.sin(t),z])
 }return p
}
function solver(o){
 if(o.type==='Wire')return wireSolver(o)
 if(o.type==='Halbach')return halSolver(o)
 if(['CosPhi','Birdcage'].includes(o.type))return cylinderSolver(o)
 if(o.type==='Helmholtz')return helmSolver(o.pairs)
 if(o.type==='Magnet')return cuboid(o)
 let parts=[],n=o.mesh,I=o.current*o.turns
 if(o.type==='Loop')for(let [r,z,t] of o.rows)parts.push(ring(r,z,t*o.current))
 else for(let j=0;j<n;j++)for(let k=0;k<n;k++){
 let a=(j+.5)/n,b=(k+.5)/n-.5
 if(o.type==='Solenoid')parts.push(ring(o.inner+(o.outer-o.inner)*a,b*o.length,I/n/n))
 else{
 let p=track(o,o.span/2+(a-.5)*o.width,b*o.height,o.arcs)
 p.forEach((v,i)=>parts.push(segment(v,p[(i+1)%p.length],I/n/n)))
 }}
 return (x,y,z)=>{let B=[0,0,0];if(o.current)for(let f of parts)f(x,y,z,B);return [...B,Math.hypot(...B)]}
}
function defaults(type='Solenoid'){
 return {grad:false,gradIndex:0,diffStep:.01,wires:type==='Wire'?[wirePreset()]:[],extraLoops:[],rad:40,blocks:18,depth:10,blockWidth:9,blockZ:36,fitBlocks:true,law:'Dipole',angleStep:40,phase:0,rings:1,stagger:0,clearance:2,diameter:80,axial:120,saddles:4,endPitch:4,rungs:16,chords:96,pairs:[80,65,50].map(pairDefaults),dx:1,dy:1,dz:1,mx:0,my:0,mz:1,br:1,vX:40,vY:40,vZ:40,nX:21,nY:21,nZ:21,type,current:1,turns:100,inner:12,outer:16,length:40,span:28,width:4,height:5,arcs:32,mesh:type==='Solenoid'?12:3,rows:[[15,-7.5,50],[15,7.5,50]],axis:'Z',start:-40,end:40,step:1,plane:'XZ',offset:0,size:60,pitch:1,component:3,...(['CosPhi','Birdcage','Halbach'].includes(type)?{start:-10,end:10,size:20,plane:'XY',vX:10,vY:10,vZ:10,nX:11,nY:11,nZ:11}:{}),...(type==='Magnet'?{start:-3,end:3,step:.05,size:6,pitch:.1,vX:6,vY:6,vZ:6,nX:31,nY:31,nZ:31}:{})}
}
function biot(t){
 if(/^Wire /m.test(t))return importWires(t)
 if(/^Cuboid /m.test(t))return importMagnet(t)
 const val=(s,k)=>s.match(new RegExp('(?:^|\\s)'+k+'\\s+([^\\s}]+)','i'))?.[1]
 let type=t.match(/^(Solenoid|Loop|Racetrack)\s*\{/m)?.[1]
 if(!type||t.match(/^(Solenoid|Loop|Racetrack)\s*\{/gm).length!==1||/^(Wire|Revolved|Magnet|Position|Rotation)\s*\{/im.test(t))throw Error('Use one unrotated solenoid, loop group or racetrack.')
 let o=defaults(type),C=t.match(/supplies\s*\{\s*\{\s*\{0\}\s*\{([^}]+)\}/)
 if(!C||+val(t,'currentSupply')!==0)throw Error('Only one supply at index 0 is supported.')
 o.current=+C[1]
 if(type==='Loop'){
 o.rows=[...t.split(/loops\s*\{/)[1].split(/\n\s*}/)[0].matchAll(/\{\s*\{([^}]+)\}\s*\{([^}]+)\}\s*\{([^}]+)\}/g)].map(m=>[1000*m[1],1000*m[2],+m[3]])
 }else{
 o.turns=+val(t,'winding');o.length=1000*val(t,'length')
 if(type==='Solenoid'){o.inner=1000*val(t,'innerRadius');o.outer=1000*val(t,'outerRadius')}
 else{for(let k of ['span','width','height'])o[k]=1000*val(t,k);o.arcs=+val(t,'nturn')}
 }
 let l=t.match(/start\s+0\s+0\s+(\S+)\s+resolution\s+(\S+)\s+goto\s+0\s+0\s+([^\s}]+)/)
 if(l){o.start=1000*l[1];o.step=1000*l[2];o.end=1000*l[3]}
 o.size=2*extent(o);o.pitch=o.size/60
 return o
}
function extent(o){if(o.type==='Wire')return wireExtent(o);if(o.type==='Halbach')return Math.hypot(o.rad+o.depth/2,halWidth(o)/2,(o.blockZ*o.rings+o.clearance*(o.rings-1))/2);if(['CosPhi','Birdcage'].includes(o.type))return Math.hypot(o.diameter,o.axial)/2;if(o.type==='Helmholtz')return Math.max(...o.pairs.filter(p=>p.enabled).map(pairExtent));if(o.type==='Magnet')return Math.max(o.dx,o.dy,o.dz)/2;return o.type==='Loop'?Math.max(...o.rows.map(([r,z])=>Math.max(r,Math.abs(z)))):o.type==='Solenoid'?Math.max(o.outer,o.length/2):Math.max(o.height/2,(o.length+o.span+o.width)/2)}

// Integrate the magnetic surface charge of each uniformly polarized face.
// B = mu0 H outside, mu0 H + J inside. J is prescribed, relative recoil permeability 1.
function cuboid(o){
 const a=[o.dx,o.dy,o.dz].map(x=>x/2),m=[o.mx,o.my,o.mz],norm=Math.hypot(...m)
 const J=m.map(x=>1e6*o.br*x/norm)
 function edge(x,y,b,d){
   const h=Math.hypot(x,d)
   if(!h)return Math.sign(y)*Math.log(Math.abs((y+b)/(y-b)))
   return Math.asinh((y+b)/h)-Math.asinh((y-b)/h)
 }
 return (...p)=>{
   if(!o.br)return [0,0,0,0]
   const distances=a.map((v,i)=>Math.abs(p[i])-v)
   const far=Math.max(...distances)
   if(Math.abs(far)<1e-12*Math.max(...a))return Array(4).fill(NaN)
   const B=far<0?J.slice():[0,0,0]
   for(let i=0;i<3;i++)if(J[i]){
     const j=(i+1)%3,k=(i+2)%3,x=p[j],y=p[k],A=a[j],D=a[k]
     for(const sign of [-1,1]){
       const d=p[i]-sign*a[i],f=sign*J[i]/(4*pi)
       B[j]+=f*(edge(x-A,y,D,d)-edge(x+A,y,D,d))
       B[k]+=f*(edge(y-D,x,A,d)-edge(y+D,x,A,d))
       if(d)for(const u of [-1,1])for(const v of [-1,1]){
         let X=x+u*A,Y=y+v*D
         B[i]+=f*u*v*Math.atan(X*Y/(d*Math.hypot(X,Y,d)))
       }
     }
   }
   return [...B,Math.hypot(...B)]
 }
}
function importMagnet(t){
 const blocks=k=>[...t.matchAll(new RegExp('^'+k+'\\s*\\{([\\s\\S]*?)^\\}','gm'))].map(m=>m[1])
 const get=(b,k)=>b.split(/\r?\n/).map(x=>x.trim()).find(x=>x.startsWith(k+' ')||x.startsWith(k+'\t'))?.slice(k.length).trim()
 const mm=s=>{
   let m=s?.match(/^([+\-.\deE]+)\s*(mm|cm|m|um|µm)?$/)
   if(!m)throw Error('Unsupported dimension in magnet file.')
   return Number(m[1])*({mm:1,cm:10,m:1000,um:.001,'µm':.001}[m[2]]??1000)
 }
 if(blocks('Cuboid').length!==1||blocks('HardMaterial').length!==1||/^(Wire|Loop|Racetrack|Solenoid|Revolved|Cylinder|Magnet)\s*\{|^\s*(position[XYZ]|euler\w+)\s/im.test(t))
   throw Error('Use one unrotated cuboid at the origin and one hard material.')
 let b=blocks('Cuboid')[0],h=blocks('HardMaterial')[0],v=blocks('Volumetric')[0],o=defaults('Magnet')
 let ref=get(b,'material')
 if(ref&&ref!=='{}'&&ref!==get(h,'name'))throw Error('Unmatched material reference.')
 o.assumed=!ref||ref==='{}'
 o.br=Number(get(h,'remanence'))
 ;[o.mx,o.my,o.mz]=(get(h,'remanenceDirector')||'0 0 1').split(/\s+/).map(Number)
 for(let k of 'XYZ'){
   o['d'+k.toLowerCase()]=mm(get(b,'size'+k))
   if(v)o['v'+k]=mm(get(v,'size'+k))
 }
 if(v)[o.nX,o.nY,o.nZ]=get(v,'grid').split(/\s+/).map(Number)
 return o
}

// A cyclic permutation (u,v,w) preserves the right-hand rule for each pair.
function pairDefaults(radius){
 return {enabled:true,shape:'Circular',radius,width:2*radius,height:1.6*radius,
         separation:radius,auto:true,turns:200,current:1,reverse:false}
}
function halfSides(p){return [p.width/2,(p.shape==='Square'?p.width:p.height)/2]}
function helmGap(p){
 if(p.shape==='Circular')return p.radius
 // Zero axial curvature of a pair. The single-loop on-axis field is
 // proportional to (1/(a²+t²)+1/(b²+t²))/sqrt(a²+b²+t²).
 const [a,b]=halfSides(p)
 let low=0,high=Math.min(a,b)
 for(let n=0;n<55;n++){
   const t=(low+high)/2,q=t*t,C=a*a+b*b+q
   const term=A=>(q*(8/(A*A)+4/(A*C)+3/(C*C))-2/A-1/C)/A
   if(term(a*a+q)+term(b*b+q)>0)high=t
   else low=t
 }
 return low+high
}
function pairGap(p){return p.auto?helmGap(p):p.separation}
function pairPath(p,z){
 if(p.shape==='Circular')return Array.from({length:160},(_,n)=>[p.radius*Math.cos(n*tau/160),p.radius*Math.sin(n*tau/160),z])
 const [a,b]=halfSides(p)
 return [[-a,-b,z],[a,-b,z],[a,b,z],[-a,b,z]]
}
function pairExtent(p){
 return Math.hypot(pairGap(p)/2,p.shape==='Circular'?p.radius:Math.hypot(...halfSides(p)))
}
function helmSolver(pairs){
 const active=[]
 pairs.forEach((p,i)=>{
   if(!p.enabled||!p.current)return
   const parts=[],gap=pairGap(p)
   for(let sign of [-1,1]){
     const z=sign*gap/2,I=p.current*p.turns*(sign<0&&p.reverse?-1:1)
     if(p.shape==='Circular')parts.push(ring(p.radius,z,I))
     else{
       const vertices=pairPath(p,z)
       vertices.forEach((v,k)=>parts.push(segment(v,vertices[(k+1)%4],I)))
     }
   }
   active.push({i,u:(i+1)%3,v:(i+2)%3,parts})
 })
 return (x,y,z)=>{
   const q=[x,y,z],B=[0,0,0]
   for(const {i,u,v,parts} of active){
     const b=[0,0,0]
     for(const f of parts)f(q[u],q[v],q[i],b)
     B[u]+=b[0];B[v]+=b[1];B[i]+=b[2]
   }
   return [...B,Math.hypot(...B)]
 }
}

// Integrate dr/ds = B/|B| in both directions. Lines stop near a null,
// outside the viewing sphere, or when the local direction changes too fast.
function fieldTraces(B,r,n,axis=2){
 const traces=[],ds=.036*r,limit=1.85*r,origin=B(0,0,0)
 const move=(p,v,h)=>p.map((x,i)=>x+h*v[i])
 function direction(p){
   const b=B(...p)
   if(!Number.isFinite(b[3])||b[3]<1e-12)return null
   return [b[0]/b[3],b[1]/b[3],b[2]/b[3]]
 }
 function walk(seed,h){
   let p=seed,line=[]
   for(let i=0;i<165;i++){
     let a=direction(p);if(!a)break
     let b=direction(move(p,a,h/2));if(!b)break
     let c=direction(move(p,b,h/2));if(!c)break
     let d=direction(move(p,c,h));if(!d)break
     if(a.reduce((s,x,j)=>s+x*d[j],0)<.65)break
     p=move(p,a.map((x,j)=>(x+2*b[j]+2*c[j]+d[j])/6),h)
     if(Math.hypot(...p)>limit)break
     line.push(p)
     if(i>10&&Math.hypot(...move(p,seed,-1))<ds*.7)break
   }
   return line
 }
 const nullCenter=!(origin[3]>1e-10)
 if(!nullCenter)axis=origin.slice(0,3).map(Math.abs).indexOf(Math.max(...origin.slice(0,3).map(Math.abs)))
 for(let j=0;j<n;j++)for(let k=0;k<n;k++){
   let p=[0,0,0]
   p[(axis+1)%3]=r*1.35*(j/(n-1)-.5)
   p[(axis+2)%3]=r*1.35*(k/(n-1)-.5)
   p[axis]=nullCenter?.19*r:0
   let f=walk(p,ds),closed=f.length>10&&Math.hypot(...move(f.at(-1),p,-1))<ds*.7
   let line=closed?[p,...f]:[...walk(p,-ds).reverse(),p,...f]
   if(line.length>4)traces.push(line)
 }
 return traces
}

// Finite, radially oriented cuboids. Polarization is specified in the lab frame.
const radians=Math.PI/180
function halWidth(o){
 return o.fitBlocks?(2*o.rad-o.depth)*Math.tan(pi/o.blocks)*.94:o.blockWidth
}
function halLayout(o){
 const width=halWidth(o),list=[]
 for(let k=0;k<o.rings;k++)for(let i=0;i<o.blocks;i++){
   const shift=(k-(o.rings-1)/2),angle=shift*o.stagger*radians
   const phi=tau*i/o.blocks+angle
   const alpha=(o.law==='Dipole'?2*phi:i*o.angleStep*radians+2*angle)+o.phase*radians
   list.push({c:Math.cos(phi),s:Math.sin(phi),alpha,phi,width,z:shift*(o.blockZ+o.clearance)})
 }
 return list
}
function halSolver(o){
 const magnets=halLayout(o).map(m=>({...m,field:cuboid({dx:o.depth,dy:m.width,dz:o.blockZ,br:o.br,
    mx:Math.cos(m.alpha-m.phi),my:Math.sin(m.alpha-m.phi),mz:0})}))
 return (x,y,z)=>{
   let X=0,Y=0,Z=0
   for(const m of magnets){
     const b=m.field(x*m.c+y*m.s-o.rad,y*m.c-x*m.s,z-m.z)
     X+=m.c*b[0]-m.s*b[1];Y+=m.s*b[0]+m.c*b[1];Z+=b[2]
   }
   return [X,Y,Z,Math.hypot(X,Y,Z)]
 }
}
// Both coils use axial legs and circular end paths. Split arcs into chords.
// Path directions match MagLab saddle-core.js, including the reversed second half.
function cylindricalPaths(o){
 const paths=[],h=o.axial/2,r=o.diameter/2
 const point=(a,z)=>[r*Math.cos(a),r*Math.sin(a),z]
 function arc(a,b,z){
   const n=Math.max(2,Math.ceil(Math.abs(b-a)*o.chords/tau-1e-10))
   return Array.from({length:n+1},(_,i)=>point(a+(b-a)*i/n,z))
 }
 if(o.type==='CosPhi'){
   for(let j=0;j<o.saddles;j++)for(let half=0;half<2;half++){
     const phi=Math.asin((j+.5)/o.saddles),ref=half*pi+o.phase*radians
     const a=phi+ref,b=pi-phi+ref,t=h-j*o.endPitch
     const points=[...arc(a,b,t),...arc(b,a,-t),point(a,t)]
     paths.push({points:half?points.reverse():points,I:o.current,leg:false})
   }
 }else{
   // Fundamental instantaneous mode. At the upper ring J_i-J_(i-1)=I_i.
   const step=tau/o.rungs
   for(let i=0;i<o.rungs;i++){
     const a=i*step,b=a+step,q=a-o.phase*radians
     const I=o.current*Math.cos(q),J=o.current*Math.sin(q+step/2)/(2*Math.sin(step/2))
     paths.push({points:[point(a,-h),point(a,h)],I,leg:true},
       {points:arc(a,b,h),I:J},{points:arc(a,b,-h),I:-J})
   }
 }
 return paths
}
function cylinderSolver(o){
 const pieces=[]
 for(const {points,I} of cylindricalPaths(o)){
   if(Math.abs(I)<1e-14)continue
   for(let i=1;i<points.length;i++){
     const [a,b,c]=points[i-1],[x,y,z]=points[i]
     // Cyclic coordinate change puts both horizontal and vertical pieces in a local XY plane.
     if(z===c)pieces.push(segment([a,b,c],[x,y,z],I))
     else{
       const f=segment([c,a,b],[z,x,y],I)
       pieces.push((x,y,z,B)=>{const t=[0,0,0];f(z,x,y,t);B[0]+=t[1];B[1]+=t[2];B[2]+=t[0]})
     }
   }
 }
 return (x,y,z)=>{
   let b=[0,0,0];for(let f of pieces)f(x,y,z,b)
   return [...b,Math.hypot(...b)]
 }
}
