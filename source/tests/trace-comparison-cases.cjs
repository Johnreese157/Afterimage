'use strict';
const assert=require('node:assert/strict');
module.exports=LAB=>{
 const S=LAB.session,d=LAB.demoPlayer.create('pd-adjustment');while(d.status!=='complete')assert.ok(LAB.demoPlayer.next(d));
 const def=d.definition;let c=def.standard?S.createCustom(LAB.polishing.standard(def.standard),'explore',def.deviceType):S.create(def.caseId,'explore',def.deviceType);
 function run(mirror){
  const dispatch=e=>c=S.dispatch(c,e);
  function toggleMirror(){for(let i=0;c.state.screen!=='PARAM'&&i<4;i++)dispatch({type:'MENU'});for(let i=0;c.state.paramCursor!=='MIRROR'&&i<40;i++)dispatch({type:'CURSOR'});dispatch({type:'ADJUST',direction:1});for(let i=0;c.state.screen!=='LAYOUT'&&i<4;i++)dispatch({type:'MENU'});}
  for(const e of d.controller.events){if(e.type==='MAINT_MEASURE')break;if(e.type==='DATA_SET'&&mirror==='L')toggleMirror();dispatch(e);if(e.type==='DATA_SET'&&mirror==='L')toggleMirror();}
  c=S.import(S.export(c));return c.state.runs.at(-1);
 }
 const a=run('R');c=S.dispatch(c,{type:'NEW_BLANK'});const b=run('L'),before=S.export(c);
 assert.equal(a.snapshot.parameters.mirrorEye,'R');assert.equal(b.snapshot.parameters.mirrorEye,'R');
 for(const [first,second] of [[a,b],[b,a]]){
  const report=LAB.practice.compareRuns(c.state,first.runId,second.runId),row=report.inputs.find(r=>r.key==='trace.mirrorEye');
  assert.equal(row.first,first.snapshot.trace.mirrorEye);assert.equal(row.second,second.snapshot.trace.mirrorEye);
  assert.equal(row.label,'描形镜像基准眼');assert.equal(report.inputs.some(r=>r.key==='parameters.mirrorEye'),false);
  assert.notEqual(report.attribution.kind,'no-recorded-input-change');assert.ok(report.outputs.some(r=>r.delta));
 }
 assert.equal(S.export(c),before,'Comparison is read-only');
 const sparse=JSON.parse(JSON.stringify(c.state));delete sparse.runs[0].snapshot.trace.mirrorEye;
 const missing=LAB.practice.compareRuns(sparse,a.runId,b.runId).inputs.find(r=>r.key==='trace.mirrorEye');
 assert.equal(missing.first,null,'Do not invent historical evidence from current parameters');assert.equal(missing.second,'L');
};
