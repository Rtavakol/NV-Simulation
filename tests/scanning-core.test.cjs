const assert=require('node:assert/strict'),S=require('../scanning-core.js');
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,`${a} != ${b}`);
near(S.dipole([0,0,1],[0,0,0],[0,0,1])[2],200);near(S.dipole([1,0,0],[0,0,0],[0,0,1])[2],-100);
assert.throws(()=>S.dipole([0,0,0],[0,0,0],[0,0,1]));
let p=S.defaults();p.length=2;p.lines=1;p.fs=500;p.sources=[];p.dipoles[0].m=[0,0,0];p.g1=7;p.g2=0;
let d=S.simulate(p);assert(d.background.every(v=>Math.abs(v)<1e-8));
p.sources=[{kind:'sine',pos:[0,0,0],amp:100,freq:23,vx:0,vy:0,axis:2},{kind:'white',pos:[0,0,0],amp:1,freq:0,vx:0,vy:0,axis:2}];d=S.simulate(p);assert(d.background.every(v=>Math.abs(v)<1e-8));
p=S.defaults();p.length=2;p.lines=1;let a=S.autoWeights(p,1,1);near(a.weights.reduce((s,v)=>s+Math.abs(v),0),1);assert(a.residual<1e-12);p.sensors.forEach((s,i)=>s.weight=a.weights[i]);assert.throws(()=>S.autoWeights(p,2,1),/No nonzero/);
p.sensors=Array.from({length:4},(_,i)=>({...p.sensors[0],pos:[(i-1.5)*.4,0,0]}));a=S.autoWeights(p,2,1);assert(a.residual<1e-12);p.sensors.forEach((s,i)=>s.weight=a.weights[i]);p.sources=[];p.dipoles[0].m=[0,0,0];p.g1=7;p.g2=3;d=S.simulate(p);assert(d.background.every(v=>Math.abs(v)<1e-8));
// General 2D quadratic nullspace, not a collinear finite-difference assumption.
p=S.defaults();p.sensors=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1]].map(([x,y])=>({...p.sensors[0],pos:[x,y,0]}));a=S.autoWeights(p,2,2);assert.equal(a.rank,6);assert(a.residual<1e-12);
// Reproducible independent sensor noise and expected discrete LPF variance.
p=S.defaults();p.lines=1;p.length=20;p.sources=[];p.earth=[0,0,0];p.g1=p.g2=p.g3=0;p.dipoles[0].m=[0,0,0];p.sensors=[{...p.sensors[0],pos:[0,0,0],weight:1,noise:2,bw:20}];d=S.simulate(p);assert.deepEqual(d.combined,S.simulate(p).combined);let noise=d.noise.slice(1000),rms=Math.sqrt(noise.reduce((s,v)=>s+v*v,0)/noise.length),alpha=1-Math.exp(-2*Math.PI*20/p.fs),expected=2*Math.sqrt(p.fs/2*alpha/(2-alpha));assert(Math.abs(rms/expected-1)<.08);
// Raster timing includes actual cross-line translation.
p=S.defaults();let rt=S.route(p);near(rt.duration,(p.lines*p.length+p.width)/p.speed);near(S.location(rt,0).pos[0],-5);near(S.location(rt,rt.duration).pos[0],5);
p.length=1;p.width=1;p.lines=1;p.sensors=[{...p.sensors[0],...S.profiles['OPM (SERF)'],type:'OPM (SERF)'}];d=S.simulate(p);assert(d.warnings.some(v=>v.includes('Range exceeded')));p.comp=[...p.earth];p.dipoles[0].m=[0,0,0];p.g1=p.g2=p.g3=0;p.sources=[];d=S.simulate(p);assert(!d.warnings.some(v=>v.includes('Range exceeded')));
p.sources=[{kind:'sine',pos:[0,0,0],amp:1,freq:p.fs,vx:0,vy:0,axis:2}];assert(S.simulate(p).warnings.some(v=>v.includes('Nyquist')));p.lines=50;p.length=100;assert.throws(()=>S.validate(p),/120,000/);
console.log('PASS dipole units and singularity, uniform and linear cancellation, quadratic 1D and 2D nullspaces, impossible rank, noise reproducibility and filtered variance, raster timing, SERF range/compensation, aliasing and sample limits.');
