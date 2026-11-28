const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,root}=require('./load.cjs'),{LAB}=load(),P=LAB.demoPlayer,S=LAB.session;
const checks=[];
function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
test('Each scripted device event reaches its declared postcondition',()=>{
 for(const d of LAB.demos.definitions){const run=P.create(d.id);let n=0;while(run.status!=='complete'&&n++<50){assert.equal(P.next(run),true,run.error);assert.ok(d.steps[run.index].expect(run.controller.state));}assert.equal(run.status,'complete');assert.ok(P.check(run).every(c=>c.met),d.id+JSON.stringify(P.check(run)));assert.equal(P.next(run),false);}
});
test('Dedicated samples and original sessions are isolated',()=>{
 const original=S.create('first-night','independent'),text=S.export(original),a=P.create('mono-pd'),b=P.create('mono-pd');P.next(a);P.next(a);P.next(a);assert.equal(b.controller.state.settings.monoPD.R,31.5);assert.equal(S.export(original),text);assert.equal(a.controller.state.practiceMode,'explore');
});
test('Practice checkpoints expose the intended starting errors',()=>{
 require('./demo-audit-regressions.cjs')(LAB);
 const trace=P.practice('trace-load'),pd=P.practice('mono-pd');assert.equal(trace.controller.state.loaded,false);assert.equal(trace.status,'practice');assert.equal(pd.controller.state.settings.pdForm,'MONO');assert.equal(pd.controller.state.settings.monoPD.R,31.5);assert.equal(pd.controller.state.settings.monoPD.L,31.5);assert.equal(P.next(pd),false);
});
test('Unexpected state stops at the last verified controller',()=>{
 const run=P.create('mono-pd');P.next(run);run.controller=S.dispatch(run.controller,{type:'SET',field:'pd',value:64});const before=run.controller;assert.equal(P.next(run),false);assert.equal(run.status,'error');assert.equal(run.controller,before);assert.match(run.error,/已停止/);
});
test('Failed expected result rolls back the candidate step',()=>{
 const run=P.create('trace-load'),step=run.definition.steps[0],expected=step.expect,before=run.controller;
 try{step.expect=()=>false;assert.equal(P.next(run),false);assert.equal(run.controller,before);assert.equal(run.index,-1);assert.equal(run.status,'error');}finally{step.expect=expected;}
});
test('PD correction preserves horizontal targets and proper 0.25 mm increments',()=>{
 const run=P.create('mono-pd');while(run.status!=='complete')assert.ok(P.next(run),run.error);
 assert.equal(run.controller.state.caseData.truth.monoPD.R,29);assert.equal(run.controller.state.caseData.truth.monoPD.L,34);
 assert.equal(run.controller.state.settings.height.R,21);assert.equal(run.controller.state.settings.height.L,19);
 const adjusted=run.controller.events.filter(e=>e.type==='ADJUST');assert.equal(adjusted.length,22);
 assert.throws(()=>P.create('missing'));
});
test('Changing feedback wording never changes valid demonstration outcomes',()=>{
 const dispatch=S.dispatch;
 try{
  S.dispatch=(c,e)=>{const next=dispatch(c,e);return {...next,state:{...next.state,feedback:{...next.state.feedback,text:'Reworded teaching feedback'}}};};
  for(const d of LAB.demos.definitions){const run=P.create(d.id);let steps=0;while(run.status!=='complete'&&steps++<50)assert.equal(P.next(run),true,d.id+': '+run.error);assert.equal(run.status,'complete',d.id);assert.ok(P.check(run).every(c=>c.met),d.id+JSON.stringify(P.check(run)));}
 }finally{S.dispatch=dispatch;}
});
const file=path.join(root,'release/FE-100-LAB-v1.0.0.html');
fs.writeFileSync(path.join(root,'test-results/demos.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),passed:checks.length,total:checks.length,checks},null,2));
