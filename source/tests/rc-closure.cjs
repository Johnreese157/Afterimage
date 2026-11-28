const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,render}=require('./load.cjs'),lab=load(),{LAB,root,html}=lab,E=LAB.engine,S=LAB.session,C=LAB.tracerCalibration,checks=[];
const cp=x=>JSON.parse(JSON.stringify(x)),step=(s,...es)=>es.reduce(E.dispatch,s),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function test(name,f){f();checks.push(name);console.log('PASS',name);}
function ready(diameter=70,mode='AUT',frame='MTL'){
 const spec=cp(LAB.workorders.defaults());spec.lens.blankDiameter={R:diameter,L:diameter};
 return step(E.initial(LAB.workorders.create(spec)),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'SET',field:'frame',value:frame},{type:'SET',field:'mode',value:mode});
}
const start=s=>step(s,{type:'BLOCK'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'});
function parameter(s,id){s=step(s,{type:'MENU'},{type:'MENU'});for(let i=0;i<30&&s.paramCursor!==id;i++)s=step(s,{type:'CURSOR',direction:1});assert.equal(s.paramCursor,id);return step(s,{type:'ADJUST',direction:1},{type:'MENU'});}
function calibrate(s,fixture='F45'){s=step(s,{type:'TC_INSTALL',fixture},{type:'TC_ENTER'},{type:'TRACE_RUN',source:'FRAME',side:'BOTH'});if(C.config(s).status==='confirm')s=step(s,{type:'TRACE_RUN',source:'FRAME',side:'BOTH'});return step(s,{type:'TC_FINISH'});}
test('undersized AUT and GUI stop during measurement, even with FINISH or coarse ticks',()=>{
 for(const mode of ['AUT','GUI','EX'])for(const event of [{type:'FINISH'},{type:'TICK',delta:1}]){
  let s=step(start(ready(40,mode)),event);
  assert.equal(s.workflow.step,'SIZE_WARNING');assert.equal(s.phase,'awaiting');assert.equal(s.screen,'BEVEL');assert.equal(s.runs.length,0);
  assert.equal(s.progress,.2);assert.equal((s.workpieces.R.materialHistory||[]).length,0);
  const before=cp(s.snapshot);s=step(s,{type:'START'},{type:'FINISH'},{type:'SELECT'},{type:'ADJUST',direction:1},{type:'MENU'});assert.deepEqual(cp(s.snapshot),before);assert.equal(s.workflow.step,'SIZE_WARNING');
  const lcd=render(lab,s).html;assert.match(lcd,/insufficient-outline/);
  s=step(s,{type:'STOP'});assert.equal(s.phase,'clamped');assert.equal(s.snapshot,null);assert.equal((s.workpieces.R.materialHistory||[]).length,0);
 }
});
test('flat measurement omission keeps manual exception, SFB and append preparation force check',()=>{
 let s=parameter(ready(40,'FLAT','PNT'),'MEASURE_FLAT');
 assert.equal(s.parameters.measureFlat,'None');
 const noMeasure=step(start(s),{type:'FINISH'});assert.equal(noMeasure.phase,'complete');assert.equal(noMeasure.result.coverage.covered,false);
 for(const measured of [ready(40,'FLAT','PNT'),step(s,{type:'SFB'}),parameter(s,'ADD_SFB'),ready(40,'AUT','NYL')]){
  const r=step(start(measured),{type:'FINISH'});assert.equal(r.workflow.step,'SIZE_WARNING');
 }
});
test('range checks allow 90, reject 90.01 and 100, keeping workorder analysis available',()=>{
 for(const d of [90,90.01,100]){
  const s=start(ready(d));assert.equal(s.phase,d===90?'running':'clamped');
  if(d>90){assert.equal(s.feedback.classification,'machine-unsupported');assert.equal(LAB.assessment.processingRange(s).status,'outside-declared-bound');assert.equal(s.runs.length,0);}
 }
 assert.equal(step(start(ready()),{type:'FINISH'}).phase,'complete');
});
test('real rule18 undersized completed file requires explicit migration and becomes warning',()=>{
 const file=path.join(root,'tests/fixtures/v080-rule18-insufficient-blank.json'),text=fs.readFileSync(file,'utf8');
 assert.equal(JSON.parse(text).replayVersion,18);assert.throws(()=>S.import(text),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');
 const c=S.import(text,{allowLegacyReplay:true});assert.equal(c.migration.toReplay,23);assert.equal(c.state.workflow.step,'SIZE_WARNING');assert.equal(c.state.runs.length,0);
 assert.deepEqual(cp(S.import(S.export(c)).state),cp(c.state));assert.equal(fs.readFileSync(file,'utf8'),text);
});
test('calibration changes later acquisition and does not alter loaded data or workorder truth',()=>{
 let s=ready(),original=cp(s.trace),truth=cp(s.caseData),perimeter=E.traceLengths(s).R;
 s=step(s,{type:'TC_SETUP',kind:'FRAME',value:.5});
 const drifted=step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'});near(E.traceLengths(drifted).R/perimeter,1+.5/162.83);
 const before=JSON.stringify(s);let calibrated=calibrate(s);assert.equal(JSON.stringify(s),before);
 assert.equal(C.config(calibrated).status,'calibrated');near(C.factor(calibrated,'FRAME'),1);near(C.factor(calibrated,'PATTERN'),1);
 assert.deepEqual(cp(calibrated.trace),original);assert.deepEqual(cp(calibrated.caseData),truth);
 calibrated=step(calibrated,{type:'TC_REMOVE'},{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'});near(E.traceLengths(calibrated).R,perimeter);
});
test('calibration requires independent remeasurement, DATA then MENU preserves the workorder',()=>{
 const fixture=step(E.initial(),{type:'TC_INSTALL',fixture:'F45'});assert.equal(C.config(fixture).fixture,'F45');assert.match(fixture.feedback.text,/□45/);assert.doesNotMatch(fixture.feedback.text,/F45/);
 let s=calibrate(E.initial());s=step(s,{type:'DATA_SET'});assert.equal(C.config(s).loaded,false);
 s=step(s,{type:'TC_VERIFY'},{type:'DATA_SET'});assert.equal(C.config(s).loaded,false);
 s=step(s,{type:'TC_FINISH'},{type:'DATA_SET'},{type:'MENU'});assert.equal(s.screen,'MENU');near(E.traceLengths(s).R,162.83);near(E.traceLengths(s).L,162.83);assert.equal(C.config(s).readings.tolerance,.05);assert.equal(s.loaded,false);
 assert.match(render(lab,s).html,/162\.83/);s=step(s,{type:'TC_REMOVE'});assert.equal(E.traceLengths(s).R,null);
});
test('over 1mm confirms, L/R cancel; wrong fixture cannot masquerade as standard',()=>{
 for(const value of [1,1.01,-1.01]){
  let s=step(E.initial(),{type:'TC_SETUP',kind:'FRAME',value},{type:'TC_INSTALL',fixture:'F45'},{type:'TC_ENTER'},{type:'TRACE_RUN',side:'BOTH',source:'FRAME'});
  assert.equal(C.config(s).status,Math.abs(value)>1?'confirm':'running');
  const factor=C.config(s).factor.FRAME;s=step(s,{type:'TRACE_RUN',side:'L',source:'FRAME'});assert.equal(C.config(s).status,'ready');near(C.config(s).factor.FRAME,factor);
 }
 const s=step(E.initial(),{type:'TC_INSTALL',fixture:'OTHER'},{type:'TC_ENTER'},{type:'TRACE_RUN',side:'BOTH',source:'FRAME'},{type:'TRACE_RUN',side:'BOTH',source:'FRAME'});assert.equal(C.config(s).status,'confirm');near(C.config(s).factor.FRAME,1);
});
test('template calibration has independent bank, single readout and 0.10 tolerance',()=>{
 let s=step(E.initial(),{type:'TC_SETUP',kind:'PATTERN',value:-.6});s=calibrate(s,'PATTERN');near(C.factor(s,'PATTERN'),1);near(C.config(s).factor.FRAME,1);
 s=step(s,{type:'TC_VERIFY'},{type:'TC_FINISH'},{type:'DATA_SET'});assert.equal(E.traceLengths(s).L,null);near(E.traceLengths(s).R,162.83);assert.equal(C.config(s).readings.tolerance,.1);
});
test('cancel, rejected reboot and editing cannot leak uncommitted calibration',()=>{
 let s=step(E.initial(),{type:'TC_SETUP',kind:'FRAME',value:.5},{type:'TC_INSTALL',fixture:'F45'},{type:'TC_ENTER'},{type:'TC_RUN'},{type:'TC_TICK',delta:1});
 const before=cp(C.config(s));s=step(s,{type:'POWER_CYCLE'});assert.deepEqual(cp(C.config(s)),before);
 s=step(s,{type:'TC_REMOVE'},{type:'TC_SETUP',kind:'FRAME',value:2},{type:'TC_INSTALL',fixture:'PATTERN'});assert.deepEqual(cp(C.config(s)),before);
 s=step(s,{type:'TC_CANCEL'},{type:'TC_FINISH'});near(C.config(s).factor.FRAME,1);s=step(s,{type:'TC_REMOVE'},{type:'POWER_CYCLE'});near(C.config(s).drift.FRAME,.5);
});
test('session replay validates calibration events and restores running calibration safely stopped',()=>{
 let c=S.create('first-night');for(const e of [{type:'TC_SETUP',kind:'FRAME',value:.5},{type:'TC_INSTALL',fixture:'F45'},{type:'TC_ENTER'},{type:'TC_RUN'},{type:'TC_TICK',delta:1}])c=S.dispatch(c,e);
 const restored=S.import(S.export(c));assert.equal(C.config(restored.state).status,'ready');near(C.config(restored.state).factor.FRAME,1);assert.equal(restored.resumedPaused,true);
 c=S.dispatch(c,{type:'TC_FINISH'});assert.deepEqual(cp(S.import(S.export(c)).state),cp(c.state));
 const fake=JSON.parse(S.export(c));fake.replayVersion=18;assert.throws(()=>S.import(JSON.stringify(fake),{allowLegacyReplay:true}),/校准/);
 for(const e of [{type:'TC_SETUP',kind:'FRAME',value:NaN},{type:'TC_INSTALL',fixture:'fake'},{type:'TC_TICK',delta:61}])assert.throws(()=>S.dispatch(c,e));
});
fs.writeFileSync(path.join(root,'test-results/rc-closure.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:10,checks},null,2));
