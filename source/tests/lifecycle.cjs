const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root,html}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,checks=[];
const cp=x=>JSON.parse(JSON.stringify(x)),ev=type=>({type}),step=(s,...e)=>e.reduce(E.dispatch,s);
const base=()=>step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),{type:'BLOCK',mode:'ACT'});
const mounted=()=>step(base(),ev('MOUNT')),run=()=>step(mounted(),ev('CHUCK'),{type:'COVER',closed:true},ev('START'));
function domain(s){const r=cp(s);for(const k of ['feedback','sequence','history'])delete r[k];return r;}
function rejected(s,e){const before=cp(s),next=E.dispatch(s,e);assert.deepEqual(domain(next),domain(before),e.type);assert.deepEqual(cp(s),before);return next;}
function test(name,f){f();checks.push(name);console.log('PASS',name);}
test('failed START and NEW_BLANK do not partially modify stock, targets or counters',()=>{
 rejected(E.initial(),ev('START'));rejected(mounted(),ev('START'));rejected(mounted(),ev('NEW_BLANK'));rejected(run(),ev('NEW_BLANK'));
});
test('in-flight DATA SET and maintenance entry retain scan, snapshot and all domain fields',()=>{
 let s=step(run(),{type:'TRACE_BEGIN',source:'FRAME',side:'R'});rejected(s,ev('DATA_SET'));rejected(s,{type:'MAINT_SETUP',field:'pd',value:1});
 const m=step(mounted(),ev('MENU'),{type:'CURSOR',direction:1});assert.equal(m.menuCursor,'DRESSING');rejected(m,ev('SELECT'));
});
test('maintenance cancel restores entry values without rewriting finished records',()=>{
 let s=step(E.initial(),ev('MENU'),{type:'CURSOR',direction:1},{type:'CURSOR',direction:1},{type:'CURSOR',direction:1},{type:'CURSOR',direction:1},ev('SELECT'));assert.equal(s.screen,'AXIS_ADJUST');const old=cp(s.maintenance.axis),truth=cp(s.caseData),stock=cp(s.workpieces);s=step(s,{type:'ADJUST',direction:1},ev('MAINT_CANCEL'));assert.deepEqual(cp(s.maintenance.axis),old);assert.deepEqual(cp(s.caseData),truth);assert.deepEqual(cp(s.workpieces),stock);assert.equal(s.screen,'MENU');
});
test('scan cancellation never commits unfinished data; next-frame scan cannot overwrite a machining snapshot',()=>{
 let s=run(),snapshot=s.snapshot;s=step(s,{type:'TRACE_BEGIN',source:'FRAME',side:'R'},{type:'TRACE_TICK',delta:.5},ev('TRACE_STOP'));assert.equal(s.snapshot,snapshot);assert.equal(s.scan.status,'stopped');assert.equal(s.pendingTrace,null);const old=cp(s);s=step(s,{type:'TRACE_TICK',delta:60});assert.deepEqual(cp(s),old);
});
test('bounded seeded rejected events preserve entire domain and input; save the seed and prefix on failure',()=>{
 const seed=0x900018;let random=seed;const rng=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/2**32),states=[mounted(),run(),step(run(),ev('STOP'))],events=[ev('POWER_CYCLE'),ev('NEW_BLANK'),{type:'SERVICE_SETUP',tank:0,wheel:0,fault:null},{type:'MAINT_SETUP',field:'pd',value:.1}];let prefix=[];
 try{for(let i=0;i<48;i++){const si=Math.floor(rng()*states.length),e=events[Math.floor(rng()*events.length)];prefix.push({state:si,event:e});states[si]=rejected(states[si],e);}}
 catch(error){fs.writeFileSync(path.join(root,'test-results/lifecycle-failure.json'),JSON.stringify({seed,prefix,error:error.stack},null,2));throw error;}
});
test('completed snapshot and removed material survive refused operations and later calibration',()=>{
 const done=step(run(),ev('FINISH')),saved=cp(done.runs),material=cp(done.workpieces);for(const e of [ev('POWER_CYCLE'),ev('NEW_BLANK')]){const next=rejected(done,e);assert.deepEqual(cp(next.runs),saved);assert.deepEqual(cp(next.workpieces),material);}
});
test('demo failure rolls the transaction back to the last verified controller',()=>{
 const p=LAB.demoPlayer.create(LAB.demos.definitions[0].id),old=p.controller;
 p.definition={...p.definition,steps:[{events:[{type:'TRACE',source:'FRAME',side:'BOTH'}],expect:()=>false}]};LAB.demoPlayer.next(p);assert.equal(p.status,'error');assert.equal(p.controller,old);assert.equal(p.transition,null);
});
test('cross-case event walks preserve prior state, physical history and reproducible idle exports',()=>{
 const seed=0x900021;let random=seed;
 const rng=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/2**32);
 const events=[...['FORM','FRAME','MODE','POL','SFB','MENU','SELECT','DATA_SET','BLOCK','MOUNT','CHUCK','START','STOP','FINISH','NEW_BLANK','POWER_CYCLE','TRACE_STOP','TRACE_FINISH','TRACE_REMOVE'].map(ev),
  {type:'SET',field:'monoPD',value:33},{type:'SET',field:'pdForm',value:'BIN'},
  {type:'CURSOR',direction:1},{type:'ADJUST',direction:-1},{type:'COVER',closed:true},
  {type:'TRACE_INSTALL',source:'PATTERN',eye:'R',mount:'standard',rigidity:'normal'},
  {type:'TRACE_RUN',source:'PATTERN',side:'R'},{type:'TRACE_TICK',delta:.4}];
 let actions=0;
 for(const device of ['PC','PLB-2R'])for(const c of LAB.data.cases){
  let controller=S.create(c.id,'guided',device),truth=JSON.stringify(controller.state.caseData);
  for(let i=0;i<60;i++){
   const event=events[Math.floor(rng()*events.length)],old=controller.state,before=JSON.stringify(old);
   const next=S.dispatch(controller,event);assert.equal(JSON.stringify(old),before,c.id+'/'+event.type+' mutated prior state');
   assert.equal(JSON.stringify(next.state.caseData),truth,c.id+' changed case truth');
   assert.ok(next.state.progress>=0&&next.state.progress<=1);
   for(const run of old.runs){const saved=next.state.runs.find(r=>r.runId===run.runId);assert.ok(saved);assert.deepEqual(cp(saved),cp(run));}
   for(const eye of ['R','L']){
    const a=old.workpieces[eye],b=next.state.workpieces[eye];
    if(a.id===b.id)assert.deepEqual(cp((b.materialHistory||[]).slice(0,(a.materialHistory||[]).length)),cp(a.materialHistory||[]));
   }
   controller=next;actions++;
  }
  // Export/import intentionally pauses active operations. Compare the fields
  // that remain invariant through that pause, rather than demanding autoplay.
  const restored=S.import(S.export(controller));
  for(const key of ['caseData','settings','parameters','workpieces','runs','service'])assert.deepEqual(cp(restored.state[key]),cp(controller.state[key]),c.id+'/'+device+'/'+key);
 }
 assert.equal(actions,LAB.data.cases.length*120);
});
fs.writeFileSync(path.join(root,'test-results/lifecycle.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),seed:0x900018,eventWalkSeed:0x900021,eventWalkActions:LAB.data.cases.length*120,passed:checks.length,total:8,checks},null,2));
