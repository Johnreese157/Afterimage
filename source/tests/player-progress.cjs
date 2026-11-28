'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const {load,root}=require('./load.cjs');

// This helper deliberately uses public session events, never injected machine
// state. Browser tests can reuse its source with their own LAB.session object.
function processPair(S,mode='guided',options={}){
 let c=S.create(options.caseId||'first-night',mode,options.deviceType||'PLB-2R');
 const dispatch=e=>{c=S.dispatch(c,e);};
 dispatch({type:'TRACE',source:'FRAME',side:'BOTH'});dispatch({type:'DATA_SET'});
 for(const eye of ['R','L']){
  if(c.state.eye!==eye)dispatch({type:'EYE',eye});
  if(options.material)dispatch({type:'SET',field:'material',value:options.material});
  dispatch({type:'SET',field:'heightForm',value:'BT'});
  dispatch({type:'SET',field:'height',value:20});
  dispatch({type:'BLOCK',mode:'ACT'});dispatch({type:'MOUNT'});dispatch({type:'CHUCK'});dispatch({type:'COVER',closed:true});
  dispatch({type:'START'});dispatch({type:'FINISH'});
  for(let i=0;c.state.phase==='awaiting'&&i<4;i++){dispatch({type:'START'});dispatch({type:'FINISH'});}
  if(!c.state.completed[eye])throw Error('Pair fixture did not finish '+eye+': '+c.state.feedback.text);
  if(eye==='R'){dispatch({type:'COVER',closed:false});dispatch({type:'CHUCK'});dispatch({type:'MOUNT'});}
 }
 return c;
}
function processCustomPair(LAB,spec,{sfb=false,frontAndRear=false,mode='guided'}={}){
 const S=LAB.session;let c=S.createCustom(spec,mode,'PLB-2R');const d=e=>c=S.dispatch(c,e);
 d({type:'TRACE',source:'FRAME',side:'BOTH'});d({type:'DATA_SET'});
 if(frontAndRear){
  d({type:'MENU'});for(let n=0;c.state.menuCursor!=='SFB_SETTINGS'&&n<15;n++)d({type:'CURSOR',direction:1});
  d({type:'SELECT'});for(let n=0;c.state.simulation.cursor!=='SFB_MODE'&&n<20;n++)d({type:'CURSOR',direction:1});
  if(c.state.simulation.cursor!=='SFB_MODE')throw Error('SFB preset menu not reached');
  d({type:'ADJUST',direction:1});d({type:'SELECT'});d({type:'MENU'});d({type:'MENU'});
 }
 for(const eye of ['R','L']){
  if(c.state.eye!==eye)d({type:'EYE',eye});
  for(const [field,value] of Object.entries({material:c.state.caseData.lens.material,fpd:LAB.engine.fpd(c.state.caseData.frame),pdForm:'MONO',monoPD:c.state.caseData.truth.monoPD[eye],heightForm:'BT',height:c.state.caseData.truth.height[eye]}))d({type:'SET',field,value});
  if(c.state.settings.sfb!==sfb)d({type:'SFB'});
  for(const e of [{type:'BLOCK',mode:'ACT'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'},{type:'FINISH'}])d(e);
  for(let n=0;c.state.phase==='awaiting'&&n<4;n++){d({type:'START'});d({type:'FINISH'});}
  if(!c.state.completed[eye])throw Error('Custom pair did not finish '+eye+': '+c.state.feedback.text);
  if(eye==='R'){d({type:'COVER',closed:false});d({type:'CHUCK'});d({type:'MOUNT'});}
 }
 return c;
}
module.exports={processPair,processCustomPair};

function run(){
 const lab=load(),{LAB,context,html}=lab,sourceMode=process.argv.includes('--source'),checks=[];
 context.crypto=crypto.webcrypto;context.TextEncoder=TextEncoder;
 if(sourceMode)vm.runInContext(fs.readFileSync(path.join(root,'src/player-progress.js'),'utf8'),context,{filename:'player-progress.js'});
 const P=LAB.playerProgress,S=LAB.session,clone=x=>JSON.parse(JSON.stringify(x));
 assert.ok(P,'Rebuild the release or run --source for a source-only focused check.');
 let sequence=0;const options=()=>({id:'00000000-0000-4000-8000-'+(++sequence).toString(16).padStart(12,'0'),at:'2026-10-27T00:00:00.000Z'});
 const observe=(c,extra={})=>P.observe(c.state,{started:c.events.some(e=>!['MENU','CURSOR','EYE'].includes(e.type)),...extra});
 const progress=c=>P.create(observe(c),S.export(c),options());
 const reject=(p,mutate,code='PLAYER_PROGRESS_INVALID')=>{const value=clone(p);mutate(value);assert.throws(()=>P.validate(value),e=>e.code===code);};
 function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
 const pair=processPair(S),finished=progress(pair),payload=S.export(pair);

 test('public two-eye session events produce a settlement without changing device state',()=>{
  const before=S.export(pair),o=observe(pair);assert.equal(o.complete,true);assert.equal(o.readyForReview,false);assert.equal(o.eyes.length,2);
  assert.equal(finished.current.status,'completed');assert.equal(finished.current.payload,before);assert.equal(S.export(pair),before);
  assert.equal(finished.history.length,0);assert.equal(P.summary(finished).total,1);assert.equal(P.summary(finished).completed,1);
 });
 test('ready attempts do not count and navigation does not start a practice',()=>{
  let c=S.create('first-night','guided','PLB-2R');let p=progress(c);
  assert.equal(p.current.status,'ready');assert.equal(P.summary(p).total,0);
  c=S.dispatch(c,{type:'MENU'});p=P.update(p,observe(c),S.export(c),options());assert.equal(p.current.status,'ready');
  c=S.dispatch(c,{type:'MENU'});c=S.dispatch(c,{type:'ADJUST',direction:1});p=P.update(p,observe(c),S.export(c),options());assert.equal(p.current.status,'active');assert.equal(P.summary(p).total,1);
 });
 test('one eye and stale workpiece results cannot prematurely complete a pair',()=>{
  const one=clone(pair.state);one.completed.L=null;assert.equal(P.observe(one,{started:true}).complete,false);
  const stale=clone(pair.state);stale.workpieces.L.id+='-replaced';assert.equal(P.observe(stale,{started:true}).complete,false);
  for(const phase of ['running','awaiting','stopped']){const running=clone(pair.state);running.phase=phase;running.snapshot.eye='L';assert.equal(P.observe(running,{started:true}).complete,false,phase);}
 });
 test('independent answers stay hidden until explicit approval of both current runs',()=>{
  const c=processPair(S,'independent'),o=observe(c),p=progress(c),ids=o.eyes.map(x=>x.runId);
  assert.equal(o.readyForReview,true);assert.equal(o.complete,false);assert.ok(o.eyes.every(x=>!x.checks&&!x.review));assert.equal(p.current.result,null);
  const approved=P.approve(p,ids),result=P.update(approved,observe(c,{reviewedRunIds:approved.current.reviewedRunIds}),S.export(c),options());
  assert.equal(result.current.status,'completed');assert.ok(result.current.result.eyes.every(x=>x.checks.length>0));assert.deepEqual(clone(c.state.reviewedRunIds),[]);
  assert.throws(()=>P.approve(p,[ids[0]]));assert.throws(()=>P.approve(p,[ids[0],ids[0]]));
 });
 test('new independent retouch runs need fresh review permission',()=>{
  let c=processPair(S,'independent'),p=progress(c);p=P.approve(p,observe(c).eyes.map(x=>x.runId));
  p=P.update(p,observe(c,{reviewedRunIds:p.current.reviewedRunIds}),S.export(c),options());
  c=S.dispatch(c,{type:'SET',field:'siz',value:-.1});c=S.dispatch(c,{type:'RETOUCH'});c=S.dispatch(c,{type:'FINISH'});
  const o=observe(c,{reviewedRunIds:p.current.reviewedRunIds});assert.equal(o.readyForReview,true);assert.equal(o.complete,false);assert.ok(o.eyes.every(x=>!x.checks));
 });
 test('known wrong material choices reduce the modeled score despite risk labels',()=>{
  const wrong=processPair(S,'guided',{material:'HPL'}),p=progress(wrong);
  assert.equal(wrong.state.completed.R.result.items.find(x=>x.id==='material').status,'risk');
  assert.equal(p.current.result.eyes[0].checks.find(x=>x.id==='material').status,'fail');assert.ok(p.current.result.score<finished.current.result.score);
  assert.equal(p.current.result.verdict,'fail');assert.equal(p.current.result.eyes[0].checks.filter(x=>x.id==='material').length,1);
  const spec=clone(LAB.workorders.defaults()),rectangle=[{x:-25,y:-18},{x:25,y:-18},{x:25,y:18},{x:-25,y:18}];
  spec.frame={type:'MTL',dbl:18,contours:{R:rectangle,L:rectangle},assembly:{kind:'bevel-slot',slotDepth:.1,slotHalfWidth:.1,axialCenter:0,tolerance:.01}};
  const c=processCustomPair(LAB,spec),result=progress(c).current.result;
  assert.equal(c.state.completed.R.result.items.find(x=>x.id==='assembly-declared').status,'fail');
  assert.equal(result.verdict,'fail');assert.ok(result.score<100);assert.ok(result.eyes.every(x=>x.checks.find(c=>c.id==='assembly-declared').status==='fail'));
  spec.frame.assembly.slotDepth=2;spec.frame.assembly.slotHalfWidth=5;spec.frame.assembly.axialCenter=7;
  const fitting=processCustomPair(LAB,spec),fit=progress(fitting).current.result;
  assert.equal(fitting.state.completed.R.result.items.find(x=>x.id==='assembly-declared').status,'pass',JSON.stringify(fitting.state.completed.R.result.assemblyChecks));assert.equal(fit.eyes[0].checks.find(x=>x.id==='assembly-declared').status,'pass');assert.equal(fit.failed,0);assert.equal(fit.score,100);
  const uncertain=clone(fitting.state);for(const eye of ['R','L'])uncertain.completed[eye].result.items.find(x=>x.id==='assembly-declared').status='risk';
  const notVerified=P.create(P.observe(uncertain),S.export(fitting),options()).current.result;
  assert.equal(notVerified.verdict,'unverified');assert.equal(notVerified.unknown,2);assert.equal(notVerified.eyes[0].checks.find(x=>x.id==='assembly-declared').status,'unknown');
  const invalid=clone(c.state);for(const eye of ['R','L'])invalid.completed[eye].result.machining.geometryFits=false;
  assert.ok(P.observe(invalid).eyes.every(x=>x.checks.find(c=>c.id==='section-model').status==='fail'));
  for(const eye of ['R','L'])delete invalid.completed[eye].result.machining;
  assert.ok(P.observe(invalid).eyes.every(x=>x.checks.find(c=>c.id==='section-model').status==='unknown'));
 });
 test('unknown optical orientation and uncertain coverage are excluded and visibly counted',()=>{
  const state=clone(pair.state);for(const eye of ['R','L']){state.completed[eye].result.opticalOrientationMatches=null;state.completed[eye].result.coverage.boundaryUncertain=true;}
  const p=P.create(P.observe(state,{started:true}),payload,options()),r=p.current.result;
  assert.equal(r.eyes[0].checks.find(x=>x.id==='coverage').status,'unknown');assert.equal(r.eyes[0].checks.find(x=>x.id==='orientation').status,'unknown');assert.ok(r.unknown>=4);
  assert.equal(r.score,Math.round(r.passed/(r.passed+r.failed)*10000)/100);
 });
 test('physical unknowns never block settlement or become a fabricated pass',()=>{
  const state=clone(pair.state);state.completed.R.result.pendingOperations=[{id:'glass-edge-chamfer',status:'pending',label:'Physical check',detail:'Not simulated'}];
  const p=P.create(P.observe(state,{started:true}),payload,options());assert.equal(p.current.status,'completed');
  assert.ok(p.current.result.eyes[0].unknown.length);assert.equal(p.current.result.eyes[0].pending[0].id,'glass-edge-chamfer');assert.ok(!p.current.result.eyes[0].checks.some(x=>x.id==='glass-edge-chamfer'));
  const spec=clone(LAB.workorders.defaults()),rectangle=[{x:-25,y:-18},{x:25,y:-18},{x:25,y:18},{x:-25,y:18}];
  spec.frame={type:'MTL',dbl:18,contours:{R:rectangle,L:rectangle}};spec.lens.material='GLS';
  for(const setting of [{},{sfb:true},{sfb:true,frontAndRear:true}]){
   const c=processCustomPair(LAB,spec,setting),r=progress(c).current.result,complete=!!setting.frontAndRear;
   assert.equal(c.state.completed.R.snapshot.executedStages.includes('SFB'),!!setting.sfb);
   assert.equal(r.verdict,complete?'pass':'incomplete');assert.equal(r.score===100,complete);
   for(const eye of r.eyes){assert.equal(eye.checks.find(x=>x.id==='required-glass-chamfer').status,complete?'pass':'fail');assert.ok(eye.pending.some(x=>x.id===(complete?'glass-edge-chamfer':'glass-chamfer-pending')));}
  }
  const free=progress(processCustomPair(LAB,spec,{mode:'explore'})).current.result;
  assert.equal(free.score,null);assert.equal(free.accuracy,null);assert.equal(free.verdict,'incomplete');
 });
 test('applicable cup, EX mode and fixture checks score known errors symmetrically',()=>{
  const state=clone(pair.state);for(const eye of ['R','L']){const run=state.completed[eye];run.snapshot.caseData.lens.material='PC';run.snapshot.caseData.lens.ex=true;run.snapshot.block.cup='suction';run.snapshot.settings.mode='AUT';run.result.fixture={available:true,selectedFits:false};}
  const bad=P.create(P.observe(state,{started:true}),payload,options()).current.result;
  assert.equal(bad.eyes[0].checks.find(x=>x.id==='required-cup').status,'fail');assert.equal(bad.eyes[0].checks.filter(x=>x.id==='required-cup').length,1);assert.equal(bad.eyes[0].checks.find(x=>x.id==='ex-mode').status,'fail');assert.equal(bad.eyes[0].checks.find(x=>x.id==='fixture').status,'fail');
  for(const eye of ['R','L']){const run=state.completed[eye];run.snapshot.block.cup='lens';run.snapshot.settings.mode='EX';run.result.fixture.selectedFits=true;}
  const good=P.create(P.observe(state,{started:true}),payload,options()).current.result;assert.equal(good.passed+good.failed,bad.passed+bad.failed);assert.ok(good.score>bad.score);
 });
 test('a missing required groove remains an incomplete result and cannot improve the score',()=>{
  const state=clone(pair.state);for(const eye of ['R','L']){const r=state.completed[eye];r.snapshot.caseData.frame.type='NYL';r.result.pendingOperations=[{id:'grooving-pending',status:'pending',label:'Groove missing',detail:'Required'}];}
  const p=P.create(P.observe(state,{started:true}),payload,options());assert.equal(p.current.status,'completed');assert.equal(p.current.result.verdict,'incomplete');
  assert.equal(p.current.result.eyes[0].checks.find(x=>x.id==='required-groove').status,'fail');assert.ok(p.current.result.score<finished.current.result.score);assert.equal(P.summary(p).byMode.guided.incomplete,1);
 });
 test('exploration stores feedback and history without any score or accuracy',()=>{
  const c=processPair(S,'explore'),p=progress(c),r=p.current.result,s=P.summary(p);
  assert.equal(r.score,null);assert.equal(r.accuracy,null);assert.ok(r.eyes[0].checks.length);assert.equal(s.byMode.explore.score,null);assert.equal(s.byMode.explore.accuracy,null);
  assert.ok(!/elapsed|duration|timeLimit|seconds/.test(JSON.stringify(Object.keys(p.current))));
 });
 test('retouch keeps one attempt, updates its result, and does not repeat the seen settlement',()=>{
  let c=pair,p=P.markSeen(finished,finished.current.attemptId);const id=p.current.attemptId;
  c=S.dispatch(c,{type:'SET',field:'siz',value:-.1});c=S.dispatch(c,{type:'RETOUCH'});p=P.update(p,observe(c),S.export(c),options());
  assert.equal(p.current.status,'active');assert.equal(p.current.seen,true);assert.equal(p.current.result,null);
  c=S.dispatch(c,{type:'FINISH'});p=P.update(p,observe(c),S.export(c),options());assert.equal(p.current.attemptId,id);assert.equal(p.current.status,'completed');assert.equal(p.current.seen,true);assert.equal(P.summary(p).total,1);
  assert.notEqual(p.current.result.eyes[1].runId,finished.current.result.eyes[1].runId);
 });
 test('changing workorders seals completed records and abandons started work without double counting',()=>{
  let next=S.create('first-night','explore','PLB-2R'),p=P.rotate(finished,observe(next),S.export(next),{...options(),reason:'mode-change'});
  assert.equal(p.history.length,1);assert.equal(p.history[0].payload,payload);assert.equal(P.summary(p).total,1);const sealed=JSON.stringify(p.history[0]);
  next=S.dispatch(next,{type:'TRACE',source:'FRAME',side:'BOTH'});p=P.update(p,observe(next),S.export(next),options());
  const fresh=S.create('first-night','independent','PLB-2R');p=P.rotate(p,observe(fresh),S.export(fresh),{...options(),reason:'mode-change'});
  assert.equal(p.history.length,2);assert.equal(p.history[1].status,'abandoned');assert.equal(p.history[1].result,null);assert.equal(JSON.stringify(p.history[0]),sealed);assert.equal(P.summary(p).total,2);
  p=P.rotate(p,observe(fresh),S.export(fresh),options());assert.equal(p.history.length,2);assert.equal(P.summary(p).total,2);
 });
 test('summary keeps modes separate and historical payloads are never replayed',()=>{
  const oldImport=S.import;S.import=()=>{throw Error('History must not replay');};
  try{const c=processPair(S,'explore'),p=P.rotate(finished,observe(c),S.export(c),options()),s=P.summary(p);assert.equal(s.total,2);assert.equal(s.byMode.guided.completed,1);assert.equal(s.byMode.explore.completed,1);assert.equal(s.byMode.explore.score,null);P.validate(p);}finally{S.import=oldImport;}
 });
 test('idempotent observations preserve dates and snapshots remain detached from callers',()=>{
  const p=P.update(finished,observe(pair),payload,{at:'2026-10-28T00:00:00.000Z'});assert.equal(p.current.updatedAt,finished.current.updatedAt);
  p.current.result.eyes[0].checks[0].label='Changed clone';assert.notEqual(finished.current.result.eyes[0].checks[0].label,p.current.result.eyes[0].checks[0].label);
  const wrong=observe(pair);wrong.caseId='other';assert.throws(()=>P.update(finished,wrong,payload));
  const fresh=S.create('first-night','guided','PLB-2R'),o=observe(fresh),raw=S.export(fresh);
  const archive=P.rotate(finished,o,raw,options()),before=JSON.stringify(archive);
  const next=P.update(archive,o,raw,options());
  assert.equal(next.history,archive.history,'Validated history is shared, not recopied');
  assert.notEqual(next.current,archive.current);assert.ok(Object.isFrozen(next.history));
  assert.throws(()=>{next.history[0].result.eyes[0].checks[0].label='Corrupt';},TypeError);
  assert.equal(JSON.stringify(archive),before);
  const seen=P.markSeen(next,next.history[0].attemptId);assert.equal(seen.history[0].seen,true);assert.equal(archive.history[0].seen,false);
  const invalidCurrent={...next,current:{...next.current,attemptId:next.history[0].attemptId}};assert.throws(()=>P.update(invalidCurrent,o,raw));
  const replaced=clone(next);replaced.history[0].payload='{}';assert.throws(()=>P.update(replaced,o,raw));
  const detached=clone(next),accepted=P.validate(detached);detached.history[0].title='External mutation';assert.notEqual(accepted.history[0].title,detached.history[0].title);
  assert.deepEqual(clone(P.summary(next)),clone(P.summary(archive)));assert.equal(JSON.stringify(next),before);
 });
 test('identity, duplicate attempts, score forgery, timer fields and unsupported schemas are rejected',()=>{
  reject(finished,p=>p.current.caseId='not-the-payload');reject(finished,p=>p.current.mode='explore');reject(finished,p=>p.current.custom=true);
  reject(finished,p=>p.current.deviceType='PC');reject(finished,p=>p.current.result.eyes[0].review.eye='L');reject(finished,p=>p.current.result.eyes[0].checks.splice(0,1));
  reject(finished,p=>p.current.attemptId='');reject(finished,p=>p.history.push(clone(p.current)));reject(finished,p=>p.current.result.score=Infinity);
  reject(finished,p=>p.current.result.score+=1);reject(finished,p=>p.current.elapsedSeconds=1);reject(finished,p=>p.current.result.duration=1);reject(finished,p=>p.schemaVersion=P.schemaVersion+1);
  reject(finished,p=>p.current.result.eyes[0].checks.push(clone(p.current.result.eyes[0].checks[0])));reject(finished,p=>p.current.result.eyes[0].runId=null);
  reject(finished,p=>p.current.payload='null');reject(finished,p=>p.current.result.eyes[0]=null);reject(finished,p=>p.current.result.eyes[0].pending=[null]);reject(finished,p=>p.current.updatedAt='2026-10-26T00:00:00.000Z');
  const original=JSON.stringify(finished),base=JSON.parse(payload);
  const deep=payload.slice(0,-1)+',"extra":'+ '[{"x":'.repeat(16000)+'0'+'}]'.repeat(16000)+'}';
  for(const invalid of [deep,'{"format":',JSON.stringify({...base,events:[{type:'START',extra:{x:1}}]}),JSON.stringify({...base,events:[{type:'UNKNOWN'}]}),JSON.stringify({...base,events:Array(S.limits.events+1).fill({type:'STOP'})})]){
   const candidate=clone(finished);candidate.history=[{...clone(candidate.current),attemptId:options().id,payload:invalid}];
   assert.throws(()=>P.validate(candidate),error=>error.code==='PLAYER_PROGRESS_INVALID'&&error.name!=='RangeError');
   assert.throws(()=>S.inspect(invalid),error=>error.name==='SessionError');assert.equal(JSON.stringify(finished),original);
  }
 });
 test('legacy PC saves retain device identity and migration creates no fake past attempts',()=>{
  const c=S.create('first-night','guided'),p=P.create(observe(c),S.export(c),{...options(),origin:'legacy'});
  assert.equal(p.current.deviceType,'PC');assert.equal(p.current.origin,'legacy');assert.equal(p.history.length,0);assert.equal(P.summary(p).total,0);
  const old=JSON.parse(S.export(c));old.replayVersion=21;const legacy=JSON.stringify(old);
  assert.equal(S.inspect(legacy).replayVersion,21);
  assert.throws(()=>S.import(legacy),error=>error.code==='LEGACY_CONFIRMATION_REQUIRED');
  const migrated=S.import(legacy,{allowLegacyReplay:true});assert.equal(migrated.migration.fromReplay,21);
  assert.equal(P.create(observe(migrated),S.export(migrated),{...options(),origin:'legacy'}).history.length,0);
 });
 test('capacity rejection preserves the caller history and never truncates it',()=>{
  const p=clone(finished);p.current.payload=JSON.stringify({...JSON.parse(payload),padding:'x'.repeat(1024*1024)});assert.throws(()=>P.validate(p));
  const many=clone(finished);many.history=Array(P.limits.attempts+1).fill(finished.current);const count=many.history.length;assert.throws(()=>P.validate(many),e=>e.code==='PLAYER_PROGRESS_CAPACITY');assert.equal(many.history.length,count);
  const full=clone(finished),largePayload=payload+' '.repeat(900*1024);full.current.payload=largePayload;
  full.history=Array.from({length:38},()=>({...clone(finished.current),attemptId:options().id,status:'abandoned',payload:largePayload,result:null}));
  const before=full.history.length;assert.throws(()=>P.validate(full),e=>e.code==='PLAYER_PROGRESS_CAPACITY');assert.equal(full.history.length,before);assert.equal(full.current.payload,largePayload);
 });
 test('custom workorder payloads preserve declared identity through the player wrapper',()=>{
  const spec=LAB.workorders.defaults(),c=S.createCustom(spec,'explore','PLB-2R'),p=progress(c);
  assert.equal(p.current.custom,true);assert.equal(p.current.caseId,c.state.caseId);assert.deepEqual(JSON.parse(p.current.payload).workorder,clone(c.workorder));
 });
 const report={releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:19,checks};
 if(sourceMode)report.sourceSha256=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'src/player-progress.js'))).digest('hex');
 fs.writeFileSync(path.join(root,'test-results/player-progress'+(sourceMode?'-source':'')+'.json'),JSON.stringify(report,null,2));
}
if(require.main===module)run();
