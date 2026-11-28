'use strict';
// Invoked inside the existing demos suite. Retains all inventory groups and adds
// the demonstrated false-positive paths, rather than testing source spelling.
module.exports=function(LAB){
 const assert=require('node:assert/strict'),P=LAB.demoPlayer,S=LAB.session,E=LAB.engine;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const send=(r,e)=>{const before=r.controller;r.controller=S.dispatch(before,e);P.observe(r,before,e,r.controller);};
 const apply=(r,index)=>{const step=r.definition.steps[index],events=typeof step.events==='function'?step.events(r.controller.state):step.events;for(const e of events)send(r,e);};
 const pass=r=>P.check(r).every(x=>x.met);
 const finish=id=>{const r=P.create(id);for(let n=0;r.status!=='complete'&&n<50;n++)assert.ok(P.next(r),id+': '+r.error);assert.equal(r.status,'complete');return r;};

 const gui=P.create('gui-confirm');let observedPntChanges=0;
 while(gui.status!=='complete'){
  const before=gui.controller.state;assert.ok(P.next(gui),gui.error);const after=gui.controller.state;
  if(before.phase==='awaiting'&&before.settings.machining.pnt!==after.settings.machining.pnt){
   assert.equal(before.simulation.index,E.machiningPreview(before).thinIndex,'PNT must be adjusted at the thinnest section');observedPntChanges++;
  }
 }
 assert.equal(observedPntChanges,2);assert.ok(pass(gui));
 // The same demo can process a new workpiece. Its old inspection is not proof
 // for the next job, even when both pieces use identical settings.
 for(const e of [{type:'COVER',closed:false},{type:'CHUCK'},{type:'MOUNT'},{type:'NEW_BLANK'},
   {type:'BLOCK',mode:'ACT'},{type:'MOUNT'},{type:'CLAMP'},{type:'COVER',closed:true},
   {type:'START'},{type:'FINISH'},{type:'START'},{type:'FINISH'}])send(gui,e);
 assert.equal(gui.controller.state.phase,'complete');assert.equal(pass(gui),false,'New workpiece needs a new inspection');
 for(const sweep of [0,1,12]){
  const r=P.practice('gui-confirm');
  if(sweep){for(let i=4;i<8;i++)apply(r,i);const events=r.definition.steps[8].events(r.controller.state);for(const e of events)send(r,e.type==='SECTION_TICK'?{...e,delta:sweep}:e);}
  for(const type of ['START','FINISH'])send(r,{type});
  assert.equal(r.controller.state.phase,'complete');assert.equal(pass(r),sweep===12,'Only a complete review can pass, even when session compression removes a full turn');
 }
 const thick=P.practice('gui-confirm');for(const i of [4,6,7,8])apply(thick,i);
 for(const type of ['START','FINISH'])send(thick,{type});assert.equal(pass(thick),false,'Adjusting at the thickest point still fails after a full turn');
 const arcs=P.practice('gui-confirm');for(let i=4;i<8;i++)apply(arcs,i);
 for(let i=0;i<4;i++){
  for(const e of arcs.definition.steps[8].events(arcs.controller.state))send(arcs,e.type==='SECTION_TICK'?{...e,delta:3}:e);
  send(arcs,{type:'SELECT'});send(arcs,{type:'SELECT'});
 }
 for(const type of ['START','FINISH'])send(arcs,{type});assert.equal(pass(arcs),false,'Repeated short arcs separated by manual jumps are not a full sweep');
 const changed=P.practice('gui-confirm');for(let i=4;i<9;i++)apply(changed,i);apply(changed,6);apply(changed,7);
 for(const type of ['START','FINISH'])send(changed,{type});assert.equal(pass(changed),false,'Changed settings need another full sweep');

 const level=finish('polish-calibration');assert.ok(pass(level));
 assert.deepEqual(copy(level.controller.state.runs.map(r=>LAB.polishing.value(r.snapshot,'POL_LEVEL_PLA_bevel'))),[0,.1,.2]);
 assert.deepEqual(copy(level.controller.state.polishing.measurements.map(m=>m.model)),[0,0,100]);
 const skippedIntermediate=copy(level.controller.state);skippedIntermediate.polishing.measurements.splice(1,1);
 assert.ok(level.definition.check(skippedIntermediate).some(x=>!x.met),'The intermediate 0.10 trial needs its own reading');
 const calibration=LAB.demos.definitions.filter(d=>d.id==='axis-adjustment'||d.id==='pd-adjustment'||d.id.startsWith('calibrate-'));
 for(const d of calibration){
  const valid=finish(d.id);assert.ok(pass(valid),d.id+' correct repair');
  const r=P.practice(d.id);apply(r,4);apply(r,5);
  const run=r.controller.state.runs.at(-1),before=r.controller.state.maintenance.measurements[0];
  const wrongKind=before.kind==='PD'?'AXIS':'PD',trial=LAB.maintenance.trial(run,wrongKind);assert.ok(trial);
  for(const e of [{type:'COVER',closed:false},{type:'CHUCK'},{type:'MOUNT'},{type:'MAINT_MEASURE',kind:wrongKind,runId:run.runId,value:trial.actual}])r.controller=S.dispatch(r.controller,e);
  assert.equal(pass(r),false,d.id+' wrong measurement cannot complete the exercise');
  for(const mutate of [s=>s.maintenance.measurements.pop(),s=>s.maintenance.measurements.at(-1).bank='WRONG',s=>s.maintenance.measurements.at(-1).eye='L',s=>s.maintenance.measurements.at(-1).runId='unrelated',s=>s.runs.at(-1).workpieceId=s.runs[0].workpieceId]){
   const state=copy(valid.controller.state);mutate(state);assert.ok(d.check(state).some(x=>!x.met),d.id+' incomplete or unrelated evidence');
  }
 }
 for(const id of ['polish-calibration','polish-size','polish-bevel','polish-axis']){
  const valid=finish(id);assert.ok(pass(valid),id+' correct repair');
  const r=P.practice(id);for(const i of [4,5,6])apply(r,i);
  assert.equal(pass(r),false,id+' two uncorrected trials must not pass');
  // An invented zero reading cannot override the uncorrected frozen model.
  const bad=copy(r.controller.state),last=bad.polishing.measurements.at(-1);last.measured=id==='polish-calibration'?100:0;
  assert.ok(r.definition.check(bad).some(x=>!x.met));
  for(const mutate of [s=>s.polishing.measurements.pop(),s=>s.polishing.measurements.at(-1).bank='WRONG',s=>s.polishing.measurements.at(-1).kind='unrelated',s=>s.runs.at(-1).snapshot.eye='L']){
   const state=copy(valid.controller.state);mutate(state);assert.ok(valid.definition.check(state).some(x=>!x.met),id+' missing or mismatched reading');
  }
 }
 const size=finish('polish-size'),acceptable=copy(size.controller.state),run=acceptable.runs.at(-1),m=acceptable.polishing.measurements.at(-1);
 run.result.polishing.sizeError=.05;m.model=m.measured=.05;
 assert.ok(size.definition.check(acceptable).every(x=>x.met),'45.05 mm lies within the manual range');

 const safety=P.create('cover-safety');for(let i=0;i<5;i++)assert.ok(P.next(safety));
 assert.equal(safety.controller.state.coverClosed,true);assert.equal(safety.controller.state.phase,'stopped');
 P.next(safety);assert.equal(safety.controller.state.coverClosed,true);assert.equal(P.pacing(safety).pause,true);
 P.next(safety);assert.equal(safety.controller.state.coverClosed,false);
 const reading=P.create('blocking-centers');P.next(reading);assert.equal(P.pacing(reading).pause,true);
 const pd=P.create('mono-pd');for(let i=0;i<3;i++)P.next(pd);assert.equal(P.pacing(pd).pause,true);
 P.next(pd);assert.equal(P.pacing(pd).pause,false);assert.equal(P.pacing(pd).delay,450);assert.deepEqual(copy(pd.definition.steps[pd.index].repeat),{index:2,total:10,first:false});
 const h=LAB.demos.find('height-reference').steps[3].text;
 for(const lang of ['zh-CN','en','ja']){
  LAB.locale.set(lang,{remember:false});const output=LAB.locale.text(h);
  assert.ok(!output.includes('{{'));if(lang==='zh-CN')assert.match(output,/垂直下缘高度/);if(lang==='en')assert.ok(!/\p{Script=Han}/u.test(output));
 }
 LAB.locale.set('zh-CN',{remember:false});
};
