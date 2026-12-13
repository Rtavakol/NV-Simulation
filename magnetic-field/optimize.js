// The dipole law and equal angular spacing cancel second harmonics at the
// centre. Each ring contributes N/2 times the difference between the radial
// and tangential responses of one block. Always verify via the full solver.
function dipoleCentre(m){
 const shape={dx:m.depth,dy:halWidth(m),dz:m.blockZ,br:m.br,mz:0}
 const radial=cuboid({...shape,mx:1,my:0}),tangential=cuboid({...shape,mx:0,my:1})
 let B=0
 for(let k=0;k<m.rings;k++){
   const z=(k-(m.rings-1)/2)*(m.blockZ+m.clearance)
   B+=radial(-m.rad,0,z)[0]-tangential(-m.rad,0,z)[1]
 }
 return B*m.blocks/2
}
function gridStats(m,dims,n){
 const field=halSolver(m),centre=field(0,0,0)
 let vector=0,mag=0
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
   const b=field(dims[0]*(i/(n-1)-.5),dims[1]*(j/(n-1)-.5),dims[2]*(k/(n-1)-.5))
   vector=Math.max(vector,Math.hypot(b[0]-centre[0],b[1]-centre[1],b[2]-centre[2]))
   mag=Math.max(mag,Math.abs(b[3]-centre[3]))
 }
 const factor=centre[3]>1e-8?1e6/centre[3]:NaN
 return {centre,vector:vector*factor,mag:mag*factor,n}
}
function optimize(m,p,report=()=>{}){
 const target=p.target*1000,dir=p.angle*radians
 const dims=[p.x,p.y,p.z],metric=p.metric
 const maxDepth=Math.min(p.d1,2*m.rad-Math.hypot(p.x,p.y)-.00001,m.fitBlocks?Infinity:2*m.rad-m.blockWidth/Math.tan(pi/m.blocks))
 if(maxDepth<p.d0)throw Error('Insufficient bore or block clearance. Reduce the minimum depth or increase the radius.')
 const pool=[],seen=new Set()
 let count=0,closest=Infinity
 function trial(z,g,s){
   const key=[z,g,s].map(x=>x.toFixed(7)).join()
   if(seen.has(key))return
   seen.add(key);count++
   const a={...m,blockZ:z,clearance:g,stagger:s,rings:p.count,law:'Dipole',phase:-p.angle}
   function evalDepth(d){
     a.depth=d
     const f=dipoleCentre(a)-target
     if(Math.abs(f)<Math.abs(closest-target))closest=f+target
     return f
   }
   let left=p.d0,f=evalDepth(left),best=left,min=Math.abs(f)
   // Scan for brackets, including a possible turnover near the bore.
   for(let j=1;j<=8;j++){
     let right=p.d0+(maxDepth-p.d0)*j/8,q=evalDepth(right)
     if(Math.abs(q)<min){min=Math.abs(q);best=right}
     if(f*q<=0){
       for(let n=0;n<31;n++){
         const mid=(left+right)/2,v=evalDepth(mid)
         if(Math.abs(v)<min){min=Math.abs(v);best=mid}
         if(f*v<=0)right=mid
         else {left=mid;f=v}
       }
       break
     }
     left=right;f=q
   }
   if(min>target*p.tol/100)return
   a.depth=best
   const stats=gridStats(a,dims,3),b=stats.centre
   const error=Math.hypot(b[0]-target*Math.cos(dir),b[1]-target*Math.sin(dir),b[2])/target
   if(error<=p.tol/100&&Number.isFinite(stats[metric]))pool.push({model:a,stats,error})
 }
 const rank=(a,b)=>a.stats[metric]-b.stats[metric]||a.error-b.error
 const zspan=p.l1-p.l0,gspan=p.count>1?p.g1-p.g0:0,sspan=p.rotate&&p.count>1?180/m.blocks:0
 const steps=p.count===1?16:6
 for(let i=0;i<=steps;i++){
   for(let j=0;j<=(gspan?6:0);j++)for(let k=0;k<=(sspan?2:0);k++)
     trial(p.l0+zspan*i/steps,p.count===1?0:p.g0+gspan*j/6,sspan?sspan*k/2:m.stagger)
   report(5+45*(i+1)/(steps+1))
 }
 if(!pool.length)throw Error('No sampled layout met the target. Nearest centre field was '+(closest/1000).toPrecision(6)+' mT. Try wider size limits or a different radius.')
 const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
 for(let i=0;i<9;i++){
   const a=pool.sort(rank)[0].model
   const scale=2**(-i-1)
   for(let u of [-1,0,1])for(let v of [-1,0,1]){
     trial(clamp(a.blockZ+u*zspan/steps*scale,p.l0,p.l1),p.count===1?0:clamp(a.clearance+v*gspan/6*scale,p.g0,p.g1),a.stagger)
   }
   if(sspan)for(let sign of [-1,1])trial(a.blockZ,a.clearance,clamp(a.stagger+sign*sspan*scale/2,0,sspan))
   report(51+i*3)
 }
 const finalists=pool.sort(rank).slice(0,4)
 for(let r of finalists)r.stats=gridStats(r.model,dims,5)
 const result=finalists.sort(rank)[0]
 report(85)
 result.stats=gridStats(result.model,dims,11)
 result.base=gridStats(m,dims,11)
 result.count=count
 result.settings=p
 return result
}
