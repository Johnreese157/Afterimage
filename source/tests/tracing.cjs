const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root,html}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,checks=[];
const c=x=>JSON.parse(JSON.stringify(x)),ev=type=>({type}),step=(s,...events)=>events.reduce(E.dispatch,s),begin=(side='BOTH',source='FRAME',holdMs=0)=>({type:'TRACE_BEGIN',side,source,holdMs});
function test(name,f){f();checks.push(name);console.log('PASS',name);}
test('single and both eyes commit only after timed acquisition and match atomic reference data',()=>{
 for(const side of ['R','L','BOTH']){const s=E.initial(),before=c(s),reference=step(s,{type:'TRACE',side,source:'FRAME'});let a=step(s,begin(side));assert.equal(a.trace,null);assert.equal(a.pendingTrace,null);assert.equal(a.scan.status,'scanning');a=step(a,{type:'TRACE_TICK',delta:a.scan.duration/2},ev('DATA_SET'));assert.equal(a.loaded,false);assert.equal(a.pendingTrace,null);a=step(a,ev('TRACE_FINISH'));assert.equal(a.scan.status,'complete');assert.deepEqual(c(a.pendingTrace),c(reference.pendingTrace));assert.deepEqual(c(s),before);assert.equal(step(a,ev('DATA_SET')).loaded,true);}
});
test('stop restart and panel restart discard incomplete acquisition and preserve loaded data',()=>{
 let s=step(E.initial(),{type:'TRACE',side:'R',source:'FRAME'},ev('DATA_SET'));const original=c(s.trace);s=step(s,begin('L'),{type:'TRACE_TICK',delta:1},ev('TRACE_STOP'),{type:'TRACE_TICK',delta:60});assert.equal(s.scan.status,'stopped');assert.equal(s.pendingTrace,null);assert.deepEqual(c(s.trace),original);s=step(s,begin('L'),ev('POWER_CYCLE'));assert.equal(s.scan,undefined);assert.equal(s.trace,null);s=step(s,begin('L'),ev('RESET'));assert.equal(s.scan,undefined);assert.equal(s.loaded,false);
});
test('rapid repeated start and setup changes do not replace an in-flight transaction',()=>{
 let s=step(E.initial(),begin('R'),{type:'TRACE_TICK',delta:.5}),scan=c(s.scan);for(const e of [begin('L'),{type:'TRACE',source:'PATTERN',side:'L'},{type:'TRACE_SETUP',rotation:4},ev('TRACER_PLACE'),ev('DATA_SET')]){s=step(s,e);assert.deepEqual(c(s.scan),scan);}s=step(s,ev('TRACE_FINISH'));assert.deepEqual(c(s.pendingTrace.eyes),['R']);
});
test('half automatic waits for both separate placements and acquires one eye at a time',()=>{
 let s=step(E.initial(),begin('BOTH','FRAME',3000));assert.equal(s.scan.status,'waiting');s=step(s,begin());assert.equal(s.scan.status,'waiting');s=step(s,ev('TRACER_PLACE'),begin());assert.deepEqual(c(s.scan.eyes),['R']);s=step(s,ev('TRACE_FINISH'));assert.equal(s.scan.status,'waiting');assert.equal(s.tracer.index,1);assert.equal(s.pendingTrace,null);s=step(s,ev('TRACER_PLACE'),begin());assert.deepEqual(c(s.scan.completedEyes),['R']);s=step(s,ev('TRACE_FINISH'));assert.equal(s.scan.status,'complete');assert.equal(s.tracer,null);assert.deepEqual(c(s.pendingTrace.eyes),['R','L']);
});
test('dummy and pattern preserve physical key mapping and reject dual-eye acquisition',()=>{
 for(const source of ['DUMMY','PATTERN'])for(const side of ['R','L']){const a=step(E.initial(),begin(side,source),ev('TRACE_FINISH')),b=step(E.initial(),{type:'TRACE',side,source});assert.deepEqual(c(a.pendingTrace),c(b.pendingTrace));assert.deepEqual(c(a.scan.eyes),[source==='DUMMY'?(side==='R'?'L':'R'):side]);}for(const source of ['DUMMY','PATTERN']){const s=step(E.initial(),begin('BOTH',source));assert.equal(s.scan.status,'error');assert.equal(s.pendingTrace,null);}
});
test('machining and next-frame scanning progress independently without changing the frozen cut',()=>{
 let s=step(E.initial(),{type:'TRACE',side:'BOTH',source:'FRAME'},ev('DATA_SET'),{type:'SET',field:'height',value:20},{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true},ev('START'));assert.equal(s.phase,'running');const snap=s.snapshot,trace=s.trace;s=step(s,begin('L'),{type:'TICK',delta:.3},{type:'TRACE_TICK',delta:1},ev('TRACE_FINISH'));assert.equal(s.snapshot,snap);assert.equal(s.trace,trace);assert.equal(s.phase,'running');assert.deepEqual(c(s.pendingTrace.eyes),['L']);s=step(s,ev('FINISH'));assert.equal(s.runs.length,1);
});
test('compressed scan ticks replay deterministically and unfinished files restore stopped',()=>{
 let a=S.dispatch(S.create(LAB.data.cases[0].id),begin('R'));for(let i=0;i<100;i++)a=S.dispatch(a,{type:'TRACE_TICK',delta:.01});assert.ok(a.events.length<4);let restored=S.import(S.export(a));assert.equal(restored.state.scan.status,'stopped');assert.equal(restored.state.pendingTrace,null);assert.equal(restored.resumedPaused,true);a=S.dispatch(a,ev('TRACE_FINISH'));restored=S.import(S.export(a));assert.deepEqual(c(restored.state),c(a.state));assert.throws(()=>S.dispatch(a,{type:'TRACE_TICK',delta:Infinity}));
});
test('older atomic trace saves retain their semantics and legacy files cannot forge timed events',()=>{
 let a=S.dispatch(S.create(LAB.data.cases[0].id),{type:'TRACE',side:'BOTH',source:'FRAME'});assert.equal(a.state.scan,undefined);assert.deepEqual(c(S.import(S.export(a)).state),c(a.state));a=S.dispatch(S.create(LAB.data.cases[0].id),begin());const data=JSON.parse(S.export(a));data.replayVersion=15;assert.throws(()=>S.import(JSON.stringify(data),{allowLegacyReplay:true}),/旧规则/);
});
test('demo timed preview uses scanning state but final atomic results match single-step playback',()=>{
 const id=LAB.demos.definitions.find(d=>d.id==='trace-layout')?.id||LAB.demos.definitions[0].id,fast=LAB.demoPlayer.create(id),animated=LAB.demoPlayer.create(id);animated.status='playing';let saw=false;
 while(fast.status!=='complete')assert.ok(LAB.demoPlayer.next(fast));for(let i=0;animated.status!=='complete'&&i<2000;i++){if(!animated.transition)assert.ok(LAB.demoPlayer.begin(animated));LAB.demoPlayer.advance(animated,90);saw=saw||LAB.tracing.active(animated.controller.state);assert.notEqual(animated.status,'error',animated.error);}assert.ok(saw);assert.deepEqual(c(animated.controller.state),c(fast.controller.state));
});
test('scan timing honors rejection and cannot bypass maintenance or an incomplete buffer',()=>{
 let s=step(E.initial(),ev('MENU'),ev('CURSOR'),ev('SELECT'),begin());assert.equal(s.scan.status,'error');assert.equal(s.maintenance.dressing.running,false);assert.equal(s.pendingTrace,null);
 const first=step(E.initial(),begin('R'));assert.equal(step(first,{type:'TRACE_TICK',delta:-1}),first);const done=step(first,ev('TRACE_FINISH'));assert.equal(step(done,{type:'TRACE_TICK',delta:10}),done);
});
const install=(source='FRAME',eye='R',mount='standard',rigidity='normal')=>({type:'TRACE_INSTALL',source,eye,mount,rigidity}),run=(side='BOTH',source='FRAME',holdMs=0)=>({type:'TRACE_RUN',source,side,holdMs}),prepared=(source='FRAME',eye='R',mount='standard')=>step(E.initial(),install(source,eye,mount),ev('TRACE_FINISH'));
test('physical path requires explicit installation, keeps machine data independent and covers all installation phases',()=>{
 const a=step(E.initial(),run());assert.equal(a.scan,undefined);for(const source of ['FRAME','DUMMY','PATTERN']){let s=step(E.initial(),install(source));const kinds=s.traceRig.plan.map(p=>p.kind);assert.ok(kinds.includes(source==='FRAME'?'upper':'pins'));if(source==='DUMMY')assert.ok(kinds.includes('cup'));assert.equal(s.block,null);s=step(s,ev('DATA_SET'));assert.equal(s.loaded,false);s=step(s,ev('TRACE_FINISH'));assert.equal(s.traceRig.status,'ready');}
});
test('physical scan commits only after release and matches original acquisition',()=>{
 let s=step(prepared(),run());assert.ok(s.scan.plan.some(p=>p.kind==='transfer'));assert.equal(s.pendingTrace,null);const duration=s.scan.duration;s=step(s,{type:'TRACE_TICK',delta:duration-.1});assert.equal(s.pendingTrace,null);assert.equal(LAB.tracing.phase(s).kind,'release');s=step(s,ev('TRACE_FINISH'));assert.equal(s.traceRig.status,'released');assert.deepEqual(c(s.pendingTrace),c(step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'}).pendingTrace));
});
test('dual key stops a physical scan while other keys cannot replace it',()=>{
 let s=step(prepared(),run('R'),{type:'TRACE_TICK',delta:2});const before=c(s.scan);s=step(s,run('L'));assert.deepEqual(c(s.scan),before);s=step(s,run());assert.equal(s.scan.status,'stopping');assert.equal(s.pendingTrace,null);s=step(s,ev('TRACE_FINISH'));assert.equal(s.scan.status,'stopped');assert.equal(s.traceRig.status,'released');s=step(s,ev('TRACE_REMOVE'),ev('TRACE_FINISH'));assert.equal(s.traceRig.status,'empty');
});
test('pattern and dummy stop require removal before pin stow and preserve eye orientation',()=>{
 for(const source of ['DUMMY','PATTERN']){let s=prepared(source);const side=source==='DUMMY'?'L':'R';s=step(s,run(side,source),{type:'TRACE_TICK',delta:2},run('BOTH',source),ev('TRACE_FINISH'));assert.equal(s.traceRig.status,'held');assert.equal(s.pendingTrace,null);s=step(s,ev('TRACE_REMOVE'));assert.deepEqual(c(s.traceRig.plan.map(p=>p.kind)),['detach','retract']);s=step(s,ev('TRACE_FINISH'));assert.equal(s.traceRig.status,'empty');}
});
test('goggle is single-eye hand supported and flexible rims route to dummy',()=>{
 let s=prepared('FRAME','R','goggle');s=step(s,run('R'));assert.equal(s.scan,undefined);s=step(s,ev('TRACE_SUPPORT'),run());assert.equal(s.scan,undefined);s=step(s,run('R'));assert.equal(s.scan.status,'scanning');s=step(s,ev('TRACE_SUPPORT'));assert.equal(s.traceRig.handSupported,true);s=step(s,ev('TRACE_FINISH'));assert.equal(s.pendingTrace.measuredFPD,null);assert.equal(s.pendingTrace.eyes.length,1);s=step(E.initial(),install('FRAME','R','standard','flexible'));assert.equal(s.traceRig,undefined);s=step(s,install('DUMMY','R','standard','flexible'));assert.equal(s.traceRig.status,'installing');
});
test('physical semiauto moves to start then waits and handles separate rim placements',()=>{
 let s=step(prepared(),run('BOTH','FRAME',3000));assert.equal(s.scan.status,'positioning');s=step(s,ev('TRACE_FINISH'));assert.equal(s.scan.status,'waiting');for(let i=0;i<2;i++){s=step(s,ev('TRACER_PLACE'),run());assert.equal(s.scan.plan[0].kind,'sweep','already manually seated stylus must not lift and enter again');s=step(s,ev('TRACE_FINISH'));assert.equal(s.scan.status,i?'complete':'waiting');}assert.deepEqual(c(s.pendingTrace.eyes),['R','L']);
});
test('circumference error includes retrace indication and no valid DATA SET',()=>{
 let s=prepared();s.caseData=c(s.caseData);delete s.caseData.frame.contourCurves;s.caseData.frame.contours.L=s.caseData.frame.contours.L.map(p=>({x:p.x*1.2,y:p.y}));s=step(s,run());assert.ok(s.scan.plan.some(p=>p.kind==='retry'));assert.equal(s.scan.plan.filter(p=>p.kind==='sweep').length,4);s=step(s,ev('TRACE_FINISH'),ev('DATA_SET'));assert.equal(s.loaded,false);assert.equal(s.pendingTrace.completed,false);
});
test('metric geometry preserves DBL and contacts for diverse convex contours without modifying data',()=>{
 const V=LAB.tracingView,box=[{x:0,y:0},{x:40,y:0},{x:40,y:20},{x:0,y:20}];
 // Off-centre samples distinguish the outward surface normal from both the
 // travel tangent and a shortcut that merely points at the contour centre.
 for(const [t,x,y] of [[1/12,0,-1],[3/8,1,0],[7/12,0,1],[23/24,-1,0]]){
  const a=V.directionAt(box,t)*Math.PI/180;
  assert.ok(Math.abs(-Math.sin(a)-x)<1e-8&&Math.abs(Math.cos(a)-y)<1e-8,'probe tip faces the outward surface normal');
 }
 for(const ps of [box,[...box].reverse(),box.map(p=>({x:-p.x,y:p.y})),[box[0],...box,box[0]]]){
  const start=V.directionAt(ps,0),end=V.directionAt(ps,1);
  assert.ok(Math.abs(start-end)<1e-8,'closed seam retains the same orientation');
  const center=ps.reduce((c,p)=>({x:c.x+p.x/ps.length,y:c.y+p.y/ps.length}),{x:0,y:0});
  for(let i=0;i<=100;i++){
   const angle=V.directionAt(ps,i/100)*Math.PI/180,p=V.pointAt(ps,i/100);
   assert.ok(Number.isFinite(angle));
   assert.ok(-Math.sin(angle)*(center.x-p.x)+Math.cos(angle)*(center.y-p.y)<0,'frame tip stays outward after winding reversal or mirroring');
  }
 }
 assert.equal(V.directionAt([{x:1,y:1},{x:1,y:1},{x:1,y:1}],.5),0,'degenerate samples never emit NaN');
 for(const frame0 of LAB.data.frames){if(!frame0.contours)continue;const f=c(frame0),before=c(f),g=LAB.tracingView.geometry(f,null,'FRAME');for(const eye of ['R','L']){assert.ok(g.paths[eye].includes(g.contacts[eye].top));assert.ok(g.paths[eye].includes(g.contacts[eye].bottom));assert.ok(g.paths[eye].every(p=>p.x>=46&&p.x<=318&&p.y>=57&&p.y<=159));}const gap=Math.min(...g.paths.L.map(p=>p.x))-Math.max(...g.paths.R.map(p=>p.x));assert.ok(Math.abs(gap/g.scale-f.dbl)<1e-6);assert.deepEqual(f,before);}
 for(const [w,h,left] of [[100,6,35],[12,70,90],[140,95,15]]){const rectangle=(a,b)=>[{x:-a/2,y:-b/2},{x:a/2,y:-b/2},{x:a/2,y:b/2},{x:-a/2,y:b/2}],f={dbl:25,contours:{R:rectangle(w,h),L:rectangle(left,h/2)}},g=LAB.tracingView.geometry(f,null,'FRAME'),d=LAB.tracingView.geometry(f,null,'DUMMY');assert.ok(g.paths.R[0].x>g.paths.R[1].x,'operator front view reverses wearer X');assert.ok(d.paths.R[0].x<d.paths.R[1].x,'dummy convex view retains wearer X');for(const e of ['R','L'])assert.ok(g.paths[e].every(p=>p.x>=46&&p.x<=318&&p.y>=57&&p.y<=159));}
});
test('mechanical poses are continuous across every phase including transfer then locate',()=>{
 const V=LAB.tracingView;
 for(const source of ['FRAME','DUMMY','PATTERN']){
  const s=step(prepared(source),run(source==='FRAME'?'BOTH':source==='DUMMY'?'L':'R',source)),g=V.geometry(s.caseData.frame,null,source),plan=s.scan.plan;
  let previous;
  for(let index=0;index<plan.length;index++){
   const p=plan[index],start=V.mechanismAt(g,source,{...p,index,plan,t:0}),end=V.mechanismAt(g,source,{...p,index,plan,t:1});
   if(previous)for(const key of ['x','y','cx','cy','lift'])assert.ok(Math.abs(start[key]-previous[key])<1e-7,source+' '+p.kind+' '+key);
   if(['locate','transfer'].includes(p.kind)){assert.equal(start.lift,0);assert.equal(end.lift,0);}
   if(p.kind==='sweep'){assert.equal(start.lift,1);assert.equal(end.lift,1);assert.equal(start.cx,end.cx);assert.equal(start.cy,end.cy);}
   previous=end;
  }
  assert.equal(previous.lift,0);assert.equal(previous.cx,182);
 }
});
test('stopping retracts the frame before homing and holds external pins until removal',()=>{
 const V=LAB.tracingView;
 for(const source of ['FRAME','DUMMY','PATTERN']){
  let s=step(prepared(source),run(source==='FRAME'?'R':source==='DUMMY'?'L':'R',source));
  const before=s.scan.plan.slice(0,s.scan.plan.findIndex(p=>p.kind==='sweep')).reduce((n,p)=>n+p.duration,0);
  s=step(s,{type:'TRACE_TICK',delta:before+.9});const g=V.geometry(s.caseData.frame,null,source),pose=V.mechanismAt(g,source,LAB.tracing.phase(s));
  s=step(s,ev('TRACE_STOP'));const at=s.scan.stopAt;
  assert.deepEqual(V.mechanismAt(g,source,LAB.tracing.phase(s),at),pose);
  if(source==='FRAME'){
   const mid=V.mechanismAt(g,source,{...LAB.tracing.phase(s),t:.4},at);assert.equal(mid.lift,0);assert.equal(mid.cx,pose.cx);
  }else{
   s=step(s,ev('TRACE_FINISH'),ev('TRACE_REMOVE'));assert.deepEqual(V.mechanismAt(g,source,LAB.tracing.phase(s),at),pose);
   const p={...s.traceRig.plan[1],index:1,plan:s.traceRig.plan,t:1},last=V.mechanismAt(g,source,p,at);assert.equal(last.lift,0);
   const empty=step(s,ev('TRACE_FINISH')),parked=V.mechanismAt(g,source,LAB.tracing.phase(empty));
   for(const key of ['x','y','cx','cy','slide','lift','rotor'])assert.ok(Math.abs(last[key]-parked[key])<1e-7,'removal completion jump: '+key);
   const retracting={...s,traceRig:{...s.traceRig,elapsed:s.traceRig.plan[0].duration+.1}};
   assert.ok(Math.abs(LAB.tracing.clockDelta(retracting,.1)-.02)<1e-8,'removal leaves time to withdraw, lower and park');
  }
 }
});
test('external pin raises and retracts outside the solid and the turntable encloses every contour',()=>{
 const V=LAB.tracingView;
 const inside=(ps,q)=>{let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;};
 for(const source of ['FRAME','PATTERN','DUMMY'])for(const f of LAB.data.frames){
  if(!f.contours)continue;const g=V.geometry(f,null,source);
  for(const e of ['R','L']){assert.ok(g.paths[e].every(p=>Math.hypot(p.x-g.centers[e],p.y-108)<=45.000001));assert.ok(g.centers[e]-61>=34&&g.centers[e]+61<=330);}
 }
 for(const source of ['PATTERN','DUMMY']){
  const s=step(prepared(source),run(source==='DUMMY'?'L':'R',source)),g=V.geometry(s.caseData.frame,null,source),plan=s.scan.plan;
  for(let index=0;index<plan.length;index++)for(let i=0;i<=100;i++){
   const ph={...plan[index],index,plan,t:i/100},q=V.mechanismAt(g,source,ph);
   if(q.lift<=0)continue;
   const angle=q.angle*Math.PI/180,center={x:q.x-3*Math.sin(angle),y:q.y+3*Math.cos(angle)};
   // Test the physical circular pin body, not just its nominal contact point.
   for(let k=0;k<24;k++){const a=k*Math.PI/12;assert.ok(!inside(g.paths[ph.eye],{x:center.x+2.99*Math.cos(a),y:center.y+2.99*Math.sin(a)}),source+' '+ph.kind+' raised pin intersects solid');}
  }
 }
});
test('extended frame metadata and optional XYZ validate roundtrip and reject inconsistent geometry',()=>{
 let w=c(LAB.workorders.defaults());w.frame={type:'MTL',dbl:20,tracing:{mount:'goggle',rigidity:'normal',revision:1,source:'teaching'},contours:{R:[{x:-25,y:-15},{x:25,y:-15},{x:25,y:15},{x:-25,y:15}],L:[{x:-20,y:-12},{x:20,y:-12},{x:20,y:12},{x:-20,y:12}]}};w.frame.curve3D=Object.fromEntries(['R','L'].map(e=>[e,{points:w.frame.contours[e].map((p,i)=>({...p,z:i%2?2:0}))}]));let made=LAB.workorders.create(w);assert.equal(made.frame.tracing.mount,'goggle');assert.equal(made.frame.curve3D.R.points[1].z,2);const ctl=S.createCustom(w);assert.equal(S.import(S.export(ctl)).state.caseData.frame.tracing.mount,'goggle');w.frame.curve3D.R.points[0].x++;assert.throws(()=>LAB.workorders.create(w),/XY/);
});
test('unfinished physical operations restore safely without automatic pin motion or data commits',()=>{
 for(const source of ['FRAME','PATTERN']){let ctl=S.dispatch(S.create(LAB.data.cases[0].id),install(source));let restored=S.import(S.export(ctl));assert.equal(LAB.tracing.active(restored.state),false);assert.equal(restored.state.traceRig.status,'empty');ctl=S.dispatch(ctl,ev('TRACE_FINISH'));ctl=S.dispatch(ctl,run(source==='FRAME'?'BOTH':'R',source));ctl=S.dispatch(ctl,{type:'TRACE_TICK',delta:2});restored=S.import(S.export(ctl));assert.equal(restored.state.scan.status,'stopped');assert.equal(restored.state.pendingTrace,null);assert.equal(restored.state.traceRig.status,source==='FRAME'?'released':'held');}
});
test('presentation clock slows withdrawal and homing without changing replay durations or frame-rate results',()=>{
 for(const source of ['FRAME','PATTERN','DUMMY']){
  const s=step(prepared(source),run(source==='FRAME'?'BOTH':source==='DUMMY'?'L':'R',source)),before=c(s);
  const duration=LAB.tracing.displayDuration(s);
  assert.ok(duration>s.scan.duration);
  for(const fps of [30,60,144]){
   let elapsed=0;
   for(let wall=0;wall<duration;){
    const dt=Math.min(1/fps,duration-wall);
    elapsed+=LAB.tracing.clockDelta(s,dt,elapsed);wall+=dt;
   }
   assert.ok(Math.abs(elapsed-s.scan.duration)<1e-8,'frame-rate independent clock');
  }
  let elapsed=0;
  for(const p of s.scan.plan){
   const at={...s,scan:{...s.scan,elapsed:elapsed+p.duration/2}};
   const slow=['lift','retract','home','transfer'].includes(p.kind);
   assert.ok(Math.abs(LAB.tracing.clockDelta(at,.1)-(slow?.04:.1))<1e-8);
   elapsed+=p.duration;
  }
  assert.deepEqual(c(s),before);
  assert.equal(LAB.tracing.clockDelta(s,0),0);
  assert.equal(LAB.tracing.clockDelta(s,NaN),0);
 }
});
test('closing turntable rotation stays continuous through zero slide and the completed pose',()=>{
 const V=LAB.tracingView,angle=(a,b)=>Math.atan2(Math.sin((a-b)*Math.PI/180),Math.cos((a-b)*Math.PI/180))*180/Math.PI;
 for(const source of ['FRAME','PATTERN','DUMMY']){
  const s=step(prepared(source),run(source==='FRAME'?'BOTH':source==='DUMMY'?'L':'R',source)),g=V.geometry(s.caseData.frame,null,source),plan=s.scan.plan;
  let prev;
  for(let index=0;index<plan.length;index++){
   for(let i=0;i<=500;i++){
    const p={...plan[index],index,plan,t:i/500},q=V.mechanismAt(g,source,p);
    if(prev&&['lift','retract','home','release'].includes(p.kind)){
     assert.ok(Math.abs(angle(q.rotor,prev.rotor))<1.1,source+' '+p.kind+' rotor jerk');
     assert.ok(Math.abs(q.slide-prev.slide)<.3,source+' '+p.kind+' slide jerk');
    }
    prev=q;
   }
  }
  const complete=V.mechanismAt(g,source,LAB.tracing.phase(step(s,ev('TRACE_FINISH'))));
  assert.equal(complete.slide,source==='FRAME'?0:58,'external pin stows at the outer carrier, not the frame slide origin');
  for(const k of ['x','y','cx','cy','slide','lift'])assert.ok(Math.abs(prev[k]-complete[k])<1e-8,k+' completion jump');
  assert.ok(Math.abs(angle(prev.rotor,complete.rotor))<1e-8);
 }
});
fs.writeFileSync(path.join(root,'test-results/tracing.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:25,checks},null,2));
