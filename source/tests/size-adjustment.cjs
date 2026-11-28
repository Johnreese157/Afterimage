const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,A=LAB.sizeAdjustment,checks=[];
const ev=type=>({type}),step=(s,...events)=>events.reduce(E.dispatch,s),clean=x=>JSON.parse(JSON.stringify(x));
const set=(field,value)=>({type:'SET',field,value});
function open(s,id='FINISH_PLA_BEVEL'){
 for(let n=0;s.screen!=='MENU'&&n<4;n++)s=step(s,ev('MENU'));
 for(let n=0;s.menuCursor!=='SIZE_ADJUST'&&n<8;n++)s=step(s,ev('CURSOR'));
 s=step(s,ev('SELECT'));assert.equal(s.screen,'SIZE_ADJUST');
 for(let n=0;s.sizeAdjustment.cursor!==id&&n<17;n++)s=step(s,ev('CURSOR'));
 assert.equal(s.sizeAdjustment.cursor,id);return s;
}
function adjust(s,id,amount){s=open(s,id);for(let i=0;i<Math.round(Math.abs(amount)/.05);i++)s=step(s,{type:'ADJUST',direction:Math.sign(amount)});return step(s,ev('SELECT'),ev('MENU'),ev('MENU'));}
const ready=s=>step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),set('height',20),ev('BLOCK'),ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true});
const finish=s=>step(s,ev('START'),ev('FINISH'));
const remove=s=>step(s,{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT'));
function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
test('menu covers all 16 banks, bounded edits, save, cancel and return',()=>{
 let s=open(E.initial());const base=clean(s.sizeAdjustment.values),seen=[];
 for(let i=0;i<16;i++){seen.push(s.sizeAdjustment.cursor);s=step(s,ev('CURSOR'));}assert.equal(new Set(seen).size,16);
 for(let i=0;i<100;i++)s=step(s,{type:'ADJUST',direction:1});assert.equal(A.value(s,'FINISH'),2);assert.equal(s.settings.siz,0);
 s=step(s,ev('SIZE_CANCEL'));assert.deepEqual(clean(s.sizeAdjustment.values),base);assert.equal(s.screen,'MENU');
 s=adjust(s,'FINISH_PLA_BEVEL',-.15);assert.equal(A.value(s,'FINISH'),-.15);assert.equal(s.screen,'LAYOUT');
 s=open(s,'ROUGH_PLA_BEVEL');s=step(s,{type:'ADJUST',direction:-1});assert.equal(A.value(s,'ROUGH'),0);s=step(s,ev('MENU'));assert.equal(s.screen,'MENU');
});
test('all six materials and four frame types select only their own finish and rough banks',()=>{
 for(const mat of ['PLA','ACR','PC','TRX','GLS','HPL'])for(const frame of ['MTL','CEL','PNT','NYL']){
  let s=step(E.initial(),set('material',mat),set('frame',frame)),bank=A.bank(s.settings),before=clean(s.sizeAdjustment.values);
  s=adjust(s,'FINISH_'+bank,.2);s=adjust(s,'ROUGH_'+bank,.4);
  assert.equal(A.value(s,'FINISH'),.2);assert.equal(A.value(s,'ROUGH'),.4);
  for(const key of Object.keys(before))if(!['FINISH_'+bank,'ROUGH_'+bank].includes(key))assert.equal(s.sizeAdjustment.values[key],before[key]);
  assert.equal(bank,(mat==='ACR'?'PLA':mat==='TRX'?'PC':mat)+'_'+(['MTL','CEL'].includes(frame)?'BEVEL':'FLAT'));
 }
});
test('finish correction changes output once and leaves SIZ, placement and original geometry intact',()=>{
 const s=E.initial(),g=E.geometry(s),n=adjust(s,'FINISH_PLA_BEVEL',.3),h=E.geometry(n);
 assert.equal(n.settings.siz,0);assert.deepEqual(clean(h.outputPoints),clean(E.compensated(g.points,.3)));assert.deepEqual(clean(h.actualReference),clean(g.actualReference));assert.deepEqual(clean(g.points),clean(h.points));
 const t=step(n,set('siz',.2));assert.deepEqual(clean(E.geometry(t).outputPoints),clean(E.compensated(g.points,.5)));
});
test('rough margin changes intermediate removal without altering finished geometry',()=>{
 let s=ready(E.initial()),n=ready(adjust(E.initial(),'ROUGH_PLA_BEVEL',.5));
 s=step(s,ev('START'),{type:'TICK',delta:.5});n=step(n,ev('START'),{type:'TICK',delta:.5});
 assert.equal(A.roughMargin(n.snapshot),1);assert.ok(LAB.handlingView.project(n).cut<LAB.handlingView.project(s).cut);
 s=step(s,ev('FINISH'));n=step(n,ev('FINISH'));assert.deepEqual(clean(s.result.geometry.outputPoints),clean(n.result.geometry.outputPoints));
});
test('processing snapshot freezes correction and finished records survive later edits',()=>{
 let s=step(ready(adjust(E.initial(),'FINISH_PLA_BEVEL',.3)),ev('START')),snapshot=clean(s.snapshot);
 s=step(s,ev('SIZE_CANCEL'),ev('MENU'),{type:'ADJUST',direction:1});assert.deepEqual(clean(s.snapshot),snapshot);
 s=step(s,ev('FINISH'));const run=clean(s.runs[0]);s=adjust(remove(s),'FINISH_PLA_BEVEL',-.3);assert.deepEqual(clean(s.runs[0]),run);assert.equal(A.value(s,'FINISH'),0);
});
test('measurement requires an unloaded completed lens and rejects invalid values and ids',()=>{
 let s=finish(ready(E.initial()));assert.equal(s.phase,'complete');
 s=step(s,{type:'SIZE_MEASURE',runId:'run-1',value:50});assert.equal(s.sizeMeasurements.length,0);s=remove(s);
 for(const value of ['',0,-1,201,NaN,Infinity]){s=step(s,{type:'SIZE_MEASURE',runId:'run-1',value});assert.equal(s.sizeMeasurements.length,0);}
 s=step(s,{type:'SIZE_MEASURE',runId:'missing',value:50});assert.equal(s.sizeMeasurements.length,0);
 const d=A.dimensions(s.runs[0]);s=step(s,{type:'SIZE_MEASURE',runId:'run-1',value:d.actual});assert.equal(s.sizeMeasurements.length,1);assert.equal(s.sizeMeasurements[0].error,0);
 const incomplete=clean(s.runs[0]);incomplete.result.geometry.coverage.covered=false;assert.equal(A.dimensions(incomplete).actual,null);
 const oldCut=clean(s.runs[0]);oldCut.snapshot.materialHistory=[{}];assert.equal(A.dimensions(oldCut).available,false);
 s=step(s,{type:'SIZE_MEASURE',runId:'run-1',value:d.actual+.1});assert.equal(s.sizeMeasurements.length,1);assert.equal(s.sizeMeasurements[0].error,.1);
});
test('retouch cannot grow the same lens through a positive calibration change',()=>{
 let s=finish(ready(E.initial()));s=adjust(s,'FINISH_PLA_BEVEL',.3);s=step(s,ev('RETOUCH'));assert.notEqual(s.phase,'running');assert.match(s.feedback.text,/增加/);assert.equal(s.runs.length,1);
});
test('save restore preserves uncommitted cancellation baseline, measurements and restart values',()=>{
 const d=LAB.demoPlayer.create('size-adjustment');while(d.status!=='complete'){assert.ok(LAB.demoPlayer.next(d),d.error);}
 let c=d.controller;for(const event of [ev('MENU'),ev('SELECT'),{type:'ADJUST',direction:1}])c=S.dispatch(c,event);
 const restored=S.import(S.export(c));assert.deepEqual(clean(restored.state),clean(c.state));assert.equal(restored.state.sizeMeasurements.length,2);
 c=S.dispatch(restored,ev('SIZE_CANCEL'));assert.equal(A.value(c.state,'FINISH'),0);c=S.dispatch(c,ev('POWER_CYCLE'));assert.equal(c.state.sizeMeasurements.length,2);
 c=S.dispatch(c,ev('RESET'));assert.equal(c.state.sizeMeasurements.length,0);assert.deepEqual(clean(c.state.sizeAdjustment.values),clean(A.defaults()));
});
test('real rule 13 menu entry requires explicit migration and keeps old input untouched',()=>{
 const file=path.join(root,'tests/fixtures/v080-rule13-size-entry.json'),old=fs.readFileSync(file,'utf8');assert.equal(JSON.parse(old).replayVersion,13);
 assert.throws(()=>S.import(old),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const c=S.import(old,{allowLegacyReplay:true});assert.equal(c.state.screen,'SIZE_ADJUST');assert.equal(c.migration.toReplay,23);assert.equal(fs.readFileSync(file,'utf8'),old);
});
test('demonstration and take-over practice complete two trials through the same engine',()=>{
 const d=LAB.demoPlayer.create('size-adjustment');while(d.status!=='complete')assert.ok(LAB.demoPlayer.next(d),d.error);assert.ok(d.definition.check(d.controller.state).every(x=>x.met));
 const p=LAB.demoPlayer.practice('size-adjustment');let c=p.controller;for(let i=p.index+1;i<p.definition.steps.length;i++){const step=p.definition.steps[i];for(const e of typeof step.events==='function'?step.events(c.state):step.events)c=S.dispatch(c,e);assert.ok(step.expect(c.state));}assert.ok(p.definition.check(c.state).every(x=>x.met));
});
test('preset and MEM operations never overwrite or double apply calibration',()=>{
 let s=adjust(E.initial(),'FINISH_PLA_BEVEL',.2);s=step(s,ev('MENU'),ev('MENU'),{type:'ADJUST',direction:1},ev('MENU'));
 assert.equal(s.settings.siz,.05);assert.equal(A.effectiveSize(s),.25);const values=clean(s.sizeAdjustment.values);
 s={...s,cursor:'MEM'};s=step(s,ev('START'));assert.deepEqual(clean(s.sizeAdjustment.values),values);s=step(s,ev('POWER_CYCLE'));assert.deepEqual(clean(s.sizeAdjustment.values),values);
});
test('session input rejects forged measurement fields and future events in legacy files',()=>{
 assert.throws(()=>S.dispatch(S.create('first-night'),{type:'SIZE_MEASURE',runId:'run-1',value:50,correction:1}));
 assert.throws(()=>S.dispatch(S.create('first-night'),{type:'SIZE_MEASURE',runId:'run-1',value:Infinity}));
 const p=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/v080-rule13-size-entry.json'),'utf8'));p.events.push({type:'SIZE_CANCEL'});assert.throws(()=>S.import(JSON.stringify(p),{allowLegacyReplay:true}),e=>e.code==='INVALID_EVENT');
});
fs.writeFileSync(path.join(root,'test-results/size-adjustment.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:checks.length,total:12,checks},null,2));
